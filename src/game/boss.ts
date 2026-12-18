import { BOSS_RADIO } from '../story';
import * as THREE from 'three';
import { BOSS, FIRE } from '../config';
import { C } from '../palette';
import { TURRET_SCALE } from '../entities/models';
import { RIG, RIG_SCALE as RS, alloy, boulder, crane, lampSet, moving, rigBird, rigHull, rigPennant, turbine } from '../entities/scraphauler';
import { voxMaterial } from '../render/materials';
import { AABB, BOSS_POS } from '../level/level';
import type { BoltRenderer } from '../render/effects';
import { Enemy } from './enemies';
import { Charge, Marker, Patterns, Stagger, WEAK_K } from './patterns';
import { D2R, Target, clamp, ease, rand } from './types';
import type { World } from './world';

export type BossState = 'dormant' | 'turrets' | 'systems' | 'opening' | 'core' | 'dying' | 'dead';

const TSCALE = 1.9; // the rig's turrets are bigger than the canyon's
const DIE = 6.2; // seconds from the last hit on the core to the final blast
const DRIVE = 46; // how far the rig crawls either side of its start
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion();
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// One grinder arm: shoulder, upper arm, forearm and a spinning drum. 0 idle, 1 raise, 2 smash, 3 grind, 4 recover.
interface Arm {
  tgt: Wpn; // 0.19: the arm can be shot off at the elbow
  sx: number; root: THREE.Group; boom: THREE.Group; fore: THREE.Group; drum: THREE.Mesh;
  yaw: number; a: number; b: number; a0: number; b0: number; phase: number; t: number; cd: number; struck: boolean;
  tip: THREE.Vector3; elbow: THREE.Vector3; shoulder: THREE.Vector3;
}
// One of the rig's exposed systems: the radar mast or a lift fan. Shot down between the turrets and the core.
interface Sys extends Target { mesh: THREE.Object3D; mat: THREE.ShaderMaterial; stub: THREE.Mesh | null; flash: number; fire: number; }
const SYS_HP = { radar: 90, fan: 55 };
// 0.19: a weapon that can be shot off at any time (a grinder arm, the missile rack). It does not have to be destroyed.
interface Wpn extends Target { flash: number }
const WPN_HP = { arm: 150, rack: 120 };
interface Rock { mesh: THREE.Mesh; lz: number; front: boolean; sx: number; s: number; grow: number; alive: boolean }
// 0.34: one of the rig's four legs. `local` is how far the foot stands ahead (+z) of its place under the hip, in model
// units; `plant` is where it was put down, measured the same way along the arena, so a planted foot stays on its spot
// while the body moves over it. `k` runs 0 to 1 through a step.
const LEGV = new THREE.Vector3(), LA = new THREE.Vector3(), LB = new THREE.Vector3(), LC = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
interface Leg { sx: number; zc: number; front: boolean; pair: number; thigh: THREE.Mesh; shin: THREE.Mesh; foot: THREE.Mesh; local: number; plant: number; lift: number; stepping: boolean; k: number; from: number; to: number; dur: number }

// Distance from p to the segment a-b.
function segDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): number {
  v2.copy(b).sub(a); const l2 = v2.lengthSq();
  const k = l2 > 0 ? clamp(v3.copy(p).sub(a).dot(v2) / l2, 0, 1) : 0;
  return v3.copy(a).addScaledVector(v2, k).distanceTo(p);
}

// Scrap-Hauler Command Rig: knock out both turrets, then its exposed systems (the radar mast that
// guides its missiles and the four lift fans that keep the core's shutters shut), then the
// command core. It crawls on its treads, swings two grinder arms, watches the ship and comes
// apart as it is shot up. (The brief names the three steps; which systems they are is a suggestion.)
export class ScrapHauler {
  group = new THREE.Group();
  field = new THREE.Group(); // boulders on the arena floor, in world space
  state: BossState = 'dormant';
  turrets: Enemy[] = [];
  systems: Sys[] = [];
  core: Target;
  coreMesh: THREE.Mesh;
  coreMat: THREE.ShaderMaterial;
  hullMat: THREE.ShaderMaterial;
  shield: THREE.Mesh;
  shieldUp = true;
  // moving parts
  lights: THREE.Mesh;
  beacons: THREE.Mesh;
  jaw: THREE.Mesh;
  radar: THREE.Mesh;
  crane: THREE.Mesh;
  furnace: THREE.Mesh;
  legs: Leg[] = [];
  steps = 0;
  private idleT = 0;
  private bob = 0; // 0.34: it walks; `steps` counts feet put down
  eyes: THREE.Mesh[] = [];
  eyesRage: THREE.Mesh[] = [];
  eyeDead = [false, false];
  plates: THREE.Mesh[] = [];
  private internals: THREE.Mesh[] = [];
  private sweepT = 6;
  plateOn = [true, true, true, true];
  private plateCols: number[][] = [];
  arms: Arm[] = [];
  fireOn: boolean[] = RIG.fires.map(() => false);
  plinthMat: THREE.ShaderMaterial;
  sponsonMats: THREE.ShaderMaterial[] = []; // parts that flash white when hit
  jawOpen = 0;
  jawWant = 0;
  private jawFall = { on: false, vy: 0, landed: false };
  rise = 0; // turrets: 0 stowed in their sponsons, 1 raised
  power = 0; // 0 asleep, 1 fully awake (fills the boss bar during the intro)
  rage = false; // the last third of the core's armour
  roarT = 0;
  breathT = 7;
  breathing = 0;
  private breathShot = 0;
  drive = 0;
  driveV = 0;
  private driveDir = -1; // walking, along z
  crushed = 0; // boulders crushed under its feet
  t = 0;
  shellT = 2;
  volleyT = 3;
  missileT = 5;
  smokeT = 0;
  charging = false;
  boomT = 0;
  flash = 0;
  private armHitT = 0;
  private emberT = 0;
  private dripT = 0;
  private stage = 0;
  // Each stage drives the lights, tracking sensors and secondary animation.
  glowMat!: THREE.ShaderMaterial;
  private lids: THREE.Mesh[] = [];
  private pennant!: THREE.Mesh;
  motes: { mesh: THREE.Mesh; a: number; r: number; y: number; w: number }[] = [];
  kst = [0, 0, 0];
  k2 = 0;
  k3 = 0;
  kd = 0;
  beat = 0;
  private beatPh = 0;
  get k1(): number {
    return this.kst[0];
  }
  gaze = { yaw: 0, pitch: 0, lid: 1, blink: 3 };
  get health(): number {
    return this.totalHp / this.totalMax;
  }
  get wear(): number {
    return this.state === 'dead' ? 3 : this.health < 0.4 ? 2 : this.plateOn.some((q) => !q) ? 1 : 0;
  }
  private fans: ReturnType<typeof turbine>[] = [];
  private deployTime = 0;
  private altitude = 0;
  private liftRate = 0;
  private roll = 0;
  private solids: AABB[] = []; // in world units, relative to the origin
  private rocks: Rock[] = [];
  private base = BOSS_POS.clone();
  origin = BOSS_POS.clone();
  colours: number[];
  // what the world, the HUD and the cameras ask of any boss
  ringR = 196;
  ringY = 118;
  lapR = 215;
  lapY = 150;
  introDur = 7.4;
  dyingText = 'COMMAND CORE CRITICAL';
  doneText = 'RIG DESTROYED';
  private all: Target[] = [];
  // 0.19: weapons that can be shot off, set-piece attacks and their charge points, and the stagger meter
  quiet = false; // tests: only the set pieces, none of the everyday fire
  // 0.20: the guard part that is open just now, and the last stand
  mk = new Marker();
  last = false;
  private lastT = 0;
  get weak(): Target | null {
    return this.mk.cur;
  }
  weapons: Wpn[] = [];
  rack!: Wpn;
  private rackMesh!: THREE.Mesh;
  private rackMat!: THREE.ShaderMaterial;
  pat: Patterns;
  stag = new Stagger();
  private lost = 0;
  private tSig = 7;
  private sigI = 0;
  private gape: Charge | null = null;
  get more(): Target[] {
    return [...this.pat.charges, ...this.weapons];
  }
  get stagger(): number {
    return this.stag.meter;
  }
  get stunned(): boolean {
    return this.stag.on;
  }
  private get wk(): number {
    return this.w.fireScale * Math.pow(0.93, this.lost);
  }
  get nodes(): Target[] {
    return this.all;
  }
  get extras(): THREE.Object3D[] {
    return this.turrets.map((t) => t.group);
  }
  get objective(): string {
    return this.state === 'core' || this.state === 'opening'
      ? 'DESTROY THE COMMAND CORE'
      : this.state === 'systems'
        ? 'DESTROY RADAR AND LIFT FANS'
        : 'DESTROY BOTH RIG TURRETS';
  }
  get hum(): number {
    return 0.7 + Math.min(1, Math.abs(this.driveV) / 8) * 0.5 + (this.rage ? 0.3 : 0);
  }
  // where an escort drone lifts off: the rig's deck
  escort(i: number, n: number, out: THREE.Vector3): void {
    out.set(this.origin.x + (i - (n - 1) / 2) * 34, this.origin.y + 62 * RS, this.origin.z + 30 * RS);
  }
  draw(r: BoltRenderer): void {
    this.pat.draw(r);
  }
  dispose(): void {
    for (const g of [this.group, this.field, ...this.extras])
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
  }
  // Boss intro in three shots: the rig looming ahead, the gun bay and sensor slit, then the whole machine.
  introShot(t: number, c: THREE.PerspectiveCamera): void {
    const o = this.origin;
    const sm = (k: number) => {
      k = Math.max(0, Math.min(1, k));
      return k * k * (3 - 2 * k);
    };
    let px: number,
      py: number,
      pz: number,
      lx = 0,
      ly = 48,
      lz = -50,
      fov = 46;
    if (t < 2.3) {
      const k = sm(t / 2.3);
      px = 170 - 60 * k;
      py = 16 + 16 * k;
      pz = -290 + 50 * k;
      lz = -60;
    } else if (t < 4.3) {
      const k = sm((t - 2.3) / 2);
      px = -62 + 18 * k;
      py = 24 + 8 * k;
      pz = -205 + 20 * k;
      ly = 44;
      lz = -92;
      fov = 50;
      if (t > 2.4 && t < 3.7) {
        px += (Math.random() - 0.5) * 2.4;
        py += (Math.random() - 0.5) * 2.4;
      } // the roar shakes the camera
    } else {
      const k = sm((t - 4.3) / 3.1),
        a = 1.0 - 0.62 * k,
        r = 285 - 30 * k;
      px = Math.sin(a) * r;
      py = 130 - 26 * k;
      pz = -Math.cos(a) * r;
      ly = 52;
      lz = -6;
      fov = 50;
    }
    const S = RS; // the shots were framed on the rig at its model size
    c.position.set(o.x + px * S, o.y + py * S, o.z + pz * S);
    c.up.set(0, 1, 0);
    c.lookAt(o.x + lx * S, o.y + ly * S, o.z + lz * S);
    if (c.fov !== fov) {
      c.fov = fov;
      c.updateProjectionMatrix();
    }
  }

