import * as THREE from 'three';
import { ARENA, TUNE } from '../config';
import { C, D, L, N, V } from '../palette';
import { ARENAS, ArenaDef } from '../level/arenas';
import { ROOM } from '../level/far';
import type { AABB, LevelId } from '../level/level';
import { routeAt } from '../level/terrain';
import { liquidMaterial, voxMaterial } from '../render/materials';
import type { BoltRenderer } from '../render/effects';
import { VoxModel } from '../render/voxel';
import { Patterns } from './patterns';
import { Target, clamp, rand } from './types';
import type { World } from './world';

// What stands in a boss arena and what happens to it (0.19): cover that can be shot away, three
// things by the boss that can be turned on it, the ground changing as the fight moves on, and
// the lava or water that shows where the ground has gone. Where everything stands is laid out
// in src/level/arenas.ts. All of it is a suggestion.

// A piece of cover: whole, then cracked, then a heap of rubble.
export interface Cover { x: number; z: number; y: number; y0: number; r: number; h: number; hp: number; maxHp: number; state: number; meshes: THREE.Mesh[]; cols: number[] }
export interface Device extends Target { x: number; z: number; mesh: THREE.Mesh; stub: THREE.Mesh; mat: THREE.ShaderMaterial; flash: number; lift: number }

const COVER_HP = 240, DEVICE_HP = 55, DEVICE_DMG = 90, EDIT_T = 1.5, EDIT_STEPS = 6;
// 0.20: the rest of the arena. A span is a slab on two legs: fly under it or over it.
export interface Span { x: number; z: number; half: number; depth: number; legW: number; y0: number; y1: number; gl: number; gr: number }
export interface Gate { x: number; y: number; z: number; r: number; cd: number }
interface Fence { on: number; t: number; x0: number; z0: number; x1: number; z1: number; y: number; hit: boolean }
const HAZ_EVERY = 11, SMASH_EVERY = 17, SMASH_WARN = 1.5, SMASH_DMG = 130, GATE_REST = 15, EDGE_SEEN = 260;
// What each world's hazard is made of: how wide and high, what it does, how long the warning and the thing itself last, how it looks.
const HAZ: Record<LevelId, { r: number; h: number; dmg: number; warn: number; dur: number; style: number; cA: number; cB: number }> = {
  koran: { r: 26, h: 150, dmg: 8, warn: 1.7, dur: 2.6, style: 3, cA: C.rustDeep, cB: C.sandHi },
  velta: { r: 34, h: 90, dmg: 7, warn: 1.7, dur: 3.2, style: 2, cA: V.violetHi, cB: V.violet },
  draxis: { r: 22, h: 200, dmg: 12, warn: 1.6, dur: 1.5, style: 0, cA: C.magma, cB: C.amber },
  nexus: { r: 6, h: 58, dmg: 10, warn: 1.7, dur: 2.8, style: 0, cA: C.red, cB: C.cyan },
  lyria: { r: 24, h: 170, dmg: 10, warn: 1.7, dur: 1.6, style: 1, cA: L.deep, cB: L.snowHi },
};
const rnd = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const box: AABB = { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };

