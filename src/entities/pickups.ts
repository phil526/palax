import { C } from '../palette';
import { wingDroneModel } from './sunlance';
import { VoxModel } from '../render/voxel';
import { pickupBomb, pickupFrame, pickupMissile } from './models';

// Every power-up the ship can collect. Missile and bomb are the two from the first prototypes.
export type PickupKind = 'missile' | 'bomb' | 'cannon' | 'repair' | 'repairL' | 'shield' | 'overdrive' | 'rapid' | 'wing' | 'life' | 'pierce' | 'ricochet' | 'explosive' | 'charge';

// HUD label and colour for each kind.
export const PICKUP_INFO: Record<PickupKind, { label: string; col: number }> = {
  missile: { label: 'M', col: C.cyan },
  bomb: { label: 'B', col: C.teal },
  cannon: { label: 'GUN', col: C.amber },
  repair: { label: '+', col: C.green },
  repairL: { label: '++', col: C.green },
  shield: { label: 'SHLD', col: C.cyan },
  overdrive: { label: 'BOOST', col: C.blue },
  rapid: { label: 'RAPID', col: C.orange },
  wing: { label: 'WING', col: C.pale },
  life: { label: '1UP', col: C.yellow },
  // 0.25 (W8): weapon mods, from Velta on
  pierce: { label: 'PIERCE', col: C.white },
  ricochet: { label: 'RICO', col: C.green },
  explosive: { label: 'BOOM', col: C.orange },
  // 0.30: the charge shot
  charge: { label: 'CHARGE', col: C.ice },
};

// Cannon upgrade: two barrels side by side.
function pickupCannon(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.amber);
  m.sym(1.8, 0, 0.4, 1.6, 1.6, 6.4, C.white, true, false);
  m.sym(1.8, 0, 3.9, 1, 1, 1.2, C.amber, true, false);
  m.box(0, 0, -2.6, 6, 2.6, 2, C.amber, true, false);
  return m;
}
// Armour repair: a green cross. The large one is a bigger cube with a heavier cross.
function pickupRepair(large: boolean): VoxModel {
  const m = new VoxModel(), r = large ? 6 : 4, a = large ? 8 : 5.4, b = large ? 3 : 2;
  pickupFrame(m, r, large ? C.pale : C.green);
  m.box(0, 0, 0, a, b, b, C.green, true, false);
  m.box(0, 0, 0, b, a, b, C.green, true, false);
  if (large) { m.box(0, 0, 0, b, b, a, C.green, true, false); m.box(0, 0, 0, b + 1, b + 1, b + 1, C.white, true, false); }
  return m;
}
// Shield bubble: a hollow diamond.
function pickupShield(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.cyan);
  for (const s of [-1, 1]) {
    m.box(0, s * 3, 0, 2, 1.4, 2, C.pale, true, false);
    m.box(s * 3, 0, 0, 1.4, 2, 2, C.pale, true, false);
    m.box(0, 0, s * 3, 2, 2, 1.4, C.pale, true, false);
    for (const t of [-1, 1]) { m.box(s * 1.8, t * 1.8, 0, 1.4, 1.4, 1.4, C.cyan, true, false); m.box(0, t * 1.8, s * 1.8, 1.4, 1.4, 1.4, C.cyan, true, false); }
  }
  m.box(0, 0, 0, 1.6, 1.6, 1.6, C.white, true, false);
  return m;
}
// Boost overdrive: two chevrons pointing forward.
function pickupOverdrive(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.blue);
  for (const z of [-1.6, 2]) {
    m.box(0, 0, z + 1.6, 1.6, 2.2, 1.6, C.white, true, false);
    m.sym(1.5, 0, z + 0.4, 1.6, 2.2, 1.6, C.pale, true, false);
    m.sym(3, 0, z - 0.8, 1.6, 2.2, 1.6, C.cyan, true, false);
  }
  return m;
}
// Rapid fire: three short bolts in a stack.
function pickupRapid(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.orange);
  for (const y of [-2.6, 0, 2.6]) { m.box(y * 0.5, y, 0.6, 1.3, 1.3, 5.6, C.yellow, true, false); m.box(y * 0.5, y, 3.6, 1, 1, 1.2, C.white, true, false); }
  return m;
}
// Wing drones: a small helper drone.
function pickupWing(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.pale);
  m.add(wingDrone(), 0, 0, 0);
  return m;
}
// Extra life: a tiny Sunlance.
function pickupLife(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.yellow);
  m.box(0, 0, 0.6, 1.8, 1.6, 7, C.white, true, false);
  m.box(0, 0.9, 0.2, 1.2, 0.8, 2, C.cyan, true, false);
  m.sym(2.4, -0.2, -1.2, 3.2, 0.8, 3, C.white, true, false);
  m.sym(3.6, -0.2, -2.2, 1.4, 0.8, 1.6, C.orange, true, false);
  m.box(0, 0, -3.2, 1.6, 1.2, 1, C.orange, true, false);
  return m;
}

