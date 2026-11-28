import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { C, N } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, Beam, BossBase, splitX, v1 } from './bosskit';
import { clamp, ease, rand } from './types';
import type { World } from './world';

// The Obsidian Dreadnought: the Legion's flagship, hanging broadside over the command arena with
// its main gun run out. It holds station: it never comes at the ship. The order of the fight is
// the brief's (external turrets, shield nodes, engines, then the core); the hull, the numbers
// and the timings are suggestions.
// 0.21 (suggestions M1 to M10): redrawn from its painting. Pale armour over a dark lower hull, a longer
// wedge of a bow, a block of superstructure at the stern with lit windows, pods and fins under the keel,
// the Legion's trident and a hull number on its flank. Its turrets and a sensor eye follow the ship, gun
// ports drop open when the turrets are gone, its armour blows off plate by plate, and it dies by breaking
// its back. What the ship can strike is the same hull as before, plus the new superstructure.
const O = N.obsidian;
const CUT = { x: 42, y: 14 }; // where its back breaks
const TRIDENT = ['10101', '10101', '11111', '00100', '00100', '00100'];
const DIGITS: Record<string, string[]> = { '0': ['111', '101', '101', '101', '111'], '7': ['111', '001', '010', '010', '010'] };

// What the ship and its shots strike. (Not drawn: `skin` is what is seen.)
function hullModel(): VoxModel {
  const m = new VoxModel();
  m.box(-6, 14, 0, 170, 12, 30, N.hull0); m.box(0, 32, 0, 212, 26, 46, O); m.box(-12, 50, 3, 150, 12, 36, N.hull1);
  for (let k = 0; k < 4; k++) m.box(116 + k * 15, 32 - k * 1.5, 0, 22, 22 - k * 4.4, 36 - k * 8, O);
  m.box(-116, 32, 2, 26, 34, 50, N.hull1); m.box(-128, 32, 16, 8, 22, 16, C.graphite);
  m.box(-36, 68, 5, 30, 26, 24, C.graphite); m.box(-36, 84, 5, 22, 8, 18, N.hull1);
  m.box(34, 60, 4, 44, 8, 26, N.hull0); m.box(70, 58, 2, 18, 5, 18, N.hull2);
  m.box(10, 5, -8, 60, 8, 12, C.graphite); m.box(10, 5, -22, 14, 10, 20, N.hull1);
  m.box(-79, 70, 16, 50, 28, 16, N.hull1); m.box(-79, 88, 15, 40, 8, 18, C.white); // the stern superstructure
  return m;
}
// The hull as it is drawn: the painting's ship, laid over the same volumes.
function skin(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  // keel and lower hull, dark; the upper works and decks in pale armour
  B(-6, 14, 0, 170, 12, 30, N.hull0); B(0, 32, 0, 212, 26, 46, O); B(-12, 50, 3, 150, 12, 36, C.white);
  for (let k = -5; k <= 4; k++) B(k * 15 - 4, 50, -15.3, 0.8, 11, 0.8, N.hullHi); // panel lines
  B(-12, 44.8, -15.4, 150, 1.4, 1, N.hull3); B(-12, 56.3, 3, 146, 0.8, 32, C.pale);
  // the bow: a long wedge, pale above and dark below, running out to a blade
  for (let k = 0; k < 4; k++) {
    const x = 116 + k * 15, y = 32 - k * 1.5, h = 22 - k * 4.4, d = 36 - k * 8;
    B(x, y, 0, 22, h, d, k % 2 ? N.hull1 : O); B(x, y + h / 2 + 0.5, 0, 22, 1.2, d + 1, C.white); B(x, y + h / 4, -d / 2 - 0.5, 21, h / 2, 1.2, k % 2 ? C.white : C.pale);
    B(x - 10.6, y + h / 4, -d / 2 - 0.7, 0.8, h / 2, 1.2, N.hullHi);
  }
  B(178, 26, 0, 22, 4, 6, C.graphite); B(193, 25.4, 0, 14, 2.6, 3, N.hull2); B(201, 25.2, 0, 4, 1.6, 1.6, C.pale);
  for (let k = 0; k < 3; k++) B(170 + k * 6, 22.6, -3.4, 3, 3, 1.4, C.pale); // teeth under the ram
  // the stern block the engines hang from
  B(-116, 32, 2, 26, 34, 50, N.hull1); B(-128, 32, 16, 8, 22, 16, C.graphite); B(-116, 49.6, 2, 24, 1.2, 46, C.white);
  for (const y of [22, 32, 42]) B(-116, y, -23.4, 24, 1.2, 1, N.hull3);
  // dark armour belts along the lower flank, and the rail they hang from
  for (let k = -3; k <= 3; k++) if (k) B(k * 26, 26.5, -23.6, 22, 11, 2.4, k % 2 ? N.hull2 : N.hull1);
  B(0, 20.4, -23.8, 190, 1.6, 2, N.iron); B(0, 33.4, -23.9, 196, 1, 2, C.graphite);
  for (let k = -9; k <= 9; k++) B(k * 10, 17.2, -15.4, 1.2, 4, 1.2, N.hull3); B(-6, 18.6, -15.8, 168, 1, 1, N.hull3); // pipework along the keel
  // bridge tower, forward deck house, masts
  B(-36, 68, 5, 30, 26, 24, C.graphite); B(-36, 84, 5, 22, 8, 18, C.white); B(-36, 88.4, 5, 18, 0.8, 14, C.pale);
  B(-30, 96, 5, 2, 16, 2, C.steel); B(-44, 92, 5, 2, 10, 2, C.steel); B(-36, 70, -7.3, 26, 14, 0.8, N.hull0);
  B(34, 60, 4, 44, 8, 26, N.hull1); B(34, 64.4, 4, 40, 0.8, 22, C.white); B(70, 58, 2, 18, 5, 18, N.hull2); B(70, 60.8, 2, 14, 0.8, 14, C.pale);
  // the superstructure at the stern: a dark block, a pale bridge on top with a red stripe, a visor across its face
  B(-79, 70, 16, 50, 28, 16, N.hull1); B(-79, 57.6, 7.4, 50, 3, 1.2, N.hull0); B(-79, 88, 15, 40, 8, 18, C.white); B(-79, 92.4, 15, 36, 0.8, 14, C.pale);
  B(-79, 79, 7.4, 46, 6, 1.2, O); B(-79, 85.4, 5.8, 40, 1.4, 0.8, C.red); B(-104.4, 70, 16, 1, 24, 12, N.hull2); B(-53.6, 70, 16, 1, 24, 12, N.hull2);
  for (const [x, h] of [[-96, 14], [-88, 8], [-66, 18], [-60, 9]]) B(x, 92 + h / 2, 20, 1.2, h, 1.2, C.steel);
  B(-66, 104, 20, 5, 0.8, 0.8, C.steel); B(-96, 96, 20, 4, 0.8, 0.8, C.steel);
  // the Legion's trident in red on the pale flank, kill marks beside it and the hull number aft (M9, suggestions)
  for (let r = 0; r < TRIDENT.length; r++) for (let c = 0; c < 5; c++) if (TRIDENT[r][c] === '1') B(40 + (2 - c) * 1.8, 54.4 - r * 1.7, -15.6, 1.8, 1.7, 0.8, C.red);
  for (let k = 0; k < 9; k++) B(30 - k * 1.6 - Math.floor(k / 5) * 1.4, 52.6, -15.6, 0.8, k % 5 === 4 ? 4 : 3, 0.8, C.red);
  '07'.split('').forEach((ch, i) => DIGITS[ch].forEach((row, r) => { for (let c = 0; c < 3; c++) if (row[c] === '1') B(-58 - i * 7 - c * 1.7, 53.6 - r * 1.7, -15.6, 1.7, 1.7, 0.8, N.hull0); }));
  // the main gun's cradle under the keel, pods along it, and the bay the core sits in
  B(10, 5, -8, 60, 8, 12, C.graphite); B(10, 9.6, -8, 56, 1.2, 14, N.hull2);
  for (const x of [-72, 92]) { B(x, 3, 2, 26, 9, 14, N.hull0); B(x, 8.4, 2, 6, 3, 6, C.graphite); B(x, 3, -5.4, 22, 5, 1, N.hull2); B(x + 10, -2, 2, 4, 2, 10, N.hull1); }
  B(0, 31, -22, 34, 22, 3, N.hull0);
  // signs of its size (M8): a rail round the deck, hatches, and two mooring cables down to the floor
  B(-12, 58.4, -14.6, 150, 0.4, 0.4, C.steel); for (let k = -7; k <= 6; k++) B(k * 10 - 7, 57.4, -14.6, 0.4, 2.2, 0.4, C.steel);
  for (const x of [-20, 22, 58]) { B(x, 38, -23.9, 2.4, 3.4, 2, N.hull0); B(x, 40.2, -24, 3, 0.6, 2, N.hull3); }
  for (const x of [-56, 96]) { B(x, -12, 4, 0.8, 40, 0.8, C.graphite); B(x, -33, 4, 3.4, 3.4, 3.4, N.hull2); }
  return m;
}
function lights(): VoxModel {
  const m = new VoxModel(), G = (x: number, y: number, z: number, w: number, h: number, col: number) => m.box(x, y, z, w, h, 1, col, true, false);
  for (let k = 0; k < 6; k++) G(-46 + k * 4, 72 + (k % 2) * 3, -7.9, 2.4, 2, C.amber); // bridge windows
  G(-36, 86, -4.4, 16, 2, C.amber); G(10, 5, -36.4, 5, 4, C.magma);
  m.box(-30, 105, 5, 2.4, 2.4, 2.4, C.red, true, false); m.box(-66, 111, 20, 2, 2, 2, C.red, true, false); m.box(-96, 106.6, 20, 1.6, 1.6, 1.6, C.red, true, false);
  // the superstructure's windows, the big panes of the bridge, and row on row of ports along the lower hull
  for (let r = 0; r < 3; r++) for (let k = 0; k < 11; k++) if ((k * 7 + r * 5) % 4) G(-99 + k * 4, 61.4 + r * 5, 7.4, 2.2, 2.4, r === 1 ? C.orange : C.amber);
  for (let k = 0; k < 5; k++) G(-93 + k * 7, 88.4, 5.4, 5, 3.4, k % 2 ? C.amber : C.orange);
  for (let r = 0; r < 2; r++) for (let k = -20; k <= 20; k++) if ((k * k * 3 + k * 5 + r * 7) % 5 > 1 && Math.abs(k * 5) > 20) G(k * 5 + r * 2, 36.4 + r * 4, -23.6, 1.2, 1.2, (k + r) % 3 ? C.amber : C.pale);
  for (const x of [-56, 96]) m.box(x, -30.6, 4, 1.4, 1.4, 1.4, C.amber, true, false);
  for (const x of [-72, 92]) G(x - 8, 3, -6.2, 3, 2, C.amber);
  return m;
}
function runLights(g: number): VoxModel { const m = new VoxModel(); for (let k = -4; k <= 4; k++) if ((k + 4) % 3 === g) m.box(k * 22 - 6, 14, -15.4, 6, 1.6, 1, C.red, true, false); return m; }
function portGlow(): VoxModel { const m = new VoxModel(); for (const x of PORTS) { m.box(x, 26, -24.2, 6, 3, 0.8, C.red, true, false); m.box(x, 26, -24.5, 3, 1.4, 0.6, C.orange, true, false); } return m; }
function ventGlow(): VoxModel { const m = new VoxModel(); for (let k = -3; k <= 3; k++) if (k !== 1 && k !== -2) m.box(k * 18 - 10, 56.9, 12, 9, 0.6, 3, N.violetHi, true, false); for (const x of [-66, -96, -30]) m.box(x, 100, x === -30 ? 5 : 20, 2.4, 2.4, 2.4, N.violetHi, true, false); return m; }
const PORTS = [-84, -58, -32, 32, 58, 84];
// A gun port's lid, round its hinge along the bottom edge.
function portLid(): VoxModel { const m = new VoxModel(); m.box(0, 3.6, 0, 10, 7.2, 1.4, N.hull3, false, false); m.box(0, 3.6, -0.8, 7, 1, 0.6, N.hull0, false, false); m.sym(4, 6.4, -0.8, 1, 1, 0.6, C.steel, false, false); return m; }
function portHole(): VoxModel { const m = new VoxModel(); for (const x of PORTS) { m.box(x, 26, -24, 9, 6.4, 0.8, O, false, false); m.box(x, 26, -24.6, 2.6, 2.6, 2.4, N.hull3, false, false); } return m; }
// The main gun on its sled, round the middle of its barrel.
function gunSled(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 14, 10, 20, N.hull1, false, false); m.box(0, 0, -11, 8, 6, 6, O, false, false);
  for (const z of [-6, 0, 6]) m.box(0, 0, z, 15.4, 11.4, 1.6, N.hull3, false, false); m.box(0, 5.6, 2, 6, 1.6, 14, C.white, false, false); m.sym(7.6, -2, 2, 1, 3, 12, C.red, false, false);
  return m;
}
function radar(): VoxModel { const m = new VoxModel(); m.box(0, 2, 0, 1.4, 4, 1.4, C.steel, false, false); m.box(0, 5.4, 0, 14, 4, 1.2, N.hull3, false, false); m.box(0, 5.4, -0.9, 10, 2, 0.8, C.pale, false, false); m.sym(6.4, 5.4, -1.4, 1.2, 5, 1.6, N.hullHi, false, false); return m; }
function eyeBar(hot: boolean): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 8, 3.6, 1, hot ? C.red : C.amber, true, false); m.box(0, 0, -0.3, 3, 2, 0.8, hot ? C.magma : C.pale, true, false); m.sym(6, 0, 0, 1.4, 1.4, 1, hot ? C.red : C.orange, true, false); return m; }
// A heat radiator: it stands up out of the deck when the ship runs wild (M3), hot down its middle.
function radiator(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 10, 13, 1.6, N.hull2, false, false); m.box(0, 6.9, 0, 11, 1, 2.2, C.white, false, false); m.box(0, -0.4, -0.9, 7.6, 9.6, 0.6, N.violet, true, false); for (const x of [-2.6, 0, 2.6]) m.box(x, -0.4, -1.1, 1.2, 9.6, 0.6, N.violetHi, true, false); for (const x of [-3, 0, 3]) m.box(x, -0.4, 0.9, 1.2, 10, 0.6, N.violet, true, false); return m; }
function keelFin(): VoxModel { const m = new VoxModel(); m.box(0, -9, 0, 18, 18, 2, N.hull2, false, false); m.box(0, -17.4, 0, 14, 1.6, 2.4, C.white, false, false); m.box(-6, -9, -1.2, 1.4, 14, 0.6, C.red, false, false); return m; }
function sternFin(): VoxModel { const m = new VoxModel(); m.box(-8, 0, 9, 22, 2, 18, C.white, false, false); m.box(-17, 0, 16, 4, 2.4, 6, C.red, false, false); m.box(-4, 1.2, 8, 12, 0.6, 10, C.pale, false, false); return m; }
function plume(): VoxModel { const m = new VoxModel(); m.box(-6, 0, 0, 12, 8, 9, C.magma, true, false); m.box(-5, 0, 0, 10, 4.4, 5, C.yellow, true, false); return m; }
function shuttle(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 3, 2.4, 7, N.hullHi, false, false); m.box(0, 1.4, -1.6, 2, 0.8, 2.4, C.amber, true, false); m.box(0, 0, 3.8, 1.8, 1.4, 0.8, C.cyan, true, false); m.sym(2.2, -0.4, 1, 1.6, 0.6, 3, N.hull2, false, false); return m; }
// One of the pale plates along its upper flank, and the frames and the wound under it.
function armour(k: number): VoxModel {
  const m = new VoxModel(), x = k * 28;
  m.box(x, 39.6, -24.2, 26, 11, 2.2, k % 2 ? C.pale : C.white, false, false); m.box(x, 44.4, -25.4, 24, 0.8, 0.6, N.hullHi, false, false); m.box(x, 34.8, -25.4, 24, 0.8, 0.6, N.hullHi, false, false);
  for (const dx of [-11, 11]) for (const dy of [-3.4, 3.4]) m.box(x + dx, 39.6 + dy, -25.4, 1, 1, 0.6, N.hull3, false, false);
  if (k === -3 || k === 2) m.box(x + 6, 39.6, -25.4, 8, 1.6, 0.6, C.red, false, false);
  return m;
}
function ribsUnder(k: number): VoxModel {
  const m = new VoxModel(), x = k * 28;
  m.box(x, 39.6, -23.3, 24, 9, 0.8, N.hull0, false, false);
  for (let j = -1; j <= 1; j++) m.box(x + j * 8, 39.6, -23.8, 1.2, 9, 0.8, N.hull2, false, false);
  m.box(x - 4, 41, -23.9, 6, 1.2, 0.6, N.violetHi, true, false); m.box(x + 5, 37.4, -23.9, 1.2, 4, 0.6, C.red, true, false); m.box(x + 2, 38.6, -23.9, 5, 1, 0.6, C.orange, true, false);
  return m;
}
function gunTurret(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 9, 16, C.graphite); m.box(0, 5.6, 1, 11, 4, 11, N.hull2);
  m.sym(3.4, 4, -10, 2.4, 2.4, 12, N.hull3); m.sym(3.4, 4, -16.4, 3, 3, 1.4, C.red, true);
  m.sym(3.4, 4, -13.6, 3.4, 3.4, 1.6, C.graphite); m.box(0, 8.4, 3, 5, 1.6, 5, C.white); m.box(-4, 9, 4, 0.8, 5, 0.8, C.steel); m.sym(8.4, 0, 2, 1, 5, 8, N.hull3); m.box(0, 2, -8.2, 4, 3, 0.8, C.red); // muzzle brakes, a pale hatch, an aerial, side plates
  return m;
}
function shieldNode(): VoxModel {
  const m = new VoxModel();
  m.box(0, -3, 0, 20, 5, 20, N.hull2); m.box(0, 4, 0, 14, 10, 14, C.cyan, true); m.box(0, 4, 0, 17, 5, 9, C.blue, true); m.box(0, 4, 0, 9, 5, 17, C.blue, true);
  m.box(0, 11, 0, 5, 5, 5, C.pale, true);
  for (const [x, z] of [[9, 9], [-9, 9], [9, -9], [-9, -9]]) { m.box(x, 2, z, 2, 9, 2, N.hull3); m.box(x, 7, z, 1.2, 1.6, 1.2, C.cyan, true); } // four pylons that hold the field
  m.box(0, -5.9, 0, 22, 1, 22, C.white);
  return m;
}
function engine(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 30, 15, 17, C.graphite); m.box(4, 0, 0, 24, 18, 12, N.hull1); m.box(-15.6, 0, 0, 2, 11, 12, C.magma, true); m.box(-17, 0, 0, 1.4, 6, 7, C.yellow, true);
  m.box(0, 0, -8.8, 18, 6, 1.4, C.orange, true);
  for (const x of [-9, -2, 5, 12]) m.box(x, 0, 0, 1.6, 19.4, 13.4, N.hull3); m.box(6, 9.6, 0, 16, 1, 8, C.white); m.box(12, 0, -9, 4, 3, 1.2, C.red); // cowl ribs, a pale back, a red mark
  return m;
}
function stub(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 12, 6, 12, O); m.box(2, 3, -2, 5, 5, 5, N.hull0); return m; }
function coreModel(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 15, 15, 12, N.violetHi, true); m.box(0, 0, 0, 19, 8, 9, N.violet, true); m.box(0, 0, 0, 8, 19, 9, N.violet, true); m.box(0, 0, -6.6, 7, 7, 2, C.pale, true);
  return m;
}
// 0.19: three weapons that can be shot off (suggestions): the muzzle of the main gun under the keel,
// the battery in the bow that sweeps the arena, and the gun on the bridge.
function muzzle(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 12, 10, 10, C.graphite); m.box(0, 0, -5.6, 8, 7, 2, N.hull2); m.box(0, 0, -6.8, 5, 4.4, 1, C.magma, true); m.sym(7, 0, 0, 2, 12, 8, N.iron);
  m.box(0, 5.8, -2, 9, 1.4, 6, C.white); m.sym(4.6, 0, -6.4, 1, 6, 1.4, N.hull3); m.box(0, -5.6, -3, 6, 1, 5, C.red);
  return m;
}
function battery(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 14, 8, 12, N.hull2); m.sym(3.4, 1, -8, 3, 3, 8, N.hull3); m.sym(3.4, 1, -12.4, 3.6, 3.6, 1.2, C.orange, true); m.box(0, 5, 1, 8, 3, 8, C.graphite);
  m.box(0, 6.8, 1, 6, 0.8, 6, C.white); m.sym(7.4, 0, 1, 1, 5, 8, N.hull3); m.sym(3.4, 1, -10, 4, 4, 1.2, C.graphite);
  return m;
}
function plate(): VoxModel {
  const m = new VoxModel();
  m.box(0, 31, -25.6, 36, 24, 3, C.graphite, false, false); m.box(0, 31, -27.4, 26, 3, 1.2, N.iron, false, false); m.box(0, 37, -27.4, 26, 1.6, 1.2, N.iron, false, false); m.box(0, 25, -27.4, 26, 1.6, 1.2, N.iron, false, false);
  return m;
}

