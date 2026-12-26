// The new Steam Controller shows up as a mouse and keyboard, never as a gamepad, so its own channel is read here (WebHID: Chrome and Edge only).
// Layout as in SDL's SDL_hidapi_steam_triton.c. Report 0x42/0x45/0x47: count, 32 buttons, triggers, sticks, pads
const BITS = [0, 1, 2, 3, 19, 9, , , 14, 6, 15, 5, 13, 10, 12, 11]; // browser button number -> bit
export const pad = { connected: false, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })), dx: 0, dy: 0 }; // dx, dy: how far a thumb moved on the right trackpad
let thumb = null, on; // on: the receiver has four slots, this is the one in use
export function read(id, d, from) {
  if (id === 0x79 || id === 0x46) { if (d.getUint8(0) === 1 && from === on) { pad.connected = false; thumb = null; pad.axes.fill(0); for (const b of pad.buttons) b.pressed = false; } return; } // switched off
  if (id !== 0x42 && id !== 0x45 && id !== 0x47 || d.byteLength < 29) return;
  const s = o => d.getInt16(o, true) / 32768, b = d.getUint32(1, true), at = id === 0x47 ? 25 : 23; pad.connected = true; on = from;
  BITS.forEach((n, i) => pad.buttons[i].pressed = !!(b >>> n & 1)); pad.buttons[6].pressed = s(5) > .3; pad.buttons[7].pressed = s(7) > .3; [s(9), -s(11), s(13), -s(15)].forEach((v, i) => pad.axes[i] = v);
  const t = b >>> 21 & 1 ? [s(at), -s(at + 2)] : null; if (t && thumb) { pad.dx += t[0] - thumb[0]; pad.dy += t[1] - thumb[1]; } thumb = t;
}
const open = new Set();
async function use(list) {
  for (const h of list) if (!open.has(h) && h.vendorId === 0x28de) try {
    if (!h.opened) await h.open(); open.add(h); h.oninputreport = e => read(e.reportId, e.data, h);
    // it goes back to being a mouse after a few seconds, so it is told again while the game is in front. A receiver with no controller on it refuses, which is fine
    const quiet = () => document.hasFocus() && h.sendFeatureReport(1, new Uint8Array([0x87, 3, 9, 0, 0, ...Array(58).fill(0)])).catch(() => {}); quiet(); h.timer = setInterval(quiet, 2000);
  } catch (e) { console.warn('Steam Controller', e.message); }
  return open.size;
}
const hid = globalThis.navigator?.hid;
hid?.addEventListener('disconnect', e => { if (open.delete(e.device)) { clearInterval(e.device.timer); read(0x79, new DataView(new Uint8Array([1]).buffer), e.device); } });
hid?.addEventListener('connect', e => use([e.device])); hid?.getDevices().then(use, () => {}); // allowed once: found by itself from then on
export const usable = !!hid, ready = () => open.size > 0, ask = async () => use(await hid.requestDevice({ filters: [0x1302, 0x1303, 0x1304, 0x1305].map(productId => ({ vendorId: 0x28de, productId, usagePage: 0xff00, usage: 1 })) }));
