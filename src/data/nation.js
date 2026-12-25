// Nation layer data: buildings, ages, research, edicts, events, wonders, banners.
export const RES = ['food', 'wood', 'stone', 'coal', 'gold'];
export const RES_NAME = { food: 'Food', wood: 'Wood', stone: 'Stone', coal: 'Coal', gold: 'Gold', sun: 'Sunshards', valor: 'Valor' };

export const BANNERS = {
  blue: { name: 'Azure Compact', color: '#3f8cff', text: 'Scholars and builders', bonus: 'Construction and research 10% faster', eff: { buildSpeed: 0.1, research: 0.1 } },
  green: { name: 'Verdant Kin', color: '#4fc26b', text: 'Hunters and growers', bonus: '+15% food and wood', eff: { food: 0.15, wood: 0.15 } },
  yellow: { name: 'Golden Dominion', color: '#f2b632', text: 'Merchants and knights', bonus: '+15% gold, +4% army health', eff: { gold: 0.15, unitHp: 0.04 } },
};

export const AGES = [
  { name: 'Age of Ashes', line: 'We had a fire, and we had each other.' },
  { name: 'Age of Timber', line: 'The roofs hold. Children are born who have never seen the sun.', need: { ember: 3, stage: 5 }, cost: { food: 350, wood: 450, gold: 120 } },
  { name: 'Age of Iron', line: 'We stop hiding from the dark. We start forging things for it.', need: { ember: 6, stage: 11 }, cost: { food: 1800, wood: 2000, stone: 1400, gold: 600 } },
  { name: 'Age of Crowns', line: 'Other fires see ours, and walk toward it.', need: { ember: 9, stage: 17 }, cost: { food: 8000, wood: 8500, stone: 7500, gold: 3200 } },
  { name: 'Age of the Second Sun', line: 'One more climb. Then morning.', need: { ember: 12, stage: 23 }, cost: { food: 34000, wood: 34000, stone: 32000, coal: 12000, gold: 13000 } },
];
export const MAX_LEVEL = 15;
export const emberCap = age => age * 3;

