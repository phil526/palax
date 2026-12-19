# Palax 2.0

![Sunlance N-01 above Koran](public/assets/palax/hd/flight.webp)

Fly Nero’s Sunlance across five worlds in search of the missing Resistance squadron. Start with **Play** for the prologue, or use **Mission Select** to return to unlocked worlds. The rails open into a free-flight arena at the end of each route.

| World | Mission | Boss |
| --- | --- | --- |
| Koran | Canyon Run | Scrap-Hauler Command Rig |
| Velta | Skyroot Pursuit | Thorn Spine |
| Draxis | Forge Siege | Magma Titan |
| Nexus | Ringfall Assault | Obsidian Dreadnought |
| Lyria | Icebound Signal | Signal Core |

## Canyon Run

Skim the river for spray and a wake, then follow the ore line under the rock arches. The centre span of the bridge falls away before you reach it. Watch for the cyan guide lights as the storm closes in. Watch the amber warnings for steam vents, rockfalls, closing doors and sweeping lasers. Fly around the purple grid or shoot its orange relay. A fuel line can destroy nearby fighters if you hit it as they pass.

Keep firing while you pick a temporary weapon. Choose **1** or **2** on the keyboard, click the left or right stick, or tap a card. After six seconds the left weapon activates automatically. Each lasts 18 seconds and works with normal fire. The five offers pair extra wing guns, chain lightning, a plasma beam, scatter shots, homing salvos and double fire rate.

A roll just before impact can send a shot or missile back at an enemy. A perfect parry awards 250 points and restores a fifth of the boost tank. Near misses, rapid kills and streaks without damage earn extra points. Every three kills raise the multiplier by one, up to **10×**. Taking hull damage breaks the chain.

The oasis has shaded riverbanks, drifting spray and jumping fish. Watch for sand plumes in the dry stretch beyond the river. The plants, animals and weather effects are scenery.

## Enemy fleet

Open **Archive** to turn the new models and see the engines and armor up close. Fighters, gunships, drones, skiffs and turrets across all five worlds share Blender meshes with faction finishes. Two levels of detail and two breakaway stages keep the moving formations readable.

The editable collection is in [art/Jackal-Fleet.blend](art/Jackal-Fleet.blend). The procedural source is [art/fleet.py](art/fleet.py). Running the following command from the project root with Blender 4.3 recreates both the Blender file and the compact indexed meshes in `src/entities/fleet.bin`. Save manual edits to a separate file first. The web build embeds the meshes in the game.

```sh
blender -b --factory-startup -P art/fleet.py
```

## Koran boss practice

[Start a practice fight](https://www.trocaderoarcade.com/palax-2.0/?practice=koran) or append `?practice=koran` to your local game URL. Select **Boss Practice** to start. Practice uses your current controls, difficulty and equipment. It leaves campaign saves unchanged. **Exit to Menu** returns to normal play.

Shoot both shoulder turrets on Rixa’s Scrap-Hauler. The four lift fans unfold and the rig takes off. When the orange beams appear, change altitude before the sweep. Target the radar to stop guided missile salvos, then fly above the rig to hit the fans. Each damaged side loses lift. Once the fans and radar are gone, aim for the exposed command core on top of the hull.

## Run locally

Use Node 22 or newer and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

For a release build, run `npm run build` and serve the complete `dist/` directory over HTTP or HTTPS. Keep the artwork, audio, manifest, icons and service worker alongside the HTML. The build supports subdirectories. This branch does not automatically publish to the original arcade URL.

## Flight manual


| Action | Keyboard and mouse | Controller | Touch |
| --- | --- | --- | --- |
| Move and aim, up climbs by default | Mouse, or arrow keys | Left stick or D-pad | Left stick |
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
| Choose a temporary Koran weapon | 1 / 2 | Click left / right stick | Tap a card |
| Pause | Esc or P | Start (the Menu button), or click both sticks together | Pause button |
| Restart | Hold R | Pause menu | Pause menu |


From the main or pause menu, choose **Settings → Invert Vertical**. Turn it on to pull down to climb and push up to dive with a mouse, arrow keys, controller or touch controls. With it off, pushing up makes the ship climb. The two rows below let you set mouse and stick directions separately. If they differ, the first row shows **Custom**. Changes save automatically during normal play. Boss practice uses temporary settings. Switch between chase, far and cockpit with **V**. Change paint and fit upgrades between sorties. The 2.0 save slot is separate from First Flight, so a new pilot starts on Koran.

## Presentation

![Koran gameplay](docs/screenshots/koran.jpg)

![Velta gameplay](docs/screenshots/velta.jpg)

This branch builds on the original campaign at [2ea8de0](https://github.com/phil526/palax/commit/2ea8de06253c94810056c0768752e7ce8e740fe4). It carries over the campaign simulation, encounters, cutscenes, recordings, collision maps, progression and the five boss encounters. The Sunlance now banks as the stick moves and levels as it returns to centre. In free flight a dodge moves sideways while the chase camera stays on course. The playable flight model uses a newly panelled Sunlance with swept wings, twin turbines and animated exhaust on the existing rig. Artwork in `public/assets/palax/hd/` includes the generated title background and five sky paintings. The renderer draws continuous terrain over the original collision map, with curved root and ice tunnels, bevelled vehicles, luminous pickup rings and a vector flight HUD. The shallow stream in Koran is a visual landmark alongside the ore railway. Wing hatches and stencils follow the curved flight surfaces, and the hull reflects each world’s sky. Sandstone shelves, fern clusters, basalt vents, docking beacons and glacial spires are generated in batches along the routes, outside the collision system. Crew portraits, story illustrations and the other four boss assemblies carry over from First Flight. The HUD uses Barlow Condensed under the [SIL Open Font License](public/assets/palax/hd/Barlow-OFL.txt).

The default 1216 × 660 image uses a 608 × 330 logical HUD and input grid. Settings also include 1520 × 824, 912 × 496 and 608 × 332. Auto Graphics can reduce reflection, shadow, glow or resolution costs.

## Verification

With a Chromium executable and Playwright available, run the checks against a local preview. Set CHROMIUM_PATH to your Chromium installation. Start the preview in a separate shell with `npm run preview`.

```sh
npm install --no-save --package-lock=false playwright
export CHROMIUM_PATH=/usr/bin/chromium
node scripts/e2e.mjs http://localhost:4173/
node scripts/e2e-fleet.mjs http://localhost:4173/
node scripts/e2e-vertical.mjs http://localhost:4173/
node scripts/e2e-koran-combat.mjs http://localhost:4173/
node scripts/e2e-koran-life.mjs http://localhost:4173/
node scripts/e2e-practice.mjs http://localhost:4173/
node scripts/e2e-campaign.mjs http://localhost:4173/
```

For background on the original rules, flight systems, art and audio, see the [First Flight development notes](docs/First-Flight-0.34.md), [audio notes](docs/AUDIO.md) and [original art inventory](docs/ART_ASSETS.md). The development notes describe the earlier renderer and release process.
