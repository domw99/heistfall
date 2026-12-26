// Costumed thieves and the Landlord (third person), and first-person arms. Bodies and heads are sculpted once per skin and moved by a skeleton.
import * as THREE from 'three';
import { SKINS, LANDLORD } from './data.js';
import { wear, wearArms, recolour, styleOf } from './gear.js';
import { nets, handGeo, handBones, onFinger, thick, FAN, panel, KN, down } from './hand.js';
import { box as kitBox, ball as kitBall, cyl as kitCyl, ringg as kitRing, lathe as kitLathe, gem, merge, kitMaterial } from './kit.js';

const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, min, max, sqrt, exp, acos, atan2, hypot } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t), t * t * (3 - 2 * t));
const WHITE = '#fbfbfd', INK = '#17171d', GOLD = '#ffc933', SKIN = '#f3bd94', BLUSH = '#ff8f86';

// ---------------------------------------------------------------- modelling helpers
let det = 1; // segment multiplier for whatever is being built: bodies are seen from metres away, hands from centimetres
const seg = (n, lo = 6) => max(lo, Math.round(n * (n >= 40 ? min(1, det * 1.25) : det)));
const box = (w, h, d, c, x, y, z, o) => kitBox(w, h, d, c, x, y, z, { flat: det < .8 && max(w, h, d) < .1, ...o });
const ball = (r, c, x, y, z, o = {}) => kitBall(r, c, x, y, z, { ...o, n: seg(o.n || (r < .05 ? 10 : 16)) });
const cyl = (a, b, h, c, x, y, z, o = {}) => kitCyl(a, b, h, c, x, y, z, { ...o, n: seg(o.n || 18, 5) });
const lathe = (p, c, x, y, z, o = {}) => kitLathe(p, c, x, y, z, { ...o, n: seg(o.n || 24) });
const place = (gs, x = 0, y = 0, z = 0, o = {}) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)); for (const g of list(gs)) g.applyMatrix4(m); return gs; };
const pill = (r, len, c, x, y, z, o = {}) => place(limb(r, r, len, c, 0, len / 2, 0, { n: o.n, r: o.r, m: o.m, e: o.e }), x, y, z, o);
const ringg = (r, t, c, x, y, z, o = {}) => { // lies in the xy plane, like the kit's, with a lighter tube
  if (o.arc) return kitRing(r, t, c, x, y, z, { ...o, n: seg(o.n || 14) });
  const p = [], k = t > .02 ? 8 : 6; for (let i = 0; i <= k; i++) p.push([r + t * cos(i / k * TAU), t * sin(i / k * TAU)]);
  return place(lathe(p, c, 0, 0, 0, { n: o.n, r: o.r, m: o.m, e: o.e }).rotateX(PI / 2), x, y, z, o); };
const list = c => Array.isArray(c) ? c : [c];
// surface of revolution through a profile; several colours make even horizontal bands
function rev(pts, c, x = 0, y = 0, z = 0, o = {}) {
  const cols = list(c), k = Math.ceil(seg(o.seg || 22) / cols.length), n = k * cols.length;
  const all = o.raw ? pts : new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => [max(0, p.x), p.y]);
  const step = (all.length - 1) / cols.length;
  return cols.map((col, i) => lathe(all.slice(Math.round(i * step), Math.round((i + 1) * step) + 1), col, x, y, z, o));
}
// tapered capsule from the origin down -y: round ends sit on the joints, so bends never open a gap
function limb(r1, r2, len, c, x = 0, y = 0, z = 0, o = {}) {
  const cols = list(c), pts = [], A = (r1 < .04 ? 3 : 5) - (det < .8);
  for (let i = 0; i <= A; i++) { const a = -PI / 2 + i / A * PI / 2; pts.push([r2 * cos(a), -len + r2 * sin(a)]); }
  const m = max(2, cols.length); for (let i = 1; i < m; i++) pts.push([mix(r2, r1, i / m), mix(-len, 0, i / m)]);
  for (let i = 0; i <= A; i++) { const a = i / A * PI / 2; pts.push([r1 * cos(a), r1 * sin(a)]); }
  if (cols.length === 1) return rev(pts, c, x, y, z, { ...o, n: o.n || 14, raw: 1 });
  const cut = [0]; for (let i = 1; i < cols.length; i++) cut.push(A + i); cut.push(pts.length - 1);
  return cols.map((col, i) => lathe(pts.slice(cut[i], cut[i + 1] + 1), col, x, y, z, { ...o, n: o.n || 14 }));
}
const each = (g, fn) => { for (const h of list(g).flat(9)) { const p = h.attributes.position, n = h.attributes.normal; for (let i = 0; i < p.count; i++) fn(p, n, i); } return g; };
// flutes a revolved part (about its own y axis); amp may depend on height
const flute = (g, k, amp) => each(g, (p, n, i) => {
  const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = atan2(z, x), A = typeof amp === 'function' ? amp(y) : amp, s = 1 + A * cos(k * a), t = A * k * sin(k * a);
  let nx = n.getX(i) - sin(a) * t, ny = n.getY(i), nz = n.getZ(i) + cos(a) * t; const l = hypot(nx, ny, nz) || 1;
  p.setXYZ(i, x * s, y, z * s); n.setXYZ(i, nx / l, ny / l, nz / l);
});
const finish = (g, f) => { const a = g.attributes.aPbr; for (let i = 0; i < a.count; i++) if (a.getZ(i) < .4) a.setXYZ(i, f.r, f.m, f.e || 0); return g; };
// zero-area slivers at the poles of revolved parts cost as much as real triangles
const prune = g => { const p = g.attributes.position, keep = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); if (b.cross(c).lengthSq() > 1e-14) keep.push(i, i + 1, i + 2); }
  for (const k in g.attributes) { const s = g.attributes[k].array, d = new Float32Array(keep.length * 3); keep.forEach((v, i) => { d[i * 3] = s[v * 3]; d[i * 3 + 1] = s[v * 3 + 1]; d[i * 3 + 2] = s[v * 3 + 2]; }); g.setAttribute(k, new THREE.BufferAttribute(d, 3)); } return g; };
// painted-in occlusion: darkens vertex colours by a factor of position
const shade = (g, fn) => { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return g; };
const turn = (g, a) => { for (const h of list(g).flat(9)) h.rotateY(a); return g; };
const spine = (a, y, R, len = .065) => turn([cyl(0, .009, len, '#fff6d8', 0, y, -R - len * .35, { rx: -PI / 2, n: 5, r: .5 })], a);
const cuff = (c, r, len, o) => rev([[r * .8, 0], [r * 1.02, .002], [r * 1.08, len * .25], [r * 1.08, len * .75], [r * 1.02, len], [r * .8, len]], c, 0, 0, 0, { raw: 1, n: 22, ...o });
const sym = fn => [fn(1), fn(-1)];

// ---------------------------------------------------------------- sculpting: smooth volumes, turned into one skin by nets()
// Every part of a body is a list of layers. A layer is a distance function with a colour; where two layers meet the
// triangles are cut in two, so every hem, stripe and mask has a clean edge however coarse the mesh is.
const egg = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const k = hypot(x / a, y / b, z / c), m = hypot(x / a / a, y / b / b, z / c / c); return m < 1e-6 ? -min(a, b, c) : k * (k - 1) / m; };
const rod = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => { bx -= ax; by -= ay; bz -= az; x -= ax; y -= ay; z -= az; const t = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz)); return hypot(x - bx * t, y - by * t, z - bz * t) - r1 - (r2 - r1) * t; };
const brick = (x, y, z, cx, cy, cz, a, b, c, r) => { x = abs(x - cx) - a + r; y = abs(y - cy) - b + r; z = abs(z - cz) - c + r; return hypot(max(x, 0), max(y, 0), max(z, 0)) + min(max(x, y, z), 0) - r; };
const donut = (x, y, z, cy, R, r, sz = 1) => hypot(hypot(x, z / sz) - R, y - cy) - r; // lies flat
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const saw = (u, on = .5) => abs(u - Math.floor(u) - .5) * 2 - on; // below zero for that share of every unit: stripes
const lerp3 = (a, t1, t2, t) => t < t1 ? mix(a[0], a[1], t / t1) : mix(a[1], a[2], min(1, (t - t1) / (t2 - t1)));

const tint = new THREE.Color(), lin = {}, rgb = c => lin[c] ||= tint.set(c).toArray();
// layers: [{ f, c, r, m, e, k, p: [[g, colour, roughness, glow]] }]; g < 0 is painted, later ones on top
function sculpt(layers, lo, hi, h, sym = true, ao = [.02, .045, .08]) {
  const fs = layers.map(l => l.f), n = fs.length, f = (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < n; i++) d = smin(d, fs[i](x, y, z), layers[i].k || .012); return d; };
  const m = nets(f, lo, hi, h, sym, ao), { P, N, I, S } = m, ch = layers.map(() => []), own = []; layers.forEach((l, i) => (l.p || []).forEach(q => { ch.push([]); own.push([i, q]); }));
  for (let v = 0; v < S.length; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], d = fs.map(g => g(sym ? abs(x) : x, y, z)); let a = 0, b = -1; for (let i = 1; i < n; i++) if (d[i] < d[a]) { b = a; a = i; } else if (b < 0 || d[i] < d[b]) b = i; for (let i = 0; i < n; i++) ch[i].push(d[i] - (i === a ? b < 0 ? 9 : d[b] : d[a])); own.forEach(([, q], i) => ch[n + i].push(q[0](x, y, z))); }
  let T = I, sh = [...S]; ch.forEach((e, c) => { if (c === n - 1 && n < 3 || n === 1 && c === 0) return; const memo = new Map(), out = [], who = c < n ? null : ch[own[c - n][0]];
    const split = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let id = memo.get(k); if (id === undefined) { const t = e[a] / (e[a] - e[b]); if (t < .16 || t > .84) { id = t < .5 ? a : b; memo.set(k, id); return id; } id = sh.length; // a cut next to a corner uses the corner: no slivers
      for (const A of [P, N]) for (let j = 0; j < 3; j++) A.push(mix(A[a * 3 + j], A[b * 3 + j], t)); for (const q of ch) if (q !== e) q.push(mix(q[a], q[b], t)); e.push(0); sh.push(mix(sh[a], sh[b], t)); memo.set(k, id); } return id; };
    for (let i = 0; i < T.length; i += 3) { const a = T[i], b = T[i + 1], d = T[i + 2], A = e[a] > 0, B2 = e[b] > 0, C = e[d] > 0; if (A === B2 && B2 === C || who && who[a] > h && who[b] > h && who[d] > h) { out.push(a, b, d); continue; } const lone = A + B2 + C === 1, k = A === lone && B2 !== lone && C !== lone ? 0 : B2 === lone && C !== lone ? 1 : 2, u = T[i + k], v = T[i + (k + 1) % 3], w = T[i + (k + 2) % 3], p = split(u, v), q = split(u, w); for (const [x, y, z] of [[u, p, q], [p, v, w], [p, w, q]]) if (x !== y && y !== z && z !== x) out.push(x, y, z); }
    T = out; });
  const face = [], base = layers.map(l => [0, l.c, l.r, l.e, l.m]); for (let i = 0; i < T.length; i += 3) { const s = c => ch[c][T[i]] + ch[c][T[i + 1]] + ch[c][T[i + 2]]; let a = 0; for (let j = 1; j < n; j++) if (s(j) < s(a)) a = j; let q = base[a]; for (let j = 0; j < own.length; j++) if (own[j][0] === a && s(n + j) < 0) q = own[j][1]; face.push(q); }
  return { P, N, S: sh, T, face };
}
// z of the front of a volume at (x, y), so that eyes, mouths and buttons sit on it
const front = (f, x, y, from = -.75) => { let z = from; for (let i = 0; i < 48 && z < .3; i++) { const d = f(x, y, z); if (d < 4e-4) return z; z += d * .9; } return z > .1 ? -.02 : z; };
const solid = (P, I, c, r = .6, m = 0, e = 0) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setIndex(I); g.computeVertexNormals(); const o = g.toNonIndexed(), n = I.length, C = rgb(c), A = new Float32Array(n * 3), B2 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { A.set(C, i * 3); B2.set([r, m, e], i * 3); } o.setAttribute('color', new THREE.BufferAttribute(A, 3)); o.setAttribute('aPbr', new THREE.BufferAttribute(B2, 3)); return o; };
// a tube through points, r(t) thick
export function tube(pts, r, c, ro = .6, me = 0, e = 0) {
  const P = [], I = [], n = pts.length, k = 7, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), Z = new THREE.Vector3(.13, .21, 1).normalize();
  for (let i = 0; i < n; i++) { d.fromArray(pts[min(n - 1, i + 1)]).sub(a.fromArray(pts[max(0, i - 1)])).normalize(); a.crossVectors(d, Z).normalize(); b.crossVectors(a, d); const q = typeof r === 'function' ? r(i / (n - 1)) : r * (i && i < n - 1 ? 1 : .45); for (let j = 0; j < k; j++) { const u = j / k * TAU; P.push(pts[i].map((v, x) => v + (a.getComponent(x) * cos(u) + b.getComponent(x) * sin(u)) * q)); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const p = i * k + j, q = i * k + (j + 1) % k; I.push(p, p + k, q, q, p + k, q + k); } P.push(pts[0], pts[n - 1]); for (let j = 0; j < k; j++) I.push(n * k, j, (j + 1) % k, n * k + 1, (n - 1) * k + (j + 1) % k, (n - 1) * k + j); return solid(P, I, c, ro, me, e);
}
const on = (f, path, up = .002) => path.map(([x, y]) => [x, y, front(f, x, y) - up]);
const curve = (x, y, w, h, n = 9, a = -1, b = 1) => Array.from({ length: n }, (_, i) => { const t = mix(a, b, i / (n - 1)); return [x + w * t, y - h * (1 - t * t)]; }); // hangs down h in the middle
const line = (x0, y0, x1, y1, n = 7) => Array.from({ length: n }, (_, i) => [mix(x0, x1, i / (n - 1)), mix(y0, y1, i / (n - 1))]);
const fat = (r, end = .3) => t => r * mix(end, 1, sqrt(max(0, sin(t * PI))));
// a flat shape laid on a surface: rim(angle) -> [x, y] around (x, y)
function decal(f, x, y, rim, up, c, ro = .5, e = 0) {
  const P = [[x, y, front(f, x, y) - up]], I = [], n = 20, k = 3; for (let j = 1; j <= k; j++) for (let i = 0; i < n; i++) { const [a, b] = rim(i / n * TAU), t = j / k; P.push([x + a * t, y + b * t, front(f, x + a * t, y + b * t) - (j < k ? up : up * .2)]); }
  for (let i = 0; i < n; i++) { const q = (i + 1) % n; I.push(0, 1 + q, 1 + i); for (let j = 0; j < k - 1; j++) { const a = 1 + j * n; I.push(a + i, a + q, a + n + i, a + q, a + n + q, a + n + i); } } return solid(P, I, c, ro, 0, e);
}
const oval = (w, h) => a => [cos(a) * w, sin(a) * h];

// ---------------------------------------------------------------- the skeleton. "Half" bones turn half as far as the joint they sit in, which keeps shoulders, elbows, hips and knees round
const BN = { body: 0, chest: 1, head: 2, tail: 3, flop: 4, arm: 5, leg: 17, face: 27, smile: 37, open: 38, n: 39 }, REST = .9; // arms are modelled REST radians away from the body
class Half extends THREE.Bone { constructor(of, z = 0) { super(); this.of = of; this.z = z; } updateMatrix() { const r = this.of.rotation; this.position.copy(this.of.position); this.rotation.set(r.x / 2, r.y / 2, (r.z + this.z) / 2); super.updateMatrix(); } }
function skeleton(w, D) {
  const l = [], mk = (par, i, x = 0, y = 0, z = 0, b = new THREE.Bone()) => { b.position.set(x, y, z); par?.add(b); return l[i] = b; }, body = mk(null, 0), chest = mk(body, 1, 0, .08, 0), head = mk(chest, 2, 0, D.neck, 0); head.scale.setScalar(D.head);
  mk(w.cape ? chest : body, 3, ...(w.tailAt || (w.cape ? [0, D.shy + .03, .1] : [0, .02, .12]))); mk(w.shell ? chest : head, 4, ...(w.flopAt || [0, .5, 0]));
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, a = BN.arm + i * 6, g = BN.leg + i * 5, u = mk(chest, a + 1, s * D.shx, D.shy); u.rotation.z = s * REST; mk(chest, a, 0, 0, 0, new Half(u, s * REST)); const f = mk(u, a + 3, 0, -D.ua, 0); mk(u, a + 2, 0, 0, 0, new Half(f)); const h = mk(f, a + 4, 0, -D.fa, 0); mk(h, a + 5, -s * .008 * D.fist, -.088 * D.fist, 0);
    const t = mk(body, g + 1, s * D.hpx, -.02); mk(body, g, 0, 0, 0, new Half(t)); const k = mk(t, g + 3, 0, -TH * D.L, 0); mk(t, g + 2, 0, 0, 0, new Half(k)); mk(k, g + 4, 0, -SH * D.L, 0); }
  const e = w.eye, F = w.faceF; for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, b = BN.face + i * 5, ex = e.x ?? .095, ey = e.y ?? .255, r = e.r ?? .075, z = e.z ?? front(F, ex, ey) + r * (e.sink ?? .2), fr = mk(head, b, s * ex, ey, z); fr.rotation.set(e.rx || 0, -s * (e.ry ?? .3), 0); fr.scale.set(r, r * (e.tall ?? 1.15), r * .62); mk(fr, b + 1); for (const q of [2, 3]) mk(fr, b + q).rotation.order = 'ZXY'; mk(head, b + 4, s * (e.bx ?? ex), ey + (e.by ?? r * 1.5), z - r * .2); }
  const m = w.mouth || {}; for (const q of [BN.smile, BN.open]) mk(head, q, m.x || 0, m.y ?? .12, front(F, 0, m.y ?? .12)); return l;
}
// gathers sculpts and kit parts into one indexed, skinned geometry
class Build {
  constructor(bones, fin) { this.b = bones; this.fin = fin; this.P = []; this.N = []; this.C = []; this.R = []; this.J = []; this.W = []; this.I = []; this.v = new THREE.Vector3(); this.nm = new THREE.Matrix3(); }
  vert(M, x, y, z, a, b, c, col, s, r, m, e, w) { const v = this.v.set(x, y, z).applyMatrix4(M); this.P.push(v.x, v.y, v.z); v.set(a, b, c).applyMatrix3(this.nm).normalize(); this.N.push(v.x, v.y, v.z); this.C.push(col[0] * s, col[1] * s, col[2] * s); if (this.fin && !(e >= .4)) { r = this.fin.r; m = this.fin.m; e = this.fin.e || 0; } this.R.push(r, m, e); for (let i = 0; i < 4; i++) { this.J.push(w[i * 2] || 0); this.W.push(w[i * 2 + 1] || 0); } return this.P.length / 3 - 1; }
  kit(bone, ...gs) { const M = this.b[bone].matrixWorld; this.nm.getNormalMatrix(M); for (const g of gs.flat(9)) { if (!g) continue; const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array, r = g.attributes.aPbr.array, w = [bone, 1]; for (let i = 0; i < p.length; i += 3) { if (i % 9 === 0) { const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]; if (hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) < 1e-7) { i += 6; continue; } } this.I.push(this.vert(M, p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2], [c[i], c[i + 1], c[i + 2]], 1, r[i], r[i + 1], r[i + 2], w)); } } return this; }
  // w: (x, y, z) -> [bone, weight, ...] in the space of bone at; flip: mirror image; k: size
  skin(m, at, w, { flip = 1, k = 1, dark } = {}) { const M = this.b[at].matrixWorld.clone(); this.nm.getNormalMatrix(M); const seen = new Map(), ids = new Map(); m.face.forEach((q, i) => { let c = ids.get(q); if (c === undefined) ids.set(q, c = ids.size); const col = rgb(q[1]); for (let j = 0; j < 3; j++) { const v = m.T[i * 3 + (flip < 0 ? 2 - j : j)], key = v * 64 + c; let id = seen.get(key); if (id === undefined) { const x = m.P[v * 3], y = m.P[v * 3 + 1], z = m.P[v * 3 + 2]; id = this.vert(M, x * k * flip, y * k, z * k, m.N[v * 3] * flip, m.N[v * 3 + 1], m.N[v * 3 + 2], col, max(.6, m.S[v]) * (dark ? dark(x, y, z) : 1), q[2] ?? .6, q[4] || 0, q[3] || 0, w(x, y, z)); seen.set(key, id); } this.I.push(id); } }); return this; }
  done() { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); f('position', this.P, 3); f('normal', this.N, 3); f('color', this.C, 3); f('aPbr', this.R, 3); f('skinWeight', this.W, 4); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.J), 4)); g.setIndex(this.I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .3, 0), 2); return g; }
}

// ---------------------------------------------------------------- body shapes
// a trunk in chest space: chest and belly eggs, sloping shoulders, a neck, cut off at the hem
const trunk = o => { const { cy = .25, cw = .175, ch = .19, cd = .135, by = .05, bw = .175, bh = .17, bd = .145, bz = 0, sx = .185, sy = .33, sr = .068, hem = -.1, nr = .07, ny = .42, k = .1 } = o; return (x, y, z) => { x = abs(x); let d = smin(egg(x, y, z, 0, cy, .005, cw, ch, cd), egg(x, y, z, 0, by, -bz, bw, bh, bd), k); d = smin(d, rod(x, y, z, 0, sy + .045, .005, sx, sy, 0, sr, sr * .95), .07); d = smin(d, rod(x, y, z, 0, sy, .01, 0, ny, .005, nr, nr), .05); return smax(d, hem - y, .03); }; };
// a human-shaped head in head space: brow, eye sockets, cheeks, jaw, nose, ears
const noggin = (o = {}) => { const { w = .232, h = .232, d = .225, y: cy = .27, jw = .185, jh = .13, jy = .125, jz = -.03, jd = .185, nr = .034, nh = .034, ny = .19, nz = .025, ear = .05, ey = .2, soc = .02, chin = 0 } = o; return (x, y, z) => { x = abs(x); let q = smin(egg(x, y, z, 0, cy, .01, w, h, d), egg(x, y, z, 0, jy, jz, jw, jh, jd), .1);
  if (chin) q = smin(q, egg(x, y, z, 0, jy - jh * .62, jz - jd * .72, chin, chin * .7, chin * .7), .06); if (soc) q = smax(q, -egg(x, y, z, .088, cy - .01, -.285, .075, .07, .055 + soc), .05);
  if (ear) q = smin(q, max(egg(x, y, z, w * 1.02, ey, .02, .034, ear * 1.25, ear), -egg(x, y, z, w * 1.02 + .03, ey, -.008, .022, ear * .75, ear * .55)), .018); if (nr) q = smin(q, egg(x, y, z, 0, ny, jz - jd - nz, nr, nh, nr * 1.1), .035); return q; }; };
const belt = (y0, y1) => (x, y) => max(y0 - y, y - y1), below = y0 => (x, y) => y - y0, above = y0 => (x, y) => y0 - y;
const patch = (cx, cy, a, b, side = -1) => (x, y, z) => max((hypot((abs(x) - cx) / a, (y - cy) / b) - 1) * min(a, b), side * -z); // an oval seen from the front (or from behind)
const wool = (x, y, z, a, f = 60) => a * sin(x * f + sin(z * f) * 1.3) * sin(y * f + 1.7 * cos(x * f * .7)) * cos(z * f * .9); // tufts
const knit = (x, y, z, n, a) => a * cos(atan2(z, x) * n); // ribs that run down a sleeve, a cuff or a beanie

