// Real photographs (CC0, polyhaven.com) laid over the painted surfaces, so walls, tarmac and soil show true grain up close.
import * as THREE from 'three'; import { SHOPS } from './shops.js';
import { rng } from './geo.js';
import { picture } from './wear.js'; import { shiny, leafy, pooled, POOL, WATER } from './light.js';

const NAMES = ['asphalt', 'asphalt_n', 'bark', 'brick', 'brick_n', 'cloth_n', 'concrete', 'dirt', 'dirt_n', 'grass', 'grass_n', 'gravel', 'gravel_n', 'leaf', 'leaf_a', 'leather_n', 'paving', 'paving_n', 'pine', 'pine_a', 'plaster', 'plaster_n', 'rock', 'rock_n', 'shutter', 'sky'];
export const img = {}, tex = {}, gain = {};
const lin = v => (v /= 255) < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;

// 0.55 divided by each photo's average colour, half evened out, so a photo changes the grain and not the shade. Measured once: measure again when a photo changes.
for (const [k, v] of Object.entries({ asphalt: [10.197096178598768, 10.326902891352164, 11.05964062888781], bark: [8.974996922983543, 11.354013781891222, 15.83858601025083], brick: [8.355176521915302, 10.890240777355164, 12.384123559393064], concrete: [4.069196416686199, 4.298501936411634, 5.415037291329638], dirt: [3.9391990281493117, 4.60782253495216, 5.902298575669856], grass: [16.262522462339142, 21.288868226359682, 63.97759477137147], gravel: [2.577563920776115, 2.661218472899338, 2.9021725971809693], paving: [5.509761769647371, 6.63623140457976, 9.079911674165839], plaster: [2.4376161479258522, 2.5788538654867965, 2.818092006054054], rock: [6.6552951312562945, 10.40674566115894, 22.11108024588156], shutter: [4.68807308790803, 4.519539355785346, 4.400094139023402], sky: [3.6748750887536916, 3.3036499608050445, 2.7163086616192427] })) gain[k] = new THREE.Vector3(...v);

// Lets the browser breathe. Timers are slowed down to one a second in a page nobody looks at, messages are not.
const door = new MessageChannel(), waiting = []; door.port1.onmessage = () => waiting.shift()?.(); export const breath = (ms = 0) => new Promise(r => { if (!document.hidden) return setTimeout(r, ms); waiting.push(r); door.port2.postMessage(0); });
// The slow pictures are put together as soon as their photos are here, while the rest is still on its way. No image.decode(): it stands still while the page is out of sight.
const JOBS = [[['asphalt', 'asphalt_n'], () => pack('p_asphalt', 'asphalt', 'asphalt', 'asphalt_n')], [['dirt', 'dirt_n'], () => pack('p_dirt', 'dirt', 'dirt', 'dirt_n')], [['paving', 'paving_n'], () => pack('p_paving', 'paving', 'paving', 'paving_n')], [['rock', 'rock_n'], () => pack('p_rock', 'rock', 'rock', 'rock_n')], [['grass', 'dirt', 'grass_n'], () => pack('p_soil', 'grass', 'dirt', 'grass_n')], [['leaf', 'leaf_a', 'pine', 'pine_a', 'bark'], () => leafAtlas(rng)]];
export async function loadPhotos(step = () => {}) {
  let n = 0, work = Promise.resolve(); const todo = [...JOBS];
  await Promise.all(NAMES.map(async k => {
    const i = window.early?.img[k] || new Image(); if (!i.src) i.src = `img/${k}.jpg`; if (!i.complete) await new Promise(r => { i.onload = i.onerror = r; }); if (!i.naturalWidth) throw new Error(`img/${k}.jpg`); img[k] = i; step(++n / NAMES.length);
    if (!/leaf|pine/.test(k)) { const t = tex[k] = new THREE.Texture(i); t.wrapS = THREE.RepeatWrapping; t.wrapT = k === 'sky' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = k === 'sky' ? 1 : 2; if (!k.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }
    for (let j = todo.length; j--;) if (todo[j][0].every(q => img[q])) { const [[, f]] = todo.splice(j, 1); work = work.then(() => breath()).then(f); }
  })); await work;
}

// Several photos in one picture, so the graphics chip looks up one instead of three: two brightness channels plus the surface tilt. Brightness is kept as a square root, 1 = average.
function pack(key, one, two, nrm) {
  if (tex[key]) return tex[key]; const S = img[one].width, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), read = k => { g.drawImage(img[k], 0, 0, S, S); return g.getImageData(0, 0, S, S).data; };
  const A = read(one), B = two === one ? A : read(two), N = read(nrm), T = new Float32Array(256).map((_, i) => lin(i)), o = new Uint8Array(S * S * 4), q = v => Math.min(255, Math.sqrt(v / 4) * 255 + .5), lum = (d, i, k) => T[d[i]] * gain[k].x * .3 + T[d[i + 1]] * gain[k].y * .5 + T[d[i + 2]] * gain[k].z * .2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, j = ((S - 1 - y) * S + x) * 4; if (one === two) { o[j] = q(T[A[i]] * gain[one].x); o[j + 1] = q(T[A[i + 1]] * gain[one].y); } else { o[j] = q(lum(A, i, one)); o[j + 1] = q(lum(B, i, two)); } o[j + 2] = N[i]; o[j + 3] = N[i + 1]; }
  const t = tex[key] = new THREE.DataTexture(o, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t;
}

const HEAD = `varying vec3 vP;varying vec3 vO;varying vec3 vW;`;
function hook(mat, tag, uniforms, frag, head = '') {
  const was = mat.onBeforeCompile, lit = head.includes('lamp'); mat.onBeforeCompile = (s, r) => {
    was?.call(mat, s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vO=normal;vW=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + head).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + frag).replace('#include <opaque_fragment>', (head.includes('glassy') ? 'outgoingLight+=glassy;' : '') + '\n#include <opaque_fragment>'); if (lit) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', mat.userData.goods ? 'totalEmissiveRadiance*=lamp.rgb*mix(vec3(1.),diffuseColor.rgb*1.1,step(.3,lamp.a));' : 'totalEmissiveRadiance*=lamp.rgb;'); // already looked up above
    if (frag.includes('spk=')) shiny(s); if (head.includes('pud')) pooled(s);
  }; mat.customProgramCacheKey = () => tag; return mat;
}
const U = v => ({ value: v }), N3 = 'vec3 vdir(vec3 w){return (viewMatrix*vec4(w,0.)).xyz;}';

