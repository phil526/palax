import * as THREE from 'three';
import { TUNE } from '../config';
import { Controls } from './input';
import { faceAlong, turnToward } from './types';

const D2R = Math.PI / 180;
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const tq = new THREE.Quaternion(), tv = new THREE.Vector3(), tv2 = new THREE.Vector3();
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// Small corrections stay precise. Throwing the stick across centre loads the
// opposite wing quickly, while letting go bleeds off the last bit of drift.
function steer(value: number, target: number, dt: number): number {
  const tau = value * target < 0 ? 0.045 : Math.abs(target) < 0.01 ? 0.083 : 0.065;
  return value + (target - value) * (1 - Math.exp(-dt / tau));
}
const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

// A point on the rail: centre of the flight window and its half width and half height.
export interface RailPoint { x: number; y: number; hw: number; hh: number }

// The Sunlance flies in two ways. In the canyon it is on rails: it is carried along the route
// and the stick moves it inside a window and swings the nose. In the boss arena it is free:
// arcade flight with momentum. Model space: +Z forward, +Y up, +X left.
export class Flight {
  pos = new THREE.Vector3();
  q = new THREE.Quaternion();
  fwd = new THREE.Vector3(0, 0, 1);
  up = new THREE.Vector3(0, 1, 0);
  right = new THREE.Vector3(-1, 0, 0);
  velDir = new THREE.Vector3(0, 0, 1);
  vel = new THREE.Vector3();
  agile = false;
  speed = TUNE.speed0;
  pitchRate = 0; yawRate = 0; rollRate = 0; // deg/s
  boost = TUNE.boostMax;
  boosting = false;
  braking = false;
  boostLock = false; // tank ran dry; release to re-arm
  freeBoost = false; // overdrive: boosting costs nothing
  useK = 1; regenK = 1; // the boost tank upgrade: how fast boost is used and comes back
  stalled = false;
  stallK = 1; // control authority 0.3..1
  barrel = 0; barrelDir = 0; barrelCd = 0;
  private dodgeSpin = 0;
  bank = 0; // visual bank, radians
  noRollT = 0;
  throttleIn = 0;
  autoLevel = true;
  time = 0;
  // rails
  mode: 'rail' | 'free' = 'free';
  rail: (z: number) => RailPoint = () => ({ x: 0, y: 200, hw: 80, hh: 50 });
  railZ = 0; offX = 0; offY = 0; offVX = 0; offVY = 0; // offX is to the pilot's right
  private leadX = 0; private leadY = 0; // 0.31: how far the moving ship sits ahead of the camera's centre
  aimYaw = 0; aimPitch = 0; // radians
  heading = new THREE.Vector3(0, 0, 1); // direction of travel: the rail on rails, the nose in free flight
  // what the camera follows
  viewPos = new THREE.Vector3();
  // 0.31: where that is from the ship. The world can move the ship after this step (a knock off the scenery), and the camera
  // goes with it: it follows the ship by this much, not a place the ship has just been thrown from.
  viewRel = new THREE.Vector3();
  viewQ = new THREE.Quaternion();
  private viewOff = new THREE.Vector3();
  // automatic barrel-roll turn back at the arena edge
  autoT = 0; autoSpun = 0; autoDir = 1; autoTarget = new THREE.Vector3();

  reset(x: number, y: number, z: number, yawDeg = 0): void {
    this.mode = 'free';
    this.pos.set(x, y, z);
    this.q.setFromAxisAngle(AY, yawDeg * D2R);
    this.speed = TUNE.speed0;
    this.common();
    this.basis();
    this.heading.copy(this.fwd);
    this.velDir.copy(this.fwd);
    this.vel.copy(this.fwd).multiplyScalar(this.speed);
    this.viewOff.set(0, 0, 0); this.viewRel.set(0, 0, 0); this.viewPos.copy(this.pos); this.viewQ.copy(this.q);
  }

  // Start on the rail at a distance along the route.
  resetRail(z: number): void {
    this.mode = 'rail';
    this.railZ = z; this.offX = this.offY = this.offVX = this.offVY = 0; this.leadX = this.leadY = 0; this.aimYaw = this.aimPitch = 0;
    this.speed = TUNE.railCruise;
    this.common();
    this.viewOff.set(0, 0, 0);
    this.updateRail(0, null);
  }

