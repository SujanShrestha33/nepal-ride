// Turns tools/raw/manang.json and the mdem_12 height pictures into game/manang.json: the real road from Chame to Manang.
// Usage: node tools/build_manang.mjs. Same axes as build_world.mjs, but the middle of the road lies at x = -30000 (the game treats x > -9000 as Kathmandu).
import fs from 'fs';
import { mosaic, blur, resample, smooth } from './heights.mjs';

const raw = f => JSON.parse(fs.readFileSync(new URL('./raw/' + f, import.meta.url))).elements, E = [...raw('manang.json').filter(e => e.type !== 'relation'), ...raw('manang_wood.json')];
const OX = -30000, LON0 = 84.13, LAT0 = 28.61, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110850;
const X = l => (l - LON0) * KX + OX, Z = l => -(l - LAT0) * KZ, LON = x => (x - OX) / KX + LON0, LAT = z => -z / KZ + LAT0;
const dm = v => Math.round(v * 10), xz = g => [X(g.lon), Z(g.lat)], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// ---- heights ----
const demAt = mosaic('mdem', 12, 3002, 3007, 1706, 1709), farAt = mosaic('far', 8, 187, 189, 106, 108);
const T = { x0: OX - 15600, z0: -9600, step: 40, w: 731, h: 493 };
let hg = new Float32Array(T.w * T.h);
for (let j = 0; j < T.h; j++) for (let i = 0; i < T.w; i++) hg[j * T.w + i] = demAt(LON(T.x0 + i * T.step), LAT(T.z0 + j * T.step));
const H = (x, z) => {
  const u = (x - T.x0) / T.step, v = (z - T.z0) / T.step, i = clamp(Math.floor(u), 0, T.w - 2), j = clamp(Math.floor(v), 0, T.h - 2), a = u - i, b = v - j, k = j * T.w + i;
  return (hg[k] * (1 - a) + hg[k + 1] * a) * (1 - b) + (hg[k + T.w] * (1 - a) + hg[k + T.w + 1] * a) * b;
};

// ---- the road: shortest way along the mapped jeep road ----
const near = new Map(), pos = new Map(), id = g => g.lat.toFixed(6) + ',' + g.lon.toFixed(6);
for (const e of E) if (/^(track|unclassified|service)$/.test(e.tags?.highway || '')) for (let i = 1; i < e.geometry.length; i++) {
  const a = e.geometry[i - 1], b = e.geometry[i], A = id(a), B = id(b), d = dist(xz(a), xz(b)) * (e.tags.highway === 'service' ? 3 : 1); pos.set(A, xz(a)); pos.set(B, xz(b));
  for (const [p, q] of [[A, B], [B, A]]) { if (!near.has(p)) near.set(p, []); near.get(p).push([q, d]); }
}
const snap = (lat, lon) => { let b, d = 1e9; for (const [n, p] of pos) { const e = dist(p, [X(lon), Z(lat)]); if (e < d) { d = e; b = n; } } return b; };
const from = snap(28.5507, 84.2424), to = snap(28.6661, 84.0231), D = new Map([[from, 0]]), prev = new Map(), open = new Set([from]);
while (open.size) { let u, m = 1e15; for (const q of open) if (D.get(q) < m) { m = D.get(q); u = q; } open.delete(u); if (u === to) break; for (const [v, d] of near.get(u)) if (m + d < (D.get(v) ?? 1e15)) { D.set(v, m + d); prev.set(v, u); open.add(v); } }
let R = []; for (let n = to; n; n = prev.get(n)) R.push(pos.get(n)); R.reverse();
R = resample(R, 4); { const xs = smooth(R.map(p => p[0]), 1.6), zs = smooth(R.map(p => p[1]), 1.6); R = resample(xs.map((x, i) => [x, zs[i]]), 8); }

