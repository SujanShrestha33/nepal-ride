import { draw as dukeScreen } from './duke.js';
// ---- instrument drawings. d = {kmh, rpm, gear, fuel, odo, trip, time, neutral, high, left, right, nav:{dist, bend, name}, map(ctx,x,y,r)} ----
const F = (g, n, w = 600) => { g.font = `${w} ${n}px "Saira Condensed", "Arial Narrow", sans-serif`; };
const T = (g, t, x, y, c, a = 'center') => { g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const tell = (g, x, y, on, c, kind) => {
  g.fillStyle = g.strokeStyle = on ? c : '#2a2c2e'; g.lineWidth = 3;
  if (kind === 'l' || kind === 'r') { const s = kind === 'l' ? -1 : 1; g.beginPath(); g.moveTo(x + s * 15, y); g.lineTo(x, y - 13); g.lineTo(x, y - 5); g.lineTo(x - s * 13, y - 5); g.lineTo(x - s * 13, y + 5); g.lineTo(x, y + 5); g.lineTo(x, y + 13); g.fill(); }
  else if (kind === 'h') { g.beginPath(); g.arc(x + 3, y, 9, -1.57, 1.57); g.fill(); for (const k of [-6, 0, 6]) { g.beginPath(); g.moveTo(x - 2, y + k); g.lineTo(x - 14, y + k); g.stroke(); } }
  else { F(g, 26, 700); T(g, kind, x, y + 1, on ? c : '#2a2c2e'); }
};
export function drawHunter(g, d) {
  const c = 256; g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, 512, 512); g.save(); g.translate(c, c);
  const A = v => (v / 160 * 252 + 144) * Math.PI / 180;
  for (let v = 0; v <= 160; v += 5) { const a = A(v), m = v % 20 === 0, x = Math.cos(a), y = Math.sin(a); g.strokeStyle = v > 120 ? '#e2493a' : '#f1efe6'; g.lineWidth = m ? 6 : 2.5; g.beginPath(); g.moveTo(x * 236, y * 236); g.lineTo(x * (m ? 208 : 222), y * (m ? 208 : 222)); g.stroke(); if (m) { F(g, 38); T(g, v, x * 178, y * 178, '#f1efe6'); } }
  F(g, 24); T(g, 'km/h', 0, -96, '#a9a79e');
  tell(g, -70, -56, d.left, '#3fe06a', 'l'); tell(g, 70, -56, d.right, '#3fe06a', 'r'); tell(g, -24, -56, d.gear === 0, '#3fe06a', 'N'); tell(g, 26, -56, d.high, '#4aa0ff', 'h');
  g.fillStyle = '#b9c7b3'; g.beginPath(); g.roundRect(-92, 52, 184, 126, 10); g.fill(); const k = '#15201a';
  F(g, 62, 700); T(g, d.gear || 'N', -58, 98, k); F(g, 17); T(g, 'GEAR', -58, 136, k); F(g, 32, 700); T(g, d.time, 84, 76, k, 'right'); F(g, 24); T(g, d.odo.toFixed(0) + ' km', 84, 107, k, 'right'); T(g, 'TRIP ' + d.trip.toFixed(1), 84, 134, k, 'right');
  for (let i = 0; i < 8; i++) { g.fillStyle = i < Math.ceil(d.fuel * 8) ? k : '#9dab98'; g.fillRect(-80 + i * 20.5, 152, 16, 15); }
  const a = A(Math.min(165, d.kmh)); g.rotate(a); g.fillStyle = '#ff5a2a'; g.beginPath(); g.moveTo(-34, -5); g.lineTo(204, -2); g.lineTo(204, 2); g.lineTo(-34, 5); g.fill(); g.fillStyle = '#1b1c1f'; g.beginPath(); g.arc(0, 0, 25, 0, 7); g.fill(); g.strokeStyle = '#4c4e52'; g.lineWidth = 3; g.stroke(); g.restore();
}
export function drawPod(g, d) {
  g.fillStyle = '#05070a'; g.fillRect(0, 0, 128, 128); g.save(); g.translate(64, 50); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'; const b = Math.max(-1.35, Math.min(1.35, d.nav.bend));
  g.beginPath(); g.moveTo(0, 26); g.lineTo(0, 4); const x = Math.sin(b) * 30, y = 4 - Math.cos(b) * 30; g.lineTo(x, y); g.stroke(); g.beginPath(); g.moveTo(x - Math.cos(b - .8) * 13 * 1, y + 13 * Math.cos(b * .7)); g.lineTo(x, y); g.lineTo(x + Math.cos(b + .8) * 13, y + 13 * Math.cos(b * .7)); g.stroke(); g.restore(); F(g, 25, 700); T(g, d.nav.dist, 64, 98, '#ffd34a');
}
export function drawXpulse(g, d, s) {
  g.fillStyle = '#071018'; g.fillRect(0, 0, 512, 320); const on = '#d8f1ff', dim = '#1b2c38';
  for (let i = 0; i < 36; i++) { const r = (i + 1) / 36 * 10000, x = 24 + i * 13, h = 22 + i * .85; g.fillStyle = d.rpm >= r - 140 ? (r > s.red ? '#ff4a36' : on) : dim; g.fillRect(x, 66 - h, 10, h); }
  F(g, 19); for (let i = 1; i <= 10; i++) T(g, i, 24 + i * 46.6, 80, '#8fb3c6'); T(g, 'x1000 r/min', 488, 98, '#5f8294', 'right');
  F(g, 150, 700); T(g, Math.round(d.kmh), 316, 176, on, 'right'); F(g, 28); T(g, 'km/h', 328, 220, '#9cc3d6', 'left');
  F(g, 104, 700); T(g, d.gear || 'N', 440, 168, d.gear ? on : '#58ef86'); F(g, 20); T(g, 'GEAR', 440, 228, '#8fb3c6');
  F(g, 30, 700); T(g, d.time, 30, 126, on, 'left'); F(g, 24); T(g, 'ODO ' + d.odo.toFixed(0), 30, 262, on, 'left'); T(g, 'TRIP ' + d.trip.toFixed(1) + ' km', 30, 294, '#9cc3d6', 'left');
  for (let i = 0; i < 7; i++) { g.fillStyle = i < Math.ceil(d.fuel * 7) ? on : dim; g.fillRect(296 + i * 26, 278, 21, 22); } F(g, 22); T(g, 'F', 488, 290, on);
  tell(g, 44, 180, d.left, '#58ef86', 'l'); tell(g, 88, 180, d.right, '#58ef86', 'r'); tell(g, 62, 220, d.high, '#5aa8ff', 'h');
}
export function drawHimalayan(g, d, s) {
  const c = 256; g.fillStyle = '#06080b'; g.fillRect(0, 0, 512, 512); g.save(); g.beginPath(); g.arc(c, 350, 158, 0, 7); g.rect(0, 0, 0, 0); g.clip(); d.map(g, c, 360, 160); g.restore();
  const f = g.createLinearGradient(0, 200, 0, 300); f.addColorStop(0, '#06080b'); f.addColorStop(1, '#06080b00'); g.fillStyle = f; g.fillRect(0, 180, 512, 120);
  const A = v => Math.PI * (.86 + v * 1.28), v = Math.min(1, d.rpm / 10000); g.lineWidth = 24; g.strokeStyle = '#20262c'; g.beginPath(); g.arc(c, c, 232, A(0), A(1)); g.stroke(); g.strokeStyle = '#7a1c18'; g.beginPath(); g.arc(c, c, 232, A(s.red / 10000), A(1)); g.stroke(); g.strokeStyle = d.rpm > s.red ? '#ff3a2a' : '#f0a53a'; g.beginPath(); g.arc(c, c, 232, A(0), A(v)); g.stroke();
  F(g, 25); for (let i = 0; i <= 10; i += 2) { const a = A(i / 10); T(g, i, c + Math.cos(a) * 200, c + Math.sin(a) * 200, '#b9c1c8'); }
  F(g, 128, 700); T(g, Math.round(d.kmh), c, 148, '#fff'); F(g, 25); T(g, 'km/h', c, 216, '#a3adb5'); F(g, 66, 700); T(g, d.gear || 'N', 388, 156, d.gear ? '#ffb74a' : '#4ce07c'); F(g, 30); T(g, d.time, 122, 150, '#fff');
  tell(g, 190, 70, d.left, '#4ce07c', 'l'); tell(g, 322, 70, d.right, '#4ce07c', 'r'); tell(g, 256, 68, d.high, '#5aa8ff', 'h');
  g.fillStyle = '#06080bd8'; g.fillRect(146, 432, 220, 62); F(g, 25); T(g, d.odo.toFixed(0) + ' km', c, 450, '#fff'); for (let i = 0; i < 8; i++) { g.fillStyle = i < Math.ceil(d.fuel * 8) ? '#4ce07c' : '#2a3138'; g.fillRect(184 + i * 18.5, 470, 14, 10); }
}

