import * as T from 'three';
import type { World } from '../game/world';
import { shared, voxMaterial } from '../render/materials';
import { reliefTexture } from '../render/relief';
import { routeAt } from './terrain';
import { BOSS_POS, STORM } from './level';
import { oasis } from './oasis';
import { airMaterial } from './koranAir';
import { Batch, black, steel, iron, ochre, gold, cream, blue, palm, glider, freighter, wagon } from './koranModels';

const { sin, cos, PI } = Math,
  tau = 2 * PI,
  clamp = (x: number) => Math.max(0, Math.min(1, x));
const stream = (z: number) => routeAt(z).cx - 52 + sin(z * 0.013) * 12 - 6 * sin(z * 0.027);
const track = (z: number) => routeAt(z).cx + 34 + sin(z / 260) * 10;
type Tick = (time: number, shipZ: number, dt: number) => void;
const temp = new T.Object3D();
function wind(code: string) {
  const mat = voxMaterial();
  mat.vertexShader =
    'uniform float uTime;\n' + mat.vertexShader.replace('wp = modelMatrix * wp;', 'wp = modelMatrix * wp;' + code);
  mat.side = T.DoubleSide;
  return mat;
}

// Decorative only. All positions are in the expanded, playable coordinate system.
// Nothing in this group is added to the collision grid or the target list.
export class KoranLife {
  readonly group = new T.Group();
  private alloy = voxMaterial({ ink: true, glow: 0.72 });
  private rock = voxMaterial();
  private vegetation = wind('wp.x+=min(position.y*.09,1.5)*sin(wp.z*.34+wp.x*.08+uTime*2.4);');
  private wings = wind('wp.y+=abs(position.x)*.36*sin(uTime*10.+wp.z*.055);');
  private fall = airMaterial('cascade');
  private wash = airMaterial('wash');
  private wave = airMaterial('wash');
  private plane = new T.PlaneGeometry().rotateX(-PI / 2);
  private aircraft = freighter();
  private events: { z: number; range: number; obj: T.Object3D; tick?: Tick }[] = [];
  private fired = new Set<string>();
  private elapsed = 0;
  private seed = 91;
  private random = () => (this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0) / 4294967296;
  private rings: { mesh: T.Mesh; t: number; r: number; duration: number }[] = [];
  private debris = new T.InstancedMesh(fragment(), this.rock, 96);
  private chips: { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; life: number }[] = [];
  private finale = new T.Mesh(this.plane, this.wave);
  private finalTime = -1;

