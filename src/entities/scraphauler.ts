import { C } from '../palette';
import { VoxModel } from '../render/voxel';
import { JACKAL_MARK } from './models';

// Scrap-Hauler Command Rig. There is no concept sheet for it in the art pack; this is an
// original design from the build brief ("an enormous armoured industrial vehicle or command
// platform") in the Dust Jackal style: sand, rust and gunmetal, patched and asymmetric.
// Everything is in model units relative to the rig's origin on the arena floor, and is drawn
// RIG_SCALE times bigger. The skull faces -z, toward the canyon the player arrives from.
export const RIG_SCALE = 1.35;
export const RIG = {
  deck: 50,
  turret: { x: 78, y: 50, z: -8 },
  // the command core stands on a reactor column, clear above the skull so it can be hit from the front
  core: { y: 100, z: 6, lift: 26 },
  shield: { half: 19, y0: 82, y1: 120, drop: 36 },
  mouth: { y: 30, z: -110 },
  jaw: { y: 19, z: -84 },
  stacks: [{ x: 40, y: 106, z: 86 }, { x: -40, y: 106, z: 86 }, { x: 54, y: 84, z: 86 }, { x: -54, y: 84, z: 86 }],
  rack: { y: 74, z: 84 },
  radar: { x: 8, y: 101, z: 42 },
  crane: { x: -40, y: 50, z: 48 },
  eye: { x: 21, y: 67, z: -78.9, rx: 6.5, ry: 2.6 }, // socket centre and how far the eye can wander
  arm: { x: 56, y: 60, z: -30, boom: 44, fore: 44 },
  pod: { x: 68, half: 14, zs: [-56, 50], len: 76 },
  plates: [{ x: 63.4, y: 41, z: 44 }, { x: -63.4, y: 41, z: 44 }, { x: 0, y: 58, z: 95.8 }, { x: 0, y: 79.5, z: -84.9 }],
  // where fires take hold as the rig is shot to pieces
  fires: [{ x: 62, y: 46, z: 40 }, { x: -62, y: 46, z: 50 }, { x: 10, y: 66, z: 94 }, { x: -6, y: 86, z: -80 }, { x: 20, y: 100, z: 50 }, { x: -44, y: 54, z: 10 }, { x: 40, y: 54, z: -60 }, { x: -30, y: 60, z: 78 }],
};

// 0.21 (M4, a suggestion): the white triangle from the rig's painting, point down.
export const RIG_EMBLEM = ['1111111', '1000001', '0101010', '0100010', '0010100', '0001000'];
// Rixa's own mark: crossed blades over a fang. 1 = painted cell.
export const RIXA_MARK = ['1000001', '0100010', '0010100', '0001000', '0010100', '0101010', '1001001'];

// A banner torn to ribbons: strips of different lengths hanging from a bar along z.
function tornBannerZ(m: VoxModel, x: number, top: number, z: number, lens: number[], w = 3): void {
  const z0 = z - (lens.length * w) / 2 + w / 2;
  lens.forEach((l, i) => m.box(x, top - l / 2, z0 + i * w, 1, l, w, i % 3 === 1 ? C.darkred : C.red, false, false));
  m.box(x, top + 0.6, z, 1.4, 1.6, lens.length * w + 2, C.rustDeep, false, false);
}
// The same, hanging from a bar along x.
function tornBannerX(m: VoxModel, x: number, top: number, z: number, lens: number[], w = 3): void {
  const x0 = x - (lens.length * w) / 2 + w / 2;
  lens.forEach((l, i) => m.box(x0 + i * w, top - l / 2, z, w, l, 1, i % 3 === 1 ? C.darkred : C.red, false, false));
  m.box(x, top + 0.6, z, lens.length * w + 2, 1.6, 1.4, C.rustDeep, false, false);
}

