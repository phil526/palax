import * as THREE from 'three';
import { ARENA, ENEMY, EnemyStats, LEADER } from '../config';
import { C, V } from '../palette';
import { PHASE_SCALE, SCYTHE_SCALE, phaseHunter, scythe } from '../entities/factions';
import type { BoltRenderer } from '../render/effects';
import { DRONE_SCALE, GUNSHIP_SCALE, RAZOR_SCALE, SANDSTING_SCALE, SHIELDER_SCALE, SKIFF_SCALE, TURRET_SCALE, gunship, hunterDrone, razorwing, sandSkiff, sandsting, shieldDrone, turretBase, turretHead } from '../entities/models';
import { voxMaterial } from '../render/materials';
import { VoxModel } from '../render/voxel';
import { D2R, Target, clamp, ease, faceAlong, rand, turnToward } from './types';
import { FEEL, FIRE, MOVE } from '../config';
import { ROOM } from '../level/far';
import type { RailPoint } from './flight';
import type { World } from './world';

import type { EnemyKind } from '../level/level';
export type { EnemyKind };

// Finite-state machine names used by the fighters and drones.
export type EState = 'idle' | 'approach' | 'attack' | 'evade' | 'reposition' | 'tail' | 'enter' | 'turn' | 'swarm' | 'leave' | 'destroyed';
// How an enemy arrives on the rails: over the canyon rim from one side, down from above, up from the floor, or along the ground.
// 0.26: 'arc' circles in to its place from far out in any direction (EntryHow says from where).
export type Entry = 'side' | 'top' | 'rise' | 'ground' | 'arc';
// An 'arc' entry: the direction it comes from in the picture (radians: 0 from the right, a quarter turn from above),
// how far round its place it circles on the way in (radians, either way), and how far ahead it starts, as a share of
// the distance it will hold. That share is never above 1: it never starts beyond its place and comes back at the ship.
export interface EntryHow { a: number; sweep: number; near: number }

type Build = () => VoxModel;
const geoCache = new Map<string, { geo: THREE.BufferGeometry; colours: number[] }>();
function geo(key: string, build: Build, scale: number) {
  let g = geoCache.get(key);
  if (!g) { const m = build(); g = { geo: m.geometry(scale), colours: m.colours() }; geoCache.set(key, g); }
  return g;
}
// The same model after taking damage: the outer part of one wing (or one side) is gone and plates
// are scorched; at the second stage more is missing on both sides.
export function damaged(m: VoxModel, stage: number): VoxModel {
  const o = new VoxModel();
  let maxX = 0; for (const b of m.boxes) maxX = Math.max(maxX, Math.abs(b.x) + b.w / 2);
  m.boxes.forEach((b, i) => {
    const h = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
    if (b.x - b.w / 2 > maxX * (stage > 1 ? 0.4 : 0.58)) return;
    if (stage > 1 && b.x + b.w / 2 < -maxX * 0.72) return;
    let col = b.col, emi = b.emi;
    if (!b.emi && h < (stage > 1 ? 0.36 : 0.18)) col = h < 0.09 ? C.shadow : C.smoke; // scorched
    else if (b.emi && stage > 1 && h < 0.5) { col = C.shadow; emi = false; } // lamps out
    o.boxes.push({ ...b, col, emi });
  });
  return o;
}

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), des = new THREE.Vector3();
const muzzle = new THREE.Vector3(), carry = new THREE.Vector3(); // shoot() keeps its own, as callers pass the shared ones in
const UP = new THREE.Vector3(0, 1, 0);
const RISE = 1.6, RISE_DEPTH = 26; // an arena turret coming up out of the floor: seconds, and how deep it starts

export class Enemy implements Target {
  stats: EnemyStats;
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  fwd = new THREE.Vector3(0, 0, -1);
  goal = new THREE.Vector3();
  breakVec = new THREE.Vector3();
  offset = new THREE.Vector2();
  radius: number; hp: number; maxHp: number; name: string;
  alive = true; targetable = true; escaped = false;
  state: EState = 'idle';
  prevState: EState = 'approach';
  t = 0; fireT = rand(0.3, 1.2); burst = 0; missileT = rand(5, 11);
  flash = 0; bank = 0; spin = 0;
  group = new THREE.Group();
  mat: THREE.ShaderMaterial;
  head: THREE.Mesh | null = null;
  headDir = new THREE.Vector3(0, 0, -1);
  colours: number[];
  flyby = false;
  private retreatT = 0;
  slot = 0; slots = 1;
  dk = 1; // how far the station has closed up to stay on screen round a bend
  holdZ = -1e9; // on the rails an enemy never comes back along the route past this point
  settled = false;
  zone: { z0: number; z1: number } | null = null;
  hunt: { pos: THREE.Vector3; alive: boolean } | null = null; // on the rails: the friendly ship it is chasing instead of the player
  ward: Enemy | null = null; // shield drone: the enemy it protects
  shieldedBy: Enemy | null = null; // and the other way round
  shieldFlash = 0;
  private dustT = 0; private gy = -1e9;
  barrel = 1;
  // on the rails: a place in the formation ahead of the player
  ahead = 0; // distance ahead of the player along the rail; it never shrinks quickly
  entry: Entry = 'side'; eSide = 1; enterT = 0;
  inA = 0; inSweep = 0; inNear = 0.52; // 0.26: an 'arc' entry (EntryHow)
  private syT = 0; private moveT = 0; moves = 0; // 0.26: a fighter changes places now and then (moves: how often it has)
  sx = 0; sy = 0; row = 0; slotI = -1; // slot: fraction of the window to the right, units above the rail, extra distance
  face = 0; // 0 flying away from the player, 1 turned round to face them
  pose = 0; // attack posture, 0..1
  vol = 0; // shots left in the volley it is firing
  private slide = 0; private fresh = true; private last = new THREE.Vector3();
  size = 1; // drawn and hit this much bigger than the model (formation enemies sit a long way off)
  // damage states: 0 whole, 1 smoking with a piece gone, 2 burning
  stage = 0; private smokeT = 0;
  private body: THREE.Mesh; private gk: string; private gb: Build; private gs: number;
  // after the killing shot some go down as a burning wreck before they blow up
  wreck = 0; private wt = 0; private wSide = 1;
  // Scythe: 0 waiting, 1 charging (a thin red line shows where the beam will go), 2 firing
  beamS = 0; beamT = 0; private beamHit = false; private sxT = 0;
  aim = new THREE.Vector3(); private emit = new THREE.Vector3();
  // Phase Hunter: 0 in view, 1 fading out, 2 gone, 3 fading in. While cloaked nothing can hit or lock it.
  cloakS = 0; cloakT = 0; cloaked = false; private shots = 0;
  private shotCol: number | null = null; // a faction's own colour of fire

  // A turret that belongs to something bigger wears that thing's colours: the same shapes, drawn by other builders.
  reskin(key: string, base: Build, head: Build): void {
    if (this.kind !== 'turret' || !this.head) return;
    const b = geo(key + 'b', base, TURRET_SCALE), h = geo(key + 'h', head, TURRET_SCALE);
    (this.group.children[0] as THREE.Mesh).geometry = b.geo; this.head.geometry = h.geo;
    this.colours = h.colours; this.gk = key + 'h'; this.gb = head;
  }
  constructor(public kind: EnemyKind, public enc: number, private w: World) {
    const sk = w.def.skins[kind];
    this.stats = sk ? { ...ENEMY[kind], name: sk.name } : ENEMY[kind];
    this.hp = this.maxHp = this.stats.hp; this.radius = this.stats.radius; this.name = this.stats.name;
    this.mat = voxMaterial({ ink: true });
    this.shotCol = sk?.shot ?? (kind === 'phase' ? V.violetHi : null);
    if (kind === 'turret') {
      const b = geo(sk ? sk.key + 'b' : 'tb', sk ? sk.build : turretBase, TURRET_SCALE), h = geo(sk ? sk.key + 'h' : 'th', sk?.head ?? turretHead, TURRET_SCALE);
      this.group.add(new THREE.Mesh(b.geo, this.mat));
      this.head = new THREE.Mesh(h.geo, this.mat);
      this.head.position.y = 4 * TURRET_SCALE;
      this.group.add(this.head);
      this.colours = h.colours;
      this.body = this.head; this.gk = sk ? sk.key + 'h' : 'th'; this.gb = sk?.head ?? turretHead; this.gs = TURRET_SCALE;
    } else {
      const [key, build, scale]: [string, Build, number] = sk ? [sk.key, sk.build, sk.scale] : kind === 'razorwing' ? ['rz', razorwing, RAZOR_SCALE] : kind === 'sandsting' ? ['ss', sandsting, SANDSTING_SCALE]
        : kind === 'gunship' ? ['gs', gunship, GUNSHIP_SCALE] : kind === 'shielder' ? ['sh', shieldDrone, SHIELDER_SCALE]
        : kind === 'skiff' ? ['sk', sandSkiff, SKIFF_SCALE] : kind === 'scythe' ? ['sc', scythe, SCYTHE_SCALE] : kind === 'phase' ? ['ph', phaseHunter, PHASE_SCALE] : ['dr', hunterDrone, DRONE_SCALE];
      const g = geo(key, build, scale);
      this.body = new THREE.Mesh(g.geo, this.mat);
      this.group.add(this.body);
      this.colours = g.colours;
      this.gk = key; this.gb = build; this.gs = scale;
    }
  }

