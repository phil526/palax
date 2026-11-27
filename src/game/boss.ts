import * as THREE from 'three';
import { BOSS } from '../config';
import { C } from '../palette';
import { JACKAL_MARK } from '../entities/models';
import { VoxModel } from '../render/voxel';
import { voxMaterial } from '../render/materials';
import { AABB, BOSS_POS } from '../level/koran';
import { Enemy } from './enemies';
import { D2R, Target, rand } from './types';
import type { World } from './world';

export type BossState = 'dormant' | 'turrets' | 'opening' | 'core' | 'dying' | 'dead';

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion();

function hullModel(): VoxModel {
  const m = new VoxModel();
  // crawler tracks
  m.sym(54, 7, 0, 24, 14, 104, C.graphite);
  for (let z = -48; z <= 48; z += 12) m.sym(54, 14.6, z, 26, 1.6, 5, C.rustDeep, false, false);
  m.sym(54, 7, 0, 25, 6, 96, C.shadow, false, false);
  // hull and deck
  m.box(0, 20, 0, 96, 14, 92, C.rust2);
  m.box(0, 28.5, -6, 84, 4, 76, C.gunmetal);
  m.box(-28, 22, 46.6, 22, 8, 1.6, C.sand, false, false);
  m.box(24, 20, 46.6, 26, 10, 1.6, C.desert2, false, false);
  m.box(-8, 17, 46.8, 10, 6, 1.6, C.darkred, false, false);
  m.sym(48.6, 22, -18, 1.6, 8, 30, C.sand, false, false);
  m.sym(48.6, 19, 24, 1.6, 9, 18, C.rustDeep, false, false);
  // ram scoop with teeth
  m.box(0, 10, 55, 84, 12, 16, C.graphite);
  m.box(0, 5, 65, 90, 8, 6, C.rustDeep);
  for (let x = -40; x <= 40; x += 16) m.box(x, 4, 70, 7, 7, 5, C.steel);
  // command tower
  m.box(0, 46, -34, 30, 34, 22, C.graphite);
  m.box(0, 56, -22.6, 22, 6, 1.6, C.amber, true, false);
  m.box(0, 46, -22.6, 14, 3, 1.6, C.amber, true, false);
  m.box(0, 65, -34, 36, 4, 28, C.rust);
  m.box(9, 79, -38, 2, 24, 2, C.steel, false, false);
  m.box(9, 92, -38, 3, 3, 3, C.red, true, false);
  m.box(-8, 71, -30, 10, 8, 3, C.steel, false, false);
  // exhaust stacks
  m.sym(27, 48, -40, 8, 38, 8, C.rustDeep);
  m.sym(27, 68, -40, 10, 3, 10, C.graphite);
  // scrap crane
  m.box(-34, 38, 20, 8, 16, 8, C.rust);
  m.box(-34, 49, 36, 6, 6, 46, C.desert2);
  m.box(-34, 41, 56, 1.6, 12, 1.6, C.steel, false, false);
  m.box(-34, 33, 56, 9, 6, 9, C.orange, false, false);
  // cargo and deck gun
  m.box(30, 35, 28, 16, 9, 22, C.desert);
  m.box(30, 41, 22, 10, 4, 10, C.darkred);
  m.box(0, 34, 36, 12, 7, 12, C.graphite);
  m.box(0, 36, 45, 4, 4, 10, C.shadow);
  m.box(0, 36, 50.4, 2.6, 2.6, 1, C.magma, true, false);
  // turret sponsons and core plinth
  m.sym(64, 23, 14, 22, 8, 24, C.gunmetal);
  m.box(0, 33, 6, 32, 5, 32, C.graphite);
  m.box(0, 39, 6, 6, 8, 6, C.steel);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 15, 48, 6 + sz * 15, 2.4, 26, 2.4, C.rustDeep, false, false);
  // Jackal banners with the pale mark, on the tower front and at the stern
  m.sym(40, 44, -44, 1.4, 20, 1.4, C.graphite, false, false);
  m.sym(44, 49, -44, 7, 9, 1, C.red, false, false);
  m.sym(19.2, 52, -22.2, 7, 22, 1, C.red, false, false);
  m.sym(19.2, 62.2, -22.1, 7.6, 1.8, 1.2, C.darkred, false, false);
  for (const sx of [-1, 1]) for (let r = 0; r < JACKAL_MARK.length; r++) for (let c = 0; c < 7; c++) {
    if (JACKAL_MARK[r][c] === '1') m.box(sx * 19.2 + (c - 3) * 0.9, 58 - r * 1.7, -21.8, 0.9, 1.7, 1.2, C.pale, false, false);
  }
  // orange tarps over the cargo deck, work lamps in Jackal teal
  m.box(30, 44.5, 28, 22, 1, 26, C.orange, false, false);
  m.box(30, 43.6, 14.4, 22, 1, 1.6, C.rust2, false, false);
  for (const sx of [20, 40]) for (const sz of [16, 40]) m.box(sx, 39, sz, 1.2, 10, 1.2, C.graphite, false, false);
  m.box(-30, 31.5, -30, 20, 1, 16, C.amber, false, false);
  m.sym(47, 31, 44, 2, 3, 2, C.teal, true, false);
  m.sym(47, 31, -44, 2, 3, 2, C.teal, true, false);
  m.box(-34, 53, 20, 3, 3, 3, C.teal, true, false);
  m.sym(14, 60, -22.6, 3, 3, 1.6, C.teal, true, false);
  for (const b of m.boxes) b.z = -b.z; // the ram faces the canyon the player arrives from
  return m;
}

