// Parts that only the Classic 350 has: teardrop tank trim, sprung saddle, toolboxes, headlamp shell with sunk-in dash, long-stem mirrors, flat silencer.
// Every function gets `k`, the building kit of the bike being made (see buildBike).
import * as THREE from 'three';
import { Geo, loft, tube } from './geo.js';
import { canvasTex } from './textures.js';
import { V, sheet, upward, cast, circle, lathe, rbox, merge } from './shapes.js';

// Finish of each colour: seat leather, engine, exhaust, fork covers, wheels and the style of the tank
export const finish = o => ({ seat: 0x1f1d1c, engine: 'black', pipe: 'black', fork: 'coat', alloy: false, tank: 'plain', ...o });
export const TANK = [[-.158, .728, .772, .045, 2.2], [-.12, .708, .818, .084, 2.3], [-.03, .693, .874, .124, 2.35], [.09, .686, .92, .15, 2.3], [.19, .687, .938, .158, 2.25], [.285, .696, .934, .15, 2.2], [.355, .717, .914, .124, 2.15], [.4, .748, .884, .08, 2.1], [.418, .785, .85, .034, 2]];
const EDGE = [[.43, .782], [.33, .848, .2, .872, .08, .85], [.0, .835, -.08, .8, -.17, .748]]; // where red paint meets chrome

// Paint seen from the side. `metal` draws the matching map of what is chrome and what is paint.
export function paint(g, W, H, path, { base, line, f, metal }) {
  const chrome = metal ? 'rgb(0,26,255)' : '#e6e9eb'; g.fillStyle = metal ? 'rgb(0,122,31)' : '#' + base.toString(16).padStart(6, '0'); g.fillRect(0, 0, W, H); if (f.tank !== 'chrome') return;
  path([...EDGE, [-.17, .6], [.43, .6]]); g.fillStyle = chrome; g.fill(); if (metal) return; path(EDGE); g.strokeStyle = '#' + line.toString(16).padStart(6, '0'); g.lineWidth = 11; g.stroke();
}
// Tank badge, 512 x 224
export const badgeTex = style => canvasTex(512, 224, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const word = (s, y, px, c, edge) => { g.font = `700 ${px}px "Baloo 2",sans-serif`; if (edge) { g.strokeStyle = edge; g.lineWidth = 9; g.strokeText(s, w / 2, y); } g.fillStyle = c; g.fillText(s, w / 2, y); };
  if (style === 'enamel') { const s = () => { g.beginPath(); g.moveTo(96, 40); g.quadraticCurveTo(w / 2, 4, 416, 40); g.quadraticCurveTo(424, 150, w / 2, 214); g.quadraticCurveTo(88, 150, 96, 40); }; s(); g.fillStyle = '#c9a54a'; g.fill(); g.save(); g.translate(w / 2, h / 2); g.scale(.93, .9); g.translate(-w / 2, -h / 2); s(); g.fillStyle = '#1c4f8f'; g.fill(); g.clip(); g.fillStyle = '#d9b04c'; g.fillRect(0, 74, w, 66); g.fillStyle = '#1f6a4a'; g.fillRect(0, 140, w, 90); g.restore(); word('CLASSIC', 110, 60, '#10233f'); word('350', 166, 46, '#f1e6c4'); return; }
  if (style === 'panel') { const s = d => { g.beginPath(); g.moveTo(40 + d, 26 + d); g.lineTo(330, 16 + d); g.quadraticCurveTo(486 - d, 26 + d, 486 - d, 116); g.quadraticCurveTo(486 - d, 200 - d, 330, 208 - d); g.lineTo(60 + d, 204 - d); g.quadraticCurveTo(24 + d, 120, 40 + d, 26 + d); }; s(0); g.fillStyle = '#d58a2c'; g.fill(); s(8); g.fillStyle = '#f1efe9'; g.fill(); word('CLASSIC', 88, 84, '#b3161c'); word('350', 154, 68, '#b3161c'); return; }
  word('CLASSIC', 80, 92, style === 'red' ? '#b01218' : '#dcc07c', style === 'red' ? '#efe3c0' : '#0d1a14'); word('350', 160, 70, style === 'red' ? '#b01218' : '#dcc07c', style === 'red' ? '#efe3c0' : '#0d1a14');
}, { repeat: false });

