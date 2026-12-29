// Building generator, collision and the parkour controller. No DOM, so node can test it.
// Positions are in the building's own frame, where walls never move. It "falls" (towards +x) by rotating gravity:
//   world = Rz(-th) * local, so velocities are kept in world axes (y really is up) and only positions are local.
import { ITEMS, LEVELS } from './data.js';

export const B = 4, ROUND = 110, EVAC = 62, R = .34, EYE = 1.62, CAP = 10, G = 20;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// the building stays upright: it only sways and shudders, more and more, while pieces come off it (see drop)
export function tilt(lvl, t) {
  const p = clamp(t / ROUND, 0, 1), k = Math.min(1, Math.max(0, t) / 6);
  return (Math.min(5, LEVELS[lvl].sway) * Math.sin(t * .5) * (1 - p) ** 1.5 * k + Math.sin(t * 1.7) * 1.1 * p + 2 * p) * Math.PI / 180;
}

// ---------- building ----------
// br: 0 never breaks, 1 glass, 2 plaster, 3 concrete floor
// a building is never quite the shape it was: a bay wider or narrower, a floor more or less, about as many rooms in all
export const shape = (L, seed) => { const o = [], v = L.nx * L.nz * L.nf; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) { const nx = L.nx + a, nz = L.nz + b, nf = L.nf + c, k = nx * nz * nf / v; if (nz >= 4 && nx >= 5 && k > .84 && k < 1.09) o.push({ nx, nz, nf }); } return o[(Math.imul(seed ^ 0x3c6ef372, 0x9e3779b1) >>> 8) % o.length]; };
export function genMap(lvl, seed) {
  const L = LEVELS[lvl], r = rng(seed), { nx, nz, nf } = shape(L, seed), X = nx * B, Y = nf * B, Z = nz * B, boxes = [];
  const m = { lvl, seed, nx, nz, nf, X, Y, Z, boxes, edges: new Map(), zips: [], chutes: [], atria: [], stairs: [] };
  const add = (k, x, y, z, hx, hy, hz, br = 0, o) => { const b = { id: boxes.length, k, x, y, z, hx, hy, hz, br, on: 1, dmg: 0, ...o }; boxes.push(b); return b.id; };
  const cell = (i, f, k) => i + nx * (k + nz * f);
  const void3 = new Set(), noTile = new Set(), T = (f, a, b) => f * 1000 + a * 30 + b;
  add('base', X / 2, -.5, Z / 2, X / 2 + 1, .5, Z / 2 + 1);
  // atria: tall open shafts through several floors
  for (let n = 0; n < L.atria; n++) {
    const w = r() < .5 ? 2 : 1, d = r() < .5 ? 2 : 1, i0 = 1 + (r() * (nx - 1 - w) | 0), k0 = r() * (nz - d + 1) | 0, f0 = 1 + (r() * (nf - 4) | 0), f1 = Math.min(nf - 1, f0 + 2 + (r() * 4 | 0));
    m.atria.push({ i0, k0, w, d, f0, f1 });
    for (let f = f0; f <= f1; f++) for (let i = i0; i < i0 + w; i++) for (let k = k0; k < k0 + d; k++) { void3.add(cell(i, f, k)); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) noTile.add(T(f, i * 2 + a, k * 2 + b)); }
    void3.add(cell(i0, f0 - 1, k0));
  }
  // one staircase per floor, always somewhere new
  for (let f = 0; f < nf - 1; f++) {
    let i, k, n = 0; do { i = r() * nx | 0; k = r() * nz | 0; } while (n++ < 40 && (void3.has(cell(i, f, k)) || void3.has(cell(i, f + 1, k)) || noTile.has(T(f, i * 2, k * 2))));
    const a = r() * 2 | 0, dir = r() < .5 ? 1 : -1; m.stairs.push(cell(i, f, k)); noTile.add(T(f + 1, i * 2 + a, k * 2)); noTile.add(T(f + 1, i * 2 + a, k * 2 + 1));
    for (let s = 0; s < 12; s++) add('step', i * B + a * 2 + 1, f * B + (s + 1) / 3 - .1, k * B + (dir > 0 ? s + .5 : 11.5 - s) / 3, .92, .1, .19, 0);
  }
  // floors in 2 m tiles
  const holeBay = new Set(); for (let c = 0; c < nx * nz * nf; c++) if (r() < L.holes) holeBay.add(c);
  const tileId = new Map();
  for (let f = 1; f <= nf; f++) for (let a = 0; a < nx * 2; a++) for (let b = 0; b < nz * 2; b++) {
    const c = cell(a >> 1, f, b >> 1); if (f < nf && (noTile.has(T(f, a, b)) || (holeBay.has(c) && r() < .7)) || (f === nf && r() < .06)) continue;
    tileId.set(T(f, a, b), add('floor', a * 2 + 1, f * B - .15, b * 2 + 1, 1, .15, 1, 3));
  }
  for (let f = 1; f < nf; f++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const ids = [], at = []; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { ids.push(tileId.get(T(f, i * 2 + a, k * 2 + b)) ?? -1); at.push([(i * 2 + a) * 2 + 1, f * B - .15, (k * 2 + b) * 2 + 1]); }
    m.edges.set(cell(i, f - 1, k) + '|' + cell(i, f, k), { ids, at, v: 1 });
  }
  // skeleton: this never breaks, so there is always something to climb, hook and run along
  for (let f = 0; f < nf; f++) for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
    const edge = i === 0 || k === 0 || i === nx || k === nz; if (!edge && (i + k) % 2) continue;
    add('col', clamp(i * B, .2, X - .2), f * B + 1.85, clamp(k * B, .2, Z - .2), .2, 1.85, .2);
  }
  for (let f = 1; f <= nf; f++) { for (let k = 0; k <= nz; k++) for (let i = 0; i < nx; i++) add('beam', i * B + 2, f * B - .45, clamp(k * B, .12, Z - .12), 2, .15, .12); for (let i = 0; i <= nx; i++) for (let k = 0; k < nz; k++) add('beam', clamp(i * B, .12, X - .12), f * B - .46, k * B + 2, .12, .14, 2); }
  // interior walls: two half-bays wide, split at door height
  const wall = (ax, u, f, w, ca, cb) => {
    const p = r(); if (void3.has(ca) || void3.has(cb)) {
      if (void3.has(ca) !== void3.has(cb) && r() < .75) for (let h = 0; h < 2; h++) { const q = w * B + h * 2 + 1; ax ? add('rail', u, f * B + .5, q, .05, .5, .98, 1) : add('rail', q, f * B + .5, u, .98, .5, .05, 1); }
      m.edges.set(ca + '|' + cb, { ids: [-1], at: [ax ? [u, f * B + 1.1, w * B + 2] : [w * B + 2, f * B + 1.1, u]] }); return;
    }
    const kind = p < L.open ? 'open' : p < L.open + L.door ? 'door' : p < L.open + L.door + L.glass ? 'glass' : 'solid', dh = r() * 2 | 0, ids = [], at = [];
    const low = kind === 'open' && r() < .3;
    for (let h = 0; h < 2; h++) {
      const q = w * B + h * 2 + 1, y = f * B; at.push(ax ? [u, y + 1.1, q] : [q, y + 1.1, u]);
      const put = (n, y0, y1, br) => ax ? add(n, u, y + (y0 + y1) / 2, q, .08, (y1 - y0) / 2, 1, br) : add(n, q, y + (y0 + y1) / 2, u, 1, (y1 - y0) / 2, .08, br);
      if (kind === 'open') { ids.push(-1); if (low) put('low', 0, 1.05, 2); }
      else if (kind === 'glass') { ids.push(put('glass', 0, 2.35, 1)); put('wall', 2.35, 3.7, 2); }
      else { ids.push(kind === 'door' && h === dh ? -1 : put('wall', 0, 2.35, 2)); put('wall', 2.35, 3.7, 2); }
    }
    m.edges.set(ca + '|' + cb, { ids, at });
  };
  for (let f = 0; f < nf; f++) {
    for (let i = 1; i < nx; i++) for (let k = 0; k < nz; k++) wall(1, i * B, f, k, cell(i - 1, f, k), cell(i, f, k));
    for (let k = 1; k < nz; k++) for (let i = 0; i < nx; i++) wall(0, k * B, f, i, cell(i, f, k - 1), cell(i, f, k));
    // glass skin
    for (let b = 0; b < nz * 2; b++) for (const x of [-.06, X + .06]) if (L.style !== 'site' || r() < .3) add('facade', x, f * B + 2, b * 2 + 1, .05, 1.97, .98, 1);
    for (let a = 0; a < nx * 2; a++) for (const z of [-.06, Z + .06]) if (L.style !== 'site' || r() < .3) add('facade', a * 2 + 1, f * B + 2, z, .98, 1.97, .05, 1);
  }
  for (const x of [0, X]) for (let k = 0; k < nz; k++) add('parapet', x, Y + .45, k * B + 2, .12, .45, 2); for (const z of [0, Z]) for (let i = 0; i < nx; i++) add('parapet', i * B + 2, Y + .45, z, 2, .45, .12);
  // hash grid
  const S = 2, gx = nx * 2 + 4, gy = nf * 2 + 5, gz = nz * 2 + 4, grid = Array.from({ length: gx * gy * gz }, () => []);
  const ci = (v, n) => clamp((v / S | 0) + (v < 0 ? 1 : 2), 0, n - 1);
  Object.assign(m, { grid, gx, gy, gz, ci, stamp: 0, seen: new Uint32Array(0) });
  const range = (x0, y0, z0, x1, y1, z1, fn) => { const a = ci(x0, gx), b = ci(x1, gx), c = ci(y0, gy), d = ci(y1, gy), e = ci(z0, gz), g = ci(z1, gz); for (let y = c; y <= d; y++) for (let z = e; z <= g; z++) for (let x = a; x <= b; x++) fn(grid[x + gx * (z + gz * y)]); };
  for (const b of boxes) range(b.x - b.hx, b.y - b.hy, b.z - b.hz, b.x + b.hx, b.y + b.hy, b.z + b.hz, c => c.push(b));
  m.seen = new Uint32Array(boxes.length); m.range = range;
  // ziplines cut their own path through walls, floors and beams, but go round pillars and stairs
  for (let n = 0, tries = 0; n < L.zips && tries < 160; tries++) {
    const f0 = 2 + (r() * (nf - 2) | 0), f1 = Math.max(0, f0 - 1 - (r() * 3 | 0)), a = [(r() * nx | 0) * B + 2, f0 * B + 2.75, (r() * nz | 0) * B + 2], b = [(r() * nx | 0) * B + 2, f1 * B + 2.4, (r() * nz | 0) * B + 2];
    const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (l < 9 || Math.hypot(a[0] - b[0], a[2] - b[2]) < 7) continue;
    const along = (st, fn) => { for (let s = .8; s < l - .8; s += st) { const q = s / l, px = a[0] + (b[0] - a[0]) * q, py = a[1] + (b[1] - a[1]) * q, pz = a[2] + (b[2] - a[2]) * q; near(m, px - .4, py - 2.1, pz - .4, px + .4, py + .2, pz + .4, fn); } }; let hit = 0; along(.3, e => { if (e.on && (e.k === 'col' || e.k === 'step')) hit = 1; }); if (hit && tries < 120) continue; along(.3, e => { if (e.k === 'beam') { e.on = 0; e.cut = 1; } });
    for (let s = 0; s <= l; s += .5) { const q = s / l, px = a[0] + (b[0] - a[0]) * q, py = a[1] + (b[1] - a[1]) * q, pz = a[2] + (b[2] - a[2]) * q; if (s > 1.2 && s < l - 1.2) near(m, px - .5, py - 2.1, pz - .5, px + .5, py + .3, pz + .5, e => { if (e.br) { e.on = 0; e.cut = 1; } }); }
    m.zips.push({ a, b, l }); n++;
  }
  // chutes: low, middle, high
  for (let n = 0; n < 3; n++) { let c, t = 0; do { const f = Math.min(nf - 1, (n * nf / 3 | 0) + (r() * nf / 3 | 0)); c = [r() * nx | 0, f, r() * nz | 0]; } while (t++ < 50 && (void3.has(cell(...c)) || m.stairs.includes(cell(...c)) || holeBay.has(cell(...c)))); m.chutes.push({ x: c[0] * B + 2, y: c[1] * B + 1.1, z: c[2] * B + 2, c: cell(...c) }); near(m, c[0] * B + .3, c[1] * B - .3, c[2] * B + .3, c[0] * B + 3.7, c[1] * B - .1, c[2] * B + 3.7, b => { if (b.k === 'floor') b.br = 0; }); }
  m.solid = [...Array(nx * nz * nf).keys()].filter(c => !void3.has(c) && !holeBay.has(c) && !m.stairs.includes(c));
  m.total = boxes.filter(b => b.k === 'floor' && b.on).length;
  m.ht = new Array(nx * nz).fill(nf); m.lost = []; return m;
}
// ---------- falling apart ----------
// ht: how many floors each 4 m column still has. Rooms only ever go from the top down, so nothing is left floating.
export const stands = (m, c) => (c / (m.nx * m.nz) | 0) < m.ht[c % (m.nx * m.nz)];
// takes rooms away and returns every box that no longer touches a standing room
export function drop(m, cells) {
  const { nx, nz } = m, n = nx * nz, out = new Set(); for (const c of cells) { if (!stands(m, c)) continue; m.ht[c % n] = c / n | 0; m.lost.push(c); }
  const span = (v, h, w) => { const e = Math.max(0, h - .35); return [clamp(Math.floor((v - e - .3) / B), 0, w - 1), clamp(Math.floor((v + e + .3) / B), 0, w - 1)]; };
  for (const c of cells) { const i = c % nx, k = (c / nx | 0) % nz, f = c / n | 0; near(m, i * B - .3, f * B + .05, k * B - .3, i * B + B + .3, f * B + B + (f === m.nf - 1 ? 1 : 0), k * B + B + .3, b => {
    if (b.k === 'base') return; const st = b.k === 'step', [i0, i1] = st ? [b.x / B | 0, b.x / B | 0] : span(b.x, b.hx, nx), [k0, k1] = st ? [b.z / B | 0, b.z / B | 0] : span(b.z, b.hz, nz); for (let a = i0; a <= i1; a++) for (let d = k0; d <= k1; d++) if (m.ht[a + nx * d] > f) return; out.add(b.id);
  }); }
  const gone = q => (q[1] / B | 0) >= m.ht[(q[0] / B | 0) + nx * (q[2] / B | 0)]; for (const z of m.zips) if (gone(z.a) || gone(z.b)) z.off = 1; for (const h of m.chutes) if (!stands(m, h.c)) h.off = 1;
  return [...out];
}
export const cellAt = (m, x, y, z) => clamp(x / B | 0, 0, m.nx - 1) + m.nx * (clamp(z / B | 0, 0, m.nz - 1) + m.nz * clamp(y / B | 0, 0, m.nf - 1));
export const cellPos = (m, c) => [(c % m.nx + .5) * B, ((c / (m.nx * m.nz) | 0)) * B + .05, ((c / m.nx | 0) % m.nz + .5) * B];
export function near(m, x0, y0, z0, x1, y1, z1, fn) {
  const st = ++m.stamp, seen = m.seen, look = c => { for (let i = 0; i < c.length; i++) { const b = c[i]; if (!b.on || seen[b.id] === st) continue; seen[b.id] = st; if (b.x + b.hx > x0 && b.x - b.hx < x1 && b.y + b.hy > y0 && b.y - b.hy < y1 && b.z + b.hz > z0 && b.z - b.hz < z1) fn(b); } };
  m.range(x0, y0, z0, x1, y1, z1, look);
}
function slab(b, ox, oy, oz, dx, dy, dz) { // distance along the ray, or -1
  let t0 = -1e9, t1 = 1e9, ax = 0;
  for (let i = 0; i < 3; i++) {
    const o = i === 0 ? ox : i === 1 ? oy : oz, d = i === 0 ? dx : i === 1 ? dy : dz, c = i === 0 ? b.x : i === 1 ? b.y : b.z, h = i === 0 ? b.hx : i === 1 ? b.hy : b.hz;
    if (Math.abs(d) < 1e-9) { if (Math.abs(o - c) > h) return -1; continue; }
    let a = (c - h - o) / d, e = (c + h - o) / d; if (a > e) { const q = a; a = e; e = q; } if (a > t0) { t0 = a; ax = i; } if (e < t1) t1 = e; if (t0 > t1) return -1;
  }
  slab.ax = ax; return t1 < 0 ? -1 : Math.max(0, t0);
}
// ray in local space. Returns nearest hit { t, nx, ny, nz, b, inside } or null
export function cast(E, ox, oy, oz, dx, dy, dz, max) {
  let best = null, bt = max;
  const test = b => { const t = slab(b, ox, oy, oz, dx, dy, dz); if (t >= 0 && t < bt) { bt = t; const a = slab.ax; best = { t, b, nx: a === 0 ? -Math.sign(dx) : 0, ny: a === 1 ? -Math.sign(dy) : 0, nz: a === 2 ? -Math.sign(dz) : 0, inside: t === 0 }; } };
  { const x1 = ox + dx * max, y1 = oy + dy * max, z1 = oz + dz * max, X0 = Math.min(ox, x1) - .01, X1 = Math.max(ox, x1) + .01, Y0 = Math.min(oy, y1) - .01, Y1 = Math.max(oy, y1) + .01, Z0 = Math.min(oz, z1) - .01, Z1 = Math.max(oz, z1) + .01, L = E.props; for (let i = 0; i < L.length; i++) { const b = L[i]; if (b.on && b.y + b.hy > Y0 && b.y - b.hy < Y1 && b.x + b.hx > X0 && b.x - b.hx < X1 && b.z + b.hz > Z0 && b.z - b.hz < Z1) test(b); } } // most furniture is on another floor
  for (let s = 0; s < max; s += 3) { const e = Math.min(max, s + 3), x0 = ox + dx * s, x1 = ox + dx * e, y0 = oy + dy * s, y1 = oy + dy * e, z0 = oz + dz * s, z1 = oz + dz * e; near(E.m, Math.min(x0, x1) - .01, Math.min(y0, y1) - .01, Math.min(z0, z1) - .01, Math.max(x0, x1) + .01, Math.max(y0, y1) + .01, Math.max(z0, z1) + .01, test); if (best && bt <= e) break; }
  return best;
}
const wcast = (E, x, y, z, wx, wy, wz, max) => { const c = E.c, s = E.s, h = cast(E, x, y, z, wx * c - wy * s, wx * s + wy * c, wz, max); if (h) { h.wx = h.nx * c + h.ny * s; h.wy = -h.nx * s + h.ny * c; h.wz = h.nz; } return h; };
export const setTilt = (E, th, ruin = 0) => { E.th = th; E.ruin = ruin; E.c = Math.cos(th); E.s = Math.sin(th); };

