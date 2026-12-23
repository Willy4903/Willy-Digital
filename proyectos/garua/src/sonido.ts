import type { Suelo } from './final/plano';
import type { IdArma } from './arsenal';

interface P2 { x: number; z: number; y?: number }
interface Indice { bucles: Record<string, number>; musica: Record<string, number>; [tira: string]: any }
const B = import.meta.env.BASE_URL + 'audio/';
/** Acústica de cada lugar: duración de la cola, brillo y cuánto se oye, más el primer rebote. */
const ECO: Record<string, [cola: number, brillo: number, nivel: number, rebote: number]> = { muelle: [1.1, 2600, .10, .17], sala: [.55, 4200, .22, .011], pasillo: [1.15, 3800, .34, .019], servidores: [.75, 3000, .22, .015], hangar: [2.9, 2700, .42, .062] };
/** Mezcla de ambientes por lugar. */
const FONDO: Record<string, Record<string, number>> = { muelle: { lluvia: .85, mar: .75, viento: .5 }, sala: { techo: .42, pasillo: .35 }, pasillo: { techo: .5, pasillo: .7 }, servidores: { servidores: .95, techo: .12 }, hangar: { hangar: .9, techo: .55 } };
/** Archivos con muchos clips cortos; el resto son bucles. */
const TIRAS = ['pasos', 'armas', 'avisos', 'radio'];
const lugarDe = (sala: string) => sala === 'muelle' || sala === 'servidores' || sala === 'hangar' ? sala : ['sur', 'norte', 'oeste'].includes(sala) ? 'pasillo' : 'sala';

/** Audio espacial. Los efectos vienen en tiras (varios clips por archivo) y se cortan al reproducir; ambientes y música son bucles exactos.
 *  Todo pasa por el eco del lugar, y lo que ocurre detrás de un muro llega apagado. */
export class Sonido {
  private ctx?: AudioContext; private sal!: GainNode; private fx!: GainNode; private mus!: GainNode; private amb!: GainNode; private envio!: GainNode; private ecos: { c: ConvolverNode; g: GainNode }[] = []; private turno = 0; private lugar = ''; private ind: Indice | null = null; private tiras = new Map<string, { b: AudioBuffer; d: number }>(); private bucles = new Map<string, { g: GainNode; s: AudioBufferSourceNode }>(); private buf = new Map<string, Promise<AudioBuffer | null>>(); private ultimos = new Map<string, number>(); private o = { x: 0, y: 0, z: 0 };
  private tension = { calma: 0, tension: 0, accion: 0 }; private pausado = false; private vol = { efectos: 1, musica: 1 }; /** Comprueba si un muro tapa la fuente: lo pone el juego. */ visible: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean = () => true;

