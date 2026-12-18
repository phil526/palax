import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { C } from '../palette';
import { VoxModel } from '../render/voxel';
import { reliefTexture } from '../render/relief';
import { voxMaterial } from '../render/materials';

// The Dust Jackals' walking salvage crane. All pivots are in the hull's frame.
// The bow points down -Z. Each independently animated assembly is one draw.
export const RIG_SCALE = 1.35;
export const RIG = {
  deck: 50,
  turret: { x: 44, y: 90, z: -26 },
  // the command core stands on a reactor column, clear above the casemate so it can be hit from the front
  core: { y: 100, z: 6, lift: 26 },
  shield: { half: 19, y0: 82, y1: 120, drop: 36 },
  mouth: { y: 30, z: -110 }, // the gun bay
  jaw: { y: 19, z: -84 }, // the hinge of its blast door
  stacks: [
    { x: 40, y: 88, z: 72 },
    { x: -40, y: 88, z: 72 },
    { x: 54, y: 75, z: 63 },
    { x: -54, y: 75, z: 63 },
  ],
  rack: { y: 74, z: 84 },
  radar: { x: 0, y: 96, z: 53 },
  crane: { x: -40, y: 50, z: 48 },
  eye: { x: 19, y: 61, z: -98, rx: 8, ry: 1.6 }, // a sensor light in the slit, and how far it can travel
  arm: { x: 52, y: 60, z: -55, boom: 44, fore: 44 },
  // 0.34: four walking legs where the track pods were. Each has a hip on the side of the chassis, a thigh that reaches
  // out and up to a knee, and a shin that comes down to a foot set wide of the hull. hipX/hipY = the hip joint;
  // footX = where the foot stands; ankle = height of the ankle with the foot flat on the ground; stride = how far
  // a foot is carried in one step; lift = how high it is carried; foot = the foot's length.
  leg: {
    hipX: 62,
    hipY: 38,
    footX: 102,
    zs: [-56, 50],
    thigh: 26,
    shin: 32,
    ankle: 5,
    stride: 20,
    lift: 8,
    foot: 32,
    footW: 28,
  },
  plates: [
    { x: 63.4, y: 41, z: 44 },
    { x: -63.4, y: 41, z: 44 },
    { x: 0, y: 58, z: 95.8 },
    { x: 0, y: 79.5, z: -84.9 },
  ],
  // where fires take hold as the rig is shot to pieces
  fires: [
    { x: 62, y: 46, z: 40 },
    { x: -62, y: 46, z: 50 },
    { x: 10, y: 66, z: 94 },
    { x: -6, y: 86, z: -80 },
    { x: 20, y: 100, z: 50 },
    { x: -44, y: 54, z: 10 },
    { x: 40, y: 54, z: -60 },
    { x: -30, y: 60, z: 78 },
  ],
};
export function boulder(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0.45, 0, 1, 0.9, 0.9, C.rust2, false, false);
  m.box(0.1, 0.8, -0.1, 0.6, 0.5, 0.6, C.desert, false, false);
  m.box(-0.35, 0.3, 0.3, 0.6, 0.6, 0.5, C.rust, false, false);
  return m;
}
export function rigPennant(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0.6, 0, 2.4, 2.4, 2.4, C.steel, false, false);
  m.box(0, -2, 0, 24, 1.2, 1.2, C.steel, false, false);
  for (const sx of [-1, 1]) {
    m.box(sx * 8.5, -6, 0, 7, 8, 1, C.white, false, false);
    m.box(sx * 8.5, -6, -0.7, 5, 6, 0.5, C.gunmetal, false, false);
    m.box(sx * 8.5, -6, -1.4, 0.8, 0.8, 1.6, C.red, false, false);
  }
  m.box(0, -5, 0, 3, 6, 2.4, C.graphite, false, false);
  m.box(0, 3, 0, 1.2, 2.4, 1.2, C.red, true, false);
  return m;
}
export function rigBird(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 2.2, 1.2, 2.2, C.white, false, false);
  m.sym(2.4, 0, 0, 2.6, 0.5, 0.8, C.steel, false, false);
  m.sym(4, 0, 0, 1.4, 1, 3.2, C.white, false, false);
  m.box(0, -0.7, 0, 1, 0.5, 1, C.red, true, false);
  return m;
}

