// Turns tools/raw/* into game/world.json. Usage: node tools/build_world.mjs
// World axes: x = metres east, z = metres south, y = metres above sea level. Origin = Asan Tol.
import fs from 'fs';
import { mosaic, blur, resample, smooth } from './heights.mjs';

const RAW = new URL('./raw/', import.meta.url);
const read = f => fs.readFileSync(new URL(f, RAW));
const json = f => JSON.parse(read(f));
const LON0 = 85.3120, LAT0 = 27.7076;
const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110850;
const X = lon => (lon - LON0) * KX, Z = lat => -(lat - LAT0) * KZ;
const LON = x => x / KX + LON0, LAT = z => -z / KZ + LAT0;
const dm = v => Math.round(v * 10);
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// ---- heights ----
const demAt = mosaic('dem', 12, 3014, 3020, 1717, 1721), farAt = mosaic('far', 8, 187, 189, 106, 108);

const T = { x0: -21600, z0: -7200, step: 40, w: 606, h: 306 };
let hg = new Float32Array(T.w * T.h);
for (let j = 0; j < T.h; j++) for (let i = 0; i < T.w; i++) hg[j * T.w + i] = demAt(LON(T.x0 + i * T.step), LAT(T.z0 + j * T.step));
const fine = blur(hg, T.w, T.h, .9), flat = blur(hg, T.w, T.h, 5);
// The valley floor in radar data is bumpy with rooftops, so smooth it hard; keep the hills.
for (let i = 0; i < hg.length; i++) {
  const x = T.x0 + (i % T.w) * T.step, city = Math.max(0, Math.min(1, (x + 9500) / 1200)) * Math.max(0, Math.min(1, (1420 - flat[i]) / 60));
  hg[i] = fine[i] * (1 - city) + flat[i] * city;
}
const H = (x, z) => {
  const u = (x - T.x0) / T.step, v = (z - T.z0) / T.step;
  const i = Math.max(0, Math.min(T.w - 2, Math.floor(u))), j = Math.max(0, Math.min(T.h - 2, Math.floor(v))), a = u - i, b = v - j, k = j * T.w + i;
  return (hg[k] * (1 - a) + hg[k + 1] * a) * (1 - b) + (hg[k + T.w] * (1 - a) + hg[k + T.w + 1] * a) * b;
};

// ---- main route ----
let R = json('route.json').routes[0].geometry.coordinates.map(c => [X(c[0]), Z(c[1])]);
R = R.filter((p, i) => !i || Math.hypot(p[0] - R[i - 1][0], p[1] - R[i - 1][1]) > .3);
{ // the router overshoots the one-way split on the pass and doubles back: cut that loop
  const P = [X(85.2061), Z(27.7060)], near = R.map((p, i) => [i, Math.hypot(p[0] - P[0], p[1] - P[1])]).filter(e => e[1] < 260).map(e => e[0]);
  let best = null;
  for (const a of near) for (const b of near) {
    if (b - a < 4) continue;
    const d = Math.hypot(R[a][0] - R[b][0], R[a][1] - R[b][1]);
    if (d < 25 && (!best || b - a > best[1] - best[0])) best = [a, b];
  }
  console.log('pass loop cut', best);
  if (best) R.splice(best[0] + 1, best[1] - best[0] - 1);
}
R = resample(R, 4);
{ const xs = smooth(R.map(p => p[0]), 2.2), zs = smooth(R.map(p => p[1]), 2.2); R = resample(xs.map((x, i) => [x, zs[i]]), 8); }
let hs = smooth(R.map(p => H(p[0], p[1])), 9);
for (let it = 0; it < 3; it++) { // no steeper than 9.5%
  for (let i = 1; i < hs.length; i++) hs[i] = Math.max(hs[i - 1] - .76, Math.min(hs[i - 1] + .76, hs[i]));
  for (let i = hs.length - 2; i >= 0; i--) hs[i] = Math.max(hs[i + 1] - .76, Math.min(hs[i + 1] + .76, hs[i]));
}
hs = smooth(hs, 4);
const lonAt = p => LON(p[0]);
let ringEnd = R.findIndex((p, i) => i > 300 && Math.hypot(p[0] - X(85.281815), p[1] - Z(27.693352)) < 25), ringStart = R.findIndex(p => Math.hypot(p[0] - X(85.3045), p[1] - Z(27.7269)) < 25);
const widths = smooth(R.map((p, i) => i < 34 ? 5 : i < ringStart ? 9 : i < ringEnd ? 15 : lonAt(p) > 85.2215 ? 12 : lonAt(p) > 85.1514 ? 8.4 : 9.6), 4);
console.log('route', R.length * 8 / 1000, 'km; ring', ringStart, ringEnd, 'height', Math.min(...hs) | 0, Math.max(...hs) | 0);

