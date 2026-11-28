import { C, D, L, N, V } from '../palette';
import type { EnemyKind, Skin } from '../level/level';
import { VoxModel } from '../render/voxel';
import {
  DRONE_SCALE, GUNSHIP_SCALE, RAZOR_SCALE, SANDSTING_SCALE, SHIELDER_SCALE, SKIFF_SCALE, TURRET_SCALE,
  gunship, hunterDrone, razorwing, sandSkiff, sandsting, shieldDrone, turretBase, turretHead,
} from './models';

// The enemy craft of the other four worlds. Two are new machines from the brief (the Scythe
// energy ship and the Phase Hunter); the Verdant Ascendancy has two living ships of its own; the
// rest are the Koran hulls in each faction's colours. All of it is original box-built work, and
// every name and design here is a suggestion, not canon.

// The same model in other colours.
export function recolour(build: () => VoxModel, map: [number, number][]): () => VoxModel {
  const m = new Map(map);
  return () => { const o = build(); for (const b of o.boxes) { const c = m.get(b.col); if (c !== undefined) b.col = c; } return o; };
}

// ---- Scythe energy ship ------------------------------------------------------------
// A dark spine carrying one large red emitter, between two blades that reach out from the
// shoulders and curve forward and in like a sickle. The inner edge of each blade glows.
export function scythe(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, -1, 3.4, 3, 12, C.shadow);
  m.box(0, 0.2, -8, 2.6, 2.4, 3, C.graphite);
  m.box(0, 1.8, -2, 2, 0.8, 7, D.iron);
  m.box(0, 2.3, -1, 0.8, 0.3, 4, C.magma, true);
  // emitter: socket, lens, hot centre
  m.box(0, 0, 5.4, 4.6, 4.6, 1.2, C.navy);
  m.box(0, 0, 6.1, 3.4, 3.4, 0.7, C.red, true);
  m.box(0, 0, 6.5, 1.4, 1.4, 0.4, C.pale, true);
  const seg: [number, number, number, number][] = [
    [3.4, 0, -3, 5], [5.6, 0.3, -1.5, 5.5], [7.6, 0.5, 1, 6], [9, 0.4, 4, 6], [9.6, 0.1, 7.5, 5.5], [9.2, -0.3, 10.6, 4.6], [8, -0.6, 13.2, 3.6], [6.4, -0.8, 15.2, 2.6],
  ];
  seg.forEach(([x, y, z, ch], i) => {
    m.sym(x, y, z, 1.9, 0.9, ch, i % 2 ? C.graphite : C.shadow);
    m.sym(x - 1.05, y, z, 0.35, 0.5, ch, C.magma, true);
    if (i % 3 === 1) m.sym(x + 0.2, y + 0.55, z, 1.2, 0.2, ch * 0.6, D.iron);
  });
  m.sym(5.2, -0.9, 16.6, 1, 0.6, 1.8, C.red);
  // engines and a tall fin
  m.sym(1.6, 0, -9.7, 1.6, 1.6, 0.6, C.magma, true);
  m.box(0, 3, -6, 0.6, 3, 4, C.graphite);
  m.box(0, 4.8, -7.4, 0.6, 1.4, 2.6, C.red);
  return m;
}
export const SCYTHE_SCALE = 1.05;

// ---- Phase Hunter ---------------------------------------------------------------------
// A flat, faceted stealth hull with two prongs swept forward past the nose, a violet slot
// through its middle where the phase core shows, and canted fins. Affiliation is provisional.
export function phaseHunter(): VoxModel {
  const m = new VoxModel(), VI = V.violet, VH = V.violetHi;
  m.box(0, 0, 0, 4, 2.6, 13, C.shadow);
  m.box(0, 0.3, 7.6, 2.6, 1.8, 4, C.graphite);
  m.box(0, 0.2, 10.6, 1.2, 1, 2.6, C.navy);
  m.box(0, 1.6, 1.5, 2.4, 0.8, 5, C.navy);
  m.box(0, 1.95, 2.4, 1.4, 0.4, 2.2, VI, true);
  // the phase core
  m.box(0, 0, -1.6, 4.4, 1.2, 2.2, VI, true);
  m.box(0, 0, -1.6, 4.8, 0.5, 1, VH, true);
  for (let i = 0; i < 6; i++) {
    const x = 3.4 + i * 1.9, z = -3 + i * 2.6, ch = 7 - i * 0.9, y = -0.2 - i * 0.15;
    m.sym(x, y, z, 2, 0.7, ch, i % 2 ? C.graphite : C.shadow);
    m.sym(x, y, z + ch / 2 + 0.2, 2, 0.4, 0.4, VI, true);
  }
  m.sym(13.6, -1, 12.8, 0.8, 0.6, 3.2, VH, true);
  m.sym(2.2, 1.6, -6, 0.6, 2.6, 4, C.graphite);
  m.sym(2.8, 3.2, -7.4, 0.6, 1.4, 2.6, VI);
  m.box(0, 0, -7, 3, 1.4, 0.6, VH, true);
  return m;
}
export const PHASE_SCALE = 1.2;