// 0.25 (W8): the three weapon mods. Piercing: a long round through a plate. Ricochet: a round and the bend it takes. Explosive: a round with a burst round its nose.
function pickupMod(kind: 'pierce' | 'ricochet' | 'explosive'): VoxModel {
  const m = new VoxModel(), col = PICKUP_INFO[kind].col;
  pickupFrame(m, 5, col);
  if (kind === 'pierce') {
    m.box(0, 0, 0, 1.4, 1.4, 9, C.white, true, false); m.box(0, 0, 4.9, 0.8, 0.8, 1.2, C.pale, true, false);
    m.box(0, 0, 0.6, 6, 6, 0.8, C.steel, true, false);
  } else if (kind === 'ricochet') {
    m.box(-1.6, 0, 1.6, 1.3, 1.3, 5, C.green, true, false); m.box(1.2, 0, -1.4, 5, 1.3, 1.3, C.green, true, false);
    m.box(-1.6, 0, -1.6, 1.8, 1.8, 1.8, C.pale, true, false); m.box(0, -2.6, 0, 7, 0.8, 7, C.steel, true, false);
  } else {
    m.box(0, 0, -1, 1.6, 1.6, 6, C.pale, true, false);
    for (const [x, y] of [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6], [1.9, 1.9], [-1.9, 1.9], [1.9, -1.9], [-1.9, -1.9]]) m.box(x, y, 2.8, 1.1, 1.1, 1.1, C.orange, true, false);
    m.box(0, 0, 2.8, 2.4, 2.4, 2.4, C.yellow, true, false);
  }
  return m;
}

// 0.30, the charge shot: a white ball of gathered energy held between two coils.
function pickupCharge(): VoxModel {
  const m = new VoxModel();
  pickupFrame(m, 5, C.ice);
  m.box(0, 0, 0, 3.6, 3.6, 3.6, C.white, true, false);
  m.box(0, 0, 0, 5, 1.6, 1.6, C.cyan, true, false); m.box(0, 0, 0, 1.6, 5, 1.6, C.cyan, true, false); m.box(0, 0, 0, 1.6, 1.6, 5, C.cyan, true, false);
  for (const s of [-1, 1]) { m.box(0, 0, s * 3.6, 6.4, 1, 1, C.ice, true, false); m.box(0, 0, s * 3.6, 1, 6.4, 1, C.ice, true, false); }
  return m;
}

export function pickupModel(kind: PickupKind): VoxModel {
  switch (kind) {
    case 'charge': return pickupCharge();
    case 'pierce': case 'ricochet': case 'explosive': return pickupMod(kind);
    case 'missile': return pickupMissile();
    case 'bomb': return pickupBomb();
    case 'cannon': return pickupCannon();
    case 'repair': return pickupRepair(false);
    case 'repairL': return pickupRepair(true);
    case 'shield': return pickupShield();
    case 'overdrive': return pickupOverdrive();
    case 'rapid': return pickupRapid();
    case 'wing': return pickupWing();
    case 'life': return pickupLife();
  }
}

// The two helper drones that fly beside the ship and copy its shots are small Sunlances.
export const WING_SCALE = 0.62;
const wingDrone = wingDroneModel;

// Score ring: a chunky gold hoop, flown through along Z.
export const RING_RADIUS = 14;
export function scoreRing(): VoxModel {
  const m = new VoxModel(), n = 16, r = RING_RADIUS;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r);
    m.box(x, y, 0, 3, 3, 2, i % 2 ? C.amber : C.yellow, true, false);
  }
  return m;
}
