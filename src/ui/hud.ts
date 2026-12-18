import * as THREE from 'three';
import { targetDiamond, combatHud } from './combatHud';
import { XBOX } from '../xbox';
import { ALT, BOMBAIM, CHAIN, FEEL, MOD, MULTI, POWER, TORPEDO, TUNE, WEAPON } from '../config';
import { PICKUP_INFO } from '../entities/pickups';
import { gunName } from '../game/powers';
import { C, css } from '../palette';
import { Input } from '../game/input';
import { World } from '../game/world';
import { Target, clamp } from '../game/types';
import { drawText } from './font';
import { PORTRAIT_SIZE, mouthShape, tvFace } from './portraits';
import { STILL_H, STILL_VIEW, stillFrame } from './stills';

export const COL = {
  cyan: css(C.cyan), white: css(C.white), pale: css(C.pale), amber: css(C.amber), red: css(C.red), navy: css(C.navy),
  shadow: css(C.shadow), graphite: css(C.graphite), orange: css(C.orange), steel: css(C.steel), blue: css(C.blue), green: css(C.green), yellow: css(C.yellow), darkred: css(C.darkred), teal: css(C.teal), gunmetal: css(C.gunmetal),
};

// The approved interface colours (the UI kit): navy plates, thin cyan lines, orange marks, warm white lettering.
// Draw the HUD in logical units, independently of the scene resolution.
export const UI = { plate: 'rgba(10,23,48,0.84)', solid: '#0a1730', edge: '#36d9ff', line: '#2587b8', orange: '#ff7a1f', pale: '#f6ecd4', back: '#1b3767', red: '#ef4a3a' };
const lean = (h: number, r: number) => (h - 1 - r) >> 1; // how far row r of a slanted shape h rows high sits to the right

const v = new THREE.Vector3();

// Pick-up icons, 7 x 7.
const ICON: Record<string, string[]> = {
  missile: ['...#...', '..###..', '..###..', '..###..', '..###..', '.#####.', '.#.#.#.'],
  bomb: ['....##.', '...#...', '.#####.', '#######', '#######', '#######', '.#####.'],
  cannon: ['.#...#.', '.#...#.', '.#...#.', '.#...#.', '#######', '#######', '.##.##.'],
  repair: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'],
  shield: ['...#...', '..###..', '.##.##.', '##...##', '.##.##.', '..###..', '...#...'],
  overdrive: ['...#...', '..###..', '.##.##.', '...#...', '..###..', '.##.##.', '#.....#'],
  rapid: ['....##.', '...##..', '..##...', '.#####.', '...##..', '..##...', '.##....'],
  wing: ['...#...', '...#...', '..###..', '#######', '#.###.#', '...#...', '..#.#..'],
  life: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
  pierce: ['...#...', '...#...', '#######', '...#...', '...#...', '..###..', '...#...'],
  ricochet: ['#......', '.#.....', '..#...#', '...#.#.', '....#..', '#######', '.......'],
  explosive: ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'],
  alt: ['#######', '.......', '..###..', '.#####.', '..###..', '.......', '#######'],
  charge: ['..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..'],
};
ICON.repairL = ICON.repair;

export class Hud {
  g: CanvasRenderingContext2D;
  w = 456; h = 248;
  private dim: HTMLCanvasElement | null = null;
  constructor(public canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    this.resize();
  }
  resize(): void { const k = Number(this.canvas.dataset.factor || 1);
    this.w = this.canvas.width / k; this.h = this.canvas.height / k;
    this.g.setTransform(k, 0, 0, k, 0, 0); this.g.imageSmoothingEnabled = true; this.dim = null; }
  clear(): void { this.g.clearRect(0, 0, this.w, this.h); }

  rect(x: number, y: number, w: number, h: number, col: string): void { this.g.fillStyle = col; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  frame(x: number, y: number, w: number, h: number, col: string): void { this.rect(x, y, w, 1, col); this.rect(x, y + h - 1, w, 1, col); this.rect(x, y, 1, h, col); this.rect(x + w - 1, y, 1, h, col); }
  panel(x: number, y: number, w: number, h: number, border = COL.cyan): void { this.rect(x, y, w, h, COL.navy); this.frame(x, y, w, h, border); this.frame(x + 2, y + 2, w - 4, h - 4, COL.shadow); }
  text(s: string, x: number, y: number, col = COL.white, align = 0, scale = 1): void { drawText(this.g, s, x, y, col, align, scale); }

  // A lettered label in flight italics.
  label(s: string, x: number, y: number, col: string = UI.pale, align = 0): void { drawText(this.g, s, x, y, col, align, 1, '#081525', true); }

  plate(x:number,y:number,w:number,h:number,edge:string=UI.edge,mark=-1):void{
    const g=this.g;
    g.save();
    g.beginPath(); g.roundRect(x,y,w,h,Math.min(5,h/2));
    const bg=g.createLinearGradient(x,y,x+w,y);
    bg.addColorStop(0,'rgba(5,17,31,.83)'); bg.addColorStop(1,'rgba(5,17,31,.56)');
    g.fillStyle=bg; g.fill(); g.lineWidth=.45; g.strokeStyle=edge; g.globalAlpha=.26; g.stroke();
    if(mark){
      g.globalAlpha=1; g.fillStyle=UI.orange;
      g.beginPath();g.arc(mark<0?x+5:x+w-5,y+h/2,1.3,0,Math.PI*2);g.fill();
    }
    g.restore();
  }

  sbar(x:number,y:number,w:number,h:number,frac:number,col:string,back:string=UI.back):void{
    const g=this.g;
    g.save(); g.beginPath();g.roundRect(x,y+1,w,h-2,h*.5);g.clip();
    g.fillStyle=back;g.fillRect(x,y,w,h);
    g.fillStyle=col;g.fillRect(x,y,w*clamp(frac,0,1),h);
    g.fillStyle='rgba(255,255,255,.23)';g.fillRect(x,y+1,w,.8);
    g.restore();
  }

  // Segmented bar: hard blocks, no gradients.
  bar(x: number, y: number, w: number, h: number, frac: number, col: string, back = COL.shadow): void {
    this.rect(x - 1, y - 1, w + 2, h + 2, COL.navy);
    this.rect(x, y, w, h, back);
    const segs = Math.floor(w / 4), on = Math.round(segs * Math.max(0, Math.min(1, frac)));
    this.g.fillStyle = col;
    for (let i = 0; i < on; i++) this.g.fillRect(x + i * 4, y, 3, h);
  }

  // Checkerboard dim behind menus.
  dither(): void {
    if (!this.dim) {
      this.dim = document.createElement('canvas'); this.dim.width = this.w; this.dim.height = this.h;
      const d = this.dim.getContext('2d')!; d.fillStyle = COL.navy;
      for (let y = 0; y < this.h; y++) for (let x = y & 1; x < this.w; x += 2) d.fillRect(x, y, 1, 1);
    }
    this.g.drawImage(this.dim, 0, 0);
  }

  project(p: THREE.Vector3, cam: THREE.PerspectiveCamera): { x: number; y: number; front: boolean } {
    v.copy(p).project(cam);
    const front = v.z < 1 && v.z > -1;
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h, front };
  }

