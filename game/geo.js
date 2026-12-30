// Small mesh builder: collects flat-shaded quads and boxes into one BufferGeometry.
import * as THREE from 'three';

const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.m = null; }
  get empty() { return !this.i.length; }
  vert(x, y, z, nx, ny, nz, r, g, b, u = 0, v = 0) {
    if (this.m) {
      _v.set(x, y, z).applyMatrix4(this.m); x = _v.x; y = _v.y; z = _v.z;
      _n.set(nx, ny, nz).transformDirection(this.m); nx = _n.x; ny = _n.y; nz = _n.z;
    }
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(r, g, b); this.u.push(u, v);
    return this.p.length / 3 - 1;
  }
  // a, b, c, d counter-clockwise seen from the front
  quad(a, b, c, d, color = 0xffffff, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    _c.set(color);
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const n = _a.cross(_b).normalize(), nx = n.x, ny = n.y, nz = n.z, { r, g, b: bl } = _c;
    const k = this.vert(a[0], a[1], a[2], nx, ny, nz, r, g, bl, uv[0], uv[1]); this.vert(b[0], b[1], b[2], nx, ny, nz, r, g, bl, uv[2], uv[3]); this.vert(c[0], c[1], c[2], nx, ny, nz, r, g, bl, uv[4], uv[5]); this.vert(d[0], d[1], d[2], nx, ny, nz, r, g, bl, uv[6], uv[7]);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, color) { const n = this.i.length; this.quad(a, b, c, c, color); this.i.length = n + 3; }
  // Box with a taper: the top can be scaled (tx, tz) relative to the bottom.
  box(x, y, z, sx, sy, sz, color = 0xffffff, tx = 1, tz = 1) {
    const a = sx / 2, c = sz / 2, y0 = y - sy / 2, y1 = y + sy / 2, A = a * tx, C = c * tz;
    const p = [[x - a, y0, z - c], [x + a, y0, z - c], [x + a, y0, z + c], [x - a, y0, z + c], [x - A, y1, z - C], [x + A, y1, z - C], [x + A, y1, z + C], [x - A, y1, z + C]];
    for (const f of [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4], [7, 6, 5, 4], [0, 1, 2, 3]]) this.quad(p[f[0]], p[f[1]], p[f[2]], p[f[3]], color);
  }
  // Vertical cylinder or cone
  cyl(x, y, z, r0, r1, h, color, seg = 8) {
    const q = (r, i, yy) => [x + Math.sin(i / seg * 6.28319) * r, yy, z + Math.cos(i / seg * 6.28319) * r];
    for (let i = 0; i < seg; i++) {
      this.quad(q(r0, i, y), q(r0, i + 1, y), q(r1, i + 1, y + h), q(r1, i, y + h), color);
      if (r1 > .02) this.tri(q(r1, i, y + h), q(r1, i + 1, y + h), [x, y + h, z], color);
    }
  }
  // Append an existing three geometry in a flat colour
  add(g, color, matrix) {
    _c.set(color);
    const p = g.attributes.position, n = g.attributes.normal, base = this.p.length / 3, keep = this.m;
    this.m = matrix || keep;
    for (let i = 0; i < p.count; i++) this.vert(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), _c.r, _c.g, _c.b);
    this.m = keep;
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.i.push(base + i);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}

// Smooth body shell through cross-sections [z, bottomY, topY, halfWidth, squareness]
export function loft(sections, sub = 5, seg = 20, mod = null) {
  const S = [], n = sections.length, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) {
    const q = [sections[Math.max(0, i - 1)], sections[i], sections[i + 1], sections[Math.min(n - 1, i + 2)]];
    S.push([0, 1, 2, 3, 4].map(j => cr(q[0][j], q[1][j], q[2][j], q[3][j], k / sub)));
  }
  S.push(sections[n - 1]);
  const pos = [], idx = [], row = seg;
  for (const [z, y0, y1, w, e] of S) for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 2 / Math.max(1.4, e);
    pos.push(Math.sign(c) * Math.abs(c) ** k * Math.max(.001, w), (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** k * Math.max(.001, (y1 - y0) / 2), z);
  }
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * row + i, b = j * row + (i + 1) % seg, c = a + row, d = b + row;
    idx.push(a, b, c, b, d, c);
  }
  for (const [j, flip] of [[0, 1], [S.length - 1, 0]]) { // end caps
    const m = pos.length / 3, q = S[j]; pos.push(0, (q[1] + q[2]) / 2, q[0]);
    for (let i = 0; i < seg; i++) { const a = j * row + i, b = j * row + (i + 1) % seg; flip ? idx.push(m, b, a) : idx.push(m, a, b); }
  }
  if (mod) for (let i = 0; i < pos.length; i += 3) { const q = mod(pos[i], pos[i + 1], pos[i + 2]); pos[i] = q[0]; pos[i + 1] = q[1]; pos[i + 2] = q[2]; }
  const g = new THREE.BufferGeometry(), uv = [];
  for (let i = 0; i < pos.length / 3; i++) uv.push((i % row) / row, Math.floor(i / row) / S.length); // around, along
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export const tube = (pts, r, seg = 24, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rad);

export function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
