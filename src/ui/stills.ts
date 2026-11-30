import { L, css } from '../palette';
import { STILL_DATA, STILL_H, STILL_W } from './stilldata';

// ---- 0.34: story scenes with pictures inside a mission -------------------------------------------
// (Philip, 30 November 2026: "story scenes with pictures inside a mission".)
// At each of the ten places on the way where something is said (src/story.ts, MOMENTS) a picture comes up
// on the flight screen beside the words: what Nero is looking at, or the face of whoever has broken in on
// his radio. Nothing stops for it: the ship flies on and the fight goes on. The pictures are the story
// stills and the leaders' portraits drawn in ChatGPT at his request, shrunk to the game's pixels by
// scripts/build-stills.py. Which picture goes with which line is a suggestion, like the lines themselves.
// The signal on Lyria has no picture: nobody has seen who sends it, so its still is the trace of the signal.

export const STILL_VIEW = 128; // how much of a still's width the window shows; it drifts across the rest
export { STILL_H, STILL_W };

const cache = new Map<string, HTMLCanvasElement>();
// The still for a world's moment (`koran0`, `koran1`, ...), as a canvas STILL_W x STILL_H, or null if there is none.
export function still(key: string): HTMLCanvasElement | null {
  const hit = cache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = STILL_W; c.height = STILL_H;
  const g = c.getContext('2d')!;
  const d = STILL_DATA[key];
  if (d) {
    const img = g.createImageData(STILL_W, STILL_H), [cols, px] = d;
    for (let i = 0; i < STILL_W * STILL_H; i++) { const col = cols[parseInt(px[i], 36)] ?? 0; img.data[i * 4] = col >> 16; img.data[i * 4 + 1] = (col >> 8) & 255; img.data[i * 4 + 2] = col & 255; img.data[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
  } else if (key === 'lyria1') {
    // the signal: rings round a point of light, on the dark of the ice
    const px = (x: number, y: number, col: number, w = 1, h = 1) => { g.fillStyle = css(col); g.fillRect(x, y, w, h); };
    for (let y = 0; y < STILL_H; y++) px(0, y, (y >> 1) % 4 === 0 ? L.rock : L.deep, STILL_W, 1);
    const cx = STILL_W >> 1, cy = (STILL_H >> 1) - 4;
    for (let r = 6; r <= 78; r += 12) for (let k = -r; k <= r; k++) { const q = Math.round((r - Math.abs(k)) * 0.5), col = r === 6 ? L.aurora : r < 32 ? L.ice3 : r < 56 ? L.ice2 : L.ice1; px(cx + k, cy - q, col, 1, r < 32 ? 2 : 1); px(cx + k, cy + q, col, 1, r < 32 ? 2 : 1); }
    px(cx - 3, cy - 3, L.aurora, 7, 7); px(cx - 1, cy - 1, L.snowHi, 3, 3);
  } else return null;
  cache.set(key, c); return c;
}

let out: HTMLCanvasElement | null = null, buf: HTMLCanvasElement | null = null;
const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// How far the picture has drifted `age` seconds after it came up: a pixel at a time, and it stops at the far edge.
export const stillPan = (age: number): number => Math.max(0, Math.min(STILL_W - STILL_VIEW, Math.floor((age - 0.6) * 2.4)));
// One frame of the window, STILL_VIEW x STILL_H: the still as the same tube shows it as the radio's faces
// (0.33), warming up from a line and shutting down to one. `rough` is the enemy breaking in.
export function stillFrame(key: string, t: number, age: number, left: number, rough = false): HTMLCanvasElement | null {
  const pic = still(key); if (!pic) return null;
  const W = STILL_VIEW, H = STILL_H;
  if (!out || !buf) { out = document.createElement('canvas'); out.width = W; out.height = H; buf = document.createElement('canvas'); buf.width = W; buf.height = H; }
  const g = out.getContext('2d')!, b = buf.getContext('2d')!; g.imageSmoothingEnabled = false; g.globalAlpha = 1;
  const dark = '#050a14';
  g.fillStyle = dark; g.fillRect(0, 0, W, H);
  const on = Math.min(1, age / 0.4), off = Math.min(1, left / 0.26);
  if (off < 1 || on < 0.4) {
    const k = off < 1 ? off : on / 0.4, wide = Math.max(2, Math.round(W * Math.min(1, k * 1.6)));
    g.fillStyle = '#dff6ff'; g.fillRect((W - wide) >> 1, (H >> 1) - (k > 0.6 ? 1 : 0), wide, k > 0.6 ? 2 : 1);
    g.fillStyle = 'rgba(120,200,255,.35)'; g.fillRect((W - wide) >> 1, (H >> 1) - 2, wide, 4);
    return out;
  }
  const f = Math.floor(t * 30), grow = Math.min(1, (on - 0.4) / 0.35), h = Math.max(2, Math.round(H * grow)), pan = stillPan(age);
  g.drawImage(pic, pan, 0, W, H, 0, (H - h) >> 1, W, h); // it opens out from the line
  if (key === 'lyria1') { // the trace of the signal runs across it
    g.fillStyle = css(L.aurora); for (let x = 0; x < W; x++) g.fillRect(x, Math.round(H - 10 + Math.sin(x * 0.42 + t * 7) * 6 * (0.25 + 0.75 * Math.abs(Math.sin(x * 0.05 - t * 1.7)))), 1, 2);
    const beat = Math.sin(t * 9) > 0.2; g.fillStyle = beat ? '#ffffff' : css(L.aurora); g.fillRect((W >> 1) + 8 - pan - (beat ? 4 : 3), (H >> 1) - 4 - (beat ? 4 : 3), beat ? 9 : 7, beat ? 9 : 7);
  }
  if (grow >= 1) {
    // a ghost a little to the right, and now and then a band of lines slips sideways
    g.globalAlpha = rough ? 0.2 : 0.1; g.drawImage(out, 0, 0, W - 2, H, 2, 0, W - 2, H); g.globalAlpha = 1;
    const every = rough ? 34 : 80, slot = Math.floor(f / every), into = f - slot * every;
    if (into < (rough ? 5 : 3)) {
      const y0 = Math.floor(hash(slot * 7.3) * (H - 10)), bh = 4 + Math.floor(hash(slot * 3.1) * 6), dx = (hash(slot * 9.7) < 0.5 ? -1 : 1) * (3 + (into & 1) * 2);
      b.clearRect(0, 0, W, H); b.drawImage(out, 0, 0); g.fillStyle = dark; g.fillRect(0, y0, W, bh);
      g.drawImage(buf, 0, y0, W, bh, dx, y0, W, bh);
    }
  }
  // the tube's blue cast, scan lines, the bright bar that drifts down, snow, and the dark of the glass at its edge
  g.fillStyle = 'rgba(40,90,170,.10)'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(4,8,20,.22)'; for (let y = 1; y < H; y += 2) g.fillRect(0, y, W, 1);
  const bar = Math.floor(t * 13) % (H + 30) - 10;
  g.fillStyle = 'rgba(220,240,255,.10)'; g.fillRect(0, bar, W, 9); g.fillStyle = 'rgba(220,240,255,.08)'; g.fillRect(0, bar + 3, W, 3);
  const snow = rough ? 34 : 10;
  for (let i = 0; i < snow; i++) { const a = hash(f * 1.7 + i * 13.3), c = hash(f * 2.9 + i * 5.1); g.fillStyle = i % 3 ? 'rgba(235,245,255,.5)' : 'rgba(5,10,20,.6)'; g.fillRect(Math.floor(a * W), Math.floor(c * H), i % 4 === 0 ? 2 : 1, 1); }
  if (hash(f * 0.37) < 0.15) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, W, H); }
  g.fillStyle = 'rgba(4,8,20,.3)'; g.fillRect(0, 0, 1, H); g.fillRect(W - 1, 0, 1, H); g.fillRect(0, 0, W, 1); g.fillRect(0, H - 1, W, 1);
  g.fillStyle = dark; for (const [cx, cy] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) { g.fillRect(cx, cy, 1, 1); g.fillRect(cx ? cx - 1 : 1, cy, 1, 1); g.fillRect(cx, cy ? cy - 1 : 1, 1, 1); }
  return out;
}
