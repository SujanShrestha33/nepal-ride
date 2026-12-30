// The Duke 250: everything on it that no other bike shares. Kit functions as in buildBike.
import * as THREE from 'three';
import { loft } from './geo.js';
import { V, sheet, upward, skin, cast, circle, lathe, rbox, sideUV } from './shapes.js';
import { film, decal } from './hunter.js';

export const TANK = [[-.168, .745, .795, .05, 2.6], [-.11, .735, .855, .088, 3], [-.01, .73, .925, .118, 3.1], [.09, .73, .968, .138, 3], [.19, .738, .985, .142, 2.8], [.275, .765, .972, .118, 2.5], [.335, .81, .94, .062, 2.2]];
const SEAT1 = [[-.445, .79, .868, .08, 2.6], [-.415, .772, .86, .112, 3], [-.31, .75, .826, .137, 3.2], [-.2, .742, .802, .112, 3], [-.1, .748, .806, .074, 2.8], [-.05, .76, .802, .042, 2.4]];
const SEAT2 = [[-.79, .895, .93, .042, 2.5], [-.72, .872, .944, .08, 3], [-.6, .848, .934, .102, 3.2], [-.49, .826, .91, .11, 3.2], [-.425, .816, .872, .086, 2.8]];
const hex = c => '#' + c.toString(16).padStart(6, '0');

// Sharp two-tone blocks, seen from the side
export function paint(g, path, { second, line }) {
  path([[-.12, .8], [.16, .8], [.3, .7], [-.12, .7]]); g.fillStyle = hex(second); g.fill(); path([[-.12, .812], [.155, .812], [.17, .8], [-.12, .8]]); g.fillStyle = hex(line); g.fill();
  path([[.34, .98], [.37, .98], [.44, .7], [.41, .7]]); g.fill(); path([[-.9, .86], [-.5, .79], [-.28, .752], [-.28, .7], [-.9, .7]]); g.fillStyle = hex(second); g.fill();
}

export function body(k) {
  const { add, both, mat, line, f, box, rod, body, guard, sw, zr, rr, rw, bolt, tank, pad } = k;
  mat.word = film(1024, 256, (g, w, h) => { g.font = '800 226px "Baloo 2",sans-serif'; g.save(); g.translate(w / 2, h / 2 + 18); g.transform(1.25, 0, -.26, 1, 0, 0); g.fillStyle = hex(line); g.fillText('DUKE', 0, 0); g.restore(); });
  mat.badge = film(256, 128, (g, w, h) => { g.font = '800 104px "Baloo 2",sans-serif'; g.save(); g.translate(w / 2, h / 2 + 8); g.transform(1, 0, -.26, 1, 0, 0); g.fillStyle = hex(f.accent); g.fillText('250', 0, 0); g.restore(); });
  both(e => {
    // tank wings: hard-edged panels that reach forward past the fork
    const A = [[.112, .905, -.07], [.142, .952, .08], [.168, .955, .25], [.158, .925, .4]], B = [[.138, .835, -.1], [.172, .868, .09], [.206, .862, .29], [.178, .852, .475]], C = [[.112, .77, -.06], [.14, .748, .07], [.166, .728, .24], [.17, .778, .435]], D = [[.106, .72, .06], [.124, .655, .17], [.14, .632, .27], [.156, .722, .4]];
    const w = add(sideUV(skin([A, B, C], e, { bulge: .003, n: 30 })), 'paint'); add(skin([C.map(p => [p[0] - .004, p[1] + .004, p[2]]), D], e, { bulge: .004, n: 26 }), 'plastic'); decal(add, [w], e, 'word', .19, .905, .2, .05, .02); decal(add, [w], e, 'badge', .03, .85, .08, .04);
    for (let i = 0; i < 3; i++) box(e * (.152 + i * .002), .712 - i * .02, .29 + i * .004, .012, .008, .1 - i * .016, 'hole', body, [.1, 0, 0], .002); bolt(e * .173, .8, .4, e, .007);
    // black infill under the seat, then the slim tail
    add(cast([[-.05, .752], [-.2, .752], [-.36, .79], [-.42, .78], [-.34, .705], [-.24, .655], [-.12, .65], [-.06, .69]], .082, .036, e, { bevel: .01, smooth: false }), 'plastic');
    add(sideUV(skin([[[.102, .794, -.29], [.116, .842, -.47], [.1, .893, -.67], [.044, .93, -.86]], [[.12, .768, -.31], [.137, .812, -.49], [.114, .874, -.69], [.05, .918, -.885]], [[.1, .742, -.33], [.112, .78, -.5], [.088, .85, -.69], [.044, .902, -.87]]], e, { bulge: .002, n: 24 })), 'paint');
    rod([e * .1, .86, -.52], [e * .128, .872, -.56], .008, 'black'); beam2(k, [e * .126, .868, -.55], [e * .1, .905, -.72], .012, .022, 'plastic'); // grab handle
    // split tail lamp
    add(cast([[-.012, -.012], [.012, -.004], [.014, .01], [-.01, .006]], 0, .052, e, { bevel: .002, smooth: false }), 'tail', body, [e * .004, .918, -.902], [0, e * -.35, 0]);
  });
  pad(SEAT1); pad(SEAT2); add(loft([[-.875, .888, .925, .03, 3], [-.8, .868, .915, .042, 3], [-.6, .818, .86, .072, 3.4], [-.4, .765, .8, .078, 3.4], [-.2, .7, .75, .07, 3.4]], 4, 24), 'plastic');
  // arm for plate and indicators
  beam2(k, [0, .885, -.83], [0, .74, -.95], .05, .016, 'plastic'); beam2(k, [0, .74, -.95], [0, .64, -.965], .07, .012, 'plastic');
  guard(rr + .024, -.45, .9, rw + .01, 'plastic', sw, [0, rr, zr], .014, .35);
}
const beam2 = (k, a, b, w, h, m) => k.beam(a, b, w, h, m);

