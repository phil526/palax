# Changelog

## 0.34, 30 November 2026

Three builds Philip asked for on 30 November: "build the walking legs for the scrap hauler and the cockpit close-up cutscene and story scenes with pictures inside a mission." How each was done is a suggestion until he confirms it. Nothing was bought.

- **The Scrap-Hauler walks.** Its four track pods are gone and it stands on four legs, hips on the sides of the hull, knees up and out, wide armoured feet. It walks two feet at a time, opposite corners together: a foot on the ground stays on its spot while the hull moves over it, then lifts, swings and comes down with dust, a thud and a shake of the camera when you are near. It still only ever stands its ground or backs away from the ship; it never walks at you. Boulders in its path are crushed under the feet, as they were under the treads. Each leg can be hit and blocks shots, as the pods did.
- **TREAD QUAKE is now GROUND STOMP.** The same set piece, same timing and same damage: the rig drops on its legs and the shock runs along the floor.
- **The cockpit close-up.** Before the Koran launch the camera goes to Nero in his seat for three seconds: from over the nose as the canopy comes down over him, then in close and head on, through the canopy's front hoop, as he drops his visor and it lights cyan. Then the launch runs as before. Fire skips the close-up and the launch together (not in its first half second).
- **Nero has a helmet and a face** for the close-up: a white flight helmet with an orange stripe and earphones, a visor that lifts, eyes, brows, a nose, a beard and a boom microphone, with straps, shoulder pads, a seat and a sight round him. They are drawn only when the camera is near.
- **On the other four worlds** the drop opens with a second and a bit of the same head-on shot, visor down, before the camera pulls out to the dive.
- **Story scenes with pictures inside a mission.** At each of the ten places where something is said on the way (two a world), a picture comes up under the radio box while the words are on: what Nero is looking at (the raider's clean engines, the pods on Velta's roots, the empty slipway on Draxis, the ring on fire and the flagship over Nexus, the lost Sunlance on Lyria), or the face of whoever has broken in on his radio (Rixa, Selaen, Vorax). The Lyria signal shows as its own trace: nobody has seen who sends it. Nothing stops or slows for a picture; the ship flies on and the fight goes on.
- **The pictures are on the same tube as the radio faces:** they warm up from a line, drift slowly across, carry scan lines and the drifting bar, and shut down to a line. The enemy's come through rougher. Each is 144 by 64 pixels in 36 colours of its own, shrunk from the pictures drawn in ChatGPT for 0.33, so they sit inside the game's pixel look and need no download. When the wingman answers, the picture stays up for the answer.
- **On a touch screen** the picture sits top right, clear of the stick and buttons.

**Checks**

- Three new checks in `scripts/e2e.mjs` (the legs, the close-up, skipping it), five in `scripts/e2e-campaign.mjs` (one a world: the picture comes with the words, the answer keeps it up, nothing slows) and two in `scripts/e2e-art.mjs` (every moment has its still, and the tube). The launch checks now wait for the close-up, and the rig checks speak of feet. 1,034 in all.

## 0.33, 30 November 2026

All the outstanding art, and radio faces that come through like an 80s television and speak. Philip: "do all the outstanding art." Then, on seeing EMBER's radio picture: "That picture looks a bit clean ... there needs to be an effect that it looks like maybe like an 80s TV", "animate it. Just a little, make her mouth move, like she's saying the words" and "do the same animation for all people that speak." Every picture was drawn in his ChatGPT chat for Palax concepts, as he asked for EMBER's. The looks are suggestions until he confirms them. Nothing was bought.

- **Five new portraits:** ANVIL (his first; he had a block helmet), Nero drawn as a portrait (his was cut from the title painting), Vorax on his own (he had only a place on a group sheet), and Rixa and Selaen redrawn large (theirs were 162 and 188 pixels wide).
- **New radio faces** for Nero, Rixa, Selaen, Vorax and ANVIL, shrunk from the new portraits like EMBER's. Only the Lyria signal is still drawn from boxes, which suits it.
- **The five world panels and the system map** redrawn at 1368 pixels wide, without the names lettered into them. They are on mission select, the briefing, the prologue and the gallery.
- **Six cutscene frames** redrawn at 1368 pixels wide: Nero in the hangar, the crew, the formation (two), the cockpit and the sunset. They were about 417 pixels wide.
- **The radio is a television now.** Each face warms up from a bright line, rolls into place, and shuts down to a line when the message ends. While it is on it has scan lines, a bright bar drifting down, a faint ghost, a little snow, a blue cast and rounded corners, and now and then a band of lines slips sideways. The enemy leaders break in on a rougher signal, with more snow and more slipping.
- **Mouths move with the words.** All six people open and shut their mouths as they speak: open on the vowels, shut on M, B and P and between words, for as long as the recorded line lasts. The Lyria signal has no face, so its light beats with its words.
- **On the painted screens** (briefing, cutscenes) the radio portrait has the same scan lines, drifting bar and blue cast. Its mouth does not move there: that needs drawn frames.
- **In the gallery:** Nero's portrait under NERO; Vorax and ANVIL join Rixa, Selaen and EMBER under FACTIONS.
- **Drawn and stored, not yet in the game:** six story pictures for the moments inside the missions (`art/extra/story-*.jpg`). They go in with 0.34.
- The game's download grows by about 1.5 MB of pictures, fetched only when a screen shows them.

**Checks**

- EMBER's check in `scripts/e2e-art.mjs` became two wider ones, and three more cover the television picture and the mouths (40 there now). 1,024 in all. Only the art, campaign and Koran suites were run for this build; the other ten cover nothing that changed.

## 0.32, 30 November 2026

A portrait for EMBER. Philip asked "Have we got character art for Ember?", then "make a proper portrait for her" and "Use ChatGPT". Her look is a suggestion until he confirms it. Nothing was bought.

- **Drawn in ChatGPT**, in Philip's own Palax concept chat, in the style of the Rixa, Vorax and Selaen portraits: brown skin, short black hair with a copper streak, a scar through one eyebrow, an amber-gold flight suit with white shoulders, a headset with a cyan light. One picture was made and used.
- **On the radio** her face replaces the block helmet whenever she speaks (Koran, Draxis, Lyria). It is shrunk to the radio's 40 pixels in Koran's colours and ten of her own, like the other faces.
- **In the archive gallery** her picture is under FACTIONS.
- ANVIL keeps his block helmet for now.

**Checks**

- One new check in `scripts/e2e-art.mjs` (36 there now). 1,020 in all.

## 0.31, 29 November 2026

The camera stays on the ship. Philip, after playing on the Xbox and the iPad: "the camera drifted either to the left or to the right. It kind of needs to stay centered on the ship no matter which way he rolls."

- **Found by measuring:** on the rails the camera followed only nine tenths of the ship's way across the lane, and the lanes are wide now. At the edge of the lane the ship sat three quarters of the way to the side of the picture.
- **Fixed:** on the rails the camera stays on the ship out to both edges of the lane, and top and bottom. Moving, the ship sits a touch ahead of centre; it is back in the middle when the stick is let go. Barrel rolls and slides leave it in the middle.
- The close-up on the last enemy of a wave no longer turns the camera away (it still closes in).
- A knock off the scenery, or the camera being kept out of the ground under a rolled ship, no longer throws the ship to one side of the picture.

**Checks**

- Five new checks in `scripts/e2e.mjs` (133 there now). 1,019 in all.

## 0.30, 29 November 2026

The charge shot is a power-up. Philip wrote: "I feel like the charge shot should be a power up that you can find in the stage disappears if the player takes critical. Damage to the ship". The detail is a suggestion until he confirms it. Nothing was bought.

- **The ship starts without the charged blast.** It is the new CHARGE pick-up: collect it and holding fire charges the blast as before.
- **Two on every stage**, one early and one late, and one more waiting in the boss arena for a ship that arrives without it.
- **Lost when the armour goes critical:** a hit that leaves less than 30 armour (where the bar turns red) takes it away, and the game says CHARGE SHOT LOST. Using an extra life loses it too. It has to be found again; a repair does not bring it back.
- **On screen:** an empty gauge under the crosshair while the ship has it, a red flash when it goes.
- The checkpoint remembers it. A second one while it is held is a small bonus.

**Checks**

- Twelve new checks in `scripts/e2e-weapons.mjs` (80 there now). 1,014 in all. The other checks fly with the charge shot built in, as before.

## 0.29, 29 November 2026

For the Edge browser on an Xbox. Philip asked: "optimise all my games to work on the edge browser on my xbox as well". All of it is a suggestion until he confirms it, and **none of it has been tried on a console**: it follows what is written about that browser and was checked in a desktop browser calling itself an Xbox. Nothing was bought.

