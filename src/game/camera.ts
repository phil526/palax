import * as THREE from 'three';
import { TUNE } from '../config';
import { Flight } from './flight';

const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
  .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (-TUNE.camTilt * Math.PI) / 180));
const LEVEL = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const f = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3();
const m4 = new THREE.Matrix4(), q2 = new THREE.Quaternion(), qr = new THREE.Quaternion(), AXZ = new THREE.Vector3(0, 0, 1);
const d0 = new THREE.Vector3(), d1 = new THREE.Vector3();
// 0.23 (G10): how far the camera leans into a slide on the rail, how much further it drops back
// under boost, and the short look at the last enemy of a wave as it goes down.
// 0.31: the close-up no longer turns the camera towards the blast (closeTurn was 0.5): that swung the ship off to one side.
export const CAM_MOVES = { bank: 2.6, bankAt: 95, boostBack: 2.5, closeLife: 0.8, closeFov: 12, closeTurn: 0 };

// 0.34: the cockpit close-up. Two set-ups on Nero in his seat, measured from the middle of the ship in its own
// axes (x to its left, y up, z ahead): 0 = over the nose from his left, looking back at him; 1 = in close and head on, through the front hoop of the canopy.
// k runs 0 to 1 through the shot, and the camera eases in a little as it does.
export const SEAT = { len: 3.0, cut: 1.55, head: [0, 1.36, 2.1], drop: 1.3 }; // seconds on the pad, when it cuts to the second set-up, where his head is, seconds of it at the start of a drop
export function cockpitShot(c: THREE.PerspectiveCamera, fl: Flight, shot: number, k: number): void {
  const e = k * k * (3 - 2 * k);
  if (shot === 0) d0.set(1.7 - 0.4 * e, 2.0 - 0.15 * e, 6.2 - 0.9 * e); else d0.set(0.5 - 0.15 * e, 1.6, 5.7 - 0.5 * e);
  c.position.copy(d0.applyQuaternion(fl.q).add(fl.pos));
  c.up.copy(d1.set(0, 1, 0).applyQuaternion(fl.q));
  c.lookAt(d0.set(SEAT.head[0], SEAT.head[1], SEAT.head[2]).applyQuaternion(fl.q).add(fl.pos));
  const fov = shot === 0 ? 17 : 20;
  if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
}

// The three views the pilot can switch between while flying.
export const VIEWS = ['CHASE', 'FAR', 'COCKPIT'];
export const VIEW = { far: { dist: 1.7, height: 1.6 }, cockpit: { fwd: 1.5, up: 2.9, fov: 6 } };

// Third-person chase camera. In free flight it shares the ship's full orientation, roll
// included, with a short lag so manoeuvres read on screen. On rails it looks along the
// route and follows most of the ship's movement, so the ship can move about the screen.
export class ChaseCamera {
  q = new THREE.Quaternion();
  shake = 0;
  boostK = 0;
  private brakeK = 0;
  shakeOn = true;
  view = 0; // 0 chase, 1 far, 2 cockpit (from the pilot's seat, looking out over the nose)
  moves = true;   // 0.23: the camera work can be switched off in Settings
  bank = 0;       // degrees of lean right now
  close = { t: 0, p: new THREE.Vector3() }; // seconds of close-up left, and what it looks at
  private last = new THREE.Vector3(); private lat = 0;
  constructor(public cam: THREE.PerspectiveCamera) {}

  snap(fl: Flight): void { this.q.copy(fl.viewQ); this.boostK = this.brakeK = 0; this.shake = 0; this.bank = 0; this.lat = 0; this.close.t = 0; this.last.copy(fl.pos); this.place(fl, 0, null); }

  // A short close-up of a point in the world (the last enemy of a wave going down).
  closeUp(x: number, y: number, z: number): void { if (!this.moves) return; this.close.t = CAM_MOVES.closeLife; this.close.p.set(x, y, z); }

  addShake(a: number): void { this.shake = Math.min(1.6, this.shake + a); }

