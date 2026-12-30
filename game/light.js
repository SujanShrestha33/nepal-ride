// Light: soft shadows, shine on rough and wet surfaces, light through leaves, cloth and skin, reflections in puddles, contact shade, drifting dust and the colour grade.
// All of it is worked out where a surface is drawn anyway. Only the puddles need a picture of their own, and that one is drawn in the frames in which the mirrors rest.
import * as THREE from 'three';

const C = THREE.ShaderChunk;
// ---- soft shadows: sharp where a thing touches the ground, wider the farther away the thing is that casts it ----
{
  const D = Array.from({ length: 12 }, (_, i) => { const r = Math.sqrt((i + .5) / 12), a = i * 2.39996; return `vec2(${(Math.cos(a) * r).toFixed(4)},${(Math.sin(a) * r).toFixed(4)})`; }), src = C.shadowmap_pars_fragment, a = src.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = src.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  if (a > 0 && b > a) C.shadowmap_pars_fragment = src.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
    vec2 tx=1./shadowMapSize;float zc=shadowCoord.z,zs=0.,nb=0.;
    for(int i=0;i<6;i++){float d=unpackRGBAToDepth(textureLod(shadowMap,shadowCoord.xy+DISK[i*2]*3.6*tx,0.));if(d<zc){zs+=d;nb+=1.;}}
    if(nb>5.5)shadow=0.;else if(nb>.5){float r=clamp((zc-zs/nb)*150.,1.05,3.6);float s=0.;for(int i=0;i<12;i++)s+=step(zc-r*.00003,unpackRGBAToDepth(textureLod(shadowMap,shadowCoord.xy+DISK[i]*r*tx,0.)));shadow=s/12.;}
    ` + src.slice(b).replace(/^/, ''), C.shadowmap_pars_fragment = `const vec2 DISK[12]=vec2[12](${D.join()});\n` + C.shadowmap_pars_fragment;
}

// ---- colour grade: each time of day has its own shadows and highlights. The number of the time travels in the exposure (whole eights), which every material already receives. ----
export const GRADES = ['morning', 'day', 'evening', 'night'];
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 ACESFilmicToneMapping( vec3 color ) {', `vec3 graded(vec3 c,float k){
  vec3 lo=k<.5?vec3(.95,1.,1.07):k<1.5?vec3(.965,1.,1.035):k<2.5?vec3(.93,.985,1.1):vec3(.86,.97,1.17),hi=k<.5?vec3(1.05,1.,.93):k<1.5?vec3(1.03,1.003,.965):k<2.5?vec3(1.07,.995,.885):vec3(1.04,1.,.95);
  float y=dot(c,vec3(.2126,.7152,.0722)),t=smoothstep(.02,.55,y);c*=mix(lo,hi,t);
  vec3 g=sqrt(max(c,vec3(0.)));g=mix(g,g*g*(3.-2.*g),k<1.5&&k>.5?.2:.13);c=g*g;
  float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),s=(mx-mn)/max(mx,.001);y=dot(c,vec3(.2126,.7152,.0722));return mix(vec3(y),c,(k>2.5?.9:1.)+.14*(1.-s)-.24*smoothstep(.5,.9,s));}
