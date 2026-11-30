# Art assets: what was supplied, what the game uses

PALAX 0.17 puts the approved art pack (`PALAX_First_Flight_Separated_Assets_For_Claude.zip`, 44 PNG files, 28 November 2026) into the game. This page records where every picture went, which pictures need better versions, and what is still a stand-in.

## Where things live

| Folder | What it holds |
| --- | --- |
| `art/originals/` | The pack exactly as supplied (source boards, full screens, UI kit, menus, worlds, characters, ships, keyframes, its README and manifest). Never edited. The pack's `08_Legacy_Cinematic_Artwork` zip (91 MB of earlier concept art) is not copied in. |
| `scripts/build-assets.py` | Builds the game's pictures from the originals: `python3 -I scripts/build-assets.py`. |
| `public/assets/palax/` | The pictures the game loads: 54 WebP files, about 2.1 MB in all, in `branding`, `menus`, `ui`, `characters`, `ships`, `enemies`, `bosses`, `planets`, `cutscenes` and `reference`. |
| `src/assets.ts` | The asset manifest in code. Every screen asks for a picture by key (`ART.title`, `ART.koran`), never by path. It also holds the gallery's contents. |
| `src/ui/anime.ts` | The painted screens: panels, buttons, cards, radio message, cutscene frame. All drawn in code in the approved style; no picture has lettering laid over its own lettering. |

## How the three kinds of picture are treated

1. **Full size** (1672 x 941): the title screen, the main menu and the UI kit. The title and the main menu fill a 16:9 stage that scales with the window and is never stretched.
2. **Small panels** (about 420 pixels wide), cut from the three composite boards. They are shown as previews inside a card, never over the whole screen, and never enlarged past 2.6 times their size.
3. **Reference only**: the UI kit and the mocked-up screens (briefing, mission select, results, HUD, pause). The game does not show them; its own panels and buttons are drawn in code to match them.

## The pack's own cut-outs were not usable

The 44 separated PNGs were cut on a grid that does not match the boards, so most carry the wrong picture or strips of their neighbours. Examples: `nero_character_turnaround.png` shows the mission-complete mock-up, `enemy_fighters_reference.png` shows the settings mock-up, `sunlance_reference.png` shows mission failed, `faction_portraits.png` shows the controls mock-up, the world panels carry strips of the panels beside them, and each icon carries a slice of the next tile.

Every small picture in the game was therefore cut again from the three source boards (`00_Source_Boards/artboard_01..03.png`) along the gaps between panels. The three full-size pictures are used as supplied.

## Pictures in the game

| Screen | Picture (key in `src/assets.ts`) | Source | Size |
| --- | --- | --- | --- |
| Title | `title` | `01_Full_Screens/title_screen_16x9.png` | full |
| Main menu, backdrop of the list screens | `hangar` | `01_Full_Screens/main_menu_16x9.png`, with its painted buttons and "A SELECT / B BACK" painted out so the live buttons are not doubled | full |
| Mission select, briefing | `koran`, `velta`, `draxis`, `nexus`, `lyria` | board 3 | small |
| Briefing radio, mission complete | `neroPortrait` | cut from the title painting | 360 x 360 |
| Mission complete | `medalS`, `medalA`, `medalB`, `medalC`, `medalD` | UI kit, background keyed out | 229 x 132 |
| Hangar | `sunlanceSheet` | board 1 | small |
| Prologue cutscene | `systemMap`, `koran`, `flightFormation`, `neroHangar` | boards 2 and 3 | small |
| Archive gallery: Nero | `title`, `neroSheet`, `neroSheet2`, `neroHangar`, `neroCockpit`, `neroSunset`, `crewHangar` | boards 1 to 3 | 1 full, 6 small |
| Archive gallery: Sunlance N-01 | `hangar`, `sunlanceSheet`, `sunlanceSheet2`, `flightFormation`, `formationSmall` | boards 1 to 3 | 1 full, 4 small |
| Archive gallery: worlds | `systemMap`, `solaris`, `koran`, `velta`, `draxis`, `nexus`, `lyria` | boards 2 and 3 | small |
| Archive gallery: enemies | `koranLineup`, `koranLineup2`, `lineupBlueprint`, `legionWalkers` | boards 1 to 3 | small |
| Archive gallery: factions | `factions`, `leaders`, `factionLeaders`, `rixa`, `selaen` | boards 1 to 3 | small |
| Archive gallery: bosses | `scrapHauler`, `magmaTitan`, `magmaTitanSmall`, `dreadnought` | boards 2 and 3 | small |

