import * as THREE from 'three';
import { C } from '../palette';
import { VoxModel } from '../render/voxel';
import { voxMaterial } from '../render/materials';
import { buildSunlance } from './sunlance';

// All models face +Z with +Y up. Units are voxels, scaled when meshed.

// The Dust Jackal mark: three prongs over a pointed chin. 1 = painted cell.
export const JACKAL_MARK = ['1001001', '1001001', '1101011', '0111110', '0011100', '0001000'];

// ---- Razorwing interceptor ----------------------------------------------------
// After the Razorwing sheet: dark gunmetal bat shape. A nose spike between two forward
// blades, crescent wings that sweep back and droop to red scythe tips, glowing amber
// canopy, under-wing pulse cannons and twin orange engines between two tail spikes.
export function razorwing(): VoxModel {
  const m = new VoxModel();
  // fuselage and nose spike
  m.box(0, 0, 0, 2.6, 2, 10, C.graphite);
  m.box(0, -0.2, 6.6, 1.8, 1.4, 3.6, C.gunmetal);
  m.box(0, -0.4, 9.6, 1, 1, 2.6, C.shadow);
  m.box(0, -0.4, 11.6, 0.6, 0.6, 1.6, C.red);
  m.box(0, 1.25, 2.4, 1.5, 1, 3.8, C.amber, true);
  m.box(0, 1.2, -0.2, 1.8, 0.9, 1.6, C.shadow);
  m.box(0, 1, -3, 1.6, 0.8, 3.4, C.gunmetal);
  // shoulders and the two forward blades
  m.sym(2.6, 0, -0.4, 2.8, 1.1, 6.4, C.gunmetal);
  m.sym(3.1, 0.1, 4.4, 1.2, 0.8, 3.6, C.graphite);
  m.sym(3.3, 0.1, 7.2, 0.8, 0.6, 2.4, C.shadow);
  m.sym(3.4, 0.1, 9, 0.5, 0.5, 1.4, C.red);
  // crescent wings: out, back and down to the scythe tips
  const seg: [number, number, number, number, number][] = [
    // x, y, z centre, chord, colour
    [4.8, 0.3, -0.6, 6.6, C.graphite], [6.5, 0.5, -1.6, 6.2, C.shadow], [8.2, 0.3, -3, 5.6, C.graphite],
    [9.8, -0.2, -4.8, 5, C.shadow], [11.2, -0.9, -6.8, 4.2, C.graphite], [12.4, -1.7, -8.8, 3.4, C.darkred], [13.3, -2.5, -10.6, 2.4, C.red],
  ];
  for (const [x, y, z, ch, col] of seg) {
    m.sym(x, y, z, 1.7, 0.7, ch, col);
    m.sym(x, y, z + ch / 2 + 0.2, 1.7, 0.5, 0.5, C.red); // red leading edge
  }
  // pale Jackal mark on each wing
  m.sym(6.4, 0.9, -1.4, 1.6, 0.15, 0.6, C.pale); m.sym(6.4, 0.9, -2.4, 0.6, 0.15, 1.4, C.pale);
  // under-wing pulse cannons
  m.sym(7, -0.7, 1.6, 1, 1, 5.6, C.gunmetal);
  m.sym(7, -0.7, 4.7, 0.6, 0.6, 0.6, C.orange, true);
  // twin engines between two tail spikes
  m.sym(1.3, 0, -5.6, 1.7, 1.7, 1.4, C.gunmetal);
  m.sym(1.3, 0, -6.5, 1.2, 1.2, 0.5, C.magma, true);
  m.sym(2.3, 1.2, -5.4, 0.6, 1.6, 3.4, C.graphite);
  m.sym(2.5, 2.2, -7.2, 0.6, 1, 3, C.shadow);
  m.sym(2.6, 2.8, -9, 0.5, 0.7, 1.8, C.red);
  m.box(0, -0.2, -6.6, 0.8, 0.8, 2.4, C.shadow);
  return m;
}
export const RAZOR_SCALE = 0.8;

