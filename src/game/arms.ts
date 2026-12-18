import * as THREE from 'three';
import { ALT, ArmId, BOMBAIM, FEEL, GUARD, RANKS, rankOfArm } from '../config';
import { C } from '../palette';
import { BLUE } from '../render/effects';
import { Enemy } from './enemies';
import { Controls } from './input';
import { D2R, Target, clamp, rand } from './types';
import type { World } from './world';

// 0.25: the weapon ideas W1 to W10 that are not part of the cannons themselves. Every one of them is a
// suggestion: the brief does not describe a second weapon, a burning patch, drone orders or weapon ranks.
//   W1  what a hit feels like: the marker on the crosshair and the short freeze on a kill
//   W5  the patch a low plasma bomb leaves burning
//   W7  the second weapon: rail shot, chain lightning or flak burst
//   W9  wing drones on guard, shooting down what is fired at the ship
//   W10 kills by weapon, and the small bonus each weapon earns from them
interface Beam { ax: number; ay: number; az: number; bx: number; by: number; bz: number; t: number; life: number; col: number; wid: number; jag: number }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), o = new THREE.Vector3(), dir = new THREE.Vector3(), at = new THREE.Vector3();

export class Arms {
  // W7
  alt = 0; altCd = 0; altShots = 0;
  flak = { active: false, pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, left: 0 };
  beams: Beam[] = [];
  // W5: the burning patch (n: how many this mission has made)
  patch = { t: 0, x: 0, y: 0, z: 0, r: 0, tick: 0, n: 0, hurt: 0 };
  // W1: seconds of hit marker left, of kill marker left, whether the last hit was on a weak spot, and how many have been shown
  mark = 0; markKill = 0; markWeak = false; marks = 0; stops = 0;
  private stopGap = 0;
  // W9
  zaps = 0; private zapT = [0, 0.15];
  // W10: kills by weapon in the saved campaign, and in this mission
  base: Record<string, number> = {}; got: Record<string, number> = {};

  constructor(private w: World) {}

  reset(keep: boolean): void {
    this.altCd = 0; this.flak.active = false; this.beams.length = 0; this.patch.t = 0;
    this.mark = 0; this.markKill = 0; this.stopGap = 0; this.zapT[0] = 0; this.zapT[1] = 0.15;
    if (!keep) { this.got = {}; this.altShots = 0; this.patch.n = 0; this.patch.hurt = 0; this.marks = 0; this.stops = 0; this.zaps = 0; }
  }

  // ---- W10 -----------------------------------------------------------------------------------
  total(arm: ArmId): number { return (this.base[arm] ?? 0) + (this.got[arm] ?? 0); }
  rank(arm: ArmId): number { return rankOfArm(arm, this.total(arm)); }
  grow(arm: ArmId): number { return 1 + RANKS.per * this.rank(arm); }
  credit(arm: ArmId): void {
    const before = this.rank(arm);
    this.got[arm] = (this.got[arm] ?? 0) + 1;
    const r = this.rank(arm);
    if (r > before && this.w.playerAlive) { this.w.say(RANKS.names[arm] + ' RANK ' + r + ': +' + Math.round(r * RANKS.per * 100) + '% DAMAGE', C.yellow, 2.6); this.w.audio.ring(4 + r * 2); }
  }

  // ---- W1 ------------------------------------------------------------------------------------
  // One of the ship's weapons has struck something. `hurt`: armour really came off (a shield took nothing).
  landed(t: Target, weak: boolean, killed: boolean, hurt: boolean, dmg: number, p: THREE.Vector3): void {
    if (!hurt) return;
    const w = this.w;
    this.mark = Math.max(this.mark, FEEL.mark); this.markWeak = weak; this.marks++;
    // what is not one of the flying enemies throws its own sparks; give a hard hit on it a few more
    if (!(t instanceof Enemy) && dmg >= 20) w.particles.sparks(p.x, p.y, p.z, C.orange, clamp(Math.round(dmg * 0.12), 3, 12), 55);
    if (!killed) return;
    this.markKill = FEEL.killMark;
    if (!(t instanceof Enemy)) return;
    w.audio.killTick();
    if (w.hitStop && this.stopGap <= 0) {
      const big = t.heavy || t.kind === 'gunship' || t.kind === 'phase' || t.kind === 'scythe';
      w.fx.stopT = Math.max(w.fx.stopT, big ? FEEL.stopBig : FEEL.stop); this.stopGap = FEEL.stopGap; this.stops++;
    }
  }

