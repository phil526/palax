import * as T from 'three';
import { Batch, steel, black, iron, gold, ochre, blue } from '../level/koranModels';
import { C } from '../palette';
import { clamp, rand, type Target } from './types';
import type { World } from './world';
import type { CombatEffects } from './combatEffects';

const axis = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3();
type Danger = 'steam' | 'doors' | 'rock' | 'laser' | 'field' | 'pipe';
const stations: [number, Danger, number][] = [
  [1040, 'steam', 0],
  [2210, 'rock', -1],
  [2870, 'doors', 1],
  [3620, 'pipe', 1],
  [5090, 'laser', 0],
  [5650, 'field', -1],
  [6330, 'steam', 0],
  [7160, 'pipe', -1],
  [7890, 'rock', 1],
  [8510, 'doors', -1],
  [9560, 'laser', 0],
];
type Station = { kind: Danger; z: number; side: number; gate: T.Group; hit: boolean; core?: Target };
export function beam(w: World, start: T.Vector3, end: T.Vector3, width: number, color: number) {
  axis.subVectors(end, start);
  const length = axis.length();
  if (length < 0.01) return;
  w.boltR.add(
    (start.x + end.x) / 2,
    (start.y + end.y) / 2,
    (start.z + end.z) / 2,
    axis.divideScalar(length),
    length * 1.04,
    width,
    color,
  );
}