// ---- spatial helper ----
class Grid {
  constructor(c) { this.c = c; this.m = new Map(); }
  add(x0, z0, x1, z1, v) {
    const c = this.c;
    for (let i = Math.floor(Math.min(x0, x1) / c); i <= Math.floor(Math.max(x0, x1) / c); i++)
      for (let j = Math.floor(Math.min(z0, z1) / c); j <= Math.floor(Math.max(z0, z1) / c); j++) { const k = i + ',' + j; let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(v); }
  }
  near(x, z, r = 1) {
    const i = Math.floor(x / this.c), j = Math.floor(z / this.c), o = new Set();
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const v of this.m.get((i + a) + ',' + (j + b)) || []) o.add(v);
    return o;
  }
}
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const mainG = new Grid(40);
R.forEach((p, i) => i && mainG.add(...R[i - 1], ...p, i));
const mainDist = (x, z) => { let d = 99, k = -1; for (const i of mainG.near(x, z)) { const e = segD(x, z, R[i - 1], R[i]); if (e < d) { d = e; k = i; } } return [d, k]; };

// ---- buildings ----
const city = json('city.json').elements, corr = json('corridor.json').elements, side = json('roadside.json').elements;
const seen = new Set(), B = [];
const worship = city.filter(e => e.tags?.amenity === 'place_of_worship').map(e => ({ x: X(e.lon), z: Z(e.lat), n: e.tags['name:en'] || e.tags.name || '' }));
for (const e of [...city, ...side]) {
  if (!e.tags?.building || !e.geometry || seen.has(e.id)) continue;
  seen.add(e.id);
  let p = e.geometry.slice(0, -1).map(g => [X(g.lon), Z(g.lat)]);
  p = p.filter((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return segD(...q, a, b) > .35; });
  if (p.length < 3) continue;
  let A = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; A += q[0] * r[1] - r[0] * q[1]; });
  if (Math.abs(A) / 2 < 14) continue;
  if (A < 0) p.reverse();
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length, old = Math.hypot(cx + 350, cz - 100) < 900;
  let lv = Math.round(+e.tags['building:levels']) || (old ? 3 + (rnd() * 3.2 | 0) : 1 + (rnd() * 3.6 | 0));
  if (Math.abs(A) / 2 < 30) lv = Math.min(lv, 3);
  B.push({ p, cx, cz, lv: Math.min(lv, 14), area: Math.abs(A) / 2, t: /temple|stupa|pagoda|shrine/.test(e.tags.building) ? 1 : 0, ok: true });
}
for (const w of worship) {
  const h = B.find(b => b.area < 420 && inside(w.x, w.z, b.p));
  if (h) { h.t = /stupa|chorten|chaitya/i.test(w.n) ? 2 : 1; h.n = w.n; }
}
const wallG = new Grid(12);
B.forEach((b, i) => b.p.forEach((q, k) => wallG.add(...q, ...b.p[(k + 1) % b.p.length], i)));
const wallDist = (x, z) => { let d = 9; for (const i of wallG.near(x, z)) { const b = B[i]; if (!b.ok) continue; if (inside(x, z, b.p)) return -1; b.p.forEach((q, k) => { d = Math.min(d, segD(x, z, q, b.p[(k + 1) % b.p.length])); }); } return d; };

