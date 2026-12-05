// Sound. Every effect is computed once into a buffer (src/audio/sounds.ts) and played like a
// recording, placed left or right and near or far, with the echo of the canyon behind it.
// The engines, the wind and the enemies' motors are running loops.
// Where a recording exists for an effect, a tune or a spoken line (src/audio/recorded.ts) it is
// played instead; the worked-out sound stays underneath as the fallback and as the CLASSIC set.
import { canyonEcho } from './audio/dsp';
import { ORDER, RECIPES, SR, render } from './audio/sounds';
import BankWorker from './audio/worker?worker&inline';
import { REC, REC_BASE, cut, syncShift, voiceKey } from './audio/recorded';

type P = { x: number; y: number; z: number };
interface Opt { vol?: number; rate?: number; vary?: number; pan?: number; p?: P | null; delay?: number; send?: number; gap?: number }
export interface Heard { alive: boolean; kind: string; pos: P }

const REF = 150; // distance at which a placed sound is at half level
// motor of each enemy kind: pitch, tone level, rush centre, rush sharpness, rush level, throb rate, throb depth, loudness
const MOTOR: Record<string, number[]> = {
  sandsting: [172, 0.5, 1500, 1.0, 0.9, 1, 0, 1],
  razorwing: [296, 0.55, 2700, 2.2, 0.8, 1, 0, 1],
  drone: [128, 0.9, 900, 1.5, 0.25, 37, 0.55, 0.8],
  shielder: [214, 0.6, 600, 3, 0.2, 5.5, 0.5, 0.7],
  skiff: [92, 0.7, 480, 0.9, 0.9, 19, 0.35, 1],
  gunship: [58, 0.9, 240, 0.8, 1.3, 11.5, 0.8, 1.9],
  rig: [41, 0.9, 150, 0.7, 1.6, 8, 0.5, 2.6],
};
// what the sound test in Settings can play
export const SOUND_TEST: [string, string][] = [
  ['laser', 'CANNONS'], ['heavy', 'HEAVY CANNONS'], ['blast', 'CHARGED BLAST'], ['missile', 'MISSILE'], ['bombAway', 'BOMB AWAY'], ['bomb', 'PLASMA BOMB'],
  ['explosion', 'EXPLOSION'], ['bigExplosion', 'BIG EXPLOSION'], ['hit', 'HIT ON ARMOUR'], ['impact', 'HIT ON ROCK'], ['enemyLaser', 'JACKAL GUNS'], ['swoop', 'FIGHTER PASS'],
  ['posture', 'ENEMY GUNS READY'], ['spiral', 'WRECK GOING DOWN'], ['hurt', 'HULL HIT'], ['shield', 'SHIELD HIT'], ['deflect', 'DEFLECTED'], ['roll', 'BARREL ROLL'],
  ['boostStart', 'BOOST'], ['thunder', 'THUNDER'], ['roar', 'SCRAP-HAULER ROAR'], ['slam', 'ARM SLAM'], ['breath', 'FIRE BREATH'], ['klaxon', 'KLAXON'],
];

export const MUSIC_TEST: [string, string][] = [
  ['title', 'TITLE'], ['brief', 'BRIEFING'], ['themeA', 'PROLOGUE'], ['themeB', 'FLY-OVER'], ['tuneKoran', 'KORAN'], ['tuneVelta', 'VELTA'],
  ['tuneDraxis', 'DRAXIS'], ['tuneNexus', 'NEXUS'], ['tuneLyria', 'LYRIA'], ['tuneBoss', 'BOSS'], ['results', 'MISSION COMPLETE'], ['failed', 'MISSION FAILED'],
];
export const VOICE_TEST: [string, string][] = [
  ['nero', 'NERO'], ['rixa', 'RIXA'], ['selaen', 'SELAEN'], ['vorax', 'VORAX'], ['signal', 'THE SIGNAL'], ['ember', 'EMBER'], ['anvil', 'ANVIL'], ['narrator', 'NARRATOR'],
];