  // Pieces come off as the armour goes: at 60% and again at 30%.
  private wear(): void {
    const f = this.hp / this.maxHp, st = f < 0.3 ? 2 : f < 0.6 ? 1 : 0;
    if (st <= this.stage) return;
    this.stage = st;
    if (!this.body.userData.castArmour) this.body.geometry = geo(this.gk + st, () => damaged(this.gb(), st), this.gs).geo;
    const P = this.w.particles, p = this.pos, r = this.radius;
    for (let i = 0; i < 5 + st * 2; i++) {
      P.spawn({ x: p.x + rand(-r, r) * 0.6, y: p.y + rand(-r, r) * 0.4, z: p.z + rand(-r, r) * 0.6, vx: this.vel.x * 0.7 + rand(-34, 34), vy: this.vel.y * 0.7 + rand(-6, 30), vz: this.vel.z * 0.7 + rand(-34, 34), life: rand(0.8, 1.5), s0: rand(0.9, 1.3 + r * 0.16), s1: 0.5, c0: this.colours[i % this.colours.length], grav: 60, drag: 0.5, spin: rand(4, 13) });
    }
    P.spawn({ x: p.x, y: p.y, z: p.z, vx: this.vel.x, vy: this.vel.y, vz: this.vel.z, life: 0.1, s0: r * 0.9, s1: r * 1.5, c0: C.pale, c1: C.orange });
    this.w.fx.light(p.x, p.y, p.z, C.orange, 40 + r * 2, 0.18, 1);
  }

  // Smoke from a damaged machine; fire as well once it is nearly done for.
  private smoke(dt: number, rate: number, fire: boolean): void {
    this.smokeT += dt * rate;
    const P = this.w.particles, p = this.pos, r = this.radius * 0.35;
    while (this.smokeT > 1) {
      this.smokeT -= 1;
      P.spawn({ x: p.x + rand(-r, r), y: p.y + rand(0, r), z: p.z + rand(-r, r), vx: this.vel.x * 0.55 + rand(-3, 3), vy: this.vel.y * 0.55 + rand(4, 10), vz: this.vel.z * 0.55 + rand(-3, 3), life: rand(0.6, 1.0), s0: 1.1 * this.size, s1: rand(3, 4.4) * this.size, c0: fire ? C.shadow : C.steel, c1: C.smoke, a0: 0.75, a1: 0.04, drag: 0.4 });
      if (fire && Math.random() < 0.5) P.spawn({ x: p.x + rand(-r, r), y: p.y + rand(-r, r), z: p.z + rand(-r, r), vx: this.vel.x * 0.8, vy: this.vel.y * 0.8 + rand(2, 8), vz: this.vel.z * 0.8, life: rand(0.15, 0.3), s0: 1.5 * this.size, s1: 0.5, c0: C.yellow, c1: C.magma });
    }
  }

  // Centre used for hits and lock-on.
  place(x: number, y: number, z: number): this {
    this.pos.set(x, y, z); this.holdZ = z;
    if (this.kind === 'turret') { this.group.position.set(x, y, z); this.pos.y += 6 * TURRET_SCALE; }
    return this;
  }

  setSize(k: number): void { this.size = k; this.radius = this.stats.radius * k; this.group.scale.setScalar(k); }
  // A bigger, tougher guard for the boss arena.
  // 0.22 (C2, a suggestion): the leader of a wave, the rest of its wing, and how long one of the wing
  // is still shaken after its leader went down first: out of formation, holding its fire.
  leader = false; wing: Enemy[] = []; shaken = 0; private shakeDir = 1; private crest: THREE.Mesh | null = null;
  makeLeader(wing: Enemy[]): void {
    this.leader = true; this.wing = wing;
    this.stats = { ...this.stats, score: Math.round(this.stats.score * 1.5), name: this.stats.name + ' LEADER' }; this.name = this.stats.name;
    // a gold crest over its back so that it can be picked out of the formation
    const r = this.stats.radius, m = new VoxModel(); m.box(0, r * 0.95, 0, r * 0.22, r * 0.5, r * 1.1, C.yellow, true, false); m.box(0, r * 1.3, -r * 0.2, r * 0.9, r * 0.2, r * 0.5, C.amber, true, false);
    this.crest = m.mesh(voxMaterial({ unlit: true, fogAmt: 0.4, ink: true }), 1); this.group.add(this.crest);
  }
  shake(sec: number, dir: number): void { this.shaken = sec; this.shakeDir = dir || 1; this.vol = 0; this.fireT = Math.max(this.fireT, sec + rand(0.2, 0.9)); this.beamS = 0; }
  heavy = false;
  makeHeavy(h: { size: number; hp: number; damage: number; fire: number; score: number }): void {
    this.heavy = true;
    this.stats = { ...this.stats, hp: this.stats.hp * h.hp, damage: this.stats.damage * h.damage, fire: this.stats.fire * h.fire, score: this.stats.score * h.score, name: 'HEAVY ' + this.stats.name };
    this.hp = this.maxHp = this.stats.hp; this.name = this.stats.name; this.setSize(h.size);
  }
  // 0.26: a gun in the floor of a stage: it comes up as an arena turret does, and fires a little slower than a gun on a pedestal.
  floor = false;
  floorGun(hp: number, fire: number): void { this.riseFrom(hp); this.floor = true; this.stats = { ...this.stats, fire }; }
  // A turret that comes up out of the arena floor: it holds its fire until it is up.
  rose = false; private riseT = 0; private riseY = 0;
  riseFrom(hp: number): void {
    this.rose = true; this.riseT = RISE; this.riseY = this.group.position.y;
    this.stats = { ...this.stats, hp }; this.hp = this.maxHp = hp; this.fireT = RISE + rand(0.6, 1.4);
    this.group.position.y = this.riseY - RISE_DEPTH; this.targetable = false;
  }

  get shielded(): boolean { return !!this.shieldedBy && this.shieldedBy.alive; }

  hit(dmg: number, at: THREE.Vector3): void {
    if (!this.alive) return;
    if (this.shielded) { this.shieldFlash = 1; this.w.onShieldHit(this, at); return; } // nothing gets through until the shield drone is gone
    if (this.w.combat && this.hp >= this.maxHp * .34 && this.hp - dmg < this.maxHp * .34) this.retreatT = 2.25;
    this.hp -= dmg; this.flash = 1;
    // sparks thrown back toward whoever fired
    v1.copy(at).sub(this.w.flight.pos).normalize();
    // 0.25 (W1): more sparks the harder the hit, and the machine is knocked back for a moment (a look only: where it can be hit does not move)
    this.w.particles.hit(at.x, at.y, at.z, v1.x, v1.y, v1.z, C.orange, clamp(Math.round(3 + dmg * 0.3), 3, 16));
    this.flinch = FEEL.flinch; this.flinchK = clamp(0.35 + dmg / 30, 0.35, 1); this.flinchDir.copy(v1); this.flinchSide = Math.random() < 0.5 ? -1 : 1; this.flinches++;
    if (this.hp <= 0) { this.die(); return; }
    this.wear();
    this.w.audio.hit(this.pos);
    // (0.26: only in free flight. On the rails this state has no meaning, and a razorwing that was hit and lived was left in it:
    // it never fired or moved again.)
    if (this.kind === 'razorwing' && !this.w.rails && this.state !== 'evade' && Math.random() < 0.4) {
      this.prevState = this.state === 'tail' ? 'reposition' : this.state; this.state = 'evade'; this.t = rand(0.6, 1.0);
      this.breakVec.set(rand(-1, 1), rand(-0.2, 0.9), rand(-1, 1)).normalize().multiplyScalar(160);
      this.spin = Math.random() < 0.5 ? 1 : -1;
    }
  }

