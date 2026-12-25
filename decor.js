// Things on walls, floors and ceilings that nobody can bump into. Each hangs on one box of the building and goes when that box goes.
import * as THREE from 'three';
import { box, ball, cyl, ringg, merge } from './kit.js';
const Q = Math.PI / 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), LOOK = {
  bank: { metal: '#c9a24a', glow: '#ffe9b0', rug: ['#1f4a78', '#e8c35a'], flags: ['#2f9e5a', '#f4e9c8'], duct: '#9fb4c0', pipes: ['#3f86b8', '#c9a24a'] },
  hotel: { metal: '#d8a640', glow: '#ffd9a0', rug: ['#7a1f3a', '#ffcf5a'], flags: ['#e8415a', '#ffd24a'], duct: '#b89868', pipes: ['#c8553a', '#d8a640'] },
  museum: { metal: '#d9b45a', glow: '#fff0cc', rug: ['#8c1c30', '#e0b84a'], flags: ['#8c1c30', '#e8dcc0'], duct: '#d0c8b8', pipes: ['#b8ac98', '#d9b45a'] },
  site: { metal: '#ffc21a', glow: '#fff2c0', rug: ['#2f6f9a', '#dfe8ee'], flags: ['#ff5a2a', '#ffffff'], duct: '#c4ccd2', pipes: ['#e04a2a', '#2f86c8'] },
  casino: { metal: '#ffc23a', glow: '#ff9ae0', rug: ['#3a1470', '#ffc23a'], flags: ['#ff4fa0', '#38d8ff'], duct: '#6a3a8a', pipes: ['#e0359a', '#ffc23a'] },
  zoo: { metal: '#c98a3a', glow: '#fff0b8', rug: ['#e8783a', '#ffe9a8'], flags: ['#ff7a3a', '#3fb8e0', '#ffd23a'], duct: '#a8b89a', pipes: ['#4aa85a', '#c98a3a'] },
  toys: { metal: '#e8b84a', glow: '#fff0c0', rug: ['#c8283c', '#fff4e4'], flags: ['#e5344a', '#3aa85a', '#ffd23a', '#fff8ee'], duct: '#9fd0d8', pipes: ['#e5344a', '#3aa85a'] },
};
const paper = (n, c) => Array.from({ length: n }, () => box(.21, .006, .3, c[rnd(c.length) | 0], rnd(.8, -.8), rnd(.012, .004), rnd(.8, -.8), { flat: true, ry: rnd(6), r: .9 }));
const goose = [cyl(.27, .27, .05, '#6b3f22', 0, 0, .025, { rx: Q, r: .5 }), cyl(.22, .22, .02, '#a86a38', 0, 0, .055, { rx: Q }), cyl(.07, .1, .34, '#f4f1ea', 0, .05, .16, { rx: 1.05 }), ball(.12, '#fbf9f4', 0, .16, .33), cyl(.018, .06, .17, '#ff9a2a', 0, .13, .47, { rx: Q }), ball(.02, '#16121c', .075, .2, .41, { r: .2 }), ball(.02, '#16121c', -.075, .2, .41, { r: .2 }), box(.2, .06, .015, '#e0b84a', 0, -.2, .07, { m: .8, r: .3 })];
// where: wall, floor or ceil. share: how many of the free spots get one. y: height above the middle of the wall
function things(L) {
  const c = ['#d8453a', '#3f86c8', '#e8b83a', '#4aa86a', '#8a5ac0', '#e8dcc0'], flags = Array.from({ length: 6 }, (_, i) => cyl(.001, .13, .26, L.flags[i % L.flags.length], -.83 + i * .333, -.2 - Math.sin((i + .5) / 6 * Math.PI) * .14, 0, { rx: Math.PI, n: 3, sz: .12 }));
  return [
    { where: 'wall', share: .2, y: .35, g: [box(.14, .3, .04, L.metal, 0, 0, .02, { m: .7, r: .35 }), box(.04, .04, .16, L.metal, 0, -.06, .1, { m: .7, r: .35 }), cyl(.13, .08, .2, L.glow, 0, .06, .19, { e: 3 })] },
    { where: 'wall', share: .05, y: .75, g: [cyl(.27, .27, .06, '#241a2c', 0, 0, .03, { rx: Q }), cyl(.23, .23, .01, '#fff8e6', 0, 0, .065, { rx: Q }), box(.025, .17, .01, '#241a2c', .03, .06, .075, { rz: -.5, flat: true }), box(.02, .12, .01, '#d8352a', -.05, 0, .075, { rz: 1.4, flat: true })] },
    { where: 'wall', share: .06, y: .5, g: goose },
    { where: 'wall', share: .07, y: .25, g: [box(1.1, .05, .24, '#8a5a34', 0, 0, .12), box(1.1, .05, .24, '#8a5a34', 0, .5, .12), ...Array.from({ length: 16 }, (_, i) => { const h = rnd(.34, .24); return box(.05, h, .17, c[rnd(6) | 0], -.46 + (i % 8) * .075 + (i > 7 ? .3 : 0), .03 + h / 2 + (i > 7 ? .5 : 0), .11, { flat: true }); })] },
    { where: 'wall', share: .07, y: -.55, g: [box(.3, .62, .03, '#fff4e0', 0, 0, .015), cyl(.085, .085, .4, '#e0301f', 0, -.02, .12, { r: .3 }), ball(.085, '#e0301f', 0, .18, .12, { r: .3 }), cyl(.03, .03, .1, '#1c1820', 0, .26, .12), cyl(.018, .018, .3, '#1c1820', .1, .1, .13, { rz: .25 })] },
    { where: 'wall', share: .06, y: 1.15, g: [box(.9, .42, .04, '#7d868e', 0, 0, .02), ...[0, 1, 2, 3, 4].map(i => box(.8, .035, .05, '#c3ccd2', 0, -.14 + i * .07, .045, { flat: true, rx: .5 }))] },
    { where: 'floor', share: .05, g: [box(1.86, .02, 1.5, L.rug[1], 0, .01, 0, { flat: true, r: 1 }), box(1.62, .024, 1.26, L.rug[0], 0, .012, 0, { flat: true, r: 1 }), box(.9, .028, .6, L.rug[1], 0, .013, 0, { flat: true, r: 1 }), box(.72, .032, .42, L.rug[0], 0, .014, 0, { flat: true, r: 1 })] },
    { where: 'floor', share: .1, g: paper(5, ['#fffdf4', '#f1ead6', '#dfe9f2']) }, { where: 'floor', share: .05, g: paper(9, ['#6fc46a', '#8ed884']).map(g => g.scale(.6, 1, .5)) },
    { where: 'row', share: .34, y: -.2, g: [box(2.02, .32, .5, L.duct, 0, -.16, 0, { flat: true, m: .5, r: .45 }), box(.07, .38, .56, L.duct, .9, -.16, 0, { flat: true, m: .5, r: .35 }), box(.05, .3, .03, '#3a3440', 0, .05, .2, { flat: true }), box(.6, .02, .3, '#4a4450', -.3, -.33, 0, { flat: true })] },
    { where: 'row', share: .34, y: -.1, g: [cyl(.055, .055, 2.02, L.pipes[0], 0, 0, .1, { rz: Q, m: .3, r: .4 }), cyl(.04, .04, 2.02, L.pipes[1], 0, 0, -.06, { rz: Q, m: .5, r: .35 }), cyl(.075, .075, .1, L.pipes[0], .6, 0, .1, { rz: Q }), box(.04, .16, .34, '#3a3440', -.5, .06, .02, { flat: true })] },
    { where: 'row', share: .22, y: -.05, g: [cyl(.008, .008, 2, '#f4efe2', 0, -.1, 0, { rz: Q, n: 5 }), ...flags] },
  ];
}
export class Decor {
  constructor(m, style, mat, taken) {
    this.g = new THREE.Group(); this.of = new Map(); const E = new THREE.Euler(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = rnd(i + 1) | 0;[l[i], l[j]] = [l[j], l[i]]; } return l; };
    const on = m.boxes.filter(b => b.on && !b.gone), spots = { wall: mix(on.filter(b => b.k === 'wall' && b.hy > 1 && !taken.has(b.id))), floor: mix(on.filter(b => b.k === 'floor' && b.y < m.Y - 1)) }, rows = {}; for (const b of on) if (b.k === 'floor' && b.y > 1) (rows[`${Math.round(b.y / 4)},${Math.round(b.z)}`] ||= []).push(b);
    const lines = mix(Object.values(rows)), n = { wall: spots.wall.length, floor: spots.floor.length, row: lines.length };
    for (const t of things(LOOK[style])) {
      const use = t.where === 'row' ? lines.splice(0, Math.ceil(n.row * t.share)).flat() : spots[t.where].splice(0, Math.ceil(n[t.where] * t.share)); if (!use.length) continue;
      const im = new THREE.InstancedMesh(merge(t.g), mat, use.length); im.frustumCulled = false; im.receiveShadow = true; this.g.add(im);
      use.forEach((b, i) => { let ry = 0; if (t.where === 'wall') { const z = b.hx > b.hz, s = rnd() < .5 ? 1 : -1; ry = z ? (s > 0 ? 0 : Math.PI) : s * Q; P.set(b.x + (z ? 0 : s * b.hx), b.y + t.y, b.z + (z ? s * b.hz : 0)); } else if (t.where === 'floor') { ry = (rnd(4) | 0) * Q; P.set(b.x, b.y + b.hy + .004, b.z); } else P.set(b.x, b.y - b.hy + t.y, b.z + .45); im.setMatrixAt(i, M.compose(P, q.setFromEuler(E.set(0, ry, 0)), one)); (this.of.get(b.id) || this.of.set(b.id, []).get(b.id)).push([im, i]); });
    }
  }
  hide(id) { for (const [im, i] of this.of.get(id) || []) { im.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true; } this.of.delete(id); }
}
