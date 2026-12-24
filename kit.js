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
export const kitMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
kitMaterial.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPbr; varying vec3 vPbr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPbr;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vPbr.z;');
};
