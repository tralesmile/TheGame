// Turns campaign stages, raids, the Long Night and friend duels into battle setups, and battle results into rewards.
import { STAGES } from '../data/story.js'; import { CARDS, HEROES, STARTER_DECK, RARITY } from '../data/cards.js'; import { MUTATORS, LEAGUES, BANNERS } from '../data/nation.js';
import { loadout, unlockCard, gain, rates, league, emberLvl, avgLevel } from './nation.js'; import { rng, hash } from './rng.js';

const lv = (deck, l) => Object.fromEntries(deck.map(c => [c, l]));
export const weekOf = now => Math.floor((now / 864e5 + 3) / 7);
export const mutator = now => MUTATORS[weekOf(now) % MUTATORS.length];
/** Recommended card level for a campaign stage. */
export const stageLevel = (i, dawn = 0) => Math.max(1, Math.round(1 + i * 0.36 + dawn * 5));

function waves(n, i, lvl, seed, boss) {
  const r = rng(seed), pool = [['thralls', 1], ['militia', 1], ['bonearchers', 2], ['reaver', 2.2], ['berserker', 2.4], ['nightblade', 2], ['frostcaller', 2.6], ['necromancer', 3.4], ['pyromancer', 3.4], ['giant', 5]].filter((p, k) => k < 3 + i / 3), out = [];
  for (let w = 0; w < n; w++) { let b = (2 + w * 0.95 + i * 0.09 + (w === n - 1 ? 3 : 0)) * (i < 3 ? 0.8 : 1.25 + i * 0.012); const q = []; while (b > 0.6 && q.length < 22) { const o = pool.filter(p => p[1] <= b + 0.4), [id, c] = r.pick(o.length ? o : pool.slice(0, 1)); q.push({ id, lvl, lane: r.int(0, 2), gap: r.range(0.5, 1.25) }); b -= c; } if (boss && w === n - 1) q.unshift({ boss, lvl }); out.push(q); }
  return out;
}
export function stageBattle(s, i, seed = (Math.random() * 1e9) | 0) {
  const st = STAGES[i], lvl = stageLevel(i, s.dawn), k = i / 29, me = loadout(s), deck = st.deck === 'player' ? me.deck : st.deck || STARTER_DECK, skill = Math.min(1, 0.15 + k * 0.85 + s.dawn * 0.15);
  const bossHero = ['', '', '', '', 'aldric'][st.ch];
  const enemy = { deck, levels: lv(deck, lvl), tower: Math.max(1, Math.round(lvl * 0.95)), regen: i === 0 ? 0.55 : (st.mode === 'boss' ? 0.2 + k * 0.1 : 0.84 + k * 0.42), hero: st.mode === 'duel' && bossHero || null, heroLevel: lvl, startEmber: 4 };
  return { mode: st.mode, seed, gale: st.gale || 0, player: me, enemy, boss: st.boss, bossLevel: lvl, waves: st.waves ? waves(st.waves, i, lvl, hash(st.name)) : undefined, ai: st.mode === 'horde' ? null : { skill }, title: st.name, kind: 'stage', stage: i, ch: st.ch };
}
export const endlessWave = (seed, base) => n => { const lvl = Math.round(base + n * 0.7), q = waves(n % 5 === 0 ? 5 : Math.min(16, 1 + n), 4 + n * 2, lvl, seed + n * 31).at(-1); if (n % 5 === 0) q.unshift({ boss: ['grimjaw', 'matron', 'varn', 'colossus', 'hollowking'][(n / 5 - 1) % 5], lvl: Math.max(1, lvl - 3) }); return q; };
export const nightBattle = (s, seed = (Math.random() * 1e9) | 0) => ({ mode: 'endless', seed, player: loadout(s), enemy: {}, waveGen: endlessWave(seed, Math.max(1, avgLevel(s) - 1)), title: 'The Long Night', kind: 'night', ch: 4 });