// face parts, all laid on the surface f of the head they belong to
const smirk = (f, y = .115, w = .06, h = .022, c = '#7c2a2a', x = 0, t = .0085) => tube(on(f, curve(x, y, w, h, 11).map(([a, b], i) => [a, b + (i - 5) * .0012]), .001), fat(t, .55), c, .5);
const teeth = (f, y, w, h, n, c = WHITE, gold = -1) => Array.from({ length: n }, (_, i) => { const x = mix(-w, w, (i + .5) / n), k = 1 - .35 * (x / w) ** 2; return decal(f, x, y, a => [clamp(cos(a) * 1.5, -1, 1) * w / n * .88, clamp(sin(a) * 1.5, -1, 1) * h * k], .009, i === gold ? GOLD : c, i === gold ? .2 : .3, 0); });
const shout = (f, y = .1, w = .058, h = .05, o = {}) => [decal(f, 0, y, a => [cos(a) * w * (sin(a) > 0 ? 1 : .92), sin(a) * h * (sin(a) > 0 ? .55 : 1)], .004, o.c || '#4a1420', .6), decal(f, 0, y - h * .55, oval(w * .62, h * .34), .0065, o.t || '#ff7b86', .4), o.noTeeth ? null : decal(f, 0, y + h * .34, a => [cos(a) * w * .78, sin(a) * h * .17], .0075, WHITE, .3)];
const blush = (f, x, y, c = BLUSH, r = .036) => sym(s => decal(f, s * x, y, oval(r, r * .72), .0025, c, .6));
const buttons = (f, x, ys, r, c, o = {}) => ys.map(y => ball(r, c, x, y, front(f, x, y) - r * .15, { sz: .5, n: 10, r: .35, ...o }));
const laid = (f, x, y, r = 0) => [x, y, front(f, x, y) - r];

