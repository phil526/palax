import { reliefTexture } from '../render/relief';
import { landscape } from './landscape';
import * as THREE from 'three';
import { VoxModel } from '../render/voxel';
import { liquidMaterial, terrainMaterial, voxMaterial, shared } from '../render/materials';
import type { AABB, Theme } from './level';
import { far, old } from './far';
import { LANE, PAD, Terrain, riverX as riverNow, routeAt as routeNow } from './terrain';

// Scenery code gives places on the first layout of the route unless it is run inside now(): the
// look-ups below and the base class move them to where they lie on the route as it is flown.
let NOW = false;
const Z = (z: number) => (NOW ? z : far(z));
const CLEAR = 184; // the least height over the floor of anything that crosses the lane for looks (the ship flies up to 166)
export function routeAt(z: number): { cx: number; hw: number; floor: number } { return routeNow(Z(z)); }
export function riverX(z: number): number { return riverNow(Z(z)); }
// The place on the first layout for z (z itself outside now()): for rules written against that layout.
export const was = (z: number): number => (NOW ? old(z) : z);
export const isNow = (): boolean => NOW;

// A fixed 0..1 number for n: scenery is scattered the same way every time.
export function rnd(n: number): number { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }

// A piece of the scenery that moves: rotors, pump jacks, hanging loads, cable buckets, blinking lamps.
// 0.23 (G6) adds three more: 'frame' shows a model on some of the four steps of a cycle (amp is which, a bit each), so a
// few models take turns as the poses of one moving thing; 'fall' slides a model down and starts it again; 'run' does
// the same along the route.
export interface Mover { mesh: THREE.Mesh; kind: 'spin' | 'rock' | 'swing' | 'slide' | 'blink' | 'bob' | 'turn' | 'frame' | 'fall' | 'run'; speed: number; amp: number; phase: number; x0: number }

// What every world's scenery is made of: the ground, box-built structures in chunks along the
// route, the boxes that can be flown into, and the parts that move.
export class Scenery {
  terrain = new Terrain();
  group = new THREE.Group();
  solids: AABB[] = [];
  private buckets = new Map<number, AABB[]>();
  turrets: { pos: THREE.Vector3; enc: number }[] = []; // fixed guns, in place from the start
  padPos = new THREE.Vector3(PAD.x, PAD.y, PAD.z);
  protected mat = voxMaterial();
  private detailMat?:THREE.ShaderMaterial;
  protected rockMat = terrainMaterial();
  protected farMat = voxMaterial({ unlit: true, rim: 0, glow: 0 }); // weather silhouettes: flat and dark, so only their outline reads
  protected glowMat = voxMaterial({ unlit: true, fogAmt: 0.45 }); // lamps and lit things that should carry through haze
  movers: Mover[] = [];
  // lamps that blink together, in two sets; each set is kept apart for places given the old way and the new
  private lamps = [new VoxModel(), new VoxModel(), new VoxModel(), new VoxModel()];
  protected get blinkA(): VoxModel { return this.lamps[NOW ? 2 : 0]; }
  protected get blinkB(): VoxModel { return this.lamps[NOW ? 3 : 1]; }

  constructor() { this.group.add(this.terrain.group); }

  // Run a piece of building code with places taken as they lie on the route now (the new
  // stretches have no place on the first layout). Models made inside are committed inside.
  protected now<T>(fn: () => T): T { const was = NOW; NOW = true; try { return fn(); } finally { NOW = was; } }
  protected Z(z: number): number { return Z(z); }

  // Call when everything is built.
  protected finish(): void {
    const detail=voxMaterial({rim:.24});
    detail.side=THREE.DoubleSide;
    detail.defines.LANDSCAPE=1;
    detail.uniforms.uRelief={value:reliefTexture()};
    this.detailMat=detail;
    landscape(this.group,this.terrain,detail,shared.uStyle.value);
    this.lamps.forEach((m, i) => {
      if (!m.boxes.length) return;
      if (i < 2) for (const b of m.boxes) b.z = far(b.z);
      this.now(() => this.mover(m, 0, 0, 0, 'blink', 0.85, 0.5, (i % 2) * 0.5));
    });
    this.animate(0);
  }

  dispose(): void {
    this.terrain.dispose();
    this.detailMat?.dispose();
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    for (const m of [this.mat, this.rockMat, this.farMat, this.glowMat, this.hotMat]) m.dispose();
  }

