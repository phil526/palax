import { Briefing, PAGE, SHOT } from '../game/briefing';
import type { Input } from '../game/input';
import type { World } from '../game/world';
import { CAMPAIGN, LevelId } from '../level/level';
import { LEVELS } from '../level/levels';
import { C, D, L, N, V } from '../palette';
import { ARCHIVE, PROLOGUE, STORY } from '../story';
import { textWidth } from './font';
import { COL, Hud } from './hud';
import { portrait } from './portraits';

// The pictures of the mission intro. The prologue, the system map and the briefing are drawn on a
// 456 x 248 page of their own (so they look the same at every render size) and cover the 3D
// picture; the fly-over and the drop are bars and captions over it.

type Body = LevelId | 'solaris';
const SPACE = '#03070d';
const PW = 456, PH = 248;
const sm = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

// ---- stars ---------------------------------------------------------------------------------------
const STARS = (() => {
  let s = 7;
  const r = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  return Array.from({ length: 130 }, () => ({ x: r() * PW, y: r() * PH, b: r() < 0.1 ? 2 : r() < 0.45 ? 1 : 0, f: 0.6 + r() * 2.4, p: r() * 6.28, d: 0.3 + r() }));
})();
function space(p: Hud, t: number, drift = 0): void {
  p.rect(0, 0, PW, PH, SPACE);
  const cols = [COL.graphite, COL.steel, COL.white];
  for (const s of STARS) {
    if (Math.sin(t * s.f + s.p) > 0.93) continue; // a twinkle
    const x = Math.floor((((s.x - drift * s.d) % PW) + PW) % PW), y = Math.floor(s.y);
    if (s.b === 2 && Math.sin(t * s.f * 0.5 + s.p) > 0.5) { p.rect(x - 1, y, 3, 1, COL.steel); p.rect(x, y - 1, 1, 3, COL.steel); }
    p.rect(x, y, 1, 1, cols[s.b]);
  }
}

