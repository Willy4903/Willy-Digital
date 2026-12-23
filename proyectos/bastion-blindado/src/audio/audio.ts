/** Sonido y música sintetizados en tiempo real con Web Audio (sin archivos). */

type Wave = OscillatorType;
export type Track = 'menu' | 'batalla' | null;

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

// Composiciones propias, en pasos de corchea (0 = silencio).
const MENU_LEAD = [64, 0, 67, 71, 0, 69, 67, 0, 62, 0, 66, 69, 0, 67, 66, 0, 60, 0, 64, 67, 0, 72, 71, 69, 59, 62, 66, 0, 71, 0, 0, 0];
const MENU_BASS = [40, 40, 52, 40, 38, 38, 50, 38, 36, 36, 48, 36, 35, 35, 47, 35];
const WAR_BASS = [33, 0, 33, 45, 0, 33, 0, 36, 31, 0, 31, 43, 0, 31, 0, 34];

export class Audio {
  music = 0.5;
  sfx = 0.8;
  muted = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noiseBuffer!: AudioBuffer;
  private engine: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private track: Track = null;
  private step = 0;
  private nextNote = 0;
  private timer = 0;

  /** Debe llamarse desde un gesto del usuario (requisito de iOS y Chrome). */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as any).webkitAudioContext;
      if (!Ctor) return;
      const ctx: AudioContext = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.sfxBus = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus.connect(this.master);
      this.master.connect(ctx.destination);
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.apply();
      this.timer = window.setInterval(() => this.schedule(), 90);
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  apply(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.muted ? 0 : 1;
    this.sfxBus.gain.value = this.sfx;
    this.musicBus.gain.value = this.music * 0.6;
  }

  dispose(): void {
    clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  private tone(freq: number, dur: number, wave: Wave, vol: number, opts: { to?: number; at?: number; bus?: GainNode } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = opts.at ?? ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(opts.bus ?? this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, from: number, to: number, type: BiquadFilterType = 'lowpass', at?: number, bus?: GainNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = at ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(bus ?? this.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private seq(notes: number[], gap: number, wave: Wave, vol: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    notes.forEach((n, i) => this.tone(midi(n), gap * 1.6, wave, vol, { at: ctx.currentTime + i * gap }));
  }

  shot(player: boolean): void {
    this.tone(player ? 520 : 300, 0.12, 'square', player ? 0.12 : 0.07, { to: 60 });
    this.noise(0.1, player ? 0.18 : 0.1, 3500, 400);
  }
  explosion(big: boolean): void {
    this.noise(big ? 1 : 0.6, big ? 0.7 : 0.5, 1800, 60);
    this.tone(120, big ? 0.6 : 0.35, 'sine', 0.5, { to: 30 });
  }
  brick(): void {
    this.noise(0.16, 0.35, 1400, 250, 'bandpass');
  }
  steel(): void {
    this.tone(1850, 0.12, 'triangle', 0.16, { to: 1500 });
    this.tone(2760, 0.08, 'triangle', 0.08);
  }
  hit(): void {
    this.noise(0.07, 0.16, 2500, 700);
  }
  spawn(): void {
    this.tone(220, 0.3, 'sine', 0.08, { to: 880 });
  }
  powerAppear(): void {
    this.seq([76, 81, 85, 88], 0.07, 'square', 0.07);
  }
  power(): void {
    this.seq([60, 64, 67, 72, 76], 0.055, 'triangle', 0.2);
  }
  life(): void {
    this.seq([72, 72, 79, 84], 0.11, 'square', 0.09);
  }
  alarm(): void {
    for (let i = 0; i < 4; i++) {
      const at = (this.ctx?.currentTime ?? 0) + i * 0.3;
      this.tone(760, 0.28, 'sawtooth', 0.16, { to: 320, at });
    }
  }
  victory(): void {
    this.seq([67, 71, 74, 79, 0, 76, 79].filter(Boolean), 0.14, 'square', 0.1);
  }
  defeat(): void {
    this.seq([64, 60, 57, 52, 45], 0.22, 'sawtooth', 0.1);
  }
  click(): void {
    this.tone(660, 0.05, 'square', 0.05);
  }

  /** Motor de los vehículos del jugador: null lo apaga. */
  motor(moving: boolean | null): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (moving === null) {
      this.engine?.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      return;
    }
    if (!this.engine) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      gain.gain.value = 0;
      osc.connect(filter).connect(gain).connect(this.sfxBus);
      osc.start();
      this.engine = { osc, gain, filter };
    }
    this.engine.osc.frequency.setTargetAtTime(moving ? 68 : 42, ctx.currentTime, 0.08);
    this.engine.gain.gain.setTargetAtTime(moving ? 0.1 : 0.05, ctx.currentTime, 0.08);
  }

  setTrack(track: Track): void {
    if (track === this.track) return;
    this.track = track;
    this.step = 0;
    this.nextNote = 0;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.track || ctx.state !== 'running' || document.hidden) return;
    const len = this.track === 'menu' ? 0.19 : 0.21;
    if (this.nextNote < ctx.currentTime) this.nextNote = ctx.currentTime + 0.05;
    while (this.nextNote < ctx.currentTime + 0.25) {
      const at = this.nextNote;
      const i = this.step++;
      const bus = this.musicBus;
      if (this.track === 'menu') {
        const lead = MENU_LEAD[i % MENU_LEAD.length];
        if (lead) this.tone(midi(lead), len * 1.6, 'square', 0.09, { at, bus });
        if (i % 2 === 0) this.tone(midi(MENU_BASS[(i / 2) % MENU_BASS.length]), len * 1.8, 'triangle', 0.3, { at, bus });
        if (i % 4 === 2) this.noise(0.09, 0.12, 6000, 2000, 'highpass', at, bus);
        if (i % 8 === 0) this.tone(110, 0.18, 'sine', 0.35, { to: 40, at, bus });
      } else {
        const b = WAR_BASS[i % WAR_BASS.length];
        if (b) this.tone(midi(b), len * 0.9, 'sawtooth', 0.07, { at, bus });
        if (i % 4 === 0) this.tone(100, 0.16, 'sine', 0.3, { to: 38, at, bus });
        if (i % 8 === 4) this.noise(0.12, 0.1, 3000, 600, 'bandpass', at, bus);
      }
      this.nextNote += len;
    }
  }
}