// ---- Hunter combat drone --------------------------------------------------------
// After the Hunter sheet: a wedge hull with one large glowing red eye, two blade
// stabilisers swept up and back, and a gun pod under each side.
export function hunterDrone(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, -0.5, 3.6, 3.2, 6, C.gunmetal);
  m.box(0, 0.2, -4.2, 2.6, 2.2, 2, C.graphite);
  m.box(0, 1.8, -1.2, 2.2, 0.6, 4.4, C.graphite);
  m.box(0, 1.9, 0.2, 1, 0.5, 2.4, C.red);
  // the eye: dark socket, red ring, bright centre
  m.box(0, 0, 2.6, 3.4, 3.4, 0.6, C.shadow);
  m.box(0, 0, 2.95, 2.6, 2.6, 0.5, C.red, true);
  m.box(0, 0, 3.25, 1, 1, 0.3, C.yellow, true);
  // blade stabilisers
  m.sym(2.8, 0.8, -0.6, 2, 0.8, 4.2, C.graphite);
  m.sym(4.4, 1.6, -1.6, 1.6, 0.8, 4.6, C.shadow);
  m.sym(5.7, 2.5, -2.8, 1.4, 0.8, 4.6, C.graphite);
  m.sym(6.8, 3.4, -4.4, 1.1, 0.8, 4, C.shadow);
  m.sym(7.5, 4.1, -6, 0.8, 0.7, 2.6, C.red);
  m.sym(4.4, 2.05, -1.2, 1.2, 0.15, 2.2, C.darkred);
  // gun pods
  m.sym(2.4, -2, 0.6, 1.3, 1.3, 4, C.shadow);
  m.sym(2.4, -2, 2.8, 0.8, 0.8, 0.5, C.orange, true);
  // rear glow
  m.box(0, 0.2, -5.3, 1.8, 1.4, 0.4, C.magma, true);
  return m;
}
export const DRONE_SCALE = 1.0;

// ---- Shield drone ---------------------------------------------------------------
// No sheet in the art pack: a Hunter Drone chassis carrying a teal projector dish and three
// emitter prongs, so it reads as a relative of the drone but clearly not a gunner.
export function shieldDrone(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, -0.5, 4.2, 3.6, 5.4, C.gunmetal);
  m.box(0, 2.2, -0.8, 3, 0.8, 4, C.graphite);
  m.box(0, 0, -3.8, 3, 2.6, 1.6, C.graphite);
  // projector dish facing forward
  m.box(0, 0, 2.5, 5.4, 5.4, 0.7, C.shadow);
  m.box(0, 0, 2.95, 4.2, 4.2, 0.5, C.teal, true);
  m.box(0, 0, 3.3, 1.8, 1.8, 0.4, C.pale, true);
  // emitter prongs: one up, two down and out
  m.box(0, 4.6, -0.4, 0.9, 4.4, 0.9, C.steel);
  m.box(0, 7.1, -0.4, 1.5, 1, 1.5, C.teal, true);
  m.sym(3.4, -2.6, -0.4, 4, 0.9, 0.9, C.steel);
  m.sym(5.6, -3.2, -0.4, 1.4, 1.4, 1.4, C.teal, true);
  // side fins and rear glow
  m.sym(3, 1, -1.6, 2, 0.7, 3.6, C.rust);
  m.sym(4.3, 1.6, -2.6, 1.2, 0.7, 3, C.desert2);
  m.box(0, 0.2, -4.8, 1.8, 1.4, 0.4, C.teal, true);
  return m;
}
export const SHIELDER_SCALE = 1.15;

// ---- Sand skiff -------------------------------------------------------------------
// No sheet in the art pack: a low Dust Jackal ground skimmer. Sand and rust hull on two long
// skis, a tall marked sail fin, an exposed engine and a gunner's mount that points up.
export function sandSkiff(): VoxModel {
  const m = new VoxModel();
  // hull and prow
  m.box(0, 1.4, 0, 4.6, 2, 9, C.sand);
  m.box(0, 1.2, 5.4, 3.2, 1.6, 2.4, C.desert2);
  m.box(0, 1, 7.2, 1.8, 1.2, 1.6, C.rust);
  m.box(0, 2.6, -0.6, 3.4, 0.6, 5, C.rust2);
  m.box(1.6, 1.6, 1.5, 1.6, 1.7, 3, C.darkred);
  // skis on outriggers
  m.sym(4.6, 0.2, 0.6, 1.2, 0.6, 11, C.graphite);
  m.sym(4.6, 0.5, 6.4, 1.2, 0.6, 1.4, C.steel);
  m.sym(2.9, 0.9, 2.6, 2.4, 0.6, 1, C.gunmetal);
  m.sym(2.9, 0.9, -2.6, 2.4, 0.6, 1, C.gunmetal);
  // sail fin with the Jackal red
  m.box(0, 5.2, -2.4, 0.6, 4.8, 3.4, C.rust);
  m.box(0, 6.2, -2.6, 0.8, 2.2, 2.4, C.red);
  m.box(0, 8, -3, 0.5, 1, 1.6, C.darkred);
  // gunner's mount, barrels raised
  m.box(0, 3.6, 2, 2.2, 1.4, 2.2, C.gunmetal);
  m.sym(0.6, 4.9, 2.9, 0.6, 0.6, 3, C.shadow);
  m.sym(0.6, 5.5, 4.2, 0.5, 0.5, 0.6, C.orange, true);
  // exposed engine and teal lamp
  m.box(0, 2, -5.2, 3, 2.4, 2.2, C.graphite);
  m.box(0, 2, -6.5, 2, 1.6, 0.5, C.magma, true);
  m.box(-1.6, 3.2, 3.6, 0.6, 0.6, 0.6, C.teal, true);
  return m;
}
export const SKIFF_SCALE = 1.9;