function shieldModel(): VoxModel {
  const m = new VoxModel();
  m.box(0, 49, 6 + 14, 28, 24, 2.4, C.rust); m.box(0, 49, 6 - 14, 28, 24, 2.4, C.rust);
  m.box(14, 49, 6, 2.4, 24, 28, C.desert2); m.box(-14, 49, 6, 2.4, 24, 28, C.desert2);
  m.box(0, 62, 6, 31, 2.4, 31, C.gunmetal);
  m.box(0, 49, 6 + 15.4, 12, 4, 0.8, C.darkred, false, false);
  m.box(0, 49, 6 - 15.4, 12, 4, 0.8, C.darkred, false, false);
  for (const b of m.boxes) b.z = -b.z;
  return m;
}

// Scrap-Hauler Command Rig: knock out both turrets, then the exposed core.
export class ScrapHauler {
  group = new THREE.Group();
  state: BossState = 'dormant';
  turrets: Enemy[] = [];
  core: Target;
  coreMesh: THREE.Mesh;
  coreMat: THREE.ShaderMaterial;
  hullMat: THREE.ShaderMaterial;
  shield: THREE.Mesh;
  shieldBox: AABB;
  shieldUp = true;
  t = 0; shellT = 2; volleyT = 3; missileT = 5; smokeT = 0; charging = false; boomT = 0; flash = 0;
  origin = BOSS_POS.clone();
  colours: number[];

  constructor(private w: World) {
    const o = this.origin;
    o.y = w.ground(o.x, o.z);
    const hull = hullModel();
    this.colours = hull.colours();
    this.hullMat = voxMaterial();
    const hm = hull.mesh(this.hullMat, 1);
    this.group.add(hm);
    this.shield = shieldModel().mesh(this.hullMat, 1);
    this.group.add(this.shield);
    this.coreMat = voxMaterial({ unlit: true, fogAmt: 0.4 });
    const cm = new VoxModel().box(0, 0, 0, 14, 14, 14, C.magma, true).box(0, 0, 0, 9, 15, 9, C.amber, true).box(0, 0, 0, 15, 9, 9, C.amber, true).box(0, 0, 0, 9, 9, 15, C.amber, true);
    this.coreMesh = cm.mesh(this.coreMat, 1);
    this.coreMesh.position.set(0, 50, -6);
    this.group.add(this.coreMesh);
    this.group.position.copy(o);
    // collisions for the big hull pieces
    for (const b of hull.boxes) {
      if (!b.solid || b.w * b.h * b.d < 400) continue;
      w.level.addSolid({ x0: o.x + b.x - b.w / 2, x1: o.x + b.x + b.w / 2, y0: o.y + b.y - b.h / 2, y1: o.y + b.y + b.h / 2, z0: o.z + b.z - b.d / 2, z1: o.z + b.z + b.d / 2 });
    }
    this.shieldBox = { x0: o.x - 16, x1: o.x + 16, y0: o.y + 36, y1: o.y + 64, z0: o.z - 6 - 16, z1: o.z - 6 + 16 };
    const self = this;
    this.core = {
      pos: new THREE.Vector3(o.x, o.y + 50, o.z - 6), vel: new THREE.Vector3(), radius: 10, hp: BOSS.coreHp, maxHp: BOSS.coreHp,
      alive: true, targetable: false, name: 'COMMAND CORE',
      hit(dmg: number, at: THREE.Vector3) { self.hitCore(dmg, at); },
    };
    for (const sx of [1, -1]) {
      const t = new Enemy('turret', 5, w);
      t.stats = { ...t.stats, hp: BOSS.turretHp, fire: BOSS.turretFire, damage: BOSS.turretDamage, name: 'RIG TURRET' };
      t.hp = t.maxHp = BOSS.turretHp; t.name = 'RIG TURRET';
      t.place(o.x + sx * 64, o.y + 27, o.z - 14);
      t.fireT = 1 + (sx > 0 ? 0 : 0.75);
      this.turrets.push(t);
    }
  }

