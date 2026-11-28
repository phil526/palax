import * as THREE from 'three';
import { ARENA } from '../config';
import { C, D, L, N, V } from '../palette';
import { ARENAS, ArenaDef } from '../level/arenas';
import type { AABB, LevelId } from '../level/level';
import { routeAt } from '../level/terrain';
import { liquidMaterial, voxMaterial } from '../render/materials';
import { VoxModel } from '../render/voxel';
import { Target, rand } from './types';
import type { World } from './world';

// What stands in a boss arena and what happens to it (0.19): cover that can be shot away, three
// things by the boss that can be turned on it, the ground changing as the fight moves on, and
// the lava or water that shows where the ground has gone. Where everything stands is laid out
// in src/level/arenas.ts. All of it is a suggestion.

// A piece of cover: whole, then cracked, then a heap of rubble.
export interface Cover { x: number; z: number; y: number; y0: number; r: number; h: number; hp: number; maxHp: number; state: number; meshes: THREE.Mesh[]; cols: number[] }
export interface Device extends Target { x: number; z: number; mesh: THREE.Mesh; stub: THREE.Mesh; mat: THREE.ShaderMaterial; flash: number; lift: number }

const COVER_HP = 240, DEVICE_HP = 55, DEVICE_DMG = 90, EDIT_T = 1.5, EDIT_STEPS = 6;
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
      const lq = w.def.theme.liquid, g = new THREE.PlaneGeometry(1240, 1360);
      g.rotateX(-Math.PI / 2);
      this.seaMesh = new THREE.Mesh(g, liquidMaterial(lq.a, lq.b, lq.glow));
      this.seaMesh.frustumCulled = false;
      this.sea0 = routeAt(this.cz).floor + def.sea;
      this.group.add(this.seaMesh);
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
  solidAt(x: number, y: number, z: number, r: number): AABB | null {
    const c = this.at(x, y, z, r);
    if (!c) return null;
    const s = c.r * 0.8;
    box.x0 = c.x - s; box.x1 = c.x + s; box.z0 = c.z - s; box.z1 = c.z + s; box.y0 = c.y - 8; box.y1 = c.y + (c.state < 2 ? c.h : c.h * 0.14);
    return box;
  }
  // A shot arriving at (x, y, z): true if cover stopped it. Whoever fired it, the cover takes the damage.
  stop(x: number, y: number, z: number, dmg: number): boolean {
    const c = this.at(x, y, z, 0.5);
    if (!c) return false;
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
    // lava and water: not to be flown in
    this.seaHit = Math.max(0, this.seaHit - dt);
    if (this.seaMesh && !w.rails && w.playerAlive && !w.cine && P.y < this.seaY + 3 && w.ground(P.x, P.z) < this.seaY && Math.abs(P.z - this.cz - 20) < 680) {
      P.y = this.seaY + 3;
      if (this.seaHit <= 0) { this.seaHit = 0.6; w.damagePlayer(9); w.particles.sparks(P.x, P.y - 2, P.z, LOOKS[this.id].glow, 10, 60); w.audio.clank(); }
    }
  }
}
const v = new THREE.Vector3();
