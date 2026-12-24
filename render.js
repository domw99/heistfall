// Draws everything. The tower is one group that rotates; the city stays put.
import * as THREE from 'three';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';
import { ShaderPass } from './vendor/addons/postprocessing/ShaderPass.js';
import { ITEMS, LEVELS, SKINS } from './data.js';
import { B, G, clamp, EYE } from './physics.js';
import { surfaces, posters, softDot, smokePuff, tex } from './tex.js';
import { buildEnv, TIMES } from './env.js';
import { kitMaterial, merge, box as kbox, cyl, ringg, pill } from './kit.js';
import { itemGeo, propGeo } from './objects.js';
import { Character, Arms } from './characters.js';

const V = THREE.Vector3, Cc = (h, k = 1) => new THREE.Color(h).multiplyScalar(k), M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), P = new V(), Sc = new V(), unit = new THREE.BoxGeometry(1, 1, 1), rnd = (a = 1, b = 0) => b + Math.random() * (a - b), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;

// ---- light inside the tower: one ceiling lamp per room bay, read from a tiny texture, so a room goes dark when its ceiling falls
const LU = { uLamp: { value: null }, uInv: { value: new THREE.Matrix4() }, uDim: { value: new V(1, 1, 1) }, uLc: { value: new THREE.Color() }, uTime: { value: 0 } };
const GL_BAY = `uniform sampler2D uLamp;uniform mat4 uInv;uniform vec3 uDim,uLc;uniform float uTime;varying vec3 vWp;
vec4 bay(vec3 p,vec3 n){vec3 q=p+n*.12;vec3 S=uDim*4.;float d=min(min(q.x,S.x-q.x),min(q.z,S.z-q.z));if(d<0.||q.y<0.||q.y>S.y)return vec4(0.,0.,0.,1.);
float f=floor(q.y/4.),s=0.,am=0.;vec2 g0=floor(q.xz/4.-.5);for(int a=0;a<2;a++)for(int b=0;b<2;b++){vec2 c=g0+vec2(float(a),float(b));if(c.x<0.||c.y<0.||c.x>=uDim.x||c.y>=uDim.z)continue;float L=texelFetch(uLamp,ivec2(int(c.x),int(c.y+f*uDim.z)),0).r;vec3 l=vec3((c.x+.5)*4.,f*4.+3.5,(c.y+.5)*4.)-q;vec2 ho=abs(l.xz)/4.;float w=max(0.,1.-ho.x)*max(0.,1.-ho.y);float r2=dot(l,l);s+=L*(max(dot(n,l)*inversesqrt(r2),0.)/(1.+r2*.22)*smoothstep(0.,.35,w)+.0);am+=L*w;}
float h=q.y-f*4.,ao=mix(.55,1.,smoothstep(0.,.55,h))*mix(.62,1.,smoothstep(0.,.6,3.7-h));if(abs(n.y)>.6){vec2 e=min(fract(q.xz/4.),1.-fract(q.xz/4.))*4.;ao=mix(.62,1.,smoothstep(0.,.7,min(e.x,e.y)));}
float vis=(.2+.8*exp(-d/4.2))*ao;return vec4(uLc*(s+am*.05*ao),vis);}`;
function lit(mat, extra) {
  const prev = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r); Object.assign(s.uniforms, LU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform mat4 uInv;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(uInv*(modelMatrix*wq)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL_BAY).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      vec3 lnn=normalize(mat3(uInv)*inverseTransformDirection(normal,viewMatrix));vec4 bl=bay(vWp,lnn);reflectedLight.indirectDiffuse*=bl.a;reflectedLight.indirectSpecular*=bl.a;reflectedLight.directDiffuse+=bl.rgb*BRDF_Lambert(material.diffuseContribution);reflectedLight.directSpecular+=bl.rgb*material.specularColorBlended*(1.-material.roughness)*.22;
      ${extra || ''}`);
  }; const key = Math.random() + ''; mat.customProgramCacheKey = () => key; return mat;
}
lit(kitMaterial);
const armMat = kitMaterial.clone(); armMat.onBeforeCompile = (s, r) => { kitMaterial.onBeforeCompile.call(kitMaterial, s, r); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z=gl_Position.z*.08-gl_Position.w*.92;'); }; armMat.customProgramCacheKey = () => 'arms'; // drawn in front of walls

// ---- building materials
const ATTR = 'attribute vec4 aE;attribute float aD;attribute float aR;varying vec4 vE;varying float vD,vR;varying vec3 vT,vH,vNl;uniform float uTime;';
function towerMat(o, kind, U = {}) {
  const m = new THREE.MeshStandardMaterial(o); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + ATTR.replace('uniform float uTime;', 'uniform float uTime2;')).replace('#include <uv_vertex>', `#include <uv_vertex>
      vE=aE;vD=aD;vR=aR;vNl=normal;vH=.5*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vT=position*2.*vH;vec3 lp=(instanceMatrix*vec4(position,1.)).xyz;
      vec2 wu=abs(normal.x)>.5?vec2(-lp.z*sign(normal.x),lp.y):abs(normal.y)>.5?vec2(lp.x,-lp.z):vec2(lp.x*sign(normal.z),lp.y);wu*=.25;
      #ifdef USE_MAP\nvMapUv=wu;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv=wu;\n#endif\n#ifdef USE_ROUGHNESSMAP\nvRoughnessMapUv=wu;\n#endif\n#ifdef USE_METALNESSMAP\nvMetalnessMapUv=wu;\n#endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif(aD>0.){float sh=.012*aD;transformed+=vec3(sin(uTime2*61.+aR*40.),sin(uTime2*73.+aR*90.)*.6-aD*.25,cos(uTime2*67.+aR*20.))*sh/max(vH,vec3(.05));}');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vE;varying float vD,vR;varying vec3 vT,vH,vNl;' + NOISE + (U.uCeil ? 'uniform sampler2D uCeil,uCeilO;' : ''));
    if (kind === 'floor') f = f.replace('#include <map_fragment>', `
      {float j=.1+.34*vn(vT.xz*2.6+vR*50.)+.14*vn(vT.zx*8.+vR*9.);vec4 e=vec4(vT.x+vH.x,vH.x-vT.x,vT.z+vH.z,vH.z-vT.z);if((vE.x>.5&&e.x<j)||(vE.y>.5&&e.y<j)||(vE.z>.5&&e.z<j)||(vE.w>.5&&e.w<j))discard;}
      if(vNl.y<-.5)diffuseColor*=texture2D(uCeil,vMapUv);else if(vNl.y>.5)diffuseColor*=texture2D(map,vMapUv);else diffuseColor.rgb*=vec3(.42,.4,.37)*(.7+.5*vn(vT.xz*6.+vT.y*20.));if(!gl_FrontFacing)diffuseColor.rgb=vec3(.23,.21,.19)*(.6+.6*vn(vT.xz*7.));`);
    if (kind === 'wall') f = f.replace('#include <map_fragment>', `
      {float u=vH.x>vH.z?vT.x:vT.z,hu=max(vH.x,vH.z);float j=.06+.3*vn(vec2(vT.y,vR*50.)*2.7)+.12*vn(vec2(vT.y*8.,vR*9.));if((vE.x>.5&&u+hu<j)||(vE.y>.5&&hu-u<j)||(vE.z>.5&&vT.y+vH.y<.05+.3*vn(vec2(u*3.,vR*33.)))||(vE.w>.5&&vH.y-vT.y<.05+.3*vn(vec2(u*3.,vR*21.))))discard;}
      float big=vH.x>vH.z?abs(vNl.z):abs(vNl.x);diffuseColor.rgb*=big>.5?texture2D(map,vMapUv).rgb:vec3(.75,.72,.66);if(!gl_FrontFacing)diffuseColor.rgb=vec3(.55,.5,.42)*(.6+.5*vn(vT.xy*9.+vT.z*9.));`);
    if (kind === 'glass') f = f.replace('#include <map_fragment>', `
      float u=vH.x>vH.z?vT.x:vT.z,hu=max(vH.x,vH.z);float ed=min(hu-abs(u),vH.y-abs(vT.y));float fr=step(ed,FRAMEW);if(MULL>.5)fr=max(fr,max(step(abs(vT.y+vH.y-1.05),.035),step(abs(u),.025)));float smear=vn(vec2(u*1.3+vR*30.,vT.y*.9));diffuseColor=mix(vec4(diffuse*(.8+.3*smear),opacity+smear*.05),vec4(uFr,1.),fr);`).replace('#include <common>', '#include <common>\nuniform vec3 uFr,uEx;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.04+.1*smear,.45,fr);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uEx*fr*(.55+.45*sin(uTime*7.));').replaceAll('FRAMEW', U.uMull.value ? '.055' : '.035').replaceAll('MULL', U.uMull.value ? '1.' : '0.');
    else f = f.replace('#include <color_fragment>', `#include <color_fragment>
      if(vD>0.){vec2 cp=abs(vNl.y)>.5?vT.xz:vec2(vT.x+vT.z,vT.y);cp+=vR*20.;float w1=vn(cp*1.4)*.7+vn(cp*4.)*.3;float w2=vn(cp*2.1+31.)*.7+vn(cp*5.+7.)*.3;float ln=max(smoothstep(.035,.0,abs(w1-.5)),smoothstep(.022,.0,abs(w2-.5)));diffuseColor.rgb*=1.-.92*ln*min(1.,vD*1.4);}`)
      .replace('#include <roughnessmap_fragment>', U.uCeil ? 'vec4 orm=vNl.y<-.5?texture2D(uCeilO,vRoughnessMapUv):texture2D(roughnessMap,vRoughnessMapUv);if(abs(vNl.y)<.5||!gl_FrontFacing)orm=vec4(0.,.95,0.,1.);float roughnessFactor=orm.g;' : 'vec4 orm=texture2D(roughnessMap,vRoughnessMapUv);float roughnessFactor=orm.g;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=orm.b;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*orm.r*3.2;');
    s.fragmentShader = f; s.uniforms.uTime2 = LU.uTime;
  };
  // fake mirror images of the ceiling lamps on polished floors
  return lit(m, kind === 'floor' ? `if(lnn.y>.6&&material.roughness<.6){vec3 vv=normalize(mat3(uInv)*(inverseTransformDirection(-geometryViewDir,viewMatrix)));vec3 rr=reflect(vv,normalize(mix(vec3(0.,1.,0.),lnn,.5)));if(rr.y>.02){vec2 hp=vWp.xz+rr.xz*(3.62/rr.y);vec2 cb=floor(hp/4.);if(cb.x>=0.&&cb.y>=0.&&cb.x<uDim.x&&cb.y<uDim.z){float L=texelFetch(uLamp,ivec2(int(cb.x),int(cb.y+floor((vWp.y+.1)/4.)*uDim.z)),0).r;vec2 dd=abs(hp-(cb+.5)*4.);float sf=.06+material.roughness*1.3;float k=smoothstep(.45+sf,.45-sf*.5,dd.x)*smoothstep(.45+sf,.45-sf*.5,dd.y);reflectedLight.directSpecular+=uLc*L*k*(.05+.6*pow(1.-max(-vv.y,0.),4.))*(1.-material.roughness);}}}` : '');
}