// Scenery still has the original collision grid. Only the marked parts of the
// defences can hurt the pilot, once per crossing. The safe opening is always visible.
export class KoranDefences {
  stations: Station[] = [];
  hint = '';
  distance = 0;
  constructor(
    private w: World,
    private fx: CombatEffects,
  ) {
    for (const [z, kind, side] of stations) {
      const gate = new T.Group(),
        r = w.railAt(z),
        s: Station = { z, kind, gate, side, hit: false };
      gate.position.set(r.x, r.y, z);
      fx.group.add(gate);
      this.stations.push(s);
      const mesh = (kit: Batch) => {
        const m = new T.Mesh(kit.geo(), fx.metal);
        gate.add(m);
        return m;
      };
      if (kind === 'doors') {
        for (const dir of [-1, 1]) {
          const kit = new Batch();
          kit.pod(dir * 110, 0, 0, 220, 213, 16, black);
          for (let j = -4; j <= 4; j++) {
            kit.pod(dir * 106, j * 23, 0, 205, 21, 20, j % 2 ? steel : iron);
            kit.box(dir * 13, j * 23, -11, 18, 12, 2, ochre, 0, dir * 0.42);
            kit.box(dir * 27, j * 23, -11, 3, 18, 2, black);
          }
          kit.box(dir * 2, 0, -10, 3, 202, 4, 0xff5331, 1);
          mesh(kit);
        }
      } else if (kind === 'steam') {
        const kit = new Batch();
        for (let i = -4; i <= 4; i++) {
          kit.cyl(i * 20, -91, 0, 9, 24, steel);
          kit.cyl(i * 20, -81, 0, 10, 4, ochre);
          kit.cyl(i * 20, -78, 0, 8, 3, blue, 1);
        }
        mesh(kit);
      } else if (kind === 'rock') {
        const kit = new Batch();
        for (let j = 0; j < 13; j++)
          kit.rock(32 * Math.sin(j * 4), 23 * Math.sin(j * 5), 16 * Math.cos(j), 16 + j, 14 + j, 15 + j, 0xcf703c, 0, j);
        mesh(kit);
      } else if (kind === 'laser' || kind === 'field') {
        for (const k of [-1, 1]) {
          const kit = new Batch();
          kit.cyl(0, 0, 0, 5, 201, black);
          for (let j = -3; j <= 3; j++) kit.cyl(0, j * 27, 0, 6, 4, ochre);
          kit.cyl(0, 0, 0, 5.4, 16, 0xff3052, 1);
          mesh(kit).position.x = kind === 'field' ? (k === 1 ? side * 183 : 0) : k * 186;
        }
      }
      if (kind === 'pipe' || kind === 'field') {
        const kit = new Batch(),
          dx = kind === 'pipe' ? side * 104 : 0,
          dy = kind === 'pipe' ? -13 : 0;
        if (kind === 'pipe') {
          kit.cyl(dx, -56, 0, 7, 87, steel);
          kit.cyl(dx + side * 52, dy, 0, 6, 105, ochre, 0, 0, Math.PI / 2);
        }
        kit.pod(dx, dy, 0, 22, 26, 20, black);
        kit.ring(dx, dy, -11, 10, gold, 1);
        kit.bulb(dx, dy, -11, 8, 8, 5, 0xff4815, 1);
        const fuse = mesh(kit);
        const core: Target = {
          name: kind === 'field' ? 'GRID RELAY' : 'FUEL LINE',
          role: 'prop',
          hp: 16,
          maxHp: 16,
          radius: 13,
          alive: true,
          targetable: true,
          pos: new T.Vector3(r.x + dx, r.y + dy, z - 11),
          vel: new T.Vector3(),
          hit: (damage) => {
            if (!core.alive) return;
            core.hp = Math.max(0, core.hp - damage);
            const p = core.pos;
            w.particles.sparks(p.x, p.y, p.z, gold, 8, 41);
            if (core.hp) return;
            core.alive = core.targetable = false;
            fuse.visible = false;
            w.particles.explosion(p.x, p.y, p.z, 21, [iron, ochre, black]);
            w.audio.explosion(true, p);
            fx.wave(p, kind === 'pipe' ? 152 : 68, kind === 'pipe' ? gold : blue);
            w.combat?.award(kind === 'pipe' ? 'FUEL LINE' : 'GRID DOWN', 150, p);
            if (kind === 'pipe')
              for (const foe of [...w.enemies]) if (foe.alive && foe.pos.distanceTo(p) < 165) foe.hit(85, foe.pos);
          },
        };
        s.core = core;
      }
    }
    this.reset();
  }
  reset() {
    this.hint = '';
    for (const s of this.stations) {
      s.gate.visible = false;
      s.hit = false;
      if (s.core) {
        s.core.hp = s.core.maxHp;
        s.core.alive = s.core.targetable = true;
        s.gate.children.forEach((c) => (c.visible = true));
      }
    }
  }
  targets() {
    for (const { core } of this.stations)
      if (core?.alive && core.pos.z > this.w.flight.pos.z + 8 && core.pos.distanceTo(this.w.flight.pos) < 630)
        this.w.targets.push(core);
  }
  update(dt: number) {
    const w = this.w,
      fl = w.flight,
      p = fl.pos;
    this.hint = '';
    for (const s of this.stations) {
      const { z, gate, side, kind } = s,
        d = z - p.z,
        x = p.x - gate.position.x,
        y = p.y - gate.position.y;
      gate.visible = d < 1060 && d > -60;
      if (!gate.visible) continue;
      const k = T.MathUtils.smoothstep(390 - d, 0, 328),
        gx = gate.position.x,
        gy = gate.position.y;
      let danger = false,
        msg = '';
      if (kind === 'doors') {
        const width = 193 - 122 * k,
          mid = side * 52 * k;
        gate.children[0].position.x = mid - width;
        gate.children[1].position.x = mid + width;
        danger = Math.abs(x - mid) > width - 6;
        msg = 'BLAST DOORS   /   BEAR ' + (side > 0 ? 'LEFT' : 'RIGHT');
      } else if (kind === 'rock') {
        const h = 211 - 224 * T.MathUtils.smoothstep(345 - d, 0, 358);
        const m = gate.children[0];
        m.position.set(side * 44, h, 0);
        m.rotation.set(k * 2, k * 1.4, k * 0.93);
        danger = Math.abs(x - side * 44) < 62 && Math.abs(y - h) < 50;
        msg = 'ROCKFALL   /   BREAK ' + (side > 0 ? 'RIGHT' : 'LEFT');
        if (d < 350 && Math.random() < dt * 23)
          w.particles.spawn({
            x: gx + side * 44 + rand(-46, 46),
            y: gy + h,
            z,
            vx: rand(-14, 14),
            vy: -49,
            life: 1.5,
            grav: 89,
            spin: 7,
            c0: ochre,
            s0: rand(2, 7),
            glow: 0,
          });
      } else if (kind === 'steam') {
        const h = -60 + 77 * k;
        danger = Math.abs(x) < 92 && y < h;
        msg = 'STEAM VENTS   /   CLIMB';
        for (let i = -4; i <= 4; i++) {
          const u = gx + i * 20;
          beam(
            w,
            a.set(u, gy - 78, z),
            b.set(u + Math.sin(w.time * 7 + i) * 2, gy + h, z),
            10 + Math.sin(i + w.time * 13) * 2,
            0x9cd9f3,
          );
          if (Math.random() < dt * 16)
            w.particles.spawn({
              x: u + rand(-5, 5),
              y: gy + h - 27,
              z,
              vy: 51,
              vx: 5,
              life: 0.85,
              s0: 7,
              s1: 20,
              c0: 0xd5faff,
              a0: 0.72,
              a1: 0,
              glow: 0.06,
            });
        }
      } else if (kind === 'laser') {
        const h = Math.sin(d * 0.012) * 27;
        for (const c of gate.children) c.position.y = h;
        beam(w, a.set(gx - 188, gy + h, z), b.set(gx + 188, gy + h, z), 6, 0xff143e);
        beam(w, a, b, 2, 0xfff8cc);
        danger = Math.abs(y - h) < 10;
        msg = 'SWEEP LASER   /   CLIMB OR DIVE';
      } else if (kind === 'field' && s.core?.alive) {
        for (let row = -4; row <= 4; row++) {
          a.set(gx, gy + row * 19, z);
          for (let i = 1; i <= 7; i++) {
            b.set(gx + i * side * 26, gy + row * 19 + 5 * Math.sin(w.time * 16 + i * 19 + row), z);
            beam(w, a, b, 2.4, 0x956fff);
            a.copy(b);
          }
        }
        danger = x * side > -5;
        msg = 'SHOOT RELAY   /   OR BREAK ' + (side > 0 ? 'RIGHT' : 'LEFT');
      }
      if (msg && d > 0 && d < 355) {
        this.hint = msg;
        this.distance = Math.ceil(d);
      }
      if (!s.hit && d <= 4 && d >= -9 && w.playerAlive) {
        s.hit = true;
        if (danger && !fl.deflecting) {
          w.damagePlayer(9, gate.position);
          w.particles.sparks(p.x, p.y, p.z, C.orange, 14, 38);
        } else if (msg) w.combat?.award('CLEAR', 75, p);
      }
    }
  }
}
