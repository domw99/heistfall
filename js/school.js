// Crime School: a private building that waits for you. Each step ends when you really do the thing, never by reading
import { EVAC } from './physics.js';
import { ITEMS } from './data.js';

const T = (kb, pad, touch) => ({ kb, pad, touch }), far = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 5, a.z - b.z);
// the nearest wall panel on this floor. long: another one stands right beside it, so there is wall enough to run along
const wall = (S, me, long, name) => { const l = S.m.boxes.filter(w => w.on && w.k === 'wall' && w.hy > 1 && Math.abs(w.y - w.hy - me.y) < .8); let b = null, d = 1e9; for (const w of l) { const e = far(w, { x: me.x, y: w.y, z: me.z }); if (e < d && (!long || l.some(o => o !== w && Math.hypot(o.x - w.x, o.z - w.z) < 2.3 && Math.min(Math.abs(o.x - w.x), Math.abs(o.z - w.z)) < .1))) { d = e; b = w; } } return b && { x: b.x, y: me.y + 1.7, z: b.z, s: name }; };
const loot = (S, me) => { let b = null, d = 1e9; for (const l of S.loot) if (!l.dead && ITEMS[l.i].v > 0 && !ITEMS[l.i].fx) { const e = far(l, me); if (e < d) { d = e; b = l; } } return b && { x: b.x, y: b.y + .5, z: b.z, s: ITEMS[b.i].n }; };
// the nearest place to catch a zipline: well before its lower end, hands up from the floor below it
export const line = (S, me) => { let b = null, d = 1e9; for (const z of S.m.zips) if (!z.off) for (let t = .1; t < .8; t += .05) { const p = [0, 1, 2].map(i => z.a[i] + (z.b[i] - z.a[i]) * t), e = far({ x: p[0], y: p[1] - 2.4, z: p[2] }, me); if (e < d) { d = e; b = { x: p[0], y: p[1], z: p[2], s: 'Zipline' }; } } return b && Object.assign(b, { far: d }); };
// t: title, s: what to do on keyboard, controller, touch, of: how much, w: praise, h: help when it takes long. see(event) or live(dt) return progress, go(S, me) points somewhere
const STEPS = [
  { t: 'Case the joint', w: 'Very shifty', s: T('Move the MOUSE to look around', 'Look around with the RIGHT STICK', 'Drag on the RIGHT side to look around'), of: 3, live: (dt, q) => Math.min(.2, Math.abs(q.dyaw) + Math.abs(q.dpitch)) },
  { t: 'Leg it', w: 'Look at you go', s: T('Run with WASD', 'Run with the LEFT STICK', 'Drag on the LEFT side to run'), of: 14, live: (dt, q) => Math.min(.5, q.moved) },
  { t: 'Hop', w: 'Springy', s: T('Press SPACE to jump. Low furniture? Just run at it', 'Press A to jump. Low furniture? Just run at it', 'Tap JUMP to hop. Low furniture? Just run at it'), of: 2, see: { jump: 1, vault: 1, walljump: 1 } },
  { t: 'Show off', w: '10 out of 10', s: T('Jump, then press SPACE again in the air for a flip', 'Jump, then press A again in the air for a flip', 'Jump, then tap JUMP again in the air for a flip'), h: 'Let go of the button first, then press it near the top of the jump', of: 1, see: { double: 1 } },
  { t: 'Slide', w: 'Smooth', s: T('While running, hold SHIFT to slide', 'While running, hold B to slide', 'While running, hold SLIDE to slide'), h: 'Get up to speed first, then hold it', of: 1, see: { slide: 1 } },
  { t: 'Climb the wall', w: 'Who needs stairs', s: T('Run at a wall, jump and keep holding SPACE', 'Run at a wall, jump and keep holding A', 'Run at a wall, jump and keep holding JUMP'), h: 'Look straight at the wall and keep running into it', of: 1, see: { climb: 1, mantle: 1 }, go: (S, me) => wall(S, me, 0, 'Climb this') },
  { t: 'Run on the wall', w: 'Gravity is furious', s: T('Run along a wall and press SPACE beside it. Press it again to kick off', 'Run along a wall and press A beside it. Press it again to kick off', 'Run along a wall and tap JUMP beside it. Tap again to kick off'), h: 'Run past the wall, not into it, close enough to touch', of: 1, see: { wallrun: 1 }, go: (S, me) => wall(S, me, 1, 'Run along this') },
  { t: 'Use the door. Any door', w: 'Open plan now', s: T('LEFT CLICK charges straight through walls and windows. Smash something', 'RT charges straight through walls and windows. Smash something', 'CHARGE goes straight through walls and windows. Smash something'), h: 'Stand a few steps away, look at it and charge', of: 1, see: { smash: 1, glass: 1 }, go: (S, me) => { let b = null, d = 1e9; for (const w of S.m.boxes) if (w.on && (w.br === 1 || w.br === 2) && w.k !== 'facade' && w.k !== 'floor' && w.hy > .6) { const e = far(w, { x: me.x, y: me.y + 1, z: me.z }); if (e < d) { d = e; b = w; } } return b && { x: b.x, y: b.y + .4, z: b.z, s: 'Smash this' }; } },
  { t: 'Swing', w: 'Wheeeee', s: T('Aim up at a ceiling, hold RIGHT CLICK to swing, then let go', 'Aim up at a ceiling, hold LT to swing, then let go', 'Aim up at a ceiling, hold HOOK to swing, then let go'), h: 'The hook holds when a yellow ring shows in the middle of the screen', of: 1, see: { hook: 1 } },
  { t: 'Take the express', w: 'Mind the washing', s: T('Jump at a zipline to ride it. SPACE lets go', 'Jump at a zipline to ride it. Press A to let go', 'Jump at a zipline to ride it. Tap JUMP to let go'), h: 'Stand under the cable and jump up to it, away from its lower end', of: 1, see: { zip: 1 }, go: line },
  { t: 'Help yourself', w: 'Finders keepers', s: T('Run into loot to take it. Collect 3 things', 0, 0), of: 3, see: { get: 1 }, go: loot },
  { t: 'Bank it', w: 'Ka-ching', s: T('Loot only counts once it is down a green chute. Take yours to one', 0, 0), h: 'Follow the green arrow. Then run right into the chute', of: 1, see: { bank: 1 }, go: (S, me) => me.st.length ? null : loot(S, me) },
  { t: 'Sharing is throwing', w: 'Delivered', s: T('Grab something, then press F to throw it. A hit makes people drop their loot', 'Grab something, then press X to throw it. A hit makes people drop their loot', 'Grab something, then tap THROW to throw it. A hit makes people drop their loot'), of: 1, see: { throw: 1 }, go: (S, me) => me.st.length ? null : loot(S, me) },
  { t: 'Meet the Landlord', w: 'Rent avoided', s: T('Arms up means he is about to grab: jump aside. Or hit him with thrown loot, or land on his head', 0, 0), h: 'Let him come to you. When his arms go up, jump to one side', of: 1, see: { down: 1, dodged: 1 }, on: S => { S.bossAt = 0; } },
  { t: 'Get out', w: 'Free as a bird', s: T('The building is coming down. Jump out of a window! The later you go, the more it pays', 0, 0), of: 1, see: { out: 1 }, on: S => { S.hold = 0; S.rush = 1; if (S.boss) S.boss.rest = 60, S.boss.tgt = ''; }, go: (S, me) => { if (S.t < EVAC) return null; const { X, Z } = S.m, w = [[me.x, -1, 0], [X - me.x, 1, 0], [me.z, 0, -1], [Z - me.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; return { x: w[1] ? (w[1] < 0 ? 0 : X) : me.x, y: me.y + 1.6, z: w[2] ? (w[2] < 0 ? 0 : Z) : me.z, s: 'This way out' }; } },
];
export const COUNT = STEPS.length;
export function lesson(S, me, { mode, show, won }) {
  let i = -1, n = 0, wait = 0, slow = 0, was = null, tgt = null, tgtAt = 0, lunge = 0, keen = []; // keen: done while the last step was still being praised, so it counts for the next
  S.school = 1; S.hold = 2; S.plan = []; S.bossAt = S.gg = 1e9; S.ease = 1; for (const l of S.loot) if (ITEMS[l.i].fx?.startsWith('p:')) l.dead = 1; // power-ups would talk over the teacher
  const next = () => { i++; n = 0; wait = 0; slow = 0; const early = keen; keen = []; tgt = null; tgtAt = 0; const q = STEPS[i]; if (!q) { show(null); return; } q.on?.(S); draw(); for (const k of early) add(q.see?.[k]); };
  const draw = () => { const q = STEPS[i], s = q.s; show({ i, t: q.t, s: s[mode()] || s.kb, p: Math.min(1, n / q.of), done: !!wait, w: q.w, h: slow > 12 && q.h || '', left: q.of > 1 && q.of < 4 && q.see ? `${Math.min(q.of, n)}/${q.of}` : '' }); };
  const add = v => { const q = STEPS[i]; if (!q || wait || !v) return; n += v; slow = 0; if (n >= q.of) { wait = 1.1; won(q.t); } draw(); };
  return {
    get i() { return i; }, get done() { return i >= STEPS.length; }, draw: () => STEPS[i] && draw(), next,
    event(k) { if (k === 'lunge') lunge = 2.2; if (k === 'rent') lunge = 0; if (wait) keen.push(k); else add(STEPS[i]?.see?.[k]); },
    // where the arrow points, looked up a few times a second
    target(now) { const q = STEPS[i]; if (!q?.go || wait) return null; if (now - tgtAt > 250) { tgtAt = now; tgt = q.go(S, me); } return tgt; },
    frame(dt) {
      if (S.t < 0) { was = null; return; } if (i < 0) next(); if (!wait && slow <= 12 && (slow += dt) > 12) draw(); if (S.rush && S.t < EVAC) S.t = Math.min(EVAC + .01, S.t + dt * 22); /* the hour passes in three seconds */
      const q = { x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch }, d = was && { dyaw: q.yaw - was.yaw, dpitch: q.pitch - was.pitch, moved: me.on ? Math.hypot(q.x - was.x, q.z - was.z) : 0 }; was = q; if (d) add(STEPS[i]?.live?.(dt, d));
      if (lunge > 0 && (lunge -= dt) <= 0) add(STEPS[i]?.see?.dodged); if (wait && (wait -= dt) <= 0) next();
    },
  };
}
