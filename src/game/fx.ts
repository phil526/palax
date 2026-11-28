import * as THREE from 'three';
import { C } from '../palette';
import { shared } from '../render/materials';
import { clamp, rand } from './types';
import type { World } from './world';

interface Light { x: number; y: number; z: number; r: number; g: number; b: number; rad: number; life: number; max: number }

// The colour grade for each area comes from the level's theme: per-channel gain, per-channel lift,
// saturation. The picture is snapped to the palette afterwards, so these shift which palette colours win.

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), tc = new THREE.Color();
const LINES = 30;
// What the light does at each step of a boss fight, on top of the area's own grade: the fight begins, a guard
// stage falls, the core opens, the boss rages, the last stand. A suggestion.
const FIGHT_LIGHT = [
  { mul: [1, 1, 1], add: [0, 0, 0], sat: 1 },
  { mul: [0.98, 0.97, 0.96], add: [0, 0, 0], sat: 1 },
  { mul: [0.96, 0.93, 0.9], add: [0.012, 0.004, 0], sat: 1.03 },
  { mul: [1, 0.89, 0.84], add: [0.03, 0, 0], sat: 1.08 },
  { mul: [1.02, 0.84, 0.78], add: [0.045, 0, 0], sat: 1.12 },
];

// Moving lights, speed lines, lightning, colour grade and the short cinematic touches.
export class Fx {
  private lights: Light[] = [];
  private nLights = 0;
  grade = { mul: [1, 1, 1], add: [0, 0, 0], sat: 1 };
  fightLight = 0; // which step of the fight's light is on (tests)
  flashFrame = 0; // seconds of white frame left after a big blast close by
  slowT = 0;      // seconds of slow motion left (real time; the game loop reads it)
  stopT = 0;      // 0.25 (W1): seconds the picture holds still after a kill (real time; the game loop reads it)
  speedK = 0;     // 0 to 1: how hard the speed lines show
  // lightning
  bolt = 0; strikes = 0; private boltNext = 2.5; private boltPts: THREE.Vector3[] = [];
  private lines: { a: number; r: number; d: number }[] = [];
  // 0.23 (G3): rings pushed through the picture by big blasts (up to four at a time)
  rings: { x: number; y: number; z: number; t: number; life: number; size: number }[] = [];
  ringCount = 0; // rings made this mission (tests)
  // 0.23 (G8): an impact frame: `frames` pictures in two flat tones with a burst of lines, then `t` seconds of the lines alone
  imp = { x: 0, y: 0, z: 0, frames: 0, t: 0, seed: 0, cd: 0, n: 0 };
  impactOn = true; // Settings: IMPACT FRAMES

  constructor(private w: World) {
    for (let i = 0; i < 40; i++) this.lights.push({ x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, rad: 0, life: 0, max: 1 });
    for (let i = 0; i < LINES; i++) this.lines.push({ a: Math.random() * Math.PI * 2, r: rand(9, 70), d: rand(-30, 240) });
    for (let i = 0; i < 9; i++) this.boltPts.push(new THREE.Vector3());
  }

  reset(): void {
    for (const l of this.lights) l.life = 0;
    this.flashFrame = 0; this.slowT = 0; this.stopT = 0; this.speedK = 0; this.bolt = 0; this.boltNext = 2.5; this.strikes = 0;
    this.rings.length = 0; this.ringCount = 0; Object.assign(this.imp, { frames: 0, t: 0, cd: 0, n: 0 });
    shared.uBolt.value = 0;
    for (const p of shared.uLP.value) p.set(0, 0, 0, 0);
  }

  get lightCount(): number { return this.nLights; }
  // A new world: take its first grade at once instead of drifting to it.
  snapGrade(): void { const g = this.w.def.theme.grades[0]; this.grade = { mul: [...g.mul], add: [...g.add], sat: g.sat }; }

  // A light that fades over `life` seconds (0 = this frame only).
  light(x: number, y: number, z: number, col: number, rad: number, life = 0, power = 1): void {
    let s = this.lights[0];
    for (const l of this.lights) { if (l.life <= 0) { s = l; break; } if (l.life * l.rad < s.life * s.rad) s = l; }
    tc.setHex(col);
    s.x = x; s.y = y; s.z = z; s.r = tc.r * power; s.g = tc.g * power; s.b = tc.b * power; s.rad = rad; s.life = life > 0 ? life : 1e-4; s.max = life > 0 ? life : 1e-4;
  }

