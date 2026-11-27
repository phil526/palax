import * as THREE from 'three';
import { TUNE } from '../config';
import { Flight } from './flight';

const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
  .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (-TUNE.camTilt * Math.PI) / 180));
const f = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3();

// Third-person chase camera. In free flight it shares the ship's full orientation, roll
// included, with a short lag so manoeuvres read on screen. On rails it looks along the
// route and follows most of the ship's movement, so the ship can move about the screen.
export class ChaseCamera {
  q = new THREE.Quaternion();
  shake = 0;
  boostK = 0;
  shakeOn = true;
  constructor(public cam: THREE.PerspectiveCamera) {}

  snap(fl: Flight): void { this.q.copy(fl.viewQ); this.boostK = 0; this.shake = 0; this.place(fl, 0, null); }

  addShake(a: number): void { this.shake = Math.min(1.6, this.shake + a); }

  update(dt: number, fl: Flight, ground: ((x: number, z: number) => number) | null): void {
    this.q.slerp(fl.viewQ, 1 - Math.exp(-dt / TUNE.camLag));
    const target = fl.boosting ? 1 : Math.max(0, (fl.speed - TUNE.maxSpeed) / (TUNE.boostSpeed - TUNE.maxSpeed));
    this.boostK += (target - this.boostK) * (1 - Math.exp(-dt / 0.35));
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.place(fl, dt, ground);
  }

  private place(fl: Flight, _dt: number, ground: ((x: number, z: number) => number) | null): void {
    f.set(0, 0, 1).applyQuaternion(this.q);
    u.set(0, 1, 0).applyQuaternion(this.q);
    r.crossVectors(f, u);
    const speedK = Math.max(0, Math.min(1, (fl.speed - TUNE.cruise) / (TUNE.maxSpeed - TUNE.cruise)));
    const dist = TUNE.camDist + (TUNE.camDistBoost - TUNE.camDist) * this.boostK + speedK * 1.5;
    const p = this.cam.position;
    p.copy(fl.viewPos).addScaledVector(f, -dist).addScaledVector(u, TUNE.camHeight);
    if (this.shakeOn && this.shake > 0) {
      const s = this.shake * 0.9;
      p.addScaledVector(r, (Math.random() - 0.5) * s).addScaledVector(u, (Math.random() - 0.5) * s);
    }
    if (ground) { const g = ground(p.x, p.z) + 2.5; if (p.y < g) p.y = g; }
    this.cam.quaternion.copy(this.q).multiply(FLIP);
    const fov = TUNE.fov + (TUNE.fovBoost - TUNE.fov) * this.boostK;
    if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
}
