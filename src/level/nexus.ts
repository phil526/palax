import type * as THREE from 'three';
import { C, N, NEXUS_PALETTE } from '../palette';
import { LEGION } from '../entities/factions';
import { VoxModel } from '../render/voxel';
import type { EnemyKind, LevelDef } from './level';
import { Scenery, riverX, rnd, routeAt, was } from './scene';
import { ARENA_K, LEN, far, ins } from './far';
import { LANE, TerrainDef, routeAt as routeNow } from './terrain';

// Nexus: Ringfall Assault. The capital's orbital ring, with the planet turning below: through the
// defence ring's guns, down a corridor still full of civilian traffic, under the ring spine the
// Legion has taken, through the dockyards and between the towers of the capital to the arena
// where the Obsidian Dreadnought waits. The beats are the brief's; the rest is suggestion.

const NEXUS_TERRAIN: TerrainDef = {
  route: [
    [-600, 0, -90, 150], [-380, 0, -50, 150], [-120, 0, 220, 146], [0, 0, 280, 140],
    [500, 0, 280, 100], [900, -40, 245, 64], [1300, -90, 218, 50], [1700, 40, 212, 44],
    [2100, 90, 212, 40], [2400, 30, 222, 36], [2800, 0, 206, 32], [3200, -40, 216, 30],
    [3500, -60, 300, 28], [3900, 0, 320, 26], [4300, 50, 282, 24], [4600, 60, 226, 22],
    [5000, -50, 222, 22], [5400, 30, 226, 20], [5750, 0, 245, 18], [6000, 0, 375, 14],
    [6430, 0, 430, 12], [6880, 0, 375, 14], [7100, 0, 60, 30], [7200, 0, -80, 120], [7400, 0, -90, 150],
  ],
  pillars: [[-250, 6130, 40, 150], [260, 6170, 38, 135], [-225, 6790, 36, 120], [245, 6760, 38, 140]],
  beside: [],
  rim: 226, rimVar: 16, mesa: false, wob: 5, terraces: 2, wallW: [26, 10], floorN: 0.16, pad: false,
  blocks: { size: 60, h: 22 },
};

const DT: EnemyKind = 'sandsting', RZ: EnemyKind = 'razorwing', SE: EnemyKind = 'drone', SK: EnemyKind = 'skiff', BU: EnemyKind = 'gunship', SC: EnemyKind = 'scythe', PH: EnemyKind = 'phase';

