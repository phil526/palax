import {livery} from './livery';
import {airframe,exhaust,nozzleLight} from './airframe';
import * as THREE from 'three';
import { C } from '../palette';
import { VoxModel } from '../render/voxel';
import { voxMaterial } from '../render/materials';

// ---- Sunlance N-01 -----------------------------------------------------------------------
// After the Sunlance sheet: a white needle-nosed interceptor in layered plates, orange leading
// edges and wing tips, an amber canopy with Nero inside, a graphite belly, twin MV-7 pulse
// engines, canted twin fins and N-01 on the left wing. Faces +Z, +Y up, +X is the left wing.
// Units are voxels; everything is drawn SUNLANCE_SCALE times that size.
export const SUNLANCE_SCALE = 0.55;

// Paint schemes. Colours are swapped box by box when the model is built.
export type Paint = 'white' | 'graphite' | 'gold' | 'camo' | 'crimson' | 'frost' | 'midnight';
export const PAINTS: Paint[] = ['white', 'graphite', 'gold', 'camo', 'crimson', 'frost', 'midnight'];
// 0.24 (S9): three more schemes. Their names and what earns them are suggestions.
export const PAINT_NAMES: Record<Paint, string> = { white: 'RESISTANCE WHITE', graphite: 'STEALTH GRAPHITE', gold: 'SOLARIS GOLD', camo: 'DESERT CAMO', crimson: 'CRIMSON ACE', frost: 'FROST BLUE', midnight: 'MIDNIGHT VIOLET' };
export const PAINT_LOCKS: Record<Paint, string> = { white: '', graphite: 'BEAT THE SCRAP-HAULER', gold: 'SCORE 8000 IN ONE RUN', camo: 'DESTROY 50 ENEMIES IN ONE RUN', crimson: 'REACH A X5 KILL CHAIN', frost: 'FINISH THE LYRIA MISSION', midnight: 'EARN AN S GRADE' };
const CAMO = [C.sand, C.desert2, C.rust2, C.sand, C.desert];

export function paintModel(m: VoxModel, p: Paint): VoxModel {
  if (p === 'white') return m;
  for (const b of m.boxes) {
    if (b.emi) continue;
    const c = b.col;
    if (p === 'graphite') b.col = c === C.white ? C.graphite : c === C.pale ? C.gunmetal : c === C.graphite ? C.shadow : c === C.orange ? C.steel : c === C.navy ? C.steel : c;
    else if (p === 'gold') b.col = c === C.white ? C.amber : c === C.pale ? C.yellow : c === C.orange ? C.white : c === C.steel ? C.rust2 : c;
    else if (p === 'crimson') b.col = c === C.white ? C.red : c === C.pale ? C.darkred : c === C.orange ? C.pale : c === C.navy ? C.pale : c;
    else if (p === 'frost') b.col = c === C.white ? C.ice : c === C.pale ? C.white : c === C.orange ? C.blue : c;
    else if (p === 'midnight') b.col = c === C.white ? C.shadow : c === C.pale ? C.violet : c === C.orange ? C.cyan : c === C.navy ? C.pale : c === C.graphite ? C.navy : c;
    else {
      const h = Math.abs(Math.floor(Math.abs(b.x) * 0.55 + 3) * 7 + Math.floor(b.z * 0.4 + 40) * 13 + Math.floor(b.y + 20) * 5) % CAMO.length;
      b.col = c === C.white ? CAMO[h] : c === C.pale ? C.sandHi : c === C.orange ? C.rustDeep : c === C.navy ? C.rustDeep : c;
    }
  }
  return m;
}
// The canopy glass: amber, except on the gold ship where amber would vanish into the hull.
const glassCol = (p: Paint) => (p === 'gold' ? C.cyan : C.amber);

// 0.24: what is fitted to the ship beyond its paint: nose art, kill marks, and the upgrades that can be seen.
export interface Fit { art: number; marks: number; bosses: number; armour: number; tank: number; coils: number; cooling: number; racks: number; bay: number }
export const NO_FIT: Fit = { art: 0, marks: 0, bosses: 0, armour: 0, tank: 0, coils: 0, cooling: 0, racks: 0, bay: 0 };
export const ART_NAMES = ['NONE', 'SHARK TEETH', 'SUNBURST', 'CHEQUERS', 'FLAMES']; // (S9) suggestions
// The nose, drawn out to a point: y, z centre, width, height, length of each section.
const NOSE: [number, number, number, number, number][] = [
  [-0.2, 7, 3.2, 2.6, 4], [-0.4, 10.5, 2.5, 2.1, 3], [-0.55, 13.4, 1.9, 1.65, 2.8], [-0.65, 15.9, 1.4, 1.25, 2.2],
  [-0.72, 17.9, 1.0, 0.9, 1.8], [-0.76, 19.5, 0.65, 0.6, 1.4],
];
// the section a station along the nose lies in: its middle height, width and height
const noseAt = (z: number) => { const q = NOSE.find((n) => z <= n[1] + n[4] / 2 + 0.001) ?? NOSE[NOSE.length - 1]; return { y: q[0], w: q[2], h: q[3] }; };