export class Dreadnought extends BossBase {
  private main!: Beam; private second!: Beam;
  private tGun = 2; private gunI = 0; private tBeam = 5; private tFan = 3; private tSweep = 4; private baseY = 0; private sink = 0;
  private shield!: THREE.Mesh;
  private bowSrc = (o: THREE.Vector3) => { this.wp(150, 34, -8, o); };
  private gun!: BNode; private bow!: BNode; private bridge!: BNode; private sigI = 0;
  // 0.21: the two halves it breaks into, and the parts that move
  private bowG!: THREE.Group; private sternG!: THREE.Group; private fore!: THREE.Group; private aft!: THREE.Group;
  private run: THREE.Mesh[] = []; private lids: THREE.Mesh[] = []; private ports!: THREE.Mesh[]; private vents!: THREE.Mesh[];
  private sled!: THREE.Mesh; private dish!: THREE.Mesh; private eyeA!: THREE.Mesh; private eyeR!: THREE.Mesh; private kFins: THREE.Mesh[] = []; private rads: THREE.Mesh[] = []; private sFins: THREE.Mesh[] = []; private plumes: THREE.Mesh[] = [];
  private recoil = 0; private fold = 0; private broke = false;

  // Static dressing is cut at the break and hung on the half it belongs to.
  private halves(m: VoxModel, mat: THREE.Material = this.hullMat): THREE.Mesh[] {
    const [lo, hi] = splitX(m, CUT.x), out: THREE.Mesh[] = [];
    if (lo.boxes.length) out.push(this.part(lo, 0, 0, 0, this.aft, mat)); if (hi.boxes.length) out.push(this.part(hi, 0, 0, 0, this.fore, mat));
    return out;
  }
  private side(x: number): THREE.Group { return x >= CUT.x ? this.fore : this.aft; }

