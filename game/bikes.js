// Builds the motorcycles. Local axes: +x rider's left, +y up, +z forward; origin on the ground, mid-wheelbase.
import * as THREE from 'three';
import { Geo, loft, tube, rng } from './geo.js'; import { age } from './wear.js';
import { canvasTex } from './textures.js';
import { SPECS } from './specs.js';
import { drawHunter, drawPod, drawXpulse, drawHimalayan, drawSpeedo, drawTacho, drawClassic, drawDuke } from './meters.js';
import { mirrorMat } from './mirrors.js';
import * as CL from './classic.js'; import * as HU from './hunter.js'; import * as DK from './duke.js'; import * as GT from './gt.js'; import * as XP from './xpulse.js'; import * as HM from './himalayan.js'; import * as TL from './tall.js'; import * as LK from './lock.js';
import { V, sheet, upward, skin, merge, cast, circle, lathe, rbox, along, sideUV, fuse } from './shapes.js';
export { SPECS } from './specs.js';
export { buildRider } from './rider.js';

const M = (color, roughness = .5, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const hex = c => '#' + c.toString(16).padStart(6, '0');

// ---- shared surface textures ----
let TX; const textures = () => TX || (TX = {
  tread: canvasTex(256, 128, (g, w, h) => { // road tyre grooves: around = x, across = y
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineWidth = 5;
    for (let i = -1; i < 5; i++) for (const s of [-1, 1]) { const x = i * 64 + (s > 0 ? 32 : 0); g.beginPath(); g.moveTo(x, h / 2 + s * 5); g.quadraticCurveTo(x + 26, h / 2 + s * 16, x + 40, h / 2 + s * 36); g.stroke(); g.beginPath(); g.moveTo(x + 34, h / 2 + s * 12); g.lineTo(x + 58, h / 2 + s * 30); g.stroke(); }
  }, { srgb: false }),
  seat: canvasTex(256, 512, (g, w, h) => { // stitched ribs: around = x, along = y
    g.fillStyle = '#aaa'; g.fillRect(0, 0, w, h); for (let y = 40; y < h - 40; y += 21) { const d = g.createLinearGradient(0, y, 0, y + 21); d.addColorStop(0, '#333'); d.addColorStop(.35, '#fff'); d.addColorStop(.7, '#fff'); d.addColorStop(1, '#333'); g.fillStyle = d; g.fillRect(28, y, 72, 21); }
    g.strokeStyle = '#111'; g.lineWidth = 3; g.setLineDash([7, 4]); for (const x of [26, 102]) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, h - 30); g.stroke(); } const r = rng(4); for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? '#0002' : '#fff2'; g.fillRect(r() * w, r() * h, 2, 2); }
  }, { srgb: false }),
  grain: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 5200; i++) { g.fillStyle = r() < .5 ? '#0003' : '#fff3'; g.fillRect(r() * w, r() * h, 1.6, 1.6); } }, { srgb: false }),
  plate: canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#b5121b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 58px "Baloo 2","Nirmala UI",sans-serif'; g.fillText('बा ०० प', w / 2, 72); g.fillText('००००', w / 2, 134); }, { repeat: false }),
});
// Paint job: X/Y convert bike coordinates (z forward, y up) to canvas pixels.
// Key off: the clocks go dark. Needles stay visible, screens go black.
function shade(c, d) { if (!(d.dark > 0)) return; const g = c.getContext('2d'); g.fillStyle = `rgba(6,7,9,${d.dark})`; g.fillRect(0, 0, c.width, c.height); }
function paintTex(id, base, second, line, f, metal) {
  return canvasTex(2048, 1210, (g, W, H) => {
    const X = z => (z + 1.1) / 2.2 * W, Y = y => H - y / 1.3 * H, path = pts => { g.beginPath(); pts.forEach((p, i) => i ? (p.length > 2 ? g.bezierCurveTo(X(p[0]), Y(p[1]), X(p[2]), Y(p[3]), X(p[4]), Y(p[5])) : g.lineTo(X(p[0]), Y(p[1]))) : g.moveTo(X(p[0]), Y(p[1]))); };
    g.fillStyle = hex(base); g.fillRect(0, 0, W, H);
    g.lineJoin = 'round';
    if (id === 'duke') DK.paint(g, path, { second, line });
    else if (id === 'hunter') { // dark lower tank with twin pinstripes
      const edge = [[.5, .858], [.36, .862, .25, .835, .14, .79], [.06, .757, -.04, .742, -.22, .745]]; path([...edge, [-.22, .6], [.5, .6]]); g.fillStyle = hex(second); g.fill();
      for (const [o, w] of [[0, 9], [.013, 4]]) { path(edge.map(p => p.map((v, i) => i % 2 ? v + o : v))); g.strokeStyle = hex(line); g.lineWidth = w; g.stroke(); }
      
    } else if (id === 'gt') { // one deep colour, a fine double line along the tank and dark side panels
      if (f.band) { // broad cream band round the front of the tank between gold lines
        const a = [[.245, .98], [.245, .9, .22, .82, .15, .68]], b = [[.335, .98], [.335, .9, .315, .8, .25, .68]]; path([a[0], a[1], [b[1][4], b[1][5]], [b[1][2], b[1][3], b[1][0], b[1][1], ...b[0]]]); g.fillStyle = hex(f.band); g.fill();
        for (const [q, s] of [[a, -1], [b, 1]]) for (const [o, w] of [[0, 7], [.009, 3]]) { path(q.map(p => p.map((v, i) => i % 2 ? v : v + s * o))); g.strokeStyle = hex(line); g.lineWidth = w; g.stroke(); }
      }
      for (const [o, w] of [[0, 8], [.012, 3]]) { path([[.46, .8 + o], [.3, .762 + o, .1, .75 + o, -.24, .748 + o]]); g.strokeStyle = hex(line); g.lineWidth = w; g.stroke(); path([[-.6, .83 + o], [-.92, .872 + o]]); g.stroke(); }
      
    } else if (id === 'classic') CL.paint(g, W, H, path, { base, line, f, metal });
    else (id === 'xpulse' ? XP : HM).paint(g, path, { second, line });
  }, { repeat: false, srgb: !metal });
}