export function sunlanceBody(art = 0): VoxModel {
  const m = new VoxModel();
  // fuselage
  m.box(0, 0, -1, 4, 3, 12, C.white);
  // a long nose drawn out to a point, each section with a plate laid on top
  const nose = NOSE;
  for (const [y, z, w, h, d] of nose) {
    m.box(0, y, z, w, h, d, C.white);
    if (w > 0.9) m.box(0, y + h / 2 + 0.05, z, w * 0.62, 0.14, d * 0.8, C.pale, false, false);
  }
  m.box(0, -0.78, 20.8, 0.38, 0.36, 1.2, C.orange);
  m.box(0, -0.78, 21.7, 0.2, 0.2, 0.7, C.orange);
  // orange chevrons down the nose
  m.sym(1.52, 0.2, 8.2, 0.3, 1.3, 3.6, C.orange, false, false);
  if (!art) { // nose art, when it is carried, is painted where the two forward chevrons were
    m.sym(1.2, 0, 11.4, 0.3, 1.0, 2.4, C.orange, false, false);
    m.sym(0.92, -0.2, 14, 0.25, 0.8, 1.8, C.orange, false, false);
  }
  // graphite belly
  m.box(0, -1.75, 2, 2.6, 0.7, 13, C.graphite);
  m.box(0, -1.6, 10.5, 1.6, 0.5, 5, C.graphite);
  m.box(0, -1.45, 14.5, 1.0, 0.4, 3.4, C.graphite, false, false);
  // layered plates on the back and flanks, with seams between them
  m.box(0, 1.58, -3.6, 3.0, 0.16, 5.2, C.pale, false, false);
  m.box(0, 1.56, -0.8, 3.6, 0.14, 0.3, C.steel, false, false);
  m.sym(2.08, 0.5, -3.4, 0.16, 1.5, 4.6, C.pale, false, false);
  m.sym(2.1, -0.6, -3.4, 0.2, 0.4, 3, C.graphite, false, false);
  m.sym(2.08, 0.4, 3.6, 0.16, 1.2, 2.2, C.pale, false, false);
  // cockpit tub, seat, sill and frame (the glass and Nero are parts of their own)
  m.box(0, 1.62, 4.5, 1.9, 0.26, 4.8, C.shadow, false, false);
  m.box(0, 2.2, 2.5, 1.4, 1.4, 0.4, C.graphite, false, false);
  m.sym(1.05, 1.7, 4.6, 0.22, 0.3, 5.2, C.graphite, false, false);
  // (the canopy's hoops lift with the glass: sunlanceFrame)
  m.box(0, 1.85, 7.4, 1.5, 0.5, 0.5, C.graphite, false, false);
  m.box(0, 1.7, 1.5, 2.3, 1.3, 1.2, C.graphite);
  // side intakes with cyan glow strips
  m.sym(2.3, 0.1, 0.6, 1, 1.8, 3.6, C.graphite);
  m.sym(2.9, -0.2, 0.6, 0.25, 0.5, 3, C.cyan, true);
  m.sym(2.05, -0.3, 5.4, 0.2, 0.4, 3.2, C.cyan, true);
  // dorsal stripe and spine
  m.box(0, 1.66, -1.7, 4.2, 0.3, 1.2, C.orange, false, false);
  m.box(0, 1.9, -6.2, 1.2, 0.6, 4, C.graphite, false, false);
  // twin MV-7 pulse engines
  m.sym(2.7, 0, -8.6, 3.2, 3.2, 6.4, C.graphite);
  m.sym(2.7, 1.8, -8, 3.2, 0.5, 4.6, C.white);
  m.sym(2.7, 2.1, -7.7, 2.3, 0.16, 3.2, C.pale, false, false);
  m.sym(2.7, 0, -10.3, 3.4, 3.4, 0.5, C.orange, false, false);
  m.sym(2.7, 0, -11.6, 3.6, 3.6, 0.8, C.gunmetal);
  m.sym(2.7, 0, -12.1, 2.4, 2.4, 0.5, C.cyan, true);
  m.sym(2.7, 0, -5.2, 2.6, 2.6, 0.6, C.shadow);
  m.sym(4.4, 0.2, -8.4, 0.3, 1, 3, C.orange, false, false);
  // twin fins, canted outward, stepping up to orange tips; ventral strakes
  m.sym(2.9, 2.6, -9.2, 0.8, 1.6, 4.4, C.white);
  m.sym(3.3, 3.8, -9.7, 0.7, 1.2, 3.8, C.white);
  m.sym(3.7, 4.8, -10.2, 0.7, 1.0, 3.0, C.white);
  m.sym(4.1, 5.7, -10.7, 0.7, 0.9, 2.2, C.orange);
  m.sym(4.4, 6.5, -11.1, 0.6, 0.8, 1.4, C.orange);
  m.sym(2.7, -2.3, -9.4, 0.8, 1.4, 3, C.graphite);
  // weapon hardpoints under the wing roots, and missile pylons further out
  m.sym(4.6, -1.1, 1.4, 1, 1, 5, C.graphite);
  m.sym(7, -1.05, -2.6, 2.4, 0.5, 2.2, C.graphite, false, false);
  // 0.24 (S7): panel lines, intake mouths with slats, and the small markings a ground crew paints on
  for (const z of [-6, 4.4]) m.sym(2.02, 0, z, 0.06, 2.6, 0.14, C.steel, false, false);
  for (let i = 1; i < 4; i++) { const q = NOSE[i]; m.box(0, q[0] + q[3] / 2 + 0.03, q[1] - q[4] / 2, q[2] * 0.9, 0.06, 0.12, C.steel, false, false); m.sym(q[2] / 2 + 0.02, q[0], q[1] - q[4] / 2, 0.06, q[3] * 0.8, 0.12, C.steel, false, false); }
  m.sym(2.3, 0.1, 2.42, 0.8, 1.5, 0.08, C.shadow, false, false);
  for (const y of [-0.35, 0.1, 0.55]) m.sym(2.3, y, 2.47, 0.8, 0.1, 0.06, C.gunmetal, false, false);
  m.sym(2.82, 0.72, 1.9, 0.06, 0.3, 0.3, C.red, false, false); // intake warning marks
  m.sym(1.62, 0.92, 5.5, 0.06, 0.2, 0.7, C.amber, false, false); m.sym(1.62, 0.92, 5.95, 0.06, 0.46, 0.2, C.amber, false, false); // rescue arrows to the canopy
  for (const z of [-7.2, -8.9]) m.sym(2.7, 0, z, 3.3, 3.3, 0.1, C.gunmetal, false, false); // engine casing joints
  m.box(-0.9, 1.69, -3.2, 0.4, 0.06, 0.4, C.red, false, false); // fuel cap
  m.box(0.5, -0.62, 18.9, 0.08, 0.08, 1.6, C.steel, false, false); // pitot probe
  m.box(0, 2.5, -4.6, 0.12, 0.7, 0.8, C.graphite, false, false); // aerial
  return m;
}
// The canopy's two hoops and the bars across them. They lift with the glass.
export function sunlanceFrame(): VoxModel {
  const m = new VoxModel();
  for (const z of [2.2, 5.6]) { m.sym(1.05, 2.4, z, 0.2, 1.3, 0.24, C.graphite, false, false); m.box(0, 3.08, z, 2.3, 0.2, 0.24, C.graphite, false, false); }
  return m;
}

// The left wing without its tip, drawn about its root so it can swing. +X is outboard.
const WING = { n: 12, step: 0.9, tip: 9, rootX: 2.1, rootZ: -1.2 };
// height of the top skin (plate included) over a strip, for the markings
const skinTop = (x: number) => (Math.floor(x / WING.step) < 5 ? 0.63 : 0.48);
const wingAt = (i: number) => ({ x: i * WING.step + WING.step / 2, chord: 9.6 - i * 0.66, zc: -i * 0.78 });
export function sunlanceWing(): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < WING.tip; i++) {
    const { x, chord, zc } = wingAt(i);
    m.box(x, 0, zc, WING.step, i < 5 ? 1 : 0.7, chord, C.white);
    m.box(x, 0, zc + chord / 2 + 0.35, WING.step, 0.6, 0.7, C.orange); // leading edge
    m.box(x, 0, zc - chord / 2 - 0.25, WING.step, 0.5, 0.5, C.graphite, false, false); // trailing edge
    // a plate laid over the inner panels, short of every edge
    if (i >= 1 && i <= 7) m.box(x, (i < 5 ? 0.5 : 0.35) + 0.06, zc + 0.2, WING.step, 0.14, chord * 0.56, C.pale, false, false);
  }
  m.box(0.5, 0.2, -0.4, 1, 1.1, 8.4, C.graphite, false, false); // wing glove
  m.box(4.3, 0.47, -3.4, 0.2, 0.16, 5.6, C.steel, false, false); // panel line
  m.box(6.6, 0.4, -7.2, 2.6, 0.18, 0.9, C.steel, false, false); // flap hinge
  return m;
}
export function sunlanceTip(): VoxModel {
  const m = new VoxModel();
  for (let i = WING.tip; i < WING.n; i++) {
    const { x, chord, zc } = wingAt(i);
    m.box(x, 0, zc, WING.step, 0.6, chord + 0.7, C.orange);
  }
  const e = wingAt(WING.n - 1);
  m.box(e.x + 0.3, 0.7, e.zc - 0.6, 0.5, 1.6, 2.4, C.orange); // winglet
  return m;
}
// What is left when the tip has been shot away.
export function sunlanceStub(): VoxModel {
  const m = new VoxModel(), a = wingAt(WING.tip);
  m.box(a.x - 0.2, 0, a.zc + 1.2, 0.6, 0.5, 1.6, C.graphite);
  m.box(a.x + 0.1, 0, a.zc - 1, 0.9, 0.4, 1.2, C.gunmetal);
  m.box(a.x - 0.1, 0.1, a.zc - 2.4, 0.5, 0.3, 0.8, C.steel);
  return m;
}
// N-01 on the left wing, read from the chase camera: letters run inboard, slanted with the sweep.
const GLYPH: Record<string, string[]> = {
  N: ['1001', '1101', '1011', '1001', '1001'], '-': ['00', '00', '11', '00', '00'],
  '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
};
export function sunlanceMark(): VoxModel {
  const m = new VoxModel(), cw = 0.4, ch = 0.52;
  let col = 0;
  for (const chr of 'N-01') {
    const g = GLYPH[chr];
    for (let r = 0; r < 5; r++) for (let c = 0; c < g[0].length; c++) {
      if (g[r][c] !== '1') continue;
      const x = 6.5 - (col + c) * cw; // first letter furthest out, so it reads left to right from behind
      m.box(x, skinTop(x) + 0.05, -(x / WING.step) * 0.78 + 1.5 - r * ch, cw, 0.1, ch, C.navy, false, false);
    }
    col += g[0].length + 1;
  }
  return m;
}
// Nero's personal mark for the right wing: a three-pointed lance head.
export function sunlanceEmblem(): VoxModel {
  const m = new VoxModel(), rows = ['0010100', '0110110', '1101011', '1001001', '0001000'];
  rows.forEach((row, r) => { for (let c = 0; c < 7; c++) if (row[c] === '1') { const x = 6.6 - c * 0.42; m.box(x, skinTop(x) + 0.05, -(x / WING.step) * 0.78 + 1.5 - r * 0.5, 0.42, 0.1, 0.5, c === 3 ? C.orange : C.navy, false, false); } });
  return m;
}

export function sunlanceFlap(): VoxModel {
  return new VoxModel().box(0, 0, -0.6, 4.6, 0.4, 1.4, C.steel);
}

