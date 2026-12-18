import { ADDED, ARENA_ADD, ARENA_K, far } from './level/far';

// PALAX: First Flight — tuning and balance. All values are provisional
// starting points taken from the build brief and adjusted in playtests.

export const RES_PRESETS: [number, number, string][] = [
  [456, 248, '912X496'],
  [608, 330, '1216X660'],
  [304, 166, '608X332'],
  [760, 412, '1520X824'],
];
export const RES_DEFAULT = 1; // 608 x 330: a third more lines than the first builds drew, for a sharper picture

export const TUNE = {
  speed0: 110,
  cruise: 125,
  maxSpeed: 190,
  boostSpeed: 280,
  stall: 45,
  minSpeed: 22,
  accel: 28,
  boostAccel: 95,
  brake: 55,
  cruiseAccel: 14,
  roll: 540, // deg/s
  pitch: 115,
  yaw: 85,
  rollIn: 0.07, // seconds of smoothing
  pitchIn: 0.09,
  diveGain: 62,
  climbPenalty: 46,
  turnDrag: 0.17, // fraction of speed lost per second at full deflection
  boostMax: 100,
  boostUse: 30,
  boostRegen: 15,
  camDist: 21,
  camDistBoost: 27,
  camHeight: 7.5,
  camTilt: 8, // degrees the camera looks down, so the top of the ship shows
  fov: 64, // vertical; about 98 degrees across at this aspect
  fovBoost: 73,
  camLag: 0.05,
  barrelTime: 0.42,
  barrelCooldown: 0.45,
  // on-rails flight through the canyon (free flight starts at the boss arena)
  railCruise: 84,
  railBrake: 44,
  railBoost: 150,
  railMoveX: 110, // sideways speed inside the flight window
  railMoveY: 68,
  railStrafe: 42, // extra sideways speed from the roll keys
  railAimYaw: 20, // degrees the nose swings toward the stick
  railAimPitch: 14,
  // 0.31: the camera stays on the ship wherever it is in the lane (it followed nine tenths of the way, which left the ship
  // far off to one side near the edge of the wide lanes). While the ship is moving it sits a touch ahead of centre, by this
  // much of its sideways speed and never more than these units; it is back in the middle as soon as the stick is let go.
  railCamLead: 0.02, railCamLeadX: 2, railCamLeadY: 1.2,
  freeBrakeMin: 58, // the brake never slows free flight into a stall
};

export const WEAPON = {
  boltDamage: 8,
  boltRate: 8, // bolts per second, both guns together
  boltSpeed: 450,
  boltLife: 1.7,
  missileDamage: 40,
  missileCooldown: 2,
  missileSpeed: 220, // minimum; launch adds ship speed
  missileTurn: 170, // deg/s
  lockCone: 14, // degrees, half angle
  lockTime: 0.8,
  lockRange: 650,
  lockLose: 0.5,
  missileMax: 3, // homing missiles per salvo at full power
  bombStart: 1,
  bombMax: 3,
  bombDamage: 130,
  bombRadius: 165,
  bombFuse: 1.05, // seconds; a second press sets it off early
  pickupRadius: 15,
};

// Charged blast, cannon upgrades and power-ups
export const POWER = {
  chargeTime: 1.0, // seconds of held fire to charge the blast
  chargeCooldown: 0.9, // after a blast, before the next charge can start
  blastDamage: 45,
  blastSplash: 24,
  blastRadius: 50,
  blastSpeed: 340,
  blastTurn: 170, // deg/s
  blastCone: 13, // degrees, half angle the charged shot locks inside
  blastRange: 650,
  cannonMax: 3, // 1 twin, 2 wide spread, 3 heavy bolts
  spreadAngle: 4.5, // degrees each outer bolt of the wide spread is angled
  spreadDamage: 4,
  heavyDamage: 12,
  heavyRate: 6, // volleys per second, both guns together
  bigHit: 10, // a hit this hard knocks the cannons down one level
  chargeLostAt: 30, // 0.30: the charge shot is a pick-up, and a hit that leaves less armour than this takes it away (where the armour bar turns red)
  repairS: 25,
  repairL: 60,
  shieldHits: 3,
  overdriveTime: 6,
  rapidTime: 8,
  wingTime: 30,
  wingDamage: 5,
  ringScore: 50,
  chainScore: 500,
  chainArmour: 20, // each completed ring chain raises maximum armour by this much
  maxHp: 140,
  lifeMax: 2,
  reviveTime: 2.5, // seconds of safety after an extra life is used
  surplusScore: 200,
};