// ---- planets: a lit, turning ball of dithered pixels ------------------------------------------------
function hash(x: number, y: number, z: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vn(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = hash(xi, yi, zi), b = hash(xi + 1, yi, zi), c = hash(xi, yi + 1, zi), d = hash(xi + 1, yi + 1, zi);
  const e = hash(xi, yi, zi + 1), f = hash(xi + 1, yi, zi + 1), g = hash(xi, yi + 1, zi + 1), h = hash(xi + 1, yi + 1, zi + 1);
  const u = a + (b - a) * fx, v = c + (d - c) * fx, w = e + (f - e) * fx, q = g + (h - g) * fx;
  const m = u + (v - u) * fy, n = w + (q - w) * fy;
  return m + (n - m) * fz;
}
const fbm = (x: number, y: number, z: number) => vn(x, y, z) * 0.57 + vn(x * 2.03 + 7.1, y * 2.03 + 3.3, z * 2.03 + 1.7) * 0.29 + vn(x * 4.1 + 2.3, y * 4.1 + 8.9, z * 4.1 + 5.1) * 0.14;
const st = (v: number) => Math.max(0, Math.min(0.999, (v - 0.5) * 2.4 + 0.5));

const KOR = [C.rust, C.rust2, C.desert, C.desert2, C.sand, C.sandHi];
const VEL = [V.emerald, V.moss, V.leaf, V.leafHi];
const DRA = [D.bas0, D.bas1, D.bas2, D.ash];
const NEX = [N.hull1, N.violetDeep, N.hull2, N.violet, N.hull3, N.hullHi];
const LYR = [L.ice1, L.ice2, L.ice3, L.snow, L.snowHi];
const SOL = [C.pale, C.yellow, C.amber, C.orange, C.magma];
const AIR: Record<Body, number> = { koran: C.sandHi, velta: V.sky2, draxis: D.sky3, nexus: N.sky3, lyria: L.sky3, solaris: C.magma };
let EM = 0; // what the last surface point gives off: 1 its own light (magma), 2 light after dark (cities, aurora)

function surface(id: Body, x: number, y: number, z: number, t: number): number {
  EM = 0;
  switch (id) {
    case 'koran': {
      if (Math.abs(fbm(x * 4.2 + 3, y * 4.2, z * 4.2 + 5) - 0.5) < 0.02) return C.rustDeep; // canyons
      return KOR[Math.floor(st(fbm(x * 1.6, y * 5.5, z * 1.6) * 0.55 + fbm(x * 2.6 + 9, y * 2.6, z * 2.6) * 0.45) * KOR.length)];
    }
    case 'velta': {
      if (fbm(x * 3 + 20 + t * 0.03, y * 5.2, z * 3) > 0.63) return C.pale; // cloud
      const v = fbm(x * 2.2 + 3, y * 2.2 + 1, z * 2.2);
      if (v < 0.47) return v < 0.41 ? 0x1c5a78 : V.water;
      return VEL[Math.min(3, Math.floor((v - 0.47) * 24))];
    }
    case 'draxis': {
      const r = Math.abs(fbm(x * 3.1 + 9, y * 3.1, z * 3.1 + 2) - 0.5);
      if (r < 0.013) { EM = 1; return C.amber; }
      if (r < 0.03) { EM = 1; return C.magma; }
      if (r < 0.044) { EM = 1; return D.ember; }
      return DRA[Math.floor(st(fbm(x * 2.4 + 5, y * 2.4, z * 2.4)) * DRA.length)];
    }
    case 'nexus': {
      if (hash(Math.floor(x * 16), Math.floor(y * 16), Math.floor(z * 16)) > 0.72 && fbm(x * 2 + 4, y * 2, z * 2) > 0.47) EM = 2; // the cities, after dark
      return NEX[Math.floor(st(fbm(x * 1.3 + 2, y * 6, z * 1.3)) * NEX.length)];
    }
    case 'lyria': {
      const a = Math.abs(y);
      if (a > 0.5 && a < 0.74 && vn(x * 5 + t * 0.3, y * 2, z * 5) > 0.55) EM = 2; // aurora
      if (a > 0.8 - fbm(x * 3, y, z * 3) * 0.14) return L.snowHi;
      if (Math.abs(fbm(x * 4.6 + 6, y * 4.6, z * 4.6) - 0.5) < 0.015) return L.ice1; // crevasses
      return LYR[Math.floor(st(fbm(x * 2.3 + 13, y * 2.3, z * 2.3)) * LYR.length)];
    }
    default: {
      const v = (x * x + y * y) * 0.62 + fbm(x * 3.2 + t * 0.25, y * 3.2 - t * 0.2, z * 3.2 + t * 0.1) * 0.6 - 0.14;
      return SOL[Math.max(0, Math.min(4, Math.floor(v * 5)))];
    }
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const balls = new Map<string, { c: HTMLCanvasElement; g: CanvasRenderingContext2D; img: ImageData; key: string }>();
// (lx, ly, lz) points from the planet to its sun. The picture is only redrawn when the ball has turned a pixel.
function planet(g: CanvasRenderingContext2D, id: Body, cx: number, cy: number, R: number, spin: number, t: number, lx = -0.56, ly = -0.44, lz = 0.7): void {
  const size = R * 2 + 1, name = id + ':' + R;
  let e = balls.get(name);
  if (!e) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const cg = c.getContext('2d')!;
    e = { c, g: cg, img: cg.createImageData(size, size), key: '' }; balls.set(name, e);
  }
  const q = Math.round(spin * R), live = id === 'solaris' ? Math.floor(t * 9) : id === 'velta' || id === 'lyria' ? Math.floor(t * 3) : 0;
  const key = q + ':' + live + ':' + Math.round(lx * 12) + ':' + Math.round(ly * 12);
  if (key !== e.key) {
    e.key = key;
    const a = q / R, cs = Math.cos(a), sn = Math.sin(a), d = e.img.data, ll = Math.hypot(lx, ly, lz) || 1, air = AIR[id];
    lx /= ll; ly /= ll; lz /= ll;
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const o = (py * size + px) * 4, dx = px - R, dy = py - R, d2 = dx * dx + dy * dy;
      if (d2 > (R + 0.35) * (R + 0.35)) { d[o + 3] = 0; continue; }
      const nx = dx / R, ny = dy / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let col: number, r: number, gg: number, b: number;
      if (id === 'solaris') { col = surface(id, nx, ny, nz, t); r = col >> 16; gg = (col >> 8) & 255; b = col & 255; }
      else {
        col = surface(id, nx * cs + nz * sn, ny, -nx * sn + nz * cs, t);
        r = col >> 16; gg = (col >> 8) & 255; b = col & 255;
        const lum = nx * lx + ny * ly + nz * lz + ((BAYER[(py & 3) * 4 + (px & 3)] + 0.5) / 16 - 0.5) * 0.22;
        if (lum < 0.03) { // night
          if (EM === 2) { const c2 = id === 'lyria' ? L.aurora : C.amber; r = c2 >> 16; gg = (c2 >> 8) & 255; b = c2 & 255; }
          else if (EM !== 1) { r = r * 0.14 + 3; gg = gg * 0.14 + 6; b = b * 0.2 + 12; }
        } else if (lum < 0.3) { if (EM !== 1) { r *= 0.52; gg *= 0.52; b *= 0.6; } }
        else {
          if (lum > 0.82) { r += (255 - r) * 0.2; gg += (255 - gg) * 0.2; b += (255 - b) * 0.2; }
          if (nz < 0.3) { r += ((air >> 16) - r) * 0.4; gg += (((air >> 8) & 255) - gg) * 0.4; b += ((air & 255) - b) * 0.4; } // air at the limb
        }
      }
      d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255;
    }
    e.g.putImageData(e.img, 0, 0);
  }
  g.drawImage(e.c, Math.round(cx) - R, Math.round(cy) - R);
}
// The ring of Nexus, in two halves so that the planet sits inside it.
function ring(p: Hud, cx: number, cy: number, R: number, front: boolean): void {
  const bands: [number, string][] = R > 20 ? [[1.3, COL.steel], [1.36, COL.pale], [1.42, COL.steel], [1.54, '#8068b8'], [1.6, COL.graphite], [1.66, COL.steel]] : [[1.7, COL.steel], [2.0, '#8068b8']];
  const tilt = -0.32, ct = Math.cos(tilt), stt = Math.sin(tilt);
  for (const [k, col] of bands) {
    const rx = R * k, ry = rx * 0.3, n = Math.ceil(rx * 7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, s = Math.sin(a);
      if ((s > 0) !== front) continue;
      const x = Math.cos(a) * rx, y = s * ry;
      p.rect(cx + x * ct - y * stt, cy + x * stt + y * ct, 1, 1, col);
    }
  }
}
function body(p: Hud, id: Body, cx: number, cy: number, R: number, spin: number, t: number, lx?: number, ly?: number, lz?: number): void {
  if (id === 'nexus') ring(p, cx, cy, R, false);
  planet(p.g, id, cx, cy, R, spin, t, lx, ly, lz);
  if (id === 'nexus') ring(p, cx, cy, R, true);
}
function sun(p: Hud, cx: number, cy: number, R: number, t: number): void {
  for (let i = 0; i < 26; i++) { // a ragged corona
    const a = i * 0.2417 * Math.PI * 2 + Math.sin(t * 0.7 + i) * 0.2, d = R + 2 + ((i * 7) % 5) + Math.sin(t * 2.3 + i * 1.7) * 1.5;
    p.rect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1, 1, i % 3 ? COL.orange : COL.amber);
  }
  planet(p.g, 'solaris', cx, cy, R, 0, t);
}

