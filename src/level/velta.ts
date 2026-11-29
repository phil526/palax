import { C, V, VELTA_PALETTE } from '../palette';
import { VERDANT } from '../entities/factions';
import { VoxModel } from '../render/voxel';
import type { EnemyKind, LevelDef } from './level';
import { Scenery, riverX, rnd, routeAt, was } from './scene';
import { ARENA_K, LEN, far, ins } from './far';
import { LANE, TerrainDef } from './terrain';

// Velta: Skyroot Pursuit. A jungle valley under trees the size of mountains: the upper canopy,
// tunnels of root, a field of floating islands and spores, the flank of a Living Ark, the
// bio-sanctum behind it and the Seed Core. The mission beats are the brief's; how each is built,
// every name below the zone titles and all the numbers are suggestions.

const VELTA_TERRAIN: TerrainDef = {
  route: [
    [-600, 0, -90, 150], [-380, 0, -50, 150], [-120, 0, 220, 146], [0, 0, 280, 140],
    [500, 0, 290, 96], [900, -50, 240, 60], [1300, -120, 205, 44], [1700, 80, 200, 40],
    [2100, -40, 210, 36], [2400, 0, 265, 32], [2800, 40, 285, 28], [3200, 60, 275, 28],
    [3500, 0, 310, 26], [3900, -50, 330, 24], [4300, 0, 285, 24], [4600, -90, 225, 22],
    [5000, 70, 220, 22], [5400, -40, 225, 20], [5750, 0, 245, 18], [6000, 0, 375, 14],
    [6430, 0, 430, 12], [6880, 0, 375, 14], [7100, 0, 60, 30], [7200, 0, -80, 120], [7400, 0, -90, 150],
  ],
  pillars: [[-250, 6130, 46, 140], [260, 6170, 42, 125], [-225, 6790, 40, 115], [245, 6760, 42, 130]],
  beside: [
    [200, -1, 30, 80, 0.6], [470, 1, 34, 110, 1], [760, -1, 28, 90, 0.8],
    [1080, 1, 24, 120, 1], [1420, -1, 24, 110, 1], [1800, 1, 26, 130, 1], [2120, -1, 22, 100, 1],
    [2520, 1, 30, 70, 0.4], [2900, -1, 32, 90, 0.7], [3260, 1, 30, 110, 1],
    [3600, -1, 34, 120, 1], [4080, -1, 32, 100, 0.8], [4380, -1, 28, 80, 0.5],
    [4700, 1, 24, 120, 1], [5080, -1, 26, 110, 1], [5460, 1, 26, 130, 1],
  ],
  rim: 240, rimVar: 84, mesa: false, wob: 58, terraces: 3, wallW: [64, 56], floorN: 1.25, pad: false,
  channel: { w: 34, depth: 16 },
};

const TH: EnemyKind = 'sandsting', BW: EnemyKind = 'razorwing', SP: EnemyKind = 'drone', BC: EnemyKind = 'gunship';