  constructor(private w: World) {
    this.pat = new Patterns(w);
    this.pat.onBreak = () => {
      if (this.stag.cd <= 0) {
        this.stag.trip();
        this.stun('ATTACK BROKEN');
      } else if (!this.stag.on && this.w.playerAlive) this.w.banner('ATTACK BROKEN', 'IT HAS ITS FOOTING: NO STAGGER THIS TIME', 2.2);
    };
    const o = this.origin;
    o.y = this.base.y = w.ground(o.x, o.z);
    this.colours = [0x11616a, 0x374454, 0xf3ac51, 0xffead0, 0xdc3921];
    const metal = (this.hullMat = alloy());
    const mount = (m: THREE.Mesh) => {
      this.group.add(m);
      return m;
    };
    mount(rigHull().mesh(metal));
    this.plinthMat = alloy();
    mount(moving('plinth').mesh(this.plinthMat));
    this.shield = mount(moving('shield').mesh(metal));
    for (const zc of RIG.leg.zs)
      for (const sx of [1, -1]) {
        const front = zc < 0;
        this.legs.push({
          sx,
          zc,
          front,
          pair: front === sx > 0 ? 0 : 1,
          thigh: mount(moving('thigh').mesh(metal)),
          shin: mount(moving('shin').mesh(metal)),
          foot: mount(moving('foot').mesh(metal)),
          local: 0,
          plant: 0,
          lift: 0,
          stepping: false,
          k: 0,
          from: 0,
          to: 0,
          dur: 0.4,
        });
      }
    for (let i = 0; i < 4; i++) {
      const mat = i < 2 ? alloy() : metal;
      if (i < 2) this.sponsonMats.push(mat);
      this.plateCols.push(this.colours);
      this.plates.push(mount(moving('plate', i).mesh(mat)));
      this.internals.push(mount(moving('exposed', i).mesh(metal)));
    }
    const glow = (this.glowMat = alloy());
    this.lights = mount(lampSet('lights').mesh(glow));
    const birdG = rigBird().geometry(1);
    for (const sx of [1, -1]) {
      const lid = mount(moving('lid').mesh(metal));
      lid.position.set(sx * RIG.eye.x, 70, -97);
      this.lids.push(lid);
    }
    this.pennant = mount(rigPennant().mesh(metal));
    this.pennant.position.set(-24, 127, 68);
    for (let k = 0; k < 4; k++) {
      const mesh = new THREE.Mesh(birdG, this.hullMat);
      this.group.add(mesh);
      this.motes.push({ mesh, a: k * 1.7, r: 84 + k * 14, y: 150 + k * 12, w: (k % 2 ? -1 : 1) * (0.34 + k * 0.04) });
    }
    this.beacons = mount(lampSet('beacons').mesh(glow));
    this.furnace = mount(lampSet('furnace').mesh(glow));
    for (const sx of [1, -1]) {
      const e = mount(lampSet('eye').mesh(glow)),
        r = mount(lampSet('rage').mesh(glow));
      e.position.set(sx * RIG.eye.x, RIG.eye.y, RIG.eye.z);
      r.position.copy(e.position);
      r.visible = false;
      this.eyes.push(e);
      this.eyesRage.push(r);
    }
    this.jaw = mount(moving('jaw').mesh(metal));
    const radarMat = alloy();
    this.radar = mount(moving('radar').mesh(radarMat));
    this.radar.position.set(RIG.radar.x, RIG.radar.y, RIG.radar.z);
    const sys = (name: string, hp: number, radius: number, mesh: THREE.Object3D, mat: THREE.ShaderMaterial, fire: number): Sys => {
      const self = this;
      const q: Sys = {
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        radius: radius * RS,
        hp,
        maxHp: hp,
        alive: true,
        targetable: false,
        name,
        weak: 'bomb',
        mesh,
        mat,
        stub: null,
        flash: 0,
        fire,
        hit(dmg: number, at: THREE.Vector3) {
          self.hitSys(q, dmg, at);
        },
      };
      this.systems.push(q);
      return q;
    };
    sys('RADAR MAST', SYS_HP.radar, 10, this.radar, radarMat, 4);
    for (const z of [-49, 49])
      for (const side of [1, -1]) {
        const fan = turbine(side, z, metal);
        this.fans.push(fan);
        this.group.add(fan.spar, fan.pod);
        const name = (side > 0 ? 'LEFT ' : 'RIGHT ') + (z < 0 ? 'FORE' : 'AFT') + ' FAN';
        const q = sys(name, SYS_HP.fan, 28, fan.casing, fan.mat, -1);
        q.stub = fan.stub;
      }
    this.crane = mount(crane(metal));
    const boomG = moving('boom').geo(),
      foreG = moving('fore').geo(),
      drumG = moving('grinder').geo();
    for (const sx of [1, -1]) {
      const root = new THREE.Group(),
        boom = new THREE.Group(),
        fore = new THREE.Group(),
        drum = new THREE.Mesh(drumG, this.hullMat);
      root.position.set(sx * RIG.arm.x, RIG.arm.y, RIG.arm.z);
      boom.add(new THREE.Mesh(boomG, this.hullMat));
      fore.add(new THREE.Mesh(foreG, this.hullMat));
      fore.position.z = -RIG.arm.boom;
      drum.position.z = -RIG.arm.fore;
      fore.add(drum);
      boom.add(fore);
      root.add(boom);
      this.group.add(root);
      const tgt = this.wpn(sx > 0 ? 'LEFT GRINDER ARM' : 'RIGHT GRINDER ARM', 13, WPN_HP.arm);
      this.arms.push({
        tgt,
        sx,
        root,
        boom,
        fore,
        drum,
        yaw: 1.1,
        a: 0.55,
        b: -1.05,
        a0: 0.55,
        b0: -1.05,
        phase: 0,
        t: 0,
        cd: sx > 0 ? 3.5 : 6.5,
        struck: false,
        tip: new THREE.Vector3(),
        elbow: new THREE.Vector3(),
        shoulder: new THREE.Vector3(),
      });
    }
    this.coreMat = alloy();
    this.coreMesh = mount(moving('core').mesh(this.coreMat));
    this.coreMesh.position.set(0, RIG.core.y, RIG.core.z);
    this.group.scale.setScalar(RS);
    this.group.position.copy(o);
    // Broad hull below, tapering armour above. Keep the approach to the core clear.
    const solid = (x: number, y: number, z: number, w: number, h: number, d: number) =>
      this.solids.push({
        x0: (x - w / 2) * RS,
        x1: (x + w / 2) * RS,
        y0: (y - h / 2) * RS,
        y1: (y + h / 2) * RS,
        z0: (z - d / 2) * RS,
        z1: (z + d / 2) * RS,
      });
    solid(0, 45, 0, 134, 62, 146);
    solid(0, 52, 0, 92, 54, 184);
    solid(0, 33, -98, 73, 44, 34);
    solid(0, 82, 0, 70, 14, 102);
    for (const side of [1, -1]) solid(side * 44, 73, -26, 32, 27, 37);
    const self = this;
    this.core = {
      pos: new THREE.Vector3(o.x, o.y + RIG.core.y * RS, o.z + RIG.core.z * RS),
      vel: new THREE.Vector3(),
      radius: 12 * RS,
      hp: BOSS.coreHp,
      maxHp: BOSS.coreHp,
      alive: true,
      targetable: false,
      name: 'COMMAND CORE',
      hit(dmg: number, at: THREE.Vector3) {
        self.hitCore(dmg, at);
      },
    };
    for (const sx of [1, -1]) {
      const t = new Enemy('turret', 5, w);
      t.stats = { ...t.stats, hp: BOSS.turretHp, fire: BOSS.turretFire, damage: BOSS.turretDamage, name: 'RIG TURRET' };
      t.hp = t.maxHp = BOSS.turretHp;
      t.name = 'RIG TURRET';
      (t.group.children[0] as THREE.Mesh).geometry = moving('turretBase').geo();
      t.head!.geometry = moving('turret').geo();
      t.head!.userData.castArmour = true;
      t.head!.rotation.y = Math.PI;
      t.place(o.x + sx * RIG.turret.x * RS, o.y + RIG.turret.y * RS, o.z + RIG.turret.z * RS);
      t.group.scale.setScalar(TSCALE);
      t.radius *= 1.6;
      t.fireT = 1 + (sx > 0 ? 0 : 0.75);
      this.turrets.push(t);
    }
    this.all = [...this.turrets, ...this.systems];
    // every hit on a turret counts toward the stagger meter too
    for (const t of this.turrets) {
      const h0 = t.hit.bind(t);
      (t as Target).weak = 'missile';
      t.hit = (dmg: number, at: THREE.Vector3) => {
        const hp = t.hp;
        h0(t === this.mk.cur ? dmg * WEAK_K : dmg, at);
        if (t.hp < hp) {
          this.bump(hp - Math.max(0, t.hp));
          if (hp > 0 && t.hp <= 0) this.w.fight.parts++;
        }
      };
    }
    this.core.weak = 'blast';
    // the missile rack at the stern: a launcher box that can be shot off
    this.rackMat = alloy();
    this.rackMesh = moving('rack').mesh(this.rackMat);
    this.rackMesh.position.set(0, RIG.rack.y + 2, RIG.rack.z);
    this.group.add(this.rackMesh);
    this.rack = this.wpn('MISSILE RACK', 10, WPN_HP.rack);
    // boulders in the path of its feet
    const rg = boulder().geometry(1),
      rm = voxMaterial();
    for (const sx of [1, -1])
      for (const front of [true, false])
        for (let i = 0; i < 4; i++) {
          const mesh = new THREE.Mesh(rg, rm);
          const r: Rock = {
            mesh,
            lz: front ? -117 - i * 11 - rand(0, 5) : 109 + i * 11 + rand(0, 5),
            front,
            sx,
            s: rand(7, 12),
            grow: 1,
            alive: true,
          };
          const x = o.x + sx * (RIG.leg.footX + rand(-8, 8)) * RS,
            z = this.base.z + r.lz;
          mesh.position.set(x, w.ground(x, z) - 0.5, z);
          mesh.rotation.y = rand(0, 6.28);
          mesh.scale.setScalar(r.s);
          this.rocks.push(r);
          this.field.add(mesh);
        }
    this.wake(false);
  }

  private wpn(name: string, radius: number, hp: number): Wpn {
    const self = this;
    const q: Wpn = {
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      radius: radius * RS,
      hp,
      maxHp: hp,
      alive: true,
      targetable: false,
      name,
      role: 'weapon',
      weak: 'missile',
      flash: 0,
      hit(dmg: number, at: THREE.Vector3) {
        self.hitWpn(q, dmg, at);
      },
    };
    this.weapons.push(q);
    return q;
  }
  // A point on the rig, from model units to the world.
  private wp(x: number, y: number, z: number, out: THREE.Vector3 = v1): THREE.Vector3 {
    return out.set(this.origin.x + x * RS, this.origin.y + y * RS, this.origin.z + z * RS);
  }

  // Part of the rig overlapping a sphere, if any.
  solidAt(x: number, y: number, z: number, r: number): AABB | null {
    const o = this.origin,
      lx = x - o.x,
      ly = y - o.y,
      lz = z - o.z;
    if (Math.abs(lx) > 222 + r || lz < -180 - r || lz > 140 + r || ly > 190 + r) return null;
    for (const l of this.legs) {
      const foot = l.foot.position,
        ax = foot.x * RS,
        az = foot.z * RS;
      const low = (foot.y - 5) * RS,
        high = 42 * RS;
      const left = Math.min(ax - 16, 66 * l.sx * RS),
        right = Math.max(ax + 16, 66 * l.sx * RS);
      if (lx > left - r && lx < right + r && ly > low - r && ly < high + r && Math.abs(lz - az) < 21 + r)
        return { x0: o.x + left, x1: o.x + right, y0: o.y + low, y1: o.y + high, z0: o.z + az - 21, z1: o.z + az + 21 };
    }
    if (this.crane.visible && this.altitude > 20 && ly < 10 && ly > -81 && Math.hypot(lx, lz) < 26 + r)
      return { x0: o.x - 26, x1: o.x + 26, y0: o.y - 81, y1: o.y + 10, z0: o.z - 26, z1: o.z + 26 };
    for (let i = 0; i < this.fans.length; i++) {
      const fan = this.fans[i],
        q = this.systems[i + 1],
        p = q.pos;
      // The weapon pass checks cover before targets. Let fire reach the rotor.
      if (q.targetable && r <= 0.5) continue;
      const local = LA.set(x, y, z).applyMatrix4(fan.inverse);
      const radial = Math.hypot(local.x, local.z);
      if (Math.abs(local.y) * RS < 9 + r && radial * RS < 33 * RS + r && (q.alive || radial * RS > 23 * RS - r)) {
        const extent = Math.abs(fan.pod.rotation.z) > 0.8 ? 39 : 13;
        return { x0: p.x - 39, x1: p.x + 39, y0: p.y - extent, y1: p.y + extent, z0: p.z - 39, z1: p.z + 39 };
      }
    }
    for (const a of this.solids) {
      if (lx > a.x0 - r && lx < a.x1 + r && ly > a.y0 - r && ly < a.y1 + r && lz > a.z0 - r && lz < a.z1 + r)
        return { x0: a.x0 + o.x, x1: a.x1 + o.x, y0: a.y0 + o.y, y1: a.y1 + o.y, z0: a.z0 + o.z, z1: a.z1 + o.z };
    }
    if (this.shieldUp) {
      const s = RIG.shield,
        h = s.half * RS,
        cz = RIG.core.z * RS;
      if (lx > -h - r && lx < h + r && ly > s.y0 * RS - r && ly < s.y1 * RS + r && lz > cz - h - r && lz < cz + h + r)
        return { x0: o.x - h, x1: o.x + h, y0: o.y + s.y0 * RS, y1: o.y + s.y1 * RS, z0: o.z + cz - h, z1: o.z + cz + h };
    }
    return null;
  }