class Tower {
  constructor(S, scene, T) {
    this.S = S; this.m = S.m; const L = LEVELS[S.lvl], X = surfaces(L.style), g = this.g = new THREE.Group(); scene.add(g); g.matrixAutoUpdate = false; this.ex = { value: new THREE.Color(0, 0, 0) };
    const std = (x, c = '#fff') => ({ map: x.map, normalMap: x.normalMap, roughnessMap: x.orm, metalnessMap: x.orm, color: c, side: THREE.DoubleSide }), fr = { bank: '#2f3a46', hotel: '#a8803c', museum: '#d7cdb8', site: '#d9a21a', casino: '#c0922f' }[L.style], tint = { bank: '#a9d3e2', hotel: '#d9d3bd', museum: '#cfe0d8', site: '#c6d8de', casino: '#b58ce0' }[L.style];
    const steel = { bank: '#8d98a3', hotel: '#d9c39a', museum: '#e2dac8', site: '#d8652a', casino: '#8a5cc0' }[L.style], ex = this.ex, none = { value: new THREE.Color(0, 0, 0) };
    const mats = this.mats = {
      floor: towerMat(std(X.floor), 'floor', { uCeil: { value: X.ceil.map }, uCeilO: { value: X.ceil.orm } }), wall: towerMat(std(X.wall), 'wall'), conc: towerMat(std(X.conc), ''), steel: towerMat(std(X.conc, steel), ''), step: towerMat(std(X.conc, L.style === 'site' ? '#caa06a' : steel), ''),
      glass: towerMat({ color: tint, transparent: true, opacity: .16, metalness: 0, depthWrite: false, side: THREE.DoubleSide }, 'glass', { uFr: { value: Cc(fr) }, uMull: { value: 0 }, uEx: none, uTime: LU.uTime }), facade: towerMat({ color: tint, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide }, 'glass', { uFr: { value: Cc(fr) }, uMull: { value: 1 }, uEx: ex, uTime: LU.uTime }),
    };
    const kinds = { floor: 'floor', wall: 'wall', low: 'wall', col: 'steel', beam: 'steel', step: 'step', rail: 'glass', glass: 'glass', facade: 'facade', parapet: 'conc', base: 'conc' }, by = {};
    for (const b of this.m.boxes) (by[kinds[b.k]] ||= []).push(b); this.at = []; this.im = {}; this.nb = new Map();
    for (const k in by) {
      const l = by[k], geo = unit.clone(), n = l.length, im = this.im[k] = new THREE.InstancedMesh(geo, mats[k], n); im.frustumCulled = false;
      const e = im.e = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), d = im.d = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), r = new THREE.InstancedBufferAttribute(new Float32Array(n).map(Math.random), 1); geo.setAttribute('aE', e); geo.setAttribute('aD', d); geo.setAttribute('aR', r);
      l.forEach((b, i) => { this.at[b.id] = [im, i]; im.setMatrixAt(i, b.on ? M4.compose(P.set(b.x, b.y, b.z), Q0, Sc.set(b.hx * 2, b.hy * 2, b.hz * 2)) : M4.makeScale(0, 0, 0)); if (k === 'floor' || k === 'wall') this.nb.set(this.key(b, 0, 0), b); });
      im.castShadow = k !== 'glass'; im.receiveShadow = true; if (k === 'glass' || k === 'facade') im.renderOrder = 5; g.add(im);
      if (k === 'facade') { const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vT,vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=.5*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vT=position*2.*vH;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT,vH;').replace('void main() {', 'void main() {\nfloat u=vH.x>vH.z?vT.x:vT.z,hu=max(vH.x,vH.z);if(min(hu-abs(u),vH.y-abs(vT.y))>.07&&abs(vT.y+vH.y-1.05)>.05&&abs(u)>.04)discard;'); }; im.customDepthMaterial = dm; }
    }
    // lamps
    const { nx, nz, nf } = this.m, n = nx * nz * nf; this.lamp = new Float32Array(n); this.lb = new Float32Array(n).map(() => rnd() < .12 ? 2 : 1); const dt = this.dt = new THREE.DataTexture(this.lamp, nx, nz * nf, THREE.RedFormat, THREE.FloatType); LU.uLamp.value = dt; LU.uDim.value.set(nx, nf, nz); LU.uLc.value.set(T.lamp).multiplyScalar(T.li);
    this.fix = new THREE.InstancedMesh(unit, new THREE.MeshBasicMaterial({ color: Cc(T.lamp, 2.6) }), n); this.fix.frustumCulled = false; g.add(this.fix); this.ceil = []; const w = L.style === 'site' ? [.22, .22, .22] : L.style === 'museum' ? [1.5, .05, .22] : [.95, .05, .95];
    const tile = new Map(); for (const b of this.m.boxes) if (b.k === 'floor' && b.on) tile.set(`${Math.round(b.x)},${Math.round(b.y / 4)},${Math.round(b.z)}`, b);
    for (let c = 0; c < n; c++) { const i = c % nx, k = (c / nx | 0) % nz, f = c / (nx * nz) | 0, l = []; for (const a of [1, 3]) for (const b of [1, 3]) { const q = tile.get(`${i * 4 + a},${f + 1},${k * 4 + b}`); if (q) l.push(q); } this.ceil.push(l); this.fix.setMatrixAt(c, l.length > 1 ? M4.compose(P.set(i * 4 + 2, f * 4 + (L.style === 'site' ? 3.3 : 3.66), k * 4 + 2), Q0, Sc.set(...w)) : M4.makeScale(0, 0, 0)); }
    // posters and bent steel bars
    const pg = new THREE.PlaneGeometry(1, 1), walls = this.m.boxes.filter(b => b.on && b.k === 'wall' && b.hy > 1 && b.on), pick = walls.filter(() => rnd() < .34).slice(0, 220), po = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, pick.length)), 1); pg.setAttribute('aP', po);
    const pm = lit(Object.assign(new THREE.MeshStandardMaterial({ map: posters(), roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }), { onBeforeCompile(s) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aP;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2((mod(aP,4.)+uv.x)*.25,1.-(floor(aP/4.)+1.-uv.y)*.25);'); } }));
    this.pos = new THREE.InstancedMesh(pg, pm, Math.max(1, pick.length)); this.pos.frustumCulled = false; this.pos.receiveShadow = true; this.posOf = new Map(); const E = new THREE.Euler();
    pick.forEach((b, i) => { const z = b.hx > b.hz, sd = rnd() < .5 ? 1 : -1, q = new THREE.Quaternion().setFromEuler(E.set(0, z ? (sd > 0 ? 0 : Math.PI) : sd * Math.PI / 2, rnd(.06, -.06))), s = rnd(1.15, .8); po.array[i] = rnd(16) | 0; this.pos.setMatrixAt(i, M4.compose(P.set(b.x + (z ? 0 : sd * (b.hx + .012)), b.y + .45, b.z + (z ? sd * (b.hz + .012) : 0)), q, Sc.set(s, s, 1))); this.posOf.set(b.id, i); }); g.add(this.pos);
    this.bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(.014, .014, 1, 5), lit(new THREE.MeshStandardMaterial({ color: '#7a4a30', roughness: .7, metalness: .6 })), 500); this.bars.count = 0; this.bars.frustumCulled = false; g.add(this.bars);
    // chutes, ziplines, rooftop sign
    const cg = merge([cyl(1.25, .8, .8, '#f3b51d', 0, .4, 0, { r: .4, m: .3, openEnded: true }), ringg(1.25, .09, '#2a2a30', 0, .82, 0, { rx: Math.PI / 2, r: .4 }), cyl(.78, .78, .05, '#0a120c', 0, .06, 0), ringg(1.0, .05, '#3dff9a', 0, .72, 0, { rx: Math.PI / 2, e: 5 }), ringg(.84, .05, '#3dff9a', 0, .3, 0, { rx: Math.PI / 2, e: 4 }), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => kbox(.12, .62, .04, i % 2 ? '#23232a' : '#23232a', Math.cos(i * .785) * 1.06, .42, Math.sin(i * .785) * 1.06, { ry: -i * .785 + Math.PI / 2, rx: 0 }))]);
    this.ch = this.m.chutes.map(c => { const q = new THREE.Mesh(cg, kitMaterial); q.position.set(c.x, c.y - 1.1, c.z); q.castShadow = q.receiveShadow = true; g.add(q); return q; });
    const zm = lit(new THREE.MeshStandardMaterial({ color: '#ffcf3a', emissive: '#ff9a1a', emissiveIntensity: .8, roughness: .4 })), zg = new THREE.CylinderGeometry(.03, .03, 1, 6), up = new V(0, 1, 0);
    for (const z of this.m.zips) { const a = new V(...z.a), b = new V(...z.b), q = new THREE.Mesh(zg, zm); q.position.copy(a).lerp(b, .5); q.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); q.scale.y = z.l; g.add(q); for (const e of [a, b]) { const k = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 8), zm); k.position.copy(e); g.add(k); const r = new THREE.Mesh(zg, zm); r.scale.set(.6, .95, .6); r.position.set(e.x, e.y + .47, e.z); g.add(r); } }
    const t = document.createElement('canvas'); t.width = 1024; t.height = 160; const c = t.getContext('2d'); c.font = '118px "Lilita One",Arial Black'; c.textAlign = 'center'; c.fillStyle = '#fff'; let fs = 118; while (c.measureText(L.n.toUpperCase()).width > 990) c.font = `${--fs}px "Lilita One",Arial Black`; c.fillText(L.n.toUpperCase(), 512, 122);
    const sm = new THREE.MeshBasicMaterial({ map: tex(c, true), transparent: true, color: Cc({ bank: '#ffd24a', hotel: '#ff6a5a', museum: '#ffe9b0', site: '#ffa02a', casino: '#ff4fa0' }[L.style], 1.15), side: THREE.DoubleSide, alphaTest: .4 }); for (const [z, r] of [[this.m.Z + .1, 0], [-.1, Math.PI]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(this.m.X, this.m.X * .156), sm); s.position.set(this.m.X / 2, this.m.Y + 2.4, z); s.rotation.y = r; g.add(s); }
  }
  key(b, dx, dy) { const z = b.hx > b.hz; return b.k === 'floor' ? `f${Math.round(b.x) + dx},${Math.round(b.y / 4)},${Math.round(b.z) + dy}` : z ? `z${Math.round(b.x) + dx},${(b.y * 2 + dy) | 0},${Math.round(b.z)}` : `x${Math.round(b.x)},${(b.y * 2 + dy) | 0},${Math.round(b.z) + dx}`; }
  crack(ids) { for (const i of ids) { const a = this.at[i]; if (a) { a[0].d.array[a[1]] = .02; this.cr ||= new Set(); this.cr.add(i); } } }
  hide(id) {
    const a = this.at[id], b = this.m.boxes[id]; if (!a || b.gone) return false; b.gone = 1; b.on = 0; const [im, i] = a; im.setMatrixAt(i, M4.makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true; this.cr?.delete(id);
    const mark = (dx, dy, e) => { const o = this.nb.get(this.key(b, dx, dy)); if (o && !o.gone) { const [m, j] = this.at[o.id]; m.e.array[j * 4 + e] = 1; m.e.needsUpdate = true; if (b.k === 'floor') this.bar(o, dx, dy); } };
    if (b.k === 'floor') { mark(-2, 0, 1); mark(2, 0, 0); mark(0, -2, 3); mark(0, 2, 2); } else if (b.k === 'wall') { mark(-2, 0, 1); mark(2, 0, 0); }
    const q = this.posOf.get(id); if (q !== undefined) { this.pos.setMatrixAt(q, M4.makeScale(0, 0, 0)); this.pos.instanceMatrix.needsUpdate = true; } return true;
  }
  bar(o, dx, dz) { for (let n = 0; n < 3; n++) { const i = this.bars.count % 500; if (this.bars.count < 500) this.bars.count++; const l = rnd(.75, .3), v = new V(-Math.sign(dx) + rnd(.3, -.3), rnd(.35, -.55), -Math.sign(dz) + rnd(.3, -.3)).normalize(), s = rnd(.9, -.9), x = o.x - Math.sign(dx) * .85 + (dx ? 0 : s), z = o.z - Math.sign(dz) * .85 + (dz ? 0 : s); this.bars.setMatrixAt(i, M4.compose(P.set(x + v.x * l / 2, o.y + v.y * l / 2, z + v.z * l / 2), new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), v), Sc.set(1, l, 1))); this.bars.instanceMatrix.needsUpdate = true; } }
  update(dt, t, th, power, fx) {
    const X = this.m.X, c = Math.cos(th), s = Math.sin(th); this.off = [X - X * c, X * s]; this.g.matrix.makeRotationZ(-th); this.g.matrix.setPosition(this.off[0], this.off[1], 0); this.g.matrixWorldNeedsUpdate = true; this.g.updateMatrixWorld(true); LU.uInv.value.copy(this.g.matrixWorld).invert();
    let ch = false; for (let i = 0; i < this.lamp.length; i++) { let n = 0; for (const b of this.ceil[i]) if (!b.gone) n++; const on = n > 1 ? 1 : 0; if (!on && this.lb[i] > 0 && this.ceil[i].length > 1) { this.lb[i] = 0; this.fix.setMatrixAt(i, M4.makeScale(0, 0, 0)); ch = true; const nx = this.m.nx, nz = this.m.nz; fx?.sparks(((i % nx) + .5) * 4, ((i / (nx * nz) | 0) + .9) * 4, (((i / nx | 0) % nz) + .5) * 4); } const fl = this.lb[i] === 2 || Math.sin(i * 7.3) > 1.35 - th * .9 ? (Math.sin(t * 23 + i * 5) * Math.sin(t * 7.1 + i) > -.25 ? 1 : .12) : 1; this.lamp[i] = on * fl * power; }
    this.dt.needsUpdate = true; if (ch) this.fix.instanceMatrix.needsUpdate = true; this.fix.material.color.copy(LU.uLc.value).multiplyScalar(.35 * power + .01);
    if (this.cr?.size) for (const i of this.cr) { const a = this.at[i]; a[0].d.array[a[1]] = Math.min(1, a[0].d.array[a[1]] + dt * 1.6); a[0].d.needsUpdate = true; }
  }
  dispose(scene) { scene.remove(this.g); this.g.traverse(o => { if (o.isInstancedMesh) { o.dispose(); if (o.geometry !== unit) o.geometry.dispose(); } }); }
}

