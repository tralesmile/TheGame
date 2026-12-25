# Embercrown: Last Nation

The sun went out eleven winters ago. You are holding the last piece of it.

Embercrown is a 3D strategy game for **Android and iOS** that joins four kinds of play into one loop:

| You liked | In Embercrown |
|---|---|
| Real-time card battles | 3 minute battles with 25 cards, 6 heroes, Ember to spend and Outposts to break |
| Frozen survival cities | A living fire that thaws the land, eats coal, and has to outlast blizzards |
| Classic age-building strategy | Farms, mines, barracks, a research tree and five ages |
| Nation and territory games | Borders that grow as the fire does, neighbour bonuses, edicts and four wonders |

<p><img src="docs/screens/city.jpg" width="195" alt="A thawed city at night"> <img src="docs/screens/battle.jpg" width="195" alt="A battle over the frozen river"> <img src="docs/screens/blizzard.jpg" width="195" alt="A blizzard over the city"> <img src="docs/screens/map.jpg" width="195" alt="The campaign map"></p>

## Play it

- **Android:** open the [newest release](../../releases/tag/latest) on your phone, download `Embercrown.apk`, and allow the install.
- **iPhone:** Apple only installs signed apps. [docs/BUILDING.md](docs/BUILDING.md) shows how to put it on your phone with a Mac.
- **Computer:** download `Embercrown.html` from the same release and open it in a browser. It is the whole game in one file.

New here? Read [How to play](docs/HOW_TO_PLAY.md).

## What is in it

- **A story in five chapters**: 30 battles, six heroes to recruit, five bosses, an ending you choose, and New Dawn afterwards (start again, harder, keeping your army).
- **Your nation**: 19 buildings on a hex map, 21 technologies, 5 permanent edicts, 12 council events, sickness, morale, day and night, and blizzards.
- **War**: siege duels, wave defence, boss fights, raids on rival nations with 8 leagues and weekly rules, and the endless Long Night with blessings to pick.
- **Friend duels**: swap a short code and fight each other's army. No account needed.
- **Reasons to return**: daily tasks, a gift calendar that never punishes a missed day, expeditions, 14 achievement tracks and 12 hours of offline progress.
- **Sound and picture**: melting snow, auroras, collapsing towers with tumbling rubble, slow motion, and music composed live as you play.

There are no ads, no purchases and no paid random boxes. See [docs/DESIGN.md](docs/DESIGN.md) for why.

## For developers

```
npm install        # Node 22 or newer
npm run dev        # play in the browser with live reload
npm test           # rules, economy and content tests
npm run balance    # thousands of automatic duels, win rate per card
npm run e2e        # plays the whole game in Chrome through the real buttons
npm run android    # build and open in Android Studio
npm run ios        # build and open in Xcode (Mac)
```

[Architecture](docs/ARCHITECTURE.md) · [Design](docs/DESIGN.md) · [Building and stores](docs/BUILDING.md) · [Credits](docs/CREDITS.md)