  // Asleep: lights out, turrets stowed, blast door shut. Awake: the opposite.
  wake(on: boolean): void {
    this.lights.visible = on;
    this.beacons.visible = on;
    this.furnace.visible = on;
    this.rise = on ? 1 : 0;
    this.power = on ? 1 : 0;
    this.jawWant = on ? 0.15 : 0;
    this.jawOpen = this.jawWant;
    this.showEyes(on);
    this.pose();
  }

  private showEyes(on: boolean): void {
    for (let i = 0; i < 2; i++) {
      this.eyes[i].visible = on && !this.eyeDead[i] && !this.rage;
      this.eyesRage[i].visible = on && !this.eyeDead[i] && this.rage;
    }
  }

  private pose(dt = 0): void {
    const o = this.origin,
      k = this.rise * this.rise * (3 - 2 * this.rise);
    this.group.position.copy(o);
    this.group.position.y += this.bob; // the hull dips a little with each step (the bob is for the eye only: nothing that can be hit moves with it)
    this.turrets.forEach((t, i) => {
      const sx = i === 0 ? 1 : -1,
        x = o.x + sx * RIG.turret.x * RS,
        y = o.y + RIG.turret.y * RS,
        z = o.z + RIG.turret.z * RS;
      t.group.position.set(x, y - (1 - k) * 15 * TSCALE, z);
      t.pos.set(x, y + 6 * TURRET_SCALE * TSCALE, z);
    });
    const radar = this.systems[0];
    this.radar.localToWorld(v1.set(0, 9, 0));
    if (dt > 0)
      radar.vel
        .copy(v1)
        .sub(radar.pos)
        .multiplyScalar(1 / dt)
        .clampLength(0, 125);
    else radar.vel.setScalar(0);
    radar.pos.copy(v1);
    if (!this.jawFall.on) {
      this.jaw.position.set(0, RIG.jaw.y, RIG.jaw.z);
      this.jaw.rotation.x = -0.5 * this.jawOpen;
    }
    this.poseLift(dt);
    this.poseLegs();
    for (const a of this.arms) {
      a.root.rotation.y = -a.sx * a.yaw;
      a.boom.rotation.x = a.a;
      a.fore.rotation.x = a.b;
    }
    this.group.updateMatrixWorld(true);
    for (const a of this.arms) {
      a.root.getWorldPosition(a.shoulder);
      a.fore.getWorldPosition(a.elbow);
      a.drum.getWorldPosition(a.tip);
      a.tgt.pos.copy(a.elbow).lerp(a.tip, 0.35);
    }
    this.rackMesh.getWorldPosition(this.rack.pos);
    this.coreMesh.getWorldPosition(this.core.pos);
  }

  // The fight starts: called when the intro ends (or straight away when it has been seen).
  begin(): void {
    if (this.state !== 'dormant') return;
    this.wake(true);
    this.state = 'turrets';
    this.tSig = 7;
    this.roar(0.9);
    this.w.arenaWave(0);
  }

  // Blast door down, the bay vents, and a noise to match.
  roar(dur: number): void {
    this.roarT = Math.max(this.roarT, dur);
    this.w.audio.roar(this.core.pos);
    if (this.w.flight.pos.distanceTo(this.core.pos) < 800) this.w.shake(0.7);
  }

  // Boss intro, driven by the world's clock. Every pose is set from t, so skipping ahead is safe.
  intro(t: number, dt: number): void {
    const w = this.w;
    const at = (x: number) => t >= x && t - dt < x;
    if (at(0.9)) w.audio.bossWarning();
    this.showEyes(t > 1.6 || (t > 0.9 && Math.sin(t * 55) > 0)); // the eyes flicker, then hold
    this.lights.visible = t > 1.9;
    this.furnace.visible = t > 2.2;
    if (at(2.4)) {
      w.audio.explosion(true);
      w.audio.roar();
      w.shake(1.1);
    } // the intro is a close-up: heard at full level
    this.jawWant = t > 2.4 && t < 3.9 ? 1 : t >= 3.9 ? 0.15 : 0;
    if (t > 2.5 && t < 3.8) this.flames(3);
    this.rise = clamp((t - 3.6) / 1.2, 0, 1);
    if (at(3.6)) w.audio.charge();
    // both arms come up and smash the ground in the wide shot
    if (at(4.5))
      for (const a of this.arms)
        if (a.phase === 0) {
          a.phase = 1;
          a.t = 0;
          a.a0 = a.a;
          a.b0 = a.b;
          a.struck = true;
        }
    this.beacons.visible = t > 3.4 && Math.sin(t * 9) > -0.2;
    this.power = clamp((t - 4.4) / 1.7, 0, 1);
  }

  get totalHp(): number {
    return Math.max(0, this.core.hp) + this.all.reduce((s, t) => s + Math.max(0, t.hp), 0);
  }
  get totalMax(): number {
    return BOSS.coreHp + BOSS.turretHp * 2 + SYS_HP.radar + SYS_HP.fan * 4;
  }
  get active(): boolean {
    return this.state !== 'dormant' && this.state !== 'dead';
  }