export const PLAYER = {
  hp: 100,
  radius: 3.2,
  clearRepair: 20,
};

export interface EnemyStats { hp: number; speed: number; damage: number; fire: number; radius: number; name: string; score: number }

export const ENEMY: Record<string, EnemyStats> = {
  razorwing: { hp: 35, speed: 175, damage: 5, fire: 0.45, radius: 7.5, name: 'RAZORWING', score: 100 },
  sandsting: { hp: 40, speed: 145, damage: 6, fire: 0.7, radius: 7.5, name: 'SANDSTING', score: 90 },
  gunship: { hp: 220, speed: 65, damage: 12, fire: 0.6, radius: 15, name: 'JACKAL GUNSHIP', score: 400 },
  drone: { hp: 20, speed: 115, damage: 4, fire: 0.9, radius: 6.5, name: 'HUNTER DRONE', score: 60 },
  shielder: { hp: 24, speed: 120, damage: 0, fire: 9, radius: 7, name: 'SHIELD DRONE', score: 120 },
  skiff: { hp: 34, speed: 120, damage: 5, fire: 1.1, radius: 9.5, name: 'SAND SKIFF', score: 110 },
  turret: { hp: 70, speed: 0, damage: 10, fire: 1.2, radius: 7.5, name: 'ENERGY TURRET', score: 150 },
  // the brief's figures are 28 and 30 damage; both are a little lower here because armour is 100
  scythe: { hp: 85, speed: 95, damage: 24, fire: 4, radius: 10, name: 'SCYTHE', score: 300 },
  phase: { hp: 160, speed: 185, damage: 22, fire: 3, radius: 11, name: 'PHASE HUNTER', score: 600 },
};

