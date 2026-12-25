import * as THREE from 'three';
/** Shared by every world material: heat.xyz = centre x, centre z, radius of thawed land. */
export const U = { uTime: { value: 0 }, uHeat: { value: new THREE.Vector3(0, 0, 3) }, uSnow: { value: 1 }, uStorm: { value: 0 }, uSnowCol: { value: new THREE.Color(0xc4dcf0) }, uRim: { value: new THREE.Color(0xff9a4a) }, uRimPow: { value: 0.5 } };
export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1)*.28+vn(p*4.3)*.17;}`;
/** Lambert plus snow that settles on upward faces outside the Emberheart's warmth, with a glowing thaw line. */
export function snowify(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 ww=vec4(transformed,1.); vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
      ww=instanceMatrix*ww; wn=mat3(instanceMatrix)*wn;
      #endif
      vW=(modelMatrix*ww).xyz; vWN=normalize(mat3(modelMatrix)*wn);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform vec3 uHeat,uSnowCol; uniform float uSnow,uStorm,uTime;\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c=diffuseColor.rgb; float gr=step(c.r*.97,c.g)*step(c.b*1.9,c.g)*step(c.g*.4,c.r); diffuseColor.rgb=mix(c,vec3(c.r*.4,c.g*.86,c.b*1.5+.035),gr); }
      float nz=fbm(vW.xz*1.1); float dH=length(vW.xz-uHeat.xy)+(nz-.5)*1.5; float cold=smoothstep(uHeat.z-.45,uHeat.z+.55,dH);
      float up=smoothstep(.25,.7,vWN.y+(nz-.5)*.5); float cover=up*uSnow*max(cold,uStorm*.85*smoothstep(.3,.62,nz+uStorm*.12));
      diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),vec3(.78,.84,.92),cold*uSnow),uSnowCol*(.86+.18*nz),cover);
      float edge=smoothstep(.0,.5,cold)*(1.-smoothstep(.5,1.,cold))*uSnow*step(.5,vWN.y);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.42,.1)*edge*(.42+.2*sin(uTime*1.6+vW.x*2.+vW.z));');
  }; m.customProgramCacheKey = () => 'snow'; return m;
}
/** Lambert plus a warm rim so soldiers read clearly against snow and night. */
export function rimify(m) {
  m.onBeforeCompile = s => { s.uniforms.uRim = U.uRim; s.uniforms.uRimPow = U.uRimPow;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uRimPow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rm=pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),2.6); totalEmissiveRadiance+=uRim*rm*uRimPow+diffuseColor.rgb*.06;'); };
  m.customProgramCacheKey = () => 'rim'; return m;
}

export const SKIES = {
  dusk: { top: 0x0b1a33, mid: 0x3b3c63, low: 0xe08a55, aur: 0x59d6b0, a: 0.25, fog: 0x5a5c80, sun: 0xffd0a2, amb: 0x90aede, key: 1.9 },
  aurora: { top: 0x06142b, mid: 0x12405c, low: 0x5fb7c6, aur: 0x5bffc0, a: 0.9, fog: 0x2d6478, sun: 0xbfe8ff, amb: 0x5f9fc0, key: 1.7 },
  storm: { top: 0x1b222f, mid: 0x48525f, low: 0x98a4ac, aur: 0x8fa8c0, a: 0.1, fog: 0x7b8791, sun: 0xffe2c4, amb: 0x97a7ba, key: 1.8 },
  blood: { top: 0x190a1c, mid: 0x5c1c2c, low: 0xe2603c, aur: 0xff5a4a, a: 0.6, fog: 0x6b3a42, sun: 0xffc49a, amb: 0xa58c9c, key: 1.9 },
  void: { top: 0x04050f, mid: 0x151a40, low: 0x5158a8, aur: 0x9a7bff, a: 1, fog: 0x232a5c, sun: 0xc3ccff, amb: 0x7078c4, key: 1.8 },
  day: { top: 0x2b5d93, mid: 0x7fb2d2, low: 0xf6dcae, aur: 0xffffff, a: 0, fog: 0xa6c5d6, sun: 0xfff0d0, amb: 0x9fc0dc, key: 2.3 },
};
export class Sky {
  constructor() {
    const c = () => ({ value: new THREE.Color() });
    this.u = { uTime: U.uTime, top: c(), mid: c(), low: c(), aur: c(), a: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 vP; void main(){vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vP; uniform vec3 top,mid,low,aur; uniform float a,uTime; ${NOISE}
      void main(){ vec3 d=normalize(vP); float h=d.y; vec3 c=mix(low,mid,smoothstep(-.06,.16,h)); c=mix(c,top,smoothstep(.12,.6,h));
      vec2 sp=d.xz/(abs(h)+.25)*26.; float st=step(.985,h21(floor(sp)))*smoothstep(.5,.0,length(fract(sp)-.5)); c+=st*(.4+.6*sin(uTime*2.+h21(floor(sp))*40.))*smoothstep(.1,.5,h);
      float ax=d.x*3.+fbm(vec2(d.x*2.+uTime*.03,uTime*.02))*2.; float band=smoothstep(.0,.25,h)*smoothstep(.75,.25,h); float cur=pow(vn(vec2(ax*2.4,uTime*.08)),2.)*pow(1.-abs(fract(ax*.5+h*.7)-.5)*2.,2.); c+=aur*cur*band*a*1.3;
      vec3 sd=normalize(vec3(-.35,.34,-.87)); float r=acos(clamp(dot(d,sd),-1.,1.)); float cor=.02/(abs(r-.085)+.012); float ray=.7+.3*vn(vec2(atan(d.x-sd.x,d.y-sd.y)*5.,uTime*.2)); c+=vec3(1.,.55,.25)*cor*ray*.5*smoothstep(.55,.08,r); c=mix(vec3(.01,.01,.03),c,smoothstep(.078,.086,r));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  set(name) { const s = SKIES[name]; for (const k of ['top', 'mid', 'low', 'aur']) this.u[k].value.set(s[k]); this.u.a.value = s.a; return s; }
}
/** Snowfall that lives entirely on the GPU: one draw call, no per-frame uploads. */
export class Snowfall {
  constructor(n = 700, box = 34) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * box; p[i * 3 + 1] = Math.random() * box; p[i * 3 + 2] = Math.random() * box; s[i] = Math.random(); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
    this.u = { uTime: U.uTime, box: { value: box }, c: { value: new THREE.Vector3() }, wind: { value: 0.6 }, amt: { value: 0.6 }, px: { value: 1 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute float s; uniform float uTime,box,wind,amt,px; uniform vec3 c; varying float vA;
      void main(){ vec3 p=position; p.y-=uTime*(1.4+s*1.8+wind); p.x+=uTime*wind*(1.5+s)+sin(uTime*.8+s*30.)*.4; p.z+=cos(uTime*.6+s*20.)*.4; p=mod(p-c+box*.5,box)+c-box*.5; vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=px*(60.+130.*s)/-mv.z*(s<amt?1.:0.); vA=.75*smoothstep(1.5,6.,-mv.z); }`,
      fragmentShader: 'varying float vA; void main(){float d=length(gl_PointCoord-.5); if(d>.5)discard; gl_FragColor=vec4(.92,.97,1.,vA*smoothstep(.5,.15,d));}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
}
