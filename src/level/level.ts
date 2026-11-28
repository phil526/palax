import * as THREE from 'three';
import type { PickupKind } from '../entities/pickups';
import type { VoxModel } from '../render/voxel';
import type { TerrainDef } from './terrain';
import { far } from './far';

// What every mission shares. All five planets are laid out on the same skeleton: the rails run
// from z 0 to the mouth of the arena, the areas change at the same places, the checkpoint and the
// boss stand at the same spots. Only what is built on the skeleton differs from world to world.
export interface AABB { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }

// (Places are given as they were first laid out and moved by far(): see far.ts.)
export const ZONE_Z = [-600, 900, 2350, 3350, 4450, 5780].map(far);
export const TRIG_Z = [140, 1000, 2380, 3380, 4480, 5800].map(far);
export const WARP_Z = [0, 900, far(2380) - 130, far(3380) - 100, far(4480) - 80, far(5700)]; // where the test warps set the ship down: just short of each area
export const BOSS_POS = new THREE.Vector3(0, 12, far(6430));
export const START = new THREE.Vector3(0, 310, -60);
export const CHECKPOINT = new THREE.Vector3(0, 150, far(5560));
export const STORM = { z0: far(4450) - 30, z1: far(5720) };

export type LevelId = 'koran' | 'velta' | 'draxis' | 'nexus' | 'lyria';
export const CAMPAIGN: LevelId[] = ['koran', 'velta', 'draxis', 'nexus', 'lyria'];

// Enemy kinds are declared here so that level tables do not have to import the enemy code.
export type EnemyKind = 'razorwing' | 'sandsting' | 'gunship' | 'drone' | 'turret' | 'shielder' | 'skiff' | 'scythe' | 'phase';
export interface Wave { z: number; k: EnemyKind[]; shield?: number; hold?: boolean } // hold: comes at its place, never early
export interface Grade { mul: number[]; add: number[]; sat: number }
// A faction's own look for one kind of enemy: the model, how big it is drawn and what the HUD calls it.
export interface Skin { key: string; build: () => VoxModel; scale: number; name: string; head?: () => VoxModel; shot?: number }
export interface Radio { who: string; lines: string[] }

// The look of a world: its palette, rock, sky, fog and weather.
export interface Theme {
  palette: number[];       // the 48 colours the picture is snapped to
  ramp: number[];          // six rock colours, dark to light
  style: number;           // how the rock is painted: 0 sandstone, 1 jungle, 2 basalt, 3 hull plate, 4 ice
  sky: number[];           // zenith, middle, low
  skyStyle: number;        // 0 desert, 1 jungle, 2 volcanic, 3 orbit, 4 polar
  sun: number; halo: number; cloud: number; far: number[]; // horizon shapes, far and near
  light: number[];         // direction to the sun
  fog: number; fogStorm: number; fogNear: number; fogFar: number;
  liquid?: { a: number; b: number; glow: number; w: number }; // a river down the middle of the route
  dust: number[];          // motes in the air: light, dark, and the two colours of the storm
  weather: string;         // what the world's weather is called
  stormZ?: [number, number]; // where the weather lies on the route (the fifth area if not given)
  stormDepth?: number;     // how thick it gets, 0 to 1
  lightning: boolean;
  grades: Grade[];
}

export interface LevelDef {
  id: LevelId; name: string; title: string; goal: string; blurb: string[];
  zones: string[]; labels: string[];
  waves: Wave[][];
  farWaves?: [number, number, EnemyKind[], number?][];      // waves in the new stretches: [stretch, how far into it, who, shielded one]
  railPickups: [PickupKind, number, number, number][];
  farPickups?: [PickupKind, number, number, number, number][]; // power-ups in the new stretches: [kind, stretch, how far into it, x, y]
  arenaPickups: [PickupKind, number, number, number][];
  hiddenLife: { x: number; y: number; z: number } | null;
  rings: { z: number; step: number; at: [number, number][] }[];
  terrain: TerrainDef; theme: Theme;
  skins: Partial<Record<EnemyKind, Skin>>;
  bossName: string; bossSub: string; arena: string;
  enemyTag: string; villain: string; // radio caption and portrait of whoever commands the enemy here
  radio: { start: string[]; storm: string[]; taunt: string[]; heavy: string[]; heavyNote: string; win: string[] };
  won: string; lost: string;
}
