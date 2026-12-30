// Hill villages: stone-and-mud houses with timber windows under steep slate roofs, faded prayer flags, whitewashed chortens.
// A house stands exactly on its mapped outline, so the walls the bike can hit are the walls you see.
import * as THREE from 'three';

const FADED = [0x7486a6, 0xcfccc0, 0xab6a62, 0x7b9277, 0xc4b07a], WOOD = 0x54443a, WOODD = 0x3b3029;
const MUD = [0xe4dfd4, 0xddd5c6, 0xcfc2ab, 0xbfa88f, 0xb09581, 0xdad5ca, 0xc6cac7, 0xd2c5ae];
// Texture rows from the top: carved lattice windows, small windows, ground floor, bare stone
const row = r => [1 - (r + 1) / 4 + .003, 1 - r / 4 - .003];

// A quad that always shows its face towards `out`
function face(g, a, b, c, d, out, col, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  if ((uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2] >= 0) g.quad(a, b, c, d, col, uv);
  else g.quad(b, a, d, c, col, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]);
}

// Old cloth on a sagging line: uneven lengths, torn corners, a few missing
export function flags(thin, a, b, sag, q, size = .4) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(4, Math.round(L / (size * 1.25))), f = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], dx = (b[2] - a[2]) / L, dz = -(b[0] - a[0]) / L;
  for (let k = 0; k < n; k++) {
    const u = f(k / n), v = f((k + .84) / n), m = f((k + 1) / n); thin.quad([u[0], u[1] - .02, u[2]], [m[0], m[1] - .02, m[2]], m, u, 0x57524a); if (q() < .09) continue;
    const h = size * (.78 + q() * .3), h1 = h * (q() < .25 ? .55 + q() * .3 : 1), h2 = h * (q() < .25 ? .55 + q() * .3 : 1), w = (q() - .5) * .22;
    thin.quad([u[0] + dx * w, u[1] - h1, u[2] + dz * w], [v[0] + dx * w, v[1] - h2, v[2] + dz * w], v, u, new THREE.Color(FADED[k % 5]).multiplyScalar(.82 + q() * .24).getHex());
  }
}

