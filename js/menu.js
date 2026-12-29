// The main menu is a condemned lift, and you can ride it: every stop is somewhere else (floors.js). The car itself is 3D and hangs in front of the camera; the button panel and the poster are ordinary HTML fixed to its walls.
import * as THREE from 'three';
import { box, cyl, ball, ringg, merge, kitMaterial } from './kit.js';
import { play } from './audio.js';
import { FLOORS, makeFloor } from './floors.js';

const $ = i => document.getElementById(i), D = 4.4, HH = Math.tan(29 * Math.PI / 180) * D, rnd = (a, b = 0) => b + Math.random() * (a - b), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const IDLE = ['Floor 13. Probably.', 'Max load: 8 thieves or 1 toilet', 'Last inspected: never', 'The Landlord takes the stairs', 'Going down? Eventually.', 'Thank you for not leaning', 'Cable: mostly attached'];
const SAY = { quick: 'Strangers. Watch your pockets.', private: 'Rob it with people you can blame', solo: '7 bots. None of them can be trusted.', code: 'Psst. What is the password?', joinb: 'Let me in, I know a guy', settings: 'Mind the loose wires', mute: 'Lift music. You are welcome.', howto: 'Crime school, 20 seconds', nope: 'It says do not', name: 'A fake one, please' };
const OOPS = ['You had one job', 'Stop that', 'Uh oh', 'It came off. That is on your bill.'];

// light is painted on: everything gets darker away from the bulb
function lit(g, lx, ly, lz) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const x = lx - p.getX(i), y = ly - p.getY(i), z = lz - p.getZ(i), d = Math.hypot(x, y, z), f = Math.max(0, (x * n.getX(i) + y * n.getY(i) + z * n.getZ(i)) / d), k = .3 + (.3 + f) * 1.5 / (1 + d * d * .16); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * .93, c.getZ(i) * k * .8); } return g; }

const REG = FLOORS.map((f, i) => i).filter(i => !FLOORS[i].secret), SECRET = FLOORS.map((f, i) => i).filter(i => FLOORS[i].secret); let found = []; try { found = JSON.parse(localStorage['heistfall.floors'] || '[]').filter(n => FLOORS.some(f => f.n === n && f.secret)); } catch { }