  die(): void {
    this.alive = false; this.targetable = false; this.state = 'destroyed';
    if (this.crest) this.crest.visible = false;
    const k = this.kind, huge = k === 'gunship';
    this.beamS = 0; this.cloaked = false; this.mat.uniforms.uDither.value = 1;
    // fighters and drones often go down burning; the gunship always does
    const falls = huge || k === 'scythe' || ((k === 'razorwing' || k === 'sandsting' || k === 'drone' || k === 'shielder') && Math.random() < 0.6);
    if (falls) {
      this.wreck = huge ? 2.7 : 1.7; this.wt = 0; this.wSide = Math.random() < 0.5 ? -1 : 1;
      // A stricken fighter loses thrust, even if it was pulling up in an evasive climb.
      if (this.w.combat && !huge) this.vel.y = Math.min(this.vel.y, 24);
      this.ahead = this.pos.z - this.w.flight.pos.z;
      if (this.stage < 2) { this.stage = 2; this.body.geometry = geo(this.gk + 2, () => damaged(this.gb(), 2), this.gs).geo; }
      (this.mat.uniforms.uFlashCol.value as THREE.Color).setHex(C.orange);
      this.w.particles.explosion(this.pos.x, this.pos.y, this.pos.z, huge ? 9 : 5, this.colours, this.vel.x, this.vel.y, this.vel.z);
      this.w.audio.explosion(false, this.pos); this.w.audio.spiral(this.pos);
    } else this.blowUp();
    if (this.ward) { const wd = this.ward; this.ward = null; if (wd.shieldedBy === this) { wd.shieldedBy = null; if (wd.alive) this.w.onShieldDown(wd); } }
    this.w.onEnemyKilled(this);
  }

  private blowUp(): void {
    const k = this.kind, big = k === 'turret' || k === 'scythe', huge = k === 'gunship' || k === 'phase';
    this.wreck = 0;
    this.w.particles.explosion(this.pos.x, this.pos.y, this.pos.z, huge ? 18 : big ? 12 : k === 'drone' ? 9 : 10, this.colours, this.vel.x, this.vel.y, this.vel.z);
    if (huge) {
      for (const s of [-1, 1]) this.w.particles.explosion(this.pos.x + this.fwd.z * s * 12, this.pos.y + 2, this.pos.z - this.fwd.x * s * 12, 10, this.colours, this.vel.x, 20, this.vel.z);
      this.w.onShake(0.9);
    }
    this.w.audio.explosion(huge, this.pos);
    if (k === 'turret' && this.head) this.head.visible = false; else this.group.visible = false;
  }

  // A wreck spirals down trailing fire and blows up when it hits something. On the rails it is
  // carried on ahead of the player the whole way: it never comes back at the ship.
  private updateWreck(dt: number): void {
    const w = this.w, fl = w.flight, big = this.kind === 'gunship';
    this.wreck -= dt; this.wt += dt;
    this.vel.y -= (big ? 42 : 75) * dt;
    const a = this.wt * (big ? 2.4 : 6.5) * this.wSide, amp = big ? 14 : 30;
    this.pos.x += (this.vel.x * 0.35 + Math.cos(a) * amp) * dt;
    this.pos.y += (this.vel.y + Math.sin(a) * amp * 0.5) * dt;
    if (w.rails) { this.ahead += 36 * dt; this.pos.z = fl.pos.z + this.ahead; }
    else { this.vel.x *= 1 - Math.min(1, dt * 0.8); this.vel.z *= 1 - Math.min(1, dt * 0.8); this.pos.z += this.vel.z * dt; }
    this.bank += (big ? 2.6 : 10) * this.wSide * dt;
    v3.set(this.fwd.x, -0.9, this.fwd.z).normalize(); turnToward(this.fwd, v3, (big ? 30 : 80) * D2R * dt);
    this.group.position.copy(this.pos);
    faceAlong(this.group.quaternion, this.fwd, this.bank);
    this.mat.uniforms.uFlash.value = Math.sin(this.wt * 46) > 0.4 ? 0.55 : 0;
    this.smoke(dt, big ? 60 : 44, true);
    if (big && Math.floor(this.wt / 0.4) !== Math.floor((this.wt - dt) / 0.4)) {
      w.particles.explosion(this.pos.x + rand(-12, 12), this.pos.y + rand(-4, 6), this.pos.z + rand(-14, 14), 6, this.colours, this.vel.x, this.vel.y, this.vel.z);
      w.audio.explosion(false, this.pos);
    }
    const g = w.ground(this.pos.x, this.pos.z);
    if (this.wreck > 0 && this.pos.y > g + 3 && !w.level.solidAt(this.pos.x, this.pos.y, this.pos.z, 2)) return;
    if (this.pos.y <= g + 3) {
      this.pos.y = g + 3; this.vel.set(0, 0, 0);
      // into the ground: a ring of dust
      for (let i = 0; i < 12; i++) { const an = (i / 12) * Math.PI * 2; w.particles.spawn({ x: this.pos.x, y: g + 1.5, z: this.pos.z, vx: Math.cos(an) * 44, vy: rand(3, 10), vz: Math.sin(an) * 44, life: 1, s0: 3, s1: 9, c0: C.sandHi, c1: C.desert2, a0: 0.8, a1: 0.04, drag: 1.6 }); }
    }
    this.blowUp();
  }

  // Left behind on the rails or flown off: out of the fight without counting as a kill.
  escape(): void {
    if (!this.alive) return;
    this.alive = false; this.targetable = false; this.escaped = true; this.state = 'destroyed';
    if (this.kind !== 'turret') this.group.visible = false;
    this.w.onEnemyEscaped(this);
  }

  // 0.25 (W1): the flinch. Seconds left, how hard, which way it was knocked, which way it rolls, and how many it has had (tests).
  flinch = 0; flinches = 0; private flinchK = 0; private flinchDir = new THREE.Vector3(); private flinchSide = 1;
  update(dt: number): void {
    this.move(dt);
    if (this.flinch <= 0) return;
    this.flinch = Math.max(0, this.flinch - dt);
    if (!this.alive || this.kind === 'turret') return;
    // out and back: quick away from the shot, slower home
    const q = 1 - this.flinch / FEEL.flinch, k = Math.sin(Math.min(1, q * 1.6) * Math.PI) * (1 - q * 0.5) * this.flinchK;
    this.group.position.addScaledVector(this.flinchDir, k * FEEL.push * this.size);
    if (this.kind !== 'shielder') this.group.rotateZ(k * 0.22 * this.flinchSide);
  }
  private move(dt: number): void {
    this.flash = Math.max(0, this.flash - dt * 6);
    this.shieldFlash = Math.max(0, this.shieldFlash - dt * 5);
    this.mat.uniforms.uFlash.value = this.flash > 0.3 ? 1 : 0;
    if (!this.alive) {
      if (this.wreck > 0) this.updateWreck(dt);
      // a knocked-out turret goes on smoking
      else if (this.kind === 'turret' && !this.escaped && Math.abs(this.pos.z - this.w.flight.pos.z) < 700) { this.vel.set(0, 0, 0); this.smoke(dt, 7, false); }
      return;
    }
    if (this.stage > 0 && this.kind !== 'turret') this.smoke(dt, this.stage > 1 ? 24 : 11, this.stage > 1);
    if (this.w.rails) {
      // on the rails a turret is out of the fight once passed; everything that flies holds formation in view ahead
      if (this.kind === 'turret') { if (this.pos.z < this.w.flight.pos.z - 110) { this.escape(); return; } }
      else { this.updateRail(dt); return; }
    }
    if (this.kind === 'skiff') return; // skiffs only run on the rails
    if (this.kind === 'razorwing' || this.kind === 'sandsting') this.updateRazor(dt);
    else if (this.kind === 'gunship') this.updateGunship(dt);
    else if (this.kind === 'drone' || this.kind === 'scythe' || this.kind === 'phase') this.updateDrone(dt);
    else if (this.kind === 'shielder') this.updateShielder(dt);
    else this.updateTurret(dt);
  }

  // Off the rails a shield drone just hangs above whatever it is guarding.
  private updateShielder(dt: number): void {
    const wd = this.ward;
    if (wd && wd.alive) {
      v1.copy(wd.pos); v1.y += 34;
      this.pos.lerp(v1, 1 - Math.exp(-dt * 1.5));
    }
    this.group.position.copy(this.pos);
    this.group.rotation.y += dt * 1.2;
  }

