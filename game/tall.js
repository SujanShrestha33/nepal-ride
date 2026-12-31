// Parts the two tall bikes, Himalayan 450 and Xpulse 200 4V, are built from: mirrors, fly screen, tank top, filler cap, cockpit.
// Every function gets `k`, the building kit of the bike being made (see buildBike).
import * as THREE from 'three';
import { tube } from './geo.js';
import { V, sheet, upward, cast, circle, lathe, rbox } from './shapes.js';
import { word } from './xpulse.js';

// Turn a surface so that it faces away from the point c, and join the seam where a closed ring meets itself
function outward(g, c, nu, nv) {
  const p = g.attributes.position, n = g.attributes.normal; let s = 0; for (let i = 0; i < p.count; i++) s += n.getX(i) * (p.getX(i) - c[0]) + n.getY(i) * (p.getY(i) - c[1]) + n.getZ(i) * (p.getZ(i) - c[2]);
  if (s < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } g.computeVertexNormals(); }
  if (nu) for (let j = 0; j <= nv; j++) { const a = j, b = nu * (nv + 1) + j, q = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, q.x, q.y, q.z); n.setXYZ(b, q.x, q.y, q.z); } return g;
}
// Tube path with straight runs and tight bends, the way a tube bender makes it
export const bent = (P, r = .04, n = 7) => P.flatMap((p, i) => { if (!i || i === P.length - 1) return [p]; const o = V(...p), a = V(...P[i - 1]).sub(o), b = V(...P[i + 1]).sub(o), A = a.clone().setLength(Math.min(r, a.length() * .48)), B = b.clone().setLength(Math.min(r, b.length() * .48)); return Array.from({ length: n + 1 }, (_, j) => { const t = j / n; return [o.x + A.x * (1 - t) ** 2 + B.x * t * t, o.y + A.y * (1 - t) ** 2 + B.y * t * t, o.z + A.z * (1 - t) ** 2 + B.z * t * t]; }); });

