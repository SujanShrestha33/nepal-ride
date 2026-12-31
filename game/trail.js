// Trail maps. These are invented (not survey data): a list of straights and bends becomes a route, and the
// land is shaped around it in the same format as world.json, so riding, cruise, the mini map and streaming all just work.
const sstep = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// Layout: a number is a straight in metres, [degrees, radius] is a bend (+ turns right). at = place along the trail, 0..1
// crags: rock walls [from, to, side, height, gap to the road, how far the foot lies below it]; gorge: a river in a canyon beside the road [from, to, side, distance, depth]; posts: guard posts [from, to, side]. Side 1 = left.
export const TRAILS = {
  pines: {
    x: -11200, width: 6.6, speed: 15, seed: 5, paved: true, air: 4,
    path: [420, [45, 90], 160, [-70, 70], 120, [80, 65], 380, [-55, 110], 240, [-85, 55], 90, [95, 50], 520, [40, 140], 200, [-120, 48], 150, [75, 60], 90, [-60, 70], 460, [85, 75], 140, [-90, 60], 120, [60, 80], 560, [-45, 120], 300],
    level: s => 2310 + 46 * Math.sin(s / 700 + .6) + 8 * Math.sin(s / 190), land: (d, n, m) => 460 * sstep(70, 1400, d) * (.8 + n * .3) + (n * 26 + m * 8) * sstep(24, 170, d), wood: (n, m) => n + m * .5 > -.95,
    pal: { ground: [.225, .228, .115], vary: .05, steep: [.25, .21, .14], verge: [.315, .272, .165], edge: 0x9a8260, road: 0xffffff, dust: 0xb09a78, trees: .35 },
    bumps: [], crags: [[.075, .125, -1, 6, 3], [.2, .262, 1, 9, 3], [.33, .36, -1, 5, 3.4], [.42, .5, -1, 11, 3], [.402, .516, 1, 28, 58, 24], [.62, .665, 1, 7, 3], [.79, .85, -1, 9, 3]], gorge: [.385, .532, 1, 42, 20], posts: [[.388, .53, 1]],
    villages: [.985], marks: [['Start', 0], ['River bend', 44], ['High woods', 72], ['Finish', 100]],
    names: [['Pine gate', .04], ['Mossy rocks', .2], ['Tall pines', .33], ['River bend', .46], ['Bend after bend', .63], ['High woods', .78], ['Last straight', .92]],
    boards: [['Pine road', 'सल्लाघारी सडक', .03], ['Finish', 'समाप्त', .975]],
  },
  mustang: {
    x: -11200, width: 6.4, speed: 14, seed: 3,
    path: [700, [35, 160], 300, [-70, 120], 900, [95, 70], 250, [-110, 60], 500, [40, 200], 1100, [-80, 80], 160, [90, 60], 160, [-75, 55], 700, [60, 110], 400, [-140, 48], 350, [140, 52], 800, [-45, 140], 600],
    level: s => 2740 + 14 * Math.sin(s / 520) + 6 * Math.sin(s / 170 + 1), land: (d, n, m) => 820 * sstep(170, 1500, d) * (.75 + n * .3) + (n * 26 + m * 9) * sstep(40, 260, d), wood: () => false,
    pal: { arid: true, ground: [.5, .41, .29], vary: .06, steep: [.4, .3, .22], verge: [.55, .45, .32], edge: 0xb3a084, road: 0xf0e4d0, dust: 0xcdb08a, trees: .05 },
    crags: [[.07, .14, -1, 11, 3.2], [.25, .378, -1, 14, 3], [.442, .513, -1, 13, 3], [.445, .508, 1, 40, 56, 27], [.635, .7, -1, 13, 3], [.8, .85, 1, 10, 3.2], [.905, .96, -1, 9, 3.4]], gorge: [.432, .518, 1, 42, 24], posts: [[.434, .516, 1]],
    bumps: [[.045, 'whoops'], [.17, 'ford'], [.235, 'jump'], [.3, 'jump'], [.42, 'ford'], [.52, 'jump'], [.555, 'whoops'], [.6, 'jump'], [.73, 'ford'], [.86, 'jump'], [.9, 'whoops'], [.94, 'jump']],
    villages: [.012, .4, .985], marks: [['Start', 0], ['Long straight', 47], ['Switchbacks', 78], ['Finish', 100]],
    names: [['Dusty flats', .03], ['First ford', .16], ['Red cliffs', .28], ['Bend country', .37], ['Long straight', .5], ['The esses', .62], ['Dry river bed', .72], ['Switchbacks', .8], ['Last blast', .93]],
    boards: [['Off-road trail', 'कच्ची बाटो', .02], ['Finish', 'समाप्त', .985]],
  },
  forest: {
    x: -11200, width: 4.6, speed: 10, seed: 8,
    path: [260, [60, 40], 120, [-90, 32], 90, [100, 32], 140, [-80, 36], 460, [-50, 50], 100, [115, 30], 70, [-115, 30], 70, [90, 32], 400, [-40, 70], 90, [70, 36], 120, [-95, 32], 540, [80, 40], 70, [-70, 36], 70, [70, 36], 300, [-85, 32], 100, [55, 45], 420],
    level: s => 1580 + 58 * Math.sin(s / 640) + 7 * Math.sin(s / 105), land: (d, n, m) => 420 * sstep(60, 1300, d) * (.8 + n * .3) + (n * 24 + m * 7) * sstep(20, 150, d), wood: (n, m) => n + m * .6 > -.75,
    pal: { ground: [.235, .24, .13], vary: .05, steep: [.17, .19, .11], verge: [.3, .265, .195], edge: 0x7a6d58, road: 0xc6b69e, dust: 0x9f9079, trees: .3 },
    air: 3.4, crags: [[.095, .135, 1, 5, 3], [.225, .262, -1, 7, 3], [.345, .385, -1, 6, 3], [.56, .61, 1, 8, 3], [.735, .775, -1, 5.5, 3.2]],
    bumps: [[.06, 'whoops'], [.2, 'ford'], [.275, 'jump'], [.31, 'jump'], [.48, 'ford'], [.525, 'whoops'], [.66, 'jump'], [.7, 'jump'], [.85, 'ford'], [.96, 'jump']],
    villages: [.02, .5, .975], marks: [['Start', 0], ['Hairpins', 40], ['Ridge run', 68], ['Finish', 100]],
    names: [['Forest gate', .03], ['Fern corner', .14], ['Jump meadow', .28], ['Hairpins', .4], ['Stream camp', .5], ['Ridge run', .67], ['Root section', .8], ['Last climb', .94]],
    boards: [['Forest trail', 'जंगल बाटो', .03], ['Finish', 'समाप्त', .975]],
  },
};

