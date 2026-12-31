// A gloved hand in one smooth skin with bones in every finger, so it can hold the grip, reach for a lever and pull it.
// Built as a right hand: +x towards the middle of the handlebar, +y up, +z forward, grip along x through the origin.
import * as THREE from 'three';
import { tex } from './photo.js';

const GRIP = .0192, F = [ // knuckle position, the three bone lengths, thickness: index, middle, ring, little finger
  { m: [.0315, .0345, .011], l: [.045, .028, .024], r: .0098 }, { m: [.0095, .037, .0135], l: [.049, .031, .025], r: .0101 }, { m: [-.0125, .036, .0105], l: [.046, .029, .024], r: .0096 }, { m: [-.033, .031, .004], l: [.037, .022, .021], r: .0087 }];
const mix = (a, b, t) => a + (b - a) * t, sat = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const cap = (p, a, b, r0, r1) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = p[0] - a[0], Y = p[1] - a[1], Z = p[2] - a[2], t = sat((X * x + Y * y + Z * z) / (x * x + y * y + z * z)); return Math.hypot(X - x * t, Y - y * t, Z - z * t) - mix(r0, r1, t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const THUMB = [[.03, .012, -.03], [.0475, -.014, -.026], [.0475, -.031, -.004], [.037, -.0315, .015]];

function field(p) {
  let palm = cap([p[0], (p[1] - .027) * 1.3 + .027, p[2]], [0, .027, -.066], [0, .031, -.125], .0275, .027);
  for (const f of F) { palm = smin(palm, cap(p, [f.m[0] * .6, .029, -.066], [f.m[0], f.m[1] - .0015, f.m[2]], .0125, f.r + .0018), .016); palm = smin(palm, cap(p, [f.m[0] * .55, .014, -.06], [f.m[0] * .95, .021, -.012], .0125, .0095), .016); }
  palm = smin(palm, cap(p, [.014, .014, -.06], THUMB[0], .0185, .0155), .02); let th = 1; for (let i = 0; i < 3; i++) th = smin(th, cap(p, THUMB[i], THUMB[i + 1], [.0145, .0118, .0106][i], [.0118, .0106, .0092][i]), .004); palm = smin(palm, th, .01);
  let fin = 1; for (const f of F) { const [x, y, z] = f.m, L = f.l[0] + f.l[1] + f.l[2], t = p[2] - z; let d = cap(p, [x, y, z], [x, y - .001, z + L - f.r * .6], f.r, f.r * .82); if (d < .01) { for (const j of [f.l[0], f.l[0] + f.l[1]]) d += .0011 * Math.exp(-(((t - j) / .0022) ** 2)) - .0009 * Math.exp(-(((t - j) / .008) ** 2)); d -= .0016 * Math.exp(-(((t - f.l[0] * .5) / .011) ** 2)) * sat((p[1] - y) / f.r); } fin = Math.min(fin, d); } // joint creases, and a soft pad on the back of each finger
  for (const f of F) palm = smin(palm, Math.hypot(p[0] - f.m[0], p[1] - f.m[1] - .0012, p[2] - f.m[2] + .002) - f.r - .0008, .012);
  return smin(palm, fin, .0085) - .00035 * Math.sin(p[0] * 210 + p[2] * 90) * Math.sin(p[2] * 260 - p[0] * 60) * sat(-p[2] * 40);
}

// Surface nets: turns the field into an even mesh
function skinMesh() {
  const S = .0024, lo = [-.052, -.05, -.118], N = [Math.ceil(.118 / S), Math.ceil(.112 / S), Math.ceil(.252 / S)], [A, B, C] = N, V = new Float32Array(A * B * C), at = (i, j, k) => i + A * (j + B * k), p = [0, 0, 0];
  // Blocks well inside or outside the hand are filled in one go
  for (let K = 0; K < C; K += 5) for (let J = 0; J < B; J += 5) for (let I = 0; I < A; I += 5) { p[0] = lo[0] + (I + 2) * S; p[1] = lo[1] + (J + 2) * S; p[2] = lo[2] + (K + 2) * S; const d = field(p), far = Math.abs(d) > S * 5.2; for (let k = K; k < Math.min(C, K + 5); k++) for (let j = J; j < Math.min(B, J + 5); j++) for (let i = I; i < Math.min(A, I + 5); i++) { if (far) { V[at(i, j, k)] = d; continue; } p[0] = lo[0] + i * S; p[1] = lo[1] + j * S; p[2] = lo[2] + k * S; V[at(i, j, k)] = field(p); } }
  const id = new Int32Array(A * B * C).fill(-1), pos = [], ix = [], E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let k = 0; k < C - 1; k++) for (let j = 0; j < B - 1; j++) for (let i = 0; i < A - 1; i++) { const v = []; let n = 0; for (let c = 0; c < 8; c++) { const q = V[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(q); if (q < 0) n++; } if (!n || n === 8) continue; let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); m++; } id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / m) * S, lo[1] + (j + y / m) * S, lo[2] + (k + z / m) * S); }
  const D = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (let k = 1; k < C - 1; k++) for (let j = 1; j < B - 1; j++) for (let i = 1; i < A - 1; i++) for (let d = 0; d < 3; d++) { const a = V[at(i, j, k)] < 0, b = V[at(i + D[d][0], j + D[d][1], k + D[d][2])] < 0; if (a === b) continue; const u = D[(d + 1) % 3], w = D[(d + 2) % 3], q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => id[at(i - s * u[0] - t * w[0], j - s * u[1] - t * w[1], k - s * u[2] - t * w[2])]); if (q.some(v => v < 0)) continue; if (a) ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); else ix.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  const n = pos.length / 3, nor = [], uv = [], col = [], si = [], sw = [], e = .0012, g = new THREE.BufferGeometry(), c = new THREE.Color(), base = new THREE.Color(0x2e1e15), dark = new THREE.Color(0x130c08), pad = new THREE.Color(0x3b271b), band = new THREE.Color(0x120d0a), lace = new THREE.Color(0xb39a78);
  for (let i = 0; i < n; i++) {
    const P = pos.slice(i * 3, i * 3 + 3), dv = k => { const a = [...P], b = [...P]; a[k] += e; b[k] -= e; return field(a) - field(b); }, q = [dv(0), dv(1), dv(2)], l = Math.hypot(...q) || 1; nor.push(q[0] / l, q[1] / l, q[2] / l); uv.push(P[0] * 9, P[2] * 9 + P[1] * 6);
    let f = 0, bd = 1; F.forEach((o, k) => { const d = Math.abs(P[0] - o.m[0]); if (d < bd) { bd = d; f = k; } }); const o = F[f], t = P[2] - o.m[2], up = ss(.008, .02, P[1]), w1 = ss(-.009, .009, t) * up, w2 = ss(-.007, .007, t - o.l[0]) * up, w3 = ss(-.006, .006, t - o.l[0] - o.l[1]) * up, b = 1 + f * 3; si.push(0, b, b + 1, b + 2); sw.push(1 - w1, w1 - w2, w2 - w3, w3);
    c.copy(base); const top = ss(.1, .75, q[1] / l), side = Math.abs(P[0] - o.m[0]) / o.r; if (t > .004) { c.lerp(dark, (1 - top) * .7); for (const j of [o.l[0], o.l[0] + o.l[1]]) c.lerp(dark, .75 * Math.exp(-(((t - j) / .0028) ** 2))); if (side < .62 && t > .012 && t < o.l[0] - .009) c.lerp(pad, top * .8); } else { const kn = Math.hypot(P[0] - o.m[0], (P[2] - o.m[2] + .002) * .9) / (o.r * 1.02); c.lerp(pad, top * (1 - ss(.75, .95, kn)) * .9); c.lerp(dark, top * Math.exp(-(((kn - 1.02) / .1) ** 2)) * .7); if (P[2] < -.07 && P[2] > -.094) c.lerp(band, .9); if (P[2] < -.094) c.lerp(dark, .3); } if (P[2] < -.008 && P[2] > -.066) for (const sx of [.0205, -.0015, -.0227]) { const x = sx * (1 + (P[2] + .008) * 3), w = Math.abs(P[0] - x); c.lerp(dark, top * .7 * Math.exp(-((w / .0016) ** 2))); if (w > .0014 && w < .0036 && (P[2] * 1000 % 6 + 6) % 6 < 3.2) c.lerp(lace, top * .2); } col.push(c.r, c.g, c.b);
  }
  for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3], ['skinWeight', sw, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(ix); return g;
}

