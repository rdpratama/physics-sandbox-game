# Tumble Yard — build-and-break physics sandbox

[![Make the best physics sandbox game](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rdpratama/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rdpratama/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A physics sandbox where you build towers, bridges and rickety vehicles out of
wood, glass, rubber and steel — then knock them down, blow them up, and build
them better. A custom 2D rigid-body engine (no vendored engine): circles and
rotating boxes, gravity, friction, bounce, springs, ropes, and glass that
shatters into shards on a hard hit.

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network request: plain canvas 2D, all art drawn in
code, all sounds synthesised with WebAudio.

- **Build** — Ball, Steel Ball, Box, Plank (drag to set its angle), Wheel,
  Spring and Rope to join bodies, Goal Flag to move the goal ring.
- **Break** — Bomb (radial blast with screen shake), Eraser, and the Grab hand
  to pick a live body up and throw it.
- **World controls** — gravity slider (0–2x), wind slider, pause, slow-mo,
  clear-all, reset, and starter / empty scenes.
- **Three challenges** — Stack 5 crates, roll a ball into the goal ring, and
  bridge the gap between the two platforms. Each is worth 100 points, with a
  banner and a chime when you complete it.
- **Feel** — weight and impact read true: dust on hard landings, squash and
  stretch on bouncy balls, motion trails, sleeping bodies that settle, and a
  simulation that stays fair when it gets chaotic.

Built for the make.fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