// The canopy glass, drawn through a dither so the cockpit shows.
export function sunlanceGlass(p: Paint): VoxModel {
  const m = new VoxModel(), g = glassCol(p);
  m.box(0, 2.42, 3.9, 1.9, 1.3, 3.2, g, true, false);
  m.box(0, 2.3, 6.3, 1.7, 1.06, 1.6, g, true, false);
  m.box(0, 2.1, 7.4, 1.3, 0.66, 0.6, g, true, false);
  return m;
}
// Nero from the chest up; the head is a part of its own so it can turn.
export function neroTorso(): VoxModel {
  const m = new VoxModel();
  m.box(0, 1.95, 3.7, 1.5, 0.7, 0.9, C.white, false, false);
  m.box(0, 2.34, 3.7, 1.2, 0.16, 0.9, C.orange, false, false);
  m.box(0, 1.84, 6.3, 1.3, 0.34, 0.3, C.cyan, true, false); // instrument glow
  m.box(0, 1.9, 5.4, 0.2, 0.5, 0.2, C.gunmetal, false, false); // stick
  return m;
}
export function neroHead(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0.42, 0, 0.86, 0.84, 0.86, C.skin, false, false);
  m.box(0, 0.16, 0.34, 0.8, 0.34, 0.3, C.navy, false, false); // beard
  m.box(0, 0.92, -0.06, 0.96, 0.3, 0.96, C.navy, false, false); // locs
  m.box(0, 0.6, -0.5, 0.9, 0.7, 0.2, C.navy, false, false);
  m.box(0, 0.52, 0.44, 0.6, 0.12, 0.06, C.pale, false, false); // eyes
  return m;
}

// 0.34: what a close-up shows of Nero (a suggestion, after the cockpit painting): a white flight helmet with an
// orange stripe and earphones over his head, a rim round the visor, a nose, a mouth, a chin strap and a boom
// microphone. It sits on the plain head and is only drawn when the camera is near.
export function neroHeadFine(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false) => m.box(x, y, z, w, h, d, col, emi, false),
    Y = (x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false) => m.sym(x, y, z, w, h, d, col, emi, false);
  B(0, 0.86, -0.05, 1.04, 0.3, 1.02, C.white); B(0, 1.04, -0.06, 0.88, 0.08, 0.86, C.white); B(0, 0.9, 0.44, 0.96, 0.2, 0.08, C.white); // the dome and its brow
  B(0, 0.42, -0.4, 1.04, 0.6, 0.3, C.white); Y(0.48, 0.42, -0.08, 0.1, 0.6, 0.6, C.white); // the back and the sides
  B(0, 0.12, -0.42, 0.9, 0.1, 0.26, C.gunmetal); // the neck seal
  B(0, 1.09, -0.06, 0.22, 0.03, 0.84, C.orange); B(0, 0.93, 0.485, 0.22, 0.16, 0.02, C.orange); B(0, 0.5, -0.555, 0.22, 0.5, 0.02, C.orange); // the stripe over the crown
  Y(0.535, 0.84, -0.06, 0.02, 0.07, 0.8, C.orange); Y(0.3, 1.085, -0.06, 0.06, 0.02, 0.6, C.steel);
  Y(0.56, 0.44, 0.02, 0.08, 0.3, 0.3, C.steel); Y(0.61, 0.44, 0.02, 0.03, 0.14, 0.14, C.orange); Y(0.61, 0.44, 0.02, 0.04, 0.05, 0.05, C.cyan, true); // earphones, each with a light
  B(0, 0.71, 0.49, 0.94, 0.05, 0.07, C.steel); Y(0.45, 0.56, 0.47, 0.06, 0.3, 0.1, C.steel); B(0, 0.41, 0.49, 0.6, 0.03, 0.05, C.gunmetal); // the rim round the visor
  B(0, 0.4, 0.47, 0.14, 0.12, 0.1, C.skin); B(0, 0.345, 0.5, 0.2, 0.03, 0.04, C.shadow); B(0, 0.27, 0.495, 0.26, 0.03, 0.03, C.shadow); // nose, its shadow, mouth
  B(0, 0.22, 0.5, 0.5, 0.06, 0.04, C.navy); Y(0.3, 0.3, 0.47, 0.12, 0.16, 0.06, C.navy); // the beard round the mouth
  B(0, 0.52, 0.455, 0.14, 0.14, 0.05, C.skin); Y(0.17, 0.52, 0.476, 0.08, 0.08, 0.02, C.shadow); Y(0.18, 0.62, 0.47, 0.24, 0.04, 0.04, C.navy); // the bridge of his nose between two eyes, their pupils, his brows
  B(0, 0.245, 0.505, 0.2, 0.03, 0.03, C.skin); // his lower lip
  Y(0.41, 0.2, 0.3, 0.05, 0.3, 0.08, C.gunmetal); B(0, 0.06, 0.36, 0.5, 0.05, 0.1, C.gunmetal); // chin strap
  B(0.36, 0.25, 0.5, 0.26, 0.04, 0.04, C.gunmetal); B(0.2, 0.25, 0.56, 0.1, 0.08, 0.06, C.shadow); B(0.5, 0.3, 0.42, 0.04, 0.14, 0.16, C.gunmetal); // boom microphone
  return m;
}
// The same for what is round him: a collar ring, shoulder straps and a buckle, the seat's headrest, and a sight on the coaming.
export function neroTorsoFine(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false) => m.box(x, y, z, w, h, d, col, emi, false),
    Y = (x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false) => m.sym(x, y, z, w, h, d, col, emi, false);
  B(0, 2.44, 3.72, 0.9, 0.08, 0.8, C.steel); // collar ring
  Y(0.42, 2.1, 4.17, 0.16, 0.5, 0.04, C.navy); B(0, 1.98, 4.18, 0.3, 0.2, 0.05, C.gunmetal); B(0, 1.98, 4.21, 0.1, 0.08, 0.02, C.cyan, true); // straps, buckle and its light
  Y(0.7, 2.28, 3.7, 0.2, 0.14, 0.86, C.orange); Y(0.7, 2.2, 3.7, 0.24, 0.04, 0.9, C.white); // shoulder pads
  B(0, 2.5, 3.02, 1.2, 1.3, 0.24, C.graphite); B(0, 3.0, 3.06, 0.9, 0.3, 0.2, C.gunmetal); Y(0.5, 2.6, 3.16, 0.1, 0.9, 0.06, C.orange); // the seat and its headrest
  B(0, 2.14, 5.9, 0.7, 0.04, 0.04, C.cyan, true); Y(0.36, 2.04, 5.9, 0.04, 0.24, 0.04, C.gunmetal); // a sight on the coaming, low enough to leave his face clear
  Y(0.5, 1.86, 5.2, 0.16, 0.1, 0.5, C.gunmetal); Y(0.5, 1.93, 5.3, 0.06, 0.04, 0.1, C.amber, true); // side consoles with a lamp each
  return m;
}

// Cannons for the three levels: twin, wide spread, heavy.
export function sunlanceGuns(level: number): VoxModel {
  const m = new VoxModel(), x = 4.6, y = -1.1;
  if (level === 1) {
    m.sym(x, y, 4.7, 0.5, 0.5, 2.2, C.steel, false, false);
    m.sym(x, y, 5.9, 0.36, 0.36, 0.3, C.cyan, true, false);
  } else if (level === 2) {
    m.sym(x, y, 3.4, 2.0, 0.9, 1.4, C.gunmetal, false, false);
    for (const dx of [-0.7, 0, 0.7]) { m.sym(x + dx, y, 4.9 - Math.abs(dx) * 0.6, 0.42, 0.42, 2.0, C.steel, false, false); m.sym(x + dx, y, 6.0 - Math.abs(dx) * 0.6, 0.3, 0.3, 0.3, dx ? C.blue : C.cyan, true, false); }
  } else {
    m.sym(x, y, 5.5, 0.95, 0.95, 3.8, C.gunmetal, false, false);
    m.sym(x, y, 4.2, 1.15, 1.15, 0.4, C.orange, false, false);
    m.sym(x, y, 6.0, 1.15, 1.15, 0.4, C.orange, false, false);
    m.sym(x, y, 7.5, 1.3, 1.3, 0.6, C.graphite, false, false);
    m.sym(x, y, 7.9, 0.6, 0.6, 0.2, C.cyan, true, false);
  }
  return m;
}
export const GUN_MUZZLE = [5.9, 6.0, 7.9];

// One micro missile on its rack, drawn about its own middle.
export function rackMissile(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 0.46, 0.46, 2.6, C.white, false, false);
  m.box(0, 0, 1.5, 0.34, 0.34, 0.5, C.orange, false, false);
  m.box(0, 0, -1.1, 0.9, 0.14, 0.5, C.steel, false, false);
  m.box(0, 0, -1.1, 0.14, 0.9, 0.5, C.steel, false, false);
  return m;
}
export const RACK = { xs: [6.2, 7.0, 7.8], y: -1.62, z: -2.5 };

