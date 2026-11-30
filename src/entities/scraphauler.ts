import { C } from '../palette';
import { VoxModel } from '../render/voxel';

// Scrap-Hauler Command Rig.
// 0.28 (a suggestion, redrawn at Philip's request): no longer a skull on treads. It is a cold armoured war
// machine now: white and steel slab armour on four walking legs (0.34; it stood on track pods until then), a gun bay under an armoured hood where the
// mouth was (a hull cannon and two lighter guns, with a blast door that drops to fire), a slab casemate with
// one sensor slit where the face was, and red unit stripes. Every part stands where it stood, so the fight
// and everything that can be shot or flown into are as they were; only the shapes and the paint are new.
// Everything is in model units relative to the rig's origin on the arena floor, and is drawn RIG_SCALE times
// bigger. The gun bay faces -z, toward the canyon the player arrives from.
export const RIG_SCALE = 1.35;
export const RIG = {
  deck: 50,
  turret: { x: 78, y: 50, z: -8 },
  // the command core stands on a reactor column, clear above the casemate so it can be hit from the front
  core: { y: 100, z: 6, lift: 26 },
  shield: { half: 19, y0: 82, y1: 120, drop: 36 },
  mouth: { y: 30, z: -110 }, // the gun bay
  jaw: { y: 19, z: -84 },    // the hinge of its blast door
  stacks: [{ x: 40, y: 106, z: 86 }, { x: -40, y: 106, z: 86 }, { x: 54, y: 84, z: 86 }, { x: -54, y: 84, z: 86 }],
  rack: { y: 74, z: 84 },
  radar: { x: 8, y: 101, z: 42 },
  crane: { x: -40, y: 50, z: 48 },
  eye: { x: 21, y: 67.8, z: -78.9, rx: 8, ry: 1.6 }, // a sensor light in the slit, and how far it can travel
  arm: { x: 56, y: 60, z: -30, boom: 44, fore: 44 },
  // 0.34: four walking legs where the track pods were. Each has a hip on the side of the chassis, a thigh that reaches
  // out and up to a knee, and a shin that comes down to a foot set wide of the hull. hipX/hipY = the hip joint;
  // footX = where the foot stands; ankle = height of the ankle with the foot flat on the ground; stride = how far
  // a foot is carried in one step; lift = how high it is carried; foot = the foot's length.
  leg: { hipX: 58, hipY: 26, footX: 90, zs: [-56, 50], thigh: 26, shin: 32, ankle: 5, stride: 20, lift: 8, foot: 32, footW: 28 },
  plates: [{ x: 63.4, y: 41, z: 44 }, { x: -63.4, y: 41, z: 44 }, { x: 0, y: 58, z: 95.8 }, { x: 0, y: 79.5, z: -84.9 }],
  // where fires take hold as the rig is shot to pieces
  fires: [{ x: 62, y: 46, z: 40 }, { x: -62, y: 46, z: 50 }, { x: 10, y: 66, z: 94 }, { x: -6, y: 86, z: -80 }, { x: 20, y: 100, z: 50 }, { x: -44, y: 54, z: 10 }, { x: 40, y: 54, z: -60 }, { x: -30, y: 60, z: 78 }],
};

// The white triangle from the rig's painting, point down. 1 = painted cell.
export const RIG_EMBLEM = ['1111111', '1000001', '0101010', '0100010', '0010100', '0001000'];