// Buildings standing on the main road are map offsets: drop them.
let cut = 0;
R.forEach((p, i) => { for (const k of wallG.near(p[0], p[1], 1)) { const b = B[k]; if (b.ok && (inside(...p, b.p) || b.p.some((q, n) => segD(...p, q, b.p[(n + 1) % b.p.length]) < widths[i] / 2 + .6))) { b.ok = false; cut++; } } });

// ---- other roads ----
const CL = { trunk: 9, primary: 9, secondary: 8, tertiary: 6.4, unclassified: 5, residential: 4.6, living_street: 4.2, pedestrian: 4.4, service: 3.6, footway: 2.6, path: 2.6, primary_link: 7, trunk_link: 7 };
const roads = [], ids = new Set();
for (const e of [...city, ...corr]) {
  const c = e.tags?.highway;
  if (!CL[c] || !e.geometry || ids.has(e.id) || e.tags.tunnel === 'yes') continue;
  ids.add(e.id);
  let p = resample(e.geometry.map(g => [X(g.lon), Z(g.lat)]), 5);
  const last = e.geometry.at(-1); p.push([X(last.lon), Z(last.lat)]);
  if (p.length < 3) continue;
  const small = CL[c] < 5.5;
  if (small) for (let it = 0; it < 6; it++) p.forEach(q => { // map lines often graze a wall: ease them to the middle of the gap
    if (wallDist(...q) > 1) return; let best = wallDist(...q), to = null;
    for (let a = 0; a < 8; a++) { const x = q[0] + Math.cos(a * .7854) * .5, z = q[1] + Math.sin(a * .7854) * .5, d = wallDist(x, z); if (d > best + .02) { best = d; to = [x, z]; } } if (to) { q[0] = to[0]; q[1] = to[1]; }
  });
  const street = !/footway|path/.test(c);
  const runs = []; let run = [];
  let pinch = 0;
  p.forEach((q, i) => {
    const [d, k] = mainDist(...q);
    const far = d > 45 && Math.min(...R.filter((_, n) => n % 40 === 0).map(r => Math.hypot(r[0] - q[0], r[1] - q[1]))) > 900;
    let par = false;
    if (k > 0 && d < 16) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], m = R[k - 1], n = R[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(n[0] - m[0], n[1] - m[1]) || 1; par = Math.abs((b[0] - a[0]) * (n[0] - m[0]) + (b[1] - a[1]) * (n[1] - m[1])) / l > .8; }
    const w = small ? wallDist(...q) : 9;
    if (w < .7 && small && !par && !far) { // a small building sits on a real street, or a tight squeeze
      pinch++; const hit = [...wallG.near(...q)].map(n => B[n]).filter(b => b.ok && (inside(...q, b.p) || b.p.some((a, n) => segD(...q, a, b.p[(n + 1) % b.p.length]) < .7)));
      if (street && hit.every(b => b.area < 90 && !b.t)) { hit.forEach(b => { b.ok = false; cut++; }); run.push([...q, .9]); return; }
      if (w > .45 && pinch < 3) { run.push([...q, .85]); return; }
    } else pinch = 0;
    if (par || far || w < .7) { if (run.length > 2) runs.push(run); run = []; } else run.push([...q, w]);
  });
  if (run.length > 2) runs.push(run);
  for (const r of runs) {
    const ws = r.map(q => q[2]).sort((a, b) => a - b), gap = ws[ws.length >> 2] * 2;
    const w = small ? Math.max(1.7, Math.min(CL[c], gap * .96)) : CL[c];
    const xs = smooth(r.map(q => q[0]), .7), zs = smooth(r.map(q => q[1]), .7);
    roads.push({ p: xs.map((x, i) => [x, zs[i]]), w, c: small ? (w < 4 && Math.hypot(xs[0] + 350, zs[0] - 100) < 900 ? 2 : 1) : 0 });
  }
}
for (const r of roads) if (r.c === 0) for (const q of r.p) for (const k of wallG.near(...q)) { const b = B[k]; if (b.ok && (inside(...q, b.p) || b.p.some((a, n) => segD(...q, a, b.p[(n + 1) % b.p.length]) < r.w / 2))) { b.ok = false; cut++; } }
const keep = B.filter(b => b.ok);
console.log('buildings', keep.length, 'dropped on road', cut, 'temples', keep.filter(b => b.t).length, 'roads', roads.length, (roads.reduce((s, r) => s + r.p.length * 5, 0) / 1000).toFixed(0), 'km');