// ---- shared furniture ------------------------------------------------------------------------------
function corners(p: Hud, x: number, y: number, s: number, col: string, len = 4): void {
  x = Math.round(x); y = Math.round(y);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const cx = x + sx * s, cy = y + sy * s;
    p.rect(sx < 0 ? cx : cx - len + 1, cy, len, 1, col);
    p.rect(cx, sy < 0 ? cy : cy - len + 1, 1, len, col);
  }
}
function bars(p: Hud, left: string, right: string, line = COL.amber): void {
  const W = p.w, H = p.h;
  p.rect(0, 0, W, 20, COL.navy); p.rect(0, 20, W, 1, line);
  p.rect(0, H - 20, W, 20, COL.navy); p.rect(0, H - 21, W, 1, line);
  p.text(left, 6, 7, COL.cyan);
  p.text(right, W - 6, 7, COL.white, 2);
}
// The parts of the intro as pips, and how to move on.
function foot(p: Hud, b: Briefing, inp: Input): void {
  const H = p.h;
  b.phases.forEach((_, i) => p.rect(6 + i * 10, H - 12, 8, 3, i < b.i ? COL.cyan : i === b.i ? COL.amber : COL.graphite));
  p.rect(6 + b.i * 10, H - 12, Math.round(8 * Math.min(1, b.t / b.dur)), 3, COL.white);
  const d = inp.device, many = b.phases.length > 1;
  p.text(d === 'touch' ? (many ? 'TAP: NEXT    II: SKIP INTRO' : 'TAP: SKIP') : d === 'pad' ? (many ? 'RT: NEXT    START: SKIP INTRO' : 'RT: SKIP') : (many ? 'FIRE: NEXT    ESC: SKIP INTRO' : 'FIRE: SKIP'), p.w - 6, H - 13, COL.steel, 2);
}
// Text that types itself. Returns how many letters are showing.
function typed(p: Hud, lines: string[], n: number, x: number, y: number, col: string, lh = 10, align = 0): number {
  let left = Math.max(0, Math.floor(n)), shown = 0;
  for (let i = 0; i < lines.length && left > 0; i++) {
    const s = lines[i].slice(0, left);
    // (a centred line is placed by its full width, so it does not slide as it types)
    p.text(s, align === 1 ? x - textWidth(lines[i]) / 2 : x, y + i * lh, col, 0);
    left -= lines[i].length; shown += s.length;
  }
  return shown;
}
// Blinds that close over the page as a part ends and open as the next begins.
function blinds(p: Hud, k: number): void {
  if (k <= 0) return;
  const hgt = Math.ceil(8 * Math.min(1, k));
  for (let y = 21; y < PH - 21; y += 8) p.rect(0, y, PW, Math.min(hgt, PH - 21 - y), SPACE);
}
function ship(p: Hud, x: number, y: number, col: string): void {
  x = Math.round(x); y = Math.round(y);
  p.rect(x, y, 7, 1, col); p.rect(x, y - 1, 4, 3, col); p.rect(x - 1, y - 2, 2, 5, col); p.rect(x + 7, y, 1, 1, COL.white);
  p.rect(x - 3, y, 2, 1, COL.cyan);
}