vec3 ACESFilmicToneMapping( vec3 color ) {float gK=floor(toneMappingExposure/8.),gE=toneMappingExposure-gK*8.;`).replace(/(ACESFilmicToneMapping[\s\S]*?)color \*= toneMappingExposure \/ 0\.6;([\s\S]*?)return saturate\( color \);/, '$1color*=gE/.6;$2return saturate(graded(saturate(color),gK));');
export const exposure = (e, time) => e + 8 * GRADES.indexOf(time);

// ---- how a surface answers to light ----
const LAMBERT = '#include <lights_lambert_pars_fragment>', direct = (head, body) => C.lights_lambert_pars_fragment.replace('void RE_Direct_Lambert', head + '\nvoid RE_Direct_Lambert').replace('reflectedLight.directDiffuse += irradiance', body + '\nreflectedLight.directDiffuse += irradiance');
// Roads and walls: rgh = roughness, spk = share of shine, gN = the smoothed surface direction it is worked out with (single grains would flicker)
export const SHINE = direct('float rgh=.9,spk=0.;vec3 shine=vec3(0.),gN=vec3(0.,1.,0.);', `if(spk>.01){vec3 H=normalize(directLight.direction+geometryViewDir);float nl=saturate(dot(gN,directLight.direction)),nv=max(.04,dot(gN,geometryViewDir)),nh=saturate(dot(gN,H)),a=rgh*rgh,q=nh*nh*(a*a-1.)+1.;
  shine+=directLight.color*nl*spk*min(7.,a*a/(3.1416*q*q)*.5/mix(2.*nl*nv,nl+nv,a)*(.04+.96*pow(1.-saturate(dot(geometryViewDir,H)),5.)));}`);
// A face turned away from the sun is dark anyway: no need to look up its shadow
const LIT = C.lights_fragment_begin.replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( directLight.visible && receiveShadow && max(dot(geometryNormal,directLight.direction),dot(gN,directLight.direction))>0. ) ? getShadow( directionalShadowMap');
export const shiny = s => { s.fragmentShader = s.fragmentShader.replace(LAMBERT, SHINE).replace('#include <lights_fragment_begin>', LIT).replace('#include <opaque_fragment>', 'outgoingLight+=shine;\n#include <opaque_fragment>'); };
// Leaves glow yellow-green when the sun stands behind them
export const leafy = s => { s.fragmentShader = s.fragmentShader.replace(LAMBERT, direct('', 'float grn=smoothstep(1.,1.12,material.diffuseColor.g/max(material.diffuseColor.r,.004)),thr=(pow(saturate(dot(geometryViewDir,-directLight.direction)),4.)*.7+.13*saturate(.35-dot(geometryNormal,directLight.direction)))*grn;reflectedLight.directDiffuse+=directLight.color*thr*BRDF_Lambert(material.diffuseColor*vec3(.95,1.05,.4));')); };
// Thin cloth and awnings let light through from behind
export const cloth = mat => { mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace(LAMBERT, direct('', 'reflectedLight.directDiffuse+=directLight.color*saturate(-dot(geometryNormal,directLight.direction))*.5*BRDF_Lambert(material.diffuseColor*(.6+material.diffuseColor));')); }; mat.customProgramCacheKey = () => 'cloth'; return mat; };
// Skin: light spreads under the surface, so the edge of the shade is wide and reddish
export const skin = s => { s.fragmentShader = s.fragmentShader.replace(LAMBERT, direct('', 'vec3 dc=material.diffuseColor;float sk=smoothstep(1.25,1.5,dc.r/max(dc.g,.004))*smoothstep(1.1,1.35,dc.g/max(dc.b,.004))*smoothstep(3.4,2.6,dc.r/max(dc.g,.004)),nlr=dot(geometryNormal,directLight.direction);reflectedLight.directDiffuse+=directLight.color*sk*(saturate((nlr+.4)/1.4)-saturate(nlr))*vec3(.95,.34,.2)*BRDF_Lambert(sqrt(dc)*.6);')); };

// ---- standing water ----
export const pool = { rT: { value: null }, rM: { value: new THREE.Matrix4() }, rK: { value: 0 } };
export const POOL = 'uniform sampler2D rT;uniform mat4 rM;uniform float rK;float pud=0.,pfr=0.;vec2 rip=vec2(0.);';
// The picture is already in display colours, so it is laid over the finished ones, before the haze
export const pooled = s => { Object.assign(s.uniforms, pool); s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `if(pud>.004&&rK>.5){vec4 rq=rM*vec4(vW+cameraPosition,1.);vec3 rc=texture2D(rT,clamp(rq.xy/rq.w+rip/max(1.,rq.w*.35),.003,.997)).rgb;gl_FragColor.rgb=mix(gl_FragColor.rgb,rc,pud*pfr);}\n#include <fog_fragment>`); };
export const WATER = 'pfr=.05+.95*pow(1.-saturate(dot(-normalize(vW),vec3(0.,1.,0.))),4.);if(rK<.5)shine+=fogColor*pud*pfr*.8;';

const W = 640;
export class Puddles {
  constructor(renderer, scene, mirrors) { this.r = renderer; this.scene = scene; this.m = mirrors; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.sky = new THREE.PerspectiveCamera(); this.t = null; this.back = 0; this.step = 0; this.n = 0; this.v = new THREE.Vector3(); this.p = new THREE.Vector3(); this.u = new THREE.Vector3(); this.M = new THREE.Matrix4(); this.pl = new THREE.Plane(); this.q = new THREE.Vector4(); this.cl = new THREE.Vector4(); this.next = new THREE.Matrix4(); this.draws = 0; }
  // on: water may be in view. y: height of the water. Three short steps, one frame each: sky, buildings, then people, vehicles and trees.
  update(on, main, world, skip, y, free) {
    this.n++; if (!on) { pool.rK.value = 0; this.step = 0; return; } if (!free && this.n < 9) return; this.n = 0;
    const h = Math.round(W / main.aspect / 16) * 16; if (!this.t || this.h !== h) { this.t?.forEach(t => t.dispose()); this.h = h; this.t = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(W, h, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false }); t.isXRRenderTarget = true; return t; }); this.step = 0; pool.rK.value = 0; }
    const r = this.r, c = this.cam, was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, clr = r.autoClear, mw = this.scene.matrixWorldAutoUpdate; this.scene.matrixWorldAutoUpdate = false; r.shadowMap.autoUpdate = false; r.autoClear = false;
    if (!this.step) { // the eye mirrored at the water: same lens, upside down below the road
      this.m.mark(world, skip); const e = main.matrixWorld.elements; this.p.setFromMatrixPosition(main.matrixWorld); this.p.y = 2 * y - this.p.y; this.v.set(-e[8], e[9], -e[10]).add(this.p); this.u.set(e[4], -e[5], e[6]).negate(); c.position.copy(this.p); c.up.copy(this.u); c.lookAt(this.v); c.updateMatrix(); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(main.projectionMatrix); c.projectionMatrix.elements[9] *= -1; // the menu shows an off-centre part of the view
      this.next.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      this.sky.quaternion.copy(c.quaternion); this.sky.updateMatrixWorld(); { const s = this.sky.projectionMatrix.copy(c.projectionMatrix).elements, n = 1000, f = 400000; s[10] = -(f + n) / (f - n); s[14] = -2 * f * n / (f - n); this.sky.projectionMatrixInverse.copy(this.sky.projectionMatrix).invert(); }
      // Cut away whatever is below the water
      this.pl.setFromNormalAndCoplanarPoint(this.u.set(0, 1, 0), this.v.set(0, y - .03, 0)).applyMatrix4(c.matrixWorldInverse); const k = this.cl.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), P = c.projectionMatrix.elements, q = this.q.set((Math.sign(k.x) + P[8]) / P[0], (Math.sign(k.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); k.multiplyScalar(2 / k.dot(q)); P[2] = k.x; P[6] = k.y; P[10] = k.z + 1; P[14] = k.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
    const t = this.t[this.back]; r.setRenderTarget(t); if (!this.step) { r.clear(); r.render(this.m.sky, this.sky); r.clearDepth(); } else { c.layers.mask = this.step === 1 ? 4 : 8; r.render(this.scene, c); this.draws = r.info.render.calls; }
    if (++this.step === 3) { this.step = 0; pool.rT.value = t.texture; pool.rM.value.copy(this.next); pool.rK.value = 1; this.back ^= 1; }
    r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; r.autoClear = clr; this.scene.matrixWorldAutoUpdate = mw;
  }
}

