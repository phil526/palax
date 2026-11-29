import type * as THREE from 'three';
import { C, D, DRAXIS_PALETTE } from '../palette';
import { LEGION } from '../entities/factions';
import { VoxModel } from '../render/voxel';
import type { EnemyKind, LevelDef } from './level';
import { Scenery, riverX, rnd, routeAt, was } from './scene';
import { ARENA_K, LEN, far, ins } from './far';
import { LANE, TerrainDef } from './terrain';

// Draxis: Forge Siege. Black basalt, a river of lava and the Obsidian Legion's foundries: in
// through the ash, down the anti-air gauntlet, along the reactor's cooling trench, past the
// carriers, through the mech foundry and out onto the command platform where the Magma Titan
// stands. The beats are the brief's; how each is built and all the numbers are suggestions.

const DRAXIS_TERRAIN: TerrainDef = {
  route: [
    [-600, 0, -90, 150], [-380, 0, -50, 150], [-120, 0, 220, 146], [0, 0, 275, 140],
    [500, 0, 280, 96], [900, 60, 235, 56], [1300, 130, 205, 42], [1700, -70, 200, 38],
    [2100, 30, 205, 34], [2400, 0, 200, 30], [2800, 0, 192, 26], [3200, 0, 198, 26],
    [3500, -50, 300, 24], [3900, 40, 330, 22], [4300, 0, 280, 22], [4600, 90, 222, 22],
    [5000, -60, 218, 20], [5400, 40, 222, 20], [5750, 0, 245, 18], [6000, 0, 375, 14],
    [6430, 0, 430, 12], [6880, 0, 375, 14], [7100, 0, 60, 30], [7200, 0, -80, 120], [7400, 0, -90, 150],
  ],
  pillars: [[-250, 6130, 44, 150], [260, 6170, 40, 135], [-225, 6790, 38, 120], [245, 6760, 40, 140]],
  beside: [
    [140, 1, 26, 90, 0.5], [320, -1, 24, 120, 0.9], [560, 1, 30, 140, 1], [760, -1, 26, 100, 0.3],
    [1020, 1, 22, 130, 1], [1260, -1, 22, 150, 1], [1500, 1, 20, 110, 1], [1900, -1, 22, 140, 1], [2240, 1, 22, 120, 0.8],
    [3440, 1, 30, 130, 0.9], [3640, -1, 30, 150, 1], [3900, 1, 30, 100, 0.8], [4120, -1, 32, 140, 1], [4380, 1, 26, 110, 0.5],
    [4560, -1, 24, 130, 1], [4960, 1, 24, 120, 0.8], [5330, -1, 22, 150, 1], [5660, 1, 26, 130, 0.9],
  ],
  rim: 250, rimVar: 70, mesa: true, wob: 30, terraces: 5, wallW: [36, 26], floorN: 0.9, pad: false,
  channel: { w: 40, depth: 14 },
};

const DT: EnemyKind = 'sandsting', RZ: EnemyKind = 'razorwing', SE: EnemyKind = 'drone', SK: EnemyKind = 'skiff', BU: EnemyKind = 'gunship', SC: EnemyKind = 'scythe';

