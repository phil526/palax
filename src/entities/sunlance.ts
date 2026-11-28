import * as THREE from 'three';
import { C } from '../palette';
import { VoxModel } from '../render/voxel';
import { voxMaterial } from '../render/materials';

// ---- Sunlance N-01 -----------------------------------------------------------------------
// After the Sunlance sheet: a white needle-nosed interceptor in layered plates, orange leading
// edges and wing tips, an amber canopy with Nero inside, a graphite belly, twin MV-7 pulse
// engines, canted twin fins and N-01 on the left wing. Faces +Z, +Y up, +X is the left wing.
// Units are voxels; everything is drawn SUNLANCE_SCALE times that size.
export const SUNLANCE_SCALE = 0.55;

// Paint schemes. Colours are swapped box by box when the model is built.
export type Paint = 'white' | 'graphite' | 'gold' | 'camo';
export const PAINTS: Paint[] = ['white', 'graphite', 'gold', 'camo'];
export const PAINT_NAMES: Record<Paint, string> = { white: 'RESISTANCE WHITE', graphite: 'STEALTH GRAPHITE', gold: 'SOLARIS GOLD', camo: 'DESERT CAMO' };
export const PAINT_LOCKS: Record<Paint, string> = { white: '', graphite: 'BEAT THE SCRAP-HAULER', gold: 'SCORE 8000 IN ONE RUN', camo: 'DESTROY 50 ENEMIES IN ONE RUN' };
const CAMO = [C.sand, C.desert2, C.rust2, C.sand, C.desert];

export function paintModel(m: VoxModel, p: Paint): VoxModel {
  if (p === 'white') return m;
  for (const b of m.boxes) {
    if (b.emi) continue;
    const c = b.col;
    if (p === 'graphite') b.col = c === C.white ? C.graphite : c === C.pale ? C.gunmetal : c === C.graphite ? C.shadow : c === C.orange ? C.steel : c === C.navy ? C.steel : c;
    else if (p === 'gold') b.col = c === C.white ? C.amber : c === C.pale ? C.yellow : c === C.orange ? C.white : c === C.steel ? C.rust2 : c;
    else {
      const h = Math.abs(Math.floor(Math.abs(b.x) * 0.55 + 3) * 7 + Math.floor(b.z * 0.4 + 40) * 13 + Math.floor(b.y + 20) * 5) % CAMO.length;
      b.col = c === C.white ? CAMO[h] : c === C.pale ? C.sandHi : c === C.orange ? C.rustDeep : c === C.navy ? C.rustDeep : c;
    }
  }
  return m;
}
// The canopy glass: amber, except on the gold ship where amber would vanish into the hull.
const glassCol = (p: Paint) => (p === 'gold' ? C.cyan : C.amber);

