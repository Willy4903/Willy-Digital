/** Las tres armas ficticias del juego y su manejo: munición, cadencia, dispersión y la pose que lee el modelo. */
export type IdArma = 'vencejo' | 'tordo' | 'pelicano';
export interface Ficha { nombre: string; capacidad: number; tope: number; cadencia: number; auto: boolean; perdigones: number; dano: Record<'cabeza' | 'torso' | 'pierna', number>; disp: number; patada: number; ruido: number; recarga: number; zoom: number; sueltos: boolean; cae: number }
export const FICHAS: Record<IdArma, Ficha> = {
  vencejo: { nombre: 'Vencejo 9', capacidad: 12, tope: 60, cadencia: .17, auto: false, perdigones: 1, dano: { cabeza: 100, torso: 34, pierna: 20 }, disp: .006, patada: .011, ruido: 11, recarga: 1.9, zoom: 16, sueltos: false, cae: 60 },
  tordo: { nombre: 'Tordo C', capacidad: 30, tope: 120, cadencia: .085, auto: true, perdigones: 1, dano: { cabeza: 70, torso: 24, pierna: 15 }, disp: .013, patada: .008, ruido: 32, recarga: 2.4, zoom: 14, sueltos: false, cae: 45 },
  pelicano: { nombre: 'Pelícano 12', capacidad: 6, tope: 24, cadencia: .85, auto: false, perdigones: 9, dano: { cabeza: 26, torso: 15, pierna: 9 }, disp: .034, patada: .045, ruido: 40, recarga: .62, zoom: 10, sueltos: true, cae: 16 },
};
export const ORDEN_ARMAS: IdArma[] = ['vencejo', 'tordo', 'pelicano'];

export class Arsenal {
  actual: IdArma = 'vencejo'; readonly tiene = new Set<IdArma>(['vencejo']); readonly carga: Record<IdArma, number> = { vencejo: 12, tordo: 0, pelicano: 0 }; readonly reserva: Record<IdArma, number> = { vencejo: 36, tordo: 0, pelicano: 0 };
  mira = 0; recargando = 0; private enfriar = 0; private retro = 0; private fase = 0; private vx = 0; private vy = 0; private bajada = 0; private suelto = true; /** Cambio de arma: 1 baja la actual, 0 terminó. */ cambio = 0; private siguiente: IdArma | null = null; private seguir = false;
  /** Estado que leen los modelos para posar el arma. */
  readonly pose = { mira: 0, recarga: -1, vacia: false, vx: 0, vy: 0, bajada: 0, fase: 0, paso: 0, cambio: 0, arma: 'vencejo' as IdArma, lapa: 0, bomba: 0 }; lapa = 0; usaLapa = false; private bomba = 0;
  get ficha() { return FICHAS[this.actual]; }
  reiniciar(d?: { actual: IdArma; tiene: IdArma[]; carga: Record<IdArma, number>; reserva: Record<IdArma, number> }) {
    this.tiene.clear(); for (const a of d?.tiene ?? ['vencejo']) this.tiene.add(a as IdArma); this.actual = d?.actual ?? 'vencejo'; Object.assign(this.carga, d?.carga ?? { vencejo: 12, tordo: 0, pelicano: 0 }); Object.assign(this.reserva, d?.reserva ?? { vencejo: 36, tordo: 0, pelicano: 0 });
    this.recargando = this.enfriar = this.retro = this.mira = this.cambio = this.lapa = this.bomba = 0; this.siguiente = null; this.seguir = false; this.usaLapa = false; this.pose.arma = this.actual;
  }
  /** Suma balas; devuelve cuántas entraron. */
  recoge(a: IdArma, n: number) { const q = Math.min(n, FICHAS[a].tope - this.reserva[a]); this.reserva[a] += q; return q; }
  toma(a: IdArma, carga: number) { this.tiene.add(a); this.carga[a] = Math.max(this.carga[a], carga); this.elegir(a); }
  elegir(a: IdArma) { if (a === this.actual || !this.tiene.has(a) || this.siguiente) return false; this.siguiente = a; this.cambio = 1; this.recargando = 0; this.seguir = false; return true; }
  rotar() { const l = ORDEN_ARMAS.filter(a => this.tiene.has(a)); return l.length > 1 && this.elegir(l[(l.indexOf(this.actual) + 1) % l.length]); }

