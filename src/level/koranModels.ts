import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Reuse the same primitives across assemblies. Each rigid piece becomes one indexed batch.
const cube = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 1, 0.18),
  oval = new T.SphereGeometry(1, 12, 8),
  stone = new T.IcosahedronGeometry(1, 0),
  drum = new T.CylinderGeometry(1, 1, 1, 16),
  rim = new T.TorusGeometry(1, 0.08, 6, 24);
const m = new T.Matrix4(),
  q = new T.Quaternion(),
  v = new T.Vector3(),
  scale = new T.Vector3(),
  e = new T.Euler(),
  color = new T.Color();
export const steel = 0x495769,
  black = 0x263749,
  iron = 0x82939f,
  ochre = 0xe26727,
  gold = 0xffb133,
  cream = 0xffdfae,
  blue = 0x76faff;
export class Batch {
  private p: number[] = [];
  private i: number[] = [];
  private c: number[] = [];
  private light: number[] = [];
  vertex(x: number, y: number, z: number, col: number, glow = 0) {
    this.p.push(x, y, z);
    color.setHex(col);
    this.c.push(color.r, color.g, color.b);
    return this.light.push(glow) - 1;
  }
  shape(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    glow = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const a = g.attributes.position,
      start = this.light.length;
    m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), scale.set(w, h, d));
    for (let j = 0; j < a.count; j++) {
      v.fromBufferAttribute(a, j).applyMatrix4(m);
      this.vertex(v.x, v.y, v.z, col, glow);
    }
    if (g.index) for (const n of g.index.array) this.i.push(start + n);
    else for (let j = 0; j < a.count; j++) this.i.push(start + j);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, glow = 0, rz = 0, ry = 0) {
    this.shape(cube, x, y, z, w, h, d, col, glow, 0, ry, rz);
  }
  pod(x: number, y: number, z: number, w: number, h: number, d: number, col: number, glow = 0) {
    this.shape(round, x, y, z, w, h, d, col, glow);
  }
  bulb(x: number, y: number, z: number, w: number, h: number, d: number, col: number, glow = 0) {
    this.shape(oval, x, y, z, w, h, d, col, glow);
  }
  rock(x: number, y: number, z: number, w: number, h: number, d: number, col: number, glow = 0, ry = 0) {
    this.shape(stone, x, y, z, w, h, d, col, glow, 0, ry);
  }
  cyl(x: number, y: number, z: number, r: number, h: number, col: number, glow = 0, rx = 0, rz = 0) {
    this.shape(drum, x, y, z, r, h, r, col, glow, rx, 0, rz);
  }
  ring(x: number, y: number, z: number, r: number, col: number, glow = 0, rx = 0) {
    this.shape(rim, x, y, z, r, r, r, col, glow, rx);
  }
  spray(x: number,y: number,z: number,a: number,r: number,col: number) {
    const c = Math.cos(a), s = Math.sin(a);
    const k = this.vertex(x-c*r,y-.4*r,z-s*r,0x15432d);
    this.vertex(x-.56*s*r,y-.13*r,z+.56*c*r,col);
    this.vertex(x+.56*s*r,y-.23*r,z-.56*c*r,col);
    this.vertex(x+c*r,y+.32*r,z+s*r,col);
    this.vertex(x,y+.28*r,z,col);
    this.i.push(k,k+1,k+4,k,k+4,k+2,k+4,k+1,k+3,k+2,k+4,k+3);
  }
  leaf(angle: number, len: number, width: number, h: number, lift: number, drop: number, col: number) {
    let k = this.light.length;
    for (let j = 0; j <= 5; j++) {
      const t = j / 5,
        span = width * (0.06 + Math.sin(Math.PI * t)),
        a = angle + 0.27 * t;
      for (let s = -1; s <= 1; s++) {
        const x = t * len,
          z = span * s;
        this.vertex(
          x * Math.cos(a) - z * Math.sin(a),
          h + lift * t - drop * t * t + (s === 0 ? 0.34 * span : 0),
          x * Math.sin(a) + z * Math.cos(a),
          j === 5 ? 0xbcd965 : col,
        );
      }
      if (j)
        for (let s = 0; s < 2; s++) {
          let b = k + s;
          this.i.push(b - 3, b - 2, b, b, b - 2, b + 1);
        }
      k += 3;
    }
  }
  // Wind-cut, slightly undercut rock profiles with a softened lip and a flat top.
  mesa(x: number, y: number, z: number, rx: number, h: number, rz: number, c: number) {
    const g = new T.CylinderGeometry(1, 1, 1, 20, 16);
    const a = g.attributes.position;
    for (let j = 0; j < a.count; j++) {
      const u = a.getX(j),
        v = a.getZ(j),
        k = 0.5 + a.getY(j);
      const flute = 0.06 * Math.sin(7 * u + 4 * v + x) + 0.09 * Math.sin(6 * v - 3 * u + z) + 0.04 * Math.sin(17 * u + v);
      const radius =
        1 + flute + 0.25 * (1 - k) ** 4 - 0.16 * k + 0.074 * Math.sin(18 * k + u) + 0.05 * Math.cos(36 * k) - 0.14 * k ** 22;
      a.setXYZ(j, u * radius, k + 0.018 * Math.sin(4 * u + z) + 0.02 * v, v * radius);
    }
    this.shape(g, x, y, z, rx, h, rz, c);
  }
  arch(x: number, y: number, z: number, w: number) {
    const g = new T.CylinderGeometry(1, 1, 1, 24, 104, true);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const u = -a.getX(i),
        v = a.getZ(i),
        k = 2 * a.getY(i);
      const edge = Math.abs(k),
        p = k * w;
      const lo = -42 - 132 * edge ** 4 + 6 * Math.sin(p * 0.056) + 3 * Math.cos(p * 0.13);
      const hi = 18 - 59 * edge ** 2 + 7 * Math.cos(p * 0.052) + 2 * Math.sin(p * 0.18);
      const h = (hi + lo) * 0.5 + Math.sign(u) * Math.abs(u) ** 0.67 * (hi - lo) * 0.5;
      a.setXYZ(
        i,
        p,
        h + 1.6 * Math.sin(p * 0.29 + v),
        v * (35 + 6 * Math.sin(p * 0.1) + 3 * Math.sin(h * 0.33)) + 13 * Math.sin(k * 4),
      );
    }
    this.shape(g, x, y, z, 1, 1, 1, 0xd67d43);
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aEmi', new T.Float32BufferAttribute(this.light, 1));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}