// ---- contact shade: the dark seam where a house, a person or a crate meets the ground, which the sky cannot reach ----
const fadeTex = round => { const c = document.createElement('canvas'); c.width = round ? 64 : 4; c.height = 64; const g = c.getContext('2d'), d = round ? g.createRadialGradient(32, 32, 2, 32, 32, 32) : g.createLinearGradient(0, 64, 0, 0); for (const [t, a] of [[0, 1], [.18, .72], [.42, .36], [.72, .1], [1, 0]]) d.addColorStop(t, `rgba(0,0,0,${a})`); g.fillStyle = d; g.fillRect(0, 0, c.width, 64); return new THREE.CanvasTexture(c); };
let seam, spot; export const seamMat = () => seam ||= new THREE.MeshBasicMaterial({ map: fadeTex(false), transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14 });
export function spots(scene, n, opacity = .6) { spot ||= fadeTex(true); const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spot, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14 }), n); o.frustumCulled = false; o.count = 0; scene.add(o); return o; }

// ---- light from the whole sky: brighter and warmer from where the sun stands, blue from the other side, soil colour from below ----
export function skyLight(probe, T, dir, k) {
  const sh = probe.sh.zero(), b = new Array(9), v = new THREE.Vector3(), top = new THREE.Color(T.hs), sun = new THREE.Color(T.sun), low = new THREE.Color(T.hg), c = new THREE.Color(), N = 400;
  for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; v.set(Math.cos(a) * r, y, Math.sin(a) * r); const s = Math.max(0, v.dot(dir)); if (y > 0) { c.copy(top).multiplyScalar(.72 + .28 * (1 - y)); const g = (s ** 3 * 1.1 + s ** 12 * 1.6) * (1 - T.night * .8); c.r += sun.r * g; c.g += sun.g * g; c.b += sun.b * g; } else c.copy(low).multiplyScalar(.8 + .35 * Math.max(0, dir.y)); THREE.SphericalHarmonics3.getBasisAt(v, b); for (let j = 0; j < 9; j++) { const w = b[j] * 12.566 / N; sh.coefficients[j].x += c.r * w; sh.coefficients[j].y += c.g * w; sh.coefficients[j].z += c.b * w; } }
  probe.intensity = k / Math.PI;
}