export function sunlanceBody(): VoxModel {
  const m = new VoxModel();
  // fuselage
  m.box(0, 0, -1, 4, 3, 12, C.white);
  // a long nose drawn out to a point, each section with a plate laid on top
  const nose: [number, number, number, number, number][] = [ // y, z centre, width, height, length
    [-0.2, 7, 3.2, 2.6, 4], [-0.4, 10.5, 2.5, 2.1, 3], [-0.55, 13.4, 1.9, 1.65, 2.8], [-0.65, 15.9, 1.4, 1.25, 2.2],
    [-0.72, 17.9, 1.0, 0.9, 1.8], [-0.76, 19.5, 0.65, 0.6, 1.4],
  ];
  for (const [y, z, w, h, d] of nose) {
    m.box(0, y, z, w, h, d, C.white);
    if (w > 0.9) m.box(0, y + h / 2 + 0.05, z, w * 0.62, 0.14, d * 0.8, C.pale, false, false);
  }
  m.box(0, -0.78, 20.8, 0.38, 0.36, 1.2, C.orange);
  m.box(0, -0.78, 21.7, 0.2, 0.2, 0.7, C.orange);
  // orange chevrons down the nose
  m.sym(1.52, 0.2, 8.2, 0.3, 1.3, 3.6, C.orange, false, false);
  m.sym(1.2, 0, 11.4, 0.3, 1.0, 2.4, C.orange, false, false);
  m.sym(0.92, -0.2, 14, 0.25, 0.8, 1.8, C.orange, false, false);
  // graphite belly
  m.box(0, -1.75, 2, 2.6, 0.7, 13, C.graphite);
  m.box(0, -1.6, 10.5, 1.6, 0.5, 5, C.graphite);
  m.box(0, -1.45, 14.5, 1.0, 0.4, 3.4, C.graphite, false, false);
  // layered plates on the back and flanks, with seams between them
  m.box(0, 1.58, -3.6, 3.0, 0.16, 5.2, C.pale, false, false);
  m.box(0, 1.56, -0.8, 3.6, 0.14, 0.3, C.steel, false, false);
  m.sym(2.08, 0.5, -3.4, 0.16, 1.5, 4.6, C.pale, false, false);
  m.sym(2.1, -0.6, -3.4, 0.2, 0.4, 3, C.graphite, false, false);
  m.sym(2.08, 0.4, 3.6, 0.16, 1.2, 2.2, C.pale, false, false);
  // cockpit tub, seat, sill and frame (the glass and Nero are parts of their own)
  m.box(0, 1.62, 4.5, 1.9, 0.26, 4.8, C.shadow, false, false);
  m.box(0, 2.2, 2.5, 1.4, 1.4, 0.4, C.graphite, false, false);
  m.sym(1.05, 1.7, 4.6, 0.22, 0.3, 5.2, C.graphite, false, false);
  for (const z of [2.2, 5.6]) { m.sym(1.05, 2.4, z, 0.2, 1.3, 0.24, C.graphite, false, false); m.box(0, 3.08, z, 2.3, 0.2, 0.24, C.graphite, false, false); }
  m.box(0, 1.85, 7.4, 1.5, 0.5, 0.5, C.graphite, false, false);
  m.box(0, 1.7, 1.5, 2.3, 1.3, 1.2, C.graphite);
  // side intakes with cyan glow strips
  m.sym(2.3, 0.1, 0.6, 1, 1.8, 3.6, C.graphite);
  m.sym(2.9, -0.2, 0.6, 0.25, 0.5, 3, C.cyan, true);
  m.sym(2.05, -0.3, 5.4, 0.2, 0.4, 3.2, C.cyan, true);
  // dorsal stripe and spine
  m.box(0, 1.66, -1.7, 4.2, 0.3, 1.2, C.orange, false, false);
  m.box(0, 1.9, -6.2, 1.2, 0.6, 4, C.graphite, false, false);
  // twin MV-7 pulse engines
  m.sym(2.7, 0, -8.6, 3.2, 3.2, 6.4, C.graphite);
  m.sym(2.7, 1.8, -8, 3.2, 0.5, 4.6, C.white);
  m.sym(2.7, 2.1, -7.7, 2.3, 0.16, 3.2, C.pale, false, false);
  m.sym(2.7, 0, -10.3, 3.4, 3.4, 0.5, C.orange, false, false);
  m.sym(2.7, 0, -11.6, 3.6, 3.6, 0.8, C.gunmetal);
  m.sym(2.7, 0, -12.1, 2.4, 2.4, 0.5, C.cyan, true);
  m.sym(2.7, 0, -5.2, 2.6, 2.6, 0.6, C.shadow);
  m.sym(4.4, 0.2, -8.4, 0.3, 1, 3, C.orange, false, false);
  // twin fins, canted outward, stepping up to orange tips; ventral strakes
  m.sym(2.9, 2.6, -9.2, 0.8, 1.6, 4.4, C.white);
  m.sym(3.3, 3.8, -9.7, 0.7, 1.2, 3.8, C.white);
  m.sym(3.7, 4.8, -10.2, 0.7, 1.0, 3.0, C.white);
  m.sym(4.1, 5.7, -10.7, 0.7, 0.9, 2.2, C.orange);
  m.sym(4.4, 6.5, -11.1, 0.6, 0.8, 1.4, C.orange);
  m.sym(2.7, -2.3, -9.4, 0.8, 1.4, 3, C.graphite);
  // weapon hardpoints under the wing roots, and missile pylons further out
  m.sym(4.6, -1.1, 1.4, 1, 1, 5, C.graphite);
  m.sym(7, -1.05, -2.6, 2.4, 0.5, 2.2, C.graphite, false, false);
  return m;
}