export function rigHull(): VoxModel {
  const m = new VoxModel();
  // paint and fittings: drawn, but nothing the ship can strike
  const P = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  const Y = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.sym(x, y, z, w, h, d, col, false, false);
  // 0.34 (asked for by Philip): the rig walks. Where each track pod was there is a hip housing bolted to the side of
  // the chassis; the thigh, shin and foot are parts of their own (rigThigh, rigShin, rigFoot) so that they can step.
  for (const z of RIG.leg.zs) {
    m.sym(60, 25, z, 10, 18, 24, C.graphite);
    Y(65.6, 26, z, 1.2, 11, 11, C.steel); Y(66.4, 26, z, 0.6, 5, 5, C.gunmetal);
    for (const e of [-1, 1]) { Y(60, 25, z + e * 12.4, 11, 18, 1, C.gunmetal); Y(65.4, 31, z + e * 9, 0.6, 1, 1, C.red); }
    Y(60, 15.4, z, 9, 1.2, 20, C.shadow);
  }
  m.sym(66, 14, -3, 18, 12, 32, C.gunmetal);
  // chassis, hull and deck
  m.box(0, 23, -2, 112, 18, 180, C.graphite);
  m.box(0, 41, 2, 124, 18, 164, C.steel);
  P(0, 49.4, 2, 116, 1.2, 156, C.gunmetal);
  for (const z of [-24, 31]) P(0, 50.1, z, 116, 0.3, 0.8, C.graphite);
  // skirt armour over the chassis, and a rub rail the length of the hull
  for (const [z, len] of [[-70, 30], [-30, 34], [12, 30], [52, 36]]) Y(57.2, 24, z, 2, 14, len, C.gunmetal);
  Y(63.7, 33, 2, 1.6, 1.6, 162, C.graphite);
  // what the big side plates hide: a dark bay of conduits, a coolant pump and status lights
  for (const sx of [1, -1]) {
    P(sx * 62.3, 41, 44, 0.8, 14, 58, C.shadow);
    P(sx * 62.9, 45, 44, 1, 2, 54, C.steel);
    P(sx * 62.9, 37.5, 34, 1, 2, 32, C.gunmetal);
    P(sx * 63, 41, 24, 1.4, 9, 9, C.gunmetal);
    m.box(sx * 63.5, 41, 24, 0.8, 3, 3, C.cyan, true, false);
    m.box(sx * 62.9, 40.5, 58, 0.8, 4, 9, C.cyan, true, false);
    m.box(sx * 62.9, 36, 66, 0.8, 2, 5, C.red, true, false);
    for (const z of [38, 46, 52]) P(sx * 62.9, 41, z, 0.9, 6, 1.4, C.graphite);
  }

  // ---- the gun bay ----------------------------------------------------------
  // the housing, the armoured hood over it and a wall each side
  m.box(0, 31, -94, 108, 28, 24, C.graphite);
  P(0, 29, -106.4, 80, 22, 1.2, C.navy);
  m.box(0, 47, -100, 116, 8, 40, C.white);
  P(0, 41.4, -118.4, 108, 3.2, 3.2, C.steel);
  P(0, 47, -120.3, 96, 1.2, 0.6, C.gunmetal);
  Y(52, 47, -120.4, 6, 4, 0.8, C.red);
  m.sym(60, 30, -98, 10, 34, 34, C.steel);
  Y(65.6, 31, -98, 1.4, 22, 26, C.white);
  Y(66.4, 21.6, -98, 0.5, 1.6, 26, C.red);
  Y(60, 48.5, -98, 12, 3, 36, C.gunmetal);
  // a light gun in each wall
  Y(60, 35, -116, 6, 6, 3, C.gunmetal);
  Y(60, 35, -121.5, 2.8, 2.8, 9, C.graphite);
  Y(60, 35, -126.4, 4, 4, 1.8, C.gunmetal);
  // the hull cannon: mantlet, barrel and a slotted muzzle brake
  P(0, 33, -109.6, 26, 13.4, 7, C.gunmetal);
  P(0, 33.5, -113.5, 18, 11, 1.2, C.steel);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) P(sx * 10.6, 33.5 + sy * 5.4, -113.4, 1.4, 1.4, 0.8, C.graphite);
  P(0, 33.5, -122, 9, 9, 22, C.steel);
  for (const z of [-117, -125]) P(0, 33.5, z, 10.4, 10.4, 1.8, C.gunmetal);
  P(0, 38.2, -121, 2, 0.5, 6, C.red);
  P(0, 33.5, -135.5, 14, 11.6, 7, C.gunmetal);
  P(0, 33.5, -139.2, 5, 5, 0.5, C.navy);
  Y(7.1, 33.5, -135.5, 0.5, 4, 3.6, C.navy);
  P(0, 39.5, -135.5, 5, 0.5, 3.6, C.navy);
  // and a lighter gun either side of it
  Y(29, 33, -108.6, 12, 9, 5, C.gunmetal);
  Y(29, 33, -117, 4.4, 4.4, 14, C.steel);
  Y(29, 33, -125, 6, 6, 2.6, C.gunmetal);
  Y(29, 33, -126.5, 2.4, 2.4, 0.5, C.navy);
  Y(46, 29, -108, 3, 22, 4, C.gunmetal); // gallery frames

  // ---- the casemate ---------------------------------------------------------
  // a steel block faced with two white slabs; between them one sensor slit under a straight visor
  m.box(0, 68, -61, 80, 34, 34, C.steel);
  m.box(0, 88, -62, 64, 6, 32, C.gunmetal);
  P(0, 92.5, -60, 44, 3, 22, C.white);
  Y(41, 66, -62, 3, 24, 28, C.white);
  Y(42.7, 56.6, -62, 0.5, 1.6, 28, C.red);
  m.box(0, 79, -81, 81, 12, 6, C.white);
  m.sym(22.5, 55.5, -81, 35, 9, 6, C.white); P(0, 55.5, -81, 10, 9, 6, C.white);
  P(0, 66.5, -78.3, 78, 13, 0.6, C.navy);
  P(0, 66.5, -80.6, 4, 13, 4, C.shadow);
  Y(38, 66.5, -81, 5, 13, 6, C.white);
  P(0, 62, -81, 81, 4, 6, C.white);
  P(0, 64.4, -81.6, 81, 1.2, 7.2, C.steel);
  P(0, 72.5, -83, 85, 3, 8, C.gunmetal);
  Y(42.9, 72.5, -80, 1.2, 3, 14, C.gunmetal);
  // what the forehead plate hides
  P(0, 79.5, -84.3, 44, 10, 0.8, C.shadow);
  m.box(-10, 81.5, -84.7, 12, 1.2, 0.6, C.cyan, true, false);
  m.box(8, 77.5, -84.7, 16, 1.2, 0.6, C.red, true, false);
  for (const x of [-18, -2, 16]) P(x, 79.5, -84.7, 1.6, 9, 0.8, C.steel);
  // on the roof: a sensor pod on each shoulder, a whip aerial behind it, and the unit stripe
  Y(37, 88.5, -70, 7, 7, 10, C.gunmetal);
  Y(37, 92.3, -70, 5, 0.6, 8, C.white);
  Y(37, 88.5, -75.3, 4, 3, 0.8, C.navy);
  Y(38, 86.5, -50, 4, 3, 4, C.gunmetal);
  Y(38, 97, -50, 1.2, 20, 1.2, C.steel);
  P(0, 94.2, -60, 5, 0.6, 22, C.red);
  for (const x of [-14, -10]) P(x, 94.2, -66, 2, 0.6, 8, C.graphite);
  P(14, 94.2, -55, 10, 0.6, 10, C.steel); P(14, 94.6, -55, 6, 0.6, 6, C.gunmetal); // a hatch
  m.box(0, 56, -36, 40, 12, 16, C.gunmetal);
  P(0, 62.3, -36, 34, 0.6, 12, C.white);
  // shoulders for the grinder arms
  m.sym(RIG.arm.x, 55, RIG.arm.z, 16, 10, 18, C.gunmetal);
  Y(RIG.arm.x, 60.3, RIG.arm.z, 12, 0.8, 12, C.steel);

  // command tower, set to one side: a steel base under a white bridge
  m.box(20, 68, 54, 44, 36, 36, C.steel);
  P(20, 76, 35.4, 36, 7, 1, C.shadow);
  m.box(20, 92, 52, 52, 12, 44, C.white);
  P(20, 92, 29.6, 46, 7, 1, C.shadow);
  m.box(20, 99.5, 52, 40, 3, 32, C.gunmetal);
  P(30, 103, 60, 10, 4, 10, C.graphite);
  P(34, 116, 62, 2, 30, 2, C.steel);
  P(34, 122, 62, 12, 1.4, 1.4, C.steel);
  P(34, 113, 62, 8, 1.2, 1.2, C.steel);
  P(-2.8, 68, 50, 1, 36, 4, C.gunmetal);
  P(46.4, 92, 52, 1, 5, 30, C.shadow);
  for (const x of [7, 33]) P(x, 101.6, 42, 6, 1.2, 10, C.graphite);
  // the unit's triangle on the tower's outer wall, beside a red stripe
  P(42.5, 70, 56, 1, 22, 18, C.graphite);
  for (let r = 0; r < RIG_EMBLEM.length; r++) for (let c = 0; c < 7; c++) {
    if (RIG_EMBLEM[r][c] === '1') P(43.2, 76 - r * 2.2, 56 + (c - 3) * 2.2, 0.6, 2.2, 2.2, C.white);
  }
  P(42.5, 68, 41, 1, 32, 3, C.red);
  for (const y of [62, 68, 74]) P(20, y, 72.4, 30, 2, 0.8, C.shadow);

  // engine block, missile rack and four exhaust stacks at the stern
  m.box(0, 58, 84, 56, 16, 20, C.gunmetal);
  P(0, 58, 94.4, 44, 10, 1.2, C.shadow);
  Y(22, 68.5, 84, 5, 5, 22, C.steel);
  m.box(0, 69, 84, 26, 6, 14, C.graphite);
  for (const i of [-1, 0, 1]) for (const j of [-1, 1]) P(i * 8, 72.6, 84 + j * 3.5, 4, 1.2, 4, C.red);
  // (the two tall vent stacks are parts of their own, rigStack(), so that they can be shot down)
  m.sym(54, 66, 86, 8, 32, 8, C.steel);
  Y(54, 81, 86, 10, 2.4, 10, C.graphite);
  Y(54, 70, 86, 9.2, 1.6, 9.2, C.steel);
  Y(47, 60, 86, 6, 4, 4, C.steel);
  P(0, 26, 90.6, 100, 14, 2, C.white);
  for (const y of [22, 26]) P(0, y, 91.8, 76, 1.2, 0.6, C.graphite);
  Y(45, 29.5, 91.8, 8, 3, 0.6, C.red);
  P(0, 66.2, 84, 52, 0.6, 18, C.white);
  P(0, 20, 94, 12, 6, 8, C.steel);

  // lockers, a generator and a coolant main on the deck, each squared to the hull
  m.box(-50, 56, 66, 18, 12, 14, C.steel);
  P(-50, 62.3, 66, 16, 0.6, 12, C.white);
  m.box(-22, 55, 64, 16, 10, 18, C.gunmetal);
  P(-22, 60.6, 64, 18, 1.2, 20, C.white);
  P(-18, 53, 30, 12, 6, 10, C.steel);
  P(-12, 52, 40, 8, 4, 8, C.gunmetal);
  P(-26, 52.5, 22, 6, 5, 6, C.steel);
  P(52, 53, 34, 6, 6, 44, C.steel);
  for (const z of [16, 30, 44]) P(52, 53, z, 7, 7, 2, C.gunmetal);
  P(52, 57, 20, 8, 3, 8, C.gunmetal);
  P(-48, 53, -56, 14, 6, 14, C.gunmetal);
  P(-48, 56.6, -56, 16, 1.2, 16, C.white);
  P(-48, 57.3, -56, 16.2, 0.4, 3, C.red);
  // railings
  for (const z of [22, 42, 62]) Y(57, 54, z, 1.2, 8, 1.2, C.steel);
  Y(57, 57.6, 42, 1, 1, 42, C.steel);
  // aerial masts at the stern
  Y(58, 70, 70, 1.6, 40, 1.6, C.graphite);
  Y(58, 86, 70, 7, 0.8, 0.8, C.steel);
  Y(58, 80, 70, 5, 0.8, 0.8, C.steel);
  // work lamps
  m.sym(60, 51.6, -78, 2.4, 3, 2.4, C.cyan, true, false);
  m.sym(60, 51.6, 82, 2.4, 3, 2.4, C.cyan, true, false);
  m.box(52, 59.6, 20, 3, 2.4, 3, C.cyan, true, false);
  return m;
}

