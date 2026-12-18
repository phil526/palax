import * as THREE from 'three';
import { C, L, LYRIA_PALETTE } from '../palette';
import { FROST } from '../entities/factions';
import { VoxModel } from '../render/voxel';
import type { EnemyKind, LevelDef } from './level';
import { Scenery, riverX, rnd, routeAt, was } from './scene';
import { ARENA_K, LEN, far as mv, ins } from './far';
import { LANE, TerrainDef } from './terrain';

// Lyria: Icebound Signal. The brief leaves this world open: it gives the name, a frozen valley,
// an ice cavern, an abandoned research station and an unknown boss, and marks all of it as a
// suggestion. Everything here follows that sketch and is likewise a suggestion, not canon: a
// signal nobody can place is coming from under the ice, and something is guarding it.

const LYRIA_TERRAIN: TerrainDef = {
  route: [
    [-600, 0, -90, 150], [-380, 0, -50, 150], [-120, 0, 220, 146], [0, 0, 280, 140],
    [500, 0, 285, 100], [900, 50, 242, 62], [1300, 110, 212, 46], [1700, -60, 206, 40],
    [2100, -100, 206, 36], [2400, -30, 202, 32], [2800, 30, 196, 28], [3200, 0, 202, 28],
    [3500, 40, 300, 26], [3900, -30, 325, 24], [4300, 0, 282, 24], [4600, -70, 226, 22],
    [5000, 60, 222, 22], [5400, -30, 226, 20], [5750, 0, 245, 18], [6000, 0, 375, 14],
    [6430, 0, 430, 12], [6880, 0, 375, 14], [7100, 0, 60, 30], [7200, 0, -80, 120], [7400, 0, -90, 150],
  ],
  pillars: [[-250, 6130, 44, 150], [260, 6170, 40, 135], [-225, 6790, 38, 120], [245, 6760, 40, 140]],
  beside: [
    [160, -1, 28, 100, 0.5], [380, 1, 26, 130, 0.9], [620, -1, 30, 150, 1], [820, 1, 26, 110, 0.4],
    [1060, -1, 22, 140, 1], [1400, 1, 22, 150, 1], [1760, -1, 22, 120, 1], [2140, 1, 22, 140, 1],
    [3460, -1, 30, 130, 0.9], [3700, 1, 30, 150, 1], [4000, -1, 30, 110, 0.9], [4260, 1, 30, 140, 1],
    [4560, 1, 24, 150, 1], [4880, -1, 24, 130, 0.9], [5200, 1, 22, 150, 1], [5560, -1, 26, 130, 0.9],
  ],
  rim: 250, rimVar: 96, mesa: false, wob: 46, terraces: 3, wallW: [50, 40], floorN: 0.8, pad: false,
  channel: { w: 46, depth: 8 },
};

const DT: EnemyKind = 'sandsting', RZ: EnemyKind = 'razorwing', SG: EnemyKind = 'drone', SK: EnemyKind = 'skiff', BU: EnemyKind = 'gunship', SC: EnemyKind = 'scythe', PH: EnemyKind = 'phase';

