// Emberfall battle simulation. No rendering, no DOM, no wall clock: feed it step(dt) and read `events`.
// Side 0 is the player (z > 0), side 1 the enemy (z < 0). The field is 18 x 30 with a frozen river at z = 0.
import { CARDS, HEROES, BOSSES, levelMul } from '../data/cards.js';
import { rng } from '../core/rng.js';

export const FIELD = { w: 9, h: 15, river: 1, bridges: [-5.5, 0, 5.5], shrine: 2.1 };
export const TICK = 0.05;
const MAX_EMBER = 10, BASE_REGEN = 1 / 2.7;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Battle {
  /**
   * @param {object} o
   * @param {'duel'|'boss'|'horde'|'endless'} o.mode
   * @param {{deck:string[],levels:object,hero?:string,heroLevel?:number,tower:number,mods?:object}} o.player
   */
  constructor(o) {
    this.mode = o.mode || 'duel'; this.seed = o.seed || 1; this.r = rng(this.seed);
    this.time = 0; this.limit = o.limit ?? (this.mode === 'duel' ? 150 : this.mode === 'boss' ? 210 : Infinity);
    this.overtime = false; this.events = []; this.ents = []; this.shots = []; this.zones = []; this.delayed = [];
    this.nextId = 1; this.over = null; this.flames = [0, 0]; this.shrine = 0; this.shrineOwner = -1;
    this.gale = o.gale || 0; this.galeT = 14; this.galeOn = 0; this.galeDir = 1;
    this.sides = [o.player, o.enemy].map((s, i) => this.#side(s || {}, i));
    this.stats = { deployed: 0, kills: 0, dmg: 0, emberSpent: 0, heroUses: 0, spells: 0, towersLost: 0 };
    for (const s of [0, 1]) {
      if (s === 1 && this.mode !== 'duel') continue;
      const z = s ? -1 : 1;
      this.#tower(s, 'keep', 0, 13 * z); this.#tower(s, 'outpost', -5.5, 9.3 * z); this.#tower(s, 'outpost', 5.5, 9.3 * z);
    }
    if (this.mode === 'boss') { this.bossDef = BOSSES[o.boss]; this.boss = this.#spawnBoss(this.bossDef, o.bossLevel || 1, 0, -10.5); this.bossT = 7; }
    this.waves = o.waves || []; this.wave = 0; this.waveT = this.mode === 'horde' || this.mode === 'endless' ? 6 : 0;
    this.waveGen = o.waveGen; this.boonPending = false;
  }

  #side(s, i) {
    const r = rng(this.seed + 77 * (i + 1));
    const deck = r.shuffle(s.deck?.length ? s.deck : ['militia', 'shieldguard', 'archers', 'thralls', 'berserker', 'volley', 'watchtower', 'warcry']);
    return { deck: s.deck || deck, hand: deck.slice(0, 4), queue: deck.slice(4), levels: s.levels || {}, ember: s.startEmber ?? 5, regen: s.regen ?? 1, tower: s.tower || 1,
      hero: s.hero || null, heroLevel: s.heroLevel || 1, heroState: 'ready', heroT: 0, abilityT: 0, heroId: 0, mods: { hp: 0, dmg: 0, speed: 0, regen: 0, tower: 0, spell: 0, ...s.mods } };
  }
  emit(type, d) { this.events.push({ type, ...d }); }
  drain() { const e = this.events; this.events = []; return e; }

  #tower(side, type, x, z) {
    const S = this.sides[side], m = levelMul(S.tower) * (1 + S.mods.tower), keep = type === 'keep';
    this.ents.push({ id: this.nextId++, side, type, isB: true, x, z, hp: (keep ? 2500 : 1500) * m, max: (keep ? 2500 : 1500) * m, dmg: (keep ? 62 : 56) * m, rate: keep ? 1 : 0.85, range: keep ? 7 : 6.6, radius: keep ? 1.4 : 1, cd: 0, proj: 'bolt', permanent: true, dir: side ? 0 : Math.PI, st: {} });
  }
  #unit(side, u, cardId, lvl, x, z, extra = {}) {
    const S = this.sides[side], m = levelMul(lvl);
    const hp = u.hp * m * (1 + S.mods.hp), e = {
      id: this.nextId++, side, type: u.building || (cardId === 'warcamp') ? 'building' : 'unit', isB: !!u.building, card: cardId, u, lvl, x, z, hp, max: hp, dmg: (u.dmg || 0) * m * (1 + S.mods.dmg),
      rate: u.rate || 1, range: u.range || 0, radius: u.radius || 0.32 * (u.scale || 1) + 0.1, speed: (u.speed || 0) * (1 + S.mods.speed), cd: 0.3, deploy: extra.deploy ?? (u.building ? 0.9 : 0.7), dir: side ? 0 : Math.PI,
      st: {}, life: u.life || 0, lifeMax: u.life || 0, shield: u.shield ? hp * u.shield : 0, revive: u.revive || 0, leap: u.leap || 0, spawnT: (u.spawn || u.summon)?.every * 0.35 || 0, state: 'idle', lane: x < -2.6 ? 0 : x > 2.6 ? 2 : 1, ...extra };
    e.shieldMax = e.shield; this.ents.push(e); this.emit('spawn', { id: e.id, e }); return e;
  }
  #spawnBoss(def, lvl, x, z) { return this.#unit(1, def.u, null, lvl, x, z, { boss: def.id, deploy: 2.2 }); }

  // ───────── player / AI commands ─────────
  legal(side, cardId, x, z) {
    const isSpell = CARDS[cardId]?.kind === 'spell';
    if (Math.abs(x) > FIELD.w || Math.abs(z) > FIELD.h) return false;
    if (isSpell) return true;
    const zz = side ? -z : z;
    if (zz >= FIELD.river + 0.4) return zz <= 14.6;
    // Territory: razing an outpost opens that flank for deployment.
    const lost = s => !this.ents.some(e => e.side !== side && e.type === 'outpost' && Math.sign(e.x) === s && e.hp > 0);
    if (this.mode === 'duel' && zz <= -(FIELD.river + 0.4) && zz > -7 && Math.abs(x) > 1.2 && lost(Math.sign(x))) return true;
    return false;
  }
  play(side, cardId, x, z) {
    if (this.over || this.boonPending) return false;
    const S = this.sides[side], slot = S.hand.indexOf(cardId), c = CARDS[cardId];
    if (slot < 0 || S.ember < c.cost || !this.legal(side, cardId, x, z)) return false;
    S.ember -= c.cost; S.hand[slot] = S.queue.shift(); S.queue.push(cardId);
    if (side === 0) { this.stats.deployed++; this.stats.emberSpent += c.cost; if (c.kind === 'spell') this.stats.spells++; }
    this.#deploy(side, c, S.levels[cardId] || 1, x, z); this.emit('play', { side, card: cardId, x, z, slot }); return true;
  }
  #deploy(side, c, lvl, x, z) {
    if (c.kind === 'spell') return this.#spell(side, c.s, lvl, x, z);
    const n = (c.u.count || 1) + (c.u.count > 1 && this.sides[side].mods.swarm || 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.6, rr = n > 1 ? 0.55 + n * 0.07 : 0;
      this.#unit(side, c.u, c.id, lvl, Math.max(-8.6, Math.min(8.6, x + Math.cos(a) * rr)), z + Math.sin(a) * rr);
    }
  }
  playHero(side, x, z) {
    const S = this.sides[side]; if (!S.hero || S.heroState !== 'ready' || this.over || this.boonPending) return false;
    const H = HEROES[S.hero]; if (S.ember < H.cost || !this.legal(side, 'militia', x, z)) return false;
    S.ember -= H.cost; const e = this.#unit(side, H.u, null, S.heroLevel, x, z, { hero: S.hero });
    S.heroState = 'out'; S.heroId = e.id; S.abilityT = 2.5; if (side === 0) this.stats.heroUses++;
    this.emit('hero', { side, id: e.id, hero: S.hero, x, z }); return true;
  }
  ability(side) {
    const S = this.sides[side], e = this.ents.find(q => q.id === S.heroId && q.hp > 0);
    if (!e || S.abilityT > 0 || this.over || e.deploy > 0) return false;
    const A = HEROES[S.hero].ability, m = levelMul(S.heroLevel) * (1 + S.mods.dmg); S.abilityT = A.cd * (S.mods.abilityCd || 1);
    const foes = this.#foes(side), tgt = foes.sort((a, b) => dist(a, e) - dist(b, e))[0];
    this.emit('ability', { side, id: e.id, kind: A.type, x: e.x, z: e.z, radius: A.radius || 0 });
    if (A.type === 'bulwark') this.ents.forEach(a => { if (a.side === side && !a.permanent && dist(a, e) < A.radius) a.st.invuln = this.time + 3; });
    if (A.type === 'quake' || A.type === 'smoke') {
      if (tgt && dist(tgt, e) < 6 && A.type === 'quake') { const d = dist(tgt, e) || 1; e.x += (tgt.x - e.x) / d * Math.max(0, d - 1); e.z += (tgt.z - e.z) / d * Math.max(0, d - 1); this.emit('leap', { id: e.id, x: e.x, z: e.z }); }
      foes.forEach(f => { if (dist(f, e) < A.radius + f.radius) { this.hurt(f, A.dmg * m * (f.permanent ? 0.4 : 1), side, 'ability'); if (A.stun && !f.boss) f.st.stun = this.time + A.stun; } });
      if (A.refund) { S.ember = Math.min(MAX_EMBER, S.ember + A.refund); e.st.invuln = this.time + 1.5; e.hp = Math.min(e.max, e.hp + e.max * 0.2); }
    }
    if (A.type === 'firestorm') for (let i = 0; i < A.n; i++) { const c = foes.length ? this.r.pick(foes.filter(f => dist(f, e) < 9).concat(tgt)) : e; this.delayed.push({ t: this.time + 0.4 + i * 0.28, fn: () => { this.#blast(side, c.x + this.r.range(-0.6, 0.6), c.z + this.r.range(-0.6, 0.6), A.radius, A.dmg * m, 0.4); }, fx: { type: 'fall', x: c.x, z: c.z, delay: 0.4 + i * 0.28 } }); this.emit('fall', { x: c.x, z: c.z, delay: 0.4 + i * 0.28, small: true }); }
    if (A.type === 'multishot') foes.filter(f => dist(f, e) < 9).slice(0, A.n).forEach(f => this.#shoot(e, f, A.dmg * m, 'heavybolt'));
    if (A.type === 'raise') { const c = CARDS.thralls; for (let i = 0; i < A.n; i++) { const a = i / A.n * 6.28; this.#unit(side, c.u, 'thralls', S.heroLevel, e.x + Math.cos(a) * 1.4, e.z + Math.sin(a) * 1.4, { summoned: true }); } }
    return true;
  }
  #foes(side) { return this.ents.filter(e => e.side !== side && e.hp > 0); }

  #spell(side, s, lvl, x, z) {
    const m = levelMul(lvl) * (1 + this.sides[side].mods.spell);
    this.emit('spell', { side, kind: s.type, x, z, radius: s.radius, delay: s.delay || 0, dur: s.dur || 0 });
    if (s.type === 'volley' || s.type === 'meteor') this.delayed.push({ t: this.time + s.delay, fn: () => this.#blast(side, x, z, s.radius, s.dmg * m, s.tower, s.knock, s.type) });
    if (s.type === 'lance') {
      const seen = new Set();
      for (let i = 0; i < s.strikes; i++) this.delayed.push({ t: this.time + s.delay + i * 0.35, fn: () => {
        const near = this.#foes(side).filter(e => dist(e, { x, z }) < s.radius + e.radius).sort((a, b) => b.hp - a.hp), t = near.find(e => !seen.has(e.id)) || near[0];
        if (!t) return this.emit('lance', { x: x + this.r.range(-1, 1), z: z + this.r.range(-1, 1) });
        seen.add(t.id); this.emit('lance', { x: t.x, z: t.z }); this.hurt(t, s.dmg * m * (t.permanent ? s.tower : 1), side, 'spell'); if (!t.boss) t.st.stun = this.time + 0.4;
      } });
    }
    if (s.type === 'haste' || s.type === 'heal' || s.type === 'blizzard') this.zones.push({ side, s, m, x, z, until: this.time + s.dur, t: 0 });
  }
  #blast(side, x, z, radius, dmg, tower = 1, knock = 0, kind = 'blast') {
    this.emit('blast', { x, z, radius, kind, side });
    for (const f of this.#foes(side)) { const d = dist(f, { x, z }); if (d < radius + f.radius) { this.hurt(f, dmg * (f.permanent ? tower : 1), side, 'spell'); if (knock && !f.isB && !f.boss) this.#knock(f, x, z, knock); } }
  }
  #knock(f, x, z, k) { const d = dist(f, { x, z }) || 1; f.kx = (f.x - x) / d * k * 4; f.kz = (f.z - z) / d * k * 4; f.st.stun = this.time + 0.45; this.emit('knock', { id: f.id }); }

  hurt(e, dmg, by, kind) {
    if (e.hp <= 0 || !(dmg > 0)) return;
    if (e.st.invuln > this.time || e.deploy > 0.9) { this.emit('blocked', { id: e.id }); return; }
    if (kind === 'proj' && e.u?.projArmor) dmg *= 1 - e.u.projArmor;
    if (e.shield > 0) { const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; this.emit('shield', { id: e.id, broke: e.shield <= 0 }); if (dmg <= 0) return; }
    e.hp -= dmg; if (by === 0) this.stats.dmg += dmg;
    this.emit('hit', { id: e.id, dmg, kind });
    if (e.hp <= 0) this.#die(e, by);
  }
  #die(e, by) {
    if (e.revive) { e.hp = e.max * e.revive; e.revive = 0; e.deploy = 1.6; e.st = { invuln: this.time + 1.6 }; this.emit('revive', { id: e.id }); return; }
    e.hp = 0; e.dead = true; this.emit('die', { id: e.id, e, by });
    if (by === 0 && e.side === 1 && !e.permanent) this.stats.kills++;
    const S = this.sides[e.side];
    if (e.hero) { S.heroState = 'down'; S.heroT = 22 * (S.mods.heroCd || 1); }
    if (by === 0 && this.sides[0].mods.vamp) { const h = this.ents.find(q => q.side === 0 && q.type === 'keep'); if (h) h.hp = Math.min(h.max, h.hp + h.max * this.sides[0].mods.vamp); }
    if (by === 0 && this.sides[0].mods.boom && e.side === 1) this.delayed.push({ t: this.time + 0.05, fn: () => this.#blast(0, e.x, e.z, 1.5, e.max * this.sides[0].mods.boom, 0.3, 0, 'small') });
    if (e.permanent) {
      if (e.side === 0) this.stats.towersLost++;
      if (e.type === 'keep') { this.flames[1 - e.side] = 3; this.#end(1 - e.side, 'keep'); }
      else { this.flames[1 - e.side]++; if (this.overtime && this.mode === 'duel') this.#end(1 - e.side, 'sudden'); }
    }
    if (e.boss) { this.bossDead = true; if (this.mode === 'boss') { this.flames[0] = 3; this.#end(0, 'boss'); } }
  }
  #end(winner, why) { if (!this.over) { this.over = { winner, why, time: this.time }; this.emit('over', this.over); } }

  #shoot(e, t, dmg, proj) {
    const speed = { bolt: 13, heavybolt: 18, fire: 9, frost: 10, holy: 10, soul: 8.5, boulder: 6.5 }[proj] || 11, d = dist(e, t);
    const s = { id: this.nextId++, from: e.id, side: e.side, to: t.id, tx: t.x, tz: t.z, t: 0, dur: Math.max(0.12, d / speed), dmg, proj, u: e.u || {} };
    this.shots.push(s); this.emit('shot', { x: e.x, z: e.z, tid: t.id, tx: t.x, tz: t.z, dur: s.dur, proj, by: e.id, tower: e.permanent || e.isB });
  }
  #land(e, t, dmg, kind, u, side, tx, tz) {
    const strike = f => { this.hurt(f, dmg, side, kind); if (f.hp > 0) { if (u.slow) { f.st.slow = this.time + 2; f.st.slowM = 1 - u.slow; } if (u.burn && !f.permanent) { f.st.burn = this.time + 3; f.st.burnD = u.burn * (e?.lvl ? levelMul(e.lvl) : 1); f.st.burnBy = side; } } };
    if (u.splash) { this.emit('splash', { x: tx, z: tz, radius: u.splash, proj: u.proj, melee: kind === 'melee' }); for (const f of this.#foes(side)) if (Math.hypot(f.x - tx, f.z - tz) < u.splash + f.radius) strike(f); }
    else if (t && t.hp > 0) strike(t);
  }

  // ───────── tick ─────────
  step(dt = TICK) {
    if (this.over || this.boonPending) return;
    this.time += dt; const T = this.time;
    for (const [i, S] of this.sides.entries()) {
      const surge = this.mode === 'duel' && this.limit - T < 45 || this.overtime ? 2 : 1;
      S.ember = Math.min(MAX_EMBER, S.ember + dt * BASE_REGEN * S.regen * (1 + S.mods.regen) * surge * (this.shrineOwner === i ? 1.25 : 1));
      if (S.abilityT > 0) S.abilityT -= dt;
      if (S.heroState === 'down' && (S.heroT -= dt) <= 0) { S.heroState = 'ready'; this.emit('heroReady', { side: i }); }
    }
    if (this.mode === 'duel' && !this.surged && this.limit - T < 45) { this.surged = true; this.emit('surge', {}); }
    for (const d of this.delayed) if (d.t <= T) { d.done = true; d.fn(this); }
    this.delayed = this.delayed.filter(d => !d.done);
    this.#zones(dt); this.#shots(dt); this.#shrineTick(dt); this.#galeTick(dt);
    for (const e of this.ents) if (e.hp > 0) this.#ent(e, dt);
    this.#separate(dt);
    this.ents = this.ents.filter(e => !e.dead);
    if (this.mode === 'boss') this.#bossTick(dt);
    if (this.mode === 'horde' || this.mode === 'endless') this.#waveTick(dt);
    this.#clock();
  }
  #clock() {
    if (this.over || this.time < this.limit) return;
    if (this.mode === 'boss') return this.#end(1, 'time');
    if (this.flames[0] !== this.flames[1]) return this.#end(this.flames[0] > this.flames[1] ? 0 : 1, 'time');
    if (!this.overtime) { this.overtime = true; this.limit += 50; this.emit('overtime', {}); return; }
    const low = s => Math.min(...this.ents.filter(e => e.side === s && e.permanent).map(e => e.hp / e.max));
    this.#end(low(0) >= low(1) ? 0 : 1, 'tiebreak');
  }
  #zones(dt) {
    for (const z of this.zones) {
      z.t -= dt; if (z.t > 0) continue; z.t = 0.5;
      for (const e of this.ents) {
        if (e.hp <= 0 || dist(e, z) > z.s.radius + e.radius) continue;
        if (z.s.type === 'haste' && e.side === z.side) { e.st.haste = this.time + 0.7; e.st.hasteM = z.s.mul; }
        if (z.s.type === 'heal' && e.side === z.side && !e.permanent) this.heal(e, z.s.heal * z.m * 0.5);
        if (z.s.type === 'blizzard' && e.side !== z.side) { this.hurt(e, z.s.dps * z.m * 0.5 * (e.permanent ? z.s.tower : 1), z.side, 'cold'); e.st.slow = this.time + 0.8; e.st.slowM = 1 - z.s.slow; }
      }
    }
    this.zones = this.zones.filter(z => z.until > this.time);
  }
  heal(e, v) { if (e.hp > 0 && e.hp < e.max) { e.hp = Math.min(e.max, e.hp + v); this.emit('heal', { id: e.id, v }); } }
  #shots(dt) {
    for (const s of this.shots) {
      s.t += dt; const t = this.ents.find(e => e.id === s.to); if (t && s.proj !== 'boulder') { s.tx = t.x; s.tz = t.z; }
      if (s.t >= s.dur) { s.done = true; this.#land(this.ents.find(e => e.id === s.from), t, s.dmg, 'proj', s.u, s.side, s.tx, s.tz); }
    }
    this.shots = this.shots.filter(s => !s.done);
  }
  #shrineTick(dt) {
    let n = [0, 0]; for (const e of this.ents) if (e.hp > 0 && !e.isB && e.deploy <= 0 && Math.hypot(e.x, e.z) < FIELD.shrine) n[e.side]++;
    if (!n[0] !== !n[1]) this.shrine = Math.max(-1, Math.min(1, this.shrine + (n[0] ? 1 : -1) * dt / 2.2));
    const o = this.shrine >= 1 ? 0 : this.shrine <= -1 ? 1 : this.shrineOwner === 0 && this.shrine > 0 ? 0 : this.shrineOwner === 1 && this.shrine < 0 ? 1 : -1;
    if (o !== this.shrineOwner) { this.shrineOwner = o; this.emit('shrine', { owner: o }); }
  }
  #galeTick(dt) {
    if (!this.gale) return; this.galeT -= dt;
    if (this.galeOn > 0) { this.galeOn -= dt; if (this.galeOn <= 0) this.emit('gale', { on: false }); }
    if (this.galeT <= 0) { this.galeT = 20; this.galeOn = 4.5; this.galeDir *= -1; this.emit('gale', { on: true, dir: this.galeDir }); }
  }
  #speedMul(e) { const T = this.time; let m = 1; if (e.st.slow > T) m *= e.st.slowM; if (e.st.haste > T) m *= e.st.hasteM; return m; }

  #acquire(e) {
    const foes = this.ents.filter(f => f.side !== e.side && f.hp > 0);
    const onlyB = e.u?.targets === 'building'; let best = null, bd = 1e9;
    const sight = e.permanent || e.isB ? e.range : Math.max(5.2, e.range + 0.5);
    for (const f of foes) {
      if (onlyB && !f.isB) continue; const d = dist(e, f) - f.radius;
      if (e.u?.minRange && d < e.u.minRange) continue;
      if (d < bd && (d < sight || (onlyB && f.isB))) { bd = d; best = f; }
    }
    if (!best && !e.isB) for (const f of foes) { // march: nearest structure, preferring this lane
      if (!f.isB && !f.boss) continue; const d = dist(e, f) + (f.type === 'keep' ? 1.5 : 0) + (f.x && Math.sign(f.x) !== Math.sign(e.x) ? 3 : 0); if (d < bd) { bd = d; best = f; }
    }
    if (!best && !e.isB && this.mode !== 'duel' && e.side === 0) for (const f of foes) { const d = dist(e, f); if (d < bd) { bd = d; best = f; } }
    return best;
  }
  #nav(e, t) { // cross the river only at the three bridges
    const s = Math.sign(e.z) || 1, R = FIELD.river + 0.25;
    const across = (t.z > 0 ? 1 : -1) !== s || Math.abs(t.z) < R && Math.abs(e.z) >= R, inRiver = Math.abs(e.z) < R;
    if (!across && !inRiver) return t;
    let b = 0, bd = 1e9; for (const x of FIELD.bridges) { const d = Math.abs(e.x - x) * 1.2 + Math.abs(t.x - x) + (x === 0 && e.lane !== 1 ? 1.5 : 0); if (d < bd) { bd = d; b = x; } }
    if (inRiver) { b = FIELD.bridges.reduce((a, x) => Math.abs(e.x - x) < Math.abs(e.x - a) ? x : a); return { x: b, z: (Math.sign(t.z - e.z) || -s) * (R + 0.6) }; }
    if (Math.abs(e.x - b) > 0.55) return { x: b, z: s * (R + 0.35) };
    return { x: b, z: -s * (R + 0.6) };
  }
  #ent(e, dt) {
    const T = this.time;
    if (e.deploy > 0) { e.deploy -= dt; if (e.deploy <= 0) this.emit('ready', { id: e.id }); return; }
    if (e.lifeMax) { e.hp -= e.max / e.lifeMax * dt; if (e.hp <= 0) return this.#die(e, -1); }
    if (e.st.burn > T) { e.st.bt = (e.st.bt || 0) + dt; if (e.st.bt > 0.5) { e.st.bt = 0; this.hurt(e, e.st.burnD * 0.5, e.st.burnBy, 'burn'); if (e.hp <= 0) return; } }
    if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; e.kx *= 0.82; e.kz *= 0.82; if (Math.hypot(e.kx, e.kz) < 0.2) e.kx = e.kz = 0; this.#clamp(e); }
    if (e.st.stun > T) { e.state = 'stun'; e.swing = null; return; }
    const sm = this.#speedMul(e), sp = e.u?.spawn || e.u?.summon;
    if (sp && (e.spawnT -= dt * sm) <= 0) { e.spawnT = sp.every; const c = CARDS[sp.id]; this.emit('summon', { id: e.id, x: e.x, z: e.z }); for (let i = 0; i < sp.n; i++) this.#unit(e.side, c.u, sp.id, e.lvl, e.x + (i ? 0.6 : -0.6), e.z + (e.side ? 1 : -1), { summoned: true }); }
    if (e.cd > 0) e.cd -= dt * sm;
    if (e.swing) { // wind-up in progress
      if ((e.swing.t -= dt * sm) > 0) return; const t = this.ents.find(q => q.id === e.swing.to); const mul = e.swing.mul; e.swing = null;
      if (e.u?.suicide) { this.#blast(e.side, e.x, e.z, e.u.splash, e.dmg, 1, 1, 'powder'); return this.#die(e, -1); }
      if (e.u?.healAura) { for (const a of this.ents) if (a.side === e.side && !a.permanent && dist(a, e) < e.u.healRadius) this.heal(a, e.u.healAura * levelMul(e.lvl)); this.emit('aura', { id: e.id, x: e.x, z: e.z, radius: e.u.healRadius }); }
      if (!t || t.hp <= 0) return;
      if (e.proj || e.u?.proj) this.#shoot(e, t, e.dmg * mul, e.proj || e.u.proj);
      else this.#land(e, t, e.dmg * mul, 'melee', e.u, e.side, e.u.splash && e.u.count === 1 && e.u.atk?.includes('Spin') ? e.x : t.x, e.u.splash && e.u.atk?.includes('Spin') ? e.z : t.z);
      return;
    }
    if (!(e.dmg > 0)) return;
    e.scan = (e.scan || 0) - dt; let t = this.ents.find(q => q.id === e.target && q.hp > 0);
    const inReach = f => dist(e, f) - f.radius <= e.range + 0.05;
    if (!t || e.scan <= 0 && !inReach(t)) { t = this.#acquire(e); e.target = t?.id; e.scan = 0.35; }
    if (t && e.isB && !inReach(t)) { e.target = 0; t = null; }
    if (!t) { if (!e.isB && this.mode !== 'duel' && e.side === 0 && e.z < 5.5 && Math.abs(e.z) > 0) this.#move(e, { x: e.x * 0.98, z: 5 }, dt, sm * 0.7); else e.state = 'idle'; return; }
    const dx = t.x - e.x, dz = t.z - e.z;
    if (e.leap && !e.isB) { const d = Math.hypot(dx, dz) - t.radius; if (d < e.leap && d > 1) { const L = Math.hypot(dx, dz); e.x += dx / L * (d - 0.5); e.z += dz / L * (d - 0.5); e.leap = 0; e.leapHit = true; e.cd = 0; this.emit('leap', { id: e.id, x: e.x, z: e.z }); } }
    if (inReach(t)) {
      e.dir = Math.atan2(dx, dz); e.state = 'attack';
      if (e.cd <= 0) {
        const fr = e.u?.frenzy && e.hp < e.max * 0.5 ? e.u.frenzy : 1; e.cd = e.rate * fr;
        e.swing = { t: Math.min(0.42, e.rate * 0.35) * fr, to: t.id, mul: e.leapHit ? 2 : 1 }; e.leapHit = false; this.emit('attack', { id: e.id, tid: t.id, rate: e.rate * fr });
      }
    } else if (!e.isB) this.#move(e, t, dt, sm);
  }
  #move(e, t, dt, sm) {
    const p = this.#nav(e, t), dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1;
    let v = e.speed * sm; if (this.galeOn > 0 && !this.ents.some(q => q.permanent && q.side === e.side && dist(q, e) < 4) && Math.hypot(e.x, e.z) > FIELD.shrine) v *= 1 - this.gale;
    const s = Math.min(d, v * dt); e.x += dx / d * s; e.z += dz / d * s; e.dir = Math.atan2(dx, dz); e.state = 'move'; this.#clamp(e);
  }
  #clamp(e) { e.x = Math.max(-8.7, Math.min(8.7, e.x)); e.z = Math.max(-14.6, Math.min(14.6, e.z)); }
  #separate(dt) {
    const E = this.ents;
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
      const a = E[i], b = E[j]; if (a.hp <= 0 || b.hp <= 0 || (a.isB && b.isB)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, min = (a.radius + b.radius) * 0.92, d2 = dx * dx + dz * dz; if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.01, push = (min - d) * Math.min(1, dt * 9), nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0;
      const wa = a.isB ? 0 : b.isB ? 1 : b.radius / (a.radius + b.radius), wb = 1 - wa;
      // the sideways nudge keeps armies flowing round buildings instead of queueing behind them
      if (!a.isB) { a.x -= nx * push * wa - nz * push * 0.25 * (b.isB ? 1.6 : 0); a.z -= nz * push * wa + nx * push * 0.25 * (b.isB ? 1.6 : 0); this.#clamp(a); }
      if (!b.isB) { b.x += nx * push * wb + nz * push * 0.25 * (a.isB ? 1.6 : 0); b.z += nz * push * wb - nx * push * 0.25 * (a.isB ? 1.6 : 0); this.#clamp(b); }
    }
  }
  #bossTick(dt) {
    const b = this.boss; if (!b || b.hp <= 0 || b.deploy > 0) return; this.bossT -= dt;
    if (this.bossT > 0) return; const D = this.bossDef; this.bossT = D.every * (b.hp < b.max * 0.4 ? 0.7 : 1); this.bossN = (this.bossN || 0) + 1;
    if (this.bossN % 2) {
      const c = CARDS[D.summon], n = Math.min(3, c.u.count); this.emit('summon', { id: b.id, x: b.x, z: b.z });
      for (let i = 0; i < n; i++) this.#unit(1, c.u, D.summon, Math.max(1, b.lvl), b.x + (i - (n - 1) / 2) * 1.6, b.z + 1.5, { summoned: true });
    } else {
      const m = levelMul(b.lvl), foes = this.#foes(1).filter(f => !f.permanent), t = foes.length ? this.r.pick(foes) : { x: b.x, z: b.z + 3 };
      this.emit('bossSkill', { id: b.id, kind: D.skill, x: t.x, z: t.z, radius: 2.6, delay: 1.2 });
      this.delayed.push({ t: this.time + 1.2, fn: () => { this.#blast(1, t.x, t.z, 2.6, 170 * m, 0.4, D.skill === 'slam' ? 1.6 : 0, D.skill); if (D.skill !== 'slam') for (const f of this.#foes(1)) if (dist(f, t) < 3 && !f.permanent) { f.st.slow = this.time + 3; f.st.slowM = 0.45; if (D.skill === 'eclipse') f.st.stun = this.time + 1; } } });
    }
  }
  #waveTick(dt) {
    const alive = this.ents.some(e => e.side === 1 && e.hp > 0);
    if (this.waveT > 0) { this.waveT -= dt; if (this.waveT > 0) return; const w = this.waveGen ? this.waveGen(this.wave + 1) : this.waves[this.wave]; this.wave++; this.emit('wave', { n: this.wave, total: this.waveGen ? 0 : this.waves.length }); this.queue = w.map(q => ({ ...q })); this.qT = 0; return; }
    if (this.queue?.length) {
      if ((this.qT -= dt) > 0) return; const q = this.queue.shift(); this.qT = q.gap ?? 0.9;
      const x = [-5.5, 0, 5.5][q.lane ?? this.r.int(0, 2)] + this.r.range(-0.8, 0.8);
      if (q.boss) { this.emit('bossIn', { boss: q.boss }); this.#spawnBoss(BOSSES[q.boss], q.lvl, 0, -12.5); } else this.#deploy(1, CARDS[q.id], q.lvl, x, -12.8); return;
    }
    if (alive) return;
    if (!this.waveGen && this.wave >= this.waves.length) { this.flames[0] = 3 - Math.min(2, this.stats.towersLost); return this.#end(0, 'survived'); }
    this.waveT = 5; this.emit('waveClear', { n: this.wave });
    if (this.mode === 'endless' && this.wave % 3 === 0) { this.boonPending = true; this.emit('boon', { n: this.wave }); }
  }
  /** Long Night boons. Applied to units deployed from now on, plus some instant effects. */
  boon(b) {
    const M = this.sides[0].mods; for (const [k, v] of Object.entries(b.mods || {})) M[k] = k === 'heroCd' || k === 'abilityCd' ? (M[k] || 1) * v : (M[k] || 0) + v;
    if (b.repair) for (const e of this.ents) if (e.side === 0 && e.permanent) e.hp = Math.min(e.max, e.hp + e.max * b.repair);
    if (b.ember) this.sides[0].ember = MAX_EMBER;
    if (b.rebuild) for (const x of [-5.5, 5.5]) if (!this.ents.some(e => e.side === 0 && e.type === 'outpost' && e.x === x)) { this.#tower(0, 'outpost', x, 9.3); const t = this.ents.at(-1); t.hp *= b.rebuild; this.emit('rebuild', { id: t.id, e: t }); break; }
    this.boonPending = false;
  }
}
