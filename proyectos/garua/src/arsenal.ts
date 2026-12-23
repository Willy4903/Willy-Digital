/** Las armas ficticias del juego y su manejo: munición, cadencia, dispersión, tajos, visor y la pose que lee el modelo. */
export type IdArma = 'vencejo' | 'tordo' | 'pelicano' | 'cernicalo' | 'colibri' | 'hacha';
/** `toca` es el momento del tajo en que la hoja llega al blanco, y `dura` cuánto tarda entero. */
export interface Blanca { alcance: number; dura: number; toca: number }
export interface Ficha {
  nombre: string; /** Número de tecla y sitio en la barra. */ ranura: number; /** Para qué conviene: lo muestra el manual. */ uso: string; capacidad: number; tope: number; cadencia: number; auto: boolean; perdigones: number; dano: Record<'cabeza' | 'torso' | 'pierna', number>; disp: number; patada: number; /** Radio en metros al que la oyen los guardias. */ ruido: number; recarga: number; zoom: number; sueltos: boolean; cae: number;
  /** Cuánto deja correr: 1 es lo normal. */ paso: number; blanca?: Blanca; /** Aumentos del visor de francotirador. */ visor?: number[]; /** Parte del retroceso que se recupera sola. */ vuelve?: number;
}
const FILO = { capacidad: 0, tope: 0, auto: true, perdigones: 0, disp: 0, patada: 0, recarga: 1, zoom: 0, sueltos: false, cae: 1 };
export const FICHAS: Record<IdArma, Ficha> = {
  vencejo: { nombre: 'Vencejo 9', ranura: 1, uso: 'Pistola con silenciador. La oyen a pocos metros: es la de ir en sigilo.', capacidad: 12, tope: 60, cadencia: .17, auto: false, perdigones: 1, dano: { cabeza: 100, torso: 34, pierna: 20 }, disp: .006, patada: .011, ruido: 11, recarga: 1.9, zoom: 16, sueltos: false, cae: 60, paso: 1 },
  tordo: { nombre: 'Tordo C', ranura: 2, uso: 'Subfusil de los guardias, para tiroteos. Apunta y dispara en ráfagas cortas.', capacidad: 30, tope: 120, cadencia: .085, auto: true, perdigones: 1, dano: { cabeza: 70, torso: 24, pierna: 15 }, disp: .013, patada: .008, ruido: 32, recarga: 2.4, zoom: 14, sueltos: false, cae: 45, paso: .97 },
  pelicano: { nombre: 'Pelícano 12', ranura: 3, uso: 'Escopeta. Demoledora a menos de ocho metros, inútil de lejos y muy ruidosa.', capacidad: 6, tope: 24, cadencia: .85, auto: false, perdigones: 9, dano: { cabeza: 26, torso: 15, pierna: 9 }, disp: .034, patada: .045, ruido: 40, recarga: .62, zoom: 10, sueltos: true, cae: 16, paso: .95 },
  cernicalo: { nombre: 'Cernícalo 7', ranura: 4, uso: 'Fusil con visor de 4 y 8 aumentos. Un tiro al torso basta. Tiene pocas balas: resérvalo para lo lejano.', capacidad: 5, tope: 20, cadencia: .95, auto: false, perdigones: 1, dano: { cabeza: 320, torso: 125, pierna: 62 }, disp: .040, patada: .034, ruido: 24, recarga: 2.65, zoom: 6, sueltos: false, cae: 400, paso: .92, visor: [4, 8], vuelve: .78 },
  colibri: { ...FILO, nombre: 'Colibrí', ranura: 5, uso: 'Cuchillo. Silencioso y sin munición: por la espalda derriba de un tajo.', cadencia: .44, dano: { cabeza: 80, torso: 58, pierna: 44 }, ruido: 2.5, paso: 1.06, blanca: { alcance: 1.85, dura: .40, toca: .34 } },
  hacha: { ...FILO, nombre: 'Hachuela', ranura: 5, uso: 'Hacha de emergencia. Más lenta que el cuchillo, pero casi siempre basta un golpe.', cadencia: .80, dano: { cabeza: 160, torso: 105, pierna: 74 }, ruido: 6, paso: 1, blanca: { alcance: 2.05, dura: .72, toca: .42 } },
};
export const ORDEN_ARMAS: IdArma[] = ['vencejo', 'tordo', 'pelicano', 'cernicalo', 'colibri', 'hacha'];
/** Con qué entra Zarcillo: pistola, fusil con visor y cuchillo. */
const INICIALES: IdArma[] = ['vencejo', 'cernicalo', 'colibri'];
const cuenta = (o: Partial<Record<IdArma, number>> = {}): Record<IdArma, number> => ({ vencejo: 0, tordo: 0, pelicano: 0, cernicalo: 0, colibri: 0, hacha: 0, ...o });
export interface Guardado { actual: IdArma; tiene: IdArma[]; carga: Partial<Record<IdArma, number>>; reserva: Partial<Record<IdArma, number>> }
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Arsenal {
  actual: IdArma = 'vencejo'; readonly tiene = new Set<IdArma>(INICIALES); readonly carga = cuenta(); readonly reserva = cuenta();
  mira = 0; recargando = 0; private enfriar = 0; private retro = 0; private fase = 0; private vx = 0; private vy = 0; private bajada = 0; private suelto = true; /** Cambio de arma: 1 baja la actual, 0 terminó. */ cambio = 0; private siguiente: IdArma | null = null; private previa: IdArma = 'colibri'; private seguir = false;
  /** Avance del tajo en segundos, o -1 si no hay. `tipo`: 0 y 1 se alternan, 2 es la estocada fuerte. */ private tTajo = -1; private tipo = 0; private vuelta = 0; private tRapido = -1; /** Arma blanca que acaba de llegar al blanco: el juego la atiende y la borra. */ pega: { arma: IdArma; fuerte: boolean } | null = null;
  /** Aumento elegido y el que se ve en este momento. */ nivel = 0; private aum = 4;
  /** Estado que leen los modelos para posar el arma. */
  readonly pose = { mira: 0, recarga: -1, vacia: false, vx: 0, vy: 0, bajada: 0, fase: 0, paso: 0, cambio: 0, arma: 'vencejo' as IdArma, lapa: 0, bomba: 0, tajo: -1, tipo: 0, rapido: -1, lente: 0 }; lapa = 0; usaLapa = false; private bomba = 0;
  /** El juego dice qué modelos ya están en memoria: lo que no llegó todavía no se puede sacar. */
  lista: (a: IdArma) => boolean = () => true;
  get ficha() { return FICHAS[this.actual]; }
  /** La que el jugador ve marcada: la que está sacando, si está cambiando. */
  get elegida() { return this.siguiente ?? this.actual; }
  get balas() { return this.carga[this.actual] + this.reserva[this.actual]; }
  /** Cuánto cubre la imagen el visor, de 0 a 1. */
  get lente() { return this.ficha.visor ? suave(.70, .94, this.mira) : 0; }
  get aumento() { return this.ficha.visor?.[this.nivel] ?? 1; }
  reiniciar(d?: Guardado, dif = 1) {
    this.tiene.clear(); for (const a of d?.tiene ?? INICIALES) if (FICHAS[a]) this.tiene.add(a); this.actual = d && FICHAS[d.actual] ? d.actual : 'vencejo';
    Object.assign(this.carga, cuenta({ vencejo: 12, cernicalo: 5 }), d?.carga); Object.assign(this.reserva, cuenta({ vencejo: [60, 36, 24][dif], cernicalo: [10, 5, 5][dif] }), d?.reserva);
    // Las partidas guardadas antes de que existieran el fusil y el cuchillo también los reciben
    if (d && d.carga.cernicalo === undefined) { this.tiene.add('cernicalo'); this.tiene.add('colibri'); }
    this.recargando = this.enfriar = this.retro = this.mira = this.cambio = this.lapa = this.bomba = this.nivel = this.vuelta = 0; this.aum = 4; this.tTajo = this.tRapido = -1; this.siguiente = this.pega = null; this.previa = 'colibri'; this.seguir = false; this.usaLapa = false; this.pose.arma = this.actual;
  }
  /** Suma balas; devuelve cuántas entraron. */
  recoge(a: IdArma, n: number) { const q = Math.max(0, Math.min(n, FICHAS[a].tope - this.reserva[a])); this.reserva[a] += q; return q; }
  toma(a: IdArma, carga: number) { this.tiene.add(a); this.carga[a] = Math.max(this.carga[a], carga); this.elegir(a); }
  puede(a: IdArma) { return this.tiene.has(a) && this.lista(a); }
  /** Saca un arma. Mientras baja la anterior todavía se puede cambiar de idea. */
  elegir(a: IdArma) {
    if (a === this.elegida || !this.puede(a) || this.tRapido >= 0) return false; this.tTajo = -1; if (this.siguiente && this.cambio > .5) { this.siguiente = a; return true; }
    this.previa = this.actual; this.siguiente = a; this.cambio = 1; this.recargando = 0; this.seguir = false; return true;
  }
  rotar(d = 1) { const l = ORDEN_ARMAS.filter(a => this.puede(a)); return l.length > 1 && this.elegir(l[(l.indexOf(this.elegida) + d + l.length) % l.length]); }
  ultima() { return this.puede(this.previa) ? this.elegir(this.previa) : this.rotar(); }
  /** Por número. En la ranura de armas blancas, volver a pulsar pasa a la otra. */
  ranura(n: number) { const l = ORDEN_ARMAS.filter(a => FICHAS[a].ranura === n && this.puede(a)); if (!l.length) return false; const i = l.indexOf(this.elegida); return this.elegir(l[i < 0 ? 0 : (i + 1) % l.length]); }
  /** Con qué seguir cuando se acaban las balas: otra arma cargada o, si ninguna tiene, la hoja. */
  mejor(): IdArma { for (const a of ['tordo', 'vencejo', 'pelicano', 'cernicalo'] as IdArma[]) if (a !== this.actual && this.puede(a) && this.carga[a] + this.reserva[a] > 0) return a; return this.puede('hacha') ? 'hacha' : 'colibri'; }

  intentar(gatillo: boolean): 'disparo' | 'vacio' | 'tajo' | null {
    const f = this.ficha; if (!gatillo) { this.suelto = true; return null; } if (!f.auto && !this.suelto) return null; if (this.tRapido >= 0) return null; if (f.blanca) return this.tajo(false) ? 'tajo' : null;
    if (this.enfriar > 0 || this.cambio > 0 || this.lapa > .2) return null; if (this.recargando > 0) { if (f.sueltos && this.carga[this.actual] > 0) { this.recargando = 0; this.seguir = false; this.enfriar = .15; } return null; }
    if (this.carga[this.actual] === 0) { this.enfriar = 0.3; this.suelto = false; return 'vacio'; }
    this.carga[this.actual]--; this.enfriar = f.cadencia; this.suelto = false; this.retro = Math.min(1.6, this.retro + (f.auto ? .55 : 1)); if (this.actual === 'pelicano') this.bomba = 1; if (f.vuelve) this.vuelta += f.patada * f.vuelve; return 'disparo';
  }
  /** Da un tajo con el arma blanca que se lleva en la mano. */
  tajo(fuerte: boolean) { const b = this.ficha.blanca; if (!b || this.enfriar > 0 || this.cambio > 0 || this.lapa > .2) return false; this.tTajo = 0; this.tipo = fuerte ? 2 : this.tipo === 0 ? 1 : 0; this.enfriar = this.ficha.cadencia * (fuerte ? 1.75 : 1); return true; }
  /** Cuchillada con la mano izquierda, sin soltar el arma de fuego. */
  golpear() { if (this.ficha.blanca) return this.tajo(false); if (this.tRapido >= 0 || this.cambio > 0 || this.lapa > .2 || !this.puede('colibri')) return false; this.recargando = 0; this.seguir = false; this.tRapido = 0; return true; }
  get ocupada() { return this.tRapido >= 0 || this.tTajo >= 0; }
  recargar(): boolean { const a = this.actual, f = this.ficha; if (f.blanca || this.tRapido >= 0 || this.recargando > 0 || this.cambio > 0 || this.carga[a] >= f.capacidad || this.reserva[a] === 0) return false; this.recargando = f.recarga; this.seguir = f.sueltos; return true; }
  dispersion(vel: number, agachado: boolean) { const f = this.ficha; if (f.blanca) return .004; return (f.disp + vel * 0.0022 + this.retro * (f.auto ? .009 : .006)) * (agachado ? 0.7 : 1) * (f.visor ? 1 - .985 * this.lente : 1 - this.mira * (f.perdigones > 1 ? .35 : 0.82)); }
  /** Ángulo de visión de la cámara según la mira y el visor. */
  fov(base: number) { const f = this.ficha; return f.visor && this.lente > .5 ? 2 * Math.atan(Math.tan(base * Math.PI / 360) / this.aum) * 180 / Math.PI : base - this.mira * f.zoom; }
  /** Lo que la vista debe bajar en este paso para recuperarse del retroceso. */
  recupera(dt: number) { const d = this.vuelta * (1 - Math.exp(-5.5 * dt)); this.vuelta -= d; return d; }
  /** Devuelve true cuando entra un cartucho suelto, para que suene. */
  actualizar(dt: number, apuntar: boolean, vel: number, giroX: number, giroY: number, bajar: boolean): boolean {
    this.enfriar -= dt; let entro = false; const a = this.actual, f = this.ficha;
    if (this.cambio > 0) { this.cambio = Math.max(0, this.cambio - dt * 3.4); if (this.siguiente && this.cambio <= .5) { this.actual = this.siguiente; this.siguiente = null; this.mira = 0; } }
    if (this.recargando > 0 && (this.recargando -= dt) <= 0) {
      const n = f.sueltos ? Math.min(1, this.reserva[a]) : Math.min(f.capacidad - this.carga[a], this.reserva[a]); this.carga[a] += n; this.reserva[a] -= n; entro = f.sueltos; if (this.seguir && this.carga[a] < f.capacidad && this.reserva[a] > 0) this.recargando = f.recarga; else this.seguir = false;
    }
    if (this.tTajo >= 0) { const b = f.blanca!, k = this.tipo === 2 ? 1.45 : 1, t = this.tTajo; this.tTajo += dt; if (t < b.dura * b.toca * k && this.tTajo >= b.dura * b.toca * k) this.pega = { arma: this.actual, fuerte: this.tipo === 2 }; if (this.tTajo >= b.dura * k) this.tTajo = -1; }
    if (this.tRapido >= 0) { const t = this.tRapido; this.tRapido += dt; if (t < .19 && this.tRapido >= .19) this.pega = { arma: 'colibri', fuerte: false }; if (this.tRapido >= .56) this.tRapido = -1; }
    const k = (v: number) => 1 - Math.exp(-v * dt); this.lapa += (+this.usaLapa - this.lapa) * k(9); this.bomba = Math.max(0, this.bomba - dt / .62); this.aum += (this.aumento - this.aum) * k(16);
    this.mira += (+(apuntar && !f.blanca && this.recargando <= 0 && !bajar && this.cambio <= 0 && !this.usaLapa && this.tRapido < 0) - this.mira) * k(f.visor ? 11 : 14); this.bajada += (+bajar - this.bajada) * k(10); this.retro += -this.retro * k(f.auto ? 9 : 13);
    this.vx += (Math.max(-0.05, Math.min(0.05, giroX)) - this.vx) * k(12); this.vy += (Math.max(-0.05, Math.min(0.05, giroY)) - this.vy) * k(12); this.fase += dt * (vel > 0.2 ? 5 + vel * 1.5 : 1.4);
    const P = this.pose, b = this.ficha.blanca; P.mira = this.mira; P.recarga = this.recargando > 0 ? 1 - this.recargando / f.recarga : -1; P.vacia = !b && this.carga[this.actual] === 0; P.vx = this.vx; P.vy = this.vy; P.bajada = this.bajada; P.fase = this.fase; P.paso = (vel > 0.2 ? 0.0035 * vel / 3.6 : 0.0012) * (1 - this.mira * 0.85); P.cambio = this.cambio > .5 ? (1 - this.cambio) * 2 : this.cambio * 2; P.arma = this.actual; P.lapa = this.lapa; P.bomba = this.bomba;
    P.tajo = this.tTajo >= 0 && b ? this.tTajo / (b.dura * (this.tipo === 2 ? 1.45 : 1)) : -1; P.tipo = this.tipo; P.rapido = this.tRapido >= 0 ? this.tRapido / .56 : -1; P.lente = this.lente; return entro;
  }
  guarda(): Guardado { return { actual: this.elegida, tiene: [...this.tiene], carga: { ...this.carga }, reserva: { ...this.reserva } }; }
}
