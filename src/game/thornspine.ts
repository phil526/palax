import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { C, V } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, BossBase, v1 } from './bosskit';
import type { World } from './world';

// Thorn Spine, keeper of Velta's Seed Core. A living energy craft rooted over the core: a spine
// of ivory vertebrae that rears up and hooks forward, ribs of thorn either side, four thorn pods
// on the ribs and a head with one violet eye. It never leaves its roots. Its pattern follows the
// brief's sketch (sweeping attacks, defensive spores, exposed weak points); the shape, numbers
// and timings are suggestions.
const SPINE_N = 10;
const sy = (i: number) => 22 + i * 13;
const sz = (i: number) => 16 - Math.max(0, i - 4) ** 2 * 1.25;
const HEAD = { y: 152, z: -34 };

function mound(): VoxModel {
  const m = new VoxModel();
  m.box(0, 5, 0, 92, 10, 72, V.earth1); m.box(0, 12, 2, 66, 8, 52, V.emerald); m.box(0, 17, 6, 40, 6, 34, V.moss, false, false);
  for (let k = 0; k < 8; k++) { // roots gripping the ground
    const a = (k / 8) * 6.283 + 0.3;
    for (let s = 0; s < 4; s++) m.box(Math.cos(a) * (40 + s * 13), 9 - s * 2.4, Math.sin(a) * (32 + s * 12), 13 - s * 2, 9 - s * 1.6, 13 - s * 2, s % 2 ? V.earth1 : V.root, false, false);
  }
  // the cradle the core sits in
  m.box(0, 20, -20, 40, 6, 22, C.pale, false, false); m.sym(21, 30, -20, 5, 22, 20, V.leafHi, false, false); m.box(0, 30, -7, 40, 22, 5, V.emerald, false, false);
  return m;
}
function spine(): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < SPINE_N; i++) {
    const y = sy(i), z = sz(i), w = 19 - i * 0.7;
    // an ivory vertebra on a dark cord, with a wing of bone either side and a thorn behind
    m.box(0, y, z, 10, 13.4, 10, V.emerald);
    m.box(0, y, z, w, 8.4, 17, C.pale); m.box(0, y + 4.8, z - 1, w - 4, 1.4, 15, C.white, false, false);
    m.sym(w / 2 + 2.5, y, z + 1, 5, 5.4, 12, C.pale, false, false);
    m.box(0, y + 2, z + 11.5, 5, 7, 9, V.emerald, false, false); m.box(0, y + 5, z + 17.5, 2.6, 5, 7, C.pale, false, false);
    if (i % 2 === 1 || i === 2) { // a pair of ribs, curving forward and down like a rib cage of thorn
      for (let s = 0; s < 6; s++) {
        m.sym(13 + s * 8.4, y + 2 - s * s * 0.62, z - 2 - s * 5.2, 9.6, 6 - s * 0.5, 7 - s * 0.6, s % 2 ? V.moss : V.emerald, false, false);
        if (s % 2 === 0) m.sym(13 + s * 8.4, y + 6.4 - s * s * 0.62, z - 2 - s * 5.2, 2.4, 5, 2.4, C.pale, false, false); // thorns along its back
      }
      m.sym(13 + 6 * 8.4, y - 22, z - 34, 4, 4, 10, C.pale, false, false);
    }
  }
  // neck and head
  m.box(0, 146, -24, 12, 12, 16, V.leafHi);
  m.box(0, HEAD.y, HEAD.z, 24, 15, 26, C.pale); m.box(0, HEAD.y + 9, HEAD.z + 3, 16, 5, 20, V.leafHi, false, false);
  m.box(0, HEAD.y - 9, HEAD.z - 5, 16, 5, 20, V.emerald, false, false); // jaw
  m.sym(9, HEAD.y - 12, HEAD.z - 16, 3, 9, 3, C.pale, false, false); m.sym(4, HEAD.y - 11, HEAD.z - 17, 2, 7, 2, C.pale, false, false);
  for (const [x, h] of [[0, 20], [8, 14], [-8, 14], [14, 9], [-14, 9]]) m.box(x, HEAD.y + 11 + h / 2, HEAD.z + 6, 3.4, h, 3.4, V.emerald, false, false); // crown of thorns
  m.box(0, HEAD.y + 1, HEAD.z - 13.2, 12, 9, 1.4, V.earth0, false, false);
  return m;
}
function lamps(): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < SPINE_N; i++) m.box(0, sy(i) + 6.6, sz(i) - 7.6, 9, 1.8, 1.6, V.violetHi, true, false);
  m.box(0, HEAD.y + 1, HEAD.z - 14.2, 9, 6, 1.4, V.violetHi, true, false); m.box(0, HEAD.y + 1, HEAD.z - 15, 3.4, 3.4, 1, C.pale, true, false);
  m.sym(18.4, 30, -30.4, 2, 14, 1.4, V.violetHi, true, false);
  return m;
}
function pod(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 13, 13, 13, V.emerald); m.box(0, 0, 0, 15.6, 9, 9, V.moss); m.box(0, 0, 0, 9, 15.6, 9, V.moss);
  m.box(0, 0, -6.9, 8, 8, 1.4, V.earth0); m.box(0, 0, -7.7, 5.4, 5.4, 1.2, V.violetHi, true); m.box(0, 0, -8.4, 2.2, 2.2, 0.8, C.pale, true);
  for (const [x, y] of [[7, 7], [-7, 7], [7, -7], [-7, -7]]) m.box(x, y, -4, 2.4, 2.4, 9, C.pale);
  m.box(0, 9.6, 2, 3, 5, 3, V.leaf);
  return m;
}
function podStub(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 8, 8, 8, V.earth0); m.box(0, 3, 0, 5, 5, 5, V.earth1); return m; }
function seed(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 17, 17, 17, V.violetHi, true); m.box(0, 0, 0, 21, 10, 10, V.violet, true); m.box(0, 0, 0, 10, 21, 10, V.violet, true); m.box(0, 0, 0, 10, 10, 21, V.violet, true);
  m.box(0, 0, 0, 7, 7, 23, C.pale, true);
  return m;
}
function petals(): VoxModel {
  const m = new VoxModel();
  for (let k = -2; k <= 2; k++) m.box(k * 8, 32 + Math.abs(k) * -2, -33 + Math.abs(k) * 1.6, 8.6, 28 - Math.abs(k) * 4, 3, k % 2 ? V.leafHi : C.pale, false, false);
  m.box(0, 44, -28, 38, 4, 12, V.leaf, false, false); m.box(0, 30, -35, 4, 20, 1.6, V.emerald, false, false);
  return m;
}
// 0.19: two weapons that can be shot off. The gland under the jaw feeds the streams the head sweeps
// across the arena; the sac on the front of the spine puts out the spores. (Suggestions.)
function gland(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 12, 9, 12, V.violet); m.box(0, -1, 0, 9, 12, 9, V.violetHi, true); m.sym(5, -6, -4, 2, 7, 2, C.pale); m.box(0, 0, -6.6, 5, 4, 1.2, C.pale, true);
  return m;
}
function sac(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 14, 12, 9, V.emerald); m.sym(5, 2, -4, 7, 7, 6, V.violetHi, true); m.box(0, -4, -4.6, 6, 6, 5, V.violet, true); m.box(0, 7, 0, 4, 4, 4, V.leaf);
  return m;
}
export function sporeMine(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 7, 7, 7, V.violetHi, true); m.box(0, 0, 0, 10, 4, 4, V.violet); m.box(0, 0, 0, 4, 10, 4, V.violet); m.box(0, 0, 0, 4, 4, 10, V.violet);
  for (const s of [-1, 1]) { m.box(s * 6.4, 0, 0, 2.6, 1.4, 1.4, C.pale); m.box(0, s * 6.4, 0, 1.4, 2.6, 1.4, C.pale); m.box(0, 0, s * 6.4, 1.4, 1.4, 2.6, C.pale); }
  return m;
}

