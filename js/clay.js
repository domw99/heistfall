// Wraps lumps (balls, strings of balls, rounded slabs) in one smooth skin. Slow, so a worker does it ahead of time and anything asked for sooner is done on the spot.
import { nets } from './hand.js';
const { min, max, abs, hypot } = Math, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
// l: c = its colour, i = a ball's inverse matrix, q = points with radii, b = slab [x, y, z, half sizes, rounding]; k = how far it melts, rm = thinnest radius, lo and hi = its box. Must stay free of outside names: the worker gets its text.
function wrap(L, cells) {
  const one = (l, x, y, z) => {
    if (l.b) { const b = l.b, r = b[6], u = abs(x - b[0]) - b[3] + r, v = abs(y - b[1]) - b[4] + r, w = abs(z - b[2]) - b[5] + r; return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r; }
    if (l.q) { let d = 9; for (let i = 1; i < l.q.length; i++) { const a = l.q[i - 1], b = l.q[i], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = max(0, min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1))); d = min(d, hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - a[3] - (b[3] - a[3]) * t); } return d; }
    const e = l.i, a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], c = e[2] * x + e[6] * y + e[10] * z + e[14], r = hypot(a, b, c); if (r < .05) return -l.rm;
    return max(-l.rm, (r - 1) * r / hypot(e[0] * a + e[1] * b + e[2] * c, e[4] * a + e[5] * b + e[6] * c, e[8] * a + e[9] * b + e[10] * c));
  };
  const off = (l, x, y, z) => hypot(max(0, l.lo[0] - x, x - l.hi[0]), max(0, l.lo[1] - y, y - l.hi[1]), max(0, l.lo[2] - z, z - l.hi[2])); // distance to its box: far ones need no more work
  const field = (x, y, z) => { let d = 9; for (const l of L) { if (off(l, x, y, z) > d + l.k) continue; const q = one(l, x, y, z), h = max(l.k - abs(d - q), 0) / l.k; d = min(d, q) - h * h * l.k * .25; } return d; };
  const lo = [0, 1, 2].map(a => min(...L.map(l => l.lo[a]))), hi = [0, 1, 2].map(a => max(...L.map(l => l.hi[a]))), size = max(...hi.map((q, a) => q - lo[a])), h = size / cells, pad = h * 2.5;
  const { P, N, I, S: shade } = nets(field, lo.map(q => q - pad), hi.map(q => q + pad), h, false, [size * .02, size * .05, size * .1]);
  const S = [...shade], near = [...S].map((_, i) => { let b = 0, bd = 9; L.forEach((l, j) => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (off(l, x, y, z) > bd) return; const d = one(l, x, y, z); if (d < bd) { bd = d; b = j; } }); return b; }); // which lump each point belongs to
  // where two colours meet, triangles are cut in two along the border so it is a clean line
  const J = [], memo = new Map(), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], same = (a, b) => L[near[a]].c === L[near[b]].c;
  const split = (a, b) => { const key = a < b ? a + ',' + b : b + ',' + a; if (!memo.has(key)) { const A = L[near[a]], B = L[near[b]], u = one(A, ...at(a)) - one(B, ...at(a)), v = one(A, ...at(b)) - one(B, ...at(b)), t = u < 0 && v > 0 ? clamp(u / (u - v), .02, .98) : .5, id = P.length / 3; for (const q of [a, b]) { for (const X of [P, N]) for (let j = 0; j < 3; j++) X.push(X[a * 3 + j] + (X[b * 3 + j] - X[a * 3 + j]) * t); S.push(S[a] + (S[b] - S[a]) * t); near.push(near[q]); } memo.set(key, [a, id]); } const [f, id] = memo.get(key); return f === a ? [id, id + 1] : [id + 1, id]; };
  for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], k = [0, 1, 2].find(q => same(t[(q + 1) % 3], t[(q + 2) % 3]) && !same(t[q], t[(q + 1) % 3])); if (k === undefined) { J.push(...t); continue; } const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], [p, p2] = split(a, b), [q, q2] = split(a, c); J.push(a, p, q, p2, b, c, p2, c, q2); }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(J), S, near };
}
const baked = {};
export const skinOf = (k, L, cells) => { const r = baked[k] || wrap(L, cells); delete baked[k]; return r; }; // each is asked for once: the finished model is kept
// jobs: [name, lumps, cells]
export function bake(jobs) {
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`const { sin, cos, min, max, abs, hypot } = Math, clamp = ${clamp};\n${nets}\n${wrap}\nonmessage = e => { for (const [k, L, c] of e.data) postMessage([k, wrap(L, c)]); postMessage(0); };`], { type: 'text/javascript' })));
    w.onmessage = e => { if (e.data) baked[e.data[0]] = e.data[1]; else w.terminate(); }; w.onerror = () => w.terminate(); w.postMessage(jobs);
  } catch { /* no worker here: models are made when they are needed */ }
}
