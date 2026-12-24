import { ITEMS, LEVELS, SKINS, EMOTES } from './data.js';
import { ROUND, EVAC, CAP, EYE, POSES, clamp, stepPlayer, newPlayer, tilt, setTilt, cast, value, comboOf } from './physics.js';
import { newWorld, stepWorld, spawn, throwTop, leap, leapMult, makeBot, outside, MAXP } from './world.js';
import { View, portrait } from './render.js';
import { net, host, join, leave, to, toHost, all, PUBLIC, newCode } from './net.js';
import { play, music, wake, setMute, snd, loops } from './audio.js';

const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, money = v => '$' + Math.round(v).toLocaleString('en-US'), rand = n => Math.random() * n | 0;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('timber.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('timber.' + k, JSON.stringify(v)); } catch { } } };
const TOUCH = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches; document.body.classList.toggle('touch', TOUCH);
const opt = { sens: 1, fov: 100, q: -1, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, ...store.get('opt', {}) }, prof = { name: '', skin: 0, xp: 0, ...store.get('prof', {}) };
const lvlOf = xp => Math.floor(Math.sqrt(xp / 9000)) + 1, xpFor = l => (l - 1) ** 2 * 9000;
let view; try { view = new View($('game')); } catch (e) { $('status').textContent = 'This browser could not start 3D graphics. Try Chrome or Edge with hardware acceleration on.'; throw e; }
let S, me, playing = false, busy = false, last = performance.now(), nextAt = 0, votes = {}, myVote = -1, sentAt = 0, snapAt = 0, fullAt = 0, sentL = new Map(), sentB = [], round = 0, autoQ = 2, slowT = 0, quietT = 0;

// ---------- rounds ----------
const clean = s => String(s ?? '').replace(/[^\p{L}\p{N}\p{Emoji_Presentation} _.'-]/gu, '').trim().slice(0, 14) || 'Mystery Thief';
const fill = ps => { while (ps.length < MAXP) ps.push(makeBot('b' + Math.random().toString(36).slice(2, 7), ps.map(p => p.n))); return ps; };
function begin(lvl, seed, players) { S = newWorld(lvl, seed, players); for (const p of players) { delete p.fl; delete p.rope; p.lost = 0; } enter(); }
function enter() {
  round++; view.load(S, me?.id); sentL.clear(); sentB = []; votes = {}; myVote = -1; nextAt = 0; $('over').hidden = true; $('feed').textContent = ''; evacShown = 0; snd.speed = 0; tagEls.forEach(t => t.hidden = true); dist = 0; lastTick = 9;
  view.c.look = null; view.c.cut = !playing; if (playing) { const L = LEVELS[S.lvl]; big(L.n, L.tag, 3.2); }
}
function attract() { playing = false; me = null; document.body.classList.remove('playing'); document.exitPointerLock?.(); begin(rand(LEVELS.length), rand(1e9), fill([])); S.t = 8; }
function startHost(lvl = rand(LEVELS.length)) { // solo or as the owner of a room
  const humans = S && playing ? S.players.filter(p => !p.bot) : []; me ||= newPlayer('me', clean(prof.name), prof.skin); me.n = clean(prof.name); me.skin = prof.skin; const ps = [me, ...humans.filter(p => p !== me)]; fill(ps); playing = true; document.body.classList.add('playing'); begin(lvl, rand(1e9), ps); for (const id of net.conns.keys()) sendRound(id);
}
const pk = p => [p.id, r3(p.x), r3(p.y), r3(p.z), r2(p.vx), r2(p.vy), r2(p.vz), r3(p.yaw), r2(p.pitch), POSES.indexOf(p.pose), p.side, r2(p.stun), r2(p.inv), p.pu, p.bank, p.out ? 1 : 0, p.st, p.hk ? [r2(p.hk.x), r2(p.hk.y), r2(p.hk.z)] : 0, r2(p.fuse), p.dash > 0 ? 1 : 0];
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, lk = l => [l.id, l.i, r2(l.x), r2(l.y), r2(l.z), r2(l.vx), r2(l.vy), r2(l.vz), l.thr > 0 ? 1 : 0, r2(l.fuse), r2(l.a)];
function sendRound(id) { to(id, { t: 'round', v: 2, you: id, lvl: S.lvl, seed: S.seed, T: S.t, info: S.players.map(p => [p.id, p.n, p.skin, p.bot ? 1 : 0]), p: S.players.map(pk), l: S.loot.map(lk), b: S.props.map((b, i) => [i, r2(b.x), r2(b.y), r2(b.z), b.on]), br: S.broken, amb: S.ambient, over: S.over, code: net.code }); }
function guestRound(d) {
  const ps = d.info.map(([id, n, skin, bot]) => Object.assign(newPlayer(id, clean(n), skin | 0, !!bot), { bot: !!bot })); me = ps.find(p => p.id === d.you); playing = true; document.body.classList.add('playing'); S = newWorld(d.lvl, d.seed, ps); S.guest = 1; S.t = d.T; S.loot = []; S.broken = d.br; for (const i of d.br) S.m.boxes[i].on = 0; S.ambient = d.amb; for (const p of ps) { p.remote = p !== me; }
  snap({ T: d.T, p: d.p, l: d.l, b: d.b, full: 1 }, true); enter(); if (S.t > 3) view.c.cut = 0; S.lastT = d.T;
}
function snap(d, first) {
  if (!first && d.T < (S.lastT ?? -9)) return; S.lastT = d.T; const off = d.T - S.t; if (Math.abs(off) > .4) S.t = d.T; else S.t += off * .1;
  for (const a of d.p) { const p = S.players.find(q => q.id === a[0]); if (!p) continue; [, , , , , , , , , , , , , p.pu, p.bank, p.out, , , p.fuse] = a; p.st = a[16]; if (p === me && !first) continue; put(p, a, first); }
  const ids = d.full ? new Set() : null; for (const a of d.l) { ids?.add(a[0]); let l = S.loot.find(q => q.id === a[0]); if (!l) { l = { id: a[0], x: a[2], y: a[3], z: a[4], by: null }; S.loot.push(l); } l.i = a[1]; l.tx = a[2]; l.ty = a[3]; l.tz = a[4]; l.vx = a[5]; l.vy = a[6]; l.vz = a[7]; l.thr = a[8]; l.fuse = a[9]; l.a = a[10]; }
  if (ids) S.loot = S.loot.filter(l => ids.has(l.id)); else if (d.g) S.loot = S.loot.filter(l => !d.g.includes(l.id));
  for (const a of d.b) { const b = S.props[a[0]]; if (!b) continue; b.tx = a[1]; b.ty = a[2]; b.tz = a[3]; b.on = a[4]; if (first) { b.x = a[1]; b.y = a[2]; b.z = a[3]; } }
}
function put(p, a, first) { p.tx = a[1]; p.ty = a[2]; p.tz = a[3]; p.vx = a[4]; p.vy = a[5]; p.vz = a[6]; p.tyaw = a[7]; p.pitch = a[8]; p.pose = POSES[a[9]] || 'ground'; p.side = a[10]; p.stun = a[11]; p.inv = a[12]; p.hk = a[17] ? { x: a[17][0], y: a[17][1], z: a[17][2] } : null; p.dash = a[19] ? .1 : 0; if (first || Math.hypot(p.x - p.tx, p.y - p.ty, p.z - p.tz) > 4) { p.x = p.tx; p.y = p.ty; p.z = p.tz; p.yaw = p.tyaw; } }
function glide(p, dt) { // move other people smoothly between network updates
  if (p.tx === undefined) return; const E = S.E, k = 1 - Math.exp(-dt * 16); if (!p.out) { p.tx += (p.vx * E.c - p.vy * E.s) * dt * .9; p.ty += (p.vx * E.s + p.vy * E.c) * dt * .9; p.tz += p.vz * dt * .9; } p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.z += (p.tz - p.z) * k; const d = Math.atan2(Math.sin(p.tyaw - p.yaw), Math.cos(p.tyaw - p.yaw)); p.yaw += d * k;
}

// ---------- network ----------
const num = v => typeof v === 'number' && isFinite(v), V = 2;
net.onJoin = (id, d) => {
  if (d.v !== V) { to(id, { t: 'old' }); return false; } const bot = S.players.findIndex(p => p.bot); if (bot < 0) { to(id, { t: 'full' }); return false; }
  const p = newPlayer(id, clean(d.n), clamp(d.skin | 0, 0, SKINS.length - 1)); p.remote = 1; const old = S.players[bot]; spawn(S, p); p.tx = p.x; p.ty = p.y; p.tz = p.z; p.tyaw = p.yaw; p.inv = 2; S.players[bot] = p; if (S.over) p.out = 1; all({ t: 'who', old: old.id, i: [p.id, p.n, p.skin, 0], p: pk(p) }); sendRound(id); feed(`${p.n} joined the heist`); play('pup', .5);
};
net.onLeave = id => { const k = S.players.findIndex(p => p.id === id); if (k < 0) return; const old = S.players[k], b = makeBot('b' + Math.random().toString(36).slice(2, 7), S.players.map(p => p.n)); spawn(S, b); if (old.out || S.over) { b.out = 1; b.bank = old.bank; } S.players[k] = b; all({ t: 'who', old: id, i: [b.id, b.n, b.skin, 1], p: pk(b) }); feed(`${old.n} left`); };
net.onLost = () => { heard = 0; toast('The host left. Finding you another heist…'); playing = false; me = null; busy = false; S.guest = 0; attract(); quick(); };
let heard = 0, beatAt = 0; const heardOf = new Map();
function alive(now) { // notice when the other side vanishes without saying goodbye
  if (net.role === 'guest') { if (now - beatAt > 2000) { beatAt = now; toHost({ t: 'hb' }); } if (heard && now - heard > 6000) { heard = 0; leave(); net.onLost(); } }
  else if (net.role === 'host') for (const [id, c] of net.conns) { if (!heardOf.has(id)) heardOf.set(id, now); if (now - heardOf.get(id) > 15000) { heardOf.delete(id); net.conns.delete(id); c.close(); net.onLeave(id); } }
}
addEventListener('pagehide', () => { if (net.role !== 'solo') leave(); });
net.onMsg = (id, d) => {
  heard = performance.now(); if (net.role === 'host') heardOf.set(id, heard);
  if (net.role === 'host') {
    const p = S.players.find(q => q.id === id); if (!p) return;
    if (d.t === 'p' && Array.isArray(d.p) && !p.out && d.r === S.seed) { const a = d.p; if (a.length < 20 || ![1, 2, 3, 4, 5, 6, 7, 8].every(i => num(a[i]))) return; const { stun, inv } = p; put(p, a); p.stun = stun; p.inv = inv; if (Array.isArray(d.k)) p.brk.push(...d.k.filter(i => S.m.boxes[i]?.br).slice(0, 40)); }
    else if (d.t === 'throw' && [d.x, d.y, d.z].every(num)) throwTop(S, p, d.x, d.y, d.z);
    else if (d.t === 'leap' && d.r === S.seed && S.t > 0 && !S.over) { leap(S, p); if (!p.out) { p.tx = p.x; p.ty = p.y; p.tz = p.z; } }
    else if (d.t === 'emote') { emote(id, d.e | 0); all({ t: 'emote', id, e: d.e | 0 }); } else if (d.t === 'v') vote(id, d.l | 0);
  } else {
    if (d.t === 'round') guestRound(d); if (!S?.guest) return;
    if (d.t === 's') snap(d); else if (d.t === 'e') d.e.forEach(happen); else if (d.t === 'emote') emote(d.id, d.e); else if (d.t === 'votes') { votes = d.v; drawVotes(); } else if (d.t === 'next') nextAt = performance.now() + d.s * 1000;
    else if (d.t === 'who') { const k = S.players.findIndex(p => p.id === d.old); if (k < 0) return; const [i, n, s, b] = d.i, p = newPlayer(i, clean(n), s | 0, !!b); p.remote = 1; S.players[k] = p; p.bank = d.p[14]; p.out = d.p[15]; put(p, d.p, true); feed(b ? 'Someone left. A bot took over.' : `${p.n} joined the heist`); }
  }
};
function broadcast(now) {
  if (net.role === 'host' && net.conns.size && now - snapAt > 42) {
    snapAt = now; const full = now - fullAt > 1500; if (full) fullAt = now; const l = [], g = []; const have = new Set(); for (const q of S.loot) { have.add(q.id); const a = lk(q), k = a.join(); if (full || sentL.get(q.id) !== k) { sentL.set(q.id, k); l.push(a); } } for (const id of sentL.keys()) if (!have.has(id)) { g.push(id); sentL.delete(id); }
    const b = []; S.props.forEach((q, i) => { const a = [i, r2(q.x), r2(q.y), r2(q.z), q.on], k = a.join(); if (full || sentB[i] !== k) { sentB[i] = k; b.push(a); } }); all({ t: 's', T: r3(S.t), p: S.players.map(pk), l, g, b, full: full ? 1 : 0 }, !g.length && !full);
  }
  if (net.role === 'guest' && now - sentAt > 31 && !me.out) { sentAt = now; toHost({ t: 'p', r: S.seed, p: pk(me), k: me.brk.splice(0) }); }
}

// ---------- what happened ----------
const who = id => S.players.find(p => p.id === id), nm = p => p === me ? 'You' : p?.n || 'Someone';
const at = (x, y, z) => { const d = view.near(x, y, z); return clamp(1.15 - d / 38, 0, 1); }, atP = p => p === me ? 1 : p ? at(p.x, p.y, p.z) : 0;
let evacShown = 0, lastTick = 9, dist = 0, slideOn = 0;
function happen(e) {
  const p = e.id ? who(e.id) : null, mine = p && p === me;
  switch (e.k) {
    case 'brk': { const n = view.broke(e.ids, e.w, e.x, e.y, e.z); for (const i of e.ids) S.m.boxes[i].on = 0; if (n) { const b = S.m.boxes[e.ids[0]], v = at(b.x, b.y, b.z); play(b.br === 1 ? 'glass' : e.w === 'fall' ? 'collapse' : 'smash', v); if (e.w === 'fall') view.shake(v * v * .35); } break; }
    case 'crack': view.crack(e.ids, e.x, e.y, e.z); play('crack', at(e.x, e.y, e.z)); if (S.guest) for (const i of e.ids) S.m.boxes[i].dmg = 1; break;
    case 'boom': view.boom(e.x, e.y, e.z); play('boom', at(e.x, e.y, e.z) + .25); break;
    case 'thud': { const v = at(e.x, e.y, e.z) * Math.min(1, e.m * e.v / 38); play('thud', v); view.shake(v * v * .2); break; }
    case 'hit': {
      if (mine) { if (S.guest) Object.assign(me, { vx: e.vx, vy: e.vy, vz: e.vz, stun: .85, inv: 2.2, dash: 0, man: null, zip: null, hk: null, wall: 0, slide: 0, run: 0 }); view.hurt(1); const by = who(e.by); big(['BONK!', 'OOF!', 'WHAM!', 'RUDE!'][rand(4)], e.why === 'tackle' ? `${nm(by)} flattened you` : e.why === 'boom' ? 'That briefcase was ticking' : typeof e.why === 'number' ? `Hit by a flying ${ITEMS[e.why].n}` : `Run over by a ${e.why}`, 1.3); }
      const by = e.by && who(e.by); if (by === me && !mine) { big(typeof e.why === 'number' ? 'BULLSEYE!' : 'BONK!', `You flattened ${p?.n}`, 1.2); hitmark(); } else if (!mine) feed(by ? `${by.n} flattened ${p?.n}` : `${p?.n} was hit by a ${typeof e.why === 'number' ? ITEMS[e.why].n : e.why === 'boom' ? 'bomb' : e.why}`); play('hit', atP(p)); if (p) view.fx.spark(p.x, p.y + 1, p.z, 12, view.yel || { r: 1, g: .8, b: .2 }, 5, .12, .5); break;
    }
    case 'get': { const it = ITEMS[e.i]; if (mine) { pick(it); play('get', 1, me.st.length); if (it.fx === 'bomb') big('IT’S TICKING', 'Bank it or throw it at someone', 1.8); if (it.fx === 'goose') big('YOU TOOK THE GOOSE', 'The goose has opinions', 1.8); } const f = { honk: 'honk', fart: 'fart', goose: 'honk', spook: 'spook', disco: 'bell' }[it.fx]; if (f) setTimeout(play, 120, f, atP(p)); break; }
    case 'pup': if (mine) { const t = { coffee: ['COFFEE!', 'Everything is faster'], magnet: ['LOOT MAGNET', 'It all comes to you'], wrap: ['BUBBLE WRAP', 'Blocks one hit'], rocket: ['ROCKET BOOTS', 'Jump in the air, five times'] }[ITEMS[e.i].fx.slice(2)]; big(...t, 1.6); if (S.guest) me.dbl = 0; } play('pup', atP(p)); break;
    case 'pop': play('pop', atP(p)); break; case 'honk': play('honk', atP(p)); break; case 'throw': play('throw', atP(p)); break;
    case 'bank': view.coins(e.x, e.y, e.z); if (mine) { big('+' + money(e.v), e.far ? 'Trick shot bonus' : e.n > 2 ? `${e.n} item combo ×${comboOf(e.n).toFixed(2)}` : 'Safe and sold', 1.4); bump(); play('bank', 1, e.n); done('bank'); } else { play('bank', atP(p) * .4, e.n); if (e.v > 9000) feed(`${p?.n} banked ${money(e.v)}`); } break;
    case 'rescue': if (mine) { if (S.guest) Object.assign(me, { x: e.x, y: e.y, z: e.z, vx: 0, vy: 0, vz: 0, inv: 2, man: null, zip: null, hk: null, wall: 0, dash: 0, run: 0 }); me.gone = 0; big('TOO EARLY!', e.n ? `A drone brought you back. It kept your ${e.n} items.` : 'A drone brought you back', 2.4); play('spook', 1); } break;
    case 'out': if (mine) { me.out = 1; me.pose = 'para'; big('ESCAPED!', `×${e.k.toFixed(2)} for nerve. Landed with ${money(e.v)}`, 3.2); bump(); play('out', 1); view.c.look = null; done('leap'); } else feed(`${p?.n} jumped out ×${e.k.toFixed(1)}`); if (p) p.out = 1; break;
    case 'evac': S.E.evac = 1; big('GET OUT!', 'Smash through a window and jump. Later pays more.', 3.4); play('alarm', 1); view.shake(.5); break;
    case 'chaos': S.ambient = { k: e.c, t: 13 }; { const t = { geese: ['GOOSE BREACH', 'They are angry and valuable'], cash: ['VAULT BURST', 'Cash everywhere!'], dark: ['BLACKOUT', 'Who touched the fuse box?'], moon: ['LOW GRAVITY', 'Science wing accident'], wet: ['SPRINKLERS ON', 'Everything is slippery'], quake: ['AFTERSHOCK', 'Watch the floor'] }[e.c]; big(...t, 2.4); play(e.c === 'geese' ? 'honk' : 'alarm', 1); if (e.c === 'quake') view.shake(1); } break;
    case 'gone': if (S.props[e.i]) S.props[e.i].on = 0; break;
    case 'over': finish(e); break;
  }
}
function selfFx(p) { // things my own body just did
  for (const [k, v] of p.fx.splice(0)) {
    if (k === 'glass' || k === 'smash') { play(k, 1); view.shake(k === 'glass' ? .22 : .4); done('dash'); if (k === 'smash') view.c.dv -= 1.5; }
    else if (k === 'land') { view.land(v); play('land', clamp(v / 11, .3, 1)); } else if (k === 'ouch') { view.land(v); view.hurt(.5); play('thump', 1); if (p === me) tip('Hold SHIFT just before you land to roll and keep your speed', 4); }
    else if (k === 'boing') { play('boing', 1); if (p.gb) p.gb.sq = 1; } else play({ jump: 'jump', walljump: 'wall', double: 'flip', mantle: 'grab', vault: 'vault', wallrun: 'grab', climb: 'grab', roll: 'roll', zip: 'zip', hook: 'hook', unhook: 'unhook', dash: 'dash', slide: 'slide', nohook: 'tick' }[k] || k, 1);
    done({ jump: 'jump', vault: 'jump', mantle: 'climb', climb: 'climb', wallrun: 'wall', slide: 'slide', hook: 'hook', dash: 'dash' }[k]);
  }
}
function finish(e) {
  S.over = 1; const mine = e.r.findIndex(r => r.id === me?.id); for (const r of e.r) { const p = who(r.id); if (p) { p.bank = r.v; p.splat = r.splat; } } if (e.crash) { view.crash(); play('crash', 1); } snd.on = false;
  if (!playing) { nextAt = performance.now() + 5200; return; } document.exitPointerLock?.(); const my = e.r[mine], xp = my ? Math.round(my.v * (mine === 0 ? 1.25 : 1)) + 800 : 0, l0 = lvlOf(prof.xp); prof.xp += xp; store.set('prof', prof); const l1 = lvlOf(prof.xp), un = SKINS.filter(s => s.l > l0 && s.l <= l1).map(s => s.n);
  if (net.role !== 'guest') { nextAt = performance.now() + 17500; all({ t: 'next', s: 17.5 }); }
  setTimeout((r0 = round) => { if (r0 !== round || !playing) return; $('over').hidden = false; $('verdict').textContent = my?.splat ? 'Pancaked!' : mine === 0 ? 'Criminal mastermind!' : mine < 3 ? 'Clean getaway!' : 'Got out alive'; $('sub').textContent = my?.splat ? 'You were still inside. Half your stash is under the rubble.' : `You kept ${money(my?.v || 0)}`; const rows = $('rows'); rows.textContent = ''; e.r.forEach((r, i) => { const li = el('li', r.id === me?.id ? 'me' : ''); li.append(el('b', '', i + 1), el('span', '', (who(r.id)?.n || '?') + (r.splat ? ' (flattened)' : '')), el('i', '', money(r.v))); rows.append(li); }); const aw = $('awards'); aw.textContent = ''; e.aw.slice(0, 5).forEach(a => { const d = el('div'); d.append(el('b', '', a.t), el('span', '', who(a.id)?.n || '?')); aw.append(d); }); $('xpmsg').textContent = un.length ? `Level ${l1}! New costume: ${un.join(', ')}` : `Level ${l1}`; $('xpbar').style.width = (prof.xp - xpFor(l1)) / (xpFor(l1 + 1) - xpFor(l1)) * 100 + '%'; if (mine === 0) play('win', 1); drawVotes(); drawLevel(); }, e.crash ? 3600 : 1200);
}
function vote(id, l) { if (!S.over || !LEVELS[l]) return; votes[id] = l; all({ t: 'votes', v: votes }); drawVotes(); }
function drawVotes() { const b = $('votes'); if (!b.children.length) LEVELS.forEach((L, i) => { const q = el('button'); q.type = 'button'; q.append(el('b', '', L.n), el('em')); q.dataset.s = L.style; q.onclick = () => { myVote = i; net.role === 'guest' ? toHost({ t: 'v', l: i }) : vote('me', i); drawVotes(); play('tick', 1); }; b.append(q); }); const n = Object.values(votes);[...b.children].forEach((q, i) => { q.lastChild.textContent = '●'.repeat(n.filter(v => v === i).length); q.setAttribute('aria-pressed', myVote === i); }); }
function next() { const n = Object.values(votes), c = LEVELS.map((_, i) => n.filter(v => v === i).length), m = Math.max(...c), best = m ? c.map((v, i) => v === m ? i : -1).filter(i => i >= 0) : LEVELS.map((_, i) => i).filter(i => i !== S.lvl); nextAt = 0; startHost(best[rand(best.length)]); }

// ---------- HUD ----------
let bigT = 0, tipT = 0; const big = (a, b = '', s = 2) => { if (!playing) return; const e = $('big'); e.classList.remove('on'); void e.offsetWidth; e.children[0].textContent = a; e.children[1].textContent = b; e.classList.add('on'); bigT = performance.now() + s * 1000; };
const tip = (t, s = 5) => { $('tip').textContent = t; tipT = performance.now() + s * 1000; }, toast = t => { $('status').textContent = t; feed(t); }, feed = t => { if (!playing) return; const d = el('div', '', t); $('feed').append(d); while ($('feed').children.length > 5) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 5000); };
const bump = () => { const c = $('cash'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }, hitmark = () => { const h = $('cross'); h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit'); };
function pick(it) { const d = el('div', 'pick'); d.append(el('b', '', it.n), el('span', '', it.v ? money(it.v) : 'Worthless')); d.style.setProperty('--c', it.v >= 6000 ? '#ffb52a' : it.v >= 2500 ? '#d28bff' : it.v >= 700 ? '#7cc4ff' : '#fff'); $('picks').append(d); while ($('picks').children.length > 4) $('picks').firstChild.remove(); setTimeout(() => d.remove(), 1900); }
const LESSON = [['jump', 'SPACE to jump. Low things you just run at.'], ['climb', 'Jump at a wall and hold SPACE to climb it'], ['wall', 'Jump beside a wall to run along it. SPACE kicks off.'], ['slide', 'Hold SHIFT to slide. Works best downhill.'], ['dash', 'LEFT CLICK to charge through walls, windows and people'], ['hook', 'Hold RIGHT CLICK to fire your grappling hook'], ['bank', 'Loot is only yours once it goes down a green chute'], ['leap', '']], learnt = new Set(store.get('learnt', []));
function done(k) { if (!k || learnt.has(k) || !playing) return; learnt.add(k); store.set('learnt', [...learnt]); }
let rankAt = 0, aim = null, aimN = 0; const tagEls = Array.from({ length: MAXP }, () => { const t = el('div', 'tag3'); t.append(el('b'), el('span')); t.hidden = true; $('marks').append(t); return t; }), chuteEls = [0, 1, 2].map(() => { const t = el('div', 'mark'); t.append(el('b', '', '▼'), el('span')); t.hidden = true; $('marks').append(t); return t; });
const place = (t, q, show) => { t.hidden = !show; if (show) t.style.transform = `translate(${(q.x * .5 + .5) * innerWidth}px,${(-q.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`; };
function hud(now) {
  if (now > bigT) $('big').classList.remove('on'); if (now > tipT) $('tip').textContent = '';
  if (!me) return; const fp = !me.out && !S.over, left = Math.max(0, ROUND - S.t), v = value(me), n = me.st.length; $('fp').hidden = !fp;
  $('cash').textContent = money(me.bank); $('carry').textContent = n ? `${money(v)}${n > 1 ? ' ×' + comboOf(n).toFixed(2) : ''}` : ''; $('bag').classList.toggle('full', n >= CAP); if ($('bag').dataset.k !== me.st.join()) { $('bag').dataset.k = me.st.join(); $('bag').textContent = ''; for (let i = 0; i < CAP; i++) $('bag').append(el('i', i < n ? 'on' : '', i < n ? ITEMS[me.st[i]].e : '')); }
  const c = Math.ceil(S.t < 0 ? -S.t : left); $('clock').textContent = S.t < 0 ? '–' : c; $('clock').classList.toggle('hot', S.t > EVAC); $('needle').style.transform = `rotate(${S.E.th * 57.3}deg)`; if (S.t < 0 && c !== lastTick) { lastTick = c; if (c < 4) { big(c, c === 3 ? LEVELS[S.lvl].n : '', .9); play('tick', 1); } } else if (S.t >= 0 && lastTick > 0 && lastTick < 9 && S.t < 1) { lastTick = 0; big('ROB IT!', '', 1); play('go', 1); } else if (left < 11 && fp && c !== lastTick) { lastTick = c; play('tick', 1); }
  $('leap').hidden = !(fp && S.t > EVAC); if (S.t > EVAC) $('leap').firstElementChild.textContent = '×' + leapMult(S.t).toFixed(2); $('fuse').hidden = !(me.fuse > 0); if (me.fuse > 0) $('fuse').textContent = `💼 ${me.fuse.toFixed(1)}`; $('pu').textContent = me.pu ? { coffee: '☕ Coffee', magnet: '🧲 Magnet', wrap: '🛡️ Bubble wrap', rocket: '🚀 Rocket boots' }[me.pu] : '';
  $('cdD').style.setProperty('--p', 1 - me.dcd / 1.05); $('cdH').style.setProperty('--p', me.hk ? 0 : 1 - me.hcd / 1.6); $('cross').classList.toggle('ok', !!aim);
  if (now - rankAt > 300) { rankAt = now; const r = $('ranks'); r.textContent = '';[...S.players].sort((a, b) => b.bank - a.bank).forEach((p, i) => { const d = el('div', p === me ? 'me' : ''); d.append(el('span', '', `${i + 1}. ${p.n}${p.out ? ' 🪂' : ''}`), el('b', '', money(p.bank))); r.append(d); }); if (fp && S.t > 1 && now > tipT) { const k = LESSON.find(([k]) => k !== 'leap' && !learnt.has(k) && (k !== 'bank' || n)); if (k) tip(TOUCH ? k[1].replace('SPACE', 'JUMP').replace('SPACE', 'JUMP').replace('SHIFT', 'SLIDE').replace('LEFT CLICK', 'CHARGE').replace('Hold RIGHT CLICK', 'Hold HOOK') : k[1], 1); } }
  let near = 1e9, nk = -1; S.m.chutes.forEach((h, i) => { const d = Math.hypot(h.x - me.x, (h.y - me.y) * 1.6, h.z - me.z); if (d < near) { near = d; nk = i; } });
  S.m.chutes.forEach((h, i) => { const q = view.project(h.x, h.y + .8, h.z), t = chuteEls[i], on = fp && S.t > 0 && (n > 0 || !learnt.has('bank')) && !q.back && Math.abs(q.x) < .97 && Math.abs(q.y) < .95; place(t, q, on); if (on) { t.lastChild.textContent = Math.round(q.d) + ' m'; t.classList.toggle('best', i === nk); } });
  S.players.forEach((p, i) => { const t = tagEls[i]; if (!t) return; let on = p !== me && !p.out && fp, q; if (on) { q = view.project(p.x - S.E.s * 2.15, p.y + S.E.c * 2.15, p.z); on = !q.back && q.d < (p.em > now ? 40 : 16) && Math.abs(q.x) < 1; } place(t, q, on); if (on) { t.firstChild.textContent = p.n; t.lastChild.textContent = p.em > now ? EMOTES[p.ee] : p.st.length > 2 ? '💰'.repeat(Math.min(4, p.st.length / 2.5 | 0)) : ''; t.style.opacity = clamp(1.6 - q.d / 14, .35, 1); } });
}
function emote(id, e) { const p = who(id); if (!p || !EMOTES[e]) return; p.em = performance.now() + 2200; p.ee = e; if (p === me) { big(EMOTES[e], '', .8); } play('pop', atP(p) * .7); }
const sendEmote = e => { if (!me || !EMOTES[e]) return; emote(me.id, e); if (net.role === 'guest') toHost({ t: 'emote', e }); else all({ t: 'emote', id: me.id, e }); };

// ---------- input ----------
const key = new Set(), hit = {}, sw = { x: 0, y: 0 }, touch = { mx: 0, mz: 0, jump: 0, slide: 0, hook: 0 }, locked = () => document.pointerLockElement === $('game') || TOUCH || window.__free, paused = () => !$('pause').hidden, act = () => playing && me && !paused() && !S.over;
const look = (dx, dy) => { if (!me || me.out) return; me.yaw -= dx; me.pitch = clamp(me.pitch - dy, -1.5, 1.5); sw.x += dx; sw.y += dy; };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return; if (e.code === 'KeyM') { mute(); return; } if (!playing) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && !paused() && $('over').hidden) e.preventDefault(); if (e.repeat) return; key.add(e.code); if (!act()) return; if (e.code === 'Space') hit.jump = 1; if (e.code === 'KeyE') hit.hook = 1; if (e.code === 'KeyF' || e.code === 'KeyQ') hit.throw = 1; if (e.code === 'KeyV') hit.dash = 1; if (/^Digit[1-5]$/.test(e.code)) sendEmote(+e.code[5] - 1); if (e.code === 'KeyP') pause(true); });
addEventListener('keyup', e => key.delete(e.code)); addEventListener('blur', () => { key.clear(); touch.hook = 0; });
$('game').addEventListener('mousedown', e => { wake(); if (!playing || TOUCH) return; if (!locked()) { lock(); return; } if (!act()) return; if (e.button === 0) hit.dash = 1; if (e.button === 2) { hit.hook = 1; key.add('M2'); } if (e.button === 1) { hit.throw = 1; e.preventDefault(); } }); addEventListener('mouseup', e => { if (e.button === 2) key.delete('M2'); }); addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
addEventListener('mousemove', e => { if (locked() && act() && !TOUCH) { const k = .0021 * opt.sens; if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) look(e.movementX * k, e.movementY * k); } });
const lock = () => { if (TOUCH || window.__free) return; const p = $('game').requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => $('game').requestPointerLock()?.catch?.(() => { })); };
document.addEventListener('pointerlockchange', () => { if (!locked() && playing && !S.over && !me?.out && !paused()) pause(true); });
let padB = []; function readPad(dt) { const g = navigator.getGamepads?.()[0]; if (!g) return null; const dz = v => Math.abs(v) < .16 ? 0 : v, b = g.buttons.map(x => x.pressed), was = padB; padB = b; const h = i => b[i] && !was[i]; if (act()) { const lx = dz(g.axes[2] || 0), ly = dz(g.axes[3] || 0); if (lx || ly) look(lx * Math.abs(lx) * 3.6 * dt * opt.sens, ly * Math.abs(ly) * 2.6 * dt * opt.sens); if (h(0)) hit.jump = 1; if (h(7) || h(5)) hit.dash = 1; if (h(6) || h(4)) hit.hook = 1; if (h(2)) hit.throw = 1; if (h(9)) pause(true); } return { x: dz(g.axes[0]), y: -dz(g.axes[1]), jump: b[0], slide: b[1] || b[10], hook: b[6] || b[4] }; }
function input(dt) { const g = readPad(dt), k = c => key.has(c) ? 1 : 0, on = act(); const o = { mx: on ? clamp(k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + touch.mx + (g?.x || 0), -1, 1) : 0, mz: on ? clamp(k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') + touch.mz + (g?.y || 0), -1, 1) : 0, hold: !!(k('Space') || touch.jump || g?.jump), crouch: on && !!(k('ShiftLeft') || k('ShiftRight') || k('KeyC') || touch.slide || g?.slide), hookHold: !!(k('M2') || k('KeyE') || touch.hook || g?.hook), jump: hit.jump, dash: hit.dash, hook: hit.hook, use: hit.jump }; if (hit.throw && on) doThrow(); hit.jump = hit.dash = hit.hook = hit.throw = 0; return o; }
function doThrow() { if (me.out || me.stun > 0 || !me.st.length) return; const c = Math.cos(me.pitch), d = [-Math.sin(me.yaw) * c, Math.sin(me.pitch) + .06, -Math.cos(me.yaw) * c]; if (net.role === 'guest') toHost({ t: 'throw', x: d[0], y: d[1], z: d[2] }); else throwTop(S, me, ...d); }
if (TOUCH) { let id = null, sx, sy, lid = null, lx, ly; const pad = $('pad'), nub = $('nub'); pad.addEventListener('pointerdown', e => { wake(); if (id !== null) return; id = e.pointerId; pad.setPointerCapture(id); sx = e.clientX; sy = e.clientY; nub.style.cssText = `left:${sx}px;top:${sy}px;opacity:1`; }); pad.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const x = clamp((e.clientX - sx) / 52, -1, 1), y = clamp((e.clientY - sy) / 52, -1, 1); touch.mx = Math.abs(x) < .18 ? 0 : x; touch.mz = Math.abs(y) < .18 ? 0 : -y; nub.firstElementChild.style.transform = `translate(${x * 30}px,${y * 30}px)`; }); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerId === id) { id = null; touch.mx = touch.mz = 0; nub.style.opacity = 0; } }); const g = $('lookpad'); g.addEventListener('pointerdown', e => { if (lid !== null) return; lid = e.pointerId; g.setPointerCapture(lid); lx = e.clientX; ly = e.clientY; }); g.addEventListener('pointermove', e => { if (e.pointerId !== lid || !act()) return; look((e.clientX - lx) * .0062 * opt.sens, (e.clientY - ly) * .0052 * opt.sens); lx = e.clientX; ly = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) g.addEventListener(n, e => { if (e.pointerId === lid) lid = null; }); for (const [b, h, k] of [['bJump', 'jump', 'jump'], ['bDash', 'dash'], ['bHook', 'hook', 'hook'], ['bSlide', '', 'slide'], ['bThrow', 'throw']]) { $(b).addEventListener('pointerdown', e => { e.preventDefault(); if (act()) { if (h) hit[h] = 1; if (k) touch[k] = 1; } }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(b).addEventListener(n, () => { if (k) touch[k] = 0; }); } }

// ---------- loop ----------
function tick(now, draw) {
  let dt = Math.min(.25, (now - last) / 1000); last = now; if (!S || dt <= 0) return; const inp = me ? input(dt) : null, n = Math.max(1, Math.ceil(dt / (1 / 60) - .2)), h = dt / n, solo = net.role === 'solo' && playing && paused();
  if (!solo) for (let i = 0; i < n; i++) {
    if (me && !me.out && !S.over) { stepPlayer(me, i ? { ...inp, jump: 0, dash: 0, hook: 0, use: 0 } : inp, S.E, h); if (me.brk.length) { const ids = S.guest ? me.brk.slice(me.bs || 0) : me.brk; if (ids.length) view.broke(ids, 'player', me.x, me.y + 1, me.z); if (S.guest) me.bs = me.brk.length; } else me.bs = 0; }
    if (S.guest) { S.t += h; setTilt(S.E, tilt(S.lvl, S.t)); if (S.ambient && (S.ambient.t -= h) <= 0) S.ambient = null; S.E.gm = S.ambient?.k === 'moon' ? .42 : 1; S.E.wet = S.ambient?.k === 'wet' ? 1 : 0; S.E.evac = S.t > EVAC ? 1 : 0; for (const p of S.players) if (p !== me) glide(p, h); const k = 1 - Math.exp(-h * 14); for (const l of S.loot) if (l.tx !== undefined) { l.tx += l.vx * h * .8; l.ty += l.vy * h * .8; l.tz += l.vz * h * .8; l.x += (l.tx - l.x) * k; l.y += (l.ty - l.y) * k; l.z += (l.tz - l.z) * k; } for (const b of S.props) if (b.tx !== undefined) { const x = b.x, y = b.y, z = b.z; b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; b.z += (b.tz - b.z) * k; b.vx = clamp((b.x - x) / h, -12, 12); b.vy = clamp((b.y - y) / h, -12, 12); b.vz = clamp((b.z - z) / h, -12, 12); } if (!me.out && !S.over && S.t > 0 && outside(S.m, me) && now - (me.gone || 0) > 700) { me.gone = now; toHost({ t: 'leap', r: S.seed }); } }
    else { for (const p of S.players) if (p.remote) glide(p, h); stepWorld(S, h); if (S.over) for (const p of S.players) p.brk.length = 0; const ev = S.ev.splice(0); if (ev.length) { ev.forEach(happen); all({ t: 'e', e: ev }); } if (S.over && S.t < ROUND + 1) { S.t += h; } }
    for (const p of S.players) if (p !== me) p.fx.length = 0;
  }
  if (me) { selfFx(me); const sp = Math.hypot(me.vx, me.vz); if (!me.out && (me.pose === 'ground' || me.pose === 'wallrun') && sp > 1.5) { dist += sp * dt; if (dist > (me.pose === 'wallrun' ? 1.5 : 2.35)) { dist = 0; play('step', clamp(sp / 10, .25, 1) * (me.pose === 'wallrun' ? 1.3 : 1)); } } loops(playing && !S.over ? { wind: me.out ? .5 : clamp((Math.hypot(sp, me.vy) - 7) / 12, 0, 1), slide: me.pose === 'slide' ? clamp(sp / 12, .2, 1) : 0, zip: me.zip ? 1 : 0, rumble: clamp(S.E.th * .75, 0, 1) } : {}); if (++aimN % 4 === 0 && !me.out) { const c = Math.cos(me.pitch), E = S.E, wx = -Math.sin(me.yaw) * c, wy = Math.sin(me.pitch), h = me.hcd > 0 ? null : cast(E, me.x - E.s * EYE, me.y + E.c * EYE, me.z, wx * E.c - wy * E.s, wx * E.s + wy * E.c, -Math.cos(me.yaw) * c, 30); aim = h && h.t > 2 && !h.inside ? h : null; } } else loops({});
  broadcast(now); alive(now); snd.on = playing && !S.over && S.t > 0; snd.speed = clamp(S.t / ROUND, 0, 1); music();
  if (nextAt) { $('next').textContent = `Next building in ${Math.max(0, Math.ceil((nextAt - now) / 1000))}. Vote:`; if (now > nextAt && net.role !== 'guest') { if (playing) next(); else attract(); } }
  if (draw) { view.fov = opt.fov; view.frame(dt, me, { fp: playing, calm: opt.calm, crouch: inp?.crouch, mx: inp?.mx, swayX: sw.x, swayY: sw.y, shiftX: playing || innerWidth < 900 ? 0 : .17 }); if (sw.x || sw.y) sw.x = sw.y = 0; if (playing) hud(now); perf(dt, now); }
}
function perf(dt, now) { if (opt.q >= 0 || document.hidden || dt > .2) return; slowT = slowT * .97 + dt * 1000 * .03; if (now < quietT) return; if (!quietT) { quietT = now + 4000; slowT = 14; return; } if (slowT > 23 && autoQ > 0) { view.quality(--autoQ); quietT = now + 4000; slowT = 14; } }
const frame = now => { requestAnimationFrame(frame); tick(now, true); }; requestAnimationFrame(frame);
// a hidden tab stops drawing, so a worker keeps the host's round running for everyone else
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)']))); w.onmessage = () => { if (document.hidden && net.role !== 'solo') tick(performance.now(), false); }; } catch { }
addEventListener('resize', () => view.size());