  // ---- W7 ------------------------------------------------------------------------------------
  get altCool(): number { return this.alt === 1 ? ALT.chain.cool : this.alt === 2 ? ALT.flak.cool : ALT.rail.cool; }
  fire(c: Controls): void {
    if (!c.alt) return;
    const w = this.w;
    if (this.altCd > 0) { w.audio.deny(); return; }
    const ok = this.alt === 1 ? this.chain() : this.alt === 2 ? this.flakShot() : this.rail();
    if (!ok) { w.say('NO TARGET IN REACH', C.red, 0.9); w.audio.deny(); return; }
    this.altCd = this.altCool; this.altShots++; w.stats.shots++;
  }

  // Where the second weapon points: down the nose, pulled onto whatever is close to the crosshair.
  private aim(range: number, cone: number): Target | null {
    const w = this.w, fl = w.flight;
    v1.set(0, -0.7, 9); fl.local(v1, o);
    dir.copy(fl.fwd);
    let best: Target | null = null, bestA = Math.cos(cone * D2R);
    for (const t of w.targets) {
      if (!t.alive || !t.targetable || t.shielded) continue;
      v2.copy(t.pos).sub(o); const d = v2.length(); if (d > range + t.radius) continue;
      const a = v2.dot(fl.fwd) / Math.max(d, 0.01); if (a > bestA) { bestA = a; best = t; }
    }
    if (best) dir.copy(best.pos).sub(o).normalize();
    return best;
  }
  private beam(a: THREE.Vector3, b: THREE.Vector3, col: number, wid: number, life: number, jag = 0): void {
    if (this.beams.length >= 24) this.beams.shift();
    this.beams.push({ ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, t: life, life, col, wid, jag });
  }

  // Rail shot: one straight line that goes through everything on it.
  private rail(): boolean {
    const w = this.w, A = ALT.rail;
    this.aim(A.range, 5);
    let reach = A.range;
    for (let d = 24; d < A.range; d += 18) {
      v1.copy(o).addScaledVector(dir, d);
      if (v1.y < w.ground(v1.x, v1.z) || w.level.solidAt(v1.x, v1.y, v1.z, 0.4) || (!w.rails && w.arena.stop(v1.x, v1.y, v1.z, A.dmg))) { reach = d; break; }
    }
    const hits: [number, Target][] = [];
    for (const t of w.targets) {
      if (!t.alive) continue;
      v2.copy(t.pos).sub(o); const along = v2.dot(dir);
      if (along < 0 || along > reach + t.radius) continue;
      if (v2.lengthSq() - along * along < (A.wide + t.radius * 1.1) ** 2) hits.push([along, t]);
    }
    hits.sort((p, q) => p[0] - q[0]);
    for (const [along, t] of hits) { at.copy(o).addScaledVector(dir, along); w.strike(t, A.dmg, at, 'alt'); }
    if (hits.length) w.stats.hits++;
    for (const m of w.missiles) {
      if (!m.active || m.owner !== 1) continue;
      v2.copy(m.pos).sub(o); const along = v2.dot(dir);
      if (along > 0 && along < reach && v2.lengthSq() - along * along < 36) { m.active = false; w.particles.explosion(m.pos.x, m.pos.y, m.pos.z, 4, [C.graphite, C.red]); }
    }
    v1.copy(o).addScaledVector(dir, reach);
    this.beam(o, v1, C.blue, 4.6, 0.3); this.beam(o, v1, C.white, 1.8, 0.22);
    w.particles.sparks(v1.x, v1.y, v1.z, C.pale, 14, 80);
    w.fx.light(o.x, o.y, o.z, C.cyan, 120, 0.2, 1.3); w.fx.light(v1.x, v1.y, v1.z, C.cyan, 90, 0.25, 1.2);
    w.audio.railShot(); w.shake(0.5);
    return true;
  }

  // Chain lightning: the nearest thing to the crosshair, then on to up to four more close by.
  chain(scale=1): boolean {
    const w = this.w, A = ALT.chain;
    let cur = this.aim(A.range, A.cone);
    if (!cur) return false;
    if(scale!==1)w.stats.shots++;
    const seen: Target[] = [];
    v3.copy(o);
    for (let i = 0; i < A.dmg.length && cur; i++) {
      seen.push(cur);
      at.copy(cur.pos);
      this.beam(v3, at, C.cyan, 2.6, 0.26, 1); this.beam(v3, at, C.white, 1.1, 0.2, 1);
      w.particles.sparks(at.x, at.y, at.z, C.pale, 8, 60);
      w.fx.light(at.x, at.y, at.z, C.cyan, 70, 0.2, 1.2);
      w.strike(cur, A.dmg[i]*scale, at, 'alt');
      v3.copy(at);
      let next: Target | null = null, nd = 1e9;
      for (const t of w.targets) {
        if (!t.alive || !t.targetable || t.shielded || seen.includes(t)) continue;
        const d = t.pos.distanceTo(at) - t.radius; if (d < A.jump && d < nd) { nd = d; next = t; }
      }
      cur = next;
    }
    w.stats.hits++;
    w.audio.chainZap(Math.min(4, seen.length + 1)); w.shake(0.3);
    return true;
  }

