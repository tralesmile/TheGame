// Conductor: owns the save, the active scene, the main loop hooks and every screen transition.
import { art } from '../core/pack.js';
import { Stage } from '../engine/stage.js'; import { loadAll } from '../engine/assets.js'; import * as A from '../engine/audio.js'; import { City } from '../scenes/city.js'; import { Arena } from '../scenes/arena.js'; import { WorldMap } from '../scenes/worldmap.js';
import * as N from '../core/nation.js'; import * as W from '../core/war.js'; import * as P from '../core/progress.js'; import * as PF from '../core/platform.js';
import { Battle } from '../sim/battle.js'; import { AI } from '../sim/ai.js'; import { STAGES, PROLOGUE, ENDING, SPEAKERS, CHAPTERS } from '../data/story.js'; import { BUILDINGS, AGES, BANNERS, BOONS, RES_NAME, EVENTS } from '../data/nation.js'; import { CARDS, HEROES, BOSSES, RARITY } from '../data/cards.js';
import { el, $, ico, num, time } from './dom.js'; import { Screens } from './screens.js'; import { BattleUI } from './battleui.js';
const wait = ms => new Promise(r => setTimeout(r, ms));

export class Game {
  async boot() {
    this.ui = $('#ui'); this.floats = $('#floats'); this.stage = new Stage($('#gl')); this.now = () => Date.now(); const bar = $('#boot .bar b'); const forced = new URLSearchParams(location.search).get('q'); this.forced = forced;
    const [saved] = await Promise.all([PF.load(), loadAll(p => (bar.style.width = 4 + p * 96 + '%')), document.fonts?.load?.('20px "Lilita One"').catch(() => {})]); this.s = saved; this.isNew = !saved; if (saved) this.fix(saved);
    this.scr = new Screens(this); this.bui = new BattleUI(this); this.applySettings(saved?.set || N.newGame(0).set); this.input(); PF.init({ back: () => this.back(), pause: () => this.pause(), resume: () => this.resume() });
    const s = this.s || N.newGame(Date.now()); this.city = new City(this.stage, s); this.city.cine = true; this.city.t.set(0, 0, 0); this.city.goal = { x: 0, z: 0, d: 25 }; this.stage.setView(this.city); this.title(); if (!this.stage.manual) this.stage.start(); setInterval(() => this.second(), 1000); setInterval(() => this.persist(), 10000); setInterval(() => this.floaters(), 60);
    await wait(120); $('#boot').style.opacity = 0; setTimeout(() => $('#boot').remove(), 650);
  }
  /** Old saves keep working when the game grows. */
  fix(s) { const d = N.newGame(s.created || 0); for (const k in d) if (s[k] === undefined) s[k] = d[k]; for (const k of ['stats', 'set', 'res', 'storm', 'streak']) s[k] = { ...d[k], ...s[k] }; for (const c in s.cards) if (!CARDS[c]) delete s.cards[c]; s.decks = s.decks.map(x => x.length === 8 && x.every(c => s.cards[c]) ? x : [...d.decks[0]]); return s; }
  applySettings(t) { this.stage.quality(this.forced || t.quality); this.stage.allowShake = t.shake; A.setVol(t.music, t.sfx); }
  applySound() { A.setVol(this.s.set.music, this.s.set.sfx); }
  persist() { if (this.s && this.playing) { this.s.last = Date.now(); PF.save(this.s); } }
  pause() { if (this.hidden) return; this.hidden = true; this.persist(); A.sleep(true); if (this.arena && !this.arena.b.over) this.bui.pause(true); if (this.s?.set.notify) { const l = []; const ups = Object.values(this.s.tiles).filter(t => t.up).map(t => t.up.e); if (ups.length && Math.max(...ups) - Date.now() > 3e5) l.push({ at: Math.max(...ups), text: 'Your builders have finished. The Emberheart is still warm.' }); if (this.s.expedition && this.s.expedition.e - Date.now() > 3e5) l.push({ at: this.s.expedition.e, text: `${HEROES[this.s.expedition.hero].name} is back at the gate, with stories.` }); PF.remind(l); } }
  resume() { if (!this.hidden) return; this.hidden = false; A.sleep(false); if (this.s && this.playing) { PF.remind([]); this.away(); } }
  back() { if (this.scr.stack.length) this.scr.close(); else if (this.arena) this.bui.pause(true); else if (this.map) this.toCity(); else { this.persist(); PF.exit(); } }
  sfx(n) { A.play(n); } buzz(k) { if (this.s?.set.haptics !== false) PF.buzz(k); }
  toast(t, icon) { this.ui.querySelectorAll('.toast').forEach(e => e.remove()); const e = el('div.toast', { role: 'status' }, icon ? [ico(icon, 20), ' '] : '', t); this.ui.append(e); setTimeout(() => e.remove(), 2600); }
  deny(t) { this.sfx('deny'); this.buzz('light'); this.toast(t); }
  float(x, y, kids, cl = '') { if (this.floats.childElementCount > 26) return; const e = el('div.float' + (cl ? '.' + cl : ''), { style: `left:${x}px;top:${y}px` }, kids); this.floats.append(e); setTimeout(() => e.remove(), cl === 'dmg' ? 750 : 1300); }