// `at`: Emberheart level that unlocks it. `max`: how many may stand, as a function of Emberheart level.
export const BUILDINGS = {
  ember: { name: 'Emberheart', cat: 'core', at: 0, max: () => 1, cost: { wood: 110, stone: 60 }, grow: 1.74, time: 10, desc: 'The last piece of the sun. Its warmth is your border: the higher it burns, the more land thaws.' },
  home: { name: 'Homestead', cat: 'core', at: 1, max: L => 2 + Math.floor(L * 0.7), cost: { wood: 45 }, time: 4, desc: 'Shelter for new families. More people, more hands.', pop: 6 },
  farm: { name: 'Farmstead', cat: 'economy', at: 1, max: L => 1 + Math.ceil(L / 3), cost: { wood: 40 }, time: 4, makes: 'food', rate: 34, jobs: 3, near: 'water', desc: 'Grain under glass. +15% for each lake tile beside it.' },
  lumber: { name: 'Lumber Mill', cat: 'economy', at: 1, max: L => 1 + Math.ceil(L / 4), cost: { wood: 35 }, time: 4, makes: 'wood', rate: 30, jobs: 3, near: 'forest', desc: 'Timber for walls and roofs. +15% for each forest beside it.' },
  mine: { name: 'Coal Pit', cat: 'economy', at: 1, max: L => 1 + Math.floor(L / 5), cost: { wood: 60 }, time: 5, makes: 'coal', rate: 24, jobs: 3, near: 'rock', desc: 'Feeds the Emberheart. +15% for each hill or mountain beside it.' },
  quarry: { name: 'Quarry', cat: 'economy', at: 1, max: L => 1 + Math.floor(L / 4), cost: { wood: 55 }, time: 5, makes: 'stone', rate: 27, jobs: 3, near: 'rock', desc: 'Cut stone. +15% for each hill or mountain beside it.' },
  barracks: { name: 'Barracks', cat: 'war', at: 2, max: () => 1, cost: { wood: 110, stone: 60 }, time: 9, desc: 'Drills your army.', eff: { unitHp: 0.02 }, effText: 'Army health' },
  store: { name: 'Storehouse', cat: 'economy', at: 2, max: () => 1, cost: { wood: 100, stone: 40 }, time: 7, desc: 'Raises how much of everything you can hold.' },
  market: { name: 'Market', cat: 'economy', at: 2, max: L => 1 + Math.floor(L / 5), cost: { wood: 90, stone: 50 }, time: 8, makes: 'gold', rate: 18, jobs: 3, near: 'home', desc: 'Gold, and a trader who swaps goods. +15% for each homestead beside it.' },
  tavern: { name: 'Hearth Tavern', cat: 'core', at: 3, max: () => 1, cost: { wood: 160, stone: 90 }, time: 10, desc: 'Warm ale, loud songs. Lifts morale and sends heroes on expeditions.', eff: { morale: 2 }, effText: 'Morale' },
  sanctum: { name: 'Sanctum', cat: 'core', at: 3, max: () => 1, cost: { wood: 170, stone: 130 }, time: 12, desc: 'Where Ilyra keeps the old books. Unlocks and speeds research.', eff: { research: 0.03 }, effText: 'Research speed' },
  range: { name: 'Archery Range', cat: 'war', at: 4, max: () => 1, cost: { wood: 260, stone: 140 }, time: 12, desc: 'Steady hands in cold air.', eff: { unitDmg: 0.018 }, effText: 'Army damage' },
  well: { name: 'Hot Spring', cat: 'core', at: 4, max: () => 1, cost: { wood: 180, stone: 190 }, time: 10, desc: 'Steam, soap and medicine. The sick recover faster.', eff: { heal: 0.12 }, effText: 'Recovery' },
  tower: { name: 'Sentinel Tower', cat: 'war', at: 5, max: () => 1, cost: { wood: 300, stone: 420 }, time: 14, desc: 'Strengthens your Keep and Outposts in every battle.', eff: { tower: 0.03 }, effText: 'Keep and Outposts' },
  smith: { name: 'Blacksmith', cat: 'war', at: 6, max: () => 1, cost: { wood: 420, stone: 480 }, time: 16, desc: 'Cheaper card upgrades, and stronger spells from sun-iron.', eff: { cardCost: 0.02, spell: 0.02 }, effText: 'Card discount and spell power' },
  spire: { name: 'Sunspire', cat: 'wonder', at: 5, age: 2, max: () => 1, single: true, cost: { wood: 2600, stone: 2600, gold: 900 }, time: 180, desc: 'WONDER. A needle of glass that remembers daylight. +25% to all production.', eff: { all: 0.25 } },
  colossus: { name: 'The Oathkeeper', cat: 'wonder', at: 8, age: 3, max: () => 1, single: true, cost: { wood: 7000, stone: 12000, gold: 4000 }, time: 420, desc: 'WONDER. A stone knight who guards the pass. +10% army health and damage.', eff: { unitHp: 0.1, unitDmg: 0.1 } },
  library: { name: 'Library of Embers', cat: 'wonder', at: 10, age: 4, max: () => 1, single: true, cost: { wood: 26000, stone: 24000, gold: 14000 }, time: 900, desc: 'WONDER. Every book anyone carried out of the dark. Research 40% faster, morale +10.', eff: { research: 0.4, morale: 10 } },
  forge: { name: 'The World Forge', cat: 'wonder', at: 13, age: 5, max: () => 1, single: true, cost: { wood: 80000, stone: 90000, coal: 30000, gold: 45000 }, time: 1800, desc: 'WONDER. Hot enough to mend a sun. Battle Ember regenerates 8% faster.', eff: { regen: 0.08 } },
};
for (const [k, b] of Object.entries(BUILDINGS)) b.id = k;