// The left wing without its tip, drawn about its root so it can swing. +X is outboard.
const WING = { n: 12, step: 0.9, tip: 9, rootX: 2.1, rootZ: -1.2 };
// height of the top skin (plate included) over a strip, for the markings
const skinTop = (x: number) => (Math.floor(x / WING.step) < 5 ? 0.63 : 0.48);
const wingAt = (i: number) => ({ x: i * WING.step + WING.step / 2, chord: 9.6 - i * 0.66, zc: -i * 0.78 });
export function sunlanceWing(): VoxModel {
  const m = new VoxModel();
  for (let i = 0; i < WING.tip; i++) {
    const { x, chord, zc } = wingAt(i);
    m.box(x, 0, zc, WING.step, i < 5 ? 1 : 0.7, chord, C.white);
    m.box(x, 0, zc + chord / 2 + 0.35, WING.step, 0.6, 0.7, C.orange); // leading edge
    m.box(x, 0, zc - chord / 2 - 0.25, WING.step, 0.5, 0.5, C.graphite, false, false); // trailing edge
    // a plate laid over the inner panels, short of every edge
    if (i >= 1 && i <= 7) m.box(x, (i < 5 ? 0.5 : 0.35) + 0.06, zc + 0.2, WING.step, 0.14, chord * 0.56, C.pale, false, false);
  }
  m.box(0.5, 0.2, -0.4, 1, 1.1, 8.4, C.graphite, false, false); // wing glove
  m.box(4.3, 0.47, -3.4, 0.2, 0.16, 5.6, C.steel, false, false); // panel line
  m.box(6.6, 0.4, -7.2, 2.6, 0.18, 0.9, C.steel, false, false); // flap hinge
  return m;
}
export function sunlanceTip(): VoxModel {
  const m = new VoxModel();
  for (let i = WING.tip; i < WING.n; i++) {
    const { x, chord, zc } = wingAt(i);
    m.box(x, 0, zc, WING.step, 0.6, chord + 0.7, C.orange);
  }
  const e = wingAt(WING.n - 1);
  m.box(e.x + 0.3, 0.7, e.zc - 0.6, 0.5, 1.6, 2.4, C.orange); // winglet
  return m;
}
// What is left when the tip has been shot away.
export function sunlanceStub(): VoxModel {
  const m = new VoxModel(), a = wingAt(WING.tip);
  m.box(a.x - 0.2, 0, a.zc + 1.2, 0.6, 0.5, 1.6, C.graphite);
  m.box(a.x + 0.1, 0, a.zc - 1, 0.9, 0.4, 1.2, C.gunmetal);
  m.box(a.x - 0.1, 0.1, a.zc - 2.4, 0.5, 0.3, 0.8, C.steel);
  return m;
}
// N-01 on the left wing, read from the chase camera: letters run inboard, slanted with the sweep.
const GLYPH: Record<string, string[]> = {
  N: ['1001', '1101', '1011', '1001', '1001'], '-': ['00', '00', '11', '00', '00'],
  '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
};
export function sunlanceMark(): VoxModel {
  const m = new VoxModel(), cw = 0.4, ch = 0.52;
  let col = 0;
  for (const chr of 'N-01') {
    const g = GLYPH[chr];
    for (let r = 0; r < 5; r++) for (let c = 0; c < g[0].length; c++) {
      if (g[r][c] !== '1') continue;
      const x = 6.5 - (col + c) * cw; // first letter furthest out, so it reads left to right from behind
      m.box(x, skinTop(x) + 0.05, -(x / WING.step) * 0.78 + 1.5 - r * ch, cw, 0.1, ch, C.navy, false, false);
    }
    col += g[0].length + 1;
  }
  return m;
}
// Nero's personal mark for the right wing: a three-pointed lance head.
export function sunlanceEmblem(): VoxModel {
  const m = new VoxModel(), rows = ['0010100', '0110110', '1101011', '1001001', '0001000'];
  rows.forEach((row, r) => { for (let c = 0; c < 7; c++) if (row[c] === '1') { const x = 6.6 - c * 0.42; m.box(x, skinTop(x) + 0.05, -(x / WING.step) * 0.78 + 1.5 - r * 0.5, 0.42, 0.1, 0.5, c === 3 ? C.orange : C.navy, false, false); } });
  return m;
}