  get totalHp(): number { return Math.max(0, this.core.hp) + this.turrets.reduce((s, t) => s + Math.max(0, t.hp), 0); }
  get totalMax(): number { return BOSS.coreHp + BOSS.turretHp * 2; }
  get active(): boolean { return this.state !== 'dormant' && this.state !== 'dead'; }

  reset(): void {
    this.state = 'dormant'; this.shieldUp = true; this.shield.position.y = 0; this.shield.visible = true;
    this.core.hp = BOSS.coreHp; this.core.alive = true; this.core.targetable = false;
    this.coreMesh.visible = true; this.hullMat.uniforms.uFlash.value = 0;
    this.shellT = 2; this.volleyT = 3; this.missileT = 5; this.charging = false;
    for (const t of this.turrets) { t.hp = t.maxHp; t.alive = true; t.targetable = true; t.head!.visible = true; t.group.visible = true; t.fireT = 1.5; }
  }

  private hitCore(dmg: number, at: THREE.Vector3): void {
    if (this.state !== 'core') return;
    this.core.hp -= dmg; this.flash = 1;
    this.w.particles.sparks(at.x, at.y, at.z, C.yellow, 5, 40);
    this.w.audio.hit();
    if (this.core.hp <= 0) {
      this.core.hp = 0; this.core.alive = false; this.core.targetable = false;
      this.state = 'dying'; this.t = 3.4;
      this.w.onBossDying();
    }
  }