// 0.34: the three parts of a leg. Each is built about its own joint (the hip, the knee, the ankle) and hangs straight
// down from it; the rig turns it to point where it has to. sx is the side of the rig it stands on. The thigh lies
// nearly flat when it is fitted, so the armour on its sx face is what is seen from above.
export function rigThigh(sx: number): VoxModel {
  const m = new VoxModel(), T = RIG.leg.thigh, P = (x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false) => m.box(x, y, z, w, h, d, col, emi, false);
  P(0, -T / 2, 0, 10, T + 2, 12, C.gunmetal);
  P(sx * 5.6, -T / 2 + 1, 0, 1.6, T - 8, 14, C.white); P(sx * 6.5, -T / 2 + 1, 0, 0.5, T - 14, 9, C.steel); P(sx * 6.6, -6, 0, 0.5, 2, 14, C.red);
  for (const y of [-8, -T + 9]) for (const z of [-5.5, 5.5]) P(sx * 6.6, y, z, 0.4, 0.9, 0.9, C.gunmetal);
  for (const z of [-6.8, 6.8]) { P(-sx * 1.5, -T / 2, z, 3, T - 8, 1.8, C.steel); P(-sx * 1.5, -T + 6, z, 4, 3, 2.4, C.graphite); } // the rams that drive it
  P(-sx * 5.4, -T / 2, 0, 1, T - 10, 6, C.shadow);
  // the knee: a drum with a cap on each end and an armoured kneecap
  P(0, -T, 0, 13, 12, 13, C.graphite); for (const z of [-7, 7]) { P(0, -T, z, 7, 7, 1.2, C.steel); P(0, -T, z * 1.1, 2.4, 2.4, 0.8, C.red, true); }
  P(sx * 7, -T, 0, 1.6, 10, 11, C.white); P(0, -T - 6.4, 0, 9, 1.2, 9, C.white);
  return m;
}
export function rigShin(sx: number): VoxModel {
  const m = new VoxModel(), N = RIG.leg.shin, P = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  P(0, -N / 2, 0, 9, N, 10, C.graphite);
  P(sx * 5.2, -N / 2, 0, 1.6, N - 10, 12, C.white); P(sx * 6.1, -N / 2, 0, 0.5, N - 16, 8, C.steel); P(sx * 6.2, -9, 0, 0.5, 2, 12, C.red);
  P(0, -N / 2 - 1, -5.6, 7, N - 12, 1.4, C.white); P(0, -N / 2 - 1, 5.6, 7, N - 12, 1.4, C.steel);
  for (const y of [-10, -16, -22]) P(0, y, -6.4, 4.4, 0.6, 0.4, C.gunmetal);
  P(-sx * 5, -N / 2, 0, 1, N - 12, 5, C.shadow); P(-sx * 5.6, -N / 2 + 2, 0, 1.2, N - 18, 2, C.steel); // a ram down the inside
  P(0, -N + 2, 0, 11, 7, 9, C.gunmetal); // the ankle
  return m;
}
export function rigFoot(sx: number): VoxModel {
  const m = new VoxModel(), F = RIG.leg.foot, W = RIG.leg.footW, P = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  P(0, -2.5, 0, W, 5, F, C.graphite); P(0, 0.6, 0, W - 6, 1.2, F - 8, C.gunmetal); P(0, 2.6, 0, 13, 5, 13, C.gunmetal);
  P(0, -1.6, -F / 2 - 0.6, W - 2, 3.6, 1.4, C.white); P(0, -1.6, F / 2 + 0.6, W - 2, 3.6, 1.4, C.steel);
  for (const x of [-9, 0, 9]) { P(x, -3.6, -F / 2 - 2.6, 5, 2.8, 4, C.steel); P(x, -3.9, F / 2 + 2, 5, 2.2, 3, C.shadow); } // three claws ahead, three spurs behind
  P(sx * (W / 2 + 0.2), -2, -5, 0.5, 2, 10, C.red); P(sx * (W / 2 + 0.2), -2.5, 8, 0.5, 3, 6, C.white);
  for (const z of [-10, 10]) P(0, 1.4, z, W - 10, 0.5, 1.2, C.steel);
  return m;
}