  // Flak burst: a shell that goes off beside the first thing it reaches, or at the end of its reach.
  private flakShot(): boolean {
    const w = this.w, fl = w.flight, f = this.flak, A = ALT.flak;
    if (f.active) this.flakBurst();
    this.aim(A.reach * 1.6, 5);
    f.active = true; f.pos.copy(o); f.dir.copy(dir); f.speed = fl.speed + A.speed; f.left = A.reach;
    w.audio.flak(); w.shake(0.3);
    return true;
  }
  private flakBurst(): void {
    const w = this.w, f = this.flak, A = ALT.flak, p = f.pos;
    if (!f.active) return;
    f.active = false;
    let any = false;
    for (const t of [...w.targets]) if (t.alive && t.pos.distanceTo(p) < A.radius + t.radius) { w.strike(t, A.dmg, t.pos, 'alt'); any = true; }
    if (any) w.stats.hits++;
    for (const q of w.bolts) if (q.active && q.owner === 1 && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < A.radius) q.active = false;
    for (const m of w.missiles) if (m.active && m.owner === 1 && m.pos.distanceTo(p) < A.radius) m.active = false;
    const P = w.particles;
    P.explosion(p.x, p.y, p.z, 8, [C.pale, C.steel, C.white, C.cyan], 0, 0, 0, BLUE);
    // the cloud of fragments: a dozen small bursts through the ball, and splinters flying out of it
    for (let i = 0; i < 12; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = A.radius * rand(0.25, 0.85);
      P.spawn({ x: p.x + Math.cos(a) * s * r, y: p.y + u * r, z: p.z + Math.sin(a) * s * r, life: rand(0.35, 0.6), s0: rand(4, 7), s1: rand(7, 11), c0: C.pale, c1: C.steel, a0: 0.9, a1: 0.05, drag: 1 });
    }
    for (let i = 0; i < 34; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = A.radius / 0.28;
      P.spawn({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, life: 0.28, s0: 1.5, s1: 0.5, c0: C.white, c1: C.cyan, a0: 1, a1: 0.4 });
    }
    w.fx.light(p.x, p.y, p.z, C.pale, 200, 0.35, 1.3);
    w.audio.flakBurst(p); w.shake(0.55);
  }

  // ---- W5 ------------------------------------------------------------------------------------
  // A plasma bomb that went off low leaves the ground under it burning.
  burn(x: number, z: number): void {
    const pt = this.patch;
    pt.t = BOMBAIM.burn; pt.x = x; pt.z = z; pt.y = this.w.ground(x, z); pt.r = BOMBAIM.patch; pt.tick = BOMBAIM.tick; pt.n++;
  }

  // ---- per frame -----------------------------------------------------------------------------
  update(dt: number): void {
    const w = this.w, fl = w.flight, R = w.boltR, P = w.particles;
    this.altCd = Math.max(0, this.altCd - dt); this.stopGap = Math.max(0, this.stopGap - dt);
    this.mark = Math.max(0, this.mark - dt); this.markKill = Math.max(0, this.markKill - dt);

    // the flak shell in flight
    const f = this.flak;
    if (f.active) {
      const step = f.speed * dt;
      f.pos.addScaledVector(f.dir, step); f.left -= step;
      let boom = f.left <= 0 || f.pos.y < w.ground(f.pos.x, f.pos.z) + 2 || !!w.solidHit(f.pos.x, f.pos.y, f.pos.z, 1);
      if (!boom) for (const t of w.targets) if (t.alive && t.pos.distanceTo(f.pos) < ALT.flak.near + t.radius) { boom = true; break; }
      if (boom) this.flakBurst();
      else {
        R.add(f.pos.x, f.pos.y, f.pos.z, f.dir, 5, 2.2, C.pale); R.add(f.pos.x, f.pos.y, f.pos.z, f.dir, 2.5, 1.1, C.white);
        P.spawn({ x: f.pos.x, y: f.pos.y, z: f.pos.z, life: 0.25, s0: 1.4, s1: 0.4, c0: C.pale, c1: C.steel, a0: 0.9, a1: 0.2 });
      }
    }

    // beams: the rail shot, the lightning, the drones' guard fire
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t -= dt; if (b.t <= 0) { this.beams.splice(i, 1); continue; }
      const k = b.t / b.life;
      v1.set(b.bx - b.ax, b.by - b.ay, b.bz - b.az); const len = v1.length() || 1; v1.divideScalar(len);
      if (b.jag <= 0) { R.add((b.ax + b.bx) / 2, (b.ay + b.by) / 2, (b.az + b.bz) / 2, v1, len, b.wid * k, b.col); continue; }
      // lightning: a broken line that jumps about while it lasts
      const n = clamp(Math.round(len / 34), 3, 9), amp = Math.min(13, len * 0.09);
      let px = b.ax, py = b.ay, pz = b.az;
      for (let j = 1; j <= n; j++) {
        const q = j / n, e = j === n ? 0 : amp;
        const x = b.ax + (b.bx - b.ax) * q + rand(-e, e), y = b.ay + (b.by - b.ay) * q + rand(-e, e), z = b.az + (b.bz - b.az) * q + rand(-e, e);
        v2.set(x - px, y - py, z - pz); const l = v2.length() || 1; v2.divideScalar(l);
        R.add((px + x) / 2, (py + y) / 2, (pz + z) / 2, v2, l, b.wid * (0.4 + 0.6 * k), b.col);
        px = x; py = y; pz = z;
      }
    }

