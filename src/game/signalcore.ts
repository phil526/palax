import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { C, L } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, Beam, BossBase, v1 } from './bosskit';
import type { World } from './world';

// The Signal Core: what is sending the Lyria signal. The brief leaves this boss unknown, so all
// of it is a suggestion and none of it is canon: an obelisk of old ice on a rock plinth, a heart
// of light shut behind ice at its middle, two rings of shards turning round it. It was set here
// and it stays here: it never moves from its plinth.
const CORE_Y = 76;

function plinth(): VoxModel {
  const m = new VoxModel();
  m.box(0, 6, 0, 100, 12, 88, L.rock); m.box(0, 15, 0, 74, 8, 64, L.deep); m.box(0, 20, 3, 54, 3, 44, L.snow, false, false);
  for (let k = 0; k < 9; k++) { // broken ice thrown up round the foot
    const a = (k / 9) * 6.283 + 0.5, r = 46 + (k % 3) * 5, h = 16 + (k * 7) % 15;
    m.box(Math.cos(a) * r, 10 + h / 2, Math.sin(a) * r * 0.86, 9, h, 9, k % 2 ? L.ice2 : L.ice1, false, false);
    m.box(Math.cos(a) * r, 10 + h + 3, Math.sin(a) * r * 0.86, 5, 7, 5, L.ice3, false, false);
  }
  // the three stands the resonators sit on
  m.sym(48, 16, -18, 14, 12, 14, L.rock, false, false); m.box(0, 15, -31, 14, 10, 14, L.rock, false, false);
  return m;
}
function obelisk(): VoxModel {
  const m = new VoxModel();
  m.box(0, 38, 6, 36, 36, 34, L.ice1); m.box(0, 38, -11.6, 26, 28, 1.6, L.ice2, false, false);
  // the bay: a back wall and two jambs, the heart between them
  m.box(0, CORE_Y, 13.5, 32, 40, 19, L.deep); m.sym(14, CORE_Y, -4, 6, 40, 16, L.ice2);
  m.box(0, 97.5, -4, 34, 3, 16, L.ice3, false, false); m.box(0, 55, -4, 34, 2, 16, L.ice3, false, false);
  // the upper shaft, the arms the emitters hang from, and the tip
  m.box(0, 112, 6, 30, 32, 28, L.ice2); m.box(0, 112, -8.8, 18, 24, 1.6, L.ice3, false, false);
  m.sym(23, 106, 0, 18, 6, 8, L.ice1, false, false); m.sym(32, 100, 0, 5, 6, 6, L.rock, false, false);
  m.box(0, 134, 6, 22, 14, 20, L.ice3); m.box(0, 146, 6, 14, 12, 13, L.snow); m.box(0, 156, 6, 7, 10, 7, L.snowHi, false, false);
  // frost down the back and the sides
  for (let k = 0; k < 5; k++) m.sym(18.6 - (k > 2 ? 3 : 0), 30 + k * 24, 8, 1.4, 14, 20, L.snow, false, false);
  return m;
}
function veins(): VoxModel {
  const m = new VoxModel();
  for (let k = 0; k < 4; k++) m.sym(9, 26 + k * 7, -12.6, 1.6, 4, 1, L.aurora, true, false);
  for (let k = 0; k < 4; k++) m.sym(6, 102 + k * 6.4, -9.8, 1.4, 3.6, 1, L.aurora, true, false);
  m.box(0, 161.5, 6, 3.4, 3.4, 3.4, L.aurora, true, false); m.box(0, 141, -1, 6, 2, 1, C.cyan, true, false);
  m.sym(17.2, CORE_Y, -12.4, 1, 34, 1, C.cyan, true, false);
  return m;
}
function shutters(): VoxModel {
  const m = new VoxModel();
  m.box(0, CORE_Y, -14, 24, 40, 3, L.ice3, false, false);
  for (let k = -1; k <= 1; k++) m.box(0, CORE_Y + k * 12, -15.8, 20, 1.6, 1, L.snowHi, false, false);
  m.box(0, CORE_Y, -15.8, 1.6, 36, 1, L.ice1, false, false);
  return m;
}
function resonator(): VoxModel {
  const m = new VoxModel();
  m.box(0, -6, 0, 14, 4, 14, L.deep); m.box(0, 3, 0, 9, 16, 9, L.aurora, true); m.box(0, 3, 0, 12, 8, 6, L.ice3); m.box(0, 3, 0, 6, 8, 12, L.ice3);
  m.box(0, 13, 0, 4.6, 6, 4.6, L.snowHi, true); m.sym(6.4, -1, 0, 3, 8, 3, L.ice2);
  return m;
}
function emitter(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 12, 12, 12, L.deep); m.box(0, 0, -2, 14, 6, 10, L.ice2); m.box(0, 0, -2, 6, 14, 10, L.ice2);
  m.box(0, 0, -6.8, 7, 7, 1.6, L.violetHi, true); m.box(0, 0, -7.8, 3, 3, 1, C.pale, true);
  for (const [x, y] of [[6, 6], [-6, 6], [6, -6], [-6, -6]]) m.box(x, y, -6, 2, 2, 8, L.snow);
  return m;
}
function stub(): VoxModel { const m = new VoxModel(); m.box(0, -2, 0, 9, 6, 9, L.rock); m.box(1.5, 2, -1, 4, 5, 4, L.deep); return m; }
function heart(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 14, 14, 11, L.aurora, true); m.box(0, 0, 0, 18, 8, 8, C.cyan, true); m.box(0, 0, 0, 8, 20, 8, C.cyan, true); m.box(0, 0, -6, 6, 6, 2, L.snowHi, true);
  return m;
}
function ring(n: number, rad: number, big: number): VoxModel {
  const m = new VoxModel();
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283, x = Math.cos(a) * rad, z = Math.sin(a) * rad, h = big * (k % 2 ? 0.62 : 1);
    m.box(x, 0, z, 5.4, h, 5.4, k % 2 ? L.ice2 : L.ice3, false, false); m.box(x, h / 2 + 1.6, z, 2.8, 3.2, 2.8, L.snowHi, false, false); m.box(x, -h / 2 - 1.6, z, 2.8, 3.2, 2.8, L.ice1, false, false);
    if (k % 2 === 0) m.box(x * 0.98, 0, z * 0.98, 2, h * 0.5, 2, L.aurora, true, false);
  }
  return m;
}
// 0.19: two weapons that can be shot off (suggestions): the lens at the tip, which the streams and the
// tip's beam come from, and the anchor on the shaft that holds the lower ring and throws the shards.
function lens(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 10, 10, 10, L.ice3); m.box(0, 0, 0, 6, 13, 6, L.aurora, true); m.box(0, 0, -5.6, 5, 5, 1.4, L.snowHi, true); m.sym(6, 0, 0, 2, 6, 6, L.ice1);
  return m;
}
function anchor(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 11, 14, 9, L.deep); m.box(0, 0, -4.8, 7, 10, 1.4, L.violetHi, true); m.box(0, 0, -5.8, 3, 5, 1, C.pale, true); m.box(0, 8.6, 0, 6, 3.2, 6, L.ice2); m.box(0, -8.6, 0, 6, 3.2, 6, L.ice2);
  return m;
}
export function iceMine(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 6, 6, 6, L.aurora, true); m.box(0, 0, 0, 3.4, 13, 3.4, L.ice3); m.box(0, 0, 0, 13, 3.4, 3.4, L.ice3); m.box(0, 0, 0, 3.4, 3.4, 13, L.ice3);
  for (const s of [-1, 1]) { m.box(0, s * 7.6, 0, 1.6, 2.4, 1.6, L.snowHi); m.box(s * 7.6, 0, 0, 2.4, 1.6, 1.6, L.snowHi); }
  return m;
}