export const NEXUS: LevelDef = {
  id: 'nexus', name: 'NEXUS', title: 'RINGFALL ASSAULT', goal: 'DESTROY THE DREADNOUGHT',
  blurb: ['THE LEGION HAS A DREADNOUGHT OVER', 'THE CAPITAL RING. HOLD THE RING AND', 'BREAK THE FLAGSHIP BEFORE IT FIRES.'],
  zones: ['DEFENCE RING', 'TRAFFIC CORRIDOR', 'RING SPINE', 'DOCKYARD DISTRICT', 'CAPITAL SKYBRIDGES', 'COMMAND ARENA'],
  labels: ['BREAK THROUGH THE DEFENCE RING', 'CLEAR THE TRAFFIC CORRIDOR', 'RETAKE THE RING SPINE', 'DESTROY THE DOCKYARD GUNSHIPS', 'CHASE THEM THROUGH THE SKYLINE', 'DESTROY THE DREADNOUGHT'],
  waves: [
    [{ z: 110, k: [DT, DT, DT] }, { z: 400, k: [SE, SE, SE, SE] }, { z: 690, k: [RZ, RZ, RZ, RZ] }],
    [{ z: 1000, k: [RZ, RZ, RZ, RZ] }, { z: 1450, k: [SE, SE, SE, SE, SE], shield: 0 }, { z: 1880, k: [SC, DT, DT, DT] }],
    [{ z: 2400, k: [SK, SK, RZ, RZ, RZ] }, { z: 2850, k: [SC, SC, SE, SE, SE] }],
    [{ z: 3400, k: [BU, DT, DT, DT, DT], shield: 0 }, { z: 3900, k: [BU, RZ, RZ, RZ] }],
    [{ z: 4450, k: [PH, RZ, RZ, RZ] }, { z: 4720, k: [SC, SE, SE, SE, SE] }, { z: 4990, k: [PH, DT, DT, DT] }],
  ],
  farWaves: [[0, 780, [SE, SE, SE, SE]], [0, 1220, [SC, RZ, RZ, RZ]], [1, 220, [DT, DT, DT, DT]], [1, 700, [SK, SK, SE, SE, SE]], [1, 1160, [SC, SC, RZ, RZ]],
    [2, 220, [RZ, RZ, RZ, RZ]], [2, 700, [SE, SE, SE, SE, SE], 0], [2, 1160, [SC, DT, DT, DT]]],
  farPickups: [['charge', 2, 1460, 32, 6], ['repair', 0, 1000, 30, 6], ['missile', 1, 520, -34, 8], ['repair', 2, 900, 32, 4]],
  railPickups: [['charge', 950, -32, 4], ['cannon', 620, 30, 0], ['wing', 1300, -34, 6], ['repair', 2200, 36, 6], ['rapid', 2900, -30, 8], ['missile', 3550, 32, 8], ['overdrive', 4250, -32, 4], ['repairL', 4900, 34, 6], ['shield', 5300, -30, 4], ['bomb', 5560, 30, 4],
    ['explosive', 1750, 32, 6], ['ricochet', 3900, 30, 6]], // 0.25 (W8): and two weapon mods (a suggestion; Koran has none)
  arenaPickups: [['bomb', -110, 100, 6160], ['missile', 115, 100, 6770], ['repairL', -115, 105, 6780]],
  // off the main line: low on the left in the dockyard, under the hull in the second cradle
  hiddenLife: { x: 96, y: 58, z: 3960 },
  rings: [
    { z: 1640, step: 66, at: [[34, 12], [48, -12], [10, -28], [-30, -14], [-46, 14]] },
    { z: 3060, step: 62, at: [[-38, -12], [-48, 14], [-10, 30], [32, 14], [46, -12]] },
  ],
  terrain: NEXUS_TERRAIN,
  theme: {
    palette: NEXUS_PALETTE,
    ramp: [N.hull0, N.hull1, N.hull2, N.hull3, C.cyan, C.amber], style: 3,
    sky: [N.sky1, N.sky2, N.sky3], skyStyle: 3, sun: C.pale, halo: N.sky3, cloud: N.hullHi, far: [N.hull1, N.violetDeep],
    light: [0.5, 0.62, -0.6], // hard sunlight from behind the left shoulder: no air to soften it
    fog: N.sky1, fogStorm: N.violetDeep, fogNear: 420, fogFar: 2100,
    dust: [N.hullHi, N.hull3, C.orange, N.violetHi], weather: 'BATTLE SMOKE', lightning: false, stormDepth: 0,
    grades: [
      { mul: [0.97, 1.0, 1.06], add: [0, 0.002, 0.012], sat: 1.04 },    // defence ring: cold starlight
      { mul: [1.0, 1.0, 1.04], add: [0.004, 0.002, 0.01], sat: 1.1 },   // traffic corridor: neon
      { mul: [1.05, 0.96, 0.98], add: [0.01, 0, 0.004], sat: 1.04 },    // ring spine: Legion red
      { mul: [1.03, 1.0, 0.94], add: [0.008, 0.004, 0], sat: 1.0 },     // dockyard: sodium lamps
      { mul: [1.0, 0.97, 1.08], add: [0.006, 0, 0.02], sat: 1.06 },     // capital skyline: violet dusk
      { mul: [1.04, 0.95, 1.0], add: [0.008, -0.004, 0.006], sat: 1.08 }, // command arena
    ],
  },
  skins: LEGION,
  bossName: 'OBSIDIAN DREADNOUGHT', bossSub: 'LEGION FLAGSHIP', arena: 'COMMAND ARENA',
  enemyTag: 'VORAX / THE LEGION', villain: 'vorax',
  radio: {
    start: ['SUNLANCE N-01 ON THE', 'NEXUS RING. THE GUNS', 'AHEAD ARE THEIRS NOW.'],
    storm: ['THE CAPITAL. MIND', 'THE BRIDGES AND', 'WATCH THE TOWERS.'],
    taunt: ['YOUR CAPITAL IS', 'UNDER MY GUNS. WATCH', 'IT BURN FROM THERE.'],
    heavy: ['LEGION BULWARK OVER', 'THE DOCKS. BREAK IT', 'BEFORE IT UNLOADS.'], heavyNote: 'LEGION BULWARK AHEAD',
    win: ['THE FLAGSHIP IS', 'DOWN. NEXUS HOLDS.'],
  },
  won: 'THE DREADNOUGHT IS BROKEN.', lost: 'SUNLANCE N-01 LOST OVER THE NEXUS RING.',
};

