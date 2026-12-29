// The host's rules: collapse, furniture, loot, fights, scoring and bots. No DOM.
import { WEAR, TINTED, STYLES, twistOf, ITEMS, ID, LEVELS, PROPS, BOT_NAMES, SKINS } from './data.js';
import { B, ROUND, EVAC, R, CAP, G, clamp, toward, rng, tilt, genMap, drop, stands, near, cast, cellAt, cellPos, newPlayer, stepPlayer, setTilt, weight, value, comboOf } from './physics.js';
export const MAXP = 8;
const say = (S, k, o = {}) => S.ev.push({ k, ...o });
const live = S => S.players.filter(p => !p.out);
const r1 = v => Math.round(v * 100) / 100;
export const leapMult = t => 1 + 1.5 * clamp((t - EVAC) / (ROUND - EVAC), 0, 1);

export function newWorld(lvl, seed, players, ease = 0) {
  const m = genMap(lvl, seed), r = rng(seed ^ 0x5bd1), L = LEVELS[lvl];
  const S = { ease, lvl, seed, m, t: -4, over: 0, players, props: [], loot: [], nid: 1, ev: [], r, ambient: null, cracks: [], nextC: 6, broken: [], drip: 0, boss: null, drops: [], tw: twistOf(seed), bossAt: twistOf(seed) === 'early' ? 5 : 24 + r() * 8, E: { m, props: [], gm: 1, wet: 0, evac: 0, boing: twistOf(seed) === 'boing', fast: twistOf(seed) === 'fast' } };
  setTilt(S.E, 0); S.E.props = S.props; for (const b of m.boxes) if (b.cut) { b.log = 1; S.broken.push(b.id); }
  const steps = m.boxes.filter(b => b.k === 'step');
  for (let tries = 0; S.props.length < Math.min(120, m.solid.length * .8) && tries < 1200; tries++) {
    const k = L.props[r() * L.props.length | 0], P = PROPS[k], c = cellPos(m, m.solid[r() * m.solid.length | 0]), turn = r() < .5 && P.w !== P.d;
    const b = { on: 1, k, turn: turn ? 1 : 0, hx: (turn ? P.d : P.w) / 2, hy: P.h / 2, hz: (turn ? P.w : P.d) / 2, mu: P.mu, m: P.m, b: P.b || 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0, dy: 0, x: c[0] + (r() - .5) * 2, y: c[1] + P.h / 2 + .02, z: c[2] + (r() - .5) * 2 };
    let ok = !S.props.some(o => hits(b, o, .15)) && !steps.some(q => Math.abs(b.x - q.x) < b.hx + q.hx + .1 && Math.abs(b.z - q.z) < b.hz + q.hz + .1 && b.y + b.hy > q.y && b.y - b.hy < q.y + 4.2) /* nothing on the stairs, or over the stairwell to drop on them */ && !m.chutes.some(h => Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z) < 2.2); if (ok) near(m, b.x - b.hx, b.y - b.hy + .03, b.z - b.hz, b.x + b.hx, b.y + b.hy, b.z + b.hz, () => ok = false);
    if (ok) S.props.push(b);
  }
  const stash = []; for (let n = 0; n < 200 && stash.length < 8; n++) { const c = cellPos(m, m.solid[r() * m.solid.length | 0]); if (!stash.some(o => Math.hypot(o[0] - c[0], (o[1] - c[1]) * 2, o[2] - c[2]) < 9)) stash.push(c); } // a few rooms are packed, and never the same ones: the first holds the best of it
  stash.forEach((c, k) => { for (let i = 0; i < 5; i++) { let q = LEVELS[lvl].loot[r() * L.loot.length | 0]; if (!k) for (let j = 0; j < 4; j++) { const o = L.loot[r() * L.loot.length | 0]; if (ITEMS[o].v > ITEMS[q].v) q = o; } spawnLoot(S, k ? undefined : q, c[0] + (r() - .5) * 3, c[1] + 1, c[2] + (r() - .5) * 3); } });
  while (S.loot.length < 74) spawnLoot(S); for (let i = 0; i < 9; i++) spawnLoot(S, r() * 4 | 0);
  const pool = ['geese', 'cash', 'dark', 'moon', 'wet', 'quake', 'hot'].sort(() => r() - .5); S.plan = [[27, pool[0]], [54, pool[1]]];
  for (const p of players) spawn(S, p);
  return S;
}
// ---------- the Golden Goose: one bird everybody wants. It lays cash for whoever carries it, shows them to everyone, and any hit makes them drop it ----------
export const GG = ID.golden, EGG = 500;
export const golden = S => S.players.find(p => !p.out && p.st.includes(GG)) || S.loot.find(l => l.i === GG && !l.dead);
function stepGoose(S, dt) {
  const q = golden(S); S.gg ??= 16; if (S.boss?.got.includes(GG)) return;
  if (!q) { if (S.ggUp) { S.ggUp = 0; S.gg = S.t + 12; } if (S.t > S.gg && S.t < ROUND - 20) { const l = spawnLoot(S, GG); S.ggUp = 1; S.egg = 2.5; say(S, 'golden', { x: r1(l.x), y: r1(l.y), z: r1(l.z) }); } return; }
  if (q.st && q.stun <= 0 && (S.egg -= dt) <= 0) { S.egg = 2.5; const v = Math.round(EGG * (S.tw === 'gold' ? 2 : 1) * (q.bot ? 1 - .55 * S.ease : 1)); q.bank += v; q.s.eggs++; say(S, 'egg', { id: q.id, v }); }
}
export const jackpot = S => S.ambient?.k === 'hot' ? S.m.chutes[S.ambient.i] : null; // one chute pays double for a while
const rooms = S => S.ok || S.m.solid; // still standing
const hits = (a, b, g = 0) => Math.abs(a.y - b.y) < a.hy + b.hy + g && Math.abs(a.x - b.x) < a.hx + b.hx + g && Math.abs(a.z - b.z) < a.hz + b.hz + g;
export function spawn(S, p) {
  const { m, r } = S, keep = p.remote; let c, yaw = 0, far = 0;
  for (let k = 0; k < 24 && far < 8; k++) { // start clear of furniture, facing the longest view, never a wall
    const ok = rooms(S), q = cellPos(m, ok[r() * ok.length | 0]), a0 = r() * 6.28; c ||= q;
    const body = { x: q[0], y: q[1] + 1, z: q[2], hx: .4, hy: .9, hz: .4 }; if (S.props.some(b => hits(body, b)) || S.players.some(o => o !== p && !o.out && Math.hypot(o.x - q[0], o.y - q[1], o.z - q[2]) < 1.2)) continue; // not in a sofa, not in a colleague
    for (let i = 0; i < 16; i++) { const a = a0 + i * Math.PI / 8; let d = 0, mid = 0; for (const w of [-.6, -.3, 0, .3, .6]) { const ux = -Math.sin(a + w), uz = -Math.cos(a + w), edge = Math.min(14, (ux > 0 ? m.X - q[0] : q[0]) / Math.abs(ux || 1e-9), (uz > 0 ? m.Z - q[2] : q[2]) / Math.abs(uz || 1e-9)), l = cast(S.E, q[0], q[1] + 1.3, q[2], ux, 0, uz, edge)?.t ?? edge; d += l / 5; if (!w) mid = l; } if (mid < 6) d = Math.min(d, mid); /* a wide view into the building, not a gap beside a wall or a window to run out of */ if (d > far + .5) { far = d; yaw = a; c = q; } }
  }
  Object.assign(p, newPlayer(p.id, p.n, p.skin, p.bot), { x: c[0], y: c[1] + .1, z: c[2], yaw, zcd: .6 }); // no zipline takes you before you have landed
  p.remote = keep; p.h_ = null; p.nextDrop = 0; if (keep) { p.tx = p.x; p.ty = p.y; p.tz = p.z; p.tyaw = p.yaw; } if (p.bot) { p.sk = .8 + r() * .16 - S.ease * .24; p.ai = { greed: 2 - S.ease + r() * (6 - 3 * S.ease) | 0, nerve: 3 + r() ** .7 * 46, /* the greediest stay until it is nearly, or really, too late */ mean: r() * (1 - S.ease * .6), re: 0, still: 0 }; }
}
export function spawnLoot(S, i, x, y, z, v) {
  const { r, m } = S, pool = LEVELS[S.lvl].loot; if (i === undefined) { const a = pool[r() * pool.length | 0], b = pool[r() * pool.length | 0]; i = r() < .5 && ITEMS[a].v > ITEMS[b].v ? b : a; if (S.tw === 'fowl' && r() < .5) i = r() < .12 ? ID.goose : r() < .4 ? ID.penguin : ID.chicken; } if (S.school && ITEMS[i].fx.startsWith('p:')) i = ITEMS.findIndex(x => x.v > 0); /* no power-ups in class */
  if (x === undefined) { const ok = rooms(S), c = cellPos(m, ok[r() * ok.length | 0]); x = c[0] + (r() - .5) * 2.6; y = c[1] + 1; z = c[2] + (r() - .5) * 2.6; }
  const l = { id: S.nid++, i, x, y, z, vx: v?.[0] || 0, vy: v?.[1] || 0, vz: v?.[2] || 0, thr: 0, by: null, lk: 0, on: 0, ai: r() * 3, a: r() * 6.28, fuse: 0, rest: 0, sup: null, dead: 0 }; S.loot.push(l); return l;
}
const L2W = (S, x, y) => [x * S.E.c + y * S.E.s, -x * S.E.s + y * S.E.c], W2L = (S, x, y) => [x * S.E.c - y * S.E.s, x * S.E.s + y * S.E.c];