// ---------- menus ----------
const state = (t, b = false) => { $('status').textContent = t; busy = b; document.body.classList.toggle('busy', b); }, hello = () => ({ v: V, n: clean(prof.name), skin: prof.skin });
const go = () => { prof.name = $('name').value.trim(); store.set('prof', prof); wake(); }, ready = () => { state(''); history.replaceState(null, '', net.code && !PUBLIC.includes(net.code) ? '?r=' + net.code : location.pathname); lock(); if (!locked() && !TOUCH) pause(true); };
async function quick() { if (busy) return; go(); state('Looking for other thieves…', true); me = null; try { for (const c of PUBLIC) { const r = await join(c, hello()); if (r === 'ok') return ready(); if (r === 'old') { state('The game was updated. Reload the page to play online.'); return; } if (r === 'none' && await host(c)) { me = newPlayer('me', '', 0); startHost(); tip('You are first here. Bots fill in until people join.', 6); return ready(); } } state('Every public heist is full or unreachable. Try Solo with bots.'); } catch (e) { state(e.message || 'Could not reach the matchmaking service. Solo still works.'); } }
async function priv() { if (busy) return; go(); state('Renting a building…', true); me = null; try { for (let i = 0; i < 4; i++) if (await host(newCode())) { me = newPlayer('me', '', 0); startHost(); ready(); pause(true); return; } } catch (e) { state(e.message || 'Could not reach the matchmaking service. Solo still works.'); } }
async function joinCode(c) { c = c.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (busy || c.length < 4) return state('Room codes have 4 letters.'); go(); state(`Breaking into room ${c}…`, true); const r = await join(c, hello()); if (r === 'ok') ready(); else state({ none: `No room called ${c}. Check the code.`, full: 'That room is full.', old: 'That room runs a different version. Everyone should reload.', slow: 'Could not connect. A strict network or firewall may be blocking it.' }[r]); }
$('quick').onclick = quick; $('private').onclick = priv; $('joinf').onsubmit = e => { e.preventDefault(); joinCode($('code').value); }; $('solo').onclick = () => { if (busy) return; go(); leave(); me = newPlayer('me', '', 0); startHost(); ready(); };
function pause(on) { $('pause').hidden = !on; if (on) { document.exitPointerLock?.(); key.clear(); const p = net.role !== 'solo'; $('room').hidden = !p; $('room').firstElementChild.textContent = PUBLIC.includes(net.code) ? 'Public heist' : `Room ${net.code}`; $('invite').hidden = !p; $('resume').focus(); } else lock(); }
$('resume').onclick = () => pause(false); $('menu').onclick = () => pause(true); $('quit').onclick = () => { $('pause').hidden = true; leave(); history.replaceState(null, '', location.pathname); state(''); attract(); }; $('invite').onclick = async () => { const u = location.origin + location.pathname + '?r=' + net.code; try { await navigator.clipboard.writeText(u); $('invite').textContent = 'Link copied'; } catch { prompt('Copy this link', u); } setTimeout(() => $('invite').textContent = 'Copy invite link', 2000); };
const mute = () => { wake(); setMute(!snd.mute); store.set('mute', snd.mute); for (const b of ['mute', 'mute2']) $(b).textContent = snd.mute ? 'Sound off' : 'Sound on'; }; $('mute').onclick = $('mute2').onclick = mute; if (store.get('mute', false)) mute();
for (const [i, k] of [['oSens', 'sens'], ['oFov', 'fov'], ['oQ', 'q'], ['oCalm', 'calm']]) { const e = $(i); if (e.type === 'checkbox') e.checked = opt[k]; else e.value = opt[k]; e.oninput = () => { opt[k] = e.type === 'checkbox' ? e.checked : +e.value; store.set('opt', opt); if (k === 'q') { autoQ = 2; view.quality(opt.q < 0 ? 2 : opt.q); quietT = 0; } }; } if (opt.q >= 0) view.quality(opt.q); else if (TOUCH) view.quality(autoQ = 0);
function drawLevel() { const l = lvlOf(prof.xp); $('lv').textContent = 'Level ' + l; $('lvbar').style.width = (prof.xp - xpFor(l)) / (xpFor(l + 1) - xpFor(l)) * 100 + '%';[...$('skins').children].forEach((b, i) => { const no = SKINS[i].l > l; b.disabled = no; b.lastChild.textContent = no ? 'Level ' + SKINS[i].l : SKINS[i].n; b.setAttribute('aria-pressed', prof.skin === i); }); }
SKINS.forEach((s, i) => { const b = el('button'); b.type = 'button'; b.append(el('i', 'ph'), el('span', '', s.n)); b.onclick = () => { prof.skin = i; store.set('prof', prof); drawLevel(); play('pop', .6); }; $('skins').append(b); });
let pi = 0; const paint = () => { if (pi >= SKINS.length) return; const b = $('skins').children[pi]; b.firstChild.replaceWith(portrait(pi)); pi++; setTimeout(paint, 60); }; 
$('name').value = prof.name; if (SKINS[prof.skin]?.l > lvlOf(prof.xp)) prof.skin = 0; drawLevel(); attract(); setTimeout(paint, 700);
EMOTES.forEach((e, i) => { const b = el('button', '', e); b.type = 'button'; b.setAttribute('aria-label', 'Emote ' + (i + 1)); b.onclick = () => sendEmote(i); $('emotes').append(b); });
const code = new URLSearchParams(location.search).get('r'); if (code) { $('code').value = code.slice(0, 4).toUpperCase(); state(`You are invited to room ${$('code').value}. Press Join room.`); }
window.__t = { get S() { return S; }, get me() { return me; }, view, net, key, hit, look, opt, startHost, begin: (l, seed) => { startHost(l); }, tick };
