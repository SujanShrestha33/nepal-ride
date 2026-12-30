// Stepped fields. Each triangle of the ground is cut along its height lines; every slice becomes a level field held up
// by a bank of earth, grass and dry stone with a grassy lip. The field always lies on or above the old slope, so nothing has to be removed.
export const STEP = 1.3;
const TILE = 8, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// Free distance to roads, streets, houses and streams, in metres, as far as it matters here
function room(w, x, z) {
  let d = 14; const n = w.near(x, z); if (n) d = Math.min(d, n.d - n.w / 2 - (w.trail ? 9 : 13)); if (d <= 0) return d;
  const seg = (a, b, pad) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - pad); };
  const ci = Math.floor(x / 32), cj = Math.floor(z / 32); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [r, i] of w.sg.get(w.gk(ci + a, cj + b)) || []) seg(r.p[i - 1], r.p[i], r.w / 2 + 6);
  if (d <= 0) return d; const wi = Math.floor(x / 8), wj = Math.floor(z / 8); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const [p, q] of w.wg.get(w.gk(wi + a, wj + b)) || []) seg(p, q, 8);
  if (d <= 0) return d; for (const u of [-90, 0, 90]) for (const v of [-90, 0, 90]) for (const [a, b] of w.rivers.get(w.ck(x + u, z + v)) || []) seg(a, b, 18);
  return w.insideBuilding(x, z) ? -1 : d;
}
const o = [0, 0, 0];
// How far inside the fields a corner of the ground lies: above 0 = terraced
function mask(w, i, j) {
  const c = w.tm ||= new Map(), k = w.gk(i, j); let m = c.get(k); if (m !== undefined) return m; if (c.size > 80000) c.clear();
  const x = i * TILE, z = j * TILE; m = Math.sin(x * .0083 + Math.sin(z * .0061) * 2.3) + Math.sin(z * .0117 - x * .004) * .7 + .3; // the same patches as the painted lines far away
  if (w.farm) m = w.bit(w.farm, x, z) ? Math.abs(m) + .3 : -1; // on a real map only where the survey shows fields
  if (w.trail?.pal.arid) m = -1; else if (m > 0) {
    const y = w.vert(i, j), s = Math.hypot(w.vert(i - 1, j) - w.vert(i + 1, j), w.vert(i, j - 1) - w.vert(i, j + 1)) / (2 * TILE), farm = w.trail ? (w.isForest(x, z) ? 0 : sstep(.05, .14, s)) : w.paint(x, z, y, s, o);
    m = Math.min(m, (farm - .35) * 1.5, (.56 - s) * 4); if (m > 0) m = Math.min(m, room(w, x, z) / 10);
  }
  c.set(k, m); return m;
}
// Height of the field at a place, or null where there is none
export function tier(w, x, z) {
  const u = x / TILE, v = z / TILE, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = mask(w, i + 1, j), r = mask(w, i, j + 1); let m;
  if (a + b < 1) { const p = mask(w, i, j); m = p + (q - p) * a + (r - p) * b; } else { const s = mask(w, i + 1, j + 1); m = s + (r - s) * (1 - a) + (q - s) * (1 - b); }
  return m > 0 ? Math.ceil(w.meshAt(x, z) / STEP - 1e-5) * STEP : null;
}
// A field wall within reach of a circle, in the form World.walls returns
export function riser(w, x, z, r) {
  const y = tier(w, x, z) ?? w.meshAt(x, z), hit = (dx, dz, t) => { const h = tier(w, x + dx * t, z + dz * t); return h !== null && h - y > .3 + .55 * t; };
  let nx = 0, nz = 0; for (let k = 0; k < 8; k++) { const a = k * .7854, dx = Math.sin(a), dz = Math.cos(a); if (hit(dx, dz, r)) { nx -= dx; nz -= dz; } }
  const l = Math.hypot(nx, nz); if (l < .1) return null; nx /= l; nz /= l; let a = 0, b = r; for (let k = 0; k < 5; k++) { const t = (a + b) / 2; if (hit(-nx, -nz, t)) b = t; else a = t; }
  return { nx, nz, depth: r - a };
}