export function sunlanceFlap(): VoxModel {
  return new VoxModel().box(0, 0, -0.6, 4.6, 0.4, 1.4, C.steel);
}

// The canopy glass, drawn through a dither so the cockpit shows.
export function sunlanceGlass(p: Paint): VoxModel {
  const m = new VoxModel(), g = glassCol(p);
  m.box(0, 2.42, 3.9, 1.9, 1.3, 3.2, g, true, false);
  m.box(0, 2.3, 6.3, 1.7, 1.06, 1.6, g, true, false);
  m.box(0, 2.1, 7.4, 1.3, 0.66, 0.6, g, true, false);
  return m;
}
// Nero from the chest up; the head is a part of its own so it can turn.
export function neroTorso(): VoxModel {
  const m = new VoxModel();
  m.box(0, 1.95, 3.7, 1.5, 0.7, 0.9, C.white, false, false);
  m.box(0, 2.34, 3.7, 1.2, 0.16, 0.9, C.orange, false, false);
  m.box(0, 1.84, 6.3, 1.3, 0.34, 0.3, C.cyan, true, false); // instrument glow
  m.box(0, 1.9, 5.4, 0.2, 0.5, 0.2, C.gunmetal, false, false); // stick
  return m;
}
export function neroHead(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0.42, 0, 0.86, 0.84, 0.86, C.skin, false, false);
  m.box(0, 0.16, 0.34, 0.8, 0.34, 0.3, C.navy, false, false); // beard
  m.box(0, 0.92, -0.06, 0.96, 0.3, 0.96, C.navy, false, false); // locs
  m.box(0, 0.6, -0.5, 0.9, 0.7, 0.2, C.navy, false, false);
  m.box(0, 0.52, 0.44, 0.6, 0.12, 0.06, C.pale, false, false); // eyes
  return m;
}

// Cannons for the three levels: twin, wide spread, heavy.
export function sunlanceGuns(level: number): VoxModel {
  const m = new VoxModel(), x = 4.6, y = -1.1;
  if (level === 1) {
    m.sym(x, y, 4.7, 0.5, 0.5, 2.2, C.steel, false, false);
    m.sym(x, y, 5.9, 0.36, 0.36, 0.3, C.cyan, true, false);
  } else if (level === 2) {
    m.sym(x, y, 3.4, 2.0, 0.9, 1.4, C.gunmetal, false, false);
    for (const dx of [-0.7, 0, 0.7]) { m.sym(x + dx, y, 4.9 - Math.abs(dx) * 0.6, 0.42, 0.42, 2.0, C.steel, false, false); m.sym(x + dx, y, 6.0 - Math.abs(dx) * 0.6, 0.3, 0.3, 0.3, dx ? C.blue : C.cyan, true, false); }
  } else {
    m.sym(x, y, 5.5, 0.95, 0.95, 3.8, C.gunmetal, false, false);
    m.sym(x, y, 4.2, 1.15, 1.15, 0.4, C.orange, false, false);
    m.sym(x, y, 6.0, 1.15, 1.15, 0.4, C.orange, false, false);
    m.sym(x, y, 7.5, 1.3, 1.3, 0.6, C.graphite, false, false);
    m.sym(x, y, 7.9, 0.6, 0.6, 0.2, C.cyan, true, false);
  }
  return m;
}
export const GUN_MUZZLE = [5.9, 6.0, 7.9];

// One micro missile on its rack, drawn about its own middle.
export function rackMissile(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 0.46, 0.46, 2.6, C.white, false, false);
  m.box(0, 0, 1.5, 0.34, 0.34, 0.5, C.orange, false, false);
  m.box(0, 0, -1.1, 0.9, 0.14, 0.5, C.steel, false, false);
  m.box(0, 0, -1.1, 0.14, 0.9, 0.5, C.steel, false, false);
  return m;
}
export const RACK = { xs: [6.2, 7.0, 7.8], y: -1.62, z: -2.5 };