// Welded tube frame, bolt-on rear frame, radiator and the curved cast swingarm
export function frame({ add, both, rod, bolt, box, pipe, body, sw, zr, rr, rw, headY, headZ, by0 }) {
  both(e => {
    const n = { A: [e * .03, headY + .015, headZ - .02], B: [e * .034, headY - .11, headZ + .03], C: [e * .098, .775, .1], D: [e * .122, .56, .2], E: [e * .13, .585, -.13], F: [e * .112, by0 + .02, -.24], G: [e * .112, .745, -.17], H: [e * .1, .8, -.45], I: [e * .06, .868, -.74] };
    for (const [a, b, r] of ['AC', 'CG', 'BD', 'DE', 'CD', 'CE', 'GE', 'EF', 'BC'].map(q => [n[q[0]], n[q[1]], .0128])) { rod(a, b, r, 'frame', body, r, 14); }
    for (const q of 'CDEG') add(new THREE.SphereGeometry(.0155, 14, 10), 'frame', body, n[q]); for (const [a, b] of ['GH', 'HI', 'EH']) rod(n[a], n[b], .0105, 'frame', body, .0105, 12); add(cast([[-.2, by0 + .07], [-.29, by0 + .05], [-.3, by0 - .05], [-.24, by0 - .09], [-.19, by0 - .04]], .098, .018, e, { bevel: .005 }), 'cast'); bolt(e * .12, .56, .2, e, .009); bolt(e * .116, by0, -.25, e, .013);
    const P = [[-.225, by0 + .03], [-.34, by0 + .062], [-.47, by0 + .05], [-.6, rr + .036], [zr - .045, rr + .024], [zr - .05, rr - .022], [-.58, rr - .026], [-.44, by0 - .02], [-.225, by0 - .034]]; add(cast(P, rw / 2 + .022, .026, e, { bevel: .006, seg: 50, holes: [[-.33, by0 + .018, .017], [-.4, by0 + .014, .014], [-.462, by0 + .004, .011]] }), 'arm', sw); for (let i = 0; i < 5; i++) { const z = -.3 - i * .062; add(rbox(.006, .05 - i * .004, .006, .002), 'arm', sw, [e * (rw / 2 + .047), by0 + .012 - i * .007, z], [i % 2 ? .7 : -.7, 0, 0]); } // ribs cast into the arm
  });
  box(0, by0, -.28, rw + .05, .05, .05, 'arm', sw, undefined, .012);
  box(0, .635, .325, .23, .2, .03, 'black', body, [-.2, 0, 0]); for (let i = 0; i < 18; i++) box(0, .55 + i * .0098, .3575 - i * .0021, .205, .0022, .008, 'steel', body, [-.2, 0, 0], .0008); pipe([[.105, .55, .33], [.12, .47, .26], [.07, .5, .19]], .012, 'rubber'); pipe([[-.1, .72, .3], [-.09, .7, .22], [-.04, .68, .17]], .012, 'rubber');
}