export class Lift {
  constructor(view, o) {
    Object.assign(this, { view, o, t: 0, shut: 1, vx: 0, sway: 0, mx: 0, my: 0, press: 0, drop: 0, dark: 0, jolt: 0, sayT: 0, idle: 0, was: null, armed: false, at: 0, reg: 0, to: null, rt: 0, wait: 6, rides: 0 });
    this.g = new THREE.Group(); view.cam.add(this.g);
    this.mat = kitMaterial.clone(); this.mat.onBeforeCompile = kitMaterial.onBeforeCompile; this.mat.fog = false; // its own copy, so the bulb can flicker
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(.085, 16, 12), new THREE.MeshBasicMaterial({ fog: false })); this.bulb = new THREE.Group(); this.bulb.add(this.glow, new THREE.Mesh(merge([cyl(.012, .012, 1.2, '#1c1524', 0, .72, 0), cyl(.05, .06, .13, '#d9a03a', 0, .13, 0)]), this.mat)); this.g.add(this.bulb);
    addEventListener('pointermove', e => { this.mx = e.clientX / innerWidth * 2 - 1; this.my = e.clientY / innerHeight * 2 - 1; });
    addEventListener('resize', () => this.key = ''); document.fonts?.ready.then(() => this.key = '');
    const m = $('menu0'), over = e => { const b = e.target.closest?.('button,input'); if (!b || b === this.on) return; this.on = b; const s = SAY[b.id]; if (s) this.say(s, 4); if (b.tagName === 'BUTTON' && !b.disabled) { play('tick', .5); this.sway += rnd(.012, -.012); } };
    m.addEventListener('pointerover', over); m.addEventListener('focusin', over); m.addEventListener('pointerout', () => this.on = null);
    m.addEventListener('pointerdown', e => { if (e.target.closest('button')) this.knock(.35); });
    $('rideU').onclick = () => this.ride(-1, true); $('rideD').onclick = () => this.ride(1, true);
    m.addEventListener('wheel', e => { if (!e.target.closest('#skins,.poster') && Math.abs(e.deltaY) > 5) this.ride(Math.sign(e.deltaY), true); }, { passive: true });
    addEventListener('keydown', e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.code]; if (d && !this.was && e.target.tagName !== 'INPUT' && $('pause').hidden) { e.preventDefault(); this.ride(d, true); } });
    let y0 = null; m.addEventListener('pointerdown', e => { y0 = e.target.closest('button,input,.panel,.poster') ? null : e.clientY; }); m.addEventListener('pointerup', e => { if (y0 === null) return; const d = y0 - e.clientY; y0 = null; if (Math.abs(d) > 40) this.ride(Math.sign(d), true); else if (this.room && this.shut < .3) { this.wait = Math.max(this.wait, 5); this.room.poke(); play(this.room.hit, .7); this.sway += rnd(.03, -.03); } });
    $('nope').onclick = () => this.nope(); $('howto').onclick = () => this.flip(); $('howback').onclick = () => { this.flip(); $('howto').focus(); };
    this.say(IDLE[0], 5);
  }
  get calm() { return this.o.calm(); }
  say(s, t = 3) { $('led').textContent = s; this.sayT = t; }
  knock(v) { this.jolt = Math.max(this.jolt, v); play(v > .5 ? 'thud' : 'thump', v); if (!this.calm) { const p = $('panel'); p.classList.remove('knock'); void p.offsetWidth; p.classList.add('knock'); } }
  flip() { const p = $('poster'), on = p.classList.toggle('flip'); p.children[0].inert = on; p.children[1].inert = !on; $('howto').setAttribute('aria-expanded', on); play('throw', .5); if (on) $('howback').focus({ preventScroll: true }); }
  // doors shut, the counter rolls, ding, somewhere else
  ride(d, mine) { if (this.to !== null || this.busy) return; this.reg = (this.reg + d + REG.length) % REG.length; this.to = REG[this.reg]; if (this.rides > 2 && Math.random() < (this.drop > 0 ? .5 : .1)) { const l = SECRET.filter(i => i !== this.at), n = l.filter(i => !found.includes(FLOORS[i].n)), q = n.length ? n : l; this.to = q[Math.random() * q.length | 0]; } this.rt = 0; this.loud = mine ? 1 : .3; this.rides++; play('lift', .6 * this.loud); }
  arrive() {
    this.room?.free(); this.at = this.to; this.to = null; this.wait = 9; const d = this.door; this.room = makeFloor(this.at, d.dw * 2, d.h, this.mat); if (this.room) { this.room.g.position.set(d.mid, d.y - d.h / 2, d.z - .06); this.g.add(this.room.g); }
    play('bell', .5 * this.loud); this.jolt = Math.max(this.jolt, .45); const f = FLOORS[this.at]; if (f.secret) { if (!found.includes(f.n)) { found.push(f.n); try { localStorage['heistfall.floors'] = JSON.stringify(found); } catch { } play('win', .5); } this.wait = 14; this.say(`Secret ${found.length}/${SECRET.length}! Floor ${f.n}. ${f.say}.`.replace('!.', '!'), 9); } else this.say(f.say, 7);
  }
  go() { this.armed = true; this.knock(.8); }
  // something comes off the wall and drops out of the picture
  fall(e, dx = rnd(120, -120)) { if (!e || e.dataset.gone) return; e.dataset.gone = 1; if (this.calm) { e.style.opacity = 0; return; } e.animate([{ transform: getComputedStyle(e).transform }, { transform: `translate(${dx * .3}px,-40px) rotate(${dx * .3}deg)`, offset: .18, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${dx}px,${innerHeight * 1.2}px) rotate(${dx * 4}deg)` }], { duration: 1100, fill: 'forwards' }); setTimeout(() => play('thud', .5), 1000); }
  nope() {
    const n = this.press++, b = $('nope'); if (n > 3) return; this.say(OOPS[n], 5); this.knock(.7);
    if (n === 0) { this.dark = .7; play('crack', .7); this.fall(document.querySelector('.screw')); $('panel').classList.add('loose'); }
    if (n === 1) { this.dark = 1.5; play('creak'); play('alarm', .5); this.fall(document.querySelector('#menu0 h1 i:last-child'), 90); }
    if (n === 2) { play('whistle', .8); this.drop = 1.7; this.to = null; this.ride(1 + (Math.random() * (REG.length - 1) | 0), true); for (const i of document.querySelectorAll('#menu0 h1 i')) setTimeout(() => this.fall(i), rnd(900)); document.querySelector('#poster').classList.add('loose'); }
    if (n === 3) { play('honk'); play('pop'); this.fall(b.firstElementChild, -160); b.setAttribute('aria-disabled', true); setTimeout(() => this.repair(), 6000); }
  }
  repair() { this.press = 0; $('nope').removeAttribute('aria-disabled'); for (const e of document.querySelectorAll('#menu0 [data-gone]')) { delete e.dataset.gone; e.getAnimations().forEach(a => a.cancel()); e.style.opacity = ''; } for (const i of ['panel', 'poster']) $(i).classList.remove('loose'); this.say('Repaired. Budget: $0', 4); play('pup', .4); }
  // the walls are measured from the HTML, so the panel always sits on the left wall and the poster on the right one, on any screen
  build() {
    const W = innerWidth, H = innerHeight, r = q => document.querySelector(q).getBoundingClientRect(), ndcx = p => p / W * 2 - 1, ndcy = p => 1 - p / H * 2, tall = H >= W || W <= 760 && H > 480, low = !tall && H <= 480, pan = r('.wallL'), pos = r('.wallR'), sg = r('.sign'), hw = HH * W / H, L = tall ? -.97 : ndcx(pan.right + W * .008), R = tall ? .97 : low ? .985 : ndcx(pos.left - W * .006), T = ndcy(sg.bottom + H * .012), F = tall ? ndcy(Math.min(pos.top, pan.top) + H * .012) : low ? ndcy(pos.top + 8) : -.76;
    // the camera's vanishing point goes to the middle of the doors, so both walls, the floor and the ceiling are always seen from inside
    this.sx = (L + R) / 4 + .012; this.sy = (T * .4 + F * .6) / 2 + (tall || low ? .02 : .08); const X = n => (n - 2 * this.sx) * hw, Y = n => (n - 2 * this.sy) * HH;
    const xl = X(L), xr = X(R), top = Y(T), fl = Y(F), ce = Y(tall || low ? 1.02 : .965), w = xr - xl, mid = (xl + xr) / 2, z = -D, P = [], N = tall ? .35 : 1.1, len = D - N, zc = -(D + N) / 2;
    const wood = ['#8a4524', '#7b3c1f', '#964e2a'], paper = ['#c2353a', '#a92a33'], brass = '#e8a52e', jamb = Math.min(.2, w * .05), dado = fl + Math.min(1.15, (ce - fl) * .34);
    for (const [x, k] of [[xl, 1], [xr, -1]]) {
      const n = 13; for (let i = 0; i < n; i++) { const q = -D + (i + .5) * len / n; P.push(box(.08, ce - dado, len / n, paper[i % 2], x - k * .04, (ce + dado) / 2, q, { flat: 1, r: .92 })); P.push(box(.1, dado - fl, len / n - .012, wood[(i * 5 + (k > 0)) % 3], x - k * .02, (dado + fl) / 2, q, { b: .012, r: .7 })); }
      P.push(box(.12, .07, len, brass, x, dado, zc, { b: .02, r: .4 }), box(.07, .16, len, '#4b2416', x + k * .02, fl + .08, zc, { b: .02, r: .7 }), box(.1, .12, len, '#5a2c1a', x + k * .02, ce - .06, zc, { b: .02, r: .7 }));
    }
    P.push(box(w + .3, ce - top, .1, '#7a1f2b', mid, (ce + top) / 2, z, { b: .01, r: .7 }), box(w + .1, .07, .2, brass, mid, top, z + .04, { b: .02, r: .4 })); // lintel
    for (const k of [xl + jamb / 2, xr - jamb / 2]) P.push(box(jamb, top - fl, .16, brass, k, (top + fl) / 2, z + .02, { b: .02, r: .4 }));
    { // where the wallpaper has come away: bricks, with a torn paper edge
      const by = ce - .62, br = ['#b5552f', '#c96a3a', '#a04526']; for (let j = -3; j <= 3; j++) for (let i = -2; i <= 2; i++) { const q = -3.35 + (i + (j % 2 ? .5 : 0)) * .25, y = by + j * .125; if (Math.hypot((q + 3.3) / .62, (y - by) / .46) < 1 - (i * 7 + j * 3 & 3) * .05) P.push(box(.05, .11, .235, br[(i + j * 2 + 9) % 3], xl + .015, y, q, { b: .015, r: .95 })); }
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; P.push(box(.03, .2, .13, '#f0c9a0', xl + .05, by + Math.sin(a) * .47, -3.3 + Math.cos(a) * .62, { rx: -a, rz: -.35, b: .01, r: .9 })); }
    }
    P.push(box(w + .2, .1, len, '#6d3322', mid, ce + .05, zc, { flat: 1, r: .7 }));
    const nx = Math.max(3, Math.round(w / .46)), nz = 7; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) P.push(box(w / nx - .008, .1, len / nz - .008, (i + j) % 2 ? '#f2dfb4' : '#3a2440', xl + (i + .5) * w / nx, fl - .05, -D + (j + .5) * len / nz, { b: .008, r: .4 }));
    P.push(box(w - jamb * 2, .05, .3, '#c9c2b4', mid, fl + .005, z - .02, { b: .01, r: .3 })); // sill
    this.mesh?.geometry.dispose(); this.dl?.geometry.dispose(); for (const m of [this.mesh, this.dl, this.dr]) m && this.g.remove(m);
    const lx = mid + w * .1, ly = ce - .5, lz = -2.6, mk = g => { const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.g.add(m); return m; }; this.mesh = mk(lit(merge(P), lx, ly, lz));
    const dw = (w - jamb * 2) / 2, dh = top - fl, d = [box(dw, dh, .07, '#1f8c8f', 0, 0, 0, { b: .02, r: .5 }), box(dw * .8, dh * .27, .05, '#2aa7a4', 0, -dh * .3, .04, { b: .02, r: .5 }), box(dw * .8, .05, .05, brass, 0, -dh * .1, .05, { b: .01, r: .4 }), box(.05, dh, .1, brass, dw / 2 - .025, 0, .02, { b: .01, r: .4 }), box(.05, dh, .1, brass, -dw / 2 + .025, 0, .02, { b: .01, r: .4 }), ringg(Math.min(dw * .3, dh * .16), .035, brass, 0, dh * .2, .05), cyl(Math.min(dw * .3, dh * .16), Math.min(dw * .3, dh * .16), .04, '#ffe6a3', 0, dh * .2, .03, { rx: Math.PI / 2, e: .5, r: .2 })];
    const dg = lit(merge(d), 0, dh * .5, 2); this.dl = mk(dg); this.dr = mk(dg); this.pane?.geometry.dispose(); const pr = Math.min(dw * .3, dh * .16) * .97; this.pane ??= new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ fog: false })); this.pane.geometry = new THREE.CircleGeometry(pr, 32); this.pane.position.set(0, dh * .2, .056); this.pane2 = this.pane.clone(); this.dl.add(this.pane); this.dr.add(this.pane2); this.door = { mid, dw, y: (top + fl) / 2, z: z - .14, h: dh }; if (this.room) { const i = this.at; this.to = i; this.loud = 0; this.arrive(); }
    this.bulb.position.set(tall ? xr - w * .12 : xr - (low ? .5 : .42), ce - (tall || low ? 0 : .05), tall || low ? -3.4 : -3.1); this.bulb.children[1].position.y = -.95; this.glow.position.y = -.95; this.bulb.visible = !low && !tall;
  }
  // a clear view of the tower through the doors: no neighbour in the way, or in the lift
  aim(S) {
    const { X, Y, Z } = S.m, mx = X / 2, mz = Z / 2, city = this.view.env.city; let best = 1e9;
    for (const far of [1.35, 1.2, 1.05]) for (const up of [0, 9, 18]) for (const ang of [.8, .6, 1, 1.2, .4, 2.2, 2.4, 2]) { let hit = 0; for (const da of [-.22, 0, .22]) { const a = ang + da, R = Math.max(46, Y * 1.32) * far, cx = mx + Math.sin(a) * R, cz = mz + Math.cos(a) * R, cy = 11 + Math.sin(a * .7) * 7 + up; for (const s of [-.3, 0, .3]) for (let k = 0; k < .72; k += .06) { const w = R * k, x = cx - Math.sin(a + s) * w, z = cz - Math.cos(a + s) * w, y = cy + (4 - cy) * k; for (const b of city) if (Math.abs(x - b[0]) < b[3] / 2 + 1 && Math.abs(z - b[2]) < b[5] / 2 + 1 && y < b[1] + b[4] / 2 + 1) { hit += k < .2 ? 3 : 1; break; } } }
      const c = hit + up * .12 + (1.35 - far) * 8; if (c < best) { best = c; Object.assign(this, { far, up, ang }); } }
  }
  // before each picture
  update(dt, playing, busy) {
    if (this.was === false && playing && this.armed) this.doors(); if (this.was && !playing) this.shut = 1; this.was = playing; if (playing) this.armed = false; this.g.visible = !playing; if (playing) { this.view.indoors = false; return; }
    const key = `${innerWidth},${innerHeight}`; if (key !== this.key) { this.key = key; this.build(); }
    if (this.S !== this.view.S) this.aim(this.S = this.view.S);
    const { calm, view, door: d } = this; this.t += dt; const t = this.t; if (!busy) this.armed = false;
    this.busy = busy; const riding = this.to !== null; if (!busy && !riding && !calm && !this.on && document.activeElement?.tagName !== 'INPUT' && $('pause').hidden && !this.press && (this.wait -= dt) <= 0) this.ride(1);
    const want = busy || riding ? 1 : 0, old = this.shut; this.shut = want ? Math.min(1, this.shut + dt * 4.5) : Math.max(0, this.shut - dt * 1.5); if (want && old < 1 && this.shut === 1) { play('thud', riding && !busy ? .5 * this.loud : .8); this.jolt = riding && !busy ? .5 : .8; }
    if (riding && this.shut === 1) { this.rt += dt; const T = calm ? .3 : this.drop > 0 || this.dropped ? 1.7 : 1.25, a = +FLOORS[this.at].n, b = +FLOORS[this.to].n, q = Math.min(1, this.rt / T); $('led').textContent = `${b > a ? '▲' : '▼'} ${Math.round(a + (b - a) * q * q * (3 - 2 * q))}`; this.sayT = 1; if (q === 1 && !(this.drop > 0)) { this.arrive(); if (this.dropped) { this.dropped = 0; this.say('New record: that many floors', 5); } } } const e = this.shut * this.shut * (3 - 2 * this.shut);
    this.dl.position.set(d.mid - d.dw / 2 - (1 - e) * d.dw * 1.02, d.y, d.z); this.dr.position.set(d.mid + d.dw / 2 + (1 - e) * d.dw * 1.02, d.y, d.z);
    if ((this.sayT -= dt) <= 0) this.say(IDLE[this.idle = (this.idle + 1 + (Math.random() * (IDLE.length - 1) | 0)) % IDLE.length], 5);
    if (this.drop > 0) { const was = this.drop; this.drop -= dt; view.shake(.35); view.c.sp = calm ? 0 : .8; if (was > .2 && this.drop <= .2) { this.knock(1); play('collapse', .9); view.shake(1); this.dark = .6; this.dropped = 1; } }
    this.jolt = Math.max(0, this.jolt - dt * 2.4); this.dark = Math.max(0, this.dark - dt); const j = calm ? 0 : this.jolt ** 2 + (this.drop > 0 ? .25 : 0) + (busy || riding && this.shut === 1 ? .035 : 0);
    this.vx += (-this.sway * 26 - this.vx * 1.5) * dt; this.sway += this.vx * dt; const k = calm ? 0 : 1; this.px = ease(this.px || 0, this.mx * k, 4, dt); this.py = ease(this.py || 0, this.my * k, 4, dt);
    this.g.position.set(-this.px * .05, this.py * .03 + Math.sin(t * 61) * j * .05, 0); this.g.rotation.z = k * (Math.sin(t * .7) * .004 + this.sway) + Math.sin(t * 47) * j * .012;
    this.bulb.rotation.z = k * (Math.sin(t * 1.7) * .13 + this.sway * 6) + Math.sin(t * 19) * j * .3; const L = this.dark > 0 ? (Math.sin(t * 53) * Math.sin(t * 31) > .15 && !calm ? .8 : .12) : k && Math.sin(t * .9) > .993 ? .55 : 1; this.mat.color.setScalar(.25 + .75 * L); this.glow.material.color.setRGB(2 * L + .1, 1.05 * L + .08, .16 * L + .05);
    const c = $('card').style, sig = `${(-this.px * 9).toFixed(1)}px,${(-this.py * 6 + Math.sin(t * 61) * j * 9).toFixed(1)}px`; if (sig !== this.sig) { this.sig = sig; c.translate = sig.replace(',', ' '); }
    { const go = riding && this.shut === 1 && !calm, f = go ? Math.max(0, Math.sin(this.rt * (9 + 14 * Math.sin(Math.min(1, this.rt / 1.25) * Math.PI)) * .9)) ** 3 : .55; this.pane.material.color.setRGB(.1 + f * 1.3, .07 + f * .95, .08 + f * .45); }
    view.indoors = !!this.room || this.shut > 0; if (view.indoors) for (const w of view.words || []) w.visible = false; this.room?.tick(Math.min(dt, .05), t, this.px, this.py);
  }
  // the ride itself: the doors are shut in front of you, the car drops, ding, they open on the round
  doors() { const d = $('doors'); d.className = 'shut'; play('stomp', .8); clearTimeout(this.dt); this.dt = setTimeout(() => { d.className = 'open'; play('bell'); this.dt = setTimeout(() => d.className = '', 900); }, this.calm ? 150 : 650); }
}