// Armour that blows off as the rig takes damage: 0 right flank, 1 left flank, 2 stern, 3 the casemate's brow.
export function rigPlate(i: number): VoxModel {
  const m = new VoxModel(), p = RIG.plates[i];
  if (i < 2) {
    // a white slab with the unit's triangle on a dark panel and a red stripe
    const sx = i === 0 ? 1 : -1;
    const zo = i === 0 ? -17 : 17;
    m.box(p.x, p.y, p.z, 2.4, 16, 60, C.white, false, false);
    m.box(p.x + sx * 1.3, p.y, p.z - zo * 0.18, 0.5, 16, 0.8, C.gunmetal, false, false);
    m.box(p.x + sx * 1.3, p.y, p.z + zo, 0.6, 14, 22, C.graphite, false, false);
    for (let r = 0; r < RIG_EMBLEM.length; r++) for (let c = 0; c < 7; c++) if (RIG_EMBLEM[r][c] === '1') m.box(p.x + sx * 1.7, p.y + 4.8 - r * 1.9, p.z + zo + (c - 3) * 2.2, 0.5, 1.9, 2.2, C.white, false, false);
    m.box(p.x + sx * 1.3, p.y - 5, p.z - zo, 0.6, 2.4, 20, C.red, false, false);
    for (const dz of [-6, -2, 4]) m.box(p.x + sx * 1.3, p.y + 3, p.z - zo + dz, 0.6, 5, 1.6, C.graphite, false, false);
    for (const z of [-27, 27]) for (const y of [-6, 6]) m.box(p.x + sx * 1.4, p.y + y, p.z + z, 0.6, 1.6, 1.6, C.gunmetal, false, false);
  } else if (i === 2) {
    m.box(p.x, p.y, p.z, 48, 14, 2, C.white, false, false);
    for (const y of [-4, 0, 4]) m.box(0, p.y + y, p.z + 1.2, 38, 1.4, 0.6, C.graphite, false, false);
    for (const x of [-22, 22]) m.box(x, p.y, p.z + 1.2, 2, 10, 0.6, C.red, false, false);
  } else {
    m.box(p.x, p.y, p.z, 46, 11, 1.6, C.graphite, false, false);
    for (let r = 0; r < RIG_EMBLEM.length; r++) for (let c = 0; c < 7; c++) {
      if (RIG_EMBLEM[r][c] === '1') m.box((3 - c) * 2.6, p.y + 3.6 - r * 1.4, p.z - 0.9, 2.6, 1.4, 0.4, C.white, false, false);
    }
    for (const x of [-17, 17]) m.box(x, p.y, p.z - 0.9, 3, 7, 0.4, C.red, false, false);
    for (const x of [-21.6, 21.6]) for (const y of [-4, 4]) m.box(x, p.y + y, p.z - 0.9, 1.2, 1.2, 0.5, C.gunmetal, false, false);
  }
  return m;
}

// One sensor light, a thin bar, local to its place in the slit. Cold blue; red with a white centre when the rig runs hot.
export function rigEye(rage: boolean): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 12, 1.8, 0.8, rage ? C.red : C.cyan, true, false);
  m.box(0, 0, -0.5, 3, 1.8, 0.6, rage ? C.pale : C.white, true, false);
  return m;
}

// The charge bars on the back wall of the gun bay: the lower one shows when the blast door drops. Drawn on their own
// so they can pulse and flare. (The name is from when this was a furnace.)
export function rigFurnace(): VoxModel {
  const m = new VoxModel();
  m.box(0, 23, -107.1, 72, 3, 1, C.red, true, false);
  m.box(0, 23, -107.7, 44, 1, 0.8, C.pale, true, false);
  m.box(0, 38.4, -107.1, 72, 1.2, 1, C.red, true, false);
  return m;
}

// One turret sponson (sx = 1 or -1). A part of its own so it can flash when its turret is hit.
export function rigSponson(sx: number): VoxModel {
  const m = new VoxModel();
  m.box(sx * 72, 30, -8, 10, 20, 12, C.graphite);
  m.box(sx * 78, 44, -8, 34, 8, 36, C.steel);
  m.box(sx * 78, 49, -8, 22, 2, 22, C.gunmetal, false, false);
  m.box(sx * 95.6, 44, -8, 1.4, 5, 32, C.white, false, false);
  m.box(sx * 96.4, 44, -8, 0.5, 1.6, 32, C.red, false, false);
  m.box(sx * 78, 44, -26.6, 28, 5, 1.4, C.white, false, false);
  m.box(sx * 78, 44, 10.6, 28, 5, 1.4, C.white, false, false);
  for (const dx of [-12, 12]) for (const dz of [-14, 14]) m.box(sx * 78 + dx, 48.4, -8 + dz, 2, 1, 2, C.graphite, false, false);
  return m;
}

