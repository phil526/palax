import * as THREE from 'three';
import { CS, NX, NZ, VOX, X0, Z0 } from '../config';
import { shared, terrainMaterial } from '../render/materials';
import { ARENA_K, ARENA_OLD, CUTS, LEN, ROOM, ax, far, ins } from './far';

// The arena at the end of the route has a lie of the land of its own in every world (0.19). A
// shape is given the place measured from the middle of the arena, the height the plain oval
// floor would have there, the floor's level and how far inside the floor's edge the place is
// (below 0: in the wall), and answers with the height it wants.
export type ArenaShape = (dx: number, dz: number, h: number, floor: number, edge: number) => number;
let SHAPE: ArenaShape | null = null;
const A_Z0 = far(ARENA_OLD[0]), A_Z1 = far(ARENA_OLD[1]), A_CZ = far(6430);

// ---- noise ---------------------------------------------------------------
function h2(x: number, y: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- route ---------------------------------------------------------------
// The shape of a world's ground. route rows are [z, centre x, half width, floor height].
export interface TerrainDef {
  route: [number, number, number, number][];
  pillars: [number, number, number, number][];          // free-standing: [x, z, radius, height above floor]
  beside: [number, number, number, number, number][];   // beside the lane, never in it: [z, side, radius, height, k]; k 0 just outside the lane, 1 on the wall
  rim: number;       // height of the high ground either side
  rimVar: number;    // how much it rolls
  mesa: boolean;     // flat-topped steps above the rim
  wob: number;       // how ragged the edge of the route is
  terraces: number;  // steps in the wall
  wallW: [number, number]; // how far the wall runs back: least, and extra
  floorN: number;    // roughness of the floor
  pad: boolean;      // the landing pad on the plateau (the menu scene)
  channel?: { w: number; depth: number }; // a river bed down the middle
  blocks?: { size: number; h: number };   // the high ground is city blocks of different heights
}
export const KORAN_TERRAIN: TerrainDef = {
  route: [
    [-600, 0, -90, 150], [-380, 0, -50, 150], [-120, 0, 220, 146], [0, 0, 270, 140],
    [500, 0, 275, 92], [900, 40, 220, 52], [1300, 125, 190, 40], [1700, -95, 185, 36],
    [2100, 60, 195, 32], [2400, 0, 240, 30], [2800, 0, 270, 26], [3200, -40, 260, 26],
    [3500, -60, 305, 24], [3900, -40, 330, 22], [4300, 0, 270, 22], [4600, 95, 215, 22],
    [5000, -75, 210, 20], [5400, 45, 215, 20], [5750, 0, 240, 18], [6000, 0, 375, 14],
    [6430, 0, 430, 12], [6880, 0, 375, 14], [7100, 0, 60, 30], [7200, 0, -80, 120], [7400, 0, -90, 150],
  ],
  pillars: [
    [-120, 420, 34, 110], [140, 640, 30, 90],
    [-70, 2560, 26, 120], [95, 3080, 30, 100],
    [-190, 3640, 34, 130], [110, 3760, 28, 90], [-60, 4140, 30, 120],
    [-250, 6130, 48, 150], [260, 6170, 44, 135], [-225, 6790, 40, 120], [245, 6760, 42, 140],
  ],
  beside: [
    [150, 1, 30, 70, 0.5], [330, -1, 26, 96, 0.9], [560, 1, 36, 120, 1], [770, -1, 30, 84, 0.2],
    [990, 1, 24, 110, 1], [1180, -1, 26, 130, 1], [1390, 1, 22, 90, 1], [1560, -1, 24, 120, 1], [1790, 1, 26, 140, 1], [2020, -1, 22, 100, 1], [2240, 1, 26, 120, 0.6],
    [2450, 1, 32, 96, 0.3], [2660, -1, 30, 140, 1], [2930, 1, 34, 110, 0.7], [3160, -1, 28, 84, 0.2], [3330, 1, 36, 150, 1],
    [3480, -1, 30, 110, 1], [3590, 1, 36, 150, 1], [3830, -1, 34, 96, 1], [3990, 1, 30, 120, 0.9], [4200, -1, 38, 140, 1], [4380, -1, 28, 90, 0.3],
    [4530, -1, 26, 120, 1], [4740, 1, 24, 150, 1], [4960, -1, 28, 100, 0.7], [5150, 1, 26, 130, 1], [5330, -1, 24, 150, 1], [5510, 1, 28, 110, 0.6], [5680, -1, 30, 130, 0.9],
  ],
  rim: 228, rimVar: 60, mesa: true, wob: 38, terraces: 4, wallW: [42, 30], floorN: 1, pad: true,
};
// Half width of the lane the ship flies in on the rails. Every route is wider than this everywhere.
// (0.26: 182, from 140. The routes in the tables are as they were first laid out; setTerrain widens them.)
export const LANE = 140 * ROOM;

let T: TerrainDef = KORAN_TERRAIN;
let ROUTE: [number, number, number, number][] = [];
export let PILLARS: [number, number, number, number][] = [];
export let RIM = 228;

function rowAt(R: [number, number, number, number][], z: number): { cx: number; hw: number; floor: number } {
  let i = 0;
  while (i < R.length - 2 && z > R[i + 1][0]) i++;
  const a = R[i], b = R[i + 1];
  const t = sstep(a[0], b[0], z);
  return { cx: a[1] + (b[1] - a[1]) * t, hw: a[2] + (b[2] - a[2]) * t, floor: a[3] + (b[3] - a[3]) * t };
}
// The route as it is flown (places on the route now, not on the first layout).
export function routeAt(z: number): { cx: number; hw: number; floor: number } { return rowAt(ROUTE, z); }

// Choose the world whose ground is built next (and that routeAt answers for). The def's tables are
// on the first layout: they are moved to where they lie now, and each new stretch is laid in as
// an open basin the route swings through, with rock spires standing beside the lane.
export function setTerrain(def: TerrainDef, shape: ArenaShape | null = null): void {
  T = def; RIM = def.rim; SHAPE = shape;
  const seed = def.rim * 0.37 + def.wob;
  ROUTE = [];
  let n = 0;
  for (const row of def.route) {
    while (n < CUTS.length && row[0] > CUTS[n]) {
      const c = rowAt(def.route, CUTS[n]), z0 = ins(n, 0), sg = h2(n * 7 + 3, Math.round(seed)) > 0.5 ? 1 : -1, wide = Math.min(330, c.hw + 70) * ROOM, hw = c.hw * ROOM;
      const bend = (k: number) => clamp(c.cx + sg * k * (70 + h2(n * 5 + 1, Math.round(seed * 3)) * 50), -130, 130);
      ROUTE.push([z0, c.cx, hw, c.floor], [z0 + 300, bend(0.9), wide, c.floor], [z0 + 750, bend(-1), wide + 20, c.floor - 2], [z0 + 1180, bend(0.7), wide, c.floor], [z0 + LEN, c.cx, hw, c.floor]);
      n++;
    }
    // the arena's floor is wider by the same amount as it is longer (the closed end beyond it is not)
    // 0.26: and everywhere the ship flies the canyon is wider by ROOM (the closed ends, where the width is given as less than nothing, are left)
    ROUTE.push([far(row[0]), row[1], row[2] <= 0 ? row[2] : row[0] > ARENA_OLD[0] && row[0] <= ARENA_OLD[1] ? row[2] * ARENA_K : row[2] * ROOM, row[3]]);
  }
  // an arena with a shape of its own stands its own cover (src/game/arena.ts): the four rock pillars every arena shared are left out
  PILLARS = def.pillars.filter((p) => !(shape && p[1] > ARENA_OLD[0] && p[1] < ARENA_OLD[1])).map((p) => [ax(p[0], p[1]), far(p[1]), p[2], p[3]] as [number, number, number, number]);
  const beside = def.beside.map((b) => [far(b[0]), b[1], b[2], b[3], b[4]]);
  for (let i = 0; i < CUTS.length; i++) for (let k = 0; k < 7; k++) {
    const u = h2(i * 31 + k * 7, Math.round(seed) + 5), v = h2(i * 13 + k * 3, Math.round(seed) + 9);
    beside.push([ins(i, 110 + k * 205 + u * 60), k % 2 ? 1 : -1, 24 + v * 14, 80 + u * 70, v > 0.5 ? 1 : 0.15 + v]);
  }
  for (const [z, side, r, h, k] of beside) {
    const p = routeAt(z), mid = (routeAt(z - 110).cx + 2 * p.cx + routeAt(z + 110).cx) / 4;
    const near = LANE + r + 22, wall = Math.max(near, p.hw - r * 0.4 + (p.cx - mid) * side);
    PILLARS.push([mid + side * (near + (wall - near) * k), z, r, h]);
  }
}
setTerrain(KORAN_TERRAIN);

// Flat pad on the plateau for the menu scene.
export const PAD = { x: -420, z: -260, r: 44, y: 246 };

// Where the river runs: it wanders a little either side of the middle of the route.
export function riverX(z: number): number { return routeAt(z).cx + (noise(z * 0.0042, 31.7) - 0.5) * 90; }

function rawHeight(x: number, z: number): number {
  const p = routeAt(z);
  const n1 = noise(x * 0.004 + 3.1, z * 0.004 + 1.7);
  const n2 = noise(x * 0.021, z * 0.021 + 5);
  let rim = RIM + (n1 - 0.5) * T.rimVar;
  if (T.mesa) { if (n1 > 0.64) rim += 36; if (n1 > 0.76) rim += 30; }
  if (T.blocks) rim += Math.floor(h2(Math.floor(x / T.blocks.size), Math.floor(z / T.blocks.size)) * 4) * T.blocks.h;
  const wob = (noise(x * 0.013 + 7, z * 0.013) - 0.5) * T.wob + (noise(x * 0.05, z * 0.05 + 3) - 0.5) * T.wob * (10 / 38);
  const dEdge = Math.abs(x - p.cx) - p.hw + wob * (p.hw > 60 ? 1 : 0.4);
  let h: number;
  if (dEdge <= 0) {
    h = p.floor + (n2 * 7 + noise(x * 0.006, z * 0.009 + 9) * 8) * T.floorN;
    const tal = clamp(1 + dEdge / 28, 0, 1);
    h += tal * tal * 14 * Math.min(1, T.floorN + 0.3);
    if (T.channel && z > 250 && z < far(5900)) {
      const dr = Math.abs(x - riverX(z)), cw = T.channel.w * (0.8 + 0.4 * noise(z * 0.008, 3.3));
      if (dr < cw + 12) h = Math.min(h, p.floor - T.channel.depth * (1 - sstep(cw, cw + 12, dr)) + n2 * 3);
    }
  } else {
    const wallW = T.wallW[0] + noise(x * 0.01, z * 0.01 + 11) * T.wallW[1];
    const t = dEdge / wallW;
    if (t >= 1) h = rim + n2 * 8 * T.floorN;
    else {
      const N = T.terraces, f = t * N, fi = Math.floor(f), ff = f - fi;
      const prof = (fi + sstep(0.45, 0.95, ff)) / N;
      h = p.floor + 14 + (rim - p.floor - 14) * prof + n2 * 6 * T.floorN;
    }
  }
  if (SHAPE && z > A_Z0 - 40 && z < A_Z1 + 40) h = SHAPE(x, z - A_CZ, h, p.floor, -dEdge);
  for (const [px, pz, r, ph] of PILLARS) {
    const dx = x - px, dz = z - pz;
    if (Math.abs(dx) > r + 20 || Math.abs(dz) > r + 20) continue;
    const d = Math.hypot(dx, dz) + (noise(x * 0.07, z * 0.07) - 0.5) * 12 * Math.min(1, T.floorN + 0.2);
    if (d < r) {
      const t = 1 - d / r;
      const prof = (Math.floor(t * 3) + sstep(0.2, 0.7, t * 3 - Math.floor(t * 3))) / 3;
      h = Math.max(h, p.floor + ph * Math.min(1, prof * 1.35));
    }
  }
  if (T.pad) {
    const pd = Math.hypot(x - PAD.x, z - PAD.z);
    if (pd < PAD.r + 30) h = h + (PAD.y - h) * (1 - sstep(PAD.r, PAD.r + 30, pd));
  }
  return h;
}

// ---- terrain -------------------------------------------------------------
export class Terrain {
  H = new Uint8Array(NX * NZ);
  group = new THREE.Group();
  outside = RIM + 12;
  private tex!: THREE.DataTexture;
  private mat!: THREE.ShaderMaterial; private chunks: { k0: number; k1: number; mesh: THREE.Mesh }[] = [];
  private base: Uint8Array | null = null; // the arena's ground as it was built, kept once it has been changed

  constructor() {
    for (let k = 0; k < NZ; k++) {
      for (let i = 0; i < NX; i++) {
        const x = X0 + (i + 0.5) * CS, z = Z0 + (k + 0.5) * CS;
        this.H[k * NX + i] = clamp(Math.round(rawHeight(x, z) / VOX), 1, 255);
      }
    }
    const tex = new THREE.DataTexture(this.H, NX, NZ, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    shared.uHM.value = tex; this.tex = tex;
    shared.uHMo.value.set(X0, Z0, NX * CS, NZ * CS);
    this.buildMesh();
  }

  dispose(): void {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.tex.dispose();
  }

  // Change the arena's ground while the mission runs (0.19: the arena changes as the boss fight
  // moves on). `fn` is given each place in the arena, measured from its middle, with the height
  // it was built at, and answers with the height it should have now; null puts everything back.
  // Only the strips of ground that changed are built again.
  reshape(fn: ((dx: number, dz: number, h: number) => number) | null): void {
    const ka = Math.max(0, Math.floor((A_Z0 - 40 - Z0) / CS)), kb = Math.min(NZ, Math.ceil((A_Z1 + 40 - Z0) / CS));
    if (!this.base) { if (!fn) return; this.base = this.H.slice(ka * NX, kb * NX); }
    let lo = NZ, hi = -1;
    for (let k = ka; k < kb; k++) for (let i = 0; i < NX; i++) {
      const b = this.base[(k - ka) * NX + i];
      const v = fn ? clamp(Math.round(fn(X0 + (i + 0.5) * CS, Z0 + (k + 0.5) * CS - A_CZ, b * VOX) / VOX), 1, 255) : b;
      if (this.H[k * NX + i] !== v) { this.H[k * NX + i] = v; if (k < lo) lo = k; if (k > hi) hi = k; }
    }
    if (hi < 0) return;
    this.tex.needsUpdate = true;
    for (const c of this.chunks) if (c.k1 >= lo && c.k0 <= hi + 1) { c.mesh.geometry.dispose(); c.mesh.geometry = this.strip(c.k0, c.k1); }
  }

  // Top of the voxel column under a point.
  heightAt(x: number, z: number): number {
    const i = Math.floor((x - X0) / CS), k = Math.floor((z - Z0) / CS);
    if (i < 0 || i >= NX || k < 0 || k >= NZ) return this.outside;
    return this.H[k * NX + i] * VOX;
  }

  // Approximate surface normal from neighbouring columns.
  normalAt(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const e = CS;
    const dx = this.heightAt(x - e, z) - this.heightAt(x + e, z);
    const dz = this.heightAt(x, z - e) - this.heightAt(x, z + e);
    return out.set(dx, 2 * e * 0.6, dz).normalize();
  }

  // True when nothing in the heightmap blocks the segment.
  lineClear(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const d = a.distanceTo(b);
    const n = Math.max(1, Math.ceil(d / 14));
    for (let s = 1; s < n; s++) {
      const t = s / n;
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
      if (this.heightAt(x, z) > y) return false;
    }
    return true;
  }

  private hc(i: number, k: number): number {
    if (i < 0 || i >= NX || k < 0 || k >= NZ) return -1;
    return this.H[k * NX + i];
  }

  // One strip of the ground, rows k0 to k1.
  private strip(k0: number, k1: number): THREE.BufferGeometry {
    const pos: number[] = [], nor: number[] = [], idx: number[] = [];
    let v = 0;
    const quad = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, nx: number, ny: number, nz: number) => {
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      for (let q = 0; q < 4; q++) nor.push(nx * 127, ny * 127, nz * 127);
      // pick the winding that faces along the normal
      const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az;
      const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
      if (fx * nx + fy * ny + fz * nz >= 0) idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      else idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
      v += 4;
    };
    for (let k = k0; k < k1; k++) {
      for (let i = 0; i < NX; i++) {
        const h = this.H[k * NX + i];
        const x0 = X0 + i * CS, x1 = x0 + CS, z0 = Z0 + k * CS, z1 = z0 + CS, y = h * VOX;
        quad(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0, 0, 1, 0);
        // sides, one quad per voxel step so neighbours share vertices
        const side = (nh: number, sx: number, sz: number) => {
          if (nh < 0 || nh >= h) return;
          for (let s = nh; s < h; s++) {
            const ya = s * VOX, yb = ya + VOX;
            if (sx !== 0) { const x = sx > 0 ? x1 : x0; quad(x, ya, z0, x, ya, z1, x, yb, z1, x, yb, z0, sx, 0, 0); }
            else { const z = sz > 0 ? z1 : z0; quad(x0, ya, z, x1, ya, z, x1, yb, z, x0, yb, z, 0, 0, sz); }
          }
        };
        side(this.hc(i + 1, k), 1, 0); side(this.hc(i - 1, k), -1, 0);
        side(this.hc(i, k + 1), 0, 1); side(this.hc(i, k - 1), 0, -1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 3, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    g.computeBoundingSphere();
    return g;
  }

  private buildMesh(): void {
    const mat = this.mat = terrainMaterial();
    const ROWS = 22;
    for (let k0 = 0; k0 < NZ; k0 += ROWS) {
      const k1 = Math.min(NZ, k0 + ROWS);
      const m = new THREE.Mesh(this.strip(k0, k1), mat);
      m.matrixAutoUpdate = false;
      this.group.add(m);
      this.chunks.push({ k0, k1, mesh: m });
    }
    // Plateau skirt so the world does not end at the grid edge.
    const skirt = new THREE.BufferGeometry();
    const y = this.outside, B = 5000, xa = X0, xb = -X0, za = Z0, zb = Z0 + NZ * CS;
    const sp: number[] = [], si: number[] = [];
    const sq = (a: number, b: number, c: number, d: number) => { const n = sp.length / 3; sp.push(a, y, b, a, y, d, c, y, d, c, y, b); si.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    sq(-B, za - B, xa, zb + B); sq(xb, za - B, B, zb + B); sq(xa, za - B, xb, za); sq(xa, zb, xb, zb + B);
    skirt.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sp), 3));
    const sn = new Float32Array(sp.length); for (let i = 1; i < sn.length; i += 3) sn[i] = 1;
    skirt.setAttribute('normal', new THREE.BufferAttribute(sn, 3));
    skirt.setIndex(si);
    const sm = new THREE.Mesh(skirt, mat);
    sm.frustumCulled = false;
    this.group.add(sm);
  }
}