// ---------------------------------------------------------------- costumes
// d: joints. body: the trunk. top, sl(eeves), legs: [colour, roughness, paint]. head: layers in head space. make(p, w, F): the rest;
// p.chest, p.hips, p.head and so on are lists of parts in the space of that bone; F is the front of the face, C the front of the trunk
const H0 = '#24242e';
// the Landlord dresses for the building: bank, hotel, museum, building site, casino, zoo
const LOOKS = [
  { hat: 'top', robe: '#2a2e42', dark: '#191c2b', trim: '#8f98ab', vest: '#f4f3ee', vest2: '#e2e0d8', tie: '#b3202c', leg: '#2a2e42', leg2: '#4a5070', shoe: '#17151d' },
  { robe: '#5a1a38', dark: '#471029', trim: '#d8a13a', vest: '#ece6d2', vest2: '#cfc5a8', open: 1, leg: '#cfd8ea', leg2: '#4f6aa8', shoe: '#8a1f2c' },
  { hat: 'guard', robe: '#1f3a6b', dark: '#14264a', trim: '#d9b04a', vest: '#dfe9f7', vest2: '#cbd9ee', tie: '#14182a', leg: '#1f3a6b', leg2: '#16294f', shoe: '#15131a' },
  { hat: 'hard', robe: '#ff6a1a', dark: '#c94a08', trim: '#dcff3a', vest: '#e9e4d6', vest2: '#d2cab4', open: 1, leg: '#3f5f96', leg2: '#34507f', shoe: '#8a5a2a' },
  { hat: 'quiff', robe: '#f3eefc', dark: '#d9cdf0', trim: '#ffc933', vest: '#7a2cc0', vest2: '#5f1fa0', open: 1, leg: '#f3eefc', leg2: '#ffc933', shoe: '#ffffff' },
  { hat: 'safari', robe: '#a8935a', dark: '#7f6d3d', trim: '#5a3c1e', vest: '#eadfbd', vest2: '#d6c799', tie: '#7a2a1a', leg: '#8d7a48', leg2: '#7a683a', shoe: '#4a2f18' },
], LORDHAT = {
  top: F => [cyl(.185, .165, .27, '#1b1a24', 0, .5, .02, { n: 34, r: .45 }), cyl(.28, .28, .022, '#1b1a24', 0, .372, .01, { n: 40, r: .45 }), ringg(.278, .012, '#2e2c3b', 0, .374, .01, { rx: PI / 2, n: 40, r: .5 }), cyl(.171, .169, .05, '#b3202c', 0, .41, .02, { n: 34, r: .6 }), ringg(.074, .01, GOLD, .1, .222, front(F, .1, .222) - .058, { ry: -.2, m: 1, r: .25, n: 28 }), tube([[.17, .2, -.24], [.215, .08, -.23], [.2, -.02, -.24]], .006, GOLD, .25, 1)],
  guard: () => [cyl(.255, .185, .085, '#14264a', 0, .425, .01, { n: 40, r: .8 }), cyl(.19, .185, .05, '#0e1a33', 0, .372, .02, { n: 34, r: .7 }), ringg(.253, .012, '#d9b04a', 0, .465, .01, { rx: PI / 2, n: 40, r: .4 }), box(.27, .018, .16, '#0b0d16', 0, .345, -.2, { b: .009, rx: .32, r: .12 }), tube([[-.17, .365, -.09], [-.09, .355, -.185], [0, .352, -.205], [.09, .355, -.185], [.17, .365, -.09]], .008, '#d9b04a', .3, 1), gem(.042, '#ffe08a', 0, .425, -.235, { m: 1, r: .25 })],
  hard: () => [lathe([[.215, 0], [.21, .06], [.17, .14], [.09, .185], [0, .195]], '#ffcf1f', 0, .345, .02, { n: 36, r: .3 }), cyl(.235, .24, .018, '#ffcf1f', 0, .345, .015, { n: 36, r: .3 }), box(.22, .016, .13, '#ffcf1f', 0, .343, -.215, { b: .008, rx: .1, r: .3 }), tube(Array.from({ length: 9 }, (_, i) => { const a = .25 + i / 8 * (PI - .5); return [0, .35 + sin(a) * .2, .02 - cos(a) * .2]; }), .022, '#ffe25e', .3), cyl(.045, .05, .05, '#33333f', 0, .43, -.19, { rx: -PI / 2 + .35, r: .5 }), ball(.036, '#fff7c8', 0, .44, -.213, { e: 1.2, sz: .5 })],
  quiff: F => [ball(.215, '#17131f', 0, .33, .06, { sy: .78, r: .22, n: 26 }), tube([[-.02, .4, .1], [-.02, .47, -.02], [0, .5, -.14], [.02, .475, -.25], [.04, .415, -.27], [.05, .385, -.22]], t => .125 * (1 - t) ** .45 + .012, '#17131f', .22), [1, -1].map(s => limb(.03, .045, .15, '#17131f', s * .198, .12, -.045, { sx: .5, r: .3 })), [1, -1].map(s => ringg(.07, .013, GOLD, s * .1, .222, front(F, .1, .222) - .056, { ry: -s * .2, m: 1, r: .2, n: 28 })), limb(.007, .007, .06, GOLD, 0, .25, front(F, .06, .25) - .075, { rz: PI / 2, m: 1, r: .2 })],
  safari: F => [lathe([[.35, -.02], [.352, -.006], [.27, .018], [.2, .025], [.185, .08], [.155, .16], [.08, .195], [0, .2]], '#cdb878', 0, .355, .015, { n: 40, r: .9 }), cyl(.197, .203, .045, '#5a3c1e', 0, .405, .015, { n: 36, r: .8 }), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => ball(.014, '#e8c07a', cos(i * TAU / 12) * .202, .405, .015 + sin(i * TAU / 12) * .202, { n: 6 })), limb(.03, .002, .17, '#e5383b', .19, .47, .04, { rz: -.35, sx: .35, r: .8 }), [1, -1].map(s => tube([[0, .092, front(F, 0, .092) - .012], [s * .06, .082, front(F, .06, .082) - .02], [s * .13, .07, front(F, .13, .07) - .016], [s * .185, .1, -.21]], t => .036 * (1 - t) ** .6 + .006, '#6a5a4c', .9))],
};
let off = {}; // what has been taken off to make room: hat, specs, tache
const W = {
  crook: { d: { L: .9, neck: .45, shx: .195 }, body: { cw: .185, cd: .14, bw: .172, hem: -.115 }, ar: [.078, .064, .05], lr: [.105, .078, .064], skin: SKIN, bare: SKIN, glove: '#23232c', cuff: '#e63946', shoe: '#e63946', panel: '#3a3a4a', sleeve: [WHITE, INK, WHITE, INK], fsleeve: [INK, WHITE, INK, WHITE], armR: 0,
    top: ['#f4f2ee', .92, [[(x, y) => saw(y / .1 + .1), '#1d1d26', .92], [below(-.075), '#1d1d26', .92]]], sl: ['#f4f2ee', .92, [[(x, y, z, t) => saw(t / .1 + .25), '#1d1d26', .92]]], legs: ['#3a3f55', .9, [[below(-.565), '#2c3042', .9]]],
    eye: { r: .074, x: .086, iris: '#5a3418', up: .5, lid: '#15151b', by: .105 }, brow: ['#2a1a12', .05, .013, .1], mouth: { y: .1 }, asym: 1, flopAt: [0, .5, .02],
    head(F) { return [{ f: F, c: SKIN, p: [[(x, y, z) => max(egg(x, y, z, 0, .07, -.1, .19, .105, .17), .02 - hypot(x / 1.6, y - .1)), '#d9a07c'], [(x, y, z) => max(abs(y - .262 + z * .05) - .066 - .012 * cos(x * 22), -9), '#17171e', .8]] }, { f: (x, y, z) => smax(egg(x, y, z, 0, .29, .015, .252, .235, .247) + knit(x, y, z, 30, .0022), .345 + z * .12 - y, .02) + (off.hat ? wool(x, y, z, .004) : 0), c: off.hat ? '#33201a' : '#262a3a', r: .92 }, !off.hat && { f: (x, y, z) => { const v = y - .352 - z * .12; return hypot(max(0, abs(hypot(x, z - .012) - .243) - .014), max(0, abs(v) - .026)) - .014 + knit(x, y, z, 30, .003); }, c: '#343a50', r: .92 }].filter(Boolean); },
    make(p, F, C) { p.flop.push(ball(.062, '#e63946', 0, .025, 0, { r: .95 }), [0, 1, 2, 3, 4, 5, 6].map(i => ball(.03, i % 2 ? '#f25260' : '#cf2f3c', sin(i * 2.4) * .045, .025 + cos(i * 1.7) * .035, cos(i * 2.4) * .045, { r: .95, n: 8 })));
      p.head.push(sym(s => tube([[.02 * s, .26, .235], [.05 * s, .235, .275], [.075 * s, .19, .3], [.1 * s + .02, .13, .29]], t => .024 * (1 - t * .55), '#17171e', .85)), ball(.03, '#17171e', 0, .26, .24, { r: .85 }));
      p.smile.push(smirk(F, .098, .062, .024, '#6d2323', .012), decal(F, .034, .087, a => [cos(a) * .013, sin(a) * .009], .0065, GOLD, .2)); p.open.push(shout(F, .092));
      p.chest.push(ringg(.092, .034, '#2a2a36', 0, .4, 0, { rx: PI / 2, r: .92, n: 28 }));
      p.hips.push(ringg(.183, .02, '#7a4a22', 0, .03, 0, { rx: PI / 2, sy: .86, r: .8 }), box(.075, .055, .03, GOLD, 0, .03, -.165, { m: 1, r: .3 }), limb(.03, .034, .06, '#8a8f9c', -.17, .02, -.07, { m: .9, r: .3 })); } },
  gran: { d: { L: .72, neck: .43, shx: .165, shy: .3, ua: .19, fa: .18 }, hunch: .2, body: { cy: .22, cw: .17, ch: .17, cd: .15, by: .04, bw: .19, bd: .165, sx: .15, sy: .3, sr: .07, ny: .37, hem: -.1 }, ar: [.078, .068, .054], lr: [.08, .062, .052], skin: '#f6cdb4', glove: null, nail: '#b05cd6', cuff: '#fff0f3', shoe: '#ff8fb4', slip: 1, sleeve: '#f29bb0', knitted: 1,
    top: ['#f08fa9', .92, [[(x, y, z) => max(abs(x) - .02, z), '#fff0f3', .92], [below(-.07), '#fff0f3', .92]]], sl: ['#f08fa9', .92], legs: ['#e9c0a6', .6, [[(x, y) => max(-y - .30, 0) ? 1 : -1, '#8d6cab', .9], [below(-.37), '#fff0f3', .92]]],
    eye: { r: .062, x: .088, y: .25, iris: '#4a6fb0', up: .42, by: .115, tall: 1.05 }, brow: ['#c5c8d8', .04, .012, -.15], mouth: { y: .098 }, flopAt: [0, .47, .06],
    face: { w: .225, h: .222, cy: .26, jw: .19, jh: .115, jy: .12, nr: .042, nh: .036, ny: .185, ear: .045, chin: .055 },
    head(F) { const H = '#d5d8e6', H2 = '#bcc0d4'; return [{ f: F, c: '#f6cdb4', p: [[patch(.125, .16, .045, .034), '#f5a79f']] }, { f: (x, y, z) => { x = abs(x); const c = smin(egg(x, y, z, 0, .295, .035, .252, .23, .235), egg(x, y, z, .205, .285, .015, .085, .1, .1), .04) + .005 * cos((x * 1.4 + y * .7) * 58); return smax(c, -egg(x, y, z, 0, .19, -.26, .2, .16, .2), .03); }, c: H, r: .85, p: [[(x, y, z) => cos((abs(x) * 1.4 + y * .7) * 58) + .75, H2, .85]] }]; },
    make(p, F, C) { p.flop.push(ball(.095, '#d5d8e6', 0, .055, 0, { r: .85, sy: .85 }), [0, 1, 2].map(i => ringg(.075 - i * .018, .017, i % 2 ? '#c9cddf' : '#e6e8f2', 0, .04 + i * .035, 0, { rx: PI / 2, r: .85 })), sym(s => limb(.009, .006, .3, '#b05cd6', -s * .13, .11, -.02, { rz: s * 1.15, m: .3, r: .3 })), sym(s => ball(.016, GOLD, s * -.14, .115, -.02, { m: 1, r: .25, n: 8 })));
      p.head.push(sym(s => [off.specs ? [] : [ringg(.076, .0105, '#8a3fc0', s * .088, .25, -.262, { ry: -s * .22, r: .25, n: 26 }), limb(.007, .007, .19, '#8a3fc0', s * .155, .262, -.24, { rx: -PI / 2 - .05, ry: s * -.22, r: .3 })], ball(.018, '#fff7e8', s * .245, .135, -.0, { r: .15, n: 10 })]), off.specs ? [] : tube([[-.02, .258, -.285], [0, .266, -.29], [.02, .258, -.285]], .0085, '#8a3fc0', .25), tube(on(F, curve(0, .325, .06, -.006), .001), .003, '#e0a98f'), tube(on(F, curve(0, .345, .045, -.006), .001), .003, '#e0a98f'));
      p.smile.push(smirk(F, .098, .046, .02, '#c2334f', 0, .011)); p.open.push(shout(F, .092, .045, .042, { c: '#6e1730' }));
      const S = C; for (let i = 0; i < 11; i++) { const a = -PI * .06 - i / 10 * PI * .88; p.chest.push(ball(.0185, '#fffaf0', cos(a) * .105, .335 + sin(-a - PI / 2) * .02, sin(a) * .125 - .012, { r: .12, n: 9 })); } p.chest.push(buttons(C, 0, [.02, .1, .18, .26], .016, '#8d6cab'), sym(s => brick2('#e9839d', s * .1, .03, C)));
      p.skirt.push(flute(rev([[.17, .1], [.205, .02], [.27, -.12], [.33, -.29], [.312, -.305], [.18, -.1]].reverse(), ['#fff0f3', '#8d6cab', '#8d6cab', '#a988c4', '#8d6cab', '#8d6cab', '#8d6cab', '#8d6cab'], 0, 0, 0, { n: 60, r: .9 }), 12, y => max(0, -y) * .18)); } },
  raccoon: { d: { L: .72, neck: .42, shx: .17, shy: .3, hpx: .105, fist: 1.05 }, body: { cy: .22, cw: .16, by: .02, bw: .215, bh: .19, bd: .195, bz: .02, sx: .14, sy: .3, ny: .38, hem: -.4 }, ar: [.072, .062, .06], lr: [.115, .085, .07], skin: '#9aa3ad', glove: '#3b414b', claw: '#1c1e24', cuff: null, fcuff: '#3b414b', paw: 1, shoe: '#3b414b', fur: 1, sleeve: '#9aa3ad', fsleeve: ['#3b414b', '#9aa3ad'],
    top: ['#98a2ae', .95, [[patch(0, .06, .135, .17), '#eef1f5', .95]]], sl: ['#98a2ae', .95, [[(x, y, z, t) => .3 - t + .008 * sin(z * 90), '#3b414b', .95]]], legs: ['#98a2ae', .95, [[(x, y, z) => y + .36 + .008 * sin(z * 80 + x * 60), '#3b414b', .95]]],
    eye: { r: .064, x: .092, y: .235, iris: '#7a4a1c', up: .55, lid: '#262b34', by: .1, pr: .62 }, brow: ['#f4f6f8', .042, .016, .1], mouth: { y: .1 }, headF: (x, y, z) => { x = abs(x); let q = smin(egg(x, y, z, 0, .235, .01, .25, .21, .205), egg(x, y, z, .16, .165, -.02, .125, .1, .12), .08); q = smin(q, egg(x, y, z, 0, .155, -.215, .085, .068, .12), .06); q = smin(q, smax(rod(x, y, z, .15, .38, .02, .19, .475, .02, .075, .04), -egg(x, y, z, .18, .445, -.045, .042, .06, .035), .02), .04); return q - max(0, x - .19) * .12 * sin(y * 70); },
    head(F) { return [{ f: F, c: '#98a2ae', r: .95, p: [[(x, y, z) => max(abs(x) - .03 - (y - .3) * .16, .27 - y, z), '#6a7480', .95], [(x, y, z) => { x = abs(x); return max(z + .02, min(hypot((x - .085) / 1.15, (y - .305 + x * .25) * 1.7) - .1, egg(x, y, z, 0, .12, -.22, .125, .062, .16), (x - .16 > 0 ? hypot(x - .23, (y - .15) * 1.2) - .075 : 1))); }, '#f2f4f7', .95], [(x, y, z) => { x = abs(x); return max(z + .03, hypot((x - .115) / 1.35, y - .225 + (x - .1) * .35) - .066); }, '#2c323c', .95], [(x, y, z) => egg(abs(x), y, z, .18, .445, -.045, .05, .068, .048), '#f0bcc6', .9]] }]; },
    make(p, F) { p.head.push(ball(.036, INK, 0, .19, -.33, { sy: .78, sx: 1.15, r: .15 }), ball(.009, WHITE, -.012, .205, -.357, { e: .7, n: 6 }), tube(on(F, line(0, .165, 0, .125), .001), .0045, '#39313a'), sym(s => [0, 1, 2].map(i => tube([[s * .06, .145 - i * .016, front(F, .06, .145 - i * .016)], [s * .15, .155 - i * .026, -.27], [s * .21, .16 - i * .04, -.23]], t => .0032 * (1 - t * .7), '#dfe4ea', .4))));
      p.smile.push(sym(s => tube(on(F, curve(s * .027, .125, .027, .017), .001), .005, '#39313a'))); p.open.push(shout(F, .1, .036, .036, { noTeeth: 1 }));
      p.tail = [[0, 0, 0, .06], [0, .0, .09, .085], [0, .03, .18, .108], [0, .1, .26, .125], [0, .2, .31, .13], [0, .31, .33, .12], [0, .41, .325, .1], [0, .49, .3, .07], [0, .545, .27, .035]].map(([x, y, z, r], i) => ball(r, i % 2 ? '#343a44' : '#aab3bd', x, y, z, { r: .95, n: 14 })); } },
  banana: { shell: 1, back: .22, d: { L: .72, neck: .4, shx: .215, shy: .28, ua: .2, fa: .2 }, bodyF: (x, y, z) => { x = abs(x); const zz = z + (y - .42) ** 2 * .3 - .04, a = atan2(zz, x), r = .012 * cos(a * 5 - PI / 2); let d = rod(x, y, zz, 0, .02, 0, 0, .5, 0, .19, .225); d = smin(d, rod(x, y, zz, 0, .5, 0, 0, off.hat ? .72 : .86, 0, .225, off.hat ? .13 : .075), .1); if (off.hat) return d - r; return smin(d, rod(x, y, zz, 0, .86, 0, 0, 1.02, -.012, .06, .042), .05) - r; },
    ar: [.058, .05, .046], lr: [.07, .056, .05], skin: '#ffd93b', glove: '#fff6c9', cuff: '#8a5a1c', shoe: '#8a5a1c', sleeve: '#ffd93b',
    top: ['#ffd52e', .45, [[(x, y) => .955 - y + .012 * sin(x * 90), '#6b4414', .7], [(x, y, z) => min(hypot(x - .15, (y - .1) * .6, z + .13) - .028, hypot(x + .16, (y - .22) * .7, z + .11) - .02, hypot(x + .05, (y - .02) * .8, z + .2) - .016, hypot(x - .1, (y - .75) * .6, z - .12) - .03, hypot(x + .06, (y - .4) * .5, z - .2) - .028), '#b9821f', .5], [(x, y, z) => max(abs(cos(atan2(z, x) * 2.5)) - .1, y - .9, .1 - y), '#eab81c', .45]]], sl: ['#ffd52e', .45], legs: ['#f7efcb', .7, [[(x, y) => saw(y / .09, .3), '#f0c93a', .8]]],
    eye: { r: .07, x: .08, y: .19, iris: '#4a2c10', up: .5, lid: '#f0bf1e', by: .112 }, brow: ['#6b3f12', .045, .013, -.2], mouth: { y: .035 },
    make(p, F, C) { p.smile.push(smirk(F, .035, .062, .03, '#7a3d10', 0, .0095), sym(s => tube(on(F, line(s * .062, .027, s * .072, .047, 4), .001), .006, '#7a3d10'))); p.open.push(shout(F, .025, .052, .05)); p.head.push(blush(F, .145, .085, '#ff9f5a'));
      for (let i = 0; i < 5; i++) p.hips.push(turn([limb(.12, .02, .27, '#ffd52e', 0, .05, -.17, { rx: .55, sz: .32, r: .45 }), limb(.105, .014, .25, '#fff6c9', 0, .045, -.152, { rx: .55, sz: .3 })], (i + .5) * TAU / 5)); } },
  duck: { d: { L: .56, neck: .4, shx: .205, shy: .27, hpx: .1, ua: .17, fa: .15, fist: 1.1 }, body: { cy: .2, cw: .19, ch: .2, cd: .18, by: .03, bw: .265, bh: .235, bd: .265, bz: .0, sx: .14, sy: .28, sr: .08, nr: .1, ny: .44, hem: -.5, k: .14 }, ar: [.075, .07, .045], lr: [.06, .045, .04], back: .3, skin: '#ffcf33', glove: '#ffcf33', tip: '#ff9d45', cuff: null, fcuff: '#ff7f2a', shoe: '#ff7f2a', web: 1, fin: { r: .26, m: 0 }, sleeve: '#ffcf33',
    top: ['#ffcb2b', .3, [[patch(0, .03, .2, .19), '#ffe58a', .3]]], sl: ['#ffcb2b', .3], legs: ['#ff7f2a', .3, [[above(-.09), '#ffcb2b', .3]]],
    eye: { r: .066, x: .098, y: .29, iris: '#2b1a10', up: .62, lid: '#f0b41c', pr: .62, by: .1 }, brow: ['#c47a12', .036, .012, -.25], mouth: { y: .13 }, flopAt: [0, .47, .0],
    headF: (x, y, z) => { x = abs(x); let q = smin(egg(x, y, z, 0, .27, .01, .215, .215, .21), egg(x, y, z, .1, .19, -.06, .1, .085, .1), .07); return smin(q, smax(egg(x, y, z, 0, .185, -.225, .115, .05, .15), -egg(x, y, z, 0, .245, -.33, .12, .035, .08), .03), .02); },
    head(F) { return [{ f: F, c: '#ffcb2b', r: .3, p: [[(x, y, z) => egg(abs(x), y, z, 0, .185, -.24, .135, .075, .165) , '#ff7f2a', .35], [(x, y, z) => max(egg(abs(x), y, z, 0, .185, -.24, .135, .075, .165), y - .163), '#e0601a', .35]] }]; },
    make(p, F) { p.flop.push([-.04, .02, .07].map((z, i) => limb(.034, .008, .11, '#ffcb2b', 0, 0, z, { rx: PI - .6 - i * .3, r: .3 }))); p.head.push(sym(s => ball(.01, '#b84a10', s * .035, .222, -.32, { n: 8 }))); p.open.push(ball(.085, '#8c2a1c', 0, .0, .03, { sy: .35, sz: 1.1 }), ball(.095, '#e0601a', 0, -.03, .035, { sy: .28, sz: 1.15 }), ball(.05, '#ff8d86', 0, .0, .0, { sy: .3 }));
      if (!off.neck) p.chest.push(sym(s => limb(.05, .075, .1, '#2f8fe6', .0, .35, -.2, { rz: s * PI / 2, sz: .5, sx: 1.1 })), ball(.036, '#1f6fc0', 0, .35, -.215), ringg(.135, .026, '#3fa7ff', 0, .375, -.01, { rx: PI / 2 + .12 }));
      p.tail = [limb(.12, .02, .22, '#ffcb2b', 0, .06, .1, { rx: -2.2, sx: 1.2 }), limb(.08, .015, .16, '#ffcb2b', 0, .02, .13, { rx: -1.85, sx: 1.3 })]; } },
  toast: { shell: 1, back: .16, d: { L: .74, neck: .4, shx: .3, shy: .26, ua: .2, fa: .19 }, bodyF: (x, y, z) => { x = abs(x); const q = smin(hypot(max(0, x - .185), max(0, abs(y - .3) - .3)) - .075, hypot(x - .165, y - .7) - .145, .04), g = hypot(max(0, q + .035), max(0, abs(z) - .055)) - .035; return max(q, g) < 0 ? max(q, abs(z) - .09) : g; },
    ar: [.055, .048, .046], lr: [.075, .058, .052], skin: '#f4cf8e', glove: '#f7dca8', cuff: '#8f5524', shoe: '#fff3df', sleeve: '#b9763a',
    top: ['#a4622a', .75, [[(x, y, z) => { x = abs(x); return max(smin(hypot(max(0, x - .185), max(0, abs(y - .3) - .3)) - .075, hypot(x - .165, y - .7) - .145, .04) + .032, -9); }, '#f6d08a', .8], [(x, y, z) => { x = abs(x); const q = smin(hypot(max(0, x - .185), max(0, abs(y - .3) - .3)) - .075, hypot(x - .165, y - .7) - .145, .04) + .075; return max(q, -(cos(x * 13) * cos(y * 10 + 1) + .1)); }, '#eebc6e', .8]]], sl: ['#b9763a', .75], legs: ['#c98a4b', .75, [[above(-.13), '#ffffff', .9], [below(-.37), '#ffffff', .92]]],
    eye: { r: .078, x: .098, y: .235, iris: '#4b2a10', up: .5, lid: '#e6b566', by: .112 }, brow: ['#7a4517', .045, .015, -.25], mouth: { y: .06 },
    make(p, F, C) { p.smile.push(smirk(F, .06, .07, .036, '#7c3a1a', 0, .01), decal(F, .03, .028, a => [cos(a) * .017, sin(a) * .02 - .006], .006, '#ff7a7a')); p.open.push(shout(F, .045, .06, .055)); p.head.push(blush(F, .185, .125, '#ff9a6e'), off.hat ? [] : [box(.17, .06, .17, '#ffe45c', .03, .5, 0, { rz: -.12, ry: .5, r: .2 }), tube([[.04, .49, -.08], [.05, .45, -.1], [.05, .42, -.1]], t => .034 * (1 - t * .3), '#ffe45c', .2), tube([[-.03, .49, -.08], [-.035, .465, -.1], [-.035, .44, -.1]], .022, '#ffe45c', .2)]);
      p.hips.push(egg3(.27, .11, .13, WHITE, .9), [[-.1, -.02], [.11, -.05], [0, -.03], [-.19, .02], [.2, .01]].map(([x, y]) => [ball(.014, '#ff3d6e', x - .009, y, -.128 + abs(x) * .22, { n: 8 }), ball(.014, '#ff3d6e', x + .009, y, -.128 + abs(x) * .22, { n: 8 }), ball(.013, '#ff3d6e', x, y - .012, -.128 + abs(x) * .22, { n: 8 })])); } },
  chef: { d: { L: .72, neck: .47, shx: .205, shy: .32 }, body: { cy: .24, cw: .185, by: .05, bw: .25, bh: .2, bd: .24, bz: .05, sx: .17, sy: .33, ny: .42, hem: -.13, k: .13 }, ar: [.08, .068, .056], lr: [.092, .07, .062], back: .24, skin: '#ffd2b0', glove: null, cuff: '#d9483b', shoe: '#2b2b33', sleeve: WHITE,
    top: ['#fbfaf6', .9, [[(x, y, z) => max(abs(abs(x) - .085) - .004, z + .05), '#dcdad6', .9]]], sl: ['#fbfaf6', .9], legs: ['#eceff4', .9, [[(x, y, z) => saw(atan2(z, abs(x) - .1) * 6 / TAU, .5), '#4a5266', .9]]],
    eye: { r: .064, x: .083, y: .262, iris: '#3f7a4a', up: .55, by: .11 }, brow: ['#5a2f16', .05, .017, -.1], mouth: { y: .085 }, face: { jw: .2, jh: .13, jy: .12, nr: .052, nh: .046, ny: .195, nz: .02 }, flopAt: [0, .44, .02],
    head(F) { return [{ f: F, c: '#ffd2b0', p: [[patch(.14, .165, .046, .038), '#ff9d8c'], [(x, y, z) => egg(x, y, z, 0, .195, -.25, .06, .05, .06), '#ffb196']] }, { f: (x, y, z) => { const c = egg(x, y, z, 0, .27, .03, .245, .22, .228) + wool(x, y, z, .004); return smax(c, -egg(x, y, z, 0, .17, -.17, .34, .2, .21), .02); }, c: '#5a2f16', r: .85 }]; },
    make(p, F, C) { p.head.push(off.hat ? [] : [cyl(.225, .215, .13, '#f4f3ef', 0, .415, .0, { n: 30, r: .9 }), ringg(.222, .012, '#dcd9d2', 0, .355, 0, { rx: PI / 2, r: .9 })], off.tache ? [] : sym(s => tube([[0, .15, front(F, 0, .15) - .012], [s * .045, .142, front(F, .045, .142) - .016], [s * .1, .148, front(F, .1, .148) - .014], [s * .145, .18, -.2], [s * .15, .208, -.205]], t => .026 * (1 - t) ** .6 + .004, '#5a2f16', .85)));
      p.flop.push([0, 1, 2, 3, 4, 5, 6].map(i => ball(.115, i % 2 ? '#ffffff' : '#f3f2ee', sin(i * TAU / 7) * .15, .11, cos(i * TAU / 7) * .15, { r: .9, sy: 1.1, n: 14 })), ball(.17, WHITE, 0, .17, 0, { sy: .75, r: .9 }));
      p.smile.push(smirk(F, .098, .038, .016, '#8c2f2f')); p.open.push(shout(F, .082, .042, .04, { noTeeth: 1 }));
      p.chest.push(sym(s => buttons(C, s * .055, [.02, .11, .2, .28], .0165, '#d9483b')), off.neck ? [] : tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return [sin(a) * .105, .385 - cos(a) * .02, -cos(a) * .11]; }), .032, '#d9483b', .9), off.neck ? [] : sym(s => limb(.028, .045, .09, '#d9483b', s * .008, .345, -.165, { rz: s * .4, rx: .25, sz: .5, r: .9 })), box(.012, .13, .02, '#c9ced8', .16, .12, -.2, { m: .9, r: .3, ry: -.6 }));
      p.hips.push(wrap3(.235, .16, .0, -.27, '#f4f4f8', .92)); } },
  cactus: { d: { L: .66, neck: .44, shx: .205, shy: .26, ua: .19, fa: .18 }, bodyF: (x, y, z) => { x = abs(x); let d = smin(egg(x, y, z, 0, .1, 0, .2, .3, .19), rod(x, y, z, 0, .2, 0, 0, .5, 0, .18, .2), .1); d = smin(d, egg(x, y, z, 0, .7, 0, .232, .27, .222), .09); return d + .011 * cos(atan2(z, x) * 14); }, shell: 1, back: .23,
    ar: [.074, .066, .062], lr: [.078, .062, .056], skin: '#4fae62', glove: '#4aa35b', cuff: null, fcuff: '#2f7a46', shoe: '#b5562f', spike: 1, armR: .088, sleeve: '#58b368',
    top: ['#4fb364', .55, [[(x, y, z) => cos(atan2(z, abs(x)) * 14) - .72 < 0 ? 1 : -1, '#3c9551', .55]]], sl: ['#4fb364', .55], legs: ['#4fb364', .55], eye: { r: .072, x: .088, y: .24, iris: '#1f3a1a', up: .5, lid: '#3f9a53', by: .115 }, brow: ['#24633a', .045, .015, -.2], mouth: { y: .1 },
    make(p, F, C) { p.head.push(sym(s => { const a = s > 0 ? [[.19, .2, .03], [.31, .2, .03], [.34, .27, .03], [.34, .38, .03]] : [[-.19, .12, .03], [-.29, .13, .03], [-.315, .2, .03], [-.315, .27, .03]]; return [tube(a, t => .058 * (t > .97 ? .5 : 1), '#4aa85e', .55), ball(.058, '#4aa85e', ...a[3], { r: .55, n: 12 })]; }), off.hat ? [] : [0, 1, 2, 3, 4, 5, 6].map(i => ball(.062, i % 2 ? '#ff5fa2' : '#ff86ba', sin(i * TAU / 7) * .075, .525, cos(i * TAU / 7) * .075, { sy: .4, rx: cos(i * TAU / 7) * .5, rz: -sin(i * TAU / 7) * .5, r: .5 })), off.hat ? [] : ball(.042, '#ffd84a', 0, .54, 0), blush(F, .15, .14, '#ff8fa8'));
      p.smile.push(smirk(F, .1, .05, .024, '#24542f', 0, .009)); p.open.push(shout(F, .09, .045, .045, { noTeeth: 1 }));
      for (let i = 0; i < 44; i++) { const a = (Math.round(i * 2.4 / TAU * 14) + 0) / 14 * TAU, y = .05 + (i * .381 % 1) * .82; if (cos(a) > .55 && y > .42) continue; const dx = sin(a), dz = -cos(a); let q = .32; for (let k = 0; k < 24; k++) { const d = C(dx * q, y, dz * q); if (d < 1e-3) break; q -= d * .8; } p.chest.push(spine(-a, y, q - .006, .05)); }
      p.hips.push(rev([[0, -.17], [.17, -.17], [.2, -.06], [.232, .035], [.225, .05], [0, .05]], '#c9663a', 0, 0, 0, { raw: 1, n: 28, r: .7 }), rev([[.225, .02], [.27, .025], [.277, .06], [.27, .095], [.215, .095], [.19, .06]], '#dd7f4d', 0, 0, 0, { n: 28, r: .7 }), cyl(.22, .22, .02, '#4a3325', 0, .08, 0, { r: .95 })); } },
  shark: { shell: 1, wide: .46, back: .27, d: { L: .6, neck: .44, shx: .235, shy: .26, ua: .19, fa: .18, hpx: .115 }, bodyF: (x, y, z) => { x = abs(x); let d = smin(egg(x, y, z, 0, .16, .02, .235, .32, .22), egg(x, y, z, 0, .58, -.0, .25, .34, .235), .12); d = smin(d, egg(x, y, z, 0, .77, -.16, .185, .115, .225), .1); return smax(d, -egg(x, y, z, 0, .53, -.32, .15, .1, .12), .04); },
    ar: [.075, .062, .058], lr: [.09, .072, .064], skin: '#6d9dc5', glove: '#6d9dc5', cuff: null, fcuff: '#eaf4fb', shoe: '#3c6284', sleeve: '#6d9dc5',
    top: ['#5f95c2', .4, [[(x, y, z) => { x = abs(x); return max(z + .02, min(egg(x, y, z, 0, .1, -.2, .185, .28, .2), egg(x, y, z, 0, .52, -.28, .2, .17, .22))); }, '#f1f7fb', .45], [(x, y, z) => { x = abs(x); return egg(x, y, z, 0, .53, -.27, .155, .085, .16); }, '#7c1f36', .5], [(x, y, z) => max(abs(((z + .02) / .045 + 8) % 1 - .5) - .16, abs(z + .02) - .07, abs(y - .4) - .06, .15 - abs(x)), '#3d6f9a', .5]]], sl: ['#5f95c2', .4], legs: ['#5f95c2', .4, [[below(-.33), '#3c6284', .5]]],
    eye: { r: .056, x: .15, y: .29, iris: '#101820', up: .3, tilt: .3, lid: '#4a7ba6', by: .085, ry: .75, pr: .62 }, mouth: { y: .02 },
    make(p, F, C) { const T = (n, y, s, z0) => Array.from({ length: n }, (_, i) => { const a = mix(-1.15, 1.15, i / (n - 1)), x = sin(a) * .135, y2 = y + s * .052 * cos(a) * .9; return cyl(.022, 0, .055, WHITE, x, y2 - s * .018, front(C, x, y2 + s * .02) + .012, { rx: s < 0 ? PI : 0, n: 6, r: .2, sz: .6 }); }); p.chest.push(T(9, .54, 1), T(8, .515, -1), decal(C, 0, .5, oval(.07, .03), .004, '#ff7b86'), sym(s => ball(.011, INK, s * .05, .83, front(C, .05, .83), { n: 8 })),
        limb(.12, .015, .28, '#4f86b3', 0, .62, .2, { rx: -2.35, sx: .26, r: .4 }));
      p.tail = [limb(.12, .045, .26, '#5f95c2', 0, 0, .02, { rx: -1.35, r: .4 }), limb(.08, .012, .24, '#4f86b3', 0, .055, .28, { rx: -2.5, sx: .3, r: .4 }), limb(.065, .012, .15, '#4f86b3', 0, .055, .28, { rx: -.7, sx: .3, r: .4 })]; } },
  pirate: { d: { L: .82, neck: .46, shx: .215, shy: .33 }, body: { cy: .25, cw: .215, ch: .19, cd: .165, by: .05, bw: .18, bd: .155, bz: .02, sx: .185, sy: .34, sr: .078, hem: -.1 }, ar: [.082, .072, .064], lr: [.092, .072, .066], peg: 1, skin: '#dfa27a', glove: null, cuff: '#ffd257', ring: GOLD, shoe: '#2a1c14', boot: 1, legR: .086, sleeve: '#b3202c',
    top: ['#b3202c', .9, [[(x, y, z) => max(abs(x) - .025 - max(0, y) * .3, z), '#f6efdf', .9], [(x, y, z) => max(abs(abs(x) - .05 - max(0, y) * .3) - .017, z), '#e2ab3a', .6]]], sl: ['#b3202c', .9], legs: ['#35395a', .9, [[(x, y) => saw(y / .075, .4), '#4b5078', .9]]],
    eye: { r: .066, x: .084, y: .262, iris: '#3f6a7a', up: .36, tilt: .15, by: .1, patch: 1 }, brow: ['#33211a', .05, .019, .25], mouth: { y: .1 }, face: { jw: .19, nr: .046, nh: .04, ny: .195, nz: .03 }, asym: 1,
    head(F) { const f = (x, y, z) => { x = abs(x); let q = smin(egg(x, y, z, 0, .085, -.06, .2, .125, .185), egg(x, y, z, 0, -.03, -.13, .095, .12, .085), .08); q = smin(q, egg(x, y, z, .19, .19, .0, .045, .1, .05), .04); return smax(q, -egg(x, y, z, 0, .118, -.285, .062, .024, .07), .02) + wool(x, y, z, .007, 52); }; return [{ f: F, c: '#dfa27a', p: [[patch(.13, .19, .04, .03), '#d47f5e'], [(x, y, z) => max(egg(x, y, z, 0, .118, -.25, .055, .02, .06), z), '#5a1a1a']] }, { f, c: '#33211a', r: .9 }, { f: (x, y, z) => smax(egg(x, y, z, 0, .275, .012, .243, .238, .238), .325 - y + z * .1, .012), c: '#d8343f', r: .9}]; },
    make(p, F, C) { const K = '#26222e'; p.head.push(off.hat ? [] : [rev([[.05, .19], [.17, .17], [.225, .08], [.245, .0], [.23, -.01], [0, 0]].reverse(), K, 0, .385, .01, { n: 28, r: .8 }), sym(s => [ball(.26, K, s * .15, .43, -.06, { sx: 1.05, sy: .5, sz: .13, ry: -s * .62, rz: s * .3, r: .8, n: 20 }), tube([[s * .02, .535, -.2], [s * .13, .555, -.17], [s * .26, .515, -.09], [s * .385, .46, .02]], .013, GOLD, .3, .9)]), ball(.29, K, 0, .43, .16, { sy: .55, sz: .16, r: .8, n: 20 }), ball(.048, WHITE, 0, .465, -.222, { sz: .4 }), box(.05, .03, .02, WHITE, 0, .425, -.225), sym(s => [ball(.0135, INK, s * .018, .465, -.24, { n: 8 }), limb(.009, .009, .13, WHITE, s * .06, .455, -.212, { rz: s * -1.1, n: 6 })])],
        decal(F, -.084, .262, oval(.07, .062), .012, INK, .7), tube(on(F, line(-.14, .3, -.2, .34), .006), .008, INK, .7), tube(on(F, [[-.03, .3], [.05, .335], [.15, .35]], .004), .007, INK, .7), tube(on(F, [[-.11, .345], [-.1, .33]], .003), .004, '#a5583f'), ringg(.036, .008, GOLD, -.25, .115, 0, { ry: 1.2, m: 1, r: .25 }), off.tache ? [] : sym(s => tube([[0, .152, front(F, 0, .152) - .012], [s * .06, .14, front(F, .06, .14) - .014], [s * .12, .15, -.215], [s * .16, .185, -.2]], t => .024 * (1 - t) ** .6 + .003, '#3d281f', .9)), ball(.018, GOLD, 0, -.09, -.215, { m: 1, r: .3 }));
      p.smile.push(decal(F, .015, .112, a => [cos(a) * .012, sin(a) * .01], .004, GOLD, .2)); p.open.push(shout(F, .105, .045, .035));
      p.chest.push(sym(s => [buttons(C, s * .12, [.03, .13, .23], .017, GOLD, { m: 1 }), ball(.085, GOLD, s * .205, .372, 0, { sy: .35, m: .8, r: .35 }), [0, 1, 2, 3, 4].map(i => limb(.012, .012, .045, GOLD, s * (.265 + .012 * cos(i)), .365, -.06 + i * .03, { rz: s * .4, m: .8, r: .35, n: 6 }))]), tube(on(C, line(-.16, .33, .15, -.04), .004), .022, '#5a3a20', .8));
      p.skirt.push(rev([[.19, .09], [.21, .02], [.255, -.12], [.285, -.23], [.265, -.23], [.17, 0]].reverse(), ['#e2ab3a', '#a01a26', '#a01a26', '#a01a26', '#a01a26', '#a01a26', '#a01a26', '#a01a26'], 0, 0, .012, { n: 34, r: .9 })); p.hips.push(ringg(.195, .03, '#3a2417', 0, .055, 0, { rx: PI / 2, sy: .88, r: .8 }), box(.1, .085, .03, GOLD, 0, .055, -.19, { m: 1, r: .3 }), box(.055, .04, .02, '#3a2417', 0, .055, -.2)); } },
  robot: { bot: 1, d: { L: .8, neck: .44, shx: .25, shy: .28, ua: .2, fa: .2, fist: 1.15 }, bodyF: (x, y, z) => { x = abs(x); const t = clamp((y + .05) / .4); let d = brick(x, y, z, 0, .2, 0, mix(.16, .225, t), .18, mix(.13, .165, t), .055); d = max(d, -brick(x, y, z, 0, .23, -.19, .135, .095, .04, .02)); return min(d, rod(x, y, z, 0, -.12, 0, 0, .0, 0, .1, .1), rod(x, y, z, 0, .3, 0, 0, .45, 0, .075, .075)); }, back: .22,
    ar: [.055, .05, .075], lr: [.055, .05, .082], ribs: 1, skin: '#b9c7d3', glove: '#ff5a4f', cuff: '#ff5a4f', shoe: '#ff5a4f', fin: { r: .34, m: .5 }, forearm: '#b9c7d3', sleeve: ['#5b6672', '#8d9aa7', '#5b6672', '#8d9aa7', '#5b6672', '#8d9aa7'], fsleeve: '#b9c7d3',
    top: ['#c4d1dc', .35, [[below(.0), '#5b6672', .4], [above(.385), '#5b6672', .4], [(x, y, z) => max(abs(abs(x) - .185) - .006, abs(y - .2) - .13, z), '#8796a5', .4]]], sl: ['#5b6672', .4, [[(x, y, z, t) => .25 - t, '#c4d1dc', .35], [(x, y, z, t) => max(t - .23, saw(t / .04)), '#8d9aa7', .4]]], legs: ['#5b6672', .4, [[below(-.36), '#c4d1dc', .35], [(x, y) => max(-.34 - y, saw(y / .045)), '#8d9aa7', .4]]],
    eye: { white: '#13303c', iris: '#5ff2ff', x: .1, y: .265, z: -.222, r: .07, tall: 1.1, flat: 1, glow: 1, by: .1, ry: 0 }, brow: ['#5ff2ff', .04, .01, 0, .9], mouth: { y: .13 }, flopAt: [0, .46, 0], headF: (x, y, z) => { x = abs(x); const d = brick(x, y, z, 0, .245, 0, .255, .21, .215, .08); return max(min(d, rod(x, y, z, .24, .24, .0, .3, .24, .0, .068, .06)), -brick(x, y, z, 0, .235, -.235, .2, .145, .035, .03)); },
    head(F) { return [{ f: F, c: '#c4d1dc', r: .35, p: [[(x, y, z) => max(abs(x) - .205, abs(y - .235) - .15, z + .17), '#14202a', .15], [(x, y, z) => .258 - abs(x), '#ff5a4f', .35], [(x, y) => max(abs(y - .42) - .005, -9), '#8796a5', .4]] }]; },
    make(p, F) { p.flop.push(limb(.012, .012, .1, '#5b6672', 0, .1, 0), ball(.045, '#ff5a4f', 0, .13, 0, { e: 1.1 })); p.head.push(sym(s => [-1, 1].map(v => ball(.014, '#5b6672', s * .222, .24 + v * .165, -.2, { n: 8 }))));
      p.smile.push([-2, -1, 0, 1, 2].map(i => box(.024, .028, .012, '#5ff2ff', i * .034, -.012 + abs(i) * .009, -.02, { e: .9, b: .004 }))); p.open.push(box(.12, .06, .012, '#5ff2ff', 0, -.01, -.022, { e: .9, b: .02 }), box(.085, .026, .014, '#14202a', 0, -.008, -.026, { b: .008 }));
      p.chest.push(box(.25, .17, .02, '#22303c', 0, .23, -.15, { b: .01, r: .2 }), [['#ff5a4f', -.08], ['#ffd84a', -.02], ['#4dff88', .04]].map(([c, x]) => ball(.019, c, x, .275, -.162, { e: 1, n: 10 })), tube(Array.from({ length: 12 }, (_, i) => [-.1 + i * .018, .2 + [0, 0, .002, -.01, .045, -.03, .012, 0, 0, .012, 0, 0][i], -.163]), .0055, '#5ff2ff', .3, 0, 1), sym(s => ball(.092, '#ff5a4f', s * .245, .3, 0, { sy: .92 }))); p.hips.push(box(.3, .17, .25, '#6a7784', 0, -.02, 0, { b: .06 }), box(.12, .05, .02, '#ffd84a', 0, .0, -.125, { b: .01 })); } },
  clown: { d: { L: .78, neck: .46, shx: .18, shy: .32, hpx: .115 }, body: { cw: .165, bw: .19, bd: .165, hem: -.06 }, ar: [.082, .078, .06], lr: [.13, .115, .07], hoop: 1, skin: '#fff1e6', glove: WHITE, cuff: '#ff3d6e', panel: '#fff', shoe: '#ff2b3f', big: 1, sleeve: ['#ffd93b', '#3fc1ff', '#ffd93b'],
    top: ['#ffd93b', .9, [[(x, y) => saw(y / .13 + .2), '#3fb6f5', .9]]], sl: ['#ffd93b', .9, [[(x, y, z, t) => saw(t / .13 + .3), '#3fb6f5', .9]]], legs: ['#ff3d6e', .9, [[(x, y, z) => { const v = y / .15 + 9, k = Math.floor(v), a = atan2(z, abs(x) - .115) / TAU * 4 + (k & 1) * .5 + 9; return hypot((a - Math.floor(a) - .5) * .2, (v - k - .5) * .15) - .042; }, '#ffd93b', .9]]],
    eye: { r: .066, x: .086, y: .265, iris: '#1d6fe0', up: .62, lid: '#58c6ff', by: .115 }, brow: ['#1d1d26', .035, .01, -.45], mouth: { y: .1 }, face: { nr: 0, jw: .2, ear: .05 }, flopAt: [.05, .47, 0],
    head(F) { return [{ f: F, c: '#fff1e6', p: [[(x, y, z) => { x = abs(x); return max(z, hypot(x * .62, (y - .1) - x * x * 3.2) - .062); }, '#ff2a40', .45], [(x, y, z) => { x = abs(x); return max(z, min(hypot((x - .086) * 3, max(0, abs(y - .27) - .06)) - .045, 1)); }, '#4fc3ff', .55]] }, { f: (x, y, z) => { x = abs(x); let q = smin(egg(x, y, z, .245, .25, .05, .11, .12, .13), egg(x, y, z, .23, .37, .05, .1, .1, .12), .03); q = smin(q, egg(x, y, z, .11, .29, .15, .15, .17, .11), .03); return q + wool(x, y, z, .016, 44); }, c: '#ff7a1f', r: .95 }]; },
    make(p, F, C) { p.head.push(ball(.058, '#ff1f36', 0, .19, -.275, { r: .12 }), ball(.012, WHITE, -.02, .215, -.322, { e: .7, n: 8 })); p.flop.push(cyl(.068, .08, .13, '#7a3df0', 0, .075, 0, { rz: -.2, r: .7 }), cyl(.13, .13, .016, '#7a3df0', -.01, .01, 0, { rz: -.2, r: .7 }), ringg(.08, .012, '#ffd93b', -.005, .03, 0, { rx: PI / 2, ry: .2 }), tube([[.03, .12, -.03], [.07, .19, -.03], [.06, .24, -.03]], .006, '#3fae5a'), [0, 1, 2, 3, 4].map(i => ball(.022, '#ff5fa2', .06 + sin(i * TAU / 5) * .025, .25 + cos(i * TAU / 5) * .025, -.035, { n: 8 })), ball(.017, '#ffd93b', .06, .25, -.045, { n: 8 }));
      p.smile.push(smirk(F, .1, .085, .036, '#8c1020', 0, .008)); p.open.push(shout(F, .092, .07, .048));
      p.chest.push(flute(rev([[.09, .41], [.19, .435], [.25, .405], [.19, .375], [.09, .37]].reverse(), WHITE, 0, 0, 0, { n: 60, r: .9 }), 12, .07), flute(rev([[.09, .37], [.17, .385], [.225, .35], [.17, .33], [.09, .33]].reverse(), '#ff3d6e', 0, 0, 0, { n: 60, r: .9 }), 12, .07), [.08, .2].map((y, i) => ball(.034, i ? '#ff3d6e' : '#7a3df0', 0, y, front(C, 0, y) - .01, { r: .95 })), sym(s => tube([[s * .1, .36, front(C, .1, .33)], ...on(C, line(s * .105, .3, s * .12, 0, 6), .004)], .013, '#ff3d6e', .9)));
      p.hips.push(ringg(.235, .024, '#ffd93b', 0, .055, 0, { rx: PI / 2, sy: .9, r: .5 }), lathe([[.17, -.05], [.22, -.02], [.235, .055], [.19, .06]], '#ff3d6e', 0, 0, 0, { sz: .9, r: .9 })); } },
  astro: { d: { L: .74, neck: .46, shx: .23, shy: .3, hpx: .115, fist: 1.3 }, body: { cw: .21, ch: .2, cd: .175, by: .04, bw: .205, bd: .18, sx: .195, sy: .31, sr: .09, nr: .12, hem: -.5 }, ar: [.1, .094, .082], lr: [.122, .108, .096], puff: 1, armR: .098, legR: .115, back: .33, skin: '#f5f7fb', glove: '#3f6fd8', cuff: '#ff8a2a', shoe: '#3f6fd8', boot: 1, sleeve: '#f1f4fa',
    top: ['#f1f4fa', .9, [[(x, y, z) => abs(y - .02) - .018, '#3f6fd8', .8]]], sl: ['#f1f4fa', .9, [[(x, y, z, t) => abs(t - .12) - .018, '#ff8a2a', .8]]], legs: ['#f1f4fa', .9, [[(x, y) => abs(y + .2) - .016, '#ff8a2a', .8]]],
    eye: { x: .082, y: .255, z: -.262, r: .052, white: '#ffffff', tall: 1.5, flat: 1, glow2: 1, by: .1, iris: '#17305c' }, mouth: { y: .165 }, headF: (x, y, z) => { x = abs(x); let d = egg(x, y, z, 0, .265, .01, .285, .275, .28); return min(smax(d, -egg(x, y, z, 0, .255, -.27, .215, .175, .1), .03), donut(x, y, z, .02, .16, .045)); },
    head(F) { return [{ f: F, c: '#f5f7fb', r: .3, p: [[(x, y, z) => max(z + .1, hypot(x / .225, (y - .255) / .185) - 1.12), '#ff8a2a', .4], [(x, y, z) => max(z + .1, hypot(x / .225, (y - .255) / .185) - .98), '#16233c', .06], [below(.055), '#c9d2e0', .5]] }]; },
    make(p, F, C) { p.head.push(sym(s => [cyl(.075, .085, .05, '#3f6fd8', s * .285, .26, .02, { rz: s * -PI / 2, r: .35 }), cyl(.045, .045, .03, '#c9d2e0', s * .315, .26, .02, { rz: PI / 2 })]), tube([[-.15, .335, -.235], [-.1, .37, -.242], [-.03, .385, -.25]], .0085, '#cfe2ff', .2, 0, .7), ball(.011, '#cfe2ff', -.172, .3, -.228, { e: .7, n: 8 })); p.flop.push(); p.head.push(limb(.01, .01, .13, '#9fb0c8', .29, .43, .05), ball(.026, '#ff4a3a', .29, .45, .05, { e: 1 }));
      p.smile.push(smirk(F, .165, .04, .02, '#bfe0ff', 0, .007)); p.open.push(decal(F, 0, .16, oval(.026, .032), .004, '#bfe0ff', .3, .6));
      p.chest.push(box(.22, .14, .07, '#c9d2e0', 0, .19, -.185, { b: .02, r: .5 }), [['#ff4a3a', -.065], ['#4dff88', 0], ['#ffd84a', .065]].map(([c, x]) => ball(.018, c, x, .225, -.222, { e: .8, n: 10 })), box(.15, .035, .02, '#26324a', 0, .165, -.217, { b: .006 }), sym(s => tube([[s * .11, .17, -.19], [s * .17, .12, -.19], [s * .2, .2, -.13], [s * .17, .33, -.1]], .015, '#8390a6', .5)), box(.36, .44, .16, '#dfe5ef', 0, .2, .235, { b: .05, r: .5 }), sym(s => [cyl(.05, .07, .06, '#8390a6', s * .1, -.05, .245, { m: .6, r: .4 }), box(.075, .05, .012, s > 0 ? '#ff4a3a' : '#3f6fd8', s * .13, .32, front(C, .13, .32) - .004, { b: .004, rx: -.35 })]), box(.2, .05, .02, '#ff8a2a', 0, .33, .315, { b: .01 })); } },
  ghost: { shell: 1, det: .64, back: .26, d: { L: .56, neck: .4, shx: .235, shy: .3, ua: .18, fa: .17 }, bodyF: (x, y, z) => { x = abs(x); let d = smin(egg(x, y, z, 0, .64, 0, .255, .28, .235), rod(x, y, z, 0, .1, 0, 0, .5, 0, .262, .2), .14); return smax(d, .1 - y, .02) + .012 * cos(atan2(z, x) * 7) * clamp((.45 - y) * 2.5); }, ar: [.09, .085, .07], lr: [.06, .052, .05], skin: '#eef2ff', glove: '#eef2ff', cuff: null, fcuff: '#cfd8f7', shoe: '#ff6b8b', sleeve: '#eef2ff',
    top: ['#eef2ff', .9], sl: ['#eef2ff', .9], legs: ['#3b3f63', .9, [[below(-.32), WHITE, .9]]], eye: { x: .088, y: .285, r: .074, white: '#161a33', iris: '#161a33', tall: 1.5, flat: 1, sink: .55, by: .13 }, brow: ['#c3cdf0', .04, .011, -.35], mouth: { y: .13 },
    make(p, F, C) { p.smile.push(decal(F, 0, .135, oval(.034, .026), .004, '#161a33')); p.open.push(decal(F, 0, .12, oval(.05, .066), .005, '#161a33'), decal(F, 0, .085, oval(.03, .024), .008, '#ff7b9c')); p.head.push(blush(F, .16, .19, '#ffb3cf'), off.hat ? [] : tube([[0, .5, .02], [.01, .54, .03], [.045, .565, .04]], t => .05 * (1 - t * .75), '#eef2ff', .9));
      p.skirt.push(flute(rev([[.262, .25], [.268, .14], [.285, .0], [.32, -.16], [.355, -.31], [.34, -.315], [.255, 0]].reverse(), ['#dbe3fb', '#eef2ff', '#eef2ff', '#eef2ff', '#eef2ff', '#eef2ff'], 0, 0, 0, { n: 72, seg: 24, r: .9 }), 7, y => clamp(.4 - y, 0, .8) * .11)); } },
  cone: { shell: 1, back: .24, d: { L: .66, neck: .38, shx: .235, shy: .2, ua: .2, fa: .19 }, bodyF: (x, y, z) => { const r = hypot(x, z), t = clamp((y + .06) / 1.1); return min(max((r - mix(.275, .062, t)) * .97, off.hat ? max(y - .82, -.06 - y) : abs(y - .49) - .55) - .02, brick(x, y, z, 0, -.07, 0, .345, .032, .33, .03)); }, ar: [.06, .054, .05], lr: [.08, .064, .056], skin: '#ff7a2f', glove: '#33333f', cuff: '#d8ff3a', shoe: '#ffffff', sleeve: ['#ff7a2f', '#ffffff', '#ff7a2f'],
    top: ['#ff6f22', .5, [[belt(.1, .22), '#fbfbfd', .3], [belt(.7, .82), '#fbfbfd', .3], [below(-.035), '#df5712', .5], [above(1.045), '#3a1a08', .6]]], sl: ['#ff6f22', .6, [[(x, y, z, t) => abs(t - .26) - .035, '#fbfbfd', .4]]], legs: ['#33333f', .9, [[(x, y) => abs(y + .27) - .02, '#d8ff3a', .5]]], eye: { x: .082, y: .19, r: .072, iris: '#5a2408', up: .42, tilt: .28, lid: '#e05a14', by: .1 }, brow: ['#7a2a08', .05, .016, .4], mouth: { y: .045 },
    make(p, F) { p.smile.push(smirk(F, .04, .058, .02, '#7a2a08', .01, .0095)); p.open.push(shout(F, .035, .052, .042)); } },
  frog: { d: { L: .68, neck: .43, shx: .185, shy: .29, hpx: .1, ua: .19, fa: .19 }, body: { cy: .21, cw: .175, by: .03, bw: .215, bh: .19, bd: .2, bz: .02, sx: .155, sy: .3, hem: -.11, k: .13 }, ar: [.078, .058, .046], lr: [.085, .055, .046], back: .27, cape: '#c61f3a', skin: '#79c94f', glove: '#79c94f', tip: '#b7ec7a', cuff: '#fbfbfd', shoe: '#5fae3a', web: 1, sleeve: '#5b3fb8', forearm: '#79c94f', fsleeve: ['#79c94f', '#5b3fb8'],
    top: ['#5b3fb8', .9, [[(x, y, z) => max(abs(x) - .012, z), GOLD, .4], [below(-.085), GOLD, .5]]], sl: ['#5b3fb8', .9, [[(x, y, z, t) => .24 - t, '#6fc046', .4]]], legs: ['#6fc046', .4, [[above(-.14), '#8a6be0', .9]]],
    eye: { x: .118, y: .4, r: .08, z: -.115, iris: '#e0a81a', up: .38, lid: '#5fae3a', tall: 1.05, by: .1 }, mouth: { y: .16 }, headF: (x, y, z) => { x = abs(x); let q = smin(egg(x, y, z, 0, .21, .0, .285, .175, .225), egg(x, y, z, .12, .37, -.045, .1, .1, .1), .06); q = smin(q, egg(x, y, z, .15, .13, -.06, .13, .08, .13), .05); return smax(q, -(hypot(max(0, abs(y - .195 - x * x * 1.5) - .001), min(0, z + .06)) - .006), .012); },
    head(F) { return [{ f: F, c: '#79c94f', r: .4, p: [[(x, y, z) => max(y - .19 - x * x * 1.5, z - .04), '#dff3ac', .45], [(x, y, z) => max(abs(y - .194 - x * x * 1.5) - .0065, z + .06), '#2f5c1c', .5], [(x, y, z) => max(min(hypot(abs(x) - .16, y - .33, z - .15) - .04, hypot(x, y - .34, z - .2) - .045, hypot(abs(x) - .22, y - .25, z - .08) - .03), -z), '#57a336', .4]] }]; },
    make(p, F, C) { p.head.push(sym(s => [ball(.011, '#2f5c1c', s * .028, .265, front(F, .028, .265), { n: 8 }), decal(F, s * .2, .2, oval(.034, .026), .003, '#ff9f8f')]), off.hat ? [] : [cyl(.1, .092, .06, GOLD, 0, .42, .06, { m: 1, r: .22, n: 24, rx: .1 }), [0, 1, 2, 3, 4].map(i => { const a = i * TAU / 5 + PI; return [cyl(0, .036, .09, GOLD, sin(a) * .085, .485, .055 + cos(a) * .085, { m: 1, r: .22, n: 8 }), ball(.017, i % 2 ? '#ff3d6e' : '#3fa7ff', sin(a) * .088, .535, .055 + cos(a) * .088, { r: .1, n: 10 })]; })]); p.smile.push(ball(.001, INK)); p.open.push(shout(F, .165, .1, .055, { noTeeth: 1, c: '#7a2436' }));
      p.chest.push(ringg(.14, .056, WHITE, 0, .355, 0, { rx: PI / 2, r: .95 }), [0, 1, 2, 3, 4, 5, 6].map(i => ball(.013, INK, sin(i * .9) * .178, .37, cos(i * .9) * .178, { n: 6 })), ball(.03, GOLD, 0, .33, -.19, { m: 1, r: .25 }), sym(s => buttons(C, s * .045, [.05, .14, .23], .015, GOLD, { m: 1 }))); } },
  devil: { d: { L: .86, neck: .45, shx: .215, shy: .34, ua: .23, fa: .21 }, body: { cy: .27, cw: .21, ch: .17, cd: .15, by: .06, bw: .145, bh: .17, bd: .12, sx: .185, sy: .345, sr: .076, hem: -.5, k: .11 }, ar: [.082, .06, .056], lr: [.105, .072, .058], skin: '#e5383b', glove: '#e5383b', claw: '#241016', cuff: '#1d0c12', spikecuff: 1, shoe: '#1d0c12', hoof: 1, sleeve: '#e5383b',
    top: ['#dd3336', .5, [[(x, y, z) => { x = abs(x); return max(z, min(abs(y - .19 - x * .3) - .0035 + (x > .15 ? 1 : 0), max(abs(x) - .003, y - .3, .0 - y), max(abs(y - .1) - .003, x - .07), max(abs(y - .03) - .003, x - .065))); }, '#a81f28', .5], [below(-.02), '#2a1018', .95]]], sl: ['#dd3336', .5, [[(x, y, z, t) => .33 - t, '#a81f28', .5]]], legs: ['#2a1018', .95, [[(x, y, z) => y + .24 + .012 * sin(x * 90 + z * 60), '#3d1822', .95]]],
    eye: { white: '#ffe97a', iris: '#3a0508', lid: '#b3242a', up: .3, tilt: .38, tall: 1.05, r: .07, y: .255, by: .085, pr: .45 }, brow: ['#1d0c12', .06, .019, .5], mouth: { y: .095 }, face: { chin: .06, jw: .17, jh: .125, nr: .03, nh: .04, nz: .03, ear: 0, soc: .03 },
    head(F) { return [{ f: (x, y, z) => { x = abs(x); return smin(F(x, y, z), rod(x, y, z, .2, .235, .01, .36, .32, .05, .05, .008), .035); }, c: '#dd3336', p: [[(x, y, z) => max(hypot(x, (y - .39) * 1.5) - .055 - .03 * (y > .39 ? 1 : 0), z), '#1d0c12', .8]] }, { f: (x, y, z) => smax(egg(x, y, z, 0, .295, .03, .238, .222, .225), .3 + max(0, .14 - z) * .55 - max(0, .05 - abs(x)) * (z < 0 ? 1.8 : 0) - y, .02) + .003 * cos(x * 70), c: '#1d0c12', r: .8 }]; },
    make(p, F, C) { p.head.push(sym(s => tube([[s * .12, .41, -.06], [s * .18, .5, -.08], [s * .215, .585, -.055], [s * .2, .66, -.0]], t => .052 * (1 - t) ** .8 + .003, '#f6e7c8', .4)), sym(s => [0, 1].map(i => ringg(.045 - i * .008, .008, '#d9bf90', s * (.14 + i * .035), .44 + i * .055, -.066, { rx: PI / 2 + .1, ry: s * .5 }))), limb(.04, .004, .1, '#1d0c12', 0, .035, -.2, { rx: .35, r: .8 }));
      p.smile.push(decal(F, .008, .1, a => [cos(a) * .075, sin(a) * (sin(a) > 0 ? .012 : .034) + .02 * cos(a) ** 2], .003, '#3a0508'), teeth(F, .1, .056, .01, 6).map((g, i) => g), sym(s => cyl(.011, 0, .032, WHITE, s * .048, .083, front(F, .048, .083) - .009, { n: 6, r: .25 }))); p.open.push(shout(F, .088, .062, .052, { c: '#3a0508' }));
      const pts = [[0, 0, .1], [0, -.06, .22], [0, -.03, .34], [0, .09, .41], [0, .24, .4]]; p.tail = [tube(pts, t => .036 * (1 - t * .5), '#dd3336', .5), cyl(0, .075, .13, '#1d0c12', 0, .32, .39, { sz: .4, n: 14 })]; p.hips.push(ringg(.142, .018, '#5a3a20', 0, .05, 0, { rx: PI / 2, sy: .86, r: .8 }), box(.06, .06, .02, '#d5d9e2', 0, .05, -.13, { m: 1, r: .3 }), [[-1, 1], [1, 1]].map(([s]) => cyl(.012, 0, .035, '#d5d9e2', s * .02, .095, -.13, { m: 1, r: .3, n: 6, rx: PI }))); } },
  gold: { d: { L: .9, neck: .45, shx: .19, shy: .33 }, body: { cw: .175, by: .05, bw: .185, bd: .165, bz: .03, hem: -.1 }, ar: [.075, .06, .05], lr: [.092, .07, .06], skin: GOLD, glove: '#ffd766', cuff: '#e0a01e', shoe: '#ffd766', fin: { r: .2, m: 1, e: .1 }, sleeve: '#ffc42e',
    top: ['#ffb71f', .2, [[(x, y, z) => max(abs(x) - .03 - max(0, y - .05) * .32, z), '#fff0a8', .2], [(x, y, z) => max(abs(abs(x) - .055 - max(0, y - .05) * .32) - .02, z), '#e09a10', .2]]], sl: ['#ffb71f', .2], legs: ['#e09a10', .2, [[(x, y, z) => max(abs(z) - .008, .1 - abs(x)), '#fff0a8', .2]]],
    eye: { white: '#fff6cf', iris: '#7a4a05', lid: '#e8a818', up: .4, r: .068, y: .255 }, brow: ['#c07a08', .05, .016, -.1], mouth: { y: .1 }, face: { nr: .038, chin: .05 },
    head(F) { return [{ f: F, c: GOLD, r: .2 }, { f: (x, y, z) => { x = abs(x); return smax(egg(x, y, z, 0, .275, .03, .243, .2, .235), -egg(x, y, z, 0, .17, -.17, .34, .2, .21), .02) + .003 * cos(y * 120 + z * 40); }, c: '#d8920e', r: .2 }]; },
    make(p, F, C) { p.head.push(off.hat ? [] : [cyl(.18, .165, .22, '#ffb61e', 0, .53, .01, { n: 30 }), ringg(.18, .008, '#fff0a8', 0, .64, .01, { rx: PI / 2 }), cyl(.285, .285, .022, '#ffb61e', 0, .42, .01, { n: 34 }), ringg(.285, .012, '#ffd766', 0, .42, .01, { rx: PI / 2, n: 34 }), ringg(.172, .02, '#fff0a8', 0, .45, .01, { rx: PI / 2 }), gem(.05, '#7df3ff', 0, .485, -.17, { e: .7 })], off.specs ? [] : [ringg(.076, .01, '#fff0a8', .095, .255, -.255, { ry: -.25 }), tube([[.165, .235, -.225], [.19, .12, -.18], [.17, .0, -.15]], .005, '#fff0a8')], off.tache ? [] : sym(s => tube([[0, .15, front(F, 0, .15) - .01], [s * .05, .138, front(F, .05, .138) - .013], [s * .1, .15, front(F, .1, .15) - .01], [s * .125, .185, -.225]], t => .022 * (1 - t) ** .6 + .003, '#c07a08')));
      p.smile.push(smirk(F, .1, .04, .016, '#8a5200')); p.open.push(shout(F, .095, .04, .036, { c: '#6a3f00', t: '#ffcf60' }));
      p.chest.push(sym(s => limb(.012, .032, .055, '#fff0a8', 0, .355, -.15, { rz: s * PI / 2, sz: .6 })), ball(.015, '#7df3ff', 0, .355, -.16, { e: .7 }), buttons(C, 0, [.04, .11, .18], .013, '#7df3ff', { e: .5 }), tube(on(C, curve(.06, .03, .06, .035), .004), .005, '#fff0a8'));
      p.hips.push(sym(s => limb(.075, .02, .3, '#ffb71f', s * .07, .05, .1, { rx: -.25, sz: .35 }))); } },
  // the Landlord was asleep upstairs. Dressing gown, string vest, nightcap, slippers, every key in the building, and the notice.
  landlord: V => ({ own: 1, d: { L: .76, neck: .5, head: 1.02, shx: .44, shy: .5, ua: .34, fa: .32, hpx: .17, fist: 2.25, reach: 0 }, hunch: .1, back: .5, tailAt: [-.36, .02, -.16], skin: '#d99a80', glove: '#d99a80', cuff: null, shoe: V.shoe, slip: 1, big: 1.45, legR: .15, ar: [.17, .125, .16], lr: [.15, .125, .11],
    bodyF: (x, y, z) => { x = abs(x); let d = smin(egg(x, y, z, 0, .42, .06, .4, .3, .27), egg(x, y, z, 0, .1, -.06, .37, .32, .34), .18); d = smin(d, rod(x, y, z, 0, .56, .07, .4, .52, .02, .17, .17), .12); return smax(d, -.2 - y, .05) + .004 * sin(y * 40 + x * 14) * clamp((.2 - y) * 3); },
    top: [V.robe, .92, [[(x, y, z) => max(z, abs(x) - .075 - max(0, y + .02) * .42), V.vest, .92], [(x, y, z) => max(z, abs(x) - .075 - max(0, y + .02) * .42, saw(x / .058 + .5, .3)), V.vest2, .92], [(x, y, z) => max(z, abs(x) - .075 - max(0, y + .02) * .42, .27 + x * x * 5 - y), V.open ? '#d99a80' : V.vest, V.open ? .55 : .92], [(x, y, z) => max(z, V.open ? -9 : 9, min(hypot(x - .06, y - .13) - .026, hypot(x + .035, (y - .05) * .8) - .017)), '#b98a4a', .9]]], sl: [V.robe, .92, [[(x, y, z, t) => .575 - t, V.trim, .9]]],
    legs: [V.leg, .92, [[(x, y, z) => saw(atan2(z, abs(x) - .17) * 9 / TAU, .4), V.leg2, .92]]], over: [{ k: .02, c: V.trim, r: .95, f: (x, y, z, B) => { x = abs(x); const v = abs(x - .115 - max(0, y + .02) * .46) - .05; return smax(smax(B(x, y, z) - .028, v, .03), z - .1 - max(0, y - .5) * 2, .05) + .003 * cos((y * .8 + x) * 90); } }],
    eye: { x: .1, y: .225, r: .062, white: '#ffd21a', iris: '#2a0500', pr: .4, tall: 1, up: .22, low: -.55, tilt: .5, lid: '#a8604c', glow3: 1, by: .062, bx: .092, ry: .2 }, brow: ['#3a2016', .078, .03, .42], mouth: { y: .035 }, flopAt: [0, .43, .03],
    headF: (x, y, z) => { x = abs(x); let q = smin(egg(x, y, z, 0, .26, .02, .2, .2, .205), egg(x, y, z, 0, .055, -.06, .265, .155, .22), .11); q = smin(q, egg(x, y, z, 0, .29, -.15, .185, .042, .07), .05); q = smax(q, -egg(x, y, z, .1, .222, -.27, .08, .06, .075), .04); q = smin(q, egg(x, y, z, .185, .115, -.15, .085, .08, .075), .06); q = smin(q, egg(x, y, z, 0, -.055, -.2, .12, .065, .09), .07); q = smin(q, max(egg(x, y, z, .235, .2, .02, .045, .085, .06), -egg(x, y, z, .27, .2, -.02, .03, .05, .035)), .025); return smin(q, smin(rod(x, y, z, 0, .25, -.2, 0, .15, -.31, .035, .07), egg(x, y, z, .055, .135, -.28, .038, .034, .04), .03), .03); },
    head(F) { return [{ f: F, c: '#d99a80', p: [[(x, y, z) => max(egg(x, y, z, 0, .02, -.1, .285, .13, .24), z - .06), '#b98270', .6], [(x, y, z) => egg(x, y, z, 0, .14, -.32, .085, .065, .07), '#cd7a66', .5], [(x, y, z) => hypot((abs(x) - .1) / 1.15, y - .222) - .07 + (z > 0 ? 1 : 0), '#7d4038', .6]] }, { f: (x, y, z) => { x = abs(x); return egg(x, y, z, .2, .2, .06, .06, .1, .1) + wool(x, y, z, .01, 60); }, c: '#8d8078', r: .92 }, { k: .02, f: (x, y, z) => { const v = y - .355 + z * .22; return hypot(max(0, abs(hypot(x, (z - .02) * .97) - .178) - .016), max(0, abs(v) - .03)) - .022; }, c: V.trim, r: .92 }].filter((_, i) => i < 2 || !V.hat); },
    make(p, F, C) { const K = ['#4f6aa8', '#dfe5f2']; p.head.push(sym(s => tube([[s * .06, .372, -.12], [s * .02, .36, -.19], [s * -.03, .325, -.215]], .006, '#5e4a3e', .8)));
      if (V.hat) p.head.push(LORDHAT[V.hat](F)); const cap = t => [.27 * t ** 1.7, -.05 + .3 * sin(t * 2.45), .06 * t]; if (!V.hat) p.flop.push(Array.from({ length: 9 }, (_, i) => tube([-.18, 0, .33, .67, 1, 1.18].map(u => cap(max(0, (i + u) / 9))), u => mix(.186, .03, clamp((i + mix(-.18, 1.18, u)) / 9) ** .85) * (u === 0 || u === 1 ? .9 : 1), K[i & 1], .92)), ball(.034, V.trim, .27, .135, .06, { r: .92 }), [0, 1, 2, 3, 4, 5, 6].map(i => limb(.011, .015, .1, i % 2 ? V.trim : V.trim, .27 + sin(i * 2.4) * .014, .12, .06 + cos(i * 2.4) * .014, { rz: sin(i * 2.4) * .22, rx: cos(i * 2.4) * -.22, r: .92, n: 6 })));
      p.smile.push(decal(F, 0, .032, a => [cos(a) * .158, sin(a) * (sin(a) > 0 ? .02 : .044) + .026 * cos(a) ** 2], .003, '#240608'), [1, -1].map(v => Array.from({ length: 8 }, (_, i) => { const x = (i - 3.5) * .034, y = .032 + v * .013 + 1.05 * x * x - (v < 0 ? .008 : 0); return decal(F, x, y, a => [clamp(cos(a) * 1.4, -1, 1) * .0145, clamp(sin(a) * 1.4, -1, 1) * (.0135 - abs(x) * .03)], .01, v > 0 && i === 5 ? GOLD : '#fbf0d0', v > 0 && i === 5 ? .2 : .35, v > 0 && i === 5 ? .5 : .25); })));
      p.open.push(decal(F, 0, .012, a => [cos(a) * .15, sin(a) * (sin(a) > 0 ? .05 : .085)], .004, '#240608'), decal(F, 0, -.035, oval(.085, .03), .009, '#c8454f'), [1, -1].map(v => Array.from({ length: 7 }, (_, i) => { const x = (i - 3) * .035; return decal(F, x, v > 0 ? .046 - x * x * 1.2 : -.052 + x * x * 1.6, a => [clamp(cos(a) * 1.4, -1, 1) * .015, clamp(sin(a) * 1.4, -1, 1) * .015], .012, v > 0 && i === 4 ? GOLD : '#fbf0d0', .35, .25); })));
      p.chest.push(V.open ? [] : [limb(.03, .045, .07, V.tie, 0, .385, front(C, 0, .385) - .012, { sz: .6, r: .7 }), tube(on(C, line(0, .37, .01, .06, 9), .004), t => .024 + .022 * min(1, t * 1.3) - (t > .95 ? .03 : 0), V.tie, .7)], !V.open ? [] : Array.from({ length: 9 }, (_, i) => tube(on(C, [[(i - 4) * .022, .4 - abs(i - 4) * .012], [(i - 4) * .026 + sin(i * 3) * .012, .43 - abs(i - 4) * .012], [(i - 4) * .022, .455 - abs(i - 4) * .012]], .004), .004, '#5e4a3e', .8)), tube(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU; let r = .55; for (let k = 0; k < 30; k++) { const d = C(sin(a) * r, -.03, -cos(a) * r); if (d < 1e-3) break; r -= d * .8; } return [sin(a) * (r + .012), -.03 + .012 * sin(a * 9), -cos(a) * (r + .012)]; }), .028, V.trim, .92), sym(s => tube([[s * .02, -.03, front(C, 0, -.03) - .03], [s * .05, -.12, front(C, .05, -.1) - .045], [s * .075, -.22, -.4]], .02, V.trim, .92)), sym(s => ball(.036, '#efc25c', s * .078, -.245, -.4, { r: .92 })), ball(.042, V.trim, 0, -.03, front(C, 0, -.03) - .03, { r: .92 }));
      p.chest.push(sym(s => box(.13, .15, .02, V.dark, s * .27, .0, front(C, .27, .0) - .003, { ry: -s * .75, r: .92, b: .008 })), box(.085, .1, .008, '#fff3cf', .275, .085, front(C, .275, .08) - .004, { ry: -.7, rz: .15, r: .9 }));
      const key = (a, i) => { const L = .16 + i % 2 * .05, c = i % 3 ? '#e0b64a' : '#c3cad6'; return place([cyl(.0105, .0105, L, c, 0, -L / 2 - .05, 0, { m: 1, r: .3, n: 6 }), ringg(.032, .0105, c, 0, -.03, 0, { m: 1, r: .3, n: 12 }), box(.045, .022, .01, c, .02, -L - .03, 0, { m: 1, r: .3 }), box(.03, .018, .01, c, .015, -L + .005, 0, { m: 1, r: .3 })], sin(a) * .11, -.09 - cos(a) * .1, (i % 3 - 1) * .022, { rz: a * .75 }); };
      p.tail = [ringg(.125, .015, '#d5dbe4', 0, -.09, 0, { m: 1, r: .25, n: 26 }), [-1.1, -.75, -.4, -.05, .3, .65, 1].map(key)];
      const sk = flute(rev([[.3, .12], [.36, .02], [.4, -.14], [.43, -.32], [.41, -.33], [.3, 0]].reverse(), [V.trim, V.robe, V.robe, V.robe, V.robe, V.robe, V.robe, V.robe], 0, 0, 0, { n: 60, r: .92 }), 11, y => max(0, -y) * .1); each(sk, (q, n, k) => { const x = q.getX(k), z = q.getZ(k); if (z < -.05) { const open = 1 - ease((abs(x) - .1) / .1); q.setZ(k, mix(z, -.05 + (z + .05) * -.4, open)); } }); p.skirt.push(sk);
      const fan = [-.6, -.3, 0, .3, .6]; p.extra = fan.map((a, i) => { const g = [box(.13, .3, .008, i % 2 ? '#5fbf6a' : '#48a556', 0, .2, i * .012, { flat: 1 }), ball(.035, '#d8f0c8', 0, .22, i * .012, { sz: .25 })]; return place(g, 0, 0, 0, { rz: a }); }); },
    note() { // the notice hangs from the roll in his fist, readable from either face
      const y = -.145, out = [box(.4, .42, .01, '#fff3cf', 0, -.21, 0, { flat: 1, r: .9 }), [0, -.42].map(q => cyl(.027, .027, .43, '#f1dfae', 0, q, 0, { rz: PI / 2, n: 14, r: .9 })), [1, -1].map(q => [0, -.42].map(v => ball(.034, V.trim, q * .222, v, 0, { n: 10, r: .5 })))];
      const font = { R: 'e99ea99', E: 'f88e88f', N: '9ddbb99', T: 'f666666', D: 'e99999e', U: '9999996' }; // 4-bit rows
      ['RENT', 'DUE'].forEach((word, row) => [...word].forEach((ch, i) => [...font[ch]].forEach((bits, j) => { for (let b = 0; b < 4; b++) if (parseInt(bits, 16) & 8 >> b) for (const z of [-1, 1]) out.push(kitBox(.0175, .0142, .004, '#c4141f', z * ((i - (word.length - 1) / 2) * .093 + (b - 1.5) * .0175), y + .003 - row * .115 - j * .0142, z * .008, { flat: 1 })); })));
      return out; } }),
};
const egg3 = (a, b, c, col, r, x = 0, y = 0, z = 0) => ball(.1, col, x, y, z, { sx: a * 10, sy: b * 10, sz: c * 10, n: 24, r });
const brick2 = (c, x, y, C) => box(.075, .06, .014, c, x, y, front(C, x, y) - .002, { b: .006, ry: -x * 3, r: .92 });
// an apron: a sheet that hangs from the waist over the front
function wrap3(R, half, y0, y1, c, r) { const P = [], I = [], nx = 14, ny = 8; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / ny, a = u * 1.0, q = R + .012 + v * .035 + .006 * cos(u * 13) * v; P.push([sin(a) * q * .92, mix(.06, y1, v) + .012 * u * u * v, -cos(a) * q]); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; I.push(a, b, d, b, e, d); } const g = solid(P, I, c, r), g2 = solid(P.map(([x, y, z]) => [x, y, z + .006]), I.map((_, i) => I[i - i % 3 + 2 - i % 3]), '#c9cad6', r); return [g, g2]; }