  constructor(w: World) {
    super(w);
    this.S = 1.6;
    this.dims = { x: 112, y: 46, z: 30, faceY: 36, faceZ: -24 };
    this.ringR = 235; this.ringY = 110; this.lapR = 270; this.lapY = 150;
    this.facePos.set(-79, 79, 6); this.glowCols = [C.red, N.violet, N.violetHi];
    // each half turns on the point where the keel breaks; inside it, everything is placed as on the whole ship
    this.bowG = this.pivot(CUT.x, CUT.y, 0); this.sternG = this.pivot(CUT.x, CUT.y, 0);
    this.fore = this.pivot(-CUT.x, -CUT.y, 0, this.bowG); this.aft = this.pivot(-CUT.x, -CUT.y, 0, this.sternG);
    this.solid(hullModel()); this.halves(skin()); this.halves(portHole()); this.halves(lights(), this.glowMat);
    for (const c of [O, N.hull1, C.white, N.hull2]) if (!this.colours.includes(c)) this.colours.push(c);
    for (let g = 0; g < 3; g++) this.run.push(...this.halves(runLights(g), this.glowMat).map((q) => { q.userData.g = g; return q; }));
    this.ports = this.halves(portGlow(), this.glowMat); this.vents = this.halves(ventGlow(), this.glowMat);
    for (const x of PORTS) this.lids.push(this.part(portLid(), x, 22.4, -24.6, this.side(x)));
    this.sled = this.part(gunSled(), 10, 5, -22, this.aft);
    this.dish = this.part(radar(), -40, 88, 10, this.aft);
    this.eyeA = this.part(eyeBar(false), -79, 79, 6.4, this.aft, this.glowMat); this.eyeR = this.part(eyeBar(true), -79, 79, 6.4, this.aft, this.glowMat);
    for (const x of [-50, 64]) this.kFins.push(this.part(keelFin(), x, 8, -9, this.side(x)));
    for (const x of [-26, -8, 10, 28, 54, 72]) this.rads.push(this.part(radiator(), x, 50, 12, this.side(x)));
    for (const sz of [1, -1]) { const f = this.part(sternFin(), -110, 50, 2 + sz * 14, this.aft); f.scale.z = sz; this.sFins.push(f); }
    for (const y of [42, 20]) this.plumes.push(this.part(plume(), -138, y, -22, this.aft, this.glowMat));
    // pale armour along the upper flank that blows off plate by plate (M2), from the bow aft
    [3, 2, 1, 0, -1, -2, -3].forEach((k, i) => this.plate(armour(k), 0.9 - i * 0.1, k * 6, 22, -46, ribsUnder(k), this.side(k * 28)));
    const c1 = new VoxModel(), c2 = new VoxModel(), c3 = new VoxModel(), K = (m: VoxModel, x: number, y: number, cw: number, ch: number, col: number = N.violetHi) => m.box(x, y, -23.7, cw, ch, 0.8, col, true, false);
    K(c1, 70, 27, 14, 1.2); K(c1, 76, 24, 1.2, 6, C.red); K(c1, -70, 28, 1.2, 8); K(c1, -66, 31, 9, 1.2, C.red);
    K(c2, 14, 22, 20, 1.2, C.orange); K(c2, 100, 30, 1.2, 10); K(c2, -96, 24, 12, 1.2); K(c2, -44, 22.4, 1.2, 5, C.orange);
    K(c3, 46, 29, 1.4, 9, C.pale); K(c3, 50, 25, 8, 1.4, C.pale); K(c3, -20, 24, 1.4, 7, C.pale); K(c3, -110, 38, 10, 1.4, C.pale);
    for (const c of [c1, c2, c3]) { const [lo, hi] = splitX(c, CUT.x), at = c === c1 ? 0.66 : c === c2 ? 0.42 : 0.2; this.crack(lo, at, this.aft); this.crack(hi, at, this.fore); }
    this.fireAt(60, 58, -4, 0.5, this.fore); this.fireAt(-50, 58, -10, 0.34, this.aft); this.fireAt(110, 44, 0, 0.22, this.fore); this.fireAt(-100, 52, 4, 0.14, this.aft);
    for (let k = 0; k < 3; k++) this.mote(shuttle(), 150 + k * 12, 16 + k * 26, k % 2 ? -0.34 : 0.3, k * 2.2, 0.26, 0, 0, 3);
    this.cover = plate().mesh(this.hullMat, 1); this.aft.add(this.cover); this.coverDrop = 30;
    const st = stub();
    this.node('FORWARD TURRET', gunTurret(), 78, 50, -16, 9, 100, 0, st); this.node('MIDSHIP TURRET', gunTurret(), 10, 61, -14, 9, 100, 0, st); this.node('AFT TURRET', gunTurret(), -78, 61, -14, 9, 100, 0, st);
    this.node('FORWARD SHIELD NODE', shieldNode(), 44, 69, 2, 10, 120, 1, st); this.node('AFT SHIELD NODE', shieldNode(), -66, 61, -4, 10, 120, 1, st);
    this.node('UPPER ENGINE', engine(), -122, 42, -22, 11, 130, 2, st); this.node('LOWER ENGINE', engine(), -122, 20, -22, 11, 130, 2, st);
    this.gun = this.weapon('MAIN GUN', muzzle(), 0, 0, -14, 9, 150, st, this.sled);
    this.bow = this.weapon('BOW BATTERY', battery(), 148, 36, -14, 8, 110, st);
    this.bridge = this.weapon('BRIDGE GUN', battery(), -36, 84, -9, 8, 110, st);
    this.setCore(coreModel(), 0, 31, -17, 11, 700, 'DREADNOUGHT CORE'); this.aft.add(this.coreMesh);
    // while the shield nodes stand, a lattice of light lies over the flank
    const sm = new VoxModel();
    for (let k = 0; k < 5; k++) sm.box(0, 16 + k * 8, -29, 200, 1, 0.6, k % 2 ? C.blue : C.cyan, true, false);
    for (let k = -5; k <= 5; k++) sm.box(k * 20, 32, -29, 1, 33, 0.6, C.cyan, true, false);
    this.shield = sm.mesh(this.glowMat, 1); this.group.add(this.shield);
    this.main = this.addBeam((o) => { this.wp(10, 5, -38, o); });
    this.second = this.addBeam((o) => { this.wp(-36, 84, -8, o); });
    this.stageText = [
      ['DESTROY THE EXTERNAL TURRETS', '', ''],
      ['DISABLE THE SHIELD NODES', 'TURRETS DOWN', 'ITS SHIELD NODES ARE EXPOSED'],
      ['KNOCK OUT THE ENGINES', 'SHIELDS DOWN', 'HIT THE ENGINES AT THE STERN'],
    ];
    this.coreText = 'DESTROY THE DREADNOUGHT CORE'; this.openText = ['POWER FAILING', 'THE CORE BAY IS OPEN'];
    this.rageText = ['THE REACTOR IS RUNNING AWAY', 'FINISH THE CORE']; this.rageCol = N.violet;
    this.openRadio = BOSS_RADIO.nexus.open; this.rageRadio = BOSS_RADIO.nexus.rage;
    this.dyingText = 'CORE BREACH'; this.doneText = 'DREADNOUGHT DESTROYED';
    this.escorts = [3, 3];
    this.ready(64);
    this.baseY = this.origin.y;
  }

