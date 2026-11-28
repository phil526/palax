import * as THREE from 'three';
import { PROP } from '../config';
import { C, D, L, N, V } from '../palette';
import type { LevelId } from '../level/level';
import { voxMaterial } from '../render/materials';
import { VoxModel } from '../render/voxel';
import { Target, rand } from './types';
import { LAST_WAVE_Z, type World } from './world';

// Scenery to use (0.22, idea C5, a suggestion): things standing beside the run that go up when they are
// shot and take out whatever is near them. A tank on a post at the side, a load slung under a lifter
// above, a loose block perched on a column. About one every 700 units of a run, up to four to an area, always in the same places.
// They hold still, they cannot be flown into and they do the ship no harm: the skill is to shoot one
// at the moment the formation ahead is level with it.

export type PropKind = 'tank' | 'cargo' | 'rock';
export interface Prop extends Target { kind: PropKind; zone: number; x: number; y: number; z: number; root: THREE.Group; body: THREE.Mesh; flash: number; near: number; bob: number; mat: THREE.ShaderMaterial }

interface Look { names: [string, string, string]; body: number; trim: number; dark: number; glow: number; warn: number; rock: number; rock2: number; post: number }
const LOOKS: Record<LevelId, Look> = {
  koran: { names: ['FUEL TANK', 'SLUNG CARGO', 'LOOSE ROCK'], body: C.rust2, trim: C.desert, dark: C.graphite, glow: C.amber, warn: C.red, rock: C.rust, rock2: C.desert2, post: C.gunmetal },
  velta: { names: ['SPORE POD', 'HANGING SEED', 'DEAD BOUGH'], body: V.violet, trim: V.leafHi, dark: V.earth1, glow: V.violetHi, warn: V.leaf, rock: V.root, rock2: V.earth1, post: V.moss },
  draxis: { names: ['FUEL TANK', 'SLAG LADLE', 'LOOSE SLAB'], body: D.ash, trim: D.ashHi, dark: D.bas1, glow: C.magma, warn: C.red, rock: D.bas2, rock2: D.bas1, post: D.bas2 },
  nexus: { names: ['POWER CELL', 'CONTAINER', 'LOOSE PLATE'], body: N.hull2, trim: N.hullHi, dark: N.hull0, glow: N.violetHi, warn: C.cyan, rock: N.hull3, rock2: N.hull1, post: N.hull1 },
  lyria: { names: ['FUEL DRUM', 'SUPPLY CRATE', 'ICE SHELF'], body: C.steel, trim: L.snow, dark: L.rock, glow: C.amber, warn: C.red, rock: L.ice2, rock2: L.ice3, post: L.ice1 },
};

