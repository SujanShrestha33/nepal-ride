// Terrain, roads, buildings, trees and roadside objects, streamed in 256 m chunks around the rider.
import * as THREE from 'three';
import { Geo, rng } from './geo.js';
import { makeTextures, boardTex, HOLES } from './textures.js'; import { SHOPS } from './shops.js';
import { furnish } from './things.js';
import { house, chorten, flags } from './village.js';
import { trunk, tallPine, tuft, boulder, stoneCol, crags, post } from './wild.js';
import { wetted, flat, soil, stone, stream, distant, wall, solid, leafAtlas, leafMat, paddy, wind, ATLAS } from './photo.js'; import { cloth, seamMat } from './light.js'; import { lampPool, shopSpill, Shine } from './city.js';
import { terraces, tier, riser, STEP } from './terrace.js';

const CH = 256, CELLS = 32, TILE = CH / CELLS, key = (i, j) => (i + 512) * 2048 + j + 512;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const undelta = (a, from = 0) => { const o = []; let x = 0, z = 0; for (let i = from; i < a.length; i += 2) o.push([(x += a[i]) / 10, (z += a[i + 1]) / 10]); return o; };
const push = (m, k, v) => { const a = m.get(k); a ? a.push(v) : m.set(k, [v]); };
const lift = .1; // roads sit this far above the terrain mesh

const KERB = .15; // height of the footpath above the road
const HUMP = 1.25; // half the length of a speed bump
export class World {
  // later: lay out the map now, and call dress() once the photographs are here
  constructor(data, scene, later) {
    this.scene = scene; this.trail = data.trail || null; this.chunks = new Map(); this.queue = [];
    const t = data.terrain; this.t = t; this.hg = t.hg || Float32Array.from(new Int16Array(bytes(t.data).buffer), t.unit ? v => v * 10 / t.unit : undefined); this.farm = t.farm && bytes(t.farm); this.ice = t.ice && bytes(t.ice); this.forest = t.hg ? t.forest : bytes(t.forest);
    this.far = data.far; this.places = data.places;

    // Main route: upsample 8 m points to 4 m with a spline
    const P = undelta(data.route.xz), n = P.length, h = data.route.h, w = data.route.w, R = this.route = [];
    const cr = (a, b, c, d) => (-a + 9 * b + 9 * c - d) / 16;
    for (let i = 0; i < n; i++) {
      R.push({ x: P[i][0], z: P[i][1], h: h[i] / 10, w: w[i] / 10 });
      if (i < n - 1) { const a = Math.max(0, i - 1), d = Math.min(n - 1, i + 2); R.push({ x: cr(P[a][0], P[i][0], P[i + 1][0], P[d][0]), z: cr(P[a][1], P[i][1], P[i + 1][1], P[d][1]), h: cr(h[a], h[i], h[i + 1], h[d]) / 10, w: (w[i] + w[i + 1]) / 20 }); }
    }
    let s = 0;
    R.forEach((p, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.dx = (b.x - a.x) / l; p.dz = (b.z - a.z) / l; if (i) s += Math.hypot(p.x - a.x, p.z - a.z); p.s = s; });
    this.length = s;
    this.rg = new Map();
    for (let i = 1; i < R.length; i++) this.cells(R[i - 1].x, R[i - 1].z, R[i].x, R[i].z, 64, k => push(this.rg, k, i));
    if (this.trail) this.shapeTrail(); else this.addHills(data.rivers.map(r => undelta(r)));
    for (const p of R) p.g ??= p.h; // g: the level the ground keeps to beside the road

    // Buildings
    this.bld = data.buildings.map(b => ({ t: b[0], lv: this.trail ? b[1] % 10 : b[1], flat: !!this.trail && b[1] >= 10, p: undelta(b, 2) }));
    this.wg = new Map(); this.bc = new Map(); this.dens = new Map(); this.temples = [];
    this.bld.forEach((b, i) => {
      b.i = i; push(this.bc, this.ck(...b.p[0]), b);
      const k = key(Math.floor(b.p[0][0] / 64), Math.floor(b.p[0][1] / 64)); this.dens.set(k, (this.dens.get(k) || 0) + 1);
      b.p.forEach((a, j) => { const c = b.p[(j + 1) % b.p.length]; this.cells(a[0], a[1], c[0], c[1], 8, q => push(this.wg, q, [a, c, b])); });
      if (b.t) this.temples.push(b.p[0]);
    });
    this.rivers = new Map();
    data.rivers.forEach((r, k) => { const p = undelta(r), l = data.levels?.[k]; let s = 0; for (let i = 1; i < p.length; i++) { const v = s; s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); push(this.rivers, this.ck(...p[i]), [p[i - 1], p[i], p[Math.min(p.length - 1, i + 1)], l && [l[i - 1] / 10, l[i] / 10], v, s]); } });
    if (data.levels) { // a real river cuts its bed into the land and is crossed on bridges
      this.bed = new Map(); data.levels.forEach((l, k) => { if (!l) return; const p = undelta(data.rivers[k]); for (let i = 1; i < p.length; i++) { const e = [p[i - 1], p[i], l[i - 1] / 10, l[i] / 10]; this.cells(p[i - 1][0] - 44, p[i - 1][1] - 44, p[i - 1][0] + 44, p[i - 1][1] + 44, 32, q => push(this.bed, q, e)); } });
      for (const b of this.trail.bridges) for (const s of [-1, 1]) { const o = s * (this.trail.width / 2 + .3), P = (u, w) => [b.x + b.dx * u + b.dz * w, b.z + b.dz * u - b.dx * w], a = P(-b.r - 2, o), c = P(b.r + 2, o); this.cells(...a, ...c, 8, q => { push(this.wg, q, [a, c, b]); push(this.wg, q, [c, a, b]); }); }
    }
    this.rc = new Map();
    for (let i = 0; i < R.length - 1; i += 16) push(this.rc, this.ck(R[i].x, R[i].z), i);

    // Side roads
    this.roads = data.roads.map(r => ({ c: r[0], w: r[1] / 10, p: undelta(r, 2) }));
    this.jl = []; this.jc = new Map(); this.jg = new Map(); this.bends = new Map(); if (!this.trail) { this.joinRoads(); this.findJunctions(); this.easeSteep(); }
    this.sg = new Map(); this.pieces = new Map();
    this.roads.forEach((r, ri) => {
      for (let i = 1; i < r.p.length; i++) this.cells(...r.p[i - 1], ...r.p[i], 32, k => push(this.sg, k, [r, i]));
      for (let i = 0; i < r.p.length - 1; i += 10) push(this.pieces, this.ck(...r.p[i]), [r, i, Math.min(r.p.length - 1, i + 10)]);
    });