const NOCAST = new Set(['glass', 'lens', 'hole', 'line', 'bowl', 'brass', 'button', 'mirrorL', 'mirrorR', 'blinkL', 'blinkR', 'lamp', 'tail', 'plate', 'spring', 'badge', 'word', 'stitch', 'drl', 'edge', 'bpad', 'smoke']); // too small to cast a visible shadow
export function buildBike(id, colorIndex = 0) {
  const s = SPECS[id], [, base, second, line, fin] = s.colors[colorIndex] || s.colors[0], f = CL.finish(fin), gt = id === 'gt', cl = id === 'classic', hunter = id === 'hunter' || gt || cl, xp = id === 'xpulse', hima = id === 'himalayan', dk = id === 'duke', ht = id === 'hunter', rj = cl || ht /* same 350 engine */, wire = (cl || gt) && !f.alloy, tall = xp || hima, wet = hima || dk, tx = textures(), D = { side: THREE.DoubleSide };
  const pTex = paintTex(id, base, second, line, f), coat = { clearcoat: hima || xp ? .18 : cl || gt ? .5 : .32, clearcoatRoughness: hima || xp ? .45 : cl || gt ? .2 : .32, envMapIntensity: .8, ...D };
  const mat = {
    paint: new THREE.MeshPhysicalMaterial({ map: pTex, roughness: hima || xp ? .55 : .46, metalness: 0, ...coat }), second: new THREE.MeshPhysicalMaterial({ color: second, roughness: .48, metalness: 0, ...coat }), line: M(line, .4, .1), coat: new THREE.MeshPhysicalMaterial({ color: base, roughness: hima || xp ? .55 : .46, metalness: 0, ...coat }),
    black: M(0x17181a, .5, .25, D), plastic: M(0x1a1b1d, .78, 0, { bumpMap: tx.grain, bumpScale: .4, ...D }), satin: M(0x2a2c2f, .4, .6), engine: M(hima ? 0x3c3f42 : (gt || cl) && f.engine === 'alu' ? 0xa4a8ab : 0x1c1d1f, (gt || cl) && f.engine === 'alu' ? .3 : .46, (gt || cl) && f.engine === 'alu' ? .88 : .65), rubber: M(0x141414, .9, 0, D), tyre: M(0x191919, .93, 0, { bumpMap: hunter || dk ? tx.tread : null, bumpScale: 3 }), seat: M(hima ? 0x3a2f28 : 0x1d1c1c, .82, 0, { bumpMap: tx.seat, bumpScale: 2.2 }),
    cast: M(0x2b2e32, .43, .78, { bumpMap: tx.grain, bumpScale: .22, envMapIntensity: 1.35 }), bar: M(0x1d1f23, .24, .82, { envMapIntensity: 1.45 }), lens: M(0x000000, .05, 0, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), // cockpit: rough castings, polished black steel, meter glass
    chrome: M(0xdadddf, .13, 1), pipe: M(0xd2d4d4, .17, 1), spoke: M(0xb9bbba, .3, 1), disc: M(0x8d8e8d, .36, .95), alu: M(0xb4b8bb, .32, .95), steel: M(0x85898c, .36, .95, D), header: M(0x9a8a78, .28, .95), gold: M(0xb58128, .28, .95), spring: M(hunter ? 0x202124 : xp ? 0xb5121b : 0xc79a35, .4, .4), hole: M(0x050505, 1, 0, D), brass: M(0x8d7a45, .4, .8),
    yoke: M(0x9ea2a6, .33, .88, { bumpMap: tx.grain, bumpScale: .12, envMapIntensity: 1.2 }),
    glass: M(0xdfe8ec, .04, .1, { transparent: true, opacity: .26, depthWrite: false, ...D }), mirrorL: mirrorMat(1, hunter ? 1 : tall ? TL.mirrorAspect(id) : 1.54), mirrorR: mirrorMat(-1, hunter ? 1 : tall ? TL.mirrorAspect(id) : 1.54), plate: new THREE.MeshLambertMaterial({ map: tx.plate, ...D }),
    lamp: M(0xffffff, .2, 0, { emissive: 0xfff2d8, emissiveIntensity: .5 }), tail: M(0x9a0b0b, .22, 0, { emissive: 0xff1a10, emissiveIntensity: .35 }), blinkL: M(0xe07a10, .22, 0, { emissive: 0xff8a00, emissiveIntensity: 0 }), blinkR: M(0xe07a10, .22, 0, { emissive: 0xff8a00, emissiveIntensity: 0 }), button: M(0xc02a1c, .5),
  };
  if (cl) {
    mat.seat = new THREE.MeshPhysicalMaterial({ color: f.seat, roughness: .56, bumpMap: tx.grain, bumpScale: .9, clearcoat: .18, clearcoatRoughness: .5, ...D }); mat.stitch = M(0xe6dcc6, .8); mat.exh = M(0x1d1e20, .42, .6, D); mat.mshell = M(0x141517, .3, .5); mat.tailbox = f.fork === 'coat' ? mat.coat : mat.black;
    if (f.matt) for (const m of [mat.paint, mat.coat]) { m.roughness = .5; m.clearcoat = .25; m.clearcoatRoughness = .45; m.metalness = .35; } if (f.tank === 'chrome') { const t = mat.pMetal = paintTex(id, base, second, line, f, true); Object.assign(mat.paint, { metalnessMap: t, roughnessMap: t, metalness: 1, roughness: 1, clearcoat: .5, envMapIntensity: .9 }); }
  }
  if (ht || dk || gt) { mat.exh = M(0x1b1c1e, .44, .55, D); mat.stitch = M(ht ? 0x6d6f70 : gt ? 0xb9b2a0 : f.accent, .8); mat.seat = new THREE.MeshPhysicalMaterial({ color: 0x1b1a1a, roughness: .62, bumpMap: tx.grain, bumpScale: 1, clearcoat: .12, clearcoatRoughness: .55, ...D }); }
  if (tall) { mat.trim = M(0x191a1c, .6, .05, { bumpMap: tx.grain, bumpScale: .3, ...D }); mat.smoke = M(0x14181b, .07, .1, { transparent: true, opacity: .66, depthWrite: false, ...D }); mat.edge = M(0xcfe0e4, .12, 0, { transparent: true, opacity: .5, depthWrite: false }); mat.exh = M(0x1b1c1e, .44, .55, D); mat.arm = M(0xa9adb0, .42, .8); mat.engine = M(hima ? 0x43474a : 0x26282a, .45, .68); mat.spring = M(xp ? 0xb5121b : f.gold ? 0xc79a35 : 0xd9d8d2, .4, .35); mat.stitch = M(xp ? second === 0x0c49a8 ? 0x5f8fe0 : 0x8b9096 : 0xa08d6c, .8); mat.seat = new THREE.MeshPhysicalMaterial({ color: hima ? 0x241f1c : 0x1b1a1a, roughness: .66, bumpMap: tx.grain, bumpScale: 1.1, clearcoat: .1, clearcoatRoughness: .55, ...D }); if (f.gold) mat.rim = M(0x9c7430, .34, .8, D); }
  if (f.mirror) Object.assign(mat.paint, { roughness: .1, metalness: 1, envMapIntensity: 1 });
  if (dk) { mat.rim = M(f.wheel, .42, .25, D); mat.frame = M(f.frame, .36, .3); mat.arm = M(0xa9adb0, .42, .8); mat.spring = M(0xe9e9e6, .4, .3); mat.drl = M(0xffffff, .2, 0, { emissive: 0xeaf4ff, emissiveIntensity: 1.1 }); mat.engine = M(0x2a2c2f, .44, .7); mat.header = M(0x8f8a84, .3, .95); }
  const root = new THREE.Group(), body = new THREE.Group(), steer = new THREE.Group(); root.add(body);
  const add = (g, m, p = body, pos, rot) => { const o = new THREE.Mesh(g, mat[m]); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); o.castShadow = !NOCAST.has(m); p.add(o); return o; };
  const at = (g, m, p, mtx) => { g.applyMatrix4(mtx); return add(g, m, p); };
  const box = (x, y, z, a, b, c, m, p = body, rot, r = .006) => add(rbox(a, b, c, r), m, p, [x, y, z], rot);
  const cylX = (x, y, z, r, l, m, p = body, r2 = r, seg = r > .03 ? 22 : r > .012 ? 14 : 10) => add(new THREE.CylinderGeometry(r2, r, l, seg), m, p, [x, y, z], [0, 0, -Math.PI / 2]);
  const cylZ = (x, y, z, r, l, m, p) => add(new THREE.CylinderGeometry(r, r, l, 18), m, p, [x, y, z], [Math.PI / 2, 0, 0]);
  const pipe = (pts, r, m, p = body, seg = 24, rad = 8) => add(tube(pts, r, Math.ceil(seg * (r < .007 ? 1.2 : .6)), r < .007 ? 5 : r < .0125 ? 6 : rad), m, p);
  const rod = (a, b, r, m, p = body, r2 = r, seg = r > .015 ? 14 : 8) => { const A = V(...a), k = along(A, V(...b)); return at(new THREE.CylinderGeometry(r2, r, k.l, seg).translate(0, k.l / 2, 0), m, p, k.m); };
  const beam = (a, b, w, h, m, p = body) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), o = add(rbox(w, h, d.length(), Math.min(w, h) * .25), m, p); o.position.copy(A).add(B).multiplyScalar(.5); o.lookAt(o.position.clone().add(d)); return o; };
  const bolt = (x, y, z, e, r = .006, m = 'alu', p = body) => cylX(x + e * .003, y, z, r, .008, m, p, r * .9, 6);
  const both = f => { f(1); f(-1); };
  const zf = s.base / 2, zr = -zf;

  // ---- wheels ----
  const wheel = (R, w, front) => {
    const g = new THREE.Group(), ri = cl ? (front ? .243 : .23) : gt ? .231 : hunter || dk ? .217 : front ? .268 : xp ? .231 : .218, hw = w / 2, mid = (R + ri) / 2, k = tall ? .008 : 0, T = R - k;
    const half = [[ri - .003, .6], [ri + .012, .84], [mid - .004, 1], [T - .026, .97], [T - .011, .76], [T - .003, .4]], prof = [...half.map(([r, x]) => [r, -x * hw]), [T, 0], ...half.map(([r, x]) => [r, x * hw]).reverse()];
    const ty = lathe(prof, 'x', 48, true), uv = ty.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 22); add(ty, 'tyre', g);
    if (tall) { const kn = new Geo(), n = front ? 40 : 34; for (let i = 0; i < n; i++) for (const [x, off, a, b, tilt] of [[-.27, 0, .36, .026, 0], [.27, .5, .36, .026, 0], [-.76, .5, .24, .03, .6], [.76, 0, .24, .03, -.6]]) { kn.m = new THREE.Matrix4().makeRotationX((i + off) / n * 6.28319).multiply(new THREE.Matrix4().makeTranslation(x * hw, T - (Math.abs(x) > .5 ? .009 : 0), 0)).multiply(new THREE.Matrix4().makeRotationZ(tilt)); kn.box(0, .002, 0, a * w, .016, b, 0xffffff, .86, .84); } add(kn.build(), 'tyre', g); }
    // Rim with a proper lip and well
    const rw = hw * .66, rp = [[ri + .006, -rw], [ri + .007, -rw + .004], [ri - .004, -rw + .009], [ri - .013, -rw * .5], [ri - .02, 0], [ri - .013, rw * .5], [ri - .004, rw - .009], [ri + .007, rw - .004], [ri + .006, rw]].reverse();
    const rm = tall && !hima ? 'black' : 'satin'; add(lathe(rp, 'x', 48), rm, g).material = mat.rim || (mat.rim = wire ? M(0xdfe3e6, .14, 1, D) : M(rm === 'black' ? 0x1b1c1e : 0x26282b, .38, .7, D)); both(e => add(new THREE.TorusGeometry(ri - .001, .0022, 6, 56), wire ? 'chrome' : cl ? 'black' : hunter ? 'line' : dk ? 'rim' : 'alu', g, [e * (rw + .0005), 0, 0], [0, Math.PI / 2, 0]));
    add(lathe([[.014, -.052], [.03, -.052], [.034, -.04], [.026, -.026], [.026, .026], [.034, .04], [.03, .052], [.014, .052]].map(p => [p[0] * (front ? 1 : 1.35), p[1] * w / .11]), 'x', 28), wire ? 'alu' : tall ? 'black' : 'satin', g); cylX(0, 0, 0, .0085, w + .13, 'steel', g); both(e => cylX(e * (w / 2 + .062), 0, 0, .014, .012, 'alu', g, .014, 6));
    if (cl && f.alloy) { // ten slim swept spokes
      const sp = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28319, L = [], N = []; for (let j = 0; j <= 7; j++) { const t = j / 7, q = .03 + (ri - .04) * t, w = .0125 - .009 * t * (1 - t) * 2 + .003 * t ** 6, b = a + .34 * t * t - .1 * t, z = Math.cos(b) * q, y = Math.sin(b) * q; L.push([z - Math.sin(b) * w, y + Math.cos(b) * w]); N.unshift([z + Math.sin(b) * w, y - Math.cos(b) * w]); } sp.push(cast([...L, ...N], -.012, .024, 1, { bevel: .0035, smooth: false, steps: 2 })); } add(merge(sp), 'satin', g);
    } else if (tall || wire) { const sp = [], c = new THREE.CylinderGeometry(.0017, .0017, 1, 5); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.28319, b = a + (i % 2 ? .55 : -.55), A = V((i % 4 < 2 ? 1 : -1) * .038 * w / .11, Math.cos(b) * .034, Math.sin(b) * .034), B = V(0, Math.cos(a) * (ri - .012), Math.sin(a) * (ri - .012)), q = along(A, B); sp.push(c.clone().translate(0, .5, 0).scale(1, q.l, 1).applyMatrix4(q.m)); const n = new THREE.CylinderGeometry(.0032, .0032, .014, 6); n.applyMatrix4(new THREE.Matrix4().makeTranslation(0, q.l - .004, 0).premultiply(q.m)); sp.push(n); } add(merge(sp), 'spoke', g); }
    else { const sp = []; for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { const a = i / 5 * 6.28319, f = (r, t) => [Math.sin(a + t) * r, Math.cos(a + t) * r], A = f(.03, e * .3), B = f(.12, e * .1), C = f(ri - .012, e * .2), w0 = .0105, off = (p, q, k) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / l * k, (q[0] - p[0]) / l * k]; }, o1 = off(A, B, w0), o2 = off(B, C, w0 * .85), add2 = (p, o) => [p[0] + o[0], p[1] + o[1]], neg = o => [-o[0], -o[1]]; sp.push(cast([add2(A, o1), add2(B, o1), add2(C, o2), add2(C, neg(o2)), add2(B, neg(o1)), add2(A, neg(o1))], -.013, .026, 1, { bevel: .0035, smooth: false, steps: 2 })); } add(merge(sp), dk ? 'rim' : 'satin', g); }
    // Drilled disc, carrier and (rear) sprocket
    const dr = front ? (hunter ? .15 : .16) : .12, h = []; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28319, r = dr - (i % 3) * .009 - .01; h.push([Math.cos(a) * r, Math.sin(a) * r, .0034]); } h.push([0, 0, dr * .72]);
    add(cast(circle(0, 0, dr, 48), w * .5 + .012, .005, 1, { bevel: 0, smooth: false, holes: h }), 'disc', g); const ca = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28319; ca.push([Math.cos(a) * dr * .75, Math.sin(a) * dr * .75], [Math.cos(a + .12) * dr * .72, Math.sin(a + .12) * dr * .72], [Math.cos(a + .52) * .037, Math.sin(a + .52) * .037], [Math.cos(a + .95) * dr * .72, Math.sin(a + .95) * dr * .72]); } add(cast(ca, w * .5 + .008, .006, 1, { bevel: .001, smooth: false, steps: 1, holes: [[0, 0, .012]] }), 'satin', g);
    if (!front) { const t = []; for (let i = 0; i < 76; i++) { const a = i / 76 * 6.28319, r = i % 2 ? .098 : .091; t.push([Math.cos(a) * r, Math.sin(a) * r]); } add(cast(t, w * .5 + .022, .006, -1, { bevel: 0, smooth: false, holes: [0, 1, 2, 3, 4].map(i => [Math.cos(i * 1.2566) * .062, Math.sin(i * 1.2566) * .062, .018]) }), 'steel', g); }
    fuse(g); return g;
  };
  const rearWheel = wheel(s.rr, s.rw, false); rearWheel.position.set(0, s.rr, zr);
  // Everything that swings with the rear wheel hangs from the pivot; `sw` uses normal bike coordinates.
  const by0 = tall ? .4 : .37, arm = new THREE.Group(), sw = new THREE.Group(), shocks = []; arm.position.set(0, by0, -.25); sw.position.set(0, -by0, .25); arm.add(sw); body.add(arm); sw.add(rearWheel);
  const shock = (a, b) => { const g = new THREE.Group(), d = b.clone().sub(a); g.position.copy(a); g.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); body.add(g); shocks.push({ g, b, l: d.length(), r: a.clone().sub(arm.position) }); return g; };

  // ---- steering assembly: pivot at the steering head, raked back ----
  const headY = tall ? .98 : gt || dk ? .9 : cl ? .88 : .86, rake = tall ? .47 : .436, headZ = zf - (headY - s.fr) * Math.tan(rake) - .035;
  steer.position.set(0, headY, headZ); steer.rotation.x = -rake; const spin = new THREE.Group(); steer.add(spin); body.add(steer);
  const inv = new THREE.Matrix4().compose(steer.position, new THREE.Quaternion().setFromEuler(steer.rotation), V(1, 1, 1)).invert(), L = (x, y, z) => V(x, y, z).applyMatrix4(inv);
  const up = new THREE.Group(); up.rotation.x = rake; spin.add(up); const U = (x, y, z) => [x, y - headY, z - headZ]; // level frame, for parts given in bike coordinates
  const low = new THREE.Group(), lup = new THREE.Group(), boots = []; spin.add(low); lup.rotation.x = rake; low.add(lup); // the part of the fork that moves with the wheel
  const frontWheel = wheel(s.fr, s.fw, true); frontWheel.position.set(...U(0, s.fr, zf)); lup.add(frontWheel);
  const axle = L(0, s.fr, zf - .012), fx = tall || dk ? .1 : .092, len = .07 - axle.y, fork = (prof, m, e, y0, p = spin) => add(lathe(prof, 'y', 16), m, p, [e * fx, y0, axle.z]);
  both(e => {
    if (wet) { // upside-down fork
      fork([[.012, 0], [.0215, .002], [.0215, len * .66]], 'chrome', e, axle.y, low); fork([[.0225, 0], [.0305, .004], [.0305, .03], [.0275, .04], [.0275, len * .57], [.026, len * .575]], f.gold ? 'gold' : 'bar', e, axle.y + len * .43);
    } else {
      const hl = len * .5, rb = [[.0225, hl - .012], [.034, hl - .008]]; fork([[.012, -.02], [.023, -.018], [.0265, .02], [.0265, hl * .5], [.029, hl * .55], [.029, hl * .93], [.0315, hl * .95], [.0315, hl], [.022, hl + .004]], gt || cl ? 'alu' : hunter ? 'black' : 'satin', e, axle.y, low);
      if (cl) add(lathe([[.0335, hl + .022], [.0385, hl + .022], [.0385, hl + .03], [.0375, hl + .036], [.0385, len - .1], [.04, len - .07]], 'y', 28), f.fork, spin, [e * fx, axle.y, axle.z]); // tube the lower leg slides into
      else for (let i = 0; i < 11; i++) rb.push([.0245, hl + .004 + i * .017], [.0335 - i * .0004, hl + .0125 + i * .017]); if (!cl) { rb.push([.0225, hl + .2]); const g = new THREE.Group(); g.position.set(e * fx, axle.y + hl + .2, axle.z); spin.add(g); boots.push(g); add(lathe(rb.map(([r, y]) => [r, y - hl - .2]), 'y', 16), 'rubber', g); } fork([[.0205, hl + .1], [.0205, len], [.019, len + .004]], 'chrome', e, axle.y);
    }
    add(new THREE.CylinderGeometry(.013, .013, .006, 6), 'alu', spin, [e * fx, .076, axle.z]); add(rbox(.04, .075, .055, .012), xp ? 'satin' : 'black', low, [e * fx, axle.y + .01, axle.z + .008]);
  });
  for (const [y, h, m] of [[.045, .036, gt ? 'yoke' : 'cast'], [-.12, .042, 'black']]) { both(e => { add(lathe([[.03, -h / 2], [.04, -h / 2 + .004], [.04, h / 2 - .004], [.036, h / 2]], 'y', 26), m, spin, [e * fx, y, axle.z]); }); const o = add(cast([[-.035, -.095], [.03, -.1], [axle.z + .024, -.09], [axle.z + .034, 0], [axle.z + .024, .09], [.03, .1], [-.035, .095], [-.045, 0]], y - h / 2, h, 1, { bevel: .005, seg: 32 }), m, spin); o.rotation.set(0, 0, 0); o.geometry.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); { const a = o.geometry; for (const q of Object.values(a.attributes)) for (let i = 0; i < q.count; i += 3) for (let k = 0; k < q.itemSize; k++) { const t = q.getComponent(i, k); q.setComponent(i, k, q.getComponent(i + 1, k)); q.setComponent(i + 1, k, t); } } }
  if (!gt) add(new THREE.CylinderGeometry(.019, .021, .014, 6), 'steel', spin, [0, .07, 0]); add(new THREE.CylinderGeometry(.026, .026, .012, 24), 'black', spin, [0, .06, 0]);
  { // caliper on the disc side, with hose
    const cx = s.fw / 2 + .016, c = U(0, s.fr, zf), a = 2.35, q = [cx, c[1] + Math.cos(a - .55) * .14, c[2] + Math.sin(a) * -.14 + .02]; add(cast([[-.036, -.05], [.03, -.045], [.04, 0], [.03, .05], [-.036, .045], [-.045, 0]], -.026, .052, 1, { bevel: .009 }), hunter || dk ? 'black' : 'gold', lup, [q[0], c[1] + .055, c[2] - .135], [.5, 0, 0]);
    both(k => cylX(q[0] + .028, c[1] + .055 + k * .02, c[2] - .135 + k * .011, .011, .006, 'steel', lup)); pipe([[q[0], c[1] + .1, c[2] - .13], [.095, c[1] + .24, c[2] - .2], [.1, -.17, .07]], .0042, 'rubber', lup, 16, 6); pipe([[.1, -.18, .07], [.09, -.11, .075], [.05, -.05, .07], [-.06, .05, .05]], .0042, 'rubber', up, 16, 6);
  }

  // ---- mudguards ----
  const guard = (R, a0, a1, w, m, p, c, crown = .02, taper = .25) => { const g = sheet((u, v) => { const a = a0 + (a1 - a0) * u, t = v * 2 - 1, k = w / 2 * (1 - taper * Math.max(0, Math.abs(u * 2 - 1) - .55) / .45), r = R + crown * (1 - Math.abs(t) ** 2.6) - .022 * Math.max(0, Math.abs(t) - .8) / .2; return [t * k, Math.cos(a) * r, Math.sin(a) * r]; }, 30, 14); return add(upward(g), m, p, c); };
  const wc = U(0, s.fr, zf);
  if (cl) { const q = CL.mudguard({ add, f }, s.fr + .03, -1.92, .74, .136, .062, lup, wc); both(e => { for (const a of [-1.62, .42]) { const p = q(a, e > 0 ? .985 : .015); rod([p[0] + e * .002, p[1], p[2]], [e * .084, wc[1] + .012, wc[2] - .008], .0052, 'black', lup); bolt(p[0], p[1], p[2], e, .007, 'chrome', lup); } }); }
  else if (hunter || dk) { guard(s.fr + .018, -1.0, .52, .135, 'black', lup, wc); both(e => { rod([e * .07, wc[1] + (s.fr + .02) * Math.cos(-.75), wc[2] + (s.fr + .02) * Math.sin(-.75)], [e * .085, wc[1] + .02, wc[2] - .02], .0045, 'black', lup); rod([e * .068, wc[1] + s.fr + .015, wc[2] - .05], [e * .09, wc[1] + .24, wc[2] - .13], .006, 'black', lup); }); }
  if (hima) { guard(s.fr + .02, -.85, .35, .125, 'plastic', lup, wc); both(e => beam([e * .062, wc[1] + s.fr - .01, wc[2] - .06], [e * .088, wc[1] + .2, wc[2] - .115], .008, .03, 'plastic', lup)); }
  if (tall) { // high beak: a tapered blade with a raised spine
    const z0 = xp ? -.26 : -.2, z1 = xp ? .2 : .13, y0 = xp ? .815 : .845, fn = d => (u, v) => { const t = v * 2 - 1, w = (xp ? .068 : .07) * (u < .3 ? .72 + u * .93 : 1 - ((u - .3) / .7) ** 2.2 * .62), z = z0 + (z1 - z0) * u * (1 - .06 * t * t), y = y0 + .05 * Math.sin(Math.min(1, u * 1.25) * Math.PI * .62) - .045 * Math.max(0, u - .5) * 1.4, q = Math.abs(t); return [t * w, y - headY + .012 * Math.exp(-((t / .22) ** 2)) - .028 * Math.max(0, q - .62) / .38 - d, zf + z - headZ]; };
    add(sideUV(upward(sheet(fn(0), 26, 16)), headY, headZ), 'paint', up); add(sheet(fn(.004), 26, 16), 'plastic', up); for (const v of [0, 1]) add(tube(Array.from({ length: 21 }, (_, i) => fn(.002)(i / 20, v)), .0032, 44, 7), 'trim', up); add(tube(Array.from({ length: 11 }, (_, i) => fn(.002)(1, i / 10)), .0032, 24, 7), 'trim', up); both(e => { for (const u of [.12, .3]) add(new THREE.CylinderGeometry(.0062, .0068, .004, 16), 'steel', up, fn(-.002)(u, .5 + e * .27)); }); add(rbox(.1, .03, .12, .01), 'plastic', up, [0, y0 + .01 - headY, zf - .2 - headZ]);
  }

  // ---- headlight ----
  const hl = hunter ? [0, gt ? .94 : cl ? .94 : .925, headZ + (cl ? .212 : ht ? .19 : .205)] : hima ? [0, 1.005, headZ + .215] : dk ? [0, .965, headZ + .2] : [0, .985, headZ + .2], hr = rj ? .09 : hunter ? .096 : hima ? .083 : .072, hp = U(...hl), hg = new THREE.Group(); hg.position.set(...hp); up.add(hg);
  if (dk) DK.face({ add, both, up, hg, hp, headY, headZ, box, beam }); else {
  if (!cl) add(lathe([[.0, -.11], [.03, -.108], [.06, -.09], [.081, -.055], [.09, -.015], [.09, .008]].map(p => [p[0] * hr / .083, p[1]]), 'y', 36, true).rotateX(Math.PI / 2), xp ? 'plastic' : 'black', hg); if (ht || gt || hima) add(lathe([[hr * 1.0, -.014], [hr * 1.09, -.012], [hr * 1.1, 0], [hr * 1.075, .011], [hr * 1.01, .015], [hr * .97, .011]], 'y', 52).rotateX(Math.PI / 2), gt ? 'chrome' : 'bar', hg); else if (!cl) add(new THREE.TorusGeometry(hr * 1.03, .0065, 6, 34), hunter ? 'chrome' : 'black', hg, [0, 0, .008]);
  add(lathe([[.012, -.055], [.035, -.042], [.06, -.018], [hr * .98, .006]].reverse(), 'y', 36).rotateX(Math.PI / 2), 'chrome', hg).material = mat.bowl || (mat.bowl = M(0xdfe3e6, .12, 1, D)); add(new THREE.SphereGeometry(.026, 18, 12).scale(1, 1, .6), 'lamp', hg, [0, 0, -.036]);
  if (tall) add(new THREE.TorusGeometry(hr * .84, .0055, 8, 44), 'lamp', hg, [0, 0, .004]); else { for (let i = -3; i <= 3; i++) { const x = i * .021, h = Math.sqrt(hr * hr * .85 - x * x); box(x, 0, .012, .0016, h * 2, .002, 'glass', hg, undefined, .0005); } } if (hima) for (const y of [-.018, .018]) box(0, y, -.02, .09, .012, .012, 'lamp', hg);
  { const g = new THREE.SphereGeometry(hr * 1.9, 30, 8, 0, 6.2832, 0, .53).rotateX(Math.PI / 2); add(g, 'glass', hg, [0, 0, .012 - hr * 1.63]); }
  if (xp) { // painted number-board cowl around the lamp
    const out = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.28319; out.push(a); } const cw = (a, k) => { const c = Math.cos(a), q = Math.sin(a), tp = q > 0 ? 1.5 : 1.12; return k ? [c * .076, q * .076, .012] : [c * (.108 + .018 * Math.max(0, q)), q * .085 * tp, -.04 - .035 * Math.abs(c) ** 3]; };
    add(sideUV(sheet((u, v) => { const a = u * 6.28319, A = cw(a, 1), B = cw(a, 0), t = v; return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t ** 1.7]; }, 40, 6), hl[1], hl[2]), 'paint', hg);
  } else if (cl) CL.shell({ add, both, up, hg, headY, hl, headZ, hr });
  else if (hima) TL.lampMount({ add, both, hg, bolt }, hr);
  else both(e => { beam([e * .086, hunter ? -.005 : 0, -.01], [e * .096, hunter ? -.02 : -.02, -.13], .009, hunter ? .03 : .045, hunter ? 'cast' : 'black', hg); bolt(e * .092, 0, -.012, e, .011, 'alu', hg); });
  if (hima) TL.screen({ add, both, up }, U(0, 1.075, headZ + .215), { H: .26, w: .14, top: .2 }); else if (xp) TL.visor({ add, both, up }, U(0, 1.082, headZ + .234));

  }
  // ---- handlebar and controls ----
  const gy = gt ? .985 : cl ? 1.075 : hunter ? 1.045 : dk ? 1.075 : hima ? 1.155 : 1.165, gz = headZ - (gt ? .1 : hunter ? .16 : dk ? .15 : .125), gx = gt ? .3 : cl || dk ? .35 : hunter ? .33 : .37, bz = headZ - (cl ? .075 : .045), by = headY + .1, bm = cl ? 'chrome' : 'bar';
  const hub = e => { const q = U(e * gx, gy + .003, gz), t = e * .16, c = Math.cos(t), n = Math.sin(t); return (x, y, z) => [q[0] + x * c + z * n, q[1] + y, q[2] - x * n + z * c]; }; // a point given along the grip, in the frame of the bars
  const swell = (pts, r, seg, rad) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), seg, 1, rad), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = 1 - r(Math.floor(i / (rad + 1)) / seg); p.setXYZ(i, p.getX(i) - n.getX(i) * k, p.getY(i) - n.getY(i) * k, p.getZ(i) - n.getZ(i) * k); } return g; };
  const screw = (p, x, y, z, r, dir) => { const t = dir === 'y' ? [0, 0, 0] : [Math.PI / 2, 0, 0], k = dir === 'y' ? [0, .003, 0] : [0, 0, -.003]; add(new THREE.CylinderGeometry(r, r, .006, 14), 'alu', p, [x, y, z], t); add(new THREE.CylinderGeometry(r * .55, r * .55, .001, 6), 'hole', p, [x + k[0], y + k[1], z + k[2]], t); }; // socket-head bolt
  if (gt) { // clip-ons: a short bar on each side, clamped round the top of the fork leg
    const c = Math.cos(rake), n = Math.sin(rake), F = (x, y, z) => [x, y * c + z * n, -y * n + z * c];
    both(e => { const H = hub(e), y0 = .1, k = F(e * (fx + .02), y0, axle.z); add(lathe([[.0205, .06], [.0225, .062], [.0225, .148], [.019, .153], [.012, .154], [.0115, .149], [0, .149]], 'y', 28), 'chrome', spin, [e * fx, 0, axle.z]); add(lathe([[.0225, -.026], [.034, -.024], [.0355, -.02], [.0355, .02], [.034, .024], [.0225, .026]], 'y', 28), 'cast', spin, [e * fx, y0, axle.z]); add(rbox(.03, .044, .036, .007), 'cast', spin, [e * fx, y0, axle.z - .036]); for (const d of [-.013, .013]) screw(spin, e * fx, y0 + d, axle.z - .056, .0055, 'z');
      add(swell([H(e * .07, 0, 0), H(-e * .02, 0, 0), H(-e * .11, 0, 0), H(-e * .15, 0, 0), [k[0] + e * .012, k[1], k[2] - .004], k], t => .0138 + .004 * Math.max(0, t - .7) / .3, 48, 18), 'bar', up); });
  } else { // one thick bar that swells towards the clamps
    const half = e => { const H = hub(e); return [H(e * .07, 0, 0), H(-e * .02, 0, 0), H(-e * .11, 0, 0), H(-e * .165, -.001, 0), U(e * .115, by + (gy - by) * .28, bz + .008), U(e * .07, by + .01, bz + .02)]; }, fat = hunter ? .0172 : .0192;
    add(swell([...half(1), U(0, by + .01, bz + .02), ...half(-1).reverse()], t => { const q = Math.min(1, Math.max(0, (.5 - Math.abs(t - .5) - .24) / .1)); return .0138 + (fat - .0138) * q * q * (3 - 2 * q); }, 84, 18), bm, up);
    if (rj || dk) CL.clamp({ add, up, U, by, bz, screw, box }); else both(e => { const q = U(e * .047, by + .01, bz + .02); add(lathe([[.03, -.062], [.03, -.055], [.0225, -.046], [.0225, -.016]], 'y', 20), 'cast', up, q); add(rbox(.046, .058, .064, .009), 'cast', up, q); box(q[0], q[1], q[2], .0466, .0022, .0646, 'hole', up, undefined, .0005); for (const d of [-.021, .021]) for (const k of [-.013, .013]) screw(up, q[0] + k, q[1] + .0295, q[2] + d, .0062, 'y'); });
    if (tall) { const q = U(0, by + .036, bz + .02); add(rbox(.07, .014, .05, .004), 'cast', up, q); }
    if (xp) { const y = by + (gy - by) * .42, z = bz + .004; rod(U(.15, y, z), U(-.15, y, z), .0098, 'alu', up, .0098, 16); both(e => { const q = U(e * .15, y, z); add(rbox(.024, .04, .036, .007), 'cast', up, q); screw(up, q[0], q[1], q[2] - .018, .0055, 'z'); }); TL.barPad({ add, up, U, mat }, y, z, line); }
  }
  // Bar-end mirror: a machined clamp plugged into the end of the bar, a short bent arm and a deep round head turned towards the rider
  const barEnd = (e, h, ring) => {
    const R = gt ? .053 : .051, c = [e * .15, .083, .012], sm = gt ? 'bar' : 'cast', rim = gt ? 'chrome' : 'bar', M = new THREE.Group(); M.position.set(...c); M.rotation.set(.46, e * .34, 0, 'YXZ'); h.add(M);
    ring([[.0125, .064], [.0195, .065], [.0235, .069], [.0242, .073], [.0242, .101], [.0228, .106], [.0125, .108], [.0115, .1045], [0, .1045]], 0, 'cast'); for (const x of [.0765, .0965]) ring([[.0243, x - .002], [.0249, x - .001], [.0249, x + .001], [.0243, x + .002]], 0, 'alu'); screw(h, e * .0865, -.004, -.0242, .0062, 'z');
    add(rbox(.02, .024, .026, .005), 'cast', h, [e * .0865, .026, .004]); add(new THREE.CylinderGeometry(.0085, .0085, .03, 6).rotateX(Math.PI / 2), 'alu', h, [e * .0865, .032, .004]);
    add(swell([[e * .0865, .03, .004], [e * .092, .05, .018], [e * .112, .07, .036], [e * .138, .079, .046], [e * .15, .081, .044]], t => .0092 - .0012 * Math.sin(t * 3.14), 26, 14), sm, h); add(new THREE.SphereGeometry(.0125, 18, 14), sm, h, [e * .15, .081, .046]);
    add(lathe([[0, .03], [.3, .0295], [.62, .0265], [.84, .019], [.96, .007], [1, -.002], [1, -.012], [.985, -.0155], [.95, -.0165], [.915, -.0155], [.905, -.009]].reverse(), 'y', 48).rotateX(Math.PI / 2).scale(R, R, 1), 'cast', M); add(lathe([[.988, -.0125], [1.014, -.011], [1.022, -.007], [1.014, -.002], [1.004, .001]].reverse(), 'y', 48).rotateX(Math.PI / 2).scale(R, R, 1), rim, M);
    add(new THREE.CircleGeometry(.918, 48).scale(R, R, 1), 'mirror' + (e > 0 ? 'L' : 'R'), M, [0, 0, -.0115], [0, Math.PI, 0]);
  };
  const grips = [], levers = [];
  let runs = null, keyTurn = null; mat.mark = M(0xf2efe6, .5);
  both(e => {
    const H = hub(e), g = H(0, 0, 0), h = new THREE.Group(); h.position.set(...g); h.rotation.y = e * .16; up.add(h); // h.x runs along the grip
    const ring = (prof, x, m, seg = 26) => add(lathe(prof.map(p => [p[0], p[1] * e]).sort((a, b) => a[1] - b[1]), 'x', seg), m, h, [x, 0, 0]);
    const pr = [[.0125, -.064], [.0255, -.064], [.0265, -.061], [.0255, -.057], [.0178, -.055]]; for (let i = 0; i < 9; i++) { const x = -.05 + i * .0115; pr.push([.0172, x], [.0192, x + .002], [.0192, x + .0085], [.0172, x + .0105]); } pr.push([.0185, .056], [.0215, .058], [.0215, .064], [.0125, .066]); ring(pr, 0, 'rubber', 22);
    if (hunter && !cl) barEnd(e, h, ring); else { ring([[.0125, .064], [.0185, .065], [.0225, .069], [.0232, .073], [.0232, .098], [.0205, .104], [.009, .105], [.008, .101], [0, .101]].map(p => cl ? [p[0], .065 + (p[1] - .065) * .5] : p), 0, cl ? 'chrome' : 'cast'); if (!cl) ring([[.0234, .079], [.0238, .08], [.0238, .083], [.0234, .084]], 0, 'alu'); } // bar-end weight
    // switch housing: two cast halves with a seam and screws
    add(rbox(.05, .06, .058, .015), 'cast', h, [-e * .092, -.001, .003]); box(-e * .092, .002, .003, .0506, .0018, .0586, 'hole', h, undefined, .0005); ring([[.0138, -.007], [.0225, -.006], [.0225, .006], [.0138, .007]], -e * .0635, 'cast'); screw(h, -e * .11, -.022, -.026, .0042, 'z');
    if (e > 0) { box(-.09, .015, -.027, .022, .012, .012, 'line', h, undefined, .003); box(-.09, -.004, -.028, .026, .01, .014, 'satin', h, undefined, .003); box(-.082, -.02, -.027, .013, .011, .012, 'button', h, undefined, .003); } else runs = LK.runSwitch({ add }, h);
    // perch clamped round the bar, pivot bolt and a forged lever
    ring([[.0138, -.013], [.0235, -.012], [.0245, -.009], [.0245, .009], [.0235, .012], [.0138, .013]], -e * .132, 'cast'); add(rbox(.024, .05, .014, .004), 'cast', h, [-e * .132, 0, -.02]); for (const y of [-.017, .017]) screw(h, -e * .132, y, -.0275, .0055, 'z');
    beam([-e * .132, 0, .014], [-e * .122, 0, .05], .034, .028, 'cast', h); add(new THREE.CylinderGeometry(.0095, .0095, .036, 16), 'alu', h, [-e * .118, 0, .048]); add(new THREE.CylinderGeometry(.0115, .0115, .006, 6), 'alu', h, [-e * .118, .019, .048]);
    const lv = [[-.13, 0, .046], [-.105, 0, .054], [-.07, -.002, .064], [-.02, -.006, .066], [.03, -.01, .058], [.058, -.011, .054]].map(p => [p[0] * e, p[1] / .74, p[2]]), lm = hunter ? 'alu' : 'bar', LG = new THREE.Group(), px = e * .118, pz = .048; LG.position.set(-px, 0, pz); h.add(LG); levers.push(LG); add(swell(lv, t => .0128 - .0045 * Math.min(1, t * 2.4), 26, 12).scale(1, .74, 1).translate(px, 0, -pz), lm, LG); add(new THREE.SphereGeometry(.0122, 16, 12), lm, LG, [e * .061 + px, -.011, .0535 - pz]); // the lever turns on its bolt
    if (e < 0) { // brake master cylinder and reservoir
      rod([.075, 0, .044], [.15, 0, .03], .0125, 'cast', h, .0125, 16); add(rbox(.034, .03, .034, .006), 'cast', h, [.112, .018, .026]); add(rbox(.068, .036, .05, .009), 'cast', h, [.11, .046, .024]); add(rbox(.072, .009, .054, .004), 'bar', h, [.11, .067, .024]); for (const x of [-.026, .026]) screw(h, .11 + x, .072, .024, .0052, 'y'); cylZ(.11, .045, -.001, .0125, .005, 'alu', h); cylZ(.11, .045, -.003, .009, .004, 'gold', h);
    } else { rod([-.128, 0, .05], [-.17, .004, .062], .0092, 'alu', h, .0075, 14); ring([[.004, -.004], [.0135, -.004], [.0135, .004], [.004, .004]], -.15, 'cast', 12).position.z = .056; }
    // mirror: a cast foot clamped to the bar, a stem and a deep housing on a ball joint. The Classic has round heads on long stems; the Hunter and the GT carry theirs on the bar ends.
    if (!hunter || cl) { const fx0 = -e * .159; ring([[.0138, -.011], [.0238, -.01], [.0238, .01], [.0138, .011]], fx0, 'cast'); screw(h, fx0, 0, -.0235, .0055, 'z');
    if (cl) CL.mirror({ add, up, swell }, e, H(fx0, 0, 0)); else if (tall) TL.mirror({ add, up, swell, id }, e, H(fx0, 0, 0)); else { const foot = H(fx0, 0, 0), mw = .08, mh = .052, [mo, mv, mf] = [.1, .14, .03], mc = [foot[0] + e * mo, foot[1] + mv, foot[2] + mf], ball = [mc[0] - e * .014, mc[1] - mh * .42, mc[2] + .034], mr2 = [0, e * .16, 0], sm = 'bar';
    add(lathe([[.0165, .012], [.0165, .03], [.0145, .034], [.0145, .036]], 'y', 20), 'cast', up, foot); add(new THREE.CylinderGeometry(.0155, .0155, .011, 6), 'alu', up, [foot[0], foot[1] + .041, foot[2]]);
    add(swell([[foot[0], foot[1] + .04, foot[2]], [foot[0] + e * .001, foot[1] + .062, foot[2] + .004], [foot[0] + e * .026, foot[1] + .086, foot[2] + .034], ball], t => .0102 - .0018 * t, 22, 14), sm, up);
    add(new THREE.SphereGeometry(.0165, 18, 14), sm, up, ball);
    add(lathe([[0, .04], [.3, .0395], [.62, .034], [.84, .023], [.96, .008], [1, -.002], [1, -.012], [.985, -.0155], [.95, -.0165], [.915, -.0155], [.905, -.009]].reverse(), 'y', 44).rotateX(Math.PI / 2).scale(mw, mh, 1), 'cast', up, mc, mr2);
    add(lathe([[.988, -.0125], [1.012, -.011], [1.018, -.007], [1.004, -.003]].reverse(), 'y', 44).rotateX(Math.PI / 2).scale(mw, mh, 1), 'bar', up, mc, mr2); add(new THREE.CircleGeometry(.918, 44).scale(mw, mh, 1), 'mirror' + (e > 0 ? 'L' : 'R'), up, [mc[0] - Math.sin(e * .16) * .0115, mc[1], mc[2] - .0115], [0, Math.PI + e * .16, 0]); } }
    // indicators, cables with metal ends
    const bl = U(e * (cl ? .178 : .145), hl[1] - (cl ? .06 : .045), headZ + (cl ? .07 : hunter ? .1 : .08)); rod([e * .1, bl[1] + .004, bl[2]], bl, .009, 'rubber', up); add(lathe([[0, -.024], [.015, -.02], [.021, -.006], [.021, .006]], 'y', 20, true).rotateX(Math.PI / 2).scale(1, .82, 1.1), cl ? 'chrome' : 'black', up, bl); add(new THREE.SphereGeometry(.021, 18, 8, 0, 6.2832, 0, 1.571).rotateX(Math.PI / 2).scale(.98, .8, .7), e > 0 ? 'blinkL' : 'blinkR', up, [bl[0], bl[1], bl[2] + .006]);
    const c0 = e > 0 ? H(-.168, .004, .062) : H(.15, 0, .03), c1 = [e * .15, by - headY + .012, bz - headZ + .06]; add(swell([c0, [(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2 + .014, (c0[2] + c1[2]) / 2 + .02], c1, [e * .055, -.03, .085], [e * .03, -.16, 0]], () => .0062, 30, 9), 'rubber', up);
    if (e < 0) add(swell([H(.09, -.026, .02), H(.13, -.026, .024), [-.12, by - headY + .016, bz - headZ + .03], [-.035, -.03, .06], [-.03, -.17, 0]], () => .0058, 26, 8), 'rubber', up); else add(swell([H(-.09, -.026, .02), H(-.13, -.026, .024), [.12, by - headY + .016, bz - headZ + .03], [.035, -.03, .055], [.03, -.17, 0]], () => .005, 26, 8), 'rubber', up);
    if (xp) TL.handGuard({ add, swell }, h, e);
    const o = new THREE.Object3D(); o.position.set(...g); o.rotation.y = e * .16; up.add(o); grips.push(o); // [left, right]
  });

  // ---- instrument cluster ----
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = xp || dk ? 320 : cl ? 704 : 512; cv.getContext('2d', { willReadFrequently: true }); /* kept in normal memory: copying it from the graphics chip stalls every other frame */ const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const face = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), clock = new THREE.Group(), mp = gt ? [0, 1.075, headZ + .085] : cl ? [0, 1.052, headZ + .062] : hunter ? [.012, 1.045, headZ + .065] : dk ? [0, 1.075, headZ + .075] : xp ? [0, 1.155, headZ + .07] : [0, 1.16, headZ + .09]; clock.position.set(...U(...mp)); clock.rotation.order = 'YXZ'; clock.rotation.set(cl ? -1.0 : -.72, Math.PI, 0); up.add(clock); const mr = gt ? .064 : cl ? .073 : hunter ? .067 : .072; if (dk) clock.scale.setScalar(.96);
  const screen = (g, m, x = 0, y = 0) => { const p = new THREE.Mesh(g, m); p.position.set(x, y, -.004); clock.add(p); };
  const dial = (R, m, x = 0, y = 0) => { // deep cast case, heavy bezel, sunk face and a domed glass
    add(lathe([[R * .5, -.082], [R * .9, -.076], [R * 1.1, -.052], [R * 1.17, -.026], [R * 1.17, 0]], 'y', 44).rotateX(Math.PI / 2), 'cast', clock, [x, y, 0]);
    add(lathe([[R * 1.15, -.012], [R * 1.2, -.009], [R * 1.215, 0], [R * 1.2, .009], [R * 1.14, .0135], [R * 1.07, .0125], [R * 1.02, .006], [R * 1.005, -.005]], 'y', 56).rotateX(Math.PI / 2), m, clock, [x, y, 0]);
    add(lathe([[R * 1.03, .006], [R * .8, .0095], [R * .4, .012], [0, .0125]], 'y', 32).rotateX(Math.PI / 2), 'lens', clock, [x, y, 0]);
  };
  if (xp || dk) {
    add(rbox(.206, .144, .05, .016), 'cast', clock, [0, 0, -.032]); both(e => { add(rbox(.016, .136, .022, .006), 'bar', clock, [e * .0885, 0, -.002]); add(rbox(.186, .015, .022, .006), 'bar', clock, [0, e * .0595, -.002]); for (const y of [-.0595, .0595]) { cylZ(e * .0885, y, .0095, .0048, .002, 'alu', clock); } box(e * .05, -.0735, -.012, .03, .012, .02, 'rubber', clock); });
    screen(new THREE.PlaneGeometry(.166, .1045), face); add(new THREE.PlaneGeometry(.168, .108), 'lens', clock, [0, 0, .002]);
  } else if (gt) { // twin clocks: speed on the left, engine on the right
    for (const x of [-.082, .082]) dial(mr, 'chrome', x); screen(new THREE.CircleGeometry(mr * 1.03, 48), face, -.082); add(rbox(.12, .07, .04, .012), 'cast', clock, [0, 0, -.045]); add(rbox(.03, .03, .012, .005), 'bar', clock, [0, -.052, -.012]);
  } else if (!cl) { dial(mr, 'bar'); if (ht) add(new THREE.TorusGeometry(mr * 1.06, .0017, 8, 60), 'chrome', clock, [0, 0, .0125]); if (hima) { add(new THREE.TorusGeometry(mr * 1.125, .0016, 6, 56), 'alu', clock, [0, 0, .013]); TL.hood({ add, clock }, mr); } screen(new THREE.CircleGeometry(mr * 1.03, 48), face); }
  let pod = null;
  if (hunter) { pod = document.createElement('canvas'); pod.width = pod.height = gt ? 512 : 128; pod.getContext('2d', { willReadFrequently: true }); const t = new THREE.CanvasTexture(pod), x = .128; t.colorSpace = THREE.SRGBColorSpace; if (cl) CL.dash({ add, clock, face, screen, box, podMat: new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) }); else if (gt) screen(new THREE.CircleGeometry(mr * 1.03, 48), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), .082); else { dial(.034, bm, x, -.014); screen(new THREE.CircleGeometry(.035, 32), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), x, -.014); } pod.tex = t; }
  if (!cl) both(e => { const q = U(mp[0] * .5 + e * .034, mp[1] - .035, mp[2] + .012); beam([e * .034, .04, .03], q, .016, .034, 'cast', up); add(new THREE.CylinderGeometry(.013, .013, .016, 16), 'rubber', up, q); bolt(q[0] + e * .009, q[1], q[2], e, .008, 'alu', up); }); // two-legged meter bracket
  if (tall) { // dash panel between the yoke and the screen, so nothing but bodywork shows round the meter
    const w0 = xp ? .125 : .135, z0 = headZ + .035, z1 = headZ + (xp ? .19 : .235), y0 = headY + .085, y1 = xp ? 1.12 : 1.105, f = d => (u, v) => { const t = u * 2 - 1, w = w0 * (1 - .22 * v * v) * (.8 + .2 * Math.min(1, v * 4)), y = y0 + (y1 - y0) * v ** .8 - .075 * Math.abs(t) ** 3.2 - d; return U(t * w, y, z0 + (z1 - z0) * v - .05 * t * t * v); };
    add(upward(sheet(f(0), 26, 12)), 'plastic', up); add(swell(Array.from({ length: 15 }, (_, i) => f(0)(i / 14, 0)), () => .006, 40, 10), 'trim', up); both(e => { add(swell(Array.from({ length: 9 }, (_, i) => f(0)(e > 0 ? 1 : 0, i / 8)), () => .005, 24, 10), 'trim', up); const q = f(-.002)(e > 0 ? .86 : .14, .35); add(new THREE.CylinderGeometry(.0075, .0075, .006, 14), 'alu', up, q); });
  } else if (!cl && !dk) { // lamp ears and a casting that carries the headlamp off both yokes
    add(rbox(.2, .05, .05, .016), 'cast', up, U(0, headY + .035, headZ + .085)); both(e => { add(lathe([[.03, -.09], [.036, -.084], [.036, .004], [.031, .01]], 'y', 24), 'cast', spin, [e * fx, .02, axle.z]); beam([e * .095, .01, .07], [e * .098, hl[1] - headY, ht ? .185 : .2], .014, .034, 'cast', up); });
  }

  // ---- tank ----
  const T = gt ? GT.TANK : cl ? CL.TANK : hunter ? HU.TANK : dk ? DK.TANK
    : xp ? XP.TANK : HM.TANK;
  const ky = hunter ? .775 : .82, dent = (x, y, z) => [x * (1 - (gt ? .24 : hunter ? .2 : dk ? .12 : .2) * Math.exp(-(((z + (gt ? .01 : .03)) / .11) ** 2)) * Math.exp(-(((y - ky) / .075) ** 2))), y, z];
  const tank = add(sideUV(loft(T, tall ? 8 : 7, tall ? 88 : 40, tall ? TL.press(T, .2) : dent)), 'paint'); tank.updateMatrixWorld(true); const ray = new THREE.Raycaster();
  const onTank = (z, y, e) => { ray.set(V(e, y, z), V(-e, 0, 0)); const h = ray.intersectObject(tank)[0]; return h ? { p: h.point, n: h.face.normal.clone().normalize() } : { p: V(e * .14, y, z), n: V(e, 0, 0) }; }, topY = z => { ray.set(V(0, 2, z), V(0, -1, 0)); return ray.intersectObject(tank)[0]?.point.y ?? .9; };
  const stick = (g, m, z, y, e, out = .002) => { const h = onTank(z, y, e); if (h.n.x * e < 0) h.n.negate(); const o = add(g, m); o.position.copy(h.p).addScaledVector(h.n, out); o.quaternion.setFromUnitVectors(V(0, 0, 1), h.n); return o; };
  if (cl) CL.tankTrim({ add, both, onTank, topY, mat, f, bolt, body }); else if (gt) GT.trim({ add, both, mat, tank, topY, line, body });
  if (tall) TL.tankTop({ add, both, body, tank, topY, onTank }, (xp ? XP : HM).TOP); else if (!cl && !gt) { const z = hunter ? .15 : .17, y = topY(z); const cap = lathe([[.036, 0], [.038, .003], [.036, .007], [.03, .009], [.029, .014], [.025, .017], [0, .018]], 'y', 34); add(cap, hunter ? 'chrome' : 'satin', body, [0, y - .002, z], [hunter ? -.18 : -.28, 0, 0]); add(rbox(.009, .004, .03, .002), 'steel', body, [0, y + .017, z], [hunter ? -.18 : -.28, 0, 0]); for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(.0026, .0026, .003, 6), 'steel', body, [Math.sin(i * 1.047) * .032, y + .006, z + Math.cos(i * 1.047) * .032]); }

  // ---- seat ----
  const pad = q => CL.saddle({ add, both, body, rod }, q, false); if (cl) CL.saddle({ add, both, body, rod }); else if (ht || gt || xp) pad(ht ? HU.SEAT : gt ? GT.SEAT : XP.SEAT);

  // ---- side bodywork ----
  if (ht) HU.body({ add, both, mat, tank, line, bolt, box, pipe, rod, body, guard, sw, zr, rr: s.rr, rw: s.rw });
  else if (dk) DK.body({ add, both, mat, tank, line, f, bolt, box, pipe, rod, beam, body, guard, sw, zr, rr: s.rr, rw: s.rw, pad });
  else if (gt) GT.body({ add, both, mat, line, f, bolt, box, pipe, rod, beam, body, guard, sw, zr, rr: s.rr, rw: s.rw });
  else if (cl) { CL.sides({ add, both, box, bolt, pipe, rod, beam, cylX, body, zr, rr: s.rr }); CL.mudguard({ add, f }, s.rr + .066, -1.62, .72, .172, .07, body, [0, s.rr, zr]);
  } else {
    (xp ? XP : HM).body({ add, both, mat, tank, line, bolt, box, pipe, rod, beam, body, guard, sw, zr, rr: s.rr, rw: s.rw, saddle: pad, onTank });
    guard(s.rr + .2, -1.1, -.02, .135, 'plastic', body, [0, s.rr, zr + .02], .018, .3);
  }

  // ---- frame, swingarm, suspension ----
  const fy = tall ? .36 : .27; rod([0, headY - .14, headZ + .055], [0, headY + .045, headZ - .035], .029, dk ? 'frame' : 'black'); if (!dk) pipe([[0, headY - .07, headZ + .02], [0, .72, headZ - .02], [0, .53, .325], [0, (tall ? .42 : .355) + .05, .275], [0, (tall ? .42 : .355) - .045, .2], [0, (tall ? .42 : .355) - .085, .09]], .021, 'black', body, 34, 10);
  if (dk) DK.frame({ add, both, rod, bolt, box, pipe, body, sw, zr, rr: s.rr, rw: s.rw, headY, headZ, by0 }); else both(e => {
    pipe([[0, headY - .03, headZ - .02], [e * .055, .74, .16], [e * .095, .65, -.14], [e * .1, .52, -.25], [e * .095, by0, -.27]], .0175, 'black', body, 36, 12); if (tall) pipe([[0, headY - .1, headZ + .015], [e * .05, .62, .17], [e * .09, .6, -.1]], .011, 'black'); pipe([[e * .09, .63, -.14], [e * .1, tall ? .78 : .715, -.42], cl ? [e * .115, .725, -.545] : [e * .075, tall ? .875 : .78, -.74]], .012, 'black'); pipe([[e * .095, .47, -.27], [e * .1, .6, -.38], cl ? [e * .114, .722, -.535] : [e * .092, tall ? .84 : .755, -.58]], .0105, 'black');
    if (!tall) { rod([e * .1, by0, -.25], [e * (s.rw / 2 + .042), s.rr, zr + .05], .021, 'black', sw, .019, 18); beam([e * (s.rw / 2 + .042), s.rr, zr + .07], [e * (s.rw / 2 + .042), s.rr, zr - .04], .014, .044, 'black', sw); }
    cylX(e * .115, by0, -.25, .02, .02, 'alu', body, .017, 6);
    if (hunter) { // twin shocks: threaded collar, coil and chrome cap
      const a = V(e * .148, s.rr + .03, zr + .035), b = V(e * .132, .715, zr + .165), sg = shock(a, b), put = (g, m) => add(g, m, sg), l = a.distanceTo(b); put(lathe([[.012, -.018], [.019, -.014], [.019, .014], [.013, .02], [.013, .06], [.03, .064], [.031, .078], [.02, .084], [.02, .11]], 'y', 22), 'black'); put(new THREE.CylinderGeometry(.007, .007, l * .6, 12).translate(0, l * .6, 0), 'chrome'); put(lathe([[.02, l * .86], [.031, l * .87], [.032, l - .02], [.024, l - .008], [.014, l], [.014, l + .02], [0, l + .022]], 'y', 20), 'black');
      const sp = [], y0 = .08, y1 = l * .87; for (let i = 0; i <= 150; i++) { const t = i / 150, q = t < .45 ? t * 1.35 : .6075 + (t - .45) * .7136, A = t * 6.28319 * 9.5; sp.push([Math.cos(A) * .0265, y0 + (y1 - y0) * q, Math.sin(A) * .0265]); } put(tube(sp, .0042, 120, 5), 'spring'); bolt(e * .158, s.rr + .03, zr + .035, e, .01, 'alu', sw); bolt(e * .144, .715, zr + .165, e, .01); if (gt) { add(new THREE.CapsuleGeometry(.0185, .085, 6, 16), 'gold', sg, [e * .012, l * .7, -.05]); add(rbox(.024, .03, .05, .006), 'cast', sg, [e * .006, l * .9, -.024]); }
    }
  });
  if (tall) (xp ? XP : HM).arm({ add, both, beam, rod, bolt, sw, zr, rr: s.rr, rw: s.rw, by0 });
  if (tall || dk) { const sg = shock(V(0, .47, -.33), V(0, .74, -.24)), sp = []; for (let i = 0; i <= 100; i++) { const t = i / 100, A = t * 6.28319 * 7; sp.push([Math.cos(A) * .037, .05 + t * .19, Math.sin(A) * .037]); } add(tube(sp, .0062, 100, 5), 'spring', sg); add(lathe([[.014, 0], [.022, .02], [.043, .042], [.043, .052], [.02, .056], [.02, .15], [.009, .16], [.009, .235], [.043, .24], [.043, .252], [.02, .275]], 'y', 22), 'black', sg); add(new THREE.CapsuleGeometry(.02, .07, 5, 14), f.gold ? 'gold' : 'black', body, [.06, .7, -.22], [.3, 0, 0]); }

  // ---- engine: case halves, cast covers, finned barrel ----
  const ey = tall ? .42 : .355, caseP = [[.2, ey + .02], [.17, ey + .1], [.06, ey + .115], [-.08, ey + .125], [-.2, ey + .1], [-.235, ey + .01], [-.17, ey - .075], [-.02, ey - .105], [.12, ey - .1]];
  both(e => add(cast(caseP, 0, .098, e, { bevel: .012, seg: 38 }), 'engine')); { const q = []; add(cast(caseP.map(p => [p[0] * 1.012, ey + (p[1] - ey) * 1.02]), -.0025, .005, 1, { bevel: 0, seg: 38 }), 'alu'); } for (let i = 0; i < 6; i++) box(0, ey - .108, .1 - i * .042, .13, .012, .006, 'engine');
  const ring = (z, y, r, n, x, e, m = 'alu', br = .0055) => { for (let i = 0; i < n; i++) bolt(x * e, y + Math.sin(i / n * 6.283 + .3) * r, z + Math.cos(i / n * 6.283 + .3) * r, e, br, m); };
  // left: alternator cover and sprocket cover; right: big clutch cover
  add(cast(circle(.085, ey, .094, 24), .094, .036, 1, { bevel: .014, seg: 38 }), 'engine'); add(cast(circle(.085, ey, .058, 20), .128, .008, 1, { bevel: .003 }), (rj || gt) && f.engine !== 'alu' ? 'engine' : hunter ? 'alu' : 'satin'); add(cast(circle(.085, ey, .022, 16), .135, .005, 1, { bevel: .002 }), 'black'); ring(.085, ey, .082, 7, .124, 1); add(cast([[-.02, ey + .07], [-.1, ey + .09], [-.2, ey + .07], [-.225, ey + .005], [-.17, ey - .06], [-.06, ey - .07], [-.015, ey - .02]], .094, .026, 1, { bevel: .009 }), 'engine'); for (let i = 0; i < 4; i++) box(.121, ey + .05 - i * .024, -.135, .005, .008, .1 - i * .008, 'black', body, [.1, 0, 0], .002);
  add(cast([[.18, ey + .01], [.15, ey + .085], [.05, ey + .1], [-.05, ey + .11], [-.16, ey + .1], [-.205, ey + .01], [-.15, ey - .085], [-.03, ey - .09], [.1, ey - .088]], .094, .03, -1, { bevel: .011, seg: 38 }), 'engine'); const cz = rj ? .045 : -.075; add(cast(circle(cz, ey + .008, .078, 22), .122, .013, -1, { bevel: .005 }), rj ? 'engine' : hunter ? 'alu' : 'satin'); add(cast(circle(cz, ey + .008, .056, 22), .134, .005, -1, { bevel: .002 }), 'engine'); ring(cz, ey + .008, .067, rj ? 8 : 6, .136, -1, rj ? 'alu' : 'steel'); if (rj) { add(cast(circle(-.115, ey + .035, .036, 18), .122, .009, -1, { bevel: .003 }), 'engine'); ring(-.115, ey + .035, .028, 3, .132, -1); add(cast(circle(cz, ey + .008, .03, 18), .138, .004, -1, { bevel: .0015 }), 'satin'); } else add(cast(circle(.105, ey - .03, .022, 16), .122, .008, -1, { bevel: .002 }), 'alu'); if (!rj) add(cast(circle(.105, ey + .035, .014, 14), .122, .014, -1, { bevel: .002 }), 'black');
  // starter motor and oil filter
  cylX(.045, ey + .135, -.07, .028, .1, 'black', body); cylX(.098, ey + .135, -.07, .024, .008, 'alu', body);
  const tilt = rj ? .04 : gt ? .06 : hunter ? .1 : .3, cg = new THREE.Group(); cg.position.set(0, ey + .095, .105); cg.rotation.x = tilt; if (gt) cg.scale.x = 1.5; if (rj || gt) cg.scale.y = .8; body.add(cg); const slab = (y, h, w, d, m, b = .002) => { const g = cast([[-d / 2 + .02, -w / 2], [d / 2 - .02, -w / 2], [d / 2, -w / 2 + .02], [d / 2, w / 2 - .02], [d / 2 - .02, w / 2], [-d / 2 + .02, w / 2], [-d / 2, w / 2 - .02], [-d / 2, -w / 2 + .02]], 0, h, -1, { bevel: b, smooth: false, steps: 1 }); g.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, -1, 0, 0, y, 0, 0, 1, 0, 0, 0, 0, 1)); return add(g, m, cg); };
  const FN = wet ? 0 : hunter || xp ? 13 : 10, fp = hunter || xp ? .0132 : .0172; slab(-.01, .2, .118, .122, 'engine', .004); for (let i = 0; i < FN; i++) { const w = .19 - (i < 3 ? (3 - i) * .012 : 0); slab(.018 + i * fp, hunter || xp ? .005 : .0062, w, .19, 'engine', .0015); if (hunter && !((rj || gt) && f.engine !== 'alu')) slab((hunter ? .0235 : .0245) + i * fp, .0012, w - .002, .188, 'alu', 0); }
  if (wet) { slab(.02, .15, .15, .15, 'engine', .012); both(e => { for (let i = 0; i < 4; i++) box(e * .077, .045 + i * .03, 0, .006, .01, .12, 'satin', cg); }); }
  slab(.195, .06, .165, .165, 'engine', .008); if (!wet) for (let i = 0; i < 3; i++) slab(.2 + i * .018, .005, .188, .18, 'engine', .001); slab(.252, .05, .15, .145, hunter ? gt && f.engine === 'alu' ? 'engine' : 'satin' : 'engine', .014); if (gt) GT.engine({ add, both, box, bolt, cylX, body, cg, ey, cut: f.engine !== 'alu' }); both(e => { cylX(e * .078, .268, 0, .034, .014, 'satin', cg, .031); for (let i = 0; i < 3; i++) cylX(e * .087, .268 + Math.cos(i * 2.094) * .023, Math.sin(i * 2.094) * .023, .0045, .006, 'alu', cg, .004, 6); for (const z of [-.055, .055]) add(new THREE.CylinderGeometry(.007, .007, .01, 6), 'alu', cg, [e * .055, .305, z]); });
  rod([.07, .16, .06], [.115, .2, .1], .007, 'chrome', cg); pipe([[.115, .2, .1], [.15, .25, .1], [.11, .32, .02]], .0042, 'rubber', cg, 14, 6); // plug lead
  // intake, throttle body, air box
  const iy = ey + (hunter ? .27 : .32); rod([0, iy, .02], [0, iy + .01, -.09], .03, 'rubber', body, .026, 20); box(0, iy + .01, -.115, .085, .07, .06, 'satin', body, undefined, .014); add(loft([[-.33, ey + .2, ey + .37, .085, 4], [-.22, ey + .18, ey + .39, .092, 4], [-.14, ey + .24, ey + .38, .07, 3]], 3, 20), 'plastic');
  if (tall) (xp ? XP : HM).engine({ add, both, box, pipe, rod, bolt, cylX, body, ey });
  if (tall) { const g = sheet((u, v) => { const t = v * 2 - 1, z = -.08 + u * .46, lift = Math.max(0, u - .55) ** 1.5 * .55, w = .118 - .03 * u; return [t * w, .285 + lift + .06 * Math.max(0, Math.abs(t) - .5) ** 1.2 * 2, z]; }, 20, 14); add(g, 'alu').material = mat.plateAlu || (mat.plateAlu = M(0xa9adb0, .38, .9, D)); both(e => bolt(e * .1, .315, .05, e, .008)); }

  // ---- exhaust, on the right ----
  if (cl) CL.exhaust({ add, at, pipe, beam, body, along, f }); else if (ht) HU.exhaust({ add, at, pipe, beam, body, along }); else if (dk) DK.exhaust({ add, at, pipe, body, both, along, bolt }); else if (gt) { const o = new THREE.Group(); o.scale.x = -1; body.add(o); for (const g of [body, o]) GT.exhaust({ add, at, pipe, beam, along, f }, g); } else (xp ? XP : HM).exhaust({ add, at, pipe, beam, body, along });

  // ---- drive chain ----
  { const x = -(s.rw / 2 + .024), c0 = [-.16, ey + .01, .034], c1 = [zr, s.rr, .094], pts = []; const ang = Math.atan2(c0[1] - c1[1], c0[0] - c1[0]), n = [-Math.sin(ang), Math.cos(ang)], P = (c, k) => [c[0] + n[0] * c[2] * k, c[1] + n[1] * c[2] * k], line = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.round(l / .0135); for (let i = 0; i < m; i++) pts.push([a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m, Math.atan2(b[1] - a[1], b[0] - a[0])]); }, arc = (c, s0) => { const m = Math.round(Math.PI * c[2] / .0135); for (let i = 0; i < m; i++) { const a = s0 - i / m * Math.PI; pts.push([c[0] + Math.cos(a) * c[2], c[1] + Math.sin(a) * c[2], a - 1.5708]); } };
    line(P(c1, 1), P(c0, 1)); arc(c0, ang + 1.5708); line(P(c0, -1), P(c1, -1)); arc(c1, ang - 1.5708); const g = new Geo(); pts.forEach(([z, y, a], i) => { g.m = new THREE.Matrix4().makeRotationX(-a).setPosition(-x * -1, y, z); g.box(0, 0, 0, i % 2 ? .014 : .009, .0095, .0125, 0xffffff); }); add(g.build(), 'brass', sw); add(skin([[[-x + .004, s.rr + .125, zr - .03], [-x + .004, s.rr + .135, zr + .12], [-x + .004, ey + .085, -.3]], [[-x + .014, s.rr + .1, zr - .04], [-x + .014, s.rr + .105, zr + .12], [-x + .014, ey + .052, -.29]]], -1, { back: .02, bulge: .002 }), 'plastic', sw); }

  // ---- foot controls ----
  const pegY = tall ? .37 : dk ? .355 : .33, pegZ = hunter ? -.12 : dk ? -.15 : -.04;
  both(e => { beam([e * .1, pegY + .04, pegZ - .05], [e * .15, pegY, pegZ], .014, .03, 'black'); const g = rbox(.095, .018, .036, .005); add(g, tall ? 'steel' : 'rubber', body, [e * .2, pegY, pegZ]); for (let i = 0; i < 6; i++) box(e * (.165 + i * .014), pegY + .01, pegZ, .005, .006, .034, tall ? 'steel' : 'rubber', body, undefined, .001); beam([e * .1, .5, -.32], [e * .135, tall ? .48 : .43, -.42], .012, .032, 'black'); cylX(e * .17, tall ? .48 : .43, -.42, .012, .075, 'rubber'); });
  pipe([[.135, ey - .02, -.1], [.15, ey - .035, -.02], [.152, pegY + .02, pegZ + .13]], .0055, 'steel', body, 12, 8); cylX(.172, pegY + .022, pegZ + .135, .0085, .04, 'rubber'); pipe([[-.13, pegY + .01, pegZ - .03], [-.152, pegY - .02, pegZ + .07], [-.16, pegY + .012, pegZ + .15]], .0065, 'steel', body, 12, 8); box(-.17, pegY + .016, pegZ + .16, .036, .01, .03, 'steel');
  const stand = new THREE.Group(); stand.position.set(.115, tall ? .33 : .27, -.06); body.add(stand); { const d = tall ? -.285 : -.225; pipe([[0, 0, 0], [.05, d * .55, .03], [.095, d, .045]], .0085, 'black', stand, 12); box(.1, d - .003, .048, .05, .009, .035, 'black', stand); }

  // ---- tail ----
  const tz = cl ? -1 : ht ? -.868 : hunter ? -.89 : dk ? -.995 : -.9, ty = cl ? .655 : ht ? .782 : hunter ? .797 : dk ? .775 : .872, ct = cl && CL.tail({ add, both, rod, body, beam }); if (cl || dk); else if (hunter) { add(lathe([[0, .04], [.03, .036], [.048, .016], [.05, 0]].reverse(), 'y', 28, true).rotateX(Math.PI / 2), 'black', body, [0, ty, tz]); add(new THREE.SphereGeometry(.047, 26, 10, 0, 6.2832, 0, 1.571).rotateX(-Math.PI / 2).scale(1, 1, .42), 'tail', body, [0, ty, tz]); add(new THREE.TorusGeometry(.048, .0035, 8, 32), 'chrome', body, [0, ty, tz]); beam([0, ty - .01, tz + .02], [0, ty - .02, tz + .13], .05, .03, 'black'); }
  else (xp ? XP : HM).tail({ add, both, body }, ty, tz);
  if (!cl) both(e => { const y = ty - (hunter ? .055 : .04), z = tz + (hunter ? .05 : .045); rod([e * .03, y, z], [e * .135, y, z], .0062, 'rubber'); add(lathe([[0, .024], [.015, .02], [.021, .006], [.021, -.006]].reverse(), 'y', 20, true).rotateX(Math.PI / 2).scale(1, .82, 1.1), 'black', body, [e * .14, y, z]); add(new THREE.SphereGeometry(.021, 18, 8, 0, 6.2832, 0, 1.571).rotateX(-Math.PI / 2).scale(.98, .8, .7), e > 0 ? 'blinkL' : 'blinkR', body, [e * .14, y, z - .006]); });
  { // plate, tilted; on the tall bikes it sits on the back of the long mudguard
    const pg = new THREE.Group(), a = -.93, R = s.rr + .236; if (tall) { pg.position.set(0, s.rr + Math.cos(a) * R, zr + .02 + Math.sin(a) * R); pg.rotation.x = Math.PI / 2 + a - .12; } else if (cl) { pg.position.set(0, ...ct); pg.rotation.x = .25; } else if (dk) { pg.position.set(0, .625, -.975); pg.rotation.x = .2; } else { pg.position.set(0, ty - .165, tz - .058); pg.rotation.x = .42; beam([0, ty - .03, tz + .05], [0, ty - .2, tz - .05], .05, .012, 'plastic'); }
    body.add(pg); add(rbox(.176, .112, .004, .0015), 'black', pg, [0, 0, .003]); add(new THREE.PlaneGeometry(.17, .106).rotateY(Math.PI), 'plate', pg, [0, 0, -.0005]); add(new THREE.CylinderGeometry(.016, .016, .006, 18).rotateX(Math.PI / 2), 'tail', pg, [0, -.078, .002]); if (tall) box(0, .01, .014, .05, .09, .024, 'plastic', pg); }

  const light = new THREE.SpotLight(0xfff0d2, 0, 110, .5, .6, 1.1); light.position.set(...U(hl[0], hl[1] + .05, hl[2] + .1)); const tgt = new THREE.Object3D(); tgt.position.set(...U(0, hl[1] - 1.6, hl[2] + 16)); up.add(light, tgt); light.target = tgt;
  keyTurn = cl ? LK.ignition({ add, mat }, clock, [...CL.DASH.key, .003], { barrel: false, flat: true }) : LK.ignition({ add, mat }, spin, gt ? [0, .069, 0] : tall ? [0, .072, -.03] : dk ? [0, .072, -.034] : [0, .072, -.034]);
  // Fuse static parts. Moving pieces keep their own groups.
  const own = []; for (const m of clock.children) if (m.isMesh && (m.material === face || m.material.map?.image === pod)) m.userData.keep = true;
  const live = clock.children.filter(c => c.userData.keep); own.push(...fuse(body, new Set([steer, arm, stand, ...shocks.map(q => q.g)])), ...fuse(spin, new Set([low, ...boots, ...live, ...levers, keyTurn, runs.rock, runs.push])), ...[...levers, keyTurn, runs.rock, runs.push].flatMap(L => fuse(L)), ...fuse(low, new Set([frontWheel])), ...fuse(sw, new Set([rearWheel])), ...fuse(stand)); for (const q of shocks) own.push(...fuse(q.g)); age(id, mat, root, [frontWheel, rearWheel]);

  return {
    id, spec: s, root, body, steer: spin, frontWheel, rearWheel, stand, grips, canvas: cv, light, mat, colors: { base, second, line }, seat: V(0, s.seat, -.22), eye: V(0, s.seat + (tall ? .69 : gt ? .63 : .66), gt ? -.2 : -.27), pegY, pegZ,
    // Hands and controls, all 0..1: clutch and brake squeeze, throttle, fingers resting on each lever, gear foot
    ctl: { thr: 0, clutch: 0, left: 0, brake: 0, right: 0, foot: 0 }, squeeze() { levers[0].rotation.y = this.ctl.clutch * .2; levers[1].rotation.y = -this.ctl.brake * .17; },
    // Key and engine switch, 0..1: key turned on, switch at run, starter pressed
    turns(key, run, push) { keyTurn.rotation.y = -1.15 + key * 1.25; runs.rock.rotation.x = .2 - run * .4; runs.push.position.z = -.0275 + push * .003; },
    // Wheel movement against the frame in metres, positive = squeezed: fork slides, swingarm turns, shocks shorten.
    susp(f, r) {
      const t = f / Math.cos(rake); low.position.y = t; for (const b of boots) b.scale.y = Math.max(.25, 1 - t / .2);
      const a = arm.rotation.x = Math.asin(Math.max(-.6, Math.min(.6, r / (-.25 - zr)))), c = Math.cos(a), n = Math.sin(a);
      for (const q of shocks) { q.g.position.set(q.r.x, by0 + q.r.y * c - q.r.z * n, -.25 + q.r.y * n + q.r.z * c); const d = q.b.clone().sub(q.g.position), l = d.length(); q.g.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); q.g.scale.y = l / q.l; }
    },
    draw(d) { (dk ? drawDuke : gt ? drawSpeedo : cl ? drawClassic : hunter ? drawHunter : xp ? drawXpulse : drawHimalayan)(cv.getContext('2d'), d, s); shade(cv, d); tex.needsUpdate = true; if (pod) { (gt ? drawTacho : drawPod)(pod.getContext('2d'), d, s); shade(pod, d); pod.tex.needsUpdate = true; } },
    dispose() { root.traverse(o => o.geometry?.dispose()); tex.dispose(); pTex.dispose(); pod?.tex.dispose(); face.dispose(); Object.values(mat).forEach(m => m.dispose()); },
  };
}
