import { C } from '../palette';
import { VoxModel } from '../render/voxel';
import { JACKAL_MARK } from './models';

// Scrap-Hauler Command Rig. There is no concept sheet for it in the art pack; this is an
// original design from the build brief ("an enormous armoured industrial vehicle or command
// platform") in the Dust Jackal style: sand, rust and gunmetal, patched and asymmetric.
// Everything is relative to the rig's origin on the arena floor. The ram faces -z, toward
// the canyon the player arrives from.
export const RIG = {
  deck: 50,
  turret: { x: 78, y: 50, z: -8 },
  core: { y: 74, z: 6 },
  shield: { half: 19, y0: 56, y1: 94, drop: 38 },
  mouth: { y: 30, z: -110 },
  jaw: { y: 19, z: -84 },
  stack: { x: 40, y: 106, z: 86 },
  rack: { y: 74, z: 84 },
  radar: { x: 8, y: 101, z: 42 },
  crane: { x: -40, y: 50, z: 48 },
};

export function rigHull(): VoxModel {
  const m = new VoxModel();
  // four track pods with road wheels
  for (const z of [-56, 50]) {
    m.sym(68, 11, z, 28, 22, 76, C.graphite);
    m.sym(68, 23, z, 30, 2, 70, C.rustDeep, false, false);
    for (let k = -30; k <= 30; k += 10) m.sym(68, 24.6, z + k, 31, 1.4, 4, C.shadow, false, false);
    m.sym(68, 6, z - 38.6, 28, 12, 1.6, C.rustDeep, false, false);
    m.sym(68, 6, z + 38.6, 28, 12, 1.6, C.rustDeep, false, false);
    for (const k of [-24, 0, 24]) {
      m.sym(82.4, 9, z + k, 1.6, 14, 14, C.shadow, false, false);
      m.sym(83.2, 9, z + k, 1.2, 6, 6, C.steel, false, false);
    }
    m.sym(82.6, 19.5, z, 1.4, 3, 72, C.rust, false, false);
  }
  m.sym(66, 14, -3, 18, 12, 32, C.gunmetal);
  // chassis, hull and deck
  m.box(0, 23, -2, 112, 18, 180, C.graphite);
  m.box(0, 41, 2, 124, 18, 164, C.rust2);
  m.box(0, 49.4, 2, 116, 1.2, 156, C.gunmetal, false, false);
  // skirt armour over the chassis
  for (const [z, len, col] of [[-70, 30, C.rust], [-30, 34, C.desert], [12, 30, C.rust], [52, 36, C.rustDeep]] as [number, number, number][]) m.sym(57.2, 24, z, 2, 14, len, col, false, false);
  // patched plating, different on each side
  for (const [z, y, d, h, col] of [[-60, 41, 26, 12, C.sand], [-28, 43, 18, 8, C.darkred], [34, 40, 22, 10, C.desert2], [64, 42, 20, 12, C.rustDeep]] as number[][]) m.box(62.6, y, z, 1.6, h, d, col, false, false);
  for (const [z, y, d, h, col] of [[-52, 41, 20, 10, C.desert2], [30, 42, 28, 12, C.rustDeep], [58, 40, 18, 8, C.sand], [-70, 43, 12, 8, C.darkred]] as number[][]) m.box(-62.6, y, z, 1.6, h, d, col, false, false);
  for (let i = 0; i < 10; i++) m.box(-54 + i * 12, 47, -80.6, 6, 4, 1.4, i % 2 ? C.graphite : C.amber, false, false);

  // ram head: mouth housing, upper lip with teeth, cheek plates
  m.box(0, 31, -94, 108, 28, 24, C.graphite);
  m.box(0, 29, -106.4, 80, 20, 1.2, C.shadow, false, false);
  m.box(0, 47, -100, 116, 8, 40, C.rustDeep);
  for (let i = 0; i < 9; i++) m.box(-50 + i * 12.5, 39.5, -117, 6, 9, 6, C.steel, false, false);
  for (let i = 0; i < 9; i++) m.box(-52 + i * 13, 51.6, -117, 6.5, 1.4, 5.2, i % 2 ? C.graphite : C.amber, false, false);
  m.sym(60, 30, -98, 10, 34, 34, C.rust);
  m.sym(65.6, 32, -98, 1.4, 14, 20, C.sand, false, false);
  m.sym(60, 48.5, -98, 12, 3, 36, C.gunmetal, false, false);

  // forward bridge: the rig's face, eye sockets under a heavy brow
  m.box(0, 61, -58, 70, 22, 30, C.gunmetal);
  m.box(0, 73.5, -60, 78, 3, 36, C.rust);
  m.sym(19, 69.5, -74.6, 26, 5, 3.2, C.rustDeep, false, false);
  m.sym(19, 63, -73.5, 22, 8, 1, C.shadow, false, false);
  m.box(0, 59, -74, 8, 16, 3, C.rust2, false, false);
  m.sym(35.6, 62, -58, 1.2, 6, 18, C.shadow, false, false);
  m.box(0, 56, -36, 40, 12, 16, C.graphite);
  // the Jackal mark, painted large on the bridge roof
  for (let r = 0; r < JACKAL_MARK.length; r++) for (let c = 0; c < 7; c++) {
    if (JACKAL_MARK[r][c] === '1') m.box((3 - c) * 5, 75.2, -47 - r * 4.6, 5, 0.6, 4.6, C.pale, false, false);
  }

  // command tower, set to one side
  m.box(20, 68, 54, 44, 36, 36, C.graphite);
  m.box(20, 76, 35.4, 36, 7, 1, C.shadow, false, false);
  m.box(20, 92, 52, 52, 12, 44, C.rust);
  m.box(20, 92, 29.6, 46, 7, 1, C.shadow, false, false);
  m.box(20, 99.5, 52, 40, 3, 32, C.gunmetal);
  m.box(30, 103, 60, 10, 4, 10, C.graphite, false, false);
  m.box(34, 116, 62, 2, 30, 2, C.steel, false, false);
  m.box(34, 122, 62, 12, 1.4, 1.4, C.steel, false, false);
  m.box(-2.8, 68, 50, 1, 36, 4, C.steel, false, false);
  m.box(46.4, 92, 52, 1, 5, 30, C.shadow, false, false);
  // banner with the pale mark on the tower's outer wall
  m.box(42.6, 68, 54, 1, 24, 18, C.red, false, false);
  m.box(42.7, 79, 54, 1.2, 2, 19, C.darkred, false, false);
  for (let r = 0; r < JACKAL_MARK.length; r++) for (let c = 0; c < 7; c++) {
    if (JACKAL_MARK[r][c] === '1') m.box(43.3, 75 - r * 2.6, 54 + (c - 3) * 1.8, 0.8, 2.6, 1.8, C.pale, false, false);
  }

  // engine block, missile rack and exhaust stacks at the stern
  m.box(0, 58, 84, 56, 16, 20, C.gunmetal);
  m.box(0, 58, 94.4, 44, 10, 1.2, C.shadow, false, false);
  m.sym(22, 68.5, 84, 5, 5, 22, C.steel, false, false);
  m.box(0, 69, 84, 26, 6, 14, C.graphite);
  for (const i of [-1, 0, 1]) for (const j of [-1, 1]) m.box(i * 8, 72.6, 84 + j * 3.5, 4, 1.2, 4, C.red, false, false);
  m.sym(40, 76, 86, 13, 52, 13, C.rustDeep);
  m.sym(40, 66, 86, 15, 3, 15, C.graphite, false, false);
  m.sym(40, 90, 86, 15, 3, 15, C.graphite, false, false);
  m.sym(40, 103, 86, 16, 3, 16, C.gunmetal, false, false);
  m.box(0, 26, 90.6, 100, 14, 2, C.rustDeep, false, false);
  m.box(0, 20, 94, 12, 6, 8, C.steel, false, false);

  // cargo, scrap, pipes
  m.box(-50, 56, 66, 18, 12, 14, C.desert);
  m.box(-22, 55, 64, 16, 10, 18, C.darkred);
  m.box(-22, 60.6, 64, 18, 1.2, 20, C.orange, false, false);
  m.box(-18, 53, 30, 12, 6, 10, C.steel, false, false);
  m.box(-12, 52, 40, 8, 4, 8, C.rust, false, false);
  m.box(-26, 52.5, 22, 6, 5, 6, C.desert2, false, false);
  m.box(52, 53, 34, 6, 6, 44, C.steel, false, false);
  m.box(52, 57, 20, 8, 3, 8, C.gunmetal, false, false);
  m.box(-48, 53, -50, 14, 6, 20, C.desert2, false, false);
  m.box(-48, 56.6, -50, 16, 1.2, 22, C.orange, false, false);
  // railings
  for (const z of [22, 42, 62, 80]) m.sym(57, 54, z, 1.2, 8, 1.2, C.steel, false, false);
  m.sym(57, 57.6, 51, 1, 1, 60, C.steel, false, false);
  for (const z of [-76, -56, -36]) m.sym(57, 54, z, 1.2, 8, 1.2, C.steel, false, false);
  m.sym(57, 57.6, -56, 1, 1, 42, C.steel, false, false);
  // banner masts at the stern
  m.sym(58, 70, 70, 1.6, 40, 1.6, C.graphite, false, false);
  m.sym(64, 83, 70, 10, 14, 1, C.red, false, false);
  m.sym(64, 75.4, 70, 10, 1.4, 1.2, C.darkred, false, false);
  // work lamps in Jackal teal
  m.sym(60, 51.6, -78, 2.4, 3, 2.4, C.teal, true, false);
  m.sym(60, 51.6, 82, 2.4, 3, 2.4, C.teal, true, false);
  m.box(52, 59.6, 20, 3, 2.4, 3, C.teal, true, false);
  return m;
}

