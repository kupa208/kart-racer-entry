# Lantern Kart GP

![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/rank.svg)
![entry rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/kupa208/kart-racer-entry/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/kupa208/kart-racer-entry/reward.svg)

Entry for the make.fun bounty **Make the best kart racer game**:
[https://make.fun/bounty/best-kart-racer-game-20261222-1600](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Eight paper-lantern karts race three laps of a sunset river-town circuit.
You start fifth on the grid, chase seven AI rivals through riverside
sweepers, a lantern-hill hairpin and a sharp pier bend, grab lantern boxes
for items, thread golden lantern gates for boost, and cross the checkered
line under the start arch. The whole game is original canvas art and
synthesised WebAudio sound: no image or audio files, no libraries, no
network. It plays offline in a desktop browser from static files.

## How to play

Serve the `game/` folder with any static server, or use the bundled one:

```
node serve.ts
```

then open http://localhost:8080. Node 22 or newer.

- **WASD / arrow keys** drive and steer
- **SPACE** or click the item slot to use your item
- **P / Esc** pause, **R** restart, **M** mute; menus are clickable

## Items

Drive through a row of glowing lantern boxes to roll an item. Racers at
the back draw stronger items, so comebacks are always on.

- **Chili Boost** - flame boost for 2.4 seconds
- **Paper Shield** - bubble that blocks ink and magnets
- **Ink Slick** - dropped behind you; whoever hits it spins once
- **Magnet Lantern** - pulls nearby rivals off their line and slows them

Golden lantern gates sit on the inside of four bends: thread one for a
short boost. Holding a steer through a bend drifts; release after a
second for a mini boost. The riverbank grass caps your speed, so the
racing line matters.

## Race structure

Title screen with the full starting grid, countdown lights, three laps
with lap counter, position, speed, item slot, minimap with racer dots and
race timer on the HUD, final-lap banner, then a finish podium with
standings and your lap times. Race again with one click or the R key.

## Source layout

- `game/index.html` - page shell and canvas
- `game/src/config.js` - constants, palette, racer roster, item definitions
- `game/src/track.js` - circuit segments, scenery, item rows, gates, minimap
- `game/src/race.js` - player physics, AI rivals, items, laps, finish
- `game/src/render.js` - sky, pseudo-3D road, HUD and menu screens
- `game/src/kart-art.js` - all canvas artwork: karts, lanterns, houses, icons
- `game/src/audio.js` - synthesised engine and effects (WebAudio)
- `game/src/input.js` - keyboard and mouse
- `game/src/shots.js` - screenshot staging via `?shot=grid|racing|finallap|finish`
- `game/src/main.js` - game loop and wiring
- `main.ts` - hand-in program: copies `game/` and `screenshots/` to the
  output folder and writes `dossier.json` with the kit library
- `serve.ts` - tiny local static server for `game/`
- `vendor/makefun-game.ts` - the make.fun kit library, unchanged

## License

MIT, see `LICENSE`.