export const VELTA: LevelDef = {
  id: 'velta', name: 'VELTA', title: 'SKYROOT PURSUIT', goal: 'DISABLE THE SEED CORE',
  blurb: ['A LIVING CONVOY IS RUNNING FOR THE', 'SEED CORE UNDER THE VELTA CANOPY.', 'RUN IT DOWN AND BREAK THE THORN SPINE.'],
  zones: ['UPPER CANOPY', 'ROOT TUNNELS', 'SPORE FIELD', 'LIVING ARK', 'BIO-SANCTUM', 'SEED CORE'],
  labels: ['CLEAR THE CANOPY PATROL', 'RUN DOWN THE LIVING CONVOY', 'CROSS THE SPORE FIELD', 'BREAK THE ARK DEFENCES', 'DESTROY THE SANCTUM NODES', 'DISABLE THE SEED CORE'],
  // two to four to a group at first, more toward the sanctum
  waves: [
    [{ z: 110, k: [TH, TH, TH] }, { z: 400, k: [SP, SP, SP, SP] }, { z: 690, k: [TH, TH, TH, TH] }],
    [{ z: 1000, k: [BC, BW, BW, BW] }, { z: 1480, k: [BW, BW, SP, SP, SP] }, { z: 1880, k: [BC, TH, TH, TH], shield: 0 }],
    [{ z: 2400, k: [SP, SP, SP, SP, SP], shield: 0 }, { z: 2850, k: [BW, BW, BW, SP, SP] }],
    [{ z: 3400, k: [TH, TH, TH, TH, BW] }, { z: 3900, k: [BC, BW, BW, BW, BW], shield: 0 }],
    [{ z: 4450, k: [SP, SP, SP, SP, TH] }, { z: 4720, k: [BW, BW, BW, TH, TH] }, { z: 4990, k: [SP, SP, SP, SP, SP], shield: 0 }],
  ],
  farWaves: [[0, 780, [BW, BW, SP, SP]], [0, 1220, [TH, TH, TH, TH]], [1, 220, [SP, SP, SP, SP]], [1, 700, [BW, BW, BW, SP, SP]], [1, 1160, [TH, TH, TH, TH], 0],
    [2, 220, [BW, BW, BW, BW]], [2, 700, [BC, TH, TH, TH]], [2, 1160, [SP, SP, SP, TH, TH]]],
  farPickups: [['repair', 0, 1000, 30, 6], ['rapid', 1, 520, -34, 8], ['repair', 2, 900, 32, 4]],
  // the first of the stronger power-ups: wing drones in the tunnels and the shield bubble before the sanctum
  railPickups: [['charge', 1150, -30, 4], ['charge', 3850, 30, 6], ['cannon', 620, 30, 0], ['wing', 1700, -34, 8], ['repair', 2560, 36, 6], ['missile', 3300, -30, 10], ['shield', 4350, 32, 4], ['repairL', 5050, -34, 6], ['bomb', 5540, 30, 4],
    ['pierce', 2000, 30, 6], ['ricochet', 4700, -30, 6]], // 0.25 (W8): and two weapon mods (a suggestion; Koran has none)
  arenaPickups: [['bomb', -110, 100, 6160], ['missile', 115, 100, 6770], ['repairL', -115, 105, 6780]],
  // off the main line: low on the left, inside the hollow stump in the spore field
  hiddenLife: { x: 160, y: 66, z: 3120 },
  rings: [
    { z: 1760, step: 70, at: [[30, 10], [44, -16], [6, -28], [-34, -12], [-46, 16]] },
    { z: 3620, step: 65, at: [[-36, 16], [-50, -10], [-12, -28], [30, -14], [46, 14]] },
  ],
  terrain: VELTA_TERRAIN,
  theme: {
    palette: VELTA_PALETTE,
    ramp: [V.earth0, V.earth1, V.root, V.moss, V.leaf, V.leafHi], style: 1,
    sky: [V.sky1, V.sky2, V.sky3], skyStyle: 1, sun: C.pale, halo: V.leafHi, cloud: C.pale, far: [V.emerald, V.moss],
    light: [0.55, 0.72, -0.32], // high sun through the leaves
    fog: V.sky2, fogStorm: V.violetHi, fogNear: 250, fogFar: 1550,
    liquid: { a: V.water, b: V.sky2, glow: 0.2, w: 34 },
    dust: [V.leafHi, V.moss, V.violetHi, V.violet], weather: 'SPORE HAZE', lightning: false,
    grades: [
      { mul: [0.98, 1.03, 0.98], add: [0, 0.006, 0], sat: 1.06 },       // upper canopy: bright leaf light
      { mul: [0.95, 1.0, 0.94], add: [-0.006, 0, -0.008], sat: 1.08 },  // root tunnels: deep green shade
      { mul: [0.98, 1.0, 1.06], add: [0.004, 0, 0.016], sat: 1.0 },     // spore field: cool and open
      { mul: [1.03, 1.01, 0.95], add: [0.01, 0.004, 0], sat: 1.02 },    // living ark: warm ivory
      { mul: [0.98, 0.94, 1.06], add: [0.012, 0, 0.022], sat: 0.84 },   // bio-sanctum: violet haze
      { mul: [0.96, 1.0, 1.03], add: [0, 0.004, 0.012], sat: 1.08 },    // seed core
    ],
  },
  skins: VERDANT,
  bossName: 'THORN SPINE', bossSub: 'KEEPER OF THE SEED CORE', arena: 'SEED CORE HOLLOW',
  enemyTag: 'SELAEN / ASCENDANCY', villain: 'selaen',
  radio: {
    start: ['SUNLANCE N-01 OVER', 'VELTA. THE CONVOY IS', 'UNDER THE CANOPY.'],
    storm: ['SPORE HAZE IN THE', 'SANCTUM. WATCH THE', 'SCOPE.'],
    taunt: ['YOU CUT YOUR WAY INTO', 'A LIVING WORLD. IT', 'WILL CLOSE OVER YOU.'],
    heavy: ['BLOOM CARRIER. THAT', 'IS THE CONVOY. DO', 'NOT LET IT REACH HOME.'], heavyNote: 'BLOOM CARRIER AHEAD',
    win: ['THE SEED CORE IS', 'DARK. VELTA IS QUIET.'],
  },
  won: 'THE SEED CORE IS DISABLED.', lost: 'SUNLANCE N-01 LOST UNDER THE VELTA CANOPY.',
};

type At = (z: number) => VoxModel;