  constructor(private w: World) {
    // Decorative scenery must never come between the chase camera and the ship.
    for (const mat of [this.rock, this.alloy, this.vegetation]) {
      mat.fragmentShader = mat.fragmentShader.replace(
        'if (vW.y < uClipY)',
        'if (distance(vW,cameraPosition)<27. || distance(vW,uShip)<15. || vW.y < uClipY)',
      );
    }
    this.rock.defines.LANDSCAPE = 1;
    this.rock.uniforms.uRelief = { value: reliefTexture() };
    this.riverValley();
    this.colony();
    this.incidents();
    this.weather();
    this.pit();
    oasis(w, this.place.bind(this), stream, track, this.splash.bind(this));
    this.debris.frustumCulled = false;
    this.debris.count = 0;
    this.finale.visible = false;
    this.group.add(this.debris, this.finale);
    for (let i = 0; i < 14; i++) {
      const mesh = new T.Mesh(this.plane, this.wash);
      mesh.visible = false;
      this.group.add(mesh);
      this.rings.push({ mesh, t: 0, r: 0, duration: 0 });
    }
  }
  private place(obj: T.Object3D, z: number, tick?: Tick, range = 1290) {
    this.group.add(obj);
    this.events.push({ obj, z, range, tick });
    obj.visible = false;
  }
  private once(id: string, fn: () => void) {
    if (!this.fired.has(id)) {
      this.fired.add(id);
      fn();
    }
  }
  reset() {
    this.fired.clear();
    this.elapsed = 0;
    this.finalTime = -1;
    this.finale.visible = false;
    this.chips.length = this.debris.count = 0;
    this.rings.forEach((r) => {
      r.mesh.visible = false;
      r.duration = 0;
    });
    this.events.forEach((e) => (e.obj.visible = false));
    shared.uRush.value = 0;
  }
  dispose() {
    shared.uRush.value = 0;
    const materials = new Set<T.Material>();
    this.group.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.Mesh) materials.add(o.material);
    });
    materials.forEach((m) => m.dispose());
  }
  private riverValley() {
    const trees = palm(true),
      shrubs = palm(false),
      birds = glider();
    for (let start = 180; start < 7500; start += 450) {
      for (const tall of [true, false]) {
        const grove = new T.InstancedMesh(tall ? trees : shrubs, this.vegetation, tall ? 20 : 74);
        let count = 0;
        for (let i = 0; i < grove.count; i++) {
          const z = start + 450 * this.random(),
            s = i % 2 ? 1 : -1,
            x = stream(z) + s * (52 + this.random() * (s === 1 ? 15 : 55)),
            y = this.w.ground(x, z);
          if (Math.abs(x - track(z)) < 15 || y - routeAt(z).floor > 28 || z > 7590) continue;
          temp.position.set(x, y - 1, z);
          temp.rotation.set(0, this.random() * tau, 0.22 * (this.random() - 0.5));
          temp.scale.setScalar(0.63 + this.random() * (tall ? 1.03 : 1.34));
          temp.updateMatrix();
          grove.setMatrixAt(count++, temp.matrix);
        }
        grove.count = count;
        this.place(grove, start + 225, undefined, tall ? 964 : 615);
      }
    }
    for (const z of [403, 1090, 1820, 2980, 4030, 5250, 7110]) {
      const flock = new T.InstancedMesh(birds, this.wings, 13),
        base = stream(z),
        y = routeAt(z).floor;
      flock.frustumCulled = false;
      this.place(
        flock,
        z,
        (t, p) => {
          const flee = T.MathUtils.smoothstep(p, z - 300, z + 55);
          for (let j = 0; j < 13; j++) {
            const s = j % 2 ? 1 : -1;
            temp.position.set(
              base + 25 * sin(t + j) + s * flee * (100 + j * 7),
              y + 35 + 12 * cos(j * 2 + t) + flee * (95 + 6 * j),
              z + j * 6 + flee * 100,
            );
            temp.rotation.set(-flee * 0.33, s * (0.45 + flee), 0.34 * sin(j + t));
            temp.scale.setScalar(0.47 + 0.035 * j);
            temp.updateMatrix();
            flock.setMatrixAt(j, temp.matrix);
          }
          flock.instanceMatrix.needsUpdate = true;
        },
        640,
      );
    }
    for (const z of [850, 2680, 5960, 8010]) {
      const ray = new T.Mesh(birds, this.wings);
      ray.scale.set(8, 5, 8);
      this.place(ray, z, (t, p) => {
        ray.position.set(230 * sin(t * 0.21 + z), 258 + 22 * sin(t * 0.64), z + 65 * cos(t * 0.21 + z));
        ray.rotation.set(0.13 * cos(t), Math.atan2(230 * cos(t * 0.21 + z), -65 * sin(t * 0.21 + z)), 0.32 * sin(t * 0.63));
      });
    }
    for (const [z, h] of [
      [426, 103],
      [1185, 127],
      [2045, 95],
      [3190, 135],
      [5390, 115],
      [6950, 101],
    ]) {
      const end = stream(z) - 34,
        y = this.w.ground(end, z),
        x = end - 54;
      const ledge = new Batch();
      for (let j = 0; j < 6; j++) {
        ledge.mesa(
          x - j * 34,
          y - 16,
          z + 12 * sin(j * 2),
          39 + j * 4,
          h + 16 + (j ? 17 * sin(j * 1.56) : 0),
          52 + j * 6,
          j % 2 ? 0xd67b40 : 0xde8749,
        );
      }
      for (let k = 0; k < 24; k++)
        ledge.rock(x + sin(k * 4) * 51, y, z + cos(k * 4) * 45, 7, 6 + (k % 7), 9, 0xc57544, 0, k);
      this.place(new T.Mesh(ledge.geo(), this.rock), z);
      const strip = new T.PlaneGeometry(1, 1, 20, 26),
        a = strip.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const u = a.getX(i),
          d = strip.attributes.uv.getY(i);
        a.setXYZ(
          i,
          x + 24 + 42 * d + u * 26 + 1.5 * sin(u * 14),
          y + h + 2 - (h + 8) * d * d,
          z + u * (55 + d * 16) - 22 - 14 * d,
        );
      }
      this.place(new T.Mesh(strip, this.fall), z, (t, p, dt) => {
        if (Math.abs(p - z) < 560 && this.random() < dt * 24)
          this.mist(end + 7, y + 3, z - 36 + 38 * (this.random() - 0.5), true, 1.8);
      });
    }
    // Rounded brows beneath the high rim and a chain of wind-carved arches.
    for (let z = 245; z < 8650; z += 465) {
      const b = new Batch(),
        r = routeAt(z);
      for (const s of [-1, 1]) {
        const x = r.cx + s * (r.hw + 8);
        b.mesa(x, r.floor - 17, z, 51, 228 - r.floor, 98, 0xd17a46);
        for (let j = 0; j < 14; j++)
          b.rock(
            x - s * (27 + this.random() * 28),
            r.floor + 12,
            z + this.random() * 160 - 80,
            14,
            10 + this.random() * 16,
            12,
            0xbd6637,
            0,
            j,
          );
        for (let j = 0; j < 3; j++)
          b.mesa(x + s * (260 + 208 * this.random()), 171, z + 195 * j, 96, 115 + this.random() * 127, 129, 0xad6653);
      }
      this.place(new T.Mesh(b.geo(), this.rock), z, undefined, 1650);
    }
    for (const z of [790, 2760, 5570, 7540]) {
      const r = routeAt(z),
        b = new Batch();
      b.arch(r.cx, r.floor + 273, z, r.hw * 1.1);
      for (const side of [-1, 1]) b.mesa(r.cx + side * r.hw, r.floor - 12, z, 71, 222, 62, 0xcc7041);
      this.place(new T.Mesh(b.geo(), this.rock), z);
    }
  }
  private colony() {
    const locomotive = wagon(true),
      trailer = wagon(false);
    for (const start of [450, 1950, 3610, 5250, 6790]) {
      const train = new T.Group();
      for (let k = 0; k < 7; k++) train.add(new T.Mesh(k ? trailer : locomotive, this.alloy));
      this.place(
        train,
        start + 370,
        (t, p) => {
          const front = start + 175 + clamp((p - start + 800) / 2200) * 790;
          train.children.forEach((car, j) => {
            const z = front - j * 26,
              x = track(z),
              y = this.w.ground(x, z);
            car.position.set(x, y + 2.2, z);
            car.rotation.order = 'YXZ';
            car.rotation.y = Math.atan2(track(z + 10) - track(z - 10), 20);
            car.rotation.x = -Math.atan2(this.w.ground(track(z + 10), z + 10) - this.w.ground(track(z - 10), z - 10), 20);
          });
        },
        1480,
      );
    }
    for (const [z, s] of [
      [692, 1],
      [2450, -1],
      [4100, 1],
      [6570, -1],
      [7410, 1],
      [8360, -1],
      [9460, 1],
      [9860, -1],
    ]) {
      const r = routeAt(z),
        x = r.cx + s * (r.hw - 74),
        y = r.floor + 9;
      const b = new Batch(),
        arm = new Batch(),
        wheel = new Batch();
      b.cyl(0, 26, 0, 34, 76, black);
      b.cyl(0, 61, 0, 37, 13, ochre);
      for (let j = 0; j < 6; j++) b.cyl(0, 8 + j * 8, 0, 34.7, 2, j % 3 ? iron : gold, j % 3 ? 0 : 1);
      for (const side of [-1, 1]) {
        b.cyl(-6, 105, side * 19, 6, 92, steel);
        b.cyl(-6, 145, side * 19, 6.5, 5, gold, 0.85);
        b.pod(-31, 40, side * 14, 14, 29, 22, iron);
        for (let i = 0; i < 4; i++) b.box(-38.4, 33 + i * 5, side * 14, 1, 2, 19, 0xff5e17, 1);
        arm.box(45, 0, side * 7, 103, 6, 4, ochre);
        arm.box(45, 15, side * 7, 98, 3, 3, gold);
        for (let j = 0; j < 9; j++) arm.box(j * 10, 7, side * 7, 3, 16, 3, iron, 0, j % 2 ? 0.62 : -0.62);
      }
      arm.pod(-17, 5, 0, 47, 24, 35, ochre);
      arm.pod(-16, 12, 0, 44, 7, 36, black);
      wheel.cyl(0, 0, 0, 10, 22, iron, 0, PI / 2);
      wheel.ring(0, 0, 0, 32, gold);
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12;
        wheel.box(18 * cos(a), 18 * sin(a), 0, 32, 3, 5, steel, 0, a);
        wheel.box(34 * cos(a), 34 * sin(a), 0, 12, 8, 18, ochre, 0, a + 0.36);
      }
      const rig = new T.Mesh(b.geo(), this.alloy),
        boom = new T.Mesh(arm.geo(), this.alloy),
        axis = new T.Mesh(wheel.geo(), this.alloy);
      rig.position.set(x, y, z);
      rig.rotation.y = s === 1 ? 0 : PI;
      rig.add(boom);
      boom.position.y = 72;
      boom.add(axis);
      axis.position.set(95, 2, 0);
      this.place(rig, z, (t, p, dt) => {
        boom.rotation.z = 0.18 + 0.49 * sin(t * 0.64 + z);
        axis.rotation.z = -t * 1.34;
        if (Math.abs(p - z) > 680) return;
        if (this.random() < dt * 10) this.mist(x - 6 * s, y + 149, z + (this.random() < 0.5 ? 19 : -19), false, 1.8);
        if (this.random() < dt * 6) {
          this.w.particles.sparks(x + s * 76, y + 72 + 95 * sin(boom.rotation.z), z - 10, cream, 6, 45);
          this.mist(x + s * 81, y + 72 + 95 * sin(boom.rotation.z), z, false, 1.4);
        }
      });
    }
    for (const [z, side] of [
      [2260, 1],
      [3730, -1],
      [6550, 1],
      [7970, -1],
    ]) {
      const x = routeAt(z).cx + side * 192,
        y = this.w.ground(x, z) + 34;
      const pad = new Batch();
      pad.cyl(x, y - 23, z, 28, 44, steel);
      pad.cyl(x, y, z, 42, 5, black);
      pad.ring(x, y + 2, z, 34, gold, 0.93, PI / 2);
      for (let i = 0; i < 8; i++) pad.bulb(x + 40 * cos(i * 0.785), y + 3, z + 40 * sin(i * 0.785), 2, 2, 2, blue, 1);
      this.place(new T.Mesh(pad.geo(), this.alloy), z);
      const air = new T.Mesh(this.aircraft, this.alloy);
      this.place(air, z, (t, p, dt) => {
        const k = T.MathUtils.smoothstep(p, z - 590, z + 240);
        air.position.set(x - side * 542 * k * k, y + 13 + 212 * k, z + 270 * k * k);
        air.rotation.set(-0.15 * k, -side * k * 1.9, side * 0.25 * sin(k * PI));
        if (k > 0.05 && k < 0.34 && this.random() < dt * 25) this.mist(x + this.random() * 35 - 17, y + 4, z, false, 1.5);
      });
    }
  }
  private incidents() {
    const w = this.w;
    const bridge = new T.Group();
    for (const s of [-1, 1]) {
      const b = new Batch();
      b.box(21.5 * s, 0, 0, 43, 5, 18, steel);
      for (const k of [-1, 1]) {
        b.box(21.5 * s, 5, 9 * k, 43, 2, 1.5, ochre);
        for (let j = 0; j < 5; j++) b.box((4 + j * 8) * s, -6, k * 7, 2, 12, 2, iron, 0, j % 2 ? 0.72 : -0.72);
      }
      const half = new T.Mesh(b.geo(), this.alloy);
      half.position.set(9 - 43 * s, 116, 4300);
      bridge.add(half);
    }
    this.place(bridge, 4300, (t, p) => {
      const drop = T.MathUtils.smoothstep(p, 3880, 4125);
      bridge.visible = drop < 1;
      bridge.children.forEach((half, j) => {
        half.rotation.z = (j ? -1 : 1) * drop * 1.5;
        half.position.y = 116 - 105 * drop ** 3;
      });
      if (drop > 0 && drop < 1)
        this.once('fracture', () => {
          w.audio.crush(bridge.children[0].position);
          w.shake(0.28);
          for (const x of [-31, 9, 49]) {
            w.particles.explosion(x, 112, 4300, 12, [gold, ochre, black]);
            this.scatter(x, 112, 4300, 11);
          }
        });
      if (drop > 0.89 && p < 4250)
        this.once('fall', () => {
          w.audio.slam();
          this.impact(12, 35, 4300, 22);
          w.shake(0.35);
        });
    });
    for (const z of [635, 3720, 8050]) {
      const liner = new T.Mesh(this.aircraft, this.alloy);
      liner.scale.setScalar(3.9);
      liner.rotation.y = PI + 0.41;
      this.place(
        liner,
        z,
        (t, p) => {
          const d = p - z + 164;
          liner.position.set(
            routeAt(z).cx - d * 0.62,
            routeAt(z).floor + (z === 635 ? 267 : 212) + 11 * sin(t * 0.46),
            z - 166 - d * 1.33,
          );
          liner.rotation.z = 0.16 * sin(t * 0.51);
        },
        1160,
      );
    }
    const wreck = new T.Mesh(this.aircraft, this.alloy),
      z = 3380,
      wall = routeAt(z);
    wreck.scale.setScalar(1.45);
    this.place(wreck, z, (t, p, dt) => {
      const k = T.MathUtils.smoothstep(p, z - 730, z - 276);
      wreck.position.set(wall.cx - 179 + (wall.hw + 145) * k, wall.floor + 254 - 185 * k * k, z - 180 + 180 * k);
      wreck.rotation.set(0.86 * k, 1.1, k * 2.4);
      const v = wreck.position;
      if (k === 1 && p < z + 20)
        this.once('crash', () => {
          w.particles.explosion(v.x, v.y, v.z, 30, [gold, ochre, steel]);
          w.audio.explosion(true, v);
          w.shake(0.4);
          this.scatter(v.x, v.y, v.z, 24);
        });
      if (k > 0.1 && p < z + 200 && this.random() < dt * 40) this.flame(v.x - 14, v.y + 7, v.z - 9);
    });
    const pipe = new Batch(),
      x = routeAt(7160).cx - 167,
      y = 102;
    pipe.cyl(x, y, 7160, 7, 268, ochre, 0, PI / 2);
    for (let j = -3; j <= 3; j++) {
      pipe.cyl(x, y, 7160 + j * 42, 8, 5, steel, 0, PI / 2);
      pipe.cyl(x, 52, 7160 + j * 42, 4, 100, black);
    }
    this.place(new T.Mesh(pipe.geo(), this.alloy), 7160, (t, p, dt) => {
      if (p > 6810 && p < 7280) {
        this.once('burst', () => {
          w.particles.explosion(x, y, 7160, 22, [gold, ochre, black]);
          w.audio.explosion(true);
          w.shake(0.25);
        });
        if (this.random() < dt * 42) this.flame(x + 6, y, 7160);
        w.fx.light(x, y + 12, 7160, 0xff7224, 135, 0, 1.25 + 0.23 * sin(18 * t));
      }
    });
    for (const z of [1350, 2860, 5610, 7890]) {
      const r = routeAt(z),
        x = r.cx + r.hw - 42;
      const marker = new T.Group();
      this.place(
        marker,
        z,
        (t, p) => {
          if (p > z - 335 && p < z)
            this.once('slide' + z, () => {
              this.scatter(x, 196, z, 22);
              this.mist(x, 191, z, false, 3);
            });
        },
        520,
      );
    }
  }
  private weather() {
    const front = airMaterial('front'),
      vortex = airMaterial('vortex');
    for (let i = 0; i < 3; i++) {
      const cloud = new T.Mesh(new T.PlaneGeometry(2400, 960), front),
        z = STORM.z0 + 76 + i * 116;
      this.place(
        cloud,
        z,
        (t, p) => {
          cloud.position.set(36 * sin(t * 0.38 + i), 344 - 55 * i, z + 34 * cos(t * 0.42 + i));
          cloud.visible = p < z;
        },
        1830,
      );
    }
    for (let i = 0; i < 5; i++) {
      const z = STORM.z0 + 130 + 237 * i,
        r = routeAt(z),
        x = r.cx + (i % 2 ? 1 : -1) * 155;
      const funnel = new T.Mesh(new T.CylinderGeometry(0.42, 0.04, 1, 26, 22, true), vortex);
      funnel.scale.set(294, 392, 294);
      this.place(
        funnel,
        z,
        (t, p, dt) => {
          funnel.position.set(x + 35 * sin(t * 0.68), r.floor + 197, z);
          funnel.rotation.y = t * 1.3;
          if (Math.abs(p - z) < 450 && this.random() < dt * 17) {
            const a = t * 7;
            this.w.particles.spawn({
              x: funnel.position.x + 54 * cos(a),
              y: 59 + this.random() * 85,
              z: z + 54 * sin(a),
              vx: -94 * sin(a),
              vy: 33,
              vz: 94 * cos(a),
              life: 1,
              s0: 2.4,
              c0: 0x723a2c,
              spin: 9,
              glow: 0,
            });
          }
        },
        1140,
      );
    }
    const markers = new Batch();
    for (let z = STORM.z0 - 115; z < STORM.z1 + 86; z += 81) {
      for (const s of [-1, 1]) {
        const x = routeAt(z).cx + 94 * s,
          y = this.w.ground(x, z);
        markers.cyl(x, y + 21, z, 1.1, 44, black);
        for (let j = 0; j < 3; j++) markers.box(x - s * j * 3, y + 43 - j * 3, z, 4, 2.7, 2, blue, 1);
      }
    }
    this.place(new T.Mesh(markers.geo(), this.alloy), (STORM.z0 + STORM.z1) * 0.5, undefined, 1720);
  }
  private pit() {
    // Benches follow the outer wall beyond the playable pit. Keep the entrance clear.
    for (const s of [-1, 1])
      for (let k = -3; k <= 3; k++) {
        const z = BOSS_POS.z + k * 228,
          x = s * (routeAt(z).hw + 12),
          b = new Batch(),
          lift = new Batch(),
          cables = new Batch();
        for (let j = 0; j < 4; j++) {
          const cx = x + s * j * 26,
            h = 54 + j * 48;
          b.box(cx, h - 36, z, 87, 70, 248, j % 2 ? 0xb75f32 : 0x93472d);
          b.box(cx, h, z, 92, 5, 251, black);
          b.box(cx - s * 46, h, z, 2, 2.5, 238, gold, 0.68);
          for (let i = 0; i < 6; i++) b.box(cx - s * 43, h + 7, z - 100 + i * 38, 2, 14, 2, steel);
        }
        b.box(x, 137, z, 22, 280, 21, steel);
        b.box(x - 34 * s, 273, z, 98, 12, 16, ochre);
        for (const side of [-1, 1]) {
          b.box(x + side * 8, 272, z, 5, 26, 22, iron);
          b.bulb(x + side * 8, 287, z, 3, 3, 3, gold, 1);
          cables.cyl(0, 105, side * 10, 1.35, 210, steel);
        }
        lift.pod(0, 0, 0, 45, 7, 42, iron);
        lift.pod(0, 15, 0, 38, 23, 30, ochre);
        for (let i = -2; i <= 2; i++) lift.box(i * 7, 14, 0, 2, 24, 32, black);
        lift.box(0, -3, 0, 46, 2, 43, gold, 0.94);
        this.place(new T.Mesh(b.geo(), this.alloy), z);
        const hoist = new T.Mesh(lift.geo(), this.alloy);
        hoist.add(new T.Mesh(cables.geo(), this.alloy));
        this.place(hoist, z, (t) => {
          const h = 140 + 76 * sin(t * 0.56 + k + s);
          hoist.position.set(x - 69 * s, h, z);
          // Piston stroke ends inside the crosshead.
          for (const rope of hoist.children) rope.scale.y = (273 - h) / 210;
        });
      }
  }
  private flame(x: number, y: number, z: number) {
    const r = this.random();
    this.w.particles.spawn({
      x,
      y,
      z,
      vx: r * 20,
      vy: 39 + 47 * r,
      vz: this.random() * 16 - 8,
      life: 0.84,
      s0: 10,
      s1: 3,
      c0: cream,
      c1: 0xff4212,
      a0: 1,
      a1: 0,
      glow: 1,
    });
    this.w.particles.spawn({
      x,
      y: y + 16,
      z,
      vx: 12,
      vy: 42,
      life: 2.5,
      s0: 9,
      s1: 39,
      c0: 0x452e2e,
      c1: steel,
      a0: 0.81,
      a1: 0,
      glow: 0,
    });
  }
  water(x: number, z: number) {
    return z > 184 && z < 7660 && Math.abs(x - stream(z)) < 48 && this.w.ground(x, z) - routeAt(z).floor < 21;
  }
  private mist(x: number, y: number, z: number, wet: boolean, k: number) {
    this.w.particles.spawn({
      x,
      y,
      z,
      vx: 12 * this.random(),
      vy: 12 + 12 * this.random(),
      vz: this.random() * 12 - 6,
      life: 1.45,
      s0: 4 * k,
      s1: 15 * k,
      c0: wet ? 0xcaffff : 0xe8bb90,
      c1: wet ? 0xeaffff : 0xb77246,
      a0: 0.46,
      a1: 0,
      glow: 0,
    });
  }
  splash(x: number, z: number, size: number) {
    const y = this.w.ground(x, z);
    for (let j = 0; j < Math.min(size * 2, 28); j++) {
      const a = j * 2.4;
      this.w.particles.spawn({
        x,
        y: y + 1,
        z,
        vx: cos(a) * size * 2,
        vz: sin(a) * size * 2,
        vy: 12 + this.random() * size * 5,
        grav: 76,
        life: 1.1,
        s0: 1 + size * 0.15,
        s1: 0.52,
        c0: 0xffffff,
        c1: 0x97faff,
        a0: 0.92,
        a1: 0,
        glow: 0.07,
      });
    }
    this.mist(x, y, z, true, size * 0.17);
  }
  private scatter(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n && this.chips.length < 96; i++) {
      const a = tau * this.random(),
        speed = 10 + this.random() * 41;
      this.chips.push({
        x,
        y,
        z,
        vx: cos(a) * speed,
        vy: 12 + this.random() * 44,
        vz: sin(a) * speed,
        size: 1 + this.random() * Math.min(n * 0.32, 6),
        life: 3,
      });
    }
  }
  impact(x: number, y: number, z: number, size: number) {
    if (size < 3) return;
    const g = this.w.ground(x, z);
    if (y - g > size * 2 + 12) return;
    if (size >= 8) this.w.fx.light(x, g + 5, z, 0xff7838, 80 + size * 5, 0.34, 1.13);
    if (this.water(x, z)) {
      this.splash(x, z, size);
      return;
    }
    this.scatter(x, y + 2, z, Math.min(15, Math.ceil(size)));
    this.ripple(x, z, Math.min(158, 12 + 7 * size), 1.2);
    for (let j = 0; j < 6; j++) this.mist(x + size * sin(j), g + 2, z + size * cos(j), false, size * 0.09);
  }
  ripple(x: number, z: number, r: number, duration: number) {
    const ring = this.rings.find((a) => !a.mesh.visible);
    if (!ring) return;
    ring.mesh.visible = true;
    ring.mesh.position.set(x, this.w.ground(x, z) + 1.6, z);
    ring.t = 0;
    ring.r = r;
    ring.duration = duration;
  }
  foot(p: T.Vector3) {
    this.ripple(p.x, p.z, 94, 0.74);
    this.scatter(p.x, p.y + 4, p.z, 6);
  }
  blast(p: T.Vector3) {
    this.finalTime = 0;
    this.finale.position.set(p.x, this.w.ground(p.x, p.z) + 12, p.z);
  }
  update(dt: number) {
    const w = this.w,
      f = w.flight,
      p = f.pos;
    this.elapsed += dt;
    for (const e of this.events) {
      e.obj.visible = Math.abs(e.z - p.z) < e.range;
      if (e.obj.visible) e.tick?.(this.elapsed, p.z, dt);
    }
    shared.uRush.value += ((f.boosting && w.playerAlive ? 1 : 0) - shared.uRush.value) * Math.min(1, dt * 8);
    if (w.playerAlive && w.rails && p.y - w.ground(p.x, p.z) < 36 && this.random() < dt * 28) {
      const water = this.water(p.x, p.z);
      for (const s of [-1, 1]) {
        const x = p.x + s * 6,
          y = w.ground(x, p.z);
        w.particles.spawn({
          x,
          y: y + 1,
          z: p.z,
          vx: 27 * s,
          vy: water ? 26 : 14,
          vz: -13,
          grav: 33,
          life: 0.84,
          s0: 1.4,
          s1: water ? 3 : 8,
          c0: water ? 0xffffff : 0xe59356,
          c1: water ? 0x79ecec : cream,
          a0: 0.77,
          a1: 0,
          glow: 0,
        });
      }
    }
    for (let j = this.chips.length - 1; j >= 0; j--) {
      const c = this.chips[j];
      c.life -= dt;
      c.vy -= 98 * dt;
      c.y += c.vy * dt;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      const g = w.ground(c.x, c.z);
      if (c.life < 0 || c.y < g - 6) {
        this.chips.splice(j, 1);
        continue;
      }
      if (c.y < g && c.vy < 0) {
        c.y = g;
        c.vy *= -0.35;
        if (c.life > 0.55) this.mist(c.x, g, c.z, false, 0.36);
        c.life = Math.min(c.life, 0.55);
      }
    }
    this.debris.count = this.chips.length;
    this.chips.forEach((c, i) => {
      temp.position.set(c.x, c.y, c.z);
      temp.rotation.set(c.life * 4, i + c.life * 5, i);
      temp.scale.setScalar(c.size * clamp(c.life * 3));
      temp.updateMatrix();
      this.debris.setMatrixAt(i, temp.matrix);
    });
    if (this.debris.count) this.debris.instanceMatrix.needsUpdate = true;
    this.rings.forEach((a) => {
      if (!a.mesh.visible) return;
      a.t += dt;
      const k = a.t / a.duration;
      a.mesh.visible = k < 1;
      a.mesh.scale.setScalar(a.r * (0.15 + 0.85 * k));
      a.mesh.position.y -= (dt * 2.3) / a.duration;
    });
    if (this.finalTime >= 0) {
      this.finalTime += dt;
      this.finale.visible = this.finalTime < 2.3;
      this.finale.scale.setScalar(160 + this.finalTime * 857);
      this.wave.uniforms.opacity.value = clamp(1 - this.finalTime / 2.3);
    }
  }
}
function fragment() {
  const b = new Batch();
  b.rock(0, 0, 0, 1, 0.68, 0.77, 0xad5a38);
  return b.geo();
}