export function rigHull(): VoxModel {
  const m = new VoxModel();
  // four track pods with road wheels (the cleats are a part of their own, so they can run)
  for (const z of RIG.pod.zs) {
    m.sym(68, 11, z, 28, 22, 76, C.graphite);
    m.sym(68, 23, z, 30, 2, 70, C.rustDeep, false, false);
    m.sym(68, 6, z - 38.6, 28, 12, 1.6, C.rustDeep, false, false);
    m.sym(68, 6, z + 38.6, 28, 12, 1.6, C.rustDeep, false, false);
    for (const k of [-24, 0, 24]) {
      m.sym(82.4, 9, z + k, 1.6, 14, 14, C.shadow, false, false);
      m.sym(83.2, 9, z + k, 1.2, 6, 6, C.steel, false, false);
    }
    m.sym(82.6, 19.5, z, 1.4, 3, 72, C.rust, false, false);
    // mud guards with spikes over the leading end
    m.sym(68, 25.5, z - 36, 32, 3, 8, C.gunmetal, false, false);
    for (const dx of [-10, 0, 10]) m.sym(68 + dx, 21, z - 41, 3, 6, 4, C.steel, false, false);
  }
  m.sym(66, 14, -3, 18, 12, 32, C.gunmetal);
  // chassis, hull and deck
  m.box(0, 23, -2, 112, 18, 180, C.graphite);
  m.box(0, 41, 2, 124, 18, 164, C.rust2);
  m.box(0, 49.4, 2, 116, 1.2, 156, C.gunmetal, false, false);
  // skirt armour over the chassis
  for (const [z, len, col] of [[-70, 30, C.rust], [-30, 34, C.desert], [12, 30, C.rust], [52, 36, C.rustDeep]] as [number, number, number][]) m.sym(57.2, 24, z, 2, 14, len, col, false, false);
  // patched plating forward of the big side plates, different on each side
  // (0.21: grey slabs from the painting now stand here, in rigDress(); one old patch is left showing each side)
  m.box(62.5, 44, -76, 1.2, 7, 8, C.darkred, false, false); m.box(-62.5, 38, 14, 1.2, 8, 6, C.sand, false, false);
  // what the big side plates hide: a dark bay of pipes, a flywheel and hot wiring
  for (const sx of [1, -1]) {
    m.box(sx * 62.3, 41, 44, 0.8, 14, 58, C.shadow, false, false);
    m.box(sx * 62.9, 45, 44, 1, 2, 54, C.steel, false, false);
    m.box(sx * 62.9, 37.5, 34, 1, 2, 32, C.rust, false, false);
    m.box(sx * 63, 41, 24, 1.4, 9, 9, C.gunmetal, false, false);
    m.box(sx * 63.5, 41, 24, 0.8, 3, 3, C.amber, true, false);
    m.box(sx * 62.9, 40.5, 58, 0.8, 4, 9, C.orange, true, false);
    m.box(sx * 62.9, 36, 66, 0.8, 2, 5, C.magma, true, false);
    for (const z of [38, 46, 52]) m.box(sx * 62.9, 41, z, 0.9, 6, 1.4, C.graphite, false, false);
  }
  // spikes along the skirts
  for (let z = -72; z <= 78; z += 12) { m.sym(65.5, 34.6, z, 5, 2.4, 2.4, C.steel, false, false); m.sym(68.6, 34.6, z, 2, 1.4, 1.4, C.pale, false, false); }
  for (let i = 0; i < 10; i++) m.box(-54 + i * 12, 47, -80.6, 6, 4, 1.4, i % 2 ? C.graphite : C.amber, false, false);

  // ---- the skull ------------------------------------------------------------
  // muzzle: mouth housing, upper jaw and cheek plates
  m.box(0, 31, -94, 108, 28, 24, C.graphite);
  m.box(0, 29, -106.4, 80, 20, 1.2, C.shadow, false, false);
  m.box(0, 47, -100, 116, 8, 40, C.rustDeep);
  m.box(0, 42.4, -118.6, 108, 3.2, 3, C.rust, false, false);
  // jagged upper teeth, one snapped off, and a fang at each corner
  const up = [15, 9, 12, 4, 13, 8, 12, 10, 15];
  up.forEach((h, i) => m.box(-44 + i * 11, 42 - h / 2, -117, i % 2 ? 5 : 6.5, h, 5.5, h < 6 ? C.steel : i % 3 === 0 ? C.pale : C.white, false, false));
  m.sym(53, 33, -118.5, 7.5, 20, 7, C.pale, false, false);
  m.sym(53, 21.8, -118.5, 4.5, 3, 4.5, C.white, false, false);
  for (let i = 0; i < 8; i++) m.box(-49 + i * 14, 53.5, -116, 3, 6, 3, C.steel, false, false);
  m.sym(60, 30, -98, 10, 34, 34, C.rust);
  m.sym(65.6, 32, -98, 1.4, 14, 20, C.sand, false, false);
  m.sym(60, 48.5, -98, 12, 3, 36, C.gunmetal, false, false);
  for (const y of [22, 30, 38]) m.sym(67, y, -110, 5, 2.4, 2.4, C.steel, false, false);
  // kill tally scratched on the left cheek: five and a strike
  for (let i = 0; i < 5; i++) m.box(-66.4, 33, -104 + i * 3, 0.6, 7, 1, C.pale, false, false);
  m.box(-66.5, 33, -98, 0.6, 1, 15, C.pale, false, false);

  // cranium: a dark core with a face of plate bolted on, holes left for the sockets and nose
  m.box(0, 68, -61, 80, 34, 34, C.gunmetal);
  m.box(0, 88, -62, 64, 6, 32, C.rustDeep);
  m.box(0, 92.5, -60, 44, 3, 22, C.rust, false, false);
  m.sym(41, 66, -62, 3, 24, 28, C.rust, false, false);
  m.box(0, 79, -81, 81, 12, 6, C.gunmetal); // forehead
  m.box(0, 66.5, -81, 14, 13, 6, C.gunmetal); // between the eyes
  m.sym(38, 66.5, -81, 5, 13, 6, C.gunmetal);
  m.sym(22.5, 55.5, -81, 35, 9, 6, C.gunmetal); // cheeks
  m.sym(4, 58, -81, 2, 4, 6, C.gunmetal, false, false);
  m.sym(21, 67, -78.3, 28, 13, 0.6, C.navy, false, false); // sunken sockets
  m.box(0, 55.5, -78.3, 10, 9, 0.6, C.navy, false, false); // nose cavity
  m.sym(27, 53, -86, 26, 5, 6, C.rust2, false, false); // cheekbones
  m.sym(39, 58, -85, 6, 8, 4, C.rust, false, false);
  // heavy brow, drawn down toward the middle in a scowl
  m.sym(29, 80, -86.5, 24, 8, 9, C.rustDeep);
  m.sym(11, 76, -87.5, 16, 8, 11, C.rustDeep);
  m.box(0, 72.5, -88, 10, 10, 12, C.rust);
  for (const x of [14, 26, 38]) m.sym(x, 86.5, -86, 3, 6, 3, C.steel, false, false);
  // what the forehead plate hides
  m.box(0, 79.5, -84.3, 44, 10, 0.8, C.shadow, false, false);
  m.box(-10, 81.5, -84.7, 12, 1.2, 0.6, C.orange, true, false);
  m.box(8, 77.5, -84.7, 16, 1.2, 0.6, C.magma, true, false);
  for (const x of [-18, -2, 16]) m.box(x, 79.5, -84.7, 1.6, 9, 0.8, C.steel, false, false);
  // horns
  m.sym(40, 86, -60, 10, 10, 12, C.rustDeep, false, false);
  m.sym(47, 93, -60, 8, 8, 9, C.steel, false, false);
  m.sym(52, 100, -60, 5, 9, 6, C.steel, false, false);
  m.sym(55, 107.5, -60, 3, 7, 4, C.pale, false, false);
  m.box(0, 56, -36, 40, 12, 16, C.graphite);
  // the Jackal mark, painted large on the skull's crown
  for (let r = 0; r < JACKAL_MARK.length; r++) for (let c = 0; c < 7; c++) {
    if (JACKAL_MARK[r][c] === '1') m.box((3 - c) * 4.4, 94.2, -52 - r * 3.4, 4.4, 0.6, 3.4, C.pale, false, false);
  }
  // shoulders for the grinder arms
  m.sym(RIG.arm.x, 55, RIG.arm.z, 16, 10, 18, C.graphite);
  m.sym(RIG.arm.x, 59, RIG.arm.z, 12, 2, 12, C.steel, false, false);

  // command tower, set to one side
  m.box(20, 68, 54, 44, 36, 36, C.graphite);
  m.box(20, 76, 35.4, 36, 7, 1, C.shadow, false, false);
  m.box(20, 92, 52, 52, 12, 44, C.orange);
  m.box(20, 92, 29.6, 46, 7, 1, C.shadow, false, false);
  m.box(20, 99.5, 52, 40, 3, 32, C.gunmetal);
  m.box(30, 103, 60, 10, 4, 10, C.graphite, false, false);
  m.box(34, 116, 62, 2, 30, 2, C.steel, false, false);
  m.box(34, 122, 62, 12, 1.4, 1.4, C.steel, false, false);
  m.box(-2.8, 68, 50, 1, 36, 4, C.steel, false, false);
  m.box(46.4, 92, 52, 1, 5, 30, C.shadow, false, false);
  for (const z of [32, 44, 56, 68]) m.box(20, 103, z, 3, 5, 3, C.steel, false, false);
  // torn banner with Rixa's mark on the tower's outer wall
  tornBannerZ(m, 42.6, 82, 54, [24, 19, 25, 14, 22, 26, 17]);
  for (let r = 0; r < RIXA_MARK.length; r++) for (let c = 0; c < 7; c++) {
    if (RIXA_MARK[r][c] === '1') m.box(43.3, 79 - r * 1.8, 54 + (c - 3) * 2, 0.8, 1.8, 2, C.pale, false, false);
  }
  // trophies: wing panels of downed fighters bolted to the tower like a scoreboard
  for (const [z, col, tip] of [[40, C.white, C.orange], [50, C.ice, C.blue], [60, C.white, C.cyan]] as number[][]) {
    m.box(-2.6, 84, z, 1.2, 12, 6, col, false, false); m.box(-2.7, 91, z, 1.2, 3, 6, tip, false, false); m.box(-3.2, 82, z, 0.6, 5, 2, C.graphite, false, false);
  }

  // engine block, missile rack and four exhaust stacks at the stern
  m.box(0, 58, 84, 56, 16, 20, C.gunmetal);
  m.box(0, 58, 94.4, 44, 10, 1.2, C.shadow, false, false);
  m.sym(22, 68.5, 84, 5, 5, 22, C.steel, false, false);
  m.box(0, 69, 84, 26, 6, 14, C.graphite);
  for (const i of [-1, 0, 1]) for (const j of [-1, 1]) m.box(i * 8, 72.6, 84 + j * 3.5, 4, 1.2, 4, C.red, false, false);
  // (the two tall vent stacks are parts of their own, rigStack(), so that they can be shot down)
  m.sym(54, 66, 86, 8, 32, 8, C.rust);
  m.sym(54, 81, 86, 10, 2.4, 10, C.graphite, false, false);
  m.sym(47, 60, 86, 6, 4, 4, C.steel, false, false);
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
  m.box(-48, 53, -56, 14, 6, 14, C.desert2, false, false);
  m.box(-48, 56.6, -56, 16, 1.2, 16, C.orange, false, false);
  // railings
  for (const z of [22, 42, 62]) m.sym(57, 54, z, 1.2, 8, 1.2, C.steel, false, false);
  m.sym(57, 57.6, 42, 1, 1, 42, C.steel, false, false);
  // torn banners on masts at the stern
  m.sym(58, 70, 70, 1.6, 40, 1.6, C.graphite, false, false);
  tornBannerX(m, 65, 90, 70, [16, 11, 15, 8]);
  tornBannerX(m, -65, 90, 70, [9, 15, 12, 16]);
  // work lamps in Jackal teal
  m.sym(60, 51.6, -78, 2.4, 3, 2.4, C.teal, true, false);
  m.sym(60, 51.6, 82, 2.4, 3, 2.4, C.teal, true, false);
  m.box(52, 59.6, 20, 3, 2.4, 3, C.teal, true, false);

  // trophy: a Resistance fighter chained nose-down to the right flank
  m.box(66.6, 40, -52, 4, 24, 6, C.white, false, false);
  m.box(66.6, 27, -52, 3, 4, 4, C.pale, false, false);
  m.box(69, 44, -52, 1, 7, 4, C.shadow, false, false);
  m.box(66.6, 46, -43, 2.4, 3, 12, C.white, false, false);
  m.box(66.6, 46, -36, 2.4, 3, 3, C.orange, false, false);
  m.box(66.6, 45, -58.5, 2.4, 3, 7, C.pale, false, false);
  m.box(69, 35, -52, 0.8, 7, 4.4, C.graphite, false, false);
  m.box(66.6, 53, -52, 3, 3, 5, C.graphite, false, false);
  for (let i = 0; i < 8; i++) { m.box(69.4, 30 + i * 3, -60 + i * 2.4, 1, 1.8, 1.8, C.steel, false, false); m.box(69.4, 30 + i * 3, -44 - i * 2.4, 1, 1.8, 1.8, C.steel, false, false); }
  // and a red rag of a banner down the left flank, Rixa's mark on it
  tornBannerZ(m, -63.8, 49, -30, [20, 14, 22, 17, 12, 21]);
  return m;
}