export function tankTrim({ add, both, onTank, topY, mat, f, bolt, body }) {
  mat.badge = new THREE.MeshPhysicalMaterial({ map: badgeTex({ chrome: 'red', panel: 'panel', enamel: 'enamel' }[f.tank] || 'gold'), transparent: true, roughness: .35, clearcoat: .7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  both(e => {
    const w = f.tank === 'enamel' ? .15 : .185, h = w * .4375, at = (z, y, out) => { const q = onTank(z, y, e); return [q.p.x + e * out, y, z]; };
    add(sheet((u, v) => at(.172 - e * (u - .5) * w, .822 + (v - .5) * h, .0016), 20, 8), 'badge');
    // knee pad: a rubber teardrop with ribs
    const T = (a, r) => { const c = Math.cos(a), s = Math.sin(a); return [-.02 + c * (c > 0 ? .066 : .092) * r, .776 + s * (.05 - .014 * Math.max(0, -c)) * r - .012 * Math.max(0, -c) * r]; };
    add(sheet((u, v) => { const [z, y] = T(u * 6.28319, v); return at(z, y, .0085 * (1 - v ** 7) + .0004); }, 34, 6), 'rubber');
    for (let i = -3; i <= 3; i++) { const y0 = i * .0118, l = Math.sqrt(1 - (y0 / .047) ** 2); add(tube(Array.from({ length: 8 }, (_, j) => { const t = j / 7 * 2 - 1, z = -.026 + t * .068 * l; return at(z, .774 + y0 - .008 * Math.max(0, -t), .0098); }), .0026, 12, 6), 'plastic'); }
  });
  const z = .165, y = topY(z), t = [-.05, 0, 0]; add(lathe([[.045, -.002], [.0465, .003], [.044, .007], [.0405, .0085]], 'y', 44), 'chrome', body, [0, y, z], t); // big polished cap with a flip-up key cover
  add(lathe([[.0405, .007], [.039, .013], [.032, .0185], [.018, .022], [0, .0232]], 'y', 44), 'chrome', body, [0, y, z], t); add(new THREE.SphereGeometry(1, 26, 12).scale(.017, .007, .0245), 'chrome', body, [0, y + .0215, z - .004], t); add(rbox(.02, .004, .006, .0015), 'steel', body, [0, y + .0275, z - .024], [-.35, 0, 0]);
}

// Leather seat with a seam all round. The Classic's is one wide saddle on two springs.
const SADDLE = [[-.505, .796, .83, .06, 2.3], [-.49, .772, .848, .1, 2.5], [-.44, .75, .862, .137, 2.7], [-.36, .735, .848, .147, 2.8], [-.27, .726, .82, .134, 2.7], [-.19, .728, .806, .104, 2.5], [-.12, .738, .802, .074, 2.4], [-.075, .75, .796, .044, 2.2]];
export function saddle({ add, both, body, rod }, Q = SADDLE, springs = true) {
  const top = add(loft(Q, 7, 44), 'seat'); add(loft(Q.map(q => [q[0] * .985 - .003, q[1] - .014, q[1] + .024, q[3] * .95, 4]), 5, 24), 'plastic'); top.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), side = (t, s, out) => { const z = Q.at(-1)[0] - .017 - t * (Q.at(-1)[0] - Q[0][0] - .038), i = Math.max(1, Q.findIndex((q, j) => j && q[0] >= z)), a = Q[i - 1], b = Q[i], k = (z - a[0]) / (b[0] - a[0]), lo = a[1] + (b[1] - a[1]) * k, hi = a[2] + (b[2] - a[2]) * k, y = lo + (hi - lo) * (.5 + s / 2); ray.set(V(1, y, z), V(-1, 0, 0)); const h = ray.intersectObject(top)[0]; return [(h ? h.point.x : b[3]) + out, y, z]; }; // a point on the real leather surface
  both(e => { const pts = Array.from({ length: 40 }, (_, i) => { const p = side(.01 + i / 39 * .98, .18, .0004); return [p[0] * e, p[1], p[2]]; }); add(tube(pts, .0026, 60, 6), 'seat'); // welt
    const g = new Geo(); for (let i = 0; i < 62; i++) { const a = side(.01 + i / 62 * .98, .36, .0015), b = side(.01 + (i + .55) / 62 * .98, .36, .0015), d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); g.m = new THREE.Matrix4().compose(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize()), V(1, 1, 1)); g.box(0, 0, 0, .0016, .0016, l, 0xffffff); } const s = g.build(); if (e < 0) s.scale(-1, 1, 1); add(s, 'stitch').material.side = THREE.DoubleSide;
    if (!springs) return; const sp = []; for (let i = 0; i <= 90; i++) { const A = i / 90 * 6.28319 * 5; sp.push([e * .082 + Math.cos(A) * .019, .672 + i / 90 * .085, -.43 + Math.sin(A) * .019]); } add(tube(sp, .0032, 90, 6), 'chrome'); rod([e * .082, .655, -.43], [e * .082, .765, -.43], .006, 'black'); add(lathe([[0, .664], [.024, .664], [.024, .672], [0, .672]], 'y', 20), 'black', body, [e * .082, 0, -.43]);
  });
}