// ---------------------------------------------------------------- hands and shoes, seen from metres away
const TH = .345, SH = .345, ss = (a, b, v) => ease((v - a) / (b - a)), kept = {};
const FNG = [[-.038, .0152, .06], [-.0125, .0165, .069], [.0125, .016, .063], [.036, .0138, .049]];
const fistF = (x, y, z) => { let d = smin(brick(x, y, z, 0, -.055, 0, .03, .052, .05, .028), rod(x, y, z, 0, .025, 0, 0, -.03, 0, .033, .034), .03), f = 9; for (const [q, r, l] of FNG) f = min(f, smin(rod(x, y, z, .002, -.088, q, -.004, -.1 - l * .45, q * 1.15, r, r * .97), rod(x, y, z, -.004, -.1 - l * .45, q * 1.15, -.02, -.1 - l, q * 1.22, r * .97, r * .84), .006)); return smin(smin(d, f, .014), thumbF(x, y, z), .016); };
const thumbF = (x, y, z) => smin(rod(x, y, z, -.004, -.03, -.03, -.018, -.07, -.066, .021, .0175), rod(x, y, z, -.018, -.07, -.066, -.022, -.105, -.076, .0175, .0145), .006);
const SHOES = { // upper, sole, colours come later. The ankle is at 0, the ground at -.08
  shoe: k => [(x, y, z) => smax(smin(rod(x, y, z, 0, .03, .008, 0, -.03, .005, .05, .054), egg(x, y, z, 0, -.044, -.072 * k, .06 * k, .046 * mix(1, k, .5), .082 * k), .05), -.062 - y, .01), (x, y, z) => { const q = hypot(x, z - clamp(z, -.092 * k, .026)) - .06 * mix(1, k, .8); return hypot(max(0, q + .008), max(0, abs(y + .067) - .005)) - .008; }],
  slip: k => [(x, y, z) => smax(smin(egg(x, y, z, 0, -.042, -.066 * k, .064 * k, .05 * mix(1, k, .4), .078 * k), rod(x, y, z, 0, -.05, .02, 0, -.05, -.04, .052 * mix(1, k, .7), .056 * k), .04), -.062 - y, .01), (x, y, z) => { const q = hypot(x, z - clamp(z, -.088 * k, .024)) - .059 * mix(1, k, .9); return hypot(max(0, q + .008), max(0, abs(y + .067) - .005)) - .008; }],
  boot: k => [(x, y, z) => smax(smin(smax(rod(x, y, z, 0, .14, .008, 0, -.03, .005, .074, .058), y - .115, .02), egg(x, y, z, 0, -.04, -.072 * k, .064 * k, .05, .084 * k), .05), -.062 - y, .01), (x, y, z) => { const q = hypot(x, z - clamp(z, -.094 * k, .028)) - .062 * k; return hypot(max(0, q + .008), max(0, abs(y + .067) - .005)) - .008; }],
  web: () => [(x, y, z) => { let d = rod(x, y, z, 0, .02, .01, 0, -.05, .0, .034, .036); d = smin(d, egg(x, y, z, 0, -.064, -.075, .085, .018, .1), .03); for (const a of [-1, 0, 1]) d = smin(d, rod(x, y, z, 0, -.052, -.01, a * .072, -.062, -.155 + abs(a) * .022, .018, .019), .012); return smax(d, -.08 - y, .006); }],
  paw: () => [(x, y, z) => { x = abs(x); let d = smin(egg(x, y, z, 0, -.03, -.05, .072, .054, .09), rod(x, y, z, 0, .03, .01, 0, -.03, .0, .055, .058), .04); d = smin(d, min(egg(x, y, z, .0, -.048, -.125, .026, .028, .03), egg(x, y, z, .044, -.048, -.112, .026, .028, .03)), .012); return smax(d, -.08 - y, .01); }],
  hoof: () => [(x, y, z) => { x = abs(x); const d = rod(x, y, z, 0, .02, .01, 0, -.06, -.03, .044, .07); return smax(smax(d, -.08 - y, .008), -egg(x, y, z, 0, -.07, -.1, .012, .05, .05), .01); }],
  bot: () => [(x, y, z) => brick(x, y, z, 0, -.03, -.04, .075, .042, .125, .03), (x, y, z) => brick(x, y, z, 0, -.068, -.04, .084, .012, .135, .01)] };