// G: the block's meshes. p: outline in block coordinates. y: ground, y0: foundation. road(x, z): where the main road is. free(x, z): no road there. Returns the ridge ends.
export function house(G, b, p, y, y0, q, road, free, flat) {
  const n = p.length; let bl = 0, ax = 1, az = 0; p.forEach((v, i) => { const r = p[(i + 1) % n], l = Math.hypot(r[0] - v[0], r[1] - v[1]); if (l > bl) { bl = l; ax = (r[0] - v[0]) / l; az = (r[1] - v[1]) / l; } });
  let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9; for (const v of p) { const u = v[0] * ax + v[1] * az, w = v[1] * ax - v[0] * az; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  if (w1 - w0 > u1 - u0) { [ax, az, u0, u1, w0, w1] = [-az, ax, w0, w1, -u1, -u0]; } // the ridge follows the long side
  const L = u1 - u0, W = w1 - w0, um = (u0 + u1) / 2, wm = (w0 + w1) / 2, P = (u, h, w) => [(um + u) * ax - (wm + w) * az, h, (um + u) * az + (wm + w) * ax], cx = um * ax - wm * az, cz = um * az + wm * ax;
  const st = Math.min(L * W < 34 ? 2 : 3, b.lv === 1 && q() < .6 ? 2 : b.lv), F = 2.35, top = y + .3 + F * st, tint = flat ? [0xb7ab98, 0xc4b69f, 0xa99c88, 0xddd6c8][q() * 4 | 0] : MUD[q() * MUD.length | 0], low = flat ? 0xc9c0b2 : q() < .45 ? MUD[q() * 5 | 0] : tint, shade = new THREE.Color(tint).multiplyScalar(.86).getHex();
  const r = road(cx, cz), front = r ? Math.sign((r[1] - cz) * ax - (r[0] - cx) * az) || 1 : q() < .5 ? 1 : -1;
  // Walls: stone below, one storey at a time above
  for (let i = 0; i < n; i++) {
    const a = p[i], d = p[(i + 1) % n], len = Math.hypot(d[0] - a[0], d[1] - a[1]); if (len < .2) continue;
    const bays = Math.max(.34, Math.round(len / 2.5)) / 4, wall = (h0, h1, R, uo, col) => { const [v0, v1] = row(R); G.house.quad([d[0], h0, d[1]], [a[0], h0, a[1]], [a[0], h1, a[1]], [d[0], h1, d[1]], col, [uo, v0, uo + bays, v0, uo + bays, v1, uo, v1]); };
    for (let h = y + .32; h > y0; h -= 2.3) wall(Math.max(y0, h - 2.3), h, 3, (i % 4) / 4, 0xd8d3ca);
    const long = Math.abs(((d[0] - a[0]) * ax + (d[1] - a[1]) * az) / len) > .7;
    for (let s = 0; s < st; s++) wall(y + .3 + F * s, y + .3 + F * (s + 1), s ? (long && s === st - 1 ? 0 : 1) : 2, s ? (q() * 4 | 0) / 4 : long ? 0 : .25, s ? tint : low);
  }
  let rise = 1.65; const roofs = () => {
  // Roof: two slopes in short lengths, the ridge a little crooked with age
  const tin = q() < .2, rise = Math.min(W / 2 * (tin ? .5 : .74), 4.2), e = .62, g = .5, N = Math.max(2, Math.ceil((L + g * 2) / 2.9)), sl = Math.hypot(W / 2 + e, rise * (1 + e / (W / 2))), drop = rise * e / (W / 2), sag = .02 * L * (.4 + q() * .8), U0 = tin ? .502 : .002, vo = q();
  const J = Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return { u: -L / 2 - g + t * (L + g * 2), r: top + rise - sag * 4 * t * (1 - t) * .5 + (q() - .5) * .07, e: [top - drop + (q() - .5) * .06 + .07, top - drop + (q() - .5) * .06 + .07] }; });
  const rc = tin ? [0xffffff, 0xd9c2b4, 0xc7cfd2][q() * 3 | 0] : [0xffffff, 0xe6e2da, 0xd3d8dc][q() * 3 | 0];
  for (const s of [1, -1]) {
    const E = (j, dy = 0) => P(j.u, j.e[s > 0 ? 0 : 1] + dy, s * (W / 2 + e)), T = (j, dy = 0) => P(j.u, j.r + dy, 0), up = [-az * s * .5, 1, ax * s * .5], dn = up.map(v => -v), out = [-az * s, 0, ax * s];
    for (let i = 0; i < N; i++) { const A = J[i], B = J[i + 1], u2 = U0 + .496 * (B.u - A.u) / 2.95; face(G.slate, E(A), E(B), T(B), T(A), up, rc, [U0, vo, u2, vo, u2, vo + sl / 6, U0, vo + sl / 6]); face(G.plain, E(A, -.09), E(B, -.09), E(B), E(A), out, tin ? 0x77706a : 0x6b6a68); }
    face(G.plain, E(J[0], -.1), E(J[N], -.1), T(J[N], -.12), T(J[0], -.12), dn, WOODD);
    for (const [j, o] of [[J[0], -1], [J[N], 1]]) face(G.plain, E(j, -.2), T(j, -.24), T(j, .01), E(j, .01), [ax * o, 0, az * o], WOOD); // barge boards
    for (let i = 0; i < N; i++) { const A = J[i], B = J[i + 1], y1 = -.16 * rise / (W / 2) + .06; face(G.plain, P(A.u, A.r + y1, s * .17), P(B.u, B.r + y1, s * .17), T(B, .09), T(A, .09), up, tin ? 0x7d6f66 : 0x787672); }
    if (!tin || q() < .5) for (let i = 0; i < 3; i++) { const u = (i - 1) * L * .38, h = top - .55; face(G.plain, P(u - .05, h, s * W / 2), P(u + .05, h, s * W / 2), P(u + .05, top - drop - .02, s * (W / 2 + e * .85)), P(u - .05, top - drop - .02, s * (W / 2 + e * .85)), [-az * s, -.4, ax * s], WOOD); face(G.thin, P(u, h, s * W / 2), P(u, top - .1, s * W / 2), P(u, top - drop, s * (W / 2 + e * .85)), P(u, h + .1, s * W / 2), [ax, 0, az], WOOD); }
  }
  if (tin) for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1, t = .2 + q() * .6, u = (q() - .5) * L * .85, c = P(u, top + rise * (1 - t) + .1, s * W / 2 * t); G.plain.box(c[0], c[1], c[2], .3, .2, .26, 0x85807a, .7, .7); } // stones hold the sheets down
  // Gables, with a small loft opening
  for (const s of [1, -1]) {
    const o = [ax * s, 0, az * s], u = s * L / 2, a = P(u, top, -W / 2), c = P(u, top, W / 2), t = P(u, top + rise - .1, 0); face(G.plain, a, c, t, t, o, shade);
    const h = rise * .3, k = s * (L / 2 + .02); face(G.plain, P(k, top + h * .55, -.34), P(k, top + h * .55, .34), P(k, top + h * .55 + .62, .34), P(k, top + h * .55 + .62, -.34), o, WOOD); const k2 = s * (L / 2 + .035); face(G.plain, P(k2, top + h * .55 + .08, -.25), P(k2, top + h * .55 + .08, .25), P(k2, top + h * .55 + .54, .25), P(k2, top + h * .55 + .54, -.25), o, 0x1d1916); face(G.plain, P(s * (L / 2 + .03), top - .09, -W / 2), P(s * (L / 2 + .03), top - .09, W / 2), P(s * (L / 2 + .03), top + .09, W / 2), P(s * (L / 2 + .03), top + .09, -W / 2), o, WOOD);
  }
  return rise;
  };
  if (flat) { // the high valley is dry: flat roofs of beaten earth, firewood stacked along the edge, a flag pole
    const e = .22, a = L / 2 + e, c = W / 2 + e, R = (u, h, w) => P(u, top + h, w), up = [0, 1, 0]; face(G.plain, R(-a, .16, -c), R(a, .16, -c), R(a, .16, c), R(-a, .16, c), up, [0x8f7f69, 0x9a8a72, 0x85775f][q() * 3 | 0]);
    for (const s of [1, -1]) { const o = [-az * s, 0, ax * s], v = [ax * s, 0, az * s]; for (const [h0, h1, col, k] of [[-.12, .02, WOOD, 0], [.02, .16, 0x857a69, .04]]) { face(G.plain, R(-a, h0, s * (c + k)), R(a, h0, s * (c + k)), R(a, h1, s * (c + k)), R(-a, h1, s * (c + k)), o, col); face(G.plain, R(s * (a + k), h0, -c), R(s * (a + k), h0, c), R(s * (a + k), h1, c), R(s * (a + k), h1, -c), v, col); } face(G.plain, R(-a, -.12, s * c), R(a, -.12, s * c), R(a, -.12, 0), R(-a, -.12, 0), [0, -1, 0], WOODD); }
    const pile = (u0, u1, w, h, d) => { for (const s of [1, -1]) { const o = [-az * s, 0, ax * s]; face(G.plain, R(u0, .16, w + s * d), R(u1, .16, w + s * d), R(u1, .16 + h, w + s * d), R(u0, .16 + h, w + s * d), o, 0x6f5f4d); face(G.plain, R(s > 0 ? u1 : u0, .16, w - d), R(s > 0 ? u1 : u0, .16, w + d), R(s > 0 ? u1 : u0, .16 + h, w + d), R(s > 0 ? u1 : u0, .16 + h, w - d), [ax * s, 0, az * s], 0x9a8468); } face(G.plain, R(u0, .16 + h, w - d), R(u1, .16 + h, w - d), R(u1, .16 + h, w + d), R(u0, .16 + h, w + d), up, 0x7d6c57); };
    for (const s of [1, -1]) if (q() < .75) { let u = -a + .1; while (u < a - .8) { const n = Math.min(a - .1, u + .9 + q() * 1.6); if (q() < .82) pile(u, n, s * (c - .3), .3 + q() * .34, .27); u = n + .02; } }
    if (q() < .55) { const c = P(-front * (L / 2 - .3), 0, front * (W / 2 - .3)), h = 2.6 + q(), col = FADED[q() * 5 | 0]; G.plain.cyl(c[0], top, c[2], .045, .03, h, 0x7a6248, 5); G.thin.quad([c[0], top + h * .3, c[2]], [c[0] + .42, top + h * .28, c[2] + .1], [c[0] + .42, top + h * .96, c[2] + .1], [c[0], top + h * .97, c[2]], col); }
  } else rise = roofs();
  // Raised stone step along the front, where people sit
  if ([-.5, -.25, 0, .25, .5].every(t => { const c = P(t * L, 0, front * (W / 2 + .7)); return free(c[0], c[2]); })) { const s = front, o = [-az * s, 0, ax * s], w = s * W / 2, d = s * (W / 2 + .55), [v0, v1] = row(3), h0 = Math.max(y0, y - .7), bays = L / 10; face(G.house, P(-L / 2, h0, d), P(L / 2, h0, d), P(L / 2, y + .3, d), P(-L / 2, y + .3, d), o, 0xd2ccc2, [0, v0, bays, v0, bays, v0 + (v1 - v0) * .42, 0, v0 + (v1 - v0) * .42]); face(G.plain, P(-L / 2, y + .3, w), P(L / 2, y + .3, w), P(L / 2, y + .3, d), P(-L / 2, y + .3, d), [0, 1, 0], 0x9d9484); for (const e of [-1, 1]) face(G.house, P(e * L / 2, h0, w), P(e * L / 2, h0, d), P(e * L / 2, y + .3, d), P(e * L / 2, y + .3, w), [ax * e, 0, az * e], 0xd2ccc2, [0, v0, .055, v0, .055, v0 + (v1 - v0) * .42, 0, v0 + (v1 - v0) * .42]); }
  // Timber balcony, and maize hung up to dry under the eaves
  const o = front, V = (u, h, w) => P(u, h, o * (W / 2 + w)), O = [-az * o, 0, ax * o];
  if (st > 1 && q() < .5) {
    const k = L * (.32 + q() * .14), h = y + .3 + F * (st - 1), d = .82, bar = (g, u0, u1, h0, h1, w, c) => face(g, V(u0, h0, w), V(u1, h0, w), V(u1, h1, w), V(u0, h1, w), O, c);
    face(G.plain, V(-k, h, 0), V(k, h, 0), V(k, h, d), V(-k, h, d), [0, 1, 0], 0x6a5747); face(G.plain, V(-k, h - .12, 0), V(k, h - .12, 0), V(k, h - .12, d), V(-k, h - .12, d), [0, -1, 0], WOODD); bar(G.plain, -k, k, h - .12, h, d, WOOD); bar(G.thin, -k, k, h + .84, h + .93, d, WOOD); bar(G.thin, -k, k, h + .14, h + .2, d, WOOD);
    for (let i = 0, m = Math.round(k * 2 / .2); i <= m; i++) { const u = -k + i / m * k * 2; bar(G.thin, u - .025, u + .025, h, h + .86, d, i % 2 ? WOOD : 0x66564a); }
    for (const e of [-1, 1]) { bar(G.thin, e * k - .06, e * k + .06, h, top - .1, d, WOOD); face(G.thin, V(e * k, h, 0), V(e * k, h, d), V(e * k, h + .93, d), V(e * k, h + .93, 0), [ax * e, 0, az * e], WOOD); }
    if (q() < .4) for (let i = 0; i < 3; i++) { const u = -k + .5 + q() * (k * 2 - 1.2), c = [0x8d5a52, 0x6f7f8d, 0xb9b09c, 0x7f7a4f][q() * 4 | 0]; bar(G.thin, u, u + .5 + q() * .3, h + .25 + q() * .2, h + .95, d + .03, c); } // washing over the rail
  }
  if (!flat && q() < .4) for (let i = 0, m = 4 + q() * 6 | 0, u = (q() - .5) * L * .5; i < m; i++) { const c = V(u + i * .24, top - .55 - (i % 2) * .05, .16); G.plain.box(c[0], c[1], c[2], .17, .5, .17, i % 3 ? 0xb98f3e : 0xa87a34, .45, .45); }
  return { x: cx, z: cz, a: P(-L / 2, top + rise - .05, 0), b: P(L / 2, top + rise - .05, 0), n: b.i };
}