const PI = Math.PI,
  H = PI / 2,
  blue = 0x075464,
  petrol = 0x103a4a,
  gold = 0xf3ac51,
  brass = 0xa35a29,
  black = 0x0d1522,
  iron = 0x374454,
  chrome = 0x889eb0,
  ivory = 0xeedbbd,
  red = 0xdc3921,
  heat = 0xff4510,
  lamp = 0xffc348,
  white = 0xfff9cf;
const sides = [1, -1];
export function alloy() {
  const mat = voxMaterial({ rim: 1.3, glow: 1.35 });
  mat.defines = { SALVAGE: 1 };
  mat.uniforms.uWear = { value: reliefTexture() };
  return mat;
}
// Keep smooth vertex normals and combine the fixed details of each moving part.
class Kit {
  list: T.BufferGeometry[] = [];
  add(g: T.BufferGeometry, c: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))).translate(x, y, z);
    const n = g.attributes.position.count,
      a = new Float32Array(n * 3),
      col = new T.Color(c);
    for (let i = 0; i < n; i++) col.toArray(a, 3 * i);
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    g.setAttribute(
      'aEmi',
      new T.BufferAttribute(new Float32Array(n).fill(c === heat || c === lamp || c === white ? 1 : 0), 1),
    );
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    this.list.push(g);
  }
  oval(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    this.add(new T.SphereGeometry(1, 32, 16).scale(w, h, d), c, x, y, z, rx, ry, rz);
  }
  pad(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    this.add(new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.29), c, x, y, z, rx, ry, rz);
  }
  pipe(c: number, x: number, y: number, z: number, r: number, len: number, rx = 0, rz = 0, r2 = r) {
    this.add(new T.CylinderGeometry(r, r2, len, 24), c, x, y, z, rx, 0, rz);
  }
  ring(c: number, x: number, y: number, z: number, r: number, t: number, rx = 0, ry = 0) {
    this.add(new T.TorusGeometry(r, t, 10, 48), c, x, y, z, rx, ry);
  }
  geo() {
    return mergeGeometries(this.list);
  }
  mesh(mat: T.ShaderMaterial) {
    return new T.Mesh(this.geo(), mat);
  }
}
export function rigHull() {
  const m = new Kit();
  m.oval(black, 0, 43, 0, 72, 36, 100);
  m.oval(iron, 0, 39, 0, 73, 28, 101);
  m.oval(brass, 0, 46, 0, 74, 22, 102);
  m.oval(petrol, 0, 49, 0, 74.5, 20, 103);
  // Cast bands across the beetle shell, separated by narrow black panel gaps.
  m.oval(black, 0, 49, 0, 71, 45, 97);
  for (let i = 0; i < 7; i++) {
    const start = 0.08 + i * 0.42;
    for (const [a, b, c] of [
      [0, 0.37, i === 1 || i === 5 ? ivory : i % 2 ? petrol : blue],
      [0.37, 0.397, gold],
    ]) {
      const panel = new T.SphereGeometry(1, 48, 10, 0, PI * 2, start + a, b - a);
      panel.rotateX(-H).scale(73, 47, 100);
      m.add(panel, c, 0, 49, 0);
    }
  }
  // Wraparound smoked canopy and a ceramic brow over the tracking lights.
  m.oval(black, 0, 60, -77, 47, 15, 21);
  m.oval(petrol, 0, 73, -66, 43, 10, 30);
  m.oval(gold, 0, 69, -71, 45, 4, 27);
  m.pad(iron, 0, 32, -92, 76, 30, 27);
  for (const s of sides) {
    m.oval(blue, s * 36, 37, -82, 17, 20, 26, 0, s * 0.13);
    m.pipe(iron, s * 36, 37, -95, 13, 30, H);
    m.ring(brass, s * 36, 37, -110, 11, 2);
    m.pipe(black, s * 36, 37, -110, 10, 1, H);
    for (let k = -2; k <= 2; k++) m.pad(chrome, s * 36, 37 + k * 3, -111, 17 - Math.abs(k) * 2, 1.5, 2);
    m.pad(black, s * 28, 61, -94, 2, 14, 7, 0.36, 0, s * 0.22);
    m.pad(black, s * 12, 61, -97, 1.5, 14, 5, 0.36, 0, s * 0.14);
    m.oval(petrol, s * 44, 71, -26, 23, 19, 25);
    m.pipe(brass, s * 44, 83, -26, 18, 10);
    m.pipe(black, s * 44, 89, -26, 15, 4);
    m.ring(gold, s * 44, 89, -26, 15, 1, H);
    // Rear heat exchangers and the recessed missile compartment.
    for (const [x, y, z] of [
      [40, 88, 72],
      [54, 75, 63],
    ]) {
      m.pipe(iron, s * x, y - 18, z, 8, 34, 0, 0, 11);
      m.pipe(brass, s * x, y - 5, z, 9, 6);
      m.ring(chrome, s * x, y - 1, z, 7, 1.4, H);
      m.pipe(black, s * x, y - 1, z, 6, 1);
      m.ring(heat, s * x, y, z, 5, 0.75, H);
    }
    m.oval(blue, s * 31, 48, 81, 22, 22, 19);
    for (let j = 0; j < 5; j++) m.pad(black, s * 32, 39 + j * 4, 99, 19, 2, 3, 0, s * 0.18);
    m.pad(iron, s * 53, 22, 0, 15, 13, 80);
    for (let j = -3; j <= 3; j++) m.pad(chrome, s * 61, 23, j * 9, 3, 10, 4, 0, 0, -s * 0.32);
  }
  // Recessed plasma cannon with concentric magnetic collars.
  m.pipe(black, 0, 32, -104, 24, 17, H);
  m.ring(brass, 0, 32, -111, 21, 3);
  m.ring(gold, 0, 32, -114, 19, 1);
  m.ring(iron, 0, 32, -114, 15, 3);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    m.pad(i % 3 ? brass : ivory, 19 * Math.sin(a), 32 + 19 * Math.cos(a), -114, 3, 6, 2, 0, 0, -a);
  }
  m.pipe(black, 0, 85, 53, 6, 24);
  m.pipe(chrome, -24, 99, 68, 1.1, 56);
  return m;
}
export function lampSet(part: string) {
  const m = new Kit();
  if (part === 'furnace') {
    m.ring(heat, 0, 32, -115, 12, 2);
    m.ring(lamp, 0, 32, -114, 8, 1.2);
    m.oval(white, 0, 32, -113, 5, 5, 4);
  } else if (part === 'eye' || part === 'rage') {
    m.oval(part === 'eye' ? lamp : heat, 0, 0, 0, 8, 1.55, 2.5);
  } else
    for (const s of sides) {
      if (part === 'beacons') m.oval(heat, s * 54, 75, 63, 3, 2, 3);
      else for (let j = 0; j < 3; j++) m.pad(lamp, s * (30 + j * 5), 37, -112, 3, 1.6, 1);
    }
  return m;
}
export function moving(part: string, s = 1) {
  const m = new Kit();
  switch (part) {
    case 'foot':
      m.pad(black, 0, -2, 0, 23, 6, 31);
      m.pad(brass, 0, 1, 0, 23, 6, 32);
      m.oval(blue, 0, 4, 0, 12, 6, 15);
      for (const x of [-6, 6]) m.pad(ivory, x, 1, -13, 7, 7, 9, -0.27);
      break;
    case 'thigh':
    case 'shin': {
      const h = part === 'thigh' ? 26 : 32;
      m.pipe(chrome, 0, -h / 2, 0, 6, h);
      m.pipe(iron, 0, -h * 0.3, 0, 9, h * 0.52, 0, 0, 7.5);
      m.pad(part === 'thigh' ? petrol : blue, 0, -h * 0.37, 0, 21, h * 0.79, 22);
      for (const x of sides) m.pipe(brass, x * 8, -h * 0.56, 0, 2.5, h * 0.62);
      m.pipe(brass, 0, 0, 0, 10, 23, H);
      for (const z of sides) {
        m.pipe(black, 0, 0, z * 12, 8, 2, H);
        m.ring(heat, 0, 0, z * 13, 5, 0.9);
        m.pipe(chrome, 0, 0, z * 13, 3, 1, H);
      }
      m.pipe(gold, 0, -h * 0.74, 0, 8, 3);
      break;
    }
    case 'boom':
    case 'fore':
      m.pipe(black, 0, 0, -22, 6, 44, H);
      m.pipe(chrome, 0, 0, -30, 5, 26, H);
      m.pipe(brass, 0, 0, 0, 10, 18, 0, H);
      m.pipe(black, 0, 0, 0, 8, 20, 0, H);
      for (const side of sides) m.ring(lamp, side * 10, 0, 0, 5, 0.9, 0, H);
      m.pad(part === 'boom' ? petrol : iron, 0, 1, -16, 16, 15, 27);
      m.pad(brass, 0, 8, -16, 12, 2, 23);
      for (let z = 10; z <= 23; z += 4) m.pad(black, 0, 9, -z, 8, 1, 2);
      m.pipe(red, 0, 0, -28, 7, 4, H);
      break;
    case 'grinder':
      m.pipe(iron, 0, 0, 0, 11, 22, 0, H);
      m.pipe(black, 0, 0, 0, 7, 25, 0, H);
      m.pipe(chrome, 0, 0, 0, 4, 27, 0, H);
      for (const side of sides) {
        m.pipe(brass, side * 10, 0, 0, 13, 4, 0, H);
        m.ring(heat, side * 12, 0, 0, 9, 1.4, 0, H);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6;
        m.pad(i % 2 ? chrome : iron, 0, 12 * Math.cos(a), 12 * Math.sin(a), 17, 4, 3, a + 0.3);
      }
      break;
    case 'jaw':
      m.pad(iron, 0, 0, -15, 53, 9, 31);
      m.pad(brass, 0, 1, -30, 44, 5, 4);
      for (const x of [-19, -12, 12, 19]) m.pad(black, x, 4, -18, 4, 4, 23);
      break;
    case 'shield':
      m.oval(petrol, 0, 97, 6, 25, 23, 26);
      for (const y of [93, 100, 107]) m.ring(y === 100 ? red : gold, 0, y, 6, Math.sqrt(25 ** 2 - (y - 97) ** 2), 1.4, H);
      break;
    case 'plinth':
      m.pipe(black, 0, 85, 6, 17, 14);
      m.ring(gold, 0, 92, 6, 17, 2, H);
      break;
    case 'core':
      m.oval(lamp, 0, 0, 0, 11, 11, 11);
      m.oval(white, 0, 0, 0, 8, 13, 8);
      for (const a of [-0.7, 0.7]) m.ring(heat, 0, 0, 0, 14, 1.6, a);
      break;
    case 'radar':
      m.pipe(gold, 0, 4, 0, 3, 18);
      m.oval(ivory, 0, 11, 0, 17, 8, 5, 0.3);
      m.pad(red, 0, 11, 0, 35, 3, 10);
      for (const z of sides) m.oval(heat, 0, 11, z * 5.5, 9, 1.6, 1);
      break;
    case 'exposed': {
      // Actuator ribs, heat exchangers and live conduits under each sacrificial panel.
      if (s < 2) {
        const x = s ? -69 : 69;
        m.oval(black, x, 42, 42, 6, 14, 20);
        for (let j = -2; j <= 2; j++) {
          m.pipe(j % 2 ? brass : heat, x*1.08, 42, 42 + j*6, 1.65, 19);
          m.pipe(iron, x*1.08, 48, 42 + j*6, 2.1, 3);
        }
      } else if (s===2) {
        m.pad(black,0,53,100,36,22,6);
        for (const x of [-9,9]) {
          m.ring(brass,x,53,104,7,1.5);
          m.pipe(heat,x,53,104,5,2,Math.PI/2);
        }
      } else {
        m.pad(black,0,75,-82,26,6,22,-.23);
        for(let j=-2;j<=2;j++)m.pad(j%2?brass:heat,j*5,77,-83,2.8,4,20,-.23);
      }
      break;
    }
    case 'plate':
      if (s < 2) m.oval(ivory, s === 0 ? 63 : -63, 42, 42, 12, 16, 23);
      else if (s === 2) m.oval(red, 0, 53, 93, 23, 15, 11);
      else m.pad(blue, 0, 75, -82, 30, 6, 24, -0.23);
      break;
    case 'lid':
      m.pad(black, 0, 0, 0, 16, 3, 2);
      break;
    case 'rack':
      m.pad(iron, 0, 0, 0, 32, 14, 16);
      for (const x of [-10, 0, 10]) {
        m.ring(gold, x, 7, 0, 3.7, 0.8, H);
        m.pipe(heat, x, 7, 0, 3, 1);
      }
      break;
    case 'turretBase':
      m.pipe(black, 0, 1, 0, 9, 5);
      m.ring(red, 0, 3, 0, 9, 0.9, H);
      break;
    case 'turret':
      m.oval(red, 0, 3, 0, 10, 7, 10);
      m.pad(petrol, 0, 5, -2, 16, 10, 18);
      for (const side of sides) {
        m.pipe(iron, side * 4, 3, 10, 2.7, 21, H);
        m.pipe(brass, side * 4, 3, 19, 3, 5, H);
        m.pipe(heat, side * 4, 3, 21.6, 2, 0.5, H);
      }
      m.ring(heat, 0, 3, -10, 4, 1);
      break;
    default:
      throw Error(part);
  }
  return m;
}

