// Parts that only the Xpulse 200 4V has, plus the rack and high exhaust it shares in form with the Himalayan.
// Every function gets the building kit of the bike being made (see buildBike).
import * as THREE from 'three';
import { loft } from './geo.js';
import { V, sheet, skin, cast, lathe, rbox, sideUV } from './shapes.js';
import { film, decal } from './hunter.js'; import { infill } from './tall.js';

export const TANK = [[-.168, .772, .82, .052, 2.5], [-.1, .755, .876, .09, 2.8], [0, .748, .944, .118, 2.9], [.11, .75, .994, .134, 2.8], [.21, .764, 1.016, .134, 2.7], [.3, .792, 1.008, .112, 2.5], [.37, .84, .982, .078, 2.3], [.41, .885, .95, .04, 2.1]];
export const TOP = { cap: .15, pad: [-.135, -.02, .04], knee: [-.05, .815, .075, .028] };
export const SEAT = [[-.8, .895, .926, .052, 2.5], [-.755, .876, .94, .084, 2.9], [-.62, .852, .934, .106, 3.1], [-.48, .824, .908, .12, 3.2], [-.35, .798, .868, .128, 3.2], [-.23, .784, .844, .118, 3.1], [-.11, .782, .852, .086, 2.8], [-.035, .795, .852, .05, 2.4]];
export const hex = c => '#' + c.toString(16).padStart(6, '0');
// Slanted block lettering on a clear film
export const word = (text, color, px, w = 1024, h = 224) => film(w, h, (g, a, b) => { g.font = `800 ${px}px "Baloo 2",sans-serif`; g.save(); g.translate(a / 2, b / 2 + px * .07); g.transform(1, 0, -.2, 1, 0, 0); g.scale(Math.min(1.2, a * .88 / g.measureText(text).width), 1); g.fillStyle = hex(color); g.fillText(text, 0, 0); g.restore(); });

// Dark flash that climbs along the shroud, with a thin bright edge
export function paint(g, path, { second, line }) {
  path([[-.12, .79], [.1, .815], [.3, .86], [.54, .945], [.54, .7], [-.12, .7]]); g.fillStyle = hex(second); g.fill(); path([[-.12, .802], [.1, .827], [.3, .872], [.54, .957], [.54, .945], [.3, .86], [.1, .815], [-.12, .79]]); g.fillStyle = hex(line); g.fill();
  path([[-.2, .762], [-.45, .79], [-.7, .856], [-.92, .9], [-.92, .7], [-.2, .68]]); g.fillStyle = hex(second); g.fill(); path([[-.6, .99], [-.625, .99], [-.665, .8], [-.64, .8]]); g.fillStyle = hex(line); g.fill();
}