// ---- Verdant Thornwing ------------------------------------------------------------------
// A living fighter: a ribbed ivory body tapering to a thorn, leaf wings in stepped arcs with a
// pale vein down each, seed pods for guns and a violet core glowing on its back.
export function thornwing(): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < 6; i++) { const w = 3.6 - Math.abs(i - 2) * 0.45; m.box(0, 0, -5 + i * 2.6, w, w * 0.8, 2.2, i % 2 ? C.pale : V.leafHi); }
  m.box(0, -0.2, 10.4, 1.2, 1, 3, C.pale);
  m.box(0, -0.2, 12.6, 0.6, 0.6, 2, V.emerald);
  m.box(0, 1.35, 1, 1.6, 0.8, 3.4, V.violetHi, true);
  const seg: [number, number, number, number, number][] = [
    [3, 0.2, 0, 6.5, V.emerald], [4.8, 0.5, -1, 6, V.moss], [6.6, 0.7, -2.4, 5.2, V.leaf], [8.2, 0.6, -4, 4.4, V.moss], [9.6, 0.3, -5.8, 3.4, V.emerald], [10.8, -0.2, -7.6, 2.4, V.leaf],
  ];
  for (const [x, y, z, ch, col] of seg) { m.sym(x, y, z, 1.8, 0.6, ch, col); m.sym(x, y + 0.36, z, 0.5, 0.2, ch * 0.8, V.leafHi); }
  m.sym(11.8, -0.5, -9.4, 0.7, 0.6, 2.4, C.pale);
  m.sym(5, -0.8, 1.6, 1.2, 1.2, 3.4, V.emerald);
  m.sym(5, -0.8, 3.6, 0.8, 0.8, 0.6, V.violetHi, true);
  m.sym(1.2, 0, -7.6, 0.8, 0.8, 4, V.moss);
  m.sym(1.4, -0.2, -10.4, 0.6, 0.6, 3, V.leaf);
  m.box(0, 0, -6.6, 1.8, 1.6, 0.6, V.violetHi, true);
  return m;
}
export const THORN_SCALE = 0.85;

// ---- Verdant spore drone ---------------------------------------------------------------
// A round seed pod with one violet eye, four petals swept back and a glowing stamen.
export function sporeDrone(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 4.4, 4.4, 4.4, V.moss);
  m.box(0, 0, 0, 5.2, 3, 3, V.emerald);
  m.box(0, 0, 0, 3, 5.2, 3, V.emerald);
  m.box(0, 0, 2.5, 2.8, 2.8, 0.6, V.earth0);
  m.box(0, 0, 2.9, 2, 2, 0.5, V.violetHi, true);
  m.box(0, 0, 3.2, 0.8, 0.8, 0.3, C.pale, true);
  for (const sy of [1, -1]) { m.sym(3.6, sy * 2.4, -1.4, 2.6, 0.7, 4.4, V.leaf); m.sym(5.4, sy * 3.4, -3, 1.8, 0.6, 3.6, V.leafHi); }
  m.box(0, 3.5, -1, 0.8, 2.4, 0.8, C.pale);
  m.box(0, 4.9, -1, 1.3, 1, 1.3, V.violetHi, true);
  m.box(0, 0, -2.6, 2, 2, 0.5, V.violetHi, true);
  return m;
}
export const SPORE_SCALE = 1.1;

type Skins = Partial<Record<EnemyKind, Skin>>;