// Triangular toolboxes, battery box on the left, round air filter on the right and wheel guard rails
export function sides({ add, both, box, bolt, pipe, rod, beam, cylX, body, zr, rr }) {
  const P = [[-.225, .655], [-.33, .642], [-.462, .592], [-.474, .56], [-.42, .47], [-.35, .398], [-.29, .372], [-.232, .382], [-.214, .46], [-.21, .58]];
  both(e => {
    add(cast(P, .083, .056, e, { bevel: .02, seg: 54, steps: 4 }), 'coat'); 
    add(cast(circle(0, 0, 1, 26).map(([a, b]) => [-.325 + a * .042 * (1 - .25 * b) , .545 + b * .0135 - a * .008]), .141, .003, e, { bevel: .001, seg: 40 }), 'gold'); add(cast(circle(0, 0, 1, 20).map(([a, b]) => [-.325 + a * .031, .545 + b * .0075 - a * .006]), .1435, .0014, e, { bevel: 0, seg: 30 }), 'black');
    add(cast(circle(-.255, .612, .0125, 18), .135, .009, e, { bevel: .002 }), 'chrome'); box(e * .1445, .612, -.255, .001, .003, .013, 'hole'); 
    beam([e * .09, .665, -.2], [e * .09, .6, -.49], .012, .02, 'black');
  });
  add(rbox(.05, .15, .135, .012), 'plastic', body, [.108, .565, -.125]); for (const y of [.515, .615]) add(rbox(.054, .008, .137, .002), 'black', body, [.109, y, -.125]); bolt(.133, .565, -.085, 1, .006); rod([.128, .5, -.165], [.128, .635, -.165], .003, 'steel');
  add(lathe([[0, .145], [.045, .1445], [.066, .141], [.079, .133], [.085, .118], [.085, .062], [.076, .052], [.03, .05]].map(p => [p[0], -p[1]]), 'x', 44).scale(1, 1.12, 1), 'coat', body, [0, .575, -.112]); add(lathe([[.0855, .1], [.0868, .102], [.0868, .108], [.0855, .11]].map(p => [p[0], -p[1]]).reverse(), 'x', 44).scale(1, 1.12, 1), 'black', body, [0, .575, -.112]); bolt(-.145, .575, -.112, -1, .009, 'chrome');
  // rails that keep clothes out of the wheel, left side
  for (const [R, a, b] of [[.335, -1.62, -.02], [.285, -1.55, -.12], [.235, -1.45, -.25]]) pipe(Array.from({ length: 12 }, (_, i) => { const t = a + (b - a) * i / 11; return [.112, rr + Math.cos(t) * R, zr + Math.sin(t) * R]; }), .0052, 'black', body, 40, 8); for (const t of [-1.45, -.8, -.25]) rod([.112, rr + Math.cos(t) * .235, zr + Math.sin(t) * .235], [.112, rr + Math.cos(t) * .335, zr + Math.sin(t) * .335], .0048, 'black');
}

// Deep mudguard: v runs across. On the chrome-and-red bike the sides are chrome and the middle carries the colour.
export function mudguard({ add, f }, R, a0, a1, w, skirt, p, c) {
  const F = (d, lo = 0, hi = 1) => (u, v) => { v = lo + (hi - lo) * v; const a = a0 + (a1 - a0) * u, t = v * 2 - 1, q = Math.abs(t), end = Math.min(1, Math.min(u, 1 - u) * 11) ** .5, side = Math.max(0, q - .6) / .4, x = Math.sign(t) * w / 2 * Math.sin(Math.min(1, q / .74) * 1.5708), r = R + .034 * Math.cos(Math.min(1, q / .74) * 1.5708) - skirt * side * (.3 + .7 * end) + d; return [x * (1 + d * 8), Math.cos(a) * r, Math.sin(a) * r]; };
  const m = f.tank === 'chrome' ? 'chrome' : 'coat', edge = (v, r, mm, d = 0) => add(tube(Array.from({ length: 27 }, (_, i) => F(d)(i / 26, v)), r, 54, 7), mm, p, c); add(upward(sheet(F(0), 46, 28)), m, p, c); edge(0, .0042, m); edge(1, .0042, m); for (const u of [0, 1]) add(tube(Array.from({ length: 17 }, (_, i) => F(0)(u, i / 16)), .0036, 34, 6), m, p, c);
  if (m === 'chrome') { add(upward(sheet(F(.0012, .3, .7), 46, 12)), 'coat', p, c); for (const v of [.295, .705]) edge(v, .0015, 'line', .0012); }
  return (a, t) => { const q = F(0)((a - a0) / (a1 - a0), t); return [c[0] + q[0], c[1] + q[1], c[2] + q[2]]; };
}