// Keep the part of a polygon where f >= 0. Points are [x, height, z, mask].
function clip(P, f) {
  const R = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) R.push(a); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); R.push(a.map((q, k) => q + (b[k] - q) * t)); } } return R;
}
export function* terraces(w, c, CH, land) {
  const N = CH / TILE, ox = c.i * CH, oz = c.j * CH, I = c.i * N, J = c.j * N;
  const pt = (i, j) => [i * TILE, w.vert(I + i, J + j), j * TILE, mask(w, I + i, J + j)];
  const wall = (a, b, y0a, y0b, y1, nx, nz) => { // facing (nx, nz)
    if ((b[2] - a[2]) * nx - (b[0] - a[0]) * nz > 0) { [a, b] = [b, a]; [y0a, y0b] = [y0b, y0a]; }
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < .02) return; const k = land.n.length;
    land.quad([a[0], y0a, a[2]], [b[0], y0b, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]]); for (let i = k; i < land.n.length; i += 3) { land.n[i] = nx * .87; land.n[i + 1] = .5; land.n[i + 2] = nz * .87; } // lit like the leaning bank it stands for
  };
  for (let j = 0; j < N; j++) {
    yield; const h0 = []; for (let i = 0; i <= N; i++) h0.push(mask(w, I + i, J + j), mask(w, I + i, J + j + 1));
    for (let i = 0; i < N; i++) {
      if (Math.max(h0[i * 2], h0[i * 2 + 1], h0[i * 2 + 2], h0[i * 2 + 3]) <= 0) continue; const A = pt(i, j), B = pt(i, j + 1), C = pt(i + 1, j), D = pt(i + 1, j + 1);
      for (const T of [[A, B, C], [C, B, D]]) {
        const F = clip(T, p => p[3]); if (F.length < 3) continue;
        const [p, q, r] = T, det = (q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2]), grad = k => { const a = q[k] - p[k], b = r[k] - p[k], gx = (a * (r[2] - p[2]) - b * (q[2] - p[2])) / det, gz = (b * (q[0] - p[0]) - a * (r[0] - p[0])) / det, l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; }, up = grad(1), inn = grad(3);
        const lo = Math.min(...F.map(p => p[1])), hi = Math.max(...F.map(p => p[1]));
        for (let k = Math.floor(lo / STEP); k * STEP < hi; k++) {
          const y0 = k * STEP, y1 = y0 + STEP, S = clip(clip(F, p => p[1] - y0), p => y1 - p[1]); if (S.length < 3) continue;
          for (let n = 1; n + 1 < S.length; n += 2) { const f = S[Math.min(n + 2, S.length - 1)]; const Q = [S[0], S[n], S[n + 1], f].map(p => [p[0], y1, p[2]]); if (f === S[n + 1]) land.tri(Q[0], Q[1], Q[2], 0xffffff); else land.quad(...Q); }
          for (let n = 0; n < S.length; n++) {
            const a = S[n], b = S[(n + 1) % S.length];
            if (Math.abs(a[1] - y0) < 1e-6 && Math.abs(b[1] - y0) < 1e-6) { // front wall with its lip
              const e = .1; wall(a, b, y0 - .1, y0 - .1, y1 + e, -up[0], -up[1]); const [g, h] = (b[2] - a[2]) * -up[0] - (b[0] - a[0]) * -up[1] > 0 ? [b, a] : [a, b];
              land.quad([g[0], y1 + e, g[2]], [h[0], y1 + e, h[2]], [h[0] + up[0] * .55, y1 - .02, h[2] + up[1] * .55], [g[0] + up[0] * .55, y1 - .02, g[2] + up[1] * .55]);
            } else if (a[3] < 1e-6 && b[3] < 1e-6) wall(a, b, a[1] - .25, b[1] - .25, y1, -inn[0], -inn[1]); // where the fields end
          }
        }
      }
    }
  }
}