export class ThornSpine extends BossBase {
  private tPod = 2; private tSweep = 5; private tMine = 6; private tFan = 3; private podI = 0; private charged = false;
  private headSrc = (o: THREE.Vector3) => { this.wp(0, HEAD.y - 2, HEAD.z - 18, o); };
  private gland!: BNode; private sac!: BNode; private sigI = 0;

  constructor(w: World) {
    super(w);
    this.S = 1.5;
    this.dims = { x: 62, y: 84, z: 46, faceY: 70, faceZ: -30 };
    this.ringR = 215; this.ringY = 130; this.lapR = 240; this.lapY = 170;
    this.hull(mound()); this.hull(spine()); this.lamp(lamps());
    this.cover = petals().mesh(this.hullMat, 1); this.group.add(this.cover); this.coverDrop = 34;
    const p = pod, st = podStub();
    this.node('LEFT THORN POD', p(), 47, sy(2) - 16, sz(2) - 28, 9, 110, 0, st); this.node('RIGHT THORN POD', p(), -47, sy(2) - 16, sz(2) - 28, 9, 110, 0, st);
    this.node('LEFT CROWN POD', p(), 47, sy(7) - 16, sz(7) - 28, 9, 110, 1, st); this.node('RIGHT CROWN POD', p(), -47, sy(7) - 16, sz(7) - 28, 9, 110, 1, st);
    this.gland = this.weapon('VENOM GLAND', gland(), 0, HEAD.y - 16, HEAD.z - 8, 8, 130, podStub());
    this.sac = this.weapon('SPORE SAC', sac(), 0, sy(3) + 6, sz(3) - 14, 9, 120, podStub());
    this.setCore(seed(), 0, 32, -22, 12, 620, 'SEED CORE');
    this.stageText = [['DESTROY THE LOWER THORN PODS', '', ''], ['DESTROY THE CROWN PODS', 'LOWER PODS DOWN', 'THE CROWN PODS ARE OPEN']];
    this.coreText = 'DISABLE THE SEED CORE'; this.openText = ['THE PETALS ARE OPENING', 'HIT THE SEED CORE'];
    this.rageText = ['THE SPINE IS THRASHING', 'FINISH THE SEED CORE']; this.rageCol = V.violet;
    this.openRadio = BOSS_RADIO.velta.open; this.rageRadio = BOSS_RADIO.velta.rage;
    this.dyingText = 'SEED CORE FAILING'; this.doneText = 'SEED CORE DISABLED';
    this.mineCols = [V.violetHi, V.leafHi, V.violet];
    this.ready(0);
  }

