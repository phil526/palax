import * as THREE from 'three';
import { C } from '../palette';
import { JACKAL_MARK } from '../entities/models';
import { VoxModel } from '../render/voxel';
import { Scenery, routeAt, was } from './scene';
import { ARENA_K, LEN, far as mv, ins, old } from './far';
import { LANE, PAD } from './terrain';

// Koran — Canyon Run: terrain plus box-built industrial structures.
export class Koran extends Scenery {
  turretBridge = new THREE.Vector3();
  turretOutpost = new THREE.Vector3();

  constructor() {
    super();
    this.buildRim();
    this.buildNarrows();
    this.buildBridge();
    this.buildOutpost();
    this.buildStorm();
    this.buildArena();
    this.dress();
    this.dressWide();
    this.turrets.push({ pos: this.turretBridge, enc: 2 }, { pos: this.turretOutpost, enc: 3 });
    this.now(() => this.lifeFlags(520, mv(5820), 430, [C.red, C.orange, C.pale], C.gunmetal)); // 0.23 (G6)
    this.finish();
  }

  // ---- reusable pieces ---------------------------------------------------
  private pylon(m: VoxModel, x: number, z: number, y0: number, y1: number, w = 10, col = C.gunmetal): void {
    const h = y1 - y0, hw = w / 2 - 1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * hw, y0 + h / 2, z + sz * hw, 2, h, 2, col, false, false);
    for (let y = y0 + 10; y < y1 - 4; y += 20) { m.box(x, y, z, w, 2, w, C.rust, false, false); }
    m.box(x, y0 + h / 2, z, w - 3, h, w - 3, C.graphite, false, true); // solid core for collisions
    m.box(x, y1 - 1, z, w + 4, 2, w + 4, C.graphite);
  }

  private derrick(m: VoxModel, x: number, z: number, h: number): void {
    const y0 = this.g(x, z);
    let w = 16, y = y0;
    const seg = h / 4;
    for (let i = 0; i < 4; i++) { m.box(x, y + seg / 2, z, w, seg, w, i % 2 ? C.rust : C.graphite); m.box(x, y + seg, z, w + 2, 2, w + 2, C.gunmetal, false, false); y += seg; w -= 3; }
    m.box(x, y + 6, z, 2, 12, 2, C.steel, false, false);
    m.box(x, y + 13, z, 3, 3, 3, C.amber, true, false);
  }

  private hut(m: VoxModel, x: number, y: number, z: number, w: number, h: number, d: number, col: number): void {
    m.box(x, y + h / 2, z, w, h, d, col);
    m.box(x, y + h + 1, z, w + 3, 2, d + 3, C.rust);
    m.box(x - w / 4, y + h * 0.6, z + d / 2 + 0.3, w / 4, h / 4, 0.8, C.amber, true, false);
    m.box(x + w / 4, y + h * 0.3, z - d / 2 - 0.3, w / 5, h * 0.6, 0.8, C.shadow, false, false);
    m.box(x + w / 2 + 0.3, y + h * 0.6, z, 0.8, h / 4, d / 3, C.amber, true, false);
    if (w >= 20) {
      // orange tarp awning on the side the player arrives from, and a teal work lamp
      m.box(x, y + h * 0.78, z - d / 2 - 4, w * 0.8, 0.8, 7, C.orange, false, false);
      m.box(x, y + h * 0.7, z - d / 2 - 7.6, w * 0.8, 0.8, 1.6, C.rust2, false, false);
      m.box(x - w * 0.36, y + h * 0.36, z - d / 2 - 7, 0.9, h * 0.72, 0.9, C.graphite, false, false);
      m.box(x + w * 0.36, y + h * 0.36, z - d / 2 - 7, 0.9, h * 0.72, 0.9, C.graphite, false, false);
      m.box(x + w / 2 - 2, y + h + 3.4, z - d / 2 + 2, 1.4, 2.8, 1.4, C.teal, true, false);
    }
  }

  // Dust Jackal banner: red swallow-tailed cloth on a pole with the pale Jackal mark,
  // hung across the route so it faces the approaching player.
  private banner(m: VoxModel, x: number, z: number, h: number, y0 = this.g(x, z)): void {
    const top = y0 + h;
    m.box(x, y0 + h / 2, z, 1.5, h, 1.5, C.graphite, false, false);
    m.box(x + 5, top - 1, z, 12, 1.2, 1.2, C.graphite, false, false);
    m.box(x + 5.5, top - 9, z, 10, 15, 0.8, C.red, false, false);
    m.box(x + 5.5, top - 2.6, z - 0.05, 10, 1.6, 1, C.darkred, false, false);
    m.box(x + 2.5, top - 18.5, z, 4, 4, 0.8, C.red, false, false); m.box(x + 8.5, top - 18.5, z, 4, 4, 0.8, C.red, false, false);
    for (let r = 0; r < JACKAL_MARK.length; r++) for (let c = 0; c < 7; c++) {
      if (JACKAL_MARK[r][c] === '1') m.box(x + 5.5 + (c - 3) * 1.15, top - 5.4 - r * 1.5, z, 1.15, 1.5, 1.3, C.pale, false, false);
    }
  }

  // Old mining bucket-wheel on a frame, standing across the canyon like the concept art.
  private wheel(m: VoxModel, x: number, z: number, r: number, y0 = this.g(x, z)): void {
    const cy = y0 + r + 14;
    // A-frame and axle
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.box(x + s * (r * 0.75 - i * r * 0.125), y0 + 4 + i * (cy - y0) / 6, z + 4, 4, (cy - y0) / 6 + 2, 4, C.rustDeep);
    m.box(x, cy, z + 2, 8, 8, 10, C.graphite);
    m.box(x, y0 + 3, z + 4, r * 1.9, 6, 8, C.gunmetal);
    // the wheel itself turns slowly: rim as a stepped circle, buckets every few steps, eight spokes
    const wm = new VoxModel(), n = 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = Math.round(Math.cos(a) * r / 3) * 3, py = Math.round(Math.sin(a) * r / 3) * 3;
      wm.box(px, py, 0, 4, 4, 5, i % 2 ? C.gunmetal : C.graphite, false, false);
      if (i % 5 === 0) wm.box(Math.cos(a) * (r + 3.5), Math.sin(a) * (r + 3.5), 0, 5, 5, 7, C.rust2, false, false);
      // the rim still stops the ship and its shots
      if (i % 2 === 0) this.addSolid({ x0: x + px - 2, x1: x + px + 2, y0: cy + py - 2, y1: cy + py + 2, z0: z - 2.5, z1: z + 2.5 });
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      for (let d = 5; d < r - 2; d += 3) wm.box(Math.cos(a) * d, Math.sin(a) * d, 0, 2.4, 2.4, 2.4, C.steel, false, false);
    }
    this.mover(wm, x, cy, z, 'spin', 0.22, 0, r);
    m.box(x, cy, z - 3.4, 3, 3, 1, C.teal, true, false);
  }

  // ---- dressing: none of it is solid ------------------------------------------
  // Nodding pump: the frame stands still, the beam rocks.
  private pumpJack(m: VoxModel, x: number, z: number): void {
    const y = this.g(x, z);
    m.box(x, y + 1, z, 9, 2, 22, C.graphite, false, false);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.box(x + s * (3.4 - i * 0.6), y + 3 + i * 2, z + 1, 1.6, 2.4, 1.6, C.rust, false, false);
    m.box(x, y + 4.5, z - 7.5, 6, 6, 6, C.rust2, false, false); m.box(x, y + 8.5, z - 7.5, 2, 3, 2, C.gunmetal, false, false);
    m.box(x, y + 5, z + 10.5, 0.8, 8, 0.8, C.steel, false, false);
    const b = new VoxModel();
    b.box(0, 0, 0, 1.8, 1.8, 22, C.gunmetal, false, false);
    b.box(0, -1.6, 10.6, 2.6, 5.5, 3, C.orange, false, false);
    b.box(0, -0.6, -9.6, 4, 4.4, 4.6, C.rustDeep, false, false);
    this.mover(b, x, y + 12.4, z + 1, 'rock', 1.5, 0.27, (x + z) * 0.37);
  }

  // Tower crane on the canyon rim, its jib out over the drop and a load swinging on the cable.
  private crane(m: VoxModel, z: number, side: number, h = 64, jib = 62): void {
    const x = this.wallX(z, side, 200) + side * 14, y = this.g(x, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * 3, y + h / 2, z + sz * 3, 1.6, h, 1.6, C.amber, false, false);
    for (let k = 6; k < h; k += 9) { m.box(x, y + k, z - 3, 7.6, 1.2, 1.2, C.rust2, false, false); m.box(x, y + k + 4.5, z + 3, 7.6, 1.2, 1.2, C.rust2, false, false); }
    m.box(x, y + h + 2, z, 9, 4, 9, C.graphite, false, false); m.box(x - side * 3, y + h + 2, z - 5, 4, 3, 1.2, C.cyan, true, false);
    // jib toward the canyon, counter-jib behind
    const jx = x - side * jib / 2;
    m.box(jx, y + h + 6, z - 1.6, jib, 1.4, 1.2, C.amber, false, false); m.box(jx, y + h + 6, z + 1.6, jib, 1.4, 1.2, C.amber, false, false);
    m.box(jx, y + h + 9.5, z, jib * 0.86, 1.2, 1.2, C.rust2, false, false);
    for (let d = 6; d < jib; d += 8) m.box(x - side * d, y + h + 7.8, z, 1.2, 3.4, 1.2, C.rust2, false, false);
    m.box(x + side * 11, y + h + 6, z, 20, 1.6, 4, C.amber, false, false); m.box(x + side * 18, y + h + 3.4, z, 7, 5, 6, C.gunmetal, false, false);
    m.box(x, y + h + 13, z, 1.6, 12, 1.6, C.amber, false, false);
    this.blinkA.box(x, y + h + 20, z, 2.2, 2.2, 2.2, C.red, true, false);
    const l = new VoxModel(), drop = 30 + (z % 13);
    l.box(0, -drop / 2, 0, 0.9, drop, 0.9, C.steel, false, false);
    l.box(0, -drop - 2.6, 0, 8, 5.2, 8, z % 2 ? C.rust2 : C.darkred, false, false); l.box(0, -drop + 0.6, 0, 3, 1.4, 3, C.graphite, false, false);
    this.mover(l, x - side * (jib - 5), y + h + 5.4, z, 'swing', 0.9, 0.13, z * 0.11);
  }

  // Cable strung between the canyon walls with lamps hung from it; `car`: an ore bucket runs along it.
  private cable(m: VoxModel, z: number, y: number, lampCol = C.amber, car = false): void {
    const xl = this.wallX(z, 1, y + 6), xr = this.wallX(z, -1, y + 6), w = xl - xr, n = Math.max(8, Math.round(w / 12));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, x = xr + w * k, sag = 4 * k * (1 - k) * (car ? 5 : 15);
      m.box(x, y - sag, z, w / n + 0.4, 1.3, 1.3, C.graphite, false, false);
      if (!car && i % 2 === 1) { m.box(x, y - sag - 2.2, z, 0.7, 3.2, 0.7, C.graphite, false, false); (i % 4 === 1 ? this.blinkA : this.blinkB).box(x, y - sag - 4.6, z, 2.4, 2.4, 2.4, lampCol, true, false); m.box(x, y - sag - 4.6, z, 1.5, 1.5, 1.5, C.rust, false, false); }
    }
    for (const [x, s] of [[xl, 1], [xr, -1]] as [number, number][]) m.box(x + s * 2, y + 1, z, 5, 5, 5, C.gunmetal, false, false);
    if (car) {
      const c = new VoxModel();
      c.box(0, -3, 0, 1, 6, 1, C.steel, false, false); c.box(0, 0.4, 0, 4, 1.6, 2.4, C.graphite, false, false);
      c.box(0, -8.5, 0, 9, 6, 7, C.rust2, false, false); c.box(0, -5.2, 0, 10, 1.2, 8, C.rust, false, false); c.box(0, -4.4, 0, 6, 1.6, 4, C.desert2, false, false);
      this.mover(c, (xl + xr) / 2, y - 4.6, z, 'slide', 0.3, w * 0.36, z * 0.2);
    }
  }

  // Pipeline bracketed to one canyon wall.
  private pipeline(m: VoxModel, z0: number, z1: number, side: number, lift: number, col = C.rust2): void {
    for (let z = z0, i = 0; z < z1; z += 12, i++) {
      const y = routeAt(z).floor + lift, x = this.wallX(z, side, y + 5) - side * 5;
      m.box(x, y, z + 6, 4, 4, 12.6, i % 7 === 3 ? C.gunmetal : col, false, false);
      if (i % 4 === 0) { m.box(x + side * 3, y - 1, z + 6, 7, 1.6, 1.6, C.graphite, false, false); m.box(x, y, z + 6, 5.2, 5.2, 1.6, C.graphite, false, false); }
      if (i % 16 === 9) { m.box(x, y + 4, z + 6, 2, 4, 2, C.steel, false, false); this.blinkB.box(x, y + 6.6, z + 6, 2, 2, 2, C.teal, true, false); }
    }
  }

  // A fighter that did not make it through, half buried in the sand.
  private wreck(m: VoxModel, x: number, z: number, col = C.rust2): void {
    const y = this.g(x, z) - 1.5;
    m.box(x, y + 3, z, 9, 6, 26, col, false, false); m.box(x + 1.5, y + 5.5, z + 15, 6, 5, 9, C.gunmetal, false, false);
    m.box(x, y + 7, z - 2, 6, 3, 9, C.shadow, false, false); m.box(x, y + 6.8, z + 4.5, 4, 2.4, 4, C.steel, false, false);
    for (let i = 0; i < 5; i++) m.box(x + 6 + i * 4, y + 3 + i * 2.6, z - 4 - i * 1.5, 5, 1.6, 9 - i, i % 2 ? C.rust : col, false, false); // one wing left, pointing at the sky
    m.box(x - 9, y + 1.6, z - 6, 10, 1.6, 8, C.rust, false, false);
    m.box(x, y + 9, z - 11.5, 1.6, 8, 5, C.darkred, false, false); m.box(x + 4, y + 2.5, z - 14, 5, 5, 5, C.shadow, false, false);
    for (const [dx, dz] of [[-12, 9], [9, 16], [-6, -19]]) m.box(x + dx, y + 2, z + dz, 3.4, 2.6, 4, C.graphite, false, false);
  }

  // Scavenger camp: tarp tents, crates, a flag and a fire that flickers.
  private camp(m: VoxModel, x: number, z: number): void {
    for (const [dx, dz, col] of [[-9, 0, C.orange], [9, 5, C.darkred], [1, -13, C.desert2]] as [number, number, number][]) {
      const tx = x + dx, tz = z + dz, y = this.g(tx, tz);
      m.box(tx, y + 1.6, tz, 12, 3.2, 10, col, false, false); m.box(tx, y + 4.4, tz, 8, 2.6, 8.6, col, false, false); m.box(tx, y + 6.6, tz, 3.4, 2, 7.6, C.rust2, false, false);
      m.box(tx, y + 2.2, tz - 5.1, 3.4, 4.4, 0.6, C.shadow, false, false);
    }
    const y = this.g(x, z);
    m.box(x - 1, y + 1.4, z + 11, 4.4, 2.8, 4.4, C.rust, false, false); m.box(x + 3.6, y + 1.2, z + 12, 3.4, 2.4, 3.4, C.gunmetal, false, false); m.box(x + 0.6, y + 3.9, z + 11.4, 3, 2.2, 3, C.desert2, false, false);
    m.box(x + 16, y + 9, z - 6, 1, 18, 1, C.graphite, false, false); m.box(x + 13, y + 15.5, z - 6, 5, 4, 0.8, C.red, false, false);
    m.box(x + 1, y + 0.8, z + 1, 4, 1.6, 4, C.graphite, false, false); m.box(x + 1, y + 2.2, z + 1, 2, 2, 2, C.orange, true, false);
    this.blinkA.box(x + 1, y + 3.4, z + 1, 1.4, 2.6, 1.4, C.yellow, true, false); this.blinkB.box(x + 1.4, y + 3, z + 0.6, 1.6, 2, 1.6, C.amber, true, false);
  }

  // What the dust hides: derelict machines far bigger than anything flying, seen only as dark shapes.
  private hulk(m: VoxModel, x: number, z: number, h: number, kind: number): void {
    const y = this.g(x, z) - 4, c = kind % 2 ? C.dusk : C.rustDeep;
    if (kind % 3 === 0) {
      // drilling tower: a tapering lattice with a broken top
      let w = 46;
      for (let k = 0; k < 6; k++) { const yy = y + (h * k) / 6; for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * w / 2, yy + h / 12, z + sz * w / 2, 5, h / 6 + 2, 5, c, false, false); m.box(x, yy + h / 6, z, w + 6, 4, w + 6, c, false, false); w -= 6; }
      m.box(x + 9, y + h + 12, z, 5, 26, 5, c, false, false); m.box(x + 20, y + h + 20, z, 26, 4, 4, c, false, false);
    } else if (kind % 3 === 1) {
      // excavator arm reaching over the canyon
      m.box(x, y + h * 0.3, z, 34, h * 0.6, 40, c, false, false); m.box(x, y + h * 0.66, z, 22, h * 0.14, 26, c, false, false);
      const s = x > routeAt(z).cx ? -1 : 1;
      for (let k = 0; k < 9; k++) m.box(x + s * (14 + k * 15), y + h * 0.7 + k * (k < 5 ? 9 : 9 - (k - 4) * 7), z, 17, 7, 9, c, false, false);
      for (let k = 0; k < 5; k++) m.box(x + s * (134 + (k % 2) * 5), y + h * 0.7 + 12 - k * 9, z, 9, 8, 13, c, false, false); // the bucket chain hangs from its end
    } else {
      // gantry: two legs and a beam with hooks
      for (const sx of [-1, 1]) { m.box(x + sx * 40, y + h / 2, z, 9, h, 12, c, false, false); m.box(x + sx * 40, y + 6, z, 20, 12, 22, c, false, false); }
      m.box(x, y + h, z, 100, 10, 12, c, false, false); m.box(x - 12, y + h - 20, z, 3, 32, 3, c, false, false); m.box(x - 12, y + h - 40, z, 14, 10, 14, c, false, false); m.box(x + 24, y + h - 12, z, 3, 16, 3, c, false, false);
    }
  }

  private dress(): void {
    const m = new VoxModel(), cx = (z: number) => routeAt(z).cx;
    // 1. canyon rim: pumps still nodding on the valley floor, a wreck, a camp
    for (const [dx, z] of [[72, 190], [-92, 432], [70, 700], [-60, 860]]) this.pumpJack(m, cx(z) + dx, z);
    this.wreck(m, cx(585) - 46, 585); this.camp(m, cx(770) + 96, 770);
    this.crane(m, 640, -1); this.crane(m, 300, 1, 52, 50);
    // 2. narrow canyon: pipeline, lamp cables, an ore bucket on its wire
    this.pipeline(m, 960, 2300, 1, 30);
    this.cable(m, 1210, 150); this.cable(m, 1610, 146, C.teal); this.cable(m, 2085, 150);
    this.cable(m, 1835, 168, C.amber, true);
    this.camp(m, cx(1420) - 84, 1420); this.wreck(m, cx(2150) + 88, 2150, C.gunmetal); this.pumpJack(m, cx(1060) - 80, 1060);
    this.crane(m, 1380, 1, 40, 56);
    // 3. broken bridge
    this.pipeline(m, 2390, 2700, -1, 34, C.desert2);
    this.cable(m, 2520, 150, C.cyan); this.crane(m, 3085, 1); this.crane(m, 2640, -1, 46, 58);
    for (const [dx, z] of [[-96, 3150], [84, 3250]]) this.pumpJack(m, cx(z) + dx, z);
    this.wreck(m, cx(2620) + 70, 2620);
    // 4. raider outpost: strings of lamps over the settlement
    this.cable(m, 3560, 132); this.cable(m, 4005, 128, C.teal); this.cable(m, 4290, 132);
    this.cable(m, 3790, 158, C.amber, true);
    this.pipeline(m, 3400, 3720, -1, 30); this.pipeline(m, 4150, 4420, 1, 28, C.desert2);
    this.crane(m, 3705, -1); this.crane(m, 4180, 1, 50, 60);
    this.wreck(m, cx(4335) - 96, 4335, C.darkred); this.camp(m, cx(4245) + 104, 4245);
    // 5. dust storm: pumps and a camp the storm caught
    for (const [dx, z] of [[-70, 4560], [66, 5120], [-54, 5470]]) this.pumpJack(m, cx(z) + dx, z);
    this.wreck(m, cx(5300) + 48, 5300, C.gunmetal); this.camp(m, cx(5640) - 70, 5640);
    this.cable(m, 5700, 140, C.red);
    // 6. arena rim
    this.crane(m, 6120, 1, 70, 70); this.crane(m, 6720, -1, 70, 70);
    this.commit(m);
    // beacons that blink: masts, derricks, the arena pylons
    for (const [x, z, h] of [[-372, 240, 70], [392, 520, 60], [120, 3130, 80]] as [number, number, number][]) this.blinkB.box(x, this.g(x, z) + h + 17, z, 2.6, 2.6, 2.6, C.red, true, false);
    for (const [z, off, h] of [[4640, -40, 96], [4820, 46, 120], [5010, -52, 88], [5200, 40, 132], [5380, -30, 100], [5560, 56, 84]]) { const x = cx(z) + off; (z % 400 < 200 ? this.blinkA : this.blinkB).box(x, this.g(x, z) + h + 17, z, 3.4, 3.4, 3.4, C.red, true, false); }
    for (const [x0, z] of [[-325, 6030], [325, 6050], [-350, 6850], [345, 6840]]) { const x = x0 * ARENA_K; this.blinkA.box(x, this.g(x, z) + 100, z, 4, 4, 4, C.red, true, false); }
    // the storm's silhouettes
    const far = new VoxModel();
    const hulks: [number, number, number, number][] = [[4560, 1, 170, 1], [4720, -1, 150, 0], [4900, 1, 190, 2], [5080, -1, 180, 1], [5230, 1, 160, 0], [5420, -1, 200, 2], [5590, 1, 170, 1]];
    for (const [z, side, h, kind] of hulks) { const p = routeAt(z); this.hulk(far, p.cx + side * (p.hw + (kind === 2 ? 30 : 64)), z, h, kind); }
    for (const b of far.boxes) b.z = mv(b.z);
    const fm = far.mesh(this.farMat, 1); fm.matrixAutoUpdate = false; this.group.add(fm);
  }

  // ---- 0.13: a wider canyon with more in it ---------------------------------------------------
  // Everything below stands beside the lane, under it or over it. None of it can be hit, apart
  // from the outlying buildings, which are well clear of where the ship can go.

  // The old ore railway down the canyon floor. Sleepers rushing under the ship are what make
  // the flying feel fast.
  private trackX(z: number): number {
    const zn = this.Z(z), zo = old(zn); // the same line whichever way the place is given
    const off = zo < 4300 ? 34 : zo > 4500 ? 4 : 34 - (30 * (zo - 4300)) / 200;
    return routeAt(z).cx + off + Math.sin(zn / 260) * 10;
  }

  private railway(at: (z: number) => VoxModel): void {
    for (let z = 372, i = 0; z < mv(5730); z += 6, i++) {
      const m = at(z), x = this.trackX(z + 3), y = this.g(x, z + 3) + 0.3;
      for (const s of [-1, 1]) m.box(x + s * 4.6, y + 1.6, z + 3, 1.3, 1.2, 6.4, C.steel, false, false);
      if (i % 2 === 0) m.box(x, y + 0.6, z + 3, 15, 1.1, 3.2, i % 10 === 0 ? C.graphite : C.rustDeep, false, false);
      if (i % 16 === 8) {
        // trackside lamp, low enough to pass under the ship
        const sx = i % 32 === 8 ? 1 : -1, lx = x + sx * 13, ly = this.g(lx, z + 3);
        m.box(lx, ly + 6, z + 3, 1.2, 12, 1.2, C.graphite, false, false); m.box(lx - sx * 1.6, ly + 12, z + 3, 4.4, 1.2, 1.2, C.graphite, false, false);
        m.box(lx - sx * 3.4, ly + 10.8, z + 3, 2.2, 2.2, 2.2, i % 64 < 32 ? C.amber : C.teal, true, false);
      }
    }
  }
  // Ore wagons left standing on the line.
  private wagons(at: (z: number) => VoxModel, list: number[][]): void {
    for (const [z0, n] of list) for (let k = 0; k < n; k++) {
      const z = z0 + k * 26, x = this.trackX(z), y = this.g(x, z) + 1.8, m = at(z), col = [C.rust2, C.darkred, C.desert2, C.gunmetal][k % 4];
      m.box(x, y + 1.5, z, 9, 3, 22, C.graphite, false, false); m.box(x, y + 6.5, z, 8, 7, 20, col, false, false); m.box(x, y + 10.6, z, 6, 1.4, 17, C.desert2, false, false);
    }
  }

  // Loose rock on the canyon floor.
  private boulders(at: (z: number) => VoxModel): void {
    const h = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    for (let z = 40, i = 0; z < mv(5770); z += 8, i++) {
      const p = routeAt(z), u = h(i * 7.13 + 1), v = h(i * 3.71 + 5), x = p.cx + (u * 2 - 1) * (p.hw - 16);
      if (Math.abs(x - this.trackX(z)) < 14) continue;
      const s = 2.4 + v * v * 8, y = this.g(x, z), m = at(z);
      m.box(x, y + s * 0.25, z, s * 1.4, s * 0.8, s * 1.1, 0, false, false);
      if (v > 0.55) m.box(x + s * 0.6, y + s * 0.15, z + s * 0.7, s * 0.7, s * 0.5, s * 0.8, 0, false, false);
      if (v > 0.85) m.box(x - s * 0.2, y + s * 0.8, z - s * 0.1, s * 0.8, s * 0.5, s * 0.7, 0, false, false);
    }
  }

  // Wind turbine on the canyon rim.
  private turbine(m: VoxModel, z: number, side: number): void {
    const x = this.wallX(z, side, 205) + side * 46, y = this.g(x, z), h = 58;
    m.box(x, y + h / 2, z, 3, h, 3, C.pale, false, false); m.box(x, y + h, z - 1, 5, 5, 8, C.gunmetal, false, false);
    const r = new VoxModel();
    for (let k = 0; k < 3; k++) { const a = k * 2.0944; for (let d = 4; d < 30; d += 4) r.box(Math.cos(a) * d, Math.sin(a) * d, 0, 3.2, 3.2, 1, C.pale, false, false); }
    r.box(0, 0, -0.6, 4, 4, 2, C.rust, false, false);
    this.mover(r, x, y + h, z - 5.6, 'spin', 0.8 + (z % 7) * 0.07, 0, z);
    this.blinkB.box(x, y + h + 5, z, 2.2, 2.2, 2.2, C.red, true, false);
  }

  // Refinery on the rim: tanks, a pipe run and a stack with a flame that flickers.
  private refinery(m: VoxModel, z: number, side: number): void {
    const x0 = this.wallX(z, side, 205) + side * 40, y = this.g(x0, z);
    // A steel platform carries all three drums, including on a sloped rim.
    m.box(x0+side*17,y-1.5,z-6,66,4,60,C.graphite,false,false);
    for(const dx of [-11,14,45])for(const dz of [-30,17]){
      const x=x0+side*dx, base=Math.min(y-6,this.g(x,z+dz)-12);
      m.box(x,(y+base)/2,z+dz,3,y-base,3,C.gunmetal,false,false);
    }
    for(const [dx,dz,r,h,col] of [[0,0,11,26,C.steel],[side*26,10,9,20,C.rust2],[side*10,-24,8,32,C.desert2]]){
      const x=x0+dx;
      m.shape(new THREE.CylinderGeometry(r,r,h,20).translate(x,y+h*.5,0),z+dz,col);
      for(const k of [.18,.73,.94]){
        m.shape(new THREE.CylinderGeometry(r+.42,r+.42,1.5,20).translate(x,y+h*k,0),z+dz,k===.73?C.orange:C.graphite);
      }
      m.shape(new THREE.CylinderGeometry(.6*r,.93*r,2,20).translate(x,y+h+1,0),z+dz,C.pale);
      m.box(x,y+h+3,z+dz,2,2,2,C.amber,true,false);
    }
    const sx = x0 + side * 44;
    m.box(sx, y + 35, z - 8, 5, 70, 5, C.graphite, false, false); m.box(sx, y + 71, z - 8, 7, 2, 7, C.rust, false, false);
    this.blinkA.box(sx, y + 76, z - 8, 4, 7, 4, C.orange, true, false); this.blinkB.box(sx, y + 75, z - 8, 3, 5, 3, C.yellow, true, false);
    m.box(x0 + side * 12, y + 8, z - 10, 44, 2.4, 2.4, C.rust2, false, false);
  }

  // A pipe bridge from wall to wall, well above the lane: it sweeps overhead as the ship goes under.
  private crossing(m: VoxModel, z: number, col = C.rust2, lamp = C.amber): void {
    const y = routeAt(z).floor + 192, xl = this.wallX(z, 1, y + 4), xr = this.wallX(z, -1, y + 4), w = xl - xr + 8, cx = (xl + xr) / 2;
    m.box(cx, y, z, w, 4.4, 4.4, col, false, false); m.box(cx, y + 9, z, w, 1.4, 1.4, C.gunmetal, false, false);
    for (let x = xr + 8, k = 0; x < xl; x += 20, k++) {
      m.box(x, y, z, 5.6, 5.6, 5.6, C.graphite, false, false); m.box(x, y + 4.8, z, 1.2, 8, 1.2, C.gunmetal, false, false);
      if (k % 3 === 1) { m.box(x, y - 4, z, 0.8, 3.6, 0.8, C.graphite, false, false); (k % 2 ? this.blinkA : this.blinkB).box(x, y - 6.6, z, 2.4, 2.4, 2.4, lamp, true, false); }
    }
    for (const [x, s] of [[xl, 1], [xr, -1]] as [number, number][]) m.box(x + s * 2, y + 3, z, 8, 14, 8, C.gunmetal, false, false);
  }

  // Miners' scaffolding against a canyon wall.
  private scaffold(m: VoxModel, z: number, side: number, levels = 3): void {
    const x = this.wallX(z, side, routeAt(z).floor + 44) - side * 7, y0 = this.g(x, z);
    for (let k = 0; k < levels; k++) {
      const y = y0 + 12 + k * 16;
      m.box(x, y, z, 12, 1.4, 26, C.rust, false, false); m.box(x - side * 5.6, y + 3.4, z, 0.8, 0.8, 26, C.graphite, false, false);
      for (const dz of [-12, 12]) m.box(x - side * 5, y - 8, z + dz, 1.2, 16, 1.2, C.graphite, false, false);
      if (k % 2 === 0) m.box(x + side * 2, y + 4.8, z + (k ? 6 : -6), 7, 8, 9, k ? C.desert2 : C.sand, false, false);
      else m.box(x, y - 7, z - 9, 1, 14, 1, C.steel, false, false);
    }
    this.blinkA.box(x - side * 5, y0 + 6 + levels * 16, z + 12, 2, 2, 2, C.amber, true, false);
  }

  private dressWide(): void {
    const built = this.chunks(), rock = this.chunks(), at = built.at, rockAt = rock.at;
    const cx = (z: number) => routeAt(z).cx;
    this.now(() => { this.railway(at); this.boulders(rockAt); this.stretches(at); });
    this.wagons(at, [[1560, 3], [3270, 3], [5080, 2]]);
    // on the rim, against the sky
    for (const [z, side] of [[420, 1], [980, -1], [1500, 1], [2280, -1], [2960, 1], [3460, -1], [4060, 1], [4480, -1]] as [number, number][]) this.turbine(at(z), z, side);
    for (const [z, side] of [[760, -1], [1900, 1], [3240, -1], [4330, 1]] as [number, number][]) this.refinery(at(z), z, side);
    for (const [z, side, h, jib] of [[1040, -1, 56, 60], [1760, -1, 44, 54], [2420, 1, 60, 64], [3420, 1, 50, 58], [3960, -1, 62, 66], [4700, 1, 48, 56], [5240, -1, 54, 60]] as [number, number, number, number][]) this.crane(at(z), z, side, h, jib);
    // overhead: pipe bridges and more lamp cables
    for (const [z, col, lamp] of [[1090, C.rust2, C.amber], [1740, C.desert2, C.teal], [2330, C.rust2, C.amber], [3040, C.gunmetal, C.cyan], [3420, C.rust2, C.amber], [4160, C.desert2, C.teal], [4530, C.rust2, C.red], [5060, C.gunmetal, C.amber], [5480, C.rust2, C.red]] as [number, number, number][]) this.crossing(at(z), z, col, lamp);
    this.cable(at(960), 960, 156, C.amber); this.cable(at(1380), 1380, 152, C.teal); this.cable(at(2680), 2680, 148); this.cable(at(3300), 3300, 140, C.teal);
    this.cable(at(4850), 4850, 138, C.red); this.cable(at(5280), 5280, 140, C.red); this.cable(at(2230), 2230, 166, C.amber, true); this.cable(at(4420), 4420, 150, C.amber, true);
    // on the walls
    for (const [z, side, n] of [[880, 1, 3], [1250, -1, 4], [1660, 1, 3], [2060, -1, 4], [2500, 1, 3], [3120, -1, 3], [3520, 1, 4], [4040, -1, 3], [4380, 1, 3], [4780, -1, 4], [5180, 1, 3], [5560, -1, 3]] as [number, number, number][]) this.scaffold(at(z), z, side, n);
    this.pipeline(at(520), 420, 900, -1, 34, C.desert2); this.pipeline(at(1200), 1000, 1700, -1, 44); this.pipeline(at(2900), 2760, 3340, 1, 30);
    this.pipeline(at(3900), 3760, 4120, 1, 36, C.desert2); this.pipeline(at(4700), 4480, 5100, -1, 30); this.pipeline(at(5400), 5160, 5700, 1, 34, C.desert2);
    // on the floor, out to the sides of the lane
    const out = (z: number, k: number) => cx(z) + Math.sign(k) * (LANE + (routeAt(z).hw - 30 - LANE) * Math.abs(k)); // k: 0 at the lane edge, 1 at the wall
    for (const [z, k] of [[120, -0.5], [300, 0.7], [540, -0.8], [640, -0.2], [1010, 0.5], [1500, -0.6], [1880, 0.5], [2260, -0.7], [2480, 0.6], [2740, -0.5], [3020, 0.8], [3400, -0.4], [3560, 0.7], [4120, 0.6], [4320, -0.8], [4700, 0.5], [4980, -0.6], [5260, 0.6], [5600, 0.5]]) this.pumpJack(at(z), out(z, k), z);
    for (const [z, k, col] of [[260, -0.8, C.rust2], [930, 0.6, C.gunmetal], [1700, -0.5, C.darkred], [2380, 0.4, C.rust2], [3180, 0.5, C.gunmetal], [3700, -0.9, C.rust2], [4480, 0.7, C.darkred], [5120, -0.5, C.rust2], [5460, 0.8, C.gunmetal]]) this.wreck(at(z), out(z, k), z, col);
    for (const [z, k] of [[380, 0.8], [1160, 0.7], [1980, -0.6], [2580, -0.8], [3260, -0.7], [4560, -0.7], [5360, 0.7]]) this.camp(at(z), out(z, k), z);
    for (const [z, k, hh] of [[150, -0.6, 60], [760, 0.9, 74], [2700, 0.9, 66], [3320, 0.6, 70], [4400, -0.5, 64]]) this.derrick(at(z), out(z, k), z, hh);
    for (const [z, k, r, hh, col] of [[470, 0.5, 9, 18, C.rust2], [500, 0.62, 7, 14, C.steel], [1320, -0.95, 8, 16, C.desert2], [2200, 0.6, 9, 20, C.steel], [3080, -0.8, 10, 22, C.rust2], [3110, -0.66, 7, 15, C.desert2], [4660, -0.8, 9, 18, C.steel], [5400, -0.7, 8, 16, C.rust2]]) this.tank(at(z), out(z, k), z, r, hh, col);
    for (const [z, k, hh] of [[700, -0.7, 40], [1620, 0.6, 38], [2120, 0.7, 42], [3460, 0.4, 44], [4260, 0.9, 40], [4900, 0.6, 38], [5540, -0.6, 42]]) this.banner(at(z), out(z, k), z, hh);
    // the outpost spreads across the wider floor
    const ox = -40, oz = 3900, m4 = at(oz);
    for (const [x, z, w, h, d, col] of [[ox - 255, oz - 110, 24, 13, 20, C.sand], [ox + 262, oz - 130, 22, 12, 22, C.desert2], [ox - 240, oz + 70, 26, 15, 20, C.rust2], [ox + 262, oz + 30, 22, 12, 18, C.gunmetal],
      [ox - 215, oz + 250, 24, 13, 22, C.desert2], [ox + 250, oz + 270, 20, 11, 18, C.sand], [ox - 270, oz - 250, 20, 12, 18, C.steel], [ox + 215, oz - 250, 24, 14, 20, C.rust2]]) this.hut(m4, x, this.g(x, z), z, w, h, d, col);
    for (const [x, z] of [[ox - 285, oz + 160], [ox + 290, oz - 20], [ox - 225, oz - 180]] as [number, number][]) {
      const y = this.g(x, z); m4.box(x, y + 24, z, 3, 48, 3, C.gunmetal);
      const r = new VoxModel(); r.box(0, 0, 0, 26, 3, 1, C.pale, false, false); r.box(0, 0, 0, 3, 26, 1, C.pale, false, false); r.box(0, 0, 0.4, 4, 4, 1.4, C.rust, false, false);
      this.mover(r, x, y + 48, z - 2.5, 'spin', 1.1 + (x % 5) * 0.08, 0, x);
    }
    built.done(); rock.done(true);
    // more of what the storm hides
    const far = new VoxModel();
    for (const [z, side, h, kind] of [[4640, -1, 160, 2], [4810, 1, 150, 0], [5000, -1, 190, 1], [5320, 1, 180, 2], [5500, -1, 170, 0], [5660, 1, 150, 1]] as [number, number, number, number][]) { const p = routeAt(z); this.hulk(far, p.cx + side * (p.hw + (kind === 2 ? 30 : 64)), z, h, kind); }
    for (const b of far.boxes) b.z = mv(b.z);
    const fm = far.mesh(this.farMat, 1); fm.matrixAutoUpdate = false; this.group.add(fm);
  }

  // The three new stretches (places as they lie now): the canyon opens into worked-out basins the
  // miners left full of their gear. More of what stands in the areas either side of each.
  private stretches(at: (z: number) => VoxModel): void {
    const cx = (z: number) => routeAt(z).cx;
    const out = (z: number, k: number) => cx(z) + Math.sign(k) * (LANE + (routeAt(z).hw - 30 - LANE) * Math.abs(k));
    const lamps = [C.amber, C.teal, C.cyan, C.red], cols = [C.rust2, C.desert2, C.gunmetal, C.darkred, C.steel];
    for (let n = 0; n < 3; n++) {
      for (let d = 70, i = n * 5; d < LEN - 50; d += 96, i++) {
        const z = ins(n, d), side = i % 2 ? 1 : -1, k = side * (0.55 + ((i * 37) % 40) / 100), m = at(z), f = routeAt(z).floor;
        switch (i % 8) {
          case 0: this.crossing(m, z, cols[i % 3], lamps[(i + n) % 4]); this.pumpJack(m, out(z, k), z); break;
          case 1: this.scaffold(m, z, side, 3 + (i % 2)); this.wreck(m, out(z, -k), z, cols[(i + 2) % 5]); break;
          case 2: this.cable(m, z, f + (i % 3 === 0 ? 134 : 108 + (i % 4) * 4), lamps[i % 4], i % 3 === 0); this.derrick(m, out(z, k), z, 58 + (i % 4) * 8); break;
          case 3: this.crane(m, z, side, 46 + (i % 3) * 8, 56 + (i % 2) * 8); this.camp(m, out(z, -k), z); break;
          case 4: this.turbine(m, z, side); this.tank(m, out(z, k), z, 8 + (i % 3), 15 + (i % 4) * 2, cols[i % 5]); break;
          case 5: this.crossing(m, z, cols[(i + 1) % 3], lamps[(i + 1) % 4]); this.banner(m, out(z, -k), z, 38 + (i % 3) * 3); break;
          case 6: this.refinery(m, z, side); this.pumpJack(m, out(z, k), z); break;
          default: this.scaffold(m, z, -side, 4); this.derrick(m, out(z, -k), z, 62 + (i % 3) * 6);
        }
      }
      this.pipeline(at(ins(n, 200)), ins(n, 120), ins(n, 620), n % 2 ? 1 : -1, 32, n % 2 ? C.desert2 : C.rust2);
      this.pipeline(at(ins(n, 1000)), ins(n, 800), ins(n, 1380), n % 2 ? -1 : 1, 36);
    }
    this.wagons(at, [[ins(0, 500), 3], [ins(1, 900), 4], [ins(2, 300), 2]]);
    // the last stretch is the edge of the raiders' settlement: huts, banners and wind pumps out by the walls
    for (let d = 110, i = 0; d < LEN - 80; d += 170, i++) {
      const z = ins(2, d), side = i % 2 ? 1 : -1, x = out(z, side * (0.72 + (i % 3) * 0.1)), m = at(z);
      this.hut(m, x, this.g(x, z), z, 20 + (i % 3) * 3, 12 + (i % 2) * 2, 18 + (i % 2) * 4, [C.sand, C.desert2, C.rust2, C.gunmetal][i % 4]);
      this.banner(m, x - side * 18, z + 12, 30 + (i % 3) * 4);
    }
  }

  private tank(m: VoxModel, x: number, z: number, r: number, h: number, col = C.steel): void {
    const y = this.g(x, z);
    m.box(x, y + h / 2, z, r * 2, h, r * 1.4, col); m.box(x, y + h / 2, z, r * 1.4, h, r * 2, col);
    m.box(x, y + h + 1, z, r, 2, r, C.rust, false, false);
    m.box(x, y + h * 0.7, z, r * 2 + 0.6, 2, r * 1.4 + 0.6, C.orange, false, false);
  }

  private wagon(m: VoxModel, x: number, y: number, z: number, col: number, along = 'x'): void {
    const [w, d] = along === 'x' ? [22, 9] : [9, 22];
    m.box(x, y + 1.5, z, w, 3, d, C.graphite);
    m.box(x, y + 7, z, w - 2, 8, d - 1, col);
    m.box(x, y + 11.5, z, w - 6, 1.5, d - 3, C.rust2, false, false);
  }

  // ---- 1. canyon rim -----------------------------------------------------
  private buildRim(): void {
    const m = new VoxModel();
    this.derrick(m, -372, 240, 70); this.derrick(m, 392, 520, 60);
    // old signal mast and a ruined pump station on the valley floor
    const fx = 60, fz = 330, fy = this.g(fx, fz);
    this.hut(m, fx, fy, fz, 22, 12, 16, C.desert2);
    this.tank(m, fx - 30, fz + 10, 8, 16, C.rust2);
    m.box(fx + 24, fy + 22, fz - 6, 2, 44, 2, C.steel, false, false);
    m.box(fx + 24, fy + 45, fz - 6, 3, 3, 3, C.red, true, false);
    // landing pad on the plateau (menu scene)
    const px = PAD.x, pz = PAD.z, py = PAD.y;
    m.box(px, py + 1, pz, 56, 2, 56, C.graphite);
    m.box(px, py + 2.2, pz, 40, 0.5, 40, C.gunmetal, false, false);
    m.box(px, py + 2.5, pz, 30, 0.3, 2, C.steel, false, false); m.box(px, py + 2.5, pz, 2, 0.3, 30, C.steel, false, false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { m.box(px + sx * 26, py + 3, pz + sz * 26, 2, 3, 2, C.steel); m.box(px + sx * 26, py + 5, pz + sz * 26, 1.5, 1.5, 1.5, C.cyan, true, false); }
    this.hut(m, px + 44, py, pz + 6, 18, 12, 22, C.white);
    m.box(px + 44, py + 20, pz - 2, 1.5, 16, 1.5, C.steel, false, false);
    m.box(px + 44, py + 28, pz - 2, 8, 2, 2, C.orange, false, false);
    this.commit(m);
  }

  // ---- 2. narrow canyon: natural arches -----------------------------------
  private buildNarrows(): void {
    const rock = new VoxModel();
    for (const z of [1490, 1960]) {
      const xl = this.wallX(z, 1, 150) + 14, xr = this.wallX(z, -1, 150) - 14;
      const cx = (xl + xr) / 2, w = xl - xr;
      // Keep the original four collision volumes independent of the eroded surface.
      for(const [x,y,cz,width,height,depth] of [
        [cx,174,z,w,24,36],[cx+w*.3,158,z+3,w*.4,12,30],
        [cx-w*.32,160,z-2,w*.36,12,28],[cx,190,z+2,w*.7,10,24]
      ])this.addSolid({x0:x-width/2,x1:x+width/2,y0:y-height/2,y1:y+height/2,z0:cz-depth/2,z1:cz+depth/2});
      const arch=new THREE.CylinderGeometry(1,1,w,24,96,true);
      const pos=arch.attributes.position;
      for(let i=0;i<pos.count;i++){
        const t=pos.getY(i)/w, a=pos.getX(i), b=pos.getZ(i);
        const x=cx+t*w;
        const lo=162-9.5*THREE.MathUtils.smoothstep(Math.abs(t),.074,.135);
        const hi=195-9*THREE.MathUtils.smoothstep(Math.abs(t),.31,.38);
        const y=(lo+hi)/2+Math.sign(a)*Math.pow(Math.abs(a),.68)*(hi-lo)/2;
        pos.setXYZ(i,x,y+1.2*Math.sin(.17*x)+.6*Math.sin(.59*x+b),b*(17+2*Math.sin(.09*x))+.9*Math.sin(y*.66));
      }
      arch.computeVertexNormals();
      rock.shape(arch,z,C.desert);
    }
    this.commit(rock, true);
    const m = new VoxModel();
    // abandoned pipeline pylons and lamps through the passage
    for (const z of [1120, 1700, 2230]) {
      const p = routeAt(z), side = z % 200 < 100 ? 1 : -1;
      const x = p.cx + side * (p.hw - 16);
      this.pylon(m, x, z, this.g(x, z), this.g(x, z) + 70, 8);
      m.box(x, this.g(x, z) + 74, z, 3, 3, 3, C.amber, true, false);
    }
    this.banner(m, routeAt(1300).cx - 40, 1300, 46);
    this.commit(m);
  }

  // ---- 3. broken mining bridge --------------------------------------------
  private buildBridge(): void {
    const m = new VoxModel();
    const z = 2800, deckY = 116;
    const xl = this.wallX(z, 1, deckY + 6) + 20, xr = this.wallX(z, -1, deckY + 6) - 20;
    const gapL = 52, gapR = -34; // the collapsed span
    const span = (xa: number, xb: number) => {
      const cx = (xa + xb) / 2, w = Math.abs(xb - xa);
      m.box(cx, deckY, z, w, 5, 18, C.gunmetal);
      m.box(cx, deckY + 3, z, w, 1, 4, C.rustDeep, false, false); // rail bed
      m.box(cx, deckY + 6, z - 9, w, 2, 1.5, C.rust, false, false); m.box(cx, deckY + 6, z + 9, w, 2, 1.5, C.rust, false, false);
      m.box(cx, deckY - 8, z - 7, w, 3, 3, C.graphite); m.box(cx, deckY - 8, z + 7, w, 3, 3, C.graphite);
      for (let x = Math.min(xa, xb) + 8; x < Math.max(xa, xb); x += 22) {
        m.box(x, deckY - 4, z - 7, 2, 8, 2, C.rust, false, false); m.box(x, deckY - 4, z + 7, 2, 8, 2, C.rust, false, false);
        m.box(x, deckY + 4, z - 9, 1.5, 5, 1.5, C.rust, false, false); m.box(x, deckY + 4, z + 9, 1.5, 5, 1.5, C.rust, false, false);
      }
    };
    span(xl, gapL); span(gapR, xr);
    // sagging broken ends
    m.box(gapL - 6, deckY - 5, z, 12, 4, 16, C.gunmetal); m.box(gapL - 14, deckY - 13, z, 10, 4, 14, C.rust);
    m.box(gapR + 5, deckY - 4, z, 10, 4, 16, C.gunmetal);
    // fallen span and wagon on the canyon floor
    const fy = this.g(10, z + 30);
    m.box(10, fy + 3, z + 30, 60, 5, 16, C.gunmetal); m.box(-8, fy + 8, z + 24, 20, 6, 10, C.rust);
    this.wagon(m, 22, fy + 5, z + 32, C.rust2);
    // support pylons
    for (const x of [gapL + 46, gapR - 52, (gapL + 46 + xl) / 2, (gapR - 52 + xr) / 2]) this.pylon(m, x, z, this.g(x, z), deckY - 3, 14);
    // ore train stopped short of the gap
    this.wagon(m, gapL + 22, deckY + 2.5, z, C.darkred);
    this.wagon(m, gapL + 48, deckY + 2.5, z, C.desert2);
    this.wagon(m, gapL + 74, deckY + 2.5, z, C.rust2);
    m.box(gapL + 22, deckY + 16, z, 4, 6, 4, C.graphite); // stack
    // mining platform with the turret, just beyond the bridge
    const tx = -70, tz = 2960, ty = 92;
    this.pylon(m, tx, tz, this.g(tx, tz), ty, 16);
    m.box(tx, ty, tz, 34, 3, 34, C.graphite);
    m.box(tx - 12, ty + 6, tz - 10, 8, 9, 10, C.desert2);
    this.turretBridge.set(tx + 4, ty + 1.5, mv(tz + 4));
    // wall platforms, crane and lamps
    const wx = this.wallX(z - 160, 1, 70) + 6;
    m.box(wx - 12, 72, z - 160, 36, 3, 30, C.graphite);
    this.hut(m, wx - 8, 73.5, z - 160, 16, 10, 14, C.sand);
    m.box(wx - 26, 90, z - 160, 3, 34, 3, C.rust); m.box(wx - 40, 106, z - 160, 32, 3, 3, C.rust);
    m.box(wx - 54, 96, z - 160, 1, 18, 1, C.steel, false, false); m.box(wx - 54, 86, z - 160, 6, 4, 6, C.orange, false, false);
    this.banner(m, xl - 30, z - 4, 30, deckY + 2);
    this.banner(m, xr + 40, z + 4, 30, deckY + 2);
    {
      // trainyard bucket-wheel on the far wall, short of the bridge
      const wz = z - 210, wx = this.wallX(wz, -1, 60) + 46;
      this.wheel(m, wx, wz, 26);
    }
    this.derrick(m, 120, z + 330, 80);
    this.tank(m, -110, z - 260, 10, 20, C.rust2);
    this.commit(m);
  }

  // ---- 4. raider outpost ---------------------------------------------------
  private buildOutpost(): void {
    const m = new VoxModel();
    const cx = -40, cz = 3900;
    const huts: [number, number, number, number, number, number][] = [
      [cx - 70, cz - 120, 26, 14, 20, C.desert2], [cx + 60, cz - 90, 20, 12, 24, C.sand], [cx + 110, cz + 20, 30, 16, 22, C.rust2],
      [cx - 120, cz + 40, 22, 12, 18, C.gunmetal], [cx + 20, cz + 130, 28, 14, 20, C.desert2], [cx - 60, cz + 170, 18, 10, 18, C.sand],
      [cx + 150, cz - 180, 20, 12, 16, C.steel],
    ];
    for (const [x, z, w, h, d, col] of huts) this.hut(m, x, this.g(x, z), z, w, h, d, col);
    // raised landing pad with a parked skiff
    const py = this.g(cx, cz) + 26;
    this.pylon(m, cx, cz, this.g(cx, cz), py, 18);
    m.box(cx, py + 1, cz, 50, 3, 50, C.graphite);
    m.box(cx, py + 2.8, cz, 28, 0.5, 4, C.orange, false, false); m.box(cx, py + 2.8, cz, 4, 0.5, 28, C.orange, false, false);
    m.box(cx + 6, py + 6, cz - 4, 8, 4, 20, C.rust2); m.box(cx + 6, py + 6, cz - 4, 24, 1.5, 8, C.gunmetal); m.box(cx + 6, py + 9, cz, 4, 2, 6, C.amber, true, false);
    // watchtower with the turret
    const tx = cx - 150, tz = cz + 140, ty = this.g(tx, tz) + 64;
    this.pylon(m, tx, tz, this.g(tx, tz), ty, 14);
    m.box(tx, ty, tz, 30, 3, 30, C.graphite);
    this.turretOutpost.set(tx, ty + 1.5, mv(tz));
    // fuel farm, comm mast, banners, walkway
    this.tank(m, cx + 150, cz + 120, 12, 24); this.tank(m, cx + 180, cz + 96, 10, 20, C.rust2); this.tank(m, cx + 126, cz + 150, 9, 18, C.desert2);
    const mx = cx + 40, mz = cz - 190, my = this.g(mx, mz);
    m.box(mx, my + 45, mz, 3, 90, 3, C.steel); m.box(mx, my + 92, mz, 4, 4, 4, C.red, true, false);
    m.box(mx, my + 70, mz, 16, 2, 2, C.steel, false, false); m.box(mx, my + 56, mz, 10, 2, 2, C.steel, false, false);
    {
      // mining wheel against the canyon wall at the settlement entrance
      const wz = cz - 250, wx = this.wallX(wz, 1, 60) - 44;
      this.wheel(m, wx, wz, 30);
    }
    for (const [bx, bz, bh] of [[cx - 30, cz - 60, 40], [cx + 80, cz + 80, 44], [cx - 100, cz - 30, 36], [cx + 56, cz + 60, 40], [cx - 170, cz - 150, 46], [cx + 190, cz - 60, 42]] as [number, number, number][]) this.banner(m, bx, bz, bh);
    // shanties on the wall ledges
    for (const [z, side] of [[3620, 1], [3780, -1], [4100, 1], [4220, -1]] as [number, number][]) {
      const x = this.wallX(z, side, 60) + side * 16, y = this.g(x, z);
      this.hut(m, x, y, z, 18, 11, 16, side > 0 ? C.sand : C.rust2);
      this.banner(m, x - side * 12, z + 10, 28, y);
    }
    // wind pumps
    for (const [x, z] of [[cx - 200, cz - 60], [cx + 210, cz + 190]] as [number, number][]) {
      const y = this.g(x, z); m.box(x, y + 24, z, 3, 48, 3, C.gunmetal);
      const r = new VoxModel(); r.box(0, 0, 0, 26, 3, 1, C.pale, false, false); r.box(0, 0, 0, 3, 26, 1, C.pale, false, false); r.box(0, 0, 0.4, 4, 4, 1.4, C.rust, false, false);
      this.mover(r, x, y + 48, z - 2.5, 'spin', 1.3, 0, x);
    }
    this.commit(m);
  }

  // ---- 5. dust storm passage ------------------------------------------------
  private buildStorm(): void {
    const m = new VoxModel();
    const spots: [number, number, number][] = [[4640, -40, 96], [4820, 46, 120], [5010, -52, 88], [5200, 40, 132], [5380, -30, 100], [5560, 56, 84]];
    for (const [z, off, h] of spots) {
      const x = routeAt(z).cx + off;
      this.derrick(m, x, z, h);
    }
    // half-buried hauler wreck
    const wx = routeAt(4920).cx - 30, wy = this.g(wx, 4920);
    m.box(wx, wy + 6, 4920, 30, 12, 54, C.rust2); m.box(wx, wy + 15, 4904, 20, 8, 18, C.gunmetal); m.box(wx + 8, wy + 14, 4936, 6, 14, 6, C.graphite);
    this.banner(m, routeAt(5300).cx - 50, 5300, 38);
    this.commit(m);
  }

  // ---- 6. boss arena dressing -------------------------------------------------
  private buildArena(): void {
    const m = new VoxModel();
    for (const [x0, z] of [[-325, 6030], [325, 6050], [-350, 6850], [345, 6840]] as [number, number][]) {
      const x = x0 * ARENA_K, y = this.g(x, z);
      this.pylon(m, x, z, y, y + 90, 10);
      m.box(x, y + 94, z, 10, 5, 10, C.amber, true, false);
    }
    for (const [x, z] of [[-110, 6050], [130, 6840], [-325, 6430]] as [number, number][]) this.tank(m, x * ARENA_K, z, 9, 16, C.rust2);
    for (const [x, z] of [[70, 6010], [-70, 6010], [320, 6410]] as [number, number][]) this.banner(m, x * (z > 6100 ? ARENA_K : 1), z, 44);
    this.commit(m);
  }
}
