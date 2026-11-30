// The game's artwork, in one place. Every screen asks for a picture by its key here, never by
// path, so a picture can be replaced without touching the screens.
//
// The files are built from the approved art pack by scripts/build-assets.py (art/originals/ holds
// the pack as it was supplied). Three were supplied at full size: the title screen, the main menu
// and the UI kit. Everything else is a panel cut from one of three composite boards, so it is small
// (about 420 pixels wide): `small` marks those, and the screens show them at preview size rather
// than stretching them over the whole picture.

export interface Art { src: string; w: number; h: number; small?: boolean }

const BASE = 'assets/palax/';
const a = (path: string, w: number, h: number, small = true): Art => ({ src: BASE + path, w, h, small });

export const ART = {
  // full-size screens
  title: a('menus/title.webp', 1672, 941, false),
  hangar: a('menus/hangar.webp', 1672, 941, false), // the main menu painting with its painted buttons taken out
  uiKit: a('reference/ui-kit.webp', 1672, 941, false),
  // interface
  medalS: a('ui/medal-s.webp', 229, 132, false), medalA: a('ui/medal-a.webp', 229, 132, false), medalB: a('ui/medal-b.webp', 229, 132, false),
  medalC: a('ui/medal-c.webp', 229, 132, false), medalD: a('ui/medal-d.webp', 230, 132, false),
  iconMissile: a('ui/icon-missile.webp', 123, 120, false), iconBomb: a('ui/icon-bomb.webp', 114, 121, false), iconShield: a('ui/icon-shield.webp', 114, 122, false),
  iconRepair: a('ui/icon-repair.webp', 114, 121, false), iconWing: a('ui/icon-wing.webp', 114, 123, false), iconStar: a('ui/icon-star.webp', 115, 124, false),
  // people
  neroPortrait: a('characters/nero-portrait.webp', 600, 600, false), // 0.33: drawn as a portrait (it was cut from the title painting)
  neroSheet: a('characters/nero-sheet.webp', 427, 214), neroSheet2: a('characters/nero-sheet-2.webp', 454, 221),
  factions: a('characters/factions.webp', 404, 214), leaders: a('characters/leaders-named.webp', 314, 221),
  factionLeaders: a('characters/faction-leaders.webp', 417, 156), rixa: a('characters/rixa.webp', 600, 400), selaen: a('characters/selaen.webp', 600, 400),
  // 0.32 and 0.33: not from the pack; drawn in ChatGPT at Philip's request, 30 November 2026 (rixa and selaen above are those redraws too)
  ember: a('characters/ember.webp', 600, 400), anvil: a('characters/anvil.webp', 600, 400), vorax: a('characters/vorax.webp', 600, 400),
  // ships
  sunlanceSheet: a('ships/sunlance-sheet.webp', 451, 214), sunlanceSheet2: a('ships/sunlance-sheet-2.webp', 358, 221),
  // enemies and bosses
  koranLineup: a('enemies/koran-lineup.webp', 358, 214), koranLineup2: a('enemies/koran-lineup-2.webp', 399, 221),
  lineupBlueprint: a('enemies/lineup-blueprint.webp', 415, 156), legionWalkers: a('enemies/legion-walkers.webp', 222, 112),
  scrapHauler: a('bosses/scrap-hauler.webp', 416, 170), magmaTitan: a('bosses/magma-titan.webp', 417, 170),
  magmaTitanSmall: a('bosses/magma-titan-small.webp', 210, 112), dreadnought: a('bosses/dreadnought.webp', 180, 112),
  // worlds (0.33: redrawn at full size, without the names lettered in; the system map keeps its names)
  systemMap: a('planets/system-map.webp', 1368, 456, false), solaris: a('planets/solaris.webp', 252, 135),
  koran: a('planets/koran.webp', 1368, 456, false), velta: a('planets/velta.webp', 1368, 456, false), draxis: a('planets/draxis.webp', 1368, 456, false),
  nexus: a('planets/nexus.webp', 1368, 456, false), lyria: a('planets/lyria.webp', 1368, 456, false),
  // cutscene keyframes (0.33: six redrawn at full size; radioWindow is still the pack's small panel)
  neroHangar: a('cutscenes/nero-hangar.webp', 1368, 684, false), crewHangar: a('cutscenes/crew-hangar.webp', 1368, 684, false),
  flightFormation: a('cutscenes/flight-formation.webp', 1368, 586, false), radioWindow: a('cutscenes/radio-window.webp', 416, 206),
  neroCockpit: a('cutscenes/nero-cockpit.webp', 1368, 684, false), formationSmall: a('cutscenes/formation-small.webp', 1368, 684, false), neroSunset: a('cutscenes/nero-sunset.webp', 1368, 684, false),
} as const;
export type ArtKey = keyof typeof ART;

export const MEDAL_ART: Record<string, ArtKey> = { S: 'medalS', A: 'medalA', B: 'medalB', C: 'medalC', D: 'medalD' };
export const WORLD_ART: Record<string, ArtKey> = { koran: 'koran', velta: 'velta', draxis: 'draxis', nexus: 'nexus', lyria: 'lyria' };