  protected mover(m: VoxModel, x: number, y: number, z: number, kind: Mover['kind'], speed: number, amp = 0, phase = 0, mat: THREE.Material = this.mat): THREE.Mesh {
    // a model built round its own middle is moved as a whole; one built in place, box by box
    if (!NOW) { if (x === 0 && y === 0 && z === 0) for (const b of m.boxes) b.z = far(b.z); else z = far(z); }
    const mesh = m.mesh(mat, 1);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.movers.push({ mesh, kind, speed, amp, phase, x0: kind === 'bob' ? y : x });
    if (kind === 'frame' || kind === 'fall' || kind === 'run') mesh.frustumCulled = false; // (one model holds every one along the route)
    return mesh;
  }

  // Turn the rotors, rock the pumps, swing the loads. Looks only: none of it can be hit.
  animate(t: number): void {
    for (const m of this.movers) {
      const a = t * m.speed + m.phase;
      if (m.kind === 'spin') m.mesh.rotation.z = a;
      else if (m.kind === 'turn') m.mesh.rotation.y = a;
      else if (m.kind === 'rock') m.mesh.rotation.x = Math.sin(a) * m.amp;
      else if (m.kind === 'swing') m.mesh.rotation.z = Math.sin(a) * m.amp;
      else if (m.kind === 'slide') m.mesh.position.x = m.x0 + Math.sin(a) * m.amp;
      else if (m.kind === 'bob') m.mesh.position.y = m.x0 + Math.sin(a) * m.amp;
      else if (m.kind === 'frame') m.mesh.visible = ((m.amp >> Math.floor((a - Math.floor(a)) * 4)) & 1) === 1;
      else if (m.kind === 'fall') m.mesh.position.y = -(a - Math.floor(a)) * m.amp;
      else if (m.kind === 'run') m.mesh.position.z = (a - Math.floor(a)) * m.amp;
      else m.mesh.visible = a - Math.floor(a) < m.amp;
    }
  }

  // ---- 0.23 (G6): things that move by themselves. Looks only: none of it is solid and none of it can be hit. ----
  life = { flags: 0, trees: 0, falls: 0, traffic: 0, floes: 0 }; // how many of each this world has
  lifeAt: [number, number, number][] = [];                       // and where they stand (for the checks)
  protected hotMat = voxMaterial({ unlit: true, fogAmt: 0.45, heat: 0.8 }); // lit from within, and the air above it shimmers

