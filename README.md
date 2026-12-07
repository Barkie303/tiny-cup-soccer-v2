# Tiny Cup: Penalty Kings

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/Barkie303/tiny-cup-soccer-v2/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/Barkie303/tiny-cup-soccer-v2/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5v5 arcade soccer final between marmots and penguins, played under
floodlights in the rain. Ninety seconds on the clock (shown as ninety
minutes), one tiny trophy — and if the final is level at full time, a
best-of-five penalty shootout decides who lifts it.

## What's in the match

- **Tournament bracket** on the title screen: quarterfinal and semifinal
  results lead into tonight's final, Marmots v Penguins.
- **Match weather**: rain streaks, puddles and boot splashes on a wet
  pitch where the ball skids faster and bounces livelier. The HUD carries
  a weather chip so you always know the conditions.
- **Live match stats**: possession %, shots for both teams, a momentum
  bar, stamina with a sprint indicator, and the match clock.
- **Richer celebrations**: a big GOAL banner naming the scorer and the
  minute, confetti, and the scoring team huddling around the scorer.
- **Smarter keepers** who track the ball, step out to cut the angle and
  dive at shots; the trailing side presses harder after 70 minutes.
- **Penalty shootout**: level at full time means five kicks each (then
  sudden death). Steer the sweeping aim bar and press X to shoot; the
  keeper guesses a side. A shootout card tracks every kick.

## Controls

- **WASD / arrows** — move
- **Space** — pass to the best-aligned teammate
- **E** — through pass into space ahead of a runner
- **Hold X** — charge a shot, release to shoot (mouse aims placement)
- **Shift** — sprint (drains stamina)
- **Q / Tab** — switch player
- **Mouse** — aim passes and shots; **click** passes to that point
- **P / Esc** — pause · **Enter** — kick off / play again
- Shootout: the aim bar sweeps on its own — press **X** (or Space /
  click) to take the kick; corners beat keepers who guess wrong.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` — no build step, no network
requests. Screenshot scenes: `?shot=start`, `?shot=play`, `?shot=end`
(add `&seed=N` for a fixed match).

## Hand it in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes
`out/dossier.json`.

## Layout

- `game/src/world.js` — match rules: physics, AI, weather, stats, shootout
- `game/src/render.js` — canvas drawing: pitch, rain, HUD, bracket, cards
- `game/src/input.js`, `audio.js`, `shots.js`, `main.js` — input, synth
  sound, screenshot scenes, and the game loop
- `main.ts` — the hand-in program; `serve.ts` — a tiny static server

MIT licensed. Original teams, names, art and sound — every pixel and
every whistle is drawn and synthesised in code.