// Flat ground: roads, footpaths, soil. Two scales are mixed, so the picture never visibly repeats.
export function flat(mat, name, { size = 4, amt = 1, bump = .7, second = 2.7, soft = 1, edge = 0 } = {}) { // edge: the picture runs from kerb to kerb, so dust can gather along both sides. Dust and stains lie in the city only (x > -9000).
  const city = name !== 'dirt';
  return hook(mat, `flat-${name}-${size}-${amt}-${bump}-${second}-${soft}`, { pT: U(pack('p_' + name, name, name, name + '_n')), ...(city && { wT: U(picture()), pE: U(edge) }) }, `{
    vec2 a=vP.xz/${size.toFixed(3)},b=vec2(a.y,-a.x)/${second.toFixed(3)}+.37;vec4 k=texture2D(pT,a);vec2 e=texture2D(pT,b).rg;e=(k.rg*k.rg*.62+e*e*.38)*4.;vec3 d=pow(vec3(e,max(0.,2.*e.y-e.x)),vec3(${soft.toFixed(2)}));${name === 'dirt' ? 'd=mix(vec3(dot(d,vec3(.3,.5,.2))),d,.35)*vec3(.86,.9,.95);' : ''}
    diffuseColor.rgb*=mix(vec3(1.),d,${amt.toFixed(2)});${bump ? `vec2 q=(k.ba*2.-1.)*${bump.toFixed(2)};normal=normalize(normal+vdir(vec3(q.x,0.,q.y)));` : ''}gN=normalize(mix(nonPerturbedNormal,normal,.3));rgh=clamp(${name === 'dirt' ? '.95' : name === 'asphalt' ? '.74-.16*k.r+.12*e.g*.5' : '.66-.2*k.r+.1*e.g*.5'},.4,1.);spk=${name === 'dirt' ? '.35' : '.9'};${city ? `
    vec3 P=vW+cameraPosition;float ct=smoothstep(-9100.,-8900.,P.x);if(ct>0.){vec4 f=texture2D(wT,P.xz/6.3),g=texture2D(wT,P.zx/31.+.3);float eg=mix(.45,abs(vMapUv.x-.5)*2.,pE);
      ${name === 'asphalt' ? 'float st=smoothstep(.72,.86,f.r*.7+g.g*.5)*(1.-eg*.6);diffuseColor.rgb*=1.-st*.42*ct;rgh-=st*.24*ct;' : 'float st=smoothstep(.45,.85,g.r*.6+f.r*.4);diffuseColor.rgb*=1.-st*.52*ct;float pn=smoothstep(.55,.8,texture2D(wT,P.xz/2.7+.6).a)*step(.62,g.r);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.045,.03),pn*.5*ct);'}
      vec4 lo=texture2D(wT,P.xz/19.+.17);float hh=lo.r*.72+f.r*.28-abs(eg-.72)*.1,lv=smoothstep(.9955,.9985,vO.y)*ct,damp=smoothstep(.6,.71,hh)*lv;pud=smoothstep(.703,.718,hh)*lv;
      float du=clamp(smoothstep(.44,1.,g.r*.55+f.r*.25+eg*eg*.4)*(.5+.6*f.r),0.,.74)*ct*(1.-damp);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.265,.21,.148)*(.62+.3*dot(d,vec3(.33))+.25*f.g),du);normal=normalize(mix(normal,vdir(vec3(0.,1.,0.)),max(du*.6,pud)));spk*=1.-du*.8;
      diffuseColor.rgb*=1.-damp*.42;rgh=mix(rgh,.34,damp*.8);if(pud>0.){diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45+vec3(.02,.016,.01),pud);rgh=mix(rgh,.12,pud);rip=(k.ba-.5)*.035;gN=normalize(mix(gN,vdir(vec3(0.,1.,0.)),pud));${WATER}}}` : ''}}`, `uniform sampler2D pT;${city ? 'uniform sampler2D wT;uniform float pE;' + POOL : ''}${N3}`);
}
// Wet tarmac and shallow streams: the picture's own transparency says where the water is
export const wetted = (mat, tag, k, rough) => hook(mat, 'wet-' + tag, { pC: U(pack('p_rock', 'rock', 'rock', 'rock_n')), tm: wind }, `{
    vec3 P=vW+cameraPosition;float t=mod(tm,600.)*${rough.toFixed(2)};vec4 a=texture2D(pC,P.xz/3.7+vec2(t*.05,t*.03)),b=texture2D(pC,P.zx/2.3-vec2(t*.04,-t*.05));pud=${k.toFixed(2)}*smoothstep(.12,.55,diffuseColor.a);rip=(a.ba+b.ba-1.)*${(rough * .05 + .008).toFixed(3)};gN=normalize(vdir(vec3(rip.x*4.,1.,rip.y*4.)));rgh=.16+${(rough * .1).toFixed(2)};spk=pud;${WATER}}`, `uniform sampler2D pC;uniform float tm;${POOL}${N3}`);
// Soil, grass and rock mixed by the colour the land has there and by how steep it is
export function soil(mat, cliffs) { // cliffs: high rock faces in view, which need a much larger print far away or its repeat shows as stripes
  return hook(mat, cliffs ? 'soil-cliffs' : 'soil', { pA: U(pack('p_soil', 'grass', 'dirt', 'grass_n')), pC: U(pack('p_rock', 'rock', 'rock', 'rock_n')) }, `{
    vec3 P=vW+cameraPosition;vec2 a=vP.xz/4.,b=vec2(a.y,-a.x)/3.1+.37;vec4 k=texture2D(pA,a);vec2 e=texture2D(pA,b).rg,m=(k.rg*k.rg*vec2(.6,.55)+e*e*vec2(.4,.45))*4.;float pt=texture2D(pA,P.zx/19.).r,gr=smoothstep(-.02,.07,vColor.g-vColor.r+(e.g*e.g*4.-1.)*.018)*mix(.3,1.,smoothstep(.4,.53,pt)),leafy=smoothstep(.0,.06,vColor.g-vColor.b*1.5),st=smoothstep(.66,.84,vO.y+(e.r-.5)*.22);
    vec4 C=${cliffs ? 'mix(texture2D(pC,vec2(P.x+P.z,P.y*1.15)/13.),texture2D(pC,vec2(P.x*.8-P.z*.9+P.y*.35,P.y*1.2)/97.),smoothstep(30.,190.,length(vW))*.9)' : 'texture2D(pC,vec2(P.x+P.z,P.y*1.15)/13.)'};float big=texture2D(pA,vP.xz/64.).r,wide=texture2D(pC,P.zx/410.).r,rl=dot(C.rg*C.rg*4.,vec2(.45,.55)),arid=smoothstep(.055,.085,vColor.r-vColor.g);
    vec3 rock=mix(vec3(.235,.23,.22)*mix(vec3(1.),vec3(1.1,1.,.86),C.r-C.g+.5),vColor*.95,arid)*(.25+.8*rl)/max(vColor,vec3(.02));
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.66,.72,.62),vec3(1.22,1.08,.9),smoothstep(.36,.62,wide)),leafy*st);
    diffuseColor.rgb*=mix(rock,mix(sqrt(m.y)*.72*mix(vec3(1.),vec3(1.16,.98,1.02),leafy),m.x*vec3(.78,.84,.62),gr),st)*mix(.7,1.2,clamp(big*big*2.,0.,1.));
    vec2 q=(k.ba*2.-1.)*.8,w=(C.ba*2.-1.)*1.1;normal=normalize(normal+vdir(mix(vec3(w.x*.7,w.y,w.x*.7),vec3(q.x,0.,q.y),st)));}`, `uniform sampler2D pA,pC;${N3}`);
}
// A fast glacier river: milky water, broken by moving foam
export function river(mat) {
  return hook(mat, 'river', { pC: U(pack('p_rock', 'rock', 'rock', 'rock_n')), tm: wind }, `{
    vec3 P=vW+cameraPosition;float t=mod(tm,600.);vec4 a=texture2D(pC,P.xz/7.3+vec2(t*.11,t*.06)),b=texture2D(pC,P.zx/4.1-vec2(t*.09,-t*.13)),c=texture2D(pC,P.xz/31.+t*.012);
    float f=smoothstep(.33,.56,a.r*b.r+(c.r-.5)*.35);diffuseColor.rgb*=.62+.55*c.r+.2*a.g;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.84,.84),f*.75);
    vec2 q=(a.ba+b.ba-1.)*.75;normal=normalize(normal+vdir(vec3(q.x,0.,q.y)));vec3 n=normalize(vec3(q.x*.5,1.,q.y*.5));glassy=fogColor*(.05+.5*pow(1.-max(0.,dot(-normalize(vW),n)),4.))*(1.-f);}`, `uniform sampler2D pC;uniform float tm;${N3}vec3 glassy=vec3(0.);`);
}
// Land far away: bare rock where it is steep, dark woods in irregular patches, dry grass between them
export const distant = mat => hook(mat, 'distant', { pA: U(tex.grass), gA: U(gain.grass), pC: U(pack('p_rock', 'rock', 'rock', 'rock_n')) }, `{
    vec2 a=vP.xz/256.;vec3 s1=texture2D(pA,a).rgb*gA,s2=texture2D(pA,a.yx/5.3+.2).rgb*gA;vec4 C=texture2D(pC,vec2(vP.x+vP.z,vP.y*1.6)/150.),D=texture2D(pC,vP.zx/610.);
    float rl=dot(C.rg*C.rg*4.,vec2(.45,.55)),nz=D.r*D.r*4.,arid=smoothstep(.055,.085,vColor.r-vColor.g),st=smoothstep(.76,.9,vO.y+(nz-1.)*.07);
    vec3 gs=s1*.5+s2*.5;diffuseColor.rgb*=mix(vec3(1.),mix(gs,vec3(dot(gs,vec3(.3,.5,.2))),arid),.8);
    float wood=smoothstep(.86,1.12,s2.g*.6+nz*.5+(1.-vO.y)*.9)*(1.-arid)*smoothstep(.02,.09,1.-vO.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.088,.05)*(.55+.6*s1.g),wood*.88);
    diffuseColor.rgb=mix(mix(vec3(.215,.21,.2),vColor*.9,arid)*(.3+.75*rl),diffuseColor.rgb,max(st,wood*.75));
    vec2 w=(C.ba*2.-1.)*(1.-st)*.9+(D.ba*2.-1.)*.35;float sn=smoothstep(.5,.72,vColor.b)*smoothstep(.36,.6,vO.y+(nz-1.)*.16);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96)*(.86+.14*rl),sn);normal=normalize(normal+(viewMatrix*vec4(w.x*.7,w.y*.6,w.x*.7+w.y*.4,0.)).xyz);}`, 'uniform sampler2D pA,pC;uniform vec3 gA;');

