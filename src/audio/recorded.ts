// The recorded sound: effects, music and voices made outside the game and shipped as files, where
// everything used to be worked out in the browser (src/audio/sounds.ts and music.ts still are, and
// are what plays if a file is missing or the sound set is switched back to CLASSIC).
//
// scripts/build-audio.py writes the files into public/assets/palax/audio and the list below into
// recorded.json. Effects and voices are packed several to a file; every packed file opens with a
// click at SYNC seconds, which says where the clips really lie once a browser has decoded it
// (decoders disagree by a few hundredths of a second about how an MP3 starts).
import data from './recorded.json';

export interface Clip { 0: number; 1: number } // start and length in seconds
export interface RecMusic { file: string; len: number; loop: [number, number] | null; gain: number }
export interface Recorded {
  v: number;
  sfx: { file: string; clips: Record<string, [number, number][]> } | null;
  music: Record<string, RecMusic>;
  voice: { packs: Record<string, string>; lines: Record<string, [string, number, number]> }; // line key -> pack, start, length
}
export const REC = data as unknown as Recorded;
export const REC_BASE = 'assets/palax/audio/';
export const SYNC = 0.1;

// One spoken line is known by who says it and its words, whatever the line breaks and punctuation.
export function voiceKey(who: string, text: string | string[]): string {
  return who + ':' + (Array.isArray(text) ? text.join(' ') : text).toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
}
// Where the opening click of a packed file landed: how much later than SYNC, in seconds.
export function syncShift(b: AudioBuffer): number {
  const d = b.getChannelData(0), n = Math.min(d.length, Math.round(b.sampleRate * 0.5));
  for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.25) return i / b.sampleRate - SYNC;
  return 0;
}
// Cut one clip out of a decoded pack as a buffer of its own.
export function cut(ctx: BaseAudioContext, b: AudioBuffer, start: number, len: number): AudioBuffer {
  const sr = b.sampleRate, i0 = Math.max(0, Math.round(start * sr)), n = Math.max(1, Math.min(b.length - i0, Math.round(len * sr)));
  const out = ctx.createBuffer(1, n, sr);
  out.getChannelData(0).set(b.getChannelData(0).subarray(i0, i0 + n));
  return out;
}
