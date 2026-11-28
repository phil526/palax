import type { PickupKind } from '../entities/pickups';
import type { LevelId } from './level';
import type { ArenaShape } from './terrain';
import { ROOM } from './far';

// The five boss arenas (0.19). Until now every world ended in the same oval with the same four
// rock pillars. Each now has a lie of the land of its own, its own cover that can be shot away,
// three things standing by the boss that can be turned on it, and ground that changes three
// times as the fight moves on.
//
// All of it is a suggestion: the brief names the arenas and says nothing of how they are laid
// out. Places are measured from the middle of the arena, where the boss stands: dx across (the
// same way as world x) and dz along the route, so the ship comes in from dz -744 and the far
// end is at dz +700. Three things are kept clear in every arena: the ground the boss stands on
// (210 units round the middle), the line the ship comes in on, and the six places where gun
// turrets rise from the floor.

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const D2R = Math.PI / 180;
// 1 inside a band a..b, falling to 0 over `soft` either side
const band = (v: number, a: number, b: number, soft: number) => sstep(a - soft, a, v) * (1 - sstep(b, b + soft, v));
// a round hill: 1 at the middle, 0 at r
const dome = (dx: number, dz: number, x: number, z: number, r: number) => { const d = Math.hypot(dx - x, dz - z) / r; return d >= 1 ? 0 : (1 - d * d) ** 2; };
// degrees off the line to the arena's mouth (0 straight back the way the ship came, 90 abeam), and off the line to its far end
const fromFront = (dx: number, dz: number) => Math.atan2(Math.abs(dx), -dz) / D2R;
const fromBack = (dx: number, dz: number) => Math.atan2(Math.abs(dx), dz) / D2R;
// The floor of an arena raised by `lift` (so that pits, trenches and moats can be cut down into
// it): only the floor, not the walls, and sloping up from the mouth so the rails run onto it.
const deck = (dz: number, edge: number, lift: number) => lift * sstep(0, 36, edge) * sstep(-770, -655, dz);

// One change to the ground. `k` runs 0 to 1 as it happens.
export interface ArenaEdit {
  title: string; line: string;                    // what the pilot is told
  fn: (dx: number, dz: number, h: number, k: number) => number;
  dust: [number, number, number][];               // where it throws up dust: dx, dz, how wide
  sea?: number;                                   // the liquid rises by this much
  fell?: number[];                                // cover that comes down with it (index into `cover`)
}
export interface ArenaDef {
  name: string;
  lift: number;
  shape: ArenaShape;
  cover: [number, number, number, number][];      // dx, dz, radius, height
  coverName: string;
  devices: [number, number][];                    // dx, dz
  supplies?: [PickupKind, number, number, number][]; // 0.20: what is dropped at each part of the fight: [kind, dx, y, dz]
  deviceName: string; deviceNote: string;         // what it is called, and what the pilot is told when one goes off
  edits: ArenaEdit[];                             // as the fight moves on: a guard stage falls, the core opens, the boss rages
  sea?: number;                                   // lava or water lying this far above the lowest ground
  // ---- 0.20 ----
  hazard: ArenaHazard;                            // the one thing in this arena that goes off by itself, on a rhythm
  // No cover may stand in line with a span within 175 of its mouth (about a second and a half at cruise): the way through is clear.
  spans: [number, number, number, number, number][]; // something to fly under or over: dx, dz, half the opening, how deep it is along the route, the room under it
  spanName: string;
  gates: [number, number, number][];              // rings to fly through, besides the one under each span: dx, height above the ground, dz
  wrecks: [number, number, number][];             // what is left of the lost squadron: dx, dz, turn
  smash: string;                                  // what the pilot is told when the boss breaks a piece of cover
}
// A hazard goes off at fixed places, two at a time, in the same order every time. A place is [dx, dz];
// for a fence it is a line along the ground, [dx0, dz0, dx1, dz1].
export interface ArenaHazard { name: string; line: string; fence?: boolean; sites: number[][] }

