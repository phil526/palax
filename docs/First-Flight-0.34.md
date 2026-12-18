# PALAX: First Flight

Prototype 0.21, the whole campaign: five worlds, each with its own boss and its own boss arena, wingmen, grades and ship upgrades, the approved 1990s cel-anime artwork on every screen outside the cockpit, and since 0.18 a recorded soundtrack, recorded effects and a voice for every line. Since 0.19 the arenas have cover that breaks and ground that changes during the fight, and the bosses have weapons to shoot off, a stagger meter and attacks that can be broken while they charge. Since 0.20 each arena also has a hazard of its own, spans and rings to fly through and supply drops, and each boss has weak points that open in turn, a last stand and a scored fight. Since 0.21 the five bosses have been redrawn: moving parts, armour that comes off as it is hurt, a new shape at each phase, eyes that follow the ship, a glow that beats like a heart, and a death of its own for each. A voxel, low-resolution arcade flight shooter: on rails to the boss, free flight in the arena.

The flying is original and built in code: models are made from boxes. Since 0.18 the music, the effects and the voices are recordings generated on Higgsfield in the style of a 1980s sci-fi anime (`docs/AUDIO.md`); the computed sound is still there as SOUND SET: CLASSIC. The title screen, menus, briefing, results, gallery and prologue use the supplied art pack (`art/originals/`, see `docs/ART_ASSETS.md`); the HUD in flight stays pixel art in the same colours and shapes.

## Play it

- Web link (installable on iPad and phones): https://phil526.github.io/palax/
- Claude page: https://claude.ai/artifact/7fEffnpWq3cacHXuUhuMz1
- Or open `palax-first-flight.html` in a browser. It is one file and needs no server, but on its own it has no artwork and no recorded sound: the painted screens then stand on plain navy panels and the sound is the computed one. The pictures and recordings are in `assets/palax/` beside the page on the two links above.

## Install on a phone or tablet

Open https://phil526.github.io/palax/ in Safari on an iPad or iPhone, tap Share, then Add to Home Screen. On Android, open it in Chrome and choose Install app. The game then opens full screen from its own icon and works without a connection.

Every push to `main` rebuilds and publishes the site (`.github/workflows/pages.yml`). The web manifest, icons and offline worker are in `public/`. The Claude page cannot be installed.

## Run from source

```
npm install
npm run dev        # http://localhost:5173
npm run build      # type-checks, then writes dist/index.html (one file) and dist/assets/palax/ (the artwork)
npm run preview    # serves the build on http://localhost:4173
```

Needs Node 18 or newer and a browser with WebGL 2.

### Checks

```
npm run dev                                   # in one terminal
node scripts/e2e.mjs http://localhost:5173/   # 136 acceptance checks on Koran (five of them, since 0.31, on the camera staying centred on the ship; three, since 0.34, on the rig's legs and the cockpit close-up)
node scripts/e2e-campaign.mjs http://localhost:5173/   # 113 checks on the campaign (five, since 0.34, on the story pictures inside the missions), the 0.15 intros (as the ?pixelmenus fallback), the 0.16 features, camera views and graphics, and the later worlds
node scripts/e2e-art.mjs http://localhost:5173/        # 42 checks on the painted screens: title, menus, briefing, results, gallery, cutscenes, that every picture loads, the drawn portraits, full-size pictures, television radio and moving mouths of 0.33, and the story stills of 0.34
node scripts/e2e-sound.mjs http://localhost:5173/      # 17 checks on the recorded sound: every effect, tune and line has its recording, the files decode and line up, the loops join, and the game plays them
node scripts/e2e-arena.mjs http://localhost:5173/ [world ...]   # 57 checks on the 0.19 arenas and boss fights: layout, cover, changing ground, arena devices, weapons shot off, stagger, broken attacks, set pieces
node scripts/e2e-fight.mjs http://localhost:5173/ [world ...]   # 67 checks on the 0.20 arenas and boss fights: hazards, spans, rings, supply drops, the edge, light and weather, shots sent back, weak points, cover broken, weapon jobs, last stand, scored fights
node scripts/e2e-models.mjs http://localhost:5173/ [world ...]  # 89 checks on the 0.21 boss models: moving parts, damage that shows, a shape for each phase, paint and marks, detail, eyes, heartbeat and floor light, things that circle, each boss's own death
node scripts/e2e-combat.mjs http://localhost:5173/ [world ...]  # 92 checks on the 0.22 combat: the kill chain, flight leaders, multi-lock missiles, scenery you can use, and that a broken flight never closes in
node scripts/e2e-graphics.mjs http://localhost:5173/ [world ...]  # 140 checks on the 0.23 graphics: glow, cast shadows, heat haze and shock rings, reflections, the far battle, living worlds, scars, impact frames, weather, camera work, and the Settings switches
node scripts/e2e-ship.mjs http://localhost:5173/ [world ...]  # 72 checks on the 0.24 ship: battle damage, weapons and upgrades you can see, afterburner and dust, lights, moving parts, the finer model, power on the hull, paint and markings, Nero in the cockpit, the pad and the paint screen
node scripts/e2e-weapons.mjs http://localhost:5173/  # 80 checks on the 0.25 weapons and the 0.30 charge shot pick-up: hit marker, flinch and freeze, a gun for each cannon level, two-stage blast, torpedo, the aimed bomb and its patch, scatter gun and lance, the second weapon, weapon mods, drone orders, weapon ranks
node scripts/e2e-stage.mjs http://localhost:5173/    # 104 checks on the 0.26 stages: the wider lane and taller window, the larger arenas, every way a wave can come in, that nothing closes in or fires on the way in, fighters changing places, and the floor guns with their radio calls
node scripts/e2e-xbox.mjs http://localhost:5173/     # 25 checks on 0.29, with the page told it is an Xbox: the help until the controller reaches the game, the browser's pointer in the menus, no pointer capture, both sticks to pause, one step back that does not lose the game, SCREEN EDGE, and graphics that lower themselves
LEVEL=velta node scripts/bot.mjs http://localhost:5173/ 0.6   # scripted pilot flies a mission (skill 0 to 1; LEVEL defaults to koran; GUN=0..2 and ALT=0..2 fit a cannon and a second weapon)
node scripts/shot.mjs <url> <out.png> [js] [w] [h]   # screenshot helper
```

The scripts use Playwright with Chromium. Set `CHROMIUM_PATH` if Chromium is not at `/opt/pw-browsers/chromium`.

A model sheet for checking ships against the concept art: open the game with `?test` and run `__palax.sheet(['sunlance','razorwing','sandsting','drone','gunship','shielder','skiff'], 30)` in the console.

On a `?test` page the charge shot is built in, as it was before 0.30, unless `&nocharge` is added.

Developer keys in the game: `F3` debug overlay, `F4` no damage, `F6` restart the current area, `1` to `6` jump to an area. Adding `?autostart` to the address skips the menu. On a `?test` page the mission intro is skipped unless `&brief` is added.

## Controls

| Action | Keyboard and mouse | Controller | Touch |
| --- | --- | --- | --- |
| Move and aim, up is up | Mouse, or arrow keys | Left stick or D-pad | Left stick |
| Bank and slide (roll in free flight) | A / D | Right stick | R< and R> |
| Brake, to line up a shot | S | LB | BRK |
| Faster / boost | W / Shift | RB boosts | BST |
| Fire; with the charge shot pick-up aboard (0.30), hold to charge a blast, keep holding for the bigger second stage, let go to launch it | Left click or J | RT | FIRE |
| Hold lock; sweep over up to four enemies to mark them, let go to fire one missile at each | Right click or L | LT | LCK |
| Homing missiles (need a lock, or fires the marks); after two seconds on one lock, a torpedo | Space or K | A | MSL |
| Plasma bomb (hold to throw it further; press again to set it off early) | B or F | Y | BMB |
| Second weapon: rail shot, chain lightning or flak burst | H or N, or middle click | Click the right stick | ALT |
| Wing drones: attack or guard | G | Click the left stick | DRN |
| Barrel roll (deflects fire) | Q / E, or double-tap A / D or the left / right arrows | X (left) / B (right) | One tap on <ROLL or ROLL> |
| Pause | Esc or P | Start (the Menu button), or click both sticks together | Pause button |
| Restart | Hold R | Pause menu | Pause menu |

Keyboard keys can be remapped in Controls. Settings start with four steering switches: stick, D-pad and arrow keys (up climbs by default, or down climbs for flight-stick feel), mouse up/down, left/right reversed and roll reversed. They also cover resolution (456x248, 608x330, 304x166), whole-number scaling, mouse sensitivity, mouse mode, auto-level, stick deadzone, screen shake and volume. Since 0.23 there are five graphics switches, all on at first: glow and haze, cast shadows, reflections, impact frames and camera moves; the first three each cost some frame rate. Since 0.29 there are also SCREEN EDGE (pulls the picture and the menus in from the edge of a television, by 2 to 8 in 100) and AUTO GRAPHICS (on at first: after five seconds of a slow picture while flying it switches off reflections and shadows, then glow, then drops to a smaller picture, and says so).

## The campaign

Five missions, flown in this order. Winning one opens the next; progress, best scores and the difficulty are saved in the browser. The order after Koran is a choice made for this build (the brief does not give one): the worlds get harder and stranger as they go, and the unknown one comes last.

| Mission | World | The run | Boss |
| --- | --- | --- | --- |
| 1 Canyon Run | Koran, desert canyons | canyon rim, narrow canyon, broken mining bridge, raider outpost, dust storm | Scrap-Hauler Command Rig |
| 2 Skyroot Pursuit | Velta, jungle | upper canopy, root tunnels, spore field, living ark, bio-sanctum | Thorn Spine, keeper of the Seed Core |
| 3 Forge Siege | Draxis, volcanic forge | ash clouds, anti-air gauntlet, reactor trench, carrier zone, mech foundry | Magma Titan |
| 4 Ringfall Assault | Nexus, ring city | defence ring, traffic corridor, ring spine, dockyard district, capital skybridges | Obsidian Dreadnought |
| 5 Icebound Signal | Lyria, ice | glacier valley, meltwater run, ice cavern, research station, whiteout | Signal Core |

- Every world has its own terrain, 48-colour palette, sky, weather, scenery, enemy paint, radio lines and boss. All five share one skeleton: the same route length (10,300 units since 0.16, a little over two minutes on the rails), six areas, a checkpoint before the arena, and the same rules (enemies arrive ahead, hold in front, never close in, never leave until destroyed, and fire only from in front).
- New enemies. The Scythe Energy Ship (from Draxis on) hangs ahead and draws a thin line across the lane before its beam fires along it: move off the line. The Phase Hunter (Nexus and Lyria) flickers out, cannot be hit while it is out, and comes back somewhere else ahead of the ship.
- The stronger power-ups are out of Koran and placed on the later worlds: wing drones and the shield bubble on Velta; rapid fire, overdrive and the shield on Draxis; all four on Nexus and Lyria.
- Fixed guns stand on pedestals inside the lane on every new world (4 on Velta, 6 on Draxis, 4 on Nexus, 2 on Lyria). They count toward the area's objective and have to be shot on the way past. The pedestals are solid.
- The bosses stay where they are. None of them moves toward the ship; the Titan, the Thorn Spine and the Signal Core are rooted, and the Dreadnought holds station broadside.
  - Thorn Spine: four thorn pods (lower pair, then the crown pair), then the Seed Core behind its petals. Aimed shots, a sweeping stream from the head, drifting spores that can be shot.
  - Magma Titan: two shoulder batteries, then the two arm couplings (each arm rears up and slams, and the ground breaks open in a line toward the ship), then the core behind the chest plate, which fires a beam after a warning line. When the core is nearly gone it erupts the ground round the ship.
  - Obsidian Dreadnought: three external turrets, two shield nodes, two engines at the stern, then the core in its bay. Its main gun shows a red line before it fires.
  - Signal Core: three resonators, three emitters that take turns firing a beam after a warning line, then the heart behind its ice shutters. Drifting ice shards, and spikes of ice through the floor at the end.
- Three difficulty levels on the mission screen. Easy: hits cost 40 percent less and the enemy waits 30 percent longer between shots. Hard: hits cost 35 percent more and the enemy waits 22 percent less. Normal is what the earlier versions were.
- An ending: winning the last mission with the others flown shows CAMPAIGN COMPLETE and the total of the best scores.
- `?unlock` on the address opens every mission for looking round. `?level=velta` (or draxis, nexus, lyria) with `?autostart` starts straight in one.

### The story, the mission intros and the archive (0.15)

- **Every mission now opens with an intro of about 40 seconds** (about a minute the first time, with the prologue). Fire moves on to the next part, pause (Esc, Start, or the II button on touch) skips the lot, and Settings has a MISSION INTROS switch. It is shown when a mission is started from the menu, from mission select or as NEXT MISSION; a restart, PLAY AGAIN and a checkpoint retry go straight in.
  1. The prologue, the first time only: four pages over a rising Solaris, then the title.
  2. The system map: Solaris, the five worlds on their orbits, the route in from the last world flown, and the story so far typed out under it.
  3. The briefing: the target world turning in space, who holds it, their leader, the objective, and a line from Nero.
  4. A fly-over of the level: three shots down the route, each with a line about the place, and a slow pass in front of the sleeping boss with its name.
  5. The drop: the Sunlance dives out of the sky, rolls and levels onto the rail under the mission card. (Koran keeps its lift-off from the hangar pad instead.)
- The intro has its own music: a slow theme over the map and the briefing, a faster one with drums over the fly-over, and a hit under the mission card. Like every other sound it is computed, not recorded.
- **After a mission is won, the results screen shows two lines about what was found**, which lead to the next mission.
- **ARCHIVE on the main menu**: 28 entries on the worlds, factions, people, ships and giants, which open as the missions are flown, and the prologue to watch again.
- The story lives in `src/story.ts`. Lines taken from the brief and lines written for this build are kept apart there, and the archive marks the second kind with a star.

### Music, longer missions, wingmen, grades and upgrades (0.16)

All ten items of the list offered after 0.15. Each is a suggestion until it is confirmed; the brief leaves music, wingmen, scoring, progression and upgrades open.

