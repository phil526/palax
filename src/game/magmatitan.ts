import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { C, D } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, Beam, BossBase, v1 } from './bosskit';
import { clamp, ease, rand } from './types';
import type { World } from './world';

// The Magma Titan: the Obsidian Legion's war mech, standing on the Draxis command platform. It is
// drawn from the Titan illustration: hunched and enormous, a small helm sunk between layered
// pauldrons bigger than itself, a clawed fist on its right arm and a six-barrelled cannon for its
// left, the Legion's red trident on its chest and shoulder, magma showing through every seam and
// three glowing vents down each shin. It stands its ground: it never walks at the ship. Phases
// follow the brief (rocket and plasma cannon barrages, arm strikes and eruptions, the exposed
// core, overheating); the numbers and timings are suggestions.
// 0.21 (suggestions M1 to M10): its helm turns to follow the ship and its eyes narrow to red slits in its
// rage; its stacks pump, its cannon barrels spin, armour plates blow off it as it is hurt; the tops of its
// pauldrons lift once the batteries are gone, clamps open round the core, radiator fins fan out of its
// back when it overheats; and it dies on its feet, its reactor blown out through its back.
// (It faces -z, so its right arm, the fist, is at +x: the left of the picture, as in the art.)
const SH = { x: 62, y: 112, z: 2 }; // shoulder joint
const CORE = { y: 106, z: -12 };
const MUZZLE = { y: -40, z: -70 }; // the cannon's mouth, in the arm's own space
const TRIDENT = ['10101', '10101', '11111', '00100', '00100', '00100'];

