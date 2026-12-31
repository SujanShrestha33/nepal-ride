// Vehicles on the main road (Nepal drives on the left), people in the lanes, and the odd cow.
import * as THREE from 'three';
import { Geo, loft } from './geo.js'; import { People } from './people.js'; import { fleet, vehicleMat, wheelSet, SOFT } from './vehicles.js';

const done = g => { const o = g.build(), n = o.attributes.position.count; o.setAttribute('mt', new THREE.BufferAttribute(new Float32Array(n).fill(SOFT), 1)); for (let i = 0; i < n; i++) o.attributes.uv.setXY(i, 1008 / 1024, 1 - 1008 / 1024); return o; };
function cow() {
  const g = new Geo(), c = 0xd9c8ae, d = 0x6d5138; g.add(loft([[-.85, .75, 1.22, .12, 2.2], [-.6, .62, 1.36, .27, 2.4], [0, .55, 1.32, .31, 2.4], [.5, .62, 1.45, .25, 2.4], [.8, .85, 1.42, .14, 2.2], [1.05, 1.02, 1.5, .1, 2.2]], 4, 14), c); g.add(loft([[.98, 1.2, 1.55, .11, 2.4], [1.2, 1.12, 1.5, .1, 2.4], [1.5, 1.05, 1.24, .065, 2.4]], 4, 12), c);
  for (const z of [-.6, .52]) for (const e of [-1, 1]) g.cyl(e * .17, 0, z, .05, .085, .78, c, 7); for (const e of [-1, 1]) { g.cyl(e * .08, 1.5, 1.05, .025, .006, .22, 0x3a3028, 5); g.box(e * .17, 1.44, 1.02, .16, .05, .09, d); } g.cyl(0, .62, -.88, .02, .02, .62, d, 5); return { geo: done(g), L: 2.3, W: .7, H: 1.5, v: 0, cow: true };
}

