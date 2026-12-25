// Costumed thieves (third person) and first-person arms. One merged geometry per rigid part, cached per skin.
import * as THREE from 'three';
import { SKINS, LANDLORD } from './data.js';
import { box as kitBox, ball as kitBall, cyl as kitCyl, ringg as kitRing, lathe as kitLathe, gem, merge, kitMaterial, XMAS } from './kit.js';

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
const puck = (r, d, c, x, y, z, o = {}) => rev([[0, -d / 2], [r * .86, -d / 2], [r * .97, -d * .34], [r, 0], [r * .97, d * .34], [r * .86, d / 2], [0, d / 2]], c, x, y, z, { rx: PI / 2, raw: 1, n: 28, ...o });
const each = (g, fn) => { for (const h of list(g).flat(9)) { const p = h.attributes.position, n = h.attributes.normal; for (let i = 0; i < p.count; i++) fn(p, n, i); } return g; };
// flutes a revolved part (about its own y axis); amp may depend on height
const flute = (g, k, amp) => each(g, (p, n, i) => {
  const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = atan2(z, x), A = typeof amp === 'function' ? amp(y) : amp, s = 1 + A * cos(k * a), t = A * k * sin(k * a);
  let nx = n.getX(i) - sin(a) * t, ny = n.getY(i), nz = n.getZ(i) + cos(a) * t; const l = hypot(nx, ny, nz) || 1;
  p.setXYZ(i, x * s, y, z * s); n.setXYZ(i, nx / l, ny / l, nz / l);
});
// bows a part sideways along a parabola
const bow = (g, k, y0, axis = 'X') => each(g, (p, n, i) => {
  const y = p.getY(i) - y0, d = 2 * k * y, get = 'get' + axis, set = 'set' + axis; p[set](i, p[get](i) + k * y * y);
  const v = new THREE.Vector3(n.getX(i), n.getY(i) - d * n[get](i), n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z);
});
const finish = (g, f) => { const a = g.attributes.aPbr; for (let i = 0; i < a.count; i++) if (a.getZ(i) < .4) a.setXYZ(i, f.r, f.m, f.e || 0); return g; };
// zero-area slivers at the poles of revolved parts cost as much as real triangles
const prune = g => { const p = g.attributes.position, keep = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); if (b.cross(c).lengthSq() > 1e-14) keep.push(i, i + 1, i + 2); }
  for (const k in g.attributes) { const s = g.attributes[k].array, d = new Float32Array(keep.length * 3); keep.forEach((v, i) => { d[i * 3] = s[v * 3]; d[i * 3 + 1] = s[v * 3 + 1]; d[i * 3 + 2] = s[v * 3 + 2]; }); g.setAttribute(k, new THREE.BufferAttribute(d, 3)); } return g; };
// painted-in occlusion: darkens vertex colours by a factor of position
const shade = (g, fn) => { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return g; };
const turn = (g, a) => { for (const h of list(g).flat(9)) h.rotateY(a); return g; };
const spine = (a, y, R, len = .065) => turn([cyl(0, .009, len, '#fff6d8', 0, y, -R - len * .35, { rx: -PI / 2, n: 5, r: .5 })], a);
const belly = (c, y, w, h, z = -.055, d = .142) => ball(.1, c, 0, y, z, { sx: w * 10, sy: h * 10, sz: d * 10, n: 24 });
const cuff = (c, r, len, o) => rev([[r * .8, 0], [r * 1.02, .002], [r * 1.08, len * .25], [r * 1.08, len * .75], [r * 1.02, len], [r * .8, len]], c, 0, 0, 0, { raw: 1, n: 22, ...o });
const sym = fn => [fn(1), fn(-1)];

// ---------------------------------------------------------------- face parts (head space: skull centre at y .24, r .27, front is -z)
const HY = .24, HR = .27, face = (x, y, r = HR) => -sqrt(max(0, r * r - x * x - y * y));
function eyes({ x = .098, z = -.232, r = .078, white = WHITE, iris = INK, tall = 1.22, look = .012, pr = .56, lid } = {}) {
  return sym(s => [
    ball(r, white, s * x, 0, z, { sy: tall, sz: .5, ry: -s * .32, r: .25, n: 18 }),
    ball(r * pr, iris, s * (x - look), 0, z - r * .33, { sy: 1.2, sz: .42, ry: -s * .3, r: .15, n: 18 }),
    ball(r * .17, '#ffffff', s * (x - look) + r * .2, r * .3, z - r * .55, { e: .9, n: 8 }),
    lid && ball(r * 1.07, lid, s * x, r * .42, z + .006, { sy: tall * .72, sz: .5, ry: -s * .32, rz: s * .22 }),
  ]);
}
const brows = (c, y = .135, tilt = -.25, w = .1, x = .1) => sym(s => pill(.017, w * .75, c, s * x, HY + y, face(x, y) - .008, { rz: PI / 2 + s * tilt, ry: -s * .35, r: .9 }));
const cheeks = (c = BLUSH, x = .165, y = -.075) => sym(s => ball(.042, c, s * x, HY + y, face(x, y) + .008, { sz: .35, ry: -s * .7, sy: .8 }));
const smile = (c = '#7c2a2a', y = -.115, w = .062, t = .011, z = face(0, y) - .002) => ringg(w, t, c, 0, HY + y + w * .5, z + .006, { arc: PI * .8, rz: PI * 1.1, rx: .3, n: 14 });
const nose = (c, r = .036, y = -.045) => ball(r, c, 0, HY + y, face(0, y) - r * .35, { sz: .9 });
const skull = (c, o = {}) => ball(HR, c, 0, HY, 0, { n: 26, sy: .97, ...o });
const ears = c => sym(s => ball(.06, c, s * .262, HY - .02, .01, { sx: .5, n: 10 }));
// slice of the head sphere, slightly proud of it: masks, hair lines, hoods
function band(c, y0, y1, k = 1.03, o = {}) { const p = []; for (let i = 0; i <= 8; i++) { const y = mix(y0, y1, i / 8); p.push([sqrt(max(0, HR * HR - y * y)) * k, y * k]); } return rev(p, c, 0, HY, 0, { raw: 1, n: 28, ...o }); }
const cap = (c, y0, k = 1.05, o) => band(c, y0, HR, k, o);
const TORSO = [[0, -.1], [.13, -.09], [.195, -.02], [.205, .1], [.218, .23], [.2, .335], [.12, .405], [0, .425]];
const torso = (c, o = {}) => rev(TORSO.map(([x, y]) => [x * (o.fat || 1), y]), c, 0, 0, 0, { sz: .84, n: 26, ...o });

