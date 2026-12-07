[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/2091608355-hub/makefun-space-starlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/2091608355-hub/makefun-space-starlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Starlight Survey — chart the Veridia system

You fly the survey skiff **Kestrel** through the unmapped Veridia system.
Six beacons wait among the rocks and the solar wind. Scan them all, then
bring the data home to the Waystation — and mind your fuel and your hull.

## Play it

Static files only — no server code, no network, no libraries.

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome.

## Controls

- **W A S D / arrow keys** — thrust in that direction
- **Click** — set an autopilot waypoint; the Kestrel steers itself there
- **Space** — scan pulse (charges a beacon scan twice as fast)
- **P** — pause · **M** — sound on/off · **R** — restart · **Enter** — launch

## What is in the game

- **A ship** — the Kestrel, a dart-shaped survey skiff with an engine flame,
  drawn in code
- **A star system** — five named planets (Thessaly, Brume, Kestrel Deep, Ivo,
  Halcyon), some with rings, over a starfield and nebula clouds
- **Six survey beacons** — fly close and hold still to charge the scan; a fast
  ship scans slowly, so throttle discipline matters
- **The Waystation** — the mothership you launch from and must return to
- **An asteroid belt** — drifting rocks that dent the hull on impact
- **Solar flare zones** — circles that erupt on a timer and burn the hull of
  anything caught inside
- **Fuel cells** — drifting pickups worth +26 fuel each
- **A HUD** — fuel and hull bars, speed, survey count, score, next-beacon
  readout and a compass arrow that always points at your objective
- **Sound** — every effect is synthesised with WebAudio; nothing is downloaded
- **Score** — beacons are worth 250 each, fuel cells 50, docking pays 500 plus
  fuel and hull bonuses

## Win / lose

Scan all six beacons and dock at the Waystation to complete the survey.
If the hull reaches zero — rocks or flares — the Kestrel is lost. If the
fuel reaches zero away from home, you are stranded among the stars.

## Originality

Everything here — the Veridia system, the Kestrel, the Waystation, the
beacons, the art, the sounds and the names — was made for this game.
No copied assets, no cloned game.

## Screenshots

The four images in `screenshots/` are real renders of this game's code in a
browser. The game accepts `?scene=` to stage a moment for a screenshot
(`title`, `play`, `hazard`, `win`) and `?seed=` to fix the world; without
either it plays a fresh random system.

## Hand it in

`main.ts` is the hand-in program (Node 22, standard library only). It copies
`game/` and `screenshots/` into the output directory and writes
`dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`, the kit's own copy, unchanged).

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

| Path | What it is |
|---|---|
| `game/index.html` | Page, HUD and overlays |
| `game/style.css` | HUD, panels and overlay styling |
| `game/src/config.js` | Every tunable number |
| `game/src/random.js` | Seeded random generator |
| `game/src/input.js` | Keyboard and mouse state |
| `game/src/audio.js` | Synthesised WebAudio sounds |
| `game/src/world.js` | The system: planets, beacons, rocks, flares, fuel |
| `game/src/render.js` | All canvas drawing |
| `game/src/main.js` | Loop, states, physics, scanning, HUD |
| `main.ts` | Hand-in program |
| `vendor/makefun-game.ts` | make.fun kit library, unchanged |
| `screenshots/` | Real screenshots from a live browser run |
| `LICENSE` | MIT |

## License

MIT — see `LICENSE`.
