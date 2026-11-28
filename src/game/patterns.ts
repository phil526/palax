import * as THREE from 'three';
import { C } from '../palette';
import type { BoltRenderer } from '../render/effects';
import { D2R, Target, clamp, rand } from './types';
import type { World } from './world';

// What every boss can do to the arena and what can be done back to it (0.19): the set-piece
// attacks each phase of a fight has, the glowing point that shows one is coming and can be shot
// to break it, and the stagger that breaking it (or a burst of damage) brings on. The Scrap-Hauler
// and the four bosses built on the boss kit share all of it. Every attack here follows the rule
// the rest of the game keeps: it starts at the boss, in front of a pilot who is facing it, with a
// warning first and a way out, and it is called off if the pilot turns away. A suggestion.

// Something that comes up out of the ground: a ring marks the place before it does.
// `style` is how it looks while it lasts: 0 thrown up from the ground, 1 falling from above, 2 a cloud that hangs, 3 a whirl.
export interface Hazard { on: boolean; t: number; warn: number; dur: number; x: number; z: number; r: number; h: number; dmg: number; cA: number; cB: number; hitT: number; style: number }
// A shockwave running out along the ground from the boss: climb over it.
interface Ring { on: boolean; x: number; z: number; r: number; max: number; speed: number; h: number; dmg: number; cA: number; cB: number; hit: boolean; fade: number }
// A flat beam swung across the arena at one height: climb over it or dive under it.
interface Scythe { on: number; t: number; warn: number; dur: number; from: THREE.Vector3; dir: THREE.Vector3; a0: number; a1: number; pitch: number; len: number; wid: number; dmg: number; col: number; hit: boolean; src: (out: THREE.Vector3) => void }
// The point an attack is charged at. It can be shot while it glows: break it and the attack never comes.
export interface Charge extends Target { on: boolean; t: number; dur: number; col: number; src: (out: THREE.Vector3) => void; fire: () => void; broke: (() => void) | null }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function lineDist(p: THREE.Vector3, a: THREE.Vector3, dir: THREE.Vector3, len: number): number {
  const k = clamp(v3.copy(p).sub(a).dot(dir), 0, len);
  return v3.copy(a).addScaledVector(dir, k).distanceTo(p);
}

// Stagger: damage done in a burst fills a meter that drains when the firing stops. Fill it and
// the boss is stunned: it stops attacking and its core lies open. Then it cannot be staggered
// again for a while.
export class Stagger {
  v = 0; t = 0; cd = 0; count = 0; private quiet = 0;
  constructor(public need = 150, public dur = 4.5, public rest = 7) {}
  reset(): void { this.v = 0; this.t = 0; this.cd = 0; this.count = 0; this.quiet = 0; }
  // Damage taken. True when this is what tips it over.
  add(dmg: number): boolean {
    if (this.t > 0 || this.cd > 0) return false;
    this.v += Math.min(dmg, 60) / this.need; this.quiet = 0.8;
    if (this.v < 1) return false;
    this.trip(); return true;
  }
  trip(): void { this.v = 0; this.t = this.dur; this.cd = this.dur + this.rest; this.count++; }
  update(dt: number): void {
    this.t = Math.max(0, this.t - dt); this.cd = Math.max(0, this.cd - dt); this.quiet -= dt;
    if (this.quiet <= 0) this.v = Math.max(0, this.v - dt * 0.2);
  }
  get on(): boolean { return this.t > 0; }
  // For the HUD: how full the meter is, or how much of the stun is left.
  get meter(): number { return this.t > 0 ? this.t / this.dur : this.cd > 0 ? 0 : this.v; }
}

// 0.20 (B6): weak points on a rhythm. While two or more guard parts stand, one of them at a time
// is marked: its shutter is open, and it takes more from every hit. The mark moves on every few seconds.
export const WEAK_K = 1.75;
export class Marker {
  cur: Target | null = null; private t = 0; private i = 0;
  off = false; // tests that measure plain damage switch the marking off
  constructor(public every = 5) {}
  reset(): void { this.cur = null; this.t = 0; this.i = 0; }
  update(dt: number, live: Target[]): void {
    if (this.off || live.length < 2) { this.cur = null; this.t = 0; return; }
    this.t -= dt;
    if (this.t <= 0 || !this.cur || !live.includes(this.cur)) { this.t = this.every; this.cur = live[this.i++ % live.length]; }
  }
  // how long until the mark moves on, 0 to 1 (HUD)
  get left(): number { return Math.max(0, this.t / this.every); }
}

