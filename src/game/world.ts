import * as THREE from 'three';
import { ARENA, PLAYER, POWER, TUNE, WEAPON } from '../config';
import { RIG_SCALE } from '../entities/scraphauler';
import { C } from '../palette';
import { Audio } from '../audio';
import { SunlanceRig, buildSunlance, nero } from '../entities/models';
import { PickupKind, PICKUP_INFO, pickupModel } from '../entities/pickups';
import { CHECKPOINT, Koran, START, STORM, ZONES, AABB } from '../level/koran';
import { routeAt } from '../level/terrain';
import { BoltRenderer, Particles } from '../render/effects';
import { shared, voxMaterial } from '../render/materials';
import { ScrapHauler } from './boss';
import { Enemy, EnemyKind, Entry } from './enemies';
import { Flight, RailPoint } from './flight';
import { Controls } from './input';
import { Powers } from './powers';
import { Bolt, D2R, Missile, Target, clamp, rand, turnToward } from './types';

export interface Encounter { zone: number; trigZ: number; endZ: number; label: string; active: boolean; cleared: boolean; enemies: Enemy[]; spawned: boolean; wave: number; gapT: number }
// Waves on the rails, per area: where along the route each one arrives (the next also comes early
// once the one before is destroyed), what is in it, and which unit a shield drone covers.
interface Wave { z: number; k: EnemyKind[]; shield?: number }
const SS: EnemyKind = 'sandsting', RZ: EnemyKind = 'razorwing', DR: EnemyKind = 'drone', SK: EnemyKind = 'skiff', GS: EnemyKind = 'gunship';
export const WAVES: Wave[][] = [
  [{ z: 110, k: [SS, SS, SS, SS] }, { z: 320, k: [SS, SS, SS] }, { z: 520, k: [SS, SS, SS, SS] }],
  [{ z: 1000, k: [RZ, RZ, RZ, RZ] }, { z: 1350, k: [SK, SK, RZ, RZ, RZ] }, { z: 1700, k: [RZ, RZ, RZ, RZ] }],
  [{ z: 2380, k: [DR, DR, DR, DR, DR], shield: 0 }, { z: 2780, k: [DR, DR, DR, DR] }],
  [{ z: 3380, k: [GS, SS, SS, SS, SS], shield: 0 }, { z: 3780, k: [SS, SS, SS, SS] }],
  [{ z: 4480, k: [DR, DR, DR, DR] }, { z: 4800, k: [SK, SK, DR, DR, DR] }, { z: 5120, k: [DR, DR, DR, DR] }],
];
const SLOTS: [number, number, number][] = [[-0.34, 12, 0], [0.34, 18, 12], [0, 34, 26], [-0.68, 28, 18], [0.68, 6, 22], [-0.16, -10, 34], [0.5, 38, 40], [-0.52, -6, 44], [0.2, -16, 30], [0.84, 30, 50], [-0.86, 8, 52]];
export interface Pickup { kind: PickupKind; pos: THREE.Vector3; mesh: THREE.Mesh; active: boolean; t: number; hidden: boolean }
// Power-ups on the rail: [kind, distance along the route, offset to the right, offset up]
const RAIL_PICKUPS: [PickupKind, number, number, number][] = [
  ['cannon', 430, 30, 0], ['missile', 700, -40, 10], ['rapid', 1250, 35, 5], ['bomb', 2150, 30, -10], ['repair', 2560, -40, 10],
  ['wing', 2690, 40, 20], ['missile', 3250, 45, 15], ['cannon', 3480, -30, 5], ['repairL', 4340, 35, 5], ['bomb', 4400, -35, 0],
  ['overdrive', 4640, 0, 15], ['shield', 5180, 30, 12], ['cannon', 5480, 40, 0], ['bomb', 5650, 0, 10],
];
// in the boss arena: [kind, x, y, z]
const ARENA_PICKUPS: [PickupKind, number, number, number][] = [
  ['bomb', -110, 100, 6160], ['cannon', 115, 105, 6150], ['missile', 115, 100, 6770], ['repairL', -115, 105, 6780], ['rapid', -235, 125, 6430], ['wing', 235, 125, 6430],
];
// The extra life is off the main line: under the broken bridge, tucked behind the left-hand pylon.
export const HIDDEN_LIFE = { x: 98, y: 70, z: 2813 };
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export interface Stats { kills: number; time: number; damage: number; objectives: number; shots: number; hits: number; retries: number; score: number }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), nrm = new THREE.Vector3();
const UPV = new THREE.Vector3(0, 1, 0);
const PROBES = [new THREE.Vector3(0, -0.4, 9), new THREE.Vector3(0, 0, -6), new THREE.Vector3(6, -0.3, -4), new THREE.Vector3(-6, -0.3, -4), new THREE.Vector3(0, -1.4, 0)];
const FOG_CLEAR = new THREE.Color(C.sandHi), FOG_STORM = new THREE.Color(C.desert2);

export class World {
  scene = new THREE.Scene();
  level = new Koran();
  flight = new Flight();
  rig: SunlanceRig = buildSunlance();
  particles = new Particles(1500);
  boltR = new BoltRenderer(280);
  boss: ScrapHauler;
  pw!: Powers;
  enemies: Enemy[] = [];
  targets: Target[] = [];
  bolts: Bolt[] = [];
  missiles: Missile[] = [];
  encounters: Encounter[] = [];
  neroMesh: THREE.Mesh;

  hp = PLAYER.hp; playerAlive = true; god = false; freezePlayer = false;
  hitCd = 0; hurtFlash = 0; deadT = 0;
  time = 0; stats: Stats = { kills: 0, time: 0, damage: 0, objectives: 0, shots: 0, hits: 0, retries: 0, score: 0 };
  zone = 0; checkpoint = false; complete = false; completeT = -1; failed = false;
  storm = 0;
  // weapons
  missileCd = 0; missileSide = 1;
  // enemy fire on the rails is shared out: the gap between volleys, and between drone missiles
  volleyT = 0; volleyGap = 0.55; missileGapT = 0;
  lockTarget: Target | null = null; lockProgress = 0; locked = false; lockLost = 0; lockTick = 0;
  // messages
  bannerTitle = ''; bannerSub = ''; bannerT = 0;
  notice = ''; noticeT = 0; noticeCol = C.amber;
  rolls = 0; deflects = 0; rollHintT = 0; private rollHints = 0; // barrel rolls flown, and the reminder for pilots who have not found them
  warn = ''; // persistent warning this frame
  outside = false; noBounds = false; private arenaArmed = false; private outT = 0;
  // power-ups
  pickups: Pickup[] = [];
  missileLevel = 1; bombs = WEAPON.bombStart;
  private saved = { missileLevel: 1, bombs: WEAPON.bombStart };
  bomb = { active: false, pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, life: 0 };
  flashT = 0; // plasma flash
  private pickupMat = voxMaterial({ unlit: true, fogAmt: 0.5 });
  private pickupGeo: Record<string, THREE.BufferGeometry> = {};
  private trailL = new THREE.Vector3(); private trailR = new THREE.Vector3(); private trailInit = false;
  private dustT = 0; private wasBoost = false; private msgZone = -1;
  onShake: (a: number) => void = () => {};

