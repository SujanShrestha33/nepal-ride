// Years of use on the bikes: chipped edges, scratches, faded tops, oil and dust in the gaps, mud low down, rust and heat-tinted pipes.
// Gaps, edges and height are worked out once per bike and stored in its corners, so riding pays for two picture look-ups and no extra passes.
import * as THREE from 'three';
import { rng } from './geo.js';

// One repeating picture: r soft blotches, g fine specks, b scratches, a dried water drops
let pic; export const picture = () => {
  if (pic) return pic; const S = 512, r = rng(63), o = new Uint8Array(S * S * 4), f = new Float32Array(S * S);
  const layer = (n, k) => { const L = Float32Array.from({ length: n * n }, r), s = n / S; for (let y = 0; y < S; y++) { const v = y * s, j = v | 0, b = v - j, B = b * b * (3 - 2 * b), j0 = j % n * n, j1 = (j + 1) % n * n; for (let x = 0; x < S; x++) { const u = x * s, i = u | 0, a = u - i, A = a * a * (3 - 2 * a), i1 = (i + 1) % n; f[y * S + x] += k * ((L[j0 + i] * (1 - A) + L[j0 + i1] * A) * (1 - B) + (L[j1 + i] * (1 - A) + L[j1 + i1] * A) * B); } } };
  layer(5, .34); layer(11, .27); layer(27, .19); layer(64, .12); layer(150, .08);
  for (let i = 0; i < S * S; i++) { o[i * 4] = Math.max(0, Math.min(255, (f[i] - .5) * 420 + 128)); o[i * 4 + 1] = 90 + r() * 76 + (r() < .02 ? 80 : 0); }
  const dot = (x, y, c, v) => { const i = (((y | 0) % S + S) % S * S + ((x | 0) % S + S) % S) * 4 + c; o[i] = Math.max(o[i], v); };
  for (let n = 0; n < 330; n++) { let x = r() * S, y = r() * S, a = r() < .6 ? r() * .5 - .25 : r() * 6.283; const l = 10 + r() * r() * 190, v = 70 + r() * 185, d = (r() - .5) * .012; for (let i = 0; i < l; i++) { const e = Math.min(1, i / 9, (l - i) / 9) * v; dot(x, y, 2, e); dot(x, y + 1, 2, e * .4); x += Math.cos(a); y += Math.sin(a); a += d; } }
  for (let n = 0; n < 150; n++) { const x = r() * S, y = r() * S, R = 2 + r() * r() * 11, v = 90 + r() * 150; for (let j = -R - 1; j <= R + 1; j++) for (let i = -R - 1; i <= R + 1; i++) { const d = Math.hypot(i, j) / R; if (d < 1.1) dot(x + i, y + j, 3, v * (d > .72 ? 1 - Math.abs(d - .9) * 4 : .22)); } }
  pic = new THREE.DataTexture(o, S, S); pic.wrapS = pic.wrapT = THREE.RepeatWrapping; pic.generateMipmaps = true; pic.minFilter = THREE.LinearMipmapLinearFilter; pic.magFilter = THREE.LinearFilter; pic.anisotropy = 2; pic.needsUpdate = true; return pic;
};