// Luggage rack: bent side tubes and a pressed plate with slots
export function rack({ add, both, pipe, rod, bolt, body }, z0, z1, y, w) {
  const l = z0 - z1, o = [[z0, -w * .8], [z0, w * .8], [z0 - l * .3, w], [z1 + .03, w * .92], [z1, w * .6], [z1, -w * .6], [z1 + .03, -w * .92], [z0 - l * .3, -w]], holes = []; for (let i = 0; i < 4; i++) for (const k of [-.52, 0, .52]) holes.push([z0 - l * (.2 + i * .2), k * w, .0125]);
  add(cast(o, 0, .005, 1, { bevel: .0015, smooth: false, holes }).rotateZ(Math.PI / 2), 'black', body, [0, y, 0]);
  both(e => { pipe([[e * .1, y - .075, z0 + .12], [e * (w + .022), y - .03, z0 + .03], [e * (w + .03), y + .006, z0 - l * .35], [e * (w + .018), y + .012, z1 + .03], [e * w * .6, y + .014, z1 - .018], [0, y + .015, z1 - .024]], .0088, 'black', body, 60, 12); rod([e * .085, y - .06, z0 - l * .55], [e * w * .8, y, z0 - l * .55], .007, 'black'); bolt(e * (w + .036), y - .002, z0 - l * .2, e, .007); });
}
// High silencer on the right. p = header path, a to b = silencer axis
export function highPipe({ add, at, pipe, beam, body, along }, { p, a, b, r, head, can, cap, flat = 1 }) {
  pipe(p, .0195, head, body, 90, 18); add(lathe([[.021, 0], [.036, .002], [.036, .012], [.023, .015]], 'y', 28).rotateX(1.4), 'steel', body, [p[0][0], p[0][1], p[0][2] - .002]); for (const z of [-.028, .028]) add(new THREE.CylinderGeometry(.0055, .0055, .02, 6).rotateX(Math.PI / 2), 'alu', body, [p[0][0] + z, p[0][1], p[0][2] + .012]);
  const K = along(V(...a), V(...b)), l = K.l, put = (g, m) => at(g.scale(flat, 1, 1 / flat), m, body, K.m);
  put(lathe([[.0205, -.02], [.0235, 0], [.028, .025], [.041, .07], [r, .11], [r, l - .075]], 'y', 44), can); put(lathe([[r, l - .075], [r + .003, l - .071], [r + .003, l - .06], [r * .96, l - .035], [r * .76, l - .006], [r * .62, l], [r * .52, l - .003], [r * .5, l - .05]], 'y', 44), cap).material.side = THREE.DoubleSide; put(new THREE.CircleGeometry(r * .52, 26).rotateX(-Math.PI / 2).translate(0, l - .045, 0), 'hole');
  for (const y of [.112, l * .7]) put(lathe([[r, y], [r + .003, y + .002], [r + .003, y + .013], [r, y + .015]], 'y', 40), 'steel'); put(lathe([[.0235, .004], [.0285, .006], [.0285, .022], [.025, .024]], 'y', 30), 'steel');
  put(sheet((u, v) => { const q = Math.PI * 1.5 + (v - .5) * 1.9, y = .14 + u * (l * .7 - .16), R = r + .01 - .007 * Math.abs(v * 2 - 1) ** 6 - .006 * Math.abs(u * 2 - 1) ** 10; return [Math.sin(q) * R, y, Math.cos(q) * R]; }, 16, 16), 'black').material.side = THREE.DoubleSide;
  for (let i = 0; i < 5; i++) put(rbox(.003, .011, .04, .0012).translate(-(r + .0098), .175 + i * (l * .7 - .23) / 4, 0), 'hole'); for (const y of [.152, l * .7 - .032]) put(new THREE.CylinderGeometry(.006, .006, .005, 6).rotateZ(Math.PI / 2).translate(-r - .009, y, 0), 'alu');
  const c = V(...a).lerp(V(...b), .68); beam([c.x + r * .5, c.y + r * .8, c.z], [-.1, c.y + .1, c.z + .06], .006, .03, 'black');
}