// Bare header, a box hidden under the engine and a stubby silencer on the right
export function exhaust({ add, at, pipe, body, both, along, bolt }) {
  pipe([[-.02, .65, .215], [-.026, .636, .285], [-.04, .56, .318], [-.05, .42, .312], [-.056, .3, .265], [-.055, .222, .17], [-.045, .196, .06]], .0205, 'header', body, 70, 18); add(lathe([[.022, 0], [.036, .002], [.036, .012], [.024, .015]], 'y', 26).rotateX(1.7), 'steel', body, [-.02, .652, .212]);
  add(loft([[-.2, .165, .235, .075, 3.4], [-.15, .148, .245, .1, 3.8], [.06, .146, .245, .102, 3.8], [.13, .17, .238, .06, 3]], 4, 28), 'exh');
  const K = along(V(-.08, .2, -.13), V(-.172, .275, -.5)), l = K.l, r = .05, put = (g, m) => at(g.scale(.86, 1, 1.12), m, body, K.m);
  put(lathe([[.03, 0], [.04, .03], [r, .08], [r, l - .05]], 'y', 40), 'exh'); put(lathe([[r, l - .05], [r + .003, l - .046], [r + .001, l - .03], [r * .8, l - .004], [r * .62, l], [r * .58, l - .004], [r * .57, l - .05]], 'y', 40), 'satin').material.side = THREE.DoubleSide; put(new THREE.CircleGeometry(r * .58, 24).rotateX(-Math.PI / 2).translate(0, l - .04, 0), 'hole');
  put(sheet((u, v) => { const a = Math.PI * 1.5 + (v - .5) * 1.8, R = r + .007 - .005 * Math.abs(v * 2 - 1) ** 6; return [Math.sin(a) * R, .11 + u * (l - .19), Math.cos(a) * R]; }, 8, 14), 'alu').material.side = THREE.DoubleSide;
  both(e => { add(cast([[.235, .33], [.12, .275], [-.14, .25], [-.17, .205], [-.12, .16], [.08, .15], [.2, .2], [.25, .27]], .1, .02, e, { bevel: .006, smooth: false }), 'plastic'); bolt(e * .12, .225, .1, e, .006); }); // belly panel
}