// ---- repair ----
// The survey has holes where the satellite could not see: the gorge at Bhratang (3 km of the road, 850 m high instead of 2850) and a few
// steep faces. Cut them out and stretch the good land over them. In the gorge the road's known heights hold the valley floor.
{
  const { w, h } = T, bad = new Uint8Array(w * h), fixed = new Map(), cell = (x, z) => Math.round((z - T.z0) / T.step) * w + Math.round((x - T.x0) / T.step);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; for (const o of [1, w]) if (Math.abs(hg[k] - hg[k + o]) > 125) bad[k] = bad[k + o] = 1; }
  const grow = n => { for (let q = 0; q < n; q++) { const c = bad.slice(); for (let k = w; k < c.length - w; k++) if (c[k]) bad[k - 1] = bad[k + 1] = bad[k - w] = bad[k + w] = 1; } }; grow(1);
  const seen = new Uint8Array(w * h); for (let s = 0; s < seen.length; s++) if (!seen[s] && !bad[s]) { const L = [s]; seen[s] = 1; for (let q = 0; q < L.length; q++) { const k = L[q], i = k % w; for (const n of [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (n >= 0 && n < seen.length && !seen[n] && !bad[n]) { seen[n] = 1; L.push(n); } } if (L.length < 700) for (const k of L) bad[k] = 1; } // islands inside a hole
  const floor = i => i < 800 ? 2814 + (i - 440) / 360 * 36 : 2850 + (i - 800) / 185 * 168; // Bhratang, at point 800, is mapped at 2850 m
  for (let i = 440; i <= 985; i++) { const [x, z] = R[i], r = 14 * Math.min(1, .25 + Math.min(i - 440, 985 - i) / 60); for (let a = -r | 0; a <= r; a++) for (let b = -r | 0; b <= r; b++) if (a * a + b * b < r * r) bad[cell(x + a * 40, z + b * 40)] = 1; }
  for (let i = 440; i <= 985; i++) fixed.set(cell(...R[i]), floor(i)); for (const k of fixed.keys()) bad[k] = 0;
  for (const [k, v] of fixed) hg[k] = v; const L = []; bad.forEach((b, k) => { if (b && k % w && k % w < w - 1 && k > w && k < bad.length - w) L.push(k); });
  for (const k of L) { let m = 0, t = 0; for (let r = 1; r < 40 && !t; r++) for (const o of [-r, r, -r * w, r * w]) if (k + o >= 0 && k + o < hg.length && !bad[k + o]) { m += hg[k + o]; t++; } hg[k] = t ? m / t : 4000; }
  for (let it = 0; it < 700; it++) for (const k of L) hg[k] += ((hg[k - 1] + hg[k + 1] + hg[k - w] + hg[k + w]) / 4 - hg[k]) * 1.75; // over-relaxed, so it settles quickly
  for (const k of L) { const i = k % w, j = k / w | 0; let e = 9; for (const f of fixed.keys()) { e = Math.min(e, Math.hypot(f % w - i, (f / w | 0) - j)); if (e < 1.5) break; } hg[k] += (Math.sin(i * .9 + Math.sin(j * .5) * 2) * 13 + Math.sin(j * 1.1 - i * .4) * 9) * Math.min(1, Math.max(0, e - 1.5) / 5); } // ribs, so the new slopes are not smooth sheets
  console.log('repaired', L.length, 'of', w * h, 'cells');
}
hg = blur(hg, T.w, T.h, .7);

// ---- the river: its water level only ever falls ----
const lines = E.filter(e => e.tags?.waterway === 'river' && e.geometry).map(e => resample(e.geometry.map(xz), 12)).filter(p => p.length > 3);
const inLand = q => q[0] > T.x0 + 100 && q[0] < T.x0 + T.w * T.step - 100 && q[1] > T.z0 + 100 && q[1] < T.z0 + T.h * T.step - 100;
const rivers = lines.map(p => p.filter(inLand)).filter(p => p.length > 3).map(p => {
  if (H(...p[0]) < H(...p.at(-1))) p.reverse(); // some are drawn uphill
  let l = p.map(q => H(...q)); l = l.map((_, i) => Math.min(...l.slice(Math.max(0, i - 4), i + 5))); l = smooth(l, 4); for (let i = 1; i < l.length; i++) l[i] = Math.min(l[i], l[i - 1]);
  return { p, l };
});
const water = (x, z) => { let d = 1e9, l = 0; for (const r of rivers) r.p.forEach((q, i) => { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; l = r.l[i]; } }); return [d, l]; };
const cross = (P, Q) => { const f = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), o = []; for (let i = 1; i < P.length; i++) for (let j = 1; j < Q.length; j++) if (Math.abs(P[i][0] - Q[j][0]) < 30 && f(P[i - 1], P[i], Q[j - 1]) * f(P[i - 1], P[i], Q[j]) < 0 && f(Q[j - 1], Q[j], P[i - 1]) * f(Q[j - 1], Q[j], P[i]) < 0) o.push([i, j]); return o; };

