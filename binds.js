// Keys and mouse buttons the player can change. The game only knows its own standard keys; a pressed key is translated here first, so everything else (hints, Crime School) follows by itself
export const MOVES = [['KeyW', 'Run forward'], ['KeyS', 'Run back'], ['KeyA', 'Run left'], ['KeyD', 'Run right'], ['Space', 'Jump, climb, flip'], ['ShiftLeft', 'Slide, roll'], ['M0', 'Charge'], ['M2', 'Hook'], ['KeyF', 'Throw loot'], ['KeyM', 'Sound on or off'], ['KeyP', 'Pause']];
const KEY = 'heistfall.keys', std = MOVES.map(m => m[0]), FF = 'MozAppearance' in document.documentElement.style; let mine = {}, letters = null;
try { const v = JSON.parse(localStorage[KEY]); for (const k of std) if (typeof v[k] === 'string' && usable(v[k])) mine[k] = v[k]; if (new Set(std.map(at)).size < std.length) mine = {}; } catch { }
navigator.keyboard?.getLayoutMap?.().then(m => { letters = m; draw(); }, () => { }); // what is really printed on the keys: ZQSD on a French keyboard
function at(k) { return mine[k] || k; }
export const bound = code => std.find(k => at(k) === code) || (std.includes(code) ? '' : code); // which standard key this one stands for. '' once its job has moved elsewhere
// Ctrl + W closes the tab, Alt and Windows open menus, Esc gives the mouse back, Enter skips lessons
export function usable(c) { return !/^(Control|Alt|Meta|OS|Escape|Enter|NumpadEnter|F\d|ContextMenu|PrintScreen|CapsLock|Unidentified|$)/.test(c); }
const NAME = { M0: 'Left click', M1: 'Middle click', M2: 'Right click', M3: 'Mouse 4', M4: 'Mouse 5', ShiftLeft: 'Shift', ShiftRight: 'Right shift', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' };
export const name = c => NAME[c] || letters?.get(c)?.toUpperCase() || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2');
const WORD = { F: 'KeyF', SPACE: 'Space', SHIFT: 'ShiftLeft', 'LEFT CLICK': 'M0', 'RIGHT CLICK': 'M2' };
export const label = w => { // the words hints are written with
  if (w === 'WASD') { const l = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(k => name(at(k)).toUpperCase()); return l.join(l.some(x => x.length > 1) ? ' ' : ''); }
  if (w === 'SHIFT' && FF && !mine.ShiftLeft) return 'C'; // Firefox always opens its own menu on Shift + right click
  return WORD[w] ? name(at(WORD[w])).toUpperCase() : w;
};
export function rebind(k, code) { // a key that is already taken changes places
  if (!usable(code)) return false; const other = std.find(x => at(x) === code); if (other) mine[other] = at(k); mine[k] = code; for (const x of std) if (mine[x] === x) delete mine[x]; save(); return true;
}
export function reset() { mine = {}; save(); }
function save() { try { localStorage[KEY] = JSON.stringify(mine); } catch { } draw(); }
function draw() { for (const e of document.querySelectorAll('[data-k]')) e.textContent = e.dataset.k === 'WASD' ? label('WASD') : name(at(e.dataset.k)); }
export function dialog(box, list, note, changed) { // press a row, then the new key or mouse button
  let want = null, eat = 0; const say = t => note.textContent = t, hint = 'Click a key, then press the new one. Mouse buttons work too.', wait = b => { want?.classList.remove('on'); want = b; draw(); if (b) { b.classList.add('on'); b.textContent = 'Press a key'; } };
  for (const [k, what] of MOVES) { const l = document.createElement('span'), b = document.createElement('button'); l.textContent = what; b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', 'Change ' + what); b.onclick = () => { say(`Press the new key for: ${what}. Esc leaves it as it is.`); wait(b); }; list.append(l, b); }
  const take = code => { const k = want.dataset.k; if (code === 'Escape') { say(hint); return wait(null); } if (!rebind(k, code)) return say(`${name(code)} can’t be used, the browser or the game needs it. Press another one.`); say(hint); wait(null); changed(); };
  addEventListener('keydown', e => { if (box.hidden) return; if (want) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) take(e.code); } else if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
  addEventListener('mousedown', e => { if (box.hidden || !want) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.button) eat = performance.now(); take('M' + e.button); }, true);
  for (const n of ['click', 'auxclick', 'contextmenu', 'mouseup', 'keyup']) addEventListener(n, e => { if (box.hidden) return; if (n === 'contextmenu' || n === 'mouseup' && e.button > 2 || n === 'click' && e.detail && performance.now() - eat < 600) { e.preventDefault(); if (n === 'click') e.stopImmediatePropagation(); eat = n === 'click' ? 0 : eat; } }, true); // the click that chose a button must not press what lies under it
  const close = () => { wait(null); box.hidden = true; }; draw(); return { open() { say(hint); wait(null); box.hidden = false; list.querySelector('button').focus(); }, close };
}
