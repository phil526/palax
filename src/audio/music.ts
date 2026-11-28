// Music for the missions: one loop for each world and one for whatever waits in the arena. Like
// every other sound in the game it is worked out, not recorded. The brief supplies no soundtrack,
// so these tunes are suggestions. Each is sixteen bars long and built to loop: whatever rings on
// past the last bar is folded back over the first.
import { Buf, SR, amp, clang, comb, decay, drive, filt, fm, mix, noise, norm, osc, pluck, rng, slide } from './dsp';

type Ev = [Buf, number, number];
const N = (m: number): number => 440 * Math.pow(2, (m - 69) / 12); // MIDI note to Hz

// ---- instruments (each note is made once and used wherever it comes again) ----------------------
const memo = new Map<string, Buf>();
const once = (key: string, make: () => Buf): Buf => { let b = memo.get(key); if (!b) { b = make(); memo.set(key, b); } return b; };
const brass = (d: number, m: number): Buf => once(`br${d.toFixed(3)}:${m}`, () => { const f = N(m); return amp(filt(mix([osc(d, f, 'saw'), 0.6], [osc(d, f * 1.005, 'saw'), 0.4], [osc(d, f * 0.5, 'sq'), 0.2]), 'lp', (t) => f * (2 + 4 * Math.min(1, t / 0.05)), 1.2), (t) => Math.min(1, t / 0.02) * Math.min(1, (d - t) / 0.06)); });
const flute = (d: number, m: number): Buf => once(`fl${d.toFixed(3)}:${m}`, () => { const f = N(m); return amp(mix([osc(d, (t) => f * (1 + 0.004 * Math.sin(t * 31)), 'tri'), 0.8], [osc(d, f * 2), 0.18], [osc(d, f * 3), 0.06]), (t) => Math.min(1, t / 0.05) * Math.min(1, (d - t) / 0.09)); });
const bell = (d: number, m: number, tau: number): Buf => once(`be${d.toFixed(3)}:${m}:${tau}`, () => { const f = N(m); return amp(mix([fm(d, f, 3.5, decay(tau * 0.5)), 0.7], [osc(d, f), 0.5], [osc(d, f * 2.01), 0.15]), pluck(0.002, tau)); });
const bassNote = (d: number, m: number, bite = 1): Buf => once(`ba${d.toFixed(3)}:${m}:${bite}`, () => { const f = N(m); return amp(filt(mix([osc(d, f, 'saw'), 0.7], [osc(d, f, 'sq'), 0.3], [osc(d, f * 0.5), 0.5]), 'lp', slide(900 * bite, 220, 0.09), 1.4), (t) => Math.min(1, t / 0.006) * Math.min(1, (d - t) / 0.03)); });
const stab = (m: number, d = 0.2): Buf => once(`st${m}:${d}`, () => { const f = N(m); return amp(filt(mix([osc(d, f, 'saw'), 0.6], [osc(d, f * 1.5, 'saw'), 0.3], [osc(d, f * 2.01, 'saw'), 0.2]), 'lp', 1700, 1.1), pluck(0.004, d * 0.32)); });
const blip = (m: number, d = 0.11): Buf => once(`bl${m}:${d}`, () => amp(filt(osc(d, N(m), 'sq'), 'lp', 2600, 0.8), pluck(0.003, d * 0.4)));
const padChord = (d: number, ms: number[], cut: number, att = 0.5): Buf => once(`pd${d.toFixed(2)}:${ms.join('.')}:${cut}`, () => amp(
  filt(mix(...ms.flatMap((m) => [[osc(d, N(m), 'saw'), 0.5], [osc(d, N(m) * 1.006, 'saw'), 0.4], [osc(d, N(m) * 0.5, 'tri'), 0.3]] as [Buf, number][])), 'lp', (t) => cut * (0.6 + 0.4 * Math.min(1, t / (d * 0.5))), 0.9),
  (t) => Math.min(1, t / att) * Math.min(1, (d - t) / att)));