export function makeTrail(id, far) {
  const T = TRAILS[id], P = [], st = 8; let x = 0, z = 0, a = 0, left = 0;
  for (const q of T.path) { const [turn, r] = q.length ? q : [0, 0], L = turn ? Math.abs(turn) * Math.PI / 180 * r : q; for (let d = left; d < L; d += 1) { if (left <= 0) { P.push([x, z]); left = st; } a += turn ? Math.sign(turn) / r : 0; x += Math.cos(a); z += Math.sin(a); left--; } left = Math.max(0, left); }
  for (let k = 0; k < 2; k++) { const o = P.map(p => [...p]); for (let i = 1; i < P.length - 1; i++) for (const c of [0, 1]) P[i][c] = (o[i - 1][c] + 2 * o[i][c] + o[i + 1][c]) / 4; } // ease into the bends
  const mx = Math.max(...P.map(p => p[0])), mz = P.reduce((s, p) => s + p[1], 0) / P.length; for (const p of P) { p[0] += T.x - mx; p[1] -= mz; }
  const H = P.map((p, i) => T.level(i * st)), n = P.length, i10 = v => Math.round(v * 10);
  const delta = L => { let a = 0, b = 0; return L.flatMap(([x, z]) => { x = i10(x); z = i10(z); const o = [x - a, z - b]; a = x; b = z; return o; }); };
  const at = f => { const i = Math.max(1, Math.min(n - 2, Math.round(f * (n - 1)))), [x, z] = P[i], dx = P[i + 1][0] - P[i - 1][0], dz = P[i + 1][1] - P[i - 1][1], l = Math.hypot(dx, dz); return { x, z, dx: dx / l, dz: dz / l, p: (o, f = 0) => [x + dz / l * o + dx / l * f, z - dx / l * o + dz / l * f] }; };
  const clearOf = q => Math.min(...P.map(p => Math.hypot(p[0] - q[0], p[1] - q[1])));

  // Land: road level near the trail, hills further out
  const step = 40, pad = 1700, x0 = Math.floor((Math.min(...P.map(p => p[0])) - pad) / step) * step, z0 = Math.floor((Math.min(...P.map(p => p[1])) - pad) / step) * step, w = Math.ceil((T.x + pad - x0) / step) + 1, h = Math.ceil((Math.max(...P.map(p => p[1])) + pad - z0) / step) + 1;
  const hg = new Float32Array(w * h), forest = new Uint8Array((w * h >> 3) + 1), f = T.seed;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const x = x0 + i * step, z = z0 + j * step; let ws = 0, hs = 0, best = 1e12; for (let q = 0; q < n; q += 3) { const e = (P[q][0] - x) ** 2 + (P[q][1] - z) ** 2, g = 1 / (e + 90) ** 2; ws += g; hs += g * H[q]; if (e < best) best = e; }
    const d = Math.sqrt(best), n1 = Math.sin(x / 210 + f + Math.sin(z / 330) * 1.6) * .6 + Math.sin(z / 170 - x / 390 + f * 2) * .5, n2 = Math.sin(x / 83 + z / 120 + f) * Math.cos(z / 71 - x / 160);
    hg[k] = 10 * (hs / ws + T.land(d, n1, n2)); if (T.wood(n1, n2)) forest[k >> 3] |= 1 << (k & 7);
  }

  // A few houses and a chorten or temple by the track at each village
  const buildings = []; T.villages.forEach((v, k) => { const c = at(v); [[-1, -26], [1, -14], [-1, 6], [1, 22], [1, 44], [-1, 40]].forEach(([s, along], m) => {
    const lx = 3.6 + (m * 7 + k) % 3 * .7, lz = 3.2 + (m * 5 + k) % 4 * .6, o = c.p(s * (T.width / 2 + 8 + lx + m % 3 * 2), along), stupa = m === 5; if (clearOf(o) < T.width / 2 + 6 + Math.max(lx, lz)) return;
    buildings.push([stupa ? (id === 'mustang' ? 2 : 1) : 0, m % 3 ? 1 : 2, ...delta([[lx, -lz], [lx, lz], [-lx, lz], [-lx, -lz]].map(([u, w]) => [o[0] + c.dz * u + c.dx * w, o[1] - c.dx * u + c.dz * w]))]);
  }); });
  const fords = T.bumps.filter(b => b[1] === 'ford').map(b => ({ ...at(b[0]), f: b[0] })), rivers = fords.map(c => delta(Array.from({ length: 25 }, (_, i) => c.p((i - 12) * 12, Math.sin(i * .7) * 5 * Math.min(1, Math.abs(i - 12) / 4)))));
  // The river keeps beside the road, a good way down, and comes in and leaves through the hills
  let levels, bridges; if (T.gorge) {
    const [a, b, side, off, deep] = T.gorge, i0 = Math.round(a * (n - 1)), i1 = Math.round(b * (n - 1)), L = [], V = []; bridges = []; levels = rivers.map(() => null); let low = 1e9;
    for (let i = i0; i <= i1; i += 2) { const e = Math.min(i - i0, i1 - i) * st, c = at(i / (n - 1)), h = Math.max(H[i] - deep - 8, Math.min(low, H[i] - deep)); low = h; L.push(c.p(side * (off + 5 * Math.sin(i / 7) + 110 * (1 - sstep(0, 150, e))))); V.push(h); }
    for (let k = 0; k < 3; k++) for (let i = 1; i < V.length - 1; i++) { V[i] = (V[i - 1] + 2 * V[i] + V[i + 1]) / 4; for (const q of [0, 1]) L[i][q] = (L[i - 1][q] + 2 * L[i][q] + L[i + 1][q]) / 4; }
    rivers.push(delta(L)); levels.push(V.map(i10));
  }
  return { levels, trail: { ...T, fords, bridges }, terrain: { x0, z0, step, w, h, hg, forest }, far, places: T.names.map(([m, v]) => { const c = at(v); return [m, c.x, c.z]; }), route: { xz: delta(P), h: H.map(i10), w: P.map(() => T.width * 10) }, roads: [], rivers, buildings };
}