// Scorch marks and missing plates, two stages.
// Scorched plates for two stages of damage. Hull patches are laid on whatever plate is under them;
// wing patches are in wing space so that they sweep with the wings.
export function sunlanceScorch(stage: number): { body: VoxModel; wingL: VoxModel; wingR: VoxModel } {
  const body = new VoxModel(), wingL = new VoxModel(), wingR = new VoxModel(), hull = sunlanceBody().boxes;
  const top = (x: number, z: number) => { let y = -9; for (const b of hull) if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) y = Math.max(y, b.y + b.h / 2); return y; };
  const on = (x: number, z: number, w: number, d: number, col: number) => body.box(x, top(x, z) + 0.05, z, w, 0.12, d, col, false, false);
  const wing = (m: VoxModel, x: number, w: number, d: number, col: number, dz = 0) => m.box(x, skinTop(x) + 0.08, -(x / WING.step) * 0.78 - 0.6 + dz, w, 0.12, d, col, false, false);
  if (stage === 1) {
    on(0.9, -2.6, 1.3, 2.2, C.shadow); on(-0.8, -4.9, 1.1, 1.4, C.graphite); on(0.4, 10.6, 0.8, 2.2, C.graphite); on(-2.7, -7.4, 1.5, 2.0, C.shadow);
    wing(wingL, 4.3, 1.8, 2.6, C.shadow); wing(wingL, 7.4, 1.2, 1.4, C.graphite, 1.2);
    wing(wingR, 5.4, 2.0, 1.8, C.graphite, -1.0);
  } else {
    on(-1.0, -1.0, 1.1, 2.8, C.navy); on(2.7, -8.6, 1.5, 2.0, C.navy); on(-0.3, 13.6, 0.7, 1.6, C.shadow); on(0.2, 7.6, 0.9, 1.2, C.navy);
    body.box(-2.12, 0.4, 3.2, 0.2, 1.3, 2.6, C.shadow, false, false);
    body.box(-3.6, 4.2, -9.9, 0.74, 1.4, 1.6, C.graphite, false, false);
    wing(wingL, 2.6, 1.6, 3.4, C.navy, 1.0); wing(wingL, 5.8, 1.2, 1.6, C.shadow, -1.6);
    wing(wingR, 3.2, 2.2, 2.2, C.shadow); wing(wingR, 7.0, 1.6, 2.0, C.navy, 0.8);
  }
  return { body, wingL, wingR };
}

