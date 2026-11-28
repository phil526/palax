import * as THREE from 'three';
import { C } from '../palette';
import { FIRE } from '../config';
import { AABB, BOSS_POS } from '../level/level';
import type { BoltRenderer } from '../render/effects';
import { voxMaterial } from '../render/materials';
import { VoxModel } from '../render/voxel';
import type { BossState } from './boss';
import type { Boss } from './bosses';
import { Marker, Patterns, Stagger, WEAK_K } from './patterns';
import { D2R, Target, clamp, ease, rand } from './types';
import type { World } from './world';

// One of the things that guard a boss's core: a pod, a turret, a shield node, an engine.
// (0.19) A weapon is the same thing with stage -1: it can be shot off at any time, takes one of the
// boss's attacks with it, and does not have to be destroyed. `host` is the moving part it rides on.
export interface BNode extends Target { stage: number; mesh: THREE.Mesh; stub: THREE.Mesh | null; mat: THREE.ShaderMaterial; lx: number; ly: number; lz: number; flash: number; cols: number[]; host?: THREE.Object3D }
// A beam is always shown first as a thin line (warn), which follows the ship for `track` seconds
// and then stays put; only then does it fire along that line.
export interface Beam { ch?: { on: boolean }; on: number; t: number; warn: number; fire: number; track: number; from: THREE.Vector3; dir: THREE.Vector3; len: number; wid: number; dmg: number; col: number; hit: boolean; src: (out: THREE.Vector3) => void }
// A drifting mine (a spore, a shard): it soaks up shots and bursts if flown into.
export interface Mine extends Target { mesh: THREE.Mesh; a: number; rad: number; y: number; life: number; w: number }
// A stream of slow bolts swung across the arena.
// 0.21 (suggestions M1 to M10): the look of the thing. A plate of armour that blows off below a share of
// the boss's armour and leaves a wound; cracks that open the same way; places that burn; small things
// that circle it and show how big it is.
export interface Plate { mesh: THREE.Mesh; scar: THREE.Mesh | null; at: number; gone: boolean; t: number; v: THREE.Vector3; home: THREE.Vector3; spin: number }
interface Crack { mesh: THREE.Mesh; at: number }
interface Fire { x: number; y: number; z: number; at: number; host: THREE.Object3D }
export interface Mote { mesh: THREE.Mesh; a: number; r: number; y: number; w: number; e: number; cx: number; cz: number; bob: number }
interface Sweep { t: number; dur: number; a0: number; a1: number; pitch: number; next: number; src: (out: THREE.Vector3) => void; speed: number; dmg: number; col: number }

export const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion();
const DIE = 5.6;

// Distance from p to the segment a + dir * [0, len].
function lineDist(p: THREE.Vector3, a: THREE.Vector3, dir: THREE.Vector3, len: number): number {
  const k = clamp(v3.copy(p).sub(a).dot(dir), 0, len);
  return v3.copy(a).addScaledVector(dir, k).distanceTo(p);
}

// 0.21: a model cut in two across x, for a hull that breaks. Boxes that straddle the cut are divided.
export function splitX(m: VoxModel, x0: number): [VoxModel, VoxModel] {
  const lo = new VoxModel(), hi = new VoxModel();
  for (const b of m.boxes) {
    const a0 = b.x - b.w / 2, a1 = b.x + b.w / 2;
    if (a1 <= x0) lo.boxes.push({ ...b }); else if (a0 >= x0) hi.boxes.push({ ...b });
    else { lo.boxes.push({ ...b, x: (a0 + x0) / 2, w: x0 - a0 }); hi.boxes.push({ ...b, x: (x0 + a1) / 2, w: a1 - x0 }); }
  }
  return [lo, hi];
}

// The frame every boss after the Scrap-Hauler is built on. A boss stands where it is (it never
// comes at the ship): first whatever guards it has to be destroyed, stage by stage, then its
// cover opens and the core can be hit, and below a third of the core's armour it rages.
// Subclasses build the model and choose the attacks.
export abstract class BossBase implements Boss {
  group = new THREE.Group();
  field = new THREE.Group();
  extras: THREE.Object3D[] = [];
  state: BossState = 'dormant';
  nodes: BNode[] = [];
  minor: Mine[] = [];
  core!: Target;
  coreMesh!: THREE.Mesh;
  coreMat = voxMaterial({ unlit: true, fogAmt: 0.4, ink: true });
  hullMat = voxMaterial({ ink: true });
  glowMat = voxMaterial({ unlit: true, fogAmt: 0.4, ink: true });
  cover: THREE.Mesh | null = null; protected coverDrop = 30;
  origin = BOSS_POS.clone();
  power = 0; rage = false; stage = 0; flash = 0; time = 0;
  ringR = 210; ringY = 120; lapR = 235; lapY = 150; introDur = 7.4;
  dyingText = 'CORE CRITICAL'; doneText = 'DESTROYED';
  protected t = 0; protected boomT = 0;
  protected S = 1; // world units per model unit
  protected dims = { x: 60, y: 100, z: 60, faceY: 60, faceZ: -40 }; // half extents (model units) and where the cameras look
  protected solids: AABB[] = [];
  protected colours: number[] = [C.graphite, C.gunmetal, C.shadow];
  protected beams: Beam[] = []; private sweeps: Sweep[] = [];
  // 0.19: weapons that can be shot off, the set-piece attacks and their charge points, and the stagger meter
  weapons: BNode[] = []; pat: Patterns; stag = new Stagger();
  protected lost = 0; protected tSig = 7;
  quiet = false; // tests: only the set pieces, none of the everyday fire
  // 0.20: the guard part that is open just now, and the last stand (below 15% it sheds what it has left and comes on faster)
  mk = new Marker(); last = false; protected lastT = 0;
  protected lastText: [string, string] = ['LAST STAND', 'IT IS THROWING EVERYTHING IT HAS'];
  get weak(): Target | null { return this.mk.cur; }
  get more(): Target[] { return [...this.pat.charges, ...this.weapons]; }
  get stagger(): number { return this.stag.meter; }
  get stunned(): boolean { return this.stag.on; }
  // how fast it fires: slower on easy, and a little faster for every weapon it has lost
  protected get wk(): number { return this.w.fireScale * Math.pow(0.93, this.lost); }
  protected glow: THREE.Object3D[] = []; // lamps that come on when it wakes
  protected stageText: [string, string, string][] = []; // per stage of nodes: objective, banner title, banner line
  protected coreText = 'DESTROY THE CORE'; protected openText: [string, string] = ['ARMOUR FAILING', 'HIT THE CORE'];
  protected rageText: [string, string] = ['IT IS RUNNING WILD', 'FINISH THE CORE']; protected rageCol = C.magma;
  protected rageRadio: string[] | null = null; protected openRadio: string[] | null = null;
  protected escorts = [3, 2];
  // 0.21: armour plates, cracks and fires (M2), the eased steps of its change of shape (M3), where it is
  // looking (M6), its heartbeat (M7), the small things round it (M8) and how far gone it is as it dies (M10)
  woundMat = voxMaterial({ ink: true });
  plates: Plate[] = []; motes: Mote[] = []; private cracks: Crack[] = []; private fires: Fire[] = [];
  protected lit = false;
  kst = [0, 0, 0]; k2 = 0; k3 = 0; kd = 0; beat = 0; private beatPh = 0;
  get k1(): number { return this.kst[0]; }
  gaze = { yaw: 0, pitch: 0, lid: 1, blink: 3 };
  protected facePos = new THREE.Vector3(0, 100, -20); // model units: where its eyes are
  protected glowCols: [number, number, number] = [C.amber, C.orange, C.magma]; // the light it throws on the floor: guarded, core open, raging
  protected runaway = true; // the core swells and flickers as it dies
  get health(): number { return this.totalHp / this.totalMax; }
  // 0 whole, 1 cracked, 2 failing, 3 a wreck
  get wear(): number { return this.state === 'dead' ? 3 : this.health < 0.4 ? 2 : this.plates.some((q) => q.gone) || this.cracks.some((q) => q.mesh.visible) ? 1 : 0; }
  private mineGeo: THREE.BufferGeometry | null = null; private mineMat = voxMaterial({ unlit: true, fogAmt: 0.4 });

