// City light at night: street lamps and lit shops shine on roads, walls, people and vehicles.
// Real lights would be far too slow by the hundred. Instead all their light is drawn once, seen from above, into one picture that every surface looks itself up in. A lamp stops at the house walls.
import * as THREE from 'three';

const SIZE = 256, N = 512, U = { cityL: { value: null }, cityK: { value: new THREE.Vector4(0, 0, 0, 0) } }; // cityK: corner x and z, base height, strength
const C = THREE.ShaderChunk;
C.lights_pars_begin += '\nuniform sampler2D cityL;uniform vec4 cityK;';
// Colour is the light that reaches the ground there; alpha tells how high that ground lies, so roofs and upper floors stay darker
C.lights_fragment_end = `#if defined( RE_IndirectDiffuse )
if(cityK.w>0.){vec3 cw=cameraPosition+geometryPosition*mat3(viewMatrix),cn=geometryNormal*mat3(viewMatrix);vec2 cu=(cw.xz+cn.xz*.75-cityK.xy)/${SIZE}.,ce=abs(cu-.5);float cf=smoothstep(.5,.4,max(ce.x,ce.y));
  if(cf>0.){vec4 cl=texture2D(cityL,cu);float hi=cw.y-cityK.z-cl.a/max(1e-4,dot(cl.rgb,vec3(.3,.5,.2)));cl.rgb*=cf*cityK.w*(.64+.36*cn.y)*(1.-.93*smoothstep(3.2,7.,hi));irradiance+=cl.rgb+vec3(.085,.075,.07)*cityK.w*cf;
  #if defined( RE_IndirectSpecular )
    radiance+=cl.rgb*.09;
  #endif
}}
#endif
` + C.lights_fragment_end;
// Every material, whoever makes it, gets the two values above
{ const P = THREE.Material.prototype, own = P.onBeforeCompile; Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const f = this._before || own; if (!f.city) { const g = f.city = function (s, r) { Object.assign(s.uniforms, U); f.call(this, s, r); }; g.toString = () => f.toString(); g.city = g; } return f.city; }, set(f) { this._before = f; } }); }

// What a block of the town adds: corners (x, z, place in the pool from -1 to 1, kind, colour, height) and the triangles between them
export class Shine { constructor() { this.v = []; this.i = []; } get n() { return this.v.length / 9; } pack() { this.v = new Float32Array(this.v); this.i = new Uint32Array(this.i); } }
// Light from one lamp, cut off where a wall stands in the way
export function lampPool(w, L, x, z, y, R, col, k = 1) {
  const S = new Set(), n = 40, D = []; for (let a = Math.floor((x - R) / 8); a <= Math.floor((x + R) / 8); a++) for (let b = Math.floor((z - R) / 8); b <= Math.floor((z + R) / 8); b++) for (const s of w.wg.get(w.gk(a, b)) || []) S.add(s);
  for (let i = 0; i < n; i++) { const a = i / n * 6.28319, dx = Math.cos(a), dz = Math.sin(a); let d = R; for (const [p, q] of S) { const ex = q[0] - p[0], ez = q[1] - p[1], c = dx * ez - dz * ex; if (Math.abs(c) < 1e-6) continue; const px = p[0] - x, pz = p[1] - z, t = (px * ez - pz * ex) / c, u = (px * dz - pz * dx) / c; if (t > .3 && t < d && u >= -.01 && u <= 1.01) d = t; } D.push([dx * d, dz * d]); }
  const c = new THREE.Color(col).multiplyScalar(k), o = L.n, put = (a, b) => L.v.push(x + a, z + b, a / R, b / R, 0, c.r, c.g, c.b, y); put(0, 0); for (let i = 0; i < n; i++) { put(...D[i]); L.i.push(o, o + 1 + i, o + 1 + (i + 1) % n); }
}
// Light falling out of a shop: mid point of its opening, direction along the wall and out of it
export function shopSpill(L, x, z, tx, tz, nx, nz, w, y, col, k = 1, R = 4.6) {
  const c = new THREE.Color(col).multiplyScalar(k), P = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => { const s = a * (w + b * 1.5), o = b * R - .3; return [x + tx * s + nx * o, z + tz * s + nz * o, a, b]; }); const m = L.n; for (const [X, Z, a, b] of P) L.v.push(X, Z, a, b, 1, c.r, c.g, c.b, y - 1.7); L.i.push(m, m + 1, m + 2, m, m + 2, m + 3);
}