// ---------- player ----------
export const POSES = ['ground', 'air', 'slide', 'wallrun', 'climb', 'mantle', 'hang', 'dash', 'stun', 'para', 'cheer'];
export const newPlayer = (id, n, skin, bot = false, fit = 0) => ({ fit,
  id, n, skin, bot, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, on: 0, gx: 0, gy: 1, gz: 0, coy: 0, buf: 0, run: 0, slide: 0, low: 0, air: 0,
  wall: 0, wx: 0, wz: 0, wt: 0, lwx: 0, lwz: 0, lwt: 0, wc: 0, climb: 0, climbed: 0, man: null, mcd: 0, zip: null, zcd: 0, hk: null, hcd: 0, dash: 0, dcd: 0, dbu: 0, hbu: 0, sc: 0, dec: 0, tk: .45, dbl: 0, stun: 0, inv: 0, roll: 0, trip: 0, ox: 0, oy: 0, oz: 0, lvy: 0, cr: 0,
  st: [], bank: 0, out: 0, np: 0, pu: '', pt: 0, fuse: 0, tick: 0, pose: 'ground', side: 0, flow: 0, nem: null, brk: [], fx: [], s: { bonks: 0, bonked: 0, items: 0, best: 0, drops: 0, wall: 0, smash: 0, eggs: 0, even: 0, stomps: 0 },
});
export const weight = p => p.st.reduce((a, i) => a + ITEMS[i].w, 0);
export const value = p => p.st.reduce((a, i) => a + ITEMS[i].v, 0);
export const comboOf = n => 1 + .15 * Math.max(0, n - 1);
const TALL = [.34, .9, 1.46], SHORT = [.34, .62];

