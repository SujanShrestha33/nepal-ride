// Modelling helpers for the bikes: curved panels, cast covers, lathed parts and merging.
// Local axes everywhere: +x rider's left, +y up, +z forward.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const curve = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'centripetal');

// Surface from fn(u, v) -> [x, y, z]
export function sheet(fn, nu, nv) {
  const p = [], uv = [], ix = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { p.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); if (i < nu && j < nv) { const a = i * (nv + 1) + j; ix.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const turn = g => { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } g.computeVertexNormals(); return g; };
const mean = (g, k) => { const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getComponent(i, k); return s; };
export const upward = g => mean(g, 1) < 0 ? turn(g) : g;

// Bodywork panel stretched across two or more edge curves, with a sharp crease at each inner curve.
export function skin(curves, e = 1, { bulge = .008, n = 18, m = 5, back = .014 } = {}) {
  const C = curves.map(c => curve(c.map(p => [p[0] * e, p[1], p[2]])).getPoints(n)), out = [];
  for (let k = 0; k < C.length - 1; k++) { const g = sheet((u, v) => { const i = Math.round(u * n), a = C[k][i], b = C[k + 1][i]; return [a.x + (b.x - a.x) * v + e * bulge * 4 * v * (1 - v), a.y + (b.y - a.y) * v, a.z + (b.z - a.z) * v]; }, n, m); out.push(mean(g, 0) * e < 0 ? turn(g) : g); }
  const rim = [...C[0], ...C.slice(1).map(c => c[n]), ...[...C.at(-1)].reverse(), ...C.slice(0, -1).reverse().map(c => c[0])]; // folded edge gives the panel visible thickness
  out.push(sheet((u, v) => { const q = rim[Math.round(u * (rim.length - 1))]; return [q.x - e * back * v, q.y, q.z]; }, rim.length - 1, 1)); return merge(out);
}
export const merge = list => mergeGeometries(list.map(g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));

// Flat casting: outline points [z, y], extruded sideways from x0 by depth, with a rounded edge.
export function cast(outline, x0, depth, e = 1, { bevel = .008, holes = [], smooth = true, seg = 40, steps = 3 } = {}) {
  const pts = smooth ? curve(outline.map(p => [p[0], p[1], 0]), true).getPoints(seg) : outline.map(p => V(p[0], p[1], 0)), sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p.x, p.y)));
  for (const [z, y, r] of holes) { const h = new THREE.Path(); h.absarc(z, y, r, 0, 6.2832, true); sh.holes.push(h); }
  let g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.0005, depth - bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: Math.min(2, steps), curveSegments: 6 });
  g.applyMatrix4(new THREE.Matrix4().set(0, 0, e, x0 * e, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  if (e > 0) for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const t = a.getComponent(i, k); a.setComponent(i, k, a.getComponent(i + 1, k)); a.setComponent(i + 1, k, t); }
  g.deleteAttribute('normal'); return toCreasedNormals(g, .6);
}
export const circle = (z, y, r, n = 20) => Array.from({ length: n }, (_, i) => [z + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r]);

// Round part: profile [radius, along]. axis 'y' stands up, 'x' lies across the bike.
export function lathe(profile, axis = 'y', seg = 22, spline = false) {
  let p = profile.map(q => new THREE.Vector2(...q)); if (spline) p = new THREE.SplineCurve(p).getPoints(profile.length * 2); const g = new THREE.LatheGeometry(p, seg); return axis === 'x' ? g.rotateZ(-Math.PI / 2) : g;
}
export const rbox = (a, b, c, r = .006) => new RoundedBoxGeometry(a, b, c, 1, Math.min(r, a / 2.01, b / 2.01, c / 2.01));
export const along = (a, b) => { const d = b.clone().sub(a), l = d.length(); return { q: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), l, m: new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), V(1, 1, 1)) }; };

// Side-on paint mapping: one canvas covers z from -1.1 to 1.1 and y from 0 to 1.3
export function sideUV(g, dy = 0, dz = 0) { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = (p.getZ(i) + dz + 1.1) / 2.2; u[i * 2 + 1] = (p.getY(i) + dy) / 1.3; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; }

// Fuse every mesh under `group` that shares a material, so a bike is a few dozen draws and not hundreds.
export function fuse(group, skip = new Set()) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), sets = new Map(), made = [], dead = [];
  const walk = o => { for (const c of o.children) { if (skip.has(c)) continue; if (c.isMesh) { const k = c.material.uuid + c.castShadow; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(c); } walk(c); } }; walk(group);
  for (const L of sets.values()) { const g = merge(L.map(m => { const q = m.geometry.clone(); const M4 = inv.clone().multiply(m.matrixWorld); q.applyMatrix4(M4); if (M4.determinant() < 0) { if (!q.index) q.setIndex([...Array(q.attributes.position.count).keys()]); const a = q.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } return q; })), o = new THREE.Mesh(g, L[0].material); o.castShadow = L[0].castShadow; o.receiveShadow = true; made.push(o); dead.push(...L); }
  for (const m of dead) { m.geometry.dispose(); m.removeFromParent(); } made.forEach(o => group.add(o)); return made.map(o => o.geometry);
}