// The archive's gallery: the supplied artwork by subject.
export interface GalleryItem { art: ArtKey; name: string; note: string }
export const GALLERY: { name: string; items: GalleryItem[] }[] = [
  { name: 'NERO', items: [
    { art: 'title', name: 'TITLE PAINTING', note: 'NERO AND THE SUNLANCE N-01 OVER KORAN.' },
    { art: 'neroPortrait', name: 'NERO', note: 'RESISTANCE PILOT. SUNLANCE N-01.' },
    { art: 'neroSheet', name: 'CHARACTER SHEET', note: 'FRONT, SIDE, BACK, FACES AND HELMET.' },
    { art: 'neroSheet2', name: 'CHARACTER SHEET 2', note: 'EXPRESSIONS, TURNAROUND AND HELMETS.' },
    { art: 'neroHangar', name: 'IN THE HANGAR', note: 'CUTSCENE KEYFRAME.' },
    { art: 'neroCockpit', name: 'IN THE COCKPIT', note: 'CUTSCENE KEYFRAME.' },
    { art: 'neroSunset', name: 'LOOKING OUT', note: 'CUTSCENE KEYFRAME.' },
    { art: 'crewHangar', name: 'THE CREW', note: 'CUTSCENE KEYFRAME.' },
  ] },
  { name: 'SUNLANCE N-01', items: [
    { art: 'hangar', name: 'ON THE LAUNCH CRADLE', note: 'THE MAIN MENU PAINTING.' },
    { art: 'sunlanceSheet', name: 'SHIP SHEET', note: 'VIEWS, COCKPIT AND ENGINES.' },
    { art: 'sunlanceSheet2', name: 'SHIP SHEET 2', note: 'THREE-QUARTER, TOP AND REAR.' },
    { art: 'flightFormation', name: 'IN FORMATION', note: 'CUTSCENE KEYFRAME.' },
    { art: 'formationSmall', name: 'THE SQUADRON', note: 'CUTSCENE KEYFRAME.' },
  ] },
  { name: 'WORLDS', items: [
    { art: 'systemMap', name: 'THE PALAX SYSTEM', note: 'FIVE WORLDS ROUND SOLARIS.' },
    { art: 'solaris', name: 'SOLARIS', note: 'THE SYSTEM\'S STAR.' },
    { art: 'koran', name: 'KORAN', note: 'FRONTIER WORLD.' },
    { art: 'velta', name: 'VELTA', note: 'BIO-SPHERE.' },
    { art: 'draxis', name: 'DRAXIS', note: 'INDUSTRIAL CORE.' },
    { art: 'nexus', name: 'NEXUS', note: 'CAPITAL RING.' },
    { art: 'lyria', name: 'LYRIA', note: 'FROZEN WORLD.' },
  ] },
  { name: 'ENEMIES', items: [
    { art: 'koranLineup', name: 'KORAN LINE-UP', note: 'THE DUST JACKALS\' SHIPS.' },
    { art: 'koranLineup2', name: 'KORAN LINE-UP 2', note: 'THE SAME SIX, SECOND SHEET.' },
    { art: 'lineupBlueprint', name: 'BLUEPRINTS', note: 'THE SIX AS TECHNICAL DRAWINGS.' },
    { art: 'legionWalkers', name: 'LEGION WALKERS', note: 'OBSIDIAN LEGION WAR MACHINES.' },
  ] },
  { name: 'FACTIONS', items: [
    { art: 'factions', name: 'THE FACTIONS OF PALAX', note: 'RESISTANCE, JACKALS, LEGION, ASCENDANCY.' },
    { art: 'leaders', name: 'THE LEADERS', note: 'RIXA, VORAX AND SELAEN.' },
    { art: 'factionLeaders', name: 'THREE BANNERS', note: 'JACKALS, LEGION AND ASCENDANCY.' },
    { art: 'rixa', name: 'RIXA', note: '"THE JACKAL". DUST JACKALS.' },
    { art: 'selaen', name: 'SELAEN', note: 'HIGH MATRON. VERDANT ASCENDANCY.' },
    { art: 'vorax', name: 'VORAX', note: 'HIGH PRAETOR. OBSIDIAN LEGION.' },
    { art: 'ember', name: 'EMBER', note: 'RESISTANCE PILOT. A GOLD SUNLANCE.' },
    { art: 'anvil', name: 'ANVIL', note: 'RESISTANCE PILOT. A GRAPHITE SUNLANCE.' },
  ] },
  { name: 'BOSSES', items: [
    { art: 'scrapHauler', name: 'SCRAP-HAULER', note: 'COMMAND RIG. KORAN.' },
    { art: 'magmaTitan', name: 'MAGMA TITAN', note: 'DRAXIS.' },
    { art: 'magmaTitanSmall', name: 'MAGMA TITAN 2', note: 'SECOND STUDY.' },
    { art: 'dreadnought', name: 'CAPITAL SHIP', note: 'OVER NEXUS.' },
  ] },
];

// Pictures are fetched when a screen first needs them (the gallery asks one at a time).
const cache = new Map<string, HTMLImageElement>();
export function preload(...keys: ArtKey[]): void {
  for (const k of keys) { const u = ART[k].src; if (!cache.has(u)) { const im = new Image(); im.decoding = 'async'; im.src = u; cache.set(u, im); } }
}
