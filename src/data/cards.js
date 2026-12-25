// Every battle card in the game. Pure data: the simulation, the UI and the art renderer all read this.
// Stats are level 1; each level multiplies hp/damage by LEVEL_GROWTH.
export const LEVEL_GROWTH = 1.09;
export const MAX_CARD_LEVEL = 15;
export const RARITY = {
  common: { name: 'Common', color: '#8fb4c9', shards: 1, order: 0 },
  rare: { name: 'Rare', color: '#ff9a3d', shards: 0.6, order: 1 },
  epic: { name: 'Epic', color: '#c66bff', shards: 0.32, order: 2 },
  legendary: { name: 'Legendary', color: '#ffd84a', shards: 0.12, order: 3 },
};

export const CARDS = {
  militia: { name: 'Hearth Militia', kind: 'unit', cost: 2, rarity: 'common', age: 1, desc: 'Three quick villagers with knives. Cheap, brave, flammable.',
    u: { model: 'rogue', show: ['Knife'], atk: 'Dualwield_Melee_Attack_Slice', count: 3, hp: 120, dmg: 34, rate: 0.9, range: 0.7, speed: 1.9, scale: 0.8 } },
  shieldguard: { name: 'Shieldguard', kind: 'unit', cost: 3, rarity: 'common', age: 1, desc: 'Sturdy front line. His shield blocks 40% of arrow and spell-bolt damage.',
    u: { model: 'knight', show: ['1H_Sword', 'Badge_Shield'], atk: '1H_Melee_Attack_Slice_Diagonal', count: 1, hp: 820, dmg: 78, rate: 1.2, range: 0.8, speed: 1.35, scale: 1, projArmor: 0.4 } },
  archers: { name: 'Ember Archers', kind: 'unit', cost: 3, rarity: 'common', age: 1, desc: 'A pair of crossbows with burning bolts.',
    u: { model: 'rogue_hooded', show: ['1H_Crossbow'], atk: '1H_Ranged_Shoot', count: 2, hp: 165, dmg: 50, rate: 1.1, range: 5.4, speed: 1.35, scale: 0.88, proj: 'bolt' } },
  volley: { name: 'Arrow Volley', kind: 'spell', cost: 3, rarity: 'common', age: 1, desc: 'Darkens the sky. Clears swarms anywhere on the field.',
    s: { type: 'volley', radius: 2.7, dmg: 190, tower: 0.32, delay: 0.7 } },
  watchtower: { name: 'Watchtower', kind: 'building', cost: 4, rarity: 'common', age: 1, desc: 'Fast-firing tower. Stands for 30 seconds and draws giants away.',
    u: { building: 'tower_A', hp: 960, dmg: 62, rate: 0.8, range: 6.2, life: 30, proj: 'bolt', radius: 0.8, scale: 1.25 } },
  berserker: { name: 'Berserker', kind: 'unit', cost: 4, rarity: 'rare', age: 1, desc: 'Cleaves everything around him. Attacks faster below half health.',
    u: { model: 'barbarian', show: ['2H_Axe'], atk: '2H_Melee_Attack_Spin', count: 1, hp: 760, dmg: 112, rate: 1.35, range: 0.9, splash: 1.5, speed: 1.5, scale: 1.05, frenzy: 0.6 } },
  thralls: { name: 'Bone Thralls', kind: 'unit', cost: 3, rarity: 'common', age: 1, desc: 'Five freed skeletons, still a little confused, very eager.',
    u: { model: 'skeleton_minion', atk: '1H_Melee_Attack_Chop', count: 5, hp: 88, dmg: 38, rate: 0.95, range: 0.6, speed: 1.9, scale: 0.75 } },
  warcry: { name: 'War Horn', kind: 'spell', cost: 2, rarity: 'rare', age: 1, desc: 'Allies in the circle move and attack 35% faster for 6 seconds.',
    s: { type: 'haste', radius: 3.4, dur: 6, mul: 1.35 } },

  frostcaller: { name: 'Frostcaller', kind: 'unit', cost: 4, rarity: 'rare', age: 2, desc: 'Her bolts slow every enemy they touch.',
    u: { model: 'mage', show: ['1H_Wand'], tint: 0x9fd8ff, atk: 'Spellcast_Shoot', count: 1, hp: 380, dmg: 70, rate: 1.3, range: 5, speed: 1.3, splash: 1.4, scale: 0.95, proj: 'frost', slow: 0.38 } },
  nightblade: { name: 'Nightblade', kind: 'unit', cost: 3, rarity: 'rare', age: 2, desc: 'Leaps at her first target for double damage.',
    u: { model: 'rogue', show: ['Knife', 'Knife_Offhand'], tint: 0xb08cff, atk: 'Dualwield_Melee_Attack_Slice', count: 1, hp: 400, dmg: 125, rate: 1.05, range: 0.8, speed: 2.1, scale: 0.95, leap: 4 } },
  powdercart: { name: 'Powder Cart', kind: 'unit', cost: 4, rarity: 'rare', age: 2, desc: 'Rolls straight for the nearest building. Do not stand near it.',
    u: { prop: 'cart', count: 1, hp: 900, dmg: 480, rate: 0.5, range: 1, speed: 1.75, splash: 2.2, scale: 1, targets: 'building', suicide: true } },
  spring: { name: 'Healing Spring', kind: 'spell', cost: 3, rarity: 'rare', age: 2, desc: 'Warm water rises. Heals allies in the circle for 5 seconds.',
    s: { type: 'heal', radius: 3, dur: 5, heal: 85 } },
  marksman: { name: 'Marksman', kind: 'unit', cost: 4, rarity: 'rare', age: 2, desc: 'One bolt, one name on it. Longest range in the army.',
    u: { model: 'rogue_hooded', show: ['2H_Crossbow'], tint: 0xffc890, atk: '2H_Ranged_Shoot', count: 1, hp: 290, dmg: 190, rate: 2.2, range: 7.6, speed: 1.25, scale: 1, proj: 'heavybolt' } },
  bonearchers: { name: 'Bone Archers', kind: 'unit', cost: 4, rarity: 'rare', age: 2, desc: 'Three patient shooters who have nothing left to fear.',
    u: { model: 'skeleton_rogue', hold: { r: 'Skeleton_Crossbow' }, atk: '1H_Ranged_Shoot', count: 3, hp: 145, dmg: 52, rate: 1.15, range: 5, speed: 1.4, scale: 0.85, proj: 'bolt' } },

  pyromancer: { name: 'Pyromancer', kind: 'unit', cost: 5, rarity: 'epic', age: 3, desc: 'Fireballs with a wide, burning splash.',
    u: { model: 'mage', show: ['2H_Staff'], tint: 0xffa07a, atk: 'Spellcast_Shoot', count: 1, hp: 430, dmg: 135, rate: 1.5, range: 5.5, speed: 1.25, splash: 1.8, scale: 1, proj: 'fire', burn: 22 } },
  blizzard: { name: 'Blizzard', kind: 'spell', cost: 4, rarity: 'epic', age: 3, desc: 'The Long Dusk, on your side for once. Slows and wounds for 5 seconds.',
    s: { type: 'blizzard', radius: 3.2, dur: 5, dps: 88, slow: 0.5, tower: 0.35 } },
  catapult: { name: 'Catapult', kind: 'building', cost: 5, rarity: 'epic', age: 3, desc: 'Hurls boulders across the river. Cannot hit what is right beside it.',
    u: { building: 'tower_catapult', hp: 850, dmg: 200, rate: 2.7, range: 9.5, minRange: 2, splash: 1.8, life: 30, proj: 'boulder', radius: 0.8, scale: 1.2 } },
  cleric: { name: 'Dawn Cleric', kind: 'unit', cost: 4, rarity: 'epic', age: 3, desc: 'Every blow she lands heals the allies around her.',
    u: { model: 'mage', show: ['Spellbook_open', '1H_Wand'], tint: 0xffe9a0, atk: 'Spellcast_Raise', count: 1, hp: 520, dmg: 48, rate: 1.4, range: 4.2, speed: 1.3, scale: 0.95, proj: 'holy', healAura: 62, healRadius: 3.4 } },
  reaver: { name: 'Grave Reaver', kind: 'unit', cost: 4, rarity: 'epic', age: 3, desc: 'Falls. Reassembles. Returns with half his health, once.',
    u: { model: 'skeleton_warrior', hold: { r: 'Skeleton_Axe', l: 'Skeleton_Shield_Large_A' }, atk: '1H_Melee_Attack_Chop', count: 1, hp: 640, dmg: 128, rate: 1.25, range: 0.85, speed: 1.4, scale: 1, revive: 0.5 } },

  paladin: { name: 'Sun Paladin', kind: 'unit', cost: 5, rarity: 'epic', age: 4, desc: 'Starts with a barrier of light worth a quarter of her health.',
    u: { model: 'knight', show: ['2H_Sword'], tint: 0xffdf8a, atk: '2H_Melee_Attack_Chop', count: 1, hp: 1060, dmg: 160, rate: 1.55, range: 1, speed: 1.3, splash: 1.1, scale: 1.12, shield: 0.25 } },
  warcamp: { name: 'War Camp', kind: 'building', cost: 5, rarity: 'rare', age: 4, desc: 'Sends out two militia every 7 seconds while it stands.',
    u: { building: 'tent', hp: 880, life: 32, spawn: { id: 'militia', n: 2, every: 7 }, radius: 0.9, scale: 3 } },
  meteor: { name: 'Meteor', kind: 'spell', cost: 6, rarity: 'epic', age: 4, desc: 'A piece of the old sun. Devastating, and it throws survivors.',
    s: { type: 'meteor', radius: 2.4, dmg: 560, tower: 0.35, delay: 1.1, knock: 2.2 } },
  necromancer: { name: 'Necromancer', kind: 'unit', cost: 5, rarity: 'legendary', age: 4, desc: 'Raises two thralls every 6 seconds for as long as he lives.',
    u: { model: 'skeleton_mage', hold: { r: 'Skeleton_Staff' }, atk: 'Spellcast_Shoot', count: 1, hp: 470, dmg: 82, rate: 1.5, range: 5, speed: 1.2, splash: 1, scale: 1, proj: 'soul', summon: { id: 'thralls', n: 2, every: 6 } } },

  giant: { name: 'Cinder Giant', kind: 'unit', cost: 6, rarity: 'legendary', age: 5, desc: 'Walks to the nearest building and ends the argument.',
    u: { model: 'barbarian', show: ['1H_Axe'], tint: 0xff8a5c, atk: '1H_Melee_Attack_Chop', count: 1, hp: 2900, dmg: 215, rate: 1.6, range: 1.2, speed: 0.95, splash: 1.3, scale: 1.85, targets: 'building', radius: 0.8 } },
  sunlance: { name: 'Sunlance', kind: 'spell', cost: 5, rarity: 'legendary', age: 5, desc: 'Three spears of daylight find the three strongest enemies.',
    s: { type: 'lance', radius: 3.4, dmg: 430, tower: 0.4, strikes: 3, delay: 0.5 } },
};
for (const [id, c] of Object.entries(CARDS)) c.id = id;
export const STARTER_DECK = ['militia', 'shieldguard', 'archers', 'volley', 'watchtower', 'berserker', 'thralls', 'warcry'];