  intentar(gatillo: boolean): 'disparo' | 'vacio' | null {
    const f = this.ficha; if (!gatillo) { this.suelto = true; return null; } if (!f.auto && !this.suelto) return null;
    if (this.enfriar > 0 || this.cambio > 0 || this.lapa > .2) return null; if (this.recargando > 0) { if (f.sueltos && this.carga[this.actual] > 0) { this.recargando = 0; this.seguir = false; this.enfriar = .15; } return null; }
    if (this.carga[this.actual] === 0) { this.enfriar = 0.3; this.suelto = false; return 'vacio'; }
    this.carga[this.actual]--; this.enfriar = f.cadencia; this.suelto = false; this.retro = Math.min(1.6, this.retro + (f.auto ? .55 : 1)); if (this.actual === 'pelicano') this.bomba = 1; return 'disparo';
  }
  recargar(): boolean { const a = this.actual, f = this.ficha; if (this.recargando > 0 || this.cambio > 0 || this.carga[a] >= f.capacidad || this.reserva[a] === 0) return false; this.recargando = f.recarga; this.seguir = f.sueltos; return true; }
  dispersion(vel: number, agachado: boolean) { const f = this.ficha; return (f.disp + vel * 0.0022 + this.retro * (f.auto ? .009 : .006)) * (agachado ? 0.7 : 1) * (1 - this.mira * (f.perdigones > 1 ? .35 : 0.82)); }
  /** Devuelve true cuando entra un cartucho suelto, para que suene. */
  actualizar(dt: number, apuntar: boolean, vel: number, giroX: number, giroY: number, bajar: boolean): boolean {
    this.enfriar -= dt; let entro = false; const a = this.actual, f = this.ficha;
    if (this.cambio > 0) { this.cambio = Math.max(0, this.cambio - dt * 3.4); if (this.siguiente && this.cambio <= .5) { this.actual = this.siguiente; this.siguiente = null; } }
    if (this.recargando > 0 && (this.recargando -= dt) <= 0) {
      const n = f.sueltos ? Math.min(1, this.reserva[a]) : Math.min(f.capacidad - this.carga[a], this.reserva[a]); this.carga[a] += n; this.reserva[a] -= n; entro = f.sueltos; if (this.seguir && this.carga[a] < f.capacidad && this.reserva[a] > 0) this.recargando = f.recarga; else this.seguir = false;
    }
    const k = (v: number) => 1 - Math.exp(-v * dt); this.lapa += (+this.usaLapa - this.lapa) * k(9); this.bomba = Math.max(0, this.bomba - dt / .62);
    this.mira += (+(apuntar && this.recargando <= 0 && !bajar && this.cambio <= 0 && !this.usaLapa) - this.mira) * k(14); this.bajada += (+bajar - this.bajada) * k(10); this.retro += -this.retro * k(f.auto ? 9 : 13);
    this.vx += (Math.max(-0.05, Math.min(0.05, giroX)) - this.vx) * k(12); this.vy += (Math.max(-0.05, Math.min(0.05, giroY)) - this.vy) * k(12); this.fase += dt * (vel > 0.2 ? 5 + vel * 1.5 : 1.4);
    const P = this.pose; P.mira = this.mira; P.recarga = this.recargando > 0 ? 1 - this.recargando / f.recarga : -1; P.vacia = this.carga[this.actual] === 0; P.vx = this.vx; P.vy = this.vy; P.bajada = this.bajada; P.fase = this.fase; P.paso = (vel > 0.2 ? 0.0035 * vel / 3.6 : 0.0012) * (1 - this.mira * 0.85); P.cambio = this.cambio > .5 ? (1 - this.cambio) * 2 : this.cambio * 2; P.arma = this.actual; P.lapa = this.lapa; P.bomba = this.bomba; return entro;
  }
  guarda() { return { actual: this.siguiente ?? this.actual, tiene: [...this.tiene], carga: { ...this.carga }, reserva: { ...this.reserva } }; }
}
