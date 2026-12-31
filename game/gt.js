// Parts that only the Continental GT 650 has. Every function gets the building kit of the bike being made (see buildBike).
import * as THREE from 'three';
import { loft } from './geo.js';
import { V, cast, lathe, rbox, sheet, sideUV } from './shapes.js';
import { film, decal } from './hunter.js';

export const TANK = [[-.205, .738, .782, .048, 2.4], [-.155, .713, .836, .084, 2.7], [-.055, .693, .892, .117, 2.9], [.065, .686, .932, .147, 2.9], [.185, .688, .95, .164, 2.7], [.295, .703, .944, .153, 2.5], [.38, .737, .915, .111, 2.3], [.43, .78, .876, .05, 2]];
export const SEAT = [[-.632, .794, .872, .088, 2.8], [-.585, .77, .876, .112, 3], [-.48, .752, .858, .125, 3.1], [-.36, .738, .832, .131, 3.1], [-.24, .728, .812, .121, 2.9], [-.14, .732, .81, .088, 2.6], [-.085, .745, .8, .056, 2.3]];
const COWL = [[-.93, .876, .904, .028, 2.2], [-.9, .85, .927, .062, 2.4], [-.81, .815, .944, .096, 2.6], [-.71, .79, .936, .114, 2.8], [-.625, .776, .892, .121, 3], [-.585, .772, .84, .119, 3]];
const hex = c => '#' + c.toString(16).padStart(6, '0');