// Scorch marks and missing plates, two stages.
// Scorched plates for two stages of damage. Hull patches are laid on whatever plate is under them;
// wing patches are in wing space so that they sweep with the wings.
export function sunlanceScorch(stage: number): { body: VoxModel; wingL: VoxModel; wingR: VoxModel } {
  const body = new VoxModel(), wingL = new VoxModel(), wingR = new VoxModel(), hull = sunlanceBody().boxes;
  const top = (x: number, z: number) => { let y = -9; for (const b of hull) if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) y = Math.max(y, b.y + b.h / 2); return y; };
  const on = (x: number, z: number, w: number, d: number, col: number) => body.box(x, top(x, z) + 0.05, z, w, 0.12, d, col, false, false);
  const wing = (m: VoxModel, x: number, w: number, d: number, col: number, dz = 0) => m.box(x, skinTop(x) + 0.08, -(x / WING.step) * 0.78 - 0.6 + dz, w, 0.12, d, col, false, false);
  if (stage === 1) {
    on(0.9, -2.6, 1.3, 2.2, C.shadow); on(-0.8, -4.9, 1.1, 1.4, C.graphite); on(0.4, 10.6, 0.8, 2.2, C.graphite); on(-2.7, -7.4, 1.5, 2.0, C.shadow);
    wing(wingL, 4.3, 1.8, 2.6, C.shadow); wing(wingL, 7.4, 1.2, 1.4, C.graphite, 1.2);
    wing(wingR, 5.4, 2.0, 1.8, C.graphite, -1.0);
  } else {
    on(-1.0, -1.0, 1.1, 2.8, C.navy); on(2.7, -8.6, 1.5, 2.0, C.navy); on(-0.3, 13.6, 0.7, 1.6, C.shadow); on(0.2, 7.6, 0.9, 1.2, C.navy);
    body.box(-2.12, 0.4, 3.2, 0.2, 1.3, 2.6, C.shadow, false, false);
    body.box(-3.6, 4.2, -9.9, 0.74, 1.4, 1.6, C.graphite, false, false);
    wing(wingL, 2.6, 1.6, 3.4, C.navy, 1.0); wing(wingL, 5.8, 1.2, 1.6, C.shadow, -1.6);
    wing(wingR, 3.2, 2.2, 2.2, C.shadow); wing(wingR, 7.0, 1.6, 2.0, C.navy, 0.8);
  }
  return { body, wingL, wingR };
}