// ---- models: one kind of cover and one device for each world -------------------------------------
type Look = { cols: number[]; cap: number; glow: number; dark: number; build: (m: VoxModel, r: number, h: number, s: number, cracked: boolean) => void };
// A column of stacked blocks, each a little off the last. `taper` narrows it toward the top.
function column(m: VoxModel, r: number, h: number, s: number, cols: number[], taper: number, cracked: boolean, dark: number, square = false): void {
  const n = Math.max(4, Math.round(h / 17)), sh = h / n;
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1), k = 1 - taper * q, j = cracked ? 0.2 : 0.08;
    let w = r * 2 * k * (square ? 1 : 0.86 + rnd(s + i * 3.1) * 0.22);
    if (cracked && i % 3 === 1) w *= 0.74; // bites out of it
    const ox = (rnd(s + i * 1.7) - 0.5) * r * j * 2, oz = (rnd(s + i * 2.3) - 0.5) * r * j * 2;
    m.box(ox, sh * (i + 0.5), oz, w, sh + 0.6, w * (square ? 1 : 0.9 + rnd(s + i) * 0.16), cols[(i + Math.floor(s)) % cols.length], false, false);
    if (cracked && i % 2 === 0) m.box(ox + w * 0.2, sh * (i + 0.5), oz - w * 0.46, w * 0.16, sh * 1.2, 1.6, dark, false, false);
  }
}
const LOOKS: Record<LevelId, Look> = {
  koran: { cols: [C.rust, C.rust2, C.desert, C.rust2, C.desert2], cap: C.sandHi, glow: C.amber, dark: C.rustDeep,
    build(m, r, h, s, cr) {
      column(m, r * 0.82, h * 0.78, s, this.cols, 0.12, cr, this.dark);
      // a hoodoo: the hard cap overhangs the soft stone under it
      m.box(0, h * 0.84, 0, r * 2.1, h * 0.13, r * 1.9, C.desert, false, false); m.box(r * 0.1, h * 0.95, 0, r * 1.6, h * 0.1, r * 1.5, this.cap, false, false);
      m.box(0, 3, 0, r * 2.4, 6, r * 2.3, C.rust, false, false);
    } },
  velta: { cols: [V.earth1, V.root, V.emerald, V.root, V.moss], cap: V.leafHi, glow: V.violetHi, dark: V.earth0,
    build(m, r, h, s, cr) {
      column(m, r * 0.7, h * 0.82, s, this.cols, 0.3, cr, this.dark);
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + s, y = h * (0.16 + i * 0.09); m.box(Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 0.8, 3, 3, 3, C.pale, false, false); m.box(Math.cos(a) * r * 1.05, y + 2, Math.sin(a) * r * 1.05, 2, 2, 2, C.pale, false, false); } // thorns
      // a crown of leaves, thinner when it has been shot up
      for (let i = 0; i < (cr ? 3 : 6); i++) { const a = i * 1.05 + s; m.box(Math.cos(a) * r * 0.7, h * 0.86 + (i % 2) * 5, Math.sin(a) * r * 0.7, r * 1.3, 6, r * 1.1, i % 2 ? V.leaf : this.cap, false, false); }
      m.box(0, h * 0.95, 0, r * 0.9, h * 0.1, r * 0.9, V.leaf, false, false); m.box(0, h * 0.72, -r * 0.72, 5, 5, 3, this.glow, true, false);
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + s; m.box(Math.cos(a) * r, 4, Math.sin(a) * r, r * 0.9, 8, r * 0.9, V.earth1, false, false); } // roots
    } },
  draxis: { cols: [D.bas1, D.bas2, C.graphite, D.bas2, D.ash], cap: D.iron, glow: C.magma, dark: D.obsidian,
    build(m, r, h, s, cr) {
      column(m, r * 0.8, h * 0.9, s, this.cols, 0.22, cr, this.dark);
      for (let i = 1; i < 4; i++) { m.box(0, h * i * 0.23, 0, r * 1.7, 3, r * 1.7, this.cap, false, false); m.box(0, h * i * 0.23 - 5, -r * 0.72, r * 0.5, 2.4, 1.6, this.glow, true, false); }
      m.box(0, h * 0.94, 0, r * 1.5, h * 0.08, r * 1.5, C.graphite, false, false); m.box(0, h * 0.99, 0, r * 0.9, 2, r * 0.9, cr ? D.ember : this.glow, true, false);
      m.box(0, 4, 0, r * 2.3, 8, r * 2.3, D.bas1, false, false);
    } },
  nexus: { cols: [N.hull1, N.hull2, N.hull1, N.hull3], cap: N.hullHi, glow: C.cyan, dark: N.hull0,
    build(m, r, h, s, cr) {
      column(m, r * 0.82, h * 0.92, s, this.cols, 0.1, cr, this.dark, true);
      const n = Math.round(h / 22);
      for (let i = 1; i < n; i++) for (const f of [-1, 1]) { if (cr && (i + (f > 0 ? 1 : 0)) % 3 === 0) continue; m.box(0, h * 0.92 * (i / n), f * r * 0.83, r * 1.2, 2.2, 1.4, i % 2 ? this.glow : N.violetHi, true, false); m.box(f * r * 0.83, h * 0.92 * (i / n) + 5, 0, 1.4, 2.2, r * 1.2, this.glow, true, false); }
      m.box(0, h * 0.95, 0, r * 1.9, h * 0.06, r * 1.9, this.cap, false, false); m.box(r * 0.3, h * 1.04, 0, 2, h * 0.14, 2, C.steel, false, false); m.box(r * 0.3, h * 1.12, 0, 3, 3, 3, C.red, true, false);
      m.box(0, 3, 0, r * 2.2, 6, r * 2.2, N.hull0, false, false);
    } },
  lyria: { cols: [L.ice1, L.ice2, L.ice3, L.ice2], cap: L.snowHi, glow: L.aurora, dark: L.deep,
    build(m, r, h, s, cr) {
      column(m, r * 0.9, h * 0.94, s, this.cols, 0.74, cr, this.dark);
      m.box(0, h * 0.97, 0, r * 0.4, h * 0.1, r * 0.4, this.cap, false, false);
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + s, q = 0.5 + i * 0.12; m.box(Math.cos(a) * r * 0.9, h * 0.16 * q, Math.sin(a) * r * 0.9, r * 0.6, h * 0.32 * q, r * 0.6, i % 2 ? L.ice3 : L.ice2, false, false); } // lesser spires at its foot
      m.box(0, h * 0.4, -r * 0.62, 3, h * 0.3, 1.6, this.glow, true, false);
      m.box(0, 2.5, 0, r * 2.4, 5, r * 2.2, L.snow, false, false);
    } },
};
function coverModel(id: LevelId, r: number, h: number, s: number, state: number): VoxModel {
  const m = new VoxModel(), look = LOOKS[id];
  if (state < 2) { look.build(m, r, h, s, state === 1); return m; }
  // rubble: a heap of its own blocks
  for (let i = 0; i < 9; i++) { const a = rnd(s + i) * 6.283, d = rnd(s + i * 5) * r * 1.1, w = r * (0.5 + rnd(s + i * 7) * 0.6); m.box(Math.cos(a) * d, w * 0.3, Math.sin(a) * d, w, w * 0.6, w * 0.9, look.cols[i % look.cols.length], false, false); }
  m.box(0, h * 0.07, 0, r * 0.9, h * 0.14, r * 0.8, look.cols[0], false, false); m.box(r * 0.2, h * 0.14, 0, r * 0.4, 3, r * 0.4, look.cap, false, false);
  return m;
}
// What stands by the boss to be used against it. Built round the point the guns aim at.
function deviceModel(id: LevelId, wreck: boolean): VoxModel {
  const m = new VoxModel();
  if (id === 'koran') { // a fuel tank on a cradle
    if (wreck) { m.box(0, -8, 0, 22, 4, 12, C.graphite); m.box(-6, -5, 0, 6, 5, 8, C.rustDeep); return m; }
    m.box(0, 0, 0, 24, 12, 12, C.rust2); m.box(0, 0, 0, 20, 14, 9, C.desert); m.sym(13, 0, 0, 2, 10, 10, C.gunmetal); m.box(0, 0, -6.4, 6, 12.4, 1, C.red); m.box(0, 3, -6.9, 4, 3, 0.8, C.amber, true);
    m.sym(8, -9, 0, 3, 6, 10, C.graphite); m.box(0, 8, 0, 4, 3, 4, C.steel);
  } else if (id === 'velta') { // a seed pod on a stalk
    if (wreck) { m.box(0, -12, 0, 4, 12, 4, V.earth1); m.box(0, -5, 0, 9, 3, 9, V.emerald); return m; }
    m.box(0, -13, 0, 4, 14, 4, V.emerald); m.box(0, 0, 0, 15, 15, 15, V.violet); m.box(0, 0, 0, 11, 18, 11, V.violetHi, true); m.box(0, 0, 0, 18, 9, 9, V.violetHi, true); m.box(0, 0, 0, 9, 9, 18, V.violetHi, true);
    for (const [x, z] of [[7, 7], [-7, 7], [7, -7], [-7, -7]]) m.box(x, -7, z, 5, 5, 5, V.leaf); m.box(0, 10, 0, 4, 4, 4, C.pale, true);
  } else if (id === 'draxis') { // a coolant tank
    if (wreck) { m.box(0, -10, 0, 16, 6, 16, C.graphite); m.box(3, -5, -2, 6, 6, 6, D.bas2); return m; }
    m.box(0, 0, 0, 15, 24, 15, C.steel); m.box(0, 0, 0, 17, 5, 17, C.gunmetal); m.box(0, 8, 0, 17, 2, 17, C.gunmetal); m.box(0, -8, 0, 17, 2, 17, C.gunmetal);
    m.box(0, 3, -7.9, 6, 10, 1, C.cyan, true); m.box(0, 13, 0, 8, 3, 8, C.gunmetal); m.sym(10, -6, 0, 4, 4, 4, D.iron); m.box(0, -13, 0, 19, 3, 19, D.bas2);
  } else if (id === 'nexus') { // a power pylon
    if (wreck) { m.box(0, -14, 0, 12, 6, 12, N.hull1); m.box(0, -8, 0, 4, 8, 4, N.hull2); return m; }
    m.box(0, -14, 0, 14, 6, 14, N.hull1); m.box(0, -2, 0, 5, 22, 5, N.hull2);
    for (let i = 0; i < 3; i++) m.box(0, -8 + i * 7, 0, 11, 2.4, 11, i % 2 ? N.violetHi : C.cyan, true);
    m.box(0, 12, 0, 8, 6, 8, C.pale, true); m.box(0, 17, 0, 2, 5, 2, C.steel);
  } else { // a resonance crystal on a foot of rock
    if (wreck) { m.box(0, -11, 0, 16, 6, 14, L.rock); m.box(3, -7, 0, 4, 4, 4, L.ice1); return m; }
    m.box(0, -11, 0, 18, 6, 16, L.rock); m.box(0, 1, 0, 8, 22, 8, L.aurora, true); m.box(0, 3, 0, 5, 30, 5, L.snowHi, true);
    m.box(6, -3, 2, 5, 12, 5, L.ice3); m.box(-6, -4, -1, 5, 10, 5, L.violetHi, true); m.box(1, -5, -6, 4, 9, 4, L.ice2);
  }
  return m;
}