export const TECHS = {
  // Hearth
  rotation: { b: 'Hearth', name: 'Crop Rotation', eff: { food: 0.15 }, text: '+15% food' }, saws: { b: 'Hearth', name: 'Twin Saws', eff: { wood: 0.15 }, text: '+15% wood', req: 'rotation' },
  insul: { b: 'Hearth', name: 'Moss Insulation', eff: { cold: 6 }, text: '+6° city warmth', req: 'saws' }, crews: { b: 'Hearth', name: 'Second Crew', eff: { builders: 1 }, text: 'Build two things at once', req: 'insul' },
  seams: { b: 'Hearth', name: 'Deep Seams', eff: { coal: 0.2, stone: 0.2 }, text: '+20% coal and stone', req: 'crews' }, guilds: { b: 'Hearth', name: 'Guild Charters', eff: { gold: 0.2, all: 0.05 }, text: '+20% gold, +5% everything', req: 'seams' },
  steam: { b: 'Hearth', name: 'Steam Lattice', eff: { cold: 10, coalUse: -0.25 }, text: '+10° warmth, 25% less coal burned', req: 'guilds' },
  // Blade
  drill: { b: 'Blade', name: 'Shield Drill', eff: { unitHp: 0.05 }, text: '+5% army health' }, edges: { b: 'Blade', name: 'Tempered Edges', eff: { unitDmg: 0.05 }, text: '+5% army damage', req: 'drill' },
  outposts: { b: 'Blade', name: 'Iron Outposts', eff: { tower: 0.12 }, text: '+12% Keep and Outposts', req: 'edges' }, march: { b: 'Blade', name: 'Winter March', eff: { speed: 0.05 }, text: '+5% army speed', req: 'outposts' },
  hearts: { b: 'Blade', name: 'Stout Hearts', eff: { unitHp: 0.08 }, text: '+8% army health', req: 'march' }, sunsteel: { b: 'Blade', name: 'Sunsteel', eff: { unitDmg: 0.08 }, text: '+8% army damage', req: 'hearts' },
  vanguard: { b: 'Blade', name: 'Vanguard', eff: { startEmber: 2 }, text: 'Start battles with 2 more Ember', req: 'sunsteel' },
  // Star
  script: { b: 'Star', name: 'Old Script', eff: { research: 0.1 }, text: '10% faster research' }, tithe: { b: 'Star', name: 'Fair Tithe', eff: { gold: 0.15 }, text: '+15% gold', req: 'script' },
  focus: { b: 'Star', name: 'Burning Glass', eff: { spell: 0.08 }, text: '+8% spell power', req: 'tithe' }, songs: { b: 'Star', name: 'Songs of Summer', eff: { morale: 8 }, text: '+8 morale', req: 'focus' },
  scouts: { b: 'Star', name: 'Star Charts', eff: { expedition: 0.3 }, text: '+30% expedition rewards', req: 'songs' }, bonds: { b: 'Star', name: 'Heroes’ Bond', eff: { hero: 1 }, text: 'Heroes fight 1 level higher', req: 'scouts' },
  dawn: { b: 'Star', name: 'Theorem of Dawn', eff: { regen: 0.05, spell: 0.08 }, text: '+5% battle Ember, +8% spells', req: 'bonds' },
};
{ const n = {}; for (const [k, t] of Object.entries(TECHS)) { t.id = k; t.tier = n[t.b] = (n[t.b] ?? -1) + 1; t.cost = { gold: Math.round(70 * 2.35 ** t.tier / 10) * 10, food: Math.round(130 * 2.4 ** t.tier / 10) * 10 }; t.time = Math.round(25 * 2.45 ** t.tier); t.at = 3 + t.tier * 1.6 | 0; } }

// Edicts: one permanent law from each pair, Frost has a way of asking the question for you.
export const EDICTS = [
  { at: 2, q: 'The night is long and the work is longer.', a: { id: 'shifts', name: 'Long Shifts', eff: { all: 0.15, morale: -8 }, text: '+15% production, −8 morale' }, b: { id: 'songs', name: 'Hearth Songs', eff: { morale: 12 }, text: '+12 morale' } },
  { at: 4, q: 'There is not enough bread for seconds.', a: { id: 'soup', name: 'Soup Lines', eff: { eat: -0.3 }, text: 'People eat 30% less' }, b: { id: 'hunters', name: 'Hunter’s Share', eff: { unitDmg: 0.06 }, text: '+6% army damage' } },
  { at: 6, q: 'Refugees stand at the edge of the warmth.', a: { id: 'open', name: 'Open Gate', eff: { popMul: 0.2 }, text: '+20% population' }, b: { id: 'oath', name: 'Oath of Service', eff: { unitHp: 0.07 }, text: '+7% army health' } },
  { at: 8, q: 'The young ask to train with the archivists. The smiths need them too.', a: { id: 'school', name: 'Lantern Schools', eff: { research: 0.25 }, text: '25% faster research' }, b: { id: 'appr', name: 'Forge Apprentices', eff: { buildSpeed: 0.2 }, text: '20% faster building' } },
  { at: 11, q: 'Some whisper that the Hollow King could be bargained with.', a: { id: 'hope', name: 'Speak of Morning', eff: { morale: 15, all: 0.05 }, text: '+15 morale, +5% production' }, b: { id: 'iron', name: 'No Quarter', eff: { unitDmg: 0.07, spell: 0.07 }, text: '+7% army damage and spells' } },
];

