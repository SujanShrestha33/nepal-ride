// Prints how steep the roads are, per 2 km. Usage: node tools/slopes.mjs [flat]   ("flat" = without the added hills)
import fs from 'fs';
const src = fs.readFileSync(new URL('../game/world.js', import.meta.url), 'utf8').replace(/^import.*$/gm, m => m.includes('geo.js') ? 'const rng = ' + String(function (seed) { let s = (seed * 2654435761) >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }) + ';' : '').replace('data.tex || makeTextures()', 'null').replace(/else this\.addHills\(data[^;]*;/, m => process.argv[2] === 'flat' ? '' : m);
const { World } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64')); World.prototype.materials = World.prototype.protos = () => {};
const W = new World(JSON.parse(fs.readFileSync(new URL('../game/world.json', import.meta.url))), null), R = W.route, pc = v => (v * 100).toFixed(1);
for (let a = 0; a < R.length - 1; a += 500) {
  let up = 0, dn = 0, mx = 0, mn = 0, off = 0, flips = 0, last = 0, bend = 0;
  for (let i = a + 1; i <= Math.min(a + 500, R.length - 2); i++) { const e = R[i].h - R[i - 1].h, g = e / (R[i].s - R[i - 1].s), n = (R[i + 1].h - R[i].h) / (R[i + 1].s - R[i].s); if (e > 0) up += e; else dn -= e; mx = Math.max(mx, g); mn = Math.min(mn, g); bend = Math.max(bend, Math.abs(n - g) / 4); off = Math.max(off, Math.abs(R[i].h - W.base(R[i].x, R[i].z))); const q = g > .03 ? 1 : g < -.03 ? -1 : last; if (q !== last) flips++; last = q; }
  console.log(`${(R[a].s / 1000).toFixed(0)} km  ${R[a].h.toFixed(0)} m  up ${up.toFixed(0)} down ${dn.toFixed(0)}  grade ${pc(mn)}..${pc(mx)}%  changes ${flips}  cut/fill ${off.toFixed(1)} m  crest ${bend.toFixed(4)}`);
}
const G = []; for (const r of W.roads) for (let i = 1; i < r.p.length; i++) { const l = Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); if (l > 3) G.push(Math.abs(W.height(...r.p[i]) - W.height(...r.p[i - 1])) / l); }
G.sort((a, b) => a - b); console.log('side roads grade % p50 p90 p99 max', [.5, .9, .99, .9999].map(q => pc(G[Math.floor(G.length * q)])).join(' '));