function free(E, x, y, z, hs, r = R - .05) { // room to stand here?
  for (const h of hs) { const X = x - E.s * h, Y = y + E.c * h; let ok = true; const t = b => { const dx = X - clamp(X, b.x - b.hx, b.x + b.hx), dy = Y - clamp(Y, b.y - b.hy, b.y + b.hy), dz = z - clamp(z, b.z - b.hz, b.z + b.hz); if (dx * dx + dy * dy + dz * dz < r * r) ok = false; }; near(E.m, X - r, Y - r, z - r, X + r, Y + r, z + r, t); if (ok) for (const b of E.props) if (b.on && Math.abs(b.y - Y) < b.hy + r && Math.abs(b.x - X) < b.hx + r) t(b); if (!ok) return false; }
  return true;
}
// is there a ledge in front, between lo and hi metres above our feet, with room on top?
function ledge(p, E, fx, fz, lo, hi) {
  const { c, s } = E;
  for (const d of [.5, .8, 1.1, .4]) { // .4: a thin rail we are already pressed against
    const ox = p.x - s * hi + fx * d * c, oy = p.y + c * hi + fx * d * s, oz = p.z + fz * d, h = wcast(E, ox, oy, oz, 0, -1, 0, hi - lo);
    if (!h || h.inside || h.wy < .72) continue;
    const X = ox + s * h.t + fx * .12 * c, Y = oy - c * h.t + fx * .12 * s, Zz = oz + fz * .12;
    if (free(E, X - s * .04, Y + c * .04, Zz, SHORT)) return { x: X - s * .02, y: Y + c * .02, z: Zz, h: hi - h.t, b: h.b };
  }
  return null;
}
const say = (p, k, v = 1) => p.fx.push([k, v]);
const COOL = ['buf', 'dbu', 'hbu', 'sc', 'coy', 'mcd', 'zcd', 'hcd', 'dcd', 'stun', 'inv', 'roll', 'trip', 'lwt', 'wc']; // clocks that run down
const shove = (o, v, a, b, dt) => { const lo = Math.min(a, b, 0) * dt - .012, hi = Math.max(a, b, 0) * dt + .012, e = v - clamp(v, lo, hi); return Math.abs(e) < 1.6 ? clamp(o - e, -.8, .8) : o; };