  private common(): void {
    this.pitchRate = this.yawRate = this.rollRate = 0;
    this.boost = TUNE.boostMax; this.boosting = false; this.braking = false; this.boostLock = false;
    this.dodgeSpin = 0; this.barrel = 0; this.barrelCd = 0; this.bank = 0; this.stalled = false; this.stallK = 1;
    this.autoT = 0; this.autoSpun = 0;
  }

  // Leave the rail: the ship keeps its position and nose, the camera eases across.
  toFree(): void {
    if (this.mode === 'free') return;
    if (this.barrel > 0) {
      this.dodgeSpin = this.barrelDir * 2 * Math.PI * (1 - Math.pow(this.barrel / TUNE.barrelTime, 1.7));
      this.unspin();
    }
    this.viewOff.copy(this.viewPos).sub(this.pos);
    this.mode = 'free';
    this.speed = Math.max(this.speed, 96);
    this.pitchRate = this.yawRate = this.rollRate = 0;
    this.velDir.copy(this.fwd);
    this.noRollT = 1;
  }

  private basis(): void {
    this.fwd.set(0, 0, 1).applyQuaternion(this.q);
    this.up.set(0, 1, 0).applyQuaternion(this.q);
    this.right.crossVectors(this.fwd, this.up);
  }

  private get rollSpeed(): number {
    return this.agile ? 52 + 61 * this.barrel / TUNE.barrelTime : 62;
  }

  get deflecting(): boolean { return this.barrel > 0 || this.autoT > 0; }
  get rollAngle(): number { return Math.atan2(-this.right.y, this.up.y); }

  dodge(dir: number): boolean {
    if (this.barrelCd > 0 || dir === 0 || this.autoT > 0) return false;
    this.barrel = TUNE.barrelTime; this.barrelDir = dir; this.barrelCd = TUNE.barrelCooldown + TUNE.barrelTime;
    return true;
  }

  // Take the controls for a barrel-roll turn toward a point (arena edge).
  startAuto(target: THREE.Vector3): void {
    this.unspin();
    this.autoTarget.copy(target);
    this.autoT = 2.8; this.autoSpun = 0;
    tv.copy(target).sub(this.pos);
    this.autoDir = tv.dot(this.right) >= 0 ? 1 : -1;
    this.barrel = 0; this.barrelCd = TUNE.barrelCooldown;
  }

  // Turn the nose to a new heading (used when bouncing off terrain).
  redirect(dir: THREE.Vector3, blend = 1): void {
    tv.copy(this.fwd).lerp(dir, blend).normalize();
    tq.setFromUnitVectors(this.fwd, tv);
    this.q.premultiply(tq).normalize();
    this.basis();
    this.velDir.copy(this.fwd);
  }

  // Strip the previous frame's dodge before applying pitch and yaw. The ship
  // rolls around its course while the camera and stick stay in the pilot's frame.
  private unspin(): void {
    if (!this.dodgeSpin) return;
    this.q.multiply(tq.setFromAxisAngle(AZ, -this.dodgeSpin)).normalize();
    this.dodgeSpin = 0;
    this.basis();
  }

  update(dt: number, c: Controls): void {
    this.time += dt;
    if (this.mode === 'rail') this.updateRail(dt, c);
    else {
      this.unspin();
      if (this.autoT > 0) this.updateAuto(dt); else this.updateFree(dt, c);
      this.heading.copy(this.fwd);
      this.viewOff.multiplyScalar(Math.exp(-dt / 0.35));
      this.viewPos.copy(this.pos).add(this.viewOff);
      this.viewQ.copy(this.q);
      if (this.barrel > 0) {
        this.dodgeSpin = this.barrelDir * 2 * Math.PI * (1 - Math.pow(this.barrel / TUNE.barrelTime, 1.7));
        this.q.multiply(tq.setFromAxisAngle(AZ, this.dodgeSpin));
        this.basis();
      }
    }
    this.viewRel.copy(this.viewPos).sub(this.pos);
  }

