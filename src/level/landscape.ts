import * as THREE from 'three';
import { CS, X0, Z0 } from '../config';
import { far } from './far';
import { LANE, Terrain, riverX, routeAt } from './terrain';

// Small foreground silhouettes are bundled into one draw per stretch of the
// route. They are decorative only and are never inserted in the solid index.
type Point = [number, number, number];
type Section = [height: number, radius: number, color: number, light?: number];

class LandscapeBatch {
  constructor(private terrain: Terrain) {}
  private positions: number[] = [];
  private colors: number[] = [];
  private glow: number[] = [];
  private indices: number[] = [];
  private tint = new THREE.Color();

  vertex(x: number, y: number, z: number, color: number, brightness = 1, glow = 0) {
    this.positions.push(x, y, z);
    this.tint.setHex(color).multiplyScalar(brightness);
    this.colors.push(this.tint.r, this.tint.g, this.tint.b);
    return this.glow.push(glow) - 1;
  }

  // A stack of elliptical sections. The same profile can be used for an
  // eroded sandstone shelf, a vent, a metal drum or an ice cluster.
  stack(
    x: number,
    y: number,
    z: number,
    rx: number,
    rz: number,
    h: number,
    sections: Section[],
    sides = 8,
    rough = 0,
    lean = 0,
  ) {
    const start = this.glow.length;
    for (let j = 0; j < sections.length; j++) {
      const [t, r, c, lit] = sections[j];
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides;
        const k = r * (1 + rough * (0.6 * Math.sin(a * 3 + x) + 0.4 * Math.sin(a * 5 + z + j * 0.19)));
        const px = x + rx * (Math.cos(a) * k + t * lean),
          pz = z + rz * Math.sin(a) * k;
        // Carry each foot into the slope even when its centre is on a ledge.
        const py =
          j === 0 && t < 0
            ? Math.min(y + h * t, this.terrain.heightAt(px, pz) - Math.max(6, rx))
            : y + h * (t + rough * 0.09 * Math.sin(a * 2 + x + t));
        const v = this.vertex(px, py, pz, c, 1 + rough * 0.5 * Math.cos(a * 3 + z), lit);
        if (j) {
          const w = v + (i === sides - 1 ? 1 - sides : 1);
          this.indices.push(v - sides, v, w, w, w - sides, v - sides);
        }
      }
    }
    const last = start + (sections.length - 1) * sides;
    for (let i = 1; i < sides - 1; i++) this.indices.push(last, last + i + 1, last + i);
  }

  // Arching pairs of tapered blades, with a lighter folded ridge.
  fronds(x: number, y: number, z: number, r: number, count: number, green: boolean) {
    for (let k = 0; k < count; k++) {
      const a = k * 2.4 + z,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const length = r * (0.68 + 0.28 * Math.sin(k * 7) + 0.12 * Math.cos(z));
      const top = green ? [0x7da941, 0x51a26a, 0xb4d758][k % 3] : [0x8a813a, 0x9baa65, 0xd8b354][k % 3];
      const dark = green ? 0x174941 : 0x5d522e;
      const root = this.vertex(x, y, z, dark);
      const blade = (f: number, w: number, lift: number, c: number) =>
        this.vertex(x + (f * dx - w * dz) * length, y + lift * length, z + (f * dz + w * dx) * length, c);
      const l = blade(0.52, 0.145, 0.38, dark),
        m = blade(0.52, 0, 0.48, top),
        b = blade(0.52, -0.145, 0.38, dark);
      const tip = blade(1, 0, 0.26 + 0.34 * Math.sin(k * 1.7), top);
      this.indices.push(root, m, l, root, b, m, m, tip, l, m, b, tip);
    }
  }

  brace(a: Point, b: Point, w: number, c: number) {
    const v = this.vertex(a[0] - w, a[1], a[2], c);
    this.vertex(a[0] + w, a[1], a[2], c);
    this.vertex(b[0] + w, b[1], b[2], c);
    this.vertex(b[0] - w, b[1], b[2], c);
    this.indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }

  mesh(material: THREE.Material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('aEmi', new THREE.Float32BufferAttribute(this.glow, 1));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, material);
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

const bluff: Section[] = [
  [-0.33, 1.28, 0x512e2c],
  [0.16, 0.99, 0x894138],
  [0.24, 0.93, 0xcc7646],
  [0.29, 0.75, 0x813b2c],
  [0.52, 0.76, 0xb25132],
  [0.55, 0.64, 0x632e28],
  [0.61, 0.68, 0xd37948],
  [0.85, 0.57, 0x96422c],
  [0.91, 0.65, 0xbd5c30],
  [0.97, 0.62, 0xf1a45e],
  [1, 0.55, 0xe79857],
];
const banks: Section[][] = [
  [
    [-0.7, 1, 0x522a28],
    [0.23, 1, 0x8b4032],
    [0.8, 0.74, 0xc16b40],
    [1, 0.43, 0xf6b070],
  ],
  [
    [-0.7, 1, 0x172d31],
    [0.41, 0.95, 0x285744],
    [0.86, 0.73, 0x548c37],
    [1, 0.41, 0xa0be53],
  ],
  [
    [-0.7, 1, 0x151427],
    [0.54, 0.95, 0x332439],
    [0.86, 0.84, 0x54383a],
    [1, 0.73, 0x976056],
  ],
  [],
  [
    [-0.7, 1, 0x25597d],
    [0.37, 0.96, 0x4da3ce],
    [0.8, 0.73, 0xb3e8ff],
    [1, 0.14, 0xf6faff],
  ],
];