  protected onReset(): void { this.tPod = 2; this.tSweep = 5; this.tMine = 6; this.tFan = 3; this.podI = 0; this.charged = false; this.sigI = 0; }

  // 0.19, one set piece for each phase: the head lashes a flat beam across the arena, the roots
  // send a shockwave along the ground, and once the core is open it throws a wall of spores.
  protected signature(stage: number): void {
    const o = this.origin;
    const quake = () => this.tell('ROOT QUAKE', 'CLIMB OVER IT', (out) => { this.wp(0, 16, -44, out); }, 1.3, V.leafHi, () => this.pat.ring(o.x, o.z, 135, 780, 46, 16, V.leafHi, V.violetHi));
    if (stage === 0 && this.gland.alive) this.tell('THORN LASH', 'CLIMB OR DIVE', this.headSrc, 1.2, V.violetHi, () => this.pat.scythe(this.headSrc, 110, 0.9, 1.6, 16, V.violetHi));
    else if (stage >= 0 || (this.rage && this.sigI++ % 2 === 1)) quake();
    else this.tell('SPORE WALL', 'FLY THROUGH THE GAP', (out) => { out.copy(this.core.pos); }, 1.3, V.violetHi, () => { this.wp(0, 62, -40); this.pat.wall(v1, 9, 5, 120, 8, V.violetHi); });
  }

  // Spores put out between the Spine and the ship. They drift round it and never leave it.
  private spores(n: number): void {
    const o = this.origin, P = this.w.flight.pos, a0 = Math.atan2(P.x - o.x, P.z - o.z);
    for (let i = 0; i < n; i++) this.mine(sporeMine, 'SPORE', a0 + (i - (n - 1) / 2) * 0.34, 96 + (i % 2) * 34, 60 + i * 24, 16, 14, i % 2 ? 0.16 : -0.16);
  }

  protected fight(dt: number, _dist: number, core: boolean): void {
    if (!this.seen) return;
    const k = this.wk, head = this.gland.alive, sac = this.sac.alive; // a weapon shot off takes its attack with it
    this.tSweep -= dt; this.tMine -= dt;
    if (!core) {
      this.tPod -= dt;
      if (this.tPod <= 0) {
        this.tPod = (this.stage ? 1.25 : 1.6) * k;
        const live = this.nodes.filter((n) => n.alive && n.stage === this.stage);
        if (live.length) this.aimed(v1.copy(live[this.podI++ % live.length].pos), 155, 9, V.violetHi, 5, 3);
      }
      if (this.tSweep <= 0 && head) { this.tSweep = (this.stage ? 7 : 9) * k; this.sweep(this.headSrc, 2.2, 64, 165, 7, V.violetHi); }
      if (this.stage > 0 && this.tMine <= 0 && sac) { this.tMine = 10; this.spores(3); }
      return;
    }
    this.tFan -= dt;
    if (!this.charged && this.tFan <= 0.7) { this.charged = true; this.w.audio.charge(this.core.pos); }
    if (this.tFan <= 0) { this.tFan = (this.rage ? 2.4 : 3.4) * k; this.charged = false; this.fan(this.core.pos, this.rage ? 7 : 5, 8, 190, 9, V.violetHi); }
    if (this.tSweep <= 0 && head) { this.tSweep = (this.rage ? 4.6 : 6.5) * k; this.sweep(this.headSrc, this.rage ? 2.8 : 2.2, this.rage ? 90 : 70, 170, 7, V.leafHi); }
    if (this.tMine <= 0 && sac) { this.tMine = this.rage ? 7 : 9; this.spores(this.rage ? 4 : 3); }
  }

  protected animate(_dt: number): void {
    // the pods breathe
    this.nodes.forEach((n, i) => { if (n.alive) n.mesh.scale.setScalar(1 + Math.sin(this.time * 2.6 + i * 1.7) * 0.05); });
  }
}
