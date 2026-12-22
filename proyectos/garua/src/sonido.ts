/** Efectos provisionales sintetizados. La fase 4 los reemplaza por muestras, eco y música. */
export class Sonido {
  private ctx?: AudioContext; private sal!: GainNode; private ruido!: AudioBuffer;
  private sirena?: { o: OscillatorNode; g: GainNode };

  /** Safari exige crear o reanudar el audio dentro de un gesto. */
  activar() {
    if (!this.ctx) {
      const C = window.AudioContext ?? (window as any).webkitAudioContext;
      if (!C) return;
      this.ctx = new C() as AudioContext;
      const comp = this.ctx.createDynamicsCompressor();
      this.sal = this.ctx.createGain(); this.sal.gain.value = 0.7; this.sal.connect(comp).connect(this.ctx.destination);
      this.ruido = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  pausar() { this.ctx?.suspend().catch(() => {}); }
  oyente(x: number, y: number, z: number, yaw: number) {
    const l = this.ctx?.listener; if (!l) return;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; }
    else { l.setPosition(x, y, z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  }
  private salida(pos?: { x: number; y?: number; z: number }): AudioNode {
    if (!pos) return this.sal;
    const p = this.ctx!.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.rolloffFactor = 1.3;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1.2; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y ?? 1.2, pos.z);
    p.connect(this.sal); return p;
  }
  private golpe(vol: number, dur: number, tipo: BiquadFilterType, f0: number, f1: number, pos?: { x: number; y?: number; z: number }) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.ruido; f.type = tipo; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.salida(pos)); s.start(t, Math.random() * 0.5, dur);
  }
  private tono(vol: number, dur: number, f0: number, f1: number, tipo: OscillatorType = 'sine', pos?: { x: number; z: number }) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.salida(pos)); o.start(t); o.stop(t + dur);
  }
  disparo() { this.golpe(0.7, 0.13, 'lowpass', 3800, 500); this.tono(0.5, 0.09, 190, 55); }
  disparoGuardia(p: { x: number; z: number }) { this.golpe(1.4, 0.24, 'lowpass', 6500, 350, p); }
  impacto(p: { x: number; y: number; z: number }) { this.golpe(0.5, 0.07, 'bandpass', 2600, 900, p); }
  casquillo(p: { x: number; y: number; z: number }) { this.tono(0.10, 0.12, 5200 + Math.random() * 900, 4300, 'triangle', p); setTimeout(() => this.tono(0.05, 0.07, 5600 + Math.random() * 900, 4700, 'triangle', p), 110); }
  carne() { this.tono(0.35, 0.08, 1300, 700, 'triangle'); }
  herido() { this.golpe(0.6, 0.2, 'lowpass', 700, 120); }
  paso(vol: number, metal: boolean, p?: { x: number; z: number }) { this.golpe(vol, 0.09, 'bandpass', metal ? 900 : 380, metal ? 420 : 130, p && { ...p, y: 0 }); }
  puerta(p: { x: number; z: number }) { this.golpe(0.5, 0.45, 'bandpass', 500, 1100, p); }
  vacio() { this.tono(0.2, 0.04, 1800, 900, 'square'); }
  recarga() { this.golpe(0.4, 0.05, 'bandpass', 2300, 1500); setTimeout(() => this.golpe(0.5, 0.06, 'bandpass', 1700, 1000), 900); }
  aviso() { this.tono(0.25, 0.5, 330, 660, 'triangle'); }
  exito() { this.tono(0.2, 0.18, 660, 660); setTimeout(() => this.tono(0.2, 0.35, 990, 990), 140); }
  alarma(on: boolean) {
    const c = this.ctx;
    if (on && !this.sirena && c) {
      const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 520; l.frequency.value = 0.8; lg.gain.value = 130; g.gain.value = 0.05;
      l.connect(lg).connect(o.frequency); o.connect(g).connect(this.sal); o.start(); l.start();
      this.sirena = { o, g };
    } else if (!on && this.sirena) { this.sirena.o.stop(); this.sirena.g.disconnect(); this.sirena = undefined; }
  }
}
