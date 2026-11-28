import * as THREE from 'three';
import { C, D } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, Beam, BossBase, v1 } from './bosskit';
import { rand } from './types';
import type { World } from './world';

// The Magma Titan: the Obsidian Legion's war mech, standing on the Draxis command platform. A
// humanoid of black iron as tall as the foundry stacks, with molten seams, a rocket battery on
// each shoulder, fists like forge hammers and a core burning behind its chest plate. It stands
// its ground: it never walks at the ship. Phases follow the brief (barrages, arm strikes and
// eruptions, the exposed core, overheating); the shape, numbers and timings are suggestions,
// and the model should be redrawn from the Titan illustration when that art is to hand.
const SH = { x: 52, y: 106, z: 4 }; // shoulder joint

function body(): VoxModel {
  const m = new VoxModel();
  // feet, legs, knees
  m.sym(21, 4, -3, 27, 8, 38, C.graphite); m.sym(21, 9, -18, 22, 4, 8, D.iron, false, false);
  m.sym(21, 24, 5, 17, 32, 21, D.bas2); m.sym(21, 42, 2, 21, 10, 25, C.graphite); m.sym(21, 55, 5, 18, 18, 22, D.bas2);
  m.sym(21, 42, -11, 12, 6, 2, D.iron, false, false);
  // pelvis and waist
  m.box(0, 66, 5, 58, 12, 26, D.iron); m.box(0, 66, -9, 20, 14, 4, C.graphite, false, false); m.box(0, 75, 5, 40, 8, 22, D.bas1);
  // torso: a barrel chest, plated, with stacks on its back
  m.box(0, 98, 6, 78, 40, 36, D.bas2); m.box(0, 82, 5, 62, 8, 30, C.graphite);
  m.sym(27, 100, -13, 20, 30, 4, C.graphite, false, false); m.sym(27, 112, -15, 16, 6, 2, D.iron, false, false);
  m.box(0, 120, 6, 60, 6, 32, D.iron);
  m.sym(22, 132, 22, 9, 30, 9, C.graphite, false, false); m.sym(22, 148, 22, 11, 3, 11, D.iron, false, false);
  // shoulders
  m.sym(50, 114, 4, 28, 20, 32, D.iron); m.sym(52, 125, 4, 22, 4, 26, C.graphite, false, false);
  // head: a helm sunk between the shoulders
  m.box(0, 129, 0, 22, 16, 22, C.graphite); m.box(0, 138, 2, 16, 4, 16, D.iron, false, false); m.sym(12, 131, 0, 3, 12, 14, D.bas2, false, false);
  m.box(0, 124, -10, 14, 5, 3, D.bas1, false, false);
  // the socket the core sits in
  m.box(0, 98, -10, 34, 30, 6, D.obsidian, false, false);
  return m;
}
function seams(): VoxModel {
  const m = new VoxModel();
  m.box(0, 130, -11.4, 16, 3, 1, C.magma, true, false); m.box(0, 130, -11.8, 6, 1.6, 0.6, C.yellow, true, false); // visor
  m.sym(21, 34, -6.4, 3, 16, 1, C.magma, true, false); m.sym(21, 60, -6.6, 12, 2, 1, C.orange, true, false);
  m.sym(38.6, 100, 0, 1, 26, 3, C.magma, true, false); m.box(0, 82, -10.4, 44, 2, 1, C.orange, true, false);
  m.sym(22, 150.4, 22, 6, 2, 6, C.orange, true, false);
  m.sym(21, 9, -22.4, 14, 2, 1, C.magma, true, false);
  return m;
}
function chest(): VoxModel {
  const m = new VoxModel();
  m.box(0, 98, -15, 38, 32, 5, C.graphite, false, false); m.box(0, 98, -18, 26, 22, 2, D.iron, false, false);
  for (let k = 0; k < 4; k++) { m.box(-k * 2.6 - 1.3, 104 - k * 3, -19.4, 2.6, 3, 1, C.pale, false, false); m.box(k * 2.6 + 1.3, 104 - k * 3, -19.4, 2.6, 3, 1, C.pale, false, false); } // the Legion chevron
  return m;
}
function arm(): VoxModel { // built round the shoulder joint, hanging down
  const m = new VoxModel();
  m.box(0, -16, 0, 17, 34, 19, D.bas2, false, false); m.box(0, -34, 0, 21, 8, 23, C.graphite, false, false);
  m.box(0, -52, -3, 21, 30, 24, D.iron, false, false); m.box(0, -50, -15.4, 10, 18, 1, C.magma, true, false);
  m.box(0, -76, -5, 27, 20, 30, C.graphite, false, false); m.box(0, -84, -5, 23, 6, 26, D.bas1, false, false);
  for (const x of [-8, 0, 8]) m.box(x, -78, -20.4, 5, 10, 1.4, C.orange, true, false);
  return m;
}
function battery(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 24, 15, 26, C.graphite); m.box(0, 8.4, 2, 20, 2, 20, D.iron);
  for (const x of [-7, 0, 7]) for (const y of [-3.4, 3.4]) { m.box(x, y, -13.4, 5, 5, 1.4, D.obsidian); m.box(x, y, -14, 3, 3, 1, C.red, true); }
  return m;
}
function coupling(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 15, 15, 12, C.gunmetal); m.box(0, 0, -6.4, 10, 10, 1.4, C.amber, true); m.box(0, 0, -7.2, 4.4, 4.4, 1, C.pale, true);
  m.box(0, 9, 0, 6, 4, 6, D.iron); m.box(0, -9, 0, 6, 4, 6, D.iron);
  return m;
}
function stub(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 12, 9, 12, D.obsidian); m.box(2, 4, -3, 5, 5, 5, D.bas1); return m; }
function reactor(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 16, 12, C.magma, true); m.box(0, 0, 0, 20, 9, 9, C.orange, true); m.box(0, 0, 0, 9, 20, 9, C.orange, true);
  m.box(0, 0, -6.6, 8, 8, 2, C.yellow, true);
  return m;
}