// Headlamp shell from the lamp back over the forks, with a peak and pilot lamps
export function shell({ add, both, up, hg, headY, hl, headZ, hr }) {
  const z1 = hl[2] - headZ, o = add(loft([[z1 - .002, hl[1] - hr * 1.02, hl[1] + hr * 1.02, hr * 1.02, 2], [z1 - .03, hl[1] - hr * 1.06, 1.052, hr * 1.07, 2.1], [z1 - .07, hl[1] - hr * .99, 1.075, hr * 1.12, 2.3], [z1 - .115, hl[1] - hr * .8, 1.068, .108, 2.6], [.04, .885, 1.042, .114, 2.8], [-.005, .905, 1.016, .112, 2.8], [-.035, .925, 1.0, .1, 2.6], [-.048, .945, .988, .07, 2.3]], 5, 44), 'coat', up), q = o.geometry, z = q.attributes.position, k = []; for (let i = 0; i < q.index.count; i += 3) { const t = [0, 1, 2].map(j => q.index.getX(i + j)); if (!t.every(j => z.getZ(j) > z1 - .003)) k.push(...t); } q.setIndex(k); q.translate(0, -headY, 0); // open at the lamp
  add(lathe([[hr * 1.03, -.012], [hr * 1.085, -.01], [hr * 1.1, 0], [hr * 1.08, .011], [hr * 1.02, .016], [hr * .97, .012]], 'y', 56).rotateX(Math.PI / 2), 'chrome', hg); // wide polished rim
  add(upward(sheet((u, v) => { const a = .3 + u * 2.54, w = Math.sin(u * Math.PI) ** .55, R = hr * 1.1 + .004 * v; return [Math.cos(a) * R, Math.sin(a) * R, .002 + v * .036 * w]; }, 30, 5)), 'coat', hg);
  both(e => { const q = [e * .079, 1.022 - headY, z1 - .05]; add(lathe([[0, -.03], [.013, -.024], [.0175, -.004], [.0175, .003], [.0148, .006]], 'y', 26).rotateX(Math.PI / 2 - .15), 'chrome', up, q); add(new THREE.SphereGeometry(.0148, 18, 12).scale(1, 1, .5), 'lamp', up, [q[0], q[1] + .001, q[2] + .004]); });
}
export const DASH = { R: .056, y: .024, lcd: [.086, .0323, -.0605], key: [-.088, -.036], pod: [.088, -.036, .026] };
// Black panel let into the shell: round speedometer, small display under it, key on the left, turn dial on the right
export function dash({ add, clock, face, screen, podMat, box }) {
  const { R, y, lcd, key, pod } = DASH, plate = (g, m, z) => add(g.rotateY(-Math.PI / 2), m, clock, [0, 0, z]), out = [[-.112, -.02], [-.122, -.052], [-.108, -.078], [-.06, -.088], [.06, -.088], [.108, -.078], [.122, -.052], [.112, -.02], [.086, .045], [.055, .078], [0, .088], [-.055, .078], [-.086, .045]];
  plate(cast(out, 0, .03, 1, { bevel: .006, seg: 60, steps: 3 }), 'cast', -.026); plate(cast(out.map(p => [p[0] * 1.035, p[1] * 1.045]), 0, .034, 1, { bevel: .006, seg: 60 }), 'coat', -.05);
  const ring = (r, x, yy, m = 'chrome', h = 1) => add(lathe([[r * 1.0, -.004], [r * 1.03, .006 * h], [r * 1.09, .0105 * h], [r * 1.15, .009 * h], [r * 1.19, .003 * h], [r * 1.19, -.006]], 'y', 60).rotateX(Math.PI / 2), m, clock, [x, yy, .005]), glass = (r, x, yy, z = .009) => add(lathe([[r * 1.04, 0], [r * .8, .003], [r * .4, .0048], [0, .0052]], 'y', 32).rotateX(Math.PI / 2), 'lens', clock, [x, yy, z]);
  ring(R, 0, y); glass(R, 0, y); const g = new THREE.CircleGeometry(R * 1.02, 56), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (192 + uv.getY(i) * 512) / 704); screen(g, face, 0, y); g.translate(0, 0, .0105);
  const [w, h, ly] = lcd; box(0, ly, .0045, w + .018, h + .013, .008, 'chrome', clock, undefined, .004); box(0, ly, .0068, w + .008, h + .005, .005, 'hole', clock, undefined, .002); const l = new THREE.PlaneGeometry(w, h), lu = l.attributes.uv; for (let i = 0; i < 4; i++) lu.setY(i, lu.getY(i) * 192 / 704); l.translate(0, 0, .0138); screen(l, face, 0, ly); add(new THREE.PlaneGeometry(w, h), 'lens', clock, [0, ly, .0102]);
  const [kx, ky] = key; add(lathe([[.0245, 0], [.0245, .005], [.022, .0075], [.0165, .008], [.0155, .005], [0, .005]], 'y', 40).rotateX(Math.PI / 2), 'chrome', clock, [kx, ky, .003]); add(new THREE.CylinderGeometry(.0105, .0105, .006, 26).rotateX(Math.PI / 2), 'steel', clock, [kx, ky, .008]); add(rbox(.0032, .015, .024, .001), 'steel', clock, [kx, ky, .02], [0, 0, .5]); add(rbox(.0075, .026, .024, .0035), 'plastic', clock, [kx, ky, .04], [0, 0, .5]); // key left in the lock
  ring(pod[2], pod[0], pod[1], 'chrome', .8); glass(pod[2], pod[0], pod[1], .006); const pg = new THREE.CircleGeometry(pod[2] * 1.02, 36).translate(0, 0, .0092); screen(pg, podMat, pod[0], pod[1]);
  for (const x of [-.043, .043]) add(new THREE.CylinderGeometry(.0052, .0052, .004, 6).rotateX(Math.PI / 2), 'alu', clock, [x * 1.62, -.071, .0045]);
}
// One solid clamp across the bar with four bolts
export function clamp({ add, up, U, by, bz, screw, box }) { const q = U(0, by + .012, bz + .018); add(rbox(.128, .046, .052, .009), 'cast', up, q); box(q[0], q[1] - .002, q[2], .1286, .0018, .0526, 'hole', up, undefined, .0004); for (const x of [-.05, .05]) for (const z of [-.014, .014]) screw(up, x, q[1] + .0235, q[2] + z, .0062, 'y'); add(rbox(.062, .0025, .024, .001), 'bar', up, [0, q[1] + .0235, q[2]]); }