// Reactor plinth and core cage. A part of its own so it can flash when the core is hit.
export function rigPlinth(): VoxModel {
  const m = new VoxModel();
  const L = RIG.core.lift, z = RIG.core.z;
  m.box(0, 53, z, 46, 6, 46, C.graphite);
  m.box(0, 56.5, z, 40, 1, 40, C.steel, false, false);
  // reactor column: the shutters slide down round it when the core opens
  m.box(0, 56 + L / 2, z, 24, L, 24, C.gunmetal, false, false);
  for (const y of [62, 70, 78]) m.box(0, y, z, 26, 2, 26, C.steel, false, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 10, 56 + L / 2, z + sz * 10, 5, L, 5, C.graphite, false, false);
  for (const s of [-1, 1]) { m.box(s * 12.4, 66, z, 0.8, 5, 8, C.shadow, false, false); m.box(0, 74, z + s * 12.4, 8, 5, 0.8, C.shadow, false, false); }
  // cage
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 21, 75 + L / 2, z + sz * 21, 3, 38 + L, 3, C.steel, false, false);
  for (const s of [-1, 1]) { m.box(0, 95 + L, z + s * 21, 45, 3, 3, C.steel, false, false); m.box(s * 21, 95 + L, z, 3, 3, 45, C.steel, false, false); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 21, 99 + L, z + sz * 21, 2, 6, 2, C.gunmetal, false, false);
  m.sym(27, 52.5, z, 5, 5, 30, C.steel, false, false);
  m.box(0, 51.5, -22, 6, 3, 12, C.shadow, false, false);
  m.box(10, 51.5, 32, 5, 3, 10, C.shadow, false, false);
  return m;
}

// One of the two tall vent stacks at the stern (sx 1 or -1), its glowing mouth, and what is left
// standing when it has been shot down.
export function rigStack(sx: number): VoxModel {
  const m = new VoxModel(), x = sx * 40;
  m.box(x, 76, 86, 13, 52, 13, C.steel, false, false);
  m.box(x, 66, 86, 15, 3, 15, C.graphite, false, false);
  m.box(x, 90, 86, 15, 3, 15, C.graphite, false, false);
  m.box(x, 97, 86, 13.6, 8, 13.6, C.white, false, false);
  m.box(x, 103, 86, 16, 3, 16, C.gunmetal, false, false);
  m.box(x, 80, 79.2, 7, 14, 0.8, C.white, false, false); // a marked panel, so it reads as something to shoot
  m.box(x, 80, 79, 3, 9, 0.6, C.red, false, false);
  return m;
}
export function rigStackGlow(sx: number): VoxModel { return new VoxModel().box(sx * 40, 104.9, 86, 9, 1, 9, C.orange, true, false); }
export function rigStackStub(sx: number): VoxModel {
  const m = new VoxModel(), x = sx * 40;
  m.box(x, 58, 86, 13, 16, 13, C.shadow, false, false);
  m.box(x, 66, 86, 15, 3, 15, C.graphite, false, false);
  m.box(x - 3, 70, 84, 5, 6, 6, C.gunmetal, false, false);
  m.box(x + 4, 69, 89, 4, 4, 4, C.graphite, false, false);
  m.box(x, 67.8, 86, 8, 0.8, 8, C.magma, true, false);
  return m;
}

// Everything else that glows once the rig wakes: windows, vents, engines, the lamps of the gun bay.
export function rigLights(): VoxModel {
  const m = new VoxModel();
  m.box(20, 76, 34.9, 34, 5, 0.8, C.ice, true, false);
  m.box(20, 92, 29.1, 44, 5, 0.8, C.ice, true, false);
  m.box(46.9, 92, 52, 0.8, 3.5, 28, C.ice, true, false);
  m.sym(42.8, 66, -60, 0.8, 3, 16, C.ice, true, false);
  m.sym(54, 82.4, 86, 5, 0.8, 5, C.orange, true, false);
  m.sym(12, 58, 95.2, 7, 8, 0.8, C.cyan, true, false);
  m.sym(27.4, 52.5, 6, 0.8, 2, 26, C.cyan, true, false);
  m.sym(37, 88.5, -75.8, 2.4, 1.6, 0.6, C.cyan, true, false);
  m.sym(46, 37, -110.2, 2, 2, 0.6, C.cyan, true, false);
  return m;
}

// Warning beacons; they blink.
export function rigBeacons(): VoxModel {
  const m = new VoxModel();
  m.box(34, 132.5, 62, 3, 3, 3, C.red, true, false);
  m.sym(93, 49.5, -24, 3, 3, 3, C.red, true, false);
  m.sym(58, 53.5, -118, 3, 3, 3, C.red, true, false);
  m.sym(58, 91.5, 70, 2.4, 2.4, 2.4, C.red, true, false);
  m.sym(38, 108, -50, 2, 2, 2, C.red, true, false);
  return m;
}

// The blast door of the gun bay, hinged at the back like a ramp. Local to the hinge; it reaches forward along -z.
export function rigJaw(): VoxModel {
  const m = new VoxModel();
  m.box(0, -3, -20, 96, 8, 44, C.graphite);
  m.box(0, 0, -43, 100, 14, 6, C.white);
  m.box(0, 7.4, -43, 100, 1.2, 7, C.steel, false, false);
  m.box(0, -5.6, -46.2, 100, 3, 0.8, C.steel, false, false);
  m.box(0, 2.4, -46.2, 76, 2, 0.8, C.red, false, false);
  for (const x of [-44, -40, -34]) m.box(x, 1.4, -46.2, 2, 6, 0.8, C.graphite, false, false);
  for (const x of [-46, 46]) for (const y of [-3, 5]) m.box(x, y, -46.3, 1.4, 1.4, 0.6, C.gunmetal, false, false);
  m.sym(49, 4.5, -22, 2, 7, 40, C.steel, false, false);
  m.sym(40, 4, -8, 5, 5, 14, C.gunmetal, false, false);
  // the bay floor: a grating, a recoil rail under the cannon and two rows of guide lights
  m.box(0, 1.4, -20, 80, 1, 34, C.gunmetal, false, false);
  for (let z = -34; z <= -6; z += 7) m.box(0, 2, z, 80, 0.4, 1, C.graphite, false, false);
  m.box(0, 2.2, -20, 5, 0.6, 32, C.shadow, false, false);
  m.sym(34, 2.2, -20, 1.6, 0.6, 30, C.cyan, true, false);
  return m;
}