  update(dt: number): void {
    const w = this.w, P = w.flight.pos, o = this.origin;
    for (const t of this.turrets) { if (this.state === 'dormant' || this.state === 'dying' || this.state === 'dead') { t.flash = Math.max(0, t.flash - dt * 6); t.mat.uniforms.uFlash.value = 0; } else t.update(dt); }
    const dist = P.distanceTo(this.core.pos);
    // stack smoke
    this.smokeT -= dt;
    if (this.smokeT <= 0 && dist < 1500 && this.state !== 'dead') {
      this.smokeT = 0.16;
      const sx = Math.random() < 0.5 ? 27 : -27;
      w.particles.spawn({ x: o.x + sx, y: o.y + 72, z: o.z + 40, vx: rand(-2, 2) + 6, vy: rand(10, 16), vz: rand(-2, 2), life: 2.2, s0: 5, s1: 11, c0: C.smoke, c1: C.dusk2, a0: 0.7, a1: 0.08 });
    }
    this.flash = Math.max(0, this.flash - dt * 7);
    this.coreMat.uniforms.uFlash.value = this.flash > 0.3 ? 1 : 0;
    const pulse = 1 + Math.sin(w.time * 6) * 0.06 + (this.charging ? 0.25 : 0);
    this.coreMesh.scale.setScalar(pulse);
    this.coreMesh.rotation.y += dt * (this.state === 'core' ? 1.6 : 0.4);

    switch (this.state) {
      case 'dormant':
        if (w.encounterActive(5)) { this.state = 'turrets'; w.spawnArenaDrones(3); }
        break;
      case 'turrets':
        this.shells(dt, dist, 2.8);
        if (this.turrets.every((t) => !t.alive)) {
          this.state = 'opening'; this.t = 1.8;
          w.banner('ARMOUR SHUTTERS FAILING', 'HIT THE COMMAND CORE', 3);
          w.audio.bossWarning();
        }
        break;
      case 'opening':
        this.t -= dt;
        this.shield.position.y = -27 * (1 - Math.max(0, this.t) / 1.8);
        if (Math.random() < dt * 14) w.particles.sparks(o.x + rand(-14, 14), o.y + 40, o.z - 6 + rand(-14, 14), C.orange, 3, 30);
        if (this.t <= 0) { w.radio('core', 'rixa', ['THE CORE IS OPEN!', 'ALL GUNS ON THAT', 'FIGHTER!'], 4); this.state = 'core'; w.spawnArenaDrones(2); this.shieldUp = false; this.core.targetable = true; this.shield.visible = false; this.volleyT = 2.2; }
        break;
      case 'core': {
        const low = this.core.hp < this.core.maxHp * 0.5;
        this.shells(dt, dist, low ? 3.0 : 3.8);
        if (dist < 1000 && w.playerAlive) {
          this.volleyT -= dt;
          if (this.volleyT < 0.8 && !this.charging) { this.charging = true; w.audio.charge(); }
          if (this.volleyT <= 0) {
            this.charging = false; this.volleyT = low ? 2.5 : 3.4;
            this.volley(low ? 7 : 5);
          }
          if (this.core.hp < this.core.maxHp * 0.65) {
            this.missileT -= dt;
            if (this.missileT <= 0) {
              this.missileT = low ? 5 : 7;
              v1.set(o.x + (Math.random() < 0.5 ? 27 : -27), o.y + 74, o.z + 40);
              w.spawnEnemyMissile(v1, UP);
            }
          }
        }
        break;
      }
      case 'dying':
        this.t -= dt; this.boomT -= dt;
        if (this.boomT <= 0) {
          this.boomT = 0.13;
          w.particles.explosion(o.x + rand(-55, 55), o.y + rand(10, 60), o.z + rand(-45, 50), rand(6, 13), this.colours);
          w.audio.explosion(false); w.shake(0.35);
        }
        if (this.t <= 0) {
          this.state = 'dead';
          for (let i = 0; i < 5; i++) w.particles.explosion(o.x + rand(-30, 30), o.y + rand(20, 50), o.z + rand(-30, 30), 22, this.colours);
          w.audio.explosion(true); w.shake(1.6);
          this.coreMesh.visible = false;
          this.hullMat.uniforms.uFlash.value = 0.62;
          (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.navy);
          w.onBossDestroyed();
        }
        break;
      case 'dead':
        if (Math.random() < dt * 5) w.particles.spawn({ x: o.x + rand(-45, 45), y: o.y + rand(25, 45), z: o.z + rand(-40, 40), vy: rand(10, 20), life: 2.5, s0: 6, s1: 14, c0: C.smoke, c1: C.dusk, a0: 0.8, a1: 0.05 });
        break;
    }
  }

  // Slow, heavy shells from the deck gun.
  private shells(dt: number, dist: number, interval: number): void {
    const w = this.w;
    this.shellT -= dt;
    if (this.shellT > 0 || dist > 950 || !w.playerAlive) return;
    v1.set(this.origin.x, this.origin.y + 40, this.origin.z - 52);
    if (!w.level.terrain.lineClear(v1, w.flight.pos)) { this.shellT = 0.4; return; }
    this.shellT = interval;
    const sp = 185, d = v1.distanceTo(w.flight.pos);
    v2.copy(w.flight.pos).addScaledVector(w.flight.vel, (d / sp) * 0.8).sub(v1).normalize();
    w.spawnBolt(v1.x, v1.y, v1.z, v2, sp, BOSS.shellDamage, 1, C.amber, 5, 3.2);
    w.audio.enemyLaser();
  }

  // Fan of bolts from the core, telegraphed by the charge-up.
  private volley(n: number): void {
    const w = this.w, c = this.core.pos, sp = 235;
    const d = c.distanceTo(w.flight.pos);
    v2.copy(w.flight.pos).addScaledVector(w.flight.vel, (d / sp) * 0.7).sub(c).normalize();
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 7.5 * D2R;
      v1.copy(v2).applyQuaternion(tq.setFromAxisAngle(UP, a));
      w.spawnBolt(c.x + v1.x * 12, c.y + v1.y * 12, c.z + v1.z * 12, v1, sp, BOSS.volleyDamage, 1, C.magma, 6, 1.6);
    }
    w.audio.enemyLaser(); w.audio.explosion(false);
  }
}