// The shield as a shell of small panels with gaps between them: an icosphere, each face shrunk.
export function shieldShell(): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(1, 1), src = ico.index ? ico.toNonIndexed() : ico;
  const p = src.getAttribute('position') as THREE.BufferAttribute, n = p.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), emi = new Float32Array(n).fill(1);
  const c = new THREE.Color(C.cyan), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), mid = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
    mid.copy(a).add(b).add(d).divideScalar(3);
    [a, b, d].forEach((v, k) => {
      v.lerp(mid, 0.2);
      const o = (i + k) * 3;
      pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      nor[o] = mid.x / 0.8; nor[o + 1] = mid.y / 0.8; nor[o + 2] = mid.z / 0.8;
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aEmi', new THREE.BufferAttribute(emi, 1));
  g.computeBoundingSphere();
  return g;
}

export interface SunlanceRig {
  paint: Paint;
  root: THREE.Group; // world transform
  tilt: THREE.Group; // visual bank and nose attitude
  wingL: THREE.Group; wingR: THREE.Group; // swing about their roots
  tipL: THREE.Mesh; tipR: THREE.Mesh; stubL: THREE.Mesh;
  flapL: THREE.Mesh; flapR: THREE.Mesh;
  flameL: THREE.Mesh; flameR: THREE.Mesh; coreL: THREE.Mesh; coreR: THREE.Mesh;
  head: THREE.Mesh; glass: THREE.Mesh;
  guns: THREE.Mesh[]; // one per cannon level
  missiles: THREE.Mesh[]; // six on the racks: left inner to outer, then right
  scorch: THREE.Mesh[][];
  navL: THREE.Mesh; navR: THREE.Mesh; strobe: THREE.Mesh;
  chargeL: THREE.Mesh; chargeR: THREE.Mesh;
  shell: THREE.Mesh; shellMat: THREE.ShaderMaterial;
  mat: THREE.ShaderMaterial;
  engineL: THREE.Vector3; engineR: THREE.Vector3; gunL: THREE.Vector3; gunR: THREE.Vector3;
  tipPosL: THREE.Vector3; tipPosR: THREE.Vector3; // in ship space, wings at rest
}

export function buildSunlance(paint: Paint = 'white'): SunlanceRig {
  const s = SUNLANCE_SCALE;
  const mat = voxMaterial({ ink: true });
  const P = (m: VoxModel) => paintModel(m, paint);
  const root = new THREE.Group(), tilt = new THREE.Group();
  root.add(tilt);
  tilt.add(P(sunlanceBody()).mesh(mat, s));
  // wings: a pivot at each root, the left-hand parts mirrored for the right
  const wg = P(sunlanceWing()).geometry(s), tg = P(sunlanceTip()).geometry(s);
  const mkWing = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx * WING.rootX * s, -0.4 * s, WING.rootZ * s);
    const w = new THREE.Mesh(wg, mat), t = new THREE.Mesh(tg, mat);
    w.scale.x = sx; t.scale.x = sx;
    g.add(w, t); tilt.add(g);
    return { g, t };
  };
  const L = mkWing(1), R = mkWing(-1);
  L.g.add(P(sunlanceMark()).mesh(mat, s));
  const em = P(sunlanceEmblem()).mesh(mat, s); em.scale.x = -1; R.g.add(em);
  const stubL = P(sunlanceStub()).mesh(mat, s); stubL.visible = false; L.g.add(stubL);
  const fg = P(sunlanceFlap()).geometry(s);
  const flapL = new THREE.Mesh(fg, mat), flapR = new THREE.Mesh(fg, mat);
  // hinged along the swept trailing edge
  flapL.rotation.order = flapR.rotation.order = 'YXZ';
  flapL.position.set(3.1 * s, 0, -6.3 * s); flapR.position.set(-3.1 * s, 0, -6.3 * s);
  flapL.rotation.y = 0.46; flapR.rotation.y = -0.46;
  L.g.add(flapL); R.g.add(flapR);
  // cockpit: Nero, then the glass over him
  tilt.add(neroTorso().mesh(mat, s));
  const head = neroHead().mesh(mat, s); head.position.set(0, 1.98 * s, 3.8 * s); tilt.add(head);
  const glassMat = voxMaterial({ unlit: true });
  glassMat.uniforms.uDither.value = 0.3;
  const glass = sunlanceGlass(paint).mesh(glassMat, s); tilt.add(glass);
  // cannons for each level, micro missiles on the racks
  const guns = [1, 2, 3].map((l) => { const g = sunlanceGuns(l).mesh(mat, s); g.visible = l === 1; tilt.add(g); return g; });
  const mg = P(rackMissile()).geometry(s);
  const missiles: THREE.Mesh[] = [];
  for (const sx of [1, -1]) for (const x of RACK.xs) { const m = new THREE.Mesh(mg, mat); m.position.set(sx * x * s, RACK.y * s, RACK.z * s); m.visible = false; tilt.add(m); missiles.push(m); }
  const scorch = [1, 2].map((st) => {
    const sc = sunlanceScorch(st), b = sc.body.mesh(mat, s), l = sc.wingL.mesh(mat, s), r = sc.wingR.mesh(mat, s);
    r.scale.x = -1; tilt.add(b); L.g.add(l); R.g.add(r);
    for (const m of [b, l, r]) m.visible = false;
    return [b, l, r];
  });
  // lights: red to port, green to starboard, a white strobe on the spine
  const lmat = voxMaterial({ unlit: true, fogAmt: 0.3 });
  const lamp = (col: number, size: number) => new THREE.Mesh(new VoxModel().box(0, 0, 0, size, size, size, col, true, false).geometry(s), lmat);
  const e = wingAt(WING.n - 1);
  const navL = lamp(C.red, 0.7), navR = lamp(C.green, 0.7), strobe = lamp(C.pale, 0.6);
  navL.position.set((e.x + 0.3) * s, 1.7 * s, (e.zc - 0.6) * s); navR.position.set(-(e.x + 0.3) * s, 1.7 * s, (e.zc - 0.6) * s);
  L.g.add(navL); R.g.add(navR);
  strobe.position.set(0, 2.4 * s, -8 * s); tilt.add(strobe);
  // glow that gathers at the muzzles while a blast charges
  const chargeL = lamp(C.pale, 1), chargeR = lamp(C.pale, 1);
  chargeL.visible = chargeR.visible = false; tilt.add(chargeL, chargeR);
  // exhaust: outer flame and bright core per engine, scaled along -Z
  const emat = voxMaterial({ unlit: true, fogAmt: 0.3, heat: 0.6 });
  const flameGeo = new VoxModel().box(0, 0, -0.5, 1, 1, 1, C.cyan, true).geometry(1);
  const coreGeo = new VoxModel().box(0, 0, -0.5, 1, 1, 1, C.pale, true).geometry(1);
  const mk = (g: THREE.BufferGeometry, x: number) => { const f = new THREE.Mesh(g, emat); f.position.set(x * s, 0, -12.3 * s); tilt.add(f); return f; };
  const flameL = mk(flameGeo, 2.7), flameR = mk(flameGeo, -2.7), coreL = mk(coreGeo, 2.7), coreR = mk(coreGeo, -2.7);
  // shield shell
  const shellMat = voxMaterial({ unlit: true, fogAmt: 0.2 });
  shellMat.uniforms.uDither.value = 0.25; shellMat.side = THREE.DoubleSide;
  const shell = new THREE.Mesh(shieldShell(), shellMat);
  shell.scale.set(9, 6.4, 11.5); shell.visible = false; root.add(shell);
  const tipX = WING.rootX + e.x + 0.3, tipZ = WING.rootZ + e.zc - 0.6;
  return {
    paint, root, tilt, wingL: L.g, wingR: R.g, tipL: L.t, tipR: R.t, stubL, flapL, flapR, flameL, flameR, coreL, coreR, head, glass,
    guns, missiles, scorch, navL, navR, strobe, chargeL, chargeR, shell, shellMat, mat,
    engineL: new THREE.Vector3(2.7 * s, 0, -12.6 * s), engineR: new THREE.Vector3(-2.7 * s, 0, -12.6 * s),
    gunL: new THREE.Vector3(4.6 * s, -1.1 * s, GUN_MUZZLE[0] * s), gunR: new THREE.Vector3(-4.6 * s, -1.1 * s, GUN_MUZZLE[0] * s),
    tipPosL: new THREE.Vector3(tipX * s, -0.2 * s, tipZ * s), tipPosR: new THREE.Vector3(-tipX * s, -0.2 * s, tipZ * s),
  };
}