  // ---- on rails ---------------------------------------------------------------------
  private updateRail(dt: number, c: Controls | null): void {
    const T = TUNE;
    this.stalled = false; this.stallK = 1;
    const yaw = c ? c.yaw : 0, pitch = c ? c.pitch : 0, roll = c ? c.roll : 0, thr = c ? c.throttle : 0;
    // speed: cruise, brake or boost
    const wantBoost = !!c && c.boost && !this.boostLock && this.boost > 0;
    if (!c || !c.boost) this.boostLock = false;
    this.boosting = wantBoost;
    if (this.boosting) { if (!this.freeBoost) this.boost -= T.boostUse * this.useK * dt; if (this.boost <= 0) { this.boost = 0; this.boostLock = true; } }
    else this.boost = Math.min(T.boostMax, this.boost + T.boostRegen * this.regenK * dt);
    this.braking = !this.boosting && thr < -0.3;
    this.throttleIn = thr;
    const want = this.boosting ? T.railBoost : this.braking ? T.railBrake : T.railCruise * (thr > 0.3 ? 1.2 : 1);
    this.speed += (want - this.speed) * ease(dt, this.braking ? 0.22 : this.boosting ? (this.agile ? .155 : .27) : (this.agile ? .31 : .39));

    // carried along the route by distance, so bends do not change the speed
    const a = this.rail(this.railZ), b = this.rail(this.railZ + 10);
    const sx = (b.x - a.x) / 10, sy = (b.y - a.y) / 10;
    const len = Math.sqrt(1 + sx * sx + sy * sy);
    this.railZ += (this.speed * dt) / len;
    const p = this.rail(this.railZ);
    this.heading.set(sx, sy, 1).divideScalar(len);

    // the stick moves the ship inside the window
    const lateral = yaw * T.railMoveX + roll * T.railStrafe;
    // Retain a little lateral momentum on reversal. Snap back to a stable centre on release.
    const response = lateral * this.offVX < 0 ? .085 : lateral === 0 ? .105 : .054;
    this.offVX = this.agile ? this.offVX + (lateral - this.offVX) * ease(dt, response) : steer(this.offVX, lateral, dt);
    this.offVY = steer(this.offVY, pitch * T.railMoveY, dt);
    this.offX += this.offVX * dt; this.offY += this.offVY * dt;
    if (this.barrel > 0) { this.offX += this.barrelDir * this.rollSpeed * Math.min(dt, this.barrel); this.barrel = Math.max(0, this.barrel - dt); }
    this.barrelCd = Math.max(0, this.barrelCd - dt);
    if (this.offX > p.hw) { this.offX = p.hw; this.offVX = Math.min(0, this.offVX); }
    if (this.offX < -p.hw) { this.offX = -p.hw; this.offVX = Math.max(0, this.offVX); }
    if (this.offY > p.hh) { this.offY = p.hh; this.offVY = Math.min(0, this.offVY); }
    if (this.offY < -p.hh) { this.offY = -p.hh; this.offVY = Math.max(0, this.offVY); }

    // and swings the nose, which is where the guns point
    this.aimYaw = steer(this.aimYaw, yaw * T.railAimYaw * D2R, dt);
    this.aimPitch = steer(this.aimPitch, pitch * T.railAimPitch * D2R, dt);
    const bankT = clamp(yaw * (this.agile ? .61 : .48) + (this.offVX / T.railMoveX) * 0.18 + roll * 1.2, -1.45, 1.45);
    this.bank = steer(this.bank, bankT, dt);
    this.pitchRate = pitch * T.pitch; this.yawRate = yaw * T.yaw; this.rollRate = roll * T.roll;

    faceAlong(this.q, this.heading);
    this.q.multiply(tq.setFromAxisAngle(AY, -this.aimYaw));
    this.q.multiply(tq.setFromAxisAngle(AX, -this.aimPitch));
    if (this.barrel > 0) {
      // a snappy roll: it whips over at the start and settles into level at the end
      const k = 1 - this.barrel / T.barrelTime, e = 1 - Math.pow(1 - k, 1.7);
      this.q.multiply(tq.setFromAxisAngle(AZ, this.barrelDir * Math.PI * 2 * e));
    }
    this.basis();

    this.pos.set(p.x - this.offX, p.y + this.offY, this.railZ);
    this.vel.copy(this.heading).multiplyScalar(this.speed);
    this.vel.x -= this.offVX; this.vel.y += this.offVY;
    this.velDir.copy(this.vel).normalize();

    // 0.31: the camera is centred on the ship, wherever it is in the lane and whichever way it rolls
    this.leadX += (clamp(this.offVX * T.railCamLead, -T.railCamLeadX, T.railCamLeadX) - this.leadX) * ease(dt, 0.105);
    this.leadY += (clamp(this.offVY * T.railCamLead, -T.railCamLeadY, T.railCamLeadY) - this.leadY) * ease(dt, 0.105);
    this.viewPos.set(p.x - (this.offX - this.leadX), p.y + (this.offY - this.leadY), this.railZ);
    faceAlong(this.viewQ, this.heading);
    this.viewQ.multiply(tq.setFromAxisAngle(AY, -this.aimYaw * 0.3));
    this.viewQ.multiply(tq.setFromAxisAngle(AX, -this.aimPitch * 0.3));
    this.viewQ.multiply(tq.setFromAxisAngle(AZ, this.bank * 0.055));
  }

