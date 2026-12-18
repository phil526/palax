import { PANEL_INDICES } from '../render/voxel';
import * as THREE from 'three';
import { TUNE, WEAPON } from '../config';
import { BOMB_BOXES, POWER_SEGS, SUNLANCE_SCALE } from '../entities/sunlance';
import type { LevelId } from '../level/level';
import { C } from '../palette';
import { SEAT } from './camera';
import { clamp, rand } from './types';
import { level } from './upgrades';
import type { World } from './world';

// 0.24: the ten ship ideas (S1 to S10). Everything here is looks only: nothing in this file changes how
// the ship flies, what it can take or what it does to anything else. All of it is a suggestion.
export const SHIP_LOOK = {
  holes: 0.45, crack: 0.5,          // S1: armour left (0 to 1) below which panels are missing and the canopy is cracked
  recoil: 1.1, recoilTime: 0.1,     // S2: how far a barrel kicks back (voxels) and how long it takes to come home
  heatShot: 0.11, heatCool: 0.42, heatShow: 0.3, // S2: heat a shot adds, heat lost a second, and the heat at which barrels glow
  dustBelow: 24,                    // S4: dust is kicked up when the ship is this close to the ground
  dark: ['draxis', 'nexus'] as LevelId[], // S5: the worlds where the landing lights are on
  under: { koran: [C.sandHi, 0.1], velta: [C.green, 0.14], draxis: [C.magma, 0.5], nexus: [C.cyan, 0.2], lyria: [C.ice, 0.3] } as Record<LevelId, [number, number]>, // S5: the light the hull picks up from below
  brake: 0.9, canopy: 0.9,          // S6: how far the air brakes and the canopy open (radians)
  ripple: 0.6,                      // S8: seconds a shield ripple takes to cross the shell
  marksPer: 25,                     // S9: kills for each mark under the canopy
  visorRange: 560, flinch: 0.32,    // S10: how near a blast must be to show in the visor; seconds a flinch lasts
};

const v = new THREE.Vector3(), v2 = new THREE.Vector3(), q = new THREE.Quaternion(), col = new THREE.Color(), cyan = new THREE.Color(C.cyan);

export class ShipLook {
  heat = 0; kick = [0, 0];
  worst = 1; patched = false;
  flinch = 0; flash = 0; flashCol = C.orange;
  gear = 0; canopy = 0; brake = 0;
  visorUp = 0;                   // 0.34: his visor is lifted (the close-up on the pad)
  close = false;                 // the camera is close (hangar, cutscenes): the fine detail is drawn
  lookK = 0; lookYaw = 0; lookPitch = 0;
  ripple = { t: 0, dir: new THREE.Vector3(0, 0, 1) };
  shots = 0; ripples = 0; dust = 0; repairs = 0; // counted for the checks
  private lastHp = 1e9; private rippleDirty = false;

  constructor(private w: World) {}

  reset(): void {
    this.heat = 0; this.kick[0] = this.kick[1] = 0; this.worst = 1; this.patched = false; this.flinch = 0; this.flash = 0;
    this.gear = 0; this.canopy = 0; this.brake = 0; this.lookK = 0; this.ripple.t = 0; this.lastHp = 1e9;
    this.shots = 0; this.ripples = 0; this.dust = 0; this.repairs = 0;
  }