type At = (z: number) => VoxModel;

export class Nexus extends Scenery {
  private traffic: THREE.Mesh[] = [];

  constructor() {
    super();
    const c = this.chunks();
    this.now(() => { this.city(c.at); this.deck(c.at); });
    this.defence(c.at);
    this.corridor(c.at);
    this.spine(c.at);
    this.docks(c.at);
    this.skyline(c.at);
    this.arena(c.at);
    // the new stretches: the corridor runs on through the trade quarter, the spine through its
    // outer ring, and the dockyard has a second basin
    this.now(() => {
      const at = c.at;
      this.corridorRun(at, ins(0, 40), ins(0, LEN - 40), 15);
      this.spineRun(at, ins(1, 40), ins(1, LEN - 20), 1);
      for (const [d, off, h] of [[240, 196, 42], [760, -190, 44], [1260, 190, 40]]) this.standard(at(ins(1, d)), routeAt(ins(1, d)).cx + off, ins(1, d), h);
      for (const [d, side, len] of [[220, -1, 150], [520, 1, 170], [860, -1, 160], [1200, 1, 140]] as [number, number, number][]) this.hull(at(ins(2, d)), ins(2, d), side, len);
      this.dockRun(at, ins(2, 40), ins(2, LEN - 40));
    });
    c.done();
    this.now(() => this.lifeTraffic(1000, far(5820), [N.hull2, N.hull3, N.hullHi], [C.red, C.pale])); // 0.23 (G6)
    this.finish();
  }

  animate(t: number): void {
    super.animate(t);
    for (const m of this.traffic ?? []) { const u = m.userData; m.position.z = u.z0 + ((((t * u.v + u.ph) % u.span) + u.span) % u.span); m.position.x = routeNow(m.position.z).cx + u.off; } // each follows the bends of the route
  }

  // ---- pieces --------------------------------------------------------------------------------------
  // A tower block with rows of lit windows on the face toward the lane and a lamp on its mast.
  private block(m: VoxModel, x: number, z: number, w: number, d: number, h: number, side: number, seed: number, y = this.g(x, z) - 4): void {
    const col = [N.hull1, N.hull2, N.hull0, N.hull3][Math.floor(rnd(seed) * 4)], lit = [C.cyan, C.amber, N.violetHi, C.pale][Math.floor(rnd(seed + 1) * 4)];
    m.box(x, y + h / 2, z, w, h, d, col, false, false);
    m.box(x, y + h + 2, z, w * 0.7, 4, d * 0.7, N.hull2, false, false);
    for (let k = 0, yy = y + 10; yy < y + h - 6; yy += 9 + rnd(seed + k) * 9, k++) {
      if (rnd(seed + k * 3.3) < 0.3) continue;
      const ww = w * (0.3 + rnd(seed + k * 1.7) * 0.6);
      m.box(x - side * (w / 2 + 0.4), yy, z + (rnd(seed + k * 2.1) - 0.5) * d * 0.3, 1, 2.2, d * 0.7, lit, true, false); // toward the lane
      m.box(x + (rnd(seed + k * 5.1) - 0.5) * (w - ww), yy, z - d / 2 - 0.4, ww, 2.2, 1, lit, true, false);                // toward the pilot
    }
    if (h > 90) { m.box(x, y + h + 14, z, 1.6, 22, 1.6, C.steel, false, false); (seed % 2 < 1 ? this.blinkA : this.blinkB).box(x, y + h + 26, z, 3, 3, 3, C.red, true, false); }
  }

