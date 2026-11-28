import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { C, D } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, Beam, BossBase, v1 } from './bosskit';
import { rand } from './types';
import type { World } from './world';

// The Magma Titan: the Obsidian Legion's war mech, standing on the Draxis command platform. It is
// drawn from the Titan illustration: hunched and enormous, a small helm sunk between layered
// pauldrons bigger than itself, a clawed fist on its right arm and a six-barrelled cannon for its
// left, the Legion's red trident on its chest and shoulder, magma showing through every seam and
// three glowing vents down each shin. It stands its ground: it never walks at the ship. Phases
// follow the brief (rocket and plasma cannon barrages, arm strikes and eruptions, the exposed
// core, overheating); the numbers and timings are suggestions.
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
  m.box(0, 122, 25, 52, 28, 14, D.bas1); m.sym(20, 142, 26, 10, 22, 10, C.graphite, false, false); m.sym(20, 154, 26, 12, 3, 12, D.bas2, false, false);
  // collar, and the helm sunk into it
  m.box(0, 132, 2, 44, 8, 32, C.graphite);
  m.box(0, 139, -4, 16, 12, 16, C.gunmetal, false, false); m.box(0, 146, -3, 12, 3, 12, C.graphite, false, false); m.sym(8.6, 139, -4, 2, 10, 12, D.bas2, false, false);
  m.box(0, 134, -11, 10, 4, 4, D.bas1, false, false); m.box(0, 140, -12.2, 12, 4, 1, D.obsidian, false, false);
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
  m.sym(3.4, 140, -12.8, 4, 2, 1, C.amber, true, false); m.sym(3.4, 140, -13.1, 2, 1, 0.6, C.yellow, true, false); // eyes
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
  m.sym(20, 156, 26, 7, 2, 7, C.orange, true, false);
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
  return m;
}
function cannonArm(): VoxModel {
  const m = new VoxModel();
  m.box(0, -16, 0, 20, 30, 22, D.bas2, false, false); m.box(0, -34, 2, 24, 12, 26, C.gunmetal, false, false);
  // the breech and its housing, a drum of shells on the outside
  m.box(0, -40, -16, 32, 30, 40, C.graphite, false, false); m.box(0, -24, -16, 26, 3, 34, D.bas2, false, false); m.box(0, -40, 5, 26, 24, 4, D.bas1, false, false);
  m.box(-18, -40, -12, 6, 22, 24, C.gunmetal, false, false); m.box(-21.4, -40, -12, 1, 14, 16, D.iron, false, false);
  m.box(0, -31, -36.6, 20, 3, 1, C.orange, true, false);
  // six barrels in a ring of plate, bores glowing
  m.box(0, -40, -40, 30, 26, 8, D.bas2, false, false); m.box(0, -40, -63, 30, 24, 5, C.gunmetal, false, false);
  for (const x of [-9, 0, 9]) for (const y of [-6.5, 6.5]) {
    m.box(x, -40 + y, -54, 7, 7, 30, D.bas1, false, false);
    m.box(x, -40 + y, -69.4, 5, 5, 1.2, C.magma, true, false); m.box(x, -40 + y, -70.2, 2.6, 2.6, 0.8, C.yellow, true, false);
    m.box(x, -40 + y + Math.sign(y) * 3.8, -52, 2.4, 0.8, 16, C.orange, true, false);
  }
  return m;
}
function battery(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 24, 13, 26, C.graphite); m.box(0, 7.4, 2, 20, 2, 20, D.bas2);
  for (const x of [-7, 0, 7]) for (const y of [-3, 3]) { m.box(x, y, -13.4, 5, 5, 1.4, D.obsidian); m.box(x, y, -14, 3, 3, 1, C.red, true); }
  return m;
}
function coupling(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 15, 15, 12, C.gunmetal); m.box(0, 0, -6.4, 10, 10, 1.4, C.amber, true); m.box(0, 0, -7.2, 4.4, 4.4, 1, C.pale, true);
  m.box(0, 9, 0, 6, 4, 6, D.iron); m.box(0, -9, 0, 6, 4, 6, D.iron);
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
  m.box(0, 0, 0, 16, 24, 4, C.graphite); for (let k = -1; k <= 1; k++) { m.box(0, k * 7, -2.4, 10, 4, 1.4, C.magma, true); m.box(0, k * 7, -3.2, 6, 2, 0.8, C.yellow, true); }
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

  constructor(w: World) {
    super(w);
    this.S = 1.7;
    this.dims = { x: 88, y: 82, z: 36, faceY: 116, faceZ: -28 };
    this.ringR = 225; this.ringY = 150; this.lapR = 250; this.lapY = 190;
    this.hull(body()); this.lamp(seams());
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
    for (const a of this.arms ?? []) { a.mesh.visible = true; a.phase = 0; a.t = 0; a.a = 0; a.mesh.rotation.set(a.rest, 0, a.sx * 0.16); }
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
        if (plasma) { gun.mesh.updateWorldMatrix(true, false); gun.mesh.localToWorld(v1.set(0, MUZZLE.y, MUZZLE.z)); this.w.particles.sparks(v1.x, v1.y, v1.z, C.magma, 5, 40); }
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

  protected animate(dt: number): void {
    for (const a of this.arms) {
      if (!a.mesh.visible) continue;
      let want = Math.sin(this.time * 0.8 + a.sx) * 0.05;
      if (this.state === 'dormant') want = 0;
      if (a.phase === 1) { a.t += dt; want = -2.5; if (a.t > 1.05) { a.phase = 2; a.t = 0; } }
      else if (a.phase === 2) {
        a.t += dt; want = -0.45;
        if (a.t > 0.2 && a.t - dt <= 0.2) { this.fissure(3, 36); this.w.audio.slam(a.node.pos); this.w.shake(0.8); }
        if (a.t > 0.9) { a.phase = 0; a.t = 0; }
      }
      a.a += (want - a.a) * Math.min(1, dt * (a.phase === 2 ? 16 : 3.6));
      a.mesh.rotation.x = a.a + a.rest * (1 - Math.min(1, Math.abs(a.a) / 0.45));
    }
  }

  protected introPose(t: number): void {
    // it lifts both fists as it wakes
    for (const a of this.arms) { a.a = -Math.max(0, Math.min(1, (t - 2.2) / 1.2)) * (1 - Math.max(0, Math.min(1, (t - 4.6) / 1.2))) * 1.5; a.mesh.rotation.x = a.a + a.rest * (1 - Math.min(1, Math.abs(a.a) / 0.45)); }
  }
}