// ---- Sandsting interceptor --------------------------------------------------------
// After the Sandsting canyon art: the original Dust Jackal fighter. Patchwork sand and
// rust plates, a long nose, swept wings, one tall marked fin, one exposed engine, teal glow.
export function sandsting(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 3, 2.4, 11, C.sand);
  m.box(0, -0.2, 7.2, 2.2, 1.8, 3.6, C.desert);
  m.box(0, -0.4, 10.2, 1.4, 1.2, 2.6, C.rust2);
  m.box(0, -0.4, 12.2, 0.7, 0.7, 1.6, C.amber);
  // patch plates
  m.box(0.9, 1.25, -2.4, 1.4, 0.2, 2.6, C.rust2);
  m.box(-0.8, 1.25, 5.6, 1.4, 0.2, 1.8, C.orange);
  m.box(-1.55, 0.2, -1, 0.15, 1.4, 3, C.rust);
  // angular cockpit
  m.box(0, 1.5, 3, 1.8, 1.1, 3.4, C.navy);
  m.box(0, 1.8, 4, 1.2, 0.5, 1.4, C.teal, true);
  m.box(0, 1.4, 0.8, 2, 0.9, 1.2, C.graphite);
  // side intakes with teal slits
  m.sym(2, -0.2, 1, 1.2, 1.6, 4, C.graphite);
  m.sym(2.65, -0.2, 1.4, 0.15, 0.8, 2.4, C.teal, true);
  // swept wings, different patches each side
  for (let i = 0; i < 5; i++) {
    const chord = 6.4 - i * 0.9, zc = -1 - i * 1.7, x = 3.4 + i * 1.8;
    m.box(x, -0.3, zc, 1.8, 0.7, chord, i === 4 ? C.rust : i === 2 ? C.rust2 : C.desert2);
    m.box(-x, -0.3, zc, 1.8, 0.7, chord, i === 4 ? C.rust : i === 1 ? C.orange : i === 3 ? C.rust2 : C.sand);
  }
  m.box(5.2, 0.1, -2.6, 0.5, 0.15, 4, C.pale); m.box(6.2, 0.1, -3.4, 0.5, 0.15, 3.6, C.pale); // warning stripes, left wing only
  // wing cannons with teal muzzles
  m.sym(6.2, -1, 1, 0.9, 0.9, 5, C.gunmetal);
  m.sym(6.2, -1, 3.8, 0.5, 0.5, 0.6, C.teal, true);
  // one exposed engine
  m.box(0, 0.1, -6.8, 3.4, 3.2, 3.6, C.graphite);
  m.box(0, 0.1, -8.4, 3.8, 3.6, 0.8, C.rust);
  m.box(0, 0.1, -8.9, 2.4, 2.2, 0.5, C.teal, true);
  m.sym(2, 0.4, -5.6, 0.8, 0.8, 3, C.rustDeep);
  // tall fin with the Jackal mark
  m.box(0, 2.6, -5.4, 0.7, 2.8, 4.4, C.rust2);
  m.box(0, 4.6, -6.2, 0.7, 1.6, 3.2, C.orange);
  m.box(0, 5.8, -6.8, 0.7, 1, 2, C.rust2);
  m.box(0, 4.4, -6.2, 0.9, 0.9, 1.4, C.pale);
  return m;
}
export const SANDSTING_SCALE = 0.8;