const memo = (k, fn) => kept[k] ||= fn();

// ---------------------------------------------------------------- one costume: two skinned meshes (legs apart, because you see your own), a skirt that is draped by hand, and the money
const HY = .24, bodyCache = [];
const HAS = { hat: /crook|gran|banana|duck|toast|chef|cactus|pirate|robot|clown|ghost|cone|frog|gold/, specs: /gran|gold/, tache: /chef|pirate|gold/, neck: /duck|chef/ };
const stripped = (i, fit) => { const k = SKINS[i]?.k; return !k ? {} : { hat: (fit & 15) > 0 && HAS.hat.test(k), specs: (fit >> 4 & 15) > 0 && HAS.specs.test(k), tache: (fit >> 14 & 15) > 0 && HAS.tache.test(k), neck: (fit >> 18 & 15) > 0 && HAS.neck.test(k) }; }, sig = o => (o.hat ? 'h' : '') + (o.specs ? 's' : '') + (o.tache ? 't' : '') + (o.neck ? 'n' : '');
function bodyParts(i, fit = 0) { const o = stripped(i, fit), key = i + sig(o); if (bodyCache[key]) return bodyCache[key]; const old = off; off = o; try { return bodyCache[key] = sculptBody(i); } finally { off = old; } }
// the outside of a thief, for things that have to sit on it: G head, C trunk with shoulders, both in the space of their bone
export const shape = (i, fit) => { const old = off; off = stripped(i, fit); try { const { w, D } = bodyParts(i, fit), F = w.faceF, C = w.bodyF || trunk({ sx: D.shx - .02, sy: D.shy + .005, ...w.body }), L = w.head ? w.head(F).map(l => l.f) : [F], sa = sin(REST), ca = cos(REST), q = off, using = f => (x, y, z) => { const o = off; off = q; const d = f(x, y, z); off = o; return d; }; return { w, D, F: using(F), G: using((x, y, z) => min(...L.map(f => f(x, y, z)))), C: using(C) }; } finally { off = old; } };
function sculptBody(i) {
  const kind = (SKINS[i] || LANDLORD).k, w = kind === 'landlord' ? W.landlord(LOOKS[+String(i).slice(8)] || LOOKS[1]) : W[kind], old = det; det = w.det || .72;
  const D = { L: .85, ua: .215, fa: .2, shx: .19, shy: .33, hpx: .1, neck: .45, head: 1, fist: 1.32, reach: .22, ...w.d }, p = { chest: [], hips: [], head: [], skirt: [], flop: [], smile: [], open: [], tail: null }, big = w.own ? 1.3 : 1;
  const C = w.bodyF || trunk({ sx: D.shx - .02, sy: D.shy + .005, ...w.body }), F = w.faceF = w.shell ? (x, y, z) => C(x, y + D.neck, z) : w.headF || noggin(w.face); w.make(p, F, C);
  const bones = skeleton(w, D), root = new THREE.Group(); root.add(bones[0]); root.updateMatrixWorld(true); const up = new Build(bones, w.fin), low = new Build(bones, w.fin);
  // arms and trunk
  const sa = sin(REST), ca = cos(REST), len = D.ua + D.fa - .01, ar = w.ar, along = (x, y) => (x - D.shx) * sa - (y - D.shy) * ca, fold = w.fin || w.fur || w.spike ? 0 : w.puff ? .009 : .0045 * big;
  const arm = (x, y, z) => { x = abs(x); const t = along(x, y), q = clamp(t, 0, len), d = hypot(x - D.shx - q * sa, y - D.shy + q * ca, z), e = (t - D.ua) / .07; return d - lerp3(ar, D.ua, len, q) - (fold && soft ? fold * sin(t * (w.puff ? 62 : 118) + z * 22) * (w.puff ? 1 : exp(-e * e) + .5 * exp(-(((t - len) / .05) ** 2))) : 0); };
  const paint = (l, g) => (l || []).map(([f, ...q]) => [g ? (x, y, z) => f(x, y, z, along(abs(x), y)) : f, ...q]), layers = [{ f: C, c: w.top[0], r: w.top[1], p: paint(w.top[2]) }, { f: arm, c: w.sl[0], r: w.sl[1], p: paint(w.sl[2], 1), k: w.own ? .1 : .05 }, ...(w.over || []).map(o => ({ ...o, f: (x, y, z) => o.f(x, y, z, C) }))];
  const soft = w.sl[1] > .7, softL = w.legs[1] > .7, X = D.shx + len * sa + ar[2] + .03, top = w.shell ? 1.2 : max(D.neck + .12, D.shy + ar[0] + .06), wide = w.own ? .5 : w.wide || .4;
  // shoulders and elbows: which bone moves a point t metres down the arm
  const chain = (o, a, t, r, one) => { const u = clamp(.5 + t / (2 * r)), s = u * u * (3 - 2 * u); o.push(a, one * (1 - abs(2 * s - 1)), a + 1, one * max(0, 2 * s - 1)); return one * max(0, 1 - 2 * s); };
  const top4 = o => { const l = []; for (let j = 0; j < o.length; j += 2) if (o[j + 1] > .004) l.push([o[j], o[j + 1]]); l.sort((a, b) => b[1] - a[1]); l.length = min(l.length, 4); const s = l.reduce((a, q) => a + q[1], 0); return l.flatMap(q => [q[0], q[1] / s]); };
  const upW = (x, y, z) => { const o = [], s = x < 0 ? 1 : 0, a = BN.arm + s * 6, X2 = abs(x), t = along(X2, y), own = ss(-.03, .035, C(X2, y, z) - arm(X2, y, z) + .012), one = 1; let r = ar[0] * .95, u = clamp(.5 + (t - .01) / (2 * r)) * own, q = u * u * (3 - 2 * u), rest = max(0, 1 - 2 * q), m = 1 - abs(2 * q - 1), c = max(0, 2 * q - 1); o.push(a, m); const e = clamp(.5 + (t - D.ua) / (2.2 * ar[1])), f = e * e * (3 - 2 * e); o.push(a + 1, c * max(0, 1 - 2 * f), a + 2, c * (1 - abs(2 * f - 1)), a + 3, c * max(0, 2 * f - 1)); if (w.shell) { const h = ss(D.neck - .1, D.neck + .06, y); o.push(BN.chest, rest * (1 - h), BN.head, rest * h); } else { const h = ss(-.12, .1, y); o.push(BN.chest, rest * h, BN.body, rest * (1 - h)); } // an all-in-one costume swells with its face on big head night
    return top4(o); };
  up.skin(sculpt(layers, [-X, w.shell ? -.2 : -.32, -wide], [X, top, wide], .027 * big), BN.chest, upW, { dark: w.shell ? (x, y) => mix(.78, 1, ease((y + .1) / .3)) : (x, y, z) => mix(.8, 1, ease((y + .14) / .2)) * mix(1, .7, ease((y - D.neck + .1) / .08) * (hypot(x, z) < .2 * big ? 1 : .2)) });
  // hips and legs
  const L = D.L, th = TH * L, sh = SH * L, lr = w.lr, hipR = w.hip || [lr[0] + D.hpx - .012, .115, lr[0] * 1.32], stop = th + sh - lr[2] * .6, leg = (x, y, z) => { const s = w.peg && x < 0; x = abs(x); const t = -.02 - y, q = clamp(t, 0, s ? th + .05 : stop), e = (t - th) / .06; return hypot(x - D.hpx, t - q, z) - lerp3(lr, th, th + sh, q) - (fold && softL ? fold * sin(t * (w.puff ? 62 : 112) + z * 24) * (w.puff ? 1 : exp(-e * e) + .8 * exp(-(((t - stop) / .05) ** 2))) : 0); };
  const pel = (x, y, z) => egg(x, y, z, 0, .015, 0, ...hipR), legs = { f: (x, y, z) => max(smin(pel(x, y, z), leg(x, y, z), .07), min(.0165 * big - abs(x), -.02 - min(.1, lr[0]) - y)), // wide trouser legs stay two legs; the gap must be wider than half a cell each side
    c: w.legs[0], r: w.legs[1], p: paint(w.legs[2]).map(([f, ...q]) => [(x, y, z) => f(x, y / L, z), ...q]) };
  const lowW = (x, y, z) => { const s = x < 0 ? 1 : 0, g = BN.leg + s * 5, t = -.02 - y, u = clamp(.5 + t / (1.9 * lr[0])) * max(ss(0, .06, abs(x)), ss(min(.1, lr[0]) - .02, min(.1, lr[0]) + .03, t)), q = u * u * (3 - 2 * u), e = clamp(.5 + (t - th) / (2.4 * lr[1])), f = e * e * (3 - 2 * e), c = max(0, 2 * q - 1); return top4([BN.body, max(0, 1 - 2 * q), g, 1 - abs(2 * q - 1), g + 1, c * max(0, 1 - 2 * f), g + 2, c * (1 - abs(2 * f - 1)), g + 3, c * max(0, 2 * f - 1)]); };
  low.skin(sculpt([legs], [-hipR[0] - .06, -th - sh - .06, -hipR[2] - .06], [max(hipR[0], D.hpx + lr[0]) + .04, .16, hipR[2] + .06], .0285 * big, !w.peg), BN.body, lowW, { dark: (x, y) => mix(1, .78, ease((y + .02) / .08)) });
  // head, face
  if (w.head) up.skin(sculpt(w.head(F), [-.42 * big, -.2, -.42 * big], [.42, w.own ? .46 : .62, .36], w.own ? .021 : .0235, !w.asym), BN.head, () => [BN.head, 1], { dark: (x, y, z) => mix(.78, 1, ease((y + .02) / .15)) });
  const e = w.eye, wh = { r: .2, e: e.glow3 ? 1.1 : e.glow2 ? .55 : 0, n: 16 }, iris = e.iris || INK, pr = e.pr || .56; for (let q = 0; q < 2; q++) { const s = q ? -1 : 1, b = BN.face + q * 5; if (e.patch && q) continue;
    up.kit(b, ball(1, e.white || WHITE, 0, 0, 0, wh)); up.kit(b + 1, iris === INK || e.flat || pr < .5 ? null : ball(pr * 1.06, iris, 0, 0, -.74, { sz: .52, r: .2, n: 14 }), ball(iris === INK || e.flat || pr < .5 ? pr : pr * .68, e.flat || pr < .5 || iris === INK ? iris : INK, 0, 0, iris === INK || e.flat || pr < .5 ? -.8 : -.86, { sz: .5, r: .12, n: 14, e: e.glow ? 1.4 : 0 }), iris === '#161a33' || e.glow3 ? null : ball(pr * .34, '#ffffff', .2, .28, -1.02, { sz: .5, e: .95, n: 8 }), ball(pr * .16, '#ffffff', -.2, -.2, -1.04, { sz: .5, e: .95, n: 6 }));
    if (!e.flat) { const c = e.lid || w.skin, arc = Array.from({ length: 6 }, (_, j) => [1.09 * cos(j / 5 * PI / 2), 1.09 * sin(j / 5 * PI / 2)]); up.kit(b + 2, lathe([[.98, -.05], [1.07, -.05], ...arc], c, 0, 0, 0, { n: 18, r: .55 })); up.kit(b + 3, lathe([...arc.map(([x, y]) => [x * .985, -y * .985]).reverse(), [.98, .04]], c, 0, 0, 0, { n: 18, r: .55 })); }
    const B0 = bones[b + 4].position, [c, bw, br, bt, glow] = w.brow || []; if (c) up.kit(b + 4, tube(on(F, Array.from({ length: 7 }, (_, j) => { const u = j / 3 - 1; return [B0.x + u * bw * s, B0.y + u * bw * bt - u * u * bw * .22]; }), br * .5), fat(br, .5), c, .85, 0, glow).translate(-B0.x, -B0.y, -B0.z)); }
  for (const [k, b] of [['smile', BN.smile], ['open', BN.open]]) { const m = bones[b].position; up.kit(b, p[k].flat(9).filter(Boolean).map(g => w.bot || w.web && kind === 'duck' ? g : g.translate(-m.x, -m.y, -m.z))); }
  // parts that ride on one bone
  up.kit(BN.chest, p.chest); (w.own ? up : low).kit(BN.body, p.hips); if (p.head.length) up.kit(BN.head, p.head); if (!off.hat) up.kit(BN.flop, p.flop); if (p.tail) up.kit(BN.tail, p.tail);
  if (w.cape) { const c = flute(rev([[.1, .02], [.19, -.03], [.25, -.22], [.31, -.48], [.35, -.7]].reverse(), w.cape, 0, 0, 0, { n: 40, seg: 14, r: .85 }), 8, y => max(0, -y) * .1); up.kit(BN.tail, each(c, (q, n, k) => { if (q.getZ(k) < -.02) q.setZ(k, -.02 + (q.getZ(k) + .02) * -.55); }), ringg(.345, .03, WHITE, 0, -.7, -.02, { rx: PI / 2, arc: PI, r: .95 })); }
  const glove = w.glove || w.skin, fist = memo('fist' + !!w.own, () => sculpt([{ f: fistF, c: 0 }], [-.07, -.2, -.115], [.05, .06, .075], w.own ? .01 : .013, false, [.006, .013, .022])), foot = w.bot ? 'bot' : w.web ? 'web' : w.paw ? 'paw' : w.hoof ? 'hoof' : w.slip ? 'slip' : w.boot ? 'boot' : 'shoe', k = w.big === true ? 1.45 : w.big || 1.18;
  const boots = memo(foot + k, () => sculpt(SHOES[foot](k).map((f, j) => ({ f, c: j })), [-.13 * k, -.13, -.22 * k], [.13 * k, .15, .12 * k], .0165 * mix(1, k, .5), foot !== 'web')), sole = ['#ffffff', '#fff3df', '#ff8fb4'].includes(w.shoe) ? '#ff7a2f' : w.own ? '#3a1218' : w.bot ? '#5b6672' : w.boot ? '#17120f' : '#f4f4f7', rough = w.fur ? .95 : .55;
  const recolour = (m, fn) => ({ ...m, face: m.face.map(q => fn(q)) }), handC = [0, glove, rough], hand = recolour(fist, () => handC), bareC = [0, w.bare || w.tip, .55], bare = (w.bare || w.tip) && { ...fist, face: fist.face.map((q, j) => { let y = 0, z = 0; for (let a = 0; a < 3; a++) { y += fist.P[fist.T[j * 3 + a] * 3 + 1] / 3; z += fist.P[fist.T[j * 3 + a] * 3 + 2] / 3; } return y < (z < -.058 ? -.083 : -.121) ? bareC : handC; }) }, shoeC = [0, w.shoe, w.slip ? .92 : w.hoof ? .5 : w.web ? .4 : .55], soleC = [0, sole, .7], shoes = recolour(boots, q => q[1] ? soleC : shoeC);
  for (const s of [1, -1]) { const q = s < 0 ? 1 : 0, a = BN.arm + q * 6, g = BN.leg + q * 5, K = D.fist, curl = (x, y, z) => { const f = thumbF(x, y, z) < .004 && z < -.05 ? 0 : ss(.07, .108, -y); return f < .01 ? [a + 4, 1] : [a + 4, 1 - f, a + 5, f]; };
    up.skin(bare || hand, a + 4, curl, { flip: s, k: K }); if (w.claw) up.kit(a + 5, FNG.map(([z, r, l]) => limb(.0085 * K, .001, .026 * K, w.claw, s * (-.018 + .008) * K, (-.1 - l + .088) * K, z * 1.22 * K, { rz: s * -.35, r: .3, n: 8 })));
    if (w.cuff || w.fcuff) up.kit(a + 3, cuff(w.cuff || w.fcuff, ar[2] * 1.1 + .004, .05 * big, w.fin ? {} : { r: .85 }).map(h => h.translate(0, -D.fa - .006, 0)), w.spikecuff && [0, 1, 2, 3, 4, 5].map(j => cyl(0, .012, .035, '#dfe3ea', sin(j * TAU / 6) * (ar[2] * 1.2 + .02), -D.fa + .022, cos(j * TAU / 6) * (ar[2] * 1.2 + .02), { rx: PI / 2 * cos(j * TAU / 6), rz: -PI / 2 * sin(j * TAU / 6), m: 1, r: .25, n: 6 })));
    if (w.spike) { up.kit(a + 1, [0, 1, 2, 3, 4].map(j => spine(j * 2.4, -D.ua * (.2 + j * .15), ar[1] * 1.02, .042))); up.kit(a + 3, [0, 1, 2, 3].map(j => spine(j * 2.4, -D.fa * (.2 + j * .18), ar[2] * .98, .04))); low.kit(g + 1, [0, 1, 2, 3, 4].map(j => spine(j * 2.4 + 1, -th * (.3 + j * .13), lr[1] * 1.05, .042))); low.kit(g + 3, [0, 1, 2].map(j => spine(j * 2.4, -sh * (.2 + j * .2), lr[2] * 1.05, .04))); }
    if (w.peg && s < 0) { low.kit(g + 3, cyl(.052, .032, sh - .0, '#a8713c', 0, -sh / 2 - .03, 0, { r: .7, n: 14 }), ringg(.056, .014, GOLD, 0, -.06, 0, { rx: PI / 2, m: 1, r: .3 }), ringg(.04, .01, '#7a4d24', 0, -sh + .02, 0, { rx: PI / 2, r: .7 }), ball(.04, '#5c3a1c', 0, -sh - .055, 0, { sy: .62 })); continue; }
    low.skin(shoes, g + 4, () => [g + 4, 1], { flip: s }); if (foot === 'shoe' || foot === 'boot') low.kit(g + 4, foot === 'boot' ? ringg(.074, .013, w.puff ? '#c9d2e0' : '#4a3020', 0, .108, .006, { rx: PI / 2, r: .7 }) : [0, 1, 2].map(j => tube([[-.024, .0 - j * .013, -.052 - j * .023 * k], [0, .007 - j * .013, -.058 - j * .023 * k], [.024, .0 - j * .013, -.052 - j * .023 * k]], .0062, sole === '#f4f4f7' ? '#ffffff' : sole, .8)));
    if (w.slip) low.kit(g + 4, [0, 1, 2, 3, 4].map(j => ball(.022 * k, w.own ? '#e8b64a' : '#fff0f3', sin(j * 2.4) * .02 * k, -.0 + (k - 1) * .02, -.075 * k + cos(j * 2.4) * .02 * k, { r: .95, n: 8 }))); }
  const merged = v => prune(merge(v.flat(9).filter(Boolean))), out = { w, D, inv: bones.map(b => b.matrixWorld.clone().invert()), up: up.done(), low: low.done(), skirt: p.skirt.length ? shade(merged(p.skirt), (x, y) => mix(1, .85, ease((y + .05) / .12))) : null, extra: p.extra && merged(p.extra), note: w.note && merged(w.note()) };
  det = old; return out;
}

