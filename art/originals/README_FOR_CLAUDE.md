# PALAX: First Flight — Exported Art Assets

## Usage

- `01_Full_Screens/`: original full-resolution 16:9 title screen and main menu. Use as reference or full-screen backdrop with careful handling of baked-in lettering.
- `02_UI_Kit/`: full UI kit plus individually cropped elements and icons. These have navy backgrounds and are **not transparency-ready**. Prefer rebuilding dynamic controls in HTML/CSS/canvas using these for reference.
- `03_Menus/`: cropped panels from composite concept boards, including mission select, briefing, pause, success/failure. These are **reference crops, not full-resolution screen renders**.
- `04_Worlds/`: cropped system map and world splash art references.
- `05_Characters_and_Factions/`: Nero and faction art reference crops.
- `06_Ships_Enemies_Bosses/`: Sunlance, enemy lineup and boss reference crops.
- `07_Cutscene_Keyframes/`: storyboard/keyframe crops.
- `08_Legacy_Cinematic_Artwork/`: earlier cinematic art ZIP that can guide models, shapes, environments and factions; style superseded for menus.
- `00_Source_Boards/`: uncut original composite boards for checking crop context.

## Art direction to preserve
90s hand-painted cel-animated mecha OVA for menus and cutscenes: hard two-tone shadows, thin ink contours, slightly airbrushed highlights, gouache backgrounds, mild grain/bloom, muted broadcast palette. Nero has short locs/beard and grey/white armour with orange trim. Sunlance N-01 is angular white/grey with orange markings, amber canopy, twin cyan-blue engines.

**Do not use the original composites directly as functional UIs**: HTML controls must be selectable, keyboard/controller accessible, and use actual text. Some raster fonts/text in concept images may contain typographical artefacts.

## Important production limitation
The reference panels were drawn together in composite images, not originally rendered individually. Crops are faithfully separated but are low-resolution; they cannot be represented as crisp production-ready backgrounds without new dedicated artwork. Full-size standalone screens are provided only for the title, main menu, and UI kit.