    // the burning patch
    const pt = this.patch;
    if (pt.t > 0) {
      pt.t -= dt; pt.tick -= dt;
      if (pt.tick <= 0) {
        pt.tick += BOMBAIM.tick;
        for (const t of [...w.targets]) {
          if (!t.alive || Math.hypot(t.pos.x - pt.x, t.pos.z - pt.z) > pt.r + t.radius || t.pos.y - pt.y > 62 + t.radius) continue;
          const hp = t.hp; w.strike(t, BOMBAIM.dps * BOMBAIM.tick, t.pos, 'bomb'); if (t.hp < hp || !t.alive) pt.hurt++;
        }
      }
      const fade = Math.min(1, pt.t / 0.8), n = 16, wide = Math.max(1, Math.hypot(pt.x - w.flight.pos.x, pt.z - w.flight.pos.z) * 0.011); // thicker far away, as the bomb's own ring is
      const gap = Math.floor(w.time * 9) % 4;
      for (let i = 0; i < n; i++) {
        if (i % 4 === gap) continue;
        const a0 = (i / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n;
        const x0 = pt.x + Math.cos(a0) * pt.r, z0 = pt.z + Math.sin(a0) * pt.r, x1 = pt.x + Math.cos(a1) * pt.r, z1 = pt.z + Math.sin(a1) * pt.r;
        v1.set(x1 - x0, 0, z1 - z0); const l = v1.length(); v1.divideScalar(l);
        R.add((x0 + x1) / 2, w.ground((x0 + x1) / 2, (z0 + z1) / 2) + 1.5 + wide * 0.5, (z0 + z1) / 2, v1, l, wide * fade, C.teal);
      }
      let m = dt * 170 * fade;
      while (m > 0) {
        if (m < 1 && Math.random() > m) break;
        m--;
        const a = Math.random() * Math.PI * 2, r = pt.r * Math.sqrt(Math.random()), x = pt.x + Math.cos(a) * r, z = pt.z + Math.sin(a) * r;
        P.spawn({ x, y: w.ground(x, z) + 1, z, vx: rand(-4, 4), vy: rand(18, 46), vz: rand(-4, 4), life: rand(0.35, 0.7), s0: rand(2.6, 4.4), s1: 0.5, c0: Math.random() < 0.3 ? C.white : C.pale, c1: Math.random() < 0.5 ? C.teal : C.blue, a0: 1, a1: 0.25 });
      }
      w.fx.light(pt.x, pt.y + 8, pt.z, C.teal, pt.r * 1.7, 0, 0.9 * fade);
    }

    // W9: drones on guard shoot down what is coming at the ship
    const pw = w.pw;
    if (pw.guard && pw.wingT > 0 && w.playerAlive && !w.freezePlayer) {
      for (let i = 0; i < 2; i++) {
        this.zapT[i] -= dt;
        if (this.zapT[i] > 0) continue;
        let bd = GUARD.range, hit: { x: number; y: number; z: number } | null = null, kill: (() => void) | null = null;
        for (const q of w.bolts) {
          if (!q.active || q.owner !== 1) continue;
          const d = Math.hypot(q.x - fl.pos.x, q.y - fl.pos.y, q.z - fl.pos.z);
          if (d < bd) { bd = d; hit = q; kill = () => { q.active = false; }; }
        }
        for (const m of w.missiles) {
          if (!m.active || m.owner !== 1) continue;
          const d = m.pos.distanceTo(fl.pos);
          if (d < bd + 40) { bd = d - 40; hit = m.pos; kill = () => { m.active = false; }; } // a missile is taken before a bolt
        }
        if (!hit || !kill) continue;
        kill(); this.zaps++; this.zapT[i] = GUARD.every;
        at.set(hit.x, hit.y, hit.z);
        this.beam(pw.wingPos[i], at, C.pale, 1, 0.1);
        P.sparks(at.x, at.y, at.z, C.cyan, 6, 46);
        w.audio.zap();
      }
    }
  }
}