// ---------------------------------------------------------------- shared motion
const strideLen = v => .7 + .38 * v; // metres per full cycle; both classes use it, so arms and legs of one player stay in step
const B = { y: 0, p: 1, r: 2, w: 3, cp: 4, cw: 5, cr: 6, hp: 7, hw: 8, hr: 9, arm: 10, leg: 18, n: 26 };
const setArm = (o, s, fwd, out, tw, el) => { const k = B.arm + (s > 0 ? 0 : 4); o[k] = fwd; o[k + 1] = out; o[k + 2] = tw; o[k + 3] = el; };
const setLeg = (o, s, fwd, out, knee, foot) => { const k = B.leg + (s > 0 ? 0 : 4); o[k] = fwd; o[k + 1] = out; o[k + 2] = knee; o[k + 3] = foot; };
// keyframed foot path, (time, back distance, lift, foot pitch) for the swing half of a run
const SWING = [[0, 1, .1, -.75], [.28, 1.35, .5, -1.25], [.55, .1, .56, -.5], [.8, -1.35, .4, .1], [1, -1, 0, .18]];
function swing(q, k) { let i = 0; while (i < 3 && q > SWING[i + 1][0]) i++; const a = SWING[max(0, i - 1)], b = SWING[i], c = SWING[i + 1], d = SWING[min(4, i + 2)], t = (q - b[0]) / (c[0] - b[0]);
  return .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); }
function stepLeg(o, s, ph, v, move, run, hipY, pitch, out) {
  const len = o.len || strideLen(v), travel = min(.68, len * .58), duty = travel / len, a = travel / 2, p = ((ph % 1) + 1) % 1;
  let z, y, foot;
  if (p < duty) { const q = p / duty; z = mix(-a, a, q); foot = mix(mix(.18, 0, ease(q / .3)), -.75, ease((q - .5) / .5)) * mix(.45, 1, run); y = .145 * sin(max(0, -foot)); }
  else { const q = (p - duty) / (1 - duty); z = swing(q, 1) * a; y = swing(q, 2) * mix(.45, 1, run); foot = swing(q, 3) * mix(.45, 1, run); }
  z *= move; y *= move; foot *= move;
  const dy = hipY - .08 - y, d = clamp(hypot(z, dy), .2, TH + SH - .004), half = acos(d / (TH + SH)), th = atan2(-z, dy) + half; // two-bone reach, equal bones
  setLeg(o, s, th - pitch, out, -2 * half, foot - (th - 2 * half));
}

