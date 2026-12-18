import * as THREE from 'three';

export interface Target {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  targetable: boolean;
  shielded?: boolean;
  weak?: Arm; // 0.20: the weapon of the ship's that does double damage to it
  role?: 'device' | 'weapon' | 'charge' | 'prop'; // 0.19: something in the arena to use, a boss weapon that can be shot off, the point an attack is charged at; 0.22: scenery on the run that can be set off
  name: string;
  hit(dmg: number, at: THREE.Vector3): void;
}

// The ship's three special weapons, for the things each is best against (0.20).
export type Arm = 'missile' | 'bomb' | 'blast';
export interface BoltOpt { kind?: number; pierce?: number; mod?: number; share?: number }

export interface Bolt {
  grazed?: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  life: number; dmg: number; owner: number; col: number; len: number; wid: number; active: boolean;
  tgt?: Target | null; // 0.20: what a shot sent back at the boss is flying at
  // 0.25: kind 0 needle, 1 dart, 2 slug, 3 pellet, 4 lance; how many more targets it goes on through; mod 1 ricochet, 2 explosive; what it struck last
  kind?: number; pierce?: number; mod?: number; last?: Target | null; life0?: number;
  share?: number; // how much of one shot it stands for in the accuracy count (a scatter pellet is a part of one)
}

export interface Missile {
  pos: THREE.Vector3; dir: THREE.Vector3; speed: number; life: number; dmg: number; owner: number;
  target: Target | null; turn: number; active: boolean; smokeT: number; tracking: boolean;
  drop: number; // seconds still falling from the rack before the motor lights
  torp?: boolean; // 0.25 (W4): a heavy torpedo
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);
export const D2R = Math.PI / 180;

const ax = new THREE.Vector3(), tq = new THREE.Quaternion();
// Rotate unit vector `v` toward unit vector `to` by at most maxRad. Returns the angle left.
export function turnToward(v: THREE.Vector3, to: THREE.Vector3, maxRad: number): number {
  const d = clamp(v.dot(to), -1, 1);
  const ang = Math.acos(d);
  if (ang < 1e-4) return 0;
  if (ang <= maxRad) { v.copy(to); return 0; }
  ax.crossVectors(v, to);
  if (ax.lengthSq() < 1e-8) ax.set(0, 1, 0); else ax.normalize();
  v.applyQuaternion(tq.setFromAxisAngle(ax, maxRad)).normalize();
  return ang - maxRad;
}

const mx = new THREE.Vector3(), my = new THREE.Vector3(), mm = new THREE.Matrix4();
const WUP = new THREE.Vector3(0, 1, 0);
// Orientation for a model whose +Z should point along `fwd`, with optional roll.
export function faceAlong(q: THREE.Quaternion, fwd: THREE.Vector3, roll = 0): void {
  mx.crossVectors(WUP, fwd);
  if (mx.lengthSq() < 1e-6) mx.set(1, 0, 0); else mx.normalize();
  my.crossVectors(fwd, mx);
  mm.makeBasis(mx, my, fwd);
  q.setFromRotationMatrix(mm);
  if (roll !== 0) q.multiply(tq.setFromAxisAngle(_Z, roll));
}
const _Z = new THREE.Vector3(0, 0, 1);
