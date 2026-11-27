import * as THREE from 'three';
import { TUNE } from '../config';
import { Controls } from './input';

const D2R = Math.PI / 180;
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const tq = new THREE.Quaternion(), tv = new THREE.Vector3(), tv2 = new THREE.Vector3();
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

// Arcade flight with momentum. Model space: +Z forward, +Y up, +X left.
export class Flight {
  pos = new THREE.Vector3();
  q = new THREE.Quaternion();
  fwd = new THREE.Vector3(0, 0, 1);
  up = new THREE.Vector3(0, 1, 0);
  right = new THREE.Vector3(-1, 0, 0);
  velDir = new THREE.Vector3(0, 0, 1);
  vel = new THREE.Vector3();
  speed = TUNE.speed0;
  pitchRate = 0; yawRate = 0; rollRate = 0; // deg/s
  boost = TUNE.boostMax;
  boosting = false;
  boostLock = false; // tank ran dry; release to re-arm
  stalled = false;
  stallK = 1; // control authority 0.3..1
  barrel = 0; barrelDir = 0; barrelCd = 0;
  bank = 0; // visual bank from yaw, radians
  noRollT = 0;
  throttleIn = 0;
  autoLevel = true;
  time = 0;

  reset(x: number, y: number, z: number, yawDeg = 0): void {
    this.pos.set(x, y, z);
    this.q.setFromAxisAngle(AY, yawDeg * D2R);
    this.speed = TUNE.speed0;
    this.pitchRate = this.yawRate = this.rollRate = 0;
    this.boost = TUNE.boostMax; this.boosting = false; this.boostLock = false;
    this.barrel = 0; this.barrelCd = 0; this.bank = 0; this.stalled = false; this.stallK = 1;
    this.basis();
    this.velDir.copy(this.fwd);
    this.vel.copy(this.fwd).multiplyScalar(this.speed);
  }

  private basis(): void {
    this.fwd.set(0, 0, 1).applyQuaternion(this.q);
    this.up.set(0, 1, 0).applyQuaternion(this.q);
    this.right.crossVectors(this.fwd, this.up);
  }

  get deflecting(): boolean { return this.barrel > 0; }
  get rollAngle(): number { return Math.atan2(-this.right.y, this.up.y); }

  dodge(dir: number): boolean {
    if (this.barrelCd > 0 || dir === 0) return false;
    this.barrel = TUNE.barrelTime; this.barrelDir = dir; this.barrelCd = TUNE.barrelCooldown + TUNE.barrelTime;
    return true;
  }

  // Turn the nose to a new heading (used when bouncing off terrain).
  redirect(dir: THREE.Vector3, blend = 1): void {
    tv.copy(this.fwd).lerp(dir, blend).normalize();
    tq.setFromUnitVectors(this.fwd, tv);
    this.q.premultiply(tq).normalize();
    this.basis();
    this.velDir.copy(this.fwd);
  }

  update(dt: number, c: Controls): void {
    this.time += dt;
    const T = TUNE;
    // --- stall: authority fades below the threshold
    this.stalled = this.speed < T.stall;
    this.stallK = this.stalled ? 0.3 + 0.7 * clamp((this.speed - T.minSpeed) / (T.stall - T.minSpeed), 0, 1) : 1;
    const k = this.stallK;

    // --- rotation rates ease toward the stick
    this.pitchRate += (c.pitch * T.pitch * k - this.pitchRate) * ease(dt, T.pitchIn);
    this.yawRate += (c.yaw * T.yaw * k - this.yawRate) * ease(dt, T.pitchIn);
    let rollTarget = c.roll * T.roll * (0.45 + 0.55 * k);
    if (Math.abs(c.roll) > 0.05) this.noRollT = 0; else this.noRollT += dt;
    if (this.barrel > 0) {
      rollTarget = this.barrelDir * (360 / T.barrelTime);
      this.barrel -= dt;
      this.pos.addScaledVector(this.right, this.barrelDir * 62 * dt);
    } else if (this.autoLevel && this.noRollT > 0.3 && Math.abs(this.fwd.y) < 0.9) {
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
    const bankTarget = clamp(this.yawRate / T.yaw, -1, 1) * 0.6;
    this.bank += (bankTarget - this.bank) * ease(dt, 0.12);

    // --- thrust, gravity-like dive gain, climb and turn penalties
    this.throttleIn = c.throttle;
    const wantBoost = c.boost && !this.boostLock && this.boost > 0;
    if (!c.boost) this.boostLock = false;
    this.boosting = wantBoost;
    let acc = 0;
    const limit = this.boosting ? T.boostSpeed : T.maxSpeed + 45 * Math.max(0, -this.fwd.y);
    if (this.boosting) {
      acc = T.boostAccel;
      this.boost -= T.boostUse * dt;
      if (this.boost <= 0) { this.boost = 0; this.boostLock = true; }
    } else {
      this.boost = Math.min(T.boostMax, this.boost + T.boostRegen * dt);
      if (c.throttle > 0.05) acc = T.accel * c.throttle;
      else if (c.throttle < -0.05) acc = this.speed > T.minSpeed + 4 ? T.brake * c.throttle : 0;
      else acc = clamp((T.cruise - this.speed) * 0.6, -10, T.cruiseAccel);
    }
    if (this.speed > limit) acc = Math.min(acc, 0) - (this.speed - limit) * 1.5;
    acc += this.fwd.y < 0 ? T.diveGain * -this.fwd.y : -T.climbPenalty * this.fwd.y;
    const turn = Math.min(1, Math.hypot(this.pitchRate / T.pitch, this.yawRate / T.yaw));
    acc -= T.turnDrag * turn * turn * this.speed;
    this.speed = Math.max(T.minSpeed - 4, this.speed + acc * dt);

    // --- velocity trails the nose slightly, which gives the slide in hard turns
    this.velDir.lerp(this.fwd, ease(dt, 0.14)).normalize();
    this.vel.copy(this.velDir).multiplyScalar(this.speed);
    if (this.stalled) this.vel.y -= 34 * (1 - k);
    this.pos.addScaledVector(this.vel, dt);
  }

  // World position of a point given in ship space.
  local(v: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(v).applyQuaternion(this.q).add(this.pos);
  }
}

export const _scratch = tv2;