// ---- Jackal heavy gunship ---------------------------------------------------------
// After the Gunship sheet: a broad, thick slab of graphite and dark red plate with two
// oversized forward plasma cannons, side pods, stub wings, V fins and three engines.
export function gunship(): VoxModel {
  const m = new VoxModel();
  // main hull
  m.box(0, 0, 0, 9, 5.4, 20, C.graphite);
  m.box(0, 0.2, 11.4, 7, 4.4, 3, C.gunmetal);
  m.box(0, -0.2, 13.6, 4.4, 3, 1.6, C.shadow);
  m.box(0, 0.2, 14.5, 2, 1.6, 0.4, C.magma, true);
  // armour plate, dark red, with the Jackal mark on top
  m.box(0, 3, 3, 7.6, 0.8, 9, C.darkred);
  m.box(0, 3.2, -5, 6, 0.8, 5, C.gunmetal);
  for (let r = 0; r < JACKAL_MARK.length; r++) for (let c = 0; c < 7; c++) {
    if (JACKAL_MARK[r][c] === '1') m.box((c - 3) * 0.8, 3.45, 5.6 - r * 0.9, 0.8, 0.15, 0.9, C.pale);
  }
  // glowing roof vents and bridge
  for (const z of [-3.6, -5, -6.4]) m.box(0, 3.65, z, 3.6, 0.2, 0.7, C.orange, true);
  m.box(0, 3.9, 8.4, 3, 1.2, 2.4, C.shadow);
  m.box(0, 4.1, 9.7, 2.4, 0.6, 0.3, C.amber, true);
  // side pods with red plates
  m.sym(6.4, -0.6, -1, 4, 4.2, 12, C.gunmetal);
  m.sym(6.6, 1.7, -0.4, 3.4, 0.5, 7, C.darkred);
  m.sym(8.45, -0.4, 0, 0.2, 1, 4, C.orange, true);
  // twin plasma cannons, oversized
  m.sym(4.4, -2.2, 8, 2.4, 2.4, 6, C.shadow);
  m.sym(4.4, -2.2, 15, 1.8, 1.8, 9, C.graphite);
  m.sym(4.4, -1.2, 14.6, 0.5, 0.25, 7, C.orange, true);
  m.sym(4.4, -2.2, 19.8, 2.2, 2.2, 0.8, C.gunmetal);
  m.sym(4.4, -2.2, 20.3, 1.3, 1.3, 0.4, C.magma, true);
  // stub wings and V fins
  m.sym(10.4, -0.4, -3, 4, 0.8, 6, C.shadow);
  m.sym(12.6, -0.8, -4.4, 2, 0.7, 4, C.darkred);
  m.sym(9.4, -1, 5, 2.4, 0.7, 3.6, C.shadow);
  m.sym(2.6, 4.4, -6.6, 0.9, 2.2, 4, C.graphite);
  m.sym(3.4, 6.2, -7.6, 0.9, 1.6, 3, C.shadow);
  m.sym(4, 7.4, -8.4, 0.8, 0.9, 2, C.red);
  // missile racks under the pods
  m.sym(6.4, -3.1, 2, 2.6, 0.9, 3, C.rustDeep);
  m.sym(6.4, -3.1, 3.7, 1.8, 0.5, 0.4, C.red, true);
  // engines: one large, two small
  m.box(0, 0, -10.6, 5, 4.4, 1.6, C.gunmetal);
  m.box(0, 0, -11.5, 3.4, 3, 0.5, C.magma, true);
  m.sym(6.4, -0.6, -7.4, 3, 3, 1.2, C.shadow);
  m.sym(6.4, -0.6, -8.1, 2, 2, 0.4, C.orange, true);
  return m;
}
export const GUNSHIP_SCALE = 1.4;

// ---- Energy turret ---------------------------------------------------------
export function turretBase(): VoxModel {
  const m = new VoxModel();
  m.box(0, 1, 0, 7, 2, 7, C.graphite);
  m.box(0, 3, 0, 4, 2, 4, C.gunmetal);
  m.sym(3, 2.5, 3, 1, 1, 1, C.rust);
  m.sym(3, 2.5, -3, 1, 1, 1, C.rust);
  return m;
}
export function turretHead(): VoxModel {
  const m = new VoxModel();
  m.box(0, 1.5, 0, 5, 3, 5, C.rust);
  m.box(0, 3.2, -0.6, 3, 0.6, 3, C.desert);
  m.sym(1.4, 1.5, 4, 1, 1, 4.4, C.graphite);
  m.sym(1.4, 1.5, 6.3, 0.7, 0.7, 0.5, C.magma, true);
  m.box(0, 1.5, 2.6, 1.6, 1.6, 0.5, C.red, true);
  m.box(0, 1.2, -3, 2.4, 2, 1.2, C.shadow);
  return m;
}
export const TURRET_SCALE = 1.5;