// what the face does in each pose: upper lid, lower lid (added to the costume's own), brows up, brows angry, mouth open
const FACE = { ground: [0, 0, 0, 0, 0], run: [-.12, .1, -.004, .14, 0], air: [.3, -.1, .014, -.18, .35], fall: [.55, -.2, .024, -.45, 1], slide: [.1, .25, .008, -.1, .7], wallrun: [0, .15, 0, .2, .2], climb: [-.05, .3, -.004, .25, 0], mantle: [-.2, .4, -.008, .35, .3], hang: [.2, 0, .012, -.25, .6], dash: [-.1, .35, -.012, .6, .45], stun: [.35, -.1, .02, -.6, .9], para: [.2, .1, .014, -.25, .5], cheer: [-.05, .62, .014, -.2, 1] };
const GRIP = { ground: .35, air: .05, slide: .1, wallrun: .1, climb: .55, mantle: .1, hang: .95, dash: .15, stun: .1, para: .95, cheer: .9 };
const styled = {}, inStyle = (i, s, fit) => { const g = bodyParts(i, fit); return s ? styled[i + sig(stripped(i, fit)) + ',' + s] ||= { ...g, up: recolour(g.up, s, SKINS[i].k), low: recolour(g.low, s, SKINS[i].k), skirt: recolour(g.skirt, s, SKINS[i].k) } : g; };
export class Character {
  constructor(skinIndex = 0, fit = 0) {
    const g = this.parts = inStyle(skinIndex, styleOf(fit), fit), { w, D } = g, b = this.bone = skeleton(w, D), sk = new THREE.Skeleton(b, g.inv), add = m => { m.castShadow = m.receiveShadow = true; return m; };
    this.root = new THREE.Group(); this.body = b[0]; this.root.add(this.body); this.chest = b[1]; this.head = b[2]; this.tail = b[3]; this.flop = b[4];
    const skin = geo => { const m = add(new THREE.SkinnedMesh(geo, kitMaterial)); m.bind(sk, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, w.own ? 1.4 : .95, 0), w.own ? 3 : 1.9); this.root.add(m); return m; }, up = skin(g.up), low = skin(g.low); this.mesh = up;
    this.back = new THREE.Group(); this.back.position.set(0, w.backY || .2, w.back || .2); this.chest.add(this.back);
    this.arm = [0, 1].map(i => { const k = BN.arm + i * 6; return [b[k + 1], b[k + 3], b[k + 4], b[k + 5]]; }); this.leg = [0, 1].map(i => { const k = BN.leg + i * 5; return [b[k + 1], b[k + 3], b[k + 4]]; }); this.leg[0].push(low); // whoever hides your own body keeps what is listed here
    if (g.skirt) { const s = g.skirt, c = new THREE.BufferGeometry(); for (const k in s.attributes) c.setAttribute(k, k === 'position' || k === 'normal' ? s.attributes[k].clone() : s.attributes[k]); c.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); this.skirt = add(new THREE.Mesh(c, kitMaterial)); this.body.add(this.skirt); }
    this.face = [0, 1].map(i => { const k = BN.face + i * 5; return { fr: b[k], pu: b[k + 1], up: b[k + 2], lo: b[k + 3], br: b[k + 4], y: b[k].scale.y, by: b[k + 4].position.y }; }); this.fc = new Float32Array(5); this.grip = .35; this.fx = this.fv = 0; this.look = [0, 0, 0, 0]; b[BN.open].scale.setScalar(.001);
    this.cur = new Float32Array(B.n); this.from = new Float32Array(B.n); this.to = new Float32Array(B.n);
    this.was = ''; this.time = this.phase = this.cyc = this.dip = this.dipV = this.lag = 0; this.mixT = 1; this.poseT = 0; this.vy = 0; this.seed = (+skinIndex || 0) * 1.7 + 1; if (fit) wear(this, SKINS[skinIndex].k, fit, () => shape(skinIndex, fit));
  }
  stride(v) { return strideLen(v) * this.parts.D.L; } // short legs, quick steps
  update(dt, s) {
    dt = min(dt, .1); const v = s.speed || 0, vy = s.vy || 0, pose = s.pose || 'ground', side = s.side || 1; this.time += dt; this.poseT += dt; const jolt = clamp(vy - this.vy, -9, 9);
    // lean into turns, forward when setting off, back when braking
    const yw = this.root.rotation.y, ry = dt > 0 ? clamp(atan2(sin(yw - (this.yw ?? yw)), cos(yw - (this.yw ?? yw))) / dt, -5, 5) : 0, ac = dt > 0 ? clamp((v - (this.v0 ?? v)) / dt, -30, 30) : 0, lk = s.own ? 0 : 1, on = pose === 'ground' ? 1 : .3; this.yw = yw; this.v0 = v;
    this.bank = mix(this.bank || 0, clamp(ry * v * .011, -.38, .38) * lk * on, min(1, dt * 9)); this.surge = mix(this.surge || 0, clamp(ac * .016, -.32, .24) * lk * on, min(1, dt * 9));
    if (pose === 'air' && this.was === 'air' && jolt > 4 && vy > 4.5 && !s.own) this.flip = .001; else if (pose !== 'air') this.flip = 0; if (this.flip && (this.flip += dt / .52) >= 1) this.flip = 0;
    if (pose !== this.was || pose === 'wallrun' && side !== this.wall) { if (this.was) { this.from.set(this.cur); this.mixT = 0; } this.wall = side; if (pose === 'ground' && this.was === 'air') this.dipV -= clamp(-this.vy * .22, .3, 2.6); this.was = pose; this.poseT = 0; }
    this.vy = vy; this.phase = (this.phase + dt * v / this.stride(v)) % 1; this.cyc = (this.cyc + dt * (.35 + abs(vy) * .5)) % 1;
    this.dipV += (-this.dip * 190 - this.dipV * 17) * dt; this.dip = clamp(this.dip + this.dipV * dt, -.26, .08);
    const o = this.to.fill(0), t = this.time + this.seed, T = this.poseT; this[pose] ? this[pose](o, v, vy, side, t, T) : this.ground(o, v, vy, side, t, T);
    if (this.flip) { const k = sin(this.flip * PI) ** .5; for (const q of [1, -1]) { const l = B.leg + (q > 0 ? 0 : 4), a = B.arm + (q > 0 ? 0 : 4); o[l] = mix(o[l], 2.05, k); o[l + 2] = mix(o[l + 2], -2.2, k); o[a] = mix(o[a], 1.05, k); o[a + 1] = mix(o[a + 1], .1, k); o[a + 3] = mix(o[a + 3], 1.5, k); } o[B.cp] -= .35 * k; o[B.hp] -= .3 * k; } // a second jump in the air is a somersault
    this.mixT = min(1, this.mixT + dt / (pose === 'stun' || pose === 'dash' ? .09 : .17)); const k = ease(this.mixT), c = this.cur;
    for (let i = 0; i < B.n; i++) c[i] = mix(this.from[i], o[i], k); if (this.mixT === 1) c.set(o);
    const b = this.body, { D, w } = this.parts, rigid = w.shell ? 0 : 1, y = (c[B.y] - .08) * D.L + .08, sq = clamp(this.dip * .55 + (pose === 'air' ? clamp(vy * .008, -.05, .06) : 0), -.12, .07);
    const rl = c[B.r] + this.bank; b.position.set(-sin(rl) * -y * .8, y, -sin(this.surge) * y * .8); b.rotation.set(c[B.p] - this.surge - (this.flip ? TAU * ease(this.flip) : 0), c[B.w], rl, 'YZX');
    if (this.flip) { const a = TAU * ease(this.flip); b.position.y += .3 * (1 - cos(a)); b.position.z += .3 * sin(a); } // turn about the belly, not the hips
    if (this.flat > 0) { this.flat = max(0, this.flat - dt / .55); const f = this.flat, q = exp(-(1 - f) * 4) * cos((1 - f) * 15) * .6 * min(1, f * 5); this.root.scale.y *= 1 - q; this.root.scale.x *= 1 + q * .5; this.root.scale.z *= 1 + q * .5; } // squashed by a pair of shoes
    this.chest.rotation.set(c[B.cp] - (w.hunch || 0), c[B.cw], c[B.cr], 'YXZ'); this.chest.scale.set(1 - sq * .5, 1 + sq, 1 - sq * .5); this.head.rotation.set((c[B.hp] + (w.hunch || 0)) * rigid, c[B.hw] * rigid, c[B.hr] * rigid, 'YXZ');
    const gr = pose === 'ground' ? mix(.35, .95, ease((v - 2) / 4)) : this.clutch ?? GRIP[pose] ?? .3; this.grip += (gr - this.grip) * min(1, dt * 14);
    for (let i = 0; i < 2; i++) { const q = i ? -1 : 1, a = B.arm + i * 4, l = B.leg + i * 4, [ua, fa, hd, fi] = this.arm[i], [th, sh, ft] = this.leg[i];
      ua.rotation.set(c[a], q * c[a + 2], q * c[a + 1]); const up = ease((c[a] - 1.7) / 1.1), st = 1 + up * D.reach; ua.position.y = D.shy + up * D.reach * .22; ua.scale.y = st; hd.scale.y = 1 / st; // short arms stretch to clear a big head
      fa.rotation.x = c[a + 3]; hd.rotation.set(-c[a + 3] * .12, q * mix(.35, 1.5, ease((c[a] - 1.2) / 1.1)), 0); fi.rotation.z = -q * (.12 + this.grip * 1.5);
      th.rotation.set(c[l], 0, q * c[l + 1]); sh.rotation.x = c[l + 2]; ft.rotation.x = clamp(c[l + 3], -1.1, 1.3); }
    if ((pose === 'stun' || pose === 'slide') && !s.own) { // lying down: nothing goes through the floor
      b.updateMatrix(); b.updateWorldMatrix(true, true); const y0 = this.root.matrixWorld.elements[13], k = b.parent.matrixWorld.elements[5] || 1, low = (o, r) => (o.matrixWorld.elements[13] - y0) / k - r; let m = min(low(b, w.own ? .33 : .17), low(this.chest, w.own ? .3 : .17), low(this.head, -.02)); for (let i = 0; i < 2; i++) m = min(m, low(this.arm[i][1], w.own ? .15 : .06), low(this.arm[i][3], .05 * D.fist), low(this.leg[i][1], w.own ? .12 : .08), low(this.leg[i][2], w.own ? .1 : .09)); if (m < 0) b.position.y -= m; }
    if (this.skirt && (this.dr = (this.dr ?? 1) + dt) > .009) { this.dr = 0; this.drape(c); } // at 240 fps every other frame or so is plenty
    if (w.cape || w.tail !== 0) { const cape = w.cape, want = cape ? clamp(.06 + v * .085 + max(0, -vy) * .07, 0, 1.5) : clamp(v * .035 + vy * -.05, -.6, .9); this.lag += (want - this.lag) * min(1, dt * 8);
      this.tail.rotation.set(cape ? -this.lag * 1 + sin(t * 9) * .03 * min(1, v) - c[B.p] * .6 : -this.lag * .4 + sin(this.phase * TAU * 2) * .12 * min(1, v / 4), sin(v > 1 ? this.phase * TAU : t * 2.2) * (cape ? .06 : .32), 0); }
    // pompoms, buns and aerials swing on a spring
    this.fv += (-this.fx * 170 - this.fv * 8 + sin(this.phase * TAU * 2) * min(v, 9) * 3.2 + (pose === 'stun' || pose === 'cheer' ? sin(t * 13) * 26 : 0)) * min(dt, .03) + jolt * .35; this.fx = clamp(this.fx + this.fv * min(dt, .03), -.6, .6); this.flop.rotation.set(this.fx, 0, this.fx * .45 * sin(this.seed + t * .7));
    this.express(dt, t, pose, v, vy);
  }
  express(dt, t, pose, v, vy) {
    const e = this.parts.w.eye, want = FACE[pose === 'ground' && v > 4.5 ? 'run' : pose === 'air' && vy < -9 ? 'fall' : pose] || FACE.ground, f = this.fc, k = min(1, dt * 13); for (let i = 0; i < 5; i++) f[i] += (want[i] - f[i]) * k;
    const bl = (t * .29) % 1, shut = bl < .035 && pose !== 'stun' ? 1 - abs(bl / .0175 - 1) : 0, L = this.look; if ((L[2] -= dt) < 0) { L[2] = .5 + (t * 7.3 % 1) * 1.6; const n = t * 91.7 % 1; L[0] = n < .4 ? 0 : (t * 53.1 % 1 - .5) * .75; L[1] = n < .4 ? 0 : (t * 31.7 % 1 - .5) * .4; } // glancing about
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, q = this.face[i], dizzy = pose === 'stun'; q.pu.rotation.y += ((dizzy ? cos(t * 9 * s) * .3 : L[0]) - q.pu.rotation.y) * min(1, dt * 22); q.pu.rotation.x += ((dizzy ? sin(t * 9 * s) * .3 : L[1]) - q.pu.rotation.x) * min(1, dt * 22);
      const open = (e.up ?? .5) + f[0]; q.up.rotation.set(mix(open, -.42, shut), 0, s * ((e.tilt || 0) + f[3] * .55) * (1 - shut)); q.lo.rotation.set(mix(min((e.low ?? -.95) + f[1], open - .35), -.36, shut), 0, 0); q.fr.scale.y = q.y * (e.flat ? 1 + f[0] * .3 - shut * .9 : 1 + max(0, f[0]) * .16); q.br.position.y = q.by + f[2]; q.br.rotation.z = s * f[3] * .8; }
    const m = f[4] > .5 || f[4] > .25 && this.gob; this.gob = m; const o = clamp((f[4] - .25) * 1.6), ch = pose === 'cheer' || pose === 'stun' ? .86 + .14 * sin(t * 15) : 1; this.bone[BN.open].scale.set(m ? .75 + o * .25 : .001, m ? (.4 + o * .6) * ch : .001, m ? 1 : .001); this.bone[BN.smile].scale.setScalar(m ? .001 : 1);
  }
  // cloth over the legs: each point follows the thigh in front of it or behind it, and slims towards the leg as that lifts
  drape(c) {
    const P = this.parts.skirt.attributes.position.array, N = this.parts.skirt.attributes.normal.array, G = this.skirt.geometry, p = G.attributes.position.array, n = G.attributes.normal.array, L = B.leg, shell = this.parts.w.shell;
    const Rf = max(0, c[L]), Lf = max(0, c[L + 4]), kick = (a, k) => min(0, a) - clamp((-a - k - .8) * .3, 0, .45) * clamp(1 - a * 2), Rb = kick(c[L], c[L + 2]), Lb = kick(c[L + 4], c[L + 6]);
    this.chest.updateMatrix(); const M = this.chest.matrix.elements, y0 = shell ? .08 : 0, top = shell ? .1 : .06, span = shell ? .26 : .13, lap = (this.parts.w.legR || .1) * 1.24 + .025; // lap: how far the cloth lies off the bone of a raised thigh
    for (let i = 0; i < p.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], w = ease((x + .06) / .12), f = ease((.2 - z) / .22), k = ease((top - y) / span), th = k * mix(mix(Lb, Rb, w), mix(Lf, Rf, w), f), s = sin(th), q = cos(th), along = (-.02 - y - y0) * (1 + .42 * max(0, s)), zz = mix(z, Math.sign(z) * max(abs(z) * .75, lap * min(1, abs(z) / .1)), abs(s));
      let Y = -.02 - along * q - zz * s, Z = -along * s + zz * q, X = x; const ny = N[i + 1], nz = N[i + 2];
      if (shell && k < 1) { X = mix(M[0] * x + M[4] * y + M[8] * z + M[12], X, k); Y = mix(M[1] * x + M[5] * y + M[9] * z + M[13], Y, k); Z = mix(M[2] * x + M[6] * y + M[10] * z + M[14], Z, k); }
      p[i] = X; p[i + 1] = Y; p[i + 2] = Z; n[i] = N[i]; n[i + 1] = ny * q - nz * s; n[i + 2] = ny * s + nz * q; }
    G.attributes.position.needsUpdate = G.attributes.normal.needsUpdate = true;
  }
  ground(o, v, vy, side, t) {
    const m = ease(v / 1.4), r = ease((v - 2) / 5.5), ph = this.phase * TAU, idle = 1 - m, br = sin(t * 2.1);
    // hips sink through each stance and float between; they turn with the leading leg while the chest answers
    const bob = cos(ph * 2 - 1.1), sw = cos(ph + 1.25), pitch = -.13 * r - .03 * m, y = mix(.773 + br * .004, .715, m) - .035 * r - bob * mix(.018, .045, r) * m * (this.parts.w.own ? 1.5 : 1.15) + this.dip;
    o[B.y] = y; o[B.p] = pitch; o[B.w] = sw * .16 * m; o[B.r] = sin(ph + .3) * .06 * m + idle * sin(t * .9) * .045;
    o[B.cp] = -.3 * r - .05 * m + br * .018 * idle + this.dip * 1.2; o[B.cw] = -sw * mix(.2, .5, r) * m + idle * sin(t * .55) * .06; o[B.cr] = -sin(ph + .3) * .11 * m - idle * sin(t * .9) * .06;
    o[B.hp] = .33 * r + bob * .035 * r + idle * sin(t * .8) * .04 - this.dip; o[B.hw] = sw * .34 * r * m + idle * sin(t * .55 + 1) * .28; o[B.hr] = sin(ph) * .03 * m;
    for (const q of [1, -1]) { stepLeg(o, q, this.phase + (q > 0 ? 0 : .5), max(v, .6), m, r, y - .02, pitch, mix(.07, -.03, r));
      const a = -sw * q; setArm(o, q, m * (a * mix(.45, 1.12, r) + mix(.05, -.02, r)) + idle * (.04 + br * .02) + r * .3, mix(.15, .13, m) + (this.parts.w.shell ? .08 : 0) + idle * br * .025, r * -.3 * max(0, a), mix(.28, .5, m) + r * (1.25 + a * .32) + idle * br * .03 - this.dip); }
    if (idle < .9) this.still = null; else if (!this.parts.w.own) this.fidget(o, t - (this.still ??= t) + this.seed % 2);
  }
  fidget(o, t) { // nobody waits quietly: every few seconds a scratch, a lookout or a stretch
    const n = t * .19 - .5, i = Math.floor(n + 3) % 3, f = n - Math.floor(n), k = ease(f / .1) * (1 - ease((f - .42) / .12)); if (k <= 0 || n < 0) return; const arm = (q, F, O, E) => { const a = B.arm + (q > 0 ? 0 : 4); o[a] = mix(o[a], F, k); o[a + 1] = mix(o[a + 1], O, k); o[a + 3] = mix(o[a + 3], E, k); };
    if (i === 0) { const w = sin(t * 17) * .09; arm(1, 2.35 + w, .5, 1.75 - w); o[B.hr] += .22 * k; o[B.hp] -= .1 * k; o[B.cr] -= .08 * k; }
    else if (i === 1) { const s = sin((f - .05) * 15); arm(-1, 1.75, .25, 1.9); o[B.cw] = mix(o[B.cw], s * .45, k); o[B.hw] = mix(o[B.hw], s * .5, k); o[B.cp] -= .12 * k; }
    else { const u = sin(clamp(f / .42) * PI); arm(1, 2.9 * u, .5, .2); arm(-1, 2.9 * u, .5, .2); o[B.cp] += .22 * u; o[B.hp] += .2 * u; o[B.cr] += sin(f * 14) * .12 * u; }
  }
  air(o, v, vy, side, t, T) {
    const up = ease(.5 + vy / 9), fall = ease((-vy - 7) / 11), lead = this.phase < .5 ? 1 : -1, w = t * 9;
    o[B.y] = .8; o[B.p] = -.12 * min(1, v / 8) + fall * .1; o[B.cp] = -.18 * up + .05; o[B.hp] = -.12 + up * .3; o[B.cw] = -lead * .22 * up; o[B.r] = fall * sin(w * .6) * .08;
    for (const q of [1, -1]) { const f = q === lead ? 1 : 0, wm = q * w;
      setLeg(o, q, mix(mix(.75, .3, f) + fall * sin(wm) * .55, mix(-.45, 1.65, f), up), .12 + fall * .15, mix(-.85 + fall * sin(wm + 1) * .4, mix(-1.05, -1.75, f), up), -.35);
      setArm(o, q, mix(1.5 + sin(wm * .8) * .35 + fall * 1.1, mix(1.9, -.3, f), up), mix(1.05, .5, up) + cos(w * .8) * .12, 0, mix(.45, .95, up)); }
  }
  slide(o, v, vy, side, t) {
    const j = sin(t * 34) * .012; o[B.y] = .235 + j; o[B.p] = .72; o[B.w] = -.2; o[B.cp] = -.28; o[B.cw] = .3; o[B.hp] = -.38; o[B.hw] = -.1;
    setLeg(o, 1, .84, .08, -.08, .1); setLeg(o, -1, 1.28, .3, -1.95, -.2); setArm(o, -1, -1.15, .5, 0, .25); setArm(o, 1, 1.5 + j * 3, .55, 0, .55);
  }
  wallrun(o, v, vy, side, t) {
    this.ground(o, max(v, 5), vy, side, t); const sw = cos(this.phase * TAU + 1.25); o[B.r] = side * .42; o[B.cr] = side * -.12; o[B.hr] = -side * .24; o[B.cp] = -.16; o[B.cw] = o[B.cw] * .5;
    setArm(o, side, .55 + sw * .12, 1.35, .25, .35); setArm(o, -side, .2 + sw * side * .75, .75, 0, 1.0);
  }
  climb(o) {
    const c = this.cyc * TAU;
    o[B.y] = .74 + abs(sin(c)) * .03; o[B.p] = -.08; o[B.cr] = sin(c) * .16; o[B.cw] = cos(c) * .16; o[B.hp] = .42; o[B.hw] = -sin(c) * .2;
    for (const q of [1, -1]) { const u = .5 + .5 * sin(c) * q; setArm(o, q, mix(1.35, 2.95, u), .16, 0, mix(1.55, .12, u)); setLeg(o, q, mix(1.75, .35, u), .3, mix(-1.95, -.6, u), mix(.3, -.4, u)); }
  }
  mantle(o, v, vy, side, t, T) {
    const a = ease(T / .16), b = ease((T - .12) / .3); o[B.y] = .74 + b * .04; o[B.p] = -.18 - .35 * b; o[B.cp] = -.25 * a; o[B.hp] = .3 - .1 * b;
    for (const q of [1, -1]) setArm(o, q, mix(2.5, .62, b), mix(.12, .24, b), 0, mix(.45, 1.3, a * (1 - b)) * (1 - .85 * b));
    setLeg(o, 1, mix(.4, 2.05, b), .4 * b, mix(-.7, -1.9, b), .2); setLeg(o, -1, mix(.1, -.25, b), .05, mix(-.5, -.35, b), -.6);
  }
  hang(o, v, vy, side, t) {
    const w = sin(t * 2.6), tr = clamp(v * .05, 0, .55); o[B.y] = .8; o[B.p] = -.12 - tr * .7 + w * .07; o[B.r] = sin(t * 1.7) * .06; o[B.cp] = .05; o[B.hp] = .3; o[B.cr] = .1;
    setArm(o, 1, 2.98 + tr * .5, .02, 0, .1); setArm(o, -1, 2.75 + tr * .5, .12, 0, .42);
    for (const q of [1, -1]) setLeg(o, q, -.05 - tr * .4 + w * .16 + q * .22, .06, -.55 - q * .3, -.6);
  }
  dash(o, v, vy, side, t, T) {
    const k = ease(T / .1), w = sin(t * 26) * .05; o[B.y] = .7; o[B.p] = -.42 * k; o[B.w] = .15; o[B.cp] = -.38 * k; o[B.cw] = .62 * k; o[B.hp] = .6 * k; o[B.hw] = -.6 * k;
    setArm(o, 1, .95 + w, .35, -.5, 1.95); setArm(o, -1, -1.05 + w, .3, 0, 1.0); setLeg(o, 1, 1.55 + w, .05, -1.35, -.1); setLeg(o, -1, -.55 - w, .05, -.35, -.75);
  }
  stun(o, v, vy, side, t, T) {
    const f = ease(T / .28), w = t * 11, n = (a, b) => sin(w * a + b) * .6 + sin(w * a * 1.7 + b * 3) * .4;
    o[B.y] = mix(.8, .3, f) + abs(sin(T * 8)) * .14 * exp(-T * 2.2); o[B.p] = 1.15 * f + n(.5, 1) * .12; o[B.r] = n(.45, 2) * .22; o[B.cp] = -.3 * f + n(.8, 3) * .18; o[B.cw] = n(.6, 4) * .4; o[B.hp] = n(.9, 5) * .35 - .2; o[B.hw] = n(.7, 6) * .5; o[B.hr] = n(1, 7) * .3;
    for (const q of [1, -1]) { setArm(o, q, 1.7 + n(1, q * 2) * 1.05, .75 + n(.8, q + 4) * .45, 0, .6 + n(1.3, q * 5) * .5); setLeg(o, q, .75 + n(.9, q * 3) * .55, .28 + n(.6, q) * .16, -.85 + n(1.1, q * 4) * .6, -.3); }
  }
  para(o, v, vy, side, t) {
    const w = sin(t * 1.9); o[B.y] = .82; o[B.p] = -.05 + w * .06; o[B.r] = sin(t * 1.3) * .08; o[B.hp] = -.12; o[B.hw] = sin(t * .7) * .3;
    for (const q of [1, -1]) { setArm(o, q, 2.75, .32, 0, .42 + w * q * .08); setLeg(o, q, .42 + w * q * .24, .1, -.62 - w * q * .25, -.35); }
  }
  cheer(o, v, vy, side, t) {
    const j = abs(sin(t * 5.2)), g = max(0, j - .25) / .75; o[B.y] = .7 + g * .2; o[B.cr] = sin(t * 5.2) * .16; o[B.hr] = -sin(t * 5.2) * .16; o[B.hp] = .16; o[B.cw] = sin(t * 2.6) * .22;
    for (const q of [1, -1]) { setArm(o, q, 2.85 + sin(t * 10.4 + q) * .2, .42, 0, .3 + (1 - g) * .8); if (g > 0) setLeg(o, q, .15 + g * (q * sin(t * 5.2) > 0 ? .85 : .1), .12 + g * .16, -.35 - g * .95, -.3); else { const h = acos(clamp((o[B.y] - .1) / .69)); setLeg(o, q, h, .12, -2 * h, h); } }
  }
}

// ---------------------------------------------------------------- the Landlord: 2.7 m of unpaid rent
const BIG = 1.4, nq = new THREE.Quaternion(), nd = new THREE.Vector3(), YUP = new THREE.Vector3(0, 1, 0);
export class Landlord extends Character {
  constructor(lvl = 1) {
    super('landlord' + lvl); this.lvl = lvl; const rig = new THREE.Group(); rig.scale.setScalar(BIG); rig.add(this.body); this.root.add(rig);
    this.money = new THREE.Mesh(this.parts.extra, kitMaterial); this.money.position.set(.02, -this.parts.D.fa - .16, -.15); this.money.rotation.x = -1.9; this.money.visible = false; this.arm[1][1].add(this.money);
    this.note = new THREE.Mesh(this.parts.note, kitMaterial); this.note.position.set(-.105, -.15, 0); this.note.rotation.order = 'YXZ'; this.note.rotation.y = -PI / 2; this.arm[0][2].add(this.note); this.sw = this.sv = 0;
  }
  stride(v) { return super.stride(v) * 1.45; } // long, slow, heavy steps
  update(dt, s) { this.money.visible = s.pose === 'cheer'; this.clutch = s.pose === 'dash' ? this.snap || 0 : s.pose === 'cheer' ? .75 : s.pose === 'stun' ? .1 : undefined; super.update(dt, { ...s, speed: (s.speed || 0) / BIG, vy: (s.vy || 0) / BIG });
    // the notice stays in a shut fist, knuckles forward, and the paper swings from it by its own weight
    const [, , hd, fi] = this.arm[0], n = this.note; hd.rotation.y = 1.5; fi.rotation.z = -1.5; hd.updateWorldMatrix(true, false); hd.getWorldQuaternion(nq); nd.set(0, -1, 0).applyQuaternion(nq.invert()).applyAxisAngle(YUP, PI / 2);
    const want = clamp(atan2(-nd.z, -nd.y), -2.3, 2.3), h = min(dt, .03); if (abs(want - this.sw) > 2.5) this.sw = want; this.sv += ((want - this.sw) * 420 - this.sv * 30) * h; this.sw += this.sv * h; n.rotation.x = this.sw; }
  ground(o, v, vy, side, t) { // a hunched prowl: the whole weight falls on every step, shoulders roll over it, the head stays on you
    o.len = this.stride(max(v, .6)) / this.parts.D.L; super.ground(o, v, vy, side, t); const m = ease(v / 1.4), r = ease((v - 1.5) / 4), ph = this.phase * TAU, sw = cos(ph + 1.25), idle = 1 - m, br = sin(t * 1.6), thud = max(0, cos(ph * 2 - .6)) ** 6;
    o[B.y] += .008 * m + r * .02 - thud * .03 * m; o[B.r] = sin(ph + .3) * .13 * m; o[B.cp] = -.2 - .16 * r - thud * .07 * m + br * .025 * idle; o[B.cr] = -sin(ph + .3) * .19 * m; o[B.cw] = -sw * .36 * m; o[B.hp] = .16 + .18 * r + thud * .05 * m; o[B.hw] = sw * .3 * m + idle * sin(t * .7) * .4; o[B.hr] = sin(ph) * .08 * m + idle * sin(t * .43) * .12;
    for (const q of [1, -1]) { const a = -sw * q; setArm(o, q, m * a * mix(.6, .8, r) + .22, .3 + .1 * m + idle * br * .03, -.25, .42 + r * (.45 + a * .3) + idle * br * .05); }
  }
  dash(o, v, vy, side, t, T) { // both hands go up like a bear, come down together and shut on whoever is there; then again
    this.ground(o, max(v, 3.2), vy, side, t); const c = (T + .02) % .95, up = ease(c / .2) * (1 - ease((c - .36) / .13)), hit = ease((c - .36) / .13) * (1 - ease((c - .68) / .27)), sh = sin(t * 38) * .025 * up; this.snap = hit > .55 ? .95 : .12;
    o[B.cp] = -.2 + up * .34 - hit * .42; o[B.p] = -.05 - hit * .16; o[B.hp] = .1 - up * .12 + hit * .4; o[B.cw] *= .3; o[B.y] += up * .03 - hit * .035;
    for (const q of [1, -1]) setArm(o, q, mix(mix(1.0, 2.55, up), 1.42, hit) + sh * q, mix(mix(.4, .62, up), -.2, hit), 0, mix(mix(.7, .75, up), .3, hit));
  }
  air(o, v, vy, side, t, T) { super.air(o, v, vy, side, t, T); for (const q of [1, -1]) setArm(o, q, 2.1 + sin(t * 8 + q) * .15, .62, 0, .5); }
  stun(o, v, vy, side, t, T) { // sat down hard, head going round
    const f = ease(T / .3), w = t * 3.4, hop = abs(sin(T * 9)) * .16 * exp(-T * 3.5); o[B.y] = mix(.72, .3, f) + hop; o[B.p] = .14 * f; o[B.cp] = .1 + sin(w) * .1; o[B.cr] = cos(w) * .13; o[B.hp] = .05 + sin(w + .6) * .26; o[B.hr] = cos(w + .6) * .34; o[B.hw] = sin(w * .5) * .3;
    for (const q of [1, -1]) { setLeg(o, q, 1.38, .32, -.06 - max(0, sin(w * 1.7 + q)) * .16, .12); setArm(o, q, -.12 + sin(w + q) * .1, .52, 0, .22); } setArm(o, 1, 2.45 * f + sin(w * 2.6) * .28 * f, .45, 0, .35); // waves the notice like a white flag
  }
  cheer(o, v, vy, side, t) { // counts it again, shaking with laughter
    const h = abs(sin(t * 7.5)), n = (t * 2.6) % 1, flick = sin(min(1, n * 1.6) * PI); o[B.y] = .735 + h * .025; o[B.cp] = .06 + h * .08; o[B.hp] = .1 + h * .18 + sin(t * .9) * .08; o[B.hr] = sin(t * 2.1) * .12; o[B.cr] = sin(t * 1.9) * .06;
    for (const q of [1, -1]) { const a = acos(clamp((o[B.y] - .1) / .69)); setLeg(o, q, a, .14, -2 * a, a); }
    setArm(o, -1, .75 + h * .05, .3, .5, 1.25); setArm(o, 1, .6 + flick * .35, .3 + flick * .16, .4 - flick * .4, 1.1 + flick * .25);
  }
}