// One turret sponson (sx = 1 or -1). A part of its own so it can flash when its turret is hit.
export function rigSponson(sx: number): VoxModel {
  const m = new VoxModel();
  m.box(sx * 72, 30, -8, 10, 20, 12, C.graphite);
  m.box(sx * 78, 44, -8, 34, 8, 36, C.gunmetal);
  m.box(sx * 78, 49, -8, 22, 2, 22, C.steel, false, false);
  m.box(sx * 95.6, 44, -8, 1.4, 4, 30, C.amber, false, false);
  m.box(sx * 78, 44, -26.6, 20, 4, 1.4, C.darkred, false, false);
  return m;
}

// Reactor plinth and core cage. A part of its own so it can flash when the core is hit.
export function rigPlinth(): VoxModel {
  const m = new VoxModel();
  m.box(0, 53, 6, 46, 6, 46, C.graphite);
  m.box(0, 56.5, 6, 40, 1, 40, C.steel, false, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 21, 75, 6 + sz * 21, 3, 38, 3, C.rustDeep, false, false);
  for (const s of [-1, 1]) { m.box(0, 95, 6 + s * 21, 45, 3, 3, C.rustDeep, false, false); m.box(s * 21, 95, 6, 3, 3, 45, C.rustDeep, false, false); }
  m.sym(27, 52.5, 6, 5, 5, 30, C.steel, false, false);
  m.box(0, 51.5, -22, 6, 3, 12, C.shadow, false, false);
  m.box(10, 51.5, 32, 5, 3, 10, C.shadow, false, false);
  return m;
}