export class SignalCore extends BossBase {
  private beamA!: Beam; private beamB!: Beam;
  private from = new THREE.Vector3();
  private ringA!: THREE.Mesh; private ringB!: THREE.Mesh; private spin = 1; private fall = 0;
  private tShot = 2; private shotI = 0; private tBeam = 4; private beamI = 0; private tSweep = 6; private tMine = 7; private tFan = 3; private tSpike = 5; private charged = false;
  private tipSrc = (o: THREE.Vector3) => { this.wp(0, 158, -2, o); };
  private lens!: BNode; private anchor!: BNode; private sigI = 0;

  constructor(w: World) {
    super(w);
    this.S = 1.5;
    this.dims = { x: 60, y: 80, z: 46, faceY: 80, faceZ: -30 };
    this.ringR = 220; this.ringY = 125; this.lapR = 245; this.lapY = 165;
    this.hull(plinth()); this.hull(obelisk()); this.lamp(veins());
    this.cover = shutters().mesh(this.hullMat, 1); this.group.add(this.cover); this.coverDrop = 42;
    const st = stub();
    this.node('LEFT RESONATOR', resonator(), 48, 30, -18, 9, 100, 0, st); this.node('RIGHT RESONATOR', resonator(), -48, 30, -18, 9, 100, 0, st); this.node('FRONT RESONATOR', resonator(), 0, 28, -31, 9, 100, 0, st);
    this.node('LEFT EMITTER', emitter(), 34, 106, -6, 9, 110, 1, st); this.node('RIGHT EMITTER', emitter(), -34, 106, -6, 9, 110, 1, st); this.node('CROWN EMITTER', emitter(), 0, 134, -10, 9, 110, 1, st);
    this.lens = this.weapon('TIP LENS', lens(), 0, 163, 3, 8, 120, st);
    this.anchor = this.weapon('RING ANCHOR', anchor(), -27, 58, -13, 8, 110, st);
    this.setCore(heart(), 0, CORE_Y, -5, 11, 700, 'SIGNAL CORE');
    // two rings of shards turning round it: they are light, not ice, and shots pass through
    this.ringA = ring(12, 66, 20).mesh(this.hullMat, 1); this.ringB = ring(8, 50, 15).mesh(this.hullMat, 1);
    this.group.add(this.ringA, this.ringB);
    this.beamA = this.addBeam((o) => { o.copy(this.from); });
    this.beamB = this.addBeam((o) => { o.copy(this.core.pos); o.z -= 12 * this.S; });
    this.stageText = [
      ['SHATTER THE RESONATORS', '', ''],
      ['DESTROY THE EMITTERS', 'RESONATORS DOWN', 'THE EMITTERS ARE CHARGING'],
    ];
    this.coreText = 'DESTROY THE SIGNAL CORE'; this.openText = ['THE ICE IS CRACKING', 'HIT THE SIGNAL CORE'];
    this.rageText = ['THE SIGNAL IS SCREAMING', 'FINISH THE CORE']; this.rageCol = L.aurora;
    this.openRadio = BOSS_RADIO.lyria.open; this.rageRadio = BOSS_RADIO.lyria.rage;
    this.dyingText = 'SIGNAL FAILING'; this.doneText = 'SIGNAL SILENCED';
    this.mineCols = [L.ice3, L.snowHi, L.aurora];
    this.escorts = [3, 3];
    this.ready(0);
  }