// Tread cleats along the top of the four pods. They slide along z as the rig drives.
export const CLEAT_PITCH = 10;
export function rigCleats(): VoxModel {
  const m = new VoxModel();
  for (const z of RIG.pod.zs) for (let k = -34; k <= 26; k += CLEAT_PITCH) m.sym(68, 24.6, z + k, 31, 1.4, 4, C.shadow, false, false);
  return m;
}

// Armour that blows off as the rig takes damage: 0 right flank, 1 left flank, 2 stern, 3 forehead.
export function rigPlate(i: number): VoxModel {
  const m = new VoxModel(), p = RIG.plates[i];
  if (i < 2) {
    const sx = i === 0 ? 1 : -1;
    // 0.21 (M4): from the painting: a grey slab with an orange panel and the white triangle on it
    const zo = i === 0 ? -17 : 17;
    m.box(p.x, p.y, p.z, 2.4, 16, 60, C.steel, false, false);
    m.box(p.x + sx * 1.3, p.y, p.z - zo * 0.18, 0.5, 16, 0.8, C.gunmetal, false, false);
    m.box(p.x + sx * 1.3, p.y, p.z + zo, 0.6, 14, 22, C.orange, false, false);
    for (let r = 0; r < RIG_EMBLEM.length; r++) for (let c = 0; c < 7; c++) if (RIG_EMBLEM[r][c] === '1') m.box(p.x + sx * 1.7, p.y + 4.8 - r * 1.9, p.z + zo + (c - 3) * 2.2, 0.5, 1.9, 2.2, C.white, false, false);
    m.box(p.x + sx * 1.3, p.y - 5, p.z - zo, 0.6, 4, 18, i === 0 ? C.rust : C.darkred, false, false); // a patch welded on since
    for (const z of [-27, 27]) for (const y of [-6, 6]) m.box(p.x + sx * 1.4, p.y + y, p.z + z, 0.6, 1.6, 1.6, C.gunmetal, false, false);
  } else if (i === 2) {
    m.box(p.x, p.y, p.z, 48, 14, 2, C.rustDeep, false, false);
    for (const x of [-16, 0, 16]) m.box(x, p.y, p.z + 1.2, 3, 12, 0.6, C.graphite, false, false);
    m.box(0, p.y + 4, p.z + 1.3, 40, 2, 0.6, C.amber, false, false);
  } else {
    m.box(p.x, p.y, p.z, 46, 11, 1.6, C.rust2, false, false);
    for (let r = 0; r < RIXA_MARK.length; r++) for (let c = 0; c < 7; c++) {
      if (RIXA_MARK[r][c] === '1') m.box((3 - c) * 2.6, p.y + 4.2 - r * 1.4, p.z - 0.9, 2.6, 1.4, 0.4, C.red, false, false);
    }
    for (const x of [-21, 21]) for (const y of [-4, 4]) m.box(x, p.y + y, p.z - 0.9, 1.4, 1.4, 0.5, C.steel, false, false);
  }
  return m;
}