// The shield as a shell of small panels with gaps between them: an icosphere, each face shrunk.
export function shieldShell(): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(1, 1), src = ico.index ? ico.toNonIndexed() : ico;
  const p = src.getAttribute('position') as THREE.BufferAttribute, n = p.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), emi = new Float32Array(n).fill(1);
  const c = new THREE.Color(C.cyan), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), mid = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
    mid.copy(a).add(b).add(d).divideScalar(3);
    [a, b, d].forEach((v, k) => {
      v.lerp(mid, 0.2);
      const o = (i + k) * 3;
      pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      nor[o] = mid.x / 0.8; nor[o + 1] = mid.y / 0.8; nor[o + 2] = mid.z / 0.8;
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aEmi', new THREE.BufferAttribute(emi, 1));
  g.computeBoundingSphere();
  return g;
}

// ---- 0.24: the ship ideas S1 to S10. Every part below is a suggestion. ---------------------------
// One side's cannon, so each barrel can kick back by itself (S2).
function gunHalf(level: number): VoxModel { const m = new VoxModel(); for (const b of sunlanceGuns(level).boxes) if (b.x > 0) m.boxes.push(b); return m; }
// Plasma bombs slung under the belly, in the order they are dropped: four boxes each (S2).
export const BOMB_BOXES = 4;
export function bellyBombs(): VoxModel {
  const m = new VoxModel();
  for (const [x, z] of [[0, -0.8], [-1.15, 1.3], [1.15, 1.3]]) {
    m.box(x, -2.62, z, 0.8, 0.8, 2.4, C.graphite, false, false);
    m.box(x, -2.62, z + 1.45, 0.56, 0.56, 0.5, C.orange, false, false);
    m.box(x, -2.62, z - 0.2, 0.86, 0.86, 0.4, C.cyan, true, false);
    m.box(x, -2.62, z - 1.3, 1.1, 0.16, 0.4, C.steel, false, false);
  }
  return m;
}
// Missing panels: the frame and wiring showing where plates have gone (S1).
export function sunlanceHoles(): { body: VoxModel; wingL: VoxModel; wingR: VoxModel } {
  const body = new VoxModel(), wingL = new VoxModel(), wingR = new VoxModel(), hull = sunlanceBody().boxes;
  const top = (x: number, z: number) => { let y = -9; for (const b of hull) if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) y = Math.max(y, b.y + b.h / 2); return y; };
  const hole = (m: VoxModel, x: number, y: number, z: number, w: number, d: number) => {
    m.box(x, y + 0.05, z, w, 0.1, d, C.navy, false, false);
    for (let k = -1; k <= 1; k++) m.box(x, y + 0.12, z + k * d * 0.3, w, 0.08, 0.12, C.steel, false, false); // ribs
    m.box(x + w * 0.22, y + 0.13, z, 0.12, 0.08, d * 0.9, C.orange, false, false); // a cable
    m.box(x - w * 0.5 - 0.06, y + 0.1, z + d * 0.2, 0.16, 0.12, d * 0.4, C.gunmetal, false, false); // a torn edge
  };
  hole(body, -2.7, top(-2.7, -7.6), -7.6, 1.7, 2.2);
  hole(body, 0.7, top(0.7, -3.2), -3.2, 1.1, 1.8);
  body.box(2.13, 0.3, -3.6, 0.1, 1.2, 1.8, C.navy, false, false); // a flank plate gone on the left
  for (const dz of [-0.5, 0.1, 0.7]) body.box(2.2, 0.3, -3.6 + dz, 0.08, 1.2, 0.12, C.steel, false, false);
  const wy = (x: number) => skinTop(x) + 0.02, wz = (x: number) => -(x / WING.step) * 0.78 - 0.6;
  hole(wingL, 5.2, wy(5.2), wz(5.2) + 0.6, 1.5, 1.9);
  hole(wingR, 3.6, wy(3.6), wz(3.6) - 0.4, 1.6, 2.2);
  return { body, wingL, wingR };
}
// Cracks across the canopy glass (S1).
export function sunlanceCrack(): VoxModel {
  const m = new VoxModel(), y = 3.11;
  m.box(0.15, y, 4.3, 0.08, 0.05, 1.7, C.pale, true, false); m.box(0.5, y, 4.7, 0.8, 0.05, 0.08, C.pale, true, false);
  m.box(-0.35, y, 3.7, 0.9, 0.05, 0.08, C.pale, true, false); m.box(-0.6, y, 4.9, 0.08, 0.05, 1.0, C.pale, true, false);
  m.box(0.45, y, 3.3, 0.08, 0.05, 0.7, C.pale, true, false);
  m.box(0.98, 2.55, 4.3, 0.05, 0.9, 0.08, C.pale, true, false); m.box(0.98, 2.75, 4.7, 0.05, 0.08, 0.8, C.pale, true, false);
  m.box(-0.98, 2.4, 3.6, 0.05, 0.08, 1.1, C.pale, true, false);
  return m;
}
// Plates riveted over the first scorch marks after a repair (S1). Bare metal, whatever the paint.
export function sunlancePatch(): { body: VoxModel; wingL: VoxModel; wingR: VoxModel } {
  const body = new VoxModel(), wingL = new VoxModel(), wingR = new VoxModel(), hull = sunlanceBody().boxes;
  const top = (x: number, z: number) => { let y = -9; for (const b of hull) if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) y = Math.max(y, b.y + b.h / 2); return y; };
  const plate = (m: VoxModel, x: number, y: number, z: number, w: number, d: number) => {
    m.box(x, y + 0.07, z, w, 0.14, d, C.steel, false, false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * (w / 2 - 0.14), y + 0.16, z + sz * (d / 2 - 0.14), 0.14, 0.06, 0.14, C.gunmetal, false, false);
  };
  for (const [x, z, w, d] of [[0.9, -2.6, 1.5, 2.4], [-0.8, -4.9, 1.3, 1.6], [0.4, 10.6, 1.0, 2.4], [-2.7, -7.4, 1.7, 2.2]]) plate(body, x, top(x, z), z, w, d);
  const wz = (x: number) => -(x / WING.step) * 0.78 - 0.6;
  plate(wingL, 4.3, skinTop(4.3) + 0.02, wz(4.3), 2.0, 2.8); plate(wingL, 7.4, skinTop(7.4) + 0.02, wz(7.4) + 1.2, 1.4, 1.6);
  plate(wingR, 5.4, skinTop(5.4) + 0.02, wz(5.4) - 1.0, 2.2, 2.0);
  return { body, wingL, wingR };
}
// What the hangar has fitted, as one model: armour plates, engine work for the boost tank, charge coil housings,
// cooling fins, longer racks, bay doors (S3); nose art, kill marks and boss marks (S9).
export function sunlanceKit(f: Fit): { painted: VoxModel; decals: VoxModel } {
  const m = new VoxModel(), d = new VoxModel();
  if (f.armour >= 1) { m.sym(1.7, 0.1, 7.2, 0.16, 1.5, 2.8, C.pale, false, false); for (const z of [6.1, 8.3]) for (const y of [-0.4, 0.6]) m.sym(1.8, y, z, 0.06, 0.16, 0.16, C.steel, false, false); }
  if (f.armour >= 2) { m.sym(4.38, -0.7, -8.4, 0.16, 1.5, 4.2, C.pale, false, false); m.box(0, 2.24, -6.2, 1.5, 0.14, 3.6, C.pale, false, false); }
  if (f.armour >= 3) { m.sym(3.3, 0.72, -1.2, 1.9, 0.2, 4.0, C.pale, false, false); m.box(0, -2.16, 4, 2.2, 0.14, 8, C.steel, false, false); m.sym(3.3, 0.84, -1.2, 1.5, 0.06, 0.14, C.steel, false, false); }
  if (f.tank >= 1) { m.sym(2.7, 0, -12.5, 3.95, 3.95, 0.7, C.gunmetal, false, false); m.sym(2.7, 0, -12.9, 3.0, 3.0, 0.3, C.shadow, false, false); }
  if (f.tank >= 2) { m.sym(4.8, -0.95, -8.2, 0.9, 0.9, 4.2, C.white, false, false); m.sym(4.8, -0.95, -5.9, 0.7, 0.7, 0.5, C.orange, false, false); m.sym(4.8, -0.95, -10.5, 0.7, 0.7, 0.5, C.orange, false, false); }
  if (f.tank >= 3) { m.sym(2.7, 2.45, -6.3, 1.7, 0.6, 1.8, C.graphite, false, false); m.sym(2.7, 2.5, -5.4, 1.3, 0.4, 0.1, C.shadow, false, false); m.sym(2.7, 0, -13.2, 3.5, 3.5, 0.4, C.orange, false, false); }
  for (let i = 0; i < f.coils; i++) { // a ring round the nose for each level
    const z = 9.6 + i * 2.6, n = noseAt(z), w = n.w + 0.36, h = n.h + 0.36;
    m.box(0, n.y + h / 2 - 0.09, z, w, 0.18, 0.5, C.gunmetal, false, false); m.box(0, n.y - h / 2 + 0.09, z, w, 0.18, 0.5, C.gunmetal, false, false);
    m.sym(w / 2 - 0.09, n.y, z, 0.18, h, 0.5, C.gunmetal, false, false);
  }
  for (let i = 0; i < f.cooling * 2; i++) m.sym(4.6, -0.5, 2.9 - i * 0.55, 1.3, 0.3, 0.14, C.steel, false, false);
  if (f.racks >= 1) m.sym(7, -1.36, -2.6, 2.7, 0.14, 2.8, C.gunmetal, false, false);
  if (f.racks >= 2) m.sym(8.5, -1.2, -2.6, 0.3, 0.5, 2.4, C.orange, false, false);
  if (f.racks >= 3) m.sym(7, -1.05, -0.9, 2.4, 0.4, 1.0, C.graphite, false, false);
  if (f.bay >= 1) { m.box(0, -2.16, -3.4, 2.0, 0.12, 3.0, C.gunmetal, false, false); for (const sx of [-1, 1]) m.box(sx * 0.9, -2.2, -3.4, 0.14, 0.08, 3.0, C.orange, false, false); }
  if (f.bay >= 2) m.box(0, -2.16, -5.8, 1.6, 0.12, 1.6, C.gunmetal, false, false);
  // kill marks in rows of five on the plate under the canopy sill, left side; a larger mark on the intake for each mission flown to the end
  for (let i = 0; i < Math.min(20, f.marks); i++) d.box(2.19, 0.84 - Math.floor(i / 5) * 0.28, 4.5 - (i % 5) * 0.42, 0.06, 0.2, 0.2, C.navy, false, false);
  for (let i = 0; i < Math.min(5, f.bosses); i++) { d.box(2.83, 0.55, 2.0 - i * 0.62, 0.06, 0.42, 0.42, C.orange, false, false); d.box(2.86, 0.55, 2.0 - i * 0.62, 0.06, 0.18, 0.18, C.navy, false, false); }
  // nose art on both sides of the nose, with a piece of it on top where the chase camera sees it
  const side = (z: number, y: number, h: number, len: number, col: number, out = 0.04) => { const n = noseAt(z); d.sym(n.w / 2 + out, y, z, 0.08, h, len, col, false, false); };
  const lid = (z: number, x: number, w: number, len: number, col: number) => { const n = noseAt(z), y = n.y + n.h / 2 + (n.w > 0.9 ? 0.2 : 0.02); d.box(x, y, z, w, 0.08, len, col, false, false); };
  if (f.art === 1) { // teeth
    for (let i = 0; i < 12; i++) {
      const z = 9.5 + i * 0.5, n = noseAt(z), y = n.y - n.h * 0.2;
      side(z, y, 0.62, 0.5, C.navy); side(z, y + 0.36, 0.1, 0.5, C.red, 0.06); side(z, y - 0.36, 0.1, 0.5, C.red, 0.06);
      side(z, y + (i % 2 ? 0.18 : -0.18), 0.26, 0.26, C.pale, 0.08);
    }
    side(13.4, noseAt(13.4).y + 0.42, 0.4, 0.5, C.pale); side(13.5, noseAt(13.4).y + 0.42, 0.2, 0.2, C.navy, 0.08); // eyes
    lid(11.2, 0, 0.3, 2.6, C.red);
  } else if (f.art === 2) { // sunburst
    for (let k = -2; k <= 2; k++) side(9.7 + (3.6 - Math.abs(k) * 0.8) / 2, noseAt(10).y + k * 0.38, 0.2, 3.6 - Math.abs(k) * 0.8, k % 2 ? C.amber : C.orange);
    side(9.6, noseAt(10).y, 1.3, 0.5, C.red, 0.06);
    lid(10.4, 0, 0.9, 0.9, C.orange); for (const [x, z] of [[0, 11.5], [0.75, 11.1], [-0.75, 11.1], [0.9, 10.2], [-0.9, 10.2]]) lid(z, x, 0.24, 0.7, C.amber);
  } else if (f.art === 3) { // chequers
    for (let i = 0; i < 5; i++) for (let r = 0; r < 3; r++) { const z = 9.5 + i * 0.6; side(z, noseAt(z).y + 0.55 - r * 0.55, 0.55, 0.6, (i + r) % 2 ? C.navy : C.pale); }
    for (let i = 0; i < 5; i++) for (let c = -1; c <= 1; c++) lid(9.5 + i * 0.6, c * 0.5, 0.5, 0.6, (i + c + 4) % 2 ? C.navy : C.pale);
  } else if (f.art === 4) { // flames
    side(14.2, noseAt(14).y, 1.0, 2.6, C.orange);
    for (const [y, z0, z1] of [[0.5, 9.6, 13.2], [0.05, 10.6, 13.2], [-0.4, 9.9, 13.2]] as [number, number, number][]) { side((z0 + 1 + z1) / 2, noseAt(11).y + y, 0.3, z1 - z0 - 1, C.orange); side(z0 + 0.5, noseAt(11).y + y, 0.3, 1, C.amber, 0.06); }
    lid(13.6, 0, 0.7, 2.4, C.orange); lid(11.6, 0, 0.3, 1.8, C.amber); lid(12, 0.5, 0.2, 1.2, C.amber); lid(12, -0.5, 0.2, 1.2, C.amber);
  }
  return { painted: m, decals: d };
}
// The lights of the charge coils, a pair for each level (S3, S8).
export function coilLights(levels: number): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < levels; i++) { const z = 9.6 + i * 2.6, n = noseAt(z), w = n.w + 0.36; m.sym(w / 2 + 0.02, n.y, z, 0.08, n.h * 0.5, 0.26, C.cyan, true, false); m.box(0, n.y + n.h / 2 + 0.2, z, n.w * 0.5, 0.08, 0.26, C.cyan, true, false); }
  return m;
}
// Strips along the nose that light one after another, tail to tip, while the blast charges: two boxes each (S8).
export const POWER_SEGS = 7;
export function nosePower(): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < POWER_SEGS; i++) { const z = 6.3 + i * 1.95, n = noseAt(z); m.sym(n.w / 2 + 0.03, n.y + n.h * 0.3, z, 0.08, 0.2, 1.5, i > 4 ? C.pale : C.cyan, true, false); }
  return m;
}
// The afterburner: a stepped cone with gaps like shock diamonds, one unit long down -Z (S4).
export function burnerCone(): VoxModel {
  const m = new VoxModel();
  for (const [z, w, col] of [[-0.1, 1.0, C.amber], [-0.32, 0.82, C.orange], [-0.52, 0.64, C.amber], [-0.7, 0.46, C.pale], [-0.86, 0.3, C.orange], [-0.97, 0.16, C.amber]] as [number, number, number][]) m.box(0, 0, z, w, w, 0.14, col, true, false);
  return m;
}
// Moving parts (S6). Each is drawn about its own hinge.
export function airBrake(): VoxModel { // left side; hinge along its front edge, opens outward
  const m = new VoxModel();
  m.box(0.07, 0, -1.2, 0.14, 1.9, 2.4, C.white, false, false); m.box(0.16, 0.2, -1.2, 0.06, 0.5, 2.2, C.orange, false, false);
  m.box(-0.03, 0, -1.2, 0.06, 1.7, 2.2, C.red, false, false); // the inside face, seen when it is open
  return m;
}
export function thrustVanes(): VoxModel { const m = new VoxModel(); for (const y of [-1.55, 1.55]) m.box(0, y, -0.55, 2.3, 0.16, 1.1, C.gunmetal, false, false); return m; }
export function canard(): VoxModel { // left side
  const m = new VoxModel();
  m.box(0.95, 0, -0.2, 1.9, 0.16, 1.5, C.white, false, false); m.box(2.05, 0, -0.4, 0.4, 0.16, 1.1, C.orange, false, false); m.box(0.95, 0, 0.62, 1.9, 0.2, 0.2, C.orange, false, false);
  return m;
}
// Landing gear: a nose leg and two mains, drawn hanging from y = 0 (S6).
export const GEAR = { y: -1.9, len: 2.05 };
export function landingGear(): VoxModel {
  const m = new VoxModel(), L = GEAR.len;
  for (const [x, z] of [[0, 9], [2.7, -7.4], [-2.7, -7.4]]) {
    m.box(x, -L / 2, z, 0.3, L, 0.3, C.steel, false, false);
    m.box(x, -L + 0.2, z + 0.1, 0.6, 0.4, 1.5, C.shadow, false, false); // skid
    m.box(x, -0.5, z - 0.5, 0.16, 0.16, 1.2, C.gunmetal, false, false); // brace
    m.box(x + (x >= 0 ? 0.6 : -0.6), -0.5, z, 0.08, 1.0, 1.4, C.white, false, false); // door
  }
  return m;
}
// Landing lights under the nose (S5).
export function landingLamps(): VoxModel { return new VoxModel().sym(0.7, -1.72, 9.4, 0.46, 0.34, 0.5, C.pale, true, false).sym(0.7, -1.6, 9.0, 0.5, 0.3, 0.5, C.gunmetal, false, false); }
// Finer detail for close-ups in the hangar and the cutscenes: rivets, vents, stencils (S7).
export function sunlanceFine(): { body: VoxModel; wing: VoxModel } {
  const b = new VoxModel(), w = new VoxModel();
  for (let z = -6; z <= -1.2; z += 0.6) b.sym(1.42, 1.69, z, 0.12, 0.05, 0.12, C.steel, false, false); // rivets along the back plate
  for (const q of NOSE) if (q[2] > 0.9) for (let z = q[1] - q[4] * 0.36; z <= q[1] + q[4] * 0.36; z += 0.55) b.sym(q[2] * 0.27, q[0] + q[3] / 2 + 0.14, z, 0.1, 0.05, 0.1, C.steel, false, false);
  for (let k = 0; k < 4; k++) b.sym(2.7, 2.2, -6.5 - k * 0.5, 1.5, 0.05, 0.14, C.shadow, false, false); // engine vents
  for (const [y0, y1, z0, z1] of [[-0.5, 0.7, -5.2, -3.2]]) { b.sym(2.03, (y0 + y1) / 2, z0, 0.05, y1 - y0, 0.08, C.steel, false, false); b.sym(2.03, (y0 + y1) / 2, z1, 0.05, y1 - y0, 0.08, C.steel, false, false); b.sym(2.03, y0, (z0 + z1) / 2, 0.05, 0.08, z1 - z0, C.steel, false, false); b.sym(2.03, y1, (z0 + z1) / 2, 0.05, 0.08, z1 - z0, C.steel, false, false); } // an access panel
  for (let k = 0; k < 3; k++) b.sym(1.63, 0.5, 5.2 + k * 0.4, 0.05, 0.1, 0.24, C.navy, false, false); // stencil under the sill
  b.sym(4.4, 6.5, -12.0, 0.08, 0.08, 0.7, C.graphite, false, false); // static wicks on the fins
  b.sym(0.4, 2.14, 7.12, 0.12, 0.12, 0.06, C.amber, true, false); b.box(0, 2.14, 7.12, 0.12, 0.12, 0.06, C.red, true, false); // lamps on the panel
  for (let z = -1; z >= -6; z -= 0.7) w.box(4.3, 0.57, z - 3.2, 0.1, 0.05, 0.1, C.steel, false, false); // rivets along the panel line
  w.box(2.2, 0.64, -1.4, 0.08, 0.05, 5.0, C.navy, false, false); w.box(1.2, 0.64, 1.1, 2.0, 0.05, 0.08, C.navy, false, false); // walkway lines by the root
  w.box(3.2, 0.64, -2.0, 0.3, 0.05, 0.3, C.red, false, false); // wing tank cap
  for (let k = 0; k < 4; k++) w.box(5.5 + k * 0.7, 0.5, -7.2, 0.12, 0.05, 0.12, C.gunmetal, false, false); // hinge pins
  return { body: b, wing: w };
}