  // ---- what the game tells it ----
  // The cannons fired: side 1 the left barrel, -1 the right, 0 both.
  shot(side: number): void {
    if (side >= 0) this.kick[0] = 1;
    if (side <= 0) this.kick[1] = 1;
    this.heat = Math.min(1, this.heat + SHIP_LOOK.heatShot); this.shots++;
  }
  hurt(): void { this.flinch = 1; }
  // The shield took a hit from this point: a ripple runs round the shell from where it landed.
  shieldHit(from?: THREE.Vector3): void {
    const w = this.w, r = w.rig;
    if (from) v.copy(from).sub(w.flight.pos); else v.copy(w.flight.fwd);
    v.applyQuaternion(q.copy(w.flight.q).invert()).applyQuaternion(q.copy(r.shell.quaternion).invert());
    v.set(v.x / r.shell.scale.x, v.y / r.shell.scale.y, v.z / r.shell.scale.z);
    if (v.lengthSq() < 1e-6) v.set(0, 0, 1);
    this.ripple.dir.copy(v).normalize(); this.ripple.t = SHIP_LOOK.ripple; this.ripples++;
  }
  // Something blew up: if it is near and not behind him, it shows in Nero's visor.
  boom(x: number, y: number, z: number, size: number, c: number): void {
    const fl = this.w.flight;
    v.set(x, y, z).sub(fl.pos); const d = v.length();
    if (d > SHIP_LOOK.visorRange || size < 4 || v.dot(fl.fwd) < -0.2 * d) return;
    const k = clamp(size / 12, 0.35, 1) * (1 - 0.5 * d / SHIP_LOOK.visorRange);
    if (k > this.flash) { this.flash = k; this.flashCol = c; }
  }

  // 0.34: his visor lights up cyan for a moment, as the ship's systems come on
  glint(): void { this.flash = 0.9; this.flashCol = C.cyan; }

