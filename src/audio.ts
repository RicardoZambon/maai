/** All sound is made here with oscillators and noise. There are no sound files. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private wind: GainNode | null = null;
  on = true;

  /** Browsers only allow sound after the first key or touch. */
  wake(): void {
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return; }
      const c = this.ctx;
      this.out = c.createGain();
      this.out.gain.value = this.on ? 0.8 : 0;
      const limit = c.createDynamicsCompressor();
      this.out.connect(limit).connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // Quiet wind that never stops.
      const s = c.createBufferSource(), f = c.createBiquadFilter(), lfo = c.createOscillator(), depth = c.createGain();
      this.wind = c.createGain();
      s.buffer = this.noise; s.loop = true;
      f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7;
      lfo.frequency.value = 0.09; depth.gain.value = 190;
      lfo.connect(depth).connect(f.frequency);
      this.wind.gain.value = 0.025;
      s.connect(f).connect(this.wind).connect(this.out);
      s.start(); lfo.start();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  set(on: boolean): void {
    this.on = on;
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }
  pause(p: boolean): void { if (this.ctx) void (p ? this.ctx.suspend() : this.ctx.resume()); }
  weather(k: number): void { if (this.ctx && this.wind) this.wind.gain.setTargetAtTime(k, this.ctx.currentTime, 0.8); }

  private hiss(dur: number, vol: number, f0: number, f1: number, q = 1, type: BiquadFilterType = 'bandpass', attack = 0.01, delay = 0, pan = 0): void {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.noise; f.type = type; f.Q.value = q; p.pan.value = pan;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(p).connect(this.out!);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  private tone(freq: number, dur: number, vol: number, o: { type?: OscillatorType; to?: number; attack?: number; delay?: number; pan?: number } = {}): void {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = c.currentTime + (o.delay ?? 0), s = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    s.type = o.type ?? 'sine'; p.pan.value = o.pan ?? 0;
    s.frequency.setValueAtTime(freq, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (o.attack ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(g).connect(p).connect(this.out!);
    s.start(t); s.stop(t + dur + 0.05);
  }

  step(pan: number): void { this.hiss(0.13, 0.1, 700, 260, 0.8, 'bandpass', 0.02, 0, pan); }
  guard(pan: number): void { this.hiss(0.1, 0.07, 1800, 3200, 2, 'bandpass', 0.02, 0, pan); }
  /** Breath and cloth: the warning before a cut. The pitch tells the guard. */
  windup(pan: number, pitch: number): void { this.hiss(0.24, 0.12, 380 * pitch, 900 * pitch, 2.2, 'bandpass', 0.16, 0, pan); }
  swing(pan: number): void { this.hiss(0.2, 0.42, 900, 4200, 1.1, 'bandpass', 0.07, 0, pan); }
  parryTry(pan: number): void { this.hiss(0.08, 0.1, 1400, 700, 1, 'bandpass', 0.01, 0, pan); }
  clean(): void {
    [2093, 3170, 4478, 5990, 7630].forEach((f, i) => this.tone(f, 1.1 - i * 0.16, 0.16 / (i + 1), { delay: 0.001 * i }));
    this.hiss(0.06, 0.4, 5200, 3000, 0.7, 'highpass', 0.002);
  }
  /** A feint that worked: two dry wooden taps. */
  drawn(pan: number): void { this.tone(740, 0.09, 0.2, { type: 'triangle', to: 600, pan }); this.tone(990, 0.12, 0.2, { type: 'triangle', to: 820, delay: 0.09, pan }); }
  rough(): void {
    [410, 655, 1180, 1710].forEach((f, i) => this.tone(f, 0.2, 0.15 / (i + 1), { type: 'triangle' }));
    this.hiss(0.09, 0.35, 1800, 700, 0.8, 'bandpass', 0.002);
  }
  hit(): void {
    this.hiss(0.32, 0.55, 5200, 300, 0.7, 'bandpass', 0.004);
    this.tone(118, 0.5, 0.55, { to: 42 });
  }
  drum(vol = 0.7, delay = 0): void {
    this.tone(96, 0.75, vol, { to: 50, delay });
    this.hiss(0.05, vol * 0.3, 800, 200, 0.6, 'lowpass', 0.002, delay);
  }
  /** A breathy flute. */
  flute(notes: [number, number][], delay = 0): void {
    let at = delay;
    for (const [f, d] of notes) {
      this.tone(f, d * 1.15, 0.1, { attack: 0.12, delay: at, to: f * 0.985 });
      this.tone(f * 2, d, 0.022, { attack: 0.16, delay: at });
      this.hiss(d, 0.035, f * 2, f * 2.1, 6, 'bandpass', 0.1, at);
      at += d * 0.82;
    }
  }
  win(): void { this.flute([[587, 0.7], [698, 0.5], [784, 0.5], [880, 1.6]], 0.25); }
  lose(): void { this.flute([[587, 0.8], [523, 0.6], [440, 1.7]], 0.3); }
  tick(): void { this.hiss(0.05, 0.12, 2200, 1200, 2, 'bandpass', 0.004); }
}
