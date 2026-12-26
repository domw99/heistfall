// The grappling hook: a claw on a braided rope, fired from a little reel in the fist
import * as THREE from 'three';
import { box, ball, cyl, pill, ringg, merge, kitMaterial } from './kit.js';
const V = THREE.Vector3, UP = new V(0, 1, 0), STEEL = { r: .3 }, C = { steel: '#b4bed2', dark: '#39324a', red: '#e5392f', gold: '#ffc83a', rope: '#ffe3a0', braid: '#d9722b' };
// a rod from a to b, thinner towards b
const rod = (a, b, r1, r2, c, o) => { const d = new V(...b).sub(new V(...a)), l = d.length(), g = cyl(r2, r1, l, c, 0, 0, 0, { n: 10, ...o }); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
let claw, reel, braid;
// +y bites, the rope is tied on at the bottom
const BIG = 1.4, TAIL = -.44 * BIG, clawGeo = () => claw ||= merge([
  cyl(.036, .03, .2, C.steel, 0, -.26, 0, STEEL), cyl(.062, .062, .05, C.red, 0, -.19, 0, { r: .4 }), ringg(.058, .012, C.gold, 0, -.225, 0, { rx: Math.PI / 2, ...STEEL }), ringg(.058, .012, C.gold, 0, -.155, 0, { rx: Math.PI / 2, ...STEEL }), ball(.05, C.steel, 0, -.14, 0, STEEL), ringg(.04, .014, C.steel, 0, -.385, 0, STEEL),
  [0, 1, 2].map(i => { const a = i * Math.PI * 2 / 3, P = [[.045, -.17], [.13, -.15], [.185, -.075], [.18, .01], [.115, .075]], at = ([r, y]) => [Math.cos(a) * r, y, Math.sin(a) * r]; return P.slice(1).map((q, j) => [rod(at(P[j]), at(q), [.031, .031, .029, .025][j], [.031, .029, .025, .004][j], j < 3 ? C.steel : C.gold, STEEL), j < 3 && ball([.031, .029, .025][j], C.steel, ...at(q), { n: 10, ...STEEL })]); })].flat(9));
// palm space: fingers along -z, the thumb towards -x
export const MUZZLE = [-.062, -.012, -.235];
const reelGeo = () => reel ||= merge([
  pill(.0165, .07, C.dark, 0, -.03, -.07, { rz: Math.PI / 2, r: .9 }), box(.03, .05, .13, C.red, -.062, -.012, -.1, { r: .4 }), cyl(.015, .018, .07, C.steel, -.062, -.012, -.19, { rx: Math.PI / 2, ...STEEL }), ringg(.0175, .006, C.gold, -.062, -.012, -.224, STEEL), ringg(.0195, .005, C.gold, -.062, -.012, -.166, STEEL),
  cyl(.033, .033, .03, C.rope, -.062, .03, -.075, { rz: Math.PI / 2, r: .9 }), [-.017, .017].map(x => cyl(.045, .045, .007, C.steel, -.062 + x, .03, -.075, { rz: Math.PI / 2, ...STEEL })), [-.008, 0, .008].map(x => ringg(.033, .0045, C.braid, -.062 + x, .03, -.075, { ry: Math.PI / 2, r: .9 })), cyl(.012, .012, .046, C.gold, -.062, .03, -.075, { rz: Math.PI / 2, ...STEEL }),
  box(.007, .036, .01, C.steel, -.088, .046, -.066, STEEL), ball(.0105, C.red, -.098, .062, -.058, { r: .3 })].flat(9));
export function reelMesh() { const m = new THREE.Mesh(reelGeo(), kitMaterial); m.visible = false; m.frustumCulled = false; return m; }
const stripes = () => { if (braid) return braid; const n = 32, d = new Uint8Array(n * n * 4), a = new THREE.Color(C.rope), b = new THREE.Color(C.braid), k = new THREE.Color('#7a3d1e'); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + y) / n * 2 % 1, c = u < .1 || u > .9 ? k : u < .62 && u > .52 ? k : u < .55 ? a : b; c.toArray(q); d.set([...q.map(v => Math.max(0, Math.min(1, v)) ** (1 / 2.2) * 255), 255], (y * n + x) * 4); } braid = new THREE.DataTexture(d, n, n); braid.colorSpace = THREE.SRGBColorSpace; braid.wrapS = braid.wrapT = THREE.RepeatWrapping; braid.minFilter = THREE.LinearMipmapLinearFilter; braid.magFilter = THREE.LinearFilter; braid.generateMipmaps = true; braid.anisotropy = 4; braid.needsUpdate = true; return braid; }, q = [0, 0, 0];
const a = new V(), d = new V(), h = new V();
export class Rope {
  constructor(par) {
    const u = this.u = { uLen: { value: 1 }, uAmp: { value: 0 }, uT: { value: 0 } }, m = new THREE.MeshStandardMaterial({ map: stripes(), roughness: .9, emissive: '#ffffff', emissiveMap: stripes(), emissiveIntensity: .22 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLen, uAmp, uT;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y *= uLen * 7.; vEmissiveMapUv.y *= uLen * 7.;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float k = position.y + .5, e = sin(k * 3.1416) * uAmp, w = k * uLen * 2.6 - uT * 34.; transformed.x += sin(w) * e; transformed.z += cos(w * .8) * e * .7; }'); };
    this.line = new THREE.Mesh(Rope.g ||= new THREE.CylinderGeometry(.021, .021, 1, 8, 56, true), m); this.line.frustumCulled = false; this.head = new THREE.Mesh(clawGeo(), kitMaterial); this.head.frustumCulled = false; this.head.castShadow = this.line.castShadow = true; par.add(this.line, this.head); this.b = new V(); this.k = 0; this.t = 0; this.on = false; this.line.visible = this.head.visible = false; this.par = par;
  }
  // k: how far out the claw is. It flies out, snaps open and bites; let go and it is reeled back in. True while there is anything to see
  update(dt, to, from, bite) {
    this.t += dt; if (to) { if (!this.on || Math.abs(to.x - this.b.x) + Math.abs(to.y - this.b.y) + Math.abs(to.z - this.b.z) > .1) { this.b.set(to.x, to.y, to.z); this.k = this.t = 0; this.bit = 0; } this.on = true; } else this.on = false;
    a.copy(from); const far = this.b.distanceTo(a); this.k = to ? Math.min(1, this.k + dt * Math.max(8, 95 / Math.max(far, 1))) : Math.max(0, this.k - dt / .16); const see = this.k > 0; this.line.visible = this.head.visible = see; if (!see) return false;
    h.copy(a).lerp(this.b, this.k); d.copy(this.k === 1 && this.bit ? this.way : this.b.clone().sub(a).normalize()); if (this.k === 1 && !this.bit) { this.bit = 1e-3; this.way = d.clone(); bite?.(this.b); } if (this.bit) this.bit += dt;
    const open = !to || !this.bit ? .5 : 1 + Math.max(0, .35 * (1 - this.bit / .16)), H = this.head; H.position.copy(h); H.quaternion.setFromUnitVectors(UP, d); if (!this.bit) H.rotateY(this.t * 26); H.scale.set(open, this.bit && to ? 1 : 1.12, open).multiplyScalar(BIG);
    h.addScaledVector(d, TAIL / BIG * H.scale.y); d.copy(h).sub(a); const l = Math.max(.01, d.length()); this.line.position.copy(a).addScaledVector(d, .5); this.line.scale.y = l; this.line.quaternion.setFromUnitVectors(UP, d.divideScalar(l));
    this.u.uLen.value = l; this.u.uT.value = this.t; this.u.uAmp.value = Math.min(.16, l * .03) * (!to ? 1 : this.bit ? Math.exp(-this.bit * 11) : 1) + .004; return true;
  }
}
// ---------- ziplines: a hazard-striped cable between two pulleys that hang from the ceiling, and the trolley you hold on to
let hang, truck, ring;
const hangGeo = () => hang ||= merge([ // the cable runs along x through the middle; 1 m up is where the strut meets the ceiling
  cyl(.15, .15, .05, C.gold, 0, 0, 0, { rx: Math.PI / 2, ...STEEL }), cyl(.1, .1, .1, C.red, 0, 0, 0, { rx: Math.PI / 2, r: .4 }), [-1, 1].map(s => [cyl(.19, .19, .025, C.dark, 0, 0, s * .055, { rx: Math.PI / 2, r: .5 }), ringg(.15, .014, C.gold, 0, 0, s * .07, STEEL), cyl(.04, .04, .05, C.steel, 0, 0, s * .085, { rx: Math.PI / 2, ...STEEL }), box(.07, .34, .03, C.steel, 0, .15, s * .085, STEEL)]), box(.12, .07, .22, C.red, 0, .33, 0, { r: .4 })].flat(9));
const truckGeo = () => truck ||= merge([[-.1, .1].map(x => [cyl(.062, .062, .034, C.gold, x, .055, 0, { rx: Math.PI / 2, ...STEEL }), cyl(.025, .025, .1, C.steel, x, .055, 0, { rx: Math.PI / 2, ...STEEL })]), [-1, 1].map(s => box(.32, .11, .022, C.red, 0, .035, s * .036, { r: .4 })), box(.1, .07, .1, C.dark, 0, -.055, 0, { r: .5 })].flat(9));
const gripGeo = () => ring ||= merge([ringg(.062, .015, C.dark, 0, -.055, 0, { r: .9 }), ringg(.026, .01, C.steel, 0, .02, 0, STEEL)]);
const cable = new THREE.CylinderGeometry(.024, .024, 1, 8), strut = new THREE.CylinderGeometry(.03, .03, 1, 8); let hazard;
export function zipLine(z, lit) {
  if (!hazard) { const n = 32, D = new Uint8Array(n * n * 4), y = [255, 205, 40, 255], k = [38, 32, 52, 255]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) D.set((i + j) % n < n * .62 ? y : k, (j * n + i) * 4); hazard = new THREE.DataTexture(D, n, n); hazard.colorSpace = THREE.SRGBColorSpace; hazard.wrapS = hazard.wrapT = THREE.RepeatWrapping; hazard.minFilter = THREE.LinearMipmapLinearFilter; hazard.magFilter = THREE.LinearFilter; hazard.generateMipmaps = true; hazard.anisotropy = 8; hazard.needsUpdate = true; }
  const g = new THREE.Group(), A = new V(...z.a), B = new V(...z.b), map = hazard.clone(); map.repeat.set(1, z.l * 4.5); const m = new THREE.Mesh(cable, lit(new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .4, roughness: .5 }))); m.position.copy(A).lerp(B, .5); m.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize()); m.scale.y = z.l; g.add(m);
  for (const e of [A, B]) { const h = new THREE.Mesh(hangGeo(), kitMaterial), up = (Math.floor(e.y / 4) + 1) * 4 - .1 - e.y - .3, s = new THREE.Mesh(strut, lit(new THREE.MeshStandardMaterial({ color: '#39324a', roughness: .6 }))); h.position.copy(e); h.rotation.y = Math.atan2(-(B.z - A.z), B.x - A.x); s.scale.y = up; s.position.set(e.x, e.y + .3 + up / 2, e.z); h.castShadow = true; g.add(h, s); }
  return g;
}
const f = new V(), e = new V(), x = new V(1, 0, 0);
export class Trolley { // sits on the nearest cable above a hand, with a strap down to a ring in it
  constructor(par) { this.par = par; this.g = new THREE.Group(); this.top = new THREE.Mesh(truckGeo(), kitMaterial); this.strap = new THREE.Mesh(strut, new THREE.MeshStandardMaterial({ color: '#39324a', roughness: .9 })); this.grip = new THREE.Mesh(gripGeo(), kitMaterial); this.g.add(this.top, this.strap, this.grip); this.g.traverse(m => { m.frustumCulled = false; m.castShadow = true; }); par.add(this.g); }
  update(zips, hand, size = 1) {
    let best = 2.2, z = null; for (const q of zips) { if (q.off) continue; f.fromArray(q.b); e.fromArray(q.a); f.sub(e); const t = Math.max(0, Math.min(1, a.copy(hand).sub(e).dot(f) / (q.l * q.l))), n = e.addScaledVector(f, t).distanceTo(hand); if (n < best) { best = n; z = q; h.copy(e); d.copy(f).normalize(); } }
    this.g.visible = !!z; if (!z) return null; this.top.position.copy(h); this.top.quaternion.setFromUnitVectors(x, d); this.top.scale.setScalar(size); a.copy(hand).sub(h); const l = Math.max(.05, a.length()); a.divideScalar(l); this.strap.position.copy(h).addScaledVector(a, l / 2); this.strap.scale.set(.42 * size, l, .42 * size); this.strap.quaternion.setFromUnitVectors(UP, a); this.grip.position.copy(hand); this.grip.quaternion.setFromUnitVectors(UP, a.negate()); this.grip.scale.setScalar(size); return h;
  }
}
