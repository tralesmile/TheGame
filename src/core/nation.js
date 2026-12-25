// The nation simulation: economy, warmth, people, construction, research. Pure functions over a plain save object.
import { BUILDINGS, TECHS, EDICTS, AGES, BANNERS, HEAT_MODES, RES, MAX_LEVEL, emberCap, LEAGUES } from '../data/nation.js';
import { CARDS, HEROES, STARTER_DECK, MAX_CARD_LEVEL, upgradeCost } from '../data/cards.js';
import { rng } from './rng.js';

export const SAVE_VERSION = 1, DAY = 180, MAP_R = 6;
const FORAGE = { food: 6, wood: 12, stone: 6, coal: 6, gold: 3 };
const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const key = (q, r) => q + ',' + r, parse = k => k.split(',').map(Number);
export const hexDist = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
export const neighbors = (q, r) => DIRS.map(([a, b]) => [q + a, r + b]);

/** The home valley. Same land for everyone, so friends can compare layouts. */
export const TERRAIN = (() => {
  const t = {}, r = rng(20261), fixed = { '1,-2': 'rock', '2,-2': 'mountain', '-2,1': 'forest', '-2,2': 'forest', '-1,2': 'forest', '2,0': 'water', '3,-1': 'water', '3,0': 'water', '-1,-1': 'rock', '-1,-2': 'mountain', '-3,1': 'forest', '4,-1': 'water' };
  for (let q = -MAP_R; q <= MAP_R; q++) for (let s = -MAP_R; s <= MAP_R; s++) {
    const d = hexDist(q, s); if (d > MAP_R) continue; const k = key(q, s), v = r();
    t[k] = fixed[k] || (d <= 1 ? 'grass' : v < 0.24 ? 'forest' : v < 0.34 ? 'rock' : v < 0.42 ? 'mountain' : v < 0.48 ? 'water' : 'grass');
  }
  return t;
})();

export function newGame(now, o = {}) {
  const s = {
    v: SAVE_VERSION, created: now, last: now, name: o.name || 'Hearthold', banner: o.banner || 'blue', seed: (now % 1e9) | 0,
    res: { food: 160, wood: 260, stone: 120, coal: 90, gold: 80 }, sun: 30, valor: 0, age: 1, mode: 'steady', focus: null,
    tiles: { '0,0': { b: 'ember', lvl: 1 } }, cleared: {}, pop: 10, morale: 70, sick: 0, clock: 0, coalOut: false,
    storm: { at: 4 * DAY, until: 0, n: 0 }, edicts: {}, techs: {}, research: null, cards: {}, decks: [[...STARTER_DECK], [...STARTER_DECK], [...STARTER_DECK]], deck: 0, heroes: {}, hero: null,
    stage: 0, stars: {}, renown: 0, bestRenown: 0, leagueClaimed: 0, night: 0, dawn: 0, ending: null, expedition: null, event: null, eventT: 150, seenEvents: [],
    quest: 0, daily: null, streak: { day: null, n: 0 }, ach: {}, seen: {}, tut: 0,
    stats: { wins: 0, losses: 0, raids: 0, kills: 0, built: 0, upgrades: 0, spells: 0, heroUses: 0, storms: 0, gathered: 0, cardsUp: 0, chests: 0, events: 0, expeditions: 0, techs: 0 },
    set: { music: 0.6, sfx: 0.8, quality: 'auto', haptics: true, shake: true, notify: false, reduce: false },
  };
  for (const c of STARTER_DECK) s.cards[c] = { lvl: 1, shards: 0 };
  return s;
}

