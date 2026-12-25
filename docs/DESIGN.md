# Design

## The idea

One object ties every system together: **a piece of the sun**. It is your furnace (survival), your border (territory), your level (progress), your energy in battle (cards) and the thing the story is about. Raising it is always the most exciting thing you can do, and you see the result: the snow melts.

## What we learned from the genre

| Game | What makes people stay | What we did with it |
|---|---|---|
| Clash Royale | Short battles, a 10-point energy bar, 8 cards with 4 in hand, always one more match | Kept the tempo. Added a contested Shrine, heroes with abilities, weather, boss and wave modes |
| Whiteout Survival | One furnace anchors all progress; cold gives every choice weight | The Emberheart, but the warmth is visible and defines your land. Failure slows you, it never wipes you out |
| Age of Empires | Advancing an age feels like an event | Five ages with a ceremony, new looks for the centre and new wonders |
| Rise of Nations | Territory, attrition, wonders | Borders grow with heat; breaking an Outpost opens land to deploy on; gales wear down troops in the open |

Sources read during design: [Naavik on Whiteout Survival](https://naavik.co/deep-dives/four-x-evolution-2/), [Deconstructor of Fun on Clash Royale](https://www.deconstructoroffun.com/blog//2016/02/clash-royale-next-billion-dollar-game.html), [Game Developer on Clash Royale](https://gamedeveloper.com/design/breaking-down-supercell-s-next-hit-clash-royale), [Game Developer on quitting Clash Royale](https://gamedeveloper.com/design/5-reasons-why-you-want-to-quit-clash-royale), [Game Developer on Rise of Nations](https://gamedeveloper.com/design/ruling-the-world-with-rise-of-nations-again-), [a critical Whiteout Survival review](https://orcz.com/whiteout-survival-review-strategy-survival-and-the-tyranny-of-the-timer/).

All names, characters, story, rules text and code here are original.

## The loop

- **10 seconds:** play a card, watch something explode.
- **3 minutes:** win a battle, get shards, gold and maybe a new card.
- **15 minutes:** finish a goal, raise a building, survive a blizzard, make a council choice.
- **A day:** four tasks, a gift, an expedition, three raids.
- **A week:** a new raid rule, a new league, a chapter of the story.
- **Months:** New Dawn, the Long Night record, 25 cards to level 15.

## Kept fun on purpose

The game should bring people back because it is good, not because it hurts to leave.

- No purchases, ads or paid random rewards. Sunshards are only earned.
- The gift calendar waits for you. A missed day costs nothing.
- Leagues have a floor. A bad evening cannot undo a good week.
- Being away is safe: up to 12 hours of production, no blizzards, no losses.
- Notifications are off until the player turns them on, and only report finished work.
- The last 20 seconds of any timer are free.

## Numbers

- **Cards:** `npm run balance` plays random decks against each other. Every card should sit between about 45% and 56%. Stats grow 9% per level.
- **Campaign:** `node tools/campaign.mjs` plays every stage with an average pilot at the expected level. Early battles are near-certain wins, late duels are around 70 to 85%, and bosses are meant to need a second try.
- **City:** `node tools/pacing.mjs` runs a bot that never sleeps. Emberheart 3 takes about 10 minutes, level 9 about 3 to 4 hours, level 15 about 40 hours, before battle rewards.
