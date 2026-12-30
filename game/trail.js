// Off-road maps. These two trails are invented (not survey data): a list of straights and bends becomes a route, and the
// land is shaped around it in the same format as world.json, so riding, cruise, the mini map and streaming all just work.
const sstep = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// Layout: a number is a straight in metres, [degrees, radius] is a bend (+ turns right). at = place along the trail, 0..1
export const TRAILS = {
  mustang: {
    x: -11200, width: 6.4, speed: 14, seed: 3,
    path: [700, [35, 160], 300, [-70, 120], 900, [95, 70], 250, [-110, 60], 500, [40, 200], 1100, [-80, 80], 160, [90, 60], 160, [-75, 55], 700, [60, 110], 400, [-140, 48], 350, [140, 52], 800, [-45, 140], 600],
    level: s => 2740 + 14 * Math.sin(s / 520) + 6 * Math.sin(s / 170 + 1), land: (d, n, m) => 820 * sstep(170, 1500, d) * (.75 + n * .3) + (n * 26 + m * 9) * sstep(40, 260, d), wood: () => false,
    pal: { arid: true, ground: [.5, .41, .29], vary: .06, steep: [.4, .3, .22], verge: [.55, .45, .32], edge: 0xb3a084, road: 0xf0e4d0, dust: 0xcdb08a, trees: .05 },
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
    buildings.push([stupa ? (id === 'forest' ? 1 : 2) : 0, m % 3 ? 1 : 2, ...delta([[lx, -lz], [lx, lz], [-lx, lz], [-lx, -lz]].map(([u, w]) => [o[0] + c.dz * u + c.dx * w, o[1] - c.dx * u + c.dz * w]))]);
  }); });
  const fords = T.bumps.filter(b => b[1] === 'ford').map(b => ({ ...at(b[0]), f: b[0] })), rivers = fords.map(c => delta(Array.from({ length: 25 }, (_, i) => c.p((i - 12) * 12, Math.sin(i * .7) * 5 * Math.min(1, Math.abs(i - 12) / 4)))));
  return { trail: { ...T, fords }, terrain: { x0, z0, step, w, h, hg, forest }, far, places: T.names.map(([m, v]) => { const c = at(v); return [m, c.x, c.z]; }), route: { xz: delta(P), h: H.map(i10), w: P.map(() => T.width * 10) }, roads: [], rivers, buildings };
}
