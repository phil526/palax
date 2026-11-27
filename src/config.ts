// PALAX: First Flight — tuning and balance. All values are provisional
// starting points taken from the build brief and adjusted in playtests.

export const RES_PRESETS: [number, number, string][] = [
  [456, 248, '456X248'],
  [608, 330, '608X330'],
  [304, 166, '304X166'],
];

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
  fov: 60, // vertical; about 94 degrees across at this aspect
  fovBoost: 69,
  camLag: 0.05,
  barrelTime: 0.42,
  barrelCooldown: 1.0,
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
  turret: { hp: 70, speed: 0, damage: 10, fire: 1.2, radius: 7.5, name: 'ENERGY TURRET', score: 150 },
};

export const BOSS = {
  turretHp: 120,
  coreHp: 660,
  turretFire: 1.5,
  turretDamage: 9,
  volleyDamage: 9,
  shellDamage: 12,
};

// Level geometry constants
export const VOX = 6; // terrain voxel size in world units
export const CS = 12; // heightmap column size
export const NX = 112; // columns across
export const NZ = 660; // columns along the route
export const X0 = -(NX * CS) / 2;
export const Z0 = -600;