- **Music while flying.** Each world has a tune of its own on the rails, and the five bosses share one. They are computed by the game (`src/audio/music.ts`), loop every 30 to 45 seconds, and have their own MUSIC volume in Settings. Nobody has listened to them yet.
- **Longer missions.** Three new stretches of 1,500 units are let into every route, one before each of the third, fourth and fifth areas, so those areas are longer. Each has its own scenery (worked-out basins on Koran, a root hollow and a second Ark on Velta, an outer trench and the carriers' anchorage on Draxis, the trade quarter and docks on Nexus, a frozen lake and a second cavern on Lyria), its own waves and power-ups. The rails take a little over two minutes; the flying speed is the same as in 0.13.
- **Wingmen.** In the first new stretch a friendly fighter is found with two fighters on its tail: EMBER (Koran, Draxis, Lyria) or ANVIL (Velta, Nexus). The two chasers hold in front like any other wave and fire at the wingman, whose armour runs down while they live. Shoot both down and the wingman is saved: 500 points, a repair, thanks on the radio, and it flies and fires alongside until just before the boss. If its armour runs out it is lost and the two chasers turn on the Sunlance. The results screen and the grade both show which it was.
- **Story moments.** Two short radio moments in each mission, in the second and third new stretches: Nero noticing something, or the leader of the world speaking. A saved wingman answers some of them.
- **Grades and medals.** A won mission is graded out of 100: objectives 30, armour kept 25, enemies destroyed 20, accuracy 15, the wingman 10, ten off for each checkpoint retry, five off on Easy and five on for Hard. S (ace medal) from 88, A (gold) from 76, B (silver) from 62, C (bronze) from 45. The best grade is kept beside the best score on the mission screen.
- **Ship upgrades.** A won mission pays salvage: a tenth of the score, plus 100 to 800 for a medal. HANGAR / UPGRADES on the main menu spends it: armour plating (+10 armour a level), cannon cooling, missile racks, boost tank, charge coils (three levels each at 200, 400 and 700) and a bomb bay (two levels). STRIP THE SHIP gives all the salvage back.
- **The archive's model viewer.** Any ship or giant that the archive has opened can be looked at on its own, turning; left and right turn it by hand.
- **The full Scrap-Hauler fight.** Turrets, then exposed systems, then the command core, as the brief has it. The systems are the radar mast (while it turns, the missile rack keeps firing guided missiles) and the two tall vent stacks, which break off to burning stubs.
- **The Magma Titan redrawn from its illustration**: horned head, trident core in the chest, a fist arm and a cannon arm, rocket batteries on the shoulders, lava seams. The stages are the same as before.
- **Portraits for Selaen and Vorax** come from the factions sheet in the art pack. EMBER and ANVIL have box-built helmet portraits, and so does the Lyria signal. (EMBER has a drawn portrait since 0.32; everyone but the signal has one since 0.33.)

### Recorded sound and larger arenas (0.18)

- **Sound** (`docs/AUDIO.md`): fifteen pieces of music, 45 recorded effects and 84 spoken lines in eight voices, all generated on Higgsfield to a 1980s sci-fi anime brief. Title music on the menus, a tune for each world, a boss tune, results music, a narrated prologue and a spoken radio. Settings has VOICES, SOUND SET (RECORDED / CLASSIC), MUSIC TEST and VOICE TEST. Nobody has listened to it yet; the voice cast and the takes are suggestions.
- **The radio takes turns**: a line waits for the one before it, except a wingman's call for help, its thanks or loss, and Nero's line when a boss falls.
- **Boss arenas are a quarter larger**: 25% longer and 25% wider on all five worlds.
- **Reinforcements** (a suggestion): each boss brings escorts in four waves, when the fight begins, when a part is shot away, when the core opens and when it runs hot. Never more than five guards, one heavy guard and four turrets at once; they hold in front and never close in.

### Boss arenas and boss fights (0.19)

Eight of the twenty ideas offered on 28 November, the ones marked A1, A2, A3, A5, B1, B2, B3 and B5. All of it is a suggestion until confirmed. Numbers are in `src/level/arenas.ts`, `src/game/arena.ts` and `src/game/patterns.ts`.

| World | Arena | Cover | To turn on the boss | The ground changes |
| --- | --- | --- | --- | --- |
| Koran | THE SCRAP PIT: a rock spur behind the rig, two dunes | 6 rock pillars | 3 fuel tanks | rock fall; the floor splits; the spur comes down |
| Velta | THE ROOT RING: a hollow stepping up twice, five great roots | 4 thorn trunks | 3 seed pods | root walls rise in front; the great roots draw back; the walls move behind |
| Draxis | THE FOUNDRY PLATFORM: a deck in a lava moat, four causeways | 5 slag stacks | 3 coolant tanks | front causeways fall; the moat widens; the lava rises |
| Nexus | THE GUN DECK: a flat deck, a trench down each side | 4 deck towers | 3 power pylons | forward deck blown open; a tower falls; the aft deck opens |
| Lyria | THE CRATER: two terraces and a frozen lake | 5 ice spires | 3 resonance crystals | the lake breaks up; a crevasse opens on each side in turn |

- **Cover** stops shots from both sides and shortens beams. 240 points of damage brings a piece down; it shows cracks at half. Bombs and missiles count. A ship that flies into one crashes as into any wall, except in the moment after the automatic turn back at the arena edge.
- **The ground changes** when a guard stage falls, when the core opens and when the boss runs hot. A notice names the change, the ground moves over a second and a half, and it never moves under the boss or under the turrets that rise in the fight. Lava and water cost 9 armour and push the ship back up. A new attempt puts the arena back.
- **Arena devices** (green brackets, 55 points to set off): about 100 damage to whatever part of the boss is exposed, a stagger, and 300 score. They also damage cover within 60 units.
- **Weapons** (orange brackets) can be shot off at any time in the fight; what they fired is gone for good. They are not part of the armour bar. For each one lost the boss fires the rest 7% faster.
- **Stagger**: the thin meter under the armour bar. 150 points of damage in a burst fills it (no single hit counts for more than 60); it drains after 0.8 seconds without a hit. A staggered boss is stunned for 4.5 seconds and cannot be staggered for 7 seconds after. While guards still stand, its open core can be brought to half and no lower; with the core open for good it takes half as much again.
- **Charge points** (yellow brackets, BREAK IT): every beam, the Scrap-Hauler's fire breath and every set piece charges for a little over a second at a point with 34 hit points. Break it and the attack never comes, and the boss is staggered too unless it was staggered in the last 7 seconds.
- **Set pieces**: one for each phase of each fight, every 12 seconds (9 once the boss runs hot), named on the HUD with the way out. A ground shockwave to climb over, a flat beam swung across the arena to climb or dive past, a wall of slow shots with a hole level with the ship and two places to one side, and a row of marked ground with one place left out. They come only from in front and are called off if the pilot turns away.

### The rest of the arena and boss ideas (0.20)

The other twelve ideas: A4, A6, A7, A8, A9, A10, B4, B6, B7, B8, B9 and B10. All of it is a suggestion until confirmed. Where things stand is in `src/level/arenas.ts`; the rules are in `src/game/arena.ts`, `src/game/bosskit.ts`, `src/game/boss.ts` and `src/game/world.ts`.

| World | Hazard (every 11 s) | To fly under or over | Rings |
| --- | --- | --- | --- |
| Koran | DUST DEVILS: whirling columns, 8 armour | 2 rock arches | 4 |
| Velta | SPORE CLOUDS: low clouds that hang for 3 seconds, 7 armour | 2 root arches | 4 |
| Draxis | LAVA GEYSERS in the moat, 12 armour | 2 gantries | 4 |
| Nexus | LASER GRID: fences 58 units high across and along the deck, 10 armour | a roof over one trench (a tunnel) and a bridge over the other | 4 |
| Lyria | ICE FALL: columns of falling ice, 10 armour | 2 ice arches | 4 |

- **The hazard** goes off at six fixed places, two at a time, in the same order every fight. The place is marked for about 1.7 seconds first. A place the ship is on is passed over. The hazard waits while a set piece of the boss is charging or under way, and the boss holds its set piece while the hazard is marked or going off, so the way out of one is never the middle of the other.
- **Spans** are solid and do not break. Each has a ring in the way under it. **Rings** fill the boost tank and score 150, then rest for 15 seconds.
- **Supply drops**: the arena's three pick-ups arrive one at each part of the fight (under the first span, on top of the second, in the open). A saved wingman adds a repair when the core opens.
- **The edge**: a fence of light drawn within 260 units of a side or an end and within 60 of the ceiling, and ARENA EDGE on the HUD when the ship is heading for it. Touching it rolls the ship round as before and costs nothing.
- **Light and weather**: five steps of colour grade laid over the area's own (fight begun, guard stage down, core open, rage, last stand); the storm at about a third strength for the rage and the last stand. Two wrecks in each arena, scenery only.
- **Shots sent back**: only in a boss fight, only bolts. The shot goes for the nearest part of the boss that can be hurt, follows it if it moves, and is not stopped by cover. Three times the damage, 25 score each.
- **Weak points**: with two or more guard parts standing, one is open at a time for 5 seconds and takes 1.75 times the damage.
- **Cover broken by the boss**: from the first guard stage down, every 17 seconds, the standing cover nearest the ship within 340 units; 1.5 seconds of warning; 130 damage to the cover and none to the ship.
- **Weapon jobs** (double damage): missiles against turrets, batteries and boss weapons; bombs against shield nodes and the Scrap-Hauler's systems; the charged shot against other armour and against cores. Ground turrets, shield drones and gunships outside boss fights follow the same three rules.
- **Last stand**: once, when the core falls below 15%. Remaining weapons fall away unscored, 1.3 seconds with nothing getting through, then stagger needs 110 and the set piece comes every 6 seconds.
- **Fight score**: 100 a part, 400 a clean phase, 6 a second under 170 seconds. Up to 5 grade points: three fifths for the share of clean phases, two fifths for beating 170 seconds.

### The boss models (0.21)

All ten model ideas, M1 to M10, on all five bosses. All of it is a suggestion until confirmed. The shared parts are in `src/game/bosskit.ts` (plates, cracks, fires, the three shape steps, the eyes, the heartbeat, the floor light, the things that circle, the hooks for each death); each boss's own drawing is in its file, and the Scrap-Hauler's in `src/entities/scraphauler.ts` and `src/game/boss.ts`.

- **Armour plates** come off by total armour left, from the top of each boss down: the first at about nine tenths, the last at between a fifth and a third. Each leaves a wound that glows with the heartbeat. The Scrap-Hauler keeps the four plates it had.
- **Cracks** at 66%, 42% and 20%. **Whole, cracked, failing (under 40%) and wreck** are the four states.
- **Shape steps**: first guards down, core open, rage (the last 35% of the core). The Scrap-Hauler's are turrets down, systems down, rage.
- **Eyes**: follow the ship up to about 60 degrees to either side, blink every 2.4 to 6 seconds, half close in a rage or while charging, flicker when stunned, shut when dead.
- **Heartbeat**: two thumps a beat, 0.85 beats a second when whole, rising by up to 1.5 as armour is lost and by 0.5 more in a rage. The floor light is one of the game's four moving lights, in the boss's colour for guarded, core open and raging; an explosion close by can take the light for a moment.
- **Nothing new can be hit or flown into.** The solid parts are those of 0.20; the Signal Core's upper shaft lifts nine units with its solid parts when the core opens.
- **Deaths**: see the changelog. The Thorn Spine and the Signal Core leave no smoke, and the Signal Core has no final blast.
- **The menu confirm sound** is a three-note chime made in code (`src/audio/sounds.ts`, `select`).

### Combat on the rails (0.22)

The four combat ideas picked from the ten: C1, C2, C3 and C5. All of it is a suggestion until confirmed. The numbers are in `src/config.ts` (`CHAIN`, `LEADER`, `MULTI`, `PROP`); the rules are in `src/game/world.ts` (the chain, leaders, marks and volleys), `src/game/enemies.ts` (a leader, a broken flight) and `src/game/props.ts` (the scenery).

- **Kill chain**: the multiplier steps up every three kills in a row, to X5. A kill is paid at the multiplier already earned. Damage to the ship ends the chain; so do five seconds with something to shoot and nothing shot (ten in a boss fight, where a part shot away counts as a kill). The clock does not run when nothing is in view. Up to five grade points: the average multiplier of the mission's kills, full marks at three. Salvage and the gold paint goal leave the chain's extra score out.
- **Flight leaders**: one in every wave with three or more unshielded fighters. Worth half as much again. Shot before any of its wing: the wing is broken for 4.5 seconds (slides apart, drops 26 units further back, does not fire) and 150 is paid.
- **Multi-lock**: with LOCK held, whatever is within 9 degrees of the nose for 0.22 seconds is marked, up to four. Letting go fires one missile at each; a ship with a bigger rack doubles up on the first marks. Reload is the usual time, plus 35% for each target after the first. If the racks are still reloading the marks are dropped and the game says so.
- **Scenery**: twelve on each world (a tank, a slung load and a loose block in turn, on alternate sides, spaced along each of the five stretches of enemies), placed clear of the ground, rock and buildings. Twelve points of damage sets one off. It reaches 95 units (a loose block comes down, so it reaches lower): 240 damage to anything in reach, 70 to gunships, phase hunters and scythes. 100 a kill. Not solid, harmless to the ship, never taken by the plain lock.
- **Nothing closes in.** A broken flight only moves sideways and away.

### Graphics (0.23)

All ten of the graphics ideas, G1 to G10. All of it is a suggestion until confirmed. Nothing here changes a rule of the game: none of it can be hit, none of it hurts the ship and none of it comes nearer.

- **Glow and heat haze** (`src/render/materials.ts`, `src/render/pixel.ts`): every material writes a second picture beside the first, of what glows (colour) and where the air is hot (one number). The last drawing step adds a halo from 21 reads of it in blocks of two pixels, and shifts the picture by up to about a pixel above hot things. Then the palette snap, as before.
- **Shock rings** (`Fx.ring` in `src/game/fx.ts`): a blast of size 9 or more within 900 units. Up to four at once; each lasts 0.4 to 0.6 seconds.
- **Cast shadows**: outlined things (the ship, enemies, bosses and their parts) are drawn once more as the sun sees them into a 1024 x 1024 depth picture that follows the ship (300 units across on the rail, 440 in the arena).
- **Reflections**: on Lyria and Nexus the world is drawn once more from under the mirror at half size. `World.mirror()` says where the mirror lies.
- **More depth**: far layers in the sky shader; the far battle is `FAR_FIGHT` in `src/game/ambient.ts` (three groups of four, 640 to 700 units off).
- **Living worlds** (`lifeFlags`, `lifeTrees`, `lifeFalls`, `lifeTraffic`, `lifeFloes` in `src/level/scene.ts`): each kind is a handful of models for the whole route, so they cost a few draws a world, not one each.
- **Destruction that stays** (`Ambient.scar`, `Ambient.wreck`): 13 blocks a scar, the newest 48 kept, wrecks burn for 8 to 14 seconds.
- **Impact frames** (`Fx.impact`): two frames, then 0.16 seconds of lines; 0.7 seconds apart at the least.
- **Weather** (`WEATHER` in `src/game/ambient.ts`): 80 to 190 pieces in a box of air round the ship.
- **Camera work** (`CAM_MOVES` in `src/game/camera.ts`): lean 4.5 degrees, 5 units further back under boost, a close-up of 0.8 seconds with 12 degrees less field of view and 0.3 seconds of slow motion.

### The ship (0.24)

All ten of the ship ideas, S1 to S10. All of it is a suggestion until confirmed. It is looks only: nothing here changes how the ship flies, what it can take or what it does to anything else (`src/game/shiplook.ts` says what happens when; the parts are in `src/entities/sunlance.ts`).

- **Battle damage**: the canopy cracks under 50% armour, panels are missing under 45% (`SHIP_LOOK.crack`, `.holes`). A repair taken after the armour has been under 60% patches the ship.
- **Weapons you can see**: a pair of guns for each cannon fit; recoil 1.1 voxels over 0.1 seconds; barrels glow above 30% heat (a shot adds 11%, 42% is lost a second); bombs under the belly drawn by count.
- **Upgrades you can see** (`sunlanceKit`): the ship is built again only when what it carries has changed (`World.refit`).
- **Engine and air**: afterburner cones under boost; dust below 24 units (`SHIP_LOOK.dustBelow`), never on the pad.
- **Lights**: landing lights in `SHIP_LOOK.dark` worlds; the underside takes the colour in `SHIP_LOOK.under` (a new `uUnder` in the voxel material).
- **Moving parts**: air brakes, thrust vanes, canards, landing gear (`GEAR`), a hinged canopy.
- **Finer model**: `sunlanceFine()` is drawn only when `ShipLook.close` is set (menus, archive, intro, launch).
- **Power on the hull**: `nosePower()` strips drawn by charge; the shield shell's panels are pushed out as the ripple passes (`ShipLook.rippleStep`).
- **Paint and markings**: seven schemes in `PAINTS`; `ART_NAMES`; kill marks from `settings.kills` (one for every 25, up to 20); boss marks from the missions finished (up to 5).
- **Nero**: head look, flinch (0.32 seconds) and a visor that shows blasts of size 4 or more within 560 units ahead.

### The weapons (0.25)

All ten of the weapon ideas, W1 to W10. All of it is a suggestion until confirmed: the brief names twin cannons, lock-on missiles, a charged blast and plasma bombs, and none of what follows. The numbers are in `src/config.ts` (`FEEL`, `BLAST2`, `TORPEDO`, `BOMBAIM`, `GUNS`, `ALT`, `MOD`, `GUARD`, `RANKS`). No new recordings were bought: each new sound is one the game already has, played at another pitch.

- **W1. Hits you can feel.** Four ticks flash round the crosshair when one of the ship's own shots takes armour off something (amber when the weapon is the one that target is weak to; a wider white-and-red set on a kill). Sparks grow with the damage (3 to 16). An enemy that is hit is knocked back up to 1.6 units and rolls for 0.16 seconds: a look only, where it can be hit does not move. A kill holds the picture for 0.045 seconds (0.085 for a heavy, gunship, Scythe or Phase Hunter), at most once every 0.3 seconds; Settings, FREEZE ON A KILL turns it off.
- **W2. A gun for each cannon level.** TWIN: cyan needles, one barrel after the other. WIDE: three blue darts with a broad head and a flash across both barrels, at a higher pitch. HEAVY: two white slugs with a blue collar, both barrels at once. Damage and rate are as they were.
- **W3. Two-stage charged blast.** Fire held past a full charge builds a second stage in 1.2 seconds more (charge coils shorten it too). Let go then and the blast is the big one: 85 on what it strikes, 42 on everything within 82 units (the ordinary blast is 45, 24 and 50).
- **W4. Heavy torpedo.** A lock kept on one target for two seconds arms it (the lock reads TORPEDO). MISSILE then fires one slow torpedo instead of the salvo: 95, plus 35 for each extra missile rack, half of that to everything within 46 units, and the racks take half as long again to reload. Fired sooner, or with marks, the missiles are as before.
- **W5. A bomb you can aim.** A tap throws the bomb as before. Holding the button stretches the throw for up to 2.4 seconds; it goes off 0.3 seconds after the button is let go (or on a second press, or on contact). A ring on the ground runs ahead of it to where it will go off. Set off within 70 units of the ground it leaves a patch 70 units wide burning for 4.5 seconds: 34 a second to enemies on or near the ground. The patch never hurts the ship.
- **W6. Pick your cannon in the hangar.** HANGAR, WEAPONS. BLASTER (what the ship had). SCATTER, 300 salvage: a cone of 5, 7 then 9 short-range pellets. LANCE, 500 salvage: one fast bolt of 26, 34 then 42 that goes on through 1, 2 then 3 targets. The cannon power-ups raise whichever is fitted through its three levels.
- **W7. A second weapon** on its own button, chosen in the same menu, all three free. RAIL SHOT: 55 to everything on one straight line, ready again in 3.5 seconds. CHAIN LIGHTNING: 42 to what is nearest the crosshair, then 32, 24, 18 and 12 to up to four more within 180 units of each other, 5 seconds. FLAK BURST: a shell that goes off beside the first thing it reaches or after 270 units, 36 to everything within 85 units, and enemy shots in the ball are cleared, 4 seconds.
- **W8. Weapon mods.** Three new pick-ups, two in each of Velta, Draxis, Nexus and Lyria and none on Koran: PIERCING (each cannon bolt goes through two more targets), RICOCHET (a bolt that strikes flies on to the nearest other target at 70%) and EXPLOSIVE (half as much again on what is struck, half to what is within 28 units). Each lasts 20 seconds; a new one replaces the one in hand.
- **W9. Wing drone orders.** With drones out, one button changes them between ATTACK (they fire with the ship, as before) and GUARD (they hold their fire, and each shoots down one enemy shot or missile within 150 units of the ship every 0.3 seconds).
- **W10. Weapons that grow with use.** Kills are counted for the cannons, missiles, plasma bombs, charged blast and second weapon. A weapon gains a rank at 10, 25, 50, 100 and 200 kills (three times as many for the cannons), and each rank adds 3% to its damage for good, 15% at most. The ranks are on the weapons screen, a new rank is announced in flight, and the counts are saved when a mission ends.

### More room, new ways in and floor guns (0.26)

Three things Philip asked for on 28 November 2026: enemies that come in from different directions instead of always flying past from behind, gun turrets on the floor with warnings from a teammate, and stages and arenas at least 30% bigger because they felt cramped. How each was read is set out here, and all of it is a suggestion until confirmed. The numbers are in `src/config.ts` (`WINDOW`, `ARENA`, `ENTRY`, `MOVE`, `FLOOR`) and `src/level/far.ts` (`ROOM`). Nothing was bought.

**More room.** "30% bigger" was read as room to fly in, not as longer missions.

- The lane the ship flies in is 182 units either side of the route, from 140, and the canyon floor and walls are 30% further apart with it.
- The window the ship can move in is 146 units tall, from 112: it flies from 20 to 166 above the floor (it was 20 to 132).
- Every boss arena is 30% longer and wider again: 561 units either side of its middle (431 before), 1,877 long (1,444), with its ceiling at 384 (300). Each arena's own plan was stretched with it, so its cover, devices, hazards, spans, rings and wrecks stand in the same pattern, further apart. The boss stands 967 past the arena's mouth (744).
- The missions are no longer. The rails end where they did, the waves come where they did, and the rail speed is unchanged.
- Bridges, pipe runs, hoops, roof beams and lines of traffic that crossed over the lane for looks were lifted by 34, so that they are as far above the ship's ceiling as they were. On Koran two rock arches and the masts and huts of the outpost now stand in the edge of the wider window: they are solid, as they always were, and can be flown round.

**New ways in.** Before 0.26 every flier of a kind came in the same way (fighters past the ship's shoulder from behind, drones up from below, the big ones down from above). Now each wave draws its way in:

- circling in from the left or right (30 in 100), from above (22) or from below (14): the enemy starts out at the range it will hold, well out to the side, above or below, and sweeps round to its place;
- straight down (12) or straight up (12), starting at range instead of close to;
- the old pass from behind the shoulder (10), kept as one way among six.
- In 45 waves in 100 the whole wave comes the same way together; in the rest each enemy draws its own. The places they take in the picture are drawn too, so two waves of the same kind do not look alike. A shield drone comes in the way the enemy it guards does.
- Whatever the way in, the end is the same: the enemy turns to face the ship, takes its attack posture flying backwards ahead of it, and only then fires.
- Fighters (Razorwing, Sandsting, Hunter Drone) no longer hold one place: every 5 to 9 seconds each slides across to another part of the picture, clear of the others, and two that cross part up and down instead of passing through each other.
- The hard rule holds: nothing closes in. No enemy's distance ahead of the ship shrinks faster than 10 units a second on any way in, the nearest any of them comes is 100 ahead, and none comes in beside or behind the ship at its own range.

**Floor guns.** Groups of gun turrets come up out of the canyon floor: 4 groups on Koran, 5 on Velta, 6 on Draxis and Lyria, 7 on Nexus, spread evenly along the route, two or three guns to a group (to the left, to the right, one each side, or three across).

- 900 units before a group the wingman calls it on the radio and names the side ("GUNS IN THE FLOOR, LEFT SIDE, N-01!"), and the screen says FLOOR GUNS AHEAD with the side.
- 660 units before it the guns come up through the floor in a burst of dust. They cannot fire or be locked while they rise.
- Each has 50 armour and fires a slow shot every 1.7 seconds, only at a ship in front of it. Like every ground gun it is out of the fight once passed, and it is weak to missiles.
- They are extra: they do not belong to a wave, so an area clears without them, but each one shot down counts as a kill.
- Since 0.27 the calls are spoken, in the voice of the wingman who flies that world (see the next section). In 0.26 they were text only.

**Also fixed.** A Razorwing that was hit and lived could be left in a state that only has meaning in free flight: on the rails it then never fired or moved again. That goes back to when the rails were introduced, and may be part of why enemies seemed to "stay there".

### Spoken floor gun calls and more enemy fire (0.27)

Two things Philip asked for on 28 November 2026, after 0.26: pay for the recordings of the wingman's floor gun warnings, and turn the enemy's fire up "a bit" so that the game is about as hard as it was before the stages grew, not easier. Both are suggestions in their detail until confirmed. The numbers are in `src/config.ts` (`FIRE`).

**The calls are spoken.** The four floor gun calls were recorded in both wingmen's voices on Higgsfield (EMBER is Quinn, ANVIL is Harrison, as before): eight lines and one retake, 4.14 credits. They are in the common voice pack, so they are ready on every world. The spoken words are the text on the screen ("N-01" is said "N zero one"). Nobody has listened to them: each take was measured and passed through speech-to-text, and one of ANVIL's was taken again because its first words did not come out clearly.

**Fixed with it.** On Velta and Nexus the calls were given by EMBER, with her portrait, until ANVIL had been met on that mission (the game only learned who the wingman was when he first appeared). The wingman is now known from the start of the mission, so ANVIL calls the guns on his two worlds.

**More fire.** What was measured first: the scripted pilot (skill 0.8) flew all five missions four times in 0.25 and four times in 0.26. It lost 254 armour a set in 0.25 and 120 in 0.26, with a wide spread from one set to the next (106 to 341, and 62 to 201). Looked at by cause, in the sets where the causes were listed, most of the difference was not fire: the pilot ran into scenery much less in the larger stages (about 110 armour a set before, 38 after), and the bosses' fire hit it about half as often in the larger arenas (53, then 25). Enemy shots on the way to the arena hit it about as often as before.

So fire was turned up by one setting, and not by so much that it would stand in for flying into walls:

- Every gap between enemy volleys is a quarter shorter (`FIRE.pace` 0.75), which is a third more volleys: on the rails, for the Scythe's beam and the Phase Hunter, and for every boss's everyday fire. The arenas are 30% larger, so a boss's shot has that much further to fly, and it now fires about that much oftener. It applies on Easy, Normal and Hard alike.
- The bosses' named set pieces (the ones with a warning and a way out) come as often as they did. At the shorter gap they came back to back in a boss's last stage, which is more than "a bit".
- On the rails 62 shots in 100 are aimed at the ship and 38 a little off it (`FIRE.wide`); it was half and half.
- Shots are no faster and no larger, they still come only from in front, and nothing closes in.
- With this the pilot lost 177 armour a set over four sets (135 to 251), between the two older figures. It won 18 of the 20 missions without a retry. In the other two it was caught circling the Nexus flagship until its time ran out, unhurt: a fault in the pilot script (every target was open to it), which had cost it minutes on Nexus in 0.26 as well. The script now flies straight out when it has been inside the boss's keep-out ring for seven seconds, and with that it won the Nexus fight four times out of four in about 200 seconds, and then all five missions on the built copy without a retry (216 armour lost).

This is a measure of a scripted pilot, and a rough one. Whether it feels as hard as 0.25 did is for a person to say; `FIRE.pace` is the one number to move (lower is more fire).

### The Scrap-Hauler redrawn as a cold war machine (0.28)

On 29 November 2026 Philip asked for the first boss to be redesigned: "I want him to still remain tank with all the vulnerable points, but I want it to be a more less of like an animal and more like a tank, something cold, like from Star Wars." The whole design below is a suggestion until he confirms it. It is this build's own design, not a copy of any vehicle from a film. Nothing was bought.

**What it is now.** A white and steel armoured machine on its four track pods, squared off and the same on both sides where it can be:

- **A gun bay where the mouth was.** An armoured hood with a red leading edge, and under it a hull cannon with a slotted muzzle brake between two lighter guns, and one more gun in each bay wall. What was the lower jaw is a blast door, hinged like a ramp: it stands a little open, and drops when the bay fires. Two red charge bars glow on the back wall.
- **A casemate where the skull was.** Two white slabs with one sensor slit between them under a straight visor. The two eyes are two thin lights that travel along the slit to follow the ship (cold blue; red when it rages); the eyelids are shutters that slide down over the slit.
- **No horns, teeth, fangs, brow or nose.** No trophies, torn banners, kill tallies, chained fighter or spikes. No rust or sand paint.
- **Paint.** White slab armour, steel and gunmetal structure, red unit stripes, the white triangle from the painting on dark panels (flanks, tower, brow plate, roof), cold blue lamps and windows. Heat colours are left to the things that are hot: the core, the vent stacks, the grinder drums and the cracks and fires of its damage.
- **The rest, squared up.** The bridge is white over a steel base. The crane carries a sealed cargo pod, not a gutted fighter. The flag is a scanner that sweeps from side to side; the birds are four small sentry drones. The crest that rose from the skull in its rage is five radiator vanes. Its two turrets are in its own white, with the shapes they had.
- **Effects.** The bay vents white vapour where the furnace threw flame and embers, coolant drips where molten scrap dripped, the light it throws on the ground is cold, and in its rage the hull flushes red. Smoke and fire from the stacks, and the fires of its damage, are as they were.

**What did not change.** Every part stands where it stood and is the size it was, so everything that can be shot, and everything the ship can fly into, is the same: the two RIG TURRETs, the RADAR MAST, the two VENT STACKs, the two GRINDER ARMs, the MISSILE RACK and the COMMAND CORE behind its shutters, with the hit points, attacks, timings and damage of 0.27. Two small differences: the skull's heavy brow and the bridge of its nose were solid and are gone (four small blocks on the face, so there is slightly less to fly into there, and nothing new); and the cannon's muzzle reaches 9 units past the blast door, to the eye only: it cannot be struck.

**Renamed, to fit.** The attack that was FIRE BREATH is the MAIN GUN ("MAIN GUN  SHOOT THE MUZZLE"), and FURNACE WALL is BARRAGE WALL. They behave as before.

**Not changed, and worth a look.** The name Scrap-Hauler, Rixa's lines, the archive entry and the picture in the concept art gallery (the art pack's painting, which is the old idea). The roar and the whoosh of the old fire breath are still its sounds: new recordings would cost credits. In the code the parts keep their old names (`rigJaw`, `rigEye`, `rigFurnace`).

### On the Edge browser of an Xbox (0.29)

On 29 November 2026 Philip asked: "optimise all my games to work on the edge browser on my xbox as well". Everything below is a suggestion until he confirms it. **None of it has been tried on a console.** It follows what is written about that browser (Microsoft's own help page and the notes of a web emulator that runs there), and it was checked in a desktop browser told to call itself an Xbox. Nothing was bought.

**How that browser differs.** It starts in "browsing controls": the left stick moves a pointer, A clicks, and B goes back a page. A page hears nothing from the controller until the player holds the Menu button and chooses "Use game controls". The View button stays the browser's (held, it is full screen), and so does a held Menu button. A page cannot make that switch itself.

**What the game does about it.** It knows it is on an Xbox from the browser's name (or `?xbox` in the address, for trying it elsewhere), and then:

- **It says what to do until the controller reaches it.** A box at the top reads "HOLD THE MENU BUTTON, THEN CHOOSE USE GAME CONTROLS" and "HOLD THE VIEW BUTTON FOR FULL SCREEN". The moment the game hears the controller it changes to "CONTROLLER READY" with how to pause, and goes after seven seconds. If the pointer starts moving again after the controller has been quiet for three seconds, the box comes back.
- **The prompts are the controller's from the first screen** (the title says PRESS A), and the browser's pointer never turns them into keyboard prompts.
- **The browser's pointer works the menus.** Moving it over a line picks the line and A clicks it, so the game can be started before the switch is made.
- **The pointer is never captured or hidden**, so the browser's own menu can always be reached.
- **A second way to pause:** click both sticks together. The Menu button still pauses where the browser passes it on. Pressed together, the sticks do not fire the second weapon or order the drones.
- **One press of B does not throw the game away.** After the first press of anything, one step back in the browser lands on the game again, paused, with a line saying why. A second step back does leave.
- **Sound is asked for again on every press**, in case the first press did not start it.

**For televisions.** SCREEN EDGE in Settings pulls the picture, the HUD and the menus in from the edge by 2, 4, 6 or 8 in 100, for a set that cuts the edges off. It is at FULL SCREEN to begin with.

**For a slow machine.** AUTO GRAPHICS in Settings (on to begin with, on every device): when the picture has run under 42 frames a second for five seconds of flying, the game switches off reflections and cast shadows; if it is still slow, glow and haze; then one step down in resolution; and each time it says GRAPHICS LOWERED TO KEEP IT SMOOTH. It never switches anything back on by itself. LEAVE AS SET turns it off.

**Three things only the player can do, on the console.** Hold Menu and choose "Use game controls". Hold View for full screen. And in the browser's Settings, turn off "Apps can add a border" (it draws a border round the page and is said to slow games down).

**Not known.** Whether an Xbox One is fast enough, how much memory the browser allows a page (the game's page is 1.3 MB; its 27 MB of recorded sound and paintings are 74 separate files fetched as they are wanted, and no more than three tunes are held ready at once, so it should not ask for much), and whether the browser's name really says "Xbox" on every console. If the box does not appear on the Xbox, adding `?xbox` to the address forces it.

### The charge shot as a power-up (0.30)

On 29 November 2026 Philip wrote: "I feel like the charge shot should be a power up that you can find in the stage disappears if the player takes critical. Damage to the ship". Everything below is a suggestion until he confirms it. Nothing was bought.

- **The ship no longer starts with the charged blast.** Holding fire fires the cannons and nothing else, until the CHARGE pick-up is collected.
- **The pick-up.** A white ball of energy between two coils, in a pale blue frame, marked CHARGE. Collecting it says "CHARGE SHOT  HOLD FIRE, THEN LET GO", and from then on the blast works as it did, second stage and all.
- **Where it is found.** Two on the rails of every world: one early, before the fighting gets thick, and one late, before the arena. And a ship that reaches the boss arena without it finds one waiting 300 units in front of it.
- **How it is lost.** "Critical damage" was read as the armour going critical: a hit that leaves less than 30 armour, which is where the armour bar turns red and the alarm starts. The game says CHARGE SHOT LOST, and whatever had been charged goes with it. Using an extra life loses it too. A repair does not bring it back: another has to be found.
- **Picked up while the armour is already critical**, it is kept until the next hit.
- **A second one while the first is held** is a little armour and a bonus, like any power-up the ship has no room for.
- **The checkpoint remembers it**, as it remembers the cannons.
- **On screen.** With the charge shot aboard, its empty gauge sits under the crosshair all the time, so a glance says whether the ship has it. When it is lost the gauge flashes red and goes. The line about charging a blast at the start of a mission is gone, since there is nothing to charge yet.
- **Not changed:** how the blast charges, what it hits and how hard; the CHARGE COILS upgrade; every other power-up. The scripted pilot never used the blast, so its results say nothing about how much harder this makes the game.

### The camera stays on the ship (0.31)

On 29 November 2026, after playing on the Xbox and the iPad, Philip wrote: "Ensure the camera stays in the right view. I felt sometimes ... the camera drifted either to the left or to the right. It kind of needs to stay centered on the ship no matter which way he rolls." What was found and changed is below; that it is the drift he saw is this build's reading until he confirms it.

- **What was wrong.** On the rails the camera followed only nine tenths of the ship's way across the lane. That was barely noticeable when the lanes were narrow, but they have been widened since (0.26), and measured on Koran the ship sat three quarters of the way to the side of the picture at the edge of the lane, and stayed there until it was flown back.
- **On the rails the camera now stays on the ship**, right out to both edges of the lane, top and bottom too. While the ship is moving it sits a touch ahead of centre (under a tenth of the way to the side) and is back in the middle as soon as the stick is let go. A barrel roll either way and a slide leave it in the middle.
- **The close-up on the last enemy of a wave no longer turns the camera** towards the blast. It still closes in for a moment, with the slow motion.
- **A knock off the scenery** used to throw the ship out of the middle of the picture for an instant. The camera now goes with the ship.
- **Low over the ground, rolled over,** the camera being kept out of the ground used to slide the ship to one side. It now turns to keep the ship where it was.
- **Not changed:** the few degrees the camera leans into a slide, how it drops back under boost, the three views, free flight in the arena (which was already centred), and the ship's height in the picture.

### A portrait for EMBER (0.32)

On 30 November 2026 Philip asked "Have we got character art for Ember?" (there was none: her radio face was a helmet built from boxes), then wrote "Yeah, make a proper portrait for her" and "Use ChatGPT". Her look is a suggestion until he confirms it. Nothing was bought.

- **The picture** was drawn in Philip's own ChatGPT chat for Palax concepts, asked for in the style of the Rixa, Vorax and Selaen portraits made there: a woman in her late twenties, brown skin, short black hair with a copper streak, a scar through her left eyebrow, an amber-gold flight suit with white shoulder panels and a graphite collar, and a headset with a cyan light. One picture was made and it was used. It is kept in `art/extra/ember-portrait.jpg` (a 687 pixel capture of the screen; the chat holds the full 1254 pixel picture).
- **On the radio** her face replaces the block helmet whenever she speaks, on Koran, Draxis and Lyria. It is shrunk to the radio's 40 pixels like the others, in Koran's colours and ten of her own (`OWN.ember` in `src/ui/portraits.ts`).
- **In the archive gallery** her picture is under FACTIONS (`ART.ember`, `public/assets/palax/characters/ember.webp`).
- **Not changed:** her name, her lines, her voice, her gold Sunlance, and her archive entry, which still says she is a suggested wingman. ANVIL keeps his block helmet (until 0.33).

### All the outstanding art, and the radio as a television (0.33)

On 30 November 2026 Philip wrote "do all the outstanding art." Everything below was drawn in his own ChatGPT chat for Palax concepts, as he had asked for EMBER's portrait, with the pictures already in the game shown to it as references. Every look here is a suggestion until he confirms it. Nothing was bought.

- **Portraits.** ANVIL has his first: a heavy-set man in his forties, shaved head, grey stubble, a scar on his cheek, a graphite flight suit and a headset with an amber light (graphite and amber are his Sunlance's colours). Nero has a portrait drawn as a portrait, facing the viewer; his old one was cut from the title painting. Vorax has a picture of his own. Rixa and Selaen are redrawn large from their sheets. Selaen came out a shade more tan than on the banners sheet, as on her named sheet.
- **Radio faces.** Nero, Rixa, Selaen, Vorax and ANVIL get new 40 pixel faces shrunk from these, in Koran's colours and twelve of their own each (`OWN` in `src/ui/portraits.ts`). The hand-typed pixel faces for Nero and Rixa are gone. The Lyria signal keeps its drawing from boxes: it is a signal, not a person.
- **The radio as an 80s television.** Philip, on seeing EMBER's radio picture: "That picture looks a bit clean ... there needs to be an effect that it looks like maybe like an 80s TV is coming through from a TV screen." Every radio face is now drawn through `tvFace()` in `src/ui/portraits.ts`: the tube warms up from a bright line and rolls into place, shows scan lines, a bright bar drifting down, a faint ghost to the right, a little snow, a blue cast, a dark edge and rounded corners, lets a band of lines slip sideways now and then, and shuts down to a line. Rixa, Selaen, Vorax and the signal come through rougher, as a signal breaking in. Nothing flashes: the changes are small and stay inside the 40 pixel picture.
- **Mouths that move.** "animate it. Just a little, make her mouth move, like she's saying the words", then "do the same animation for all people that speak." Each face has its mouth marked (`MOUTH`); the jaw drops one or two pixels and the mouth goes dark. The words on screen drive it (`mouthShape()`): open on vowels, shut on M, B and P and between words, spread over the length of the recorded line. The Lyria signal has no face, so its light beats instead.
- **On the painted screens** the radio portrait (briefing, cutscenes) has the scan lines, the drifting bar and the blue cast in CSS. Its mouth does not move: at that size it needs drawn frames.
- **Worlds.** Koran, Velta, Draxis, Nexus and Lyria and the system map are redrawn 1368 pixels wide and three times as wide as tall, without the lettering the old panels carried. The screens that show them took the new shape without a change.
- **Cutscene frames.** Nero in the hangar, the crew, the two formation frames, the cockpit and the sunset are redrawn 1368 pixels wide. The crew frame keeps its four people; the small formation frame has five ships where the old one had four.
- **Gallery.** NERO gains the portrait; FACTIONS gains VORAX and ANVIL beside EMBER. 36 pictures now.
- **Sources** are in `art/extra/` as JPEG captures of the screen (the chat holds the full pictures). `scripts/build-assets.py` cuts the game's copies from them.
- **Drawn then, used since 0.34:** six story pictures, one for each of Nero's observations in the missions and two for the Nexus ones (`art/extra/story-*.jpg`). They are the story scenes inside a mission (see 0.34 below).
- **Not changed:** the title painting, the menu painting, the UI kit, Nero's and the Sunlance's sheets, the enemy and boss panels, the faction sheets, the radio-window frame and the Solaris panel. They are the art pack's own.

### Walking legs, the cockpit close-up and story pictures in the missions (0.34)

On 30 November 2026 Philip wrote "build the walking legs for the scrap hauler and the cockpit close-up cutscene and story scenes with pictures inside a mission." All three were on the Not built yet list. How each was built is a suggestion until he confirms it. Nothing was bought.

**The Scrap-Hauler's legs** (`src/entities/scraphauler.ts`, `src/game/boss.ts`)

- The four track pods are replaced by four legs, as in its painting: a hip housing on each corner of the hull, a thigh that goes up and out to a knee, a shin down to a wide armoured foot. The feet stand outside the hull's width, so the machine reads as a walker from the front, where the player always is.
- It walks as a four-legged machine does at a slow pace: opposite corners move together, and never more than two feet are off the ground. A planted foot stays on its spot while the hull travels over it; when the hull has gone half a stride past, that pair lifts, swings and comes down. Each footfall throws dust, thuds (the slam sound, lower and quieter) and shakes the camera when the ship is near. After standing still a moment it brings its feet back under it.
- The legs are posed from where the feet are (`poseLegs()`): the knee is found from the hip, the foot and the two lengths, so the legs stay their length and bend as the hull rises and dips. The hull dips a little with each step.
- **It still never walks at the ship.** The drive that decided where the treads took it is unchanged: it stands its ground or backs away. Only how it is carried changed.
- Boulders on its line are crushed under the feet as they were under the treads, and grow back behind it.
- Each leg is solid and stops shots, as each pod did.
- The set piece TREAD QUAKE is GROUND STOMP: the same timing, reach and damage, shown as the rig dropping on its legs.

**The cockpit close-up** (`src/game/camera.ts`, `src/game/world.ts`, `src/game/shiplook.ts`, `src/entities/sunlance.ts`)

- Before the launch from the Koran pad there is a three second scene on Nero in his seat. First set-up: from over the nose on his left, canopy open; he looks up from his panel and the canopy comes down over him and locks. Second set-up: close and head on, through the front hoop of the canopy; his visor drops and lights cyan as the ship's systems come on, and he looks ahead. Then the launch runs as it always did, with the canopy already shut.
- Nothing is said in it and the mission clock does not start. Fire skips it and the launch together, after its first half second. A restart goes straight to the canyon, as before.
- For the scene Nero has a helmet and a face (`neroHeadFine()`): a white flight helmet with an orange stripe, earphones with a light each, a rim round the visor, eyes, brows, a nose, a beard and lower lip, a chin strap and a boom microphone; and round him (`neroTorsoFine()`) a collar ring, straps and a buckle, shoulder pads, a seat with a headrest, side consoles and a sight on the coaming. They are only drawn when the camera is near (the hangar, cutscenes, the launch). The helmet follows the cockpit painting.
- The canopy glass is drawn thinner during the scene so that he shows through it.
- On the other four worlds, which have no pad, the drop begins with 1.3 seconds of the head-on set-up, visor down, before the camera pulls out to the dive.

**Story pictures inside a mission** (`src/ui/stills.ts`, `src/ui/stilldata.ts`, `scripts/build-stills.py`)

- The game already said something at two set places in each mission (`MOMENTS` in `src/story.ts`): an observation of Nero's, or the enemy's leader breaking in. Each now brings a picture up on the flight screen for as long as the words are on, in a window under the radio box labelled VISUAL (what Nero sees) or INCOMING (who has broken in).
- Koran: the raider with engines too clean to be Jackal work; Rixa. Velta: the pods on the roots; Selaen. Draxis: the empty slipway; Vorax. Nexus: the ring on fire and calling for help; the flagship with its dishes turned away. Lyria: the Sunlance under the ice with its beacon still lit; and the signal, which has no picture, as the trace of itself.
- **Nothing stops for it.** The ship keeps its speed, enemies keep coming, the controls stay live. It is a picture beside the words, not a pause.
- When the wingman answers Nero, the picture stays up for the answer.
- The pictures come through the same tube as the radio faces of 0.33: a bright line that opens out, scan lines, the drifting bar, a little snow, a slow drift across the picture, and a line again at the end. The enemy's come through rougher.
- Each still is 144 by 64 pixels in 36 colours of its own, shrunk from the pictures drawn in ChatGPT for 0.33 and written into the game as text, so it is in the pixel look, needs no download and works in the single-file copy. The window shows 128 of the 144 pixels and drifts across the rest.
- On a touch screen the window sits at the top right, clear of the stick and the buttons.

### What is canon and what is a suggestion

The brief asks that nothing be invented as canon. These came from the brief and the art pack: the five worlds and their mission names for Koran, Velta, Draxis and Nexus, the areas of each run, the Scythe Energy Ship and the Phase Hunter, and the bosses Thorn Spine with its Seed Core, Magma Titan and Obsidian Dreadnought, with the order in which the Dreadnought comes apart (turrets, shield nodes, engines, core).

Everything else on the four new worlds is a suggestion until it is confirmed:

- All of Lyria. The brief gives only a sketch and marks it as a suggestion: the name "Icebound Signal", a frozen valley, an ice cavern, an abandoned station and an unknown boss. The Signal Core, its look, its fight and its radio lines are made up for this build.
- The shapes of all four new bosses, their hit points, attack patterns and timings. Since 0.16 the Magma Titan's shape follows the standalone Magma Titan illustration, which the brief names as its main reference; its numbers and attacks are still this build's.
- The radio portrait for the unknown signal is drawn by the game from boxes. EMBER's portrait (0.32) and ANVIL's (0.33) are this build's, and so is the whole look of each. The 0.33 portraits of Nero, Rixa, Selaen and Vorax and the redrawn worlds and cutscene frames follow the art pack but are new drawings, not the pack's own; where they differ from the pack, the pack is the approved one.
- Everything in the 0.16 list above: the wingmen EMBER and ANVIL, their names, lines and behaviour (the brief approves no wingmen); the story moments; the grades, medals, salvage and the six upgrades with all their numbers (the brief leaves scoring and progression open); the tunes; which systems the Scrap-Hauler loses between its turrets and its core; and what stands in the new stretches of each route.
- Everything in the 0.30 section above: the charge shot as a pick-up is Philip's idea; where the pick-ups are, how many, what counts as critical damage and how it shows on screen are this build's.
- Everything in the 0.29 section above: the Xbox help and its wording, both sticks to pause, the trapped step back, SCREEN EDGE and AUTO GRAPHICS with their numbers. None of it has been tried on a console.
- Everything in the 0.28 section above: the whole look of the redrawn Scrap-Hauler, and the two attack names changed to fit it. It no longer follows its painting, at Philip's request.
- Everything in the 0.27 section above: the wingmen's voices and takes, and how much oftener the enemy fires.
- Everything in the 0.26 section above: how much larger the stages are and what that was taken to mean, every way in and how often each is drawn, how often fighters change places, and the floor guns with their numbers, places and radio lines.
- Everything in the 0.21 section above: every moving part, the plates and wounds, the three shapes of each boss, the eyes, the heartbeat, the camps, drones, birds and shuttles, the tridents, tallies, hull number, dead probe and frozen fighter, and each death. The Scrap-Hauler and the Dreadnought follow their paintings only as far as described there; the Thorn Spine and the Signal Core have no painting.
- Everything in the 0.20 section above: the hazards and their names, the spans and rings, the supply drops, the fence, the changes of light, the wrecks of the lost squadron (the brief says nothing of what became of it), and every number in the boss rules.
- Everything in the 0.19 section above: the arena names and layouts, the cover and devices, how the ground changes, which weapons can be shot off, the stagger rules and every set-piece attack with its name and numbers.
- Faction paint on the new worlds (Verdant, Legion and Frost versions of the Koran enemies), every radio line, every menu and results line, the names of fixed guns and boss parts.
- The order of the missions after Koran, and which power-up is placed on which world.
- **The story that joins the missions is a draft.** The brief gives the system, the worlds, the factions and their leaders, Nero and the Sunlance, each mission's job, and that Nero is looking for his missing squadron and for the hidden forces pulling Palax apart. It leaves open Nero's past, what happened to the squadron, how the factions stand with one another and who is behind it all. This build's draft: the Jackals are being armed by someone (Koran); their engines were grown on Velta, and the Seed Core was bound for Draxis (Velta); the Legion needed it for a flagship and armed the Jackals as a distraction (Draxis); the flagship goes for the capital (Nexus); and every order it was given followed a signal from Lyria, which the squadron was tracing when it vanished (Lyria). The ending leaves it open who sent the signal. Selaen's and Vorax's motives, the order of the planets from the sun, and every line in the intros, the debriefs and the starred archive lines belong to this draft.

## What is in the Koran mission

- One connected voxel canyon with six landmarks: canyon rim, narrow canyon, broken mining bridge, raider settlement, dust storm passage and the Scrap-Hauler arena.
- A wide canyon, since 0.13: the floor is about 475 units across on average (365 before) and never under 300, and the lane the ship flies in is 140 units either side of the middle (it was 100 to 120). Buttes and spires stand beside the lane, never in it.
- An old ore railway runs the length of the canyon floor under the ship, with trackside lamps and abandoned wagons. Loose rock lies across the floor. Pipe bridges and lamp cables cross overhead. Scaffolding, pipelines, shanties and cranes hang on the walls; wind turbines and refineries stand on the rim against the sky; pumps, wrecks, camps, derricks, tanks and banners fill the floor out to the sides, and the outpost spreads across the wider ground.
- On rails from the rim to the arena. The ship is carried down the canyon; the stick moves it inside a flight window and swings the nose, which is where the guns point. Brake slows the run so you can line up, boost speeds it up. Rock and structures cost armour when you clip them but never stop the run.
- Enemies arrive in waves and hold formation in front of you on the rails. Each one sweeps into the picture close ahead of the ship (fighters from the sides, drones up from the canyon floor, the gunship down from above, skiffs along the ground), flies away from you to its place, turns round to face you, flares into an attack posture with a red glint at the nose, and only then opens fire. Nothing waits at a post for you to fly up to, the distance to an enemy never closes by more than a crawl (10 units a second, against a cruise of 84), none flies at the player or past them, and nothing attacks from behind. Once there it stays: an enemy does not leave until it is shot down, and it follows you from one part of the canyon into the next. No more than eight fly in front of the ship at once; the next wave waits its turn and comes in when there is room, or a moment after the sky is emptied. Their shots are slow and fat: one takes about two seconds to cross from the enemy to the ship, it is aimed at where the ship is now, and about half are near misses, so a shot can be seen coming and flown round. The formation shares its fire (one volley every 0.85 seconds however many are on screen). The two ground turrets are buildings, so those are still flown past. Anything still flying when the canyon ends is left behind at the cut to the Scrap-Hauler.
- Barrel roll: one press spins the ship right round, slides it sideways and knocks away any bolt that reaches it. It is ready again in under half a second. A ROLL gauge sits under the boost bar, and a pilot who is hit before ever rolling is shown how.
- Free flight at the Scrap-Hauler: fast roll, dive speed gain, climb speed loss, turn drag, stalls and recovery. Fly out of the arena and the ship barrel-rolls round to face the rig again by itself. Three Hunter Drones guard the rig; they use guns only and only shoot from in front of you.
- Charged blast. Holding fire keeps the cannons firing and charges a blast in one second; a bar under the crosshair fills and a diamond marks what it will chase. Letting go launches it: a homing shot that does 45 damage to what it strikes and 24 to everything within 50 units. The next charge starts 0.9 seconds later.
- Cannon upgrades, picked up as GUN: twin bolts, then a wide spread (the usual bolt plus two angled outward), then heavy bolts from both guns at once. A hit of 10 damage or more knocks the cannons down one level.
- Power-ups, each a glowing cube with a label on the HUD. Koran, the first level, carries only the plain ones (GUN, M, B, the two repairs and the hidden 1UP), six on the rails at least 500 units apart and three in the arena. SHLD, BOOST, RAPID and WING are placed on the later worlds (`railPickups` in each file under `src/level/`).
  - M: one more homing missile per salvo, up to three. B: a plasma bomb, carry up to three.
  - `+` and `++`: armour repair, 25 and 60.
  - SHLD: a shield bubble that absorbs three hits, then pops. A hoop round the ship loses a side with each hit.
  - BOOST: overdrive. Fills the tank and makes boosting free for six seconds.
  - RAPID: double fire rate for eight seconds.
  - WING: two wing drones beside the ship that copy every shot for thirty seconds.
  - 1UP: an extra life. At zero armour the ship carries on with full armour and two and a half seconds of safety. There is one in the mission, off the main line: under the broken bridge, behind the left-hand pylon. It has no HUD marker until you are close and does not drift to the ship.
  - A spare pick-up of something already full gives 10 armour and 200 points.
- Score rings. Two chains of five gold rings on the rails, before the bridge and after it. Each ring is 50 points; all five in a row is 500 more and extends the armour bar by 20 (100, then 120, then 140).
- Score: enemies, rings and the rig add to a score shown at the top of the screen and on the results.
- Drops: the gunship drops a plasma bomb and each Shield Drone drops a small repair.
- Lock-on missiles, plasma bomb (165-unit blast, 130 damage, clears enemy shots), collision damage, checkpoint and restart. The checkpoint keeps missiles, bombs, cannon level, extended armour and the extra life.
- Enemies: Sandsting interceptors, Razorwings, Hunter Drones, Shield Drones, Sand Skiffs, Energy Turrets, a Jackal Heavy Gunship and the Scrap-Hauler Command Rig (two turrets at 120 HP, then the core at 660 HP). The rig has an intro before the fight (skippable, shown once per mission), and whichever part is taking damage flashes white. Since 0.8 it is a skull-faced crawler 35 percent bigger than before: its eyes follow the ship, two grinder arms smash the floor, the furnace roars and breathes fire, its feet crush boulders (treads until 0.34), plates blow off and fires start as it is shot up, it rages below 35 percent core armour, and it dies in a six second sequence that ends with the jaw dropping off and one last blast.
- Shield Drones (24 HP) throw a teal shield over one other enemy. Nothing hurts that enemy, and it cannot be locked for missiles or caught by a plasma bomb, until the drone is destroyed. The drone itself does not shoot.
- Sand Skiffs (34 HP) race along the canyon floor ahead of the ship, kicking up dust and firing upward. Get low to hit them. They exist only on the rails.
- Encounters, in waves (the next wave comes at its place on the route, or sooner if you clear the sky): 11 Sandstings at the rim; 11 Razorwings and 2 Sand Skiffs in the narrows; 9 drones (one shielded) and a turret at the bridge; the shielded gunship with 8 Sandsting escorts and a turret at the settlement; 11 drones and 2 Sand Skiffs in the storm, then the boss. The kinds in each area follow the "recommended enemy placements" table in the brief; the numbers are higher since 0.7, when more to shoot was asked for.
- The Sunlance N-01, modelled on the concept sheet: a long pointed nose, an amber canopy with Nero inside (his head turns with the stick), stepped wings with orange tips and winglets, N-01 on the left wing and the Resistance emblem on the right, twin fins and layered armour plates.
  - It moves: the wings sweep back under boost and spread on the brake with both flaps down, the exhausts stretch with speed and flare when boost lights, the nose leads a climb or dive, it banks on a soft spring, and a barrel roll draws white ribbons off both wing tips.
  - It shows what it carries: the guns under the wings change with the cannon level, micro missiles hang on wing racks and drop clear before their motors light, and a charging blast glows at both muzzles.
  - It wears: scorched plates and smoke below 60 percent armour, more below 35, and below 30 the left wing tip is gone, the stump sparks and the right engine coughs. Repairs put it all back.
  - Power-ups show on the hull: the shield is a shimmering shell of panels that flares when hit, rapid fire runs the hull gold with gold dust, and the wing drones are small Sunlances in the same paint.
  - Red and green navigation lamps, a white strobe on the spine and a cyan instrument glow in the cockpit.
- Four paint schemes, chosen on the main menu: Resistance white from the start, stealth graphite for beating the Scrap-Hauler, Solaris gold for 8000 points in one run, desert camo for 50 enemies in one run. A locked scheme can be looked at on the turntable.
- Hangar menu: the Sunlance turns on a turntable on the Resistance pad with Nero standing beside it.
- Launch: starting from the menu, the nose comes round, the ship lifts off the pad and burns up over the mesa (fire skips it; restarts go straight in). After the rig dies, the Sunlance flies a victory lap round the wreck, rolling, behind the results.
- Radio box with pixel portraits of Nero and Rixa at five moments in the mission.
- The picture, since 0.10:
  - Explosions are a white flash, a fireball of cubes, a shock ring, tumbling debris, embers and smoke that lingers, and they light the rock, the enemies and the ship around them. So do cannon bolts, missiles, the plasma bomb (teal) and the boost exhaust. A big blast close by whites the frame out for an instant.
  - A low sun over the pilot's left shoulder throws long shadows across the canyon, and everything has a thin rim of light. The sky has drifting high cloud, Solaris with a halo and rays, ringed Nexus, green Velta and red Draxis.
  - Speed: streaks rush past under boost and the camera hums.
  - Weapons: bolts have a hot core and a fading tail, hits throw sparks along the direction of the shot, and ground hits kick up dust.
  - Enemies wear: at 60 and 30 percent armour they lose plates and chunks, scorch and trail smoke. More than half of the fliers, and always the gunship, do not just pop: they catch fire, corkscrew down and blow up on the canyon floor. A falling wreck only ever drops away ahead of the ship.
  - Dust storm: sand driven across the picture, hulks looming out of the murk, and lightning that lights the whole storm, with thunder.
  - The canyon is busier: turning bucket wheels and wind pumps, nodding pump jacks, cranes, cable cars with ore buckets, pipelines, wrecks, camps and blinking beacons, and banded rock strata with a salt line.
  - Each zone has its own colour grade, and the picture drifts from one to the next: clear warm morning at the rim, deep reds in the narrows, cold steel at the bridge, orange dusk at the outpost, washed-out storm, furnace red in the arena.
  - HUD: the lock reticle pulses with four circling ticks and fills a ring of dots while locking, pick-ups and the weapons panel show small icons, a wedge at the screen centre points at where a hit came from, and the radio portraits are 40x40.
  - The killing shot on the Scrap-Hauler and its final blast play in slow motion.
- Sound, since 0.11. Nothing is recorded: each of the 57 sounds is computed once, in layers, and played back like a recording.
  - Cannons are a hard snap, a falling zap with a metallic ring and a thump, alternating left and right. Heavy bolts bark lower. Jackal guns rasp, so theirs never sound like yours. The charged blast tears out with a deep drop.
  - Explosions are a crack, a fireball, a low boom, an uneven rumble and debris raining after. There are four small and three big takes, and each is played at a slightly different pitch, so no two are alike.
  - The plasma bomb has its own launch thump, and its blast pulls the air in first, then booms with lightning in it and a long shimmer.
  - Missiles clunk off the rack, light and pull away. Hits on armour tick and ring, hits on rock thud, a deflected bolt whines off, the shield crackles.
  - Everything is placed: left or right of the ship, quieter and duller with distance, a moment late when far off, with the echo of the canyon behind it.
  - Enemies have motors. The three nearest are always heard, each kind with its own: Sandsting rush, Razorwing scream, drone buzz, skiff throb, the gunship's chop. Fighters are heard sweeping in, their guns whine as they come to bear, and a burning wreck goes down with a long falling whine.
  - The Sunlance has a turbine roar, a low drone and a thin whine that climb with speed, an afterburner, and a muffled cockpit for half a second when the hull is hit.
  - Wind in the canyon; a howl, blown sand and rolling thunder in the storm.
  - The Scrap-Hauler: furnace and drive you can hear from across the arena (and since 0.34 its footfalls), a growling roar, hydraulics before an arm rears, tonnes of steel on rock when it lands, fire breath, a klaxon.
  - Slow motion drops the pitch of everything and dulls it.
  - Settings has a sound test that plays each sound on its own.
- 456x248 picture scaled with hard pixels, 30-colour Koran palette, dithered fog and dust, cyan player bolts, red and orange enemy bolts, voxel explosions, pixel HUD.
- Start menu, mission select, controls, settings, pause, game over and mission complete with results.

## What came from the concept art

The art pack (`PALAX_All_Concept_Art_and_Assets_Claude_Handoff.zip`, kept in the project files, not in this repository) was used as reference for shape and colour. Nothing in the game is a flat copy of a concept image except the two radio portraits, which are Philip's own character art shrunk to 40x40 and matched to the game palette.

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

Used loosely since 0.14, from their descriptions and not yet checked sheet against model: the Scythe Energy Ship, the Phase Hunter, the Magma Titan, and the Velta, Draxis and Nexus level sheets. Not used: the six-world system sheets and the exploratory enemy line-ups (the pack marks those as not canon). In the pack, the folders `04_Hunter_Combat_Drone` and `05_Jackal_Heavy_Gunship` hold each other's sheet.

## Project structure

```
src/config.ts          tuning numbers for flight, weapons, enemies and the boss
src/palette.ts         the colour table of each world
src/render/            low-resolution renderer, shaders, voxel model builder, particles and bolts
src/level/terrain.ts   canyon route and heightmap voxel terrain
src/story.ts           the prologue, each mission's story, briefing and debrief lines, and the archive (brief lines and draft lines kept apart)
src/level/level.ts     what a world is: areas, waves, pick-ups, theme, radio lines
src/level/levels.ts    the five worlds, in campaign order
src/level/scene.ts     shared scenery builder: arches, spans, gun pedestals, rivers
src/level/koran.ts     Koran: landmarks, props, zones, collision boxes
src/level/velta.ts, draxis.ts, nexus.ts, lyria.ts   the four later worlds, tables and scenery
src/entities/sunlance.ts the Sunlance: hull, swing wings, cockpit, guns, racks, damage, paint schemes, wing drone, turntable
src/entities/factions.ts Scythe, Phase Hunter and the faction paint for the later worlds
src/entities/models.ts Razorwing, Sandsting, Hunter Drone, Shield Drone, Sand Skiff, Gunship, turret models
src/entities/pickups.ts power-up cubes, wing drone and score ring models
src/game/powers.ts     charged blast, cannon levels, shield bubble, overdrive, rapid fire, wing drones, rings, extra life
src/game/              input, flight (rails and free), chase camera, enemies, boss, world rules, power-ups
src/game/props.ts      0.22: scenery beside the route that can be shot to take out what is near it
src/game/ambient.ts    0.23: weather, the far battle in the sky, scorch marks and burning wrecks
src/game/arms.ts       0.25: the second weapon, the burning patch, drones on guard, the hit marker and freeze, weapon ranks
src/game/shiplook.ts   0.24: how the ship looks from moment to moment: damage, recoil and hot barrels, dust, lights, moving parts, the shield ripple, Nero
src/game/bosskit.ts    what every later boss is built from: parts to shoot off, a core, beams, eruptions, mines; 0.21: plates, cracks, shape steps, eyes, heartbeat, floor light
src/game/thornspine.ts, magmatitan.ts, dreadnought.ts, signalcore.ts   the four later bosses (0.21: redrawn, with their moving parts and their deaths)
src/game/wingman.ts    the friendly fighter of each mission: chased, saved or lost, then alongside
src/game/grade.ts, upgrades.ts   mission grades, medals and salvage; the six ship upgrades
src/level/far.ts       where the three new stretches of each route lie, and ROOM: how much larger every stage is than it was drawn (0.26)
src/level/arenas.ts    0.19: the five boss arenas: ground shape, cover, devices and the three changes of each
src/game/arena.ts      0.19: cover that breaks, arena devices, the ground changing during a fight, lava and water
src/game/patterns.ts   0.19: stagger, charge points and the set-piece attacks (shockwave, swung beam, wall of shots, mortar row); 0.20: the weak-point marker
src/ui/viewer.ts       the archive's turning model viewer
src/game/briefing.ts   the mission intro: its parts, the fly-over cameras and the drop onto the rail
src/ui/                bitmap font, HUD, menus, radio portraits, and since 0.34 the story stills (stills.ts; stilldata.ts is written by scripts/build-stills.py)
src/ui/briefhud.ts     the intro's pictures: stars, pixel planets, the system map, the briefing, captions
src/audio.ts           sound: the mixer, placement in space, canyon echo, engine, wind and enemy motor loops
src/audio/             recorded.json lists every recording (docs/AUDIO.md), recorded.ts reads it, lines.ts gathers every spoken line; dsp.ts builds sounds as sample buffers; sounds.ts holds the 57 recipes (the intro music is among them); music.ts writes the six flying tunes; worker.ts builds them off the main thread
src/main.ts            game loop, menus and screens
scripts/               acceptance checks, scripted pilot, screenshot helper
```

## Assumptions and choices to confirm

These were decided to keep the build moving. None is fixed.

1. **Route length and rail speed.** The route is about 5,900 units from the start to the arena. On rails the ship cruises at 84, brakes to 44 and boosts to 150 (70, 36 and 125 before 0.13), so the canyon takes a little over a minute and the whole mission about two and a half minutes. The brief asked for 5 to 8 minutes: the canyon would need to be longer, or have more waves, to reach that.
2. **Camera.** Height 7.5, tilted down 8 degrees, vertical field of view 60 (69 when boosting). On rails it looks along the canyon and follows most of the ship's movement, so the ship moves about the screen.
3. **Brake is free.** Holding the brake costs nothing and has no time limit. Boost still drains its tank.
4. **Barrel roll deflects enemy bolts**, with a 0.45 second cooldown, and while it spins it catches bolts a little wider than the ship.
5. **Clearing an area repairs 20 armour**, and there is one checkpoint before the boss.
6. **Missiles fly faster than the 220 in the brief** once launched so they can catch Razorwings, and they need a lock.
7. **Auto-level is on by default** and there is a small aim assist (4 degrees). Both are for first-time players and auto-level can be switched off.
8. **Story text** on the menu and results screens ("Dust Jackals hold the Koran canyons", "The Scrap-Hauler is burning") and every radio line spoken by Nero and Rixa is placeholder wording, not canon.
9. **Arena edge.** "Out of bounds you automatically barrel roll" was read as: the ship takes over, does one full barrel roll while turning back toward the rig, deflects fire while it does, and then hands back control.
10. **Missile power-up.** "Increase homing missiles" was read as more missiles per launch (two, then three). Spare missiles go for other targets near the nose, or double up on the locked one. Extra pick-ups at full power repair 10 armour and score 200.
11. **Enemy fire on the rails** is slower than in free flight and led properly, and about half the shots are deliberate near misses: hold still and you are hit often, keep moving and most of it misses. Formations hold 190 to 270 units ahead and close up round bends to stay on screen.
12. **Rail bumps** cost a flat 10 armour.
13. **Gunship fire.** The gunship keeps the brief's 220 HP, speed 65 and 12 damage per hit, but fires in bursts of three with a pause and with loose aim, so it does not strip half the armour in one pass.
14. **The Scrap-Hauler model** is an original design from the brief; the art pack has no sheet for it. `src/entities/scraphauler.ts`.
15. **Charging does not stop the cannons.** In Star Fox 64 the guns go quiet while a shot charges and rapid fire needs tapping. Here holding fire does both, which suits touch and mouse; the 0.9 second gap between blasts keeps it from replacing the cannons.
16. **Boost refill and overdrive are one pick-up**, which fills the tank and then makes boost free for six seconds.
17. **Ring chains give score and more armour.** The brief's third option, a hidden route, is not built: the rails have one path.
18. **Extra life** means a revive on the spot, once, not a lives counter with restarts. Mission failed still offers the checkpoint.
19. **Timed power-ups**: rapid fire 8 seconds, wing drones 30, overdrive 6. Wing drones cannot be shot down.
20. **Balance.** With every power-up in, the scripted pilots finish on full armour. Fewer pick-ups or harder enemies would bring the pressure back.
21. **"Enemies were flying towards me"** was read as a hard rule: on the rails no enemy's distance ahead may visibly shrink, and nothing sits at a post while the ship flies up to it. In the arena the Hunter Drones hold a guard ring round the rig on your side of it and no longer chase round to your nose.
22. **More enemies, same pressure.** There are 57 fliers in the canyon (21 at first), up to eight on screen. Only one of them starts a volley every 0.85 seconds and one drone missile every 5 seconds, however many there are. A pilot who never moves or shoots is shot down at the settlement; one who weaves without firing a shot reaches the rig having lost about 40 armour.
23. **Formation enemies are drawn and hit 15 to 35 percent bigger** than their models, because they sit 180 to 250 units ahead.
24. **Arena size.** The floor is about 12 percent wider and 90 units longer than in 0.6 (edge at 345 either side, was 305).
25. **"More menacing" was built as all ten ideas from the list**, in code and voxels, with no bought assets. The rig's attacks stay readable: the fire breath is announced by a one second roar with the jaw wide open, and an arm rears up for three quarters of a second before it comes down.
26. **The rig drives, but never at the ship.** "Tank treads crushing boulders" needs the rig to move, and "nothing flies at me" (assumption 21) forbids it from closing in. So it backs away along its own length from whichever end the ship is at, up to 46 units either way, at 8.5 units a second (16 in rage).
27. **The command core was raised** onto a reactor column, because the new skull is as tall as the old core and would have hidden it from a ship flying straight in. Enemy fire leaves through the rig's own hull; the player's shots still stop on it.
28. **"All 12" for the ship was built in code and voxels**, with no bought assets. Where the ship list and the graphics list overlap (engine flicker, damage smoke, launch intro, victory fly-past), the ship's version is in this build and the graphics pass will only add to it.
29. **Paint goals.** Graphite for a win, gold for 8000 points, camo for 50 kills. The scripted pilots score about 9100 with 63 kills, so a clean run earns all three at once; a first win usually earns one. The numbers are in `PAINT_GOALS` in `src/main.ts`.
30. **The launch climbs steeply** because the pad sits under the mesa wall: the canyon is on the far side of it. It is shown when a mission starts from the menu and not on restarts or checkpoint retries, so that a retry is quick.
31. **Nero stands beside the ship on the menu and sits in it in flight.** His head is about three pixels at game resolution, so it reads as a pilot rather than a face.
32. **"Do all 10" of a graphics list of 12 was read as all twelve.** Ship detail was already built in 0.9. Everything is code, voxels and shaders; nothing was bought.
33. **The sun moved.** It is lower (about 37 degrees up) and sits over the pilot's left shoulder, so that shadows are long, what faces the ship is lit, and the hangar pad is in sunlight. It can be seen in the arena and the intro, not straight ahead on the rails.
34. **Burning wrecks are scenery.** A kill counts at the killing shot; the wreck cannot be hit or locked and cannot hurt the ship. On the rails it drops away ahead (rule 21 holds for wrecks too).
35. **Colour grades are gentle** because the picture is snapped to the 30-colour palette afterwards: a strong grade turns whole walls one colour. The numbers are in `GRADES` in `src/game/fx.ts`.
36. **Slow motion is short**: about one second on the killing shot and two on the final blast, in play only, never in menus.
37. **"More realistic sounds" was built without recordings and without spending anything.** Each sound is still computed, but from the layers a recorded one has, rather than from a single beep. Recorded samples (free ones, or bought ones) could replace any of them later: `play()` in `src/audio.ts` only needs a buffer.
38. **Sound travels a little.** A far-off blast is heard up to a fifth of a second late and loses its top end. Real sound would be slower still; this keeps the picture and the bang together.
39. **Only three enemy motors play at once**, the nearest three, so a dozen fighters do not turn into a wall of noise.
40. **"They don't leave until they're destroyed" has one exception**: the cut to the Scrap-Hauler. Whatever is still flying when the canyon ends is left behind there, so the boss fight starts clean. Waves that have not had their turn by then (the last 450 units of the canyon) do not come.
41. **A pilot who never shoots meets the same seven or eight enemies all the way down.** Later waves wait for room rather than piling in, so the sky never holds more than eight.
42. **"Slow shots" is a closing speed of 90 to 120 units a second** as seen from the cockpit (it was about 400). The shot drifts through the world while the ship flies into it, and is drawn along the line it is seen to travel.
43. **"More space" was read as fewer things at once**: fewer power-ups, further apart, no more than eight enemies, and fewer, slower shots in the air. The canyon itself, its scenery and the score rings are unchanged.
44. **Which power-ups are "the more powerful ones"** was a guess: shield bubble, overdrive, rapid fire and wing drones are held back; cannon upgrades, missiles, bombs and repairs stay.
45. **Gunship and turret shots had never appeared.** A fault sent them nowhere (only the gunship's missiles reached the player). They fire properly now, with the same slow shots as everything else, so the gunship is a little more dangerous than it was.
46. **"Wider" is about a third**: every part of the canyon between the rim and the arena got 30 to 40 percent more floor. The arena was already enlarged in 0.7 and is unchanged. Enemies still form up within 120 units of the middle so that they stay in the picture.
47. **New scenery cannot be hit.** The railway, lamps, boulders, pipe bridges, scaffolds and rim machinery are looks only, and the new rock stands outside the lane, so the wider canyon has no new obstacles. The old ones (two arches, the bridge, a few pillars) are where they were.
48. **"Feel a bit faster" is partly real and partly the picture.** Cruise is up a fifth (70 to 84), sideways movement up a seventh, the view is a little wider (64 degrees, was 60), a few speed lines show at cruise, and the sleepers and lamps of the railway pass close under the ship. Free flight in the arena is unchanged.
49. **Faster flying makes a shorter canyon run** (about 68 seconds at cruise, was about 81), so there is less time to shoot: scripted pilots now finish with 50 to 63 kills and 7400 to 8300 points.
50. **About 30 percent more triangles are drawn** (roughly 330 thousand against 250). Not measured on an iPad.
51. **"Build out the rest of the game" was read as the rest of the original brief**: the four other worlds with their bosses, the two missing enemies, saved campaign progress with locked missions, the held-back power-ups, difficulty levels and an ending. Music, voice and story scenes are still not built.
52. **Mission order** after Koran is Velta, Draxis, Nexus, Lyria. The brief does not give an order.
53. **One skeleton for every world.** Each run is the same length as Koran's with areas in the same places, so the flying, the waves and the checkpoint behave as they do on Koran. What differs is the ground, the scenery, the weather, who is flying and the boss. A run takes a little over a minute and a whole mission three to four and a half minutes with the boss.
54. **The later worlds reuse Koran's fliers in faction paint** (Verdant on Velta, Legion on Draxis and Nexus, Frost on Lyria) beside the two new enemies. Only the Scythe and the Phase Hunter have new models.
55. **Scythe and Phase Hunter damage is set below the brief's** so that one beam does not take a third of the armour. Numbers are in `ENEMY.scythe` and `ENEMY.phase` in `src/config.ts`.
56. **A boss only fires at a pilot who is facing it**, in range, and never from behind: the rule for the rail enemies applied to the arenas.
57. **Later waves wait for room**, as on Koran, so a pilot who shoots slowly does not meet the last waves of a run. The Phase Hunter was moved forward on Lyria so that it is always met.
58. **Fixed guns are 90 units off the middle of the lane**, where the ship can line up on them. Flying past one leaves its area's objective open, and the results show it (objectives cleared, out of 6).
59. **Difficulty changes two numbers only**: what a hit costs and how often the enemy fires. It does not change enemy counts or hit points.
60. **Weather.** Velta has spore haze in the bio-sanctum, Draxis starts in ash and clears, Lyria ends in a whiteout, and Nexus has none.
61. **"Longer, more epic intros, more backstory, some lore" was built as one intro per mission plus an archive**, not as new scenes inside the missions. Flying is unchanged.
62. **The intro is long on purpose and easy to leave**: about 40 seconds, fire for the next part, pause to skip it all, a switch in Settings. It is not shown again on a restart.
63. **The story beyond the brief is a draft** and is labelled as one in the archive (starred lines) and in this file. It was written so that each mission gives a reason for the next and so that the brief's open questions stay open: who sent the signal, what became of the squadron and where Nero comes from are not answered.
64. **The system map puts the worlds in the order Draxis, Koran, Velta, Nexus, Lyria out from Solaris.** The brief gives no order; hot world innermost and ice world outermost was the guess.
65. **The planets are drawn by the game** (lit, turning, dithered balls in each world's own colours), not taken from the solar system sheet in the art pack.
66. **The intro music is computed, like the other sounds**: two short themes and a hit. There is still no music while flying.

67. **"Add all your suggestions" was built as written, each as a suggestion.** Wingmen, upgrades, grades and music are all things the brief leaves open or says are not approved; they are in the game to be tried, and each can be taken out or changed without touching the rest.
68. **The routes were lengthened by letting new stretches in**, not by slowing the ship: three stretches of 1,500 units, each making an existing area longer, so the six areas and their names are unchanged.
69. **The wingman is a second Sunlance in another paint**, because the brief shows no other friendly ship. It is drawn larger while it is far ahead so that it can be seen, and at its true size once it is alongside.
70. **The chasers obey the same rule as every other enemy**: they arrive ahead, hold in front and never close in. Their shots at the wingman cannot hurt the Sunlance.
71. **A saved wingman does little damage** (5 a shot, at what is already in front) and its hits do not count toward the pilot's accuracy.
72. **Upgrades are small and can all be taken back**, so a mission never needs one. Difficulty and grades do not change with them.
73. **One tune per world and one for all the bosses**, about half a minute each, so that the bank still builds in a few seconds.

74. **"Replace the sound effects... a soundtrack... voice lines... 80s anime sci-fi" was built as recordings beside the computed sound, not instead of it.** Every sound, tune and line has a recording and those are what play; the computed ones stay as the fallback and as SOUND SET: CLASSIC. The engine, wind and motor loops stay computed because they follow speed and distance.
75. **The voice cast was chosen without hearing it**, from each preset voice's description and pitch. Any voice can be recast at about half a credit a line.
76. **The spoken words are the text already in the game**, story draft included. Nothing new was written for the voices.
77. **Radio lines queue rather than talk over each other**, now that they take real time to say; three kinds of line break in.
78. **"25% larger" was read as 25% longer and 25% wider** (so about 56% more floor), not 25% more area.
79. **"More enemies spawning at different boss phases"** was built as four waves tied to the fight's own stages, with a cap on how many are out at once. Which enemies, how many and when are suggestions.

80. **"Add all the recommendations" was read as all twenty arena and boss ideas**, built in two steps: the eight recommended first (0.19), the other twelve after (0.20).
81. **"A different layout per world" keeps each arena the same size**, with the boss in the same place and the same edge, so that the 0.18 reinforcements and the turn back still work. What differs is the ground, the cover and what the fight does to it.
82. **The ground never changes under the boss or under a ground turret**, and cover never stands in the way in or in front of the boss, so a fight cannot be made unwinnable by its own arena.
83. **A staggered boss with its guards still up can lose half its core and no more.** Without that floor, arena devices and a quick trigger finger could skip every guard stage.
84. **Losing a weapon makes the boss fire the rest a little faster**, so that shooting weapons off changes the fight without making it empty.
85. **Set pieces follow the rule for everything else**: from in front only, slow enough to read, with a named way out, and called off when the pilot turns away. The shockwave and the wall of shots do travel toward the ship, as any enemy shot does; the boss itself still never moves in.
86. **No new sound for 0.19.** Cover, devices, stagger and the set pieces use sounds already recorded for other things.
87. **"Two heights" was built as spans to fly under or over**, not as a shelf, a canopy or a cavern: the arenas are open ground, and a second floor would have hidden the boss.
88. **The visible edge keeps the roll back.** The idea as offered said the fence would replace the automatic turn. Without the turn the only way to hold the ship in is a wall to crash into, so the fence replaces the invisible line and the roll stays as the safety net.
89. **"The boss uses the arena" is one rule for all five**: it breaks the cover nearest the ship. The ground moving under each boss's feet was already built in 0.19 (A3).
90. **"The sun drops" was built as a change of colour grade**, not a moving sun: the light is graded in steps and the storm does the rest.
91. **Hazards keep to fixed places and never come up under the ship**, so they can be learned, and so nothing new closes in on the pilot.
92. **Only bolts are sent back by a roll.** Missiles, beams and shockwaves are deflected or avoided as before.
93. **No new sound for 0.20.**
94. **Supply drops now matter in the arena.** With nothing lying there at the start, a pilot who never fetches a drop has a harder fight than in 0.19: the scripted pilot lost Draxis twice until it was taught to go for them, and then won it with 78 and 90 armour. Whether that is the right pressure is for a person to judge.
95. **The way through an arch is kept clear.** The scripted pilot kept clipping a pillar that stood about a second past an arch, so the arches on Koran, Draxis and Lyria were moved, and one pillar on Koran and one trunk on Velta moved inward. A check now fails if cover stands in line within 175 units of an arch.
96. **"Do all 10" (boss models) was read as all ten model ideas on all five bosses**, not on one.
97. **The Scrap-Hauler keeps its treads and its skull.** Its painting shows a walker on four legs. Legs would change where it can be hit, how it crawls the arena and how its boulders work, so 0.21 took the painting's colours, emblem, command deck, masts and pennant and left the body plan. Legs are listed under Not built yet.
98. **New parts cannot be hit.** Everything added in 0.21 is dressing: the parts that can be struck and flown into are where they were, so the fights play as in 0.20.
99. **One floor light per boss.** The game has four moving lights; the boss's heartbeat uses one of them each frame and gives way to an explosion that needs it.
100. **The chime was made in code**, not recorded, so it cost nothing. A recorded chime would cost Higgsfield credits and needs a yes first.
101. **The Thorn Spine and the Signal Core die without a fireball**, and the Signal Core without a blast at all: a plant withers and a signal stops.
102. **"Add 1 2 3 and 5" was read as combat ideas C1, C2, C3 and C5**, the list he had just been given.
103. **The chain pays score but not salvage.** A chain roughly doubles a good run's score. Salvage buys upgrades, so salvage (and the gold paint's score goal) is worked out from the score without the chain's extra. High scores include it.
104. **A chain's clock stops when nothing is in view**, so it measures quick shooting and not how the waves are spaced. In a boss fight the clock is ten seconds and parts shot away count.
105. **Only real damage ends a chain.** A shot rolled away or taken on a shield does not.
106. **A leader must fall first.** If any of its wing is already down, shooting the leader breaks nothing. Shielded fighters are never leaders, and a wave needs three unshielded fighters to have one.
107. **A broken flight moves away, never nearer**, and only holds its fire: it is not stunned and can still be shot.
108. **Letting go of LOCK fires.** Holding LOCK used only to hold a lock on longer; now whatever was marked while it was held is fired on when it is let go, including a single mark.
109. **Scenery is dressing until it is shot.** It is not solid and cannot hurt the ship, so nothing new stands in the flight window. It is left out of the plain lock so it never takes a missile meant for an enemy.
110. **Heavies are hurt, not destroyed, by scenery** (70 damage), so a gunship still has to be fought.
111. **The scripted pilot gets full chain marks on every world.** It aims better than a person and is rarely hit; whether full marks at an average of three is right is for a person to judge.
112. **Graphics idea G1 is read as a halo, not a blur**, so the picture keeps its hard pixels. Lava glows most; the rock's own lit cracks and windows glow less.
113. **G2: only things with ink outlines cast shadows** (ship, enemies, bosses). Scenery does not; the canyon walls shade the ground the way they did.
114. **G4: only Lyria and Nexus have a mirror**, as the idea said. Velta's river and the lava do not reflect.
115. **G5: the ships of the far battle belong to nobody named.** Pale ones with blue shots and dark ones with red shots; who they are is not said anywhere.
116. **G6: "traffic on Nexus" is small craft going the ship's way** high over the route, above where the ship can fly. Lyria was not named in the idea; it has ice floes and marker pennants.
117. **G7: wrecks fall ahead of the ship and are not solid.** A wreck that comes down on the river, the lava or the sea leaves nothing.
118. **G8: impact frames are a strong flash.** They are at least 0.7 seconds apart and have their own switch in Settings.
119. **G9: Nexus has battle smoke and sparks for weather**, after the name its storm already had.
120. **G10: the close-up comes with 0.3 seconds of slow motion**, and both go with the CAMERA MOVES switch. The close-up is for the last enemy alive of a wave on the rail, not in a boss fight.
121. **All five graphics switches start on**, on every device. The game does not yet turn any off by itself on a slow machine.
122. **Ship idea S1: the damage that shows follows the armour as it is now**, so a repair mends the look at once; the patches stay until the ship is hurt badly again or the mission ends.
123. **S2: hot barrels are a look, not a rule.** The cannons never overheat or slow down.
124. **S3: every upgrade level shows**, including the two that had nothing to see before (cannon cooling, bomb bay).
125. **S4: the dust is for flying low anywhere on the route**, not only at set places. Over water it is spray, over lava embers.
126. **S5: "the dark worlds" are read as Draxis and Nexus.** Lyria and Velta fly in daylight and Koran at dusk; none of those three has landing lights in flight.
127. **S6: the landing gear is seen only on the pad and at launch**, since the ship never lands in a mission. The ship now rests 0.5 units higher on the pad, on its wheels.
128. **S7: the sharper close-up version is an extra layer on the same model**, not a second model, so the ship in the hangar is the ship that flies.
129. **S9: the three new schemes, their names and how they are earned are suggestions**: CRIMSON ACE (a x5 kill chain), FROST BLUE (finish Lyria), MIDNIGHT VIOLET (an S grade). So are the four nose arts and their names.
130. **S9: one kill mark for every 25 kills, at most 20; one boss mark for each mission finished, at most 5.** Kills are counted from 0.24 on; earlier ones were not recorded.
131. **S10: Nero is seen from behind in the chase view**, so there his head turning is what shows; the visor is for the cockpit view from outside, the intro and any later cutscene.
132. **W1: the freeze on a kill is real time, very short, and can be switched off** (Settings, FREEZE ON A KILL). The flinch is drawn only: the place an enemy can be hit, and its flight, do not change, so the hard rule that nothing closes in still holds.
133. **W2 changes how the three cannon levels look and sound, not what they do.**
134. **W3: the second stage is a choice, not a replacement.** Letting go at the first stage fires the blast the game always had.
135. **W4: the torpedo takes over the MISSILE button once one lock has been held for two seconds.** A pilot who wants the salvo fires sooner, or marks more than one target. It counts as a missile for what is weak to missiles.
136. **W5: a tap of the bomb button is exactly the old throw.** Only holding the button changes anything. The burning patch reaches 62 units up, so on the rails it catches what is on the ground: turrets, skiffs and the like.
137. **W6: the scatter gun and the lance are bought once with salvage (300 and 500) and then fitted freely.** One pull of the scatter gun is one shot in the accuracy count, and each pellet a fifth, seventh or ninth of a hit.
138. **W7: the three second weapons are all free and one is always fitted (RAIL SHOT at first).** They were offered and not picked in 0.20; Philip picked them on 28 November 2026. The stick clicks on a controller now fire the second weapon (right) and give the drone order (left); they used to be extra barrel roll buttons. X and B still roll.
139. **W8: weapon mods are on the ship's cannon bolts only**, not the wing drones' shots, the missiles or the blast. Their names, colours and where they lie on each route are suggestions.
140. **W9: drones on guard clear a lot of fire** (up to about seven shots a second between them), which is the price of their own 80 damage a second. The order goes back to ATTACK when the drones run out.
141. **W10: ranks are small on purpose** (3% each, 15% at most) so that upgrades and power-ups still matter more. Only kills count, and only kills by the ship's own weapons: not the wingman's, nor a shot sent back.
142. **"At least 30% bigger" was read as room, not length.** The lane, the canyon, the flight window and the arenas are 30% larger in each direction that the ship moves in. Missions are no longer, because a longer mission is not a less cramped one. If longer was meant as well, that is a separate piece of work.
143. **The arenas grew by stretching their plans**, so nothing in them was laid out again: every piece stands where it did in proportion. Cover, devices and the bosses themselves are the size they were, which is where the extra room comes from.
144. **The enemies' new ways in keep the hard rule.** "Circle in from different directions" was built as arcs flown at the range the enemy will hold, never as a pass close to the ship. One wave in ten still comes the old way.
145. **"Turn and face me while still moving backwards, and fire" is the attack posture every enemy already took**; what is new is that it is reached from six directions, and that fighters keep moving once there.
146. **Floor guns are extra to the waves**, so a wave's size and an area's clear are as they were. Their number rises with the worlds (4, 5, 6, 6, 7). They use the fixed gun's model, made larger, and rise as the arena's ground turrets do.
147. **The warning is given by whichever wingman flies that mission.** In 0.26 it was text only; since 0.27 it is spoken (decision 149).
148. **Overhead scenery was lifted, not removed.** Two Koran rock arches and its outpost's masts and huts were left where they are, in the edge of the new space, as obstacles.
149. **The floor gun calls were recorded once Philip approved the credits** (4.14, for eight lines and a retake). They went into the common pack, not the worlds' own, because EMBER flies three worlds and a line can only be in one pack.
150. **"Increase the fire a bit" was built as one setting that shortens every gap between volleys by a quarter**, with a few more shots on the rails aimed straight. It was not pushed until the pilot's damage matched 0.25, because most of that difference was the pilot hitting scenery in the cramped stages, and fire should not be made to stand in for that. Shot speed was left alone: slow shots are a standing rule.
151. **"More like a tank, something cold" was built as a new skin on the same machine.** Every part of the Scrap-Hauler was redrawn in place: same positions, same sizes, and the same solid shapes but for the skull's brow, which is gone. That keeps "still remain tank with all the vulnerable points" exactly, and the fight of 0.27 with it.
152. **"Like from Star Wars" was taken as a feel, not a model to copy:** white slab armour, hard edges, few colours, a machine built to an order. The design is this game's own.
153. **The face became a visor and the mouth a gun bay**, since the rig's attacks already come from those two places: the eyes that followed the ship are sensor lights in a slit, and the jaw that dropped before each shell is a blast door.
154. **Heat colours were kept where something is hot** (core, stacks, grinder drums, damage) so that the weak points and the wounds still stand out on a pale hull. Enemy shot colours are unchanged.
155. **Two attack names changed** (MAIN GUN, BARRAGE WALL) because "furnace" and "fire breath" no longer describe what is on screen. No new sound was added.
156. **The rig's turrets were redrawn in its colours** through a small `reskin` on the turret, so the Dust Jackals' own turrets on the way to the arena are untouched.
157. **The name Scrap-Hauler, Rixa and the Dust Jackals' ownership were left alone.** Whether a cold white war machine still suits that name and that faction is Philip's call.

158. **"Optimise to work on the Edge browser on my Xbox" was built from what is written about that browser, not from a console.** Nothing here could be run on an Xbox, so each change answers something the browser is documented to do: it keeps the controller until the player hands it over, B goes back a page, the Menu and View buttons are partly its own, and televisions can cut the edges off.
159. **The game does not try to go full screen by itself on an Xbox.** The browser has its own way (hold View), and a page asking for it is another thing that could fail there; the help says how instead.
160. **Both sticks together is the second pause**, because every other button already has a job, and the two stick clicks are the pair least likely to be pressed together by accident. Either stick alone still does what it did.
161. **Only one step back is caught.** A page that could never be left would be worse than one that can be lost; the second B leaves.
162. **AUTO GRAPHICS is on for every device, not only the Xbox**, since a slow phone needs it as much (it was on the Not built yet list). It only ever lowers, so a brief stutter cannot make the picture flicker between two states, and it needs five whole seconds of slowness while flying, not a hitch while a stage loads.
163. **The size of the game was not cut for the Xbox.** The page is 1.3 MB, and the 27 MB of recorded sound and paintings already come as separate files, fetched as they are wanted, with at most three tunes held ready at once. Nothing found in writing says how much the Xbox's browser allows; if a real console shows a blank page, the first thing to learn is what its error says.
164. **"Critical damage" was read as the armour going critical**: a hit that leaves less than 30, the point at which the armour bar already turns red and the alarm sounds. The other reading, one heavy hit, is the rule that already knocks the cannons down a level; two things lost to the same hit seemed harsh, and a rule tied to the red bar is one the player can see coming.
165. **Two on every stage and one at the arena door**, so that losing it is a setback and not the end of it for the mission. The late one and the arena one mean a boss is never fought without the chance of it.
166. **It is lost for good until found again.** A repair that lifts the armour back over 30 does not return it; otherwise "disappears" would mean little.
167. **Koran has it too.** Philip's rule that the first level has only plain power-ups was read as leaving this in: the blast was already part of Koran, and finding it is now the first thing the stage teaches.
168. **The checks fly with the charge shot built in** (`chargeFree`), as the game was when they were written, and twelve new ones fly without it.
169. **"The camera drifted to the left or to the right" was traced by measuring where the ship sits in the picture** through slides, rolls, climbs and turns, on the rails and in free flight. The large drift was on the rails near the edge of the lane, so that is what was fixed first; three smaller ways the ship could leave the middle were closed with it.
170. **A small lead while moving was kept** (the ship sits a little towards the way it is going, never more than about a tenth of the way to the side) so that a move still reads as a move. It is gone the moment the stick is let go. If Philip wants the ship pinned dead centre at all times, it is one number (`railCamLead` in `src/config.ts`).
171. **The close-up lost its turn, not its zoom.** The turn was a camera move away from the ship, which is what he asked not to have; the brief zoom keeps the ship in the middle.
172. **EMBER's portrait was asked for by Philip and drawn in ChatGPT, as he said** (30 November 2026). What she looks like was this build's to choose, as he gave no description: it keeps the gold of her Sunlance and the cyan of the old helmet's visor, and is unlike Nero and Rixa at a glance. One picture was made; no Higgsfield credits were spent.
173. **Her radio face has ten colours of its own.** Koran's colours alone left her skin blotched at 40 pixels. Selaen's and Vorax's faces carry their own lists in the same way.
174. **"All the outstanding art" was read as** the pictures the art notes listed as missing or too small: ANVIL, a true Nero portrait, Vorax alone, Rixa and Selaen large, the five worlds, the system map and the cutscene frames. The enemy line-ups, boss panels and character sheets were left: they are reference sheets, shown only in the gallery, and the game builds those things in 3D. The Lyria signal was left as boxes because a face would say what the signal is, and the story has not.
175. **ANVIL's look was this build's to choose**, as with EMBER: older and heavier than Nero, in the graphite and amber of his Sunlance. One picture was made.
176. **The redraws were made from the pack's own pictures**, shown to ChatGPT as references, so that they stay the same people and places. One picture of each was made and used.
177. **World panels are three wide to one tall** because the briefing and mission select show them as a strip. The cutscene frames are two to one, as the pack's were.
178. **The sources are kept as JPEG**, not PNG: as PNG they came to 27 MB in the repository, as JPEG to 6 MB, with no difference that shows at the sizes the game uses.
179. **The television look is on the radio only**, in flight and on the painted screens' radio box. The gallery shows the portraits clean, as pictures. How strong the effect is was this build's choice; every number is in `tvFace()`.
180. **The mouths follow the written words, not the sound**, so they move the same on every device and with the sound off. With a recorded voice the movement is spread over the recording's length.
181. **The legs replace the treads outright** (this ends assumption 97, and assumption 26 now reads "walks" for "drives"). Assumption 97 kept the treads because legs "would change where it can be hit, how it crawls the arena and how its boulders work". So none of those changed: the weak points and turrets are where they were, the same drive decides where it goes, and boulders are crushed on the same lines. The legs are what carries it and what is drawn.
182. **A trot, two feet at a time.** Opposite corners together is the steadiest slow gait for four legs and reads clearly from the front. Stride, lift and the lengths are in `RIG.leg`.
183. **The footfall reuses the slam recording**, lower and quieter. A new sound would have needed a recording and its name in the sound list.
184. **GROUND STOMP for TREAD QUAKE**: the name had to change with the treads. The new name is this build's.
185. **The close-up is before the launch on Koran, and at the start of the drop elsewhere**, because those are the two moments a mission begins with the ship still. It is three seconds on the pad and 1.3 in a drop, short enough to sit through and skippable.
186. **Nothing is said in the close-up.** A line would have been new story.
187. **Fire skips the close-up and the launch together.** Someone who skips wants to fly; two presses would be a nuisance.
188. **Nero's helmet follows the cockpit painting**: white with an orange stripe. The visor lifting, the earphones and the microphone are this build's. The plain head, without a helmet, is still what is drawn from far away, where it is a few pixels.
189. **"Story scenes with pictures inside a mission" was read as pictures that come up while you fly**, at the places the story already speaks, and not as cutscenes that stop the mission: Philip's rules for this game keep the flight moving, and the ask says inside a mission. If he meant full-screen scenes between stretches, the cutscene player (0.33's art, `playScene`) can show the same pictures large.
190. **Which picture goes with which line** follows what the line says. No line was changed and none added.
191. **The leaders' moments show their portraits large** rather than a new picture each: the line is the person speaking, and the radio's own face is only 40 pixels.
192. **The stills are in the game as text, not as files**, so they are there in the single-file copy and on a slow connection, and they stay in the pixel look. They add about 85 KB.
193. **VISUAL and INCOMING** are the window's two labels; both are this build's words.

## Not built yet

- Philip's word that the camera now stays where he wants it, on the Xbox and the iPad (0.31 was measured, not played).
- Philip's word on the charge shot pick-up: whether "critical damage" should mean armour in the red (as built) or one heavy hit, and whether two on a stage and one at the arena is the right number.
- A try on a real Xbox. 0.29 was built from what is written about its browser and checked in a desktop browser calling itself an Xbox; nobody has played it on a console.
- Philip's word on the three 0.34 builds: the rig's legs and its walk, the cockpit close-up (its length, the helmet, his face), and the story pictures (whether pictures beside the words while flying is what he meant, their size and place, which picture goes with which line).
- A full-screen version of the story scenes between stretches, if that is what was meant.
- A look at the redrawn Scrap-Hauler by Philip, and his word on whether its name, its archive entry and Rixa's lines should change with it.
- New sounds for the Scrap-Hauler's main gun and its roar (it keeps the old fire breath and roar; recordings would cost credits).
- A listen to the recorded floor gun calls by a person (they were measured and transcribed, not heard).
- A look at the larger stages, the new ways in and the floor guns by a person: tested by number and seen in test pictures, not played by hand.
- Longer missions, if "bigger" was meant that way too.
- A look at the difficulty by a person. Fire was turned up in 0.27; the scripted pilot now loses about 177 armour over the five missions, against about 254 in 0.25 and 120 in 0.26, and those figures move a lot from one set to the next.
- A look at the new weapons by a person: they have been tested by number and seen in test pictures, not played by hand.
- Recorded sounds for the new weapons (they reuse sounds the game has; new recordings would cost credits).
- Tuning the graphics by eye on real screens: they have been looked at in test pictures, not on a phone.
- The six combat ideas not picked: shots sent back on the rails, weak spots on big enemies, a wave bonus, an ace in each world, a set piece in each world, overcharge.
- The Hunter Drone's ECM burst.
- A sheet-by-sheet check of the Velta, Draxis and Nexus scenery against the level sheets.
- Drawn open-mouth frames for the painted radio portraits, if the mouths should move there too.
- Philip's word on the television look and the moving mouths (0.33): how strong, and whether the enemy's rougher signal is wanted.
- Philip's word on EMBER's portrait (0.32) and on the 0.33 art: ANVIL's look, the new Nero, Rixa, Selaen and Vorax, the worlds and the cutscene frames.
- Character art for the Lyria signal, once the story says what it is.
- Full-size versions of the reference sheets (Nero, the Sunlance, the enemy line-ups, the bosses, the factions), which are shown only in the gallery.
- Story scenes with pictures inside a mission (there are radio moments; the intros and debriefs are outside it).
- Confirmation of the wingmen, the grades, the upgrades and the music, all of which are suggestions.
- The story confirmed: what is in the game is a draft.
- Listening by a person: the recorded music, effects and voices have been measured (level, length, loop joins) and the lines transcribed, but nobody has listened to them yet. The voice cast is a suggestion.
- Recorded engine, wind and motor loops (still computed). Narration for the old pixel-style prologue.
- Tuning by a person: every world has been flown to the end by a scripted pilot and checked by automated tests, not hand-played. The four later worlds have had two passes each; Koran has had fourteen.