  // ───────── title and onboarding ─────────
  title() {
    this.playing = false; const go = () => { A.wake(); A.music('city'); this.sfx('horn'); t.remove(); this.isNew ? this.found() : this.enter(); };
    const t = el('div.title', el('div', el('h1', 'Embercrown'), el('p', 'Last Nation')), el('div.stack', el('button.btn.wide', { onclick: go, id: 'play' }, this.isNew ? 'Light the fire' : 'Continue'), this.s ? el('p.sm', `${this.s.name}, ${AGES[this.s.age - 1].name}`) : el('p.sm', 'Build a nation. Hold back the dark.'))); this.ui.append(t);
  }
  found() {
    let b = 'blue'; const inp = el('input', { type: 'text', maxlength: 16, value: 'Hearthold', 'aria-label': 'Name of your nation' }), list = el('div.stack'); const draw = () => list.replaceChildren(...Object.entries(BANNERS).map(([k, v]) => el(`button.bn${b === k ? '.on' : ''}`, { onclick: () => { b = k; this.sfx('tap'); draw(); } }, el('span.crest', { style: `background:${v.color}` }, v.name[0]), el('div', el('b', v.name), el('div.sm.muted', v.text), el('div.sm', v.bonus))))); draw();
    this.scr.open('Found your nation', el('div', el('p.sec', 'What will they call it?'), inp, el('p.sec', 'Choose a banner'), list, el('div.act', el('button.btn.wide', { id: 'found', onclick: () => { const name = inp.value.trim().slice(0, 16) || 'Hearthold'; this.s = N.newGame(Date.now(), { name, banner: b }); this.isNew = false; this.newCity(); this.city.d = 40; this.scr.closeAll(); this.story(PROLOGUE).then(() => this.enter()); } }, 'Raise the banner'))), { lock: true });
  }
  newCity() { const old = this.city; this.city = new City(this.stage, this.s); this.stage.setView(this.city); old.dispose(); }
  enter() { this.playing = true; this.city.cine = false; this.city.goal = { x: 0, z: -0.6, d: 26 }; this.scr.hud(); this.away(); this.persist(); }
  away() {
    const s = this.s, now = Date.now(), r = N.offline(s, now), day = P.newDay(s, now); this.city?.sync(); this.scr.refresh(); if (r.sec > 300) this.scr.welcome(r); if (day !== null && s.quest > 3) this.scr.queue(() => this.scr.gift()); this.scr.pump();
  }
  // ───────── clocks ─────────
  second() {
    if (!this.playing || this.hidden || !this.s) return; const s = this.s, now = Date.now(), dt = Math.min(5, (now - (this.tk || now - 1000)) / 1000); this.tk = now; const fighting = !!this.arena; for (const n of N.tick(s, dt, now, fighting)) this.news(n); s.last = now;
    if (!fighting) { if (s.quest > 8 && !this.map && !this.scr.stack.length && P.maybeEvent(s, dt)) { this.sfx('bell'); this.scr.refresh(); } if (P.newDay(s, now) !== null && s.quest > 3) this.scr.queue(() => this.scr.gift()); this.city.sync(); if (this.stage.view === this.city) { this.city.people(); if ((this.pop = (this.pop || 0) + 1) % 5 === 0) this.yields(); } this.scr.refresh(); this.scr.pump(); }
  }
  yields() { const R = N.rates(this.s), P0 = Object.entries(this.s.tiles).filter(([, t]) => BUILDINGS[t.b].makes && t.lvl && !t.up); if (this.scr.stack.length) return; for (const [k, t] of P0.sort(() => Math.random() - 0.5).slice(0, 3)) { const p = this.city.screen(k, 1.6), m = BUILDINGS[t.b].makes; if (p.on) this.float(p.x, p.y, [ico(m, 16), '+' + Math.max(1, Math.round(R[m] / 12 / Math.max(1, N.count(this.s, t.b))))]); } }
  news(n) {
    const s = this.s, S = this.scr; if (this.arena) return; if (n.type === 'built') { this.sfx(n.b === 'ember' || BUILDINGS[n.b].single ? 'level' : 'done'); this.buzz('medium'); this.toast(BUILDINGS[n.b].single ? `${BUILDINGS[n.b].name} stands!` : n.lvl === 1 ? `${BUILDINGS[n.b].name} built` : `${BUILDINGS[n.b].name} reached level ${n.lvl}`); if (n.b === 'ember' && N.openEdict(s)) S.queue(() => S.edict()); }
    if (n.type === 'tech') { this.sfx('level'); this.toast('Research complete', 'book'); } if (n.type === 'coalOut') { this.sfx('deny'); this.toast('The coal has run out! The cold is closing in.', 'coal'); } if (n.type === 'stormSoon') { this.sfx('bell'); this.toast('A blizzard is coming. Stock coal, then set the Emberheart to Blaze.', 'storm'); }
    if (n.type === 'storm') { this.sfx('wind'); this.city.sky.set('storm'); this.toast('The blizzard is here', 'storm'); } if (n.type === 'stormEnd') { this.sfx('win'); this.city.enter(); this.toast(`We made it through. +${n.g.sun} Sunshards, +${n.g.valor} Valor`, 'sun'); }
  }
  floaters() { if (this.stage.view === this.city && this.playing) this.scr.timers(); if (this.map) this.scr.nodes(); if (this.arena) this.bui.tick(); }
  act(err, ok) { if (err) { this.deny(err); return false; } if (ok) this.sfx(ok); this.buzz('light'); this.city.sync(); this.scr.refresh(true); this.persist(); return true; }
  ageUp() { const s = this.s; if (!this.act(N.advanceAge(s))) return; this.scr.closeAll(); this.city.goal = { x: 0, z: 1, d: 17 }; this.sfx('age'); this.buzz('heavy'); setTimeout(() => { this.city.sync(); this.city.celebrate(0, 0, true); this.stage.shake(0.9); }, 500); const a = AGES[s.age - 1], e = el('div.age', { onclick: () => e.remove() }, el('p', 'Your people enter the'), el('h1', a.name), el('p', a.line), el('div.loot', el('div.it', ico('sun'), '+' + 20 * s.age), el('div.it', 'All production +10%')), el('p.sm', 'Tap to continue')); setTimeout(() => this.ui.append(e), 1100); }