  // Three models take turns as the poses of something that moves to and fro: one way, upright, the other way, upright.
  private poses(P: VoxModel[], speed: number, phase: number): void {
    [0b0001, 0b1010, 0b0100].forEach((steps, f) => { if (P[f].boxes.length) this.mover(P[f], 0, 0, 0, 'frame', speed, steps, phase); });
  }
  // Pennants on poles at the foot of the walls, streaming out and snapping in the wind.
  protected lifeFlags(z0: number, z1: number, step: number, cloth: number[], pole: number): void {
    const P = [new VoxModel(), new VoxModel(), new VoxModel()], poles = new VoxModel();
    for (let z = z0, i = 0; z < z1; z += step, i++) {
      const side = i % 2 ? 1 : -1, p = routeAt(z), x = this.wallX(z, side, p.floor + 16) - side * 12, y = this.g(x, z), h = 36 + (i % 3) * 5, col = cloth[i % cloth.length];
      if (y > p.floor + 14 || Math.abs(x - p.cx) < Math.min(LANE, p.hw - 40) + 8) continue;
      poles.box(x, y + h / 2, z, 1.5, h, 1.5, pole, false, false); poles.box(x, y + h + 1, z, 2.6, 2, 2.6, pole, false, false);
      for (let f = 0; f < 3; f++) for (let k = 0; k < 4; k++) P[f].box(x - 3.6 - k * 5.2, y + h - 4.6 - (f === 1 ? k * 0.9 : 0), z + (f - 1) * k * 1.9, 5.4, 8 - k * 1.5, 1, k === 3 ? cloth[(i + 1) % cloth.length] : col, false, false);
      this.life.flags++; this.lifeAt.push([x, y, z]);
    }
    this.commit(poles); this.poses(P, 1.5, 0);
  }
  // Young trees between the route and the walls, their crowns swaying.
  protected lifeTrees(z0: number, z1: number, step: number, trunk: number, leaf: number[]): void {
    const G = [0, 1].map(() => [new VoxModel(), new VoxModel(), new VoxModel()]), stat = new VoxModel();
    for (let z = z0, i = 0; z < z1; z += step, i++) for (const side of [-1, 1]) {
      const p = routeAt(z), q = rnd(z * 0.37 + side), x = this.wallX(z, side, p.floor + 18) - side * (10 + q * 16), y = this.g(x, z), h = 26 + rnd(z + side * 3) * 16;
      if (y > p.floor + 16 || y < p.floor - 3 || Math.abs(x - p.cx) < Math.min(LANE, p.hw - 40) + 12) continue; // not on a ledge, not in the river, not where the ship can fly
      stat.box(x, y + h * 0.3, z, 3.2, h * 0.6, 3.2, trunk, false, false);
      const P = G[(i + (side > 0 ? 1 : 0)) % 2];
      for (let f = 0; f < 3; f++) {
        const s = f - 1;
        P[f].box(x + s * 1.1, y + h * 0.8, z, 2.6, h * 0.4, 2.6, trunk, false, false);
        P[f].box(x + s * 2.6, y + h + 2, z + s * 0.8, 15, 6, 15, leaf[0], false, false);
        P[f].box(x + s * 3.6, y + h + 6.6, z, 9, 4.4, 9, leaf[1], false, false);
        P[f].box(x + s * 3 + 9, y + h - 1.4, z, 6, 3, 7, leaf[0], false, false);
        P[f].box(x + s * 3 - 9, y + h - 0.4, z + 2, 6, 3, 7, leaf[2] ?? leaf[0], false, false);
      }
      this.life.trees++; this.lifeAt.push([x, y, z]);
    }
    this.commit(stat); this.poses(G[0], 0.42, 0); this.poses(G[1], 0.36, 0.4);
  }
  // Lava running down the walls into a glowing pool, from a lip of dark rock.
  protected lifeFalls(z0: number, z1: number, step: number, hot: number[], lip: number): void {
    const flow = new VoxModel(), stat = new VoxModel(), pool = new VoxModel(), GAP = 9;
    for (let z = z0, i = 0; z < z1; z += step, i++) {
      const side = i % 2 ? 1 : -1, p = routeAt(z), top = p.floor + 48 + rnd(z) * 26, x = this.wallX(z, side, top) - side * 1.2, bottom = this.g(x - side * 5, z);
      if (top - bottom < 20 || top - bottom > 110) continue;
      stat.box(x, top + 2.5, z, 7, 6, 8, lip, false, false);
      let k = 0;
      for (let y = top; y > bottom - GAP; y -= GAP) flow.box(x - side * 2.6, y, z + (k % 2 ? 0.7 : -0.7), 2.4, 5.4, 3.6, hot[k++ % hot.length], true, false);
      pool.box(x - side * 5, bottom + 0.5, z, 10, 1.1, 10, hot[0], true, false); pool.box(x - side * 7, bottom + 0.4, z + 5, 5, 0.9, 5, hot[1] ?? hot[0], true, false);
      this.life.falls++; this.lifeAt.push([x, bottom, z]);
    }
    this.commit(stat); this.commit(pool, false, this.hotMat);
    if (flow.boxes.length) this.mover(flow, 0, 0, 0, 'fall', 2.1, GAP, 0, this.hotMat);
  }
  // Lines of small craft going the ship's way high over the route, well above where it can fly.
  protected lifeTraffic(z0: number, z1: number, body: number[], lights: number[]): void {
    const LOOP = 360;
    // (0.26: the ship can fly up to 166 over the floor now, so the lines are 34 higher than they were)
    [[52, 0.5, 184], [84, -0.42, 202], [118, 0.18, 220]].forEach(([speed, lane, up], g) => {
      const m = new VoxModel();
      for (let z = z0 + g * 110; z < z1; z += LOOP) for (const s of [1, -1]) {
        const p = routeAt(z), x = p.cx + s * lane * p.hw + (s > 0 ? 0 : 14), y = p.floor + up + (s > 0 ? 0 : 9), zz = z + (s > 0 ? 0 : LOOP / 2);
        m.box(x, y, zz, 5, 2.2, 9, body[g % body.length], false, false); m.box(x, y + 1.5, zz - 1, 3, 1.2, 4, body[(g + 1) % body.length], false, false);
        m.box(x, y, zz - 4.9, 3.8, 1, 0.8, lights[0], true, false); m.box(x, y - 0.3, zz + 4.9, 2.6, 0.8, 0.8, lights[1] ?? lights[0], true, false);
        this.life.traffic++; this.lifeAt.push([x, y, zz]);
      }
      if (m.boxes.length) this.mover(m, 0, 0, 0, 'run', speed / LOOP, LOOP, g * 0.31);
    });
  }
  // Slabs of ice riding the meltwater.
  protected lifeFloes(z0: number, z1: number, step: number, depth: number, cols: number[]): void {
    const G = [new VoxModel(), new VoxModel()];
    for (let z = z0, i = 0; z < z1; z += step, i++) {
      const q = rnd(z * 0.71), x = riverX(z) + (q - 0.5) * 38, y = routeAt(z).floor - depth * 0.55 + 0.25;
      G[i % 2].box(x, y, z, 6 + q * 7, 1.3, 5 + rnd(z) * 6, cols[i % cols.length], false, false);
      if (i % 3 === 0) G[(i + 1) % 2].box(x + 9, y - 0.1, z + 7, 3.4, 1, 3, cols[(i + 1) % cols.length], false, false);
      this.life.floes++; this.lifeAt.push([x, y, z]);
    }
    G.forEach((m, k) => { if (m.boxes.length) this.mover(m, 0, 0, 0, 'bob', 1.2 + k * 0.5, 0.42, k * 2.1); });
  }

