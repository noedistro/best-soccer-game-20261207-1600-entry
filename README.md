# Tideline Derby

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/noedistro/best-soccer-game-20261207-1600-entry/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/noedistro/best-soccer-game-20261207-1600-entry/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

**TIDELINE DERBY v3: 11v11, 90-second matches, 12 named moves, 8 clubs, 6 pitches, 88 named players, 24 feats - wide one-touch triangles, 3-man quay trap, harbour arc over the dive, 4 erupting stands**

Harbour-town 11v11 soccer under floodlights, played in a desktop browser from static files with no network request. You play Tideline Athletic through an 8-club league: 90-second matches (the clock reads match minutes, 90s = 90'), passing moves that build a Shape meter, stamina that prices every sprint and press, rising shots that lift over the keeper, and a crowd that erupts when the ball crosses the line. Win the league over 7 fixtures, then take the cup final under the big lights. The broadcast view is a perspective trapezoid between two stands; the simulation underneath is the same flat pitch, and pointer aim is unprojected so mouse and keyboard play identically in either view.

Built for the [make.fun best soccer game competition](https://make.fun/c/best-soccer-game-20261207-1600).

## Play

Serve the game folder with any static server, or use the bundled one:

```sh
node serve.ts
# open http://localhost:8080
```

Requires Node.js 22.18 or later for the local server and hand-in program; the game itself is plain HTML, CSS and ES modules with no build step and no dependencies.

### Controls

- Move: WASD or arrow keys (or hold the mouse to run to the pointer)
- Pass: J, or left-click a teammate or space
- Through pass: Shift+J
- Shoot: hold L and release (longer hold, more power and lift), or hold and release the right mouse button toward goal
- Press / tackle: Space near the ball carrier
- Sprint: Shift (drains stamina fast)
- Switch player: Q or Tab, or click a teammate
- Pause: P or Esc · Mute: M · Rematch: R on the full-time screen · Confirm: Enter
- Difficulty: keys 1-3 or the programme buttons (Harbour, League, Floodlight)

Mouse aim shows a dashed line and target ring; passes and shots follow the pointer, and Shape 3 or higher unlocks curl.

## The game

- **8 clubs, 88 named players**: invented harbour clubs, each with its own kit pattern, crest, Pace/Press/Finish ratings, formation and home pitch.
- **6 pitches with surface effects**: wet skid cuts ball friction by 20%, heavy mud raises stamina drain by 15%, and the Rooftop Cage boards keep the ball in play on the sides.
- **12 named moves**: Tide Switch, Harbour One-Two, Lantern Cross, Gullwatch Counter, Iron Press, Brinepool Triangle, Kettle Turn, Fenwick Wall, Pierhead Header, Saltmarsh Slide, Last-Light Lob and Full-Tide Surge — each detected from real pass, press and shot sequences, announced on a banner, and worth Shape.
- **Shape and stamina**: completed moves and five-pass streaks fill Shape (0-5), which tightens shot placement from 7.0 to 2.2 degrees of error and unlocks curl; sprints drain 9 stamina per second, presses cost 6, and keeping the ball moving pays stamina back. Chasing the ball solo empties the tank.
- **24 feats** tracked across the season, from First Blood to Harbour Champion.
- **Wide triangles and a 3-man trap**: the Tideline Triangle needs three players spanning at least 190px across or 130px deep with 9,000px² of area, and its one-touch passes run 18% faster when the last three passes name the same three players. The Quay Trap sends a closer, a lane locker and a cover man at a wide isolated carrier, and it breaks when their legs go.
- **4 erupting stands**: Harbour End, North Side, South Side and Lantern End are colour-mass crowds with flags; only the scoring end erupts at full height, and a rising shot lifts its target end before the ball crosses.
- **A league computed by the same engine**: every other fixture is simulated AI versus AI with the match engine, so the table, scorers and stats are earned, never typed. Cup draws go to golden goal (next goal wins, 30-second cap, then the cup is shared).
- **Harbour rules, declared on screen**: same stamina rules for both teams, the keeper reacts to ball speed and never teleports, every goal is shown crossing the line, and there is no offside — through passes are always on.
- **Deterministic engine**: fixed 1/60-second steps with a seeded random generator. The same seed and inputs always produce the same match; `?seed=N` fixes a match, and the screenshots are staged by autopilot play over real simulation states.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Tests run with `node --test tests/*.test.js`.

## License

MIT — see [LICENSE](LICENSE).
