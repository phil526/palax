import * as THREE from 'three';
import { ENEMY, EnemyStats } from '../config';
import { C } from '../palette';
import { DRONE_SCALE, GUNSHIP_SCALE, RAZOR_SCALE, SANDSTING_SCALE, TURRET_SCALE, gunship, hunterDrone, razorwing, sandsting, turretBase, turretHead } from '../entities/models';
import { voxMaterial } from '../render/materials';
import { D2R, Target, clamp, ease, faceAlong, rand, turnToward } from './types';
import type { World } from './world';

export type EnemyKind = 'razorwing' | 'sandsting' | 'gunship' | 'drone' | 'turret';

// Finite-state machine names used by the fighters and drones.
export type EState = 'idle' | 'approach' | 'attack' | 'evade' | 'reposition' | 'tail' | 'swarm' | 'leave' | 'destroyed';

const geoCache = new Map<string, { geo: THREE.BufferGeometry; colours: number[] }>();
function geo(key: string, build: () => import('../render/voxel').VoxModel, scale: number) {
  let g = geoCache.get(key);
  if (!g) { const m = build(); g = { geo: m.geometry(scale), colours: m.colours() }; geoCache.set(key, g); }
  return g;
}

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), des = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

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
  slot = 0; slots = 1;
  zone: { z0: number; z1: number } | null = null;
  barrel = 1;

  constructor(public kind: EnemyKind, public enc: number, private w: World) {
    this.stats = ENEMY[kind];
    this.hp = this.maxHp = this.stats.hp; this.radius = this.stats.radius; this.name = this.stats.name;
    this.mat = voxMaterial();
    if (kind === 'turret') {
      const b = geo('tb', turretBase, TURRET_SCALE), h = geo('th', turretHead, TURRET_SCALE);
      this.group.add(new THREE.Mesh(b.geo, this.mat));
      this.head = new THREE.Mesh(h.geo, this.mat);
      this.head.position.y = 4 * TURRET_SCALE;
      this.group.add(this.head);
      this.colours = h.colours;
    } else {
      const g = kind === 'razorwing' ? geo('rz', razorwing, RAZOR_SCALE) : kind === 'sandsting' ? geo('ss', sandsting, SANDSTING_SCALE)
        : kind === 'gunship' ? geo('gs', gunship, GUNSHIP_SCALE) : geo('dr', hunterDrone, DRONE_SCALE);
      this.group.add(new THREE.Mesh(g.geo, this.mat));
      this.colours = g.colours;
    }
  }

  // Centre used for hits and lock-on.
  place(x: number, y: number, z: number): this {
    this.pos.set(x, y, z);
    if (this.kind === 'turret') { this.group.position.set(x, y, z); this.pos.y += 6 * TURRET_SCALE; }
    return this;
  }

  hit(dmg: number, at: THREE.Vector3): void {
    if (!this.alive) return;
    this.hp -= dmg; this.flash = 1;
    this.w.particles.sparks(at.x, at.y, at.z, C.orange, 4, 30);
    if (this.hp <= 0) { this.die(); return; }
    this.w.audio.hit();
    if (this.kind === 'razorwing' && this.state !== 'evade' && Math.random() < 0.4) {
      this.prevState = this.state === 'tail' ? 'reposition' : this.state; this.state = 'evade'; this.t = rand(0.6, 1.0);
      this.breakVec.set(rand(-1, 1), rand(-0.2, 0.9), rand(-1, 1)).normalize().multiplyScalar(160);
      this.spin = Math.random() < 0.5 ? 1 : -1;
    }
  }

  die(): void {
    this.alive = false; this.targetable = false; this.state = 'destroyed';
    const big = this.kind === 'turret', huge = this.kind === 'gunship';
    this.w.particles.explosion(this.pos.x, this.pos.y, this.pos.z, huge ? 14 : big ? 9 : this.kind === 'drone' ? 6 : 7, this.colours, this.vel.x, this.vel.y, this.vel.z);
    if (huge) {
      for (const s of [-1, 1]) this.w.particles.explosion(this.pos.x + this.fwd.z * s * 12, this.pos.y + 2, this.pos.z - this.fwd.x * s * 12, 8, this.colours, this.vel.x, 20, this.vel.z);
      this.w.onShake(0.9);
    }
    this.w.audio.explosion(huge);
    if (this.kind === 'turret' && this.head) this.head.visible = false; else this.group.visible = false;
    this.w.onEnemyKilled(this);
  }

  // Left behind on the rails or flown off: out of the fight without counting as a kill.
  escape(): void {
    if (!this.alive) return;
    this.alive = false; this.targetable = false; this.escaped = true; this.state = 'destroyed';
    if (this.kind !== 'turret') this.group.visible = false;
    this.w.onEnemyEscaped(this);
  }

  update(dt: number): void {
    this.flash = Math.max(0, this.flash - dt * 6);
    this.mat.uniforms.uFlash.value = this.flash > 0.3 ? 1 : 0;
    if (!this.alive) return;
    // on the rails nothing stays in the fight once the player has passed it
    if (this.w.rails && this.kind !== 'razorwing' && this.kind !== 'sandsting' && this.pos.z < this.w.flight.pos.z - 110) { this.escape(); return; }
    if (this.kind === 'razorwing' || this.kind === 'sandsting') this.updateRazor(dt);
    else if (this.kind === 'gunship') this.updateGunship(dt);
    else if (this.kind === 'drone') this.updateDrone(dt);
    else this.updateTurret(dt);
  }

  private shoot(from: THREE.Vector3, speed: number, spread: number, lead: number, col: number, len = 5, wid = 0.9): void {
    const w = this.w, P = w.flight.pos;
    if (w.rails && from.z < P.z + 30) return; // never from beside or behind on the rails
    // on the rails shots are slower and truer: hold still and they land, move and they miss
    if (w.rails) { speed *= 0.62; spread *= 0.35; lead = 1; }
    const d = from.distanceTo(P);
    let tt = d / speed;
    if (w.rails) for (let i = 0; i < 3; i++) tt = v1.copy(P).addScaledVector(w.flight.vel, tt).distanceTo(from) / speed; // true intercept
    v1.copy(P).addScaledVector(w.flight.vel, tt * lead).sub(from).normalize();
    v1.x += rand(-spread, spread); v1.y += rand(-spread, spread); v1.z += rand(-spread, spread);
    v1.normalize();
    w.spawnBolt(from.x, from.y, from.z, v1, speed, this.stats.damage, 1, col, len, wid);
    if (d < 500) w.audio.enemyLaser();
  }

  // ---- Razorwing: curved attack passes, break away, come round again -------
  private updateRazor(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos, S = this.stats;
    v2.copy(P).sub(this.pos);
    const dist = v2.length();
    let speed = S.speed;
    this.t -= dt;
    const ahead = v2.dot(fl.heading) < 0; // enemy is in front of the player
    if (w.rails && this.state !== 'leave') {
      const enc = w.encounters[this.enc];
      if (enc && P.z > enc.endZ) {
        // the fight has moved on: climb out of the canyon and go
        this.state = 'leave'; this.t = 3; this.spin = 0;
        this.breakVec.set(this.pos.x > P.x ? -160 : 160, 200, 300);
      } else if (this.pos.z < P.z + 40 && (this.state === 'approach' || this.state === 'attack' || this.state === 'tail')) {
        // never attack from beside or behind: run out ahead and come round again
        this.state = 'reposition'; this.t = 8;
        this.offset.set((Math.random() < 0.5 ? -1 : 1) * rand(70, 150), rand(0, 60));
      }
    }
    switch (this.state) {
      case 'idle': this.state = 'approach'; break;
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
            if (!w.rails && Math.random() < (this.kind === 'sandsting' ? 0.15 : 0.4)) { this.state = 'tail'; this.t = rand(4, 6.5); }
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
      case 'leave':
        this.goal.copy(this.pos).add(this.breakVec);
        speed *= 1.3;
        if (this.t <= 0) { this.escape(); return; }
        break;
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
    if (this.pos.y > 470 || (this.pos.y > 235 && this.pos.z > 900 && this.pos.z < 5700)) des.y -= 0.7; // stay inside the canyon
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

  // ---- Hunter drone: holds a rotating formation in front of the player ----
  private updateDrone(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos, S = this.stats;
    v2.copy(P).sub(this.pos);
    const dist = v2.length();
    const z = this.zone!;
    if (this.state === 'idle') {
      // hover on station until the player comes near
      this.goal.y += Math.sin(w.time * 1.3 + this.slot * 2) * 4 * dt;
      if (dist < 560 || w.encounterActive(this.enc)) { this.state = 'swarm'; }
      v1.copy(this.goal);
    } else {
      // anchor ahead of the player, kept inside this drone's zone
      v3.copy(fl.heading); v3.y = 0; if (v3.lengthSq() < 0.01) v3.set(0, 0, 1); v3.normalize();
      const az = clamp(P.z + v3.z * 270, z.z0, z.z1);
      const r = w.route(az);
      const axx = clamp(P.x + v3.x * 270, r.cx - r.hw * 0.55, r.cx + r.hw * 0.55);
      const ay = clamp(P.y + 12, w.ground(axx, az) + 34, 300);
      const a = w.time * 0.8 + (this.slot / this.slots) * Math.PI * 2;
      v1.set(axx + Math.cos(a) * 70 * v3.z, ay + Math.sin(a) * 34, az - Math.cos(a) * 70 * v3.x);
      const g = w.ground(v1.x, v1.z) + 18; if (v1.y < g) v1.y = g;
    }
    des.copy(v1).sub(this.pos);
    const dg = des.length();
    const maxS = dg > 320 ? S.speed * 1.3 : S.speed;
    des.multiplyScalar(Math.min(1.8, maxS / Math.max(dg, 0.001)));
    this.vel.lerp(des, ease(dt, 0.45));
    this.pos.addScaledVector(this.vel, dt);
    const g2 = w.ground(this.pos.x, this.pos.z) + 8; if (this.pos.y < g2) this.pos.y = g2;
    // face the player
    v3.copy(v2).normalize();
    turnToward(this.fwd, v3, 200 * D2R * dt);
    this.group.position.copy(this.pos);
    faceAlong(this.group.quaternion, this.fwd, clamp(-this.vel.x * 0.006, -0.5, 0.5));
    if (this.state !== 'swarm' || !w.playerAlive) return;
    this.fireT -= dt; this.missileT -= dt;
    if (this.fireT <= 0 && dist < 470 && this.fwd.dot(v3) > 0.9) {
      if (w.level.terrain.lineClear(this.pos, P)) {
        v1.copy(this.pos).addScaledVector(this.fwd, 4);
        this.shoot(v1, 240, 0.035, 0.7, C.orange, 3.5, 1.1);
        this.fireT = S.fire + rand(0, 0.5);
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
      if (dist < 760 || w.encounterActive(this.enc)) { this.state = 'attack'; if (w.playerAlive) { w.say('HEAVY GUNSHIP AHEAD', C.red, 2.4); w.radio('gunship', 'nero', ['JACKAL GUNSHIP.', 'THAT IS WHAT HOLDS', 'THE SETTLEMENT.']); } }
    } else {
      // hold the middle of the route ahead of the player, sliding slowly from side to side
      const az = clamp(P.z + 340, z.z0, z.z1);
      const r = w.route(az);
      const ax = r.cx + Math.sin(w.time * 0.3 + 1) * r.hw * 0.28;
      v1.set(ax, clamp(P.y + 8, w.ground(ax, az) + 44, 215), az);
      if (w.rails && this.state === 'attack' && P.z > z.z1 - 210) { this.state = 'leave'; if (w.playerAlive) w.say('GUNSHIP BREAKS OFF', C.amber, 2); }
      if (this.state === 'leave') v1.set(this.pos.x + (this.pos.x > r.cx ? 60 : -60), 330, this.pos.z + 40); // lifts clear of the route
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
    v2.copy(P).addScaledVector(w.flight.vel, 0.35).sub(this.pos);
    const dist = v2.length();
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
