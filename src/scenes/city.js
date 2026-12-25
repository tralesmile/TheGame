import * as THREE from 'three';
import { Actor, prop, scatter, worldMat, freeScene } from '../engine/assets.js'; import { FX } from '../engine/fx.js'; import { Sky, Snowfall, U } from '../engine/shaders.js'; import { lights, shadowBox } from '../engine/stage.js';
import * as N from '../core/nation.js'; import { BUILDINGS, BANNERS } from '../data/nation.js'; import { rng } from '../core/rng.js';
const SQ = Math.sqrt(3), pos = (q, r) => [2 * (q + r / 2), SQ * r], parse = k => k.split(',').map(Number);
export const toHex = (x, z) => { const r = z / SQ, q = x / 2 - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r), c = Math.round(s); const da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return N.key(a, b); };
const FOLK = [{ model: 'rogue', show: [] }, { model: 'barbarian', show: [] }, { model: 'mage', show: ['Spellbook'] }, { model: 'rogue_hooded', show: [] }, { model: 'knight', show: ['1H_Sword'] }, { model: 'barbarian', show: ['Mug'], tint: 0xcfe0ff }];

export class City {
  constructor(stage, s) {
    this.stage = stage; this.s = s; this.bloom = 0.42; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400); this.sky = new Sky(); this.scene.add(this.sky.mesh); this.L = lights(this.scene); shadowBox(this.L.key, 13);
    this.snow = new Snowfall(1700, 21); this.scene.add(this.snow.mesh); this.fx = new FX(this.scene, { debris: 50 }); this.hearth = new THREE.PointLight(0xff8a3a, 60, 26, 1.6); this.hearth.position.set(0, 4.5, 0); this.scene.add(this.hearth);
    this.t = new THREE.Vector3(0, 0, 1); this.goal = { x: 0, z: 1, d: 30 }; this.d = 44; this.yaw = 0; this.pitch = 0.86; this.v = { x: 0, z: 0 }; this.views = {}; this.folk = []; this.floatT = 3; this.time = 0;
    this.land(); this.decor(); this.sel = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.13, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, depthWrite: false })); this.sel.visible = false; this.sel.position.y = 0.06; this.scene.add(this.sel);
    this.hints = new THREE.InstancedMesh(new THREE.CircleGeometry(0.98, 6, Math.PI / 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.4, depthWrite: false }), 140); this.hints.count = 0; this.hints.frustumCulled = false; this.hints.position.y = 0.05; this.scene.add(this.hints); this.radius = N.heatRadius(s) * 1.86 + 0.75; this.sync(true); this.people();
  }
  land() {
    const g = [], w = [], r = rng(4), far = { mountain_A: [], mountain_B: [], mountain_C: [], trees_A_large: [], trees_B_large: [], hills_C_trees: [] };
    for (let q = -13; q <= 13; q++) for (let z = -13; z <= 13; z++) { const d = N.hexDist(q, z); if (d > 13) continue; const [x, y] = pos(q, z); if (d <= N.MAP_R) { (N.TERRAIN[N.key(q, z)] === 'water' ? w : g).push([x, 0, y]); continue; } const h = d === 7 ? 0 : r() * 0.35 * (d - 7); g.push([x, h, y]); const v = r(); if (v < 0.17 + (d - 7) * 0.05) far[['mountain_A', 'mountain_B', 'mountain_C'][r.int(0, 2)]].push([x, h, y, r.int(0, 5) * Math.PI / 3, 1.1 + (d - 6) * 0.17 * r()]); else if (v < 0.62) far[['trees_A_large', 'trees_B_large', 'hills_C_trees'][r.int(0, 2)]].push([x, h, y, r.int(0, 5) * Math.PI / 3, 1]); }
    this.scene.add(scatter('hex_grass', g, { shadow: false }), scatter('hex_water', w, { shadow: false })); for (const k in far) this.scene.add(scatter(k, far[k], { shadow: false }));
  }
  decor() {
    if (this.dec) { freeScene(this.dec); this.dec.removeFromParent(); } this.dec = new THREE.Group(); const o = {}, r = rng(77);
    for (const [k, t] of Object.entries(N.TERRAIN)) { const a = r.int(0, 5) * Math.PI / 3, p = r(), [q, z] = parse(k), [x, y] = pos(q, z); if (this.s.cleared[k] || this.s.tiles[k]) { if (t !== 'grass' && t !== 'rock' || this.s.tiles[k]) continue; } let n = t === 'forest' ? ['trees_A_large', 'trees_B_large', 'trees_A_medium'][p * 3 | 0] : t === 'mountain' ? ['mountain_A_grass', 'mountain_B_grass_trees', 'mountain_C_grass'][p * 3 | 0] : t === 'rock' ? ['rock_single_A', 'rock_single_C', 'rock_single_E'][p * 3 | 0] : p < 0.22 ? ['tree_single_A', 'tree_single_B', 'rock_single_B'][p * 13 | 0] : null; if (n) (o[n] ||= []).push(t === 'rock' ? [x + 0.45, 0, y - 0.4, a, 2.2] : t === 'grass' ? [x + 0.5, 0, y + 0.45, a, 1.1] : [x, 0, y, a, t === 'mountain' ? 1.05 : 1]); }
    for (const n in o) this.dec.add(scatter(n, o[n])); this.scene.add(this.dec);
  }
  model(id, lvl, k) {
    const c = this.s.banner, g = new THREE.Group(), add = (n, x = 0, z = 0, sc = 1, ry = 0, y = 0) => { const p = prop(n); p.position.set(x, y, z); p.scale.setScalar(sc); p.rotation.y = ry; g.add(p); (g.userData.spin ||= []).push(...(p.userData.spin || [])); return p; }, B = n => `building_${n}_${c}`, age = this.s.age;
    if (id === 'ember') { const h = age >= 4 ? 4.35 : age >= 3 ? 3.7 : age === 2 ? 2.75 : 1.7; if (age >= 3) add(B('castle'), 0, 0, age >= 4 ? 1.05 : 0.9); else if (age === 2) add(B('tower_B'), 0, 0, 1.25); else { add(B('tower_base'), 0, 0, 1.15); } if (age < 3) { for (let i = 0; i < 5; i++) add(['barrel', 'crate_A_big', 'sack', 'resource_lumber', 'crate_B_small'][i], Math.cos(i * 1.26) * 0.78, Math.sin(i * 1.26) * 0.78, 1.5, i); } g.userData.flame = [0, h, 0, 0.75 + this.s.tiles['0,0'].lvl * 0.05 + age * 0.12]; }
    else if (id === 'home') { const n = lvl >= 7 ? 3 : lvl >= 3 ? 2 : 1, m = B(lvl >= 5 ? 'home_B' : 'home_A'); if (n === 1) add(m, 0, 0, 1.12, 0.3); else if (n === 2) { add(m, -0.4, -0.25, 0.92, 0.5); add(B('home_A'), 0.42, 0.32, 0.86, -0.4); } else { add(m, -0.42, -0.35, 0.8, 0.6); add(m, 0.45, -0.2, 0.8, -0.5); add(B('home_A'), 0, 0.5, 0.78, 0.1); } }
    else if (id === 'farm') { add('building_grain', 0, 0, 0.98); if (lvl >= 3) add(B('windmill'), 0.38, -0.42, 0.72, 0.5); }
    else if (id === 'lumber') { add(B('lumbermill'), 0, 0, 1); if (lvl >= 4) add('resource_lumber', 0.6, 0.55, 1.6); }
    else if (id === 'mine') { add(B('mine'), 0, 0, 0.98); add('wheelbarrow', 0.55, 0.62, 1.7, 0.8); if (lvl >= 5) add('barrel', -0.6, 0.6, 1.8); }
    else if (id === 'quarry') { add(B('mine'), 0, 0, 0.98, Math.PI / 3); add('resource_stone', 0.4, 0.6, 1.8); if (lvl >= 4) add('resource_stone', -0.5, 0.55, 1.6, 1); }
    else if (id === 'store') { add('tent', -0.4, -0.35, 2); add('crate_A_big', 0.4, -0.3, 2.1); add('crate_B_small', 0.45, 0.15, 2.2, 0.6); add('barrel', 0.1, 0.5, 2.2); add('sack', -0.35, 0.5, 2.2); if (lvl >= 4) add('crate_long_A', -0.05, 0.05, 2); if (lvl >= 8) add(B('market'), 0, 0, 0.7); }
    else if (id === 'well') { add(B('well'), 0, 0, 1.5); g.userData.steam = 1; } else if (id === 'tower') { add(B(lvl >= 8 ? 'tower_catapult' : 'tower_A'), 0, 0, 1.15); }
    else if (id === 'spire') { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.42, 5, 6), new THREE.MeshLambertMaterial({ color: 0xffe2a8, emissive: 0xff9a3a, emissiveIntensity: 0.9 })); m.position.y = 2.7; m.castShadow = true; add(B('tower_base'), 0, 0, 1.2); g.add(m); const o = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffc46a })); o.position.y = 3.6; o.rotation.x = 1.2; g.add(o); g.userData.spin = [[o, 'z']]; g.userData.flame = [0, 5.3, 0, 0.35]; }
    else if (id === 'colossus') { add(B('tower_base'), 0, 0, 1.3); const a = new Actor({ model: 'knight', show: ['2H_Sword'], scale: 1.25 }, { stone: true }); a.play('2H_Melee_Idle'); a.mixer.update(0.4); a.root.position.y = 1.3; g.add(a.root); g.userData.flag = 1; }
    else if (id === 'library') { add(B('church'), 0, 0, 1.12); g.userData.flame = [0, 2.6, 0, 0.45, true]; } else if (id === 'forge') { add(B('blacksmith'), 0, 0.1, 1.2); add(B('tower_base'), -0.4, -0.5, 0.95); g.userData.flame = [-0.4, 1.5, -0.5, 0.9]; }
    else add(B({ barracks: 'barracks', market: 'market', tavern: 'tavern', sanctum: 'church', range: 'archeryrange', smith: 'blacksmith' }[id]), 0, 0, 0.98);
    if (id === 'smith') g.userData.steam = 2; return g;
  }
  /** Rebuild only the tiles whose look changed. */
  sync(first) {
    const s = this.s, seen = {}; for (const [k, t] of Object.entries(s.tiles)) {
      const now = Date.now(), pr = t.up ? Math.min(2, Math.floor((now - t.up.s) / Math.max(1, t.up.e - t.up.s) * 3)) : -1, look = `${t.b}|${t.lvl}|${t.b === 'ember' ? s.age : 0}|${s.banner}|${pr}`; seen[k] = 1; const old = this.views[k]; if (old?.look === look) continue; if (old) this.drop(old);
      const [q, r] = parse(k), [x, z] = pos(q, r), g = t.up && t.lvl === 0 ? new THREE.Group() : this.model(t.b, t.lvl, k); if (t.up && t.lvl === 0) { const p = prop('building_stage_' + 'ABC'[Math.max(0, pr)]); g.add(p); } if (t.up) { const p = prop('building_scaffolding'); p.scale.setScalar(0.95); g.add(p); }
      g.position.set(x, 0, z); this.scene.add(g); const v = this.views[k] = { g, look, x, z, k, t0: this.time, pop: first ? 1 : 0 }; if (g.userData.flame) { const [a, b, c, sc, blue] = g.userData.flame; v.fire = this.fx.fire(x + a, b, z + c, sc, t.b === 'ember' ? 46 : 20); v.fire.blue = blue; if (t.b === 'ember') { this.flame = v.fire; this.hearth.position.y = b + 1; } } if (!first && old && !old.look.startsWith(look.split('|')[0] + '|' + t.lvl + '|') && t.lvl) this.celebrate(x, z, t.b === 'ember');
    }
    for (const k in this.views) if (!seen[k]) { this.drop(this.views[k]); delete this.views[k]; } const sig = Object.keys(s.cleared).length + '/' + Object.keys(s.tiles).sort().join(';'); if (!first && this.decSig !== sig) this.decor(); this.decSig = sig;
  }
  drop(v) { v.g.removeFromParent(); if (v.fire) { v.fire.on = false; this.fx.fires = this.fx.fires.filter(f => f !== v.fire); } }
  celebrate(x, z, big) { this.fx.ring(x, z, big ? 9 : 2.4, 'gold', { life: big ? 1.4 : 0.7, fill: 0.5 }); this.fx.burst(x, 0.6, z, big ? 80 : 26, 'gold', { sp: big ? 7 : 3.5, s: 0.24, life: 1, g: 5, floor: true }); this.fx.burst(x, 0.2, z, 12, 'dust', { sp: 2, s: 0.7, s1: 1.4, smoke: true, a: 0.5, g: 0 }); if (big) { this.fx.beam(x, z, 'fire', { w: 1.6, h: 22, life: 1.3 }); this.stage.shake(0.5); this.stage.set('flash', 0.22); } }
  people() { // folk walk the seams between hexes, so nobody ever walks through a wall
    const want = Math.min(11, 3 + Math.floor(this.s.pop / 14)); while (this.folk.length < want) { const u = { ...FOLK[this.folk.length % FOLK.length], scale: 0.27 }, a = new Actor(u, { shadow: true }); this.scene.add(a.root); const f = { a, c: Math.floor(Math.random() * 6), h: [0, 0], wait: Math.random() * 3, sp: 0.5 + Math.random() * 0.25 }; [f.x, f.z] = this.corner(0, 0, f.c); f.tx = f.x; f.tz = f.z; this.folk.push(f); }
  }
  corner(q, r, c) { const [x, z] = pos(q, r), a = Math.PI / 6 + c * Math.PI / 3; return [x + Math.cos(a) * 1.1547, z + Math.sin(a) * 1.1547]; }
  walk(f, dt) {
    if (f.wait > 0) { f.wait -= dt; f.a.play(f.job || 'Idle'); return; } const dx = f.tx - f.x, dz = f.tz - f.z, d = Math.hypot(dx, dz);
    if (d < 0.04) { if (Math.random() < 0.13) { f.wait = 2 + Math.random() * 4; f.job = ['Interact', 'Idle', 'Cheer', 'Interact'][Math.random() * 4 | 0]; } const L = N.heatRadius(this.s) * 1.8; for (let i = 0; i < 8; i++) { const base = Math.atan2(f.z - f.pz || 0, f.x - f.px || 1), odd = f.odd, a0 = odd ? [90, 210, 330] : [30, 150, 270]; const a = a0[Math.random() * 3 | 0] * Math.PI / 180, nx = f.x + Math.cos(a) * 1.1547, nz = f.z + Math.sin(a) * 1.1547; if (Math.hypot(nx, nz) > L || Math.hypot(nx - (f.px ?? 99), nz - (f.pz ?? 99)) < 0.1 && i < 6) continue; const m = toHex((nx + f.x) / 2 + 0.01, (nz + f.z) / 2 + 0.01); if (N.TERRAIN[m] === 'water' || N.TERRAIN[m] === 'mountain') continue; if (!this.isCorner(nx, nz)) { f.odd = !odd; continue; } f.px = f.x; f.pz = f.z; f.tx = nx; f.tz = nz; f.odd = !odd; break; } return; }
    const st = Math.min(d, f.sp * dt); f.x += dx / d * st; f.z += dz / d * st; f.a.root.rotation.y = Math.atan2(dx, dz); f.a.play('Walking_A', { speed: 1.15 });
  }
  isCorner(x, z) { const [q, r] = parse(toHex(x, z)), [a, b] = pos(q, r); return Math.abs(Math.hypot(x - a, z - b) - 1.1547) < 0.05; }
  // camera + picking
  pan(dx, dy) { const k = this.d * 0.00128 * (900 / this.stage.h); this.goal.x -= dx * k; this.goal.z -= dy * k * 1.25; const m = N.heatRadius(this.s) * 1.8 + 2; const l = Math.hypot(this.goal.x, this.goal.z); if (l > m) { this.goal.x *= m / l; this.goal.z *= m / l; } }
  zoom(f) { this.goal.d = Math.max(13, Math.min(46, this.goal.d * f)); }
  focus(k, d) { const [q, r] = parse(k), [x, z] = pos(q, r); this.goal.x = x; this.goal.z = z + 1.2; if (d) this.goal.d = d; }
  pick(px, py) { const v = new THREE.Vector3(px / this.stage.w * 2 - 1, -(py / this.stage.h) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position), t = -(this.camera.position.y - 0.25) / v.y; const k = toHex(this.camera.position.x + v.x * t, this.camera.position.z + v.z * t); return N.TERRAIN[k] ? k : null; }
  screen(k, y = 1) { const [q, r] = parse(k), [x, z] = pos(q, r); return this.project(x, y, z); }
  project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x + 1) / 2 * this.stage.w, y: (1 - v.y) / 2 * this.stage.h, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; }
  select(k) { this.sel.visible = !!k; if (k) { const [q, r] = parse(k), [x, z] = pos(q, r); this.sel.position.x = x; this.sel.position.z = z; } }
  showSpots(list) { const m = new THREE.Matrix4(); list.forEach((k, i) => { const [q, r] = parse(k), [x, z] = pos(q, r); this.hints.setMatrixAt(i, m.makeTranslation(x, 0, z)); }); this.hints.count = list.length; this.hints.instanceMatrix.needsUpdate = true; }
  enter() { const S = this.sky.set(N.isStorm(this.s) ? 'storm' : this.s.ending ? 'day' : 'dusk'); this.scene.fog = new THREE.Fog(S.fog, 34, 95); U.uSnow.value = 1; U.uRim.value.set(0xff9a4a); U.uRimPow.value = 0.35; this.S = S; }
  dispose() { this.folk.forEach(f => f.a.dispose()); freeScene(this.scene); }
  leave() { U.uStorm.value = 0; this.stage.set('chill', 0); }
  onQuality(q) { this.fx.scale = q.fx; if (q.shadow) this.L.key.shadow.mapSize.set(q.shadow, q.shadow); this.L.key.shadow.map?.dispose(); this.L.key.shadow.map = null; this.resize(); }
  resize() { this.fx.px(this.stage.px); this.snow.u.px.value = this.stage.r.getPixelRatio() * this.stage.h / 900; }
  update(dt) {
    this.time += dt; const s = this.s, T = this.time, e = 1 - Math.exp(-dt * 6), g = this.goal; this.t.x += (g.x - this.t.x) * e; this.t.z += (g.z - this.t.z) * e; this.d += (g.d - this.d) * (this.cine ? 1 - Math.exp(-dt * 0.8) : e);
    if (this.cine) this.yaw += dt * 0.05; else this.yaw += (0 - this.yaw) * e; const p = this.cine ? 0.42 : this.pitch - Math.max(0, 26 - this.d) * 0.011, c = this.camera; c.position.set(this.t.x + Math.sin(this.yaw) * Math.cos(p) * this.d, Math.sin(p) * this.d, this.t.z + Math.cos(this.yaw) * Math.cos(p) * this.d); c.lookAt(this.t.x, this.cine ? 3 : 0, this.t.z); this.sky.mesh.position.copy(c.position); this.snow.u.c.value.copy(c.position).lerp(this.t, 0.5);
    const storm = N.isStorm(s) ? 1 : 0; this.stormV = (this.stormV || 0) + (storm - (this.stormV || 0)) * Math.min(1, dt * 0.8); U.uStorm.value = this.stormV * (s.mode === 'blaze' ? 0.6 : 1); this.snow.u.amt.value = (s.ending ? 0.06 : 0.22) + this.stormV * 0.78; this.snow.u.wind.value = 0.7; this.stage.set('chill', Math.max(this.stormV * 0.8, N.climate(s).cold ? 0.75 : 0));
    if (this.stormV > 0.1) for (let i = 0; i < 2; i++) if (Math.random() < this.stormV * 0.8) this.fx.smoke.add({ x: this.t.x - 11, y: Math.random() * 3.5, z: this.t.z + Math.random() * 22 - 13, vx: 11 + Math.random() * 6, vy: 0.3, life: 1.9, s0: 1.6, s1: 3.2, r: 0.86, gC: 0.93, b: 1, a: 0.2, fade: true });
    const hr = s.ending && !this.newborn ? 60 : (N.heatRadius(s) * 1.86 + 0.75) * (s.coalOut ? 0.62 : s.mode === 'dim' ? 0.9 : 1); this.radius += (hr - this.radius) * Math.min(1, dt * (s.ending ? 0.22 : 0.7)); U.uHeat.value.set(0, 0, this.radius);
    const day = 0.5 + 0.5 * Math.cos(s.clock / N.DAY * Math.PI * 2 + 0.6), k = this.L; k.key.intensity = (this.S.key * (0.5 + day * 0.45)) * (1 - this.stormV * 0.35); k.key.color.set(this.S.sun); k.amb.color.set(this.S.amb); k.amb.intensity = 1.0 + day * 0.55; k.key.position.set(this.t.x - 9, 15, this.t.z + 7); k.key.target.position.set(this.t.x, 0, this.t.z);
    if (this.scene.fog) { this.scene.fog.near = 30 - this.stormV * 28 + this.d * 0.4; this.scene.fog.far = 95 - this.stormV * 58 + this.d * 0.4; } const heat = s.coalOut ? 0.25 : { dim: 0.6, steady: 1, blaze: 1.5 }[s.mode]; this.hearth.intensity = (15 + this.radius * 2.2) * heat * (0.9 + 0.1 * Math.sin(T * 9) + 0.05 * Math.sin(T * 23)); this.hearth.distance = 14 + this.radius * 1.2; if (this.flame) this.flame.rate = 50 * heat;
    for (const v of Object.values(this.views)) { if (v.pop < 1) { v.pop = Math.min(1, v.pop + dt * 2.6); const q = v.pop, b = 1 + Math.sin(q * Math.PI) * 0.22 * (1 - q) * 2; v.g.scale.set(1 / Math.sqrt(b), (0.3 + 0.7 * q) * b, 1 / Math.sqrt(b)); if (q >= 1) v.g.scale.setScalar(1); } for (const [o, ax] of v.g.userData.spin || []) o.rotation[ax] += dt * (0.8 + this.stormV * 2); if (v.g.userData.steam && Math.random() < dt * 5) this.fx.smoke.add({ x: v.x, y: 0.9, z: v.z, vy: 0.8, vx: 0.15, life: 2, s0: 0.3, s1: 1.1, r: 0.9, gC: 0.93, b: 0.96, a: 0.25, fade: true }); }
    if (Math.random() < dt * 1.2) { const up = Object.entries(s.tiles).filter(([, t]) => t.up); if (up.length) { const v = this.views[up[Math.random() * up.length | 0][0]]; if (v) this.fx.burst(v.x + 0.4, 0.3, v.z + 0.4, 5, 'dust', { sp: 1.4, s: 0.4, s1: 0.8, smoke: true, a: 0.5, g: 0 }); } }
    for (const f of this.folk) { this.walk(f, dt); f.a.root.position.set(f.x, 0, f.z); f.a.mixer.update(dt); }
    const o = this.sel.material; o.opacity = 0.7 + 0.3 * Math.sin(T * 5); this.hints.material.opacity = 0.3 + 0.12 * Math.sin(T * 4); this.fx.update(dt);
  }
}