// What the draw calls have already done for the part that is showing (sounds are played once).
const S = { key: '', n: 0, cue: 0 };

// ---- the prologue ----------------------------------------------------------------------------------
const ROW: LevelId[] = ['draxis', 'koran', 'velta', 'nexus', 'lyria']; // outward from the sun (the order is a suggestion)
const SIZE: Record<LevelId, number> = { draxis: 6, koran: 6, velta: 7, nexus: 8, lyria: 6 };
function prologue(p: Hud, w: World, b: Briefing, t: number, logo: HTMLCanvasElement): void {
  const bt = b.t, i = Math.min(PROLOGUE.length, Math.floor(bt / PAGE)), lt = bt - i * PAGE;
  space(p, t, bt * 4);
  // Solaris coming up over the bottom of the picture
  const R = 350, cy = 552 - sm(bt / 20) * 18;
  for (let y = Math.ceil(cy - R); y < PH - 21; y++) {
    const dy = cy - y;
    for (let k = 0; k < 4; k++) {
      const r = R - k * 6; if (dy > r) break;
      const hw = Math.sqrt(r * r - dy * dy) + Math.sin(y * 1.7 + t * 3 + k) * 1.5;
      p.rect(PW / 2 - hw, y, hw * 2, 1, [COL.orange, COL.amber, COL.yellow, COL.pale][k]);
    }
  }
  if (i >= PROLOGUE.length) { // the name of the game
    const k = sm(lt / 0.5);
    p.g.drawImage(logo, Math.round((PW - logo.width) / 2), Math.round(62 - (1 - k) * 8));
    if (lt > 0.7) p.text('FIRST FLIGHT', PW / 2, 124, COL.amber, 1, 2);
    if (lt > 1.5) p.text('NERO AND THE SUNLANCE N-01', PW / 2, 150, COL.pale, 1);
    if (S.cue < 1) { S.cue = 1; w.audio.music('titleHit', 0.7); }
  } else {
    // a small picture over each page
    const y0 = 62;
    if (i < 2) {
      const xs = ROW.map((_, k) => PW / 2 + (k - 2) * 48);
      for (let k = 0; k < 4; k++) { // the routes between the worlds, which close one by one on the second page
        const shut = i === 1 && lt > 0.9 + k * 0.7;
        for (let x = xs[k] + 10; x < xs[k + 1] - 10; x += 3) if (!shut || (x >> 1) % 4 === 0) p.rect(x - ((t * 10) % 3) * (shut ? 0 : 1), y0, 2, 1, shut ? COL.darkred : COL.cyan);
      }
      ROW.forEach((id, k) => body(p, id, xs[k], y0, SIZE[id], t * 0.2 + k, t));
    } else {
      const left = i === 2 ? Math.max(0, 5 - Math.max(0, Math.floor((lt - 2.3) / 0.38))) : 1;
      const order = [0, 3, 1, 4, 2]; // the wing men go first, the leader last
      for (let k = 0; k < 5; k++) {
        if (i === 2 ? order.indexOf(k) >= left : k !== 2) continue;
        const row = Math.abs(k - 2);
        ship(p, PW / 2 + (i === 3 ? 0 : -row * 14 + 10) + Math.sin(t * 1.3 + k) * 1.5, y0 + (i === 3 ? 0 : (k - 2) * 9), i === 3 ? COL.amber : COL.white);
      }
    }
    const lines = PROLOGUE[i], fade = lt > PAGE - 0.2 ? 2 : lt > PAGE - 0.4 ? 1 : 0;
    lines.forEach((s, k) => {
      const a = lt - 0.3 - k * 0.6; if (a < 0 || fade === 2) return;
      const hero = i === 3 && k >= 2;
      p.text(s, PW / 2, 100 + k * 14 + (hero ? (k - 2) * 8 : 0), a < 0.14 || fade ? COL.steel : hero ? COL.amber : COL.pale, 1, hero ? 2 : 1);
    });
  }
  bars(p, 'PALAX', 'PROLOGUE');
}