const kick = (r: () => number, big = 1): Buf => mix([amp(osc(0.5, slide(130 * big, 44, 0.06)), pluck(0.003, 0.16)), 1], [amp(filt(noise(0.2, r), 'lp', slide(1800, 240, 0.04)), decay(0.035)), 0.4]);
const snare = (r: () => number): Buf => mix([amp(filt(noise(0.24, r), 'bp', 1900, 0.7), decay(0.07)), 1], [amp(osc(0.14, slide(240, 170, 0.04)), decay(0.05)), 0.5]);
const hat = (r: () => number, open = false): Buf => amp(filt(noise(open ? 0.22 : 0.07, r), 'hp', 6500), decay(open ? 0.07 : 0.016));
const anvil = (r: () => number): Buf => mix([clang(0.7, 610, [1, 1.47, 2.09, 2.83, 3.9], 0.16, r), 0.9], [amp(osc(0.3, slide(160, 70, 0.04)), decay(0.06)), 0.7]);

// ---- putting a tune together ----------------------------------------------------------------------
// Steps of a bar are written as a string, sixteen to the bar: x a hit, X a hard one, . nothing.
function steps(pat: string, bar: number, b: number, make: (hard: boolean) => Buf, level: number, out: Ev[]): void {
  for (let i = 0; i < pat.length; i++) { const ch = pat[i]; if (ch === 'x' || ch === 'X') out.push([make(ch === 'X'), level * (ch === 'X' ? 1 : 0.7), (bar * 4 + i * 0.25) * b]); }
}
// Notes are [bar, beat, MIDI note, length in beats].
type Note = [number, number, number, number];
const play = (notes: Note[], b: number, inst: (d: number, m: number) => Buf, level = 1, gap = 0.03): Ev[] => notes.map(([bar, beat, m, len]) => [inst(Math.max(0.05, len * b - gap), m), level, (bar * 4 + beat) * b] as Ev);
// Mix the layers and fold everything after the last bar back onto the start, so the loop has no seam.
function loop(len: number, layers: [Buf, number][], peak = 0.7, push = 1.2): Buf {
  const all = mix(...layers.map(([x, l]) => [x, l, 0] as Ev)), n = Math.round(len * SR), out = new Float32Array(n);
  for (let i = 0; i < all.length; i++) out[i % n] += all[i];
  return norm(drive(norm(out, 0.9), push), peak);
}
const lay = (ev: Ev[]): Buf => (ev.length ? mix(...ev) : new Float32Array(1));
// Every loop is sixteen bars: four of the rhythm alone, four with the second phrase hinted at low
// down, then the whole tune over the last eight.
const late = (t: Note[]): Note[] => t.map(([bar, q, m, l]) => [bar + 8, q, m, l]);
const hint = (t: Note[]): Note[] => t.filter((n) => n[0] >= 4).map(([bar, q, m, l]) => [bar, q, m - 12, l]);

// Koran: a ride through open country. D minor, driving, a brass tune over a galloping bass.
export const tuneKoran = (seed: number): Buf => {
  const r = rng(seed), b = 60 / 112, bars = 16;
  const roots = [38, 38, 34, 36, 38, 41, 43, 45], third = [3, 3, 4, 4, 3, 4, 3, 4];
  const dr: Ev[] = [], bs: Ev[] = [], st: Ev[] = [];
  for (let bar = 0; bar < bars; bar++) {
    steps('X.....x.X...x...', bar, b, (h) => kick(r, h ? 1.1 : 0.9), 1, dr);
    steps('....X.......X..x', bar, b, () => snare(r), 0.55, dr);
    steps('x.x.x.x.x.x.x.x.', bar, b, () => hat(r), 0.16, dr);
    const R = roots[bar % 8];
    [0, 0, 12, 0, 0, 0, 12, 7].forEach((o, e) => bs.push([bassNote(b * 0.5 - 0.02, R + o), e % 2 ? 0.7 : 1, (bar * 4 + e * 0.5) * b]));
    for (const e of [1, 3, 5, 7]) st.push([mix([stab(R + 24), 1], [stab(R + 24 + third[bar % 8]), 0.8], [stab(R + 31), 0.8]), 0.5, (bar * 4 + e * 0.5) * b]);
  }
  const tune: Note[] = [
    [0, 0, 62, 1.5], [0, 1.5, 65, 0.5], [0, 2, 69, 2], [1, 0, 67, 1], [1, 1, 65, 1], [1, 2, 64, 1], [1, 3, 62, 1],
    [2, 0, 70, 2], [2, 2, 69, 1], [2, 3, 65, 1], [3, 0, 67, 1.5], [3, 1.5, 64, 0.5], [3, 2, 60, 2],
    [4, 0, 62, 1], [4, 1, 65, 1], [4, 2, 69, 1], [4, 3, 74, 1], [5, 0, 72, 2], [5, 2, 69, 1], [5, 3, 65, 1],
    [6, 0, 67, 1], [6, 1, 70, 1], [6, 2, 74, 1], [6, 3, 70, 1], [7, 0, 69, 2], [7, 2, 73, 1], [7, 3, 76, 1],
  ];
  const horn = lay([...play(late(tune), b, brass), ...play(late(tune), b, (d, m) => brass(d, m - 12), 0.5), ...play(hint(tune), b, brass, 0.55)]);
  return loop(bars * 4 * b, [[lay(dr), 0.8], [lay(bs), 0.5], [lay(st), 0.22], [comb(horn, b * 0.75, 0.25, 0.2), 0.42]]);
};

