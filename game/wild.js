// Wild country: tall pines, ferns and grass, rock walls and boulders, running water, and shafts of low sun between the trees.
import * as THREE from 'three';
import { ATLAS } from './photo.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hash = (...a) => { let h = 2166136261; for (const v of a) h = Math.imul(h ^ (v * 7919 + 0x9e37 | 0), 16777619) ^ (h >>> 13); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

// ---- trees ----
// A trunk with real bark: every 2.2 m of height is one length of the photo, laid back to back so no seam shows. bend: how far it wanders from upright.
export function trunk(g, H, r0, bend = 0, col = 0xffffff, seg = 8) {
  const [a, b, c, d] = ATLAS.trunk, C = new THREE.Color(col), rows = Math.ceil(H / 2.2), at = h => [bend * Math.sin(h / 8.3), bend * .7 * (Math.cos(h / 6.1) - 1)], rad = h => r0 * Math.pow(Math.max(0, 1 - h / (H + .6)), .72) + r0 * .55 * Math.exp(-h / .42) + .012; let last = null;
  for (let i = -1; i <= rows; i++) { const h = i < 0 ? 0 : i ? i * 2.2 : .5, y = Math.min(H, h), [x, z] = at(y), u = i < 0 ? .22 : Math.abs(i % 2), k = .62 + .5 * Math.min(1, .3 + y / 6), row = []; if (h - y > 2.19) break;
    for (let j = 0; j <= seg; j++) { const t = j / seg * 6.28319, n = Math.sin(t), m = Math.cos(t), r = rad(y) * (1 + .07 * Math.sin(j * 2.4 + i)); row.push(g.vert(x + n * r, y - (i < 0 ? .3 : 0), z + m * r, n, .12, m, C.r * k, C.g * k, C.b * k, a + (c - a) * u, b + (d - b) * j / seg)); }
    if (last) for (let j = 0; j < seg; j++) g.i.push(last[j], last[j + 1], row[j + 1], last[j], row[j + 1], row[j]); last = row; }
  return at;
}
// A dead branch, broken off short
function stub(g, x, y, z, a, len, up, r = .026) {
  const [u0, v0, u1, v1] = ATLAS.trunk, dx = Math.sin(a), dz = Math.cos(a), px = dz, pz = -dx, ring = (t, q) => [0, 1, 2].map(i => { const w = i * 2.094, s = Math.cos(w) * q, k = Math.sin(w) * q; return g.vert(x + dx * t * len + px * s, y + up * t * len + k, z + dz * t * len + pz * s, px * Math.cos(w), Math.sin(w), pz * Math.cos(w), .42, .37, .34, u0 + (u1 - u0) * t * .5, v0 + (v1 - v0) * i / 3); }), A = ring(0, r), B = ring(1, r * .35);
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; g.i.push(A[i], B[i], B[j], A[i], B[j], A[j]); }
}
// A pine bough: two rows of needles folded along the stem like a half-open book, hanging and then lifting at the tip, so it has body from every side
function spray(g, [ua, va, uc, vd], y, r, a, dip, w, col, x0, z0, fold) {
  const C = new THREE.Color(col), sx = Math.sin(a), cz = Math.cos(a), id = [];
  for (const t of [0, .52, 1]) for (const e of [-1, 0, 1]) { const o = t * r, q = e * w / 2 * Math.cos(fold), px = x0 + sx * o + cz * q, pz = z0 + cz * o - sx * q, py = y - dip * o + .26 * r * t * t - .08 * r + Math.abs(e) * w / 2 * Math.sin(fold), n = V.set(px - x0, py - y + 1.4, pz - z0).normalize(); n.y += .35; n.normalize(); const k = e ? 1 : .82; id.push(g.vert(px, py, pz, n.x, n.y, n.z, C.r * k, C.g * k, C.b * k, ua + (uc - ua) * (e + 1) / 2, vd + (va - vd) * t)); }
  for (const j of [0, 1, 3, 4]) g.i.push(id[j], id[j + 3], id[j + 4], id[j], id[j + 4], id[j + 1]);
}
// H height, base: where the crown begins, w: half its width
export function tallPine(g, R, H, base, w, r0) {
  const at = trunk(g, H, r0, .32, 0xd8c8b6), tiers = Math.round((H - base) / 1.02);
  for (let i = 0, n = Math.round(base * 1.15); i < n; i++) { const y = 1.9 + (base - 1.4) * (i + R() * .7) / n, [x, z] = at(y); stub(g, x, y, z, i * 2.4 + R(), .45 + R() * 1.1, .12 - R() * .3); }
  for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y = base + t * (H - base - .5), r = w * Math.min(1, .6 + t * 1.6) * Math.pow(1 - t, .62) + .55, [x, z] = at(y), n = i > tiers - 3 ? 3 : R() < .3 ? 3 : 4;
    for (let k = 0; k < n; k++) spray(g, ATLAS.pine, y + R() * 1.1 - .5, r * (.7 + R() * .58), k / n * 6.283 + i * 1.17 + R() * .8, .46 - t * .85 + (R() - .5) * .5, r * (.86 + R() * .28), [0xe4e4cf, 0xffffff, 0xcfd6c2][(k + i) % 3], x, z, (k + i) % 3 ? .5 : -.35); }
}
// Low plants: a few upright cards crossing each other, lit from above like the ground they stand on
export const tuft = (g, card, uv, n, w, h, lean, cols, spread = .12) => { for (let i = 0; i < n; i++) { const a = i / n * 3.1416 + .3, s = i % 2 ? 1 : -1; card(g, uv, Math.sin(a * 2) * spread, h * .47, Math.cos(a * 2) * spread, w, h, lean * s, a, 0, cols[i % cols.length], 0, -1.2, 0, 1.4); } };