export class Patterns {
  hazards: Hazard[] = []; rings: Ring[] = []; scythes: Scythe[] = []; charges: Charge[] = [];
  launched: Record<string, number> = {}; // how many of each have been set off (tests)
  constructor(private w: World) {}

  clear(): void {
    for (const h of this.hazards) h.on = false;
    for (const r of this.rings) r.on = false;
    for (const s of this.scythes) s.on = 0;
    for (const c of this.charges) { c.on = false; c.targetable = false; c.alive = false; }
  }
  // A set piece is charging or under way.
  get busy(): boolean { return this.rings.some((r) => r.on) || this.scythes.some((s) => s.on > 0) || this.charges.some((c) => c.on) || this.hazards.some((h) => h.on); }
  private count(k: string): void { this.launched[k] = (this.launched[k] ?? 0) + 1; }

  // ---- the point an attack is charged at ----------------------------------------------------------
  charge(name: string, src: (out: THREE.Vector3) => void, dur: number, hp: number, col: number, fire: () => void, broke: (() => void) | null = null): Charge {
    let c = this.charges.find((q) => !q.on);
    if (!c) {
      const self = this;
      const n: Charge = {
        pos: new THREE.Vector3(), vel: new THREE.Vector3(), radius: 11, hp, maxHp: hp, alive: false, targetable: false, name, role: 'charge',
        on: false, t: 0, dur, col, src, fire, broke,
        hit(dmg: number, at: THREE.Vector3) { self.hitCharge(n, dmg, at); },
      };
      this.charges.push(n); c = n;
    }
    Object.assign(c, { name, hp, maxHp: hp, alive: true, targetable: true, on: true, t: 0, dur, col, src, fire, broke });
    src(c.pos);
    this.w.audio.charge(c.pos);
    return c;
  }
  onBreak: (c: Charge) => void = () => {};
  private hitCharge(c: Charge, dmg: number, at: THREE.Vector3): void {
    const w = this.w;
    if (!c.on) return;
    c.hp -= dmg;
    w.particles.sparks(at.x, at.y, at.z, c.col, 6, 50); w.audio.hit(at);
    if (c.hp > 0) return;
    c.on = false; c.alive = false; c.targetable = false;
    if (w.lockTarget === c) { w.lockTarget = null; w.locked = false; w.lockProgress = 0; }
    // it blows back into whatever was charging it
    w.particles.explosion(c.pos.x, c.pos.y, c.pos.z, 16, [c.col, C.pale, C.graphite]);
    w.fx.light(c.pos.x, c.pos.y, c.pos.z, c.col, 240, 0.4, 1.3);
    w.audio.explosion(true, c.pos); w.shake(0.7);
    w.stats.score += 150;
    this.count('broken');
    c.broke?.();
    this.onBreak(c);
  }

  // ---- the ground breaking open ---------------------------------------------------------------------
  erupt(x: number, z: number, r: number, warn: number, dur: number, h: number, dmg: number, cA: number, cB: number, style = 0): void {
    let hz = this.hazards.find((q) => !q.on);
    if (!hz) { if (this.hazards.length >= 12) return; hz = { on: false, t: 0, warn, dur, x, z, r, h, dmg, cA, cB, hitT: 0, style }; this.hazards.push(hz); }
    Object.assign(hz, { on: true, t: 0, warn, dur, x, z, r, h, dmg, cA, cB, hitT: 0, style });
  }
  // A row of marked places across the ship's path, with one left out: fly through the gap.
  mortar(n: number, r: number, warn: number, dmg: number, cA: number, cB: number): void {
    const fl = this.w.flight, P = fl.pos, hx = fl.heading.x, hz = fl.heading.z, l = Math.hypot(hx, hz) || 1, fx = hx / l, fz = hz / l;
    const gap = Math.floor(rand(0, n)), ahead = clamp(fl.speed * 1.05, 95, 170);
    for (let i = 0; i < n; i++) {
      if (i === gap) continue;
      const s = (i - (n - 1) / 2) * (r * 2 + 8);
      this.erupt(P.x + fx * ahead - fz * s, P.z + fz * ahead + fx * s, r, warn + Math.abs(i - gap) * 0.07, 1.1, 170, dmg, cA, cB);
    }
    this.count('mortar');
  }