/** Adds up every bonus from banner, buildings, wonders, research, edicts, heroes and New Dawns. */
export function effects(s) {
  const e = { unitHp: 0, unitDmg: 0, speed: 0, tower: 0, spell: 0, regen: 0, startEmber: 0, hero: 0, all: 0, food: 0, wood: 0, stone: 0, coal: 0, gold: 0, morale: 0, cold: 0, heal: 0, research: 0, buildSpeed: 0, builders: 0, eat: 0, popMul: 0, coalUse: 0, cardCost: 0, expedition: 0 };
  const add = (o, m = 1) => { for (const k in o) e[k] = (e[k] || 0) + o[k] * m; };
  add(BANNERS[s.banner].eff);
  for (const t of Object.values(s.tiles)) { const b = BUILDINGS[t.b]; if (b.eff && t.lvl > 0) add(b.eff, b.single ? 1 : t.lvl); }
  for (const k in s.techs) add(TECHS[k].eff);
  for (const p of EDICTS) for (const c of [p.a, p.b]) if (s.edicts[p.at] === c.id) add(c.eff);
  for (const h in s.heroes) { const p = HEROES[h].passive; e[p.key] += p.v; }
  e.all += (s.age - 1) * 0.1 + s.dawn * 0.15; e.unitHp += s.dawn * 0.04; e.unitDmg += s.dawn * 0.04;
  return e;
}
export const emberLvl = s => s.tiles['0,0'].lvl;
/** Border radius in hexes: the Emberheart literally thaws your territory. */
export const heatRadius = s => Math.min(MAP_R, 1.6 + (emberLvl(s) - 1) * 0.36 + (s.dawn ? 0.4 : 0));
export const terrain = (s, k) => TERRAIN[k] === 'forest' && s.cleared[k] ? 'grass' : TERRAIN[k];
export const isInside = (s, k) => { const [q, r] = parse(k); return TERRAIN[k] !== undefined && hexDist(q, r) <= heatRadius(s) + 0.01; };
export const canBuildAt = (s, k) => isInside(s, k) && !s.tiles[k] && ['grass', 'rock'].includes(terrain(s, k));
export const count = (s, id) => Object.values(s.tiles).filter(t => t.b === id).length;
export const levelOf = (s, id) => Math.max(0, ...Object.values(s.tiles).filter(t => t.b === id).map(t => t.lvl));
export const adjacency = (s, k, id) => { const b = BUILDINGS[id]; if (!b.near) return 0; const [q, r] = parse(k); return neighbors(q, r).filter(([a, c]) => { const n = key(a, c), t = terrain(s, n); return b.near === 'home' ? s.tiles[n]?.b === 'home' : b.near === 'rock' ? t === 'rock' || t === 'mountain' : t === b.near; }).length; };

export function costOf(id, lvl) { // price of reaching `lvl`
  const b = BUILDINGS[id], g = b.grow || 1.56, o = {}; for (const k in b.cost) o[k] = Math.round(b.cost[k] * g ** (lvl - 1) / 5) * 5;
  if (id !== 'ember' && !b.single && lvl >= 4) o.stone = (o.stone || 0) + Math.round(30 * g ** (lvl - 2) / 5) * 5;
  if (id === 'ember' && lvl >= 5) o.coal = Math.round(30 * g ** (lvl - 1) / 5) * 5;
  if (lvl >= 7 && !b.single) o.gold = Math.round(12 * g ** (lvl - 2) / 5) * 5; return o;
}
export const timeOf = (s, id, lvl) => BUILDINGS[id].time * (BUILDINGS[id].single ? 1 : 1.62 ** (lvl - 1)) / (1 + effects(s).buildSpeed);
export const storage = s => Math.round(900 * 1.62 ** levelOf(s, 'store') * (1 + (emberLvl(s) - 1) * 0.12) / 10) * 10;
export const canPay = (s, c) => Object.entries(c).every(([k, v]) => (k === 'sun' || k === 'valor' ? s[k] : s.res[k]) >= v);
export const pay = (s, c) => { if (!canPay(s, c)) return false; for (const k in c) if (k === 'sun' || k === 'valor') s[k] -= c[k]; else s.res[k] -= c[k]; return true; };
export function gain(s, g) { const cap = storage(s); for (const k in g) if (k === 'sun' || k === 'valor') s[k] += g[k]; else if (RES.includes(k)) s.res[k] = Math.max(0, Math.min(Math.max(cap, s.res[k]), s.res[k] + g[k])); }