  protected onReset(): void {
    this.tShot = 2; this.shotI = 0; this.tBeam = 4; this.beamI = 0; this.tSweep = 6; this.tMine = 7; this.tFan = 3; this.tSpike = 5; this.charged = false;
    this.spin = 1; this.fall = 0; this.sigI = 0;
    if (this.ringA) this.ringA.visible = true;
    if (this.ringA) { this.ringA.position.set(0, 50, 0); this.ringB.position.set(0, 118, 0); this.ringA.rotation.set(0, 0, 0); this.ringB.rotation.set(0, 0, 0); }
  }

  // Shards of ice put out between the Core and the ship. They drift round it and never leave it.
  private shards(n: number): void {
    const o = this.origin, P = this.w.flight.pos, a0 = Math.atan2(P.x - o.x, P.z - o.z);
    for (let i = 0; i < n; i++) this.mine(iceMine, 'ICE SHARD', a0 + (i - (n - 1) / 2) * 0.36, 104 + (i % 2) * 36, 64 + i * 26, 18, 14, i % 2 ? -0.17 : 0.17);
  }
  // Spikes of ice driven up through the floor: one ahead of the ship and one either side of it.
  private spikes(): void {
    const fl = this.w.flight, P = fl.pos, h = fl.heading, hx = h.x, hz = h.z, n = Math.hypot(hx, hz) || 1;
    const ax = P.x + (hx / n) * 70, az = P.z + (hz / n) * 70;
    for (let i = -1; i <= 1; i++) this.erupt(ax + (-hz / n) * i * 58, az + (hx / n) * i * 58, 28, 1.3 + Math.abs(i) * 0.15, 1.2, 190, 14, L.ice3, L.snowHi);
  }

