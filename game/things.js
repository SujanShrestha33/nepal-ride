// Things standing on footpaths and along gallis: crates, sacks, stools, pots, gas cylinders, drums, scooters, bollards.
// Light ones are knocked over and fly; heavy ones hit back. Only those close to the rider are drawn.
import * as THREE from 'three';
import { parked } from './vehicles.js'; import { Geo, loft } from './geo.js'; import { flags } from './village.js'; import { spots } from './light.js'; import { lampPool } from './city.js';

// r: size for collisions, kg: weight (0 = fixed to the ground), h: height of the middle, name: for the crash message, snd: sound
export const KIND = {
  tomato: { r: .3, kg: 14, h: .16, snd: 'wood' }, cabbage: { r: .3, kg: 16, h: .16, snd: 'wood' }, sack: { r: .25, kg: 28, h: .27, name: 'a sack', snd: 'soft' }, stool: { r: .19, kg: 1.5, h: .2, snd: 'plastic' }, bucket: { r: .17, kg: 1.2, h: .15, snd: 'plastic' },
  trash: { r: .36, kg: 5, h: .2, snd: 'soft' }, crates: { r: .28, kg: 7, h: .32, snd: 'plastic' }, board: { r: .24, kg: 6, h: .42, snd: 'wood' }, tyres: { r: .33, kg: 24, h: .3, name: 'a stack of tyres', snd: 'soft' },
  bricks: { r: .42, kg: 0, h: .25, name: 'a pile of bricks', snd: 'clay' }, sand: { r: .62, kg: 0, h: .2, name: 'a heap of sand', snd: 'soft' }, cart: { r: .55, kg: 95, h: .5, name: 'a fruit cart', snd: 'wood' },
  pot: { r: .2, kg: 9, h: .16, name: 'a plant pot', snd: 'clay' }, gas: { r: .18, kg: 30, h: .3, name: 'a gas cylinder', snd: 'metal' }, drum: { r: .3, kg: 18, h: .42, name: 'a drum', snd: 'metal' }, scooter: { r: .5, kg: 105, h: .4, name: 'a parked scooter', snd: 'metal' }, bollard: { r: .13, kg: 0, h: .4, name: 'a bollard', snd: 'soft' },
};
const N = 24; // most of one kind on show at once
function shapes() {
  const O = {}, G = k => O[k] = new Geo(), ball = new THREE.IcosahedronGeometry(1, 1), low = new THREE.IcosahedronGeometry(1, 0), m = new THREE.Matrix4(), put = (g, s, x, y, z, c, geo = low, sy = s) => g.add(geo, c, m.makeScale(s, sy, s).setPosition(x, y, z));
  const crate = (g, col, veg, size) => {
    g.box(0, .02, 0, .54, .04, .38, 0x4a3a2a); for (const e of [-1, 1]) { for (const y of [.08, .17, .26]) { g.box(0, y, e * .185, .54, .065, .02, col); g.box(e * .265, y, 0, .02, .065, .36, col); } for (const f of [-1, 1]) g.box(e * .25, .15, f * .17, .035, .3, .035, 0x6d5337); }
    g.box(0, .16, 0, .5, .16, .34, 0x2e2118); for (let i = 0; i < 15; i++) put(g, size * (.9 + i * 7 % 5 * .05), (i % 5 - 2) * .1, .25 + (i * 3 % 4) * .014, ((i / 5 | 0) - 1) * .11, veg[i % veg.length]);
  };
  crate(G('tomato'), 0xb58a57, [0xb8291c, 0xc93a22, 0xa3221a], .055); crate(G('cabbage'), 0x9c7447, [0x86a65a, 0xa9bf7c, 0x6f9348], .066);
  let g = G('sack'); g.box(0, .2, 0, .42, .4, .32, 0xcdbf9c, 1.08, 1.12); g.box(0, .46, 0, .455, .12, .36, 0xd9ccaa, .82, .8); g.box(0, .525, 0, .33, .03, .25, 0x8d6b3d, .7, .7); g.box(0, .27, .175, .24, .16, .012, 0x3c7a4a);
  g = G('stool'); g.box(0, .39, 0, .3, .03, .3, 0xffffff, .94, .94); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * .125, .19, b * .125, .05, .38, .05, 0xe9e9e9, .7, .7); g.box(0, .15, .13, .22, .025, .02, 0xe0e0e0); g.box(0, .15, -.13, .22, .025, .02, 0xe0e0e0);
  g = G('bucket'); g.cyl(0, 0, 0, .115, .155, .27, 0xffffff, 12); g.cyl(0, .255, 0, .168, .168, .02, 0xe8e8e8, 12); g.cyl(0, .272, 0, .14, .14, .005, 0x26343c, 12);
  g = G('pot'); g.cyl(0, 0, 0, .11, .165, .24, 0xa9552f, 11); g.cyl(0, .24, 0, .185, .185, .045, 0xb9633a, 11); g.cyl(0, .27, 0, .15, .15, .018, 0x3a2a1d, 9); for (const [x, y, z, s] of [[0, .42, 0, .15], [.09, .37, .05, .1], [-.08, .38, -.06, .11]]) put(g, s, x, y, z, 0x4d7434, ball); for (let i = 0; i < 8; i++) { const a = i * 2.4; put(g, .033, Math.cos(a) * .13, .43 + (i % 3) * .05, Math.sin(a) * .13, i % 3 ? 0xf08a1c : 0xe8b820); }
  g = G('gas'); g.cyl(0, 0, 0, .13, .13, .05, 0x8a1b16, 12); g.cyl(0, .05, 0, .11, .165, .06, 0xb3261d, 12); g.cyl(0, .11, 0, .165, .165, .36, 0xbf2a20, 12); g.cyl(0, .285, 0, .168, .168, .012, 0x8a1b16, 12); g.cyl(0, .47, 0, .165, .06, .09, 0xb3261d, 12); g.cyl(0, .55, 0, .022, .022, .06, 0xb99544, 6); for (let i = 0; i < 3; i++) { const a = i * 2.09; g.box(Math.cos(a) * .085, .6, Math.sin(a) * .085, .035, .13, .035, 0x8a1b16); } g.cyl(0, .655, 0, .1, .1, .015, 0x8a1b16, 10);
  g = G('drum'); g.cyl(0, 0, 0, .28, .28, .84, 0x3d6382, 14); for (const y of [0, .27, .55, .81]) g.cyl(0, y, 0, .292, .292, .03, 0x6d7d86, 14); g.cyl(0, .841, 0, .262, .262, .006, 0x57412f, 14);
  g = G('trash'); for (const [x, y, z, s, c] of [[0, .17, 0, .24, 0x17181b], [.24, .13, .1, .18, 0x24272c], [-.2, .14, .14, .19, 0x3a5674], [.02, .13, -.24, .18, 0xc9c4b8]]) { put(g, s, x, y, z, c, ball, s * .85); g.cyl(x, y + s * .68, z, .035, .06, .07, c, 6); } for (const [x, z, c] of [[.4, -.12, 0xd8d2c4], [-.38, -.1, 0xb8322b], [.3, .34, 0x8a6a42], [-.12, .4, 0xe6b73a]]) g.box(x, .015, z, .13, .02, .09, c);
  g = G('crates'); for (const [y, c, a] of [[0, 0x35587a, 0], [.3, 0x8c3b33, .02]]) { for (const e of [-1, 1]) { for (const h of [.05, .15, .25]) { g.box(a, y + h, e * .15, .46, .07, .02, c); g.box(a + e * .22, y + h, 0, .02, .07, .3, c); } } g.box(a, y + .03, 0, .44, .03, .3, c); for (let i = 0; i < 12; i++) g.cyl(a + (i % 4 - 1.5) * .105, y + .05, ((i / 4 | 0) - 1) * .09, .034, .034, .2, i % 3 ? 0x2f4a2c : 0x5a3318, 6); }
  g = G('board'); for (const e of [-1, 1]) { g.m = new THREE.Matrix4().makeRotationX(e * -.2).setPosition(0, .42, e * .085); g.box(0, 0, 0, .52, .84, .025, 0x6b4a2c); g.box(0, .03, e * .016, .46, .72, .01, e > 0 ? 0xe9dfc4 : 0x24513a); g.box(0, .27, e * .024, .38, .12, .006, 0xb3261d); for (let i = 0; i < 4; i++) g.box(-.03 + (i % 2) * .03, .1 - i * .09, e * .024, .3 - (i % 3) * .05, .028, .006, e > 0 ? 0x2a2a2a : 0xe8e4d8); } g.m = null;
  g = G('tyres'); for (let i = 0; i < 3; i++) g.add(new THREE.TorusGeometry(.23, .085, 8, 18).rotateX(Math.PI / 2), [0x1b1b1c, 0x232324, 0x1e1d1c][i], m.makeTranslation((i - 1) * .03, .09 + i * .165, (i % 2) * .03));
  g = G('bricks'); for (let y = 0; y < 5; y++) for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) if (y < 4 || (i * 3 + j) % 4) g.box((i - 2.5) * .115 + (y % 2) * .012, .035 + y * .072, (j - .5) * .245 + ((i + y) % 3) * .008, .105, .066, .235, [0x9c4a30, 0xa9573a, 0x8a3f2a, 0xb0654a][(i + y * 2 + j) % 4]); for (const [x, z, a] of [[.44, .2, .5], [-.42, .28, 1.1], [.2, .42, .2]]) { g.m = m.clone().makeRotationY(a).setPosition(x, .033, z); g.box(0, 0, 0, .105, .066, .235, 0x9c4a30); } g.m = null;
  g = G('sand'); g.cyl(0, -.04, 0, .66, .4, .2, 0xa58c67, 13); g.cyl(.03, .16, 0, .4, .1, .2, 0xb0966f, 13); g.cyl(.04, .36, .01, .1, .01, .03, 0xb79d76, 9); for (let i = 0; i < 9; i++) { const a = i * 2.4; put(g, .02 + i % 3 * .012, Math.cos(a) * .66, .015, Math.sin(a) * .64, 0x8d867b); }
  g = G('cart'); g.box(0, .72, 0, .86, .06, 1.5, 0x7a5a38); for (const e of [-1, 1]) { g.box(e * .42, .79, 0, .03, .12, 1.5, 0x3a6ea5); g.box(0, .79, e * .74, .86, .12, .03, 0x3a6ea5); for (const f of [-1, 1]) { g.box(e * .38, .5, f * .6, .05, .42, .05, 0x5d432a); g.box(e * .4, 1.3, f * .7, .035, 1.05, .035, 0x6d6d68); } g.add(new THREE.TorusGeometry(.29, .03, 6, 18).rotateY(Math.PI / 2), 0x1d1d1e, m.makeTranslation(e * .4, .32, .3)); g.add(new THREE.TorusGeometry(.29, .03, 6, 18).rotateY(Math.PI / 2), 0x1d1d1e, m.makeTranslation(e * .4, .32, -.4)); for (let i = 0; i < 3; i++) for (const z of [.3, -.4]) { g.m = new THREE.Matrix4().makeRotationX(i * 1.047).setPosition(e * .4, .32, z); g.box(0, 0, 0, .014, .56, .014, 0x8d9194); } g.m = null; }
  for (const e of [-1, 1]) { g.m = new THREE.Matrix4().makeRotationZ(e * -.24).setPosition(e * .26, 1.88, 0); g.box(0, 0, 0, .56, .02, 1.72, e > 0 ? 0x2f6f93 : 0x2a6486); } g.m = null; for (let i = 0; i < 50; i++) { const k = i / 50 * 3 | 0; put(g, .05, ((i * 7) % 8 - 3.5) * .1, .79 + (i * 5 % 3) * .025, -.5 + k * .48 + ((i * 3) % 5 - 2) * .085, [[0xd9822b, 0xe09a3a], [0xb8291c, 0xa3221a], [0xd8c04a, 0x8aa04a]][k][i % 2]); }
  O.scooter = { build: parked };
  g = G('bollard'); g.cyl(0, -.1, 0, .11, .095, .82, 0xd9d3c4, 10); for (const y of [.42, .58]) g.cyl(0, y, 0, .108, .106, .07, 0xb3261d, 10); g.cyl(0, .72, 0, .095, .03, .06, 0xd9d3c4, 10);
  return O;
}
const TINT = { sand: [0xffffff, 0xd8d2cc, 0xb9b6b2], stool: [0xc3322b, 0x2c62a8, 0x2e8a57, 0xe0a326], bucket: [0x2b6cb0, 0xb8322b, 0x3a8f6a, 0xe6b73a], scooter: [0xb01f24, 0x20242b, 0xd8d6cf, 0x2c5f94, 0x7a8288] };