// ---- road height ----
let hs = smooth(R.map(p => H(...p)), 5);
const bridges = []; for (const r of rivers) for (const [i, j] of cross(R, r.p)) if (!bridges.some(b => Math.abs(b.i - i) < 12)) bridges.push({ i, l: r.l[j] });
bridges.sort((a, b) => a.i - b.i);
for (const b of bridges) { // a bridge is straight, and the road eases into it
  const P = R[b.i - 4], Q = R[b.i + 4]; for (let k = -3; k <= 3; k++) R[b.i + k] = [0, 1].map(c => P[c] + (Q[c] - P[c]) * (k + 4) / 8);
  for (let n = 0; n < 6; n++) { const o = R.map(p => p.slice()); for (let k = 4; k <= 11; k++) for (const s of [-1, 1]) { const i = b.i + s * k; if (i > 0 && i < R.length - 1) R[i] = [0, 1].map(c => (o[i - 1][c] + 2 * o[i][c] + o[i + 1][c]) / 4); } }
}
// Where the two run side by side the river lies below the road, and from there on it can only be lower
for (const r of rivers) { r.p.forEach((q, i) => { let d = 1e9, h = 0; R.forEach((p, k) => { const e = dist(p, q); if (e < d) { d = e; h = hs[k]; } }); if (d < 45) r.l[i] = Math.min(r.l[i], h - 3); }); for (let i = 1; i < r.l.length; i++) r.l[i] = Math.min(r.l[i], r.l[i - 1]); }
for (const b of bridges) b.l = water(...R[b.i])[1];
const hold = () => { for (const b of bridges) for (let k = -14; k <= 14; k++) { const i = b.i + k; if (hs[i] === undefined) continue; hs[i] += (Math.max(b.l + 5, hs[b.i]) - hs[i]) * (1 - sstep(4, 14, Math.abs(k))); } };
hold();
const steep = .115 * 8; for (let it = 0; it < 4; it++) { for (let i = 1; i < hs.length; i++) hs[i] = clamp(hs[i], hs[i - 1] - steep, hs[i - 1] + steep); for (let i = hs.length - 2; i >= 0; i--) hs[i] = clamp(hs[i], hs[i + 1] - steep, hs[i + 1] + steep); hs = smooth(hs, 2.5); }
for (const b of bridges) { const p = hs[b.i - 4], q = hs[b.i + 4]; for (let k = -3; k <= 3; k++) hs[b.i + k] = p + (q - p) * (k + 4) / 8; }
for (const r of rivers) { r.p.forEach((q, i) => { R.forEach((p, k) => { if (dist(p, q) < 28) r.l[i] = Math.min(r.l[i], hs[k] - 2.2); }); }); for (let i = 1; i < r.l.length; i++) r.l[i] = Math.min(r.l[i], r.l[i - 1]); }
{ const e = R.map((p, i) => Math.abs(hs[i] - H(...p))).sort((a, b) => a - b); console.log('road', (R.length * 8 / 1000).toFixed(1), 'km, height', hs[0] | 0, '->', hs.at(-1) | 0, 'top', Math.max(...hs) | 0, 'off the land: middle', e[e.length >> 1].toFixed(1), '95%', e[e.length * .95 | 0].toFixed(1), 'max', e.at(-1).toFixed(1)); }
if (process.argv[2]) { let o = ''; R.forEach((p, i) => { if (Math.abs(hs[i] - H(...p)) > 12 && i % 5 === 0) o += `${i}: road ${hs[i] | 0} land ${H(...p) | 0} river ${water(...p).map(v => v | 0)}; `; }); console.log(o); }
for (const b of bridges) console.log('bridge at', (b.i * 8 / 1000).toFixed(2), 'km,', (hs[b.i] - b.l).toFixed(1), 'm above the water');

// ---- streams through the road ----
const fords = [], brooks = [];
for (const e of E) if (e.tags?.waterway === 'stream' && e.geometry) { const p = resample(e.geometry.map(xz), 12), c = cross(R, p)[0]; if (!c || c[0] < 40 || c[0] > R.length - 60 || fords.some(f => Math.abs(f[0] - c[0]) < 40) || bridges.some(b => Math.abs(b.i - c[0]) < 50)) continue; fords.push(c); brooks.push(p.slice(Math.max(0, c[1] - 25), c[1] + 25)); }
console.log('streams to ride through', fords.map(f => (f[0] * 8 / 1000).toFixed(1)).join(', '));

