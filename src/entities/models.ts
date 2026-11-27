import * as THREE from 'three';
import { C } from '../palette';
import { VoxModel } from '../render/voxel';
import { voxMaterial } from '../render/materials';

// All models face +Z with +Y up. Units are voxels, scaled when meshed.

// ---- Sunlance N-01 -------------------------------------------------------
export const SUNLANCE_SCALE = 0.55;

export function sunlanceBody(): VoxModel {
  const m = new VoxModel();
  // fuselage, tapering to a long pointed nose
  m.box(0, 0, -1, 4, 3, 12, C.white);
  m.box(0, -0.25, 7.5, 3, 2.5, 5, C.white);
  m.box(0, -0.25, 9.5, 3.2, 2.7, 1, C.orange);
  m.box(0, -0.5, 12, 2, 2, 4, C.white);
  m.box(0, -0.75, 15, 1.4, 1.4, 2.4, C.white);
  m.box(0, -0.75, 17, 0.8, 0.8, 2, C.orange);
  m.box(0, -1.75, 2, 2.4, 0.6, 12, C.graphite);
  // amber canopy
  m.box(0, 1.75, 4.5, 2, 1.4, 4.4, C.amber, true);
  m.box(0, 1.9, 6.9, 1.4, 0.9, 1.2, C.amber, true);
  m.box(0, 1.7, 1.6, 2.2, 1.2, 1.6, C.graphite);
  // dorsal stripe and spine
  m.box(0, 1.6, -3.2, 4.2, 0.3, 1.6, C.orange);
  m.box(0, 1.7, -6.2, 1.2, 0.5, 4, C.graphite);
  // twin engines
  m.sym(2.7, 0, -8.6, 3.2, 3.2, 6.4, C.graphite);
  m.sym(2.7, 1.8, -8, 3.2, 0.5, 4.6, C.white);
  m.sym(2.7, 0, -11.6, 3.6, 3.6, 0.8, C.gunmetal);
  m.sym(2.7, 0, -12.1, 2.4, 2.4, 0.5, C.cyan, true);
  m.sym(2.7, 0, -5.2, 2.6, 2.6, 0.6, C.shadow);
  // vertical stabilisers: two tall fins and two ventral strakes
  m.sym(2.7, 3.4, -9.4, 0.8, 3, 4, C.white);
  m.sym(2.7, 5.2, -10.2, 0.8, 1, 2.6, C.orange);
  m.sym(2.7, 2.4, -7, 0.8, 1, 2, C.white);
  m.sym(2.7, -2.3, -9.4, 0.8, 1.4, 3, C.graphite);
  // dark inset weapon hardpoints with cyan emitters
  m.sym(4.6, -1.1, 1.4, 1, 1, 5, C.graphite);
  m.sym(4.6, -1.1, 4.1, 0.6, 0.6, 0.5, C.cyan, true);
  return m;
}

// One wing, pointing along +X (left). Mirrored for the right side.
export function sunlanceWing(): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < 6; i++) {
    const chord = 9 - i * 1.25, zc = -1.2 - i * 1.5, x = 3 + i * 1.8;
    const tip = i >= 4;
    m.box(x, -0.4, zc, 1.8, i < 3 ? 1 : 0.7, chord, tip ? C.orange : C.white);
    if (i === 2) m.box(x, 0.15, zc + chord / 2 - 1, 1.8, 0.25, 1.6, C.orange);
    if (i < 4) m.box(x, -0.4, zc + chord / 2 + 0.3, 1.8, 0.5, 0.6, C.steel);
  }
  // outer fin and N-01 mark (a dark block at this size)
  m.box(11.2, 0.5, -9.2, 0.6, 1.6, 2.6, C.orange);
  m.box(6.2, 0.16, -2.2, 2.2, 0.2, 1, C.navy);
  m.box(8.2, 0.16, -4.6, 1, 0.2, 0.8, C.navy);
  return m;
}

export function sunlanceFlap(): VoxModel {
  return new VoxModel().box(0, 0, -0.6, 4.6, 0.4, 1.4, C.steel);
}