// Heroes: a ninth, always-ready card with an activated ability and a passive for your nation.
export const HEROES = {
  aldric: { name: 'Ser Aldric', title: 'the Last Oath', cost: 5, desc: 'Knight-captain of the old crown. He has not taken the armour off since the sun went out.',
    ability: { name: 'Bulwark', type: 'bulwark', cd: 12, desc: 'Allies near him cannot be harmed for 3 seconds.', radius: 3.4 }, passive: { key: 'unitHp', v: 0.05, text: '+5% army health' },
    u: { model: 'knight', show: ['1H_Sword', 'Spike_Shield'], tint: 0xcfe4ff, atk: '1H_Melee_Attack_Slice_Diagonal', count: 1, hp: 1500, dmg: 130, rate: 1.15, range: 0.95, speed: 1.4, scale: 1.25, projArmor: 0.3 } },
  brynja: { name: 'Brynjar Ashmane', title: 'Storm of Skarn', cost: 5, desc: 'Lost her valley to the ice and has been hitting things ever since.',
    ability: { name: 'Earthbreaker', type: 'quake', cd: 11, desc: 'Leaps and slams: heavy damage and a 1.6 second stun.', radius: 3, dmg: 260, stun: 1.6 }, passive: { key: 'wood', v: 0.12, text: '+12% wood production' },
    u: { model: 'barbarian', show: ['2H_Axe'], atk: '2H_Melee_Attack_Spin', count: 1, hp: 1380, dmg: 165, rate: 1.3, range: 1.05, speed: 1.55, splash: 1.7, scale: 1.25, frenzy: 0.7 } },
  ilyra: { name: 'Ilyra Dawnspark', title: 'Keeper of the Theorem', cost: 5, desc: 'She worked out why the sun died. She has told nobody but you.',
    ability: { name: 'Firestorm', type: 'firestorm', cd: 13, desc: 'Five falling stars hunt the enemy around her target.', radius: 1.7, dmg: 185, n: 5 }, passive: { key: 'research', v: 0.15, text: '15% faster research' },
    u: { model: 'mage', show: ['2H_Staff'], tint: 0xffd0a0, atk: 'Spellcast_Shoot', count: 1, hp: 960, dmg: 172, rate: 1.35, range: 5.8, speed: 1.3, splash: 1.7, scale: 1.18, proj: 'fire', burn: 25 } },
  vesper: { name: 'Vesper', title: 'the Quiet Arrow', cost: 4, desc: 'A scout who came back from the Hollow lands. Once.',
    ability: { name: 'Shadow Volley', type: 'multishot', cd: 10, desc: 'Fires at six enemies at once with piercing bolts.', n: 6, dmg: 190 }, passive: { key: 'unitDmg', v: 0.05, text: '+5% army damage' },
    u: { model: 'rogue_hooded', show: ['2H_Crossbow'], tint: 0xa9b7ff, atk: '2H_Ranged_Shoot', count: 1, hp: 780, dmg: 165, rate: 1.35, range: 7, speed: 1.45, scale: 1.15, proj: 'heavybolt' } },
  rook: { name: 'Rook', title: 'Queen of the Night Market', cost: 4, desc: 'Sells you your own horses. Somehow you thank her.',
    ability: { name: 'Smoke and Knives', type: 'smoke', cd: 11, desc: 'Vanishes, striking everyone nearby and refunding 1 Ember.', radius: 2.8, dmg: 140, refund: 1 }, passive: { key: 'gold', v: 0.15, text: '+15% gold income' },
    u: { model: 'rogue', show: ['Knife', 'Knife_Offhand'], tint: 0xffe08a, atk: 'Dualwield_Melee_Attack_Slice', count: 1, hp: 860, dmg: 122, rate: 1, range: 0.9, speed: 2, scale: 1.15, leap: 4 } },
  morrigath: { name: 'Morrigath', title: 'Who Remembered', cost: 5, desc: 'The Hollow King’s own archivist. He found his name again, and changed sides.',
    ability: { name: 'Call the Fallen', type: 'raise', cd: 14, desc: 'Raises six thralls that fight for you.', n: 6 }, passive: { key: 'cold', v: 6, text: '+6° city warmth' },
    u: { model: 'skeleton_mage', hold: { r: 'Skeleton_Staff' }, tint: 0xb6ffd0, atk: 'Spellcast_Shoot', count: 1, hp: 1100, dmg: 165, rate: 1.45, range: 5.5, speed: 1.2, splash: 1.5, scale: 1.25, proj: 'soul', slow: 0.2 } },
};
for (const [id, h] of Object.entries(HEROES)) h.id = id;

