import * as THREE from 'three';
import { C } from '../palette';
import { ins } from '../level/far';
import { CHECKPOINT } from '../level/level';
import { WINGMEN, Wing } from '../story';
import { Paint, SunlanceRig, buildSunlance } from '../entities/sunlance';
import type { Enemy } from './enemies';
import { D2R, clamp, ease, faceAlong, rand, turnToward } from './types';
import type { World } from './world';

// A wingman (a suggestion: the brief approves none). Early in the second area a friendly Sunlance
// comes over the radio with two fighters on its tail. They chase it, not the player, and wear its
// armour down; shoot both off and the pilot forms up alongside, adds a little fire of its own and
// talks on the way, then breaks off before the arena. Too slow, and the pilot pulls out damaged
// and the two fighters turn on the player instead. Either way it goes on the mission's grade.
//
// It keeps to the rule of the rails: the fighters arrive in front and hold their distance, and the
// friendly ship is ahead from the first moment and only ever drops back slowly to the wing.
export type WingState = 'off' | 'chased' | 'wing' | 'out';
const AHEAD = 300, WING_AHEAD = 62, DRAIN = 5; // armour lost each second to each fighter on its tail

const v = new THREE.Vector3(), d = new THREE.Vector3();

export class Wingman {
  state: WingState = 'off';
  hp = 100; alive = false; // `alive` is what the chasers look at
  saved = false;
  pos = new THREE.Vector3(); fwd = new THREE.Vector3(0, 0, 1);
  chasers: Enemy[] = [];
  rig: SunlanceRig | null = null;
  def: Wing = WINGMEN.koran;
  private t = 0; private ahead = AHEAD; private lat = 0; private up = 0; private side = 1;
  private fireT = 0; private bank = 0; private smokeT = 0; private called = false; private left = false;
  private last = new THREE.Vector3(); private size = 1;

  constructor(private w: World) {}
  get who(): string { return this.def.who; }
  get tag(): string { return this.def.tag; }
  get name(): string { return this.def.who.toUpperCase(); }

  reset(): void {
    this.state = 'off'; this.alive = false; this.saved = false; this.chasers = []; this.called = false; this.left = false;
    this.def = WINGMEN[this.w.def.id]; // 0.27: who flies this mission is known from its start (the floor gun calls come before the wingman is seen; they were EMBER's on every world)
    if (this.rig) this.rig.root.visible = false;
  }