// ---- mirrors ----
// Outline of the left mirror as the rider sees it from behind, in metres; +x is outward
const HEAD = {
  himalayan: { o: [[-.07, -.012], [-.055, -.041], [-.012, -.053], [.04, -.05], [.069, -.03], [.075, .006], [.062, .039], [.02, .053], [-.03, .05], [-.063, .026]], c: [.112, .168, .03], bend: [[.004, .078, .004], [.03, .116, .03]] },
  xpulse: { o: [[-.077, -.004], [-.068, -.026], [-.045, -.043], [.0, -.046], [.05, -.041], [.073, -.027], [.079, .004], [.073, .032], [.055, .044], [.0, .048], [-.05, .038], [-.071, .018]], c: [.118, .158, .026], bend: [[.004, .07, .002], [.052, .105, .032]] },
};
export const mirrorAspect = id => id === 'xpulse' ? 1.6 : 1.38;
// Moulded head with a sunk glass on a thin steel stem: rubber boot, two lock nuts, ball joint
export function mirror({ add, up, swell, id }, e, foot) {
  const D = HEAD[id], n = 72, pts = D.o.map(p => V(p[0] * e, p[1], 0)); if (e < 0) pts.reverse(); const L = new THREE.CatmullRomCurve3(pts, true, 'centripetal').getSpacedPoints(n), N = L.map((_, i) => { const a = L[(i - 1 + n) % n], b = L[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y); return [(b.y - a.y) / l, (a.x - b.x) / l]; });
  const M = new THREE.Group(); M.position.set(foot[0] + e * D.c[0], foot[1] + D.c[1], foot[2] + D.c[2]); M.rotation.set(.07, e * .2, -e * .05, 'YXZ'); up.add(M);
  const hull = (prof, m) => add(outward(sheet((u, v) => { const i = Math.round(u * n), [s, d, z] = prof[Math.round(v * (prof.length - 1))]; return [L[i].x * s - N[i][0] * d, L[i].y * s - N[i][1] * d, z]; }, n, prof.length - 1), [0, 0, 0], n, prof.length - 1), m, M); // scale, inset, depth
  hull([[.001, 0, .034], [.3, 0, .0336], [.52, 0, .0315], [.7, 0, .0268], [.71, 0, .0248], [.84, 0, .0176], [.94, 0, .0075], [.985, 0, -.001], [1, 0, -.006], [1, 0, -.0118], [1, .0011, -.0142], [1, .003, -.0154], [1, .005, -.0152], [1, .006, -.0142]], 'trim');
  const lip = hull([[1, .0056, -.0146], [1, .0066, -.0153], [1, .0076, -.0146], [1, .0083, -.0118], [1, .0086, -.0098]], 'bar'); lip.material.side = THREE.DoubleSide;
  const g = new THREE.ShapeGeometry(new THREE.Shape(L.slice(0, n).map((p, i) => new THREE.Vector2(-(p.x - N[i][0] * .008), p.y - N[i][1] * .008)).reverse()), 1), q = g.attributes.position, uv = g.attributes.uv; g.computeBoundingBox(); const a = g.boundingBox.min, b = g.boundingBox.max; for (let i = 0; i < q.count; i++) uv.setXY(i, (q.getX(i) - a.x) / (b.x - a.x), (q.getY(i) - a.y) / (b.y - a.y)); add(g.rotateY(Math.PI), 'mirror' + (e > 0 ? 'L' : 'R'), M, [0, 0, -.0112]);
  // ball joint let into the back of the head
  const J = [-e * .026, -.019, .03]; add(lathe([[.017, -.012], [.0165, .002], [.0145, .007], [.0105, .0105]], 'y', 26).rotateX(Math.PI / 2), 'trim', M, J); add(new THREE.SphereGeometry(.0098, 18, 14), 'bar', M, [J[0], J[1], J[2] + .009]); add(new THREE.CylinderGeometry(.0038, .0038, .006, 6), 'alu', M, [J[0] - e * .012, J[1] + .012, J[2] - .001], [Math.PI / 2, 0, 0]);
  M.updateMatrix(); const end = V(J[0], J[1], J[2] + .01).applyMatrix4(M.matrix), F = p => [foot[0] + e * p[0], foot[1] + p[1], foot[2] + p[2]];
  add(lathe([[.0168, .01], [.0168, .022], [.0158, .024]], 'y', 26), 'cast', up, foot); add(lathe([[.0145, .024], [.0152, .027], [.0128, .0295], [.014, .0325], [.0116, .035], [.0126, .038], [.0098, .041], [.0068, .043]], 'y', 24), 'rubber', up, foot);
  for (const [y, h] of [[.0475, .0085], [.0565, .0065]]) add(new THREE.CylinderGeometry(.0098, .0098, h, 6), 'steel', up, [foot[0], foot[1] + y, foot[2]]); add(lathe([[.0112, .0515], [.0112, .0528], [.006, .0528]], 'y', 24), 'steel', up, foot);
  const path = bent([F([0, .04, 0]), ...D.bend.map(F), end.toArray()], .022, 6); add(swell(path, () => .0056, 60, 14), 'bar', up);
}

