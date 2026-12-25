// A tireless bot plays the city to see how long each Emberheart level takes. npm-free, runs in seconds.
import * as N from '../src/core/nation.js'; import { BUILDINGS, TECHS } from '../src/data/nation.js';
const s = N.newGame(0); let now = 0, last = 1, stormCold = 0; s.stage = 30; const seen = {};
for (let t = 0; t < 3600 * 80 && !(N.emberLvl(s) >= 15); t += 5) {
  now += 5000; N.tick(s, 5, now); if (N.climate(s).cold) stormCold += 5; const R = N.rates(s);
  s.mode = N.isStorm(s) ? 'blaze' : 'steady'; if (!N.whyNotAge(s)) { N.advanceAge(s); console.log(`   age ${s.age} at ${(t / 3600).toFixed(1)}h`); }
  if (!s.research) for (const id in TECHS) if (!N.whyNotTech(s, id)) { N.research(s, id, now); break; }
  if (N.busy(s) < N.builders(s)) {
    const free = Object.keys(N.TERRAIN).filter(k => N.canBuildAt(s, k));
    if (free.length < 3) { const f = Object.keys(N.TERRAIN).find(k => N.isInside(s, k) && N.terrain(s, k) === 'forest'); if (f) N.clearForest(s, f); }
    const order = []; // a sensible human: fix what is red first, then grow the border, then everything else
    if (R.net.coal < 4) order.push('mine'); if (R.net.food < 4) order.push('farm'); if (N.jobs(s) > s.pop - 2) order.push('home'); if (N.count(s, 'lumber') < 1) order.push('lumber'); if (N.count(s, 'quarry') < 1) order.push('quarry');
    const lag = ['lumber', 'quarry', 'market', 'store', 'farm', 'mine', 'home'].filter(id => N.emberLvl(s) >= BUILDINGS[id].at && Object.values(s.tiles).some(t => t.b === id ? t.lvl < N.emberLvl(s) - 1 : 0)); order.push(...lag);
    order.push('ember', 'spire', 'colossus', 'library', 'forge', 'store', 'sanctum', 'lumber', 'quarry', 'market', 'home', 'mine', 'farm', 'tavern', 'barracks', 'range', 'tower', 'smith', 'well');
    for (const id of order) {
      const b = BUILDINGS[id], L = N.emberLvl(s); let act, cost;
      if (id !== 'ember' && L >= b.at && !(b.age > s.age) && N.count(s, id) < b.max(L) && free.length) { cost = N.costOf(id, 1); act = () => N.build(s, id, free.sort((x, y) => N.adjacency(s, y, id) - N.adjacency(s, x, id))[0], now); }
      else { const k = Object.keys(s.tiles).filter(k => s.tiles[k].b === id && !b.single && s.tiles[k].lvl < (id === 'ember' ? Math.min(15, s.age * 3) : L)).sort((x, y) => s.tiles[x].lvl - s.tiles[y].lvl)[0]; if (k) { cost = N.costOf(id, s.tiles[k].lvl + 1); act = () => N.upgrade(s, k, now); } }
      if (!act) continue; if (N.canPay(s, cost)) act(); else if (id !== 'ember' && Object.values(cost).some(v => v > N.storage(s))) continue; break;
    }
  }
  if (N.emberLvl(s) !== last) { last = N.emberLvl(s); console.log(`Ember ${last} at ${(t / 60).toFixed(0)}min  pop ${s.pop.toFixed(0)}/${N.popCap(s)} jobs ${N.jobs(s)} morale ${s.morale.toFixed(0)} inside ${N.climate(s).inside}° net`, Object.fromEntries(Object.entries(R.net).map(([k, v]) => [k, Math.round(v)]))); }
}
console.log('cold seconds', stormCold);