  // ---- every frame, after the ship itself has been posed ----
  update(dt: number): void {
    const w = this.w, r = w.rig, fl = w.flight, pw = w.pw, s = SUNLANCE_SCALE, t = w.time, L = SHIP_LOOK;
    const hf = w.hp / w.maxHp, alive = w.playerAlive && !w.freezePlayer, moving = fl.speed > 1;
    const pi = fl.pitchRate / TUNE.pitch, ri = fl.rollRate / TUNE.roll;
    const to = (a: number, b: number, rate: number) => (a < b ? Math.min(b, a + rate * dt) : Math.max(b, a - rate * dt));

    // S1: missing panels, a cracked canopy, and plates over the old scorch marks once a repair has been taken
    if (w.hp > this.lastHp + 0.5 && this.worst < 0.6) { this.patched = true; this.repairs++; }
    this.lastHp = w.hp; this.worst = Math.min(this.worst, hf);
    for (const m of r.holes) m.visible = hf < L.holes;
    r.crack.visible = hf < L.crack;
    for (const m of r.patch) m.visible = this.patched && hf >= 0.6;
    if (alive && hf < L.holes && dt > 0 && Math.random() < dt * 6) { // the hole in the right wing spits sparks
      fl.local(v.set(-(2.1 + 3.6) * s, 0.2, (-1.2 - 3.6) * s), v);
      for (let i = 0; i < 2; i++) w.particles.spawn({ x: v.x, y: v.y, z: v.z, vx: fl.vel.x * 0.75 + rand(-12, 12), vy: fl.vel.y * 0.75 + rand(-4, 14), vz: fl.vel.z * 0.75 + rand(-12, 12), life: rand(0.15, 0.3), s0: 0.34, s1: 0.1, c0: C.yellow, c1: C.orange, grav: 40 });
    }

    // S2: barrels kick back and glow when they have been firing; bombs hang under the belly
    this.heat = Math.max(0, this.heat - dt * L.heatCool);
    const pair = r.guns[pw.cannon - 1], lvl = pw.cannon;
    for (let i = 0; i < 2; i++) { this.kick[i] = Math.max(0, this.kick[i] - dt / L.recoilTime); pair[i].position.z = -this.kick[i] * L.recoil * s; }
    const hk = clamp((this.heat - L.heatShow) / (1 - L.heatShow), 0, 1), hs = lvl === 1 ? [0.66, 0.66, 1.3] : lvl === 2 ? [2.0, 0.6, 1.1] : [1.5, 1.5, 1.7];
    for (const [m, g, i] of [[r.hotL, r.gunL, 0], [r.hotR, r.gunR, 1]] as [THREE.Mesh, THREE.Vector3, number][]) {
      m.visible = hk > 0.02 && alive;
      m.position.set(g.x, g.y, g.z + 0.08 * s - this.kick[i] * L.recoil * s); m.scale.set(hs[0], hs[1], hs[2]);
    }
    r.hotMat.uniforms.uDither.value = 0.15 + hk * 0.85; r.hotMat.uniforms.uFlash.value = Math.max(0, hk - 0.6) * 1.6;
    (r.hotMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.pale);
    r.bombs.geometry.setDrawRange(0, clamp(w.bombs, 0, 3) * BOMB_BOXES * PANEL_INDICES);

    // S3 and S8: the coils' lights and the strips along the nose fill as the blast charges
    const ch = alive ? pw.charge : 0, full = ch >= 1;
    r.coilMat.uniforms.uFlash.value = full ? 0.55 + Math.sin(t * 30) * 0.3 : ch * 0.35;
    (r.coilMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.pale);
    r.power.visible = ch > 0.04;
    r.power.geometry.setDrawRange(0, Math.ceil(ch * POWER_SEGS) * 2 * PANEL_INDICES);
    // 0.25 (W3): the second stage: the strips beat faster as it builds and burn white when it is ready
    const c2 = alive ? pw.charge2 : 0;
    r.powerMat.uniforms.uFlash.value = c2 >= 1 ? 0.85 + Math.sin(t * 50) * 0.15 : full ? 0.5 + Math.sin(t * (30 + c2 * 30)) * 0.4 : 0;
    (r.powerMat.uniforms.uFlashCol.value as THREE.Color).setHex(c2 >= 1 ? C.white : C.pale);

    // S4: the afterburner cone, wider flames with a bigger tank, and dust off the ground when the ship is low
    const tank = r.fit.tank, flare = w.boostFlare;
    for (const m of [r.flameL, r.flameR]) { m.scale.x *= 1 + tank * 0.07; m.scale.y *= 1 + tank * 0.07; }
    const burn = (fl.boosting || flare > 0.05) && moving;
    for (const m of [r.burnL, r.burnR]) {
      m.visible = burn;
      const k = (1.25 + tank * 0.08) * (1 + flare * 0.5) * (0.92 + Math.random() * 0.16);
      m.scale.set(k, k, r.flameL.scale.z * (0.72 + Math.random() * 0.1));
    }
    if (alive && moving && dt > 0 && !w.launch) {
      const g = w.ground(fl.pos.x, fl.pos.z), h = fl.pos.y - g;
      if (h < L.dustBelow && fl.speed > 50 && Math.random() < dt * 60 * (1 - h / L.dustBelow)) {
        const sd = Math.random() < 0.5 ? -1 : 1, off = rand(4, 11) * sd, back = rand(-12, 4);
        const x = fl.pos.x + fl.right.x * off - fl.fwd.x * back, z = fl.pos.z + fl.right.z * off - fl.fwd.z * back, gy = w.ground(x, z), dry = w.amb.dry(x, z), du = w.def.theme.dust;
        const lava = w.def.id === 'draxis';
        w.particles.spawn({ x, y: gy + 1, z, vx: fl.vel.x * 0.9 + fl.right.x * sd * rand(10, 24), vy: rand(12, 28), vz: fl.vel.z * 0.9 + fl.right.z * sd * rand(10, 24), life: rand(0.32, 0.55), s0: 2, s1: rand(4, 6),
          c0: dry ? C.pale : lava ? C.orange : C.pale, c1: dry ? du[0] : lava ? C.magma : C.ice, a0: 1, a1: 0.3, drag: 0.5, glow: !dry && lava ? 1 : 0 });
        this.dust++;
      }
    }

    // S5: landing lights in the dark worlds, the panel's glow on Nero, and the colour of the ground on the underside
    const dark = L.dark.includes(w.def.id);
    r.land.visible = dark || this.gear > 0.5;
    if (dark && alive && moving) {
      v.copy(fl.pos).addScaledVector(fl.fwd, 46); const gy = w.ground(v.x, v.z);
      if (fl.pos.y - gy < 110) w.fx.light(v.x, Math.max(gy + 5, fl.pos.y - 30), v.z, C.pale, 58, 0, 0.75);
    }
    this.flash = Math.max(0, this.flash - dt * 3.2);
    col.setHex(C.cyan).lerp(v2Col(this.flashCol), clamp(this.flash * 1.4, 0, 1));
    (r.neroMat.uniforms.uFlashCol.value as THREE.Color).copy(col);
    r.neroMat.uniforms.uFlash.value = (dark ? 0.2 : 0.1) + Math.sin(t * 2.1) * 0.03 + this.flash * 0.2;
    const U = L.under[w.def.id] ?? [C.pale, 0], uh = fl.pos.y - w.ground(fl.pos.x, fl.pos.z);
    col.setHex(U[0]);
    (r.mat.uniforms.uUnder.value as THREE.Vector4).set(col.r, col.g, col.b, this.gear > 0.5 ? 0 : U[1] * clamp(1.15 - uh / 120, 0.3, 1));

    // S6: air brakes, thrust vanes, canards, the gear and the canopy
    this.brake = to(this.brake, fl.braking && moving ? 1 : 0, 7);
    r.brakeL.rotation.y = -this.brake * L.brake; r.brakeR.rotation.y = this.brake * L.brake;
    r.vaneL.rotation.x = clamp(pi * 0.35 + ri * 0.15, -0.45, 0.45); r.vaneR.rotation.x = clamp(pi * 0.35 - ri * 0.15, -0.45, 0.45);
    r.canL.rotation.x = clamp(-pi * 0.5 + ri * 0.25, -0.55, 0.55); r.canR.rotation.x = clamp(-pi * 0.5 - ri * 0.25, -0.55, 0.55);
    this.gear = to(this.gear, (w.launch && w.launch.t < 1.7) || w.seat ? 1 : 0, 2.2);
    this.canopy = w.seat ? to(this.canopy, w.seat.t < 0.9 ? 1 : 0, 1.35) : to(this.canopy, 0, 1.6); // 0.34: in the close-up it stays up a moment, then comes down slowly
    this.pose();

    // S7: the fine detail is only drawn when the camera is close
    for (const m of r.fine) m.visible = this.close; for (const m of r.neroFine) m.visible = this.close;

    // S8: a ripple round the shield from where a hit landed
    this.rippleStep(dt);

    // S10: Nero looks at what he has locked, ducks when the ship is hit, and blasts show in his visor
    const tg = w.lockTarget ?? (w.marks.length ? w.marks[w.marks.length - 1] : null) ?? pw.blastTarget;
    if (tg && alive) {
      v.copy(tg.pos).sub(fl.pos).applyQuaternion(q.copy(fl.q).invert());
      this.lookYaw = clamp(Math.atan2(v.x, v.z), -1.1, 1.1); this.lookPitch = clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.5, 0.5);
    }
    // 0.34: in the cockpit close-up he checks his panel, then looks up into the camera, then ahead
    const seatT = w.seat ? w.seat.t : w.brief && w.brief.phase === 'drop' && w.brief.t < SEAT.drop ? 1.2 + w.brief.t : -1;
    if (seatT >= 0) { this.lookYaw = to(this.lookYaw, seatT > 1.6 && seatT < 2.6 ? 0.12 : seatT < 1.6 ? 0.3 : 0, 2.6); this.lookPitch = to(this.lookPitch, seatT < 1.0 ? 0.28 : 0, 1.2); }
    this.lookK = to(this.lookK, (tg && alive) || seatT >= 0 ? 1 : 0, 5);
    this.flinch = Math.max(0, this.flinch - dt / L.flinch);
    const k = this.lookK, fk = this.flinch * this.flinch;
    r.head.rotation.set(r.head.rotation.x * (1 - k) + this.lookPitch * k + fk * 0.5, r.head.rotation.y * (1 - k) + this.lookYaw * k, 0);
    r.head.position.y = (1.98 - fk * 0.16) * s;
    r.torso.visible = r.head.visible;
    // 0.34: in the close-up on the pad his visor is up until the ship's systems come on, and the glass is drawn thinner so that he shows through it
    this.visorUp = to(this.visorUp, w.seat && w.seat.t < 1.95 ? 1 : 0, 9);
    r.visor.position.set(0, this.visorUp * 0.3 * s, this.visorUp * 0.03 * s);
    r.glassMat.uniforms.uDither.value = seatT >= 0 ? 0.13 : 0.3;
    r.visorMat.uniforms.uDither.value = 0.4 + this.flash * 0.6; r.visorMat.uniforms.uFlash.value = clamp(this.flash * 1.2, 0, 1);
    (r.visorMat.uniforms.uFlashCol.value as THREE.Color).setHex(this.flash > 0.6 ? C.pale : this.flashCol);
  }

  // The gear and the canopy as they stand now.
  private pose(): void {
    const r = this.w.rig;
    r.gear.visible = this.gear > 0.02; r.gear.scale.y = Math.max(0.05, this.gear);
    r.canopy.rotation.x = -this.canopy * SHIP_LOOK.canopy;
  }

  // On the pad in the hangar: gear down, canopy open, nothing hot, nothing broken, the close-up detail on.
  pad(): void {
    const w = this.w, r = w.rig;
    this.gear = 1; this.canopy = 1; this.heat = 0; this.brake = 0; this.flash = 0; this.flinch = 0; this.lookK = 0; this.ripple.t = 0;
    this.pose();
    for (const m of [...r.holes, ...r.patch, r.crack, r.hotL, r.hotR, r.power, r.burnL, r.burnR]) m.visible = false;
    for (const m of r.fine) m.visible = true; for (const m of r.neroFine) m.visible = true;
    r.torso.visible = false; r.land.visible = true;
    r.brakeL.rotation.y = r.brakeR.rotation.y = 0;
    r.bombs.geometry.setDrawRange(0, clamp(WEAPON.bombStart + level(w.up, 'bay'), 0, 3) * BOMB_BOXES * PANEL_INDICES);
    (r.mat.uniforms.uUnder.value as THREE.Vector4).set(0, 0, 0, 0);
    r.coilMat.uniforms.uFlash.value = 0;
  }

  private rippleStep(dt: number): void {
    const r = this.w.rig, R = this.ripple;
    if (R.t <= 0 && !this.rippleDirty) return;
    R.t = Math.max(0, R.t - dt);
    const g = r.shell.geometry, pos = g.getAttribute('position') as THREE.BufferAttribute, cl = g.getAttribute('color') as THREE.BufferAttribute, base = r.shellBase;
    const k = 1 - R.t / SHIP_LOOK.ripple, front = k * Math.PI, on = R.t > 0;
    for (let i = 0; i < pos.count; i += 3) {
      const o = i * 3;
      v.set(base[o] + base[o + 3] + base[o + 6], base[o + 1] + base[o + 4] + base[o + 7], base[o + 2] + base[o + 5] + base[o + 8]).normalize();
      const a = Math.acos(clamp(v.dot(R.dir), -1, 1)), push = on ? Math.max(0, 1 - Math.abs(a - front) / 0.5) * (1 - k * 0.5) : 0;
      col.copy(cyan).lerp(v2Col(C.pale), push);
      for (let j = 0; j < 3; j++) { const p = o + j * 3; pos.setXYZ(i + j, base[p] * (1 + push * 0.12), base[p + 1] * (1 + push * 0.12), base[p + 2] * (1 + push * 0.12)); cl.setXYZ(i + j, col.r, col.g, col.b); }
    }
    pos.needsUpdate = true; cl.needsUpdate = true; this.rippleDirty = on;
    if (on) { r.shell.visible = this.w.playerAlive; r.shellMat.uniforms.uDither.value = Math.max(r.shellMat.uniforms.uDither.value, 0.16 + 0.22 * (1 - k)); }
  }
}

const tmpCol = new THREE.Color();
function v2Col(hex: number): THREE.Color { return tmpCol.setHex(hex); }
void v2;