// ---- tank ----
// Shoulder crease, a shallow valley down the middle and hollows for the knees, pressed into the plain tank
export function press(T, knee) {
  const at = (z, i) => { let j = 1; while (j < T.length - 1 && T[j][0] < z) j++; const t = Math.min(1, Math.max(0, (z - T[j - 1][0]) / (T[j][0] - T[j - 1][0]))); return T[j - 1][i] + (T[j][i] - T[j - 1][i]) * t; };
  return (x, y, z) => { const w = at(z, 3), y0 = at(z, 1), y1 = at(z, 2), q = Math.abs(x) / w, up = Math.min(1, Math.max(0, ((y - y0) / (y1 - y0) - .55) / .3)), mid = Math.exp(-(((z - .14) / .2) ** 2)); return [x * (1 - knee * Math.exp(-(((z + .035) / .1) ** 2)) * Math.exp(-(((y - .83) / .07) ** 2))) * (1 + .018 * mid * Math.exp(-((((y - y0) / (y1 - y0) - .62) / .07) ** 2))), y + up * mid * (.009 * Math.exp(-(((q - .66) / .1) ** 2)) - .007 * Math.exp(-((q / .34) ** 2))), z]; };
}
// Lays a panel on the tank as seen from above: fn(u, v) -> [x, z], lift(u, v) = height above the paint
function overTank(k, fn, lift, m, nu = 26, nv = 16) { const ray = new THREE.Raycaster(); k.tank.updateMatrixWorld(true); let last = .9; return k.add(upward(sheet((u, v) => { const [x, z] = fn(u, v); ray.set(V(x, 2, z), V(0, -1, 0)); const h = ray.intersectObject(k.tank)[0]; if (h) last = h.point.y; return [x, last + lift(u, v), z]; }, nu, nv)), m); }
const edge = (u, v, a = 10) => 1 - Math.max(Math.abs(u * 2 - 1) ** (a * 1.6), Math.abs(v * 2 - 1) ** a);
export function tankTop(k, { spine, cap: cz, pad, knee }) {
  const { add, both, body, topY, onTank } = k;
  if (spine) { const [z0, z1, w0, w1, w2] = spine, W = u => u < .55 ? w0 + (w1 - w0) * u / .55 : w1 + (w2 - w1) * ((u - .55) / .45) ** 2; overTank(k, (u, v) => { const t = v * 2 - 1; return [t * W(u), z0 + (z1 - z0) * u + .016 * t * t * (1 - u) ** 8]; }, (u, v) => .0034 * edge(u, v) - .0006, 'plastic', 44, 22); for (const u of [.05, .52]) both(e => { const z = z0 + (z1 - z0) * u, x = e * (W(u) - .009); add(new THREE.CylinderGeometry(.0042, .0046, .003, 14), 'black', body, [x, topY(z) + .0042, z], [-.2, 0, 0]); }); }
  // rubber pad where the jacket rubs, with ribs
  if (pad) { const [z0, z1, w] = pad, W = u => w * (.62 + .38 * Math.sin(Math.min(1, u * 1.5) * 1.571)) * (1 - .25 * Math.max(0, u - .7) / .3); overTank(k, (u, v) => [(v * 2 - 1) * W(u), z0 + (z1 - z0) * u], (u, v) => .0038 * edge(u, v, 8) + (Math.abs(v - .5) < .36 && u > .16 && u < .86 ? .0011 * Math.sin(u * 60) : 0) - .0005, 'rubber', 60, 18); }
  if (knee) both(e => { const [zc, yc, l, h] = knee, at = (z, y, out) => { const q = onTank(z, y, e); return [q.p.x + e * out, y, z]; }; add(sheet((u, v) => { const a = u * 6.28319, r = v, c = Math.cos(a), s = Math.sin(a), z = zc + Math.sign(c) * Math.abs(c) ** .7 * l * r, y = yc + Math.sign(s) * Math.abs(s) ** .7 * h * r + (z - zc) * .12; return at(z, y, .0055 * (1 - v ** 8) + .0003); }, 44, 7), 'rubber').material.side = THREE.DoubleSide; for (let i = -2; i <= 2; i++) add(tube(Array.from({ length: 8 }, (_, j) => { const z = zc + (j / 7 * 2 - 1) * l * .74; return at(z, yc + i * h * .32 + (z - zc) * .12, .0062); }), .0021, 12, 6), 'plastic'); });
  // flush filler: bolted flange, cap with a hinge, flap over the keyhole
  const y = topY(cz), t = Math.atan2(topY(cz - .03) - topY(cz + .03), .06), G = new THREE.Group(); G.position.set(0, y + .001, cz); G.rotation.x = t; body.add(G);
  add(lathe([[.0525, -.004], [.0535, .001], [.052, .0036], [.0405, .0044], [.0395, .0015]], 'y', 56), 'cast', G); add(lathe([[.0385, .001], [.0382, .0058], [.0365, .0076], [.03, .0086], [.0285, .0074], [0, .0074]], 'y', 52), 'bar', G); add(lathe([[.0392, .0012], [.0402, .0022], [.0394, .0012]], 'y', 52), 'steel', G);
  for (let i = 0; i < 7; i++) { const a = i * .8976 + .45, p = [Math.sin(a) * .0465, .0052, Math.cos(a) * .0465]; add(new THREE.CylinderGeometry(.0036, .0036, .0034, 14), 'steel', G, p); add(new THREE.CylinderGeometry(.0019, .0019, .0006, 6), 'hole', G, [p[0], .0071, p[2]]); }
  add(rbox(.02, .0062, .011, .0025), 'bar', G, [0, .0078, .0375]); add(new THREE.CylinderGeometry(.0024, .0024, .024, 10), 'steel', G, [0, .0085, .0415], [0, 0, Math.PI / 2]); add(rbox(.0165, .0036, .031, .0016), 'cast', G, [0, .0094, -.007]); add(lathe([[.0074, 0], [.0072, .0024], [0, .003]], 'y', 22), 'steel', G, [0, .0108, -.0135]);
}
// Closes the gap between the tank and the top edge of a side panel; A = that edge
export function infill({ add, onTank }, A, e, m = 'plastic') {
  const C = new THREE.CatmullRomCurve3(A.map(p => V(...p)), false, 'centripetal').getPoints(26); add(upward(sheet((u, v) => { const a = C[Math.round(u * 26)], q = onTank(a.z, a.y - .006, e), x0 = Math.min(Math.abs(q.p.x) - .003, a.x - .004), t = v; return [e * (x0 + (a.x - .003 - x0) * t), a.y - .006 - .012 * Math.sin(t * 3.1416) + .003 * t, a.z]; }, 26, 8)), m).material.side = THREE.DoubleSide;
}

