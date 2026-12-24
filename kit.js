// Tiny modelling kit: build an object from coloured primitives, merged into ONE geometry drawn with ONE shared material.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';
const col = new THREE.Color(), eul = new THREE.Euler(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
// o: { rx, ry, rz (radians), sx, sy, sz (scale), r roughness .6, m metalness 0, e glow 0 }
function put(g, color, x, y, z, o = {}) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  g.applyMatrix4(M4.compose(P.set(x, y, z), Q.setFromEuler(eul.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)));
  const n = g.attributes.position.count, c = new Float32Array(n * 3), p = new Float32Array(n * 3); col.set(color);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; p[i * 3] = o.r ?? .6; p[i * 3 + 1] = o.m || 0; p[i * 3 + 2] = o.e || 0; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aPbr', new THREE.BufferAttribute(p, 3)); return g;
}
export const box = (w, h, d, c, x = 0, y = 0, z = 0, o = {}) => put(o.flat ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, o.b ?? Math.min(w, h, d) * .18), c, x, y, z, o);
export const ball = (r, c, x = 0, y = 0, z = 0, o = {}) => put(new THREE.SphereGeometry(r, o.n || 16, (o.n || 16) * .7 | 0), c, x, y, z, o);
export const cyl = (r1, r2, h, c, x = 0, y = 0, z = 0, o = {}) => put(new THREE.CylinderGeometry(r1, r2, h, o.n || 18, 1, !!o.openEnded), c, x, y, z, o); // r1 top, r2 bottom, axis y
export const pill = (r, len, c, x = 0, y = 0, z = 0, o = {}) => put(new THREE.CapsuleGeometry(r, len, 5, o.n || 14), c, x, y, z, o); // axis y
export const ringg = (r, t, c, x = 0, y = 0, z = 0, o = {}) => put(new THREE.TorusGeometry(r, t, 10, o.n || 24, o.arc || Math.PI * 2), c, x, y, z, o); // lies in xy plane
export const lathe = (pts, c, x = 0, y = 0, z = 0, o = {}) => put(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), o.n || 24), c, x, y, z, o);
export const gem = (r, c, x = 0, y = 0, z = 0, o = {}) => put(o.kind === 'ico' ? new THREE.IcosahedronGeometry(r, 0) : new THREE.OctahedronGeometry(r, 0), c, x, y, z, o);
export const merge = parts => { const g = mergeGeometries(parts.flat().filter(Boolean)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
// shared material: reads colour, roughness, metalness and glow from each vertex
// ---- painted surfaces: wood, cloth, metal, leather and paint, made at load time and wrapped round every model from three sides.
// Each layer holds bump direction (rg), shade (b) and shine (a). The part's own roughness and metalness pick the layer.
const PN = 256;
const surfaces = () => {
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, T = Float32Array.from({ length: 4096 }, rnd), data = new Uint8Array(PN * PN * 4 * 5);
  const wrap = (i, n) => ((i % n) + n) % n; // noise that tiles: fx, fy = cells across the tile
  const nz = (x, y, fx, fy, k = 0) => { x *= fx; y *= fy; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), g = (p, q) => T[(wrap(p, fx) * 71 + wrap(q, fy) * 193 + k * 577) & 4095]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
  const cell = (x, y, n) => { let a = 9, b = 9; x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y); for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const h = (wrap(i + p, n) * 131 + wrap(j + q, n) * 37) & 2047, d = Math.hypot(i + p + T[h] - x, j + q + T[h + 2048] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  const { sin, abs, min, PI } = Math, L = [ // x, y in 0..1 -> [height, shade 0..1 (.5 = as is), shine change]
    (x, y) => { const w = nz(x, y, 2, 5) * 1.6 + nz(x, y, 5, 14, 1) * .35, g = abs(sin((y * 7 + w) * PI)), f = nz(x, y, 6, 128, 2), plank = min(1, abs((y * 2) % 1 - .5) * 2 * 26) ; const v = .32 + g ** .6 * .24 + f * .2 - (f > .82 ? .12 : 0); return [v * .5 + (1 - Math.max(0, 1 - abs((y * 2 % 1) - .5) * 60)) * .5, (v - .02) * (abs((y * 2 % 1) - .5) < .012 ? .45 : 1), .1 - g * .16]; },
    (x, y) => { const n = 40, a = x * n, b = y * n, o = (Math.floor(a) + Math.floor(b)) % 2, h = o ? sin((a % 1) * PI) : sin((b % 1) * PI), f = nz(x, y, 64, 64); return [h * .8 + f * .2, .33 + h * .17 + f * .1 + (nz(x, y, 5, 5, 3) - .5) * .14, 0]; },
    (x, y) => { const f = nz(x, y, 3, 128), d = nz(x, y, 9, 9, 2), sc = nz(x + y * .3, y, 4, 100, 4) > .93 ? 1 : 0; return [f * .35 + d * .25 - sc * .3, .44 + f * .1 + (d - .5) * .1 + sc * .08, (f - .5) * .3 + (d - .5) * .28]; },
    (x, y) => { const c = min(1, cell(x, y, 22) * 2.6), f = nz(x, y, 60, 60); return [c * .9 + f * .1, .36 + c * .14 + (nz(x, y, 4, 4, 5) - .5) * .12, .08 - c * .12]; },
    (x, y) => { const p = nz(x, y, 90, 90), d = nz(x, y, 6, 6, 1), e = nz(x, y, 17, 17, 6), sc = nz(x - y * .5 * 0, y, 7, 110, 7) > .94 ? 1 : 0, chip = e > .9 ? 1 : 0; return [p * .22 + d * .2 - chip * .35 - sc * .2, .49 + (d - .5) * .13 + (e - .5) * .05 - chip * .07 + sc * .05, (d - .5) * .22 + sc * .15 + chip * .2]; }];
  const bump = [2.2, 1.7, 1.1, 2.4, 1.2];
  L.forEach((f, l) => { const v = new Float32Array(PN * PN * 3); for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) v.set(f(x / PN, y / PN), (y * PN + x) * 3); const h = (x, y) => v[(wrap(y, PN) * PN + wrap(x, PN)) * 3], b8 = k => Math.max(0, min(255, k * 255)); for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) { const i = y * PN + x; data.set([b8(.5 + (h(x - 1, y) - h(x + 1, y)) * bump[l] * .5), b8(.5 + (h(x, y - 1) - h(x, y + 1)) * bump[l] * .5), b8(v[i * 3 + 1]), b8(.5 + v[i * 3 + 2])], (l * PN * PN + i) * 4); } });
  const t = new THREE.DataArrayTexture(data, PN, PN, 5); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};
const uPaint = { value: null };
export const XMAS = new Date().getMonth() === 11; // December: snow and Santa hats, for looks only
export const uFill = { value: 0 }; // light that people and props always have, so nobody turns into a black shape at night
const GL_PAINT = `uniform float uFill; uniform highp sampler2DArray uPaint; uniform mat3 normalMatrix; varying vec3 vPbr, vOp, vOn;
vec4 pTex; vec3 pN;
void paint(){ float r=vPbr.x,l=vPbr.y>.5?2.:r>.88?1.:r>.72?3.:r>.64?0.:4.,k=r<.17&&vPbr.y<.5?0.:1.; vec3 n=normalize(vOn),w=pow(abs(n),vec3(6.)); w/=w.x+w.y+w.z; vec3 q=vOp*(l<.5?1.15:l<1.5?4.:l<2.5?1.4:l<3.5?2.2:1.5);
 vec4 a=texture(uPaint,vec3(q.zy,l)),b=texture(uPaint,vec3(q.xz,l)),c=texture(uPaint,vec3(q.xy,l)); pTex=mix(vec4(.5),a*w.x+b*w.y+c*w.z,k); a-=.5;b-=.5;c-=.5; pN=normalize(n+k*.4*(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z)); }`;
export const kitMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
kitMaterial.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPbr; varying vec3 vPbr, vOp, vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr; vOp = position * length(modelMatrix[0].xyz); vOn = normal;');
  s.uniforms.uPaint = uPaint; s.uniforms.uFill = uFill; uPaint.value ||= surfaces();
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL_PAINT).replace('#include <color_fragment>', '#include <color_fragment>\npaint(); diffuseColor.rgb = mix(diffuseColor.rgb * pTex.b * 2., diffuseColor.rgb, clamp(vPbr.z * 2., 0., 1.)) + (pTex.b - .5) * .05 * step(vPbr.z, .1);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normalMatrix * pN) * (gl_FrontFacing ? 1. : -1.);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vPbr.x + pTex.a - .5, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (vPbr.z + uFill * (.55 + 1.5 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.)));');
};