// A slab on two legs, in the stuff the arena's cover is made of. Built round the middle of the slab's underside.
function spanModel(id: LevelId, s: Span): VoxModel {
  const m = new VoxModel(), look = LOOKS[id], out = s.half + s.legW, th = s.y1 - s.y0;
  m.box(0, th / 2, 0, out * 2, th, s.depth, look.cols[1], false, false);
  m.box(0, th + 0.9, 0, out * 2 - 8, 1.8, s.depth - 6, look.cap, false, false);
  for (const f of [-1, 1]) {
    m.box(0, th * 0.3, f * (s.depth / 2 + 0.5), s.half * 1.5, 2.2, 1, look.glow, true, false); // a lit strip over the way through
    const g = f < 0 ? s.gl : s.gr, h = s.y0 - g + 8;
    m.box(f * (s.half + s.legW / 2), -h / 2, 0, s.legW, h, s.depth, look.cols[0], false, false);
    m.box(f * (s.half + s.legW / 2), -h + 5, 0, s.legW + 6, 8, s.depth + 4, look.cols[2], false, false);
    for (let i = 1; i * 26 < h; i++) m.box(f * (s.half + s.legW / 2), -i * 26, 0, s.legW + 1.5, 2, s.depth + 1.5, look.dark, false, false);
  }
  return m;
}
// What is left of a ship of the lost squadron (a suggestion: the brief says nothing of what became of it).
function wreckModel(): VoxModel {
  const m = new VoxModel();
  m.box(0, 3, 0, 7, 5, 22, C.white, false, false); m.box(0, 5.5, -4, 5, 3, 8, C.graphite, false, false);
  m.box(-9, 2.5, 2, 13, 1.6, 9, C.steel, false, false); m.box(-14, 2.5, 4, 4, 1.8, 5, C.orange, false, false);
  m.box(8, 1, 7, 9, 1.6, 7, C.gunmetal, false, false); m.box(15, 0.8, -7, 8, 1.4, 5, C.steel, false, false);
  m.box(0, 3, 10, 6, 4, 5, C.graphite, false, false); m.box(0, 7, 10, 1.6, 6, 5, C.orange, false, false);
  m.box(-2, 1, -13, 5, 2.4, 6, C.gunmetal, false, false);
  return m;
}

export class Arena {
  group = new THREE.Group();
  def: ArenaDef;
  cover: Cover[] = []; devices: Device[] = [];
  done = 0;                       // changes to the ground carried out
  private queue: number[] = [];   // changes waiting their turn
  private cur = -1; private k = 0; private step = 0; private wait = 0; private told = false;
  seaY = -999; private sea0 = -999; private seaMesh: THREE.Mesh | null = null; private seaHit = 0;
  private mat = voxMaterial({ ink: true });
  private cz = ARENA.cz;
  used = 0;                       // devices set off (tests, and the score)
  // ---- 0.20 ----
  spans: Span[] = []; gates: Gate[] = []; wrecks: THREE.Mesh[] = [];
  haz: Patterns;                  // the arena's own hazard
  private fences: Fence[] = [];
  hzT = 8; private hzI = 0; beats = 0; private named = false;            // the hazard's rhythm (tests set hzT)
  smT = 12; sm: { c: Cover; t: number } | null = null; smashed = 0; // the boss breaking cover (tests set smT)
  flown = 0;                      // gates flown through
  edge = 1e9;                     // how far the ship is from the nearest edge it is flying toward
  private lastZ = 0; private smokeT = 0;