// Velta: under the canopy. A minor, quick and light: bells running, a breathy tune, soft drums.
export const tuneVelta = (seed: number): Buf => {
  const r = rng(seed), b = 60 / 120, bars = 16;
  const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]];
  const dr: Ev[] = [], bs: Ev[] = [], ar: Ev[] = [], pd: Ev[] = [];
  for (let bar = 0; bar < bars; bar++) {
    steps('X.......x.x.....', bar, b, (h) => kick(r, h ? 0.9 : 0.75), 0.8, dr);
    steps('..x...x...x...xx', bar, b, () => hat(r), 0.2, dr);
    steps('....x.......x...', bar, b, () => hat(r, true), 0.16, dr);
    const c = chords[bar % 8];
    for (const [beat, o, len] of [[0, -12, 1.5], [1.5, -12, 0.5], [2, 0, 1], [3, -5, 1]]) bs.push([bassNote(len * b - 0.02, c[0] + o, 0.7), 0.9, (bar * 4 + beat) * b]);
    [0, 1, 2, 1, 0, 2, 1, 2].forEach((k, e) => ar.push([bell(0.9, c[k] + 12 + (e > 3 ? 12 : 0), 0.22), e % 4 === 0 ? 1 : 0.6, (bar * 4 + e * 0.5) * b]));
    pd.push([padChord(4 * b + 0.3, c, 1500), 1, bar * 4 * b]);
  }
  const tune: Note[] = [
    [0, 0, 76, 2], [0, 2, 72, 1], [0, 3, 74, 1], [1, 0, 72, 2], [1, 2, 69, 2], [2, 0, 67, 1], [2, 1, 72, 1], [2, 2, 76, 2], [3, 0, 74, 2], [3, 2, 71, 2],
    [4, 0, 76, 1], [4, 1, 81, 2], [4, 3, 79, 1], [5, 0, 77, 2], [5, 2, 72, 2], [6, 0, 74, 1], [6, 1, 77, 1], [6, 2, 81, 2], [7, 0, 80, 2], [7, 2, 76, 1], [7, 3, 71, 1],
  ];
  return loop(bars * 4 * b, [[lay(dr), 0.7], [lay(bs), 0.45], [comb(lay(ar), b * 0.75, 0.3, 0.3), 0.26], [lay(pd), 0.18], [comb(lay([...play(late(tune), b, flute), ...play(hint(tune), b, flute, 0.6)]), b * 1.5, 0.3, 0.25), 0.5]], 0.7, 1.05);
};

// Draxis: the forge. C minor, slow and heavy: hammer on anvil, a low brass figure, a grim tune over it.
export const tuneDraxis = (seed: number): Buf => {
  const r = rng(seed), b = 60 / 96, bars = 16;
  const roots = [36, 36, 32, 31, 36, 39, 37, 31];
  const dr: Ev[] = [], bs: Ev[] = [], lo: Ev[] = [];
  for (let bar = 0; bar < bars; bar++) {
    steps('X.......X.x.....', bar, b, (h) => kick(r, h ? 1.25 : 1), 1, dr);
    steps('....X.......X...', bar, b, () => anvil(r), 0.5, dr);
    steps('..............xx', bar, b, () => snare(r), 0.4, dr);
    const R = roots[bar % 8];
    for (const [beat, o, len] of [[0, 0, 1], [1, 0, 0.5], [1.5, 3, 0.5], [2, 0, 1], [3, 7, 0.5], [3.5, 5, 0.5]]) {
      bs.push([bassNote(len * b - 0.02, R + o, 1.3), 1, (bar * 4 + beat) * b]);
      lo.push([brass(len * b - 0.04, R + o + 12), 0.8, (bar * 4 + beat) * b]);
    }
  }
  const tune: Note[] = [
    [0, 0, 60, 3], [0, 3, 63, 1], [1, 0, 62, 2], [1, 2, 55, 2], [2, 0, 63, 3], [2, 3, 60, 1], [3, 0, 62, 2], [3, 2, 59, 2],
    [4, 0, 67, 3], [4, 3, 68, 1], [5, 0, 70, 2], [5, 2, 67, 2], [6, 0, 68, 2], [6, 2, 65, 2], [7, 0, 67, 3], [7, 3, 62, 1],
  ];
  return loop(bars * 4 * b, [[lay(dr), 0.85], [lay(bs), 0.55], [lay(lo), 0.3], [comb(lay([...play(late(tune), b, brass), ...play(hint(tune), b, brass, 0.6)]), b, 0.3, 0.25), 0.38]], 0.7, 1.5);
};

