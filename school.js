// Crime School: a private building that waits for you. Each step ends when you really do the thing, never by reading
import { EVAC } from './physics.js';
import { ITEMS } from './data.js';

const T = (kb, pad, touch) => ({ kb, pad, touch }), far = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 5, a.z - b.z);
// k: name, t: title, s: what to do on keyboard, controller, touch. of: how much. see(event) or live(dt) return progress, go(S, me) points somewhere
const STEPS = [
  { t: 'Case the joint', s: T('Move the MOUSE to look around', 'Look around with the RIGHT STICK', 'Drag on the RIGHT side to look around'), of: 3, live: (dt, q) => Math.min(.2, Math.abs(q.dyaw) + Math.abs(q.dpitch)) },
  { t: 'Leg it', s: T('Run with WASD', 'Run with the LEFT STICK', 'Drag on the LEFT side to run'), of: 14, live: (dt, q) => Math.min(.5, q.moved) },
  { t: 'Hop', s: T('Press SPACE to jump, twice. Low furniture? Just run at it', 'Press A to jump, twice. Low furniture? Just run at it', 'Tap JUMP, twice. Low furniture? Just run at it'), of: 2, see: { jump: 1, vault: 1, double: 1, walljump: 1 } },
  { t: 'Slide', s: T('While running, hold SHIFT to slide', 'While running, hold B to slide', 'While running, hold SLIDE'), of: 1, see: { slide: 1 } },
  { t: 'Climb the wall', s: T('Run at a wall, jump and keep holding SPACE', 'Run at a wall, jump and keep holding A', 'Run at a wall, jump and keep holding JUMP'), of: 1, see: { climb: 1, mantle: 1 } },
  { t: 'Run on the wall', s: T('Run along a wall and press SPACE beside it. Press it again to kick off', 'Run along a wall and press A beside it. Press it again to kick off', 'Run along a wall and tap JUMP beside it. Tap again to kick off'), of: 1, see: { wallrun: 1 } },
  { t: 'Use the door. Any door', s: T('LEFT CLICK charges straight through walls and windows. Smash something', 'RT charges straight through walls and windows. Smash something', 'CHARGE goes straight through walls and windows. Smash something'), of: 1, see: { smash: 1, glass: 1 }, go: (S, me) => { let b = null, d = 1e9; for (const w of S.m.boxes) if (w.on && (w.br === 1 || w.br === 2) && w.k !== 'facade' && w.k !== 'floor' && w.hy > .6) { const e = far(w, { x: me.x, y: me.y + 1, z: me.z }); if (e < d) { d = e; b = w; } } return b && { x: b.x, y: b.y + .4, z: b.z, s: 'Smash this' }; } },
  { t: 'Swing', s: T('Aim up at a ceiling or a wall, hold RIGHT CLICK to grapple, then let go', 'Aim up at a ceiling or a wall, hold LT to grapple, then let go', 'Aim up at a ceiling or a wall, hold HOOK, then let go'), of: 1, see: { hook: 1 } },
  { t: 'Help yourself', s: T('Run into loot to take it. Collect 3 things', 0, 0), of: 3, see: { get: 1 }, go: (S, me) => { let b = null, d = 1e9; for (const l of S.loot) if (!l.dead && ITEMS[l.i].v > 0) { const e = far(l, me); if (e < d) { d = e; b = l; } } return b && { x: b.x, y: b.y + .5, z: b.z, s: ITEMS[b.i].n }; } },
  { t: 'Bank it', s: T('Loot only counts once it is down a green chute. Take yours to one', 0, 0), of: 1, see: { bank: 1 }, go: (S, me) => me.st.length ? null : STEPS[8].go(S, me) },
  { t: 'Sharing is throwing', s: T('Grab something and throw it with F. A hit makes people drop their loot', 'Grab something and throw it with X. A hit makes people drop their loot', 'Grab something and tap THROW. A hit makes people drop their loot'), of: 1, see: { throw: 1 }, go: (S, me) => me.st.length ? null : STEPS[8].go(S, me) },
  { t: 'Meet the Landlord', s: T('Arms up means he is about to grab: jump aside. Or hit him with thrown loot, or land on his head', 0, 0), of: 1, see: { down: 1, dodged: 1 }, on: S => { S.bossAt = 0; } },
  { t: 'Get out', s: T('The building is coming down. Jump out of a window! The later you go, the more it pays', 0, 0), of: 1, see: { out: 1 }, on: S => { S.hold = 0; S.rush = 1; if (S.boss) S.boss.rest = 60, S.boss.tgt = ''; }, go: (S, me) => { if (S.t < EVAC) return null; const { X, Z } = S.m, w = [[me.x, -1, 0], [X - me.x, 1, 0], [me.z, 0, -1], [Z - me.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; return { x: w[1] ? (w[1] < 0 ? 0 : X) : me.x, y: me.y + 1.6, z: w[2] ? (w[2] < 0 ? 0 : Z) : me.z, s: 'This way out' }; } },
];
export const COUNT = STEPS.length;
export function lesson(S, me, { mode, show, won }) {
  let i = -1, n = 0, wait = 0, was = null, tgt = null, tgtAt = 0, lunge = 0, keen = []; // keen: done while the last step was still being praised, so it counts for the next
  S.school = 1; S.hold = 2; S.plan = []; S.bossAt = S.gg = 1e9; S.ease = 1;
  const next = () => { i++; n = 0; wait = 0; const early = keen; keen = []; tgt = null; tgtAt = 0; const q = STEPS[i]; if (!q) { show(null); return; } q.on?.(S); draw(); for (const k of early) add(q.see?.[k]); };
  const draw = () => { const q = STEPS[i], s = q.s; show({ i, t: q.t, s: s[mode()] || s.kb, p: Math.min(1, n / q.of), done: !!wait, left: q.of > 1 && q.of < 4 && q.see ? `${Math.min(q.of, n)}/${q.of}` : '' }); };
  const add = v => { const q = STEPS[i]; if (!q || wait || !v) return; n += v; if (n >= q.of) { wait = 1.1; won(q.t); } draw(); };
  return {
    get i() { return i; }, get done() { return i >= STEPS.length; }, draw: () => STEPS[i] && draw(), next,
    event(k) { if (k === 'lunge') lunge = 2.2; if (k === 'rent') lunge = 0; if (wait) keen.push(k); else add(STEPS[i]?.see?.[k]); },
    // where the arrow points, looked up a few times a second
    target(now) { const q = STEPS[i]; if (!q?.go || wait) return null; if (now - tgtAt > 250) { tgtAt = now; tgt = q.go(S, me); } return tgt; },
    frame(dt) {
      if (S.t < 0) { was = null; return; } if (i < 0) next(); if (S.rush && S.t < EVAC) S.t = Math.min(EVAC + .01, S.t + dt * 22); /* the hour passes in three seconds */
      const q = { x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch }, d = was && { dyaw: q.yaw - was.yaw, dpitch: q.pitch - was.pitch, moved: me.on ? Math.hypot(q.x - was.x, q.z - was.z) : 0 }; was = q; if (d) add(STEPS[i]?.live?.(dt, d));
      if (lunge > 0 && (lunge -= dt) <= 0) add(STEPS[i]?.see?.dodged); if (wait && (wait -= dt) <= 0) next();
    },
  };
}
