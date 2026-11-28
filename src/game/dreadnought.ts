import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { C, N } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, Beam, BossBase, v1 } from './bosskit';
import type { World } from './world';

// The Obsidian Dreadnought: the Legion's flagship, hanging broadside over the command arena with
// its main gun run out. It holds station: it never comes at the ship. The order of the fight is
// the brief's (external turrets, shield nodes, engines, then the core); the hull, the numbers
// and the timings are suggestions.
const O = N.obsidian;

function hullModel(): VoxModel {
  const m = new VoxModel();
  // keel, main hull and upper works; the bow is to the pilot's left as the ship arrives
  m.box(-6, 14, 0, 170, 12, 30, N.hull0); m.box(0, 32, 0, 212, 26, 46, O); m.box(-12, 50, 3, 150, 12, 36, N.hull1);
  for (let k = 0; k < 4; k++) m.box(116 + k * 15, 32 - k * 1.5, 0, 22, 22 - k * 4.4, 36 - k * 8, k % 2 ? N.hull1 : O); // the bow tapers to a ram
  m.box(178, 26, 0, 22, 4, 6, C.graphite);
  // the stern block the engines hang from
  m.box(-116, 32, 2, 26, 34, 50, N.hull1); m.box(-128, 32, 16, 8, 22, 16, C.graphite);
  // armour belts along the flank the pilot sees first
  for (let k = -3; k <= 3; k++) m.box(k * 26, 30, -23.6, 22, 18, 2.4, k % 2 ? N.hull2 : N.hull1, false, false);
  m.box(0, 20.4, -23.8, 190, 1.6, 2, N.iron, false, false); m.box(0, 41, -23.8, 190, 1.2, 2, C.graphite, false, false);
  // bridge tower, masts, the Legion's chevron on the flank
  m.box(-36, 68, 5, 30, 26, 24, C.graphite); m.box(-36, 84, 5, 22, 8, 18, N.hull1); m.box(-30, 96, 5, 2, 16, 2, C.steel, false, false); m.box(-44, 92, 5, 2, 10, 2, C.steel, false, false);
  m.box(34, 60, 4, 44, 8, 26, N.hull0); m.box(70, 58, 2, 18, 5, 18, N.hull2, false, false);
  for (let k = 0; k < 5; k++) { m.box(86 - k * 2.2 - 1.1, 36 - k * 2.6, -25, 2.2, 2.6, 1, C.pale, false, false); m.box(86 + k * 2.2 + 1.1, 36 - k * 2.6, -25, 2.2, 2.6, 1, C.pale, false, false); }
  // the main gun, slung under the keel
  m.box(10, 5, -8, 60, 8, 12, C.graphite); m.box(10, 5, -22, 14, 10, 20, N.hull1); m.box(10, 5, -33, 8, 6, 6, O, false, false);
  // the bay the core sits in
  m.box(0, 31, -22, 34, 22, 3, N.hull0, false, false);
  return m;
}
function lights(): VoxModel {
  const m = new VoxModel();
  for (let k = -4; k <= 4; k++) m.box(k * 22 - 6, 14, -15.4, 6, 1.6, 1, C.red, true, false); // running lights along the keel
  for (let k = 0; k < 6; k++) m.box(-46 + k * 4, 72 + (k % 2) * 6, -7.4, 2.4, 2, 1, C.amber, true, false); // bridge windows
  m.box(-36, 86, -4.4, 16, 2, 1, C.amber, true, false);
  m.box(10, 5, -36.4, 5, 4, 1, C.magma, true, false);
  m.box(-30, 105, 5, 2.4, 2.4, 2.4, C.red, true, false);
  return m;
}
function gunTurret(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 9, 16, C.graphite); m.box(0, 5.6, 1, 11, 4, 11, N.hull2);
  m.sym(3.4, 4, -10, 2.4, 2.4, 12, N.hull3); m.sym(3.4, 4, -16.4, 3, 3, 1.4, C.red, true);
  return m;
}
function shieldNode(): VoxModel {
  const m = new VoxModel();
  m.box(0, -3, 0, 20, 5, 20, N.hull2); m.box(0, 4, 0, 14, 10, 14, C.cyan, true); m.box(0, 4, 0, 17, 5, 9, C.blue, true); m.box(0, 4, 0, 9, 5, 17, C.blue, true);
  m.box(0, 11, 0, 5, 5, 5, C.pale, true);
  return m;
}
function engine(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 30, 15, 17, C.graphite); m.box(4, 0, 0, 24, 18, 12, N.hull1); m.box(-15.6, 0, 0, 2, 11, 12, C.magma, true); m.box(-17, 0, 0, 1.4, 6, 7, C.yellow, true);
  m.box(0, 0, -8.8, 18, 6, 1.4, C.orange, true);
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
  return m;
}
function battery(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 14, 8, 12, N.hull2); m.sym(3.4, 1, -8, 3, 3, 8, N.hull3); m.sym(3.4, 1, -12.4, 3.6, 3.6, 1.2, C.orange, true); m.box(0, 5, 1, 8, 3, 8, C.graphite);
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

  constructor(w: World) {
    super(w);
    this.S = 1.6;
    this.dims = { x: 112, y: 46, z: 30, faceY: 36, faceZ: -24 };
    this.ringR = 235; this.ringY = 110; this.lapR = 270; this.lapY = 150;
    this.hull(hullModel()); this.lamp(lights());
    this.cover = plate().mesh(this.hullMat, 1); this.group.add(this.cover); this.coverDrop = 30;
    const st = stub();
    this.node('FORWARD TURRET', gunTurret(), 78, 50, -16, 9, 100, 0, st); this.node('MIDSHIP TURRET', gunTurret(), 10, 61, -14, 9, 100, 0, st); this.node('AFT TURRET', gunTurret(), -78, 61, -14, 9, 100, 0, st);
    this.node('FORWARD SHIELD NODE', shieldNode(), 44, 69, 2, 10, 120, 1, st); this.node('AFT SHIELD NODE', shieldNode(), -66, 61, -4, 10, 120, 1, st);
    this.node('UPPER ENGINE', engine(), -122, 42, -22, 11, 130, 2, st); this.node('LOWER ENGINE', engine(), -122, 20, -22, 11, 130, 2, st);
    this.gun = this.weapon('MAIN GUN', muzzle(), 10, 5, -36, 9, 150, st);
    this.bow = this.weapon('BOW BATTERY', battery(), 148, 36, -14, 8, 110, st);
    this.bridge = this.weapon('BRIDGE GUN', battery(), -36, 84, -9, 8, 110, st);
    this.setCore(coreModel(), 0, 31, -17, 11, 700, 'DREADNOUGHT CORE');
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

  protected animate(dt: number): void {
    this.shield.visible = this.state === 'turrets' && this.stage <= 1 && Math.sin(this.time * 9) > -0.6 && this.nodes.some((n) => n.alive && n.stage === 1);
    this.nodes.forEach((n, i) => { if (n.alive && n.stage === 0) n.mesh.rotation.y = Math.sin(this.time * 0.7 + i * 2) * 0.35; });
    if (this.state === 'dead' && this.sink < 1) {
      // the wreck settles onto the arena floor, bow down
      this.sink = Math.min(1, this.sink + dt * 0.22);
      const k = this.sink * this.sink * (3 - 2 * this.sink);
      this.origin.y = this.baseY - 52 * k; this.group.position.y = this.origin.y; this.group.rotation.z = -0.16 * k; this.group.rotation.x = 0.05 * k;
    }
  }
}