  constructor(public audio: Audio) {
    this.scene.add(this.level.group, this.rig.root, this.particles.mesh, this.boltR.mesh);
    for (let i = 0; i < 200; i++) this.bolts.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, dmg: 0, owner: 0, col: 0, len: 1, wid: 1, active: false });
    for (let i = 0; i < 16; i++) this.missiles.push({ pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, life: 0, dmg: 0, owner: 0, target: null, turn: 0, active: false, smokeT: 0, tracking: true });
    this.boss = new ScrapHauler(this);
    this.scene.add(this.boss.group); this.scene.add(this.boss.field);
    for (const t of this.boss.turrets) this.scene.add(t.group);
    // Nero stands by the landing pad in the menu scene
    this.neroMesh = nero().mesh(voxMaterial(), 0.19);
    const pad = this.level.padPos;
    this.neroMesh.position.set(pad.x + 9, pad.y + 2, pad.z + 6);
    this.neroMesh.rotation.y = -0.5;
    this.scene.add(this.neroMesh);
    this.flight.rail = (z) => this.railAt(z);
    this.pw = new Powers(this);
    this.reset(false);
  }

  ground(x: number, z: number): number { return this.level.terrain.heightAt(x, z); }
  route(z: number) { return routeAt(z); }
  get rails(): boolean { return this.flight.mode === 'rail'; }
  get maxHp(): number { return this.pw.maxHp; }
  // The rail runs down the middle of the canyon, dropping in from above the rim at the start.
  // The window is how far the ship can move off it.
  railAt(z: number): RailPoint {
    const a = routeAt(z - 110), b = routeAt(z), c = routeAt(z + 110);
    const floor = Math.max(b.floor, (a.floor + 2 * b.floor + c.floor) / 4);
    return {
      x: (a.cx + 2 * b.cx + c.cx) / 4,
      y: floor + 76 + 100 * (1 - sstep(0, 900, z)),
      hw: z < 600 ? 120 : clamp(Math.min(a.hw, b.hw, c.hw) - 30, 40, 120),
      hh: 56,
    };
  }
  encounterActive(i: number): boolean { return !!this.encounters[i] && this.encounters[i].active; }
  shake(a: number): void { this.onShake(a); }
  banner(title: string, sub: string, t = 3.5): void { this.bannerTitle = title; this.bannerSub = sub; this.bannerT = t; }
  say(text: string, col: number = C.amber, t = 2.2): void { this.notice = text; this.noticeT = t; this.noticeCol = col; }
  // Radio message with a portrait. Lines are placeholder wording, not canon.
  radioWho = ''; radioLines: string[] = []; radioT = 0; private radioDone = new Set<string>();
  radio(id: string, who: 'nero' | 'rixa', lines: string[], t = 4.6): void {
    if (this.radioDone.has(id) || !this.playerAlive) return;
    this.radioDone.add(id); this.radioWho = who; this.radioLines = lines; this.radioT = t;
    this.audio.radio();
  }

  // ---- set-up ---------------------------------------------------------------
  reset(fromCheckpoint: boolean): void {
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies = [];
    for (const b of this.bolts) b.active = false;
    for (const m of this.missiles) m.active = false;
    this.particles.clear();
    const keep = fromCheckpoint && this.checkpoint;
    const labels = ['CLEAR THE RIM PATROL', 'SURVIVE THE CANYON CHASE', 'BREAK THE BRIDGE DEFENCE', 'DESTROY THE GUNSHIP AND ESCORTS', 'CROSS THE DUST STORM', 'DESTROY THE SCRAP-HAULER'];
    const trig = [140, 1000, 2380, 3380, 4480, 5800];
    const old = this.encounters;
    this.encounters = labels.map((label, i) => ({ zone: i, trigZ: trig[i], endZ: i === 4 ? 5620 : (trig[i + 1] ?? 99999) - 60, label, active: false, cleared: keep && i < 5 ? !!old[i]?.cleared : false, enemies: [], spawned: false, wave: 0, gapT: 0 }));
    if (keep) {
      for (let i = 0; i < 5; i++) { this.encounters[i].active = true; this.encounters[i].spawned = true; this.encounters[i].wave = WAVES[i].length; }
      this.flight.resetRail(CHECKPOINT.z);
      this.stats.retries++;
      this.missileLevel = this.saved.missileLevel; this.bombs = Math.max(1, this.saved.bombs);
    } else {
      this.checkpoint = false;
      this.stats = { kills: 0, time: 0, damage: 0, objectives: 0, shots: 0, hits: 0, retries: 0, score: 0 };
      this.flight.resetRail(START.z);
      this.spawnStatic();
      this.missileLevel = 1; this.bombs = WEAPON.bombStart;
    }
    if (!keep) { this.introSeen = false; this.rolls = 0; this.deflects = 0; this.rollHints = 0; }
    this.rollHintT = 0;
    this.cine = null;
    this.boss.reset(keep && this.introSeen);
    this.pw.reset(keep, keep ? CHECKPOINT.z : -1e9);
    this.hp = this.pw.maxHp; this.playerAlive = true; this.failed = false; this.complete = false; this.completeT = -1;
    this.hitCd = 1; this.hurtFlash = 0; this.deadT = 0; this.missileCd = 0;
    this.lockTarget = null; this.locked = false; this.lockProgress = 0;
    this.bannerT = 0; this.noticeT = 0; this.msgZone = -1; this.trailInit = false;
    this.bomb.active = false; this.flashT = 0; this.arenaArmed = false; this.outT = 0; this.noBounds = false;
    this.spawnPickups(keep ? CHECKPOINT.z : -1e9);
    this.radioT = 0; if (!keep) this.radioDone.clear();
    this.rig.root.visible = true;
    this.syncShip(0);
  }

  // The two fixed turrets are in place from the start. Everything that flies or drives arrives in waves.
  private spawnStatic(): void {
    const L = this.level;
    const add = (e: Enemy) => { this.enemies.push(e); this.encounters[e.enc].enemies.push(e); this.scene.add(e.group); return e; };
    add(new Enemy('turret', 2, this)).place(L.turretBridge.x, L.turretBridge.y, L.turretBridge.z);
    add(new Enemy('turret', 3, this)).place(L.turretOutpost.x, L.turretOutpost.y, L.turretOutpost.z);
  }

  // A wave arrives in front of the player: over the rim from the sides, down from above, up from
  // the canyon floor or along it. Each unit takes a free place in the formation.
  spawnWave(enc: Encounter, wave: Wave): void {
    const used = new Set(this.enemies.filter((e) => e.alive && e.slotI >= 0).map((e) => e.slotI));
    const free = (from = 0) => { for (let i = from; i < SLOTS.length; i++) if (!used.has(i)) { used.add(i); return i; } return SLOTS.length - 1; };
    const made: Enemy[] = [];
    const add = (kind: EnemyKind, i: number, slotI: number, sx: number, sy: number, row: number, entry: Entry, side: number) => {
      const e = new Enemy(kind, enc.zone, this);
      e.slot = this.enemies.length; e.slots = wave.k.length;
      this.enemies.push(e); enc.enemies.push(e); this.scene.add(e.group);
      e.beginRail(slotI, sx, sy, row, entry, side);
      e.enterT = -i * 0.22; // one after another, not all at once
      made.push(e);
      return e;
    };
    let skiffs = 0;
    wave.k.forEach((kind, i) => {
      if (kind === 'skiff') { const sd = skiffs++ % 2 ? 1 : -1; add(kind, i, -1, sd * 0.42, 0, skiffs * 16, 'ground', sd); return; }
      if (kind === 'gunship') { add(kind, i, -1, 0, 16, 0, 'top', 1); return; }
      const si = free(), [sx, sy, row] = SLOTS[si];
      add(kind, i, si, sx, sy, row, kind === 'drone' ? 'rise' : 'side', sx === 0 ? (i % 2 ? 1 : -1) : Math.sign(sx));
    });
    if (wave.shield !== undefined) {
      const ward = made[wave.shield], big = ward.kind === 'gunship';
      const e = add('shielder', wave.shield, -1, ward.sx, ward.sy + (big ? 44 : 30), ward.row + 22, ward.entry, ward.eSide);
      e.ward = ward; ward.shieldedBy = e;
    }
    if (wave.k.includes('gunship') && this.playerAlive) { this.say('HEAVY GUNSHIP AHEAD', C.red, 2.4); this.radio('gunship', 'nero', ['JACKAL GUNSHIP.', 'THAT IS WHAT HOLDS', 'THE SETTLEMENT.']); }
  }
  // Bring on the next wave of an area now (tests).
  debugWave(zone: number): Enemy[] {
    const enc = this.encounters[zone], n = this.enemies.length;
    enc.active = true; enc.spawned = true;
    if (enc.wave < WAVES[zone].length) this.spawnWave(enc, WAVES[zone][enc.wave++]);
    return this.enemies.slice(n);
  }
  private waves(enc: Encounter, dt: number): void {
    const list = WAVES[enc.zone], z = this.flight.pos.z;
    if (enc.wave >= list.length || !this.playerAlive) return;
    if (z > enc.endZ - 200) { // too late for this area: the fight has moved on
      enc.wave = list.length;
      if (!enc.cleared && enc.enemies.length > 0 && enc.enemies.every((q) => !q.alive && !q.escaped)) this.clearEncounter(enc);
      return;
    }
    // the next wave comes at its place on the route, or sooner if the sky is empty
    const empty = enc.wave > 0 && enc.enemies.every((e) => !e.alive || e.kind === 'turret');
    enc.gapT = empty ? enc.gapT + dt : 0;
    if (z > list[enc.wave].z || enc.gapT > 0.9) { enc.gapT = 0; this.spawnWave(enc, list[enc.wave++]); }
  }

  // A few Hunter Drones guard the rig. They lift off its deck and hold in front of the player.
  spawnArenaDrones(n: number): void {
    const o = this.boss.origin, enc = this.encounters[5];
    n = Math.min(n, 3 - enc.enemies.filter((e) => e.alive && e.kind === 'drone').length); // never more than three in the air
    if (n <= 0) return;
    for (let i = 0; i < n; i++) {
      const e = new Enemy('drone', 5, this);
      e.place(o.x + (i - (n - 1) / 2) * 34, o.y + 62 * RIG_SCALE, o.z + 30 * RIG_SCALE);
      // each takes a free place on the guard ring
      let slot = 0; while (enc.enemies.some((q) => q.alive && q.kind === 'drone' && q.slot === slot)) slot++;
      e.state = 'swarm'; e.slot = slot; e.slots = 3; e.setSize(1.2);
      e.vel.set(0, 40, 0); e.missileT = 1e9; // guns only: the rig throws enough missiles of its own
      this.enemies.push(e); enc.enemies.push(e); this.scene.add(e.group);
    }
    if (this.playerAlive) this.say('HUNTER DRONES LAUNCHED', C.red, 2);
  }

  // Free flight anywhere, with the arena edge switched off (tests).
  debugFree(x: number, y: number, z: number): void {
    this.flight.reset(x, y, z, 0); this.noBounds = true; this.hitCd = 1; this.trailInit = false;
  }

  // ---- power-ups ------------------------------------------------------------------
  addPickup(kind: PickupKind, x: number, y: number, z: number, hidden = false): void {
    let p = this.pickups.find((q) => !q.active && q.kind === kind);
    if (!p) {
      const geo = (this.pickupGeo[kind] ??= pickupModel(kind).geometry(1.15));
      p = { kind, pos: new THREE.Vector3(), mesh: new THREE.Mesh(geo, this.pickupMat), active: false, t: 0, hidden: false };
      this.pickups.push(p); this.scene.add(p.mesh);
    }
    p.hidden = hidden;
    p.active = true; p.t = Math.random() * 6; p.pos.set(x, Math.max(y, this.ground(x, z) + 14), z);
    p.mesh.visible = true; p.mesh.position.copy(p.pos);
  }
  private spawnPickups(afterZ: number): void {
    for (const p of this.pickups) { p.active = false; p.mesh.visible = false; }
    for (const [kind, z, ox, oy] of RAIL_PICKUPS) { if (z <= afterZ) continue; const r = this.railAt(z); this.addPickup(kind, r.x - ox, r.y + oy, z); }
    for (const [kind, x, y, z] of ARENA_PICKUPS) this.addPickup(kind, x, y, z);
    if (HIDDEN_LIFE.z > afterZ) this.addPickup('life', HIDDEN_LIFE.x, HIDDEN_LIFE.y, HIDDEN_LIFE.z, true);
  }
  // A drop from a destroyed enemy, put where the ship can reach it.
  private drop(kind: PickupKind, at: THREE.Vector3): void {
    if (!this.rails) { this.addPickup(kind, at.x, at.y, at.z); return; }
    const z = Math.max(at.z, this.flight.pos.z + 170), r = this.railAt(z);
    this.addPickup(kind, clamp(at.x, r.x - r.hw * 0.7, r.x + r.hw * 0.7), clamp(at.y, r.y - 35, r.y + 35), z);
  }
  private updatePickups(dt: number): void {
    const fl = this.flight, P = fl.pos;
    for (const p of this.pickups) {
      if (!p.active) continue;
      p.t += dt;
      if (this.playerAlive && !this.freezePlayer) {
        const d = p.pos.distanceTo(P);
        // close ones drift to the ship, so a near miss still collects
        if (!p.hidden && d < 62 && d > 0.1) { v1.copy(P).sub(p.pos).multiplyScalar(Math.min(1, (110 * dt) / d)); p.pos.add(v1); }
        if (d < WEAPON.pickupRadius) { this.collect(p); continue; }
        if (this.rails && p.pos.z < P.z - 30) { p.active = false; p.mesh.visible = false; continue; }
      }
      p.mesh.position.set(p.pos.x, p.pos.y + Math.sin(p.t * 2.2) * 1.6, p.pos.z);
      p.mesh.rotation.y = p.t * 2.4;
      if (Math.random() < dt * 9) this.particles.spawn({ x: p.pos.x + rand(-6, 6), y: p.pos.y + rand(-6, 6), z: p.pos.z + rand(-6, 6), vy: 9, life: 0.5, s0: 0.9, s1: 0.3, c0: C.pale, c1: PICKUP_INFO[p.kind].col });
    }
  }
  collect(p: Pickup): void {
    p.active = false; p.mesh.visible = false;
    let text = '';
    if (p.kind === 'missile') { if (this.missileLevel < WEAPON.missileMax) { this.missileLevel++; text = 'HOMING MISSILES X' + this.missileLevel; } }
    else if (p.kind === 'bomb') { if (this.bombs < WEAPON.bombMax) { this.bombs++; text = 'PLASMA BOMB +1'; } }
    else text = this.pw.collect(p.kind);
    if (!text) {
      // nothing more of this kind to carry: a little armour and a score bonus instead
      const before = this.hp; this.hp = Math.min(this.maxHp, this.hp + 10); this.stats.score += POWER.surplusScore;
      text = (this.hp > before ? 'ARMOUR +' + Math.round(this.hp - before) + '  ' : '') + 'BONUS +' + POWER.surplusScore;
    }
    const col = PICKUP_INFO[p.kind].col;
    this.say(text, col, 2.4);
    this.particles.sparks(p.pos.x, p.pos.y, p.pos.z, col, 14, 70);
    this.audio.pickup();
  }

  // Jump to the start of an encounter (debug and tests).
  warp(i: number): void {
    const z = [0, 900, 2250, 3280, 4400, 5700][i] ?? 0;
    this.flight.resetRail(z);
    for (const enc of this.encounters) if (enc.trigZ < z) { enc.active = true; enc.spawned = true; if (enc.zone < 5) enc.wave = WAVES[enc.zone].length; }
    this.hitCd = 1; this.trailInit = false;
  }

  // ---- main step --------------------------------------------------------------
  step(dt: number, c: Controls): void {
    this.time += dt;
    shared.uTime.value = this.time;
    this.warn = '';
    if (this.cine) { this.stepIntro(dt, c); return; }
    if (this.playerAlive && this.freezePlayer) {
      /* results screen: the ship is parked out of shot */
    } else if (this.playerAlive) {
      if (!this.complete) this.stats.time += dt;
      if (c.dodge !== 0 && this.flight.dodge(c.dodge)) {
        this.audio.dodge(); this.rolls++; this.rollHintT = 0;
        const p = this.flight.pos; this.particles.sparks(p.x, p.y, p.z, C.cyan, 10, 46);
      }
      this.rollHintT = Math.max(0, this.rollHintT - dt);
      this.flight.update(dt, c);
      if (this.flight.boosting && !this.wasBoost) this.audio.boostStart();
      this.wasBoost = this.flight.boosting;
      this.collide();
      this.limits(dt);
      this.weapons(dt, c);
      if (this.rails && this.flight.railZ >= ARENA.start) { if (this.introSeen || this.skipIntro) this.enterArena(); else this.startIntro(); }
    } else {
      this.deadT += dt;
      if (this.deadT > 2.4) this.failed = true;
    }
    this.hitCd = Math.max(0, this.hitCd - dt);
    this.volleyT = Math.max(0, this.volleyT - dt); this.missileGapT = Math.max(0, this.missileGapT - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3);
    this.targets.length = 0;
    for (const e of this.enemies) { e.update(dt); if (e.alive) this.targets.push(e); }
    this.boss.update(dt);
    if (this.boss.active) { for (const t of this.boss.turrets) if (t.alive) this.targets.push(t); if (this.boss.core.targetable) this.targets.push(this.boss.core); }
    this.updateLock(dt, c);
    this.updateBolts(dt);
    this.updateBomb(dt);
    this.specials();
    this.pw.update(dt);
    this.updateMissiles(dt);
    this.updatePickups(dt);
    this.flashT = Math.max(0, this.flashT - dt * 2.4);
    this.mission(dt);
    this.effects(dt);
    this.particles.update(dt);
    this.syncShip(dt);
    this.bannerT = Math.max(0, this.bannerT - dt); this.noticeT = Math.max(0, this.noticeT - dt); this.radioT = Math.max(0, this.radioT - dt);
    if (this.completeT >= 0) { this.completeT -= dt; if (this.completeT < 0) this.complete = true; }
    this.audio.engine(this.flight.speed * (this.rails ? 1.7 : 1), this.flight.boosting, this.playerAlive);
    if (this.playerAlive && this.hp < 30 && !this.complete) this.audio.alarm(dt);
    else if (this.playerAlive && this.flight.stalled) this.audio.stallWarn(dt);
  }

  // ---- shield drones and skiffs -------------------------------------------------------------
  // Draws each shield drone's cage and beam, and has Nero call out the new enemies the first time.
  private specials(): void {
    const P = this.flight.pos, R = this.boltR;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.kind === 'skiff' && e.pos.z - P.z < 430 && e.pos.z > P.z) this.radio('skiff', 'nero', ['SAND SKIFFS ON THE', 'CANYON FLOOR. GET', 'LOW AND HIT THEM.']);
      if (e.kind !== 'shielder' || !e.ward || !e.ward.alive) continue;
      const wd = e.ward, c = wd.pos;
      if (c.z - P.z < 520 && c.z > P.z) this.radio('shield', 'nero', ['SHIELD DRONE. NOTHING', 'GETS THROUGH UNTIL', 'IT IS DOWN.']);
      const hit = wd.shieldFlash > 0.3, col = hit ? C.pale : C.teal, wid = hit ? 1.2 : 0.7;
      const s = wd.radius * 1.3 + 3, a = this.time * 1.4;
      for (let k = 0; k < 4; k++) {
        const a0 = a + (k * Math.PI) / 2, a1 = a0 + Math.PI / 2;
        const x0 = Math.cos(a0) * s * 1.2, z0 = Math.sin(a0) * s * 1.2, x1 = Math.cos(a1) * s * 1.2, z1 = Math.sin(a1) * s * 1.2;
        R.add(c.x + x0, c.y, c.z + z0, UPV, s * 2, wid, col);
        v1.set(x1 - x0, 0, z1 - z0); const len = v1.length(); v1.divideScalar(len);
        for (const sy of [-1, 1]) R.add(c.x + (x0 + x1) / 2, c.y + sy * s, c.z + (z0 + z1) / 2, v1, len, wid, col);
      }
      // projector beam from the drone
      v1.copy(c).sub(e.pos); const d = v1.length();
      if (d > 1 && Math.sin(this.time * 38) > -0.6) { v1.divideScalar(d); R.add((c.x + e.pos.x) / 2, (c.y + e.pos.y) / 2, (c.z + e.pos.z) / 2, v1, d, 0.6, C.teal); }
    }
  }
  onShieldHit(e: Enemy, at: THREE.Vector3): void {
    this.particles.sparks(at.x, at.y, at.z, C.teal, 5, 40);
    this.audio.shield();
    if (this.noticeT < 0.3 && this.playerAlive) this.say('SHIELDED. DESTROY THE SHIELD DRONE', C.teal, 1.4);
    void e;
  }
  onShieldDown(e: Enemy): void {
    this.particles.sparks(e.pos.x, e.pos.y, e.pos.z, C.teal, 22, 90);
    if (this.playerAlive) this.say('SHIELD DOWN', C.teal, 1.8);
  }

  // ---- player damage and collisions -----------------------------------------------
  damagePlayer(dmg: number): void {
    if (!this.playerAlive || this.god || this.completeT >= 0 || this.complete) return;
    if (this.pw.invuln > 0 || this.pw.absorb()) return;
    this.hp -= dmg; this.stats.damage += dmg; this.hurtFlash = 1;
    if (this.rolls === 0 && this.rollHints < 4 && this.rollHintT <= 0 && this.hp > 0) { this.rollHints++; this.rollHintT = 4; }
    this.shake(0.5 + dmg * 0.02); this.audio.hurt();
    if (this.hp > 0) this.pw.bigHit(dmg);
    else if (this.pw.revive()) return;
    if (this.hp <= 0) {
      this.hp = 0; this.playerAlive = false; this.deadT = 0;
      const p = this.flight.pos;
      this.particles.explosion(p.x, p.y, p.z, 12, [C.white, C.orange, C.graphite, C.cyan], this.flight.vel.x * 0.4, this.flight.vel.y * 0.4, this.flight.vel.z * 0.4);
      this.audio.explosion(true); this.audio.lose();
      this.rig.root.visible = false; this.shake(1.4);
      this.lockTarget = null; this.locked = false;
    }
  }

  private boxNormal(a: AABB, p: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const cx = (a.x0 + a.x1) / 2, cy = (a.y0 + a.y1) / 2, cz = (a.z0 + a.z1) / 2;
    const dx = (p.x - cx) / ((a.x1 - a.x0) / 2 + 1), dy = (p.y - cy) / ((a.y1 - a.y0) / 2 + 1), dz = (p.z - cz) / ((a.z1 - a.z0) / 2 + 1);
    const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz);
    if (ax >= ay && ax >= az) return out.set(Math.sign(dx), 0, 0);
    if (ay >= az) return out.set(0, Math.sign(dy), 0);
    return out.set(0, 0, Math.sign(dz));
  }

  solidHit(x: number, y: number, z: number, r: number): AABB | null {
    return this.level.solidAt(x, y, z, r) ?? this.boss.solidAt(x, y, z, r);
  }

  // On rails a bump costs armour and slides the ship back toward clear air; it never stops the run.
  private collideRail(): void {
    const fl = this.flight;
    let bumped = false;
    for (let iter = 0; iter < 8; iter++) {
      let a: AABB | null = null, depth = -1;
      for (const pr of PROBES) {
        fl.local(pr, v1);
        const g = this.ground(v1.x, v1.z);
        if (v1.y < g) { depth = g - v1.y; break; }
        a = this.solidHit(v1.x, v1.y, v1.z, 0.6);
        if (a) break;
      }
      if (depth < 0 && !a) break;
      if (!bumped) { bumped = true; v4.copy(v1); }
      if (depth >= 0 && depth < 16 && fl.offY < 30) fl.nudge(0, depth + 2);
      else if (a) {
        // leave the box by its nearest side or top or bottom
        const l = v1.x - a.x0, r = a.x1 - v1.x, d = v1.y - a.y0, u = a.y1 - v1.y, m = Math.min(l, r, d, u);
        if (m > 20) fl.nudge(fl.offX * 0.2, -fl.offY * 0.2 + (Math.abs(fl.offX) + Math.abs(fl.offY) < 3 ? 5 : 0));
        else if (m === l) fl.nudge(-(l + 3), 0); else if (m === r) fl.nudge(r + 3, 0); else if (m === d) fl.nudge(0, -(d + 3)); else fl.nudge(0, u + 3);
      } else fl.nudge(fl.offX * 0.2, -fl.offY * 0.2 + (Math.abs(fl.offX) + Math.abs(fl.offY) < 3 ? 5 : 0));
    }
    if (bumped) {
      fl.offVX *= 0.2; fl.offVY *= 0.2;
      if (this.hitCd <= 0) {
        this.hitCd = 0.9;
        this.damagePlayer(10);
        this.particles.sparks(v4.x, v4.y, v4.z, C.sand, 10, 45);
        this.audio.clank();
      }
    }
    const g = this.ground(fl.pos.x, fl.pos.z) + 1.5;
    if (fl.pos.y < g) fl.nudge(0, g - fl.pos.y);
  }

  private collide(): void {
    const fl = this.flight;
    if (this.rails) { this.collideRail(); this.ram(); return; }
    for (let iter = 0; iter < 3; iter++) {
      let hit = false, depth = 0;
      for (const pr of PROBES) {
        fl.local(pr, v1);
        const g = this.ground(v1.x, v1.z);
        if (v1.y < g) { this.level.terrain.normalAt(v1.x, v1.z, nrm); depth = Math.min(10, g - v1.y); hit = true; break; }
        const a = this.solidHit(v1.x, v1.y, v1.z, 0.6);
        if (a) { this.boxNormal(a, fl.pos, nrm); depth = 2; hit = true; break; }
      }
      if (!hit) break;
      const vn = fl.velDir.dot(nrm);
      const impact = Math.max(0, -vn);
      if (iter === 0) {
        v2.copy(fl.velDir).addScaledVector(nrm, -2 * Math.min(vn, 0)).addScaledVector(nrm, 0.3).normalize();
        fl.redirect(v2, 1);
        fl.speed = Math.max(70, fl.speed * (0.8 - 0.3 * impact));
        if (this.hitCd <= 0) {
          this.hitCd = 0.75;
          this.damagePlayer(Math.round(9 + 30 * impact));
          this.particles.sparks(v1.x, v1.y, v1.z, C.sand, 10, 45);
          this.audio.clank();
        }
      }
      fl.pos.addScaledVector(nrm, depth + 3);
    }
    // never stay under the ground
    const g = this.ground(fl.pos.x, fl.pos.z) + 1.5;
    if (fl.pos.y < g) fl.pos.y = g;
    this.ram();
  }

  // Ramming enemies. On rails only something in front can be rammed.
  private ram(): void {
    const fl = this.flight;
    if (this.hitCd > 0) return;
    for (const e of this.enemies) {
      if (!e.alive || (this.rails && e.pos.z < fl.pos.z - 6)) continue;
      if (e.pos.distanceToSquared(fl.pos) < (e.radius + 2.5) ** 2) {
        this.hitCd = 0.75; e.hit(60, e.pos); this.damagePlayer(18);
        v2.copy(fl.pos).sub(e.pos).normalize();
        if (this.rails) fl.nudge(v2.x * 6, v2.y * 6); else fl.pos.addScaledVector(v2, 6);
        break;
      }
    }
  }

  // The rails end at the boss arena and free flight begins.
  // ---- boss intro ---------------------------------------------------------------------
  // The run stops at the mouth of the arena while the rig wakes up. Fire, missile or bomb skips it.
  cine: { t: number; dur: number } | null = null;
  introSeen = false; // kept across checkpoint retries, so the intro plays once per mission
  skipIntro = false; // tests
  private startIntro(): void {
    this.cine = { t: 0, dur: 7.4 };
    this.clearCanyon();
    for (const b of this.bolts) b.active = false;
    for (const m of this.missiles) m.active = false;
    this.lockTarget = null; this.locked = false; this.lockProgress = 0;
    this.pw.charge = 0; this.pw.blast.active = false;
    this.bannerT = 0; this.noticeT = 0;
    this.radioDone.delete('rixa');
    this.radio('rixa', 'rixa', ['ONE SHIP? THE', 'RESISTANCE MUST BE', 'DESPERATE. BURN IT.'], 5.2);
  }
  private stepIntro(dt: number, c: Controls): void {
    const ci = this.cine!;
    ci.t += dt;
    if (ci.t > 0.7 && ci.t < ci.dur - 0.3 && (c.fire || c.missile || c.bomb)) ci.t = ci.dur;
    this.boss.intro(ci.t, dt);
    this.boss.update(dt);
    this.particles.update(dt);
    this.bannerT = Math.max(0, this.bannerT - dt); this.noticeT = Math.max(0, this.noticeT - dt); this.radioT = Math.max(0, this.radioT - dt);
    this.hurtFlash = 0;
    this.audio.engine(30, false, true);
    if (ci.t >= ci.dur) { this.cine = null; this.introSeen = true; this.radioT = Math.min(this.radioT, 1.5); this.enterArena(); }
  }
  private clearCanyon(): void {
    // whatever was still holding formation in the canyon peels away here
    for (const e of this.enemies) if (e.alive && e.kind !== 'turret' && e.enc < 5) e.escape();
  }

  private enterArena(): void {
    this.flight.toFree();
    this.arenaArmed = false; this.outT = 0;
    this.clearCanyon();
    this.boss.begin();
    if (this.playerAlive) this.say('FREE FLIGHT', C.cyan, 2.6);
  }

  // The arena edge: leave it and the ship barrel-rolls round to face the rig again.
  private limits(dt: number): void {
    const fl = this.flight, p = fl.pos;
    this.outside = false;
    if (this.rails || this.noBounds) return;
    const r = routeAt(p.z);
    const out = Math.abs(p.x - r.cx) > Math.min(ARENA.x, r.hw - 42) || p.z < ARENA.z0 || p.z > ARENA.z1 || p.y > ARENA.y;
    this.outside = out;
    if (fl.autoT > 0) { this.warn = 'TURNING BACK'; this.outT = 0; return; }
    if (!out) { this.arenaArmed = true; this.outT = 0; return; }
    this.outT += dt;
    if ((this.arenaArmed || this.outT > 1.2) && this.completeT < 0 && !this.complete) {
      this.arenaArmed = false; this.outT = 0;
      v2.set(0, clamp(p.y, 80, 170), ARENA.cz);
      fl.startAuto(v2);
      this.audio.dodge();
    }
  }

  // ---- weapons -----------------------------------------------------------------------
  spawnBolt(x: number, y: number, z: number, dir: THREE.Vector3, speed: number, dmg: number, owner: number, col: number, len: number, wid: number): void {
    if (owner === 1 && this.rails && z < this.flight.pos.z + 12) return; // nothing fires from behind on the rails
    for (const b of this.bolts) {
      if (b.active) continue;
      b.active = true; b.x = x; b.y = y; b.z = z; b.vx = dir.x * speed; b.vy = dir.y * speed; b.vz = dir.z * speed;
      b.life = owner === 0 ? WEAPON.boltLife : 3.2; b.dmg = dmg; b.owner = owner; b.col = col; b.len = len; b.wid = wid;
      return;
    }
  }

  private spawnMissile(pos: THREE.Vector3, dir: THREE.Vector3, owner: number, target: Target | null, speed: number, turn: number, dmg: number, life: number): void {
    for (const m of this.missiles) {
      if (m.active) continue;
      m.active = true; m.pos.copy(pos); m.dir.copy(dir).normalize(); m.owner = owner; m.target = target; m.speed = speed; m.turn = turn; m.dmg = dmg; m.life = life; m.smokeT = 0; m.tracking = true;
      return;
    }
  }
  spawnEnemyMissile(pos: THREE.Vector3, dir: THREE.Vector3): void {
    if (this.rails && pos.z < this.flight.pos.z + 60) return;
    this.spawnMissile(pos, dir, 1, null, 150, 58, 10, 6.5);
    if (pos.distanceTo(this.flight.pos) < 700) { this.audio.missile(); this.say('MISSILE INBOUND', C.red, 1.6); }
  }

  private weapons(dt: number, c: Controls): void {
    const fl = this.flight;
    this.missileCd = Math.max(0, this.missileCd - dt);
    this.pw.guns(dt, c);
    if (c.missile) {
      if (this.missileCd > 0) { /* still cooling */ }
      else if (this.locked && this.lockTarget && this.lockTarget.alive) {
        this.missileCd = WEAPON.missileCooldown;
        // one homing missile per power level, spread over what is in view
        const tg = this.salvoTargets(this.missileLevel);
        tg.forEach((t, i) => {
          this.missileSide = -this.missileSide;
          v1.set(this.missileSide * (2.2 + i * 0.9), -1.2, 1); fl.local(v1, v1);
          v2.copy(fl.fwd).addScaledVector(fl.right, this.missileSide * 0.14 * i).addScaledVector(fl.up, 0.07 * i).normalize();
          this.spawnMissile(v1, v2, 0, t, fl.speed + 40, WEAPON.missileTurn, WEAPON.missileDamage, 5);
        });
        this.audio.missile(); this.shake(0.2);
      } else { this.say('NO LOCK', C.red, 0.9); this.audio.clank(); }
    }
    if (c.bomb) {
      if (this.bomb.active) this.detonate();
      else if (this.bombs > 0) {
        this.bombs--;
        const b = this.bomb; b.active = true; b.life = WEAPON.bombFuse; b.speed = fl.speed + 190; b.dir.copy(fl.fwd);
        v1.set(0, -1.2, 7); fl.local(v1, b.pos);
        this.audio.missile(); this.shake(0.25);
      } else { this.say('NO PLASMA BOMBS', C.red, 0.9); this.audio.clank(); }
    }
  }

  // The locked target first, then others near the nose; spare missiles double up.
  private salvoTargets(n: number): Target[] {
    const fl = this.flight, out: Target[] = [this.lockTarget!];
    const near: [number, Target][] = [];
    for (const t of this.targets) {
      if (t === this.lockTarget || !t.targetable || !t.alive || t.shielded) continue;
      v3.copy(t.pos).sub(fl.pos); const d = v3.length();
      const a = v3.dot(fl.fwd) / Math.max(d, 0.01);
      if (d < WEAPON.lockRange * 1.2 && a > Math.cos(45 * D2R)) near.push([-a, t]);
    }
    near.sort((x, y) => x[0] - y[0]);
    for (const [, t] of near) if (out.length < n) out.push(t);
    for (let i = 0; out.length < n; i++) out.push(out[i]);
    return out;
  }

  // ---- plasma bomb: a slow orb that bursts on contact, at the end of its fuse, or on a second press
  private updateBomb(dt: number): void {
    const b = this.bomb;
    if (!b.active) return;
    b.life -= dt;
    b.pos.addScaledVector(b.dir, b.speed * dt);
    let boom = b.life <= 0 || b.pos.y < this.ground(b.pos.x, b.pos.z) + 2 || !!this.solidHit(b.pos.x, b.pos.y, b.pos.z, 1.5);
    if (!boom) for (const t of this.targets) if (t.pos.distanceTo(b.pos) < t.radius + 9) { boom = true; break; }
    if (boom) { this.detonate(); return; }
    const pulse = 3.2 + Math.sin(this.time * 30) * 0.7;
    this.boltR.add(b.pos.x, b.pos.y, b.pos.z, b.dir, pulse, pulse, C.teal);
    this.boltR.add(b.pos.x, b.pos.y, b.pos.z, b.dir, pulse * 0.55, pulse * 0.55, C.pale);
    this.particles.spawn({ x: b.pos.x + rand(-1.5, 1.5), y: b.pos.y + rand(-1.5, 1.5), z: b.pos.z, life: 0.4, s0: 2.2, s1: 0.4, c0: C.pale, c1: C.teal, a0: 1, a1: 0.3 });
  }

  private detonate(): void {
    const b = this.bomb, R = WEAPON.bombRadius;
    if (!b.active) return;
    b.active = false;
    for (const t of [...this.targets]) if (t.alive && t.pos.distanceTo(b.pos) < R + t.radius) t.hit(WEAPON.bombDamage, t.pos);
    for (const q of this.bolts) if (q.active && q.owner === 1 && Math.hypot(q.x - b.pos.x, q.y - b.pos.y, q.z - b.pos.z) < R * 1.15) q.active = false;
    for (const m of this.missiles) if (m.active && m.owner === 1 && m.pos.distanceTo(b.pos) < R * 1.15) m.active = false;
    const P = this.particles;
    P.explosion(b.pos.x, b.pos.y, b.pos.z, 26, [C.teal, C.pale, C.white, C.cyan]);
    for (let i = 0; i < 70; i++) {
      // expanding shell
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = R / 0.45;
      P.spawn({ x: b.pos.x, y: b.pos.y, z: b.pos.z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, life: 0.45, s0: 5, s1: 1.2, c0: C.pale, c1: C.teal, a0: 1, a1: 0.4 });
    }
    this.flashT = 1; this.shake(1.3);
    this.audio.explosion(true); this.audio.bomb();
  }

  private updateLock(dt: number, c: Controls): void {
    const fl = this.flight;
    if (!this.playerAlive) return;
    const angDist = (t: Target): [number, number] => { v3.copy(t.pos).sub(fl.pos); const d = v3.length(); return [Math.acos(clamp(v3.dot(fl.fwd) / Math.max(d, 0.01), -1, 1)) / D2R, d]; };
    if (this.locked && this.lockTarget) {
      const t = this.lockTarget;
      if (!t.alive || !t.targetable || t.shielded) { this.locked = false; this.lockTarget = null; this.lockProgress = 0; return; }
      const [a, d] = angDist(t);
      const cone = c.lock ? 55 : WEAPON.lockCone;
      if (a < cone && d < WEAPON.lockRange * 1.35) this.lockLost = 0; else this.lockLost += dt;
      if (this.lockLost > WEAPON.lockLose) { this.locked = false; this.lockTarget = null; this.lockProgress = 0; }
      return;
    }
    let best: Target | null = null, bestA = WEAPON.lockCone;
    for (const t of this.targets) {
      if (!t.targetable || t.shielded) continue;
      const [a, d] = angDist(t);
      if (d < WEAPON.lockRange && a < bestA) { bestA = a; best = t; }
    }
    if (best) {
      if (best !== this.lockTarget) { this.lockTarget = best; this.lockProgress = 0; this.lockTick = 0; }
      this.lockProgress += dt; this.lockTick -= dt;
      if (this.lockTick <= 0) { this.lockTick = 0.16; this.audio.lockTick(); }
      if (this.lockProgress >= WEAPON.lockTime) { this.locked = true; this.lockLost = 0; this.audio.lockOn(); }
    } else {
      this.lockProgress = Math.max(0, this.lockProgress - dt * 2);
      if (this.lockProgress <= 0) this.lockTarget = null;
    }
  }

  private updateBolts(dt: number): void {
    const fl = this.flight, R = this.boltR;
    R.begin();
    for (const b of this.bolts) {
      if (!b.active) continue;
      const px = b.x, py = b.y, pz = b.z;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt;
      if (b.life <= 0) { b.active = false; continue; }
      if (b.y < this.ground(b.x, b.z)) { b.active = false; this.particles.sparks(px, py, pz, C.sand, 3, 25); continue; }
      // The rig's own fire leaves through its hull: only the player's bolts stop on it.
      if (b.owner === 0 ? this.solidHit(b.x, b.y, b.z, 0.3) : this.level.solidAt(b.x, b.y, b.z, 0.3)) { b.active = false; this.particles.sparks(px, py, pz, C.orange, 3, 25); if (b.owner === 0) this.audio.clank(); continue; }
      const dx = b.x - px, dy = b.y - py, dz = b.z - pz, l2 = dx * dx + dy * dy + dz * dz || 1;
      const near = (c: THREE.Vector3, r: number): boolean => {
        let t = ((c.x - px) * dx + (c.y - py) * dy + (c.z - pz) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = px + dx * t - c.x, qy = py + dy * t - c.y, qz = pz + dz * t - c.z;
        if (qx * qx + qy * qy + qz * qz < r * r) { v4.set(px + dx * t, py + dy * t, pz + dz * t); return true; }
        return false;
      };
      if (b.owner === 0) {
        let done = false;
        for (const t of this.targets) {
          if (near(t.pos, t.radius * 1.15 + 0.8 + (b.wid > 2 ? 1.5 : 0))) { t.hit(b.dmg, v4); this.stats.hits++; done = true; break; }
        }
        if (!done) for (const m of this.missiles) {
          if (m.active && m.owner === 1 && near(m.pos, 4)) { m.active = false; this.particles.explosion(m.pos.x, m.pos.y, m.pos.z, 4, [C.graphite, C.red]); this.audio.explosion(false); done = true; break; }
        }
        if (done) { b.active = false; continue; }
      } else if (this.playerAlive && near(fl.pos, PLAYER.radius * (fl.deflecting ? 2.2 : 1) + b.wid * 0.5)) {
        b.active = false;
        if (fl.deflecting) { this.particles.sparks(v4.x, v4.y, v4.z, C.cyan, 8, 60); this.audio.clank(); this.deflects++; if (this.noticeT < 0.3) this.say('DEFLECTED', C.cyan, 0.7); }
        else { this.particles.sparks(v4.x, v4.y, v4.z, C.red, 6, 40); this.damagePlayer(b.dmg); }
        continue;
      }
      const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) || 1;
      v1.set(b.vx / sp, b.vy / sp, b.vz / sp);
      R.add(b.x, b.y, b.z, v1, b.len, b.wid, b.col);
      if (b.wid > 2) R.add(b.x, b.y, b.z, v1, b.len * 0.6, b.wid * 0.5, C.pale);
    }
  }

  private updateMissiles(dt: number): void {
    const fl = this.flight, R = this.boltR;
    for (const m of this.missiles) {
      if (!m.active) continue;
      m.life -= dt;
      const tp = m.owner === 0 ? (m.target && m.target.alive ? m.target.pos : null) : (this.playerAlive && m.tracking ? fl.pos : null);
      if (tp) {
        const d = tp.distanceTo(m.pos);
        v1.copy(tp);
        if (m.owner === 0 && m.target) v1.addScaledVector(m.target.vel, Math.min(1, d / m.speed) * 0.8);
        v1.sub(m.pos).normalize();
        turnToward(m.dir, v1, m.turn * D2R * dt);
        const hitR = m.owner === 0 ? (m.target!.radius + 3.5) : 5;
        if (d < hitR) {
          m.active = false;
          this.particles.explosion(m.pos.x, m.pos.y, m.pos.z, 5, [C.graphite, C.orange]);
          this.audio.explosion(false);
          if (m.owner === 0) { m.target!.hit(m.dmg, m.pos); this.stats.hits++; } else if (!fl.deflecting) this.damagePlayer(m.dmg);
          continue;
        }
        if (m.owner === 1 && fl.deflecting && d < 170) m.tracking = false;
        if (m.owner === 1 && this.rails && m.pos.z < fl.pos.z - 12) { m.tracking = false; m.life = Math.min(m.life, 0.5); }
      }
      const vmax = m.owner === 0 ? Math.max(WEAPON.missileSpeed + 120, fl.speed + 170) : 178;
      m.speed = Math.min(vmax, m.speed + (m.owner === 0 ? 420 : 40) * dt);
      m.pos.addScaledVector(m.dir, m.speed * dt);
      if (m.life <= 0 || m.pos.y < this.ground(m.pos.x, m.pos.z) || this.solidHit(m.pos.x, m.pos.y, m.pos.z, 0.5)) {
        m.active = false; this.particles.explosion(m.pos.x, m.pos.y, m.pos.z, 4, [C.graphite, C.orange]);
        if (m.pos.distanceTo(fl.pos) < 500) this.audio.explosion(false);
        continue;
      }
      m.smokeT -= dt;
      if (m.smokeT <= 0) {
        m.smokeT = 0.025;
        this.particles.spawn({ x: m.pos.x - m.dir.x * 2, y: m.pos.y - m.dir.y * 2, z: m.pos.z - m.dir.z * 2, life: 0.5, s0: 1.3, s1: 2.4, c0: m.owner === 0 ? C.pale : C.orange, c1: m.owner === 0 ? C.steel : C.smoke, a0: 0.9, a1: 0.15 });
      }
      R.add(m.pos.x, m.pos.y, m.pos.z, m.dir, 4.5, 1.3, m.owner === 0 ? C.white : C.darkred);
      R.add(m.pos.x - m.dir.x * 3, m.pos.y - m.dir.y * 3, m.pos.z - m.dir.z * 3, m.dir, 2, 1, m.owner === 0 ? C.orange : C.yellow);
    }
    R.end();
  }

  // ---- mission flow ---------------------------------------------------------------------
  onEnemyKilled(e: Enemy): void {
    this.stats.kills++; this.stats.score += e.stats.score;
    if (e.kind === 'shielder' && this.playerAlive) this.drop(e.enc === 2 ? 'shield' : 'repair', e.pos);
    if (this.lockTarget === e) { this.lockTarget = null; this.locked = false; this.lockProgress = 0; }
    if (e.enc === 5) { if (e.kind === 'turret' && this.boss.turrets.some((t) => t.alive)) this.say('TURRET DOWN', C.amber, 1.6); return; }
    const enc = this.encounters[e.enc];
    if (e.kind === 'gunship' && this.playerAlive) {
      // the gunship drops a plasma bomb where the ship can reach it
      this.drop('bomb', e.pos);
    }
    if (enc && !enc.cleared && enc.wave >= WAVES[enc.zone].length && enc.enemies.every((q) => !q.alive && !q.escaped)) this.clearEncounter(enc);
  }
  onEnemyEscaped(e: Enemy): void {
    if (this.lockTarget === e) { this.lockTarget = null; this.locked = false; this.lockProgress = 0; }
  }

  private clearEncounter(enc: Encounter): void {
    enc.cleared = true; this.stats.objectives++;
    if (enc.zone < 5 && this.playerAlive) {
      const before = this.hp; this.hp = Math.min(this.maxHp, this.hp + PLAYER.clearRepair);
      this.say(this.hp > before ? 'AREA CLEAR  ARMOUR +' + Math.round(this.hp - before) : 'AREA CLEAR', C.cyan, 2.6);
      this.audio.clear();
    }
  }

  onBossDying(): void { this.lockTarget = null; this.locked = false; this.banner('COMMAND CORE CRITICAL', '', 3); for (const b of this.bolts) if (b.owner === 1) b.active = false; for (const m of this.missiles) if (m.owner === 1) m.active = false; }
  onBossDestroyed(): void {
    this.radio('win', 'nero', ['COMMAND RIG IS DOWN.', 'KORAN CAN BREATHE.'], 6);
    const enc = this.encounters[5]; if (!enc.cleared) { enc.cleared = true; this.stats.objectives++; }
    this.stats.score += 2000;
    this.completeT = 3.2; this.audio.win();
  }

  get objectiveText(): string {
    const enc = this.encounters[this.zone];
    if (!enc) return '';
    if (enc.cleared) return this.zone < 5 ? 'AREA CLEAR' : 'RIG DESTROYED';
    if (this.zone === 5) return this.boss.state === 'core' ? 'DESTROY THE COMMAND CORE' : 'DESTROY BOTH RIG TURRETS';
    return enc.label;
  }
  get objectiveLeft(): number { const enc = this.encounters[this.zone]; return enc ? enc.enemies.filter((e) => e.alive).length : 0; }

  private mission(dt: number): void {
    const p = this.flight.pos;
    let z = 0;
    for (let i = 0; i < ZONES.length; i++) if (p.z >= ZONES[i].z) z = i;
    this.zone = z;
    if (z !== this.msgZone && this.playerAlive) {
      this.msgZone = z;
      this.banner('KORAN / ' + ZONES[z].name, this.encounters[z].cleared ? '' : this.encounters[z].label, 3.6);
      if (z === 5 && !this.encounters[5].cleared) this.audio.bossWarning();
      if (z === 0) this.radio('start', 'nero', ['SUNLANCE N-01 OVER', 'KORAN. DROPPING INTO', 'THE CANYON.']);
      if (z === 4) this.radio('storm', 'nero', ['DUST STORM AHEAD.', 'EYES ON THE SCOPE.']);
    }
    for (const enc of this.encounters) {
      if (!enc.active && p.z > enc.trigZ) { enc.active = true; enc.spawned = true; }
      if (enc.active && enc.zone < 5 && this.rails) this.waves(enc, dt);
    }
    if (!this.checkpoint && p.z > CHECKPOINT.z && this.playerAlive) { this.checkpoint = true; this.saved = { missileLevel: this.missileLevel, bombs: this.bombs }; this.pw.save(); this.say('CHECKPOINT REACHED', C.cyan, 2.5); }
    // dust storm thickens the fog
    const s = clamp((p.z - STORM.z0) / 260, 0, 1) * clamp((STORM.z1 - p.z) / 260, 0, 1);
    this.storm += (s - this.storm) * Math.min(1, dt * 2);
    shared.uStorm.value = this.storm;
    shared.uFogNear.value = 260 + (15 - 260) * this.storm;
    shared.uFogFar.value = 1650 + (330 - 1650) * this.storm;
    shared.uFogCol.value.copy(FOG_CLEAR).lerp(FOG_STORM, this.storm);
  }

  // ---- trails, dust, exhaust ---------------------------------------------------------------
  private effects(dt: number): void {
    const fl = this.flight, P = this.particles;
    if (this.playerAlive) {
      // engine trails laid along the path actually flown
      fl.local(this.rig.engineL, v1); fl.local(this.rig.engineR, v2);
      if (!this.trailInit) { this.trailL.copy(v1); this.trailR.copy(v2); this.trailInit = true; }
      const boost = fl.boosting;
      const n = Math.min(8, Math.max(1, Math.ceil(v1.distanceTo(this.trailL) / 2.4)));
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        for (const [a, b] of [[this.trailL, v1], [this.trailR, v2]] as [THREE.Vector3, THREE.Vector3][]) {
          P.spawn({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, life: boost ? 0.5 : 0.2, s0: boost ? 1.1 : 0.7, s1: 0.25, c0: boost ? C.pale : C.cyan, c1: C.blue, a0: 1, a1: 0.3 });
        }
      }
      this.trailL.copy(v1); this.trailR.copy(v2);
      // wingtip vapour in hard manoeuvres
      const g = Math.hypot(fl.pitchRate / TUNE.pitch, fl.yawRate / TUNE.yaw);
      if (g > 0.7 || boost || Math.abs(fl.rollRate) > 300) {
        for (const sx of [6.2, -6.2]) { v3.set(sx, -0.2, -4.6); fl.local(v3, v3); P.spawn({ x: v3.x, y: v3.y, z: v3.z, life: 0.45, s0: 0.3, c0: C.pale, a0: 1, a1: 0.5 }); }
      }
    }
    // dust motes ahead of the ship; thick puffs inside the storm
    this.dustT += dt * (26 + this.storm * 230 + fl.speed * 0.12);
    const low = fl.pos.y - this.ground(fl.pos.x, fl.pos.z) < 90;
    while (this.dustT > 1) {
      this.dustT -= 1;
      const d = rand(40, 190), sx = rand(-75, 75), sy = rand(-40, 40);
      v3.copy(fl.pos).addScaledVector(fl.velDir, d).addScaledVector(fl.right, sx).addScaledVector(fl.up, sy);
      if (v3.y < this.ground(v3.x, v3.z)) continue;
      if (this.storm > 0.2 && Math.random() < 0.3) P.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: 26, vy: rand(-3, 3), vz: -12, life: 1.3, s0: rand(7, 16), c0: Math.random() < 0.5 ? C.sand : C.desert2, a0: 0.34, a1: 0.05 });
      else if (this.storm > 0.2 || low) P.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: 12 + this.storm * 30, vz: -6, life: 0.9, s0: 0.6, c0: C.sandHi, a0: 0.9, a1: 0.3 });
    }
  }

  // ---- visuals for the ship ---------------------------------------------------------------------
  private syncShip(dt: number): void {
    const fl = this.flight, r = this.rig;
    r.root.position.copy(fl.pos); r.root.quaternion.copy(fl.q);
    r.tilt.rotation.z = fl.bank;
    const k = clamp((fl.speed - TUNE.cruise) / (TUNE.boostSpeed - TUNE.cruise), 0, 1);
    const sweep = k * 0.3;
    r.wingL.rotation.y = sweep; r.wingR.rotation.y = -sweep;
    const pi = fl.pitchRate / TUNE.pitch, ri = fl.rollRate / TUNE.roll;
    r.flapL.rotation.x = clamp(-pi * 0.5 + ri * 0.5, -0.6, 0.6); r.flapR.rotation.x = clamp(-pi * 0.5 - ri * 0.5, -0.6, 0.6);
    const thr = clamp((fl.speed - 40) / 150, 0.15, 1) + (fl.throttleIn > 0 ? 0.25 : 0);
    const fk = Math.random() * 0.25 + 0.85;
    const len = fl.boosting ? 5.5 * fk : (0.7 + thr * 1.5) * fk;
    const wid = fl.boosting ? 1.05 : 0.8;
    for (const f of [r.flameL, r.flameR]) f.scale.set(wid, wid, len);
    for (const f of [r.coreL, r.coreR]) f.scale.set(wid * 0.5, wid * 0.5, len * 1.25);
    shared.uShip.value.copy(this.playerAlive ? fl.pos : v1.set(0, -9999, 0));
    void dt;
  }

  // Park the ship on the plateau pad for the menu.
  menuPose(): void {
    const pad = this.level.padPos;
    this.flight.reset(pad.x, pad.y + 4.6, pad.z, 35);
    this.flight.speed = 0;
    this.rig.root.visible = true;
    this.syncShip(0);
    for (const f of [this.rig.flameL, this.rig.flameR, this.rig.coreL, this.rig.coreR]) f.scale.set(0.001, 0.001, 0.001);
    shared.uStorm.value = 0; shared.uFogNear.value = 260; shared.uFogFar.value = 1650; shared.uFogCol.value.copy(FOG_CLEAR);
    this.particles.clear(); this.particles.update(0);
    this.boltR.begin(); this.boltR.end();
  }
}