  // Every explosion throws light; a big one close to the ship whites the frame out.
  boom(x: number, y: number, z: number, size: number, col: number = C.orange): void {
    this.light(x, y, z, col, 34 + size * 11, 0.22 + size * 0.022, 1.25);
    const d = Math.hypot(x - this.w.flight.pos.x, y - this.w.flight.pos.y, z - this.w.flight.pos.z);
    if (size >= 12 && d < 520) this.flashFrame = Math.max(this.flashFrame, 0.05);
    if (size >= 9 && d < 900) this.ring(x, y, z, size);
  }
  // G3: a blast this big pushes a ring through the air that bends the picture behind it.
  ring(x: number, y: number, z: number, size: number): void {
    if (this.rings.length >= 4) this.rings.shift();
    this.rings.push({ x, y, z, t: 0, life: 0.38 + size * 0.014, size }); this.ringCount++;
  }
  // G8: an impact frame for a blow that matters (a charged blast landing, a heavy going down, a boss part, a boss).
  // G8: an impact frame at this point. `must`: a boss going down gets its frame even straight after another.
  impact(x: number, y: number, z: number, must = false): void {
    const m = this.imp;
    if (!this.impactOn || (m.cd > 0 && !(must && m.cd < 0.45))) return;
    m.x = x; m.y = y; m.z = z; m.frames = 2; m.t = 0.16; m.seed = Math.random(); m.cd = 0.7; m.n++;
  }

