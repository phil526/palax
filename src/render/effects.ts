import * as THREE from 'three';
import { C } from '../palette';
import { particleMaterial, voxMaterial } from './materials';
import { unitCube } from './voxel';

const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();

export interface PSpawn {
  x: number; y: number; z: number; vx?: number; vy?: number; vz?: number;
  life: number; s0: number; s1?: number; c0: number; c1?: number; a0?: number; a1?: number; grav?: number; drag?: number;
}

// Pooled voxel particles: debris, sparks, smoke, dust and engine trails.
export class Particles {
  readonly max: number;
  mesh: THREE.InstancedMesh;
  private n = 0;
  private f: Float32Array; // 20 floats per particle
  private alpha: THREE.InstancedBufferAttribute;
  private static readonly S = 20;

  constructor(max = 1400) {
    this.max = max;
    const geo = unitCube();
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.alpha.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAlpha', this.alpha);
    this.mesh = new THREE.InstancedMesh(geo, particleMaterial(), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.f = new Float32Array(max * Particles.S);
    const m = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < max; i++) m[i * 16 + 15] = 1;
  }

  get count(): number { return this.n; }
  clear(): void { this.n = 0; this.mesh.count = 0; }

  spawn(p: PSpawn): void {
    if (this.n >= this.max) return;
    const o = this.n++ * Particles.S, f = this.f;
    f[o] = p.x; f[o + 1] = p.y; f[o + 2] = p.z;
    f[o + 3] = p.vx ?? 0; f[o + 4] = p.vy ?? 0; f[o + 5] = p.vz ?? 0;
    f[o + 6] = p.life; f[o + 7] = p.life;
    f[o + 8] = p.s0; f[o + 9] = p.s1 ?? p.s0;
    tmpC.setHex(p.c0); tmpC2.setHex(p.c1 ?? p.c0);
    f[o + 10] = tmpC.r; f[o + 11] = tmpC.g; f[o + 12] = tmpC.b;
    f[o + 13] = tmpC2.r; f[o + 14] = tmpC2.g; f[o + 15] = tmpC2.b;
    f[o + 16] = p.a0 ?? 1; f[o + 17] = p.a1 ?? p.a0 ?? 1;
    f[o + 18] = p.grav ?? 0; f[o + 19] = p.drag ?? 0;
  }