// The one movement function, shared by the local player and the bots.
// inp: mx (right), mz (forward), jump/dash/hook/use = pressed this frame, hold/crouch/hookHold = held
// about to run into a pillar, a door frame or a statue: the angle to bend the run by to pass beside it, 0 if the way is clear or there is no room
function glance(E, p, wx, wz) {
  const l = Math.hypot(wx, wz) || 1, dx = wx / l, dz = wz / l, s = E.s, c = E.c, w = R + .05, at = (o, max) => wcast(E, p.x - s * 1.37 - dz * o, p.y + c * 1.37, p.z + dx * o, dx, 0, dz, max);
  const a = at(-w, 2.8), b = at(w, 2.8), h = a && b ? (a.t < b.t ? a : b) : a || b || at(0, 2.8); if (!h || h.inside || dx * h.wx + dz * h.wz > -.6) return 0;
  const lat = (h.b.x - p.x) * -dz + (h.b.z - p.z) * dx, half = Math.abs(dz) * h.b.hx + Math.abs(dx) * h.b.hz, k = lat > 0 ? -1 : 1, o = lat + k * (half + R + .08); if (Math.abs(o) > 1.25 || at(o, h.t + .6) || at(o + k * .3, h.t + .6)) return 0;
  return wcast(E, p.x - s - dz * o + dx * .5, p.y + c, p.z + dx * o + dz * .5, 0, -1, 0, 1.7) ? Math.sign(o) * clamp(Math.atan2(Math.abs(o), Math.max(.25, h.t - R)) * 1.25, .2, 1.15) : 0; // never off a ledge
}
export function stepPlayer(p, inp, E, dt) {
  const { c, s } = E, x = p.x, y = p.y, z = p.z, vx = p.vx, vy = p.vy, vz = p.vz, was = p.man; move(p, inp, E, dt);
  // the body may be shoved out of a wall or up a step in one go; the eyes catch up smoothly (ox, oy, oz)
  const o = Math.hypot(p.ox, p.oy, p.oz), k = Math.max(Math.exp(-dt * 13), 1 - (4.5 + .5 * Math.hypot(vx, vy, vz)) * dt / (o || 1)), dx = p.x - x, dy = p.y - y; p.ox *= k; p.oy *= k; p.oz *= k;
  if (!p.man && !was && !p.zip) { p.ox = shove(p.ox, dx * c + dy * s, vx, p.vx, dt); p.oy = shove(p.oy, -dx * s + dy * c, vy, p.vy, dt); p.oz = shove(p.oz, p.z - z, vz, p.vz, dt); }
}
function move(p, inp, E, dt) {
  const { c, s } = E, W = Math.max(0, weight(p)), wm = Math.max(.72, 1 - W * .013), coffee = p.pu === 'coffee' || E.fast ? 1.22 : 1, g = G * (E.gm || 1);
  const near = p.man && (1 - p.man.t) * p.man.d < .25, keep = near ? [p.buf, p.dbu, p.hbu] : null; for (const k of COOL) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
  if (keep) [p.buf, p.dbu, p.hbu] = keep; /* a press near the end of a climb waits for the feet */ if (inp.jump) p.buf = .15; if (inp.dash) p.dbu = .2; if (inp.hook) p.hbu = .2; else if (!inp.hookHold) p.hbu = 0;
  p.cr = inp.crouch ? (p.cr || 0) + dt : 0;
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), fx = -sy, fz = -cy, rx = cy, rz = -sy, ctl = p.stun > 0 ? 0 : 1;
  let mx = (inp.mx || 0) * ctl, mz = (inp.mz || 0) * ctl; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const wx = rx * mx + fx * mz, wz = rz * mx + fz * mz, hsp = Math.hypot(p.vx, p.vz);
  // momentum: a clean line builds speed, stopping loses it
  if (!p.man) p.run = clamp(p.run + (mz > .5 && hsp > 4 ? dt * 1.1 : -dt * 1.6), 0, 1); // climbing over something keeps it
  p.flow = Math.max(0, p.flow - dt * .22);

  if (p.man) { // vaulting or climbing over a ledge
    const a = p.man; a.t += dt / a.d; const q = Math.min(1, a.t), u = 1 - (1 - Math.min(1, q * 1.55)) ** 2, f = clamp((q - a.w) / (1 - a.w), 0, 1), k = f * f * (3 - 2 * f) + a.m0 * f * (1 - f) ** 2 - a.m1 * f * f * (1 - f), lift = (a.b.x - a.a.x) * -s + (a.b.y - a.a.y) * c;
    const mxx = a.a.x - s * lift * u, my = a.a.y + c * lift * u, ex = a.b.x - (a.a.x - s * lift), ey = a.b.y - (a.a.y + c * lift);
    p.x = mxx + ex * k; p.y = my + ey * k; p.z = a.a.z + (a.b.z - a.a.z) * k; p.pose = 'mantle';
    if (q >= 1) { const r = (a.t - 1) * a.d * a.v; p.x += a.fx * c * r; p.y += a.fx * s * r; p.z += a.fz * r; p.man = null; p.mcd = .12; p.vx = a.fx * a.v; p.vz = a.fz * a.v; p.vy = -.5; p.on = 1; p.coy = .15; p.gx = 0; p.gy = 1; p.gz = 0; p.climbed = 0; }
    return after(p, E);
  }
  if (p.zip && E.m.zips[p.zip.i].off) { p.zip = null; p.zcd = .5; }
  if (p.zip) {
    const a = p.zip, q = E.m.zips[a.i], dn = ((q.b[0] - q.a[0]) * s - (q.b[1] - q.a[1]) * c) / q.l; a.v = clamp(a.v + (dn * 15 * a.dir + 3) * dt, 5, 17); a.t += a.v * a.dir * dt / q.l; const k = clamp(a.t, 0, 1);
    const zx = q.a[0] + (q.b[0] - q.a[0]) * k + s * 2.12, zy = q.a[1] + (q.b[1] - q.a[1]) * k - c * 2.12, zz = q.a[2] + (q.b[2] - q.a[2]) * k; const w = 8, e = Math.exp(-dt * w); for (let i = 0; i < 3; i++) { const j = (a.u[i] + w * a.o[i]) * dt; a.o[i] = (a.o[i] + j) * e; a.u[i] = (a.u[i] - w * j) * e; } p.x = zx + a.o[0]; p.y = zy + a.o[1]; p.z = zz + a.o[2]; // swings in under the cable, starting at the speed we arrived with
    p.pose = 'hang'; p.on = 0; p.flow = Math.min(1, p.flow + dt * .6);
    const lx = (q.b[0] - q.a[0]) / q.l * a.dir, ly = (q.b[1] - q.a[1]) / q.l * a.dir, lz = (q.b[2] - q.a[2]) / q.l * a.dir;
    const ux = lx * a.v + a.u[0], uy = ly * a.v + a.u[1]; p.vx = ux * c + uy * s; p.vy = -ux * s + uy * c; p.vz = lz * a.v + a.u[2];
    const kick = p.dbu > 0 && p.dcd <= 0 && ctl; if (a.t <= 0 || a.t >= 1 || p.buf > 0 || p.stun > 0 || kick || inp.crouch && p.cr < .1) { p.zip = null; p.zcd = .7; if (p.buf > 0) { p.vy = Math.max(p.vy * .3, 0) + 6.4; p.vx += wx * 4; p.vz += wz * 4; p.buf = 0; say(p, 'jump'); } else if (a.t >= 1) p.vy = Math.max(p.vy, 3.2); /* a hop off the end */ p.on = 0; p.dbl = 1; } // jump leaves towards where you push, charge kicks off, slide lets go
    return after(p, E);
  }

  const crouch = inp.crouch && ctl && p.wall === 0, duck = crouch && !inp.hold /* keeping low: no climbing by itself */, slope = Math.acos(clamp(p.gy, -1, 1));
  // dash: shoulder charge, goes through plaster
  if (p.dbu > 0 && ctl && p.dcd <= 0) { p.dbu = 0;
    let dx = wx, dz = wz; const l = Math.hypot(dx, dz); if (l < .2) { dx = fx; dz = fz; } else { dx /= l; dz /= l; }
    const up = p.on ? 0 : clamp(Math.sin(p.pitch), -.5, .75), v = Math.max(16, hsp + 5) * (wm * .5 + .5); p.vx = dx * v * Math.sqrt(1 - up * up); p.vz = dz * v * Math.sqrt(1 - up * up); p.vy = p.on ? p.vy : up * v + 1.5; p.dash = .2; p.dcd = 1.05; p.wall = 0; p.hk = null; say(p, 'dash');
  }
  if (p.dash > 0) { p.dash -= dt; if (p.dash <= 0) p.dec = .25; }
  if (p.dec > 0) { p.dec -= dt; const v = Math.hypot(p.vx, p.vz); if (v > 10.5) { const k = (10.5 + (v - 10.5) * Math.exp(-dt * 16)) / v; p.vx *= k; p.vz *= k; } } // the charge runs out, it does not hit a wall

  // grappling hook
  if (p.hbu > 0 && ctl && p.hcd <= 0 && !p.hk) { p.hbu = 0;
    const cp = Math.cos(p.pitch), dx = fx * cp, dy = Math.sin(p.pitch), dz = fz * cp, e = inp.at || (() => { const h = wcast(E, p.x - s * EYE, p.y + c * EYE, p.z, dx, dy, dz, 30); return h && !h.inside && h.t > 2 ? { x: p.x - s * EYE + (dx * c - dy * s) * h.t, y: p.y + c * EYE + (dx * s + dy * c) * h.t, z: p.z + dz * h.t, b: h.b } : null; })();
    if (e) { p.hk = { x: e.x, y: e.y, z: e.z, b: e.b, t: 0 }; p.wall = 0; p.buf = 0; say(p, 'hook'); } else { p.hcd = .25; say(p, 'nohook'); }
  }
  if (p.hk) {
    const h = p.hk, ox = h.x - (p.x - s * 1.2), oy = h.y - (p.y + c * 1.2), dz = h.z - p.z, dx = ox * c + oy * s, dy = -ox * s + oy * c, d = Math.hypot(dx, dy, dz) || 1; h.t += dt;
    const pull = 52 * wm; p.vx += dx / d * pull * dt; p.vy += (dy / d * pull + g * .7) * dt; p.vz += dz / d * pull * dt;
    const along = (p.vx * dx + p.vy * dy + p.vz * dz) / d, k = 1 - Math.min(1, dt * 1.7), ex = p.vx - dx / d * along, ey = p.vy - dy / d * along, ez = p.vz - dz / d * along, al = Math.min(along, 19); // swing dies down, pull does not
    p.vx = dx / d * al + ex * k; p.vy = dy / d * al + ey * k; p.vz = dz / d * al + ez * k; p.on = 0; p.flow = Math.min(1, p.flow + dt * .5);
    h.s = Math.hypot(p.vx, p.vy, p.vz) < 1.6 && h.t > .15 ? (h.s || 0) + dt : 0; // stuck under something: let go instead of dangling
    const hop = p.buf > 0 && h.t > .12; if (hop) { p.buf = 0; const v = Math.hypot(p.vx, p.vz) || 1, k = Math.min(1.12, 17 / v); if (k > 1) { p.vx *= k; p.vz *= k; } p.vy = clamp(p.vy + 3.5, 6.5, 13); say(p, 'jump'); } // jump throws you off the rope
    if (hop || !inp.hookHold || d < 1.5 || h.t > 2.4 || h.s > .25 || (h.b && !h.b.on) || p.stun > 0) { p.hk = null; p.hcd = h.s > .25 ? .3 : 1.6; p.zcd = Math.max(p.zcd, .7); if (d < 2.4 && p.vy < 6) p.vy = Math.max(p.vy, 5.5); p.dbl = 1; p.climbed = 0; say(p, 'unhook'); }
  }

  const wasAir = p.air;
  if (p.on && !p.hk) { // ---- on the ground
    p.air = 0; p.climbed = 0; p.wall = 0; p.lwt = 0; p.dbl = p.pu === 'rocket' ? 5 : 1; p.climb = 0;
    const grip = (1 - clamp((slope - .5) / .45, 0, 1) * .85) * (E.wet ? .3 : 1), dnx = p.gx * p.gy, dny = -(1 - p.gy * p.gy), dnz = p.gz * p.gy; // downhill
    p.slo = slope > .3 ? (p.slo || 0) + dt : 0; if (crouch && !p.slide && (hsp > 5 || p.slo > .2 /* not the edge of a step */)) { p.slide = 1; const k = hsp > 5 && p.sc <= 0 ? Math.min(1.25, 13 / hsp) : 1; if (k > 1 && p.dash <= 0) { p.vx *= k; p.vz *= k; } p.sc = 1.2; /* one push per slide, not one per press */ say(p, 'slide'); }
    if (p.slide && (!crouch || (hsp < 2.2 && slope < .3))) p.slide = 0;
    if (p.slide) {
      const v = Math.hypot(p.vx, p.vy, p.vz) || 1, f = (E.wet ? 1 : 4.4) * (1 - clamp(slope / .5, 0, 1)); p.vx -= p.vx / v * Math.min(v, f * dt); p.vz -= p.vz / v * Math.min(v, f * dt);
      if (ml > .3 && hsp > 1) { const a = Math.atan2(p.vx * wz - p.vz * wx, p.vx * wx + p.vz * wz), q = clamp(a, -1.9 * dt, 1.9 * dt) * (Math.abs(a) < 2 ? 1 : 0), cq = Math.cos(q), sq = Math.sin(q), X = p.vx; p.vx = X * cq - p.vz * sq; p.vz = X * sq + p.vz * cq; if (Math.abs(a) >= 2) { p.vx += wx * 9 * dt; p.vz += wz * 9 * dt; } } /* pushing carves the slide round, pulling back brakes it: it never adds speed */ p.vx += dnx * g * .95 * dt; p.vz += dnz * g * .95 * dt; p.vy += dny * g * .95 * dt; const n = Math.hypot(p.vx, p.vy, p.vz); if (n > 19) { p.vx *= 19 / n; p.vy *= 19 / n; p.vz *= 19 / n; } p.flow = Math.min(1, p.flow + dt * .3 * (n > 8));
    } else if (p.dash <= 0) {
      const back = mz < -.1 ? .72 : 1, top = (crouch ? 2.8 : 6.6 + 3.2 * p.run) * wm * coffee * back * (p.trip > 0 ? p.tk : 1) * (p.sk || 1);
      const gl = hsp > 3.5 && mz > .3 && !crouch && !inp.hold ? glance(E, p, wx, wz) : 0, gc = Math.cos(gl), gs = Math.sin(gl);
      let tx = (wx * gc - wz * gs) * top, tz = (wz * gc + wx * gs) * top, ty = -(tx * p.gx + tz * p.gz) / Math.max(.3, p.gy); const tl = Math.hypot(tx, ty, tz); if (tl > top) { tx *= top / tl; ty *= top / tl; tz *= top / tl; }
      const dx = tx - p.vx, dy = ty - p.vy, dz = tz - p.vz, d = Math.hypot(dx, dy, dz), over = hsp > top + .5 && ml > .3, mv = Math.min(d, (over ? 16 : ml > .1 ? 62 : 46) * grip * dt * (p.stun > 0 ? .15 : 1));
      if (d > 1e-5) { p.vx += dx / d * mv; p.vy += dy / d * mv; p.vz += dz / d * mv; }
      const k = (1 - grip) * .6; p.vx += dnx * g * k * dt; p.vy += dny * g * k * dt; p.vz += dnz * g * k * dt;
    }
    p.vx -= p.gx * 1.2 * dt * 60 * .05; p.vy -= 1.5 * dt * 60 * .05;
  } else if (!p.hk) { // ---- in the air
    p.air += dt; if (!crouch || p.coy <= .03) p.slide = 0; // a floor seam is not the end of a slide
    if (p.wall) {
      const tx = -p.wz * p.wall, tz = p.wx * p.wall; // along the wall
      const al = Math.abs(p.vx * tx + p.vz * tz), sp = al < 8.6 * wm ? Math.min(8.6 * wm, al + 30 * dt) : Math.min(12.5, al), sgn = Math.sign(p.vx * tx + p.vz * tz) || 1, feel = a => wcast(E, p.x - s * 1 + tx * sgn * a, p.y + c * 1, p.z + tz * sgn * a, -p.wx, 0, -p.wz, 1.15); p.wt += dt;
      let h = feel(0); if (!h || h.inside) { const f = feel(1.2) || feel(2.2); h = f && !f.inside && Math.abs(f.wy) < .5 && f.wx * p.wx + f.wz * p.wz > .9 ? f : null; } // a doorway does not end the run when the wall goes on behind it
      if (!h || Math.abs(h.wy) > .5 || p.wt > 1.75 || p.wt > .06 && Math.abs(p.vx * tx + p.vz * tz) < 2.5 /* ran into something */ || mz < .1 || crouch || p.stun > 0 || (tx * sgn * fx + tz * sgn * fz) < -.1) { p.wall = 0; p.lwx = p.wx; p.lwz = p.wz; p.lwt = .45; p.wc = .2; }
      else {
        p.wx = h.wx; p.wz = h.wz; const pull = (h.t - (h.b.k === 'col' ? .5 : .68)) * 9; /* far enough out to clear the pillars */ p.vx = tx * sgn * sp - p.wx * pull; p.vz = tz * sgn * sp - p.wz * pull; p.vy = Math.max(Math.min(p.vy, -1.6), p.vy - 4 * dt); if (p.vy > -1.5) for (const a of [.3, 1.1]) if (wcast(E, p.x - s * 1 + tx * sgn * a, p.y + c * 1, p.z + tz * sgn * a, 0, 1, 0, 1.15)) { p.vy = Math.max(-1.5, Math.min(p.vy, 0) - 14 * dt); break; } /* duck under a beam */ p.side = (p.wx * rx + p.wz * rz) > 0 ? -1 : 1; p.flow = Math.min(1, p.flow + dt * .7);
        if (h.b.k === 'glass' && p.wt > .5) { crack(p, h.b); p.wall = 0; }
      }
    } else {
      const acc = 24, top = Math.max(6.5 * wm * coffee, hsp), nx = p.vx + wx * acc * dt, nz = p.vz + wz * acc * dt, n = Math.hypot(nx, nz), k = n > top ? top / n : 1; if (p.dash <= 0) { p.vx = nx * k; p.vz = nz * k; }
      const floaty = p.st.some(i => ITEMS[i].fx === 'balloon') ? .7 : 1;
      p.vy -= g * floaty * (p.dash > 0 ? .25 : p.vy > 0 && !inp.hold && p.climb <= 0 ? 1.55 : p.vy < 0 ? 1.15 : 1) * dt; if (p.vy < -28) p.vy = -28;
      if (p.climb > 0) { p.climb -= dt; p.vy = Math.max(p.vy, 5.4 * wm); const k = Math.exp(-dt * 6.3); p.vx *= k; p.vz *= k; }
    }
  } else { p.air += dt; p.slide = 0; }

  // walls: run along them sideways, up them head on
  if (!p.on && !p.hk && ctl && !p.wall && !duck && mz > .3 && p.air > .06 && p.climb <= 0) {
    for (const sd of [1, -1]) {
      if (hsp < 4.6) break; const h = wcast(E, p.x - s * 1, p.y + c * 1, p.z, rx * sd * .94 + fx * .34, 0, rz * sd * .94 + fz * .34, .95);
      if (!h || h.inside || Math.abs(h.wy) > .5 || h.b.hy + h.b.hx + h.b.hz < 1) continue; const into = fx * h.wx + fz * h.wz; if (into > .35 || into < -.88) continue; if (p.lwt > 0 && h.wx * p.lwx + h.wz * p.lwz > .85) continue;
      p.wall = sd; p.wt = 0; const l = Math.hypot(h.wx, h.wz); p.wx = h.wx / l; p.wz = h.wz / l; p.side = sd; p.vy = clamp(p.vy, 2.3, 3.4); p.climbed = 0; p.dbl = Math.max(p.dbl, 0); p.s.wall++; say(p, 'wallrun'); break;
    }
    if (!p.wall && !p.climbed && (inp.hold || p.buf > 0)) { const h = wcast(E, p.x - s * 1.1, p.y + c * 1.1, p.z, fx, 0, fz, .85); if (h && !h.inside && Math.abs(h.wy) < .55 && fx * h.wx + fz * h.wz < -.6) { p.climbed = 1; p.climb = .62; p.buf = 0; say(p, 'climb'); } }
  }

  // jumping
  if (p.buf > 0 && ctl) {
    const j = 7.6 * (wm * .6 + .4);
    if (p.wall || p.wc > 0 && !p.on) { const k = 5; p.vx = p.vx * .75 + p.wx * k + fx * 3.4; p.vz = p.vz * .75 + p.wz * k + fz * 3.4; /* mostly off the wall, partly where you look */ p.vy = 7.4; p.lwx = p.wx; p.lwz = p.wz; p.lwt = .5; p.wall = 0; p.wc = 0; p.buf = 0; p.dbl = Math.max(p.dbl, 0); p.flow = Math.min(1, p.flow + .25); say(p, 'walljump'); }
    else if (p.coy > 0) { p.vy = j + Math.max(0, p.vy * .3); if (p.slide) { p.vx *= 1.08; p.vz *= 1.08; } p.vx += p.gx * 3 * (slope > .5); p.on = 0; p.coy = 0; p.buf = 0; p.slide = 0; say(p, 'jump'); }
    else if (p.climb > 0 && p.climb < .45) { const b = 6; p.vx = -fx * b; p.vz = -fz * b; p.vy = 7; p.climb = 0; p.buf = 0; say(p, 'walljump'); }
    else if (p.dbl > 0 && !(p.vy < -2 && wcast(E, p.x, p.y + .3, p.z, 0, -1, 0, .3 - p.vy * .1))) /* about to land: that press is for the next jump off the floor */ { p.dbl--; p.vy = Math.max(7.2, p.vy + 2.5); p.vx += wx * 2; p.vz += wz * 2; p.buf = 0; say(p, 'double'); }
  }
  // ledges: low ones are vaulted at a run, high ones are grabbed from the air
  if (ctl && mz > .3 && p.mcd <= 0 && !p.wall && !duck && p.dash <= 0) {
    let dx = fx, dz = fz; if (p.on && ml > 0) { const l = Math.hypot(wx, wz) || 1; dx = wx / l; dz = wz / l; }
    const a = p.on ? (hsp > 1.5 || p.block > 0) ? ledge(p, E, dx, dz, .5, 1.45) : null : ledge(p, E, dx, dz, p.vy > 3 ? 1 : .35, 2.3);
    if (a && !(p.on && a.b.k === 'step')) {
      const low = a.h < 1.46, v = Math.min(11, Math.max(5.2, hsp * (low ? 1 : .9))), d = low ? .24 - Math.min(.06, hsp * .006) : .3 + (a.h - 1.35) * .2, w = low ? 0 : .28;
      const pace = d * (1 - w) / Math.max(.1, Math.hypot((a.x - p.x) * c + (a.y - p.y) * s, a.z - p.z)); // m0, m1: enter a vault and leave any ledge at running speed (above 3 the curve would back up)
      p.man = { a: { x: p.x, y: p.y, z: p.z }, b: a, t: 0, d, w, m0: low ? Math.min(3, Math.max(0, p.vx * dx + p.vz * dz) * pace) : 0, m1: Math.min(3, v * pace), h: a.h, v, fx: dx, fz: dz };
      p.vx = p.vy = p.vz = 0; p.climb = 0; p.hk = null; p.slide = 0; p.flow = Math.min(1, p.flow + .2); say(p, low ? 'vault' : 'mantle', a.h); return move(p, inp, E, dt); // start moving this frame, not the next
    }
  }
  // ziplines
  if (ctl && p.zcd <= 0 && (!p.on || inp.use) && !p.hk) for (let i = 0; i < E.m.zips.length; i++) {
    const q = E.m.zips[i]; if (q.off) continue; const X = p.x - s * 1.7, Y = p.y + c * 1.7, dx = (q.b[0] - q.a[0]) / q.l, dy = (q.b[1] - q.a[1]) / q.l, dz = (q.b[2] - q.a[2]) / q.l, t = clamp(((X - q.a[0]) * dx + (Y - q.a[1]) * dy + (p.z - q.a[2]) * dz) / q.l, 0, 1);
    if (Math.hypot(X - q.a[0] - (q.b[0] - q.a[0]) * t, Y - q.a[1] - (q.b[1] - q.a[1]) * t, p.z - q.a[2] - (q.b[2] - q.a[2]) * t) > (inp.use ? 1.9 : 1.15)) continue;
    const down = (q.b[0] - q.a[0]) * s - (q.b[1] - q.a[1]) * c > 0 ? 1 : -1; if ((down > 0 ? t > .88 : t < .12) || !inp.use && (dx * fx + dz * fz) * down < -.15) continue; // by itself only a line that goes your way grabs you
    const v = clamp(hsp, 5, 14), k = v * down, ux = p.vx * c - p.vy * s, uy = p.vx * s + p.vy * c; p.x += ux * dt; p.y += uy * dt; p.z += p.vz * dt; const T = t + k * dt / q.l;
    p.zip = { i, t: T, v, dir: down, o: [p.x - q.a[0] - (q.b[0] - q.a[0]) * T - s * 2.12, p.y - q.a[1] - (q.b[1] - q.a[1]) * T + c * 2.12, p.z - q.a[2] - (q.b[2] - q.a[2]) * T], u: [ux - dx * k, uy - dy * k, p.vz - dz * k] }; p.wall = 0; p.buf = 0; say(p, 'zip'); return after(p, E);
  }

  const vyIn = p.vy, wasOn = p.on; collide(p, E, dt, crouch || p.slide ? SHORT : TALL);
  if (!p.on && wasOn && p.vy <= 1.2 && !p.hk) { // stay glued going down steps and crests
    const h = wcast(E, p.x - s * .4, p.y + c * .4, p.z, 0, -1, 0, .82); if (h && !h.inside && h.wy > .6) { const q = Math.min(h.t - .4, (3 + hsp * 1.5) * dt); p.x += s * q; p.y -= c * q; p.on = 1; /* a few frames per step, not one drop */ p.gx = h.wx; p.gy = h.wy; p.gz = h.wz; }
  }
  if (p.on) {
    if (!wasOn && wasAir > .12) {
      const v = -vyIn; p.lvy = v;
      if (v > 10 && inp.crouch && p.cr < .5) { p.roll = .5; p.run = 1; const k = Math.max(1, 9.5 / Math.max(3, hsp)); if (ml > .3) { p.vx *= k; p.vz *= k; } p.flow = Math.min(1, p.flow + .3); say(p, 'roll'); }
      else if (v > 16) { const k = clamp((v - 16) / 7, 0, 1); p.trip = .3 + k * .5; p.tk = .7 - k * .25; p.run = .5 - k * .5; /* one floor too many is a stumble, three is a disaster */ say(p, 'ouch', v); } else if (v > 4) say(p, 'land', v);
    }
    p.coy = .13;
  }
  after(p, E);
}
function after(p, E) {
  p.pose = p.stun > 0 ? 'stun' : p.man ? 'mantle' : p.zip || p.hk ? 'hang' : p.dash > 0 ? 'dash' : p.wall ? 'wallrun' : p.climb > 0 ? 'climb' : p.slide ? 'slide' : p.on || p.coy > .03 ? 'ground' : 'air';
  if (!isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz)) { p.x = E.m.X / 2; p.y = E.m.Y; p.z = E.m.Z / 2; p.vx = p.vy = p.vz = 0; }
}
function crack(p, b) { b.on = 0; p.brk.push(b.id); p.s.smash++; say(p, b.br === 1 ? 'glass' : 'smash'); }