  private shoot(from: THREE.Vector3, speed: number, spread: number, lead: number, col: number, len = 5, wid = 0.9): void {
    const w = this.w, P = w.flight.pos;
    from = muzzle.copy(from);
    if (this.shotCol !== null) col = this.shotCol;
    if (w.rails && from.z < P.z + 30) return; // never from beside or behind on the rails
    if (w.rails) {
      // On the rails a shot is slow and fat. It is aimed in the pilot's own frame, at where the
      // ship sits now, and closes at a steady easy pace (about two seconds from muzzle to ship):
      // it can be seen coming and flown round; hold still and it lands. A share are near misses (FIRE.wide).
      // A turret stands still while the ship flies at it, so its shots need that speed on top.
      const close = this.kind === 'turret' ? w.flight.speed + 90 : clamp(speed * 0.36, 90, 120);
      wid *= 1.7; len *= 0.7;
      v1.copy(P);
      if (Math.random() < FIRE.wide) { const a = rand(0, Math.PI * 2), m = rand(9, 17); v1.x += Math.cos(a) * m; v1.y += Math.sin(a) * m; }
      v1.sub(from).normalize();
      carry.copy(w.flight.heading).multiplyScalar(w.flight.speed);
      v1.multiplyScalar(close).add(carry);
      speed = v1.length(); v1.multiplyScalar(1 / speed);
    } else {
      const d = from.distanceTo(P);
      v1.copy(P).addScaledVector(w.flight.vel, (d / speed) * lead);
      v1.sub(from).normalize();
      v1.x += rand(-spread, spread); v1.y += rand(-spread, spread); v1.z += rand(-spread, spread);
      v1.normalize();
    }
    w.spawnBolt(from.x, from.y, from.z, v1, speed, this.stats.damage, 1, col, len, wid);
    w.audio.enemyLaser(this.pos);
  }

  // Join the formation on the rails: arrive in front of the player, flying away from them.
  beginRail(slotI: number, sx: number, sy: number, row: number, entry: Entry, eSide: number, how?: EntryHow): void {
    this.state = 'enter'; this.enterT = 0; this.face = 0; this.pose = 0; this.settled = false; this.fresh = true;
    this.slotI = slotI; this.sx = sx; this.sy = sy; this.row = row; this.entry = entry; this.eSide = eSide;
    this.inA = how?.a ?? 0; this.inSweep = how?.sweep ?? 0; this.inNear = Math.min(1, how?.near ?? (entry === 'top' ? 0.7 : 0.52));
    this.syT = sy; this.moveT = rand(MOVE.every[0], MOVE.every[1]); this.moves = 0;
    this.fwd.set(0, 0, 1);
    this.setSize(this.kind === 'gunship' ? 1.15 : this.kind === 'skiff' || this.kind === 'scythe' || this.kind === 'phase' ? 1.25 : 1.35);
    this.sxT = sx; this.beamS = 0; this.cloakS = 0; this.cloaked = false; this.shots = 0;
    this.updateRail(0);
  }

