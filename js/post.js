// The picture after the 3D is drawn: glow, light shafts, colour and lens effects in as few passes as possible,
// plus a resolution that follows the graphics card so the frame rate stays steady.
import * as THREE from 'three';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', V2 = THREE.Vector2, MIPS = 5;
const mat = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const small = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, depthBuffer: false, generateMipmaps: false };
// ---- reflections: shiny floors and window panes look the room up in the picture before this one, kept at half size with its distances
export const RU = { uBack: { value: null }, uPV: { value: new THREE.Matrix4() }, uRefl: { value: 0 }, uWet: { value: 0 } };
export const GL_REFL = `uniform sampler2D uBack;uniform mat4 uPV;uniform float uRefl,uWet;
vec4 room(vec3 wp,vec3 wr,float ro){vec4 a=uPV*vec4(wp,1.),b=uPV*vec4(wr,0.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),t0=0.,t=.08+.02*j;vec2 sz=vec2(textureSize(uBack,0));
for(int i=0;i<30;i++){vec4 p=a+b*t;if(p.w<.1)break;vec2 u=p.xy/p.w*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break;float d=1./max(texelFetch(uBack,ivec2(u*sz),0).a,.0005),g=p.w-d;
if(g>0.&&g<.25+(t-t0)*1.6){float lo=t0,hi=t;for(int k=0;k<5;k++){float m=.5*(lo+hi);vec4 q=a+b*m;if(q.w>1./max(texelFetch(uBack,ivec2((q.xy/q.w*.5+.5)*sz),0).a,.0005))hi=m;else lo=m;}
vec4 q=a+b*hi;u=q.xy/q.w*.5+.5;vec2 r=(ro*.06*min(hi,3.)/q.w+.0016)*vec2(sz.y/sz.x,1.);vec3 c=(texture2D(uBack,u+r*vec2(1.,.4)).rgb+texture2D(uBack,u+r*vec2(-.4,1.)).rgb+texture2D(uBack,u-r*vec2(1.,.4)).rgb+texture2D(uBack,u-r*vec2(-.4,1.)).rgb)*.25;
vec2 e=smoothstep(vec2(0.),vec2(.12),min(u,1.-u));return vec4(c,e.x*e.y*(1.-smoothstep(9.,18.,hi)));}t0=t;t*=1.195;}return vec4(0.);}`;
export class Post {
  constructor(r, scene, cam, noise) {
    if (!r.getContext().getExtension('EXT_color_buffer_float')) Object.assign(small, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat }); // old phones cannot draw into brighter-than-white pictures: less glow, but a picture
    Object.assign(this, { r, scene, cam, scale: 1, gpu: 0, budget: 6.4, q: 2 }); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.pre = mat({ s: { value: null }, k: { value: 1 }, px: { value: new V2() } }, `varying vec2 u;uniform sampler2D s;uniform float k;uniform vec2 px;vec3 f(vec2 o){vec3 c=min(texture2D(s,min(u*k,vec2(k)-px)+o*px).rgb,vec3(24.));float l=max(c.r,max(c.g,c.b));return c*max(0.,l-1.)/max(l,.001);}void main(){gl_FragColor=vec4((f(vec2(-1.,-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.,1.)))*.25,1.);}`);
    this.keep = mat({ s: { value: null }, z: { value: null }, k: { value: 1 }, px: { value: new V2() } }, 'varying vec2 u;uniform sampler2D s,z;uniform float k;uniform vec2 px;void main(){vec2 p=min(u*k,vec2(k)-px);gl_FragColor=vec4(min(texture2D(s,p).rgb,vec3(6.)),(1.-textureLod(z,p,0.).r*.99994167)/.07);}'); this.vp = new THREE.Matrix4();
    this.down = mat({ s: { value: null }, px: { value: new V2() } }, 'varying vec2 u;uniform sampler2D s;uniform vec2 px;void main(){vec4 c=texture2D(s,u)*4.;c+=texture2D(s,u+px*vec2(-1.,-1.));c+=texture2D(s,u+px*vec2(1.,-1.));c+=texture2D(s,u+px*vec2(-1.,1.));c+=texture2D(s,u+px);gl_FragColor=c*.125;}');
    this.up = mat({ s: { value: null }, px: { value: new V2() } }, 'varying vec2 u;uniform sampler2D s;uniform vec2 px;void main(){vec4 c=texture2D(s,u+px*vec2(-1.,0.))+texture2D(s,u+px*vec2(1.,0.))+texture2D(s,u+px*vec2(0.,-1.))+texture2D(s,u+px*vec2(0.,1.));c=c*2.+texture2D(s,u+px*vec2(-.7,-.7))+texture2D(s,u+px*vec2(.7,-.7))+texture2D(s,u+px*vec2(-.7,.7))+texture2D(s,u+px*.7);gl_FragColor=c*(.8/12.);}', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.fin = mat({ s: { value: null }, b: { value: null }, z: { value: null }, ang: { value: .001 }, ink: { value: 1 }, br: { value: 1 }, ao: { value: 0 }, pa: { value: .001 }, k: { value: 1 }, px: { value: new V2() }, gl: { value: 1 }, sp: { value: 0 }, hurt: { value: 0 }, hz: { value: new THREE.Vector4() }, t: { value: 0 }, vig: { value: .2 }, tint: { value: new THREE.Vector3(1, 1, 1) }, asp: { value: 1.7 }, sun: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() } }, `varying vec2 u;uniform sampler2D s,b;uniform highp sampler2D z;uniform vec2 px;uniform float br,ao,pa,ang,ink,k,gl,sp,hurt,t,vig,asp;uniform vec3 tint,sun,sc;uniform vec4 hz;${noise}
      vec3 g(vec2 p){return texture2D(s,clamp(p*k,px,vec2(k)-px)).rgb;}
      float iz(vec2 p){return (1.-textureLod(z,clamp(p*k,px,vec2(k)-px),0.).r*.99994167)/.07;} // one over the distance: it changes evenly across any flat surface, so whatever does not is an edge
      float line(){float an=floor(max(1.,ang)+.5);vec2 o=px*2./k*an;float c=iz(u),e=iz(u+vec2(o.x,0.)),f=iz(u-vec2(o.x,0.)),g=iz(u+vec2(0.,o.y)),h=iz(u-vec2(0.,o.y)),d=1./max(c,.0004),w=d/(pa*an),mx=min(abs(e-c),abs(f-c))*w,my=min(abs(g-c),abs(h-c))*w,l=w*max(abs(e+f-2.*c)/(1.+mx*mx),abs(g+h-2.*c)/(1.+my*my)),n=1./max(max(max(c,e),max(f,max(g,h))),.0004);/* divided by the slope it is the angle of the crease, so round things seen edge-on do not get a second line. No lines around the specks of someone dissolving in your face; your own arms are nearer still */return (1.-smoothstep(.2,.26,n)*(1.-smoothstep(.62,.88,n)))*smoothstep(.45,1.3,l)*(1.-.62*smoothstep(5.,24.,d))*(1.-smoothstep(24.,110.,d))*.9;}
      float shade(){float c=iz(u),d=1./max(c,.0004);if(d>45.||d<.8)return 0.;vec2 tx=px*2./k;/* whole pixels only: anything else dirties flat ceilings */float o=0.,a=h2(gl_FragCoord.xy)*.12;for(int i=0;i<12;i++){float R=.7-.048*float(i),x=a+float(i)*2.4;vec2 q=vec2(cos(x)/asp,sin(x))*min(.12,R*c*ao);q=floor(q/tx+.5)*tx;float A=iz(u+q),Bz=iz(u-q),e=(A+Bz-2.*c)*d*d/R,sl=(A-Bz)*d*d/R;o+=clamp(e-.04,0.,1.)*(1.-smoothstep(1.6,3.2,e))/(1.+.06*sl*sl);/* surfaces seen edge-on would pick up smears from far away */}return min(1.,o*.19)*smoothstep(.8,1.4,d)*(1.-smoothstep(25.,45.,d));} // creases and contact points: where both neighbours are nearer than a flat surface would be
      void main(){vec2 d=u-.5;float r=length(d*vec2(asp,1.));vec3 c;float m=sp*.045*smoothstep(.22,1.,r);
      if(m>.0005){c=vec3(0.);for(int i=0;i<6;i++)c+=g(u-d*m*(float(i)/5.));c/=6.;}else{c=g(u);if(k<.97){vec2 q=px/k*2.;vec3 e=(g(u+vec2(q.x,0.))+g(u-vec2(q.x,0.))+g(u+vec2(0.,q.y))+g(u-vec2(0.,q.y)))*.25;c=max(vec3(0.),c+clamp((c-e)*.35,-c*.3,c*.3+.02));}}
      if(hurt>.01){vec2 a=d*hurt*.012*smoothstep(.3,1.,r);c.r=g(u+a).r;c.b=g(u-a).b;}
      if(ao>0.)c*=mix(vec3(1.),vec3(.34,.28,.4),shade());
      if(hz.a>0.){float d=1./max(iz(u),.0004);c=mix(c,hz.rgb,hz.a*smoothstep(5.,46.,d)*(1.-.7*smoothstep(26.,60.,d)));}
      if(gl>0.)c+=texture2D(b,u).rgb*gl;
      if(sun.z>.01){vec2 st=(sun.xy-u)/12.;vec2 q=u+st*h2(u*913.+fract(t));float a=0.,w=1.;for(int i=0;i<12;i++){a+=min(1.,dot(texture2D(b,clamp(q,0.,1.)).rgb,vec3(.5)))*w;w*=.9;q+=st;}c+=sc*a/12.*sun.z*(1.-smoothstep(.1,1.1,length((u-sun.xy)*vec2(asp,1.))));}
      c=linearToOutputTexel(vec4(toneMapping(c),1.)).rgb;
      if(sp>.35){float a=atan(d.y,d.x*asp)*11.,i=floor(a),n=h2(vec2(i,floor(t*12.)*7.3)),w=abs(fract(a)-.5)*2.;float q=smoothstep(0.,.03,(r-(.5+.42*n))*.9-w*.55)*step(.45,n*1.6);c=mix(c,vec3(1.,.97,.88),q*min(.75,(sp-.35)*1.3));} // drawn wedges, like a comic: they grow with speed and redraw 12 times a second
      float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.16);c=mix(c,c*c*(3.-2.*c),.18);if(ink>0.)c=mix(c,c*c*.3+vec3(.05,.025,.07),line()*ink);/* the ink takes the colour of what it outlines */c=pow(max(c,vec3(0.)),vec3(br));c*=tint;c*=1.-vig*smoothstep(.45,1.15,r);c=mix(c,vec3(.75,.05,.04),hurt*.55*smoothstep(.25,.95,r));gl_FragColor=vec4(c+(h2(u+fract(t))-.5)*.012,1.);}`, { toneMapped: true });
    // smooths stair-stepped edges in the finished picture (the ink lines are drawn after the 3D was smoothed): walks along each edge to both its ends and blends by how far along it is (after FXAA by T. Lottes)
    this.aa = mat({ s: { value: null }, px: { value: new V2() } }, `varying vec2 u;uniform sampler2D s;uniform vec2 px;float L(vec2 p){return dot(textureLod(s,p,0.).rgb,vec3(.299,.587,.114));}
      void main(){vec3 c=textureLod(s,u,0.).rgb;float M=dot(c,vec3(.299,.587,.114)),N=L(u+vec2(0.,px.y)),S=L(u-vec2(0.,px.y)),E=L(u+vec2(px.x,0.)),W=L(u-vec2(px.x,0.)),hi=max(M,max(max(N,S),max(E,W))),R=hi-min(M,min(min(N,S),min(E,W)));
      if(R<max(.05,hi*.12)){gl_FragColor=vec4(c,1.);return;}
      float ne=L(u+px),sw=L(u-px),nw=L(u+px*vec2(-1.,1.)),se=L(u+px*vec2(1.,-1.));bool h=abs(nw+sw-2.*W)+2.*abs(N+S-2.*M)+abs(ne+se-2.*E)>=abs(nw+ne-2.*N)+2.*abs(W+E-2.*M)+abs(sw+se-2.*S);
      float a=h?S:W,b=h?N:E,ga=abs(a-M),gb=abs(b-M),st=h?px.y:px.x,mid=.5*(b+M),g=.25*max(ga,gb);if(ga>=gb){st=-st;mid=.5*(a+M);}
      vec2 p=u+(h?vec2(0.,st*.5):vec2(st*.5,0.)),o=h?vec2(px.x,0.):vec2(0.,px.y),q=p-o,r=p+o;float eq=L(q)-mid,er=L(r)-mid;bool dq=abs(eq)>=g,dr=abs(er)>=g;
      for(int i=1;i<13;i++){if(dq&&dr)break;float k=i<5?1.:i<9?2.:4.;if(!dq){q-=o*k;eq=L(q)-mid;dq=abs(eq)>=g;}if(!dr){r+=o*k;er=L(r)-mid;dr=abs(er)>=g;}}
      float x=h?u.x-q.x:u.y-q.y,y=h?r.x-u.x:r.y-u.y,f=((x<y?eq:er)<0.)!=(M<mid)?.5-min(x,y)/(x+y):0.,t=clamp(abs((2.*(N+S+E+W)+ne+nw+se+sw)/12.-M)/R,0.,1.);t=t*t*(3.-2.*t);f=max(f,t*t*.5);
      gl_FragColor=vec4(textureLod(s,u+(h?vec2(0.,f*st):vec2(f*st,0.)),0.).rgb,1.);}`);
    this.uniforms = this.fin.uniforms; const gl = this.g = r.getContext(); this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.wait = []; this.hist = []; this.hold = 0; this.pace = this.capT = this.stk = 0; this.cap = 1; this.again = 4;
    r.domElement.addEventListener('webglcontextrestored', () => { this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.wait = []; this.hist = []; }); // after a driver reset the old timers are gone
  }
  size(w, h, samples, bloom) { // w and h in real pixels
    this.free(); this.w = w; this.h = h; this.rt = new THREE.WebGLRenderTarget(w, h, { ...small, depthBuffer: true, samples }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); RU.uRefl.value = 0; this.back = this.refl ? new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, depthBuffer: false }) : null; this.mips = []; if (bloom) for (let i = 0, a = w, b = h; i < MIPS; i++) this.mips.push(new THREE.WebGLRenderTarget(a = Math.max(2, a >> (i ? 1 : 2)), b = Math.max(2, b >> (i ? 1 : 2)), small)); this.uniforms.asp.value = w / h; if (samples) { this.shot = new THREE.FramebufferTexture(w, h); this.shot.minFilter = this.shot.magFilter = THREE.LinearFilter; this.aa.uniforms.s.value = this.shot; this.aa.uniforms.px.value.set(1 / w, 1 / h); } this.area();
  }
  area() { const w = Math.max(2, Math.round(this.w * this.scale)), h = Math.max(2, Math.round(this.h * this.scale)); this.rt.viewport.set(0, 0, w, h); this.rt.scissor.set(0, 0, w, h); this.rt.scissorTest = true; this.kx = w / this.w; }
  free() { this.back?.dispose(); this.back = null; RU.uBack.value = null; this.shot?.dispose(); this.shot = null; this.rt?.depthTexture.dispose(); this.rt?.dispose(); this.mips?.forEach(m => m.dispose()); }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.oc); }
  render() {
    const { r, g, tq, mips, rt } = this, q = tq && this.wait.length < 6 && g.createQuery(); if (q) g.beginQuery(tq.TIME_ELAPSED_EXT, q);
    r.setRenderTarget(rt); r.autoClear = true; r.render(this.scene, this.cam); r.autoClear = false; const k = this.kx, px = [.5 / this.w, .5 / this.h];
    if (mips.length) {
      this.pre.uniforms.s.value = rt.texture; this.pre.uniforms.k.value = k; this.pre.uniforms.px.value.set(px[0] * 2, px[1] * 2); this.pass(this.pre, mips[0]);
      for (let i = 1; i < mips.length; i++) { const a = mips[i - 1]; this.down.uniforms.s.value = a.texture; this.down.uniforms.px.value.set(1 / a.width, 1 / a.height); this.pass(this.down, mips[i]); }
      for (let i = mips.length - 1; i > 0; i--) { const a = mips[i]; this.up.uniforms.s.value = a.texture; this.up.uniforms.px.value.set(1.4 / a.width, 1.4 / a.height); this.pass(this.up, mips[i - 1]); }
    }
    if (this.back && this.scale < .6) { this.back.dispose(); this.back = null; RU.uBack.value = null; RU.uRefl.value = 0; } /* a card that is struggling gives up the reflections before more sharpness, until the next change of size or quality */
    if (this.back) { const v = this.keep.uniforms; v.s.value = rt.texture; v.z.value = rt.depthTexture; v.k.value = k; v.px.value.set(px[0], px[1]); RU.uBack.value = null; this.pass(this.keep, this.back); RU.uBack.value = this.back.texture; RU.uPV.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse); RU.uRefl.value = 1; }
    const u = this.uniforms; u.z.value = rt.depthTexture; u.ang.value = this.h * k / 1000; u.pa.value = 2 * Math.tan(this.cam.fov * Math.PI / 360) / (this.h * k); u.s.value = rt.texture; u.b.value = mips[0]?.texture || null; u.gl.value = mips.length ? .3 : 0; u.ao.value = this.soft ? .5 / Math.tan(this.cam.fov * Math.PI / 360) : 0; if (!mips.length) u.sun.value.z = 0; u.k.value = k; u.px.value.set(px[0], px[1]); this.pass(this.fin, null); if (this.shot) { r.copyFramebufferToTexture(this.shot); this.pass(this.aa, null); } r.autoClear = true;
    if (q) { g.endQuery(tq.TIME_ELAPSED_EXT); this.wait.push(q); }
  }
  // Follows the graphics card: sharper when there is time to spare, softer before a frame would be late. Returns true when even the softest picture is too slow.
  adapt(dt, hz) {
    const { g, tq } = this; let ms = 0;
    if (tq) { const bad = g.getParameter(tq.GPU_DISJOINT_EXT); while (this.wait.length && g.getQueryParameter(this.wait[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.wait.shift(); if (!bad) ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; g.deleteQuery(q); } } else { ms = dt * 1000 > Math.max(1150 / hz, this.pace * 1.15) ? dt * 1000 : 500 / hz; this.capT -= dt; } // no timer (Firefox, Safari): a late frame counts as too slow
    if (ms > 0) { this.hist.push(Math.min(ms, 400)); if (this.hist.length > 9) this.hist.shift(); } if ((this.hold -= dt) > 0 || this.hist.length < 7) return false;
    const m = this.gpu = [...this.hist].sort((a, b) => a - b)[this.hist.length * .7 | 0], full = 780 / hz, goal = this.scale > .62 ? full : Math.max(full, 12.5); // 60 a second comes before sharpness, 120 only while it still looks good
    let s = this.scale; if (m > goal) s *= Math.max(.7, Math.sqrt(goal / m) * .97); else if (m < goal * .72) s *= Math.min(1.08, Math.sqrt(goal * .85 / m)); else return false; if (s > .62 && this.scale <= .62 && m > full * .8) s = .62;
    if (!tq) { if (s < this.scale) { this.cap = this.scale * .93; this.capT = this.again = Math.min(60, this.again * 2); } else if (this.capT > 0) s = Math.max(this.scale, Math.min(s, this.cap)); } // sharper only up to what was last too slow, or it would see-saw for ever
    s = Math.min(this.top || 1, Math.max(.36, s)); const stuck = s === this.scale && m > goal; if (!tq && stuck && m < 45 && ++this.stk > 40) { this.stk = 0; this.pace = m; s = .8; } /* the softest picture is no faster: something else sets the pace (battery saver), so look good at that pace */ if (Math.abs(s - this.scale) > .005) { this.scale = s; this.area(); this.hist.length = 0; } this.hold = .15; return stuck;
  }
}