function body(): VoxModel {
  const m = new VoxModel();
  // feet: wide, blocky, toes forward
  m.sym(33, 5, -4, 30, 10, 42, C.graphite); m.sym(33, 9, -21, 24, 8, 10, D.bas2, false, false); m.sym(33, 12, 12, 22, 10, 14, D.bas2, false, false);
  m.sym(33, 14, -6, 26, 8, 20, C.gunmetal, false, false);
  // shins, each with a plate that carries three vents; knee plates; thighs, stepping in toward the hips
  m.sym(31, 32, 2, 22, 34, 26, D.bas2); m.sym(31, 34, -12.5, 18, 28, 3, C.graphite, false, false); m.sym(31, 33, -14.2, 12, 18, 1, D.obsidian, false, false);
  m.sym(28, 54, -4, 26, 14, 30, C.gunmetal); m.sym(28, 55, -20, 18, 12, 4, D.ash, false, false); m.sym(28, 61.6, -18, 14, 2, 6, D.bas1, false, false);
  m.sym(23, 68, 4, 22, 20, 26, D.bas2); m.sym(35.5, 70, 2, 5, 18, 22, C.graphite, false, false); m.sym(23, 70, -10.5, 16, 14, 3, C.gunmetal, false, false);
  // pelvis, hip skirts, a narrow waist
  m.box(0, 80, 5, 50, 12, 28, C.graphite); m.box(0, 76, -11, 16, 16, 6, D.bas2, false, false); m.box(0, 78, -14.4, 8, 8, 1, D.iron, false, false);
  m.sym(28, 81, -3, 14, 16, 30, C.gunmetal, false, false); m.sym(28, 74, -18.4, 10, 3, 1, D.ash, false, false);
  m.box(0, 91, 6, 36, 10, 24, D.bas1);
  // torso: belly, then a barrel chest pushed forward over it, plated either side of the core
  m.box(0, 102, 3, 64, 14, 36, D.bas2); m.box(0, 119, -1, 84, 22, 44, D.bas2);
  m.sym(26, 119, -24, 28, 18, 3, C.graphite, false, false); m.sym(26, 128.6, -23, 24, 3, 4, C.gunmetal, false, false);
  m.sym(24, 102, -16, 14, 12, 3, C.graphite, false, false);
  // the Legion's trident on its left breast
  for (let r = 0; r < TRIDENT.length; r++) for (let c = 0; c < 5; c++) if (TRIDENT[r][c] === '1') m.box(-26 + (2 - c) * 2.6, 125 - r * 2.6, -25.9, 2.6, 2.6, 0.8, C.red, false, false);
  // a hump of reactor on its back, with stacks
  m.box(0, 122, 25, 52, 28, 14, D.bas1); m.sym(20, 134, 26, 14, 6, 14, D.bas2, false, false);
  // collar, and the helm sunk into it
  m.box(0, 132, 2, 44, 8, 32, C.graphite);
  m.box(0, 134, -11, 10, 4, 4, D.bas1, false, false); m.box(0, 135, -3, 10, 4, 10, D.bas1, false, false); // the gorget and the neck (the helm is a part of its own)
  // kill tallies cut into the collar (M9, a suggestion): two fives and three
  for (let k = 0; k < 13; k++) { const g = Math.floor(k / 5); m.box(20 - k * 1.5 - g * 1.6, 131.6, -14.3, 0.7, k % 5 === 4 ? 4.4 : 3.2, 0.6, C.pale, false, false); }
  // pauldrons: three layers each, wider than the chest, rimmed and plated
  m.sym(60, 123, 2, 42, 24, 46, C.graphite, false, false); m.sym(61, 137, 2, 36, 8, 40, C.gunmetal, false, false); // (what the ship can hit is set in the constructor) m.sym(61, 143, 2, 26, 6, 30, D.bas2, false, false);
  m.sym(81.5, 121, 2, 5, 28, 38, D.bas2, false, false); m.sym(60, 109.6, 2, 38, 4, 42, D.ash, false, false);
  m.sym(60, 124, -21.6, 30, 16, 3, D.bas2, false, false); m.sym(60, 133.6, -20, 34, 3, 4, D.ash, false, false);
  for (let r = 0; r < TRIDENT.length; r++) for (let c = 0; c < 5; c++) if (TRIDENT[r][c] === '1') m.box(-60 + (2 - c) * 2, 129 - r * 2, -23.3, 2, 2, 0.6, C.red, false, false);
  // the socket the core sits in
  m.box(0, CORE.y, -19, 34, 28, 8, D.obsidian, false, false);
  return m;
}
// Everything molten: lit once it wakes.
function seams(): VoxModel {
  const m = new VoxModel(), G = (x: number, y: number, z: number, w: number, h: number, col: number = C.magma) => m.box(x, y, z, w, h, 1, col, true, false);
  // cracks running out from the core across the chest and down the belly
  for (const sx of [1, -1]) {
    for (let k = 0; k < 5; k++) G(sx * (19 + k * 4), 110 + k * 3, -25.8, 4, 2, k % 2 ? C.orange : C.magma);
    for (let k = 0; k < 3; k++) G(sx * (20 + k * 5), 100 - k * 2.4, -17.8, 5, 2, C.orange);
    G(sx * 12, 128.6, -25.4, 2, 3); G(sx * 43, 119, -23.4, 1.6, 20, C.orange);
  }
  G(0, 91, -6.4, 30, 2, C.orange); G(0, 83, -9.4, 2, 6);
  // pauldrons, hips, knees, toes
  m.sym(60, 115.4, -23.4, 26, 1.6, 1, C.magma, true, false); m.sym(47, 124, -23.4, 1.6, 12, 1, C.orange, true, false);
  m.sym(60, 134, 23.6, 22, 2, 1, C.orange, true, false);
  m.sym(23, 61, -9.6, 10, 2, 1, C.orange, true, false); m.sym(28, 47.4, -19.4, 14, 2, 1, C.magma, true, false); m.sym(33, 6, -26.4, 16, 2, 1, C.magma, true, false);
  // three vents down each shin
  for (const sx of [1, -1]) for (const dx of [-4, 0, 4]) { m.box(sx * 31 + dx, 33, -14.8, 2.2, 15, 1, C.magma, true, false); m.box(sx * 31 + dx, 33, -15.1, 1, 11, 0.6, C.yellow, true, false); }
  // crew lamps along the walkway and at the foot of each ladder (M8)
  for (const x of [-22, -8, 8, 22]) m.box(x, 89.4, -15.4, 1, 1, 1, C.pale, true, false);
  m.sym(40, 16.6, -14.6, 1.2, 1.2, 1, C.amber, true, false); m.box(0, 140, 33, 3, 2, 1, C.red, true, false);
  return m;
}
// 0.21: the helm, round the top of the neck. A visor slot, a brow, a breather, a crest in Legion red and
// plates over the ears; the eyes are parts of their own so that they can narrow.
function helm(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  B(0, 5, 0, 16, 12, 16, C.gunmetal); B(0, 12, 1, 12, 3, 12, C.graphite); m.sym(8.6, 5, 0, 2, 10, 12, D.bas2, false, false);
  B(0, 6, -8.2, 12, 4, 1, D.obsidian); B(0, 9.4, -8.6, 14, 2, 2.4, C.graphite); B(0, 1.2, -8.5, 8, 4, 1.6, D.bas1);
  for (let k = -1; k <= 1; k++) B(k * 2.4, 1.2, -9.4, 1, 3, 0.6, D.ash);
  B(0, 15, 2, 2, 5, 11, D.iron); B(0, 13.8, -5, 2, 2.6, 4, D.iron); m.sym(9.9, 8, 2, 1.2, 6, 5, D.ash, false, false); m.sym(6, 12.4, -6, 2, 1.4, 2, D.ash, false, false);
  B(6, 18, 6, 0.8, 10, 0.8, C.steel);
  return m;
}
function eyes(hot: boolean): VoxModel {
  const m = new VoxModel();
  if (hot) { m.sym(3.4, 0, 0, 4.8, 1, 1, C.red, true, false); m.sym(3, 0, -0.3, 1.6, 0.6, 0.6, C.magma, true, false); }
  else { m.sym(3.4, 0, 0, 4, 2, 1, C.amber, true, false); m.sym(3.4, 0, -0.3, 2, 1, 0.6, C.yellow, true, false); }
  return m;
}
function stack(): VoxModel { const m = new VoxModel(); m.box(0, 5, 0, 10, 24, 10, C.graphite, false, false); m.box(0, 18, 0, 12, 3, 12, D.bas2, false, false); m.box(0, 20, 0, 7, 2, 7, C.orange, true, false); m.box(0, 6, -5.4, 6, 1.4, 1, D.ash, false, false); m.box(0, 12, -5.4, 6, 1.4, 1, D.ash, false, false); return m; }
// The top layer of a pauldron: it lifts and tips outward once the batteries are gone, and what is under it glows.
function padTop(sx: number): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 26, 6, 30, D.bas2, false, false); m.box(0, 3.4, 0, 20, 1, 24, D.ash, false, false); m.box(sx * 11.5, 0, 0, 3, 7, 26, C.graphite, false, false);
  m.box(0, -3.4, 0, 20, 1.2, 24, C.orange, true, false); m.box(0, -1, -15.4, 18, 2, 1, C.magma, true, false);
  return m;
}
function fin(sx: number): VoxModel { const m = new VoxModel(); m.box(sx * 1, 0, 9, 2, 26, 16, D.ash, false, false); m.box(sx * 1, 0, 17.4, 2.4, 22, 1.4, C.magma, true, false); m.box(sx * 1, 10, 6, 2.6, 2, 10, C.graphite, false, false); m.box(sx * 1, -10, 6, 2.6, 2, 10, C.graphite, false, false); return m; }
function clamp2(sx: number): VoxModel { const m = new VoxModel(); m.box(0, 0, -3, 5, 26, 8, C.graphite, false, false); m.box(-sx * 2.6, 0, -3, 1, 20, 4, C.magma, true, false); m.box(0, 11, -7.4, 6, 3, 2, D.ash, false, false); m.box(0, -11, -7.4, 6, 3, 2, D.ash, false, false); return m; }
function cap(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 40, 6, 13, D.bas2, false, false); m.box(0, 3.4, 0, 30, 1.2, 9, D.ash, false, false); m.box(0, 0, 7, 8, 5, 2, C.graphite, false, false); m.box(0, 0.4, 8.2, 4, 3, 0.8, D.iron, false, false); return m; }
function capGlow(): VoxModel { const m = new VoxModel(); m.box(0, 137.4, 25, 34, 3, 9, C.magma, true, false); m.box(0, 137.6, 25, 22, 3, 5, C.yellow, true, false); return m; }
// The six barrels, round the axis they spin on.
function barrels(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, -9, 26, 26, 5, C.gunmetal, false, false); m.box(0, 0, 4, 22, 22, 3, D.ash, false, false);
  for (const x of [-9, 0, 9]) for (const y of [-6.5, 6.5]) {
    m.box(x, y, 0, 7, 7, 30, D.bas1, false, false);
    m.box(x, y, -15.4, 5, 5, 1.2, C.magma, true, false); m.box(x, y, -16.2, 2.6, 2.6, 0.8, C.yellow, true, false);
    m.box(x, y + Math.sign(y) * 3.8, 2, 2.4, 0.8, 16, C.orange, true, false);
  }
  return m;
}
// A banner in Legion red with the trident in black, hung from under a pauldron (M9).
function banner(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 1.4, 1.4, C.steel, false, false); m.box(0, -11, 0, 13, 20, 0.8, C.red, false, false);
  for (const x of [-4.4, 0, 4.4]) m.box(x, -22.4, 0, 3.4, 3, 0.8, C.red, false, false);
  for (let r = 0; r < TRIDENT.length; r++) for (let c = 0; c < 5; c++) if (TRIDENT[r][c] === '1') m.box((2 - c) * 2, -5 - r * 2, -0.5, 2, 2, 0.6, D.obsidian, false, false);
  return m;
}
// Signs of how big it is (M8): a ladder up each shin, a walkway with a rail across its waist, grab rails on its feet.
function rigging(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  for (const sx of [1, -1]) {
    for (const dx of [-1.4, 1.4]) B(sx * 40 + dx, 39, -15.6, 0.5, 46, 0.5, C.steel);
    for (let k = 0; k < 18; k++) B(sx * 40, 17.5 + k * 2.5, -15.6, 2.8, 0.4, 0.5, C.steel);
    B(sx * 33, 15.4, -25, 20, 0.5, 0.5, C.steel); for (const dx of [-9, 0, 9]) B(sx * 33 + dx, 14.2, -25, 0.5, 2.4, 0.5, C.steel);
    for (let k = 0; k < 5; k++) B(sx * (24 + k * 4), 0.6, -25.2, 2.4, 1.2, 0.8, k % 2 ? C.amber : D.obsidian); // hazard marks on its toes
  }
  B(0, 86.4, -15.6, 50, 0.8, 4, D.ash); B(0, 90.4, -17.4, 50, 0.5, 0.5, C.steel); for (let k = -3; k <= 3; k++) B(k * 8, 88.4, -17.4, 0.5, 4, 0.5, C.steel);
  B(0, 140, 32.4, 6, 8, 0.8, D.ash); B(0, 140, 32.9, 4, 6, 0.4, D.bas1); // the hatch on its back
  return m;
}
function drone(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 4, 2, 5, C.graphite, false, false); m.box(0, 1.4, 0, 9, 0.5, 1.2, C.steel, false, false); m.box(0, -0.4, -2.7, 1.4, 1, 0.6, C.red, true, false); return m; }
function wound(x: number, y: number, z: number, w: number, h: number): VoxModel {
  const m = new VoxModel();
  m.box(x, y, z, w, h, 0.8, D.obsidian, false, false);
  m.box(x - w * 0.2, y + h * 0.1, z - 0.5, w * 0.5, 1.2, 0.6, C.magma, true, false); m.box(x + w * 0.1, y - h * 0.2, z - 0.5, 1.2, h * 0.5, 0.6, C.orange, true, false); m.box(x + w * 0.25, y + h * 0.25, z - 0.5, w * 0.3, 1, 0.6, C.yellow, true, false);
  return m;
}
function slab(x: number, y: number, z: number, w: number, h: number, col: number, mark = false): VoxModel {
  const m = new VoxModel();
  m.box(x, y, z, w, h, 1.6, col, false, false); m.box(x, y + h / 2 - 1, z - 0.9, w - 2, 1, 0.6, D.ash, false, false); m.box(x, y - h / 2 + 1, z - 0.9, w - 2, 1, 0.6, D.bas1, false, false);
  for (const dx of [-w / 2 + 1.6, w / 2 - 1.6]) for (const dy of [-h / 2 + 2.6, h / 2 - 2.6]) m.box(x + dx, y + dy, z - 0.9, 1, 1, 0.6, C.steel, false, false);
  if (mark) for (let r = 0; r < TRIDENT.length; r++) for (let c = 0; c < 5; c++) if (TRIDENT[r][c] === '1') m.box(x + (2 - c) * 1.6, y + 4 - r * 1.6, z - 1, 1.6, 1.6, 0.6, C.red, false, false);
  return m;
}
function chest(): VoxModel {
  const m = new VoxModel();
  m.box(0, CORE.y, -24, 34, 28, 5, C.graphite, false, false); m.box(0, CORE.y, -27, 24, 20, 2, D.bas2, false, false);
  m.box(0, CORE.y + 6, -28.2, 16, 2, 0.8, D.ash, false, false); m.box(0, CORE.y - 6, -28.2, 16, 2, 0.8, D.ash, false, false);
  return m;
}
// Both arms are built round the shoulder joint. The right hangs down to a fist with four claws
// and a thumb; the left ends at the elbow in a cannon that points forward.
function fistArm(): VoxModel {
  const m = new VoxModel();
  m.box(0, -16, 0, 20, 30, 22, D.bas2, false, false); m.box(0, -33, 0, 24, 10, 26, C.gunmetal, false, false);
  m.box(0, -52, -4, 28, 30, 30, C.graphite, false, false); m.box(0, -50, -19.6, 18, 20, 2, D.bas2, false, false); m.box(15, -52, -4, 3, 22, 22, D.bas2, false, false);
  m.box(0, -50, -20.9, 3, 16, 1, C.magma, true, false); m.box(0, -36.6, -4, 22, 2, 26, D.ash, false, false);
  m.box(0, -70, -5, 22, 6, 24, D.bas1, false, false);
  m.box(0, -82, -7, 32, 20, 32, C.gunmetal, false, false); m.box(0, -73, -7, 28, 3, 28, D.ash, false, false);
  for (const x of [-11.4, -3.8, 3.8, 11.4]) { m.box(x, -93, -17, 6, 12, 12, C.graphite, false, false); m.box(x, -101, -21, 4, 7, 6, D.ash, false, false); m.box(x, -88, -23.4, 4, 3, 1, C.orange, true, false); }
  m.box(-17.5, -86, -12, 5, 14, 10, C.graphite, false, false); m.box(-17.5, -95, -15, 4, 6, 6, D.ash, false, false);
  for (const x of [-11.4, -3.8, 3.8, 11.4]) m.box(x, -84, -23.6, 4, 4, 1.4, D.ash, false, false); // knuckle plates
  for (const y of [-42, -58]) m.sym(10, y, -20.8, 1.4, 1.4, 0.8, C.steel, false, false); m.box(0, -62, -19.8, 20, 2, 2, C.gunmetal, false, false);
  return m;
}
function cannonArm(): VoxModel {
  const m = new VoxModel();
  m.box(0, -16, 0, 20, 30, 22, D.bas2, false, false); m.box(0, -34, 2, 24, 12, 26, C.gunmetal, false, false);
  // the breech and its housing, a drum of shells on the outside
  m.box(0, -40, -16, 32, 30, 40, C.graphite, false, false); m.box(0, -24, -16, 26, 3, 34, D.bas2, false, false); m.box(0, -40, 5, 26, 24, 4, D.bas1, false, false);
  m.box(-18, -40, -12, 6, 22, 24, C.gunmetal, false, false); m.box(-21.4, -40, -12, 1, 14, 16, D.iron, false, false);
  m.box(0, -31, -36.6, 20, 3, 1, C.orange, true, false);
  // the collar the six barrels turn in (the barrels are a part of their own), a feed belt from the drum, cooling bands
  m.box(0, -40, -40, 30, 26, 8, D.bas2, false, false);
  for (let k = 0; k < 6; k++) m.box(-17, -27 + (k % 2) * 0.8, -30 + k * 4, 5, 2.4, 3, k % 2 ? C.amber : D.ash, false, false);
  for (const z of [-22, -10]) m.box(0, -40, z, 33, 31, 2, D.bas1, false, false);
  return m;
}
function battery(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 24, 13, 26, C.graphite); m.box(0, 7.4, 2, 20, 2, 20, D.bas2);
  for (const x of [-7, 0, 7]) for (const y of [-3, 3]) { m.box(x, y, -13.4, 5, 5, 1.4, D.obsidian); m.box(x, y, -14, 3, 3, 1, C.red, true); }
  for (let k = 0; k < 5; k++) m.sym(12.4, -4 + k * 2, -8 + k * 3, 0.8, 2, 3, k % 2 ? C.amber : D.obsidian); // hazard marks down its sides
  m.box(8, 9.4, -6, 4, 2, 6, D.ash); m.box(8, 9.4, -9.4, 2, 1.2, 0.8, C.red, true); m.box(-7, 9, 6, 1, 6, 1, C.steel); // its sight and aerial
  return m;
}
function coupling(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 15, 15, 12, C.gunmetal); m.box(0, 0, -6.4, 10, 10, 1.4, C.amber, true); m.box(0, 0, -7.2, 4.4, 4.4, 1, C.pale, true);
  m.box(0, 9, 0, 6, 4, 6, D.iron); m.box(0, -9, 0, 6, 4, 6, D.iron);
  for (const [x, y] of [[6, 6], [-6, 6], [6, -6], [-6, -6], [0, 6.6], [0, -6.6], [6.6, 0], [-6.6, 0]]) m.box(x, y, -6.6, 1.4, 1.4, 1.2, C.steel); // the ring of bolts that holds the arm on
  return m;
}
// 0.19: three weapons that can be shot off (suggestions): the housing of the arm cannon, and the vent
// plate on each shin that the eruptions are driven through.
function housing(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 20, 16, 12, C.gunmetal); m.box(0, 0, -6.6, 12, 9, 1.6, C.magma, true); m.sym(11, 0, 0, 2.4, 12, 9, D.iron); m.box(0, 9, 0, 10, 3, 8, D.ash);
  return m;
}
function vent(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 24, 4, C.graphite); for (let k = -1; k <= 1; k++) { m.box(0, k * 7, -2.4, 10, 4, 1.4, C.magma, true); m.box(0, k * 7, -3.2, 6, 2, 0.8, C.yellow, true); m.box(0, k * 7 + 2.6, -3, 12, 1, 1.6, D.ash); }
  m.sym(7.4, 0, -1, 1.2, 22, 2.4, D.bas2);
  return m;
}
function stub(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 12, 9, 12, D.obsidian); m.box(2, 4, -3, 5, 5, 5, D.bas1); return m; }
function reactor(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 16, 12, C.magma, true); m.box(0, 0, 0, 20, 9, 9, C.orange, true); m.box(0, 0, 0, 9, 20, 9, C.orange, true);
  m.box(0, 0, -6.6, 8, 8, 2, C.yellow, true);
  return m;
}