// ---------- destruction ----------
export function smash(S, ids, why, x, y, z) {
  const out = []; for (const i of ids) { const b = S.m.boxes[i]; if (b && b.br && !b.log) { b.on = 0; b.log = 1; out.push(i); S.broken.push(i); } } if (out.length) say(S, 'brk', { ids: out, w: why, x: r1(x), y: r1(y), z: r1(z) }); return out.length;
}
function collapse(S, dt) {
  const { m, r } = S, p = S.t / ROUND;
  for (const c of S.cracks) if ((c.t -= dt) <= 0) {
    c.dead = 1; const n = smash(S, c.ids, 'fall', c.x, c.y, c.z);
    if (n > 2 && r() < .34 + p * .3) { // debris takes the next floor down with it
      const [dx, dy] = W2L(S, 0, -B), q = { x: c.x + dx, y: c.y + dy, z: c.z }; if (q.y > 1 && q.x > 0 && q.x < m.X) fracture(S, q.x, q.y, q.z, c.r * .8, .45);
    }
  }
  S.cracks = S.cracks.filter(c => !c.dead);
  if ((S.nextC -= dt) > 0) return; S.nextC = (5.2 - 4.1 * p) * (.6 + r() * .8);
  const left = m.boxes.reduce((a, b) => a + (b.k === 'floor' && b.on ? 1 : 0), 0); if (left < m.total * .3) return;
  const ps = live(S), t = r() < .45 && ps.length ? ps[r() * ps.length | 0] : null, ok = rooms(S), c = cellPos(m, ok[r() * ok.length | 0]);
  t ? fracture(S, t.x + (r() - .5) * 4, t.y, t.z + (r() - .5) * 4, 1.6 + r() * 1.8, 1.25) : fracture(S, c[0], c[1], c[2], 2 + r() * 3 * (.5 + p), 1.25);
}
// the building sheds rooms, a few at a time, from one corner at the top until only a stump is left for the finale
function shed(S, dt) {
  const { m, r } = S, { nx, nz, nf } = m, n = nx * nz; S.sheds ||= []; S.cor ||= [r() < .5 ? 0 : nx - 1, r() < .5 ? 0 : nz - 1];
  for (const q of S.sheds) if ((q.t -= dt) <= 0) {
    q.dead = 1; const ids = drop(m, q.c).filter(i => m.boxes[i].on); for (const i of ids) { const b = m.boxes[i]; b.on = 0; b.log = 1; S.broken.push(i); } S.ok = m.solid.filter(c => stands(m, c)); say(S, 'shed', { c: q.c, ids });
    for (const c of q.c) if (stands(m, c - n) && r() < .3) { const [x, y, z] = cellPos(m, c); fracture(S, x, y, z, 1.7, .4); } // the rubble punches through the next floor
  }
  S.sheds = S.sheds.filter(q => !q.dead); if ((S.nextS = (S.nextS || 0) - dt) > 0) return; S.nextS = .35;
  const p = clamp((S.t - 9) / (ROUND - 15), 0, 1), low = c => m.chutes.reduce((a, h) => S.t < 82 && h.c % n === c ? Math.max(a, (h.c / n | 0) + 1) : a, 2), busy = new Set(S.sheds.flatMap(q => q.c.map(c => c % n)));
  if (m.lost.length + S.sheds.reduce((a, q) => a + q.c.length, 0) >= n * (nf - 2) * .85 * p ** 1.3) return;
  let best = -1, bs = -1e9; const can = c => m.ht[c] > low(c) && !busy.has(c); for (let c = 0; c < n; c++) if (can(c)) { const s = m.ht[c] - Math.hypot(c % nx - S.cor[0], (c / nx | 0) - S.cor[1]) * .85 + r() * 2.6; if (s > bs) { bs = s; best = c; } } if (best < 0) return;
  const cols = [best], i = best % nx, k = best / nx | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = i + a + nx * (k + b); if (i + a >= 0 && i + a < nx && k + b >= 0 && k + b < nz && cols.length < 3 && can(c) && m.ht[c] >= m.ht[best] && r() < .7) cols.push(c); }
  const deep = r() < .35 ? 2 : 1, c = []; for (const a of cols) for (let f = m.ht[a] - 1; f >= Math.max(low(a), m.ht[a] - deep); f--) c.push(a + n * f);
  const ids = []; for (const a of c) { const [x, y, z] = cellPos(m, a); near(m, x - 1.9, y + .1, z - 1.9, x + 1.9, y + 3.9, z + 1.9, b => { if (b.br > 1 && !b.dmg) { b.dmg = 1; ids.push(b.id); } }); }
  const [x, y, z] = cellPos(m, best); S.sheds.push({ t: 1.6, c }); say(S, 'crack', { ids, x: r1(x), y: r1(y - B + 3), z: r1(z), big: 1 });
}
function fracture(S, x, y, z, rad, t) {
  const ids = []; near(S.m, x - rad, y - rad, z - rad, x + rad, y + rad, z + rad, b => { if (b.br > 1 && !b.dmg && Math.hypot(b.x - x, b.y - y, b.z - z) < rad + .9) { b.dmg = 1; ids.push(b.id); } });
  if (!ids.length) return; S.cracks.push({ ids, t, x, y, z, r: rad }); say(S, 'crack', { ids, x: r1(x), y: r1(y), z: r1(z) });
}