export const LYRIA: LevelDef = {
  id: 'lyria', name: 'LYRIA', title: 'ICEBOUND SIGNAL', goal: 'SILENCE THE SIGNAL',
  blurb: ['A SIGNAL NOBODY CAN PLACE IS COMING', 'FROM UNDER THE LYRIA ICE. FIND WHAT', 'IS SENDING IT AND SHUT IT DOWN.'],
  zones: ['GLACIER VALLEY', 'MELTWATER RUN', 'ICE CAVERN', 'RESEARCH STATION', 'WHITEOUT', 'SIGNAL SOURCE'],
  labels: ['CLEAR THE VALLEY PATROL', 'FOLLOW THE MELTWATER', 'FLY THE ICE CAVERN', 'SILENCE THE STATION GUNS', 'CROSS THE WHITEOUT', 'DESTROY THE SIGNAL CORE'],
  waves: [
    [{ z: 110, k: [DT, DT, DT, DT] }, { z: 400, k: [SG, SG, SG, SG] }, { z: 690, k: [RZ, RZ, RZ, RZ] }],
    [{ z: 1000, k: [SK, SK, RZ, RZ, RZ] }, { z: 1450, k: [SC, DT, DT, DT, DT] }, { z: 1880, k: [SG, SG, SG, SG, SG], shield: 0 }],
    [{ z: 2400, k: [SG, SG, SG, SG, SG] }, { z: 2850, k: [PH, SG, SG, SG] }],
    [{ z: 3400, k: [BU, DT, DT, DT, DT], shield: 0 }, { z: 3900, k: [SC, SC, RZ, RZ, RZ] }],
    [{ z: 4450, k: [SC, SG, SG, SG, SG] }, { z: 4720, k: [PH, DT, DT, DT] }, { z: 4990, k: [BU, SG, SG, SG, SG], shield: 0 }],
  ],
  farWaves: [[0, 780, [RZ, RZ, DT, DT]], [0, 1220, [SG, SG, SG, SG, SG]], [1, 220, [SG, SG, SG, SG]], [1, 700, [SC, DT, DT, DT]], [1, 1160, [SG, SG, SG, SG, SG], 0],
    [2, 220, [RZ, RZ, RZ, RZ]], [2, 700, [SC, SC, DT, DT]], [2, 1160, [SK, SK, RZ, RZ, RZ]]],
  farPickups: [['charge', 2, 1410, 32, 6], ['repair', 0, 1000, 30, 6], ['bomb', 1, 520, -34, 8], ['repair', 2, 900, 32, 4]],
  // the last world carries every kind of power-up
  railPickups: [['charge', 900, -32, 4], ['cannon', 600, 30, 0], ['rapid', 1200, -34, 6], ['repair', 2000, 36, 6], ['wing', 2700, -30, 8], ['missile', 3300, 32, 8], ['shield', 3800, -32, 4], ['overdrive', 4400, 34, 6], ['repairL', 5000, -30, 4], ['bomb', 5560, 30, 4],
    ['ricochet', 1600, 30, 8], ['explosive', 4700, -32, 6]], // 0.25 (W8): and two weapon mods (a suggestion; Koran has none)
  arenaPickups: [['bomb', -110, 100, 6160], ['missile', 115, 100, 6770], ['repairL', -115, 105, 6780]],
  // off the main line: low on the right in the cavern, inside the ring of blue crystals
  hiddenLife: { x: -72, y: 64, z: 3040 },
  rings: [
    { z: 1620, step: 66, at: [[-34, 10], [-48, -14], [-8, -28], [32, -12], [46, 14]] },
    { z: 4040, step: 64, at: [[38, 14], [48, -12], [10, -28], [-32, -12], [-46, 16]] },
  ],
  terrain: LYRIA_TERRAIN,
  theme: {
    palette: LYRIA_PALETTE,
    ramp: [L.rock, L.ice1, L.ice2, L.ice3, L.snow, L.snowHi], style: 4,
    sky: [L.sky1, L.sky2, L.sky3], skyStyle: 4, sun: L.snowHi, halo: L.ice3, cloud: L.snow, far: [L.ice1, L.ice2],
    light: [0.6, 0.5, -0.45], // a low white sun
    fog: L.sky3, fogStorm: L.snow, fogNear: 250, fogFar: 1600,
    liquid: { a: L.ice2, b: L.ice3, glow: 0.15, w: 46 },
    dust: [L.snowHi, L.snow, L.snowHi, L.ice3], weather: 'WHITEOUT', lightning: false,
    grades: [
      { mul: [0.98, 1.0, 1.04], add: [0, 0.004, 0.01], sat: 1.02 },      // glacier valley: clear cold morning
      { mul: [0.97, 1.01, 1.05], add: [0, 0.004, 0.012], sat: 1.06 },    // meltwater run
      { mul: [0.9, 0.97, 1.1], add: [-0.008, 0, 0.024], sat: 1.1 },      // ice cavern: deep blue
      { mul: [1.03, 1.0, 0.98], add: [0.008, 0.004, 0], sat: 0.98 },     // research station: lamps in the snow
      { mul: [1.0, 1.0, 1.02], add: [0.03, 0.03, 0.034], sat: 0.6 },     // whiteout
      { mul: [0.95, 1.02, 1.06], add: [0, 0.008, 0.016], sat: 1.12 },    // signal source: aurora
    ],
  },
  skins: FROST,
  bossName: 'SIGNAL CORE', bossSub: 'ORIGIN UNKNOWN', arena: 'SIGNAL SOURCE',
  enemyTag: 'UNKNOWN SIGNAL', villain: 'signal',
  radio: {
    start: ['SUNLANCE N-01 OVER', 'LYRIA. THE SIGNAL IS', 'DOWN THE VALLEY.'],
    storm: ['WHITEOUT. NOTHING TO', 'SEE BUT THE SCOPE.'],
    taunt: ['... N-01 ... TURN', 'BACK ... THIS WAS', 'NOT LEFT FOR YOU ...'],
    heavy: ['FROST BULWARK OVER', 'THE STATION. IT IS', 'GUARDING SOMETHING.'], heavyNote: 'FROST BULWARK AHEAD',
    win: ['THE SIGNAL HAS', 'STOPPED. COME HOME.'],
  },
  won: 'THE SIGNAL IS SILENT.', lost: 'SUNLANCE N-01 LOST UNDER THE LYRIA ICE.',
};