// Everything that glows once the rig wakes: eyes, furnace mouth, windows, stacks, engines.
export function rigLights(): VoxModel {
  const m = new VoxModel();
  m.sym(19, 63, -74.1, 20, 6, 1, C.amber, true, false);
  m.sym(16, 63, -74.7, 7, 6, 0.8, C.magma, true, false);
  m.box(0, 28, -107.1, 64, 11, 1, C.magma, true, false);
  m.box(0, 27, -107.7, 42, 6, 0.8, C.amber, true, false);
  m.box(20, 76, 34.9, 34, 5, 0.8, C.amber, true, false);
  m.box(20, 92, 29.1, 44, 5, 0.8, C.amber, true, false);
  m.box(46.9, 92, 52, 0.8, 3.5, 28, C.amber, true, false);
  m.sym(36.1, 62, -58, 0.8, 4, 16, C.amber, true, false);
  m.sym(40, 104.9, 86, 9, 1, 9, C.orange, true, false);
  m.sym(12, 58, 95.2, 7, 8, 0.8, C.magma, true, false);
  m.sym(27.4, 52.5, 6, 0.8, 2, 26, C.orange, true, false);
  return m;
}

// Warning beacons; they blink.
export function rigBeacons(): VoxModel {
  const m = new VoxModel();
  m.box(34, 132.5, 62, 3, 3, 3, C.red, true, false);
  m.sym(93, 49.5, -24, 3, 3, 3, C.red, true, false);
  m.sym(55, 53, -116, 3, 3, 3, C.red, true, false);
  m.sym(58, 91.5, 70, 2.4, 2.4, 2.4, C.red, true, false);
  return m;
}