  update(dt: number): void {
    const w = this.w, fl = w.flight, P = fl.pos;
    // the four lights that matter most from where the ship is
    const best: Light[] = [];
    for (const l of this.lights) {
      if (l.life <= 0) continue;
      best.push(l);
    }
    const score = (l: Light) => (l.rad * Math.min(1, l.life / l.max + 0.3)) / (1 + Math.hypot(l.x - P.x, l.y - P.y, l.z - P.z) / 300);
    best.sort((a, b) => score(b) - score(a));
    this.nLights = Math.min(4, best.length);
    for (let i = 0; i < 4; i++) {
      const l = best[i], lp = shared.uLP.value[i], lc = shared.uLC.value[i];
      if (!l) { lp.set(0, 0, 0, 0); continue; }
      const k = l.max > 1e-3 ? clamp(l.life / l.max, 0, 1) : 1;
      lp.set(l.x, l.y, l.z, l.rad * (0.7 + 0.3 * k)); lc.set(l.r * k, l.g * k, l.b * k);
    }
    for (const l of this.lights) if (l.life > 0) l.life -= l.max > 1e-3 ? dt : 1;
    this.flashFrame = Math.max(0, this.flashFrame - dt);
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t >= r.life) this.rings.splice(i, 1); }
    this.imp.cd = Math.max(0, this.imp.cd - dt);
    // colour grade drifts to the zone's look
    const G = w.def.theme.grades, g = G[w.zone] ?? G[0], e = Math.min(1, dt * 0.9);
    // 0.20 (A10): in a boss fight the light follows the fight: it dims and warms a step at each part of it and reddens when the boss rages
    const fp = w.rails || w.boss.state === 'dead' || w.boss.state === 'dormant' ? 0 : w.boss.last ? 4 : clamp(w.arenaPart, 0, 3), F = FIGHT_LIGHT[fp];
    this.fightLight = fp;
    for (let i = 0; i < 3; i++) { this.grade.mul[i] += (g.mul[i] * F.mul[i] - this.grade.mul[i]) * e; this.grade.add[i] += (g.add[i] + F.add[i] - this.grade.add[i]) * e; }
    this.grade.sat += (g.sat * F.sat - this.grade.sat) * e;
    // speed lines: a few faint ones at cruise on the rails, all of them with boost
    const want = !w.playerAlive ? 0 : fl.boosting ? 1 : w.rails && !fl.braking ? 0.15 : 0;
    this.speedK += (want - this.speedK) * Math.min(1, dt * (want ? 5 : 3));
    for (const l of this.lines) {
      l.d -= fl.speed * dt * 1.6;
      if (l.d < -34) { l.d = rand(170, 260); l.a = Math.random() * Math.PI * 2; l.r = rand(9, 70); }
    }
    // lightning in the dust storm: a jagged bolt well ahead and to one side, and the whole storm lit for a blink
    this.bolt = Math.max(0, this.bolt - dt);
    if (w.storm > 0.55 && w.playerAlive && w.def.theme.lightning) {
      this.boltNext -= dt;
      if (this.boltNext <= 0) { this.boltNext = rand(2.2, 5.5); this.strike(); }
    }
    const b = this.bolt;
    shared.uBolt.value = b > 0.2 ? 0.75 : b > 0.14 ? 0.1 : b > 0.08 ? 0.5 : b > 0 ? b * 3 : 0;
  }

  private strike(): void {
    const w = this.w, fl = w.flight, side = Math.random() < 0.5 ? -1 : 1;
    const x = fl.pos.x + side * rand(70, 210), z = fl.pos.z + rand(190, 330), g = w.ground(x, z);
    let px = x + rand(-40, 40), y = g + 330;
    const n = this.boltPts.length;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      this.boltPts[i].set(px + (x - px) * k + (i > 0 && i < n - 1 ? rand(-22, 22) : 0), y + (g - y) * k, z + (i > 0 && i < n - 1 ? rand(-14, 14) : 0));
    }
    this.bolt = 0.26; this.strikes++;
    this.light(x, g + 20, z, C.pale, 260, 0.3, 1.1);
    w.particles.sparks(x, g + 3, z, C.pale, 10, 70);
    w.thunder(Math.hypot(x - fl.pos.x, z - fl.pos.z), (x - fl.pos.x) * fl.right.x + (z - fl.pos.z) * fl.right.z > 0 ? 0.7 : -0.7);
  }

  // Lines drawn with the bolt renderer. Call between its begin() and end().
  draw(): void {
    const w = this.w, fl = w.flight, R = w.boltR, D = w.amb.dull; // D: lines that throw no halo
    if (this.speedK > 0.04) {
      const len = 5 + this.speedK * 26;
      for (let i = 0; i < LINES; i++) {
        const l = this.lines[i];
        if (i / LINES > this.speedK) continue;
        v1.copy(fl.pos).addScaledVector(fl.velDir, l.d).addScaledVector(fl.right, Math.cos(l.a) * l.r).addScaledVector(fl.up, Math.sin(l.a) * l.r * 0.7);
        if (v1.y < w.ground(v1.x, v1.z) + 1) continue;
        D.add(v1.x, v1.y, v1.z, fl.velDir, len, 0.13, i % 3 === 0 ? C.pale : C.sandHi);
      }
    }
    if (w.storm > 0.3) { // sand driven across the canyon
      v2.copy(fl.right).multiplyScalar(-0.94).addScaledVector(fl.velDir, -0.3).normalize(); v2.y -= 0.05; // blown across the picture
      for (let i = 0; i < LINES; i++) {
        const l = this.lines[i];
        if (i / LINES > w.storm * 0.8) continue;
        const sl = (l.a * 40 + w.time * 95) % 150 - 75;
        v1.copy(fl.pos).addScaledVector(fl.velDir, 20 + (l.d + 34) * 0.6).addScaledVector(fl.right, -sl).addScaledVector(fl.up, Math.sin(l.a * 3) * 34);
        if (v1.y < w.ground(v1.x, v1.z) + 1) continue;
        D.add(v1.x, v1.y, v1.z, v2, 7 + (i % 4) * 2, 0.16, w.def.theme.dust[i % 2 ? 0 : 2]);
      }
    }
    if (this.bolt > 0.08 && (this.bolt > 0.2 || this.bolt < 0.14)) {
      for (let i = 0; i < this.boltPts.length - 1; i++) {
        const a = this.boltPts[i], b = this.boltPts[i + 1];
        v1.copy(b).sub(a); const len = v1.length(); v1.divideScalar(len || 1);
        R.add((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, v1, len, 2.6, C.pale);
        R.add((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, v1, len, 5.5, C.sky3);
      }
    }
  }
}