type At = (z: number) => VoxModel;

export class Lyria extends Scenery {
  constructor() {
    super();
    const c = this.chunks(), r = this.chunks(), far = this.chunks();
    this.river(LYRIA.theme.liquid!, LYRIA_TERRAIN.channel!.depth);
    this.now(() => this.peaks(c.at));
    this.valley(c.at);
    this.meltRun(c.at, 960, 2320, 0);
    this.cavern(c.at);
    this.station(c.at);
    this.whiteout(c.at, far.at);
    this.source(c.at);
    // the new stretches: the meltwater runs on through a frozen lake, the cavern has a second
    // chamber, and the station's outlying camp stands beyond it
    this.now(() => {
      const at = c.at;
      this.meltRun(at, ins(0, 40), ins(0, LEN - 30), 16);
      this.cavernRun(at, ins(1, 30), ins(1, LEN - 30), 1);
      for (const [d, off] of [[380, -66], [900, 72]]) this.column(at(ins(1, d)), ins(1, d), off);
      for (let d = 90, i = 0; d < LEN - 60; d += 150, i++) {
        const z = ins(2, d), p = routeAt(z), side = i % 2 ? 1 : -1, x = p.cx + side * (200 + rnd(i * 3.1) * 50);
        if (i % 3 === 2) this.dish(at(z), x, z, 30 + rnd(i) * 16, 12 + rnd(i * 2) * 6, i % 2 === 0);
        else { const w = 24 + rnd(i * 5) * 10; this.module(at(z), x, z, w, 22 + rnd(i * 7) * 8, i % 2 === 0); if (i % 2 === 0) at(z).box(x - side * (w / 2 + 14), this.g(x, z) + 12, z, 26, 3, 5, C.steel, false, false); }
      }
      for (let z = ins(2, 60), i = 0; z < ins(2, LEN - 40); z += 230, i++) this.span(at(z), z, 180 + (i % 2) * 16, 5, 6, C.steel, C.orange, C.amber);
      this.floor(c.at, r.at);
    });
    c.done(); r.done(true); far.done(false, this.farMat);
    this.now(() => { this.lifeFloes(300, mv(5880), 64, LYRIA_TERRAIN.channel!.depth, [L.snowHi, L.snow, L.ice3]); this.lifeFlags(560, mv(5820), 520, [C.orange, C.red], C.steel); }); // 0.23 (G6)
    this.finish();
  }