export class Velta extends Scenery {
  constructor() {
    super();
    const c = this.chunks(), r = this.chunks();
    this.river(VELTA.theme.liquid!, VELTA_TERRAIN.channel!.depth);
    this.now(() => this.forest(c.at));
    this.canopy(c.at);
    this.tunnels(c.at);
    this.sporeField(c.at);
    this.ark(c.at, 3470, 4350, true);
    this.sanctum(c.at);
    this.arena(c.at);
    this.falls(c.at, [[330, -1], [860, 1], [1180, -1], [2460, 1], [2740, -1], [3050, 1], [3600, -1], [4040, -1], [4420, 1], [5800, -1], [6200, 1], [6700, -1]]);
    // the new stretches: the tunnels open into a root hollow, the spore field runs on, and a second Ark lies behind the first
    this.now(() => {
      this.tunnelRun(c.at, ins(0, 60), ins(0, LEN - 40), 90, 1.25);
      for (const [d, off] of [[420, -70], [980, 78]]) this.rootColumn(c.at(ins(0, d)), ins(0, d), off, 196);
      this.sporeRun(c.at, ins(1, 30), ins(1, LEN - 30), 40);
      this.ark(c.at, ins(2, 260), ins(2, 1180), false);
      this.falls(c.at, [[ins(0, 330), 1], [ins(0, 1120), -1], [ins(1, 260), -1], [ins(1, 900), 1], [ins(2, 120), -1], [ins(2, 1340), -1]]);
      this.floor(c.at, r.at);
    });
    c.done(); r.done(true);
    this.now(() => this.lifeTrees(480, far(5820), 118, V.root, [V.leaf, V.leafHi, V.moss])); // 0.23 (G6)
    this.finish();
  }