function tank(k: Look): VoxModel {
  const m = new VoxModel();
  // a drum lying across the run, banded, with a lamp on top and a cradle under it
  m.box(0, 0, 0, 24, 13, 13, k.body, false, false); m.box(0, 0, 0, 20, 15, 10, k.trim, false, false); m.box(0, 0, 0, 20, 10, 15, k.trim, false, false);
  for (const x of [-11, 11]) m.box(x, 0, 0, 2, 14.4, 14.4, k.dark, false, false);
  for (const x of [-5, 5]) m.box(x, 0, 0, 3, 15.6, 15.6, k.warn, false, false);
  m.box(0, 0, -7.9, 4, 4, 0.8, k.glow, true, false);
  m.box(0, 8.6, 0, 3, 2.4, 3, k.dark, false, false); m.box(0, 10.4, 0, 2, 1.4, 2, k.glow, true, false);
  m.box(0, -8.6, 0, 16, 3, 9, k.dark, false, false);
  return m;
}
function cargo(k: Look): VoxModel {
  const m = new VoxModel();
  // the lifter above, the cable, and what hangs from it
  m.box(0, 24, 0, 16, 5, 16, k.dark, false, false); m.box(0, 27.4, 0, 22, 1.2, 4, k.trim, false, false); m.box(0, 27.4, 0, 4, 1.2, 22, k.trim, false, false); m.box(0, 20.8, 0, 4, 1.6, 4, k.glow, true, false);
  m.box(0, 13, 0, 1, 15, 1, k.dark, false, false);
  m.box(0, 0, 0, 14, 12, 14, k.body, false, false); m.box(0, 0, 0, 15, 3, 15, k.trim, false, false); m.box(0, 0, 0, 3, 13, 15, k.trim, false, false);
  m.box(0, 0, -7.4, 6, 6, 0.8, k.warn, false, false); m.box(0, 0, -7.9, 2.4, 2.4, 0.6, k.glow, true, false);
  return m;
}
function rock(k: Look): VoxModel {
  const m = new VoxModel();
  m.box(0, 0, 0, 22, 14, 20, k.rock, false, false); m.box(-3, 6, 1, 14, 6, 14, k.rock2, false, false); m.box(6, -6, -2, 12, 6, 14, k.rock2, false, false); m.box(-9, -2, 4, 8, 8, 10, k.rock, false, false);
  m.box(0, -8.4, 0, 12, 3, 12, k.dark, false, false);
  // the crack it will go at, lit so it reads from a distance
  m.box(1, -1, -10.3, 1.2, 9, 0.8, k.glow, true, false); m.box(-2.4, 2.6, -10.3, 6, 1.2, 0.8, k.glow, true, false);
  return m;
}

export class Props {
  group = new THREE.Group();
  list: Prop[] = [];
  used = 0; kills = 0; // set off, and what they took with them (tests, and the results)
  private hints = 0; private told = new Set<Prop>(); // the first two with something in reach are pointed out
  private mat = voxMaterial({ ink: true });
  private look: Look;
  private geos: Record<PropKind, THREE.BufferGeometry>;
  private built = false;