// ---- masks ----
const mask = list => { // even-odd fill of all outlines together, so holes in a wood stay open
  const b = Buffer.alloc(Math.ceil(T.w * T.h / 8)); let n = 0;
  for (const rings of list) { const S = []; for (const g of rings) for (let i = 1; i < g.length; i++) S.push([(X(g[i - 1].lon) - T.x0) / T.step, (Z(g[i - 1].lat) - T.z0) / T.step, (X(g[i].lon) - T.x0) / T.step, (Z(g[i].lat) - T.z0) / T.step]);
    for (let j = 0; j < T.h; j++) { const c = S.filter(s => (s[1] > j) !== (s[3] > j)).map(s => s[0] + (j - s[1]) / (s[3] - s[1]) * (s[2] - s[0])).sort((a, b) => a - b); for (let q = 0; q + 1 < c.length; q += 2) for (let i = Math.max(0, Math.ceil(c[q])); i <= Math.min(T.w - 1, c[q + 1]); i++) { const k = j * T.w + i; if (!((b[k >> 3] >> (k & 7)) & 1)) n++; b[k >> 3] |= 1 << (k & 7); } } }
  b.n = n; return b;
};
const rings = f => E.filter(e => f(e.tags || {})).map(e => e.type === 'relation' ? e.members.filter(m => m.geometry).map(m => m.geometry) : e.geometry ? [e.geometry] : []);
const wood = mask(rings(t => t.natural === 'wood' || t.landuse === 'forest')), farm = mask(rings(t => t.landuse === 'farmland')), ice = mask(rings(t => t.natural === 'glacier'));
{ // the map shows only part of the pine forest between Chame and Pisang: fill it in up to the tree line, leaving steep rock, fields and clearings open
  for (let j = 1; j < T.h - 1; j++) for (let i = 1; i < T.w - 1; i++) {
    const k = j * T.w + i, x = T.x0 + i * T.step, z = T.z0 + j * T.step, y = hg[k], s = Math.hypot(hg[k + 1] - hg[k - 1], hg[k + T.w] - hg[k - T.w]) / 80, n = Math.sin(x / 310 + Math.sin(z / 270) * 1.7) * .6 + Math.sin(z / 190 - x / 420) * .5 + Math.sin(x / 97 + z / 71) * .25;
    if (n < -.45 + 2.2 * sstep(OX + 3500, OX - 1500, x) || y > 3850 + n * 120 || s > 1.05 + n * .2 || (farm[k >> 3] >> (k & 7)) & 1 || (wood[k >> 3] >> (k & 7)) & 1) continue; wood[k >> 3] |= 1 << (k & 7); wood.n++;
  }
}
console.log('of the land: wood', (wood.n / hg.length * 100).toFixed(0) + '%, fields', (farm.n / hg.length * 100).toFixed(1) + '%, ice', (ice.n / hg.length * 100).toFixed(0) + '%');

// ---- houses ----
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const WIDTH = 5, houses = []; let onRoad = 0, chortens = 0;
for (const e of E) {
  if (!e.tags?.building || !e.geometry) continue;
  let p = e.geometry.slice(0, -1).map(xz); p = p.filter((q, i) => segD(...q, p[(i + p.length - 1) % p.length], p[(i + 1) % p.length]) > .35); if (p.length < 3) continue;
  let A = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; A += q[0] * r[1] - r[0] * q[1]; }); const area = Math.abs(A) / 2; if (area < 12 || area > 900) continue; if (A < 0) p.reverse();
  const c = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; let d = 1e9; for (let i = 1; i < R.length; i++) if (Math.abs(R[i][0] - c[0]) < 700 && Math.abs(R[i][1] - c[1]) < 700) { d = Math.min(d, segD(...c, R[i - 1], R[i])); if (d < 30) for (const q of [...p, ...p.map((q, k) => [(q[0] + p[(k + 1) % p.length][0]) / 2, (q[1] + p[(k + 1) % p.length][1]) / 2])]) if (segD(...q, R[i - 1], R[i]) < WIDTH / 2 + 1.3) d = -1; if (d < 0) break; }
  if (d < 0) { onRoad++; continue; } if (d > 650) continue;
  const holy = /temple|stupa|pagoda|shrine|monastery|chorten|gompa/.test(e.tags.building) && area < 120; if (holy) chortens++;
  const lv = clamp(Math.round(+e.tags['building:levels']) || (area < 40 ? 1 : area * 7 % 1 < .55 ? 2 : 3), 1, 3), flat = H(...c) > 3130 && !holy; // from Pisang up the houses have flat earth roofs
  houses.push([holy ? 2 : 0, lv + (flat ? 10 : 0), p]);
}
console.log('houses', houses.length, 'on the road, left out', onRoad, 'chortens', chortens);

