// Any controller. Known ones (Xbox, PlayStation, Switch) arrive in one standard order; for the rest the player presses each button once and that is remembered per controller
import * as steam from './steampad.js';
const KEY = 'heistfall.pads'; let maps = {}, last = null, rests = new Map(); try { maps = JSON.parse(localStorage[KEY]) || {}; } catch { }
const out = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })), dx: 0, dy: 0 };
const list = () => [...(steam.pad.connected ? [steam.pad] : []), ...navigator.getGamepads?.() || []].filter(g => g?.connected), id = g => g.id || 'steam', down = b => b.pressed || b.value > .5;
const rest = g => rests.get(id(g)) || (rests.set(id(g), [...g.axes]), rests.get(id(g))), busy = g => g.buttons.some(down) || g.axes.some((a, i) => Math.abs(a - rest(g)[i]) > .5);
// a source: ['b', button] or ['a', axis, where it rests, which way]. Triggers and d-pads are axes on some controllers
const val = (g, s) => s[0] === 'b' ? +down(g.buttons[s[1]] || {}) : Math.max(0, Math.min(1, (g.axes[s[1]] - s[2]) * s[3]));
export const strange = g => g !== steam.pad && g.mapping !== 'standard' && !maps[id(g)];
export function current() { // the controller somebody is really using, in the standard order
  if (asking) return null; const l = list(), g = l.find(busy) || (l.includes(last) ? last : l.find(x => last && id(x) === id(last)) || l[0]); if (!g) return null; last = g; const m = maps[id(g)];
  if (!m) { for (let i = 0; i < 17; i++) out.buttons[i].pressed = !!g.buttons[i] && down(g.buttons[i]); for (let i = 0; i < 4; i++) out.axes[i] = g.axes[i] || 0; }
  else { const used = Object.values(m.b).filter(s => s[0] === 'b').map(s => s[1]); for (let i = 0; i < 17; i++) out.buttons[i].pressed = m.b[i] ? val(g, m.b[i]) > .5 : g.mapping === 'standard' && !used.includes(i) && !!g.buttons[i] && down(g.buttons[i]); for (let i = 0; i < 4; i++) { const s = m.a[i]; out.axes[i] = s ? Math.max(-1, Math.min(1, (g.axes[s[1]] - s[2]) * s[3])) : g.mapping === 'standard' ? g.axes[i] : 0; } }
  out.dx = g.dx || 0; out.dy = g.dy || 0; if (g.dx) g.dx = 0; if (g.dy) g.dy = 0; out.src = g; return out;
}
const ASK = [['b', 0, 'JUMP'], ['b', 1, 'SLIDE'], ['b', 7, 'CHARGE'], ['b', 6, 'HOOK'], ['b', 2, 'THROW'], ['b', 9, 'PAUSE'], ['a', 0, 'Push the stick you RUN with to the RIGHT'], ['a', 1, 'Pull the stick you RUN with DOWN, towards you'], ['a', 2, 'Push the stick you LOOK with to the RIGHT'], ['a', 3, 'Pull the stick you LOOK with DOWN, towards you']];
let asking = 0;
export function setup(say, done) { // asks for one thing at a time; returns what the two buttons do
  asking = 1; let i = -1, g = null, base = null, free = false, m = { b: {}, a: {} }; const used = () => [...Object.values(m.b), ...Object.values(m.a)], show = () => say(i < 0 ? 'Press any button on your controller' : ASK[i][0] === 'b' ? `Press the button for ${ASK[i][2]}` : ASK[i][2], i, ASK.length);
  const end = ok => { clearInterval(timer); asking = 0; if (g) { if (ok) maps[id(g)] = m; else if (strange(g)) skipped.add(id(g)); if (ok) try { localStorage[KEY] = JSON.stringify(maps); } catch { } } done(ok); }, next = () => { free = false; if (++i >= ASK.length) end(true); else show(); };
  const timer = setInterval(() => {
    if (i < 0) { g = list().find(x => x.buttons.some(down)); if (g) { base = null; next(); } return; } g = list().find(x => id(x) === id(g)) || g;
    if (!free) { if (!g.buttons.some(down) && (!base || g.axes.every((a, k) => Math.abs(a - base[k]) < .3))) { base ||= [...g.axes]; free = true; } return; } // everything let go first
    const want = ASK[i][0], b = want === 'b' ? g.buttons.findIndex((x, k) => down(x) && !used().some(s => s[0] === 'b' && s[1] === k)) : -1; if (b >= 0) { m.b[ASK[i][1]] = ['b', b]; return next(); }
    const k = g.axes.findIndex((a, k) => { const w = Math.sign(a - base[k]); return Math.abs(a - base[k]) > .6 && !used().some(s => s[0] === 'a' && s[1] === k && (want === 'a' || s[3] === w)); }); if (k >= 0) { m[want][ASK[i][1]] = ['a', k, base[k], Math.sign(g.axes[k] - base[k])]; next(); }
  }, 30); show(); return { skip: () => i < 0 ? end(false) : next(), cancel: () => end(false) };
}
const skipped = new Set(); export const needs = () => { const g = last; return !asking && !!g && strange(g) && !skipped.has(id(g)) && g.buttons.some(down); }; // somebody pressed something on a controller nobody has explained yet