  // A sign on a wall: a lit panel.
  private sign(m: VoxModel, z: number, side: number, lift: number, w: number, h: number, col: number): void {
    const p = routeAt(z), x = this.wallX(z, side, p.floor + lift) - side * 2;
    m.box(x, p.floor + lift, z, 1.4, h + 3, w + 3, N.hull0, false, false);
    (z % 300 < 150 ? this.blinkA : this.blinkB).box(x - side * 1, p.floor + lift, z, 1, h, w, col, true, false);
    m.box(x - side * 1, p.floor + lift, z, 1, h * 0.3, w * 0.8, C.pale, true, false);
  }

  // A line of craft following one another along the corridor.
  private lane(off: number, y: number, z0: number, span: number, n: number, v: number, seed: number): void {
    for (let i = 0; i < n; i++) {
      const m = new VoxModel(), kind = Math.floor(rnd(seed + i * 3) * 3), col = [N.hullHi, C.steel, N.hull3][kind], s = 1 + rnd(seed + i) * 0.8, dir = v > 0 ? 1 : -1;
      if (kind === 0) { m.box(0, 0, 0, 5 * s, 3 * s, 12 * s, col, false, false); m.box(0, 1.8 * s, -1 * s, 3 * s, 1.6 * s, 5 * s, C.cyan, true, false); }
      else if (kind === 1) { m.box(0, 0, 0, 7 * s, 6 * s, 22 * s, col, false, false); m.box(0, 0, 0, 7.6 * s, 1.4 * s, 16 * s, C.amber, true, false); }
      else { m.box(0, 0, 0, 9 * s, 2.4 * s, 9 * s, col, false, false); m.box(0, 1.6 * s, 0, 4 * s, 1.6 * s, 4 * s, N.violetHi, true, false); }
      m.box(0, 0, -dir * (kind === 1 ? 11.4 : 6.2) * s, 3 * s, 1.6 * s, 0.8, dir > 0 ? C.orange : C.pale, true, false); // tail lamps, or head lamps coming the other way
      const zc = z0 + span / 2, mesh = this.mover(m, routeAt(zc).cx + off, routeAt(zc).floor + y, z0, 'bob', 0.8, 1.2, i + seed);
      mesh.userData = { z0: this.Z(z0), span, v, off, ph: (i / n) * span + rnd(seed + i * 9) * 30 };
      this.traffic.push(mesh);
    }
  }

  // A Legion standard, as on Draxis.
  private standard(m: VoxModel, x: number, z: number, h: number, y = this.g(x, z)): void {
    m.box(x, y + h / 2, z, 1.6, h, 1.6, C.graphite, false, false); m.box(x + 5, y + h - 1, z, 12, 1.2, 1.2, C.graphite, false, false);
    m.box(x + 5.5, y + h - 11, z, 10, 19, 0.8, C.darkred, false, false);
    for (let k = 0; k < 4; k++) { m.box(x + 5.5 - k * 1.2 - 0.6, y + h - 7 - k * 1.6, z, 1.3, 1.6, 1.3, C.pale, false, false); m.box(x + 5.5 + k * 1.2 + 0.6, y + h - 7 - k * 1.6, z, 1.3, 1.6, 1.3, C.pale, false, false); }
  }

  // ---- the city on the ring, either side of the route the whole way ----------------------------------------
  private city(at: At): void {
    for (let z = -400, i = 0; z < far(7250); z += 74, i++) {
      for (const side of [-1, 1]) {
        const p = routeAt(z), seed = i * 2.3 + side;
        if (rnd(seed) < 0.25) continue;
        const x = (p.hw > 60 ? this.wallX(z, side, 200) : side * 80) + side * (46 + rnd(seed + 2) * 130);
        const zo = was(z), tall = zo > 4450 && zo < 5800 ? 1.7 : 1;
        this.block(at(z), x, z, 30 + rnd(seed + 3) * 26, 30 + rnd(seed + 4) * 30, (50 + rnd(seed + 5) * 130) * tall, side, seed);
      }
    }
  }

