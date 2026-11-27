# PALAX: First Flight

Prototype 0.2, the Koran Canyon Run vertical slice. A voxel, low-resolution arcade flight shooter that runs in a browser. You fly Nero's Sunlance N-01 through one connected canyon on Koran and bring down the Dust Jackals' Scrap-Hauler command rig.

Everything in the game is original: models are built from boxes in code, sound is synthesised, and there are no downloaded or generated assets.

## Play it

- Web link (installable on iPad and phones): https://phil526.github.io/palax/
- Claude page: https://claude.ai/artifact/7fEffnpWq3cacHXuUhuMz1
- Or open `palax-first-flight.html` in a browser. It is one self-contained file and needs no server.

## Install on a phone or tablet

Open https://phil526.github.io/palax/ in Safari on an iPad or iPhone, tap Share, then Add to Home Screen. On Android, open it in Chrome and choose Install app. The game then opens full screen from its own icon and works without a connection.

Every push to `main` rebuilds and publishes the site (`.github/workflows/pages.yml`). The web manifest, icons and offline worker are in `public/`. The Claude page cannot be installed.

## Run from source

```
npm install
npm run dev        # http://localhost:5173
npm run build      # type-checks, then writes one file: dist/index.html
npm run preview    # serves the build on http://localhost:4173
```

Needs Node 18 or newer and a browser with WebGL 2.

### Checks

```
npm run dev                                   # in one terminal
node scripts/e2e.mjs http://localhost:5173/   # 34 acceptance checks
node scripts/bot.mjs http://localhost:5173/ 0.6   # scripted pilot flies the mission (skill 0 to 1)
node scripts/shot.mjs <url> <out.png> [js] [w] [h]   # screenshot helper
```

The scripts use Playwright with Chromium. Set `CHROMIUM_PATH` if Chromium is not at `/opt/pw-browsers/chromium`.

A model sheet for checking ships against the concept art: open the game with `?test` and run `__palax.sheet(['sunlance','razorwing','sandsting','drone','gunship'], 30)` in the console.

Developer keys in the game: `F3` debug overlay, `F4` no damage, `F6` restart the current area, `1` to `6` jump to an area. Adding `?autostart` to the address skips the menu.

## Controls

| Action | Keyboard and mouse | Controller | Touch |
| --- | --- | --- | --- |
| Steer (pitch and yaw), up is up | Mouse, or arrow keys | Left stick or D-pad | Left stick |
| Roll | A / D | Right stick | R< and R> |
| Throttle up / brake | W / S | LB brakes | Automatic |
| Boost | Shift | RB | BST |
| Fire | Left click or J | RT | FIRE |
| Hold lock | Right click or L | LT | LCK |
| Missile (needs a lock) | Space or K | A | MSL |
| Barrel roll (deflects fire) | Q / E, or double-tap A / D | X (left) / B (right) | Double-tap R< or R> |
| Pause | Esc or P | Start | Pause button |
| Restart | Hold R | Pause menu | Pause menu |

Keyboard keys can be remapped in Controls. Settings start with four steering switches: stick, D-pad and arrow keys (up climbs by default, or down climbs for flight-stick feel), mouse up/down, left/right reversed and roll reversed. They also cover resolution (456x248, 608x330, 304x166), whole-number scaling, mouse sensitivity, mouse mode, auto-level, stick deadzone, screen shake and volume.

## What is in the slice

- One connected voxel canyon with six landmarks: canyon rim, narrow canyon, broken mining bridge, raider settlement, dust storm passage and the Scrap-Hauler arena.
- Sunlance N-01 with a chase camera that rolls with the ship, fast roll, dive speed gain, climb speed loss, turn drag, stalls and recovery, boost, cannon, lock-on missiles, collision damage and restart.
- Enemies: Sandsting interceptors, Razorwings, Hunter Drones, Energy Turrets, a Jackal Heavy Gunship and a simplified Scrap-Hauler boss (two turrets at 120 HP, then the core at 660 HP).
- Encounters: 2 Sandstings at the rim, 3 Razorwings in the narrows, 2 drones and a turret at the bridge, the gunship with 2 Sandsting escorts and a turret at the settlement, 4 drones in the storm, then the boss. This follows the "recommended enemy placements" table in the brief.
- Radio box with pixel portraits of Nero and Rixa at five moments in the mission.
- 456x248 picture scaled with hard pixels, 30-colour Koran palette, dithered fog and dust, cyan player bolts, red and orange enemy bolts, voxel explosions, pixel HUD.
- Start menu, mission select, controls, settings, pause, game over and mission complete with results.

## What came from the concept art