interface Arm { mesh: THREE.Mesh; node: BNode; sx: number; phase: number; t: number; a: number; rest: number }

export class MagmaTitan extends BossBase {
  private arms: Arm[] = [];
  private beam!: Beam;
  private tShot = 2; private burst = 0; private tBurst = 0; private podI = 0;
  private tArm = 3; private armI = 0; private tBeam = 4; private tErupt = 3; private tFan = 3;
  private armMat = this.hullMat;
  private cannon!: BNode; private vents: BNode[] = []; private sigI = 0;
  // 0.21: the parts that move
  private helm!: THREE.Group; private eyeA!: THREE.Mesh; private eyeR!: THREE.Mesh; private stacks: THREE.Mesh[] = []; private pads: THREE.Mesh[] = [];
  private fins: THREE.Mesh[] = []; private clamps: THREE.Mesh[] = []; private cap!: THREE.Mesh; private capGlow!: THREE.Mesh; private gat!: THREE.Mesh; private banners: THREE.Mesh[] = [];
  private headP = -0.3; private spin = 0; private kick = 0; private puffT = 0; private blown = false; private armV = 0; private backScar!: THREE.Mesh;

  constructor(w: World) {
    super(w);
    this.S = 1.7;
    this.dims = { x: 88, y: 82, z: 36, faceY: 116, faceZ: -28 };
    this.ringR = 225; this.ringY = 150; this.lapR = 250; this.lapY = 190;
    this.facePos.set(0, 140, -12); this.glowCols = [C.orange, C.magma, C.red];
    this.hull(body()); this.hull(rigging(), this.hullMat, false); this.lamp(seams());
    this.helm = this.pivot(0, 134, -4); this.helm.rotation.order = 'YXZ'; this.part(helm(), 0, 0, 0, this.helm);
    this.eyeA = this.part(eyes(false), 0, 6, -8.8, this.helm, this.glowMat); this.eyeR = this.part(eyes(true), 0, 6, -8.8, this.helm, this.glowMat);
    for (const sx of [1, -1]) {
      this.stacks.push(this.part(stack(), sx * 20, 137, 26));
      this.pads.push(this.part(padTop(sx), sx * 61, 143, 2));
      for (let k = 0; k < 3; k++) this.fins.push(this.part(fin(sx), sx * 16, 122, 31));
      this.clamps.push(this.part(clamp2(sx), sx * 19.5, CORE.y, -21));
      const b = this.part(banner(), sx * 60, 107, -24.4); this.banners.push(b);
    }
    this.cap = this.part(cap(), 0, 139, 25); this.capGlow = this.lamp(capGlow());
    // armour that blows off as it is hurt (M2), from the shoulders down, and the wounds under it
    const P: [number, number, number, number, number, number, boolean][] = [[60, 124, -24.2, 26, 12, C.gunmetal, false], [-60, 124, -24.2, 26, 12, C.gunmetal, true], [26, 119, -26.6, 24, 14, D.bas2, false], [-26, 119, -26.6, 24, 14, D.bas2, true], [23, 70, -13, 15, 13, C.graphite, false], [-23, 70, -13, 15, 13, C.graphite, false], [28, 55, -23, 17, 11, D.ash, false], [-28, 55, -23, 17, 11, D.ash, false]];
    P.forEach(([x, y, z, pw, ph, col, mark], i) => this.plate(slab(x, y, z, pw, ph, col, mark), 0.9 - i * 0.095, Math.sign(x) * 26, 24, -44, wound(x, y, z + 1, pw - 4, ph - 3)));
    const c1 = new VoxModel(), c2 = new VoxModel(), c3 = new VoxModel(), K = (m: VoxModel, x: number, y: number, z: number, cw: number, ch: number, col: number = C.magma) => m.box(x, y, z, cw, ch, 0.8, col, true, false);
    for (const sx of [1, -1]) { K(c1, sx * 34, 104, -15.6, 10, 1.4); K(c1, sx * 38, 100, -15.6, 1.4, 8, C.orange); K(c1, sx * 70, 131, -21.8, 12, 1.2, C.orange); K(c1, sx * 74, 127, -21.8, 1.2, 8); }
    for (const sx of [1, -1]) { K(c2, sx * 25, 78, -11.2, 1.4, 9); K(c2, sx * 21, 82, -11.2, 8, 1.4, C.orange); K(c2, sx * 36, 42, -14.4, 1.2, 12, C.orange); K(c2, sx * 30, 21, -26.6, 12, 1.2); }
    K(c3, 12, 131, -14.5, 1.2, 6, C.yellow); K(c3, -14, 133, -14.5, 8, 1.2, C.yellow); for (const sx of [1, -1]) { K(c3, sx * 50, 118, -23.5, 1.4, 14, C.yellow); K(c3, sx * 8, 92, -6.5, 1.4, 8, C.yellow); }
    this.crack(c1, 0.66); this.crack(c2, 0.42); this.crack(c3, 0.2);
    this.fireAt(60, 147, 2, 0.45); this.fireAt(-60, 147, 2, 0.3); this.fireAt(0, 140, 25, 0.16);
    const bs = new VoxModel(); bs.box(0, 124, 31.6, 40, 22, 1.4, D.obsidian, false, false); bs.box(0, 126, 32.4, 22, 3, 0.8, C.magma, true, false); bs.box(-8, 118, 32.4, 3, 10, 0.8, C.orange, true, false); bs.box(10, 130, 32.4, 8, 2, 0.8, C.yellow, true, false);
    this.backScar = bs.mesh(this.woundMat, 1); this.backScar.visible = false; this.group.add(this.backScar);
    for (let k = 0; k < 3; k++) this.mote(drone(), 104 + k * 14, 96 + k * 34, k % 2 ? -0.5 : 0.42, k * 2.1, 0.75, 0, 0, 4);
    // the pauldrons are drawn wider than the Titan was before; the ship can only strike their inner half, so it is no harder to fly past
    for (const sx of [1, -1]) this.solids.push({ x0: Math.min(sx * 39, sx * 64), x1: Math.max(sx * 39, sx * 64), y0: 111, y1: 135, z0: -17, z1: 21 });
    // and the chest and belly stand back from the core between them, so that shots from above and from the side reach it
    for (const a of this.solids) if (a.x0 < 0 && a.x1 > 0 && a.z0 < -10 && a.y1 > CORE.y - 12 && a.y0 < CORE.y + 26) {
      const z0 = a.z0; a.z0 = -1;
      for (const sx of [1, -1]) if (a.x1 > 20) this.solids.push({ x0: sx > 0 ? 20 : a.x0, x1: sx > 0 ? a.x1 : -20, y0: a.y0, y1: a.y1, z0, z1: -1 });
    }
    this.cover = chest().mesh(this.hullMat, 1); this.group.add(this.cover); this.coverDrop = 44;
    this.node('LEFT BATTERY', battery(), 61, 152, 4, 11, 120, 0, stub()); this.node('RIGHT BATTERY', battery(), -61, 152, 4, 11, 120, 0, stub());
    for (const sx of [1, -1]) {
      const node = this.node(sx > 0 ? 'LEFT ARM COUPLING' : 'RIGHT ARM COUPLING', coupling(), sx * (SH.x + 2), SH.y - 12, SH.z - 17, 9, 130, 1, stub());
      const rest = sx > 0 ? -0.4 : 0; // the fist is carried forward; the cannon already points that way
      const mesh = (sx > 0 ? fistArm() : cannonArm()).mesh(this.armMat, 1); mesh.position.set(sx * (SH.x + 4), SH.y, SH.z); mesh.rotation.set(rest, 0, sx * 0.16); this.group.add(mesh);
      this.arms.push({ mesh, node, sx, phase: 0, t: 0, a: 0, rest });
    }
    this.gat = this.part(barrels(), 0, -40, -54, this.arms[1].mesh);
    this.cannon = this.weapon('ARM CANNON', housing(), 0, MUZZLE.y + 4, MUZZLE.z + 20, 10, 140, undefined, this.arms[1].mesh);
    for (const sx of [1, -1]) this.vents.push(this.weapon(sx > 0 ? 'LEFT SHIN VENT' : 'RIGHT SHIN VENT', vent(), sx * 31, 34, -16.5, 9, 100, stub()));
    this.setCore(reactor(), 0, CORE.y, CORE.z, 11, 680, 'TITAN CORE');
    this.beam = this.addBeam((o) => { this.wp(0, CORE.y, -30, o); });
    this.stageText = [['DESTROY THE SHOULDER BATTERIES', '', ''], ['BREAK THE ARM COUPLINGS', 'BATTERIES DOWN', 'IT IS RAISING ITS ARMS']];
    this.coreText = 'DESTROY THE TITAN CORE'; this.openText = ['CHEST ARMOUR FAILING', 'HIT THE CORE'];
    this.rageText = ['THE TITAN IS OVERHEATING', 'FINISH THE CORE']; this.rageCol = C.magma;
    this.openRadio = BOSS_RADIO.draxis.open; this.rageRadio = BOSS_RADIO.draxis.rage;
    this.dyingText = 'TITAN CORE CRITICAL'; this.doneText = 'MAGMA TITAN DESTROYED';
    this.ready(0);
  }