// One running motor: a tone and a rush of air, throbbing, placed in space.
class Motor {
  private osc: OscillatorNode; private oscG: GainNode; private nzF: BiquadFilterNode; private nzG: GainNode;
  private am: GainNode; private lfo: OscillatorNode; private lfoG: GainNode; private lp: BiquadFilterNode; private pan: StereoPannerNode | null; private out: GainNode;
  private ref: unknown = null; private dist = 0;
  constructor(private ctx: AudioContext, bed: AudioBuffer, bus: AudioNode, verb: AudioNode) {
    this.osc = ctx.createOscillator(); this.osc.type = 'sawtooth'; this.osc.frequency.value = 100;
    this.oscG = ctx.createGain(); this.oscG.gain.value = 0;
    const nz = ctx.createBufferSource(); nz.buffer = bed; nz.loop = true;
    this.nzF = ctx.createBiquadFilter(); this.nzF.type = 'bandpass';
    this.nzG = ctx.createGain(); this.nzG.gain.value = 0;
    this.am = ctx.createGain();
    this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 1; this.lfoG = ctx.createGain(); this.lfoG.gain.value = 0;
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 4000;
    this.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.osc.connect(this.oscG); this.oscG.connect(this.am); nz.connect(this.nzF); this.nzF.connect(this.nzG); this.nzG.connect(this.am);
    this.lfo.connect(this.lfoG); this.lfoG.connect(this.am.gain);
    this.am.connect(this.lp);
    if (this.pan) { this.lp.connect(this.pan); this.pan.connect(this.out); } else this.lp.connect(this.out);
    this.out.connect(bus);
    const s = ctx.createGain(); s.gain.value = 0.25; this.out.connect(s); s.connect(verb);
    this.osc.start(); this.lfo.start(); nz.start(0, Math.random() * 2);
  }
  // `who` is only used to tell whether this is the same machine as last time (for the pitch bend)
  set(who: unknown, kind: string | null, dist: number, pan: number, dt: number, rate: number, level = 1): void {
    const t = this.ctx.currentTime, m = kind ? MOTOR[kind] : null;
    if (!m) { this.out.gain.setTargetAtTime(0, t, 0.12); this.ref = null; return; }
    // moving away lowers the pitch, coming round raises it
    const rv = this.ref === who && dt > 0 ? (dist - this.dist) / dt : 0, bend = (1 - Math.max(-0.22, Math.min(0.22, rv / 700))) * rate;
    this.ref = who; this.dist = dist;
    this.osc.frequency.setTargetAtTime(m[0] * bend, t, 0.09);
    this.oscG.gain.setTargetAtTime(m[1] * 0.5, t, 0.12);
    this.nzF.frequency.setTargetAtTime(m[2] * bend, t, 0.09); this.nzF.Q.setTargetAtTime(m[3], t, 0.1);
    this.nzG.gain.setTargetAtTime(m[4], t, 0.12);
    this.lfo.frequency.setTargetAtTime(m[5] * rate, t, 0.1);
    this.am.gain.setTargetAtTime(1 - m[6] / 2, t, 0.1); this.lfoG.gain.setTargetAtTime(m[6] / 2, t, 0.1);
    this.lp.frequency.setTargetAtTime(Math.max(500, 9000 / (1 + dist / 160)), t, 0.1);
    if (this.pan) this.pan.pan.setTargetAtTime(pan, t, 0.08);
    this.out.gain.setTargetAtTime((m[7] * level * 0.2 * 90) / (90 + dist), t, 0.12);
  }
}