// ---- Verdant Ascendancy (Velta): pale green, emerald, ivory, a little violet ---------------
const VG: [number, number][] = [
  [C.graphite, V.emerald], [C.gunmetal, V.moss], [C.shadow, V.earth0], [C.darkred, C.pale], [C.red, V.violet], [C.rustDeep, V.earth1],
  [C.orange, V.violetHi], [C.magma, V.violetHi], [C.amber, V.violetHi], [C.rust, V.leaf], [C.desert2, V.leafHi], [C.desert, V.leaf], [C.steel, C.pale], [C.teal, V.violetHi],
];
export const VERDANT: Skins = {
  sandsting: { key: 'v-ss', build: thornwing, scale: THORN_SCALE, name: 'THORNWING', shot: V.violetHi },
  razorwing: { key: 'v-rz', build: recolour(razorwing, VG), scale: RAZOR_SCALE, name: 'BLADEWING', shot: V.violetHi },
  drone: { key: 'v-dr', build: sporeDrone, scale: SPORE_SCALE, name: 'SPORE DRONE', shot: V.leafHi },
  gunship: { key: 'v-gs', build: recolour(gunship, VG), scale: GUNSHIP_SCALE, name: 'BLOOM CARRIER', shot: V.violetHi },
  shielder: { key: 'v-sh', build: recolour(shieldDrone, VG), scale: SHIELDER_SCALE, name: 'CANOPY WARD' },
  turret: { key: 'v-t', build: recolour(turretBase, VG), head: recolour(turretHead, VG), scale: TURRET_SCALE, name: 'THORN POD', shot: V.violetHi },
};

// ---- Obsidian Legion (Draxis and Nexus): black, gunmetal, dark red, magma orange --------------
const LG: [number, number][] = [
  [C.sand, C.graphite], [C.desert, C.gunmetal], [C.desert2, C.gunmetal], [C.rust2, D.iron], [C.rust, D.obsidian], [C.rustDeep, D.obsidian],
  [C.teal, C.magma], [C.pale, C.steel], [C.graphite, D.obsidian], [C.gunmetal, C.graphite], [C.darkred, D.iron],
];
export const LEGION: Skins = {
  sandsting: { key: 'l-ss', build: recolour(sandsting, LG), scale: SANDSTING_SCALE, name: 'LEGION DART' },
  razorwing: { key: 'l-rz', build: recolour(razorwing, LG), scale: RAZOR_SCALE, name: 'LEGION RAZOR' },
  drone: { key: 'l-dr', build: recolour(hunterDrone, LG), scale: DRONE_SCALE, name: 'LEGION SEEKER' },
  gunship: { key: 'l-gs', build: recolour(gunship, LG), scale: GUNSHIP_SCALE, name: 'LEGION BULWARK' },
  shielder: { key: 'l-sh', build: recolour(shieldDrone, LG), scale: SHIELDER_SCALE, name: 'AEGIS DRONE' },
  skiff: { key: 'l-sk', build: recolour(sandSkiff, LG), scale: SKIFF_SCALE, name: 'LEGION SKIMMER' },
  turret: { key: 'l-t', build: recolour(turretBase, LG), head: recolour(turretHead, LG), scale: TURRET_SCALE, name: 'FLAK BATTERY' },
};

// ---- Lyria's garrison (a suggestion: the brief leaves this world open): dark rock hulls with
// violet and aurora lamps, so they read against snow --------------------------------------------
const FG: [number, number][] = [
  [C.sand, L.rock], [C.desert, L.ice1], [C.desert2, L.ice1], [C.rust2, L.violet], [C.rust, L.deep], [C.rustDeep, L.deep],
  [C.teal, L.aurora], [C.graphite, L.rock], [C.gunmetal, L.ice1], [C.shadow, L.deep], [C.darkred, L.violet], [C.red, L.violetHi],
  [C.orange, L.aurora], [C.magma, L.violetHi], [C.amber, L.aurora], [D.iron, L.violet],
];
export const FROST: Skins = {
  sandsting: { key: 'f-ss', build: recolour(sandsting, FG), scale: SANDSTING_SCALE, name: 'FROST DART', shot: L.violetHi },
  razorwing: { key: 'f-rz', build: recolour(razorwing, FG), scale: RAZOR_SCALE, name: 'FROST RAZOR', shot: L.violetHi },
  drone: { key: 'f-dr', build: recolour(hunterDrone, FG), scale: DRONE_SCALE, name: 'SIGNAL DRONE', shot: L.aurora },
  gunship: { key: 'f-gs', build: recolour(gunship, FG), scale: GUNSHIP_SCALE, name: 'FROST BULWARK', shot: L.violetHi },
  shielder: { key: 'f-sh', build: recolour(shieldDrone, FG), scale: SHIELDER_SCALE, name: 'AEGIS DRONE' },
  skiff: { key: 'f-sk', build: recolour(sandSkiff, FG), scale: SKIFF_SCALE, name: 'ICE SKIMMER', shot: L.aurora },
  scythe: { key: 'f-sc', build: recolour(scythe, FG), scale: SCYTHE_SCALE, name: 'SCYTHE' },
  turret: { key: 'f-t', build: recolour(turretBase, FG), head: recolour(turretHead, FG), scale: TURRET_SCALE, name: 'ICE BATTERY', shot: L.violetHi },
};
// N is imported so that the Nexus palette's own violet stays the one named in this file's notes.
void N;
