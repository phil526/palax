import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { C, V } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, BossBase, v1 } from './bosskit';
import { clamp, ease, rand } from './types';
import type { World } from './world';

// Thorn Spine, keeper of Velta's Seed Core. A living energy craft rooted over the core: a spine
// of ivory vertebrae that rears up and hooks forward, ribs of thorn either side, four thorn pods
// on the ribs and a head with one violet eye. It never leaves its roots. Its pattern follows the
// brief's sketch (sweeping attacks, defensive spores, exposed weak points); the shape, numbers
// and timings are suggestions.
// 0.21 (suggestions M1 to M10): the spine is now ten vertebrae that sway, each with wings of bone that
// crack off from the top down as it is hurt; its hackles rise and its crown spreads when the lower pods
// go, its ribs open when the petals do, it thrashes in its rage, and it dies by withering.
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
const RIB = { y: 80, z: 8 }, NECK = { y: 146, z: -24 };
// What can be struck: the cord and body of each vertebra, the neck and the skull, where they stand at rest.
function spineSolid(): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < SPINE_N; i++) { m.box(0, sy(i), sz(i), 10, 13.4, 10, V.emerald); m.box(0, sy(i), sz(i), 19 - i * 0.7, 8.4, 17, C.pale); }
  m.box(0, 146, -24, 12, 12, 16, V.leafHi); m.box(0, HEAD.y, HEAD.z, 24, 15, 26, C.pale);
  return m;
}
// One vertebra, round its own centre: an ivory body on a dark cord, a thorn behind, and a band of
// marks nobody has read (M9, a suggestion).
function vertebra(i: number): VoxModel {
  const m = new VoxModel(), w = 19 - i * 0.7;
  m.box(0, 0, 0, 10, 13.4, 10, V.emerald);
  m.box(0, 0, 0, w, 8.4, 17, C.pale); m.box(0, 4.8, -1, w - 4, 1.4, 15, C.white, false, false);
  m.box(0, 2, 11.5, 5, 7, 9, V.emerald, false, false);
  for (let r = 0; r < 2; r++) for (let k = -3; k <= 3; k++) if (((i * 7 + k * 5 + r * 3 + k * k) % 5) < 3) m.box(k * 1.9, 1.2 - r * 2.2, -8.8, 1.3, 1.5, 0.8, r ? V.root : V.earth0, false, false);
  m.sym(w / 2 - 1.4, -4.6, 0, 2, 1.4, 13, V.leafHi, false, false); // the seam where the body meets the cord
  return m;
}
function wings(i: number): VoxModel { const m = new VoxModel(), w = 19 - i * 0.7; m.sym(w / 2 + 2.5, 0, 1, 5, 5.4, 12, C.pale, false, false); m.sym(w / 2 + 5.4, 0.6, 3, 1.4, 3, 6, C.white, false, false); return m; }
function sap(i: number): VoxModel { const m = new VoxModel(), w = 19 - i * 0.7; m.sym(w / 2 + 0.4, 0, 1, 1.2, 4.4, 9, V.violet, true, false); m.sym(w / 2 + 0.9, 1, -2, 0.8, 1.6, 4, V.violetHi, true, false); m.sym(w / 2 + 0.7, -3.4, 4, 1, 2.6, 1.4, V.violetHi, true, false); return m; }
// A split across the face of a vertebra, lit by the sap behind it.
function split(sx: number): VoxModel {
  const m = new VoxModel(), K = (x: number, y: number, w: number, h: number, col: number) => m.box(sx * x, y, -9.2, w, h, 0.8, col, true, false);
  K(-4.4, 2.6, 4.6, 1, V.violet); K(-2, 1.4, 1, 3.2, V.violetHi); K(0.4, 0, 5, 1, V.violet); K(3, -1.4, 1, 3.4, V.violetHi); K(5, -2.8, 4, 1, V.violet);
  m.box(sx * 3, 5.7, -4, 1, 0.8, 9, V.violetHi, true, false);
  return m;
}
function spike(): VoxModel { const m = new VoxModel(); m.box(0, 0, 3.5, 2.6, 5, 7, C.pale, false, false); m.box(0, 0.6, 9, 1.6, 3, 5, C.white, false, false); return m; }
function spineLamp(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 9, 1.8, 1.6, V.violetHi, true, false); return m; }
// One side's ribs, round the point they turn on: curving forward and down like a rib cage of thorn, hung
// with vines that end in a lantern flower (M8), one of them with a dead survey probe on its thorn (M9).
function ribs(sx: number): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false) => m.box(sx * x, y - RIB.y, z - RIB.z, w, h, d, col, emi, false);
  for (let i = 0; i < SPINE_N; i++) {
    if (!(i % 2 === 1 || i === 2)) continue;
    const y = sy(i), z = sz(i);
    for (let s = 0; s < 6; s++) {
      B(13 + s * 8.4, y + 2 - s * s * 0.62, z - 2 - s * 5.2, 9.6, 6 - s * 0.5, 7 - s * 0.6, s % 2 ? V.moss : V.emerald);
      if (s % 2 === 0) B(13 + s * 8.4, y + 6.4 - s * s * 0.62, z - 2 - s * 5.2, 2.4, 5, 2.4, C.pale);
      else B(13 + s * 8.4, y - 1.6 - s * s * 0.62, z - 2 - s * 5.2, 7, 1.2, 4, V.leaf);
    }
    B(13 + 6 * 8.4, y - 22, z - 34, 4, 4, 10, C.pale);
    if (i === 3 || i === 5 || i === 9) { const len = 12 + i * 1.6, vy = y + 2 - 9 * 0.62 - 3; B(38.2, vy - len / 2, z - 17.6, 1.2, len, 1.2, V.moss); B(38.2, vy - len - 1.4, z - 17.6, 3, 3, 3, V.violetHi, true); B(38.2, vy - len + 1.4, z - 17.6, 4.4, 1, 4.4, V.leafHi); }
  }
  const i = sx > 0 ? 5 : 9, px = 46.6, py = sy(i) + 2 - 16 * 0.62 + 6, pz = sz(i) - 22.8;
  B(px, py, pz, 5, 4, 7, C.steel); B(px, py + 0.4, pz - 1, 5.4, 1.4, 2, C.graphite); B(px, py, pz - 3.8, 2.4, 2.4, 0.8, C.darkred); B(px, py + 5, pz, 2, 7, 2, C.pale); B(px + 2, py + 3, pz + 3, 0.8, 5, 0.8, C.graphite);
  return m;
}
// The head, round the top of the neck: skull, brow, cheek spurs and upper teeth. The eye, the crown and
// the jaw are parts of their own.
function head(): VoxModel {
  const m = new VoxModel(), y = HEAD.y - NECK.y, z = HEAD.z - NECK.z, B = (x: number, yy: number, zz: number, w: number, h: number, d: number, col: number) => m.box(x, y + yy, z + zz, w, h, d, col, false, false);
  m.box(0, 0, 0, 12, 12, 16, V.leafHi, false, false);
  B(0, 0, 0, 24, 15, 26, C.pale); B(0, 9, 3, 16, 5, 20, V.leafHi);
  B(0, 11.5, 6, 3.4, 20, 3.4, V.emerald); // the middle thorn of its crown
  B(0, 1, -13.2, 12, 9, 1.4, V.earth0); // the socket
  B(0, 6.6, -13.4, 16, 2.4, 3, V.emerald); B(0, -4.4, -13.4, 14, 1.6, 2, V.leafHi); // brow and cheek ridge
  for (const sx of [1, -1]) { B(sx * 12.8, -1, -4, 2, 5, 12, V.leafHi); B(sx * 13.4, 0, -10, 1.6, 3, 5, C.white); B(sx * 7, -8.6, -11.5, 2, 3.4, 2, C.pale); B(sx * 3, -8.4, -12.5, 1.6, 2.8, 1.6, C.pale); B(sx * 4, 3, -13.9, 1.4, 1.4, 0.8, V.emerald); }
  return m;
}
function crown(sx: number): VoxModel { const m = new VoxModel(); m.box(sx * 4, 7, 0, 3.4, 14, 3.4, V.emerald, false, false); m.box(sx * 10, 4.5, 0, 3.4, 9, 3.4, V.emerald, false, false); m.box(sx * 4, 15, 0, 1.8, 3, 1.8, C.pale, false, false); m.box(sx * 10, 10, 0, 1.8, 3, 1.8, C.pale, false, false); return m; }
function jaw(): VoxModel {
  const m = new VoxModel();
  m.box(0, -2, -13, 16, 5, 20, V.emerald, false, false); m.box(0, -4.8, -12, 12, 1.4, 16, V.moss, false, false);
  m.sym(9, -5, -24, 3, 9, 3, C.pale, false, false); m.sym(4, -4, -25, 2, 7, 2, C.pale, false, false);
  m.sym(6, 1.6, -20, 1.8, 3, 1.8, C.white, false, false); m.sym(2.4, 1.4, -21.6, 1.6, 2.6, 1.6, C.white, false, false);
  return m;
}
function iris(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 9, 6, 1.4, V.violetHi, true, false); m.sym(3.6, 0, -0.2, 1.4, 4, 1.2, V.violet, true, false); return m; }
function pupil(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 3.4, 3.4, 1, C.pale, true, false); return m; }
function lamps(): VoxModel {
  const m = new VoxModel();
  m.sym(18.4, 30, -30.4, 2, 14, 1.4, V.violetHi, true, false);
  for (const [x, z] of [[-36, -30], [30, -34]]) m.box(x, 21.4, z, 1.6, 1.6, 1.6, C.amber, true, false); // the survey party's marker lamps
  return m;
}
// Signs of how big it is (M8, a suggestion): what a survey party left at its foot. A ladder against the
// cradle, two marker poles, a crate and a tent no bigger than one of its teeth.
function camp(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  for (const sx of [-1, 1]) B(-25 + sx * 1.6, 25, -31.6, 0.6, 24, 0.6, C.steel);
  for (let k = 0; k < 9; k++) B(-25, 15 + k * 2.6, -31.6, 3.4, 0.5, 0.6, C.steel);
  for (const [x, z] of [[-36, -30], [30, -34]]) { B(x, 15, z, 0.7, 12, 0.7, C.graphite); B(x + 1.4, 19, z, 2.4, 1.6, 0.4, C.orange); }
  B(-33, 11.4, -38, 3, 2.6, 3, C.desert); B(-30, 11, -39, 2, 2, 2, C.steel);
  B(34, 11.6, -38, 5, 3, 4, C.white); B(34, 13.6, -38, 3, 1.2, 4, C.pale); B(34, 11, -40.2, 1.4, 2, 0.4, C.shadow);
  // old wounds in the mound that have grown over (M9)
  B(-20, 16.4, 20, 14, 1, 2, V.earth0); B(-16, 16.4, 23, 8, 1, 1.4, V.earth0); B(24, 16.4, 18, 2, 1, 12, V.earth0);
  return m;
}
function moth(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 1.6, 1.6, 3.4, V.violetHi, true, false); m.sym(2.6, 0.4, 0, 3.6, 0.6, 2.8, C.pale, false, false); return m; }
function pod(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 13, 13, 13, V.emerald); m.box(0, 0, 0, 15.6, 9, 9, V.moss); m.box(0, 0, 0, 9, 15.6, 9, V.moss);
  m.box(0, 0, -6.9, 8, 8, 1.4, V.earth0); m.box(0, 0, -7.7, 5.4, 5.4, 1.2, V.violetHi, true); m.box(0, 0, -8.4, 2.2, 2.2, 0.8, C.pale, true);
  for (const [x, y] of [[7, 7], [-7, 7], [7, -7], [-7, -7]]) m.box(x, y, -4, 2.4, 2.4, 9, C.pale);
  m.box(0, 9.6, 2, 3, 5, 3, V.leaf);
  for (const [x, y] of [[0, 5.4], [0, -5.4], [5.4, 0], [-5.4, 0]]) m.box(x, y, -7.4, x ? 1.2 : 4, x ? 4 : 1.2, 0.8, V.violet, true); // the ring round its eye
  m.sym(8.4, 0, 2, 1.4, 5, 5, V.leafHi); m.box(0, -9, 1, 5, 2.4, 5, V.earth1);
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
  m.sym(6.4, 1, 1, 1.2, 5, 6, V.emerald); m.sym(3, 5, 3, 1.6, 4, 1.6, V.leaf); m.box(0, -7.6, 1, 4, 2.4, 4, V.violetHi, true); // ducts up into the jaw, and a drop forming
  return m;
}
function sac(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 14, 12, 9, V.emerald); m.sym(5, 2, -4, 7, 7, 6, V.violetHi, true); m.box(0, -4, -4.6, 6, 6, 5, V.violet, true); m.box(0, 7, 0, 4, 4, 4, V.leaf);
  m.sym(7.6, -1, 0, 1.2, 8, 5, V.moss); m.box(0, 1.6, -5, 1, 9, 0.8, V.leafHi); m.sym(5, 6.4, -6.4, 2, 2, 1.4, C.pale, true); // veins, and two spores ready to go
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
  private headSrc = (o: THREE.Vector3) => { this.head.updateWorldMatrix(true, false); this.head.localToWorld(o.set(0, HEAD.y - NECK.y - 2, HEAD.z - NECK.z - 18)); };
  private gland!: BNode; private sac!: BNode; private sigI = 0;
  // 0.21: the parts that move
  private verts: THREE.Mesh[] = []; private spikes: THREE.Mesh[] = []; private vLamps: THREE.Mesh[] = [];
  private head!: THREE.Group; private jaw!: THREE.Mesh; private crownL!: THREE.Mesh; private crownR!: THREE.Mesh; private eye!: THREE.Mesh; private pupil!: THREE.Mesh;
  private ribL!: THREE.Mesh; private ribR!: THREE.Mesh;
  private swayPh = 0; private roarT = 0; private headP = -0.45; private jawA = 0;

  constructor(w: World) {
    super(w);
    this.S = 1.5;
    this.dims = { x: 62, y: 84, z: 46, faceY: 70, faceZ: -30 };
    this.ringR = 215; this.ringY = 130; this.lapR = 240; this.lapY = 170;
    this.facePos.set(0, HEAD.y, HEAD.z - 8); this.glowCols = [V.violetHi, V.violet, V.violetHi]; this.runaway = false; this.wreckSmoke = false;
    this.hull(mound()); this.hull(camp(), this.hullMat, false); this.solid(spineSolid()); this.lamp(lamps());
    for (const c of [C.pale, V.emerald, V.moss]) if (!this.colours.includes(c)) this.colours.push(c);
    for (let i = 0; i < SPINE_N; i++) {
      const v = this.part(vertebra(i), 0, sy(i), sz(i)); this.verts.push(v);
      this.plate(wings(i), 0.93 - (SPINE_N - 1 - i) * 0.075, 0, 26, -34, sap(i), v); // the wings of bone crack off from the top down
      this.spikes.push(this.part(spike(), 0, 5, 14, v));
      this.vLamps.push(this.part(spineLamp(), 0, 6.6, -7.6, v, this.glowMat));
    }
    this.ribL = this.part(ribs(1), 0, RIB.y, RIB.z); this.ribR = this.part(ribs(-1), 0, RIB.y, RIB.z);
    this.head = this.pivot(0, NECK.y, NECK.z); this.head.rotation.order = 'YXZ';
    const hy = HEAD.y - NECK.y, hz = HEAD.z - NECK.z;
    this.part(head(), 0, 0, 0, this.head);
    this.crownL = this.part(crown(1), 0, hy + 11, hz + 6, this.head); this.crownR = this.part(crown(-1), 0, hy + 11, hz + 6, this.head);
    this.jaw = this.part(jaw(), 0, hy - 7, hz + 8, this.head);
    this.eye = this.part(iris(), 0, hy + 1, hz - 14.2, this.head, this.glowMat); this.pupil = this.part(pupil(), 0, hy + 1, hz - 15, this.head, this.glowMat);
    this.cover = petals().mesh(this.hullMat, 1); this.group.add(this.cover); this.coverDrop = 34;
    const p = pod, st = podStub();
    this.node('LEFT THORN POD', p(), 47, sy(2) - 16, sz(2) - 28, 9, 110, 0, st); this.node('RIGHT THORN POD', p(), -47, sy(2) - 16, sz(2) - 28, 9, 110, 0, st);
    this.node('LEFT CROWN POD', p(), 47, sy(7) - 16, sz(7) - 28, 9, 110, 1, st); this.node('RIGHT CROWN POD', p(), -47, sy(7) - 16, sz(7) - 28, 9, 110, 1, st);
    this.gland = this.weapon('VENOM GLAND', gland(), 0, hy - 17, hz + 4, 8, 130, podStub(), this.head);
    this.sac = this.weapon('SPORE SAC', sac(), 0, sy(3) + 6, sz(3) - 14, 9, 120, podStub());
    this.setCore(seed(), 0, 32, -22, 12, 620, 'SEED CORE');
    for (let k = 0; k < 6; k++) this.mote(moth(), 62 + (k % 3) * 22, 58 + k * 17, (k % 2 ? -1 : 1) * (0.42 + k * 0.05), k * 1.1, 0.8, 0, -6, 5);
    this.fireAt(0, sy(8), sz(8) - 9, 0.3); this.fireAt(0, sy(4), sz(4) - 9, 0.18);
    // the bone itself splits as it is hurt, and the sap shows through (M2): high on the spine first, the root last
    ([[7, 0.66], [5, 0.66], [6, 0.42], [3, 0.42], [2, 0.2], [1, 0.2]] as [number, number][]).forEach(([i, at], n) => this.crack(split(n % 2 ? -1 : 1), at, this.verts[i]));
    this.stageText = [['DESTROY THE LOWER THORN PODS', '', ''], ['DESTROY THE CROWN PODS', 'LOWER PODS DOWN', 'THE CROWN PODS ARE OPEN']];
    this.coreText = 'DISABLE THE SEED CORE'; this.openText = ['THE PETALS ARE OPENING', 'HIT THE SEED CORE'];
    this.rageText = ['THE SPINE IS THRASHING', 'FINISH THE SEED CORE']; this.rageCol = V.violet;
    this.openRadio = BOSS_RADIO.velta.open; this.rageRadio = BOSS_RADIO.velta.rage;
    this.dyingText = 'SEED CORE FAILING'; this.doneText = 'SEED CORE DISABLED';
    this.mineCols = [V.violetHi, V.leafHi, V.violet];
    this.ready(0);
  }

  protected onReset(): void {
    this.tPod = 2; this.tSweep = 5; this.tMine = 6; this.tFan = 3; this.podI = 0; this.charged = false; this.sigI = 0;
    this.swayPh = 0; this.roarT = 0; this.headP = -0.45; this.jawA = 0;
    if (this.head) this.pose(0);
  }
  roar(dur: number): void { super.roar(dur); this.roarT = dur + 0.5; }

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

  protected introPose(t: number): void { if (t > 2.3 && t < 3.7) this.roarT = 0.3; }

  // 0.21 (M1, M3, M6, M7): everything that moves. The spine sways (and thrashes in its rage), its hackles
  // rise once the lower pods are gone, the crown spreads, the ribs open with the petals, the head follows
  // the ship and bends over the open core, the jaw works, and light runs up the spine.
  private pose(dt: number): void {
    const t = this.time, g = this.gaze, dead = this.state === 'dead', dying = this.state === 'dying', asleep = !this.lit && !dead && !dying;
    this.roarT = Math.max(0, this.roarT - dt);
    this.swayPh += dt * (asleep ? 0.45 : 0.9 + this.k3 * 1.8) * (this.stunned ? 0.15 : 1);
    const amp = ((asleep ? 0.8 : 2.4) + this.k3 * 5.5) * (1 - this.kd), e = this.kd * 5.6;
    let hx = 0, hw = 0;
    for (let i = 0; i < SPINE_N; i++) {
      const v = this.verts[i], q = Math.pow(i / 9, 1.4), a = this.swayPh - i * 0.5;
      const wi = dead ? 1 : dying ? clamp((e - 0.6 - (9 - i) * 0.3) / 1.6, 0, 1) : 0; // how far this vertebra has withered
      const x = Math.sin(a) * amp * q;
      v.position.set(x, sy(i) - wi * i * 2.2, sz(i) - wi * i * 1.5);
      v.rotation.set(-wi * 0.25, Math.sin(a + 1) * 0.025 * amp * q, -Math.cos(a) * 0.012 * amp * q);
      this.spikes[i].rotation.x = -(this.k1 * 0.75 + this.k3 * 0.25 * Math.sin(t * 9 + i)) * (1 - wi);
      const pulse = Math.max(0, Math.sin(t * (2.2 + this.k3 * 3) - i * 0.7));
      this.vLamps[i].scale.x = dead || (dying && e > 0.4 + (9 - i) * 0.28) ? 0.001 : 0.55 + 0.8 * pulse * pulse;
      if (i === 9) { hx = x; hw = wi; }
    }
    const crane = this.k2 * (1 - this.kd), want = asleep ? -0.45 : g.pitch * 0.7 - crane * 0.15 - (dead || dying ? this.kd * 0.7 : 0);
    this.headP += (want - this.headP) * (dt > 0 ? ease(dt, 0.25) : 1);
    this.head.position.set(hx * 1.1, NECK.y - hw * 20 + this.k1 * 3 - crane * 6, NECK.z - hw * 13.5 - crane * 8);
    this.head.rotation.set(this.headP, g.yaw * 0.75, Math.sin(this.swayPh - 4.5) * 0.02 * amp);
    const open = dead ? 1 : this.roarT > 0 ? 1 : this.pat.busy ? 0.7 : asleep ? 0.05 : 0.14 + Math.sin(t * 1.7) * 0.08;
    this.jawA += (open - this.jawA) * (dt > 0 ? ease(dt, 0.12) : 1); this.jaw.rotation.x = -this.jawA * 0.36;
    const splay = (this.k1 * 0.45 + this.k3 * 0.2) * (1 - this.kd);
    this.crownL.rotation.z = -splay; this.crownR.rotation.z = splay;
    this.eye.visible = this.lit && g.lid < 0.97; this.eye.scale.y = Math.max(0.08, 1 - g.lid * 0.92);
    this.pupil.visible = this.eye.visible && g.lid < 0.7; this.pupil.position.x = clamp(-g.yaw * 3.2, -2.6, 2.6); this.pupil.position.y = HEAD.y - NECK.y + 1 + clamp(g.pitch * 2.2, -1.1, 1.1);
    const spread = this.k2 * 0.42 * (1 - this.kd * 0.4) + (this.k2 < 0.5 ? Math.sin(t * 1.1) * 0.014 : Math.sin(t * 2.3) * 0.03), droop = this.kd * 0.3;
    this.ribL.rotation.set(0, -spread, -droop); this.ribR.rotation.set(0, spread, droop);
  }

  protected animate(dt: number): void {
    // the pods breathe; a pod's stump stays on its rib until the ribs open
    this.nodes.forEach((n, i) => { if (n.alive) n.mesh.scale.setScalar(1 + Math.sin(this.time * 2.6 + i * 1.7) * 0.05); else if (n.stub) n.stub.visible = this.k2 < 0.04; });
    this.pose(dt);
    // the husk sheds a spore now and then
    if (this.state === 'dead' && Math.random() < dt * 5) { this.wp(rand(-30, 30), rand(30, 110), rand(-30, 10)); this.w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-6, 6), vy: rand(4, 14), vz: rand(-6, 6), life: rand(2, 3.4), s0: 2.4, s1: 1, c0: V.violetHi, c1: V.leafHi, a0: 0.9, a1: 0 }); }
  }

  // 0.21 (M10): it does not blow up, it withers. The light goes out of the spine from the top down, each
  // vertebra sags in turn, the head drops, the seed shrinks to nothing, and what is left lets go of its spores.
  protected boom(): void {
    const w = this.w, i = Math.floor(rand(0, SPINE_N));
    this.wp(rand(-12, 12), sy(i), sz(i) - 8);
    for (let k = 0; k < 9; k++) w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-34, 34), vy: rand(-4, 36), vz: rand(-40, 10), life: rand(1.2, 2.2), s0: rand(2, 5), s1: 1, c0: k % 3 ? V.violetHi : V.leafHi, c1: V.violet, a0: 0.95, a1: 0, drag: 1.4 });
    if (Math.random() < 0.4) w.audio.breath(v1); else w.audio.hit(v1);
    w.shake(0.15);
  }
  protected dying(_e: number): void {
    this.coreMesh.scale.setScalar(Math.max(0.05, 1 - this.kd * 1.05));
    this.hullMat.uniforms.uFlash.value = this.kd * 0.5; (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(V.earth1);
  }
  protected finale(): void {
    const w = this.w;
    for (let i = 0; i < 150; i++) {
      const k = i % SPINE_N; this.wp(rand(-26, 26), sy(k) - k * 2.2 + rand(-8, 8), sz(k) - k * 1.5 + rand(-12, 12));
      const a = rand(0, 6.283), sp = rand(30, 150);
      w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: Math.cos(a) * sp, vy: rand(10, 120), vz: Math.sin(a) * sp, life: rand(2.2, 4.2), s0: rand(2, 6), s1: 1.2, c0: i % 4 === 0 ? C.pale : i % 2 ? V.violetHi : V.leafHi, c1: V.violet, a0: 0.95, a1: 0, grav: -4, drag: 1.1 });
    }
    for (let i = 0; i < 26; i++) { this.wp(rand(-40, 40), rand(30, 130), rand(-30, 20)); w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-60, 60), vy: rand(20, 110), vz: rand(-60, 60), life: rand(1.6, 2.6), s0: rand(3, 6), s1: 2, c0: i % 2 ? V.emerald : C.pale, grav: 110, drag: 0.3, spin: rand(-6, 6) }); }
  }
  protected onDead(): void { this.hullMat.uniforms.uFlash.value = 0.5; (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(V.earth0); }
}
