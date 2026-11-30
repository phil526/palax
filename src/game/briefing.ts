import * as THREE from 'three';
import { LevelId, START, ZONE_Z } from '../level/level';
import { far } from '../level/far';
import { PROLOGUE } from '../story';
import type { Controls } from './input';
import { SEAT, cockpitShot } from './camera';
import type { World } from './world';

// The mission intro: (the prologue, the first time), the system map with the story so far, the
// briefing on the world and whoever holds it, a fly-over of the level, and the Sunlance dropping
// in under the mission card. Fire moves on to the next part; pause skips the lot.
export type Phase = 'prologue' | 'map' | 'dossier' | 'tour' | 'drop';

// Where the three fly-over shots start on each world (distance down the route).
export const TOURS: Record<LevelId, number[]> = {
  koran: [1500, 2700, 3800], velta: [1300, 3600, 4900], draxis: [1300, 2500, 4700], nexus: [1200, 3500, 4700], lyria: [800, 2600, 3600],
};
export const SHOT = 3.4, ARENA_SHOT = 4.2, PAGE = 4.6, LOGO = 4.2;
const LEN: Record<Phase, number> = { prologue: PROLOGUE.length * PAGE + LOGO, map: 12.4, dossier: 10.5, tour: SHOT * 3 + ARENA_SHOT, drop: 5.4 };
const DROP = { back: 410, up: 260 };

const sm = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const v = new THREE.Vector3(), a = new THREE.Vector3();

export class Briefing {
  phases: Phase[];
  i = 0; t = 0; done = false;
  shot = 0;              // which fly-over shot is on (3 is the arena)
  private armed = false; // fire has to be let go once before it can skip anything
  private hit = false;

  constructor(private w: World, o: { prologue: boolean; drop: boolean; only?: Phase[] }) {
    this.phases = o.only ?? [...(o.prologue ? ['prologue' as Phase] : []), 'map', 'dossier', 'tour', ...(o.drop ? ['drop' as Phase] : [])];
    this.enter();
  }
  get phase(): Phase { return this.phases[this.i]; }
  get dur(): number { return LEN[this.phase]; }
  get total(): number { return this.phases.reduce((n, p) => n + LEN[p], 0); }

  private enter(): void {
    const w = this.w, p = this.phase;
    this.t = 0; this.hit = false; this.shot = 0;
    w.rig.root.visible = p === 'drop';
    this.picks(p !== 'tour'); // the fly-over shows the place, not what is lying about in it
    if (p === 'prologue' || p === 'map') w.audio.music('themeA', 0.6);
    else if (p === 'tour') w.audio.music('themeB', 0.62);
    else if (p === 'drop') { w.audio.music(null); w.trailInit = false; w.particles.clear(); }
    if (p === 'tour' || p === 'drop') w.audio.sweep();
  }
  next(): void {
    if (this.done) return;
    if (++this.i >= this.phases.length) { this.finish(); return; }
    this.enter();
  }
  skipAll(): void { if (!this.done) this.finish(); }
  private picks(show: boolean): void { for (const q of this.w.pickups) q.mesh.visible = show && q.active; }
  private finish(): void {
    const w = this.w;
    this.done = true; this.i = this.phases.length - 1;
    w.audio.music(null);
    w.rig.root.visible = true; this.picks(true);
    w.flight.resetRail(START.z); w.flight.boosting = false; w.trailInit = false;
    w.zone = 0;
  }

  update(dt: number, c: Controls): void {
    if (this.done) return;
    const w = this.w, press = c.fire || c.missile || c.bomb;
    if (!press) this.armed = true;
    this.t += dt;
    if (press && this.armed && this.t > 0.5) { this.armed = false; w.audio.select(); this.next(); return; }
    if (this.t >= this.dur) { this.next(); return; }
    const p = this.phase;
    if (p === 'tour') {
      const s = Math.min(3, Math.floor(this.t / SHOT));
      if (s !== this.shot) { this.shot = s; w.audio.sweep(); }
      const z = s < 3 ? far(TOURS[w.def.id][s]) : far(6000);
      let zone = 0; for (let k = 0; k < ZONE_Z.length; k++) if (z >= ZONE_Z[k]) zone = k;
      w.zone = zone; // so each shot is graded like its own part of the run
    } else if (p === 'drop') {
      this.place(dt);
      if (!this.hit && this.t >= 1.0) { this.hit = true; w.audio.music('titleHit', 0.8); w.shake(0.5); }
    }
  }

