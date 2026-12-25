// Plays thousands of AI-vs-AI duels with random decks and reports how much each card moves the win rate.
//   npm run balance -- 3000
import { Battle } from '../src/sim/battle.js'; import { AI } from '../src/sim/ai.js'; import { CARDS, HEROES } from '../src/data/cards.js'; import { rng } from '../src/core/rng.js';
const N = +process.argv[2] || 2000, r = rng(+process.argv[3] || 1), ids = Object.keys(CARDS), hs = Object.keys(HEROES), S = {}, H = {}; let len = 0, why = {}, first = 0;
const deck = () => { for (;;) { const d = r.shuffle(ids).slice(0, 8), n = k => d.filter(i => CARDS[i].kind === k).length, avg = d.reduce((a, i) => a + CARDS[i].cost, 0) / 8; if (n('spell') <= 3 && n('building') <= 2 && avg < 4.4) return d; } };
for (let i = 0; i < N; i++) {
  const A = deck(), B = deck(), ha = r.pick(hs), hb = r.pick(hs), b = new Battle({ mode: 'duel', seed: i + 1, player: { deck: A, hero: ha }, enemy: { deck: B, hero: hb } }), ai = [new AI(b, 0, 0.75, i), new AI(b, 1, 0.75, i + 5e5)];
  while (!b.over) { ai.forEach(a => a.step(0.05)); b.step(0.05); b.events.length = 0; }
  const w = b.over.winner; len += b.time; why[b.over.why] = (why[b.over.why] || 0) + 1; first += w === 0;
  A.forEach(c => { (S[c] ||= [0, 0])[0]++; S[c][1] += w === 0; }); B.forEach(c => { (S[c] ||= [0, 0])[0]++; S[c][1] += w === 1; });
  (H[ha] ||= [0, 0])[0]++; H[ha][1] += w === 0; (H[hb] ||= [0, 0])[0]++; H[hb][1] += w === 1;
}
const show = o => Object.entries(o).map(([k, [n, w]]) => [k, w / n * 100]).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join('  ');
console.log('cards  ', show(S)); console.log('heroes ', show(H)); console.log('avg length', (len / N).toFixed(0) + 's', why, 'side 0 wins', (first / N * 100).toFixed(1) + '%');