export class CityLight {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.OrthographicCamera(); this.x = 1e9; this.z = 0; this.n = -1; this.have = new Map(); this.draws = 0;
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, uniforms: { o: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec3 q,col;uniform vec3 o;varying vec3 v,c;varying float h;void main(){v=q;c=col;h=position.y-o.z;gl_Position=vec4((position.xz-o.xy)/${SIZE / 2}.-1.,0.,1.);}`,
      fragmentShader: 'varying vec3 v,c;varying float h;void main(){float f;if(v.z<.5){float d=dot(v.xy,v.xy),w=max(0.,1.-d);f=w*w*pow(1.+d*5.,-1.5);}else{float e=1.-v.y;f=e*e*smoothstep(1.,.45,abs(v.x))*smoothstep(.06,.42,v.y)*1.5;}vec3 k=c*f;gl_FragColor=vec4(k,dot(k,vec3(.3,.5,.2))*h);}' });
  }
  // Redrawn only when the rider has moved on, or when a new block of the town is ready
  update(world, x, z, y, night) {
    const on = night > 0 && !world.trail && x > -9600; U.cityK.value.w = on ? night : 0; if (!on) return; let n = 0; for (const c of world.chunks.values()) if (c.stage === 3 && c.shine?.n) n++;
    if (n === this.n && world === this.w && Math.hypot(x - this.x, z - this.z) < 10) return; let room = world === this.w && Math.hypot(x - this.x, z - this.z) < 60 ? 1 : 99; this.n = n; this.w = world; this.x = x; this.z = z; // while riding, one new block per picture
    for (const [c, m] of this.have) if (world.chunks.get(c.key) !== c) { this.scene.remove(m); m.geometry.dispose(); this.have.delete(c); }
    for (const [k, c] of world.chunks) if (c.stage === 3 && c.shine?.n && c.d < SIZE && !this.have.has(c)) { if (!room--) { this.n = -1; break; } c.key = k; const a = new THREE.InterleavedBuffer(c.shine.v, 9), g = new THREE.BufferGeometry(), m = c.shine.n, V = c.shine.v, p = new Float32Array(m * 3); for (let i = 0; i < m; i++) { p[i * 3] = V[i * 9]; p[i * 3 + 1] = V[i * 9 + 8]; p[i * 3 + 2] = V[i * 9 + 1]; } g.setIndex(new THREE.BufferAttribute(c.shine.i, 1)); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.InterleavedBufferAttribute(a, 3, 2)); g.setAttribute('col', new THREE.InterleavedBufferAttribute(a, 3, 5)); const o = new THREE.Mesh(g, this.mat); o.frustumCulled = false; this.scene.add(o); this.have.set(c, o); }
    for (const [c, m] of this.have) m.visible = c.d < SIZE; const step = SIZE / N, cx = Math.round(x / step) * step - SIZE / 2, cz = Math.round(z / step) * step - SIZE / 2; this.mat.uniforms.o.value.set(cx, cz, y);
    this.t ||= new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); const r = this.r, was = r.getRenderTarget(), clr = r.autoClear, al = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.getClearColor(cc); r.shadowMap.autoUpdate = false; r.autoClear = false; r.setRenderTarget(this.t); r.setClearColor(0, 0); r.clear(true, false, false); r.render(this.scene, this.cam); r.setRenderTarget(was); r.setClearColor(cc, al); r.autoClear = clr; r.shadowMap.autoUpdate = sh; this.draws++;
    U.cityL.value = this.t.texture; U.cityK.value.x = cx; U.cityK.value.y = cz; U.cityK.value.z = y;
  }
}
const cc = new THREE.Color();