function refinery(b: LandscapeBatch, x: number, y: number, z: number, r: number, orbital: boolean) {
  const paint = orbital ? 0x7b97b8 : 0xb34c27,
    steel = 0x495468,
    light = orbital ? 0x48dcff : 0xff9c38;
  const tower: Section[] = [
    [-0.28, 1.25, steel],
    [0.05, 1.1, 0x273442],
    [0.1, 1, paint],
    [0.7, 1, 0xb3b3aa],
    [0.73, 1.05, steel],
    [0.79, 1.05, steel],
    [0.82, 1, paint],
    [0.94, 1, paint],
    [1, 0.78, 0xe2debb],
  ];
  for (let i = -1; i <= 1; i++) {
    const px = x + i * r * 2.18,
      h = r * (i === 0 ? 4.8 : 3.2);
    b.stack(px, y, z, r, r, h, tower, 12);
    b.stack(px, y + h, z, r * 0.7, r * 0.7, r * 0.34, [
      [0, 1, steel],
      [0.3, 1, steel],
      [0.48, 0.8, light, 1],
      [0.61, 0.8, light, 1],
      [1, 0.51, steel],
    ]);
  }
  for (const dx of [-0.8, 0.8])
    b.stack(
      x + r * dx,
      y,
      z - r * 1.32,
      0.063 * r,
      0.063 * r,
      r * 7,
      [
        [-0.1, 1, steel],
        [1, 1, steel],
        [1.01, 2, light, 1],
        [1.04, 2, light, 1],
      ],
      5,
    );
  for (let i = 0; i < 7; i++) {
    const dx = i % 2 ? 0.8 : -0.8;
    b.brace([x + dx * r, y + i * r, z - r * 1.32], [x - dx * r, y + (i + 1) * r, z - r * 1.32], r * 0.072, steel);
  }
}

// Approximate the same quadratic filter as Terrain.strip for grounded props.
function surface(terrain: Terrain, x: number, z: number) {
  const i = Math.floor((x - X0) / CS),
    j = Math.floor((z - Z0) / CS);
  const cx = X0 + (i + 0.5) * CS,
    cz = Z0 + (j + 0.5) * CS;
  const weights = (u: number) => [0.5 * (0.5 - u) ** 2, 0.75 - u * u, 0.5 * (0.5 + u) ** 2];
  const a = weights((x - cx) / CS),
    b = weights((z - cz) / CS);
  let h = 0;
  for (let u = 0; u < 3; u++)
    for (let v = 0; v < 3; v++) h += a[u] * b[v] * terrain.heightAt(cx + (u - 1) * CS, cz + (v - 1) * CS);
  return h;
}