export interface SunlanceRig {
  paint: Paint; fit: Fit;
  root: THREE.Group; // world transform
  tilt: THREE.Group; // visual bank and nose attitude
  wingL: THREE.Group; wingR: THREE.Group; // swing about their roots
  tipL: THREE.Mesh; tipR: THREE.Mesh; stubL: THREE.Mesh;
  flapL: THREE.Mesh; flapR: THREE.Mesh;
  flameL: THREE.Mesh; flameR: THREE.Mesh; coreL: THREE.Mesh; coreR: THREE.Mesh;
  head: THREE.Mesh; torso: THREE.Mesh; glass: THREE.Mesh;
  guns: THREE.Mesh[][]; // one pair (left, right) per cannon level
  missiles: THREE.Mesh[]; // six on the racks: left inner to outer, then right
  scorch: THREE.Mesh[][];
  navL: THREE.Mesh; navR: THREE.Mesh; strobe: THREE.Mesh;
  chargeL: THREE.Mesh; chargeR: THREE.Mesh;
  shell: THREE.Mesh; shellMat: THREE.ShaderMaterial;
  mat: THREE.ShaderMaterial;
  engineL: THREE.Vector3; engineR: THREE.Vector3; gunL: THREE.Vector3; gunR: THREE.Vector3;
  tipPosL: THREE.Vector3; tipPosR: THREE.Vector3; // in ship space, wings at rest
  // 0.24 (S1 to S10)
  holes: THREE.Mesh[]; patch: THREE.Mesh[]; crack: THREE.Mesh; // damage: missing panels, repair plates, the cracked canopy
  hotL: THREE.Mesh; hotR: THREE.Mesh; hotMat: THREE.ShaderMaterial; bombs: THREE.Mesh; // weapons
  coils: THREE.Mesh; coilMat: THREE.ShaderMaterial; power: THREE.Mesh; powerMat: THREE.ShaderMaterial; // charge
  burnL: THREE.Mesh; burnR: THREE.Mesh; // afterburner cones
  land: THREE.Mesh; neroMat: THREE.ShaderMaterial; visor: THREE.Mesh; visorMat: THREE.ShaderMaterial; glassMat: THREE.ShaderMaterial; // lights, and Nero
  brakeL: THREE.Mesh; brakeR: THREE.Mesh; vaneL: THREE.Mesh; vaneR: THREE.Mesh; canL: THREE.Mesh; canR: THREE.Mesh;
  gear: THREE.Mesh; canopy: THREE.Group; // the canopy carries the glass, its frame and its cracks
  fine: THREE.Mesh[]; // close-up detail
  neroFine: THREE.Mesh[]; // 0.34: Nero's helmet and the fittings round him, for a close-up
  shellBase: Float32Array; // the shield's panels at rest, for the ripple
}