  // ---- the deck under the ship: guide lights down the middle, hatches, pipes ----------------------------------
  private deck(at: At): void {
    for (let z = 380, i = 0; z < far(5780); z += 12, i++) {
      const m = at(z), p = routeAt(z), y = this.g(p.cx, z);
      if (i % 2 === 0) m.box(p.cx, y + 0.5, z, 2.4, 1, 6, i % 8 === 0 ? C.amber : C.cyan, true, false);
      for (const s of [-1, 1]) if (i % 4 === 1) m.box(p.cx + s * (LANE - 8), this.g(p.cx + s * (LANE - 8), z) + 0.5, z, 1.6, 1, 8, N.violetHi, true, false);
      if (i % 9 === 3) { const x = p.cx + (rnd(i) - 0.5) * 2 * (p.hw - 30); m.box(x, this.g(x, z) + 1.2, z, 12 + rnd(i * 3) * 10, 2.4, 10 + rnd(i * 5) * 8, i % 2 ? N.hull2 : N.hull3, false, false); }
      if (i % 30 === 7) { const s = i % 60 === 7 ? 1 : -1, x = p.cx + s * (LANE + 20); m.box(x, this.g(x, z) + 7, z, 2, 14, 2, C.steel, false, false); (i % 4 < 2 ? this.blinkA : this.blinkB).box(x, this.g(x, z) + 15.5, z, 3, 3, 3, C.cyan, true, false); }
    }
  }

  // ---- 1. the orbital defence ring: gun platforms and great hoops across the route -------------------------------
  private hoop(m: VoxModel, z: number, lift: number, col: number, lamp: number): void {
    const p = routeAt(z), yt = p.floor + lift, xl = this.wallX(z, 1, p.floor + 40) + 6, xr = this.wallX(z, -1, p.floor + 40) - 6;
    m.box((xl + xr) / 2, yt, z, xl - xr + 16, 12, 14, col, false, false); m.box((xl + xr) / 2, yt - 7, z, xl - xr - 20, 2, 16, N.hull0, false, false);
    for (const [x, s] of [[xl, 1], [xr, -1]] as [number, number][]) { m.box(x + s * 2, (p.floor + yt) / 2, z, 12, yt - p.floor, 14, col, false, false); m.box(x - s * 4.4, (p.floor + yt) / 2, z, 1, yt - p.floor - 20, 4, lamp, true, false); }
    for (let x = xr + 24, k = 0; x < xl - 12; x += 30, k++) (k % 2 ? this.blinkA : this.blinkB).box(x, yt - 8.4, z, 10, 1.6, 3, lamp, true, false);
  }
  private defence(at: At): void {
    for (const [z, lift] of [[260, 230], [520, 218], [800, 212]]) this.hoop(at(z), z, lift, N.hull2, C.cyan);
    this.gun(at(560), 560, -1, 0, 62, N.hull2, N.hull3); this.gun(at(780), 780, 1, 0, 58, N.hull2, N.hull3);
    for (const [z, side] of [[180, 1], [420, -1], [660, 1]] as [number, number][]) { // defence satellites: a dish on a mast
      const p = routeAt(z), x = p.cx + side * (LANE + 70), y = this.g(x, z), m = at(z);
      m.box(x, y + 20, z, 4, 40, 4, C.steel, false, false); m.box(x, y + 4, z, 16, 8, 16, N.hull2, false, false);
      const d = new VoxModel(); d.box(0, 0, 0, 22, 14, 3, N.hull3, false, false); d.box(0, 0, -2, 16, 9, 1.4, N.hullHi, false, false); d.box(0, 0, -6, 1.4, 1.4, 8, C.cyan, true, false);
      this.mover(d, x, y + 46, z, 'turn', 0.5, 0, z);
    }
  }