interface Arm { mesh: THREE.Mesh; node: BNode; sx: number; phase: number; t: number; a: number }

export class MagmaTitan extends BossBase {
  private arms: Arm[] = [];
  private beam!: Beam;
  private tShot = 2; private burst = 0; private tBurst = 0; private podI = 0;
  private tArm = 3; private armI = 0; private tBeam = 4; private tErupt = 3; private tFan = 3;
  private armMat = this.hullMat;

  constructor(w: World) {
    super(w);
    this.S = 1.7;
    this.dims = { x: 74, y: 76, z: 30, faceY: 112, faceZ: -24 };
    this.ringR = 225; this.ringY = 150; this.lapR = 250; this.lapY = 190;
    this.hull(body()); this.lamp(seams());
    this.cover = chest().mesh(this.hullMat, 1); this.group.add(this.cover); this.coverDrop = 44;
    this.node('LEFT BATTERY', battery(), 50, 134, 2, 11, 120, 0, stub()); this.node('RIGHT BATTERY', battery(), -50, 134, 2, 11, 120, 0, stub());
    for (const sx of [1, -1]) {
      const node = this.node(sx > 0 ? 'LEFT ARM COUPLING' : 'RIGHT ARM COUPLING', coupling(), sx * SH.x, SH.y - 4, SH.z - 18, 9, 130, 1, stub());
      const mesh = arm().mesh(this.armMat, 1); mesh.position.set(sx * (SH.x + 4), SH.y, SH.z); this.group.add(mesh);
      this.arms.push({ mesh, node, sx, phase: 0, t: 0, a: 0 });
    }
    this.setCore(reactor(), 0, 98, -8, 11, 680, 'TITAN CORE');
    this.beam = this.addBeam((o) => { this.wp(0, 98, -24, o); });
    this.stageText = [['DESTROY THE SHOULDER BATTERIES', '', ''], ['BREAK THE ARM COUPLINGS', 'BATTERIES DOWN', 'IT IS RAISING ITS ARMS']];
    this.coreText = 'DESTROY THE TITAN CORE'; this.openText = ['CHEST ARMOUR FAILING', 'HIT THE CORE'];
    this.rageText = ['THE TITAN IS OVERHEATING', 'FINISH THE CORE']; this.rageCol = C.magma;
    this.openRadio = ['IT DOES NOT NEED', 'ARMOUR TO KILL YOU.']; this.rageRadio = ['VENT EVERYTHING.', 'BURN WITH IT.'];
    this.dyingText = 'TITAN CORE CRITICAL'; this.doneText = 'MAGMA TITAN DESTROYED';
    this.ready(0);
  }

