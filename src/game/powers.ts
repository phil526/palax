import { far } from '../level/far';
import { level } from './upgrades';
import * as THREE from 'three';
import { BLAST2, GUNS, MOD, PLAYER, POWER, WEAPON } from '../config';
import { C } from '../palette';
import { RING_RADIUS, scoreRing } from '../entities/pickups';
import { Paint, paintModel, wingDroneModel } from '../entities/sunlance';
import { voxMaterial } from '../render/materials';
import { BLUE } from '../render/effects';
import { Controls } from './input';
import { BoltOpt, D2R, Target, clamp, rand, turnToward } from './types';
import type { World } from './world';

const DRONE_SCALE = 0.48; // the wing drones are small Sunlances

// state: 0 waiting, 1 flown through, 2 missed
export interface Ring { pos: THREE.Vector3; mesh: THREE.Mesh; chain: number; idx: number; state: number; t: number }
// Score ring chains on the rails: first ring's distance, spacing, then [offset right, offset up] per ring.
// Every world has two chains of five (the table is in its level definition).
const CHAINS = 2, PER = 5;
export const CANNON_NAMES = ['', 'TWIN', 'WIDE', 'HEAVY'];
const MARK = ['', 'I', 'II', 'III'];
// 0.25 (W6): what the gun plate reads for the cannon fitted in the hangar at this level
export const gunName = (gun: number, lvl: number): string => (gun === 1 ? 'SCATTER ' + MARK[lvl] : gun === 2 ? 'LANCE ' + MARK[lvl] : CANNON_NAMES[lvl]);
export const MOD_NAMES = ['', 'PIERCING', 'RICOCHET', 'EXPLOSIVE'];
interface Saved { cannon: number; maxHp: number; lives: number; blast: boolean }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), side = new THREE.Vector3(), upv = new THREE.Vector3();
const WING_OFF = [new THREE.Vector3(12.5, 2.2, -3), new THREE.Vector3(-12.5, 2.2, -3)];

// Everything the ship gains from power-ups: the charged blast, cannon levels, the shield bubble,
// overdrive, rapid fire, wing drones, score rings and extra lives.
export class Powers {
  cannon = 1; // 1 twin, 2 wide spread, 3 heavy bolts
  // 0.25: the cannon fitted in the hangar (W6: 0 blaster, 1 scatter gun, 2 lance), the second stage of the charge (W3),
  // the weapon mod in hand and its seconds left (W8: 1 piercing, 2 ricochet, 3 explosive), drones on guard (W9)
  gun = 0; charge2 = 0; mod = 0; modT = 0; guard = false; modShots = 0;
  fireT = 0; gunSide = 1;
  charge = 0; chargeCd = 0; blastTarget: Target | null = null;
  // 0.30 (a suggestion): the charge shot is a power-up. It is found in the stage and lost when the armour goes critical.
  blastOn = false;
  get canCharge(): boolean { return this.blastOn || this.w.chargeFree; }
  blast = { active: false, pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, life: 0, target: null as Target | null, big: false };
  bigBlasts = 0;
  shield = 0; shieldFlash = 0;
  overT = 0; rapidT = 0; wingT = 0;
  lives = 0; invuln = 0;
  maxHp = PLAYER.hp;
  rings: Ring[] = [];
  chainHits: number[] = []; chainBroken: boolean[] = []; chainsDone = 0;
  wings: THREE.Mesh[] = [];
  private wingMat = voxMaterial({ ink: true });
  wingPos = [new THREE.Vector3(), new THREE.Vector3()];
  private wingInit = false;
  private prevZ = 0;
  private saved: Saved = { cannon: 1, maxHp: PLAYER.hp, lives: 0, blast: false };

