// Paste into the browser console of the running game: counts spots where two road surfaces lie on top of each other.
// layers('kalanki') -> share of road area covered twice, and by which pair of surfaces.
window.layers = (place, rad = 130, X0, Z0) => { // X0, Z0: look round another spot
  const R = __ride, B = R.B, W = R.world; R.S.mode = 'ride'; R.teleport(place); for (let e = performance.now() + 9000; performance.now() < e && W.update(B.x, B.z, 300, 30););
  const names = new Map(['road', 'street', 'tar', 'slab', 'paving'].map(n => [W.mat[n], n])), G = new Map(), x0 = X0 ?? B.x, z0 = Z0 ?? B.z; let flipped = 0;
  R.bike.root.parent.updateMatrixWorld(true);
  R.bike.root.parent.traverse(m => {
    const n = m.isMesh && !m.isInstancedMesh && names.get(m.material); if (!n) return; const p = m.geometry.attributes.position, ix = m.geometry.index, e = m.matrixWorld.elements, P = i => [p.getX(i) + e[12], p.getY(i) + e[13], p.getZ(i) + e[14]];
    for (let i = 0; i < ix.count; i += 3) { const t = [P(ix.getX(i)), P(ix.getX(i + 1)), P(ix.getX(i + 2))]; if (Math.hypot(t[0][0] - x0, t[0][2] - z0) > rad + 10) continue; const A = (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]); if (Math.abs(A) < 1e-4) continue; if (A > 0) flipped++; const q = { t, A, n }, X = t.map(v => v[0]), Z = t.map(v => v[2]); for (let a = Math.floor(Math.min(...X) / 4); a <= Math.floor(Math.max(...X) / 4); a++) for (let b = Math.floor(Math.min(...Z) / 4); b <= Math.floor(Math.max(...Z) / 4); b++) { const k = a + ',' + b; G.has(k) ? G.get(k).push(q) : G.set(k, [q]); } }
  });
  let on = 0, twice = 0; const pairs = {}, at = {};
  for (let x = x0 - rad; x < x0 + rad; x += .43) for (let z = z0 - rad; z < z0 + rad; z += .43) {
    const H = []; for (const { t: [a, b, c], A, n } of G.get(Math.floor(x / 4) + ',' + Math.floor(z / 4)) || []) { const u = ((b[0] - x) * (c[2] - z) - (b[2] - z) * (c[0] - x)) / A, v = ((c[0] - x) * (a[2] - z) - (c[2] - z) * (a[0] - x)) / A, w = 1 - u - v; if (u > .002 && v > .002 && w > .002) H.push([u * a[1] + v * b[1] + w * c[1], n]); }
    if (!H.length) continue; on++; H.sort((p, q) => q[0] - p[0]); if (H.length > 1 && H[0][0] - H[1][0] < .12) { twice++; const k = H[0][1] + '/' + H[1][1]; pairs[k] = (pairs[k] || 0) + 1; at[k] ||= [Math.round(x), Math.round(z)]; }
  }
  return `${place}: doubled ${(twice / on * 100).toFixed(2)}% flipped ${flipped} ` + JSON.stringify(pairs) + JSON.stringify(at);
};