- **Help until the controller reaches the game.** That browser keeps the controller for its own pointer until the player holds Menu and chooses "Use game controls". The game says so in a box at the top, changes to CONTROLLER READY the moment it hears the controller, and brings the box back if the pointer starts moving again.
- **Controller prompts from the first screen** (PRESS A), and the pause hint in flight names the controller's buttons when a controller is in use.
- **The browser's pointer works the menus**, and the game never captures or hides it on an Xbox.
- **Click both sticks together to pause**, as well as the Menu button.
- **One press of B no longer loses the game:** the first step back in the browser lands on the game again, paused, and says why.
- **SCREEN EDGE** in Settings pulls the picture, HUD and menus in by 2 to 8 in 100 for televisions that cut the edges off.
- **AUTO GRAPHICS** in Settings (on at first, every device): five seconds of a slow picture while flying switches off reflections and shadows, then glow, then drops the resolution a step, and says so. It never turns anything back on.
- **Sound is asked for again on every press**, in case the first one did not start it.

**For the player to do on the console:** hold Menu and choose "Use game controls"; hold View for full screen; and turn off "Apps can add a border" in the browser's Settings.

**Not changed**

- The size of the game. The page is 1.3 MB; the 27 MB of sound and paintings were already separate files, fetched as they are wanted.

**Checks**

- New: `scripts/e2e-xbox.mjs`, 25 checks. 1,002 checks in all.

## 0.28, 29 November 2026

The first boss is redrawn. Philip asked for the Scrap-Hauler to stay a tank with all its weak points, but to be "less of like an animal and more like a tank, something cold, like from Star Wars". The new look is a suggestion until he confirms it, and is this game's own design. Nothing was bought.

- **A cold armoured war machine.** White and steel slab armour on the four track pods, red unit stripes, the white triangle on dark panels, cold blue lamps.
- **A gun bay for a mouth.** Under an armoured hood: a hull cannon with a muzzle brake, two lighter guns beside it and one in each wall. The lower jaw is a blast door that drops when the bay fires.
- **A visor for a face.** Two white slabs with one sensor slit. Two thin lights travel along it to follow the ship, blue in the fight and red in its rage; shutters slide down over it where the eyelids were.
- **Gone:** the skull, teeth, fangs, horns and brow; the trophies, torn banners, kill tallies, chained fighter and spikes; the rust and sand paint.
- **Squared up:** a white bridge, a scanner where the flag flew, sentry drones where the birds circled, radiator vanes where the crest rose, a cargo pod on the crane, and its two turrets in its own colours.
- **Effects to match:** white vapour and coolant where there was flame and molten scrap, a cold light on the ground, a red flush in its rage.
- **The fight is the same.** Every part is where it was and the size it was: the same things to shoot, the same hit points, attacks and timings, and the same solid shapes but for the skull's brow, which is gone. FIRE BREATH is now called MAIN GUN and FURNACE WALL is BARRAGE WALL.

**Not changed**

- Its name, Rixa's lines, its archive entry, the painting in the gallery, and its sounds (the old roar and fire breath).

**Checks**

- `scripts/e2e-models.mjs` now looks for the white armour and red stripes on the Koran boss, and `scripts/e2e-arena.mjs` for the new attack names. 977 checks in all, as before.
- The scripted pilot (skill 0.8) won the boss fight three times out of three on the built copy, in 139 to 156 seconds, losing 11 to 30 armour, and flew the whole Koran mission once and won it with 26 armour lost. Nobody has played it by hand.

## 0.27, 28 November 2026

The wingman's floor gun warnings are spoken, and the enemy fires more. Both were asked for by Philip after 0.26; the detail is a suggestion until confirmed. 4.14 Higgsfield credits were spent on the recordings, which he approved.

- **The floor gun calls are spoken.** All four calls were recorded in EMBER's and ANVIL's voices (eight lines and one retake). They play on the radio with the text, in the voice of whichever wingman flies that world.
- **More enemy fire.** Every gap between enemy volleys is a quarter shorter, which is a third more volleys: on the way to the arena, and in every boss's everyday fire. The bosses' named set pieces come as often as they did. On the rails a few more shots are aimed straight at the ship (62 in 100, from 50). Shots are no faster, still come only from in front, and nothing closes in. It applies on Easy, Normal and Hard.

**Fixed**

- On Velta and Nexus the floor gun calls were EMBER's, with her portrait, until ANVIL had been met on that mission. They are ANVIL's from the start now.

**Measured**

- The scripted pilot flew all five missions four times in each version. It lost about 254 armour a set in 0.25, 120 in 0.26 and 177 now, and each figure moves a lot between sets (0.25 ran from 106 to 341). Most of what made 0.25 harder for it was running into scenery in the tighter stages, not fire, so fire was not pushed all the way to the old figure. The 0.26 notes said the pilot took "far less" damage on the strength of one set; over four sets it was about half.
- The pilot script could be caught circling the Nexus flagship for minutes without firing a useful shot or being hit (it ran out of time there twice in these sets, and lost minutes there in 0.26). It now breaks out of the circle, and with that it won all five missions on the built copy without a retry (216 armour lost). That was the script, not the game.
- `scripts/e2e-stage.mjs` has five new checks (the call is spoken, by the right wingman, on each world): 104. `scripts/e2e-sound.mjs` now counts 92 lines. 977 checks in all.

## 0.26, 28 November 2026

More room, new ways in for the enemies, and guns in the floor: the three things Philip asked for. How each was read is a suggestion until it is confirmed. Nothing was bought.

- **Stages 30% bigger.** The lane the ship flies in is 182 units either side, from 140, and the canyon is that much wider with it. The ship can fly 166 above the floor, from 132. Every boss arena is 30% longer and wider again (561 either side, 1,877 long, ceiling 384), with everything in it spread out in the same pattern. "Bigger" was read as room to fly, so the missions are no longer.
- **Enemies come in from different directions.** A wave now circles in from the left, the right, above or below, or comes straight down or straight up, starting out at range; one wave in ten still passes the ship's shoulder as before. Sometimes the whole wave comes one way together, sometimes each enemy its own, and the places they take vary. Each then turns to face the ship, flies backwards ahead of it and opens fire.
- **Fighters keep moving.** Razorwings, Sandstings and Hunter Drones slide across to a new place every 5 to 9 seconds instead of sitting still.
- **Guns in the floor.** Groups of two or three turrets rise out of the canyon floor on every world (4 groups on Koran, 5 on Velta, 6 on Draxis and Lyria, 7 on Nexus). The wingman calls each group on the radio 900 units ahead and names the side, and the screen says FLOOR GUNS AHEAD. Each gun has 50 armour, fires a slow shot every 1.7 seconds and is weak to missiles. The calls are text only: there is no recorded voice for them.

**Fixed**

- A Razorwing that was hit and lived could freeze where it was and never fire again. It had been so since the rails were introduced.
- Bridges, pipe runs, hoops, roof beams and sky traffic that would have hung inside the taller flying space were lifted clear of it on all five worlds.

**Kept**

- Nothing closes in on the ship: on every way in an enemy stays at least 100 ahead and its distance never shrinks faster than a crawl. Enemy fire comes only from in front, enemy shots are as slow as they were, rail speed is unchanged, and no rail enemy leaves until it is shot down.
- Koran still has only plain power-ups. The floor guns are extra to the waves, so wave sizes and what clears an area are as they were.

**Checks**

- New: `scripts/e2e-stage.mjs`, 99 checks. With the older eleven suites that is 972.
- Sixteen older checks failed on the first build. Fourteen measured the old sizes, the one old way in, or counted lines at places that are now somewhere else in the arena, and were brought up to date. One found the Nexus sky traffic inside the taller flying space, which was fixed in the game. One raised its limit: the shadow picture may now hold 48 draws, from 40, because a group of floor guns can stand in it.
- The scripted pilot (skill 0.8) flew and won all five missions with the bosses, with no retries and nothing fired at it from behind. It took far less damage than in 0.25 (0 to 26 armour a mission, against 29 to 110): enemies fire as much as they did, but there is more room to get out of the way. Whether that is now too easy is for a person to judge.

## 0.25, 28 November 2026

The weapons: all ten of the weapon ideas (W1 to W10). None of this is in the brief, so all of it is a suggestion until it is confirmed. Nothing was bought: every new sound is one the game already had, played at another pitch.

- **W1. Hits you can feel.** A hit marker on the crosshair (amber on a weak spot, a wider white-and-red one on a kill), sparks that grow with the damage, enemies that are knocked back and roll for a moment when hit, and a very short freeze of the picture on a kill (longer for a big enemy; Settings, FREEZE ON A KILL turns it off).
- **W2. Each cannon level its own gun.** TWIN fires cyan needles, WIDE three blue darts, HEAVY two white slugs, each with its own muzzle flash and sound.
- **W3. Two-stage charged blast.** Keep fire held past the first charge for 1.2 seconds more and the blast is bigger: 85 and a wider splash, against 45.
- **W4. Heavy torpedo.** Keep one lock for two seconds and MISSILE fires one slow torpedo that hits for 95 (more with more racks) and splashes.
- **W5. A bomb you can aim.** Hold the bomb button to throw it further, with a ring on the ground showing where it will go off. Set off low, it leaves the ground burning for 4.5 seconds. The ring and the edge of the burning patch are drawn thicker the further away they are, so they can be seen from the ship.
- **W6. Pick your cannon in the hangar.** BLASTER, SCATTER (300 salvage) or LANCE (500 salvage), on the new WEAPONS screen in the hangar.
- **W7. A second weapon slot.** RAIL SHOT, CHAIN LIGHTNING or FLAK BURST, on its own button: H or N, the middle mouse button, a click of the right stick, or ALT on touch.
- **W8. Short-lived weapon mods.** PIERCING, RICOCHET and EXPLOSIVE rounds for 20 seconds, as pick-ups from Velta onward. Koran stays plain.
- **W9. Wing drone orders.** G, a click of the left stick, or DRN on touch sets the drones to guard: they stop firing and shoot down what is coming at the ship.
- **W10. Weapons that grow with use.** Kills with each weapon earn it ranks, each worth 3% more damage for good, up to 15%.

