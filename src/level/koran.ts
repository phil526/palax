import * as THREE from 'three';
import { C } from '../palette';
import { JACKAL_MARK } from '../entities/models';
import { VoxModel } from '../render/voxel';
import { terrainMaterial, voxMaterial } from '../render/materials';
import { PAD, Terrain, routeAt } from './terrain';

export interface AABB { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }

export const ZONES = [
  { name: 'CANYON RIM', z: -600 },
  { name: 'NARROW CANYON', z: 900 },
  { name: 'BROKEN MINING BRIDGE', z: 2350 },
  { name: 'RAIDER OUTPOST', z: 3350 },
  { name: 'DUST STORM', z: 4450 },
  { name: 'SCRAP-HAULER ARENA', z: 5780 },
];

export const BOSS_POS = new THREE.Vector3(0, 12, 6430);
export const START = new THREE.Vector3(0, 310, -60);
export const CHECKPOINT = new THREE.Vector3(0, 150, 5560);
export const STORM = { z0: 4420, z1: 5720 };
export const FLAK = { z0: 950, z1: 5700, y: 272 };
export const BOUNDS = { x: 590, z0: -470, z1: 7000, y: 540 };

// Koran — Canyon Run: terrain plus box-built industrial structures.
export class Koran {
  terrain = new Terrain();
  group = new THREE.Group();
  solids: AABB[] = [];
  private buckets = new Map<number, AABB[]>();
  turretBridge = new THREE.Vector3();
  turretOutpost = new THREE.Vector3();
  padPos = new THREE.Vector3(PAD.x, PAD.y, PAD.z);
  private mat = voxMaterial();
  private rockMat = terrainMaterial();

  constructor() {
    this.group.add(this.terrain.group);
    this.buildRim();
    this.buildNarrows();
    this.buildBridge();
    this.buildOutpost();
    this.buildStorm();
    this.buildArena();
  }

  private g(x: number, z: number): number { return this.terrain.heightAt(x, z); }

  // First x from the route centre outward where the ground rises above minH.
  private wallX(z: number, side: number, minH: number): number {
    const p = routeAt(z);
    for (let d = 0; d < 420; d += 6) { const x = p.cx + side * d; if (this.g(x, z) > minH) return x; }
    return p.cx + side * 420;
  }

  private commit(m: VoxModel, rock = false): void {
    if (!m.boxes.length) return;
    const mesh = m.mesh(rock ? this.rockMat : this.mat, 1);
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    for (const b of m.boxes) {
      if (!b.solid) continue;
      const a: AABB = { x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y - b.h / 2, y1: b.y + b.h / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 };
      this.addSolid(a);
    }
  }

  addSolid(a: AABB): void {
    this.solids.push(a);
    for (let k = Math.floor(a.z0 / 120); k <= Math.floor(a.z1 / 120); k++) {
      let l = this.buckets.get(k); if (!l) { l = []; this.buckets.set(k, l); } l.push(a);
    }
  }

  // Structure box overlapping a sphere, if any.
  solidAt(x: number, y: number, z: number, r: number): AABB | null {
    const l = this.buckets.get(Math.floor(z / 120));
    if (!l) return null;
    for (const a of l) {
      if (x > a.x0 - r && x < a.x1 + r && y > a.y0 - r && y < a.y1 + r && z > a.z0 - r && z < a.z1 + r) return a;
    }
    return null;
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
    // rim as a stepped circle, buckets every few steps
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = Math.round(Math.cos(a) * r / 3) * 3, py = Math.round(Math.sin(a) * r / 3) * 3;
      m.box(x + px, cy + py, z, 4, 4, 5, i % 2 ? C.gunmetal : C.graphite, false, i % 2 === 0);
      if (i % 5 === 0) m.box(x + Math.cos(a) * (r + 3.5), cy + Math.sin(a) * (r + 3.5), z, 5, 5, 7, C.rust2, false, false);
    }
    // eight stepped spokes
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      for (let d = 5; d < r - 2; d += 3) m.box(x + Math.cos(a) * d, cy + Math.sin(a) * d, z, 2.4, 2.4, 2.4, C.steel, false, false);
    }
    m.box(x, cy, z - 3.4, 3, 3, 1, C.teal, true, false);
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
    this.derrick(m, -300, 240, 70); this.derrick(m, 320, 520, 60);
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
      rock.box(cx, 174, z, w, 24, 36, 0);
      rock.box(cx + w * 0.3, 158, z + 3, w * 0.4, 12, 30, 0);
      rock.box(cx - w * 0.32, 160, z - 2, w * 0.36, 12, 28, 0);
      rock.box(cx, 190, z + 2, w * 0.7, 10, 24, 0);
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
    for (const x of [gapL + 46, gapR - 52]) this.pylon(m, x, z, this.g(x, z), deckY - 3, 14);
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
    this.turretBridge.set(tx + 4, ty + 1.5, tz + 4);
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
    this.turretOutpost.set(tx, ty + 1.5, tz);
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
    for (const [bx, bz, bh] of [[cx - 30, cz - 60, 40], [cx + 80, cz + 80, 44], [cx - 100, cz - 30, 36], [cx + 30, cz + 60, 40], [cx - 170, cz - 150, 46], [cx + 190, cz - 60, 42]] as [number, number, number][]) this.banner(m, bx, bz, bh);
    // shanties on the wall ledges
    for (const [z, side] of [[3620, 1], [3780, -1], [4100, 1], [4220, -1]] as [number, number][]) {
      const x = this.wallX(z, side, 60) + side * 16, y = this.g(x, z);
      this.hut(m, x, y, z, 18, 11, 16, side > 0 ? C.sand : C.rust2);
      this.banner(m, x - side * 12, z + 10, 28, y);
    }
    // wind pumps
    for (const [x, z] of [[cx - 200, cz - 60], [cx + 210, cz + 190]] as [number, number][]) {
      const y = this.g(x, z); m.box(x, y + 24, z, 3, 48, 3, C.gunmetal);
      m.box(x, y + 48, z + 2.5, 26, 3, 1, C.pale, false, false); m.box(x, y + 48, z + 2.5, 3, 26, 1, C.pale, false, false);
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
    for (const [x, z] of [[-290, 6030], [290, 6050], [-310, 6790], [305, 6780]] as [number, number][]) {
      const y = this.g(x, z);
      this.pylon(m, x, z, y, y + 90, 10);
      m.box(x, y + 94, z, 10, 5, 10, C.amber, true, false);
    }
    for (const [x, z] of [[-110, 6050], [130, 6760], [-280, 6430]] as [number, number][]) this.tank(m, x, z, 9, 16, C.rust2);
    for (const [x, z] of [[70, 6010], [-70, 6010], [270, 6410]] as [number, number][]) this.banner(m, x, z, 44);
    this.commit(m);
  }
}