  protected onReset(): void {
    this.tShot = 2; this.burst = 0; this.tBurst = 0; this.podI = 0; this.tArm = 3; this.armI = 0; this.tBeam = 4; this.tErupt = 3; this.tFan = 3; this.sigI = 0;
    for (const a of this.arms ?? []) { a.mesh.visible = true; a.phase = 0; a.t = 0; a.a = 0; a.mesh.rotation.set(a.rest, 0, a.sx * 0.16); a.mesh.position.set(a.sx * (SH.x + 4), SH.y, SH.z); }
    this.headP = -0.3; this.spin = 0; this.kick = 0; this.puffT = 0; this.blown = false; this.armV = 0;
    this.group.rotation.set(0, 0, 0);
    if (this.cap) { this.cap.visible = true; this.backScar.visible = false; for (const q of [...this.stacks, ...this.fins]) q.visible = true; this.pose(0); }
  }

  // An arm comes off with its coupling.
  protected onNodeDown(n: BNode): void {
    const a = this.arms.find((q) => q.node === n);
    if (!a) return;
    a.mesh.visible = false; a.phase = 0;
    if (a === this.arms[1]) this.loseWeapon(this.cannon, false); // the cannon goes with its arm
    const w = this.w;
    for (let k = 0; k < 5; k++) { this.wp(a.sx * (SH.x + 4), SH.y - 14 - k * 16, SH.z - 6); w.particles.explosion(v1.x, v1.y, v1.z, rand(9, 14), [D.bas2, C.graphite, D.iron]); }
    this.wp(a.sx * (SH.x + 4), 6, SH.z - 6); w.audio.slam(v1); w.shake(1);
  }

