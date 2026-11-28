import * as THREE from 'three';
import { VoxModel } from '../render/voxel';
import { liquidMaterial, terrainMaterial, voxMaterial } from '../render/materials';
import type { AABB, Theme } from './level';
import { LANE, PAD, Terrain, riverX, routeAt } from './terrain';

// A fixed 0..1 number for n: scenery is scattered the same way every time.
export function rnd(n: number): number { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }

// A piece of the scenery that moves: rotors, pump jacks, hanging loads, cable buckets, blinking lamps.
export interface Mover { mesh: THREE.Mesh; kind: 'spin' | 'rock' | 'swing' | 'slide' | 'blink' | 'bob' | 'turn'; speed: number; amp: number; phase: number; x0: number }

// What every world's scenery is made of: the ground, box-built structures in chunks along the
// route, the boxes that can be flown into, and the parts that move.
export class Scenery {
  terrain = new Terrain();
  group = new THREE.Group();
  solids: AABB[] = [];
  private buckets = new Map<number, AABB[]>();
  turrets: { pos: THREE.Vector3; enc: number }[] = []; // fixed guns, in place from the start
  padPos = new THREE.Vector3(PAD.x, PAD.y, PAD.z);
  protected mat = voxMaterial();
  protected rockMat = terrainMaterial();
  protected farMat = voxMaterial({ unlit: true, rim: 0 }); // weather silhouettes: flat and dark, so only their outline reads
  protected glowMat = voxMaterial({ unlit: true, fogAmt: 0.45 }); // lamps and lit things that should carry through haze
  movers: Mover[] = [];
  protected blinkA = new VoxModel(); protected blinkB = new VoxModel();

  constructor() { this.group.add(this.terrain.group); }

  // Call when everything is built.
  protected finish(): void {
    for (const [m, ph] of [[this.blinkA, 0], [this.blinkB, 0.5]] as [VoxModel, number][]) if (m.boxes.length) this.mover(m, 0, 0, 0, 'blink', 0.85, 0.5, ph);
    this.animate(0);
  }

  dispose(): void {
    this.terrain.dispose();
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    for (const m of [this.mat, this.rockMat, this.farMat, this.glowMat]) m.dispose();
  }

  protected mover(m: VoxModel, x: number, y: number, z: number, kind: Mover['kind'], speed: number, amp = 0, phase = 0, mat: THREE.Material = this.mat): THREE.Mesh {
    const mesh = m.mesh(mat, 1);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.movers.push({ mesh, kind, speed, amp, phase, x0: kind === 'bob' ? y : x });
    return mesh;
  }

  // Turn the rotors, rock the pumps, swing the loads. Looks only: none of it can be hit.
  animate(t: number): void {
    for (const m of this.movers) {
      const a = t * m.speed + m.phase;
      if (m.kind === 'spin') m.mesh.rotation.z = a;
      else if (m.kind === 'turn') m.mesh.rotation.y = a;
      else if (m.kind === 'rock') m.mesh.rotation.x = Math.sin(a) * m.amp;
      else if (m.kind === 'swing') m.mesh.rotation.z = Math.sin(a) * m.amp;
      else if (m.kind === 'slide') m.mesh.position.x = m.x0 + Math.sin(a) * m.amp;
      else if (m.kind === 'bob') m.mesh.position.y = m.x0 + Math.sin(a) * m.amp;
      else m.mesh.visible = a - Math.floor(a) < m.amp;
    }
  }

  protected g(x: number, z: number): number { return this.terrain.heightAt(x, z); }

  // First x from the route centre outward where the ground rises above minH.
  protected wallX(z: number, side: number, minH: number): number {
    const p = routeAt(z);
    for (let d = 0; d < 540; d += 6) { const x = p.cx + side * d; if (this.g(x, z) > minH) return x; }
    return p.cx + side * 540;
  }

  protected commit(m: VoxModel, rock = false, mat?: THREE.Material): void {
    if (!m.boxes.length) return;
    const mesh = m.mesh(mat ?? (rock ? this.rockMat : this.mat), 1);
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    for (const b of m.boxes) {
      if (!b.solid) continue;
      const a: AABB = { x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y - b.h / 2, y1: b.y + b.h / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 };
      this.addSolid(a);
    }
  }

  // Scenery is built in chunks along the route, so what is behind the camera or lost in the haze is not drawn.
  protected chunks(len = 700): { at: (z: number) => VoxModel; done: (rock?: boolean, mat?: THREE.Material) => void } {
    const store = new Map<number, VoxModel>();
    return {
      at: (z: number) => { const k = Math.floor(z / len); let m = store.get(k); if (!m) { m = new VoxModel(); store.set(k, m); } return m; },
      done: (rock = false, mat?: THREE.Material) => { for (const m of store.values()) this.commit(m, rock, mat); },
    };
  }

  addSolid(a: AABB): void {
    this.solids.push(a);
    for (let k = Math.floor(a.z0 / 120); k <= Math.floor(a.z1 / 120); k++) {
      let l = this.buckets.get(k); if (!l) { l = []; this.buckets.set(k, l); } l.push(a);
    }
  }