// ---- the system map ----------------------------------------------------------------------------------
const ORB: Record<LevelId, { rx: number; a: number }> = {
  draxis: { rx: 44, a: 3.6 }, koran: { rx: 76, a: 5.6 }, velta: { rx: 108, a: 2.5 }, nexus: { rx: 140, a: 0.45 }, lyria: { rx: 172, a: 3.75 },
};
const SUN = { x: 228, y: 88 }, FLAT = 0.36;
function at(id: LevelId, t: number): { x: number; y: number } {
  const o = ORB[id], a = o.a + t * 0.36 / o.rx;
  return { x: SUN.x + Math.cos(a) * o.rx, y: SUN.y + Math.sin(a) * o.rx * FLAT };
}
function map(p: Hud, w: World, b: Briefing, t: number, cleared: string[]): number {
  const id = w.def.id, n = CAMPAIGN.indexOf(id), bt = b.t, d = w.def;
  space(p, t);
  for (const k of CAMPAIGN) { // orbits
    const o = ORB[k], m = Math.round(o.rx * 1.05);
    for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2 + t * 0.012; p.rect(SUN.x + Math.cos(a) * o.rx, SUN.y + Math.sin(a) * o.rx * FLAT, 1, 1, k === id ? COL.steel : COL.graphite); }
  }
  sun(p, SUN.x, SUN.y, 11, t);
  p.text('SOLARIS', SUN.x, SUN.y + 18, COL.orange, 1);
  // the route in from the last world flown
  const T = at(id, bt);
  let arrived = bt > 0.9;
  if (n > 0) {
    const A = at(CAMPAIGN[n - 1], bt), k = sm((bt - 0.9) / 2.3), len = Math.hypot(T.x - A.x, T.y - A.y);
    for (let s = 6; s < len * k - 6; s += 2) if (Math.floor((s - t * 16) / 4) % 2 === 0) p.rect(A.x + ((T.x - A.x) * s) / len, A.y + ((T.y - A.y) * s) / len, 1, 1, COL.cyan);
    arrived = k >= 1;
    if (!arrived && k > 0) { const x = A.x + (T.x - A.x) * k, y = A.y + (T.y - A.y) * k; p.rect(x - 1, y - 1, 3, 3, COL.amber); p.rect(x, y, 1, 1, COL.white); }
    if (arrived && S.cue < 1) { S.cue = 1; w.audio.lockOn(); }
  }
  for (const k of CAMPAIGN) {
    const P = at(k, bt), r = SIZE[k], dx = SUN.x - P.x, dy = (SUN.y - P.y) / FLAT, l = Math.hypot(dx, dy) || 1;
    body(p, k, P.x, P.y, r, t * 0.18 + ORB[k].a, t, dx / l, (dy / l) * 0.5, 0.5);
    const flown = cleared.includes(k);
    p.text(LEVELS[k]!.name, P.x, P.y + r + (k === 'nexus' ? 7 : 4), k === id ? COL.amber : flown ? COL.cyan : COL.steel, 1);
  }
  if (arrived) {
    const pulse = Math.floor(t * 4) % 2;
    corners(p, T.x, T.y, SIZE[id] + 5 + pulse, COL.amber);
    if (pulse || bt > 5) p.text('TARGET', T.x, T.y - SIZE[id] - 16, COL.amber, 1);
  }
  // the story so far
  p.panel(10, 160, 436, 64);
  p.text('MISSION 0' + (n + 1) + '  ' + d.name + ' / ' + d.title, 18, 166, COL.amber);
  p.text(n === 0 ? 'WHERE IT BEGINS' : 'THE STORY SO FAR', 438, 166, COL.steel, 2);
  const shown = typed(p, STORY[id].story, (bt - 1.3) * 46, 18, 180, COL.pale);
  bars(p, 'PALAX / SYSTEM MAP', 'MISSION 0' + (n + 1) + ' OF 0' + CAMPAIGN.length);
  return shown;
}