  protected onReset(): void {
    this.tGun = 2; this.gunI = 0; this.tBeam = 5; this.tFan = 3; this.tSweep = 4; this.sink = 0; this.sigI = 0;
    if (this.baseY) this.origin.y = this.baseY;
    this.group.rotation.set(0, 0, 0); this.group.position.copy(this.origin);
    this.recoil = 0; this.fold = 0; this.broke = false;
    if (this.bowG) { this.bowG.rotation.set(0, 0, 0); this.sternG.rotation.set(0, 0, 0); this.pose(0); }
  }

  // 0.19, one set piece for each phase: a broadside with a gap in it, the main gun swung flat across
  // the arena, depth charges across the ship's path, and broadsides again once the core is open.
  protected signature(stage: number): void {
    const side = (out: THREE.Vector3) => { this.wp(0, 32, -30, out); };
    const broadside = (cols: number) => this.tell('BROADSIDE', 'FLY THROUGH THE GAP', side, 1.3, C.red, () => { side(v1); this.pat.wall(v1, cols, 5, 125, 8, C.red); });
    const src = this.gun.alive ? (out: THREE.Vector3) => { this.wp(10, 5, -38, out); } : this.bridge.alive ? (out: THREE.Vector3) => { this.wp(-36, 84, -8, out); } : null;
    const lance = () => this.tell('LANCE SWEEP', 'CLIMB OR DIVE', src!, 1.2, N.violetHi, () => this.pat.scythe(src!, 110, 0.9, 1.6, 18, N.violetHi, 7));
    if (stage === 1 && src) lance();
    else if (stage === 2) this.tell('DEPTH CHARGES', 'FLY THROUGH THE GAP', (out) => { this.wp(-60, 12, -10, out); }, 1.2, C.amber, () => this.pat.mortar(5, 26, 1.5, 14, C.orange, C.amber));
    else if (stage === -1 && this.rage && src && this.sigI++ % 2 === 1) lance();
    else broadside(stage === -1 ? 11 : 9);
  }