// ---------- knockdowns, bombs, scoring ----------
const PAYBACK = 1000; // for flattening whoever flattened you last. That settles it: the other side gets no claim back
function spill(S, p, n) {
  const g = n ? p.st.indexOf(GG) : -1; if (g >= 0) p.st.push(p.st.splice(g, 1)[0]); // the goose always gets away first
  n = Math.min(n, p.st.length); p.s.drops += n;
  for (let k = 0; k < n; k++) { const i = p.st.pop(), a = S.r() * 6.28, [x, y] = W2L(S, Math.cos(a) * 4, 4 + S.r() * 2), l = spawnLoot(S, i, p.x - S.E.s, p.y + S.E.c, p.z, [x, y, Math.sin(a) * 4]); l.lk = .8; if (ITEMS[i].fx === 'bomb') { l.fuse = p.fuse; p.fuse = 0; } }
}
export function knock(S, p, vx, vy, vz, why, by, frac = .5) { // world velocity
  if (p.inv > 0 || p.stun > 0 || p.out) return false;
  if (p.pu === 'wrap') { p.pu = ''; p.pt = 0; p.inv = 1; say(S, 'pop', { id: p.id }); return false; }
  if (S.tw === 'pinball') { vx *= 2; vy *= 1.3; vz *= 2; }
  vx = clamp(vx, -30, 30); vy = clamp(vy, -30, 30); vz = clamp(vz, -30, 30); const n = Math.ceil(p.st.length * (S.tw === 'butter' ? 1 : frac)); Object.assign(p, { vx, vy, vz, stun: .85, inv: 2.2, dash: 0, np: 1, man: null, zip: null, hk: null, wall: 0, slide: 0, run: 0 }); p.s.bonked++; if (by) { by.s.bonks++; if (by.nem !== p.id) p.nem = by.id; }
  say(S, 'hit', { id: p.id, by: by?.id, why, vx: r1(vx), vy: r1(vy), vz: r1(vz), n }); spill(S, p, n); if (by && by.nem === p.id) { by.nem = null; by.bank += PAYBACK; by.s.even++; say(S, 'revenge', { id: by.id, on: p.id, v: PAYBACK }); } return true;
}
function boom(S, x, y, z, by) {
  say(S, 'boom', { x: r1(x), y: r1(y), z: r1(z) });
  for (const p of live(S)) { const dx = p.x - S.E.s - x, dy = p.y + S.E.c - y, dz = p.z - z, d = Math.hypot(dx, dy, dz); if (d < 5) { const [a, b] = L2W(S, dx, dy); knock(S, p, a / (d + .2) * 12, b / (d + .2) * 9 + 6, dz / (d + .2) * 12, 'boom', by, 1); } }
  for (const b of S.props) { const d = Math.hypot(b.x - x, b.y - y, b.z - z); if (d < 6) { const k = 30 / b.m / (d + .5); b.vx += (b.x - x) * k; b.vy += (b.y - y) * k + 3; b.vz += (b.z - z) * k; } }
  if (S.boss && Math.hypot(S.boss.x - x, S.boss.y + 1.5 - y, S.boss.z - z) < 5.5) hitBoss(S, by);
  const ids = []; near(S.m, x - 3.4, y - 3.4, z - 3.4, x + 3.4, y + 3.4, z + 3.4, b => { if (b.br && b.k !== 'facade' && Math.hypot(b.x - x, b.y - y, b.z - z) < 3.3) ids.push(b.id); }); smash(S, ids, 'boom', x, y, z);
}
function bank(S, p, items, combo, mult = 1) { const got = Math.round(items.reduce((a, i) => a + ITEMS[i].v, 0) * comboOf(combo) * mult * (S.tw === 'gold' ? 2 : 1) * (p.bot ? 1 - .55 * S.ease : 1)); p.bank += got; p.s.items += items.length; p.s.best = Math.max(p.s.best, got); return got; }
export function throwTop(S, p, dx, dy, dz) { // world direction
  if (p.out || p.stun > 0 || !p.st.length || S.t < 0) return; const l0 = Math.hypot(dx, dy, dz) || 1, i = p.st.pop(), v = 17; dx /= l0; dy /= l0; dz /= l0;
  const [vx, vy] = W2L(S, dx * v + p.vx * .6, dy * v + 2.2 + p.vy * .3), [ox, oy] = W2L(S, dx * .7, dy * .7 + 1.45), l = spawnLoot(S, i, p.x + ox, p.y + oy, p.z + dz * .7, [vx, vy, dz * v + p.vz * .6]);
  l.thr = 1.3; l.by = p.id; l.lk = .6; if (ITEMS[i].fx === 'bomb') { l.fuse = p.fuse; p.fuse = 0; } say(S, 'throw', { id: p.id, i });
}
export function leap(S, p) {
  if (p.out) return;
  if (S.t < EVAC) { // too early: a drone brings you back, minus your things
    const early = S.t < 20, n = early ? 0 : p.st.length, st = early ? p.st : [], fuse = early ? p.fuse : 0; if (!early) spill(S, p, 0); /* the drone is kind while you find your feet */ const keep = { st, fuse, bank: p.bank, s: p.s, ai: p.ai, tx: undefined }; spawn(S, p); Object.assign(p, keep, { inv: 2 }); say(S, 'rescue', { id: p.id, n, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); return;
  }
  p.out = 1; const k = leapMult(S.t), n = p.st.length, got = bank(S, p, p.st, n, k), bonus = Math.round(2500 * k); p.bank += bonus; p.st = []; p.fuse = 0; say(S, 'out', { id: p.id, v: got + bonus, m: r1(k) });
}

// ---------- furniture ----------
const AXES = [['x', 'vx', 'hx', 'fx'], ['y', 'vy', 'hy', 'fy'], ['z', 'vz', 'hz', 'fz']], by = [];
const rub = (b, f, n, k1, k2) => { const v = Math.hypot(b[k1], b[k2]), q = v > 0 ? Math.max(0, 1 - f * n / v) : 0; b[k1] *= q; b[k2] *= q; };
function stepProps(S, dt) {
  let b, was, stop, broke; const hit = w => { const sp = Math.abs(was); if (w.br === 1 && sp > 2.5 || w.br === 2 && sp > 4 && b.m > 1.5 || w.br === 3 && sp > 7.5 && b.m > 6) { (broke ||= []).push(w.id); return; } stop = w; };
  const { m, E } = S, g = G * E.gm, gx = g * E.s, gy = -g * E.c, slick = E.wet ? .35 : 1;
  S.pn = (S.pn || 0) + 1; for (let i = 0; i < S.props.length; i++) {
    b = S.props[i]; if (!b.on) continue; if (Math.abs(b.vx) > .06 || Math.abs(b.vz) > .06 || Math.abs(b.vy) > .5) b.nap = 0; else if (++b.nap > 30 && (S.pn + i) % 6) continue; /* lying still: a look every sixth step is enough to notice a missing floor */ b.vx += gx * dt; b.vy += gy * dt;
    by.length = 0; for (const o of S.props) if (o.on && o !== b && hits(b, o, 1)) by.push(o); // the few it could reach in this step
    const f = b.mu * slick * dt; if (b.fy) rub(b, f, Math.abs(gy), 'vx', 'vz'); if (b.fx) rub(b, f, Math.abs(gx), 'vy', 'vz');
    b.fx = b.fy = b.fz = 0; const y0 = b.y;
    for (const [q, v, h, F] of AXES) {
      b[v] = clamp(b[v], -15, 15); was = b[v]; const steps = Math.max(1, Math.ceil(Math.abs(was) * dt / .14));
      for (let n = 0; n < steps && b[v] === was; n++) {
        b[q] += was * dt / steps; stop = broke = null; near(m, b.x - b.hx, b.y - b.hy, b.z - b.hz, b.x + b.hx, b.y + b.hy, b.z + b.hz, hit);
        if (broke) { smash(S, broke, 'prop', b.x, b.y, b.z); if (!stop) b[v] = was * .72; }
        if (stop) { b[q] = was > 0 ? stop[q] - stop[h] - b[h] - .002 : stop[q] + stop[h] + b[h] + .002; b[F] = 1; if (Math.abs(was) > 3.4) say(S, 'thud', { x: r1(b.x), y: r1(b.y), z: r1(b.z), m: b.m, v: r1(Math.abs(was)) }); b[v] = Math.abs(was) > 1.6 ? -was * .15 : 0; if (b[v] === 0 && was === 0) break; }
      }
      for (const o of by) if (hits(b, o)) {
        const sd = Math.sign(b[q] - o[q]) || 1; if (was * sd < 0) { const u = (b.m * was + o.m * o[v]) / (b.m + o.m), lies = q === 'y' && sd > 0 && o.fy && o.dy < .004; /* on top of something that lies still: that is a floor. By only sharing speed with it, stacks kept falling without moving and never slept */ b[v] = !lies ? u : was < -1.6 ? was * .5 : 0; if (!lies || was < -1.6) o[v] = u; b[F] = 1; }
        const to = o[q] + sd * (b[h] + o[h] + .002), old = b[q]; b[q] = to; let bad = false; near(m, b.x - b.hx, b.y - b.hy, b.z - b.hz, b.x + b.hx, b.y + b.hy, b.z + b.hz, () => bad = true); if (bad) b[q] = old;
      }
    }
    b.dy = Math.abs(b.y - y0); if (b.x < -3 || b.x > m.X + 3 || b.z < -3 || b.z > m.Z + 3 || b.y > m.Y + 12 || b.y < -.2) { b.on = 0; say(S, 'gone', { i: S.props.indexOf(b) }); }
  }
}

function stepLoot(S, dt) {
  const { m, E } = S, near2 = live(S), g = G * .85 * E.gm; let l, rad, n;
  const t = b => {
    const dx = l.x - clamp(l.x, b.x - b.hx, b.x + b.hx), dy = l.y - clamp(l.y, b.y - b.hy, b.y + b.hy), dz = l.z - clamp(l.z, b.z - b.hz, b.z + b.hz), d2 = dx * dx + dy * dy + dz * dz; if (d2 >= rad * rad || d2 < 1e-9) return;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d; l.x += nx * (rad - d); l.y += ny * (rad - d); l.z += nz * (rad - d);
    const vn = (l.vx - (b.vx || 0)) * nx + (l.vy - (b.vy || 0)) * ny + (l.vz - (b.vz || 0)) * nz; if (vn < 0) { if (b.br === 1 && b.k !== 'facade' && vn < -9) { smash(S, [b.id], 'prop', l.x, l.y, l.z); return; } const e = vn < -2 ? 1.35 : 1; l.vx -= vn * nx * e; l.vy -= vn * ny * e; l.vz -= vn * nz * e; }
    if (-nx * E.s + ny * E.c > .6) { l.on = 1; l.sup = b; const f = Math.max(0, 1 - 3.4 * dt / n); l.vx *= f; l.vy *= f; l.vz *= f; }
  };
  for (l of S.loot) {
    const it = ITEMS[l.i]; rad = it.r * .8; l.lk = Math.max(0, l.lk - dt); l.thr = Math.max(0, l.thr - dt);
    if (l.fuse > 0 && (l.fuse -= dt) <= 0) { l.dead = 1; boom(S, l.x, l.y, l.z); continue; }
    const alive = it.fx === 'live' || it.fx === 'goose' || it.fx === 'gold';
    if (alive) {
      if ((l.ai -= dt) < 0) {
        l.ai = .5 + S.r() * 1.3; l.a += (S.r() - .5) * 2.5; let q = null, bd = 6; for (const p of near2) { const d = Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z); if (d < bd) { bd = d; q = p; } }
        if (q) { const [dx] = L2W(S, l.x - q.x, l.y - q.y); l.a = Math.atan2(l.z - q.z, dx) + (S.r() - .5); }
        if (l.on) { const [ux, uy] = W2L(S, 0, q ? 5 : 3); l.vx += ux; l.vy += uy; }
      }
      const [vx, vy] = L2W(S, l.vx, l.vy), nx = toward(vx, Math.cos(l.a) * 3, 16 * dt), nz = toward(l.vz, Math.sin(l.a) * 3, 16 * dt);[l.vx, l.vy] = W2L(S, nx, vy); l.vz = nz;
    } else if (l.on && l.rest > .5 && Math.hypot(l.vx, l.vy, l.vz) < .15 && E.s < .3 && l.sup?.on) { l.vx = l.vy = l.vz = 0; continue; } // asleep
    const q = it.fx === 'balloon' ? -.1 : 1; l.vx += E.s * g * q * dt; l.vy -= E.c * g * q * dt; l.on = 0;
    let sp = Math.hypot(l.vx, l.vy, l.vz); if (sp > 26) { l.vx *= 26 / sp; l.vy *= 26 / sp; l.vz *= 26 / sp; sp = 26; } n = Math.max(1, Math.ceil(sp * dt / .25));
    for (let k = 0; k < n; k++) {
      l.x += l.vx * dt / n; l.y += l.vy * dt / n; l.z += l.vz * dt / n;
      near(m, l.x - rad, l.y - rad, l.z - rad, l.x + rad, l.y + rad, l.z + rad, t); for (const b of S.props) if (b.on && Math.abs(b.y - l.y) < b.hy + rad && Math.abs(b.x - l.x) < b.hx + rad && Math.abs(b.z - l.z) < b.hz + rad) t(b);
    }
    l.rest = l.on ? (l.rest || 0) + dt : 0;
    if (l.x < -2 || l.x > m.X + 2 || l.z < -2 || l.z > m.Z + 2 || l.y < -.5 || l.y > m.Y + 25) l.dead = 1;
  }
}

