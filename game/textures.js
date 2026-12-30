// Surfaces painted on canvases, using the photographs loaded by photo.js as raw material.
import * as THREE from 'three';
import { rng } from './geo.js';
import { img } from './photo.js';

// Holes on the pothole decal: x, y, radius out of 256. World.bumpAt uses the same list, so the wheels drop where you see a hole.
export const HOLES = [[92, 78, 34], [158, 132, 42], [96, 186, 28], [170, 58, 18]];
export function canvasTex(w, h, draw, { repeat = true, srgb = true, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

const css = (hex, k = 1) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map(q => Math.min(255, Math.round((n >> q & 255) * k))).join()})`; };
// Fill an area with a photograph, `size` pixels per picture
const photo = (g, name, x, y, w, h, size, alpha = 1) => { const t = Math.max(8, Math.round(size)); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalAlpha *= alpha; for (let Y = y; Y < y + h; Y += t) for (let X = x; X < x + w; X += t) g.drawImage(img[name], X, Y, t, t); g.restore(); };
const fade = (g, x, y, w, h, a, b, dir = 'v') => { const d = dir === 'v' ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0); d.addColorStop(0, a); d.addColorStop(1, b); g.fillStyle = d; g.fillRect(x, y, w, h); };
const blotch = (g, x, y, R, c) => { const d = g.createRadialGradient(x, y, 0, x, y, R); d.addColorStop(0, c); d.addColorStop(1, c.slice(0, 7) + '00'); g.fillStyle = d; g.fillRect(x - R, y - R, R * 2, R * 2); };

export function makeTextures() {
  const r = rng(11), T = {};
  // Tarmac: only wear, stains and repairs are painted; the grain itself comes from the photograph laid over it
  const asphalt = (g, w, h, base, edge = true, lanes = null) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const wrap = (y, R, f) => { for (const o of [-h, 0, h]) if (y + o > -R && y + o < h + R) f(y + o); };
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, R = w * (.06 + r() * .16), c = ['#1c1a1822', '#a5937420', '#2a262226'][i % 3]; wrap(y, R, q => blotch(g, x, q, R, c)); }
    if (lanes) for (const c of lanes) { const x = c * w, R = w * .07; fade(g, x - R, 0, R, h, '#1d1c1e00', '#1d1c1e3a', 'h'); fade(g, x, 0, R, h, '#1d1c1e3a', '#1d1c1e00', 'h'); }
    for (let i = 0; i < 3; i++) { const x = w * (.12 + r() * .6), y = h * (.05 + r() * .7), a = w * (.08 + r() * .14), b = h * (.04 + r() * .08); g.fillStyle = ['#2b2a2c66', '#33302e55', '#8a817455'][i]; g.beginPath(); for (let k = 0; k < 24; k++) { const t = k / 24 * 6.283, q = 1 + (r() - .5) * .12; g.lineTo(x + a * q * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** .4, y + b + b * q * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** .4); } g.fill(); }
    if (edge) for (const x of [0, w]) { const k = w * .13; fade(g, x ? w - k : 0, 0, k, h, x ? '#93795800' : '#937958d8', x ? '#937958d8' : '#93795800', 'h'); for (let i = 0; i < 40; i++) { const y = r() * h, R = w * (.03 + r() * .06); wrap(y, R, q => blotch(g, x, q, R, '#8f765599')); } }
  };
  T.road = canvasTex(1024, 2048, (g, w, h) => {
    asphalt(g, w, h, '#58575a', true, [.17, .36, .64, .83]);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); // worn paint: chips are cut out of the lines first
    q.fillStyle = '#dcd8cb'; q.fillRect(70, 0, 13, h); q.fillRect(w - 83, 0, 13, h); for (let y = 0; y < h; y += 1024) q.fillRect(w / 2 - 8, y + 120, 16, 540);
    q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5200; i++) { const x = [76, w / 2, w - 77][i % 3] + (r() - .5) * 20, s = r() * r() * 7; q.globalAlpha = .4 + r() * .6; q.beginPath(); q.ellipse(x, r() * h, s, s * (.6 + r()), r() * 3, 0, 7); q.fill(); }
    g.globalAlpha = .8; g.drawImage(c, 0, 0); g.globalAlpha = 1;
  });
  T.street = canvasTex(512, 1024, (g, w, h) => asphalt(g, w, h, '#67645f'));
  T.tar = canvasTex(512, 512, (g, w, h) => asphalt(g, w, h, '#67645f', false)); // junctions: same tarmac without the dusty edges
  T.trail = canvasTex(512, 1024, (g, w, h) => { // packed dirt: two wheel ruts, soft edges
    g.fillStyle = '#a1968a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = ['#6f635622', '#cdc3b322', '#574c421c'][i % 3]; const x = r() * w, y = r() * h; for (const o of [-h, 0, h]) { g.beginPath(); g.ellipse(x, y + o, 14 + r() * 40, 30 + r() * 90, 0, 0, 7); g.fill(); } }
    for (const c of [.27, .73]) { const x = c * w; fade(g, x - 56, 0, 56, h, '#564b4000', '#564b4099', 'h'); fade(g, x, 0, 56, h, '#564b4099', '#564b4000', 'h'); } fade(g, w * .4, 0, w * .1, h, '#c2b7a600', '#c2b7a638', 'h'); fade(g, w * .5, 0, w * .1, h, '#c2b7a638', '#c2b7a600', 'h');
  });
  // Bad spots, drawn over the road with soft uneven edges. `base` is a photograph with a colour laid over it.
  const ragged = (w, h, long) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (long) { const e = (y, k) => w * (.1 + .05 * Math.sin(y / h * 18.85 + k) + .03 * Math.sin(y / h * 50.27 + k * 2)); g.filter = 'blur(7px)'; g.beginPath(); for (let y = -20; y <= h + 20; y += 8) g.lineTo(e(y, 1), y); for (let y = h + 20; y >= -20; y -= 8) g.lineTo(w - e(y, 4), y); g.fill(); } else for (let i = 0; i < 50; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .28 * w, s = w * (.08 + r() * .11); blotch(g, w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, s, '#000000ee'); } return c; };
  const surface = (w, h, name, size, tint, op, more = () => {}, long = false) => canvasTex(w, h, g => { photo(g, name, 0, 0, w, h, size); g.fillStyle = tint; g.globalCompositeOperation = 'multiply'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; more(g, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(ragged(w, h, long), 0, 0); if (op < 1) { g.fillStyle = `rgba(0,0,0,${op})`; g.fillRect(0, 0, w, h); } g.globalCompositeOperation = 'source-over'; }, { repeat: long });
  T.gravel = surface(512, 512, 'gravel', 256, '#d2c4ae', .92);
  T.sand = surface(512, 512, 'plaster', 256, '#f3d8a8', .9, (g, w) => { g.lineWidth = 5; for (let y = 60; y < 460; y += 17) { g.strokeStyle = y % 2 ? '#8a70442e' : '#fff0cf30'; g.beginPath(); for (let x = 40; x <= 470; x += 16) g.lineTo(x, y + Math.sin(x * .03 + y) * 6); g.stroke(); } });
  T.mud = surface(512, 512, 'dirt', 380, '#7d6450', .95, (g, w) => { for (let i = 0; i < 16; i++) blotch(g, w * (.25 + r() * .5), w * (.25 + r() * .5), 20 + r() * 45, '#2a1c1099'); for (const x of [192, 312]) { g.strokeStyle = '#1c120a99'; g.lineWidth = 20; g.filter = 'blur(3px)'; g.beginPath(); g.moveTo(x, 40); g.bezierCurveTo(x + 16, 180, x - 16, 320, x + 6, 470); g.stroke(); g.filter = 'none'; } for (let i = 0; i < 9; i++) blotch(g, w * (.28 + r() * .44), w * (.28 + r() * .44), 14 + r() * 26, '#8f9c9f77'); });
  T.wet = surface(512, 512, 'asphalt', 512, '#4d5258', .72, (g, w) => { for (let i = 0; i < 12; i++) blotch(g, w * (.25 + r() * .5), w * (.25 + r() * .5), 24 + r() * 50, '#8fa3b055'); });
  T.pothole = canvasTex(512, 512, g => { g.scale(2, 2); // rim of broken tar, then loose stones, then the dark bottom
    const c = surface(512, 512, 'gravel', 300, '#a08d74', .5).image; g.drawImage(c, 0, 0, 256, 256);
    for (const [x0, y0, s] of HOLES) { const path = k => { g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, d = s * k * (.88 + ((i * 7 + s) % 5) * .045); g.lineTo(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d); } g.closePath(); }; path(1.1); g.fillStyle = '#7d7468'; g.fill(); path(1); g.save(); g.clip(); photo(g, 'dirt', x0 - s * 1.2, y0 - s * 1.2, s * 2.4, s * 2.4, 90); const d = g.createRadialGradient(x0 + s * .15, y0 + s * .2, s * .1, x0, y0, s * 1.05); d.addColorStop(0, '#1a120a66'); d.addColorStop(.6, '#120c0799'); d.addColorStop(1, '#0a0705ee'); g.fillStyle = d; g.fillRect(x0 - s * 1.2, y0 - s * 1.2, s * 2.4, s * 2.4); g.restore(); }
  }, { repeat: false });
  // Long rough stretches: tile along the road, ragged at both sides
  T.broken = surface(512, 1024, 'gravel', 256, '#a8977f', 1, (g, w, h) => { for (let i = 0; i < 30; i++) { const x = r() * w, y = 60 + r() * (h - 120), s = 24 + r() * 52; g.save(); g.beginPath(); for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, d = s * (.7 + r() * .45); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.shadowColor = '#000b'; g.shadowBlur = 8; g.shadowOffsetY = 4; g.fillStyle = '#3b3a3a'; g.fill(); g.shadowColor = 'transparent'; g.clip(); photo(g, 'asphalt', x - 80, y - 80, 160, 160, 512); g.restore(); } }, true);
  T.rocky = surface(512, 1024, 'dirt', 512, '#f2f0ec', .92, (g, w, h) => { for (let i = 0; i < 260; i++) { const x = r() * w, y = 20 + r() * (h - 40), s = 4 + r() * r() * 22; g.save(); g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, d = s * (.75 + r() * .3); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .85); } g.closePath(); g.shadowColor = '#000c'; g.shadowBlur = s * .4; g.shadowOffsetY = s * .25; g.fillStyle = '#80776a'; g.fill(); g.shadowColor = 'transparent'; g.clip(); photo(g, 'rock', x - s, y - s, s * 2, s * 2, 120); g.fillStyle = '#9c948788'; g.fillRect(x - s, y - s, s * 2, s * 2); fade(g, x - s, y - s, s * 2, s * 2, '#fff4', '#0005'); g.restore(); } }, true);
  T.paving = canvasTex(1024, 1024, (g, w, h) => { // worn brick tiles from the photograph, stained and patched
    photo(g, 'paving', 0, 0, w, h, 1024); g.fillStyle = '#efe6dc'; g.globalCompositeOperation = 'soft-light'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 40; i++) blotch(g, r() * w, r() * h, 40 + r() * 120, ['#1d181444', '#b09a7838', '#3c4a2a30'][i % 3]);
  });
  T.ground = canvasTex(8, 8, (g, w, h) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h); }); // soil, grass and rock come from the photographs

  // Facades: 4 windows wide, 4 floors high. `lit` paints the matching night-light map; its alpha marks glass and woodwork (see wall() in photo.js).
  const facade = (kind, lit) => canvasTex(1024, 1024, (g, w, h) => {
    const brick = kind === 'brick', q = rng(brick ? 5 : 9), C = 256;
    if (!lit) { g.fillStyle = brick ? '#935a49' : '#e4ddd0'; g.fillRect(0, 0, w, h); }
    if (!lit) for (let i = 0; i < 60; i++) blotch(g, q() * w, q() * h, 40 + q() * 150, brick ? ['#3a1c1430', '#d9a58a20', '#2c2a2024'][i % 3] : ['#8a7a6224', '#ffffff20', '#59604a20'][i % 3]);
    if (!lit && !brick) for (let i = 0; i < 5; i++) { // plaster fallen off, bricks showing
      const x = q() * w * .9 + 40, y = (q() * 4 | 0) * C + 205 + q() * 20, s = 16 + q() * 26; g.save(); g.beginPath(); for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283, d = s * (.6 + q() * .5); g.lineTo(x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d); } g.closePath(); g.shadowColor = '#0007'; g.shadowBlur = 4; g.fillStyle = '#9a8f80'; g.fill(); g.shadowColor = 'transparent'; g.clip(); photo(g, 'brick', x - 70, y - 60, 140, 120, 132); fade(g, x - 70, y - s, 140, s, '#0008', '#0000'); g.restore(); }
    // Concrete frame: floor slabs, and columns between the brick panels
    for (let f = 0; f < 4; f++) { const y = f * C + 234; if (lit) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, y, w, 20); } else { photo(g, 'concrete', 0, y, w, 20, 300); g.fillStyle = brick ? '#8d847822' : '#cfc7b855'; g.fillRect(0, y, w, 20); g.fillStyle = '#fff4'; g.fillRect(0, y, w, 2); fade(g, 0, y + 20, w, 26 - (f === 3 ? 24 : 0), '#0007', '#0000'); if (f < 3) for (let i = 0; i < 34; i++) { const x = q() * w, l = 20 + q() * 120, b = 2 + q() * 12; fade(g, x, y + 20, b, l, brick ? '#1d151148' : '#4b443a4a', '#0000'); } } }
    if (brick) for (let c = 0; c < 4; c += 2) { const x = c * C - 13; for (const X of [x, x + w]) if (lit) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(X, 0, 26, h); } else { photo(g, 'concrete', X, 0, 26, h, 260); fade(g, X, 0, 26, h, '#fff2', '#0004', 'h'); fade(g, X + 26, 0, 9, h, '#0005', '#0000', 'h'); } }
    for (let f = 0; f < 4; f++) for (let c = 0; c < 4; c++) {
      const x = c * C + 68, y = f * C + 52, W = 120, H = 144, on = q() < .42, a = q(), z = rng(f * 7 + c * 31 + 3);
      if (lit) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - 14, y - 14, W + 28, H + 34); g.clearRect(x + 4, y + 4, W - 8, H - 8); g.fillStyle = on ? ['#ffcf87', '#ffe2ae', '#cfe4ff', '#ffb765'][a * 4 | 0] : '#000'; g.fillRect(x + 4, y + 4, W - 8, H - 8); if (on) fade(g, x + 4, y + 4, W - 8, H - 8, '#0000', '#0007'); g.fillStyle = '#000'; for (const X of [x, x + W / 2 - 4, x + W - 8]) g.fillRect(X, y, 8, H); continue; }
      const frame = brick ? '#4a2b1a' : ['#6d432a', '#e9e7e0', '#59615e'][a * 3 | 0];
      if (!brick) { g.fillStyle = '#cfc6b6'; g.fillRect(x - 12, y - 12, W + 24, H + 22); } else { g.fillStyle = '#3a2114'; g.fillRect(x - 14, y - 14, W + 28, H + 24); g.fillRect(x - 26, y - 20, W + 52, 13); for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? '#54321e' : '#2a170d'; g.fillRect(x - 24 + k * 12, y - 9, 9, 6); } }
      g.fillStyle = '#17191a'; g.fillRect(x, y, W, H); // the room behind the glass
      const cloth = ['#a8553f', '#c9b890', '#6d8a94', '#d8d2c4', '#8a6a86'][z() * 5 | 0]; if (z() < .7) for (const e of [0, 1]) { const cw = W * (.14 + z() * .26); for (let k = 0; k < cw; k += 6) { g.fillStyle = css(cloth, .3 + .22 * Math.sin(k * .9) ** 2); g.fillRect(e ? x + W - k - 6 : x + k, y, 6, H); } }
      fade(g, x, y, W, H, '#55667233', '#0a0c0e88'); g.fillStyle = frame; for (const X of [x, x + W / 2 - 5, x + W - 8]) g.fillRect(X, y, X === x + W / 2 - 5 ? 10 : 8, H); g.fillRect(x, y, W, 8); g.fillRect(x, y + H - 8, W, 8); g.fillRect(x, y + H * .3, W, 5);
      g.fillStyle = '#fff3'; g.fillRect(x + W / 2 - 5, y, 2, H); g.fillRect(x, y + H - 8, W, 1.5); g.fillStyle = '#0006'; g.fillRect(x + W / 2 + 3, y, 2, H);
      if (brick && z() < .6) { g.save(); g.beginPath(); g.rect(x + 8, y + 8, W - 16, H - 16); g.clip(); g.lineWidth = 3.4; for (let k = -150; k < 150; k += 13) for (const e of [1, -1]) { g.strokeStyle = e > 0 ? '#6a4128' : '#573320'; g.beginPath(); g.moveTo(x + W / 2 + e * k, y); g.lineTo(x + W / 2 + e * (k + 150), y + 150); g.stroke(); } g.restore(); }
      else { g.lineWidth = 1.8; for (let k = 14; k < W; k += 13) { g.strokeStyle = '#0d0f10cc'; g.beginPath(); g.moveTo(x + k, y + 4); g.lineTo(x + k, y + H - 4); g.stroke(); } for (const k of [.36, .7]) { g.beginPath(); g.moveTo(x + 3, y + H * k); g.lineTo(x + W - 3, y + H * k); g.stroke(); } }
      fade(g, x, y, W, 30, '#000b', '#0000'); fade(g, x, y, 14, H, '#0007', '#0000', 'h'); // depth of the opening
      photo(g, 'concrete', x - 18, y + H + 2, W + 36, 11, 200); g.fillStyle = '#fff3'; g.fillRect(x - 18, y + H + 2, W + 36, 2); fade(g, x - 16, y + H + 13, W + 32, 14, '#0007', '#0000');
      for (let k = 0; k < 7; k++) { const X = x - 16 + z() * (W + 26), l = 14 + z() * 26; fade(g, X, y + H + 13, 2 + z() * 7, l, brick ? '#1a120d55' : '#5146385c', '#0000'); }
    }
    if (!lit && !brick) for (let i = 0; i < 3; i++) { const x = (i * 1.37 % 1) * w + 20; g.fillStyle = '#7d7f7e'; g.fillRect(x, 0, 6, h); fade(g, x + 6, 0, 7, h, '#0005', '#0000', 'h'); } // water pipes
  });
  T.brick = facade('brick'); T.brickLit = facade('brick', true);
  T.plaster = facade('plaster'); T.plasterLit = facade('plaster', true);

  // Hill houses, 4 bays wide. Rows: carved lattice windows, small windows, ground floor with doors, bare stone. Alpha as in facade().
  const stones = (g, x, y, w, h, q) => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#4d463c'; g.fillRect(x, y, w, h);
    for (let Y = y - 4; Y < y + h;) { const H = 15 + q() * 13; for (let X = x - q() * 30; X < x + w;) { const W = 20 + q() * 38, c = ['#8d877c', '#7d776d', '#a19a8c', '#75706a', '#938671', '#86807a'][q() * 6 | 0]; g.fillStyle = css(c, .8 + q() * .32); g.beginPath(); const j = () => (q() - .5) * 5; g.moveTo(X + 3 + j(), Y + 2); g.lineTo(X + W - 4 + j(), Y + 2 + q() * 2); g.quadraticCurveTo(X + W - 1, Y + 3, X + W - 2, Y + H / 2); g.lineTo(X + W - 4, Y + H - 2 - q() * 2); g.lineTo(X + 4 + j(), Y + H - 2); g.quadraticCurveTo(X + 1, Y + H - 3, X + 2, Y + H / 2); g.fill(); g.fillStyle = '#fff2'; g.fillRect(X + 5, Y + 2.5, W - 11, 1.6); g.fillStyle = '#0003'; g.fillRect(X + 5, Y + H - 4, W - 10, 2); X += W; } Y += H; }
    g.globalCompositeOperation = 'multiply'; photo(g, 'concrete', x, y, w, h, 300, .6); g.globalCompositeOperation = 'source-over'; g.restore();
  };
  const hill = lit => canvasTex(1024, 1024, (g, w, h) => {
    const q = rng(33), C = 256, mask = (x, y, W, H, a = .5) => { g.clearRect(x, y, W, H); g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(x, y, W, H); }, wood = (x, y, W, H, k = 1) => { if (lit) return mask(x, y, W, H); g.fillStyle = css('#5a4838', k); g.fillRect(x, y, W, H); photo(g, 'bark', x, y, W, H, 150, .28); g.fillStyle = '#fff2'; g.fillRect(x, y, W, 1.5); g.fillStyle = '#0006'; g.fillRect(x, y + H - 2, W, 2); };
    if (!lit) { g.fillStyle = '#e6dccb'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) blotch(g, q() * w, q() * h, 24 + q() * 110, ['#7a654822', '#fff8ea24', '#5d513f1e'][i % 3]); for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? '#a58d6433' : '#5e4c3426'; g.fillRect(q() * w, q() * h, 1 + q() * 7, 1); } // straw in the mud
      for (let i = 0; i < 16; i++) { let x = q() * w, y = q() * 740; g.strokeStyle = '#5b4c3a55'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) g.lineTo(x += (q() - .5) * 18, y += 5 + q() * 12); g.stroke(); } }
    const leaf = (x, y, W, H, on) => { // heavy frame, long lintel and sill, and a lattice of crossed laths
      if (!lit) { g.fillStyle = '#0004'; g.fillRect(x - 20, y - 8, W + 44, H + 34); } wood(x - 34, y - 26, W + 68, 15, .85); wood(x - 14, y - 11, W + 28, H + 22); wood(x - 28, y + H + 9, W + 56, 13, .8);
      if (lit) { g.clearRect(x, y, W, H); g.fillStyle = on ? '#e0a050' : '#000'; g.fillRect(x, y, W, H); g.globalAlpha = .55; } else { g.fillStyle = '#14110f'; g.fillRect(x, y, W, H); for (let k = 0; k < (W + 60) / 9; k++) { g.fillStyle = k % 2 ? '#7a634c' : '#372b21'; g.fillRect(x - 30 + k * 9, y - 9, 6, 5); } }
      g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.lineWidth = 4; for (let k = -H; k < W + H; k += 12) for (const e of [1, -1]) { g.strokeStyle = lit ? '#000' : e > 0 ? '#6d5642' : '#584534'; g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k + e * H, y + H); g.stroke(); } g.restore(); g.globalAlpha = 1;
      if (!lit) { fade(g, x, y, W, 20, '#000a', '#0000'); for (const X of [x - 7, x + W + 1]) for (let k = 0; k < H / 11; k++) { g.fillStyle = '#7f6850'; g.fillRect(X, y + k * 11, 5, 5); } } wood(x + W / 2 - 4, y, 8, H, .95);
    };
    const small = (x, y, W, H, on) => { wood(x - 18, y - 17, W + 36, 9, .85); wood(x - 9, y - 8, W + 18, H + 17); if (lit) { mask(x, y, W, H, 1); g.fillStyle = on ? '#d99a4a' : '#000'; g.fillRect(x, y, W, H); } else { g.fillStyle = '#14110f'; g.fillRect(x, y, W, H); fade(g, x, y, W, 22, '#000b', '#3330'); } wood(x + W / 2 - 3, y, 6, H); for (const k of [.2, .4, .6, .8]) if (k !== .5) { if (lit) mask(x + W * k - 1, y, 2, H); else { g.fillStyle = '#3e3127'; g.fillRect(x + W * k - 1, y, 2.5, H); } } if (!lit) for (const e of [-1, 1]) { const X = e < 0 ? x - 9 - W * .42 : x + W + 9; g.fillStyle = ['#5f6f68', '#6a5644', '#56697a'][(x + y) / 7 % 3 | 0]; g.fillRect(X, y - 4, W * .42, H + 8); photo(g, 'bark', X, y - 4, W * .42, H + 8, 90, .3); g.fillStyle = '#0005'; g.fillRect(X, y + H * .45, W * .42, 2.5); } else { mask(x - 9 - W * .42, y - 4, W * .42, H + 8); mask(x + W + 9, y - 4, W * .42, H + 8); } };
    const door = (x, y, W, H) => { if (!lit) { g.fillStyle = '#0004'; g.fillRect(x - 18, y - 8, W + 40, H + 8); } wood(x - 30, y - 24, W + 60, 13, .8); wood(x - 13, y - 11, W + 26, H + 11); if (lit) return mask(x, y, W, H); g.fillStyle = '#4c3a2c'; g.fillRect(x, y, W, H); photo(g, 'bark', x, y, W, H, 120, .45); for (let k = 0; k < 8; k++) { g.fillStyle = '#0006'; g.fillRect(x + k * W / 8, y, 1.6, H); } g.fillStyle = '#241a13'; g.fillRect(x + W / 2 - 1.5, y, 3, H); for (const k of [.18, .5, .82]) { g.fillStyle = '#6b5543'; g.fillRect(x, y + H * k, W, 7); g.fillStyle = '#0005'; g.fillRect(x, y + H * k + 7, W, 2); } g.fillStyle = '#8d8272'; g.fillRect(x + W / 2 - 9, y + H * .55, 18, 3); fade(g, x, y, W, 24, '#0009', '#0000'); };
    for (let c = 0; c < 4; c++) { const X = c * C;
      if (c !== 3) leaf(X + (c === 1 ? 62 : 80), 62, c === 1 ? 132 : 96, 122, q() < .4); else small(X + 92, 84, 70, 92, true);
      if (c % 2 === 0) small(X + 92, C + 82, 72, 92, q() < .5);
      if (lit) mask(X, 2 * C + 176, C, 80); else { stones(g, X, 2 * C + 176, C, 80, q); fade(g, X, 2 * C + 176, C, 7, '#0006', '#0000'); }
      if (c === 0) door(X + 86, 2 * C + 66, 84, 190); else if (c === 1) small(X + 96, 2 * C + 78, 62, 70, q() < .5);
      else if (c === 2) { if (lit) mask(X + 30, 2 * C + 126, 190, 130); else { g.fillStyle = '#1c1612'; g.fillRect(X + 30, 2 * C + 126, 190, 130); for (let y = 0; y < 9; y++) for (let k = 0; k < 13; k++) { const x = X + 38 + k * 14.4 + (y % 2) * 6, Y = 2 * C + 134 + y * 13.6, R = 5.4 + q() * 1.8, d = g.createRadialGradient(x, Y, 1, x, Y, R); d.addColorStop(0, '#b39a78'); d.addColorStop(.7, '#8d7352'); d.addColorStop(1, '#3b2c20'); g.fillStyle = d; g.beginPath(); g.arc(x, Y, R, 0, 7); g.fill(); } } } // firewood stacked for winter
    }
    if (lit) mask(0, 3 * C, w, C); else stones(g, 0, 3 * C, w, C, q);
    for (let r = 0; r < 3; r++) { wood(0, r * C, w, 11, .8); if (!lit) { fade(g, 0, r * C + 11, w, 26, '#0007', '#0000'); for (let c = 0; c < 16; c++) { g.fillStyle = '#3a2d23'; g.fillRect(c * 64 + 26, r * C + 1, 13, 12); } for (let i = 0; i < 40; i++) fade(g, q() * w, r * C + 20, 2 + q() * 9, 30 + q() * 130, '#5a48343c', '#5a483400'); } }
  });
  T.house = hill(false); T.houseLit = hill(true);
  // Roofs, 3 by 6 metres each: left half split slate, right half old corrugated sheet
  T.slate = canvasTex(1024, 1024, (g, w, h) => {
    const q = rng(61), R = 22, H = h / R; g.fillStyle = '#3d3f42'; g.fillRect(0, 0, 512, h);
    for (let j = R; j >= -1; j--) for (let x = -20 - (j * 37 % 40); x < 512;) { const W = 34 + q() * 38, y = j * H + (q() - .5) * 5, d = H * 1.3; g.save(); g.beginPath(); g.rect(0, 0, 512, h); g.clip(); g.fillStyle = css(['#74777a', '#66696d', '#7f8180', '#5c6064', '#85817a', '#6e6b68'][q() * 6 | 0], .82 + q() * .3); g.beginPath(); g.moveTo(x + 1, y - 8); g.lineTo(x + W - 2, y - 8); g.lineTo(x + W - 2 - q() * 4, y + d - q() * 5); g.lineTo(x + W * .5, y + d + q() * 3); g.lineTo(x + 1 + q() * 4, y + d - q() * 5); g.closePath(); g.shadowColor = '#000c'; g.shadowBlur = 5; g.shadowOffsetY = 3; g.fill(); g.shadowColor = 'transparent'; if (q() < .22) { g.clip(); blotch(g, x + q() * W, y + q() * d, 8 + q() * 16, ['#a6a07a66', '#8f9a7455', '#c1bcae55'][q() * 3 | 0]); } g.restore(); x += W; }
    g.globalCompositeOperation = 'multiply'; photo(g, 'concrete', 0, 0, 512, h, 256, .7); g.globalCompositeOperation = 'source-over';
    for (let x = 512; x < w; x += 16) { fade(g, x, 0, 8, h, '#6f7577', '#b2b5b3', 'h'); fade(g, x + 8, 0, 8, h, '#b2b5b3', '#6f7577', 'h'); } for (const y of [0, h / 2]) { g.fillStyle = '#0007'; g.fillRect(512, y, 512, 4); }
    g.save(); g.beginPath(); g.rect(512, 0, 512, h); g.clip(); for (let i = 0; i < 80; i++) fade(g, 512 + q() * 512, q() * h * .8, 4 + q() * 26, 60 + q() * 220, ['#7a432688', '#6a3a2470', '#8d5a3866'][i % 3], '#6a3a2400'); for (let i = 0; i < 22; i++) blotch(g, 512 + q() * 512, q() * h, 20 + q() * 70, '#6b3d2670'); g.restore();
  });
  T.dull = canvasTex(4, 4, g => { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, 4, 4); });

  // Ground floors: 6 shop fronts side by side
  const goods = ['#a5483c', '#c49a45', '#48708f', '#5a8256', '#cfc7b4', '#8b5471', '#b9743f', '#b3a98f', '#6f523d', '#2f5d7a', '#d8d5ca'];
  const shops = lit => canvasTex(3072, 512, (g, w0, h0) => {
    g.scale(2, 2); const w = w0 / 2, h = h0 / 2, q = rng(21); if (!lit) { g.fillStyle = '#cfc8ba'; g.fillRect(0, 0, w, h); fade(g, 0, h - 90, w, 90, '#4a3f3200', '#4a3f32b0'); for (let i = 0; i < 40; i++) blotch(g, q() * w, q() * h, 20 + q() * 60, '#6b5f4c22'); }
    const ware = (x, y, W, H, k = 1) => { for (let X = x; X < x + W - 3;) { const b = 4 + q() * 8, t = H * (.45 + q() * .5), c = goods[q() * goods.length | 0]; g.fillStyle = css(c, k * (.7 + q() * .4)); g.fillRect(X, y - t, b, t); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(X, y - t, b * .25, t); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + b * .8, y - t, b * .2, t); if (q() < .5) { g.fillStyle = 'rgba(240,235,220,.4)'; g.fillRect(X + 1, y - t * .7, b - 2, t * .22); } X += b + .6; } };
    for (let s = 0; s < 6; s++) {
      const x = s * 256 + 22, W = 212, open = s % 2 === 0, y0 = 40, H = 210;
      if (lit) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - 12, 26, W + 24, 230); if (open) { g.clearRect(x, y0, W, H); g.globalAlpha = .6; const d = g.createRadialGradient(x + W / 2, 90, 10, x + W / 2, 130, 170); d.addColorStop(0, '#ffe2ae'); d.addColorStop(.5, '#b98242'); d.addColorStop(1, '#3a2410'); g.fillStyle = d; g.fillRect(x, y0, W, H); g.globalAlpha = 1; } continue; }
      if (open) { // a room in perspective: back wall, side walls, ceiling and floor
        const bx = x + 40, bw = W - 80, by = y0 + 26, bh = 118, poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(v => g.lineTo(...v)); g.fill(); };
        poly('#5f5140', [x, y0], [bx, by], [bx, by + bh], [x, y0 + H]); poly('#4c4133', [x + W, y0], [bx + bw, by], [bx + bw, by + bh], [x + W, y0 + H]); poly('#3a332a', [x, y0], [x + W, y0], [bx + bw, by], [bx, by]); poly('#4a3f33', [x, y0 + H], [bx, by + bh], [bx + bw, by + bh], [x + W, y0 + H]); g.fillStyle = '#7a6a52'; g.fillRect(bx, by, bw, bh);
        for (let k = 0; k < 5; k++) { const y = by + 22 + k * 21; g.fillStyle = '#3f2e20'; g.fillRect(bx, y, bw, 2); ware(bx + 1, y, bw - 2, 18, .75); }
        for (const e of [0, 1]) for (let k = 0; k < 4; k++) { g.save(); const X0 = e ? x + W : x; g.setTransform(2 * (e ? -40 : 40) / 60, 2 * -.18 * (1.6 - k * 1.1), 0, 2, 2 * X0, 2 * (y0 + 48 + k * 34)); ware(0, 0, 60, 24, .6); g.fillStyle = '#2c2018'; g.fillRect(0, 0, 60, 2); g.restore(); }
        blotch(g, x + W / 2, by + 10, 90, '#ffdc9c66'); g.fillStyle = '#fff6dc'; g.fillRect(x + W / 2 - 20, by + 2, 40, 2.4);
        if (s === 0) { for (let k = 0; k < 13; k++) { const c = goods[q() * goods.length | 0], X = x + 3 + k * 16, l = 66 + q() * 44; for (let u = 0; u < 15; u += 1.5) { g.fillStyle = css(c, .55 + .45 * Math.abs(Math.sin(u * .9 + k))); g.fillRect(X + u, y0 + 4, 1.6, l + Math.sin(u * .6) * 2); } if (k > 3 && k < 9) k = 8; } for (let k = 0; k < 4; k++) for (let t = 0; t < 7; t++) { g.fillStyle = css(goods[q() * goods.length | 0], .6 + t * .06); g.fillRect(x + 6 + k * 52, 244 - t * 6, 46, 5.4); g.fillStyle = '#0004'; g.fillRect(x + 6 + k * 52, 248.6 - t * 6, 46, 1.2); } }
        else if (s === 2) { for (let k = 0; k < 6; k++) { const X = x + 20 + k * 34, c = ['#a5483c', '#5f8f5c', '#c49a45', '#d8cfb8', '#b9743f', '#7a8a4a'][k], d = g.createLinearGradient(X - 17, 0, X + 17, 0); d.addColorStop(0, '#8d7a58'); d.addColorStop(.35, '#cdb88f'); d.addColorStop(1, '#5d4e36'); g.fillStyle = d; g.beginPath(); g.moveTo(X - 15, 250); g.quadraticCurveTo(X - 20, 226, X - 15, 212); g.lineTo(X + 15, 212); g.quadraticCurveTo(X + 20, 226, X + 15, 250); g.fill(); g.fillStyle = '#3a2c1c'; g.beginPath(); g.ellipse(X, 212, 15.5, 6, 0, 0, 7); g.fill(); for (let i = 0; i < 90; i++) { const a = q() * 6.28, R = Math.sqrt(q()); g.fillStyle = css(c, .55 + q() * .6); g.fillRect(X + Math.cos(a) * R * 13, 210 + Math.sin(a) * R * 4.6 - (1 - R) * 4, 2, 1.8); } } for (let k = 0; k < 9; k++) { g.fillStyle = css(goods[k], .8); g.fillRect(x + 8 + k * 22, y0 + 3, 1, 14); ware(x + 4 + k * 22, y0 + 42, 12, 26, .9); } }
        else { photo(g, 'bark', x + 4, 176, 128, 74, 90, 1); g.fillStyle = '#5a3a24b0'; g.fillRect(x + 4, 176, 128, 74); fade(g, x + 4, 176, 128, 74, '#0000', '#0009'); g.fillStyle = '#9c7a52'; g.fillRect(x, 171, 136, 6); g.fillStyle = '#fff3'; g.fillRect(x, 171, 136, 1.2); for (let k = 0; k < 7; k++) { const X = x + 10 + k * 13; fade(g, X, 158, 8, 13, '#f3efe4', '#9a958a'); } const d = g.createRadialGradient(x + 112, 148, 2, x + 116, 154, 20); d.addColorStop(0, '#f2f4f4'); d.addColorStop(.4, '#8d9496'); d.addColorStop(1, '#3a3f41'); g.fillStyle = d; g.beginPath(); g.ellipse(x + 116, 155, 16, 16, 0, 0, 7); g.fill(); g.fillStyle = '#8a2f28'; for (const X of [150, 180]) { g.fillRect(x + X, 212, 22, 4); g.fillRect(x + X + 1, 216, 2.4, 34); g.fillRect(x + X + 18, 216, 2.4, 34); } }
        fade(g, x, y0, W, 50, '#000a', '#0000'); fade(g, x, y0, 16, H, '#0009', '#0000', 'h'); fade(g, x + W - 16, y0, 16, H, '#0000', '#0009', 'h');
      } else { // rolled-down shutter
        photo(g, 'shutter', x, y0, W, H, 106); g.globalCompositeOperation = 'multiply'; g.fillStyle = ['#a9c6dc', '#e2e4dc', '#b7d3bd'][s >> 1]; g.fillRect(x, y0, W, H); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 26; i++) { const X = x + q() * W; fade(g, X, y0 + q() * 120, 1 + q() * 5, 30 + q() * 80, '#6b3a1c44', '#6b3a1c00'); } fade(g, x, y0 + H - 70, W, 70, '#3b302500', '#3b3025bb'); fade(g, x, y0, W, 22, '#000a', '#0000'); g.fillStyle = '#1d1d1d'; g.fillRect(x + W / 2 - 12, 226, 24, 5); for (let i = 0; i < 3; i++) if (q() < .7) { const X = x + 14 + q() * (W - 60), Y = 90 + q() * 60; g.fillStyle = ['#d8d2c0', '#c9b26a', '#b9c2c4'][i]; g.fillRect(X, Y, 24, 32); g.fillStyle = '#0006'; for (let l = 0; l < 5; l++) g.fillRect(X + 3, Y + 5 + l * 5, 8 + q() * 10, 1.6); }
      }
      photo(g, 'concrete', x - 12, 26, W + 24, 14, 130); g.fillStyle = '#0003'; g.fillRect(x - 12, 26, W + 24, 14); for (const X of [x - 12, x + W]) { photo(g, 'concrete', X, 40, 12, 216, 130); fade(g, X, 40, 12, 216, '#0002', '#0006'); } photo(g, 'concrete', x - 12, 250, W + 24, 6, 130);
    }
  });
  T.shop = shops(false); T.shopLit = shops(true);

  // Invented, generic shop names
  const names = ['किराना पसल', 'MOMO GHAR', 'चिया नास्ता', 'Mobile Center', 'खाजा घर', 'TAILORING', 'कपडा पसल', 'Pashmina & Shawl', 'औषधि पसल', 'PHARMACY', 'सुन चाँदी', 'Himal Trekking Gear', 'फलफूल पसल', 'Moto Workshop', 'मःमः पसल', 'STATIONERY', 'भाँडा पसल', 'Singing Bowls', 'थकाली भान्छा', 'THAKALI KITCHEN', 'पुस्तक पसल', 'Thanka Gallery', 'मिठाई पसल', 'Cold Store', 'हार्डवेयर', 'Hair Cutting', 'जुत्ता पसल', 'Fancy Store', 'मसला पसल', 'Spice House', 'तरकारी पसल', 'Lassi & Curd'];
  const inks = [['#c21f2c', '#fff'], ['#f3c21b', '#8c1420'], ['#0d5fa6', '#fff'], ['#1c7a43', '#ffe98a'], ['#ffffff', '#b8152a'], ['#5b2375', '#ffd94a'], ['#e8641b', '#fff'], ['#16324b', '#ffcf3f']];
  T.signs = canvasTex(1024, 1024, (g) => {
    names.forEach((n, i) => {
      const x = (i % 2) * 512, y = (i >> 1) * 64, [a, b] = inks[i * 5 % 8];
      g.fillStyle = a; g.fillRect(x, y, 512, 64); g.strokeStyle = b; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, 502, 54);
      g.fillStyle = b; g.font = '700 38px "Baloo 2", "Nirmala UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + 256, y + 35, 470);
    }); g.globalCompositeOperation = 'multiply'; photo(g, 'plaster', 0, 0, 1024, 1024, 256, .55); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 16; i++) { fade(g, 0, i * 64, 1024, 22, '#fff2', '#fff0'); fade(g, 0, i * 64 + 40, 1024, 24, '#2a1c1000', '#2a1c1066'); } for (let i = 0; i < 260; i++) fade(g, r() * 1024, (r() * 16 | 0) * 64, 1 + r() * 4, 20 + r() * 40, '#3a241455', '#3a241400');
  }, { repeat: false });
  T.glow = canvasTex(64, 64, g => { const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, '#fff'); d.addColorStop(.25, '#ffd890aa'); d.addColorStop(1, '#ffb04000'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); }, { repeat: false });
  T.blob = canvasTex(64, 64, g => { const d = g.createRadialGradient(32, 32, 4, 32, 32, 32); d.addColorStop(0, '#000a'); d.addColorStop(1, '#0000'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); }, { repeat: false });
  return T;
}

export const boardTex = (np, en) => canvasTex(512, 192, (g, w, h) => {
  g.fillStyle = '#0f6b3c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 74px "Baloo 2", "Nirmala UI", sans-serif'; g.fillText(np, w / 2, 94, 460);
  g.font = '600 46px "Baloo 2", sans-serif'; g.fillText(en, w / 2, 156, 460);
}, { repeat: false });
