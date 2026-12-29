// The first-person hand: one smooth surface wrapped around a skeleton, sculpted once and coloured per costume.
// Right hand, palm down: fingers along -z, back of the hand +y, thumb at -x. The left one is its mirror image.
import * as THREE from 'three';
const { sin, cos, min, max } = Math, hypot = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z) /* Math.hypot guards against overflow and takes many times as long */, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const smin = (a, b, k) => { const h = max(k - Math.abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
// knuckle x, y, z, how far it fans out, the three bone lengths, thickness
const F = [[-.0335, .0005, -.097, .15, .044, .028, .021, .0127], [-.0112, .003, -.104, .035, .049, .031, .022, .013], [.0112, .0015, -.1, -.08, .045, .029, .0215, .0125], [.032, -.003, -.09, -.21, .034, .0215, .019, .0112]];
const T = [[-.02, -.012, -.03], [-.0505, -.02, -.056], [-.0735, -.022, -.081], [-.0885, -.0225, -.0985]], TR = [.0172, .0136, .0118, .0098];
export const FAN = F.map(f => f[3]);
const box = (h, v) => { h = Math.abs(h); v = Math.abs(v); return hypot(h, v) * .45 + Math.sqrt(Math.sqrt(h * h * h * h + v * v * v * v)) * .55; }; // between round and square: hands are made of planes
const cone = (x, y, z, a, b, r1, r2, flat = 1) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return box(hypot(x - a[0] - dx * t, z - a[2] - dz * t), (y - a[1] - dy * t) / flat) - r1 - (r2 - r1) * t; };
const egg = (x, y, z, c, r) => { const q = hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]); return (q - 1) * min(...r); };
const joints = F.map(f => { const d = [-sin(f[3]), 0, -cos(f[3])], p = [[f[0], f[1], f[2]]]; for (let i = 0; i < 3; i++) p.push(p[i].map((v, k) => v + d[k] * f[4 + i] * (i === 2 ? .66 : 1))); return p; }); // the last one is the middle of the fingertip
const on = (a, b, t, dy) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + dy, a[2] + (b[2] - a[2]) * t];
const finger = (i, x, y, z) => { const p = joints[i], r = F[i][7]; let d = cone(x, y, z, p[0], p[1], r * 1.03, r * .87);
  d = smin(d, cone(x, y, z, p[1], p[2], r * .87, r * .77), .002); d = smin(d, cone(x, y, z, p[2], on(p[2], p[3], 1, -.0012), r * .77, r * .6, .92), .003);
  d = smin(d, egg(x, y, z, on(p[1], p[1], 0, r * .12), [r * .92, r * .86, r * .85]), .005); d = smin(d, egg(x, y, z, on(p[2], p[2], 0, r * .07), [r * .8, r * .755, r * .7]), .005); // the joints stand up a little on the back
  d = smin(d, egg(x, y, z, on(p[0], p[1], .55, -r * .22), [r * .86, r * .8, r * 1.5]), .007); d = smin(d, egg(x, y, z, on(p[1], p[2], .5, -r * .18), [r * .74, r * .69, r * 1.05]), .006); return smin(d, egg(x, y, z, on(p[2], p[3], .72, -r * .2), [r * .7, r * .6, r * .95]), .003); }; // and each bone has its pad underneath
const thumb = (x, y, z) => { let d = smin(cone(x, y, z, T[0], T[1], TR[0], TR[1]), cone(x, y, z, T[1], T[2], TR[1], TR[2]), .003); d = smin(d, cone(x, y, z, T[2], T[3], TR[2], TR[3], .84), .003); d = smin(d, egg(x, y, z, on(T[1], T[1], 0, .003), [.0148, .0138, .0135]), .003); d = smin(d, egg(x, y, z, on(T[2], T[2], 0, .0022), [.0128, .0112, .0105]), .003); return smin(d, egg(x, y, z, on(T[2], T[3], .75, -.0028), [.0118, .0085, .0135]), .003); };
const palm = (x, y, z) => {
  let d = cone(x, y, z, [0, -.001, .016], [0, 0, -.014], .021, .0235, .92); d = smin(d, cone(x, y, z, [-.004, -.002, -.034], [-.001, -.0005, -.078], .029, .0345, .5), .012); // a wedge, widest and thinnest at the knuckles
  for (const f of F) d = smin(d, cone(x, y, z, [f[0] * .42, .0035, -.016], [f[0], f[1] + .001, f[2] + .003], .0118, .0122), .0065); // the long bones: tendons with valleys between them
  for (const f of F) d = smin(d, egg(x, y, z, [f[0], f[1] + .0045, f[2] - .001], [.0112, .0112, .0118]), .0045); // knuckles
  d = smin(d, egg(x, y, z, [.026, -.0095, -.04], [.0155, .013, .031]), .01); return smin(d, egg(x, y, z, [-.022, -.0115, -.042], [.0175, .0145, .028]), .01); };