  // ---- 2. traffic corridor: lines of civilian craft, signs, walkways -----------------------------------------------
  private corridor(at: At): void {
    const L = 1500 + LEN; // the lines of traffic run on through the new stretch
    this.lane(LANE + 46, 60, 900, L, 17, 60, 1); this.lane(-(LANE + 50), 96, 900, L, 17, -70, 2);
    this.lane(LANE + 80, 130, 900, L, 13, 90, 3); this.lane(-(LANE + 84), 40, 900, L, 15, -50, 4);
    this.lane(40, 196, 900, L, 13, 80, 5); this.lane(-50, 214, 900, L, 13, -64, 6);
    this.corridorRun(at, 960, 2330, 0);
  }
  private corridorRun(at: At, z0: number, z1: number, i0: number): void {
    for (let z = z0, i = i0; z < z1; z += 96, i++) {
      this.sign(at(z), z, i % 2 ? 1 : -1, 60 + (i % 3) * 30, 30 + (i % 4) * 8, 12 + (i % 2) * 8, [C.cyan, N.violetHi, C.amber, C.red][i % 4]);
      if (i % 2 === 0) this.span(at(z + 40), z + 40, 168 + (i % 3) * 16, 5, 12, N.hull2, N.hull3, i % 4 ? C.cyan : N.violetHi);
    }
  }

  // ---- 3. the ring spine: one great beam overhead, ribs down to the walls, and the Legion's colours on it --------
  private spine(at: At): void {
    this.spineRun(at, 2370, 3340, 0);
    this.gun(at(2640), 2640, 1, 2, 60, N.hull2, C.graphite); this.gun(at(3080), 3080, -1, 2, 60, N.hull2, C.graphite);
    for (const [z, off, h] of [[2460, -196, 42], [2760, 190, 44], [2980, -186, 40], [3240, 192, 44]]) this.standard(at(z), routeAt(z).cx + off, z, h);
  }
  private spineRun(at: At, z0: number, z1: number, i0: number): void {
    for (let z = z0, i = i0; z < z1; z += 40, i++) {
      const m = at(z), p = routeAt(z), yt = p.floor + 218;
      m.box(p.cx, yt, z + 20, 44, 16, 40.6, i % 2 ? N.hull1 : N.hull2, false, false); m.box(p.cx, yt - 9, z + 20, 14, 2, 40.6, N.hull0, false, false);
      (i % 2 ? this.blinkA : this.blinkB).box(p.cx, yt - 10.4, z + 20, 4, 1.4, 16, C.red, true, false);
      if (i % 3 === 0) this.arch(m, z, 206, 10, N.hull2, N.hull3, 6, 12, i % 2 ? C.red : -1);
      if (i % 6 === 2) m.box(p.cx, yt - 22, z + 20, 9, 24, 0.8, C.darkred, false, false); // a banner hung from the beam
    }
  }

  // ---- 4. dockyard: hulls in their cradles, gantry cranes, stacks of containers -------------------------------------
  private docks(at: At): void {
    for (const [z, side, len] of [[3560, 1, 150], [3960, 1, 170], [3760, -1, 160], [4180, -1, 140]] as [number, number, number][]) this.hull(at(z), z, side, len);
    this.dockRun(at, 3460, 4400);
  }
  // A hull under construction in its cradle, with a gantry crane astride it.
  private hull(m: VoxModel, z: number, side: number, len: number): void {
    {
      const p = routeAt(z), x = p.cx + side * (LANE + 82), y = this.g(x, z) + 38;
      // a hull under construction: frames at the bow, plated toward the stern
      for (let k = 0; k < len; k += 14) {
        const q = k / len, w = 44 * Math.sin(Math.PI * (0.15 + q * 0.75));
        if (q < 0.4) { for (const s of [-1, 1]) m.box(x + s * w / 2, y + 12, z - len / 2 + k, 2, 24, 2, N.hull3, false, false); m.box(x, y, z - len / 2 + k, w, 2, 2, N.hull3, false, false); m.box(x, y + 24, z - len / 2 + k, w, 2, 2, N.hull3, false, false); }
        else { m.box(x, y + 12, z - len / 2 + k + 7, w, 24, 14.4, k % 28 ? N.hull2 : N.hull1, false, false); m.box(x - side * (w / 2 + 0.4), y + 14, z - len / 2 + k + 7, 1, 2, 8, C.amber, true, false); }
      }
      for (const dz of [-len * 0.3, len * 0.3]) for (const s of [-1, 1]) m.box(x + s * 16, y - 19, z + dz, 5, 38, 5, C.graphite, false, false); // the cradle
      // a gantry crane astride it
      for (const s of [-1, 1]) m.box(x + s * 34, y + 28, z, 4, 94, 6, C.amber, false, false);
      m.box(x, y + 76, z, 74, 6, 8, C.amber, false, false); m.box(x - side * 12, y + 62, z, 2, 24, 2, C.steel, false, false); m.box(x - side * 12, y + 48, z, 8, 5, 8, N.hull3, false, false);
      (side > 0 ? this.blinkA : this.blinkB).box(x, y + 81, z, 3, 3, 3, C.red, true, false);
    }
  }
  private dockRun(at: At, z0: number, z1: number): void {
    for (let z = z0, i = 0; z < z1; z += 52, i++) { // containers stacked along the foot of the walls
      const side = i % 2 ? 1 : -1, p = routeAt(z), x = this.wallX(z, side, p.floor + 30) - side * 16, y = this.g(x, z), m = at(z);
      for (let k = 0; k < 1 + (i % 3); k++) m.box(x + (k % 2) * 3, y + 5 + k * 10, z, 12, 10, 28, [C.orange, N.hull3, C.blue, C.darkred, C.teal][(i + k) % 5], false, false);
    }
    for (let z = z0 + 20, i = 0; z < z1; z += 150, i++) this.span(at(z), z, 186 + (i % 2) * 16, 6, 8, C.amber, N.hull3, C.amber);
  }