// A whitewashed stone shrine on worn steps, streaked by rain, with flag lines down to the ground
export function chorten(G, S, cx, cz, y, an, q) {
  const g = G.plain, w = S * .56, lime = 0xcfc9bc, dirty = 0xa79f91; g.m = new THREE.Matrix4().makeRotationY(an).setPosition(cx, y, cz);
  g.box(0, .05, 0, w * 1.5, .9, w * 1.5, 0x8a8276, .97, .97); g.box(0, .75, 0, w * 1.2, .55, w * 1.2, dirty, .96, .96); let h = 1; for (let i = 0; i < 4; i++) { const k = w * (1 - i * .13); g.box(0, h + .17, 0, k, .34, k, i % 2 ? 0xbdb6a8 : lime, .97, .97); g.box(0, h + .36, 0, k * 1.04, .06, k * 1.04, 0x8f887b); h += .39; }
  const R = w * .3, dome = new THREE.LatheGeometry([[.82, 0], [.95, .3], [1.04, .75], [1, 1.1], [.78, 1.42], [.4, 1.58], [0, 1.6]].map(([r, v]) => new THREE.Vector2(r * R, v * R)), 18); g.add(dome, lime, g.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h, 0))); g.box(0, h + .06, 0, R * 2.1, .12, R * 2.1, dirty);
  h += R * 1.56; g.box(0, h + R * .22, 0, R * .62, R * .44, R * .62, 0xb9ab8a); g.box(0, h + R * .47, 0, R * .8, R * .08, R * .8, 0x7c6a52); h += R * .5;
  for (let i = 0; i < 9; i++) { const k = R * (.3 - i * .024); g.cyl(0, h, 0, k, k * .86, R * .13, i % 2 ? 0x8d6b48 : 0x9c7c56, 8); h += R * .135; } g.cyl(0, h, 0, R * .24, R * .2, R * .06, 0x7c6a52, 8); g.cyl(0, h + R * .06, 0, R * .06, 0, R * .3, 0xa58a4c, 6); g.m = null;
  for (let i = 0; i < 4; i++) { const a = an + .785 + i * 1.571, d = S * (.85 + q() * .25), e = [cx + Math.sin(a) * d, y + 1.5, cz + Math.cos(a) * d]; g.cyl(e[0], y - .5, e[2], .05, .035, 2.05, 0x6b5a49, 5); flags(G.thin, [cx, y + h - .2, cz], e, .5, q, .32); }
}
