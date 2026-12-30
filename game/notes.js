// Engine notes and gearbox noises, worked out sample by sample. Every bike is described by how its engine and pipe behave:
// tau = length of one exhaust pulse (ms), pipe = pipe length (m) and how strongly pulses bounce back in it, mute = how dull the silencer is (Hz),
// ring = notes the silencer and body favour [Hz, sharpness, boost], drive = bark, air = rush of gas, odd = unevenness between beats,
// beats = when each cylinder fires within two turns of the crank, tick = valve gear [loudness, Hz], whine = gear whine [loudness, teeth]
// thump = the body of each beat: a knock that falls from one note to a lower one [Hz, Hz, seconds, loudness]; crack = sharp edge of the beat [Hz, seconds, loudness]
// lope = how strong each beat is in turn, honk = the intake's own note, louder with speed [Hz, sharpness, loudness], cut = no bass below this,
// open = how muffled it is on a closed and an open throttle (Hz), mech = loudness of the engine's moving parts
export const VOICE = {
  // Long, slow, separate "dug dug dug": deep and round, hardly any hiss
  classic: { tau: 3.4, pipe: [1.7, .5], mute: 760, ring: [[82, 2.4, .8], [185, 2.2, 1], [310, 2, .5]], drive: 1.2, air: .1, odd: .16, beats: [0], lope: [1, .72, .94, .66], thump: [260, 98, .046, 3], crack: [340, .014, .8], honk: [240, 2, .15], cut: 30, open: [700, 2100], mech: .45, tick: [.4, 1900], whine: [.02, 19], lo: 165, gain: 1.22 },
  // The same engine through a short, free pipe: a tight, barking "dhup dhup"
  hunter: { tau: 1.7, pipe: [.9, .55], mute: 2100, ring: [[215, 2.4, 1], [480, 2.6, 1.5], [820, 2, .6]], drive: 2.8, air: .35, odd: .1, beats: [0], lope: [1, .88], thump: [300, 135, .022, 1.1], crack: [780, .012, 1.2], honk: [500, 2.5, .4], cut: 70, open: [1500, 4600], mech: .8, tick: [.35, 3100], whine: [.05, 21], lo: 215, gain: 1.15 },
  // Small, light and high: a thin, quick "put-put" that turns into a buzz
  xpulse: { tau: .7, pipe: [.5, .4], mute: 4600, ring: [[800, 2.6, .8], [1700, 2.6, 1.5], [3000, 2, 1.1]], drive: 2.4, air: .5, odd: .06, beats: [0], lope: [1], thump: [520, 340, .009, .5], crack: [2300, .006, 1.4], honk: [1250, 3, .7], cut: 210, open: [3200, 9000], mech: 1.7, tick: [.7, 4700], whine: [.09, 27], lo: 350, gain: .8 },
  // Modern water-cooled single: a dense, hard growl with a loud intake and gear whine
  himalayan: { tau: 1.1, pipe: [.75, .6], mute: 3000, ring: [[300, 3, .6], [930, 3.4, 1.8], [1900, 2.4, 1]], drive: 5.5, air: 1.1, odd: .08, beats: [0], lope: [1, .93], thump: [230, 125, .018, .7], crack: [1500, .022, 1], honk: [950, 4, 1.9], cut: 110, open: [2100, 7000], mech: 1.4, tick: [.35, 3700], whine: [.34, 31], lo: 265, gain: .95 },
  // Small and high-revving with a short pipe: a dry, raspy snarl
  duke: { tau: .85, pipe: [.35, .65], mute: 3800, ring: [[420, 3, .9], [1350, 3.2, 1.7], [2400, 2.4, .8]], drive: 4, air: .7, odd: .05, beats: [0], lope: [1], thump: [340, 190, .012, .8], crack: [1900, .009, 1.1], honk: [760, 3.5, 1.1], cut: 140, open: [2600, 8200], mech: 1.3, tick: [.5, 4200], whine: [.16, 29], lo: 300, gain: .9 },
  // Two cylinders firing unevenly: a galloping burble that smooths into a full, singing roar
  gt: { tau: 2, pipe: [1.25, .45], mute: 1500, ring: [[125, 2.4, 1], [350, 3, 1.4], [580, 3.4, 1.2]], drive: 1.5, air: .16, odd: .05, beats: [0, .375], lope: [1], thump: [205, 112, .026, 1.3], crack: [620, .01, .4], honk: [520, 5, 1.6], cut: 50, open: [1200, 4200], mech: .5, tick: [.3, 3300], whine: [.05, 25], lo: 240, gain: 1.4 },
};
const reson = (f, q, sr) => { const w = 6.28319 * f / sr, r = Math.exp(-w / (2 * q)), a = 2 * r * Math.cos(w), b = -r * r, g = (1 - r * r) / 2; let y1 = 0, y2 = 0, x1 = 0, x2 = 0; return x => { const y = g * (x - x2) + a * y1 + b * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
const level = (d, want) => { let s = 0, m = 0; for (const v of d) s += v * v; s = want / Math.sqrt(s / d.length || 1); for (let i = 0; i < d.length; i++) { d[i] = Math.tanh(d[i] * s * .45) / .45; m = Math.max(m, Math.abs(d[i])); } return d; };

// A loop of the exhaust at one engine speed. The sound runs round the loop twice, so the end flows into the start.
export function exhaust(v, rpm, sr, secs = 1.5) {
  const per = 120 / rpm, n = Math.max(3, Math.round(secs / per / 4)) * 4, len = Math.round(n * per * sr), src = new Float32Array(len), body = new Float32Array(len), tau = v.tau / 1000 * (.55 + .45 * Math.min(1.3, 2600 / rpm)), slow = Math.min(1, 1500 / rpm);
  for (let k = 0; k < n; k++) v.beats.forEach((bt, c) => { // one beat: gas bursts out, then a weaker pull as the pipe empties
    const s = (k + bt + (Math.random() - .5) * v.odd * .16 * slow) * per * sr, amp = v.lope[k % v.lope.length] ** (.4 + slow * .8) * (1 + (Math.random() - .5) * 2 * v.odd * (.5 + slow)) * (c ? .8 : 1), m = Math.round(tau * 9 * sr);
    for (let i = 0; i < m; i++) { const t = i / sr / tau, p = 1.6 * (1 - Math.exp(-t * 9)) * Math.exp(-t * 1.15) - .4 * (t / 3) * Math.exp(1 - t / 3); src[(Math.round(s) + i + len) % len] += amp * (p + (Math.random() * 2 - 1) * v.air * 2.6 * t * Math.exp(1 - t)); }
    // the body of the beat, and its sharp edge
    const [f0, f1, d0, g] = v.thump, d = Math.min(d0, per * .42 / v.beats.length), [cf, cd, cg] = v.crack, at0 = Math.round(s) + len; let ph = 0, n1 = 0, n2 = 0; const w = 6.28319 * cf / sr, R = Math.exp(-w / 3), A2 = 2 * R * Math.cos(w);
    for (let i = 0, e = Math.min(len, Math.round(d * 7 * sr)); i < e; i++) { const t = i / sr; ph += 6.28319 * (f1 + (f0 - f1) * Math.exp(-t / .012)) / sr; body[(at0 + i) % len] += amp * g * .55 * (1 - Math.exp(-t / .0012)) * Math.exp(-t / d) * (Math.sin(ph) + .55 * Math.sin(ph * 2 + .4) + .3 * Math.sin(ph * 3 + 1)); }
    for (let i = 0, e = Math.min(len, Math.round(cd * 7 * sr)); i < e; i++) { const t = i / sr, x = (Math.random() * 2 - 1) * Math.exp(-t / cd) * (1 - Math.exp(-t / .0004)), y = (1 - R) * 2.2 * x + A2 * n1 - R * R * n2; n2 = n1; n1 = y; body[(at0 + i) % len] += amp * cg * y; }
  });
  const D = Math.max(2, Math.round(v.pipe[0] * 2 / 480 * sr)), line = new Float32Array(D), rings = v.ring.map(([f, q, g]) => [reson(f, q, sr), g * 2.4]), kf = 1 - Math.exp(-6.28319 * v.mute / sr), kb = 1 - Math.exp(-6.28319 * 1400 / sr), kh = Math.exp(-6.28319 * v.cut / sr), honk = reson(v.honk[0], v.honk[1], sr), hg = v.honk[2] * 3 * Math.min(1.4, rpm / 4500), half = Math.round(per * sr * .5), out = new Float32Array(len), kr = 1 - Math.exp(-6.28319 * 900 / sr);
  let at = 0, back = 0, a = 0, b = 0, h = 0, last = 0, deep = 0;
  for (let round = 0; round < 2; round++) for (let i = 0; i < len; i++) { back += (line[at] - back) * kb; const x = src[i] - back * v.pipe[1]; line[at] = x; at = (at + 1) % D; let y = Math.tanh(x * v.drive) / v.drive; const dry = y; for (const [r, g] of rings) y += r(dry) * g; a += (y - a) * kf; b += (a - b) * kf; h = kh * (h + b - last); last = b; deep += (h - deep) * kr; const o = honk(src[(i + half) % len] - src[(i + half + len - 1) % len] * .6) * hg; if (round) out[i] = h * .5 + (h - deep) * 1.1 + body[i] + o; } // a pipe end throws out its upper notes best
  return level(out, .2);
}
// Valve gear, chain and gear whine, for one engine speed; it is then simply played faster or slower
export function clatter(v, rpm, sr) {
  const per = 120 / rpm, n = 40, len = Math.round(n * per * sr), src = new Float32Array(len), out = new Float32Array(len), hits = v.beats.flatMap(b => [b + .31, b + .56]);
  for (let k = 0; k < n; k++) for (const h of hits) { const s = Math.round((k + h % 1 + (Math.random() - .5) * .006) * per * sr), g = .6 + Math.random() * .5; for (let i = 0; i < sr * .0014; i++) src[(s + i) % len] += (Math.random() * 2 - 1) * g; }
  const R = [[v.tick[1], 9], [v.tick[1] * 1.63, 11], [v.tick[1] * .47, 7]].map(([f, q]) => reson(f, q, sr)), teeth = Math.round(v.whine[1] * n * 2); let e = 0; for (const x of src) e = Math.max(e, Math.abs(x));
  for (let round = 0; round < 2; round++) for (let i = 0; i < len; i++) { const y = (R[0](src[i]) + R[1](src[i]) * .7 + R[2](src[i]) * .8) * 6 * v.tick[0], w = i / len * 6.28319; if (round) out[i] = y + v.whine[0] * (Math.sin(w * teeth) + .4 * Math.sin(w * teeth * 2 + 1)) * (.8 + .2 * Math.sin(w * n * 2)); }
  return out;
}
// Metal parts knocking together. hits: [seconds, force, hardness 0-1]; notes: [Hz, seconds it rings, loudness]
export function knock(hits, notes, sr, secs = .3, hiss = 0) {
  const out = new Float32Array(Math.round(secs * sr)); for (const [t0, g, hard] of hits) { const s = Math.round(t0 * sr); let y = 0; for (let i = 0; s + i < out.length; i++) { const t = i / sr; let v = 0; for (const [f, d, a] of notes) v += Math.sin(6.28319 * f * t + f) * a * Math.exp(-t * 6 / d) * (f > 1000 ? hard : 1); y += ((Math.random() * 2 - 1) - y) * (.15 + hard * .7); v += y * (1.1 * Math.exp(-t * 420) + hiss * Math.exp(-t * 26)); out[s + i] += v * g * Math.min(1, i / (sr * .0005)); } }
  let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] *= .9 / m * Math.min(1, (out.length - i) / (sr * .01)); return out;
}
// Gearbox noises. lo is the depth of the bike's gearbox: heavy on the Classic, light on the Xpulse.
export function box(v, sr) {
  const b = v.lo, body = [[b, .1, 1], [b * 1.72, .075, .75], [b * 2.9, .05, .5]], steel = [[b * 6.1, .035, .35], [b * 9.7, .025, .28], [b * 15.3, .018, .2]];
  return {
    up: knock([[0, .28, 1], [.042, 1, .75]], [...body.map(([f, d, a]) => [f * 1.18, d * .75, a]), ...steel], sr, .2), // a short, tight snick
    down: knock([[0, .3, .8], [.05, 1, .5], [.088, .5, .35]], [...body.map(([f, d, a]) => [f * .88, d * 1.25, a]), ...steel.map(([f, d, a]) => [f, d, a * .7])], sr, .28), // a heavier double clunk
    first: knock([[0, .3, .8], [.055, 1, .6], [.1, .42, .5], [.15, .2, .7]], [[b * .6, .16, 1.2], ...body, ...steel], sr, .36), // neutral into first: the whole drive takes up its slack
    neutral: knock([[0, .5, .9], [.035, .55, .6]], [...body.map(([f, d, a]) => [f * 1.35, d * .5, a * .7]), ...steel], sr, .16),
    pull: knock([[0, .5, .9], [.028, .28, .8], [.062, .8, .35]], [[b * 1.9, .03, .5], [1650, .02, .4], [3300, .012, .35]], sr, .16, .22), // lever, cable, then the plates let go
    grab: knock([[0, .7, .15], [.045, .4, .7]], [[b * .8, .07, 1], [b * 1.5, .05, .5], [1500, .014, .16]], sr, .2, .4), // plates rub and take hold, lever returns
  };
}