export function popCap(s) { const e = effects(s); return Math.floor((10 + (emberLvl(s) - 1) * 2 + Object.values(s.tiles).filter(t => t.b === 'home').reduce((a, t) => a + (t.lvl ? 6 + (t.lvl - 1) * 3 : 0), 0)) * (1 + e.popMul)); }
export const jobs = s => Object.values(s.tiles).reduce((a, t) => a + (BUILDINGS[t.b].jobs && t.lvl ? BUILDINGS[t.b].jobs + Math.floor((t.lvl - 1) * 1.15) : 0), 0);
export const isStorm = s => s.storm.until > s.clock;
export function climate(s) {
  const L = emberLvl(s), e = effects(s), m = HEAT_MODES[s.mode];
  const outside = -12 - (s.age - 1) * 5 - (isStorm(s) ? 22 + s.age * 2 : 0) - Math.cos(s.clock / DAY * Math.PI * 2) * 4 - s.dawn * 3;
  const heat = s.coalOut ? 4 : (26 + L * 2.2) * m.heat + e.cold, inside = outside + heat;
  return { outside: Math.round(outside), inside: Math.round(inside), cold: inside < 4, coal: (4 + L * 3.4) * m.coal * (1 + e.coalUse) * (isStorm(s) ? 1.3 : 1) };
}
/** Per-minute production of everything, after workers, morale, adjacency and bonuses. */
export function rates(s) {
  const e = effects(s), c = climate(s), hands = Math.min(1, Math.max(0, s.pop - s.sick) / Math.max(1, jobs(s))), mood = 0.55 + s.morale / 100 * 0.65, out = { food: 0, wood: 0, stone: 0, coal: 0, gold: 0 };
  for (const [k, t] of Object.entries(s.tiles)) { const b = BUILDINGS[t.b]; if (!b.makes || !t.lvl) continue; out[b.makes] += b.rate * 1.27 ** (t.lvl - 1) * (1 + adjacency(s, k, t.b) * 0.15) * (t.up ? 0.5 : 1); }
  for (const k in out) out[k] *= hands * mood * (1 + e.all + (e[k] || 0)) * (c.cold ? 0.6 : 1) * (s.focus ? (s.focus === k ? 1.5 : 0.85) : 1);
  for (const k in FORAGE) out[k] += FORAGE[k]; // someone is always out gathering, so a nation can never get stuck
  const eats = s.pop * 0.85 * (1 + e.eat); return { ...out, eats, burns: c.coal, hands, net: { food: out.food - eats, wood: out.wood, stone: out.stone, coal: out.coal - c.coal, gold: out.gold } };
}