// One eye, local to the middle of its socket. In a rage it burns red with a white centre.
export function rigEye(rage: boolean): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 13, 7, 0.8, rage ? C.red : C.amber, true, false);
  m.box(0, 0, -0.5, 5, 5, 0.6, rage ? C.white : C.magma, true, false);
  m.box(0, 0, -0.9, 2, 2, 0.4, rage ? C.yellow : C.yellow, true, false);
  return m;
}

// The furnace in the mouth. Drawn on its own so it can flicker and flare.
export function rigFurnace(): VoxModel {
  const m = new VoxModel();
  m.box(0, 28, -107.1, 64, 11, 1, C.magma, true, false);
  m.box(0, 27, -107.7, 42, 6, 0.8, C.amber, true, false);
  m.box(0, 26.5, -108.2, 20, 3, 0.6, C.yellow, true, false);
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
  for (const z of [-20, -8, 4]) m.box(sx * 97.5, 41, z, 4, 2.4, 2.4, C.steel, false, false);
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
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 10, 56 + L / 2, z + sz * 10, 5, L, 5, C.rustDeep, false, false);
  for (const s of [-1, 1]) { m.box(s * 12.4, 66, z, 0.8, 5, 8, C.shadow, false, false); m.box(0, 74, z + s * 12.4, 8, 5, 0.8, C.shadow, false, false); }
  // cage
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 21, 75 + L / 2, z + sz * 21, 3, 38 + L, 3, C.rustDeep, false, false);
  for (const s of [-1, 1]) { m.box(0, 95 + L, z + s * 21, 45, 3, 3, C.rustDeep, false, false); m.box(s * 21, 95 + L, z, 3, 3, 45, C.rustDeep, false, false); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 21, 99 + L, z + sz * 21, 2, 6, 2, C.steel, false, false);
  m.sym(27, 52.5, z, 5, 5, 30, C.steel, false, false);
  m.box(0, 51.5, -22, 6, 3, 12, C.shadow, false, false);
  m.box(10, 51.5, 32, 5, 3, 10, C.shadow, false, false);
  return m;
}