  // Push the ship sideways and up or down inside the window (rail collisions).
  nudge(dx: number, dy: number): void {
    this.offX -= dx; this.offY += dy;
    this.pos.x += dx; this.pos.y += dy;
  }

  // ---- automatic barrel-roll turn ------------------------------------------------
  private updateAuto(dt: number): void {
    const T = TUNE;
    this.autoT -= dt;
    this.stalled = false; this.stallK = 1; this.boosting = false; this.braking = false;
    this.boost = Math.min(T.boostMax, this.boost + T.boostRegen * this.regenK * dt);
    tv.copy(this.autoTarget).sub(this.pos).normalize();
    tv2.copy(this.fwd);
    const left = turnToward(tv2, tv, 150 * D2R * dt);
    tq.setFromUnitVectors(this.fwd, tv2);
    this.q.premultiply(tq);
    if (this.autoSpun < 360) {
      const step = Math.min(360 - this.autoSpun, (360 / 0.85) * dt);
      this.autoSpun += step;
      this.q.multiply(tq.setFromAxisAngle(AZ, this.autoDir * step * D2R));
      this.rollRate = this.autoDir * 360 / 0.85;
    } else this.rollRate = 0;
    this.q.normalize();
    this.basis();
    this.pitchRate = 0; this.yawRate = this.autoDir * T.yaw;
    this.bank += (0 - this.bank) * ease(dt, 0.12);
    this.speed += (130 - this.speed) * ease(dt, 0.5);
    this.velDir.lerp(this.fwd, ease(dt, 0.1)).normalize();
    this.vel.copy(this.velDir).multiplyScalar(this.speed);
    this.pos.addScaledVector(this.vel, dt);
    if ((left < 12 * D2R && this.autoSpun >= 360) || this.autoT <= 0) { this.autoT = 0; this.noRollT = 1; this.yawRate = 0; }
  }