// ---------------------------------------------------------------- costumes: colours, then extra parts
// p.chest is in waist space, p.hips in pelvis space, p.head in neck space; shell = the head is one piece with the body
const W = {
  crook: { skin: SKIN, top: [INK, WHITE, INK, WHITE, INK, WHITE, INK], pants: '#33333f', shoe: '#e63946', glove: INK, sleeve: [WHITE, INK, WHITE, INK], fsleeve: [INK, WHITE, INK, WHITE], hand: '#24242c', cuff: '#e63946', eye: {}, make(p) {
    p.head.push(skull(SKIN), ears(SKIN), band('#1b1b22', -.075, .1, 1.022), cap('#23232d', .1, 1.07, { r: .95 }), ringg(.262, .036, '#30303c', 0, HY + .115, 0, { rx: PI / 2, r: .95 }), ball(.062, '#e63946', 0, HY + .31, 0, { r: .95 }), nose('#eaa27c', .04, -.09), smile('#7c2a2a', -.16, .055));
    p.hips.push(ringg(.192, .02, '#8b5a2b', 0, .055, 0, { rx: PI / 2, sy: .86 }), box(.07, .05, .03, GOLD, 0, .055, -.175, { m: 1, r: .3 })); } },
  gran: { det: 0.6, skin: '#f6cdb4', top: '#f29bb0', pants: '#8d6cab', thigh: '#8d6cab', shin: '#e9c9b4', shoe: '#ff9ebf', legR: .088, glove: null, sleeve: '#f29bb0', hand: '#f6cdb4', cuff: '#fff0f3', nail: '#b05cd6', eye: { r: .07, z: -.24 }, make(p) {
    const H = '#d9dbe6';
    p.head.push(skull('#f6cdb4'), ears('#f6cdb4'), cap(H, .06, 1.07, { rx: .42, r: .9 }), ball(.13, H, 0, HY + .33, .06, { r: .9 }), ringg(.085, .03, '#c5c8d8', 0, HY + .265, .055, { rx: PI / 2 - .2 }),
      sym(s => [ball(.09, H, s * .235, HY + .06, .02, { r: .9 }), ringg(.095, .012, '#7a3fa0', s * .1, HY + .01, -.268, { ry: -s * .2, r: .3 }), ball(.018, '#fff7e8', s * .275, HY - .09, -.01, { r: .2 })]), box(.03, .014, .014, '#7a3fa0', 0, HY + .02, -.285), cyl(.012, .012, .5, '#c9ccd8', .02, HY + .33, .06, { rz: 1.2, m: .8, r: .3 }), nose('#eeb096', .036, -.07), smile('#c2334f', -.145, .045, .013), cheeks());
    for (let i = 0; i < 9; i++) { const a = -PI * .1 - i / 8 * PI * .8; p.chest.push(ball(.022, '#fffaf0', cos(a) * .125, .375 + sin(-a - PI / 2) * .015, sin(a) * .135 - .01, { r: .18, n: 10 })); }
    p.chest.push(box(.02, .34, .02, '#fff0f3', 0, .17, -.18), [.08, .17, .26].map(y => ball(.017, '#8d6cab', .035, y, -.183, { n: 8 })));
    p.skirt.push(flute(rev([[.17, .1], [.215, .02], [.27, -.14], [.325, -.3], [.3, -.31], [.18, -.1]].reverse(), ['#f7d9ff', '#8d6cab', '#8d6cab', '#8d6cab', '#8d6cab', '#8d6cab', '#8d6cab', '#8d6cab'], 0, 0, 0, { n: 60, r: .9 }), 12, y => max(0, -y) * .18)); } },
  raccoon: { skin: '#9aa3ad', top: '#9aa3ad', pants: '#9aa3ad', shoe: '#3b414b', paw: 1, glove: '#3b414b', sleeve: '#9aa3ad', fsleeve: ['#3b414b', '#9aa3ad'], hand: '#3f4550', claw: '#1c1e24', cuff: '#7d8691', fur: 1, eye: { r: .066, z: -.25, x: .1 }, make(p) {
    const D = '#343a44', L = '#eef1f5';
    p.head.push(ball(HR, '#9aa3ad', 0, HY, 0, { n: 26, sx: 1.08, sy: .95 }), sym(s => [ball(.1, D, s * .115, HY + .0, -.185, { sz: .7, sy: .95, rz: s * .5, sx: 1.25 }), ball(.085, L, s * .13, HY + .1, -.185, { sx: 1.25, sy: .45, sz: .6, rz: s * -.25 }), ball(.09, '#7d8691', s * .19, HY + .215, .02, { sz: .5, sy: 1.35, sx: .9, rz: -s * .5 }), ball(.055, '#f2c9cf', s * .19, HY + .215, -.022, { sz: .4, sy: 1.4, sx: .85, rz: -s * .5 }), ball(.09, L, s * .19, HY - .09, -.1, { sz: .8 })]),
      ball(.1, L, 0, HY - .085, -.235, { sz: 1.15, sy: .75 }), ball(.04, INK, 0, HY - .045, -.35, { sy: .75, r: .2 }), smile('#4a2630', -.12, .035, .009, -.335), ball(.06, '#6b7480', 0, HY + .15, -.18, { sx: .55, sy: 1.6, sz: .75, rx: .7 }));
    p.chest.push(belly(L, .13, .186, .215));
    p.tail = [[0, 0, .0, .075], [0, .03, .1, .095], [0, .09, .2, .11], [0, .19, .28, .115], [0, .31, .32, .105], [0, .42, .33, .08], [0, .5, .31, .045]].map(([x, y, z, r], i) => ball(r, i % 2 ? D : '#aab3bd', x, y, z, { r: .95 })); } },
  banana: { det: 0.6, shell: 1, back: .28, skin: SKIN, top: '#ffd93b', pants: '#f7f0d0', shoe: '#8a5a1c', glove: '#fff6c9', sleeve: '#ffd93b', hand: '#fff3bf', cuff: '#8a5a1c', eye: { r: .066, z: -.262, x: .08 }, make(p) {
    const Y = '#ffd93b', body = rev([[0, -.14], [.17, -.12], [.245, .02], [.275, .25], [.275, .5], [.245, .72], [.15, .88], [.075, .96], [.06, 1.0]], Y, 0, 0, 0, { n: 50, r: .45, seg: 30 });
    const tip = rev([[.066, .97], [.056, 1.03], [.06, 1.1], [.05, 1.12], [0, 1.12]], '#7a4d15', 0, 0, 0, { n: 20 });
    p.chest.push(bow([flute(body, 5, .035), tip], .16, .35), [[-.12, .02, .5], [.12, -.02, .42]].map(([x, y, h], i) => box(.012, h * .5, .012, '#d9a91f', x * .9, .13, -.225 - i * .004, { rx: -.1 })), ball(.05, '#a8741f', .17, .16, -.2, { sz: .3, ry: -.7, sy: .7 }), ball(.03, '#a8741f', -.19, .08, -.17, { sz: .3, ry: .8 }));
    p.head.push(ball(.19, SKIN, 0, HY - .04, -.13, { sz: .73, sy: 1.02, n: 22 }), ringg(.186, .026, '#fff3bf', 0, HY - .04, -.165, { sy: 1.02, n: 36 }), brows('#6b3f12', .095, -.3, .07, .08).flat(), nose('#eaa27c', .03, -.055), ringg(.05, .011, '#7c2a2a', 0, HY - .085, -.254, { arc: PI * .8, rz: PI * 1.1 }), cheeks(BLUSH, .125, -.09).map(g => g.translate(0, 0, -.045)));
    for (let i = 0; i < 5; i++) p.hips.push(turn([limb(.125, .02, .3, Y, 0, .04, -.2, { rx: .42, sz: .3, r: .45 }), limb(.112, .014, .28, '#fff6c9', 0, .035, -.182, { rx: .42, sz: .3 })], (i + .5) * TAU / 5)); } },
  duck: { skin: '#ffcf33', top: '#ffcf33', pants: '#ffcf33', shoe: '#ff7f2a', web: 1, glove: '#ffcf33', sleeve: '#ffcf33', hand: '#ffcf33', tip: '#ff9d45', cuff: '#ff7f2a', fin: { r: .22, m: 0 }, back: .34, eye: { x: .115, z: -.225, r: .07 }, make(p) {
    const Y = '#ffcf33';
    p.head.push(skull(Y), [-.05, .02, .08].map((z, i) => limb(.045, .012, .12, Y, 0, HY + .24, z, { rx: PI - .5 - i * .25 })), ball(.13, '#ff7f2a', 0, HY - .055, -.27, { sx: 1.1, sy: .36, sz: .95 }), ball(.115, '#e8641a', 0, HY - .1, -.245, { sx: .95, sy: .3, sz: .85 }), sym(s => ball(.011, '#b84a10', s * .035, HY - .015, -.345, { n: 8 })), cheeks('#ffa53a', .19, -.06));
    p.chest.push(ball(.31, Y, 0, .12, 0, { sz: 1.0, sy: .92, n: 28 }), belly('#ffe27a', .06, .235, .23, -.09, .235), ringg(.17, .035, '#3fa7ff', 0, .36, 0, { rx: PI / 2 }), ball(.055, '#3fa7ff', .05, .34, -.19), sym(s => ball(.055, '#2f8fe6', .05 + s * .065, .335, -.2, { sy: .7, sz: .5, rz: s * .4 })));
    p.tail = [limb(.13, .025, .24, Y, 0, .02, .1, { rx: -2.15, sx: 1.15 })]; } },
  toast: { shell: 1, back: .2, skin: '#f4cf8e', top: '#f0c07a', pants: WHITE, thigh: '#c98a4b', shin: '#c98a4b', shoe: '#fff3df', glove: '#f7dca8', sleeve: '#b9763a', hand: '#f3d49a', cuff: '#8f5524', eye: { x: .115, z: -.135, r: .08 }, make(p) {
    const C = '#a5672f', I = '#f4cf8e', slab = (c, k, d, o) => [box(.66 - k, .86 - k, d, c, 0, .33, 0, { b: .07, ...o }), sym(s => puck(.215 - k / 2, d, c, s * .175, .775, 0, o)), box(.4, .3 - k, d, c, 0, .82 - .02, 0, { b: .05, ...o })];
    p.chest.push(slab(C, 0, .19, { r: .8 }), slab(I, .085, .225, { r: .95 }));
    [[-.2, .08], [.17, .02], [.22, .3], [-.24, .36], [.02, .1], [-.1, .84], [.24, .74]].forEach(([x, y], i) => p.chest.push(ball(.02 + i % 3 * .006, '#dda75c', x, y, -.111, { sz: .25, n: 8 }), ball(.022, '#dda75c', -x, y + .05, .111, { sz: .25, n: 8 })));
    p.hips.push(ringg(.185, .02, '#ff5470', 0, .05, 0, { rx: PI / 2, sy: .88 }), [[-.1, -.02, -.155], [.11, -.05, -.14], [0, -.08, -.155], [.17, 0, .06], [-.17, -.03, .05], [.06, -.03, .17], [-.08, -.05, .16]].map(([x, y, z]) => ball(.022, '#ff5470', x, y, z)));
    p.head.push(box(.2, .06, .2, '#ffe45c', .06, HY + .36, -.02, { rz: -.1, ry: .4, r: .25 }), ball(.09, '#ffe45c', .07, HY + .27, -.1, { sy: 1.1, sz: .32, r: .2 }), limb(.03, .024, .1, '#ffe45c', .1, HY + .24, -.115, { r: .2 }), limb(.022, .018, .05, '#ffe45c', .03, HY + .24, -.115, { r: .2 }), ringg(.07, .014, '#7c3a1a', 0, HY - .09, -.112, { arc: PI * .8, rz: PI * 1.1 }), ball(.035, '#ff7a7a', .02, HY - .155, -.115, { sz: .35 }), sym(s => [ball(.045, '#ff9a6e', s * .22, HY - .09, -.11, { sz: .25, sy: .75 }), pill(.016, .07, '#7a4517', s * .12, HY + .15, -.12, { rz: PI / 2 - s * .3 })])); } },
  chef: { det: 0.63, skin: '#ffd9bd', top: WHITE, pants: '#50586a', shoe: '#2b2b33', glove: null, sleeve: WHITE, hand: '#ffd9bd', cuff: '#d9483b', eye: { z: -.238 }, make(p) {
    p.head.push(skull('#ffd9bd'), ears('#ffd9bd'), ball(HR, '#6b3a1e', 0, HY + .035, .035, { sy: .8, sx: 1.02, n: 24, r: .9 }), ringg(.232, .03, '#ececf3', 0, HY + .12, 0, { rx: PI / 2 }), cyl(.25, .245, .15, WHITE, 0, HY + .2, 0, { n: 28 }), [0, 1, 2, 3, 4, 5].map(i => ball(.14, WHITE, sin(i * TAU / 6) * .165, HY + .33, cos(i * TAU / 6) * .165)), ball(.2, WHITE, 0, HY + .39, 0, { sy: .75 }), nose('#ff9f8a', .048, -.05), sym(s => limb(.034, .008, .13, '#6b3a1e', s * .015, HY - .1, -.27, { rz: s * 1.75, ry: s * .35 })), ball(.035, '#8c2f2f', 0, HY - .155, -.215, { sy: .6, sz: .6 }), cheeks(), brows('#6b3a1e', .1, -.2, .09));
    p.chest.push(sym(s => [.05, .15, .25].map(y => ball(.02, '#d9483b', s * .065, y, -.178, { n: 10 }))), ringg(.13, .036, '#d9483b', 0, .385, -.005, { rx: PI / 2 }), sym(s => limb(.03, .045, .09, '#d9483b', s * .01, .36, -.155, { rz: s * .45, rx: .15, sz: .5 })));
    p.hips.push(box(.34, .33, .03, '#f2f2f7', 0, -.1, -.195, { b: .014, rx: .06 }), ringg(.196, .018, '#f2f2f7', 0, .05, 0, { rx: PI / 2, sy: .88 })); } },
  cactus: { det: 0.56, skin: '#58b368', top: '#58b368', pants: '#58b368', shoe: '#b5562f', glove: '#4aa35b', sleeve: '#58b368', hand: '#4fa961', cuff: '#2f7a46', spike: 1, armR: .088, eye: { z: -.25 }, make(p) {
    const G = '#58b368';
    p.head.push(flute(rev([[0, -.04], [.2, 0], [.275, .16], [.27, .34], [.19, .48], [0, .53]], G, 0, 0, 0, { n: 54 }), 9, .035), sym(s => limb(.075, .06, .1, '#4aa35b', s * .24, HY + .05, .03, { rz: s * 2.1 })), sym(s => limb(.062, .055, .1, '#4aa35b', s * .33, HY + .1, .03, { rz: s * 3.0 })), [0, 1, 2, 3, 4, 5].map(i => ball(.06, '#ff5fa2', sin(i * TAU / 6) * .07, .545, cos(i * TAU / 6) * .07, { sy: .5, rx: cos(i * TAU / 6) * .4, rz: -sin(i * TAU / 6) * .4 })), ball(.04, '#ffd84a', 0, .56, 0), ball(.045, '#7c2a2a', 0, HY - .11, -.262, { sy: .75, sz: .4 }), cheeks('#ff8fa8', .165, -.07).map(g => g.translate(0, 0, -.02)));
    p.chest.push(flute(torso(G, { n: 54, fat: 1.04 }), 9, .035));
    for (let i = 0; i < 26; i++) { const a = i * 2.4, y = .02 + (i * .37 % 1) * .36, u = i % 2; (u ? p.head : p.chest).push(!(u && cos(a) > .5) && spine(a, u ? .08 + y : y, u ? .26 : .19)); }
    p.hips.push(rev([[0, -.2], [.18, -.2], [.21, -.08], [.245, .03], [.24, .045], [0, .045]], '#c9663a', 0, 0, 0, { raw: 1, n: 28, r: .85 }), rev([[.24, .02], [.285, .025], [.29, .06], [.285, .095], [.23, .095], [.2, .06]], '#d97845', 0, 0, 0, { n: 28, r: .85 }), cyl(.235, .235, .02, '#4a3325', 0, .075, 0, { r: 1 })); } },
  shark: { det: 0.57, shell: 1, back: .27, skin: SKIN, top: '#6d9dc5', pants: '#6d9dc5', shoe: '#3c6284', glove: '#6d9dc5', sleeve: '#6d9dc5', hand: '#7fadd2', cuff: '#eaf4fb', eye: { r: .06, z: -.312, x: .075 }, make(p) {
    const B = '#6d9dc5', D = '#4f7fa8';
    p.chest.push(rev([[0, -.13], [.17, -.11], [.235, .02], [.265, .22], [.29, .45], [.29, .66], [.235, .85], [.13, .97], [0, 1.02]], B, 0, 0, .01, { n: 34, seg: 28, r: .5 }), belly('#eaf4fb', .16, .215, .3, -.085, .19),
      ball(.235, B, 0, .9, -.13, { sy: .62, sz: 1.25, n: 24, r: .5, rx: -.1 }), ball(.19, '#eaf4fb', 0, .845, -.17, { sy: .45, sz: 1.2, rx: -.1 }), sym(s => [ball(.05, WHITE, s * .195, .93, -.2, { r: .2 }), ball(.032, INK, s * .222, .935, -.222, { r: .1 }), ball(.012, INK, s * .06, .955, -.41)]),
      limb(.13, .02, .3, D, 0, .72, .22, { rx: -2.3, sx: .28 }), sym(s => [0, 1, 2].map(i => box(.012, .11, .012, D, s * (.265 - i * .004), .28, -.05 + i * .045, { rz: -s * .05 }))));
    p.head.push(ball(.21, '#7a2436', 0, HY - .04, -.19, { sz: .62, n: 24 }), ball(.172, SKIN, 0, HY - .05, -.235, { sz: .58, n: 22 }), nose('#eaa27c', .03, -.07).translate(0, 0, -.075), ringg(.045, .011, '#7c2a2a', 0, HY - .095, -.327, { arc: PI * .8, rz: PI * 1.1 }), ringg(.208, .026, '#eaf4fb', 0, HY - .04, -.24, { n: 32 }));
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; p.head.push(cyl(0, .026, .065, WHITE, sin(a) * .172, HY - .04 + cos(a) * .172, -.295, { rz: PI - a, n: 6, r: .25 })); }
    p.tail = [limb(.13, .05, .3, B, 0, 0, .04, { rx: -1.35, r: .5 }), limb(.085, .02, .24, D, 0, .06, .34, { rx: -2.5, sx: .3 }), limb(.07, .02, .15, D, 0, .06, .34, { rx: -.7, sx: .3 })]; } },
  pirate: { det: 0.55, skin: '#e8b48c', top: '#b3202c', pants: '#2c2f45', shoe: '#2a1c14', peg: 1, legR: .086, glove: null, sleeve: '#b3202c', hand: '#e8b48c', cuff: '#ffd257', ring: GOLD, eye: { z: -.236, patch: 1 }, make(p) {
    const K2 = '#22232f', BRD = '#33211a';
    p.head.push(skull('#e8b48c'), ears('#e8b48c'), cap('#d8343f', .07, 1.045), ringg(.045, .011, GOLD, -.27, HY - .1, 0, { ry: 1.2, m: 1, r: .25 }),
      rev([[.05, .3], [.17, .27], [.235, .17], [.26, .1], [.24, .09], [0, .1]].reverse(), K2, 0, HY + .02, 0, { n: 28, r: .8 }), sym(s => ball(.27, K2, s * .16, HY + .16, -.04, { sx: 1.05, sy: .5, sz: .16, ry: -s * .62, rz: s * .28, r: .8, n: 18 })), ball(.3, K2, 0, HY + .17, .16, { sy: .55, sz: .18, r: .8, n: 18 }), sym(s => limb(.016, .016, .3, GOLD, s * .02, HY + .285, -.225, { rz: s * 1.28, ry: s * -.62, m: .8, r: .3 })),
      ball(.052, WHITE, 0, HY + .2, -.225, { sz: .5 }), box(.055, .035, .03, WHITE, 0, HY + .155, -.23), sym(s => ball(.015, INK, s * .02, HY + .2, -.249, { n: 8 })),
      ball(.2, BRD, 0, HY - .13, -.085, { sy: .85, n: 18, r: .95 }), [-.09, 0, .09].map((x, i) => limb(.065, .015, i === 1 ? .17 : .12, BRD, x, HY - .2, -.18, { rx: .15, rz: x * 2, r: .95 })), sym(s => limb(.032, .01, .12, BRD, s * .01, HY - .085, -.275, { rz: s * 1.45, ry: s * .4 })), ball(.035, '#7c2a2a', 0, HY - .13, -.268, { sy: .5, sz: .5 }), box(.03, .022, .012, GOLD, .01, HY - .122, -.286, { m: 1, r: .3 }), nose('#d9946c', .042, -.04),
      ball(.078, INK, .1, HY + .02, -.238, { sz: .45, sy: 1.05, ry: -.32, r: .5 }), ringg(.281, .01, INK, 0, HY + .07, 0, { rx: PI / 2, ry: -.35 }), brows(BRD, .115, .3, .09)[1]);
    p.chest.push(ball(.13, WHITE, 0, .2, -.1, { sy: 1.5, sz: .72 }), sym(s => [box(.05, .38, .025, GOLD, s * .1, .16, -.168, { b: .01, m: .7, r: .35, rz: s * .08 }), [.05, .15, .25].map(y => ball(.018, GOLD, s * .145, y, -.158, { m: 1, r: .3, n: 8 })), ball(.09, GOLD, s * .215, .37, 0, { sy: .4, m: .7, r: .35 })]));
    p.skirt.push(rev([[.2, .09], [.215, .02], [.255, -.12], [.27, -.2], [.25, -.2], [.18, 0]].reverse(), '#a01a26', 0, 0, .012, { n: 34 }));
    p.hips.push(ringg(.206, .028, '#3a2417', 0, .06, 0, { rx: PI / 2, sy: .88 }), box(.1, .085, .03, GOLD, 0, .06, -.2, { m: 1, r: .3 })); } },
  robot: { skin: '#b9c7d3', top: '#b9c7d3', pants: '#6a7784', shoe: '#ff5a4f', glove: '#ff5a4f', sleeve: ['#5b6672', '#8d9aa7', '#5b6672', '#8d9aa7', '#5b6672', '#8d9aa7'], thigh: ['#5b6672', '#8d9aa7', '#5b6672', '#8d9aa7'], shin: '#b9c7d3', forearm: '#b9c7d3', fsleeve: '#b9c7d3', hand: '#8d9aa7', cuff: '#ff5a4f', fin: { r: .36, m: .55 }, bot: 1, back: .26, eye: { white: '#23303c', iris: '#5ff2ff', glow: 1 }, make(p) {
    const M = '#c4d1dc';
    p.head.push(cyl(.09, .1, .1, '#5b6672', 0, .02, 0), box(.52, .42, .44, M, 0, HY + .01, 0, { b: .09 }), box(.45, .27, .05, '#1c2731', 0, HY + .03, -.212, { b: .024, r: .15 }), sym(s => [cyl(.07, .07, .06, '#ff5a4f', s * .28, HY, 0, { rz: PI / 2 }), ball(.018, '#5b6672', s * .2, HY + .175, -.215, { n: 8 })]), cyl(.014, .014, .15, '#5b6672', 0, HY + .27, 0), ball(.05, '#ff5a4f', 0, HY + .36, 0, { e: 1.1 }), [-2, -1, 0, 1, 2].map(i => box(.03, .04, .012, '#ffd84a', i * .04, HY - .062, -.236, { e: .8, b: .004 })));
    p.chest.push(box(.44, .4, .34, M, 0, .2, 0, { b: .08 }), cyl(.13, .13, .12, '#5b6672', 0, -.03, 0), box(.27, .19, .03, '#2a3743', 0, .22, -.168, { b: .012 }), [['#ff5a4f', -.08], ['#ffd84a', 0], ['#4dff88', .08]].map(([c, x]) => ball(.022, c, x, .27, -.184, { e: 1, n: 10 })), box(.2, .045, .02, '#5ff2ff', 0, .185, -.18, { e: .7, b: .008 }), sym(s => ball(.1, '#ff5a4f', s * .235, .33, 0)));
    p.hips.push(box(.33, .17, .28, '#6a7784', 0, -.02, 0, { b: .06 })); } },
  clown: { det: 0.57, skin: '#fff1e6', top: ['#3fc1ff', '#ffd93b', '#3fc1ff', '#ffd93b', '#3fc1ff'], pants: '#ff3d6e', shoe: '#ff2b3f', big: 1, glove: WHITE, sleeve: ['#ffd93b', '#3fc1ff', '#ffd93b'], hand: WHITE, cuff: '#ff3d6e', eye: { r: .072, iris: '#1d6fe0' }, make(p) {
    const cols = ['#ff3d6e', '#ff8a2a', '#ff3d6e'];
    p.head.push(skull('#fff1e6'), sym(s => [[.27, .06, .02, .13], [.3, -.05, .05, .11], [.24, .16, .06, .12], [.22, .06, .15, .13], [.33, .06, .06, .09]].map(([x, y, z, r], i) => ball(r, i % 2 ? '#ff6a1a' : '#ff8327', s * x, HY + y, z, { r: .95, n: 12 }))), ball(.066, '#ff1f36', 0, HY - .045, -.3, { r: .18 }), ball(.12, '#ff1f36', 0, HY - .125, -.19, { sx: 1.25, sy: .55, sz: .62 }), ball(.09, '#fff1e6', 0, HY - .1, -.215, { sx: 1.3, sy: .42, sz: .6 }), ringg(.07, .01, '#8c1020', 0, HY - .105, -.257, { arc: PI * .8, rz: PI * 1.1 }), sym(s => cyl(0, .035, .085, '#3fc1ff', s * .1, HY + .145, -.225, { sz: .4, rx: .55, n: 10 })), cyl(.075, .085, .13, '#7a3df0', .07, HY + .32, 0, { rz: -.22 }), cyl(.14, .14, .018, '#7a3df0', .056, HY + .26, 0, { rz: -.22 }), ball(.035, '#ffd93b', .09, HY + .42, 0));
    p.chest.push(flute(rev([[.1, .4], [.2, .43], [.265, .4], [.2, .37], [.1, .36]].reverse(), WHITE, 0, 0, 0, { n: 60, r: .9 }), 12, .06), flute(rev([[.1, .36], [.19, .375], [.245, .345], [.18, .325], [.1, .33]].reverse(), '#ff3d6e', 0, 0, 0, { n: 60 }), 12, .06), [.06, .18, .29].map((y, i) => ball(.04, cols[i], 0, y, -.18, { r: .95 })));
    p.hips.push([[.14, -.02, -.14], [-.13, -.05, -.145], [.15, -.03, .13], [-.12, 0, .155]].map(([x, y, z]) => ball(.036, '#ffd93b', x, y, z, { n: 10 }))); } },
  astro: { skin: '#f5f7fb', top: '#f1f4fa', pants: '#f1f4fa', shoe: '#3f6fd8', glove: '#3f6fd8', sleeve: '#f1f4fa', hand: '#8390a6', cuff: '#ff8a2a', armR: .098, legR: .115, back: .37, eye: { x: .085, z: -.318, r: .055, white: '#ffffff', tall: 1.5, glow2: 1 }, make(p) {
    p.head.push(ball(.3, '#f5f7fb', 0, HY + .01, .015, { n: 28 }), ball(.24, '#182742', 0, HY, -.12, { sx: 1.0, sy: .8, sz: .92, r: .08, m: .4, n: 28 }), ringg(.222, .026, '#ff8a2a', 0, HY, -.175, { sy: .84, n: 40, r: .4 }), sym(s => [cyl(.075, .075, .06, '#3f6fd8', s * .3, HY, .02, { rz: PI / 2 })]), cyl(.01, .01, .13, '#9fb0c8', .27, HY + .17, .05), ball(.025, '#ff4a3a', .27, HY + .245, .05, { e: 1 }), ball(.04, '#bcd6ff', -.1, HY + .11, -.3, { sx: 1.5, sy: .5, sz: .2, rz: .5, e: .5 }), ringg(.2, .035, '#c9d2e0', 0, .02, 0, { rx: PI / 2 }));
    p.chest.push(torso('#f1f4fa', { fat: 1.12 }), box(.24, .15, .07, '#c9d2e0', 0, .17, -.195, { b: .02 }), [['#ff4a3a', -.07], ['#4dff88', 0], ['#ffd84a', .07]].map(([c, x]) => ball(.02, c, x, .2, -.233, { e: .8, n: 10 })), box(.17, .035, .02, '#3f6fd8', 0, .14, -.229, { b: .006 }), box(.38, .42, .15, '#dfe5ef', 0, .2, .235, { b: .05 }), sym(s => cyl(.05, .07, .06, '#8390a6', s * .1, -.04, .245)), sym(s => box(.08, .055, .012, s > 0 ? '#ff4a3a' : '#3f6fd8', s * .125, .31, -.175, { b: .004, rx: -.25 })));
    p.hips.push(ringg(.21, .03, '#3f6fd8', 0, .05, 0, { rx: PI / 2, sy: .9 })); } },
  ghost: { det: .64, shell: 1, back: .3, skin: '#eef2ff', top: '#eef2ff', pants: '#eef2ff', shin: '#3b3f63', shoe: '#ff6b8b', glove: '#eef2ff', sleeve: '#eef2ff', hand: '#e6ebff', cuff: '#cfd8f7', eye: { x: .095, z: -.232, r: .072, white: '#161a33', iris: '#161a33', tall: 1.45 }, make(p) {
    const sheet = flute(rev([[0, .93], [.17, .885], [.265, .75], [.28, .58], [.25, .42], [.27, .28], [.29, .05], [.325, -.15], [.375, -.36], [.36, -.365], [.27, -.05], [0, .1]].reverse(), ['#eef2ff', '#eef2ff'], 0, 0, 0, { n: 72, seg: 40, r: .85 }), 9, y => clamp(.42 - y, 0, .8) * .13); p.skirt.push(sheet[0]); p.chest.push(sheet[1]);
    p.head.push(ball(.055, '#161a33', 0, HY - .105, -.252, { sy: 1.15, sz: .35 }), cheeks('#ffb3cf', .17, -.06).map(g => g.translate(0, 0, -.01)), limb(.05, .012, .08, '#eef2ff', .02, HY + .25, 0, { rz: 3.5 })); } },
  cone: { det: 0.72, shell: 1, back: .27, skin: '#ff7a2f', top: '#ff7a2f', pants: '#33333f', shoe: '#ffffff', glove: '#33333f', sleeve: ['#ff7a2f', '#ffffff', '#ff7a2f'], hand: '#33333f', cuff: '#d8ff3a', eye: { x: .088, z: -.196, r: .076 }, make(p) {
    p.chest.push(rev([[.36, -.06], [.31, .08], [.272, .24], [.226, .44], [.18, .64], [.134, .84], [.1, .98], [.07, 1.02], [0, 1.025]], ['#ff7a2f', '#ff7a2f', '#fbfbfd', '#ff7a2f', '#ff7a2f', '#ff7a2f', '#fbfbfd', '#ff7a2f'], 0, 0, 0, { n: 34, seg: 32, r: .5 }), box(.76, .07, .7, '#e8641a', 0, -.08, 0, { b: .03, r: .5 }), cyl(.055, .055, .02, '#3a1a08', 0, 1.02, 0));
    p.head.push(ringg(.055, .013, '#7a2a08', 0, HY - .1, -.224, { arc: PI * .8, rz: PI * 1.1, rx: .2 }), sym(s => pill(.016, .06, '#7a2a08', s * .09, HY + .125, -.17, { rz: PI / 2 + s * .35 })), sym(s => ball(.036, '#ffb07a', s * .15, HY - .085, -.165, { sz: .4, ry: -s * .7 }))); } },
  frog: { skin: '#79c94f', top: '#5b3fb8', pants: '#79c94f', shoe: '#5fae3a', web: 1, glove: '#79c94f', sleeve: '#5b3fb8', forearm: '#79c94f', fsleeve: ['#79c94f', '#5b3fb8'], hand: '#79c94f', tip: '#b7ec7a', cuff: '#fbfbfd', back: .3, eye: { x: .135, z: -.152, r: .088, iris: INK, y: .22 }, make(p) {
    const G = '#79c94f';
    p.head.push(ball(HR, G, 0, HY - .01, 0, { sx: 1.18, sy: .82, n: 28, r: .4 }), sym(s => ball(.108, G, s * .135, HY + .21, -.07, { r: .4 })), ball(.24, '#d8f2a6', 0, HY - .085, -.055, { sx: 1.18, sy: .55, sz: .98, n: 22 }), ringg(.2, .013, '#2f5c1c', 0, HY + .03, -.215, { arc: PI * .74, rz: PI * 1.13, rx: .5, sy: .62, n: 28 }), sym(s => [ball(.012, '#2f5c1c', s * .03, HY + .045, -.272, { n: 8 }), ball(.045, '#ff9f8f', s * .235, HY - .03, -.165, { sz: .4, ry: -s * .85 })]),
      cyl(.125, .115, .07, GOLD, 0, HY + .27, .04, { m: 1, r: .25, n: 24 }), [0, 1, 2, 3, 4].map(i => { const a = i * TAU / 5 + PI; return [cyl(0, .042, .1, GOLD, sin(a) * .105, HY + .35, .04 + cos(a) * .105, { m: 1, r: .25, n: 8 }), ball(.019, i % 2 ? '#ff3d6e' : '#3fa7ff', sin(a) * .11, HY + .41, .04 + cos(a) * .11, { r: .15, n: 10 })]; }));
    p.chest.push(ringg(.165, .058, WHITE, 0, .37, 0, { rx: PI / 2, r: .95 }), [0, 1, 2, 3, 4, 5, 6].map(i => ball(.014, INK, sin(i * .9) * .2, .385, cos(i * .9) * .2, { n: 6 })), ball(.035, GOLD, 0, .345, -.215, { m: 1, r: .25 }), [.08, .17, .26].map(y => ball(.017, GOLD, 0, y, -.18, { m: 1, r: .3, n: 8 })));
    p.cape = '#c61f3a'; } },
  devil: { skin: '#e5383b', top: '#e5383b', pants: '#2a1018', shoe: '#1d0c12', glove: '#e5383b', sleeve: '#e5383b', hand: '#e5383b', claw: '#241016', cuff: '#1d0c12', spikecuff: 1, eye: { white: '#ffe97a', iris: '#3a0508', lid: '#c4262c', tall: 1.1 }, make(p) {
    const R = '#e5383b';
    p.head.push(skull(R), sym(s => [limb(.062, .05, .09, '#f6e7c8', s * .15, HY + .2, -.03, { rz: s * 2.4 }), limb(.05, .008, .15, '#f6e7c8', s * .212, HY + .27, -.03, { rz: s * 3.35 }), limb(.06, .012, .16, R, s * .24, HY + .0, 0, { rz: s * 2.05, sz: .5 })]), brows('#2a1018', .12, .42, .11), nose('#c4262c', .036, -.05), ball(.09, '#3a0508', 0, HY - .125, -.195, { sx: 1.2, sy: .5, sz: .62 }), [-.066, -.033, 0, .033, .066].map(x => cyl(.016, .002, .04, WHITE, x, HY - .108 + abs(x) * .15, -.246, { n: 6 })), limb(.045, .006, .11, '#2a1018', 0, HY - .2, -.18, { rx: .35 }));
    p.chest.push(belly('#ee5a55', .13, .186, .215), ringg(.13, .025, '#1d0c12', 0, .385, 0, { rx: PI / 2 }), [-1, 0, 1].map(i => cyl(0, .018, .05, '#d5d9e2', sin(i * .5) * .155, .385, -cos(i * .5) * .155, { rx: -PI / 2, m: 1, r: .3, n: 8 })));
    const pts = [[0, 0, .1], [0, -.05, .22], [0, -.02, .33], [0, .1, .4], [0, .24, .4]]; p.tail = pts.slice(1).map((b, i) => { const a = pts[i], dy = b[1] - a[1], dz = b[2] - a[2]; return limb(.042 - i * .004, .038 - i * .004, hypot(dy, dz), R, ...a, { rx: atan2(-dz, -dy) }); }); p.tail.push(cyl(0, .075, .13, '#1d0c12', 0, .33, .4, { sz: .4, n: 14 })); } },
  gold: { skin: GOLD, top: '#ffc42e', pants: '#d9961a', shoe: '#ffd766', glove: '#ffd766', sleeve: '#ffc42e', hand: '#ffce45', cuff: '#e0a01e', fin: { r: .24, m: 1, e: .1 }, eye: { white: '#fff6cf', iris: '#7a4a05' }, make(p) {
    p.head.push(skull(GOLD), ears(GOLD), cyl(.185, .175, .24, '#ffb61e', 0, HY + .33, 0, { n: 28 }), cyl(.3, .3, .025, '#ffb61e', 0, HY + .205, 0, { n: 32 }), ringg(.18, .02, '#fff0a8', 0, HY + .235, 0, { rx: PI / 2 }), gem(.055, '#7df3ff', 0, HY + .29, -.19, { e: .7 }), ringg(.09, .013, '#fff0a8', .1, HY + .01, -.27, { ry: -.2 }), limb(.007, .007, .2, '#fff0a8', .19, HY - .02, -.21), nose('#ffb61e'), smile('#8a5200', -.12, .065, .013), brows('#b87408'), sym(s => limb(.02, .006, .1, '#7a4a05', s * .012, HY - .092, -.262, { rz: s * 1.95, ry: s * .4 })));
    p.chest.push(ringg(.14, .018, '#fff0a8', 0, .33, -.05, { rx: PI / 2 - .75, n: 30 }), puck(.075, .03, '#ffe07a', 0, .17, -.195, {}), ringg(.026, .009, '#8a5200', 0, .188, -.213, { arc: PI * 1.5, rz: 0 }), ringg(.026, .009, '#8a5200', 0, .15, -.213, { arc: PI * 1.5, rz: PI }), box(.009, .115, .008, '#8a5200', 0, .169, -.214, { b: .002 }), sym(s => gem(.03, '#7df3ff', s * .1, .06, -.19, { e: .7 })));
    p.hips.push(ringg(.195, .022, '#fff0a8', 0, .055, 0, { rx: PI / 2, sy: .86 })); } },
  landlord: { own: 1, det: .76, skin: '#d98a72', top: '#262a3a', pants: '#1f2230', shoe: '#0e0e13', big: 1, legR: .135, armR: .125, glove: '#d98a72', sleeve: '#262a3a', cuff: '#f4f1e8', back: .42, backY: .4, tailAt: [-.29, .03, -.12], dim: { ua: .34, fa: .31, shx: .46, shy: .56, hpx: .16, neck: .68, head: .8, fist: 2.0, reach: 0 },
    eye: { x: .098, z: -.236, r: .09, white: '#c80000', iris: '#140000', pr: .56, tall: .95, glow3: 1 }, make(p) {
      const F = '#d98a72', MO = '#8a3f14', SUIT = '#262a3a', LINE = '#6f7894', suit = rev([[0, -.17], [.24, -.16], [.35, -.05], [.405, .1], [.415, .28], [.44, .47], [.37, .63], [.2, .715], [0, .73]], SUIT, 0, 0, 0, { sz: .82, n: 64, seg: 22, r: .75 });
      for (const g of suit) { const k = g.attributes.color, l = new THREE.Color(LINE), column = k.count / seg(64); for (let i = 0; i < k.count; i++) if (Math.floor(i / column) % 4 === 2) k.setXYZ(i, l.r, l.g, l.b); } // chalk stripes, one column in four
      p.chest.push(suit, ball(.1, '#f4f1e8', 0, .45, -.2, { sx: 1.75, sy: 2.7, sz: 1.72, n: 22 }), ball(.1, '#f4f1e8', 0, -.03, -.2, { sx: .95, sy: .85, sz: 1.32, n: 14 }),
        limb(.05, .075, .36, '#d3202e', 0, .56, -.355, { sz: .4, rx: .06, r: .4 }), limb(.075, .012, .06, '#d3202e', 0, .2, -.377, { sz: .4, r: .4 }), ball(.05, '#a81522', 0, .6, -.345, { sz: .7, sy: .8 }),
        sym(s => [limb(.1, .02, .4, '#3a4058', s * .13, .6, -.29, { rz: -s * .22, rx: .14, sz: .35, r: .35 }), limb(.05, .03, .12, '#f4f1e8', s * .03, .68, -.27, { rz: s * .9, sz: .5 }), ball(.15, SUIT, s * .41, .56, 0, { sy: .8, n: 18, r: .75 }), [0, 1, 2].map(i => limb(.006, .003, .1, '#191c2a', s * .03, .13 - i * .012, -.35, { rz: s * (1.15 + i * .35), ry: s * -.25, n: 6 }))]),
        ball(.032, GOLD, 0, .13, -.352, { m: 1, r: .25, sz: .6 }), box(.1, .05, .02, '#d3202e', -.25, .45, -.3, { ry: .62, rz: .1 }), ringg(.17, .05, F, 0, .7, 0, { rx: PI / 2 }));
      p.hips.push(ball(.3, '#1f2230', 0, 0, 0, { sy: .85, sz: .9, n: 24 }), ringg(.315, .034, '#120d0a', 0, .07, 0, { rx: PI / 2, sy: .9, n: 30 }), box(.13, .1, .04, GOLD, 0, .07, -.3, { m: 1, r: .25 }));
      p.head.push(skull(F, { sx: 1.08, sy: 1 }), ears('#c97760'), sym(s => [ball(.13, F, s * .15, HY - .14, -.1), ball(.045, '#c4543f', s * .19, HY - .06, -.2, { sz: .4 }), pill(.034, .12, '#5c2609', s * .105, HY + .115, -.25, { rz: PI / 2 + s * .5, ry: -s * .3, r: .9 }),
        limb(.095, .068, .16, MO, s * .03, HY - .085, -.285, { rz: s * 1.25, ry: s * .3, r: .85 }), limb(.068, .05, .13, MO, s * .175, HY - .135, -.24, { rz: s * 1.75, ry: s * .45, r: .85 }), limb(.05, .012, .13, MO, s * .285, HY - .11, -.18, { rz: s * 2.75, r: .85 })]),
        ball(.062, '#c4543f', 0, HY - .035, -.31, { n: 14 }), ball(.1, '#2a0a0c', 0, HY - .19, -.185, { sy: .55, sz: .85 }), [-.045, 0, .045].map((x, i) => box(.036, .035, .02, i === 2 ? GOLD : '#f3ecd8', x, HY - .172, -.27, { m: i === 2 ? .9 : 0 })), ball(.15, F, 0, HY - .24, -.08, { sy: .7 }),
        ringg(.1, .014, GOLD, .1, HY + .005, -.272, { ry: -.25, m: 1, r: .2, n: 26 }), limb(.006, .006, .26, GOLD, .2, HY - .02, -.24, { rz: .12, rx: -.12, m: 1, n: 6 }),
        rev([[.15, 0], [.152, .05], [.14, .11], [.09, .155], [0, .165]], '#14151d', .05, HY + .235, 0, { rz: -.16, r: .6 }), rev([[.12, -.015], [.2, .0], [.225, .025], [.2, .018], [.14, .012]], '#14151d', .05, HY + .235, 0, { rz: -.16, raw: 1, r: .6 }), ringg(.153, .014, '#a81522', .053, HY + .26, 0, { rx: PI / 2, ry: .16 }));
      const key = a => [cyl(.009, .009, .13, '#d8b04a', sin(a) * .15, -cos(a) * .15 - .06, a * .03, { rz: a, m: 1, r: .3, n: 6 }), ringg(.026, .009, '#d8b04a', sin(a) * .1, -cos(a) * .1 - .06, a * .03, { m: 1, r: .3, n: 10 }), box(.035, .035, .008, '#d8b04a', sin(a) * .2 + cos(a) * .015, -cos(a) * .2 - .06 + sin(a) * .015, a * .03, { rz: a, m: 1, r: .3 })];
      p.tail = [ringg(.1, .013, '#cfd5de', 0, -.06, 0, { m: 1, r: .25 }), [-1, -.5, 0, .5, 1].map(key)];
      const fan = [-.6, -.3, 0, .3, .6]; p.extra = fan.map((a, i) => { const g = [box(.13, .3, .008, i % 2 ? '#5fbf6a' : '#48a556', 0, .2, i * .012, { flat: 1 }), ball(.035, '#d8f0c8', 0, .22, i * .012, { sz: .25 })]; return place(g, 0, 0, 0, { rz: a }); }); },
    grip(s, D) { if (s < 0) return; // the notice: curled at both ends, readable from either face
      const y = -D.fa - .16, out = [box(.4, .34, .012, '#fff3cf', 0, y - .12, 0, { flat: 1, r: .9 }), [0, -.3].map(q => cyl(.03, .03, .42, '#f1dfae', 0, y + .05 + q, 0, { rz: PI / 2, n: 10, r: .9 }))];
      const font = { R: 'e99ea99', E: 'f88e88f', N: '9ddbb99', T: 'f666666', D: 'e99999e', U: '9999996' }; // 4-bit rows
      ['RENT', 'DUE'].forEach((word, row) => [...word].forEach((ch, i) => [...font[ch]].forEach((bits, j) => { for (let b = 0; b < 4; b++) if (parseInt(bits, 16) & 8 >> b) for (const z of [-1, 1]) out.push(kitBox(.0165, .0135, .004, '#c4141f', z * ((i - (word.length - 1) / 2) * .088 + (b - 1.5) * .0165), y + .003 - row * .108 - j * .0135, z * .008, { flat: 1 })); })));
      return place(out.flat(9), 0, 0, -.06, { rx: .25 }); } },
};