  // ───────── input: one pointer for camera, taps and card play ─────────
  input() {
    const c = $('#gl'), pts = new Map(); let moved = 0, pinch = 0; const pan = (dx, dy) => (this.map || this.city)?.pan(dx, dy);
    c.addEventListener('pointerdown', e => { A.wake(); c.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (this.arena) this.bui.down(e.clientX, e.clientY); });
    c.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.clientX, e.clientY]); if (this.arena) return this.bui.move(e.clientX, e.clientY); if (!this.playing) return; if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.city.zoom(pinch / d); pinch = d; moved = 99; } else pan(dx, dy); });
    const up = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); pinch = 0; if (this.arena) return this.bui.up(e.clientX, e.clientY, moved); if (e.type === 'pointerup' && moved < 12 && this.playing && !this.map) this.tapCity(e.clientX, e.clientY); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', e => { if (!this.arena) this.map ? this.map.pan(0, -e.deltaY * 0.5) : this.city.zoom(1 + e.deltaY * 0.001); }, { passive: true });
    document.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('keydown', e => { if (e.key === 'Escape') this.back(); });
  }
  tapCity(x, y) { const k = this.city.pick(x, y); if (!k) return; if (this.scr.placing) return this.scr.tryPlace(k); const s = this.s; if (!N.isInside(s, k)) return this.deny('Frozen ground. Raise the Emberheart to thaw it.'); this.sfx('tap'); if (s.tiles[k]) this.scr.building(k); else if (N.terrain(s, k) === 'forest') this.scr.forest(k); else if (N.canBuildAt(s, k)) this.scr.buildMenu(k); }
  goTo(go) { const [a, b] = (go || '').split(':'), S = this.scr; if (a === 'build') { const own = Object.keys(this.s.tiles).find(k => this.s.tiles[k].b === b); if (own) { this.city.focus(own, 18); S.building(own); } else S.place(b); } else ({ war: () => this.toMap(), ember: () => S.building('0,0'), cards: () => S.cards(), raid: () => this.toMap('raid'), night: () => this.toMap('night'), tech: () => S.tech(), edict: () => N.openEdict(this.s) ? S.edict() : S.building('0,0'), expedition: () => S.trips() })[a]?.(); }

  // ───────── scenes ─────────
  toMap(tab) { this.scr.closeAll(); this.scr.clearHud(); if (!this.map) { this.map = new WorldMap(this.stage, this.s); this.map.onChapter = () => this.scr.mapHud(); this.stage.setView(this.map); } A.music('story'); this.scr.mapHud(); if (tab) this.scr[tab](); }
  toCity() { this.scr.closeAll(); this.map = null; this.arena = null; this.stage.setView(this.city); A.music('city'); this.scr.hud(); this.city.sync(); this.scr.pump(); }
  async stageStart(i) { const st = STAGES[i]; this.scr.closeAll(); if (i === this.s.stage && st.pre) await this.story(st.pre); this.fight(W.stageBattle(this.s, i)); }
  fight(o) {
    this.persist(); this.scr.closeAll(); this.scr.clearHud(); this.setup = o; const b = new Battle(o), ai = o.ai ? [new AI(b, 1, o.ai.skill, o.seed + 5)] : []; const a = new Arena(this.stage, b, ai, o, this.s.banner, { event: (e, v) => this.bui.event(e, v) }); this.arena = a; this.stage.setView(a); A.music(o.mode === 'boss' || o.kind === 'night' ? 'boss' : 'battle'); this.bui.show(o, b, a);
  }
  async finish(b) {
    const o = this.setup, s = this.s, w = W.settle(s, o, b, Date.now()); this.persist(); A.music('story'); this.sfx(w.won || o.kind === 'night' ? 'win' : 'lose'); this.buzz('heavy'); await this.bui.result(o, w, b); this.bui.hide(); const st = STAGES[o.stage];
    if (o.kind === 'stage' && w.first) { if (st.post) await this.story(st.post); if (w.end) { this.toCity(); this.scr.clearHud(); this.city.cine = true; this.city.goal = { x: 0, z: 0, d: 27 }; await this.ending(); this.city.cine = false; this.city.goal = { x: 0, z: 0, d: 27 }; return this.toCity(); } }
    this.arena = null; if (o.kind === 'stage' && s.quest > 3) { this.map = null; this.toMap(); } else if (o.kind === 'raid') { this.map = null; this.toMap('raid'); } else this.toCity(); this.scr.refresh();
  }
  async ending() {
    const pick = await new Promise(r => { const e = el('div.story', el('div.say.narr', el('div', ENDING.ask, el('div.act', ...['sun', 'share'].map(k => el('button.btn.wide', { onclick: () => { e.remove(); r(k); } }, ENDING[k].t)))))); this.ui.append(e); }); this.s.ending = pick; this.persist(); this.sfx('age'); this.city.enter(); this.city.goal.d = 40; this.stage.set('flash', 0.6); this.city.celebrate(0, 0, true); this.city.fx.beam(0, 0, 'gold', { w: 3, h: 60, life: 5 }); await this.story(ENDING[pick].lines); await this.story(ENDING.coda);
  }
  /** Visual-novel style scene. Tap to finish a line, tap again for the next. */
  story(lines) {
    return new Promise(done => { let i = -1, tm, full = ''; const box = el('div.say'), who = el('div.who'), end = () => { clearInterval(tm); root.remove(); done(); }, root = el('div.story', { onclick: () => { if (tm) { clearInterval(tm); tm = 0; txt.textContent = full; } else next(); } }, who, box, el('button.btn.sm.slate.skip', { onclick: e => { e.stopPropagation(); end(); } }, 'Skip')); let txt, last;
      const next = () => { if (++i >= lines.length) return end(); const [k, t] = lines[i]; full = t; txt = el('span'); box.className = 'say' + (k ? '' : ' narr'); box.replaceChildren(...(k ? [el('h3', SPEAKERS[k])] : []), el('p', txt), el('span.nx', 'Tap to continue')); if (k !== last) who.replaceChildren(...(k ? [el('img', { src: art('bust_' + k), alt: '' })] : [])); who.style.display = k ? '' : 'none'; last = k; let n = 0; clearInterval(tm); tm = setInterval(() => { n += 2; txt.textContent = full.slice(0, n); if (n % 6 === 0) this.sfx('blip'); if (n >= full.length) { clearInterval(tm); tm = 0; } }, 28); };
      this.ui.append(root); next(); });
  }
  newDawn() { W.newDawn(this.s); this.scr.closeAll(); this.newCity(); this.sfx('age'); this.persist(); this.toCity(); this.story([['', 'The first Warden kept one winter. You have chosen another.'], ['aldric', 'Colder this time. Good thing we know the way.']]); }
}
