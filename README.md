# Amber Runway — Dawn Ring Run（黎明跑道）

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/smxyxjh/amber-runway-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/smxyxjh/amber-runway-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original pseudo-3D chase-view flight game for the browser, built with
plain canvas and no libraries. Dawn over Amber Valley: you are cleared for
takeoff on runway 09 in a cream-and-amber club aeroplane, and twelve golden
rings are strung down the valley over patchwork fields, a glittering river,
pine woods and granite peaks. Thread the rings, mind the migrating goose
flocks and the fuel gauge, then put her down gently on runway 27 before the
sun — and the clock — run out.

## How to fly

- **Start**: click, or press Enter, to start the engine.
- **Stick**: `W A S D` or arrow keys pitch and bank; moving the mouse steers too.
- **Throttle**: `Shift` / `+` opens the throttle, `Ctrl` / `−` closes it,
  `Space` firewalls it. Full power is fast and thirsty.
- **Takeoff**: build speed down runway 09 and pull up (`W`) past 55 kt.
- **Rings**: fly through each golden hoop; dead-centre passes and unbroken
  combos pay more. The chevron and the lit ring show where to go next.
- **Hazards**: granite peaks end sorties, goose strikes tear the hull
  (three will finish you), slow flight stalls, and an empty tank means gliding.
- **Landing**: approach runway 27 below 92 kt with a gentle sink rate, touch
  down on the strip and roll to a stop. The landing bonus rewards a soft,
  centred arrival at the right speed with fuel and hull to spare.
- **Pause**: `P` or `Esc`. Your grade runs from E to S.

The instrument panel is always lit: airspeed, attitude ball, altimeter,
vertical speed and throttle quadrant, with altitude / speed / heading on the
strip above it and a compass ribbon across the top.

## Running it

The game is static files under `game/` — open `game/index.html` in desktop
Chrome, or serve the folder with any static server. No network requests, no
build step. Engine hum, wind and chimes are synthesised with WebAudio after
your first click.

`node main.ts` (Node 22) hands the entry in: it copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR` locally) and writes
`dossier.json` with the vendored make.fun library.

Screenshot presets for the maker: `game/index.html?shot=flight`,
`?shot=rings`, `?shot=landing`, `?shot=title` render frozen deterministic
frames of the real game.

## Layout

- `game/main.js` — sortie loop and flight model
- `game/render.js` — pseudo-3D valley, rings, peaks, birds and the aircraft
- `game/hud.js` — gauges, compass, mission cards, title and debrief panels
- `game/world.js` — seeded course: rings, peaks, flocks, river, fields
- `game/input.js` — keyboard stick, throttle keys, mouse steering
- `game/audio.js` — synthesised engine, wind and chimes
- `game/shots.js` — deterministic screenshot presets

MIT licensed; see `LICENSE`.