  // ---- On the rails: every enemy holds a place ahead of the player, inside the canyon and in
  // view. Koran also allows a non-firing flyby on entry. Each turns to face the player, takes
  // an attack posture; and only then shoots. Its distance ahead is set directly and is never
  // allowed to shrink faster than a crawl, so nothing ever flies at the player. It stays there,
  // from one part of the canyon into the next, until it is destroyed.
  private updateRail(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos, k = this.kind;
    const skiff = k === 'skiff', big = k === 'gunship';
    const enc = w.encounters[this.enc];
    const leaving = this.state === 'leave';
    if (leaving) { this.t += dt; if (this.t > 2.8) { this.escape(); return; } }
    // what it was chasing is gone: it turns on the player like any other
    if (this.hunt && !this.hunt.alive) { this.hunt = null; if (this.state === 'swarm') { this.state = 'turn'; this.t = 0; this.face = 0; this.pose = 0; this.settled = false; } }
    const hunt = this.hunt;
    // phases: fly in, turn round, take the attack posture
    const arc = this.entry === 'arc';
    const Tin = (big ? 2.3 : skiff ? 1.7 : 1.5) + (arc ? 0.3 + Math.abs(this.inSweep) * 0.3 : 0), Tturn = big ? 1.1 : 0.6, Tpose = 0.4;
    if (this.state === 'enter') {
      if (this.enterT < 0.25 && this.enterT + dt >= 0.25 && k !== 'turret') w.audio.swoop(this.pos); // heard sweeping in
      this.enterT += dt;
      if (this.enterT >= Tin) { if (hunt) { this.state = 'swarm'; this.settled = true; this.fireT = rand(0.2, 0.6); } else { this.state = 'turn'; this.t = skiff ? Tturn : 0; } }
    } else if (this.state === 'turn') {
      this.t += dt;
      this.face = clamp(this.t / Tturn, 0, 1);
      const p0 = this.pose; this.pose = clamp((this.t - Tturn) / Tpose, 0, 1);
      if (p0 === 0 && this.pose > 0 && !skiff && k !== 'shielder') {
        // weapons hot: a red glint at the nose
        v3.copy(this.pos).addScaledVector(this.fwd, this.radius);
        w.particles.sparks(v3.x, v3.y, v3.z, C.red, 4, 22);
        w.audio.posture(this.pos);
      }
      if (this.pose >= 1) { this.state = 'swarm'; this.settled = true; this.fireT = rand(0.3, 1.3); }
    }
    const e = this.state === 'enter' ? clamp(this.enterT / Tin, 0, 1) : 1, es = e * e * (3 - 2 * e);
    // station: a distance ahead along the rail and a small weave round its slot in the window
    const ph = w.time + this.slot * 1.7;
    let D = (big ? 250 : k === 'scythe' ? 270 : k === 'phase' ? 225 : k === 'drone' ? 176 : k === 'sandsting' ? 190 : k === 'shielder' ? 215 : skiff ? 215 : 200) + this.row, wx = 0, wy = 0;
    if (hunt) D = 150 + this.row; // between the ship and whoever it is after
    if (k === 'scythe' || k === 'phase') this.sx += (this.sxT - this.sx) * ease(dt, k === 'phase' ? 0.25 : 0.7); // it shifts to a new place between attacks
    else if ((k === 'razorwing' || k === 'sandsting' || k === 'drone') && !hunt && !leaving) {
      // 0.26: a fighter does not sit in one place: every few seconds it slides across to another part of the picture, clear of the others
      if (this.state === 'swarm' && this.shaken <= 0 && (this.moveT -= dt) <= 0) {
        this.moveT = rand(MOVE.every[0], MOVE.every[1]);
        for (let i = 0; i < 8; i++) {
          const nx = rand(-MOVE.x, MOVE.x), ny = rand(MOVE.y[0], MOVE.y[1]);
          if (Math.abs(nx - this.sx) < 0.3 || w.enemies.some((q) => q !== this && q.alive && q.slotI >= 0 && Math.abs(q.sxT - nx) < 0.24 && Math.abs(q.syT - ny) < 16)) continue;
          this.sxT = nx; this.syT = ny; this.moves++; break;
        }
      }
      this.sx += (this.sxT - this.sx) * ease(dt, MOVE.ease); this.sy += (this.syT - this.sy) * ease(dt, MOVE.ease);
      // two that cross on their way to new places part up and down, so that they do not pass through each other
      for (const q of w.enemies) if (q !== this && q.alive && q.slotI >= 0 && q.entry !== 'ground' && Math.abs(q.sx - this.sx) < 0.16 && Math.abs(q.sy - this.sy) < 15) this.sy += (this.sy >= q.sy && this.sy < MOVE.y[1] + 12 ? 1 : this.sy > MOVE.y[0] - 12 ? -1 : 1) * 46 * dt;
    }
    if (k === 'drone') { wx = Math.cos(ph * 0.9) * 0.1; wy = Math.sin(ph * 0.9) * 9; }
    else if (k === 'sandsting') { wx = Math.sin(ph * 0.7) * 0.13; wy = Math.sin(ph * 1.3 + 1) * 8; }
    else if (k === 'razorwing') { wx = Math.sin(ph * 1.15) * 0.17; wy = Math.sin(ph * 2.1) * 11; }
    else if (k === 'shielder') { wx = Math.sin(ph * 0.6 + 2) * 0.05; wy = Math.sin(ph * 1.1) * 5; }
    else if (skiff) { wx = Math.sin(ph * 0.5) * 0.22; }
    else if (k === 'scythe') { wy = Math.sin(ph * 0.8) * 4; }
    else if (k === 'phase') { wx = Math.sin(ph * 0.9) * 0.06; wy = Math.sin(ph * 1.4) * 6; }
    else { wx = Math.sin(ph * 0.3 + 1) * 0.2; }
    // its leader went down first: it breaks away to the side and a little further off, weaving, until its nerve comes back
    const sh = this.shaken > 0 ? Math.min(1, this.shaken / 0.6, (LEADER.shake - this.shaken) / 0.35 + 0.15) : 0;
    if (this.shaken > 0) { this.shaken = Math.max(0, this.shaken - dt); wx += this.shakeDir * 0.3 * sh + Math.sin(ph * 6.1) * 0.07 * sh; wy += Math.cos(ph * 4.7) * 12 * sh; D += 26 * sh; }
    const fighter=k==='sandsting'||k==='razorwing'||k==='drone';
    const retreat = fighter && this.retreatT > 0 && !hunt && !leaving;
    if (retreat && this.settled) this.retreatT = Math.max(0, this.retreatT - dt);
    if(w.combat&&fighter&&this.settled&&!hunt&&!leaving){
      const phase=w.time*1.32+this.enc, side=this.sx>0?1:-1;
      wx+=side*.155*Math.sin(phase);
      wy+=13*Math.cos(phase+side*.88);
      if (retreat) {
        const arc = Math.sin(Math.PI * this.retreatT / 2.25);
        D += 94 * arc; wy += 34 * arc; wx += side * .22 * arc;
        this.fireT = Math.max(this.fireT, .55);
      }
    }
    const hx = fl.heading.x, hz = fl.heading.z;
    const lat = (r: RailPoint) => { const fw = Math.min(r.hw, 120 * ROOM); return clamp((this.sx + wx) * fw + fl.offX * (skiff ? 0.2 : 0.4), -fw, fw); }; // the formation drifts part of the way with the player
    // round a bend the canyon ahead swings off to one side: close up a little, slowly, so the
    // station comes back in front of the nose
    let kk = 1;
    if (!leaving) for (; kk > 0.75; kk -= 0.1) {
      // judged on the middle of the canyon, so wide places in the formation do not pull it in
      const q = w.railAt(P.z + D * kk), dx = q.x - w.railAt(P.z).x, dz = D * kk;
      if (Math.abs(Math.atan2(dx * hz - dz * hx, dz * hz + dx * hx)) < 0.3) break;
    }
    this.dk += (kk - this.dk) * ease(dt, 1.6);
    const a0 = Math.max(104, D * this.inNear);
    let want = Math.max(120, D * this.dk);
    if (this.state === 'enter') want = a0 + (want - a0) * es;
    if (leaving) want += this.t * 190;
    if (this.fresh) this.ahead = want;
    else this.ahead = want > this.ahead ? Math.min(want, this.ahead + (leaving ? 400 : 110) * dt) : Math.max(want, this.ahead - 10 * dt);
    const z = P.z + this.ahead;
    const r = w.railAt(z), r2 = w.railAt(z + 12);
    // where it sits across and up the window
    let right = lat(r), y = r.y + this.sy + wy + fl.offY * 0.45;
    if (!skiff) y = clamp(y, P.y - this.ahead * 0.22, P.y + this.ahead * 0.3); // never above or below the picture
    if (leaving) y += this.t * this.t * 60;
    // the way in: from outside the picture to its slot, always moving away from the player
    if (e < 1) {
      // sideways it comes in fast, from just outside the picture, so the fly-past is seen close to
      const out = 1 - es, fast = Math.pow(1 - e, 2.4);
      if (arc) {
        // 0.26: circling in. It starts far out in its own direction and winds round its place, the circle closing as it comes;
        // from a side it comes over the canyon rim (the ground under it holds it up).
        const rr = (this.ahead * 0.95 + 90) * Math.pow(1 - e, 1.6), a = this.inA + this.inSweep * (1 - es);
        right += Math.cos(a) * rr; y += Math.sin(a) * rr * 0.6 + Math.abs(Math.cos(a)) * 40 * fast;
      } else if (this.entry === 'top') y += 200 * fast;
      else if (this.entry === 'rise') y -= (y - (w.ground(r.x - right, z) + 8)) * out;
      else { right += this.eSide * (this.ahead * 1.15 + 70) * fast; if (!skiff) y += 46 * fast; }
    }
    let x = r.x - right;
    // still off to one side of the nose: slide across the canyon toward the line of flight
    let corr = 0;
    if (!leaving && e >= 1) {
      const dx = x - P.x, dz = this.ahead, ang = Math.atan2(dx * hz - dz * hx, dz * hz + dx * hx);
      if (Math.abs(ang) > 0.42) { const a = Math.atan2(hx, hz) + Math.sign(ang) * 0.42; corr = clamp(P.x + Math.tan(a) * dz, r.x - r.hw - 20, r.x + r.hw + 20) - x; }
    }
    this.slide = this.fresh ? corr : this.slide + (corr - this.slide) * ease(dt, 0.35);
    x += this.slide;
    if (skiff) {
      // rides the canyon floor, throwing up dust
      const gh = w.ground(x, z) + 3.5 * this.size;
      this.gy = this.gy < -1e8 || this.fresh ? gh : this.gy + (gh - this.gy) * ease(dt, 0.12);
      y = this.gy;
      this.dustT -= dt;
      if (this.dustT <= 0) { this.dustT = 0.05; w.particles.spawn({ x: x + rand(-4, 4), y: y - 2, z: z - 9, vx: rand(-8, 8), vy: rand(4, 12), vz: fl.vel.z * 0.5, life: 0.7, s0: 3, s1: 8, c0: C.sandHi, c1: C.desert2, a0: 0.8, a1: 0.05 }); }
    } else {
      const g = w.ground(x, z) + (big ? 40 : 14); if (y < g) y = g;
    }
    this.pos.set(x, y, z);
    if(this.flyby&&this.state==='enter'){
      // Come in over the shoulder, cross at a safe lateral offset, then join the wing.
      const u=es,s=this.eSide||1;
      this.pos.x=P.x+s*(23+24*Math.sin(e*Math.PI))*(1-u)+(x-P.x)*u;
      this.pos.y=P.y+(21+30*Math.sin(e*Math.PI))*(1-u)+(y-P.y)*u;
      this.pos.z=P.z-45+(this.ahead+45)*e;
      this.pos.y=Math.max(this.pos.y,w.ground(this.pos.x,this.pos.z)+15)
    }
    if (this.fresh) { this.last.copy(this.pos); this.vel.set(0, 0, fl.vel.z); this.fresh = false; }
    else if (dt > 0) { this.vel.copy(this.pos).sub(this.last).divideScalar(dt); this.last.copy(this.pos); }
    // which way it points: along its flight on the way in, then round to the player
    v2.copy(P).sub(this.pos); const dist = v2.length(); v2.divideScalar(Math.max(dist, 0.01));
    let roll = 0;
    if (skiff) { this.fwd.set((r2.x - r.x) / 12, 0, 1).normalize(); roll = clamp(-(this.vel.x - ((r2.x - r.x) / 12) * fl.vel.z) * 0.004, -0.2, 0.2); }
    else if (leaving) { v3.set(0, 0.3, 1).normalize(); turnToward(this.fwd, v3, 240 * D2R * dt); }
    else if (hunt && this.state === 'swarm') {
      // on its quarry's tail, its back to the player
      v3.copy(hunt.pos).sub(this.pos).normalize(); turnToward(this.fwd, v3, 300 * D2R * dt);
      roll = clamp((this.vel.x - ((r2.x - r.x) / 12) * fl.vel.z) * 0.012, -0.7, 0.7);
    } else if (this.state === 'enter') {
      // nose along the path, wings banked into the curve
      v3.copy(this.vel); if (v3.lengthSq() < 25) v3.set(0, 0, 1); v3.normalize();
      turnToward(this.fwd, v3, 300 * D2R * dt);
      roll = this.entry === 'side' ? this.eSide * 0.9 * Math.sin(Math.PI * Math.min(1, e * 1.15)) : arc ? Math.sign(this.inSweep || 1) * 1.0 * Math.sin(Math.PI * Math.min(1, e * 1.1)) : 0;
    } else if (this.state === 'turn' && this.face < 1) {
      // swing round through the outside of the formation to face the player
      const s = this.face * this.face * (3 - 2 * this.face), a = this.eSide * Math.PI * s;
      v3.set((r2.x - r.x) / 12, 0, 1).normalize();
      this.fwd.set(v3.x * Math.cos(a) + v3.z * Math.sin(a), 0, v3.z * Math.cos(a) - v3.x * Math.sin(a));
      this.fwd.lerp(v2, s * s).normalize();
      roll = -this.eSide * Math.sin(Math.PI * s) * (big ? 0.35 : 1.0);
    } else {
      if (retreat && this.retreatT > .6) turnToward(this.fwd, des.copy(this.vel).normalize(), 375 * D2R * dt);
      else turnToward(this.fwd, v2, (big ? 90 : 300) * D2R * dt);
      const lv = this.vel.x - ((r2.x - r.x) / 12) * fl.vel.z;
      roll = clamp(lv * 0.012, -0.6, 0.6) * (big ? 0.3 : 1);
    }
    if (sh > 0) roll += Math.sin(ph * 7.3) * 0.9 * sh;
    this.bank += (roll - this.bank) * ease(dt, 0.12);
    this.group.position.copy(this.pos);
    faceAlong(this.group.quaternion, this.fwd, this.bank);
    // attack posture: a short flare as the weapons come up
    const flare = this.state === 'turn' ? Math.sin(Math.PI * this.pose) : 0;
    this.group.scale.setScalar(this.size * (1 + flare * 0.16));
    if (hunt) {
      // it fires at the friendly ship, never at the player (the bolts are for show: the damage is counted by the wingman)
      if (this.state !== 'swarm') return;
      this.fireT -= dt;
      if (this.fireT <= 0) {
        this.fireT = rand(0.26, 0.5);
        muzzle.copy(this.pos).addScaledVector(this.fwd, this.radius);
        v1.copy(hunt.pos).sub(muzzle); v1.x += rand(-10, 10); v1.y += rand(-8, 8); v1.normalize();
        w.spawnBolt(muzzle.x, muzzle.y, muzzle.z, v1, fl.speed + 240, 0, 3, this.shotCol ?? C.red, 6, 1);
        w.audio.enemyLaser(this.pos);
      }
      return;
    }
    if (leaving || this.state !== 'swarm' || !w.playerAlive || dist > 620 || k === 'shielder' || this.shaken > 0) return;
    if (k === 'scythe') this.beam(dt); else if (k === 'phase') this.phase(dt); else this.fireRail(dt, dist);
  }