// ---- dust that hangs in the air and lights up against the sun ----
export function motes(scene, sky) {
  const N = 220, S = 15, p = new Float32Array(N * 3).map(() => Math.random() * S), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const u = { t: sky.t, sunD: sky.sunD, sunC: sky.sunC, night: sky.night, px: { value: 500 }, amt: { value: 1 } }, m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px,night,amt;uniform vec3 sunD;varying float a;void main(){float s=fract(position.x*7.13+position.z*3.7);vec3 w=position+vec3(t*.35+sin(t*.6+s*40.)*.35,sin(t*.4+s*60.)*.3-t*.05,t*.18+cos(t*.5+s*50.)*.35);vec3 q=mod(w-cameraPosition,${S}.)-${(S / 2).toFixed(1)};
      vec4 v=viewMatrix*vec4(cameraPosition+q,1.);float d=length(q);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.004+.008*s*s)*px/max(.4,-v.z),1.2,5.);float f=pow(max(0.,dot(normalize(q),sunD)),3.);a=amt*(.07+.75*f)*(1.-night)*smoothstep(.7,1.8,d)*smoothstep(${(S / 2).toFixed(1)},4.,d)*(.4+.6*s);}`,
    fragmentShader: `uniform vec3 sunC;varying float a;void main(){float k=a*smoothstep(.5,.1,length(gl_PointCoord-.5));if(k<.01)discard;gl_FragColor=vec4(mix(vec3(1.),sunC,.6)*1.1,k);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; scene.add(m); return { m, u };
}