  protected fight(dt: number, dist: number, core: boolean): void {
    if (!this.seen) return;
    const k = this.wk; // (a weapon shot off takes its attack with it)
    // the main gun: a red line first, then the beam along it
    if (this.stage > 0 || core) {
      this.tBeam -= dt;
      if (this.tBeam <= 0 && dist > 140) {
        this.tBeam = (this.rage ? 4 : core ? 5.4 : 7) * k;
        if (this.gun.alive) this.fireBeam(this.main, this.rage ? 1.25 : 1.5, 1.0, 1.0, 24, C.red, 9);
        if (this.rage && this.bridge.alive) this.fireBeam(this.second, 1.9, 0.8, 1.3, 18, N.violetHi, 6);
      }
    }
    if (!core) {
      this.tGun -= dt;
      if (this.tGun <= 0) {
        const guns = this.nodes.filter((n) => n.alive && n.stage === 0);
        this.tGun = (guns.length ? 0.95 : 2.2) * k;
        if (guns.length) this.aimed(v1.copy(guns[this.gunI++ % guns.length].pos), 160, 8, C.red, 5, 2.8);
        else if (this.stage === 1) { const sn = this.nodes.filter((n) => n.alive && n.stage === 1); if (sn.length) this.fan(sn[this.gunI++ % sn.length].pos, 3, 9, 175, 8, C.cyan); }
        else if (this.bridge.alive) { this.wp(-36, 84, -8); this.aimed(v1, 165, 9, C.amber, 5, 3); }
      }
      if (this.stage === 2 && this.bow.alive) { this.tSweep -= dt; if (this.tSweep <= 0) { this.tSweep = 6.5 * k; this.sweep(this.bowSrc, 2.4, 70, 170, 7, C.orange); } }
      return;
    }
    this.tFan -= dt; this.tSweep -= dt;
    if (this.tFan <= 0) { this.tFan = (this.rage ? 2.6 : 3.6) * k; this.fan(this.core.pos, this.rage ? 7 : 5, 8, 190, 9, N.violetHi); }
    if (this.tSweep <= 0 && this.bow.alive) { this.tSweep = (this.rage ? 4.8 : 6.8) * k; this.sweep(this.bowSrc, 2.4, this.rage ? 90 : 70, 170, 7, C.orange); }
  }

