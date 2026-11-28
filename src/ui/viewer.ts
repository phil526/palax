import * as THREE from 'three';
import { PHASE_SCALE, SCYTHE_SCALE, phaseHunter, scythe } from '../entities/factions';
import { modelByName } from '../entities/models';
import { makeBoss, Boss } from '../game/bosses';
import type { World } from '../game/world';
import type { LevelId } from '../level/level';
import { LEVELS } from '../level/levels';
import { C } from '../palette';
import { shared, voxMaterial } from '../render/materials';

// The archive's model viewer: one ship or one of the giants, turning slowly against a dark
// backdrop. Keys are 'ship:<name>:<world whose colours it is shown in>' and 'boss:<world>'.
export class Viewer {
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(30, 456 / 248, 1, 20000);
  key = '';
  spin = 0.5;         // radians a second; the menu can push it round by hand
  private holder = new THREE.Group();
  private boss: Boss | null = null;
  private made: THREE.Object3D[] = [];
  private rh = 10; private rv = 10;
  private static Y = 4000; // far above the level, clear of its ground and its shadows

  constructor() {
    const back = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: C.navy, side: THREE.BackSide, depthWrite: false }));
    back.scale.setScalar(16000); back.position.y = Viewer.Y; back.renderOrder = -500; back.frustumCulled = false;
    this.scene.add(back, this.holder);
    this.holder.position.set(0, Viewer.Y, 0);
  }

  // The palette of the world a key belongs to.
  static world(key: string): LevelId { const p = key.split(':'); return (p[0] === 'boss' ? p[1] : p[2] ?? 'koran') as LevelId; }

  show(key: string, w: World): void {
    if (key === this.key) return;
    this.clear();
    this.key = key;
    const p = key.split(':');
    let o: THREE.Object3D | null = null;
    if (p[0] === 'boss') {
      const b = makeBoss(p[1] as LevelId, w); b.reset(true); this.boss = b;
      o = new THREE.Group(); o.add(b.group, ...b.extras);
    } else if (p[1] === 'scythe') o = scythe().mesh(voxMaterial({ ink: true }), SCYTHE_SCALE);
    else if (p[1] === 'phase') o = phaseHunter().mesh(voxMaterial({ ink: true }), PHASE_SCALE);
    else o = modelByName(p[1]);
    if (!o) return;
    // stand it on its own middle
    const box = new THREE.Box3().setFromObject(o), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    o.position.sub(mid);
    this.holder.add(o); this.made.push(o);
    this.holder.rotation.y = p[0] === 'boss' ? 2.6 : -2.4;
    this.rh = Math.hypot(size.x, size.z) / 2; this.rv = size.y / 2;
  }

  clear(): void {
    for (const o of this.made) { this.holder.remove(o); if (!this.boss) o.traverse((q) => { const m = q as THREE.Mesh; if (m.geometry) m.geometry.dispose(); }); }
    this.made.length = 0;
    if (this.boss) { this.boss.dispose(); this.boss = null; }
    this.key = '';
  }

  // `side`: the model stands in the right-hand third of the picture, beside the menu; otherwise it has the middle.
  update(dt: number, side: boolean, pw: number, ph: number, wide = false): void { // wide: the painted screens leave it the right-hand half
    this.holder.rotation.y += this.spin * dt;
    const c = this.cam, tv = Math.tan((c.fov * Math.PI) / 360), th = tv * (pw / ph), room = side ? (wide ? 0.4 : 124 / pw) : 0.8;
    const d = Math.max(this.rh / (th * room), (this.rv * 1.25) / (tv * (side ? 0.8 : 0.72)), this.rh * 1.6);
    c.aspect = pw / ph;
    c.position.set(0, Viewer.Y + d * 0.26, -d); c.up.set(0, 1, 0); c.lookAt(0, Viewer.Y, 0);
    if (side) c.setViewOffset(pw, ph, -Math.round(pw * (wide ? 0.23 : 0.335)), 0, pw, ph); else c.setViewOffset(pw, ph, 0, Math.round(ph * 0.06), pw, ph);
    c.near = Math.max(1, d - this.rh * 2.2); c.far = d + this.rh * 2.2 + 20000;
    c.updateProjectionMatrix();
    // no haze in here, and the light comes from over the viewer's shoulder
    shared.uFogNear.value = 1e6; shared.uFogFar.value = 2e6;
  }

  static palette(key: string): number[] { return LEVELS[Viewer.world(key)]!.theme.palette; }
}