const fingers = (x, y, z) => min(finger(0, x, y, z), finger(1, x, y, z), finger(2, x, y, z), finger(3, x, y, z));
const field = (x, y, z) => smin(smin(palm(x, y, z), fingers(x, y, z), .011), thumb(x, y, z), .015);

// surface nets: one point per cell the surface f = 0 passes through, pulled on to it. f must be a distance (or less than one).
// sym: f is the same on both sides of x = 0, so only half is worked out. ao: how far away other surfaces still shade this one.
export function nets(f, lo, hi, h, sym, ao = [.004, .009, .016]) {
  const o = [...lo], n = lo.map((l, a) => Math.ceil((hi[a] - l) / h) + 1); if (sym) { n[0] = Math.ceil(hi[0] / h) * 2 + 2; o[0] = -(n[0] - 1) / 2 * h; }
  const sx = n[0], sy = sx * n[1], v = new Float32Array(sy * n[2]), id = new Int32Array(v.length).fill(-1), P = [], N = [], I = [], half = sym ? n[0] / 2 : 0, far = h * 2.6 * 1.3;
  for (let k = 0; k < n[2]; k += 4) for (let j = 0; j < n[1]; j += 4) for (let i = half; i < n[0]; i += 4) { // blocks of 4 with no surface near them are filled in one go
    const c = f(o[0] + (i + 1.5) * h, o[1] + (j + 1.5) * h, o[2] + (k + 1.5) * h), near = c < far && c > -far;
    for (let r = k; r < k + 4 && r < n[2]; r++) for (let q = j; q < j + 4 && q < n[1]; q++) for (let p = i; p < i + 4 && p < n[0]; p++) { const w = near ? f(o[0] + p * h, o[1] + q * h, o[2] + r * h) : c, row = q * sx + r * sy; v[p + row] = w; if (sym) v[sx - 1 - p + row] = w; } }
  const E = []; for (const [st, a] of [[1, 0], [sx, 1], [sy, 2]]) for (let e = 0; e < 4; e++) { const u = [1, sx, sy].filter(q => q !== st), ax = [0, 1, 2].filter(q => q !== a), p = [0, 0, 0]; p[ax[0]] = e & 1; p[ax[1]] = e >> 1; E.push([(e & 1) * u[0] + (e >> 1) * u[1], st, a, ...p]); }
  const e = h * .2, F = (x, y, z) => f(sym && x < 0 ? -x : x, y, z);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const at = i + j * sx + k * sy, neg = v[at] < 0; if (neg === v[at + 1] < 0 && neg === v[at + sx] < 0 && neg === v[at + sx + 1] < 0 && neg === v[at + sy] < 0 && neg === v[at + sy + 1] < 0 && neg === v[at + sy + sx] < 0 && neg === v[at + sy + sx + 1] < 0) continue;
    let c = 0, x = 0, y = 0, z = 0; for (const q of E) { const a = v[at + q[0]], b = v[at + q[0] + q[1]]; if (a < 0 === b < 0) continue; const t = a / (a - b); x += q[3] + (q[2] === 0 ? t : 0); y += q[4] + (q[2] === 1 ? t : 0); z += q[5] + (q[2] === 2 ? t : 0); c++; }
    x = o[0] + (i + x / c) * h; y = o[1] + (j + y / c) * h; z = o[2] + (k + z / c) * h; let a, b, g;
    for (let s = 0; s < 2; s++) { a = F(x + e, y, z) - F(x - e, y, z); b = F(x, y + e, z) - F(x, y - e, z); g = F(x, y, z + e) - F(x, y, z - e); const l = hypot(a, b, g) || 1; a /= l; b /= l; g /= l; if (!s) { const d = clamp(F(x, y, z), -h * .5, h * .5); x -= a * d; y -= b * d; z -= g * d; } }
    id[at] = P.length / 3; P.push(x, y, z); N.push(a, b, g);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const at = i + j * sx + k * sy, a = v[at] < 0; for (const [st, p, q] of [[1, sx, sy], [sx, sy, 1], [sy, 1, sx]]) if (a !== v[at + st] < 0) { const A = id[at - p - q], B = id[at - q], C = id[at], D = id[at - p]; a ? I.push(A, B, C, A, C, D) : I.push(A, C, B, A, D, C); } }
  const S = new Float32Array(P.length / 3); for (let i = 0; i < S.length; i++) { let s = 0; const j = i * 3; for (const d of ao) s += clamp(F(P[j] + N[j] * d, P[j + 1] + N[j + 1] * d, P[j + 2] + N[j + 2] * d) / d) / ao.length; S[i] = .42 + .58 * s; } // soft shade where surface faces surface
  return { P, N, I, S };
}
// The sculpted hand comes ready-made from hand.bin (made by pack), because working it out froze slow computers for seconds. Without the file it is worked out here.
const PARTS = [['P', 3, .25], ['N', 3, 1], ['W', 4, 1], ['Z', 2, 8], ['S', 1, 2], ['B', 4, 0], ['I', 0, 0]];
export const pack = () => { const m = sculpt(), v = [m.S.length, m.I.length]; for (const [k, , r] of PARTS) for (const x of m[k]) v.push(r ? Math.round(x / r * 32767) & 65535 : x); return new Uint16Array(v); };
export async function preload(url) { try { const r = await fetch(url), a = new Uint16Array(await r.arrayBuffer()), m = {}; let o = 2; for (const [k, w, s] of PARTS) { const n = w ? a[0] * w : a[1], q = a.subarray(o, o += n); const f = x => (x << 16 >> 16) / 32767 * s; m[k] = k === 'B' ? Uint8Array.from(q) : k === 'W' || k === 'Z' ? Float32Array.from(q, k === 'Z' ? (x, i) => i & 1 ? Math.round(f(x)) /* which finger: a whole number */ : f(x) : f) : Array.from(q, s ? f : undefined); } if (r.ok && o === a.length) skin ||= m; } catch { } }
let skin; function sculpt() {
  if (skin) return skin; const { P, N, I, S } = nets(field, [-.108, -.043, -.222], [.066, .036, .047], .0028);
  // which bones move each point, and how far along which finger it lies (for the colours)
  const c = P.length / 3, B = new Uint8Array(c * 4), W = new Float32Array(c * 4), Z = new Float32Array(c * 2);
  for (let m = 0; m < c; m++) {
    const x = P[m * 3], y = P[m * 3 + 1], z = P[m * 3 + 2], df = F.map((_, i) => finger(i, x, y, z)), i = df.indexOf(min(...df)), dt = thumb(x, y, z); let w = {}, u = 0;
    const own = clamp(.5 + (min(palm(x, y, z), df[i]) - dt) / .017), put = (b, v) => { if (v > .001) w[b] = (w[b] || 0) + v; }; // how much of this point is thumb; it fades out over the web
    { const f = F[i], p = joints[i][0], t = -(x - p[0]) * sin(f[3]) - (z - p[2]) * cos(f[3]), a = ss(-.013, .013, t), b = ss(-.009, .009, t - f[4]), e = ss(-.008, .008, t - f[4] - f[5]), k = 1 + i * 3, r = 1 - own; put(0, r * (1 - a)); put(k, r * a * (1 - b)); put(k + 1, r * a * b * (1 - e)); put(k + 2, r * a * b * e); u = t < 0 ? 0 : t < f[4] ? t / f[4] : t < f[4] + f[5] ? 1 + (t - f[4]) / f[5] : 2 + (t - f[4] - f[5]) / f[6]; Z[m * 2 + 1] = i; }
    if (own > 0) { const along = (a, b) => ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), s1 = ss(-.011, .011, along(T[1], T[2])), s2 = ss(-.008, .008, along(T[2], T[3])); put(13, own * (1 - s1)); put(14, own * s1 * (1 - s2)); put(15, own * s1 * s2); if (own > .5) { u = own * (.3 + max(0, along(T[1], T[2])) / .035); Z[m * 2 + 1] = 4; } }
    { const l = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), q = l.reduce((a, b) => a + b[1], 0); w = Object.fromEntries(l.map(([b, v]) => [b, v / q])); }
    Object.entries(w).forEach(([b, q], j) => { B[m * 4 + j] = +b; W[m * 4 + j] = q; }); Z[m * 2] = u;
  }
  return skin = { P, N, I, B, W, Z, S };
}
function hem(m, cut) {
  const o = { P: [...m.P], N: [...m.N], I: [], B: [...m.B], W: [...m.W], Z: [...m.Z], S: [...m.S] }, memo = {}, e = v => m.Z[v * 2] - cut[m.Z[v * 2 + 1]];
  const split = (a, b) => memo[a < b ? a + ',' + b : b + ',' + a] ??= (() => { const t = e(a) / (e(a) - e(b)), id = o.P.length / 3, far = t > .5 ? b : a; for (const k of ['P', 'N']) for (let j = 0; j < 3; j++) o[k].push(m[k][a * 3 + j] + (m[k][b * 3 + j] - m[k][a * 3 + j]) * t); for (const k of ['B', 'W']) for (let j = 0; j < 4; j++) o[k].push(m[k][far * 4 + j]); const f = m.Z[(e(a) > 0 ? a : b) * 2 + 1]; o.Z.push(cut[f], f); o.S.push(m.S[a] + (m.S[b] - m.S[a]) * t); return id; })();
  for (let i = 0; i < m.I.length; i += 3) { const t = m.I.slice(i, i + 3), s = t.map(v => e(v) > 0), c = s.filter(Boolean).length; if (!c || c === 3) { o.I.push(...t); continue; } const k = s.findIndex(v => v === (c === 1)), [a, b, d] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], p = split(a, b), q = split(a, d); o.I.push(a, p, q, p, b, d, p, d, q); }
  return o;
}
// paint(u, finger, x, y, z, ny) -> [colour, roughness]; u counts bones along the finger: 0 knuckle, 1 and 2 the joints. extra: [bone, geometry] pieces that ride along.
// cut: where on each finger a glove without fingertips ends; the triangles there are cut in two so the hem is a clean line
export function handGeo(side, paint, extra = [], cut) {
  const { P, N, I, B, W, Z, S } = cut ? hem(sculpt(), cut) : sculpt(), n = I.length, g = new THREE.BufferGeometry(), tot = n + extra.reduce((a, [, e]) => a + e.attributes.position.count, 0), p = new Float32Array(tot * 3), nn = new Float32Array(tot * 3), c = new Float32Array(tot * 3), r = new Float32Array(tot * 3), b = new Uint8Array(tot * 4), w = new Float32Array(tot * 4), C = new THREE.Color(), memo = {};
  for (let i = 0; i < n; i++) { const f = i - i % 3, v = I[side > 0 ? i : f + 2 - i % 3]; let x = 0, y = 0, z = 0, u = 0, ny = 0; for (let k = 0; k < 3; k++) { const q = I[f + k]; x += P[q * 3] / 3; y += P[q * 3 + 1] / 3; z += P[q * 3 + 2] / 3; u += Z[q * 2] / 3; ny += N[q * 3 + 1] / 3; } const [col, ro, me = 0, flesh] = paint(u, Z[I[f] * 2 + 1], x, y, z, ny); memo[col] ||= C.set(col).toArray();
    p.set([P[v * 3] * side, P[v * 3 + 1], P[v * 3 + 2]], i * 3); nn.set([N[v * 3] * side, N[v * 3 + 1], N[v * 3 + 2]], i * 3); { const U = Z[v * 2], s = S[v] * (Z[v * 2 + 1] < 4 ? 1 - .1 * max(0, 1 - Math.abs(U - 1) * 6) - .08 * max(0, 1 - Math.abs(U - 2) * 6) : 1), k = flesh ? clamp((U - (Z[v * 2 + 1] < 4 ? 2.1 : 1.1)) * 1.1) * .16 + (1 - s) * .35 : 0, m = memo[col]; c.set([m[0] * s * (1 + k * .3), m[1] * s * (1 - k * .8), m[2] * s * (1 - k * .7)], i * 3); } // skin: rosy fingertips, darker folds
     r.set([ro, me, 0], i * 3); for (let k = 0; k < 4; k++) { b[i * 4 + k] = B[v * 4 + k]; w[i * 4 + k] = W[v * 4 + k]; } }
  let o = n; for (const [bone, e] of extra) { const A = e.attributes, m = A.position.count; if (side < 0) { for (const a of [A.position, A.normal]) for (let i = 0; i < m; i++) a.setX(i, -a.getX(i)); for (const a of Object.values(A)) for (let i = 0; i < m; i += 3) for (let k = 0; k < a.itemSize; k++) { const s = a.array[i * a.itemSize + k]; a.array[i * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = s; } } p.set(A.position.array, o * 3); nn.set(A.normal.array, o * 3); c.set(A.color.array, o * 3); r.set(A.aPbr.array, o * 3); if (A.skinIndex) { b.set(A.skinIndex.array, o * 4); w.set(A.skinWeight.array, o * 4); } else for (let i = o; i < o + m; i++) { b[i * 4] = bone; w[i * 4] = 1; } o += m; }
  for (const [k, a, s] of [['position', p, 3], ['normal', nn, 3], ['color', c, 3], ['aPbr', r, 3], ['skinIndex', b, 4], ['skinWeight', w, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.computeBoundingSphere(); return g;
}
// a raised panel that follows the surface: at(u, v) -> [x, z] on the back of the hand, u and v 0..1; lift: how far it stands out
export const down = (x, z) => { let y = .034; for (let i = 0; i < 40; i++) { const d = field(x, y, z); if (d < 1e-5) break; y -= d * .8; } const e = 6e-4, n = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)], l = hypot(...n); return [x, y, z, ...n.map(v => v / l)]; };
export function panel(at, lift, col, rough, nu = 12, nv = 12, round = .28) {
  const m = sculpt(), P = [], K = [], C = new THREE.Color(col), near = q => { let b = 0, bd = 9; for (let i = 0; i < m.P.length; i += 3) { const d = (m.P[i] - q[0]) ** 2 + (m.P[i + 1] - q[1]) ** 2 + (m.P[i + 2] - q[2]) ** 2; if (d < bd) { bd = d; b = i / 3; } } return b; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 2 - 1, b = j / nv * 2 - 1, s = a * Math.sqrt(1 - b * b * round), t = b * Math.sqrt(1 - a * a * round), q = down(...at(s * .5 + .5, t * .5 + .5)), edge = max(Math.abs(a), Math.abs(b)), up = edge > .99 ? -.0012 : edge > .8 ? lift * .82 : lift; P.push([q[0] + q[3] * up, q[1] + q[4] * up, q[2] + q[5] * up]); K.push(near(q)); }
  const I = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * (nu + 1), b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(), v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(); let up = 0; for (let i = 0; i < I.length; i += 3) { u.fromArray(P[I[i]]); v.fromArray(P[I[i + 1]]).sub(u); w.fromArray(P[I[i + 2]]).sub(u); up += v.cross(w).y; } if (up < 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setIndex(I); g.computeVertexNormals(); const o = g.toNonIndexed(), put = (k, n, f) => o.setAttribute(k, new THREE.Float32BufferAttribute(I.flatMap(f), n)); put('color', 3, () => C.toArray()); put('aPbr', 3, () => [rough, 0, 0]); put('skinIndex', 4, i => [...m.B.subarray(K[i] * 4, K[i] * 4 + 4)]); put('skinWeight', 4, i => [...m.W.subarray(K[i] * 4, K[i] * 4 + 4)]); return o;
}
export const KN = F.map(f => [f[0], f[2]]);
// where a piece sits when it is made: a point u bones along finger i (4 = thumb), turned with it
export const onFinger = (g, i, bone, back, up) => { const a = i < 4 ? joints[i][bone] : T[bone + 1], dir = i < 4 ? F[i][3] : .7; g.rotateY(dir); return g.translate(a[0] - sin(dir) * back, a[1] + up, a[2] - cos(dir) * back); };
export const thick = i => i < 4 ? F[i][7] : .0135;
export function handBones(side) {
  const mk = (par, x, y, z) => { const b = new THREE.Bone(); b.position.set(x * side, y, z); par?.add(b); return b; }, root = mk(null, 0, 0, 0), all = [root];
  for (const p of joints) { let par = root, q = [0, 0, 0]; for (let i = 0; i < 3; i++) { const b = mk(par, p[i][0] - q[0], p[i][1] - q[1], p[i][2] - q[2]); all.push(b); par = b; q = p[i]; } }
  let par = root, q = [0, 0, 0]; for (let i = 0; i < 3; i++) { const b = mk(par, T[i][0] - q[0], T[i][1] - q[1], T[i][2] - q[2]); all.push(b); par = b; q = T[i]; }
  root.updateMatrixWorld(true); return all;
}