// Air: far things turn alpine blue before they fade into the horizon, and thin mist lies in the valley bottoms. The fog
// density carries two numbers, because every material already receives it: whole part = height of the mist in metres
// (0 = none), fraction = density of the air times 1000.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogW=mvPosition.xyz*mat3(viewMatrix);\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;varying vec3 vFogW;uniform float fogDensity;
float mistAt(float y,float top){return exp(-clamp((y-top)/16.,-1.,12.));}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{float fd=length(vFogW),top=floor(fogDensity),dn=(fogDensity-top)*.001,air=1.-exp(-dn*dn*fd*fd-dn*.35*fd);
vec3 blue=fogColor*vec3(.66,.82,1.02),hz=mix(blue,fogColor,smoothstep(.45,.98,air));
#if (defined(LAMBERT)||defined(STANDARD))&&NUM_DIR_LIGHTS>0
if(air>.035){float sg=max(0.,dot(-vViewPosition,directionalLights[0].direction)/fd);sg*=sg*sg;sg*=sg;hz+=min(directionalLights[0].color*.11,vec3(.4))*fogColor*sg*1.7;air=min(1.,air*(1.+.9*sg));}
#endif
gl_FragColor.rgb=mix(gl_FragColor.rgb,hz,air);
if(top>0.&&fd>25.){float m=mistAt(cameraPosition.y+vFogW.y*.6,top);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*1.02,min(.72,1.-exp(-m*max(0.,fd-25.)*.0011)));}}
#endif`;
// Joints in rock: slabs of all shapes parted by cracks. Red = how open the crack is, green = the tone of the slab. Fits together at the edges.
let joints; function cracks() {
  if (joints) return joints; const S = 512, o = new Uint8Array(S * S * 2), r = rng(77), nets = [[5, 6, .05, 1], [11, 15, .055, .6]].map(([nx, ny, wd, k]) => ({ nx, ny, wd, k, p: Array.from({ length: nx * ny }, () => [.5 + (r() - .5) * .95, .5 + (r() - .5) * .95, r(), (r() - .5) * .9]) }));
  const wave = Array.from({ length: 10 }, (_, i) => [Math.round((r() - .5) * (4 + i * 2)), Math.round((r() - .5) * (4 + i * 2)), r() * 6.283, .011 / (1 + i * .35)]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let u = x / S, v = y / S, du = 0, dv = 0, crack = 0, tone = 0; for (const [a, b, c, k] of wave) { const q = 6.28318 * (a * u + b * v) + c; du += Math.sin(q) * k; dv += Math.cos(q * 1 + 1) * k; } u += du; v += dv;
    for (const { nx, ny, wd, k, p } of nets) { const X = u * nx, Y = v * ny, i0 = Math.floor(X), j0 = Math.floor(Y); let d1 = 9, d2 = 9, A = 0, B = 0; for (let i = i0 - 1; i < i0 + 2; i++) for (let j = j0 - 1; j < j0 + 2; j++) { const c = p[((j % ny + ny) % ny) * nx + (i % nx + nx) % nx], a = X - i - c[0], b = Y - j - c[1], d = Math.max(Math.abs(a + b * c[3]), Math.abs(b - a * c[3] * .5)) + .25 * Math.hypot(a, b); if (d < d1) { d2 = d1; B = A; d1 = d; A = c[2]; } else if (d < d2) { d2 = d; B = c[2]; } }
      const h = (A * 13.7 + B * 13.7) % 1, w = wd * (.25 + h * 1.5); if (h > .22) crack = Math.max(crack, k * (1 - Math.min(1, (d2 - d1) / w)) * (.5 + h * .5)); tone += A * (k > .8 ? .65 : .35); }
    const i = (y * S + x) * 2; o[i] = crack * 255; o[i + 1] = tone * 255; }
  joints = new THREE.DataTexture(o, S, S, THREE.RGFormat); joints.wrapS = joints.wrapT = THREE.RepeatWrapping; joints.generateMipmaps = true; joints.minFilter = THREE.LinearMipmapLinearFilter; joints.magFilter = THREE.LinearFilter; joints.anisotropy = 4; joints.needsUpdate = true; return joints;
}
// Bare rock: the photo is laid on from the side a face looks to, so walls show their beds and ledges show dust
export function stone(mat, size = 5.6) {
  return hook(mat, 'stone', { pC: U(pack('p_rock', 'rock', 'rock', 'rock_n')), pJ: U(cracks()) }, `{
    vec3 P=(vW+cameraPosition)/${size.toFixed(2)},X=dFdx(P),Y=dFdy(P),n=normalize(vO),w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;vec4 k=vec4(0.);vec3 tl=vec3(0.);vec2 J=vec2(0.,.5*w.y);
    if(w.x>.05){J+=textureGrad(pJ,P.zy*.52,X.zy*.52,Y.zy*.52).rg*w.x;vec4 q=textureGrad(pC,P.zy,X.zy,Y.zy);k+=q*w.x;tl+=vec3(0.,q.a*2.-1.,q.b*2.-1.)*w.x;}
    if(w.z>.05){J+=textureGrad(pJ,P.xy*.52+.37,X.xy*.52,Y.xy*.52).rg*w.z;vec4 q=textureGrad(pC,P.xy+.37,X.xy,Y.xy);k+=q*w.z;tl+=vec3(q.b*2.-1.,q.a*2.-1.,0.)*w.z;}
    if(w.y>.05){vec4 q=textureGrad(pC,P.xz*1.3+.6,X.xz*1.3,Y.xz*1.3);k+=q*w.y;tl+=vec3(q.b*2.-1.,0.,q.a*2.-1.)*w.y;}
    vec2 m=k.rg*k.rg*4.;float l=dot(m,vec2(.45,.55)),up=smoothstep(.55,.9,n.y);vec3 d=mix(vec3(l),vec3(m.x,m.y,max(0.,2.*m.y-m.x)),.75);diffuseColor.rgb*=mix(d*(.55+.5*l),vec3(.7+.4*l)*vec3(1.02,1.02,.98),up*.5)*(1.-.78*J.r)*mix(vec3(.74,.76,.8),vec3(1.24,1.2,1.12),J.g);normal=normalize(normal+vdir(tl)*1.15);}`, `uniform sampler2D pC,pJ;${N3}`);
}
// Ripples: forty small waves in all directions that fit the picture exactly. Red and green = tilt, blue = height, alpha = patches of foam.
let waves; function ripples() {
  if (waves) return waves; const S = 256, o = new Uint8Array(S * S * 4), r = rng(19), W = Array.from({ length: 34 }, () => { const m = 1.5 + r() ** 1.6 * 15, a = r() * 6.283; return [Math.round(Math.cos(a) * m), Math.round(Math.sin(a) * m), r() * 6.283, 1 / (1 + m * .55)]; }).filter(w => w[0] || w[1]), F = Array.from({ length: 30 }, () => [Math.round((r() - .5) * 22), Math.round((r() - .5) * 12), r() * 6.283, .5 + r()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let dx = 0, dy = 0, h = 0, f = 0; for (const [a, b, p, k] of W) { const q = (a * x + b * y) / S * 6.28319 + p, c = Math.cos(q) * k; dx += a * c; dy += b * c; h += Math.sin(q) * k; } for (const [a, b, p, k] of F) f += Math.sin((a * x + b * y) / S * 6.28319 + p) * k; const i = (y * S + x) * 4; o[i] = clamp8(dx * 7 + 128); o[i + 1] = clamp8(dy * 7 + 128); o[i + 2] = clamp8(h * 34 + 128); o[i + 3] = clamp8(f * 13 + 128); }
  const t = waves = new THREE.DataTexture(o, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const clamp8 = v => v < 0 ? 0 : v > 255 ? 255 : v;
// Running water. uv = across (-1 to 1) and along in metres; colour = direction it runs in, then depth: 0 a ford, 1 a river.
// Clear over the stones at the edge, dark green-blue in the middle, sky at flat angles, glints of sun, and foam where it breaks.
export function stream(mat) {
  hook(mat, 'stream', { nT: U(ripples()), pC: U(pack('p_rock', 'rock', 'rock', 'rock_n')), tm: wind }, `{
    float t=mod(tm,900.),dp=vC.z,W=mix(5.2,13.5,dp);vec2 dr=normalize(vC.xy*2.-1.),u=vec2(vQ.x*W,vQ.y);float mid=1.-vQ.x*vQ.x,sp=(.35+.65*mid)*mix(.7,1.5,dp);
    vec4 a=texture2D(nT,vec2(u.x,u.y*.62-t*sp)/vec2(4.6,6.2)),b=texture2D(nT,vec2(u.x*.8+u.y*.25,u.y*.7-t*sp*1.35)/2.3+.4),c=texture2D(nT,vec2(u.x+sin(u.y*.05)*2.,u.y*.35-t*sp*.55)/19.);float far=length(vW),cam=clamp(1.-far/mix(60.,260.,dp),.12,1.);
    vec2 s=((a.rg-.5)*.9+(b.rg-.5)*.7+(c.rg-.5)*.8)*cam*mix(.42,.62,dp);vec3 n=normalize(vec3(dr.y*s.x+dr.x*s.y,1.,-dr.x*s.x+dr.y*s.y)),v=normalize(-vW);
    float bank=1.-abs(vQ.x)+(c.b-.5)*mix(.55,.2,dp)-mix(.12,0.,dp)+(a.b-.5)*.08,deep=smoothstep(.05,mix(.75,.5,dp),bank)*mix(.8,1.,dp),nv=max(.03,dot(v,n)),F=.02+.98*pow(1.-nv,5.);
    vec4 bed=texture2D(pC,(vW.xz+cameraPosition.xz)/4.3+s*.25);vec3 stones=vec3(.17,.145,.1)*(.25+bed.g*bed.g*2.6),body=mix(vec3(.05,.13,.115),vec3(.012,.062,.07),smoothstep(.45,1.,deep))*(.85+.5*c.b);
    float foam=smoothstep(.6,.86,c.a*.62+a.a*.45+(b.b-.5)*.35)*mix(.12,.8,dp)*(.35+.65*mid)+smoothstep(.12,.02,bank)*smoothstep(.4,.62,a.a)*.6*dp;foam=clamp(foam,0.,1.)*(.55+.45*b.a);
    diffuseColor.rgb=mix(mix(stones,body,deep*.93),vec3(.8,.85,.84),foam);normal=vdir(n);
    float lum=dot(fogColor,vec3(.33));vec3 r=reflect(-v,n),sky=mix(fogColor*vec3(.94,.97,1.),vec3(.2,.38,.68)*lum*1.35,smoothstep(.02,.62,r.y));sky=mix(mix(vec3(.05,.07,.035)*lum*1.6,sky,smoothstep(.12,.55,r.y+(c.b-.5)*.3)),sky,mix(0.,.72,dp));F*=1.-foam*.85;pfr=F;pud=(1.-dp)*.95;
    float gl=0.;vec3 sc=vec3(0.);
    #if NUM_DIR_LIGHTS>0
    {vec3 L=(vec4(directionalLights[0].direction,0.)*viewMatrix).xyz;float h=max(0.,dot(normalize(L+v),n));gl=(pow(h,420.)*7.+pow(h,60.)*.16)*(1.-foam)*mix(.22,1.,dp);sc=directionalLights[0].color;}
    #endif
    diffuseColor.rgb*=1.-F*.9;glassy=sky*F*(1.-pud*step(.5,rK))+sc*gl*.55;diffuseColor.a=clamp(smoothstep(0.,.1,bank)*(mix(.62,.7,dp)+.3*deep+F+foam),0.,1.);}`, `uniform sampler2D nT,pC;uniform float tm;varying vec2 vQ;varying vec3 vC;${POOL}${N3}vec3 glassy=vec3(0.);`);
  const was = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { was(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color;varying vec2 vQ;varying vec3 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;vC=color;'); }; return mat;
}
// Terraced fields: flooded, green, stubble or ploughed, divided by low grassy banks. Standing faces are earth and rough stone, grown over from above.
export function paddy(mat, step, dry) { // dry: barley, buckwheat and bare earth, no flooded rice
  return hook(mat, dry ? 'barley' : 'paddy', { pA: U(pack('p_soil', 'grass', 'dirt', 'grass_n')) }, `{
    vec3 P=vW+cameraPosition;float L=floor(P.y/${step.toFixed(2)}+.5),r=fract(sin(L*12.9898)*4375.5),an=r*3.14;vec4 k=texture2D(pA,vP.xz/3.);float e=texture2D(pA,vP.zx/21.).r;e*=e*4.;float gr=k.r*k.r*4.,di=k.g*k.g*4.;
    float u=dot(P.xz,vec2(cos(an),sin(an)))/(17.+r*15.)+r*7.+sin(P.x*.09+P.z*.07)*.05,id=floor(u),f=fract(u),h=fract(sin(id*78.233+L*37.719)*4375.5),w=fwidth(u),bank=1.-smoothstep(.022,.032+w,min(f,1.-f)),lev=smoothstep(.97,.995,vO.y)*(1.-bank);
    vec2 g=vP.xz*24.544;float ax=step(.5,r),rw=mix(g.x,g.y,ax),cr=mix(g.y,g.x,ax),fd=1.-smoothstep(.5,2.2,fwidth(rw)),row=.5+.5*sin(rw+k.b*1.5),hill=row*(.5+.5*sin(cr+k.a*2.));
    vec3 green=mix(vec3(.105,.15,.04),vec3(.2,.225,.075),clamp(e*.6,0.,1.))*(.45+.55*gr)*mix(1.,.5+row,fd),straw=vec3(.36,.29,.155)*(.5+.5*gr)*mix(1.,.65+.7*row,fd),mud=vec3(.17,.125,.085)*(.35+.65*di)*mix(1.,.7+.6*row,fd);
    float wet=${dry ? '0.' : 'step(h,.34)*lev'},shoot=smoothstep(.62,.8,hill*(.8+.2*gr))*fd;vec3 c=h<.34?${dry ? 'vec3(.3,.185,.125)*(.5+.5*gr)*mix(1.,.7+.6*row,fd)' : 'mix(vec3(.05,.045,.034),vec3(.12,.19,.045),mix(.2,shoot,fd))'}:h<.6?green:h<.87?straw:mud;
    diffuseColor.rgb=mix(vec3(.15,.165,.07)*(.4+.65*gr),c,lev);
    if(vO.y<.7){float hh=fract((P.y-.11)/${step.toFixed(2)}),al=vP.x*abs(vO.z)*1.15+vP.z*abs(vO.x)*1.15;vec4 s=texture2D(pA,vec2(al,P.y*1.3)/2.6);float n2=texture2D(pA,vec2(al,P.y)/17.).r,cy=P.y*4.3+s.a*1.1+n2*1.4+sin(al*1.7)*.16,rx=al*(1.7+.7*fract(floor(cy)*.618))+floor(cy)*.37+s.b*.9,sh=fract(sin(floor(rx)*37.7+floor(cy)*91.3)*4375.5),px=fwidth(cy),jt=mix(smoothstep(0.,.16,min(fract(cy),1.-fract(cy)))*smoothstep(0.,.1,min(fract(rx),1.-fract(rx))),.8,clamp(px*1.6,0.,1.));
      vec3 st=mix(vec3(.175,.155,.125),vec3(.33,.29,.225),mix(sh,.5,clamp(px*1.3,0.,1.)))*(.3+.75*jt)*(.4+.65*s.g*s.g*4.),earth=vec3(.24,.18,.115)*(.35+.65*s.g*s.g*4.),gs=mix(vec3(.13,.15,.055),vec3(.25,.225,.105),n2*n2*2.)*(.35+.7*s.r*s.r*4.);
      diffuseColor.rgb=mix(mix(st,earth,smoothstep(.6,.72,n2+s.b*.12)),gs,smoothstep(.42,.72,hh*.8+(s.r-.5)*.8+(n2-.5)*1.1))*mix(.5,1.12,smoothstep(0.,.55,hh));}
    float fr=.07+.36*pow(1.-abs(normalize(vW).y),2.5);glassy=fogColor*vec3(.86,.95,1.05)*fr*wet*(1.-shoot*.8);vec2 q=(k.ba*2.-1.)*(1.-wet)*.7;normal=normalize(normal+vdir(vec3(q.x,0.,q.y)));}`, `uniform sampler2D pA;${N3}vec3 glassy=vec3(0.);`);
}
// Painted walls. The night-light picture also says, in its alpha, what is glass (1), what is woodwork (about half) and what is bare wall (0).
export function wall(mat, name, su, sv, bump = 1, age = [0, 0, 0], room = null) { // room: pictures of shop rooms, seen through the holes in the front
  // age: [rain streaks and soot, ground floor splashed with dust, plaster fallen off]
  return hook(mat, `wall-${name}-${su}`, { ...(room && { rT2: U(room), rC: U(SHOPS.map(s => new THREE.Vector4(...(s ? [...new THREE.Color(s.c).toArray(), s.d] : [0, 0, 0, 1])))) }), pT: U(tex[name]), pN: U(tex[name + '_n']), pG: U(gain[name]), wT: U(picture()), pA: U(new THREE.Vector3(...age)) }, `{
    lamp=texture2D(emissiveMap,vMapUv);float m=lamp.a,w=1.-smoothstep(.1,.4,m),gl=smoothstep(.8,.95,m);vec2 a=vMapUv*vec2(${su.toFixed(2)},${sv.toFixed(2)});vec3 d=texture2D(pT,a).rgb*pG;
    float dirt=texture2D(pT,a*.13+.3).g*pG.g;diffuseColor.rgb*=mix(vec3(1.),d*mix(1.,dirt,.6),w);
    if(pA.x>0.){vec4 s=texture2D(wT,a*vec2(.34,.021)+.2),o=texture2D(wT,a*.27+.1);float pl=smoothstep(.79,.82,o.r+(o.g-.45)*.16)*w*pA.z,k=smoothstep(.5,.92,s.r*.75+o.r*.3);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.33,.3,.26),vec3(.27,.125,.075),step(.86,o.r))*(.5+.55*d.g),pl);diffuseColor.rgb*=1.-pA.x*mix(.25,1.,w)*(.5*k+.16*smoothstep(.4,.8,o.r));
      float lo=pA.y*(1.-smoothstep(.0,.3,vMapUv.y+(o.r-.5)*.16));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.2,.145)*(.6+.5*d.g),lo*.72);}
    float mt=smoothstep(.3,.45,m)*(1.-smoothstep(.62,.75,m));gN=normal;rgh=mix(mix(.86,.5,mt),.16,gl);spk=mix(mix(.3,.8,mt),1.,gl);diffuseColor.rgb*=1.-pA.y*(.5*(1.-smoothstep(0.,.16,vMapUv.y))+.38*smoothstep(.86,1.,vMapUv.y));
    vec3 up=vdir(vec3(0.,1.,0.)),T=normalize(cross(up,normal));vec2 q=(texture2D(pN,a).xy*2.-1.)*w*${bump.toFixed(2)};normal=normalize(normal+T*q.x+up*q.y);
    vec3 r=reflect(normalize(vW),normalize(vO));float f=.06+.6*pow(1.-abs(dot(normalize(vW),normalize(vO))),3.);diffuseColor.rgb*=1.-gl*.45;float hz=r.y+sin(r.x*7.+vMapUv.x*5.)*.07+sin(r.z*11.+vMapUv.y*7.)*.05;glassy=gl*f*mix(vec3(.035,.034,.03),fogColor,smoothstep(.05,.3,hz));}` + (room ? ROOM : ''), `${room ? 'uniform sampler2D rT2;uniform vec4 rC[8];' : ''}uniform sampler2D pT,pN,wT;uniform vec3 pG,pA;${N3}vec3 glassy=vec3(0.);vec4 lamp=vec4(0.);`);
}
// An open shop: the line of sight goes on into a box and meets its back wall, a side, the floor or the ceiling
const ROOM = `{float hole=1.-diffuseColor.a;if(hole>.02){float cu=vMapUv.x*8.,id=floor(cu);vec4 rc=rC[int(mod(id+.5,8.))];
  vec3 N=normalize(vO),T=cross(vec3(0.,1.,0.),N),r=normalize(vW),D=vec3(dot(r,T),r.y,max(.02,-dot(r,N)));const vec2 S=vec2(2.5,2.5);vec2 p=(vec2(cu-id,vMapUv.y)-vec2(.086,.0234))/vec2(.828,.82)*S;
  vec3 k=vec3((D.x>0.?S.x-p.x:-p.x)/D.x,(D.y>0.?S.y-p.y:-p.y)/D.y,rc.w/D.z);float t=min(k.x,min(k.y,k.z));vec3 h=vec3(p,0.)+D*t;vec3 c;vec3 n;vec2 u=h.xy/S;
  if(t==k.y){n=vec3(0.,-sign(D.y),0.);vec2 g=abs(fract(h.xz*2.5)-.5);c=D.y>0.?vec3(.5,.47,.4):vec3(.2,.17,.14)*(.8+.3*step(g.x,.47)*step(g.y,.47));u=vec2(-1.);}else{n=t==k.z?vec3(0.,0.,-1.):vec3(-sign(D.x),0.,0.);if(t==k.x)u.x=D.x>0.?1.-(1.-h.z/rc.w)*.8:(1.-h.z/rc.w)*.8;
    c=textureGrad(rT2,vec2((mod(id,8.)+clamp(u.x,.004,.996))/8.,clamp(u.y,.004,.996)),dFdx(vMapUv)*1.2,dFdy(vMapUv)*1.2).rgb;}
  vec3 lp=vec3(S.x*.5,S.y-.22,rc.w*.42)-h;float d2=dot(lp,lp);float l=(.3+.7*max(0.,dot(n,lp)/sqrt(d2)))/(.55+d2*.5);vec2 e=min(h.xy,S-h.xy);float ao=(.45+.55*smoothstep(0.,.35,min(e.y,rc.w-h.z+.12)))*(.6+.4*smoothstep(0.,.3,e.x+(t==k.x?1.:0.)));
  float tube=D.y>0.&&t==k.y?step(abs(h.x-S.x*.5),.55)*smoothstep(.05,.03,abs(h.z-rc.w*.42)):0.,nt=emissive.r;
  vec3 room=c*ao*(rc.rgb*l*(.32+nt*2.1)+(1.-min(1.,nt))*fogColor*.5*exp(-h.z*.75))+rc.rgb*tube*(.7+nt*2.2);
  glassy=mix(glassy,room,hole);diffuseColor.rgb*=1.-hole;lamp.rgb*=1.-hole;spk*=1.-hole;}}`;
// Everything built from plain coloured shapes: concrete, stone and plaster grain, chosen by the side it faces
export function solid(mat, name = 'concrete', size = 2) {
  return hook(mat, `solid-${name}-${size}`, { pT: U(tex[name]), pB: U(tex.brick), pG: U(gain[name]), bG: U(gain.brick) }, `{
    vec3 n=abs(vO);vec2 a=(n.y>.6?vP.xz:n.x>n.z?vP.zy:vP.xy)/${size.toFixed(2)};vec3 d=texture2D(pT,a).rgb*pG,b=texture2D(pB,a*1.45).rgb*bG;float big=texture2D(pT,a*.17).g*pG.g;
    float red=n.y<.5?smoothstep(2.4,3.2,vColor.r/max(vColor.g,.01))*(1.-smoothstep(.36,.42,vColor.r)):0.;diffuseColor.rgb*=mix(mix(vec3(1.),d,.9)*big,b,red);}`, 'uniform sampler2D pT,pB;uniform vec3 pG,bG;');
}

// ---- leaves: one picture holding leafy branches, pine boughs, bark and whole trees for the distance ----
export const ATLAS = Object.fromEntries(Object.entries({ leaf: [0, 0, 512, 512], pine: [512, 0, 512, 512], rhodo: [1024, 0, 512, 512], cedar: [0, 512, 512, 256], bush: [256, 768, 256, 256], treeL: [512, 512, 256, 512], treeP: [768, 512, 256, 512], treeD: [1024, 512, 256, 512], treeR: [1280, 512, 256, 512],
  trunk: [1540, 4, 504, 248], fern: [1541, 262, 246, 250], grass: [1797, 262, 246, 250], shrub: [1541, 518, 246, 250], straw: [1797, 518, 246, 250] }).map(([k, [x, y, w, h]]) => [k, [x / 2048, 1 - (y + h) / 1024, (x + w) / 2048, 1 - y / 1024]]));
let leaves; export const leafAtlas = rng => leaves ||= drawLeaves(rng); // one for all maps
function drawLeaves(rng) {
  const S = 1024, W = 2048, c = document.createElement('canvas'); c.width = W; c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), r = rng(77);
  const cut = (k, x, y, w, h) => { const o = document.createElement('canvas'); o.width = w; o.height = h; const q = o.getContext('2d', { willReadFrequently: true }), s = img[k].width / (k === 'leaf' ? 1024 : 256); q.drawImage(img[k + '_a'], x * s, y * s, w * s, h * s, 0, 0, w, h); const a = q.getImageData(0, 0, w, h).data; q.drawImage(img[k], x * s, y * s, w * s, h * s, 0, 0, w, h); const d = q.getImageData(0, 0, w, h); for (let i = 0; i < a.length; i += 4) d.data[i + 3] = a[i] > 110 ? 255 : 0; q.putImageData(d, 0, 0); return o; };
  const L = [cut('leaf', 170, 20, 850, 460), cut('leaf', 0, 310, 440, 400), cut('leaf', 240, 580, 780, 420)], P = cut('pine', 20, 20, 220, 410);
  const spray = (list, x, y, len, ang, lum, bend = 1) => { const o = list[r() * list.length | 0]; g.save(); g.translate(x, y); g.rotate(ang); g.filter = `brightness(${lum})`; const k = len / o.width; g.drawImage(o, 0, -o.height * k / 2 * bend, len, o.height * k * bend); g.restore(); };
  const pineUp = document.createElement('canvas'); pineUp.width = 410; pineUp.height = 220; { const q = pineUp.getContext('2d'); q.translate(0, 220); q.rotate(-Math.PI / 2); q.drawImage(P, 0, 0); } // turned so the twig grows to the right
  const flipped = L.map((o, i) => { if (i < 2) return o; const q = document.createElement('canvas'); q.width = o.width; q.height = o.height; const x = q.getContext('2d'); x.scale(-1, 1); x.drawImage(o, -o.width, 0); return q; });
  // A leafy bough filling a square, dark inside and bright outside
  const clump = (x0, y0, w, list, n, len) => { g.save(); g.beginPath(); g.rect(x0, y0, w, w); g.clip(); for (let i = 0; i < n; i++) { const t = i / n, a = r() * 6.283, d = Math.sqrt(r()) * w * .3 * (.3 + t * .7); spray(list, x0 + w / 2 + Math.cos(a) * d * .7, y0 + w / 2 + Math.sin(a) * d * .7, len * w * (.7 + r() * .4), a + (r() - .5), .45 + t * .75, 1); } g.restore(); };
  clump(0, 0, 512, flipped, 46, .3); clump(256, 768, 256, flipped, 46, .4);
  const canvas = (w, h, f) => { const o = document.createElement('canvas'); o.width = w; o.height = h; f(o.getContext('2d')); return o; };
  // Blue pine: long soft needles in hanging tufts along open twigs. The branch starts at the top edge, its tip is at the bottom.
  const blue = canvas(512, 512, q => {
    q.lineCap = 'round'; const tuft = (x, y, a, L, k) => { for (let i = 0; i < 30; i++) { const b = a + (r() - .5) * 2.3, l = L * (.65 + r() * .45), ex = x + Math.cos(b) * l, ey = y + Math.sin(b) * l + l * .16, v = k * (.75 + r() * .5); q.strokeStyle = `rgb(${[92, 108, 82].map(c => Math.min(255, (c + (r() - .5) * 22) * v | 0)).join()})`; q.lineWidth = 2.1 + r() * 1.5; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(b) * l * .6, y + Math.sin(b) * l * .5, ex, ey); q.stroke(); } };
    const twigs = []; for (let i = 0; i < 9; i++) for (const e of [-1, 1]) { const y = 20 + i * 48 + r() * 18, L = (i < 1 ? 90 : 205 - i * 15) * (.75 + r() * .3), a = 1.571 - e * (1.12 - i * .06); twigs.push([256, y, a, L]); }
    q.strokeStyle = '#4c3e31'; q.lineWidth = 9; q.beginPath(); q.moveTo(256, 0); q.lineTo(258, 440); q.stroke();
    for (const [x, y, a, L] of twigs) { q.strokeStyle = '#51443a'; q.lineWidth = 4; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); q.stroke(); }
    for (const k of [.5, .8, 1.15]) for (const [x, y, a, L] of twigs) for (const t of [.35, .68, 1]) if (r() < .8) tuft(x + Math.cos(a) * L * t, y + Math.sin(a) * L * t, a, 58, k * (.75 + t * .3)); for (const k of [.7, 1.15]) tuft(258, 430, 1.571, 66, k);
  });
  // Deodar: flat fans of short, dense, silvery needles
  const fan = canvas(512, 256, q => { for (let i = 0; i < 74; i++) { const t = i / 74, a = .12 + r() * 2.9, d = Math.sqrt(r()) * .72, x = 256 + Math.cos(a) * d * 255, y = 6 + Math.sin(a) * d * 215, L = 78 + r() * 34; q.save(); q.translate(x, y); q.rotate(a + (r() - .5) * .5); q.filter = `brightness(${.5 + t * .62}) saturate(.62) hue-rotate(${18 + r() * 14}deg)`; q.drawImage(pineUp, 0, -L * .27, L, L * .54); q.restore(); } });
  // Pine bough put together from the photographed twig: a bare stem, side branches, and bunches of twigs at their ends with sky between them
  const scots = canvas(512, 512, q => {
    const brush = (x, y, a, L, k, n = 25) => { for (let i = 0; i < n; i++) { const e = (r() + r() - 1) * 1.25, l = L * (.62 + r() * .5) * (1 - Math.abs(e) * .18), t = r() * L * .55, X = x - Math.cos(a) * t, Y = y - Math.sin(a) * t, b = a + e, h = k * (.72 + r() * .56), c = i % 6 ? [47, 64, 38] : [84, 88, 48]; q.strokeStyle = `rgb(${c.map(v => Math.min(255, v * h | 0)).join()})`; q.lineWidth = 1.35 + r() * .8; q.beginPath(); q.moveTo(X, Y); q.quadraticCurveTo(X + Math.cos(b) * l * .5, Y + Math.sin(b) * l * .5, X + Math.cos(b + e * .22) * l, Y + Math.sin(b + e * .22) * l); q.stroke(); } };
    // side branches reach furthest a third of the way out, so the bough is spear-shaped, and carry separate tufts with sky between them
    const stem = y => 256 + Math.sin(y / 90) * 7, arms = []; [122, 170, 186, 170, 140, 104, 62].forEach((L, i) => { for (const e of [-1, 1]) { const y = 48 + i * 57 + e * 13 + r() * 14; arms.push([stem(y), y, 1.571 - e * (1.02 - i * .07 + (r() - .5) * .22), L * (.8 + r() * .32)]); } });
    q.strokeStyle = '#4a382b'; q.lineCap = 'round'; for (let i = 0; i < 12; i++) { q.lineWidth = 10 - i * .75; q.beginPath(); q.moveTo(stem(i * 36), i * 36); q.lineTo(stem(i * 36 + 36), i * 36 + 36); q.stroke(); }
    for (const [x, y, a, L] of arms) { q.strokeStyle = '#4c3b2f'; q.lineWidth = 4.2; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); q.stroke(); }
    for (const k of [.6, 1.12]) { for (const [x, y, a, L] of arms) for (const [t, s] of [[.27, .7], [.42, -.8], [.55, .8], [.74, -.65], [.84, .65], [1, 0]]) { const X = x + Math.cos(a) * L * t, Y = y + Math.sin(a) * L * t, b = a + s, m = s ? 16 + L * .07 : 2; q.strokeStyle = '#4c3b2f'; q.lineWidth = 2.2; q.beginPath(); q.moveTo(X, Y); q.lineTo(X + Math.cos(b) * m, Y + Math.sin(b) * m); q.stroke(); brush(X + Math.cos(b) * m, Y + Math.sin(b) * m, b, 30 + r() * 12, k * (.8 + r() * .35), 20); } for (const s of [-.6, 0, .6]) brush(stem(430) + Math.sin(s) * 16, 440, 1.571 - s, 42, k, 22); }
  });
  g.drawImage(scots, 512, 0); g.drawImage(fan, 0, 512);
  // Bark for trunks, lying on its side: 504 x 248 points are 2.2 m of trunk by its whole girth
  g.save(); g.translate(1536, 256); g.rotate(-Math.PI / 2); g.filter = 'brightness(1.02) contrast(1.35) saturate(.42)'; g.drawImage(img.bark, 0, 0, img.bark.width / 2, img.bark.height, 0, 0, 256, 512); g.restore();
  // Ferns: a crown of arching fronds. Grass: blades from one root, green or dry.
  const cell = (x, y, f) => { g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip(); g.translate(x, y); g.lineCap = 'round'; f(); g.restore(); }, rgb = (c, k) => `rgb(${c.map(v => Math.min(255, v * k | 0)).join()})`;
  cell(1536, 256, () => { for (let i = 0; i < 12; i++) { const a = -1.571 + (i % 2 ? 1 : -1) * (1.18 - i * .1) + (r() - .5) * .16, L = 98 + r() * 34 + i * 3, lum = .42 + i * .052, bend = Math.sign(a + 1.571) * .75 * Math.min(1, Math.abs(a + 1.571)); let x = 128, y = 250, t = a - bend * .45; const n = 24, st = L / n * 1.2;
    for (let j = 0; j < n; j++) { const u = j / n, w = 23 * Math.sin(Math.min(1, u * 1.5 + .22) * 1.571) * (1 - u) ** .7 + 2; if (j > 2) for (const e of [-1, 1]) { const b = t + e * (1.12 - u * .2), cx = x + Math.cos(b) * w * .5, cy = y + Math.sin(b) * w * .5; g.fillStyle = rgb([[112, 138, 52], [126, 146, 58], [98, 124, 46]][j % 3], lum * (e < 0 ? 1.12 : .86)); g.beginPath(); g.ellipse(cx, cy, w * .5, 1.5 + w * .035, b, 0, 7); g.fill(); } g.strokeStyle = rgb([104, 96, 48], lum); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); x += Math.cos(t) * st; y += Math.sin(t) * st; g.lineTo(x, y); g.stroke(); t += bend / n * 1.9; } } });
  for (const [x, y, tones, lean, hh] of [[1792, 256, [[106, 128, 48], [134, 142, 60], [88, 112, 42], [150, 142, 76]], .85, 1], [1792, 512, [[176, 146, 88], [198, 168, 108], [150, 120, 70], [134, 118, 66]], 1.1, .95]]) cell(x, y, () => { for (let i = 0; i < 120; i++) { const e = (r() + r() - 1) * lean, L = (118 + r() * 120) * hh * (1 - Math.abs(e) * .3), x0 = 128 + (r() - .5) * 46, x1 = x0 + e * L * .5, x2 = x0 + e * L * 1.05, c = tones[r() * 4 | 0], k = .5 + i / 120 * .7, w = 2.2 + r() * 2.4; const gr = g.createLinearGradient(0, 256, 0, 256 - L); gr.addColorStop(0, rgb(c, k * .42)); gr.addColorStop(.5, rgb(c, k)); gr.addColorStop(1, rgb(c, k * 1.2)); g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - w, 256); g.quadraticCurveTo(x1 - w * .7, 256 - L * .62, x2, 256 - L * (1 - Math.abs(e) * .22)); g.quadraticCurveTo(x1 + w * .7, 256 - L * .6, x0 + w, 256); g.fill(); } });
  // Shrub: leafy shoots rising from one root
  cell(1536, 512, () => { g.strokeStyle = '#55432f'; for (let i = 0; i < 13; i++) { const e = (i / 12 - .5) * 2; g.lineWidth = 3.4; g.beginPath(); g.moveTo(128, 256); g.quadraticCurveTo(128 + e * 40, 170, 128 + e * 96, 62 + e * e * 84); g.stroke(); } for (let i = 0; i < 100; i++) { const e = (r() + r() - 1) * 1.05, t = .28 + .72 * Math.sqrt(r()), X = 128 + e * 96 * t, Y = 256 - (196 - e * e * 88) * t; spray(flipped, X, Y, 44 + r() * 16, -1.571 + e * 1.1 + (r() - .5) * 1.5, .42 + i / 100 * .55 + (1 - Y / 256) * .2); } });
  // Rhododendron: dark leathery leaves with round heads of red flowers
  const heads = (x0, y0, w, h, n, R, at) => { for (let i = 0; i < n; i++) { const [u, v] = at(), x = x0 + u * w, y = y0 + v * h, k = .72 + r() * .45; for (let p = 0; p < 11; p++) { const a = p * 2.4, d = R * .62 * Math.sqrt(p / 11), b = k * (1.05 - .3 * Math.sin(a) * d / R) * (.85 + r() * .25); g.fillStyle = `rgb(${[178, 26, 50].map(c => Math.min(255, c * b | 0)).join()})`; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, R * .4, 0, 7); g.fill(); } g.fillStyle = '#e8909430'; g.beginPath(); g.arc(x - R * .25, y - R * .35, R * .3, 0, 7); g.fill(); } };
  const dark = flipped.map(o => canvas(o.width, o.height, q => { q.filter = 'brightness(.72) saturate(.7)'; q.drawImage(o, 0, 0); }));
  clump(1024, 0, 512, dark, 46, .27); heads(1024, 0, 512, 512, 24, 19, () => { const a = r() * 6.283, d = Math.sqrt(r()) * .33; return [.5 + Math.cos(a) * d, .5 + Math.sin(a) * d]; });
  g.drawImage(img.bark, 0, 768, 256, 256);
  // Whole trees, seen from the side
  const LOBES = [[.5, .2, .2], [.3, .33, .22], [.7, .36, .21], [.44, .47, .22], [.63, .52, .17]];
  const round = (x0, list, n, lobes, trunk) => { g.save(); g.beginPath(); g.rect(x0, 512, 256, 512); g.clip(); g.strokeStyle = trunk; g.lineWidth = 10; for (const [u, v] of lobes) { g.beginPath(); g.moveTo(x0 + 128, 1024); g.quadraticCurveTo(x0 + 128, 512 + (v + .3) * 512, x0 + u * 256, 512 + v * 512); g.stroke(); g.lineWidth = 5; } for (let i = 0; i < n; i++) { const [u, v, R] = lobes[r() * lobes.length | 0], a = r() * 6.283, d = Math.sqrt(r()) * R; spray(list, x0 + (u + Math.cos(a) * d) * 256, 512 + (v + Math.sin(a) * d * .55) * 512, 58, r() * 6.283, .45 + i / n * .5 - Math.sin(a) * d * 1.3); } g.restore(); };
  // Conifers: whole boughs hung on both sides of the trunk, the lower ones first
  const spire = (x0, bough, n, reach, droop, wide) => { g.save(); g.beginPath(); g.rect(x0, 512, 256, 512); g.clip(); g.fillStyle = '#4a3d31'; g.beginPath(); g.moveTo(x0 + 121, 1024); g.lineTo(x0 + 127, 530); g.lineTo(x0 + 129, 530); g.lineTo(x0 + 135, 1024); g.fill(); for (let i = n; i > 0; i--) { const t = i / n, y = 516 + t * 400, L = reach(t) * (.8 + r() * .3) * 256; for (const e of r() < .5 ? [-1, 0, 1] : [1, 0, -1]) { g.save(); g.translate(x0 + 128, y - (e ? 0 : 8)); g.rotate(e ? -e * (1.571 - droop) : 0); g.filter = `brightness(${e ? .62 + r() * .3 : .9})`; const l = e ? L : L * .55; g.drawImage(bough, -l * wide / 2, 0, l * wide, l); g.restore(); } } g.restore(); };
  round(512, flipped, 300, LOBES, '#4a3b2c');
  // The tall pine from afar: bare trunk below, open crown of separate boughs above
  g.save(); g.beginPath(); g.rect(768, 512, 256, 512); g.clip(); { const gr = g.createLinearGradient(886, 0, 908, 0); gr.addColorStop(0, '#6d5140'); gr.addColorStop(.5, '#5a4334'); gr.addColorStop(1, '#35281f'); g.fillStyle = gr; g.beginPath(); g.moveTo(887, 1024); g.lineTo(894, 540); g.lineTo(899, 540); g.lineTo(906, 1024); g.fill(); g.strokeStyle = '#43342a'; for (let i = 0; i < 9; i++) { const y = 800 + i * 19, e = i % 2 ? 1 : -1; g.lineWidth = 2; g.beginPath(); g.moveTo(896, y); g.lineTo(896 + e * (13 + r() * 20), y - 5 + r() * 10); g.stroke(); }
    for (let i = 16; i >= 0; i--) { const t = 1 - i / 16, y = 806 - t * 276, reach = (.4 * Math.min(1, .6 + t * 1.6) * (1 - t) ** .62 + .07) * 256; for (const e of r() < .5 ? [-1, 0, 1] : [1, 0, -1]) { const L = reach * (.75 + r() * .4) * (e ? 1 : .62), tilt = .32 - t * .8 + (r() - .5) * .2; g.save(); g.translate(896, y + (r() - .5) * 12); g.rotate(e ? -e * (1.571 - tilt) : (r() - .5) * .5); g.filter = `brightness(${e ? .7 + r() * .3 : .95})`; g.drawImage(scots, -L * (e ? .23 : .36), 0, L * (e ? .46 : .72), L); g.restore(); } } } g.restore(); spire(1024, fan, 17, t => .05 + t * .42, .3, .9);
  { const L = [[.5, .3, .22], [.28, .45, .2], [.72, .43, .21], [.5, .56, .22]]; round(1280, dark, 260, L, '#5d4436'); heads(1280, 512, 256, 512, 95, 6, () => { const [u, v, R] = L[r() * 4 | 0], a = r() * 6.283, d = Math.sqrt(r()) * R; return [u + Math.cos(a) * d, v + Math.sin(a) * d * .55]; }); }
  // Empty places take the average leaf colour, or the edges would turn dark at a distance
  const d = g.getImageData(0, 0, W, S), o = new Uint8Array(W * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, j = ((S - 1 - y) * W + x) * 4, a = d.data[i + 3]; if (a > 40) { o[j] = d.data[i]; o[j + 1] = d.data[i + 1]; o[j + 2] = d.data[i + 2]; } else { o[j] = 62; o[j + 1] = 74; o[j + 2] = 32; } o[j + 3] = a; }
  const t = new THREE.DataTexture(o, W, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t;
}
export const wind = { value: 0 };
export function leafMat(map) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = s => { leafy(s); s.uniforms.wind = wind; // trees lean with the breeze, more towards the top; leaves tremble a little
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      {float ph=instanceMatrix[3].x*.11+instanceMatrix[3].z*.15,h=position.y*position.y*.0011;transformed.xz+=vec2(sin(wind*1.15+ph)+.35*sin(wind*2.9+ph*2.),.7*cos(wind*.93+ph))*h+.012*min(1.,position.y*.4)*vec2(sin(wind*4.1+position.z*3.+ph),cos(wind*3.7+position.x*3.));}
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{vec2 dx=dFdx(vMapUv)*1024.,dy=dFdy(vMapUv)*1024.;float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));diffuseColor.a*=1.+l*(vMapUv.y>.5&&vMapUv.x>.25&&vMapUv.x<.5?.16:.28);\nif(vMapUv.x<.75||vMapUv.y<.75){vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));diffuseColor.a*=smoothstep(.03,.24,abs(dot(fn,normalize(vViewPosition))));}}')
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; // both sides of a leaf card catch the light of the whole crown
  m.customProgramCacheKey = () => 'leaf'; return m;
}

// A little more contrast and colour than the stock film curve, closer to a phone camera
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('color = agxDefaultContrastApprox( color );', 'color = agxDefaultContrastApprox( color );{color=pow(max(color,vec3(0.)),vec3(1.16));float y=dot(color,vec3(.2126,.7152,.0722));color=max(vec3(0.),mix(vec3(y),color,1.2));}');
