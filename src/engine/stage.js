import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'; import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'; import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'; import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'; import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { U } from './shaders.js';
const Q = { low: { pr: 1, shadow: 0, bloom: false, aa: 0, fx: 0.55 }, medium: { pr: 1.5, shadow: 1024, bloom: true, aa: 0, fx: 0.85 }, high: { pr: 2, shadow: 2048, bloom: true, aa: 4, fx: 1 } };
const GRADE = { uniforms: { tDiffuse: { value: null }, vig: { value: 0.85 }, chill: { value: 0 }, hurt: { value: 0 }, flash: { value: 0 }, uTime: U.uTime }, vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 v; uniform sampler2D tDiffuse; uniform float vig,chill,hurt,flash; void main(){ vec2 d=v-.5; float r=dot(d,d); vec3 c=texture2D(tDiffuse,v).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.24); c=c*(1.+.16*(c-.4)); c=mix(c,c*vec3(.82,.95,1.18)+vec3(.0,.012,.03),chill); c*=1.-r*vig; c+=vec3(.65,.85,1.)*chill*smoothstep(.22,.5,r)*.28; c=mix(c,vec3(.7,.05,.02),hurt*smoothstep(.12,.5,r)*.6); c+=flash; gl_FragColor=vec4(c,1.);}' };

/** Owns the renderer, post-processing, the active scene, camera shake, slow motion and automatic quality. */
export class Stage {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.02; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.view = null; this.shakeV = 0; this.slow = 1; this.slowT = 0; this.last = 0; this.frames = []; this.auto = true; this.level = 'medium'; this.fps = 60; this.paused = false; this.allowShake = true; this.off = new THREE.Vector3();
    addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { this.last = 0; }); this.loop = this.loop.bind(this);
  }
  quality(q) { this.auto = q === 'auto'; this.apply(this.auto ? ((navigator.deviceMemory || 4) <= 3 ? 'low' : 'medium') : q); }
  apply(l) { this.level = l; const q = this.q = Q[l]; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr)); const s = !!q.shadow; if (this.r.shadowMap.enabled !== s) { this.r.shadowMap.enabled = s; this.view?.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => (m.needsUpdate = true)); }); } this.build(); this.view?.onQuality?.(q); this.resize(); }
  setView(v) { this.view?.leave?.(); this.view = v; v.onQuality?.(this.q); this.build(); this.resize(); v.enter?.(); }
  build() {
    this.comp?.passes.forEach(p => p.dispose?.()); this.comp?.dispose(); this.comp = this.grade = null; if (!this.view || !this.q.bloom) return; const s = this.r.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: this.q.aa });
    this.comp = new EffectComposer(this.r, rt); this.comp.addPass(new RenderPass(this.view.scene, this.view.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), this.view.bloom ?? 0.5, 0.5, 0.98); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); this.grade = new ShaderPass(GRADE); this.comp.addPass(this.grade);
  }
  resize() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.r.setSize(w, h, false); this.comp?.setPixelRatio(this.r.getPixelRatio()); this.comp?.setSize(w, h); if (this.view) { this.view.camera.aspect = w / h; this.view.camera.updateProjectionMatrix(); this.view.resize?.(w, h); } }
  /** size a particle in world units regardless of screen size */
  get px() { return this.r.getPixelRatio() * this.h / 900 * 1.35; }
  shake(v) { if (this.allowShake) this.shakeV = Math.min(1.1, Math.max(this.shakeV, v)); }
  slowmo(scale, t) { this.slow = scale; this.slowT = t; }
  set(k, v) { if (this.grade) this.grade.uniforms[k].value = v; } get(k) { return this.grade?.uniforms[k].value || 0; }
  start() { requestAnimationFrame(this.loop); }
  loop(t) { requestAnimationFrame(this.loop); if (this.manual) return; const raw = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0.016; this.last = t; this.frame(raw); this.tune(raw); }
  frame(raw) {
    if (!this.view || this.paused) return; if (this.slowT > 0 && (this.slowT -= raw) <= 0) this.slow = 1; const dt = raw * this.slow; U.uTime.value += dt; this.view.update(dt, raw);
    const c = this.view.camera; this.shakeV = Math.max(0, this.shakeV - raw * 2.1); const k = this.shakeV ** 2 * 0.8, T = U.uTime.value * 46; this.off.set(Math.sin(T) * k, Math.sin(T * 1.3 + 2) * k, Math.sin(T * 0.8 + 4) * k * 0.5); c.position.add(this.off);
    if (this.grade) { this.set('hurt', Math.max(0, this.get('hurt') - raw * 1.5)); this.set('flash', Math.max(0, this.get('flash') - raw * 2.2)); }
    if (this.comp) this.comp.render(raw); else this.r.render(this.view.scene, c); c.position.sub(this.off);
  }
  tune(raw) { if (!this.auto || document.hidden) return; this.frames.push(raw); if (this.frames.length < 150) return; const f = [...this.frames].sort((a, b) => a - b)[75]; this.frames = []; this.fps = Math.round(1 / f); if (f > 1 / 40 && this.level !== 'low') { this.slowCount = (this.slowCount || 0) + 1; if (this.slowCount >= 2) { this.slowCount = 0; this.dropped = true; this.apply(this.level === 'high' ? 'medium' : 'low'); } } else { this.slowCount = 0; if (f < 1 / 57 && this.level === 'medium' && !this.dropped && (devicePixelRatio || 1) >= 2 && (this.good = (this.good || 0) + 1) > 3) this.apply('high'); } }
}
export function lights(scene) { const amb = new THREE.HemisphereLight(0x8fb0e0, 0x4a4050, 1.6), key = new THREE.DirectionalLight(0xffd9b0, 1.9); key.position.set(-7, 14, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0012; key.shadow.normalBias = 0.03; scene.add(amb, key, key.target); return { amb, key }; }
export function shadowBox(key, r) { const c = key.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 60; c.updateProjectionMatrix(); }
