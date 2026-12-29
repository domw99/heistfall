// The settings menu, built from one list. An option: [name in opt, label, what it does, control]. A control: 'on' (switch), [from, to, step, how to show it] (slider) or a list of [value, name] (choice)
const pc = v => Math.round(v * 100) + '%', x = v => v.toFixed(2);
export const DEF = { tips: true, words: true, cross: 0, hud: 1, fps: false, sens: 1, psens: 1, inv: false, dead: .16, rumble: true, q: -1, sharp: 1, cap: 0, fov: 100, bright: 1, ink: 1, vol: .85, mus: .7, sfx: .6, hush: false, calm: false, shake: 1, flip: true, lines: true, red: 1, stream: false };
const PAGES = [
  ['game', 'Game', [
    ['tips', 'Hints', 'Short reminders of what a button does', 'on'], ['words', 'Comic words', 'BOOM and KRAKOOM in mid-air', 'on'], ['cross', 'Crosshair', 'What marks the middle of the screen', [[0, 'Dot'], [1, 'Cross'], [2, 'Ring'], [3, 'None']]],
    ['hud', 'Size of screen text', 'Money, clock, jobs and hints', [.8, 1.25, .05, pc]], ['fps', 'Show frame rate', 'And what the graphics card is up to', 'on']]],
  ['controls', 'Controls', [
    ['sens', 'Look speed', 'Mouse or finger. [ and ] change it while you play', [.1, 5, .05, x]], ['psens', 'Controller look speed', 'How fast the right stick turns you', [.2, 3, .05, x]], ['inv', 'Flip up and down', 'Pull back to look up, like a pilot', 'on'],
    ['dead', 'Stick dead zone', 'Raise it if you drift with your hands off', [.05, .4, .01, pc]], ['rumble', 'Vibration', 'On controllers and phones that can', 'on']]],
  ['video', 'Video', [
    ['q', 'Graphics', 'Automatic tests this device and keeps the best look that runs smoothly', [[-1, 'Automatic'], [2, 'High'], [1, 'Medium'], [0, 'Low']]], ['sharp', 'Sharpest picture', 'Lower is softer, cooler and quieter', [.5, 1, .05, pc]], ['cap', 'Frame rate limit', 'Saves battery. No limit is smoothest', [[0, 'No limit'], [120, '120'], [60, '60'], [30, '30']]],
    ['fov', 'Field of view', 'How much you see to the sides', [80, 120, 1, v => v + '°']], ['bright', 'Brightness', 'For dark rooms and bright windows', [.7, 1.4, .05, pc]], ['ink', 'Ink outlines', 'The drawn lines around everything', [0, 1, .1, pc]]]],
  ['audio', 'Audio', [
    ['vol', 'Volume', 'Everything together', [0, 1, .05, pc]], ['mus', 'Music', 'Songs to run away to', [0, 1, .05, pc]], ['sfx', 'Sound effects', 'Smashing, stealing and shouting', [0, 1, .05, pc]], ['hush', 'Quiet in the background', 'No sound while you are in another window', 'on']]],
  ['comfort', 'Comfort', [
    ['calm', 'Calm camera', 'Less shake, tilt and zoom, no opening flight', 'on'], ['shake', 'Camera shake', 'When things explode or fall on you', [0, 1, .1, pc]], ['flip', 'Flip the view', 'The double jump turns your eyes over too', 'on'],
    ['lines', 'Speed lines', 'Drawn at the edges when you are fast', 'on'], ['red', 'Red flash', 'When something hits you', [0, 1, .1, pc]]]],
  ['streaming', 'Streaming', [['stream', 'Streamer mode', 'Hides the room code everywhere, also in the address bar. You can still copy it and send it to friends', 'on']]],
];
const el = (t, a = {}, ...k) => { const e = document.createElement(t); Object.assign(e, a); e.append(...k); return e; };
// changed(name) acts on an option. Things with data-page (buttons that open other windows) move to the end of that page
export function settings(tabs, body, opt, changed) {
  let at = 0; const put = {}, btn = [], page = [];
  const set = (k, v) => { opt[k] = v; put[k](); changed(k); };
  PAGES.forEach(([id, name, list], i) => {
    const p = el('div', { id: 'sp-' + id, className: 'page', hidden: !!i }), b = el('button', { type: 'button', id: 'st-' + id, textContent: name, onclick: () => go(i) });
    p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', p.id);
    b.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]; if (d) { e.preventDefault(); step(d); btn[at].focus(); } };
    for (const [k, label, help, c] of list) {
      const sw = c === 'on', pick = Array.isArray(c[0]), e = pick ? el('select', {}, ...c.map(([v, n]) => el('option', { value: v, textContent: n }))) : el('input', { type: sw ? 'checkbox' : 'range' }), out = !sw && !pick && el('output');
      e.id = 'o' + k[0].toUpperCase() + k.slice(1); if (out) [e.min, e.max, e.step] = c; put[k] = () => { if (sw) e.checked = opt[k]; else { e.value = opt[k]; if (out) { out.textContent = c[3](opt[k]); e.style.setProperty('--p', (opt[k] - c[0]) / (c[1] - c[0])); } } }; put[k]();
      e.oninput = () => set(k, sw ? e.checked : +e.value); p.append(el('label', { className: 'op' }, el('span', {}, label, el('small', { textContent: help })), out ? el('i', {}, e, out) : e));
    }
    for (const x of document.querySelectorAll(`[data-page=${id}]`)) p.append(x);
    p.append(el('button', { type: 'button', className: 'reset', textContent: 'Reset this page', onclick: () => { for (const [k] of list) set(k, DEF[k]); } })); tabs.append(b); body.append(p); btn.push(b); page.push(p);
  });
  const go = i => { at = i; page.forEach((p, k) => { p.hidden = k !== i; btn[k].setAttribute('aria-selected', k === i); btn[k].tabIndex = k === i ? 0 : -1; }); body.scrollTop = 0; btn[i].scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }, step = d => go((at + d + PAGES.length) % PAGES.length);
  go(0); return { step, draw: k => put[k](), focus: () => btn[at].focus(), show: id => go(PAGES.findIndex(p => p[0] === id)) };
}