export function trim({ add, both, mat, tank, topY, line, body }) {
  mat.word = film(1024, 256, (g, w, h) => { g.fillStyle = hex(line); g.font = 'italic 700 150px Georgia,"Times New Roman",serif'; const k = Math.min(1, w * .94 / g.measureText('Continental').width); g.save(); g.translate(w / 2, h * .4); g.scale(k, 1); g.fillText('Continental', 0, 0); g.restore(); g.font = '800 78px "Baloo 2",sans-serif'; g.fillText('G T   6 5 0', w / 2 + 40, h * .84); });
  both(e => decal(add, [tank], e, 'word', .055, .853, .25, .0625, .06));
  const z = .15, y = topY(z), t = [-.1, 0, 0]; // racing filler: a flat flip-up lid with a lever
  add(lathe([[.047, -.003], [.0485, .003], [.0455, .008], [.042, .0095]], 'y', 44), 'chrome', body, [0, y, z], t); add(lathe([[.042, .007], [.0405, .016], [.037, .019], [.012, .02], [0, .02]], 'y', 44), 'alu', body, [0, y, z], t);
  add(rbox(.017, .006, .062, .0025), 'chrome', body, [0, y + .0235, z - .008], t); add(rbox(.03, .008, .012, .003), 'chrome', body, [0, y + .017, z + .045], t); add(rbox(.02, .006, .016, .0025), 'chrome', body, [0, y + .027, z - .043], [-.45, 0, 0]);
}
export function body({ add, both, mat, line, f, bolt, box, pipe, rod, beam, body, guard, sw, zr, rr, rw }) {
  mat.badge = film(256, 128, (g, w, h) => { g.font = 'italic 700 108px Georgia,serif'; g.fillStyle = hex(line); g.fillText('GT', w / 2, h / 2 + 4); });
  add(sideUV(loft(COWL, 6, 44)), f.mirror ? 'second' : 'paint'); add(rbox(.176, .07, .02, .009), 'seat', body, [0, .897, -.618], [-.42, 0, 0]); // single-seat cowl with a back pad
  both(e => {
    const P = [[-.05, .7], [-.19, .708], [-.36, .706], [-.392, .688], [-.34, .625], [-.25, .56], [-.165, .522], [-.09, .535], [-.055, .6]], c = add(cast(P, .086, .046, e, { bevel: .017, seg: 54, steps: 4 }), 'second');
    decal(add, [c], e, 'badge', -.185, .63, .1, .05); bolt(e * .1315, .672, -.32, e, .0065, 'chrome'); bolt(e * .1315, .558, -.17, e, .0065, 'chrome'); bolt(e * .1315, .672, -.09, e, .0065, 'chrome');
    rod([e * .1, .74, -.6], [e * .085, .79, -.78], .008, 'black');
  });
  add(loft([[-.4, .5, .7, .07, 4], [-.3, .47, .72, .086, 4], [-.1, .5, .72, .084, 4], [-.05, .54, .7, .06, 3]], 3, 24), 'plastic');
  add(loft([[-.875, .765, .815, .04, 3], [-.8, .748, .82, .068, 3.4], [-.62, .73, .785, .092, 3.6], [-.42, .7, .75, .09, 3.6]], 4, 28), 'plastic');
  guard(rr + .028, -.6, .95, rw + .014, 'black', sw, [0, rr, zr], .016, .3);
  // oil cooler between the down tubes, with a stone guard and two hoses
  box(0, .54, .378, .235, .12, .034, 'black', body, [-.12, 0, 0], .008); for (let i = 0; i < 12; i++) box(0, .492 + i * .0087, .3995 - i * .00105, .205, .0024, .008, 'alu', body, [-.12, 0, 0], .0008);
  both(e => pipe([[e * .1, .485, .37], [e * .108, .42, .32], [e * .085, .37, .22]], .0085, 'rubber', body, 18, 10));
}
// The wide twin: two spark plugs, bolted one-piece rocker cover and a gap of daylight between the barrels
export function engine({ add, both, box, bolt, cylX, body, cg, ey, cut }) {
  const m = cut ? 'engine' : 'alu'; for (const x of [-.052, .052]) { add(new THREE.CylinderGeometry(.007, .007, .022, 6), 'steel', cg, [x / 1.5, .235, .098], [1.1, 0, 0]); add(new THREE.CylinderGeometry(.0085, .0085, .03, 12), 'rubber', cg, [x / 1.5, .25, .113], [.7, 0, 0]); }
  for (let i = 0; i < 9; i++) box(0, .045 + i * .0172, .0935, .012, .011, .008, 'hole', cg, undefined, .001);
  both(e => { for (const z of [-.05, .05]) bolt(e * .121, .612 + ey - .355, .105 + z, e, .007, 'alu'); cylX(e * .118, ey + .255, .108, .024, .006, m, body, .022); });
  // clutch side: broad polished cover with its own lip, and a sight glass
  bolt(-.127, ey - .055, -.115, -1, .012, 'steel'); add(cast([[.155, ey - .05], [.165, ey + .01], [.14, ey + .06], [.08, ey + .078], [.045, ey + .04], [.05, ey - .03], [.09, ey - .072]], .118, .008, -1, { bevel: .004 }), m);
}
// One side of the exhaust: header, long upswept silencer with a turned end. Built for the right; the left is its mirror.
export function exhaust({ add, at, pipe, beam, along, f }, g) {
  const m = f.pipe === 'chrome' ? 'pipe' : 'exh', p = [[-.056, .625, .185], [-.06, .624, .255], [-.074, .59, .32], [-.092, .5, .352], [-.11, .375, .335], [-.128, .27, .28], [-.143, .216, .185], [-.151, .2, .06], [-.155, .204, -.09], [-.157, .216, -.22]];
  pipe(p, .0215, m, g, 90, 18); add(lathe([[.022, 0], [.036, .002], [.036, .013], [.024, .016]], 'y', 28).rotateX(1.52), 'steel', g, [p[0][0], p[0][1], p[0][2] - .002]); for (const z of [-.028, .028]) add(new THREE.CylinderGeometry(.0055, .0055, .02, 6).rotateX(Math.PI / 2), 'alu', g, [p[0][0] + z, p[0][1], p[0][2] + .012]);
  const K = along(V(-.157, .214, -.205), V(-.196, .378, -.905)), l = K.l, r = .0465, put = (q, mm) => at(q, mm, g, K.m);
  put(lathe([[.0225, -.02], [.0255, 0], [.029, .03], [.04, .085], [r, .13], [r, l - .13], [r * .95, l - .09], [r * .74, l - .045], [r * .68, l - .028], [r * .72, l - .01], [r * .78, l], [r * .72, l + .001], [r * .6, l - .02], [r * .56, l - .06]], 'y', 44), m).material.side = THREE.DoubleSide; put(new THREE.CircleGeometry(r * .58, 26).rotateX(-Math.PI / 2).translate(0, l - .045, 0), 'hole');
  for (const y of [.128, l - .15]) put(lathe([[r, y], [r + .0028, y + .002], [r + .0028, y + .013], [r, y + .015]], 'y', 40), m); put(lathe([[.0255, .004], [.0305, .006], [.0305, .022], [.027, .024]], 'y', 30), 'steel');
  beam([-.183, .345, -.56], [-.112, .5, -.42], .006, .032, 'black', g); add(new THREE.CylinderGeometry(.009, .009, .008, 6).rotateZ(Math.PI / 2), 'alu', g, [-.186, .345, -.56]);
}