export const HEAT_MODES = {
  dim: { name: 'Bank', heat: 0.72, coal: 0.45, text: 'Saves coal, colder streets' }, steady: { name: 'Steady', heat: 1, coal: 1, text: 'Balanced burn' }, blaze: { name: 'Blaze', heat: 1.4, coal: 2.1, text: 'Beats any blizzard, eats coal' },
};

// Council events. `m` scales with the nation: rewards are minutes of current production.
export const EVENTS = [
  { id: 'caravan', title: 'Lights on the ridge', text: 'A merchant caravan has been following your glow for nine days. They have grain. They want to stay the night.', who: 'rook', o: [{ t: 'Trade fairly', r: { gold: 6, food: 8 }, say: 'They leave at dawn, or what passes for it, singing.' }, { t: 'Invite them to stay', r: { morale: 6, pop: 3 }, say: 'Three of them never leave.' }] },
  { id: 'wolf', title: 'The white wolf', text: 'A wolf the size of a horse sits outside the warmth, watching the children play. It has not moved since morning.', who: 'vesper', o: [{ t: 'Leave it food', r: { food: -4, morale: 8 }, say: 'It sleeps by the gate now. Nobody has seen a thief since.' }, { t: 'Drive it off', r: { valor: 6 }, say: 'It goes. It looks back once.' }] },
  { id: 'bell', title: 'A bell under the ice', text: 'The quarry crew hears a bell ringing below them. It rings when they stop digging.', who: 'ilyra', o: [{ t: 'Dig down', r: { stone: 10, sun: 6 }, say: 'A drowned chapel, dry inside. Its windows still hold daylight.' }, { t: 'Seal the shaft', r: { morale: 5, coal: 5 }, say: 'Everyone sleeps better. The ringing stops on the third night.' }] },
  { id: 'duel', title: 'An old grudge', text: 'Two smiths have not spoken since the Dusk. Now one hammer has gone missing.', who: 'aldric', o: [{ t: 'Let them settle it', r: { valor: 5, morale: -3 }, say: 'Black eyes, then ale, then forty years of apology.' }, { t: 'Make them build together', r: { wood: 7, stone: 7 }, say: 'It is the ugliest gate anyone has ever loved.' }] },
  { id: 'fever', title: 'Grey fever', text: 'Eleven people woke coughing frost. The healers can brew for them, if they stop brewing for the market.', who: 'ilyra', o: [{ t: 'Brew for the sick', r: { gold: -4, heal: 1, morale: 6 }, say: 'All eleven walk out on their own feet.' }, { t: 'Isolate the ward', r: { morale: -6, food: 6 }, say: 'It passes. People remember how.' }] },
  { id: 'star', title: 'A falling star', text: 'Something burned across the sky and struck the north field. It is still warm.', who: 'ilyra', o: [{ t: 'Study it', r: { sun: 12 }, say: 'Sunshard. A piece the size of a fist. Ilyra has not blinked in an hour.' }, { t: 'Feed it to the Ember', r: { coal: 16, morale: 4 }, say: 'For one night the snow retreats all the way to the lake.' }] },
  { id: 'child', title: 'The drawing', text: 'A girl of six has drawn the sun. She has never seen it. She has drawn it with a face.', who: 'brynja', o: [{ t: 'Hang it in the hall', r: { morale: 12 }, say: 'Brynjar says something is in his eye.' }, { t: 'Paint it on the shields', r: { valor: 7, morale: 4 }, say: 'The Hollow seem reluctant to strike it.' }] },
  { id: 'thief', title: 'Empty sacks', text: 'Someone has been stealing coal. The trail leads to a family of nine in one room.', who: 'rook', o: [{ t: 'Find them a warmer home', r: { coal: -5, morale: 10, pop: 2 }, say: 'The father starts at the pit the next day. He is first in, every day.' }, { t: 'Take the coal back', r: { coal: 6, morale: -6 }, say: 'Rules are rules. The room is very quiet.' }] },
  { id: 'march', title: 'Drums, far off', text: 'Scouts report the Hollow marching past, not toward us. Something else has their attention.', who: 'vesper', o: [{ t: 'Shadow them', r: { valor: 9 }, say: 'They were burying someone. Vesper will not say more.' }, { t: 'Use the time to build', r: { wood: 9, stone: 6 }, say: 'Three quiet days are worth a regiment.' }] },
  { id: 'feast', title: 'Midwinter', text: 'By the old calendar, today is the shortest day. Every day is the shortest day. People want a feast anyway.', who: 'brynja', o: [{ t: 'Hold the feast', r: { food: -8, morale: 16 }, say: 'There is dancing. Aldric is terrible at it.' }, { t: 'A small toast', r: { morale: 5, food: 3 }, say: 'To the sun, then. Wherever it went.' }] },
  { id: 'letter', title: 'Unsigned', text: 'A letter frozen to the gate. “You are burning what I saved.” The hand is old and very beautiful.', who: 'morrigath', stage: 12, o: [{ t: 'Keep it', r: { sun: 8 }, say: 'You read it more often than you admit.' }, { t: 'Burn it', r: { coal: 3, morale: 4 }, say: 'It burns blue.' }] },
  { id: 'mine', title: 'Warm stone', text: 'Deep in the pit the walls are warm to the touch, and humming.', who: 'rook', o: [{ t: 'Mine around it', r: { coal: 12 }, say: 'Good coal. The humming keeps time with the picks.' }, { t: 'Chip off a piece', r: { sun: 9, gold: 4 }, say: 'Rook swears it winked at her.' }] },
];

