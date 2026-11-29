import { C, KORAN_PALETTE } from '../palette';
import { BOSS_POS, CAMPAIGN, EnemyKind, LevelDef, LevelId } from './level';
import { KORAN_TERRAIN } from './terrain';
import { Scenery } from './scene';
import { DRAXIS, Draxis } from './draxis';
import { Koran } from './koran';
import { LYRIA, Lyria } from './lyria';
import { NEXUS, Nexus } from './nexus';
import { VELTA, Velta } from './velta';

const SS: EnemyKind = 'sandsting', RZ: EnemyKind = 'razorwing', DR: EnemyKind = 'drone', SK: EnemyKind = 'skiff', GS: EnemyKind = 'gunship';

// Koran: Canyon Run. The first level carries only the plain power-ups, well apart and clear of
// the ring chains; rapid fire, wing drones, the shield bubble and overdrive come on later worlds.
export const KORAN: LevelDef = {
  id: 'koran', name: 'KORAN', title: 'CANYON RUN', goal: 'BREAK THE SCRAP-HAULER',
  blurb: ['DUST JACKALS HOLD THE KORAN CANYONS.', 'FLY THE SUNLANCE THROUGH AND BREAK', 'THE SCRAP-HAULER COMMAND RIG.'],
  zones: ['CANYON RIM', 'NARROW CANYON', 'BROKEN MINING BRIDGE', 'RAIDER OUTPOST', 'DUST STORM', 'SCRAP-HAULER ARENA'],
  labels: ['CLEAR THE RIM PATROL', 'SURVIVE THE CANYON CHASE', 'BREAK THE BRIDGE DEFENCE', 'DESTROY THE GUNSHIP AND ESCORTS', 'CROSS THE DUST STORM', 'DESTROY THE SCRAP-HAULER'],
  waves: [
    [{ z: 110, k: [SS, SS, SS, SS] }, { z: 400, k: [SS, SS, SS] }, { z: 690, k: [SS, SS, SS, SS] }],
    [{ z: 1000, k: [RZ, RZ, RZ, RZ] }, { z: 1400, k: [SK, SK, RZ, RZ, RZ] }, { z: 1800, k: [RZ, RZ, RZ, RZ] }],
    [{ z: 2400, k: [DR, DR, DR, DR, DR], shield: 0 }, { z: 2850, k: [DR, DR, DR, DR] }],
    [{ z: 3400, k: [GS, SS, SS, SS, SS], shield: 0 }, { z: 3900, k: [SS, SS, SS, SS] }],
    [{ z: 4450, k: [DR, DR, DR, DR] }, { z: 4720, k: [SK, SK, DR, DR, DR] }, { z: 4990, k: [DR, DR, DR, DR] }],
  ],
  // the new stretches (suggestions): more of the chase, more drones at the bridge, more of the outpost's own
  farWaves: [[0, 780, [SK, SK, RZ, RZ]], [0, 1220, [RZ, RZ, RZ, RZ]], [1, 220, [DR, DR, DR, DR]], [1, 700, [SS, SS, DR, DR, DR]], [1, 1160, [DR, DR, DR, DR], 0],
    [2, 220, [SS, SS, SS, SS]], [2, 700, [RZ, RZ, SS, SS, SS]], [2, 1160, [SK, SK, SS, SS]]],
  farPickups: [['charge', 2, 1460, 30, 6], ['repair', 0, 1000, 30, 6], ['missile', 1, 520, -34, 8], ['repair', 2, 900, 32, 4]],
  railPickups: [['charge', 1150, -32, 4], ['cannon', 650, 30, 0], ['repair', 2400, -36, 8], ['missile', 3650, 38, 10], ['bomb', 4300, -32, 4], ['repairL', 5000, 34, 6], ['cannon', 5540, -30, 4]],
  arenaPickups: [['bomb', -110, 100, 6160], ['missile', 115, 100, 6770], ['repairL', -115, 105, 6780]],
  // the extra life is off the main line: under the broken bridge, tucked behind the left-hand pylon
  hiddenLife: { x: 98, y: 70, z: 2813 },
  rings: [
    { z: 1760, step: 70, at: [[-25, 8], [-48, -12], [-12, -26], [30, -8], [48, 18]] },
    { z: 3040, step: 65, at: [[35, -14], [50, 12], [10, 30], [-32, 14], [-48, -14]] },
  ],
  terrain: KORAN_TERRAIN,
  theme: {
    palette: KORAN_PALETTE,
    ramp: [C.rust, C.rust2, C.desert, C.desert2, C.sand, C.sandHi], style: 0,
    sky: [C.sky1, C.sky2, C.sky3], skyStyle: 0, sun: C.pale, halo: C.yellow, cloud: C.pale, far: [C.desert2, C.desert],
    light: [0.78, 0.6, -0.2], // a low sun over the pilot's left shoulder: long shadows across the canyon
    fog: C.sandHi, fogStorm: C.desert2, fogNear: 260, fogFar: 1650,
    dust: [C.sandHi, C.desert2, C.sand, C.desert2], weather: 'DUST STORM', lightning: true,
    grades: [
      { mul: [1.02, 1.0, 0.97], add: [0.005, 0, 0], sat: 1.03 },        // canyon rim: clear warm morning
      { mul: [1.03, 0.95, 0.9], add: [0, -0.008, -0.008], sat: 1.1 },   // narrow canyon: deep reds, more contrast
      { mul: [0.95, 0.99, 1.07], add: [0, 0.005, 0.02], sat: 0.9 },     // broken bridge: cold steel
      { mul: [1.05, 0.98, 0.88], add: [0.012, 0, -0.012], sat: 1.04 },  // raider outpost: orange dusk
      { mul: [1.0, 0.96, 0.86], add: [0.025, 0.015, 0], sat: 0.68 },    // dust storm: washed out
      { mul: [1.04, 0.94, 0.9], add: [0, -0.012, -0.01], sat: 1.08 },   // arena: furnace red
    ],
  },
  skins: {},
  bossName: 'SCRAP-HAULER', bossSub: 'DUST JACKAL COMMAND RIG', arena: 'SCRAP-HAULER ARENA',
  enemyTag: 'RIXA / DUST JACKALS', villain: 'rixa',
  radio: {
    start: ['SUNLANCE N-01 OVER', 'KORAN. DROPPING INTO', 'THE CANYON.'],
    storm: ['DUST STORM AHEAD.', 'EYES ON THE SCOPE.'],
    taunt: ['ONE SHIP? THE', 'RESISTANCE MUST BE', 'DESPERATE. BURN IT.'],
    heavy: ['JACKAL GUNSHIP.', 'THAT IS WHAT HOLDS', 'THE SETTLEMENT.'], heavyNote: 'HEAVY GUNSHIP AHEAD',
    win: ['COMMAND RIG IS DOWN.', 'KORAN CAN BREATHE.'],
  },
  won: 'THE SCRAP-HAULER IS BURNING.', lost: 'SUNLANCE N-01 LOST OVER KORAN.',
};

export const LEVELS: Partial<Record<LevelId, LevelDef>> = { koran: KORAN, velta: VELTA, draxis: DRAXIS, nexus: NEXUS, lyria: LYRIA };
// How each world's scenery is built (kept apart from the tables so they stay plain data).
export const SCENES: Partial<Record<LevelId, () => Scenery>> = { koran: () => new Koran(), velta: () => new Velta(), draxis: () => new Draxis(), nexus: () => new Nexus(), lyria: () => new Lyria() };

export const built = (id: LevelId): boolean => !!LEVELS[id] && !!SCENES[id];
export const nextLevel = (id: LevelId): LevelId | null => { const i = CAMPAIGN.indexOf(id); return i >= 0 && i < CAMPAIGN.length - 1 ? CAMPAIGN[i + 1] : null; };
export { BOSS_POS, CAMPAIGN };