// Radar dish. Local to its post.
export function rigRadar(): VoxModel {
  const m = new VoxModel();
  m.box(0, 3, 0, 2, 6, 2, C.steel, false, false);
  m.box(0, 10, 0, 18, 9, 2, C.white, false, false);
  m.box(0, 10, -1.3, 13, 6, 1, C.gunmetal, false, false);
  m.box(0, 10, -4, 1.4, 1.4, 6, C.red, false, false);
  return m;
}

// Deck crane. Local to its pedestal; the boom reaches forward along -z. A sealed cargo pod hangs from the hook.
export function rigCrane(): VoxModel {
  const m = new VoxModel();
  m.box(0, 6, 0, 16, 12, 16, C.gunmetal);
  m.box(0, 17, 0, 14, 10, 14, C.white);
  m.box(0, 18, -7.3, 10, 4, 0.8, C.ice, true, false);
  m.box(0, 22, 12, 12, 10, 10, C.graphite);
  m.box(0, 25, -14, 6, 6, 30, C.steel);
  m.box(0, 31, -40, 5, 5, 30, C.white);
  m.box(0, 35.5, -62, 4, 4, 18, C.steel);
  for (let y = 15; y <= 33; y += 3) m.box(0, y, -68, 1.4, 1.8, 1.4, C.steel, false, false);
  m.box(0, 13, -68, 4, 3, 4, C.graphite, false, false);
  // the pod
  m.box(0, 7, -68, 8, 8, 14, C.gunmetal);
  m.box(0, 7, -68, 8.6, 2, 14.6, C.white, false, false);
  for (const z of [-73, -63]) m.box(0, 7, z, 8.8, 8.8, 1.2, C.graphite, false, false);
  m.box(0, 11.4, -68, 2, 1, 2, C.red, true, false);
  m.box(0, 28.4, 0, 3, 2.4, 3, C.cyan, true, false);
  return m;
}

// Grinder arm, in three parts. The upper arm and forearm are local to their pivots and reach
// along -z; the drum is local to its axle.
export function rigArmBoom(): VoxModel {
  const m = new VoxModel(), L = RIG.arm.boom;
  m.box(0, 0, 0, 14, 10, 14, C.gunmetal);
  m.box(0, 0, -L / 2, 8, 8, L, C.white);
  m.box(0, 4.4, -L / 2, 5, 1, L - 8, C.steel, false, false);
  for (let z = -8; z > -L + 6; z -= 9) m.box(0, 0, z, 8.6, 8.6, 1.6, C.gunmetal, false, false);
  m.box(4.3, 0, -L * 0.5, 0.5, 2, L * 0.5, C.red, false, false);
  m.box(-4.3, 0, -L * 0.5, 0.5, 2, L * 0.5, C.red, false, false);
  m.box(0, -6, -L * 0.42, 3, 3, L * 0.6, C.steel, false, false);
  m.box(0, 0, -L, 11, 11, 9, C.graphite);
  return m;
}
export function rigArmFore(): VoxModel {
  const m = new VoxModel(), L = RIG.arm.fore;
  m.box(0, 0, -L / 2, 6, 6, L, C.steel);
  m.box(0, 3.4, -L / 2, 3, 1, L - 10, C.gunmetal, false, false);
  m.box(0, -4.6, -L * 0.5, 2.4, 2.4, L * 0.7, C.white, false, false);
  // the yoke that holds the drum
  m.sym(9.5, 0, -L, 3, 8, 14, C.graphite, false, false);
  m.box(0, 5, -L + 5, 22, 3, 4, C.graphite, false, false);
  return m;
}
export function rigGrinder(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 15, 11, 11, C.gunmetal);
  m.box(0, 0, 0, 15.6, 5, 5, C.red, true, false);
  for (const x of [-5, 0, 5]) {
    m.box(x, 7.5, 0, 3, 5, 3, C.steel, false, false); m.box(x, -7.5, 0, 3, 5, 3, C.steel, false, false);
    m.box(x + 2.5, 0, 7.5, 3, 3, 5, C.steel, false, false); m.box(x - 2.5, 0, -7.5, 3, 3, 5, C.steel, false, false);
  }
  return m;
}

// Armour shutters round the command core.
export function rigShield(): VoxModel {
  const m = new VoxModel();
  const z = RIG.core.z, L = RIG.core.lift, y = 75 + L;
  m.box(0, y, z + 17, 34, 36, 2.6, C.white); m.box(0, y, z - 17, 34, 36, 2.6, C.white);
  m.box(17, y, z, 2.6, 36, 34, C.steel); m.box(-17, y, z, 2.6, 36, 34, C.steel);
  m.box(0, 93.6 + L, z, 37, 2.6, 37, C.gunmetal);
  for (const s of [-1, 1]) {
    m.box(0, y + 7, z + s * 18.5, 26, 2.4, 0.8, C.red, false, false);
    m.box(0, y - 8, z + s * 18.5, 26, 4, 0.8, C.gunmetal, false, false);
    for (const x of [-9, -3, 3, 9]) m.box(x, y - 8, z + s * 18.6, 2.4, 2.4, 0.8, C.graphite, false, false);
    m.box(0, y - 1, z + s * 18.5, 0.8, 10, 0.8, C.gunmetal, false, false);
    m.box(s * 18.5, y + 4, z, 0.8, 8, 14, C.white, false, false);
    m.box(s * 18.5, y - 9, z + 6, 0.8, 6, 10, C.gunmetal, false, false);
  }
  m.box(0, 95.2 + L, z, 14, 0.8, 14, C.red, false, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 15, 97 + L, z + sz * 15, 2.4, 5, 2.4, C.steel, false, false);
  return m;
}

// A boulder lying in the rig's path, for the treads to crush. About 1 unit across; scaled when placed.
export function boulder(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0.45, 0, 1, 0.9, 0.9, C.rust2, false, false);
  m.box(0.1, 0.8, -0.1, 0.6, 0.5, 0.6, C.desert, false, false);
  m.box(-0.35, 0.3, 0.3, 0.6, 0.6, 0.5, C.rust, false, false);
  return m;
}