// ───────── actions; each returns null on success or a sentence saying why not ─────────
export const builders = s => 1 + effects(s).builders;
export const busy = s => Object.values(s.tiles).filter(t => t.up).length;
export function whyNotBuild(s, id, k) {
  const b = BUILDINGS[id], L = emberLvl(s);
  if (L < b.at) return `Needs Emberheart level ${b.at}`; if (b.age && s.age < b.age) return `Needs the ${AGES[b.age - 1].name}`;
  if (count(s, id) >= b.max(L)) return b.max(L + 1) > b.max(L) || b.max(L + 3) > b.max(L) ? 'Raise the Emberheart to build another' : 'Only one can stand';
  if (k && !canBuildAt(s, k)) return 'You cannot build there'; if (busy(s) >= builders(s)) return 'Your builders are busy'; if (!canPay(s, costOf(id, 1))) return 'Not enough resources'; return null;
}
export function build(s, id, k, now) { const no = whyNotBuild(s, id, k); if (no) return no; pay(s, costOf(id, 1)); s.tiles[k] = { b: id, lvl: 0, up: { s: now, e: now + timeOf(s, id, 1) * 1000 } }; return null; }
export function whyNotUpgrade(s, k) {
  const t = s.tiles[k], b = BUILDINGS[t.b]; if (t.up) return 'Already under construction'; if (b.single || t.lvl >= MAX_LEVEL) return 'Complete';
  if (t.b === 'ember' && t.lvl >= emberCap(s.age)) return s.age < 5 ? `Advance to the ${AGES[s.age].name} first` : 'Complete'; if (t.b !== 'ember' && t.lvl >= emberLvl(s)) return 'Raise the Emberheart first';
  if (busy(s) >= builders(s)) return 'Your builders are busy'; if (!canPay(s, costOf(t.b, t.lvl + 1))) return 'Not enough resources'; return null;
}
export function upgrade(s, k, now) { const no = whyNotUpgrade(s, k); if (no) return no; const t = s.tiles[k]; pay(s, costOf(t.b, t.lvl + 1)); t.up = { s: now, e: now + timeOf(s, t.b, t.lvl + 1) * 1000 }; return null; }
export const rushCost = ms => ms <= 20000 ? 0 : Math.max(1, Math.ceil((ms - 20000) / 60000 * 1.5));
export function rush(s, o, now) { const c = rushCost(o.e - now); if (s.sun < c) return 'Not enough Sunshards'; s.sun -= c; o.e = now; return null; }
export function demolish(s, k) { const t = s.tiles[k]; if (!t || t.b === 'ember') return 'The Emberheart stays'; const c = costOf(t.b, Math.max(1, t.lvl)); const g = {}; for (const r in c) g[r] = Math.round(c[r] * 0.5); delete s.tiles[k]; gain(s, g); return null; }
export function move(s, from, to) { if (!canBuildAt(s, to)) return 'You cannot build there'; if (from === '0,0') return 'The Emberheart stays'; s.tiles[to] = s.tiles[from]; delete s.tiles[from]; return null; }
export function clearForest(s, k) { if (terrain(s, k) !== 'forest' || !isInside(s, k)) return 'Nothing to clear'; s.cleared[k] = 1; gain(s, { wood: 60 + emberLvl(s) * 25 }); return null; }
export function whyNotAge(s) { const a = AGES[s.age]; if (!a) return 'The final age'; if (emberLvl(s) < a.need.ember) return `Raise the Emberheart to level ${a.need.ember}`; if (s.stage < a.need.stage && !s.dawn) return `Win campaign battle ${a.need.stage}`; if (!canPay(s, a.cost)) return 'Not enough resources'; return null; }
export function advanceAge(s) { const no = whyNotAge(s); if (no) return no; pay(s, AGES[s.age].cost); s.age++; s.sun += 20 * s.age; s.morale = Math.min(100, s.morale + 20); return null; }
export function whyNotTech(s, id) { const t = TECHS[id]; if (s.techs[id]) return 'Known'; if (s.research) return 'Research in progress'; if (!levelOf(s, 'sanctum')) return 'Build the Sanctum first'; if (t.req && !s.techs[t.req]) return `Needs ${TECHS[t.req].name}`; if (emberLvl(s) < t.at) return `Needs Emberheart level ${t.at}`; if (!canPay(s, t.cost)) return 'Not enough resources'; return null; }
export const techTime = (s, id) => TECHS[id].time / (1 + effects(s).research);
export function research(s, id, now) { const no = whyNotTech(s, id); if (no) return no; pay(s, TECHS[id].cost); s.research = { id, s: now, e: now + techTime(s, id) * 1000 }; return null; }
export const openEdict = s => EDICTS.find(p => emberLvl(s) >= p.at && !s.edicts[p.at]);
export function cardUp(s, id) { const c = s.cards[id], u = cardCost(s, id); if (!c) return 'Locked'; if (c.lvl >= MAX_CARD_LEVEL) return 'Max level'; if (c.shards < u.shards) return 'Not enough shards'; if (s.res.gold < u.gold) return 'Not enough gold'; c.shards -= u.shards; s.res.gold -= u.gold; c.lvl++; s.stats.cardsUp++; return null; }
export const cardCost = (s, id) => { const u = upgradeCost(CARDS[id], s.cards[id]?.lvl || 1); return { shards: u.shards, gold: Math.round(u.gold * (1 - Math.min(0.4, effects(s).cardCost)) / 5) * 5 }; };
export const heroCost = lvl => ({ valor: Math.round(8 * 1.5 ** (lvl - 1)), gold: Math.round(90 * 1.6 ** (lvl - 1) / 10) * 10 });
export function heroUp(s, id) { const h = s.heroes[id]; if (!h) return 'Not recruited'; if (h.lvl >= MAX_CARD_LEVEL) return 'Max level'; if (!pay(s, heroCost(h.lvl))) return 'Not enough Valor or gold'; h.lvl++; return null; }
export function unlockCard(s, id) { if (s.cards[id]) { s.cards[id].shards += 20; return false; } s.cards[id] = { lvl: Math.max(1, Math.floor(avgLevel(s))), shards: 0 }; return true; }
export const avgLevel = s => { const d = s.decks[s.deck]; return d.reduce((a, c) => a + (s.cards[c]?.lvl || 1), 0) / d.length; };
export const league = r => [...LEAGUES].reverse().find(l => r >= l.at);
/** What the city sends to the battlefield. */
export function loadout(s) {
  const e = effects(s), levels = {}; for (const c in s.cards) levels[c] = s.cards[c].lvl;
  return { deck: [...s.decks[s.deck]], levels, hero: s.hero, heroLevel: (s.heroes[s.hero]?.lvl || 1) + e.hero, tower: Math.max(1, emberLvl(s)), startEmber: 5 + e.startEmber, mods: { hp: e.unitHp, dmg: e.unitDmg, speed: e.speed, tower: e.tower, spell: e.spell, regen: e.regen } };
}
export const power = s => { const l = loadout(s), d = l.deck.reduce((a, c) => a + 40 * 1.09 ** ((l.levels[c] || 1) - 1), 0); return Math.round((d * (1 + l.mods.hp) * (1 + l.mods.dmg) + 120 * 1.09 ** (l.tower - 1) * (1 + l.mods.tower) + (l.hero ? 90 * 1.09 ** (l.heroLevel - 1) : 0)) * 2 + Object.keys(s.tiles).length * 4); };