  // ---- 5. capital skybridges: the tallest towers, and bridges between them over the ship ---------------------------
  private skyline(at: At): void {
    for (let z = 4500, i = 0; z < 5770; z += 84, i++) {
      const m = at(z), p = routeAt(z);
      for (const side of [-1, 1]) { const x = this.wallX(z, side, p.floor + 60) + side * 4; this.block(m, x - side * 0, z, 34, 40, 250 + rnd(i * 3 + side) * 120, side, i * 7.7 + side, p.floor + 20); }
      const lift = 160 + (i % 4) * 22, th = 7 + (i % 3) * 3;
      this.span(m, z + 30, lift, th, 14, i % 2 ? N.hull3 : N.hullHi, N.hull1, [C.cyan, N.violetHi, C.pale][i % 3]);
      // a glazed walkway on top of the bridge
      const y = p.floor + Math.max(lift + 34, 184 + th / 2) + th / 2 + 4; // (on top of the span, which 0.26 raised by 34) m.box(p.cx, y, z + 30, p.hw * 1.6, 5, 8, [C.cyan, N.violetHi, C.pale][i % 3], true, false);
      if (i % 3 === 1) this.sign(m, z, i % 2 ? 1 : -1, 80, 34, 22, i % 2 ? N.violetHi : C.cyan);
    }
    this.lane(LANE + 40, 110, 4460, 1300, 6, 84, 11); this.lane(-(LANE + 44), 70, 4460, 1300, 6, -72, 12);
  }

  // ---- 6. command arena ------------------------------------------------------------------------------------------
  private arena(at: At): void {
    const m = at(6430);
    for (let k = 0; k < 16; k++) { // landing lights in two rings
      const a = (k / 16) * 6.283;
      for (const r of [130, 250]) { const x = Math.cos(a) * r * ARENA_K, z = 6430 + Math.sin(a) * r * 1.2; (k % 2 ? this.blinkA : this.blinkB).box(x, this.g(x, z) + 1, z, 5, 2, 5, r > 200 ? C.red : C.cyan, true, false); }
    }
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 6.283 + 0.26, x = Math.cos(a) * 372 * ARENA_K, z = 6430 + Math.sin(a) * 510;
      if (z < 5900 && Math.abs(x) < 200 * ARENA_K) continue;
      this.block(at(z), x, z, 40, 40, 150 + rnd(k) * 130, Math.sign(x) || 1, k * 5.1);
    }
    for (const [x, z] of [[70, 6010], [-70, 6010]]) this.standard(m, x, z, 46);
  }
}