const close = []; // the furniture in reach during this step
function collide(p, E, dt, hs) {
  const { c, s, m } = E, sp = Math.hypot(p.vx, p.vy, p.vz), n = Math.min(40, Math.max(1, Math.ceil(sp * dt / .16))), h = dt / n; p.on = 0; p.block = Math.max(0, (p.block || 0) - dt); { const g = 1.5 + sp * dt; close.length = 0; for (const b of E.props) if (b.on && Math.abs(b.y - p.y) < b.hy + g + 1.5 && Math.abs(b.x - p.x) < b.hx + g && Math.abs(b.z - p.z) < b.hz + g) close.push(b); }
  for (let k = 0; k < n; k++) {
    p.x += (p.vx * c - p.vy * s) * h; p.y += (p.vx * s + p.vy * c) * h; p.z += p.vz * h; let best = .6;
    for (let q = 0; q < hs.length; q++) {
      const H = hs[q];
      const test = b => {
        const X = p.x - s * H, Y = p.y + c * H, Zz = p.z, dx = X - clamp(X, b.x - b.hx, b.x + b.hx), dy = Y - clamp(Y, b.y - b.hy, b.y + b.hy), dz = Zz - clamp(Zz, b.z - b.hz, b.z + b.hz), d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R * R) return; let nx, ny, nz, d;
        if (d2 > 1e-7) { d = Math.sqrt(d2); nx = dx / d; ny = dy / d; nz = dz / d; d = R - d; } else { const ax = b.hx - Math.abs(X - b.x), ay = b.hy - Math.abs(Y - b.y), az = b.hz - Math.abs(Zz - b.z), mn = Math.min(ax, ay, az); nx = mn === ax ? Math.sign(X - b.x) || 1 : 0; ny = !nx && mn === ay ? Math.sign(Y - b.y) || 1 : 0; nz = !nx && !ny ? Math.sign(Zz - b.z) || 1 : 0; d = mn + R; }
        const ux = nx * c + ny * s, uy = -nx * s + ny * c, bvx = b.vx === undefined ? 0 : b.vx * c + b.vy * s, bvy = b.vx === undefined ? 0 : -b.vx * s + b.vy * c, bvz = b.vz || 0, vn = (p.vx - bvx) * ux + (p.vy - bvy) * uy + (p.vz - bvz) * nz;
        if (b.br && uy < .6 && (b.k !== 'facade' || E.evac) && (b.br === 1 ? vn < -5.2 || p.dash > 0 && vn < -1 : b.br === 2 ? p.dash > 0 && vn < -3 || vn < -10.5 : 0)) { crack(p, b); p.vx *= b.br === 1 ? .95 : .85; p.vz *= b.br === 1 ? .95 : .85; return; }
        if (q === 0 && uy < .6 && uy > -.3 && p.wasOn && !p.man) { // little kerbs and stairs
          const up = .42; if (free(E, p.x - s * up + (p.vx * c) * .02, p.y + c * up + (p.vx * s) * .02, p.z + p.vz * .02, hs)) { const g = wcast(E, p.x - s * up - ux * .4 * c, p.y + c * up - ux * .4 * s, p.z - nz * .4, 0, -1, 0, up); if (g && !g.inside && g.wy > .7 && up - g.t > .04) { const r = up - g.t + .01; p.x -= s * r; p.y += c * r; p.on = 1; p.stepT = .22; p.vy = Math.max(0, p.vy); p.gx = 0; p.gy = 1; p.gz = 0; best = 1; return; } }
        }
        p.x += nx * d; p.y += ny * d; p.z += nz * d;
        if (b.b && uy > .7 && vn < -2.5 && p.stun <= 0) { p.vy = b.b > 1 ? 14.5 : 11.5; p.on = 0; p.dbl = 1; p.air = .2; say(p, 'boing'); return; }
        if (E.boing && uy > .7 && vn < -5 && !(p.cr > 0) && p.stun <= 0) { p.vy = Math.min(14, -vn * .92); p.on = 0; p.dbl = 1; p.air = .2; say(p, 'boing'); return; } // rubber floors: each bounce is lower, and sliding kills it
        if (vn < 0) { const e = p.stun > 0 && vn < -5 ? 1.4 : 1; p.vx -= vn * ux * e; p.vy -= vn * uy * e; p.vz -= vn * nz * e; }
        if (q === 0 && uy > best) { best = uy; p.on = 1; p.gx = ux; p.gy = uy; p.gz = nz; p.gb = b; } else if (uy < .5 && uy > -.5) p.block = .1;
      };
      const X = p.x - s * H, Y = p.y + c * H; for (const b of close) if (b.on && Math.abs(b.y - Y) < b.hy + R && Math.abs(b.x - X) < b.hx + R && Math.abs(b.z - p.z) < b.hz + R) test(b);
      near(m, X - R, Y - R, p.z - R, X + R, Y + R, p.z + R, test);
    }
    if (p.y < 0 && p.x > -1 && p.x < m.X + 1 && p.z > -1 && p.z < m.Z + 1) { p.y = 0; p.vy = Math.max(0, p.vy); p.on = 1; p.gx = 0; p.gy = 1; p.gz = 0; } // a falling slab can squash you, not push you through the ground
  }
  if (p.stepT > 0) { p.stepT -= dt; if (!p.on && p.vy <= .5 && p.vy > -1) { p.on = 1; p.vy = 0; p.gx = 0; p.gy = 1; p.gz = 0; } } // floating over the lip of a step
  p.wasOn = p.on;
}
