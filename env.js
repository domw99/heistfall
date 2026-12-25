// Sky, sun, city and traffic. World space: y = 0 is the street.
import * as THREE from 'three';
import { box, cyl, merge, kitMaterial, XMAS } from './kit.js';
// a street car, 4.4 m long, facing +z; the paint is white so every instance can tint it. Glossy parts (r < .17) skip the surface painting, which cannot follow instances.
const carGeo = () => { const G = { r: .16, m: .2 }, D = '#1a1c22', K = '#7f93a6', L = { ...G, flat: 1 }, S = [-1, 1]; return merge([box(1.86, .42, 4.4, '#fff', 0, .62, 0, G), box(1.74, .2, 1.25, '#fff', 0, .87, 1.4, L), box(1.74, .2, .95, '#fff', 0, .87, -1.62, L), box(1.6, .46, 2.15, K, 0, 1.12, -.18, L), box(1.5, .1, 1.55, '#fff', 0, 1.38, -.22, L), ...S.map(i => box(.1, .46, .1, '#fff', i * .76, 1.12, -.2, L)), ...S.map(i => box(1.9, .2, .16, D, 0, .48, i * 2.2, L)), box(1.1, .16, .06, D, 0, .68, 2.2, L), ...S.flatMap(i => S.flatMap(j => [cyl(.36, .36, .24, D, i * .86, .36, j * 1.38, { ...G, rz: Math.PI / 2, n: 12 }), cyl(.19, .19, .26, '#b9c0c8', i * .87, .36, j * 1.38, { ...G, rz: Math.PI / 2, n: 6 })])), ...S.map(i => box(.2, .14, .1, '#fff', i * 1, .98, .72, L))]); };
const C = h => new THREE.Color(h);
export const TIMES = {
  sunset: { top: '#33408c', mid: '#e0708a', hor: '#ffb066', sun: '#ffb27a', si: 5.2, dir: [.35, .3, .9], amb: .75, fog: '#e79a7c', lamp: '#ffe9c4', li: 7, night: .45, cloud: '#ffb99a', exp: .92 },
  dusk: { top: '#141b45', mid: '#6a4a92', hor: '#ff8a6b', sun: '#ff9a86', si: 2.6, dir: [-.5, .24, .8], amb: .9, fog: '#77557f', lamp: '#ffe4bd', li: 11, night: .8, cloud: '#c97a98', exp: 1.05 },
  morning: { top: '#4a97e6', mid: '#a9d5f5', hor: '#fff0cf', sun: '#fff0cc', si: 5.4, dir: [-.6, .55, .7], amb: 1, fog: '#cfe4ee', lamp: '#fff4dc', li: 5, night: .08, cloud: '#ffffff', exp: .84 },
  noon: { top: '#2a78dc', mid: '#7dbcf0', hor: '#dcefff', sun: '#fff6e0', si: 6, dir: [.4, .8, .55], amb: 1, fog: '#bfdcf0', lamp: '#ffe2ae', li: 5, night: .03, cloud: '#ffffff', exp: .8 },
  night: { top: '#04050f', mid: '#141238', hor: '#3a2360', sun: '#9fb6ff', si: 1.5, dir: [-.35, .6, .75], amb: 1.35, fog: '#1b1638', lamp: '#ffc4a8', li: 9, night: 1, cloud: '#3b3566', exp: 1.12 },
};
const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;