  protected onReset(): void {
    this.tShot = 2; this.burst = 0; this.tBurst = 0; this.podI = 0; this.tArm = 3; this.armI = 0; this.tBeam = 4; this.tErupt = 3; this.tFan = 3;
    for (const a of this.arms ?? []) { a.mesh.visible = true; a.phase = 0; a.t = 0; a.a = 0; a.mesh.rotation.set(0, 0, 0); }
  }

  // An arm comes off with its coupling.
  protected onNodeDown(n: BNode): void {
    const a = this.arms.find((q) => q.node === n);
    if (!a) return;
    a.mesh.visible = false; a.phase = 0;
    const w = this.w;
    for (let k = 0; k < 5; k++) { this.wp(a.sx * (SH.x + 4), SH.y - 14 - k * 16, SH.z - 3); w.particles.explosion(v1.x, v1.y, v1.z, rand(9, 14), [D.bas2, C.graphite, D.iron]); }
    this.wp(a.sx * (SH.x + 4), 6, SH.z - 6); w.audio.slam(v1); w.shake(1);
  }

  // The ground breaks open in a line from the Titan to where the ship is.
  private fissure(n: number, r: number): void {
    const o = this.origin, P = this.w.flight.pos, dx = P.x - o.x, dz = P.z - o.z;
    for (let i = 0; i < n; i++) { const k = (i + 1) / n; this.erupt(o.x + dx * k + (i < n - 1 ? rand(-14, 14) : 0), o.z + dz * k, r, 1.15 + i * 0.16, 1.3, 190, 16, C.magma, C.amber); }
  }

  protected fight(dt: number, dist: number, core: boolean): void {
    if (!this.seen) return;
    const w = this.w, k = w.fireScale;
    // plasma in bursts of three from whatever can still fire
    this.tShot -= dt;
    if (this.tShot <= 0) { this.tShot = (core ? 3.2 : this.stage ? 2.8 : 2.3) * k; this.burst = this.rage ? 4 : 3; this.tBurst = 0; }
    if (this.burst > 0) {
      this.tBurst -= dt;
      if (this.tBurst <= 0) {
        this.tBurst = 0.28; this.burst--;
        const pods = this.nodes.filter((n) => n.alive && n.stage === 0);
        if (pods.length) v1.copy(pods[this.podI++ % pods.length].pos); else this.wp(0, 130, -16);
        this.aimed(v1, 165, 9, C.orange, 5, 3.2);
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
      if (this.tErupt <= 0) {
        this.tErupt = (this.rage ? 3.2 : 4.6) * k;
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
      a.mesh.rotation.x = a.a;
    }
  }

  protected introPose(t: number): void {
    // it lifts both fists as it wakes
    for (const a of this.arms) { a.a = -Math.max(0, Math.min(1, (t - 2.2) / 1.2)) * (1 - Math.max(0, Math.min(1, (t - 4.6) / 1.2))) * 1.5; a.mesh.rotation.x = a.a; }
  }
}