Cut and in the manifest, not placed on a screen yet: the six item icons (`iconMissile`, `iconBomb`, `iconShield`, `iconRepair`, `iconWing`, `iconStar`), the radio-window keyframe, and `branding/logo-on-panel.webp`.

## Redrawn in 0.33

On 30 November 2026 Philip asked for "all the outstanding art". These were drawn in his ChatGPT concept chat with the pack's pictures as references, and replace the small panels. They are not from the pack; their sources are in `art/extra/` (JPEG captures of the screen).

| Picture | Key | Size in the game |
| --- | --- | --- |
| World panels and system map | `koran`, `velta`, `draxis`, `nexus`, `lyria`, `systemMap` | 1368 x 456 |
| Cutscene frames | `neroHangar`, `crewHangar`, `neroCockpit`, `neroSunset`, `formationSmall` | 1368 x 684 |
| Formation frame | `flightFormation` | 1368 x 586 |
| Nero's portrait | `neroPortrait` | 600 x 600 |
| Rixa, Selaen, Vorax, EMBER, ANVIL | `rixa`, `selaen`, `vorax`, `ember`, `anvil` | 600 x 400, cut from the top of a square |
| Radio faces | `OWN` in `src/ui/portraits.ts` | 40 x 40 |

Six story pictures (`art/extra/story-*.jpg`) were drawn then. Since 0.34 they are the story stills shown inside the missions, with three cut from the Rixa, Selaen and Vorax portraits: `scripts/build-stills.py` shrinks each to 144 by 64 pixels in 36 colours and writes them into `src/ui/stilldata.ts` as text. The full-size pictures are not shown anywhere yet.

## Pictures that need higher-resolution versions

(Since 0.33 the first two, the Nero portrait and the villains' portraits below are done: see above. The list is kept as the record of what the pack lacked.)

These work as previews today and would be worth replacing with full-size renders (1672 pixels wide or more):

- **The five world panels** (Koran, Velta, Draxis, Nexus, Lyria): used on mission select and the briefing. Each also has its name lettered into the picture, so a clean version without lettering would be better still.
- **The cutscene keyframes** (Nero in the hangar, the crew, the formation, the cockpit, the sunset, the system map): about 417 x 206. A cutscene wants full-screen frames.
- **Nero's character sheets and the Sunlance sheets**: small, with labels.
- **Enemy line-ups, the Scrap-Hauler, the Magma Titan, the capital ship, the faction sheets, Rixa and Selaen**: small. Rixa and Selaen are only 162 and 188 pixels wide.
- **A Nero portrait drawn as a portrait.** The one in the game is cut from the title painting (he is looking up and away).
- **Portraits for Rixa, Selaen and Vorax at radio size**, and any picture of Vorax on his own, the wingmen, or the Lyria signal: none in the pack. (EMBER has had a portrait since 0.32: it is not from the pack. It was drawn in Philip's ChatGPT concept chat on 30 November 2026, at his request, and is kept in `art/extra/ember-portrait.jpg`.)
- **Clean layers**: a main-menu painting with no buttons painted in, and the logo on a transparent background. The game uses a retouched copy of the menu painting; a clean original would be sharper inside the panel.
- **Item icons and medals on transparent backgrounds.** The medals were keyed out of the UI kit by colour.

## Still stand-ins

- **Voice.** The radio and cutscene player can play a sound with each line; there are no recordings.
- **Cutscenes.** One is in the game: the prologue, told with the supplied keyframes and the game's existing prologue text. No new story was written for it.
- **In-flight radio portraits**: since 0.33 all but the Lyria signal are shrunk from drawn portraits.
- **The mission intro fly-over** after Launch is the 3D one from 0.15.
- **Controls and Settings** are restyled lists; they have no artwork of their own.

## Fallback

Add `?pixelmenus` to the address to get the menus as they were before the art pack, drawn in the pixel HUD. If a picture fails to load, its card keeps its text and the panel stands on plain navy.