export class Traffic {
  constructor(world, scene) {
    this.w = world; this.scene = scene; this.list = []; this.lit = { value: 0 }; this.mat = vehicleMat(this.lit);
    const all = fleet(), pick = k => all.flatMap(t => Array(t[k]).fill(t)); this.city = pick('city'); this.hill = [...pick('hill'), cow()];
    // Every wheel on the road turns: one drawing for each of the three kinds of wheel
    const W = wheelSet(); this.wh = {}; for (const k in W) { const o = this.wh[k] = new THREE.InstancedMesh(W[k], this.mat, 110); o.frustumCulled = false; o.castShadow = true; o.count = 0; scene.add(o); }
    // The soft dark patch that daylight leaves under a vehicle
    const bc = document.createElement('canvas'); bc.width = 64; bc.height = 128; const b = bc.getContext('2d'); b.filter = 'blur(7px)'; b.fillStyle = '#000'; b.fillRect(12, 14, 40, 100); b.filter = 'none';
    this.under = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 40); this.under.frustumCulled = false; this.under.count = 0; scene.add(this.under); this.wm = new THREE.Matrix4(); this.wt = new THREE.Matrix4();
    // Lamps seen from the front or the back glow after dark
    const gl = document.createElement('canvas'); gl.width = gl.height = 64; const c = gl.getContext('2d'), d = c.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.07, 'rgba(255,255,255,.8)'); d.addColorStop(.22, 'rgba(255,255,255,.2)'); d.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = d; c.fillRect(0, 0, 64, 64);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(360), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(360), 3)); this.glow = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.4, map: new THREE.CanvasTexture(gl), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.glow.frustumCulled = false; this.glow.visible = false; scene.add(this.glow); this.tmp = new THREE.Vector3();
    this.density = 1; this.block = []; this.people();
  }
  at(s) { const R = this.w.route; let i = Math.max(1, Math.min(R.length - 1, Math.round(s / this.w.length * (R.length - 1)))); while (i > 1 && R[i - 1].s > s) i--; while (i < R.length - 1 && R[i].s < s) i++; const a = R[i - 1], b = R[i], t = (s - a.s) / (b.s - a.s || 1); return { i, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: a.h + (b.h - a.h) * t, w: a.w + (b.w - a.w) * t, dx: a.dx + (b.dx - a.dx) * t, dz: a.dz + (b.dz - a.dz) * t, g: (b.h - a.h) / (b.s - a.s || 1) }; }
  // Distance to the closest zebra crossing in use ahead, as long as there is still room to stop for it
  yieldAt(s, dir, v) { let m = 1e9; for (const p of this.ped) if (p.r && p.at && (p.go || p.wt > 1.2)) { const d = (p.at.s - s) * dir - 2.4; if (d > -.4 && d < m && d > v * v / 13) m = d; } return m; }
  crossing(dt, p, P) { // wait at the kerb until traffic has stopped or is far off, then walk over
    if (p.go) { p.off += p.go * 1.4 * dt; if (p.off * p.go >= p.edge) { p.off = p.edge * p.go; p.go = 0; p.at = null; p.cool = 20 + Math.random() * 15; } return; }
    const z = p.at, now = this.clock; if (z.t0 != null && now - z.t0 > 3.5 && now - z.t0 < 30) { p.wt = 0; return; } // people cross in groups, then traffic gets a turn
    p.wt += dt; const risk = (d, v, L) => d > -L - 1 && (d < 0 ? v > .3 : v > .8 && d < v * 4 + 3);
    if (p.wt > .8 && !this.list.some(v => risk((p.at.s - v.s) * v.dir - v.t.L / 2, v.v, v.t.L)) && !(P.on && risk((p.at.s - P.s) * P.dir - 1, Math.abs(P.v), 2))) { p.go = -Math.sign(p.off); if (z.t0 == null || now - z.t0 > 30) z.t0 = now; }
  }
  clear() { this.list.forEach(v => this.scene.remove(v.m)); this.list = []; for (const p of this.ped) p.r = null; }
  spawn(s, first) {
    const p = this.at(Math.max(5, Math.min(this.w.length - 5, s))); if (p.w < 8) return; const set = p.x > -9000 ? this.city : this.hill, t = set[Math.random() * set.length | 0], dir = Math.random() < .5 ? 1 : -1;
    if (this.list.some(v => v.dir === dir && Math.abs(v.s - s) < (t.L + v.t.L) / 2 + 9)) return;
    const m = new THREE.Mesh(t.geo, this.mat); m.castShadow = true; this.scene.add(m); this.list.push({ t, s, dir, m, v: t.v, top: t.v * (.8 + Math.random() * .45) * (p.x > -9000 ? .85 : 1), o: t.cow ? .47 : t.W < 1 ? .36 : p.w > 13 ? .3 : .25, wait: 0 });
  }
  update(dt, P) { // P = player {x, z, s, on, v, dir, off}
    this.clock = (this.clock || 0) + dt; const N = Math.round((P.x > -9000 ? 17 : 9) * this.density);
    for (let i = this.list.length - 1; i >= 0; i--) { const v = this.list[i]; if (Math.abs(v.s - P.s) > 520 || v.s < 6 || v.s > this.w.length - 6) { this.scene.remove(v.m); this.list.splice(i, 1); } }
    if (this.list.length < N) { const first = this.list.length < N * .4, d = first ? 40 + Math.random() * 420 : 360 + Math.random() * 140; this.spawn(P.s + d * (Math.random() < .6 ? P.dir : -P.dir), first); }
    for (const v of this.list) {
      let gap = 1e9, lead = 0; for (const u of this.list) if (u !== v && !u.t.cow && u.dir === v.dir && Math.abs(u.o - v.o) < .16) { const d = (u.s - v.s) * v.dir - (u.t.L + v.t.L) / 2; if (d > -1 && d < gap) { gap = d; lead = u.v; } }
      const p = this.at(v.s), side = p.w * v.o * v.dir; if (P.on && Math.abs(P.off - side) < v.t.W / 2 + .8) { const d = (P.s - v.s) * v.dir - v.t.L / 2 - 1.1; if (d > -1 && d < gap) { gap = d; lead = Math.max(0, P.v * (P.dir === v.dir ? 1 : -1)); } }
      for (const b of this.block) if (Math.abs(b.off - side) < v.t.W / 2 + .9) { const d = (b.s - v.s) * v.dir - v.t.L / 2 - 1; if (d > -1 && d < gap) { gap = d; lead = 0; } }
      const zb = this.yieldAt(v.s + v.dir * v.t.L / 2, v.dir, v.v) + 3; if (zb < gap) { gap = zb; lead = 0; } let cap = 99, lift = 0; for (const h of this.w.humps) { const d = (h - v.s) * v.dir - v.t.L / 2; if (d > -v.t.L - 1 && d < 30) cap = Math.min(cap, Math.sqrt(9 + 3 * Math.max(0, d))); for (const e of [-.33, .33]) { const k = Math.abs(h - v.s - v.t.L * e); if (k < 1.25) lift += .04 * Math.cos(k / 1.25 * 1.5708) ** 2; } }
      const q = this.at(Math.max(5, Math.min(this.w.length - 5, v.s + v.dir * 16))), bend = Math.abs(p.dx * q.dz - p.dz * q.dx), want = Math.min(cap, v.top / (1 + bend * 1.5) * Math.max(.45, Math.min(1.1, 1 - p.g * v.dir * (v.t.L > 6 ? 4.5 : 1.5))), Math.max(0, lead + (gap - 3.5) * .7)); v.v += Math.max(-7 * dt, Math.min(1.8 * dt, want - v.v)); v.v = Math.max(0, v.v); v.s += v.v * v.dir * dt;
      v.side = (v.side ?? side) + (side - (v.side ?? side)) * Math.min(1, dt); v.x = p.x + p.dz * v.side; v.z = p.z - p.dx * v.side; v.yaw = Math.atan2(p.dx * v.dir, p.dz * v.dir); v.m.position.set(v.x, p.h + .1 + lift, v.z); { const k = v.t.two ? Math.max(-.4, Math.min(.4, (p.dx * q.dz - p.dz * q.dx) * v.v * v.v / 150)) : 0; v.tilt = (v.tilt || 0) + (k - (v.tilt || 0)) * Math.min(1, dt * 3); } v.m.rotation.set(-Math.atan(p.g) * v.dir, v.yaw, v.tilt, 'YXZ');
    }
    this.parts(P); this.walk(dt, P); this.block = this.ped.filter(p => p.r && p.down).map(p => this.spot(p.x, p.z)).concat(P.fallen ? this.spot(P.fallen.x, P.fallen.z) : []).filter(Boolean); // drivers stop for anybody lying on the road
  }
  spot(x, z) { const n = this.w.near(x, z); if (!n || n.d > n.w / 2) return null; const r = this.w.route[n.i]; return { s: n.s, off: (x - r.x) * r.dz - (z - r.z) * r.dx }; }
  // The person the bike runs into, if any. fx, fz: where the bike points
  touch(x, z, fx, fz) { for (const p of this.ped) if (p.r && !p.down) for (const e of [.72, .2, -.4]) { const dx = p.x - x - fx * e, dz = p.z - z - fz * e; if (dx * dx + dz * dz < .23) return { p, side: Math.sign(dx * fz - dz * fx) || 1 }; } return null; }
  // Knock a person over: vx, vz = how fast they are thrown
  topple(p, vx, vz) { const v = Math.hypot(vx, vz), dir = Math.atan2(vx, vz), a = p.yaw ?? 0, s = Math.sin(a - dir) < 0 ? -1 : 1; p.down = { x: p.x, z: p.z, h: 0, vx, vz, vy: Math.min(3.2, v * .28), a: .08, w: 1.2 + v * .42, dir, yaw: a, to: dir + s * 1.571, t: 0, lie: 4 + Math.random() * 3, up: 0 }; p.at = null; p.go = 0; p.dodge = 0; }
  tumble(i, p, dt) {
    const q = p.down, W = this.w, L = 1.5708; q.t += dt; let f = 1;
    if (!q.up) { q.w += 8 * Math.sin(Math.max(.2, q.a)) * dt; const was = q.a; q.a = Math.min(L, q.a + q.w * dt); if (q.a === L && was < L) this.landed?.(q); q.vy -= 9.8 * dt; q.h = Math.max(0, q.h + q.vy * dt); if (!q.h) q.vy = q.vy < -2 ? -q.vy * .2 : 0; const sp = Math.hypot(q.vx, q.vz), k = q.h ? 1 : Math.max(0, 1 - 6.5 * dt / (sp || 1)); q.vx *= k; q.vz *= k; q.x += q.vx * dt; q.z += q.vz * dt; const w = W.walls(q.x, q.z, .35); if (w) { q.x += w.nx * w.depth; q.z += w.nz * w.depth; q.vx *= .3; q.vz *= .3; } f = Math.min(1, q.a / L * 1.3); if (sp < .1 && q.a === L && q.t > q.lie) q.up = .001; }
    else { q.up = Math.min(1, q.up + dt / 2.4); const s = q.up * q.up * (3 - 2 * q.up); q.a = L * (1 - s); f = 1 - s * s; if (q.up === 1) { p.yaw = q.yaw; p.back = { x: q.x, z: q.z }; p.am = 0; p.down = null; } }
    q.yaw += (q.to - q.yaw) * Math.min(1, dt * 6); p.x = q.x; p.z = q.z; const y = W.surface(q.x, q.z).h, sn = Math.sin(q.dir), cs = Math.cos(q.dir), A = this.qa ||= new THREE.Quaternion(), Y = this.qb ||= new THREE.Quaternion(), hip = .95 * p.sz; A.setFromAxisAngle(this.tmp.set(cs, 0, -sn), q.a); Y.setFromAxisAngle(this.tmp.set(0, 1, 0), q.yaw); A.multiply(Y);
    this.folk.put(i, q.x - sn * hip * Math.sin(q.a), y + q.h + .17 * Math.sin(q.a), q.z - cs * hip * Math.sin(q.a), 0, p.sz, p.ph, -f, A);
  }
  // Wheels and lamp glow follow their vehicles
  parts(P) {
    const n = { alloy: 0, steel: 0, spoke: 0 }, night = this.lit.value = this.w.night || 0, G = this.glow, gp = G.geometry.attributes.position, gc = G.geometry.attributes.color; let q = 0, u = 0; G.visible = night > .1;
    for (const v of this.list) {
      const near = Math.hypot(v.x - P.x, v.z - P.z); if (!v.t.wheels || near > 300) continue; v.m.updateMatrix();
      if (near < 160 && u < 40) { this.wm.makeScale(v.t.W * (v.t.two ? 1.1 : 1.4), 1, v.t.L * 1.25).setPosition(0, .025, 0); this.under.setMatrixAt(u++, this.wt.multiplyMatrices(v.m.matrix, this.wm)); }
      if (near < 160) for (const w of v.t.wheels) { const o = this.wh[w.kind]; if (n[w.kind] >= 110) continue; this.wm.makeRotationX(v.s * v.dir / w.r % 6.28319).setPosition(w.x, w.y, w.z).scale(this.tmp.set(w.w, w.r, w.r)); o.setMatrixAt(n[w.kind]++, this.wt.multiplyMatrices(v.m.matrix, this.wm)); }
      if (G.visible) { const front = Math.sin(v.yaw) * (P.x - v.x) + Math.cos(v.yaw) * (P.z - v.z) > 0; for (const l of front ? v.t.lamps.head : v.t.lamps.tail) if (q < 120) { this.tmp.fromArray(l).applyMatrix4(v.m.matrix); gp.setXYZ(q, this.tmp.x, this.tmp.y, this.tmp.z); front ? gc.setXYZ(q, 1.1 * night, night, .8 * night) : gc.setXYZ(q, .4 * night, .03 * night, .02 * night); q++; } }
    }
    this.under.count = u; this.under.instanceMatrix.needsUpdate = true; for (const k in n) { this.wh[k].count = n[k]; this.wh[k].instanceMatrix.needsUpdate = true; } if (G.visible) { G.geometry.setDrawRange(0, q); gp.needsUpdate = gc.needsUpdate = true; }
  }
  hit(x, z, yaw) { // does the bike overlap a vehicle?
    for (const v of this.list) { const dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz > 60) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), lz = dx * s + dz * c, lx = dx * c - dz * s, al = Math.abs(Math.cos(yaw - v.yaw)), hx = v.t.W / 2 + .3 + (1 - al) * .6, hz = v.t.L / 2 + .3 + al * .65; if (Math.abs(lx) < hx && Math.abs(lz) < hz) { const px = hx - Math.abs(lx), pz = hz - Math.abs(lz), sx = px < pz ? Math.sign(lx) : 0, sz = px < pz ? 0 : Math.sign(lz); return { v, nx: sx * c + sz * s, nz: -sx * s + sz * c, depth: Math.min(px, pz), vx: s * v.v, vz: c * v.v }; } }
    return null;
  }
  people() { const N = this.N = 18; this.folk = new People(this.scene, N); this.ped = Array.from({ length: N }, (_, i) => ({ r: null, ph: i * 1.7, sz: .93 + (i * 7 % 10) * .014 })); }
  walk(dt, P) {
    const R = this.w.route, zs = P.on ? this.w.zebras.filter(z => Math.abs(z.s - P.s) < 95) : [], W = this.w; this.folk.begin();
    this.ped.forEach((p, i) => {
      if (i >= (this.crowd ?? 18)) p.r = null;
      if (p.r) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d > 105 || (P.menu && d < 7)) p.r = null; }
      if (!p.r && i < (this.crowd ?? 18)) for (let k = 0; k < 3 && !p.r; k++) {
        if (i < 5 && zs.length) { const z = zs[Math.random() * zs.length | 0], d = Math.random() < .5 ? 1 : -1; p.r = R; p.w = R[z.i].w + 2.3; p.n = Math.max(1, Math.min(R.length - 1, z.i - d * (2 + Math.random() * 6 | 0))); p.home = z.s; p.d = d; }
        else { const a = Math.random() * 6.28, d = 14 + Math.random() * 80, L = W.sg.get(W.gk(Math.floor((P.x + Math.cos(a) * d) / 32), Math.floor((P.z + Math.sin(a) * d) / 32)));
        if (L) { const [r, n] = L[Math.random() * L.length | 0]; p.r = r.p; p.w = r.w; p.n = n; } else if (P.on && P.x > -9500 && i < 8) { const q = this.at(Math.max(5, Math.min(W.length - 5, P.s + (Math.random() - .5) * 180))); p.r = W.route; p.n = q.i; p.w = q.w + 2.3; } p.home = null; p.d = Math.random() < .5 ? 1 : -1; }
        if (p.r) { p.down = p.back = null; p.frozen = Math.random() < .4; p.at = null; p.go = 0; p.cool = 0; p.turned = 0; p.jay = Math.random() < .04; p.t = Math.random(); p.off = (Math.random() < .5 ? -1 : 1) * (p.w * .5 - .35) * (p.r === W.route ? 1 : .55 + Math.random() * .4); p.edge = Math.abs(p.off); p.v = .8 + Math.random() * .7; p.dodge = 0; p.yaw = undefined;
          if (p.r !== R) for (const c of [p.r[p.n - 1], p.r[p.n]]) { const n = W.near(c[0], c[1]); if (n && n.w >= 8 && n.d < n.w / 2 + 2.5) { p.r = null; break; } } }
      }
      if (!p.r) return this.folk.gone(i); if (p.down) return this.tumble(i, p, dt);
      const g = q => q.x === undefined ? q : [q.x, q.z], A = g(p.r[p.n - 1]), B = g(p.r[p.n]), dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1; p.cool -= dt; p.turned -= dt; if (p.at) this.crossing(dt, p, P); else if (!p.back) p.t += p.v * p.d * dt / l; if (p.t > 1 || p.t < 0) { const n = p.n + Math.sign(p.t - .5); if (n < 1 || n > p.r.length - 1) { p.d *= -1; p.t = Math.max(0, Math.min(1, p.t)); } else { p.n = n; p.t = p.t > 1 ? 0 : 1;
          if (p.r === R) { if (p.home !== null && Math.abs(R[n].s - p.home) > 26) p.d = Math.sign(p.home - R[n].s); if (R[n].zebra && p.cool <= 0 && Math.random() < (p.home === null ? .4 : .6)) { p.at = R[n]; p.t = 1; p.wt = 0; p.go = 0; p.cool = 9; } else if (R[n].zebra) p.cool = Math.max(p.cool, 9); } } }
      const nx = dz / l, nz = -dx / l; let x = A[0] + dx * p.t + nx * p.off, z = A[1] + dz * p.t + nz * p.off;
      if (p.r !== R && !p.jay) { const n = W.near(x, z); if (n && n.w >= 8 && n.d < n.w / 2 + 1.2) { if (n.d < n.w / 2 - .2 || (p.turned > 0 && p.turned < 1)) p.r = null; else if (p.turned <= 0) { p.d *= -1; p.turned = 3; } } } // side-street walkers stop at the main road and turn back
      const ex = x - P.x, ez = z - P.z, near = Math.hypot(ex, ez), sd = ex * nx + ez * nz; // step aside for the bike
      const sp = Math.abs(P.v), see = P.horn ? 16 : 3 + sp * .3, quick = (P.horn ? 2.8 : p.frozen && sp > 6 ? .35 : 1.8) * dt, want = near < see ? Math.sign(sd || p.off) * Math.max(0, 1.5 - Math.abs(sd)) : 0; p.dodge += Math.max(-quick, Math.min(quick, want - p.dodge)); x += nx * p.dodge; z += nz * p.dodge; let home = null; if (p.back) { const bx = x - p.back.x, bz = z - p.back.z, bl = Math.hypot(bx, bz), go = 1.1 * dt; if (bl <= go) p.back = null; else { p.back.x += bx / bl * go; p.back.z += bz / bl * go; x = p.back.x; z = p.back.z; home = Math.atan2(bx, bz); } } p.x = x; p.z = z; const still = p.at && !p.go; if (!still) p.ph += dt * (p.go ? 1.4 : p.v) * 5.2;
      const y = W.surface(x, z).h, over = p.at ? p.go || -Math.sign(p.off) : 0, yaw = home !== null ? home : over ? Math.atan2(nx * over, nz * over) : Math.atan2(dx * p.d, dz * p.d); p.am = (p.am ?? 1) + ((still ? 0 : Math.min(1.1, (p.go ? 1.4 : p.v) * .8)) - (p.am ?? 1)) * Math.min(1, dt * 6); let turn = yaw - (p.yaw ?? yaw); turn -= Math.round(turn / 6.28319) * 6.28319; p.yaw = (p.yaw ?? yaw) + turn * Math.min(1, dt * 7); this.folk.put(i, x, y - .012 * p.am + Math.abs(Math.cos(p.ph)) * .022 * p.am, z, p.yaw, p.sz, p.ph, p.am);
    });
    this.folk.end();
  }
}