// Each nacelle folds upright against the shell. Extend the spar first, then
// rotate the duct and accelerate the rotor before the feet leave the ground.
export function turbine(side: number, z: number, hull: T.ShaderMaterial) {
  const mat = alloy(),
    shell = new Kit(),
    vanes = new Kit(),
    arm = new Kit(),
    wreck = new Kit();
  arm.pad(iron, side * 31, 0, 0, 66, 13, 17);
  arm.pad(ivory, side * 27, 4, 0, 53, 9, 18);
  arm.pad(red, side * 36, 4, 0, 7, 10, 19);
  arm.pad(brass, side * 32, -5, 0, 49, 5, 16);
  shell.ring(black, 0, 0, 0, 26, 6.7, H);
  shell.ring(red, 0, 1, 0, 27, 6.3, H);
  // White quarter panels on the lacquered red duct, hot inner lip on both faces.
  for (const sign of sides) {
    shell.ring(heat, 0, sign * 5, 0, 22.5, 1.45, H);
    shell.ring(gold, 0, sign * 5, 0, 30.5, 0.75, H);
    shell.ring(lamp, 0, sign * 6, 0, 22.5, 0.46, H);
    shell.add(new T.TorusGeometry(27, 6.45, 16, 18, 1.24), ivory, 0, 1, 0, H, sign * H);
    shell.pipe(black, 0, sign * 3, 0, 6, 5);
    shell.ring(heat, 0, sign * 6, 0, 5, 0.9, H);
  }
  for (let i = 0; i < 16; i++) {
    const a = (PI * i) / 8;
    vanes.add(new T.BoxGeometry(4, 1, 17).rotateZ(0.48).translate(0, 0, 13).rotateY(a), i % 2 ? iron : chrome, 0, 0, 0);
    shell.pipe(black, 32.9 * Math.sin(a), 0, 32.9 * Math.cos(a), 0.72, 4);
  }
  wreck.ring(iron, 0, 0, 0, 27, 3.4, H);
  wreck.ring(black, 0, -3, 0, 27, 2, H);
  wreck.add(new T.TorusGeometry(27, 4, 8, 28, 3.3), brass, 0, 1, 0, H, side * H);
  const spar = arm.mesh(hull),
    pod = new T.Group(),
    casing = shell.mesh(mat),
    blades = vanes.mesh(mat),
    stub = wreck.mesh(hull);
  pod.add(casing, stub);
  casing.add(blades);
  stub.visible = false;
  return { inverse: new T.Matrix4(), side, z, pod, spar, casing, blades, stub, mat };
}

// A three-tine magnetic grab retracts completely into the belly for landing.
export function crane(mat: T.ShaderMaterial) {
  const m = new Kit();
  m.pipe(iron, 0, 19, 0, 5, 46);
  m.pipe(chrome, 0, 10, 0, 6, 14);
  m.pipe(brass, 0, 0, 0, 14, 9);
  m.ring(heat, 0, -5, 0, 11, 1.6, H);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3;
    m.pad(ivory, 18 * Math.sin(a), -8, 18 * Math.cos(a), 7, 24, 7, -0.5, a);
    m.pad(iron, 18 * Math.sin(a), -24, 18 * Math.cos(a), 6, 19, 6, 0.68, a);
  }
  return m.mesh(mat);
}