// A wing drone: a small Sunlance in the same paint.
export function wingDroneModel(): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 1.6, 1.3, 4.4, C.white, false, false);
  m.box(0, -0.1, 3, 1.1, 0.9, 1.8, C.white, false, false);
  m.box(0, -0.15, 4.4, 0.6, 0.5, 1.2, C.orange, false, false);
  m.box(0, 0.8, 0.9, 1.0, 0.5, 1.6, C.amber, true, false);
  for (let i = 0; i < 4; i++) m.sym(1.3 + i * 0.8, -0.1, -0.6 - i * 0.6, 0.8, 0.5, 3.2 - i * 0.6, i === 3 ? C.orange : C.white, false, false);
  m.sym(0.7, 0.9, -1.8, 0.4, 1.2, 1.4, C.orange, false, false);
  m.box(0, 0, -2.5, 1.2, 1.0, 0.8, C.cyan, true, false);
  return m;
}

// The pad's turntable: an eight-sided deck with chevrons, turning under the ship.
export function turntableModel(): VoxModel {
  const m = new VoxModel();
  for (const [w, d] of [[34, 14], [28, 24], [24, 28], [14, 34]]) m.box(0, 0.3, 0, w, 0.6, d, C.gunmetal, false, false);
  for (const [w, d] of [[30, 12], [24, 22], [22, 24], [12, 30]]) m.box(0, 0.64, 0, w, 0.12, d, C.graphite, false, false);
  // nose-ward chevrons and a centre line
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) m.box(sx * (1 + k * 1.2), 0.74, 8 + i * 2.6 - k * 1.0, 1.2, 0.1, 0.9, C.orange, false, false);
  m.box(0, 0.74, -4, 0.8, 0.1, 18, C.steel, false, false);
  for (const sx of [-1, 1]) m.box(sx * 10, 0.74, -2, 0.6, 0.1, 10, C.steel, false, false);
  // rim lamps
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; m.box(Math.cos(a) * 14.6, 0.8, Math.sin(a) * 14.6, 1, 0.5, 1, i % 2 ? C.amber : C.cyan, true, false); }
  return m;
}
