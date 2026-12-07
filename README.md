# Harbor Cup — 5-a-side Soccer

A complete, original 5-a-side soccer game that plays offline in a desktop
browser from static files. Built for make.fun's **best-soccer-game-20261207-1600**
bounty ($100 shared by the top 50).

**Harbor City** (blue, you) vs **Dockside Rovers** (red) — a 2-minute match on a
striped pitch in front of a living crowd.

## Play

Serve `game/` with any static server and open `game/index.html`:

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

- **WASD / arrow keys** — move (you control the gold-ringed player; control
  auto-switches to the Harbor City player nearest the ball)
- **SHIFT** — sprint (drains stamina, shown as a ring when low)
- **SPACE** — shoot at the Rovers' goal
- **X or mouse click** — pass toward a teammate in that direction
- **P** — pause, **R** — restart, **M** — mute

## What's in the game

- Full match flow: title screen → kickoff → play → goal celebration → full
  time, with a scoreboard, a 2:00 clock and a shots tally
- Ball physics with friction, lift on shots, post bounces and netting
- AI teammates that hold a shape and make runs; opponents that press in pairs
  and mark; goalkeepers that position, rush loose balls and dive at shots
- Passing, shooting, tackling, stamina and sprinting
- A crowd of hundreds that bounces when a goal goes in, confetti, a goal horn
  and a referee's whistle — all sounds synthesised with WebAudio, no files
- No network requests: every file the game loads lives under `game/`

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `game/index.html`, `game/style.css` — page and page chrome
- `game/src/config.js` — pitch geometry, teams, rules and tuning
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sounds (WebAudio)
- `game/src/physics.js` — ball, players, tackles and goal detection
- `game/src/ai.js` — teammate, opponent and goalkeeper AI
- `game/src/match.js` — match state machine, clock, score, stamina
- `game/src/render.js` — pitch, crowd, players, ball, HUD and screens
- `game/src/main.js` — boot and the frame loop

## License

MIT — see `LICENSE`.
