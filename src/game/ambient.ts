import * as THREE from 'three';
import { C } from '../palette';
import { BoltRenderer } from '../render/effects';
import { voxMaterial } from '../render/materials';
import { unitCube } from '../render/voxel';
import type { LevelId } from '../level/level';
import { routeAt } from '../level/terrain';
import { clamp, rand } from './types';
import type { World } from './world';

// 0.23: what is in the air and on the ground besides the fight. All of it is a suggestion.
//  G9  weather on every world, streaking past at flying speed
//  G5  a far battle in the sky behind the action
//  G7  scorch marks, craters and burning wrecks left where things blew up
// None of it can be hit, none of it hurts the ship and none of it comes any nearer.

interface Wx {
  n: number;                 // how many pieces at its thickest
  dust: number[];            // their colours: places in the world's own dust colours (0 to 3), or a colour itself
  vel: [number, number, number]; // how the air carries them (the ship's own speed does the rest)
  sway: number;              // how far they wander from side to side
  wid: number; min: number;  // how thick a piece is, and how short it can be
  glow?: boolean;            // embers and sparks are lit from within
  gust?: [number, number, number]; // comes and goes: every so many seconds, for so long, and how much is left between
  free?: number;             // how much of it there is in the open arena (the canyon funnels it), default 0.7
}
export const WEATHER: Record<LevelId, { name: string; kinds: Wx[] }> = {
  koran: { name: 'SAND GUSTS', kinds: [{ n: 140, dust: [0, C.pale, 2], vel: [-64, -5, -24], sway: 3, wid: 0.44, min: 2.6, gust: [10, 4.2, 0.16] }] },
  velta: { name: 'POLLEN AND RAIN', kinds: [
    { n: 54, dust: [0, 2, C.yellow], vel: [7, 4, 0], sway: 9, wid: 0.7, min: 0.7 },
    { n: 130, dust: [C.sky3, C.ice, C.pale], vel: [-16, -230, 0], sway: 0, wid: 0.2, min: 5, gust: [30, 12, 0] },
  ] },
  draxis: { name: 'FALLING ASH', kinds: [
    { n: 80, dust: [0, 1, 0], vel: [5, -16, 0], sway: 6, wid: 0.62, min: 0.6, gust: [14, 8, 0.45] },
    { n: 36, dust: [C.orange, C.amber, 3], vel: [0, 24, 0], sway: 4, wid: 0.45, min: 0.5, glow: true },
  ] },
  nexus: { name: 'BATTLE SMOKE', kinds: [
    { n: 56, dust: [1, 0, 1], vel: [12, 3, 0], sway: 5, wid: 0.7, min: 0.7 },
    { n: 26, dust: [C.orange, C.amber, C.pale], vel: [-6, -34, 0], sway: 2, wid: 0.32, min: 0.6, glow: true, gust: [7, 2.4, 0.2] },
  ] },
  lyria: { name: 'SNOW', kinds: [{ n: 150, dust: [0, C.white, 2], vel: [-20, -28, 0], sway: 7, wid: 0.58, min: 0.6, gust: [16, 7, 0.5] }] },
};

export const FAR_FIGHT = { groups: [[-0.34, 0.17, 640], [0.3, 0.13, 700], [2.6, 0.2, 660]] as [number, number, number][], each: 4, blastEvery: [6, 11] as [number, number] };
export const SCAR = { max: 48, blocks: 13, fallG: 170, burnNear: 460 };

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const mod = (a: number, n: number) => ((a % n) + n) % n;

interface FarShip { g: number; side: number; a: number; r: number; sp: number; ph: number; fireT: number; outT: number; pos: THREE.Vector3; dir: THREE.Vector3 }
interface Tracer { pos: THREE.Vector3; dir: THREE.Vector3; life: number; col: number }
interface Scar { x: number; y: number; z: number; r: number; burn: number; fT: number; sT: number }
interface Falling { x: number; z: number; t: number; r: number; burn: number }