  // 0.21 (M1, M3, M6, M7): everything that moves.
  private pose(dt: number): void {
    const t = this.time, g = this.gaze, w = this.w, P = w.flight.pos, dead = this.state === 'dead', dying = this.state === 'dying', live = this.lit && !dead && !dying;
    // the turrets and the bow and bridge guns turn to follow the ship
    for (const n of [...this.nodes, ...this.weapons]) {
      if (!n.alive || n.stage > 0 || n === this.gun) continue;
      const want = live ? clamp(Math.atan2(-(P.x - n.pos.x), -(P.z - n.pos.z)), -1.1, 1.1) : 0;
      n.mesh.rotation.y += (want - n.mesh.rotation.y) * (dt > 0 ? ease(dt, 0.3) : 1);
    }
    this.dish.rotation.y += dt * (live ? 1.6 + this.k3 * 3 : 0);
    // running lights chase along the keel, faster as it is hurt
    const step = Math.floor(t * (3 + (1 - this.health) * 5)) % 3;
    for (const q of this.run) q.scale.y = !live || q.userData.g === step ? 1 : 0.001;
    // gun ports drop open once the turrets are gone; the fins at the stern lift with the engines' turn; the keel fins swing down with the core bay
    this.lids.forEach((q, i) => { q.rotation.x = -clamp(this.kst[0] * 1.3 - i * 0.05, 0, 1) * 2.0; });
    for (const q of this.ports) q.visible = this.lit && this.kst[0] > 0.4;
    const trim = live ? 1 : 0; // the fins trim all the time to hold it level
    this.sFins.forEach((q, i) => { q.rotation.x = q.scale.z * (this.kst[1] * 0.5 + trim * Math.sin(t * 1.3 + i * 2.2) * 0.045); q.position.y = 50 + this.kst[1] * 3; });
    this.kFins.forEach((q, i) => { q.rotation.x = (1 - this.k2) * 1.45 + trim * Math.sin(t * 0.9 + i * 1.7) * 0.04; });
    this.plumes.forEach((q, i) => { const n = this.nodes[5 + i]; q.visible = this.lit && n.alive; q.scale.x = 0.25 + this.kst[1] * 1.5 + Math.sin(t * 31 + i * 2) * 0.12; q.scale.y = 0.8 + this.kst[1] * 0.3; });
    this.rads.forEach((q, i) => { q.position.y = 49.5 + clamp(this.k3 * 1.25 - i * 0.05, 0, 1) * 14 + (live ? Math.sin(t * 23 + i * 1.7) * 0.16 * this.k3 : 0); });
    for (const q of this.vents) q.visible = this.lit && this.k3 > 0.3 && Math.sin(t * 13) > -0.7;
    if (live && this.k3 > 0.5 && Math.random() < dt * 9) { const x = [-66, -96, -30][Math.floor(rand(0, 3))]; this.wp(x, 104, x === -30 ? 5 : 20); w.particles.sparks(v1.x, v1.y, v1.z, N.violetHi, 4, 50); }
    // the sensor eye slides along its visor after the ship, narrows, and goes red in its rage
    const hot = this.k3 > 0.5, open = this.lit && g.lid < 0.97;
    this.eyeA.visible = open && !hot; this.eyeR.visible = open && hot;
    for (const e of [this.eyeA, this.eyeR]) { e.position.x = -79 + clamp(-g.yaw * 22, -17, 17); e.scale.y = Math.max(0.12, 1 - g.lid * 0.9); e.scale.x = 1 - g.lid * 0.25; }
    // the main gun kicks back on its sled when it fires
    if (this.main.on === 2 && this.main.t < 0.1) this.recoil = 1;
    this.recoil = Math.max(0, this.recoil - dt * 1.6); this.sled.position.z = -22 + this.recoil * this.recoil * 7;
  }