  // ---- a shockwave along the ground -------------------------------------------------------------------
  ring(x: number, z: number, speed: number, max: number, h: number, dmg: number, cA: number, cB: number): void {
    let r = this.rings.find((q) => !q.on);
    if (!r) { if (this.rings.length >= 3) return; r = { on: false, x, z, r: 0, max, speed, h, dmg, cA, cB, hit: false, fade: 1 }; this.rings.push(r); }
    Object.assign(r, { on: true, x, z, r: 30, max, speed, h, dmg, cA, cB, hit: false, fade: 1 });
    v1.set(x, this.w.ground(x, z), z); this.w.audio.slam(v1); this.w.audio.explosion(true, v1); this.w.shake(0.9);
    this.count('ring');
  }

  // ---- a flat beam swung across the arena -----------------------------------------------------------------
  scythe(src: (out: THREE.Vector3) => void, widthDeg: number, warn: number, dur: number, dmg: number, col: number, wid = 6): void {
    let s = this.scythes.find((q) => !q.on);
    if (!s) { if (this.scythes.length >= 2) return; s = { on: 0, t: 0, warn, dur, from: new THREE.Vector3(), dir: new THREE.Vector3(), a0: 0, a1: 0, pitch: 0, len: 900, wid, dmg, col, hit: false, src }; this.scythes.push(s); }
    const P = this.w.flight.pos; src(s.from);
    const dx = P.x - s.from.x, dz = P.z - s.from.z, a = Math.atan2(dx, dz), side = Math.random() < 0.5 ? 1 : -1;
    Object.assign(s, { on: 1, t: 0, warn, dur, a0: a - side * widthDeg * D2R / 2, a1: a + side * widthDeg * D2R / 2, pitch: Math.atan2(P.y - s.from.y, Math.hypot(dx, dz)), len: 900, wid, dmg, col, hit: false, src });
    this.aim(s, 0);
    this.w.audio.charge(s.from);
    this.count('scythe');
  }
  private aim(s: Scythe, k: number): void { const a = s.a0 + (s.a1 - s.a0) * k; s.dir.set(Math.sin(a) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(a) * Math.cos(s.pitch)); }