// ---- the briefing: the world and whoever holds it ----------------------------------------------------
function dossier(p: Hud, w: World, b: Briefing, t: number): number {
  const id = w.def.id, ch = STORY[id], d = w.def, bt = b.t, n = CAMPAIGN.indexOf(id);
  space(p, t, bt * 2);
  const cx = 362, cy = 112, R = 54;
  body(p, id, cx, cy, R, bt * 0.11 + 1, t);
  corners(p, cx, cy, R + 9, COL.cyan, 6);
  { // the scan going down it
    const y = cy - R + ((bt * 26) % (R * 2)), hw = Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)));
    for (let x = cx - hw; x < cx + hw; x += 2) p.rect(x, y, 1, 1, COL.cyan);
    p.rect(cx + R + 12, y, 4, 1, COL.cyan);
  }
  const sub = ARCHIVE[0].entries.find((e) => e.name === d.name)?.sub ?? '';
  p.text(d.name, cx, cy + R + 16, COL.white, 1);
  p.text(sub, cx, cy + R + 26, COL.steel, 1);
  let shown = 0;
  if (bt > 0.3) { p.text('TARGET WORLD', 18, 30, COL.cyan); p.text(d.name, 18, 40, COL.amber, 0, 3); }
  shown += typed(p, ch.world, (bt - 0.7) * 50, 18, 68, COL.pale);
  if (bt > 2.4) { p.text('HELD BY', 18, 94, COL.steel); p.text(ch.faction, 66, 94, ch.faction === 'UNKNOWN' ? COL.red : COL.white); }
  if (bt > 3.0) {
    const f = portrait(ch.leader.who);
    p.rect(17, 105, 42, 42, COL.navy); p.frame(17, 105, 42, 42, COL.red);
    if (f) p.g.drawImage(f, 18, 106);
    p.text(ch.leader.name, 66, 108, COL.amber);
    shown += typed(p, ch.leader.lines, (bt - 3.3) * 50, 66, 120, COL.pale);
    if (S.cue < 1) { S.cue = 1; w.audio.sweep(); }
  }
  if (bt > 5.2) {
    p.text('OBJECTIVE', 18, 156, COL.cyan);
    p.text((Math.floor(t * 3) % 2 ? '> ' : '  ') + d.goal, 18, 166, COL.white);
  }
  if (bt > 6.6) {
    const f = portrait('nero');
    p.rect(17, 181, 42, 42, COL.navy); p.frame(17, 181, 42, 42, COL.cyan);
    if (f) p.g.drawImage(f, 18, 182);
    p.text('NERO', 66, 186, COL.cyan);
    shown += typed(p, ['"' + ch.nero + '"'], (bt - 6.9) * 40, 66, 198, COL.white);
    if (S.cue < 2) { S.cue = 2; w.audio.radio(); }
  }
  bars(p, 'PALAX / BRIEFING', 'MISSION 0' + (n + 1) + ' OF 0' + CAMPAIGN.length);
  return shown;
}

