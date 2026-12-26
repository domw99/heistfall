// node test.mjs [rounds] : full bot rounds on every level, plus one check per parkour move
import assert from 'node:assert';
import { TWISTS, twistOf, LEVELS, ITEMS } from './data.js';
import { cast, genMap, drop, stands, near, stepPlayer, newPlayer, tilt, setTilt, ROUND, R } from './physics.js';
import { newWorld, stepWorld, makeBot, throwTop, outside, knock, GG } from './world.js';

const N = +(process.argv[2] ?? 3);
const part = process.argv[3], only = k => !part || part === k; // node test.mjs 1 maps|more|twists|moves, so the four can run side by side
if (only('maps')) {
for (let lvl = 0; lvl < LEVELS.length; lvl++) {
  const t = { out: 0, bank: 0, bonk: 0, boom: 0, items: 0, zero: 0, n: 0, ms: 0, resc: 0, worst: 0 }, why = {}, brk = {}; let left = 0, boxes = 0;
  for (let seed = 1; seed <= N; seed++) {
    const ps = []; for (let i = 0; i < 8; i++) ps.push(makeBot('b' + i, ps)); assert(new Set(ps.map(p => p.n)).size === 8 && new Set(ps.map(p => p.skin)).size === 8, 'bots have different names and costumes');
    const S = newWorld(lvl, seed * 7919 + lvl, ps); boxes = S.m.boxes.length;
    for (let k = 0; !S.over && k < 60 * 130; k++) {
      const t0 = performance.now(); stepWorld(S, 1 / 60); const ms = performance.now() - t0; t.ms += ms; t.worst = Math.max(t.worst, ms);
      for (const e of S.ev) { assert(typeof e.k === 'string' && isNaN(e.k), 'event name overwritten'); if (e.k === 'out') t.outs = (t.outs || 0) + 1; if (e.k === 'hit') { t.bonk++; const w = typeof e.why === 'number' ? 'thrown' : e.why; why[w] = (why[w] || 0) + 1; } if (e.k === 'boom') t.boom++; if (e.k === 'slam') t.slam = (t.slam || 0) + 1; if (e.k === 'rent') t.rent = (t.rent || 0) + 1; if (e.k === 'down') t.down = (t.down || 0) + 1; if (e.k === 'rescue') t.resc++; if (e.k === 'brk') brk[e.w] = (brk[e.w] || 0) + e.ids.length; }
      if (!S.over) S.ev.length = 0; for (const p of ps) { p.fx.length = 0; assert(isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz), 'finite'); if (!p.out) assert(p.y > -1.5 && !outside(S.m, { ...p, x: p.x - Math.sign(p.x) * .8 }), 'inside'); }
    }
    assert(S.over, 'round ends'); assert(t.outs, 'escapes are announced'); left += S.m.boxes.filter(b => b.k === 'floor' && b.on).length / S.m.total;
    for (const p of ps) { t.n++; t.out += p.out; t.bank += p.bank; t.items += p.s.items; if (!p.s.items) t.zero++; }
  }
  console.log(LEVELS[lvl].n.padEnd(22), `boxes ${boxes} escaped ${(t.out / t.n * 100) | 0}% avg $${(t.bank / t.n) | 0} items ${(t.items / t.n).toFixed(1)} zero ${t.zero}/${t.n} bonks ${t.bonk / N | 0} booms ${(t.boom / N).toFixed(1)} rent ${((t.rent || 0) / N).toFixed(1)} downed ${((t.down || 0) / N).toFixed(1)} pianos ${((t.slam || 0) / N).toFixed(1)} rescues ${(t.resc / N).toFixed(1)} floor left ${(left / N * 100) | 0}% ${(t.ms / N / 6840).toFixed(2)}ms/step worst ${t.worst | 0}ms`, JSON.stringify(brk), JSON.stringify(why));
}
// ---- nobody starts a round staring at a wall
}
if (only('more')) {
{ let min = 99, n = 0, sum = 0; for (let i = 0; i < 18; i++) { const S = newWorld(i % LEVELS.length, 500 + i, Array.from({ length: 8 }, (_, j) => makeBot('b' + j))); for (const p of S.players) { const h = cast(S.E, p.x, p.y + 1.2, p.z, -Math.sin(p.yaw), 0, -Math.cos(p.yaw), 40), d = h ? h.t : 40; min = Math.min(min, d); sum += d; n++; } } console.log('view at spawn: shortest', min.toFixed(1), 'm, average', (sum / n).toFixed(1), 'm'); assert(min > 3, 'spawn view is open'); }
// ---- the building falls apart from the top, evenly in every map, and leaves nothing in the air
for (let l = 0; l < LEVELS.length; l++) { const ps = []; for (let i = 0; i < 8; i++) ps.push(makeBot('b' + i, ps)); const S = newWorld(l, 5 + l, ps), m = S.m, n = m.nx * m.nz, seen = {}; while (!S.over) { stepWorld(S, 1 / 60); S.ev.length = 0; for (const p of ps) p.fx.length = 0; for (const t of [30, 62, 104]) if (S.t >= t) seen[t] ??= Math.round(m.lost.length / n / m.nf * 100); }
  console.log(LEVELS[l].n, 'gone at 30/62/104 s:', Object.values(seen).join(' '), '%'); assert(seen[62] > 15 && seen[62] < 50 && seen[104] > 40, 'falls apart steadily'); for (const b of m.boxes) if (b.on && b.k !== 'base') { const f = Math.max(0, (b.y - (b.k === 'floor' ? 1 : 0)) / 4 | 0), a = Math.min(m.nx - 1, Math.max(0, b.x / 4 | 0)), c = Math.min(m.nz - 1, Math.max(0, b.z / 4 | 0)); let ok = b.k === 'parapet' ? m.ht.some(h => h === m.nf) : false; for (const [i, k] of [[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1]]) if (m.ht[a + i + m.nx * (c + k)] > f) ok = true; assert(ok, 'floating ' + b.k + ' at floor ' + f); } }
// ---- bots go easy on new players
if (N) { const avg = ease => { let sum = 0; for (let l = 0; l < LEVELS.length; l++) { const ps = []; for (let i = 0; i < 8; i++) ps.push(makeBot('b' + i, ps)); const S = newWorld(l, 77 + l, ps, ease); while (!S.over) { stepWorld(S, 1 / 60); if (!S.over) S.ev.length = 0; for (const p of ps) p.fx.length = 0; } sum += Math.max(...ps.map(p => p.bank)); } return sum / LEVELS.length | 0; }, hard = avg(0), easy = avg(1); console.log('winning bot, level 5+: $' + hard + ', level 1: $' + easy); assert(easy < hard * .8 && easy > 8000, 'easy bots are easier but still play'); }
// ---- the Golden Goose
{ let most = 0, eggs = 0, spawned = 0, held = new Set(); for (const seed of [42, 43]) { const ps = Array.from({ length: 8 }, (_, j) => makeBot('b' + j)), S = newWorld(1, seed, ps); while (!S.over) { stepWorld(S, 1 / 60); most = Math.max(most, ps.filter(p => p.st.includes(GG)).length + S.loot.filter(l => l.i === GG).length); for (const e of S.ev) { if (e.k === 'egg') { eggs++; held.add(e.id); } if (e.k === 'golden') spawned++; } S.ev.length = 0; for (const p of ps) p.fx.length = 0; } }
  assert(most === 1, 'never two golden geese: ' + most); assert(spawned >= 1 && eggs > 0, 'bots play with it'); console.log('golden goose:', spawned, 'visits,', eggs, 'eggs,', held.size, 'owners');
  const T = newWorld(1, 7, [makeBot('x'), makeBot('y')]), [x, y] = T.players; x.st = [GG, 5, 5, 5, 5]; x.inv = x.stun = 0; knock(T, x, 1, 1, 1, 'tackle', y); assert(!x.st.includes(GG) && T.loot.some(l => l.i === GG), 'any hit frees the goose'); }
// ---- revenge pays once, and settles it
{ const S = newWorld(0, 7, [makeBot('a'), makeBot('b')]), [x, y] = S.players; const hit = (p, by) => { p.inv = p.stun = 0; knock(S, p, 1, 1, 1, 'tackle', by); }; hit(x, y); hit(y, x); assert(x.bank === 1000 && y.bank === 0, 'revenge pays'); hit(x, y); assert(y.bank === 0, 'revenge for a revenge pays nothing'); hit(y, x); assert(x.bank === 2000, 'a fresh hit is a fresh grudge'); }
// ---- the jackpot chute pays double
{ const pay = hot => { const S = newWorld(0, 7, [makeBot('x')]), x = S.players[0], h = S.m.chutes[0]; S.t = 5; S.plan = []; S.tw = ''; S.loot = []; S.ambient = hot ? { k: 'hot', t: 9, i: 0 } : null; x.remote = 1; x.st = [5]; x.x = h.x; x.y = h.y - .9; x.z = h.z; stepWorld(S, 1 / 60); return x.bank; }; const a = pay(0), b = pay(1); assert(a > 0 && Math.abs(b - 2 * a) < 2, 'jackpot pays double ' + a + ' ' + b); }
// ---- one full round of every twist
}
if (only('twists')) {
for (const [i, k] of (N ? Object.keys(TWISTS) : []).entries()) {
  let seed = 1; while (twistOf(seed) !== k) seed++; const ps = Array.from({ length: 8 }, (_, j) => makeBot('b' + j)), S = newWorld(i % LEVELS.length, seed, ps); for (let q = 0; !S.over && q < 60 * 130; q++) { stepWorld(S, 1 / 60); if (!S.over) S.ev.length = 0; for (const p of ps) p.fx.length = 0; }
  assert(S.over && S.tw === k, 'twist round ends'); const got = ps.reduce((a, p) => a + p.bank, 0), out = ps.filter(p => p.out).length; assert(got > 20000 && out >= 3, 'twist ' + k + ' is playable: $' + got + ', ' + out + ' out'); console.log('twist', k.padEnd(7), out + ' of 8 out, avg $' + (got / 8 | 0));
}
// ---- every parkour move, in a test gym
}
if (only('moves')) {
const gym = (list, th = 0) => { const boxes = [[0, -.5, 0, 60, .5, 60], ...list].map(([x, y, z, hx, hy, hz, br = 0], id) => ({ id, k: 'wall', x, y, z, hx, hy, hz, br, on: 1 })); const m = { X: 500, Y: 100, Z: 500, zips: [], boxes, stamp: 0, seen: new Uint32Array(99), range: (a, b, c, d, e, f, fn) => fn(boxes) }; const E = { m, props: [], gm: 1, evac: 1 }; setTilt(E, th); return E; };
const run = (p, E, secs, f, dt = 1 / 60) => { const seen = new Set(); let top = -1e9; for (let t = 0; t < secs; t += dt) { stepPlayer(p, f(t, p), E, dt); for (const e of p.fx) seen.add(e[0]); p.fx.length = 0; seen.add(p.pose); top = Math.max(top, p.y); } return { seen, top }; };
const at = (x, y, z, yaw = 0) => Object.assign(newPlayer('a', 'a', 0), { x, y, z, yaw }), W = { mz: 1 };
{ const p = at(0, .05, 0), E = gym([]); run(p, E, 3, () => W); const v = Math.hypot(p.vx, p.vz); assert(v > 9 && v < 10, 'sprint ' + v); run(p, E, .35, () => ({})); assert(Math.hypot(p.vx, p.vz) < .3, 'stops'); assert(p.on, 'grounded'); }
{ const a = at(0, .05, 0), b = at(0, .05, 0); run(a, gym([]), 2, () => W); run(b, gym([]), 2, () => W, 1 / 144); assert(Math.abs(a.z - b.z) < .35, `frame-rate independent ${a.z} ${b.z}`); }
{ const p = at(0, .05, 0), q = run(p, gym([]), 1, t => ({ jump: t < .01, hold: true })); assert(q.top > 1.2 && q.top < 1.7, 'jump height ' + q.top); }
{ const go = (...at2) => { const p = at(0, .05, 0); let n = 0, was = 0; const q = run(p, gym([]), 2, t => { const j = at2.some(a => t >= a && t < a + .02); return { jump: j, hold: true }; }); return { ...q, p }; }, a = go(0, .3), b = go(0, .3, .6), c = go(0, .76); assert(a.seen.has('double') && a.top > 2.2 && a.top < 3, 'a second jump in the air ' + a.top); assert(Math.abs(a.top - b.top) < .01, 'but not a third ' + b.top); assert(!c.seen.has('double') && c.seen.has('jump'), 'a press just before landing is kept for the floor'); }
{ const p = at(0, .05, 5), q = run(p, gym([[0, .5, 0, 5, .5, .4]]), 1.6, () => W); assert(q.seen.has('vault'), 'vaults a low wall'); assert(p.z < -2, 'and keeps running ' + p.z); }
{ const p = at(0, .05, 5), q = run(p, gym([[0, 1.85, -2, 5, 1.85, 2]]), 2.6, t => ({ mz: 1, jump: t > .55 && t < .57, hold: true })); assert(q.seen.has('climb') && q.seen.has('mantle'), 'climbs a full storey ' + [...q.seen]); assert(q.top > 3.6, 'stands on top ' + q.top); }
{ const p = at(0, .05, 8, 0), q = run(p, gym([[.9, 3, -10, .2, 3, 30]]), 2.2, t => ({ mz: 1, jump: t > .6 && t < .62, hold: true })); assert(q.seen.has('wallrun'), 'wall run ' + [...q.seen]); }
{ const p = at(0, .05, 8, 0), q = run(p, gym([[.9, 3, -10, .2, 3, 30]]), 1.9, t => ({ mz: 1, jump: (t > .6 && t < .62) || (t > 1.3 && t < 1.32), hold: true })); assert(q.seen.has('walljump'), 'wall jump'); assert(p.x < -1.2, 'pushes away ' + p.x); }
{ const p = at(0, .05, 0), q = run(p, gym([]), 2.2, t => ({ mz: 1, crouch: t > 1.6 })); assert(q.seen.has('slide'), 'slide'); }
{ const p = at(0, 9, 0), q = run(p, gym([]), 1.4, (t, p) => ({ mz: 1, crouch: p.y < 2.5 })); assert(q.seen.has('roll') && !q.seen.has('ouch'), 'roll ' + [...q.seen]); }
{ const p = at(0, 12, 0), q = run(p, gym([]), 1.6, () => W); assert(q.seen.has('ouch'), 'hard landing'); }
{ const p = at(0, .05, 0); p.pitch = .9; const q = run(p, gym([[0, 9, -8, 6, .3, 6]]), 1.6, t => ({ hook: t < .02, hookHold: true, mz: 1 })); assert(q.seen.has('hook') && q.top > 5, 'hook lifts ' + q.top); }
{ const E = gym([[0, 1.5, -4, 3, 1.5, .1, 2]]), p = at(0, .05, 0), q = run(p, E, .7, t => ({ mz: 1, dash: t > .2 && t < .22 })); assert(q.seen.has('smash') && !E.m.boxes[1].on && p.brk.length === 1, 'dash breaks plaster'); assert(p.z < -4, 'and goes through'); }
{ const E = gym([]); E.m.zips = [{ a: [0, 9, 0], b: [0, 3, -20], l: Math.hypot(6, 20) }]; const p = at(0, 7, -.5), q = run(p, E, 1.6, () => ({})); assert(q.seen.has('zip'), 'zipline'); assert(p.z < -8, 'rides it ' + p.z); }
{ const p = at(0, .05, 0), E = gym([]); setTilt(E, .7); run(p, E, 1.2, () => ({ crouch: true, mz: 1 })); assert(p.x > 3, 'tilt slides you downhill ' + p.x); }
{ const st = []; for (let i = 0; i < 12; i++) st.push([0, (i + 1) / 3 - .1, -2 - i / 3, 1, .1, .19]); st.push([0, 3.9, -8.2, 1, .1, 2.3]); const p = at(0, .05, 0), q = run(p, gym(st), 1.7, () => W); assert(q.top > 3.9, 'runs up stairs ' + q.top); }
for (let l = 0; l < LEVELS.length; l++) { assert(Math.abs(tilt(l, 0)) < .02); for (let t = 0; t <= ROUND; t++) assert(Math.abs(tilt(l, t)) < .12, 'the building stays upright'); }
{ const a = genMap(0, 1), b = genMap(0, 1), c = genMap(0, 2); assert.deepEqual(a.boxes.map(q => q.x), b.boxes.map(q => q.x), 'same seed, same building'); assert.notDeepEqual(a.boxes.map(q => q.x + q.k), c.boxes.map(q => q.x + q.k), 'new seed, new building'); }
for (let l = 0; l < LEVELS.length; l++) for (let n = 0; n < 5; n++) { const S = newWorld(l, 60 + n, [newPlayer('a', 'x', 0)], 0); for (const q of S.m.boxes) if (q.k === 'step') assert(!S.props.some(b => Math.abs(b.x - q.x) < b.hx + q.hx && Math.abs(b.z - q.z) < b.hz + q.hz && b.y + b.hy > q.y && b.y - b.hy < q.y + 2), 'no furniture on the stairs'); for (const b of S.props) { const p = S.players[0]; assert(Math.abs(b.x - p.x) > b.hx || Math.abs(b.z - p.z) > b.hz || b.y - b.hy > p.y + 1.8 || b.y + b.hy < p.y, 'nobody starts inside furniture'); } }

for (let l = 0; l < LEVELS.length; l++) { // loot lies somewhere new every round
  const near = (a, b) => a.filter(p => b.some(q => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 1)).length / a.length, best = S => S.loot.filter(o => ITEMS[o.i].v).sort((a, b) => ITEMS[b.i].v - ITEMS[a.i].v).slice(0, 10), W = [...Array(8).keys()].map(i => newWorld(l, 9e8 / (i + 1) | 0, [newPlayer('a', 'x', 0)])); let s = 0, n = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) { s += near(best(W[i]), best(W[j])); n++; } console.log('same spot for the ten best things, map ' + l, (s / n * 100).toFixed(1) + ' %'); assert(s / n < .15, 'loot moves between rounds');
}
{ const S = newWorld(0, 5, [newPlayer('a', 'x', 0), newPlayer('b', 'y', 0)]), [a, b] = S.players; S.tw = ''; S.t = 5; S.loot.length = 0; S.E.boing = false; b.st = [0, 0, 0, 0, 0, 0]; b.inv = 0; a.st = []; Object.assign(a, { remote: 1, x: b.x, z: b.z, y: b.y + 1.9, tx: b.x, ty: b.y + 1.9, tz: b.z, vy: -6, on: 0, stun: 0 }); b.remote = 1; b.tx = b.x; b.ty = b.y; b.tz = b.z; S.ev.length = 0; stepWorld(S, 1 / 60); const h = S.ev.find(e => e.k === 'hit'); assert(h?.why === 'stomp' && h.by === 'a' && b.st.length < 6 && b.st.length > 0, 'a stomp shakes some loot loose, not all'); assert(S.loot.length >= 6 - b.st.length, 'and it is there to steal'); }
}
if (only('maps')) { // ziplines are clear of pillars and stairs, and the Landlord rides them without ever getting stuck on one
  let rides = 0; for (let l = 0; l < LEVELS.length; l++) { for (let s = 0; s < 6; s++) { const m = genMap(l, 900 + s); for (const z of m.zips) for (let q = 1; q < z.l - 1; q += .25) { const p = [0, 1, 2].map(i => z.a[i] + (z.b[i] - z.a[i]) * q / z.l); near(m, p[0] - .3, p[1] - 1.8, p[2] - .3, p[0] + .3, p[1], p[2] + .3, e => assert(!e.on || e.k !== 'col' && e.k !== 'step', 'a zipline runs through a ' + e.k)); } } }
  for (const l of [0, 3, 5]) { const S = newWorld(l, 77 + l, Array.from({ length: 6 }, (_, j) => makeBot('b' + j)), 0); let on = 0; for (let i = 0; i < 100 * 60 && !S.over; i++) { stepWorld(S, 1 / 60); for (const e of S.ev.splice(0)) if (e.k === 'bzip') rides++; on = S.boss?.zip ? on + 1 : 0; assert(on < 8 * 60, 'the Landlord is stuck on a zipline'); } }
  assert(rides >= 3, 'the Landlord rides ziplines, got ' + rides); console.log('ziplines ok, the Landlord rode', rides);
}
console.log((part || 'all') + ' checks passed');