// Lower jaw, hinged at the back. Local to the hinge; it reaches forward along -z.
export function rigJaw(): VoxModel {
  const m = new VoxModel();
  m.box(0, -3, -20, 96, 8, 44, C.graphite);
  m.box(0, -1, -43, 100, 12, 6, C.rustDeep);
  for (let i = 0; i < 8; i++) m.box(-43.75 + i * 12.5, 7.5, -41, 6, 9, 6, C.steel, false, false);
  for (const x of [-30, 0, 30]) m.box(x, -1, -46.2, 16, 4, 0.8, C.amber, false, false);
  m.sym(40, 4, -8, 5, 5, 14, C.steel, false, false);
  m.box(0, 1.4, -20, 70, 1, 34, C.shadow, false, false);
  return m;
}

// Radar dish. Local to its post.
export function rigRadar(): VoxModel {
  const m = new VoxModel();
  m.box(0, 3, 0, 2, 6, 2, C.steel, false, false);
  m.box(0, 10, 0, 18, 9, 2, C.steel, false, false);
  m.box(0, 10, -1.3, 13, 6, 1, C.gunmetal, false, false);
  m.box(0, 10, -4, 1.4, 1.4, 6, C.amber, false, false);
  return m;
}

// Scrap crane. Local to its pedestal; the boom reaches forward along -z.
export function rigCrane(): VoxModel {
  const m = new VoxModel();
  m.box(0, 6, 0, 16, 12, 16, C.rust);
  m.box(0, 17, 0, 14, 10, 14, C.desert2);
  m.box(0, 18, -7.3, 10, 4, 0.8, C.amber, true, false);
  m.box(0, 22, 12, 12, 10, 10, C.graphite);
  m.box(0, 25, -14, 6, 6, 30, C.desert2);
  m.box(0, 31, -40, 5, 5, 30, C.sand);
  m.box(0, 35.5, -62, 4, 4, 18, C.desert2);
  m.box(0, 24, -68, 1.2, 20, 1.2, C.steel, false, false);
  m.box(0, 13, -68, 10, 4, 10, C.graphite);
  m.box(0, 8.5, -68, 8, 6, 8, C.orange);
  m.box(2.5, 6.5, -65, 5, 4, 9, C.steel);
  m.box(0, 28.4, 0, 3, 2.4, 3, C.teal, true, false);
  return m;
}

// Armour shutters round the command core.
export function rigShield(): VoxModel {
  const m = new VoxModel();
  const z = RIG.core.z, y = 75;
  m.box(0, y, z + 17, 34, 36, 2.6, C.rust); m.box(0, y, z - 17, 34, 36, 2.6, C.rust);
  m.box(17, y, z, 2.6, 36, 34, C.desert2); m.box(-17, y, z, 2.6, 36, 34, C.desert2);
  m.box(0, 93.6, z, 37, 2.6, 37, C.gunmetal);
  for (const s of [-1, 1]) {
    m.box(0, y + 6, z + s * 18.5, 16, 5, 0.8, C.darkred, false, false);
    m.box(0, y - 8, z + s * 18.5, 26, 3, 0.8, C.amber, false, false);
    for (const x of [-9, 0, 9]) m.box(x, y - 8, z + s * 18.6, 4, 3.2, 0.8, C.graphite, false, false);
    m.box(s * 18.5, y + 4, z, 0.8, 8, 14, C.sand, false, false);
    m.box(s * 18.5, y - 9, z + 6, 0.8, 6, 10, C.rustDeep, false, false);
  }
  m.box(0, 95.2, z, 14, 0.8, 14, C.darkred, false, false);
  return m;
}