  constructor(private w: World, private id: LevelId) {
    const def = this.def = ARENAS[id];
    def.cover.forEach(([dx, dz, r, h], i) => {
      const z = this.cz + dz, y = w.ground(dx, z);
      const meshes = [0, 1, 2].map((s) => { const mesh = coverModel(id, r, h, i * 7.3 + 1, s).mesh(this.mat, 1); mesh.position.set(dx, y - 2, z); mesh.rotation.y = Math.floor(rnd(i * 3.3) * 4) * 1.5708; mesh.matrixAutoUpdate = true; this.group.add(mesh); return mesh; });
      this.cover.push({ x: dx, z, y, y0: y, r, h, hp: COVER_HP, maxHp: COVER_HP, state: 0, meshes, cols: LOOKS[id].cols });
    });
    const lift = id === 'nexus' ? 22 : id === 'koran' ? 15 : 20;
    def.devices.forEach(([dx, dz]) => {
      const z = this.cz + dz, mat = voxMaterial({ ink: true });
      const mesh = deviceModel(id, false).mesh(mat, 1.25), stub = deviceModel(id, true).mesh(this.mat, 1.25);
      this.group.add(mesh, stub);
      const self = this;
      const d: Device = {
        pos: new THREE.Vector3(dx, 0, z), vel: new THREE.Vector3(), radius: 13, hp: DEVICE_HP, maxHp: DEVICE_HP, alive: true, targetable: false, name: def.deviceName, role: 'device',
        x: dx, z, mesh, stub, mat, flash: 0, lift,
        hit(dmg: number, at: THREE.Vector3) { self.hitDevice(d, dmg, at); },
      };
      this.devices.push(d);
    });
    if (def.sea !== undefined && w.def.theme.liquid) {
      const lq = w.def.theme.liquid, g = new THREE.PlaneGeometry(1240 * ROOM, 1360 * ROOM);
      g.rotateX(-Math.PI / 2);
      this.seaMesh = new THREE.Mesh(g, liquidMaterial(lq.a, lq.b, lq.glow));
      this.seaMesh.frustumCulled = false;
      this.sea0 = routeAt(this.cz).floor + def.sea;
      this.group.add(this.seaMesh);
    }
    // ---- 0.20: spans to fly under or over, rings to fly through, wrecks ----
    this.haz = new Patterns(w);
    for (const [dx, dz, half, depth, room] of def.spans) {
      const z = this.cz + dz, legW = 14, out = half + legW;
      let top = -1e9;
      for (let ix = -out; ix <= out; ix += 7) for (let iz = -depth / 2; iz <= depth / 2; iz += 11) top = Math.max(top, w.ground(dx + ix, z + iz));
      const sp: Span = { x: dx, z, half, depth, legW, y0: top + room, y1: top + room + 12, gl: w.ground(dx - half - legW / 2, z), gr: w.ground(dx + half + legW / 2, z) };
      const mesh = spanModel(id, sp).mesh(this.mat, 1); mesh.position.set(dx, sp.y0, z); mesh.matrixAutoUpdate = true; this.group.add(mesh);
      this.spans.push(sp);
      // a ring in the way through
      let lo = 1e9; for (let iz = -depth / 2; iz <= depth / 2; iz += 11) lo = Math.min(lo, w.ground(dx, z + iz));
      const fl = w.ground(dx, z);
      this.gates.push({ x: dx, y: (Math.max(fl, lo) + sp.y0) / 2, z, r: clamp((sp.y0 - fl) / 2 - 5, 13, 21), cd: 0 });
    }
    for (const [dx, h, dz] of def.gates) this.gates.push({ x: dx, y: w.ground(dx, this.cz + dz) + h, z: this.cz + dz, r: 22, cd: 0 });
    for (const [dx, dz, turn] of def.wrecks) {
      const mesh = wreckModel().mesh(this.mat, 1.7), z = this.cz + dz;
      mesh.position.set(dx, w.ground(dx, z) + 0.5, z); mesh.rotation.set(0.1, turn, 0.2); mesh.matrixAutoUpdate = true; this.group.add(mesh); this.wrecks.push(mesh);
    }
    this.reset();
  }

  dispose(): void {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.mat.dispose(); for (const d of this.devices) d.mat.dispose();
    if (this.seaMesh) (this.seaMesh.material as THREE.Material).dispose();
  }

  // Everything back as it was built (a new attempt at the mission).
  reset(): void {
    const w = this.w;
    if (this.done > 0 || this.cur >= 0) w.level.terrain.reshape(null);
    this.done = 0; this.queue.length = 0; this.cur = -1; this.k = 0; this.used = 0; this.seaHit = 0;
    for (const c of this.cover) { c.hp = c.maxHp; c.state = 0; c.y = c.y0; this.show(c); }
    for (const d of this.devices) { d.hp = d.maxHp; d.alive = true; d.targetable = false; d.flash = 0; d.mat.uniforms.uFlash.value = 0; d.mesh.visible = true; d.stub.visible = false; this.seat(d); }
    this.setSea(this.sea0);
    this.haz.clear(); for (const h of this.haz.hazards) h.on = false; for (const f of this.fences) f.on = 0;
    this.hzT = 8; this.hzI = 0; this.beats = 0; this.named = false; this.smT = 12; this.sm = null; this.smashed = 0; this.flown = 0; this.edge = 1e9;
    for (const g of this.gates) g.cd = 0;
    this.lastZ = this.w.flight ? this.w.flight.pos.z : 0;
  }
  private setSea(y: number): void { this.seaY = y; if (this.seaMesh) this.seaMesh.position.set(0, y, this.cz + 20); }
  private show(c: Cover): void { c.meshes.forEach((m, i) => { m.visible = i === c.state; m.position.y = c.y - 2; }); }
  private seat(d: Device): void { const y = this.w.ground(d.x, d.z) + d.lift; d.pos.set(d.x, y, d.z); d.mesh.position.copy(d.pos); d.stub.position.copy(d.pos); }