**Controls and screens**

- New buttons: SECOND WEAPON and DRONE ORDERS (both can be remapped). On a controller the stick clicks are now these two; they used to roll. X and B still roll.
- The weapons panel has a fourth plate for the second weapon, with its reload bar. The gun plate names the cannon fitted. A second bar under the crosshair shows the second charge stage, and the lock reads TORPEDO when it is armed.
- HANGAR has a WEAPONS row; the Controls screen lists the new buttons and three new tips.

**Kept**

- Nothing closes in on the ship: the flinch is a look only. Enemy fire, enemy numbers, rail speed and every older weapon's damage are as they were. A tap of the bomb button, a missile fired as soon as it locks and a blast let go at the first stage all do exactly what they did.

**Checks**

- New: `scripts/e2e-weapons.mjs`, 68 checks. With the older ten suites that is 873.
- The scripted pilot (skill 0.8) flew and won all five missions with the bosses, using the second weapon when it was ready, and won Velta again with SCATTER and FLAK BURST and Draxis again with LANCE and CHAIN LIGHTNING. No retries in any of the seven runs.
- The lines of help shown for the first seconds of a mission sit a little higher, so the last of them no longer runs under the new fourth weapon plate.

## 0.24, 28 November 2026

The ship: all ten of the ship ideas (S1 to S10). None of this is in the brief, so all of it is a suggestion until it is confirmed. Nothing was bought. It is looks only: the ship flies, shoots, takes damage and is hit exactly as it did in 0.23.

