import * as T from 'three';
import { Batch, blue, steel, iron, ochre, black, cream } from '../level/koranModels';
import { voxMaterial } from '../render/materials';
import { C } from '../palette';
import type { World } from './world';
import { rand } from './types';

// Detached wing sections and burning nacelles use the same light as the hull.
// The shield is an additive rim on a sphere, so blasts can pass behind terrain.
export class CombatEffects {
  readonly group = new T.Group();
  readonly metal = voxMaterial({ glow: 0.7 });
  private shards: { mesh: T.Mesh; v: T.Vector3; spin: T.Vector3; age: number; burn: boolean }[] = [];
  private shells: { mesh: T.Mesh<T.SphereGeometry, T.ShaderMaterial>; age: number; size: number; follow: boolean }[] = [];
  private next = 0;
  private pulse = 0;
  constructor(private w: World) {
    const wing = new Batch(),
      motor = new Batch();
    wing.pod(0, 0, 0, 7, 0.9, 3.4, steel);
    wing.box(0, 0.48, 0.4, 6.5, 0.2, 1.2, ochre);
    wing.box(2.2, 0, 0, 0.65, 1.05, 3.48, cream);
    wing.pod(-3, 0, -1, 1.4, 1.4, 4, black);
    motor.cyl(0, 0, 0, 1.6, 5, iron, 0, Math.PI / 2);
    motor.cyl(0, 0, -1, 1.7, 1.4, ochre, 0, Math.PI / 2);
    motor.cyl(0, 0, -2.6, 1.2, 0.4, blue, 1, Math.PI / 2);
    const geo = [wing.geo(), motor.geo()];
    for (let i = 0; i < 36; i++) {
      const mesh = new T.Mesh(geo[i % 2], this.metal);
      this.group.add(mesh);
      this.shards.push({ mesh, v: new T.Vector3(), spin: new T.Vector3(), age: 0, burn: false });
    }
    const sphere = new T.SphereGeometry(1, 36, 22);
    for (let i = 0; i < 9; i++) {
      const mat = new T.ShaderMaterial({
        transparent: true,
        side: T.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
        blending: T.CustomBlending,
        uniforms: { tint: { value: new T.Color() }, fade: { value: 0 } },
        vertexShader: `varying vec3 n,p;void main(){vec4 q=modelMatrix*vec4(position,1.);n=mat3(modelMatrix)*normal;p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
        fragmentShader: `uniform vec3 tint;uniform float fade;varying vec3 n,p;
    layout(location=1) out highp vec4 gGlow;
    void main(){
      float edge=1.-abs(dot(normalize(cameraPosition-p),normalize(n)));
      float waves=.72+.16*sin(p.y*2.1+p.z*.7)+.12*sin(p.x*1.6+p.z);
      vec3 c=tint*(.03+.5*pow(edge,4.)+1.35*pow(edge,22.))*waves*fade;
      gl_FragColor=vec4(c,1.);gGlow=vec4(.44*c,1.);
    }`,
        // Preserve the packed depth/outline and heat channels.
        blendSrc: T.OneFactor,
        blendDst: T.OneFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      });
      const mesh = new T.Mesh(sphere, mat);
      this.group.add(mesh);
      this.shells.push({ mesh, age: 0, size: 0, follow: false });
    }
    this.reset();
  }
  reset() {
    for (const a of [...this.shards, ...this.shells]) a.mesh.visible = false;
  }
  dispose() {
    this.metal.dispose();
    for (const a of this.shells) a.mesh.material.dispose();
  }
  wave(p: T.Vector3, r: number, col: number, follow = false) {
    const a = this.shells[this.pulse++ % this.shells.length];
    a.mesh.position.copy(p);
    a.mesh.visible = true;
    a.mesh.material.uniforms.tint.value.setHex(col);
    a.size = r;
    a.follow = follow;
    a.age = 0;
    a.mesh.scale.setScalar(1);
    this.w.fx.ring(p.x, p.y, p.z, r * 0.35);
  }
  breakUp(p: T.Vector3, velocity: T.Vector3, size: number) {
    this.wave(p, 27 * size, 0xffb24e);
    for (let j = 0; j < 4; j++) {
      const a = this.shards[this.next++ % this.shards.length],
        side = j < 2 ? 1 : -1;
      a.mesh.position.copy(p);
      a.mesh.position.x += side * size * 4;
      a.mesh.visible = true;
      a.mesh.scale.setScalar(size);
      a.v.copy(velocity).multiplyScalar(0.25);
      a.v.x += side * rand(10, 42);
      a.v.y += rand(-12, 37);
      a.v.z -= rand(21, 75);
      a.age = 0;
      a.spin.set(rand(-5, 5), rand(-7, 7), rand(2, 8) * side);
      a.burn = j === 1;
    }
  }
  update(dt: number) {
    const w = this.w;
    for (const a of this.shells)
      if (a.mesh.visible) {
        a.age += dt / (a.follow ? 0.53 : 0.48);
        if (a.age >= 1) {
          a.mesh.visible = false;
          continue;
        }
        if (a.follow) a.mesh.position.copy(w.flight.pos).addScaledVector(w.flight.fwd, 5);
        a.mesh.material.uniforms.fade.value = (1 - a.age) ** 0.8;
        a.mesh.scale.setScalar(a.size * (0.08 + 0.92 * (1 - (1 - a.age) ** 2)));
      }
    for (const a of this.shards)
      if (a.mesh.visible) {
        const p = a.mesh.position;
        a.age += dt;
        a.v.y -= 83 * dt;
        p.addScaledVector(a.v, dt);
        a.mesh.rotation.x += a.spin.x * dt;
        a.mesh.rotation.y += a.spin.y * dt;
        a.mesh.rotation.z += a.spin.z * dt;
        if (a.burn) {
          w.particles.spawn({
            x: p.x,
            y: p.y,
            z: p.z,
            life: 0.43,
            s0: 2.3,
            s1: 5,
            c0: C.orange,
            c1: C.shadow,
            a0: 0.86,
            a1: 0,
            glow: 0.22,
          });
          if (a.age > 0.38) {
            w.particles.explosion(p.x, p.y, p.z, 5, [C.orange, C.graphite, C.yellow]);
            a.burn = false;
          }
        }
        if (p.y <= w.ground(p.x, p.z)) {
          if (w.life?.water(p.x, p.z)) w.life.splash(p.x, p.z, 4);
          else w.particles.sparks(p.x, p.y, p.z, C.orange, 4, 26);
          a.mesh.visible = false;
        }
        if (a.age > 3) a.mesh.visible = false;
      }
  }
}