// Nexus: the capital under attack. E minor, a march at speed: running blips, a snare, a fanfare.
export const tuneNexus = (seed: number): Buf => {
  const r = rng(seed), b = 60 / 126, bars = 16;
  const chords = [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 50, 54], [52, 55, 59], [48, 52, 55], [45, 48, 52], [47, 51, 54]];
  const dr: Ev[] = [], bs: Ev[] = [], ar: Ev[] = [];
  for (let bar = 0; bar < bars; bar++) {
    steps('X...x...X...x...', bar, b, (h) => kick(r, h ? 1.1 : 0.9), 0.9, dr);
    steps(bar % 4 === 3 ? '....X..x..x.XxXx' : '....X..x....X.xx', bar, b, () => snare(r), 0.5, dr);
    steps('x.x.x.x.x.x.x.x.', bar, b, () => hat(r), 0.13, dr);
    const c = chords[bar % 8];
    for (let e = 0; e < 8; e++) bs.push([bassNote(b * 0.5 - 0.02, c[0] - 12 + (e % 4 === 3 ? 7 : 0)), e % 2 ? 0.7 : 1, (bar * 4 + e * 0.5) * b]);
    for (let s = 0; s < 16; s++) ar.push([blip(c[[0, 1, 2, 1][s % 4]] + 12 + (s % 8 > 3 ? 12 : 0)), s % 4 === 0 ? 1 : 0.6, (bar * 4 + s * 0.25) * b]);
  }
  const tune: Note[] = [
    [0, 0, 64, 0.75], [0, 0.75, 64, 0.25], [0, 1, 71, 2], [0, 3, 67, 1], [1, 0, 64, 1], [1, 1, 67, 1], [1, 2, 72, 2], [2, 0, 74, 1.5], [2, 1.5, 69, 0.5], [2, 2, 66, 2], [3, 0, 71, 3], [3, 3, 66, 1],
    [4, 0, 64, 0.75], [4, 0.75, 64, 0.25], [4, 1, 71, 2], [4, 3, 76, 1], [5, 0, 79, 2], [5, 2, 76, 1], [5, 3, 72, 1], [6, 0, 69, 1], [6, 1, 72, 1], [6, 2, 76, 2], [7, 0, 75, 2], [7, 2, 78, 1], [7, 3, 71, 1],
  ];
  const horn = lay([...play(late(tune), b, brass), ...play(late(tune), b, (d, m) => brass(d, m - 12), 0.5), ...play(hint(tune), b, brass, 0.55)]);
  return loop(bars * 4 * b, [[lay(dr), 0.8], [lay(bs), 0.48], [lay(ar), 0.13], [comb(horn, b * 0.75, 0.25, 0.2), 0.42]]);
};