// ---------- the Landlord: walks through walls towards whoever is richest, and takes everything they carry ----------
export const RENT = 1.75;
const prey = (S, b) => { const w = p => (value(p) + p.bank * .15 + 1500) / (Math.hypot(p.x - b.x, (p.y - b.y) * 1.5, p.z - b.z) + 25); return live(S).filter(p => p.inv <= 0 && p.id !== b.last).sort((a, b) => w(b) - w(a))[0]; }; // rich and near: no more marching past three full pockets to reach a fourth
function stepBoss(S, dt) {
  const { m, E, r } = S; let b = S.boss;
  if (!b) { if (S.t < S.bossAt) return; const far = rooms(S).map(c => cellPos(m, c)).filter(c => live(S).every(p => Math.hypot(c[0] - p.x, c[1] - p.y, c[2] - p.z) > 9)), at = S.players[0], off = c => Math.abs(c[1] - at.y) * 5 + Math.hypot(c[0] - at.x, c[2] - at.z), c = (S.school ? far.sort((a, b) => off(a) - off(b))[0] : far[r() * far.length | 0]) || cellPos(m, rooms(S)[0]); /* at school he does not keep the class waiting */ b = S.boss = Object.assign(newPlayer('boss', 'The Landlord', 0, true), { x: c[0], y: c[1] + .2, z: c[2], got: [], tgt: '', re: 0, lift: 0 }); say(S, 'boss', { x: r1(b.x), y: r1(b.y), z: r1(b.z) }); }
  if (S.t > ROUND - 6) { b.vx = b.vy = b.vz = 0; return; } b.stun = Math.max(0, b.stun - dt); b.lcd = Math.max(0, (b.lcd || 0) - dt); if (b.stun <= 0) b.mad = Math.max(0, (b.mad || 0) - dt); if (b.joy > 0) { b.joy -= dt; b.pose = 'cheer'; b.vx = b.vy = b.vz = 0; return; } b.fx.length = 0; b.brk.length = 0;
  let t = S.players.find(p => p.id === b.tgt); if (b.rest > 0) b.rest -= dt; /* a stroll between two visits */ else if ((b.re -= dt) <= 0 || !t || t.out) { b.re = 7; const q = prey(S, b); if (q && q !== t) { t = q; b.tgt = q.id; b.wait = 0; say(S, 'hunt', { id: q.id }); } else if ((!t || t.out) && (b.wait = (b.wait || 0) + dt) > 6) b.last = ''; } // nobody else left: the last victim gets 6 s of peace
  b.zc = Math.max(0, (b.zc || 0) - dt); const roam = !t || t.out; if (roam) { if ((b.rt = (b.rt || 0) - dt) <= 0) { const ok = rooms(S), c = cellPos(m, ok[r() * ok.length | 0]); b.rt = 4; b.at = { x: c[0], y: c[1] + .2, z: c[2] }; } t = b.at; } // nobody to visit: he inspects the building
  if (b.stun > 0) { if (b.zip) b.zc = 6; b.zip = b.zg = null; } if (b.stun > 0) { const h = cast(E, b.x, b.y + 1, b.z, 0, -1, 0, 40); if (h && !h.inside) b.y = Math.min(b.y, Math.max(b.y + 1 - h.t, b.y - 11 * dt)); } // knocked out in the air: down he comes
  // he cannot resist a zipline that is not much of a detour: he walks to its top, grabs hold and rides it down. On a stroll any one nearby will do
  const by = 3.2, zs = m.zips, top = z => z.a[1] >= z.b[1] ? [z.a, z.b] : [z.b, z.a], time = (p, q) => Math.max(Math.hypot(p[0] - q[0], p[2] - q[2]) / 5.4, Math.abs(p[1] - q[1]) / 3.1), me = [b.x, b.y, b.z], goal = [t.x, t.y, t.z], foot = p => [p[0], Math.floor(p[1] / B) * B + .1, p[2]];
  if (!b.zip && !b.zg && b.stun <= 0 && b.zc <= 0) { b.zc = .5; let best = roam ? 5 : time(me, goal) + 2.5; zs.forEach((z, i) => { if (z.off) return; const [u, v] = top(z), c = time(me, foot(u)) + (roam ? 0 : z.l / 9.5 + time(foot(v), goal)); if (c < best) { best = c; b.zg = { i, t: 0 }; } }); }
  if (b.zg) { const z = zs[b.zg.i], u = foot(top(z)[0]); if (z.off || (b.zg.t += dt) > 7) { b.zg = null; b.zc = 5; } else if (Math.hypot(b.x - u[0], b.z - u[2]) < 1.2 && Math.abs(b.y - u[1]) < .9) { b.zip = { i: b.zg.i, k: 0, v: 3 }; b.zg = null; b.lun = b.wind = b.puff = 0; say(S, 'bzip', { id: b.tgt }); } else t = { x: u[0], y: u[1], z: u[2], vx: 0, vz: 0 }; }
  const [ex, ey] = L2W(S, t.x - b.x, t.y - b.y), ez = t.z - b.z, d = Math.hypot(ex, ez) || 1, sp = roam && !b.zg ? Math.min(2.6, d * 2) * (b.stun > 0 ? 0 : 1) : Math.min(6.4, 4.4 + S.t / 45) * (b.mad > 0 ? 1.15 : 1) * (b.stun > 0 ? 0 : 1);
  // the grab: arms up, a moment to dodge, then he throws himself at where you are heading. A miss leaves him out of breath
  if (b.stun > 0) b.wind = b.lun = b.puff = 0; else if (b.puff > 0) { b.puff -= dt; b.vx = b.vy = b.vz = 0; b.pose = 'ground'; return; }
  if (!roam && !b.zg && !b.zip && b.stun <= 0 && !(b.wind > 0) && !(b.lun > 0) && b.lcd <= 0 && d > 2.6 && d < 6 && Math.abs(ey) < 1.3) { b.wind = .5 + .2 * S.ease; b.lcd = 5.5; say(S, 'lunge', { id: t.id }); }
  if (b.wind > 0) { b.wind -= dt; b.vx *= .8; b.vz *= .8; b.vy = 0; b.yaw = Math.atan2(-ex, -ez); b.pose = 'dash'; if (b.wind > 0) return; const ax = ex + clamp(t.vx || 0, -8, 8) * .22, az = ez + clamp(t.vz || 0, -8, 8) * .22, l = Math.hypot(ax, az) || 1; b.lx = ax / l; b.lz = az / l; b.lun = .46; }
  // he does not climb: he drifts straight up or down through the floors, breaking them on the way
  b.yaw = Math.atan2(-ex, -ez); const k = 1 - Math.exp(-dt * 5), up = Math.abs(ey) > 1.6 ? Math.sign(ey) * 3.1 : 0; b.vx += (ex / d * sp - b.vx) * k; b.vz += (ez / d * sp - b.vz) * k; b.vy = up && b.stun <= 0 ? up : clamp(ey * 3, -5, 3) * (b.stun > 0 ? 0 : 1);
  if (b.lun > 0) { b.lun -= dt; b.vx = b.lx * 12.5; b.vz = b.lz * 12.5; b.yaw = Math.atan2(-b.lx, -b.lz); if (b.lun <= 0) b.puff = .8; }
  if (b.zip) { const z = zs[b.zip.i], [u, v] = top(z), q = b.zip; q.v = Math.min(10.5, q.v + 9 * dt); q.k += q.v * dt / z.l; const k = Math.min(1, q.k), j = 1 - Math.exp(-dt * 10), dl = [0, 1, 2].map(i => (v[i] - u[i]) / z.l * q.v), f = [0, 1, 2].map(i => u[i] + (v[i] - u[i]) * k), e = k < .5 ? u : v, w = Math.min(1, Math.min(k, 1 - k) * z.l / 2.5); f[1] = (f[1] - by) * w + (foot(e)[1] + f[1] - e[1]) * (1 - w); /* hangs under the line, stands on the floor at both ends */ b.x += (f[0] - b.x) * j + dl[0] * dt * (1 - j); b.y += (f[1] - b.y) * j + dl[1] * dt * (1 - j); b.z += (f[2] - b.z) * j + dl[2] * dt * (1 - j); [b.vx, b.vy] = L2W(S, dl[0], dl[1]); b.vz = dl[2]; b.yaw = Math.atan2(-b.vx, -b.vz); b.pose = 'hang'; if (z.off || q.k >= 1) { b.zip = null; b.zc = 6; } }
  else { if (d < 1 && !(b.lun > 0)) { b.vx *= .8; b.vz *= .8; } const [lx, ly] = W2L(S, b.vx, b.vy); b.x = clamp(b.x + lx * dt, .8, m.X - .8); b.y = clamp(b.y + ly * dt, 0, m.Y); b.z = clamp(b.z + b.vz * dt, .8, m.Z - .8); b.pose = b.stun > 0 ? 'stun' : b.lun > 0 || !roam && !b.zg && d < 2.6 && Math.abs(ey) < 2 ? 'dash' : 'ground'; }
  if (b.stun <= 0 && !b.zip) { const cx = b.x - E.s * 1.5, cy = b.y + E.c * 1.5, ids = []; near(m, cx - .95, cy - 1.3, b.z - .95, cx + .95, cy + 1.25, b.z + .95, w => { if (w.br && w.k !== 'facade') ids.push(w.id); }); if (ids.length) smash(S, ids, 'boss', b.x, b.y + 1, b.z); }
  for (const p of live(S)) if (b.stun <= 0 && Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) < RENT) { const n = p.st.length, v = value(p); if (p.inv > 0 || p.stun > 0 || p.id === b.last) continue; if (p.pu !== 'wrap') { b.got.push(...p.st); p.st = []; p.fuse = 0; } if (knock(S, p, ex / d * 9, 6, ez / d * 9, 'landlord', null, 1)) say(S, 'rent', { id: p.id, n, v }); b.re = 0; b.tgt = ''; b.last = p.id; b.joy = 2.6; b.rest = 4 + 3 * S.ease; b.lun = b.wind = 0; if (b.zip) b.zc = 6; b.zip = b.zg = null; break; }
}
export const bounce = p => { Object.assign(p, { vy: 9.5, dbl: 1, dcd: 0, hk: null, man: null }); }; // off a head, with everything ready again
export function hitBoss(S, by) { const b = S.boss; if (!b || b.stun > .4) return false; b.stun = 3.6 + .9 * S.ease; b.mad = 5; b.joy = 0; const n = b.got.length; for (const i of b.got.splice(0)) { const a = S.r() * 6.28, [x, y] = W2L(S, Math.cos(a) * 4, 5), l = spawnLoot(S, i, b.x - S.E.s * 1.6, b.y + S.E.c * 1.6, b.z, [x, y, Math.sin(a) * 4]); l.lk = .5; } if (by) by.s.bonks++; say(S, 'down', { id: by?.id, n }); return true; }
// ---------- revenge from above: anyone already out can drop a piano on the richest thief still inside ----------
export function dropPiano(S, p) {
  if (!p.out || S.over || S.t > ROUND - 4 || S.t < (p.nextDrop || 0)) return; const t = live(S).filter(q => q.inv <= 0).sort((a, b) => b.bank + value(b) - a.bank - value(a))[0]; if (!t) return;
  p.nextDrop = S.t + 6; S.drops.push({ x: t.x, y: t.y, z: t.z, t: S.t + 1.35, by: p.id }); say(S, 'drop', { id: t.id, by: p.id, x: r1(t.x), y: r1(t.y), z: r1(t.z) });
}
function stepDrops(S) {
  for (const d of S.drops) if (S.t >= d.t) {
    d.done = 1; const by = S.players.find(p => p.id === d.by), ids = []; near(S.m, d.x - 1.1, d.y - .6, d.z - 1.1, d.x + 1.1, d.y + B + .3, d.z + 1.1, b => { if (b.br && b.k !== 'facade') ids.push(b.id); });
    say(S, 'slam', { x: r1(d.x), y: r1(d.y), z: r1(d.z) }); for (const p of live(S)) { const dx = p.x - d.x, dz = p.z - d.z, l = Math.hypot(dx, dz) || 1; if (l < 1.75 && Math.abs(p.y - d.y) < 2.2) knock(S, p, dx / l * 8, 5, dz / l * 8, 'piano', by); }
    if (S.boss && Math.hypot(S.boss.x - d.x, S.boss.y - d.y, S.boss.z - d.z) < 2.4) hitBoss(S, by); smash(S, ids, 'boom', d.x, d.y, d.z);
  }
  S.drops = S.drops.filter(d => !d.done); if (S.tw === 'pianos' && S.t > 6 && S.t < ROUND - 6 && S.r() < .006) { const a = live(S), t = a[S.r() * a.length | 0]; if (t && t.inv <= 0) { S.drops.push({ x: t.x, y: t.y, z: t.z, t: S.t + 1.35, by: '' }); say(S, 'drop', { id: t.id, by: '', x: r1(t.x), y: r1(t.y), z: r1(t.z) }); } } for (const p of S.players) if (p.bot && p.out && S.r() < .0009) dropPiano(S, p);
}
export const outside = (m, p) => p.x < -1 || p.x > m.X + 1 || p.z < -1 || p.z > m.Z + 1;
export function stepWorld(S, dt) {
  if (S.over) return; S.t += dt; if (S.hold && S.t > S.hold) S.t = S.hold; /* crime school waits for its pupil */ const { E, r, m } = S; setTilt(E, tilt(S.lvl, S.t), clamp(S.t / ROUND, 0, 1) * 1.5);
  if (S.t < 0) { for (const p of S.players) if (p.bot) stepPlayer(p, {}, E, dt); stepProps(S, dt); stepLoot(S, dt); return; }
  while (S.plan.length && S.t > S.plan[0][0]) {
    const up = m.chutes.map((h, i) => i).filter(i => !m.chutes[i].off); let [, k] = S.plan.shift(); if (k === 'hot' && !up.length) k = 'cash'; S.ambient = { k, t: 13, i: up[r() * up.length | 0] ?? 0 }; say(S, 'chaos', { c: k, i: S.ambient.i });
    if (k === 'geese') for (let i = 0; i < 9; i++) spawnLoot(S, ID.goose); if (k === 'cash') for (let i = 0; i < 34; i++) spawnLoot(S, r() < .2 ? ID.moneybag : ID.cash);
    if (k === 'quake') for (let i = 0; i < 6; i++) { const ok = rooms(S), c = cellPos(m, ok[r() * ok.length | 0]); fracture(S, c[0], c[1], c[2], 2.5 + r() * 2, .8 + r() * 3); }
  }
  if (S.ambient && (S.ambient.t -= dt) <= 0) S.ambient = null; E.gm = S.ambient?.k === 'moon' || S.tw === 'moon' ? .42 : 1; E.wet = S.ambient?.k === 'wet' || S.tw === 'wet' ? 1 : 0;
  if (!E.evac && S.t > EVAC) { E.evac = 1; say(S, 'evac'); }
  if ((S.drip -= dt) < 0) { S.drip = 1.3; if (S.loot.length < 95) spawnLoot(S, r() < .14 ? r() * 4 | 0 : undefined); }
  if (!S.hold) { collapse(S, dt); shed(S, dt); } stepGoose(S, dt); stepBoss(S, dt); stepDrops(S);
  for (const p of S.players) if (p.bot && !p.out) { stepPlayer(p, botThink(S, p, dt), E, dt); }
  for (const p of S.players) if (p.brk.length) { const n = smash(S, p.brk.splice(0), 'player', p.x, p.y + 1, p.z); if (p.remote) p.s.smash += n; }
  stepProps(S, dt); stepLoot(S, dt);
  const ps = live(S);
  for (const p of ps) {
    const cx = p.x - E.s * .9, cy = p.y + E.c * .9;
    if (p.remote) { p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt); p.inv = Math.max(0, p.inv - dt); }
    if (!p.remote && outside(m, p)) { leap(S, p); continue; }
    p.np = Math.max(0, p.np - dt); if (p.pu && (p.pt -= dt) <= 0) p.pu = '';
    if (p.fuse > 0 && (p.fuse -= dt) <= 0) { const k = p.st.findIndex(i => ITEMS[i].fx === 'bomb'); if (k >= 0) p.st.splice(k, 1); p.inv = 0; p.fuse = 0; boom(S, cx, cy, p.z); }
    if (p.st.some(i => ITEMS[i].fx === 'goose') && (p.tick -= dt) <= 0) { p.tick = 3 + r() * 2; say(S, 'honk', { id: p.id }); const k = p.st.findIndex(i => ITEMS[i].fx !== 'goose'); if (k >= 0) { const [i] = p.st.splice(k, 1), l = spawnLoot(S, i, cx, cy, p.z, [(r() - .5) * 8, 4, (r() - .5) * 8]); l.lk = .8; if (ITEMS[i].fx === 'bomb') { l.fuse = p.fuse; p.fuse = 0; } } }
    if (p.stun <= 0) for (const l of S.loot) {
      if (l.dead) continue; const it = ITEMS[l.i], dx = cx - l.x, dy = cy - l.y, dz = p.z - l.z, far = p.pu === 'magnet' ? 7 : 1.15 + it.r; if (dy > far || dy < -far || dx > far || dx < -far) continue; const d = Math.hypot(dx, dy, dz);
      if (l.thr > 0 && l.by !== p.id) { if (d < .95 + it.r && Math.hypot(l.vx, l.vy, l.vz) > 7) { const by = S.players.find(o => o.id === l.by), [vx, vy] = L2W(S, l.vx, l.vy); if (knock(S, p, vx * .55, 4.5, l.vz * .55, l.i, by)) { l.vx *= -.3; l.vy *= -.3; l.vz *= -.3; } l.thr = 0; } continue; }
      if (p.pu === 'magnet' && d < 7 && l.lk <= 0 && p.st.length < CAP) { l.rest = 0; l.vx += dx / (d + .1) * 70 * dt; l.vy += dy / (d + .1) * 70 * dt; l.vz += dz / (d + .1) * 70 * dt; }
      if (d > 1.15 + it.r || l.lk > 0 || p.np > 0) continue;
      if (it.fx.startsWith('p:')) { l.dead = 1; p.pu = it.fx.slice(2); p.pt = 11; say(S, 'pup', { id: p.id, i: l.i }); continue; }
      if (p.st.length >= CAP) continue; l.dead = 1; p.st.push(l.i); p.np = .06; if (it.fx === 'bomb') p.fuse = Math.min(p.fuse > 0 ? p.fuse : 99, l.fuse || 13); say(S, 'get', { id: p.id, i: l.i });
    }
    for (const h of m.chutes) if (!h.off && p.st.length && Math.hypot(cx - h.x, cy - h.y, p.z - h.z) < 1.75) { const n = p.st.length, hot = h === jackpot(S) ? 1 : 0, got = bank(S, p, p.st, n, 1 + hot); p.st = []; p.fuse = 0; say(S, 'bank', { id: p.id, v: got, n, x: h.x, y: h.y, z: h.z, hot }); }
    for (const b of S.props) {
      if (!b.on || Math.abs(b.y - cy) > b.hy + 1.1 || Math.abs(b.x - cx) > b.hx + 1.1 || Math.abs(b.z - p.z) > b.hz + .45) continue; const dx = clamp(cx, b.x - b.hx, b.x + b.hx) - cx, dy = clamp(cy, b.y - b.hy, b.y + b.hy) - cy, dz = clamp(p.z, b.z - b.hz, b.z + b.hz) - p.z, d = Math.hypot(dx, dy, dz) || .01; if (d > .75) continue;
      const nx = -dx / d, ny = -dy / d, nz = -dz / d, vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn > 4.4 && b.m > 1.5) { const [vx, vy] = L2W(S, b.vx, b.vy); knock(S, p, vx * .9, Math.max(3, vy * .5 + 3), b.vz * .9, b.k, null); }
      else { const [wx, wy] = L2W(S, nx, ny), pv = -(p.vx * wx + p.vy * wy + p.vz * nz); if (pv > 1) { const f = (p.dash > 0 ? 160 : 26) / b.m * dt; b.vx -= nx * f; b.vz -= nz * f; } }
    }
  }
  const bo = S.boss; if (bo && bo.stun <= 0) for (const l of S.loot) if (l.thr > 0 && Math.hypot(l.x - bo.x + E.s * 1.5, l.y - bo.y - E.c * 1.5, l.z - bo.z) < 1.5) { l.thr = 0; l.vx *= -.4; l.vy *= -.4; l.vz *= -.4; hitBoss(S, S.players.find(p => p.id === l.by)); break; }
  for (const a of ps) if (a.dash > 0 && !a.out) for (const b of ps) { if (a === b || b.out || Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 1.55) continue; if (knock(S, b, a.vx * .7, 4.5, a.vz * .7, 'tackle', a)) a.dash = Math.min(a.dash, .05); }
  for (const a of ps) if (a.vy < -2 && !a.on && a.stun <= 0 && !a.out) { // feet first onto somebody's head: they drop a random handful, you bounce off
    const top = S.tw === 'tiny' ? 1 : 1.75, over = (b, h, w, u = .9) => { const d = a.y - b.y; return d > h - u && d < h + .4 && Math.hypot(a.x - b.x, a.z - b.z) < w; };
    for (const b of ps) { if (a === b || b.out || b.inv > 0 || b.stun > 0 || a.vy - b.vy > -2.5 || a.bot && a.ai.nap > 0 /* only dancing */ || !over(b, top, .85)) continue; const st = b.st; for (let i = st.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [st[i], st[j]] = [st[j], st[i]]; } if (knock(S, b, a.vx * .25, 1, a.vz * .25, 'stomp', a, .3 + r() * .4)) { a.s.stomps++; if (a.bot) bounce(a); break; } }
    if (S.boss && !(a.bot && (a.ai.kb ||= r() < .6 ? 1 : 2) === 1) && over(S.boss, 2.7, 1.25, 1.2) && /* most bots only ever land on him by accident, and that does not count */ // his shoulders count: a ceiling leaves no room to stand on his head
       hitBoss(S, a)) { say(S, 'bounce', { id: a.id }); if (a.bot) bounce(a); }
  }
  for (const l of S.loot) if (!l.dead && l.by !== null) for (const h of m.chutes) if (!h.off && Math.hypot(l.x - h.x, l.y - h.y, l.z - h.z) < 1.6) { const p = S.players.find(o => o.id === l.by); if (!p || p.out || ITEMS[l.i].fx.startsWith('p:')) continue; l.dead = 1; say(S, 'bank', { id: p.id, v: bank(S, p, [l.i], 1, h === jackpot(S) ? 2.5 : 1.25), n: 1, x: h.x, y: h.y, z: h.z, far: 1 }); }
  S.loot = S.loot.filter(l => !l.dead);
  if (!live(S).length) S.t = Math.min(ROUND, S.t + dt * 5); // everybody is out: hurry up and fall
  if (S.t >= ROUND) finish(S);
}
function finish(S) {
  S.over = 1; for (const p of S.players) if (!p.out) { p.lost = value(p) + Math.round(p.bank / 2); p.bank = Math.round(p.bank / 2); p.splat = 1; } else p.splat = 0;
  const aw = [], more = [], cash = n => '$' + Math.round(n).toLocaleString('en-US'), give = (t, f, min, u) => { const p = [...S.players].sort((a, b) => f(b) - f(a))[0]; if (p && f(p) >= min) (aw.some(a => a.id === p.id) ? more : aw).push({ id: p.id, t, n: u(Math.round(f(p))) }); };
  give('Goose parent of the year', p => p.s.eggs, 3, n => n + ' eggs'); give('Holds a grudge', p => p.s.even, 2, n => n + ' paybacks'); give('Biggest single haul', p => p.s.best, 12000, cash); give('Human wrecking ball', p => p.s.smash, 6, n => n + ' smashed'); give('Tackle champion', p => p.s.bonks, 2, n => n + ' bonks'); give('Walks all over people', p => p.s.stomps, 2, n => n + ' heads'); give('Never touched the floor', p => p.s.wall, 5, n => n + ' wall runs'); give('Professional victim', p => p.s.bonked, 3, n => n + ' bonks'); give('Butterfingers', p => p.s.drops, 4, n => n + ' dropped'); give('Pancake of the match', p => p.splat ? p.lost : 0, 1, n => cash(n) + ' lost');
  give('Sticky fingers', p => p.s.items, 4, n => n + ' items'); give('Not a scratch', p => p.splat || p.s.bonked ? 0 : 1, 1, () => '0 bonks'); while (aw.length < 5 && more.length) aw.push(more.shift());
  say(S, 'over', { aw, crash: 1, r: [...S.players].sort((a, b) => b.bank - a.bank).map(p => ({ id: p.id, v: p.bank, splat: p.splat, items: p.s.items })) });
}

