// Game loop: riding physics, cameras, sky, controls and menus.
import * as THREE from 'three';
import { World } from './world.js';
import { buildBike, buildRider, SPECS } from './bikes.js';
import { Traffic } from './traffic.js';
import { makeTrail } from './trail.js';
import { Sound } from './audio.js';
import { Things, KIND } from './things.js';
import { loadPhotos, breath, tex, img } from './photo.js'; import { Saddle } from './saddle.js'; import { CityLight } from './city.js'; import { Mirrors } from './mirrors.js'; import { Fall } from './fall.js'; import { sculpt } from './hand.js'; import { picture } from './wear.js'; import { exposure, Puddles, skyLight, motes } from './light.js'; import { shafts } from './wild.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('nepalride.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('nepalride.' + k, JSON.stringify(v)); } catch { /* storage is optional */ } } };

// ---- renderer and scenes ----
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('lt').textContent = 'Nepal Ride needs WebGL, which draws 3D pictures in the browser, and it could not be started. Turn on hardware acceleration in your browser settings, update the browser, or try another one.'; $('bar').parentElement.style.display = 'none'; throw e; } })();
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false; renderer.debug.checkShaderErrors = /debug/.test(location.search); // asking for error reports holds up the first picture by about a second
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .3, 16000), farScene = new THREE.Scene(), farCam = new THREE.PerspectiveCamera(62, 1, 300, 400000);
scene.fog = new THREE.FogExp2(0xffffff, .00016);
const hemi = new THREE.HemisphereLight(0xffffff, 0x6b5d48, 1.3), sun = new THREE.DirectionalLight(0xffffff, 3), probe = new THREE.LightProbe(); scene.add(hemi, probe, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 20, far: 420 });

const TIMES = {
  morning: { dir: [.62, .27, .35], sun: 0xffd29a, si: 3.5, hi: 1.12, hs: 0xc3d6ee, hg: 0x7d6f5e, top: 0x2c5f9f, hor: 0xc9d9e4, fog: .00016, exp: 1.55, night: 0, mist: 1, cloud: .3 },
  day: { dir: [.25, .85, .5], sun: 0xfff4e2, si: 3.5, hi: 1.6, hs: 0xcfe4f8, hg: 0x8d7f68, top: 0x2a5f9f, hor: 0xbdd2e2, fog: .00012, exp: 1.14, night: 0 },
  evening: { dir: [-.78, .29, .42], sun: 0xffb873, si: 4.2, hi: 1.35, hs: 0xbcc2cc, hg: 0x7d6e50, top: 0x41639f, hor: 0xecc094, fog: .00017, exp: 1.86, night: .35, mist: 1 },
  night: { dir: [.4, .6, .45], sun: 0x8fa8d8, si: .42, hi: .3, hs: 0x5c74a8, hg: 0x2a2530, top: 0x060c1c, hor: 0x1b2740, fog: .00022, exp: 1.65, night: 1 },
};
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, night: { value: 0 }, t: { value: 0 }, pho: { value: null }, dusk: { value: 0 }, cl: { value: 1 } };
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,sunD;uniform float night,t,dusk,cl;uniform sampler2D pho;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sunD),0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.62));
  c+=sunC*(pow(s,900.)*7.+pow(s,24.)*.2+pow(s,5.)*.1)*(1.-night*.75);
  if(v.y>.004){float az=atan(v.x,v.z)-atan(sunD.x,sunD.z);vec2 p=vec2(fract(.6+az/6.28318+t*.0004),1.-acos(v.y)/1.5708);vec3 f=textureGrad(pho,p,vec2(dFdx(v.x),dFdy(v.x))*.3,vec2(dFdx(v.y),dFdy(v.y))).rgb;
  float k=smoothstep(.42,.9,f.r/max(f.b,.02))*smoothstep(.0,.12,v.y),l=dot(f,vec3(.3,.5,.2));vec3 lit=(1.+1.3*pow(s,7.)*l)*mix(mix(top,hor,.55)*.75,mix(vec3(1.05),sunC*1.15,dusk),smoothstep(.12,.85,l))*(1.-night*.86);
  c=mix(c,lit,k*mix(.93,.8,dusk)*cl);
  vec2 q=v.xz/(v.y+.4)*130.;float st=step(.9965,h(floor(q)))*smoothstep(.45,.0,length(fract(q)-.5));c+=st*max(0.,night-.4)*1.4*(1.-k);}
  if(v.y<0.)c=mix(hor,hor*.45,smoothstep(0.,-.4,v.y));gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`,
});
const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat); dome.scale.setScalar(300000); dome.frustumCulled = false; dome.renderOrder = -1; farScene.add(dome);
const envScene = new THREE.Scene(); { const d = new THREE.Mesh(dome.geometry, skyMat); d.scale.setScalar(50); envScene.add(d);
  // What stands around the bike shows in tanks and chrome too: sunlit ground and a dark uneven skyline, not only sky
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 hor,top,sunC,sunD;uniform float night;
    float h(float n){return fract(sin(n*91.7)*43758.5);}
    void main(){vec3 v=normalize(d);float a=atan(v.x,v.z)*3.5,i=floor(a),rise=.05+.2*h(i)*h(i+7.);if(v.y>rise)discard;float day=1.-night*.88;vec3 sky=mix(hor,top,.35);
    float face=max(0.,-dot(normalize(v.xz),normalize(sunD.xz)));vec3 wall=mix(vec3(.3,.23,.18),vec3(.42,.39,.34),h(i+3.))*(sky*.45+sunC*face*.75*day);
    vec3 ground=vec3(.27,.245,.21)*(sky*.55+sunC*max(sunD.y,.1)*1.1*day);gl_FragColor=vec4(v.y>0.?wall:mix(ground,ground*.6,smoothstep(-.35,-1.,v.y)),1.);}` }))); } const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;

