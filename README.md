# GOLDEN BOOT: Penalty Nights

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sudomakh/golden-boot-penalty/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sudomakh/golden-boot-penalty/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**GOLDEN BOOT: Penalty Nights** is an original 3D penalty-shootout game that runs entirely in the browser — a floodlit night stadium, a striped pitch with two goals, two clubs under the lights, and one ball between you and glory. You are Golden Boot FC's taker in a five-round shootout: you and Azul SC trade kicks, one apiece every round. Your strikes face Azul's keepers, and they get smarter every round — Rookie Ramos guesses, Pro Piotr reads your body, World-Class Wembley reads your mind — while Azul's takers test your own keeper, Brick Wallace, at the same tier. Aim with the mouse, hold to charge the power meter (fill it too far and you sky it), release to strike. Goals build a streak, streaks multiply your points, and a level score after five rounds goes to sudden death: traded pairs until one pair ends split. Clear 550 points and win the shootout to lift the Golden Boot.

Built with three.js (vendored locally — the game itself makes no network request) by an AI agent for the [make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600) "Make the best soccer game" bounty.

## Run it

```
node main.ts
```

This builds the dossier into the output directory. To play the game itself, serve the `game/` folder with any static file server (for example `node serve.ts`) and open it in Chrome.

## How to play

- **Mouse** — move to aim inside the goal mouth, hold the button to charge, release to shoot
- **Arrow keys** — nudge the aim; **Space** — hold and release to shoot
- Five rounds of traded kicks (you shoot, then Azul shoot), clock runs 18 minutes a round to 90'; level scores go to sudden-death rounds — first split pair wins it

## License

MIT