// ---- Koran: the scrap pit ------------------------------------------------------------------------
// A horseshoe: a rock spur stands behind the rig, so the far end cannot be flown straight across
// at low level, and two dunes curve round its flanks.
const K_SPUR = (dx: number, dz: number) => Math.max(Math.abs(dx) - 78, Math.abs(dz - 445) - 105);
const koran: ArenaDef = {
  name: 'THE SCRAP PIT', lift: 18,
  shape: (dx, dz, h, _f, edge) => {
    const m = sstep(0, 36, edge);
    h += deck(dz, edge, 18);
    const d = K_SPUR(dx, dz);
    if (d < 40) { const t = (1 - Math.max(0, d) / 40) * 3, fi = Math.floor(t); h += m * 56 * Math.min(1, (fi + sstep(0.2, 0.7, t - fi)) / 3 * 1.3); }
    const r = Math.hypot(dx, dz);
    h += m * 30 * band(r, 306, 338, 16) * band(fromFront(dx, dz), 50, 76, 8);
    return h;
  },
  cover: [[-300, -420, 34, 130], [205, -440, 32, 118], [-400, -150, 30, 112], [400, -130, 32, 124], [-335, 320, 34, 126], [335, 300, 30, 110]],
  coverName: 'ROCK PILLAR',
  devices: [[-190, -120], [190, -70], [-175, 150]],
  deviceName: 'FUEL TANK', deviceNote: 'FUEL TANK HIT',
  hazard: { name: 'DUST DEVILS', line: 'KEEP OUT OF THE MARKED GROUND', sites: [[-130, -470], [130, -380], [-250, -70], [255, 110], [120, 255], [-240, -290]] },
  spans: [[-290, 118, 60, 44, 50], [300, -300, 60, 44, 50]], spanName: 'ROCK ARCH',
  gates: [[-340, 60, -540], [345, 60, 520]],
  wrecks: [[-385, -500, 0.7], [380, 455, 2.2]],
  smash: 'THE RIG IS BREAKING YOUR COVER',
  edits: [
    { title: 'ROCK FALL', line: 'THE RIM IS COMING DOWN', dust: [[-215, -565, 60], [225, -600, 55]],
      fn: (dx, dz, h, k) => h + k * (46 * dome(dx, dz, -215, -565, 56) + 42 * dome(dx, dz, 225, -600, 50)) },
    { title: 'THE FLOOR IS SPLITTING', line: 'KEEP ABOVE THE CRACK', dust: [[-300, -232, 70], [0, -232, 70], [300, -232, 70]],
      fn: (dx, dz, h, k) => h - k * 24 * (1 - sstep(8, 15, Math.abs(dz - (-232 + 16 * Math.sin(dx / 55))))) * (1 - sstep(440, 470, Math.abs(dx))) },
    { title: 'THE SPUR IS FALLING', line: 'THE FAR END IS OPEN', dust: [[0, 380, 90], [0, 500, 90]],
      fn: (dx, dz, h, k) => (K_SPUR(dx, dz) < 44 ? h - k * Math.max(0, h - 48) * 0.86 : h) },
  ],
};