  // ---- a wall of slow shots with a way through ----------------------------------------------------------------
  wall(from: THREE.Vector3, cols: number, rows: number, speed: number, dmg: number, col: number, gap = 26): void {
    const w = this.w, P = w.flight.pos;
    v1.copy(P).sub(from); const dist = v1.length(); v1.divideScalar(dist || 1);
    v2.crossVectors(UP, v1); if (v2.lengthSq() < 1e-4) v2.set(1, 0, 0); else v2.normalize(); // across
    v3.crossVectors(v1, v2).normalize(); // up
    // the way through: a hole three shots wide and three high, level with the ship and two places to one side of it
    const gc = Math.random() < 0.5 ? -2 : 2, gr = 0;
    const fx = from.x, fy = from.y, fz = from.z, ax = v2.x, ay = v2.y, az = v2.z, ux = v3.x, uy = v3.y, uz = v3.z;
    const life = Math.min(8, (dist + 220) / speed);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const c = i - (cols - 1) / 2, r = j - (rows - 1) / 2;
      if (Math.abs(c - gc) <= 1 && Math.abs(r - gr) <= 1) continue;
      // every shot flies the same way, so the wall keeps its shape all the way across
      w.spawnBolt(fx + (ax * c + ux * r) * gap + v1.x * 14, fy + (ay * c + uy * r) * gap + v1.y * 14, fz + (az * c + uz * r) * gap + v1.z * 14, v1, speed, dmg, 1, col, 6, 3, life);
    }
    v1.set(fx, fy, fz); w.audio.breath(v1); w.audio.explosion(false, v1);
    this.count('wall');
  }

  // ---- per frame ----------------------------------------------------------------------------------------
  // `seen`: the boss is in front of the pilot. Anything still coming is called off when it is not.
  update(dt: number, seen: boolean, alive: boolean): void {
    const w = this.w, fl = w.flight, P = fl.pos;
    for (const c of this.charges) {
      if (!c.on) continue;
      if (!seen) { c.on = false; c.alive = false; c.targetable = false; if (w.lockTarget === c) { w.lockTarget = null; w.locked = false; w.lockProgress = 0; } continue; }
      c.t += dt; c.src(c.pos);
      if (c.t >= c.dur) { c.on = false; c.alive = false; c.targetable = false; if (w.lockTarget === c) { w.lockTarget = null; w.locked = false; w.lockProgress = 0; } c.fire(); }
    }
    for (const h of this.hazards) {
      if (!h.on) continue;
      h.t += dt; h.hitT = Math.max(0, h.hitT - dt);
      const gy = w.ground(h.x, h.z);
      if (h.t < h.warn) {
        // a ring of sparks marks the spot
        if (Math.random() < dt * 40) { const a = rand(0, 6.28); w.particles.spawn({ x: h.x + Math.cos(a) * h.r, y: gy + 2, z: h.z + Math.sin(a) * h.r, vy: rand(8, 20), life: 0.5, s0: 2, s1: 0.6, c0: h.cA, c1: h.cB }); }
        // and sparks climb where the column will stand, so it can be seen from the air
        if (Math.random() < dt * 34) { const a = rand(0, 6.28), d = rand(0, h.r * 0.5); w.particles.spawn({ x: h.x + Math.cos(a) * d, y: gy + rand(0, h.h * 0.9), z: h.z + Math.sin(a) * d, vy: rand(30, 60), life: 0.45, s0: 2.6, s1: 0.8, c0: h.cB, c1: h.cA }); }
      } else if (h.t < h.warn + h.dur) {
        if (h.t - dt < h.warn) { v1.set(h.x, gy, h.z); if (h.style >= 2) w.audio.breath(v1); else w.audio.explosion(true, v1); if (h.style < 2 && P.distanceTo(v1) < 600) w.shake(0.5); w.fx.light(h.x, gy + 30, h.z, h.cA, 160, 0.5, 1.2); }
        for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) {
          const a = rand(0, 6.28), d = rand(0, h.r * 0.8), x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d;
          if (h.style === 1) w.particles.spawn({ x, y: gy + rand(h.h * 0.7, h.h * 1.3), z, vx: rand(-6, 6), vy: -rand(h.h * 0.9, h.h * 1.5), vz: rand(-6, 6), life: rand(0.6, 0.9), s0: rand(4, 8), s1: 3, c0: h.cA, c1: h.cB, a0: 1, a1: 0.5, grav: 160, spin: rand(-5, 5) });
          else if (h.style === 2) w.particles.spawn({ x, y: gy + rand(4, h.h), z, vx: rand(-9, 9), vy: rand(2, 12), vz: rand(-9, 9), life: rand(0.9, 1.5), s0: rand(8, 13), s1: rand(15, 22), c0: h.cA, c1: h.cB, a0: 0.75, a1: 0.05, drag: 1 });
          else if (h.style === 3) { const q = Math.random(), b = h.t * 7 + q * 9, rr = h.r * (0.25 + 0.75 * q); w.particles.spawn({ x: h.x + Math.cos(b) * rr, y: gy + q * h.h, z: h.z + Math.sin(b) * rr, vx: -Math.sin(b) * 70, vy: rand(10, 40), vz: Math.cos(b) * 70, life: rand(0.35, 0.6), s0: rand(4, 8), s1: 2, c0: h.cA, c1: h.cB, a0: 0.9, a1: 0.2, drag: 0.6 }); }
          else w.particles.spawn({ x, y: gy + rand(0, 20), z, vx: rand(-8, 8), vy: rand(h.h * 1.2, h.h * 2.2), vz: rand(-8, 8), life: rand(0.5, 0.9), s0: rand(5, 9), s1: 2.5, c0: h.cA, c1: h.cB, a0: 1, a1: 0.3, grav: h.h * 1.6 });
        }
        if (alive && h.hitT <= 0 && Math.hypot(P.x - h.x, P.z - h.z) < h.r + 4 && P.y < gy + h.h) { h.hitT = 0.8; w.damagePlayer(h.dmg, v1.set(h.x, gy, h.z)); }
      } else h.on = false;
    }
    for (const r of this.rings) {
      if (!r.on) continue;
      if (!seen) r.fade = Math.max(0, r.fade - dt * 4);
      r.r += r.speed * dt;
      if (r.r > r.max || r.fade <= 0) { r.on = false; continue; }
      const d = Math.hypot(P.x - r.x, P.z - r.z), gy = w.ground(P.x, P.z);
      if (alive && !r.hit && r.fade >= 1 && Math.abs(d - r.r) < 7 && P.y < gy + r.h) {
        r.hit = true;
        if (!fl.deflecting) { w.damagePlayer(r.dmg, v1.set(r.x, gy, r.z)); w.particles.sparks(P.x, P.y, P.z, r.cA, 10, 60); }
      }
      // dust thrown up along the front nearest the ship
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 50) { const a = Math.atan2(P.x - r.x, P.z - r.z) + rand(-0.9, 0.9), x = r.x + Math.sin(a) * r.r, z = r.z + Math.cos(a) * r.r; w.particles.spawn({ x, y: w.ground(x, z) + 2, z, vx: Math.sin(a) * 20, vy: rand(20, r.h * 1.4), vz: Math.cos(a) * 20, life: rand(0.4, 0.7), s0: rand(3, 6), s1: 1.4, c0: r.cA, c1: r.cB, a0: 0.9, a1: 0.2, grav: 90 }); }
    }
    for (const s of this.scythes) {
      if (!s.on) continue;
      if (!seen) { s.on = 0; continue; }
      s.t += dt; s.src(s.from);
      if (s.on === 1) {
        if (s.t >= s.warn) { s.on = 2; s.t = 0; w.audio.enemyLaser(s.from); w.audio.breath(s.from); w.shake(0.4); }
      } else {
        this.aim(s, clamp(s.t / s.dur, 0, 1));
        s.len = w.arena.ray(s.from, s.dir, 900, 260 * dt);
        if (alive && !s.hit && !fl.deflecting && lineDist(P, s.from, s.dir, s.len) < s.wid * 0.5 + 4) { s.hit = true; w.damagePlayer(s.dmg, s.from); w.particles.sparks(P.x, P.y, P.z, s.col, 10, 60); }
        if (s.t >= s.dur) s.on = 0;
      }
    }
  }

  // Lines (between the bolt renderer's begin and end).
  draw(R: BoltRenderer): void {
    const w = this.w, P = w.flight.pos, t = w.time;
    for (const c of this.charges) {
      if (!c.on) continue;
      const k = c.t / c.dur, g = 5 + k * 11 + Math.sin(t * 30) * 1.2;
      R.add(c.pos.x, c.pos.y, c.pos.z, UP, g, g, c.col); R.add(c.pos.x, c.pos.y, c.pos.z, UP, g * 0.55, g * 0.55, C.pale);
      // four bars closing on it as it fills
      for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.5708, d = 26 - k * 12; v1.set(Math.cos(a), 0, Math.sin(a)); R.add(c.pos.x + v1.x * d, c.pos.y + Math.sin(a * 2) * 3, c.pos.z + v1.z * d, v1, 7, 1, k > 0.7 ? C.pale : c.col); }
      w.fx.light(c.pos.x, c.pos.y, c.pos.z, c.col, 70 + k * 80, 0, 1);
    }
    for (const r of this.rings) {
      if (!r.on) continue;
      const n = 44, seg = (6.2832 * r.r) / n + 1.5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832, x = r.x + Math.sin(a) * r.r, z = r.z + Math.cos(a) * r.r;
        if (Math.abs(x - P.x) > 520 || Math.abs(z - P.z) > 620) continue;
        const gy = w.ground(x, z);
        if (gy > w.flight.pos.y + 160) continue; // inside the arena wall
        v1.set(Math.cos(a), 0, -Math.sin(a));
        R.add(x, gy + 3, z, v1, seg, 2.4 * r.fade, r.cA);
        R.add(x, gy + r.h, z, v1, seg, 1.3 * r.fade, i % 2 ? r.cB : C.pale);
        if (i % 4 === 0) R.add(x, gy + r.h * 0.5, z, UP, r.h, 1 * r.fade, r.cB);
      }
    }
    for (const s of this.scythes) {
      if (!s.on) continue;
      const cx = s.from.x + s.dir.x * s.len / 2, cy = s.from.y + s.dir.y * s.len / 2, cz = s.from.z + s.dir.z * s.len / 2;
      if (s.on === 1) {
        // the whole swing is shown before it comes: a fan of thin lines, and a brighter one where it starts
        const k = s.t / s.warn;
        for (let i = 0; i <= 6; i++) {
          if (i > 0 && Math.sin(t * 20 + i) < -0.2) continue;
          const a = s.a0 + (s.a1 - s.a0) * (i / 6); v1.set(Math.sin(a) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(a) * Math.cos(s.pitch));
          R.add(s.from.x + v1.x * 450, s.from.y + v1.y * 450, s.from.z + v1.z * 450, v1, 900, i === 0 ? 0.6 + k * 0.8 : 0.35, i === 0 ? s.col : C.darkred);
        }
        const g = 3 + k * 8; R.add(s.from.x, s.from.y, s.from.z, s.dir, g, g, s.col);
      } else {
        const wd = s.wid * (0.8 + 0.2 * Math.sin(t * 40));
        R.add(cx, cy, cz, s.dir, s.len, wd, s.col); R.add(cx, cy, cz, s.dir, s.len, wd * 0.4, C.pale);
        const q = clamp(v3.copy(P).sub(s.from).dot(s.dir), 0, s.len);
        w.fx.light(s.from.x + s.dir.x * q, s.from.y + s.dir.y * q, s.from.z + s.dir.z * q, s.col, 110, 0, 1.2);
      }
    }
  }
}