  update(dt: number, fl: Flight, ground: ((x: number, z: number) => number) | null): void {
    this.q.slerp(fl.viewQ, 1 - Math.exp(-dt / TUNE.camLag));
    const target = fl.boosting ? 1 : Math.max(0, (fl.speed - TUNE.maxSpeed) / (TUNE.boostSpeed - TUNE.maxSpeed));
    this.boostK += (target - this.boostK) * (1 - Math.exp(-dt / (fl.boosting ? 0.17 : 0.32)));
    this.brakeK += ((this.moves && fl.braking ? 1 : 0) - this.brakeK) * (1 - Math.exp(-dt / 0.22));
    this.shake = Math.max(0, this.shake - dt * 2.6);
    // the lean: on the rail the camera rolls a little the way the ship is sliding
    r.set(1, 0, 0).applyQuaternion(this.q);
    if (dt > 0) { const v = (fl.pos.x - this.last.x) * r.x + (fl.pos.y - this.last.y) * r.y + (fl.pos.z - this.last.z) * r.z; this.lat += (v / dt - this.lat) * (1 - Math.exp(-dt / 0.12)); }
    this.last.copy(fl.pos);
    const lean = this.moves && fl.mode === 'rail' ? Math.max(-1, Math.min(1, this.lat / CAM_MOVES.bankAt)) * CAM_MOVES.bank : 0;
    this.bank += (lean - this.bank) * (1 - Math.exp(-dt / 0.17));
    this.close.t = Math.max(0, this.close.t - dt);
    this.place(fl, dt, ground);
  }

  private place(fl: Flight, _dt: number, ground: ((x: number, z: number) => number) | null): void {
    f.set(0, 0, 1).applyQuaternion(this.q);
    u.set(0, 1, 0).applyQuaternion(this.q);
    r.crossVectors(f, u);
    const speedK = Math.max(0, Math.min(1, (fl.speed - TUNE.cruise) / (TUNE.maxSpeed - TUNE.cruise)));
    const cockpit = this.view === 2, far = this.view === 1;
    const dist = (TUNE.camDist + (TUNE.camDistBoost - TUNE.camDist + (this.moves ? CAM_MOVES.boostBack + (fl.agile ? 3.3 : 0) : 0)) * this.boostK + speedK * 1.5 - 1.6 * this.brakeK) * (far ? VIEW.far.dist : 1);
    const p = this.cam.position;
    if (cockpit) p.copy(fl.pos).addScaledVector(f, VIEW.cockpit.fwd).addScaledVector(u, VIEW.cockpit.up); // with the ship itself, not trailing it
    else p.copy(fl.pos).add(fl.viewRel).addScaledVector(f, -dist).addScaledVector(u, (TUNE.camHeight + this.boostK * 2.5 - this.brakeK * 0.5) * (far ? VIEW.far.height : 1));
    if (this.shakeOn && this.shake > 0) {
      const s = this.shake * 0.9;
      p.addScaledVector(r, (Math.random() - 0.5) * s).addScaledVector(u, (Math.random() - 0.5) * s);
    }
    // The camera is kept out of the ground. 0.31: when that lifts it, it turns to keep the ship where it was in the picture
    // (a rolled ship low over the ground used to slide off to one side).
    let lifted = false;
    if (ground) { const g = ground(p.x, p.z) + 2.5; if (p.y < g) { d0.copy(fl.pos).sub(p).normalize(); p.y = g; d1.copy(fl.pos).sub(p).normalize(); lifted = !cockpit; } }
    this.cam.quaternion.copy(this.q).multiply(cockpit ? LEVEL : FLIP);
    if (lifted) this.cam.quaternion.premultiply(qr.setFromUnitVectors(d0, d1));
    let ck = 0;
    if (this.close.t > 0 && this.moves) {
      // in and out again on a smooth curve; the picture closes in and the camera turns part of the way towards the blast
      ck = Math.sin(Math.PI * (1 - this.close.t / CAM_MOVES.closeLife)); ck *= ck;
      m4.lookAt(p, this.close.p, u); q2.setFromRotationMatrix(m4);
      if (CAM_MOVES.closeTurn > 0 && (this.cam.quaternion.dot(q2) > 0.5 || this.cam.quaternion.dot(q2) < -0.5)) this.cam.quaternion.slerp(q2, ck * CAM_MOVES.closeTurn);
    }
    if (Math.abs(this.bank) > 0.01) this.cam.quaternion.multiply(qr.setFromAxisAngle(AXZ, (this.bank * Math.PI) / 180));
    const fov = TUNE.fov + (cockpit ? VIEW.cockpit.fov : 0) + (TUNE.fovBoost - TUNE.fov) * this.boostK - (cockpit ? 0 : this.brakeK * 3) - CAM_MOVES.closeFov * ck;
    if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
}
