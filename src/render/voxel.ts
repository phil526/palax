import * as THREE from 'three';

export interface Box { x: number; y: number; z: number; w: number; h: number; d: number; col: number; emi: boolean; solid: boolean }

// A model is a list of coloured boxes. Positions are box centres.
export class VoxModel {
  boxes: Box[] = [];
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false, solid = true): this {
    this.boxes.push({ x, y, z, w, h, d, col, emi, solid });
    return this;
  }
  // Mirrored pair across the X axis.
  sym(x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false, solid = true): this {
    this.box(x, y, z, w, h, d, col, emi, solid);
    this.box(-x, y, z, w, h, d, col, emi, solid);
    return this;
  }
  add(o: VoxModel, dx = 0, dy = 0, dz = 0): this {
    for (const b of o.boxes) this.boxes.push({ ...b, x: b.x + dx, y: b.y + dy, z: b.z + dz });
    return this;
  }
  geometry(scale = 1): THREE.BufferGeometry {
    const n = this.boxes.length;
    const uv = new Uint8Array(n * 48);
    const pos = new Float32Array(n * 72), nor = new Float32Array(n * 72), col = new Float32Array(n * 72), emi = new Float32Array(n * 24);
    const idx = new Uint32Array(n * 36);
    let p = 0, e = 0, ii = 0, vi = 0;
    const c = new THREE.Color();
    const faces: [number[], number[], number[]][] = [
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
    ];
    for (const b of this.boxes) {
      c.setHex(b.col);
      const hs = [b.w / 2, b.h / 2, b.d / 2];
      for (const [nrm, u, v] of faces) {
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (const [cu, cv] of corners) {
          for (let k = 0; k < 3; k++) {
            const val = (nrm[k] + u[k] * cu + v[k] * cv) * hs[k] + (k === 0 ? b.x : k === 1 ? b.y : b.z);
            pos[p + k] = val * scale; nor[p + k] = nrm[k];
          }
          uv[2*e]=(cu+1)/2; uv[2*e+1]=(cv+1)/2;
          col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
          p += 3; emi[e++] = b.emi ? 1 : 0;
        }
        idx[ii++] = vi; idx[ii++] = vi + 1; idx[ii++] = vi + 2; idx[ii++] = vi; idx[ii++] = vi + 2; idx[ii++] = vi + 3;
        vi += 4;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aEmi', new THREE.BufferAttribute(emi, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat: THREE.Material, scale = 1): THREE.Mesh {
    return new THREE.Mesh(this.geometry(scale), mat);
  }
  // Representative colours for debris.
  colours(): number[] {
    const s = new Set<number>();
    for (const b of this.boxes) if (!b.emi) s.add(b.col);
    return [...s];
  }
}

// Unit cube geometry shared by instanced effects.
export function unitCube(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.setAttribute('aEmi', new THREE.BufferAttribute(new Float32Array(24), 1));
  return g;
}