// ---------------------------------------------------------------- body geometry
const UA = .235, FA = .22, TH = .345, SH = .345, HIP = .76, SHX = .238, SHY = .325, HPX = .105;
const small = (c, s) => [ball(.072, c, 0, -.068, -.003, { sx: .97, sy: 1.02, sz: .86, n: 15 }), [-.045, -.015, .015, .045].map((x, i) => limb(.026, .023, .042, c, x, -.125 + abs(x) * .25, -.012, { rx: .55, n: 10 })), limb(.03, .025, .05, c, -s * .058, -.05, -.03, { rx: .7, rz: -s * .5, n: 10 })];
function shoe(w, c) {
  if (w.web) return [ball(.075, c, 0, -.355, 0, {}), ball(.14, c, 0, -.4, -.07, { sx: 1.0, sy: .2, sz: 1.05 }), [-1, 0, 1].map(i => limb(.03, .034, .1, c, i * .05, -.394, -.09, { rx: PI / 2, ry: -i * .32, sy: 1 }))];
  if (w.bot) return [box(.19, .12, .3, c, 0, -.365, -.05, { b: .04 }), box(.21, .04, .33, '#5b6672', 0, -.405, -.055, { b: .015 })];
  const k = w.big ? 1.35 : 1, sole = w.paw ? c : w.shoe === '#ffffff' || w.shoe === '#fff3df' ? '#ff7a2f' : '#f4f4f7';
  return [ball(.1, c, 0, -.355, -.045 * k, { sx: .95 * k, sy: .62, sz: 1.5 * k, n: 18 }), ball(.082, c, 0, -.335, .01), !w.paw && ball(.1, sole, 0, -.392, -.045 * k, { sx: .98 * k, sy: .33, sz: 1.54 * k, n: 18 }), !w.paw && !w.big && [0, 1].map(i => pill(.009, .05, sole, 0, -.3 - i * .007, -.1 - i * .035, { rz: PI / 2 }))];
}
const bodyCache = [];
function bodyParts(i) {
  if (bodyCache[i]) return bodyCache[i];
  const kind = (SKINS[i] || LANDLORD).k, w = W[kind], old = det; det = w.det || .66;
  const p = { chest: [], hips: [], head: [], skirt: [] }, D = { ua: UA, fa: FA, shx: SHX + (w.shell ? .035 : 0), shy: SHY, hpx: HPX, neck: .4, head: w.shell ? 1 : 1.1, fist: 1.22, reach: .34, ...w.dim }, aR = w.armR || .078, lR = w.legR || .1, fur = w.fur ? { r: .95 } : {};
  w.make(p);
  if (!w.shell && !w.bot && !w.own && kind !== 'cactus' && kind !== 'astro') p.chest.push(torso(w.top, fur), ringg(.198, .024, list(w.top)[0], 0, -.035, 0, { rx: PI / 2, sy: .86, n: 28, ...fur }));
  if (!w.bot && !w.own) p.hips.push(ball(.198, w.pants, 0, 0, 0, { sy: .85, sz: .88, n: 20, ...fur }));
  const e = w.eye, ey = eyes(e).map((g, k) => e.patch && k === 0 ? null : g).flat().filter(Boolean);
  if (e.glow) ey.forEach((g, k) => k % 3 && finish(g, { r: .3, m: 0, e: 1.4 }));
  if (e.glow2) ey.forEach(g => finish(g, { r: .3, m: 0, e: .55 }));
  if (e.glow3) ey.forEach((g, k) => finish(g, { r: .3, m: 0, e: k % 3 === 1 ? .45 : k % 3 ? .9 : 1.5 }));
  const spikes = (r, len) => w.spike ? [0, 1, 2, 3, 4, 5, 6].map(k => spine(k * 2.4, -len * (.1 + k * .13), r * .95, .055)) : [];
  const glove = w.glove || w.skin, fore = w.forearm || w.sleeve;
  const g = { chest: p.chest, hips: p.hips, head: p.head.length ? p.head : null, eyes: ey, tail: p.tail, cape: p.cape,
    ua: s => [limb(aR * 1.12, aR * .92, D.ua, w.sleeve, 0, 0, 0, fur), spikes(aR, D.ua)],
    fa: s => [limb(aR * .96, aR * .88, D.fa * .9, fore, 0, 0, 0, fur), cuff(w.cuff, aR * .98, .055).map(h => h.translate(0, -D.fa, 0)), small(glove, s).flat(9).map(h => h.scale(D.fist, D.fist * .943, D.fist).translate(0, -D.fa + .02, 0)), spikes(aR * .85, D.fa), w.grip && w.grip(s, D)],
    th: s => [limb(lR * 1.24, lR * .93, TH, w.thigh || w.pants, 0, 0, 0, fur), spikes(lR, TH)],
    sh: s => w.peg && s < 0 ? [limb(lR * .9, lR * .8, .1, w.pants), cyl(.05, .034, .3, '#a8713c', 0, -.27, 0, { r: .8 }), ringg(.055, .014, GOLD, 0, -.13, 0, { rx: PI / 2, m: 1, r: .3 }), ball(.04, '#7a4d24', 0, -.4, 0, { sy: .6 })] : [limb(lR * .85, lR * .82, min(SH - .03, .408 - lR * .82), w.shin || w.pants, 0, 0, 0, fur), spikes(lR * .85, SH * .8), shoe(w, w.shoe)] };
  const done = (v, f) => { const m = prune(merge(v.flat(9).filter(Boolean))); if (f) shade(m, f); return w.fin ? finish(m, w.fin) : m; };
  const two = f => [done(f(1)), done(f(-1))];
  let cape = null;
  if (g.cape) { cape = flute(rev([[.1, .02], [.2, -.03], [.26, -.25], [.32, -.55], [.36, -.8]].reverse(), g.cape, 0, 0, 0, { n: 40, seg: 14, r: .8 }), 8, y => max(0, -y) * .1); // half cone, closed by a white hem
    cape = merge([each(cape, (q, n, k) => { if (q.getZ(k) < -.02) q.setZ(k, -.02 + (q.getZ(k) + .02) * -.55); }), ringg(.355, .03, WHITE, 0, -.8, -.02, { rx: PI / 2, arc: PI, r: .95 })].flat(9)); }
  const chestShade = w.shell || w.own ? (x, y) => mix(.72, 1, ease((y + .12) / .3)) : (x, y, z) => mix(.76, 1, ease((y + .1) / .22)) * mix(1, .72, ease((y - .33) / .08) * (hypot(x, z) < .2 ? 1 : .3));
  const out = { w, D, chest: done(g.chest, chestShade), skirt: p.skirt.length ? done(p.skirt, w.shell ? chestShade : null) : null, extra: p.extra && done(p.extra), hips: done(g.hips, (x, y) => mix(1, .78, ease(y / .07))), head: g.head && done(g.head, w.shell ? null : (x, y) => mix(.76, 1, ease((y + .03) / .17))), eyes: prune(merge(ey)), eyeY: HY + (e.y ?? .01) - (e.y ? .01 : 0), tail: g.tail && done(g.tail), cape, ua: two(g.ua), fa: two(g.fa), th: two(g.th), sh: two(g.sh) };
  det = old; return bodyCache[i] = out;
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

let santa; // one hat for everybody, as wide as 1
function hat(g) {
  santa ||= merge([kitLathe([[.46, 0], [.4, .3], [.27, .62], [.13, .9], [0, .98]], '#d8202c'), kitRing(.45, .1, '#fffaf0', 0, .04, 0, { rx: Math.PI / 2 }), kitBall(.14, '#fffaf0', 0, 1, 0)]);
  g.computeBoundingBox(); const b = g.boundingBox, w = Math.min(b.max.x - b.min.x, b.max.z - b.min.z) * .8, m = new THREE.Mesh(santa, kitMaterial); m.scale.setScalar(w); m.position.set((b.min.x + b.max.x) / 2, b.max.y - w * .3, (b.min.z + b.max.z) / 2 + w * .05); m.rotation.set(.12, 0, -.2); m.castShadow = true; return m;
}

export class Character {
  constructor(skinIndex = 0) {
    const g = this.parts = bodyParts(skinIndex), mesh = (geo, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, kitMaterial); m.castShadow = true; m.receiveShadow = true; m.position.set(x, y, z); parent.add(m); return m; };
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    mesh(g.hips, this.body); this.chest = mesh(g.chest, this.body, 0, .08, 0);
    this.head = new THREE.Group(); this.head.position.y = g.D.neck; this.head.scale.setScalar(g.D.head); this.chest.add(this.head); if (g.head) { mesh(g.head, this.head); if (XMAS) this.head.add(this.hat = hat(g.head)); }
    this.eyes = mesh(g.eyes, this.head, 0, g.eyeY, 0); this.eyes.castShadow = false;
    this.tail = g.tail ? mesh(g.tail, this.body, ...(g.w.tailAt || [0, .02, .12])) : g.cape ? mesh(g.cape, this.chest, 0, .36, .1) : null;
    this.back = new THREE.Group(); this.back.position.set(0, g.w.backY || .2, g.w.back || .2); this.chest.add(this.back);
    this.arm = [0, 1].map(i => { const s = i ? -1 : 1, u = mesh(g.ua[i], this.chest, s * g.D.shx, g.D.shy, 0); return [u, mesh(g.fa[i], u, 0, -g.D.ua, 0)]; });
    this.leg = [0, 1].map(i => { const s = i ? -1 : 1, u = mesh(g.th[i], this.body, s * g.D.hpx, -.02, 0); return [u, mesh(g.sh[i], u, 0, -TH, 0)]; });
    if (g.skirt) { const s = g.skirt, c = new THREE.BufferGeometry(); for (const k in s.attributes) c.setAttribute(k, k === 'position' || k === 'normal' ? s.attributes[k].clone() : s.attributes[k]); c.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); this.skirt = mesh(c, this.body); }
    this.cur = new Float32Array(B.n); this.from = new Float32Array(B.n); this.to = new Float32Array(B.n);
    this.was = ''; this.time = this.phase = this.cyc = this.dip = this.dipV = this.lag = 0; this.mixT = 1; this.poseT = 0; this.vy = 0; this.seed = (+skinIndex || 0) * 1.7 + 1; this.eye = 1;
  }
  stride(v) { return strideLen(v); }
  update(dt, s) {
    dt = min(dt, .1); const v = s.speed || 0, vy = s.vy || 0, pose = s.pose || 'ground', side = s.side || 1; this.time += dt; this.poseT += dt;
    if (pose !== this.was || pose === 'wallrun' && side !== this.wall) { if (this.was) { this.from.set(this.cur); this.mixT = 0; } this.wall = side; if (pose === 'ground' && this.was === 'air') this.dipV -= clamp(-this.vy * .22, .3, 2.6); this.was = pose; this.poseT = 0; }
    this.vy = vy; this.phase = (this.phase + dt * v / this.stride(v)) % 1; this.cyc = (this.cyc + dt * (.35 + abs(vy) * .5)) % 1;
    this.dipV += (-this.dip * 190 - this.dipV * 17) * dt; this.dip = clamp(this.dip + this.dipV * dt, -.26, .08);
    const o = this.to.fill(0), t = this.time + this.seed, T = this.poseT; this[pose] ? this[pose](o, v, vy, side, t, T) : this.ground(o, v, vy, side, t, T);
    this.mixT = min(1, this.mixT + dt / (pose === 'stun' || pose === 'dash' ? .09 : .17)); const k = ease(this.mixT), c = this.cur;
    for (let i = 0; i < B.n; i++) c[i] = mix(this.from[i], o[i], k); if (this.mixT === 1) c.set(o);
    const b = this.body, D = this.parts.D, rigid = this.parts.w.shell ? 0 : 1;
    b.position.set(-sin(c[B.r]) * c[B.y] * .8, c[B.y], 0); b.rotation.set(c[B.p], c[B.w], c[B.r], 'YZX');
    this.chest.rotation.set(c[B.cp], c[B.cw], c[B.cr], 'YXZ'); this.head.rotation.set(c[B.hp] * rigid, c[B.hw] * rigid, c[B.hr] * rigid, 'YXZ');
    for (let i = 0; i < 2; i++) { const q = i ? -1 : 1, a = B.arm + i * 4, l = B.leg + i * 4;
      this.arm[i][0].rotation.set(c[a], q * c[a + 2], q * c[a + 1]); const up = ease((c[a] - 1.7) / 1.1); this.arm[i][0].position.y = D.shy + up * D.reach * .22; this.arm[i][0].scale.y = 1 + up * D.reach; // short arms stretch to clear a big head
       this.arm[i][1].rotation.x = c[a + 3];
      this.leg[i][0].rotation.set(c[l], 0, q * c[l + 1]); this.leg[i][1].rotation.x = c[l + 2]; }
    if (this.skirt && (this.dr = (this.dr ?? 1) + dt) > .009) { this.dr = 0; this.drape(c); } // at 240 fps every other frame or so is plenty
    const wide = pose === 'stun' ? 1.28 : pose === 'air' && vy < -9 ? 1.25 : pose === 'dash' ? .7 : 1; this.eye += (wide - this.eye) * min(1, dt * 14);
    const bl = (t * .29) % 1; this.eyes.scale.set(1, this.eye * (bl < .035 && pose !== 'stun' ? .12 + .88 * abs(bl / .0175 - 1) : 1), 1);
    if (this.tail) { const cape = this.parts.cape, want = cape ? clamp(.06 + v * .085 + max(0, -vy) * .07, 0, 1.5) : clamp(v * .035 + vy * -.05, -.6, .9); this.lag += (want - this.lag) * min(1, dt * 8);
      this.tail.rotation.set(cape ? -this.lag * 1 + sin(t * 9) * .03 * min(1, v) - c[B.p] * .6 : -this.lag * .4 + sin(this.phase * TAU * 2) * .12 * min(1, v / 4), sin(v > 1 ? this.phase * TAU : t * 2.2) * (cape ? .06 : .32), 0); }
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
    const bob = cos(ph * 2 - 1.1), sw = cos(ph + 1.25), pitch = -.13 * r - .03 * m, y = mix(.773 + br * .004, .715, m) - .035 * r - bob * mix(.018, .045, r) * m * (this.parts.w.own ? 1.5 : 1) + this.dip;
    o[B.y] = y; o[B.p] = pitch; o[B.w] = sw * .16 * m; o[B.r] = sin(ph + .3) * .05 * m + idle * sin(t * .9) * .018;
    o[B.cp] = -.3 * r - .05 * m + br * .018 * idle + this.dip * 1.2; o[B.cw] = -sw * mix(.2, .5, r) * m + idle * sin(t * .55) * .06; o[B.cr] = -sin(ph + .3) * .09 * m;
    o[B.hp] = .33 * r + bob * .035 * r + idle * sin(t * .8) * .04 - this.dip; o[B.hw] = sw * .34 * r * m + idle * sin(t * .55 + 1) * .28; o[B.hr] = sin(ph) * .03 * m;
    for (const q of [1, -1]) { stepLeg(o, q, this.phase + (q > 0 ? 0 : .5), max(v, .6), m, r, y - .02, pitch, mix(.07, -.03, r));
      const a = -sw * q; setArm(o, q, m * (a * mix(.45, 1.12, r) + mix(.05, -.02, r)) + idle * (.04 + br * .02) + r * .3, mix(.15, .13, m) + (this.parts.w.shell ? .08 : 0) + idle * br * .025, r * -.3 * max(0, a), mix(.28, .5, m) + r * (1.25 + a * .32) + idle * br * .03 - this.dip); }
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
const BIG = 1.4;
export class Landlord extends Character {
  constructor() {
    super('landlord'); const rig = new THREE.Group(); rig.scale.setScalar(BIG); rig.add(this.body); this.root.add(rig);
    this.money = new THREE.Mesh(this.parts.extra, kitMaterial); this.money.position.set(.02, -this.parts.D.fa - .1, -.13); this.money.rotation.x = -1.9; this.money.visible = false; this.arm[1][1].add(this.money);
  }
  stride(v) { return strideLen(v) * 1.25; } // long, slow, heavy steps
  update(dt, s) { this.money.visible = s.pose === 'cheer'; super.update(dt, { ...s, speed: (s.speed || 0) / BIG, vy: (s.vy || 0) / BIG }); }
  ground(o, v, vy, side, t) {
    o.len = this.stride(max(v, .6)); super.ground(o, v, vy, side, t); const m = ease(v / 1.4), r = ease((v - 1.5) / 4), ph = this.phase * TAU, sw = cos(ph + 1.25), idle = 1 - m, br = sin(t * 1.6);
    o[B.r] = sin(ph + .3) * .1 * m; o[B.cp] = -.1 - .16 * r + br * .02 * idle; o[B.cr] = -sin(ph + .3) * .13 * m; o[B.cw] = -sw * .32 * m; o[B.hp] = .02 + .16 * r; o[B.hw] = sw * .22 * m + idle * sin(t * .7) * .35; o[B.hr] = sin(ph) * .06 * m;
    for (const q of [1, -1]) { const a = -sw * q; setArm(o, q, m * a * mix(.55, .95, r) + .12, .34 + .08 * m + idle * br * .03, 0, .38 + r * (.5 + a * .25) + idle * br * .04); }
  }
  dash(o, v, vy, side, t, T) { // legs keep charging, both hands go for the throat
    this.ground(o, max(v, 3.5), vy, side, t); const k = ease(T / .16), g = sin(t * 13) * .09; o[B.cp] = -.38; o[B.cw] *= .3; o[B.hp] = .34;
    for (const q of [1, -1]) setArm(o, q, mix(.6, 1.72, k) + g * q, -.1 + abs(g) * .8, 0, .16 - g * q);
  }
  air(o, v, vy, side, t, T) { super.air(o, v, vy, side, t, T); for (const q of [1, -1]) setArm(o, q, 2.1 + sin(t * 8 + q) * .15, .62, 0, .5); }
  stun(o, v, vy, side, t, T) { // sat down hard, head going round
    const f = ease(T / .3), w = t * 3.4, hop = abs(sin(T * 9)) * .16 * exp(-T * 3.5); o[B.y] = mix(.72, .265, f) + hop; o[B.p] = .14 * f; o[B.cp] = -.12 + sin(w) * .1; o[B.cr] = cos(w) * .13; o[B.hp] = .05 + sin(w + .6) * .26; o[B.hr] = cos(w + .6) * .34; o[B.hw] = sin(w * .5) * .3;
    for (const q of [1, -1]) { setLeg(o, q, 1.38, .32, -.06 - max(0, sin(w * 1.7 + q)) * .16, .12); setArm(o, q, -.12 + sin(w + q) * .1, .52, 0, .22); }
  }
  cheer(o, v, vy, side, t) { // counts it again, shaking with laughter
    const h = abs(sin(t * 7.5)), n = (t * 2.6) % 1, flick = sin(min(1, n * 1.6) * PI); o[B.y] = .735 + h * .025; o[B.cp] = .1 + h * .07; o[B.hp] = .1 + h * .16 + sin(t * .9) * .08; o[B.hr] = sin(t * 2.1) * .1; o[B.cr] = sin(t * 1.9) * .05;
    for (const q of [1, -1]) { const a = acos(clamp((o[B.y] - .1) / .69)); setLeg(o, q, a, .14, -2 * a, a); }
    setArm(o, -1, .4 + h * .05, .2, .5, 1.4); setArm(o, 1, .3 + flick * .35, .2 + flick * .16, .5 - flick * .45, 1.2 + flick * .25);
  }
}

// ---------------------------------------------------------------- first-person arms
const LU = .3, LF = .27, CURL = 9, SPLAY = 10, HN = 11;
const FING = [[-.038, -.098, .046, .046], [-.0125, -.105, .052, .05], [.013, -.101, .048, .047], [.0375, -.09, .037, .038]];
const armCache = [];
function armParts(i) {
  if (armCache[i]) return armCache[i];
  const w = bodyParts(i).w, H = w.hand, tip = w.tip || H, sleeve = w.fsleeve || w.forearm || w.sleeve, fat = w.armR ? 1.12 : 1, Z = { rx: PI / 2 }, fur = w.fur ? { r: .95 } : {}, tipK = w.tip ? 1.3 : 1;
  const done = v => { const m = prune(merge(v.flat(9).filter(Boolean))); return w.fin ? finish(m, w.fin) : m; };
  const old = det; det = .84;
  const side = s => ({
    upper: done([limb(.062 * fat, .054 * fat, LU, w.sleeve, 0, 0, 0, { ...Z, ...fur, n: 20 })]),
    fore: done([limb(.0556 * fat, .0385 * fat, LF - .03, sleeve, 0, 0, 0, { ...Z, ...fur, n: 24 }),
      cuff(w.cuff, .0415 * fat, .046, { rx: -PI / 2, n: 28 }).map(g => g.translate(0, 0, -LF + .056)),
      w.spike && [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => spine(k * 2.4, -.03 - k * .021, .048, .028).map(g => g.rotateX(PI / 2))),
      w.spikecuff && [0, 1, 2, 3, 4, 5].map(k => cyl(0, .009, .028, '#dfe3ea', sin(k * TAU / 6) * .064, cos(k * TAU / 6) * .064, -LF + .03, { rz: -k * TAU / 6, m: 1, r: .25, n: 8 })),
      w.ring && [0, 1, 2].map(k => ball(.0085, GOLD, s * .05, .012, -.17 + k * .026, { m: 1, r: .25, n: 10 })),
      w.bot && [0, 1, 2].map(k => ringg(.052 - k * .003, .005, '#5b6672', 0, 0, -.06 - k * .05, {})),
      w === W.ghost && flute(rev([[.05, .06], [.052, .03], [.062, 0], [.075, -.03], [.07, -.028], [.045, .03]], '#eef2ff', 0, 0, 0, { n: 30, seg: 9, r: .85 }), 7, y => clamp(.03 - y, 0, .1) * 1.2).flat(9).map(g => g.rotateX(PI / 2).translate(0, 0, -LF + .045)),
      w === W.clown && flute(rev([[.04, .012], [.07, .01], [.082, 0], [.07, -.01], [.04, -.012]].reverse(), '#ff3d6e', 0, 0, 0, { n: 40, seg: 8 }), 10, .08).flat(9).map(g => g.rotateX(PI / 2).translate(0, 0, -LF + .03)),
      w === W.astro && [box(.055, .014, .06, '#26324a', 0, .056, -.15, { b: .005 }), box(.042, .006, .042, '#5ff2ff', 0, .064, -.15, { e: .8, b: .002 })]]),
    palm: done([rev([[0, -.112], [.03, -.108], [.044, -.088], [.046, -.05], [.036, -.012], [.03, .012], [0, .03]].map(([x, y]) => [x, y]), H, 0, 0, 0, { rx: PI / 2, sz: .52, n: 22, r: .55, ...fur }),
      ball(.026, H, -s * .025, -.009, -.042, { sz: 1.35, sy: .8, sx: .95 }), ball(.02, H, s * .028, -.009, -.045, { sz: 1.6, sy: .75 }), limb(.029, .02, .06, H, 0, 0, .025, Z),
      FING.map(([x, z]) => ball(.0165, H, s * x, .003, z + .002, { n: 12 })),
      !w.glove || w.fin || w.claw || w.tip ? null : [-1, 0, 1].map(k => pill(.0028, .036, w.cuff, k * .017 * s, .0235, -.062, { rx: PI / 2, ry: k * s * -.08 })),
      w.ring && ringg(.0165, .005, GOLD, s * FING[2][0], .001, FING[2][1] - .014, { m: 1, r: .2 }), w === W.gran && [ringg(.0165, .004, GOLD, s * FING[2][0], .001, FING[2][1] - .014, { m: 1, r: .2 }), gem(.01, '#7df3ff', s * FING[2][0], .022, FING[2][1] - .014, { r: .1 })],
      w === W.robot && box(.05, .012, .05, '#ff5a4f', 0, .023, -.055, { b: .005 })]),
    prox: FING.map(([, , l]) => done([limb(.0165, .0148, l, H, 0, 0, 0, { ...Z, n: 14 })])),
    dist: FING.map(([, , , l]) => { const a = .22, m = l * .5; return done([limb(.0148, .0142, m, H, 0, 0, 0, { ...Z, n: 14 }), limb(.0143, .0125 * tipK, m, tip, 0, 0, -m, { rx: PI / 2 - a, n: 14 }), nail(w, l - .002, a)]); }),
    thumb: [done([limb(.021, .0175, .042, H, 0, 0, 0, { ...Z, n: 14 })]), done([limb(.0175, .0145 * tipK, .036, tip, 0, 0, 0, { ...Z, n: 14 }), nail(w, .036, 0, 1.2)])],
  });
  const out = [side(1), side(-1)]; det = old; return armCache[i] = out;
}
function nail(w, l, a, k = 1) {
  const y = -sin(a) * l * .5;
  if (w.claw) return limb(.0085 * k, .001, .024, w.claw, 0, y + .002, -l - .004, { rx: PI / 2 - .5, r: .3, n: 8 });
  if (!w.glove) return ball(.0092 * k, w.nail || '#ffe9dd', 0, y + .0105 * k, -l - .002, { sy: .35, sz: 1.25, rx: -a - .15, r: .25, n: 10 });
}
const hv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], hm = new THREE.Matrix4(), hq = new THREE.Quaternion();
const XAX = new THREE.Vector3(1, 0, 0), aim = (out, dir, up) => { hv[4].copy(dir).negate().normalize(); hv[5].crossVectors(up, hv[4]).normalize(); hv[6].crossVectors(hv[4], hv[5]); return out.setFromRotationMatrix(hm.makeBasis(hv[5], hv[6], hv[4])); }; // -z along dir, y towards up
// one hand: side, wrist position, finger direction, palm direction (all as for the right hand; mirrored for the left)
const H_ = (o, s, x, y, z, fx, fy, fz, nx, ny, nz, curl, splay = 0) => { const k = s > 0 ? 0 : HN; o[k] = s * x; o[k + 1] = y; o[k + 2] = z; o[k + 3] = s * fx; o[k + 4] = fy; o[k + 5] = fz; o[k + 6] = s * nx; o[k + 7] = ny; o[k + 8] = nz; o[k + 9] = curl; o[k + 10] = splay; };
const HOLD = [.28, -.29, -.41, -.22, .12, -.95, -.1, 1, .05]; // palm up, like a waiter