  // ---- pieces --------------------------------------------------------------------------
  // A tree the size of a tower: buttressed trunk in tapering sections, a crown of leaf slabs,
  // vines hanging from it. Trunks stand well clear of the lane.
  private tree(m: VoxModel, x: number, z: number, r: number, h: number, seed: number, y0 = this.g(x, z) - 6): void {
    let y = y0;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const rr = r * (1 - i * 0.1), sh = h / n, col = i % 2 ? V.earth1 : V.root;
      m.box(x, y + sh / 2, z, rr * 2, sh, rr * 1.3, col, false, false); m.box(x, y + sh / 2, z, rr * 1.3, sh, rr * 2, col, false, false);
      if (rnd(seed + i * 3.1) > 0.4) m.box(x + (rnd(seed + i) - 0.5) * rr, y + sh * 0.5, z - rr * 1.02, rr * 0.9, sh * 0.5, 1.4, V.moss, false, false);
      y += sh;
    }
    for (let k = 0; k < 4; k++) { // buttress roots
      const a = k * 1.5708 + seed, dx = Math.cos(a), dz = Math.sin(a);
      for (let s = 0; s < 4; s++) m.box(x + dx * r * (1.1 + s * 0.5), y0 + (4 - s) * r * 0.42, z + dz * r * (1.1 + s * 0.5), r * 0.7, (4 - s) * r * 0.84, r * 0.7, V.earth1, false, false);
    }
    // boughs and crown
    const cw = r * (5 + rnd(seed + 9) * 3);
    for (let k = 0; k < 4; k++) {
      const a = seed * 3 + k * 1.7, ox = Math.cos(a) * cw * 0.3, oz = Math.sin(a) * cw * 0.3, w = cw * (0.7 + rnd(seed + k * 7) * 0.5);
      m.box(x + ox * 0.5, y - 10 + k * 5, z + oz * 0.5, Math.abs(ox) + r, r * 0.5, Math.abs(oz) + r, V.root, false, false);
      m.box(x + ox, y + k * 13, z + oz, w, 10, w * 0.8, [V.moss, V.leaf, V.emerald, V.leaf][k], false, false);
      m.box(x + ox + w * 0.12, y + k * 13 + 7, z + oz - w * 0.1, w * 0.6, 5, w * 0.5, k % 2 ? V.leafHi : V.leaf, false, false);
      for (let v = 0; v < 2; v++) { const vl = 24 + rnd(seed + k * 11 + v) * 60; m.box(x + ox + (rnd(seed + k + v * 5) - 0.5) * w * 0.9, y + k * 13 - 5 - vl / 2, z + oz - w * 0.38, 1.4, vl, 1.4, V.moss, false, false); }
    }
  }

  // A glowing bulb on a stalk.
  private bulb(m: VoxModel, x: number, z: number, h: number, col: number, y0 = this.g(x, z)): void {
    m.box(x, y0 + h / 2, z, 1.2, h, 1.2, V.moss, false, false);
    m.box(x, y0 + h + 1.6, z, 3.6, 3.6, 3.6, V.emerald, false, false);
    (x + z > 0 ? this.blinkA : this.blinkB).box(x, y0 + h + 1.6, z, 2.6, 2.6, 2.6, col, true, false);
    m.box(x, y0 + h + 1.6, z, 1.6, 1.6, 1.6, col, true, false);
  }

  // Ferns: a fan of leaf blades.
  private fern(m: VoxModel, x: number, z: number, s: number, col: number): void {
    const y = this.g(x, z);
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + x; m.box(x + Math.cos(a) * s * 0.7, y + s * 0.5 + (k % 2) * s * 0.3, z + Math.sin(a) * s * 0.7, s * (k % 2 ? 0.5 : 1.6), s * 0.5, s * (k % 2 ? 1.6 : 0.5), k % 2 ? V.leaf : col, false, false); }
    m.box(x, y + s * 0.7, z, s * 0.6, s * 1.4, s * 0.6, V.leafHi, false, false);
  }

  // A floating landmass: moss on top, earth tapering away beneath, roots trailing, sometimes a
  // waterfall off the edge. It rides slowly up and down.
  private island(x: number, y: number, z: number, r: number, seed: number): void {
    const m = new VoxModel();
    m.box(0, -3, 0, r * 2, 6, r * 1.6, V.moss, false, false); m.box(0, -3, 0, r * 1.6, 6, r * 2, V.moss, false, false);
    m.box(r * 0.2, 1.2, -r * 0.1, r * 1.1, 2.4, r * 0.9, V.leaf, false, false);
    for (let k = 1; k <= 4; k++) { const rr = r * (1 - k * 0.2); m.box((rnd(seed + k) - 0.5) * r * 0.2, -3 - k * r * 0.2, (rnd(seed + k * 2) - 0.5) * r * 0.2, rr * 1.8, r * 0.24, rr * 1.6, k % 2 ? V.earth1 : V.root, false, false); }
    for (let k = 0; k < 5; k++) { const a = seed + k * 1.3, l = r * (0.5 + rnd(seed + k * 5)); m.box(Math.cos(a) * r * 0.5, -r * 0.6 - l / 2, Math.sin(a) * r * 0.5, 1.6, l, 1.6, V.root, false, false); }
    // a small tree and ferns on top
    const tx = -r * 0.3, th = r * 0.9;
    m.box(tx, th / 2, 0, r * 0.14, th, r * 0.14, V.root, false, false);
    m.box(tx, th, 0, r * 0.9, r * 0.3, r * 0.8, V.leaf, false, false); m.box(tx + r * 0.1, th + r * 0.22, 0, r * 0.55, r * 0.2, r * 0.5, V.leafHi, false, false);
    m.box(r * 0.5, 3, r * 0.3, 3, 6, 3, V.emerald, false, false); m.box(r * 0.5, 7, r * 0.3, 2.4, 2.4, 2.4, V.violetHi, true, false);
    if (rnd(seed) > 0.4) { // the water falls a long way and turns to mist
      const l = 70 + rnd(seed + 3) * 60;
      m.box(r * 0.86, -l / 2, -r * 0.2, 5, l, 2, V.water, false, false); m.box(r * 0.86, -l * 0.4, -r * 0.2 - 0.6, 2, l * 0.7, 1.4, C.pale, false, false);
      m.box(r * 0.86, -l - 3, -r * 0.2, 9, 6, 5, C.pale, false, false);
    }
    this.mover(m, x, y, z, 'bob', 0.35 + rnd(seed + 1) * 0.25, 3 + rnd(seed + 2) * 3, seed);
  }

  // A drift of spores: glowing pods that bob together.
  private spores(x: number, y: number, z: number, n: number, spread: number, seed: number): void {
    const m = new VoxModel();
    for (let k = 0; k < n; k++) {
      const px = (rnd(seed + k * 3.3) - 0.5) * spread, py = (rnd(seed + k * 5.1) - 0.5) * spread * 0.7, pz = (rnd(seed + k * 7.7) - 0.5) * spread * 1.6, s = 2.6 + rnd(seed + k) * 3.4;
      m.box(px, py, pz, s, s, s, k % 3 ? V.violetHi : V.leafHi, true, false);
      m.box(px, py, pz, s * 1.5, s * 0.5, s * 0.5, V.violet, false, false); m.box(px, py, pz, s * 0.5, s * 1.5, s * 0.5, V.violet, false, false);
      m.box(px, py - s * 1.4, pz, 0.7, s * 1.6, 0.7, C.pale, false, false);
    }
    this.mover(m, x, y, z, 'bob', 0.5 + rnd(seed) * 0.5, 4 + rnd(seed + 1) * 4, seed * 2, this.glowMat);
  }

  // A root as thick as a house standing in the lane: the only things in Velta's sky that can be hit.
  private rootColumn(m: VoxModel, z: number, off: number, top: number): void {
    const p = routeAt(z), x = p.cx + off, y0 = this.g(x, z) - 4, h = p.floor + top - y0;
    m.box(x, y0 + h / 2, z, 16, h, 11, V.root); m.box(x, y0 + h / 2, z, 11, h, 16, V.root);
    for (let k = 0; k < 5; k++) m.box(x, y0 + h * (0.12 + k * 0.19), z, 17.5, 5, 17.5, k % 2 ? V.moss : V.earth1, false, false);
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + z; m.box(x + Math.cos(a) * 12, y0 + 7, z + Math.sin(a) * 12, 9, 14, 9, V.earth1, false, false); }
    this.blinkA.box(x, y0 + h * 0.5, z - 8.6, 3, 3, 1.4, V.violetHi, true, false); this.blinkB.box(x, y0 + h * 0.31, z - 8.6, 3, 3, 1.4, V.violetHi, true, false);
  }

  // ---- the forest that walls the valley -------------------------------------------------------
  private forest(at: At): void {
    for (let z = -420, i = 0; z < far(7250); z += 96, i++) {
      const side = i % 2 ? 1 : -1, p = routeAt(z), zo = was(z);
      if (side > 0 && ((zo > 3440 && zo < 4380) || (z > ins(2, 230) && z < ins(2, 1210)))) continue; // the Arks lie along that side
      const x = (p.hw > 60 ? this.wallX(z, side, p.floor + 150) : side * 80) + side * (54 + rnd(i * 1.7) * 150);
      this.tree(at(z), x, z, 15 + rnd(i * 2.3) * 16, 250 + rnd(i * 4.1) * 230, i * 1.37);
      if (i % 3 === 0) { const x2 = x + side * (150 + rnd(i) * 100); this.tree(at(z), x2, z + 40, 20 + rnd(i * 5.3) * 14, 330 + rnd(i * 6.1) * 200, i * 2.9); }
    }
  }

  // ---- 1. upper canopy: the ship comes down through the crowns ------------------------------------
  private canopy(at: At): void {
    for (const [z, side, y, w] of [[-10, 1, 330, 120], [120, -1, 300, 140], [250, 1, 280, 110], [380, -1, 262, 130], [520, 1, 236, 120], [660, -1, 214, 130], [800, 1, 196, 110]] as [number, number, number, number][]) {
      const m = at(z), p = routeAt(z), x = p.cx + side * (LANE + 44 + w / 2);
      // a bough reaching in from the forest with a deck of leaves on it
      m.box(x + side * w * 0.9, y - 12, z, w * 2.6, 9, 11, V.root, false, false);
      m.box(x, y, z, w, 8, w * 0.9, V.moss, false, false); m.box(x + side * 8, y + 6, z + 6, w * 0.7, 6, w * 0.6, V.leaf, false, false); m.box(x - side * 4, y + 11, z - 4, w * 0.4, 5, w * 0.36, V.leafHi, false, false);
      for (let k = 0; k < 4; k++) { const l = 30 + rnd(z + k) * 50; m.box(x - side * w * 0.45 + k * side * w * 0.2, y - 4 - l / 2, z - w * 0.4 + k * 9, 1.4, l, 1.4, V.moss, false, false); }
      this.bulb(m, x - side * w * 0.3, z + 10, 8, V.violetHi, y + 4);
    }
    // high roots across the sky: the first sight of the tunnels
    this.arch(at(700), 700, 240, 16, V.root, V.moss); this.arch(at(840), 840, 225, 14, V.root, V.moss);
  }

  // ---- 2. root tunnels -------------------------------------------------------------------------------------
  private tunnels(at: At): void {
    this.tunnelRun(at, 940, 2330, 0, 1);
    for (const [z, off] of [[1240, 72], [1560, -84], [2200, 66]]) this.rootColumn(at(z), z, off, 196);
    // roots along the walls, like pipes
    for (const [z0, z1, side, lift] of [[980, 1500, 1, 40], [1300, 1900, -1, 56], [1760, 2300, 1, 34]]) {
      for (let z = z0, i = 0; z < z1; z += 14, i++) {
        const y = routeAt(z).floor + lift + Math.sin(z / 70) * 9, x = this.wallX(z, side, y + 6) - side * 5;
        at(z).box(x, y, z + 7, 7, 7, 14.6, i % 5 === 2 ? V.earth1 : V.root, false, false);
        if (i % 9 === 4) this.bulb(at(z), x, z + 7, 6, C.teal, y + 3);
      }
    }
  }
  // Arches of root over the lane from z0 to z1 (gap: how much wider apart than in the tunnels proper).
  private tunnelRun(at: At, z0: number, z1: number, i0: number, gap: number): void {
    for (let z = z0, i = i0; z < z1; z += (52 + rnd(i) * 22) * gap, i++) {
      const m = at(z), top = 186 + rnd(i * 3.7) * 40, th = 11 + rnd(i * 2.1) * 9;
      this.arch(m, z, top, th, i % 3 ? V.root : V.earth1, V.moss, 4, th * (0.9 + rnd(i * 9.1) * 0.8), i % 4 === 0 ? V.earth0 : -1);
      const p = routeAt(z), half = p.hw + 16;
      // rootlets and lamps hang where the arch comes down toward the walls
      for (const k of [-0.86, -0.74, 0.74, 0.86]) {
        if (rnd(i * 5 + k * 9) < 0.35) continue;
        const x = p.cx + k * half, yb = this.archY(z, top, th, k), l = 16 + rnd(i + k * 3) * 30;
        m.box(x, yb - l / 2, z, 1.6, l, 1.6, V.earth1, false, false);
        if (rnd(i * 7 + k) > 0.5) (i % 2 ? this.blinkA : this.blinkB).box(x, yb - l - 2, z, 3.2, 3.2, 3.2, i % 3 ? V.violetHi : C.teal, true, false);
      }
      // moss curtains under the crown of every other arch, high over the ship
      if (i % 2 === 0) for (let q = -2; q <= 2; q++) { const l = 6 + rnd(i * 3 + q) * 12; m.box(p.cx + q * 34, this.archY(z, top, th, (q * 34) / half) - l / 2, z, 9, l, 1.2, q % 2 ? V.moss : V.leaf, false, false); }
    }
  }

  // ---- 3. spore field: floating islands ---------------------------------------------------------------------------
  private sporeField(at: At): void {
    const isl: [number, number, number, number][] = [ // z, offset from the middle, height above the floor, radius
      [2420, 236, 96, 36], [2500, -250, 60, 30], [2600, 40, 232, 34], [2690, -228, 150, 40], [2780, 246, 52, 28], [2860, -60, 250, 30],
      [2950, 232, 132, 38], [3040, -246, 84, 34], [3110, 96, 240, 30], [3200, -236, 170, 32], [3290, 240, 70, 30],
    ];
    isl.forEach(([z, off, y, r], i) => { const p = routeAt(z); this.island(p.cx + off, p.floor + y, z, r, i * 3.3 + 1); });
    this.sporeDrift(2380, 3360, 0);
    // the hollow stump that hides the extra life, low on the left
    const hl = VELTA.hiddenLife!, m = at(hl.z), y = this.g(hl.x, hl.z);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; if (k === 6) continue; m.box(hl.x + Math.cos(a) * 21, y + 26 + (k % 3) * 9, hl.z + Math.sin(a) * 21, 15, 62 + (k % 3) * 18, 15, k % 2 ? V.root : V.earth1, false, false); }
    this.bulb(m, hl.x + 6, hl.z + 14, 20, V.violetHi); this.bulb(m, hl.x - 12, hl.z - 30, 12, C.teal);
  }

  private sporeDrift(z0: number, z1: number, i0: number): void {
    for (let z = z0, i = i0; z < z1; z += 44, i++) {
      const p = routeAt(z), side = i % 2 ? 1 : -1, hi = i % 3 === 0;
      this.spores(p.cx + (hi ? (rnd(i) - 0.5) * 200 : side * (LANE + 36 + rnd(i * 2) * 60)), p.floor + (hi ? 210 + rnd(i * 3) * 40 : 36 + rnd(i * 4) * 100), z, 5, 40, i * 1.9 + 4);
    }
  }
  // More of the spore field: islands either side of the lane and over it, and the drifts between them.
  private sporeRun(at: At, z0: number, z1: number, i0: number): void {
    for (let z = z0 + 40, i = i0; z < z1; z += 88, i++) {
      const p = routeAt(z), k = i % 3, off = k === 2 ? (rnd(i * 3.1) - 0.5) * 160 : (k ? 1 : -1) * (228 + rnd(i * 2.3) * 24);
      this.island(p.cx + off, p.floor + (k === 2 ? 226 + rnd(i) * 26 : 52 + rnd(i * 1.7) * 120), z, 28 + rnd(i * 5.9) * 12, i * 3.3 + 1);
    }
    this.sporeDrift(z0, z1, i0);
    void at;
  }

  // ---- 4. the Living Ark: a grown vessel the size of a hill, lying along the left of the valley ----
  private ark(at: At, z0: number, z1: number, guns: boolean): void {
    for (let z = z0, i = 0; z < z1; z += 40, i++) {
      const m = at(z), p = routeAt(z), k = (z - z0) / (z1 - z0), swell = Math.sin(k * Math.PI), r = 70 + swell * 66, x = p.cx + LANE + 60 + r * 0.82, y = p.floor - 10;
      const plate = i % 2 ? C.pale : V.leafHi;
      // the hull in section: wide belly, shoulders, a ridge along the back
      m.box(x, y + r * 0.42, z + 20, r * 1.9, r * 0.84, 40.6, plate, false, false);
      m.box(x + r * 0.08, y + r * 1.02, z + 20, r * 1.5, r * 0.5, 40.6, i % 2 ? V.leafHi : C.pale, false, false);
      m.box(x + r * 0.16, y + r * 1.4, z + 20, r * 0.9, r * 0.36, 40.6, V.leaf, false, false);
      m.box(x + r * 0.2, y + r * 1.66, z + 20, r * 0.3, r * 0.3, 40.6, V.emerald, false, false);
      // seams, and a row of lit ports along its flank
      m.box(x - r * 0.95 - 0.6, y + r * 0.46, z + 1.5, 1.6, r * 0.8, 3, V.emerald, false, false);
      m.box(x - r * 0.95 - 0.8, y + r * 0.56, z + 20, 1.4, 5, 16, V.violet, false, false);
      (i % 2 ? this.blinkA : this.blinkB).box(x - r * 0.95 - 1.2, y + r * 0.56, z + 20, 1.4, 3, 9, V.violetHi, true, false);
      if (i % 3 === 1) { // a rib over the lane to the far wall, and a sail on the back
        this.arch(m, z + 20, 196 + swell * 34, 10, C.pale, V.leafHi, 4, 8, V.emerald);
        m.box(x + r * 0.2, y + r * 1.8 + 26, z + 20, 4, 52, 30, V.leaf, false, false); m.box(x + r * 0.2, y + r * 1.8 + 58, z + 14, 3, 20, 16, V.leafHi, false, false);
      }
      if (i % 4 === 2) for (let q = 0; q < 3; q++) this.bulb(m, x - r * 0.95 - 8 - q * 9, z + 8 + q * 9, 10 + q * 5, V.violetHi);
    }
    // prow and stern taper to thorns
    for (const [z, s] of [[z0, -1], [z1, 1]] as [number, number][]) for (let q = 1; q <= 4; q++) {
      const p = routeAt(z), r = 70 * (1 - q * 0.2), x = p.cx + LANE + 60 + 58;
      at(z).box(x, p.floor - 10 + 30 + q * 6, z + s * q * 26, r * 1.9, r * 0.9, 26.6, q % 2 ? C.pale : V.leafHi, false, false);
    }
    // its guns stand out from the hull on stalks, beside the lane
    if (guns) { this.gun(at(3780), 3780, 1, 3, 64, V.emerald, C.pale); this.gun(at(4160), 4160, 1, 3, 52, V.emerald, C.pale); }
  }

  // ---- 5. bio-sanctum: a rib cage of ivory, hung with lamps, thick with spores -----------------------------------------
  private sanctum(at: At): void {
    for (let z = 4480, i = 0; z < 5760; z += 44, i++) {
      const m = at(z), top = 184 + Math.sin(i * 0.7) * 18;
      this.arch(m, z, top, 9, i % 2 ? C.pale : V.leafHi, i % 3 === 0 ? V.violet : -1, 4, 10, V.emerald);
      const p = routeAt(z), half = p.hw + 16;
      for (const k of [-0.8, 0.8]) {
        const x = p.cx + k * half, yb = this.archY(z, top, 9, k);
        if (i % 2 === 0) { m.box(x, yb - 9, z, 1.2, 18, 1.2, V.emerald, false, false); (i % 4 ? this.blinkA : this.blinkB).box(x, yb - 20, z, 4, 4, 4, V.violetHi, true, false); m.box(x, yb - 20, z, 2.6, 5.4, 2.6, V.violet, false, false); }
      }
      // a spine along the roof joins the ribs
      m.box(p.cx, this.archY(z, top, 9, 0) + 12, z + 22, 12, 7, 44.6, i % 2 ? V.emerald : V.moss, false, false);
      if (i % 3 === 1) this.spores(p.cx + (i % 2 ? 1 : -1) * (LANE + 30), p.floor + 60 + rnd(i) * 70, z, 4, 34, i * 2.7);
    }
    // the defence nodes, and three thorn stalks grown up into the lane
    this.gun(at(4900), 4900, -1, 4, 58, V.emerald, C.pale); this.gun(at(5350), 5350, 1, 4, 58, V.emerald, C.pale);
    for (const [z, off] of [[4640, -46], [5140, 52], [5460, -40]]) this.rootColumn(at(z), z, off, 178);
  }

  // ---- 6. the hollow where the Seed Core lies ---------------------------------------------------------------
  private arena(at: At): void {
    // thorns as tall as towers ring it, curving in
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * 6.283 + 0.22, x = Math.cos(a) * 372 * ARENA_K, z = 6430 + Math.sin(a) * 520;
      if (z < 5900 && Math.abs(x) < 200 * ARENA_K) continue;
      const m = at(z), y = this.g(x, z) - 6, h = 150 + rnd(k) * 90;
      for (let s = 0; s < 7; s++) {
        const q = s / 7, w = 26 * (1 - q * 0.8), lean = q * q * 46;
        m.box(x - Math.cos(a) * lean, y + h * (q + 0.07), z - Math.sin(a) * lean * 1.3, w, h / 7 + 1, w, s % 2 ? V.emerald : V.moss, false, false);
      }
      (k % 2 ? this.blinkA : this.blinkB).box(x - Math.cos(a) * 46, y + h + 6, z - Math.sin(a) * 60, 5, 5, 5, V.violetHi, true, false);
    }
    // petals laid out round the core, and bulbs between them
    const m = at(6430);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.283, x = Math.cos(a) * 120 * ARENA_K, z = 6430 + Math.sin(a) * 120, y = this.g(x, z);
      m.box(x, y + 1.4, z, 46, 2.8, 30, k % 2 ? C.pale : V.leafHi, false, false); m.box(x, y + 3.2, z, 30, 1.6, 16, V.violet, false, false);
      this.bulb(m, Math.cos(a + 0.3) * 170 * ARENA_K, 6430 + Math.sin(a + 0.3) * 170, 12 + (k % 3) * 6, k % 2 ? V.violetHi : C.teal);
    }
    for (const [x0, z] of [[-70, 6010], [70, 6010], [-300, 6400], [300, 6460]]) { const x = x0 * (z > 6100 ? ARENA_K : 1); this.fern(m, x, z, 9, V.emerald); this.bulb(m, x + 12, z + 6, 18, V.violetHi); }
  }

  // ---- waterfalls down the valley walls -----------------------------------------------------------------------
  private falls(at: At, list: number[][]): void {
    for (const [z, side] of list) {
      const m = at(z), p = routeAt(z), xt = this.wallX(z, side, 200), top = this.g(xt + side * 8, z), xb = this.wallX(z, side, p.floor + 30), w = 16 + rnd(z) * 12, steps = 6;
      for (let s = 0; s < steps; s++) {
        const q0 = s / steps, x = xb + (xt - xb) * q0 - side * 3, ya = p.floor + (top - p.floor) * q0, yb = p.floor + (top - p.floor) * (q0 + 1 / steps);
        m.box(x, (ya + yb) / 2, z, 3, yb - ya + 2, w, V.water, false, false);
        (s % 2 ? this.blinkA : this.blinkB).box(x - side * 1.2, (ya + yb) / 2, z + (s % 3 - 1) * w * 0.2, 1.4, (yb - ya) * 0.7, w * 0.3, C.pale, true, false);
      }
      m.box(xb - side * 8, p.floor + 5, z, 22, 10, w + 12, C.pale, false, false); m.box(xb - side * 20, p.floor + 3, z, 14, 6, w + 4, V.sky2, false, false);
    }
  }

  // ---- the valley floor ----------------------------------------------------------------------------------------
  private floor(at: At, rock: At): void {
    for (let z = 60, i = 0; z < far(5790); z += 9, i++) {
      const p = routeAt(z), u = rnd(i * 7.13 + 1), v = rnd(i * 3.71 + 5), x = p.cx + (u * 2 - 1) * (p.hw - 14);
      if (Math.abs(x - riverX(z)) < 52) { // on the banks: reeds and lilies
        if (i % 5 === 0) { const rx = riverX(z) + (i % 10 ? 1 : -1) * (40 + v * 10), y = this.g(rx, z); at(z).box(rx, y + 5, z, 1.2, 10, 1.2, V.leaf, false, false); at(z).box(rx, y + 10.6, z, 1.8, 3, 1.8, i % 3 ? V.root : C.pale, false, false); }
        continue;
      }
      const s = 2.4 + v * v * 7, y = this.g(x, z);
      if (i % 4 === 0) { rock(z).box(x, y + s * 0.25, z, s * 1.4, s * 0.8, s * 1.1, 0, false, false); if (v > 0.5) at(z).box(x, y + s * 0.7, z, s * 1.1, 1.2, s * 0.9, V.moss, false, false); }
      else if (i % 4 === 1) this.fern(at(z), x, z, 2.5 + v * 4, i % 8 === 1 ? V.emerald : V.moss);
      else if (i % 16 === 2) this.bulb(at(z), x, z, 7 + v * 12, i % 32 === 2 ? C.teal : V.violetHi);
      else if (i % 16 === 10 && Math.abs(x - p.cx) > 60) { // a fallen log
        at(z).box(x, y + 3.4, z, 30 + v * 20, 6.8, 6.8, V.root, false, false); at(z).box(x, y + 7.2, z, 16, 1.4, 5, V.moss, false, false);
      }
    }
  }
}
