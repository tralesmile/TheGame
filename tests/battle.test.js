import test from 'node:test'; import assert from 'node:assert/strict';
import { Battle } from '../src/sim/battle.js'; import { AI } from '../src/sim/ai.js'; import { CARDS, STARTER_DECK, HEROES, BOSSES } from '../src/data/cards.js';
const run = (b, ais = [], max = 400) => { while (!b.over && b.time < max) { ais.forEach(a => a.step(0.05)); b.step(0.05); b.drain(); } return b; };
const duel = (seed, o = {}) => { const b = new Battle({ mode: 'duel', seed, player: { deck: STARTER_DECK, hero: 'aldric', ...o.player }, enemy: { deck: STARTER_DECK, hero: 'brynja', ...o.enemy } }); return [b, [new AI(b, 0, o.s0 ?? 0.6, seed + 1), new AI(b, 1, o.s1 ?? 0.6, seed + 2)]]; };

test('duels always finish inside the clock, with no NaN and nobody off the map', () => {
  for (let s = 1; s <= 25; s++) { const [b, ai] = duel(s); while (!b.over) { ai.forEach(a => a.step(0.05)); b.step(0.05); b.drain(); for (const e of b.ents) { assert.ok(Number.isFinite(e.x + e.z + e.hp), 'finite'); assert.ok(Math.abs(e.x) <= 9 && Math.abs(e.z) <= 15); } assert.ok(b.time < 201); } }
});
test('the same seed replays the same battle', () => { const r = () => { const [b, ai] = duel(42); run(b, ai); return [b.over.winner, b.time.toFixed(2), b.stats.kills]; }; assert.deepEqual(r(), r()); });
test('ember is spent, capped at 10, and cards cycle', () => {
  const [b] = duel(3); const id = b.sides[0].hand.find(c => CARDS[c].kind === 'unit' && CARDS[c].cost <= 5); assert.ok(b.play(0, id, 0, 6)); assert.ok(!b.sides[0].hand.includes(id)); assert.equal(b.sides[0].queue.at(-1), id);
  for (let i = 0; i < 1200; i++) b.step(0.05); assert.ok(b.sides[0].ember <= 10);
});
test('units may only be deployed on your own land; spells go anywhere', () => { const [b] = duel(4); assert.equal(b.legal(0, 'militia', 5, -5), false); assert.equal(b.legal(0, 'volley', 5, -5), true); assert.equal(b.legal(0, 'militia', 5, 5), true); b.ents.find(e => e.side === 1 && e.type === 'outpost' && e.x > 0).hp = 0; b.ents = b.ents.filter(e => e.hp > 0); assert.equal(b.legal(0, 'militia', 5, -5), true); assert.equal(b.legal(0, 'militia', -5, -5), false); });
test('units never wade through the river outside a bridge', () => { const [b, ai] = duel(8); while (!b.over) { ai.forEach(a => a.step(0.05)); b.step(0.05); b.drain(); for (const e of b.ents) if (!e.isB && Math.abs(e.z) < 0.6 && !e.kx) assert.ok(Math.min(...[-5.5, 0, 5.5].map(x => Math.abs(e.x - x))) < 2.6, `unit at ${e.x},${e.z}`); } });
test('every card and every hero ability works', () => {
  for (const id of Object.keys(CARDS)) { const b = new Battle({ mode: 'duel', seed: 5, player: { deck: [id, ...STARTER_DECK.filter(c => c !== id)].slice(0, 8) }, enemy: { deck: STARTER_DECK } }); b.sides[0].hand[0] = id; b.sides[0].ember = 10; const en = new AI(b, 1, 0.5, 3); const c = CARDS[id]; assert.ok(b.play(0, id, 5, c.kind === 'spell' ? -9 : 3), id); for (let i = 0; i < 700 && !b.over; i++) { en.step(0.05); b.step(0.05); } if (c.kind === 'unit' && c.u.targets !== 'x') assert.ok(b.stats.dmg > 0, id + ' never dealt damage'); }
  for (const h of Object.keys(HEROES)) { const [b] = duel(6, { player: { hero: h } }); b.sides[0].ember = 10; assert.ok(b.playHero(0, 5, 3), h); for (let i = 0; i < 90; i++) b.step(0.05); assert.ok(b.ability(0), h + ' ability'); assert.ok(!b.ability(0), 'on cooldown'); }
});
test('boss fights and horde waves resolve', () => {
  for (const k of Object.keys(BOSSES)) { const b = new Battle({ mode: 'boss', boss: k, seed: 7, player: { deck: STARTER_DECK, hero: 'aldric' }, enemy: { deck: STARTER_DECK, regen: 0.4 } }); run(b, [new AI(b, 0, 0.7, 1), new AI(b, 1, 0.4, 2)]); assert.ok(b.over, k); }
  const w = [[{ id: 'thralls', lvl: 1 }], [{ id: 'thralls', lvl: 1 }, { id: 'reaver', lvl: 1 }]]; const b = new Battle({ mode: 'horde', seed: 2, waves: w, player: { deck: STARTER_DECK } }); run(b, [new AI(b, 0, 0.7, 1)]); assert.equal(b.over.winner, 0);
});