  // 0.21 (M10): it breaks its back. Blasts walk from the bow to the stern, the keel goes amidships, and the
  // two halves fold up from the break as it comes down.
  protected boom(e: number): void {
    const w = this.w, k = clamp(e / 2.9, 0, 1);
    if (e < 2.9) this.wp(150 - k * 270 + rand(-14, 14), rand(20, 60), rand(-24, 10)); else this.wp(CUT.x + rand(-30, 30), rand(10, 50), rand(-24, 10));
    w.particles.explosion(v1.x, v1.y, v1.z, rand(9, 16), this.colours);
    w.audio.explosion(Math.random() < 0.3, v1); w.shake(0.35);
  }
  protected dying(e: number, dt: number, at: (x: number) => boolean): void {
    const w = this.w;
    if (at(2.9)) {
      this.broke = true;
      for (let k = 0; k < 6; k++) { this.wp(CUT.x + rand(-8, 8), 10 + k * 8, rand(-20, 16)); w.particles.explosion(v1.x, v1.y, v1.z, rand(18, 26), [N.violetHi, C.pale, O, N.hull2]); }
      this.wp(CUT.x, 30, -10); w.audio.explosion(true, v1); w.audio.slam(v1); w.shake(1.6);
      for (let k = 0; k < 20; k++) w.particles.spawn({ x: v1.x + rand(-6, 6), y: v1.y + rand(-20, 24), z: v1.z + rand(-10, 20), vx: rand(-90, 90), vy: rand(-40, 150), vz: rand(-130, 40), life: rand(1.4, 2.6), s0: rand(4, 9), s1: 2, c0: k % 3 ? O : C.white, grav: 120, drag: 0.2, spin: rand(-7, 7) });
      for (const n of [...this.nodes, ...this.weapons]) { n.mesh.visible = false; if (n.stub) n.stub.visible = false; } // what was bolted to it is shaken off
    }
    if (this.broke) { this.fold = Math.min(0.1, this.fold + dt * 0.05); this.bowG.rotation.z = this.fold; this.sternG.rotation.z = -this.fold * 0.7; }
  }
  protected onDead(): void { for (const n of [...this.nodes, ...this.weapons]) if (n.stub) n.stub.visible = false; }

  protected animate(dt: number): void {
    this.shield.visible = this.state === 'turrets' && this.stage <= 1 && Math.sin(this.time * 9) > -0.6 && this.nodes.some((n) => n.alive && n.stage === 1);
    this.pose(dt);
    if (this.state === 'dead' && this.sink < 1) {
      // the wreck comes down on the arena floor where it broke, and the two halves fold up from the break
      this.sink = Math.min(1, this.sink + dt * 0.22);
      const k = this.sink * this.sink * (3 - 2 * this.sink);
      this.origin.y = this.baseY - 70 * k; this.group.position.y = this.origin.y; this.group.rotation.x = 0.05 * k;
      this.bowG.rotation.z = 0.1 + 0.14 * k; this.sternG.rotation.z = -0.07 - 0.11 * k;
    }
  }
}