  // ---- Scythe energy ship: holds well back, shows a thin red line where its beam will go, fires
  // along that line, then moves to a new place. Fly off the line (or roll through it) and it misses.
  private beam(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos;
    this.emit.copy(this.pos).addScaledVector(this.fwd, this.radius * 0.9);
    if (this.beamS === 0) {
      this.fireT -= dt;
      if (this.fireT <= 0 && w.level.terrain.lineClear(this.pos, P)) { this.beamS = 1; this.beamT = 0; this.beamHit = false; this.aim.set(P.x, P.y, 0); w.audio.charge(this.pos); }
      return;
    }
    this.beamT += dt;
    if (this.beamS === 1) {
      // the line follows the ship for the first second, then stays where it is
      if (this.beamT < 1.0) { const k = ease(dt, 0.18); this.aim.x += (P.x - this.aim.x) * k; this.aim.y += (P.y - this.aim.y) * k; }
      if (this.beamT >= 1.55) { this.beamS = 2; this.beamT = 0; w.audio.enemyLaser(this.pos); w.audio.breath(this.pos); }
      return;
    }
    // firing: the beam passes through the marked point beside the ship
    if (!this.beamHit && !fl.deflecting && Math.hypot(P.x - this.aim.x, P.y - this.aim.y) < 7.5) {
      this.beamHit = true; w.damagePlayer(this.stats.damage, this.pos);
      w.particles.sparks(P.x, P.y, P.z, C.red, 10, 60);
    }
    if (this.beamT >= 0.65) {
      this.beamS = 0; this.fireT = this.stats.fire * w.fireScale + rand(0, 1.2);
      // and away to another part of the sky
      let n = this.sxT; for (let i = 0; i < 6 && Math.abs(n - this.sxT) < 0.4; i++) n = rand(-0.8, 0.8);
      this.sxT = n; this.sy = rand(0, 40);
    }
  }

  // ---- Phase Hunter: fires two heavy slow shots, fades out, and comes back somewhere else in
  // front of the ship. It never makes a run at the player.
  private phase(dt: number): void {
    const w = this.w, P = w.flight.pos;
    this.cloakT += dt;
    const U = this.mat.uniforms.uDither;
    if (this.cloakS === 0) {
      U.value = 1;
      const t0 = this.cloakT - dt;
      for (const at of [1.1, 2.3]) if (this.cloakT >= at && t0 < at && w.level.terrain.lineClear(this.pos, P)) {
        v3.copy(this.pos).addScaledVector(this.fwd, this.radius);
        this.shoot(v3, 250, 0.03, 0.6, C.red, 5, 3);
        w.particles.sparks(v3.x, v3.y, v3.z, this.shotCol ?? C.red, 6, 30);
      }
      if (this.cloakT >= 3.6 * w.fireScale) { this.cloakS = 1; this.cloakT = 0; w.audio.posture(this.pos); }
    } else if (this.cloakS === 1) {
      U.value = Math.max(0.04, 1 - this.cloakT / 0.45);
      if (this.cloakT >= 0.25) { this.cloaked = true; this.targetable = false; }
      if (this.cloakT >= 0.45) {
        this.cloakS = 2; this.cloakT = 0; this.group.visible = false;
        let n = this.sxT; for (let i = 0; i < 6 && Math.abs(n - this.sxT) < 0.5; i++) n = rand(-0.75, 0.75);
        this.sxT = n; this.sy = rand(-8, 34);
      }
    } else if (this.cloakS === 2) {
      if (this.cloakT >= 1.25) { this.cloakS = 3; this.cloakT = 0; this.group.visible = true; w.audio.swoop(this.pos); w.particles.sparks(this.pos.x, this.pos.y, this.pos.z, this.shotCol ?? C.red, 16, 70); }
    } else {
      U.value = Math.min(1, 0.04 + this.cloakT / 0.45);
      if (this.cloakT >= 0.25) { this.cloaked = false; this.targetable = true; }
      if (this.cloakT >= 0.45) { this.cloakS = 0; this.cloakT = 0; U.value = 1; }
    }
  }

  // Lines drawn for the Scythe's beam and its warning (between the bolt renderer's begin and end).
  drawFx(R: BoltRenderer): void {
    if (this.kind !== 'scythe' || this.beamS === 0 || !this.alive) return;
    const w = this.w, P = w.flight.pos, e = this.emit;
    v1.set(this.aim.x - e.x, this.aim.y - e.y, P.z - e.z); const gap = v1.length(); v1.divideScalar(gap || 1);
    const len = gap + 160, cx = e.x + v1.x * len / 2, cy = e.y + v1.y * len / 2, cz = e.z + v1.z * len / 2;
    if (this.beamS === 1) {
      const k = this.beamT / 1.55;
      if (Math.sin(this.beamT * (18 + k * 50)) > -0.3) R.add(cx, cy, cz, v1, len, 0.3 + k * 0.5, k > 0.65 ? C.red : C.darkred);
      const g = 1.5 + k * 4.5; R.add(e.x, e.y, e.z, v1, g, g, C.red); R.add(e.x, e.y, e.z, v1, g * 0.5, g * 0.5, C.pale);
      w.fx.light(e.x, e.y, e.z, C.red, 30 + k * 40, 0, 0.8);
    } else {
      const k = 1 - this.beamT / 0.65, wd = 2.2 + k * 2.6;
      R.add(cx, cy, cz, v1, len, wd, C.red); R.add(cx, cy, cz, v1, len, wd * 0.4, C.pale);
      w.fx.light(this.aim.x, this.aim.y, P.z, C.red, 90, 0, 1.2);
    }
  }

