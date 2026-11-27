import * as THREE from 'three';
import { BOSS } from '../config';
import { C } from '../palette';
import { TURRET_SCALE } from '../entities/models';
import { RIG, rigBeacons, rigCrane, rigHull, rigJaw, rigLights, rigPlinth, rigRadar, rigShield, rigSponson } from '../entities/scraphauler';
import { VoxModel } from '../render/voxel';
import { voxMaterial } from '../render/materials';
import { AABB, BOSS_POS } from '../level/koran';
import { Enemy } from './enemies';
import { D2R, Target, clamp, ease, rand } from './types';
import type { World } from './world';

export type BossState = 'dormant' | 'turrets' | 'opening' | 'core' | 'dying' | 'dead';

const TSCALE = 1.6; // the rig's turrets are bigger than the canyon's
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion();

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
  // moving parts
  lights: THREE.Mesh; beacons: THREE.Mesh; jaw: THREE.Mesh; radar: THREE.Mesh; crane: THREE.Mesh;
  plinthMat: THREE.ShaderMaterial; sponsonMats: THREE.ShaderMaterial[] = []; // parts that flash white when hit
  jawOpen = 0; jawWant = 0;
  rise = 0; // turrets: 0 stowed in their sponsons, 1 raised
  power = 0; // 0 asleep, 1 fully awake (fills the boss bar during the intro)
  t = 0; shellT = 2; volleyT = 3; missileT = 5; smokeT = 0; charging = false; boomT = 0; flash = 0;
  origin = BOSS_POS.clone();
  colours: number[];

  constructor(private w: World) {
    const o = this.origin;
    o.y = w.ground(o.x, o.z);
    const hull = rigHull();
    this.colours = hull.colours();
    this.hullMat = voxMaterial();
    this.group.add(hull.mesh(this.hullMat, 1));
    const parts = [hull];
    this.plinthMat = voxMaterial();
    const plinth = rigPlinth(); parts.push(plinth); this.group.add(plinth.mesh(this.plinthMat, 1));
    for (const sx of [1, -1]) { const sp = rigSponson(sx), mat = voxMaterial(); parts.push(sp); this.sponsonMats.push(mat); this.group.add(sp.mesh(mat, 1)); }
    this.shield = rigShield().mesh(this.hullMat, 1);
    this.group.add(this.shield);
    const glow = voxMaterial();
    this.lights = rigLights().mesh(glow, 1); this.group.add(this.lights);
    this.beacons = rigBeacons().mesh(glow, 1); this.group.add(this.beacons);
    this.jaw = rigJaw().mesh(this.hullMat, 1); this.jaw.position.set(0, RIG.jaw.y, RIG.jaw.z); this.group.add(this.jaw);
    this.radar = rigRadar().mesh(this.hullMat, 1); this.radar.position.set(RIG.radar.x, RIG.radar.y, RIG.radar.z); this.group.add(this.radar);
    this.crane = rigCrane().mesh(this.hullMat, 1); this.crane.position.set(RIG.crane.x, RIG.crane.y, RIG.crane.z); this.group.add(this.crane);
    this.coreMat = voxMaterial({ unlit: true, fogAmt: 0.4 });
    const cm = new VoxModel().box(0, 0, 0, 17, 17, 17, C.magma, true).box(0, 0, 0, 11, 19, 11, C.amber, true).box(0, 0, 0, 19, 11, 11, C.amber, true).box(0, 0, 0, 11, 11, 19, C.amber, true);
    this.coreMesh = cm.mesh(this.coreMat, 1);
    this.coreMesh.position.set(0, RIG.core.y, RIG.core.z);
    this.group.add(this.coreMesh);
    this.group.position.copy(o);
    // collisions for the big hull pieces, the jaw and the crane pedestal
    for (const part of parts) for (const b of part.boxes) {
      if (!b.solid || b.w * b.h * b.d < 400) continue;
      w.level.addSolid({ x0: o.x + b.x - b.w / 2, x1: o.x + b.x + b.w / 2, y0: o.y + b.y - b.h / 2, y1: o.y + b.y + b.h / 2, z0: o.z + b.z - b.d / 2, z1: o.z + b.z + b.d / 2 });
    }
    w.level.addSolid({ x0: o.x - 50, x1: o.x + 50, y0: o.y + 6, y1: o.y + 32, z0: o.z - 130, z1: o.z - 84 });
    w.level.addSolid({ x0: o.x + RIG.crane.x - 8, x1: o.x + RIG.crane.x + 8, y0: o.y + 50, y1: o.y + 74, z0: o.z + RIG.crane.z - 8, z1: o.z + RIG.crane.z + 18 });
    const sh = RIG.shield;
    this.shieldBox = { x0: o.x - sh.half, x1: o.x + sh.half, y0: o.y + sh.y0, y1: o.y + sh.y1, z0: o.z + RIG.core.z - sh.half, z1: o.z + RIG.core.z + sh.half };
    const self = this;
    this.core = {
      pos: new THREE.Vector3(o.x, o.y + RIG.core.y, o.z + RIG.core.z), vel: new THREE.Vector3(), radius: 12, hp: BOSS.coreHp, maxHp: BOSS.coreHp,
      alive: true, targetable: false, name: 'COMMAND CORE',
      hit(dmg: number, at: THREE.Vector3) { self.hitCore(dmg, at); },
    };
    for (const sx of [1, -1]) {
      const t = new Enemy('turret', 5, w);
      t.stats = { ...t.stats, hp: BOSS.turretHp, fire: BOSS.turretFire, damage: BOSS.turretDamage, name: 'RIG TURRET' };
      t.hp = t.maxHp = BOSS.turretHp; t.name = 'RIG TURRET';
      t.place(o.x + sx * RIG.turret.x, o.y + RIG.turret.y, o.z + RIG.turret.z);
      t.group.scale.setScalar(TSCALE); t.pos.y = o.y + RIG.turret.y + 6 * TURRET_SCALE * TSCALE; t.radius *= 1.4;
      t.fireT = 1 + (sx > 0 ? 0 : 0.75);
      this.turrets.push(t);
    }
    this.wake(false);
  }

  // Asleep: lights out, turrets stowed, jaw shut. Awake: the opposite.
  wake(on: boolean): void {
    this.lights.visible = on; this.beacons.visible = on;
    this.rise = on ? 1 : 0; this.power = on ? 1 : 0;
    this.jawWant = on ? 0.15 : 0; this.jawOpen = this.jawWant;
    this.pose();
  }

  private pose(): void {
    const k = this.rise * this.rise * (3 - 2 * this.rise);
    for (const t of this.turrets) t.group.position.y = this.origin.y + RIG.turret.y - (1 - k) * 15 * TSCALE;
    this.jaw.rotation.x = -0.4 * this.jawOpen;
  }

  // The fight starts: called when the intro ends (or straight away when it has been seen).
  begin(): void {
    if (this.state !== 'dormant') return;
    this.wake(true);
    this.state = 'turrets';
    this.w.spawnArenaDrones(3);
  }

  // Boss intro, driven by the world's clock. Every pose is set from t, so skipping ahead is safe.
  intro(t: number, dt: number): void {
    const w = this.w, o = this.origin;
    const at = (x: number) => t >= x && t - dt < x;
    if (at(0.9)) w.audio.bossWarning();
    this.lights.visible = t > 1.6 || (t > 0.9 && Math.sin(t * 55) > 0); // the eyes flicker, then hold
    if (at(2.4)) { w.audio.explosion(true); w.audio.charge(); w.shake(1.1); }
    this.jawWant = t > 2.4 && t < 3.9 ? 1 : t >= 3.9 ? 0.15 : 0;
    if (t > 2.5 && t < 3.8) {
      // furnace roar: fire from the mouth, flame from the stacks
      for (let i = 0; i < 3; i++) w.particles.spawn({ x: o.x + rand(-28, 28), y: o.y + RIG.mouth.y + rand(-4, 4), z: o.z + RIG.mouth.z, vx: rand(-14, 14), vy: rand(-4, 14), vz: rand(-150, -70), life: rand(0.35, 0.7), s0: 5, s1: 2, c0: C.yellow, c1: C.magma, a0: 1, a1: 0.2 });
      for (const sx of [-1, 1]) w.particles.spawn({ x: o.x + sx * RIG.stack.x, y: o.y + RIG.stack.y, z: o.z + RIG.stack.z, vx: rand(-4, 4), vy: rand(40, 70), vz: rand(-4, 4), life: 0.6, s0: 6, s1: 3, c0: C.amber, c1: C.magma, a0: 1, a1: 0.1 });
    }
    this.rise = clamp((t - 3.6) / 1.2, 0, 1);
    if (at(3.6)) w.audio.charge();
    this.beacons.visible = t > 3.4 && Math.sin(t * 9) > -0.2;
    this.power = clamp((t - 4.4) / 1.7, 0, 1);
  }

  get totalHp(): number { return Math.max(0, this.core.hp) + this.turrets.reduce((s, t) => s + Math.max(0, t.hp), 0); }
  get totalMax(): number { return BOSS.coreHp + BOSS.turretHp * 2; }
  get active(): boolean { return this.state !== 'dormant' && this.state !== 'dead'; }

  reset(awake = false): void {
    this.state = 'dormant'; this.shieldUp = true; this.shield.position.y = 0; this.shield.visible = true;
    this.core.hp = BOSS.coreHp; this.core.alive = true; this.core.targetable = false;
    this.coreMesh.visible = true; this.hullMat.uniforms.uFlash.value = 0;
    this.shellT = 2; this.volleyT = 3; this.missileT = 5; this.charging = false;
    for (const t of this.turrets) { t.hp = t.maxHp; t.alive = true; t.targetable = true; t.head!.visible = true; t.group.visible = true; t.fireT = 1.5; }
    this.wake(awake);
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
      const sx = Math.random() < 0.5 ? RIG.stack.x : -RIG.stack.x;
      w.particles.spawn({ x: o.x + sx, y: o.y + RIG.stack.y, z: o.z + RIG.stack.z, vx: rand(-2, 2) + 6, vy: rand(10, 16), vz: rand(-2, 2), life: 2.2, s0: 5, s1: 11, c0: C.smoke, c1: C.dusk2, a0: 0.7, a1: 0.08 });
    }
    this.flash = Math.max(0, this.flash - dt * 7);
    // whatever is taking damage flashes white: the core with its cage, a turret with its sponson
    this.coreMat.uniforms.uFlash.value = this.plinthMat.uniforms.uFlash.value = this.flash > 0.25 ? 1 : 0;
    this.turrets.forEach((t, i) => { this.sponsonMats[i].uniforms.uFlash.value = t.alive && t.flash > 0.25 && this.active ? 1 : 0; });
    const pulse = 1 + Math.sin(w.time * 6) * 0.06 + (this.charging ? 0.25 : 0);
    this.coreMesh.scale.setScalar(pulse);
    this.coreMesh.rotation.y += dt * (this.state === 'core' ? 1.6 : 0.4);
    // moving parts: radar turns, crane swings, beacons blink, the jaw works
    const live = this.state !== 'dead' && this.power > 0;
    if (live) this.radar.rotation.y += dt * 1.7;
    if (this.state !== 'dead') this.crane.rotation.y = -0.22 + Math.sin(w.time * 0.35) * 0.3;
    if (this.active) { this.beacons.visible = Math.sin(w.time * 9) > -0.2; if (this.state !== 'dying') this.jawWant = this.shellT < 0.55 ? 1 : 0.15; }
    this.jawOpen += (this.jawWant - this.jawOpen) * ease(dt, 0.12);
    this.pose();

    switch (this.state) {
      case 'dormant':
        if (!w.rails && !w.cine && w.encounterActive(5)) this.begin(); // normally the world calls begin() when the intro ends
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
        this.shield.position.y = -RIG.shield.drop * (1 - Math.max(0, this.t) / 1.8);
        if (Math.random() < dt * 14) w.particles.sparks(o.x + rand(-18, 18), o.y + 58, o.z + RIG.core.z + rand(-18, 18), C.orange, 3, 30);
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
              v1.set(o.x + rand(-8, 8), o.y + RIG.rack.y, o.z + RIG.rack.z);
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
          w.particles.explosion(o.x + rand(-70, 70), o.y + rand(10, 90), o.z + rand(-105, 90), rand(7, 15), this.colours);
          w.audio.explosion(false); w.shake(0.35);
        }
        if (this.t <= 0) {
          this.state = 'dead';
          for (let i = 0; i < 7; i++) w.particles.explosion(o.x + rand(-45, 45), o.y + rand(30, 80), o.z + rand(-70, 60), 24, this.colours);
          this.lights.visible = false; this.beacons.visible = false; this.jawWant = 1;
          w.audio.explosion(true); w.shake(1.6);
          this.coreMesh.visible = false;
          this.hullMat.uniforms.uFlash.value = 0.62;
          (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.navy);
          w.onBossDestroyed();
        }
        break;
      case 'dead':
        if (Math.random() < dt * 5) w.particles.spawn({ x: o.x + rand(-55, 55), y: o.y + rand(45, 75), z: o.z + rand(-80, 80), vy: rand(10, 20), life: 2.5, s0: 6, s1: 14, c0: C.smoke, c1: C.dusk, a0: 0.8, a1: 0.05 });
        break;
    }
  }

  // Slow, heavy shells from the furnace mouth; the jaw drops just before each one.
  private shells(dt: number, dist: number, interval: number): void {
    const w = this.w;
    this.shellT -= dt;
    if (this.shellT > 0 || dist > 950 || !w.playerAlive) return;
    v1.set(this.origin.x, this.origin.y + RIG.mouth.y, this.origin.z + RIG.mouth.z);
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
