// Parts that only the Hunter 350 has, plus the lettering helper the Duke shares.
// Every function gets the building kit of the bike being made (see buildBike).
import * as THREE from 'three';
import { loft } from './geo.js';
import { canvasTex } from './textures.js';
import { V, sheet, upward, cast, lathe, rbox } from './shapes.js';

export const TANK = [[-.172, .733, .775, .048, 2.4], [-.12, .707, .828, .09, 2.7], [-.025, .69, .886, .132, 2.9], [.085, .684, .922, .16, 2.8], [.19, .688, .936, .171, 2.6], [.285, .705, .929, .157, 2.4], [.355, .737, .904, .115, 2.2], [.398, .776, .87, .055, 2]];
export const SEAT = [[-.8, .808, .85, .05, 2.4], [-.765, .786, .872, .086, 2.8], [-.66, .762, .874, .11, 3], [-.54, .746, .858, .124, 3.1], [-.44, .735, .828, .134, 3.1], [-.34, .727, .806, .136, 3.1], [-.23, .722, .796, .122, 2.9], [-.12, .73, .798, .088, 2.6], [-.062, .742, .788, .056, 2.3]];
// Lettering as a clear film: draw(g, w, h) paints it
export const film = (w, h, draw) => new THREE.MeshPhysicalMaterial({ map: canvasTex(w, h, (g, a, b) => { g.clearRect(0, 0, a, b); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, a, b); }, { repeat: false }), transparent: true, roughness: .4, clearcoat: .6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
// Lays the film on whatever body panels it meets, reading left to right from both sides. slant leans it along the panel.
export function decal(add, targets, e, m, z, y, w, h, slant = 0) {
  const ray = new THREE.Raycaster(); targets.forEach(t => t.updateMatrixWorld(true)); let last = .15;
  return add(sheet((u, v) => { const du = u - .5, Z = z - e * du * w, Y = y + (v - .5) * h + (Z - z) * slant; ray.set(V(e, Y, Z), V(-e, 0, 0)); const q = ray.intersectObjects(targets)[0]; if (q) last = Math.abs(q.point.x); return [e * (last + .0016), Y, Z]; }, 26, 8), m);
}
const hex = c => '#' + c.toString(16).padStart(6, '0');

export function body({ add, both, mat, tank, line, bolt, box, pipe, rod, body, guard, sw, zr, rr, rw }) {
  mat.word = film(1024, 224, (g, w, h) => { g.font = '800 190px "Baloo 2",sans-serif'; g.save(); g.translate(w / 2, h / 2 + 14); g.transform(1, 0, -.16, 1, 0, 0); g.scale(Math.min(1, w * .9 / g.measureText('HUNTER').width) * 1.0, 1); g.fillStyle = hex(line); g.fillText('HUNTER', 0, 0); g.restore(); });
  mat.badge = film(256, 128, (g, w, h) => { g.font = '800 104px "Baloo 2",sans-serif'; g.fillStyle = hex(line); g.fillText('350', w / 2, h / 2 + 8); });
  both(e => {
    decal(add, [tank], e, 'word', .135, .838, .25, .056, .1);
    // side cover: a rounded triangle with a sunk centre and a louvre behind it
    const P = [[-.055, .7], [-.2, .708], [-.345, .706], [-.372, .68], [-.33, .6], [-.26, .528], [-.17, .505], [-.09, .53], [-.058, .6]], c = add(cast(P, .088, .046, e, { bevel: .017, seg: 54, steps: 4 }), 'second');
    decal(add, [c], e, 'badge', -.185, .628, .1, .05); bolt(e * .1335, .672, -.31, e, .0065); bolt(e * .1335, .545, -.19, e, .0065); for (let i = 0; i < 3; i++) box(e * .1335, .668 - i * .014, -.13 + i * .004, .003, .005, .075 - i * .012, 'hole', body, undefined, .001);
    pipe([[e * .1, .768, -.47], [e * .13, .79, -.54], [e * .131, .826, -.68], [e * .108, .853, -.79], [e * .06, .864, -.838], [0, .866, -.848]], .0092, 'black', body, 46, 12); rod([e * .128, .815, -.63], [e * .09, .78, -.62], .007, 'black');
  });
  // the airbox behind the covers, and an inner guard that moves with the wheel
  add(loft([[-.4, .5, .7, .07, 4], [-.3, .47, .72, .086, 4], [-.1, .5, .72, .084, 4], [-.05, .54, .7, .06, 3]], 3, 24), 'plastic');
  guard(rr + .028, -.55, .8, rw + .012, 'plastic', sw, [0, rr, zr], .014, .3);
  // tail: a tapering tray under the seat and a slim arm that carries plate and indicators
  add(loft([[-.848, .757, .8, .04, 3], [-.79, .742, .8, .068, 3.4], [-.62, .725, .77, .09, 3.6], [-.42, .7, .75, .088, 3.6]], 4, 28), 'plastic');
}
// Short, fat silencer that kicks up behind the engine
export function exhaust({ add, at, pipe, beam, body, along }) {
  const p = [[-.02, .628, .18], [-.026, .626, .25], [-.042, .594, .316], [-.062, .508, .35], [-.09, .38, .336], [-.118, .262, .282], [-.142, .202, .19], [-.152, .186, .07], [-.156, .19, -.06], [-.158, .2, -.17]];
  pipe(p, .0205, 'exh', body, 90, 18); add(lathe([[.022, 0], [.037, .002], [.037, .012], [.024, .015]], 'y', 28).rotateX(1.52), 'steel', body, [p[0][0], p[0][1], p[0][2] - .002]); for (const z of [-.012, .012]) add(new THREE.CylinderGeometry(.006, .006, .02, 6).rotateX(Math.PI / 2), 'alu', body, [p[0][0] + z * 2.4, p[0][1] + z * .6, p[0][2] + .014]);
  const K = along(V(-.158, .198, -.155), V(-.188, .352, -.735)), l = K.l, r = .051, put = (g, m) => at(g, m, body, K.m);
  put(lathe([[.0215, -.02], [.0245, 0], [.03, .03], [.043, .085], [r, .13], [r, l - .055], [r + .0015, l - .05]], 'y', 44), 'exh'); put(lathe([[r + .0015, l - .05], [r + .003, l - .046], [r + .002, l - .036], [r * .93, l - .012], [r * .78, l - .001], [r * .6, l], [r * .56, l - .004], [r * .55, l - .05]], 'y', 44), 'alu').material.side = THREE.DoubleSide; put(new THREE.CircleGeometry(r * .56, 26).rotateX(-Math.PI / 2).translate(0, l - .045, 0), 'hole');
  put(lathe([[r, .14], [r + .003, .142], [r + .003, .154], [r, .156]], 'y', 40), 'exh'); put(lathe([[.0245, .004], [.029, .006], [.029, .022], [.0255, .024]], 'y', 30), 'steel');
  put(sheet((u, v) => { const a = Math.PI * 1.5 + (v - .5) * 1.75, y = .185 + u * (l - .3), R = r + .008 - .006 * Math.abs(v * 2 - 1) ** 6 - .006 * Math.abs(u * 2 - 1) ** 10; return [Math.sin(a) * R, y, Math.cos(a) * R]; }, 14, 16), 'satin').material.side = THREE.DoubleSide; for (const y of [.215, l - .145]) put(new THREE.CylinderGeometry(.006, .006, .004, 6).rotateZ(Math.PI / 2).translate(-r - .009, y, 0), 'alu'); // heat shield with two screws
  beam([-.178, .335, -.5], [-.112, .5, -.4], .006, .03, 'black');
}