  /** Safari exige crear o reanudar el audio dentro de un gesto. */
  activar() {
    if (!this.ctx) {
      const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' }) as AudioContext, comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .18;
      const g = (v: number, d: AudioNode) => { const n = c.createGain(); n.gain.value = v; n.connect(d); return n; }; this.sal = g(.9, comp); comp.connect(c.destination); this.fx = g(this.vol.efectos, this.sal); this.amb = g(.42 * this.vol.efectos, this.sal); this.mus = g(.5 * this.vol.musica, this.sal); this.envio = g(1, this.sal); this.envio.disconnect();
      for (let i = 0; i < 2; i++) { const v = c.createConvolver(), q = g(0, this.fx); this.envio.connect(v); v.connect(q); this.ecos.push({ c: v, g: q }); } this.cargar();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().then(() => { if (this.pausado) return; }).catch(() => {}); this.pausado = false;
  }
  private async traer(n: string) { let p = this.buf.get(n); if (!p) this.buf.set(n, p = fetch(B + n + '.mp3').then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.arrayBuffer(); }).then(b => this.decodifica(b, TIRAS.includes(n))).catch(() => { this.buf.delete(n); return null; })); return p; }
  /** Ambientes y música se decodifican a 24 kHz: la mitad de memoria, y casi todo su contenido está por debajo de 12 kHz. */
  private async decodifica(b: ArrayBuffer, fino: boolean) {
    const con = (c: BaseAudioContext, x: ArrayBuffer) => new Promise<AudioBuffer>((ok, no) => { c.decodeAudioData(x, ok, no); }); if (!fino) try { const O = window.OfflineAudioContext ?? (window as any).webkitOfflineAudioContext; return await con(new O(2, 1, 24000), b.slice(0)); } catch { /* sin esa frecuencia: se usa la del equipo */ } return con(this.ctx!, b);
  }
  private async cargar() {
    try { this.ind = await (await fetch(B + 'indice.json')).json(); } catch { setTimeout(() => this.cargar(), 5000); return; }
    // La tira empieza con un pulso a los 50 ms: su posición real dice cuánto retraso agregó el códec
    await Promise.all(TIRAS.map(async n => { const b = await this.traer(n); if (!b) return; const d = b.getChannelData(0); let i = 0; const m = Math.min(d.length, b.sampleRate * .16); let p = 0; for (let k = 0; k < m; k++) p = Math.max(p, Math.abs(d[k])); while (i < m && Math.abs(d[i]) < p * .5) i++; this.tiras.set(n, { b, d: i / b.sampleRate }); })); if (this.menuPide) this.menu(true);
  }
  volumen(efectos: number, musica: number) { this.vol = { efectos, musica }; if (!this.ctx) return; const t = this.ctx.currentTime; this.fx.gain.setTargetAtTime(efectos, t, .05); this.amb.gain.setTargetAtTime(.42 * efectos, t, .05); this.mus.gain.setTargetAtTime(.5 * musica, t, .05); }
  /** Safari calla el audio de una página cuando el iPhone está en silencio, salvo que se declare como reproducción. */
  silencio(suena: boolean) { const s = (navigator as any).audioSession; if (s) try { s.type = suena ? 'playback' : 'ambient'; } catch { /* versión sin este ajuste */ } }
  pausar() { this.pausado = true; this.ctx?.suspend().catch(() => {}); }
  oyente(x: number, y: number, z: number, yaw: number) {
    const l = this.ctx?.listener; this.o.x = x; this.o.y = y; this.o.z = z; if (!l) return; const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; } else { l.setPosition(x, y, z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  }

  /** Reproduce un clip al azar de una tira, sin repetir el último. `p` lo ubica en el espacio. */
  private clip(tira: string, n: string, vol = 1, o: { p?: P2; tono?: number; seco?: boolean; eco?: number; t?: number; dist?: number } = {}) {
    const c = this.ctx, T = this.tiras.get(tira), l = this.ind?.[tira]?.[n] as [number, number][] | undefined; if (!c || c.state !== 'running' || !T || !l) return null; let k = Math.floor(Math.random() * l.length); if (l.length > 1 && k === this.ultimos.get(n)) k = (k + 1) % l.length; this.ultimos.set(n, k);
    const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + (o.t ?? 0); s.buffer = T.b; s.playbackRate.value = (o.tono ?? 1) * (.97 + Math.random() * .06); g.gain.value = vol; s.connect(g); let fin: AudioNode = g;
    if (o.p) {
      const y = o.p.y ?? 1.2, d = Math.hypot(o.p.x - this.o.x, y - this.o.y, o.p.z - this.o.z), tapa = d > 1.5 && !this.visible(this.o.x, this.o.y, this.o.z, o.p.x, y, o.p.z), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(260, (tapa ? 900 : 16000) / (1 + d / (tapa ? 14 : 60))); g.gain.value = vol * (tapa ? .55 : 1);
      const q = c.createPanner(); q.panningModel = d < 22 ? 'HRTF' : 'equalpower'; q.distanceModel = 'inverse'; q.refDistance = o.dist ?? 2.2; q.rolloffFactor = 1.15; if (q.positionX) { q.positionX.value = o.p.x; q.positionY.value = y; q.positionZ.value = o.p.z; } else q.setPosition(o.p.x, y, o.p.z); g.connect(f).connect(q); fin = q;
    }
    fin.connect(this.fx); if (!o.seco) { const e = c.createGain(); e.gain.value = o.eco ?? 1; fin.connect(e).connect(this.envio); s.onended = () => { fin.disconnect(); e.disconnect(); }; } else s.onended = () => fin.disconnect(); const [a, b] = l[k]; s.start(t, T.d + a, b + .02); return s;
  }

  // ---------- Bucles, lugar y música ----------
  private async bucle(n: string, vol: number, a: GainNode, f = 1.2) {
    const c = this.ctx; if (!c) return; let b = this.bucles.get(n); if (!b) { if (vol <= 0) return; const q = { g: c.createGain(), s: null as any as AudioBufferSourceNode }; q.g.gain.value = 0; q.g.connect(a); this.bucles.set(n, b = q); const x = await this.traer(n); if (!x || this.bucles.get(n) !== q) { if (!x) this.bucles.delete(n); return; } const L = this.ind?.bucles?.[n] ?? this.ind?.musica?.[n] ?? x.duration - .4; q.s = c.createBufferSource(); q.s.buffer = x; q.s.loop = true; q.s.loopStart = .12; q.s.loopEnd = .12 + L; q.s.connect(q.g); const cero = this.t0 ??= c.currentTime + .05; q.s.start(c.currentTime, .12 + (this.ind?.musica?.[n] ? (c.currentTime - cero + L * 8) % L : Math.random() * L)); }
    b.g.gain.cancelScheduledValues(c.currentTime); b.g.gain.setTargetAtTime(vol, c.currentTime, f / 3);
  }
  private t0?: number;
  private corta(n: string, f = .6) { const b = this.bucles.get(n), c = this.ctx; if (!b || !c) return; this.bucles.delete(n); b.g.gain.cancelScheduledValues(c.currentTime); b.g.gain.setTargetAtTime(0, c.currentTime, f / 3); setTimeout(() => { try { b.s?.stop(); } catch { /* ya paró */ } b.g.disconnect(); if (!this.bucles.has(n) && !['alarma', 'hackeo'].includes(n)) this.buf.delete(n); }, f * 1000 + 300); }
  /** Cambia el eco y los ambientes al entrar a otra sala. */
  enLugar(sala: string) {
    const c = this.ctx, l = lugarDe(sala); if (!c || !this.ind || l === this.lugar) return; this.lugar = l; const [cola, brillo, nivel, reb] = ECO[l], fs = c.sampleRate, N = Math.ceil(fs * cola), b = c.createBuffer(2, N, fs);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; const a = 1 - Math.exp(-6.283 * brillo / fs); for (let i = 0; i < N; i++) { const t = i / fs; y += ((Math.random() * 2 - 1) * Math.exp(-t * 6.2 / cola) - y) * a; d[i] = y * Math.min(1, t / .004); } for (let r = 1; r < 5; r++) { const i = Math.floor((reb * r * (1 + k * .07)) * fs); if (i < N) d[i] += (r % 2 ? 1 : -1) * .5 / r; } }
    const n = this.ecos[this.turno ^= 1], v = this.ecos[this.turno ^ 1], t = c.currentTime; n.c.buffer = b; n.g.gain.setTargetAtTime(nivel * 1.6, t, .12); v.g.gain.setTargetAtTime(0, t, .12); const F = FONDO[l]; for (const q of ['lluvia', 'mar', 'viento', 'techo', 'pasillo', 'servidores', 'hangar']) if (F[q]) this.bucle(q, F[q], this.amb); else if (this.bucles.has(q)) this.corta(q, 1.4);
  }
  /** Baja un ambiente puntual: los ventiladores al cortar NEREA. */
  atenuar(n: string, v: number) { const b = this.bucles.get(n); if (b && this.ctx) b.g.gain.setTargetAtTime(v, this.ctx.currentTime, .8); }
  private menuPide = false;
  menu(si: boolean) { this.menuPide = si; if (!this.ind) return; if (si) { for (const n of ['calma', 'tension', 'accion', 'lluvia', 'mar', 'viento', 'techo', 'pasillo', 'servidores', 'hangar', 'motor']) this.corta(n, .8); this.lugar = ''; this.bucle('menu', .9, this.mus, 2); this.bucle('lluvia', .35, this.amb, 2); } else this.corta('menu', 1.6); }
  /** Capas de la música según el peligro: 0 a 1 de sospecha y de combate. */
  musica(sospecha: number, combate: number) { const m = this.tension, a = { calma: .75 - combate * .35, tension: Math.max(sospecha, combate * .8), accion: combate }; for (const k of ['calma', 'tension', 'accion'] as const) if (Math.abs(a[k] - m[k]) > .04 || (a[k] > 0 && !this.bucles.has(k))) { m[k] = a[k]; if (this.ind) this.bucle(k, a[k], this.mus, a[k] > m[k] ? .8 : 3); } }

  // ---------- Efectos ----------
  disparo(a: IdArma) { this.clip('armas', a, a === 'vencejo' ? .55 : a === 'tordo' ? .75 : a === 'cernicalo' ? .95 : 1.15, { eco: a === 'vencejo' ? .5 : a === 'cernicalo' ? 1 : 1.5 }); if (a === 'pelicano') this.clip('armas', 'bomba', .6, { t: .16 }); }
  disparoGuardia(p: P2) { this.clip('armas', 'lejos', 1.7, { p: { ...p, y: 1.4 }, eco: 1.6, dist: 5 }); }
  impacto(p: P2, metal = false) { this.clip('armas', metal ? 'metal' : 'concreto', .55, { p }); if (Math.random() < .14) this.clip('armas', 'silba', .3, { p }); }
  casquillo(p: P2) { this.clip('armas', 'casquillo', .22, { p }); }
  carne() { this.clip('armas', 'carne', .4, { seco: true }); } golpe() { this.clip('avisos', 'golpe', .7); setTimeout(() => this.clip('avisos', 'caida', .55), 380); } caida(p: P2) { this.clip('avisos', 'caida', .9, { p: { ...p, y: .3 }, t: .42 }); }
  herido() { this.clip('avisos', 'herido', .75, { seco: true }); }
  paso(v: number, s: Suelo, p?: P2) { this.clip('pasos', s, v * (p ? 1.25 : .62), p ? { p: { ...p, y: .1 }, eco: .8 } : { eco: .7 }); if (!p && Math.random() < .3) this.clip('avisos', 'tela', v * .3, { seco: true }); }
  puerta(p: P2, abre = true) { this.clip('avisos', abre ? 'abre' : 'cierra', .75, { p }); }
  vacio() { this.clip('armas', 'vacio', .5); } recarga(a: IdArma) { if (a !== 'pelicano') this.clip('armas', 'recarga_' + a, .5, { eco: .5 }); } cartucho() { this.clip('armas', 'cartucho', .5, { eco: .5 }); }
  tajo(a: IdArma) { this.clip('armas', a === 'hacha' ? 'tajo_hacha' : 'tajo', a === 'hacha' ? .6 : .45, { eco: .4 }); } filo(a: IdArma) { this.clip('armas', a === 'hacha' ? 'filo_hacha' : 'filo', .85, { eco: .5 }); } filoMuro(p: P2) { this.clip('armas', 'filo_muro', .6, { p }); } visor() { this.clip('armas', 'visor', .45, { seco: true }); } aumento() { this.clip('armas', 'aumento', .5, { seco: true }); }
  cambio(filo?: unknown) { if (filo) this.clip('armas', 'saca', .5, { eco: .4 }); else this.clip('avisos', 'cambio', .4, { eco: .4 }); } recoger() { this.clip('avisos', 'recoger', .5, { eco: .4 }); } tela() { this.clip('avisos', 'tela', .3, { seco: true }); }
  aviso() { this.clip('avisos', 'aviso', .7, { seco: true }); } sospecha() { this.clip('avisos', 'sospecha', .35, { seco: true }); } exito() { this.clip('avisos', 'exito', .5, { seco: true }); } listo() { this.clip('avisos', 'listo', .5, { seco: true }); } toca() { this.clip('avisos', 'toca', .35, { seco: true }); }
  camara(p: P2) { this.clip('avisos', 'camara', .8, { p }); } apagon() { this.clip('avisos', 'apagon', 1.1, { eco: 1.2 }); this.atenuar('servidores', .10); } compuerta(p: P2) { this.clip('avisos', 'compuerta', 1.7, { p: { ...p, y: 5 }, dist: 9, eco: 1.3 }); } lancha() { this.clip('avisos', 'lancha', .9); }
  /** Goteras y crujidos sueltos alrededor del jugador. */
  detalle() { const l = this.lugar; if (l === 'muelle' || !l) return; const a = Math.random() * 6.28, r = 3 + Math.random() * 7, p = { x: this.o.x + Math.cos(a) * r, z: this.o.z + Math.sin(a) * r, y: l === 'hangar' ? 5 : 1 }; if (l === 'servidores') return; this.clip('avisos', l === 'hangar' && Math.random() < .5 ? 'cruje' : 'gotera', .4, { p, eco: 1.6 }); }
  voz(quien: 'guardia' | 'faro', p?: P2) { this.clip('radio', quien, quien === 'faro' ? .24 : .7, p ? { p: { ...p, y: 1.6 } } : { seco: true }); }
  hackeo(si: boolean) { if (si) this.bucle('hackeo', .5, this.fx, .1); else this.corta('hackeo', .1); }
  alarma(on: boolean) { if (on) this.bucle('alarma', .42, this.amb, .2); else this.corta('alarma', .4); }
}