export class Audio {
  ctx: AudioContext | null = null;
  volume = 0.7;
  played: Record<string, number> = {}; // how often each sound has been asked for (tests read this)
  private raw = new Map<string, Float32Array[]>();
  private bank = new Map<string, AudioBuffer[]>();
  private built = 0;
  private master!: GainNode; private bus!: GainNode; private verb!: GainNode; private muffleF!: BiquadFilterNode;
  private last: Record<string, number> = {};
  private live = 0;
  private L = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0 };
  private rate = 1; private hurtUntil = 0;
  private alarmT = 0; private gunSide = 1;
  // loops
  private eRoarF!: BiquadFilterNode; private eRoarG!: GainNode; private eA!: OscillatorNode; private eB!: OscillatorNode; private eToneF!: BiquadFilterNode; private eToneG!: GainNode;
  private eW!: OscillatorNode; private eW2!: OscillatorNode; private eWhineG!: GainNode; private bF!: BiquadFilterNode; private bG!: GainNode; private bLowG!: GainNode;
  private windG!: GainNode; private howlG!: GainNode; private sandG!: GainNode;
  private motors: Motor[] = []; private near: { e: Heard; d: number }[] = [];

  constructor() {
    if (typeof window === 'undefined') return;
    // The sounds are worked out on a second thread while the menu is up. If the browser will not
    // start one, they are worked out here instead, a few milliseconds at a time.
    try {
      const w = new BankWorker();
      w.onmessage = (e: MessageEvent) => this.keep(e.data.name, e.data.take, e.data.data);
      w.onerror = () => { w.terminate(); this.slices(); };
    } catch { this.slices(); }
    if (REC.sfx) void this.file(REC.sfx.file); // fetched while the first screen is up, decoded on the first press
  }
  private slicing = false;
  private slices(): void {
    if (this.slicing) return;
    this.slicing = true;
    let i = 0, take = 0;
    const step = () => {
      const t0 = performance.now();
      while (i < ORDER.length && performance.now() - t0 < 5) {
        const name = ORDER[i];
        if (!this.raw.get(name)?.[take]) this.keep(name, take, render(name, take));
        if (++take >= RECIPES[name][1]) { take = 0; i++; }
      }
      if (i < ORDER.length) setTimeout(step, 4);
    };
    setTimeout(step, 30);
  }
  private keep(name: string, take: number, data: Float32Array): void {
    let a = this.raw.get(name);
    if (!a) this.raw.set(name, (a = []));
    if (a[take]) return;
    a[take] = data; this.built++;
    if (this.ctx) this.load(name, take);
  }
  private load(name: string, take: number): void {
    const ctx = this.ctx!, data = this.raw.get(name)![take];
    const b = ctx.createBuffer(1, data.length, SR);
    b.getChannelData(0).set(data);
    let a = this.bank.get(name);
    if (!a) this.bank.set(name, (a = []));
    a[take] = b;
    if (name.startsWith('tune')) this.raw.get(name)![take] = new Float32Array(0); // the loops are long: keep one copy
  }
  // make sure a sound exists right now (the loops need their beds at once)
  private need(name: string): AudioBuffer { if (!this.raw.get(name)?.[0]) this.keep(name, 0, render(name, 0)); return this.bank.get(name)![0]; }
  get progress(): number { let n = 0; for (const k of ORDER) n += RECIPES[k][1]; return this.built / n; }

  // Must be called from a user gesture.
  start(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      const ctx: AudioContext = new AC();
      this.ctx = ctx;
      // everything -> muffle -> limiter -> volume
      this.master = ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -15; comp.knee.value = 8; comp.ratio.value = 7; comp.attack.value = 0.003; comp.release.value = 0.22;
      comp.connect(this.master); this.comp = comp;
      this.muffleF = ctx.createBiquadFilter(); this.muffleF.type = 'lowpass'; this.muffleF.frequency.value = 20000; this.muffleF.Q.value = 0.5; this.muffleF.connect(comp);
      this.bus = ctx.createGain(); this.bus.connect(this.muffleF);
      this.duck = ctx.createGain(); this.duck.connect(this.bus); // the music, turned down while somebody speaks
      this.voiceChain(ctx);
      // the canyon's echo
      this.verb = ctx.createGain();
      try {
        const [l, r] = canyonEcho(2.6, 4242, ctx.sampleRate), ir = ctx.createBuffer(2, l.length, ctx.sampleRate);
        ir.getChannelData(0).set(l); ir.getChannelData(1).set(r);
        const cv = ctx.createConvolver(); cv.buffer = ir;
        const wet = ctx.createGain(); wet.gain.value = 0.55;
        this.verb.connect(cv); cv.connect(wet); wet.connect(this.bus);
      } catch { /* no echo on this browser */ }
      for (const [name, takes] of this.raw) takes.forEach((_, k) => this.load(name, k));
      const white = this.need('bedWhite'), brown = this.need('bedBrown'), pink = this.need('bedPink');
      const loop = (b: AudioBuffer) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(0, Math.random() * 2); return s; };
      const gain = (v = 0, to: AudioNode = this.bus) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
      const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
      const tone = (type: OscillatorType, f: number, to: AudioNode) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
      // the Sunlance: turbine roar, a low drone and a thin whine on top
      this.eRoarG = gain(); this.eRoarF = filter('bandpass', 200, 0.7, this.eRoarG); loop(brown).connect(this.eRoarF);
      this.eToneG = gain(); this.eToneF = filter('lowpass', 300, 0.7, this.eToneG); this.eA = tone('sawtooth', 50, this.eToneF); this.eB = tone('sawtooth', 75, this.eToneF);
      this.eWhineG = gain(); this.eW = tone('sine', 700, this.eWhineG); this.eW2 = tone('sine', 1050, this.eWhineG);
      // afterburner
      this.bG = gain(); this.bF = filter('lowpass', 2400, 0.6, this.bG); loop(white).connect(this.bF);
      this.bLowG = gain(); loop(brown).connect(filter('lowpass', 210, 0.7, this.bLowG));
      // wind in the canyon, and the storm: a howl and blown sand
      this.windG = gain(); const wf = filter('bandpass', 520, 0.6, this.windG); loop(pink).connect(wf);
      const l1 = ctx.createGain(); l1.gain.value = 230; l1.connect(wf.frequency); tone('sine', 0.11, l1);
      this.howlG = gain(); const hf = filter('bandpass', 400, 13, this.howlG); loop(white).connect(hf);
      const l2 = ctx.createGain(); l2.gain.value = 130; l2.connect(hf.frequency); tone('sine', 0.073, l2);
      this.sandG = gain(); loop(white).connect(filter('highpass', 3600, 0.7, this.sandG));
      for (let i = 0; i < 4; i++) this.motors.push(new Motor(ctx, pink, this.bus, this.verb));
    } catch { this.ctx = null; }
    if (this.ctx) { void this.loadSfx(); this.pack('common'); this.musGo(); }
  }

  setVolume(v: number): void { this.volume = v; if (this.ctx) this.master.gain.value = v; }

  // Where the pilot is and which way their right ear points.
  listen(pos: P, right: P): void { const L = this.L; L.x = pos.x; L.y = pos.y; L.z = pos.z; L.rx = right.x; L.ry = right.y; L.rz = right.z; }

  private play(name: string, o: Opt = {}): void {
    this.played[name] = (this.played[name] ?? 0) + 1;
    const ctx = this.ctx;
    if (!ctx) return;
    const takes = (this.recorded && this.bankR.get(name)) || this.bank.get(name);
    if (!takes || !takes.length) return;
    const now = ctx.currentTime;
    if (o.gap && now - (this.last[name] ?? -9) < o.gap) return;
    if (this.live > 44) return;
    let vol = o.vol ?? 1, pan = o.pan ?? 0, lp = 0, delay = o.delay ?? 0, send = o.send ?? 0.15;
    if (o.p) {
      const L = this.L, dx = o.p.x - L.x, dy = o.p.y - L.y, dz = o.p.z - L.z, dist = Math.hypot(dx, dy, dz);
      vol *= REF / (REF + dist);
      pan = Math.max(-1, Math.min(1, ((dx * L.rx + dy * L.ry + dz * L.rz) / Math.max(dist, 20)) * 0.9));
      if (dist > 60) lp = 15000 / (1 + dist / 240); // far away loses its top end
      delay += Math.min(0.2, dist / 2800);
      send = Math.min(0.8, send + dist / 1000);
    }
    if (vol < 0.004) return;
    this.last[name] = now;
    const src = ctx.createBufferSource();
    src.buffer = takes[(Math.random() * takes.length) | 0] ?? takes[0];
    src.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (o.vary ?? 0.05)) * this.rate;
    let node: AudioNode = src;
    if (lp > 0) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(700, lp); node.connect(f); node = f; }
    const g = ctx.createGain(); g.gain.value = vol; node.connect(g); node = g;
    if (pan !== 0 && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; node.connect(pn); node = pn; }
    node.connect(this.bus);
    if (send > 0) { const s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(this.verb); }
    this.live++; src.onended = () => { this.live--; };
    src.start(now + delay);
  }
  // ---- recordings ---------------------------------------------------------------------------
  recorded = true;   // false: the worked-out sounds only (Settings > SOUND SET)
  voiceVol = 0.9;
  private comp!: DynamicsCompressorNode; private duck!: GainNode;
  private bankR = new Map<string, AudioBuffer[]>();
  private files = new Map<string, Promise<ArrayBuffer | null>>();
  private file(f: string): Promise<ArrayBuffer | null> {
    let p = this.files.get(f);
    if (!p) { p = fetch(REC_BASE + f).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); this.files.set(f, p); }
    return p;
  }
  private decode(f: string): Promise<AudioBuffer | null> {
    return this.file(f).then((a) => new Promise<AudioBuffer | null>((done) => {
      const ctx = this.ctx;
      if (!a || !ctx) { done(null); return; }
      try { const p = ctx.decodeAudioData(a.slice(0), (b) => done(b), () => done(null)); if (p && p.catch) p.catch(() => done(null)); } catch { done(null); }
    }));
  }
  private async loadSfx(): Promise<void> {
    const s = REC.sfx;
    if (!s || this.bankR.size) return;
    const b = await this.decode(s.file), ctx = this.ctx;
    if (!b || !ctx) return;
    const sh = syncShift(b);
    for (const [name, clips] of Object.entries(s.clips)) this.bankR.set(name, clips.map(([t, d]) => cut(ctx, b, t + sh, d)));
  }
  get recReady(): boolean { return this.bankR.size > 0; }
  setRecorded(v: boolean): void { if (v === this.recorded) return; this.recorded = v; this.hush(); if (this.mus || this.musWant) this.musGo(); }

  // One piece of music at a time: a new one, or none, fades the last one out.
  private mus: { src: AudioBufferSourceNode; g: GainNode; name: string; vol: number } | null = null;
  private musWant: { name: string; vol: number; loop: boolean } | null = null;
  private musR = new Map<string, AudioBuffer>(); private musBusy = new Set<string>(); private musBad = new Set<string>();
  get playing(): string | null { return this.mus ? this.mus.name : null; }
  get wanted(): string | null { return this.musWant ? this.musWant.name : null; }
  musicVol = 0.7;
  setMusic(v: number): void { this.musicVol = v; if (this.ctx && this.mus) this.mus.g.gain.setTargetAtTime(this.mus.vol * v, this.ctx.currentTime, 0.05); }
  private recMusic(name: string | null) { return name && this.recorded && !this.musBad.has(name) ? REC.music[name] : undefined; }
  // Is this piece ready to play? (Asking for a recorded one starts fetching it.)
  has(name: string): boolean {
    if (this.recMusic(name)) { if (this.musR.has(name)) return true; this.warm(name); return false; }
    return !!this.bank.get(name)?.[0];
  }
  // Fetch and decode a recorded piece ahead of when it is wanted. Three are kept decoded at most.
  warm(name: string): void {
    const r = this.recMusic(name);
    if (!r || !this.ctx || this.musR.has(name) || this.musBusy.has(name)) return;
    this.musBusy.add(name);
    void this.decode(r.file).then((b) => {
      this.musBusy.delete(name);
      if (b) {
        this.musR.set(name, b);
        for (const k of [...this.musR.keys()]) { if (this.musR.size <= 3) break; if (k !== name && k !== this.mus?.name && k !== this.musWant?.name) this.musR.delete(k); }
      } else this.musBad.add(name); // no file (the single-file copy): the worked-out tune plays instead
      if (this.musWant?.name === name && this.mus?.name !== name) this.musGo();
    });
  }
  music(name: string | null, vol = 0.6, loop = false): void {
    this.played['music:' + name] = (this.played['music:' + name] ?? 0) + 1;
    this.musWant = name ? { name, vol, loop } : null;
    this.musGo();
  }
  private musGo(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime, w = this.musWant;
    if (this.mus) {
      const m = this.mus; this.mus = null;
      try { m.g.gain.cancelScheduledValues(now); m.g.gain.setValueAtTime(m.g.gain.value, now); m.g.gain.linearRampToValueAtTime(0, now + 0.6); m.src.stop(now + 0.65); } catch { /* already over */ }
    }
    if (!w) return;
    const r = this.recMusic(w.name), b = r ? this.musR.get(w.name) : this.bank.get(w.name)?.[0];
    if (!b) { if (r) this.warm(w.name); return; }
    const src = ctx.createBufferSource(), g = ctx.createGain(), loop = w.loop && (!r || !!r.loop), vol = w.vol * (r ? r.gain : 1);
    src.buffer = b; src.loop = loop;
    if (r && r.loop && loop) { src.loopStart = r.loop[0]; src.loopEnd = r.loop[1]; }
    if (loop || r) { g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol * this.musicVol, now + (r ? 0.25 : 0.5)); } else g.gain.value = vol * this.musicVol;
    src.connect(g); g.connect(this.duck);
    if (!r) { const send = ctx.createGain(); send.gain.value = loop ? 0.08 : 0.22; g.connect(send); send.connect(this.verb); } // a recording brings its own room
    const me = { src, g, name: w.name, vol };
    src.onended = () => { if (this.mus === me) this.mus = null; };
    src.start(now + 0.02);
    this.mus = me;
  }

  // ---- voices ---------------------------------------------------------------------------------
  // Radio lines go through a narrow, slightly overdriven band, like a cockpit set; narration is clean.
  private voRadio!: GainNode; private voClean!: GainNode; private voOut!: GainNode;
  private vo: { src: AudioBufferSourceNode; g: GainNode; until: number } | null = null; private voTok = 0;
  private packsR = new Map<string, { b: AudioBuffer; sh: number }>(); private packBusy = new Map<string, Promise<void>>();
  said: string[] = []; unvoiced = new Set<string>(); // what has been said, and what had no recording (tests read these)
  private voiceChain(ctx: AudioContext): void {
    this.voOut = ctx.createGain(); this.voOut.gain.value = this.voiceVol; this.voOut.connect(this.comp);
    this.voClean = ctx.createGain(); this.voClean.gain.value = 2; this.voClean.connect(this.voOut); // narration: no radio, so no radio's lift
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 340; hp.Q.value = 0.8;
    const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1900; mid.Q.value = 0.9; mid.gain.value = 5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.8;
    const sh = ctx.createWaveShaper(), curve = new Float32Array(513);
    for (let i = 0; i < 513; i++) { const x = (i - 256) / 256; curve[i] = Math.tanh(x * 2.4) / Math.tanh(2.4); }
    sh.curve = curve;
    const out = ctx.createGain(); out.gain.value = 0.85;
    this.voRadio = ctx.createGain(); this.voRadio.gain.value = 1.5;
    this.voRadio.connect(hp); hp.connect(mid); mid.connect(lp); lp.connect(sh); sh.connect(out); out.connect(this.voOut);
  }
  setVoice(v: number): void { this.voiceVol = v; if (this.ctx) this.voOut.gain.value = v; }
  // Fetch and decode a pack of lines (a world's, or 'common') ahead of when they are said.
  pack(id: string): Promise<void> {
    const f = REC.voice.packs[id];
    if (!f || !this.ctx || this.packsR.has(id)) return Promise.resolve();
    let p = this.packBusy.get(id);
    if (!p) { p = this.decode(f).then((b) => { this.packBusy.delete(id); if (b) this.packsR.set(id, { b, sh: syncShift(b) }); }); this.packBusy.set(id, p); }
    return p;
  }
  // How long the recording of a line is, in seconds (0: there is none, or voices are off).
  lineLen(who: string, lines: string | string[]): number {
    const r = this.recorded && this.voiceVol >= 0.02 ? REC.voice.lines[voiceKey(who, lines)] : undefined;
    return r ? r[2] : 0;
  }
  // Say a line. Whatever was being said stops. Returns the length of the recording, as lineLen.
  say(who: string, lines: string | string[], clean = false): number {
    const key = voiceKey(who, lines), r = REC.voice.lines[key];
    this.said.push(key); if (this.said.length > 400) this.said.shift();
    if (!r) { this.unvoiced.add(key); this.hush(); return 0; }
    const len = this.lineLen(who, lines);
    this.hush();
    if (!len || !this.ctx) return len;
    const tok = ++this.voTok, [pk, at, d] = r, asked = this.ctx.currentTime;
    const go = (): void => {
      const ctx = this.ctx, p = this.packsR.get(pk);
      if (!ctx || !p || tok !== this.voTok || ctx.currentTime - asked > 1.2) return; // it arrived too late to be worth saying
      const now = ctx.currentTime, src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = p.b; src.connect(g); g.connect(clean ? this.voClean : this.voRadio);
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + 0.015);
      src.start(now + 0.03, Math.max(0, at + p.sh), d);
      this.duck.gain.cancelScheduledValues(now); this.duck.gain.setTargetAtTime(0.42, now, 0.07); this.duck.gain.setTargetAtTime(1, now + d + 0.15, 0.3);
      const me = { src, g, until: now + d + 0.05 };
      src.onended = () => { if (this.vo === me) this.vo = null; };
      this.vo = me;
    };
    if (this.packsR.has(pk)) go(); else void this.pack(pk).then(go);
    return len;
  }
  get speaking(): boolean { return !!this.vo && !!this.ctx && this.ctx.currentTime < this.vo.until; }
  hush(): void {
    this.voTok++;
    const v = this.vo, ctx = this.ctx;
    if (!v || !ctx) return;
    this.vo = null;
    const now = ctx.currentTime;
    try { v.g.gain.cancelScheduledValues(now); v.g.gain.setValueAtTime(v.g.gain.value, now); v.g.gain.linearRampToValueAtTime(0, now + 0.06); v.src.stop(now + 0.08); } catch { /* already over */ }
    this.duck.gain.cancelScheduledValues(now); this.duck.gain.setTargetAtTime(1, now, 0.2);
  }
  // How loud the output is right now (tests read this).
  private tap: AnalyserNode | null = null; private tapBuf: Float32Array | null = null;
  meter(): { peak: number; rms: number; live: number; state: string } {
    if (!this.ctx) return { peak: 0, rms: 0, live: 0, state: 'none' };
    if (!this.tap) { this.tap = this.ctx.createAnalyser(); this.tap.fftSize = 2048; this.master.connect(this.tap); this.tapBuf = new Float32Array(2048); }
    this.tap.getFloatTimeDomainData(this.tapBuf as any);
    let peak = 0, sq = 0;
    for (const v of this.tapBuf!) { peak = Math.max(peak, Math.abs(v)); sq += v * v; }
    return { peak, rms: Math.sqrt(sq / 2048), live: this.live, state: this.ctx.state };
  }
  // Settings > sound test
  test(name: string): void { this.play(name, { vary: 0, send: 0.25 }); }

  // ---- running loops ------------------------------------------------------------------------
  engine(speed: number, boosting: boolean, active: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = Math.max(0, Math.min(1, speed / 280)), r = this.rate, on = active ? 1 : 0;
    this.eRoarG.gain.setTargetAtTime(on * (0.07 + k * 0.1), t, 0.12); this.eRoarF.frequency.setTargetAtTime((150 + k * 520) * r, t, 0.1);
    this.eA.frequency.setTargetAtTime((48 + k * 70) * r, t, 0.08); this.eB.frequency.setTargetAtTime((72.5 + k * 105) * r, t, 0.08);
    this.eToneF.frequency.setTargetAtTime(220 + k * 700, t, 0.1); this.eToneG.gain.setTargetAtTime(on * (0.03 + k * 0.03), t, 0.12);
    const w = (620 + k * 1500) * r;
    this.eW.frequency.setTargetAtTime(w, t, 0.15); this.eW2.frequency.setTargetAtTime(w * 1.503, t, 0.15); this.eWhineG.gain.setTargetAtTime(on * (0.003 + k * 0.008), t, 0.15);
    this.bG.gain.setTargetAtTime(on && boosting ? 0.15 : 0, t, 0.12); this.bF.frequency.setTargetAtTime(boosting ? 2800 : 900, t, 0.25);
    this.bLowG.gain.setTargetAtTime(on && boosting ? 0.2 : 0, t, 0.15);
  }
  // Wind. `storm` is 0 to 1.
  ambience(storm: number, level: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windG.gain.setTargetAtTime(level * (0.03 + storm * 0.11), t, 0.4);
    this.howlG.gain.setTargetAtTime(level * storm * 0.035, t, 0.5);
    this.sandG.gain.setTargetAtTime(level * storm * 0.045, t, 0.5);
  }
  // The motors of the three nearest enemies, and the rig's furnace and drive.
  enemies(list: Heard[], dt: number, rig: P | null = null, rigLevel = 1): void {
    if (!this.ctx) return;
    const L = this.L, near = this.near;
    near.length = 0;
    for (const e of list) {
      if (!e.alive || !MOTOR[e.kind]) continue;
      const d = Math.hypot(e.pos.x - L.x, e.pos.y - L.y, e.pos.z - L.z);
      if (d > 620) continue;
      let i = near.length;
      if (i < 3) near.push({ e, d }); else if (d < near[2].d) { near[2].e = e; near[2].d = d; i = 2; } else continue;
      for (; i > 0 && near[i].d < near[i - 1].d; i--) { const s = near[i]; near[i] = near[i - 1]; near[i - 1] = s; }
    }
    const panOf = (p: P, d: number) => Math.max(-1, Math.min(1, (((p.x - L.x) * L.rx + (p.y - L.y) * L.ry + (p.z - L.z) * L.rz) / Math.max(d, 20)) * 0.9));
    for (let i = 0; i < 3; i++) { const n = near[i]; if (n) this.motors[i].set(n.e, n.e.kind, n.d, panOf(n.e.pos, n.d), dt, this.rate); else this.motors[i].set(null, null, 0, 0, dt, 1); }
    if (rig) { const d = Math.hypot(rig.x - L.x, rig.y - L.y, rig.z - L.z); this.motors[3].set(rig, d < 1500 ? 'rig' : null, d, panOf(rig, d), dt, this.rate, rigLevel); } else this.motors[3].set(null, null, 0, 0, dt, 1);
  }
  quiet(): void { if (!this.ctx) return; for (const m of this.motors) m.set(null, null, 0, 0, 0, 1); }
  // Slow motion, 0 to 1: everything drops in pitch and goes dull.
  slow(k: number): void {
    this.rate = 1 - 0.42 * k;
    if (!this.ctx || this.ctx.currentTime < this.hurtUntil) return;
    this.muffleF.frequency.setTargetAtTime(20000 - 18400 * k, this.ctx.currentTime, 0.05);
  }

  // ---- the Sunlance -------------------------------------------------------------------------
  laser(): void { this.gunSide = -this.gunSide; this.play('laser', { vol: 0.5, pan: this.gunSide * 0.14, vary: 0.04, send: 0.1 }); }
  heavy(): void { this.play('heavy', { vol: 0.62, vary: 0.04, send: 0.14 }); }
  charged(): void { this.play('charged', { vol: 0.5, vary: 0 }); }
  blast(): void { this.play('blast', { vol: 0.85, send: 0.3 }); }
  missile(p?: P | null): void { this.play('missile', { vol: p ? 1 : 0.7, p, send: 0.25 }); }
  // 0.25: the new weapons. No new recordings: each is a sound the game already has, played at another pitch (a suggestion).
  darts(): void { this.gunSide = -this.gunSide; this.play('laser', { vol: 0.5, pan: this.gunSide * 0.2, rate: 1.32, vary: 0.04, send: 0.1 }); }
  scatter(): void { this.play('heavy', { vol: 0.6, rate: 1.4, vary: 0.05, send: 0.16 }); this.play('laser', { vol: 0.3, rate: 0.8, vary: 0.05, send: 0.1 }); }
  lance(): void { this.play('heavy', { vol: 0.7, rate: 0.72, vary: 0.03, send: 0.2 }); this.play('laser', { vol: 0.35, rate: 0.6, vary: 0.02, send: 0.15 }); }
  charged2(): void { this.play('charged', { vol: 0.55, rate: 1.5, vary: 0 }); }
  blast2(): void { this.play('blast', { vol: 1, rate: 0.74, send: 0.4 }); }
  torpReady(): void { this.play('lockOn', { vol: 0.5, rate: 1.5, vary: 0, send: 0 }); this.play('lockOn', { vol: 0.5, rate: 1.5, vary: 0, send: 0, delay: 0.12 }); }
  torpedo(): void { this.play('missile', { vol: 0.9, rate: 0.6, send: 0.35 }); }
  railShot(): void { this.play('blast', { vol: 0.8, rate: 1.7, send: 0.3 }); this.play('heavy', { vol: 0.7, rate: 0.5, vary: 0, send: 0.3 }); }
  chainZap(n: number): void { for (let i = 0; i < n; i++) this.play('deflect', { vol: 0.6, rate: 0.8 + i * 0.12, vary: 0.05, delay: i * 0.045, send: 0.2 }); }
  flak(): void { this.play('bombAway', { vol: 0.7, rate: 1.5, send: 0.2 }); }
  flakBurst(p?: P | null): void { this.play('explosion', { vol: 1.2, rate: 1.45, p, vary: 0.05, send: 0.35 }); }
  zap(): void { this.play('deflect', { vol: 0.3, rate: 1.7, vary: 0.1, gap: 0.08 }); }
  order(): void { this.play('lockOn', { vol: 0.4, rate: 0.8, vary: 0, send: 0 }); }
  killTick(): void { this.play('lockTick', { vol: 0.4, rate: 0.6, vary: 0, send: 0, gap: 0.05 }); }
  bombAway(): void { this.play('bombAway', { vol: 0.8, send: 0.25 }); }
  bomb(p?: P | null): void { this.play('bomb', { vol: p ? 1.6 : 1, p, vary: 0.02, send: 0.5 }); }
  boostStart(): void { this.play('boostStart', { vol: 0.7, send: 0.2 }); }
  dodge(dir = 0): void { this.play('roll', { vol: 0.6, pan: dir * 0.35 }); }
  hurt(): void {
    this.play('hurt', { vol: 1, send: 0.1 });
    if (this.ctx) { // the cockpit goes dull for a moment
      const t = this.ctx.currentTime, f = this.muffleF.frequency;
      f.cancelScheduledValues(t); f.setValueAtTime(650, t); f.exponentialRampToValueAtTime(20000 - 18400 * (1 - this.rate) / 0.42, t + 0.5);
      this.hurtUntil = t + 0.5;
    }
  }
  shield(): void { this.play('shield', { vol: 0.7 }); }
  deflect(): void { this.play('deflect', { vol: 0.6, vary: 0.1, gap: 0.04 }); }
  clank(): void { this.play('clank', { vol: 0.7, gap: 0.05 }); }
  deny(): void { this.play('deny', { vol: 0.5, vary: 0 }); }
  lockTick(): void { this.play('lockTick', { vol: 0.35, vary: 0, send: 0 }); }
  lockOn(): void { this.play('lockOn', { vol: 0.5, vary: 0, send: 0 }); }
  pickup(): void { this.play('pickup', { vol: 0.6, vary: 0 }); }
  ring(n: number): void { this.play('bell', { vol: 0.6, rate: 0.75 * Math.pow(1.122, n), vary: 0 }); }
  sweep(): void { this.play('sweep', { vol: 0.5, vary: 0.08, send: 0.3 }); }
  type(): void { this.play('type', { vol: 0.16, vary: 0.12, send: 0, gap: 0.045 }); }
  radio(): void { this.play('radio', { vol: 0.5, vary: 0, send: 0 }); }
  menu(): void { this.play('menu', { vol: 0.5, vary: 0, send: 0 }); }
  select(): void { this.play('select', { vol: 0.44, vary: 0, send: 0.05 }); } // the chime, a little quieter (5 Dec)
  clear(): void { this.play('clear', { vol: 0.6, vary: 0, send: 0.2 }); }
  // The end of a mission has its own short piece; the music of the screen that follows waits for it.
  private stingEnd = 0;
  get stinging(): boolean { return !!this.ctx && this.ctx.currentTime < this.stingEnd; }
  private sting(name: string): void {
    const r = this.recorded && this.bankR.get(name)?.[0];
    if (this.ctx) this.stingEnd = this.ctx.currentTime + (r ? r.duration - 0.6 : 0);
    this.play(name, { vol: 0.7, vary: 0, send: r ? 0 : 0.3 });
  }
  win(): void { this.sting('win'); }
  lose(): void { this.sting('lose'); }
  // Low-armour alarm: call every frame while armour is low.
  alarm(dt: number): void { this.alarmT -= dt; if (this.alarmT <= 0) { this.alarmT = 0.9; this.play('beep', { vol: 0.32, vary: 0, send: 0 }); this.play('beep', { vol: 0.32, rate: 0.75, vary: 0, send: 0, delay: 0.14 }); } }
  stallWarn(dt: number): void { this.alarmT -= dt; if (this.alarmT <= 0) { this.alarmT = 0.35; this.play('buzz', { vol: 0.35, vary: 0, send: 0 }); } }

  // ---- the world ----------------------------------------------------------------------------
  explosion(big = false, p?: P | null): void { this.play(big ? 'bigExplosion' : 'explosion', { vol: big ? 1.5 : 1.25, p, vary: 0.1, send: 0.3, gap: 0.035 }); }
  hit(p?: P | null): void { this.play('hit', { vol: 0.9, p, vary: 0.12, send: 0.1, gap: 0.03 }); }
  impact(p: P): void { this.play('impact', { vol: 0.9, p, vary: 0.15, gap: 0.06 }); }
  enemyLaser(p?: P | null): void { this.play('enemyLaser', { vol: 1.1, p, vary: 0.08, gap: 0.03 }); }
  posture(p?: P | null): void { this.play('posture', { vol: 1.0, p, vary: 0.06, gap: 0.05 }); }
  swoop(p: P): void { this.play('swoop', { vol: 1.5, p, vary: 0.12, gap: 0.12, send: 0.2 }); }
  spiral(p: P): void { this.play('spiral', { vol: 1.3, p, vary: 0.1, gap: 0.2, send: 0.3 }); }
  // Thunder in the dust storm: a crack for a near strike, then the long roll.
  thunder(dist: number, pan = 0): void {
    const k = Math.max(0.3, 1 - dist / 700), late = Math.min(0.5, dist / 900);
    if (dist < 330) this.play('crack', { vol: 0.75 * k, pan, delay: late, send: 0.4 });
    this.play('thunder', { vol: 0.95 * k, pan: pan * 0.6, delay: late + 0.04, send: 0.5, vary: 0.12 });
  }
  // ---- the Scrap-Hauler ---------------------------------------------------------------------
  roar(p?: P | null): void { this.play('roar', { vol: p ? 2.4 : 1, p, vary: 0.06, send: 0.4 }); }
  slam(p?: P | null): void { this.play('slam', { vol: p ? 2.2 : 0.9, p, vary: 0.08, send: 0.35, gap: 0.08 }); }
  step(p?: P | null): void { this.play('slam', { vol: p ? 1.1 : 0.4, rate: 0.72, p, vary: 0.1, send: 0.3, gap: 0.1 }); } // 0.34: a foot of the rig coming down (the arm's slam, lower and quieter)
  crush(p?: P | null): void { this.play('crush', { vol: p ? 1.8 : 0.6, p, vary: 0.15, gap: 0.12 }); }
  servo(p?: P | null): void { this.play('servo', { vol: p ? 1.8 : 0.5, p, vary: 0.05 }); }
  charge(p?: P | null): void { this.play('charge', { vol: p ? 1.7 : 0.5, p, vary: 0.03 }); }
  breath(p?: P | null): void { this.play('breath', { vol: p ? 2.2 : 0.8, p, vary: 0.04, send: 0.3 }); }
  bossWarning(): void { for (let i = 0; i < 3; i++) this.play('klaxon', { vol: 0.5, vary: 0, delay: i * 0.56, send: 0.35 }); }
}