// ---- Razorwing interceptor (Dust Jackal colours) --------------------------
export function razorwing(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 3, 2, 10, C.graphite);
  m.box(0, -0.2, 6.5, 2, 1.5, 4, C.gunmetal);
  m.box(0, -0.4, 9.5, 1, 1, 2.4, C.red);
  m.box(0, 1.2, 2, 1.6, 1, 3, C.darkred);
  m.box(0, 0.8, -3, 2.2, 1, 3, C.rust);
  for (let i = 0; i < 5; i++) {
    const chord = 6 - i * 1.0, zc = -0.5 - i * 2.3, x = 2.4 + i * 1.8;
    m.sym(x, -0.2, zc, 1.8, 0.7, chord, i === 4 ? C.red : i === 2 ? C.rust : C.shadow);
  }
  m.sym(1.6, 2, -4.6, 0.7, 2.8, 3, C.graphite);
  m.sym(1.6, 3.6, -5.4, 0.7, 0.8, 2, C.red);
  m.sym(1.3, 0, -5.4, 1.6, 1.6, 1.2, C.gunmetal);
  m.sym(1.3, 0, -6.1, 1.1, 1.1, 0.5, C.magma, true);
  m.sym(3, -0.8, 2.2, 0.7, 0.7, 3.6, C.gunmetal);
  m.sym(3, -0.8, 4.1, 0.5, 0.5, 0.5, C.orange, true);
  return m;
}
export const RAZOR_SCALE = 0.85;

// ---- Hunter combat drone --------------------------------------------------
export function hunterDrone(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 4, 4, 4, C.gunmetal);
  m.box(0, 0, 0, 5, 2, 3, C.graphite);
  m.box(0, 0, 2.1, 2.6, 2.6, 0.6, C.shadow);
  m.box(0, 0, 2.4, 2, 2, 0.5, C.red, true);
  m.box(0, 0, 2.7, 0.8, 0.8, 0.3, C.yellow, true);
  m.sym(4, 0.6, -0.6, 3, 0.8, 3, C.rust);
  m.sym(5.6, 1.2, -1, 0.8, 2.4, 2.4, C.graphite);
  m.box(0, 2.8, -0.8, 1, 1.6, 2, C.rust);
  m.box(0, -2.8, -0.8, 1, 1.6, 2, C.graphite);
  m.sym(2.8, -1.6, 1, 1, 1, 3.2, C.shadow);
  m.sym(2.8, -1.6, 2.7, 0.6, 0.6, 0.4, C.orange, true);
  m.box(0, 0, -2.3, 1.6, 1.6, 0.6, C.magma, true);
  return m;
}
export const DRONE_SCALE = 1.0;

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

// ---- helpers ---------------------------------------------------------------
export interface SunlanceRig {
  root: THREE.Group; // world transform
  tilt: THREE.Group; // visual bank
  wingL: THREE.Mesh; wingR: THREE.Mesh; flapL: THREE.Mesh; flapR: THREE.Mesh;
  flameL: THREE.Mesh; flameR: THREE.Mesh; coreL: THREE.Mesh; coreR: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  engineL: THREE.Vector3; engineR: THREE.Vector3; gunL: THREE.Vector3; gunR: THREE.Vector3;
}

export function buildSunlance(): SunlanceRig {
  const s = SUNLANCE_SCALE;
  const mat = voxMaterial();
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);
  tilt.add(sunlanceBody().mesh(mat, s));
  const wg = sunlanceWing().geometry(s);
  const wingL = new THREE.Mesh(wg, mat);
  const wingR = new THREE.Mesh(wg, mat);
  wingR.scale.x = -1;
  const matFlip = mat; // DoubleSide not needed: mirrored mesh flips winding automatically in three
  wingR.material = matFlip;
  tilt.add(wingL, wingR);
  const fg = sunlanceFlap().geometry(s);
  const flapL = new THREE.Mesh(fg, mat), flapR = new THREE.Mesh(fg, mat);
  flapL.position.set(5.2 * s, -0.4 * s, -6.6 * s);
  flapR.position.set(-5.2 * s, -0.4 * s, -6.6 * s);
  tilt.add(flapL, flapR);
  // exhaust: outer flame and bright core per engine, scaled along -Z
  const emat = voxMaterial({ unlit: true, fogAmt: 0.3 });
  const flameGeo = new VoxModel().box(0, 0, -0.5, 1, 1, 1, C.cyan, true).geometry(1);
  const coreGeo = new VoxModel().box(0, 0, -0.5, 1, 1, 1, C.pale, true).geometry(1);
  const mk = (g: THREE.BufferGeometry, x: number) => { const f = new THREE.Mesh(g, emat); f.position.set(x * s, 0, -12.3 * s); tilt.add(f); return f; };
  const flameL = mk(flameGeo, 2.7), flameR = mk(flameGeo, -2.7), coreL = mk(coreGeo, 2.7), coreR = mk(coreGeo, -2.7);
  return {
    root, tilt, wingL, wingR, flapL, flapR, flameL, flameR, coreL, coreR, mat,
    engineL: new THREE.Vector3(2.7 * s, 0, -12.6 * s), engineR: new THREE.Vector3(-2.7 * s, 0, -12.6 * s),
    gunL: new THREE.Vector3(4.6 * s, -1.1 * s, 4.6 * s), gunR: new THREE.Vector3(-4.6 * s, -1.1 * s, 4.6 * s),
  };
}