// Round mirror on a long straight chrome stem
export function mirror({ add, up, swell }, e, foot) {
  const R = .055, c = [foot[0] + e * .115, foot[1] + .205, foot[2] + .03], back = [c[0] - e * .012, c[1] - .014, c[2] + .026], r2 = [.1, e * .2, 0];
  add(lathe([[.0165, .012], [.0165, .032], [.0135, .036], [.0135, .04]], 'y', 22), 'cast', up, foot); add(new THREE.CylinderGeometry(.0145, .0145, .011, 6), 'chrome', up, [foot[0], foot[1] + .044, foot[2]]);
  add(swell([[foot[0], foot[1] + .042, foot[2]], [foot[0], foot[1] + .064, foot[2] + .001], [foot[0] + e * .012, foot[1] + .078, foot[2] + .006], [foot[0] + e * .06, foot[1] + .135, foot[2] + .034], back], () => .0062, 34, 14), 'chrome', up); add(new THREE.SphereGeometry(.0115, 18, 14), 'chrome', up, back);
  const o = { rot: r2 }; add(lathe([[0, .026], [.35, .025], [.65, .0215], [.86, .0145], [.97, .005], [1, -.003], [1, -.0125], [.985, -.0155], [.95, -.0165], [.92, -.0155], [.91, -.009]].reverse(), 'y', 52).rotateX(Math.PI / 2).scale(R, R, 1), 'mshell', up, c, o.rot).rotation.order = 'YXZ';
  add(lathe([[.985, -.013], [1.018, -.011], [1.026, -.007], [1.016, -.002]].reverse(), 'y', 52).rotateX(Math.PI / 2).scale(R, R, 1), 'chrome', up, c, o.rot).rotation.order = 'YXZ';
  const n = V(0, 0, -.0118).applyEuler(new THREE.Euler(r2[0], r2[1], 0, 'YXZ')), g = add(new THREE.CircleGeometry(.925, 52).scale(R, R, 1).rotateY(Math.PI), 'mirror' + (e > 0 ? 'L' : 'R'), up, [c[0] + n.x, c[1] + n.y, c[2] + n.z], r2); g.rotation.order = 'YXZ';
}