  // ---- cover ----------------------------------------------------------------------------------------
  // The piece of cover a ball at (x, y, z) touches, if any.
  private at(x: number, y: number, z: number, r: number): Cover | null {
    for (const c of this.cover) {
      const s = c.r * 0.8 + r, top = c.y + (c.state < 2 ? c.h : c.h * 0.14) + r;
      if (y < top && x > c.x - s && x < c.x + s && z > c.z - s && z < c.z + s && y > c.y - 8) return c;
    }
    return null;
  }
  // The part of a span a ball at (x, y, z) touches: the slab, or one of the legs.
  private spanAt(x: number, y: number, z: number, r: number): AABB | null {
    for (const s of this.spans) {
      const hd = s.depth / 2, ax = Math.abs(x - s.x), out = s.half + s.legW;
      if (z < s.z - hd - r || z > s.z + hd + r || ax > out + r || y > s.y1 + r) continue;
      box.z0 = s.z - hd; box.z1 = s.z + hd;
      if (y > s.y0 - r) { box.x0 = s.x - out; box.x1 = s.x + out; box.y0 = s.y0; box.y1 = s.y1; return box; }
      if (ax > s.half - r) { const f = x > s.x ? 1 : -1; box.x0 = s.x + (f > 0 ? s.half : -out); box.x1 = s.x + (f > 0 ? out : -s.half); box.y0 = (f > 0 ? s.gr : s.gl) - 30; box.y1 = s.y1; return box; }
    }
    return null;
  }
  solidAt(x: number, y: number, z: number, r: number): AABB | null {
    const c = this.at(x, y, z, r);
    if (!c) return this.spanAt(x, y, z, r);
    const s = c.r * 0.8;
    box.x0 = c.x - s; box.x1 = c.x + s; box.z0 = c.z - s; box.z1 = c.z + s; box.y0 = c.y - 8; box.y1 = c.y + (c.state < 2 ? c.h : c.h * 0.14);
    return box;
  }
  // A shot arriving at (x, y, z): true if cover stopped it. Whoever fired it, the cover takes the damage.
  stop(x: number, y: number, z: number, dmg: number): boolean {
    const c = this.at(x, y, z, 0.5);
    if (!c) return !!this.spanAt(x, y, z, 0.5); // a span stops shots too, and is not worn away
    this.hurt(c, dmg, x, y, z);
    return true;
  }
  // A blast: every piece of cover inside it is damaged.
  blast(p: THREE.Vector3, R: number, dmg: number): void {
    for (const c of this.cover) if (c.state < 2 && Math.hypot(c.x - p.x, c.z - p.z) < R + c.r && p.y < c.y + c.h + R) this.hurt(c, dmg, c.x, Math.min(p.y, c.y + c.h * 0.6), c.z);
  }
  // How far a beam from `from` along `dir` gets before cover stops it (len if nothing does). The cover is damaged.
  ray(from: THREE.Vector3, dir: THREE.Vector3, len: number, dmg: number): number {
    for (let d = 20; d < len; d += 10) {
      const c = this.at(from.x + dir.x * d, from.y + dir.y * d, from.z + dir.z * d, 0);
      if (c && c.state < 2) { this.hurt(c, dmg, from.x + dir.x * d, from.y + dir.y * d, from.z + dir.z * d); return d; }
    }
    return len;
  }
  private hurt(c: Cover, dmg: number, x: number, y: number, z: number): void {
    const w = this.w;
    if (c.state >= 2) return;
    c.hp -= dmg;
    w.particles.spawn({ x, y, z, vx: rand(-20, 20), vy: rand(10, 40), vz: rand(-20, 20), life: rand(0.5, 0.9), s0: rand(2, 4), s1: 1, c0: c.cols[1], grav: 110, drag: 0.4 });
    if (c.hp <= 0) this.fell(c);
    else if (c.state === 0 && c.hp < c.maxHp * 0.5) {
      c.state = 1; this.show(c);
      for (let i = 0; i < 10; i++) w.particles.spawn({ x: c.x + rand(-c.r, c.r), y: c.y + rand(c.h * 0.2, c.h), z: c.z + rand(-c.r, c.r), vx: rand(-30, 30), vy: rand(0, 40), vz: rand(-30, 30), life: rand(0.8, 1.4), s0: rand(3, 6), s1: 1.5, c0: c.cols[i % c.cols.length], grav: 130, drag: 0.3 });
      v.set(c.x, c.y + c.h * 0.5, c.z); w.audio.crush(v);
    }
  }
  // It comes down.
  private fell(c: Cover): void {
    const w = this.w;
    if (c.state >= 2) return;
    c.state = 2; c.hp = 0; this.show(c);
    for (let i = 0; i < 26; i++) w.particles.spawn({ x: c.x + rand(-c.r, c.r), y: c.y + rand(0, c.h), z: c.z + rand(-c.r, c.r), vx: rand(-50, 50), vy: rand(-10, 60), vz: rand(-50, 50), life: rand(1, 1.9), s0: rand(4, 9), s1: 2, c0: c.cols[i % c.cols.length], grav: 150, drag: 0.25, spin: rand(-6, 6) });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; w.particles.spawn({ x: c.x, y: c.y + 3, z: c.z, vx: Math.cos(a) * 55, vy: rand(4, 14), vz: Math.sin(a) * 55, life: 1.3, s0: 7, s1: 18, c0: w.def.theme.dust[0], c1: w.def.theme.dust[1], a0: 0.8, a1: 0.04, drag: 1.4 }); }
    v.set(c.x, c.y + c.h * 0.3, c.z); w.audio.crush(v); w.audio.slam(v);
    if (w.flight.pos.distanceTo(v) < 700) w.shake(0.6);
    if (w.playerAlive && w.noticeT < 0.4) w.say(this.def.coverName + ' DOWN', C.amber, 1.6);
  }

  // ---- devices ----------------------------------------------------------------------------------------
  private hitDevice(d: Device, dmg: number, at: THREE.Vector3): void {
    const w = this.w;
    if (!d.alive || !d.targetable) return;
    d.hp -= dmg; d.flash = 1;
    w.particles.sparks(at.x, at.y, at.z, C.cyan, 4, 40); w.audio.hit(at);
    if (d.hp > 0) return;
    d.hp = 0; d.alive = false; d.targetable = false; d.mesh.visible = false; d.stub.visible = true; this.used++;
    if (w.lockTarget === d) { w.lockTarget = null; w.locked = false; w.lockProgress = 0; }
    // it goes up, and what it held goes at the boss
    const glow = LOOKS[this.id].glow, to = w.boss.core.pos;
    w.particles.explosion(d.pos.x, d.pos.y, d.pos.z, 20, [glow, C.pale, C.graphite]);
    for (let i = 0; i < 24; i++) { const q = i / 23; w.particles.spawn({ x: d.pos.x + (to.x - d.pos.x) * q + rand(-5, 5), y: d.pos.y + (to.y - d.pos.y) * q + Math.sin(q * 3.14) * 30 + rand(-5, 5), z: d.pos.z + (to.z - d.pos.z) * q + rand(-5, 5), vy: rand(4, 20), life: 0.5 + q * 0.5, s0: 5, s1: 1, c0: C.pale, c1: glow, a0: 1, a1: 0.2 }); }
    w.fx.light(d.pos.x, d.pos.y, d.pos.z, glow, 260, 0.5, 1.4);
    w.audio.explosion(true, d.pos); w.audio.shield(); w.shake(0.9);
    w.stats.score += 300;
    w.say(this.def.deviceNote, C.cyan, 2.2);
    this.blast(d.pos, 60, 80);
    w.boss.struck(DEVICE_DMG, d.pos);
  }

  // ---- the ground changing ----------------------------------------------------------------------------
  // Part `part` of the fight has begun (1 a guard stage has fallen, 2 the core is open, 3 the boss rages).
  phase(part: number): void {
    for (let i = this.done + this.queue.length + (this.cur >= 0 ? 1 : 0); i < Math.min(part, this.def.edits.length); i++) this.queue.push(i);
  }
  private applyGround(): void {
    const E = this.def.edits, done = this.done, cur = this.cur, k = this.k;
    this.w.level.terrain.reshape((dx, dz, h) => {
      for (let i = 0; i < done; i++) h = E[i].fn(dx, dz, h, 1);
      return cur >= 0 ? E[cur].fn(dx, dz, h, k) : h;
    });
    let sea = this.sea0;
    for (let i = 0; i < done; i++) sea += E[i].sea ?? 0;
    if (cur >= 0) sea += (E[cur].sea ?? 0) * k;
    this.setSea(sea);
    // whatever stood on ground that moved goes with it; cover that has lost its footing comes down
    for (const c of this.cover) { const y = this.w.ground(c.x, c.z); if (y !== c.y) { c.y = y; if (c.y < c.y0 - 14) this.fell(c); this.show(c); } }
    for (const d of this.devices) this.seat(d);
  }

  update(dt: number): void {
    const w = this.w, bs = w.boss, P = w.flight.pos;
    const fighting = bs.state === 'turrets' || bs.state === 'systems' || bs.state === 'core' || bs.state === 'opening';
    for (const d of this.devices) {
      d.targetable = d.alive && fighting && !w.rails && !w.cine;
      d.flash = Math.max(0, d.flash - dt * 7); d.mat.uniforms.uFlash.value = d.alive && d.flash > 0.25 ? 1 : 0;
      if (d.alive) d.mesh.rotation.y += dt * 0.5;
    }
    // changes to the ground, one at a time
    if (this.cur < 0 && this.queue.length) { this.cur = this.queue.shift()!; this.k = 0; this.step = 0; this.wait = 1.3; this.told = false; }
    if (this.cur >= 0) {
      const e = this.def.edits[this.cur];
      if (this.wait > 0) {
        this.wait -= dt;
        if (!this.told && this.wait < 0.6) { this.told = true; if (w.playerAlive) w.say(e.title, C.amber, 3); w.audio.slam(); w.shake(0.8); }
      } else {
        this.k = Math.min(1, this.k + dt / EDIT_T);
        for (const [dx, dz, r] of e.dust) for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) { const x = dx + rand(-r, r), z = this.cz + dz + rand(-r, r); w.particles.spawn({ x, y: w.ground(x, z) + 3, z, vx: rand(-14, 14), vy: rand(10, 34), vz: rand(-14, 14), life: rand(1, 1.8), s0: 6, s1: 17, c0: w.def.theme.dust[0], c1: w.def.theme.dust[1], a0: 0.8, a1: 0.04, drag: 1 }); }
        const st = Math.ceil(this.k * EDIT_STEPS);
        if (st > this.step) {
          this.step = st;
          if (st === 2) for (const i of e.fell ?? []) this.fell(this.cover[i]);
          const kk = this.k; this.k = st / EDIT_STEPS; this.applyGround(); this.k = kk;
          if (st % 2 === 1) { v.set(e.dust[0][0], w.ground(e.dust[0][0], this.cz + e.dust[0][1]), this.cz + e.dust[0][1]); w.audio.crush(v); if (P.distanceTo(v) < 900) w.shake(0.45); }
        }
        if (this.k >= 1) { this.done = this.cur + 1; this.cur = -1; this.k = 0; if (w.playerAlive && w.noticeT < 0.5) w.say(e.line, C.amber, 2.6); }
      }
    }
    this.extras(dt, fighting);
    // lava and water: not to be flown in
    this.seaHit = Math.max(0, this.seaHit - dt);
    if (this.seaMesh && !w.rails && w.playerAlive && !w.cine && P.y < this.seaY + 3 && w.ground(P.x, P.z) < this.seaY && Math.abs(P.z - this.cz - 20 * ROOM) < 680 * ROOM) {
      P.y = this.seaY + 3;
      if (this.seaHit <= 0) { this.seaHit = 0.6; w.damagePlayer(9); w.particles.sparks(P.x, P.y - 2, P.z, LOOKS[this.id].glow, 10, 60); w.audio.clank(); }
    }
  }
  // ---- 0.20 -------------------------------------------------------------------------------------------
  // Where the i-th supply drop of a fight lands: the first in the way under the first span, the second on top of the second.
  supplySpot(i: number): [number, number, number] | null {
    const s = this.spans[i], g = this.gates[i];
    if (!s || !g) return null;
    return i === 0 ? [g.x, g.y, g.z] : [s.x, s.y1 + 16, s.z];
  }
  // The arena's hazard is marked or going off just now. The boss holds its set piece until it is over, as the hazard
  // waits for the boss: the way out of one is never the middle of the other.
  get live(): boolean { return this.haz.hazards.some((h) => h.on) || this.fences.some((f) => f.on > 0); }
  // The hazard goes off: the next two of its places, in the order they always come in. A place the ship is on is passed over.
  private beat(): void {
    const w = this.w, H = this.def.hazard, k = HAZ[this.id], P = w.flight.pos;
    let put = 0;
    for (let n = 0; n < H.sites.length && put < 2; n++) {
      const s = H.sites[this.hzI++ % H.sites.length];
      if (H.fence) {
        const x0 = s[0], z0 = this.cz + s[1], x1 = s[2], z1 = this.cz + s[3], y = Math.max(w.ground(x0, z0), w.ground(x1, z1));
        if (segDist(P.x, P.z, x0, z0, x1, z1) < 45 && P.y < y + k.h + 25) continue;
        let f = this.fences.find((q) => !q.on); if (!f) { f = { on: 0, t: 0, x0, z0, x1, z1, y, hit: false }; this.fences.push(f); }
        Object.assign(f, { on: 1, t: 0, x0, z0, x1, z1, y, hit: false }); put++;
      } else {
        const x = s[0], z = this.cz + s[1];
        if (Math.hypot(P.x - x, P.z - z) < k.r + 45) continue;
        this.haz.erupt(x, z, k.r, k.warn, k.dur, k.h, k.dmg, k.cA, k.cB, k.style); put++;
      }
    }
    if (!put) return;
    this.beats++;
    if (!this.named && w.playerAlive && w.noticeT < 0.6) { this.named = true; w.say(H.name + '  ' + H.line, C.amber, 2.8); } // named once, when the line is free
    v.set(P.x, P.y, P.z + 200); w.audio.charge(v);
  }
  private extras(dt: number, fighting: boolean): void {
    const w = this.w, bs = w.boss, fl = w.flight, P = fl.pos, k = HAZ[this.id], free = !w.rails && !w.cine, alive = w.playerAlive && free;
    // A4: the hazard, on its rhythm. It waits while one of the boss's set pieces is under way.
    if (fighting && free && w.playerAlive) { this.hzT -= dt; if (this.hzT <= 0 && !bs.pat.busy) { this.hzT = HAZ_EVERY; this.beat(); } }
    this.haz.update(dt, true, alive);
    for (const f of this.fences) {
      if (!f.on) continue;
      f.t += dt;
      if (f.on === 1) { if (f.t >= k.warn) { f.on = 2; f.t = 0; v.set((f.x0 + f.x1) / 2, f.y + 20, (f.z0 + f.z1) / 2); w.audio.enemyLaser(v); } continue; }
      if (alive && !f.hit && !fl.deflecting && P.y < f.y + k.h && segDist(P.x, P.z, f.x0, f.z0, f.x1, f.z1) < k.r) { f.hit = true; w.damagePlayer(k.dmg); w.particles.sparks(P.x, P.y, P.z, k.cA, 10, 60); }
      if (f.t >= k.dur) f.on = 0;
    }
    // B7: the boss breaks the cover the pilot is nearest to. It warns first, and it does the ship no harm.
    if (this.sm) {
      const c = this.sm.c; this.sm.t += dt;
      if (Math.random() < dt * 30) w.particles.sparks(c.x + rand(-c.r, c.r), c.y + rand(c.h * 0.3, c.h), c.z + rand(-c.r, c.r), C.red, 2, 40);
      if (c.state >= 2 || !fighting) this.sm = null;
      else if (this.sm.t >= SMASH_WARN) {
        this.sm = null; this.smashed++;
        w.particles.explosion(c.x, c.y + c.h * 0.6, c.z, 14, [C.red, C.pale, c.cols[1]]); v.set(c.x, c.y + c.h * 0.6, c.z); w.audio.explosion(true, v); if (P.distanceTo(v) < 600) w.shake(0.5);
        this.hurt(c, SMASH_DMG, c.x, c.y + c.h * 0.6, c.z);
      }
    } else if (fighting && free && w.playerAlive && w.arenaPart >= 1 && !bs.stunned && (this.smT -= dt) <= 0) {
      this.smT = SMASH_EVERY;
      let best: Cover | null = null, bd = 340;
      for (const c of this.cover) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (c.state < 2 && d < bd) { bd = d; best = c; } }
      if (best) { this.sm = { c: best, t: 0 }; if (w.noticeT < 0.6) w.say(this.def.smash, C.red, 2.2); v.set(best.x, best.y + best.h * 0.6, best.z); w.audio.charge(v); }
    }
    // A7: rings. Fly through one and the boost tank is filled; then it rests.
    for (const g of this.gates) {
      g.cd = Math.max(0, g.cd - dt);
      if (!alive || g.cd > 0 || (this.lastZ - g.z) * (P.z - g.z) > 0 || this.lastZ === P.z) continue;
      if (Math.hypot(P.x - g.x, P.y - g.y) > g.r + 5) continue;
      g.cd = GATE_REST; this.flown++;
      fl.boost = TUNE.boostMax; fl.boostLock = false; w.stats.score += 150;
      w.say('RING  BOOST FILLED', C.cyan, 1.5); w.audio.pickup();
      w.particles.sparks(g.x, g.y, g.z, C.cyan, 16, 90); w.fx.light(g.x, g.y, g.z, C.cyan, 200, 0.4, 1.2);
    }
    this.lastZ = P.z;
    // A9: the edge. How far off the nearest edge the ship is heading for is, and a warning when it is close.
    const r = routeAt(P.z), lim = Math.min(ARENA.x, r.hw - 42), h = fl.heading;
    let e = 1e9;
    if (free) {
      if (h.x * (P.x - r.cx) > 0.05 * Math.abs(P.x - r.cx)) e = Math.min(e, lim - Math.abs(P.x - r.cx));
      if (h.z < -0.05) e = Math.min(e, P.z - ARENA.z0);
      if (h.z > 0.05) e = Math.min(e, ARENA.z1 - P.z);
      if (h.y > 0.05) e = Math.min(e, (ARENA.y - P.y) * 2.2); // the ceiling is close to where some fights are flown: it warns later
    }
    this.edge = e;
    if (e < 100 && e > 0 && !w.warn && fl.autoT <= 0 && !w.noBounds && w.playerAlive) w.warn = 'ARENA EDGE';
    // A10: the wrecks still smoke
    this.smokeT -= dt;
    if (this.smokeT <= 0 && free) { this.smokeT = 0.22; for (const m of this.wrecks) if (Math.abs(m.position.z - P.z) < 800) w.particles.spawn({ x: m.position.x + rand(-4, 4), y: m.position.y + 8, z: m.position.z + rand(-4, 4), vx: rand(2, 9), vy: rand(14, 24), vz: rand(-3, 3), life: rand(2, 3.2), s0: 3, s1: 11, c0: C.graphite, c1: C.gunmetal, a0: 0.6, a1: 0.02, drag: 0.3 }); }
  }

  // Lines (between the bolt renderer's begin and end): the hazard, the warning before cover is broken, the rings, and the edge.
  draw(R: BoltRenderer): void {
    const w = this.w, P = w.flight.pos, t = w.time, k = HAZ[this.id], glow = LOOKS[this.id].glow;
    if (w.rails) return;
    this.haz.draw(R);
    for (const f of this.fences) {
      if (!f.on) continue;
      const cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2, len = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
      v5.set((f.x1 - f.x0) / len, 0, (f.z1 - f.z0) / len);
      if (f.on === 1) {
        const q = f.t / k.warn;
        for (const u of [0.1, 0.55, 1]) if (Math.sin(t * 22 + u * 9) > -0.3) R.add(cx, f.y + k.h * u, cz, v5, len, 0.35 + q * 0.5, u === 1 ? k.cA : C.darkred);
      } else {
        const wd = 1.6 + 0.5 * Math.sin(t * 40);
        for (const u of [0.1, 0.4, 0.7, 1]) { R.add(cx, f.y + k.h * u, cz, v5, len, wd, k.cA); if (u === 1) R.add(cx, f.y + k.h, cz, v5, len, wd * 0.4, C.pale); }
        for (let i = 0; i <= 6; i++) R.add(f.x0 + (f.x1 - f.x0) * (i / 6), f.y + k.h / 2, f.z0 + (f.z1 - f.z0) * (i / 6), UP, k.h, 1.1, i % 2 ? k.cB : k.cA);
      }
      for (const [x, z] of [[f.x0, f.z0], [f.x1, f.z1]]) R.add(x, f.y + k.h / 2, z, UP, k.h + 6, 2.4, f.on === 2 ? C.pale : k.cB); // the posts it runs between
    }
    if (this.sm && w.boss.core) {
      // a line from the boss to the cover it is about to break, thickening as the moment comes
      const c = this.sm.c, o = w.boss.core.pos, q = this.sm.t / SMASH_WARN;
      v5.set(c.x - o.x, c.y + c.h * 0.6 - o.y, c.z - o.z); const len = v5.length(); v5.divideScalar(len || 1);
      if (Math.sin(t * 26) > -0.4) R.add(o.x + v5.x * len / 2, o.y + v5.y * len / 2, o.z + v5.z * len / 2, v5, len, 0.4 + q * 1.4, q > 0.7 ? C.pale : C.red);
      for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.5708, d = c.r * (1.9 - q * 0.7); v.set(Math.cos(a), 0, Math.sin(a)); R.add(c.x + v.x * d, c.y + c.h * 0.6, c.z + v.z * d, UP, 16, 1.4, C.red); }
    }
    for (const g of this.gates) {
      if (Math.abs(g.z - P.z) > 900 || Math.abs(g.x - P.x) > 700) continue;
      const n = 12, seg = (6.2832 * g.r) / n * 0.72, ready = g.cd <= 0;
      for (let i = 0; i < n; i++) {
        if (!ready && i % 3) continue;
        const a = (i / n) * 6.2832 + t * (ready ? 0.9 : 0.2); v5.set(-Math.sin(a), Math.cos(a), 0);
        R.add(g.x + Math.cos(a) * g.r, g.y + Math.sin(a) * g.r, g.z, v5, seg, ready ? 1.7 : 0.8, ready ? (i % 2 ? C.cyan : C.pale) : C.gunmetal);
      }
    }
    // the edge of the arena: a fence of light that shows as the ship nears it
    if (w.noBounds) return;
    const r = routeAt(P.z), lim = Math.min(ARENA.x, r.hw - 42), gy = Math.round(P.y / 60) * 60, gz = Math.round(P.z / 52) * 52, gx = Math.round(P.x / 52) * 52;
    const wall = (d: number, post: (i: number) => void, rail: (y: number, wd: number) => void) => {
      if (d > EDGE_SEEN) return;
      const q = 1 - Math.max(0, d) / EDGE_SEEN;
      for (let i = -5; i <= 5; i++) post(i);
      for (const dy of [-60, 0, 60]) if (Math.sin(t * 9 + dy) > -0.7) rail(gy + dy, 0.4 + q * 1.3);
      if (d < EDGE_SEEN / 2) for (const dy of [-30, 30]) rail(gy + dy, 0.5 + (Math.floor(t * 6) % 2)); // close to: two more rails, flashing
    };
    for (const f of [-1, 1]) {
      const X = r.cx + f * lim, d = Math.abs(X - P.x), q = 1 - d / EDGE_SEEN;
      wall(d, (i) => { const z = gz + i * 52; if (z > ARENA.z0 && z < ARENA.z1) R.add(X, gy, z, UP, 190, 0.5 + q * 1.7, (i + gz / 52) & 1 ? glow : C.pale); }, (y, wd) => R.add(X, y, P.z, AZ, 540, wd, glow));
    }
    for (const Z of [ARENA.z0, ARENA.z1]) {
      const d = Math.abs(Z - P.z), q = 1 - d / EDGE_SEEN;
      wall(d, (i) => { const x = gx + i * 52; if (Math.abs(x - r.cx) < lim) R.add(x, gy, Z, UP, 190, 0.5 + q * 1.7, (i + gx / 52) & 1 ? glow : C.pale); }, (y, wd) => R.add(P.x, y, Z, AX, 540, wd, glow));
    }
    const dt = ARENA.y - P.y;
    if (dt < 60) { const q = 1 - Math.max(0, dt) / 60; for (let i = -3; i <= 3; i++) { R.add(gx + i * 52, ARENA.y, P.z, AZ, 420, 0.4 + q * 1.4, i & 1 ? glow : C.pale); R.add(P.x, ARENA.y, gz + i * 52, AX, 420, 0.4 + q * 1.4, glow); } }
  }
}
// distance in plan from (px, pz) to the line from (x0, z0) to (x1, z1)
function segDist(px: number, pz: number, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0, dz = z1 - z0, k = clamp(((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(px - x0 - dx * k, pz - z0 - dz * k);
}
const v = new THREE.Vector3(), v5 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