  // 0.19, one set piece for each phase: a ring of force along the ground, a beam swung flat across
  // the arena, and once the core is open a wall of static with a gap in it.
  protected signature(stage: number): void {
    const o = this.origin, heart = (out: THREE.Vector3) => { out.copy(this.core.pos); out.z -= 12 * this.S; };
    const ringOut = () => this.tell('RESONANCE RING', 'CLIMB OVER IT', (out) => { this.wp(0, 22, -42, out); }, 1.3, L.aurora, () => this.pat.ring(o.x, o.z, 135, 780, 46, 16, L.aurora, L.snowHi));
    const src = this.lens.alive ? this.tipSrc : heart;
    if (stage === 0 || (stage === -1 && this.rage && this.sigI++ % 2 === 1)) ringOut();
    else if (stage > 0) this.tell('PRISM SWEEP', 'CLIMB OR DIVE', src, 1.2, L.violetHi, () => this.pat.scythe(src, 110, 0.9, 1.6, 18, L.violetHi, 7));
    else this.tell('STATIC WALL', 'FLY THROUGH THE GAP', heart, 1.3, C.cyan, () => { heart(v1); this.pat.wall(v1, 9, 5, 120, 8, C.cyan); });
  }
  // The ring anchor shot off: the lower ring breaks up, and no more shards are thrown.
  protected onWeaponDown(n: BNode): void {
    if (n !== this.anchor) return;
    this.ringA.visible = false;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; this.wp(Math.cos(a) * 66, 50, Math.sin(a) * 66); this.w.particles.explosion(v1.x, v1.y, v1.z, 5, [L.ice2, L.ice3, L.snowHi]); }
  }

  protected fight(dt: number, _dist: number, core: boolean): void {
    if (!this.seen) return;
    const k = this.wk, tip = this.lens.alive, shardsOn = this.anchor.alive; // a weapon shot off takes its attack with it
    this.tSweep -= dt; this.tMine -= dt; this.tBeam -= dt;
    if (!core) {
      const live = this.nodes.filter((n) => n.alive && n.stage === this.stage);
      this.tShot -= dt;
      if (this.stage === 0) {
        if (this.tShot <= 0) { this.tShot = 1.5 * k; if (live.length) this.aimed(v1.copy(live[this.shotI++ % live.length].pos), 155, 9, L.aurora, 5, 3); }
        if (this.tSweep <= 0 && tip) { this.tSweep = 9 * k; this.sweep(this.tipSrc, 2.2, 64, 165, 7, C.cyan); }
        return;
      }
      // the emitters take turns: a thin line first, then the beam along it
      if (this.tBeam <= 0 && live.length) {
        this.tBeam = 5.4 * k;
        this.from.copy(live[this.beamI++ % live.length].pos); this.from.z -= 9 * this.S;
        this.fireBeam(this.beamA, 1.5, 0.9, 1.0, 20, L.violetHi, 7);
      }
      if (this.tShot <= 0 && tip) { this.tShot = 2.3 * k; this.tipSrc(v1); this.aimed(v1, 160, 8, L.aurora, 5, 3); }
      if (this.tMine <= 0 && shardsOn) { this.tMine = 10; this.shards(3); }
      return;
    }
    this.tFan -= dt;
    if (!this.charged && this.tFan <= 0.7) { this.charged = true; this.w.audio.charge(this.core.pos); }
    if (this.tFan <= 0) { this.tFan = (this.rage ? 2.5 : 3.5) * k; this.charged = false; this.fan(this.core.pos, this.rage ? 7 : 5, 8, 190, 9, L.aurora); }
    if (this.tBeam <= 0) {
      this.tBeam = (this.rage ? 4.2 : 5.4) * k;
      // from the tip and from the heart by turns; both, one after the other, once it is screaming
      const top = tip && (this.rage || this.beamI++ % 2 === 0);
      if (top) { this.tipSrc(this.from); this.fireBeam(this.beamA, 1.4, 0.9, 1.0, 22, L.violetHi, 7); }
      if (this.rage || !top) this.fireBeam(this.beamB, this.rage ? 2.1 : 1.5, 0.9, this.rage ? 1.5 : 1.0, 22, C.cyan, 8);
    }
    if (this.tSweep <= 0 && tip) { this.tSweep = (this.rage ? 5 : 7) * k; this.sweep(this.tipSrc, 2.4, this.rage ? 90 : 70, 170, 7, C.cyan); }
    if (this.tMine <= 0 && shardsOn) { this.tMine = this.rage ? 7 : 9; this.shards(this.rage ? 4 : 3); }
    if (this.rage) { this.tSpike -= dt; if (this.tSpike <= 0) { this.tSpike = 5.5 * k; this.spikes(); } }
  }

  protected onRage(): void { this.spin = 2.2; }

  protected animate(dt: number): void {
    if (this.state === 'dead') {
      // the rings lose their hold and settle on the plinth
      this.fall = Math.min(1, this.fall + dt * 0.5);
      const k = this.fall * this.fall;
      this.ringA.position.y = 50 - 34 * k; this.ringB.position.y = 118 - 94 * k; this.ringB.rotation.z = 0.2 * k;
      this.spin = Math.max(0, this.spin - dt * 1.5);
    }
    this.ringA.rotation.y += dt * 0.5 * this.spin; this.ringB.rotation.y -= dt * 0.75 * this.spin;
    if (this.state !== 'dead') { this.ringA.position.y = 50 + Math.sin(this.time * 0.9) * 3; this.ringB.position.y = 118 + Math.sin(this.time * 0.9 + 2) * 3; }
    this.nodes.forEach((n, i) => { if (n.alive && n.stage === 0) n.mesh.rotation.y = this.time * 0.8 + i * 2; });
  }
}