  // A pick-up's icon on a dark tile.
  icon(kind: string, x: number, y: number, col: string, back = true): void {
    const rows = ICON[kind]; if (!rows) return;
    const g=this.g;
    g.save();g.translate(x+3.5,y+3.5);
    if(back){
      g.fillStyle=UI.solid;g.beginPath();g.arc(0,0,5.2,0,Math.PI*2);g.fill();
    }
    g.lineCap='round';g.lineJoin='round';g.strokeStyle=col;g.lineWidth=1.15;
    const paths:Record<string,string>={
      cannon:'M-2.5 2L-2.5 -1M0 2L0 -3M2.5 2L2.5 -1',
      missile:'M0 -3L2 2L0 1L-2 2Z',
      alt:'M1 -3L-2 0H2L-1 3',
      bomb:'M1 -1.5Q-3 -3 -3 1Q-2 4 1 3Q4 1 1 -1.5L2 -3H3',
      charge:'M-2.8 1L0 -2L2.8 1M-2.8 3L0 0L2.8 3',
    };
    if(paths[kind]) g.stroke(new Path2D(paths[kind]));
    else {
      g.fillStyle=col;
      for(let r=0;r<7;r++) for(let c=0;c<7;c++) if(rows[r][c]==='#'){
        g.beginPath();g.arc(c-3,r-3,.68,0,Math.PI*2);g.fill();
      }
    }
    g.restore();
  }