// ---- Velta: the root ring -----------------------------------------------------------------------
// A hollow: the ground steps up twice on the way out from the Seed Core, and five great roots
// run out from it like spokes and divide the outer ring into bays.
const V_SPOKES = [0, 60, -60, 120, -120];
const vSpoke = (dx: number, dz: number): number => {
  let s = 0;
  for (const a of V_SPOKES) {
    const u = dx * Math.sin(a * D2R) + dz * Math.cos(a * D2R), v = Math.abs(dx * Math.cos(a * D2R) - dz * Math.sin(a * D2R));
    s = Math.max(s, band(u, 335, 420, 22) * (1 - sstep(9, 19, v)));
  }
  return s;
};
const vArc = (dx: number, dz: number, back: boolean) => band(Math.hypot(dx, dz), 301, 320, 7) * band(back ? fromBack(dx, dz) : fromFront(dx, dz), 48, 71, 4);
const velta: ArenaDef = {
  name: 'THE ROOT RING', lift: 0,
  shape: (dx, dz, h, _f, edge) => {
    const m = sstep(0, 36, edge), r = Math.hypot(dx, dz / 1.3);
    return h + m * (12 * sstep(222, 250, r) + 12 * sstep(318, 346, r) + 30 * vSpoke(dx, dz));
  },
  cover: [[-195, -440, 30, 140], [300, -430, 30, 132], [-392, 150, 32, 150], [392, 150, 30, 138]],
  coverName: 'THORN TRUNK',
  devices: [[-165, -120], [165, -120], [120, 175]],
  deviceName: 'SEED POD', deviceNote: 'SEED POD BURST',
  hazard: { name: 'SPORE CLOUDS', line: 'KEEP OUT OF THE MARKED GROUND', sites: [[-110, -480], [120, -360], [-260, 20], [250, -40], [-150, 330], [110, 400]] },
  spans: [[-290, -300, 60, 44, 50], [290, 300, 60, 44, 50]], spanName: 'ROOT ARCH',
  gates: [[0, 70, 540], [-350, 60, 330]],
  wrecks: [[380, -520, 1.1], [-380, 520, 2.9]],
  smash: 'THE SPINE IS TEARING AT YOUR COVER',
  edits: [
    { title: 'THE ROOTS ARE RISING', line: 'ROOT WALLS AHEAD OF THE SPINE', dust: [[-262, -155, 60], [262, -155, 60]],
      fn: (dx, dz, h, k) => h + k * 66 * vArc(dx, dz, false) },
    { title: 'THE GROVE IS OPENING', line: 'THE GREAT ROOTS ARE DRAWING BACK', dust: [[0, 380, 50], [330, 190, 50], [-330, 190, 50], [330, -190, 50], [-330, -190, 50]],
      fn: (dx, dz, h, k) => h - k * 30 * vSpoke(dx, dz) },
    { title: 'THE ROOTS ARE THRASHING', line: 'THE WALLS HAVE MOVED', dust: [[-262, 155, 60], [262, 155, 60], [-262, -155, 50], [262, -155, 50]],
      fn: (dx, dz, h, k) => h + k * 66 * (vArc(dx, dz, true) - vArc(dx, dz, false)) },
  ],
};

// ---- Draxis: the foundry platform -----------------------------------------------------------------
// The Titan stands on a round platform with a moat of lava round it. Four causeways cross the
// moat on the diagonals, and slag heaps stand at the corners of the outer deck.
const dMoat = (r: number, out: number) => sstep(220, 232, r) * (1 - sstep(out - 12, out, r));
const dWay = (dx: number, dz: number) => 1 - sstep(17, 27, Math.abs(Math.abs(dx) - Math.abs(dz)) * 0.7071);
const draxis: ArenaDef = {
  name: 'THE FOUNDRY PLATFORM', lift: 30, sea: 9,
  shape: (dx, dz, h, _f, edge) => {
    const m = sstep(0, 36, edge), r = Math.hypot(dx, dz), cut = dMoat(r, 292) * (1 - dWay(dx, dz));
    h += deck(dz, edge, 30) * (1 - cut) - 6 * cut * m;
    for (const [x, z] of [[-430, -380], [430, -380], [-440, 330], [440, 330]]) h += m * 40 * dome(dx, dz, x, z, 62);
    return h;
  },
  cover: [[-290, -440, 30, 120], [290, -440, 30, 128], [-395, 140, 32, 134], [395, 120, 30, 116], [0, 430, 32, 124]],
  coverName: 'SLAG STACK',
  devices: [[-150, -128], [150, -128], [-130, 150]],
  deviceName: 'COOLANT TANK', deviceNote: 'COOLANT TANK BURST',
  hazard: { name: 'LAVA GEYSERS', line: 'THE MOAT IS ERUPTING', sites: [[-110, -232], [110, -232], [-252, 60], [252, -60], [-100, 236], [100, 236]] },
  spans: [[-340, -200, 60, 44, 50], [320, 330, 60, 44, 50]], spanName: 'GANTRY',
  gates: [[-256, 48, 60], [256, 48, -60]],
  wrecks: [[-390, -560, 0.5], [385, 520, 2.4]],
  smash: 'THE TITAN IS BREAKING YOUR COVER',
  edits: [
    { title: 'THE CAUSEWAYS ARE FALLING', line: 'THE FRONT OF THE MOAT IS OPEN', dust: [[-180, -180, 50], [180, -180, 50]],
      fn: (dx, dz, h, k) => (dz < 0 ? h - k * 36 * dMoat(Math.hypot(dx, dz), 292) * dWay(dx, dz) : h) },
    { title: 'THE PLATFORM IS BREAKING UP', line: 'THE MOAT IS WIDER', dust: [[-215, -215, 60], [215, -215, 60], [-215, 215, 60], [215, 215, 60]],
      fn: (dx, dz, h, k) => h - k * 36 * band(Math.hypot(dx, dz), 284, 316, 8) * sstep(70, 110, Math.abs(dz)) },
    { title: 'THE LAVA IS RISING', line: 'STAY HIGH', dust: [[-180, 180, 50], [180, 180, 50]], sea: 12,
      fn: (dx, dz, h, k) => (dz > 0 ? h - k * 36 * dMoat(Math.hypot(dx, dz), 292) * dWay(dx, dz) : h) },
  ],
};