// Twin clocks of the Continental GT: the same face twice, one for speed and one for engine speed
function clockFace(g, max, step, small, red, value, unit, lcd) {
  g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, 512, 512); g.save(); g.translate(256, 256); const A = v => (v / max * 256 + 142) * Math.PI / 180;
  g.strokeStyle = '#d8332a'; g.lineWidth = 14; g.beginPath(); if (red < max) { g.arc(0, 0, 229, A(red), A(max)); g.stroke(); }
  for (let v = 0; v <= max + .001; v += small) { const a = A(v), m = Math.abs(v / step - Math.round(v / step)) < .01, x = Math.cos(a), y = Math.sin(a); g.strokeStyle = '#f4f1e6'; g.lineWidth = m ? 7 : 2.5; g.beginPath(); g.moveTo(x * 238, y * 238); g.lineTo(x * (m ? 204 : 220), y * (m ? 204 : 220)); g.stroke(); if (m) { F(g, max > 20 ? 36 : 46); T(g, Math.round(v), x * 172, y * 172, '#f4f1e6'); } }
  F(g, 23); T(g, unit, 0, -92, '#a9a79e'); g.fillStyle = '#c3cdb9'; g.beginPath(); g.roundRect(-88, 62, 176, 104, 9); g.fill(); lcd('#15201a');
  g.rotate(A(Math.min(max * 1.02, value))); g.fillStyle = '#f2f0ea'; g.beginPath(); g.moveTo(-38, -6); g.lineTo(212, -2); g.lineTo(212, 2); g.lineTo(-38, 6); g.fill(); g.fillStyle = '#1b1c1f'; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); g.strokeStyle = '#6b6e72'; g.lineWidth = 4; g.stroke(); g.restore();
}
export function drawSpeedo(g, d) {
  clockFace(g, 200, 20, 5, 200, d.kmh, 'km/h', k => { F(g, 30, 700); T(g, d.odo.toFixed(0) + ' km', 78, 86, k, 'right'); F(g, 23); T(g, 'TRIP ' + d.trip.toFixed(1), 78, 114, k, 'right'); for (let i = 0; i < 8; i++) { g.fillStyle = i < Math.ceil(d.fuel * 8) ? k : '#a3ad9a'; g.fillRect(-78 + i * 19.6, 136, 15, 18); } });
  tell(g, 206, 206, d.left, '#3fe06a', 'l'); tell(g, 306, 206, d.right, '#3fe06a', 'r');
}
export function drawTacho(g, d, s) {
  clockFace(g, 9, 1, .25, s.red / 1000, d.rpm / 1000, 'x1000 r/min', k => { F(g, 74, 700); T(g, d.gear || 'N', -52, 116, k); F(g, 25, 700); T(g, d.time, 80, 86, k, 'right'); const n = d.nav, a = Math.abs(n.bend) < .1 ? '' : n.bend > 0 ? '← ' : '→ '; F(g, 25, 700); T(g, a + n.dist, 80, 130, k, 'right'); });
  tell(g, 214, 206, d.gear === 0, '#3fe06a', 'N'); tell(g, 300, 206, d.high, '#4aa0ff', 'h');
}
// Classic 350: black dial with cream figures; below it, on its own strip of the canvas, the small blue display
export function drawClassic(g, d) {
  g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, 512, 704); g.save(); g.translate(256, 256); const A = v => (v / 160 * 256 + 142) * Math.PI / 180, ink = '#efe6cd', r0 = g.createRadialGradient(0, -40, 20, 0, 0, 256); r0.addColorStop(0, '#24272b'); r0.addColorStop(1, '#0b0c0e'); g.fillStyle = r0; g.beginPath(); g.arc(0, 0, 254, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#6d675a'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 240, A(0), A(160)); g.stroke(); g.strokeStyle = '#b3161c'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 232, A(130), A(160)); g.stroke();
  for (let v = 0; v <= 160; v += 4) { const a = A(v), m = v % 20 === 0, x = Math.cos(a), y = Math.sin(a); g.strokeStyle = ink; g.lineWidth = m ? 7 : 2.6; g.beginPath(); g.moveTo(x * 238, y * 238); g.lineTo(x * (m ? 208 : 222), y * (m ? 208 : 222)); g.stroke(); if (m) { F(g, 44, 700); T(g, v, x * 170, y * 170, ink); } }
  F(g, 26, 700); T(g, 'km/h', 0, -78, '#cfc6ad'); tell(g, -92, 92, d.left, '#3fe06a', 'l'); tell(g, 92, 92, d.right, '#3fe06a', 'r'); tell(g, -34, 128, d.gear === 0, '#3fe06a', 'N'); tell(g, 34, 128, d.high, '#4aa0ff', 'h');
  g.rotate(A(Math.min(165, d.kmh))); g.fillStyle = '#d92a1e'; g.beginPath(); g.moveTo(-40, -7); g.lineTo(212, -2.5); g.lineTo(212, 2.5); g.lineTo(-40, 7); g.fill(); g.fillStyle = '#17181b'; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); g.strokeStyle = '#8d9093'; g.lineWidth = 4; g.stroke(); g.restore();
  const k = '#0e2430', q = g.createLinearGradient(0, 512, 0, 704); q.addColorStop(0, '#a9d3dc'); q.addColorStop(1, '#8fbfcb'); g.fillStyle = q; g.fillRect(0, 512, 512, 192); F(g, 128, 700); T(g, d.gear || 'N', 70, 602, k); F(g, 62, 700); T(g, d.time, 490, 556, k, 'right'); F(g, 40, 700); T(g, d.odo.toFixed(0) + ' km', 490, 612, k, 'right'); F(g, 32); T(g, 'TRIP ' + d.trip.toFixed(1), 300, 556, k, 'right');
  for (let i = 0; i < 8; i++) { g.fillStyle = i < Math.ceil(d.fuel * 8) ? k : '#7fabb7'; g.fillRect(142 + i * 43.5, 650, 36, 32); }
}
export const drawDuke = (g, d, s) => dukeScreen(g, d, s, F, T, tell);