const HEAD = 'varying vec3 wP,wN,wA;', V4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) });
// edge: chipped edges, grime: oil in the gaps, mud, scr: scratches, fade: sun on top, rust, heat: tint on hot pipes, spots: dried drops, dull: colour taken out, bare: what shows under the paint [r, g, b, metal]
export function weather(mat, { edge = 0, grime = 0, mud = 0, scr = 0, fade = 0, rust = 0, heat = 0, spots = 0, dull = 0, bare = [.5, .49, .47, .9], soil = [.2, .16, .115] } = {}) {
  const u = { wT: { value: picture() }, w1: V4(edge, grime, mud, scr), w2: V4(fade, rust, heat, spots), wB: V4(...bare), wS: V4(...soil, dull) };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 use;${HEAD}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;wN=normal;wA=use;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}uniform sampler2D wT;uniform vec4 w1,w2,wB,wS;float coatK=1.,gapK=1.;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 o=abs(wN);vec2 a=o.y>.62?wP.xz:o.x>o.z?wP.zy:wP.xy;vec4 f=texture2D(wT,a*3.1),g=texture2D(wT,a*.87+.41);vec3 c=diffuseColor.rgb;float ro=roughnessFactor,me=metalnessFactor,gap=wA.x,L=dot(c,vec3(.3,.59,.11));
      c=mix(c,vec3(L*.45),wS.w);c*=mix(1.,.5+.62*g.r+.1*f.g,me);float top=smoothstep(.35,.95,wN.y);c=mix(c,vec3(L)*.4+c*.72+.012,w2.x*top*(.45+.8*g.r));
      float s=max(f.b,g.b*.4)*w1.w;c=mix(c,c*1.3+.03,s*.6);ro+=s*.16;
      float d=f.a*w2.w*(.35+.65*top);c=mix(c,vec3(.42,.4,.37),d*.17*(1.-gap));ro+=d*.2;
      float ch=smoothstep(.6,.66,wA.y*w1.x*.62+f.r*.3+g.r*.18+(f.g-.45)*.12);c=mix(c,wB.rgb*(.65+.7*f.g),ch);me=mix(me,wB.a,ch);ro=mix(ro,.45,ch);
      float h=0.;if(w2.z>0.){float t=wP.z,k=(f.r-.5)*.05,e=smoothstep(.34,.12,abs(t+.02+k)),q=clamp((t+.36+k)/.6,0.,1.);vec3 r=mix(vec3(.34,.3,.42),vec3(.16,.2,.4),smoothstep(.1,.3,q));r=mix(r,vec3(.3,.15,.33),smoothstep(.3,.46,q));r=mix(r,vec3(.5,.33,.14),smoothstep(.46,.68,q));r=mix(r,vec3(.52,.47,.4),smoothstep(.75,1.,q));h=w2.z*e;c=mix(c,r,h);me=mix(me,.92,h);ro=mix(ro,.34,h);float so=smoothstep(-.5,-.75,t)*w2.z;c*=1.-so*.45;ro=mix(ro,.8,so*.5);}
      float ru=smoothstep(.6,.86,f.r*.5+g.r*.38+gap*.3+wA.y*.14)*w2.y;c=mix(c,mix(vec3(.15,.05,.018),vec3(.3,.12,.04),f.g),ru);me*=1.-ru*.9;ro=mix(ro,.9,ru);
      float gr=smoothstep(.22,.85,gap*1.15+(f.r-.5)*.5)*w1.y;c=mix(c,vec3(.022,.018,.014),gr*.8);me*=1.-gr*.7;ro=mix(ro,mix(.5,.85,g.r),gr);
      float du=wA.z*(.25+.5*g.r),m=smoothstep(.62,.82,wA.z*.62+(g.r-.5)*.75+(f.r-.5)*.35+gap*.12)*w1.z;c=mix(c,wS.rgb*.9,clamp(du*w1.z*.5,0.,.6));c=mix(c,wS.rgb*(.55+.75*f.r),m*.93);me*=1.-max(m,du*w1.z*.5);ro=mix(ro,.95,max(m,du*w1.z*.6));
      coatK=(1.-ch)*(1.-m)*(1.-gr*.7)*(1.-ru);gapK=1.-gap*.78;diffuseColor.rgb=c;roughnessFactor=clamp(ro,.05,1.);metalnessFactor=me;
      float H=m*.0009-ch*.0003+(f.r*.5+f.g*.1)*(m*.0012+ru*.0005)-s*.00012;vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),R1=cross(py,normal),R2=cross(normal,px);float D=dot(px,R1);normal=normalize(abs(D)*normal-sign(D)*(dFdx(H)*R1+dFdy(H)*R2)+normal*1e-12);}`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=coatK;\n#endif')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=gapK;reflectedLight.indirectSpecular*=gapK*gapK;reflectedLight.directDiffuse*=.45+.55*gapK;reflectedLight.directSpecular*=gapK;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=gapK;\n#endif');
  }; mat.customProgramCacheKey = () => 'wear'; return mat;
}

// Works out for every corner of the bike: how deep it sits between other parts, how sharp the edge is, and how near the ground (wheels turn, so they count as low all round).
export function survey(root, wheels) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), C = .022, NX = 52, NY = 66, NZ = 112, full = new Uint8Array(NX * NY * NZ), M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), list = [];
  const cell = (x, y, z) => { const i = (x / C + NX / 2) | 0, j = (y / C + 2) | 0, k = (z / C + NZ / 2) | 0; return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? -1 : (i * NY + j) * NZ + k; };
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.material.transparent || !o.geometry.attributes.normal) return; const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, c = p.count, P = new Float32Array(c * 3), N = new Float32Array(c * 3), ix = g.index?.array, v = new THREE.Vector3(); M.multiplyMatrices(inv, o.matrixWorld); N3.getNormalMatrix(M);
    for (let i = 0; i < c; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(N3).normalize().toArray(N, i * 3); }
    let low = false; for (let q = o; q; q = q.parent) if (wheels.includes(q)) low = true;
    const T = ix ? ix.length : c; for (let t = 0; t < T; t += 3) { const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, d = (ix ? ix[t + 2] : t + 2) * 3, l = Math.max(Math.abs(P[a] - P[b]) + Math.abs(P[a + 1] - P[b + 1]) + Math.abs(P[a + 2] - P[b + 2]), Math.abs(P[a] - P[d]) + Math.abs(P[a + 1] - P[d + 1]) + Math.abs(P[a + 2] - P[d + 2])), s = Math.min(12, Math.ceil(l / C)); for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const u = i / s || 0, w = j / s || 0, e = 1 - u - w, q = cell(P[a] * e + P[b] * u + P[d] * w, P[a + 1] * e + P[b + 1] * u + P[d + 1] * w, P[a + 2] * e + P[b + 2] * u + P[d + 2] * w); if (q >= 0) full[q] = 1; } }
    list.push({ g, P, N, ix, c, T, low }); });
  const D = []; for (let i = 0; i < 13; i++) { const y = 1 - (i + .5) / 6.5, r = Math.sqrt(1 - y * y), a = i * 2.39996; D.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  for (const { g, P, N, ix, c, T, low } of list) {
    const out = new Float32Array(c * 3), at = new Map(), id = new Int32Array(c), S = []; // corners at one place are one: S = sum of normals, count, curve
    for (let i = 0; i < c; i++) { const k = Math.round(P[i * 3] * 4000) * 73856093 ^ Math.round(P[i * 3 + 1] * 4000) * 19349663 ^ Math.round(P[i * 3 + 2] * 4000) * 83492791; let q = at.get(k); if (q === undefined) { at.set(k, q = S.length); S.push([0, 0, 0, 0, 0, 0]); } id[i] = q; const s = S[q]; s[0] += N[i * 3]; s[1] += N[i * 3 + 1]; s[2] += N[i * 3 + 2]; s[3]++; }
    for (let t = 0; t < T; t++) { const a = ix ? ix[t] : t, e = t % 3 === 2 ? t - 2 : t + 1, b = ix ? ix[e] : e; let l = 0, k = 0; for (let q = 0; q < 3; q++) { const d = P[b * 3 + q] - P[a * 3 + q]; l += d * d; k += (N[b * 3 + q] - N[a * 3 + q]) * d; } if (l > 1e-9) for (const w of [S[id[a]], S[id[b]]]) { w[4] = Math.max(w[4], Math.min(300, k / l)); } }
    for (const s of S) { s[5] = Math.max(Math.min(1, Math.max(0, (1 - Math.hypot(s[0], s[1], s[2]) / s[3]) * 9 - .1)), Math.min(1, Math.max(0, (s[4] - 45) / 160))); let nx = s[0], ny = s[1], nz = s[2]; const l = Math.hypot(nx, ny, nz) || 1; s[0] = nx / l; s[1] = ny / l; s[2] = nz / l; s[4] = -1; }
    for (let i = 0; i < c; i++) {
      const s = S[id[i]], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], d = N[i * 3 + 2]; let hit = 0, all = 0;
      for (const [p, q, r] of D) { const w = p * a + q * b + r * d; if (w < .3) continue; all += w; for (let t = 2; t < 7; t++) { const k = cell(x + a * .012 + p * t * C, y + b * .012 + q * t * C, z + d * .012 + r * t * C); if (k >= 0 && full[k]) { hit += w * (1 - (t - 2) / 7); break; } } }
      out[i * 3] = Math.min(1, Math.max(0, hit / (all || 1) * 1.25 - .12)); out[i * 3 + 1] = s[5] * (1 - out[i * 3] * .6); out[i * 3 + 2] = low ? .74 : Math.max(0, Math.min(1, (.72 - y) / .5));
    }
    g.setAttribute('use', new THREE.BufferAttribute(out, 3));
  }
}

// How each bike has lived: a share of every kind of wear, and the soil it was ridden through
const LIFE = {
  hunter: { edge: 1, grime: .95, mud: .5, rust: .8, fade: .6 }, classic: { edge: .8, grime: .8, mud: .42, rust: .8, fade: .45 }, gt: { edge: .7, grime: .75, mud: .3, rust: .5, fade: .35 }, duke: { edge: .75, grime: .8, mud: .38, rust: .45, fade: .4 },
  himalayan: { edge: 1, grime: .9, mud: 1, rust: .6, fade: .5, soil: [.27, .125, .062] }, xpulse: { edge: 1, grime: 1, mud: .95, rust: .85, fade: .65, soil: [.21, .15, .095] },
};
const KIND = {
  paint: { edge: 1, grime: .6, mud: .7, scr: .5, fade: .8, spots: .16, dull: .25 }, black: { edge: .72, grime: 1, mud: .8, scr: .5, fade: .3, spots: .2, rust: .25 }, plastic: { edge: .6, grime: .8, mud: .85, scr: 1, fade: 1, spots: .25, bare: [.17, .17, .17, 0] },
  satin: { edge: .7, grime: .9, mud: .8, scr: .4, rust: .15 }, engine: { edge: .7, grime: 1.1, mud: .5, scr: .3, spots: .4 }, chrome: { grime: .7, mud: .5, scr: .3, spots: .4, rust: .3 }, spoke: { grime: .5, mud: .7, rust: 1.15 }, disc: { grime: .4, mud: .3, scr: .8, rust: 1 }, tube: { edge: .4, grime: .8, mud: .7, scr: .5, fade: .4, dull: .25 }, alu: { grime: .9, mud: .5, scr: .5, spots: .6 }, steel: { grime: .9, mud: .6, scr: .4, rust: .55 },
  brass: { grime: 1.1, mud: .45, rust: .9 }, tyre: { mud: 1, scr: .3 }, rubber: { edge: .3, grime: .5, mud: .7, bare: [.09, .09, .088, 0] }, pipe: { heat: 1, grime: .6, mud: .6, scr: .3, spots: .8, rust: .35 }, seat: { edge: .75, grime: .7, mud: .15, scr: 1, fade: .7, spots: .3, bare: [.2, .165, .13, 0] }, pit: { edge: .42, grime: .5, scr: .55, spots: .5 }, spring: { grime: .9, mud: .7, rust: .3, dull: .25, edge: .4 },
};
const OF = { paint: 'paint', second: 'paint', line: 'paint', coat: 'paint', frame: 'tube', tailbox: 'paint', black: 'black', plastic: 'plastic', mshell: 'plastic', satin: 'satin', rim: 'satin', arm: 'satin', engine: 'engine', chrome: 'chrome', spoke: 'spoke', disc: 'disc', alu: 'alu', steel: 'steel', gold: 'steel', brass: 'brass', tyre: 'tyre', rubber: 'rubber', exh: 'pipe', header: 'pipe', pipe: 'pipe', seat: 'seat', cast: 'pit', bar: 'pit', spring: 'spring' };
export function age(id, mat, root, wheels) {
  const L = LIFE[id], done = new Set(); for (const [k, m] of Object.entries(mat)) { const w = KIND[OF[k]]; if (!w || done.has(m)) continue; done.add(m); const o = { ...w, soil: L.soil }; for (const q of ['edge', 'grime', 'mud', 'rust', 'fade']) if (o[q]) o[q] *= L[q]; if (k === 'exh') o.heat = .62; weather(m, o); }
  survey(root, wheels);
}