const NAMES = ['Oren', 'Isolde', 'Tamsin', 'Brecht', 'Maelis', 'Corvin', 'Ysolde', 'Hadrik', 'Petra', 'Lucan', 'Senna', 'Dagny', 'Emeric', 'Thora', 'Kasimir', 'Wren'], TOWNS = ['Coldwater', 'Last Lantern', 'Hollowell', 'Grimsby Rise', 'Sable Ford', 'Winterhold', 'Emberwick', 'Stagmoor', 'Northmark', 'Quietus', 'Brass Hill', 'Thornmere'];
/** Rival nations near your renown. They are computer-led, and the game says so. */
export function rivals(s, now) {
  const r = rng(hash(`${s.seed}:${s.stats.raids}:${Math.floor(now / 6e5)}`));
  return [0, 1, 2].map(i => {
    const diff = [-1, 0, 1.4][i], renown = Math.max(0, Math.round(s.renown + diff * 55 + r.range(-15, 15))), lvl = Math.max(1, Math.round(avgLevel(s) + diff * 0.7 + s.renown / 1500));
    const pool = Object.values(CARDS).filter(c => c.age <= Math.min(5, 1 + Math.ceil(lvl / 2.4))), deck = []; const pick = f => { const o = pool.filter(c => f(c) && !deck.includes(c.id)); if (o.length) deck.push(r.pick(o).id); };
    pick(c => c.kind === 'spell'); pick(c => c.kind === 'building'); pick(c => c.kind === 'unit' && c.u.hp > 600); pick(c => c.kind === 'unit' && c.u.range > 3); pick(c => c.kind === 'unit' && c.u.count > 1); while (deck.length < 8) pick(c => c.kind === 'unit' || deck.filter(d => CARDS[d].kind === 'spell').length < 2);
    return { id: i, name: r.pick(NAMES), town: r.pick(TOWNS), banner: r.pick(Object.keys(BANNERS)), renown, lvl, deck, hero: renown > 120 || lvl > 2 ? r.pick(Object.keys(HEROES)) : null, skill: Math.max(0.15, Math.min(0.98, 0.3 + renown / 2600 + diff * 0.08)), win: [18, 28, 42][i], lose: [16, 14, 10][i] };
  });
}
export function raidBattle(s, o, now, seed = (Math.random() * 1e9) | 0) {
  const m = mutator(now), me = loadout(s); for (const k in m.mods) me.mods[k] = (me.mods[k] || 0) + m.mods[k];
  return { mode: 'duel', seed, gale: m.gale || 0, player: me, enemy: { deck: o.deck, levels: lv(o.deck, o.lvl), tower: o.lvl, hero: o.hero, heroLevel: o.lvl, regen: 1, mods: { ...m.mods } }, ai: { skill: o.skill }, title: `Raid on ${o.town}`, kind: 'raid', rival: o, banner: o.banner, ch: hash(o.town) % 5 };
}

