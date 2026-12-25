# Architecture

**Engine:** [Three.js](https://threejs.org) for 3D, plain JavaScript modules, [Vite](https://vite.dev) to build, [Capacitor](https://capacitorjs.com) to wrap the game as real Android and iOS apps. One codebase, no framework, about 5 MB in total.

```
src/
  data/     cards, buildings, ages, events, story. Pure data: change the game here first
  sim/      battle.js (rules) and ai.js (opponent). No graphics, no clock, fully repeatable from a seed
  core/     nation.js (economy), war.js (battle setups and rewards), progress.js (goals, dailies), platform.js (saves, haptics, notifications)
  engine/   assets, shaders, particles and rubble physics, renderer and quality control, live audio
  scenes/   city.js, arena.js, worldmap.js: they draw the state and never change the rules
  ui/       screens.js (menus), battleui.js, game.js (the conductor)
tests/      rules, economy and content checks, run by `npm test`
tools/      asset pipeline, art renderer, icon maker, balance, pacing, campaign and full playthrough bots
android/ ios/   native projects
```

## How a battle works

`Battle.step(0.05)` advances the rules 20 times a second and pushes events (`hit`, `die`, `spell`...). `Arena` reads those events to play animation, particles, sound and shake, and smooths positions between steps. The same `Battle` runs without any graphics in the tests and balance tools, thousands of times.

## Speed on phones

- Each soldier is one mesh plus weapons. The build tool bakes hat, cape and limbs together.
- All buildings share one texture and one material. Forests, tiles, health bars and team rings are instanced.
- Snowfall runs entirely on the graphics chip.
- Quality starts at Medium (Low on small phones), watches the frame rate and adjusts itself. Players can fix it in Settings.
- Scenes free their GPU memory when they close.

## Adding things

- **A card:** add an entry to `src/data/cards.js`, give it out in a stage in `src/data/story.js`, run `npm run art`, `npm test` and `npm run balance`.
- **A stage:** add a line to `STAGES`. Modes: `duel`, `horde`, `boss`.
- **A building:** add it to `BUILDINGS` in `src/data/nation.js` and give it a look in `City.model()`.

## Saves

One JSON object in browser storage, mirrored to native storage on phones. `Game.fix()` fills in new fields so old saves keep loading.

## Going online later

The rules are already separate from the graphics and repeatable from a seed, which is what live player-versus-player needs. It would take a server for accounts, matchmaking and relaying card plays, plus a check that both phones compute the same result.