  private build(): void {
    const w = this.w;
    this.def = WINGMEN[w.def.id];
    let paint: Paint = this.def.paint;
    if (paint === w.rig.paint) paint = paint === 'gold' ? 'white' : 'gold'; // never the player's own colours
    if (!this.rig || this.rig.paint !== paint) {
      if (this.rig) { w.scene.remove(this.rig.root); this.rig.root.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); }); }
      const r = this.rig = buildSunlance(paint);
      r.shell.visible = false; r.chargeL.visible = r.chargeR.visible = false; r.stubL.visible = false;
      for (const sc of r.scorch) for (const m of sc) m.visible = false;
      r.guns.forEach((g, i) => { for (const m of g) m.visible = i === 0; });
      for (const m of r.missiles) m.visible = false;
      w.scene.add(r.root);
    }
    this.rig.root.visible = true;
  }

  private begin(): void {
    const w = this.w;
    this.build();
    this.state = 'chased'; this.hp = 100; this.alive = true; this.saved = false; this.t = 0; this.ahead = AHEAD; this.size = 2.1;
    this.side = w.flight.offX > 0 ? -1 : 1; this.fireT = 1; this.bank = 0;
    this.chasers = [w.addChaser(0, this), w.addChaser(1, this)];
    w.radio('wingCall', this.who, this.def.call, 4.6, true);
    w.say('FRIENDLY UNDER ATTACK', C.cyan, 2.6);
    this.place(0, true);
  }

  // Start it now, wherever the ship is (tests).
  debugStart(): void { if (this.state === 'off') this.begin(); }

  update(dt: number): void {
    const w = this.w, P = w.flight.pos;
    if (this.state === 'off') {
      if (!w.rails || !w.playerAlive || w.stats.ally !== 0) return;
      const at = P.z - ins(0, 0);
      // (the stretch's own first wave comes at 780: the call goes out as soon as there is room for the two chasers before it)
      if (at > 100 && at < 740 && w.room(2)) this.begin();
      return;
    }
    if (!this.rig) return;
    this.t += dt;
    if (this.state === 'chased' && !w.rails) { this.alive = false; this.state = 'out'; this.t = 0; } // (only a test can jump past it)
    if (this.state === 'chased') {
      const on = this.chasers.filter((e) => e.alive);
      // each fighter that has settled on its tail wears the armour down
      for (const e of on) if (e.state === 'swarm' && e.hunt) this.hp -= DRAIN * dt;
      // they follow it across the canyon
      on.forEach((e, i) => { e.sx += (clamp(this.lat * 0.75 + (i ? 0.16 : -0.16), -0.8, 0.8) - e.sx) * ease(dt, 0.5); e.sy += (this.up + (i ? 7 : -5) - e.sy) * ease(dt, 0.5); });
      if (this.hp < 45 && !this.called && on.length) { this.called = true; w.radio('wingHurt', this.who, this.def.hurt, 3.2); }
      if (on.length === 0) {
        this.state = 'wing'; this.saved = true; this.t = 0; w.stats.ally = 1; w.stats.score += 500;
        w.say('WINGMAN SAVED +500', C.cyan, 2.6); w.radio('wingThanks', this.who, this.def.thanks, 4.6, true);
        w.audio.clear(); w.gift('repair');
      } else if (this.hp <= 0) {
        this.hp = 0; this.alive = false; this.state = 'out'; this.t = 0; w.stats.ally = -1;
        w.say('WINGMAN LOST', C.red, 2.6); w.radio('wingLost', this.who, this.def.lost, 4.2, true);
        w.particles.explosion(this.pos.x, this.pos.y, this.pos.z, 5, [C.orange, C.graphite]); w.audio.explosion(false, this.pos);
      }
    } else if (this.state === 'wing') {
      if (!w.playerAlive) { /* stays where it is */ }
      else if (!w.rails || P.z > CHECKPOINT.z - 330) {
        if (!this.left) { this.left = true; if (w.rails) w.radio('wingLeave', this.who, this.def.leave, 4.4); }
        this.alive = false; this.state = 'out'; this.t = 0;
      } else this.shoot(dt);
    } else if (this.t > 3.4) { this.rig.root.visible = false; this.state = 'off'; return; }
    this.place(dt, false);
  }

  // A little fire of its own at whatever is in front.
  private shoot(dt: number): void {
    const w = this.w;
    this.fireT -= dt;
    if (this.fireT > 0 || this.ahead > WING_AHEAD + 30) return;
    let best: Enemy | null = null, bd = 1e9;
    for (const e of w.enemies) {
      if (!e.alive || e.cloaked || !e.settled || e.shieldedBy?.alive || e.kind === 'turret' || e.pos.z < this.pos.z + 40) continue;
      const q = e.pos.distanceTo(this.pos); if (q < bd && q < 420) { bd = q; best = e; }
    }
    if (!best) { this.fireT = 0.3; return; }
    this.fireT = rand(0.5, 0.8);
    v.copy(this.pos).addScaledVector(this.fwd, 7);
    d.copy(best.pos).addScaledVector(best.vel, bd / 620).sub(v).normalize();
    d.x += rand(-0.02, 0.02); d.y += rand(-0.02, 0.02); d.normalize();
    w.spawnBolt(v.x, v.y, v.z, d, w.flight.speed + 470, 5, 2, C.cyan, 7, 0.8);
    w.audio.laser();
  }

  private place(dt: number, fresh: boolean): void {
    const w = this.w, fl = w.flight, P = fl.pos, rig = this.rig!, t = this.t;
    let x: number, y: number, z: number;
    const out = this.state === 'out';
    if (this.state === 'chased' || (out && !this.saved)) {
      // out in front, throwing the ship about to spoil their aim
      const k = clamp(t / 1.4, 0, 1), es = k * k * (3 - 2 * k);
      this.lat = Math.sin(t * 1.25 + 0.6) * 0.5 + Math.sin(t * 2.7) * 0.14;
      this.up = 16 + Math.sin(t * 1.9) * 15;
      z = P.z + this.ahead;
      const r = w.railAt(z), fw = Math.min(r.hw, 120);
      x = r.x - clamp(this.lat * fw + fl.offX * 0.4, -fw, fw);
      y = Math.max(r.y + this.up + (this.state === 'chased' ? 190 * Math.pow(1 - es, 2.2) : 0), w.ground(x, z) + 16);
    } else {
      // alongside: it drops back slowly to a place off the wing and holds there
      this.ahead = Math.max(WING_AHEAD, this.ahead - 34 * dt);
      this.size += (1 - this.size) * ease(dt, 1.2);
      z = P.z + this.ahead;
      const r = w.railAt(z), k = clamp((AHEAD - this.ahead) / (AHEAD - WING_AHEAD), 0, 1), es = k * k * (3 - 2 * k);
      const wantX = P.x - this.side * (30 + Math.sin(w.time * 0.7) * 3), wantY = P.y + 5 + Math.sin(w.time * 1.1) * 2;
      x = this.last.x + ((this.pos.x + (wantX - this.pos.x) * es) - this.last.x) * ease(dt, 0.35);
      y = this.last.y + ((this.pos.y + (wantY - this.pos.y) * es) - this.last.y) * ease(dt, 0.35);
      x = clamp(x, r.x - r.hw - 10, r.x + r.hw + 10);
      y = Math.max(y, w.ground(x, z) + 12);
    }
    if (out) {
      // away: up and ahead, out of the picture
      this.ahead += (90 + t * 120) * dt;
      z = P.z + this.ahead; y += t * t * 34; x -= this.side * t * t * 12;
      if (!this.saved) { this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.04; w.particles.spawn({ x, y, z: z - 6, vx: rand(-4, 4), vy: rand(2, 8), vz: fl.vel.z * 0.6, life: 0.9, s0: 2.4, s1: 7, c0: C.graphite, c1: C.shadow, a0: 0.8, a1: 0.05 }); } }
    } else if (this.state === 'chased' && this.hp < 50) {
      this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.09; w.particles.spawn({ x, y, z: z - 6, vx: rand(-3, 3), vy: rand(2, 6), vz: fl.vel.z * 0.6, life: 0.6, s0: 1.6, s1: 4.5, c0: C.graphite, c1: C.shadow, a0: 0.6, a1: 0.05 }); }
    }
    this.pos.set(x, y, z);
    if (fresh || dt <= 0) { this.last.copy(this.pos); this.fwd.set(0, 0, 1); }
    else {
      // nose along the way it is going, banked into its turns
      v.copy(this.pos).sub(this.last).divideScalar(dt); this.last.copy(this.pos);
      const lv = v.x - (w.railAt(z + 12).x - w.railAt(z).x) / 12 * fl.vel.z;
      if (v.lengthSq() > 25) { v.normalize(); turnToward(this.fwd, v, 260 * D2R * dt); }
      this.bank += (clamp(lv * 0.013, -0.9, 0.9) - this.bank) * ease(dt, 0.14);
    }
    rig.root.position.copy(this.pos);
    faceAlong(rig.root.quaternion, this.fwd, this.bank);
    rig.root.scale.setScalar(this.size);
    const fl2 = 1.9 + Math.random() * 0.5;
    for (const [fm, cm] of [[rig.flameL, rig.coreL], [rig.flameR, rig.coreR]] as [THREE.Mesh, THREE.Mesh][]) { fm.scale.set(0.85, 0.85, fl2); cm.scale.set(0.42, 0.42, fl2 * 1.25); }
    const lit = (w.time % 1.3) < 0.75; rig.navL.visible = lit; rig.navR.visible = lit; rig.strobe.visible = (w.time % 1.5) < 0.07;
  }
}