let himal, himals = {};
function buildHimal(f, id = 'kathmandu') { // the real skyline: heights for 230 km around, lowered by the Earth's curve
  const h = new Int16Array(Uint8Array.from(atob(f.data), c => c.charCodeAt(0)).buffer), g = new THREE.PlaneGeometry(1, 1, f.w - 1, f.h - 1), p = g.attributes.position, e = new Float32Array(p.count);
  for (let j = 0, k = 0; j < f.h; j++) for (let i = 0; i < f.w; i++, k++) { const x = f.x0 + i * f.step, z = f.z0 + j * f.step; e[k] = h[k]; const d = Math.hypot(x - (f.cx ?? -9500), z - (f.cz ?? 0)); p.setXYZ(k, x, h[k] + (h[k] > 4500 && !f.real ? (h[k] - 4500) * .12 : 0) - d * d / 14.7e6 - (f.real ? 0 : 140), z); }
  g.setAttribute('el', new THREE.BufferAttribute(e, 1)); const a = g.index.array; g.computeVertexNormals(); if (g.attributes.normal.getY(500) < 0) { for (let i = 0; i < a.length; i += 3) { const q = a[i]; a[i] = a[i + 1]; a[i + 1] = q; } g.computeVertexNormals(); }
  himal = himals[id] = new THREE.Mesh(g, himal?.material || new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: 'attribute float el;varying float e;varying vec3 n;varying float ds;varying vec3 w;void main(){e=el;n=normal;w=position;vec4 m=modelViewMatrix*vec4(position,1.);ds=length(m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform vec3 hor,sunC,sunD,top;uniform float night;varying float e,ds;varying vec3 n,w;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 N=normalize(n);float r=ns(w.xz/900.)*.6+ns(w.xz/330.)*.4;float sn=smoothstep(4300.,5200.,e+(r-.5)*1500.+N.y*500.-300.);vec3 rock=mix(vec3(.13,.17,.13),vec3(.27,.26,.28),smoothstep(2200.,4200.,e));vec3 c=mix(rock,vec3(.95,.97,1.),sn*(.72+.28*smoothstep(.25,.6,r)));
    float l=max(dot(normalize(N+vec3((r-.5)*.7,0.,(ns(w.zx/400.)-.5)*.7)),sunD),0.);c=c*(sunC*l*1.35*(1.-night*.85)+mix(top,vec3(.7),.35)*.5*(1.-night*.8));float hz=1.-exp(-ds/125000.);hz=mix(hz,1.,smoothstep(3600.,800.,e)*.75);gl_FragColor=vec4(mix(c,hor,clamp(hz*(.9-sn*.5),0.,1.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })); himal.frustumCulled = false; farScene.add(himal);
}

// ---- state ----
const PLACES = [['asan', 'Asan', 'Old-town gallis', 'Asan Tol', 1], ['durbar', 'Basantapur', 'Temple square lanes', 'Basantapur Durbar', 0], ['swayambhu', 'Swayambhu', 'Ring Road', 'Swayambhu', 1], ['kalanki', 'Kalanki', 'City exit traffic', 'Kalanki', 1], ['pass', 'Nagdhunga pass', 'Himalaya view, hairpins', 'Nagdhunga Pass', 1], ['naubise', 'Naubise', 'Prithvi Highway', 'Naubise', 1],
  ['chame', 'Chame', 'Real road to Manang, 30 km', 'Chame', 1, 'manang'], ['pisang', 'Pisang', 'Pine forest, Annapurna II', 'Lower Pisang', 1, 'manang'], ['braka', 'Braka', 'Stone village, high peaks', 'Braka', 1, 'manang'],
  ['pines', 'Pine road', 'Tar road, tall pines, river', '', 1, 'pines'], ['mustang', 'Mustang valley', 'Red cliffs, river canyon', '', 1, 'mustang'], ['forest', 'Forest hills', 'Tight bends, jumps, streams', '', 1, 'forest']]; // the last item is the map, when it is not Kathmandu
const REAL = new Set(['manang']);
const S = { bikeId: store.get('bike', 'hunter'), color: store.get('color', 0), place: 'asan', time: 'morning', mode: 'menu', odo: store.get('odo', 1240), trip: 0, fuel: .82, manual: store.get('manual', true), auto: false, lightOn: false, dirT: 1, key: false, run: true, press: 0, sweep: 0 }; // key: ignition on; run: red engine switch at run
if (!SPECS[S.bikeId]) S.bikeId = 'hunter'; S.color %= SPECS[S.bikeId].colors.length;
const B = { x: 0, y: 0, z: 0, yaw: 0, v: 0, vy: 0, lean: 0, steer: 0, input: 0, gear: 1, rpm: 1000, shift: 0, thr: 0, brk: 0, pitch: 0, uf: 0, ur: 0, vf: 0, vr: 0, wf: 0, wr: 0, load: 1, hitT: 0, gv0: 0, stall: 0, slide: 0, slideV: 0, spin: 0, over: 0, bang: 0, floor: 0, wf1: false, wr1: false, brush: false, seen: null, dead: false, crank: 0, crash: 0, kind: 0, near: null, rough: 0, dir: 1, s: 0 };
let world, traffic, bike, rider, sound = new Sound(), night = 0;
const coarse = matchMedia('(pointer:coarse)'), tip = (key, button) => coarse.matches ? button : key; // hints name the on-screen buttons where those are shown
const keys = {}, touch = { l: 0, r: 0, g: 0, b: 0 }, look = { x: 0, y: 0, t: 0 };

const saddle = new Saddle(renderer), mirrors = new Mirrors(renderer, scene, dome); const pools = new Puddles(renderer, scene, mirrors), cityLight = new CityLight(renderer); let wetT = -9, wetN = false;
function setBike(id, color) {
  saddle.clear(); if (bike) { scene.remove(bike.root); bike.body.remove(rider.g); bike.dispose(); } S.bikeId = id; S.color = color; bike = buildBike(id, color); rider.dress(bike.colors); bike.body.add(rider.g); scene.add(bike.root); slimShadow(bike.root); store.set('bike', id); store.set('color', color); sound.bike(id, SPECS[id]);
}
// Mist lies a little above the lowest ground within a kilometre, so it fills valley bottoms and leaves the ridges clear
const air = { d: .00016, on: false, top: 0, want: 0, wait: 0 };
function breathe(dt) {
  if ((air.wait -= dt) <= 0 && world) { air.wait = 1; let lo = 1e9; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) lo = Math.min(lo, world.base(B.x + i * 250, B.z + j * 250)); air.want = lo + 14; if (!air.top || Math.abs(air.top - air.want) > 150) air.top = air.want; }
  air.top = ease(air.top, air.want, .15, dt); scene.fog.density = (air.on ? Math.max(1, Math.round(air.top)) : 0) + air.d * 1000 * (world?.trail?.air || 1);
}
function setTime(t) {
  if (rays) rays.u.amt.value = 0;
  S.time = t; const T = TIMES[t]; night = T.night; sun.color.set(T.sun); sun.intensity = T.si; hemi.intensity = T.hi * .5; hemi.color.set(T.hs); hemi.groundColor.set(T.hg); skyU.top.value.set(T.top); skyU.hor.value.set(T.hor); skyU.sunC.value.set(T.sun); skyU.sunD.value.set(...T.dir).normalize(); skyU.night.value = T.night; skyU.dusk.value = t === 'evening' ? 1 : t === 'morning' ? .35 : 0; scene.fog.color.set(T.hor); air.d = T.fog; air.on = !!T.mist; skyU.cl.value = T.cloud ?? 1; breathe(0); renderer.toneMappingExposure = exposure(T.exp, t); skyLight(probe, T, skyU.sunD.value, T.hi * .5);
  world?.setNight(T.night); S.lightOn = T.night > .2; const o = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; scene.environmentIntensity = .85; o?.dispose();
}
// ---- maps ----
const maps = {}, MARKS = [['Asan', 0], ['Kalanki', 24], ['Nagdhunga', 50], ['Naubise', 85]];
const ready = {}; let going = 0;
// A real map is a file of its own, loaded the first time somebody goes there
async function travel(id) {
  const p = PLACES.find(q => q[0] === id), my = ++going, was = S.mode; mode('load'); $('bar').style.width = '15%'; $('lt').textContent = 'Loading the road to Manang';
  try { const r = await fetch(p[5] + '.json'); if (!r.ok) throw new Error(p[5] + '.json ' + r.status); const d = await r.json(); if (my !== going) return; ready[p[5]] = d; $('bar').style.width = '60%'; $('lt').textContent = 'Building the valley'; await new Promise(r => setTimeout(r, 30)); S.place = id; teleport(id); mode(was); }
  catch (e) { console.error(e); if (my === going) { if (was === 'load') teleport('asan'); mode(was); $('miss').textContent = 'The Manang road could not be loaded. Check the connection and try again.'; } }
  document.querySelectorAll('.pick button').forEach(c => c.sync());
}
function useMap(id) {
  if (!maps[id]) { const d = ready[id] || makeTrail(id, maps.kathmandu.far); if (ready[id]) buildHimal(d.far, id); delete ready[id]; d.tex = maps.kathmandu.tex; maps[id] = new World(d, scene); maps[id].buildFar(); }
  if (world === maps[id] && $('prog').childElementCount) return;
  if (world !== maps[id]) { world?.hide(); world = maps[id]; world.farMesh.visible = true; for (const k in himals) himals[k].visible = k === (himals[id] ? id : 'kathmandu'); himal = himals[id] || himals.kathmandu; cam.far = world.trail?.real ? 30000 : 16000; cam.updateProjectionMatrix(); if (traffic) { traffic.clear(); traffic.w = world; } world.setNight(night); if (rays) rays.u.amt.value = 0; rcx = 1e9; B.near = null; place = ''; S.auto = S.pass = false; dust?.clear(); }
  $('prog').replaceChildren(...(world.trail?.marks || MARKS).map(([n, p]) => { const e = document.createElement('span'); e.textContent = n; e.style.left = p + '%'; return e; }));
}
function teleport(id) {
  const p = PLACES.find(q => q[0] === id); if (REAL.has(p[5]) && !maps[p[5]] && !ready[p[5]]) return travel(id); $('miss').textContent = ''; S.place = id; useMap(p[5] || 'kathmandu');
  if (p[5]) { const q = p[3] && world.places.find(q => q[0] === p[3]), r = world.route[q ? clamp(world.nearestIndex(q[1], q[2]) + 4, 9, world.route.length - 20) : 9], o = r.w * .1; Object.assign(B, { x: r.x + r.dz * o, z: r.z - r.dx * o, yaw: Math.atan2(r.dx, r.dz) }); settle(); traffic.clear(); world.update(B.x, B.z, 220, 700); return; }
  const t = world.places.find(q => q[0] === p[3]) || world.places[0]; let i = p[0] === 'asan' ? 3 : world.nearestIndex(t[1], t[2]);
  if (p[4]) { if (id === 'pass') i -= 34; const r = world.route[Math.max(3, i)], o = r.w * .25; Object.assign(B, { x: r.x + r.dz * o, z: r.z - r.dx * o, yaw: Math.atan2(r.dx, r.dz) }); }
  else { let b = null, d = 1e9; for (const r of world.roads) if (r.c) for (let k = 2; k < r.p.length - 2; k++) { const e = Math.hypot(r.p[k][0] - t[1], r.p[k][1] - t[2]) + (r.w < 2.6 ? 60 : 0); if (e < d) { d = e; b = [r.p[k], r.p[k + 1]]; } } Object.assign(B, { x: b[0][0], z: b[0][1], yaw: Math.atan2(b[1][0] - b[0][0], b[1][1] - b[0][1]) }); }
  settle(); traffic.clear();
}
// The engine only runs with the key turned on and the red switch at run
const live = () => S.key && S.run;
function turnKey() { S.key = !S.key; sound.tick(S.key ? 1 : .8); if (S.key) { S.sweep = 1.25; sound.pump(); } else { S.sweep = 0; sound.hush(); cutEngine(); } }
function killSwitch() { S.run = !S.run; sound.tick(1.35, .8); if (!S.run) cutEngine(); }
function cutEngine() { if (!B.dead && B.crash <= 0) jolt.vp -= Math.min(.35, B.v * .02); B.dead = true; B.crank = B.stall = 0; S.auto = false; }
function starter() { S.press = .3; if (!B.dead || B.crank > 0 || B.crash > 0) return; if (!live()) return toast(S.key ? tip('The red engine switch is off. Press K.', 'The engine switch is off. Tap Kill.') : tip('Turn the key on first. Press I.', 'Turn the key on first. Tap Key.')); if (S.manual && !S.auto && B.gear > 1 && rpmIn(B.gear) < bike.spec.idle * .9) return toast(`Still in gear ${B.gear}. Shift down to 1 or N first.`); B.crank = .75; S.press = .75; sound.starter(); }
// gear 0 is neutral. A new ride starts there; in automatic there is no neutral.
function settle(gear = 0) { Object.assign(B, { v: 0, vy: 0, lean: 0, steer: 0, input: 0, gear: S.manual ? gear : 1, cut: 0, clu: 0, thrE: 0, shift: 0, shiftN: 1, free: false, crash: 0, slip: 0, lug: 0, uf: 0, ur: 0, vf: 0, vr: 0, wf: 0, wr: 0, load: 1, hitT: 0, gv0: 0, stall: 0, slide: 0, slideV: 0, spin: 0, over: 0, bang: 0, floor: 0, wf1: false, wr1: false, brush: false, seen: null, dead: !live(), crank: 0, rough: 0, air: false, gv: 0 }); B.y = world.surface(B.x, B.z).h; sense(); B.dir = B.near && Math.sin(B.yaw) * B.near.dx + Math.cos(B.yaw) * B.near.dz < 0 ? -1 : 1; snap = true; }
function sense() { const u = world.surface(B.x, B.z); B.kind = u.kind; const n = u.near; if (n) { const r = world.route[n.i]; n.dx = r.dx; n.dz = r.dz; n.off = (B.x - r.x) * r.dz - (B.z - r.z) * r.dx; B.s = n.s; const f = Math.sin(B.yaw) * r.dx + Math.cos(B.yaw) * r.dz; if (Math.abs(f) > .4) B.dir = Math.sign(f); } B.near = n; B.patch = n && n.d < n.w / 2 ? world.patchAt(n.s, n.off) : null; return u; }