// One of the two tall vent stacks at the stern (sx 1 or -1), its glowing mouth, and what is left
// standing when it has been shot down.
export function rigStack(sx: number): VoxModel {
  const m = new VoxModel(), x = sx * 40;
  m.box(x, 76, 86, 13, 52, 13, C.rustDeep, false, false);
  m.box(x, 66, 86, 15, 3, 15, C.graphite, false, false);
  m.box(x, 90, 86, 15, 3, 15, C.graphite, false, false);
  m.box(x, 103, 86, 16, 3, 16, C.gunmetal, false, false);
  m.box(x, 80, 79.2, 6, 14, 0.8, C.amber, false, false); // a warning panel, so it reads as something to shoot
  m.box(x, 80, 79, 3, 9, 0.6, C.shadow, false, false);
  return m;
}
export function rigStackGlow(sx: number): VoxModel { return new VoxModel().box(sx * 40, 104.9, 86, 9, 1, 9, C.orange, true, false); }
export function rigStackStub(sx: number): VoxModel {
  const m = new VoxModel(), x = sx * 40;
  m.box(x, 58, 86, 13, 16, 13, C.shadow, false, false);
  m.box(x, 66, 86, 15, 3, 15, C.graphite, false, false);
  m.box(x - 3, 70, 84, 5, 6, 6, C.rustDeep, false, false);
  m.box(x + 4, 69, 89, 4, 4, 4, C.graphite, false, false);
  m.box(x, 67.8, 86, 8, 0.8, 8, C.magma, true, false);
  return m;
}

// Everything else that glows once the rig wakes: windows, stacks, engines.
export function rigLights(): VoxModel {
  const m = new VoxModel();
  m.box(20, 76, 34.9, 34, 5, 0.8, C.amber, true, false);
  m.box(20, 92, 29.1, 44, 5, 0.8, C.amber, true, false);
  m.box(46.9, 92, 52, 0.8, 3.5, 28, C.amber, true, false);
  m.sym(42.6, 64, -60, 0.8, 4, 14, C.amber, true, false);
  m.sym(54, 82.4, 86, 5, 0.8, 5, C.orange, true, false);
  m.sym(12, 58, 95.2, 7, 8, 0.8, C.magma, true, false);
  m.sym(27.4, 52.5, 6, 0.8, 2, 26, C.orange, true, false);
  return m;
}

// Warning beacons; they blink.
export function rigBeacons(): VoxModel {
  const m = new VoxModel();
  m.box(34, 132.5, 62, 3, 3, 3, C.red, true, false);
  m.sym(93, 49.5, -24, 3, 3, 3, C.red, true, false);
  m.sym(58, 53.5, -118, 3, 3, 3, C.red, true, false);
  m.sym(58, 91.5, 70, 2.4, 2.4, 2.4, C.red, true, false);
  m.sym(55, 112, -60, 2, 2, 2, C.red, true, false);
  return m;
}