  update(dt: number): void {
    const S = Particles.S, f = this.f;
    const m = this.mesh.instanceMatrix.array as Float32Array;
    const col = this.mesh.instanceColor!.array as Float32Array;
    const al = this.alpha.array as Float32Array;
    let i = 0;
    while (i < this.n) {
      const o = i * S;
      f[o + 6] -= dt;
      if (f[o + 6] <= 0) { // swap-remove
        const l = --this.n * S;
        if (l !== o) f.copyWithin(o, l, l + S);
        continue;
      }
      const dr = Math.max(0, 1 - f[o + 19] * dt);
      f[o + 3] *= dr; f[o + 5] *= dr; f[o + 4] = f[o + 4] * dr - f[o + 18] * dt;
      f[o] += f[o + 3] * dt; f[o + 1] += f[o + 4] * dt; f[o + 2] += f[o + 5] * dt;
      const t = 1 - f[o + 6] / f[o + 7];
      const tq = Math.floor(t * 4) / 3 > 1 ? 1 : Math.floor(t * 4) / 3;
      const s = f[o + 8] + (f[o + 9] - f[o + 8]) * t;
      const mo = i * 16;
      m[mo] = s; m[mo + 5] = s; m[mo + 10] = s; m[mo + 12] = f[o]; m[mo + 13] = f[o + 1]; m[mo + 14] = f[o + 2];
      col[i * 3] = f[o + 10] + (f[o + 13] - f[o + 10]) * tq;
      col[i * 3 + 1] = f[o + 11] + (f[o + 14] - f[o + 11]) * tq;
      col[i * 3 + 2] = f[o + 12] + (f[o + 15] - f[o + 12]) * tq;
      al[i] = f[o + 16] + (f[o + 17] - f[o + 16]) * t;
      i++;
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.alpha.needsUpdate = true;
  }

  // ---- canned effects ----------------------------------------------------
  sparks(x: number, y: number, z: number, col: number, n = 5, speed = 40): void {
    for (let i = 0; i < n; i++) {
      this.spawn({ x, y, z, vx: rnd(speed), vy: rnd(speed), vz: rnd(speed), life: 0.15 + Math.random() * 0.2, s0: 1.1, s1: 0.4, c0: C.pale, c1: col, grav: 40 });
    }
  }

  explosion(x: number, y: number, z: number, size: number, colours: number[], vx = 0, vy = 0, vz = 0): void {
    // flash core
    this.spawn({ x, y, z, life: 0.12, s0: size * 1.2, s1: size * 2.2, c0: C.pale, c1: C.yellow });
    const nf = Math.round(6 + size * 1.2);
    for (let i = 0; i < nf; i++) {
      const r = size * 0.5;
      this.spawn({
        x: x + rnd(r), y: y + rnd(r), z: z + rnd(r), vx: vx * 0.5 + rnd(size * 5), vy: vy * 0.5 + rnd(size * 5) + size * 2, vz: vz * 0.5 + rnd(size * 5),
        life: 0.25 + Math.random() * 0.35, s0: size * (0.5 + Math.random() * 0.6), s1: size * 0.2, c0: i % 3 === 0 ? C.yellow : C.orange, c1: C.red, drag: 2,
      });
    }
    // voxel debris
    const nd = Math.round(8 + size * 1.6);
    for (let i = 0; i < nd; i++) {
      const sp = size * 9;
      this.spawn({
        x: x + rnd(size * 0.4), y: y + rnd(size * 0.4), z: z + rnd(size * 0.4), vx: vx * 0.7 + rnd(sp), vy: vy * 0.7 + rnd(sp) + sp * 0.3, vz: vz * 0.7 + rnd(sp),
        life: 0.9 + Math.random() * 1.1, s0: 0.8 + Math.random() * size * 0.22, s1: 0.6, c0: colours[i % colours.length], grav: 70, drag: 0.5,
      });
    }
    // dithered smoke
    const ns = Math.round(4 + size * 0.7);
    for (let i = 0; i < ns; i++) {
      this.spawn({
        x: x + rnd(size * 0.6), y: y + rnd(size * 0.6), z: z + rnd(size * 0.6), vx: vx * 0.3 + rnd(size * 2), vy: 6 + Math.random() * 10, vz: vz * 0.3 + rnd(size * 2),
        life: 0.9 + Math.random() * 1.2, s0: size * 0.6, s1: size * 1.5, c0: C.smoke, c1: C.dusk, a0: 0.75, a1: 0.1, drag: 1,
      });
    }
  }
}

function rnd(a: number): number { return (Math.random() * 2 - 1) * a; }

// Instanced, stretched cubes for bolts and missiles.
export class BoltRenderer {
  mesh: THREE.InstancedMesh;
  private i = 0;
  private x = new THREE.Vector3(); private y = new THREE.Vector3(); private zv = new THREE.Vector3();
  private col = new THREE.Color();
  constructor(readonly max = 260) {
    this.mesh = new THREE.InstancedMesh(unitCube(), voxMaterial({ unlit: true, fogAmt: 0.35 }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.frustumCulled = false;
    (this.mesh.material as THREE.ShaderMaterial).vertexColors = false;
  }
  begin(): void { this.i = 0; }
  add(px: number, py: number, pz: number, dir: THREE.Vector3, len: number, wid: number, colour: number): void {
    if (this.i >= this.max) return;
    const z = this.zv.copy(dir);
    const x = this.x.set(z.z, 0, -z.x); // up x dir
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0); else x.normalize();
    const y = this.y.crossVectors(z, x);
    const m = this.mesh.instanceMatrix.array as Float32Array, o = this.i * 16;
    m[o] = x.x * wid; m[o + 1] = x.y * wid; m[o + 2] = x.z * wid; m[o + 3] = 0;
    m[o + 4] = y.x * wid; m[o + 5] = y.y * wid; m[o + 6] = y.z * wid; m[o + 7] = 0;
    m[o + 8] = z.x * len; m[o + 9] = z.y * len; m[o + 10] = z.z * len; m[o + 11] = 0;
    m[o + 12] = px; m[o + 13] = py; m[o + 14] = pz; m[o + 15] = 1;
    this.col.setHex(colour);
    const c = this.mesh.instanceColor!.array as Float32Array;
    c[this.i * 3] = this.col.r; c[this.i * 3 + 1] = this.col.g; c[this.i * 3 + 2] = this.col.b;
    this.i++;
  }
  end(): void {
    this.mesh.count = this.i;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
