// Riding view: draws only the bike parts the rider can see, and the bike's shadow as two shapes instead of sixty.
import * as THREE from 'three';

const W = 640, H = 300;
export class Saddle {
  constructor(renderer) { this.r = renderer; this.bike = null; this.on = false; this.hidden = []; this.cast = []; this.shade = []; this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
    // The simple shadow shape is up to 2 cm off, so it is set back 5 cm from the light: otherwise it shades the tank in blocks
    this.deep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); this.deep.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.z-=.05;gl_Position=projectionMatrix*mvPosition;'); }; }
  clear() { this.show(false); for (const o of this.shade) { o.removeFromParent(); o.geometry.dispose(); } this.bike = null; this.hidden = []; this.cast = []; this.shade = []; }
  show(on) { if (this.on === on) return; this.on = on; for (const m of this.hidden) m.layers.mask = on ? 0 : 1; for (const m of this.cast) m.castShadow = !on; for (const m of this.shade) m.layers.mask = on ? 1 : 0; }
  // Look once from the saddle at every steering angle and note which parts reach the eye
  prep(bike, rider) {
    this.clear(); this.bike = bike; const root = bike.root, turn = bike.steer.rotation.y, all = []; root.updateMatrixWorld(true);
    const collect = o => { if (!o.visible) return; if (o.isMesh) all.push(o); o.children.forEach(collect); }; collect(root);
    const inSteer = o => { for (; o; o = o.parent) if (o === bike.steer) return true; return false; };
    this.cast = all.filter(m => m.castShadow && !m.isInstancedMesh);
    for (const g of [bike.steer, bike.body]) { const L = this.cast.filter(m => inSteer(m) === (g === bike.steer)); if (!L.length) continue; const o = new THREE.Mesh(this.weld(L, g), this.mat); o.castShadow = true; o.customDepthMaterial = this.deep; o.layers.mask = 0; g.add(o); this.shade.push(o); }
    const solid = all.filter(m => !m.material.transparent && m.material.colorWrite && !m.isInstancedMesh), old = solid.map(m => m.material), rest = all.filter(m => !solid.includes(m)), seen = new Set(), ids = solid.map((m, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(((i + 1) & 255) / 255, (i + 1 >> 8) / 255, 0), side: m.material.side }));
    const t = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), px = new Uint8Array(W * H * 4), cam = new THREE.PerspectiveCamera(100, W / H, .1, 20), eye = new THREE.Vector3(), q = new THREE.Vector3(), was = this.r.getRenderTarget(), shadows = this.r.shadowMap.autoUpdate, tone = new THREE.Color(), alpha = this.r.getClearAlpha(); this.r.getClearColor(tone);
    solid.forEach((m, i) => { m.material = ids[i]; }); rest.forEach(m => { m.layers.mask = 0; }); this.r.shadowMap.autoUpdate = false; this.r.setRenderTarget(t); this.r.setClearColor(0, 1);
    for (const [a, up] of [[0, 0], [0, .08], [0, -.08], [.31, 0], [-.31, 0], [.62, .06], [-.62, .06]]) {
      bike.steer.rotation.y = a; root.updateMatrixWorld(true); rider.pose(bike, .4); root.updateMatrixWorld(true); eye.copy(bike.eye); eye.y += up; bike.body.localToWorld(eye); q.copy(bike.eye); q.y += up - .29; q.z += 1; bike.body.localToWorld(q); cam.position.copy(eye); cam.lookAt(q); cam.updateMatrixWorld();
      this.r.clear(); this.r.render(root, cam); this.r.readRenderTargetPixels(t, 0, 0, W, H, px); for (let i = 0; i < px.length; i += 4) { const n = px[i] + px[i + 1] * 256; if (n) seen.add(n - 1); }
    }
    this.r.setRenderTarget(was); this.r.setClearColor(tone, alpha); this.r.shadowMap.autoUpdate = shadows; solid.forEach((m, i) => { m.material = old[i]; }); rest.forEach(m => { m.layers.mask = 1; }); ids.forEach(m => m.dispose()); t.dispose(); bike.steer.rotation.y = turn; root.updateMatrixWorld(true);
    this.hidden = solid.filter((m, i) => !seen.has(i)).concat(rest.filter(m => !m.material.colorWrite));
  }
  weld(L, g) {
    const inv = g.matrixWorld.clone().invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), P = [], I = [], C = .028, at = new Map(), done = new Set(); // a shadow needs no detail finer than 3 cm
    for (const m of L) { const p = m.geometry.attributes.position, x = m.geometry.index, to = []; M.multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); const X = Math.round(v.x / C), Y = Math.round(v.y / C), Z = Math.round(v.z / C), k = (X + 512) * 1048576 + (Y + 512) * 1024 + Z + 512; if (!at.has(k)) { at.set(k, P.length / 3); P.push(X * C, Y * C, Z * C); } to[i] = at.get(k); }
      for (let i = 0, n = x ? x.count : p.count; i < n; i += 3) { const [a, b, c] = x ? [to[x.getX(i)], to[x.getX(i + 1)], to[x.getX(i + 2)]] : [to[i], to[i + 1], to[i + 2]]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((q, r) => q - r).join(); if (!done.has(k)) { done.add(k); I.push(a, b, c); } } }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(I); return o;
  }
}