export function palm(tall: boolean) {
  const b = new Batch(),
    h = tall ? 15 : 0;
  if (tall) {
    b.cyl(0, h / 2, 0, 0.78, h, 0x784827);
    for (let k = 0; k < 6; k++) b.cyl(0, 2.6 * k, 0, 0.91, 0.52, 0xb16739);
    for (let i = 0; i < 3; i++) b.rock(Math.cos(i * 2), h - 1, Math.sin(i * 2), 0.95, 1.8, 0.95, 0xf48827, 0.17);
  }
  for (let k = 0; k < (tall ? 13 : 8); k++) {
    const tier = k % 3;
    b.leaf(
      k * 2.4,
      tall ? 12 - tier * 2 : 5 - tier,
      tall ? 2.1 : 0.98,
      h,
      tall ? 10 + tier * 4 : 4 + tier * 2.2,
      tall ? 16 : 4,
      [0x12766c, 0x3b9938, 0x89ba3c][tier],
    );
  }
  return b.geo();
}
export function glider() {
  const b = new Batch();
  b.rock(0, 0, 0, 0.68, 0.64, 2.9, 0x254654);
  b.rock(0, 0.23, 2.2, 0.48, 0.5, 1.1, gold);
  for (const s of [-1, 1]) {
    b.rock(3.2 * s, 0, -0.25, 4.4, 0.3, 1.6, 0x176676, 0, 0.25 * s);
    b.rock(6 * s, 0.09, -1.3, 2.4, 0.19, 0.7, 0xed922f, 0, 0.52 * s);
    b.rock(0.47 * s, 0, -3.3, 0.23, 0.17, 2.7, 0x183742, 0, -0.17 * s);
  }
  return b.geo();
}

// Long-haul VTOL with a slung freight pod. Its nose points down +Z.
export function freighter() {
  const b = new Batch();
  b.pod(0, 0, 0, 15, 11, 42, iron);
  b.pod(0, 1, 0, 14, 11, 39, ochre);
  b.bulb(0, 0, 17, 7.55, 5.4, 10, cream);
  b.bulb(0, 2, 19, 7.3, 3.9, 7, black);
  b.pod(0, -6, -1, 13, 7, 30, black);
  for (let i = -2; i <= 2; i++) b.pod(0, -6, i * 5.6, 14, 6, 5, ochre);
  for (const s of [-1, 1]) {
    b.box(11 * s, 1, 0, 20, 2, 13, steel, 0, 0.12 * s, 0.15 * s);
    b.box(6 * s, 6, -16, 1.4, 13, 8, ochre, 0, -0.3 * s);
    b.box(7.6 * s, 11, -16, 1.6, 1.6, 8.2, cream);
    for (const z of [-9, 9]) {
      b.pod(17 * s, 2, z, 7, 6, 16, cream);
      b.pod(17 * s, 2, z, 7.3, 6.4, 9, ochre);
      b.cyl(17 * s, 2, z - 8, 3, 2, steel, 0, Math.PI / 2);
      b.cyl(17 * s, 2, z - 9, 2.3, 0.4, blue, 1, Math.PI / 2);
      b.bulb(20.6 * s, 2, z, 1, 0.68, 1, gold, 1);
    }
    b.cyl(4 * s, 0, -21, 3, 3, black, 0, Math.PI / 2);
    b.cyl(4 * s, 0, -22.6, 2.4, 0.5, blue, 1, Math.PI / 2);
  }
  return b.geo();
}
export function wagon(engine: boolean) {
  const b = new Batch();
  b.pod(0, 3, 0, 13, 4, 25, steel);
  b.box(0, 5, 0, 14, 1, 24, gold);
  for (const s of [-1, 1]) {
    for (const z of [-8, 8]) b.cyl(5 * s, 1.2, z, 1.82, 2.4, black, 0, 0, Math.PI / 2);
    b.box(6.7 * s, 8, 0, 1.4, 6, 23, ochre);
    for (let i = -2; i <= 2; i++) b.box(7.5 * s, 8, i * 5, 0.8, 6, 1, cream);
  }
  if (engine) {
    b.pod(0, 9, 1, 13, 10, 22, ochre);
    b.pod(0, 11, 6, 13.4, 4, 13, black);
    b.pod(0, 14, 6, 14, 2, 14, cream);
    b.box(0, 8, 12, 11, 1, 1, blue, 1);
  } else {
    for (const s of [-1, 1]) b.box(0, 8, 11 * s, 13, 6, 1, steel);
    for (let k = 0; k < 18; k++)
      b.rock(
        3.6 * Math.sin(k * 7),
        9.6 + 1.3 * Math.sin(k),
        Math.cos(k * 3) * 7.7,
        3,
        3.8,
        3,
        k % 3 ? 0xfb5a15 : 0xffc34d,
        0.86,
        k,
      );
  }
  return b.geo();
}