  private fireRail(dt: number, dist: number): void {
    const w = this.w, P = w.flight.pos, S = this.stats, k = this.kind;
    this.fireT -= dt; this.missileT -= dt;
    // the formation shares its fire: only so many volleys a second, however many are on screen
    if (this.fireT <= 0 && this.vol <= 0) {
      if (w.volleyT > 0) this.fireT = rand(0.1, 0.35);
      else { if(k==='razorwing'||k==='sandsting'||k==='drone')w.combat?.crossfire(this); w.volleyT = w.volleyGap * w.fireScale; this.vol = k === 'gunship' ? 3 : k === 'drone' ? 1 : 2; }
    }
    if (this.fireT <= 0) {
      this.vol--;
      if (!w.level.terrain.lineClear(k === 'skiff' ? des.set(this.pos.x, this.pos.y + 9, this.pos.z) : this.pos, P)) { this.fireT = 0.3; this.vol = 0; }
      else if (k === 'razorwing') {
        this.burst++; this.fireT = this.burst % 2 === 0 ? 2.7 + rand(0, 1.1) : 0.18;
        v3.copy(this.pos).addScaledVector(this.fwd, 8);
        this.shoot(v3, 330, 0.07, 0.8, C.red, 6, 0.9);
      } else if (k === 'sandsting') {
        this.burst++; this.fireT = this.burst % 2 === 0 ? 3 + rand(0, 1.1) : 0.22;
        v3.copy(this.pos).addScaledVector(this.fwd, 8);
        this.shoot(v3, 300, 0.07, 0.75, C.orange, 6, 1.1);
      } else if (k === 'skiff') {
        // the gunner fires up at the player, two shots and a pause
        this.burst++; this.fireT = this.burst % 2 === 0 ? 2.8 + rand(0, 1.2) : 0.24;
        v3.set(this.pos.x, this.pos.y + 7, this.pos.z + 3);
        this.shoot(v3, 300, 0.07, 0.75, C.orange, 6, 1.1);
      } else if (k === 'drone') {
        this.fireT = S.fire * 2.1 + rand(0, 1);
        v1.copy(this.pos).addScaledVector(this.fwd, 4);
        this.shoot(v1, 240, 0.06, 0.7, C.orange, 3.5, 1.1);
      } else {
        // gunship: twin plasma cannons, three shots then a breather
        this.barrel = -this.barrel; this.burst++;
        v1.crossVectors(UP, this.fwd).normalize();
        v1.multiplyScalar(this.barrel * 6.2).addScaledVector(this.fwd, 28).add(this.pos); v1.y -= 3;
        this.shoot(v1, 250, 0.08, 0.55, C.magma, 9, 2);
        this.fireT = this.burst % 3 === 0 ? 3 : S.fire;
      }
    }
    if ((k === 'drone' || k === 'gunship') && this.missileT <= 0) {
      this.missileT = k === 'drone' ? rand(9, 15) : rand(9, 13);
      if (w.missileGapT > 0 && k === 'drone') this.missileT = rand(1, 3);
      else if (dist > 180 && w.level.terrain.lineClear(this.pos, P)) {
        w.missileGapT = 5;
        if (k === 'drone') w.spawnEnemyMissile(this.pos, this.fwd);
        else { v1.crossVectors(UP, this.fwd).normalize(); for (const sd of [-1, 1]) { v3.copy(this.pos).addScaledVector(v1, sd * 9); v3.y -= 4; w.spawnEnemyMissile(v3, this.fwd); } }
      }
    }
  }

  // ---- Razorwing: curved attack passes, break away, come round again -------
  private updateRazor(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos, S = this.stats;
    v2.copy(P).sub(this.pos);
    const dist = v2.length();
    let speed = S.speed;
    this.t -= dt;
    const ahead = v2.dot(fl.heading) < 0; // enemy is in front of the player
    switch (this.state) {
      case 'idle': case 'enter': case 'turn': case 'swarm': case 'leave': this.state = 'approach'; break;
      case 'approach':
      case 'attack': {
        const lead = clamp(dist / (speed + fl.speed), 0, 1.2);
        this.goal.copy(P).addScaledVector(fl.vel, lead * 0.6);
        if (dist > 800) speed *= 1.4;
        v3.copy(v2).normalize();
        const aligned = this.fwd.dot(v3) > Math.cos(7 * D2R);
        this.state = aligned && dist < 540 ? 'attack' : 'approach';
        if (this.state === 'attack') this.tryFire(dt, dist);
        if (dist < 115) {
          this.state = 'evade'; this.prevState = 'reposition'; this.t = rand(1.0, 1.5);
          const side = Math.random() < 0.5 ? 1 : -1;
          this.breakVec.copy(this.fwd).multiplyScalar(220).addScaledVector(fl.right, side * 130).addScaledVector(UP, rand(20, 90));
          this.spin = side;
        }
        break;
      }
      case 'evade':
        this.goal.copy(this.pos).add(this.breakVec);
        speed *= 1.15;
        if (this.t <= 0) {
          this.spin = 0;
          if (this.prevState === 'reposition') {
            if (Math.random() < (this.kind === 'sandsting' ? 0.15 : 0.4)) { this.state = 'tail'; this.t = rand(4, 6.5); }
            else { this.state = 'reposition'; this.t = 8; this.offset.set(rand(-150, 150), rand(-10, 70)); }
          } else this.state = this.prevState;
        }
        break;
      case 'reposition': {
        // run out ahead of the player, then turn back for a head-on pass
        this.goal.copy(P).addScaledVector(fl.heading, 470).addScaledVector(fl.right, this.offset.x).addScaledVector(UP, this.offset.y);
        const g = w.ground(this.goal.x, this.goal.z) + 30; if (this.goal.y < g) this.goal.y = g;
        speed *= ahead ? 1.15 : 1.5;
        if (this.pos.distanceTo(this.goal) < 140 || this.t <= 0) this.state = 'approach';
        break;
      }
      case 'tail': {
        // sit on the player's six and fire until shaken off (free flight only)
        this.goal.copy(P).addScaledVector(fl.fwd, -150).addScaledVector(UP, 14);
        const dg = this.pos.distanceTo(this.goal);
        speed = dg > 220 ? S.speed * 1.5 : clamp(fl.speed + (dg - 60) * 0.5, 80, 260);
        if (dg < 260) { this.goal.copy(P); }
        v3.copy(v2).normalize();
        if (!ahead && dist < 330 && this.fwd.dot(v3) > Math.cos(8 * D2R)) this.tryFire(dt, dist);
        if (this.t <= 0 || fl.deflecting || (ahead && dist < 250)) { this.state = 'reposition'; this.t = 8; this.offset.set(rand(-150, 150), rand(0, 70)); }
        break;
      }
    }
    this.steer(dt, speed, this.kind === 'sandsting' ? 95 : 115);
  }

  private tryFire(dt: number, dist: number): void {
    this.fireT -= dt;
    if (this.fireT > 0) return;
    if (!this.w.playerAlive || !this.w.level.terrain.lineClear(this.pos, this.w.flight.pos)) { this.fireT = 0.2; return; }
    // short bursts
    this.burst++;
    if (this.kind === 'sandsting') {
      // two heavier shots, then a longer gap
      this.fireT = this.burst % 2 === 0 ? this.stats.fire * 2.2 : 0.2;
      v3.copy(this.pos).addScaledVector(this.fwd, 8);
      this.shoot(v3, 300, 0.045 + dist * 0.00003, 0.75, C.orange, 6, 1.1);
      return;
    }
    this.fireT = this.burst % 3 === 0 ? this.stats.fire * 2.4 : 0.14;
    v3.copy(this.pos).addScaledVector(this.fwd, 8);
    this.shoot(v3, 330, 0.04 + dist * 0.00003, 0.8, C.red, 6, 0.9);
  }

  // Fly toward `goal` with a limited turn rate, pulling up over terrain.
  private steer(dt: number, speed: number, turnDeg: number): void {
    const w = this.w;
    des.copy(this.goal).sub(this.pos);
    if (des.lengthSq() < 1) des.copy(this.fwd); else des.normalize();
    for (const look of [0.35, 0.8]) {
      const px = this.pos.x + this.fwd.x * speed * look, pz = this.pos.z + this.fwd.z * speed * look, py = this.pos.y + this.fwd.y * speed * look;
      if (py < w.ground(px, pz) + 16) { des.y += look < 0.5 ? 2.2 : 1.1; }
    }
    if (this.pos.y > 470 || (this.pos.y > 235 && this.pos.z > 900 && this.pos.z < ARENA.start - 100)) des.y -= 0.7; // stay inside the canyon
    des.normalize();
    // bank into the turn
    v3.crossVectors(this.fwd, des);
    const bankT = clamp(v3.y * -3.5, -1.1, 1.1);
    this.bank += (bankT - this.bank) * ease(dt, 0.15);
    turnToward(this.fwd, des, turnDeg * D2R * dt);
    this.vel.copy(this.fwd).multiplyScalar(speed);
    this.pos.addScaledVector(this.vel, dt);
    const g = w.ground(this.pos.x, this.pos.z) + 6;
    if (this.pos.y < g) this.pos.y = g;
    this.group.position.copy(this.pos);
    if (this.spin !== 0) this.bank += this.spin * 9 * dt;
    faceAlong(this.group.quaternion, this.fwd, this.bank);
  }

