// Parts that only the Himalayan 450 has. Every function gets the building kit of the bike being made (see buildBike).
import * as THREE from 'three';
import { loft } from './geo.js';
import { V, skin, cast, circle, lathe, rbox, sideUV } from './shapes.js';
import { decal } from './hunter.js';
import { hex, word, rack, highPipe } from './xpulse.js'; import { bent, infill } from './tall.js';

export const TANK = [[-.178, .768, .828, .06, 2.6], [-.11, .748, .888, .106, 2.9], [-.01, .735, .962, .148, 3.1], [.11, .735, 1.026, .178, 3], [.23, .745, 1.056, .188, 2.8], [.335, .775, 1.048, .166, 2.6], [.415, .83, 1.012, .11, 2.4], [.46, .885, .968, .05, 2.1]];
export const TOP = { spine: [.0, .43, .043, .056, .1], cap: .135, pad: [-.15, -.035, .046], knee: [-.085, .822, .055, .03] };
const FRONT = [[-.45, .82, .912, .088, 2.6], [-.418, .803, .906, .122, 3], [-.32, .787, .864, .14, 3.2], [-.2, .78, .84, .124, 3.1], [-.095, .782, .85, .088, 2.8], [-.035, .795, .85, .052, 2.4]];
const REAR = [[-.81, .905, .944, .055, 2.5], [-.75, .884, .958, .092, 3], [-.62, .86, .948, .114, 3.2], [-.49, .842, .93, .12, 3.2], [-.428, .834, .896, .096, 2.8]];