// Header that bulges forward, runs low along the engine, and a long flat silencer with a small tail pipe
export function exhaust({ add, at, pipe, beam, body, along, f }) {
  const m = f.pipe === 'chrome' ? 'pipe' : 'exh', p = [[-.02, .628, .18], [-.026, .626, .25], [-.042, .594, .316], [-.062, .508, .35], [-.09, .39, .338], [-.118, .262, .282], [-.142, .196, .18], [-.154, .176, .04], [-.158, .174, -.12], [-.16, .176, -.27]];
  pipe(p, .0215, m, body, 90, 18); add(lathe([[.022, 0], [.037, .002], [.037, .012], [.024, .015]], 'y', 28).rotateX(1.52), 'steel', body, [p[0][0], p[0][1], p[0][2] - .002]); for (const z of [-.012, .012]) add(new THREE.CylinderGeometry(.006, .006, .02, 6).rotateX(Math.PI / 2), 'alu', body, [p[0][0] + z * 2.4, p[0][1] + z * .6, p[0][2] + .014]);
  const K = along(V(-.16, .176, -.255), V(-.188, .2, -.985)), l = K.l, r = .0485, put = (g, mm) => at(g, mm, body, K.m);
  put(lathe([[.0225, -.02], [.026, -.004], [.0275, .02], [.036, .06], [.045, .098], [r, .13], [r, l - .17], [r * .985, l - .14], [r * .9, l - .115], [r * .66, l - .094], [.026, l - .086], [.0245, l - .08], [.0245, l - .004], [.0225, l], [.0195, l - .003], [.019, l - .05]], 'y', 44), m).material.side = THREE.DoubleSide; put(new THREE.CircleGeometry(.02, 22).rotateX(-Math.PI / 2).translate(0, l - .04, 0), 'hole');
  for (const y of [.118, l - .2]) put(lathe([[r, y], [r + .003, y + .002], [r + .003, y + .015], [r, y + .017]], 'y', 40), m); put(lathe([[.0275, .004], [.031, .006], [.031, .022], [.0285, .024]], 'y', 30), 'steel');
  beam([-.172, .24, -.66], [-.112, .4, -.55], .006, .03, 'black'); const s = K.m; // foot of the bracket
}

// Tail: a housing on the mudguard with a round lamp, and the plate below
export function tail({ add, both, rod, body, beam }) {
  const y = .612, z = -1.03; add(loft([[z - .012, y - .05, y + .05, .05, 2], [z + .03, y - .052, y + .052, .052, 2.1], [z + .09, y - .05, y + .05, .048, 2.4], [z + .17, y - .03, y + .05, .04, 2.8]], 4, 32), 'tailbox'); add(new THREE.SphereGeometry(.045, 30, 12, 0, 6.2832, 0, 1.571).rotateX(-Math.PI / 2).scale(1, 1, .5), 'tail', body, [0, y, z - .012]); add(lathe([[.044, -.004], [.051, -.003], [.053, .004], [.05, .01]], 'y', 44).rotateX(-Math.PI / 2), 'chrome', body, [0, y, z - .012]);
  both(e => { const p = [e * .125, y - .035, z + .06]; rod([e * .03, y - .03, z + .06], p, .0066, 'black'); add(lathe([[0, .03], [.013, .027], [.021, .012], [.0225, -.004]].reverse(), 'y', 26, true).rotateX(Math.PI / 2), 'chrome', body, p); add(new THREE.SphereGeometry(.0215, 22, 10, 0, 6.2832, 0, 1.571).rotateX(-Math.PI / 2).scale(1, 1, .75), e > 0 ? 'blinkL' : 'blinkR', body, [p[0], p[1], p[2] - .004]); });
  beam([0, y - .04, z + .05], [0, y - .2, z - .1], .07, .008, 'black'); return [y - .165, z - .11];
}