export class Ambient {
  dull = new BoltRenderer(520, 0); // lines that are not lit from within: speed lines, weather, far silhouettes
  scarMesh: THREE.InstancedMesh;
  quiet = false;       // the hangar: no weather and no far battle
  weatherK = [0, 0];   // how thick each kind of weather is right now, 0 to 1
  drawn = { weather: 0, far: 0 };
  ships: FarShip[] = [];
  private tracers: Tracer[] = [];
  private blast = { t: 0, next: 5, pos: new THREE.Vector3(), fall: 0 };
  blasts = 0;
  scars: Scar[] = []; private slot = 0; private falling: Falling[] = [];
  private m4 = new THREE.Matrix4(); private col = new THREE.Color();

  constructor(private w: World) {
    const mat = voxMaterial({ rim: 0 });
    this.scarMesh = new THREE.InstancedMesh(unitCube(), mat, SCAR.max * SCAR.blocks);
    this.scarMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SCAR.max * SCAR.blocks * 3), 3);
    mat.vertexColors = false; this.scarMesh.frustumCulled = false; this.scarMesh.count = 0;
    FAR_FIGHT.groups.forEach((_, g) => { for (let i = 0; i < FAR_FIGHT.each; i++) this.ships.push({ g, side: i % 2, a: hash(g, i) * 6.28, r: 60 + hash(i, g + 3) * 50, sp: (0.5 + hash(g + 7, i) * 0.4) * (i % 2 ? 1 : -1), ph: hash(i + 2, g) * 6.28, fireT: 1 + hash(i, g) * 2, outT: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1) }); });
    for (let i = 0; i < 28; i++) this.tracers.push({ pos: new THREE.Vector3(), dir: new THREE.Vector3(), life: 0, col: 0 });
  }

  reset(): void {
    this.scars.length = 0; this.falling.length = 0; this.slot = 0; this.scarMesh.count = 0;
    for (const t of this.tracers) t.life = 0;
    this.blast.t = 0; this.blast.next = 5; this.blast.fall = 0; this.blasts = 0;
    for (const s of this.ships) s.outT = 0;
  }

  // ---- G7: what is left behind -------------------------------------------------------------------
  // Is this ground (and not the river, the lava or the sea)?
  dry(x: number, z: number): boolean {
    const w = this.w, g = w.ground(x, z), ch = w.def.terrain.channel;
    if (w.life?.water(x,z)) return false;
    if (!w.rails) return g > w.arena.seaY + 0.5;
    return !ch || routeAt(z).floor - g < ch.depth * 0.35;
  }
  // A scorch mark with a crater's rim at this spot on the ground, and a wreck burning in it for `burn` seconds.
  scar(x: number, z: number, r: number, burn = 0): boolean {
    const w = this.w;
    if (!this.dry(x, z)) return false;
    const y = w.ground(x, z), s: Scar = { x, y, z, r, burn, fT: 0, sT: 0 };
    const i0 = this.slot * SCAR.blocks, k = this.slot + this.scars.length * 0.37;
    this.scars[this.slot] = s; this.slot = (this.slot + 1) % SCAR.max;
    const put = (i: number, px: number, pz: number, sx: number, sy: number, sz: number, col: number, lift = 0) => {
      const gy = w.ground(px, pz);
      this.m4.makeScale(sx, sy, sz).setPosition(px, Math.abs(gy - y) < 6 ? gy + sy / 2 - 0.05 + lift : -9999, pz);
      this.scarMesh.setMatrixAt(i0 + i, this.m4); this.scarMesh.setColorAt(i0 + i, this.col.setHex(col));
    };
    const dark = [0x15110f, 0x221a16, 0x2e231c], ramp = w.def.theme.ramp;
    // the burnt ground: flat slabs, the middle one the biggest
    put(0, x, z, r * 1.1, 0.7, r * 1.1, dark[0]);
    for (let i = 1; i < 6; i++) { const a = hash(k, i) * 6.28, d = r * (0.45 + hash(i, k) * 0.5), q = r * (0.4 + hash(k + 1, i) * 0.45); put(i, x + Math.cos(a) * d, z + Math.sin(a) * d, q, 0.5, q * (0.7 + hash(i, k + 5) * 0.6), dark[1 + (i % 2)]); }
    // the rim thrown up round it
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + hash(k, 9) * 2, d = r * 0.78, q = r * (0.16 + hash(i + 3, k) * 0.12); put(6 + i, x + Math.cos(a) * d, z + Math.sin(a) * d, q, q * 0.8, q, ramp[i % 2]); }
    // what is left of the machine, if there was one
    if (burn > 0) { put(11, x - r * 0.12, z, r * 0.42, r * 0.2, r * 0.6, C.graphite); put(12, x + r * 0.18, z + r * 0.2, r * 0.2, r * 0.34, r * 0.24, C.gunmetal); }
    else { put(11, x, z, 0, 0, 0, 0); put(12, x, z, 0, 0, 0, 0); }
    this.scarMesh.count = Math.max(this.scarMesh.count, i0 + SCAR.blocks);
    this.scarMesh.instanceMatrix.needsUpdate = true; this.scarMesh.instanceColor!.needsUpdate = true;
    return true;
  }
  // Something shot down in the air: its wreck falls, carried on by its own speed, and burns where it lands.
  wreck(x: number, y: number, z: number, vz: number, size: number): void {
    const w = this.w;
    if (this.falling.length >= 8) return;
    let t = Math.sqrt((2 * Math.max(4, y - w.ground(x, z))) / SCAR.fallG);
    t = Math.sqrt((2 * Math.max(4, y - w.ground(x, z + vz * t))) / SCAR.fallG);
    for (let i = 0; i < 3; i++) w.particles.spawn({ x: x + rand(-2, 2), y: y + rand(-1, 1), z: z + rand(-2, 2), vx: rand(-5, 5), vy: rand(-3, 6), vz: vz + rand(-6, 6), life: t, s0: size * rand(0.28, 0.5), c0: i ? C.graphite : C.smoke, grav: SCAR.fallG, spin: rand(-7, 7), glow: 0 });
    this.falling.push({ x, z: z + vz * t, t, r: clamp(size * 0.9, 6, 13), burn: rand(8, 13) });
  }

  update(dt: number): void {
    const w = this.w, P = w.flight.pos, part = w.particles, dust = w.def.theme.dust;
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]; f.t -= dt;
      if (f.t > 0) continue;
      this.falling.splice(i, 1);
      if (w.life?.water(f.x,f.z)) { w.life.splash(f.x,f.z,f.r); continue; }
      if (!this.scar(f.x, f.z, f.r, f.burn)) continue;
      const y = w.ground(f.x, f.z);
      part.explosion(f.x, y + 2, f.z, 5, [C.orange, C.yellow, C.graphite]);
      for (let k = 0; k < 6; k++) part.spawn({ x: f.x + rand(-4, 4), y: y + 1, z: f.z + rand(-4, 4), vx: rand(-14, 14), vy: rand(6, 16), vz: rand(-14, 14), life: rand(0.6, 1.1), s0: 2.5, s1: 6, c0: dust[0], c1: dust[1], a0: 0.7, a1: 0, drag: 1.6, glow: 0 });
    }
    for (const s of this.scars) {
      if (!s || s.burn <= 0) continue;
      s.burn -= dt;
      const dz = s.z - P.z;
      if (dz < -60 || dz > SCAR.burnNear || Math.abs(s.x - P.x) > SCAR.burnNear) continue;
      const k = Math.min(1, s.burn / 2.5); s.fT -= dt; s.sT -= dt;
      if (s.fT <= 0) { s.fT = 0.07; part.spawn({ x: s.x + rand(-0.3, 0.3) * s.r, y: s.y + s.r * 0.2, z: s.z + rand(-0.3, 0.3) * s.r, vx: rand(-2, 2), vy: rand(12, 24) * k, vz: rand(-2, 2), life: rand(0.3, 0.55), s0: s.r * 0.24 * k + 0.6, s1: 0.4, c0: Math.random() < 0.4 ? C.yellow : C.orange, c1: C.red }); }
      if (s.sT <= 0) { s.sT = 0.22; part.spawn({ x: s.x + rand(-2, 2), y: s.y + s.r * 0.5, z: s.z + rand(-2, 2), vx: rand(-3, 3), vy: rand(14, 22), vz: rand(-3, 3), life: rand(1, 1.7), s0: 1.6, s1: s.r * 0.5, c0: C.smoke, c1: C.graphite, a0: 0.6, a1: 0, drag: 0.4, glow: 0 }); }
    }
    // the far battle
    for (const t of this.tracers) if (t.life > 0) { t.life -= dt; t.pos.addScaledVector(t.dir, 420 * dt); }
    this.blast.t = Math.max(0, this.blast.t - dt); this.blast.fall = Math.max(0, this.blast.fall - dt);
    for (const s of this.ships) {
      s.a += s.sp * dt; s.outT = Math.max(0, s.outT - dt); s.fireT -= dt;
      if (s.fireT <= 0 && s.outT <= 0) {
        s.fireT = rand(0.9, 2.6);
        for (let k = 0; k < 2; k++) { const t = this.tracers.find((q) => q.life <= 0); if (t) { t.life = 0.42; t.col = s.side ? C.red : C.cyan; t.dir.copy(s.dir); t.pos.copy(s.pos).addScaledVector(s.dir, 14 + k * 22).sub(P); } }
      }
    }
    this.blast.next -= dt;
    if (this.blast.next <= 0) {
      this.blast.next = rand(FAR_FIGHT.blastEvery[0], FAR_FIGHT.blastEvery[1]);
      const up = this.ships.filter((s) => s.outT <= 0), s = up[Math.floor(Math.random() * up.length)];
      if (s) { s.outT = rand(3, 5); this.blast.t = 0.4; this.blast.fall = 1.9; this.blast.pos.copy(s.pos).sub(P); this.blasts++; }
    }
  }

  begin(): void { this.dull.begin(); this.drawn.weather = 0; this.drawn.far = 0; }

  // Call between the bolt renderer's begin() and end(): the tracers and embers are lit, the rest is not.
  draw(): void {
    if (!this.quiet) { this.weather(); this.far(); }
    this.dull.end();
  }

  private weather(): void {
    const w = this.w, fl = w.flight, P = fl.pos, t = w.time, dust = w.def.theme.dust, rails = w.rails;
    const kinds = WEATHER[w.def.id].kinds;
    // a box of air round the ship (ahead of it on the rail): each piece keeps its place in the world and comes round again as the box moves on
    const ox = P.x - (rails ? 70 : 90), oy = P.y - 46, oz = P.z - (rails ? 12 : 90), sx = rails ? 140 : 180, sy = 92, sz = rails ? 130 : 180;
    for (let q = 0; q < kinds.length; q++) {
      const K = kinds[q];
      let k = 1;
      if (K.gust) { const ph = mod(t + q * 3.7, K.gust[0]) / K.gust[1]; k = K.gust[2] + (1 - K.gust[2]) * (ph < 1 ? Math.sin(ph * Math.PI) ** 0.6 : 0); }
      if (!rails) k *= K.free ?? 0.7;
      this.weatherK[q] = k;
      const R = K.glow ? w.boltR : this.dull, n = Math.round(K.n * k);
      for (let i = 0; i < n; i++) {
        const sp = 0.7 + hash(i, q + 11) * 0.6, sw = K.sway ? Math.sin(t * (0.8 + hash(i, 5) * 1.4) + i) * K.sway : 0;
        const x = ox + mod(hash(i, q) * sx + K.vel[0] * sp * t + sw - ox, sx), y = oy + mod(hash(i, q + 1) * sy + K.vel[1] * sp * t - oy, sy), z = oz + mod(hash(i, q + 2) * sz + K.vel[2] * sp * t - oz, sz);
        // how it moves past the camera: its own drift less the ship's speed
        v1.set(K.vel[0] * sp - fl.vel.x, K.vel[1] * sp - fl.vel.y, K.vel[2] * sp - fl.vel.z);
        const rel = v1.length(); if (rel < 1e-3) continue; v1.divideScalar(rel);
        if (i % 3 === 0 && y < w.ground(x, z) + 1) continue;
        const c = K.dust[i % K.dust.length];
        R.add(x, y, z, v1, clamp(rel * 0.034, K.min, 9), K.wid*.5, c < 4 ? dust[c] : c);
        this.drawn.weather++;
      }
    }
  }

  private far(): void {
    const w = this.w, P = w.flight.pos, R = w.boltR, D = this.dull;
    if (w.def.id === 'draxis' && w.rails && w.zone > 0 && w.zone < 4) return; // under the foundry roof there is no sky to see
    for (const s of this.ships) {
      const [az, el, dist] = FAR_FIGHT.groups[s.g];
      const ce = Math.cos(el), fx = Math.sin(az) * ce, fy = Math.sin(el), fz = Math.cos(az) * ce, rx = Math.cos(az), rz = -Math.sin(az);
      const ca = Math.cos(s.a), sa = Math.sin(s.a), u = Math.sin(s.a * 1.3 + s.ph) * s.r * 0.3;
      v2.copy(s.pos);
      s.pos.set(P.x + fx * dist + rx * ca * s.r + fx * sa * s.r * 0.5, P.y + fy * dist + u + fy * sa * s.r * 0.5, P.z + fz * dist + rz * ca * s.r + fz * sa * s.r * 0.5);
      // the way it is heading: along its loop (worked out, so the ship's own movement does not come into it)
      const d = Math.sign(s.sp);
      s.dir.set((-rx * sa + fx * ca * 0.5) * d, (Math.cos(s.a * 1.3 + s.ph) * 0.39 + fy * ca * 0.5) * d, (-rz * sa + fz * ca * 0.5) * d).normalize();
      if (s.outT > 0) continue;
      const body = s.side ? C.dusk : C.steel, wing = s.side ? C.darkred : C.white;
      D.add(s.pos.x, s.pos.y, s.pos.z, s.dir, 20, 4.4, body);
      v3.crossVectors(s.dir, UP).normalize();
      D.add(s.pos.x - s.dir.x * 3, s.pos.y - s.dir.y * 3, s.pos.z - s.dir.z * 3, v3, 18, 2.2, wing);
      R.add(s.pos.x - s.dir.x * 9, s.pos.y - s.dir.y * 9, s.pos.z - s.dir.z * 9, s.dir, 4, 2, s.side ? C.orange : C.cyan); // its engine
      this.drawn.far++;
    }
    for (const q of this.tracers) if (q.life > 0) R.add(P.x + q.pos.x, P.y + q.pos.y, P.z + q.pos.z, q.dir, 16, 2.2, q.col);
    const b = this.blast;
    if (b.t > 0) { const k = 1 - b.t / 0.4, sz = 8 + k * 26; v1.set(0, 1, 0); R.add(P.x + b.pos.x, P.y + b.pos.y, P.z + b.pos.z, v1, sz, sz, k < 0.3 ? C.pale : k < 0.65 ? C.yellow : C.orange); }
    if (b.fall > 0) { // what is left of it goes down trailing smoke
      const k = 1.9 - b.fall, y = b.pos.y - 9 * k - 16 * k * k; v1.set(0.2, -1, 0).normalize();
      D.add(P.x + b.pos.x + 4 * k, P.y + y, P.z + b.pos.z, v1, 5, 3, C.graphite);
      for (let i = 1; i < 5; i++) D.add(P.x + b.pos.x + 4 * k - i * 1.2, P.y + y + i * 7 * Math.min(1, k), P.z + b.pos.z, v1, 6, 2.2 - i * 0.3, i % 2 ? C.smoke : C.gunmetal);
    }
  }
}