export const DRAXIS: LevelDef = {
  id: 'draxis', name: 'DRAXIS', title: 'FORGE SIEGE', goal: 'BRING DOWN THE MAGMA TITAN',
  blurb: ['THE OBSIDIAN LEGION BUILDS ITS WAR', 'MACHINES IN THE DRAXIS FOUNDRIES.', 'BREAK IN AND BRING DOWN THE MAGMA TITAN.'],
  zones: ['ASH CLOUDS', 'ANTI-AIR GAUNTLET', 'REACTOR TRENCH', 'CARRIER ZONE', 'MECH FOUNDRY', 'COMMAND PLATFORM'],
  labels: ['SLIP THROUGH THE ASH', 'BREAK THE FLAK BATTERIES', 'RUN THE COOLING TRENCH', 'STOP THE LEGION CARRIER', 'BREACH THE MECH FOUNDRY', 'BRING DOWN THE MAGMA TITAN'],
  waves: [
    [{ z: 110, k: [DT, DT, DT] }, { z: 420, k: [RZ, RZ, RZ] }, { z: 700, k: [DT, DT, DT, DT] }],
    [{ z: 1000, k: [RZ, RZ, RZ, RZ] }, { z: 1500, k: [SK, SK, DT, DT, DT] }, { z: 1900, k: [RZ, RZ, RZ, RZ] }],
    [{ z: 2400, k: [SE, SE, SE, SE, SE], shield: 0 }, { z: 2850, k: [SC, SE, SE, SE] }],
    [{ z: 3400, k: [BU, DT, DT, DT, DT], shield: 0 }, { z: 3900, k: [SC, SC, RZ, RZ, RZ] }],
    [{ z: 4450, k: [SK, SK, SE, SE, SE] }, { z: 4720, k: [SC, RZ, RZ, RZ, RZ] }, { z: 4990, k: [SE, SE, SE, SE, SE], shield: 0 }],
  ],
  farWaves: [[0, 780, [SK, SK, RZ, RZ]], [0, 1220, [DT, DT, DT, DT]], [1, 220, [SE, SE, SE, SE]], [1, 700, [SC, RZ, RZ, RZ]], [1, 1160, [SE, SE, SE, SE, SE], 0],
    [2, 220, [RZ, RZ, RZ, RZ]], [2, 700, [SC, DT, DT, DT]], [2, 1160, [SK, SK, SE, SE, SE]]],
  farPickups: [['charge', 2, 210, 32, 6], ['repair', 0, 1000, 30, 6], ['wing', 1, 520, -34, 8], ['repair', 2, 900, 32, 4]],
  // rapid fire for the gauntlet, overdrive before the carriers, the shield bubble inside the foundry
  railPickups: [['charge', 950, 32, 4], ['cannon', 640, -30, 0], ['rapid', 1250, 34, 6], ['repair', 2300, -36, 6], ['missile', 3000, 30, 8], ['overdrive', 3520, -32, 6], ['repairL', 4500, 34, 4], ['shield', 5200, -30, 6], ['bomb', 5540, 30, 4],
    ['explosive', 1750, -30, 6], ['pierce', 4050, 30, 6]], // 0.25 (W8): and two weapon mods (a suggestion; Koran has none)
  arenaPickups: [['bomb', -110, 100, 6160], ['missile', 115, 100, 6770], ['repairL', -115, 105, 6780]],
  // off the main line: low on the right of the trench, in front of the third cooling tower
  hiddenLife: { x: -104, y: 62, z: 2930 },
  rings: [
    { z: 1560, step: 66, at: [[-30, 12], [-46, -14], [-8, -28], [34, -10], [48, 16]] },
    { z: 3860, step: 68, at: [[40, -12], [48, 14], [8, 30], [-34, 12], [-46, -16]] },
  ],
  terrain: DRAXIS_TERRAIN,
  theme: {
    palette: DRAXIS_PALETTE,
    ramp: [D.bas0, D.bas1, D.bas2, D.ash, C.magma, C.amber], style: 2,
    sky: [D.sky1, D.sky2, D.sky3], skyStyle: 2, sun: C.amber, halo: C.magma, cloud: D.haze, far: [D.bas1, D.plum],
    light: [-0.62, 0.42, -0.36], // a low red sun off the right wing
    fog: D.haze, fogStorm: D.ash, fogNear: 230, fogFar: 1450,
    liquid: { a: D.ember, b: C.magma, glow: 1, w: 40 },
    dust: [D.ashHi, D.ash, D.ashHi, D.ember], weather: 'ASH CLOUD', lightning: true,
    stormZ: [-900, 880], stormDepth: 0.8,
    grades: [
      { mul: [1.0, 0.97, 0.96], add: [0.012, 0.006, 0.004], sat: 0.78 },  // ash clouds: grey, lit from below
      { mul: [1.05, 0.96, 0.9], add: [0.006, 0, -0.006], sat: 1.08 },     // gauntlet: hard red light
      { mul: [0.96, 0.99, 1.06], add: [0, 0.004, 0.016], sat: 0.96 },     // reactor trench: coolant blue
      { mul: [1.04, 0.97, 0.92], add: [0.008, 0, -0.004], sat: 1.04 },    // carrier zone
      { mul: [1.07, 0.95, 0.86], add: [0.016, 0.002, -0.01], sat: 1.1 },  // foundry: furnace glare
      { mul: [1.05, 0.94, 0.9], add: [0.006, -0.008, -0.008], sat: 1.1 }, // command platform
    ],
  },
  skins: LEGION,
  bossName: 'MAGMA TITAN', bossSub: 'OBSIDIAN LEGION WAR MECH', arena: 'COMMAND PLATFORM',
  enemyTag: 'VORAX / THE LEGION', villain: 'vorax',
  radio: {
    start: ['SUNLANCE N-01 OVER', 'DRAXIS. STAY IN THE', 'ASH UNTIL THE GUNS.'],
    storm: ['ASH AHEAD. FLY ON', 'THE SCOPE.'],
    taunt: ['A RESISTANCE FLY IN', 'MY FORGE. TITAN,', 'GRIND IT TO SLAG.'],
    heavy: ['LEGION CARRIER. IT', 'FEEDS THE WHOLE', 'FRONT. STOP IT HERE.'], heavyNote: 'LEGION CARRIER AHEAD',
    win: ['THE TITAN IS DOWN.', 'THE FORGE IS COLD.'],
  },
  won: 'THE MAGMA TITAN IS SLAG.', lost: 'SUNLANCE N-01 LOST OVER THE DRAXIS FORGE.',
};