// One colour over a dark lower band, with a twin line between them
export function paint(g, path, { second, line }) {
  const top = [[-.2, .792], [-.02, .792], [.06, .818], [.52, .818]]; path([...top, [.52, .6], [-.2, .6]]); g.fillStyle = hex(second); g.fill(); path(top); g.strokeStyle = hex(line); g.lineWidth = 9; g.stroke();
  path([[-.2, .804], [-.02, .804], [.06, .83], [.52, .83]]); g.lineWidth = 3; g.stroke();
  path([[-.2, .742], [-.45, .772], [-.7, .838], [-.92, .885], [-.92, .7], [-.2, .66]]); g.fillStyle = hex(second); g.fill(); path([[-.2, .742], [-.45, .772], [-.7, .838], [-.92, .885]]); g.lineWidth = 7; g.stroke();
}
export function body(k) {
  const { add, both, mat, line, bolt, box, pipe, rod, body, guard, sw, zr, rr, rw, tank, saddle } = k;
  mat.word = word('HIMALAYAN', line, 170); mat.badge = word('450', line, 128, 384, 160);
  both(e => {
    decal(add, [tank], e, 'word', .095, .882, .25, .046, .02);
    // radiator shroud: two folded panels with louvres, bolted to the tank
    const A = [[.15, .812, .1], [.186, .828, .23], [.19, .835, .37], [.156, .845, .485]], B = [[.168, .735, .14], [.21, .73, .265], [.21, .725, .385], [.17, .752, .495]], C = [[.13, .6, .25], [.152, .556, .33], [.154, .55, .4], [.132, .61, .455]];
    infill(k, A, e); const w = add(skin([A, B, C], e, { bulge: .004, n: 28 }), 'plastic'); decal(add, [w], e, 'badge', .32, .782, .1, .042, 0); for (let i = 0; i < 5; i++) box(e * (.2 - i * .009), .7 - i * .024, .355, .014, .009, .085 - i * .008, 'hole', body, [.08, 0, 0], .002); bolt(e * .172, .79, .17, e, .0075); bolt(e * .178, .8, .43, e, .0075);
    // tubular tank guard: tight bends, a cross rail and flanged feet
    pipe(bent([[e * .135, .7, .45], [e * .205, .755, .5], [e * .214, .95, .458], [e * .212, .962, .3], [e * .207, .83, .235], [e * .14, .745, .22]], .045), .0092, 'black', body, 190, 14); rod([e * .2115, .862, .48], [e * .2095, .862, .254], .0072, 'black', body, .0072, 12);
    for (const [x, y, z] of [[.133, .7, .45], [.138, .745, .22]]) { add(rbox(.012, .036, .03, .004), 'black', body, [e * x, y, z]); bolt(e * (x + .006), y + .009, z, e, .0068, 'steel'); bolt(e * (x + .006), y - .009, z, e, .0068, 'steel'); }
    // side cover and tail
    add(cast([[-.05, .79], [-.2, .785], [-.36, .785], [-.41, .765], [-.34, .67], [-.26, .59], [-.13, .575], [-.06, .65]], .086, .04, e, { bevel: .013, smooth: false }), 'plastic'); bolt(e * .127, .75, -.33, e, .007); bolt(e * .127, .615, -.16, e, .007); add(cast(circle(-.2, .69, .032, 22), .124, .005, e, { bevel: .002 }), 'black');
    add(sideUV(skin([[[.116, .796, -.2], [.134, .838, -.42], [.12, .9, -.66], [.076, .934, -.86]], [[.132, .768, -.22], [.154, .796, -.43], [.136, .866, -.67], [.084, .914, -.885]], [[.11, .728, -.26], [.126, .75, -.44], [.112, .826, -.66], [.074, .888, -.87]]], e, { bulge: .004, n: 28 })), 'paint');
  });
  saddle(FRONT); saddle(REAR); rack(k, -.73, -.97, .972, .092); add(loft([[-.9, .865, .92, .055, 3], [-.8, .85, .905, .072, 3.4], [-.6, .8, .86, .092, 3.6], [-.38, .74, .81, .094, 3.6]], 4, 28), 'plastic');
  guard(rr + .024, -.35, .95, rw + .02, 'plastic', sw, [0, rr, zr], .012, .35);
}
// Cast alloy swingarm, tapering to the axle, with three windows
export function arm({ both, rod, bolt, add, sw, zr, rr, rw, by0 }) {
  const x = rw / 2 + .036, L = -.235 - zr, z = t => -.235 - L * t, y = t => by0 + (rr - by0) * t; both(e => {
    add(cast([[z(-.03), y(0) + .036], [z(.3), y(.3) + .046], [z(.7), y(.7) + .034], [z(1.02), rr + .034], [z(1.09), rr + .018], [z(1.09), rr - .02], [z(1.02), rr - .03], [z(.7), y(.7) - .026], [z(.3), y(.3) - .03], [z(-.03), y(0) - .034]], x - .012, .028, e, { bevel: .006, seg: 50, holes: [[z(.24), y(.24) + .008, .02], [z(.43), y(.43) + .006, .017], [z(.6), y(.6) + .004, .013]] }), 'arm', sw); bolt(e * (x + .015), rr, zr - .03, e, .0065, 'steel', sw); bolt(e * (x + .015), rr, zr + .07, e, .0065, 'steel', sw); });
  rod([.1, by0 - .012, -.32], [-.1, by0 - .012, -.32], .024, 'arm', sw, .024, 18);
}
export const exhaust = k => highPipe(k, { p: [[-.02, .732, .2], [-.024, .726, .27], [-.046, .67, .34], [-.082, .56, .36], [-.12, .468, .322], [-.15, .43, .24], [-.163, .432, .1], [-.168, .464, -.04], [-.167, .525, -.15], [-.165, .595, -.255]], a: [-.165, .585, -.24], b: [-.196, .755, -.745], r: .053, head: 'header', can: 'alu', cap: 'black', flat: .9 });
// Radiator with side tanks and guard bars, hoses, water pump
export function engine({ add, both, box, pipe, rod, bolt, cylX, body, ey }) {
  const r = [-.12, 0, 0]; box(0, .67, .395, .23, .25, .026, 'black', body, r, .004); both(e => add(rbox(.026, .262, .036, .01), 'plastic', body, [e * .125, .67, .395], r)); for (let i = 0; i < 22; i++) box(0, .56 + i * .0102, .4145 - (i - 10.5) * .00123, .215, .0024, .008, 'steel', body, r, .0008); for (const x of [-.07, 0, .07]) box(x, .67, .421, .005, .235, .004, 'black', body, r, .001);
  pipe([[.105, .765, .375], [.11, .77, .3], [.06, .745, .2]], .014, 'rubber', body, 24, 14); pipe([[.112, .57, .385], [.125, .5, .32], [.118, .455, .215]], .014, 'rubber', body, 24, 14); add(cast(circle(.19, ey + .012, .03, 20), .118, .018, 1, { bevel: .005 }), 'engine'); for (let i = 0; i < 3; i++) bolt(.136, ey + .012 + Math.sin(i * 2.094) * .024, .19 + Math.cos(i * 2.094) * .024, 1, .0045);
  for (const [z, q] of [[-.02, -.03], [.06, -.085]]) bolt(-.138, ey + q, z, -1, .008, 'alu');
}
export function tail({ add, both, body }, ty, tz) { // brake lights live around the indicators
  add(loft([[-.03, -.014, .016, .05, 3], [.005, -.022, .02, .066, 3], [.07, -.022, .02, .064, 3]], 3, 24), 'plastic', body, [0, ty, tz + .012]); both(e => add(new THREE.TorusGeometry(.0245, .0052, 10, 34).scale(1, .86, 1), 'tail', body, [e * .14, ty - .04, tz + .036]));
}
