import * as T from 'three';
import { C } from '../palette';
import { TUNE } from '../config';
import { CombatEffects } from './combatEffects';
import { KoranDefences, beam } from './koranDefences';
import type { World } from './world';
import type { Controls } from './input';
import type { Enemy } from './enemies';
import { clamp, rand, type Target, type Missile } from './types';

export const UPGRADES = {
  twin: ['TWIN FIRE', 'Extra wing guns'],
  arc: ['LIGHTNING', 'Chain hits'],
  plasma: ['PLASMA BEAM', 'Hold to burn'],
  spread: ['SCATTER', 'Wide burst'],
  swarm: ['SWARM', 'Homing salvo'],
  rapid: ['OVERDRIVE', 'Double rate'],
} as const;
type Power = keyof typeof UPGRADES;
const pairs: [Power, Power][] = [
  ['twin', 'arc'],
  ['plasma', 'spread'],
  ['swarm', 'rapid'],
  ['arc', 'swarm'],
  ['plasma', 'twin'],
];
const v = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3(),
  aim = new T.Vector3();
const span = 18;
const offerAt = [740, 2660, 4510, 6470, 8190];

export class KoranCombat {
  readonly fx: CombatEffects;
  readonly defences: KoranDefences;
  offer: [Power, Power] | null = null;
  chooseT = 0;
  active: Power | null = null;
  left = 0;
  private next = 0;
  private timer = 0;
  private streak = 0;
  private untouched = 0;
  private doubleT = 0;
  private perfectT = 0;
  private hitGap = 0;
  private nearGap = 0;
  private volleyGap = 0;
  awardT = 0;
  title = '';
  floats: { p: T.Vector3; life: number; text: string }[] = [];
  bonus = 0;
  parries = 0;
  grazes = 0;
  waveT = 0;
  sweep = -1;
  private sweepDir = new T.Vector3();
  private sweepHit = false;
  private sweepFinal = false;
  constructor(private w: World) {
    this.fx = new CombatEffects(w);
    this.defences = new KoranDefences(w, this.fx);
  }
  reset() {
    this.offer = this.active = null;
    this.timer = this.left = this.chooseT = 0;
    this.streak = this.untouched = this.doubleT = this.perfectT = 0;
    this.hitGap = this.nearGap = this.volleyGap = 0;
    this.next = this.waveT = this.bonus = this.parries = this.grazes = this.awardT = 0;
    this.title = '';
    this.sweep = -1;
    this.floats.length = 0;
    this.fx.reset();
    this.defences.reset();
  }
  get perfect() {
    return this.w.flight.barrel > TUNE.barrelTime - 0.145;
  }
  get timeFraction() {
    return this.left / span;
  }
  hurt() {
    this.untouched = this.streak = this.doubleT = 0;
  }
  award(msg: string, score: number, p: T.Vector3) {
    const w = this.w;
    this.bonus += score;
    w.stats.score += score;
    if (msg) {
      this.title = msg + (score ? '   +' + score : '');
      this.awardT = 1.25;
    }
    if (score) {
      const q = p.clone();
      if (q.distanceToSquared(w.flight.pos) < 900)
        q.copy(w.flight.pos).addScaledVector(w.flight.fwd, 65).addScaledVector(w.flight.right, 15);
      this.floats.push({ p: q, life: 0.94, text: '+' + score });
      if (this.floats.length > 9) this.floats.shift();
    }
  }
  parry() {
    if (!this.perfect) return false;
    const w = this.w;
    if (this.perfectT <= 0) {
      this.perfectT = 0.48;
      this.parries++;
      this.fx.wave(w.flight.pos, 27, 0x59dcff, true);
      this.award('PERFECT PARRY', 250, w.flight.pos);
      w.fx.slowT = Math.max(w.fx.slowT, 0.34);
      w.audio.charged2();
      w.flight.boost = Math.min(TUNE.boostMax, w.flight.boost + TUNE.boostMax * 0.2);
      w.fx.light(w.flight.pos.x, w.flight.pos.y + 4, w.flight.pos.z, C.cyan, 68, 0.22, 1.2);
    }
    return true;
  }
  destination() {
    const w = this.w;
    let best: Target | null = null,
      dist = 920;
    for (const t of w.targets) {
      if (!t.alive || !t.targetable || t.role === 'prop' || t.role === 'device' || t.shielded) continue;
      const d = t.pos.distanceTo(w.flight.pos);
      if (d < dist) {
        dist = d;
        best = t;
      }
    }
    return best;
  }
  returnMissile(m: Missile) {
    const t = this.destination();
    if (!t || !this.parry()) return false;
    m.target = t;
    m.tracking = true;
    m.owner = 0;
    m.dmg = 65;
    m.life = 4;
    m.turn = 230;
    m.speed = 325;
    m.dir.subVectors(t.pos, m.pos).normalize();
    this.w.stats.shots++;
    this.w.deflects++;
    this.w.audio.deflect();
    return true;
  }
  graze() {
    if (this.nearGap > 0 || this.w.flight.deflecting || !this.w.playerAlive) return;
    this.grazes++;
    this.nearGap = 0.7;
    this.award('NEAR MISS', 50, this.w.flight.pos);
    this.w.audio.zap();
  }
  kill(e: Enemy) {
    const w = this.w;
    if (!w.playerAlive) return;
    if (e.kind !== 'turret') this.fx.breakUp(e.pos, e.vel, e.kind === 'gunship' ? 2.2 : e.size);
    this.floats.push({ p: e.pos.clone(), life: 1, text: '+' + Math.round(e.stats.score * w.chain.mult) });
    if (this.floats.length > 9) this.floats.shift();
    this.streak = this.doubleT > 0 ? this.streak + 1 : 1;
    this.doubleT = 1.65;
    this.untouched++;
    if (this.untouched % 10 === 0) this.award('ACE PILOT', 1000, w.flight.pos);
    else if (this.untouched % 5 === 0) this.award('UNTOUCHABLE', 500, w.flight.pos);
    else if (this.streak >= 3) this.award('MULTI-KILL', 250, w.flight.pos);
    else if (this.streak === 2) this.award('DOUBLE KILL', 125, w.flight.pos);
    if (this.streak > 1) w.audio.ring(Math.min(9, 2 + this.streak));
    if (e.kind !== 'turret' && w.rails && w.encounters[e.enc]?.enemies.every((q) => !q.alive || q.kind === 'turret')) {
      this.waveT = 1.7;
      this.offerNext();
    }
  }
  private offerNext() {
    if (this.offer || this.left > 0 || this.next >= pairs.length || this.w.flight.pos.z > 9750) return;
    this.offer = pairs[this.next++];
    this.chooseT = 6;
    this.w.audio.pickup();
  }
  // The pilot always gets a choice even if a surviving enemy follows into the next sector.
  before(dt: number, c: Controls) {
    const w = this.w;
    this.awardT -= dt;
    this.doubleT -= dt;
    this.perfectT -= dt;
    this.hitGap -= dt;
    this.nearGap -= dt;
    this.waveT -= dt;
    this.timer -= dt;
    this.volleyGap -= dt;
    if (this.active && (this.left -= dt) <= 0) {
      this.left = 0;
      this.active = null;
    }
    if (!w.rails || !w.playerAlive) {
      this.offer = null;
      this.chooseT = 0;
    } else if (this.next < offerAt.length && w.flight.pos.z >= offerAt[this.next]) this.offerNext();
    if (this.offer) {
      this.chooseT -= dt;
      if (c.choice || this.chooseT <= 0) {
        this.active = this.offer[c.choice === 2 ? 1 : 0];
        this.left = span;
        this.timer = 0;
        this.offer = null;
        this.chooseT = 0;
        w.audio.charged();
      }
    }
  }
  // Add the selected weapon to the pilot's normal trigger. No loadout or charge-shot changes.
  volley(left: T.Vector3, right: T.Vector3, aimAt: T.Vector3, speed: number) {
    const w = this.w,
      f = w.flight;
    for (const p of [left, right]) {
      w.fx.light(p.x, p.y + 1, p.z, C.cyan, 16, 0.075, 0.9);
      w.particles.spawn({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: f.vel.x,
        vy: f.vel.y,
        vz: f.vel.z,
        life: 0.065,
        s0: 2,
        s1: 0.25,
        c0: C.white,
        c1: C.blue,
      });
    }
    if (this.active !== 'twin' && this.active !== 'spread') return;
    const twin = this.active === 'twin';
    for (const side of [-1, 1])
      for (let i = 1; i <= (twin ? 1 : 2); i++) {
        a.copy(side < 0 ? left : right).addScaledVector(f.right, side * (twin ? 2.8 : 1));
        v.subVectors(aimAt, a)
          .normalize()
          .addScaledVector(f.right, side * (twin ? 0 : i * 0.066))
          .normalize();
        w.spawnBolt(a.x, a.y, a.z, v, speed, twin ? 5 : 4, 0, twin ? C.teal : C.amber, twin ? 9 : 5, 1.1, twin ? 1.6 : 0.77);
        w.stats.shots++;
      }
  }
  impact(at: T.Vector3, weak: boolean, blocked: boolean) {
    if (this.hitGap > 0) return;
    this.hitGap = 0.065;
    const w = this.w,
      col = blocked ? C.teal : weak ? C.yellow : C.orange;
    if (blocked) w.audio.zap();
    else if (weak) w.audio.killTick();
    else w.audio.impact(at);
    const dir = v.subVectors(w.flight.pos, at).normalize();
    w.particles.hit(at.x, at.y, at.z, -dir.x, -dir.y, -dir.z, col, weak ? 12 : 5);
    for (let i = 0; i < 3; i++)
      w.particles.spawn({
        x: at.x,
        y: at.y,
        z: at.z,
        vx: rand(-14, 14) + dir.x * 28,
        vy: rand(0, 20) + dir.y * 28,
        vz: dir.z * 45,
        grav: 48,
        spin: 9,
        life: 0.47,
        c0: blocked ? C.teal : C.steel,
        s0: 1.2,
        s1: 0.3,
        glow: 0,
      });
    w.fx.light(at.x, at.y, at.z, col, 32, 0.12, 0.82);
  }
  private specials(c: Controls) {
    const w = this.w,
      f = w.flight;
    if (!c.fire || !w.playerAlive || !this.active) return;
    if (this.active === 'arc' && this.timer <= 0) {
      this.timer = w.arms.chain(0.4) ? 0.64 : 0.1;
    }
    if (this.active === 'swarm' && this.timer <= 0) {
      const picks = w.targets.filter(
        (t) =>
          t.alive &&
          t.targetable &&
          !t.shielded &&
          t.role !== 'prop' &&
          v.subVectors(t.pos, f.pos).normalize().dot(f.fwd) > 0.72 &&
          t.pos.distanceTo(f.pos) < 640,
      );
      if (picks.length) {
        for (let j = 0; j < 5; j++) {
          const side = j % 2 ? 1 : -1;
          a.copy(f.pos)
            .addScaledVector(f.right, side * 6)
            .addScaledVector(f.fwd, 4);
          b.copy(f.fwd)
            .addScaledVector(f.right, side * (0.28 + j * 0.12))
            .addScaledVector(f.up, 0.32 - j * 0.12)
            .normalize();
          if (w.spawnMissile(a, b, 0, picks[j % picks.length], 260, 220, 13, 4, 0.04 * j)) w.stats.shots++;
        }
        w.audio.missile();
        this.timer = 1.65;
      }
    }
    if (this.active === 'plasma') {
      a.copy(f.pos).addScaledVector(f.fwd, 8);
      let target: Target | null = null,
        limit = 610;
      for (const t of w.targets) {
        if (!t.alive || !t.targetable) continue;
        v.subVectors(t.pos, a);
        const d = v.dot(f.fwd);
        if (d > 0 && d < limit && v.lengthSq() - d * d < (t.radius + 3 + d * 0.028) ** 2) {
          target = t;
          limit = d;
        }
      }
      aim.copy(target ? target.pos : a);
      if (!target) aim.addScaledVector(f.fwd, limit);
      v.subVectors(aim, a).normalize();
      for (let d = 7; d < limit - 4; d += 6) {
        b.copy(a).addScaledVector(v, d);
        if (b.y < w.ground(b.x, b.z) || w.solidHit(b.x, b.y, b.z, 0.1)) {
          aim.copy(b);
          target = null;
          break;
        }
      }
      beam(w, a, aim, 3.7, 0x246bff);
      beam(w, a, aim, 1.35, 0xa4ffff);
      if (this.timer <= 0) {
        this.timer = 0.1;
        w.stats.shots++;
        if (target) {
          w.stats.hits++;
          w.strike(target, 8, aim, 'alt');
        }
        w.fx.light(aim.x, aim.y, aim.z, C.cyan, 32, 0.12, 1);
      }
    }
  }
  // Plan a crossing pair on opposite flanks. Both shots originate in view.
  crossfire(lead: Enemy) {
    if (this.volleyGap > 0 || lead.shaken > 0 || lead.hp < lead.maxHp * 0.3) return;
    const wing = this.w.enemies.find(
      (e) =>
        e !== lead &&
        e.alive &&
        e.settled &&
        e.state === 'swarm' &&
        e.shaken <= 0 &&
        e.sx * lead.sx < 0 &&
        ['sandsting', 'razorwing', 'drone'].includes(e.kind),
    );
    if (wing) {
      wing.fireT = 0.24;
      wing.vol = 1;
      this.volleyGap = 5.8;
    }
  }
  startSweep(final: boolean) {
    const w = this.w;
    this.sweepDir.subVectors(w.flight.pos, w.boss.core.pos).normalize();
    this.sweep = 0;
    this.sweepFinal = final;
    this.sweepHit = false;
    w.audio.bossWarning();
  }
  get sweepWarning() {
    return this.sweep < 0 ? '' : this.sweepFinal ? 'FINAL SWEEP   /   EVADE' : 'LASER SWEEP   /   CHANGE ALTITUDE';
  }
  private boss(dt: number) {
    const w = this.w,
      rig = w.boss;
    if (!rig.active || !w.playerAlive || rig.state === 'dying' || rig.state === 'dead') {
      this.sweep = -1;
      return;
    }
    if (this.sweep < 0) return;
    this.sweep += dt;
    const wind = this.sweepFinal ? 0.84 : 1.4,
      age = this.sweep - wind;
    if (age > 1.55) {
      this.sweep = -1;
      return;
    }
    const p = rig.core.pos;
    const run = clamp(age / 1.55, 0, 1),
      angle = (run - 0.5) * 1.48;
    const ray = (yaw: number, tilt: number) => {
      v.copy(this.sweepDir).applyAxisAngle(T.Object3D.DEFAULT_UP, yaw);
      v.y += tilt;
      v.normalize();
      let length = 1160;
      for (let i = 25; i < length; i += 16) {
        b.copy(p).addScaledVector(v, i);
        if (b.y < w.ground(b.x, b.z) || w.level.solidAt(b.x, b.y, b.z, 0.5)) {
          length = i;
          break;
        }
      }
      b.copy(p).addScaledVector(v, length);
      beam(w, p, b, age < 0 ? 1.5 : 12, age < 0 ? C.amber : 0xff1832);
      if (age < 0) return;
      beam(w, p, b, 4.4, 0xfff4ac);
      const s = clamp(a.subVectors(w.flight.pos, p).dot(v), 0, length);
      if (!this.sweepHit && a.addScaledVector(v, -s).length() < 12) {
        this.sweepHit = true;
        if (!w.flight.deflecting) w.damagePlayer(this.sweepFinal ? 20 : 13, p);
        else this.parry();
      }
    };
    if (age < 0) {
      for (const j of [-1, 0, 1]) ray(j * 0.74, 0);
      w.fx.light(p.x, p.y, p.z, C.orange, 95, 0, 1 + Math.sin(w.time * 21) * 0.5);
    } else {
      if (age < dt) w.audio.railShot();
      ray(angle, 0);
      if (this.sweepFinal) ray(-angle, 0.035);
    }
  }
  update(dt: number, c: Controls) {
    const w = this.w;
    this.defences.update(dt);
    this.specials(c);
    this.boss(dt);
    this.fx.update(dt);
    for (let j = this.floats.length - 1; j >= 0; j--) if ((this.floats[j].life -= dt) <= 0) this.floats.splice(j, 1);
  }
}