// Angles of the three finger bones, measured from straight ahead, downwards
const wrap = f => { let y = f.m[1], z = f.m[2]; const R = GRIP + f.r; return f.l.map((L, i) => { const d = Math.hypot(y, z), rr = R * (i === 2 ? .97 : 1), a = (d * d + L * L - rr * rr) / (2 * d * L), t = Math.acos(Math.max(-1, Math.min(1, a))), A = Math.atan2(y, -z) - t; y -= Math.sin(A) * L; z += Math.cos(A) * L; return A; }); };
const WRAP = F.map(wrap), COVER = [[.12, .5, 1.5], [.15, .58, 1.6]], PULL = [[.25, 1.2, 2.1], [.3, 1.26, 2.2]];
let geo = null, mat = null;
export const sculpt = () => { geo ||= skinMesh(); }; // slow, so it is done while the map is still on its way
export function buildHand() {
  geo ||= skinMesh(); mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: 0, normalMap: tex.leather_n || null, normalScale: new THREE.Vector2(.9, .9) });
  const g = new THREE.Group(), m = new THREE.SkinnedMesh(geo, mat), root = new THREE.Bone(), bones = [root], fing = F.map(f => { let p = root; return f.l.map((L, j) => { const b = new THREE.Bone(); if (j) b.position.set(0, 0, f.l[j - 1]); else b.position.set(...f.m); p.add(b); bones.push(b); return p = b; }); });
  m.add(root); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.castShadow = true; m.frustumCulled = false; g.add(m);
  // reach 0 = all fingers round the grip, 1 = two fingers on the lever; pull 0..1 = how far the lever is squeezed
  const set = (reach, pull, tight = 0, open = 0) => fing.forEach((b, i) => { let was = 0; for (let j = 0; j < 3; j++) { let a = WRAP[i][j] - (i > 1 ? 0 : 0) + tight * .03 * j; if (i < 2 && reach > 0) { const lift = Math.sin(Math.min(1, reach) * Math.PI) * -.1; a = mix(a, mix(COVER[i][j], PULL[i][j], pull), reach) + lift * (j ? 1 : .6); } a *= 1 - open * .86; b[j].rotation.x = a - was; was = a; } }); set(0, 0);
  return { g, set, mat };
}
