// Live mirrors. One small picture of what lies behind is shared by both mirrors, and it is drawn in passes spread over
// several frames (sky and road, buildings, then trees, people and traffic), so no single frame pays for all of it.
import * as THREE from 'three';

const W = 640, H = 256, VFOV = 27, FAR = 170, PASSES = 3;
const shown = { value: null }, dim = { value: 1 };
// Glass for one mirror. side 1 = rider's left. span = share of the wide picture that this mirror shows.
export const mirrorMat = (side, aspect) => { const span = Math.min(.72, aspect * H / W), mid = .5 + side * (1 - span) * .2; return new THREE.ShaderMaterial({ uniforms: { map: shown, dim, a: { value: mid + span / 2 }, b: { value: span } },
  vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D map;uniform float a,b,dim;varying vec2 q;void main(){vec2 p=q-.5;float r=dot(p,p);p*=.94+r*.24;vec3 c=texture2D(map,vec2(a-(p.x+.5)*b,p.y+.5)).rgb;gl_FragColor=vec4(c*vec3(.9,.94,.97)*(1.-smoothstep(.17,.26,r)*.35)*dim,1.);}' }); };

export class Mirrors {
  constructor(renderer, scene, dome) {
    this.r = renderer; this.scene = scene; this.cam = new THREE.PerspectiveCamera(VFOV, W / H, .5, FAR); this.far = new THREE.PerspectiveCamera(VFOV, W / H, 1000, 400000); this.sky = new THREE.Scene(); this.sky.add(new THREE.Mesh(dome.geometry, dome.material)); this.sky.children[0].scale.copy(dome.scale); this.sky.children[0].frustumCulled = false;
    // Marked as a screen-like target: colours come out ready for the display, and materials keep the very shaders they use on screen
    this.t = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false }); t.isXRRenderTarget = true; return t; });
    this.back = 0; this.pass = 0; this.wait = 0; this.ready = false; this.draws = 0;
  }
  // Sort what is in the scene into passes. Layer 0 stays what it was for the main view.
  mark(world, skip) {
    if (this.w !== world) { this.w = world; const m = world.mat; this.kind = new Map([[m.farGround, 0], ...['ground', 'road', 'street', 'trail', 'verge', 'paving', 'tar', 'slab', 'plain', 'paint', 'water', 'field', 'gravel', 'broken'].map(k => [m[k], 2]), ...['stone', 'brick', 'plaster', 'shop', 'house', 'slate', 'bulb', 'lamp'].map(k => [m[k], 4])]); }
    for (const o of this.scene.children) { if (!o.visible || o === skip) continue; const c = o.userData.chunk; o.traverse(m => { if (m.isLight) { m.layers.mask |= 14; return; } if (!(m.isMesh || m.isLine || m.isPoints)) return; const k = this.kind.get(m.material); m.layers.mask |= k ?? (c && !m.isInstancedMesh || m.userData.low ? 0 : 8); }); }
    skip.traverse(m => { if (m.isLight) m.layers.mask |= 14; });
  }
  // x, y, z: the rider's place; yaw: where the bike points
  update(on, world, bikeRoot, x, y, z, yaw, lean) {
    if (!on) { this.pass = 0; return; }
    const all = !this.ready || this.w !== world; if (!all && this.wait > 0) { this.wait--; return; }
    const r = this.r, was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, clr = r.autoClear, mw = this.scene.matrixWorldAutoUpdate; this.scene.matrixWorldAutoUpdate = false; // the main view has just placed everything
   
    r.shadowMap.autoUpdate = false; r.autoClear = false; if (all) this.pass = 0;
    do {
      const t = this.t[this.back];
      if (!this.pass) { this.mark(world, bikeRoot); const c = this.cam; c.position.set(x - Math.sin(yaw) * .9, y + 1.25, z - Math.cos(yaw) * .9); c.up.set(0, 1, 0); c.lookAt(c.position.x - Math.sin(yaw), c.position.y - .05, c.position.z - Math.cos(yaw)); c.rotateZ(lean * .5); c.updateMatrixWorld(); this.far.quaternion.copy(c.quaternion); this.far.updateMatrixWorld(); }
      r.setRenderTarget(t); if (!this.pass) { r.clear(); r.render(this.sky, this.far); r.clearDepth(); }
      this.cam.layers.mask = 2 << this.pass; r.render(this.scene, this.cam); this.draws = Math.max(this.draws, r.info.render.calls);
      if (++this.pass === PASSES) { this.pass = 0; shown.value = t.texture; this.back ^= 1; this.wait = 2; this.ready = true; if (all) break; }
    } while (all);
    r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; r.autoClear = clr; this.scene.matrixWorldAutoUpdate = mw;
  }
}