type At = (z: number) => VoxModel;

export class Draxis extends Scenery {
  constructor() {
    super();
    const c = this.chunks(), r = this.chunks();
    this.river(DRAXIS.theme.liquid!, DRAXIS_TERRAIN.channel!.depth);
    this.now(() => this.rimWorks(c.at));
    for (const [z, side] of [[420, 1], [1100, -1], [1680, 1], [2260, -1], [3560, 1], [4040, -1], [4420, 1], [5880, -1], [6260, 1], [6660, -1]] as [number, number][]) this.lavaFall(c.at(z), z, side);
    this.ash(c.at);
    this.gauntlet(c.at);
    this.trenchRun(c.at, 2380, 3340, 0);
    this.trenchTowers(c.at);
    this.carriers(c.at);
    this.foundry(c.at);
    this.platform(c.at);
    // the new stretches: a second flak line, the reactor's outer trench, and the carriers' anchorage
    this.now(() => {
      const at = c.at;
      for (const [d, side] of [[150, 1], [700, -1], [1300, 1]] as [number, number][]) this.lavaFall(at(ins(0, d)), ins(0, d), side);
      for (const [d, side] of [[480, 1], [1020, -1]] as [number, number][]) this.battery(at(ins(0, d)), ins(0, d), side);
      for (let z = ins(0, 70), i = 0; z < ins(0, LEN - 40); z += 150, i++) this.span(at(z), z, 174 + (i % 3) * 14, 7, 9, i % 2 ? D.bas2 : C.graphite, D.iron, C.red);
      for (const [d, off, h] of [[220, -200, 44], [640, 204, 46], [900, -196, 42], [1240, 200, 44]]) this.standard(at(ins(0, d)), routeAt(ins(0, d)).cx + off, ins(0, d), h);
      this.trenchRun(at, ins(1, 30), ins(1, LEN - 20), 1);
      for (const [d, side] of [[420, 1], [1100, -1]] as [number, number][]) this.lavaFall(at(ins(1, d)), ins(1, d), side);
      for (const [d, off, y, sc, seed] of [[160, -330, 190, 1.4, 6], [420, 320, 240, 1.7, 7], [700, -320, 170, 1.2, 8], [960, 330, 280, 1.5, 9], [1240, -300, 220, 1.3, 10]]) { const z = ins(2, d), p = routeAt(z); this.carrier(p.cx + off, p.floor + y, z, sc, seed); }
      for (const [d, side] of [[300, 1], [820, -1], [1320, 1]] as [number, number][]) this.pad(at(ins(2, d)), ins(2, d), side);
      for (let z = ins(2, 90), i = 0; z < ins(2, LEN - 40); z += 186, i++) this.span(at(z), z, 190 + (i % 2) * 20, 6, 8, C.graphite, D.iron, C.amber);
      this.floor(c.at, r.at);
    });
    c.done(); r.done(true);
    this.now(() => this.lifeFalls(520, far(5820), 290, [C.magma, C.orange, C.amber], D.bas0)); // 0.23 (G6)
    this.finish();
  }

  // ---- pieces ---------------------------------------------------------------------------------
  // A smokestack with a flame that flickers at its mouth.
  private stack(m: VoxModel, x: number, z: number, h: number, w = 9, y = this.g(x, z) - 4): void {
    m.box(x, y + h / 2, z, w, h, w, D.bas2, false, false); m.box(x, y + h * 0.3, z, w + 2.4, 3, w + 2.4, D.iron, false, false); m.box(x, y + h * 0.72, z, w + 2.4, 3, w + 2.4, C.graphite, false, false);
    m.box(x, y + h + 1.5, z, w + 3, 3, w + 3, C.gunmetal, false, false);
    this.blinkA.box(x, y + h + 8, z, w * 0.6, 10, w * 0.6, C.orange, true, false); this.blinkB.box(x, y + h + 6.6, z, w * 0.44, 7, w * 0.44, C.yellow, true, false);
    m.box(x, y + h + 4.4, z, w * 0.5, 3, w * 0.5, C.magma, true, false);
  }

