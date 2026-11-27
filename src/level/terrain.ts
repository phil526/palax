import * as THREE from 'three';
import { CS, NX, NZ, VOX, X0, Z0 } from '../config';
import { shared, terrainMaterial } from '../render/materials';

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
// [z, centre x, half width, floor height]
const ROUTE: [number, number, number, number][] = [
  [-600, 0, -90, 150], [-380, 0, -50, 150], [-120, 0, 190, 146], [0, 0, 230, 140],
  [500, 0, 200, 92], [900, 40, 112, 52], [1300, 170, 76, 40], [1700, -150, 72, 36],
  [2100, 60, 82, 32], [2400, 0, 132, 30], [2800, 0, 172, 26], [3200, -40, 150, 26],
  [3500, -60, 205, 24], [3900, -40, 235, 22], [4300, 0, 170, 22], [4600, 120, 112, 22],
  [5000, -100, 106, 20], [5400, 60, 112, 20], [5750, 0, 150, 18], [6000, 0, 300, 14],
  [6350, 0, 335, 12], [6700, 0, 300, 14], [6900, 0, 60, 30], [7000, 0, -80, 120], [7400, 0, -90, 150],
];

export function routeAt(z: number): { cx: number; hw: number; floor: number } {
  let i = 0;
  while (i < ROUTE.length - 2 && z > ROUTE[i + 1][0]) i++;
  const a = ROUTE[i], b = ROUTE[i + 1];
  const t = sstep(a[0], b[0], z);
  return { cx: a[1] + (b[1] - a[1]) * t, hw: a[2] + (b[2] - a[2]) * t, floor: a[3] + (b[3] - a[3]) * t };
}

// Free-standing rock: [x, z, radius, height above floor]
export const PILLARS: [number, number, number, number][] = [
  [-120, 420, 34, 110], [140, 640, 30, 90],
  [-70, 2560, 26, 120], [95, 3080, 30, 100],
  [-190, 3640, 34, 130], [110, 3760, 28, 90], [-60, 4140, 30, 120],
  [-175, 6130, 48, 150], [185, 6170, 44, 135], [-150, 6600, 40, 120], [170, 6570, 42, 140],
];

// Flat pad on the plateau for the menu scene.
export const PAD = { x: -420, z: -260, r: 44, y: 246 };

export const RIM = 228;

function rawHeight(x: number, z: number): number {
  const p = routeAt(z);
  const n1 = noise(x * 0.004 + 3.1, z * 0.004 + 1.7);
  const n2 = noise(x * 0.021, z * 0.021 + 5);
  let rim = RIM + (n1 - 0.5) * 60;
  if (n1 > 0.64) rim += 36; if (n1 > 0.76) rim += 30;
  const wob = (noise(x * 0.013 + 7, z * 0.013) - 0.5) * 38 + (noise(x * 0.05, z * 0.05 + 3) - 0.5) * 10;
  const dEdge = Math.abs(x - p.cx) - p.hw + wob * (p.hw > 60 ? 1 : 0.4);
  let h: number;
  if (dEdge <= 0) {
    h = p.floor + n2 * 7 + noise(x * 0.006, z * 0.009 + 9) * 8;
    const tal = clamp(1 + dEdge / 28, 0, 1);
    h += tal * tal * 14;
  } else {
    const wallW = 42 + noise(x * 0.01, z * 0.01 + 11) * 30;
    const t = dEdge / wallW;
    if (t >= 1) h = rim + n2 * 8;
    else {
      const f = t * 4, fi = Math.floor(f), ff = f - fi;
      const prof = (fi + sstep(0.45, 0.95, ff)) / 4;
      h = p.floor + 14 + (rim - p.floor - 14) * prof + n2 * 6;
    }
  }
  for (const [px, pz, r, ph] of PILLARS) {
    const dx = x - px, dz = z - pz;
    if (Math.abs(dx) > r + 20 || Math.abs(dz) > r + 20) continue;
    const d = Math.hypot(dx, dz) + (noise(x * 0.07, z * 0.07) - 0.5) * 12;
    if (d < r) {
      const t = 1 - d / r;
      const prof = (Math.floor(t * 3) + sstep(0.2, 0.7, t * 3 - Math.floor(t * 3))) / 3;
      h = Math.max(h, p.floor + ph * Math.min(1, prof * 1.35));
    }
  }
  const pd = Math.hypot(x - PAD.x, z - PAD.z);
  if (pd < PAD.r + 30) h = h + (PAD.y - h) * (1 - sstep(PAD.r, PAD.r + 30, pd));
  return h;
}

// ---- terrain -------------------------------------------------------------
export class Terrain {
  H = new Uint8Array(NX * NZ);
  group = new THREE.Group();
  outside = RIM + 12;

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
    shared.uHM.value = tex;
    shared.uHMo.value.set(X0, Z0, NX * CS, NZ * CS);
    this.buildMesh();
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

  private buildMesh(): void {
    const mat = terrainMaterial();
    const ROWS = 22;
    for (let k0 = 0; k0 < NZ; k0 += ROWS) {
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
      const k1 = Math.min(NZ, k0 + ROWS);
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
      const m = new THREE.Mesh(g, mat);
      m.matrixAutoUpdate = false;
      this.group.add(m);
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