// ---- particles: soft sprites and solid chunks, all in tower space
class Particles {
  constructor(parent) {
    const mk = (n, map, add) => { const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; g.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position); g.setAttribute('uv', new THREE.PlaneGeometry(1, 1).attributes.uv); const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), r = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); a.usage = c.usage = r.usage = THREE.DynamicDrawUsage; g.setAttribute('a', a); g.setAttribute('c', c); g.setAttribute('r', r); g.instanceCount = 0;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: map } }, vertexShader: 'attribute vec4 a,c;attribute float r;varying vec4 vC;varying vec2 vU;void main(){vU=uv;vec4 p=modelViewMatrix*vec4(a.xyz,1.);vC=c;vC.a*=smoothstep(.15,1.3,-p.z);float s=sin(r),k=cos(r);p.xy+=mat2(k,s,-s,k)*position.xy*a.w;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D map;varying vec4 vC;varying vec2 vU;void main(){vec4 t=texture2D(map,vU);gl_FragColor=vec4(vC.rgb*t.rgb,t.a*vC.a);if(gl_FragColor.a<.004)discard;}' })); m.frustumCulled = false; m.renderOrder = 8; parent.add(m); return { n, g, a, c, r, k: 0, m }; };
    this.smoke = mk(420, smokePuff(), false); this.glow = mk(520, softDot(), true); this.s = []; this.ch = []; this.cm = new THREE.InstancedMesh(unit, lit(new THREE.MeshStandardMaterial({ roughness: .9 })), 520); this.cm.frustumCulled = false; this.cm.castShadow = this.cm.receiveShadow = true; this.cm.setColorAt(0, new THREE.Color()); parent.add(this.cm); this.dust = new THREE.Color('#b9ada0'); this.q = 1;
  }
  put(p, x, y, z, size, col, al, rot = 0) { if (p.k >= p.n) return; const i = p.k++; p.a.array.set([x, y, z, size], i * 4); p.c.array.set([col.r, col.g, col.b, al], i * 4); p.r.array[i] = rot; }
  puff(x, y, z, n, o = {}) { n = Math.ceil(n * this.q); for (let i = 0; i < n; i++) if (this.s.length < 380) this.s.push({ x: x + rnd(1, -1) * (o.w || .5), y: y + rnd(1, -1) * (o.h ?? .3), z: z + rnd(1, -1) * (o.w || .5), vx: rnd(1, -1) * (o.v || 1) + (o.dx || 0), vy: rnd(1, -.2) * (o.v || 1) + (o.dy || 0), vz: rnd(1, -1) * (o.v || 1) + (o.dz || 0), s: rnd(1.1, .5) * (o.s || 1), gr: o.gr ?? 1.6, t: 0, l: rnd(1.4, .6) * (o.l || 1.4), a: o.a ?? .5, r: rnd(6.3), vr: rnd(.8, -.8), c: o.c || this.dust, dr: o.dr ?? 1.8, k: 's' }); }
  spark(x, y, z, n, c, v = 5, s = .1, l = .6) { for (let i = 0; i < n * this.q; i++) if (this.s.length < 520) this.s.push({ x, y, z, vx: rnd(1, -1) * v, vy: rnd(1, -.6) * v, vz: rnd(1, -1) * v, s: s * rnd(1.4, .5), gr: 0, t: 0, l: l * rnd(1.3, .5), a: 1, r: 0, vr: 0, c, dr: .6, g: 1, k: 'g' }); }
  sparks(x, y, z) { this.spark(x, y, z, 14, Cc('#ffc36a', 5), 3.5, .09, .9); }
  chunks(x, y, z, hx, hy, hz, n, cols, o = {}) { n = Math.ceil(n * this.q); for (let i = 0; i < n; i++) { if (this.ch.length >= 500) this.ch.shift(); const s = rnd(1, .25) * (o.s || .32); this.ch.push({ x: x + rnd(1, -1) * hx, y: y + rnd(1, -1) * hy, z: z + rnd(1, -1) * hz, vx: rnd(1, -1) * (o.v || 1.4) + (o.dx || 0), vy: rnd(1, -.8) * (o.v || 1.4) + (o.dy || 0), vz: rnd(1, -1) * (o.v || 1.4) + (o.dz || 0), sx: s * rnd(1.5, .6), sy: s * (o.flat || rnd(1, .4)), sz: s * rnd(1.5, .6), e: new THREE.Euler(rnd(6), rnd(6), rnd(6)), w: rnd(7, -7), w2: rnd(7, -7), t: rnd(1), l: o.l || 6, c: cols[rnd(cols.length) | 0], rest: 0 }); } }
  update(dt, E) {
    const gx = G * E.s, gy = -G * E.c, m = E.m; this.smoke.k = this.glow.k = 0;
    this.s = this.s.filter(p => (p.t += dt) < p.l); for (const p of this.s) { const d = Math.exp(-p.dr * dt); p.vx *= d; p.vy *= d; p.vz *= d; if (p.g) { p.vx += gx * dt * .7; p.vy += gy * dt * .7; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.gr * dt; p.r += p.vr * dt; const k = p.t / p.l; p.k === 's' ? this.put(this.smoke, p.x, p.y, p.z, p.s, p.c, p.a * Math.min(1, k * 8) * (1 - k) ** 1.5, p.r) : this.put(this.glow, p.x, p.y, p.z, p.s, p.c, (1 - k)); }
    this.ch = this.ch.filter(p => (p.t += dt) < p.l && p.y > -2); const q = new THREE.Quaternion(); this.ch.forEach((p, i) => {
      if (!p.rest || E.s > .25) { p.vx += gx * dt; p.vy += gy * dt; const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt; let hit = null; if (nx > 0 && nx < m.X && ny < m.Y + 1 && nz > 0 && nz < m.Z) for (const b of m.grid[m.ci(nx, m.gx) + m.gx * (m.ci(nz, m.gz) + m.gz * m.ci(ny, m.gy))]) if (b.on && Math.abs(nx - b.x) < b.hx && Math.abs(ny - b.y) < b.hy + .04 && Math.abs(nz - b.z) < b.hz) { hit = b; break; }
        if (hit) { const top = Math.abs(p.y - hit.y) / hit.hy > Math.max(Math.abs(p.x - hit.x) / hit.hx, Math.abs(p.z - hit.z) / hit.hz) * .98; if (top) { p.rest = Math.abs(p.vy) < 1.5; p.vy *= -.25; p.vx *= .6; p.vz *= .6; } else { p.vx *= -.4; p.vz *= -.4; } p.w *= .5; p.w2 *= .5; } else { p.x = nx; p.y = ny; p.z = nz; } p.e.x += p.w * dt; p.e.z += p.w2 * dt; }
      const k = Math.min(1, (p.l - p.t) * 2); this.cm.setMatrixAt(i, M4.compose(P.set(p.x, p.y, p.z), q.setFromEuler(p.e), Sc.set(p.sx * k, p.sy * k, p.sz * k))); this.cm.setColorAt(i, p.c);
    }); this.cm.count = this.ch.length; this.cm.instanceMatrix.needsUpdate = this.cm.instanceColor.needsUpdate = true;
  }
  flush() { for (const p of [this.smoke, this.glow]) { p.g.instanceCount = p.k; for (const a of [p.a, p.c, p.r]) { a.clearUpdateRanges(); a.addUpdateRange(0, p.k * a.itemSize); a.needsUpdate = true; } } }
  dispose() { for (const p of [this.smoke, this.glow]) p.g.dispose(); this.cm.dispose(); }
}