  // Structure box overlapping a sphere, if any.
  solidAt(x: number, y: number, z: number, r: number): AABB | null {
    const l = this.buckets.get(Math.floor(z / 120));
    if (!l) return null;
    for (const a of l) {
      if (x > a.x0 - r && x < a.x1 + r && y > a.y0 - r && y < a.y1 + r && z > a.z0 - r && z < a.z1 + r) return a;
    }
    return null;
  }

  // An arch from wall to wall over the lane (a root, a rib, a span of ice): nearly flat across the
  // middle, where the ship flies under it, and dropping steeply to the walls. `top` is its height
  // above the floor at the middle; it is raised if it would not clear the lane. Looks only.
  protected arch(m: VoxModel, z: number, top: number, thick: number, col: number, cap = -1, pow = 4, depth = thick, under = -1): void {
    const p = routeAt(z), f = p.floor, half = p.hw + 16, n = Math.max(14, Math.round(half / 8));
    const kk = Math.pow(Math.min(0.9, (LANE + 26) / half), pow);
    top = Math.max(top, 34 + (116 + thick) / (1 - kk));
    const yAt = (k: number) => f + 34 + (top - 34) * (1 - Math.pow(Math.abs(k), pow));
    for (let i = 0; i < n; i++) {
      const k0 = (i / n) * 2 - 1, k1 = ((i + 1) / n) * 2 - 1, ya = yAt(k0), yb = yAt(k1), y = (ya + yb) / 2, h = thick + Math.abs(ya - yb);
      const x = p.cx + ((k0 + k1) / 2) * half, w = (half * 2) / n + 0.6;
      m.box(x, y, z, w, h, depth, col, false, false);
      if (cap >= 0) m.box(x, y + h / 2 + 0.8, z, w, 1.8, depth * 0.8, cap, false, false);
      if (under >= 0 && i % 2 === 0) m.box(x, y - h / 2 - 0.6, z, w * 0.5, 1.4, depth * 0.5, under, false, false);
    }
  }
  // Height of the underside of such an arch above the floor at k (-1 wall, 0 middle, 1 wall).
  protected archY(z: number, top: number, thick: number, k: number, pow = 4): number {
    const p = routeAt(z), half = p.hw + 16, kk = Math.pow(Math.min(0.9, (LANE + 26) / half), pow);
    top = Math.max(top, 34 + (116 + thick) / (1 - kk));
    return p.floor + 34 + (top - 34) * (1 - Math.pow(Math.abs(k), pow)) - thick / 2;
  }

  // A straight span from wall to wall, high over the lane (a pipe run, a gantry, a skybridge).
  protected span(m: VoxModel, z: number, lift: number, thick: number, depth: number, col: number, trim = -1, lamp = -1): void {
    const y = routeAt(z).floor + Math.max(lift, 150 + thick / 2), xl = this.wallX(z, 1, y + 4), xr = this.wallX(z, -1, y + 4), w = xl - xr + 10, cx = (xl + xr) / 2;
    m.box(cx, y, z, w, thick, depth, col, false, false);
    if (trim >= 0) { m.box(cx, y + thick / 2 + 0.8, z, w, 1.6, depth + 2, trim, false, false); m.box(cx, y - thick / 2 - 0.8, z, w, 1.6, depth * 0.6, trim, false, false); }
    if (lamp >= 0) for (let x = xr + 14, k = 0; x < xl; x += 28, k++) (k % 2 ? this.blinkA : this.blinkB).box(x, y - thick / 2 - 2.6, z, 2.6, 2.6, 2.6, lamp, true, false);
  }

  // A pedestal for a fixed gun at the edge of the lane, where the ship can reach it (and can fly
  // into it); the gun is registered with the area it guards.
  protected gun(m: VoxModel, z: number, side: number, enc: number, lift: number, col: number, top: number, off = LANE - 50): void {
    const x = routeAt(z).cx + side * off, y0 = this.g(x, z), y = routeAt(z).floor + lift;
    m.box(x, (y0 + y) / 2, z, 9, y - y0, 9, col);
    for (let k = 0; k < 3; k++) m.box(x, y0 + 3 + k * 4, z, 22 - k * 5, 4, 22 - k * 5, col, false, false);
    m.box(x, y, z, 26, 3, 26, top);
    this.turrets.push({ pos: new THREE.Vector3(x, y + 1.5, z), enc });
  }

  // The river: a ribbon lying in the bed the terrain has cut for it.
  protected river(liq: NonNullable<Theme['liquid']>, depth: number): void {
    const pos: number[] = [], idx: number[] = [];
    const z0 = 240, z1 = 5910, step = 24, hw = liq.w + 26;
    for (let z = z0, i = 0; z <= z1; z += step, i++) {
      const x = riverX(z), y = routeAt(z).floor - depth * 0.55;
      pos.push(x - hw, y, z, x + hw, y, z);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, liquidMaterial(liq.a, liq.b, liq.glow));
    mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
    this.group.add(mesh);
  }
}