  // The ground breaks open in a line from the Titan to where the ship is.
  private fissure(n: number, r: number): void {
    const o = this.origin, P = this.w.flight.pos, dx = P.x - o.x, dz = P.z - o.z;
    for (let i = 0; i < n; i++) { const k = (i + 1) / n; this.erupt(o.x + dx * k + (i < n - 1 ? rand(-14, 14) : 0), o.z + dz * k, r, 1.15 + i * 0.16, 1.3, 190, 16, C.magma, C.amber); }
  }

  // 0.19, one set piece for each phase: rockets marked across the ship's path, a slam that sends a
  // shockwave along the platform, and once the core is open a beam swung flat across the arena.
  protected signature(stage: number): void {
    const o = this.origin, chest = (out: THREE.Vector3) => { this.wp(0, CORE.y, -30, out); };
    const slam = () => this.tell('GROUND SLAM', 'CLIMB OVER IT', (out) => { this.wp(0, 24, -34, out); }, 1.3, C.magma, () => this.pat.ring(o.x, o.z, 140, 780, 48, 16, C.magma, C.amber));
    if (stage === 0) this.tell('ROCKET RAIN', 'FLY THROUGH THE GAP', (out) => { this.wp(0, 150, -12, out); }, 1.3, C.orange, () => this.pat.mortar(5, 26, 1.5, 14, C.magma, C.amber));
    else if (stage > 0 || (this.rage && this.sigI++ % 2 === 1)) slam();
    else this.tell('REACTOR SCYTHE', 'CLIMB OR DIVE', chest, 1.2, C.magma, () => this.pat.scythe(chest, 110, 0.9, 1.6, 18, C.magma, 7));
  }