// Lyria: under the ice. B minor, slow and nearly empty: a held chord, bells a long way off, a
// heartbeat, and now and then the two pips of the signal.
export const tuneLyria = (seed: number): Buf => {
  const r = rng(seed), b = 60 / 88, bars = 16;
  const chords = [[47, 50, 54], [43, 47, 50], [50, 54, 57], [45, 49, 52], [47, 50, 54], [43, 47, 50], [52, 55, 59], [42, 46, 49]];
  const dr: Ev[] = [], bs: Ev[] = [], pd: Ev[] = [], sg: Ev[] = [];
  for (let bar = 0; bar < bars; bar++) {
    steps('X.x.............', bar, b, (h) => kick(r, h ? 0.8 : 0.65), 0.8, dr);
    if (bar % 2) steps('........x...x.x.', bar, b, () => hat(r), 0.12, dr);
    const c = chords[bar % 8];
    bs.push([bassNote(3.6 * b, c[0] - 12, 0.5), 1, bar * 4 * b]);
    pd.push([padChord(4 * b + 0.8, c, 1100, 0.8), 1, bar * 4 * b]);
    if (bar % 4 === 1) for (const q of [2.5, 2.75]) sg.push([amp(osc(0.07, 1760), pluck(0.004, 0.03)), 1, (bar * 4 + q) * b]);
  }
  const tune: Note[] = [
    [0, 0, 78, 2], [0, 1.5, 74, 2], [0, 3, 71, 2], [1, 0, 79, 3], [1, 2, 74, 3], [2, 0, 81, 2], [2, 1.5, 78, 2], [2, 3, 74, 2], [3, 0, 76, 3], [3, 2, 73, 3],
    [4, 0, 78, 2], [4, 1.5, 83, 2], [4, 3, 81, 2], [5, 0, 79, 3], [5, 2, 71, 3], [6, 0, 76, 2], [6, 1.5, 79, 2], [6, 3, 83, 2], [7, 0, 82, 3], [7, 2, 78, 2], [7, 3, 73, 2],
  ];
  const far = (d: number, m: number): Buf => bell(Math.max(d, 1.6), m, 0.7);
  const bells = lay([...play(late(tune), b, far, 1, 0), ...play(hint(tune), b, far, 0.6, 0)]);
  return loop(bars * 4 * b, [[lay(dr), 0.55], [lay(bs), 0.4], [lay(pd), 0.34], [comb(bells, b * 1.5, 0.45, 0.4), 0.3], [comb(lay(sg), b, 0.4, 0.4), 0.1]], 0.66, 1.0);
};

// The arena: D minor again, faster and harder. The drum on every beat, strings sawing, brass in blows.
export const tuneBoss = (seed: number): Buf => {
  const r = rng(seed), b = 60 / 132, bars = 16;
  const roots = [38, 38, 34, 33, 38, 38, 31, 33], third = [3, 3, 4, 4, 3, 3, 3, 4];
  const dr: Ev[] = [], bs: Ev[] = [], st: Ev[] = [];
  for (let bar = 0; bar < bars; bar++) {
    steps('X...X...X...X.x.', bar, b, (h) => kick(r, h ? 1.2 : 1), 1, dr);
    steps(bar % 2 ? '....X.......X.XX' : '....X.......X...', bar, b, () => snare(r), 0.6, dr);
    steps('..x...x...x...x.', bar, b, () => hat(r, true), 0.14, dr);
    const R = roots[bar % 8];
    for (let e = 0; e < 8; e++) {
      bs.push([bassNote(b * 0.5 - 0.02, R + (e === 7 ? 12 : 0), 1.3), e % 2 ? 0.75 : 1, (bar * 4 + e * 0.5) * b]);
      st.push([mix([stab(R + 24, 0.16), 1], [stab(R + 24 + third[bar % 8], 0.16), 0.8], [stab(R + 31, 0.16), 0.8]), e % 2 ? 0.6 : 1, (bar * 4 + e * 0.5) * b]);
    }
  }
  const tune: Note[] = [
    [0, 0, 62, 0.5], [0, 1.5, 62, 0.5], [0, 2, 65, 2], [1, 0, 69, 1.5], [1, 1.5, 67, 0.5], [1, 2, 65, 1], [1, 3, 64, 1],
    [2, 0, 62, 0.5], [2, 1.5, 62, 0.5], [2, 2, 70, 2], [3, 0, 69, 2], [3, 2, 73, 2],
    [4, 0, 74, 0.5], [4, 1.5, 74, 0.5], [4, 2, 69, 2], [5, 0, 77, 1.5], [5, 1.5, 76, 0.5], [5, 2, 74, 1], [5, 3, 69, 1],
    [6, 0, 70, 1], [6, 1, 74, 1], [6, 2, 79, 2], [7, 0, 81, 1], [7, 1, 76, 1], [7, 2, 73, 1], [7, 3, 69, 1],
  ];
  const horn = lay([...play(late(tune), b, brass), ...play(late(tune), b, (d, m) => brass(d, m - 12), 0.6), ...play(hint(tune), b, brass, 0.7)]);
  return loop(bars * 4 * b, [[lay(dr), 0.9], [lay(bs), 0.5], [lay(st), 0.3], [comb(horn, b * 0.5, 0.2, 0.18), 0.44]], 0.72, 1.6);
};