// The rails end and free flight begins here; the arena edge triggers the automatic turn back.
// 0.20: what a boss fight pays at the end: for each part shot away, for each phase flown without
// a scratch, and for each second under par. All suggestions.
export const FIGHT = { part: 100, clean: 400, par: 170, second: 6 };
// 0.22: combat during the level. All suggestions.
// Kill chain: every `per` kills made inside `window` seconds of each other raise the multiplier a step,
// up to `max`. The clock only runs while there is something to shoot. A hit on the ship ends the chain.
export const CHAIN = { per: 3, max: 5, window: 5, bossWindow: 10, full: 3 };
// Flight leaders: a wave with at least `min` fighters has one. Shot down before any of its wing, the
// rest break formation and hold their fire for `shake` seconds.
export const LEADER = { min: 3, shake: 4.5, score: 150 };
// Multi-lock: hold LOCK and sweep the nose: a target in the `cone` for `dwell` seconds is marked, up
// to `max`. Release (or press MISSILE) for one missile each. Each mark after the first adds `cool`
// of the usual wait before the next volley.
export const MULTI = { max: 4, dwell: 0.22, cone: 9, cool: 0.35 };
// Scenery to use: one every `every` units of a run, at most `perZone` in an area. Shot, it takes out what is within `radius`.
export const PROP = { hp: 12, radius: 95, dmg: 240, big: 70, score: 100, perZone: 4, every: 700, see: 760 };
// 0.25: the ten weapon ideas (W1 to W10). All suggestions.
export const FEEL = { mark: 0.14, killMark: 0.3, stop: 0.045, stopBig: 0.085, stopGap: 0.3, flinch: 0.16, push: 1.6 }; // W1: seconds a hit marker and a kill marker show; seconds the picture holds on a kill (a big one), and the least time between two holds; an enemy's flinch
export const BLAST2 = { time: 1.2, damage: 85, splash: 42, radius: 82, size: 1.6 }; // W3: the second stage: seconds of hold after the first, and what the bigger blast does
export const TORPEDO = { hold: 2, damage: 95, perLevel: 35, splash: 0.5, radius: 46, speed: 100, turn: 80, cool: 1.5, life: 8 }; // W4: seconds of unbroken lock; damage (and more for each missile level); speed over the ship's own
export const BOMBAIM = { max: 2.4, after: 0.3, patch: 70, burn: 4.5, dps: 34, tick: 0.25, low: 70 }; // W5: seconds the bomb can be held in flight, seconds from letting go to the burst; the burning patch
// W6: the three cannons. `rate` shots a second, `dmg` a bolt, `n` bolts a shot, `cone` degrees, `speed` and `life` of a bolt, `pierce` targets it goes on through. One row for each cannon level.
export const GUNS = {
  names: ['BLASTER', 'SCATTER', 'LANCE'], cost: [0, 300, 500],
  scatter: [{ rate: 3.2, dmg: 4, n: 5, cone: 6.5, life: 0.8 }, { rate: 3.2, dmg: 4, n: 7, cone: 7.5, life: 0.85 }, { rate: 3.4, dmg: 4.5, n: 9, cone: 8.5, life: 0.9 }],
  lance: [{ rate: 2.2, dmg: 26, pierce: 1, speed: 760 }, { rate: 2.2, dmg: 34, pierce: 2, speed: 760 }, { rate: 2.4, dmg: 42, pierce: 3, speed: 760 }],
};
// W7: the second weapon. `cool` seconds between shots.
export const ALT = {
  names: ['RAIL SHOT', 'CHAIN LIGHTNING', 'FLAK BURST'], short: ['RAIL', 'CHAIN', 'FLAK'],
  rail: { cool: 3.5, dmg: 55, range: 900, wide: 3 },
  chain: { cool: 5, dmg: [42, 32, 24, 18, 12], cone: 13, range: 560, jump: 180 },
  flak: { cool: 4, dmg: 36, radius: 85, reach: 270, speed: 420, near: 34 },
};
// W8: weapon mods from pick-ups (Velta on). One at a time, for `time` seconds.
export const MOD = { time: 20, pierce: 2, bounce: 230, bounceK: 0.7, boom: 28, boomK: 0.5 };
// W9: wing drones on guard shoot down what is coming at the ship.
export const GUARD = { range: 150, every: 0.3 };
// W10: weapons grow with use: kills needed for each rank, and the damage a rank adds. The cannons make most kills, so their ranks need three times as many.
export const RANKS = { at: [10, 25, 50, 100, 200], cannonK: 3, per: 0.03, arms: ['cannon', 'missile', 'bomb', 'blast', 'alt'] as const, names: { cannon: 'CANNONS', missile: 'MISSILES', bomb: 'PLASMA BOMBS', blast: 'CHARGED BLAST', alt: 'SECOND WEAPON' } };
export type ArmId = typeof RANKS.arms[number];
export const rankOfArm = (arm: ArmId, kills: number): number => { let r = 0; for (const n of RANKS.at) if (kills >= n * (arm === 'cannon' ? RANKS.cannonK : 1)) r++; return r; };
export const ARENA = { start: far(5800), x: 345 * ARENA_K, z0: far(5835), z1: far(6990), y: 384, cz: far(6430) }; // 0.26: the ceiling was 300; it is 30% further above the floor, like the rest of the arena

// Reinforcements in the boss arena, one row for each part of the fight: the fight begins, a part of
// the boss is shot away, the core opens, the boss runs hot. `guards` hold on the ring round the boss,
// `heavy` is a bigger guard among them, `turrets` rise from the arena floor. `air` and `ground` are
// the most that are ever out at once. A suggestion: the brief gives the arenas no escort tables.
export const ARENA_WAVES = {
  air: 5, ground: 4,
  rows: [
    { guards: 3, heavy: 0, turrets: 0 },
    { guards: 2, heavy: 0, turrets: 2 },
    { guards: 2, heavy: 1, turrets: 0 },
    { guards: 2, heavy: 1, turrets: 2 },
  ],
  heavy: { size: 1.9, hp: 3, damage: 1.5, fire: 0.75, score: 4 },
  turretHp: 55, turretSize: 1.7,
};