export class Arms {
  constructor(skinIndex = 0) {
    this.root = new THREE.Group(); const g = armParts(skinIndex), mesh = (geo, par) => { const m = new THREE.Mesh(geo, kitMaterial); m.frustumCulled = false; m.receiveShadow = true; par.add(m); return m; };
    this.side = g.map((p, i) => { const s = i ? -1 : 1, a = { s, upper: mesh(p.upper, this.root), fore: mesh(p.fore, this.root), palm: mesh(p.palm, this.root) }; a.palm.scale.setScalar(1.27);
      a.fing = FING.map(([x, z, l], k) => { const f = mesh(p.prox[k], a.palm), d = mesh(p.dist[k], f); f.position.set(s * x, .002, z); d.position.z = -l; return [f, d]; });
      const t = mesh(p.thumb[0], a.palm), t2 = mesh(p.thumb[1], t); t.position.set(-s * .034, -.008, -.03); t2.position.z = -.042; a.thumb = [t, t2]; return a; });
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
    for (let i = 0; i < 4; i++) { const [p, t] = a.fing[i], u = curl * (1 + (i - 1.5) * .07 * (1 - curl)); p.rotation.set(-u * 1.5 + .06, -s * (i - 1.4) * (.03 + spl * .15) * (1 - curl * .8), 0); t.rotation.x = -u * 1.7 - .08; }
    a.thumb[0].rotation.set(-.15 - curl * .75, s * mix(.55 + spl * .5, .25, curl), s * curl * .5); a.thumb[1].rotation.set(-curl * .35, -s * (.1 + curl * 1.05), 0);
  }
}