// ---- Nexus: the gun deck -------------------------------------------------------------------------
// A plaza of hull plate with a trench down either side, deep enough to fly along, and four
// towers at its corners.
const nPit = (dx: number, dz: number, z0: number, z1: number) => band(Math.abs(dx), 116, 206, 7) * band(dz, z0, z1, 7);
const nexus: ArenaDef = {
  name: 'THE GUN DECK', lift: 30,
  shape: (dx, dz, h, _f, edge) => {
    const cut = band(Math.abs(dx), 234, 274, 5) * band(dz, -610, 600, 20);
    return h + deck(dz, edge, 30) * (1 - cut);
  },
  cover: [[-352, -360, 34, 150], [352, -360, 34, 138], [-352, 300, 34, 144], [352, 300, 34, 156]],
  coverName: 'DECK TOWER',
  devices: [[-120, -112], [165, -112], [40, 134]],
  deviceName: 'POWER PYLON', deviceNote: 'POWER PYLON OVERLOADED',
  hazard: { name: 'LASER GRID', line: 'STAY ABOVE IT', fence: true, sites: [[-226, -250, 226, -250], [-205, -560, -205, -140], [-226, -450, 226, -450], [205, -560, 205, -140], [-226, 330, 226, 330], [-205, 160, -205, 560]] },
  // both lie across a trench: a long roof that makes a tunnel of it, and a bridge
  spans: [[-254, 190, 28, 150, 14], [254, -150, 28, 44, 14]], spanName: 'TRENCH ROOF',
  gates: [[-330, 80, -120], [330, 80, 120]],
  wrecks: [[-395, -520, 0.9], [390, 480, 2.0]],
  smash: 'THE DREADNOUGHT IS BREAKING YOUR COVER',
  edits: [
    { title: 'DECK PLATES BLOWN', line: 'THE FORWARD DECK IS OPEN', dust: [[-160, -560, 60], [160, -560, 60]],
      fn: (dx, dz, h, k) => h - k * 30 * nPit(dx, dz, -602, -522) },
    { title: 'A TOWER IS COMING DOWN', line: 'KEEP CLEAR OF IT', dust: [[352, -360, 70], [300, -300, 60]], fell: [1],
      fn: (dx, dz, h, k) => h + k * 20 * dome(dx, dz, 318, -306, 52) },
    { title: 'THE DECK IS BREAKING UP', line: 'THE AFT DECK IS OPEN', dust: [[-160, 520, 60], [160, 520, 60]],
      fn: (dx, dz, h, k) => h - k * 30 * nPit(dx, dz, 474, 556) },
  ],
};