export function buildSunlance(paint: Paint = 'white', fit: Fit = NO_FIT): SunlanceRig {
  const s = SUNLANCE_SCALE;
  const mat = voxMaterial({ ink: true });
  const P = (m: VoxModel) => paintModel(m, paint);
  const root = new THREE.Group(), tilt = new THREE.Group();
  root.add(tilt);
  const shellParts = airframe(s,P);
  mat.side = THREE.DoubleSide;
  mat.defines.SUNLANCE=1;
  mat.uniforms.uLivery={value:livery()};
  tilt.add(new THREE.Mesh(shellParts.body, mat));
  const hide = <T extends THREE.Object3D>(o: T): T => { o.visible = false; return o; };
  // wings: a pivot at each root, the left-hand parts mirrored for the right
  const wg = shellParts.wing, tg = shellParts.tip;
  const mkWing = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx * WING.rootX * s, -0.4 * s, WING.rootZ * s);
    const w = new THREE.Mesh(wg, mat), t = new THREE.Mesh(tg, mat);
    w.scale.x = sx; t.scale.x = sx;
    g.add(w, t); tilt.add(g);
    return { g, t };
  };
  const L = mkWing(1), R = mkWing(-1);
  L.g.add(new THREE.Mesh(shellParts.port,mat));
  const lance=new THREE.Mesh(shellParts.starboard,mat);
  lance.scale.x=-1; R.g.add(lance);
  const stubL = P(sunlanceStub()).mesh(mat, s); stubL.visible = false; L.g.add(stubL);
  const fg = P(sunlanceFlap()).geometry(s);
  const flapL = new THREE.Mesh(fg, mat), flapR = new THREE.Mesh(fg, mat);
  // hinged along the swept trailing edge
  flapL.rotation.order = flapR.rotation.order = 'YXZ';

  flapL.rotation.y = 0.04; flapR.rotation.y = -0.04;
  flapL.position.set(4.1*s,-.045*s,-6.26*s); flapR.position.set(-4.1*s,-.045*s,-6.26*s);
  flapL.scale.y=flapR.scale.y=.4;
  L.g.add(flapL); R.g.add(flapR);
  // cockpit: Nero, then the glass over him. He has a material of his own, so the panel can light him (S5).
  const neroMat = voxMaterial({ ink: true });
  const torso = neroTorso().mesh(neroMat, s); tilt.add(torso);
  const head = neroHead().mesh(neroMat, s); head.position.set(0, 1.98 * s, 3.8 * s); tilt.add(head);
  // his visor: a see-through strip that flashes with whatever blows up in front of him (S10)
  const visorMat = voxMaterial({ unlit: true, glow: 0.4 });
  visorMat.uniforms.uDither.value = 0.4;
  const visor = new VoxModel().box(0, 0.56, 0.47, 0.84, 0.26, 0.06, C.amber, true, false).mesh(visorMat, s); head.add(visor);
  // 0.34: his helmet and the fittings round him, drawn only for a close-up
  const headFine = neroHeadFine().mesh(neroMat, s); headFine.visible = false; head.add(headFine);
  const torsoFine = neroTorsoFine().mesh(neroMat, s); torsoFine.visible = false; torso.add(torsoFine);
  // the canopy lifts about a hinge behind the seat (S6): the glass, its hoops, and the cracks it picks up (S1)
  const HINGE = [0, 1.8 * s, 2.2 * s];
  const canopy = new THREE.Group(); canopy.position.set(HINGE[0], HINGE[1], HINGE[2]); tilt.add(canopy);
  const inCanopy = (m: THREE.Mesh) => { m.position.set(-HINGE[0], -HINGE[1], -HINGE[2]); canopy.add(m); return m; };
  const glassMat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{uDither:{value:.3},tint:{value:new THREE.Color(glassCol(paint))}},
    vertexShader:`varying vec3 vN,vEye,vShell;
      void main(){
        vN=normalMatrix*normal; vShell=normal;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        vEye=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying vec3 vN,vEye,vShell;
      uniform float uDither; uniform vec3 tint;
      layout(location=1) out highp vec4 gGlow;
      void main(){
        vec3 n=normalize(vN), e=normalize(vEye), r=reflect(-e,n);
        float rim=pow(1.-max(0.,dot(n,e)),2.);
        vec3 c=mix(vec3(.045,.09,.15),tint,.47*smoothstep(.15,.94,r.y));
        c+=vec3(.6,.78,.98)*(.48*rim+.37*exp(-abs(r.y-.27)*21.));
        c+=vec3(1.,.94,.8)*pow(max(0.,dot(r,normalize(vec3(.49,.65,.63)))),53.);
        vec3 shell=normalize(vShell);
        float hoop=1.-smoothstep(.025,.05,abs(shell.z+.46));
        float frame=max(hoop,1.-smoothstep(.12,.18,shell.y));
        c+=vec3(.22,.37,.54)*smoothstep(.6,.86,r.y);
        c=mix(c,vec3(.06,.105,.16)+.25*rim,frame);
        gl_FragColor=vec4(c,min(1.,uDither*2.83+rim*.35+frame));
        gGlow=vec4(0.);
      }`
  });
  const dome=new THREE.SphereGeometry(1,40,24);
  dome.scale(1.36*s,1.67*s,3.77*s); dome.translate(0,1.67*s,4.23*s);
  const glass=inCanopy(new THREE.Mesh(dome,glassMat));
  const sill=new THREE.TorusGeometry(1,.07,8,52);
  sill.rotateX(Math.PI/2); sill.scale(1.39*s,s,3.75*s); sill.translate(0,1.77*s,4.23*s);
  const count=sill.attributes.position.count;
  sill.setAttribute('color',new THREE.BufferAttribute(new Float32Array(3*count).fill(.18),3));
  sill.setAttribute('aEmi',new THREE.BufferAttribute(new Float32Array(count),1));
  inCanopy(new THREE.Mesh(sill,mat));
  // lights: red to port, green to starboard, a white strobe on the spine
  const lmat = voxMaterial({ unlit: true, fogAmt: 0.3 });
  const crack = hide(inCanopy(sunlanceCrack().mesh(lmat, s)));
  // cannons for each level, a pair so that each can kick back; micro missiles on the racks
  const guns = [1, 2, 3].map((l) => {
    const g = gunHalf(l).geometry(s), a = new THREE.Mesh(g, mat), b = new THREE.Mesh(g, mat);
    b.scale.x = -1; a.visible = b.visible = l === 1; tilt.add(a, b);
    return [a, b];
  });
  const mg = P(rackMissile()).geometry(s);
  const missiles: THREE.Mesh[] = [];
  for (const sx of [1, -1]) for (const x of RACK.xs) { const m = new THREE.Mesh(mg, mat); m.position.set(sx * x * s, RACK.y * s, RACK.z * s); m.visible = false; tilt.add(m); missiles.push(m); }
  const bombs = bellyBombs().mesh(mat, s); bombs.geometry.setDrawRange(0, 0); tilt.add(bombs);
  const three = (sc: { body: VoxModel; wingL: VoxModel; wingR: VoxModel }) => {
    const b = sc.body.mesh(mat, s), l = sc.wingL.mesh(mat, s), r = sc.wingR.mesh(mat, s);
    r.scale.x = -1; tilt.add(b); L.g.add(l); R.g.add(r);
    for (const m of [b, l, r]) m.visible = false;
    return [b, l, r];
  };
  const scorch = [1, 2].map((st) => three(sunlanceScorch(st)));
  const holes = three(sunlanceHoles()), patch = three(sunlancePatch());
  // what the hangar has fitted: upgrades in the ship's paint, markings as they are
  const kit = sunlanceKit(fit);
  if (kit.painted.boxes.length) tilt.add(P(kit.painted).mesh(mat, s));
  if (kit.decals.boxes.length) tilt.add(kit.decals.mesh(mat, s));
  const lamp = (col: number, size: number) => new THREE.Mesh(new VoxModel().box(0, 0, 0, size, size, size, col, true, false).geometry(s), lmat);
  const e = wingAt(WING.n - 1);
  const navL = lamp(C.red, 0.7), navR = lamp(C.green, 0.7), strobe = lamp(C.pale, 0.6);
  navL.position.set(11.87*s,-.18*s,-6.03*s); navR.position.set(-11.87*s,-.18*s,-6.03*s);
  navL.scale.setScalar(.58); navR.scale.setScalar(.58);
  L.g.add(navL); R.g.add(navR);
  strobe.position.set(0, 2.4 * s, -8 * s); tilt.add(strobe);
  const land = hide(landingLamps().mesh(lmat, s)); tilt.add(land);
  // glow that gathers at the muzzles while a blast charges
  const chargeL = lamp(C.pale, 1), chargeR = lamp(C.pale, 1);
  chargeL.visible = chargeR.visible = false; tilt.add(chargeL, chargeR);
  // barrels that have been firing glow (S2)
  const hotMat = voxMaterial({ unlit: true, fogAmt: 0.3 });
  const hg = new VoxModel().box(0, 0, -0.5, 1, 1, 1, C.orange, true, false).geometry(s);
  const hotL = hide(new THREE.Mesh(hg, hotMat)), hotR = hide(new THREE.Mesh(hg, hotMat)); tilt.add(hotL, hotR);
  // the charge: coil lights for the upgrade, and strips along the nose that fill as the blast gathers (S3, S8)
  const coilMat = voxMaterial({ unlit: true, fogAmt: 0.3 }), powerMat = voxMaterial({ unlit: true, fogAmt: 0.3 });
  const coils = coilLights(fit.coils).mesh(coilMat, s); coils.visible = fit.coils > 0; tilt.add(coils);
  const power = hide(nosePower().mesh(powerMat, s)); tilt.add(power);
  // exhaust: outer flame and bright core per engine, scaled along -Z
  const emat = voxMaterial({ unlit: true, fogAmt: 0.3, heat: 0.6 });
  const flame=exhaust(false), core=exhaust(true);
  const flameGeo=flame.geometry, coreGeo=core.geometry;
  const mk = (g: THREE.BufferGeometry, x: number) => { const f = new THREE.Mesh(g, g === flameGeo ? flame.material : g===coreGeo ? core.material : emat); f.position.set(x * s, 0, -12.3 * s); tilt.add(f); return f; };
  const flameL = mk(flameGeo, 2.7), flameR = mk(flameGeo, -2.7), coreL = mk(coreGeo, 2.7), coreR = mk(coreGeo, -2.7);
  flameL.add(nozzleLight()); flameR.add(nozzleLight());
  const burnGeo = flameGeo;
  const burnL = hide(mk(burnGeo, 2.7)), burnR = hide(mk(burnGeo, -2.7));
  // moving parts (S6): air brakes on the engine cheeks, vanes at the nozzles, canards by the nose, the gear
  const bg = P(airBrake()).geometry(s), brakeL = new THREE.Mesh(bg, mat), brakeR = new THREE.Mesh(bg, mat);
  brakeL.position.set(4.32 * s, -0.2 * s, -6.5 * s); brakeR.position.set(-4.32 * s, -0.2 * s, -6.5 * s); brakeR.scale.x = -1; tilt.add(brakeL, brakeR);
  const vg = thrustVanes().geometry(s), vaneL = new THREE.Mesh(vg, mat), vaneR = new THREE.Mesh(vg, mat);
  vaneL.position.set(2.7 * s, 0, -12.0 * s); vaneR.position.set(-2.7 * s, 0, -12.0 * s); tilt.add(vaneL, vaneR);
  const cg = P(canard()).geometry(s), canL = new THREE.Mesh(cg, mat), canR = new THREE.Mesh(cg, mat);
  canL.position.set(1.55 * s, -0.95 * s, 7.6 * s); canR.position.set(-1.55 * s, -0.95 * s, 7.6 * s); canR.scale.x = -1; tilt.add(canL, canR);
  const gear = hide(P(landingGear()).mesh(mat, s)); gear.position.y = GEAR.y * s; tilt.add(gear);
  // close-up detail (S7): off in flight
  const fm = sunlanceFine(), fineB = hide(P(fm.body).mesh(mat, s)), fwg = P(fm.wing).geometry(s);
  const fineL = hide(new THREE.Mesh(fwg, mat)), fineR = hide(new THREE.Mesh(fwg, mat)); fineR.scale.x = -1;
  tilt.add(fineB); L.g.add(fineL); R.g.add(fineR);
  // shield shell
  const shellMat = voxMaterial({ unlit: true, fogAmt: 0.2 });
  shellMat.uniforms.uDither.value = 0.25; shellMat.side = THREE.DoubleSide;
  const shell = new THREE.Mesh(shieldShell(), shellMat);
  shell.scale.set(9, 6.4, 11.5); shell.visible = false; root.add(shell);
  const tipX = WING.rootX + e.x + 0.3, tipZ = WING.rootZ + e.zc - 0.6;
  return {
    paint, fit: { ...fit }, root, tilt, wingL: L.g, wingR: R.g, tipL: L.t, tipR: R.t, stubL, flapL, flapR, flameL, flameR, coreL, coreR, head, torso, glass,
    guns, missiles, scorch, navL, navR, strobe, chargeL, chargeR, shell, shellMat, mat,
    engineL: new THREE.Vector3(2.7 * s, 0, -12.6 * s), engineR: new THREE.Vector3(-2.7 * s, 0, -12.6 * s),
    gunL: new THREE.Vector3(4.6 * s, -1.1 * s, GUN_MUZZLE[0] * s), gunR: new THREE.Vector3(-4.6 * s, -1.1 * s, GUN_MUZZLE[0] * s),
    tipPosL: new THREE.Vector3(tipX * s, -0.2 * s, tipZ * s), tipPosR: new THREE.Vector3(-tipX * s, -0.2 * s, tipZ * s),
    holes, patch, crack, hotL, hotR, hotMat, bombs, coils, coilMat, power, powerMat, burnL, burnR, land, neroMat, visor, visorMat, glassMat,
    brakeL, brakeR, vaneL, vaneR, canL, canR, gear, canopy, fine: [fineB, fineL, fineR], neroFine: [headFine, torsoFine],
    shellBase: Float32Array.from((shell.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array),
  };
}