export class Things {
  constructor(scene, mat) {
    const S = shapes(), G = {}; let nv = 0, ni = 0; for (const k in S) { G[k] = S[k].build(); nv += G[k].attributes.position.count; ni += G[k].index.count; }
    // All of them go to the graphics card in one draw call
    const o = this.mesh = new THREE.BatchedMesh(N * Object.keys(G).length, nv, ni, mat); o.sortObjects = false; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.slot = {}; this.C = new THREE.Color(); for (const k in G) { const g = o.addGeometry(G[k]); this.slot[k] = Array.from({ length: N }, () => { const i = o.addInstance(g); o.setColorAt(i, this.C.set(0xffffff)); o.setVisibleAt(i, false); return i; }); G[k].dispose(); } scene.add(o);
    this.sh = spots(scene, 260); this.sm = new THREE.Matrix4();
    this.near = []; this.obs = []; this.live = []; this.used = []; this.x = 1e9; this.z = 0; this.age = 0; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.V = new THREE.Vector3(); this.U = new THREE.Vector3(1, 1, 1);
  }
  // Collect what stands around the rider; only every 8 metres or once a second
  gather(w, x, z, dt) {
    this.age += dt; if (Math.hypot(x - this.x, z - this.z) < 8 && this.age < 1 && this.w === w) return; this.x = x; this.z = z; this.age = 0; this.w = w; this.near.length = this.obs.length = 0;
    for (const c of w.chunks.values()) { if (!c.obs || c.d > 200) continue; for (const o of c.obs) if (Math.abs(o[0] - x) < 28 && Math.abs(o[1] - z) < 28) this.obs.push(o); for (const t of c.things) { t.q = (t.x - x) ** 2 + (t.z - z) ** 2; if (t.q < 3600) this.near.push(t); } }
    this.near.sort((a, b) => a.q - b.q); this.draw();
  }
  draw() {
    const n = {}, o = this.mesh; for (const i of this.used) o.setVisibleAt(i, false); this.used.length = 0; let u = 0;
    for (const t of this.near) { const L = this.slot[t.k], j = n[t.k] = (n[t.k] ?? -1) + 1; t.n = j < N ? L[j] : -1; if (t.n < 0) continue; this.used.push(t.n); o.setVisibleAt(t.n, true); t.sh = u < 260 ? u++ : -1; this.pose(t); if (TINT[t.k]) o.setColorAt(t.n, this.C.set(TINT[t.k][t.tint % TINT[t.k].length])); }
    this.sh.count = u;
  }
  // Turned about its middle, so that a fallen thing lies on the ground
  pose(t) { if (!(t.n >= 0)) return; const h = KIND[t.k].h; if (t.sh >= 0) { const d = KIND[t.k].r * 3.1, g = this.w ? this.w.surface(t.x, t.z).h : t.y, k = Math.max(0, 1 - Math.max(0, t.y - g) * 2.5); this.sh.setMatrixAt(t.sh, this.sm.makeScale(d * k, 1, d * k).setPosition(t.x, g + .02, t.z)); this.sh.instanceMatrix.needsUpdate = true; } this.Q.setFromEuler(this.E.set(t.rx || 0, t.a, t.rz || 0)); this.V.set(0, -h, 0).applyQuaternion(this.Q); this.V.x += t.x; this.V.y += t.y + h; this.V.z += t.z; this.mesh.setMatrixAt(t.n, this.M.compose(this.V, this.Q, this.U)); }
  // Send a thing flying
  knock(t, vx, vz, up) { t.vx = vx; t.vz = vz; t.vy = up; const v = Math.hypot(vx, vz), a = Math.atan2(vx, vz) - t.a; t.wx = Math.cos(a) * v * 1.5; t.wz = -Math.sin(a) * v * 1.5; t.wy = (t.tint % 2 ? 1 : -1) * v * .5; t.age = 0; if (!this.live.includes(t)) this.live.push(t); }
  update(dt) {
    if (!this.live.length) return; const w = this.w;
    this.live = this.live.filter(t => {
      const K = KIND[t.k], g = w.surface(t.x, t.z).h, flat = Math.min(1, Math.max(Math.abs(Math.sin(t.rx || 0)), Math.abs(Math.sin(t.rz || 0)))), floor = g - (K.h - K.r * .85) * flat; t.age += dt; t.vy -= 9.81 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.rx = (t.rx || 0) + t.wx * dt; t.rz = (t.rz || 0) + t.wz * dt; t.a += t.wy * dt;
      const h = w.walls(t.x, t.z, K.r); if (h) { t.x += h.nx * h.depth; t.z += h.nz * h.depth; const i = t.vx * h.nx + t.vz * h.nz; if (i < 0) { t.vx -= 1.4 * i * h.nx; t.vz -= 1.4 * i * h.nz; } }
      if (t.y < floor) { t.y = floor; if (t.vy < -1) t.vy *= -.32; else t.vy = 0; const f = Math.exp(-dt * 4.5); t.vx *= f; t.vz *= f; t.wy *= f; for (const [r, q] of [['rx', 'wx'], ['rz', 'wz']]) { const rest = Math.round(t[r] / 1.5708) * 1.5708; t[q] = t[q] * f + (rest - t[r]) * 60 * dt; } }
      this.pose(t); return t.age < 6 && (Math.hypot(t.vx, t.vz) > .08 || Math.abs(t.vy) > .3 || Math.abs(t.wx) + Math.abs(t.wz) > .15);
    });
  }
}
// What stands where. Fixed for each chunk, so a place looks the same when you come back.
export function* furnish(w, c, q, CH, id, { G, thin, wire, ob, lamps, bulbs, shine, around }) {
  // Nothing may stand in any lane, also not in the one that crosses here
  const lanes = []; for (const [r, a, b] of around) for (let i = a; i < b; i++) { const A = r.p[i], B = r.p[i + 1]; if (B) lanes.push([A[0], A[1], B[0] - A[0], B[1] - A[1], r.w / 2]); }
  const blocks = (x, z) => lanes.some(([X, Z, dx, dz, h]) => { const u = Math.max(0, Math.min(1, ((x - X) * dx + (z - Z) * dz) / (dx * dx + dz * dz || 1))); return (X + dx * u - x) ** 2 + (Z + dz * u - z) ** 2 < h * h; });
  const ox = c.i * CH, oz = c.j * CH, R = w.route, SHOP = ['tomato', 'cabbage', 'sack', 'stool', 'stool', 'bucket', 'pot', 'pot', 'gas', 'drum', 'scooter', 'tomato', 'sack', 'trash', 'crates', 'board', 'cart', 'bricks', 'sand', 'trash', 'crates', 'tyres'], ALONE = { bricks: 1, sand: 1, cart: 1, scooter: 1 }, put = (k, x, z, a) => { if (w.walls(x, z, KIND[k].r + .05) || w.insideBuilding(x, z) || blocks(x, z) || c.things.some(t => Math.abs(t.x - x) + Math.abs(t.z - z) < KIND[t.k].r + KIND[k].r + .08) || c.obs.some(o => Math.abs(o[0] - x) + Math.abs(o[1] - z) < o[2] + KIND[k].r + .15)) return; c.things.push({ k, x, y: w.surface(x, z).h, z, a, tint: q() * 60 | 0 }); };
  const group = (x, z, ax, az, a) => { const n = 1 + q() * 3 | 0, k0 = SHOP[q() * SHOP.length | 0]; for (let j = 0; j < n; j++) { const k = ALONE[k0] ? (j ? { scooter: 'stool', cart: 'crates' }[k0] || 'bucket' : k0) : j && q() < .5 ? k0 : j ? SHOP[q() * 10 | 0] : k0; const f = j && ALONE[k0] ? .4 : 0; put(k, x + ax * (j * .72 + f), z + az * (j * .72 + f), a + (ALONE[k] ? 0 : (q() - .5) * .5)); } };
  if (w.trail) return;
  for (const s0 of w.rc.get(id) || []) { yield; for (let i = s0; i < Math.min(s0 + 16, R.length - 2); i++) for (const e of [1, -1]) {
    if (!w.walk || !w.walk[e > 0 ? 0 : 1][i] || !w.walk[e > 0 ? 0 : 1][i + 1]) continue; const p = R[i], at = (o, f = 0) => [p.x + p.dz * o * e + p.dx * f, p.z - p.dx * o * e + p.dz * f];
    if (p.zebra || R[i + 1].zebra) { for (const f of [-1.2, 1.2]) { const [x, z] = at(p.w / 2 + .42, p.zebra ? -2.6 + f * .4 : 2.6 + f * .4); put('bollard', x, z, 0); } continue; }
    if (q() < .42) { const [x, z] = at(p.w / 2 + 1.2 + q() * .12, q()); group(x, z, p.dx, p.dz, Math.atan2(p.dx, p.dz)); }
  } }
  let k = 0; for (const [r, a, b] of w.pieces.get(id) || []) { if (++k % 3 === 0) yield; for (let i = a; i < b; i++) { const A = r.p[i], B = r.p[i + 1]; if (!B) continue; const dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz); for (let d = 1.5 + q() * 5; d < l - 1; d += 3.6 + q() * 6) {
    const x0 = A[0] + dx / l * d, z0 = A[1] + dz / l * d; if (w.urban(x0, z0) < 3) continue; for (const e of [1, -1]) { if (q() < .3) continue;
      let o = r.w / 2 + .12; for (let t = o + .4; t < o + 5; t += .4) if (w.walls(x0 + dz / l * t * e, z0 - dx / l * t * e, .5)) { o = Math.max(o, t - .45); break; } // against the shopfront when there is one
      const x = x0 + dz / l * o * e, z = z0 - dx / l * o * e, n = w.near(x, z); if ((n && n.d < n.w / 2 + 2.4) || w.mouthAt(x, z, 1)) continue; group(x, z, dx / l, dz / l, Math.atan2(dx, dz)); } } } }
  // Old concrete poles in the lanes, with bundles of black cable from one to the next, coils of spare cable, and now and then a string of flags
  const lit = new Geo(), CB = [0x1a1a1d, 0x232327, 0x2c2a29], SCRAP = [0xd8d2c4, 0xc9c0ac, 0x8a6a42, 0xb8483a, 0x4a76a8, 0x6f7a48, 0xb59a52, 0x5a5148];
  for (const [r, a, b] of w.pieces.get(id) || []) { yield; let P = null, run = 9; for (let i = a; i < b; i++) { const A = r.p[i], B = r.p[i + 1]; if (!B) continue; const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l; if (w.urban(A[0], A[1]) < 3) { P = null; continue; }
    for (let n = l * .55 | 0; n--;) { const u = q() * l, s = q() < .5 ? 1 : -1, o = r.w / 2 * (1 - q() * q() * .8) * s, x = A[0] + dx * u + dz * o, z = A[1] + dz * u - dx * o, m = w.near(x, z); if (m && m.d < m.w / 2 + 2) continue; const y = w.paveY(x, z, m) + .02, t = q() * 6.28, h = .035 + q() * q() * .1, c2 = Math.cos(t) * h, s2 = Math.sin(t) * h, k = .4 + q() * .6, X = x - ox, Z = z - oz; lit.quad([X - c2 - s2 * k, y, Z - s2 + c2 * k], [X + c2 - s2 * k, y, Z + s2 + c2 * k], [X + c2 + s2 * k, y, Z + s2 - c2 * k], [X - c2 + s2 * k, y, Z - s2 - c2 * k], SCRAP[q() * 8 | 0]); }
    run += l; if (run < 21) continue; const o = r.w / 2 + .2; let S = null; for (const e of [1, -1]) { const x = A[0] + dz * o * e, z = A[1] - dx * o * e, m = w.near(x, z); if (!((m && m.d < m.w / 2 + 2.2) || w.mouthAt(x, z, .8) || w.walls(x, z, .15) || w.insideBuilding(x, z) || blocks(x, z) || c.things.some(t => Math.hypot(t.x - x, t.z - z) < KIND[t.k].r + .25))) { S = [x, z]; break; } } if (!S) continue;
    run = 0; const y = w.paveY(S[0], S[1]), X = S[0] - ox, Z = S[1] - oz, H = 6.2 + q() * .8; ob(X, Z, .11, 'an electric pole'); G.cyl(X, y - .3, Z, .1, .075, H + .5, 0x97938a, 6); G.box(X, y + H - .25, Z, .06, .06, .9, 0x55524c); G.cyl(X, y + H - 1.75, Z + .1, .2, .2, .07, 0x1a1a1d, 9); G.box(X, y + 2.6 + q() * .5, Z + .12, .26, .36, .13, 0x8b8d88); { const e = (x => x > 0 ? 1 : -1)((S[0] - A[0]) * dz - (S[1] - A[1]) * dx), bx = X - dz * e * .75, bz = Z + dx * e * .75, col = q() < .62 ? 0xffb765 : 0xe6eeff, yaw = Math.atan2(dz, -dx); G.m = new THREE.Matrix4().makeRotationY(yaw).setPosition((X + bx) / 2, y + 5.28, (Z + bz) / 2); G.box(0, 0, 0, .04, .04, .8, 0x55585a); G.m = new THREE.Matrix4().makeRotationY(yaw).setPosition(bx, y + 5.26, bz); G.box(0, 0, 0, .2, .09, .42, 0x8f9291); bulbs.m = G.m; bulbs.box(0, -.055, 0, .15, .03, .3, col); G.m = bulbs.m = null; lamps.push(bx, y + 5.14, bz, col); lampPool(w, shine, bx + ox, bz + oz, y, 17, col, 3.4); }
    const N = [X, y + H, Z]; if (P && Math.hypot(P[0] - X, P[2] - Z) < 48) { for (let n = 0; n < 7; n++) { const h = -.15 - (n % 5) * .28 - q() * .15, sag = .35 + q() * 1.1, e = (n % 3 - 1) * .3; let L = null; for (let k = 0; k <= 5; k++) { const t = k / 5, v = [P[0] + (X - P[0]) * t, P[1] + (N[1] - P[1]) * t + h - sag * 4 * t * (1 - t), P[2] + (Z - P[2]) * t + e]; if (L) wire.push(...L, ...v); L = v; } }
      for (const h of [-1.15, -1.3]) { const sag = .9 + q() * .5; let L = null; for (let k = 0; k <= 5; k++) { const t = k / 5, v = [P[0] + (X - P[0]) * t, P[1] + (N[1] - P[1]) * t + h - sag * 4 * t * (1 - t), P[2] + (Z - P[2]) * t]; if (L) thin.quad([L[0], L[1] - .03, L[2]], [v[0], v[1] - .03, v[2]], [v[0], v[1] + .03, v[2]], [L[0], L[1] + .03, L[2]], CB[n3(h)]); L = v; } }
      if (q() < .3) flags(thin, [P[0], P[1] - .5, P[2]], [X, N[1] - .5, Z], .9, q); }
    P = N; } }
  const m = w.mesh(c, lit, w.mat.paint, false); if (m) { m.userData.close = true; m.position.y = 1e-6; } // moved a hair, so it is not joined to the road paint, which is seen from further away
}
const n3 = h => h < -1.2 ? 1 : 0;