  // ---- free flight -------------------------------------------------------------------
  private updateFree(dt: number, c: Controls): void {
    const T = TUNE;
    // --- stall: authority fades below the threshold
    this.stalled = this.speed < T.stall;
    this.stallK = this.stalled ? 0.3 + 0.7 * clamp((this.speed - T.minSpeed) / (T.stall - T.minSpeed), 0, 1) : 1;
    const k = this.stallK;

    // --- rotation rates ease toward the stick
    this.pitchRate = steer(this.pitchRate, c.pitch * T.pitch * k, dt);
    this.yawRate = steer(this.yawRate, c.yaw * T.yaw * k, dt);
    let rollTarget = c.roll * T.roll * (0.45 + 0.55 * k);
    if (Math.abs(c.roll) > 0.05) this.noRollT = 0; else this.noRollT += dt;
    if (this.barrel > 0) {
      rollTarget = 0;
      this.pos.addScaledVector(this.right, this.barrelDir * this.rollSpeed * Math.min(dt, this.barrel));
      this.barrel = Math.max(0, this.barrel - dt);
    } else if (this.autoLevel && this.noRollT > (this.agile ? .22 : .3) && Math.abs(this.fwd.y) < 0.9) {
      rollTarget = clamp(-this.rollAngle * 3.4 / D2R, -170, 170);
    }
    this.barrelCd = Math.max(0, this.barrelCd - dt);
    this.rollRate += (rollTarget - this.rollRate) * ease(dt, this.barrel > 0 ? 0.03 : T.rollIn);

    let pr = this.pitchRate, rr = this.rollRate;
    if (this.stalled) { // wobble while stalled
      rr += Math.sin(this.time * 9) * 40 * (1 - k);
      pr += Math.sin(this.time * 6.3) * 10 * (1 - k);
    }
    this.q.multiply(tq.setFromAxisAngle(AY, -this.yawRate * D2R * dt));
    this.q.multiply(tq.setFromAxisAngle(AX, -pr * D2R * dt));
    this.q.multiply(tq.setFromAxisAngle(AZ, rr * D2R * dt));
    this.q.normalize();
    this.basis();

    if (this.stalled && this.fwd.y > -0.92) { // nose drops toward the ground
      tv.set(0, -1, 0).cross(this.fwd); // rotation axis that carries fwd toward down
      if (tv.lengthSq() > 1e-5) {
        tv.normalize();
        this.q.premultiply(tq.setFromAxisAngle(tv, -70 * (1 - k + 0.25) * D2R * dt)).normalize();
        this.basis();
      }
    }

    // --- visual bank into yaw turns
    const bankTarget = clamp(this.yawRate / T.yaw, -1, 1) * (this.agile ? .72 : .6);
    this.bank += (bankTarget - this.bank) * ease(dt, 0.052);

    // --- thrust, gravity-like dive gain, climb and turn penalties
    this.throttleIn = c.throttle;
    const wantBoost = c.boost && !this.boostLock && this.boost > 0;
    if (!c.boost) this.boostLock = false;
    this.boosting = wantBoost;
    this.braking = !this.boosting && c.throttle < -0.3;
    let acc = 0;
    const limit = this.boosting ? T.boostSpeed : T.maxSpeed + 45 * Math.max(0, -this.fwd.y);
    if (this.boosting) {
      acc = T.boostAccel;
      if (!this.freeBoost) this.boost -= T.boostUse * this.useK * dt;
      if (this.boost <= 0) { this.boost = 0; this.boostLock = true; }
    } else {
      this.boost = Math.min(T.boostMax, this.boost + T.boostRegen * this.regenK * dt);
      if (c.throttle > 0.05) acc = T.accel * c.throttle;
      else if (c.throttle < -0.05) acc = this.speed > T.freeBrakeMin ? T.brake * c.throttle : clamp((T.freeBrakeMin - this.speed) * 0.6, 0, T.cruiseAccel);
      else acc = clamp((T.cruise - this.speed) * 0.6, -10, T.cruiseAccel);
    }
    if (this.speed > limit) acc = Math.min(acc, 0) - (this.speed - limit) * 1.5;
    acc += this.fwd.y < 0 ? T.diveGain * -this.fwd.y : -T.climbPenalty * this.fwd.y;
    const turn = Math.min(1, Math.hypot(this.pitchRate / T.pitch, this.yawRate / T.yaw));
    acc -= T.turnDrag * turn * turn * this.speed;
    this.speed = Math.max(T.minSpeed - 4, this.speed + acc * dt);

    // --- velocity trails the nose slightly, which gives the slide in hard turns
    this.velDir.lerp(this.fwd, ease(dt, this.braking ? 0.065 : this.boosting ? 0.14 : 0.105)).normalize();
    this.vel.copy(this.velDir).multiplyScalar(this.speed);
    if (this.stalled) this.vel.y -= 34 * (1 - k);
    this.pos.addScaledVector(this.vel, dt);
  }

  // Put the ship somewhere by hand (launch from the pad, the victory lap). Angles in radians.
  place(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, speed: number): void {
    this.mode = 'free';
    this.dodgeSpin = 0;
    this.pos.set(x, y, z);
    this.q.setFromAxisAngle(AY, yaw).multiply(tq.setFromAxisAngle(AX, -pitch)).multiply(tq.setFromAxisAngle(AZ, roll));
    this.basis();
    this.speed = speed; this.heading.copy(this.fwd); this.velDir.copy(this.fwd); this.vel.copy(this.fwd).multiplyScalar(speed);
    this.pitchRate = this.yawRate = this.rollRate = 0; this.bank = 0; this.barrel = 0; this.autoT = 0;
    this.viewOff.set(0, 0, 0); this.viewRel.set(0, 0, 0); this.viewPos.copy(this.pos); this.viewQ.copy(this.q);
  }

  // World position of a point given in ship space.
  local(v: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(v).applyQuaternion(this.q).add(this.pos);
  }
}