// Face: one tall projector lamp between two daylight blades, set in a black mask with painted cheeks
export function face({ add, both, up, hg, hp, headY, headZ, box, beam }) {
  const m = new THREE.Group(); m.rotation.x = -.2; hg.add(m); const front = (P, d, mm, z, b = .003, holes = []) => add(cast(P, 0, d, 1, { bevel: b, smooth: false, holes, steps: 2 }).rotateY(-Math.PI / 2), mm, m, [0, 0, z]), mirror = P => [...P, ...P.slice().reverse().map(([x, y]) => [-x, y])];
  front(mirror([[.036, .108], [.088, .074], [.112, .012], [.082, -.052], [.046, -.118], [.022, -.13]]), .03, 'plastic', -.02, .01); front(mirror([[.028, .082], [.04, .064], [.04, -.052], [.026, -.09]]), .006, 'hole', .0105, .001);
  add(loft([[-.02, -.1, .09, .082, 2.8], [-.07, -.09, .075, .07, 2.8], [-.13, -.06, .05, .045, 2.6]].reverse(), 4, 28), 'plastic', m);
  both(e => {
    front([[.05, .086], [.066, .076], [.1, .012], [.074, -.046], [.05, -.096], [.043, -.086], [.063, -.042], [.086, .01], [.056, .07]].map(([x, y]) => [x * e, y]), .008, 'drl', .012, .002);
    add(cast([[.02, .062], [.012, .012], [-.02, -.05], [-.075, -.03], [-.125, .03], [-.06, .085]], .09, .012, e, { bevel: .004, smooth: false }), 'coat', m, [e * -.004, 0, 0], [0, e * .22, 0]);
    beam([hp[0] + e * .06, hp[1] + .01, hp[2] - .07], [e * .085, .0, .035], .016, .03, 'cast', up); beam([hp[0] + e * .05, hp[1] - .05, hp[2] - .07], [e * .085, -.1, .05], .014, .024, 'cast', up);
  });
  for (const [y, r] of [[.034, .024], [-.028, .021]]) { add(lathe([[r * .5, -.004], [r * .98, .006], [r * 1.08, .01], [r * 1.1, .002]], 'y', 32).rotateX(Math.PI / 2), 'chrome', m, [0, y, .013]); add(new THREE.SphereGeometry(r * .8, 24, 14).scale(1, 1, .55), 'lamp', m, [0, y, .014]); }
  add(sheet((u, v) => { const x = (u - .5) * .082, y = .086 - v * .178; return [x * (1 - .3 * Math.max(0, v - .6)), y, .031 - x * x * 3]; }, 8, 8), 'glass', m);
  add(upward(sheet((u, v) => { const t = u * 2 - 1, w = .098 - .036 * v; return [t * w, .1 + v * .046 - .02 * t * t, .012 - v * .036 - .03 * t * t]; }, 18, 8)), 'coat', m); // small wind deflector
}
export function draw(g, d, s, F, T, tell) {
  const o = '#ff6a13', w = '#f3f5f7', q = '#8a929b', bg = g.createLinearGradient(0, 0, 0, 320); bg.addColorStop(0, '#171b21'); bg.addColorStop(1, '#07090c'); g.fillStyle = bg; g.fillRect(0, 0, 512, 320);
  const max = Math.ceil(s.red / 1000) + 1; for (let i = 0; i < max * 4; i++) { const r = (i + 1) / (max * 4) * max * 1000, x = 22 + i * 468 / (max * 4), h = 26 + 22 * Math.min(1, i / (max * 2)); g.fillStyle = d.rpm >= r - 125 ? (r > s.red ? '#ff2a1c' : o) : r > s.red ? '#4a1512' : '#2a3038'; g.beginPath(); g.moveTo(x + 4, 62 - h); g.lineTo(x + 4 + 468 / (max * 4) - 3, 62 - h); g.lineTo(x + 468 / (max * 4) - 3, 62); g.lineTo(x, 62); g.fill(); }
  F(g, 18); for (let i = 1; i < max; i++) T(g, i, 22 + i * 468 / max, 76, q);
  F(g, 158, 700); T(g, Math.round(d.kmh), 330, 168, w, 'right'); F(g, 28); T(g, 'km/h', 344, 214, q, 'left');
  g.fillStyle = d.gear ? o : '#2fae55'; g.beginPath(); g.moveTo(410, 98); g.lineTo(494, 98); g.lineTo(482, 192); g.lineTo(398, 192); g.fill(); F(g, 84, 700); T(g, d.gear || 'N', 446, 150, '#0b0d10');
  g.fillStyle = '#39414b'; g.fillRect(22, 240, 468, 2); F(g, 28, 700); T(g, d.time, 22, 266, w, 'left'); F(g, 24); T(g, d.odo.toFixed(0) + ' km', 22, 298, q, 'left'); T(g, 'TRIP ' + d.trip.toFixed(1), 180, 298, q, 'left');
  for (let i = 0; i < 8; i++) { g.fillStyle = i < Math.ceil(d.fuel * 8) ? (d.fuel < .2 ? '#ff2a1c' : w) : '#2a3038'; g.fillRect(350 + i * 17.5, 256, 13, 18); } F(g, 20); T(g, 'FUEL', 490, 298, q, 'right');
  tell(g, 34, 110, d.left, '#3fe06a', 'l'); tell(g, 84, 110, d.right, '#3fe06a', 'r'); tell(g, 34, 160, d.high, '#4aa0ff', 'h');
}