// Lower jaw, hinged at the back. Local to the hinge; it reaches forward along -z.
export function rigJaw(): VoxModel {
  const m = new VoxModel();
  m.box(0, -3, -20, 96, 8, 44, C.graphite);
  m.box(0, -1, -43, 100, 12, 6, C.rustDeep);
  const lo = [8, 12, 7, 13, 13, 5, 11, 9];
  lo.forEach((h, i) => m.box(-43.75 + i * 12.5, 4 + h / 2, -41, i % 2 ? 6.5 : 5, h, 5.5, h < 6 ? C.steel : i % 3 === 0 ? C.white : C.pale, false, false));
  m.sym(49, 10, -42.5, 5.5, 14, 6, C.pale, false, false);
  for (const x of [-30, 0, 30]) m.box(x, -1, -46.2, 16, 4, 0.8, C.amber, false, false);
  m.sym(40, 4, -8, 5, 5, 14, C.steel, false, false);
  // the furnace bed: molten scrap pooled in the jaw
  m.box(0, 1.4, -20, 70, 1, 34, C.rustDeep, false, false);
  m.box(0, 1.9, -19, 58, 0.6, 26, C.magma, true, false);
  m.box(-8, 2.2, -22, 22, 0.5, 12, C.amber, true, false);
  m.box(14, 2.2, -12, 12, 0.5, 8, C.amber, true, false);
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

// Scrap crane. Local to its pedestal; the boom reaches forward along -z. A gutted fighter
// hangs from the hook.
export function rigCrane(): VoxModel {
  const m = new VoxModel();
  m.box(0, 6, 0, 16, 12, 16, C.rust);
  m.box(0, 17, 0, 14, 10, 14, C.desert2);
  m.box(0, 18, -7.3, 10, 4, 0.8, C.amber, true, false);
  m.box(0, 22, 12, 12, 10, 10, C.graphite);
  m.box(0, 25, -14, 6, 6, 30, C.desert2);
  m.box(0, 31, -40, 5, 5, 30, C.sand);
  m.box(0, 35.5, -62, 4, 4, 18, C.desert2);
  for (let y = 15; y <= 33; y += 3) m.box(0, y, -68, 1.4, 1.8, 1.4, C.steel, false, false);
  m.box(0, 13, -68, 4, 3, 4, C.graphite, false, false);
  // the wreck: hull, dead canopy, one wing left
  m.box(0, 7, -68, 5, 5, 20, C.ice);
  m.box(0, 9.8, -72, 3, 1.4, 6, C.shadow, false, false);
  m.box(6, 6.5, -64, 9, 1.6, 8, C.ice, false, false);
  m.box(10, 6.5, -62, 3, 1.6, 5, C.blue, false, false);
  m.box(-4, 6.5, -65, 3, 1.6, 5, C.graphite, false, false);
  m.box(0, 5, -57, 4, 3, 3, C.graphite, false, false);
  m.box(0, 28.4, 0, 3, 2.4, 3, C.teal, true, false);
  return m;
}

// Grinder arm, in three parts. The upper arm and forearm are local to their pivots and reach
// along -z; the drum is local to its axle.
export function rigArmBoom(): VoxModel {
  const m = new VoxModel(), L = RIG.arm.boom;
  m.box(0, 0, 0, 14, 10, 14, C.rust);
  m.box(0, 0, -L / 2, 8, 8, L, C.desert2);
  m.box(0, 4.4, -L / 2, 5, 1, L - 8, C.rustDeep, false, false);
  for (let z = -8; z > -L + 6; z -= 9) m.box(0, 0, z, 8.6, 8.6, 2, z % 2 ? C.graphite : C.amber, false, false);
  m.box(0, -6, -L * 0.42, 3, 3, L * 0.6, C.steel, false, false);
  m.box(0, 0, -L, 11, 11, 9, C.graphite);
  return m;
}
export function rigArmFore(): VoxModel {
  const m = new VoxModel(), L = RIG.arm.fore;
  m.box(0, 0, -L / 2, 6, 6, L, C.sand);
  m.box(0, 3.4, -L / 2, 3, 1, L - 10, C.rust, false, false);
  m.box(0, -4.6, -L * 0.5, 2.4, 2.4, L * 0.7, C.steel, false, false);
  // the yoke that holds the drum
  m.sym(9.5, 0, -L, 3, 8, 14, C.graphite, false, false);
  m.box(0, 5, -L + 5, 22, 3, 4, C.graphite, false, false);
  return m;
}
export function rigGrinder(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 15, 11, 11, C.gunmetal);
  m.box(0, 0, 0, 15.6, 5, 5, C.magma, true, false);
  for (const x of [-5, 0, 5]) {
    m.box(x, 7.5, 0, 3, 5, 3, C.steel, false, false); m.box(x, -7.5, 0, 3, 5, 3, C.steel, false, false);
    m.box(x + 2.5, 0, 7.5, 3, 3, 5, C.pale, false, false); m.box(x - 2.5, 0, -7.5, 3, 3, 5, C.pale, false, false);
  }
  return m;
}