// ---- riding ----
const padWas = {};
function controls(dt) {
  let st = 0, g = 0, b = 0; const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (keys.KeyA || keys.ArrowLeft) st -= 1; if (keys.KeyD || keys.ArrowRight) st += 1; if (keys.KeyW || keys.ArrowUp) g = 1; if (keys.KeyS || keys.ArrowDown) b = 1; if (keys.Space) b = Math.max(b, .55); if (keys.ShiftLeft && g) g = .45;
  st += touch.r - touch.l; g = Math.max(g, touch.g); b = Math.max(b, touch.b);
  if (pad) { const a = pad.axes[0] || 0; if (Math.abs(a) > .12) st += a; g = Math.max(g, pad.buttons[7]?.value || 0); b = Math.max(b, pad.buttons[6]?.value || 0); }
  if (pad) for (const [b, c] of [[5, 'KeyE'], [4, 'KeyQ']]) { const on = !!pad.buttons[b]?.pressed; if (on && !padWas[b]) act(c); padWas[b] = on; }
  if (S.auto) { if (st || b || !B.near || B.near.d > 30) { S.auto = false; toast('Cruise off'); } else [st, g, b] = cruise(); }
  // A dead engine needs the starter button. With automatic gears a fresh throttle presses it for you.
  if (B.dead && !(B.crank > 0) && (S.auto ? live() : g > .1 && !S.gWas)) { if (S.auto || !S.manual) starter(); else toast(live() ? tip('Engine is off. Press B to start it.', 'Engine is off. Tap Start.') : S.key ? tip('The red engine switch is off. Press K.', 'The engine switch is off. Tap Kill.') : tip('Turn the key on first. Press I.', 'Turn the key on first. Tap Key.')); } S.gWas = g > .1;
  // The wrist opens the last half of the throttle gradually
  st = clamp(st, -1, 1); B.input = S.auto ? st : ease(B.input, st, st === 0 ? 7 : 3.4, dt); B.thr = ease(B.thr, g, g < B.thr ? 12 : B.thr < .45 || !B.gear || S.auto ? 6 : 1.1, dt); B.brk = ease(B.brk, b, 11, dt);
}
function cruise() { // follow the left lane, slow for bends and traffic
  // overtake slow vehicles when the other lane is empty and the road is straight enough
  const mine = traffic.list.filter(u => !u.t.cow && u.dir === B.dir).map(u => [(u.s - B.s) * B.dir, u]), oncoming = Math.min(999, ...traffic.list.filter(u => u.dir !== B.dir).map(u => (u.s - B.s) * B.dir).filter(d => d > -4)), bend = q => { const p = traffic.at(clamp(B.s + B.dir * q, 2, world.length - 2)), n = traffic.at(clamp(B.s + B.dir * (q + 20), 2, world.length - 2)); return Math.abs(p.dx * n.dz - p.dz * n.dx); };
  const busy = [...world.humps, ...world.zebras.map(z => z.s)].some(q => (q - B.s) * B.dir > -4 && (q - B.s) * B.dir < 90); // no overtaking near bumps and crossings
  if (!S.pass) S.pass = !busy && B.near.w > 8 && B.v > 2 && oncoming > 60 + B.v * 9 && mine.some(([d, u]) => d > 0 && d < u.t.L / 2 + 20 && u.v < 11) && bend(5) + bend(30) + bend(60) < .55;
  else if (!mine.some(([d, u]) => d > -u.t.L / 2 - 6 && d < u.t.L / 2 + 14) || (oncoming < 45 && !mine.some(([d, u]) => Math.abs(d) < u.t.L / 2 + 3))) S.pass = false;
  S.lane = lerp(S.lane ?? .24, world.trail ? .06 : S.pass ? -.2 : .24, .025);
  const v = Math.max(2, B.v), a = traffic.at(clamp(B.s + B.dir * (6 + v * .62), 2, world.length - 2)), o = a.w * S.lane * B.dir, tx = a.x + a.dz * o - B.x, tz = a.z - a.dx * o - B.z, d = Math.hypot(tx, tz), fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), right = (-tx * fz + tz * fx) / d, k = 2 * right / d; // curvature of the arc to the target
  let want = world.trail ? world.trail.speed : B.near.w < 7 ? 5 : B.x > -9000 ? 11 : 16; for (let q = 8; q < 70; q += 8) { const p = traffic.at(clamp(B.s + B.dir * q, 2, world.length - 2)), n = traffic.at(clamp(B.s + B.dir * (q + 10), 2, world.length - 2)), c = Math.abs(p.dx * n.dz - p.dz * n.dx) / 10; want = Math.min(want, Math.sqrt((world.trail ? 2.4 : 3) / Math.max(c, .003) + 5 * Math.max(0, q - 8))); }
  for (const u of traffic.list) { const gap = (u.s - B.s) * B.dir - u.t.L / 2 - 1.2; if (gap > 0 && gap < 45 && Math.abs(u.side - (S.pass ? o : B.near.off)) < u.t.W / 2 + .75) want = Math.min(want, Math.max(0, (u.dir === B.dir ? u.v : 0) + (gap - 5) * .5)); } for (const q of world.humps) { const d = (q - B.s) * B.dir; if (d > -2 && d < 60) want = Math.min(want, Math.sqrt(20 + 4 * Math.max(0, d - 2))); } for (const q of world.patches) if (q.long || q.type === 'pothole') { const d = (q.s - B.s) * B.dir - q.len / 2; if (d > -q.len && d < 40 && (q.long || Math.abs(q.o - o) < q.wid / 2 + .4)) want = Math.min(want, Math.sqrt(64 + 4 * Math.max(0, d))); } const zb = traffic.yieldAt(B.s, B.dir, B.v); if (zb < 45) want = Math.min(want, Math.max(0, (zb - 1.5) * .5)); if (B.s > world.length - 60 && B.dir > 0) want = 0; S.stuck = B.v < .4 ? (S.stuck || 0) + 1 : 0; if ((S.stuck > 90 || S.creep) && Math.abs(o - B.near.off) > .9 && !traffic.list.some(u => { const d = (u.s - B.s) * B.dir - u.t.L / 2; return d > -u.t.L - 1 && d < 2; })) { want = Math.max(want, 1.6); S.creep = true; } else S.creep = false; // facing somebody on the wrong side: creep back into the lane
  const mk = maxCurve(v); return [clamp(k / mk, -1, 1), clamp((want - B.v) * .5, 0, 1), clamp((B.v - want - .6) * .3, 0, 1)];
}
// ---- road surface: how much grip, drag and shake each one gives ----
const PATCH = { gravel: { mu: .5, dirt: .14, drag: .014, name: 'loose gravel' }, sand: { mu: .4, dirt: .16, drag: .05, name: 'deep sand' }, mud: { mu: .34, dirt: .18, drag: .055, name: 'mud' }, wet: { mu: .58, dirt: .04, drag: 0, name: 'wet road' }, pothole: { mu: .8, dirt: 0, drag: .035, name: 'potholes' }, broken: { mu: .78, dirt: .1, drag: .012, name: 'broken road' }, rocky: { mu: .5, dirt: .18, drag: .03, name: 'rocky ground' } };
// How fast each loose surface can be ridden before the tyres start to float, in m/s: [road tyres, added by off-road tyres]
const FLOAT = { gravel: [5, 13], sand: [3.5, 9], mud: [3, 8.5], rocky: [4.5, 11], broken: [10, 11], wet: [14, 9], ground: [5, 11], trail: [10, 14] };
const floatAt = k => FLOAT[k][0] + FLOAT[k][1] * bike.spec.dirt;
const looseAt = () => B.patch ? (FLOAT[B.patch.type] ? B.patch.type : null) : B.kind === 4 ? 'trail' : B.kind === 3 ? 'ground' : null;
const LOOSE = { gravel: 'the gravel', sand: 'the sand', mud: 'the mud', rocky: 'the rocks', broken: 'the broken road', wet: 'the wet road', ground: 'the loose ground', trail: 'the dirt track' };
// B.slide is how far the bike points away from the way it is really going. Too fast on a loose surface it grows by itself;
// steering against it and easing off bring it back. Full throttle, a hard brake and sharp steering make it worse.
function skid(dt) {
  const k = looseAt(), v = Math.abs(B.v), over = k && !B.air ? clamp(v / floatAt(k) - 1, 0, 1.3) : 0, slick = k ? { mud: 1.25, sand: 1.05, gravel: 1, wet: 1.1, broken: .5 }[k] || .85 : 0;
  if (S.auto) { B.slide = ease(B.slide, 0, 8, dt); B.slideV = 0; B.over = 0; return; }
  const n = Math.sin((B.x + B.z * .7) * .43) + Math.sin((B.x * .6 - B.z) * .19 + 1.7), lock = k && v > 6 && B.brk > .7 ? 1 : 0, spin = k && v > 3 ? B.thr * clamp(1.6 - B.gear * .3, 0, 1) : 0, loose = over + lock * .9 + spin * .12;
  const hold = k ? 26 - 50 * over * slick * (.55 + .45 * B.thr) - 20 * lock * slick : 60;
  B.slideV += (-hold * B.slide - (k ? 4.2 : 11) * B.slideV - B.input * loose * slick * 5 + n * loose * slick * 3.2) * dt; B.slide += B.slideV * dt; B.over = over;
  if (Math.abs(B.slide) > .04) { B.v *= 1 - Math.min(.9, Math.abs(Math.sin(B.slide)) * 5 / Math.max(3, v) * dt); B.yaw += B.slide * (k ? .55 : 1.4) * dt; }
  if (!k) B.floor = 0; else if (over > .12 && B.floor !== k) { B.floor = k; B.slideV += (n > 0 ? 1 : -1) * Math.min(1, over) * slick * 2.2; toast(`Too fast for ${LOOSE[k]}! Ease off, no hard braking.`); }
  if (Math.abs(B.slide) > (k ? .62 : .36) && v > 4) return fall(k ? `You lost grip on ${LOOSE[k]}` : 'The tyres gripped again and threw you off', Math.sign(-B.slide), k ? 'low' : 'high');
}
// Tell the rider in time that a bad stretch is coming
function lookAhead() {
  if (S.auto || !B.near || B.near.d > B.near.w || B.v < 7) return; for (const q of world.patches) { const d = (q.s - B.s) * B.dir - q.len / 2; if (d < 4 || d > B.v * 2.6 || B.seen === q || Math.abs(q.o - B.near.off) > q.wid / 2 + 1.2) continue; const hole = q.type === 'pothole', lim = hole ? 9 + bike.spec.sus.f * 45 : floatAt(q.type); if (B.v > lim * 1.05) { B.seen = q; toast(`${PATCH[q.type].name[0].toUpperCase() + PATCH[q.type].name.slice(1)} ahead: slow to ${Math.round(lim * .36) * 10} km/h`); } return; }
}
const grip = () => { const s = bike.spec; return B.kind === 4 ? .52 + s.dirt * .22 : B.kind === 3 ? .4 + s.dirt * .26 : [.95, .86, .72][B.kind]; }; // 1 would be perfect tarmac
const maxCurve = v => Math.min(Math.tan(.6) / bike.spec.base, 9.81 * Math.min(Math.tan(bike.spec.lean * Math.PI / 180), grip() * .9) / Math.max(1, v * v)); // the lean a rider dares on this surface
const torqueAt = r => { const t = bike.spec.torque; if (r <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (r < t[i][0]) return lerp(t[i - 1][1], t[i][1], (r - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return 0; };
// The rider may force a downshift at any speed: the engine over-revs and drags the rear wheel. The automatic gearbox never does.
function shiftTo(g) { g = clamp(g, S.manual && !S.auto ? 0 : 1, bike.spec.gears.length); if (g === B.gear || B.shift > 0) return; const r = B.v / (6.2832 * bike.spec.rr) * 60 * bike.spec.gears[g - 1]; if ((g < B.gear || !B.gear) && r > bike.spec.red * 1.03) { if (!S.manual || S.auto) return; sound.thud(.3); } const down = g < B.gear; B.up = !down; sound.gear(B.gear, g); B.gear = g; B.shift = B.shiftN = B.v < 1 ? .2 : down ? .32 : .38; B.stall *= .4; }
const rpmIn = g => B.v / (6.2832 * bike.spec.rr) * 60 * bike.spec.gears[g - 1];
function wake() { if (!live()) { B.crank = 0; return; } let g = B.gear; if (!S.manual || S.auto) { g = 1; while (g < bike.spec.gears.length && rpmIn(g) > bike.spec.red * .6) g++; } B.dead = false; B.crank = B.stall = 0; B.gear = g; B.rpm = bike.spec.idle * 1.3; }
// Front and rear suspension. w = wheel height over the smooth road, u = frame height over the same line, both 0 with the rider sitting still.
function springs(dt, hf, hr, acc) {
  // Squeezing gets much stiffer on a fast hit, as in a real fork, so speed makes a bump worse.
  const U = bike.spec.sus, w2 = (6.2832 * U.hz) ** 2, c = 2 * U.damp * 6.2832 * U.hz, heave = clamp((B.gv - B.gv0) / dt, -13, 13), tilt = 9.81 * (1 / Math.cos(clamp(B.lean, -.9, .9)) - 1); B.gv0 = B.gv; let hit = 0, load = 0, shake = 0;
  for (const [u, v, w, h, trav, push] of [['uf', 'vf', 'wf', hf, U.f, .85], ['ur', 'vr', 'wr', hr, U.r, -.45]]) {
    const xm = trav * (1 - U.sag), ext = trav * U.sag, w0 = B[w]; B[w] = B.air ? ease(w0, B[u] - ext, 9, dt) : ease(w0, h, 60, dt); let wv = (B[w] - w0) / dt, x = B[w] - B[u];
    if (B.air) { B[v] += (-B[u] * 60 - B[v] * 9) * dt; B[u] += B[v] * dt; continue; }
    const a = Math.max(-9.81, w2 * x * (1 + (x > 0 ? 1.3 * (x / xm) ** 2 : 0)) + c * (wv - B[v]) * (wv > B[v] ? .7 + U.fast * (wv - B[v]) : 1.3)); load += a / 19.6; hit = Math.max(hit, (a - 17) / 11); B[v] += (a + acc * push - tilt - heave) * dt; B[u] += B[v] * dt; x = B[w] - B[u]; shake += Math.abs(wv);
    if (x > xm) { const j = wv - B[v]; B[u] = B[w] - xm; if (j > 0) { B[v] += j * 1.1; hit = Math.max(hit, j * 1.2); } } else if (x < -ext) B[w] = B[u] - ext; // bottomed out, or the wheel hangs in the air
  }
  B.load = ease(B.load, B.air ? 1 : clamp(1 + load, .2, 1.5), 25, dt); B.rough = ease(B.rough, B.air ? 0 : Math.min(3, shake / (U.f + U.r) * .28) + B.lug * .8, 12, dt); B.hitT -= dt;
  if (hit > .15 && B.v > 3 && B.hitT <= 0) { B.hitT = .25; sound.thud(Math.min(1, .12 + hit * .3)); B.v *= 1 - Math.min(.12, hit * .04); B.bang = hit; if (!S.auto) B.slip = Math.min(1.05, B.slip + hit * (.06 + Math.abs(B.lean) * .3)); } // a hard jolt or no travel left: the frame takes the blow, worst when leaned over
}

// Up or down a footpath kerb. Straight on, it is one hard knock; at a flat angle the tyre scrapes along the stone and gets pushed away.
function kerb(front, up) {
  const v = Math.abs(B.v), n = B.near, s = bike.spec; jolt.y += up ? .06 : -.06; if (!n || v < .4) return; const cr = Math.sin(B.yaw) * n.dz - Math.cos(B.yaw) * n.dx, a = Math.abs(cr), side = Math.sign(cr) || 1, soft = (.3 / s.fr) ** 1.5 * (.13 / s.sus.f) ** .3;
  if (!up) { B[front ? 'vf' : 'vr'] -= .5; if (v > 2) { sound.thud(Math.min(.5, .12 + v * .02)); knock(.2 + v * .025); } return; }
  const flat = front && a < .34 && v > 4, q = (flat ? .5 + v * .085 : v * (.09 + a * .17)) * soft * (front ? 1 : .55); B[front ? 'vf' : 'vr'] -= Math.min(2.4, .4 + q * .6); if (S.auto) return;
  sound.thud(Math.min(1, .2 + q * .3)); knock(.25 + q * .8, flat ? side : 0); B.v *= 1 - Math.min(.45, q * .13); dust.burst(B.x + Math.sin(B.yaw) * .6, B.y + .1, B.z + Math.cos(B.yaw) * .6, Math.min(9, q * 5 | 0), 0xb0a48f);
  if (flat) { B.yaw -= Math.sign(Math.sin(B.yaw) * n.dx + Math.cos(B.yaw) * n.dz) * side * a * .55; B.slideV += side * (.9 + v * .1) * soft; }
  if (front && q > HARD) fall(flat ? 'The kerb caught your front wheel' : 'You hit the kerb too fast', side, flat ? 'low' : 'over');
}
// Poles, trees and stones stand still; loose things fly
function touchThings(dt) {
  const fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), v = Math.abs(B.v), dir = Math.sign(B.v) || 1; let brush = false;
  for (const o of things.obs) for (const e of [.68, 0, -.55]) { const px = B.x + fx * e, pz = B.z + fz * e, dx = px - o[0], dz = pz - o[1], R = o[2] + (o[3] ? .24 : .1), d2 = dx * dx + dz * dz; if (d2 > R * R) continue;
    if (!o[3]) { brush = true; B.v *= Math.exp(-1.5 * dt); break; } // a bush only drags and scratches
    const d = Math.sqrt(d2) || .01, nx = dx / d, nz = dz / d, imp = -(fx * nx + fz * nz) * B.v; B.x += nx * (R - d); B.z += nz * (R - d); if (B.crash > 0) { B.v *= .5; break; } if (imp <= .3) break; const side = Math.sign(fx * nz - fz * nx) || 1;
    dust.burst(o[0], B.y + .5, o[1], Math.min(14, imp * 2 | 0), o[3] === 'a tree' ? 0x5c7a3a : 0xb0a48f); knock(imp * .35, side); if (imp > 5.5) { fall(`You hit ${o[3]}`, side, 'over'); B.v *= .22; return; } sound.thud(Math.min(1, .25 + imp * .13)); B.v *= 1 - Math.min(.95, imp / Math.max(v, .1) * .9); B.slideV += side * imp * .25; break; }
  if (brush && v > 2) { if (!B.brush) { sound.clank('soft', .5); knock(.3, Math.sin(B.x * 5) > 0 ? .6 : -.6); } if (Math.random() < dt * 25) dust.burst(B.x + fx, B.y + .5, B.z + fz, 1, 0x5f7a3c); B.slideV += Math.sin(B.x * 3 + B.z * 2) * v * .12 * dt * 10; } B.brush = brush;
  for (const t of things.near) { if (t.q > 400) break; const K = KIND[t.k]; if (t.age < .35 && t.vx !== undefined) continue; for (const e of [.66, -.3]) { const dx = B.x + fx * e - t.x, dz = B.z + fz * e - t.z, R = K.r + .26, d2 = dx * dx + dz * dz; if (d2 > R * R || Math.abs(t.y - B.y) > 1) continue; const d = Math.sqrt(d2) || .01, nx = dx / d, nz = dz / d, imp = -(fx * nx + fz * nz) * B.v, side = Math.sign(fx * nz - fz * nx) || 1; B.x += nx * (R - d) * (K.kg > 20 || !K.kg ? 1 : .2); B.z += nz * (R - d) * (K.kg > 20 || !K.kg ? 1 : .2); if (imp < .3) break;
      const M = bike.spec.kg + 75, share = K.kg ? K.kg / (K.kg + M) : 1, blow = imp * share; if (K.kg) { const p = 1.25 * imp * (1 - share); things.knock(t, -nx * p + fx * dir * v * .2, -nz * p + fz * dir * v * .2, Math.min(3.2, imp * (K.kg > 60 ? .05 : .28))); }
      sound.clank(K.snd, Math.min(1, .25 + imp * .08)); dust.burst(t.x, t.y + K.h, t.z, Math.min(10, 1 + imp | 0), { tomato: 0xb8291c, cabbage: 0x86a65a, sack: 0xd8cdb0, pot: 0x6a3f28 }[t.k] || 0x9a9184); if (B.crash > 0) break;
      B.v *= 1 - Math.min(.9, 1.15 * blow / Math.max(v, .1)); knock(.12 + blow * .8, side); B.slideV += side * Math.min(4, blow * 1.5); if ((K.kg ? blow > 1.9 : imp > 5.5) || (K.kg > 60 && imp > 6)) { fall(`You hit ${K.name || 'the crates'}`, side, !K.kg || K.kg > 60 ? 'over' : 'low'); if (!K.kg || K.kg > 60) B.v *= .3; return; } break; } }
}
const PACE = .62; // share of the flat-out pull used, so speed builds as in everyday riding; top speed and climbing are not touched
const HARD = 2.5; // a jolt this hard throws the rider
function step(dt) {
  if (!B.gear && (!S.manual || S.auto)) B.gear = 1;
  const s = bike.spec, m = s.kg + 75, N = !B.gear, G = N ? 0 : s.gears[B.gear - 1], wheelR = B.v / (6.2832 * s.rr) * 60 * G; B.shift -= dt;
  if (B.crash > 0) { B.crash -= dt; thrown(dt); B.v = Math.sign(B.v) * Math.max(0, Math.abs(B.v) - (B.kind >= 3 || B.patch ? 5 : 6.5) * dt); B.spin = ease(B.spin, 0, 1.1, dt); if (Math.abs(B.v) > .4) B.slide += B.spin * dt; // the bike slides along on its side and turns round
    B.x += Math.sin(B.yaw) * B.v * dt; B.z += Math.cos(B.yaw) * B.v * dt; B.y = world.surface(B.x, B.z).h; B.rpm = ease(B.rpm, 0, 3, dt); B.lean = ease(B.lean, B.fall * 1.32, 6, dt); const w = world.walls(B.x, B.z, .6); if (w) { B.x += w.nx * w.depth; B.z += w.nz * w.depth; B.v *= .9; } const c = traffic.hit(B.x, B.z, B.yaw); if (c) { B.x += c.nx * c.depth; B.z += c.nz * c.depth; B.v *= .8; } touchThings(dt); if (B.crash <= 0) respawn(); return; }
  // engine and gearbox
  if (B.crank > 0 && (B.crank -= dt) <= 0) wake();
  if (S.manual && !S.auto && !B.dead) { const low = s.idle * .8; B.stall = B.gear > 1 && B.shift <= 0 && wheelR < low ? B.stall + (.25 + 1.5 * (1 - Math.max(0, wheelR) / low)) * dt : Math.max(0, B.stall - dt * 2); if (B.stall > 1) { B.dead = true; B.stall = 0; B.vf -= .35; B.vr -= .2; B.v *= .8; sound.thud(.25); toast(`Stalled: too slow for gear ${B.gear}`); } } else B.stall = 0;
  // Clutch hand: squeezed for a gear change, let out again as the gear bites; also held in while standing in gear, and slipped when pulling away
  const free = B.shift > 0 || B.dead || N, q = B.shift > 0 ? 1 - B.shift / B.shiftN : 1, held = !N && !B.dead && wheelR < s.idle ? (1 - Math.max(0, wheelR) / s.idle) * (1 - Math.min(1, B.thr * 1.6)) : 0; B.clu = Math.max(B.shift > 0 ? (q < .22 ? q / .22 : q > .62 ? 1 - (q - .62) / .38 * .7 : 1) : Math.max(0, (B.clu || 0) - dt * 5), held); B.tt = (B.tt || 0) + dt;
  const beat = s.idle * (1 + .028 * Math.sin(B.tt * 9.1) + .02 * Math.sin(B.tt * 23.7 + 1)), slip = B.gear === 1 ? beat + B.thr * (s.red * .42) : s.idle * (wheelR < s.idle ? .82 : 1), target = Math.min(Math.max(wheelR, slip), s.red * 1.1);
  if (B.dead) B.rpm = ease(B.rpm, B.crank > 0 ? 380 : 0, 7, dt);
  else if (free) { // nothing holds the engine: the burn spins the crank up, friction slows it, and a heavy crank does both slowly
    const th = N && B.shift <= 0 ? B.thr : N || B.up || B.v < 2 ? 0 : Math.sin(Math.min(1, q * 1.25) * Math.PI), top = Math.max(...s.torque.map(p => p[1])); B.thrE = th; B.cut -= dt; if (B.rpm > s.red) B.cut = .06; // on the way down through the gears the rider blips the throttle
    const burn = B.cut > 0 ? 0 : Math.pow(th, .8) * Math.max(torqueAt(B.rpm), top * .6) * clamp((s.idle + Math.pow(th, .6) * s.red * 1.2 - B.rpm) / 700, 0, 1); B.rpm += (burn - top * (.16 + .26 * B.rpm / s.red)) / (s.inertia + .012) * 9.55 * dt; if (B.rpm < beat) B.rpm = beat; }
  else { B.thrE = B.thr; const gap = B.rpm - target; if (B.free && B.v > 2 && Math.abs(gap) > 250) { const j = clamp(gap / s.red, -.4, .4); B.vf += j * .55; B.vr -= j * .55; } B.rpm = ease(B.rpm, target + (B.v < .3 ? B.thr * s.red * .1 : 0), lerp(15, 5, B.clu), dt); } B.free = free; // the gear bites: the crank is dragged to road speed and the bike nods
  if ((!S.manual || S.auto) && B.shift <= -.18) { const hold = B.thr < .1 ? clamp(-B.pitch * 6 - .2, 0, .5) : 0, climb = B.thr > .3 ? clamp(B.pitch * 1.2, 0, .12) : 0, up = s.red * (lerp(.52, .95, B.thr) + hold * .7), dn = s.red * (lerp(.27, .5, B.thr) + hold * .4 + climb); if (wheelR > up && B.gear < s.gears.length) shiftTo(B.gear + 1); else if (B.gear > 1 && wheelR < dn && B.v / (6.2832 * s.rr) * 60 * s.gears[B.gear - 2] < s.red * .93) shiftTo(B.gear - 1); }
  let F = 0; const lug = B.gear > 1 && wheelR < s.idle * 1.35 ? clamp(wheelR / (s.idle * 1.35), .3, 1) : 1; B.lug = free ? 0 : Math.max(B.thr > .2 ? 1 - lug : 0, B.stall); if (!free) F += torqueAt(B.rpm) * Math.pow(B.thr, 1.25) * G / s.rr * .88 * lug; if (wheelR > s.red && !B.dead) { F = Math.min(F, 0); if (B.thr > .5) B.rpm = s.red * (.965 + Math.random() * .035); } // rev limiter; pulling away in a high gear only makes the engine labour
  if (B.v > .4) F -= (1 - B.thr) * (.1 + .32 * B.rpm / s.red) * torqueAt(4000) * G / s.rr * (B.dead && !live() ? .75 : free ? .2 : 1);
  const wet = B.wet = inFord(), pt = B.patch, C = pt && PATCH[pt.type], mu = (C ? Math.min(grip(), C.mu + s.dirt * C.dirt) : grip()) * (S.auto ? 1 : .6 + .4 * Math.min(1, B.load)), lat = B.steer * B.v * B.v / 9.81 / mu; F = Math.min(F, m * 9.8 * .72 * mu); const over = free ? 0 : clamp((wheelR / s.red - 1.02) * 1.8, 0, 1); F -= over * m * 9.8 * .36 * mu; const roll = (wet ? .16 : B.kind === 4 ? .034 - s.dirt * .012 : B.kind === 3 ? .075 - s.dirt * .035 : B.kind === 2 ? .026 : .017) * m * 9.8 + (C ? C.drag * m * 9.8 : 0);
  F -= .5 * 1.06 * s.cda * B.v * Math.abs(B.v) + (Math.abs(B.v) > .05 ? Math.sign(B.v) * roll : 0); F -= m * 9.8 * Math.sin(B.pitch); const a1 = F / (m + 14 + (free ? 0 : s.inertia * G * G / (s.rr * s.rr))), a0 = a1 > 0 ? a1 * PACE : a1, br = B.brk * 8.3 * mu * Math.sqrt(Math.max(.2, 1 - (lat * .85) ** 2)); // spinning engine parts make the low gears slower than the torque alone suggests
  if (B.v > .25) B.v = Math.max(0, B.v + (a0 - br) * dt); else if (B.brk > .5) B.v = ease(B.v, -1.1, 3, dt); else if (B.thr < .05 || N || B.dead) B.v = ease(B.v, 0, 8, dt); else B.v += B.dead ? 0 : Math.max(0, a0 + 1) * dt; const acc = a0 - (B.v > .25 ? br : 0);
  // steering: the rider asks for a curve, the lean angle follows from speed
  const kc = B.input * maxCurve(Math.abs(B.v)) * (S.auto ? 1 : lerp(1, .8, clamp(B.v / 25, 0, 1))); B.steer = ease(B.steer, kc, S.auto ? 9 : lerp(8, 3.4, clamp(Math.abs(B.v) / 24, 0, 1)) * Math.pow(170 / s.kg, .6), dt); // a heavy or fast bike takes longer to lean over
  const use = Math.hypot(lat, B.v > 2 ? (B.brk > .05 ? br : Math.max(0, acc) * .8) / 9.81 / mu + over * .5 : 0); B.slip = clamp((B.slip || 0) + (use > 1 && B.v > 3.5 && !B.air ? (use - 1) * 2.4 : -1.7) * dt, 0, 1.1); if (B.slip > .22 && !B.warn) { B.warn = true; toast('Sliding! Straighten up and ease off.'); } if (B.slip < .05) B.warn = false; if (B.slip >= 1 && !S.auto) { B.slip = 0; return fall('You leaned too far and slid out', Math.sign(B.lean)); }
  B.yaw -= B.steer * B.v * dt / Math.max(1, use); if (!S.auto && B.v > 2) B.yaw += Math.sin((B.x - B.z) * 1.1) * Math.sin((B.x + B.z) * .37 + 2) * Math.min(2.2, B.rough) * .05 * Math.min(1, B.v / 9) * dt; B.lean = ease(B.lean, Math.atan(B.steer * B.v * B.v / 9.81) + B.steer * .05, 7, dt);
  B.x += Math.sin(B.yaw) * B.v * dt; B.z += Math.cos(B.yaw) * B.v * dt;
  // ground
  const u = sense(), h = s.base / 2, sx = Math.sin(B.yaw) * h, sz = Math.cos(B.yaw) * h, gf = world.surface(B.x + sx, B.z + sz), gr = world.surface(B.x - sx, B.z - sz), hf = gf.h, hr = gr.h, gy = (hf + hr) / 2;
  const rise = (gy - B.y) / dt; if (!B.air) { if (B.v > 7 && B.gv - rise > 1.1 && B.near && world.route[B.near.i]?.lip) { B.air = true; B.vy = B.gv * 1.25 + .3; } B.gv = ease(B.gv, clamp(rise, -4, 4), 14, dt); } // a jump throws the bike when the ground drops away faster than it was rising
  if (B.air || B.y > gy + .04 + Math.abs(B.v) * dt * .25) { B.vy -= 9.81 * dt; B.y += B.vy * dt; if (B.y <= gy) { const j = Math.min(3.2, -B.vy * .5); B.vf -= j * (B.air ? 1 : .3); B.vr -= j * (B.air ? 1 : .3); B.y = gy; B.vy = 0; if (B.air) { B.air = false; B.gv = B.gv0 = 0; } } } else { B.vy = clamp((gy - B.y) / dt, -3 - Math.abs(B.v) * .2, 5) * .8; B.y = gy; } B.pitch = ease(B.pitch, Math.atan2(hf - hr, s.base), B.air ? 1.6 : 11, dt);
  springs(dt, world.bumpAt(B.x + sx, B.z + sz, gf), world.bumpAt(B.x - sx, B.z - sz, gr), clamp(acc, -10, 6));
  skid(dt); if (B.crash > 0) return;
  if (B.bang) { const q = B.bang * (B.patch?.type === 'pothole' ? 1.35 : 1), side = Math.sin(B.x * 3.1 + B.z * 1.7) > 0 ? 1 : -1; B.bang = 0; if (!S.auto && B.v > 6) { B.slideV += side * Math.min(5, q * 2.4) * (1 + Math.abs(B.lean)); if (q * (1 + Math.abs(B.lean) * 1.5) > HARD) return fall(B.patch?.type === 'pothole' ? 'You hit the pothole too fast' : 'That bump threw you off', side, 'high'); } }
  if (!B.air && !world.trail) { if (!!gf.walk !== B.wf1) { B.wf1 = !!gf.walk; kerb(true, B.wf1); } if (B.crash > 0) return; if (!!gr.walk !== B.wr1) { B.wr1 = !!gr.walk; kerb(false, B.wr1); } }
  touchThings(dt); if (B.crash > 0) return;
  // walls, vehicles, map edge
  for (const o of [.62, -.5]) { const px = B.x + Math.sin(B.yaw) * o, pz = B.z + Math.cos(B.yaw) * o, w = world.walls(px, pz, .4); if (w) { const imp = -(Math.sin(B.yaw) * w.nx + Math.cos(B.yaw) * w.nz) * B.v; B.x += w.nx * w.depth; B.z += w.nz * w.depth; if (Math.abs(imp) > 8) { fall('You hit the wall', undefined, 'over'); B.v *= -.12; return; } if (Math.abs(imp) > .8) { B.v *= 1 - Math.min(.85, Math.abs(imp) * .16); if (Math.abs(imp) > 1.5) { sound.thud(Math.min(1, .3 + Math.abs(imp) * .1)); knock(Math.abs(imp) * .3); dust.burst(px, B.y + .5, pz, 5, 0xc0b6a4); } } const t = Math.sin(B.yaw) * w.nz - Math.cos(B.yaw) * w.nx; if (o > 0 && Math.abs(imp) < 6) B.yaw += Math.sign(t) * -.7 * dt * Math.min(4, Math.abs(B.v)); } }
  const c = traffic.hit(B.x, B.z, B.yaw); if (c) { const rel = Math.abs((Math.sin(B.yaw) * B.v - c.vx) * c.nx + (Math.cos(B.yaw) * B.v - c.vz) * c.nz); B.x += c.nx * c.depth; B.z += c.nz * c.depth; c.v.v *= .5; if (rel > 7) { sound.clank('metal', 1); c.v.v = 0; fall(c.v.t.cow ? 'You hit a cow' : 'You crashed into a vehicle', undefined, 'over'); B.v *= .12; return; } if (rel > 1) { sound.clank('metal', .8); knock(rel * .3); B.v *= .7; } }
  if (!S.auto) hitPerson(); if (B.crash > 0) return;
  const t = world.t; B.x = clamp(B.x, t.x0 + 500, t.x0 + t.w * t.step - 500); B.z = clamp(B.z, t.z0 + 500, t.z0 + t.h * t.step - 500);
  const km = Math.abs(B.v) * dt / 1000; S.odo += km; S.trip += km; S.fuel = Math.max(.04, S.fuel - km * (.6 + B.thr) / (s.kmpl * s.fuel));
}
// People are soft but heavy: at walking pace they are nudged aside, faster they go down, and above 18 km/h so do you
function hitPerson() {
  const fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), h = traffic.touch(B.x, B.z, fx, fz); if (!h) return; const v = Math.abs(B.v), dir = Math.sign(B.v) || 1, side = h.side;
  if (v < 1.8) { h.p.dodge += (h.p.dodge >= 0 ? 1 : -1) * .25; B.v *= .6; if (v > .5 && toastT <= 0) toast('Mind the people'); return; }
  traffic.topple(h.p, (fx * dir * .72 + fz * side * .22) * v, (fz * dir * .72 - fx * side * .22) * v); sound.clank('soft', Math.min(1, .45 + v * .06)); knock(.5 + v * .12, side); dust.burst(h.p.x, B.y + .3, h.p.z, Math.min(6, v | 0), 0xb0a48f);
  if (v > 5) { fall('You hit a person', -side, v > 9 ? 'over' : 'low'); B.v *= .6; } else { B.v *= .45; B.slideV += side * (.6 + v * .25); toast('You knocked somebody over. Slow down near people.'); }
}
function inFord() { const n = B.near; if (!world.trail || !n || n.d > n.w) return false; for (let k = -2; k <= 1; k++) if (world.route[n.i + k]?.ford) return true; return false; }
function fall(why = 'You dropped the bike', side = Math.random() < .5 ? -1 : 1, kind = 'low') { const v = Math.abs(B.v); B.crash = 9; B.flip = kind === 'over' ? .001 : 0; B.flipK = Math.min(.75, v * .05); bike.root.updateMatrixWorld(true); v1.copy(bike.eye); bike.body.localToWorld(v1); off.start(kind, v1, B.yaw + B.slide * .45, headP * .85 - .27, B.v, side || 1); B.fall = side || 1; B.spin = -B.fall * Math.min(3.2, .5 + v * .13); S.auto = false; B.slideV = 0; knock(1.5 + v * .06, B.fall); sound.thud(Math.min(1, .5 + v * .03)); toast(`${why}${v > 5 ? ` at ${Math.round(v * 3.6)} km/h` : ''}.`); }
// The rider's own way down, and the noise and sparks of the bike sliding on without them
const off = new Fall(scene), veil = document.createElement('div'); veil.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .4s;z-index:1'; document.body.prepend(veil); let veiled = false;
function thrown(dt) {
  const solid = (x, z) => world.walls(x, z, .35) || traffic.hit(x, z, off.yaw), g = world.surface(off.p.x, off.p.z), blow = off.step(dt, (x, z) => world.surface(x, z).h, solid, g.kind >= 3, B), v = Math.abs(B.v), road = B.kind < 3 && !B.patch;
  if (blow > .8) { sound.thud(Math.min(1, .3 + blow * .12)); knock(.4 + blow * .16, off.side * .6); dust.burst(off.p.x, g.h + .1, off.p.z, Math.min(10, 3 + blow | 0), 0xb0a48f); }
  if (B.flip > 0) { B.flip += dt / .75; if (B.flip >= 1) { B.flip = 0; sound.clank('metal', .9); dust.burst(B.x, B.y + .2, B.z, 8, 0xb0a48f); } }
  if (v > 2.5 && Math.random() < dt * v * 5) dust.burst(B.x - Math.cos(B.yaw) * B.fall * .35, B.y + .06, B.z + Math.sin(B.yaw) * B.fall * .35, 1, road && Math.random() < .7 ? 0xffb43c : 0xb0a48f); if (v > 4 && Math.random() < dt * 2.5) sound.clank('metal', .25 + v * .02);
  if (off.still > 0 && v < .5 && B.crash > 3.1) B.crash = 3.1; // everything has come to rest: sit up, look round, then on again
}
function respawn() { // back on the closest road, facing the way you were going
  const n = B.near; if (n && n.d < 40) { const r = world.route[n.i], o = r.w * .25 * B.dir; B.x = r.x + r.dz * o; B.z = r.z - r.dx * o; B.yaw = Math.atan2(r.dx * B.dir, r.dz * B.dir); }
  else if (world.trail) { const r = world.route[clamp(world.nearestIndex(B.x, B.z), 2, world.route.length - 3)]; B.x = r.x; B.z = r.z; B.yaw = Math.atan2(r.dx * B.dir, r.dz * B.dir); }
  else { let b = null, d = 1e9; for (const r of world.roads) for (let k = 1; k < r.p.length; k++) { const e = Math.hypot(r.p[k][0] - B.x, r.p[k][1] - B.z); if (e < d) { d = e; b = [r.p[k - 1], r.p[k]]; } } if (b) { const y = Math.atan2(b[1][0] - b[0][0], b[1][1] - b[0][1]); B.x = b[1][0]; B.z = b[1][1]; B.yaw = Math.cos(y - B.yaw) < 0 ? y + Math.PI : y; } } settle(Math.min(1, B.gear));
}

// ---- dust and splashes ----
let dust = null, things = null, haze = null, rays = null;
function makeDust() {
  const N = 110, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), inf = new Float32Array(N * 2), col = new Float32Array(N * 3), P = Array.from({ length: N }, () => ({ life: 0 })); let next = 0, owe = 0;
  for (const [k, a, n] of [['position', pos, 3], ['inf', inf, 2], ['tint', col, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 500 }, light: { value: 1 } }, vertexShader: 'attribute vec2 inf;attribute vec3 tint;uniform float px;varying float a;varying vec3 c;void main(){a=inf.y;c=tint;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(420.,inf.x*px/max(.3,-m.z));a*=smoothstep(.8,2.2,-m.z);}',
    fragmentShader: `uniform float light;varying float a;varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float k=a*pow(max(0.,1.-d*d),1.6);if(k<.004)discard;gl_FragColor=vec4(c*light,k);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const m = new THREE.Points(g, mat), c = new THREE.Color(), water = new THREE.Color(0xdfe8e6), soil = new THREE.Color(0xa08c6c); m.frustumCulled = false; scene.add(m);
  return { clear() { P.forEach(p => { p.life = 0; }); },
    burst(x, y, z, n, hex) { c.set(hex); for (let i = 0; i < n; i++) { const p = P[next = (next + 1) % N], a = Math.random() * 6.28, s = .6 + Math.random() * 1.8; Object.assign(p, { x, y, z, vx: Math.cos(a) * s + Math.sin(B.yaw) * B.v * .3, vy: 1 + Math.random() * 2, vz: Math.sin(a) * s + Math.cos(B.yaw) * B.v * .3, life: .5 + Math.random() * .4, wet: true, r: c.r, g: c.g, b: c.b }); p.full = p.life; } }, update(dt) {
    const v = Math.abs(B.v), loose = B.kind >= 3 || B.crash > 0 || ['gravel', 'sand', 'rocky', 'broken'].includes(B.patch?.type) || Math.abs(B.slide) > .25, wet = B.wet && S.mode === 'ride', on = S.mode === 'ride' && loose && v > 2.5 && B.y - world.surface(B.x, B.z).h < .15; owe = on ? owe + dt * (wet ? 90 : Math.min(48, v * 2.6 + B.thr * 10 + (B.brk > .3 ? 14 : 0))) : 0; if (world.trail) c.set(world.trail.pal.dust); else c.copy(soil);
    for (; owe >= 1; owe--) { const p = P[next = (next + 1) % N], fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), j = Math.random() - .5, front = wet && Math.random() < .5 ? .65 : -.7, side = wet ? Math.sign(j) * (1 + Math.random() * 1.6) : j; Object.assign(p, { x: B.x + fx * front + fz * j * .2, y: B.y + .08, z: B.z + fz * front - fx * j * .2, vx: fx * B.v * (wet ? .5 : .22) + fz * side, vy: wet ? 1.8 + Math.random() * 1.8 : .35 + Math.random() * .7, vz: fz * B.v * (wet ? .5 : .22) - fx * side, life: wet ? .55 : 1.5 + Math.random() * .8, wet }); p.full = p.life; const q = wet ? water : c; p.r = q.r; p.g = q.g; p.b = q.b; }
    P.forEach((p, i) => { p.life -= dt; if (p.life <= 0) { inf[i * 2 + 1] = 0; return; } const t = 1 - p.life / p.full, k = Math.exp(-dt * (p.wet ? .4 : 1.5)); p.vx *= k; p.vz *= k; if (p.wet) p.vy -= 9.8 * dt; else p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; pos.set([p.x, p.y, p.z], i * 3); col.set([p.r, p.g, p.b], i * 3); inf[i * 2] = p.wet ? .22 + t * .25 : .35 + t * 2; inf[i * 2 + 1] = (p.wet ? .75 : .5) * (1 - t) * Math.min(1, t * 9 + .3); });
    for (const k of ['position', 'inf', 'tint']) g.attributes[k].needsUpdate = true; mat.uniforms.px.value = renderer.domElement.height * cam.projectionMatrix.elements[5] / 2; mat.uniforms.light.value = 1.05 - night * .92;
  } };
}

// ---- cameras ----
let headY = 0, headP = 0, headN = 0, headR = 0, headT = 0, snap = true, shake = 0, fov = 62; const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function camera(dt, t) {
  const fx = Math.sin(B.yaw), fz = Math.cos(B.yaw); look.t -= dt; if (look.t < 0) { look.x = ease(look.x, 0, 3, dt); look.y = ease(look.y, 0, 3, dt); } const lx = look.x + (keys.KeyV ? Math.PI : 0);
  if (S.mode === 'menu') {
    const a = B.yaw + .75 + Math.sin(t * .12) * .55, wide = innerWidth > 900, R = wide ? 3.3 : 3.9; // walls are one-sided, so the camera may sit inside one
    v1.set(B.x + Math.sin(a) * R, B.y + 1.15, B.z + Math.cos(a) * R); cam.position.copy(v1); cam.lookAt(B.x, B.y + (wide ? .62 : .35), B.z); fov = 50; if (wide) { cam.setViewOffset(innerWidth, innerHeight, -innerWidth * .17, 0, innerWidth, innerHeight); } else cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .24, innerWidth, innerHeight);
  } else if (B.crash > 0 && off.on) { cam.clearViewOffset(); off.aim(cam); fov = ease(fov, 72, 3, dt);
  } else {
    cam.clearViewOffset(); bike.root.updateMatrixWorld(true); v1.copy(bike.eye); bike.body.localToWorld(v1);
    // A rider's neck and eyes soak up the small jolts: the bars move, the view stays calm
    const by = (B.uf + B.ur) / 2, nod = (B.uf - B.ur) / bike.spec.base; if (snap) { headY = by; headP = B.pitch; headN = nod; headR = B.lean; headT = B.steer * B.v; } headY = ease(headY, by, 7, dt); headP = ease(headP, B.pitch, 5, dt); headN = ease(headN, nod, 5, dt); headR = ease(headR, B.lean, 5.5, dt); headT = ease(headT, B.steer * B.v, 5, dt); v1.y += (headY - by) * .75 - jolt.y; cam.position.copy(v1); const yaw = B.yaw - lx - headT * .22 + (B.crash > 0 ? clamp(B.slide, -.8, .8) * .6 : B.slide * .45), p = headP * .85 - .27 - look.y + headN * .4; v2.set(v1.x + Math.sin(yaw) * Math.cos(p), v1.y + Math.sin(p), v1.z + Math.cos(yaw) * Math.cos(p)); cam.up.set(0, 1, 0); cam.lookAt(v2); cam.rotateZ(-headR * (B.crash > 0 ? .8 : .5)); fov = ease(fov, 68 + Math.min(10, B.v * .28), 3, dt);
  }
  // The shake is slow enough to read as movement at any frame rate
  shake = ease(shake, B.rough * Math.min(1, Math.abs(B.v) / 14) * .0008, 6, dt); if (S.mode === 'ride') { cam.rotateX((Math.sin(t * 13) + Math.sin(t * 19 + 2) * .6) * shake); cam.rotateZ(Math.sin(t * 11 + 1) * shake * .6); } settleHead(dt); if (S.mode !== 'menu') { cam.rotateX(jolt.p); cam.rotateZ(jolt.r); } cam.near = S.mode !== 'menu' ? .16 : .3; cam.fov = fov; cam.updateProjectionMatrix(); snap = false;
}
// A blow you feel: the head is thrown forward or sideways and springs back
const jolt = { p: 0, r: 0, vp: 0, vr: 0, y: 0 }; function knock(k, side = 0) { jolt.vp -= Math.min(1.5, k * .55); jolt.vr += side * Math.min(1.1, k * .4); }
function settleHead(dt) { for (const [q, v] of [['p', 'vp'], ['r', 'vr']]) { jolt[v] += (-jolt[q] * 420 - jolt[v] * 17) * dt; jolt[q] = clamp(jolt[q] + jolt[v] * dt, -.14, .14); } jolt.y = ease(jolt.y, 0, 9, dt); }

// ---- HUD ----
const lit = (k, on) => document.querySelector(`[data-act=${k}]`).setAttribute('aria-pressed', !!on); // a yellow button is one that is on
let toastT = 0; function toast(t) { $('toast').textContent = t; $('toast').className = 'on'; toastT = 2.6; }
let roadCache = [], rcx = 1e9, rcz = 1e9;
function drawMap(g, cx, cy, r, scale = .5, plain) {
  if (Math.hypot(B.x - rcx, B.z - rcz) > 60) { rcx = B.x; rcz = B.z; roadCache = world.roads.filter(q => q.p.some((p, i) => i % 6 === 0 && Math.abs(p[0] - rcx) < 420 && Math.abs(p[1] - rcz) < 420)); }
  const s = Math.sin(B.yaw), c = Math.cos(B.yaw), X = (x, z) => cx + (-(x - B.x) * c + (z - B.z) * s) * scale, Y = (x, z) => cy - ((x - B.x) * s + (z - B.z) * c) * scale; g.lineCap = g.lineJoin = 'round';
  for (const q of roadCache) { g.strokeStyle = plain ? '#5b6b78' : q.c === 0 ? '#ffffff9c' : '#ffffff66'; g.lineWidth = Math.max(1.4, q.w * scale * .8); g.beginPath(); q.p.forEach((p, i) => (i % 2 && i < q.p.length - 1) || (i ? g.lineTo(X(...p), Y(...p)) : g.moveTo(X(...p), Y(...p)))); g.stroke(); }
  const R = world.route, k = B.near ? B.near.i : world.nearestIndex(B.x, B.z), n = Math.ceil(r / scale / 4) + 30; g.strokeStyle = plain ? '#f0a53a' : '#ff4b55'; g.lineWidth = Math.max(4, 9 * scale); g.beginPath(); for (let i = Math.max(0, k - n), f = 1; i < Math.min(R.length, k + n); i += 2, f = 0) f ? g.moveTo(X(R[i].x, R[i].z), Y(R[i].x, R[i].z)) : g.lineTo(X(R[i].x, R[i].z), Y(R[i].x, R[i].z)); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - 11); g.lineTo(cx + 7.5, cy + 8); g.lineTo(cx, cy + 4); g.lineTo(cx - 7.5, cy + 8); g.fill();
}
function bendAhead() { if (!B.near) return { dist: '--', bend: 0 }; const R = world.route, k = B.near.i, d = B.dir; for (let j = 2; j < 130; j++) { const a = R[k + d * j], b = R[k + d * (j + 6)]; if (!a || !b) break; const t = (a.dx * b.dz - a.dz * b.dx); if (Math.abs(t) > .4) return { dist: Math.round(j * 4 / 10) * 10 + ' m', bend: t * d * d * 1.4 }; } return { dist: 'Straight', bend: 0 }; }
let hudT = 0, meterT = 0, place = ''; $('map').getContext('2d', { willReadFrequently: true });
function hud(dt, t) {
  toastT -= dt; if (toastT < 0) $('toast').className = ''; meterT -= dt; hudT -= dt;
  if (meterT < 0) {
    meterT = .06; const hr = { morning: 7, day: 12, evening: 17, night: 20 }[S.time], mn = Math.floor(t / 20) + 12, time = `${(hr + Math.floor(mn / 60) - 1) % 12 + 1}:${String(mn % 60).padStart(2, '0')}`; const bl = Math.sin(t * 9) > 0;
    const lit = S.mode === 'menu' || S.key, sw = S.sweep > 0 && Math.abs(B.v) < 1 ? Math.sin(Math.min(1, (1.25 - S.sweep) / 1.1) * Math.PI) : 0, dash = ['xpulse', 'duke', 'himalayan'].includes(S.bikeId); // key on: needles swing to the end and back
    bike.draw({ dark: lit ? 0 : dash ? .94 : .6, kmh: Math.max(Math.abs(B.v) * 3.6, sw * (S.bikeId === 'gt' ? 200 : 160)), rpm: Math.max(B.rpm, sw * bike.spec.red), gear: S.mode === 'menu' ? 0 : B.gear, fuel: S.fuel, odo: S.odo, trip: S.trip, time, high: S.lightOn && lit, left: lit && bl && B.input < -.35, right: lit && bl && B.input > .35, nav: bendAhead(), map: (g, x, y, r) => drawMap(g, x, y, r, .55, true) });
  }
  if (S.press > 0) S.press -= dt; if (S.sweep > 0) S.sweep -= dt;
  if (hudT < 0 && S.mode === 'ride') {
    hudT = .1; const g = $('map').getContext('2d'); g.clearRect(0, 0, 320, 320); drawMap(g, 160, 190, 160, .62); const n = world.placeAt(B.x, B.z); if (n && n !== place) { place = n; $('place').textContent = n; $('place').classList.remove('pop'); void $('place').offsetWidth; $('place').classList.add('pop'); }
    const gr = Math.round(Math.tan(B.pitch) * 100); $('alt').textContent = `${Math.round(B.y)} m above sea level` + (Math.abs(gr) > 2 ? `, ${Math.abs(gr)}% ${gr > 0 ? 'uphill' : 'downhill'}` : '') + (B.patch ? ', ' + PATCH[B.patch.type].name : '');
    const up = B.v / (6.2832 * bike.spec.rr) * 60 * (bike.spec.gears[B.gear - 1] || 0) / bike.spec.red, h = B.crash > 0 ? '' : !S.key ? tip('Turn the key: I', 'Turn the key: tap Key') : !S.run ? tip('Engine switch is off: K', 'Engine switch is off: tap Kill') : B.crank > 0 ? 'Starting' : B.dead ? (!S.manual ? 'Press the throttle to start' : B.gear > 1 && rpmIn(B.gear) < bike.spec.idle * .9 ? tip('Stalled: shift down to 1 (Q)', 'Stalled: tap Gear \u2212 down to 1') : tip('Start the engine: B', 'Start the engine: tap Start')) : S.manual && !S.auto ? (!B.gear ? tip('Neutral: E for first gear', 'Neutral: tap Gear + for first') : up > .86 && B.gear < bike.spec.gears.length ? tip('Shift up (E)', 'Shift up: Gear +') : B.gear > 1 && up < .24 ? tip('Shift down (Q)', 'Shift down: Gear \u2212') : '') : ''; if (h) $('shift').textContent = h; $('shift').className = h ? 'on' : ''; lit('KeyI', S.key); lit('KeyK', !S.run); lit('KeyF', S.auto); $('prog').style.setProperty('--p', B.near ? B.s / world.length * 100 : $('prog').style.getPropertyValue('--p')); if ((hudT += 0) && Math.random() < .02) store.set('odo', S.odo);
  }
}

// ---- controls ----
addEventListener('keydown', e => {
  if (S.mode === 'load') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && S.mode === 'ride') e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (S.mode === 'menu') return;
  if (e.code === 'Escape' || e.code === 'KeyP') return pause(S.mode === 'ride'); if (S.mode !== 'ride') return; act(e.code);
});
function gears(manual) { S.manual = manual; store.set('manual', manual); }
function act(c) {
  if (c === 'KeyE') { gears(true); shiftTo(B.gear + 1); } else if (c === 'KeyQ') { gears(true); shiftTo(B.gear - 1); } else if (c === 'KeyM') { gears(!S.manual); toast(S.manual ? 'Manual gears: E up, Q down, N below first' : 'Automatic gears'); }
  else if (c === 'KeyI') turnKey(); else if (c === 'KeyK') killSwitch(); else if (c === 'KeyB') starter();
  else if (c === 'KeyL') { S.lightOn = !S.lightOn; sound.tick(1.5, .5); } else if (c === 'KeyR') respawn(); else if (c === 'KeyT') { const k = Object.keys(TIMES); setTime(k[(k.indexOf(S.time) + 1) % 4]); toast(S.time[0].toUpperCase() + S.time.slice(1)); }
  else if (c === 'KeyF') { if (!live()) toast(S.key ? tip('The red engine switch is off. Press K.', 'The engine switch is off. Tap Kill.') : tip('Turn the key on first. Press I.', 'Turn the key on first. Tap Key.')); else if (B.near && B.near.d < 20) { S.auto = !S.auto; toast(S.auto ? 'Cruise on. Steer or brake to take over.' : 'Cruise off'); } else toast('Cruise works on the main road'); } else if (c === 'KeyN') { sound.mute(!sound.muted); toast(sound.muted ? 'Sound off' : 'Sound on'); }
}
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let drag = null; $('view').addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; $('view').setPointerCapture(e.pointerId); }); $('view').addEventListener('pointermove', e => { if (!drag) return; look.x = clamp(look.x + (e.clientX - drag[0]) * .006, -3.1, 3.1); look.y = clamp(look.y + (e.clientY - drag[1]) * .004, -.5, .7); look.t = 1.6; drag = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) $('view').addEventListener(n, () => { drag = null; });
document.querySelectorAll('[data-hold]').forEach(b => { const k = b.dataset.hold, on = v => e => { e.preventDefault(); k === 'h' ? keys.KeyH = !!v : touch[k] = v; }; b.addEventListener('pointerdown', on(1)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, on(0)); b.addEventListener('contextmenu', e => e.preventDefault()); });
document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => b.dataset.act === 'pause' ? pause(true) : act(b.dataset.act)));

// ---- menus ----
const pick = (host, items, cur, fn) => { host.replaceChildren(...items.map(([id, a, b]) => { const e = document.createElement('button'), s = document.createElement('strong'); s.textContent = a; e.append(s); if (b) { const i = document.createElement('span'); i.textContent = b; e.append(i); } (e.sync = () => e.setAttribute('aria-pressed', id === cur()))(); e.onclick = () => { fn(id); document.querySelectorAll('.pick button').forEach(c => c.sync()); }; return e; })); };
function menu() {
  pick($('bikes'), Object.entries(SPECS).map(([k, s]) => [k, s.name, s.maker]), () => S.bikeId, id => { setBike(id, 0); specs(); }); specs();
  for (const [h, off] of [['places', undefined], ['manang', 'manang'], ['trails', true]]) pick($(h), PLACES.filter(p => (REAL.has(p[5]) ? p[5] : p[5] && true) === off).map(p => [p[0], p[1], p[2]]), () => S.place, teleport); pick($('times'), Object.keys(TIMES).map(k => [k, k[0].toUpperCase() + k.slice(1)]), () => S.time, setTime);
}
function specs() {
  const s = SPECS[S.bikeId]; $('blurb').textContent = s.blurb; $('specs').replaceChildren(...[['Engine', s.cc + ' cc'], ['Power', s.power], ['Torque', s.torqueText], ['Weight', s.kg + ' kg'], ['Gears', s.gears.length], ['Suspension', `${s.sus.f * 1000}/${s.sus.r * 1000} mm`]].map(([a, b]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; d.append(dt, dd); return d; }));
  $('colors').replaceChildren(...s.colors.map(([n, c, a], i) => { const b = document.createElement('button'), h = v => '#' + v.toString(16).padStart(6, '0'); b.style.background = `linear-gradient(135deg, ${h(c)} 62%, ${h(a)} 62%)`; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', i === S.color); b.onclick = () => { setBike(S.bikeId, i); specs(); }; return b; }));
}
function mode(m) { S.mode = m; document.body.dataset.mode = m; }
function ride() { S.key = false; S.run = true; S.sweep = 0; settle(); sound.start(S.bikeId, SPECS[S.bikeId]); sound.a.resume(); mode('ride'); snap = true; place = ''; document.activeElement?.blur(); if (!store.get('seenGears', 0)) { store.set('seenGears', 1); $('help').classList.add('on'); setTimeout(() => $('help').classList.remove('on'), 9000); } }
function pause(p) { if (p) { mode('pause'); if (sound.on) sound.a.suspend(); store.set('odo', S.odo); $('resume').focus(); } else { if (sound.on) sound.a.resume(); mode('ride'); } }
$('ride').onclick = ride; $('resume').onclick = () => pause(false); $('garage').onclick = () => { S.key = false; S.run = true; settle(); S.auto = false; mode('menu'); menu(); }; document.addEventListener('visibilitychange', () => { if (document.hidden && S.mode === 'ride') pause(true); });

// ---- loop ----
let last = 0, frames = 0, ft = 0, simT = 0, avg = 1 / 60, owed = 0, radius = 640, pr = 1, resize = true;
// Help for slow computers: a shorter view and a smaller crowd, only while it really makes the game smoother. The picture itself always stays sharp.
const STEPS = [[640, 18], [500, 15], [500, 11], [380, 7]]; let level = 0, fps0 = 0, locked = false, good = 0, best = 0;
const topPr = () => Math.min(devicePixelRatio || 1, 1.25, Math.max(.7, Math.sqrt(3.1e6 / (innerWidth * innerHeight))));
// Between tall houses nothing beyond 500 m can be seen, so it is not drawn. Changes slowly, so it does not switch back and forth.
let packed = 0, inCity = false; function viewR(dt) { packed = ease(packed, world.urban(B.x, B.z) > 2 ? 1 : 0, .6, dt); if (packed > .75) inCity = true; else if (packed < .2) inCity = false; return inCity ? Math.min(radius, 500) : radius; }
function setLevel(n) { level = n; radius = STEPS[n][0]; traffic.crowd = STEPS[n][1]; good = 0; }
// Bolts, levers and brackets sit inside the shadow of bigger parts, so they need not be drawn into it
function slimShadow(root) { root.traverse(o => { if (!o.isMesh || !o.castShadow) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < .09) o.castShadow = false; }); }
function size() { pr = topPr(); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = farCam.aspect = innerWidth / innerHeight; resize = false; } addEventListener('resize', () => { resize = true; });
function place3D(dt) {
  const flip = B.crash > 0 && B.flip ? Math.sin(B.flip * Math.PI) * B.flipK : 0, r = bike.root; r.position.set(B.x, B.y + flip * .75, B.z); r.rotation.order = 'YXZ'; r.rotation.set(-B.pitch + flip, B.yaw + B.slide, S.mode === 'menu' ? -.16 : B.lean - (B.crash > 0 ? 0 : B.slide * .3) + (Math.abs(B.v) < .6 && !B.crash ? -.05 : 0)); const nod = (B.uf - B.ur) / bike.spec.base; bike.body.position.y = B.crash > 0 ? .12 : (B.uf + B.ur) / 2; bike.body.rotation.x = B.crash > 0 ? 0 : -nod; bike.susp(B.wf - B.uf, B.wr - B.ur);
  bike.steer.rotation.y = -clamp(Math.atan(B.steer * bike.spec.base) * 1.15 + (B.crash > 0 ? 0 : B.slide * .9), -.62, .62) + (S.mode === 'menu' ? .32 : 0); bike.frontWheel.rotation.x += B.v / bike.spec.fr * dt; bike.rearWheel.rotation.x += B.v / bike.spec.rr * dt; bike.frontWheel.rotation.x %= 6.2832; bike.rearWheel.rotation.x %= 6.2832;
  { // fingers and controls: slow riding keeps two fingers ready on the levers, on the open road the hand closes round the grip
    const C = bike.ctl, k = (n, v, r) => { C[n] = ease(C[n], v, r, dt || .001); }, ride = S.mode !== 'menu' && !(B.crash > 0), slow = Math.abs(B.v) < 6 && B.gear ? 1 : 0; k('clutch', ride ? B.clu || 0 : 0, 34); k('brake', ride ? Math.min(1, B.brk * 1.15) : 0, 26); k('thr', ride ? (B.shift > 0 ? B.thrE || 0 : B.thr) : 0, 20); k('left', ride && (B.clu > .03 || slow) ? 1 : 0, B.clu > .03 ? 30 : 5); k('right', ride && (B.brk > .03 || (slow && B.thr < .1)) ? 1 : 0, B.brk > .03 ? 26 : 6); k('foot', ride && B.shift > 0 ? (B.up ? 1 : -1) * Math.sin(Math.min(1, (1 - B.shift / B.shiftN) * 1.4) * Math.PI) : 0, 30); bike.squeeze();
  }
  const down = B.crash > 0 && off.on, home = down ? off.rig.body : bike.body; if (!down) off.on = false; if (rider.g.parent !== home) home.add(rider.g); if (veiled !== (down && B.crash < .45)) { veiled = !veiled; veil.style.opacity = veiled ? 1 : 0; }
  rider.g.visible = S.mode !== 'menu'; if (rider.g.visible) { r.updateMatrixWorld(true); if (down) { off.pose(); rider.pose(off.rig, .1); } else rider.pose(bike, clamp(.32 + B.v * .012 + B.pitch * 1.6, .12, .85)); }
  // Looking around, or lying on the road: show the whole bike
  if (S.mode !== 'menu' && saddle.bike !== bike) saddle.prep(bike, rider); saddle.show(S.mode !== 'menu' && !(B.crash > 0) && !keys.KeyV && Math.abs(look.x) < .2 && Math.abs(look.y) < .12);
  { const q = bike.turn ||= { k: S.key ? 1 : 0, r: S.run ? 1 : 0, p: 0 }; q.k = ease(q.k, S.key ? 1 : 0, 16, dt || .001); q.r = ease(q.r, S.run ? 1 : 0, 34, dt || .001); q.p = ease(q.p, S.press > 0 ? 1 : 0, 34, dt || .001); bike.turns(q.k, q.r, q.p); }
  const power = S.mode === 'menu' || S.key, lamp = S.lightOn && power, dip = B.crank > 0 ? .45 : 1; // the starter pulls the lights down
  { const town = !world?.trail && B.x > -9000; bike.light.intensity = lamp ? (14 + night * night * (town ? 115 : 290)) * dip : 0; bike.light.penumbra = town ? 1 : .6; bike.light.angle = town ? .62 : .5; } // under street lamps the beam is weaker and has no hard edge
  bike.mat.lamp.emissiveIntensity = lamp ? 2.6 * dip : .35; bike.mat.tail.emissiveIntensity = !power ? .05 : B.brk > .1 ? 3 : .4 + night;
  const wink = power && S.mode !== 'menu' && performance.now() % 700 < 380; bike.mat.blinkL.emissiveIntensity = wink && B.input < -.35 ? 3 : 0; bike.mat.blinkR.emissiveIntensity = wink && B.input > .35 ? 3 : 0;
  bike.stand.rotation.x += ((S.mode === 'menu' ? 0 : 1.42) - bike.stand.rotation.x) * Math.min(1, dt * 6);
}
function frame(now) {
  requestAnimationFrame(frame); let raw = (now - last) / 1000 || .016;
  // Nobody is playing in this window: do not take power from the one that is in use
  if (!document.hasFocus() && !S.auto && (S.mode !== 'ride' || (Math.abs(B.v) < .3 && B.thr < .05)) && raw < .12) return;
  last = now; const lone = raw > .11; if (raw > .25) { raw = avg; owed = 0; }
  // Screens deliver frames unevenly. Move the world by an even amount each time and settle the difference little by little.
  avg += (raw - avg) * .1; owed += raw; const dt = clamp(avg + (owed - avg) * .25, .004, .07); owed = clamp(owed - dt, -.05, .1); simT += dt;
  if (resize) size(); // resizing wipes the picture, so it happens just before a new one is drawn
  tick(dt, simT); render(simT);
  if (lone) return; frames++; ft += raw; if (ft > 2) { const fps = S.fps = frames / ft; frames = ft = 0; if (S.mode === 'ride' && !world.queue.length && document.visibilityState === 'visible' && document.hasFocus()) tune(fps); }
}
function tune(fps) {
  if (locked) return;
  if (fps < 50) { if (!level) fps0 = fps; else if (best && level === best - 1) { setLevel(best); locked = true; return; } if (level < 3) setLevel(level + 1); else { locked = true; if (fps < fps0 * 1.12) setLevel(0); } } // no gain at all: the screen itself is capped, so keep the long view
  else if (level && fps > 57 && ++good > 12 && !best) { best = level; setLevel(level - 1); } // room to spare for a while: try one step further, once
}
function tick(dt, t) {
  breathe(dt);
  if (S.mode === 'ride') { controls(dt); const n = Math.ceil(dt / .012); for (let i = 0; i < n; i++) step(dt / n); lookAhead(); } if (S.mode !== 'pause') traffic.update(S.mode === 'ride' ? dt : Math.min(dt, .02), { x: B.x, z: B.z, s: B.near ? B.s : traffic.lastS ?? 0, on: !!B.near && B.near.d < 12, v: B.v, dir: B.dir, off: B.near?.off ?? 99, horn: !!keys.KeyH && S.key, fallen: B.crash > 0 && off.on ? off.p : null, menu: S.mode === 'menu' }); traffic.lastS = B.s;
  world.update(B.x, B.z, viewR(dt), S.mode === 'ride' ? Math.abs(B.v) > 2 ? 3 : 8 : 14); if (S.mode !== 'pause') { things.gather(world, B.x, B.z, dt); things.update(dt); } place3D(dt); camera(dt, t); dust.update(S.mode === 'pause' ? 0 : dt); hud(dt, t); skyU.t.value = t;
  let bell = 0; for (const p of world.temples) { const d = Math.hypot(p[0] - B.x, p[1] - B.z); if (d < 60) bell = Math.max(bell, 1 - d / 60); } sound.update(dt, { rpm: B.rpm, thr: B.cut > 0 ? 0 : B.shift > 0 || B.free ? B.thrE || 0 : B.thr, over: B.rpm / bike.spec.red, clu: B.clu || 0, v: B.v, kind: B.kind, city: clamp(world.urban(B.x, B.z) / 10, 0, 1), horn: keys.KeyH && S.key && S.mode === 'ride', bell, slip: B.crash > 0 ? Math.min(1, Math.abs(B.v) / 6) : Math.max(B.slip, Math.min(1, Math.abs(B.slide) * 2)), off: B.crash > 0 || B.dead });
}
const sx = new THREE.Vector3(), sy = new THREE.Vector3(), sc = new THREE.Vector3();
function render(t) {
  // Move the shadow map in whole texels as seen from the sun, or every shadow edge crawls while riding
  const d = skyU.sunD.value, q = 84 / 1536; sx.set(0, 1, 0).cross(d).normalize(); sy.copy(d).cross(sx); sc.set(B.x + Math.sin(B.yaw) * 14, B.y, B.z + Math.cos(B.yaw) * 14);
  const a = Math.round(sc.dot(sx) / q) * q, b = Math.round(sc.dot(sy) / q) * q, e = Math.round(sc.dot(d)); sun.target.position.set(0, 0, 0).addScaledVector(sx, a).addScaledVector(sy, b).addScaledVector(d, e); sun.position.copy(sun.target.position).addScaledVector(d, 210);
  farCam.position.set(0, 0, 0); farCam.quaternion.copy(cam.quaternion); farCam.projectionMatrix.copy(cam.projectionMatrix); { const e = farCam.projectionMatrix.elements, n = 300, f = 400000; e[10] = -(f + n) / (f - n); e[14] = -2 * f * n / (f - n); farCam.projectionMatrixInverse.copy(farCam.projectionMatrix).invert(); } himal.position.set(-cam.position.x, -cam.position.y, -cam.position.z);
  cityLight.update(world, cam.position.x, cam.position.z, B.y, night);
  renderer.clear(); renderer.render(farScene, farCam); renderer.clearDepth(); renderer.render(scene, cam);
  { const near = world.trail || B.x < -9000, k = near && !night ? ({ morning: .5, evening: .75 }[S.time] || 0) * [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]].reduce((s, [a, b]) => s + (world.isForest(B.x + a, B.z + b) ? .2 : 0), 0) * (world.trail?.pal.arid ? 0 : 1) : 0, u = rays.u; u.amt.value += (k - u.amt.value) * .02; u.y0.value += (cam.position.y - 1.2 - u.y0.value) * (Math.abs(cam.position.y - u.y0.value) > 20 ? 1 : .05); rays.m.visible = u.amt.value > .01; }
  haze.u.px.value = renderer.domElement.height * cam.projectionMatrix.elements[5] / 2; haze.u.amt.value = world.trail ? 1 : .8;
  // Puddles: in town always, elsewhere only near wet tarmac or a stream
  if (t - wetT > 1 || t < wetT) { wetT = t; wetN = B.x > -9000 && !world.trail || !!world.trail && !world.trail.real || world.patches.some(p => p.type === 'wet' && Math.abs(p.s - B.s) < 70); }
  const rest = S.mode === 'menu' || B.crash > 0 || mirrors.wait > 0; pools.update(wetN, cam, world, bike.root, world.surface(B.x + Math.sin(B.yaw) * 6, B.z + Math.cos(B.yaw) * 6).h, rest);
  mirrors.update(S.mode !== 'menu' && !(B.crash > 0), world, bike.root, B.x, B.y, B.z, B.yaw, B.lean);
}

// Graphics programs are compiled side by side while the town is still being built, not one by one in the first picture
const warm = () => { renderer.compile(farScene, farCam); renderer.compile(scene, cam); };
async function boot(saved) {
  let quiet; sound.hold = new Promise(r => { quiet = r; }); // engine recordings wait until the menu is up
  setTimeout(sculpt, 0); setTimeout(picture, 0); const res = await window.early?.world || await fetch('world.json'); let shown = 0, turn = false; const photos = loadPhotos(k => { shown = k; if (turn) $('bar').style.width = 50 + k * 12 + '%'; }); photos.catch(() => {}); if (!res.ok) throw new Error('world.json ' + res.status); const rd = res.body.getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; $('bar').style.width = Math.min(50, got / 1.49e6 * 50) + '%'; $('lt').textContent = `Loading the map: ${(got / 1e6).toFixed(1)} MB`; }
  const data = JSON.parse(await new Blob(parts).text()), town = new World(data, scene, true); /* the map is laid out while photographs are still on their way */ try { await Promise.race([Promise.all([document.fonts.load('700 38px "Baloo 2"', 'नेपाल Aa'), document.fonts.load('600 30px "Saira Condensed"')]), new Promise(r => setTimeout(r, 2500))]); } catch { /* system fonts are fine */ }
  $('lt').textContent = 'Loading the photographs'; turn = true; $('bar').style.width = 50 + shown * 12 + '%'; await photos; skyU.pho.value = tex.sky; $('lt').textContent = 'Building Kathmandu'; await breath(20); world = maps.kathmandu = town; town.dress(); world.buildFar(); dust = makeDust(); haze = motes(scene, skyU); rays = shafts(scene, skyU); things = new Things(scene, world.mat.plain); buildHimal(data.far); rider = buildRider(); traffic = new Traffic(world, scene); traffic.landed = q => { sound.thud(.45); dust.burst(q.x, B.y + .15, q.z, 4, 0xb0a48f); }; setBike(S.bikeId, S.color); setTime(saved?.time || 'morning'); await teleport(PLACES.some(p => p[0] === saved?.place) ? saved.place : 'asan'); if (saved?.B && S.place === saved.place) { Object.assign(B, saved.B); settle(); }
  // The streets around the bike first; blocks farther than 200 m are filled in behind the menu
  size(); let total = 0, built = 99; for (;;) { world.update(B.x, B.z, 420, 60); const near = world.queue.filter(c => c.d <= 200), left = near.length; if (left <= built - 5 || (!left && built)) { built = left; warm(); } total = Math.max(total, left); $('bar').style.width = 62 + 38 * (1 - left / (total || 1)) + '%'; if (!left) break; await breath(); }
  $('lt').textContent = 'Preparing the view'; await Promise.race([Promise.all([renderer.compileAsync(farScene, farCam), renderer.compileAsync(scene, cam)]), new Promise(r => setTimeout(r, 15000))]);
  menu(); mode('menu'); tick(.016, 0); render(0); last = performance.now(); requestAnimationFrame(frame); setTimeout(quiet, 400); // the first picture is drawn at once: animation frames wait while the page is out of sight
}
window.claude?.hot?.snapshot?.(() => ({ time: S.time, place: S.place, B: { x: B.x, z: B.z, yaw: B.yaw } }));
const start = d => boot(d && d.B ? d : null).catch(e => { console.error(e); $('lt').textContent = 'The game could not start: ' + e.message; }); window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
// For testing from the console
window.__ride = { off,  get bike() { return bike; }, get rider() { return rider; }, B, S, keys, tick, render, teleport, setBike, setTime, act, ride, get world() { return world; }, get traffic() { return traffic; }, renderer, get radius() { return radius; }, get pr() { return pr; }, get level() { return level; }, get things() { return things; }, saddle, mirrors, pools, sun, probe, sound, look, setLevel, cam };