- **S1. Battle damage.** The scorch marks were already there. Now, under half armour the canopy cracks; under 45% panels are missing from the body and both wings, with ribs and a cable showing through, and the hole in the right wing spits sparks. A repair patches the ship: the holes and the crack go and bare metal plates cover the scars. Hurt again, the plates give way.
- **S2. Weapons you can see.** Each cannon fit (single, twin, heavy) is its own pair of guns. Barrels kick back when they fire, one side at a time on the first fit, and glow orange to white when they have been firing for a while, then cool. The plasma bombs carried hang under the belly, up to three, and one leaves when it is dropped. The missiles on the rails were already there and still leave when fired.
- **S3. Upgrades you can see.** Every level of all six hangar upgrades adds parts: armour plates on the nose, then the engines and back, then the wing roots and belly; bigger nozzles, a tank beside each engine and a wider flame for the boost tank; a ring round the nose for each level of charge coils, with lights that brighten as a blast charges; cooling fins by the guns; plates and rails under the wings for the missile racks; bomb bay doors.
- **S4. Engine and air effects.** A white-hot cone in each exhaust under boost. Dust kicked up beside and behind the ship when it flies within 24 units of the ground (pale puffs that settle to the colour of each world's ground; spray over water, glowing embers over lava). The wisps off the wing tips in hard turns were already there.
- **S5. Lights.** Landing lights are on in the two dark worlds, Draxis and Nexus, and throw a pool of light on the ground ahead when the ship is within 110 units of it. The instrument panel lights Nero. The underside of the hull picks up the colour of what is below: lava glow on Draxis, ice light on Lyria, less on the others, and more the lower the ship flies. The navigation lights and the strobe were already there.
- **S6. More moving parts.** Air brakes open on the engine cheeks when braking. Vanes at the nozzles and small canards by the nose follow the stick. On the hangar pad the ship stands on landing gear with the canopy open; at launch the canopy shuts first and the gear folds away once the ship is clear.
- **S7. Finer model.** Panel lines, intake mouths with slats, warning marks, rescue arrows, a fuel cap, a pitot tube and an aerial on the ship at all times. A further layer of fine detail (rivets, vents, stencils, walkway lines, hinge pins, panel lamps) is drawn only when the camera is close: on the pad, in the paint screen, in the archive, in the intro and at launch.
- **S8. Power on the hull.** While a blast charges, seven strips light one after another along the nose, and pulse when it is full. A hit on the shield bubble sends a ripple round the shell from the side it landed on.
- **S9. Paint and markings.** Three more schemes: CRIMSON ACE (reach a x5 kill chain), FROST BLUE (finish the Lyria mission) and MIDNIGHT VIOLET (earn an S grade). Nose art, chosen on the paint screen: NONE, SHARK TEETH, SUNBURST, CHEQUERS or FLAMES. Kill marks under the canopy: one for every 25 kills across all missions, up to 20, counted from now on. A boss mark on the left intake for each mission finished, up to 5.
- **S10. Nero in the cockpit.** He turns his head to what is locked (or to what a full blast will go for), ducks when the armour is hit, and big blasts ahead flash in his visor and light his helmet.

**Menus**

- The paint screen has the seven schemes, then NOSE ART (left and right change it), then BACK. On the NOSE ART row the pad shows the scheme that is fitted.
- The ship stands 0.5 units higher on the pad than before, on its wheels.

**Kept**

- Nothing closes in on the ship, and nothing here can be hit or hurts anything. The dust, the sparks and the lights are pictures only.
- A shield hit still costs no armour, and Nero does not flinch at it.

**Checks**

- New: `scripts/e2e-ship.mjs`, 72 checks. With the older nine suites that is 805.
- Two older checks were brought up to date: the one that reads the guns (they are pairs now), and the one that counts speed lines under boost, which since 0.23 had been counting the wrong set of lines and passed or failed by chance.
- The scripted pilot (skill 0.8) flew Koran, Velta, Draxis and Lyria to the end and won each. On Nexus it lost the boss fight once, then won it three times running; in 0.23 it also lost that fight once in three.
- No Higgsfield credits were spent.

## 0.23, 28 November 2026

Graphics: all ten of the graphics ideas (G1 to G10), on all five worlds. None of this is in the brief, so all of it is a suggestion until it is confirmed. Nothing was bought: every effect is worked out by the game as it draws.

- **G1. Glow.** Lasers, engine flames, missiles, lava, lit windows, pick-ups and boss cores throw a soft halo. It is read in blocks of two pixels and snapped to the palette like everything else, so it stays chunky. Speed lines, weather and smoke throw none, and a spark loses its halo as it fades.
- **G2. Cast shadows.** The ship, every enemy and every boss throw moving shadows on the ground, on the scenery and on each other, and on themselves. The canyon walls already shaded the ground; that is kept.
- **G3. Heat haze and shockwaves.** The air shimmers above lava, lava falls and the ship's engines. A big blast near the ship pushes a ring through the picture that bends what is behind it, for about half a second.
- **G4. Reflections.** Lyria's meltwater and the frozen lake in its crater show the sky, the cliffs, the ship and the explosions upside down. The Nexus deck plates pick up the lights of the city above them.
- **G5. More depth.** A third, further range of hills on the horizon and a low deck of cloud, which slide past as the ship goes down the route (two far lanes of traffic and a second arc on the Nexus). A far battle goes on in the sky ahead and to both sides: a dozen small ships in three groups, trading shots, with one shot down every few seconds.
- **G6. Living worlds.** Koran: 16 pennants on poles snapping in the wind. Velta: 136 young trees whose crowns sway. Draxis: 23 lava falls running down the walls into glowing pools. Nexus: 156 small craft in lines high over the route. Lyria: 158 slabs of ice riding the meltwater, and 14 marker pennants. These join the rotors, pumps, cranes and cable cars the worlds already had.
- **G7. Destruction that stays.** Something shot down in the air falls, carried on by its own speed, and burns where it lands: a scorch mark, a crater's rim and a wreck on fire. A gun on the ground burns where it stood. A plasma bomb, a charged blast and a piece of scenery mark the ground under them. Nothing lands on the river, the lava or the sea. The newest 48 are kept.
- **G8. Anime impact frames.** A charged blast landing, a plasma bomb, a big enemy going down, a boss part shot off, two or more kills from one piece of scenery, and a boss dying: for two frames the picture is two flat tones with lines bursting from the hit, then the lines alone for a sixth of a second. Never more often than every 0.7 seconds.
- **G9. Weather on every world.** Koran: sand, in gusts. Velta: pollen drifting, and showers of rain. Draxis: falling ash and rising embers. Nexus: battle smoke and falling sparks. Lyria: snow, heavier and lighter by turns. All of it streaks past at flying speed. Each world's own storm (the dust storm, the spore haze and the rest) is as it was.
- **G10. Camera work.** On the rail the camera leans up to four and a half degrees into a slide. It drops a little further back under boost. When the last enemy of a wave goes down the picture closes in on it for under a second, with a moment of slow motion.

**Settings**

- Five new switches, all on at first: GLOW AND HAZE, CAST SHADOWS, REFLECTIONS, IMPACT FRAMES and CAMERA MOVES. Glow, shadows and reflections each cost some frame rate (reflections the most, and only on Nexus and Lyria); switch them off on a phone or an older computer if the game runs slowly.

**Kept**

- Nothing closes in on the ship. The far battle stays where it is in the sky, more than 600 units away; it cannot be locked or shot and it fires at nothing near. Wrecks fall ahead of the ship and are not solid. Weather, scars, flags, trees, lava falls, traffic and ice floes cannot be hit and never hurt the ship, and none of the new scenery stands where the ship can fly.
- The 48-colour palette, the dither and the ink outlines are as they were: every new effect is drawn before the picture is snapped to the palette.
- The hangar, the menus and the model viewer are drawn without any of it.

Checks: a new suite of 140 on the ten ideas on all five worlds (`scripts/e2e-graphics.mjs`), with the 128 on Koran, 108 on the campaign, 35 on the painted screens, 17 on the sound, 57 on the 0.19 arenas, 67 on the 0.20 fights, 89 on the 0.21 boss models and 92 on the 0.22 combat. The scripted pilot (skill 0.8) flew Velta, Draxis and Lyria to the end; it lost the Nexus boss once on a full run and then beat it twice. On Koran it beat the boss in 20 fights of 26, against 34 of 35 on 0.22 flown the same way. Every loss on either version is the pilot hitting the ground or the first span while it fetches the first supply drop, which lies under that span. Nothing in 0.23 changes the ship, the ground, what is solid, the pick-ups or any damage number, and no cause was found, so the difference may be chance; it is for a person to judge by flying it.

## 0.22, 28 November 2026

Combat on the way to the boss: the four ideas picked from the ten (C1, C2, C3 and C5). None of this is in the brief, so all of it is a suggestion until it is confirmed. No new sound or art was bought: the new models are built in code and the sounds are ones the game already had.

- **C1. Kill chain.** Kills made quickly build a multiplier, shown beside the score with the kills toward the next step, and a thin bar under the score for the time left: X2 after three kills in a row, X3 after six, X4 after nine and X5 after twelve. Each kill is paid at the multiplier already earned. The chain ends when the ship takes damage, or when five seconds pass with enemies in view and nothing shot down. The clock stands still when there is nothing to shoot, so the quiet stretches between waves do not cost a chain. In a boss fight a part shot away counts as a kill and the clock is ten seconds. The chain adds up to five points to the mission grade (the average multiplier the kills were made at, full marks at three), and the best chain is on the results card.
- **C2. Flight leaders.** Every flight of three or more fighters (Razorwings, Sandstings, drones) has one leader, with a gold crest on its back, a yellow bracket marked LEADER and "LEADER" in its name. It is worth half as much again. Shoot it down before any of its wing and the rest break formation for about four and a half seconds: they slide apart and drop back, hold their fire, and are marked BROKEN, and the game pays 150 more. Shoot one of the wing first and the leader is just another fighter.
- **C3. Multi-lock missiles.** Hold LOCK and sweep the nose over the enemies: each one the nose rests on for about a fifth of a second gets a numbered mark, up to four. Let go of LOCK and one missile goes to each (or press the missile button while still holding). A bigger volley takes longer to reload: a third as long again for each extra target. A plain lock and the missile button work as before.
- **C5. Scenery you can use.** Twelve things stand beside the route on every world, in three kinds: a tank on a post, a load slung in the air, and a loose block on a ledge. On Koran they are a fuel tank, slung cargo and a loose rock; on Velta a spore pod, a hanging seed and a dead bough; on Draxis a fuel tank, a slag ladle and a loose slab; on Nexus a power cell, a container and a loose plate; on Lyria a fuel drum, a supply crate and an ice shelf. Each has an orange bracket, which reads NOW X2 (or however many) when enemies are within its reach. Shoot it then and everything near it goes with it, for 100 a kill; heavy enemies are badly hurt, not destroyed. Shoot it with nothing near and the game says it was wasted. They are restored on a new attempt.

**Also**

- The first three flights with a leader and the first two pieces of scenery with enemies in reach are pointed out on screen.
- The controls screen has two new lines, for the volley and for the chain.
- The scripted pilot was taught to shoot leaders first and to use scenery only when something is in its reach.

**Kept**

- Nothing closes in on the ship. A broken flight moves sideways and away, never nearer, and comes back to where it was. Scenery is not solid: the ship can fly through it, and it never hurts the ship when it goes off. It cannot be locked by the plain lock, so it never takes a missile meant for an enemy; it can be marked in a volley.
- **Salvage, and the gold paint's score goal, are worked out without the chain's extra score.** A chain roughly doubles a good run's score, and salvage is what upgrades are bought with, so upgrades cost in flying what they did in 0.21. High scores do include the chain, so the best scores from 0.21 are easier to beat.

Checks: a new suite of 92 on the four ideas on all five worlds (`scripts/e2e-combat.mjs`), with the 128 on Koran, 108 on the campaign, 35 on the painted screens, 17 on the sound, 57 on the 0.19 arenas, 67 on the 0.20 fights and 89 on the 0.21 boss models. The scripted pilot flew all five worlds to the end with the new rules.

## 0.21, 28 November 2026

Boss models: all ten of the model ideas (M1 to M10), on all five bosses, and a new sound for confirming a menu choice. Everything here is a suggestion until it is confirmed. No sound was bought: the chime is worked out by the game's own tools.

**The ten ideas**

- **M1. Moving parts everywhere.** Every boss now has a dozen or more parts in motion while it simply stands there. The Scrap-Hauler: pennant, crown plates, claws round the core, crest fins, stack caps. The Thorn Spine: ten vertebrae that sway one after the other, hackles, ribs, a head on a neck, a jaw, a crown. The Magma Titan: stacks that pump, pauldron tops, clamps, a reactor cap, fins, spinning barrels, banners. The Dreadnought: a radar dish, running lights that chase along the keel, gun-port lids, keel and stern fins, a main gun on a sled that recoils. The Signal Core: an upper shaft that floats, a crown of four shards, frost slabs, veins that flash a pattern, a beam into the sky.
- **M2. Damage you can see.** Each boss carries seven to ten armour plates (the Scrap-Hauler keeps its four) that blow off one at a time as its total armour falls, leaving a wound that glows. Cracks open at about two thirds, two fifths and one fifth; fires start low down. Whole, cracked, failing and wreck are four different pictures.
- **M3. A change of shape at each phase.** Three steps on every boss: when its first guards fall, when the core opens, and when it rages. Examples: the Thorn Spine raises its hackles, then spreads its ribs; the Titan's pauldrons lift, its chest clamps open and the reactor cap rises, then its fins fan out; the Dreadnought drops its gun ports, lowers its keel fins, then stands six heat radiators up out of its deck; the Signal Core's frost leans away, its upper shaft lifts off and floats, then its crown breaks into four shards that circle the tip.
- **M4. Redrawn from the paintings.** The Dreadnought was rebuilt from its painting: pale armour over a dark lower hull, a long wedge bow, a superstructure with a visor and a red stripe, the trident and a hull number. The Scrap-Hauler was brought toward its painting: grey slabs with orange panels and the white triangle emblem, a command deck with window bars, masts and a pennant. **It keeps its treads and its skull**; the painting's walking legs were not built (see Not built yet). The Thorn Spine and the Signal Core have no painting, so their look is still this build's.
- **M5. Finer detail.** Heads, weapons and weak points were redrawn at a smaller box size. The bosses are drawn with between one and a half times and four times as many faces as in 0.20.
- **M6. A face that reacts.** Every boss has eyes (the Dreadnought a sensor bar on its visor, the Signal Core one eye of light). They follow the ship, blink, narrow when it rages or charges an attack, flicker when it is stunned, and go dark when it dies. The Thorn Spine and the Titan turn their heads as well.
- **M7. Glow that tells the story.** The glow of every boss beats like a heart, about one and a half thumps a second when whole and faster as its armour runs out, and throws a moving light on the floor in its own colour, which changes when the core opens and again when it rages.
- **M8. Signs of size.** Ladders, walkways, rails, hatches, a survey camp at the foot of the Thorn Spine and the Signal Core, and small things that circle each boss: birds round the rig, moths, repair drones, shuttles, motes of light.
- **M9. Faction and story marks.** The Legion's trident on the Titan (chest, shoulder, two armour plates, two banners) and on the Dreadnought with its hull number 07; kill tallies on the rig, the Titan and the Dreadnought; the Raiders' emblem and a skull rail on the rig; a dead survey probe on the Thorn Spine; a frozen fighter at the foot of the Signal Core. All invented for this build.
- **M10. A death of its own.** The Scrap-Hauler keeps its death and now loses its pennant and its birds. The Thorn Spine withers: it sags bone by bone, browns, and lets go of its spores, with no smoke after. The Magma Titan dies on its feet: it bows forward, the reactor blows out of its back and the cannon arm falls. The Dreadnought breaks its back: blasts walk from bow to stern and the two halves fold apart as it settles. The Signal Core goes silent: the beam cuts out, the veins go dark from the tip down, the rings stop, the crown drops shard by shard and the top slides off, with no blast.

**Menus**

- **The confirm sound is a chime.** Three bell notes going up (an E, a B and the E above, at 1319, 1976 and 2637 Hz), a little over a second long. It replaces the two-note tone. The old take is kept in `audio/originals/retired/`.

**Kept**

- Nothing closes in on the ship. None of the new parts can be hit or flown into: what can be struck is where it was in 0.20, apart from the Signal Core's upper shaft, which now lifts nine units when the core opens and takes its solid parts with it. No boss moves toward the ship, and the fights, attacks and numbers are those of 0.20.

Checks: a new suite of 89 on the ten ideas (`scripts/e2e-models.mjs`), one more on the sound (the chime), with the 128 on Koran, 108 on the campaign, 35 on the painted screens, 17 on the sound, 57 on the 0.19 arenas and 67 on the 0.20 fights.

## 0.20, 28 November 2026

Boss arenas and boss fights: the other twelve of the twenty ideas (A4, A6, A7, A8, A9, A10, B4, B6, B7, B8, B9, B10). Everything here is a suggestion until it is confirmed. No new sound was bought.

**Arenas**

- **A4. One hazard per world, on a rhythm.** Koran: DUST DEVILS. Velta: SPORE CLOUDS. Draxis: LAVA GEYSERS in the moat. Nexus: a LASER GRID across the deck (stay above it, or drop into a trench). Lyria: ICE FALL. Each goes off at six fixed places, two at a time, always in the same order, every 11 seconds. A ring on the ground marks the place for about a second and a half before anything hurts. It never comes up under the ship. It waits while one of the boss's set pieces is under way, and the boss holds its set piece while the hazard is going off.
- **A6. Two heights.** Two spans stand in each arena (rock arches, root arches, gantries, ice arches, and on Nexus a long roof and a bridge over the trenches). Fly under one or over it. They are solid, stop shots and do not break. No cover stands in line with the way through one within 175 units of its mouth (about a second and a half at cruise); to make that so, one rock pillar on Koran and one thorn trunk on Velta moved inward from where 0.19 had them.
- **A7. Things to fly through.** Four rings in each arena, one under each span and two standing free. Flying through one fills the boost tank and scores 150; it then rests for 15 seconds. The Nexus trench roof makes a 150-unit tunnel with a ring inside it.
- **A8. Supply drops.** Nothing lies in the arena at the start. A pick-up is dropped at each part of the fight: the first in the way under one span, the second on top of the other, the third in the open. A wingman who was saved drops a repair in front of the ship when the core opens.
- **A9. An edge that can be seen.** A fence of light in the world's own colour shows as the ship nears a side, an end or the ceiling, with ARENA EDGE on the HUD. Touching it still rolls the ship round to face the boss: that was kept as the safety net, so the fence replaces the invisible line and not the roll.
- **A10. Light and weather follow the fight.** The picture dims and warms a step when a guard stage falls and when the core opens, reddens when the boss rages, and the storm comes in for the rage and the last stand. Two wrecks of the lost squadron lie smoking in each arena.

**Bosses**

- **B4. Send shots back.** In a boss fight a shot the ship barrel-rolls through flies back at the nearest part of the boss that can be hurt, three times as hard, for 25 points (SENT BACK). Missiles, beams and shockwaves are not sent back.
- **B6. Weak points on a rhythm.** While two or more guard parts stand, one at a time is open: it glows amber, the HUD marks it OPEN, and it takes 1.75 times the damage. The mark moves on every 5 seconds. Every part of a boss now shows what it has left.
- **B7. The boss breaks your cover.** Once a guard stage has fallen, every 17 seconds the boss picks the standing cover nearest the ship, shows a line to it for a second and a half, and takes 130 of its 240 points. It does the ship no harm. Not while it is stunned.
- **B8. A job for each weapon.** Missiles do double damage to turrets, batteries and weapons; bombs to shield nodes and to the Scrap-Hauler's systems; the charged shot to armour and to every core. A letter beside the brackets says which: M, B or C.
- **B9. A last stand.** Below 15% the boss sheds what weapons it has left, nothing gets through for a little over a second, and then it is easier to stagger (110 instead of 150) while its set piece comes round every 6 seconds.
- **B10. Scored fights.** 100 for every part shot away, 400 for every phase flown without damage, 6 for every second under 170. The bonus is added to the score, shown on the results, and counts for up to 5 points of the grade.

**Kept**

- Nothing closes in on the ship. The hazards stand where they are, the fence does no damage, and the boss still fires only at a pilot who is facing it.

Checks: a new suite of 67 on these twelve (`scripts/e2e-fight.mjs`), with the 128 on Koran, 108 on the campaign, 35 on the painted screens, 16 on the sound and 57 on the 0.19 arenas and fights.

The scripted pilot (`scripts/bot.mjs`) now goes for a supply drop in the arena when one is in reach, as a player would. Before it learned that it lost the Draxis fight twice, hit by set pieces it does not dodge, because the bomb and repair no longer lie on its path from the start.

## 0.19, 28 November 2026

Boss arenas and boss fights: the first eight of the twenty ideas offered (A1, A2, A3, A5, B1, B2, B3, B5). Everything here is a suggestion until it is confirmed. No new sound was bought: every new event uses a sound the game already had.

**Arenas**

- **A1. Five different places.** The arenas no longer share one oval floor. Koran: THE SCRAP PIT, a rock spur behind the rig and two dunes. Velta: THE ROOT RING, a hollow that steps up twice, crossed by five great roots. Draxis: THE FOUNDRY PLATFORM, a deck ringed by a lava moat with four causeways. Nexus: THE GUN DECK, a flat deck with a trench down each side. Lyria: THE CRATER, two terraces and a frozen lake in front of the Signal Core.
- **A2. Cover that breaks.** Four to six pieces in each arena: rock pillars, thorn trunks, slag stacks, deck towers, ice spires. They stop shots from both sides and shorten beams. They crack at half strength and come down when it is gone; the stump is low enough to fly over. Bombs and missiles damage them too.
- **A3. The arena changes three times in a fight**: when a guard stage falls, when the core opens and when the boss runs hot. A notice names the change a moment before the ground moves. Koran: a rock fall, a split across the floor, the spur comes down. Velta: root walls rise in front of the Spine, the great roots draw back, the walls move. Draxis: the front causeways fall, the moat widens, the lava rises. Nexus: the forward deck blows open, a tower comes down, the aft deck opens. Lyria: the lake breaks up, then a crevasse opens on each side. The ground never moves under the boss or under the turrets that rise during the fight. Lava and water hurt a ship that flies into them.
- **A5. Three things in each arena to turn on the boss**: fuel tanks, seed pods, coolant tanks, power pylons, resonance crystals (green brackets). Shooting one damages whatever part of the boss is exposed, staggers it, and scores 300.

**Bosses**

- **B1. Weapons can be shot off** (orange brackets). Scrap-Hauler: both grinder arms and the missile rack. Thorn Spine: venom gland (bolt sweeps) and spore sac (spore mines). Magma Titan: arm cannon and two shin vents (eruptions). Obsidian Dreadnought: main gun (beam), bow battery (sweeps) and bridge gun. Signal Core: tip lens (sweeps) and ring anchor (ice shards). A weapon that is gone takes its attack with it for the rest of the fight. Weapons are not part of the armour bar; each scores 200. With each one lost the boss fires what it has left a little faster.
- **B2. Stagger.** A thin meter under the armour bar fills with hits landed close together and drains when the firing stops. Fill it and the boss is stunned for 4.5 seconds: it stops firing and its core lies open. While the guards still stand the open core can be brought down to half and no lower; once the core is open for good, a stunned boss takes half as much again. It cannot be staggered again for 7 seconds.
- **B3. Break the big attack.** Every beam, the Scrap-Hauler's fire breath and every set piece charges at a glowing point (yellow brackets, BREAK IT). Shoot the point out before it finishes and the attack never comes, for 150 points, and the boss is staggered as well unless it has just been.
- **B5. A set piece for each phase**, named on the HUD with the way out: a shockwave along the ground (CLIMB OVER IT), a flat beam swung across the arena (CLIMB OR DIVE), a wall of slow shots with a hole in it and a row of marked ground with one place left out (FLY THROUGH THE GAP). Scrap-Hauler: TREAD QUAKE, MORTAR RAIN, FURNACE WALL. Thorn Spine: THORN LASH, ROOT QUAKE, SPORE WALL. Magma Titan: ROCKET RAIN, GROUND SLAM, REACTOR SCYTHE. Dreadnought: BROADSIDE, LANCE SWEEP, DEPTH CHARGES. Signal Core: RESONANCE RING, PRISM SWEEP, STATIC WALL. They come every 12 seconds, every 9 once the boss runs hot, only from in front, and are called off if the pilot turns away.

**Kept**

- Nothing closes in on the ship: bosses stay where they stand and fire only at a pilot who is facing them. The set pieces follow the same rule.

Checks: 128 on Koran, 108 on the campaign, 35 on the painted screens, 16 on the sound, and a new suite of 57 on the arenas and boss fights (`scripts/e2e-arena.mjs`).

## 0.18, 28 November 2026

Recorded sound in the style of a 1980s sci-fi anime (music, effects and a voice for every line), and boss arenas a quarter larger with reinforcements. See `docs/AUDIO.md`.

**Sound, made on Higgsfield**

- **A soundtrack**: a title theme behind every menu, briefing music, a prologue theme, a tune for each of the five worlds, one boss tune, music for the mission complete and mission failed screens, and the fanfares. Fifteen pieces, about 19 minutes; eleven of them loop.
- **The sound effects are recordings**: 45 sounds in 80 takes, each set to the loudness of the computed sound it replaces. The engine, the wind and the enemy motors are still computed, because they change with speed and distance.
- **Everybody speaks**: 84 lines in eight voices. Nero, Rixa, Selaen, Vorax, the Lyria signal, EMBER and ANVIL on the radio, and a narrator who reads the prologue. Radio voices are played through a cockpit-radio filter. The words are the game's own text.
- **The radio takes turns**: a line waits for the one before it to finish, and the box stays up until the line has been said. A wingman's call for help, its thanks or loss, and Nero's line when a boss falls break in at once.
- **The prologue is read aloud**, a page at a time, and each page waits for its reading. Nero says his line on the briefing screen.
- **Settings**: VOICES volume, SOUND SET RECORDED / CLASSIC (the computed sound, as before), MUSIC TEST and VOICE TEST beside SOUND TEST.
- The recordings are fetched as they are needed (about 25 MB in all; the effects and the title theme at the first press, a world's tune and voices when its mission starts). If a file cannot be had, the computed sound plays instead. The single-file copy has no recordings.
- Nobody has listened to any of it yet: it has been measured and transcribed, not heard. The voice cast, the takes and the mix are suggestions.

**Boss arenas**

- **A quarter larger**: every arena is 25% longer and 25% wider.
- **Reinforcements at every part of the fight** (a suggestion): guards when the fight begins, more guards and two ground turrets when a part of the boss is shot away, a heavy guard when the core opens, and a last wave when the boss runs hot. Never more than five guards, one heavy guard and four turrets at once. They hold their place and fire only from in front, like everything else.

**Fixed**

- A cutscene page with no reading no longer waits at least 1.6 seconds before moving on by the clock.

Checks: 128 on Koran, 108 on the campaign, 35 on the painted screens, 16 on the sound.

## 0.17, 28 November 2026

The approved art pack on every screen outside the cockpit, three camera views, and a sharper picture.

**Artwork (see `docs/ART_ASSETS.md`)**

- **Title screen**: the full-size title painting at 16:9, never stretched, with PRESS START in the dark strip at the bottom. Enter, Space, a controller's A or Start, a click or a tap.
- **Main menu** on the hangar painting: PLAY, MISSION SELECT, PAINT, HANGAR, ARCHIVE, CONTROLS, SETTINGS. The buttons are live and stand where the painted ones were; the painted ones were taken out of the picture so nothing is doubled.
- **Mission select** with a picture, name and status for each of the five missions and a preview of the one chosen. All five say PLAYABLE because all five levels exist; locked ones say LOCKED.
- **Mission briefing** before every mission: title, planet, hostiles, commander, objective, the world's picture and Nero on the radio, with LAUNCH and BACK. Koran's objective is the brief's own sentence.
- **Mission complete and mission failed** over the flying picture: enemies destroyed, time taken, objectives completed, damage received, score, salvage and the grade medal from the UI kit; Retry and Exit to Menu on a failure.
- **Paint** is its own screen over the live turntable. Moving down the list shows a scheme; pressing fits one that has been earned. The Sunlance stays white unless the player changes it.
- **Hangar** shows the Sunlance sheet and its specifications beside the upgrades.
- **Archive gallery**: 32 pictures under Nero, Sunlance N-01, Worlds, Enemies, Factions and Bosses. A picture is fetched when it is chosen. Small panels are shown at preview size.
- **Cutscene and radio player**: a row of pictures with words under them, an optional radio line with a portrait, an optional sound per frame, moved on by a press or by the clock, skippable. The prologue now uses it, with four supplied keyframes and its existing text.
- **HUD in flight** redrawn as pixel art in the kit's colours and shapes: slanted navy plates with thin cyan lines and orange marks, slanted segmented bars, lettering in pixel italics, orange corner marks on the reticle. It shows what it showed before.
- Pause, Controls, Settings, Remap and the archive shelves are restyled to match. Lists scroll, so Settings no longer runs off the picture.
- All of these are page elements over the game's picture, scaled to the window, with keyboard, controller, mouse and touch going through the same menu code as before. `?pixelmenus` gives the old pixel menus.
- With the briefing screen in place, the old intro's map and dossier pages are no longer shown after Launch; the fly-over of the world still is.
- The pack's own cut-outs were misaligned, so every small picture was cut again from the three source boards (`scripts/build-assets.py`). Originals are kept in `art/originals/`.

**Camera and picture**

- **Three camera views**: chase, far and cockpit. V or C, a controller's Back/View button, CAM on touch, or Settings.
- **Sharper default picture**: 608 x 330 instead of 456 x 248, and a new 760 x 412. Settings still offers 456 x 248 and 304 x 166. A saved 456 x 248 from an older build is moved up once.
- **Ink outlines** round the Sunlance, enemies and bosses (Settings: INK OUTLINES).
- **48 colours per world** instead of 30, with lighter dithering.

Checks: 125 on Koran, 104 on the campaign, 35 on the painted screens.

## 0.16, 28 November 2026

All ten suggestions from the 0.15 list. Everything here beyond what the brief names is a suggestion until it is confirmed.

- **Music while flying.** Each world has its own tune on the rails and all five share a boss tune. They are computed like the other sounds (57 now), loop every 30 to 45 seconds, and Settings has a MUSIC volume. Nobody has listened to them yet.
- **Longer missions.** Three new stretches of 1,500 units are let into every route, before the third, fourth and fifth areas, each with its own scenery, waves and power-ups. The rails now take a little over two minutes (it was about 70 seconds) and a whole mission about four and a half for the scripted pilot. The flying speed is unchanged.
- **Wingmen.** In the first new stretch of every world a friendly fighter is found with two fighters on its tail: EMBER on Koran, Draxis and Lyria, ANVIL on Velta and Nexus. Shoot both down and the wingman thanks you, leaves a repair, scores 500 and flies and fires alongside until the boss. Leave it and it is lost, and its two chasers turn on the Sunlance. The names, the lines and the whole idea are a suggestion: the brief approves no wingmen.
- **Story moments inside missions.** Two short radio moments on every world, in the second and third new stretches: Nero noticing something, or the world's leader speaking. A saved wingman answers some of them. All of it is story draft.
- **Grades and medals.** Every mission won is graded S to D (objectives 30, armour kept 25, enemies destroyed 20, accuracy 15, the wingman 10; ten off for each checkpoint retry). The grade and its medal are on the results screen and the best one is kept on the mission screen.
- **Ship upgrades.** A won mission pays salvage (a tenth of the score, more for a medal). HANGAR / UPGRADES on the main menu spends it on six upgrades, two or three levels each: armour plating, cannon cooling, missile racks, boost tank, charge coils, bomb bay. STRIP THE SHIP gives all of it back.
- **A model viewer in the archive.** Every ship and giant in the archive can be opened on its own, turning; left and right turn it by hand.
- **The full Scrap-Hauler fight.** The brief's three steps: the two turrets, then the exposed systems (the radar mast, which guides the missile rack, and the two tall vent stacks), then the command core. Which systems they are is a suggestion.
- **The Magma Titan redrawn from its illustration**: the horned head, the trident chest core, a fist arm and a cannon arm, shoulder rocket batteries, lava seams. Its fight is the same; plasma now comes from the cannon arm. What the ship can strike is kept to about the old outline, and the chest stands clear of the core, so it is no harder to fly past or to hit.
- **Portraits for Selaen and Vorax** taken from the factions sheet in the art pack, in place of the box-built ones. The Lyria signal keeps its box portrait (there is no art for it).
- The scripted pilot finished every world: Koran 4:21, Velta 3:51, Draxis 3:36, Nexus 4:31, Lyria 5:24.
- Checks: 124 on Koran and 97 on the campaign, with new ones for every item above. Nothing new closes in on the ship: the chasers hold in front like any other wave and fire at the wingman, not from behind.

## 0.15, 28 November 2026

Longer mission intros, a backstory and an archive.

- Every mission opens with an intro of about 40 seconds: the system map with the story so far, a briefing on the world and whoever holds it, a fly-over of the level in four shots, and the Sunlance dropping onto the rail under the mission card. Koran keeps its lift-off from the pad.
- A prologue before the first mission, shown once: the Palax system, the routes closing, the squadron that did not come back.
- Fire moves the intro on a part, pause skips all of it, and Settings has a MISSION INTROS switch. Restarts and retries go straight in.
- Intro music: a slow theme, a faster one with drums, and a hit under the mission card. Computed, like the other sounds (51 now).
- Two lines on the results screen after a win say what was found, and lead to the next mission.
- ARCHIVE on the main menu: 26 entries on worlds, factions, people, ships and giants that open as missions are flown, and the prologue to watch again.
- The story beyond the brief is a draft, kept apart from the brief's own lines in `src/story.ts` and starred in the archive.
- Pixel planets, drawn by the game: Koran, Velta, Draxis, Nexus with its ring, Lyria and Solaris.
- 11 new automated checks (58 on the campaign); every fly-over shot was looked at on all five worlds.

## 0.14, 28 November 2026

The rest of the game: four more worlds, four more bosses, a campaign.

- Velta, Skyroot Pursuit: a jungle valley with a river, giant trees, floating islands, root tunnels, a spore field, the Living Ark and the bio-sanctum. Boss: the Thorn Spine and its Seed Core.
- Draxis, Forge Siege: basalt and lava, ash cloud, an anti-air gauntlet, the reactor trench, carriers overhead and the mech foundry. Boss: the Magma Titan.
- Nexus, Ringfall Assault: the ring city at night, with traffic lanes, the ring spine, dockyards and skybridges between towers. Boss: the Obsidian Dreadnought (turrets, shield nodes, engines, core).
- Lyria, Icebound Signal: a glacier valley, a meltwater run, an ice cavern, an abandoned research station and a whiteout. Boss: the Signal Core. All of Lyria is a suggestion; the brief leaves it open.
- Two new enemies: the Scythe Energy Ship (a warning line, then a beam along it) and the Phase Hunter (flickers out and comes back elsewhere ahead).
- Campaign: missions open one after another, progress and best scores are saved, the end screen offers the next mission, and winning the last one shows CAMPAIGN COMPLETE with a total score.
- Difficulty: Easy, Normal and Hard on the mission screen.
- Shield bubble, overdrive, rapid fire and wing drones are placed on the later worlds.
- Fixed guns on pedestals on every new world.
- Each boss has its own victory line (it was RIG DESTROYED for all of them).
- Nothing on the new worlds closes in on the ship, enemies stay until destroyed, and every boss stays in its place and fires only at a pilot facing it.
- 122 automated checks on Koran and 47 new ones on the campaign; a scripted pilot has flown all five worlds to the end.

## 0.13, 27 November 2026

A wider canyon, more scenery, faster flying.

- The canyon is about a third wider from the rim to the arena, and the lane the ship flies in is 140 units either side (it was 100 to 120).
- New rock: 29 buttes, spires and buttresses beside the lane.
- An ore railway down the whole canyon floor, with trackside lamps and abandoned wagons, and loose rock across the floor.
- Overhead: nine pipe bridges and eight more lamp cables.
- On the walls: scaffolding, more pipelines. On the rim: wind turbines, refineries with flickering flare stacks, more cranes.
- On the floor: more pumps, wrecks, camps, derricks, tanks and banners; the outpost has eight more buildings and three more wind pumps.
- More shapes in the dust storm.
- Faster: cruise 84 (was 70), boost 150 (was 125), brake 44 (was 36), quicker sideways movement, a slightly wider view, and a few speed lines at cruise.
- None of the new scenery can be hit, and none of the new rock is in the lane.
- 122 automated checks.

## 0.12, 27 November 2026

More room, and enemies that stay.

- Enemies no longer fly off. Each one flies onto the screen, turns, faces the ship and attacks, and stays in front until it is shot down, from one part of the canyon into the next. The only time anything goes without being destroyed is the cut to the Scrap-Hauler.
- No more than eight in front of the ship at once. The next wave waits for room, or comes a moment after the sky is emptied.
- Slow shots: about two seconds from the enemy to the ship (it was under half a second), fatter, aimed at where the ship is now. The formation fires less often.
- Fewer power-ups in Koran and further apart: six on the rails (cannon, repair, missile, bomb, big repair, cannon), at least 500 units between them, and three in the arena. The hidden extra life is still under the bridge.
- Shield bubble, overdrive, rapid fire and wing drones are held back for later levels. A Shield Drone now drops a small repair.
- Fixed: the gunship's cannon shots and the ground turrets' shots never appeared. They do now.
- The last waves of the dust storm come a little earlier, so there is time to finish them before the rig.
- 121 automated checks.

## 0.11, 27 November 2026

Sound design.

- Every sound rebuilt. The old ones were single beeps and hisses; the new ones are built in layers, the way a recorded effect is: attack, body, low end and the loose bits that trail after. 46 sounds in 80 takes, worked out on a second thread while the menu is up.
- Lasers: snap, falling zap with a metallic ring, thump. Heavy bolts, Jackal guns and the charged blast each have their own.
- Blasts: crack, fireball, boom, rumble and debris, in several takes at varying pitch.
- Plasma bomb: its own launch, an intake of air, then a boom with lightning in it and a long tail.
- Enemies: motors for each kind (the three nearest are heard), a sweep as they fly in, a whine as their guns come to bear, a falling whine from burning wrecks.
- Placement: left and right, distance, a short delay for far-off sounds and a canyon echo.
- The ship: turbine, afterburner, barrel roll, a muffled cockpit when hit. Wind, storm howl and thunder.
- The Scrap-Hauler: furnace and treads, roar, hydraulics, arm slams, fire breath, klaxon.
- Slow motion drops the pitch.
- Settings: a sound test.
- 118 automated checks.

## 0.10, 27 November 2026

The graphics pass. All twelve ideas.

- Explosions: white flash, fireball of cubes, shock ring, tumbling debris, embers and lingering smoke. Big ones close by white the frame out for an instant. Plasma and shield blasts burn teal and blue.
- Lighting: a low sun with long shadows across the canyon, a rim of light on every model, and up to four moving lights at once, so bolts, missiles, explosions, the bomb and the boost exhaust light the rock and the ships around them.
- Speed: streaks under boost and a camera hum.
- Sky: drifting high cloud, Solaris with a halo and rays, ringed Nexus, Velta and Draxis.
- Richer canyon: turning bucket wheels and wind pumps, pump jacks, cranes, cable cars, pipelines, wrecks, camps, blinking beacons, and banded strata in the rock.
- Weapons: bolts with a hot core and a fading tail, sparks thrown along the shot, dust from ground hits.
- Enemy damage: two worn stages with lost plates, scorching and smoke. Most fliers and the gunship now burn and spiral down before they blow up. A wreck never comes toward the ship.
- Dust storm: sand blown across the picture, silhouettes of hulks, lightning and thunder.
- HUD: pulsing lock reticle with a lock-on ring, icons for pick-ups and weapons, a wedge that points at where a hit came from, 40x40 radio portraits.
- Colour grade for each of the six zones.
- Slow motion on the shot that kills the Scrap-Hauler and on its final blast.
- Ship detail, the twelfth idea, was built in 0.9.
- 113 automated checks.

## 0.9, 27 November 2026

The Sunlance, rebuilt. All twelve ship ideas.

- Sharper model, matched to the Sunlance sheet: long pointed nose, amber canopy, stepped wings with orange tips and winglets, N-01 on the left wing, the Resistance emblem on the right, twin fins, layered plates.
- Variable wings: swept back under boost, spread on the brake with both flaps down as an air brake.
- Engine life: exhausts stretch with speed, flare with a ring of flame as boost lights, and leave ribbons that stay in view.
- Nero in the cockpit under dithered glass. His head turns with the stick. Cyan instrument glow.
- Flight animation: the ship banks on a soft spring, the nose leads a climb or dive, lifts on the brake and tucks under boost. The barrel roll snaps round fast and eases out, with white ribbons off both wing tips.
- Weapon hardpoints: twin, wide and heavy guns are different guns under the wings. Micro missiles hang on wing racks, drop clear and then light. A charging blast glows at both muzzles.
- Damage look: scorched plates and grey smoke below 60 percent armour, more scorching below 35, and below 30 the left wing tip is torn off, the stump sparks and the right engine coughs.
- Shield: a shimmering shell of panels that flares white when hit. Rapid fire: the hull runs gold and sheds gold dust. Wing drones are small Sunlances in the same paint.
- Navigation lamps (red, green) and a white strobe on the spine.
- Paint schemes on the main menu: Resistance white, stealth graphite (beat the Scrap-Hauler), Solaris gold (8000 points in one run), desert camo (50 enemies in one run). New paint is announced on the results screen.
- Hangar menu: the Sunlance turns on a turntable with Nero beside it.
- Launch sequence from the menu (fire skips it) and a victory lap with rolls round the burning rig behind the results.
- 105 automated checks.

## 0.8, 27 November 2026

A Scrap-Hauler worth being afraid of.

- Scale: the rig is 35 percent bigger and fills the arena.
- A skull for a face: a heavy scowling brow, sunken eye sockets, a nose cavity, jagged teeth and corner fangs, horns, and spikes along the skirts.
- Grinder arms: two jointed arms with spinning drums follow the ship, rear up and smash the arena floor. Being under one costs 14 armour, brushing an arm 10.
- Roaring furnace: the jaw gapes and roars before the big attacks, with flames and embers. New attack in the core phase: fire breath, a one second stream of fire after a one second roar. The eyes follow the ship.
- Trophies: a Resistance fighter chained to the flank, another hanging gutted from the crane, wing panels nailed to the tower, torn Jackal banners, a kill tally, and Rixa's mark on the forehead plate and the tower.
- Smoke and heat: four stacks pouring black smoke, heat haze, sparks and molten scrap dripping from the jaw.
- Treads: the rig drives on its tracks, crushes the boulders in its way and drags a wake of dust. It only ever backs away from the ship, never drives at it.
- Visible damage: each turret you destroy blows a flank plate off and starts a fire; the stern plate goes at 82 percent core armour; the forehead plate and one eye at 62 percent; more fires at 48 percent.
- Rage below 35 percent: the hull glows red-hot, the remaining eye turns red, the treads and arms speed up, and shells, volleys, missiles and fire breath come faster. Rixa has a new line.
- Death sequence, six seconds: explosions march from stern to skull, the plates fly off, the stacks blow, the eyes gutter out, the jaw tears loose and drops, the core runs away, then one blast with a shock ring that takes the last drones with it.
- The command core now stands on a reactor column above the skull, so it can still be hit from straight ahead.
- 87 automated checks.

## 0.7, 27 November 2026

Enemies in front, and a barrel roll you can find.

- Nothing flies at you any more. Enemies used to drop in far ahead and close to their station, or wait at a post while you flew up to them. Now every enemy arrives in a wave close in front of the ship, flies away from you to its place, turns round to face you, flares into an attack posture, and only then fires. The distance to an enemy never shrinks by more than a crawl.
- More to shoot: 55 enemies in the canyon in 14 waves (21 before), up to a dozen on screen. The next wave comes early if you clear the sky. The formation shares its fire so the bolts stay dodgeable.
- Formation enemies are drawn and hit bigger, and sit a little closer.
- Barrel roll: one tap on the new <ROLL and ROLL> touch buttons, Q / E or a double-tap of a side key, X / B or a stick click on a controller. It is ready again in under half a second (one second before), catches bolts a little wider than the ship, shows DEFLECTED, and has a ROLL gauge under the boost bar. The first-seconds hints name it, and if you are hit before ever rolling the game shows you the button.
- In the arena the Hunter Drones hold a guard ring round the rig instead of chasing round to your nose.
- Boss arena a little bigger again: about 12 percent wider and 90 units longer.
- 78 automated checks.

## 0.6, 27 November 2026

Weapons and power-ups.

- Charged blast: hold fire and a blast charges in a second while the cannons keep firing; let go to launch a homing shot with splash damage.
- Cannon upgrades: GUN pick-ups step the cannons from twin to a wide spread to heavy bolts. A big hit knocks them down a level.
- Eight more power-ups: armour repair small and large, shield bubble (three hits), boost overdrive, rapid fire, wing drones, and one hidden extra life under the broken bridge.
- Score rings: two chains of five gold rings. All five in a row extends the armour bar.
- A score, shown in flight and on the results screen.
- Shield Drones drop a shield bubble or a repair when destroyed.
- The HUD shows the cannon level, shield hits left, lives, and timers for rapid fire, wing drones and overdrive.
- Cannon fire rate is now exact at any frame rate (it ran slightly under eight shots a second before).
- 72 automated checks.

## 0.5, 27 November 2026

Two new enemies.

- Shield Drones. A small teal drone hangs above another enemy and throws a shield over it, drawn as a turning cage with a beam back to the drone. Shots, missiles and plasma bombs do nothing to the shielded enemy until the drone is destroyed; the target brackets turn teal and the readout says SHIELDED. One guards a Hunter Drone at the bridge and one guards the gunship at the settlement.
- Sand Skiffs. Low Jackal ground vehicles that race along the canyon floor ahead of you, trailing dust and firing upward. Two in the narrows and two in the storm. Like everything else on the rails they stay ahead and in view and never come back at you.
- Nero calls out each new enemy the first time it appears.
- 56 automated checks.

## 0.4, 27 November 2026

The boss.

- New Scrap-Hauler model, much larger and more detailed: a face with glowing eyes under a heavy brow, a furnace mouth with steel teeth and a working jaw, four track pods, an offset command tower with a turning radar, a swinging scrap crane, exhaust stacks, a missile rack, patched plating and Jackal banners. There is no concept sheet for the rig in the art pack, so this is an original design from the brief.
- Boss intro: the run stops at the mouth of the arena, a warning sounds, Rixa comes on the radio, the rig's eyes light, its jaw drops and roars fire, the turrets rise and its armour bar fills. Three camera shots, about seven seconds. Fire, missile or bomb skips it, and it is not repeated after a checkpoint retry.
- Whatever is taking damage flashes white: a turret with its sponson, the core with its cage. Shots that do no damage (hull, closed shutters) do not flash.
- The rig's heavy shells now come from the furnace mouth; the jaw drops just before each one.
- The boss arena is slightly bigger: about a sixth wider and a tenth longer, with the rock pillars moved out to match.
- 54 automated checks.

## 0.3.1, 27 November 2026

- Enemies no longer fly at the player. On the rails every fighter, drone and the gunship takes up a place in front of you, stays on screen there, weaves and shoots until it is destroyed or the fight moves on. Fighters drop in over the canyon rim ahead of you.
- Formations move part of the way with you and close up round bends, so they stay in view and under the guns.
- About half of enemy shots on the rails are near misses: sitting still to aim is risky, not fatal.
- More space in the canyon: it is wider from end to end and the narrow stretches are nearly twice as wide, the two sharpest bends are eased, and the space you can fly in is about twice as wide in the narrow stretches and a little taller.
- A few enemies in the boss arena: three Hunter Drones lift off the rig when it wakes, and it tops them back up to three when the core opens. They use guns only and only shoot from in front of you.
- 50 automated checks.

## 0.3, 27 November 2026

On rails, in the style of Star Fox 64.

- The canyon is on rails up to the boss: the ship is carried along, the stick moves it and aims.
- No enemy attacks from behind on the rails. Fighters that pass you come round in front again.
- Free flight in the Scrap-Hauler arena. Leaving the arena makes the ship barrel-roll back toward the rig by itself.
- Brake: S on the keyboard, LB on a controller, a new BRK button on touch.
- Power-ups: M adds a homing missile to each salvo (up to three), B adds a plasma bomb.
- Plasma bomb: B or F on the keyboard, Y on a controller, a new BMB button on touch. A second press sets it off early.
- The flak above the rim is gone; the rails keep the run in the canyon.
- 47 automated checks.

## 0.2, 27 November 2026

Concept art pass, from the PALAX art and project handoff pack.

- Sunlance, Razorwing and Hunter Drone rebuilt from their concept sheets.
- New enemy: Sandsting interceptor. Two meet you at the canyon rim and two escort the gunship.
- New enemy: Jackal Heavy Gunship, holding the raider settlement (replaces the three drones there).
- Dust Jackal banners with the Jackal mark, two mining bucket-wheels, tarp awnings and teal work lamps in the canyon; banners, tarps and lamps on the Scrap-Hauler.
- Radio box with pixel portraits of Nero and Rixa, made from the character art.
- Teal added to the palette (30 colours).
- Developer model sheet for comparing ships with the art.

## 0.1.2, 27 November 2026

- Up is up, down is down is now the default for the stick, D-pad, touch stick and arrow keys. Saved settings are switched over once.
- The controller D-pad steers in flight.
- Installable from its own web address: home-screen icon, full screen, offline copy.

## 0.1.1, 27 November 2026

- Settings now open with steering direction switches: stick and arrow keys (pull back or push up to climb), mouse up/down, left/right reversed, roll reversed. The arrow keys now follow the stick switch.
- Controller barrel roll on X (left) and B (right).

## 0.1, 27 November 2026

First playable: Koran Canyon Run.

- Low-resolution voxel renderer: 456x248 picture, hard-pixel scaling, 29-colour palette, ordered dithering, dithered fog and storm dust, terrain shadows.
- Koran canyon with six landmarks: rim, narrow canyon, broken mining bridge, raider outpost, dust storm passage, Scrap-Hauler arena.
- Sunlance N-01 flight: fast roll, pitch and yaw, dive gain, climb loss, turn drag, stalls, boost, barrel roll, chase camera that rolls with the ship.
- Cannon, lock-on missiles, collision damage, armour, destruction, checkpoint and restart.
- Razorwings, Hunter Drones, Energy Turrets and the simplified Scrap-Hauler boss.
- Pixel HUD, start menu, mission select, controls, settings with key remapping, pause, game over and mission complete with results.
- Mouse and keyboard, controller and touch controls. Synthesised sound.
- 32 automated acceptance checks and a scripted pilot.