  // A lattice tower of dark iron with a red lamp.
  private tower(m: VoxModel, x: number, z: number, h: number, w = 14, y = this.g(x, z) - 3): void {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * w / 2, y + h / 2, z + sz * w / 2, 2.2, h, 2.2, C.graphite, false, false);
    for (let k = 10; k < h; k += 16) { m.box(x, y + k, z, w + 2.4, 1.8, w + 2.4, D.iron, false, false); m.box(x, y + k + 8, z - w / 2, w, 1.4, 1.4, C.gunmetal, false, false); }
    m.box(x, y + h + 1.5, z, w + 6, 3, w + 6, D.bas2, false, false);
    (z % 200 < 100 ? this.blinkA : this.blinkB).box(x, y + h + 6, z, 3, 3, 3, C.red, true, false); m.box(x, y + h + 4, z, 1.4, 4, 1.4, C.steel, false, false);
  }

  // The Legion's standard: a dark red cloth with a pale chevron.
  private standard(m: VoxModel, x: number, z: number, h: number, y = this.g(x, z)): void {
    m.box(x, y + h / 2, z, 1.6, h, 1.6, C.graphite, false, false); m.box(x + 5, y + h - 1, z, 12, 1.2, 1.2, C.graphite, false, false);
    m.box(x + 5.5, y + h - 11, z, 10, 19, 0.8, C.darkred, false, false); m.box(x + 5.5, y + h - 2.6, z - 0.1, 10, 1.6, 1, D.obsidian, false, false);
    for (let k = 0; k < 4; k++) { m.box(x + 5.5 - k * 1.2 - 0.6, y + h - 7 - k * 1.6, z, 1.3, 1.6, 1.3, C.pale, false, false); m.box(x + 5.5 + k * 1.2 + 0.6, y + h - 7 - k * 1.6, z, 1.3, 1.6, 1.3, C.pale, false, false); }
    m.box(x + 5.5, y + h - 16, z, 2.4, 2.4, 1.3, C.magma, true, false);
  }

  // Lava running down a wall from the rim.
  private lavaFall(m: VoxModel, z: number, side: number): void {
    const p = routeAt(z), xt = this.wallX(z, side, 205), top = this.g(xt + side * 8, z), xb = this.wallX(z, side, p.floor + 30), w = 10 + rnd(z) * 8, steps = 6;
    for (let s = 0; s < steps; s++) {
      const q = s / steps, x = xb + (xt - xb) * q - side * 3, ya = p.floor + (top - p.floor) * q, yb = p.floor + (top - p.floor) * (q + 1 / steps);
      m.box(x, (ya + yb) / 2, z, 3, yb - ya + 2, w, D.ember, true, false);
      (s % 2 ? this.blinkA : this.blinkB).box(x - side * 1.2, (ya + yb) / 2, z + (s % 3 - 1) * w * 0.2, 1.4, (yb - ya) * 0.7, w * 0.36, C.amber, true, false);
    }
    m.box(xb - side * 8, p.floor + 3, z, 20, 6, w + 10, C.magma, true, false);
  }

  // A Legion carrier standing off in the sky: a black slab hull, a bridge, red running lights, engines.
  private carrier(x: number, y: number, z: number, s: number, seed: number): void {
    const m = new VoxModel();
    m.box(0, 0, 0, 34 * s, 12 * s, 120 * s, D.obsidian, false, false); m.box(0, -4 * s, 8 * s, 48 * s, 6 * s, 90 * s, D.bas1, false, false);
    m.box(0, 7 * s, -6 * s, 22 * s, 6 * s, 70 * s, D.bas2, false, false); m.box(0, 13 * s, -34 * s, 12 * s, 9 * s, 16 * s, C.graphite, false, false);
    m.box(0, 14 * s, -42.4 * s, 9 * s, 2 * s, 0.8 * s, C.amber, true, false);
    m.box(0, -1 * s, 66 * s, 20 * s, 8 * s, 14 * s, D.iron, false, false);
    for (const sx of [-1, 1]) {
      m.box(sx * 27 * s, -4 * s, -10 * s, 8 * s, 4 * s, 60 * s, D.iron, false, false);
      for (let k = -2; k <= 2; k++) m.box(sx * 24.4 * s, -1 * s, k * 18 * s, 0.8 * s, 1.6 * s, 5 * s, C.red, true, false);
      m.box(sx * 9 * s, 0, -61 * s, 9 * s, 7 * s, 3 * s, C.magma, true, false);
    }
    m.box(0, -8.4 * s, 20 * s, 16 * s, 3 * s, 30 * s, C.graphite, false, false); m.box(0, -10 * s, 20 * s, 8 * s, 1.4 * s, 20 * s, C.magma, true, false);
    this.mover(m, x, y, z, 'bob', 0.3 + rnd(seed) * 0.2, 4, seed);
  }

  // ---- along the rims the whole way: stacks, towers and lava ---------------------------------------
  private rimWorks(at: At): void {
    for (let z = -360, i = 0; z < far(7200); z += 150, i++) {
      const side = i % 2 ? 1 : -1, p = routeAt(z);
      const x = (p.hw > 60 ? this.wallX(z, side, 215) : side * 90) + side * (40 + rnd(i * 1.3) * 90);
      if (i % 3 === 0) this.stack(at(z), x, z, 60 + rnd(i * 2.1) * 60, 8 + rnd(i * 3) * 6);
      else if (i % 3 === 1) this.tower(at(z), x, z, 50 + rnd(i * 4.7) * 50);
      else { // a block of works with lit windows
        const m = at(z), y = this.g(x, z) - 3, w = 40 + rnd(i) * 30, h = 26 + rnd(i * 5) * 30;
        m.box(x, y + h / 2, z, w, h, 40, D.bas2, false, false); m.box(x, y + h + 2, z, w + 4, 4, 44, D.iron, false, false);
        for (let k = -2; k <= 2; k++) m.box(x + k * w * 0.18, y + h * 0.6, z - 20.4, w * 0.08, 3, 1, k % 2 ? C.amber : C.orange, true, false);
        this.stack(m, x + side * w * 0.3, z + 10, h + 34, 7, y);
      }
    }
  }

  // ---- 1. ash clouds: dead ground, standards and searchlights ------------------------------------------
  private ash(at: At): void {
    for (const [z, off, h] of [[120, 190, 44], [300, -200, 40], [520, 210, 46], [700, -196, 42], [860, 190, 40]]) this.standard(at(z), routeAt(z).cx + off, z, h);
    for (const [z, side] of [[220, -1], [460, 1], [640, -1], [820, 1]] as [number, number][]) {
      const p = routeAt(z), x = p.cx + side * (LANE + 60), m = at(z);
      this.tower(m, x, z, 36, 10);
      const l = new VoxModel(); // a searchlight sweeping
      l.box(0, 0, 0, 5, 5, 7, C.graphite, false, false); l.box(0, 0, -4, 3.6, 3.6, 1.2, C.pale, true, false);
      for (let k = 1; k < 7; k++) l.box(0, k * 3, -6 - k * 13, 1.2 + k * 1.3, 1.2 + k * 1.3, 13, C.pale, true, false);
      this.mover(l, x, this.g(x, z) + 44, z, 'turn', 0.5, 0, z, this.glowMat);
    }
  }

  // ---- 2. anti-air gauntlet: flak towers either side, gantries overhead ------------------------------------------
  private gauntlet(at: At): void {
    for (const [z, side] of [[1150, -1], [1450, 1], [1800, -1], [2100, 1]] as [number, number][]) this.battery(at(z), z, side);
    for (let z = 960, i = 0; z < 2320; z += 118, i++) this.span(at(z), z, 170 + (i % 3) * 14, 7, 9, i % 2 ? D.bas2 : C.graphite, D.iron, C.red);
    for (const [z, off, h] of [[1040, -196, 44], [1320, 200, 46], [1640, -190, 42], [1960, 196, 44], [2240, -190, 40]]) this.standard(at(z), routeAt(z).cx + off, z, h);
  }
  // A flak battery beside the lane, with its bunker and radar behind it.
  private battery(m: VoxModel, z: number, side: number): void {
    {
      this.gun(m, z, side, 1, 60, D.bas2, D.iron);
      const p = routeAt(z), x = p.cx + side * (LANE + 14);
      // ammunition bunker and a radar dish behind each battery
      m.box(x + side * 34, this.g(x + side * 34, z) + 9, z + 10, 30, 18, 26, D.bas1, false, false); m.box(x + side * 34, this.g(x + side * 34, z) + 19, z + 10, 34, 2.4, 30, D.iron, false, false);
      const d = new VoxModel(); d.box(0, 0, 0, 16, 10, 2, C.gunmetal, false, false); d.box(0, 0, -1.6, 12, 7, 1.2, D.ash, false, false); d.box(0, 0, -4, 1.2, 1.2, 5, C.red, true, false);
      m.box(x + side * 34, this.g(x + side * 34, z) + 26, z + 10, 2, 12, 2, C.graphite, false, false);
      this.mover(d, x + side * 34, this.g(x + side * 34, z) + 34, z + 10, 'turn', 0.9, 0, z);
    }
  }

  // ---- 3. reactor trench: cooling fins rushing past, coolant mains, the reactor's rings overhead ----
  private trenchRun(at: At, z0: number, z1: number, i0: number): void {
    for (let z = z0, i = i0; z < z1; z += 30, i++) {
      const m = at(z), p = routeAt(z);
      for (const side of [-1, 1]) {
        const x = this.wallX(z, side, p.floor + 40) - side * 6, h = 96 + (i % 4) * 8;
        m.box(x, p.floor + h / 2, z, 12, h, 5, i % 2 ? D.bas2 : C.graphite, false, false); m.box(x - side * 6.4, p.floor + h / 2, z, 1.2, h - 10, 5.6, i % 4 === 0 ? C.cyan : D.iron, i % 4 === 0, false);
        if (i % 2 === 0) m.box(x - side * 4, p.floor + 44, z + 15, 4.4, 4.4, 30.6, C.steel, false, false); // the coolant main
        if (i % 8 === 3) (side > 0 ? this.blinkA : this.blinkB).box(x - side * 7.4, p.floor + 70, z, 1.6, 12, 3, C.cyan, true, false);
      }
      if (i % 4 === 1) { // a ring of the reactor housing: a square arch over the trench
        const yt = p.floor + 206, xl = this.wallX(z, 1, yt - 8), xr = this.wallX(z, -1, yt - 8);
        m.box((xl + xr) / 2, yt, z, xl - xr + 12, 10, 12, D.bas2, false, false); m.box((xl + xr) / 2, yt - 6, z, xl - xr - 30, 2, 14, D.iron, false, false);
        for (let x = xr + 20, k = 0; x < xl - 10; x += 34, k++) (k % 2 ? this.blinkA : this.blinkB).box(x, yt - 8.2, z, 8, 2, 3, C.cyan, true, false);
      }
      if (i % 6 === 2) { // steam from a vent on the trench floor
        const sx = p.cx + (i % 12 === 2 ? 1 : -1) * (LANE - 10), y = this.g(sx, z);
        m.box(sx, y + 2, z, 8, 4, 8, C.graphite, false, false); (i % 2 ? this.blinkA : this.blinkB).box(sx, y + 12, z, 5, 16, 5, C.pale, true, false);
      }
    }
  }
  private trenchTowers(at: At): void {
    // cooling towers low on the right; the extra life is behind the third
    for (const [z, off] of [[2560, -150], [2740, -156], [2930, -128], [3120, -152]]) {
      const p = routeAt(z), x = p.cx + off, m = at(z), y = this.g(x, z) - 2;
      for (let k = 0; k < 5; k++) { const w = 30 - Math.abs(k - 3) * 4; m.box(x - 26, y + 6 + k * 12, z + 26, w, 12.4, w, k % 2 ? D.bas2 : D.ash, false, false); }
      this.blinkB.box(x - 26, y + 70, z + 26, 12, 10, 12, C.pale, true, false);
    }
  }

  // ---- 4. carrier zone: an open field of lava with the Legion's carriers standing over it ------------------
  private carriers(at: At): void {
    for (const [z, off, y, s, seed] of [[3520, 330, 210, 1.5, 1], [3760, -340, 170, 1.2, 2], [3960, 310, 250, 1.8, 3], [4180, -330, 200, 1.3, 4], [4340, 240, 290, 1.1, 5]]) { const p = routeAt(z); this.carrier(p.cx + off, p.floor + y, z, s, seed); }
    for (const [z, side] of [[3620, -1], [3860, 1], [4080, -1], [4300, 1]] as [number, number][]) this.pad(at(z), z, side);
    for (let z = 3470, i = 0; z < 4400; z += 186, i++) this.span(at(z), z, 190 + (i % 2) * 20, 6, 8, C.graphite, D.iron, C.amber);
  }
  // A landing platform on a pylon beside the lane, with a fighter parked on it.
  private pad(m: VoxModel, z: number, side: number): void {
    {
      const p = routeAt(z), x = p.cx + side * (LANE + 70), y0 = this.g(x, z), y = p.floor + 56;
      m.box(x, (y0 + y) / 2, z, 12, y - y0, 12, D.bas2); m.box(x, y, z, 60, 4, 60, C.graphite); m.box(x, y + 2.4, z, 44, 0.8, 4, D.iron, false, false); m.box(x, y + 2.4, z, 4, 0.8, 44, D.iron, false, false);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) (sx * sz > 0 ? this.blinkA : this.blinkB).box(x + sx * 28, y + 3.4, z + sz * 28, 2, 2, 2, C.red, true, false);
      m.box(x + side * 8, y + 5.4, z - 6, 7, 3.4, 20, D.obsidian, false, false); m.box(x + side * 8, y + 5.6, z - 2, 24, 1.2, 8, D.iron, false, false); m.box(x + side * 8, y + 7.6, z + 2, 3, 2, 5, C.magma, true, false);
      this.standard(m, x - side * 24, z + 22, 30, y + 2);
    }
  }

  // ---- 5. mech foundry: a roofed hall, crucibles pouring, war machines standing half built in their bays ----
  private mech(m: VoxModel, x: number, z: number, y: number, s: number, done: number): void {
    // a frame of girders round it
    for (const sx of [-1, 1]) { m.box(x + sx * 17 * s, y + 30 * s, z, 2.4, 60 * s, 2.4, C.gunmetal, false, false); m.box(x + sx * 17 * s, y + 30 * s, z + 10 * s, 2.4, 60 * s, 2.4, C.gunmetal, false, false); }
    m.box(x, y + 60 * s, z + 5 * s, 38 * s, 2.4, 14 * s, D.iron, false, false);
    for (const sx of [-1, 1]) { m.box(x + sx * 7 * s, y + 11 * s, z, 8 * s, 22 * s, 9 * s, D.bas2, false, false); m.box(x + sx * 7 * s, y + 2 * s, z - 2 * s, 10 * s, 4 * s, 14 * s, C.graphite, false, false); m.box(x + sx * 7 * s, y + 14 * s, z - 4.8 * s, 3 * s, 3 * s, 0.8, C.magma, true, false); }
    if (done > 0) { m.box(x, y + 26 * s, z, 24 * s, 9 * s, 11 * s, D.iron, false, false); m.box(x, y + 38 * s, z, 30 * s, 16 * s, 13 * s, D.bas2, false, false); m.box(x, y + 38 * s, z - 6.8 * s, 9 * s, 7 * s, 0.8, C.magma, true, false); }
    if (done > 1) { for (const sx of [-1, 1]) { m.box(x + sx * 20 * s, y + 44 * s, z, 10 * s, 10 * s, 12 * s, C.graphite, false, false); m.box(x + sx * 21 * s, y + 30 * s, z, 7 * s, 20 * s, 8 * s, D.bas2, false, false); } m.box(x, y + 50 * s, z, 9 * s, 8 * s, 9 * s, C.graphite, false, false); m.box(x, y + 51 * s, z - 4.8 * s, 6 * s, 2 * s, 0.8, C.red, true, false); }
    (done % 2 ? this.blinkA : this.blinkB).box(x + 12 * s, y + 20 * s + done * 9 * s, z - 6 * s, 2.4, 2.4, 2.4, C.yellow, true, false); // a welder at work
  }
  private foundry(at: At): void {
    for (let z = 4470, i = 0; z < 5770; z += 62, i++) {
      const m = at(z), p = routeAt(z);
      // roof trusses, with a walkway of lamps under every other one
      this.span(m, z, 176 + (i % 2) * 10, 9, 10, i % 2 ? D.bas2 : C.graphite, D.iron, i % 2 ? C.orange : -1);
      if (i % 3 === 0) { // a crucible on the truss, pouring into a mould beside the lane
        const side = i % 6 ? 1 : -1, x = p.cx + side * (LANE + 34 + (i % 4) * 10), yt = p.floor + 202, yb = this.g(x, z);
        m.box(x, yt - 12, z, 16, 14, 16, C.graphite, false, false); m.box(x, yt - 3, z, 2, 8, 2, C.steel, false, false); m.box(x, yt - 5.4, z, 12, 1.6, 12, C.magma, true, false);
        (i % 2 ? this.blinkA : this.blinkB).box(x - side * 7, (yt - 18 + yb) / 2, z, 3, yt - 18 - yb, 3, C.amber, true, false); m.box(x - side * 7, (yt - 18 + yb) / 2, z, 1.6, yt - 18 - yb, 1.6, C.magma, true, false);
        m.box(x - side * 7, yb + 3, z, 18, 6, 18, D.bas2, false, false); m.box(x - side * 7, yb + 6.4, z, 13, 1, 13, C.orange, true, false);
      }
      if (i % 3 === 1) { const side = i % 2 ? 1 : -1, x = p.cx + side * (LANE + 50); this.mech(m, x, z, this.g(x, z), 1.5, i % 3 + (i % 5 > 2 ? 1 : 0)); }
      if (i % 3 === 2) { const side = i % 2 ? -1 : 1, x = p.cx + side * (LANE + 46); this.mech(m, x, z, this.g(x, z), 1.3, (i >> 1) % 3); }
    }
    this.gun(at(4850), 4850, 1, 4, 58, D.bas2, D.iron); this.gun(at(5210), 5210, -1, 4, 58, D.bas2, D.iron);
    // a conveyor down each side carries castings toward the platform
    for (const side of [-1, 1]) for (let z = 4480; z < 5760; z += 20) {
      const p = routeAt(z), x = this.wallX(z, side, p.floor + 36) - side * 10, y = p.floor + 30, m = at(z);
      m.box(x, y, z + 10, 10, 2, 20.6, C.gunmetal, false, false); if ((z / 20) % 3 === 0) m.box(x, y - 8, z + 10, 2, 16, 2, C.graphite, false, false);
    }
    for (const side of [-1, 1]) for (let k = 0; k < 9; k++) {
      const z = 4520 + k * 140, p = routeAt(z), x = this.wallX(z, side, p.floor + 36) - side * 10;
      const c = new VoxModel(); c.box(0, 0, 0, 7, 6, 9, D.iron, false, false); c.box(0, 3.4, 0, 5, 1, 7, C.orange, true, false);
      const mesh = this.mover(c, x, p.floor + 34, z, 'slide', 0, 0, 0); mesh.userData.z0 = this.Z(z); this.castings.push(mesh);
    }
  }
  private castings: THREE.Mesh[] = [];
  animate(t: number): void {
    super.animate(t);
    for (const c of this.castings ?? []) c.position.z = c.userData.z0 + ((t * 26) % 140);
  }

  // ---- 6. command platform ------------------------------------------------------------------------------------
  private platform(at: At): void {
    const m = at(6430);
    // deck plates round where the Titan stands, with gutters of lava between them
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 6.283, x = Math.cos(a) * 150 * ARENA_K, z = 6430 + Math.sin(a) * 150, y = this.g(x, z);
      m.box(x, y + 1.6, z, 58, 3.2, 44, k % 2 ? D.bas2 : C.graphite, false, false); m.box(x, y + 3.4, z, 30, 0.8, 4, D.iron, false, false);
      const gx = Math.cos(a + 0.26) * 150 * ARENA_K, gz = 6430 + Math.sin(a + 0.26) * 150; m.box(gx, this.g(gx, gz) + 1, gz, 6, 2, 40, C.magma, true, false);
    }
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.283 + 0.3, x = Math.cos(a) * 366 * ARENA_K, z = 6430 + Math.sin(a) * 500;
      if (z < 5900 && Math.abs(x) < 200 * ARENA_K) continue;
      if (k % 2) this.stack(at(z), x, z, 120 + rnd(k) * 60, 12); else this.tower(at(z), x, z, 110 + rnd(k) * 40, 16);
    }
    for (const [x, z] of [[70, 6010], [-70, 6010], [310, 6420], [-310, 6440]]) this.standard(m, x * (z > 6100 ? ARENA_K : 1), z, 46);
  }

  // ---- the floor: slag, cooled crusts, vents ---------------------------------------------------------------------
  private floor(at: At, rock: At): void {
    for (let z = 40, i = 0; z < far(5790); z += 9, i++) {
      const p = routeAt(z), u = rnd(i * 7.13 + 1), v = rnd(i * 3.71 + 5), x = p.cx + (u * 2 - 1) * (p.hw - 16);
      if (Math.abs(x - riverX(z)) < 60) continue;
      const s = 2.4 + v * v * 8, y = this.g(x, z);
      if (i % 3 === 0) { rock(z).box(x, y + s * 0.25, z, s * 1.4, s * 0.8, s * 1.1, 0, false, false); if (v > 0.6) rock(z).box(x + s * 0.5, y + s * 0.8, z, s * 0.6, s * 1.2, s * 0.6, 0, false, false); }
      else if (i % 12 === 1) { at(z).box(x, y + 0.6, z, s * 2.4, 1.2, s * 0.6, C.magma, true, false); } // a crack still glowing
      else if (i % 24 === 2) { at(z).box(x, y + 1.6, z, 6, 3.2, 6, C.graphite, false, false); (i % 48 === 2 ? this.blinkA : this.blinkB).box(x, y + 4.4, z, 3, 2.4, 3, C.orange, true, false); }
      else if (i % 24 === 14 && Math.abs(x - p.cx) > 80) { at(z).box(x, y + 2.4, z, 4.4, 4.8, 24, C.gunmetal, false, false); at(z).box(x, y + 2.4, z + 8, 5.6, 6, 2, D.iron, false, false); } // a length of pipe
    }
  }
}