The art pack (`PALAX_All_Concept_Art_and_Assets_Claude_Handoff.zip`, kept in the project files, not in this repository) was used as reference for shape and colour. Nothing in the game is a flat copy of a concept image except the two radio portraits, which are Philip's own character art shrunk to 28x28 and matched to the game palette.

| Concept sheet | In the game |
| --- | --- |
| Sunlance blueprint and interceptor sheets | White needle-nosed delta, orange leading edges and tips, amber canopy, graphite belly, twin cyan engines, canted twin fins, cyan side strips |
| Razorwing sheet | Dark gunmetal bat shape: nose spike between two forward blades, crescent wings drooping to red scythe tips, glowing amber canopy, under-wing cannons |
| Hunter Combat Drone sheet | Wedge hull, one large red eye, blade stabilisers swept up and back, two gun pods |
| Sandsting canyon art | New enemy. Patchwork sand and rust plates, long nose, one tall marked fin, one exposed engine, teal glow |
| Jackal Heavy Gunship sheet | New enemy. Broad graphite and dark red slab, two oversized plasma cannons, Jackal mark on the roof plate, three engines |
| Koran Canyon Run level sheet | Red Dust Jackal banners with the pale mark, two mining bucket-wheels, orange tarp awnings, the gunship holding the settlement |
| Enemy factions compendium | Dust Jackal colours (sand, rust, charcoal, teal) on the Scrap-Hauler: tarps, teal lamps, marked banners. Rixa's radio portrait |
| Nero character sheet | Nero's radio portrait |

Not used yet, and kept for later levels: the Scythe Energy Ship, the Phase Hunter, the Magma Titan, the Velta, Draxis and Nexus level sheets, the six-world system sheets, and the exploratory enemy line-ups (the pack marks those as not canon). In the pack, the folders `04_Hunter_Combat_Drone` and `05_Jackal_Heavy_Gunship` hold each other's sheet.

## Project structure

```
src/config.ts          tuning numbers for flight, weapons, enemies and the boss
src/palette.ts         the Koran colour table
src/render/            low-resolution renderer, shaders, voxel model builder, particles and bolts
src/level/terrain.ts   canyon route and heightmap voxel terrain
src/level/koran.ts     landmarks, props, zones, collision boxes
src/entities/models.ts Sunlance, Razorwing, Sandsting, Hunter Drone, Gunship, turret models
src/game/              input, flight model, chase camera, enemies, boss, world rules
src/ui/                bitmap font, HUD, menus, radio portraits
src/audio.ts           synthesised sound
src/main.ts            game loop, menus and screens
scripts/               acceptance checks, scripted pilot, screenshot helper
```

## Assumptions and choices to confirm

These were decided to keep the build moving. None is fixed.

1. **Route length.** The brief gives a 2,400 m level, speeds of 110 to 280 and a 5 to 8 minute target, which do not fit together (it would last about 20 seconds). The speeds were kept and the route is about 7,200 units long, with fights in each area. A scripted pilot finishes in 2 to 3.5 minutes; a first human run is estimated at 4 to 6 minutes.
2. **Camera.** Height 7.5, tilted down 8 degrees, vertical field of view 60 (69 when boosting). The brief suggested height 5 and about 75; the ship read poorly from directly behind at those values.
3. **Flak above the rim.** From the narrow canyon to the storm, flying above the canyon rim for more than 2.5 seconds draws flak damage. This keeps the run in the canyon without invisible walls.
4. **Barrel roll deflects enemy bolts**, with a 1 second cooldown.
5. **Clearing an area repairs 20 armour**, and there is one checkpoint before the boss.
6. **Missiles fly faster than the 220 in the brief** once launched so they can catch Razorwings, and they need a lock.
7. **Auto-level is on by default** and there is a small aim assist (4 degrees). Both are for first-time players and auto-level can be switched off.
8. **Story text** on the menu and results screens ("Dust Jackals hold the Koran canyons", "The Scrap-Hauler is burning") and every radio line spoken by Nero and Rixa is placeholder wording, not canon.
9. **Gunship fire.** The gunship keeps the brief's 220 HP, speed 65 and 12 damage per hit, but fires in bursts of three with a pause and with loose aim, so it does not strip half the armour in one pass.

## Not built yet

- Charged blast, the Phase Hunter and Scythe enemies, the Hunter Drone's ECM burst.
- The full Scrap-Hauler fight (this one is the simplified two-turret version).
- Velta, Draxis, Nexus and Lyria (listed as "not built" in mission select).
- Music, voice, story scenes, saved progress and difficulty levels.
- Tuning by a person: the flight feel has been checked by automated tests and a scripted pilot, not hand-played.
