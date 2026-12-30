// All sound is synthesised: each bike's own engine and gearbox, wind, tyres, horn, birds and temple bells.
import { VOICE, exhaust, clatter, box } from './notes.js';
export class Sound {
  constructor() { this.on = false; this.muted = false; }
  start(id, spec) {
    if (this.on) { this.bike(id, spec); return; }
    const A = this.a = new (window.AudioContext || window.webkitAudioContext)(); this.on = true;
    this.out = A.createGain(); this.out.gain.value = this.muted ? 0 : .8; const c = A.createDynamicsCompressor(); c.threshold.value = -7; c.knee.value = 6; c.ratio.value = 14; c.attack.value = .002; c.release.value = .09; this.out.connect(c); c.connect(A.destination);
    this.lp = A.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .8; this.eg = A.createGain(); this.lp.connect(this.eg); this.mg = A.createGain(); this.mg.gain.value = 0; this.mg.connect(this.out); this.eg.connect(this.out);
    const nb = this.nb = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const noise = (type, f, q) => { const s = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.out); s.start(0, Math.random() * 3); return { fl, g }; };
    this.wind = noise('bandpass', 500, .5); this.tyre = noise('lowpass', 300, .4); this.town = noise('bandpass', 260, .7);
    this.hornG = A.createGain(); this.hornG.gain.value = 0; const hf = A.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 1300; hf.Q.value = .6; hf.connect(this.hornG); this.hornG.connect(this.out); for (const f of [415, 523]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(hf); o.start(); }
    this.next = 4; this.nextBell = 5; this.bike(id, spec);
  }
  // Each bike has five recordings from idle to the red line. The two nearest are mixed, so the pipe keeps its own ring at any speed.
  // They are made one at a time between frames, starting as soon as a bike is picked, so nothing freezes.
  make(id, spec) {
    this.sets ||= {}; if (this.sets[id]) return this.sets[id]; const v = VOICE[id], sr = 44100, r0 = spec.idle * .95, q = (spec.red / r0) ** .25, k = this.sets[id] = { rpm: [0, 1, 2, 3, 4].map(i => r0 * q ** i), loops: [], ok: false }, buf = d => { const b = new AudioBuffer({ length: d.length, sampleRate: sr, numberOfChannels: 1 }); b.copyToChannel(d, 0); return b; };
    const jobs = [...k.rpm.map((r, i) => () => { k.loops[i] = buf(exhaust(v, r, sr)); }), () => { k.mech = buf(clatter(v, 3000, sr)); }, () => { k.box = Object.fromEntries(Object.entries(box(v, sr)).map(([n, d]) => [n, buf(d)])); }];
    const next = () => { jobs.shift()(); if (jobs.length) setTimeout(next, 30); else { k.ok = true; k.then?.(); } }; (this.hold || Promise.resolve()).then(() => setTimeout(next, 60)); return k;
  }
  bike(id, spec) {
    this.tone = spec.tone; const k = this.make(id, spec); if (!this.on || this.id === id) return; const go = () => { if (this.want !== id || this.id === id) return; this.id = id; this.v = VOICE[id]; this.down = 0; this.k = k; const A = this.a;
      for (const o of this.run || []) { o.src.stop(); o.g.disconnect(); } const play = (b, to) => { const src = A.createBufferSource(), g = A.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(to); src.start(); return { src, g }; };
      this.eng = k.loops.map(b => play(b, this.lp)); this.mech = play(k.mech, this.mg); this.mech.g.gain.value = 1; this.run = [...this.eng, this.mech]; };
    this.want = id; if (k.ok) go(); else k.then = go;
  }
  hit(name, g = 1, delay = 0) { if (!this.on || !this.k) return; const A = this.a, b = A.createBufferSource(), v = A.createGain(); b.buffer = this.k.box[name]; b.playbackRate.value = .96 + Math.random() * .08; v.gain.value = g; b.connect(v); v.connect(this.out); b.start(A.currentTime + delay); }
  set(p, v, k = .05) { p.setTargetAtTime(v, this.a.currentTime, k); }
  update(dt, s) { // s = {rpm, thr, v, kind, city, horn, bell, off}
    if (!this.on || !this.k) return; const k = s.off ? 0 : 1, R = this.k.rpm, p = Math.max(0, Math.min(3.999, Math.log(Math.max(300, s.rpm) / R[0]) / Math.log(R[1] / R[0]))), n = p | 0, f = (p - n) * 1.5708;
    this.eng.forEach((o, i) => { this.set(o.src.playbackRate, s.rpm / R[i], .022); this.set(o.g.gain, i === n ? Math.cos(f) : i === n + 1 ? Math.sin(f) : 0, .03); }); this.set(this.mech.src.playbackRate, s.rpm / 3000, .022); this.set(this.mg.gain, k * this.v.mech * (.045 + Math.min(1, s.over) * .075) * (1 - (s.clu || 0) * .25));
    if (s.clu > .5 && !this.down) { this.down = 1; this.hit('pull', .42); } else if (s.clu < .3 && this.down) { this.down = 0; this.hit('grab', .36); }
    this.set(this.lp.frequency, this.v.open[0] + (this.v.open[1] - this.v.open[0]) * Math.min(1, s.thr * .75 + Math.min(1, s.over) * .35)); this.load = (this.load || 0) + (s.thr - (this.load || 0)) * Math.min(1, dt * 14); this.set(this.eg.gain, k * this.v.gain * (.62 + this.load * .5 + Math.min(1, s.over) * .22), .03); if (k && s.thr < .04 && s.over > .42 && Math.random() < dt * (s.over - .3) * 16) this.pop(s.over); // closed throttle: unburnt fuel crackles in the pipe
    const v = Math.abs(s.v);
    this.set(this.wind.g.gain, Math.min(.4, v * v * .00034) * 1.35); this.set(this.wind.fl.frequency, 300 + v * 24); this.set(this.tyre.g.gain, Math.min(.35, v * (s.kind >= 3 ? .02 : s.kind === 2 ? .012 : .004) + (s.slip || 0) * .3)); this.set(this.town.g.gain, s.city * .025); this.set(this.hornG.gain, s.horn ? .3 : 0, .012);
    if ((this.next -= dt) < 0) { this.next = 1.5 + Math.random() * 6; if (s.city < .5 && v < 22) this.chirp(); } if ((this.nextBell -= dt) < 0) { this.nextBell = 5 + Math.random() * 9; if (s.bell) this.bell(s.bell); }
  }
  chirp() { const A = this.a, n = 2 + Math.random() * 4 | 0, f = 2400 + Math.random() * 1900; for (let i = 0; i < n; i++) { const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + i * .13; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.3, t + .05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + .015); g.gain.exponentialRampToValueAtTime(.0004, t + .09); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + .1); } }
  bell(a) { const A = this.a, t = A.currentTime; [[620, 1], [1240, .5], [1705, .4], [2480, .2]].forEach(([f, g0], i) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.045 * g0 * a, t); g.gain.exponentialRampToValueAtTime(.0002, t + 3.2 - i * .6); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 3.3); }); }
  starter() { if (!this.on) return; const A = this.a, t = A.currentTime, o = A.createOscillator(), l = A.createOscillator(), lg = A.createGain(), f = A.createBiquadFilter(), g = A.createGain(); o.type = 'sawtooth'; o.frequency.value = 96 + this.tone * 32; l.frequency.value = 9; lg.gain.value = 26; l.connect(lg); lg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16, t + .04); g.gain.setValueAtTime(.16, t + .66); g.gain.linearRampToValueAtTime(.0001, t + .78); o.connect(f); f.connect(g); g.connect(this.out); for (const q of [o, l]) { q.start(t); q.stop(t + .8); } }
  thud(k = 1) { if (!this.on) return; const A = this.a, o = A.createOscillator(), g = A.createGain(), t = A.currentTime; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(35, t + .25); g.gain.setValueAtTime(.8 * k, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + .42); }
  // Something was hit: a dull knock plus the ring of what it is made of
  clank(kind, k = 1) { if (!this.on) return; const A = this.a, t = A.currentTime, L = { metal: [[520, .5], [1310, .35], [2240, .2]], plastic: [[240, .12], [610, .08]], clay: [[900, .09], [1900, .12], [3100, .07]], wood: [[180, .1], [420, .07]], soft: [[95, .12]] }[kind] || [[120, .1]]; this.thud(.35 * k); for (const [f, d] of L) { const o = A.createOscillator(), g = A.createGain(); o.type = kind === 'metal' ? 'triangle' : 'square'; o.frequency.setValueAtTime(f * (.93 + Math.random() * .14), t); g.gain.setValueAtTime((kind === 'metal' ? .16 : .1) * k, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .02); } }
  pop(k) { const A = this.a, t = A.currentTime, b = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), l = .05 + Math.random() * .06; b.buffer = this.nb; f.type = 'bandpass'; f.frequency.value = (170 + Math.random() * 260) * this.tone; f.Q.value = 1.1; g.gain.setValueAtTime(Math.min(.5, .22 + k * .25) * (.5 + Math.random() * .6), t); g.gain.exponentialRampToValueAtTime(.001, t + l); b.connect(f); f.connect(g); g.connect(this.out); b.start(t, Math.random() * 2, l + .02); }
  // The gear lever: from and to are gears, 0 is neutral. The box answers just after the clutch has opened.
  gear(from, to) { if (!to) this.hit('neutral', .42, .05); else if (!from) this.hit('first', .85, .06); else if (to > from) this.hit('up', .8, .075); else this.hit('down', .85, .065); }
  mute(m) { this.muted = m; if (this.on) this.set(this.out.gain, m ? 0 : .8); }
}