export function landscape(group: THREE.Group, terrain: Terrain, material: THREE.Material, style: number) {
  let seed = 401 + style;
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
  const end = far(5800);
  for (let z0 = 120; z0 < end; z0 += 440) {
    const b = new LandscapeBatch(terrain);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        const z = z0 + 55 * (j + rand()),
          p = routeAt(z);
        const x = p.cx + side * (Math.max(p.hw - 25, LANE + 34) + rand() * 36);
        const y = surface(terrain, x, z);
        const w = 12 + rand() * 18;
        if (style === 0) {
          // Staggered beds at the foot of the wall, with talus at the base.
          const h = 23 + rand() ** 1.4 * 98;
          const radius = Math.min(44, w * 1.49);
          const y0 = Math.min(y - 6, p.floor + 16);
          b.stack(x, y0, z, radius, 1.52 * radius, h, bluff, 14, 0.31, side * 0.4);
          if (h > 58)
            b.stack(
              x - side * radius * 0.69,
              y0 - 6,
              z + radius * 0.3,
              radius * 0.61,
              radius * 0.85,
              h * 0.64,
              bluff,
              10,
              0.32,
              side * 0.23,
            );
          for (let i = 0; i < 5; i++) {
            const xx = x - side * (w + rand() * 23),
              zz = z + (rand() - 0.5) * 70;
            const r = 3 + rand() * 8;
            b.stack(
              xx,
              Math.min(surface(terrain, xx, zz), p.floor + 25) - 1,
              zz,
              r,
              r * 1.36,
              r * 1.32,
              banks[0],
              8,
              0.45,
            );
          }
        } else if (style === 1) {
          for (let k = 0; k < 4; k++) {
            const xx = x - side * rand() * 30,
              zz = z + rand() * 60;
            const yy = surface(terrain, xx, zz),
              size = 8 + rand() * 16;
            b.stack(xx, yy, zz, size, size, 1.3 * size, banks[1], 8, 0.32);
            b.fronds(xx, yy + size, zz, size * 1.8, 11, true);
          }
        } else if (style === 2) {
          for (let k = 0; k < 5; k++) {
            const r = 4 + rand() * 10,
              h = 15 + rand() * 90;
            const xx = x - side * rand() * 25,
              zz = z + rand() * 50;
            b.stack(
              xx,
              surface(terrain, xx, zz) - 3,
              zz,
              r,
              r,
              h,
              [
                [-0.56, 1, 0x191328],
                [0.62, 1, 0x352236],
                [0.69, 1, 0xeb3518, 0.7],
                [0.71, 0.93, 0xff8121, 1],
                [0.72, 1, 0x2d2031],
                [0.95, 0.94, 0x4c3745],
                [1, 0.7, 0x80615c],
              ],
              6,
              0.094,
            );
          }
        } else if (style === 3) {
          if (j % 3 === 1) {
            refinery(b, x, y, z, w * 0.53, true);
          } else if (j % 3 === 0) {
            // A comms mast with blue guidance beacons above the docking bays.
            b.stack(
              x,
              y,
              z,
              w,
              w,
              85 + rand() * 105,
              [
                [-0.4, 0.92, 0x1e2331],
                [0.08, 0.9, 0x26364a],
                [0.12, 0.66, 0xa4b2be],
                [0.61, 0.42, 0x476489],
                [0.63, 0.51, 0x172437],
                [0.65, 0.51, 0x48d9ff, 1],
                [0.68, 0.52, 0x48d9ff, 1],
                [0.7, 0.55, 0x172437],
                [0.79, 0.26, 0x647792],
                [0.8, 0.08, 0x0d1a2b],
                [1, 0.045, 0x9cadc7],
                [1.01, 0.066, 0xff7145, 1],
              ],
              10,
            );
          } else {
            for (let k = 0; k < 3; k++) {
              const zz = z + k * 14;
              b.stack(
                x,
                y,
                zz,
                10,
                8,
                20 + 9 * k,
                [
                  [-0.16, 1, 0x18273a],
                  [0.5, 1, 0x43526c],
                  [0.55, 0.96, 0x162033],
                  [0.56, 0.93, 0xff8f36, 1],
                  [0.61, 0.93, 0xff8f36, 1],
                  [0.72, 0.96, 0x192644],
                  [0.94, 0.9, 0x283951],
                  [1, 0.76, 0x6f8393],
                ],
                6,
              );
            }
          }
        } else {
          for (let k = 0; k < 6; k++) {
            const xx = x - side * rand() * 26,
              zz = z + rand() * 52;
            const r = 5 + rand() * 13;
            b.stack(
              xx,
              surface(terrain, xx, zz) - 4,
              zz,
              r,
              r,
              r * (2 + rand() * 5),
              banks[4],
              6,
              0.2,
              side * (rand() * 1.6 - 0.8),
            );
          }
        }
      }
      if (style === 0) {
        const z = z0 + 185 + rand() * 160,
          x = routeAt(z).cx + side * (LANE + 34);
        refinery(b, x, surface(terrain, x, z) - 2, z, 6 + rand() * 4, false);
      }
      // Low clusters along the water and ore banks remain below the flight lane.
      if (style === 3) continue;
      for (let j = 0; j < 19; j++) {
        const z = z0 + 23 * (j + rand()),
          p = routeAt(z);
        if (z < 268 || z > end || (style === 0 && z > 7540)) continue;
        const mid = style === 0 ? p.cx - 52 + Math.sin(z * 0.013) * 12 - 6 * Math.sin(z * 0.027) : riverX(z);
        const x = mid + side * ((style === 0 ? 34 : style === 1 ? 40 : style === 2 ? 46 : 51) + rand() * 7);
        for (let i = 0; i < 5; i++) {
          const xx = x + side * rand() * 9,
            zz = z + rand() * 15;
          const yy = surface(terrain, xx, zz);
          const r = 0.6 + rand() ** 1.5 * 3.6;
          b.stack(xx, yy - 0.46, zz, r, r * (0.7 + rand()), r * (style === 4 ? 1.6 : 0.74), banks[style], 6, 0.28);
        }
        if (style === 1 || (style === 0 && j % 3 === 1)) {
          const xx = x + side * 7,
            y = surface(terrain, xx, z);
          b.fronds(xx, y - 0.36, z, style === 1 ? 11 : 5, 11, style === 1);
        }
      }
    }
    group.add(b.mesh(material));
  }
}