    if (this.trail) this.levelTrail(); this.zebras = []; if (!this.trail) { this.addZebras(); this.addWalks(); } this.addPatches();
    if (!this.trail) this.layRoads();
    if (!later) this.dress(data.tex);
  }
  dress(tex) { this.tex = tex || makeTextures(); this.materials(); this.protos(); }

  // ---- one surface per spot ----
  // Roads are strips that each hug the ground in their own way, so two that overlap would poke through one another.
  // Every strip has a rank, and is cut away where a strip of a better rank lies: main road, junction mouths, joints, then streets by width.
  layRoads() {
    this.qg = new Map(); const R = this.route, put = (rank, a, b, c, d) => { for (const t of [[a, b, c], [a, c, d]]) { const A = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]); if (Math.abs(A) < .02) continue; const p = A > 0 ? t : [t[0], t[2], t[1]], xs = p.map(q => q[0]), zs = p.map(q => q[1]), q = { rank, p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; for (let i = Math.floor(q.x0 / 16); i <= Math.floor(q.x1 / 16); i++) for (let j = Math.floor(q.z0 / 16); j <= Math.floor(q.z1 / 16); j++) push(this.qg, this.gk(i, j), q); } };
    const strip = (rank, i, f) => { const a = R[i], b = R[i + 1], e = (p, o) => [p.x + p.dz * o, p.z - p.dx * o]; put(rank, e(a, -f(a)), e(b, -f(b)), e(b, f(b)), e(a, f(a))); };
    for (let i = 0; i < R.length - 1; i++) { strip(0, i, p => p.w / 2 - .06); strip(1, i, p => p.w * .4 - .1); } // a mouth may reach over the edge line of the main road, but not further
    [...this.jl].sort((a, b) => !!b.main - !!a.main || a.stone - b.stone || b.hb - a.hb).forEach((J, n) => { J.rank = 10 + n; const P = this.mouthPlan(J), S = P.qs.map(q => [-1, 0, 1].map(o => P.at(q, o, .04))); for (let i = 1; i < S.length; i++) for (const k of [0, 1]) put(J.rank, S[i - 1][k], S[i][k], S[i][k + 1], S[i - 1][k + 1]); });
    let n = 5000; for (const L of this.bends.values()) for (const b of L) { b.rank = n++; const e = i => [b[0] + Math.sin(i / 14 * 6.2832) * (b[2] - .04), b[1] + Math.cos(i / 14 * 6.2832) * (b[2] - .04)]; for (let i = 0; i < 14; i += 2) put(b.rank, [b[0], b[1]], e(i), e(i + 1), e(i + 2)); }
    [...this.roads].sort((a, b) => Math.round(b.w / .6) - Math.round(a.w / .6) || a.id - b.id).forEach((r, k) => {
      r.rank = 10000 + k; const e = (i, f) => { const p = r.p[i], a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (r.w / 2 - .06) * f; return [p[0] + (b[1] - a[1]) / l * w, p[1] - (b[0] - a[0]) / l * w]; };
      for (let i = 0; i < r.p.length - 1; i++) put(r.rank, e(i, -1), e(i + 1, -1), e(i + 1, 1), e(i, 1));
    });
  }
  // The outline of a junction mouth: rows q metres out from the middle of the bigger road, o from -1 to 1 across
  mouthPlan(J) {
    const B = J.hb * 2, q0 = J.hb - (J.main ? B * .095 + .1 : J.stone ? .3 : J.c === 2 ? J.hb : B * .19), Rm = J.end - J.hb - .3;
    return { qs: [q0, (q0 + J.hb) / 2, J.hb, ...[.05, .13, .26, .45, .7, 1].map(t => J.hb + Rm * t), J.end], at: (q, o, less = 0) => { const c = J.at(q), k = J.skew ? 1 : sstep(J.hb, J.end, q); let lx = J.tx * (1 - k) + c[3] * k, lz = J.tz * (1 - k) - c[2] * k; const l = Math.hypot(lx, lz); lx /= l; lz /= l; const w = J.ha / Math.max(.42, lx * c[3] - lz * c[2]) + J.fill(q, o) - less; return [c[0] + lx * w * o, c[1] + lz * w * o]; } };
  }
  // Add a quad to `geo` without the parts that lie under something of a better rank. a-d are in block coordinates.
  lay(geo, ox, oz, rank, a, b, c, d, col, uv, from = 0) {
    const x0 = Math.min(a[0], b[0], c[0], d[0]) + ox, x1 = Math.max(a[0], b[0], c[0], d[0]) + ox, z0 = Math.min(a[2], b[2], c[2], d[2]) + oz, z1 = Math.max(a[2], b[2], c[2], d[2]) + oz, over = new Set();
    if (this.qg) for (let i = Math.floor(x0 / 16); i <= Math.floor(x1 / 16); i++) for (let j = Math.floor(z0 / 16); j <= Math.floor(z1 / 16); j++) for (const q of this.qg.get(this.gk(i, j)) || []) if (q.rank < rank && q.rank >= from && (q.rank !== 1 || rank < 5000) && (q.rank !== 0 || rank >= 5000) && q.x0 < x1 && q.x1 > x0 && q.z0 < z1 && q.z1 > z0) over.add(q);
    const turn = (p, q, r) => (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]); if (!over.size && turn(a, b, c) < -.01 && turn(a, c, d) < -.01) return geo.quad(a, b, c, d, col, uv); uv ||= [0, 0, 0, 0, 0, 0, 0, 0];
    const V = [a, b, c, d].map((p, i) => [p[0] + ox, p[2] + oz, p[1], uv[i * 2], uv[i * 2 + 1]]), mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, p[3] + (q[3] - p[3]) * t, p[4] + (q[4] - p[4]) * t]; let P = [[V[0], V[1], V[2]], [V[0], V[2], V[3]]];
    const clear = (poly, q) => { for (let e = 0; e < 3; e++) { const [ax, az] = q[e], [bx, bz] = q[(e + 1) % 3]; let k = 0; while (k < poly.length && (bx - ax) * (poly[k][1] - az) - (bz - az) * (poly[k][0] - ax) < -.001) k++; if (k === poly.length) return true; } return false; }; // clearly on the outer side of one edge: nothing to cut
    for (const q of over) { const N = []; for (const poly of P) {
      if (clear(poly, q.p)) { N.push(poly); continue; }
      let rest = poly; const out = [];
      for (let e = 0; e < 3 && rest.length > 2; e++) { const [ax, az] = q.p[e], [bx, bz] = q.p[(e + 1) % 3], s = rest.map(v => (bx - ax) * (v[1] - az) - (bz - az) * (v[0] - ax)), I = [], O = []; rest.forEach((v, i) => { const k = (i + 1) % rest.length, w = rest[k]; (s[i] >= 0 ? I : O).push(v); if ((s[i] >= 0) !== (s[k] >= 0)) { const m = mix(v, w, s[i] / (s[i] - s[k])); I.push(m); O.push(m); } }); if (O.length > 2) out.push(O); rest = I; }
      if (rest.length > 2) N.push(...out); else N.push(poly);
    } P = N; if (!P.length) return; }
    const v = q => [q[0] - ox, q[2], q[1] - oz]; // tight bends fold a strip over: keep every piece facing up
    for (const p of P) for (let i = 1; i < p.length - 1; i++) { let q = [p[0], p[i], p[i + 1]]; const t = turn(...q.map(v)); if (Math.abs(t) < .003) continue; if (t > 0) q = [q[0], q[2], q[1]]; q.push(q[2]); geo.quad(...q.map(v), col, q.flatMap(z => [z[3], z[4]])); geo.i.length -= 3; }
  }
  // The survey grid is smoothed so hard that the real ups and downs of the streets are lost. Put rolling hills back
  // into the land itself, dipping at the rivers, and carry the road over them. x < -9500 is the highway side.
  addHills(rivers) {
    const { x0, z0, step, w, h } = this.t, R = this.route, before = R.map(p => this.base(p.x, p.z)), dist = new Float32Array(w * h).fill(999);
    for (const r of rivers) for (const [x, z] of r) { const i = Math.round((x - x0) / step), j = Math.round((z - z0) / step); for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < w && q < h) { const k = q * w + p, d = Math.hypot(x0 + p * step - x, z0 + q * step - z); if (d < dist[k]) dist[k] = d; } } }
    const wave = (x, z, l, f) => { const k = 6.2832 / l, bend = Math.sin((x - z) * k * .23 + f) * 1.3; return Math.sin(x * k + bend + f) * .62 + Math.sin(x * k * .45 - z * k * .9 + bend + f * 2) * .55; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, x = x0 + i * step, z = z0 + j * step, city = sstep(-10500, -8500, x), roll = wave(x, z, 440, 1.1) * (7.5 - city * 3) + wave(x, z, 215, 4) * (2 - city * .5);
      const v = sstep(30, 150, dist[k]); this.hg[k] += 10 * (roll * v - 3 * (1 - v));
    }
    R.forEach((p, i) => { const u = p.s / 690 * 6.2832, on = 1 - sstep(-10500, -9000, p.x); p.h += this.base(p.x, p.z) - before[i] + on * (Math.sin(u + Math.sin(u * .37) * 1.4) * 9.5 - 1); }); // short climbs that break up the long descent
    const cap = p => .135 - .035 * sstep(-10500, -8500, p.x); // steepest grade: 13.5% in the hills, 10% in the city
    // Where two levels of the road run side by side, share out the height between them so a real bank fits in the gap
    const pairs = []; for (let i = 0; i < R.length; i += 3) { const p = R[i], seen = new Set(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of this.rg.get(this.gk(Math.floor(p.x / 64) + a, Math.floor(p.z / 64) + b)) || []) if (k - i > 24 && !seen.has(k)) { seen.add(k); const d = Math.hypot(R[k].x - p.x, R[k].z - p.z); if (d < 48) pairs.push([i, k, 1 + Math.max(0, d - p.w / 2 - R[k].w / 2 - 6) * .62]); } }
    const steep = () => { for (let i = 1; i < R.length; i++) { const d = cap(R[i]) * (R[i].s - R[i - 1].s); R[i].h = clamp(R[i].h, R[i - 1].h - d, R[i - 1].h + d); } for (let i = R.length - 2; i >= 0; i--) { const d = cap(R[i]) * (R[i + 1].s - R[i].s); R[i].h = clamp(R[i].h, R[i + 1].h - d, R[i + 1].h + d); } };
    for (let it = 0; it < 14; it++) {
      let worst = null, over = .5; for (const q of pairs) { const e = Math.abs(R[q[0]].h - R[q[1]].h) - q[2]; if (e > over) { over = e; worst = q; } }
      if (worst) { const [a, b] = worst, up = R[a].h > R[b].h ? a : b, lo = up === a ? b : a, g = (i, c) => Math.exp(-(((R[i].s - R[c].s) / 200) ** 2)), amp = over * .5 / Math.max(.25, 1 - g(up, lo)); R.forEach((p, i) => { p.h += amp * (g(i, lo) - g(i, up)); }); }
      steep();
    }
    for (let it = 0; it < 3; it++) { const q = R.map(p => p.h), m = R.length - 1; R.forEach((p, i) => { let t = 0; for (let k = -3; k <= 3; k++) t += q[clamp(i + k, 0, m)]; p.h = t / 7; }); } // round the crests and dips
  }
  // Whoops, jumps and fords, on 4 m points. The land beside the track follows the track's own slope, so the track lies level with it;
  // only jumps and whoops stand up as earth mounds. levelTrail() then takes the land down wherever it would still show through.
  shapeTrail() {
    const R = this.route, m = R.length - 1, cap = .14, at = f => Math.round(f * m), last = R.map(p => p.h); R.forEach((p, i) => { let t = 0; for (let k = -4; k <= 4; k++) t += last[clamp(i + k, 0, m)]; p.h = t / 9; });
    for (let i = 1; i <= m; i++) { const d = cap * (R[i].s - R[i - 1].s); R[i].h = clamp(R[i].h, R[i - 1].h - d, R[i - 1].h + d); }
    const add = (i, L) => L.forEach((v, k) => { const p = R[clamp(i + k, 0, m)]; p.h += v; p.b = (p.b || 0) + Math.max(0, v); p.lip = true; });
    for (const [f, type] of this.trail.bumps) { const F = type === 'ford' && this.trail.fords.find(q => Math.abs(q.f - f) < 1e-6), i = F ? this.nearestIndex(F.x, F.z) : at(f); if (F) { const L = R[i].h; for (let k = -16; k <= 16; k++) { const p = R[i + k]; p.h += (L - p.h) * (1 - sstep(5, 16, Math.abs(k))); } } if (type === 'jump') add(i, [.25, .65, 1.1, 1.45, 1.4, .95, .45, .1]); else if (type === 'whoops') add(i, Array.from({ length: 25 }, (_, k) => .24 * (1 - Math.cos(k / 4 * 6.2832)))); else { add(i - 5, [-.1, -.3, -.6, -.85, -.95, -.95, -.95, -.85, -.6, -.3, -.1]); R[i].ford = true; } }
const low = R.map(p => p.h - (p.b || 0)); R.forEach((p, i) => { const a = Math.max(0, i - 2), b = Math.min(m, i + 2), t = (low[b] - low[a]) / (b - a); let g = low[i]; for (let k = a; k <= b; k++) g = Math.min(g, low[k] - t * (k - i)); p.g = g; });
  }
  levelTrail() {
    const R = this.route, m = R.length - 1; for (let it = 0; it < 12; it++) {
      const cut = new Float32Array(m + 1); let any = false; R.forEach((p, i) => { let e = 0; for (const o of [-.6, -.3, 0, .3, .6]) for (const t of [0, .5]) { const q = R[Math.min(m, i + 1)], w = p.w * o, x = p.x + (q.x - p.x) * t + p.dz * w, z = p.z + (q.z - p.z) * t - p.dx * w; e = Math.max(e, this.meshAt(x, z) - p.h - (q.h - p.h) * t - .04); } if (e > 0) { any = true; for (let k = -2; k <= 2; k++) { const j = clamp(i + k, 0, m); cut[j] = Math.max(cut[j], e + .01); } } });
      if (!any) break; R.forEach((p, i) => { p.g -= cut[i]; }); this.vc.clear();
    }
  }
  // Survey lines often stop short of the street they lead to. Carry every road end on to the middle of the next road, unless a building stands there.
  joinRoads() {
    const g = new Map(); for (const r of this.roads) for (let k = 1; k < r.p.length; k++) { const a = r.p[k - 1], b = r.p[k]; this.cells(...a, ...b, 32, c => push(g, c, [r, a, b])); }
    this.joined = 0; this.stuck = 0;
    for (const r of this.roads) for (const end of [0, 1]) {
      const p = r.p, E = end ? p[p.length - 1] : p[0], I = end ? p[Math.max(0, p.length - 3)] : p[Math.min(2, p.length - 1)], l = Math.hypot(E[0] - I[0], E[1] - I[1]) || 1, ux = (E[0] - I[0]) / l, uz = (E[1] - I[1]) / l; let best = null;
      const test = (x, z, hw) => { const D = Math.hypot(x - E[0], z - E[1]), gap = D - hw, f = D < .01 ? 1 : ((x - E[0]) * ux + (z - E[1]) * uz) / D; if (gap > 20 || (gap > 1.5 && f < .35)) return; const sc = Math.max(0, gap) + (1 - f) * 4; if (!best || sc < best.sc) best = { sc, x, z, D, gap, hw }; };
      const n = this.near(...E); if (n) { const a = this.route[n.i - 1], b = this.route[n.i]; test(a.x + (b.x - a.x) * n.t, a.z + (b.z - a.z) * n.t, n.w / 2); }
      const ci = Math.floor(E[0] / 32), cj = Math.floor(E[1] / 32);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [q, A, B] of g.get(this.gk(ci + a, cj + b)) || []) { if (q === r) continue; const dx = B[0] - A[0], dz = B[1] - A[1], t = clamp(((E[0] - A[0]) * dx + (E[1] - A[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); test(A[0] + dx * t, A[1] + dz * t, q.w / 2); }
      if (!best || best.D < .5) continue; let ok = true;
      for (let d = .8; d < best.gap && ok; d += .8) { const x = E[0] + (best.x - E[0]) * d / best.D, z = E[1] + (best.z - E[1]) * d / best.D; if (this.walls(x, z, .6) || this.insideBuilding(x, z)) ok = false; }
      if (!ok) { this.stuck++; continue; } if (best.gap > 0) this.joined++;
      const m = Math.ceil(best.D / 5); for (let k = 1; k <= m; k++) { const q = [E[0] + (best.x - E[0]) * k / m, E[1] + (best.z - E[1]) * k / m]; end ? p.push(q) : p.unshift(q); }
    }
  }
  // Every place where a road meets or crosses a bigger one. Each junction is a mouth: rows across the smaller road that widen into rounded corners.
  findJunctions() {
    const main = { main: true, w: 9, p: this.route.map(q => [q.x, q.z]), c: 0 }, g = new Map(), all = [main, ...this.roads]; all.forEach((r, id) => { r.id = id; });
    for (const r of this.roads) for (let k = 1; k < r.p.length; k++) this.cells(...r.p[k - 1], ...r.p[k], 32, c => push(g, c, [r, k]));
    for (let k = 1; k < main.p.length; k++) this.cells(...main.p[k - 1], ...main.p[k], 32, c => { if (g.has(c)) push(g, c, [main, k]); });
    const seen = new Map(), room = (r, k, x, z, dir) => { let d = 0, q = [x, z]; for (let i = dir > 0 ? k : k - 1; i >= 0 && i < r.p.length && d < 14; i += dir) { d += Math.hypot(r.p[i][0] - q[0], r.p[i][1] - q[1]); q = r.p[i]; } return d; };
    for (const L of g.values()) for (const [A, i] of L) for (const [B, k] of L) {
      if (A === B || A.main || !(B.main || B.w > A.w + .3 || (Math.abs(B.w - A.w) <= .3 && B.id < A.id))) continue;
      const a = A.p[i - 1], b = A.p[i], c = B.p[k - 1], d = B.p[k], ax = b[0] - a[0], az = b[1] - a[1], bx = d[0] - c[0], bz = d[1] - c[1], X = ax * bz - az * bx, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la < .01 || lb < .01 || Math.abs(X) < la * lb * .4) continue;
      const s = ((c[0] - a[0]) * bz - (c[1] - a[1]) * bx) / X, v = ((c[0] - a[0]) * az - (c[1] - a[1]) * ax) / X, ea = .9 / la, eb = .9 / lb; if (s < (i === 1 ? -ea : 0) || s > (i === A.p.length - 1 ? 1 + ea : 1) || v < (k === 1 ? -eb : 0) || v > (k === B.p.length - 1 ? 1 + eb : 1)) continue;
      const x = a[0] + ax * s, z = a[1] + az * s, id = A.id * 4096 + B.id, S = seen.get(id) || []; if (S.some(q => Math.hypot(q[0] - x, q[1] - z) < 5)) continue; S.push([x, z]); seen.set(id, S);
      const hb = (B.main ? this.route[k].w : B.w) / 2, more = [room(B, k, x, z, 1), room(B, k, x, z, -1)]; let any = false;
      for (const dir of [1, -1]) { const free = room(A, i, x, z, dir); if (free > hb + 1.2) { any = true; this.mouth(A, B, i, x, z, dir, bx / lb, bz / lb, hb, free, more); } }
      if (any && Math.min(...more) < 1.5) push(this.bends, this.ck(x, z), [x, z, Math.min(A.w, B.w) / 2, A.c === 2 || B.c === 2]);
    }
    // Two roads that only share an end point: fill the notch between their square ends
    for (const r of this.roads) for (const E of [r.p[0], r.p[r.p.length - 1]]) for (const [q, k] of g.get(this.gk(Math.floor(E[0] / 32), Math.floor(E[1] / 32))) || []) if (q.id < r.id && !q.main && (k === 1 || k === q.p.length - 1)) { const F = k === 1 ? q.p[0] : q.p[q.p.length - 1]; if (Math.hypot(F[0] - E[0], F[1] - E[1]) < 1.6) push(this.bends, this.ck(...E), [E[0], E[1], Math.min(r.w, q.w) / 2, r.c === 2 || q.c === 2]); }
  }
  mouth(A, B, i, x, z, dir, bx, bz, hb, free, more) {
    let tx = bx, tz = bz;
    // walk along the smaller road, away from the junction
    const pts = [[x, z]]; for (let k = dir > 0 ? i : i - 1; k >= 0 && k < A.p.length && pts.length < 9; k += dir) if (Math.hypot(A.p[k][0] - x, A.p[k][1] - z) > .3 || pts.length > 1) pts.push(A.p[k]); if (pts.length < 2) return;
    let nx = tz, nz = -tx; const f = pts[Math.min(2, pts.length - 1)]; if ((f[0] - x) * nx + (f[1] - z) * nz < 0) { nx = -nx; nz = -nz; } tx = nz; tz = -nx; // n points out along the mouth, t to its left
    // q metres out from the bigger road's middle, following the side road's own bends without ever jumping
    const lf = Math.hypot(f[0] - x, f[1] - z) || 1, sn = Math.max(.42, ((f[0] - x) * nx + (f[1] - z) * nz) / lf);
    const at = q => { let d = q / sn; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (d <= l || k === pts.length - 1) { const u = Math.min(d / l, 1 + .5 / l); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; } d -= l; } };
    const ha = A.w / 2, d0 = at(hb + .5), sin = Math.max(.42, Math.abs(d0[2] * nx + d0[3] * nz)), hw = ha / sin, big = B.main ? 4.5 : Math.min(3.2, 1 + ha * .7), rad = [1, -1].map(e => {
      const k = (tx * bx + tz * bz) * e > 0 ? 0 : 1; if (more[k] < hw + 1) return 0; // the bigger road ends here, so there is no corner on this side
      for (const r of [big, big * .6, big * .35]) { if (free < hb + r + .6) continue; const c = at(hb + r * .3), px = c[0] + tx * e * (hw + r * .3), pz = c[1] + tz * e * (hw + r * .3); if (!this.insideBuilding(px, pz) && !this.walls(px, pz, .2)) return r; } return 0;
    });
    const R = Math.max(...rad), J = { x, z, nx, nz, tx, tz, hb, hw, rad, end: hb + Math.max(R, .8) + .3, skew: sin < .75, cot: (d0[2] * tx + d0[3] * tz) / (d0[2] * nx + d0[3] * nz || 1), stone: B.c === 2, main: B.main, ha, c: A.c, at };
    J.fill = (q, e) => { const r = rad[e > 0 ? 0 : 1]; if (!r) return 0; const u = 1 - clamp((q - hb) / r, 0, 1); return r * (1 - Math.sqrt(1 - u * u)); };
    if (B.main) { const c = J.at(J.end), m = this.near(c[0], c[1]); if (m && m.d < m.w / 2 + .3) return; }
    this.jl.push(J); push(this.jc, this.ck(x, z), J); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) push(this.jg, this.gk(Math.floor(x / 16) + a, Math.floor(z / 16) + b), J);
  }
  // Side roads that climb a hillside far too steeply at a junction: spread the climb along the connected roads, and cut or fill the ground to match
  easeSteep(limit = .5, cap = .15) {
    const at = [], ground = (x, z) => this.paveY(x, z) - lift; this.cuts = [];
    for (const r of this.roads) for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3) continue;
      const J = (this.jg.get(this.gk(Math.floor(a[0] / 16), Math.floor(a[1] / 16))) || []).find(j => !j.main && Math.hypot(j.x - a[0], j.z - a[1]) < 25); if (J && Math.abs(ground(...b) - ground(...a)) > limit * l && !at.some(c => Math.hypot(c.x - J.x, c.z - J.z) < 90)) at.push(J);
    }
    // One height per road point. Points by the main road stay put; the rest move until no stretch is steeper than the cap.
    const P = [], E = [], link = (a, b) => E.push([a, b, Math.hypot(a.x - b.x, a.z - b.z) * cap]), away = (x, z) => Math.min(...at.map(J => Math.hypot(x - J.x, z - J.z)));
    if (at.length) for (const r of this.roads) { let last = null; for (const [x, z] of r.p) { const D = away(x, z); if (D > 200) { last = null; continue; } const n = this.near(x, z), h = ground(x, z), e = n ? n.d - n.w / 2 : 99, q = { x, z, h, h0: h, r, k: D > 190 || e < 12 ? 0 : 1, top: e < 27 ? Math.max(h, n.h - .3 + (e - 11.4) * 1.2) : 1e9 }; if (last && Math.hypot(x - last.x, z - last.z) > .3) { link(last, q); q.last = last; } P.push(q); last = q; } }
    for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) if (P[i].r !== P[j].r && Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z) < 5) link(P[i], P[j]);
    for (let t = 0, worst = 1; t < 3000 && worst > .03; t++) { worst = 0; for (const [p, q, m] of E) { const [a, b] = p.h < q.h ? [p, q] : [q, p], u = a.h < a.top ? a.k : 0, w = u + b.k, o = b.h - a.h - m; if (o > 0 && w) { worst = Math.max(worst, o); a.h = Math.min(a.top, a.h + o * u / w); b.h -= o * b.k / w; } } }
    this.cuts = P.filter(q => q.last).map(({ x, z, h, h0, r, last: l }) => [l.x, l.z, l.h - l.h0, x, z, h - h0, r.w / 2 + 11]);
    this.cg = new Map(); this.cuts.forEach(c => { const i = Math.floor(c[0] / 32), j = Math.floor(c[1] / 32); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) push(this.cg, this.gk(i + a, j + b), c); }); this.vc?.clear();
  }
  cutAt(x, z, n) {
    const L = this.cg?.get(this.gk(Math.floor(x / 32), Math.floor(z / 32))); if (!L) return 0; let s = 0, t = 0, k = 0;
    for (const [a, b, h0, a1, b1, h1, e] of L) { const dx = a1 - a, dz = b1 - b, u = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1), d2 = (x - a - dx * u) ** 2 + (z - b - dz * u) ** 2, g = 1 / ((d2 + 60) * (d2 + 60)); s += g; t += g * (h0 + (h1 - h0) * u); k = Math.max(k, 1 - sstep(e, e + 28, Math.sqrt(d2))); }
    return t / s * k * (n ? sstep(n.w / 2 + 2, n.w / 2 + 12, n.d) : 1);
  }
  // Is this point in the opening of a side road (with some room around it)?
  mouthAt(x, z, pad = 0) { for (const J of this.jg.get(this.gk(Math.floor(x / 16), Math.floor(z / 16))) || []) { const ex = x - J.x, ez = z - J.z, q = ex * J.nx + ez * J.nz; if (q < 0 || q > J.end + pad) continue; const o = ex * J.tx + ez * J.tz - q * J.cot; if (Math.abs(o) < J.hw + J.fill(q, o) + pad) return J; } return null; }
  // Raised footpaths beside the main road in town, open at every side road
  addWalks() {
    const R = this.route; this.walk = [new Uint8Array(R.length), new Uint8Array(R.length)];
    for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i]; if (a.w < 8 || b.w < 8 || a.x < -9000 || this.urban(a.x, a.z) + this.urban(a.x + a.dz * 20, a.z - a.dx * 20) + this.urban(a.x - a.dz * 20, a.z + a.dx * 20) < 4) continue;
      [1, -1].forEach((e, k) => { for (const [p, u] of [[a, 0], [a, .5], [b, 0]]) for (const o of [.2, 1.5]) { const x = p.x + p.dz * e * (p.w / 2 + o) + (b.x - a.x) * u, z = p.z - p.dx * e * (p.w / 2 + o) + (b.z - a.z) * u; if (this.mouthAt(x, z, .3) || this.insideBuilding(x, z)) return; } this.walk[k][i] = 1; }); }
  }
  onWalk(x, z, n) { if (!this.walk || n.w < 8) return false; const r = this.route[n.i]; return !!this.walk[(x - r.x) * r.dz - (z - r.z) * r.dx > 0 ? 0 : 1][n.i]; }
  // Height of side-road tarmac: on the ground, but meeting the main road and its shoulder without a step
  paveY(x, z, n = this.near(x, z)) {
    if (n && n.d < n.w / 2) return n.h + lift; const y = Math.max(this.height(x, z, n), this.meshAt(x, z)) + lift; return n && n.d < n.w / 2 + 1.6 ? Math.max(y, n.h + lift - .233 * (n.d - n.w / 2)) : y;
  }
  // Zebra crossings on the wide road where people live, next to a side street when there is one close by
  addZebras() {
    const R = this.route; let last = -100;
    for (let i = 12; i < R.length - 12; i++) {
      const p = R[i], gap = p.s - last, space = p.x > -9000 ? 130 : 330; if (p.w < 8 || gap < space || this.urban(p.x, p.z) < 2 || Math.abs(R[i - 3].dx * R[i + 3].dz - R[i - 3].dz * R[i + 3].dx) > .14 || [1, -1].some(q => this.mouthAt(p.x + p.dz * q * (p.w / 2 + .4), p.z - p.dx * q * (p.w / 2 + .4), 2))) continue;
      const street = [1, -1].some(q => { const x = p.x + p.dz * q * (p.w / 2 + 6), z = p.z - p.dx * q * (p.w / 2 + 6); return (this.sg.get(this.gk(Math.floor(x / 32), Math.floor(z / 32))) || []).some(([r, k]) => Math.hypot(r.p[k][0] - x, r.p[k][1] - z) < 9); });
      if (street || gap > space + 70) { p.zebra = true; this.zebras.push({ s: p.s, i }); last = p.s; }
    }
  }
  // Bad spots on the road: loose gravel, potholes, damp, mud, sand. The same list is drawn and felt by the wheels.
  addPatches() {
    const R = this.route, q = rng(this.trail ? this.trail.seed + 40 : 77), kinds = this.trail?.paved ? ['broken', 'pothole', 'gravel', 'broken'] : this.trail ? (this.trail.pal.arid ? ['sand', 'gravel', 'rocky', 'sand', 'pothole'] : ['mud', 'rocky', 'mud', 'gravel', 'pothole']) : ['pothole', 'gravel', 'pothole', 'broken', 'wet', 'pothole', 'broken', 'gravel']; this.patches = []; this.pg = new Map();
    // A speed bump in front of a zebra crossing, well apart, taking turns between the two directions
    this.humps = []; { let last = -400; this.zebras.forEach(z => { if (z.s - last < 750) return; last = z.s; this.humps.push(z.s + (this.humps.length % 2 ? 11 : -11)); }); }
    for (let s = 90; s < this.length - 60; s += (this.trail ? 105 : 190) + q() * (this.trail ? 130 : 210)) {
      const type = kinds[q() * kinds.length | 0], long = type === 'broken' || type === 'rocky', L0 = long ? 26 + q() * 34 : 0; s += L0 / 2; const p = this.along(s), half = L0 / 2; if ((!this.trail && p.w < 8) || this.zebras.some(z => Math.abs(z.s - s) < 18 + half) || this.humps.some(h => Math.abs(h - s) < 80 + half) || R.some(r => (r.ford || (long && r.lip)) && Math.abs(r.s - s) < 22 + half)) continue;
      const len = long ? L0 : type === 'pothole' ? 3 + q() * 4 : type === 'wet' ? 9 + q() * 14 : 6 + q() * 12, wid = long ? p.w * .84 : Math.min(p.w * .6, type === 'pothole' ? 1.5 + q() * 1.3 : 2 + q() * 2.2), o = long ? 0 : (q() - .5) * (p.w - wid - .5), k = { s, o, len, wid, type, long, r: q() };
      this.patches.push(k); for (let c = Math.floor((s - len / 2) / 16); c <= Math.floor((s + len / 2) / 16); c++) push(this.pg, c, k); s += L0 / 2;
    }
  }
  along(s) { const R = this.route; let a = 0, b = R.length - 1; while (b - a > 1) { const m = (a + b) >> 1; R[m].s <= s ? a = m : b = m; } const p = R[a], n = R[b], t = clamp((s - p.s) / (n.s - p.s || 1), 0, 1), f = k => p[k] + (n[k] - p[k]) * t; return { i: a, x: f('x'), z: f('z'), h: f('h'), w: f('w'), dx: f('dx'), dz: f('dz') }; }
  patchAt(s, off) { for (const k of this.pg.get(Math.floor(s / 16)) || []) { const u = (s - k.s) / k.len * 2, v = (off - k.o) / k.wid * 2; if (k.long ? Math.abs(u) < 1 && Math.abs(v) < 1 : u * u + v * v < .9) return k; } return null; }
  // Small shapes the wheels feel on top of the road height (surface().h): speed bumps, the holes drawn on the pothole decal, broken tarmac, stones.
  bumpAt(x, z, u) {
    const wave = (k, m = 1) => k * (Math.sin((x * 2.1 + z * 1.3) * m) + Math.sin((z * 2.9 - x * 1.7) * m + 1.3) + .6 * Math.sin((x * 3.1 + z * 4.3) * m)) / 2.2, n = u.near; let h = u.kind === 2 ? wave(.007, 1.9) : wave([.003, .006, 0, .026, .016][u.kind]);
    if (!n || n.d > n.w / 2) return h; const r = this.route[n.i], s = n.s, off = (x - r.x) * r.dz - (z - r.z) * r.dx;
    for (const q of this.humps) { const d = Math.abs(s - q); if (d < HUMP) h += .085 * Math.cos(d / HUMP * 1.5708) ** 2; }
    const p = this.patchAt(s, off); if (!p) return h; const a = (s - p.s) / p.len + .5, b = .5 - (off - p.o) / p.wid; // place on the decal, 0 to 1
    if (p.type === 'pothole') { for (const [cx, cy, R] of HOLES) { const d = Math.hypot(b - cx / 256, 1 - a - cy / 256) * 256 / R; if (d < 1) h -= (.045 + R * .0009) * Math.min(1, (1 - d) * 2.6); } return h; }
    return h + wave({ gravel: .011, sand: .03, mud: .024, wet: 0, broken: .034, rocky: .046 }[p.type]) * (p.long ? Math.min(1, (.5 - Math.abs(a - .5)) * p.len / 3) : 1);
  }
  ck(x, z) { return key(Math.floor(x / CH), Math.floor(z / CH)); }
  cells(x0, z0, x1, z1, c, f) {
    for (let i = Math.floor(Math.min(x0, x1) / c); i <= Math.floor(Math.max(x0, x1) / c); i++)
      for (let j = Math.floor(Math.min(z0, z1) / c); j <= Math.floor(Math.max(z0, z1) / c); j++) f(this.gk(i, j));
  }
  gk(i, j) { return (i + 8192) * 16384 + j + 8192; }

  // ---- height queries ----
  base(x, z) { // uniform cubic B-spline over the height grid
    const { x0, z0, step, w, h } = this.t, u = clamp((x - x0) / step, 1, w - 3), v = clamp((z - z0) / step, 1, h - 3), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const k = t => [(1 - t) ** 3 / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6], ku = k(a), kv = k(b);
    let s = 0;
    for (let q = 0; q < 4; q++) { const o = (j + q - 1) * w + i - 1; s += kv[q] * (ku[0] * this.hg[o] + ku[1] * this.hg[o + 1] + ku[2] * this.hg[o + 2] + ku[3] * this.hg[o + 3]); }
    return s / 10;
  }
  near(x, z) { // nearest point on the main route within about 64 m
    const ci = Math.floor(x / 64), cj = Math.floor(z / 64), R = this.route;
    let best = null, bd = 1e9, ws = 0, hs = 0, close = null;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this.rg.get(this.gk(ci + a, cj + b)); if (!L) continue;
      for (const i of L) {
        const p = R[i - 1], q = R[i], dx = q.x - p.x, dz = q.z - p.z, t = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const ex = x - p.x - dx * t, ez = z - p.z - dz * t, d2 = ex * ex + ez * ez, h = p.h + (q.h - p.h) * t, g = 1 / ((d2 + .5) * (d2 + .5));
        const low = p.g === undefined ? h : p.g + (q.g - p.g) * t; ws += g; hs += g * low; const wd = p.w / 2 + 27; if (d2 < wd * wd) (close ||= new Map()).set(i, [d2, low, p.w]);
        if (d2 < bd) { bd = d2; best = { i, t, h, w: p.w + (q.w - p.w) * t, s: p.s + (q.s - p.s) * t }; }
      }
    }
    if (best) { best.d = Math.sqrt(bd); best.hb = hs / ws; best.close = close; }
    return best;
  }
  riverAt(x, z) { // nearest mapped river within about 40 m: distance and water level
    const L = this.bed.get(this.gk(Math.floor(x / 32), Math.floor(z / 32))); if (!L) return null; let d = 1e9, l = 0;
    for (const [a, b, h0, h1] of L) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (e < d) { d = e; l = h0 + (h1 - h0) * t; } }
    return { d, l };
  }
  onBridge(x, z, pad = 0) { for (const b of this.trail.bridges) { const u = (x - b.x) * b.dx + (z - b.z) * b.dz; if (Math.abs(u) < b.r + pad && Math.abs((x - b.x) * b.dz - (z - b.z) * b.dx) < 14) return b; } return null; }
  carve(x, z, y, n) {
    const r = this.riverAt(x, z); if (!r) return y; const bed = r.l - 1.5, k = 1 - sstep(9, 17, r.d); let v = Math.min(y, bed + Math.max(0, r.d - 10) * .95); v += (Math.max(v, bed) - v) * k; // a bed, never a hanging river
    return !n || this.onBridge(x, z) ? v : y + (v - y) * sstep(n.w / 2 + 2, n.w / 2 + 9, n.d);
  }
  height(x, z, n = this.near(x, z)) {
    const b = this.base(x, z) + (this.cuts?.length ? this.cutAt(x, z, n) : 0); if (!n) return this.bed ? this.carve(x, z, b) : b;
    const e = n.w / 2 + 8, k = 1 - sstep(e, e + 42, n.d);
    let y = b + (n.hb - b) * k; if (this.bed) y = this.carve(x, z, y, n); if (k && this.cuts?.length) y += this.cutAt(x, z, n) * k;
    // Hairpins: the ground must stay under every level of the road beside it. Take the closest point of each level,
    // hold the ground down for one mesh tile (11.4 m) past the tarmac, then let the bank rise.
    if (n.close) for (const [i, [d2, rh, w]] of n.close) {
      const a = n.close.get(i - 1), c = n.close.get(i + 1); if ((a && a[0] < d2) || (c && c[0] < d2)) continue;
      y = Math.min(y, rh - .05 + Math.max(0, Math.sqrt(d2) - w / 2 - 11.4) * 1.7);
    }
    if (this.trail) for (const f of this.trail.fords) { const ex = x - f.x, ez = z - f.z; if (ex * ex + ez * ez < 26000) { const l = Math.abs(ex * f.dz - ez * f.dx), d = Math.abs(ex * f.dx + ez * f.dz); y -= 1.3 * sstep(12, 40, l) * (1 - sstep(8, 20, d)); } }
    return y;
  }
  // The ground as drawn: 8 m tiles, each split in two triangles (same split as stageGround)
  vert(i, j) { const c = this.vc ||= new Map(), k = this.gk(i, j); let v = c.get(k); if (v === undefined) { if (c.size > 80000) c.clear(); c.set(k, v = this.height(i * TILE, j * TILE)); } return v; }
  meshAt(x, z) {
    const u = x / TILE, v = z / TILE, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = this.vert(i + 1, j), r = this.vert(i, j + 1);
    if (a + b < 1) { const p = this.vert(i, j); return p + (q - p) * a + (r - p) * b; } const s = this.vert(i + 1, j + 1); return s + (r - s) * (1 - a) + (q - s) * (1 - b);
  }
  // What the wheels touch. kind: 0 main road, 1 street, 2 stone galli, 3 open ground, 4 dirt trail
  surface(x, z) {
    const n = this.near(x, z);
    const W = n && n.d < n.w / 2 + 1.7 && n.d > n.w / 2 && this.onWalk(x, z, n); if (W) return { h: n.h + lift + KERB * Math.min(1, (n.d - n.w / 2) / .12), kind: 1, near: n, walk: true };
    if (n && n.d < n.w / 2 + .4) return { h: n.h + lift, kind: this.trail && !this.trail.paved ? 4 : 0, near: n };
    if (this.trail && n) { const o = 2.6 + (this.route[n.i].b || 0) * 1.2, k = (n.d - n.w / 2) / o; if (k < 1) { const g = this.meshAt(x, z); return { h: Math.max(g, n.h + lift + (g - n.h - lift) * k), kind: 3, near: n }; } } // the shoulder slopes from the track to the land
    const h = this.meshAt(x, z), L = this.sg.get(this.gk(Math.floor(x / 32), Math.floor(z / 32)));
    if (L) for (const [r, i] of L) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.w / 2 + .3) return { h: this.paveY(x, z, n), kind: r.c === 2 ? 2 : 1, near: n };
    }
    const J = this.mouthAt(x, z); if (J) return { h: this.paveY(x, z, n), kind: J.stone ? 2 : 1, near: n };
    return { h: (this.fields && tier(this, x, z)) ?? h, kind: this.urban(x, z) > 5 ? 2 : 3, near: n };
  }
  // Is this spot taken by a rock wall beside the road? pad: how much of the strip in front of it counts too
  inCrag(x, z, n, pad = 1) {
    if (!n || !this.trail?.crags) return false; const r = this.route[n.i], off = (x - r.x) * r.dz - (z - r.z) * r.dx, f = n.s / this.length, o = n.d - n.w / 2;
    return this.trail.crags.some(([a, b, side, , gap]) => f > a && f < b && off * side > 0 && o > gap - pad && o < gap + 24);
  }
  urban(x, z) { return this.dens.get(key(Math.floor(x / 64), Math.floor(z / 64))) || 0; }
  isForest(x, z) { return this.bit(this.forest, x, z); }
  bit(set, x, z) { const i = Math.round((x - this.t.x0) / this.t.step), j = Math.round((z - this.t.z0) / this.t.step); if (i < 0 || j < 0 || i >= this.t.w || j >= this.t.h) return false; const k = j * this.t.w + i; return (set[k >> 3] >> (k & 7)) & 1; }
  // Push a circle out of walls. Returns the wall normal and depth of the deepest hit.
  walls(x, z, r) {
    const ci = Math.floor(x / 8), cj = Math.floor(z / 8); let hit = null;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [p, q] of this.wg.get(this.gk(ci + a, cj + b)) || []) {
      const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (l * l), 0, 1);
      const ex = x - p[0] - dx * t, ez = z - p[1] - dz * t, d = Math.hypot(ex, ez); if (d > r) continue;
      const nx = dz / l, nz = -dx / l, side = ex * nx + ez * nz, corner = t === 0 || t === 1;
      const h = corner && d > .01 && side >= 0 ? { nx: ex / d, nz: ez / d, depth: r - d } : { nx, nz, depth: r - side };
      if (h.depth < 2 && (!hit || h.depth > hit.depth)) hit = h;
    }
    if (this.fields) { const s = riser(this, x, z, r); if (s && (!hit || s.depth > hit.depth)) return s; }
    return hit;
  }
  insideBuilding(x, z) {
    for (const b of this.bc.get(this.ck(x, z)) || []) { let c = false; const p = b.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return true; }
    return false;
  }
  placeAt(x, z) { let b = '', d = 1100; for (const p of this.places) { const e = Math.hypot(p[1] - x, p[2] - z); if (e < d) { d = e; b = p[0]; } } return b; }

  // ---- materials ----
  materials() {
    const T = this.tex, L = o => new THREE.MeshLambertMaterial({ vertexColors: true, ...o }), off = n => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 });
    const M = this.mat = {
      ground: L({ map: T.ground }), road: L({ map: T.road, ...off(3) }), street: L({ map: T.street, ...off(1) }), trail: L({ map: T.trail, ...off(3) }), paint: L({ ...off(6) }), ...Object.fromEntries(['gravel', 'pothole', 'wet', 'mud', 'sand', 'broken', 'rocky'].map(t => [t, L({ map: T[t], transparent: true, depthWrite: false, ...off(4) })])), paving: L({ map: T.paving, ...off(2) }), tar: L({ map: T.tar, ...off(3.5) }), slab: L({ map: T.paving, ...off(3.5) }),
      brick: L({ map: T.brick, emissiveMap: T.brickLit, emissive: 0 }), plaster: L({ map: T.plaster, emissiveMap: T.plasterLit, emissive: 0 }),
      house: L({ map: T.house, emissiveMap: T.houseLit, emissive: 0 }), slate: L({ map: T.slate, emissiveMap: T.dull, emissive: 0 }), // drawn with the plaster walls' program
      shop: L({ map: T.shop, emissiveMap: T.shopLit, emissive: 0 }), sign: L({ map: T.signs, emissiveMap: T.signs, emissive: 0 }),
      plain: L({}), thin: cloth(L({ side: THREE.DoubleSide })), seam: seamMat(), water: new THREE.MeshLambertMaterial({ color: 0x7f9a8c, transparent: true, opacity: .85, ...off(this.trail ? 5 : 1) }),
      wire: new THREE.LineBasicMaterial({ color: 0x16161a }), bulb: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x8a8a86 }), lamp: new THREE.PointsMaterial({ map: T.glow, vertexColors: true, size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
    };
    // Terraced fields: horizontal bands that follow the contour lines on farmed slopes
    const terrace = m => {
      m.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float farm;varying float vFarm;varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFarm=farm;vT=(modelMatrix*vec4(position,1.)).xyz;' + (m.userData.sink ? 'float hd=distance((modelMatrix*vec4(position,1.)).xz,cameraPosition.xz);transformed.y-=45.*(1.-smoothstep(560.,840.,hd));' : ''));
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFarm;varying vec3 vT;').replace('#include <color_fragment>', `#include <color_fragment>
          float q=vT.y/3.1+sin(vT.x*.019+sin(vT.z*.023)*2.)*.75+sin(vT.z*.047-vT.x*.036)*.4,tk=smoothstep(-.35,.5,sin(vT.x*.0083+sin(vT.z*.0061)*2.3)+sin(vT.z*.0117-vT.x*.004)*.7),b=fract(q),fw=fwidth(q),k=1.-smoothstep(.25,.7,fw);float id=fract(sin(floor(q)*12.9)*437.5);
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.6,.56,.5),mix(vec3(.95,1.,.88),vec3(1.12,1.04,.84),id),smoothstep(.12,.12+fw+.08,b)),vFarm*k*tk);`);
      };
    };
    terrace(M.ground); soil(M.ground, !!this.bed); stream(M.water); stone(M.stone = L({})); wetted(M.wet, 'patch', .85, 0);
    M.farGround = L({}); M.farGround.userData.sink = true; terrace(M.farGround); distant(M.farGround);
    flat(M.road, 'asphalt', { size: 2.6, bump: 1.2, edge: 1 }); flat(M.street, 'asphalt', { edge: 1 }); flat(M.tar, 'asphalt'); flat(M.trail, 'dirt', { size: 3.2, soft: .5 }); M.verge = flat(L({}), 'dirt', { size: 3.2, soft: .55, amt: .9 }); flat(M.paving, 'paving', { amt: 0 }); flat(M.slab, 'paving', { amt: 0 });
    wall(M.brick, 'brick', 7.6, 8, 1, [.8, 0, 0]); wall(M.plaster, 'plaster', 5, 5.5, 1, [1, 0, 1]); wall(M.house, 'plaster', 5, 5.5); wall(M.slate, 'plaster', 5, 5.5); M.shop.userData.goods = true; wall(M.shop, 'plaster', 12, 1.5, 1, [.75, 1, .6], T.room); solid(M.plain);
    M.field = paddy(L({}), STEP, !!this.farm); this.fields = true;
    M.leaf = leafMat(T.leaves ||= leafAtlas(rng));
  }
  setNight(n) {
    this.night = n;
    const M = this.mat; M.brick.emissive.setScalar(n * .85); M.plaster.emissive.setScalar(n * .8); M.shop.emissive.setScalar(n * 1.1); M.house.emissive.setScalar(n * .8); M.sign.emissive.setScalar(n * .75); M.lamp.opacity = n * .95; M.bulb.color.setScalar(.5 + n * 3.4);
  }

  // ---- reusable meshes ----
  protos() {
    // Trees are leafy boughs cut out of photographs, set around a trunk. Light falls on them as on one round crown.
    const bark = (g, f) => { const n = g.u.length; f(); const [a, b, c, d] = ATLAS.trunk; for (let i = n; i < g.u.length; i += 2) { const u = g.u[i], v = g.u[i + 1]; g.u[i] = a + v * (c - a); g.u[i + 1] = b + (u * .3 + (i % 5) * .12) * (d - b); } };
    const E = new THREE.Euler(), card = (g, [a, b, c, d], x, y, z, w, h, rx, ry, rz, col, cx, cy, cz, up = .35) => { const M = new THREE.Matrix4().makeRotationFromEuler(E.set(rx, ry, rz, 'YXZ')).setPosition(x, y, z), C = new THREE.Color(col), v = new THREE.Vector3(), k = [[-1, -1, a, b], [1, -1, c, b], [1, 1, c, d], [-1, 1, a, d]].map(([i, j, u, q]) => { v.set(i * w / 2, j * h / 2, 0).applyMatrix4(M); const n = new THREE.Vector3(v.x - cx, v.y - cy, v.z - cz).normalize(); n.y += up; n.normalize(); return g.vert(v.x, v.y, v.z, n.x, n.y, n.z, C.r, C.g, C.b, u, q); }); g.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); };
    const R = rng(41), pine = new Geo(), cedar = new Geo(), rhodo = new Geo();
    // A bough: one card lying along the branch, and for some a second one standing on it, so it is never seen edge-on
    const bough = (g, uv, y, r, a, dip, w, col, both, x0 = 0, z0 = 0) => { const x = x0 + Math.sin(a) * r * .5, z = z0 + Math.cos(a) * r * .5; card(g, uv, x, y - dip * r * .5, z, w, r, -1.571 + dip, a, 0, col, x0, y - 1.4, z0); if (both) card(g, uv, x, y - dip * r * .5 - r * .06, z, w * .62, r, 0, a - 1.571, 1.571 - dip, col, x0, y - 1.4, z0); };
    tallPine(pine, R, 20, 8.6, 3, .27); const young = new Geo(); tallPine(young, R, 11.5, 2.4, 2.3, .15);
    for (const [g, h, s] of [[pine, 19.9, 1.5], [young, 11.5, 1.2]]) for (const a of [0, 1.571]) card(g, ATLAS.pine, .32 * Math.sin(h / 8.3), h, .22 * (Math.cos(h / 6.1) - 1), s * .8, s * 1.4, 0, a, 3.1416, 0xffffff, 0, h - 1.4, 0);
    trunk(cedar, 13.6, .33, .08, 0xb9b0a6); // deodar: broad level tiers down to the ground, tips drooping
    for (let i = 0; i < 11; i++) { const t = i / 10, y = 1.7 + t * 11.2, r = (3.5 * (1 - t) + .55) * (.85 + R() * .25), n = i > 7 ? 3 : 4; for (let k = 0; k < n; k++) bough(cedar, ATLAS.cedar, y + R() * .3, r * (.85 + R() * .3), k / n * 6.283 + i * .95 + R() * .3, .38 + R() * .14, r * 1.5, [0xffffff, 0xd9e0dc, 0xe9ece6][(k + i) % 3], (k + i) % 2 === 0); }
    for (const a of [0, 1.571]) card(cedar, ATLAS.cedar, .1, 13.4, 0, .8, 1.5, 0, a, 3.3, 0xffffff, 0, 12, 0);
    // Broad-leaved crowns grow in uneven lobes on their own limbs
    const crown = (g, trunk, r0, lobes, cards, size, uv, tints) => { bark(g, () => { const m = new THREE.Matrix4(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(); g.cyl(0, 0, 0, r0, r0 * .7, trunk, 0xffffff, 7); for (const [x, y, z] of lobes) { v.set(x, y - trunk * .92, z); const l = v.length(); g.m = m.compose(new THREE.Vector3(0, trunk * .92, 0), Q.setFromUnitVectors(Y, v.normalize()), new THREE.Vector3(1, 1, 1)); g.cyl(0, 0, 0, r0 * .55, r0 * .2, l, 0xffffff, 5); } g.m = null; });
      for (const [x, y, z, s] of lobes) for (let i = 0; i < cards; i++) { const u = 1 - (i + .5) / cards * 1.7, r = Math.sqrt(Math.max(0, 1 - u * u)), a = i * 2.4 + x * 3, w = size * s * (.8 + R() * .4); card(g, uv, x + Math.sin(a) * r * s * .8, y + u * s * .7, z + Math.cos(a) * r * s * .8, w, w, -u * .9 + (R() - .5) * .5, a, R() * 6.28, u < -.2 ? 0x8d9a78 : tints[i % 3], x * .5, y - .6, z * .5); } };
    const leaf = new Geo(); crown(leaf, 2.7, .25, [[.2, 6.3, -.2, 1.25], [-1.5, 4.9, .4, 1.2], [1.4, 4.6, .8, 1.15], [.3, 4.3, -1.6, 1.05]], 7, 1.85, ATLAS.leaf, [0xe4ead0, 0xffffff, 0xcdd8b4]);
    crown(rhodo, 1.5, .2, [[.1, 4.6, .2, 1.1], [-1.35, 3.5, -.3, 1.05], [1.2, 3.4, -.6, 1.05], [.2, 3.1, 1.4, 1]], 6, 1.8, ATLAS.rhodo, [0xd8d0cc, 0xc4b8b4, 0xb4aca4]);
    const bush = new Geo(), fern = new Geo(), grass = new Geo(), straw = new Geo(); tuft(bush, card, ATLAS.shrub, 5, 1.5, 1.35, -.24, [0xffffff, 0xdfe6c6, 0xc6d0aa], .22); tuft(fern, card, ATLAS.fern, 4, 1.35, 1.05, -.3, [0xffffff, 0xdce4c4], .16); tuft(grass, card, ATLAS.grass, 4, .95, .62, -.2, [0xffffff, 0xdfe2c0], .16); tuft(straw, card, ATLAS.straw, 4, .95, .6, -.24, [0xffffff, 0xe6dcc4], .16);
    const cross = (k, w, h, cy) => { const g = new Geo(); for (const a of [0, 1.571]) card(g, ATLAS[k], 0, h / 2, 0, w, h, 0, a, 0, 0xf2f4e6, 0, cy, 0); return g; };
    const tank = new Geo(); tank.cyl(0, 0, 0, .3, .3, .7, 0x8a8a86, 4); tank.cyl(0, .7, 0, .62, .62, 1.3, 0x17181a, 8); tank.cyl(0, 2, 0, .62, .02, .25, 0x222326, 8);
    this.proto = { pine: pine.build(), young: young.build(), fern: fern.build(), grass: grass.build(), straw: straw.build(), cedar: cedar.build(), rhodo: rhodo.build(), leaf: leaf.build(), bush: bush.build(), tank: tank.build() };
    this.cheap = { pine: cross('treeP', 9.4, 20.8, 11).build(), young: cross('treeD', 5, 12.6, 4).build(), cedar: cross('treeD', 7.4, 14.6, 4).build(), rhodo: cross('treeR', 5.4, 6.4, 2.5).build(), leaf: cross('treeL', 5.8, 8.2, 3.5).build() };
  }

  // ---- distant ground, one mesh for the whole region ----
  buildFar() {
    const st = 3, { w, h, x0, z0, step } = this.t, W = Math.floor((w - 1) / st), H = Math.floor((h - 1) / st), g = new THREE.PlaneGeometry(1, 1, W, H), p = g.attributes.position;
    const farm = new Float32Array(p.count), col = new Float32Array(p.count * 3), c = [0, 0, 0];
    for (let j = 0, k = 0; j <= H; j++) for (let i = 0; i <= W; i++, k++) {
      const x = x0 + i * st * step, z = z0 + j * st * step, y = this.base(x, z), s = Math.hypot(this.base(x + 60, z) - y, this.base(x, z + 60) - y) / 60;
      p.setXYZ(k, x + 9500, y - 4, z); farm[k] = this.paint(x, z, y, s, c, true); col.set(c, k * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('farm', new THREE.BufferAttribute(farm, 1)); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const q = a[i]; a[i] = a[i + 1]; a[i + 1] = q; } g.computeVertexNormals(); }
    const mesh = new THREE.Mesh(g, this.mat.farGround); mesh.position.x = -9500; mesh.frustumCulled = false; this.farMesh = mesh; this.scene.add(mesh);
  }
  // Ground colour. Returns how strongly the terraced-field bands show.
  paint(x, z, y, slope, out, far) {
    const n = Math.sin(x * .013 + Math.sin(z * .017) * 2) * Math.cos(z * .011 + x * .004), n2 = Math.sin(x * .071 + z * .053) * .5 + .5, valley = x > -9000 && slope < .09;
    let c, farm = 0;
    if (this.trail) { const P = this.trail.pal, k = sstep(.35, .8, slope + n * .12), v = n * P.vary + (n2 - .5) * P.vary * .6, w = this.isForest(x, z) ? .72 : 1; c = P.ground.map((g, i) => (g + (P.steep[i] - g) * k + v) * w);
      if (P.dry) { // up the valley the land turns dry; above the trees come bare rock and then snow
        const d = sstep(P.dry.from, P.dry.to, x + n * 700), up = sstep(3900, 4500, y + n * 160), snow = Math.max(sstep(5000, 5600, y + n * 330) * (1 - sstep(1.1, 2.1, slope + n2 * .3) * .75), this.ice && y > 3900 && this.bit(this.ice, x, z) ? .9 : 0);
        for (let i = 0; i < 3; i++) { c[i] += ((P.dry.ground[i] + (P.dry.steep[i] - P.dry.ground[i]) * k + v) * w - c[i]) * d; c[i] += ([.31, .265, .215][i] + v * .6 - c[i]) * up; c[i] += ([.9, .93, .98][i] - c[i]) * snow; }
      }
    }
    else if (this.isForest(x, z) || (slope > .5 && n > -.2)) c = [.15 + n * .025, .19 + n * .025, .105];
    else if (this.urban(x, z) > 2) c = x < -9000 ? [.5 + n2 * .05, .46 + n2 * .04, .41 + n2 * .03] : [.335 + n2 * .06 + n * .03, .278 + n2 * .05 + n * .025, .205 + n2 * .035 + n * .015]; // the city stands on trodden, dusty earth
    else if (valley && far && x > -6500) { const d = .8 + n2 * .35; c = [.5 * d, .46 * d, .42 * d]; }
    else { const dry = sstep(-.5, .7, n + n2 * .5 - .25); c = [.27 + dry * .08, .285 + dry * .02, .155 + dry * .025]; farm = sstep(.05, .14, slope); } // green in the damp places, straw where it is dry
    out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
    return farm;
  }

  // ---- streaming ----
  update(x, z, radius, budget) {
    wind.value = performance.now() / 1000; if (!(Math.hypot(x - this.px, z - this.pz) < 7)) { this.px = x; this.pz = z; for (const c of this.chunks.values()) if (c.groves && c.stage === 3) this.thin(c); }
    const ci = Math.floor(x / CH), cj = Math.floor(z / CH), r = Math.ceil(radius / CH);
    if (this.lc !== key(ci, cj) || this.lr !== radius) {
      this.lc = key(ci, cj); this.lr = radius; this.queue.length = 0;
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        const d = Math.hypot(Math.max(0, Math.abs(i) - .5), Math.max(0, Math.abs(j) - .5)) * CH; if (d > radius) continue;
        const k = key(ci + i, cj + j); let c = this.chunks.get(k);
        if (!c) { c = { i: ci + i, j: cj + j, stage: 0, g: new THREE.Group() }; c.g.userData.chunk = true; c.g.position.set(c.i * CH, 0, c.j * CH); this.chunks.set(k, c); this.scene.add(c.g); }
        c.d = d; if (c.stage < 3) this.queue.push(c); else this.lod(c);
      }
      this.queue.sort((a, b) => a.d - b.d); this.total = Math.max(1, this.queue.length * 3);
      for (const [k, c] of this.chunks) { c.g.visible = Math.hypot(Math.max(0, Math.abs(c.i - ci) - .5), Math.max(0, Math.abs(c.j - cj) - .5)) * CH <= radius; if (Math.hypot(c.i - ci, c.j - cj) * CH > radius + CH * 2.2) { c.g.traverse(o => { if (o.userData.own) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.scene.remove(c.g); this.chunks.delete(k); } }
    }
    // Building a chunk is spread over many frames: each stage hands back control every few steps
    const end = performance.now() + budget, S = [this.stageGround, this.stageBuildings, this.stageProps];
    while (this.queue.length && performance.now() < end) {
      const c = this.queue[0]; c.run ||= S[c.stage].call(this, c); let r; do r = c.run.next(); while (!r.done && performance.now() < end);
      if (r.done) { c.run = null; if (++c.stage === 3) this.queue.shift(); }
    }
    return this.queue.reduce((s, c) => s + 3 - c.stage, 0);
  }
  mesh(c, geo, mat, cast, receive = true) {
    if (geo.empty) return; const m = new THREE.Mesh(geo.build ? geo.build() : geo, mat); m.userData.own = true; m.userData.close = mat === this.mat.seam; m.userData.fine = mat === this.mat.thin || mat === this.mat.sign || mat === this.mat.bulb; m.castShadow = cast; m.receiveShadow = receive; c.g.add(m); return m;
  }
  *stageGround(c) {
    const N = CELLS + 1, st = CH / CELLS, ox = c.i * CH, oz = c.j * CH, H = new Float32Array((N + 2) * (N + 2)), at = (i, j) => H[(j + 1) * (N + 2) + i + 1];
    for (let j = -1; j <= N; j++, yield) for (let i = -1; i <= N; i++) H[(j + 1) * (N + 2) + i + 1] = this.vert(c.i * CELLS + i, c.j * CELLS + j);
    const pos = [], nor = [], col = [], uv = [], farm = [], idx = [], o = [0, 0, 0];
    for (let j = 0; j < N; j++, yield) for (let i = 0; i < N; i++) {
      const y = at(i, j), sx = (at(i - 1, j) - at(i + 1, j)) / (2 * st), sz = (at(i, j - 1) - at(i, j + 1)) / (2 * st), l = Math.hypot(sx, 1, sz), x = ox + i * st, z = oz + j * st;
      pos.push(i * st, y - .03, j * st); nor.push(sx / l, 1 / l, sz / l); uv.push((x - ox) / 4, (z - oz) / 4);
      let f = this.paint(x, z, y, Math.hypot(sx, sz), o); const n = this.near(x, z);
      const city = x > -9000, rim = city ? 13 : 9; if (n && n.d < n.w / 2 + rim) { const k = (1 - sstep(n.w / 2 + 1, n.w / 2 + rim, n.d)) * (city ? .85 : .7); const V = this.trail ? this.trail.pal.verge : [.44, .37, .27]; f *= 1 - k; for (let q = 0; q < 3; q++) o[q] += (V[q] - o[q]) * k; }
      col.push(...o); farm.push(0); // painted field lines are only for the far land; here the steps are real
      if (i < CELLS && j < CELLS) { const a = j * N + i; idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
    }
    const g = new THREE.BufferGeometry(); [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['farm', farm, 1]].forEach(([n, a, s]) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s))); g.setIndex(idx);
    this.mesh(c, g, this.mat.ground, false);
    { const land = new Geo(); yield* terraces(this, c, CH, land); yield; this.mesh(c, land, this.mat.field, false); yield; }

    const k = key(c.i, c.j), R = this.route;
    const strip = (geo, L, Rr, uA, uB, vA, vB, cA = 0xffffff) => geo.quad(L[0], Rr[0], Rr[1], L[1], cA, [uA, vA, uB, vA, uB, vB, uA, vB]);
    for (const s of this.rc.get(k) || []) {
      const T = this.trail, main = R[s].w >= 8 ? new Geo() : null, geo = main || new Geo(), dirt = new Geo(), side = new Geo(), paint = new Geo(), path = new Geo(), ec = T ? T.pal.edge : 0xa8977c, eo = T ? 2.6 : 1.5;
      const e = (p, o, y) => [p.x + p.dz * o - ox, p.h + y, p.z - p.dx * o - oz], land = (p, o) => { const x = p.x + p.dz * o, z = p.z - p.dx * o; return [x - ox, this.meshAt(x, z) - .05, z - oz]; }; // positive offset = left of travel
      yield; for (let i = s; i < Math.min(s + 16, R.length - 1); i++) {
        const a = R[i], b = R[i + 1], v = main || T?.paved ? 16 : T ? 12 : 8, ea = -.25, eb = -.25, oa = T ? eo + (a.b || 0) * 1.2 : eo, ob = T ? eo + (b.b || 0) * 1.2 : eo, out = (p, o, y) => T ? land(p, o) : e(p, o, y), A = a.w / 2, B = b.w / 2, va = a.s / v, vb = b.s / v;
        geo.quad(e(a, -A, lift), e(b, -B, lift), e(b, B, lift), e(a, A, lift), T && !T.paved ? T.pal.road : 0xffffff, [1, va, 1, vb, 0, vb, 0, va]);
        if (T?.bridges && this.onBridge((a.x + b.x) / 2, (a.z + b.z) / 2)) continue; // no shoulders in the air
        this.lay(side, ox, oz, 1e9, out(a, -A - oa, ea), out(b, -B - ob, eb), e(b, -B, lift), e(a, -A, lift), ec, undefined, 2); this.lay(side, ox, oz, 1e9, e(a, A, lift), e(b, B, lift), out(b, B + ob, eb), out(a, A + oa, ea), ec, undefined, 2);
        if (a.zebra) { let y = .012; const N = Math.floor((a.w - 1) / 1), g = (b.h - R[i - 1].h) / (b.s - R[i - 1].s), q = (o, f) => [a.x + a.dz * o + a.dx * f - ox, a.h + g * f + lift + (y += .0002), a.z - a.dx * o + a.dz * f - oz]; paint.quad(q(-a.w / 2 + .5, -1.9), q(-a.w / 2 + .5, 1.9), q(a.w / 2 - .5, 1.9), q(a.w / 2 - .5, -1.9), 0x55555a); for (let k = 0; k < N; k++) { const o = (k - (N - 1) / 2) - .27; for (const f of [-1.6, 0]) paint.quad(q(o, f), q(o, f + 1.6), q(o + .54, f + 1.6), q(o + .54, f), 0xf1eee4); } }
        if (T) continue;
        if (this.walk) [1, -1].forEach((q, w) => { // raised footpath with a painted kerb
          const F = this.walk[w]; if (!F[i + 1]) return; const v = (p, o, y) => e(p, q * (p.w / 2 + o), lift + y), f = (G, a0, b0, b1, a1, col, uv) => q > 0 ? G.quad(a0, b0, b1, a1, col, uv) : G.quad(b0, a0, a1, b1, col, uv && [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]);
          const mid = t => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: a.h + (b.h - a.h) * t, w: a.w + (b.w - a.w) * t, dx: a.dx + (b.dx - a.dx) * t, dz: a.dz + (b.dz - a.dz) * t }), K = KERB, rnd = n => { const u = Math.sin((i * 7 + n) * 12.9898 + w * 78.2) * 43758.5; return u - Math.floor(u); };
          // Single kerb stones, one metre each, with gaps, worn paint, and a few sunk or chipped
          for (let j = 0; j < 4; j++) { const t0 = j / 4 + .004, t1 = (j + 1) / 4 - .004, A1 = mid(t0), B1 = mid(t1), wear = rnd(j), dip = rnd(j + 9) < .12 ? .035 : rnd(j + 5) * .008, old = [0x8e887c, 0x9a9385, 0x827c71][j % 3], cl = wear < .22 ? old : (j >> 1) % 2 ? (wear < .6 ? 0x3d3c3d : 0x55524f) : (wear < .6 ? 0xd8d2c2 : 0xbdb6a5), H = K - dip, dk = 0x4c463e;
            f(dirt, v(A1, 0, -.03), v(B1, 0, -.03), v(B1, .015, H - .03), v(A1, .015, H - .03), cl); f(dirt, v(A1, .015, H - .03), v(B1, .015, H - .03), v(B1, .05, H), v(A1, .05, H), wear < .45 ? old : cl); f(dirt, v(A1, .05, H), v(B1, .05, H), v(B1, .2, H), v(A1, .2, H), cl);
            const E1 = mid(Math.max(0, t0 - .008)); f(dirt, v(E1, .03, -.03), v(A1, .03, -.03), v(A1, .03, K - .03), v(E1, .03, K - .03), dk); f(dirt, v(E1, .03, K - .03), v(A1, .03, K - .03), v(A1, .2, K - .03), v(E1, .2, K - .03), dk); }
          // Dusty gutter along the kerb
          f(paint, v(a, -.34, .006), v(b, -.34, .006), v(b, 0, .006), v(a, 0, .006), [0x80796d, 0x877f72, 0x787166][i % 3]);
          f(path, v(a, .2, K), v(b, .2, K), v(b, 1.22, K), v(a, 1.22, K), 0xffffff, [0, a.s / 2.4, 0, b.s / 2.4, .43, b.s / 2.4, .43, a.s / 2.4]);
          // Concrete drain covers at the back, now and then a rusty grating
          f(dirt, v(a, 1.22, K - .02), v(b, 1.22, K - .02), v(b, 1.65, K - .02), v(a, 1.65, K - .02), 0x39342e);
          for (let j = 0; j < 5; j++) { const A1 = mid(j / 5 + .006), B1 = mid((j + 1) / 5 - .006), g0 = rnd(j + 20), y = K + (g0 - .5) * .016; if (g0 < .06) continue; if (g0 > .93) { for (let u = 0; u < 5; u++) { const o = 1.26 + u * .075; f(dirt, v(A1, o, K - .004), v(B1, o, K - .004), v(B1, o + .035, K - .004), v(A1, o + .035, K - .004), 0x6b4a36); } continue; } const cc = [0xa39c8f, 0x958e82, 0xada698, 0x8b857a][(g0 * 40 | 0) % 4]; f(dirt, v(A1, 1.24, y), v(B1, 1.24, y), v(B1, 1.65, y), v(A1, 1.65, y), cc); }
          f(dirt, v(b, 1.65, K), v(a, 1.65, K), v(a, 1.65, -.5), v(b, 1.65, -.5), 0x9b9184);
          const cap = (p, s2) => { const Q = [v(p, 0, -.05), v(p, 1.65, -.4), v(p, 1.65, KERB), v(p, .03, KERB)]; q * s2 > 0 ? dirt.quad(...Q, 0xb0a698) : dirt.quad(Q[1], Q[0], Q[3], Q[2], 0xb0a698); }; if (!F[i]) cap(a, 1); if (!F[i + 2]) cap(b, -1);
        });
        for (const q of [1, -1]) { // retaining wall where the ground falls away
          const oa = q * (A + 1.5), ob = q * (B + 1.5), la = this.meshAt(a.x + a.dz * oa, a.z - a.dx * oa) - a.h - .3, lb = this.meshAt(b.x + b.dz * ob, b.z - b.dx * ob) - b.h - .3; if (la > -.6 && lb > -.6) continue;
          const ta = e(a, oa, -.25), tb = e(b, ob, -.25), da = e(a, oa, Math.min(-.3, la)), db = e(b, ob, Math.min(-.3, lb)); if (q > 0) dirt.quad(ta, tb, db, da, 0x8f877b); else dirt.quad(da, db, tb, ta, 0x8f877b);
        }
      }
      this.mesh(c, geo, T && !T.paved ? this.mat.trail : main || T ? this.mat.road : this.mat.street, false); this.mesh(c, paint, this.mat.paint, false); this.mesh(c, dirt, this.mat.plain, false); this.mesh(c, side, this.mat.verge, false); this.mesh(c, path, this.mat.paving, false);
    }
    yield; const decal = {}; for (const s0 of this.rc.get(k) || []) { const a = R[s0].s, b = R[Math.min(s0 + 16, R.length - 1)].s; for (const q of this.patches) if (q.s >= a && q.s < b) {
      const geo = decal[q.type] ||= new Geo(), n = Math.ceil(q.len), V = j => q.long ? (j / n * q.len) / 7 : j / n, row = j => { const p = this.along(q.s + (j / n - .5) * q.len), k = q.long ? Math.min(1, .35 + Math.min(j, n - j) / 4) : 1; return [1, -1].map(e => { const o = q.o + e * q.wid / 2 * k; return [p.x + p.dz * o - ox, p.h + lift + .01, p.z - p.dx * o - oz]; }); }; let L = row(0);
      for (let j = 1; j <= n; j++) { const N = row(j); geo.quad(L[1], N[1], N[0], L[0], 0xffffff, [1, V(j - 1), 1, V(j), 0, V(j), 0, V(j - 1)]); L = N; }
    } }
    const hump = new Geo(); for (const s0 of this.rc.get(k) || []) { const a = R[s0].s, b = R[Math.min(s0 + 16, R.length - 1)].s; for (const q of this.humps) if (q >= a && q < b) {
      const m = 8, row = j => { const d = (j / m * 2 - 1) * HUMP, p = this.along(q + d), y = p.h + lift + .014 + .085 * Math.cos(d / HUMP * 1.5708) ** 2; return o => [p.x + p.dz * o - ox, y, p.z - p.dx * o - oz]; }, W = this.along(q).w - .7, c2 = Math.round(W / .9); let L = row(0);
      for (let j = 1; j <= m; j++) { const N = row(j); for (let i = 0; i < c2; i++) { const o = (i / c2 - .5) * W, o2 = ((i + 1) / c2 - .5) * W; hump.quad(L(o), N(o), N(o2), L(o2), j < 2 || j > m - 1 ? 0x4a4a4d : i % 2 ? 0xf2c230 : 0x2c2c2f); } L = N; }
    } }
    this.mesh(c, hump, this.mat.paint, false);
    for (const t in decal) this.mesh(c, decal[t], this.mat[t], false);
    const street = new Geo(), stone = new Geo();
    for (const [r, a, b] of this.pieces.get(k) || []) {
      yield;
      // follow the ground closely, so it never shows through: a row every 2.5 m, two or four strips wide
      const geo = r.c === 2 ? stone : street, m = r.w < 5 ? 2 : 4, dir = i => { const q = r.p[Math.max(0, i - 1)], n = r.p[Math.min(r.p.length - 1, i + 1)], l = Math.hypot(n[0] - q[0], n[1] - q[1]) || 1; return [(n[1] - q[1]) / l, -(n[0] - q[0]) / l]; };
      const row = (i, u) => { const p = r.p[i], q = r.p[Math.min(r.p.length - 1, i + 1)], d = dir(i), e = dir(Math.min(r.p.length - 1, i + 1)), nx = d[0] + (e[0] - d[0]) * u, nz = d[1] + (e[1] - d[1]) * u; return Array.from({ length: m + 1 }, (_, k) => { const o = (.5 - k / m) * r.w, x = p[0] + (q[0] - p[0]) * u + nx * o, z = p[1] + (q[1] - p[1]) * u + nz * o, n = this.near(x, z); return [x - ox, this.paveY(x, z, n) - (n && n.d < n.w / 2 - .05 ? .06 : 0), z - oz]; }); };
      let last = row(a, 0); const sc = r.c === 2 ? 4.4 : 8, U = r.c === 2 ? r.w / 4.4 : 1, col = r.c === 1 ? 0xe2dccf : 0xffffff;
      for (let i = a; i < b; i++) for (const u of [.5, 1]) { const n = u < 1 ? row(i, u) : row(i + 1, 0), v0 = (i + u - .5) * 5 / sc, v1 = (i + u) * 5 / sc; for (let k = 0; k < m; k++) this.lay(geo, ox, oz, r.rank, last[k + 1], n[k + 1], n[k], last[k], col, [U * (k + 1) / m, v0, U * (k + 1) / m, v1, U * k / m, v1, U * k / m, v0]); last = n; }
    }
    const tar = new Geo(), slab = new Geo(), give = new Geo();
    for (const J of this.jc.get(k) || []) {
      yield;
      const geo = J.stone ? slab : tar, sc = J.stone ? 4.4 : 8, M = this.mouthPlan(J), P = (q, o, y = .012) => { const [x, z] = M.at(q, o); return [x - ox, this.paveY(x, z) + y, z - oz]; };
      const qs = M.qs, cols = [-1, -.6, -.2, .2, .6, 1]; let L = cols.map(o => P(qs[0], o));
      for (let i = 1; i < qs.length; i++) { const N = cols.map(o => P(qs[i], o)), t = i / (qs.length - 1), tint = J.stone ? 0xffffff : new THREE.Color(J.main && !J.skew ? 0xd5dbf1 : 0xffffff).lerp(new THREE.Color(J.c === 1 ? 0xe2dccf : 0xffffff), t).getHex(); for (let j = 0; j < cols.length - 1; j++) { const v = [L[j], N[j], N[j + 1], L[j + 1]]; this.lay(geo, ox, oz, J.rank, ...v, tint, v.flatMap(p => [p[0] / sc, p[2] / sc])); } L = N; }
      if (J.main && J.ha >= 2.2) { const n = Math.floor(J.ha * 2 / .85); for (let i = 0; i < n; i++) { const o = q => (q - n / 2) * .85 / J.ha / 1.02, a = o(i + .15), b = o(i + .75), f = v => v * J.hw / (J.hw + J.fill(J.hb + .5, v)); this.lay(give, ox, oz, J.rank, P(J.hb + .35, f(a), .03), P(J.hb + .65, f(a), .03), P(J.hb + .65, f(b), .03), P(J.hb + .35, f(b), .03), 0xefece2); } } // give-way line
    }
    for (const [x, z, w, st, bn] of (this.bends.get(k) || []).map(b => [b[0], b[1], b[2], b[3], b.rank])) { const geo = st ? slab : tar, sc = st ? 4.4 : 8, q = i => { const X = x + Math.sin(i / 14 * 6.2832) * w, Z = z + Math.cos(i / 14 * 6.2832) * w; return [X - ox, this.paveY(X, Z) + .006, Z - oz]; }, c0 = [x - ox, this.paveY(x, z) + .006, z - oz]; for (let i = 0; i < 14; i++) { const v = [c0, q(i), q(i + 1), q(i + 1)]; this.lay(geo, ox, oz, bn, c0, q(i), q(i + 1), c0, 0xffffff, [v[0], v[1], v[2], v[0]].flatMap(p => [p[0] / sc, p[2] / sc])); } }
    this.mesh(c, tar, this.mat.tar, false); this.mesh(c, slab, this.mat.slab, false); this.mesh(c, give, this.mat.paint, false);
    this.mesh(c, street, this.mat.street, false); this.mesh(c, stone, this.mat.paving, false);
    yield; const water = new Geo();
    for (const [a, b, d, lv, s0, s1] of this.rivers.get(k) || []) {
      const W = lv ? 13.5 : this.trail?.real ? 2.6 : 6;
      const e = (p, q, s) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[1] - p[1]) / l * W * s - ox, lv ? lv[p === a ? 0 : 1] : this.height(p[0], p[1]) + (this.trail ? .33 : .25), p[1] - (q[0] - p[0]) / l * W * s - oz]; };
      const n = d === b ? [b[0] * 2 - a[0], b[1] * 2 - a[1]] : d; const v0 = water.c.length, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; water.quad(e(a, b, -1), e(b, n, -1), e(b, n, 1), e(a, b, 1), 0xffffff, [-1, s0, -1, s1, 1, s1, 1, s0]); for (let i = v0; i < water.c.length; i += 3) { const D = i > v0 && i < v0 + 9 ? [n[0] - b[0], n[1] - b[1]] : [b[0] - a[0], b[1] - a[1]], m = Math.hypot(...D) || l; water.c[i] = D[0] / m * .5 + .5; water.c[i + 1] = D[1] / m * .5 + .5; water.c[i + 2] = lv ? 1 : 0; }
    }
    this.mesh(c, water, this.mat.water, false);
  }

  *stageBuildings(c) {
    const all = this.bc.get(key(c.i, c.j)); if (!all) return; const Q = [[], [], [], []];
    for (const b of all) Q[(b.p[0][0] - c.i * CH > CH / 2 ? 1 : 0) + (b.p[0][1] - c.j * CH > CH / 2 ? 2 : 0)].push(b);
    for (const L of Q) if (L.length) yield* this.block(c, L);
  }
  *block(c, L) {
    const ox = c.i * CH, oz = c.j * CH, G = { brick: new Geo(), plaster: new Geo(), shop: new Geo(), house: new Geo(), slate: new Geo(), sign: new Geo(), plain: new Geo(), thin: new Geo(), seam: new Geo(), bulb: new Geo() }, shine = c.shine ||= new Shine(), tanks = [], homes = [], road = (x, z) => { const n = this.near(x + ox, z + oz); return n && [this.route[n.i].x - ox, this.route[n.i].z - oz]; }, free = (x, z) => this.surface(x + ox, z + oz).kind === 3;
    const paints = [0xe6dcc8, 0xe3ccaf, 0xd3ac96, 0xc3cdc8, 0xdccb91, 0xd3cbbe, 0xcf9f86, 0xb0bfb2, 0xe2ded6, 0xc7b0b4, 0xb1c0cb], tin = [0x3c6e8f, 0xa33a2e, 0x4c7f5b, 0x8a8f93, 0xd08a2e];
    let k = 0; for (const b of L) {
      if (++k % 2 === 0) yield; const q = rng(b.i + 3), p = b.p.map(v => [v[0] - ox, v[1] - oz]), n = p.length;
      let y = 0, lo = 1e9; for (let i = 0; i < 4; i++) { const v = b.p[(i * n / 4) | 0], h = this.height(...v); y += h / 4; lo = Math.min(lo, h); }
      const y0 = lo - .6;
      for (let i = 0; i < n; i++) { // the dark seam along the foot of the walls
        const a = p[i], d = p[(i + 1) % n], len = Math.hypot(d[0] - a[0], d[1] - a[1]), m = Math.ceil(len / 4); if (len < .8) continue; const nx = (d[1] - a[1]) / len * 1.15, nz = -(d[0] - a[0]) / len * 1.15, at = (t, o) => { const x = a[0] + (d[0] - a[0]) * t + nx * o, z = a[1] + (d[1] - a[1]) * t + nz * o; return [x, this.paveY(x + ox, z + oz) + .025, z]; };
        for (let j = 0; j < m; j++) G.seam.quad(at((j + 1) / m, 0), at(j / m, 0), at(j / m, 1), at((j + 1) / m, 1), 0xffffff, [0, 0, 1, 0, 1, 1, 0, 1]);
      }
      if (b.t) { this.temple(G, b, p, y, y0, q); continue; }
      if (this.trail || b.p[0][0] < -9000) { homes.push(house(G, b, p, y, y0, q, road, free, b.flat)); continue; } // outside the city: hill houses
      const core = Math.hypot(b.p[0][0] + 350, b.p[0][1] - 100) < 900, brick = q() < (core ? .5 : .16), g = brick ? G.brick : G.plaster;
      const tint = brick ? [0xffffff, 0xe8d0c0, 0xffe6d8][q() * 3 | 0] : paints[q() * paints.length | 0], fl = 2.75, y1 = y + 2.9, y2 = y1 + fl * (b.lv - 1), vo = (q() * 4 | 0) / 4, uo = (q() * 4 | 0) / 4;
      for (let i = 0; i < n; i++) {
        const a = p[i], d = p[(i + 1) % n], len = Math.hypot(d[0] - a[0], d[1] - a[1]); if (len < .3) continue;
        const wall = (geo, yb, yt, uv, col) => geo.quad([d[0], yb, d[1]], [a[0], yb, a[1]], [a[0], yt, a[1]], [d[0], yt, d[1]], col, uv);
        const s = Math.max(.34, Math.round(len / 3)), sk = q() * 8 | 0, su = sk / 8; wall(G.shop, y - .15, y1, [su, 0, su + s / 8, 0, su + s / 8, 1, su, 1], brick ? 0xe6cbb8 : tint); if (s >= 1) { this.shopLights(G, shine, a, d, len, s, sk, y1, ox, oz); if (core && b.lv > 1 && len > 4.5) this.wallLamp(c, G, shine, a, d, len, y, ox, oz); } if (y - y0 > .75) wall(G.plain, y0, y - .15, [0, 0, 1, 0, 1, 1, 0, 1], 0x9a8f80);
        const u = Math.max(.4, Math.round(len / 2.5)) / 4, v = (b.lv - 1) / 4; if (b.lv > 1) wall(g, y1, y2, [uo, vo, uo + u, vo, uo + u, vo + v, uo, vo + v], tint);
        if (len < 2.6) continue;
        const nx = (d[1] - a[1]) / len, nz = -(d[0] - a[0]) / len, mx = (a[0] + d[0]) / 2, mz = (a[1] + d[1]) / 2, tx = (d[0] - a[0]) / len, tz = (d[1] - a[1]) / len;
        if (q() < .55) { // sign board
          const w = Math.min(len * .42, 1.9), pk = q(), own = SHOPS[(sk + (s >> 1)) % 8]?.names, k = own ? own[pk * own.length | 0] : pk * 32 | 0, su = (k % 2) / 2, sv = 1 - ((k >> 1) + 1) / 16, e = .1, yy = y1 - .22;
          const A = [mx + tx * w + nx * e, yy - w * .13, mz + tz * w + nz * e], B = [mx - tx * w + nx * e, yy - w * .13, mz - tz * w + nz * e]; G.sign.quad(A, B, [B[0], yy + w * .13, B[2]], [A[0], yy + w * .13, A[2]], 0xffffff, [su, sv, su + .5, sv, su + .5, sv + 1 / 16, su, sv + 1 / 16]);
        }
        if (q() < .3) { const w = len * .46, e = .75, yy = y1 - .5, f = o => [[mx + tx * o + nx * .04, yy, mz + tz * o + nz * .04], [mx + tx * o + nx * e, yy - .32, mz + tz * o + nz * e]], A = f(w), B = f(-w); G.thin.quad(A[1], B[1], B[0], A[0], tin[q() * tin.length | 0]); }
        if (b.lv > 2 && q() < .22) { // balcony
          const w = Math.min(len * .4, 1.8), yy = y1 + fl * (1 + (q() * (b.lv - 2) | 0)), m = new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)).setPosition(mx + nx * .42, yy, mz + nz * .42);
          G.plain.m = m; G.plain.box(0, 0, 0, w * 2, .12, .84, 0xb8aea0); G.thin.m = m; for (const h of [.36, .64, .92]) G.thin.quad([-w, h, .4], [w, h, .4], [w, h + .05, .4], [-w, h + .05, .4], 0x3c3c3c); for (let k = -3; k <= 3; k++) G.thin.quad([k * w / 3 - .02, .06, .4], [k * w / 3 + .02, .06, .4], [k * w / 3 + .02, .95, .4], [k * w / 3 - .02, .95, .4], 0x3c3c3c); G.plain.m = G.thin.m = null;
        }
      }
      const poly = p.map(v => new THREE.Vector2(v[0], v[1])), top = b.lv > 1 ? y2 : y1, rc = q() < .16 ? tin[q() * 5 | 0] : 0xa39a8d;
      for (const t of THREE.ShapeUtils.triangulateShape(poly, [])) { let [e, f, h] = t.map(i => [p[i][0], top, p[i][1]]); if ((f[2] - e[2]) * (h[0] - e[0]) - (f[0] - e[0]) * (h[2] - e[2]) < 0) [f, h] = [h, f]; G.plain.tri(e, f, h, rc); }
      const cx = p.reduce((s, v) => s + v[0], 0) / n, cz = p.reduce((s, v) => s + v[1], 0) / n;
      if (b.lv > 1 && q() < .6) tanks.push([cx + (q() - .5) * 2, top, cz + (q() - .5) * 2]);
      if (b.lv > 2 && q() < .4) G.plain.box(cx, top + 1.1, cz, 2.4, 2.2, 2.4, tint);
    }
    for (let i = 1; i < homes.length; i++) { // prayer flags from roof to roof
      const A = homes[i], q = rng(A.n + 77); let D = null, d = 26; for (let j = 0; j < i; j++) { const e = Math.hypot(homes[j].x - A.x, homes[j].z - A.z); if (e < d && e > 7) { d = e; D = homes[j]; } } if (!D || q() > (this.trail ? .8 : .3)) continue;
      let best = null, m = 1e9; for (const u of [A.a, A.b]) for (const v of [D.a, D.b]) { const e = Math.hypot(u[0] - v[0], u[2] - v[2]); if (e < m && e > 2) { m = e; best = [u, v]; } } if (best) flags(G.thin, ...best, .25 + m * .035, q);
    }
    for (const k in G) this.mesh(c, G[k], this.mat[k], k !== 'sign' && k !== 'thin' && k !== 'seam' && k !== 'bulb', k !== 'seam' && k !== 'bulb');
    this.inst(c, this.proto.tank, tanks.map(t => [...t, 1, 0]));
  }
  // Open shops: a tube light under the lintel, and light on the ground in front
  shopLights(G, shine, a, d, len, s, sk, y1, ox, oz) {
    const tx = (a[0] - d[0]) / len, tz = (a[1] - d[1]) / len, nx = -tz, nz = tx, out = (nx * (d[1] - a[1]) - nz * (d[0] - a[0])) / len > 0 ? 1 : -1, X = nx * out, Z = nz * out;
    for (let j = 0; j < s; j++) { const f = SHOPS[(sk + j) % 8]; if (!f) continue; const t = (j + .5) / s * len, x = d[0] + tx * t, z = d[1] + tz * t; if (this.insideBuilding(x + X * .8 + ox, z + Z * .8 + oz)) continue; shopSpill(shine, x + ox, z + oz, tx, tz, X, Z, len / s * .4, y1 - 2.9, f.c, f.k * 1.5);
      const w = f.tube / 2, yy = y1 - .47, e = .07, h = .022; if (w) { G.bulb.quad([x - tx * w + X * e, yy - h, z - tz * w + Z * e], [x + tx * w + X * e, yy - h, z + tz * w + Z * e], [x + tx * w + X * e, yy + h, z + tz * w + Z * e], [x - tx * w + X * e, yy + h, z - tz * w + Z * e], f.c); } }
  }
  // Old-town houses carry the street lamps on their own walls, a good stone's throw apart
  wallLamp(c, G, shine, a, d, len, y, ox, oz) {
    const L = c.wallLamps ||= [], nx = (d[1] - a[1]) / len, nz = -(d[0] - a[0]) / len, x = (a[0] + d[0]) / 2, z = (a[1] + d[1]) / 2, X = x + nx * .95, Z = z + nz * .95; if (L.some(l => Math.hypot(l[0] - X, l[2] - Z) < 19) || this.insideBuilding(x + nx * 2.4 + ox, z + nz * 2.4 + oz)) return;
    const n = this.near(X + ox, Z + oz); if (!(this.urban(X + ox, Z + oz) >= 3) || n && n.d < n.w / 2 + 1) return; const col = (Math.abs(X * 7 + Z * 3) | 0) % 3 ? 0xffb765 : 0xe6eeff, yaw = Math.atan2(nx, nz), h = y + 4.75, m = o => new THREE.Matrix4().makeRotationY(yaw).setPosition(x + nx * o, h, z + nz * o);
    G.plain.m = m(.45); G.plain.box(0, .06, 0, .035, .035, .9, 0x55585a); G.plain.m = m(.95); G.plain.box(0, .05, 0, .2, .09, .36, 0x8f9291); G.bulb.m = G.plain.m; G.bulb.box(0, -.01, 0, .15, .03, .26, col); G.plain.m = G.bulb.m = null; L.push([X, h - .1, Z, col]); lampPool(this, shine, X + ox, Z + oz, y, 16, col, 3.2);
  }
  temple(G, b, p, y, y0, q) {
    const n = p.length, cx = p.reduce((s, v) => s + v[0], 0) / n, cz = p.reduce((s, v) => s + v[1], 0) / n;
    let A = 0; p.forEach((v, i) => { const r = p[(i + 1) % n]; A += v[0] * r[1] - r[0] * v[1]; }); const S = clamp(Math.sqrt(Math.abs(A) / 2), 3, 15);
    let bl = 0, an = 0; p.forEach((v, i) => { const r = p[(i + 1) % n], l = Math.hypot(r[0] - v[0], r[1] - v[1]); if (l > bl) { bl = l; an = Math.atan2(-(r[1] - v[1]), r[0] - v[0]); } });
    if (this.trail) return chorten(G, S, cx, cz, y, an, q);
    const g = G.plain; g.m = new THREE.Matrix4().makeRotationY(an).setPosition(cx, y, cz);
    if (b.t === 2) { // stupa
      const R = S * .42; g.box(0, .2, 0, S, 1.6, S, 0xe9e4da); g.add(new THREE.SphereGeometry(R, 20, 10, 0, 6.2832, 0, 1.5708), 0xf7f4ee, g.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1, 0)));
      const h = 1 + R; g.box(0, h + R * .16, 0, R * .55, R * .4, R * .55, 0xe0a92c); for (const s of [-1, 1]) for (const e of [-1, 1]) { g.box(e * R * .12, h + R * .18, s * R * .28, R * .13, R * .06, .03, 0x1a2a5a); g.box(s * R * .28, h + R * .18, e * R * .12, .03, R * .06, R * .13, 0x1a2a5a); }
      g.cyl(0, h + R * .36, 0, R * .26, R * .05, R * .9, 0xd59b22, 10); g.cyl(0, h + R * 1.26, 0, R * .16, 0, R * .25, 0xe9b93c, 8);
    } else { // tiered pagoda
      const tiers = S > 7 ? 3 : 2; let w = S * .62, h = .6;
      for (let i = 0; i < 3; i++) g.box(0, i * .32 - .3, 0, S * (1 - i * .09), .7, S * (1 - i * .09), i % 2 ? 0x8d4a35 : 0x9d5a42);
      for (let i = 0; i < tiers; i++) {
        const H = Math.max(1.7, w * (i ? .42 : .62)); g.box(0, h + H / 2, 0, w, H, w, 0x9c4c34);
        for (const s of [-1, 1]) { g.box(0, h + H * .42, s * w * .505, w * .26, H * .75, .06, 0x3a2012); g.box(s * w * .505, h + H * .42, 0, .06, H * .75, w * .26, 0x3a2012); for (const e of [-1, 1]) { g.box(e * w * .34, h + H * .45, s * w * .505, w * .14, H * .5, .05, 0x4a2a18); } }
        h += H; const ov = w * 1.75, rh = w * .42; g.box(0, h - .06, 0, ov, .14, ov, 0x5a2f1c); g.box(0, h + rh / 2, 0, ov, rh, ov, i === tiers - 1 && S > 7 ? 0xc99a34 : 0x86432f, .5, .5); h += rh * .86; w *= .68;
      }
      g.cyl(0, h, 0, w * .3, w * .1, w * .5, 0xe2b03a, 8); g.cyl(0, h + w * .5, 0, w * .16, 0, w * .7, 0xf0c654, 8);
    }
    g.m = null;
  }

  inst(c, geo, list, mat = this.mat.plain) {
    if (!list.length) return []; const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
    list.forEach(([x, y, z, s, r], i) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(U, r), S.set(s, s * (.85 + (i * 7 % 5) * .08), s))));
    m.castShadow = true; m.receiveShadow = false; c.g.add(m); return [m];
  }
  // Trees and low plants: full shapes only in a circle round the rider, light ones (or none) beyond. Both share one list of places.
  grove(c, k, list) {
    if (!list.length) return; const low = !this.cheap[k], mat = this.mat.leaf, [f] = this.inst(c, this.cheap[k] || this.proto[k], list, mat), n = low ? f : new THREE.InstancedMesh(this.proto[k], mat, list.length); f.castShadow = false; n.castShadow = !low; n.receiveShadow = low; f.computeBoundingSphere(); if (!low) { n.boundingSphere = new THREE.Sphere(); c.g.add(n); }
    f.userData.grove = n.userData.grove = true; n.userData.low = low; // grass is too small for the mirrors
    (c.groves ||= []).push({ n, f: low ? null : f, all: f.instanceMatrix.array.slice(), R: low ? 58 : k === 'pine' ? 84 : 72, sum: -1 });
  }
  thin(c) {
    for (const g of c.groves || []) { const { n, f, all, R } = g, X = this.px - c.i * CH, Z = this.pz - c.j * CH, N = all.length / 16; let a = 0, b = 0, sum = 0; const far = X < -R || Z < -R || X > CH + R || Z > CH + R;
      if (!far) for (let i = 0; i < N; i++) { const x = all[i * 16 + 12] - X, z = all[i * 16 + 14] - Z; if (x * x + z * z < R * R) { a++; sum = (sum * 31 + i + 1) % 1e9; } } if (sum === g.sum) continue; g.sum = sum; a = 0; const A = n.instanceMatrix.array, B = f?.instanceMatrix.array;
      for (let i = 0; i < N; i++) { const x = all[i * 16 + 12] - X, z = all[i * 16 + 14] - Z, near = !far && x * x + z * z < R * R; if (!near && !B) continue; const D = near ? A : B; let o = (near ? a++ : b++) * 16; for (let j = i * 16, e = j + 16; j < e;) D[o++] = all[j++]; }
      n.count = a; n.visible = a > 0; if (a) n.instanceMatrix.needsUpdate = true; if (f) { n.boundingSphere.center.set(X, this.near(this.px, this.pz)?.h ?? this.base(this.px, this.pz), Z); n.boundingSphere.radius = R + 45; f.count = b; f.visible = b > 0; f.instanceMatrix.needsUpdate = true; } }
  }
  // Far away: simpler trees, and no wires, signs, bushes or other bits too small to see. Every piece drawn costs processor time.
  // One mesh per material in a block: far fewer draw calls than a mesh for every stretch of road
  *weld(c) {
    const sets = new Map(); for (const m of c.g.children) { if (!m.userData.own || m.isInstancedMesh || Array.isArray(m.material) || m.material.transparent || m.position.lengthSq() || m.rotation.x || m.rotation.y || m.rotation.z) continue; const g = m.geometry; if (!g.index || g.groups.length || Object.keys(g.attributes).sort().join() !== 'color,normal,position,uv') continue; const k = [m.material.uuid, m.castShadow, m.receiveShadow, m.userData.fine, m.renderOrder].join(); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(m); }
    for (const L of sets.values()) {
      if (L.length < 2) continue; yield; const out = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const m of L) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
      for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = new Float32Array(nv * n); let o = 0; for (const m of L) { const b = m.geometry.attributes[k].array; a.set(b, o); o += b.length; } out.setAttribute(k, new THREE.BufferAttribute(a, n)); }
      const I = new Uint32Array(ni); let o = 0, v = 0; for (const m of L) { const b = m.geometry.index.array; for (let i = 0; i < b.length; i++) I[o + i] = b[i] + v; o += b.length; v += m.geometry.attributes.position.count; } out.setIndex(new THREE.BufferAttribute(I, 1));
      for (const m of L.slice(1)) { m.geometry.dispose(); c.g.remove(m); } L[0].geometry.dispose(); L[0].geometry = out;
    }
  }
  lod(c) { this.thin(c); for (const m of c.g.children) if (m.userData.grove) continue; else if (m.userData.close) m.visible = c.d < 150; else if (m.userData.fine || m.isInstancedMesh) m.visible = c.d < 350; }
  *stageProps(c) {
    const q = rng(c.i * 911 + c.j * 77 + 5), ox = c.i * CH, oz = c.j * CH, T = { pine: [], young: [], cedar: [], rhodo: [], leaf: [], bush: [], fern: [], grass: [], straw: [] }, S = new Geo(), A0 = this.trail; c.things = []; c.obs = []; const ob = (x, z, r, name) => c.obs.push([x + ox, z + oz, r, name]); // what the bike can hit
    for (let i = 0; i < 210; i++) {
      if (i % 15 === 14) yield;
      const x = ox + q() * CH, z = oz + q() * CH, f = this.isForest(x, z), u = this.urban(x, z), roll = q(), s = .7 + q() * .7, a = q() * 6.28;
      const high = this.trail?.real; if (high && (this.base(x, z) > 4000 || (this.bed && this.riverAt(x, z)?.d < 15))) continue;
      if (roll > (f ? .82 : this.trail ? this.trail.pal.trees : u > 6 ? .015 : u > 1 ? .07 : .2)) continue;
      const g = this.surface(x, z); if (g.kind < 2 || this.mouthAt(x, z, 2) || (g.near && (g.near.d < g.near.w / 2 + 4 || this.inCrag(x, z, g.near)))) continue; if (f && A0 && !A0.real && roll * 733 % 1 < (g.near ? .3 : .42)) continue; // the woods along the road are planted further down
      if (u && (this.walls(x, z, 2.2) || this.insideBuilding(x, z))) continue;
      if (tier(this, x, z) !== null && a > .5) continue; // fields are kept clear, but for a tree here and there
      let k = roll < .012 || (this.trail?.pal.arid && roll < .044) ? 'bush' : f && g.h > 1250 ? 'pine' : roll * 40 % 1 < .28 ? 'bush' : roll * 91 % 1 < .25 ? 'pine' : 'leaf';
      if (k !== 'bush' && (this.trail || x < -9000) && !this.trail?.pal.arid) { // hill woods: rhododendron in clumps, deodar in the cool places, blue pine between
        const g1 = Math.sin(x * .021 + Math.sin(z * .017) * 1.8) + Math.sin(z * .026 - x * .012) * .6, g2 = Math.sin(x * .0093 - z * .012 + 2) + Math.sin(z * .019) * .5, t = roll * 57 % 1;
        k = high ? (!f ? (t < .7 ? 'bush' : 'pine') : g1 > 1.15 && g.h < 3500 && t < .6 ? 'rhodo' : g2 > .4 && t < .7 ? 'cedar' : 'pine') : g1 > .85 && g.h > 1150 && t < .75 ? 'rhodo' : g2 > .15 && g.h > 1250 && t < .8 ? 'cedar' : f || t < .5 ? 'pine' : 'leaf';
      }
      if (k === 'pine' && roll * 313 % 1 < (f ? .26 : .5)) k = 'young'; const s2 = (k === 'pine' ? .72 + (s - .7) * .62 : s) * (u ? .8 : 1); T[k].push([x - ox, g.h - .3, z - oz, s2, a]); ob(x - ox, z - oz, k === 'bush' ? .75 * s2 : ({ pine: .3, young: .2, cedar: .32, rhodo: .22 }[k] || .25) * s2, k === 'bush' ? '' : 'a tree');
    }
    const G = new Geo(), thin = new Geo(), wire = [], lane = [], lamps = [], bulbs = new Geo(), shine = c.shine ||= new Shine(), R = this.route, stops = this.boards || (this.boards = this.makeBoards());
    const A = this.trail; if (A) for (let i = 0; i < (A.pal.arid ? 46 : 14); i++) { // loose rock, bigger away from the track
      const x = ox + q() * CH, z = oz + q() * CH, n = this.near(x, z), d = n ? n.d - n.w / 2 : 80; if (d < 5 || (this.bed && this.onBridge(x, z, 3)) || this.inCrag(x, z, n) || tier(this, x, z) !== null || this.insideBuilding(x, z) || this.walls(x, z, 2)) continue; const s = (.3 + q() * q() * 2.4) * Math.min(1, .3 + d / 60), y = this.meshAt(x, z); if (s > .28) ob(x - ox, z - oz, s * .62, 'a rock'); boulder(S, x - ox, y + s * .16, z - oz, s * .9, s * .66, s * .76, i, stoneCol(A.pal.arid, q()), s > .7);
    }
    if (A?.bridges) for (const b of A.bridges) if (this.ck(b.x, b.z) === key(c.i, c.j)) { // steel truss bridge on stone piers, prayer flags along the rails
      const L = b.r + 2, w = A.width / 2 + .45, s0 = R[this.nearestIndex(b.x, b.z)].s, e = [-1, 1].map(s => this.along(s0 + s * (L + 1)).h), up = (e[1] - e[0]) / (2 * L + 2), y = (e[0] + e[1]) / 2, n = 10, d = L * 2 / n; G.m = new THREE.Matrix4().makeRotationY(Math.atan2(b.dx, b.dz)).multiply(new THREE.Matrix4().makeRotationX(-Math.atan(up))).setPosition(b.x - ox, y, b.z - oz); const m = G.m.clone(), rust = 0x6d7673, dark = 0x565e5c;
      G.box(0, -.34, 0, w * 2, .42, L * 2, dark); for (const s of [-1, 1]) { G.box(0, -3.95, s * (L + .3), w * 2 + 1.2, 7.4, 1.6, 0x8b8378, 1.05, 1.05); G.box(s * w, 1.32, 0, .14, .14, L * 2, rust); G.box(s * w, .62, 0, .07, .07, L * 2, rust); G.box(s * w, .1, 0, .16, .26, L * 2, rust); for (let i = 0; i <= n; i++) G.box(s * w, .66, -L + i * d, .1, 1.4, .1, rust);
        for (let i = 0; i < n; i++) { const q = Math.atan2(1.2, d) * (i % 2 ? 1 : -1); G.m = m.clone().multiply(new THREE.Matrix4().makeRotationX(q).setPosition(s * w, .7, -L + (i + .5) * d)); G.box(0, 0, 0, .06, .06, Math.hypot(d, 1.2), dark); G.m = m; } }
      G.m = null; for (const s of [-1, 1]) { const f = u => [b.x + b.dx * u + b.dz * w * s - ox, y + up * u + 1.5, b.z + b.dz * u - b.dx * w * s - oz]; for (let i = 0; i < 4; i++) flags(thin, f(-L + i * L / 2), f(-L + (i + 1) * L / 2), .16, rng(i + s * 9 + 40), .34); }
    }
    if (A?.crags) for (const s0 of this.rc.get(key(c.i, c.j)) || []) { yield; yield* crags(this, S, ob, s0, ox, oz); }
    for (const s0 of this.rc.get(key(c.i, c.j)) || []) for (let i = s0; i < Math.min(s0 + 16, R.length - 10); i++) {
      if (i % 4 === 0) yield; const p = R[i], at = (r, o) => [r.x + r.dz * o - ox, r.z - r.dx * o - oz], city = p.x > -9000, open = (r, o, pad = .5) => this.mouthAt(r.x + r.dz * o, r.z - r.dx * o, pad);
      const pole = k => { for (const d of [0, 1, -1, 2, -2, 3, -3]) { const r = R[clamp(k + d, 0, R.length - 1)]; if (!open(r, r.w / 2 + 1.35)) return r; } return R[k]; }; // poles step aside for side roads
      if (p.zebra) for (const s of [-1, 1]) { const e = at(p, s * (p.w / 2 + 1.4)); ob(e[0], e[1], .06, 'a sign post'); G.cyl(e[0], p.h - .3, e[1], .045, .045, 2.9, 0x8d9194, 6); const m = new THREE.Matrix4().makeRotationY(Math.atan2(p.dx, p.dz)).setPosition(e[0], p.h + 2.45, e[1]); G.m = m; G.box(0, 0, 0, .66, .66, .05, 0x1d5fae); for (const f of [-1, 1]) { G.box(0, -.06, f * .03, .42, .34, .02, 0xffffff, .1, 1); G.box(0, -.08, f * .042, .08, .2, .02, 0x16181c); } G.m = null; }
      if (A && i % 3 === 0 && i > 6) { const b = R[i - 5].dx * R[i + 5].dz - R[i - 5].dz * R[i + 5].dx; if (Math.abs(b) > .28) { const e = at(p, Math.sign(b) * (p.w / 2 + 1.6)); ob(e[0], e[1], .18, 'a marker stone'); G.box(e[0], p.g + .25, e[1], .34, .9, .34, 0xf0ede4, .75, .75); G.box(e[0], p.g + .55, e[1], .31, .18, .31, i % 2 ? 0xc42a2a : 0x222222); } } // painted stones outside the bends
      if (!A && i % 9 === 0) { // electric pole and its sagging cables
        const p = pole(i), n = pole(i + 9), a = at(p, p.w / 2 + 1.35), b = at(n, n.w / 2 + 1.35); ob(a[0], a[1], .13, 'an electric pole'); G.cyl(a[0], p.h - .4, a[1], .13, .09, 8.4, city ? 0x9b9890 : 0x6b5644, 6); G.box(a[0], p.h + 7.2, a[1], .1, .1, 1.3, 0x55524c);
        for (let w = 0; w < (city ? 6 : 3); w++) { const y = 7.3 - (w > 2 ? 1 + w * .22 : 0), dz = (w % 3 - 1) * .5, sag = .5 + q() * (city ? .9 : .4); let P = null; for (let k = 0; k <= 5; k++) { const t = k / 5, v = [a[0] + (b[0] - a[0]) * t, p.h + (n.h - p.h) * t + y - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + dz]; if (P) wire.push(...P, ...v); P = v; } }
        if (city) { const h = at(p, p.w / 2 - .75), yaw = Math.atan2(p.dz, -p.dx), col = i % 4 ? 0xffb765 : 0xe9efff; G.m = new THREE.Matrix4().makeRotationY(yaw).setPosition((a[0] + h[0]) / 2, p.h + 6.42, (a[1] + h[1]) / 2); G.box(0, 0, 0, .055, .055, 2.1, 0x6d6f70); G.m = new THREE.Matrix4().makeRotationY(yaw).setPosition(h[0], p.h + 6.4, h[1]); G.box(0, 0, 0, .26, .11, .62, 0x9a9d9c); bulbs.m = G.m; bulbs.box(0, -.065, 0, .19, .03, .44, col); G.m = bulbs.m = null; lamps.push(h[0], p.h + 6.25, h[1], col); lampPool(this, shine, h[0] + ox, h[1] + oz, p.h, 19, col, i % 4 ? 3.6 : 3); }
      }
      if (!city && !A) for (const s of [-1, 1]) { // painted guard stones where the hill drops away
        if (i % 2) continue; const o = p.w / 2 + 1.05, e = at(p, o * s), wx = p.x + p.dz * (o + 22) * s, wz = p.z - p.dx * (o + 22) * s; if (this.base(wx, wz) > p.h - 3.5 || open(p, o * s)) continue; ob(e[0], e[1], .16, 'a guard stone');
        G.box(e[0], p.h + .25, e[1], .3, .8, .3, 0xf0ede4, .8, .8); G.box(e[0], p.h + .5, e[1], .29, .16, .29, i % 4 ? 0xc42a2a : 0x222222);
      }
      if (!A && i % 250 === 125 && !open(p, p.w / 2 + 1.3)) { const e = at(p, p.w / 2 + 1.3); ob(e[0], e[1], .2, 'a kilometre stone'); G.box(e[0], p.h + .35, e[1], .42, .7, .26, 0xf4f1e8); G.box(e[0], p.h + .78, e[1], .42, .2, .26, 0xe3b11f, .7, 1); }
      if (!city) for (const s of [-1, 1]) if (q() < .75) { // scrub and boulders on the verge
        const o = p.w / 2 + 2.6 + q() * q() * 9, e = at(p, o * s), wx = e[0] + ox, wz = e[1] + oz, n = this.near(wx, wz); if (n.d < n.w / 2 + 2 || (this.bed && (this.riverAt(wx, wz)?.d < 15 || this.onBridge(wx, wz, 3))) || this.surface(wx, wz).kind < 3 || this.inCrag(wx, wz, n) || (this.urban(wx, wz) && (this.walls(wx, wz, 1.5) || this.insideBuilding(wx, wz)))) continue;
        const y = this.meshAt(wx, wz); if (Math.abs(this.meshAt(wx + 1, wz) - y) + Math.abs(this.meshAt(wx, wz + 1) - y) > .75) continue; if (q() < .72) { const z = .4 + q() * .9; T.bush.push([e[0], y - .12, e[1], z, q() * 6.28]); ob(e[0], e[1], z * .7, ''); } else { const z = .25 + q() * .6; if (z > .32) ob(e[0], e[1], z * .6, 'a boulder'); boulder(S, e[0], y + z * .12, e[1], z * .8, z * .58, z * .68, i, stoneCol(A?.pal.arid, q()), z > .5); }
      }
      if (!city) for (const s of [-1, 1]) { // grass, ferns and, in the woods, tall trees close to the road
        const dry = !!A?.pal.arid, spot = (o, room) => { const e = at(p, o * s), wx = e[0] + ox, wz = e[1] + oz, n = this.near(wx, wz); if (!n || n.d < n.w / 2 + room || (this.bed && (this.riverAt(wx, wz)?.d < 14 || this.onBridge(wx, wz, 3))) || Math.abs(this.meshAt(wx + 1, wz) - this.meshAt(wx - 1, wz)) + Math.abs(this.meshAt(wx, wz + 1) - this.meshAt(wx, wz - 1)) > 1.5 || this.inCrag(wx, wz, n, .4) || A?.fords.some(f => Math.abs((wx - f.x) * f.dx + (wz - f.z) * f.dz) < 7 && Math.hypot(wx - f.x, wz - f.z) < 160) || this.mouthAt(wx, wz, .6) || (this.sg.size && this.surface(wx, wz).kind < 3) || (this.urban(wx, wz) && (this.walls(wx, wz, room > 2 ? 2 : .7) || this.insideBuilding(wx, wz)))) return null; return [e[0], this.meshAt(wx, wz), e[1], wx, wz]; }, wood = !dry && this.isForest(p.x + p.dz * 12 * s, p.z - p.dx * 12 * s) && p.h < 3700;
        for (let k = dry ? 1 : wood ? 9 : 6; k--;) { const u = q(), o = p.w / 2 + .5 + u ** 1.7 * 16, t = q(), z = (.45 + q() * .75) * (.8 + u * .5), a = q() * 6.28, v = spot(o, .6); if (!v || (dry && t > .5)) continue; T[dry ? 'straw' : wood && u > .3 && t < .5 ? 'fern' : t > (wood ? .84 : .6) ? 'straw' : 'grass'].push([v[0], v[1] - .06, v[2], z, a]); }
        if (wood) for (let k = 0; k < 2; k++) { const u = q(), t = q(), z = .74 + q() * .38, a = q() * 6.28; if (t > .5) continue; const v = spot(p.w / 2 + 3.7 + u ** 1.3 * 40, 3.5); if (!v || tier(this, v[3], v[4]) !== null) continue; const K = t < .37 ? 'pine' : 'young'; T[K].push([v[0], v[1] - .3, v[2], z, a]); ob(v[0], v[2], (K === 'pine' ? .3 : .2) * z, 'a tree'); }
      }
      if (A?.posts && i % 3 === 0) for (const [f, t, s] of A.posts) if (p.s > f * this.length && p.s < t * this.length) { const e = at(p, (p.w / 2 + 1.05) * s), y = this.surface(e[0] + ox, e[1] + oz).h; ob(e[0], e[1], .07, 'a guard post'); post(G, e[0], y, e[1], Math.atan2(p.dx, p.dz)); }
      const bd = stops.get(i);
      if (bd) {
        const o = p.w / 2 + 1.9, e = at(p, o), yaw = Math.atan2(-p.dx, -p.dz), m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.28), new THREE.MeshLambertMaterial({ map: bd, side: THREE.DoubleSide })); m.position.set(e[0], p.h + 3.1, e[1]); m.rotation.y = yaw; m.userData.own = true; c.g.add(m); ob(e[0], e[1], .08, 'a sign post');
        G.cyl(e[0] - p.dx * -.08, p.h - .3, e[1] - p.dz * -.08, .07, .07, 4, 0x8a8a8a, 6);
      }
      if (p.flags && i % 5 === 0) { // prayer flags over the pass
        const a = at(p, p.w / 2 + 2), b = at(R[i + 4], -p.w / 2 - 2), y = p.h + 6.5; for (const v of [a, b]) { ob(v[0], v[1], .07, 'a flag pole'); G.cyl(v[0], p.h - .4, v[1], .07, .05, 7.2, 0x7a6248, 5); }
        flags(thin, [a[0], y, a[1]], [b[0], y, b[1]], 1.25, rng(i));
      }
    }
    yield* furnish(this, c, rng(c.i * 517 + c.j * 131 + 9), CH, key(c.i, c.j), { G, thin, wire: lane, ob, lamps, bulbs, shine, around: [-1, 0, 1].flatMap(a => [-1, 0, 1].flatMap(b => this.pieces.get(key(c.i + a, c.j + b)) || [])) });
    for (const k in T) if (k === 'bush') this.inst(c, this.proto[k], T[k], this.mat.leaf); else this.grove(c, k, T[k]); yield* this.weld(c); this.lod(c);
    c.g.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; }); // scenery never moves
    this.mesh(c, G, this.mat.plain, true); this.mesh(c, S, this.mat.stone, true); this.mesh(c, thin, this.mat.thin, false, false); this.mesh(c, bulbs, this.mat.bulb, false, false);
    for (const L of [wire, lane]) if (L.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const l = new THREE.LineSegments(g, this.mat.wire); l.userData.own = true; l.userData[L === lane ? 'close' : 'fine'] = true; c.g.add(l); }
    shine.pack(); for (const l of c.wallLamps || []) lamps.push(...l);
    if (lamps.length) { const g = new THREE.BufferGeometry(); const P = [], K = [], k = new THREE.Color(); for (let i = 0; i < lamps.length; i += 4) { P.push(lamps[i], lamps[i + 1], lamps[i + 2]); k.set(lamps[i + 3]).toArray(K, K.length); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); const l = new THREE.Points(g, this.mat.lamp); l.userData.own = true; c.g.add(l); }
    this.lod(c);
  }
  hide() { this.queue.length = 0; this.lc = null; for (const c of this.chunks.values()) { c.g.traverse(o => { if (o.userData.own) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.scene.remove(c.g); } this.chunks.clear(); if (this.farMesh) this.farMesh.visible = false; }
  nearestIndex(x, z) { let b = 0, d = 1e12; this.route.forEach((p, i) => { const e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < d) { d = e; b = i; } }); return b; }
  makeBoards() {
    if (this.trail) { const m = new Map(), L = this.route.length; for (const [en, np, f] of this.trail.boards) { const i = Math.round(f * L); m.set(i, boardTex(np, en)); for (let k = i + 4; k < i + 20 && k < L; k++) this.route[k].flags = true; } return m; }
    const m = new Map(), name = n => this.places.find(p => p[0] === n);
    for (const [en, np] of [['Swayambhu', 'स्वयम्भू'], ['Kalanki', 'कलंकी'], ['Naya Naikap', 'नैकाप'], ['Nagdhunga Pass', 'नागढुंगा'], ['Naubise', 'नौबिसे'], ['Dhunibesi', 'धुनीबेंसी']]) { const p = name(en); if (p) m.set(Math.max(4, this.nearestIndex(p[1], p[2]) - 22), boardTex(np, en)); }
    const f = name('Nagdhunga Pass'), k = this.nearestIndex(f[1], f[2]); for (let i = k - 26; i < k + 26; i++) this.route[i].flags = true;
    return m;
  }
}
