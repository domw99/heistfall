// All sound is synthesised, so there is nothing to download.
let A = null, out, mus, noiseBuf, next = 0, beat = 0, P = 1; const MUS = .27;
export const snd = { mute: false, on: false, speed: 0, disco: false };
export function wake() {
  if (A) { if (A.state === 'suspended') A.resume(); return; }
  try { A = new AudioContext(); } catch { return; }
  const lim = A.createDynamicsCompressor(), trim = A.createGain(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .12; trim.gain.value = .77; /* undoes the make-up gain browsers add */ lim.connect(trim).connect(A.destination); out = A.createGain(); out.gain.value = snd.mute ? 0 : .5; out.connect(lim); mus = A.createGain(); mus.gain.value = MUS; mus.connect(out);
  noiseBuf = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setMute(m) { snd.mute = m; if (A) out.gain.setTargetAtTime(m ? 0 : .5, A.currentTime, .01); }
function tone(f, t, { to = f, type = 'square', v = .2, at = 0, dst = out } = {}) { const o = A.createOscillator(), g = A.createGain(), s = A.currentTime + at; o.type = type; o.frequency.setValueAtTime(f * P, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to * P), s + t); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .004); g.gain.exponentialRampToValueAtTime(.001, s + t); if (type === 'square' || type === 'sawtooth') { const q = A.createBiquadFilter(); q.frequency.value = Math.max(f, to) * 2 + 500; q.Q.value = .5; o.connect(q).connect(g); } else o.connect(g); g.connect(dst); o.start(s); o.stop(s + t + .02); }
function noise(t, f, { v = .3, to = f, type = 'lowpass', at = 0, dst = out } = {}) { const n = A.createBufferSource(), q = A.createBiquadFilter(), g = A.createGain(), s = A.currentTime + at; n.buffer = noiseBuf; n.loop = true; q.type = type; q.frequency.setValueAtTime(f * P, s); q.frequency.exponentialRampToValueAtTime(Math.max(30, to * P), s + t); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .004); g.gain.exponentialRampToValueAtTime(.001, s + t); n.connect(q).connect(g).connect(dst); n.start(s, Math.random()); n.stop(s + t); }
const FX = {
  jump: v => tone(300, .13, { to: 620, v: .11 * v }), wall: v => tone(360, .13, { to: 760, v: .11 * v }), flip: v => { tone(430, .16, { to: 980, v: .1 * v }); }, boing: v => { tone(160, .4, { to: 720, type: 'sine', v: .4 * v }); tone(330, .3, { to: 1200, type: 'triangle', v: .15 * v }); },
  land: v => { noise(.08, 500, { v: .2 * v }); tone(130, .08, { to: 60, type: 'sine', v: .15 * v }); }, thump: v => { noise(.16, 320, { v: .5 * v }); tone(110, .15, { to: 45, type: 'sine', v: .4 * v }); }, dash: v => noise(.2, 700, { to: 3600, type: 'bandpass', v: .5 * v }),
  get: (v, n = 0) => { const f = 520 * 2 ** (n / 12 * 2); tone(f, .08, { v: .12 * v }); tone(f * 1.5, .12, { v: .12 * v, at: .06 }); },
  hit: v => { noise(.14, 1500, { v: .5 * v }); tone(240, .3, { to: 60, type: 'sawtooth', v: .26 * v }); tone(900, .1, { to: 200, v: .1 * v }); },
  throw: v => noise(.15, 1600, { to: 500, type: 'bandpass', v: .4 * v }), bank: (v, n = 1) => { for (let i = 0; i < Math.min(10, n + 3); i++) tone([523, 659, 784, 1047, 1319][i % 5] * (1 + (i / 5 | 0)), .16, { type: 'triangle', v: .25 * v, at: i * .05 }); noise(.35, 7000, { type: 'highpass', v: .12 * v }); },
  pup: v => [440, 554, 659, 880].forEach((f, i) => tone(f, .13, { v: .13 * v, at: i * .05 })), pop: v => { tone(900, .09, { to: 200, type: 'sine', v: .5 * v }); noise(.05, 3000, { v: .3 * v }); },
  honk: v => { for (const a of [0, .16]) { tone(330, .13, { to: 270, type: 'sawtooth', v: .25 * v, at: a }); tone(470, .13, { to: 390, v: .12 * v, at: a }); } }, fart: v => { tone(120, .32, { to: 62, type: 'sawtooth', v: .35 * v }); tone(131, .3, { to: 70, v: .14 * v }); }, bell: v => tone(1900, .7, { type: 'sine', v: .2 * v }), spook: v => tone(300, .9, { to: 640, type: 'sine', v: .2 * v }),
  boom: v => { noise(.9, 1100, { to: 50, v: 1 * v }); tone(130, .7, { to: 28, type: 'sine', v: .9 * v }); }, thud: v => { noise(.17, 260, { v: .7 * v }); tone(85, .18, { to: 38, type: 'sine', v: .6 * v }); },
  creak: v => tone(75 + Math.random() * 50, .9, { to: 130, type: 'sawtooth', v: .07 * v }), out: v => { noise(.8, 400, { to: 5000, type: 'bandpass', v: .4 * v }); [523, 784, 1047].forEach((f, i) => tone(f, .3, { type: 'triangle', v: .2 * v, at: i * .1 })); },
  alarm: v => { for (let i = 0; i < 4; i++) tone(i % 2 ? 660 : 880, .17, { v: .13 * v, at: i * .18 }); }, tick: v => tone(1100, .05, { v: .1 * v }), go: v => tone(880, .4, { v: .16 * v }),
  crash: v => { noise(2.6, 2600, { to: 40, v: 1.4 * v }); tone(90, 1.8, { to: 22, type: 'sine', v: 1.2 * v }); for (let i = 0; i < 12; i++) noise(.1, 3000 + Math.random() * 4000, { type: 'highpass', v: .3 * v, at: .2 + Math.random() * 1.4 }); },
  step: v => { noise(.05, 900 + Math.random() * 500, { v: .16 * v }); tone(95 + Math.random() * 25, .05, { to: 60, type: 'sine', v: .22 * v }); }, grab: v => { noise(.07, 1400, { type: 'bandpass', v: .3 * v }); tone(150, .06, { to: 90, type: 'sine', v: .2 * v }); }, vault: v => { noise(.18, 900, { to: 2600, type: 'bandpass', v: .3 * v }); tone(140, .07, { to: 80, type: 'sine', v: .25 * v }); },
  roll: v => { noise(.35, 500, { to: 180, v: .4 * v }); tone(120, .2, { to: 60, type: 'sine', v: .3 * v }); }, slide: v => noise(.25, 1800, { to: 700, type: 'bandpass', v: .3 * v }), hook: v => { noise(.12, 3000, { to: 900, type: 'bandpass', v: .5 * v }); tone(1400, .1, { to: 500, v: .07 * v }); tone(900, .05, { type: 'triangle', v: .2 * v, at: .1 }); }, unhook: v => noise(.1, 1200, { to: 3500, type: 'bandpass', v: .22 * v }), zip: v => tone(500, .2, { to: 1100, type: 'triangle', v: .16 * v }),
  glass: v => { noise(.25, 5200, { type: 'highpass', v: .5 * v }); for (let i = 0; i < 9; i++) tone(2200 + Math.random() * 3800, .09, { type: 'sine', v: .09 * v, at: Math.random() * .4 }); }, smash: v => { noise(.3, 1500, { to: 160, v: .85 * v }); tone(120, .2, { to: 45, type: 'sine', v: .7 * v }); for (let i = 0; i < 5; i++) noise(.05, 900 + Math.random() * 1200, { type: 'bandpass', v: .3 * v, at: .1 + Math.random() * .35 }); },
  crack: v => { for (let i = 0; i < 6; i++) noise(.03, 1400 + Math.random() * 2600, { type: 'bandpass', v: .7 * v, at: i * .07 + Math.random() * .05 }); tone(60, .7, { to: 42, type: 'sawtooth', v: .13 * v }); }, collapse: v => { noise(1.1, 900, { to: 70, v: 1 * v }); tone(75, .7, { to: 28, type: 'sine', v: .8 * v }); for (let i = 0; i < 9; i++) noise(.07, 500 + Math.random() * 900, { type: 'bandpass', v: .4 * v, at: .15 + Math.random() * .8 }); },
  whistle: v => tone(1500, 1.3, { to: 320, type: 'sine', v: .28 * v }), piano: v => { for (const f of [65, 98, 131, 139, 196, 208, 277, 370, 415, 622]) tone(f, 1.7, { type: 'triangle', v: .2 * v, at: Math.random() * .05 }); noise(.5, 900, { v: .8 * v }); tone(48, .4, { to: 25, type: 'sine', v: 1 * v }); },
  stomp: v => { tone(62, .24, { to: 26, type: 'sine', v: 1.1 * v }); noise(.14, 210, { v: .8 * v }); }, heart: v => { tone(58, .12, { to: 38, type: 'triangle', v: .8 * v }); tone(52, .13, { to: 34, type: 'triangle', v: .6 * v, at: .19 }); }, sting: v => { for (const f of [311, 330, 466]) tone(f, .9, { to: f * 1.03, type: 'sawtooth', v: .11 * v }); tone(55, .9, { to: 40, type: 'sawtooth', v: .3 * v }); },
  boss: v => { [98, 92, 87, 82].forEach((f, i) => { tone(f, .5, { type: 'sawtooth', v: .28 * v, at: i * .38 }); tone(f * 1.5, .5, { v: .08 * v, at: i * .38 }); }); tone(41, 1.8, { to: 30, type: 'sine', v: .9 * v }); }, laugh: v => { for (let i = 0; i < 5; i++) tone(150 - i * 11, .15, { to: 95 - i * 6, type: 'sawtooth', v: .3 * v, at: i * .19 }); },
  win: v => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, .2, { type: 'triangle', v: .24 * v, at: i * .11 })),
};
// how loud each sound is, set from e2e/sound.mjs: things you hear all the time sit under the big rare ones
const LEVEL = { crash: 0.97, boom: 0.85, collapse: 1.4, piano: 1.2, boss: 2, smash: 1.3, stomp: 1.6, sting: 2.3, glass: 1.1, thud: 1.2, thump: 1.4, hit: 2.7, whistle: 1, laugh: 3, heart: 1.5, fart: 1.3, boing: 0.93, bell: 1, spook: 1.3, win: 3.7, out: 2.9, bank: 1.8, pup: 2.4, go: 2.1, alarm: 3.4, honk: 2.8, pop: 1.3, crack: 3.2, creak: 2.7, roll: 1.1, hook: 1.9, dash: 3.7, vault: 1.3, throw: 3.5, grab: 1.7, zip: 2.2, slide: 2, unhook: 5, get: 1.8, jump: 1.7, wall: 1.9, flip: 2.2, land: 1.7, step: 1.3, tick: 3.5 };
// how far the pitch wanders each time, so repeated sounds do not feel robotic
const VARY = { step: .1, jump: .05, wall: .05, flip: .05, land: .1, grab: .08, vault: .08, slide: .08, dash: .06, throw: .06, thump: .06, thud: .08, hit: .05, get: .012, tick: .012 };
const BIG = ['crash', 'boom', 'boss', 'piano', 'collapse', 'smash', 'sting', 'out']; // the music dips under these
const last = {};
export function play(k, v = 1, n) { if (!A || snd.mute || v < .04 || !FX[k]) return; const t = A.currentTime; if (t - (last[k] || -1) < .045) return; last[k] = t;
  if (BIG.includes(k) && v > .3) { mus.gain.cancelScheduledValues(t); mus.gain.setTargetAtTime(MUS * .35, t, .03); mus.gain.setTargetAtTime(MUS, t + .9, .4); }
  P = 1 + (Math.random() * 2 - 1) * (VARY[k] || 0); FX[k](Math.min(1, v) * LEVEL[k], n); P = 1;
}
// steady sounds that follow what you are doing: wind, sliding, ziplining, the building groaning
const L = {}; const LOOP = { wind: ['bandpass', 520, .32], slide: ['bandpass', 1500, .22], zip: ['bandpass', 2600, .17], rumble: ['lowpass', 110, .8] };
export function loops(o) { if (!A) return; for (const k in LOOP) { const [type, f, v] = LOOP[k]; if (!L[k]) { const n = A.createBufferSource(), q = A.createBiquadFilter(), g = A.createGain(); n.buffer = noiseBuf; n.loop = true; q.type = type; q.frequency.value = f; q.Q.value = type === 'lowpass' ? .5 : 1.2; g.gain.value = 0; n.connect(q).connect(g).connect(out); n.start(0, Math.random()); L[k] = { g, q, f }; } const x = o[k] || 0; L[k].g.gain.setTargetAtTime(x * v, A.currentTime, .09); L[k].q.frequency.setTargetAtTime(L[k].f * (.7 + x * .9), A.currentTime, .1); } }
// sneaky bass line that speeds up as the building goes
const BASS = [0, 0, 7, 0, 3, 5, 6, 7, 0, 0, 7, 0, 10, 9, 8, 7], LEAD = [12, null, 15, null, 14, 12, null, 10, null, 12, null, null, 18, 17, 15, null];
export function music() {
  if (!A || !snd.on || snd.mute) { next = 0; return; }
  const t = A.currentTime; if (next < t) next = t + .05;
  while (next < t + .25) {
    const at = next - t, i = beat % 16, bar = (beat / 16 | 0) % 4, tr = bar === 2 ? 5 : bar === 3 ? 3 : 0, f = 55 * 2 ** ((BASS[i] + tr) / 12);
    tone(f, .2, { type: 'triangle', v: .75, at, dst: mus }); tone(f * 2, .1, { v: .07, at, dst: mus });
    noise(.04, 8000, { type: 'highpass', v: i % 4 === 2 ? .3 : .12, at, dst: mus }); if (i % 8 === 4) noise(.13, 1900, { type: 'bandpass', v: .5, at, dst: mus });
    if (snd.disco ? i % 4 === 0 : i % 8 === 0) tone(130, .16, { to: 42, type: 'sine', v: .9, at, dst: mus });
    if (bar % 2 && LEAD[i] !== null) tone(220 * 2 ** ((LEAD[i] + tr) / 12), .15, { type: 'square', v: .09, at, dst: mus });
    beat++; next += .19 - .085 * snd.speed;
  }
}
