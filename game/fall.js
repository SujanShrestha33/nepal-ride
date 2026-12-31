// Coming off the bike. The rider becomes a body of their own: thrown, sliding, rolling, then sitting up to look for the bike.
// The camera is that rider's eyes. Kinds of fall: 'low' slides down beside the bike, 'high' is flicked off, 'over' goes over the handlebar.
import * as THREE from 'three';

const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), mix = (a, b, t) => a + (b - a) * t, near = (a, b) => a - Math.round((a - b) / 6.28319) * 6.28319; // near: the turn of a that lies closest to b
export class Fall {
  constructor(scene) {
    this.on = false; this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.o = new THREE.Vector3(); this.look = new THREE.Vector3(); const body = new THREE.Group(); body.rotation.order = 'YXZ'; scene.add(body); const grips = [1, -1].map(() => { const g = new THREE.Object3D(); g.rotation.order = 'YXZ'; body.add(g); return g; });
    this.rig = { body, grips, seat: new THREE.Vector3(0, .8, -.22), eye: new THREE.Vector3(0, 1.46, -.27), pegY: .2, pegZ: -.2, ctl: { thr: 0, clutch: 0, left: 0, brake: 0, right: 0, foot: 0, open: 1 } };
  }
  start(kind, eye, yaw, pitch, v, side) {
    const s = Math.sin(yaw), c = Math.cos(yaw), a = Math.abs(v), K = { low: [.88, 0, 1.3], high: [.8, 2 + a * .09, -1.2], over: [.82, 1.1 + a * .15, .3] }[kind], push = -side * K[2]; // speed kept, throw upwards, throw to the side
    Object.assign(this, { on: true, kind, side, t: 0, hit: 0, still: 0, sit: 0, yaw, pitch, roll: 0, bp: .25, turn: kind !== 'low' && a > 10 ? side * 6.28319 : 0, bumps: 0 }); this.p.copy(eye); this.v.set(s * v * K[0] + c * push, Math.min(4.6, K[1]), c * v * K[0] - s * push);
  }
  // ground(x, z) = height, solid(x, z) = { nx, nz, depth } of what stands in the way. Returns how hard the body lands in this step.
  step(dt, ground, solid, loose, bike) {
    this.t += dt; const p = this.p, v = this.v, low = mix(.3, .74, this.sit), g = ground(p.x, p.z) + low; let blow = 0; v.y -= 9.8 * dt; p.addScaledVector(v, dt);
    const w = solid(p.x, p.z); if (w) { p.x += w.nx * w.depth; p.z += w.nz * w.depth; const i = v.x * w.nx + v.z * w.nz; if (i < 0) { v.x -= w.nx * i * 1.15; v.z -= w.nz * i * 1.15; v.multiplyScalar(.75); if (i < -2) blow = -i * .5; } }
    const down = p.y <= g; if (down) { if (!this.hit || v.y < -2.2) { blow = Math.max(blow, -v.y); this.hit = 1; } p.y = g; v.y = v.y < -2.2 && this.bumps++ < 2 ? -v.y * .22 : 0; }
    const sp = Math.hypot(v.x, v.z), k = down && sp > .01 ? Math.max(0, 1 - (loose ? 5.6 : 7) * dt / sp) : 1; v.x *= k; v.z *= k; const S = this.side;
    if (!this.hit) { const T = { low: [-.45, S * 1.05, .55], high: [-.8, -S * .7, 1], over: [-1.02, S * .25, 1.25] }[this.kind]; this.pitch = ease(this.pitch, T[0], 3.4, dt); this.roll = ease(this.roll, T[1], 4, dt); this.bp = ease(this.bp, T[2], 4, dt); }
    else if (sp > .7) { // rolls over once after a hard throw, otherwise slides on chest or side
      if (this.turn) { const q = Math.min(Math.abs(this.turn), sp * .75 * dt) * Math.sign(this.turn); this.roll += q; this.turn -= q; } else this.roll = ease(this.roll, near(S * (this.kind === 'low' ? .75 : .3), this.roll), 3, dt); this.pitch = ease(this.pitch, -.12, 4, dt); this.bp = ease(this.bp, this.kind === 'low' ? .95 : 1.3, 5, dt); }
    else { this.still += dt; const s = Math.min(1, Math.max(0, (this.still - .5) / 1.1)); this.sit = s * s * (3 - 2 * s); const to = Math.atan2(bike.x - p.x, bike.z - p.z), far = Math.hypot(bike.x - p.x, bike.z - p.z); this.yaw = ease(this.yaw, near(to, this.yaw), this.still > .5 ? 2.6 : 0, dt); this.roll = ease(this.roll, near(0, this.roll), 3, dt); this.pitch = ease(this.pitch, -Math.atan2(.45, Math.max(1.2, far)) - .1, 2.6, dt); this.bp = ease(this.bp, .1, 3, dt); }
    return blow;
  }
  // Body, arms and legs around the eyes: arms reach out in the air and brace on the ground, then the rider sits with the legs in front
  pose() {
    const R = this.rig, s = this.sit, E = R.eye, wob = this.hit ? 0 : Math.sin(this.t * 11) * .05; R.body.rotation.set(this.bp, this.yaw, this.roll * .9); R.body.position.set(0, 0, 0); R.body.updateMatrixWorld(true); this.o.set(0, E.y - .02, E.z + .06).applyQuaternion(R.body.quaternion); R.body.position.copy(this.p).sub(this.o); // eyes look out of the body
    R.grips.forEach((g, i) => { const e = i ? -1 : 1; g.position.set(e * mix(.25 + wob * e, .3, s), mix(E.y + .2 + wob * e, .98, s), mix(E.z + .27, .12, s)); g.rotation.set(mix(-this.bp * .9, .2, s), e * .12, 0); }); R.pegY = mix(.12, .72, s); R.pegZ = mix(-.3, .5, s); R.body.updateMatrixWorld(true);
  }
  aim(cam) { cam.position.copy(this.p); const c = Math.cos(this.pitch); this.look.set(this.p.x + Math.sin(this.yaw) * c, this.p.y + Math.sin(this.pitch), this.p.z + Math.cos(this.yaw) * c); cam.up.set(0, 1, 0); cam.lookAt(this.look); cam.rotateZ(-this.roll); }
}