/** Advance the nation by dt seconds of city time. `now` settles timers. Returns things worth telling the player. */
export function tick(s, dt, now, offline = false) {
  const news = [];
  for (const [k, t] of Object.entries(s.tiles)) if (t.up && t.up.e <= now) { t.lvl++; delete t.up; if (t.lvl === 1) s.stats.built++; else s.stats.upgrades++; news.push({ type: 'built', k, b: t.b, lvl: t.lvl }); }
  if (s.research && s.research.e <= now) { s.techs[s.research.id] = 1; s.stats.techs++; news.push({ type: 'tech', id: s.research.id }); s.research = null; }
  const R = rates(s), cap = storage(s), m = dt / 60;
  for (const r of RES) { const d = R.net[r] * m; if (d > 0) { const a = Math.max(0, Math.min(d, cap - s.res[r])); s.res[r] += a; s.stats.gathered += a; } else s.res[r] = Math.max(0, s.res[r] + d); }
  const out = s.res.coal <= 0 && R.net.coal < 0; if (out && !s.coalOut) news.push({ type: 'coalOut' }); s.coalOut = out ? true : s.res.coal > 5 ? false : s.coalOut;
  const c = climate(s), e = effects(s), hungry = s.res.food <= 0 && R.net.food < 0;
  let want = 62 + e.morale + (c.cold ? -25 : c.inside > 14 ? 8 : 0) + (hungry ? -30 : 6) - (s.sick / Math.max(1, s.pop)) * 30; want = Math.max(5, Math.min(100, want));
  s.morale += (want - s.morale) * Math.min(1, dt / 50);
  if (offline) return news;
  s.sick = Math.max(0, Math.min(s.pop * 0.6, s.sick + ((c.cold ? 0.05 * s.pop : 0) + (hungry ? 0.03 * s.pop : 0) - (c.cold ? 0 : 0.6 * (1 + e.heal))) * m * 2));
  const pc = popCap(s); if (s.pop < pc && !hungry && !c.cold) s.pop = Math.min(pc, s.pop + (1.2 + pc * 0.12) * m * (0.4 + s.morale / 100)); else if (s.pop > pc) s.pop = Math.max(pc, s.pop - 2 * m);
  if ((c.cold || hungry) && s.sick > s.pop * 0.4 && s.pop > 8) s.pop -= 0.6 * m; // people leave a frozen town; the town never dies
  const was = s.clock; s.clock += dt;
  if (Math.floor(was / DAY) !== Math.floor(s.clock / DAY)) news.push({ type: 'day', n: Math.floor(s.clock / DAY) + 1 });
  if (was < s.storm.at - 40 && s.clock >= s.storm.at - 40) news.push({ type: 'stormSoon' });
  if (was < s.storm.at && s.clock >= s.storm.at) { s.storm.until = s.clock + 60; news.push({ type: 'storm' }); }
  if (s.storm.until && was < s.storm.until && s.clock >= s.storm.until) { s.storm.n++; s.stats.storms++; s.storm.until = 0; s.storm.at = s.clock + DAY * 4; const g = { sun: 4 + s.age * 2, valor: 3 + s.age * 2 }; gain(s, g); news.push({ type: 'stormEnd', g }); }
  return news;
}
/** Time away: capped, calm weather, nobody gets hurt. */
export function offline(s, now) {
  const sec = Math.max(0, (now - s.last) / 1000), used = Math.min(sec, 12 * 3600), before = { ...s.res }, news = [];
  let left = used, t = s.last; while (left > 0) { const d = Math.min(60, left); t += d * 1000; news.push(...tick(s, d, t, true)); left -= d; }
  news.push(...tick(s, 0.001, now, true)); s.res.food = Math.max(s.res.food, Math.min(before.food, 40)); s.res.coal = Math.max(s.res.coal, Math.min(before.coal, 40)); s.coalOut = s.res.coal <= 0;
  s.last = now; const got = {}; for (const r of RES) got[r] = Math.round(s.res[r] - before[r]); return { sec, used, got, news };
}
/** The market swaps a tenth of your storehouse at a time. */
export const tradeRate = s => Math.min(0.8, 0.5 + levelOf(s, 'market') * 0.02);
export function trade(s, a, b) { if (!levelOf(s, 'market')) return 'Build a Market first'; const n = Math.min(s.res[a], Math.round(storage(s) * 0.1)); if (n < 10) return 'Not enough to trade'; s.res[a] -= n; gain(s, { [b]: Math.round(n * tradeRate(s)) }); return null; }