  private brackets(x:number,y:number,s:number,col:string,len=3):void{
    const g=this.g;
    g.save();g.translate(x,y);g.lineCap='round';g.lineJoin='round';
    g.shadowColor='#04111e';g.shadowBlur=2;g.shadowOffsetY=1;
    g.strokeStyle=col;g.lineWidth=1.1;
    if(len===2){
      g.beginPath();g.moveTo(-3.1,-s-2);g.lineTo(0,-s);g.lineTo(3.1,-s-2);g.stroke();
    }else{
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+Math.PI/4;
        g.beginPath();g.arc(0,0,s,a-.39,a+.39);g.stroke();
      }
    }
    g.restore();
  }

  flight(w: World, cam: THREE.PerspectiveCamera, inp: Input, t: number): void {
    const g = this.g, W = this.w, H = this.h, fl = w.flight;
    const blink = Math.floor(t * 5) % 2 === 0;
    const touch = inp.device === 'touch';
    const focal = (H / 2) / Math.tan((cam.fov * Math.PI) / 360);

    // --- enemy markers
    const edge: Target[] = [];
    for (const e of w.targets) {
      const d = e.pos.distanceTo(fl.pos);
      if (d > 1100) continue;
      const p = this.project(e.pos, cam);
      const on = p.front && p.x > 4 && p.x < W - 4 && p.y > 4 && p.y < H - 4;
      if (!on) { if (d < 700 && e.role !== 'device') edge.push(e); continue; }
      const s = Math.max(5, Math.min(34, (e.radius / d) * focal + 3));
      if(w.combat && (!e.role || e===w.lockTarget || e===w.boss.weak) && e.role!=='charge'){
        targetDiamond(this,w,e,p.x,p.y,s,t);
      }else if (e === w.lockTarget && w.locked) {
        // locked: the brackets pulse and four ticks circle the target
        this.brackets(p.x, p.y, s + 1 + (Math.floor(t * 8) % 2), COL.amber, 4);
        for (let k = 0; k < 4; k++) { const a = t * 3.4 + (k * Math.PI) / 2; this.rect(p.x + Math.cos(a) * (s + 7) - 1, p.y + Math.sin(a) * (s + 7) - 1, 2, 2, k % 2 ? COL.white : COL.amber); }
        this.rect(p.x - s - 1, p.y, 3, 1, COL.amber); this.rect(p.x + s - 1, p.y, 3, 1, COL.amber);
        this.rect(p.x, p.y - s - 1, 1, 3, COL.amber); this.rect(p.x, p.y + s - 1, 1, 3, COL.amber);
        if (w.marks.length === 0) {
          // 0.25 (W4): the lock held on turns into a torpedo: a bar fills under the word, then the word changes
          const tk = clamp(w.torpT / TORPEDO.hold, 0, 1);
          this.text(w.torpReady ? 'TORPEDO' : 'LOCK', p.x, p.y + s + 3, w.torpReady && blink ? COL.white : COL.amber, 1); this.text(Math.round(d) + '', p.x, p.y - s - 10, COL.amber, 1);
          if (w.torpReady) this.brackets(p.x, p.y, s + 5, blink ? COL.white : COL.cyan, 3);
          else if (tk > 0 && w.missileCd <= 0) { this.rect(p.x - 9, p.y + s + 12, 18, 3, COL.navy); this.rect(p.x - 8, p.y + s + 13, Math.round(16 * tk), 1, COL.cyan); }
        } // a volley being marked writes its own numbers
      } else if (e === w.lockTarget && w.lockProgress > 0) {
        const k = 1 - Math.min(1, w.lockProgress / WEAPON.lockTime);
        this.brackets(p.x, p.y, s + 2 + k * 14, blink ? COL.white : COL.amber, 3);
        this.brackets(p.x, p.y, s, COL.red, 2);
        // the lock closing: a ring of dots fills in as it spins
        const lit = Math.round(12 * (1 - k));
        for (let i = 0; i < lit; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2 + t * 2; this.rect(p.x + Math.cos(a) * (s + 9), p.y + Math.sin(a) * (s + 9), 1, 1, COL.amber); }
      } else if (e.role === 'charge') {
        // a charging attack: break it before it fires
        this.brackets(p.x, p.y, s + (blink ? 2 : 0), blink ? COL.white : COL.yellow, 4);
        this.text('BREAK IT', p.x, p.y - s - 10, blink ? COL.white : COL.yellow, 1);
        this.rect(p.x - 9, p.y + s + 3, 18, 3, COL.navy); this.rect(p.x - 8, p.y + s + 4, Math.round(16 * Math.max(0, e.hp) / e.maxHp), 1, COL.yellow);
      } else if (e.role === 'device') {
        this.brackets(p.x, p.y, s, COL.green, 2);
        if (d < 300 || e === w.lockTarget) this.text(e.name, p.x, p.y - s - 9, COL.green, 1);
      } else if (e.role === 'prop') {
        // 0.22: scenery that can be set off: it flashes when something is within its reach
        const near = (e as { near?: number }).near ?? 0, hot = near > 0 && blink;
        this.brackets(p.x, p.y, s + (hot ? 2 : 0), hot ? COL.white : COL.orange, 2);
        this.rect(p.x - 1, p.y - s - 3, 3, 1, COL.orange); this.rect(p.x, p.y - s - 4, 1, 3, COL.orange);
        if (near > 0) this.text('NOW X' + near, p.x, p.y + s + 3, blink ? COL.white : COL.yellow, 1);
        else if (d < (w.combat?310:520)) this.text(e.name, p.x, p.y + s + 3, COL.orange, 1);
      } else if (e.role === 'weapon') {
        this.brackets(p.x, p.y, s, COL.orange, 2);
        if (d < 420) { this.rect(p.x - 9, p.y + s + 3, 18, 3, COL.navy); this.rect(p.x - 8, p.y + s + 4, Math.round(16 * Math.max(0, e.hp) / e.maxHp), 1, COL.orange); }
      } else if (e === w.boss.weak) {
        // 0.20: the guard part whose shutter is open: it takes more while the mark is on it
        this.brackets(p.x, p.y, s + (blink ? 1 : 0), blink ? COL.white : COL.amber, 3);
        this.text('OPEN', p.x, p.y - s - 9, blink ? COL.white : COL.amber, 1);
        this.rect(p.x - 9, p.y + s + 3, 18, 3, COL.navy); this.rect(p.x - 8, p.y + s + 4, Math.round(16 * Math.max(0, e.hp) / e.maxHp), 1, COL.amber);
      } else if ((e as { leader?: boolean }).leader) {
        // 0.22: the leader of a wave: shoot it first
        this.brackets(p.x, p.y, s + 1, blink ? COL.white : COL.yellow, 3);
        this.text('LEADER', p.x, p.y - s - 10, COL.yellow, 1);
      } else {
        const shaken = ((e as { shaken?: number }).shaken ?? 0) > 0;
        if (shaken) this.text('BROKEN', p.x, p.y - s - 9, blink ? COL.white : COL.steel, 1);
        this.brackets(p.x, p.y, s, shaken ? COL.steel : (e as { shielded?: boolean }).shielded ? COL.teal : COL.red, 2);
        // each part of a boss shows what it has left
        if (d < 520 && e.maxHp > 0 && w.boss.nodes.includes(e)) { this.rect(p.x - 9, p.y + s + 3, 18, 3, COL.navy); this.rect(p.x - 8, p.y + s + 4, Math.round(16 * Math.max(0, e.hp) / e.maxHp), 1, COL.red); }
      }
      // 0.22: marked for a volley: a numbered diamond; and the one being marked now
      const mi = w.marks.indexOf(e);
      if (mi >= 0) {
        for (let i = 0; i <= s + 4; i++) { const j = s + 4 - i; this.rect(p.x - i, p.y - j, 1, 1, COL.amber); this.rect(p.x + i, p.y - j, 1, 1, COL.amber); this.rect(p.x - i, p.y + j, 1, 1, COL.amber); this.rect(p.x + i, p.y + j, 1, 1, COL.amber); }
        this.text(String(mi + 1), p.x - s - 8, p.y - 3, blink ? COL.white : COL.amber, 1);
      } else if (e === w.markCand) {
        const k = 1 - Math.min(1, w.markT / MULTI.dwell), q = Math.round(s + 4 + k * 10);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.rect(p.x + dx * q - 1, p.y + dy * q - 1, 2, 2, COL.amber);
      }
      // 0.20: the weapon that does double against it, as a letter in that weapon's colour
      const job = d < 520 && e.role !== 'charge' && e.role !== 'device' ? w.weakTo(e) : null;
      if (job) this.text(job === 'missile' ? 'M' : job === 'bomb' ? 'B' : 'C', p.x + s + 4, p.y - s - 2, job === 'missile' ? COL.orange : job === 'bomb' ? COL.green : COL.cyan, 1);
    }
    // a friendly ship: green brackets and its call sign, and its armour while it is being chased
    const wg = w.wing;
    if (wg.state !== 'off' && wg.rig && wg.rig.root.visible) {
      const p = this.project(wg.pos, cam), d = wg.pos.distanceTo(fl.pos);
      if (p.front && p.x > 8 && p.x < W - 8 && p.y > 12 && p.y < H - 12) {
        const s = Math.max(5, Math.min(22, (9 / d) * focal + 3));
        this.brackets(p.x, p.y, s, wg.state === 'chased' && wg.hp < 45 && blink ? COL.white : COL.green, 2);
        this.text(wg.name, p.x, p.y - s - 9, COL.green, 1);
        if (wg.state === 'chased') { this.rect(p.x - 13, p.y + s + 3, 26, 3, COL.navy); this.rect(p.x - 12, p.y + s + 4, Math.round(24 * Math.max(0, wg.hp) / 100), 1, wg.hp < 45 ? COL.red : COL.green); }
      }
    }
    // off-screen threat arrows
    for (const e of edge) {
      v.copy(e.pos).applyMatrix4(cam.matrixWorldInverse);
      let ax = v.x, ay = v.y; const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
      const px = W / 2 + ax * (W / 2 - 12) * 0.92, py = H / 2 - ay * (H / 2 - 12) * 0.92;
      this.rect(px - 2, py - 2, 5, 5, COL.navy); this.rect(px - 1, py - 1, 3, 3, blink ? COL.red : COL.orange);
      this.rect(px + Math.round(ax * 3), py - Math.round(ay * 3), 1, 1, COL.red);
    }

    // --- power-ups: a small box with M or B
    for (const pk of w.pickups) {
      if (!pk.active) continue;
      const d = pk.pos.distanceTo(fl.pos);
      if (d > 620 || (pk.hidden && d > 110)) continue;
      const p = this.project(pk.pos, cam);
      if (!p.front || p.x < 6 || p.x > W - 6 || p.y < 6 || p.y > H - 6) continue;
      const info = PICKUP_INFO[pk.kind], col = css(info.col), s = Math.max(6, Math.min(16, (9 / d) * focal));
      this.brackets(p.x, p.y, s, blink ? COL.white : col, 2);
      this.icon(pk.kind, p.x - 3, p.y - s - 11, blink ? COL.white : col);
      if (d < 330) this.text(info.label, p.x + 1, p.y + s + 3, col, 1);
    }

    // --- crosshair where the cannons converge
    v.copy(fl.pos).addScaledVector(fl.fwd, 380);
    const ch = this.project(v, cam);
    const cx = Math.round(ch.x), cy = Math.round(ch.y);
    const cc = w.locked ? COL.amber : COL.cyan;
    g.save();g.translate(cx,cy);g.lineCap='round';
    if(w.combat)g.scale(.79,.79);
    const reticle=new Path2D();
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      reticle.moveTo(6.6*Math.cos(a+.13),6.6*Math.sin(a+.13));
      reticle.arc(0,0,6.6,a+.13,a+1.44);
      reticle.moveTo(8.5*Math.cos(a),8.5*Math.sin(a));reticle.lineTo(13*Math.cos(a),13*Math.sin(a));
    }
    g.lineWidth=2.3;g.strokeStyle='rgba(4,20,35,.87)';g.stroke(reticle);
    g.lineWidth=1;g.strokeStyle=w.locked?cc:'#80fbff';g.stroke(reticle);
    g.fillStyle='#fff';g.beginPath();g.arc(0,0,1.6,0,Math.PI*2);g.fill();
    g.strokeStyle=COL.navy;g.lineWidth=.72;g.stroke();g.restore();
    // 0.25 (W1): the hit marker: four slanted ticks round the crosshair when a shot of the ship's lands,
    // amber on a weak spot, and a wider white-and-red set on a kill
    const am = w.arms;
    if (am.mark > 0 || am.markKill > 0) {
      const kill = am.markKill > 0, q = kill ? 1 - am.markKill / FEEL.killMark : 0, r0 = kill ? 6 + Math.round(q * 4) : 5, n = kill ? 4 : 3;
      const col = kill ? (q < 0.5 ? COL.white : COL.red) : am.markWeak ? COL.amber : COL.white;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 0; i < n; i++) { this.rect(cx + sx * (r0 + i) + 1, cy + sy * (r0 + i) + 1, 1, 1, COL.navy); this.rect(cx + sx * (r0 + i), cy + sy * (r0 + i), 1, 1, col); }
    }
    // charged blast: a bar under the crosshair while it charges, then a marker on what it will chase
    const pw = w.pw;
    // 0.30: with the charge shot aboard its empty gauge is always there, so the player can see at a glance that the ship has it
    if (w.playerAlive && pw.blastOn && pw.charge <= 0.2) { this.rect(cx - 8, cy + 10, 17, 3, COL.navy); this.rect(cx - 8, cy + 11, 1, 1, COL.cyan); this.rect(cx + 8, cy + 11, 1, 1, COL.cyan); }
    // and when it is lost the gauge flashes red and is gone
    if (w.playerAlive && pw.lostT > 0 && blink) { this.rect(cx - 8, cy + 10, 17, 3, COL.red); }
    if (w.playerAlive && pw.charge > 0.2) {
      const full = pw.charge >= 1;
      this.rect(cx - 8, cy + 10, 17, 3, COL.navy);
      this.rect(cx - 7, cy + 11, Math.round(15 * pw.charge), 1, full ? (blink ? COL.white : COL.cyan) : COL.cyan);
      // (W3): the second stage fills a bar of its own under the first
      if (full && pw.charge2 > 0) { const two = pw.charge2 >= 1; this.rect(cx - 8, cy + 13, 17, 3, COL.navy); this.rect(cx - 7, cy + 14, Math.round(15 * pw.charge2), 1, two ? (blink ? COL.white : COL.amber) : COL.blue); if (two) this.brackets(cx, cy, 15, blink ? COL.amber : COL.white, 4); }
      if (full) {
        this.brackets(cx, cy, 12, blink ? COL.white : COL.cyan, 3);
        const bt = pw.blastTarget;
        if (bt) {
          const p = this.project(bt.pos, cam);
          if (p.front) { const x = Math.round(p.x), y = Math.round(p.y); for (let i = 0; i < 5; i++) { this.rect(x - 6 + i, y - i - 1, 1, 1, COL.cyan); this.rect(x + 6 - i, y - i - 1, 1, 1, COL.cyan); this.rect(x - 6 + i, y + i + 1, 1, 1, COL.cyan); this.rect(x + 6 - i, y + i + 1, 1, 1, COL.cyan); } }
        }
      }
    }
    // mouse steering cursor
    if (inp.mouseActive && (inp.device === 'kbm' || (XBOX && !inp.padActive))) {
      const mx = Math.round(W / 2 + inp.cursor.x * H * 0.36), my = Math.round(H / 2 - inp.cursor.y * H * 0.36);
      this.frame(mx - 2, my - 2, 5, 5, COL.navy); this.frame(mx - 1, my - 1, 3, 3, COL.white);
    }

    // --- top left: title and armour
    this.label('PALAX   /   ' + w.def.name, 10, 5, COL.white);
    const hpF = w.hp / w.maxHp, lowHp = w.hp < 30, hpW = Math.round(80 * w.maxHp / 100); // a longer bar once ring chains have extended it
    this.plate(6, 16, 53 + hpW, 13, lowHp ? UI.red : UI.edge);
    this.label('ARMOUR', 17, 19, lowHp && blink ? COL.red : UI.pale);
    this.sbar(52, 19, hpW, 7, hpF, lowHp ? COL.red : w.hp < 60 ? COL.amber : COL.cyan);
    this.text('SCORE ' + String(w.stats.score).padStart(6, '0'), W / 2, 5, COL.pale, 1);
    // 0.22: the kill chain beside the score: the multiplier, the kills toward the next step, and under the score the time left to make one
    const kc = w.chain, kx = W / 2 + 40;
    if (kc.n > 0 && !w.complete) {
      const top = kc.mult >= (w.combat?10:CHAIN.max), win = w.fight.on ? CHAIN.bossWindow : CHAIN.window;
      let x = kx;
      if (kc.mult > 1) { this.text('X' + kc.mult, x, 5, kc.pop > 0.4 ? COL.white : COL.yellow); x += 15; }
      if (!top) for (let i = 0; i < CHAIN.per; i++) { this.rect(x + i * 5, 6, 4, 4, COL.navy); if (i < kc.n % CHAIN.per) this.rect(x + i * 5 + 1, 7, 2, 2, COL.yellow); }
      this.rect(W / 2 - 36, 13, 72, 1, COL.navy); this.rect(W / 2 - 36, 13, Math.round(72 * Math.max(0, Math.min(1, kc.t / win))), 1, kc.t < 1.5 && blink ? COL.red : COL.yellow);
    } else if (kc.lost > 0 && blink) this.text('CHAIN LOST', kx, 5, COL.red);
    // what the ship is carrying, one line each
    let sy = touch ? 74 : 31;
    const line = (label: string, col: string, frac: number, low: boolean) => {
      this.text(label, 6, sy, low && blink ? COL.white : col);
      if (frac >= 0) this.bar(46, sy + 1, 40, 5, frac, low && blink ? COL.white : col);
      sy += 9;
    };
    if (pw.shield > 0) { this.text('SHIELD', 6, sy, COL.cyan); for (let i = 0; i < POWER.shieldHits; i++) { this.frame(46 + i * 8, sy, 6, 6, COL.cyan); if (i < pw.shield) this.rect(47 + i * 8, sy + 1, 4, 4, pw.shield === 1 && blink ? COL.white : COL.cyan); } sy += 9; }
    if (pw.lives > 0) line('LIVES  +' + pw.lives, COL.yellow, -1, false);
    if (pw.rapidT > 0) line('RAPID', COL.orange, pw.rapidT / POWER.rapidTime, pw.rapidT < 2);
    if (pw.wingT > 0) line(pw.guard ? 'GUARD' : 'WINGS', pw.guard ? COL.green : COL.pale, pw.wingT / POWER.wingTime, pw.wingT < 3);
    if (pw.modT > 0) line(['', 'PIERCE', 'RICO', 'BOOM'][pw.mod], pw.mod === 1 ? COL.white : pw.mod === 2 ? COL.green : COL.orange, pw.modT / MOD.time, pw.modT < 4); // 0.25 (W8)
    // --- top right: objective and target
    // 0.22: a volley being marked
    // 0.22: a volley being marked: its own line under the notices, where nothing else is written
    if (w.marks.length > 0 && w.playerAlive) this.text('VOLLEY ' + w.marks.length + ' / ' + MULTI.max + '  LET GO TO FIRE', W / 2, 132, blink ? COL.white : COL.amber, 1);
    this.plate(W - 106, 3, 99, 11, UI.edge, 1);
    const wave=w.encounters[w.zone];
    this.label(w.combat&&w.rails&&wave ? 'WAVE '+String(Math.max(1,wave.wave)).padStart(2,'0')+'   /   AREA 0'+(w.zone+1) : 'OBJECTIVE ' + String(w.zone + 1).padStart(2, '0') + ' / 06', W - 15, 5, UI.pale, 2);
    const left = w.objectiveLeft;
    this.text(w.objectiveText + (left > 0 && w.zone < 5 && !w.encounters[w.zone].cleared && w.encounters[w.zone].active ? '  ' + left + ' LEFT' : ''), W - 10, 16, COL.pale, 2);
    if (w.lockTarget && (w.locked || w.lockProgress > 0)) {
      const tg = w.lockTarget, tn = 'TARGET ' + tg.name + ((tg as { shielded?: boolean }).shielded ? ' / SHIELDED' : ''), tw = tn.length * 6 + 16;
      this.plate(W - 8 - tw, 25, tw, 11, UI.red, 1);
      this.label(tn, W - 16, 27, COL.white, 2);
      this.sbar(W - 8 - 60, 38, 60, 4, tg.hp / tg.maxHp, COL.red);
    }
    // --- boss bar
    if (w.boss.active) {
      const bw = 168, bx = (W - bw) / 2;
      this.label(w.def.bossName + (w.def.id === 'koran' ? ' COMMAND RIG' : ''), W / 2, 25, UI.pale, 1);
      this.plate(bx - 5, 34, bw + 7, 9, UI.red, 0);
      this.sbar(bx, 36, bw, 5, w.boss.totalHp / w.boss.totalMax, COL.red, '#4a1b22');
      // a pip for each thing that guards the core, shared out either side of the bar
      w.boss.nodes.forEach((tu, i) => { const k = i >> 1, x = i % 2 === 0 ? bx - 14 - k * 8 : bx + bw + 9 + k * 8; this.rect(x, 35, 6, 7, COL.navy); this.rect(x + 1, 36, 4, 5, tu.alive ? COL.orange : COL.graphite); });
      // stagger: fills as hits land close together, then the boss is stunned and the core lies open
      const st = w.boss.stunned, sm = clamp(w.boss.stagger, 0, 1);
      this.rect(bx, 44, bw, 3, COL.navy);
      this.rect(bx + 1, 45, Math.round((bw - 2) * sm), 1, st ? (blink ? COL.white : COL.cyan) : sm > 0.7 ? COL.yellow : COL.amber);
      if (st && w.bannerT <= 0) this.text('STUNNED  HIT THE CORE', W / 2, 50, blink ? COL.white : COL.cyan, 1);
    }
    // Throttle and roll cooldown share the circular gauge. The inner
    // arc shows speed, the outer arc shows when another roll is ready.
    const by=touch?49:H-28, stalled=fl.stalled, rails=w.rails;
    const top=rails?TUNE.railBoost:TUNE.boostSpeed, od=pw.overT>0;
    const rollK=1-clamp(fl.barrelCd/(TUNE.barrelCooldown+TUNE.barrelTime),0,1);
    g.save();g.translate(30,by);
    g.fillStyle='rgba(4,17,34,.73)';g.beginPath();g.arc(0,0,23,0,Math.PI*2);g.fill();
    const arc=(r:number,k:number,c:string,weight:number)=>{
      g.beginPath();g.arc(0,0,r,-Math.PI/2,(2*clamp(k,0,1)-.5)*Math.PI);
      g.lineWidth=weight;g.strokeStyle=c;g.stroke();
    };
    arc(20,1,UI.back,1.7);arc(20,rollK,rollK>=1?'#92ffff':COL.blue,1.7);
    arc(16,1,UI.back,1);arc(16,fl.speed/top,stalled?COL.red:COL.cyan,1.4);
    if(!rails)arc(16,TUNE.stall/TUNE.boostSpeed,COL.red,.7);
    if(w.combat)arc(12,od?1:fl.boost/TUNE.boostMax,od?COL.amber:'#44cfff',1.35);
    if(w.combat)this.text('PARRY',0,-2.8,w.combat.perfect?COL.yellow:rollK>=1?COL.white:COL.steel,1,.78);
    else this.label('ROLL',0,-3.6,rollK>=1?COL.white:COL.steel,1);
    g.restore();
    this.label((fl.braking?'BRAKE  ':'')+Math.round(fl.speed)+' M/S',60,by-14,stalled?COL.red:COL.white);
    this.label(od?'OVERDRIVE':'BOOST',60,by-2,fl.boostLock?COL.red:COL.cyan);
    this.sbar(60,by+8,55,5,od?pw.overT/POWER.overdriveTime:fl.boost/TUNE.boostMax,od?COL.amber:COL.cyan);
    // --- bottom right: weapons
    const wy = touch ? 49 : H - 33, wx = W - 10;
    const bby = touch ? wy + 26 : wy - 13, aby = touch ? wy + 39 : wy - 26; // 0.25 (W7): the second weapon has a plate of its own
    this.plate(wx-96,Math.min(wy,aby)-4,102,54,UI.edge,0);
    { const rdy = am.altCd <= 0; this.icon('alt', wx - 89, aby, COL.cyan, false); this.label(ALT.short[am.alt], wx - 78, aby, COL.cyan);
      if (rdy) this.text('READY', wx, aby, COL.cyan, 2); else this.sbar(wx - 38, aby, 36, 7, 1 - am.altCd / am.altCool, COL.cyan); }
    this.icon('cannon', wx - 89, wy, COL.amber, false); this.icon('missile', wx - 89, wy + 13, COL.amber, false); this.icon('bomb', wx - 89, bby, COL.teal, false);
    if (pw.gun === 0) this.label('GUN', wx - 78, wy, COL.amber); // the scatter gun and the lance are named in full instead
    this.text(gunName(pw.gun, pw.cannon) + (pw.rapidT > 0 ? ' X2' : ''), wx, wy, pw.cannon > 1 ? COL.white : COL.amber, 2);
    this.label('MSL' + (w.missileLevel > 1 ? ' X' + w.missileLevel : ''), wx - 78, wy + 13, COL.amber);
    this.label('BOMB', wx - 78, bby, COL.teal);
    for (let i = 0; i < WEAPON.bombMax; i++) { const bx2 = wx - 8 - (WEAPON.bombMax - 1 - i) * 10; this.frame(bx2, bby, 7, 7, COL.teal); if (i < w.bombs) this.rect(bx2 + 2, bby + 2, 3, 3, w.bomb.active && blink ? COL.white : COL.teal); }
    if (w.missileCd > 0) this.sbar(wx - 38, wy + 13, 36, 7, Math.max(0, 1 - w.missileCd / w.missileCool), COL.amber);
    else if (w.marks.length > 1) this.text('MARKED ' + w.marks.length, wx, wy + 13, blink ? COL.white : COL.amber, 2);
    else this.text(w.torpReady ? 'TORPEDO' : w.locked ? 'LOCKED' : 'READY', wx, wy + 13, w.locked ? (blink ? COL.white : COL.amber) : COL.amber, 2);
    // (W5): while the bomb's throw is being held, how much further it can still go
    if (w.bomb.active && w.bomb.hold) this.rect(wx - 78, bby + 8, Math.round(36 * (1 - w.bomb.held / BOMBAIM.max)), 1, blink ? COL.white : COL.teal);

    // --- messages
    if (w.bannerT > 0 && w.bannerTitle) {
      const tw = w.bannerTitle.length * 6 + 26;
      this.plate(W / 2 - tw / 2 - 3, 45, tw, 13);
      this.label(w.bannerTitle, W / 2 + 3, 48, COL.white, 1);
      if (w.bannerSub) this.text(w.bannerSub, W / 2, 61, COL.amber, 1);
    }
    this.radioBox(w, t, touch ? 96 : 72);
    this.stillBox(w, t, touch ? W - 137 : 6, touch ? 30 : 122);
    if (w.warn && blink) this.text(w.warn, W / 2, 74, COL.red, 1);
    if (w.noticeT > 0 && !(w.combat && (/^(MISSILE INBOUND|KILL CHAIN|FLIGHT LEADER)/.test(w.notice)))) {
      this.text(w.notice, W / 2, 122, css(w.noticeCol), 1);
      // just collected: its icon in a box beside the message
      if (w.got.t > 0) { const ix = Math.round(W / 2 - w.notice.length * 3 - 16), col = css(PICKUP_INFO[w.got.kind].col); this.rect(ix - 2, 119, 11, 11, COL.navy); this.frame(ix - 2, 119, 11, 11, w.got.t > 1.2 && blink ? COL.white : col); this.icon(w.got.kind, ix, 121, col, false); }
    }
    // where the last hit came from: a red wedge on that side of the ship
    const hd = w.hurtDir;
    if (hd.t > 0 && w.playerAlive && (hd.t > 0.4 || blink)) {
      const a = Math.atan2(-hd.y, hd.x), R = 60;
      for (let j = 0; j < 5; j++) for (let i = -(5 - j) * 2; i <= (5 - j) * 2; i++) {
        const aa = a + i * 0.034, r = R + j * 3;
        this.rect(W / 2 + Math.cos(aa) * r * 1.3 - 1, H / 2 + Math.sin(aa) * r - 1, 3, 3, j === 0 ? COL.navy : j === 4 ? COL.pale : j === 1 ? COL.darkred : COL.red);
      }
    }
    if (w.rollHintT > 0 && w.playerAlive) {
      const how = touch ? 'TAP ROLL' : inp.device === 'pad' ? 'PRESS X OR B' : 'PRESS ' + inp.keyLabel('dodgeL') + ' OR ' + inp.keyLabel('dodgeR');
      const msg = 'BARREL ROLL: ' + how + ' TO DEFLECT THEIR FIRE', tw = msg.length * 6 + 12;
      this.rect(W / 2 - tw / 2, 143, tw, 11, COL.navy); this.frame(W / 2 - tw / 2, 143, tw, 11, blink ? COL.white : COL.cyan);
      this.text(msg, W / 2, 145, blink ? COL.white : COL.cyan, 1);
    }
    if (stalled && w.playerAlive) { if (blink) this.text('STALL', W / 2, 132, COL.red, 1, 2); this.text('DIVE OR BOOST TO RECOVER', W / 2, 150, COL.white, 1); }
    if (w.completeT >= 0) this.text(w.boss.doneText, W / 2, 74, COL.amber, 1, 2);

    // --- damage and low armour: hard red frame
    if (pw.shieldFlash > 0.5) { this.frame(0, 0, W, H, COL.cyan); this.frame(1, 1, W - 2, H - 2, COL.cyan); }
    if (w.hurtFlash > 0.4 || (lowHp && blink && w.playerAlive)) { this.frame(0, 0, W, H, COL.red); this.frame(1, 1, W - 2, H - 2, COL.red); if (w.hurtFlash > 0.7) this.frame(2, 2, W - 4, H - 4, COL.darkred); }

    if (w.combat) combatHud(this, w, cam, inp);
    if (touch) this.touch(inp);
    else if(w.stats.time>11 && !w.combat?.offer && !w.combat?.active) this.text(inp.device === 'pad' ? (XBOX ? 'MENU OR BOTH STICKS: PAUSE' : 'START: PAUSE') : 'ESC MENU', W / 2, H - 10, COL.steel, 1);
    void g;
  }

  // Cockpit view: the Sunlance's nose seen from the pilot's seat. It is drawn here because the
  // ship itself is left out of the picture in that view, and it leans a little with the stick.
  cockpit(fl: { bank: number; aimPitch: number }): void {
    const W = this.w, H = this.h, g = this.g;
    const top = H - Math.round(H * 0.15) - Math.round(Math.max(-1, Math.min(1, fl.aimPitch * 2.2)) * 5);
    const lean = Math.max(-1, Math.min(1, fl.bank * 1.4)) * 9;
    for (let y = top; y < H; y++) {
      const k = (y - top) / (H - top), hw = Math.round(2 + k * W * 0.105), cx = Math.round(W / 2 + lean * (1 - k));
      g.fillStyle = COL.navy; g.fillRect(cx - hw - 1, y, hw * 2 + 2, 1);
      g.fillStyle = y === top ? COL.navy : COL.white; g.fillRect(cx - hw, y, hw, 1);
      g.fillStyle = y === top ? COL.navy : COL.steel; g.fillRect(cx, y, hw, 1);
      if (y > top) {
        g.fillStyle = COL.pale; g.fillRect(cx - 1, y, 1, 1); // the ridge down the middle catches the light
        if (k > 0.3) { const sw = Math.max(1, Math.round(hw * 0.2)); g.fillStyle = COL.orange; g.fillRect(cx - hw, y, sw, 1); g.fillStyle = COL.darkred; g.fillRect(cx + hw - sw, y, sw, 1); }
        if (k > 0.62 && k < 0.7) { g.fillStyle = COL.gunmetal; g.fillRect(cx - hw + 2, y, hw * 2 - 4, 1); } // panel line
      }
    }
  }

  // Radio box, left edge: portrait, speaker and up to three short lines.
  // 0.34: the story picture that goes with what is being said (src/ui/stills.ts): a window under the radio box
  // (top right on a touch screen, clear of the stick), on the same tube as the radio's faces
  private stillBox(w: World, t: number, x: number, y: number): void {
    const st = w.still; if (!st) return;
    const img = stillFrame(st.key, t, st.age, st.left, st.enemy); if (!img) return;
    const edge = st.enemy ? COL.red : COL.cyan, pw = STILL_VIEW, ph = STILL_H;
    this.rect(x - 1, y, pw + 2, ph + 11, UI.plate);
    this.rect(x + pw - 3, y, 3, 1, UI.orange); this.rect(x + pw - 7, y, 3, 1, UI.orange);
    this.label(st.enemy ? 'INCOMING' : 'VISUAL', x + 2, y + 2, edge);
    if (Math.floor(t * 2) % 2 === 0) this.rect(x + pw - 6, y + 4, 3, 3, st.enemy ? COL.red : COL.orange);
    this.frame(x - 1, y + 9, pw + 2, ph + 2, edge);
    this.g.drawImage(img, x, y + 10);
  }
  private radioBox(w: World, t: number, ry: number): void {
    if (!(w.radioT > 0 && w.radioWho)) return;
      // radio box, left edge: portrait, speaker and up to three short lines
      const rx = 6, wing = w.radioWho === w.wing.who, enemy = w.radioWho !== 'nero' && !wing, edge = enemy ? COL.red : wing ? COL.green : COL.cyan;
      const pw = PORTRAIT_SIZE;
      this.rect(rx - 1, ry - 1, pw + 2 + 126, pw + 8, UI.plate);
      this.rect(rx + pw + 2 + 126 - 4, ry - 1, 3, 1, UI.orange); this.rect(rx + pw + 2 + 126 - 8, ry - 1, 3, 1, UI.orange); // the kit's corner marks
      this.rect(rx + pw + 2, ry + 9, 2, pw - 8, UI.orange);
      this.frame(rx - 1, ry - 1, pw + 2, pw + 2, edge);
      // 0.33: the face comes through as on an 80s television, and its mouth moves with the words
      const img = tvFace(w.radioWho, t, w.radioAge, w.radioT, mouthShape(w.radioLines, w.radioAge, w.radioTalk), enemy);
      if (img) this.g.drawImage(img, rx, ry);
      this.label(enemy ? w.def.enemyTag : wing ? w.wing.tag : 'NERO / SUNLANCE N-01', rx + pw + 5, ry + 1, edge);
      w.radioLines.forEach((l, i) => this.text(l, rx + pw + 7, ry + 11 + i * 8, COL.white));
      this.rect(rx + pw + 3, ry + pw + 6, 126, 1, edge);
  }

  // Launch from the pad: letterbox bars, the mission card and Nero on the radio.
  launch(w: World, inp: Input, t: number): void {
    const W = this.w, H = this.h, lt = w.launch ? w.launch.t : -1; // 0.34: also drawn over the cockpit close-up, where there is no launch yet
    this.rect(0, 0, W, 20, COL.navy); this.rect(0, 20, W, 1, COL.amber);
    this.rect(0, H - 20, W, 20, COL.navy); this.rect(0, H - 21, W, 1, COL.amber);
    this.text('PALAX / ' + w.def.name, 6, 7, COL.cyan);
    this.text('RESISTANCE PAD 7', W - 6, 7, COL.white, 2);
    if (lt >= 0 && lt < 2.6) { this.text(w.def.title, W / 2, 30, COL.amber, 1, 2); this.text(w.def.goal, W / 2, 48, COL.pale, 1); }
    if (w.seat && w.seat.t > 0.4) { this.label('NERO', 8, H - 50, COL.amber); this.text('RESISTANCE PILOT   SUNLANCE N-01', 10, H - 37, COL.pale); }
    this.radioBox(w, t, 150);
    const touch = inp.device === 'touch';
    this.text(touch ? 'TAP FIRE TO SKIP' : inp.device === 'pad' ? 'RT SKIP' : 'FIRE TO SKIP', W - 6, H - 13, COL.steel, 2);
    if (touch) this.touch(inp);
  }

  // Boss intro: letterbox bars, warning, the rig's name card and its armour bar filling up.
  intro(w: World, inp: Input, t: number): void {
    const W = this.w, H = this.h, ci = w.cine!, ct = ci.t;
    const blink = Math.floor(t * 5) % 2 === 0;
    this.rect(0, 0, W, 20, COL.navy); this.rect(0, 20, W, 1, COL.red);
    this.rect(0, H - 20, W, 20, COL.navy); this.rect(0, H - 21, W, 1, COL.red);
    this.text('PALAX / ' + w.def.name, 6, 7, COL.cyan);
    this.text(w.def.arena, W - 6, 7, COL.white, 2);
    if (ct < 2.4) {
      if (blink) this.text('WARNING', W / 2, 30, COL.red, 1, 2);
      this.text('HEAVY CONTACT AHEAD', W / 2, 48, COL.amber, 1);
    }
    this.radioBox(w, t, 150);
    if (ct > 4.4) {
      const bw = 168, bx = (W - bw) / 2;
      this.text(w.def.bossName, W / 2, 30, COL.amber, 1, 2);
      this.text(w.def.bossSub, W / 2, 48, COL.pale, 1);
      this.bar(bx, 60, bw, 5, w.boss.power, COL.red);
    }
    const touch = inp.device === 'touch';
    this.text(touch ? 'TAP FIRE TO SKIP' : inp.device === 'pad' ? 'RT SKIP' : 'FIRE TO SKIP', W - 6, H - 13, COL.steel, 2);
    if (touch) this.touch(inp);
  }

  touch(inp: Input): void {
    const s = inp.stick;
    if (inp.dpad) {
      // a see-through D-pad in the stick's place: five frames in a cross, the pressed arms filled in
      const cx = 60, cy = this.h - 62, a = 18;
      const arms: [number, number, boolean][] = [[0, 0, false], [0, -1, s.active && s.y < -0.3], [1, 0, s.active && s.x > 0.3], [0, 1, s.active && s.y > 0.3], [-1, 0, s.active && s.x < -0.3]];
      for (const [ax, ay, on] of arms) {
        const x = cx - a / 2 + ax * a, y = cy - a / 2 + ay * a;
        this.frame(x, y, a, a, COL.navy); this.frame(x + 1, y + 1, a - 2, a - 2, on ? COL.cyan : COL.steel);
        if (on) this.rect(x + 3, y + 3, a - 6, a - 6, COL.cyan);
        else if (ax || ay) this.rect(x + a / 2 - 2 + ax * 3, y + a / 2 - 2 + ay * 3, 4, 4, COL.steel);
      }
    } else {
    this.frame(s.cx - 31, s.cy - 31, 62, 62, COL.steel);
    this.frame(s.cx - 30, s.cy - 30, 60, 60, COL.navy);
    const kx = Math.round(s.cx + s.x * 24), ky = Math.round(s.cy + s.y * 24);
    this.rect(kx - 8, ky - 8, 16, 16, COL.navy); this.frame(kx - 8, ky - 8, 16, 16, COL.cyan); this.rect(kx - 2, ky - 2, 4, 4, COL.cyan);
    }
    for (const b of inp.buttons) {
      const col = b.id === 'fire' ? COL.amber : b.id === 'boost' ? COL.blue : b.id === 'missile' ? COL.orange : b.id === 'bomb' ? COL.teal : b.id === 'brake' ? COL.yellow : b.id === 'alt' ? COL.cyan : b.id === 'order' ? COL.green : COL.white;
      const r = b.r;
      this.frame(b.x - r, b.y - r, r * 2, r * 2, COL.navy);
      this.frame(b.x - r + 1, b.y - r + 1, r * 2 - 2, r * 2 - 2, col);
      if (b.down) this.rect(b.x - r + 3, b.y - r + 3, r * 2 - 6, r * 2 - 6, col);
      this.text(b.label, b.x, b.y - 3, b.down ? COL.navy : col, 1);
    }
  }

  debug(w: World, fps: number, tris: number): void {
    const fl = w.flight, R = 180 / Math.PI;
    const lines = [
      'FPS ' + fps.toFixed(0) + '  TRIS ' + tris,
      'SPD ' + fl.speed.toFixed(0) + '  POS ' + fl.pos.x.toFixed(0) + ' ' + fl.pos.y.toFixed(0) + ' ' + fl.pos.z.toFixed(0),
      'PITCH ' + (Math.asin(fl.fwd.y) * R).toFixed(0) + ' YAW ' + (Math.atan2(-fl.fwd.x, fl.fwd.z) * R).toFixed(0) + ' ROLL ' + (fl.rollAngle * R).toFixed(0),
      'ZONE ' + (w.zone + 1) + '  ENEMIES ' + w.targets.length + '  PARTICLES ' + w.particles.count,
      (w.rails ? 'RAILS ' + fl.railZ.toFixed(0) + ' OFF ' + fl.offX.toFixed(0) + ' ' + fl.offY.toFixed(0) : 'FREE FLIGHT') + '  MSL ' + w.missileLevel + ' BOMB ' + w.bombs + ' GUN ' + w.pw.cannon,
      'F4 GOD ' + (w.god ? 'ON' : 'OFF') + '  F6 RESTART ZONE  1-6 WARP',
    ];
    this.rect(4, 96, 220, lines.length * 9 + 4, COL.navy);
    lines.forEach((l, i) => this.text(l, 7, 99 + i * 9, COL.green, 0, 1));
  }
}