  // ---- Hunter drone in the arena: a guard ring round the rig, on the player's side of it. The
  // drones slide round the rig as the player circles; they never leave it to chase the ship.
  private ringA = 1e9;
  private updateDrone(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos, S = this.stats;
    v2.copy(P).sub(this.pos);
    const dist = v2.length();
    const o = w.boss.origin;
    // bearing of the player from the rig; held while the player is close in, so the ring does not whip round
    const px = P.x - o.x, pz = P.z - o.z, pr = Math.hypot(px, pz);
    if (this.ringA > 1e8) this.ringA = Math.atan2(this.pos.x - o.x, this.pos.z - o.z);
    if (pr > 250) {
      // places are filled from the middle outwards: 0, one to the right, one to the left, two to the right ...
      const place = this.slots > 3 ? ((this.slot + 1) >> 1) * (this.slot % 2 ? 1 : -1) * 0.44 : (this.slot - (this.slots - 1) / 2) * 0.55;
      let da = Math.atan2(px, pz) + place - this.ringA;
      while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      this.ringA += clamp(da, -0.55 * dt, 0.55 * dt);
    }
    const R = w.boss.ringR + (this.slot % 2) * 26 + (this.heavy ? 34 : 0); // clear of the hull and whatever it swings
    v1.set(o.x + Math.sin(this.ringA) * R, o.y + w.boss.ringY + this.slot * 17 + Math.sin(w.time * 1.1 + this.slot * 2) * 9, o.z + Math.cos(this.ringA) * R);
    des.copy(v1).sub(this.pos);
    const dg = des.length();
    des.multiplyScalar(Math.min(1.8, S.speed / Math.max(dg, 0.001)));
    this.vel.lerp(des, ease(dt, 0.45));
    this.pos.addScaledVector(this.vel, dt);
    const g2 = w.ground(this.pos.x, this.pos.z) + 8; if (this.pos.y < g2) this.pos.y = g2;
    // face the player
    v3.copy(v2).normalize();
    turnToward(this.fwd, v3, 200 * D2R * dt);
    this.group.position.copy(this.pos);
    faceAlong(this.group.quaternion, this.fwd, clamp(-this.vel.x * 0.006, -0.5, 0.5));
    this.settled = dg < 60;
    if (!w.playerAlive) return;
    // a drone only shoots from where the player can see it: in front of the nose
    if (fl.fwd.dot(v3) > -0.3 || dist < 110) { this.fireT = Math.max(this.fireT, 0.5); this.missileT = Math.max(this.missileT, 1.5); return; }
    this.fireT -= dt; this.missileT -= dt;
    if (this.fireT <= 0 && dist < 520 && this.fwd.dot(v3) > 0.9) {
      if (w.level.terrain.lineClear(this.pos, P)) {
        v1.copy(this.pos).addScaledVector(this.fwd, 4);
        this.shoot(v1, 240, 0.035, 0.7, C.orange, 3.5, 1.1);
        this.fireT = S.fire * 1.6 + rand(0, 0.7);
      } else this.fireT = 0.3;
    }
    if (this.missileT <= 0) {
      this.missileT = rand(9, 15);
      if (dist > 140 && dist < 520 && w.level.terrain.lineClear(this.pos, P)) w.spawnEnemyMissile(this.pos, this.fwd);
    }
  }

  // ---- Jackal heavy gunship: slow, tough, blocks the route and hammers away ----
  private updateGunship(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos, S = this.stats;
    v2.copy(P).sub(this.pos);
    const dist = v2.length();
    const z = this.zone!;
    if (this.state === 'idle') {
      v1.copy(this.goal); v1.y += Math.sin(w.time * 0.9) * 5;
      if (dist < 760 || w.encounterActive(this.enc)) { this.state = 'attack'; if (w.playerAlive) { w.say('HEAVY GUNSHIP AHEAD', C.red, 2.4); w.radio('gunship', 'nero', w.def.radio.heavy); } }
    } else {
      // hold the middle of the route ahead of the player, sliding slowly from side to side
      const az = clamp(P.z + 340, z.z0, z.z1);
      const r = w.route(az);
      const ax = r.cx + Math.sin(w.time * 0.3 + 1) * r.hw * 0.28;
      v1.set(ax, clamp(P.y + 8, w.ground(ax, az) + 44, 215), az);
    }
    des.copy(v1).sub(this.pos);
    const dg = des.length();
    des.multiplyScalar(Math.min(1.2, S.speed / Math.max(dg, 0.001)));
    this.vel.lerp(des, ease(dt, 0.9));
    this.pos.addScaledVector(this.vel, dt);
    const g = w.ground(this.pos.x, this.pos.z) + 16; if (this.pos.y < g) this.pos.y = g;
    v3.copy(v2).normalize();
    turnToward(this.fwd, v3, 42 * D2R * dt);
    this.group.position.copy(this.pos);
    faceAlong(this.group.quaternion, this.fwd, clamp(-this.vel.x * 0.004, -0.2, 0.2));
    if (this.state !== 'attack' || !w.playerAlive) return;
    this.fireT -= dt; this.missileT -= dt;
    const aligned = this.fwd.dot(v3) > Math.cos(16 * D2R);
    if (this.fireT <= 0 && dist < 640 && aligned) {
      if (w.level.terrain.lineClear(this.pos, P)) {
        // twin plasma cannons, three shots then a breather
        this.barrel = -this.barrel; this.burst++;
        v1.crossVectors(UP, this.fwd).normalize();
        v1.multiplyScalar(this.barrel * 6.2).addScaledVector(this.fwd, 28).add(this.pos); v1.y -= 3;
        this.shoot(v1, 250, 0.05, 0.55, C.magma, 9, 2);
        this.fireT = this.burst % 3 === 0 ? 2.4 : S.fire;
      } else this.fireT = 0.3;
    }
    if (this.missileT <= 0) {
      this.missileT = rand(9, 13);
      if (dist > 200 && dist < 620 && aligned && w.level.terrain.lineClear(this.pos, P)) {
        v1.crossVectors(UP, this.fwd).normalize();
        for (const s of [-1, 1]) { v3.copy(this.pos).addScaledVector(v1, s * 9); v3.y -= 4; w.spawnEnemyMissile(v3, this.fwd); }
      }
    }
  }

  // ---- Energy turret: slews its head and fires when lined up ---------------
  private updateTurret(dt: number): void {
    const w = this.w, P = w.flight.pos, S = this.stats;
    if (this.riseT > 0) {
      this.riseT = Math.max(0, this.riseT - dt);
      const k = this.riseT / RISE;
      this.group.position.y = this.riseY - RISE_DEPTH * k * k;
      if (Math.random() < dt * 20) w.particles.sparks(this.pos.x + rand(-6, 6), this.riseY + 2, this.pos.z + rand(-6, 6), C.pale, 2, 26);
      if (this.riseT <= 0) this.targetable = true;
      return;
    }
    v2.copy(P).addScaledVector(w.flight.vel, 0.35).sub(this.pos);
    const dist = v2.length();
    // off the rails a turret only shoots from where the pilot can see it: in front of the nose
    if (!w.rails && w.flight.fwd.dot(v3.copy(v2).normalize()) > -0.3) this.fireT = Math.max(this.fireT, 0.5);
    if (dist < 900) {
      v2.normalize(); if (v2.y < -0.15) { v2.y = -0.15; v2.normalize(); }
      const left = turnToward(this.headDir, v2, 75 * D2R * dt);
      faceAlong(this.head!.quaternion, this.headDir);
      this.fireT -= dt;
      if (this.fireT <= 0 && left < 0.09 && dist < 680 && w.playerAlive) {
        if (w.level.terrain.lineClear(this.pos, P)) {
          this.barrel = -this.barrel;
          v3.crossVectors(UP, this.headDir).normalize();
          v1.copy(this.pos).addScaledVector(this.headDir, 9.5).addScaledVector(v3, this.barrel * 2.1);
          this.shoot(v1, 265, 0.02, 0.75, C.magma, 7, 1.5);
          this.fireT = S.fire;
        } else this.fireT = 0.3;
      }
    }
  }
}