  reset(awake = false): void {
    this.deployTime = this.altitude = this.liftRate = this.roll = 0;
    this.group.rotation.z = 0;
    this.state = 'dormant';
    this.shieldUp = true;
    this.shield.position.y = 0;
    this.shield.visible = true;
    this.core.hp = BOSS.coreHp;
    this.core.alive = true;
    this.core.targetable = false;
    this.coreMesh.visible = true;
    this.hullMat.uniforms.uFlash.value = 0;
    (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(0xffffff);
    this.shellT = 2;
    this.volleyT = 3;
    this.missileT = 5;
    this.charging = false;
    this.rage = false;
    this.roarT = 0;
    this.breathT = 7;
    this.breathing = 0;
    this.stage = 0;
    this.drive = 0;
    this.driveV = 0;
    this.driveDir = -1;
    this.origin.copy(this.base);
    for (const l of this.legs) {
      l.local = 0;
      l.plant = 0;
      l.lift = 0;
      l.stepping = false;
      l.k = 0;
    }
    this.idleT = 0;
    this.bob = 0;
    this.eyeDead = [false, false];
    this.fireOn.fill(false);
    this.plateOn = [true, true, true, true];
    for (const p of this.plates) p.visible = true;
    this.sweepT = 6;
    for (const p of this.internals) p.visible = false;
    this.jawFall.on = false;
    this.jawFall.vy = 0;
    this.jawFall.landed = false;
    this.jaw.rotation.set(0, 0, 0);
    this.arms.forEach((a, i) => {
      a.phase = 0;
      a.t = 0;
      a.cd = i === 0 ? 3.5 : 6.5;
      a.a = 0.55;
      a.b = -1.05;
      a.yaw = 1.1;
      a.struck = false;
      a.root.visible = true;
    });
    for (const q of this.weapons) {
      q.hp = q.maxHp;
      q.alive = true;
      q.targetable = false;
      q.flash = 0;
    }
    this.rackMesh.visible = true;
    this.rackMat.uniforms.uFlash.value = 0;
    this.lost = 0;
    this.tSig = 7;
    this.sigI = 0;
    this.gape = null;
    this.stag.reset();
    this.stag.need = 150;
    this.pat.clear();
    this.mk.reset();
    this.last = false;
    this.lastT = 0;
    for (const r of this.rocks) {
      r.alive = true;
      r.grow = 1;
      r.mesh.visible = true;
      r.mesh.scale.setScalar(r.s);
    }
    this.kst = [0, 0, 0];
    this.k2 = 0;
    this.k3 = 0;
    this.kd = 0;
    this.beat = 0;
    this.gaze.yaw = 0;
    this.gaze.pitch = 0;
    this.gaze.lid = 1;
    this.pennant.visible = true;
    for (const q of this.motes) q.mesh.visible = true;
    this.glowMat.uniforms.uFlash.value = 0;
    for (const t of this.turrets) {
      t.hp = t.maxHp;
      t.alive = true;
      t.targetable = true;
      t.head!.visible = true;
      t.group.visible = true;
      t.fireT = 1.5;
    }
    for (const q of this.systems) {
      q.hp = q.maxHp;
      q.alive = true;
      q.targetable = false;
      q.mesh.visible = true;
      q.flash = 0;
      q.mat.uniforms.uFlash.value = 0;
      if (q.stub) q.stub.visible = false;
    }
    this.wake(awake);
  }

  // A shot on the radar mast or a lift fan. They can only be hurt once both turrets are gone.
  private hitSys(q: Sys, dmg: number, at: THREE.Vector3): void {
    if (this.state !== 'systems' || !q.alive) return;
    const w = this.w;
    if (q === this.mk.cur) dmg *= WEAK_K; // its shutter is open
    q.hp -= dmg;
    q.flash = 1;
    w.particles.sparks(at.x, at.y, at.z, C.yellow, 5, 40);
    w.audio.hit(at);
    this.bump(dmg);
    if (q.hp > 0) return;
    q.hp = 0;
    q.alive = false;
    q.targetable = false;
    q.mesh.visible = false;
    if (q.fire >= 0) this.fireOn[q.fire] = true;
    else w.audio.servo(q.pos);
    if (q.stub) q.stub.visible = true;
    w.particles.explosion(q.pos.x, q.pos.y, q.pos.z, 16, [C.rustDeep, C.graphite, C.amber]);
    for (let k = 0; k < 8; k++)
      w.particles.spawn({
        x: q.pos.x + rand(-6, 6),
        y: q.pos.y + rand(-14, 14),
        z: q.pos.z + rand(-6, 6),
        vx: rand(-60, 60),
        vy: rand(20, 90),
        vz: rand(-40, 60),
        life: rand(1.2, 2),
        s0: rand(4, 7),
        s1: 3,
        c0: C.rustDeep,
        c1: C.graphite,
        a0: 1,
        a1: 0.6,
        grav: 120,
      });
    w.audio.explosion(true, q.pos);
    w.audio.crush(q.pos);
    if (w.flight.pos.distanceTo(q.pos) < 800) w.shake(0.7);
    w.stats.score += 150;
    w.fight.parts++;
    w.fx.impact(q.pos.x, q.pos.y, q.pos.z);
    if (this.systems.some((s) => s.alive)) w.say(q.name + ' DOWN', C.amber, 1.8);
  }

  // ---- 0.19: weapons shot off, stagger, things in the arena turned on it ----------------------------------
  private get fighting(): boolean {
    return this.state === 'turrets' || this.state === 'systems' || this.state === 'core';
  }
  // The rig is ahead of the ship and in range: its set pieces are only for a pilot who can see them coming.
  get seen(): boolean {
    const fl = this.w.flight;
    v3.copy(this.core.pos).sub(fl.pos);
    const d = v3.length();
    return d < 1000 && d > 60 && v3.dot(fl.heading) > d * 0.2;
  }
  private hitWpn(q: Wpn, dmg: number, at: THREE.Vector3): void {
    if (!q.alive || !q.targetable) return;
    const w = this.w;
    q.hp -= dmg;
    q.flash = 1;
    w.particles.sparks(at.x, at.y, at.z, C.amber, 5, 40);
    w.audio.hit(at);
    this.bump(dmg);
    if (q.hp > 0) return;
    this.loseWpn(q, true);
  }
  // A weapon goes: shot off, or shed in the last stand.
  private loseWpn(q: Wpn, shot: boolean): void {
    const w = this.w;
    if (!q.alive) return;
    q.hp = 0;
    q.alive = false;
    q.targetable = false;
    this.lost++;
    if (w.lockTarget === q) {
      w.lockTarget = null;
      w.locked = false;
      w.lockProgress = 0;
    }
    w.particles.explosion(q.pos.x, q.pos.y, q.pos.z, 15, [C.rustDeep, C.graphite, C.gunmetal]);
    w.audio.explosion(true, q.pos);
    w.audio.crush(q.pos);
    if (w.flight.pos.distanceTo(q.pos) < 800) w.shake(0.7);
    if (shot) {
      w.stats.score += 200;
      w.fight.parts++;
      w.fx.impact(q.pos.x, q.pos.y, q.pos.z);
      w.say(q.name + ' DESTROYED', C.amber, 2);
    }
    if (q === this.rack) {
      this.rackMesh.visible = false;
      return;
    }
    // a grinder arm drops off at the shoulder
    const a = this.arms.find((x) => x.tgt === q)!;
    a.root.visible = false;
    a.phase = 0;
    for (let k = 0; k < 6; k++) {
      v1.copy(a.shoulder).lerp(a.tip, k / 5);
      w.particles.explosion(v1.x, v1.y, v1.z, rand(8, 12), [C.rust2, C.graphite, C.gunmetal]);
    }
    w.audio.slam(a.tip);
  }
  private bump(dmg: number): void {
    if (this.fighting && this.stag.add(dmg)) this.stun('STAGGERED');
  }
  // It reels: every attack stops, the shutters drop, and for a few seconds the core lies open.
  private stun(title: string): void {
    const w = this.w,
      c = this.core.pos;
    this.breathing = 0;
    this.charging = false;
    this.gape = null;
    this.pat.clear();
    for (const a of this.arms) if (a.phase === 1) a.phase = 4;
    if (w.playerAlive) w.banner(title, this.state === 'core' ? 'ITS CORE TAKES HALF AS MUCH AGAIN' : 'ITS CORE IS OPEN: HIT IT NOW', 2.6);
    w.audio.explosion(true, c);
    w.audio.servo(c);
    w.shake(0.8);
    for (let i = 0; i < 16; i++) {
      this.wp(rand(-60, 60), rand(20, 100), rand(-100, 90));
      w.particles.sparks(v1.x, v1.y, v1.z, C.cyan, 5, 70);
    }
    this.tSig = Math.max(this.tSig, 4);
  }
  struck(dmg: number, _from: THREE.Vector3): void {
    if (!this.fighting) return;
    if (this.state === 'turrets') {
      for (const t of this.turrets) if (t.alive) t.hit(dmg * 0.6, t.pos);
    } else if (this.state === 'systems') {
      const live = this.systems.filter((q) => q.alive);
      for (const q of live) this.hitSys(q, (dmg * 1.2) / live.length, q.pos);
    } else this.hitCore(dmg, this.core.pos);
    if (!this.stag.on && this.fighting) {
      this.stag.trip();
      this.stun('STAGGERED');
    }
  }
  // 0.20 (B9): the last stand. The arms and the rack fall away, nothing gets through for a moment,
  // and then the set pieces come twice as often; it is easier to stagger, so the end can be forced.
  private lastStand(): void {
    const w = this.w;
    this.last = true;
    this.lastT = 1.3;
    this.stag.need = 110;
    this.tSig = Math.min(this.tSig, 2.5);
    for (const q of this.weapons) this.loseWpn(q, false);
    for (let k = 0; k < 18; k++) {
      this.wp(rand(-60, 60), rand(20, 100), rand(-100, 90));
      w.particles.spawn({
        x: v1.x,
        y: v1.y,
        z: v1.z,
        vx: rand(-90, 90),
        vy: rand(10, 100),
        vz: rand(-90, 90),
        life: rand(1.2, 2.2),
        s0: rand(4, 8),
        s1: 2.5,
        c0: this.colours[k % this.colours.length],
        grav: 120,
        drag: 0.3,
        spin: rand(-6, 6),
      });
    }
    this.breathing = 0;
    this.charging = false;
    if (!this.quiet) w.combat?.startSweep(true);
    if (w.playerAlive) w.banner('LAST STAND', 'THE RIG IS THROWING EVERYTHING IT HAS', 3);
    w.audio.bossWarning();
    this.roar(1.6);
    w.shake(1);
    w.audio.explosion(true, this.core.pos);
  }
  private tell(name: string, hint: string, src: (out: THREE.Vector3) => void, dur: number, col: number, fire: () => void): void {
    if (this.w.playerAlive) this.w.say(name + '  ' + hint, C.red, dur + 1);
    this.pat.charge(name, src, dur, 34, col, fire);
  }
  // One set piece for each phase: the treads send a shockwave along the ground, the aft vents rain
  // mortar shells across the ship's path, and once the core is open the gun bay throws a wall of shot.
  private setPiece(dt: number): void {
    const w = this.w,
      o = this.origin;
    if (!this.seen || !w.playerAlive) return;
    this.tSig -= dt;
    if (this.tSig > 0 || this.pat.busy || this.breathing > 0 || this.w.arena.live) return;
    this.tSig = ((this.last ? 6 : this.rage ? 9 : 12) * this.wk) / FIRE.pace; // 0.27: the set pieces keep the pace they had; only the everyday fire comes oftener
    const quake = () =>
      this.tell(
        'GROUND STOMP',
        'CLIMB OVER IT',
        (out) => {
          this.wp(0, 14, -128, out);
        },
        1.3,
        C.amber,
        () => {
          this.stomp();
          this.pat.ring(o.x, o.z, 135, 780, 46, 16, C.amber, C.sandHi);
        },
      ); // 0.34: it was TREAD QUAKE while the rig had treads
    if (this.state === 'turrets' || (this.state === 'core' && this.rage && this.sigI++ % 2 === 1)) quake();
    else if (this.state === 'systems')
      this.tell(
        'MORTAR RAIN',
        'FLY THROUGH THE GAP',
        (out) => {
          this.wp(0, 108, 86, out);
        },
        1.3,
        C.orange,
        () => this.pat.mortar(5, 26, 1.5, 14, C.orange, C.amber),
      );
    else
      this.tell(
        'BARRAGE WALL',
        'FLY THROUGH THE GAP',
        (out) => {
          this.wp(0, RIG.mouth.y, RIG.mouth.z - 8, out);
        },
        1.3,
        C.magma,
        () => {
          this.wp(0, RIG.mouth.y + 34, RIG.mouth.z - 10);
          this.pat.wall(v1, 9, 5, 120, 8, C.magma);
        },
      );
  }

  private hitCore(dmg: number, at: THREE.Vector3): void {
    const early = (this.state === 'turrets' || this.state === 'systems') && this.stag.on; // staggered while its guards still stand
    if (this.state !== 'core' && !early) return;
    if (this.lastT > 0) {
      this.w.particles.sparks(at.x, at.y, at.z, C.steel, 3, 30);
      return;
    } // shedding what it has left: nothing gets through for a moment
    if (early)
      dmg = Math.min(dmg, this.core.hp - this.core.maxHp * 0.5); // that way the core can be brought to half, no lower
    else if (this.stag.on) dmg *= 1.5;
    if (dmg <= 0) {
      this.w.particles.sparks(at.x, at.y, at.z, C.steel, 3, 30);
      return;
    }
    this.core.hp -= dmg;
    this.flash = 1;
    if (!early) this.bump(dmg);
    this.w.particles.sparks(at.x, at.y, at.z, C.yellow, 5, 40);
    this.w.audio.hit(at);
    if (this.core.hp <= 0) {
      this.core.hp = 0;
      this.core.alive = false;
      this.core.targetable = false;
      this.state = 'dying';
      this.t = DIE;
      this.boomT = 0;
      this.breathing = 0;
      this.charging = false;
      this.pat.clear();
      this.stag.reset();
      this.gape = null;
      for (const q of this.weapons) q.targetable = false;
      this.roar(1.2);
      this.w.fx.slowT = 1.1; // the killing shot lands in slow motion
      this.w.fx.impact(this.origin.x, this.origin.y + 40, this.origin.z, true);
      this.w.onBossDying();
    }
  }

  // ---- effects ---------------------------------------------------------------------
  // The gun bay vents: white coolant vapour out of the bay, and fire from the stacks.
  private flames(n: number): void {
    const w = this.w;
    for (let i = 0; i < n; i++) {
      this.wp(rand(-28, 28), RIG.mouth.y + rand(-4, 4), RIG.mouth.z);
      w.particles.spawn({
        x: v1.x,
        y: v1.y,
        z: v1.z,
        vx: rand(-18, 18),
        vy: rand(-6, 18),
        vz: rand(-190, -90),
        life: rand(0.35, 0.7),
        s0: 7,
        s1: 2.5,
        c0: C.white,
        c1: C.ice,
        a0: 1,
        a1: 0.2,
      });
    }
    RIG.stacks.forEach((s) => {
      this.wp(s.x, s.y, s.z);
      w.particles.spawn({
        x: v1.x,
        y: v1.y,
        z: v1.z,
        vx: rand(-4, 4),
        vy: rand(50, 90),
        vz: rand(-4, 4),
        life: 0.6,
        s0: 8,
        s1: 3,
        c0: C.amber,
        c1: C.magma,
        a0: 1,
        a1: 0.1,
      });
    });
  }

  // A plate of armour is blown clean off.
  private blowPlate(i: number): void {
    if (!this.plateOn[i]) return;
    this.plateOn[i] = false;
    this.plates[i].visible = false;
    this.internals[i].visible = true;
    const w = this.w,
      p = RIG.plates[i];
    this.wp(p.x, p.y, p.z);
    w.particles.explosion(v1.x, v1.y, v1.z, 15, this.plateCols[i]);
    // the plate itself, in big tumbling pieces
    const ox = i < 2 ? Math.sign(p.x) : 0,
      oz = i === 2 ? 1 : i === 3 ? -1 : 0;
    for (let k = 0; k < 9; k++) {
      w.particles.spawn({
        x: v1.x + rand(-6, 6) * (ox ? 0.3 : 3),
        y: v1.y + rand(-8, 8),
        z: v1.z + rand(-6, 6) * (oz ? 0.3 : 5),
        vx: ox * rand(50, 120) + rand(-20, 20),
        vy: rand(20, 90),
        vz: oz * rand(50, 120) + rand(-25, 25),
        life: rand(1.4, 2.2),
        s0: rand(5, 9),
        s1: 4,
        c0: this.plateCols[i][k % this.plateCols[i].length],
        grav: 110,
        drag: 0.3,
      });
    }
    w.audio.explosion(true, v1);
    w.audio.slam(v1);
    if (w.flight.pos.distanceTo(v1) < 700) w.shake(0.7);
  }

  private fires(dt: number, k: number): void {
    const w = this.w;
    RIG.fires.forEach((f, i) => {
      if (!this.fireOn[i]) return;
      if (Math.random() < dt * 16 * k) {
        this.wp(f.x + rand(-5, 5), f.y, f.z + rand(-5, 5));
        w.particles.spawn({
          x: v1.x,
          y: v1.y,
          z: v1.z,
          vx: rand(-5, 5) + 5,
          vy: rand(22, 46),
          vz: rand(-5, 5),
          life: rand(0.35, 0.7),
          s0: rand(5, 8),
          s1: 1.5,
          c0: Math.random() < 0.4 ? C.yellow : C.orange,
          c1: C.red,
          a0: 1,
          a1: 0.3,
        });
      }
      if (Math.random() < dt * 4 * k) {
        this.wp(f.x, f.y + 8, f.z);
        w.particles.spawn({
          x: v1.x,
          y: v1.y,
          z: v1.z,
          vx: rand(2, 10),
          vy: rand(16, 26),
          vz: rand(-3, 3),
          life: rand(1.8, 2.8),
          s0: 6,
          s1: 15,
          c0: C.shadow,
          c1: C.smoke,
          a0: 0.8,
          a1: 0.05,
        });
      }
    });
  }

  // Black smoke and heat haze from the stacks, cold vapour from the gun bay, coolant dripping under the hull.
  private breathe(dt: number, dist: number): void {
    const w = this.w,
      awake = this.power > 0 && this.state !== 'dead';
    this.smokeT -= dt;
    if (this.smokeT <= 0 && dist < 1700) {
      const hot = this.rage || this.state === 'dying';
      this.smokeT = this.state === 'dead' ? 0.3 : !awake ? 0.35 : hot ? 0.045 : 0.08;
      const si = Math.floor(Math.random() * RIG.stacks.length),
        s = RIG.stacks[si];
      this.wp(s.x, s.y, s.z);
      w.particles.spawn({
        x: v1.x + rand(-3, 3),
        y: v1.y,
        z: v1.z + rand(-3, 3),
        vx: rand(4, 12),
        vy: rand(16, 26),
        vz: rand(-3, 3),
        life: rand(2.6, 3.6),
        s0: rand(6, 9),
        s1: rand(18, 26),
        c0: hot && Math.random() < 0.25 ? C.dusk : C.shadow,
        c1: C.smoke,
        a0: 0.9,
        a1: 0.04,
        drag: 0.15,
      });
      // heat haze dancing over the stack
      if (awake)
        w.particles.spawn({
          x: v1.x + rand(-6, 6),
          y: v1.y + 4,
          z: v1.z + rand(-6, 6),
          vx: rand(-14, 14),
          vy: rand(50, 80),
          vz: rand(-14, 14),
          life: 0.32,
          s0: 2.2,
          s1: 1,
          c0: C.sandHi,
          c1: C.amber,
          a0: 0.3,
          a1: 0,
        });
    }
    if (!awake || dist > 1200) return;
    // vapour drifts out of the gun bay, more when the blast door is down
    this.emberT -= dt;
    if (this.emberT <= 0) {
      this.emberT = 1 / (7 + this.jawOpen * 40 + (this.rage ? 14 : 0));
      this.wp(rand(-30, 30), RIG.mouth.y + rand(-5, 6), RIG.mouth.z - 2);
      w.particles.spawn({
        x: v1.x,
        y: v1.y,
        z: v1.z,
        vx: rand(-12, 12),
        vy: rand(4, 26),
        vz: rand(-60, -14) * (0.5 + this.jawOpen),
        life: rand(0.8, 1.7),
        s0: 1.6,
        s1: 3.4,
        c0: C.ice,
        c1: C.steel,
        a0: 0.35,
        a1: 0,
        grav: -8,
        drag: 0.6,
      });
    }
    // coolant drips from the lip of the blast door and from under the hull
    this.dripT -= dt;
    if (this.dripT <= 0) {
      this.dripT = rand(0.12, 0.3) * (this.rage ? 0.5 : 1);
      if (Math.random() < 0.7) this.wp(rand(-46, 46), RIG.jaw.y + 2 - this.jawOpen * 14, RIG.jaw.z - 44);
      else this.wp((Math.random() < 0.5 ? 1 : -1) * rand(20, 50), 14, rand(-70, 80));
      w.particles.spawn({ x: v1.x, y: v1.y, z: v1.z, vy: -6, life: 0.62, s0: 2.2, s1: 1.2, c0: C.ice, c1: C.blue, grav: 130 });
    }
  }

  // 0.34: it walks back and forth on four legs (it rolled on treads until then), and crushes the boulders it treads on.
  private crawl(dt: number): void {
    const w = this.w,
      fighting = this.state === 'turrets' || this.state === 'systems' || this.state === 'opening' || this.state === 'core';
    // The rig never walks at the ship: it backs away along its own length from whichever end the ship is at.
    const dzP = w.flight.pos.z - this.origin.z;
    if (dzP < -60) this.driveDir = 1;
    else if (dzP > 60) this.driveDir = -1;
    let want = fighting && !this.stag.on ? this.driveDir * (this.rage ? 16 : 8.5) : 0;
    if ((want > 0 && this.drive >= DRIVE) || (want < 0 && this.drive <= -DRIVE)) want = 0;
    this.driveV += (want - this.driveV) * ease(dt, want * this.driveV < 0 ? 0.3 : 0.9); // brakes hard, pulls away slowly
    this.drive += this.driveV * dt;
    this.origin.z = this.base.z + this.drive;
    this.fly(dt);
    if (this.altitude > 0.01) {
      this.bob = 0;
      return;
    }
    this.walk(dt);
    // new boulders are shaken loose once its feet have moved well away
    for (const r of this.rocks) {
      if (r.alive) {
        if (r.grow < 1) {
          r.grow = Math.min(1, r.grow + dt * 1.2);
          r.mesh.scale.setScalar(r.s * r.grow);
        }
        continue;
      }
      if (!fighting) continue;
      let gap = 1e9;
      for (const l of this.legs) if (l.sx === r.sx) gap = Math.min(gap, Math.abs(r.lz - this.footZ(l)) - (RIG.leg.foot / 2) * RS);
      if (gap > 34) {
        r.alive = true;
        r.grow = 0.05;
        r.mesh.visible = true;
        r.mesh.scale.setScalar(r.s * 0.05);
      }
    }
  }
  // where a foot stands along the arena, measured from where the rig began
  private footZ(l: Leg): number {
    return (l.zc + l.local) * RS + this.drive;
  }
  // The gait: a planted foot stays on its spot while the body moves over it; when it has fallen half a stride behind it
  // is lifted and carried half a stride ahead. Feet go in diagonal pairs, one pair at a time, so two are always down.
  private walk(dt: number): void {
    const L = RIG.leg,
      b = this.drive / RS,
      v = this.driveV / RS,
      half = L.stride / 2,
      moving = Math.abs(v) > 0.4,
      dir = Math.sign(v);
    this.idleT = moving ? 0 : this.idleT + dt;
    const busy = (pair: number) => this.legs.some((l) => l.pair === pair && l.stepping);
    const lag = (pair: number) => {
      let m = -1e9;
      for (const l of this.legs) if (l.pair === pair) m = Math.max(m, -l.local * dir);
      return m;
    };
    for (const l of this.legs) if (!l.stepping) l.local = l.plant - b;
    const start = (pair: number, to: number, dur: number) => {
      for (const l of this.legs)
        if (l.pair === pair) {
          l.stepping = true;
          l.k = 0;
          l.from = l.local;
          l.to = to;
          l.dur = dur;
        }
      if (this.near) this.w.audio.servo(this.legPos(this.legs[pair], LEGV));
    };
    if (!busy(0) && !busy(1)) {
      if (moving) {
        const dur = clamp(0.5 - Math.abs(v) * 0.014, 0.3, 0.5),
          l0 = lag(0),
          l1 = lag(1);
        // whichever pair is further behind goes; from a standstill the first pair goes at once, so that the two fall out of step
        if (l0 >= half || l1 >= half) start(l0 >= l1 ? 0 : 1, dir * half, dur);
        else if (Math.abs(l0 - l1) < half * 0.5 && Math.max(l0, l1) > 1) start(l0 >= l1 ? 0 : 1, dir * half, dur);
      } else if (this.idleT > 0.7) {
        // standing: bring its feet back under it, a pair at a time
        for (const pair of [0, 1])
          if (this.legs.some((l) => l.pair === pair && Math.abs(l.local) > 3)) {
            start(pair, 0, 0.5);
            break;
          }
      }
    }
    let lifted = 0;
    for (const l of this.legs) {
      if (!l.stepping) continue;
      l.k = Math.min(1, l.k + dt / l.dur);
      const e = l.k * l.k * (3 - 2 * l.k);
      l.local = l.from + (l.to - l.from) * e;
      l.lift = Math.sin(Math.PI * l.k) * L.lift;
      lifted = Math.max(lifted, l.lift / L.lift);
      if (l.k >= 1) {
        l.stepping = false;
        l.lift = 0;
        l.plant = b + l.local;
        this.footfall(l);
      }
    }
    this.bob += (-lifted * 0.9 - this.bob) * ease(dt, 0.12);
  }
  private get near(): boolean {
    return this.w.flight.pos.distanceTo(this.core.pos) < 1100;
  }
  private legPos(l: Leg, out: THREE.Vector3): THREE.Vector3 {
    const x = this.origin.x + l.sx * RIG.leg.footX * RS,
      z = this.base.z + this.footZ(l);
    return out.set(x, this.w.ground(x, z), z);
  }
  // dust thrown out from under a foot
  private dust(p: THREE.Vector3, n: number, k = 1): void {
    const w = this.w;
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.283),
        sp = rand(8, 22) * k;
      w.particles.spawn({
        x: p.x + Math.cos(a) * 16,
        y: p.y + 2,
        z: p.z + Math.sin(a) * 20,
        vx: Math.cos(a) * sp,
        vy: rand(5, 16) * k,
        vz: Math.sin(a) * sp,
        life: rand(0.8, 1.5),
        s0: 5,
        s1: rand(12, 18),
        c0: C.sandHi,
        c1: C.desert2,
        a0: 0.7,
        a1: 0.04,
        drag: 0.9,
      });
    }
  }
  // The ground stomp: the whole machine drops on its legs and the shockwave goes out from under it.
  private stomp(): void {
    this.bob = -3.2;
    for (const l of this.legs) this.dust(this.legPos(l, LEGV), 14, 1.8);
    this.w.audio.slam(this.core.pos);
  }
  // A foot comes down: dust, the thud of it, and any boulder under it bursts.
  private footfall(l: Leg): void {
    const w = this.w,
      p = this.legPos(l, LEGV),
      near = this.near,
      fz = this.footZ(l);
    this.steps++;
    if (near) {
      this.dust(p, 10);
      w.life?.foot(p);
      w.audio.step(p);
      if (w.flight.pos.distanceTo(p) < 420) w.shake(0.16);
    }
    for (const r of this.rocks) {
      if (!r.alive || r.sx !== l.sx || Math.abs(r.lz - fz) > (RIG.leg.foot / 2) * RS + r.s * 0.3) continue;
      r.alive = false;
      r.mesh.visible = false;
      this.crushed++;
      const q = r.mesh.position;
      for (let i = 0; i < 9; i++)
        w.particles.spawn({
          x: q.x + rand(-3, 3),
          y: q.y + 2,
          z: q.z + rand(-3, 3),
          vx: rand(-45, 45),
          vy: rand(20, 70),
          vz: rand(-45, 45),
          life: rand(0.7, 1.3),
          s0: rand(1.6, r.s * 0.4),
          s1: 1,
          c0: i % 2 ? C.rust2 : C.desert,
          grav: 120,
          drag: 0.4,
        });
      for (let i = 0; i < 5; i++)
        w.particles.spawn({
          x: q.x,
          y: q.y + 2,
          z: q.z,
          vx: rand(-14, 14),
          vy: rand(6, 16),
          vz: rand(-14, 14),
          life: 1.3,
          s0: 6,
          s1: 15,
          c0: C.sandHi,
          c1: C.desert2,
          a0: 0.8,
          a1: 0.05,
          drag: 1,
        });
      if (near) {
        w.audio.crush(q);
        if (w.flight.pos.distanceTo(q) < 420) w.shake(0.25);
      }
    }
  }
  // The lift fans share the old vent stacks' health budget. Destroying one
  // removes its thrust immediately. A damped suspension carries the mass.
  private fly(dt: number): void {
    if (this.state === 'systems') this.deployTime += dt;
    if (!this.deployTime) return;
    const w = this.w,
      t = this.deployTime;
    let live = 0,
      bias = 0;
    for (let i = 0; i < 4; i++) {
      const q = this.systems[i + 1];
      if (q.alive) {
        live++;
        bias += this.fans[i].side;
      } else if (this.state !== 'dead' && Math.random() < dt * 10) {
        w.particles.spawn({
          x: q.pos.x,
          y: q.pos.y,
          z: q.pos.z,
          vy: 29,
          vx: 9,
          life: 1,
          s0: 5,
          s1: 14,
          c0: C.orange,
          c1: C.shadow,
          a0: 0.86,
          a1: 0.05,
        });
      }
    }
    const thrust = clamp((t - 0.8) / 1.4, 0, 1);
    const target = live ? thrust * (53 + live * 17 + Math.sin(t * 1.9) * 7) : 0;
    const previous = this.altitude;
    this.liftRate += ((target - this.altitude) * 12 - this.liftRate * 5.4) * dt;
    this.altitude = Math.max(0, this.altitude + this.liftRate * dt);
    if (!live && this.altitude < 1.5) {
      if (previous >= 1.5) {
        this.stomp();
        w.shake(1);
        for (const l of this.legs) {
          l.local = l.lift = l.k = 0;
          l.stepping = false;
          l.plant = this.drive / RS;
        }
      }
      this.altitude = this.liftRate = 0;
    }
    const air = clamp(this.altitude / 58, 0, 1);
    this.roll += ((0.098 * bias + Math.sin(t * 1.57) * 0.035) * air - this.roll) * ease(dt, 0.23);
    this.origin.y = this.base.y + this.altitude;
    this.origin.x = this.base.x + Math.sin(0.66 * t) * air * 39;
    this.group.rotation.z = this.roll;
    if (t > 0.75 && live && Math.random() < dt * 24) {
      const p = this.systems[1 + Math.floor(Math.random() * 4)];
      if (p.alive) {
        const { x, y, z } = p.pos;
        w.particles.spawn({
          x: x + rand(-19, 19),
          y: y - 8,
          z: z + rand(-19, 19),
          vy: -195,
          life: 0.58,
          s0: 4,
          s1: 14,
          c0: C.white,
          c1: C.sandHi,
          a0: 0.52,
          a1: 0,
        });
        if (Math.random() < 0.42) w.life?.ripple(x, z, 130, 0.94);
        this.dust(v1.set(x, w.ground(x, z), z), 1, 1.8);
      }
    }
  }

  private poseLift(dt: number): void {
    const t = this.deployTime,
      fold = clamp(this.altitude / 61, 0, 1);
    this.crane.visible = fold > 0;
    this.crane.position.set(0, 14 - 43 * fold, 2);
    this.crane.rotation.z = 0.14 * Math.sin(t * 2) * fold;
    this.crane.scale.setScalar(fold);
    for (let i = 0; i < 4; i++) {
      const { side, z, pod, spar, blades } = this.fans[i],
        q = this.systems[i + 1];
      const k = THREE.MathUtils.smoothstep(t - (z > 0 ? 0.18 : 0), 0, 1.22);
      const x = side * (67 + 57 * k),
        y = 61 + Math.sin(k * Math.PI) * 13;
      spar.position.set(side * 46, y, z);
      spar.scale.x = 0.22 + 0.98 * k;
      pod.position.set(x, y, z);
      pod.rotation.z = side * (1 - k) * 1.32;
      pod.rotation.x = (z < 0 ? -1 : 1) * k * 0.19;
      blades.rotation.y = side * (this.w.time * 1.8 + t * 19 * k);
      const prev = v3.copy(q.pos);
      pod.getWorldPosition(q.pos);
      this.fans[i].inverse.copy(pod.matrixWorld).invert();
      if (dt > 0)
        q.vel
          .copy(q.pos)
          .sub(prev)
          .multiplyScalar(1 / dt)
          .clampLength(0, 125);
      else q.vel.setScalar(0);
    }
  }

  // Each leg reaches from its hip to wherever its foot is, with the knee held up and out to the side.
  private poseLegs(): void {
    const L = RIG.leg,
      a = L.thigh,
      c = L.shin;
    for (const l of this.legs) {
      const fold = clamp(this.altitude / 54, 0, 1);
      const hx = l.sx * L.hipX,
        hy = L.hipY,
        ax = l.sx * (L.footX - 26 * fold),
        ay = L.ankle + (1 - fold) * l.lift - this.bob / RS + fold * 9,
        az = l.zc + (1 - fold) * l.local + (l.front ? -17 : 17) * fold; // the foot stays on the ground while the hull dips
      LA.set(ax - hx, ay - hy, az - l.zc);
      const d = clamp(LA.length(), Math.abs(a - c) + 0.5, a + c - 0.2);
      LA.normalize();
      LB.set(l.sx * 0.5, 0.85, l.front ? -0.14 : 0.14);
      LB.addScaledVector(LA, -LB.dot(LA)).normalize(); // which way the knee is held
      const ca = clamp((a * a + d * d - c * c) / (2 * a * d), -1, 1),
        sa = Math.sqrt(1 - ca * ca);
      LC.copy(LA).multiplyScalar(ca).addScaledVector(LB, sa); // from the hip toward the knee
      l.thigh.position.set(hx, hy, l.zc);
      l.thigh.quaternion.setFromUnitVectors(DOWN, LC);
      const kx = hx + LC.x * a,
        ky = hy + LC.y * a,
        kz = l.zc + LC.z * a;
      LC.set(ax - kx, ay - ky, az - kz).normalize();
      l.shin.position.set(kx, ky, kz);
      l.shin.quaternion.setFromUnitVectors(DOWN, LC);
      l.foot.position.set(ax, ay, az);
      l.foot.rotation.x = l.stepping ? (l.to - l.from) * 0.012 * Math.sin(Math.PI * l.k) : 0;
    }
  }

  // Grinder arms: follow the ship, rear up and smash the ground.
  private swing(dt: number): void {
    const w = this.w,
      P = w.flight.pos,
      fighting = this.state === 'turrets' || this.state === 'systems' || this.state === 'opening' || this.state === 'core';
    const limp = this.state === 'dying' || this.state === 'dead' || this.stag.on;
    this.armHitT = Math.max(0, this.armHitT - dt);
    for (const a of this.arms) {
      if (!a.tgt.alive) continue; // shot off
      a.drum.rotation.x += dt * (limp ? 0 : a.phase === 3 ? 26 : a.phase === 2 ? 20 : 7);
      if (this.altitude > 1) {
        // The grinders retract as the grab lowers. They remain destructible.
        a.phase = 0;
        a.cd = 2.4;
        a.yaw += (0.46 - a.yaw) * ease(dt, 0.28);
        a.a += (-0.74 - a.a) * ease(dt, 0.28);
        a.b += (0.45 - a.b) * ease(dt, 0.28);
        continue;
      }
      if (limp) {
        a.phase = 0;
        a.a += (-0.42 - a.a) * ease(dt, 0.5);
        a.b += (-0.8 - a.b) * ease(dt, 0.5);
        continue;
      }
      // which way to reach: toward the ship if it is on this side, else a slow sweep
      const dx = (P.x - a.shoulder.x) * a.sx,
        dz = -(P.z - a.shoulder.z);
      const want = dx > 10 ? clamp(Math.atan2(dx, dz), 0.85, 2.0) : 1.15 + Math.sin(w.time * 0.5 + a.sx) * 0.3;
      if (a.phase <= 1) a.yaw += clamp(want - a.yaw, -0.9 * dt, 0.9 * dt);
      a.t += dt;
      if (a.phase === 0) {
        a.a += (0.55 + Math.sin(w.time * 0.8 + a.sx * 2) * 0.07 - a.a) * ease(dt, 0.3);
        a.b += (-1.05 + Math.sin(w.time * 1.1 + a.sx) * 0.06 - a.b) * ease(dt, 0.3);
        if (fighting && w.playerAlive) {
          a.cd -= dt;
          if (a.cd <= 0 && P.distanceTo(this.core.pos) < 760) {
            a.phase = 1;
            a.t = 0;
            a.a0 = a.a;
            a.b0 = a.b;
            a.struck = false;
            w.audio.servo(a.tip);
          }
        }
      } else if (a.phase === 1) {
        const k = clamp(a.t / 0.75, 0, 1),
          s = k * k * (3 - 2 * k);
        a.a = lerp(a.a0, 1.05, s);
        a.b = lerp(a.b0, -0.2, s);
        if (k >= 1) {
          a.phase = 2;
          a.t = 0;
        }
      } else if (a.phase === 2) {
        const k = clamp(a.t / 0.17, 0, 1);
        a.a = lerp(1.05, -0.4, k * k);
        a.b = lerp(-0.2, -0.72, k * k);
        if (k >= 1) {
          a.phase = 3;
          a.t = 0;
          this.impact(a);
        }
      } else if (a.phase === 3) {
        if (Math.random() < dt * 30) w.particles.sparks(a.tip.x + rand(-6, 6), a.tip.y - 4, a.tip.z + rand(-6, 6), C.orange, 2, 60);
        if (a.t > 0.55) {
          a.phase = 4;
          a.t = 0;
        }
      } else {
        const k = clamp(a.t / 1.0, 0, 1),
          s = k * k * (3 - 2 * k);
        a.a = lerp(-0.4, 0.55, s);
        a.b = lerp(-0.72, -1.05, s);
        if (k >= 1) {
          a.phase = 0;
          a.cd = this.rage ? rand(2.4, 3.8) : rand(5, 8);
        }
      }
      // the arm is solid enough to hurt: worst while it is coming down
      if (fighting && w.playerAlive && this.armHitT <= 0 && !w.cine) {
        const d = Math.min(segDist(P, a.shoulder, a.elbow), segDist(P, a.elbow, a.tip));
        if (d < (a.phase === 2 ? 15 : 10)) {
          this.armHitT = 1;
          w.damagePlayer(a.phase === 2 ? BOSS.slamDamage : BOSS.armDamage, a.tip);
          w.particles.sparks(P.x, P.y, P.z, C.orange, 8, 60);
          w.audio.clank();
        }
      }
    }
  }

  // The drum hits the ground.
  private impact(a: Arm): void {
    const w = this.w,
      P = w.flight.pos;
    this.pose();
    const x = a.tip.x,
      z = a.tip.z,
      y = w.ground(x, z);
    for (let i = 0; i < 14; i++)
      w.particles.spawn({
        x: x + rand(-8, 8),
        y: y + 2,
        z: z + rand(-8, 8),
        vx: rand(-70, 70),
        vy: rand(40, 130),
        vz: rand(-70, 70),
        life: rand(0.8, 1.6),
        s0: rand(2, 6),
        s1: 1.4,
        c0: i % 3 === 0 ? C.rust : i % 3 === 1 ? C.rust2 : C.desert,
        grav: 150,
        drag: 0.3,
      });
    for (let i = 0; i < 12; i++) {
      const an = (i / 12) * Math.PI * 2;
      w.particles.spawn({
        x,
        y: y + 2,
        z,
        vx: Math.cos(an) * 60,
        vy: rand(4, 14),
        vz: Math.sin(an) * 60,
        life: 1.1,
        s0: 6,
        s1: 17,
        c0: C.sandHi,
        c1: C.desert2,
        a0: 0.85,
        a1: 0.04,
        drag: 1.6,
      });
    }
    w.particles.sparks(x, y + 4, z, C.yellow, 12, 90);
    const d = P.distanceTo(a.tip);
    w.audio.slam(a.tip);
    if (d < 900) w.shake(clamp(1.3 - d / 600, 0.25, 1.2));
    if (!a.struck && d < 30 && w.playerAlive && !w.cine) {
      a.struck = true;
      w.damagePlayer(BOSS.slamDamage);
    }
  }

  // The two sensor lights in the slit follow the ship.
  private watch(dt: number): void {
    const P = this.w.flight.pos,
      E = RIG.eye;
    for (let i = 0; i < 2; i++) {
      const sx = i === 0 ? 1 : -1;
      this.wp(sx * E.x, E.y, E.z, v2);
      const dz = Math.max(40, v2.z - P.z),
        ahead = P.z < v2.z;
      let ex = ahead ? clamp(((P.x - v2.x) / dz) * 12, -E.rx, E.rx) : Math.sin(this.w.time * 0.7) * E.rx;
      let ey = ahead ? clamp(((P.y - v2.y) / dz) * 12, -E.ry, E.ry) : 0;
      if (this.state === 'dormant' && this.power <= 0) {
        ex = 0;
        ey = 0;
      }
      const m = this.eyes[i],
        k = ease(dt, 0.14);
      m.position.x += (sx * E.x + ex - m.position.x) * k;
      m.position.y += (E.y + ey - m.position.y) * k;
      this.eyesRage[i].position.copy(m.position);
    }
  }

  // Tracking lights, hull pulse, birds and the Jackals' flag.
  private dress(dt: number): void {
    const w = this.w,
      t = w.time,
      st = this.state,
      gone = st === 'dead',
      dying = st === 'dying',
      f = this.health,
      stun = this.stag.on,
      lit = this.lights.visible;
    const e2 = ease(dt, 0.55),
      past1 = st !== 'dormant' && st !== 'turrets',
      past2 = past1 && st !== 'systems';
    this.kst[0] += ((past1 ? 1 : 0) - this.kst[0]) * e2;
    this.kst[1] = this.kst[2] = this.kst[0];
    this.k2 += ((past2 ? 1 : 0) - this.k2) * e2;
    this.k3 += ((this.rage ? 1 : 0) - this.k3) * e2;
    this.kd = dying ? clamp((DIE - this.t) / DIE, 0, 1) : gone ? 1 : 0;
    const g = this.gaze,
      P = w.flight.pos,
      awake = lit && !gone && !dying;
    this.wp(0, RIG.eye.y, RIG.eye.z, v2);
    const dx = P.x - v2.x,
      dy = P.y - v2.y,
      dz = P.z - v2.z;
    g.yaw += ((awake ? clamp(Math.atan2(-dx, -dz), -1.1, 1.1) : 0) - g.yaw) * ease(dt, 0.22);
    g.pitch += ((awake ? clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6) : 0) - g.pitch) * ease(dt, 0.22);
    g.blink -= dt;
    if (g.blink < -0.13) g.blink = rand(2.4, 6);
    let lid = 0;
    if (!lit || gone) lid = 1;
    else if (dying) lid = clamp(0.3 + this.kd * 1.6, 0, 1);
    else if (stun) lid = Math.sin(t * 23) > 0 ? 0.85 : 0.3;
    else if (this.rage) lid = 0.45;
    else if (this.pat.busy || this.gape?.on || this.breathing > 0 || this.charging) lid = 0.4;
    if (awake && !stun && g.blink < 0) lid = 1;
    g.lid += (lid - g.lid) * ease(dt, 0.06);
    this.lids.forEach((m, i) => {
      m.position.y = 67 - g.lid * 6;
    });
    this.beatPh += dt * (0.85 + (1 - f) * 1.5 + (this.rage ? 0.5 : 0));
    const ph = this.beatPh % 1,
      th = (x: number) => (x < 0 ? 0 : Math.exp(-x * 9));
    this.beat = lit && !gone ? Math.max(th(ph), 0.6 * th(ph - 0.2)) : 0;
    this.glowMat.uniforms.uFlash.value = awake ? this.beat * 0.25 : 0;
    (this.glowMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.pale);
    if (awake) {
      this.wp(0, 0, RIG.mouth.z - 34, v2);
      w.fx.light(v2.x, this.origin.y + 16, v2.z, this.rage ? C.red : C.ice, 150 + this.beat * 70, 0.05, 0.5 + this.beat * 0.5);
    }
    this.pennant.rotation.y = Math.sin(t * 2.1) * 0.22 + Math.sin(t * 5.3) * 0.06 * (1 + this.k3 * 2) + clamp(this.driveV * 0.03, -0.3, 0.3);
    if (dying && this.kd > 0.3 && this.pennant.visible) {
      this.pennant.visible = false;
      this.pennant.getWorldPosition(v2);
      w.particles.explosion(v2.x, v2.y, v2.z, 7, [C.white, C.steel, C.graphite]);
    }
    this.motes.forEach((q, i) => {
      if (!q.mesh.visible) return;
      q.a += q.w * dt;
      q.mesh.position.set(Math.cos(q.a) * q.r, q.y + Math.sin(t * 1.3 + i * 2.1) * 5, Math.sin(q.a) * q.r);
      q.mesh.rotation.y = -q.a + (q.w > 0 ? 0 : Math.PI);
      q.mesh.rotation.z = Math.sin(t * 1.9 + i) * 0.14;
      if ((dying && this.kd > 0.1 + i * 0.06) || gone) q.mesh.visible = false; // they have somewhere else to be
    });
  }

  update(dt: number): void {
    const w = this.w,
      P = w.flight.pos;
    this.crawl(dt);
    this.swing(dt);
    this.watch(dt);
    this.pose(dt);
    this.dress(dt);
    const o = this.origin;
    // 0.19: stagger, the weapons that can be shot off, and the set pieces
    const was = this.stag.on;
    this.stag.update(dt);
    const stun = this.stag.on,
      alive = w.playerAlive && !w.cine;
    this.lastT = Math.max(0, this.lastT - dt);
    this.mk.update(
      dt,
      stun
        ? []
        : this.state === 'turrets'
          ? this.turrets.filter((t) => t.alive)
          : this.state === 'systems'
            ? this.systems.filter((q) => q.alive)
            : [],
    );
    for (const q of this.weapons) {
      q.targetable = q.alive && this.fighting;
      q.flash = Math.max(0, q.flash - dt * 7);
    }
    this.rackMat.uniforms.uFlash.value = this.rack.alive && this.rack.flash > 0.25 ? 1 : 0;
    this.pat.update(dt, this.seen, alive);
    if (stun || was) {
      // the eyes flicker, the hull runs blue, and with its guards still up the shutters drop off the core
      this.showEyes(!stun || Math.sin(w.time * 31) > -0.3);
      if (this.state !== 'dying' && this.state !== 'dead') {
        this.hullMat.uniforms.uFlash.value = stun ? 0.2 + Math.sin(w.time * 20) * 0.12 : 0;
        (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(stun ? C.cyan : 0xffffff);
      }
      if (stun && Math.random() < dt * 22) {
        this.wp(rand(-60, 60), rand(20, 100), rand(-100, 90));
        w.particles.sparks(v1.x, v1.y, v1.z, C.cyan, 3, 50);
      }
    }
    if (this.state === 'turrets' || this.state === 'systems') {
      const k = stun ? Math.min(1, (this.stag.dur - this.stag.t) / 0.4, this.stag.t / 0.5) : 0;
      this.shield.position.y = -RIG.shield.drop * k;
      this.shieldUp = !stun;
      this.core.targetable = stun;
    }
    for (const t of this.turrets) {
      if (stun || this.quiet || this.state === 'dormant' || this.state === 'dying' || this.state === 'dead') {
        t.flash = Math.max(0, t.flash - dt * 6);
        t.mat.uniforms.uFlash.value = 0;
      } else t.update(dt);
    }
    const dist = P.distanceTo(this.core.pos);
    if (w.combat && !this.quiet && alive && this.seen && this.fighting && !stun && dist < 910) {
      this.sweepT -= dt;
      if (this.sweepT <= 0 && !this.pat.busy && this.breathing <= 0 && w.combat.sweep < 0 && !w.arena.live) {
        this.sweepT = this.rage ? 7 : 12;
        w.combat.startSweep(false);
      }
      const weak = this.weak ?? (this.core.targetable ? this.core : null);
      if (weak) {
        const p = weak.pos;
        w.fx.light(p.x, p.y+8, p.z, C.amber, 53, 0, 1.4 + Math.sin(w.time*8)*.55);
      }
    }
    this.breathe(dt, dist);
    this.fires(dt, this.state === 'dead' ? 0.6 : 1);
    this.flash = Math.max(0, this.flash - dt * 7);
    // whatever is taking damage flashes white: the core with its cage, a turret with its sponson
    this.coreMat.uniforms.uFlash.value = this.plinthMat.uniforms.uFlash.value = this.flash > 0.25 ? 1 : 0;
    this.turrets.forEach((t, i) => {
      this.sponsonMats[i].uniforms.uFlash.value = t.alive && t.flash > 0.25 && this.active ? 1 : 0;
    });
    for (const q of this.systems) {
      q.flash = Math.max(0, q.flash - dt * 7);
      const open = q === this.mk.cur && q.alive,
        hot = q.alive && q.flash > 0.25;
      q.mat.uniforms.uFlash.value = hot ? 1 : open ? 0.3 + Math.sin(w.time * 9) * 0.16 : 0;
      (q.mat.uniforms.uFlashCol.value as THREE.Color).setHex(hot || !open ? 0xffffff : C.amber);
    }
    // the open turret glows amber between hits
    for (const t of this.turrets) {
      const open = t === this.mk.cur && t.alive && !stun && this.state === 'turrets';
      if (open && t.mat.uniforms.uFlash.value === 0) {
        t.mat.uniforms.uFlash.value = 0.3 + Math.sin(w.time * 9) * 0.16;
        (t.mat.uniforms.uFlashCol.value as THREE.Color).setHex(C.amber);
      } else if (!open || t.mat.uniforms.uFlash.value === 1) (t.mat.uniforms.uFlashCol.value as THREE.Color).setHex(0xffffff);
    }
    const pulse = 1 + Math.sin(w.time * 6) * 0.06 + (this.charging ? 0.25 : 0) + (this.rage ? 0.12 + Math.sin(w.time * 17) * 0.06 : 0);
    this.coreMesh.scale.setScalar(pulse);
    this.coreMesh.rotation.y += dt * (this.state === 'core' ? (this.rage ? 3.4 : 1.6) : 0.4);
    // moving parts: radar turns, crane swings, beacons blink, the furnace flickers, the jaw works
    const live = this.state !== 'dead' && this.power > 0;
    if (live && this.systems[0].alive) this.radar.rotation.y += dt * (this.state === 'systems' ? 3.2 : 1.7);
    this.crane.rotation.y = Math.sin(w.time * 0.9) * 0.42;
    this.roarT = Math.max(0, this.roarT - dt);
    if (this.active) {
      this.beacons.visible = Math.sin(w.time * (this.rage ? 18 : 9)) > -0.2;
      if (this.state !== 'dying')
        this.jawWant = stun
          ? 0.6
          : this.roarT > 0 || this.breathing > 0 || this.gape?.on
            ? 1
            : this.shellT < 0.55
              ? 0.8
              : 0.15 + (this.rage ? 0.12 : 0);
      else this.jawWant = this.roarT > 0 ? 1 : 0.5 + Math.sin(w.time * 9) * 0.3;
      if (this.roarT > 0 && this.state !== 'dying') this.flames(2);
    }
    this.jawOpen += (this.jawWant - this.jawOpen) * ease(dt, this.jawWant > this.jawOpen ? 0.07 : 0.16);
    const fl = 0.85 + this.jawOpen * 0.5 + Math.sin(w.time * 23) * 0.08 + Math.sin(w.time * 37) * 0.06;
    this.furnace.scale.y = fl;
    this.furnace.position.y = 28 * (1 - fl);
    // red hot in a rage
    if (this.rage && (this.state === 'core' || this.state === 'opening')) {
      this.hullMat.uniforms.uFlash.value = 0.27 + Math.sin(w.time * 7) * 0.09;
      (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.red);
    }

    switch (this.state) {
      case 'dormant':
        if (!w.rails && !w.cine && w.encounterActive(5)) this.begin(); // normally the world calls begin() when the intro ends
        break;
      case 'turrets':
        if (!stun) {
          if (!this.quiet) this.shells(dt, dist, 2.8 * this.wk);
          this.setPiece(dt);
        }
        this.turrets.forEach((t, i) => {
          if (!t.alive && this.plateOn[i]) {
            this.blowPlate(i);
            this.fireOn[i] = true;
          }
        });
        if (this.turrets.every((t) => !t.alive)) {
          // the guns are gone: what is left to shoot is what keeps the core shut in
          this.state = 'systems';
          this.missileT = 2.5;
          for (const q of this.systems) q.targetable = q.alive;
          w.audio.charge();
          w.banner('RIG TAKING FLIGHT', 'DESTROY RADAR AND LIFT FANS', 3.4);
          w.radio('systems', 'rixa', BOSS_RADIO.koran.systems!, 4);
          this.roar(1.0);
          w.arenaWave(1);
        }
        break;
      case 'systems':
        if (!stun) {
          if (!this.quiet) this.shells(dt, dist, 3.0 * this.wk);
          this.setPiece(dt);
        }
        // while the radar turns, the rack keeps putting guided missiles up
        if (!stun && !this.quiet && this.rack.alive && this.systems[0].alive && dist < 1000 && w.playerAlive) {
          this.missileT -= dt;
          if (this.missileT <= 0) {
            this.missileT = 4.6;
            this.wp(rand(-8, 8), RIG.rack.y, RIG.rack.z);
            this.barrage(v1);
          }
        }
        if (this.systems.every((q) => !q.alive)) {
          this.state = 'opening';
          this.t = 1.8;
          this.missileT = 5;
          w.banner('ARMOUR SHUTTERS FAILING', 'HIT THE COMMAND CORE', 3);
          w.audio.bossWarning();
          this.roar(1.3);
        }
        break;
      case 'opening':
        this.t -= dt;
        this.shield.position.y = -RIG.shield.drop * (1 - Math.max(0, this.t) / 1.8);
        if (Math.random() < dt * 14) {
          this.wp(rand(-18, 18), 58 + RIG.core.lift, RIG.core.z + rand(-18, 18));
          w.particles.sparks(v1.x, v1.y, v1.z, C.orange, 3, 30);
        }
        if (this.t <= 0) {
          w.radio('core', 'rixa', BOSS_RADIO.koran.open, 4);
          this.state = 'core';
          w.arenaWave(2);
          this.shieldUp = false;
          this.core.targetable = true;
          this.shield.visible = false;
          this.volleyT = 2.2;
        }
        break;
      case 'core': {
        const f = this.core.hp / this.core.maxHp,
          low = f < 0.5;
        this.damage(f);
        if (!this.last && f < 0.15 && f > 0) this.lastStand();
        if (stun) break;
        this.setPiece(dt);
        if (this.quiet) break;
        this.shells(dt, dist, (this.rage ? 2.2 : low ? 3.0 : 3.8) * this.wk);
        if (dist < 1000 && w.playerAlive) {
          this.volleyT -= dt;
          if (this.volleyT < 0.8 && !this.charging) {
            this.charging = true;
            w.audio.charge(this.core.pos);
          }
          if (this.volleyT <= 0) {
            this.charging = false;
            this.volleyT = this.rage ? 1.9 : low ? 2.5 : 3.4;
            this.volley(this.rage ? 9 : low ? 7 : 5);
          }
          if (f < 0.65 && this.rack.alive) {
            this.missileT -= dt;
            if (this.missileT <= 0) {
              this.missileT = this.rage ? 3.6 : low ? 5 : 7;
              this.wp(rand(-8, 8), RIG.rack.y, RIG.rack.z);
              this.barrage(v1);
            }
          }
          this.breath(dt, dist);
        }
        break;
      }
      case 'dying':
        this.die(dt);
        break;
      case 'dead':
        break;
    }
  }

  // The rig comes apart as the core's armour goes: plates, fires, an eye, then the rage.
  private damage(f: number): void {
    const w = this.w;
    if (this.stage < 1 && f < 0.82) {
      this.stage = 1;
      this.blowPlate(2);
      this.fireOn[2] = true;
    }
    if (this.stage < 2 && f < 0.62) {
      this.stage = 2;
      this.blowPlate(3);
      this.fireOn[3] = true;
      // one eye goes dark
      this.eyeDead[0] = true;
      this.showEyes(true);
      this.wp(RIG.eye.x, RIG.eye.y, RIG.eye.z - 3);
      w.particles.explosion(v1.x, v1.y, v1.z, 7, [C.amber, C.graphite, C.steel]);
      w.particles.sparks(v1.x, v1.y, v1.z, C.yellow, 14, 80);
    }
    if (this.stage < 3 && f < 0.48) {
      this.stage = 3;
      this.fireOn[4] = this.fireOn[5] = true;
      this.wp(RIG.fires[4].x, RIG.fires[4].y, RIG.fires[4].z);
      w.particles.explosion(v1.x, v1.y, v1.z, 12, this.colours);
      w.audio.explosion(false);
    }
    if (this.stage < 4 && f < BOSS.rageAt) {
      this.stage = 4;
      this.rage = true;
      this.fireOn[6] = this.fireOn[7] = true;
      this.showEyes(true);
      this.roar(1.5);
      w.audio.bossWarning();
      w.banner('THE RIG IS RUNNING RED HOT', 'FINISH THE CORE', 3.2);
      w.radio('rage', 'rixa', BOSS_RADIO.koran.rage, 4);
      this.breathT = Math.min(this.breathT, 2.5);
      w.arenaWave(3);
    }
    // the dead socket spits sparks now and then
    if (this.eyeDead[0] && Math.random() < 0.02) {
      this.wp(RIG.eye.x + rand(-5, 5), RIG.eye.y, RIG.eye.z - 2);
      w.particles.sparks(v1.x, v1.y, v1.z, C.cyan, 3, 40);
    }
  }

  // The main gun: the blast door drops and the gun bay glows for a moment, then a stream of shot
  // follows the ship. (0.19) The glowing mouth can be shot while it gapes: break it and no fire comes.
  private breath(dt: number, dist: number): void {
    const w = this.w,
      P = w.flight.pos;
    this.wp(0, RIG.mouth.y, RIG.mouth.z - 8, v2);
    if (this.breathing > 0) {
      if (this.breathing >= 1.05 && this.breathing - dt < 1.05) w.audio.breath(v2);
      this.breathing -= dt;
      if (this.breathing < 1.05) {
        this.flames(2);
        this.breathShot -= dt;
        if (this.breathShot <= 0) {
          this.breathShot = 0.1;
          const sp = 175,
            d = v2.distanceTo(P);
          v2.x += rand(-20, 20);
          v2.y += rand(-3, 3);
          // lead the ship: two passes are enough to settle where the fire and the ship meet
          let tt = d / sp;
          tt = v1.copy(P).addScaledVector(w.flight.vel, tt).distanceTo(v2) / sp;
          tt = v1.copy(P).addScaledVector(w.flight.vel, tt).distanceTo(v2) / sp;
          v1.copy(P)
            .addScaledVector(w.flight.vel, tt * 0.94)
            .sub(v2)
            .normalize();
          v1.x += rand(-0.045, 0.045);
          v1.y += rand(-0.035, 0.035);
          v1.normalize();
          w.spawnBolt(v2.x, v2.y, v2.z, v1, sp, BOSS.breathDamage, 1, C.magma, 8, 3.6);
        }
      }
      return;
    }
    if (this.gape?.on) return;
    this.breathT -= dt;
    // only at a ship in front of the face
    if (
      this.breathT <= 0 &&
      !this.pat.busy &&
      P.z < v2.z - 60 &&
      dist < 640 &&
      Math.abs(P.x - v2.x) < (v2.z - P.z) * 1.2 &&
      w.level.terrain.lineClear(v2, P)
    ) {
      this.breathT = (this.rage ? 6 : 10) * this.wk;
      this.breathShot = 0;
      this.roar(1.9);
      if (w.playerAlive) w.say('MAIN GUN  SHOOT THE MUZZLE', C.red, 2);
      this.gape = this.pat.charge(
        'MAIN GUN',
        (out) => {
          this.wp(0, RIG.mouth.y, RIG.mouth.z - 8, out);
        },
        1.2,
        34,
        C.magma,
        () => {
          this.breathing = 1.05;
        },
      );
    }
  }

  // Death: explosions march from stern to bow, the stacks go, the sensors fail, the blast door drops
  // off, the core runs away, and the whole rig goes up.
  private die(dt: number): void {
    const w = this.w,
      o = this.origin,
      e0 = DIE - this.t;
    this.t -= dt;
    this.boomT -= dt;
    const e = DIE - this.t,
      at = (x: number) => e >= x && e0 < x;
    if (this.boomT <= 0) {
      this.boomT = e < 3.6 ? 0.15 : 0.32;
      const k = clamp(e / 3.6, 0, 1),
        side = Math.random() < 0.5 ? 1 : -1;
      if (e < 3.6) this.wp(side * rand(18, 64), rand(26, 84), 95 - k * 205 + rand(-12, 12));
      else this.wp(rand(-60, 60), rand(20, 90), rand(-105, 90));
      w.particles.explosion(v1.x, v1.y, v1.z, rand(8, 15), this.colours);
      if (e > 2) w.combat?.fx.wave(v1, 46 + 10 * e, C.orange);
      w.audio.explosion(Math.random() < 0.3, v1);
      w.shake(0.35);
    }
    if (at(1.0))
      for (let i = 0; i < 4; i++) {
        this.blowPlate(i);
      }
    if (at(0.4)) this.fireOn.fill(true);
    if (at(2.0)) {
      for (const s of RIG.stacks) {
        this.wp(s.x, s.y - 6, s.z);
        w.particles.explosion(v1.x, v1.y, v1.z, 18, [C.rustDeep, C.graphite, C.gunmetal]);
      }
      w.audio.explosion(true);
      w.shake(0.9);
    }
    // eyes gutter and go out
    if (e > 2.4 && e < 3.4) {
      const on = Math.sin(e * 60) > 0.2;
      for (let i = 0; i < 2; i++) {
        const m = this.rage ? this.eyesRage[i] : this.eyes[i];
        m.visible = on && !this.eyeDead[i];
      }
    }
    if (at(3.4)) {
      this.eyeDead = [true, true];
      this.showEyes(false);
      this.lights.visible = false;
    }
    // the jaw tears loose and falls
    if (at(3.0)) {
      this.jawFall.on = true;
      this.jawFall.vy = 0;
      this.wp(0, RIG.jaw.y, RIG.jaw.z);
      w.particles.explosion(v1.x - 50, v1.y, v1.z, 10, this.colours);
      w.particles.explosion(v1.x + 50, v1.y, v1.z, 10, this.colours);
      w.audio.explosion(false);
    }
    if (this.jawFall.on && !this.jawFall.landed) {
      this.jawFall.vy -= 120 * dt;
      this.jaw.position.y += this.jawFall.vy * dt;
      this.jaw.position.z -= 14 * dt;
      this.jaw.rotation.x = Math.max(-0.5, this.jaw.rotation.x) + dt * 0.5;
      if (this.jaw.position.y <= 8.5) {
        this.jaw.position.y = 8.5;
        this.jaw.rotation.x = 0.06;
        this.jawFall.landed = true;
        this.wp(0, 2, this.jaw.position.z - 20);
        for (let i = 0; i < 16; i++) {
          const an = (i / 16) * Math.PI * 2;
          w.particles.spawn({
            x: v1.x + Math.cos(an) * 40,
            y: v1.y,
            z: v1.z + Math.sin(an) * 20,
            vx: Math.cos(an) * 50,
            vy: rand(6, 18),
            vz: Math.sin(an) * 50,
            life: 1.3,
            s0: 7,
            s1: 18,
            c0: C.sandHi,
            c1: C.desert2,
            a0: 0.85,
            a1: 0.04,
            drag: 1.4,
          });
        }
        w.audio.slam();
        w.shake(1.0);
      }
    }
    // the core runs away: brighter, bigger, the hull flickering white
    if (at(3.7) || at(4.7)) w.audio.charge();
    if (e > 3.6) {
      const k = clamp((e - 3.6) / (DIE - 3.6), 0, 1);
      this.coreMesh.scale.setScalar(1 + k * 1.1 + Math.sin(e * 40) * 0.1 * k);
      this.coreMat.uniforms.uFlash.value = Math.sin(e * (20 + k * 50)) > 0 ? k : 0;
      this.hullMat.uniforms.uFlash.value = Math.sin(e * (16 + k * 44)) > 0.3 ? 0.1 + k * 0.5 : 0.04;
      (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(k > 0.6 ? C.pale : C.amber);
      if (Math.random() < dt * 30) {
        this.wp(rand(-20, 20), RIG.core.y + rand(-16, 16), RIG.core.z + rand(-20, 20));
        w.particles.sparks(v1.x, v1.y, v1.z, C.yellow, 4, 90);
      }
    }
    if (this.t > 0) return;
    // final blast
    w.life?.blast(o);
    w.combat?.fx.wave(this.core.pos, 290, 0xffce70);
    this.state = 'dead';
    for (let i = 0; i < 14; i++) {
      this.wp(rand(-62, 62), rand(24, 96), rand(-112, 92));
      w.particles.explosion(v1.x, v1.y, v1.z, rand(22, 32), this.colours);
    }
    const gy = o.y + 3;
    for (let i = 0; i < 44; i++) {
      const an = (i / 44) * Math.PI * 2;
      w.particles.spawn({
        x: o.x + Math.cos(an) * 60,
        y: gy,
        z: o.z + Math.sin(an) * 90,
        vx: Math.cos(an) * 250,
        vy: rand(4, 18),
        vz: Math.sin(an) * 250,
        life: 1.3,
        s0: 9,
        s1: 22,
        c0: C.pale,
        c1: C.desert2,
        a0: 0.95,
        a1: 0.03,
        drag: 1.1,
      });
    }
    for (let i = 0; i < 50; i++) {
      this.wp(rand(-50, 50), rand(40, 90), rand(-90, 80));
      w.particles.spawn({
        x: v1.x,
        y: v1.y,
        z: v1.z,
        vx: rand(-130, 130),
        vy: rand(80, 260),
        vz: rand(-130, 130),
        life: rand(1.6, 2.8),
        s0: rand(3, 9),
        s1: 2,
        c0: this.colours[i % this.colours.length],
        grav: 120,
        drag: 0.2,
      });
    }
    this.lights.visible = false;
    this.beacons.visible = false;
    this.furnace.visible = false;
    this.showEyes(false);
    this.jawWant = 1;
    this.rage = false;
    w.audio.explosion(true);
    w.audio.bomb();
    w.audio.slam();
    w.shake(2.4);
    w.flashT = 1; // the last blast is heard at full level
    w.fx.slowT = 2.2; // the rig goes up in slow motion
    w.fx.impact(this.origin.x, this.origin.y + 40, this.origin.z, true);
    this.coreMesh.visible = false;
    this.coreMat.uniforms.uFlash.value = 0;
    this.hullMat.uniforms.uFlash.value = 0.62;
    (this.hullMat.uniforms.uFlashCol.value as THREE.Color).setHex(C.navy);
    this.fireOn.fill(true);
    // the blast takes the rig's escort with it
    for (const en of w.enemies) if (en.alive && en.enc === 5) en.hit(9999, en.pos);
    w.onBossDestroyed();
  }

  // Slow, heavy shells from the gun bay; the blast door drops just before each one.
  private shells(dt: number, dist: number, interval: number): void {
    const w = this.w;
    this.shellT -= dt;
    if (this.shellT > 0 || dist > 950 || !w.playerAlive || this.breathing > 0) return;
    this.wp(0, RIG.mouth.y, RIG.mouth.z);
    if (!w.level.terrain.lineClear(v1, w.flight.pos)) {
      this.shellT = 0.4;
      return;
    }
    this.shellT = interval;
    const sp = 185,
      d = v1.distanceTo(w.flight.pos);
    v2.copy(w.flight.pos)
      .addScaledVector(w.flight.vel, (d / sp) * 0.8)
      .sub(v1)
      .normalize();
    w.spawnBolt(v1.x, v1.y, v1.z, v2, sp, BOSS.shellDamage, 1, C.amber, 5, 3.2);
    w.audio.enemyLaser(v1);
  }

  private barrage(p: THREE.Vector3): void {
    const w=this.w;
    for (const s of [-1,0,1]) {
      v2.set(s*.81,1,s*.36).normalize();
      v3.copy(p).addScaledVector(v2,12);
      w.spawnEnemyMissile(v3,v2);
    }
  }

  // Fan of bolts from the core, telegraphed by the charge-up.
  private volley(n: number): void {
    const w = this.w,
      c = this.core.pos,
      sp = 235;
    const d = c.distanceTo(w.flight.pos);
    v2.copy(w.flight.pos)
      .addScaledVector(w.flight.vel, (d / sp) * 0.7)
      .sub(c)
      .normalize();
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 7.5 * D2R;
      v1.copy(v2).applyQuaternion(tq.setFromAxisAngle(UP, a));
      w.spawnBolt(c.x + v1.x * 16, c.y + v1.y * 16, c.z + v1.z * 16, v1, sp, BOSS.volleyDamage, 1, C.magma, 6, 1.6);
    }
    w.audio.enemyLaser(c);
    w.audio.explosion(false, c);
  }
}