  protected fight(dt: number, dist: number, core: boolean): void {
    if (!this.seen) return;
    const w = this.w, k = this.wk, vents = this.vents.filter((q) => q.alive).length; // a weapon shot off takes its attack with it
    // plasma in bursts of three from whatever can still fire
    this.tShot -= dt;
    if (this.tShot <= 0) { this.tShot = (core ? 3.2 : this.stage ? 2.8 : 2.3) * k; this.burst = this.rage ? 4 : 3; this.tBurst = 0; }
    if (this.burst > 0) {
      this.tBurst -= dt;
      if (this.tBurst <= 0) {
        this.tBurst = 0.28; this.burst--;
        // rockets from the shoulder batteries and plasma from the arm cannon, turn about; then whatever is left
        const pods = this.nodes.filter((n) => n.alive && n.stage === 0), gun = this.arms[1];
        const plasma = gun.mesh.visible && this.cannon.alive && gun.phase === 0 && (this.podI++ % 2 === 1 || !pods.length);
        if (plasma) { gun.mesh.updateWorldMatrix(true, false); gun.mesh.localToWorld(v1.set(0, MUZZLE.y, MUZZLE.z)); this.w.particles.sparks(v1.x, v1.y, v1.z, C.magma, 5, 40); this.kick = 1; this.spin = 14; }
        else if (pods.length) v1.copy(pods[this.podI % pods.length].pos); else this.wp(0, 140, -16);
        this.aimed(v1, 165, 9, plasma ? C.magma : C.orange, plasma ? 7 : 5, plasma ? 4.2 : 3.2);
      }
    }
    if (!core && this.stage > 0) {
      // the arms: up, a breath, down, and the platform splits
      this.tArm -= dt;
      const live = this.arms.filter((a) => a.node.alive && a.phase === 0);
      if (this.tArm <= 0 && live.length) { this.tArm = 4.6 * k; const a = live[this.armI++ % live.length]; a.phase = 1; a.t = 0; w.audio.charge(a.node.pos); }
    }
    if (core) {
      this.tBeam -= dt; this.tErupt -= dt; this.tFan -= dt;
      if (this.tBeam <= 0 && dist > 120) { this.tBeam = (this.rage ? 4.2 : 6.2) * k; this.fireBeam(this.beam, 1.5, 0.9, 1.0, 22, C.magma, 8); }
      if (this.tErupt <= 0 && vents > 0) {
        this.tErupt = (this.rage ? 3.2 : 4.6) * k * (vents < 2 ? 1.6 : 1);
        if (this.rage) { const P = w.flight.pos; for (let i = 0; i < 4; i++) { const a = i * 1.5708 + this.time; this.erupt(P.x + Math.cos(a) * 62, P.z + Math.sin(a) * 62, 30, 1.3, 1.2, 190, 14, C.magma, C.yellow); } }
        else this.fissure(3, 34);
      }
      if (this.tFan <= 0) { this.tFan = (this.rage ? 3 : 4.4) * k; this.fan(this.core.pos, this.rage ? 7 : 5, 9, 185, 9, C.amber); }
    }
  }