// ---- the dress: finer work laid over the hull. None of it can be struck. -------------------------------
// White slab armour along the flanks, trim and window bars on the bridge, aerials, rails and ladders that
// show how big it is, and the seams, bolts and stripes of a machine built to an order.
export function rigDress(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  for (const sx of [1, -1]) {
    for (const [z, len] of [[-66, 22], [-42, 22], [-18, 22], [4, 18]]) {
      B(sx * 62.7, 41, z, 1.2, 15, len - 1, C.white);
      B(sx * 63.2, 35, z, 0.6, 2.4, len - 1, C.steel);
      for (const dy of [-3.4, 5.6]) for (const dz of [-len / 2 + 2, len / 2 - 2]) B(sx * 63.4, 41 + dy, z + dz, 0.4, 1.2, 1.2, C.gunmetal);
    }
    const pz = sx > 0 ? -18 : 4;
    B(sx * 63.5, 42.4, pz, 0.5, 9, 12, C.graphite);
    for (const dz of [-3, 0, 3]) B(sx * 63.9, 42.4, pz + dz, 0.4, 6, 1.6, dz === 0 ? C.red : C.white);
  }
  // the bridge: trim, a red band under the windows, window bars, a rail and the triangle on the roof
  B(20, 98.4, 29.5, 52, 1.2, 1.2, C.gunmetal); B(20, 86.2, 29.5, 52, 1.2, 1.2, C.gunmetal); B(46.4, 98.4, 52, 1.2, 1.2, 44, C.gunmetal); B(-6.4, 92, 52, 1.2, 12, 44, C.steel);
  B(20, 87.6, 29.6, 52, 1.4, 0.6, C.red); B(46.5, 87.6, 52, 0.6, 1.4, 44, C.red);
  for (let k = -3; k <= 3; k++) { B(20 + k * 6, 92, 28.9, 0.8, 5, 0.6, C.shadow); if (Math.abs(k) < 3) B(20 + k * 6, 76, 34.7, 0.8, 5, 0.6, C.shadow); }
  B(20, 102.6, 31, 40, 0.5, 0.5, C.steel); for (let k = -2; k <= 2; k++) B(20 + k * 10, 101.8, 31, 0.5, 2, 0.5, C.steel);
  for (let r = 0; r < RIG_EMBLEM.length; r++) for (let c = 0; c < 7; c++) if (RIG_EMBLEM[r][c] === '1') B(20 + (3 - c) * 2, 101.2, 60 - r * 2.2, 2, 0.4, 2.2, C.white); // for whoever flies over
  // aerials on the bridge, and the tall mast at the stern that carries the scanner
  for (const [x, z, h] of [[14, 66, 22], [40, 44, 18], [8, 40, 12]]) { B(x, 101 + h / 2, z, 1, h, 1, C.steel); B(x, 101 + h * 0.7, z, 5, 0.6, 0.6, C.steel); }
  B(14, 114, 66, 0.6, 0.6, 8, C.steel); B(40, 112, 44, 0.6, 0.6, 6, C.steel);
  B(-24, 97, 90, 1.6, 62, 1.6, C.graphite); for (const y of [84, 100, 114]) B(-24, y, 90, 2.4, 1.2, 2.4, C.steel);
  // rungs up the tower's ladder, a rail across the top of the casemate
  for (let k = 0; k < 11; k++) B(-3.5, 52 + k * 3.2, 50, 0.6, 0.6, 3.6, C.steel);
  B(0, 97.6, -70.6, 44, 0.5, 0.5, C.steel); for (let k = -2; k <= 2; k++) B(k * 10.5, 96, -70.6, 0.5, 3, 0.5, C.steel);
  // the casemate's face: seams and bolts on the two slabs, cooling slots low down
  for (const x of [-30, 30]) B(x, 79, -84.2, 0.8, 12, 0.6, C.gunmetal);
  for (const x of [-38, -26, 26, 38]) for (const y of [75.4, 82.6]) B(x, y, -84.2, 1.2, 1.2, 0.6, C.gunmetal);
  B(0, 57.6, -84.2, 72, 0.8, 0.6, C.gunmetal); B(0, 53.4, -84.2, 72, 0.8, 0.6, C.gunmetal);
  for (const x of [-38, -19, 0, 19, 38]) B(x, 55.5, -84.2, 1.2, 1.2, 0.6, C.gunmetal);
  for (const x of [-31, 31]) B(x, 55.5, -84.3, 8, 1.6, 0.6, C.red);
  // the hood of the gun bay: a red leading edge, seams and rows of bolts
  B(0, 51.2, -117.5, 108, 0.5, 3, C.red);
  for (const x of [-29, 29]) B(x, 51.2, -98, 0.8, 0.5, 34, C.gunmetal);
  B(0, 51.2, -92, 116, 0.5, 0.8, C.gunmetal);
  for (const x of [-52, -40, -18, -6, 6, 18, 40, 52]) for (const z of [-112, -86]) B(x, 51.3, z, 1.4, 0.6, 1.4, C.gunmetal);
  B(0, 51.3, -104, 14, 0.6, 10, C.steel); B(0, 51.7, -104, 8, 0.5, 5, C.gunmetal); // a hatch over the cannon's breech
  // grab rails and steps up each bay wall
  for (const sx of [1, -1]) for (let k = 0; k < 4; k++) B(sx * 66.6, 30 + k * 4, -86, 0.6, 0.6, 3.6, C.steel);
  return m;
}
// What of it is lit: crew lamps along the rails and the ladder, lamps on the aerials, cold light under the roof hatches.
export function rigDressGlow(): VoxModel {
  const m = new VoxModel(), G = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, true, false);
  for (let k = -2; k <= 2; k++) G(k * 10.5, 98.2, -70.6, 1, 1, 1, C.white);
  for (let k = -2; k <= 2; k += 2) G(20 + k * 10, 103.2, 31, 1, 1, 1, C.white);
  G(-3.9, 88.6, 50, 0.8, 1.2, 1.2, C.cyan); G(14, 124, 66, 1.6, 1.6, 1.6, C.red); G(40, 120, 44, 1.4, 1.4, 1.4, C.cyan); G(8, 114, 40, 1.2, 1.2, 1.2, C.red);
  m.sym(27.5, 91.2, -62, 6, 0.5, 22, C.cyan, true, false); m.sym(27.5, 91.4, -62, 2.4, 0.5, 16, C.white, true, false);
  return m;
}
// The scanner at the top of the stern mast, round the mast: two panels on a bar that sweeps from side to side.
// (The name is from when a flag flew here.)
export function rigPennant(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0.6, 0, 2.4, 2.4, 2.4, C.steel, false, false);
  m.box(0, -2, 0, 24, 1.2, 1.2, C.steel, false, false);
  for (const sx of [-1, 1]) { m.box(sx * 8.5, -6, 0, 7, 8, 1, C.white, false, false); m.box(sx * 8.5, -6, -0.7, 5, 6, 0.5, C.gunmetal, false, false); m.box(sx * 8.5, -6, -1.4, 0.8, 0.8, 1.6, C.red, false, false); }
  m.box(0, -5, 0, 3, 6, 2.4, C.graphite, false, false);
  m.box(0, 3, 0, 1.2, 2.4, 1.2, C.red, true, false);
  return m;
}
// A shutter that slides down over one half of the sensor slit.
export function rigLid(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 38, 11, 0.8, C.gunmetal, false, false); m.box(0, -5, -0.5, 38, 1, 0.6, C.steel, false, false); for (const x of [-12, 0, 12]) m.box(x, 0, -0.5, 0.6, 9, 0.4, C.graphite, false, false); return m; }
// A hatch on the casemate's roof, round the edge it hinges on: it lifts once the turrets are gone, to let the heat out.
export function rigCrownPlate(sx: number): VoxModel { const m = new VoxModel(); m.box(-sx * 4.6, 0.7, 0, 9.2, 1.4, 26, C.white, false, false); m.box(-sx * 8.8, 0.9, 0, 1, 1.8, 26, C.steel, false, false); for (const z of [-9, -3, 3, 9]) m.box(-sx * 4.6, 1.6, z, 6, 0.5, 1.4, C.gunmetal, false, false); return m; }
// One of four clamps that hold the cage over the core, round its foot: they fold away when the shutters drop.
export function rigClaw(sx: number, sz: number): VoxModel { const m = new VoxModel(); m.box(0, 16, 0, 3, 32, 3, C.steel, false, false); m.box(-sx * 2.6, 31, -sz * 2.6, 7, 3, 7, C.white, false, false); m.box(0, 8, 0, 3.6, 3, 3.6, C.red, false, false); m.box(0, 1, 0, 6, 2, 6, C.gunmetal, false, false); return m; }
// A radiator vane: five of them rise out of the casemate's roof when the rig runs red hot.
export function rigFin(): VoxModel { const m = new VoxModel(); m.box(0, 8, 0, 3, 16, 7, C.white, false, false); m.box(0, 15.4, 0, 3.6, 1.6, 7.6, C.graphite, false, false); for (const y of [3, 7, 11]) m.box(0, y, 0, 3.4, 0.8, 7.4, C.steel, false, false); m.box(0, 7, -3.7, 1.4, 12, 0.6, C.red, true, false); return m; }
export function rigCap(): VoxModel { const m = new VoxModel(); m.box(0, 0.7, -5, 10, 1.4, 10, C.steel, false, false); m.box(0, 1.6, -9, 4, 0.8, 2, C.gunmetal, false, false); return m; }
// Cracks that open and glow as its armour goes: 0 below two thirds, 1 below four tenths, 2 near the end.
export function rigCracks(i: number): VoxModel {
  const m = new VoxModel(), K = (x: number, y: number, z: number, w: number, h: number, d: number, col: number = C.magma) => m.box(x, y, z, w, h, d, col, true, false);
  if (i === 0) { K(-30, 46, -120.2, 14, 1.2, 0.6); K(-24, 48.4, -120.2, 1.2, 4, 0.6, C.orange); K(63.5, 44, -40, 0.6, 1.2, 12); K(63.5, 41, -35, 0.6, 6, 1.2, C.orange); K(-63.5, 38, -62, 0.6, 1.2, 10); K(-63.5, 41, -66, 0.6, 5, 1.2, C.orange); }
  else if (i === 1) { K(32, 80, -84.4, 10, 1.2, 0.6, C.orange); K(36, 77, -84.4, 1.2, 6, 0.6); K(42.8, 68, -66, 0.6, 12, 1.2); K(42.8, 72, -62, 0.6, 1.2, 8, C.orange); K(-16, 60, 95.2, 1.2, 10, 0.6); K(-11, 64, 95.2, 9, 1.2, 0.6, C.orange); }
  else { K(-28, 79, -84.4, 1.4, 8, 0.6, C.yellow); K(-33, 82, -84.4, 9, 1.4, 0.6, C.yellow); K(44, 47, -120.2, 1.4, 6, 0.6, C.yellow); K(-63.5, 44, -6, 0.6, 1.4, 14, C.yellow); K(63.5, 46, -62, 0.6, 5, 1.4, C.yellow); }
  return m;
}
// The rig's two turrets in its own colours, in place of the Dust Jackal ones: the same shapes and sizes.
export function rigTurretBase(): VoxModel {
  const m = new VoxModel();
  m.box(0, 1, 0, 7, 2, 7, C.graphite);
  m.box(0, 3, 0, 4, 2, 4, C.gunmetal);
  m.sym(3, 2.5, 3, 1, 1, 1, C.steel);
  m.sym(3, 2.5, -3, 1, 1, 1, C.steel);
  return m;
}
export function rigTurretHead(): VoxModel {
  const m = new VoxModel();
  m.box(0, 1.5, 0, 5, 3, 5, C.white);
  m.box(0, 3.2, -0.6, 3, 0.6, 3, C.steel);
  m.sym(2.55, 1.5, 0, 0.3, 0.8, 4, C.red);
  m.sym(1.4, 1.5, 4, 1, 1, 4.4, C.graphite);
  m.sym(1.4, 1.5, 6.3, 0.7, 0.7, 0.5, C.red, true);
  m.box(0, 1.5, 2.6, 1.6, 1.6, 0.5, C.cyan, true);
  m.box(0, 1.2, -3, 2.4, 2, 1.2, C.shadow);
  return m;
}
// Signs of how big it is: small sentry drones that circle over it.
export function rigBird(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 2.2, 1.2, 2.2, C.white, false, false); m.sym(2.4, 0, 0, 2.6, 0.5, 0.8, C.steel, false, false); m.sym(4, 0, 0, 1.4, 1, 3.2, C.white, false, false); m.box(0, -0.7, 0, 1, 0.5, 1, C.red, true, false); return m; }