// ---- cockpit ----
// Clear screen with a bright cut edge, on two tubular stays with rubber-mounted bolts
export function screen({ add, both, up }, p, { H, w, rake = .5, top = .3 }) {
  const fn = (u, v) => { const t = u * 2 - 1, W = w * (1 - top * v * v) * (1 - .1 * v ** 8) * (.94 + .06 * Math.min(1, v * 6)); return [t * W, v * H * (1 - .05 * t * t - .17 * Math.abs(t) ** 5), -.09 * t * t * (w / .15) - v * H * rake + .03 * v * v]; }, at = (u, v, z = 0) => { const q = fn(u, v); return [p[0] + q[0], p[1] + q[1], p[2] + q[2] + z]; };
  add(sheet(fn, 30, 20), 'glass', up, p); const rim = []; for (let i = 0; i < 12; i++) rim.push(at(0, i / 12)); for (let i = 0; i < 18; i++) rim.push(at(i / 18, 1)); for (let i = 0; i < 12; i++) rim.push(at(1, 1 - i / 12)); for (let i = 0; i <= 18; i++) rim.push(at(1 - i / 18, 0)); add(tube(rim, .0017, 150, 6), 'edge', up);
  both(e => { const u = v => .5 + e * (.33 - v * .05), a = at(u(.1), .1, -.008), b = at(u(.42), .42, -.008); add(tube(bent([[e * .072, .0, .045], [e * .078, a[1] - .035, a[2] - .05], a, b], .03, 5), .0048, 44, 10), 'trim', up);
    for (const v of [.1, .42]) { const q = at(u(v), v), t = [1.571 - .45, 0, 0]; add(new THREE.CylinderGeometry(.0092, .0092, .009, 18), 'rubber', up, [q[0], q[1], q[2] - .003], t); add(new THREE.CylinderGeometry(.0052, .0062, .004, 14), 'steel', up, [q[0], q[1] + .001, q[2] + .004], t); add(new THREE.CylinderGeometry(.005, .005, .004, 6), 'steel', up, [q[0], q[1] - .004, q[2] - .0095], t); } });
}
// Xpulse: a moulded mask rises from the lamp cowl and hides the back of the meter; a short smoked visor is bolted to it
export function visor({ add, both, up }, p) {
  const H = .108, fn = (t, y, out = 0) => { const k = y / H, w = .116 * (1 + .05 * Math.sin(Math.min(1, k) * 2.6)) * (1 - .16 * Math.max(0, k - .75) ** 1.4), q = Math.abs(t), fold = Math.max(0, q - .56) / .44; return [p[0] + t * w, p[1] + y - .03 * q ** 3 * (1 - k * .6), p[2] - y * .4 - .012 * q * q - .05 * fold ** 1.5 + .007 * Math.exp(-((t / .2) ** 2)) * Math.max(0, 1 - k * .8) + out]; }; // folded back at the sides, faint ridge in the middle
  const face = (a, b, m, out, nu = 40, nv = 14, c = 0) => add(outward(sheet((u, v) => { const t = u * 2 - 1; return fn(t, a + (b(t) - a) * v + c * t * t * (1 - v), out); }, nu, nv), [p[0], p[1] + .05, p[2] - .3]), m, up);
  const top = t => H - .012 * t * t, high = t => .172 - .02 * t * t - .05 * Math.abs(t) ** 5; face(0, top, 'coat', 0); face(0, top, 'trim', -.004); face(0, t => .03 - .016 * t * t, 'trim', .0016, 40, 5);
  const line = (P, r, m) => add(tube(P, r, 70, 7), m, up), run = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)); line(run(26, u => fn(u * 2 - 1, 0)), .0028, 'trim'); line(run(26, u => fn(u * 2 - 1, top(u * 2 - 1), -.001)), .0026, 'trim'); both(e => line(run(10, v => fn(e, v * top(1))), .0028, 'trim'));
  // smoked visor over the top edge, bright where it was cut
  add(sheet((u, v) => { const t = (u * 2 - 1) * .9, a = H - .034; return fn(t, a + (high(t) - a) * v, .0045); }, 36, 14), 'smoke', up); line([...run(9, v => fn(-.9, H - .034 + (high(.9) - H + .034) * v, .0045)), ...run(24, u => fn((u * 2 - 1) * .9, high((u * 2 - 1) * .9), .0045)).slice(1, -1), ...run(9, v => fn(.9, high(.9) - (high(.9) - H + .034) * v, .0045))], .0013, 'edge');
  both(e => { for (const [t, y] of [[.34, H - .02], [.7, H - .024]]) { const q = fn(e * t, y, .0052); add(new THREE.CylinderGeometry(.0072, .0072, .003, 18).rotateX(1.571), 'rubber', up, q); add(new THREE.CylinderGeometry(.0044, .0052, .004, 14).rotateX(1.571), 'steel', up, [q[0], q[1], q[2] + .002]); }
    for (let i = 0; i < 3; i++) { const a = fn(e * (.3 + i * .035), .044 + i * .011, .0012), b = fn(e * (.56 - i * .02), .05 + i * .011, .0012); line([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .001, (a[2] + b[2]) / 2], b], .0019, 'hole'); } });
}
// Ignition lock with the key left in it, on the top yoke
export function ignition({ add, spin }, z = -.03) {
  add(lathe([[.0205, -.02], [.0205, .01], [.019, .0125], [.0135, .0132], [.0125, .0112], [0, .0112]], 'y', 34), 'black', spin, [0, .072, z]); add(lathe([[.0136, .0128], [.0146, .0138], [.0128, .0142], [.0126, .0125]], 'y', 34), 'steel', spin, [0, .072, z]); add(rbox(.0024, .016, .0085, .0006), 'steel', spin, [0, .091, z], [0, .5, 0]); add(rbox(.0072, .026, .021, .0034), 'plastic', spin, [0, .11, z], [0, .5, 0]); add(new THREE.TorusGeometry(.0085, .0011, 6, 26), 'steel', spin, [.002, .124, z - .004], [.5, .3, 0]);
}
// Hood over a round meter, with three screw bosses round the case
export function hood({ add, clock }, R) {
  add(sheet((u, v) => { const a = .16 + u * 2.822, k = Math.sin(u * Math.PI) ** .5, r = R * (1.235 - .02 * v); return [Math.cos(a) * r, Math.sin(a) * r, -.045 + v * (.045 + .03 * k)]; }, 44, 8), 'plastic', clock).material.side = THREE.DoubleSide; add(tube(Array.from({ length: 31 }, (_, i) => { const a = .16 + i / 30 * 2.822, k = Math.sin(i / 30 * Math.PI) ** .5; return [Math.cos(a) * R * 1.215, Math.sin(a) * R * 1.215, .03 * k]; }), .0022, 60, 7), 'trim', clock);
  for (const a of [-.7, -1.571, -2.44]) { add(rbox(.02, .02, .03, .006), 'cast', clock, [Math.cos(a) * R * 1.24, Math.sin(a) * R * 1.24, -.022], [0, 0, a]); add(new THREE.CylinderGeometry(.0042, .0042, .003, 14).rotateX(Math.PI / 2), 'steel', clock, [Math.cos(a) * R * 1.27, Math.sin(a) * R * 1.27, -.0065]); }
}
// Foam pad with a printed cover on the cross brace
export function barPad({ add, up, U, mat }, y, z, line) {
  mat.bpad = word('XPULSE', line, 150, 768, 160); const q = U(0, y + .002, z), G = new THREE.Group(); G.position.set(...q); G.rotation.x = -.62; up.add(G); add(rbox(.172, .04, .04, .013), 'rubber', G); add(new THREE.PlaneGeometry(.12, .025).rotateX(-Math.PI / 2).rotateY(Math.PI), 'bpad', G, [0, .0205, 0]); for (const x of [-.074, .074]) add(rbox(.007, .0412, .0412, .0125), 'plastic', G, [x, 0, 0]);
}
// Hand guard: an alloy strap from the bar end round to the clamp, carrying a moulded shield with a coloured deflector
export function handGuard({ add, swell }, h, e) {
  add(swell(bent([[e * .108, 0, 0], [e * .112, .002, .058], [e * .05, .004, .1], [-e * .09, .003, .112], [-e * .138, 0, .07], [-e * .138, 0, .012]], .034, 6), () => .0072, 70, 10).scale(1, 1.25, 1), 'alu', h); add(rbox(.02, .03, .032, .006), 'cast', h, [-e * .138, 0, .006]);
  const fn = d => (u, v) => { const x = -.128 + u * .232, t = v * 2 - 1, hi = .052 * Math.sin(Math.min(1, u * 1.9 + .36) * 1.571) * (1 - Math.max(0, (u - .74) / .26) ** 2 * .5), lo = hi * .78, zc = .116 - .062 * Math.max(0, u - .6) ** 1.3 * 2.2 - .012 * Math.max(0, .18 - u) / .18; return [e * x, .006 + (t > 0 ? hi : lo) * t, zc + d - .026 * t * t]; };
  add(sheet(fn(0), 34, 14), 'plastic', h).material.side = THREE.DoubleSide; add(sheet(fn(.0045), 34, 14), 'plastic', h); for (const v of [0, 1]) add(swell(Array.from({ length: 22 }, (_, i) => fn(.0022)(i / 21, v)), () => .0032, 50, 8), 'trim', h); for (const u of [0, 1]) add(swell(Array.from({ length: 9 }, (_, i) => fn(.0022)(u, i / 8)), () => .0032, 20, 8), 'trim', h);
  add(sheet((u, v) => fn(.0062)(.2 + u * .62, .62 + v * .24), 24, 5), 'line', h).material.side = THREE.DoubleSide; for (const u of [.24, .7]) { const q = fn(-.002)(u, .47); add(new THREE.CylinderGeometry(.0062, .0062, .01, 16).rotateX(Math.PI / 2), 'steel', h, [q[0], q[1], q[2]]); }
}
// Cast side brackets that carry the lamp, and the shell behind it
export function lampMount({ add, both, hg, bolt }, r) {
  both(e => { add(cast([[.004, .034], [-.02, .042], [-.075, .05], [-.135, .036], [-.14, .008], [-.09, -.014], [-.03, -.036], [.002, -.03]], r * 1.04, .009, e, { bevel: .003, seg: 40, holes: [[-.05, .012, .011], [-.085, .018, .009]] }), 'cast', hg); bolt(e * (r * 1.04 + .008), 0, -.012, e, .0085, 'steel', hg); });
}