  // 0.21 (M1, M3, M6): everything that moves besides its arms.
  private pose(dt: number): void {
    const t = this.time, g = this.gaze, w = this.w, dead = this.state === 'dead', dying = this.state === 'dying', asleep = !this.lit && !dead && !dying, live = this.lit && !dead;
    const want = asleep ? -0.3 : g.pitch * 0.5 - (dead || dying ? Math.min(1, this.kd * 2.2) * 0.55 : 0);
    this.headP += (want - this.headP) * (dt > 0 ? ease(dt, 0.25) : 1);
    this.helm.rotation.set(this.headP, g.yaw * 0.8, 0);
    const hot = this.k3 > 0.5, open = this.lit && g.lid < 0.97;
    this.eyeA.visible = open && !hot; this.eyeR.visible = open && hot;
    for (const e of [this.eyeA, this.eyeR]) { e.scale.y = Math.max(0.15, 1 - g.lid * 0.9); e.position.x = clamp(-g.yaw * 1.2, -0.9, 0.9); }
    // stacks pump turn about and cough smoke (flame, once it overheats); the batteries follow the ship
    this.stacks.forEach((q, i) => { q.position.y = 137 + (live && !dying ? Math.sin(t * (2.4 + this.k3 * 3) + i * Math.PI) * 2.6 : 0); });
    this.puffT -= dt;
    if (live && !dying && !this.blown && this.puffT <= 0 && w.flight.pos.distanceTo(this.core.pos) < 1400) {
      this.puffT = this.k3 > 0.5 ? 0.09 : 0.65;
      const i = Math.floor(rand(0, 2)); this.wp((i ? -1 : 1) * 20, 160, 26);
      if (this.k3 > 0.5) w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-5, 5), vy: rand(40, 70), vz: rand(2, 12), life: rand(0.5, 0.9), s0: rand(5, 8), s1: 2, c0: C.yellow, c1: C.magma, a0: 0.95, a1: 0.1 });
      else w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-3, 3), vy: rand(16, 26), vz: rand(4, 10), life: rand(1.6, 2.4), s0: 5, s1: 13, c0: D.ash, c1: C.smoke, a0: 0.7, a1: 0.03 });
    }
    this.nodes.forEach((n) => { if (n.stage === 0) { if (n.alive) n.mesh.rotation.y = g.yaw * 0.6; else if (n.stub) n.stub.visible = this.k1 < 0.04; } });
    // the pauldron tops lift once the batteries are gone; the clamps open round the core; the cap rises off the reactor; the fins fan out in its rage
    const idle = live && !dying ? 1 : 0; // it breathes: the pauldron tops ride its shoulders and the folded fins tick in the heat
    this.pads.forEach((q, i) => { const sx = i ? -1 : 1; q.position.y = 143 + this.k1 * 6 + idle * Math.sin(t * 1.5) * 0.5; q.rotation.z = -sx * this.k1 * 0.3; });
    this.clamps.forEach((q, i) => { q.rotation.y = (i ? -1 : 1) * this.k2 * 1.15; });
    this.cap.position.y = 139 + this.k2 * 7 + (this.k3 > 0.5 ? Math.sin(t * 30) * 0.4 : 0); this.capGlow.visible = this.lit && this.k2 > 0.05 && !this.blown;
    this.fins.forEach((q, i) => { const sx = i < 3 ? 1 : -1, k = i % 3; q.rotation.y = sx * this.k3 * (0.25 + k * 0.42); q.rotation.x = -this.k3 * 0.12 * k + idle * Math.sin(t * 7 + i * 1.3) * 0.035; q.scale.setScalar(0.55 + 0.45 * this.k3); });
    this.banners.forEach((q, i) => { q.rotation.x = Math.sin(t * (1.3 + this.k3 * 2) + i * 2) * (0.07 + this.k3 * 0.12) + 0.04; });
    // the barrels spin up to fire and run down after
    this.spin += ((this.beams.some((b) => b.on === 1) ? 10 : live && !dying ? 0.7 : 0) - this.spin) * (dt > 0 ? ease(dt, 0.9) : 1);
    this.gat.rotation.z += dt * this.spin;
    this.kick = Math.max(0, this.kick - dt * 5);
  }

  // 0.21 (M10): it dies on its feet. The arms drop, the helm bows, the reactor blows out through its back
  // in a column of fire, the cannon arm falls off, and it is left standing there, bent over, burnt out.
  protected dying(e: number, dt: number, at: (x: number) => boolean): void {
    const w = this.w;
    this.group.rotation.x = -0.3 * clamp((e - 2.6) / 2.4, 0, 1) ** 2;
    if (at(2.6)) {
      this.blown = true; this.cap.visible = false; this.backScar.visible = true; for (const q of [...this.stacks, ...this.fins]) q.visible = false;
      for (let k = 0; k < 5; k++) { this.wp(rand(-22, 22), 118 + k * 9, 30 + k * 4); w.particles.explosion(v1.x, v1.y, v1.z, rand(20, 28), [C.magma, C.yellow, D.bas2], 0, 90, 60); }
      this.wp(0, 124, 30); w.audio.explosion(true, v1); w.audio.slam(v1); w.shake(1.4);
      for (let k = 0; k < 14; k++) w.particles.spawn({ x: v1.x + rand(-20, 20), y: v1.y + rand(-10, 20), z: v1.z, vx: rand(-80, 80), vy: rand(40, 190), vz: rand(40, 170), life: rand(1.4, 2.4), s0: rand(4, 9), s1: 2, c0: k % 2 ? D.bas2 : C.graphite, grav: 130, drag: 0.2, spin: rand(-7, 7) });
    }
    if (this.blown) for (let k = 0; k < 2; k++) { this.wp(rand(-12, 12), 132, 34); w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-14, 14), vy: rand(120, 230), vz: rand(30, 80), life: rand(0.5, 1), s0: rand(7, 12), s1: 3, c0: C.yellow, c1: C.magma, a0: 0.95, a1: 0.1 }); }
    const gun = this.arms[1];
    if (at(3.7) && gun.mesh.visible) { this.armV = 1; this.wp(-(SH.x + 4), SH.y, SH.z); w.particles.explosion(v1.x, v1.y, v1.z, 16, [D.bas2, C.graphite, C.magma]); w.audio.explosion(true, v1); }
    if (this.armV > 0 && gun.mesh.visible) {
      this.armV += dt * 190; gun.mesh.position.y -= this.armV * dt; gun.mesh.rotation.z -= dt * 0.9;
      if (gun.mesh.position.y < 44) { gun.mesh.visible = false; this.wp(-(SH.x + 10), 8, SH.z - 20); w.particles.explosion(v1.x, v1.y, v1.z, 18, [D.bas2, C.graphite, D.ash]); w.audio.slam(v1); w.shake(1); this.armV = 0; }
    }
  }
  protected finale(): void {
    const w = this.w, o = this.origin;
    for (let i = 0; i < 16; i++) { this.wp(rand(-16, 16), 110 + i * 16, 34 + i * 7); w.particles.explosion(v1.x, v1.y, v1.z, rand(22, 34) - i * 0.6, [C.magma, C.yellow, C.orange, D.bas2], 0, 120, 30); }
    const gy = w.ground(o.x, o.z) + 3;
    for (let i = 0; i < 44; i++) { const an = (i / 44) * Math.PI * 2; w.particles.spawn({ x: o.x + Math.cos(an) * 60, y: gy, z: o.z + Math.sin(an) * 60, vx: Math.cos(an) * 250, vy: rand(4, 18), vz: Math.sin(an) * 250, life: 1.3, s0: 9, s1: 22, c0: C.pale, c1: w.def.theme.dust[1], a0: 0.95, a1: 0.03, drag: 1.1 }); }
    for (let i = 0; i < 40; i++) { this.wp(rand(-30, 30), rand(110, 150), rand(20, 40)); w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-110, 110), vy: rand(120, 300), vz: rand(20, 190), life: rand(1.6, 2.8), s0: rand(3, 9), s1: 2, c0: this.colours[i % this.colours.length], grav: 120, drag: 0.2 }); }
  }

  protected animate(dt: number): void {
    this.pose(dt);
    const limp = this.state === 'dying' || this.state === 'dead';
    for (const a of this.arms) {
      if (!a.mesh.visible) continue;
      let want = Math.sin(this.time * 0.8 + a.sx) * 0.05;
      if (this.state === 'dormant') want = 0;
      if (limp) { a.phase = 0; want = 0.34 + Math.sin(this.time * 2.2 + a.sx) * 0.1 * (1 - this.kd); } // hanging, and swinging to a stop
      if (a.phase === 1) { a.t += dt; want = -2.5; if (a.t > 1.05) { a.phase = 2; a.t = 0; } }
      else if (a.phase === 2) {
        a.t += dt; want = -0.45;
        if (a.t > 0.2 && a.t - dt <= 0.2) { this.fissure(3, 36); this.w.audio.slam(a.node.pos); this.w.shake(0.8); }
        if (a.t > 0.9) { a.phase = 0; a.t = 0; }
      }
      a.a += (want - a.a) * Math.min(1, dt * (a.phase === 2 ? 16 : 3.6));
      a.mesh.rotation.x = a.a + a.rest * (1 - Math.min(1, Math.abs(a.a) / 0.45)) * (limp ? 1 - Math.min(1, this.kd * 3) : 1);
      if (a.sx < 0 && this.armV <= 0) a.mesh.position.z = SH.z + this.kick * 5; // the cannon arm kicks back as it fires
    }
  }

  protected introPose(t: number): void {
    // it lifts both fists as it wakes
    for (const a of this.arms) { a.a = -Math.max(0, Math.min(1, (t - 2.2) / 1.2)) * (1 - Math.max(0, Math.min(1, (t - 4.6) / 1.2))) * 1.5; a.mesh.rotation.x = a.a + a.rest * (1 - Math.min(1, Math.abs(a.a) / 0.45)); }
  }
}