  constructor(private w: World) {
    const wg = wingDroneModel().geometry(DRONE_SCALE);
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(wg, this.wingMat); m.visible = false; this.wings.push(m); w.scene.add(m); }
    const rg = scoreRing().geometry(1), rm = voxMaterial({ unlit: true, fogAmt: 0.5 });
    for (let c = 0; c < CHAINS; c++) for (let i = 0; i < PER; i++) {
      const mesh = new THREE.Mesh(rg, rm); mesh.visible = false; w.scene.add(mesh);
      this.rings.push({ pos: new THREE.Vector3(), mesh, chain: c, idx: i, state: 0, t: 0 });
    }
  }

  // New mission, or back to the checkpoint with what was held when it was reached.
  reset(keep: boolean, afterZ: number): void {
    const w = this.w;
    if (keep) { this.cannon = this.saved.cannon; this.maxHp = this.saved.maxHp; this.lives = this.saved.lives; this.blastOn = this.saved.blast; }
    else { const hp = PLAYER.hp + 10 * level(this.w.up, 'armour'); this.cannon = 1; this.maxHp = hp; this.lives = 0; this.chainsDone = 0; this.blastOn = false; this.saved = { cannon: 1, maxHp: hp, lives: 0, blast: false }; }
    this.fireT = 0; this.charge = 0; this.chargeCd = 0; this.blastTarget = null; this.blast.active = false;
    this.gun = w.fit.gun; this.charge2 = 0; this.mod = 0; this.modT = 0; this.guard = false; if (!keep) { this.bigBlasts = 0; this.modShots = 0; }
    this.shield = 0; this.shieldFlash = 0; this.overT = 0; this.rapidT = 0; this.wingT = 0; this.invuln = 0;
    w.flight.freeBoost = false;
    this.wingInit = false; for (const m of this.wings) m.visible = false;
    this.prevZ = w.flight.pos.z;
    if (!keep) { this.chainHits = w.def.rings.map(() => 0); this.chainBroken = w.def.rings.map(() => false); }
    for (const r of this.rings) {
      const ch = w.def.rings[r.chain], z = far(ch.z) + r.idx * ch.step, rp = w.railAt(z), [ox, oy] = ch.at[r.idx];
      const x = rp.x - clamp(ox, -(rp.hw - 10), rp.hw - 10);
      r.pos.set(x, Math.max(rp.y + oy, w.ground(x, z) + RING_RADIUS + 4), z);
      if (!keep) r.state = 0;
      if (z <= afterZ && r.state === 0) r.state = 2;
      r.mesh.position.copy(r.pos); r.mesh.visible = r.state === 0; r.t = r.idx * 0.7;
    }
  }
  save(): void { this.saved = { cannon: this.cannon, maxHp: this.maxHp, lives: this.lives, blast: this.blastOn }; }
  // The wing drones wear the ship's paint.
  repaint(p: Paint): void {
    const g = paintModel(wingDroneModel(), p).geometry(DRONE_SCALE);
    this.wings[0].geometry.dispose();
    for (const m of this.wings) m.geometry = g;
  }

  // ---- cannons and the charged blast ---------------------------------------------------------
  guns(dt: number, c: Controls): void {
    const w = this.w, fl = w.flight;
    this.fireT -= dt; this.chargeCd = Math.max(0, this.chargeCd - dt);
    // holding fire keeps the cannons firing and, with the charge shot aboard, charges the blast; letting go launches it
    if (!this.canCharge) { this.charge = 0; this.charge2 = 0; }
    else if (c.fire) {
      const k = 1 - 0.12 * level(w.up, 'coils');
      if (this.chargeCd <= 0 && this.charge < 1) { this.charge = Math.min(1, this.charge + dt / (POWER.chargeTime * k)); if (this.charge >= 1) w.audio.charged(); }
      // 0.25 (W3): held on past full, a second stage builds
      else if (this.chargeCd <= 0 && this.charge2 < 1) { this.charge2 = Math.min(1, this.charge2 + dt / (BLAST2.time * k)); if (this.charge2 >= 1) w.audio.charged2(); }
    } else {
      if (this.charge >= 1) this.launchBlast(this.charge2 >= 1);
      this.charge = 0; this.charge2 = 0;
    }
    this.blastTarget = this.charge >= 1 ? this.pickBlastTarget() : null;
    if (!c.fire || this.fireT > 0) return;
    const lvl = this.cannon, gun = this.gun, heavy = gun === 0 && lvl >= 3;
    const sc = gun === 1 ? GUNS.scatter[lvl - 1] : null, ln = gun === 2 ? GUNS.lance[lvl - 1] : null;
    // carry the remainder over, so the rate is exact whatever the frame rate
    this.fireT = Math.max(this.fireT, -dt) + 1 / ((sc ? sc.rate : ln ? ln.rate : heavy ? POWER.heavyRate : WEAPON.boltRate) * (1 + 0.08 * level(w.up, 'cooling')) * (this.rapidT > 0 || w.combat?.active==='rapid' ? 2 : 1));
    this.gunSide = -this.gunSide;
    const sp = (ln ? ln.speed : WEAPON.boltSpeed) + fl.speed;
    // where the cannons converge, with gentle aim assist and lead on anything close to the crosshair
    const aim = v2.copy(fl.pos).addScaledVector(fl.fwd, 380);
    let best: Target | null = null, bestA = Math.cos(4 * D2R);
    for (const t of w.targets) {
      v3.copy(t.pos).sub(fl.pos); const d = v3.length(); if (d > 760) continue;
      const a = v3.dot(fl.fwd) / d; if (a > bestA) { bestA = a; best = t; }
    }
    if (best) { const d = best.pos.distanceTo(fl.pos); aim.copy(best.pos).addScaledVector(best.vel, d / sp); }
    // 0.25 (W8): a weapon mod in hand changes what the cannon bolts do when they strike
    const mod = this.modT > 0 ? this.mod : 0, tint = mod === 1 ? C.white : mod === 2 ? C.teal : mod === 3 ? C.pale : 0;
    const opt = (kind: number, pierce = 0, share = 1): BoltOpt => ({ kind, pierce: pierce + (mod === 1 ? MOD.pierce : 0), mod: mod === 2 ? 1 : mod === 3 ? 2 : 0, share });
    let n = 0;
    const shot = (from: THREE.Vector3, yaw: number, dmg: number, col: number, len: number, wid: number, o?: BoltOpt, pitch = 0, life = 0) => {
      v3.copy(aim).sub(from).normalize();
      if (yaw !== 0 || pitch !== 0) v3.addScaledVector(side, Math.tan(yaw * D2R)).addScaledVector(upv, Math.tan(pitch * D2R)).normalize();
      w.spawnBolt(from.x, from.y, from.z, v3, sp, dmg, 0, o && tint ? tint : col, len, wid, life, o); n += o?.share ?? 1;
    };
    const flash = (p: THREE.Vector3, s: number, col: number = C.pale) => w.particles.spawn({ x: p.x + fl.vel.x * dt, y: p.y + fl.vel.y * dt, z: p.z + fl.vel.z * dt, vx: fl.vel.x, vy: fl.vel.y, vz: fl.vel.z, life: 0.05, s0: s, c0: col });
    fl.local(w.rig.gunL, v1); fl.local(w.rig.gunR, v4);
    side.copy(v1).sub(v4).normalize(); // from the right gun to the left gun
    upv.copy(fl.up);
    const m = this.gunSide > 0 ? v1 : v4;
    let both = false;
    if (sc) {
      // W6, the scatter gun: a cone of short-lived pellets from both barrels. One pull of the trigger is one shot in the accuracy count.
      for (let i = 0; i < sc.n; i++) {
        const a = ((i + Math.random()) / sc.n) * Math.PI * 2, r = sc.cone * Math.sqrt(rand(0.05, 1));
        shot(i % 2 ? v1 : v4, Math.cos(a) * r, sc.dmg, C.teal, 4.2, 1.7, opt(3, 0, 1 / sc.n), Math.sin(a) * r * 0.7, sc.life);
      }
      flash(v1, 2.6, C.teal); flash(v4, 2.6, C.teal); both = true;
      w.audio.scatter(); w.shake(0.12);
    } else if (ln) {
      // W6, the lance: one fast, long bolt that goes on through what it strikes
      shot(m, 0, ln.dmg, C.white, 30, 1.1, opt(4, ln.pierce));
      flash(m, 3, C.white);
      w.audio.lance(); w.shake(0.13);
    } else if (heavy) {
      // 0.25 (W2): HEAVY fires white slugs with a blue collar, both barrels at once
      shot(v1, 0, POWER.heavyDamage, C.white, 9, 2.2, opt(2)); shot(v4, 0, POWER.heavyDamage, C.white, 9, 2.2, opt(2));
      flash(v1, 2.8, C.white); flash(v4, 2.8, C.white); both = true;
      w.audio.heavy(); w.shake(0.09);
    } else if (lvl === 2) {
      // (W2): WIDE fires three blue darts and flashes across both barrels
      shot(m, 0, WEAPON.boltDamage, C.blue, 6, 1.05, opt(1));
      shot(v1, POWER.spreadAngle, POWER.spreadDamage, C.blue, 5.5, 0.95, opt(1)); shot(v4, -POWER.spreadAngle, POWER.spreadDamage, C.blue, 5.5, 0.95, opt(1));
      flash(v1, 1.5, C.blue); flash(v4, 1.5, C.blue); flash(m, 1.9); both = true;
      w.audio.darts(); w.shake(0.06);
    } else {
      // TWIN: cyan needles, one barrel after the other
      shot(m, 0, WEAPON.boltDamage, C.cyan, 7, 0.85, opt(0)); flash(m, 1.6);
      w.audio.laser(); w.shake(0.05);
    }
    if (mod) this.modShots++;
    // the wing drones fire with the ship, unless they have been set to guard it (W9)
    if (this.wingT > 0 && this.wingInit && !this.guard) for (const p of this.wingPos) { shot(p, 0, POWER.wingDamage, C.pale, 5, 0.7); }
    w.stats.shots += Math.round(n);
    w.combat?.volley(v1,v4,aim,sp);
    w.look.shot(both ? 0 : this.gunSide); // 0.24 (S2): the barrels kick
  }

  private pickBlastTarget(): Target | null {
    const w = this.w, fl = w.flight;
    let best: Target | null = null, bestA = POWER.blastCone;
    for (const t of w.targets) {
      if (!t.targetable || t.shielded || t.role === 'prop') continue;
      v3.copy(t.pos).sub(fl.pos); const d = v3.length();
      if (d > POWER.blastRange) continue;
      const a = Math.acos(clamp(v3.dot(fl.fwd) / Math.max(d, 0.01), -1, 1)) / D2R;
      // a target already held is kept a little longer, so the marker does not flicker between two
      if (a < (t === this.blastTarget ? bestA + 4 : bestA)) { bestA = t === this.blastTarget ? a - 4 : a; best = t; }
    }
    return best;
  }

  private launchBlast(big = false): void {
    const w = this.w, fl = w.flight, b = this.blast;
    if (b.active) this.burst(null);
    b.big = big; if (big) this.bigBlasts++;
    b.active = true; b.life = 2.6; b.speed = POWER.blastSpeed + fl.speed; b.target = this.blastTarget;
    v1.set(0, -0.8, 9); fl.local(v1, b.pos);
    b.dir.copy(fl.fwd);
    this.chargeCd = POWER.chargeCooldown; this.blastTarget = null;
    w.stats.shots++;
    if (big) { w.audio.blast2(); w.shake(0.5); } else { w.audio.blast(); w.shake(0.3); }
  }

  private stepBlast(dt: number): void {
    const w = this.w, b = this.blast;
    if (!b.active) return;
    b.life -= dt;
    const t = b.target;
    if (t && t.alive && !t.shielded) {
      const d = t.pos.distanceTo(b.pos);
      v1.copy(t.pos).addScaledVector(t.vel, Math.min(1, d / b.speed) * 0.8).sub(b.pos).normalize();
      turnToward(b.dir, v1, POWER.blastTurn * D2R * dt);
    }
    const step = b.speed * dt;
    // sweep the path so a fast shot cannot skip through a small target
    let hit: Target | null = null;
    for (const q of w.targets) {
      v1.copy(q.pos).sub(b.pos);
      const along = clamp(v1.dot(b.dir), 0, step);
      v1.addScaledVector(b.dir, -along);
      if (v1.lengthSq() < (q.radius + (b.big ? 6 : 3.5)) ** 2) { hit = q; b.pos.addScaledVector(b.dir, along); break; }
    }
    if (hit) { this.burst(hit); return; }
    b.pos.addScaledVector(b.dir, step);
    if (b.life <= 0 || b.pos.y < w.ground(b.pos.x, b.pos.z) + 1 || w.solidHit(b.pos.x, b.pos.y, b.pos.z, 1.2)) { this.burst(null); return; }
    const k = b.big ? BLAST2.size : 1, pulse = (3 + Math.sin(w.time * 40) * 0.5) * k;
    w.boltR.add(b.pos.x, b.pos.y, b.pos.z, b.dir, 10 * k, pulse, C.cyan);
    w.boltR.add(b.pos.x, b.pos.y, b.pos.z, b.dir, 7 * k, pulse * 0.55, C.white);
    if (b.big) { w.boltR.add(b.pos.x - b.dir.x * 9, b.pos.y - b.dir.y * 9, b.pos.z - b.dir.z * 9, b.dir, 9, pulse * 1.5, C.blue); w.fx.light(b.pos.x, b.pos.y, b.pos.z, C.cyan, 110, 0, 1.1); }
    w.particles.spawn({ x: b.pos.x + rand(-1, 1) * k, y: b.pos.y + rand(-1, 1) * k, z: b.pos.z, life: 0.3, s0: 2 * k, s1: 0.4, c0: C.pale, c1: C.blue, a0: 1, a1: 0.3 });
  }

  // The blast goes off: full damage to what it struck, splash to everything close by.
  private burst(direct: Target | null): void {
    const w = this.w, b = this.blast, big = b.big, R = big ? BLAST2.radius : POWER.blastRadius;
    if (!b.active) return;
    b.active = false;
    w.fx.impact(b.pos.x, b.pos.y, b.pos.z); // 0.23 (G8)
    if (b.pos.y - w.ground(b.pos.x, b.pos.z) < 16) w.amb.scar(b.pos.x, b.pos.z, 9); // (G7)
    if (direct) w.stats.hits++;
    for (const t of [...w.targets]) {
      if (!t.alive) continue;
      if (t === direct) w.strike(t, big ? BLAST2.damage : POWER.blastDamage, b.pos, 'blast', w.vs('blast', t));
      else if (t.pos.distanceTo(b.pos) < R + t.radius) w.strike(t, big ? BLAST2.splash : POWER.blastSplash, t.pos, 'blast');
    }
    const P = w.particles;
    P.explosion(b.pos.x, b.pos.y, b.pos.z, big ? 15 : 9, [C.cyan, C.pale, C.white, C.blue], 0, 0, 0, BLUE);
    if (big) w.fx.light(b.pos.x, b.pos.y, b.pos.z, C.cyan, 260, 0.45, 1.4);
    for (let i = 0; i < (big ? 44 : 26); i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = R / 0.3;
      P.spawn({ x: b.pos.x, y: b.pos.y, z: b.pos.z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, life: 0.3, s0: 2.6, s1: 0.8, c0: C.white, c1: C.cyan, a0: 1, a1: 0.4 });
    }
    w.shake(big ? 0.8 : 0.45); w.audio.explosion(big, b.pos);
  }

  // ---- damage ------------------------------------------------------------------------------
  // The shield bubble takes the hit instead of the armour. Returns true if it did.
  absorb(): boolean {
    if (this.shield <= 0) return false;
    const w = this.w, p = w.flight.pos;
    this.shield--; this.shieldFlash = 1;
    w.particles.sparks(p.x, p.y, p.z, C.cyan, 12, 70);
    w.audio.shield();
    if (this.shield === 0) { w.say('SHIELD BUBBLE GONE', C.red, 1.6); w.particles.explosion(p.x, p.y, p.z, 5, [C.cyan, C.pale, C.white], 0, 0, 0, BLUE); w.audio.clank(); }
    w.shake(0.3);
    return true;
  }
  // A hard hit knocks the cannons down one level.
  bigHit(dmg: number): void {
    if (dmg < POWER.bigHit || this.cannon <= 1) return;
    this.cannon--;
    this.w.say('CANNON POWER LOST: ' + CANNON_NAMES[this.cannon], C.red, 2);
  }
  // 0.30: a hit that leaves the armour critical takes the charge shot away. Another has to be found.
  critical(): void {
    if (!this.blastOn || this.w.hp >= POWER.chargeLostAt) return;
    this.loseCharge();
    this.w.say('CHARGE SHOT LOST', C.red, 2.4);
  }
  private loseCharge(): void { this.blastOn = false; this.lostT = 1; if (!this.canCharge) { this.charge = 0; this.charge2 = 0; this.blastTarget = null; } }
  lostT = 0; // counts down from 1 after the charge shot is lost (the HUD's gauge breaks up)
  // Armour gone with an extra life in hand: the ship carries on with full armour.
  revive(): boolean {
    if (this.lives <= 0) return false;
    const w = this.w, p = w.flight.pos;
    this.lives--; this.invuln = POWER.reviveTime; if (this.blastOn) this.loseCharge(); // the ship was as good as lost: the charge shot goes with it
    w.hp = this.maxHp;
    for (const q of w.bolts) if (q.active && q.owner === 1 && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 220) q.active = false;
    for (const m of w.missiles) if (m.active && m.owner === 1) m.active = false;
    w.particles.explosion(p.x, p.y, p.z, 10, [C.white, C.yellow, C.cyan, C.pale], 0, 0, 0, BLUE);
    w.say('EXTRA LIFE USED', C.yellow, 2.6);
    w.audio.pickup(); w.flashT = 0.6;
    return true;
  }

  // ---- per frame: timers, wing drones, rings, the blast and the bubble ------------------------------
  update(dt: number): void {
    const w = this.w, fl = w.flight, R = w.boltR;
    this.overT = Math.max(0, this.overT - dt); this.rapidT = Math.max(0, this.rapidT - dt); this.wingT = Math.max(0, this.wingT - dt); this.modT = Math.max(0, this.modT - dt);
    if (this.wingT <= 0) this.guard = false;
    this.invuln = Math.max(0, this.invuln - dt); this.lostT = Math.max(0, this.lostT - dt); this.shieldFlash = Math.max(0, this.shieldFlash - dt * 4);
    fl.freeBoost = this.overT > 0;
    if (this.overT > 0) { fl.boost = fl.boost + (100 - fl.boost) * Math.min(1, dt * 6); fl.boostLock = false; }
    const alive = w.playerAlive && !w.freezePlayer;
    w.rig.root.visible = w.playerAlive && (this.invuln <= 0 || Math.floor(w.time * 14) % 2 === 0);

    // wing drones hold beside the ship
    const wingsOn = alive && this.wingT > 0;
    for (let i = 0; i < 2; i++) {
      const m = this.wings[i];
      if (!wingsOn) { m.visible = false; continue; }
      v1.copy(WING_OFF[i]); v1.y += Math.sin(w.time * 3 + i * 2) * 0.8; fl.local(v1, v1);
      if (!this.wingInit) this.wingPos[i].copy(v1); else this.wingPos[i].lerp(v1, 1 - Math.exp(-dt * 16));
      m.position.copy(this.wingPos[i]); m.quaternion.copy(fl.q);
      m.visible = this.wingT > 3 || Math.floor(w.time * 8) % 2 === 0;
      if (Math.random() < dt * 30) w.particles.spawn({ x: m.position.x - fl.fwd.x * 2.2, y: m.position.y - fl.fwd.y * 2.2, z: m.position.z - fl.fwd.z * 2.2, life: 0.15, s0: 0.6, s1: 0.2, c0: C.pale, c1: C.cyan });
    }
    this.wingInit = wingsOn;
    // rapid fire runs the drones gold with the ship
    this.wingMat.uniforms.uFlash.value = this.rapidT > 0 ? 0.2 + Math.sin(w.time * 13) * 0.09 : 0;
    (this.wingMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.amber);

    // score rings
    const z = fl.pos.z, moved = z - this.prevZ;
    for (const r of this.rings) {
      if (r.state !== 0) continue;
      r.t += dt;
      r.mesh.rotation.z = r.t * 0.9;
      const s = 1 + Math.sin(r.t * 4) * 0.04; r.mesh.scale.set(s, s, 1);
      if (!alive) continue;
      if (moved > 0 && moved < 40 && this.prevZ < r.pos.z && z >= r.pos.z) {
        // where the ship crossed the ring's plane
        const k = (r.pos.z - this.prevZ) / moved;
        const x = fl.pos.x - fl.vel.x * dt * (1 - k), y = fl.pos.y - fl.vel.y * dt * (1 - k);
        if (Math.hypot(x - r.pos.x, y - r.pos.y) < RING_RADIUS + 1.5) this.takeRing(r); else this.missRing(r);
      } else if (z > r.pos.z + 40) { r.state = 2; r.mesh.visible = false; }
    }
    this.prevZ = z;

    this.stepBlast(dt);

    // charge glow at the nose
    if (alive && this.charge > 0.2) {
      v1.set(0, -0.8, 8.5); fl.local(v1, v1);
      const full = this.charge >= 1, two = this.charge2 >= 1, s = two ? 4.4 + Math.sin(w.time * 44) * 0.9 : full ? 2.6 + this.charge2 * 1.2 + Math.sin(w.time * 30) * 0.6 : this.charge * 2;
      R.add(v1.x, v1.y, v1.z, fl.fwd, s, s, full ? C.white : C.cyan);
      if (two) R.add(v1.x, v1.y, v1.z, fl.fwd, s * 1.7, s * 1.7, C.blue);
      if (Math.random() < dt * (full ? 40 : 18)) {
        const a = Math.random() * Math.PI * 2, d = 5;
        v2.copy(v1).addScaledVector(fl.right, Math.cos(a) * d).addScaledVector(fl.up, Math.sin(a) * d);
        w.particles.spawn({ x: v2.x, y: v2.y, z: v2.z, vx: fl.vel.x + (v1.x - v2.x) * 6, vy: fl.vel.y + (v1.y - v2.y) * 6, vz: fl.vel.z + (v1.z - v2.z) * 6, life: 0.16, s0: 0.7, s1: 0.3, c0: C.pale, c1: C.cyan });
      }
    }

    // shield bubble: a thin turning hoop round the ship, one side per hit it can still take
    if (alive && this.shield > 0) {
      const hit = this.shieldFlash > 0.3;
      const col = hit ? C.white : this.shield === 1 && Math.floor(w.time * 6) % 2 ? C.blue : C.cyan;
      const rad = hit ? 9 : 8, n = 6, a0 = w.time * 1.2;
      for (let i = 0; i < n; i++) {
        if (!hit && i % 2 === 1 && (i - 1) / 2 >= this.shield) continue; // a side goes dark with each hit taken
        const a = a0 + (i / n) * Math.PI * 2, b = a + (Math.PI * 2) / n;
        v1.copy(fl.pos).addScaledVector(fl.right, Math.cos(a) * rad).addScaledVector(fl.up, Math.sin(a) * rad * 0.8);
        v2.copy(fl.pos).addScaledVector(fl.right, Math.cos(b) * rad).addScaledVector(fl.up, Math.sin(b) * rad * 0.8);
        v3.copy(v2).sub(v1); const len = v3.length(); v3.divideScalar(len);
        R.add((v1.x + v2.x) / 2, (v1.y + v2.y) / 2, (v1.z + v2.z) / 2, v3, len, hit ? 0.5 : 0.26, col);
      }
    }
  }

  private takeRing(r: Ring): void {
    const w = this.w, n = w.def.rings[r.chain].at.length;
    r.state = 1; r.mesh.visible = false;
    const hits = ++this.chainHits[r.chain];
    w.stats.score += POWER.ringScore;
    w.particles.sparks(r.pos.x, r.pos.y, r.pos.z, C.amber, 16, 80);
    w.audio.ring(hits);
    if (hits === n && !this.chainBroken[r.chain]) {
      this.chainsDone++;
      w.stats.score += POWER.chainScore;
      const before = this.maxHp; this.maxHp = Math.min(POWER.maxHp + 10 * level(this.w.up, 'armour'), this.maxHp + POWER.chainArmour);
      w.hp = Math.min(this.maxHp, w.hp + POWER.chainArmour);
      w.say(this.maxHp > before ? 'RING CHAIN COMPLETE  ARMOUR EXTENDED' : 'RING CHAIN COMPLETE  +' + POWER.chainScore, C.amber, 3);
      w.audio.clear();
    } else w.say('RING ' + hits + ' / ' + n, C.amber, 1.1);
  }
  private missRing(r: Ring): void {
    r.state = 2; r.mesh.visible = false;
    if (!this.chainBroken[r.chain]) { this.chainBroken[r.chain] = true; this.w.say('RING MISSED', C.steel, 1.2); }
  }

  // ---- collecting -----------------------------------------------------------------------------
  // Returns the message to show, or '' when the ship already has all it can carry of this kind.
  collect(kind: string): string {
    const w = this.w;
    switch (kind) {
      case 'cannon': if (this.cannon >= POWER.cannonMax) return ''; this.cannon++; return 'CANNONS: ' + CANNON_NAMES[this.cannon] + (this.cannon === 2 ? ' SPREAD' : ' BOLTS');
      case 'repair': case 'repairL': {
        const before = w.hp; w.hp = Math.min(this.maxHp, w.hp + (kind === 'repair' ? POWER.repairS : POWER.repairL));
        return w.hp > before ? 'ARMOUR +' + Math.round(w.hp - before) : '';
      }
      case 'charge': if (this.blastOn) return ''; this.blastOn = true; this.lostT = 0; return 'CHARGE SHOT  HOLD FIRE, THEN LET GO';
      case 'shield': if (this.shield >= POWER.shieldHits) return ''; this.shield = POWER.shieldHits; return 'SHIELD BUBBLE';
      case 'overdrive': this.overT = POWER.overdriveTime; w.flight.boost = 100; w.flight.boostLock = false; return 'BOOST OVERDRIVE';
      case 'rapid': this.rapidT = POWER.rapidTime; return 'RAPID FIRE';
      case 'wing': this.wingT = POWER.wingTime; return 'WING DRONES';
      case 'pierce': case 'ricochet': case 'explosive': this.mod = kind === 'pierce' ? 1 : kind === 'ricochet' ? 2 : 3; this.modT = MOD.time; return MOD_NAMES[this.mod] + ' ROUNDS';
      case 'life': if (this.lives >= POWER.lifeMax) return ''; this.lives++; return 'EXTRA LIFE';
    }
    return '';
  }
}
