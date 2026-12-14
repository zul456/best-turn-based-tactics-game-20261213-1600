# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zul456/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zul456/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics campaign in a single offline browser page.
Lead five heroes — knight, archer, mage, cleric, and cavalry — across three
hand-built battlefields (Ember Ford, the Sunken Shrine, and Ashen Keep) against
brutes, skulking goblins, hexers, shamans, wolf riders, and the Ash Warden.

Every sprite, tile, particle, and sound is generated in code: canvas-drawn unit
silhouettes per class, detailed terrain, a gradient ember-sky backdrop, and
synthesized WebAudio effects. No network requests, no external assets.

## Features

- **Real tactics**: Dijkstra movement ranges with terrain costs, path preview,
  attack/heal target highlights, and a damage forecast (damage, hit %, crit %,
  double strikes, and counterattacks) before you commit.
- **Terrain matters**: forests grant cover, hills extend ranged weapons, forts
  and shrines heal, rivers are impassable except at bridges.
- **Enemy AI**: foes evaluate every reachable tile, focus wounded and squishy
  heroes, respect counterattack risk, keep ranged units at distance, and heal
  their own wounded.
- **Campaign progression**: heroes earn XP, level up mid-battle with stat gains,
  carry levels between maps, and recover half their wounds between battles.
- **Three difficulties** (Story / Normal / Hard), title, victory, defeat, and
  campaign-complete screens, unit cards, terrain info, threat-range inspection,
  combat log, phase banners, particles, floating damage numbers, and sound.

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Select hero → click blue tile to move → click red foe / green ally |
| Hover | Unit card, terrain info, and combat forecast |
| E | End turn |
| Space | Wait (finish selected hero) / stay in place |
| Tab | Select next ready hero |
| Esc / right-click | Cancel selection |
| H or P | Help / pause overlay |
| M | Mute |
| 1 / 2 / 3, Enter | Difficulty and start on the title screen |

## Run it

Serve the `game/` folder with any static file server and open it in a desktop
browser, for example:

```sh
cd game
python3 -m http.server 8131
# then open the local address it prints, in your browser
```

Or from the repository root with Node 22: `node serve.ts`, then open the local
address it prints. The game runs fully offline after the page loads.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
