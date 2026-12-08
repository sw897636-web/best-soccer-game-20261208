[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/sw897636-web/best-soccer-game-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/sw897636-web/best-soccer-game-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Sunset Street Cup — 5-a-side soccer

A complete, original 5-a-side soccer game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). Ember Foxes vs Azure Tide, a 2:00 match on a sunset street pitch: pass, press, sprint on stamina, shoot — and hear the crowd roar when the ball crosses the line.

## Play it

Open the game in a desktop browser — no build step, no network request:

- **Live:** https://sw897636-web.github.io/best-soccer-game-20261208/
- **Locally:** `node serve.ts`, then open http://localhost:8080

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move your player (white ring) |
| Shift | Sprint — drains stamina, recover by jogging |
| J | Pass to the best team-mate |
| K / Space | Shoot (aims at the far corner) |
| Click the pitch | Pass to the team-mate near the click, or shoot toward the click |
| Tab / C | Switch to the nearest team-mate |
| P | Pause, R | Restart after full time, M | Mute |

## The game

- **Complete match:** striped pitch, two goals, two 5-player teams with readable kits and numbers, a ball that reads at speed, a live scoreboard and a 2:00 clock that ends in a full-time whistle and result screen.
- **Depth:** passing lanes and support runs, pressing and tackling, stamina that makes sprinting a choice, and a FLOW meter — link 3 passes and your shots get a power boost.
- **Feel:** passes travel with a lead, shots rise off the turf with a shadow, the crowd jumps and waves flags on a goal, confetti falls, and a synthesized cheer, whistle and kick play through WebAudio (no audio files).
- **Original:** Sunset Street Cup is its own idea, art, sounds and names — no commercial game is copied.

## How it is built

Plain static files under `game/`, ES modules only, no library, no network request:

- `game/index.html` — the page
- `game/css/style.css` — full-screen canvas layout
- `game/js/config.js` — pitch, teams, match numbers
- `game/js/input.js` — keyboard and mouse
- `game/js/audio.js` — synthesized sounds (WebAudio)
- `game/js/pitch.js` — pitch markings and goals
- `game/js/ball.js` — ball physics, passes, rising shots
- `game/js/players.js` — teams, stamina, switching, AI pressing and support
- `game/js/crowd.js` — the stands, cheers and confetti
- `game/js/scoreboard.js` — score, clock, flow meter, banners, title and full-time screens
- `game/js/game.js` — the match state machine: kickoff, goals, restarts, full time
- `game/js/main.js` — bootstrap and frame loop

`main.ts` (Node 22) hands the entry in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`. Check it with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see [LICENSE](LICENSE).