// ---- rock ----
// Boulders are balls cut by a dozen planes, which leaves the flat faces and hard edges of broken stone
const BALL = [1, 2].map(d => new THREE.IcosahedronGeometry(1, d)), V = new THREE.Vector3(), V3 = new THREE.Vector3();
export function boulder(g, x, y, z, a, b, c, seed, col, fine) {
  const o = BALL[fine ? 1 : 0].clone(), p = o.attributes.position, cuts = Array.from({ length: 11 }, (_, i) => { const u = hash(seed, i, 1) * 2 - 1, t = hash(seed, i, 2) * 6.283, r = Math.sqrt(1 - u * u); return [r * Math.cos(t), u, r * Math.sin(t), .55 + hash(seed, i, 3) * .34]; });
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); let k = 1; for (const [m, n, q, d] of cuts) { const s = V.x * m + V.y * n + V.z * q; if (s > d) k = Math.min(k, d / s); } k *= 1 + .05 * Math.sin(V.x * 5 + seed) * Math.sin(V.z * 6 + V.y * 4); p.setXYZ(i, V.x * k, V.y * k, V.z * k); }
  o.computeVertexNormals(); const n0 = g.c.length; g.add(o, col, new THREE.Matrix4().makeRotationY(seed * 1.9).scale(V.set(a, b, c)).setPosition(x, y, z));
  for (let i = n0, j = g.p.length - (g.c.length - n0) + 1; i < g.c.length; i += 3, j += 3) { const k = .55 + .5 * sstep(-.55, .5, (g.p[j] - y) / b); g.c[i] *= k; g.c[i + 1] *= k; g.c[i + 2] *= k; } // darker where it sits in the soil
}
const STONE = { arid: [[.6, .4, .235], [.53, .335, .19], [.67, .49, .31], [.44, .27, .165], [.6, .47, .34]], wood: [[.27, .23, .18], [.24, .215, .18], [.31, .265, .21], [.255, .205, .15], [.285, .26, .23]] };
export const stoneCol = (arid, r) => new THREE.Color(...STONE[arid ? 'arid' : 'wood'][r * 5 | 0]);
// How far one layer of broken rock stands back at (s, y). Every piece has its own size, turn and tilt; where two meet there is a sharp notch.
// Returns [setback, number of the piece].
const pieces = new Map(); // the pieces of each layer, worked out once
function chunks(seed, s, y, cw, ch, amp) {
  const i0 = Math.floor(s / cw), j0 = Math.floor(y / ch); let d = 9e9, id = 0, L = pieces.get(seed); if (!L) pieces.set(seed, L = new Map());
  for (let i = i0 - 1; i < i0 + 2; i++) for (let j = j0 - 1; j < j0 + 2; j++) {
    const key = i * 512 + j; let c = L.get(key); if (!c) { const h = hash(seed, i, j), a = (h * 31.7 % 1 - .5) * 1.5; L.set(key, c = [i + .5 + (h - .5) * .8, j + .5 + (h * 7.13 % 1 - .5) * .8, Math.cos(a), Math.sin(a), h * 97.3 % 1, (h * 53.9 % 1 - .5) * 1.1, (h * 71.1 % 1 - .2) * .9, h]); }
    const x = s / cw - c[0], v = y / ch - c[1], p = Math.abs(x * c[2] + v * c[3]), q = Math.abs(v * c[2] - x * c[3]), e = amp * (c[4] + x * c[5] + v * c[6] + Math.max(0, Math.max(p, q * .9, (p + q) * .72) - .34) * 2.1); if (e < d) { d = e; id = c[7]; }
  }
  return [d, id];
}
// Rock walls beside the road: one broken face, big masses with smaller pieces in them, a few ledges, and an uneven top.
// crags: [from, to, side, height, gap to the road, depth of the foot below the road]. Built in the pieces of 64 m the road is built in.
export function* crags(w, S, ob, s0, ox, oz) {
  const T = w.trail, R = w.route, L = w.length, e0 = R[s0].s, e1 = R[Math.min(s0 + 16, R.length - 1)].s;
  let id = -1; for (const [f0, f1, side, h, gap, foot = .5] of T.crags || []) { id++; // rests between rows of points, so the ride stays smooth while it is built
    const a = f0 * L, b = f1 * L; if (b < e0 || a > e1) continue; const seed = id * 31 + 7, arid = !!T.pal.arid, memo = new Map(), P0 = s => { const k = Math.round(s * 4); let p = memo.get(k); if (!p) memo.set(k, p = w.along(clamp(s, 0, L - .1))); return p; };
    const big = gap > 20 ? 2 : 1, face = s => P0(s).w / 2 + gap + 2.4 + 1.7 * Math.sin(s / 17 + seed) + .9 * Math.sin(s / 6.3 + seed * 3);
    const top = s => { const k = sstep(a, a + 24, s) * (1 - sstep(b - 24, b, s)); return h * (.86 + .1 * Math.sin(s / (23 * big) + seed) + .2 * (.5 - Math.min(1.2, chunks(seed + 3, s, 0, 7 * big, 9, 1)[0])) + .05 * Math.sin(s / (2.1 * big) + seed)) * k - 1.8 * (1 - k); };
    const pt = (s, d, y) => { const p = P0(s), o = (face(s) + d) * side; return [p.x + p.dz * o - ox, p.h - foot + y, p.z - p.dx * o - oz]; };
    const back = (s, y) => { const A = chunks(seed, s, y + 40, 8 * big, 6 * big, 2.1 * big), B = chunks(seed + 1, s, y + 40, 2.7 * big, 2 * big, .6 * big), l = (y + Math.sin(s / 13 + seed)) / (3.7 * big), n = Math.floor(l); return [A[0] + B[0] + Math.max(0, y) * .1 + (n + sstep(.78, .98, l - n)) * .55 * big * (y > 0 ? 1 : 0), A[1], B[1]]; };
    // a net of points laid over the face, finer where the road is near
    const ds = .74 * big, i0 = Math.max(Math.ceil(a / ds), Math.floor(e0 / ds)), i1 = Math.min(Math.floor(b / ds), Math.floor(e1 / ds)), rows = Math.ceil((h + 1.6) / (.68 * big)), net = [];
    for (let i = i0 - 1; i <= i1 + 1; i++) { const s = i * ds, H = top(s), c = []; for (let j = 0; j <= rows; j++) { const y = -1.6 + (H + 1.6) * j / rows, m = s + (hash(seed, i, j, 1) - .5) * .24 * ds, [d, A, B] = back(m, y), u = j / rows; c.push([m, d + (u > .86 ? (u - .86) * 9 * big : 0), y, A, B]); } net.push(c); if (i % 6 === 0) yield; }
    const n = net.length, shade = (i, j) => { const c = net[i], d = c[j][1], q = (net[Math.max(0, i - 1)][j][1] + net[Math.min(n - 1, i + 1)][j][1] + c[Math.max(0, j - 1)][1] + c[Math.min(rows, j + 1)][1]) / 4; return clamp(.92 + (q - d) * .75 / big, .42, 1.2) * (.68 + .32 * sstep(-.6, 1.8, c[j][2])); };
    const C = new THREE.Color(), C2 = new THREE.Color(), dust = new THREE.Color(...(arid ? [.66, .52, .36] : [.27, .25, .19]));
    const put = (V, K, N) => { if (side < 0) { V.reverse(); K.reverse(); N?.reverse(); } const [A, B, D] = V, m = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).cross(V3.set(D[0] - A[0], D[1] - A[1], D[2] - A[2])).normalize(), id = V.map((p, t) => { const v = N ? N[t] : m, x = m.x + v.x * 1.5, y = m.y + v.y * 1.5, z = m.z + v.z * 1.5, l = Math.hypot(x, y, z) || 1; return S.vert(p[0], p[1], p[2], x / l, y / l, z / l, C.r * K[t], C.g * K[t], C.b * K[t]); }); S.i.push(...id); };
    const at = net.map(c => c.map(p => pt(p[0], p[1], p[2]))), nor = at.map((c, i) => c.map((_, j) => { const a = at[Math.max(0, i - 1)][j], b = at[Math.min(n - 1, i + 1)][j], d = c[Math.max(0, j - 1)], e = c[Math.min(rows, j + 1)]; return new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(V3.set(e[0] - d[0], e[1] - d[1], e[2] - d[2])).normalize().multiplyScalar(side); })); // edges are worn: half flat, half rounded
    yield; for (let i = 1; i < n - 2; i++) { if (i % 6 === 0) yield;
      for (let j = 0; j < rows; j++) { const A = net[i][j], B = net[i + 1][j], D = net[i][j + 1], E = net[i + 1][j + 1], a1 = at[i][j], b1 = at[i + 1][j], d1 = at[i][j + 1], e2 = at[i + 1][j + 1], na = nor[i][j], nb = nor[i + 1][j], nd = nor[i][j + 1], ne = nor[i + 1][j + 1], sa = shade(i, j), sb = shade(i + 1, j), sd = shade(i, j + 1), se = shade(i + 1, j + 1);
        C.copy(stoneCol(arid, (A[3] * .75 + A[4] * .25) % 1)).lerp(C2.copy(stoneCol(arid, A[4])), .35).lerp(dust, .55 * (1 - sstep(-.2, 1.6, A[2] + A[4])));
        if (Math.abs(A[1] - E[1]) < Math.abs(B[1] - D[1])) { put([a1, b1, e2], [sa, sb, se], [na, nb, ne]); put([a1, e2, d1], [sa, se, sd], [na, ne, nd]); } else { put([a1, b1, d1], [sa, sb, sd], [na, nb, nd]); put([b1, e2, d1], [sb, se, sd], [nb, ne, nd]); } }
      // the ground above, running back into the hill
      const A = net[i][rows], B = net[i + 1][rows], over = [[3 * big, .5], [12 * big, .7], [17 * big, -99]]; let p = pt(A[0], A[1], A[2]), r = pt(B[0], B[1], B[2]); C.copy(stoneCol(arid, A[3])).lerp(dust, .6);
      for (const [d, y] of over) { const P = pt(A[0], A[1] + d, y < -9 ? -3 : A[2] + y * hash(seed, i, 41)), Q = pt(B[0], B[1] + d, y < -9 ? -3 : B[2] + y * hash(seed, i + 1, 41)); put([p, r, Q], [1, 1, .95]); put([p, Q, P], [1, .95, .95]); p = P; r = Q; }
      if (hash(seed, i, 44) > .8 && A[2] > 2) { const z = (.3 + hash(seed, i, 45) * .9) * big, q = pt(A[0], A[1] + .8 * big, A[2]); boulder(S, q[0], q[1] + z * .15, q[2], z, z * .7, z * .85, i + seed, stoneCol(arid, hash(seed, i, 46)), false); }
    }
    // Broken rock at the foot of the wall
    const near = gap < 20; for (let s = Math.ceil(e0 / 1.7) * 1.7, i = Math.round(s / 1.7); s < e1; s += 1.7, i++) { if (s < a + 6 || s > b - 6) continue; if (i % 4 === 0) yield;
      if (near && i % 2 === 0) { const q = pt(s, 1.7, 0); ob(q[0], q[2], 1.75, 'the rock wall'); }
      const r = hash(seed, i, 21), z = .1 + .95 * r ** 3.2, d = 1.1 - hash(seed, i, 22) * Math.max(1, gap - 1) * (z > .5 ? .5 : 1), q = pt(s + hash(seed, i, 23), d, 0), gy = near ? w.meshAt(q[0] + ox, q[2] + oz) : q[1] + .3; if (near && z > .3) ob(q[0], q[2], z * .75, 'a boulder');
      boulder(S, q[0], gy + z * .22, q[2], z, z * .72, z * .85, i + seed, stoneCol(arid, hash(seed, i, 24)), z > .45); }
  }
}
// Roadside post: white with a black band and a reflector that faces the traffic
export function post(G, x, y, z, yaw) {
  const m = G.m; G.m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z); G.box(0, .42, 0, .13, 1.04, .1, 0xeceae2, .96, .9); G.box(0, .74, 0, .134, .2, .104, 0x17181a); G.box(0, .955, 0, .136, .03, .108, 0xd9d6cc); for (const s of [-1, 1]) G.box(0, .74, s * .053, .055, .13, .012, 0xffb21e); G.m = m;
}