// ───────── Friend duels: a short code carries your deck, no server required ─────────
const IDS = Object.keys(CARDS), HS = Object.keys(HEROES), sum = a => a.reduce((x, y) => (x * 31 + y) % 251, 7);
export function duelCode(s) {
  const l = loadout(s), a = [1, ...l.deck.flatMap(c => [IDS.indexOf(c), l.levels[c]]), HS.indexOf(l.hero) + 1, l.heroLevel, l.tower, Object.keys(BANNERS).indexOf(s.banner), Math.min(200, Math.round(l.mods.hp * 100)), Math.min(200, Math.round(l.mods.dmg * 100))], n = [...new TextEncoder().encode(s.name.slice(0, 16))];
  const b = [...a, n.length, ...n]; b.push(sum(b)); return 'EMBER-' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function readCode(code) {
  try {
    const b = [...atob(String(code).trim().replace(/^EMBER-/i, '').replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)), chk = b.pop(); if (chk !== sum(b) || b[0] !== 1) return null;
    const deck = [], levels = {}; for (let i = 0; i < 8; i++) { const id = IDS[b[1 + i * 2]]; if (!id) return null; deck.push(id); levels[id] = Math.max(1, Math.min(15, b[2 + i * 2])); } if (new Set(deck).size !== 8) return null;
    const [h, hl, tower, bn, hp, dmg, len] = b.slice(17, 24); return { deck, levels, hero: HS[h - 1] || null, heroLevel: Math.min(16, hl), tower: Math.max(1, Math.min(15, tower)), banner: Object.keys(BANNERS)[bn] || 'blue', mods: { hp: Math.min(hp, 200) / 100, dmg: Math.min(dmg, 200) / 100 }, name: new TextDecoder().decode(new Uint8Array(b.slice(24, 24 + Math.min(16, len)))) };
  } catch { return null; }
}
export const friendBattle = (s, f, seed = (Math.random() * 1e9) | 0) => ({ mode: 'duel', seed, player: loadout(s), enemy: { ...f, regen: 1 }, ai: { skill: 0.85 }, title: `Duel: ${f.name}`, kind: 'friend', rival: f, banner: f.banner, ch: 1 });

// ───────── rewards: always the same rules, always shown in full ─────────
export function shardDrop(s, total, r) {
  const own = Object.keys(s.cards), out = {}, picks = r.shuffle(own).sort((a, b) => (s.decks[s.deck].includes(b) - s.decks[s.deck].includes(a)) * (r() < 0.6 ? 1 : 0)).slice(0, Math.min(4, 2 + Math.floor(total / 14)));
  for (const c of picks) out[c] = Math.max(1, Math.round(total / picks.length * RARITY[CARDS[c].rarity].shards * r.range(0.8, 1.2))); return out;
}
export function grant(s, w) { gain(s, w.res || {}); if (w.sun) s.sun += w.sun; if (w.valor) s.valor += w.valor; for (const c in w.shards || {}) if (s.cards[c]) s.cards[c].shards += w.shards[c]; if (w.card) w.newCard = unlockCard(s, w.card); if (w.hero && !s.heroes[w.hero]) { s.heroes[w.hero] = { lvl: Math.max(1, Math.round(avgLevel(s) * 0.7)) }; s.hero ||= w.hero; } return w; }
export function settle(s, o, b, now) {
  const won = b.over?.winner === 0, st = b.stats, r = rng(b.seed ^ 0x5bd1), w = { won, res: {}, shards: {}, sun: 0, valor: 0, flames: b.flames[0] };
  s.stats.kills += st.kills; s.stats.spells += st.spells; s.stats.heroUses += st.heroUses; if (o.kind !== 'night') s.stats[won ? 'wins' : 'losses']++;
  if (o.kind === 'stage') {
    const i = o.stage, first = i >= s.stage, stars = won ? Math.max(1, 3 - st.towersLost) : 0, base = 60 * 1.21 ** i; w.stars = stars;
    if (won) { w.res = { gold: Math.round(base * (first ? 1 : 0.3)), food: Math.round(base * (first ? 1.3 : 0.35)), stone: Math.round(base * (first ? 0.8 : 0.2)) }; w.shards = shardDrop(s, (8 + i * 1.3) * (first ? 1.6 : 0.7), r); w.valor = first ? 6 + i : 2 + Math.floor(i / 5); const newStars = Math.max(0, stars - (s.stars[i] || 0)); w.sun = (first ? 5 : 0) + newStars * 3; s.stars[i] = Math.max(s.stars[i] || 0, stars);
      if (first) { const g = STAGES[i].give || {}; w.card = g.card; w.hero = g.hero; w.valor += g.valor || 0; w.sun += g.sun || 0; w.end = g.end; w.first = true; s.stage = i + 1; } }
    else { w.res = { gold: Math.round(base * 0.15) }; w.shards = shardDrop(s, 4 + i * 0.3, r); w.valor = 1; }
  } else if (o.kind === 'raid') {
    s.stats.raids++; const R = rates(s), m = won ? 9 : 2; w.res = { gold: Math.round(R.gold * m + 30), wood: Math.round(R.wood * m + 25), stone: Math.round(R.stone * m + 15), food: Math.round(R.food * m) }; w.shards = shardDrop(s, (won ? 14 : 4) + o.rival.lvl * (won ? 2.6 : 0.6), r); w.valor = won ? 4 + Math.floor(o.rival.lvl / 2) : 1; const before = s.renown;
    s.renown = Math.max(league(s.renown).at, s.renown + (won ? o.rival.win : -o.rival.lose)); w.renown = s.renown - before; // you never fall out of a league you reached
    if (s.renown > s.bestRenown) s.bestRenown = s.renown; const L = league(s.bestRenown); if (L.i > s.leagueClaimed) { w.league = L; w.sun += 25 * L.i; w.valor += 10 * L.i; s.leagueClaimed = L.i; }
  } else if (o.kind === 'night') {
    const n = Math.max(0, b.wave - 1); w.wave = n; w.best = n > s.night; w.shards = n ? shardDrop(s, n * 3.2 + avgLevel(s), r) : {}; w.valor = Math.floor(n * 1.3); w.sun = w.best ? (n - s.night) * 2 : 0; w.res = { gold: Math.round(rates(s).gold * n * 0.8) }; s.night = Math.max(s.night, n);
  } else if (won) w.valor = 3;
  return grant(s, w);
}
export function newDawn(s) { s.dawn++; s.stage = 0; s.stars = {}; s.age = 1; s.tiles = { '0,0': { b: 'ember', lvl: 1 } }; s.cleared = {}; s.techs = {}; s.edicts = {}; s.research = null; s.res = { food: 400, wood: 600, stone: 300, coal: 300, gold: 300 }; s.pop = 14; s.morale = 80; s.sick = 0; s.storm = { at: s.clock + 720, until: 0, n: 0 }; s.quest = 0; s.ending = null; s.expedition = null; s.event = null; }