export function buildEnv(scene, renderer, time, tower) {
  const T = TIMES[time], g = new THREE.Group(), dir = new THREE.Vector3(...T.dir).normalize(), U = { t: { value: 0 } }; g.renderOrder = 1; scene.add(g); // after the building, so whatever it hides costs nothing
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: U.t, top: { value: C(T.top) }, mid: { value: C(T.mid) }, hor: { value: C(T.hor) }, sc: { value: C(T.sun) }, cc: { value: C(T.cloud) }, d: { value: dir }, ni: { value: T.night } },
    vertexShader: 'varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 v;uniform vec3 top,mid,hor,sc,cc,d;uniform float t,ni;${NOISE}
    void main(){vec3 n=normalize(v);float y=n.y;vec3 c=mix(hor,mid,smoothstep(-.02,.22,y));c=mix(c,top,smoothstep(.12,.75,y));float s=max(dot(n,d),0.);
    c+=sc*(pow(s,900.)*18.+pow(s,60.)*.5+pow(s,7.)*.22)*(1.-ni*.55);
    if(ni>.7){vec2 q=n.xz/(abs(y)+.35)*70.;float st=step(.985,h2(floor(q)))*smoothstep(.45,.0,length(fract(q)-.5));c+=st*smoothstep(.05,.4,y)*(.6+.4*sin(t*2.+h2(floor(q))*40.));}
    if(y>.01){vec2 q=n.xz/(y+.14)*1.1+t*.006;float f=smoothstep(.5,.86,fbm(q*1.4));float lit=smoothstep(.45,.8,fbm(q*1.4+d.xz*.16));c=mix(c,mix(cc,cc*.55+top*.25,lit)+sc*pow(s,5.)*.35,f*.85*smoothstep(.01,.16,y));}
    c=mix(hor*.75,c,smoothstep(-.12,.02,y));gl_FragColor=vec4(c,1.);}`,
  })); sky.scale.setScalar(1); sky.frustumCulled = false; sky.renderOrder = 10; g.add(sky);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(sky.clone()); const env = pm.fromScene(es, .02, .1, 10); pm.dispose(); scene.environment = env.texture; scene.environmentIntensity = T.amb;
  scene.fog = new THREE.Fog(T.fog, 90, 520);
  const sun = new THREE.DirectionalLight(T.sun, T.si); sun.castShadow = true; const sc = sun.shadow; sc.mapSize.set(2048, 2048); sc.camera.near = 1; sc.camera.far = 150; Object.assign(sc.camera, { left: -26, right: 26, top: 26, bottom: -26 }); sc.bias = -.0004; sc.normalBias = .035; g.add(sun, sun.target, new THREE.HemisphereLight('#000', T.lamp, T.night * .55)); // street light from below, so the falling building never goes black

  // ---- city blocks on a 52 m grid; the tower stands in the middle block and falls towards +x
  const P = 52, cx = tower.X / 2, cz = tower.Z / 2, list = [], roof = []; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const pal = (T.night > .7 ? T.night > .9 ? ['#3d3f86', '#6a3a80', '#256a86', '#7d3560', '#2f5a78'] : ['#4a55a8', '#a8476e', '#2f8088', '#7a4a9c', '#b8623f'] : ['#f0cf94', '#d9714e', '#8fbfd9', '#f3e6cf', '#7fa3c4', '#e39a55']).map(C);
  for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) {
    if (!i && !k) continue; const d = Math.hypot(i, k), path = k === 0 && i > 0 && i < 3;
    for (const [a, b] of r() < .35 ? [[0, 0]] : r() < .5 ? [[-.5, 0], [.5, 0]] : [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) {
      if (path && i === 1) continue; const w = (a ? 17 : 36) * (.8 + r() * .2), z = (b ? 17 : 36) * (.8 + r() * .2), h = path ? 5 + r() * 5 : Math.max(9, (d < 1.6 ? 9 + r() * 9 : 16 + r() ** 2 * 70 + (d > 4 ? r() * 30 : 0))), x = cx + i * P + a * 20, y = cz + k * P + b * 20;
      list.push([x, h / 2, y, w, h, z, pal[r() * pal.length | 0]]); if (h > 26 && r() < .5) list.push([x, h + 3, y, w * .6, 6, z * .6, pal[r() * pal.length | 0]]);
      if (d < 3.5) for (let q = 0; q < 3; q++) roof.push([x + (r() - .5) * w * .7, h + .8, y + (r() - .5) * z * .7, 1.5 + r() * 3, 1.6 + r() * 1.5, 1.5 + r() * 3]);
    }
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), unit = new THREE.BoxGeometry(1, 1, 1);
  const bm = new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0 }); bm.onBeforeCompile = q => {
    q.uniforms.ni = { value: T.night }; q.uniforms.lc = { value: C(T.lamp) };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vN,vS;flat varying float vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vP=(position+.5)*vS;vN=normal;vR=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP,vN,vS;flat varying float vR;uniform float ni;uniform vec3 lc;${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;float win=0.;vec3 glow=vec3(0.);if(abs(vN.y)<.5){float u=abs(vN.x)>.5?vP.z:vP.x;float wd=abs(vN.x)>.5?vS.z:vS.x;float cw=wd/floor(wd/(2.4+vR*1.6));vec2 c=vec2(u/cw,vP.y/3.3);vec2 id=floor(c),f=fract(c);float e=fwidth(c.x)+.02;float sx=vR>.6?.06:.2,sy=vR>.6?.12:.26;
      win=smoothstep(sx-e,sx+e,f.x)*smoothstep(sx-e,sx+e,1.-f.x)*smoothstep(sy-e,sy+e,f.y)*smoothstep(.12-e,.12+e,1.-f.y)*step(1.,id.y);float on=step(1.-(.12+ni*.42),h2(id+vR*91.));
      diffuseColor.rgb*=.82+.25*vn(vP.xy*.3+vP.z*.2);
      // close up: bricks or panels, frames round the windows, bars, blinds, ledges and a cornice. All of it fades out before it can shimmer
      float near=1.-smoothstep(.02,.09,fwidth(vP.y)+fwidth(u)),mid=1.-smoothstep(.12,.4,fwidth(vP.y)+fwidth(u));vec2 bk=vR>.6?vec2(u/cw*2.,vP.y/1.65):vec2(u/.5+.5*step(1.,mod(vP.y/.22,2.)),vP.y/.22);vec2 bf=fract(bk);diffuseColor.rgb*=1.-near*.28*max(step(bf.x,vR>.6?.02:.06),step(bf.y,vR>.6?.02:.12));if(vR<=.6)diffuseColor.rgb*=1.+near*.22*(h2(floor(bk))-.5);
      float fr=step(sx-.045,f.x)*step(sx-.045,1.-f.x)*step(sy-.05,f.y)*step(.09,1.-f.y)*step(1.,id.y)*(1.-win);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.45+.03,fr*mid);
      float lg=max(step(mod(vP.y,13.2),.4)*step(3.,vP.y),step(vS.y-.7,vP.y));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+.02,lg);diffuseColor.rgb*=1.-.35*mid*step(mod(vP.y+.35,13.2),.35)*step(3.,vP.y);
      float bar=max(step(abs(f.x-.5),.018),step(abs(f.y-.62),.014)*step(vR,.6))*mid;win*=1.-bar*.85;float bd=step(1.-.12-.62*h2(id+vR*37.)*step(.45,h2(id*3.1+vR)),f.y)*win;
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(vec3(.1,.24,.38),vec3(.3,.55,.72),clamp(vP.y/vS.y*.7+.35*h2(id+7.),0.,1.))*(1.-ni*.8),vec3(.62,.56,.46)*(1.-ni*.5),bd*.7),win*.9);roughnessFactor=mix(.85,.12,win);float hc=h2(vec2(vR*17.,3.));vec3 wc=hc<.4?lc:hc<.6?vec3(1.,.62,.22):hc<.8?vec3(1.,.5,.62):vec3(.42,.85,1.);glow=win*on*mix(wc,vec3(.6,.8,1.),step(.86,h2(id.yx+vR*13.)))*(.12+ni*1.15)*(.5+.5*h2(id*1.7+3.));
      if(id.y<1.&&abs(vS.y-6.)>.01){ // shops along the street: striped awning, lit window, door
      float sw=wd/max(1.,floor(wd/6.)),si=floor(u/sw),x=fract(u/sw)*sw,h=h2(vec2(si,vR*57.+abs(vN.x)*3.)),y=vP.y;vec3 sc=h<.25?vec3(.55,.08,.07):h<.5?vec3(.06,.26,.2):h<.75?vec3(.08,.17,.42):vec3(.6,.36,.06);
      float gl=step(.55,y)*step(y,2.25)*step(.35,x)*step(x,sw-.35)*step(.05,abs(fract((x-.35)/((sw-.7)/3.))-.5)*-1.+.5),dr=step(.35+(sw-.7)*.667,x)*step(x,sw-.4)*step(y,2.25);gl=max(gl,dr*step(.12,y)*step(.05,abs(fract((x-.35)/((sw-.7)/3.))-.5)*-1.+.5));
      diffuseColor.rgb=mix(diffuseColor.rgb*.6,vec3(.06,.08,.1),gl);roughnessFactor=mix(.85,.12,gl);float aw=step(2.3,y)*step(y,2.95);diffuseColor.rgb=mix(diffuseColor.rgb,mix(sc,vec3(.8,.77,.7),step(.5,fract(x/.8))*mid)*(.65+.55*(y-2.3)),aw);
      glow+=gl*mix(lc,vec3(1.,.85,.6),.5)*(.1+ni*.8)*step(.25,h2(vec2(si,vR*11.)))*(.55+.45*vn(vec2(u*1.7,y*2.)))+aw*sc*ni*.25;}}else diffuseColor.rgb*=.55;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;');
  };
  const city = new THREE.InstancedMesh(unit, bm, list.length); list.forEach((b, i) => { city.setMatrixAt(i, M.compose(V.set(b[0], b[1], b[2]), Q, S.set(b[3], b[4], b[5]))); city.setColorAt(i, b[6]); }); city.frustumCulled = false; g.add(city);
  const rm = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ color: '#8a8d90', roughness: .7, metalness: .3 }), roof.length); roof.forEach((b, i) => rm.setMatrixAt(i, M.compose(V.set(b[0], b[1], b[2]), Q, S.set(b[3], b[4], b[5])))); rm.frustumCulled = false; g.add(rm);
  // ---- streets
  const gm = new THREE.MeshStandardMaterial({ roughness: .95 }); gm.onBeforeCompile = q => {
    q.uniforms.o = { value: new THREE.Vector2(cx, cz) }; q.uniforms.lot = { value: new THREE.Vector2(tower.X / 2 + .7, tower.Z / 2 + .7) }; q.uniforms.ni = { value: T.night }; q.uniforms.lc = { value: C(T.lamp) };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xz;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG;uniform vec2 o,lot;uniform float ni;uniform vec3 lc;${NOISE}`).replace('#include <color_fragment>', `if(all(lessThan(abs(vG-o),lot)))discard; // no street under the building: it sways, and the paving came up through the lobby floor
      vec2 q=vG-o+26.;vec2 b=mod(q,52.)-26.;vec2 a=abs(b);float road=step(20.,max(a.x,a.y));float walk=step(17.6,max(a.x,a.y))*(1.-road);
      vec3 col=mix(vec3(.3,.31,.3),vec3(.17,.33,.12),step(.55,vn(floor(q/52.)*7.3)));
      // squares: checked stone paving, a ring of darker slabs round a planted middle; it blurs to a flat colour far away
      {float px=max(fwidth(vG.x),fwidth(vG.y)),pn=1.-smoothstep(.15,.7,px);vec2 pt=b/1.6,pc=floor(pt),pf=fract(pt);float ck=mod(pc.x+pc.y,2.),jt=max(step(pf.x,.05),step(pf.y,.05)),rg=max(a.x,a.y);vec3 pv=vec3(.36,.345,.32)*(1.+pn*(.16*ck-.08+.16*(h2(pc)-.5)))*(1.-.4*jt*pn);pv=mix(pv,vec3(.24,.17,.14)*(1.+pn*.25*(h2(pc+3.)-.5)),step(11.2,rg)*step(rg,12.8));
      float gs=step(rg,6.4);pv=mix(pv,vec3(.42,.4,.37),step(rg,6.9)*(1.-gs));pv=mix(pv,vec3(.12,.27,.08)*(.7+.6*vn(vG*1.3))*(.85+.3*vn(vG*9.)),gs);col=pv;}
      col=mix(col,vec3(.5,.49,.46)*(.9+.1*step(.06,fract(q.x*.5))*step(.06,fract(q.y*.5))),walk);col=mix(col,vec3(.09,.092,.1)*(.8+.4*vn(vG*2.)),road);
      vec2 l=26.-a;float ew=step(l.y,.14)*step(.45,fract(q.x/6.))*step(a.x,19.),ns=step(l.x,.14)*step(.45,fract(q.y/6.))*step(a.y,19.);col=mix(col,vec3(.85,.75,.35),max(ew,ns));
      float cr=step(abs(a.x-18.8),1.1)*step(20.4,a.y)*step(.5,fract(q.y/1.3))+step(abs(a.y-18.8),1.1)*step(20.4,a.x)*step(.5,fract(q.x/1.3));col=mix(col,vec3(.75),min(cr,1.)*road);diffuseColor.rgb=col;
      vec2 lp=vec2(19.,mod(b.y+6.5,13.)-6.5);float pool=exp(-dot(vec2(a.x,mod(b.y,13.)-6.5)-vec2(20.,0.),vec2(a.x,mod(b.y,13.)-6.5)-vec2(20.,0.))*.05)+exp(-dot(vec2(a.y,mod(b.x,13.)-6.5)-vec2(20.,0.),vec2(a.y,mod(b.x,13.)-6.5)-vec2(20.,0.))*.05);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*lc*pool*ni*1.6;');
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), gm); ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -.05, cz); ground.receiveShadow = true; g.add(ground);
  // ---- traffic and police
  const nC = 90, cars = new THREE.InstancedMesh(carGeo(), kitMaterial, nC + 8), lights = new THREE.InstancedMesh(unit, new THREE.MeshBasicMaterial({ fog: true }), nC * 2 + 16), cc = ['#d8d8d8', '#222', '#b3202c', '#2456a8', '#f0c419', '#5b6770'].map(C), car = [];
  for (let i = 0; i < nC; i++) { car.push({ ax: r() < .5, lane: Math.round((r() - .5) * 7) * P + P / 2 + (r() < .5 ? 1 : -1) * 3, o: r() * 700, v: 7 + r() * 9 }); const c = cc[r() * cc.length | 0]; cars.setColorAt(i, c); lights.setColorAt(i * 2, C('#fff3cf')); lights.setColorAt(i * 2 + 1, C('#ff2a1a')); }
  for (let i = 0; i < 16; i++) { lights.setColorAt(nC * 2 + i, C('#fff')); if (i < 8) cars.setColorAt(nC + i, C('#f4f7fb')); } cars.frustumCulled = lights.frustumCulled = false; g.add(cars, lights);
  if (XMAS) { // snow all round the camera, never inside the building
    const n = 2600, pg = new THREE.BufferGeometry(), a = new Float32Array(n * 3).map(() => Math.random()); pg.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, bd: { value: new THREE.Vector3(tower.X, tower.Y, tower.Z) }, k: { value: .55 + .45 * (1 - T.night) } }, vertexShader: 'uniform float t;uniform vec3 bd;varying float a;void main(){vec3 B=vec3(56.,40.,56.),p=position*B;p.y-=t*(1.6+position.x*1.6);p.x+=sin(t*.7+position.z*40.)*.8;p=cameraPosition+mod(p-cameraPosition,B)-B*.5;vec4 v=viewMatrix*vec4(p,1.);float in_=step(-.3,p.x)*step(p.x,bd.x+.3)*step(-.3,p.z)*step(p.z,bd.z+.3)*step(p.y,bd.y+.2);a=(1.-in_)*step(0.,p.y)*smoothstep(28.,16.,-v.z)*smoothstep(.6,2.5,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=min(13.,(.05+.05*position.y)*projectionMatrix[1][1]*900./max(.5,-v.z));if(a<.01)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'uniform float k;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(k),a*smoothstep(.5,.3,r)*.9);}' });
    const sn = new THREE.Points(pg, sm); sn.frustumCulled = false; sn.renderOrder = 6; g.add(sn);
  }
  const PQ = new THREE.Quaternion(), PO = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), red = C('#ff1a22').multiplyScalar(4), blue = C('#2050ff').multiplyScalar(4), dark = C('#111');
  return { city: list,
    T, sun, dir, dispose() { scene.remove(g); env.dispose(); sun.dispose(); g.traverse(o => { o.geometry?.dispose(); if (o.material !== kitMaterial) o.material?.dispose(); }); },
    update(t, cam, focus) {
      U.t.value = t; sky.position.copy(cam.position);
      const s = 1.7; sun.target.position.set(Math.round(focus.x / s) * s, Math.round(focus.y / s) * s, Math.round(focus.z / s) * s); sun.position.copy(sun.target.position).addScaledVector(dir, 75);
      car.forEach((c, i) => { const side = Math.sign(((c.lane - P / 2) % P + P) % P > P / 2 ? -1 : 1), u = (((c.o + t * c.v) % 700) - 350) * side, x = c.ax ? u : c.lane, z = c.ax ? c.lane : u; cars.setMatrixAt(i, M.compose(V.set(cx + x, 0, cz + z), PQ.setFromAxisAngle(UP, c.ax ? side * Math.PI / 2 : side > 0 ? 0 : Math.PI), S.set(1, 1, 1))); const f = 2.2 * side; lights.setMatrixAt(i * 2, M.compose(V.set(cx + x + (c.ax ? f : 0), .7, cz + z + (c.ax ? 0 : f)), Q, S.set(c.ax ? .1 : 1.6, .18, c.ax ? 1.6 : .1))); lights.setMatrixAt(i * 2 + 1, M.compose(V.set(cx + x - (c.ax ? f : 0), .75, cz + z - (c.ax ? 0 : f)), Q, S.set(c.ax ? .1 : 1.6, .15, c.ax ? 1.6 : .1))); });
      for (let i = 0; i < 16; i++) { // eight police cars round the building, each with a red and a blue light on the roof
        const j = i >> 1, k = i % 2, a = j / 8 * 6.28 + .4, x = cx - 6 + Math.cos(a) * (tower.X / 2 + 9), z = cz + Math.sin(a) * 19; PQ.setFromAxisAngle(UP, j * 2.1); if (!k) cars.setMatrixAt(nC + j, M.compose(V.set(x, 0, z), PQ, S.set(1, 1, 1)));
        PO.set(k ? .42 : -.42, 1.5, -.2).applyQuaternion(PQ); lights.setMatrixAt(nC * 2 + i, M.compose(V.set(x + PO.x, PO.y, z + PO.z), PQ, S.set(.7, .18, .34))); lights.setColorAt(nC * 2 + i, Math.sin(t * 14 + i * 2) > 0 ? (i % 2 ? red : blue) : dark); }
      cars.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = lights.instanceColor.needsUpdate = true;
    },
  };
}
