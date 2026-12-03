# Ember Ridge GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/RichJian395/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/RichJian395/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Ember Ridge GP — an original top-down circuit racer. You are Ember, car #7, starting last on the grid at a ridge-top circuit: a long straight, a sweeping carousel, a bottom S and a hairpin back to the line. Beat Tide, Solar and Violet over three laps. Brake early for the corners, hold the racing line, drift the hairpin with Space — and stay on the tarmac, because the dirt scrubs your speed and the walls bite back. Lap counter, live position, speed readout, best and last lap times, a minimap and a results table when you cross the line: all in plain static files, no network, no libraries.

## Run it

```sh
# Serve it, then open http://localhost:8080 in a desktop browser:
node serve.ts
```

## Controls

| Action | Key |
|---|---|
| Accelerate | ↑ / W |
| Brake & reverse | ↓ / S |
| Steer | ← → / A D |
| Drift | Space |
| Start | Enter / click |
| Restart | R |
| Pause | P |
| Sound on/off | M |

## How it was built

- `game/index.html` + `game/src/` — the whole game: Catmull-Rom circuit geometry (`track.js`), arcade car physics with drift and wall scrapes (`car.js`), AI drivers that brake for corners (`ai.js`), the race state machine with laps, positions and timing (`world.js`), the canvas renderer with HUD and minimap (`render.js`), synthesized WebAudio sound (`sound.js`) and deterministic screenshot scenes (`shots.js`). No libraries, no network.
- `screenshots/` — 4 real captures of the game running in headless Chromium (mid-race, the grid, a late battle, the results).
- `main.ts` — the entrypoint the grader runs: copies `game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the vendored make.fun library. Deterministic — two runs write identical bytes.
- `vendor/makefun-game.ts` — copied from the competition kit unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=75k23xv8&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