  // The dive onto the rail: steep at first, a roll on the way down, level at the start line.
  private place(dt: number): void {
    const w = this.w, fl = w.flight, k = Math.min(1, this.t / LEN.drop), r = w.railAt(START.z);
    const y = r.y + DROP.up * (1 - k) * (1 - k), z = START.z - DROP.back * (1 - k);
    const pitch = Math.atan2(-2 * DROP.up * (1 - k), DROP.back);
    const roll = Math.PI * 2 * sm((k - 0.4) / 0.32);
    fl.place(r.x, y, z, 0, pitch, roll, 150 - 60 * k);
    fl.boosting = k < 0.7; fl.throttleIn = 1;
    w.dropFx(dt);
  }

  // ---- cameras ----------------------------------------------------------------------------------
  camera(c: THREE.PerspectiveCamera): void {
    const w = this.w, p = this.phase;
    let fov = 52;
    c.up.set(0, 1, 0);
    if (p === 'drop') {
      const P = w.flight.pos, k = Math.min(1, this.t / LEN.drop), r = w.railAt(START.z);
      if (this.t < SEAT.drop) {
        // 0.34: the dive opens on Nero in his seat, head on through the canopy
        cockpitShot(c, w.flight, 1, this.t / SEAT.drop); return;
      } else if (this.t < 2.3) {
        // a fixed camera low on the left of the dive: the ship comes down at it and goes by
        const km = 0.47, ym = r.y + DROP.up * (1 - km) * (1 - km), zm = START.z - DROP.back * (1 - km);
        c.position.set(r.x + 34, ym - 12, zm + 6); c.lookAt(P.x, P.y, P.z); fov = 44;
      } else {
        // then in behind it, closing to where the chase camera will pick up
        const q = sm((this.t - 2.3) / (LEN.drop - 2.3));
        v.copy(w.flight.fwd); a.copy(w.flight.right);
        c.position.set(P.x - v.x * (58 - 34 * q) - a.x * 22 * (1 - q), P.y + 20 - 11 * q, P.z - v.z * (58 - 34 * q) - a.z * 22 * (1 - q));
        c.lookAt(P.x + v.x * 30, P.y + 2 * q, P.z + v.z * 30); fov = 50 + 14 * k;
      }
    } else {
      // (the map and the briefing cover the picture; the camera waits at the first shot)
      const s = p === 'tour' ? Math.min(3, Math.floor(this.t / SHOT)) : 0, k = p === 'tour' ? (s < 3 ? (this.t - s * SHOT) / SHOT : (this.t - 3 * SHOT) / ARENA_SHOT) : 0;
      if (s === 3) {
        // the arena: low in front of the boss, between the two near pillars, drifting across and in while it sleeps
        const o = w.boss.origin, ang = -0.38 + 0.5 * k, R = w.boss.ringR * (1.75 - 0.3 * sm(k));
        c.position.set(o.x + Math.sin(ang) * R, o.y + 40 + 40 * k, o.z - Math.cos(ang) * R);
        c.lookAt(o.x, o.y + w.boss.ringY * 0.55, o.z); fov = 50;
      } else {
        const z0 = far(TOURS[w.def.id][s]);
        if (s === 0) { // low and quick along the floor of the lane
          const z = z0 + 200 * k, r = w.railAt(z), l = w.railAt(z + 230);
          c.position.set(r.x + Math.sin(k * 3.1) * 10, r.y - 26 + 10 * k, z); c.lookAt(l.x, l.y - 14, z + 230); fov = 60;
        } else if (s === 1) { // high in the lane, looking down its length
          const z = z0 + 150 * k, r = w.railAt(z), l = w.railAt(z + 300);
          c.position.set(r.x - 14 + 28 * k, r.y + 40, z); c.lookAt(l.x, l.y - 34, z + 300); fov = 46;
        } else { // travelling forward but looking back at what has gone by
          const z = z0 + 170 * k, r = w.railAt(z), l = w.railAt(z - 260);
          c.position.set(r.x + 12 - 24 * k, r.y + 8 + 14 * k, z); c.lookAt(l.x, l.y - 6, z - 260); fov = 54;
        }
      }
    }
    if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
  }
}