  // ---- pieces ---------------------------------------------------------------------------------------
  // A spire of ice: tapering to a point, pale on the lit faces.
  private spire(m: VoxModel, x: number, z: number, h: number, w: number, seed: number, solid = false, y = this.g(x, z) - 5): void {
    const n = 6;
    if (!solid){
      const spire=new THREE.CylinderGeometry(w*.045,w*.55,h,9,6);
      const pos=spire.attributes.position;
      m.shape(spire,z,L.ice2);
      for(let i=0;i<pos.count;i++){
        const t=pos.getY(i)/h+.5, lean=t*t*w*.6*(rnd(seed)-.5)*2;
        pos.setXYZ(i,x+pos.getX(i)+lean,y+h*t,pos.getZ(i)+lean*.5);
        const c=new THREE.Color(L.ice1).lerp(new THREE.Color(L.snowHi),t);
        spire.attributes.color.setXYZ(i,c.r,c.g,c.b);
      }
      spire.computeVertexNormals();
      return;
    }
    for (let k = 0; k < n; k++) {
      const q = k / n, ww = w * (1 - q * 0.86), lean = q * q * w * 0.6 * (rnd(seed) - 0.5) * 2;
      m.box(x + lean, y + h * (q + 0.5 / n), z + lean * 0.5, ww, h / n + 1, ww * (0.8 + rnd(seed + k) * 0.4), [L.ice1, L.ice2, L.ice3, L.ice2, L.ice3, L.snow][k], false, solid && k < 4);
    }
    m.box(x + w * 0.2, y + h * 0.3, z - w * 0.52, w * 0.3, h * 0.36, 1.4, L.snow, false, false);
  }

