// Opponent brain. Plays by the same rules and the same Ember as the player; `skill` (0..1) sets how fast and how cleverly it reacts.
import { CARDS, HEROES } from '../data/cards.js';
import { rng } from '../core/rng.js';

const val = e => e.card ? CARDS[e.card].cost / (CARDS[e.card].u.count || 1) : e.hero ? 5 : e.boss ? 9 : 1;
export class AI {
  constructor(battle, side, skill = 0.5, seed = 9) { this.b = battle; this.side = side; this.skill = skill; this.r = rng(seed); this.t = 2 + (1 - skill) * 2; this.saveFor = 0; }
  step(dt) {
    if ((this.t -= dt) > 0) return; this.t = 0.45 + (1 - this.skill) * 2.1 + this.r() * 0.5;
    const b = this.b, S = b.sides[this.side], me = this.side, f = me ? -1 : 1; // f: my home direction on z
    if (S.heroState === 'out' && S.abilityT <= 0) { const h = b.ents.find(e => e.id === S.heroId); if (h && this.#near(h.x, h.z, 4, 1 - me).length >= (this.skill > 0.5 ? 2 : 1)) b.ability(me); }
    const foes = b.ents.filter(e => e.side !== me && e.hp > 0 && !e.permanent);
    const threats = foes.filter(e => e.z * f > -1.5).sort((a, c) => c.z * f - a.z * f);
    const mine = b.ents.filter(e => e.side === me && e.hp > 0 && !e.permanent);
    const hand = S.hand.map(id => CARDS[id]).filter(c => c.cost <= S.ember);
    const spell = this.#spell(hand, foes, mine, me, f); if (spell) return;
    const threatV = threats.reduce((s, e) => s + val(e) * (0.4 + 0.6 * e.hp / e.max), 0), defV = mine.filter(e => e.z * f > -2).reduce((s, e) => s + val(e), 0);
    if (threats.length && threatV > defV * 1.05) return this.#defend(hand, threats, S, f, me);
    const need = this.skill > 0.65 ? 8.3 : 6.8 + this.r() * 2, pushing = mine.some(e => e.z * f < 3 && e.max > 700);
    if (S.ember < (pushing ? 4.5 : need)) return;
    if (S.hero && S.heroState === 'ready' && S.ember >= HEROES[S.hero].cost + 1 && this.r() < 0.5) { const l = this.#lane(f, me); if (b.playHero(me, l, f * 6)) return; }
    const units = hand.filter(c => c.kind === 'unit'); if (!units.length) { const h = hand.find(c => c.kind === 'building'); if (h && S.ember > 9) b.play(me, h.id, this.r.range(-3, 3), f * 6); return; }
    const tank = units.filter(c => c.u.hp >= 640).sort((a, c) => c.u.hp - a.u.hp)[0], ranged = units.filter(c => c.u.range > 3)[0];
    const front = mine.filter(e => e.max > 600 && !e.isB).sort((a, c) => a.z * f - c.z * f)[0];
    if (front && ranged) return void b.play(me, ranged.id, this.#cx(front.x + this.r.range(-0.5, 0.5)), this.#cz(front.z * f + 2.5, f));
    const c = tank && (this.r() < 0.4 + this.skill * 0.5) ? tank : this.r.pick(units), x = this.#lane(f, me);
    b.play(me, c.id, x + this.r.range(-0.7, 0.7), c === tank && this.skill > 0.5 ? f * 8 : f * this.r.range(2.2, 5));
  }
  #cx(x) { return Math.max(-8, Math.min(8, x)); }
  #cz(z, f) { return f * Math.max(1.6, Math.min(12, z)); }
  #lane() { // press the weaker flank, sometimes the shrine
    const t = this.b.ents.filter(e => e.side !== this.side && e.type === 'outpost').sort((a, c) => a.hp - c.hp);
    if (this.b.shrineOwner !== this.side && this.r() < 0.25) return 0;
    if (!t.length) return this.r() < 0.5 ? -4 : 4; return (this.r() < 0.35 + this.skill * 0.5 ? t[0] : this.r.pick(t)).x;
  }
  #near(x, z, rad, side) { return this.b.ents.filter(e => e.side === side && e.hp > 0 && Math.hypot(e.x - x, e.z - z) < rad); }
  #spell(hand, foes, mine, me, f) {
    for (const c of hand) {
      if (c.kind !== 'spell') continue; const s = c.s;
      if (s.type === 'haste' || s.type === 'heal') {
        for (const m of mine) { const g = mine.filter(q => !q.isB && Math.hypot(q.x - m.x, q.z - m.z) < s.radius); const hurt = g.reduce((a, q) => a + (1 - q.hp / q.max) * val(q), 0), v = g.reduce((a, q) => a + val(q), 0); if (s.type === 'heal' ? hurt > 3.2 : v > 6 && g.some(q => q.state === 'attack')) return this.b.play(me, c.id, m.x, m.z); }
      } else for (const t of foes) {
        const g = foes.filter(q => Math.hypot(q.x - t.x, q.z - t.z) < s.radius), v = g.reduce((a, q) => a + val(q) * (s.type === 'volley' && q.max > 500 ? 0.3 : 1), 0);
        if (v >= c.cost * (1.25 - this.skill * 0.25)) { const lead = t.state === 'move' ? -Math.cos(t.dir) * -0.9 * this.skill : 0; return this.b.play(me, c.id, t.x, Math.max(-14, Math.min(14, t.z + lead))); }
      }
    }
    return false;
  }
  #defend(hand, threats, S, f, me) {
    const t = threats[0], swarm = threats.length >= 4, big = t.max > 900, x = this.#cx(t.x * 0.8), z = this.#cz(Math.max(t.z * f + 1.6, 3.2), f);
    const score = c => { if (c.kind === 'spell') return -9; const u = c.u; let s = 3 - Math.abs(c.cost - threats.reduce((a, e) => a + val(e), 0)) * 0.35; if (swarm && u.splash) s += 3; if (big && (u.count >= 3 || u.dmg / u.rate > 95)) s += 2.5; if (t.u?.targets === 'building' && c.kind === 'building') s += 3; if (u.targets === 'building') s -= 6; return s + this.r() * (2.4 - this.skill * 2); };
    const c = [...hand].sort((a, q) => score(q) - score(a))[0];
    if (c && c.kind !== 'spell' && this.b.play(me, c.id, c.kind === 'building' ? t.x * 0.4 : x, c.kind === 'building' ? f * 5.5 : c.u.range > 3 ? this.#cz(z * f + 2, f) : z)) return;
    if (S.hero && S.heroState === 'ready') this.b.playHero(me, x, z);
  }
}