// ---- names and far mountains ----
const names = E.filter(e => e.tags?.place && e.lat).map(e => [({ Humde: 'Humde', Mungii: 'Mungji', 'Lower pisang': 'Lower Pisang' })[e.tags['name:en'] || e.tags.name] || e.tags['name:en'] || e.tags.name, dm(X(e.lon)) / 10, dm(Z(e.lat)) / 10]).filter(n => n[0]);
const along = n => { const q = names.find(p => p[0] === n); let b = 0, d = 1e9; R.forEach((p, i) => { const e = dist(p, [q[1], q[2]]); if (e < d) { d = e; b = i; } }); return b / (R.length - 1); };
const F = { x0: OX - 66000, z0: -60000, step: 600, w: 211, h: 201, cx: OX, cz: 0, real: true }, fh = new Int16Array(F.w * F.h);
for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) { // inside the detailed land the far mesh is sunk out of sight
  const x = F.x0 + i * F.step, z = F.z0 + j * F.step, e = Math.min(x - T.x0, T.x0 + (T.w - 1) * T.step - x, z - T.z0, T.z0 + (T.h - 1) * T.step - z); fh[j * F.w + i] = farAt(LON(x), LAT(z)) - 1500 * sstep(200, 1900, e); }
for (const [n, la, lo] of [['Annapurna II', 28.5350, 84.1220], ['Annapurna IV', 28.5369, 84.0836], ['Annapurna III', 28.5854, 83.9891], ['Pisang Peak', 28.6487, 84.1881]]) { let m = 0; for (let a = -10; a <= 10; a++) for (let b = -10; b <= 10; b++) m = Math.max(m, H(X(lo) + a * 40, Z(la) + b * 40)); console.log(n, m | 0, 'm'); }

const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const delta = p => { let a = 0, b = 0; return p.flatMap(q => { const x = dm(q[0]), z = dm(q[1]), o = [x - a, z - b]; a = x; b = z; return o; }); };
const f4 = v => Math.round(v * 1e4) / 1e4, dir = i => { const a = R[Math.max(0, i - 2)], b = R[Math.min(R.length - 1, i + 2)], l = dist(a, b); return { x: dm(R[i][0]) / 10, z: dm(R[i][1]) / 10, dx: f4((b[0] - a[0]) / l), dz: f4((b[1] - a[1]) / l) }; };
const pct = n => Math.round(along(n) * 100), at = Object.fromEntries(['Chame', 'Bhratang', 'Lower Pisang', 'Humde', 'Braka', 'Manang'].map(n => [n, along(n)])), out = {
  trail: {
    real: true, width: WIDTH, speed: 9, seed: 21, air: .36,
    pal: { ground: [.225, .225, .125], vary: .045, steep: [.2, .2, .15], verge: [.36, .32, .25], edge: 0x8d8270, road: 0xd6cab6, dust: 0xb3a48c, trees: .05, dry: { from: OX + 1500, to: OX - 4500, ground: [.375, .293, .185], steep: [.365, .283, .205] } },
    bumps: fords.map(f => [f4(f[0] / (R.length - 1)), 'ford']), fords: fords.map(f => ({ ...dir(f[0]), f: f4(f[0] / (R.length - 1)) })), bridges: bridges.map(b => ({ ...dir(b.i), r: 17 })),
    marks: [['Chame', 0], ['Pisang', pct('Lower Pisang')], ['Humde', pct('Humde')], ['Manang', 100]],
    boards: [['Chame', 'चामे', .003], ['Bhratang', 'भ्राताङ', at.Bhratang - .008], ['Lower Pisang', 'तल्लो पिसाङ', at['Lower Pisang'] - .012], ['Humde', 'हुम्दे', at.Humde - .012], ['Braka', 'ब्राका', at.Braka - .012], ['Manang', 'मनाङ', .985]],
  },
  terrain: { ...T, unit: 4, data: b64(Int16Array.from(hg, v => Math.round(v * 4))), forest: wood.toString('base64'), farm: farm.toString('base64'), ice: ice.toString('base64') },
  far: { ...F, data: b64(fh) },
  route: { step: 8, xz: delta(R), h: hs.map(dm), w: R.map(() => WIDTH * 10) }, roads: [],
  rivers: [...rivers.map(r => delta(r.p)), ...brooks.map(delta)], levels: rivers.map(r => r.l.map(dm)), buildings: houses.map(h => [h[0], h[1], ...delta(h[2])]), places: names,
};
const s = JSON.stringify(out); fs.writeFileSync(new URL('../game/manang.json', import.meta.url), s); console.log('manang.json', (s.length / 1024).toFixed(0), 'KB');
