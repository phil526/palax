import * as THREE from 'three';
import type { LevelId } from '../level/level';
import type { AABB } from '../level/level';
import type { BoltRenderer } from '../render/effects';
import { ScrapHauler, BossState } from './boss';
import { Dreadnought } from './dreadnought';
import { MagmaTitan } from './magmatitan';
import { SignalCore } from './signalcore';
import { ThornSpine } from './thornspine';
import type { Patterns } from './patterns';
import type { Target } from './types';
import type { World } from './world';

// What the world, the HUD, the cameras and the tests ask of whatever waits in the arena.
export interface Boss {
  group: THREE.Group; field: THREE.Group; readonly extras: THREE.Object3D[];
  state: BossState;
  readonly nodes: Target[]; // what has to be destroyed before the core opens (the HUD shows a pip for each)
  core: Target;
  readonly minor?: Target[]; // lesser things it throws out that can be shot (mines, spores)
  // 0.19: weapons that can be shot off, and the points its big attacks are charged at (each says whether it can be hit now)
  readonly more: Target[];
  readonly pat: Patterns; // its set pieces (the arena's own hazard waits while one is under way)
  readonly weak: Target | null; // 0.20: the guard part whose shutter is open just now (it takes more), if any
  readonly last: boolean;       // 0.20: its last stand has begun
  readonly stagger: number; readonly stunned: boolean; // how full its stagger meter is (or how much of the stun is left), and whether it is stunned
  // Something in the arena has gone off against it: damage to whatever is open, and it is staggered.
  struck(dmg: number, from: THREE.Vector3): void;
  origin: THREE.Vector3;
  readonly active: boolean; readonly totalHp: number; readonly totalMax: number;
  power: number; rage: boolean; readonly hum: number;
  ringR: number; ringY: number; lapR: number; lapY: number; introDur: number;
  readonly objective: string; dyingText: string; doneText: string;
  intro(t: number, dt: number): void;
  introShot(t: number, cam: THREE.PerspectiveCamera): void;
  begin(): void;
  reset(awake?: boolean): void;
  update(dt: number): void;
  draw(r: BoltRenderer): void;
  solidAt(x: number, y: number, z: number, r: number): AABB | null;
  escort(i: number, n: number, out: THREE.Vector3): void;
  dispose(): void;
}

const MAKERS: Partial<Record<LevelId, (w: World) => Boss>> = {
  koran: (w) => new ScrapHauler(w),
  velta: (w) => new ThornSpine(w),
  draxis: (w) => new MagmaTitan(w),
  nexus: (w) => new Dreadnought(w),
  lyria: (w) => new SignalCore(w),
};
export function register(id: LevelId, make: (w: World) => Boss): void { MAKERS[id] = make; }
export function makeBoss(id: LevelId, w: World): Boss { return (MAKERS[id] ?? MAKERS.koran!)(w); }
