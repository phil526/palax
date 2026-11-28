import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { C, L } from '../palette';
import { VoxModel } from '../render/voxel';
import { BNode, Beam, BossBase, v1 } from './bosskit';
import { clamp, ease, rand } from './types';
import type { World } from './world';

// The Signal Core: what is sending the Lyria signal. The brief leaves this boss unknown, so all
// of it is a suggestion and none of it is canon: an obelisk of old ice on a rock plinth, a heart
// of light shut behind ice at its middle, two rings of shards turning round it. It was set here
// and it stays here: it never moves from its plinth.
// 0.21 (suggestions M1 to M10): an eye of light opens on its upper shaft and follows the ship; a beam
// goes up from its tip into the sky; its veins flash like a signal being sent; slabs of frost lean away
// from its foot when the resonators go; the whole upper shaft lifts off and floats once the heart is
// open; its crown breaks into shards that circle the tip in its rage; and it does not blow up: it goes
// silent. A survey camp at its foot, a frozen wreck and rows of marks nobody can read are suggestions too.
const CORE_Y = 76;
const SIGNAL = '1011100101101110100110111010';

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
// The lower block and the bay the heart sits in: these never move.
function obelisk(): VoxModel {
  const m = new VoxModel();
  m.box(0, 38, 6, 36, 36, 34, L.ice1); m.box(0, 38, -11.6, 26, 28, 1.6, L.ice2, false, false);
  m.box(0, CORE_Y, 13.5, 32, 40, 19, L.deep); m.sym(14, CORE_Y, -4, 6, 40, 16, L.ice2);
  m.box(0, 97.5, -4, 34, 3, 16, L.ice3, false, false); m.box(0, 55, -4, 34, 2, 16, L.ice3, false, false);
  for (let k = 0; k < 2; k++) m.sym(18.6, 30 + k * 24, 8, 1.4, 14, 20, L.snow, false, false); m.sym(18.6, 78, 14, 1.4, 14, 12, L.snow, false, false);
  // cut corners, courses and icicles (M5)
  for (const sx of [1, -1]) { m.box(sx * 17.4, 38, -10.4, 2.4, 36, 2.4, L.ice3, false, false); m.box(sx * 16.4, 76, -12.2, 2, 40, 1.2, L.ice3, false, false); }
  m.box(0, 20.8, -11.8, 38, 1.6, 2, L.ice3, false, false); m.box(0, 56.6, -11.8, 38, 1.2, 2, L.snow, false, false);
  for (const [x, h] of [[-13, 5], [-7, 3], [4, 6], [11, 3.4]]) m.box(x, 96 - h / 2, -11, 1.4, h, 1.4, L.snowHi, false, false);
  // rows of marks cut into the foot (M9)
  for (let r = 0; r < 3; r++) for (let k = -5; k <= 5; k++) if (((k * 7 + r * 11 + k * k) % 5) < 3 && Math.abs(k) > 0) m.box(k * 2.1, 47 - r * 3, -12.5, 1.4, 2, 0.6, L.deep, false, false);
  return m;
}
// What can be struck of the upper shaft and the crown (they lift, so these are moved with them).
function upperSolid(): VoxModel { const m = new VoxModel(); m.box(0, 112, 6, 30, 32, 28, L.ice2); m.box(0, 134, 6, 22, 14, 20, L.ice3); return m; }
function upper(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  B(0, 112, 6, 30, 32, 28, L.ice2); B(0, 112, -8.8, 18, 24, 1.6, L.ice3);
  m.sym(23, 106, 0, 18, 6, 8, L.ice1, false, false); m.sym(32, 100, 0, 5, 6, 6, L.rock, false, false);
  B(0, 134, 6, 22, 14, 20, L.ice3); B(0, 156, 6, 7, 10, 7, L.snowHi);
  m.sym(15.6, 112, 8, 1.4, 14, 20, L.snow, false, false); m.sym(11.6, 134, 8, 1.4, 8, 14, L.snow, false, false);
  for (const sx of [1, -1]) { B(sx * 14.4, 112, -7.6, 2.4, 32, 2.4, L.ice3); for (const [dx, h] of [[20, 4], [26, 6], [30, 3]]) B(sx * dx, 103 - h / 2, -2, 1.2, h, 1.2, L.snowHi); }
  B(0, 96.6, 6, 26, 1.2, 24, L.deep); B(0, 127.6, -4.4, 24, 1.4, 1.2, L.snow);
  // the socket of its eye, and a brow of frost over it
  B(0, 113, -9.5, 17, 11, 1, L.deep); B(0, 119.6, -10.2, 19, 2, 1.6, L.snow); B(0, 106.6, -10, 17, 1.2, 1.2, L.ice1);
  return m;
}
function shard(sx: number, sz: number): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 6.6, 12, 6, sx * sz > 0 ? L.snow : L.ice3, false, false); m.box(sx * 1.2, 7, sz * 1, 3, 3, 3, L.snowHi, false, false); m.box(-sx * 2.4, -2, -sz * 2.2, 1.2, 5, 1.2, L.aurora, true, false); return m; }
function irisM(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 9, 6.4, 1, C.cyan, true, false); m.sym(3.4, 0, -0.3, 1.4, 4.4, 0.8, L.aurora, true, false); return m; }
function pupilM(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 3, 3, 1, L.snowHi, true, false); return m; }
function lid(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 17, 4.6, 1.4, L.ice3, false, false); m.box(0, 0, -0.8, 13, 1, 0.6, L.snowHi, false, false); return m; }
function skyBeam(): VoxModel { const m = new VoxModel(); m.box(0, 280, 0, 2.4, 560, 2.4, L.aurora, true, false); m.box(0, 280, 0, 1, 560, 1, L.snowHi, true, false); return m; }
// A slab of frost standing against the foot, round the edge it leans on.
function slab(w: number): VoxModel { const m = new VoxModel(); m.box(0, 15, 0, w, 30, 2.6, L.ice2, false, false); m.box(0, 31, 0, w - 3, 3, 2, L.snow, false, false); m.box(-w / 4, 12, -1.5, 1.2, 16, 0.6, L.ice3, false, false); m.box(w / 5, 20, -1.5, 1.2, 10, 0.6, L.snowHi, false, false); return m; }
function veinsLow(): VoxModel {
  const m = new VoxModel();
  for (let k = 0; k < 4; k++) m.sym(9, 26 + k * 7, -12.6, 1.6, 4, 1, L.aurora, true, false);
  for (let k = 0; k < 5; k++) m.box(-4 + k * 2.1, 30 + ((k * 3) % 4) * 4, -12.6, 1.2, 5, 1, C.cyan, true, false); // what shows behind the frost when it leans away
  return m;
}
function veinsMid(): VoxModel { const m = new VoxModel(); m.sym(17.2, CORE_Y, -12.9, 1, 34, 1, C.cyan, true, false); m.box(-34, 20.6, -40, 1.2, 1.2, 1.2, C.red, true, false); m.box(-39, 16.4, -35.4, 1.6, 1.2, 0.6, C.amber, true, false); return m; }
function veinsUp(): VoxModel {
  const m = new VoxModel();
  for (let k = 0; k < 4; k++) m.sym(11, 100 + k * 6.4, -9.8, 1.4, 3.6, 1, L.aurora, true, false);
  m.box(0, 161.5, 6, 3.4, 3.4, 3.4, L.aurora, true, false); m.box(0, 141, -1, 6, 2, 1, C.cyan, true, false); m.sym(8, 134, -4.4, 1.2, 8, 1, L.aurora, true, false);
  return m;
}
// Signs of how big it is and of who came before (M8, M9: suggestions). A survey hut, its mast and crates
// on the corner of the plinth, a ladder up to it, flags on the ice, and the wing and tail of a fighter
// frozen into the rubble at its foot.
function camp(): VoxModel {
  const m = new VoxModel(), B = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => m.box(x, y, z, w, h, d, col, false, false);
  B(-39, 14, -38, 7, 4, 5, C.white); B(-39, 16.4, -38, 7.6, 1, 5.6, C.orange); B(-39, 17.2, -38, 5, 0.8, 4, L.snow); B(-39, 13.4, -40.6, 1.6, 2.6, 0.4, L.deep);
  B(-34, 16, -40, 0.6, 9, 0.6, C.steel); B(-33, 13, -36, 2, 2, 2, C.desert); B(-31, 12.8, -38.4, 1.6, 1.6, 1.6, C.steel);
  for (const dx of [-1.2, 1.2]) B(-28 + dx, 6, -44.5, 0.5, 13, 0.5, C.steel); for (let k = 0; k < 6; k++) B(-28, 1.4 + k * 2, -44.5, 2.4, 0.4, 0.5, C.steel);
  for (const [x, z] of [[-46, -30], [-20, -42], [44, -40]]) { B(x, 15, z, 0.5, 6, 0.5, C.graphite); B(x + 1.2, 17, z, 2, 1.4, 0.4, C.orange); }
  B(38, 15, -36, 5, 3, 13, C.steel); B(38, 16.8, -39, 3, 1.2, 4, C.navy); B(44, 16, -33, 9, 1, 6, C.steel); B(47, 16.6, -33, 2, 0.6, 6, C.orange); B(38, 19, -30.4, 1, 5, 3, C.steel); B(38, 21, -30.4, 1.2, 1.4, 3, C.orange);
  B(36, 13.6, -41, 9, 3.4, 4, L.ice2); B(42, 13.4, -38, 4, 3, 5, L.ice1); B(34.6, 14.4, -34, 2.4, 4.4, 6, L.ice2);
  return m;
}
function mote(): VoxModel { const m = new VoxModel(); m.box(0, 0, 0, 2, 5, 2, L.ice3, false, false); m.box(0, 0, 0, 3.4, 1.6, 1.6, L.snowHi, false, false); m.box(0, 0, 0, 1, 1, 1, L.aurora, true, false); return m; }
function frost(x: number, y: number, z: number, w: number, h: number): VoxModel { const m = new VoxModel(); m.box(x, y, z, w, h, 1.4, L.snow, false, false); m.box(x - w * 0.15, y + h * 0.2, z - 0.8, w * 0.5, 1, 0.6, L.snowHi, false, false); m.box(x + w * 0.2, y - h * 0.25, z - 0.8, 1, h * 0.3, 0.6, L.ice3, false, false); return m; }
function fracture(x: number, y: number, z: number, w: number, h: number): VoxModel { const m = new VoxModel(); m.box(x, y, z, w - 1, h - 1, 0.6, L.deep, false, false); m.box(x, y + h * 0.1, z - 0.4, 1, h * 0.7, 0.6, C.cyan, true, false); m.box(x + w * 0.15, y - h * 0.1, z - 0.4, w * 0.4, 1, 0.6, L.aurora, true, false); m.box(x - w * 0.2, y + h * 0.25, z - 0.4, w * 0.3, 1, 0.6, C.cyan, true, false); return m; }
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
  m.box(0, -1, 6.4, 3, 8, 3, L.ice2); m.box(0, -1, -6.4, 3, 8, 3, L.ice2); m.box(0, -8.4, 0, 16, 1, 16, L.snow); for (const y of [-2, 8]) m.box(0, y, 0, 10, 0.8, 10, L.deep);
  return m;
}
function emitter(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 12, 12, 12, L.deep); m.box(0, 0, -2, 14, 6, 10, L.ice2); m.box(0, 0, -2, 6, 14, 10, L.ice2);
  m.box(0, 0, -6.8, 7, 7, 1.6, L.violetHi, true); m.box(0, 0, -7.8, 3, 3, 1, C.pale, true);
  for (const [x, y] of [[6, 6], [-6, 6], [6, -6], [-6, -6]]) m.box(x, y, -6, 2, 2, 8, L.snow);
  for (const [x, y] of [[0, 4.6], [0, -4.6], [4.6, 0], [-4.6, 0]]) m.box(x, y, -7.4, x ? 1 : 4, x ? 4 : 1, 0.8, L.aurora, true); m.box(0, 7.6, 2, 5, 1.4, 6, L.snowHi);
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
  m.box(0, 0, 5.6, 5, 5, 1.4, L.snowHi, true); m.box(0, 7.4, 0, 3, 2, 3, L.snowHi); m.sym(4, 4, -4, 1.4, 1.4, 1.4, L.snow); m.sym(4, -4, -4, 1.4, 1.4, 1.4, L.snow);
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
  private tipSrc = (o: THREE.Vector3) => { this.wp(0, 158 + this.lift, -2, o); };
  private lens!: BNode; private anchor!: BNode; private sigI = 0;
  // 0.21: the upper shaft as a part of its own, and the rest that moves
  private top!: THREE.Group; private lift = 0; private up: { a: { y0: number; y1: number }; y0: number; y1: number }[] = [];
  private crownBits: THREE.Mesh[] = []; private slabs: THREE.Mesh[] = []; private iris!: THREE.Mesh; private pupil!: THREE.Mesh; private lidA!: THREE.Mesh; private lidB!: THREE.Mesh;
  private sky!: THREE.Mesh; private vLow!: THREE.Mesh; private vMid!: THREE.Mesh; private vUp!: THREE.Mesh; private drop = 0;

  constructor(w: World) {
    super(w);
    this.S = 1.5;
    this.dims = { x: 60, y: 80, z: 46, faceY: 80, faceZ: -30 };
    this.ringR = 220; this.ringY = 125; this.lapR = 245; this.lapY = 165;
    this.facePos.set(0, 113, -10); this.glowCols = [L.aurora, C.cyan, L.violetHi]; this.runaway = false; this.wreckSmoke = false; this.deathBlast = false;
    this.hull(plinth()); this.hull(camp(), this.hullMat, false); this.hull(obelisk());
    this.top = this.pivot(0, 0, 0);
    const n0 = this.solids.length; this.solid(upperSolid()); this.up = this.solids.slice(n0).map((a) => ({ a, y0: a.y0, y1: a.y1 }));
    this.part(upper(), 0, 0, 0, this.top);
    for (const sx of [1, -1]) for (const sz of [1, -1]) this.crownBits.push(this.part(shard(sx, sz), sx * 3.5, 146, 6 + sz * 3.3, this.top));
    this.iris = this.part(irisM(), 0, 113, -10.2, this.top, this.glowMat); this.pupil = this.part(pupilM(), 0, 113, -10.8, this.top, this.glowMat);
    this.lidA = this.part(lid(), 0, 120, -10.6, this.top); this.lidB = this.part(lid(), 0, 106, -10.6, this.top);
    this.sky = this.part(skyBeam(), 0, 166, 6, this.top, this.glowMat);
    this.vLow = this.part(veinsLow(), 0, 0, 0, this.group, this.glowMat); this.vMid = this.part(veinsMid(), 0, 0, 0, this.group, this.glowMat); this.vUp = this.part(veinsUp(), 0, 0, 0, this.top, this.glowMat);
    // slabs of frost against the foot: two in front, one either side
    for (const [x, z, sw, ry] of [[-8.4, -13.6, 14, 0], [8.4, -13.6, 14, 0], [19.6, 2, 18, -1.5708], [-19.6, 2, 18, 1.5708]]) { const g = this.pivot(x, 20, z); g.rotation.y = ry; this.slabs.push(this.part(slab(sw), 0, 0, 0, g)); }
    // frost that cracks off as it is hurt (M2), and the fractures under it
    const F: [number, number, number, number, number, THREE.Object3D][] = [[0, 134, -4.8, 16, 9, this.top], [14, 86, -12.7, 6, 14, this.group], [-14, 86, -12.7, 6, 14, this.group], [14, 66, -12.7, 6, 14, this.group], [-14, 66, -12.7, 6, 14, this.group], [0, 100.6, -12.4, 22, 4, this.group], [0, 123, -9.6, 20, 5, this.top]];
    F.forEach(([x, y, z, fw, fh, host], i) => this.plate(frost(x, y, z, fw, fh), 0.9 - i * 0.1, x * 2, 18, -40, fracture(x, y, z + 0.6, fw, fh), host));
    const c1 = new VoxModel(), c2 = new VoxModel(), c3 = new VoxModel(), K = (m: VoxModel, x: number, y: number, z: number, cw: number, ch: number, col: number = C.cyan) => m.box(x, y, z, cw, ch, 0.8, col, true, false);
    K(c1, -15, 30, -11.9, 1.2, 12); K(c1, -11, 36, -12.6, 8, 1.2, L.aurora); K(c1, 30, 14, -32.2, 14, 1.2); K(c1, -30, 20.4, -20, 1.2, 1.2);
    K(c2, 15, 44, -11.9, 1.2, 14, L.aurora); K(c2, 12, 50, -12.6, 6, 1.2); K(c2, -24, 10, -44.2, 16, 1.2); K(c2, -8, 8, -44.2, 1.2, 6, L.aurora);
    K(c3, 0, 24, -12.6, 18, 1.4, L.snowHi); K(c3, -6, 28, -12.6, 1.4, 8, L.snowHi); K(c3, 10, 6, -44.2, 1.4, 8, L.snowHi); K(c3, 14, 9, -44.2, 8, 1.4, L.snowHi);
    this.crack(c1, 0.66); this.crack(c2, 0.42); this.crack(c3, 0.2);
    for (let k = 0; k < 6; k++) this.mote(mote(), 30 + (k % 3) * 7, 40 + k * 21, (k % 2 ? -1 : 1) * (0.5 + k * 0.06), k * 1.05, 1, 0, 6, 3);
    this.cover = shutters().mesh(this.hullMat, 1); this.group.add(this.cover); this.coverDrop = 42;
    const st = stub();
    this.node('LEFT RESONATOR', resonator(), 48, 30, -18, 9, 100, 0, st); this.node('RIGHT RESONATOR', resonator(), -48, 30, -18, 9, 100, 0, st); this.node('FRONT RESONATOR', resonator(), 0, 28, -31, 9, 100, 0, st);
    this.node('LEFT EMITTER', emitter(), 34, 106, -6, 9, 110, 1, st); this.node('RIGHT EMITTER', emitter(), -34, 106, -6, 9, 110, 1, st); this.node('CROWN EMITTER', emitter(), 0, 134, -10, 9, 110, 1, st);
    this.lens = this.weapon('TIP LENS', lens(), 0, 163, 3, 8, 120, st, this.top);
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
    this.spin = 1; this.fall = 0; this.sigI = 0; this.lift = 0; this.drop = 0;
    if (this.ringA) this.ringA.visible = true;
    if (this.ringA) { this.ringA.position.set(0, 50, 0); this.ringB.position.set(0, 118, 0); this.ringA.rotation.set(0, 0, 0); this.ringB.rotation.set(0, 0, 0); }
    if (this.top) { this.top.visible = true; this.top.position.set(0, 0, 0); this.top.rotation.set(0, 0, 0); for (const q of this.crownBits) q.visible = true; this.pose(0); }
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

  // 0.21 (M1, M3, M6, M7): everything that moves besides the rings.
  private pose(dt: number): void {
    const t = this.time, g = this.gaze, dead = this.state === 'dead', dying = this.state === 'dying', live = this.lit && !dead && !dying;
    // the upper shaft lifts off and floats once the heart is open (what can be struck goes with it)
    this.lift = this.k2 * 9 + (this.k2 > 0.5 && !dead ? Math.sin(t * 1.1) * 1.4 : 0);
    if (!dying && !dead) this.top.position.y = this.lift;
    for (const q of this.up) { q.a.y0 = q.y0 + (dead ? 9999 : this.lift); q.a.y1 = q.y1 + (dead ? 9999 : this.lift); }
    this.nodes.forEach((n, i) => {
      if (n.stage === 0) { if (n.alive) n.mesh.rotation.y = t * 0.8 + i * 2; return; }
      if (n.alive) n.mesh.rotation.y += ((live ? clamp(g.yaw, -0.8, 0.8) : 0) - n.mesh.rotation.y) * (dt > 0 ? ease(dt, 0.3) : 1); else if (n.stub) n.stub.visible = this.k2 < 0.04;
    });
    if (this.lens.alive) this.lens.mesh.rotation.y += dt * (1.2 + this.k3 * 4);
    // the frost at its foot leans away when the resonators are gone
    this.slabs.forEach((q, i) => { q.rotation.x = -(this.k1 * (0.42 + (i % 2) * 0.1) + this.k3 * 0.2 + (this.kd > 0 ? this.kd * 0.5 : 0)) + (live ? Math.sin(t * 0.8 + i * 1.9) * 0.03 : 0); });
    // the crown: four shards that sit as one block until its rage, then circle the tip
    this.crownBits.forEach((q, i) => {
      if (this.drop > 0) return;
      const sx = i < 2 ? 1 : -1, sz = i % 2 ? -1 : 1, a = Math.atan2(sz, sx) + t * 1.7 * this.k3, r = 4.8 + this.k3 * 15;
      q.position.set(Math.cos(a) * r * (this.k3 > 0.02 ? 1 : 0.73), 146 + (live ? Math.sin(t * 1.4 + i * 1.6) * 0.3 : 0) + this.k3 * (4 + Math.sin(t * 2.3 + i * 1.6) * 3), 6 + Math.sin(a) * r * (this.k3 > 0.02 ? 1 : 0.69));
      q.rotation.y = -t * 1.7 * this.k3; q.rotation.z = this.k3 * 0.3 * sx;
    });
    // the eye: it follows the ship, narrows, blinks, and closes for good
    const open = this.lit && g.lid < 0.97;
    this.iris.visible = open; this.pupil.visible = open && g.lid < 0.75;
    this.iris.scale.y = Math.max(0.1, 1 - g.lid * 0.9);
    this.pupil.position.x = clamp(-g.yaw * 4.2, -3, 3); this.pupil.position.y = 113 + clamp(g.pitch * 3, -1.6, 1.6);
    this.lidA.position.y = 120.6 - g.lid * 5.2; this.lidB.position.y = 105.4 + g.lid * 5.2;
    // its veins flash a signal, the upper ones a beat behind the lower; the beam into the sky flickers with them
    const bit = (o: number) => SIGNAL[(Math.floor(t * (5 + this.k3 * 6)) + o) % SIGNAL.length] === '1';
    this.vLow.scale.x = bit(0) ? 1 : 0.7; this.vUp.scale.x = bit(3) ? 1 : 0.6;
    this.vLow.visible = this.lit && !(dying && this.kd * 5.6 > 2.2); this.vMid.visible = this.lit && !(dying && this.kd * 5.6 > 1.5); this.vUp.visible = this.lit && !(dying && this.kd * 5.6 > 0.8);
    this.sky.visible = this.lit && !(dying && this.kd * 5.6 > 0.3); const sw = (this.lens.alive ? 1 : 0.45) * (bit(1) ? 1 : 0.55) * (1 + this.beat * 0.5 + this.k3 * 0.6); this.sky.scale.set(sw, 1, sw);
  }

  // 0.21 (M10): it goes silent. The beam cuts out, the eye closes, the veins go dark from the tip down,
  // the rings stop, the crown drops shard by shard, the upper shaft slides off, and what light is left
  // folds in on the heart. No fire.
  protected boom(): void {
    const w = this.w, d = this.dims;
    this.wp(rand(-d.x, d.x) * 0.5, rand(20, 150), rand(-16, 6));
    w.particles.sparks(v1.x, v1.y, v1.z, L.snowHi, 6, 60);
    for (let k = 0; k < 7; k++) w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-50, 50), vy: rand(-10, 60), vz: rand(-70, 10), life: rand(0.9, 1.7), s0: rand(2, 5), s1: 1.4, c0: k % 2 ? L.ice3 : L.snowHi, grav: 110, drag: 0.4, spin: rand(-6, 6) });
    w.audio.hit(v1); w.shake(0.12);
  }
  protected dying(e: number, dt: number, at: (x: number) => boolean): void {
    const w = this.w;
    this.spin = Math.max(0, this.spin - dt * 0.9); this.ringB.rotation.z = Math.min(0.2, e * 0.05);
    this.coreMesh.scale.setScalar(Math.max(0.05, 1 - this.kd * 0.98));
    this.hullMat.uniforms.uFlash.value = this.kd * 0.3; (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(L.snowHi);
    // the crown comes down a shard at a time
    this.crownBits.forEach((q, i) => { if (at(3.2 + i * 0.35)) { this.drop = Math.max(this.drop, i + 1); q.userData.v = 0; } if (i < this.drop && q.visible) { q.userData.v += dt * 160; q.position.y -= q.userData.v * dt; q.rotation.x += dt * 3; if (q.position.y < 30) { q.visible = false; q.getWorldPosition(v1); w.particles.sparks(v1.x, v1.y, v1.z, L.snowHi, 8, 70); w.audio.hit(v1); } } });
    // and the upper shaft slides off its seat
    const k = clamp((e - 3.6) / 2, 0, 1), k2 = k * k;
    this.top.position.set(k2 * 15, this.lift - k2 * 8, k2 * -4); this.top.rotation.z = -k2 * 0.5;
    if (at(3.6)) { this.wp(0, 98, -6); w.audio.slam(v1); w.shake(0.6); }
  }
  protected finale(): void {
    const w = this.w, o = this.origin, c = this.core.pos;
    this.top.visible = false;
    for (let i = 0; i < 110; i++) { // light falling in on the heart
      const a = rand(0, 6.283), b = rand(-0.6, 1.2), r = rand(90, 190), x = Math.cos(a) * Math.cos(b) * r, y = Math.sin(b) * r, z = Math.sin(a) * Math.cos(b) * r, tm = rand(0.35, 0.7);
      w.particles.spawn({ x: c.x + x, y: c.y + y, z: c.z + z, vx: -x / tm, vy: -y / tm, vz: -z / tm, life: tm, s0: rand(2, 5), s1: 1, c0: i % 3 ? L.snowHi : L.aurora, c1: C.cyan, a0: 0.3, a1: 1 });
    }
    for (let i = 0; i < 46; i++) { this.wp(rand(-22, 30), rand(96, 150), rand(-12, 20)); w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-40, 120), vy: rand(-20, 90), vz: rand(-70, 50), life: rand(1.6, 2.8), s0: rand(3, 9), s1: 2, c0: i % 3 === 0 ? L.snow : i % 3 === 1 ? L.ice2 : L.ice3, grav: 130, drag: 0.2, spin: rand(-6, 6) }); }
    const gy = w.ground(o.x, o.z) + 3;
    for (let i = 0; i < 44; i++) { const an = (i / 44) * Math.PI * 2; w.particles.spawn({ x: o.x + Math.cos(an) * 60, y: gy, z: o.z + Math.sin(an) * 60, vx: Math.cos(an) * 210, vy: rand(4, 14), vz: Math.sin(an) * 210, life: 1.4, s0: 8, s1: 20, c0: L.snowHi, c1: L.ice2, a0: 0.9, a1: 0.03, drag: 1.1 }); }
  }
  protected onDead(): void { this.hullMat.uniforms.uFlash.value = 0.45; (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(L.deep); }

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
    this.pose(dt);
    if (this.state === 'dead' && Math.random() < dt * 4) { this.wp(rand(-30, 30), rand(20, 100), rand(-30, 10)); this.w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-3, 3), vy: rand(-8, -2), vz: rand(-3, 3), life: rand(1.6, 2.6), s0: 1.6, s1: 0.8, c0: L.snowHi, a0: 0.9, a1: 0 }); }
  }
}
