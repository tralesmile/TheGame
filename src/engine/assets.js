import { bytes } from '../core/pack.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { snowify, rimify } from './shaders.js';

const FILES = ['world', 'knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded', 'skeleton_warrior', 'skeleton_minion', 'skeleton_rogue', 'skeleton_mage', 'bones'];
const src = {}, clips = { adv: {}, ske: {} }, tints = new Map(), bbox = new Map();
export let worldMat, worldTex;

export async function loadAll(progress = () => {}) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); let done = 0;
  loader.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'PLAIN_IMAGES' }; }); // <img> decoding also works where a page policy forbids fetching blobs
  await Promise.all(FILES.map(async f => {
    src[f] = await loader.parseAsync(await bytes(`models/${f}.glb`), ''); progress(++done / FILES.length);
  }));
  for (const a of src.knight.animations) clips.adv[a.name] = a; for (const a of src.skeleton_warrior.animations) clips.ske[a.name] = a;
  src.world.scene.traverse(o => { if (o.isMesh && !worldTex) worldTex = o.material.map; });
  worldTex.anisotropy = 4; worldMat = snowify(new THREE.MeshLambertMaterial({ map: worldTex }));
  src.world.scene.traverse(o => { if (o.isMesh) o.material = worldMat; });
  src.world.scene.updateMatrixWorld(true); for (const k in src) src[k].scene.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; });
}
/** Free everything a finished scene put on the GPU, except models and materials shared by the whole game. */
export function freeScene(scene) { const keep = new Set([worldMat, ...tints.values()]); scene.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.shadow?.map) { o.shadow.map.dispose(); o.shadow.map = null; } if (o.material) for (const m of [].concat(o.material)) if (!keep.has(m)) m.dispose(); }); }

/** One building, tile or prop from the shared world file. Children named "fan"/"wheel" keep turning. */
export function prop(name, { mat, shadow = true } = {}) {
  const n = src.world.scene.getObjectByName(name); if (!n) throw new Error('No model called ' + name);
  const g = new THREE.Group(), c = n.clone(true); g.add(c); c.traverse(o => { if (o.isMesh) { if (mat) o.material = mat; o.castShadow = shadow; o.receiveShadow = true; } if (/fan|wheel/i.test(o.name) && o !== c && !o.children.some(q => /fan|wheel/i.test(q.name))) (g.userData.spin ||= []).push([o, /fan/i.test(o.name) ? 'z' : 'x']); }); return g;
}
/** Merged geometry of a prop, baked to model space, for InstancedMesh use. */
export function geo(name) {
  const n = src.world.scene.getObjectByName(name), out = []; n.updateWorldMatrix(true, true); const inv = n.matrixWorld.clone().invert();
  n.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(), m = new THREE.Matrix4(); g.userData = {}; m.multiplyMatrices(inv, o.matrixWorld); for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } g.applyMatrix4(m); out.push(g); } });
  if (out.length === 1) return out[0]; const pos = [], nor = [], uv = [], idx = []; let b = 0; for (const g of out) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) idx.push(i + b); b += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** Scatter many copies of one prop in a single draw call. items: [x, y, z, rotationY, scale] */
export function scatter(name, items, { shadow = true, mat = worldMat } = {}) {
  const m = new THREE.InstancedMesh(geo(name), mat, Math.max(1, items.length)), d = new THREE.Object3D();
  items.forEach(([x, y, z, r = 0, s = 1], i) => { d.position.set(x, y, z); d.rotation.y = r; d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.count = items.length; m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}

function tinted(model, tint, extra = '') {
  const k = `${model}|${tint || 0}|${extra}`; if (tints.has(k)) return tints.get(k); let base; src[model].scene.traverse(o => { if (o.isMesh && !base) base = o.material; });
  const m = extra === 'stone' ? snowify(new THREE.MeshLambertMaterial({ color: 0x9aa6b2 })) : rimify(new THREE.MeshLambertMaterial({ map: base.map, color: tint || 0xffffff })); tints.set(k, m); return m;
}
const BONE_ALIAS = n => n.replace(/[.:]/g, '');
export class Actor {
  /** @param {{model:string,show?:string[],hold?:object,tint?:number,scale?:number}} u */
  constructor(u, { shadow = true, stone = false } = {}) {
    this.u = u; const S = src[u.model], ske = u.model.startsWith('skeleton'); this.family = ske ? 'ske' : 'adv'; this.root = new THREE.Group(); this.rig = cloneSkinned(S.scene); this.root.add(this.rig); this.root.scale.setScalar(u.scale || 1);
    this.mat = tinted(u.model, u.tint, stone ? 'stone' : ''); const kill = []; const show = (u.show || []).map(n => n.toLowerCase());
    this.rig.traverse(o => { if (o.isMesh) { if (o.isSkinnedMesh) { o.frustumCulled = false; this.body = o; } else if (!show.includes(o.name.toLowerCase())) kill.push(o); o.material = this.mat; o.castShadow = shadow; o.receiveShadow = false; } }); kill.forEach(o => o.removeFromParent());
    for (const [hand, n] of Object.entries(u.hold || {})) { const slot = this.rig.getObjectByName(BONE_ALIAS('handslot.' + hand)), w = src.bones.scene.getObjectByName(n)?.clone(true); if (slot && w) { const bm = tinted('bones', 0); w.traverse(o => { if (o.isMesh) { o.material = bm; o.castShadow = shadow; } }); slot.add(w); } }
    this.mixer = new THREE.AnimationMixer(this.rig); this.acts = {}; this.cur = null; this.play(ske ? 'Idle_Combat' : 'Idle'); this.mixer.setTime(Math.random() * 2);
  }
  clip(n) { const c = clips[this.family]; if (c[n]) return c[n]; const alt = { Idle: 'Idle_Combat', Idle_Combat: 'Idle', Death_A: 'Death_C_Skeletons', Walking_A: 'Walking_D_Skeletons', Interact: 'Throw', Block: 'Taunt', '2H_Melee_Idle': 'Idle_Combat', Taunt: 'Cheer' }[n]; return c[alt] || clips.adv[n] || c.Walking_A; }
  play(n, { once = false, speed = 1, fade = 0.15, restart = false, dur } = {}) {
    const c = this.clip(n); if (!c) return; let a = this.acts[n]; if (!a) a = this.acts[n] = this.mixer.clipAction(c); if (this.cur === a && !once && !restart) { a.timeScale = speed; return a; }
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once; a.timeScale = dur ? c.duration / dur : speed; a.play(); if (this.cur && this.cur !== a) { if (fade > 0) a.crossFadeFrom(this.cur, fade, false); else this.cur.stop(); } this.cur = a; this.curName = n; return a;
  }
  get idle() { return this.family === 'ske' ? 'Idle_Combat' : 'Idle'; }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.rig); this.root.removeFromParent(); this.body?.skeleton?.dispose(); }
}
