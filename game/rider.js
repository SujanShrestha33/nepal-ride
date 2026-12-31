// The rider as seen from the saddle: jacket sleeves, gloves that close around the grips, legs and boots.
import * as THREE from 'three';
import { loft } from './geo.js';
import { V, sheet, merge, lathe, rbox, fuse } from './shapes.js';
import { canvasTex } from './textures.js';
import { buildHand } from './hand.js'; import { tex } from './photo.js';

const M = (color, roughness = .8, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
export function buildRider() {
  const cloth = tex.cloth_n ? { normalMap: tex.cloth_n, normalScale: new THREE.Vector2(1.1, 1.1) } : {};
  const m = { jacket: M(0x272b30, .82, 0, cloth), panel: M(0xa8161d, .75, 0, cloth), pants: M(0x2b3340, .9, 0, cloth), pad: M(0x15171a, .6), glove: M(0x1a1b1e, .75, 0, cloth), knuckle: M(0x2c2e33, .35, .2), boot: M(0x2a1e16, .62), sole: M(0x101010, .95), trim: M(0x121315, .5), strap: M(0x111214, .9) };
  const root = new THREE.Group(), grp = () => { const g = new THREE.Group(); root.add(g); return g; }, add = (g, k, p, pos, rot, sc) => { const o = new THREE.Mesh(g, m[k]); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); if (sc) o.scale.set(...sc); o.castShadow = true; p.add(o); return o; };

  // Torso, built standing: y up the spine, z to the chest
  const torso = grp(), stand = g => g.applyMatrix4(new THREE.Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  const S = [[-.06, -.1, .11, .165, 2.4], [.02, -.112, .118, .172, 2.5], [.12, -.105, .108, .158, 2.5], [.24, -.122, .118, .175, 2.6], [.36, -.14, .128, .198, 2.7], [.45, -.138, .112, .205, 2.6], [.51, -.112, .084, .165, 2.4], [.555, -.075, .06, .092, 2.1], [.58, -.066, .056, .07, 2]];
  // You see through the rider's eyes, so body and head only have to throw a shadow
  { const hid = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), o = new THREE.Mesh(merge([stand(loft(S, 1, 10)).toNonIndexed(), new THREE.SphereGeometry(.15, 10, 8).translate(0, .74, .03).toNonIndexed()]), hid); o.castShadow = true; torso.add(o); }

  // Limbs: unit-length sleeves with creases near the joints, stretched between joints each frame
  const sleeve = (prof, creases, amp, k) => { const P = [], N = amp ? 28 : 7, T = amp ? null : prof.map(p => p[1]); for (let i = 0; i <= (T ? T.length - 1 : N); i++) { const t = T ? T[i] : i / N; let j = 0; while (j < prof.length - 2 && prof[j + 1][1] < t) j++; const [a, b] = [prof[j], prof[j + 1]], q = Math.min(1, Math.max(0, (t - b[1] + (b[1] - a[1])) / (b[1] - a[1]))), s = q * q * (3 - 2 * q); let r = a[0] + (b[0] - a[0]) * s; P.push([r, t]); } const G = lathe(P, 'y', amp ? 32 : 24); if (amp) { // cloth folds: they bunch up near the joints and never run straight round
      const p = G.attributes.position, u = G.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z); let d = .0016 * Math.sin(a * 2 + t * 9) ; for (const c of creases) d += amp * 1.5 * Math.sin((t - c) * 62 + 1.7 * Math.sin(a + c * 9) + .8 * Math.sin(a * 2 + t * 7)) * Math.exp(-(((t - c) / .17) ** 2)) * (.6 + .4 * Math.cos(a * 1.0 + c * 5)); const r = Math.hypot(x, z) || 1, q = (r + d) / r; p.setX(i, x * q); p.setZ(i, z * q); u.setXY(i, u.getX(i) * 3, t * 3); } G.computeVertexNormals(); }
    const o = new THREE.Mesh(G, m[k]); o.castShadow = true; root.add(o); return o; };
  const mk = (k, p, ...r) => add(p, k, root, ...r);
  const hand = () => { const h = buildHand(); root.add(h.g); h.g.set = h.set; return h.g; };
  const boot = () => { const g = grp(); add(loft([[-.1, -.045, .035, .034, 2.6], [-.05, -.047, .06, .042, 2.6], [.03, -.045, .035, .044, 2.8], [.1, -.045, .012, .046, 2.8], [.165, -.043, -.008, .032, 2.4], [.18, -.036, -.018, .016, 2]], 4, 20), 'boot', g); add(loft([[-.106, -.06, -.04, .036, 3.4], [0, -.06, -.04, .044, 3.4], [.1, -.058, -.04, .05, 3.4], [.186, -.052, -.036, .024, 2.6]], 4, 18), 'sole', g); for (let i = 0; i < 4; i++) add(rbox(.05, .006, .008, .002), 'strap', g, [0, .047 - i * .012, .0 + i * .022], [.5, 0, 0]); fuse(g); return g; };
  const limbs = [0, 1].map(i => ({ ua: sleeve([[.066, 0], [.063, .3], [.055, .75], [.052, 1]], [.9, .12], .0028, 'jacket'), fa: sleeve([[.052, 0], [.055, .22], [.045, .62], [.037, .8], [.034, 1]], [.06, .42, .64], .0026, 'jacket'), el: mk('jacket', new THREE.SphereGeometry(.053, 18, 12)), sb: mk('jacket', new THREE.SphereGeometry(.0665, 18, 12)), ep: mk('pad', new THREE.SphereGeometry(.04, 16, 10, 0, 6.2832, 0, 1.3).scale(1, .55, 1.35)), cuff: sleeve([[.034, 0], [.0425, .02], [.0445, .08], [.044, .3], [.0415, .7], [.0385, 1]], [], 0, 'jacket'), strap: sleeve([[.034, 0], [.0425, .12], [.0425, .85], [.036, 1]], [], 0, 'strap'), hand: hand(), th: sleeve([[.092, 0], [.096, .25], [.076, .75], [.066, 1]], [.93, .1], .0032, 'pants'), sh: sleeve([[.066, 0], [.067, .22], [.05, .7], [.046, 1]], [.07], .0028, 'pants'), kn: mk('pants', new THREE.SphereGeometry(.067, 18, 12)), kp: mk('pad', new THREE.SphereGeometry(.05, 18, 12, 0, 6.2832, 0, 1.35).scale(1, .5, 1.45)), bs: sleeve([[.052, 0], [.054, .08], [.047, .75], [.05, 1]], [], 0, 'boot'), ft: boot(), e: i ? -1 : 1 }));
  const chest = sleeve([[.001, 0], [.07, .006], [.12, .03], [.178, .1], [.19, .3], [.18, .65], [.165, 1]], [.55, .9], .004, 'jacket'); chest.castShadow = false; // joins both arms when you look over your shoulder; the body's shadow is drawn apart
  const hips = mk('pants', loft([[-.135, -.05, .02, .05, 2.2], [-.11, -.075, .05, .11, 2.3], [-.04, -.092, .075, .145, 2.4], [.05, -.09, .075, .155, 2.6], [.13, -.07, .045, .12, 2.2]], 5, 26));

  const X = V(1, 0, 0), qx = new THREE.Quaternion(), Z = { thr: 0, clutch: 0, left: 0, brake: 0, right: 0, foot: 0 }, Y = V(0, 1, 0), d = V(0, 0, 0), t1 = V(0, 0, 0), t2 = V(0, 0, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const span = (o, a, b) => { d.copy(b).sub(a); const l = d.length(); o.position.copy(a); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(Y, d.divideScalar(l)); };
  const joint = (a, b, l1, l2, hint) => { const v = b.clone().sub(a), D = Math.min(v.length(), l1 + l2 - .005); v.normalize(); const k = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), n = hint.clone().addScaledVector(v, -hint.dot(v)).normalize(); return { p: a.clone().addScaledVector(v, k).addScaledVector(n, h), n }; };
  return {
    g: root, mat: m,
    dress(c) { m.panel.color.set(c.base); const h = {}; m.panel.color.getHSL(h); if (h.l < .06) m.panel.color.set(c.line); },
    // Rebuilt each frame so the hands stay on the moving handlebar. All in bike-body space.
    pose(bike, crouch) {
      const hip = V(0, bike.seat.y + .095, bike.seat.z), tilt = .16 + crouch * .55, at = (u, x = 0, f = 0) => V(x, hip.y + Math.cos(tilt) * u - Math.sin(tilt) * f, hip.z + Math.sin(tilt) * u + Math.cos(tilt) * f); hips.position.copy(hip); torso.position.copy(hip); torso.rotation.set(tilt, 0, 0);
      bike.body.getWorldQuaternion(q2).invert(); span(chest, V(0, bike.eye.y - .275, bike.eye.z - .1), V(0, hip.y + .02, hip.z)); chest.scale.z = .56;
      limbs.forEach((l, i) => {
        const e = l.e, grip = bike.body.worldToLocal(bike.grips[i].getWorldPosition(V(0, 0, 0))); bike.grips[i].getWorldQuaternion(q1).premultiply(q2); l.hand.position.copy(grip); const C = bike.ctl || Z; q1.multiply(qx.setFromAxisAngle(X, e < 0 ? .16 - C.thr * .62 : .1 + C.clutch * .06)); l.hand.quaternion.copy(q1); l.hand.scale.x = e > 0 ? -1 : 1; e > 0 ? l.hand.set(C.left, C.clutch, 0, C.open) : l.hand.set(C.right, C.brake, 0, C.open); // the right wrist turns the throttle
        const wrist = t2.set(e * .002, .03, -.088).applyQuaternion(q1).add(grip).clone(), sh = V(e * .2, bike.eye.y - .27, bike.eye.z - .07), /* below and just behind the eyes, so a look to the side shows a whole arm */ E = joint(sh, wrist, .3, .275, V(e * .85, -.5, -.3)), el = E.p; span(l.ua, sh, el); span(l.fa, el, wrist); l.el.position.copy(el); l.sb.position.copy(sh); l.ep.position.copy(el).addScaledVector(E.n, .03); l.ep.quaternion.setFromUnitVectors(Y, E.n); span(l.cuff, el.clone().lerp(wrist, .8), el.clone().lerp(wrist, 1.0)); span(l.strap, el.clone().lerp(wrist, .86), el.clone().lerp(wrist, .93));
        const h = V(e * .095, hip.y - .005, hip.z + .05), foot = V(e * .195, bike.pegY + .105, bike.pegZ - .035), K = joint(h, foot, .44, .42, V(e * .16, .6, 1)), kn = K.p; span(l.th, h, kn); span(l.sh, kn, foot); l.kn.position.copy(kn); l.kp.position.copy(kn).addScaledVector(K.n, .03); l.kp.quaternion.setFromUnitVectors(Y, K.n); span(l.bs, kn.clone().lerp(foot, .52), foot); l.ft.position.set(foot.x, foot.y - .03, foot.z + .03); l.ft.rotation.set(.1 - (e > 0 ? C.foot : 0) * .3, e * .1, 0);
      });
    },
  };
}