  constructor(protected w: World) { this.pat = new Patterns(w); this.pat.onBreak = () => { if (this.stag.cd <= 0) { this.stag.trip(); this.stun('ATTACK BROKEN'); } else if (!this.stag.on && this.w.playerAlive) this.w.banner('ATTACK BROKEN', 'IT HAS ITS FOOTING: NO STAGGER THIS TIME', 2.2); }; }

  // ---- building -----------------------------------------------------------------------------
  protected hull(m: VoxModel, mat: THREE.Material = this.hullMat, solid = true): THREE.Mesh {
    const mesh = m.mesh(mat, 1);
    this.group.add(mesh);
    if (solid) this.solid(m);
    if (mat === this.hullMat) for (const c of m.colours()) if (!this.colours.includes(c) && this.colours.length < 8) this.colours.push(c);
    return mesh;
  }
  // What the ship and its shots strike: the big boxes of a model, whether or not it is drawn as one piece.
  protected solid(m: VoxModel): void {
    for (const b of m.boxes) {
      if (!b.solid || b.w * b.h * b.d < 300) continue;
      this.solids.push({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y - b.h / 2, y1: b.y + b.h / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 });
    }
  }
  // ---- 0.21: dressing (none of it can be struck) ----------------------------------------------------
  // A moving part: `m` is built round its own pivot and set at (x, y, z) on `host`.
  protected part(m: VoxModel, x = 0, y = 0, z = 0, host: THREE.Object3D = this.group, mat: THREE.Material = this.hullMat): THREE.Mesh {
    const mesh = m.mesh(mat, 1); mesh.position.set(x, y, z); host.add(mesh);
    if (mat === this.glowMat) this.glow.push(mesh);
    return mesh;
  }
  protected pivot(x: number, y: number, z: number, host: THREE.Object3D = this.group): THREE.Group { const g = new THREE.Group(); g.position.set(x, y, z); host.add(g); return g; }
  // A plate of armour, built where it sits on `host`. Below `at` of the boss's armour it is blown off the
  // way (vx, vy, vz) points and the wound under it (`scar`) shows.
  protected plate(m: VoxModel, at: number, vx: number, vy: number, vz: number, scar?: VoxModel, host: THREE.Object3D = this.group): Plate {
    let cx = 0, cy = 0, cz = 0; for (const b of m.boxes) { cx += b.x; cy += b.y; cz += b.z; }
    const n = Math.max(1, m.boxes.length); cx /= n; cy /= n; cz /= n;
    const mesh = new VoxModel().add(m, -cx, -cy, -cz).mesh(this.hullMat, 1); mesh.position.set(cx, cy, cz); host.add(mesh);
    let sc: THREE.Mesh | null = null;
    if (scar) { sc = scar.mesh(this.woundMat, 1); sc.visible = false; host.add(sc); }
    const p: Plate = { mesh, scar: sc, at, gone: false, t: 0, v: new THREE.Vector3(vx, vy, vz), home: new THREE.Vector3(cx, cy, cz), spin: 0 };
    this.plates.push(p); return p;
  }
  // Cracks that open below `at` of its armour: lit, and beating with the rest of it.
  protected crack(m: VoxModel, at: number, host: THREE.Object3D = this.group): THREE.Mesh {
    const mesh = m.mesh(this.woundMat, 1); mesh.visible = false; host.add(mesh); this.cracks.push({ mesh, at }); return mesh;
  }
  // A place that burns once its armour is below `at`.
  protected fireAt(x: number, y: number, z: number, at: number, host: THREE.Object3D = this.group): void { this.fires.push({ x, y, z, at, host }); }
  // Something small that circles it: `r` out from (cx, cz), `y` up, `w` turns a second, `e` the squash of its path front to back.
  protected mote(m: VoxModel, r: number, y: number, w: number, a = 0, e = 1, cx = 0, cz = 0, bob = 3, mat: THREE.Material = this.hullMat): Mote {
    const mesh = m.mesh(mat, 1); this.group.add(mesh);
    const q: Mote = { mesh, a, r, y, w, e, cx, cz, bob }; this.motes.push(q); return q;
  }
  private shed(p: Plate, loud = true): void {
    const w = this.w;
    p.gone = true; p.t = 1.6; p.spin = rand(-5, 5); if (p.scar) p.scar.visible = true;
    p.mesh.getWorldPosition(v3);
    w.particles.sparks(v3.x, v3.y, v3.z, C.yellow, 8, 70);
    w.particles.explosion(v3.x, v3.y, v3.z, 6, this.colours);
    if (loud) { w.audio.explosion(false, v3); if (w.flight.pos.distanceTo(v3) < 700) w.shake(0.3); }
  }
  // Every frame: plates, cracks and fires follow its armour; its shape follows the fight; its eyes follow
  // the ship; its lights beat faster the nearer it is to the end, and throw their colour on the floor.
  private dress(dt: number, dist: number): void {
    const w = this.w, f = this.health, st = this.state, gone = st === 'dead', dying = st === 'dying', stun = this.stag.on;
    for (const p of this.plates) {
      if (!p.gone && f < p.at && st !== 'dormant') this.shed(p, !gone);
      if (p.gone && p.t > 0) {
        p.t -= dt; p.mesh.position.addScaledVector(p.v, dt); p.v.y -= 70 * dt; p.mesh.rotation.x += dt * p.spin; p.mesh.rotation.z += dt * p.spin * 0.6;
        if (p.t <= 0) p.mesh.visible = false;
      }
    }
    for (const c of this.cracks) c.mesh.visible = f < c.at && !gone && st !== 'dormant';
    if (dist < 1500) for (const q of this.fires) {
      if (f >= q.at || st === 'dormant' || Math.random() > dt * (gone ? 3 : 7)) continue;
      q.host.updateWorldMatrix(true, false); v3.set(q.x, q.y, q.z).applyMatrix4(q.host.matrixWorld);
      if (gone) w.particles.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: rand(2, 9), vy: rand(14, 26), vz: rand(-3, 3), life: rand(1.6, 2.6), s0: 5, s1: 13, c0: C.shadow, c1: C.smoke, a0: 0.8, a1: 0.05 });
      else w.particles.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: rand(-4, 8), vy: rand(18, 34), vz: rand(-4, 4), life: rand(0.7, 1.3), s0: rand(4, 7), s1: 9, c0: Math.random() < 0.5 ? C.yellow : C.orange, c1: C.smoke, a0: 0.95, a1: 0.05 });
    }
    // shape: each guard stage passed, the core open, rage
    const e2 = ease(dt, 0.55), past = st !== 'dormant' && st !== 'turrets';
    for (let i = 0; i < 3; i++) this.kst[i] += ((st !== 'dormant' && (this.stage > i || past) ? 1 : 0) - this.kst[i]) * e2;
    this.k2 += ((past ? 1 : 0) - this.k2) * e2; this.k3 += ((this.rage ? 1 : 0) - this.k3) * e2;
    if (gone) this.kd = 1; else if (!dying) this.kd = 0;
    // eyes
    const g = this.gaze, P = w.flight.pos, awake = this.lit && !gone && !dying;
    this.wp(this.facePos.x, this.facePos.y, this.facePos.z, v3);
    const dx = P.x - v3.x, dy = P.y - v3.y, dz = P.z - v3.z;
    const yaw = awake ? clamp(Math.atan2(-dx, -dz), -1.1, 1.1) : 0, pitch = awake ? clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6) : gone || dying ? -0.5 : 0;
    const sp = ease(dt, stun ? 1.6 : 0.22);
    g.yaw += (yaw - g.yaw) * sp; g.pitch += (pitch - g.pitch) * sp;
    g.blink -= dt; if (g.blink < -0.13) g.blink = rand(2.4, 6);
    let lid = 0;
    if (!this.lit || gone) lid = 1; else if (dying) lid = clamp(0.3 + this.kd * 1.6, 0, 1);
    else if (stun) lid = Math.sin(this.time * 23) > 0 ? 0.85 : 0.3;
    else if (this.rage) lid = 0.55; else if (this.pat.busy || this.beams.some((b) => b.on === 1)) lid = 0.5;
    if (awake && !stun && g.blink < 0) lid = 1;
    g.lid += (lid - g.lid) * ease(dt, 0.06);
    // heartbeat: two thumps, faster as its armour goes
    this.beatPh += dt * (0.85 + (1 - f) * 1.5 + (this.rage ? 0.5 : 0));
    const ph = this.beatPh % 1, th = (x: number) => (x < 0 ? 0 : Math.exp(-x * 9));
    this.beat = this.lit && !gone ? Math.max(th(ph), 0.6 * th(ph - 0.2)) : 0;
    const live = this.lit && !gone && !dying;
    this.glowMat.uniforms.uFlash.value = live ? this.beat * 0.3 : 0; (this.glowMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.pale);
    const col = this.rage ? this.glowCols[2] : past ? this.glowCols[1] : this.glowCols[0];
    this.woundMat.uniforms.uFlash.value = gone ? 0.7 : 0.1 + this.beat * 0.35; (this.woundMat.uniforms.uFlashCol.value as THREE.Color).setHex(gone ? C.navy : col);
    if (live && dist < 1600) { this.wp(0, 0, this.dims.faceZ, v3); w.fx.light(v3.x, this.origin.y - this.hover + 16, v3.z, col, 150 + this.beat * 70, 0.05, 0.5 + this.beat * 0.5); }
    // the small things round it
    this.motes.forEach((q, i) => {
      if (!q.mesh.visible) return;
      q.a += q.w * dt;
      q.mesh.position.set(q.cx + Math.cos(q.a) * q.r, q.y + Math.sin(this.time * 1.3 + i * 2.1) * q.bob, q.cz + Math.sin(q.a) * q.r * q.e); q.mesh.rotation.y = -q.a + (q.w > 0 ? 0 : Math.PI);
      if ((dying && this.kd > 0.15 + i * 0.07) || gone) { q.mesh.visible = false; q.mesh.getWorldPosition(v3); w.particles.sparks(v3.x, v3.y, v3.z, C.pale, 4, 40); }
    });
  }
  protected hover = 0;
  // A lamp or lit part that is dark until the boss wakes.
  protected lamp(m: VoxModel): THREE.Mesh { const mesh = m.mesh(this.glowMat, 1); this.group.add(mesh); this.glow.push(mesh); return mesh; }
  // Something to shoot off: `m` is built round its own centre and placed at (x, y, z).
  protected node(name: string, m: VoxModel, x: number, y: number, z: number, r: number, hp: number, stage: number, stub?: VoxModel): BNode {
    const mat = voxMaterial({ ink: true }), mesh = m.mesh(mat, 1);
    mesh.position.set(x, y, z); this.group.add(mesh);
    let st: THREE.Mesh | null = null;
    if (stub) { st = stub.mesh(this.hullMat, 1); st.position.set(x, y, z); st.visible = false; this.group.add(st); }
    const self = this;
    const n: BNode = {
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), radius: r * this.S, hp, maxHp: hp, alive: true, targetable: false, name,
      stage, mesh, stub: st, mat, lx: x, ly: y, lz: z, flash: 0, cols: m.colours(),
      weak: /SHIELD/.test(name) ? 'bomb' : /TURRET|BATTERY/.test(name) ? 'missile' : 'blast',
      hit(dmg: number, at: THREE.Vector3) { self.hitNode(n, dmg, at); },
    };
    this.nodes.push(n);
    return n;
  }
  // A weapon: it can be shot off whenever the boss can be fought, and whatever it fired is gone with it.
  protected weapon(name: string, m: VoxModel, x: number, y: number, z: number, r: number, hp: number, stub?: VoxModel, host?: THREE.Object3D): BNode {
    const mat = voxMaterial({ ink: true }), mesh = m.mesh(mat, 1);
    mesh.position.set(x, y, z); (host ?? this.group).add(mesh);
    let st: THREE.Mesh | null = null;
    if (stub) { st = stub.mesh(this.hullMat, 1); st.position.set(x, y, z); st.visible = false; (host ?? this.group).add(st); }
    const self = this;
    const n: BNode = {
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), radius: r * this.S, hp, maxHp: hp, alive: true, targetable: false, name, role: 'weapon', weak: 'missile',
      stage: -1, mesh, stub: st, mat, lx: x, ly: y, lz: z, flash: 0, cols: m.colours(), host,
      hit(dmg: number, at: THREE.Vector3) { self.hitWeapon(n, dmg, at); },
    };
    this.weapons.push(n);
    return n;
  }
  protected setCore(m: VoxModel, x: number, y: number, z: number, r: number, hp: number, name: string): void {
    this.coreMesh = m.mesh(this.coreMat, 1);
    this.coreMesh.position.set(x, y, z); this.group.add(this.coreMesh);
    const self = this;
    this.core = {
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), radius: r * this.S, hp, maxHp: hp, alive: true, targetable: false, name, weak: 'blast',
      hit(dmg: number, at: THREE.Vector3) { self.hitCore(dmg, at); },
    };
  }
  // Call last in the subclass constructor.
  protected ready(hover = 0): void {
    const o = this.origin; this.hover = hover;
    o.y = this.w.ground(o.x, o.z) + hover;
    this.group.scale.setScalar(this.S);
    this.group.position.copy(o);
    this.reset(false);
  }

  // A point on the boss, from model units to the world.
  protected wp(x: number, y: number, z: number, out: THREE.Vector3 = v1): THREE.Vector3 {
    return out.set(this.origin.x + x * this.S, this.origin.y + y * this.S, this.origin.z + z * this.S);
  }

  solidAt(x: number, y: number, z: number, r: number): AABB | null {
    const o = this.origin, S = this.S, lx = (x - o.x) / S, ly = (y - o.y) / S, lz = (z - o.z) / S, q = r / S, d = this.dims;
    if (Math.abs(lx) > d.x + q + 10 || Math.abs(lz) > d.z + q + 10 || ly > d.y * 2 + q + 10) return null;
    for (const a of this.solids) {
      if (lx > a.x0 - q && lx < a.x1 + q && ly > a.y0 - q && ly < a.y1 + q && lz > a.z0 - q && lz < a.z1 + q) return { x0: a.x0 * S + o.x, x1: a.x1 * S + o.x, y0: a.y0 * S + o.y, y1: a.y1 * S + o.y, z0: a.z0 * S + o.z, z1: a.z1 * S + o.z };
    }
    return null;
  }

  get active(): boolean { return this.state !== 'dormant' && this.state !== 'dead'; }
  get totalHp(): number { return Math.max(0, this.core.hp) + this.nodes.reduce((s, n) => s + Math.max(0, n.hp), 0); }
  get totalMax(): number { return this.core.maxHp + this.nodes.reduce((s, n) => s + n.maxHp, 0); }
  get hum(): number { return 0.75 + (this.rage ? 0.35 : 0); }
  get objective(): string { return this.state !== 'turrets' && this.state !== 'dormant' ? this.coreText : (this.stageText[this.stage]?.[0] ?? this.coreText); }
  escort(i: number, n: number, out: THREE.Vector3): void { this.wp((i - (n - 1) / 2) * 30, this.dims.y * 1.5, 10, out); }
  dispose(): void {
    for (const g of [this.group, this.field]) g.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    for (const m of [this.hullMat, this.glowMat, this.coreMat, this.mineMat, this.woundMat]) m.dispose();
    for (const n of [...this.nodes, ...this.weapons]) n.mat.dispose();
  }

  // ---- state -------------------------------------------------------------------------------
  protected lights(on: boolean): void { this.lit = on; for (const g of this.glow) g.visible = on; }
  private place(): void {
    for (const n of this.nodes) this.wp(n.lx, n.ly, n.lz, n.pos);
    for (const n of this.weapons) { if (n.host) { n.host.updateWorldMatrix(true, false); n.pos.set(n.lx, n.ly, n.lz).applyMatrix4(n.host.matrixWorld); } else this.wp(n.lx, n.ly, n.lz, n.pos); }
    const c = this.coreMesh.position; this.wp(c.x, c.y, c.z, this.core.pos);
  }
  private arm(): void { for (const n of this.nodes) n.targetable = n.alive && n.stage === this.stage && (this.state === 'turrets'); }

  reset(awake = false): void {
    this.state = 'dormant'; this.stage = 0; this.rage = false; this.flash = 0; this.t = 0; this.boomT = 0;
    this.core.hp = this.core.maxHp; this.core.alive = true; this.core.targetable = false;
    this.coreMesh.visible = true; this.coreMesh.scale.setScalar(1);
    this.coreMat.uniforms.uFlash.value = 0;
    this.hullMat.uniforms.uFlash.value = 0; (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(0xffffff);
    for (const n of this.nodes) { n.hp = n.maxHp; n.alive = true; n.targetable = false; n.mesh.visible = true; n.flash = 0; n.mat.uniforms.uFlash.value = 0; if (n.stub) n.stub.visible = false; }
    if (this.cover) { this.cover.visible = true; this.cover.position.y = 0; }
    for (const n of this.weapons) { n.hp = n.maxHp; n.alive = true; n.targetable = false; n.mesh.visible = true; n.flash = 0; n.mat.uniforms.uFlash.value = 0; if (n.stub) n.stub.visible = false; }
    this.lost = 0; this.tSig = 7; this.stag.reset(); this.stag.need = 150; this.pat.clear(); this.mk.reset(); this.last = false; this.lastT = 0;
    for (const b of this.beams) b.on = 0;
    this.sweeps.length = 0;
    for (const m of this.minor) { m.alive = false; m.targetable = false; m.mesh.visible = false; }
    for (const p of this.plates) { p.gone = false; p.t = 0; p.mesh.visible = true; p.mesh.position.copy(p.home); p.mesh.rotation.set(0, 0, 0); if (p.scar) p.scar.visible = false; }
    for (const c of this.cracks) c.mesh.visible = false;
    for (const q of this.motes) q.mesh.visible = true;
    this.kst = [0, 0, 0]; this.k2 = 0; this.k3 = 0; this.kd = 0; this.beat = 0; this.gaze.yaw = 0; this.gaze.pitch = 0; this.gaze.lid = 1;
    this.woundMat.uniforms.uFlash.value = 0; this.glowMat.uniforms.uFlash.value = 0;
    this.power = awake ? 1 : 0;
    this.lights(awake);
    this.group.position.copy(this.origin);
    this.place();
    this.onReset();
  }
  protected onReset(): void { /* subclass timers */ }

  begin(): void {
    if (this.state !== 'dormant') return;
    this.power = 1; this.lights(true);
    this.state = 'turrets'; this.stage = 0; this.arm();
    this.roar(0.9);
    this.w.arenaWave(0, this.escorts[0]);
  }
  roar(_dur: number): void {
    this.w.audio.roar(this.core.pos);
    if (this.w.flight.pos.distanceTo(this.core.pos) < 900) this.w.shake(0.7);
  }

  // Intro, driven by the world's clock: lamps flicker on, it sounds off, and its armour bar fills.
  intro(t: number, dt: number): void {
    const w = this.w, at = (x: number) => t >= x && t - dt < x;
    if (at(0.9)) w.audio.bossWarning();
    this.lights(t > 1.9 || (t > 0.9 && Math.sin(t * 55) > 0));
    if (at(2.4)) { w.audio.explosion(true); w.audio.roar(); w.shake(1.1); }
    if (at(3.6)) w.audio.charge();
    this.power = clamp((t - 4.4) / 1.7, 0, 1);
    this.introPose(t, dt);
  }
  protected introPose(_t: number, _dt: number): void { /* moving parts */ }

  // Three shots: the thing looming ahead, close on its face, then the whole of it.
  introShot(t: number, c: THREE.PerspectiveCamera): void {
    const o = this.origin, d = this.dims, S = this.S;
    const sm = (k: number) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
    const R = Math.max(d.x, d.z) * 1.1 + 40;
    let px: number, py: number, pz: number, lx = 0, ly = d.faceY, lz = d.faceZ, fov = 46;
    if (t < 2.3) {
      const k = sm(t / 2.3);
      px = R * (1.1 - 0.4 * k); py = d.y * 0.16 + d.y * 0.2 * k; pz = -R * (2.3 - 0.35 * k);
    } else if (t < 4.3) {
      const k = sm((t - 2.3) / 2);
      px = -R * (0.42 - 0.1 * k); py = d.faceY * (0.55 + 0.15 * k); pz = d.faceZ - R * (1.25 - 0.12 * k); fov = 50;
      if (t > 2.4 && t < 3.7) { px += (Math.random() - 0.5) * 2.4; py += (Math.random() - 0.5) * 2.4; }
    } else {
      const k = sm((t - 4.3) / 3.1), a = 1.0 - 0.62 * k, r = R * (2.3 - 0.25 * k);
      px = Math.sin(a) * r; py = d.y * (1.5 - 0.3 * k); pz = -Math.cos(a) * r; ly = d.y * 0.8; lz = 0; fov = 50;
    }
    py = Math.max(py, 14 / S);
    c.position.set(o.x + px * S, o.y + py * S, o.z + pz * S); c.up.set(0, 1, 0); c.lookAt(o.x + lx * S, o.y + ly * S, o.z + lz * S);
    if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
  }

  private hitNode(n: BNode, dmg: number, at: THREE.Vector3): void {
    if (!n.alive || !n.targetable) return;
    if (n === this.mk.cur) dmg *= WEAK_K; // its shutter is open
    n.hp -= dmg; n.flash = 1;
    const w = this.w;
    w.particles.sparks(at.x, at.y, at.z, C.yellow, n === this.mk.cur ? 7 : 4, 40);
    this.bump(dmg);
    if (n.hp > 0) { w.audio.hit(at); return; }
    n.hp = 0; n.alive = false; n.targetable = false; n.mesh.visible = false; if (n.stub) n.stub.visible = true;
    w.particles.explosion(n.pos.x, n.pos.y, n.pos.z, 14, n.cols.length ? n.cols : this.colours);
    for (let k = 0; k < 8; k++) w.particles.spawn({ x: n.pos.x + rand(-6, 6), y: n.pos.y + rand(-6, 6), z: n.pos.z + rand(-6, 6), vx: rand(-80, 80), vy: rand(10, 90), vz: rand(-80, 80), life: rand(1.2, 2), s0: rand(3, 6), s1: 2.5, c0: this.colours[k % this.colours.length], grav: 110, drag: 0.3 });
    w.audio.explosion(true, n.pos);
    if (w.flight.pos.distanceTo(n.pos) < 700) w.shake(0.7);
    w.stats.score += 250; w.fight.parts++; w.fx.impact(n.pos.x, n.pos.y, n.pos.z);
    if (w.lockTarget === n) { w.lockTarget = null; w.locked = false; w.lockProgress = 0; }
    this.onNodeDown(n);
    if (this.nodes.some((q) => q.alive && q.stage === this.stage)) { w.say(n.name + ' DOWN', C.amber, 1.6); return; }
    // that stage is cleared: on to the next, or the core opens
    const more = this.nodes.some((q) => q.alive);
    if (more) {
      this.stage = Math.min(...this.nodes.filter((q) => q.alive).map((q) => q.stage)); this.arm();
      const s = this.stageText[this.stage]; if (s) w.banner(s[1], s[2], 3);
      w.audio.bossWarning(); this.roar(1); this.tSig = Math.min(this.tSig, 5);
      this.onStage(this.stage);
      w.arenaWave(1);
    } else {
      this.state = 'opening'; this.t = 1.8;
      w.banner(this.openText[0], this.openText[1], 3);
      w.audio.bossWarning(); this.roar(1.3);
    }
  }
  protected onNodeDown(_n: BNode): void { /* subclass */ }
  protected onStage(_s: number): void { /* subclass */ }

  // ---- 0.19: weapons shot off, stagger, things in the arena turned on it ----------------------------------
  private hitWeapon(n: BNode, dmg: number, at: THREE.Vector3): void {
    if (!n.alive || !n.targetable) return;
    const w = this.w;
    n.hp -= dmg; n.flash = 1;
    w.particles.sparks(at.x, at.y, at.z, C.amber, 4, 40);
    this.bump(dmg);
    if (n.hp > 0) { w.audio.hit(at); return; }
    this.loseWeapon(n, true);
  }
  // A weapon goes: shot off, or gone with the part it stood on.
  protected loseWeapon(n: BNode, shot: boolean): void {
    if (!n.alive) return;
    const w = this.w;
    n.hp = 0; n.alive = false; n.targetable = false; n.mesh.visible = false; if (n.stub) n.stub.visible = true;
    if (w.lockTarget === n) { w.lockTarget = null; w.locked = false; w.lockProgress = 0; }
    this.lost++;
    if (!shot) return;
    w.particles.explosion(n.pos.x, n.pos.y, n.pos.z, 12, n.cols.length ? n.cols : this.colours);
    w.audio.explosion(true, n.pos);
    if (w.flight.pos.distanceTo(n.pos) < 700) w.shake(0.6);
    w.stats.score += 200; w.fight.parts++; w.fx.impact(n.pos.x, n.pos.y, n.pos.z);
    w.say(n.name + ' DESTROYED', C.amber, 2);
    this.onWeaponDown(n);
  }
  protected onWeaponDown(_n: BNode): void { /* subclass */ }
  private bump(dmg: number): void { if ((this.state === 'turrets' || this.state === 'core') && this.stag.add(dmg)) this.stun('STAGGERED'); }
  // It reels: every attack stops, and for a few seconds its core lies open.
  private stun(title: string): void {
    const w = this.w, c = this.core.pos, core = this.state === 'core';
    for (const b of this.beams) b.on = 0;
    this.sweeps.length = 0; this.pat.clear();
    if (w.playerAlive) w.banner(title, core ? 'ITS CORE TAKES HALF AS MUCH AGAIN' : 'ITS CORE IS OPEN: HIT IT NOW', 2.6);
    w.audio.explosion(true, c); w.audio.servo(c); w.shake(0.8);
    for (let i = 0; i < 16; i++) { const d = this.dims; this.wp(rand(-d.x, d.x) * 0.7, rand(d.y * 0.3, d.y * 1.6), rand(-d.z, d.z) * 0.7); w.particles.sparks(v1.x, v1.y, v1.z, C.cyan, 5, 70); }
    this.tSig = Math.max(this.tSig, 4);
  }
  struck(dmg: number, _from: THREE.Vector3): void {
    if (this.state === 'turrets') {
      const live = this.nodes.filter((n) => n.alive && n.targetable);
      for (const n of live) this.hitNode(n, (dmg * 1.2) / live.length, n.pos);
    } else if (this.state === 'core') this.hitCore(dmg, this.core.pos);
    else return;
    if (!this.stag.on && (this.state === 'turrets' || this.state === 'core')) { this.stag.trip(); this.stun('STAGGERED'); }
  }
  // A set-piece attack is announced: its name and the way out on the HUD, and a point that glows while
  // it charges. Shoot the point out before it finishes and the attack never comes.
  protected tell(name: string, hint: string, src: (out: THREE.Vector3) => void, dur: number, col: number, fire: () => void): void {
    if (this.w.playerAlive) this.w.say(name + '  ' + hint, C.red, dur + 1);
    this.pat.charge(name, src, dur, 34, col, fire);
  }
  // The set piece for this phase of the fight: `stage` is the guard stage, or -1 once the core is open.
  protected signature(_stage: number): void { /* subclass */ }

  private hitCore(dmg: number, at: THREE.Vector3): void {
    const early = this.state === 'turrets' && this.stag.on; // staggered while its guards still stand
    if (this.state !== 'core' && !early) return;
    const w = this.w;
    if (this.lastT > 0) { w.particles.sparks(at.x, at.y, at.z, C.steel, 3, 30); return; } // shedding its armour: nothing gets through for a moment
    if (early) dmg = Math.min(dmg, this.core.hp - this.core.maxHp * 0.5); // that way the core can be brought to half, no lower
    else if (this.stag.on) dmg *= 1.5;
    if (dmg <= 0) { w.particles.sparks(at.x, at.y, at.z, C.steel, 3, 30); return; }
    this.core.hp -= dmg; this.flash = 1;
    if (!early) this.bump(dmg);
    w.particles.sparks(at.x, at.y, at.z, C.yellow, 5, 40);
    w.audio.hit(at);
    if (this.core.hp <= 0) {
      this.core.hp = 0; this.core.alive = false; this.core.targetable = false;
      this.state = 'dying'; this.t = DIE; this.boomT = 0;
      for (const b of this.beams) b.on = 0; this.pat.clear(); this.sweeps.length = 0; this.stag.reset();
      for (const n of this.weapons) n.targetable = false;
      for (const m of this.minor) if (m.alive) this.popMine(m, false);
      this.roar(1.2);
      w.fx.slowT = 1.1; w.fx.impact(this.origin.x, this.origin.y + 40, this.origin.z, true);
      w.onBossDying();
    }
  }

  // True when the boss is ahead of the ship and in range: it only ever fires at a pilot who can
  // see the shot coming.
  protected get seen(): boolean {
    const fl = this.w.flight; v3.copy(this.core.pos).sub(fl.pos);
    const d = v3.length();
    return d < 1000 && d > 60 && v3.dot(fl.heading) > d * 0.2;
  }

  // ---- attacks every boss can call on ----------------------------------------------------------
  // One slow heavy shot at where the ship is heading.
  protected aimed(from: THREE.Vector3, speed: number, dmg: number, col: number, len = 5, wid = 3, lead = 0.7): void {
    const w = this.w, d = from.distanceTo(w.flight.pos);
    v2.copy(w.flight.pos).addScaledVector(w.flight.vel, (d / speed) * lead).sub(from).normalize();
    w.spawnBolt(from.x, from.y, from.z, v2, speed, dmg, 1, col, len, wid);
    w.audio.enemyLaser(from);
  }
  // A fan of bolts, spread across.
  protected fan(from: THREE.Vector3, n: number, stepDeg: number, speed: number, dmg: number, col: number, len = 6, wid = 1.6): void {
    const w = this.w, d = from.distanceTo(w.flight.pos);
    v2.copy(w.flight.pos).addScaledVector(w.flight.vel, (d / speed) * 0.7).sub(from).normalize();
    const fx = from.x, fy = from.y, fz = from.z;
    for (let i = 0; i < n; i++) {
      v3.copy(v2).applyQuaternion(tq.setFromAxisAngle(UP, (i - (n - 1) / 2) * stepDeg * D2R));
      w.spawnBolt(fx + v3.x * 10, fy + v3.y * 10, fz + v3.z * 10, v3, speed, dmg, 1, col, len, wid);
    }
    w.audio.enemyLaser(from); w.audio.explosion(false, from);
  }
  // A stream of bolts swung from one side of the ship to the other: fly over or under it.
  protected sweep(src: (out: THREE.Vector3) => void, dur: number, widthDeg: number, speed: number, dmg: number, col: number): void {
    const w = this.w; src(v1);
    const dx = w.flight.pos.x - v1.x, dz = w.flight.pos.z - v1.z, a = Math.atan2(dx, dz), side = Math.random() < 0.5 ? 1 : -1;
    const pitch = Math.atan2(w.flight.pos.y - v1.y, Math.hypot(dx, dz));
    this.sweeps.push({ t: 0, dur, a0: a - side * widthDeg * D2R / 2, a1: a + side * widthDeg * D2R / 2, pitch, next: 0, src, speed, dmg, col });
    w.audio.breath(v1);
  }
  // A beam: a thin line first, then the real thing along it.
  protected addBeam(src: (out: THREE.Vector3) => void): Beam {
    const b: Beam = { on: 0, t: 0, warn: 1.4, fire: 0.8, track: 0.9, from: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), len: 900, wid: 5, dmg: 20, col: C.red, hit: false, src };
    this.beams.push(b); return b;
  }
  protected fireBeam(b: Beam, warn: number, fire: number, track: number, dmg: number, col: number, wid = 5): void {
    if (b.on) return;
    b.on = 1; b.t = 0; b.warn = warn; b.fire = fire; b.track = track; b.dmg = dmg; b.col = col; b.wid = wid; b.hit = false;
    b.src(b.from); b.dir.copy(this.w.flight.pos).sub(b.from).normalize();
    // the muzzle glows while it charges: shoot it out and the beam never comes
    b.ch = this.pat.charge('BEAM CHARGING', b.src, warn, 34, col, () => {}, () => { b.on = 0; });
  }
  // The ground breaks open at (x, z).
  protected erupt(x: number, z: number, r: number, warn: number, dur: number, h: number, dmg: number, cA: number, cB: number): void { this.pat.erupt(x, z, r, warn, dur, h, dmg, cA, cB); }
  // A mine set drifting round the boss at radius `rad`, height `y` (world units above the origin).
  protected mine(model: () => VoxModel, name: string, a: number, rad: number, y: number, hp: number, life: number, spin: number): void {
    if (!this.mineGeo) this.mineGeo = model().geometry(1);
    let m = this.minor.find((q) => !q.alive);
    if (!m) {
      if (this.minor.length >= 10) return;
      const mesh = new THREE.Mesh(this.mineGeo, this.mineMat); this.field.add(mesh);
      const self = this;
      const mm: Mine = {
        pos: new THREE.Vector3(), vel: new THREE.Vector3(), radius: 9, hp, maxHp: hp, alive: false, targetable: false, name, mesh, a, rad, y, life, w: spin,
        hit(dmg: number) { if (!mm.alive) return; mm.hp -= dmg; if (mm.hp <= 0) self.popMine(mm, true); },
      };
      this.minor.push(mm); m = mm;
    }
    Object.assign(m, { hp, maxHp: hp, alive: true, targetable: true, a, rad, y, life, w: spin, name });
    m.mesh.visible = true; m.mesh.scale.setScalar(0.1);
  }
  private popMine(m: Mine, shot: boolean): void {
    m.alive = false; m.targetable = false; m.mesh.visible = false;
    const w = this.w;
    w.particles.explosion(m.pos.x, m.pos.y, m.pos.z, 5, this.mineCols);
    w.audio.explosion(false, m.pos);
    if (shot) w.stats.score += 20;
    if (w.lockTarget === m) { w.lockTarget = null; w.locked = false; w.lockProgress = 0; }
  }
  protected mineCols: number[] = [C.pale, C.steel];

  private attacks(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos, alive = w.playerAlive && !w.cine;
    // a pilot who has turned away is not fired on: a beam or a sweep already under way is cut short
    const seen = this.seen;
    if (!seen) this.sweeps.length = 0;
    for (const b of this.beams) {
      if (!b.on) continue;
      if (!seen) { b.on = 0; continue; }
      b.t += dt; b.src(b.from);
      if (b.on === 1) {
        if (b.t < b.track) { v2.copy(P).sub(b.from).normalize(); b.dir.lerp(v2, ease(dt, 0.2)).normalize(); }
        if (b.t >= b.warn) { b.on = 2; b.t = 0; b.len = w.arena.ray(b.from, b.dir, 900, 150); w.audio.enemyLaser(b.from); w.audio.breath(b.from); w.shake(0.4); } // cover stops it, once or twice
      } else {
        if (alive && !b.hit && !fl.deflecting && lineDist(P, b.from, b.dir, b.len) < b.wid * 0.5 + 4) { b.hit = true; w.damagePlayer(b.dmg, b.from); w.particles.sparks(P.x, P.y, P.z, b.col, 10, 60); }
        if (b.t >= b.fire) b.on = 0;
      }
    }
    this.pat.update(dt, seen, alive);
    for (let i = this.sweeps.length - 1; i >= 0; i--) {
      const s = this.sweeps[i];
      s.t += dt; s.next -= dt;
      if (s.t > 0.5 && s.next <= 0) { // half a second of noise first, then the stream
        s.next = 0.085;
        const k = clamp((s.t - 0.5) / s.dur, 0, 1), a = s.a0 + (s.a1 - s.a0) * k;
        s.src(v1);
        v2.set(Math.sin(a) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(a) * Math.cos(s.pitch));
        w.spawnBolt(v1.x, v1.y, v1.z, v2, s.speed, s.dmg, 1, s.col, 7, 2.6);
      }
      if (s.t > s.dur + 0.5) this.sweeps.splice(i, 1);
    }
    for (const m of this.minor) {
      if (!m.alive) continue;
      m.life -= dt; m.a += m.w * dt;
      const grow = Math.min(1, m.mesh.scale.x + dt * 1.5); m.mesh.scale.setScalar(grow);
      m.pos.set(this.origin.x + Math.sin(m.a) * m.rad, this.origin.y + m.y + Math.sin(this.time * 0.9 + m.a * 3) * 8, this.origin.z + Math.cos(m.a) * m.rad);
      m.mesh.position.copy(m.pos); m.mesh.rotation.y += dt * 1.3; m.mesh.rotation.x += dt * 0.7;
      if (m.life <= 0) { this.popMine(m, false); continue; }
      if (alive && P.distanceTo(m.pos) < m.radius + 4) { this.popMine(m, false); w.damagePlayer(10, m.pos); }
    }
  }

  // Lines for beams (between the bolt renderer's begin and end).
  draw(R: BoltRenderer): void {
    for (const b of this.beams) {
      if (!b.on) continue;
      const cx = b.from.x + b.dir.x * b.len / 2, cy = b.from.y + b.dir.y * b.len / 2, cz = b.from.z + b.dir.z * b.len / 2;
      if (b.on === 1) {
        const k = b.t / b.warn;
        if (Math.sin(b.t * (16 + k * 50)) > -0.3) R.add(cx, cy, cz, b.dir, b.len, 0.4 + k * 0.7, k > 0.65 ? b.col : C.darkred);
        const g = 3 + k * 8; R.add(b.from.x, b.from.y, b.from.z, b.dir, g, g, b.col); R.add(b.from.x, b.from.y, b.from.z, b.dir, g * 0.5, g * 0.5, C.pale);
        this.w.fx.light(b.from.x, b.from.y, b.from.z, b.col, 60 + k * 60, 0, 0.9);
      } else {
        const k = 1 - b.t / b.fire, wd = b.wid * (0.6 + 0.4 * k);
        R.add(cx, cy, cz, b.dir, b.len, wd, b.col); R.add(cx, cy, cz, b.dir, b.len, wd * 0.4, C.pale);
        const P = this.w.flight.pos, q = clamp(v3.copy(P).sub(b.from).dot(b.dir), 0, b.len);
        this.w.fx.light(b.from.x + b.dir.x * q, b.from.y + b.dir.y * q, b.from.z + b.dir.z * q, b.col, 110, 0, 1.2);
      }
    }
    this.pat.draw(R);
    this.drawMore(R);
  }
  protected drawMore(_R: BoltRenderer): void { /* subclass */ }

  // ---- per frame ---------------------------------------------------------------------------------
  update(dt: number): void {
    const w = this.w, P = w.flight.pos;
    this.time += dt;
    this.place();
    this.flash = Math.max(0, this.flash - dt * 7);
    this.mk.update(dt, this.state === 'turrets' ? this.nodes.filter((n) => n.alive && n.targetable) : []);
    for (const n of this.nodes) {
      n.flash = Math.max(0, n.flash - dt * 7);
      const open = n === this.mk.cur && n.alive, hot = n.alive && n.flash > 0.25;
      // the open one glows amber, and any of them flashes white when hit
      n.mat.uniforms.uFlash.value = hot ? 1 : open ? 0.3 + Math.sin(this.time * 9) * 0.16 : 0;
      (n.mat.uniforms.uFlashCol.value as THREE.Color).setHex(hot || !open ? 0xffffff : C.amber);
    }
    this.lastT = Math.max(0, this.lastT - dt);
    const fighting = this.state === 'turrets' || this.state === 'core';
    for (const n of this.weapons) { n.targetable = n.alive && fighting; n.flash = Math.max(0, n.flash - dt * 7); n.mat.uniforms.uFlash.value = n.alive && n.flash > 0.25 ? 1 : 0; }
    // stagger: while it lasts the lamps flicker, the hull runs blue, and with its guards still up the cover drops off the core
    const was = this.stag.on; this.stag.update(dt);
    const stun = this.stag.on;
    if (stun || was) {
      this.lights(!stun || Math.sin(this.time * 31) > -0.3);
      if (this.state !== 'dying' && this.state !== 'dead') { this.hullMat.uniforms.uFlash.value = stun ? 0.2 + Math.sin(this.time * 20) * 0.12 : 0; (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(stun ? C.cyan : 0xffffff); }
      if (stun && Math.random() < dt * 22) { const d = this.dims; this.wp(rand(-d.x, d.x) * 0.7, rand(d.y * 0.3, d.y * 1.6), rand(-d.z, d.z) * 0.7); w.particles.sparks(v1.x, v1.y, v1.z, C.cyan, 3, 50); }
    }
    if (this.state === 'turrets') {
      const k = stun ? Math.min(1, (this.stag.dur - this.stag.t) / 0.4, this.stag.t / 0.5) : 0;
      if (this.cover) this.cover.position.y = -this.coverDrop * k;
      this.core.targetable = stun;
    }
    this.coreMat.uniforms.uFlash.value = this.flash > 0.25 && this.state !== 'dying' ? 1 : this.coreMat.uniforms.uFlash.value * (this.state === 'dying' ? 1 : 0);
    if (this.state !== 'dying') this.coreMesh.scale.setScalar(1 + Math.sin(this.time * 6) * 0.06 + (this.rage ? 0.12 + Math.sin(this.time * 17) * 0.06 : 0));
    this.coreMesh.rotation.y += dt * (this.state === 'core' ? (this.rage ? 3.4 : 1.6) : 0.4);
    if (this.rage && this.state === 'core') {
      this.hullMat.uniforms.uFlash.value = 0.24 + Math.sin(this.time * 7) * 0.09;
      (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(this.rageCol);
    }
    const dist = P.distanceTo(this.core.pos);
    this.dress(dt, dist);
    this.animate(dt, dist);
    this.attacks(dt);
    switch (this.state) {
      case 'dormant':
        if (!w.rails && !w.cine && w.encounterActive(5)) this.begin();
        break;
      case 'turrets':
        if (w.playerAlive && !stun) { if (!this.quiet) this.fight(dt, dist, false); this.setPiece(dt); }
        break;
      case 'opening':
        this.t -= dt;
        if (this.cover) this.cover.position.y = -this.coverDrop * (1 - Math.max(0, this.t) / 1.8);
        if (Math.random() < dt * 14) { const c = this.coreMesh.position; this.wp(c.x + rand(-14, 14), c.y + rand(-10, 14), c.z + rand(-14, 14)); w.particles.sparks(v1.x, v1.y, v1.z, C.orange, 3, 30); }
        if (this.t <= 0) {
          this.state = 'core'; this.core.targetable = true; if (this.cover) this.cover.visible = false; this.tSig = 5;
          if (this.openRadio) w.radio('core', w.def.villain, this.openRadio, 4);
          w.arenaWave(2, this.escorts[1]);
          this.onCore();
        }
        break;
      case 'core': {
        const f = this.core.hp / this.core.maxHp;
        if (!this.rage && f < 0.35) {
          this.rage = true; this.roar(1.5); w.audio.bossWarning();
          w.banner(this.rageText[0], this.rageText[1], 3.2);
          if (this.rageRadio) w.radio('rage', w.def.villain, this.rageRadio, 4);
          this.onRage();
          w.arenaWave(3);
        }
        if (!this.last && f < 0.15 && f > 0) this.lastStand();
        if (w.playerAlive && !stun) { if (!this.quiet) this.fight(dt, dist, true); this.setPiece(dt); }
        break;
      }
      case 'dying': this.die(dt); break;
      case 'dead':
        // the wreck burns
        if (this.wreckSmoke && Math.random() < dt * 9 && dist < 1500) { const d = this.dims; this.wp(rand(-d.x, d.x) * 0.6, rand(d.y * 0.4, d.y * 1.4), rand(-d.z, d.z) * 0.6); w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(2, 10), vy: rand(16, 30), vz: rand(-3, 3), life: rand(1.8, 2.8), s0: 6, s1: 15, c0: C.shadow, c1: C.smoke, a0: 0.8, a1: 0.05 }); }
        break;
    }
  }
  // The set piece comes round every so often, when nothing else big is under way and the pilot can see it coming.
  private setPiece(dt: number): void {
    if (!this.seen) return;
    this.tSig -= dt;
    if (this.tSig > 0 || this.pat.busy || this.beams.some((b) => b.on) || this.w.arena.live) return;
    this.tSig = (this.last ? 6 : this.rage ? 9 : 12) * this.wk / FIRE.pace; // 0.27: the set pieces keep the pace they had; only the everyday fire comes oftener
    this.signature(this.state === 'core' ? -1 : this.stage);
  }
  // 0.20 (B9): the last stand. What weapons it has left fall away, nothing gets through for a moment,
  // and then its set pieces come twice as often; it is easier to stagger, so the end can be forced.
  private lastStand(): void {
    const w = this.w, d = this.dims;
    this.last = true; this.lastT = 1.3; this.stag.need = 110; this.tSig = Math.min(this.tSig, 2.5);
    for (const n of this.weapons) if (n.alive) { w.particles.explosion(n.pos.x, n.pos.y, n.pos.z, 10, n.cols.length ? n.cols : this.colours); this.loseWeapon(n, false); }
    for (let k = 0; k < 18; k++) { this.wp(rand(-d.x, d.x) * 0.8, rand(d.y * 0.3, d.y * 1.7), rand(-d.z, d.z) * 0.8); w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-90, 90), vy: rand(10, 100), vz: rand(-90, 90), life: rand(1.2, 2.2), s0: rand(4, 8), s1: 2.5, c0: this.colours[k % this.colours.length], grav: 120, drag: 0.3, spin: rand(-6, 6) }); }
    for (const b of this.beams) b.on = 0; this.sweeps.length = 0;
    if (w.playerAlive) w.banner(this.lastText[0], this.lastText[1], 3);
    w.audio.bossWarning(); this.roar(1.6); w.shake(1); w.audio.explosion(true, this.core.pos);
    this.onLast();
  }
  protected onLast(): void { /* subclass */ }
  // What it does while the fight is on. `core` is false while its guards still stand.
  protected abstract fight(dt: number, dist: number, core: boolean): void;
  protected animate(_dt: number, _dist: number): void { /* moving parts */ }
  protected onCore(): void { /* subclass */ }
  protected onRage(): void { /* subclass */ }
  protected onDead(): void { /* subclass */ }
  // 0.21 (M10): a death of its own. `dying` runs every frame of it (e seconds in, `at(x)` true on the frame
  // x is passed); `boom` is one of the blasts that walk across it; `finale` is what is thrown up at the end.
  protected wreckSmoke = true; protected deathBlast = true;
  protected dying(_e: number, _dt: number, _at: (x: number) => boolean): void { /* subclass */ }
  protected boom(_e: number): void {
    const w = this.w, d = this.dims;
    this.wp(rand(-d.x, d.x) * 0.8, rand(d.y * 0.2, d.y * 1.7), rand(-d.z, d.z) * 0.8);
    w.particles.explosion(v1.x, v1.y, v1.z, rand(8, 15), this.colours);
    w.audio.explosion(Math.random() < 0.3, v1); w.shake(0.35);
  }
  protected finale(): void {
    const w = this.w, o = this.origin, d = this.dims;
    for (let i = 0; i < 14; i++) { this.wp(rand(-d.x, d.x), rand(d.y * 0.2, d.y * 1.8), rand(-d.z, d.z)); w.particles.explosion(v1.x, v1.y, v1.z, rand(22, 32), this.colours); }
    const gy = w.ground(o.x, o.z) + 3;
    for (let i = 0; i < 44; i++) { const an = (i / 44) * Math.PI * 2; w.particles.spawn({ x: o.x + Math.cos(an) * 60, y: gy, z: o.z + Math.sin(an) * 60, vx: Math.cos(an) * 250, vy: rand(4, 18), vz: Math.sin(an) * 250, life: 1.3, s0: 9, s1: 22, c0: C.pale, c1: w.def.theme.dust[1], a0: 0.95, a1: 0.03, drag: 1.1 }); }
    for (let i = 0; i < 50; i++) { this.wp(rand(-d.x, d.x) * 0.7, rand(d.y * 0.4, d.y * 1.6), rand(-d.z, d.z) * 0.7); w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vx: rand(-130, 130), vy: rand(80, 260), vz: rand(-130, 130), life: rand(1.6, 2.8), s0: rand(3, 9), s1: 2, c0: this.colours[i % this.colours.length], grav: 120, drag: 0.2 }); }
  }

  // Death: explosions walk across it, the core runs away, and the whole thing goes up.
  private die(dt: number): void {
    const w = this.w, e0 = DIE - this.t;
    this.t -= dt; this.boomT -= dt;
    const e = DIE - this.t, at = (x: number) => e >= x && e0 < x;
    this.kd = clamp(e / DIE, 0, 1);
    if (this.boomT <= 0) { this.boomT = e < 3.2 ? 0.16 : 0.3; this.boom(e); }
    if (at(1.6)) { this.lights(Math.random() < 0.5); w.audio.explosion(true); w.shake(0.9); }
    if (at(3.0)) this.lights(false);
    if (at(3.3) || at(4.3)) w.audio.charge();
    if (e > 3.2) {
      const k = clamp((e - 3.2) / (DIE - 3.2), 0, 1);
      if (this.runaway) this.coreMesh.scale.setScalar(1 + k * 1.1 + Math.sin(e * 40) * 0.1 * k);
      this.coreMat.uniforms.uFlash.value = Math.sin(e * (20 + k * 50)) > 0 ? k : 0;
      this.hullMat.uniforms.uFlash.value = Math.sin(e * (16 + k * 44)) > 0.3 ? 0.1 + k * 0.5 : 0.04;
      (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(k > 0.6 ? C.pale : C.amber);
    }
    this.dying(e, dt, at);
    if (this.t > 0) return;
    this.state = 'dead'; this.rage = false; this.kd = 1;
    this.finale();
    for (const p of this.plates) if (!p.gone) this.shed(p, false); // what armour it had left goes with it
    this.lights(false);
    if (this.deathBlast) { w.audio.explosion(true); w.audio.bomb(); } w.audio.slam(); w.shake(this.deathBlast ? 2.4 : 1.4); w.flashT = 1;
    w.fx.slowT = 2.2; w.fx.impact(this.origin.x, this.origin.y + 40, this.origin.z, true);
    this.coreMesh.visible = false; this.coreMat.uniforms.uFlash.value = 0;
    this.hullMat.uniforms.uFlash.value = 0.62;
    (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.navy);
    for (const n of this.nodes) { n.mesh.visible = false; if (n.stub) n.stub.visible = true; }
    for (const n of this.weapons) { n.alive = false; n.targetable = false; n.mesh.visible = false; if (n.stub) n.stub.visible = true; }
    for (const en of w.enemies) if (en.alive && en.enc === 5) en.hit(9999, en.pos);
    this.onDead();
    w.onBossDestroyed();
  }
}