// ---- forest mask, rivers, places, far mountains ----
const forest = Buffer.alloc(Math.ceil(T.w * T.h / 8));
for (const e of corr) {
  if (!(e.tags?.landuse === 'forest' || e.tags?.natural === 'wood') || !e.geometry) continue;
  const p = e.geometry.map(g => [(X(g.lon) - T.x0) / T.step, (Z(g.lat) - T.z0) / T.step]), xs = p.map(q => q[0]), zs = p.map(q => q[1]);
  for (let j = Math.max(0, Math.ceil(Math.min(...zs))); j <= Math.min(T.h - 1, Math.max(...zs)); j++)
    for (let i = Math.max(0, Math.ceil(Math.min(...xs))); i <= Math.min(T.w - 1, Math.max(...xs)); i++)
      if (inside(i, j, p)) { const k = j * T.w + i; forest[k >> 3] |= 1 << (k & 7); }
}
const rivers = corr.filter(e => e.tags?.waterway === 'river' && e.geometry).map(e => resample(e.geometry.map(g => [X(g.lon), Z(g.lat)]), 16)).filter(p => p.length > 2);
const places = corr.filter(e => e.tags?.place && e.lat && (e.tags['name:en'] || e.tags.name) && !(e.lat < 27.683 && e.lon > 85.271 && e.lon < 85.2825))
  .map(e => [e.tags['name:en'] || e.tags.name, Math.round(X(e.lon)), Math.round(Z(e.lat))]);
places.push(['Nagdhunga Pass', Math.round(X(85.2057)), Math.round(Z(27.7066))], ['Swayambhu', Math.round(X(85.2828)), Math.round(Z(27.7135))]);
const F = { x0: -115000, z0: -120000, step: 1100, w: 215, h: 126 }, fh = new Int16Array(F.w * F.h);
for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) fh[j * F.w + i] = farAt(LON(F.x0 + i * F.step), LAT(F.z0 + j * F.step));
console.log('highest far peak', Math.max(...fh));

const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const delta = p => { let a = 0, b = 0; return p.flatMap(q => { const x = dm(q[0]), z = dm(q[1]), o = [x - a, z - b]; a = x; b = z; return o; }); };
const lines = a => '[\n' + a.map(v => JSON.stringify(v)).join(',\n') + '\n]';
const out = `{"terrain":${JSON.stringify({ ...T, data: b64(Int16Array.from(hg, v => Math.round(v * 10))), forest: forest.toString('base64') })},
"far":${JSON.stringify({ ...F, data: b64(fh) })},
"route":${JSON.stringify({ step: 8, xz: delta(R), h: hs.map(dm), w: widths.map(dm) })},
"roads":${lines(roads.map(r => [r.c, dm(r.w), ...delta(r.p)]))},
"buildings":${lines(keep.map(b => [b.t, b.lv, ...delta(b.p)]))},
"rivers":${lines(rivers.map(delta))},
"places":${lines(places)}}`;
fs.mkdirSync(new URL('../game/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../game/world.json', import.meta.url), out);
JSON.parse(out);
console.log('world.json', (out.length / 1024).toFixed(0), 'KB');