export const BOSSES = {
  grimjaw: { name: 'Grimjaw', title: 'Gatekeeper of Frost', skill: 'slam', every: 9, summon: 'thralls',
    u: { model: 'skeleton_warrior', hold: { r: 'Skeleton_Axe', l: 'Skeleton_Shield_Large_A' }, atk: '1H_Melee_Attack_Chop', hp: 3900, dmg: 120, rate: 1.7, range: 1.5, speed: 0.55, splash: 1.7, scale: 2.2, radius: 1 } },
  matron: { name: 'The Pale Matron', title: 'She Who Snows', skill: 'freeze', every: 8, summon: 'bonearchers',
    u: { model: 'skeleton_mage', hold: { r: 'Skeleton_Staff' }, tint: 0x9fe0ff, atk: 'Spellcast_Shoot', hp: 4000, dmg: 115, rate: 1.8, range: 6, speed: 0.45, splash: 2, scale: 2.1, proj: 'frost', slow: 0.35, radius: 1 } },
  varn: { name: 'Varn the Oathless', title: 'Traitor of Skarn', skill: 'slam', every: 7, summon: 'berserker',
    u: { model: 'barbarian', show: ['2H_Axe'], tint: 0xff7a7a, atk: '2H_Melee_Attack_Spin', hp: 4700, dmg: 140, rate: 1.6, range: 1.6, speed: 0.6, splash: 2.2, scale: 2.1, radius: 1, frenzy: 0.65 } },
  colossus: { name: 'The Bone Colossus', title: 'Ten Thousand Names', skill: 'slam', every: 8, summon: 'reaver',
    u: { model: 'skeleton_warrior', hold: { r: 'Skeleton_Axe' }, tint: 0xffd9a8, atk: '1H_Melee_Attack_Chop', hp: 5800, dmg: 175, rate: 2.1, range: 2, speed: 0.45, splash: 2.6, scale: 3.1, radius: 1.3 } },
  hollowking: { name: 'The Hollow King', title: 'First Warden of the Ember', skill: 'eclipse', every: 9, summon: 'reaver',
    u: { model: 'skeleton_warrior', hold: { r: 'Skeleton_Blade' }, tint: 0x8fb0ff, atk: '2H_Melee_Attack_Chop', hp: 6000, dmg: 170, rate: 1.7, range: 1.8, speed: 0.5, splash: 2.4, scale: 2.7, radius: 1.1 } },
};
for (const [id, b] of Object.entries(BOSSES)) b.id = id;

export const levelMul = lvl => Math.pow(LEVEL_GROWTH, Math.max(0, lvl - 1));
/** shards and gold needed to go from lvl to lvl+1 */
export const upgradeCost = (card, lvl) => ({
  shards: Math.max(1, Math.round([2, 4, 8, 14, 22, 34, 50, 70, 95, 130, 170, 220, 280, 350][lvl - 1] * RARITY[card.rarity].shards)),
  gold: Math.round(40 * Math.pow(1.62, lvl - 1) * (1 + RARITY[card.rarity].order * 0.25) / 10) * 10,
});