  constructor(private w: World, private id: LevelId) {
    const k = this.look = LOOKS[id];
    this.geos = { tank: tank(k).geometry(1), cargo: cargo(k).geometry(1), rock: rock(k).geometry(1) };
  }
  dispose(): void { this.mat.dispose(); for (const p of this.list) p.mat.dispose(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); }); }

  // Where they stand: a tank, a slung load and a loose block in turn, on alternate sides.
  private build(): void {
    this.built = true;
    const w = this.w, KINDS: PropKind[] = ['tank', 'cargo', 'rock'];
    let n = 0;
    for (const enc of w.encounters) {
      if (enc.zone > 4) continue;
      const z0 = Math.max(enc.trigZ + 200, 640), z1 = Math.min(enc.endZ, LAST_WAVE_Z) - 100;
      if (z1 - z0 < 200) continue;
      const count = Math.max(1, Math.min(PROP.perZone, Math.round((z1 - z0) / PROP.every)));
      for (let i = 0; i < count; i++, n++) {
        const kind = KINDS[n % 3], side = n % 2 ? 1 : -1;
        const zc = z0 + (z1 - z0) * ((i + 0.5) / count);
        for (const dz of [0, 70, -70, 140, -140, 210, -210]) {
          const at = this.site(kind, side, zc + dz) ?? this.site(kind, -side, zc + dz);
          if (at) { this.add(kind, enc.zone, at[0], at[1], at[2]); break; }
        }
      }
    }
  }
  // A place for one at this point on the route, or null if rock or a building is in the way there.
  private site(kind: PropKind, side: number, z: number): [number, number, number] | null {
    const w = this.w, r = w.railAt(z), fw = Math.min(r.hw, 120);
    const right = side * (kind === 'cargo' ? fw * 0.5 : kind === 'tank' ? Math.min(r.hw - 4, 104) : Math.min(r.hw, 112));
    const x = r.x - right, g = w.ground(x, z);
    const y = kind === 'cargo' ? r.y + 30 : kind === 'tank' ? Math.max(r.y - 8, g + 18) : Math.max(r.y + 20, g + 22);
    if (g > y - 12 || y - g > 190) return null;
    // clear of rock and buildings where it is, and a little way before and after it
    for (const dz of [-45, 0, 45]) if (w.level.solidAt(x, y, z + dz, 22) || w.ground(x, z + dz) > y - 12) return null;
    if (kind === 'cargo' && w.level.solidAt(x, y + 24, z, 14)) return null;
    if (kind !== 'cargo') for (let yy = g + 10; yy < y; yy += 16) if (w.level.solidAt(x, yy, z, 6)) return null;
    return [x, y, z];
  }
  private add(kind: PropKind, zone: number, x: number, y: number, z: number): void {
    const self = this, k = this.look, g = this.w.ground(x, z);
    const mat = voxMaterial({ ink: true });
    const root = new THREE.Group(), body = new THREE.Mesh(this.geos[kind], mat);
    root.position.set(x, y, z); root.add(body);
    if (kind !== 'cargo') {
      // what it stands on, down to the ground (left standing when the thing on it has gone)
      const h = Math.max(4, y - 9 - g), post = new VoxModel();
      if (kind === 'tank') { post.box(0, -h / 2, 0, 3, h, 3, k.post, false, false); post.box(0, -h + 1, 0, 9, 2, 9, k.dark, false, false); post.sym(4, -3, 0, 1.4, 8, 1.4, k.post, false, false); }
      else { post.box(0, -h / 2, 0, 11, h, 11, k.rock2, false, false); post.box(1, -h * 0.7, -1, 14, h * 0.5, 13, k.rock, false, false); post.box(0, -h + 2, 0, 18, 4, 17, k.rock, false, false); }
      const pm = post.mesh(this.mat, 1); pm.position.set(x, y - 9, z); this.group.add(pm);
    }
    this.group.add(root);
    const p: Prop = {
      pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), radius: kind === 'rock' ? 13 : 11, hp: PROP.hp, maxHp: PROP.hp, alive: true, targetable: false, role: 'prop',
      name: k.names[kind === 'tank' ? 0 : kind === 'cargo' ? 1 : 2], kind, zone, x, y, z, root, body, flash: 0, near: 0, bob: rand(0, 6), mat,
      hit(dmg: number, at: THREE.Vector3) { self.hit(p, dmg, at); },
    };
    this.list.push(p);
  }

  // A new attempt: everything ahead of where the ship starts is put back.
  reset(afterZ: number): void {
    if (!this.built) this.build();
    this.used = 0; this.kills = 0; this.hints = 0; this.told.clear();
    for (const p of this.list) {
      const back = p.z > afterZ;
      p.alive = back; p.hp = p.maxHp; p.targetable = false; p.flash = 0; p.near = 0; p.root.visible = back; p.mat.uniforms.uFlash.value = 0; p.pos.set(p.x, p.y, p.z);
    }
  }

  update(dt: number): void {
    const w = this.w, P = w.flight.pos, t = w.time;
    for (const p of this.list) {
      if (!p.alive) continue;
      const ahead = p.z - P.z;
      p.targetable = w.rails && ahead > 12 && ahead < PROP.see;
      if (ahead < -160 || ahead > 1500) { p.root.visible = ahead > 0; continue; }
      p.root.visible = true;
      p.flash = Math.max(0, p.flash - dt * 6);
      // a slung load swings a little; a tank's lamp and a block's crack pulse brighter when something is in reach
      if (p.kind === 'cargo') { p.root.rotation.z = Math.sin(t * 1.3 + p.bob) * 0.06; p.root.rotation.x = Math.sin(t * 0.9 + p.bob) * 0.04; }
      p.near = 0;
      if (p.targetable) for (const e of w.enemies) if (e.alive && e.enc < 5 && !e.cloaked && this.reach(p, e.pos) < PROP.radius + e.radius) p.near++;
      if (p.near > 1 && this.hints < 2 && !this.told.has(p) && ahead < 520 && w.playerAlive) { this.hints++; this.told.add(p); w.say(p.name + ': SHOOT IT NOW', C.amber, 2.2); }
      p.mat.uniforms.uFlash.value = p.flash > 0.3 ? 1 : p.near > 0 && Math.sin(t * 16) > 0 ? 0.35 : 0;
    }
  }
  // How far something is from where this one will go off (a loose block comes down, so it reaches lower).
  private reach(p: Prop, at: THREE.Vector3): number { return Math.hypot(at.x - p.x, (at.y - (p.kind === 'rock' ? p.y - 24 : p.y)) * (p.kind === 'rock' ? 0.7 : 1), at.z - p.z); }

  private hit(p: Prop, dmg: number, at: THREE.Vector3): void {
    const w = this.w;
    if (!p.alive || !p.targetable) return;
    p.hp -= dmg; p.flash = 1;
    w.particles.sparks(at.x, at.y, at.z, this.look.glow, 4, 40); w.audio.hit(at);
    if (p.hp <= 0) this.setOff(p);
  }
  // It goes up, and everything within reach goes with it. The ship is never hurt by one.
  setOff(p: Prop): void {
    const w = this.w, k = this.look;
    if (!p.alive) return;
    p.alive = false; p.targetable = false; p.hp = 0; p.root.visible = false; this.used++;
    w.dropMark(p);
    const cols = p.kind === 'rock' ? [k.rock, k.rock2, k.dark] : [k.glow, C.pale, k.dark];
    w.particles.explosion(p.x, p.y, p.z, p.kind === 'rock' ? 16 : 24, cols);
    if (p.kind === 'rock') {
      // the block breaks up and comes down on whatever is under it
      for (let i = 0; i < 22; i++) w.particles.spawn({ x: p.x + rand(-12, 12), y: p.y + rand(-8, 8), z: p.z + rand(-12, 12), vx: rand(-46, 46), vy: rand(-30, 40), vz: w.flight.vel.z * 0.4 + rand(-30, 30), life: rand(1, 1.9), s0: rand(4, 9), s1: 3, c0: i % 2 ? k.rock : k.rock2, grav: 150, drag: 0.2, spin: rand(-7, 7) });
      w.audio.crush(p.pos); w.audio.slam(p.pos);
    } else {
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; w.particles.spawn({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * 120, vy: rand(-20, 60), vz: Math.sin(a) * 120 + w.flight.vel.z * 0.5, life: rand(0.5, 0.9), s0: 6, s1: 14, c0: C.pale, c1: k.glow, a0: 0.9, a1: 0, drag: 2 }); }
      w.audio.explosion(true, p.pos);
    }
    w.fx.light(p.x, p.y, p.z, k.glow, 280, 0.5, 1.4); w.shake(0.7);
    let n = 0;
    for (const e of [...w.enemies]) {
      if (!e.alive || e.enc >= 5 || this.reach(p, e.pos) > PROP.radius + e.radius) continue;
      const big = e.kind === 'gunship' || e.kind === 'phase' || e.kind === 'scythe';
      e.hit(big ? PROP.big : PROP.dmg, e.pos);
      if (!e.alive) n++;
    }
    this.kills += n; w.stats.scenery = (w.stats.scenery ?? 0) + n;
    if (n >= 2) w.fx.impact(p.x, p.y, p.z);
    if (p.y - w.ground(p.x, p.z) < 130) w.amb.scar(p.x, p.z, 17, p.kind === 'rock' ? 0 : 7); // 0.23 (G7)
    if (n > 0) { w.stats.score += PROP.score * n; w.say(p.name + ': ' + n + ' DOWN  +' + PROP.score * n, C.amber, 2.2); }
    else w.say(p.name + ' WASTED: NOTHING WAS NEAR IT', C.steel, 1.8);
  }
}
