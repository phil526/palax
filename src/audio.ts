// All sound is synthesised here with Web Audio; no samples are used.
export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private engGain!: GainNode; private engOsc!: OscillatorNode; private engOsc2!: OscillatorNode; private engFilter!: BiquadFilterNode;
  private boostGain!: GainNode; private boostFilter!: BiquadFilterNode;
  private noise!: AudioBuffer;
  volume = 0.7;
  private alarmT = 0;

  // Must be called from a user gesture.
  start(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      const ctx: AudioContext = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(ctx.destination);
      const len = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // engine: two detuned saws through a low-pass
      this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
      this.engFilter = ctx.createBiquadFilter(); this.engFilter.type = 'lowpass'; this.engFilter.frequency.value = 400;
      this.engOsc = ctx.createOscillator(); this.engOsc.type = 'sawtooth'; this.engOsc.frequency.value = 70;
      this.engOsc2 = ctx.createOscillator(); this.engOsc2.type = 'square'; this.engOsc2.frequency.value = 105;
      this.engOsc.connect(this.engFilter); this.engOsc2.connect(this.engFilter); this.engFilter.connect(this.engGain); this.engGain.connect(this.master);
      this.engOsc.start(); this.engOsc2.start();
      // boost: filtered noise
      const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      this.boostFilter = ctx.createBiquadFilter(); this.boostFilter.type = 'bandpass'; this.boostFilter.frequency.value = 900; this.boostFilter.Q.value = 0.7;
      this.boostGain = ctx.createGain(); this.boostGain.gain.value = 0;
      src.connect(this.boostFilter); this.boostFilter.connect(this.boostGain); this.boostGain.connect(this.master); src.start();
    } catch { this.ctx = null; }
  }

  setVolume(v: number): void { this.volume = v; if (this.ctx) this.master.gain.value = v; }

  // Continuous engine and boost layers.
  engine(speed: number, boosting: boolean, active: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const k = Math.max(0, Math.min(1, speed / 280));
    this.engGain.gain.setTargetAtTime(active ? 0.05 + k * 0.05 : 0, t, 0.1);
    this.engOsc.frequency.setTargetAtTime(52 + k * 90, t, 0.08);
    this.engOsc2.frequency.setTargetAtTime(78 + k * 136, t, 0.08);
    this.engFilter.frequency.setTargetAtTime(260 + k * 900, t, 0.1);
    this.boostGain.gain.setTargetAtTime(active && boosting ? 0.2 : active ? k * 0.035 : 0, t, 0.12);
    this.boostFilter.frequency.setTargetAtTime(boosting ? 1500 : 700, t, 0.2);
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  private burst(dur: number, vol: number, f0: number, f1: number, type: BiquadFilterType = 'lowpass', delay = 0): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  laser(): void { this.tone('square', 1250, 320, 0.09, 0.05); }
  enemyLaser(): void { this.tone('sawtooth', 520, 140, 0.12, 0.035); }
  missile(): void { this.burst(0.5, 0.2, 2400, 300, 'bandpass'); this.tone('sawtooth', 180, 60, 0.4, 0.06); }
  lockTick(): void { this.tone('square', 1400, 1400, 0.04, 0.04); }
  lockOn(): void { this.tone('square', 1500, 1500, 0.07, 0.07); this.tone('square', 2100, 2100, 0.12, 0.07, 0.08); }
  charged(): void { this.tone('square', 880, 1760, 0.12, 0.05); this.tone('square', 1760, 1760, 0.1, 0.05, 0.1); }
  blast(): void { this.tone('sawtooth', 1500, 180, 0.35, 0.09); this.burst(0.3, 0.16, 2600, 400, 'bandpass'); }
  heavy(): void { this.tone('square', 900, 200, 0.11, 0.06); this.tone('sawtooth', 450, 120, 0.09, 0.04); }
  ring(n: number): void { const f = 660 * Math.pow(1.122, n); this.tone('square', f, f, 0.08, 0.06); this.tone('square', f * 1.5, f * 1.5, 0.12, 0.06, 0.07); }
  posture(): void { this.tone('square', 520, 780, 0.07, 0.035); }
  shield(): void { this.tone('square', 1400, 1900, 0.06, 0.05); }
  hit(): void { this.tone('triangle', 900, 500, 0.05, 0.07); }
  clank(): void { this.tone('square', 260, 180, 0.06, 0.05); }
  hurt(): void { this.burst(0.25, 0.3, 900, 120); this.tone('sawtooth', 160, 50, 0.25, 0.12); }
  explosion(big = false): void { this.burst(big ? 1.4 : 0.6, big ? 0.6 : 0.35, big ? 900 : 1400, 50); this.tone('sine', big ? 110 : 150, 30, big ? 0.9 : 0.4, 0.3); }
  boostStart(): void { this.burst(0.35, 0.18, 400, 3000, 'bandpass'); }
  dodge(): void { this.burst(0.3, 0.12, 2500, 500, 'bandpass'); }
  pickup(): void { [784, 1047, 1319, 1568].forEach((f, i) => this.tone('square', f, f, 0.09, 0.06, i * 0.06)); }
  bomb(): void { this.tone('sawtooth', 900, 60, 0.9, 0.12); this.burst(0.9, 0.3, 900, 80, 'lowpass'); }
  radio(): void { this.burst(0.12, 0.08, 3000, 1800, 'bandpass'); this.tone('square', 1180, 1180, 0.05, 0.04, 0.05); this.tone('square', 1560, 1560, 0.07, 0.04, 0.12); }
  menu(): void { this.tone('square', 660, 660, 0.04, 0.05); }
  select(): void { this.tone('square', 660, 660, 0.05, 0.06); this.tone('square', 990, 990, 0.08, 0.06, 0.05); }
  clear(): void { [523, 659, 784].forEach((f, i) => this.tone('square', f, f, 0.12, 0.06, i * 0.1)); }
  roar(): void { this.burst(1.4, 0.5, 520, 80); this.tone('sawtooth', 96, 42, 1.3, 0.22); this.tone('square', 61, 36, 1.3, 0.12); this.tone('sawtooth', 143, 60, 0.9, 0.08, 0.05); }
  slam(): void { this.burst(0.55, 0.55, 700, 40); this.tone('sine', 92, 26, 0.55, 0.4); }
  crush(): void { this.burst(0.3, 0.22, 1800, 200, 'bandpass'); this.tone('triangle', 140, 50, 0.2, 0.1); }
  servo(): void { this.tone('sawtooth', 110, 270, 0.7, 0.05); }
  charge(): void { this.tone('sawtooth', 120, 700, 0.7, 0.07); }
  bossWarning(): void { for (let i = 0; i < 3; i++) { this.tone('sawtooth', 300, 600, 0.35, 0.09, i * 0.5); this.tone('sawtooth', 600, 300, 0.15, 0.09, i * 0.5 + 0.35); } }
  win(): void { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.18, 0.07, i * 0.14)); }
  lose(): void { [392, 330, 262, 196].forEach((f, i) => this.tone('sawtooth', f, f * 0.97, 0.3, 0.07, i * 0.22)); }
  // Thunder in the dust storm: a crack for a near strike, then the long roll.
  thunder(dist: number): void {
    const k = Math.max(0.25, 1 - dist / 700), late = Math.min(0.6, dist / 900);
    if (dist < 330) this.burst(0.12, 0.3 * k, 3200, 500, 'bandpass', late);
    this.burst(1.7, 0.42 * k, 420, 40, 'lowpass', late + 0.04); this.tone('sine', 70, 28, 1.3, 0.22 * k, late + 0.04);
  }
  // Low-armour alarm: call every frame while armour is low.
  alarm(dt: number): void { this.alarmT -= dt; if (this.alarmT <= 0) { this.alarmT = 0.9; this.tone('square', 880, 880, 0.1, 0.05); this.tone('square', 660, 660, 0.1, 0.05, 0.14); } }
  stallWarn(dt: number): void { this.alarmT -= dt; if (this.alarmT <= 0) { this.alarmT = 0.35; this.tone('square', 300, 300, 0.12, 0.05); } }
}