export function body(k) {
  const { add, both, mat, line, base, bolt, box, beam, body, guard, sw, zr, rr, rw, tank } = k;
  mat.word = word('XPULSE', line, 190); mat.badge = word('200 4V', line, 120, 512, 160);
  both(e => {
    const A = [[.1, .905, -.085], [.136, .958, .07], [.152, .978, .24], [.132, .962, .42]], B = [[.12, .842, -.08], [.164, .872, .09], [.192, .89, .28], [.158, .915, .525]], C = [[.108, .778, -.035], [.144, .758, .12], [.166, .752, .27], [.146, .838, .49]], D = [[.1, .728, .07], [.128, .672, .18], [.14, .662, .285], [.13, .762, .43]];
    infill(k, A, e); const w = add(sideUV(skin([A, B, C], e, { bulge: .004, n: 30 })), 'paint'); add(skin([C.map(p => [p[0] - .004, p[1] + .004, p[2]]), D], e, { bulge: .006, n: 26 }), 'plastic'); decal(add, [w], e, 'word', .2, .918, .27, .058, .08);
    for (let i = 0; i < 4; i++) box(e * (.15 - i * .001), .742 - i * .019, .3 - i * .004, .012, .007, .1 - i * .014, 'hole', body, [.12, 0, 0], .002); bolt(e * .174, .86, .43, e, .007); bolt(e * .136, .81, -.025, e, .007);
    // textured side cover under the seat, then the slim painted tail
    add(cast([[-.05, .785], [-.2, .782], [-.35, .79], [-.4, .77], [-.33, .68], [-.25, .6], [-.13, .585], [-.06, .65]], .082, .038, e, { bevel: .011, smooth: false }), 'plastic'); bolt(e * .121, .755, -.32, e, .0065); bolt(e * .121, .625, -.16, e, .0065); for (let i = 0; i < 3; i++) box(e * .1205, .745 - i * .02, -.14 - i * .006, .004, .007, .08, 'hole', body, undefined, .001);
    const t = add(sideUV(skin([[[.112, .798, -.2], [.13, .84, -.42], [.114, .896, -.66], [.066, .928, -.87]], [[.128, .772, -.23], [.15, .806, -.43], [.13, .872, -.67], [.074, .912, -.895]], [[.106, .74, -.27], [.122, .768, -.44], [.106, .84, -.66], [.066, .892, -.88]]], e, { bulge: .003, n: 28 })), 'paint'); decal(add, [t], e, 'badge', -.46, .826, .12, .036, -.28);
  });
  rack(k, -.7, -.93, .958, .082); add(loft([[-.9, .868, .915, .05, 3], [-.8, .85, .9, .068, 3.4], [-.6, .8, .86, .088, 3.6], [-.38, .74, .81, .09, 3.6]], 4, 28), 'plastic');
  guard(rr + .024, -.35, .95, rw + .02, 'plastic', sw, [0, rr, zr], .012, .35);
}
// Box-section swingarm with a cross tube, adjuster plates and a gusset
export function arm({ both, beam, rod, bolt, add, sw, zr, rr, rw, by0 }) {
  const x = rw / 2 + .045; both(e => { beam([e * .1, by0, -.24], [e * x, rr + .004, zr + .06], .026, .05, 'arm', sw); add(cast([[zr + .1, rr + .032], [zr + .02, rr + .03], [zr - .035, rr + .022], [zr - .045, rr], [zr - .035, rr - .022], [zr + .02, rr - .028], [zr + .1, rr - .024]], x - .011, .022, e, { bevel: .004, smooth: false, holes: [[zr + .05, rr + .002, .009]] }), 'arm', sw); for (const z of [-.03, .078]) bolt(e * (x + .011), rr, zr + z, e, .006, 'steel', sw); });
  rod([.1, by0 - .01, -.305], [-.1, by0 - .01, -.305], .021, 'arm', sw, .021, 18);
}
export const exhaust = k => highPipe(k, { p: [[-.02, .732, .19], [-.024, .726, .262], [-.044, .67, .328], [-.078, .56, .346], [-.115, .468, .312], [-.146, .428, .235], [-.16, .43, .1], [-.165, .462, -.035], [-.164, .53, -.15], [-.161, .61, -.262]], a: [-.161, .6, -.25], b: [-.186, .782, -.785], r: .046, head: 'exh', can: 'exh', cap: 'alu' });
// Small oil cooler with two hoses, and the bright rocker-cover bolts
export function engine({ add, both, box, pipe, bolt, body }) {
  box(.085, .6, .335, .1, .1, .026, 'black', body, [-.14, 0, 0], .006); for (let i = 0; i < 10; i++) box(.085, .558 + i * .0092, .3535 - i * .0013, .084, .0026, .006, 'steel', body, [-.14, 0, 0], .0008);
  pipe([[.11, .552, .32], [.118, .49, .27], [.1, .45, .2]], .0075, 'rubber', body, 18, 10); pipe([[.06, .552, .32], [.055, .5, .27], [.06, .45, .215]], .0075, 'rubber', body, 18, 10);
}
export function tail({ add, both, body }, ty, tz) { // lamp with an H-shaped light
  add(loft([[-.03, -.022, .02, .052, 3], [.005, -.028, .026, .064, 3], [.07, -.026, .024, .06, 3]], 3, 24), 'plastic', body, [0, ty, tz + .012]); add(rbox(.07, .009, .01, .003), 'tail', body, [0, ty - .001, tz - .02]); both(e => add(rbox(.012, .032, .012, .004), 'tail', body, [e * .038, ty - .001, tz - .02]));
}