const FinalPass = { uniforms: { tDiffuse: { value: null }, sp: { value: 0 }, hurt: { value: 0 }, t: { value: 0 }, vig: { value: .32 }, tint: { value: new V(1, 1, 1) }, asp: { value: 1.7 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float sp,hurt,t,vig,asp;uniform vec3 tint;${NOISE}
  void main(){vec2 d=u-.5;float r=length(d*vec2(asp,1.));vec3 c=vec3(0.);float k=sp*.045*smoothstep(.22,1.,r);if(k>.0005){for(int i=0;i<6;i++){c+=texture2D(tDiffuse,u-d*k*(float(i)/5.)).rgb;}c/=6.;}else c=texture2D(tDiffuse,u).rgb;
  float ab=(.0015+hurt*.012)*smoothstep(.3,1.,r);c.r=mix(c.r,texture2D(tDiffuse,u+d*ab).r,.8);c.b=mix(c.b,texture2D(tDiffuse,u-d*ab).b,.8);
  if(sp>.35){float a=atan(d.y,d.x*asp);float n=vn(vec2(a*34.,floor(t*22.)*7.3));c+=smoothstep(.72,.95,n)*smoothstep(.5,.95,r)*(sp-.35)*.4;}
  float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.12);c=mix(c,c*c*(3.-2.*c),.22);c*=tint;c*=1.-vig*smoothstep(.45,1.15,r);c=mix(c,vec3(.75,.05,.04),hurt*.55*smoothstep(.25,.95,r));gl_FragColor=vec4(c+(h2(u+fract(t))-.5)*.012,1.);}` };

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.info.autoReset = false; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(90, 1, .07, 1200); this.scene.add(this.cam); this.chars = new Map(); this.loot = new Map(); this.props = []; this.tags = new Map(); this.sh = { tr: 0, x: 0, y: 0, r: 0 }; this.c = { eye: EYE, roll: 0, dip: 0, dv: 0, bob: 0, fov: 0, pit: 0, flip: 0, sp: 0, hurt: 0, oa: 0 }; this.fov = 95; this.quality(2);
  }
  quality(q) { // 0 low, 1 medium, 2 high
    this.q = q; this.r.setPixelRatio(Math.min(devicePixelRatio, [.75, 1, 1.5][q])); this.comp?.dispose(); const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: [0, 2, 4][q] }); this.comp = new EffectComposer(this.r, rt); this.comp.addPass(new RenderPass(this.scene, this.cam)); if (q) this.comp.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .38, .55, 1)); this.comp.addPass(new OutputPass()); this.comp.addPass(this.fin = new ShaderPass(FinalPass)); if (this.env) { const s = this.env.sun.shadow; s.mapSize.setScalar(q ? 2048 : 1024); s.map?.dispose(); s.map = null; this.env.sun.castShadow = q > 0; } if (this.fx) this.fx.q = [.4, .7, 1][q]; this.size();
  }
  size() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.comp.setPixelRatio(this.r.getPixelRatio()); this.comp.setSize(w, h); this.cam.aspect = w / h; this.fin.uniforms.asp.value = w / h; }
  load(S, meId) {
    this.S = S; this.me = meId; const time = LEVELS[S.lvl].time, st = S.lvl + ''; if (this.st !== st) { this.env?.dispose(); this.env = buildEnv(this.scene, this.r, time, S.m); this.st = st; this.r.toneMappingExposure = TIMES[time].exp; this.env.sun.castShadow = this.q > 0; }
    this.tw?.dispose(this.scene); this.fx?.dispose(); this.tw = new Tower(S, this.scene, TIMES[time]); this.fx = new Particles(this.tw.g); this.fx.q = [.4, .7, 1][this.q]; this.fx.dust.copy(Cc('#b5aa9c')).lerp(Cc(TIMES[time].fog), .35).multiplyScalar(TIMES[time].night > .7 ? .45 : .85);
    for (const c of this.chars.values()) this.scene.remove(c.root); this.chars.clear(); this.loot.clear(); this.props = S.props.map(b => { const m = new THREE.Mesh(propGeo(b.k), kitMaterial); m.castShadow = m.receiveShadow = true; if (b.turn) m.rotation.y = Math.PI / 2; this.tw.g.add(m); return m; });
    if (this.arms) this.cam.remove(this.arms.root); this.arms = null; Object.assign(this.c, { oa: rnd(6), out: 0 }); this.crashed = 0; this.sh.tr = 0;
    for (const id of S.broken) this.tw.hide(id);
  }
  world(x, y, z, o = new V()) { const E = this.S.E; return o.set(x * E.c + y * E.s + this.tw.off[0], -x * E.s + y * E.c + this.tw.off[1], z); }
  shake(a) { this.sh.tr = Math.min(1, this.sh.tr + a); }
  near(x, y, z) { return P.set(x, y, z).applyMatrix4(this.tw.g.matrixWorld).distanceTo(this.cam.position); }
  // ---- things that happened
  broke(ids, why, x, y, z) {
    const E = this.S.E, S = this.S, cols = { floor: ['#8d877d', '#a39c90', '#6f6a62', '#b8b0a2'].map(c => Cc(c)), wall: ['#ded8cb', '#c9c2b4', '#b0a898'].map(c => Cc(c)), glass: [Cc('#cfeef5', 1.4), Cc('#eafcff', 1.6)] }; let n = 0;
    for (const i of ids) { const b = S.m.boxes[i]; if (!b || !this.tw.hide(i)) continue; n++; const far = this.near(b.x, b.y, b.z) > 34, glass = b.br === 1; if (far && n % 3) continue; let dx = 0, dy = 0, dz = 0; if (x !== undefined) { const l = Math.hypot(b.x - x, b.y - y, b.z - z) + .3, k = why === 'boom' ? 9 : why === 'player' ? 5.5 : 1; dx = (b.x - x) / l * k; dy = (b.y - y) / l * k; dz = (b.z - z) / l * k; } const v = this.S.players?.find(p => p.id === this.me); if (why === 'player' && v && !v.out) { const c = E.c, s = E.s; dx = (v.vx * c - v.vy * s) * .75; dy = (v.vx * s + v.vy * c) * .75; dz = v.vz * .75; }
      this.fx.chunks(b.x, b.y, b.z, b.hx, b.hy, b.hz, glass ? 16 : b.k === 'floor' ? 11 : 10, glass ? cols.glass : cols[b.k === 'floor' ? 'floor' : 'wall'], { dx, dy, dz, v: glass ? 2.4 : 1.6, s: glass ? .16 : .36, flat: glass ? .02 : 0, l: glass ? 2.6 : 6 });
      if (!glass) this.fx.puff(b.x, b.y, b.z, ids.length > 14 ? 2 : 4, { w: 1, s: 1.5, gr: 1.5, v: 1.2, dx: dx * .3, dy: dy * .3, dz: dz * .3, a: .42, l: 1.7 }); else this.fx.spark(b.x, b.y, b.z, 5, Cc('#dff8ff', 1.5), 3, .06, .5); }
    return n;
  }
  crack(ids, x, y, z) { this.tw.crack(ids); this.fx.puff(x, y, z, 5, { w: 1.6, s: .7, a: .4, v: .5, l: 1.2 }); }
  boom(x, y, z) { const f = this.fx; f.spark(x, y, z, 50, Cc('#ffb23a', 7), 11, .2, .8); f.spark(x, y, z, 6, Cc('#fff0c0', 5), 1.5, 3.4, .22); f.puff(x, y, z, 16, { s: 1.6, gr: 4, v: 5, a: .75, c: Cc('#3a322c') }); f.puff(x, y, z, 10, { s: 1.4, gr: 5, v: 4, a: .9, l: .5, c: Cc('#ff8a2a', 3) }); this.shake(clamp(1.3 - this.near(x, y, z) / 22, 0, 1)); }
  coins(x, y, z, n = 26) { this.fx.spark(x, y, z, n, Cc('#ffd24a', 3), 6, .13, 1.1); }
  hurt(k = 1) { this.c.hurt = Math.max(this.c.hurt, k); this.shake(.5 * k); }
  land(v) { this.c.dv -= Math.min(5.5, v * .32); this.shake(Math.max(0, v - 10) * .045); }
  crash() { if (this.crashed) return; this.crashed = 1; this.shake(1); const { X, Y, Z } = this.S.m, f = this.fx; f.q = 1; for (let i = 0; i < 90; i++) f.puff(rnd(X), rnd(Y), rnd(Z + 6, -6), 2, { w: 4, s: 7, gr: 7, v: 9, a: .85, l: 5.5, dr: 1.1 }); f.chunks(X / 2, Y / 2, Z / 2, X / 2, Y / 2, Z / 2, 160, ['#8d877d', '#a39c90', '#cfc7b8'].map(c => Cc(c)), { v: 14, s: .9, l: 7 }); for (const b of this.S.m.boxes) if ((b.k === 'facade' || b.k === 'glass') || (b.br && rnd() < .5)) this.tw.hide(b.id); }
  // ---- one frame
  frame(dt, me, o) {
    const { S, tw, c, fx } = this, E = S.E, t = LU.uTime.value += dt, cam = this.cam, g = tw.g;
    c.pw = damp(c.pw ?? 1, S.ambient?.k === 'dark' ? .04 : 1, 5, dt); tw.update(dt, t, E.th, c.pw, fx); E.evac ? tw.ex.value.set('#ff3a1a').multiplyScalar(1.6) : tw.ex.value.set(0, 0, 0);
    fx.update(dt, E); const yel = this.yel ||= Cc('#ffd24a', 1.1), grn = this.grn ||= Cc('#36ff96', 1);
    // furniture
    S.props.forEach((b, i) => { const m = this.props[i]; m.visible = !!b.on; if (b.on) { m.position.set(b.x, b.y, b.z); if (b.b) { b.sq = damp(b.sq || 0, 0, 7, dt); m.scale.set(1 + b.sq * .2, 1 - b.sq * .5, 1 + b.sq * .2); } if (Math.hypot(b.vx, b.vz, b.vy) > 3 && rnd() < dt * 9) fx.puff(b.x, b.y - b.hy, b.z, 1, { s: .5, a: .3, w: b.hx }); } });
    // loot
    const seen = new Set(); for (const l of S.loot) {
      seen.add(l.id); let m = this.loot.get(l.id); const it = ITEMS[l.i]; if (!m) { m = new THREE.Mesh(itemGeo(l.i), kitMaterial); m.castShadow = true; m.rotation.y = l.id * 2.4; m.scale.setScalar(.01); g.add(m); this.loot.set(l.id, m); m.pw = it.fx.startsWith('p:'); m.gc = Cc(m.pw ? '#4ae0ff' : it.v >= 6000 ? '#ffb52a' : it.v >= 2500 ? '#c46bff' : it.v >= 700 ? '#4aa8ff' : '#dfe6ee'); }
      m.scale.setScalar(damp(m.scale.x, 1.15, 12, dt)); const mv = Math.hypot(l.vx || 0, l.vy || 0, l.vz || 0), alive = it.fx === 'live' || it.fx === 'goose', hop = alive ? Math.abs(Math.sin(t * 11 + l.id)) * .12 : m.pw ? .12 + Math.sin(t * 2.5 + l.id) * .08 : 0; m.position.set(l.x, l.y + hop, l.z);
      if (alive) { m.rotation.y = -(l.a || 0) + Math.PI / 2; m.rotation.z = Math.sin(t * 11 + l.id) * .12; } else if (mv > 4) { m.rotation.x += dt * mv; m.rotation.y += dt * 4; } else { m.rotation.x = damp(m.rotation.x % 6.283, 0, 8, dt); m.rotation.y += dt * (m.pw ? 2.5 : .5); }
      const d = this.near(l.x, l.y, l.z); m.visible = d < 60; if (d < 42) { const pl = .75 + .25 * Math.sin(t * 3 + l.id); fx.put(fx.glow, l.x, l.y + hop, l.z, it.r * 4.4 + (m.pw ? .5 : 0), m.gc, (it.v >= 700 || m.pw ? .3 : .13) * pl); if (it.v >= 2500 || m.pw) fx.put(fx.glow, l.x + Math.sin(l.id * 9 + (t | 0)) * it.r * .7, l.y + it.r * .6 + hop, l.z + Math.cos(l.id * 5 + (t | 0)) * it.r * .5, .34 * Math.max(0, 1 - (t % 1) * 2), yel, .9, t * 2); if (it.fx === 'bomb' && l.fuse > 0) fx.put(fx.glow, l.x, l.y + .3, l.z, 1.6, Cc('#ff2a1a', 2), Math.sin(t * 18) > 0 ? .8 : .1); }
      if (l.thr > 0) fx.put(fx.glow, l.x, l.y, l.z, 1.1, yel, .5);
    }
    for (const [id, m] of this.loot) if (!seen.has(id)) { g.remove(m); this.loot.delete(id); }
    for (const h of S.m.chutes) { for (let i = 0; i < 6; i++) { const k = (t * .55 + i / 6) % 1; fx.put(fx.glow, h.x + Math.cos(i * 2.6 + t) * .8 * (1 - k), h.y - .3 + (1 - k) * 2.2 - .5, h.z + Math.sin(i * 2.6 + t) * .8 * (1 - k), .3, grn, k * .9); } fx.put(fx.glow, h.x, h.y - .2, h.z, 3.4, grn, .22 + .05 * Math.sin(t * 4)); }
    // people
    const fp = me && !me.out && !S.over && o.fp; for (const p of S.players) {
      let ch = this.chars.get(p.id); if (ch && ch.skin !== p.skin) { this.scene.remove(ch.root); this.chars.delete(p.id); ch = null; } if (!ch) { ch = new Character(p.skin); ch.skin = p.skin; ch.stk = []; ch.pt = 0; this.scene.add(ch.root); this.chars.set(p.id, ch); ch.root.traverse(q => { if (q.isMesh) q.castShadow = true; }); }
      const mine = p === me; if (p.out) { this.para(p, ch, dt, t); continue; } if (S.over && p.splat) { ch.root.visible = false; continue; }
      ch.root.visible = !(mine && fp) || this.q > 1 && false; if (ch.pose !== p.pose) { ch.pose = p.pose; ch.pt = 0; } ch.pt += dt; this.world(p.x, p.y, p.z, ch.root.position); ch.root.position.y -= p.stepY || 0; ch.root.rotation.set(0, p.yaw, 0); if (ch.root.visible) { ch.update(dt, { speed: Math.hypot(p.vx, p.vz), vy: p.vy, pose: p.pose, side: p.side || 1, t: t }); this.stack(ch, p); if (p.inv > 0 && p.stun <= 0) ch.root.visible = Math.sin(t * 30) > -.4; }
      const wp = ch.root.position; if (p.pu && !(mine && fp)) fx.put(fx.glow, p.x - E.s * .9, p.y + E.c * .9, p.z, 2.6, Cc({ coffee: '#ffb35a', magnet: '#ff5a5a', wrap: '#7ad7ff', rocket: '#ff8a2a' }[p.pu]), .3); if (p.hk) this.rope(p, mine && fp, dt); else if (p.rope) p.rope.visible = false; if (p.dash > 0) fx.puff(p.x - E.s * .8, p.y + E.c * .8, p.z, 1, { s: .6, a: .35, l: .6 }); if (p.pose === 'slide' && rnd() < dt * 40) fx.puff(p.x, p.y + .1, p.z, 1, { s: .4, a: .4, l: .8, w: .2 });
    }
    for (const [id, ch] of this.chars) if (!S.players.some(p => p.id === id)) { this.scene.remove(ch.root); this.chars.delete(id); }
    if (E.th > .25 && rnd() < dt * (2 + E.th * 9)) { const x = rnd(S.m.X), y = rnd(S.m.Y), z = rnd(S.m.Z); fx.puff(x, y, z, 1, { s: 1.2, a: .3, v: .8, l: 2.2 }); if (rnd() < .4) fx.sparks(x, y, z); }
    this.camera(dt, t, me, fp, o); fx.flush(); this.env.update(t, cam, fp ? cam.position : this.world(S.m.X / 2, S.m.Y / 2, S.m.Z / 2, new V()));
    const u = this.fin.uniforms; u.t.value = t % 100; u.sp.value = o.calm ? 0 : c.sp; u.hurt.value = c.hurt = Math.max(0, c.hurt - dt * 1.8); u.tint.value.set(1, 1, 1); if (S.ambient?.k === 'dark') u.tint.value.set(.85, .9, 1.15); this.r.info.reset(); this.comp.render(dt);
  }
  rope(p, own, dt) { if (!p.rope || p.rope.parent !== this.tw.g) { p.rope = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 5), new THREE.MeshBasicMaterial({ color: Cc('#ffe08a', 1.6) })); this.tw.g.add(p.rope); } const E = this.S.E, a = new V(), b = new V(p.hk.x, p.hk.y, p.hk.z); if (own) { a.set(.24, -.17, -.6).applyMatrix4(this.cam.matrixWorld).applyMatrix4(LU.uInv.value); } else a.set(p.x - E.s * 1.8, p.y + E.c * 1.8, p.z); const d = b.clone().sub(a), l = d.length(); p.rope.visible = true; p.rope.position.copy(a).addScaledVector(d, .5); p.rope.scale.y = l; p.rope.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize()); this.fx.put(this.fx.glow, b.x, b.y, b.z, .7, this.yel, .9); }
  stack(ch, p) { const st = p.st || []; if (ch.sk === st.join()) return; ch.sk = st.join(); for (const m of ch.stk) ch.back.remove(m); let y = 0; ch.stk = st.map((i, n) => { const m = new THREE.Mesh(itemGeo(i), kitMaterial), k = .78, r = ITEMS[i].r * k; m.scale.setScalar(k); m.position.set(Math.sin(n * 2.4) * .07, y + r * .8, 0); m.rotation.set(0, n * 1.3, Math.sin(n * 5) * .2); y += r * 1.35; m.castShadow = true; ch.back.add(m); return m; }); }
  para(p, ch, dt, t) { // floating down over the city after jumping out
    if (!p.fl) { p.fl = { p: this.world(p.x, p.y, p.z), v: new V(p.vx * .7, Math.max(2, p.vy), p.vz * .7), t: 0 }; const c = this.pg ||= (() => { const cs = ['#e5383b', '#fff8e6'], l = []; for (let i = 0; i < 7; i++) { const a = (i - 3) * .3; l.push(kbox(.62, .13, 1.5, cs[i % 2], Math.sin(a) * 2, Math.cos(a) * 2 + 1.1, 0, { rz: -a, b: .05, r: .8 })); } for (const sx of [-1, 1]) for (const z of [-.6, .6]) l.push(cyl(.01, .01, 2.6, '#222', sx * .95, 1.95, z * .55, { rz: -sx * .5, rx: z * .22 })); return merge(l); })(); const m = new THREE.Mesh(c, kitMaterial); m.castShadow = true; m.scale.setScalar(.01); ch.root.add(m); ch.chute = m; }
    const f = p.fl; f.t += dt; const out = f.v; out.y = damp(out.y, f.t > .6 ? -2.6 : -7, 2.5, dt); out.x = damp(out.x, Math.sign(out.x || 1) * 1.6, .6, dt); out.z = damp(out.z, Math.sign(out.z || 1) * 3.4, .5, dt); if (f.p.y > .1) f.p.addScaledVector(out, dt); else f.p.y = 0; if (ch.chute) ch.chute.scale.setScalar(damp(ch.chute.scale.x, f.t > .5 && f.p.y > .2 ? 1.25 : .01, 7, dt));
    ch.root.visible = true; ch.root.position.copy(f.p); ch.root.rotation.set(0, Math.atan2(-out.x, -out.z), Math.sin(t * 1.5) * .1); ch.update(dt, { speed: 0, vy: out.y, pose: f.p.y > .2 ? 'para' : 'cheer', side: 1, t }); this.stack(ch, { st: [] });
  }
  camera(dt, t, me, fp, o) {
    const { cam, c, S, sh } = this, m = S.m; sh.tr = Math.max(0, sh.tr - dt * 1.5); const q = sh.tr ** 2 * (o.calm ? .35 : 1), n = (a, b) => Math.sin(t * a + b) * Math.sin(t * a * 1.7 + b * 3);
    if (this.arms) this.arms.root.visible = !!fp;
    if (fp) {
      if (!this.arms || this.arms.skin !== me.skin) { if (this.arms) cam.remove(this.arms.root); this.arms = new Arms(me.skin); this.arms.skin = me.skin; this.arms.root.traverse(a => { if (a.isMesh) { a.material = armMat; a.castShadow = false; a.frustumCulled = false; } }); cam.add(this.arms.root); this.ap = ''; this.at0 = 0; }
      const hs = Math.hypot(me.vx, me.vz), low = me.pose === 'slide' ? .78 : o.crouch && me.on ? 1.05 : me.pose === 'mantle' ? 1.35 : EYE, sw = o.calm ? .35 : 1; c.eye = damp(c.eye, low, 13, dt);
      c.dv += (-c.dip * 190 - c.dv * 17) * dt; c.dip = clamp(c.dip + c.dv * dt, -.55, .25); if (me.pose === 'ground' && hs > 1) c.bob += dt * (5.4 + hs * .95); const ba = me.pose === 'ground' ? Math.min(1, hs / 8) : me.pose === 'wallrun' ? .8 : 0; if (me.pose === 'wallrun') c.bob += dt * 15; c.ba = damp(c.ba || 0, ba * sw, 9, dt);
      const side = o.mx || 0, roll = me.pose === 'wallrun' ? me.side * .21 : me.pose === 'slide' ? .055 : me.zip ? Math.sin(t * 3) * .05 : -side * .022; c.roll = damp(c.roll, roll * sw, 8, dt); c.pit = damp(c.pit, me.man ? -.2 * sw : me.climb > 0 ? .12 : 0, 11, dt); if (me.roll > 0 && !c.fl) c.fl = 1e-3; if (c.fl) { c.fl += dt / .46; if (c.fl >= 1) c.fl = 0; } const fl = c.fl && !o.calm ? c.fl * c.fl * (3 - 2 * c.fl) * Math.PI * 2 : 0;
      this.world(me.x, me.y, me.z, cam.position); cam.position.y += c.eye + (me.stepY ? -me.stepY : 0) + c.dip + Math.sin(c.bob * 2) * .042 * c.ba - (fl ? Math.sin(fl / 2) * .75 : 0); const bx = Math.cos(c.bob) * .03 * c.ba; cam.position.x += Math.cos(me.yaw) * bx; cam.position.z -= Math.sin(me.yaw) * bx;
      cam.rotation.order = 'YXZ'; cam.rotation.set(me.pitch + c.pit + c.dip * .22 - fl + n(31, 1) * q * .09 + (me.stun > 0 ? Math.sin(t * 13) * .12 : 0), me.yaw + n(27, 5) * q * .07, c.roll + Math.cos(c.bob) * .006 * c.ba + n(23, 9) * q * .1 + (me.stun > 0 ? Math.sin(t * 9) * .4 * Math.min(1, me.stun * 2) : 0));
      const sp3 = Math.hypot(hs, me.vy * .7); c.fov = damp(c.fov, clamp((sp3 - 6) * 1.5, 0, 17) + (me.dash > 0 ? 9 : 0), 7, dt); c.sp = damp(c.sp, clamp((sp3 - 9.2) / 8, 0, 1) + (me.dash > 0 ? .5 : 0), 8, dt); const vf = 2 * Math.atan(Math.tan((this.fov + (o.calm ? 0 : c.fov)) * Math.PI / 360) / Math.max(1.2, cam.aspect)) * 180 / Math.PI; cam.fov = vf; if (this.ap !== me.pose) { this.ap = me.pose; this.at0 = 0; } this.at0 += dt;
      this.arms.update(dt, { speed: hs, vy: me.vy, pose: me.pose, side: me.side || 1, pitch: me.pitch, holding: false, swayX: o.swayX || 0, swayY: o.swayY || 0, t0: this.at0 });
    } else {
      c.sp = damp(c.sp, 0, 5, dt); cam.fov = damp(cam.fov, 58, 4, dt); cam.rotation.order = 'YXZ'; const mid = this.world(m.X / 2, m.Y * .52, m.Z / 2);
      if (me?.out && me.fl && (me.fl.t < 7 && me.fl.p.y > .5) && !S.over && o.fp) { const f = me.fl.p, a = new V(f.x - mid.x, 0, f.z - mid.z).normalize(); if (!isFinite(a.x)) a.set(1, 0, 0); const to = f.clone().addScaledVector(a, 6.5); to.y += 3; const k = Math.min(1, me.fl.t * 1.5); cam.position.lerp(to, 1 - Math.exp(-dt * 4 * k - (me.fl.t < .1 ? 0 : 0))); c.look = c.look || f.clone(); c.look.lerp(f.clone().lerp(mid, .12), 1 - Math.exp(-dt * 9)); cam.lookAt(c.look); }
      else { c.oa += dt * .085; const R = Math.max(46, m.Y * 1.32) + E0(S) * 12, a = c.oa, to = new V(mid.x * .6 + m.X * .3 + Math.sin(a) * R, 24 + mid.y * .75 + Math.sin(a * .7) * 7, mid.z + Math.cos(a) * R); if (!o.fp || c.cut) cam.position.copy(to); else cam.position.lerp(to, 1 - Math.exp(-dt * 1.6)); c.look = c.look || mid.clone(); c.look.lerp(mid, 1 - Math.exp(-dt * 3)); cam.lookAt(c.look); if (o.shiftX) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * o.shiftX, 0, innerWidth, innerHeight); }
      cam.position.x += n(29, 2) * q * .8; cam.position.y += n(33, 4) * q * .8;
    }
    if ((fp || !o.shiftX) && cam.view?.enabled) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  // screen position of a spot in the tower, for HUD markers
  project(x, y, z) { const v = this.world(x, y, z, new V()), d = v.distanceTo(this.cam.position); v.project(this.cam); return { x: v.x, y: v.y, back: v.z > 1, d }; }
}
const E0 = S => S.E.s;
// costume pictures for the menu
export function portrait(i) { const r = portrait.r ||= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, .1, 20); r.setSize(144, 144); r.toneMapping = THREE.ACESFilmicToneMapping; s.add(new THREE.HemisphereLight('#fff', '#a89', 3.2)); const d = new THREE.DirectionalLight('#fff', 3); d.position.set(-2, 3, -4); s.add(d); const ch = new Character(i); ch.update(.3, { speed: 0, vy: 0, pose: 'ground', side: 1, t: 1 }); ch.root.rotation.y = .35; s.add(ch.root); c.position.set(0, 1.35, -3.9); c.lookAt(0, .98, 0); const L = LU.uLamp.value; if (!L) LU.uLamp.value = new THREE.DataTexture(new Float32Array([0]), 1, 1, THREE.RedFormat, THREE.FloatType); const inv = LU.uInv.value.clone(); LU.uInv.value.makeTranslation(-999, 0, 0); r.render(s, c); LU.uInv.value.copy(inv); LU.uLamp.value = L; const o = document.createElement('canvas'); o.width = o.height = 144; o.getContext('2d').drawImage(r.domElement, 0, 0); return o; }