// A wing drone: a small Sunlance in the same paint.
export function wingDroneModel(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 1.6, 1.3, 4.4, C.white, false, false);
  m.box(0, -0.1, 3, 1.1, 0.9, 1.8, C.white, false, false);
  m.box(0, -0.15, 4.4, 0.6, 0.5, 1.2, C.orange, false, false);
  m.box(0, 0.8, 0.9, 1.0, 0.5, 1.6, C.amber, true, false);
  for (let i = 0; i < 4; i++) m.sym(1.3 + i * 0.8, -0.1, -0.6 - i * 0.6, 0.8, 0.5, 3.2 - i * 0.6, i === 3 ? C.orange : C.white, false, false);
  m.sym(0.7, 0.9, -1.8, 0.4, 1.2, 1.4, C.orange, false, false);
  m.box(0, 0, -2.5, 1.2, 1.0, 0.8, C.cyan, true, false);
  return m;
}

// The pad's turntable: an eight-sided deck with chevrons, turning under the ship.
export function turntableModel(): VoxModel {
  const m = new VoxModel();
  for (const [w, d] of [[34, 14], [28, 24], [24, 28], [14, 34]]) m.box(0, 0.3, 0, w, 0.6, d, C.gunmetal, false, false);
  for (const [w, d] of [[30, 12], [24, 22], [22, 24], [12, 30]]) m.box(0, 0.64, 0, w, 0.12, d, C.graphite, false, false);
  // nose-ward chevrons and a centre line
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) m.box(sx * (1 + k * 1.2), 0.74, 8 + i * 2.6 - k * 1.0, 1.2, 0.1, 0.9, C.orange, false, false);
  m.box(0, 0.74, -4, 0.8, 0.1, 18, C.steel, false, false);
  for (const sx of [-1, 1]) m.box(sx * 10, 0.74, -2, 0.6, 0.1, 10, C.steel, false, false);
  // rim lamps
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; m.box(Math.cos(a) * 14.6, 0.8, Math.sin(a) * 14.6, 1, 0.5, 1, i % 2 ? C.amber : C.cyan, true, false); }
  return m;
}