  // A cluster of crystals with a light inside.
  private crystal(m: VoxModel, x: number, z: number, s: number, col: number, y = this.g(x, z) - 1): void {
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + x, d = k ? s * 0.6 : 0, h = s * (k ? 1 + (k % 2) * 0.6 : 2.4); m.box(x + Math.cos(a) * d, y + h / 2, z + Math.sin(a) * d, s * 0.6, h, s * 0.6, k % 2 ? L.ice3 : L.ice2, false, false); }
    (x + z > 0 ? this.blinkA : this.blinkB).box(x, y + s * 1.2, z, s * 0.34, s * 1.5, s * 0.34, col, true, false);
    m.box(x, y + s * 2.5, z, s * 0.3, s * 0.3, s * 0.3, col, true, false);
  }

  // A research module on stilts: a cabin with lit windows, a hatch and a drift of snow on its roof.
  private module(m: VoxModel, x: number, z: number, w: number, d: number, lit: boolean, y0 = this.g(x, z)): void {
    const y = y0 + 9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * (w / 2 - 2), y0 + 4.5, z + sz * (d / 2 - 2), 1.6, 9, 1.6, C.gunmetal, false, false);
    m.box(x, y + 6, z, w, 12, d, C.steel, false, false); m.box(x, y + 12.6, z, w + 1.6, 1.4, d + 1.6, C.orange, false, false); m.box(x - w * 0.1, y + 14, z, w * 0.7, 2, d * 0.8, L.snowHi, false, false);
    for (let k = -1; k <= 1; k++) m.box(x + k * w * 0.26, y + 7.4, z - d / 2 - 0.3, w * 0.14, 3, 0.8, lit ? C.amber : L.deep, lit, false);
    m.box(x + w / 2 + 0.3, y + 5, z, 0.8, 8, 5, L.deep, false, false);
  }

  // A radio dish on a mast, turning slowly or frozen where it stopped.
  private dish(m: VoxModel, x: number, z: number, h: number, r: number, turns: boolean): void {
    const y = this.g(x, z);
    m.box(x, y + h / 2, z, 4, h, 4, C.gunmetal, false, false); m.box(x, y + 3, z, 14, 6, 14, C.steel, false, false);
    const d = new VoxModel();
    d.box(0, 0, 0, r * 2, r * 1.3, 2.4, C.white, false, false); d.box(0, 0, -1.8, r * 1.5, r * 0.9, 1.4, L.ice3, false, false);
    d.box(0, 0, -r * 0.5, 1.2, 1.2, r, C.steel, false, false); d.box(0, 0, -r, 2.4, 2.4, 2.4, turns ? L.aurora : C.red, true, false);
    const mesh = this.mover(d, x, y + h + r * 0.5, z, 'turn', turns ? 0.4 : 0, 0, x * 0.1);
    mesh.rotation.x = -0.5;
  }

  // ---- the mountains that wall the valley ------------------------------------------------------------
  private peaks(at: At): void {
    for (let z = -400, i = 0; z < mv(7250); z += 128, i++) {
      const side = i % 2 ? 1 : -1, p = routeAt(z);
      const x = (p.hw > 60 ? this.wallX(z, side, 215) : side * 90) + side * (50 + rnd(i * 1.9) * 140);
      this.spire(at(z), x, z, 110 + rnd(i * 2.7) * 190, 44 + rnd(i * 3.3) * 40, i * 1.1);
      if (i % 3 === 1) this.spire(at(z), x + side * 110, z + 50, 200 + rnd(i * 5) * 160, 70, i * 2.3);
    }
  }

  // ---- 1. glacier valley: seracs, crevasses bridged with ice, the first antennas --------------------------
  private valley(at: At): void {
    for (const [z, k] of [[140, 0.5], [300, -0.6], [470, 0.8], [640, -0.4], [800, 0.7]]) { const p = routeAt(z), x = p.cx + Math.sign(k) * (LANE + (p.hw - 30 - LANE) * Math.abs(k)); this.spire(at(z), x, z, 60 + rnd(z) * 50, 22, z); }
    for (const z of [360, 620, 860]) this.arch(at(z), z, 210 + rnd(z) * 20, 16, L.ice2, L.snowHi, 4, 20, L.ice3);
    for (const [z, off] of [[240, -190], [560, 196], [760, -186]]) { const p = routeAt(z), x = p.cx + off, m = at(z), y = this.g(x, z); m.box(x, y + 18, z, 1.6, 36, 1.6, C.gunmetal, false, false); m.box(x, y + 30, z, 9, 1.2, 1.2, C.gunmetal, false, false); this.blinkA.box(x, y + 37.4, z, 2.4, 2.4, 2.4, C.red, true, false); }
  }

  // ---- 2. meltwater run: the river through blue ice, falls of ice on the walls ------------------------------
  private meltRun(at: At, z0: number, z1: number, i0: number): void {
    for (let z = z0, i = i0; z < z1; z += 90, i++) {
      const m = at(z), side = i % 2 ? 1 : -1, p = routeAt(z);
      // an icefall: a frozen cascade stepping down the wall
      const xt = this.wallX(z, side, 205), xb = this.wallX(z, side, p.floor + 30), top = this.g(xt + side * 8, z), w = 20 + rnd(i) * 16;
      for (let s = 0; s < 6; s++) { const q = s / 6, x = xb + (xt - xb) * q - side * 4, ya = p.floor + (top - p.floor) * q, yb = p.floor + (top - p.floor) * (q + 1 / 6); m.box(x, (ya + yb) / 2, z, 6, yb - ya + 2, w, s % 2 ? L.ice3 : L.ice2, false, false); m.box(x - side * 3.4, ya + 3, z, 3, 8, w * 0.7, L.snowHi, false, false); }
      if (i % 3 === 0) this.arch(m, z + 40, 200 + rnd(i * 3) * 30, 14, L.ice2, L.snowHi, 4, 18, L.ice3);
      if (i % 2 === 0) { const x = p.cx + side * (LANE + 30 + rnd(i * 7) * 30); this.crystal(m, x, z + 20, 7 + rnd(i * 5) * 5, L.aurora); }
    }
    for (let z = z0 + 40, i = i0; z < z1 - 20; z += 60, i++) { // floes on the river
      const x = riverX(z) + (rnd(i * 3) - 0.5) * 50, y = routeAt(z).floor - 4;
      at(z).box(x, y, z, 12 + rnd(i) * 14, 2, 9 + rnd(i * 2) * 10, i % 2 ? L.snowHi : L.snow, false, false);
    }
  }

  // ---- 3. ice cavern: a roof of blue ice over the lane, icicles, crystals that light it ---------------------------
  private cavernRun(at: At, z0: number, z1: number, i0: number): void {
    for (let z = z0, i = i0; z < z1; z += 30, i++) {
      const m = at(z), top = 178 + Math.sin(i * 0.5) * 14 + rnd(i) * 10, th = 20;
      this.arch(m, z + 15, top, th, i % 2 ? L.ice1 : L.deep, -1, 3, 30.6, i % 3 === 0 ? L.ice2 : -1);
      const p = routeAt(z), half = p.hw + 16;
      for (let q = -3; q <= 3; q++) { // icicles hang from it, clear of the ship
        if (rnd(i * 7 + q) < 0.45) continue;
        const k = (q * 44 + (rnd(i + q) - 0.5) * 20) / half, l = 8 + rnd(i * 3 + q) * (Math.abs(q) > 2 ? 40 : 14);
        m.box(p.cx + k * half, this.archY(z + 15, top, th, k, 3) - l / 2, z + 15 + (rnd(q + i) - 0.5) * 20, 3.4, l, 3.4, q % 2 ? L.ice3 : L.ice2, false, false);
      }
      if (i % 4 === 1) { const side = i % 8 === 1 ? 1 : -1; this.crystal(m, p.cx + side * (LANE + 16 + rnd(i) * 30), z, 8 + rnd(i * 2) * 6, i % 3 ? L.aurora : L.violetHi); }
      if (i % 5 === 2) (i % 2 ? this.blinkA : this.blinkB).box(p.cx + (rnd(i) - 0.5) * 160, this.archY(z + 15, top, th, 0, 3) - 3, z + 15, 5, 3, 5, L.aurora, true, false);
    }
  }
  // A column of ice from floor to roof, standing in the lane.
  private column(m: VoxModel, z: number, off: number): void {
    {
      const p = routeAt(z), x = p.cx + off, y0 = this.g(x, z) - 4, h = p.floor + 176 - y0;
      m.box(x, y0 + h / 2, z, 15, h, 11, L.ice2); m.box(x, y0 + h / 2, z, 11, h, 15, L.ice2);
      for (let k = 0; k < 5; k++) m.box(x, y0 + h * (0.1 + k * 0.2), z, 16.6, 4, 16.6, k % 2 ? L.ice3 : L.snow, false, false);
      this.blinkA.box(x, y0 + h * 0.5, z - 8.2, 3, 12, 1.4, L.aurora, true, false);
    }
  }
  private cavern(at: At): void {
    this.cavernRun(at, 2370, 3350, 0);
    for (const [z, off] of [[2560, 60], [2820, -76], [3200, 64]]) this.column(at(z), z, off);
    // the ring of crystals round the extra life
    const hl = LYRIA.hiddenLife!;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; this.crystal(at(hl.z), hl.x + Math.cos(a) * 22, hl.z + Math.sin(a) * 22, 9, L.violetHi); }
  }

  // ---- 4. research station: abandoned modules, dishes, a tower still lit, and guns somebody has put on it ----
  private station(at: At): void {
    for (const [z, off, w, d, lit] of [[3520, 200, 30, 22, 1], [3560, -210, 26, 30, 0], [3680, 230, 24, 24, 0], [3740, -196, 34, 22, 1], [3880, 250, 30, 26, 1], [3960, -240, 26, 22, 0], [4100, 216, 28, 30, 0], [4180, -206, 32, 24, 1], [4320, 196, 26, 22, 1]]) {
      const p = routeAt(z), x = p.cx + off;
      this.module(at(z), x, z, w, d, !!lit);
      if (lit) at(z).box(x - Math.sign(off) * (w / 2 + 14), this.g(x, z) + 12, z, 26, 3, 5, C.steel, false, false); // a walkway toward the next
    }
    for (const [z, off, h, r, t] of [[3600, -260, 40, 16, 1], [3820, 190, 30, 12, 0], [4040, -180, 34, 13, 1], [4260, 260, 46, 18, 0]]) this.dish(at(z), routeAt(z).cx + off, z, h, r, !!t);
    // the mast: a lattice tower with the station's last lamps
    const z = 3900, p = routeAt(z), x = p.cx - (LANE + 60), m = at(z), y = this.g(x, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * 7, y + 60, z + sz * 7, 2, 120, 2, C.gunmetal, false, false);
    for (let k = 12; k < 120; k += 18) m.box(x, y + k, z, 17, 1.6, 17, C.orange, false, false);
    this.blinkA.box(x, y + 124, z, 3.4, 3.4, 3.4, C.red, true, false); m.box(x, y + 132, z, 1.2, 14, 1.2, C.steel, false, false);
    this.gun(at(3660), 3660, 1, 3, 60, C.steel, C.orange); this.gun(at(4140), 4140, -1, 3, 60, C.steel, C.orange);
    for (let zz = 3480, i = 0; zz < 4400; zz += 230, i++) this.span(at(zz), zz, 180 + (i % 2) * 16, 5, 6, C.steel, C.orange, C.amber);
  }

  // ---- 5. whiteout: beacons to steer by, and shapes in the snow -------------------------------------------------
  private whiteout(at: At, far: At): void {
    for (let z = 4480, i = 0; z < 5740; z += 60, i++) {
      const p = routeAt(z), side = i % 2 ? 1 : -1, x = p.cx + side * (LANE + 16), m = at(z), y = this.g(x, z);
      m.box(x, y + 9, z, 1.6, 18, 1.6, C.orange, false, false); (i % 4 < 2 ? this.blinkA : this.blinkB).box(x, y + 19.6, z, 3.4, 3.4, 3.4, i % 6 === 0 ? L.aurora : C.red, true, false);
    }
    for (const [z, off] of [[4640, -50], [5120, 56], [5440, -44]]) this.spire(at(z), routeAt(z).cx + off, z, 150, 26, z, true);
    for (const [z, side, h] of [[4560, 1, 190], [4760, -1, 240], [4940, 1, 210], [5180, -1, 260], [5380, 1, 220], [5600, -1, 200]] as [number, number, number][]) { const p = routeAt(z); this.spire(far(z), p.cx + side * (p.hw + 40), z, h, 90, z * 0.3); }
  }

  // ---- 6. the signal source: standing stones of ice round the hollow ------------------------------------------------
  private source(at: At): void {
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * 6.283 + 0.2, x = Math.cos(a) * 370 * ARENA_K, z = 6430 + Math.sin(a) * 515;
      if (z < 5900 && Math.abs(x) < 200 * ARENA_K) continue;
      this.spire(at(z), x, z, 150 + rnd(k) * 110, 40, k * 3.1);
      (k % 2 ? this.blinkA : this.blinkB).box(x - Math.cos(a) * 24, this.g(x, z) + 30 + rnd(k) * 50, z - Math.sin(a) * 30, 3, 14, 3, L.aurora, true, false);
    }
    const m = at(6430);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283 + 0.35, x = Math.cos(a) * 150 * ARENA_K, z = 6430 + Math.sin(a) * 150; this.crystal(m, x, z, 9 + (k % 3) * 4, k % 2 ? L.aurora : L.violetHi); }
    for (const [x, z] of [[-80, 6010], [80, 6010]]) this.crystal(m, x, z, 12, L.aurora);
  }

  // ---- the floor: drifts, blocks of ice, flags the survey left ----------------------------------------------------
  private floor(at: At, rock: At): void {
    for (let z = 40, i = 0; z < mv(5790); z += 9, i++) {
      const p = routeAt(z), u = rnd(i * 7.13 + 1), v = rnd(i * 3.71 + 5), x = p.cx + (u * 2 - 1) * (p.hw - 16);
      if (Math.abs(x - riverX(z)) < 62) continue;
      const s = 2.6 + v * v * 8, y = this.g(x, z);
      if (i % 3 === 0) at(z).box(x, y + s * 0.2, z, s * 2, s * 0.5, s * 1.5, L.snowHi, false, false);                    // a drift
      else if (i % 3 === 1 && v > 0.4) rock(z).box(x, y + s * 0.3, z, s * 1.2, s * 0.9, s, 0, false, false);          // a block of ice
      else if (i % 30 === 2) { at(z).box(x, y + 5, z, 0.8, 10, 0.8, C.gunmetal, false, false); at(z).box(x + 2, y + 8.6, z, 4, 2.6, 0.6, C.orange, false, false); } // a survey flag
      else if (i % 30 === 17 && z > mv(2380)) this.crystal(at(z), x, z, 3 + v * 4, L.aurora);
    }
  }
}