// ---------------------------------------------------------------- first-person arms
const LU = .3, LF = .27, CURL = 9, SPLAY = 10, HN = 11;
const armCache = [];
// a sleeve along -z with gathered cloth: folds that lean round the arm, tightest at the elbow and above the cuff
function sleeve(r0, r1, len, c, seed, ro, amp) {
  const cols = list(c), n = seg(52), P = [], N = [], C = [], fold = (u, a) => { let f = 0; for (const [at, k, w, lean] of [[.05, .9, .045, .05], [.17, .75, .04, -.06], [.3, .5, .05, .07], [.52, .3, .06, -.08], [.7, .55, .045, .06], [.83, .85, .038, -.045], [.95, 1, .04, .03]]) { const e = (u - at - lean * sin(a + seed * 1.7 + at * 9)) / w; f += k * exp(-e * e) * (.62 + .38 * cos(a * 2 + at * 17 + seed)); } return f; };
  const rad = (u, a) => mix(r0, r1, u) + amp * .0042 * fold(u, a), at = (u, a) => { const v = clamp(u), out = u < 0 ? -u : u > 1 ? u - 1 : 0, R = rad(v, a), e = min(1, out * len / (u < 0 ? r0 : r1)), r = R * sqrt(1 - e * e); return [sin(a) * r, cos(a) * r, -v * len + (u < 0 ? 1 : -1) * e * (u < 0 ? r0 : r1)]; };
  const A = new THREE.Vector3(), B2 = new THREE.Vector3(), E = new THREE.Vector3(), vert = (u, a, col) => { const p = at(u, a), h = .004, q = clamp(u, -r0 / len + .02, 1 + r1 / len - .02), z = at(q, a); A.fromArray(at(q + h, a)).sub(E.fromArray(z)); B2.fromArray(at(q, a + .02)).sub(E); A.cross(B2).normalize().negate(); const s = .74 + .3 * min(1, fold(clamp(u), a) * .8 + (amp ? 0 : 1)); P.push(...p); N.push(A.x, A.y, A.z); C.push(col[0] * s, col[1] * s, col[2] * s); };
  const rows = [], cap0 = r0 / len, cap1 = r1 / len; for (let i = 0; i < 5; i++) rows.push([-cap0 * cos(i / 5 * PI / 2), -cap0 * cos((i + 1) / 5 * PI / 2), 0]); cols.forEach((q, j) => { const k = Math.ceil(seg(44) / cols.length); for (let i = 0; i < k; i++) rows.push([(j + i / k) / cols.length, (j + (i + 1) / k) / cols.length, j]); }); for (let i = 0; i < 4; i++) rows.push([1 + cap1 * sin(i / 4 * PI / 2), 1 + cap1 * sin((i + 1) / 4 * PI / 2), cols.length - 1]);
  for (const [u, v, j] of rows) for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, q = rgb(cols[j]); for (const [x, y] of [[u, a], [u, b], [v, b], [u, a], [v, b], [v, a]]) vert(x, y, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aPbr', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 ? 0 : ro), 3)); return g;
}
// a cuff with thickness: rolled lips at both ends and, on cloth, ribs
const rib = (c, r, len, amp, o) => { const g = rev([[r * .6, .006], [r * .94, .001], [r * 1.08, .003], [r * 1.17, .011], [r * 1.14, len * .3], [r * 1.12, len * .5], [r * 1.14, len * .7], [r * 1.18, len - .011], [r * 1.09, len - .002], [r * .95, len], [r * .84, len - .012], [r * .6, len - .02]], c, 0, 0, 0, { raw: 1, n: amp ? 88 : 36, ...o }); return amp ? flute(g, 22, amp) : g; };
function armParts(i) {
  if (armCache[i]) return armCache[i];
  const w = bodyParts(i).w, H = w.glove || w.skin /* the same colour the others see on your body */, tip = w.tip || H, sleeveC = w.fsleeve || w.forearm || w.sleeve, cloth = w.fur ? .95 : w.sl[1], amp = w.fin ? 0 : w.puff ? 1.9 : cloth > .7 && !w.fur ? 1 : .25, band = w.cuff || w.fcuff, fat = w.armR ? 1.12 : 1, tipK = w.tip ? 1.3 : 1;
  const done = v => { const m = prune(merge(v.flat(9).filter(Boolean))); return w.fin ? finish(m, w.fin) : m; };
  const old = det; det = .84;
  const side = s => ({
    upper: done([sleeve(.064 * fat, .055 * fat, LU, w.sleeve, s, cloth, amp)]),
    fore: done([sleeve(.0565 * fat, .0395 * fat, LF - .03, sleeveC, s * 2, cloth, amp),
      rib(band, .0405 * fat, .05, w.fin || w.bot ? 0 : w.fur ? .05 : .028, w.fin ? {} : { r: cloth > .7 ? .92 : .6 }).map(g => g.rotateX(-PI / 2).translate(0, 0, -LF + .06)),
      w.spike && [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => spine(k * 2.4, -.03 - k * .021, .048, .028).map(g => g.rotateX(PI / 2))),
      w.spikecuff && [0, 1, 2, 3, 4, 5].map(k => cyl(0, .009, .028, '#dfe3ea', sin(k * TAU / 6) * .064, cos(k * TAU / 6) * .064, -LF + .03, { rz: -k * TAU / 6, m: 1, r: .25, n: 8 })),
      w.ring && [0, 1, 2].map(k => ball(.0085, GOLD, s * .05, .012, -.17 + k * .026, { m: 1, r: .25, n: 10 })),
      w.bot && [0, 1, 2].map(k => ringg(.052 - k * .003, .005, '#5b6672', 0, 0, -.06 - k * .05, {})),
      w === W.ghost && flute(rev([[.05, .06], [.052, .03], [.062, 0], [.075, -.03], [.07, -.028], [.045, .03]], '#eef2ff', 0, 0, 0, { n: 30, seg: 9, r: .85 }), 7, y => clamp(.03 - y, 0, .1) * 1.2).flat(9).map(g => g.rotateX(PI / 2).translate(0, 0, -LF + .045)),
      w === W.clown && flute(rev([[.04, .012], [.07, .01], [.082, 0], [.07, -.01], [.04, -.012]].reverse(), '#ff3d6e', 0, 0, 0, { n: 90, seg: 8 }), 10, .08).flat(9).map(g => g.rotateX(PI / 2).translate(0, 0, -LF + .03)),
      w === W.astro && [box(.055, .014, .06, '#26324a', 0, .056, -.15, { b: .005 }), box(.042, .006, .042, '#5ff2ff', 0, .064, -.15, { e: .8, b: .002 })]]),
    hand: handOf(w, s, H, tip),
  });
  const out = [side(1), side(-1)]; det = old; return armCache[i] = out;
}
const kindOf = (w, k) => w === W[k], shadeOf = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k ** 2.2).getHexString();
function handOf(w, s, H, tip) {
  const one = g => merge([g].flat(9)), on = (i, b, back, up, g) => [i < 4 ? 1 + i * 3 + b : 14 + b, onFinger(one(g), i, b, back, up)], all = [0, 1, 2, 3, 4], pro = w.glove && !w.fin && !w.claw && !w.tip, extra = [];
  if (!w.glove || w.bare) all.forEach(i => { const r = thick(i); extra.push(on(i, i < 4 ? 2 : 1, i < 4 ? .0135 : .02, i < 4 ? r * .53 : .0062, ball(r * .54, w.nail || '#eda792', 0, 0, 0, { sy: .3, sz: 1.2, rx: -.2, r: .22, n: 14 }))); });
  if (w.claw) all.forEach(i => extra.push(on(i, i < 4 ? 2 : 1, i < 4 ? .02 : .027, .003, limb(.0072, .001, .024, w.claw, 0, 0, 0, { rx: PI / 2 - .35, r: .3, n: 10 }))));
  if (w.bare) all.forEach(i => extra.push(on(i, 0, i < 4 ? [.03, .033, .03, .024][i] : .0147, 0, ringg(thick(i) * (i < 4 ? .975 : .94), .0019, w.cuff, 0, 0, 0, { n: 26 }))));
  if (pro) { // a leather patch with piping, or three stitched darts, on the back of the hand
    const back = (u, v) => { const z = -.026 - v * .046, hw = mix(.014, .0245, v); return [mix(-hw, hw, u) - v * .0015, z]; }, soft = w.panel || shadeOf(H, .86);
    if (w.bare) extra.push([0, panel(back, .0014, soft, .8, 14, 14, .3)], [0, tube(Array.from({ length: 33 }, (_, k) => { const a = k / 32 * TAU, q = max(abs(cos(a)), abs(sin(a))), r = .5 / q * mix(1, .84, (min(abs(cos(a)), abs(sin(a))) / q) ** 3), p = down(...back(.5 + cos(a) * r, .5 + sin(a) * r)); return p.slice(0, 3).map((v, m) => v + p[m + 3] * .0008); }), () => .00125, w.cuff, .6)]);
    else for (const m of [0, 1, 2]) extra.push([0, tube(Array.from({ length: 9 }, (_, k) => { const t = k / 8, x = mix((KN[m][0] + KN[m + 1][0]) / 2, (KN[m][0] + KN[m + 1][0]) * .3, t), p = down(x, mix(-.079, -.034, t)); return p.slice(0, 3).map((v, q) => v + p[q + 3] * .0006); }), fat(.0021, .3), shadeOf(H, .72), .8)]);
  }
  if (w.ring || w === W.gran) extra.push(on(2, 0, .024, 0, ringg(thick(2) * 1.02, .0032, GOLD, 0, 0, 0, { m: 1, r: .2 })));
  if (w === W.gran) extra.push(on(2, 0, .024, .017, gem(.0085, '#7df3ff', 0, 0, 0, { r: .1 })));
  if (w === W.robot) extra.push([0, one(box(.045, .01, .045, '#dfe6ec', 0, .02, -.05, { b: .004 }))]);
  if (kindOf(w, 'chef')) extra.push(on(1, 1, .013, 0, cyl(.0113, .0118, .012, '#f3d9b8', 0, 0, 0, { rx: PI / 2, r: .9, n: 24, openEnded: 1 })), on(1, 1, .013, .0096, box(.009, .0016, .008, '#fff6e6', 0, 0, 0, { r: .9, b: .0006 })));
  if (kindOf(w, 'pirate')) extra.push([0, cyl(.0285, .0265, .026, '#5a3a20', 0, -.001, .012, { rx: PI / 2, r: .8, n: 30, sz: .92 })], on(1, 0, .022, 0, ringg(thick(1) * 1.02, .0026, '#cfd5de', 0, 0, 0, { m: 1, r: .25 })));
  const rough = w.fur ? .95 : .55, cut = [.68, .68, .68, .7, .72], g = handGeo(s, (u, i) => w.bare && u > cut[i] ? [w.bare, .55, 0, 1] : w.tip && u > (i < 4 ? 2.1 : 1.3) ? [tip, rough] : [H, rough, 0, !w.glove], extra, w.bare && cut);
  return w.fin ? finish(g, w.fin) : g;
}
const hv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], hm = new THREE.Matrix4(), hq = new THREE.Quaternion();
const XAX = new THREE.Vector3(1, 0, 0), aim = (out, dir, up) => { hv[4].copy(dir).negate().normalize(); hv[5].crossVectors(up, hv[4]).normalize(); hv[6].crossVectors(hv[4], hv[5]); return out.setFromRotationMatrix(hm.makeBasis(hv[5], hv[6], hv[4])); }; // -z along dir, y towards up
// one hand: side, wrist position, finger direction, palm direction (all as for the right hand; mirrored for the left)
const H_ = (o, s, x, y, z, fx, fy, fz, nx, ny, nz, curl, splay = 0) => { const k = s > 0 ? 0 : HN; o[k] = s * x; o[k + 1] = y; o[k + 2] = z; o[k + 3] = s * fx; o[k + 4] = fy; o[k + 5] = fz; o[k + 6] = s * nx; o[k + 7] = ny; o[k + 8] = nz; o[k + 9] = curl; o[k + 10] = splay; };
const HOLD = [.28, -.29, -.41, -.22, .12, -.95, -.1, 1, .05]; // palm up, like a waiter

const YAX = new THREE.Vector3(0, 1, 0), bq = new THREE.Quaternion(), bend = (b, y, x, fan) => b.quaternion.setFromAxisAngle(YAX, y).multiply(bq.setFromAxisAngle(XAX, x)).multiply(bq.setFromAxisAngle(YAX, -fan)); // a hinge that follows the way the finger points

export class Arms {
  constructor(skinIndex = 0, fit = 0) {
    const st = styleOf(fit); this.root = new THREE.Group(); const g = st ? styled['a' + skinIndex + st] ||= armParts(skinIndex).map(p => ({ upper: recolour(p.upper, st, SKINS[skinIndex].k), fore: recolour(p.fore, st, SKINS[skinIndex].k), hand: recolour(p.hand, st, SKINS[skinIndex].k) })) : armParts(skinIndex), mesh = (geo, par) => { const m = new THREE.Mesh(geo, kitMaterial); m.frustumCulled = false; m.receiveShadow = true; par.add(m); return m; };
    this.side = g.map((p, i) => { const s = i ? -1 : 1, a = { s, upper: mesh(p.upper, this.root), fore: mesh(p.fore, this.root), palm: new THREE.Group(), b: handBones(s) }; this.root.add(a.palm); a.palm.scale.setScalar(1.27); const hand = new THREE.SkinnedMesh(p.hand, kitMaterial), sk = new THREE.Skeleton(a.b); hand.bind(sk, new THREE.Matrix4()); hand.add(a.b[0]); hand.frustumCulled = false; hand.receiveShadow = true; a.palm.add(hand); return a; });
    if (fit) wearArms(this.side, fit, bodyParts(skinIndex).w.armR ? 1.12 : 1);
    this.hand = new THREE.Group(); this.hand.position.set(0, -.03, -.07); this.side[0].palm.add(this.hand);
    aim(this.hand.quaternion, new THREE.Vector3(...HOLD.slice(3, 6)), new THREE.Vector3(...HOLD.slice(6)).negate()).invert(); this.hand.scale.setScalar(1 / 1.27); // in the carrying pose the item's axes match the camera's
    this.cur = new Float32Array(HN * 2); this.from = new Float32Array(HN * 2); this.to = new Float32Array(HN * 2);
    this.pose = ''; this.mixT = 1; this.time = this.phase = this.cyc = this.vy = this.hold = this.fl = 0; this.off = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.poseT = 0;
  }
  update(dt, s) {
    dt = min(dt, .05); const v = s.speed || 0, vy = s.vy || 0, pose = s.pose || 'ground'; this.time += dt; this.poseT += dt;
    // a new pose, a wall on the other side, or the same move started again (its clock went back) all blend from where the hands are
    if (pose !== this.pose || (s.side || 1) !== this.wall || (s.t0 ?? 1e9) < this.t0 - .02) { if (this.pose) { this.from.set(this.cur); this.mixT = 0; } this.pose = pose; this.wall = s.side || 1; this.poseT = 0; }
    this.t0 = s.t0 ?? 0; this.phase = (this.phase + dt * v / strideLen(v)) % 1; this.cyc = (this.cyc + dt * (.35 + abs(vy) * .38)) % 1;
    const o = this.to, T = s.t0 ?? this.poseT; this.target(o, pose, v, vy, s.side || 1, this.time, T);
    this.mixT = min(1, this.mixT + dt / ({ mantle: .09, dash: .06, stun: .08, climb: .12 }[pose] || .19)); const k = ease(this.mixT);
    for (let i = 0; i < o.length; i++) this.cur[i] = mix(this.from[i], o[i], k); if (this.mixT === 1) this.cur.set(o);
    // carrying overrides the right hand except where that hand is needed for the move
    const h = s.holding && !['mantle', 'climb', 'hang', 'para', 'stun'].includes(pose) ? 1 : 0; this.hold += (h - this.hold) * min(1, dt * 12); this.fl = Math.max(0, this.fl - dt / .36);
    // springy lag: mouse movement drags the hands, changes of vertical speed throw them (jumps, landings)
    const jolt = clamp(vy - this.vy, -14, 14); this.vy = vy; const O = this.off, V = this.vel;
    V.y -= jolt * .055; const tx = -Math.tanh((s.swayX || 0) * 9) * .075, ty = Math.tanh((s.swayY || 0) * 9) * .055, n = Math.ceil(dt / .009), d = dt / n;
    for (let i = 0; i < n; i++) { V.x += ((tx - O.x) * 230 - V.x * 21) * d; V.y += ((ty - O.y) * 230 - V.y * 19) * d; O.addScaledVector(V, d); }
    O.y = clamp(O.y, -.13, .1); const py = clamp(-(s.pitch || 0) * .05, -.06, .06);
    for (let i = 0; i < 2; i++) this.solve(this.side[i], i * HN, O, py, pose, v);
  }
  target(o, pose, v, vy, side, t, T) {
    const br = sin(t * 2.1) * .006, m = ease(v / 2.5), r = ease((v - 2.5) / 5), ph = this.phase * TAU;
    for (const s of [1, -1]) {
      if (pose === 'air') { // balance, then rise and circle as the fall gets faster
        const f = ease((-vy - 3) / 14), w = t * mix(5, 11, f) * s, up = clamp(vy / 8);
        H_(o, s, mix(.36, .45, f) + cos(w) * mix(.02, .055, f), mix(-.27, -.04, f) + up * .07 + sin(w) * mix(.025, .075, f), -.38 + sin(w) * .03, .42, mix(.12, .65, f), -.85, -.12, -1, mix(-.1, -.55, f), .22, .7 + f * .4);
      } else if (pose === 'slide') { const j = sin(t * 41) * .004;
        s > 0 ? H_(o, s, .47, -.3 + j, -.2, .75, .15, -.55, -.1, -1, -.1, .2, .9) : H_(o, s, .3, -.23 + j, -.43, .1, .35, -.95, -.25, -1, -.2, .28, .6);
      } else if (pose === 'wallrun') { const drag = sin(ph * 2), sw = cos(ph + 1.25);
        s === side ? H_(o, s, .43 + drag * .004, -.05 + drag * .022 + sin(t * 37) * .002, -.42 + sw * .03, .16, .66, -.72, 1, -.1, .12, .14, .85) : H_(o, s, .34 + sw * .02, -.27 + sw * .045, -.33 - sw * .04, .35, .25, -.9, -.5, -.85, -.1, .3, .5);
      } else if (pose === 'climb') { const c = ((this.cyc + (s > 0 ? 0 : .5)) % 1), pull = c < .62, u = pull ? 1 - ease(c / .62) : ease((c - .62) / .38), lift = pull ? 0 : sin((c - .62) / .38 * PI);
        H_(o, s, .23 + lift * .04, mix(-.33, .2, u), -.4 + lift * .07, -.08, 1, mix(-.35, -.12, u), 0, -.15 - lift * .2, -1, pull ? .42 : .12, .35);
      } else if (pose === 'mantle') { const a = ease(T / .1), b = ease((T - .12) / .34);
        H_(o, s, mix(.2, .29, b), mix(mix(-.02, -.235, a), -.5, b), mix(-.47, -.27, b), mix(-.12, -.42, b), mix(.45, -.05, a), -1, 0, -1, mix(-.55, -.12, a), mix(.12, .16, b), .65);
      } else if (pose === 'hang') { const w = sin(t * 2.6) * .012, sh = sin(t * 31) * .0015 * min(1, v / 8);
        s > 0 ? H_(o, s, .15 + w, .25 + sh, -.44, -.35, .72, -.55, -.35, -.35, -.85, .98, 0) : H_(o, s, .36 + w, -.27 + w, -.35, .3, .15, -.9, -.3, -1, -.1, .32, .55);
      } else if (pose === 'dash') { const p = ease(T / .07), q = ease((T - .12) / .2);
        s > 0 ? H_(o, s, mix(mix(.3, .13, p), .24, q), mix(-.24, -.2, p) - q * .04, mix(mix(-.2, -.56, p), -.4, q), -.22, .12 + q * .3, -1, -.35, -1, -.15, 1, 0) : H_(o, s, .3, -.3, -.24, -.2, .4, -.85, -.9, -.4, -.1, .95, 0);
      } else if (pose === 'stun') { const w = t * 12, n = (a, b) => sin(w * a + b * s) * .6 + sin(w * a * 1.63 + b * 2) * .4;
        H_(o, s, .4 + n(.7, 1) * .09, -.12 + n(1, 2) * .16, -.4 + n(.8, 3) * .07, .35 + n(.9, 4) * .5, .7 + n(.7, 5) * .4, -.6, -.35, -.4 + n(.8, 2) * .5, -.85, .25 + n(1.2, 6) * .25, 1);
      } else if (pose === 'para') { const w = sin(t * 1.9 + s) * .014;
        H_(o, s, .3 + w * .5, .17 + w, -.36, -.3, .75, -.45, -.55, -.3, -.75, .97, 0);
      } else if (pose === 'cheer') { const p = sin(t * 10.4 + s) * .05; H_(o, s, .33, .06 + p, -.42, -.05, 1, -.15, -.8, 0, -.6, 1, 0);
      } else { // ground: relaxed at the bottom edge, pumping up into view with speed
        const a = -s * cos(ph + 1.25), f = ease(.5 + a * .5), lift = f * f, w = m * mix(.35, 1, r);
        const x = mix(.3, mix(.36, .235, f), w), y = mix(-.45 + br, mix(-.47, -.19, lift), w), z = mix(-.33, mix(-.13, -.43, f), w);
        H_(o, s, x, y, z, mix(-.15, -.3 * f, w), mix(-.1, mix(-.15, .95, f), w), mix(-1, mix(-1, -.62, f), w), mix(-.75, -1, w), mix(-.6, -.12, w), 0, mix(.38, .82, r), .12);
      }
    }
  }
  solve(a, k, O, py, pose, v) {
    const c = this.cur, s = a.s, [w, f, n, sh] = hv, h = s > 0 ? ease(this.hold) : 0, q = this.phase * TAU * 2, bx = sin(q / 2) * .008 * min(1, v / 8), by = cos(q) * .01 * min(1, v / 8);
    w.set(mix(c[k], HOLD[0] + bx, h), mix(c[k + 1], HOLD[1] + by, h), mix(c[k + 2], HOLD[2], h)); f.set(mix(c[k + 3], HOLD[3], h), mix(c[k + 4], HOLD[4], h), mix(c[k + 5], HOLD[5], h)); n.set(mix(c[k + 6], HOLD[6], h), mix(c[k + 7], HOLD[7], h), mix(c[k + 8], HOLD[8], h));
    const curl = mix(c[k + CURL], .3, h), spl = mix(c[k + SPLAY], .6, h);
    w.x += O.x; w.y += O.y + py; w.z += abs(O.x) * .2; w.z = min(w.z, -.09); f.x -= O.x * 2.2; f.y -= O.y * 2.2;
    if (s > 0 && this.fl) { const p = 1 - this.fl, u = sin(min(1, p / .7) * PI), back = p < .15 ? 0 : 1; w.y += .24 * u; w.z -= .3 * u * back; w.x -= .1 * u; f.y += 1.1 * u * (p < .35 ? 1 : -.6); f.z -= u; } // throwing: up, over and out
    n.negate(); aim(a.palm.quaternion, f, n); a.palm.position.copy(w);
    // two-bone arm from a shoulder below and behind the eye; the shoulder follows when the reach is too long
    sh.set(s * (.2 + .24 * ease((w.y + .12) / .3)), -.27, .1); const d = f.subVectors(w, sh); let L = d.length(); const R = LU + LF - .012; if (L > R) { sh.addScaledVector(d, (L - R) / L); L = R; } d.subVectors(w, sh).normalize();
    const x = (LU * LU - LF * LF + L * L) / (2 * L), rad = sqrt(max(0, LU * LU - x * x)), pole = hv[4].set(s * .75, -1, .15); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const e = a.fore.position.copy(sh).addScaledVector(d, x).addScaledVector(pole, rad); a.upper.position.copy(sh);
    aim(a.upper.quaternion, d.subVectors(e, sh), XAX); aim(a.fore.quaternion, d.subVectors(w, e), n);
    // fingers curl one after the other, the little one furthest, and close together as they do
    for (let i = 0; i < 4; i++) { const u = curl * (1 + (i - 1.2) * .24 * (1 - curl)) + sin(this.time * 1.9 + i * .8 + s) * .018 + sin(q / 2 + i * .5) * .03 * min(1, v / 8), fan = s * FAN[i], j = 1 + i * 3; bend(a.b[j], fan * (.2 + spl * 1.15) * (1 - curl * .8), .06 - u * 1.42, fan); bend(a.b[j + 1], fan, -.1 - u * 1.7, fan); bend(a.b[j + 2], fan, -.07 - u * 1.05, fan); }
    a.b[13].rotation.set(-curl * .35, s * ((spl * .45 - .4) * (1 - curl) - curl * .55), s * (.12 + curl * .85)); a.b[14].rotation.set(-curl * .25, -s * (.05 + curl * .7), 0); a.b[15].rotation.set(0, -s * (.05 + curl * .95), 0);
  }
}