// Armour shutters round the command core.
export function rigShield(): VoxModel {
  const m = new VoxModel();
  const z = RIG.core.z, L = RIG.core.lift, y = 75 + L;
  m.box(0, y, z + 17, 34, 36, 2.6, C.rust); m.box(0, y, z - 17, 34, 36, 2.6, C.rust);
  m.box(17, y, z, 2.6, 36, 34, C.desert2); m.box(-17, y, z, 2.6, 36, 34, C.desert2);
  m.box(0, 93.6 + L, z, 37, 2.6, 37, C.gunmetal);
  for (const s of [-1, 1]) {
    m.box(0, y + 6, z + s * 18.5, 16, 5, 0.8, C.darkred, false, false);
    m.box(0, y - 8, z + s * 18.5, 26, 3, 0.8, C.amber, false, false);
    for (const x of [-9, 0, 9]) m.box(x, y - 8, z + s * 18.6, 4, 3.2, 0.8, C.graphite, false, false);
    m.box(s * 18.5, y + 4, z, 0.8, 8, 14, C.sand, false, false);
    m.box(s * 18.5, y - 9, z + 6, 0.8, 6, 10, C.rustDeep, false, false);
  }
  m.box(0, 95.2 + L, z, 14, 0.8, 14, C.darkred, false, false);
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

// ---- 0.21 (suggestions M1 to M10) --------------------------------------------------------------------
// The rig drawn toward its painting, as far as a machine on treads with a skull for a face can be: grey
// slab armour along the flanks with orange panels and the white triangle, a forest of masts over an
// orange command deck with lit windows, and finer work on the skull. None of this can be struck.
export function rigDress(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  for (const sx of [1, -1]) {
    [[-66, 22], [-42, 22], [-18, 22], [4, 18]].forEach(([z, len], k) => { B(sx * 62.7, 41, z, 1.2, 15, len - 1, (k + (sx > 0 ? 0 : 1)) % 2 ? C.steel : C.gunmetal); for (const dy of [-5.6, 5.6]) for (const dz of [-len / 2 + 2, len / 2 - 2]) B(sx * 63.4, 41 + dy, z + dz, 0.4, 1.2, 1.2, C.graphite); });
    const pz = sx > 0 ? -18 : 4;
    B(sx * 63.5, 41, pz, 0.5, 12, 14, C.orange);
    for (let r = 0; r < RIG_EMBLEM.length; r++) for (let c = 0; c < 7; c++) if (RIG_EMBLEM[r][c] === '1') B(sx * 63.9, 44.6 - r * 1.5, pz + (c - 3) * 1.6, 0.4, 1.5, 1.6, C.white);
  }
  // the command deck: trim, window bars, a rail and a hatch
  B(20, 98.4, 29.5, 52, 1.2, 1.2, C.steel); B(20, 86.2, 29.5, 52, 1.2, 1.2, C.steel); B(46.4, 98.4, 52, 1.2, 1.2, 44, C.steel); B(-6.4, 92, 52, 1.2, 12, 44, C.steel);
  for (let k = -3; k <= 3; k++) { B(20 + k * 6, 92, 28.9, 0.8, 5, 0.6, C.shadow); if (Math.abs(k) < 3) B(20 + k * 6, 76, 34.7, 0.8, 5, 0.6, C.shadow); }
  B(20, 102.6, 31, 40, 0.5, 0.5, C.steel); for (let k = -2; k <= 2; k++) B(20 + k * 10, 101.8, 31, 0.5, 2, 0.5, C.steel);
  for (let r = 0; r < RIG_EMBLEM.length; r++) for (let c = 0; c < 7; c++) if (RIG_EMBLEM[r][c] === '1') B(20 + (3 - c) * 2, 101.2, 60 - r * 2.2, 2, 0.4, 2.2, C.white); // the triangle on the roof, for whoever flies over
  // a forest of masts and aerials
  for (const [x, z, h] of [[8, 40, 14], [14, 66, 22], [26, 36, 10], [40, 44, 18], [4, 58, 9], [-24, 90, 62]]) { B(x, (x < 0 ? 66 : 101) + h / 2, z, x < 0 ? 1.6 : 1, h, x < 0 ? 1.6 : 1, x < 0 ? C.graphite : C.steel); if (h > 12 && x > 0) B(x, 101 + h * 0.7, z, 5, 0.6, 0.6, C.steel); }
  B(14, 114, 66, 0.6, 0.6, 8, C.steel); B(40, 112, 44, 0.6, 0.6, 6, C.steel);
  // rungs up the tower's ladder, a rail across the top of the skull (M8)
  for (let k = 0; k < 11; k++) B(-3.5, 52 + k * 3.2, 50, 0.6, 0.6, 3.6, C.pale);
  B(0, 97.6, -70.6, 44, 0.5, 0.5, C.steel); for (let k = -2; k <= 2; k++) B(k * 10.5, 96, -70.6, 0.5, 3, 0.5, C.steel);
  // the skull, finer (M5): bars in the nose, a weld across the forehead, rivets on the cheeks, one gold tooth
  for (const x of [-3, 0, 3]) B(x, 55.5, -79.2, 1, 9, 1, C.steel);
  B(0, 85.4, -84.2, 76, 0.8, 0.6, C.steel);
  for (let k = 0; k < 5; k++) m.sym(9 + k * 6.4, 52.4, -84.2, 1.2, 1.2, 0.6, C.steel, false, false);
  for (let k = 0; k < 4; k++) m.sym(40.8, 58 + k * 5, -84.2, 1.2, 1.2, 0.6, C.steel, false, false);
  B(-11, 38.4, -117.2, 7, 7.4, 6, C.amber); B(-11, 41.4, -120.1, 5, 1, 0.6, C.yellow);
  // three more kills on the other cheek (M9)
  for (let i = 0; i < 3; i++) B(66.4, 33, -104 + i * 3, 0.6, 7, 1, C.pale);
  return m;
}
// What of it is lit: crew lamps along the rails and the ladder, lamps on the masts, light under the crown plates.
export function rigDressGlow(): VoxModel {
  const m = new VoxModel(), G = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, true, false);
  for (let k = -2; k <= 2; k++) G(k * 10.5, 98.2, -70.6, 1, 1, 1, C.pale);
  for (let k = -2; k <= 2; k += 2) G(20 + k * 10, 103.2, 31, 1, 1, 1, C.pale);
  G(-3.9, 88.6, 50, 0.8, 1.2, 1.2, C.amber); G(14, 124, 66, 1.6, 1.6, 1.6, C.amber); G(40, 120, 44, 1.4, 1.4, 1.4, C.teal); G(8, 116, 40, 1.2, 1.2, 1.2, C.amber);
  m.sym(27.5, 91.2, -62, 6, 0.5, 22, C.orange, true, false); m.sym(27.5, 91.4, -62, 2.4, 0.5, 16, C.yellow, true, false);
  return m;
}
// The rig's flag (M9): orange, the white triangle on both faces, a notch cut from its fly. Round the top of its mast.
export function rigPennant(): VoxModel {
  const m = new VoxModel();
  m.box(8, -7, 0, 16, 14, 0.8, C.orange, false, false); m.box(19, -3.5, 0, 6, 5, 0.8, C.orange, false, false); m.box(19, -10.5, 0, 6, 5, 0.8, C.orange, false, false);
  for (const z of [-0.6, 0.6]) for (let r = 0; r < RIG_EMBLEM.length; r++) for (let c = 0; c < 7; c++) if (RIG_EMBLEM[r][c] === '1') m.box(8 + (c - 3) * 1.8, -2.6 - r * 1.7, z, 1.8, 1.7, 0.4, C.white, false, false);
  m.box(0, 1.4, 0, 2.4, 2.4, 2.4, C.steel, false, false);
  return m;
}
export function rigLid(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 28, 8.6, 0.8, C.gunmetal, false, false); m.box(0, -3.8, -0.5, 28, 1, 0.6, C.rustDeep, false, false); return m; }
// A plate on the crown of the skull, round the edge it hinges on: it lifts once the turrets are gone.
export function rigCrownPlate(sx: number): VoxModel { const m = new VoxModel(); m.box(-sx * 4.6, 0.7, 0, 9.2, 1.4, 26, C.rustDeep, false, false); m.box(-sx * 8.8, 0.9, 0, 1, 1.8, 26, C.steel, false, false); for (const z of [-10, 0, 10]) m.box(-sx * 4.6, 1.6, z, 6, 0.5, 1.4, C.gunmetal, false, false); return m; }
// One of four claws that hold the cage over the core, round its foot: they fold away when the shutters drop.
export function rigClaw(sx: number, sz: number): VoxModel { const m = new VoxModel(); m.box(0, 16, 0, 3, 32, 3, C.steel, false, false); m.box(-sx * 2.6, 31, -sz * 2.6, 7, 3, 7, C.steel, false, false); m.box(0, 8, 0, 3.6, 3, 3.6, C.darkred, false, false); m.box(0, 1, 0, 6, 2, 6, C.gunmetal, false, false); return m; }
// A blade of the crest that rises out of the skull when the rig runs red hot.
export function rigFin(): VoxModel { const m = new VoxModel(); m.box(0, 8, 0, 3, 16, 7, C.steel, false, false); m.box(0, 15.4, -1, 3.4, 4, 5, C.darkred, false, false); m.box(0, 5, -3.7, 1.4, 8, 0.6, C.orange, true, false); return m; }
export function rigCap(): VoxModel { const m = new VoxModel(); m.box(0, 0.7, -5, 10, 1.4, 10, C.gunmetal, false, false); m.box(0, 1.6, -9, 4, 0.8, 2, C.steel, false, false); return m; }
// Cracks that open and glow as its armour goes (M2): 0 below two thirds, 1 below four tenths, 2 near the end.
export function rigCracks(i: number): VoxModel {
  const m = new VoxModel(), K = (x: number, y: number, z: number, w: number, h: number, d: number, col: number = C.magma) => m.box(x, y, z, w, h, d, col, true, false);
  if (i === 0) { K(-30, 46, -120.2, 14, 1.2, 0.6); K(-24, 49, -120.2, 1.2, 5, 0.6, C.orange); K(63.6, 26, 0, 0.6, 1.2, 12); K(63.6, 29, 5, 0.6, 6, 1.2, C.orange); K(-63.6, 28, -62, 0.6, 1.2, 10); }
  else if (i === 1) { K(30, 80, -84.4, 12, 1.2, 0.6, C.orange); K(35, 76, -84.4, 1.2, 8, 0.6); K(41.6, 66, -66, 0.6, 12, 1.2); K(41.6, 70, -62, 0.6, 1.2, 8, C.orange); K(-16, 60, 94.6, 1.2, 10, 0.6); K(-11, 64, 94.6, 9, 1.2, 0.6, C.orange); }
  else { K(-14, 90, -84.4, 1.4, 8, 0.6, C.yellow); K(-9, 86.6, -84.4, 10, 1.4, 0.6, C.yellow); K(44, 47, -120.2, 1.4, 6, 0.6, C.yellow); K(-63.6, 44, -6, 0.6, 1.4, 14, C.yellow); K(63.6, 46, -40, 0.6, 8, 1.4, C.yellow); }
  return m;
}
// Signs of how big it is (M8): carrion birds that circle over it.
export function rigBird(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 1.6, 1.4, 4.4, C.shadow, false, false); m.sym(3.4, 0.5, 0.4, 5.2, 0.5, 2.6, C.graphite, false, false); m.box(0, 0.2, -2.6, 1, 1, 1, C.pale, false, false); return m; }
