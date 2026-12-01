[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/imnotripper/rimba-survive-the-night/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/imnotripper/rimba-survive-the-night/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# RIMBA — Survive the Night

A complete, original 2D survival game that plays offline in a desktop browser
from its own files — no build step, no network requests, no libraries.

You are the last survivor in **Rimba**, a procedural forest with a full
day–night cycle. Gather wood, stone, and berries while the sun is up, build a
campfire and a shelter before dark, and survive the wolves that hunt after
nightfall. Survive to dawn to score another day — how many nights can you last?

- **Bounty:** https://make.fun/bounty/best-survival-game-20261130-2200
- **Live demo:** https://imnotripper.github.io/rimba-survive-the-night/game/ (GitHub Pages — play in the browser, no install)
- **Play locally:** `node serve.ts`, then open http://localhost:8080

## How to play

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Mouse | Aim the axe |
| Click / Space | Swing the axe (chop, mine, drive off wolves) |
| E (hold) | Gather — chop a tree, break a rock, pick berries, refuel a fire |
| 1 | Craft a campfire (5 wood + 3 stone) |
| 2 | Build a shelter (8 wood) |
| 3 | Eat a berry (+24 hunger) |
| 4 | Eat meat (+38 hunger) |
| Shift | Sprint (drains stamina) |
| F | Sleep in a shelter at night (skip to dawn, heal) |
| P / Esc | Pause |
| M | Mute |
| R | Restart after game over |

## The loop

1. **Day — gather.** Trees give wood, rocks give stone, berry bushes give food.
   Stumps and stripped bushes grow back at the next dawn.
2. **Dusk — craft.** A campfire is light, warmth, and safety: wolves never step
   inside its glow, and resting near it slowly heals you. A shelter lets you
   sleep through the night.
3. **Night — survive.** Wolves hunt in packs that grow each night. Drive them
   off with the axe (one hit makes one flee, three kill it — a kill drops meat),
   or stay inside the firelight and wait for dawn.
4. **Dawn — score.** Each dawn survived is 100 points, plus 15 per wolf driven
   off for good and 1 per resource gathered. Hunger drains faster at night, and
   starving hurts — eat before you sleep.

## Features

- Procedural forest (seeded — `?seed=N` replays the same world)
- Full day/night cycle with dawn/dusk light blends, moon, stars, and fireflies
- Health / hunger / stamina with distinct drains, starvation, fire healing, sleep
- Inventory hotbar, daily missions, minimap, wolf alerts, floating pickups
- Campfire fuel: feed it wood (E) or it burns out — and fires go out at dawn
- Wolves with chase / flee / circle-the-fire AI that grows harder every night
- Synthesized WebAudio sounds (chop, craft, growl, hurt, dawn) — no audio files
- Title, pause, and game-over screens; best-days record kept in localStorage
- Screenshot scenes: `?shot=cover|night|craft|gather|end&seed=N` stage real
  gameplay moments for repeatable captures

## Screenshots

Real renders of the game's own code in a desktop browser (1280×720):

1. `1-cover.jpg` — day 3 at dusk: full HUD, lit campfire, shelter, stocked
   inventory, and a wolf at the eastern tree line.
2. `2-night.jpg` — night of day 2: two wolves circling the firelight under
   the moon, stars, and fireflies.
3. `3-craft.jpg` — day 1 afternoon: shelter and campfire just built, pack full.
4. `4-gather.jpg` — day 1 morning: mid-chop at a tree beside a berry bush.

Re-shoot them any time with `?shot=cover|night|craft|gather&seed=7` — the
scenes are deterministic for a fixed seed (see `shots.json`).

## Structure

```
game/
  index.html        the page (canvas + status line, nothing else)
  src/
    main.js         boot + fixed-step loop + screens
    world.js        rules & state: terrain, gathering, crafting, wolves, day/night
    render.js       canvas drawing: forest, firelight, wolves, HUD, minimap
    input.js        keyboard + mouse
    audio.js        synthesized WebAudio effects (no files)
    config.js       every tuning number in one place
    random.js       seeded RNG (mulberry32)
    shots.js        deterministic screenshot scenes (?shot=…)
main.ts             hand-in program: copies game/ + screenshots/ to /output,
                    writes /output/dossier.json with buildDossier
vendor/
  makefun-game.ts   the kit's library, unchanged
screenshots/       real renders of the game's own code in a browser
```

## Originality

RIMBA is an original game: its own name, art, sounds, and rules, drawn and
synthesized in code. It copies no commercial game.

## License

MIT — see [LICENSE](LICENSE).