// ---------- bots ----------
const ways = m => { const o = [], nxz = m.nx * m.nz; for (const [k, e] of m.edges) { const [a, b] = k.split('|').map(Number), d = b - a; o[a * 3 + (d === 1 ? 0 : d === nxz ? 2 : 1)] = e; } return o; }, door = { cost: 0, at: null, brk: false }; // door: the answer of the last edge()
function edge(m, a, b) { if (a > b) { const q = a; a = b; b = q; } const d = b - a, w = d === 1 ? 0 : d === m.nx ? 1 : d === m.nx * m.nz ? 2 : -1, e = w < 0 ? null : (m.ways ||= ways(m))[a * 3 + w]; if (!e) return null; let cost = 1e9, at = null; for (let i = 0; i < e.ids.length; i++) { const id = e.ids[i], x = id < 0 ? null : m.boxes[id], c = !x || !x.on ? 0 : x.br === 1 ? .5 : x.br === 2 ? 1.6 : 1e9; if (c < cost) { cost = c; at = e.at[i]; } } if (!at) return null; door.cost = cost; door.at = at; door.brk = cost > 0; return door; }
function flood(S, from, avoid = -1) { // cheapest way from here to every room, given what is still standing and which room to stay out of
  const { m, E } = S, n = m.nx * m.nz * m.nf, d = new Float64Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), q = [from], qd = [0], nxz = m.nx * m.nz; d[from] = 0; const go = (du, u, v, rise) => { if (!stands(m, v)) return; const e = edge(m, u, v); if (!e) return; const c = du + 1 + e.cost + Math.max(0, rise) * 1.6 + (v === avoid ? 9 : 0); if (c < d[v]) { d[v] = c; prev[v] = u; q.push(v); qd.push(c); } };
  while (q.length) {
    let bi = 0; for (let i = 1; i < q.length; i++) if (qd[i] < qd[bi]) bi = i; const u = q[bi], du = qd[bi]; for (let i = bi + 1; i < q.length; i++) { q[i - 1] = q[i]; qd[i - 1] = qd[i]; } q.pop(); qd.pop(); /* in order: of two equal ones the older goes first */ if (du > d[u]) continue; const i = u % m.nx, k = (u / m.nx | 0) % m.nz, f = u / nxz | 0;
    if (i < m.nx - 1) go(du, u, u + 1, -E.s); if (i > 0) go(du, u, u - 1, E.s); if (k < m.nz - 1) go(du, u, u + m.nx, 0); if (k > 0) go(du, u, u - m.nx, 0); if (f < m.nf - 1) go(du, u, u + nxz, E.c); if (f > 0) go(du, u, u - nxz, -E.c);
  }
  return { d, prev };
}
// what a bot wants, done the way a person would: the head turns quickly but never snaps, and the legs already run the right way
export function botThink(S, p, dt) {
  const y = p.yaw, inp = decide(S, p, dt), a = p.ai, { m, E } = S; let w = p.yaw, go = inp.mz;
  if (go && !a.exit && S.t < EVAC) { // no walking out of a hole in the front of the building
    let vx = -Math.sin(w), vz = -Math.cos(w); const o = inp.dash ? 4.5 : 1; if (p.x < o && vx * E.c < 0 || p.x > m.X - o && vx * E.c > 0) vx = 0; if (p.z < o && vz < 0 || p.z > m.Z - o && vz > 0) vz = 0; const l = Math.hypot(vx, vz); if (l < .99) { inp.dash = false; if (l > .2) w = Math.atan2(-vx, -vz); else go = 0; }
  }
  const d = Math.atan2(Math.sin(w - y), Math.cos(w - y)); p.yaw = y + clamp(d, -dt * Math.min(15, 3 + Math.abs(d) * 9), dt * Math.min(15, 3 + Math.abs(d) * 9)); const q = w - p.yaw; inp.mz = go * Math.cos(q); inp.mx = -go * Math.sin(q); return inp;
}
function decide(S, p, dt) {
  const a = p.ai, { m, E, r } = S, inp = { mx: 0, mz: 0, hold: true, jump: false, dash: false, crouch: false, hook: false, hookHold: true };
  const bo = S.boss; if (bo && bo.tgt === p.id && bo.stun <= 0 && p.st.length && Math.hypot(bo.x - p.x, bo.y - p.y, bo.z - p.z) < 7 && p.stun <= 0 && r() < dt * .35) { const [ex, ey] = L2W(S, bo.x - p.x, bo.y - p.y); throwTop(S, p, ex, ey + .4, bo.z - p.z); }
  if (p.bank > (a.had || 0)) { a.nap = 9 * S.ease; a.had = p.bank; } // against new players, bots stop for a victory dance after every haul
  if (a.nap > 0 && S.t < EVAC && p.stun <= 0) { a.nap -= dt; a.still = 0; p.yaw += dt * 7; inp.jump = p.on > 0 && r() < dt * 2; return inp; }
  if (p.stun > 0 || p.man || p.zip) return inp; const cx = p.x - E.s * .9, cy = p.y + E.c * .9, here = cellAt(m, cx, cy, p.z); a.re -= dt; a.jc = (a.jc || 0) - dt; a.pan = Math.max(0, (a.pan || 0) - dt); a.still += dt;
  if (a.re <= 0 || (a.lid && !S.loot.some(l => l.id === a.lid))) {
    a.re = .8 + r() * .7; a.lid = 0; const hot = bo && bo.stun <= 0 && Math.hypot(bo.x - p.x, bo.y - p.y, bo.z - p.z) < 16, mine = hot && bo.tgt === p.id && p.st.length, F = flood(S, here, mine ? cellAt(m, bo.x, bo.y + 1, bo.z) : -1); let g = null; a.exit = 0;
    if (S.t > EVAC + a.nerve) { let bd = 1e9; for (let c = 0; c < F.d.length; c++) { const i = c % m.nx, k = (c / m.nx | 0) % m.nz, q = cellPos(m, c); for (const [ok, x, z] of [[i === 0, -4, q[2]], [i === m.nx - 1, m.X + 4, q[2]], [k === 0, q[0], -4], [k === m.nz - 1, q[0], m.Z + 4]]) if (ok && F.d[c] < bd) { bd = F.d[c]; g = { x, y: q[1] + 1.2, z, c }; } } a.exit = 1; }
    else if (mine && r() > .4 * S.ease || p.st.length >= a.greed || value(p) > 22000 - 14000 * S.ease || (p.fuse > 0 && p.fuse < 6)) { let bd = 1e9; for (const h of m.chutes) { const d = F.d[h.c] - (h === jackpot(S) ? 6 : 0); if (!h.off && d < bd) { bd = d; g = h; } } }
    else if (p.ai.mean > .45 && (g = golden(S))?.st && g !== p && g.inv <= 0 && F.d[cellAt(m, g.x, g.y + 1, g.z)] < 9) a.goal = g; // after the goose thief
    else { g = null; let bs = -1; const taken = new Set(S.players.filter(o => o !== p && o.ai).map(o => o.ai.lid)); /* somebody else is on it already */ for (const l of S.loot) { const c = cellAt(m, l.x, l.y, l.z); if (F.d[c] > 1e8) continue; const sc = ((ITEMS[l.i].v || 3000) + 400) / (F.d[c] * 4 + Math.hypot(l.x - p.x, l.z - p.z) * .4 + 3) * (.6 + r() * .8) * (taken.has(l.id) ? .3 : 1) * (hot && Math.hypot(l.x - bo.x, l.y - bo.y, l.z - bo.z) < 7 ? .3 : 1); if (sc > bs) { bs = sc; g = l; a.lid = l.id; } } }
    // no way there on foot: do what anybody would, and jump for the nearest one
    if (!g) g = (a.exit ? [[-4, p.z], [m.X + 4, p.z], [p.x, -4], [p.x, m.Z + 4]].map(([x, z]) => ({ x, y: cy + .3, z, c: here })) : p.st.length ? m.chutes.filter(h => !h.off) : S.loot).reduce((b, o) => { const d = Math.hypot(o.x - p.x, (o.y - p.y) * 1.5, o.z - p.z); return d < b[0] ? [d, o] : b; }, [1e9, null])[1];
    a.goal = g; a.path = null; if (g) { let c = g.c ?? cellAt(m, g.x, g.y, g.z), n = 0; const path = []; while (c !== here && c >= 0 && n++ < 99) { path.push(c); c = F.prev[c]; } if (c === here) a.path = path; }
  }
  if (!a.goal) return inp;
  while (a.path?.length && a.path[a.path.length - 1] === here) a.path.pop();
  let tx = a.goal.x, ty = a.goal.y, tz = a.goal.z, brk = a.exit && !a.path?.length;
  if (a.path?.length) { const c = a.path[a.path.length - 1], e = edge(m, here, c), q = cellPos(m, c); if (e) { [tx, ty, tz] = e.at; brk = e.brk; if (Math.hypot(tx - cx, ty - cy, tz - p.z) < 1.25) { tx += (q[0] - tx) * .7; ty += (q[1] + 1.4 - ty) * .7; tz += (q[2] - tz) * .7; } } else a.re = 0; }
  const [dx, dy] = L2W(S, tx - cx, ty - cy), dz = tz - p.z, hd = Math.hypot(dx, dz); p.yaw = Math.atan2(-dx, -dz); inp.mz = hd > .3 ? 1 : 0;
  if (dy > 1 && p.hcd <= 0 && !p.hk && a.jc <= 0) { const h = .9; inp.hook = true; inp.at = { x: tx - E.s * h, y: ty + E.c * h, z: tz }; a.jc = .5; }
  else if (dy > .5 && p.on && a.jc <= 0 && hd < 3) { inp.jump = true; a.jc = .35; }
  if (p.hk) inp.mz = dy > 1.2 ? 0 : 1;
  if (brk && hd < 2.6 && p.dcd <= 0) inp.dash = true;
  if (p.block > 0 && p.on && a.jc <= 0) { inp.jump = true; a.jc = .4; }
  if (Math.hypot(p.x - (a.lx || 0), p.y - (a.ly || 0), p.z - (a.lz || 0)) > 1.4) { a.lx = p.x; a.ly = p.y; a.lz = p.z; a.still = 0; }
  if (a.still > 1.3) { a.still = 0; a.pan = .5; a.pd = r() * 6.28; inp.jump = true; if (r() < .6) inp.dash = true; if (r() < .5) a.re = 0; }
  if (a.pan > 0) { p.yaw = a.pd; inp.mz = 1; if (inp.dash) p.yaw = a.pd; }
  const foe = p.nem && S.players.find(o => o.id === p.nem && !o.out && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 5); // whoever flattened me is worth a detour
  if (p.dcd <= 0 && S.t > 4 && r() < a.mean * dt * (a.goal?.st ? 9 : foe ? 9 - 6 * S.ease : 2.2)) for (const o of a.goal?.st ? [a.goal] : foe ? [foe] : S.players) { if (o === p || o.out || o.inv > 0 || !o.st.length && o !== foe) continue; const [ex, ey] = L2W(S, o.x - p.x, o.y - p.y), ez = o.z - p.z, d = Math.hypot(ex, ez); if (d < 5 && Math.abs(ey) < 1.2) { if (r() < .4 && p.st.length > 1) throwTop(S, p, ex, ey + d * .06, ez); else if (d < 3.4) { p.yaw = Math.atan2(-ex, -ez); inp.dash = true; inp.mz = 1; } break; } }
  // sees a grab or a charge coming, sometimes, and steps out of its way
  a.dc = Math.max(0, (a.dc || 0) - dt); const wise = .6 - .45 * S.ease, side = (vx, vz) => { p.yaw = Math.atan2(-vz, vx) + (r() < .5 ? Math.PI : 0); inp.mz = 1; a.pan = .3; a.pd = p.yaw; };
  if (bo && bo.tgt === p.id && bo.wind > 0 && bo.wind < .22 && a.dc <= 0) { a.dc = 2; if (r() < wise) { side(bo.x - p.x, bo.z - p.z); inp.dash = true; } }
  else if (a.dc <= 0) for (const o of S.players) if (o !== p && !o.out && o.dash > 0) { const ex = p.x - o.x, ez = p.z - o.z, l = Math.hypot(ex, ez); if (l < 4.5 && Math.abs(o.y - p.y) < 1.2 && (o.vx * ex + o.vz * ez) / l > 9) { a.dc = 1.5; if (r() < wise * .7) { side(ex, ez); inp.jump = p.on > 0; } break; } }
  if (p.on && p.run > .7 && r() < dt * .25) a.cr = .5; if ((a.cr = (a.cr || 0) - dt) > 0) inp.crouch = true;
  return inp;
}
export function makeBot(id, others = [], r = Math.random) { const used = others.map(p => p.n), left = SKINS.map((_, i) => i).filter(i => !others.some(p => p.skin === i)), names = BOT_NAMES.filter(n => !used.includes(n)); return newPlayer(id, names[r() * names.length | 0], left[r() * left.length | 0] ?? 0, true, r() < .4 ? 0 : WEAR.reduce((f, [l, b]) => f | (r() < .6 ? 0 : r() * l.length | 0) << b, (r() < .75 ? 0 : 1 + r() * (STYLES.length - 1) | 0) << TINTED)); } // regulars, with things they have earned