// Boons for the Long Night (endless mode): pick one of three every third wave.
export const BOONS = [
  { id: 'edge', name: 'Whetstone Moon', text: 'Army damage +18%', mods: { dmg: 0.18 } }, { id: 'hide', name: 'Bearhide', text: 'Army health +20%', mods: { hp: 0.2 } }, { id: 'ember', name: 'Hot Coals', text: 'Ember regenerates 15% faster', mods: { regen: 0.15 } },
  { id: 'wind', name: 'Tailwind', text: 'Army speed +15%', mods: { speed: 0.15 } }, { id: 'spell', name: 'Glass Sun', text: 'Spell power +35%', mods: { spell: 0.35 } }, { id: 'repair', name: 'Masons', text: 'Repair 40% of your Keep and Outposts', repair: 0.4 },
  { id: 'rebuild', name: 'Raise the Fallen Wall', text: 'Rebuild one lost Outpost at 70% health', rebuild: 0.7, repair: 0.1 }, { id: 'swarm', name: 'Strength in Numbers', text: 'Squads arrive with one extra soldier', mods: { swarm: 1 } },
  { id: 'vamp', name: 'Grim Tithe', text: 'Each kill mends the Keep by 0.6%', mods: { vamp: 0.006 } }, { id: 'boom', name: 'Powder Bones', text: 'Slain enemies explode', mods: { boom: 0.22 } }, { id: 'hero', name: 'Second Wind', text: 'Hero returns and recharges 35% faster', mods: { heroCd: 0.65, abilityCd: 0.65 } }, { id: 'full', name: 'Deep Breath', text: 'Fill your Ember, repair 20%', ember: true, repair: 0.2 },
];

export const LEAGUES = [['Ash', 0], ['Cinder', 200], ['Kindling', 450], ['Flame', 800], ['Blaze', 1200], ['Inferno', 1700], ['Corona', 2300], ['Sunbearer', 3000]].map(([name, at], i) => ({ name, at, i }));
export const MUTATORS = [
  { name: 'Clear Skies', text: 'No special rules this week.', mods: {} }, { name: 'Week of Glass', text: 'Spells are 20% stronger for both sides.', mods: { spell: 0.2 } }, { name: 'Forced March', text: 'All troops move 15% faster.', mods: { speed: 0.15 } },
  { name: 'Hot Coals', text: 'Ember flows 20% faster for both sides.', mods: { regen: 0.2 } }, { name: 'Stone Winter', text: 'Keeps and Outposts are 20% tougher.', mods: { tower: 0.2 } }, { name: 'Howling Gale', text: 'Blizzard gusts slow troops away from walls.', mods: {}, gale: 0.4 },
];