// ---- over the 3D picture: the fly-over and the drop ----------------------------------------------------
function wrap(s: string, max: number): string[] {
  if (s.length <= max) return [s];
  const cut = s.lastIndexOf(' ', max);
  return [s.slice(0, cut), ...wrap(s.slice(cut + 1), max)];
}
function tour(h: Hud, w: World, b: Briefing): number {
  const W = h.w, H = h.h, d = w.def, s = b.shot, lt = b.t - s * SHOT;
  bars(h, 'PALAX / ' + d.name, s < 3 ? d.zones[w.zone] : 'TARGET: ' + d.bossName, s < 3 ? COL.amber : COL.red);
  const lines = wrap(STORY[d.id].tour[s] ?? '', Math.floor((W - 24) / 6)), y = H - 30 - lines.length * 10;
  const wide = Math.max(...lines.map((l) => textWidth(l)));
  h.rect(W / 2 - wide / 2 - 5, y - 4, wide + 10, lines.length * 10 + 5, COL.navy);
  h.rect(W / 2 - wide / 2 - 5, y - 4, 2, lines.length * 10 + 5, s < 3 ? COL.amber : COL.red);
  const shown = typed(h, lines, lt * 64, W / 2, y, COL.pale, 10, 1);
  if (s === 3 && lt > 0.5) { h.text(d.bossName, W / 2, 30, lt < 0.62 ? COL.white : COL.red, 1, 2); if (lt > 0.9) h.text(d.bossSub, W / 2, 48, COL.pale, 1); }
  return shown + s * 1000;
}
function drop(h: Hud, w: World, b: Briefing): void {
  const W = h.w, d = w.def, n = CAMPAIGN.indexOf(d.id), bt = b.t;
  bars(h, 'PALAX / ' + d.name, 'MISSION 0' + (n + 1) + ' OF 0' + CAMPAIGN.length);
  if (bt < 1.0 || bt > 4.7) return;
  const hot = bt < 1.12;
  if (hot) h.rect(0, 52, W, 2, COL.white);
  h.text('MISSION 0' + (n + 1), W / 2, 28, hot ? COL.white : COL.cyan, 1);
  h.text(d.name, W / 2, 40, hot ? COL.white : COL.amber, 1, 3);
  if (bt > 1.35) h.text(d.title, W / 2, 68, COL.white, 1, 2);
  if (bt > 1.9) h.text(d.goal, W / 2, 90, COL.pale, 1);
}

// ---- the whole thing -------------------------------------------------------------------------------
let page: Hud | null = null;
export function drawBrief(h: Hud, w: World, inp: Input, t: number, view: { cleared: string[]; logo: HTMLCanvasElement }): void {
  const b = w.brief; if (!b) return;
  const ph = b.phase, key = b.i + ph + w.def.id;
  if (key !== S.key) { S.key = key; S.n = 0; S.cue = 0; }
  let shown = 0;
  if (ph === 'tour' || ph === 'drop') {
    if (ph === 'tour') shown = tour(h, w, b); else drop(h, w, b);
    foot(h, b, inp);
  } else {
    if (!page) { const c = document.createElement('canvas'); c.width = PW; c.height = PH; page = new Hud(c); }
    const p = page;
    if (ph === 'prologue') prologue(p, w, b, t, view.logo); else if (ph === 'map') shown = map(p, w, b, t, view.cleared); else shown = dossier(p, w, b, t);
    blinds(p, Math.max(1 - b.t / 0.35, 1 - (b.dur - b.t) / 0.3));
    foot(p, b, inp);
    // the page goes on the screen whole: centred where the picture is larger, shrunk where it is smaller
    h.rect(0, 0, h.w, h.h, SPACE);
    if (h.w >= PW && h.h >= PH) h.g.drawImage(p.canvas, (h.w - PW) >> 1, (h.h - PH) >> 1);
    else { h.g.imageSmoothingEnabled = true; h.g.drawImage(p.canvas, 0, 0, h.w, h.h); h.g.imageSmoothingEnabled = false; }
  }
  if (shown > S.n) w.audio.type();
  S.n = shown;
  if (inp.device === 'touch') { // the pause button, which skips the intro
    const pb = inp.buttons.find((x) => x.id === 'pause');
    if (pb) { h.frame(pb.x - pb.r, pb.y - pb.r, pb.r * 2, pb.r * 2, COL.white); h.text(pb.label, pb.x, pb.y - 3, COL.white, 1); }
  }
}