// ---- low sun between the trees: long soft beams that hang in the air, seen best when looking towards the sun ----
export function shafts(scene, sky) {
  const N = 26, R = 40, g = new THREE.InstancedBufferGeometry(), sd = new Float32Array(N * 4).map(() => Math.random()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('sd', new THREE.InstancedBufferAttribute(sd, 4)); g.instanceCount = N;
  const u = { sunD: sky.sunD, sunC: sky.sunC, t: sky.t, amt: { value: 0 }, y0: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 sd;uniform vec3 sunD;uniform float t,amt,y0;varying vec2 q;varying float a;void main(){
      vec2 c=mod(sd.xy*${(R * 2).toFixed(1)}-cameraPosition.xz,${(R * 2).toFixed(1)})-${R.toFixed(1)};vec3 foot=vec3(cameraPosition.x+c.x,y0-.5,cameraPosition.z+c.y),dir=normalize(vec3(sunD.x,max(sunD.y,.3),sunD.z));
      float len=20.+14.*sd.z,w=.35+1.5*sd.w*sd.w;vec3 p=foot+dir*len*position.y,v=p-cameraPosition,side=normalize(cross(dir,normalize(v)));p+=side*position.x*w*(1.+position.y*.6);
      q=vec2(position.x,position.y);float d=length(c);vec3 mid=normalize(foot+dir*len*.4-cameraPosition);a=amt*(.16+1.2*pow(max(0.,dot(mid,dir)),3.))*smoothstep(${R.toFixed(1)},${(R * .7).toFixed(1)},d)*smoothstep(5.,13.,d)*(.55+.45*sin(t*.35+sd.x*40.))*(.35+.65*sd.y);
      gl_Position=a<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 sunC;varying vec2 q;varying float a;void main(){float x=1.-q.x*q.x,k=a*x*x*(.72+.28*cos(q.x*9.+a*30.))*smoothstep(0.,.16,q.y)*smoothstep(1.,.45,q.y);gl_FragColor=vec4(sunC*k,1.);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m); return { m, u };
}