  protected g(x: number, z: number): number { return this.terrain.heightAt(x, Z(z)); }

  // First x from the route centre outward where the ground rises above minH.
  protected wallX(z: number, side: number, minH: number): number {
    const p = routeAt(z);
    for (let d = 0; d < 540; d += 6) { const x = p.cx + side * d; if (this.g(x, z) > minH) return x; }
    return p.cx + side * 540;
  }

  protected commit(m: VoxModel, rock = false, mat?: THREE.Material): void {
    if (!m.boxes.length && !m.shapes.length) return;
    if (!NOW) for(const shape of m.shapes) shape.z=far(shape.z);
    if (!NOW) for (const b of m.boxes) b.z = far(b.z); // each box goes to where its middle lies now
    const mesh = m.mesh(mat ?? (rock ? this.rockMat : this.mat), 1, rock);
    if(rock){
      const bank=new Float32Array(mesh.geometry.attributes.position.count*2);
      bank.fill(1000);
      mesh.geometry.setAttribute('uv',new THREE.BufferAttribute(bank,2));
    }
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    for (const b of m.boxes) {
      if (!b.solid) continue;
      const a: AABB = { x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y - b.h / 2, y1: b.y + b.h / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 };
      this.putSolid(a);
    }
  }

  // Scenery is built in chunks along the route, so what is behind the camera or lost in the haze is not drawn.
  protected chunks(len = 700): { at: (z: number) => VoxModel; done: (rock?: boolean, mat?: THREE.Material) => void } {
    const store = new Map<number, VoxModel>(), nowStore = new Map<number, VoxModel>();
    return {
      at: (z: number) => { const st = NOW ? nowStore : store, k = Math.floor(Z(z) / len); let m = st.get(k); if (!m) { m = new VoxModel(); st.set(k, m); } return m; },
      done: (rock = false, mat?: THREE.Material) => { for (const m of store.values()) this.commit(m, rock, mat); this.now(() => { for (const m of nowStore.values()) this.commit(m, rock, mat); }); },
    };
  }