export const BOSS = {
  turretHp: 120,
  coreHp: 660,
  turretFire: 1.5,
  turretDamage: 9,
  volleyDamage: 9,
  shellDamage: 12,
  breathDamage: 7, // each bolt of the fire breath
  armDamage: 10, // flying into a grinder arm
  slamDamage: 14, // caught under an arm as it comes down
  rageAt: 0.35, // core armour left when the rig goes into its rage
};

// 0.26: the window the ship can move in on the rails, measured from the canyon floor: its middle
// and half its height. It was 76 and 56 (20 to 132 above the floor); it is 30% taller, 20 to 166.
// Its width is LANE (src/level/terrain.ts), 30% wider too. A suggestion, like the rest of the layout.
export const WINDOW = { mid: 93, hh: 73 };

// 0.26: how the enemies that fly arrive, and how they change places once they are there. A suggestion:
// the brief gives no entry patterns. `share` is the chance of each way in, in this order: circling in from
// a side, circling down from above, circling up from below, straight down, straight up from the floor,
// and the old way (in beside the ship and away to its place). `same` is the chance that a whole wave comes
// the same way, one after another. A fighter changes places every `every` seconds.
export const ENTRY = { share: [0.3, 0.22, 0.14, 0.12, 0.12, 0.1], same: 0.45, near: [0.82, 1] as [number, number] };
export const MOVE = { every: [5, 9] as [number, number], x: 0.86, y: [-18, 50] as [number, number], ease: 0.8 };

// 0.27: the stages are 30% larger than they were, so there is more room to fly round a shot. The enemy
// fires oftener to make up for it (a suggestion). `pace` multiplies every gap between volleys, on the way
// and in the arenas, on every difficulty (below 1 is more fire); `wide` is the share of shots on the rails
// that are aimed a little off the ship (it was a half). The shots themselves are no faster.
export const FIRE = { pace: 0.75, wide: 0.38 };

// 0.26: gun turrets in the floor of every stage, in groups. A teammate calls each group on the radio and the
// screen names the side, then the guns come up out of the ground ahead and open fire. A suggestion: the brief
// has no floor guns on the way to the arena. `groups` is how many groups each world has; `patterns` is where
// the guns of a group stand across the lane (-1 the left edge of the picture, 1 the right), used in turn;
// `gap` is how far apart along the route; the call comes `warn` units before a group and the guns rise at `rise`.
export const FLOOR = {
  groups: { koran: 4, velta: 5, draxis: 6, lyria: 6, nexus: 7 } as Record<string, number>,
  patterns: [[-0.55, -0.25], [0.6, 0.3], [-0.6, 0.6], [-0.5, 0, 0.5]],
  gap: 46, warn: 900, rise: 660, from: 1500, hp: 50, fire: 1.7, size: 1.7,
  calls: {
    left: ['GUNS IN THE FLOOR,', 'LEFT SIDE, N-01!'],
    right: ['GUNS IN THE FLOOR,', 'RIGHT SIDE, N-01!'],
    both: ['TURRETS COMING UP', 'ON BOTH SIDES!'],
    ahead: ['FLOOR TURRETS DEAD', 'AHEAD. BREAK THEM', 'OR FLY HIGH!'],
  } as Record<string, string[]>,
};

// Level geometry constants
export const VOX = 6; // terrain voxel size in world units
export const CS = 12; // heightmap column size
export const NX = 148; // columns across (wide enough for high ground either side of the arena; 128 before the arena grew in 0.26)
export const NZ = 660 + Math.ceil((ADDED + ARENA_ADD) / CS); // columns along the route
export const X0 = -(NX * CS) / 2;
export const Z0 = -600;
