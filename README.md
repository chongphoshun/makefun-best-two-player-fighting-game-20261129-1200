# Rift Duel — Kael vs Nyra

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/chongphoshun/makefun-best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/chongphoshun/makefun-best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Entry for [Make the best two-player fighting game](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) on [make.fun](https://make.fun/).

Two fighters, one floating sky-ruin, no mercy. Kael the Ember Blade
against Nyra the Storm Lance — best of 3 rounds, 60 seconds each, on a
single keyboard. Jabs are fast and short, kicks reach further and launch,
and a full meter fires a projectile clean across the arena.

## Play

Open `game/index.html` in desktop Chrome, or serve it locally:

```
node serve.ts
# open http://localhost:8080
```

Mouse clicks START and REMATCH; `C` on the title screen turns player 2
into a CPU opponent for solo play. `R` rematches after a match ends.

| | P1 — Kael | P2 — Nyra |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab (fast, short) | F | K |
| Kick (mid-range, launch) | G | L |
| Blast (projectile, 50 meter) | V | M |

Blocking cuts a hit to chip damage. Meter builds when you land hits and
take them. First to 2 rounds takes the match.

## Build (entry program)

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library. Screenshots are
real renders of this game's own code, captured at 1280x480 with `shot.mjs`
(headless Chrome over CDP): cover (mid-kick), blast (projectile
mid-flight), hit (kick connecting), KO (round won). `playtest.mjs` runs the
fight headlessly in Node: CPU-vs-CPU match, jab/kick/block/blast,
KO-by-round, timer expiry, rematch reset and seed determinism — no browser
needed.