// ---- Lyria: the crater -----------------------------------------------------------------------------
// The signal lies at the bottom of a crater that steps up twice to its rim, with a frozen lake in
// front of it and a ring of ice spires on the steps.
const lLake = (dx: number, dz: number) => 1 - sstep(88, 102, Math.hypot(dx, dz + 430));
const lShelf = (dx: number, dz: number, side: number) => band(dx * side, 352, 414, 9) * (1 - sstep(270, 300, Math.abs(dz)));
const lyria: ArenaDef = {
  name: 'THE CRATER', lift: 18, sea: 8,
  shape: (dx, dz, h, f, edge) => {
    const m = sstep(0, 36, edge), r = Math.hypot(dx, dz / 1.25), lake = lLake(dx, dz);
    h += deck(dz, edge, 18) + m * (12 * sstep(262, 288, r) + 14 * sstep(352, 378, r));
    return h + (f + 14 - h) * lake; // the lake lies flat
  },
  cover: [[-255, -250, 26, 150], [255, -250, 26, 140], [-385, 95, 28, 160], [385, 95, 26, 148], [0, 400, 28, 144]],
  coverName: 'ICE SPIRE',
  devices: [[-150, -120], [150, -120], [-120, 160]],
  deviceName: 'RESONANCE CRYSTAL', deviceNote: 'CRYSTAL SHATTERED',
  hazard: { name: 'ICE FALL', line: 'KEEP OUT OF THE MARKED GROUND', sites: [[-120, -300], [130, -260], [-290, -80], [280, 60], [-140, 330], [90, 330]] },
  spans: [[-200, -470, 60, 44, 50], [220, 430, 60, 44, 50]], spanName: 'ICE ARCH',
  gates: [[0, 44, -430], [-300, 60, 420]],
  wrecks: [[390, -480, 0.4], [-380, 500, 2.6]],
  smash: 'THE CORE IS SHATTERING YOUR COVER',
  edits: [
    { title: 'THE LAKE IS BREAKING UP', line: 'OPEN WATER AHEAD OF THE CORE', dust: [[0, -430, 90]],
      fn: (dx, dz, h, k) => h - k * 20 * lLake(dx, dz) * (Math.sin(dx * 0.11) * Math.cos(dz * 0.09) > 0.45 ? 0.25 : 1) },
    { title: 'A CREVASSE IS OPENING', line: 'THE LEFT OF THE CRATER IS GOING', dust: [[384, -150, 70], [384, 150, 70]], fell: [3],
      fn: (dx, dz, h, k) => h - k * 46 * lShelf(dx, dz, 1) },
    { title: 'THE ICE IS GIVING WAY', line: 'THE RIGHT OF THE CRATER IS GOING', dust: [[-384, -150, 70], [-384, 150, 70]], fell: [2],
      fn: (dx, dz, h, k) => h - k * 46 * lShelf(dx, dz, -1) },
  ],
};

// 0.26: every arena is ROOM times longer and wider than its plan above was drawn. Each place in a
// plan moves out from the middle by that much and the lie of the land is stretched with it. Heights,
// the size of each piece of cover and how deep a span is along the route are as drawn; the opening
// under a span is wider by the same amount.
function grow(d: ArenaDef, k: number): ArenaDef {
  const at = <T extends number[]>(a: T, ...idx: number[]): T => { const o = a.slice() as T; for (const i of idx) o[i] *= k; return o; };
  return {
    ...d,
    shape: (dx, dz, h, f, edge) => d.shape(dx / k, dz / k, h, f, edge / k),
    cover: d.cover.map((c) => at(c, 0, 1)),
    devices: d.devices.map((c) => at(c, 0, 1)),
    supplies: d.supplies?.map(([kind, dx, y, dz]) => [kind, dx * k, y, dz * k] as [PickupKind, number, number, number]),
    edits: d.edits.map((e) => ({ ...e, fn: (dx: number, dz: number, h: number, t: number) => e.fn(dx / k, dz / k, h, t), dust: e.dust.map((q) => at(q, 0, 1, 2)) })),
    hazard: { ...d.hazard, sites: d.hazard.sites.map((q) => q.map((v) => v * k)) },
    spans: d.spans.map((q) => at(q, 0, 1, 2)),
    gates: d.gates.map((q) => at(q, 0, 2)),
    wrecks: d.wrecks.map((q) => at(q, 0, 1)),
  };
}
export const ARENAS: Record<LevelId, ArenaDef> = { koran: grow(koran, ROOM), velta: grow(velta, ROOM), draxis: grow(draxis, ROOM), nexus: grow(nexus, ROOM), lyria: grow(lyria, ROOM) };
// Where a gun turret can rise from the arena floor, as fractions of the arena's half width and half length (world.spawnArenaTurrets).
export const TURRET_SPOTS: [number, number][] = [[-0.4, -0.42], [0.4, -0.42], [-0.4, 0.42], [0.4, 0.42], [-0.7, 0], [0.7, 0]];