// ---- Nero (static figure for the menu scene) -------------------------------
export function nero(): VoxModel {
  const m = new VoxModel();
  m.sym(0.8, 2, 0, 1.2, 4, 1.4, C.graphite); // legs
  m.sym(0.8, 0.3, 0.3, 1.3, 0.7, 2, C.shadow); // boots
  m.box(0, 5.6, 0, 3.2, 3.4, 1.8, C.white); // torso armour
  m.box(0, 4.2, 0, 2.8, 0.8, 1.6, C.graphite);
  m.box(0, 7.4, 0, 2.4, 0.5, 2, C.orange); // collar
  m.sym(2.1, 6.8, 0, 1.2, 1.2, 1.8, C.white); // shoulders
  m.sym(2.1, 6.1, 0, 1.3, 0.3, 1.9, C.orange);
  m.sym(2.1, 5, 0, 0.9, 2.6, 1.1, C.graphite); // arms
  m.box(2.1, 4.1, 0, 1.1, 0.6, 1.3, C.cyan, true); // wrist device
  m.box(0, 8.6, 0, 1.8, 2, 1.8, C.skin); // head
  m.box(0, 7.9, 0.5, 1.6, 0.7, 1, C.navy); // beard
  m.box(0, 9.8, -0.1, 2, 0.7, 2, C.navy); // locs
  m.sym(0.7, 10.2, 0.2, 0.6, 0.5, 0.6, C.navy);
  m.box(0, 10.1, -0.7, 0.8, 0.6, 0.6, C.navy);
  // helmet held at the hip
  m.box(-2.6, 4.2, 0.6, 1.8, 1.8, 1.8, C.white);
  m.box(-2.6, 4.3, 1.5, 1.4, 0.9, 0.3, C.amber, true);
  m.box(0, 5.9, 0.95, 1, 1, 0.1, C.orange); // insignia
  return m;
}

// Power-ups: a glowing cube frame with a homing missile or a plasma core inside.
export function pickupFrame(m: VoxModel, r: number, col: number): void {
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    m.box(0, a * r, b * r, 2 * r + 1, 1, 1, col, true, false);
    m.box(a * r, 0, b * r, 1, 2 * r + 1, 1, col, true, false);
    m.box(a * r, b * r, 0, 1, 1, 2 * r + 1, col, true, false);
  }
}
export function pickupMissile(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.cyan);
  m.box(0, 0, 0, 2.2, 2.2, 6, C.white, true, false);
  m.box(0, 0, 3.7, 1.4, 1.4, 1.4, C.orange, true, false);
  m.box(0, 0, -2.8, 4.4, 1, 1.6, C.orange, true, false);
  m.box(0, 0, -2.8, 1, 4.4, 1.6, C.orange, true, false);
  return m;
}
export function pickupBomb(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.amber);
  m.box(0, 0, 0, 5, 5, 5, C.teal, true, false);
  m.box(0, 0, 0, 3, 6.4, 3, C.pale, true, false);
  m.box(0, 0, 0, 6.4, 3, 3, C.pale, true, false);
  m.box(0, 0, 0, 3, 3, 6.4, C.pale, true, false);
  return m;
}

// Every ship model by name, for the developer model sheet (?test, __palax.sheet).
export function modelByName(name: string): THREE.Object3D | null {
  const mat = voxMaterial({ ink: true });
  const one = (m: VoxModel, sc: number) => m.mesh(mat, sc);
  switch (name) {
    case 'sunlance': { const r = buildSunlance(); for (const m of r.fine) m.visible = true; return r.root; } // the close-up detail is shown (0.24)
    case 'razorwing': return one(razorwing(), RAZOR_SCALE);
    case 'drone': return one(hunterDrone(), DRONE_SCALE);
    case 'sandsting': return one(sandsting(), SANDSTING_SCALE);
    case 'shielder': return one(shieldDrone(), SHIELDER_SCALE);
    case 'skiff': return one(sandSkiff(), SKIFF_SCALE);
    case 'gunship': return one(gunship(), GUNSHIP_SCALE);
    case 'turret': { const g = new THREE.Group(); g.add(one(turretBase(), TURRET_SCALE)); const h = one(turretHead(), TURRET_SCALE); h.position.y = 4 * TURRET_SCALE; g.add(h); return g; }
    case 'nero': return one(nero(), 1);
    case 'pickupMissile': return one(pickupMissile(), 1.15);
    case 'pickupBomb': return one(pickupBomb(), 1.15);
  }
  return null;
}