  addSolid(a: AABB): void {
    if (!NOW) { const dz = far((a.z0 + a.z1) / 2) - (a.z0 + a.z1) / 2; a.z0 += dz; a.z1 += dz; }
    this.putSolid(a);
  }
  private putSolid(a: AABB): void {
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

  // (0.26: what crosses over the lane for looks keeps CLEAR above the floor at the least. That was 150 while the
  // ship could fly 132 over the floor; it can fly 166 over it now.)
  // An arch from wall to wall over the lane (a root, a rib, a span of ice): nearly flat across the
  // middle, where the ship flies under it, and dropping steeply to the walls. `top` is its height
  // above the floor at the middle; it is raised if it would not clear the lane. Looks only.
  protected arch(m: VoxModel, z: number, top: number, thick: number, col: number, cap = -1, pow = 4, depth = thick, under = -1): void {
    const p = routeAt(z), f = p.floor, half = p.hw + 16, n = Math.max(14, Math.round(half / 8));
    const kk = Math.pow(Math.min(0.9, (LANE + 26) / half), pow);
    top = Math.max(top, 34 + (CLEAR - 34 + thick) / (1 - kk));
    const yAt = (k: number) => f + 34 + (top - 34) * (1 - Math.pow(Math.abs(k), pow));
    // Follow the same clearance curve with an elliptical cross-section.
    // Join each section to its neighbours so there are no steps at the shoulders.
    const radial=16, segments=n*3;
    if(shared.uStyle.value===1){
      // Ferns grow from the upper surface, clear of the flight corridor.
      for(let i=0;i<23;i++){
        const k=1.86*rnd(i*79+z)-.93, x=p.cx+k*half;
        const y=yAt(k)-58*Math.pow(Math.abs(k),32)+thick*.42;
        const size=5+rnd(i+z)*10;
        for(let j=0;j<4;j++){
          const blade=new THREE.SphereGeometry(1,6,4);
          blade.scale(size*.24,size*.75,size*.19);
          blade.rotateZ((j-1.5)*.66); blade.rotateY(j*.48+x);
          blade.translate(x,y+size*.3,0);
          m.shape(blade,z,[0x367842,0x7da73b,0x87bf46,0x27583c][j]);
        }
      }
    }
    const positions:number[]=[], indices:number[]=[];
    for(let j=0;j<=segments;j++){
      const k=j/segments*2-1, y=yAt(k)-58*Math.pow(Math.abs(k),32);
      for(let i=0;i<radial;i++){
        const angle=i*Math.PI*2/radial;
        const v=j*radial+i, w=j*radial+(i+1)%radial;
        const rise=Math.cos(angle);
        positions.push(p.cx+k*half, y+rise*(thick*.5+Math.max(rise,0)*1.8),Math.sin(angle)*depth*.5);
        if(j<segments)indices.push(v,w,v+radial,w,w+radial,v+radial);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);
    geo.computeVertexNormals();m.shape(geo,z,col);
    const c=new THREE.Color();
    for(let i=0;i<positions.length/3;i++){
      const h=Math.cos(i%radial*Math.PI*2/radial), stripe=Math.sin(i*.18);
      c.set(h>.62+.09*stripe && cap>=0?cap:h<-.8 && under>=0?under:col);
      c.multiplyScalar(.91+.065*stripe+.045*Math.sin(i*.73));
      geo.attributes.color.setXYZ(i,c.r,c.g,c.b);
    }
  }
  // Height of the underside of such an arch above the floor at k (-1 wall, 0 middle, 1 wall).
  protected archY(z: number, top: number, thick: number, k: number, pow = 4): number {
    const p = routeAt(z), half = p.hw + 16, kk = Math.pow(Math.min(0.9, (LANE + 26) / half), pow);
    top = Math.max(top, 34 + (CLEAR - 34 + thick) / (1 - kk));
    return p.floor + 34 + (top - 34) * (1 - Math.pow(Math.abs(k), pow)) - thick / 2;
  }

  // A straight span from wall to wall, high over the lane (a pipe run, a gantry, a skybridge).
  protected span(m: VoxModel, z: number, lift: number, thick: number, depth: number, col: number, trim = -1, lamp = -1): void {
    const y = routeAt(z).floor + Math.max(lift + CLEAR - 150, CLEAR + thick / 2), xl = this.wallX(z, 1, y + 4), xr = this.wallX(z, -1, y + 4), w = xl - xr + 10, cx = (xl + xr) / 2;
    m.box(cx, y, z, w, thick, depth, col, false, false);
    if (trim >= 0) { m.box(cx, y + thick / 2 + 0.8, z, w, 1.6, depth + 2, trim, false, false); m.box(cx, y - thick / 2 - 0.8, z, w, 1.6, depth * 0.6, trim, false, false); }
    if (lamp >= 0) for (let x = xr + 14, k = 0; x < xl; x += 28, k++) (k % 2 ? this.blinkA : this.blinkB).box(x, y - thick / 2 - 2.6, z, 2.6, 2.6, 2.6, lamp, true, false);
  }

  // A pedestal for a fixed gun at the edge of the lane, where the ship can reach it (and can fly
  // into it); the gun is registered with the area it guards.
  protected gun(m: VoxModel, z: number, side: number, enc: number, lift: number, col: number, top: number, off = LANE - 50): void {
    const x = routeAt(z).cx + side * off, y0 = this.g(x, z), y = routeAt(z).floor + lift;
    m.box(x, (y0 + y) / 2, z, 9, y - y0, 9, col);
    for (let k = 0; k < 3; k++) m.box(x, y0 + 3 + k * 4, z, 22 - k * 5, 4, 22 - k * 5, col, false, false);
    m.box(x, y, z, 26, 3, 26, top);
    this.turrets.push({ pos: new THREE.Vector3(x, y + 1.5, Z(z)), enc });
  }

  // The river: a ribbon lying in the bed the terrain has cut for it.
  protected river(liq: NonNullable<Theme['liquid']>, depth: number): void {
    const pos: number[] = [], idx: number[] = [];
    const z0 = 240, z1 = far(5910), step = 24, hw = liq.w + 26;
    for (let z = z0, i = 0; z <= z1; z += step, i++) {
      const x = riverNow(z), y = routeNow(z).floor - depth * 0.55;
      pos.push(x - hw, y, z, x + hw, y, z);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, liquidMaterial(liq.a, liq.b, liq.glow));
    mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
    this.group.add(mesh);
  }
}
