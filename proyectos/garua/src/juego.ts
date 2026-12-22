import * as THREE from 'three';
import { ajustes, guardarPartida, type Partida } from './ajustes';
import { Guardia, angulo, type Contexto } from './guardia';
import type { CamaraVig } from './camara';
import type { Entrada } from './entrada';
import type { Sonido } from './sonido';
import { Jugador } from './jugador';
import { Arsenal, FICHAS, type IdArma } from './arsenal';
import { Mision, OBJETIVOS, type IdObjetivo, type Objetivo } from './mision';
import type { Escena } from './final/escena';
import { GUARDIAS, INICIO, MUNICION, PASO, REFUERZOS, suelo, zonaDe, type Zona } from './final/plano';
import type { Punto } from './nav';

export interface Accion { nombre: string; dura: number; lapa?: boolean; hacer(): void }
interface Blanco { dYaw: number; dPitch: number; ang: number; d: number }
const SIGUIENTE: Record<Zona, Zona | null> = { muelle: 'base', base: 'servidores', servidores: 'hangar', hangar: null };
const HORA: Record<Zona, string> = { muelle: '01:52 h', base: '01:58 h', servidores: '02:09 h', hangar: '02:17 h' };
const NOMBRE_ZONA: Record<Zona, string> = { muelle: 'Muelle', base: 'Estación Bajamar', servidores: 'Sala de servidores', hangar: 'Hangar' };

/** Reglas de la partida: une jugador, guardias, cámaras, puertas, objetivos y el paso de una zona a otra. No toca la pantalla. */
export class Juego {
  readonly jugador = new Jugador(); readonly arma = new Arsenal(); readonly mision = new Mision(); zona: Zona = 'muelle'; guardias: Guardia[] = []; alarma = 0; private caidos = new Set<string>(); private saqueados = new Set<Guardia>(); private tomadas = new Set<string>();
  avanceUso = 0; accion: Accion | null = null; asistido = false; tAcierto = 0; tDano = 0; dirDano = 0; radioTexto = ''; tRadio = 0; aviso = ''; tAviso = 0; latido = 0; fin: '' | 'muerte' | 'zarpando' = ''; tZarpar = 0; compuerta = 0; apuntada: CamaraVig | null = null;
  private refuerzos = 0; private tRefuerzo = 0; private nRef = 0; private cargando: Zona | null = null; private libre = true; private noEsta = new Set<Zona>(); private frente = new THREE.Vector3(); fallo: string | null = null;
  constructor(readonly esc: Escena, private entrada: Entrada, private sonido: Sonido, private camara: THREE.PerspectiveCamera) {}

  readonly ctx: Contexto = ((yo: Juego) => ({
    jugador: yo.jugador, get mundo() { return yo.esc.mundo; }, get nav() { return yo.esc.nav; }, get paneles() { return yo.esc.paneles; }, get guardias() { return yo.guardias; }, get temple() { return yo.mision.reglas.temple; }, get alarmaActiva() { return yo.alarma > 0; },
    activarAlarma: () => yo.sonarAlarma(), detectado: () => { yo.mision.detecciones++; yo.sonido.aviso(); }, permiso: () => { const r = yo.libre; yo.libre = false; return r; },
    decir: (g: Guardia, t: string) => { if (g.calla || Math.hypot(g.p.x - yo.jugador.p.x, g.p.z - yo.jugador.p.z) > 24) return; g.habla(2.5); yo.radio('Guardia: ' + t, 2.6); yo.sonido.voz('guardia', g.p); },
    paso: (g: Guardia) => { if (Math.hypot(g.p.x - yo.jugador.p.x, g.p.z - yo.jugador.p.z) < 18) yo.sonido.paso(.5, suelo(g.p.x, g.p.y, g.p.z), g.p); },
    disparoGuardia: (g: Guardia, acierta: boolean, dano: number) => {
      const j = yo.jugador, e = acierta ? .1 : .7; yo.sonido.disparoGuardia(g.p); yo.esc.disparoGuardia(g, new THREE.Vector3(j.p.x + (Math.random() - .5) * e, j.p.y + j.ojo - .15 + (acierta ? 0 : Math.random() * .4), j.p.z + (Math.random() - .5) * e));
      if (!acierta || j.vida <= 0 || yo.fin) return; j.herir(dano); yo.sonido.herido(); yo.tDano = .8; yo.dirDano = angulo(Math.atan2(j.p.x - g.p.x, j.p.z - g.p.z) - j.yaw); if (j.vida <= 0) { yo.fin = 'muerte'; yo.mision.muertes++; }
    },
  } as Contexto))(this);

  radio(t: string, s = 4.5) { this.radioTexto = t; this.tRadio = s; if (t.startsWith('Faro')) this.sonido.voz('faro'); }
  avisar(t: string, s = 1.8) { this.aviso = t; this.tAviso = s; }

  // ---------- Comienzo, guardado y zonas ----------
  /** Zona desde la que hay que cargar para una partida nueva o guardada. */
  static zonaInicial(p: Partida | null): Zona { return p?.zona ?? 'muelle'; }
  empezar(dif: number, p: Partida | null) {
    const e = this.esc, m = this.mision, j = this.jugador; m.empezar(p?.dif ?? dif); this.caidos.clear(); this.saqueados.clear(); this.tomadas.clear(); if (p) { for (const h of p.hechos) m.hechos.add(h as IdObjetivo); Object.assign(m, { tiempo: p.tiempo, detecciones: p.detecciones, disparos: p.disparos, aciertos: p.aciertos, bajas: p.bajas, alarmas: p.alarmas, muertes: p.muertes }); for (const c of p.caidos) this.caidos.add(c); for (const t of p.tomadas) this.tomadas.add(t); }
    this.zona = p?.zona ?? 'muelle'; const q = p ?? { ...INICIO, y: 0 }; j.colocar(q.x, q.y, q.z, q.yaw); j.vida = 100; this.arma.reiniciar(p?.arma); if (!p) this.arma.reserva.vencejo = [60, 36, 24][m.dif]; this.guardias = []; this.alarma = this.tDano = this.tAcierto = this.tZarpar = this.compuerta = this.nRef = this.refuerzos = 0; this.fin = ''; this.fallo = null; this.accion = null; this.avanceUso = 0; this.cortar(true); e.efectos.limpiar(); e.arma3d.reposo(); e.n.alarma = 0;
    for (const c of e.camaras) { c.deteccion = c.bucle = 0; c.rota = false; c.apagada = m.hechos.has('camaras') && c.zona === 'base'; } for (const x of e.puertas) e.fijarPuerta(x.id, 0);
    for (const z of [...e.n.zonas]) if (z !== this.zona && z !== SIGUIENTE[this.zona]) { e.soltar(z); } this.noEsta.clear(); this.poblar(this.zona); if (e.tiene(SIGUIENTE[this.zona] ?? this.zona) && SIGUIENTE[this.zona]) this.poblar(SIGUIENTE[this.zona]!); this.cerraduras(); this.estadoNivel(); if (!p) this.guardar(); this.saludo(!p);
  }
  /** Mensajes de radio que esperan su momento, en segundos de misión. */
  private cola: { en: number; t: string; s: number }[] = [];
  /** Lugar y hora: aparece grande al empezar y al cambiar de zona. */
  rotulo = ''; tRotulo = 0;
  private rotular(t: string, s = 4.2) { this.rotulo = t; this.tRotulo = s; }
  private saludo(nueva: boolean) { const m = this.mision; this.cola = []; this.tRadio = 0; this.rotular(nueva ? 'Costa de Bajamar|22/12, 01:52 h' : NOMBRE_ZONA[this.zona] + '|Partida guardada'); if (nueva) this.cola = [{ en: 2.6, t: 'Faro: Zarcillo, la garúa te cubre. A las 02:40 pasa el Aurora: si NEREA sigue encendida, encalla.', s: 6.5 }, { en: 10, t: 'Faro: Entra por la puerta principal y busca el expediente Bajamar. Sin ruido, si puedes.', s: 6 }]; else this.radio('Faro: Seguimos donde te quedaste. ' + (m.pendientes(this.zona)[0]?.texto ?? '') + '.', 5); }
  /** Lo que ya se hizo se ve hecho: expediente fuera del escritorio, NEREA sin corriente, compuerta arriba. */
  private estadoNivel() { const n = this.esc.n, h = this.mision.hechos; n.desplazar('expediente', 0, h.has('expediente') ? -20 : 0, 0); n.desplazar('palanca', 0, h.has('nerea') ? -.045 : 0, 0); for (const f of ['frioA', 'frioB'] as const) n.desplazar(f, 0, h.has(f) ? -20 : 0, 0); n.desplazar('compuerta', 0, this.compuerta * 5.9, 0); n.desplazar('lancha', 0, 0, 0); n.desplazar('amarras', 0, 0, 0); this.esc.ext.abierto = this.compuerta > .02; for (const c of MUNICION) n.desplazar(c.id, 0, this.tomadas.has(c.id) ? -20 : 0, 0); if (this.esc.vigias) this.esc.vigias.hayEscopeta = !this.tomadas.has('armero'); const s = n.salas.get('servidores'); if (s) s.luz = h.has('nerea') ? .16 : 1; if (h.has('compuerta')) this.compuerta = Math.max(this.compuerta, .001); }
  private poblar(z: Zona) { const l = GUARDIAS.filter(g => g.zona === z && g.dif <= this.mision.dif && !this.guardias.some(q => q.id === g.id)).map(g => { const q = new Guardia(g.id, z, g.ronda); q.colocar(true); return q; }).filter(g => !this.caidos.has(g.id)); this.guardias = [...this.guardias, ...l]; this.esc.asignar(this.guardias); }
  guardar() { const j = this.jugador, m = this.mision; guardarPartida({ v: 2, dif: m.dif, zona: this.zona, x: j.p.x, y: j.p.y, z: j.p.z, yaw: j.yaw, hechos: [...m.hechos], tiempo: m.tiempo, detecciones: m.detecciones, disparos: m.disparos, aciertos: m.aciertos, bajas: m.bajas, alarmas: m.alarmas, muertes: m.muertes, caidos: [...this.caidos], tomadas: [...this.tomadas], arma: this.arma.guarda() }); this.avisar('Avance guardado'); }

  /** Puertas con llave: la que cierra la zona pide sus objetivos y que la siguiente ya esté en memoria. */
  private cerraduras() {
    const e = this.esc, z = this.zona, s = SIGUIENTE[z]; for (const k of Object.keys(PASO) as (keyof typeof PASO)[]) { const p = PASO[k]; const abre = p.de === z && s === k && e.tiene(k) && this.mision.completa(z); e.cerrojo(p.puerta, !abre); }
  }
  private armas = false;
  private zonas() {
    const e = this.esc; if (!this.armas) { this.armas = true; e.n.rec.suave = true; e.traerArmas().catch(() => { setTimeout(() => { this.armas = false; }, 5000); }); }
    const z = this.zona, s = SIGUIENTE[z];
    // Primero sale la zona anterior: nunca hay tres en memoria
    if (s && !e.tiene(s) && !this.sale && !this.cargando && !this.noEsta.has(s)) { this.cargando = s; e.n.rec.suave = true; e.traer(s, this.camara).then(() => { if (SIGUIENTE[this.zona] === s) { this.poblar(s); this.cerraduras(); this.estadoNivel(); } }, x => { this.noEsta.add(s); this.fallo = x instanceof Error ? x.message : String(x); setTimeout(() => { this.noEsta.delete(s); this.fallo = null; }, 6000); }).finally(() => { this.cargando = null; }); }
    // Cruzó: la puerta se traba detrás y la zona anterior sale de la memoria
    if (s && e.tiene(s) && PASO[s as keyof typeof PASO].dentro(this.jugador.p.x, this.jugador.p.z) && zonaDe(this.jugador.p.x, this.jugador.p.z) === s) {
      const p = PASO[s as keyof typeof PASO]; this.zona = s; this.guardias = this.guardias.filter(g => g.zona === s); e.asignar(this.guardias); this.cerraduras(); this.sale = { puerta: p.puerta, zona: z }; if (this.alarma > 0) this.alarma = Math.min(this.alarma, 12); this.guardar(); this.rotular(NOMBRE_ZONA[s] + '|' + HORA[s]); const o = this.mision.pendientes(s)[0]; if (o) this.radio('Faro: La puerta se trabó detrás de ti. ' + o.texto + '.', 5);
    }
    // Se descarga recién cuando la puerta terminó de cerrarse y ya no se ve
    if (this.sale) { const p = e.puerta(this.sale.puerta); if (p.abierta <= 0) { e.soltar(this.sale.zona); this.sale = null; } }
  }
  private sale: { puerta: string; zona: Zona } | null = null; private apuntaba = false;
  get esperando() { const s = SIGUIENTE[this.zona]; return !!s && !this.esc.tiene(s); }

  // ---------- Alarma ----------
  private sonarAlarma() { const r = this.mision.reglas; if (this.alarma <= 0) { this.mision.alarmas++; this.refuerzos = r.refuerzos; this.tRefuerzo = 4; } this.alarma = r.alarma; this.sonido.alarma(true); this.esc.alarma = true; for (const g of this.guardias) if (g.zona === this.zona) g.avisar(this.ctx); }
  private cortar(callado = false) { this.alarma = 0; this.refuerzos = 0; this.sonido.alarma(false); this.esc.alarma = false; if (!callado) this.radio('Faro: Alarma cortada. No te confíes, siguen buscando.', 3); }
  private refuerzo(dt: number) {
    if (this.refuerzos <= 0 || (this.tRefuerzo -= dt) > 0) return; const j = this.jugador.p, M = this.esc.mundo, l = REFUERZOS[this.zona].filter(p => Math.hypot(p.x - j.x, p.z - j.z) > 9 && !M.visible(j.x, j.y + 1.6, j.z, p.x, 1.3, p.z) && !M.visible(j.x, j.y + 1.6, j.z, p.x, .4, p.z)); if (!l.length) { this.tRefuerzo = 1; return; }
    const p = l[Math.floor(Math.random() * l.length)], g = new Guardia('r' + ++this.nRef, this.zona, [{ ...p, pausa: 1 }, { x: p.x + 1, z: p.z, pausa: 2 }]); g.colocar(true); this.guardias = [...this.guardias.filter(q => q.vivo || !this.saqueados.has(q) || this.guardias.length < 9), g]; this.esc.asignar(this.guardias); g.avisar(this.ctx); this.refuerzos--; this.tRefuerzo = 7; this.radio('Radio Talasa: Refuerzos en camino.', 2.6);
  }
  ruido(r: number, fuerte = false) { for (const g of this.guardias) if (g.zona === this.zona) g.oir(this.jugador.p.x, this.jugador.p.z, r, fuerte, this.ctx); }

  // ---------- Acciones ----------
  private mira(p: Punto, r: number, giro = .95) { const j = this.jugador.p, dx = p.x - j.x, dz = p.z - j.z, d = Math.hypot(dx, dz); return d < r && (d < .7 || Math.abs(angulo(Math.atan2(-dx, -dz) - this.jugador.yaw)) < giro); }
  private cumplir(o: Objetivo) {
    const m = this.mision; m.hechos.add(o.id); this.sonido.exito(); if (o.id === 'camaras') for (const c of this.esc.camaras) if (c.zona === 'base') c.apagada = true; if (o.id === 'nerea') this.sonido.apagon(); if (o.id === 'frioA' || o.id === 'frioB') this.sonido.atenuar('servidores', m.hechos.has('frioA') && m.hechos.has('frioB') ? .4 : .65); if (o.id === 'compuerta') { this.compuerta = .001; this.sonido.compuerta({ x: 29, z: -61 }); this.sonarAlarma(); } this.estadoNivel(); this.cerraduras(); const f = m.pendientes(this.zona); this.radio(o.radio + (f.length && !['entrar', 'nerea', 'compuerta'].includes(o.id) ? ' Falta: ' + f[0].texto.toLowerCase() + '.' : ''), 6.5); this.guardar();
  }
  private buscarAccion(): Accion | null {
    const j = this.jugador, e = this.esc;
    for (const g of this.guardias) if (g.vivo && !g.alerta && this.mira(g.p, 1.7) && Math.abs(j.p.y - g.p.y) < 1 && Math.abs(angulo(Math.atan2(j.p.x - g.p.x, j.p.z - g.p.z) - g.dir)) < 1.25) return { nombre: 'Neutralizar', dura: .3, hacer: () => { g.golpeDir = j.yaw; g.caer(); this.baja(g, true); this.sonido.golpe(); this.radio('Faro: Limpio. Sin ruido.', 2.2); } };
    for (const o of this.mision.pendientes(this.zona)) {
      if (!this.mira(o, o.r) || Math.abs(j.p.y - (o.piso ?? 0)) > 1.2) continue; if (o.id === 'lancha') { if (this.compuerta < 1) continue; return { nombre: o.accion, dura: o.dura, hacer: () => { this.mision.hechos.add('lancha'); this.fin = 'zarpando'; this.cortar(true); } }; }
      if (o.id === 'entrar' && !e.tiene('base')) return { nombre: this.fallo ? 'Sin conexión: reintentando' : 'Preparando la Lapa…', dura: Infinity, hacer() {} }; return { nombre: o.accion, dura: o.dura, lapa: o.lapa, hacer: () => this.cumplir(o) };
    }
    if (this.alarma > 0) for (const p of e.paneles) if (this.mira(p, 1.6)) return { nombre: 'Cortar alarma', dura: 2, lapa: true, hacer: () => this.cortar() };
    for (const c of MUNICION) if (c.zona === this.zona && !this.tomadas.has(c.id) && (!c.escopeta || e.arma3d.tiene('pelicano')) && this.mira(c, 1.8) && j.p.y < 1) return { nombre: c.escopeta ? 'Tomar Pelícano 12' : 'Tomar munición', dura: .5, hacer: () => { this.tomadas.add(c.id); this.estadoNivel(); const a = this.arma; if (c.escopeta) { a.toma('pelicano', 6); a.recoge('pelicano', 10); } a.recoge('vencejo', 24); if (a.tiene.has('tordo')) a.recoge('tordo', 45); if (!c.escopeta && a.tiene.has('pelicano')) a.recoge('pelicano', 8); this.sonido.recoger(); this.avisar(c.escopeta ? 'Pelícano 12' : 'Munición'); } };
    if (!this.arma.tiene.has('tordo') && e.arma3d.tiene('tordo')) for (const g of this.guardias) if (!g.vivo) { const c = e.centro(g); if (this.mira({ x: c.x, z: c.z }, 1.8, 1.2)) return { nombre: 'Tomar Tordo C', dura: .4, hacer: () => { this.arma.toma('tordo', 30); this.arma.recoge('tordo', 15); this.saqueados.add(g); this.sonido.recoger(); this.avisar('Tordo C'); } }; }
    this.apuntada = this.camaraApuntada(); if (this.apuntada) { const c = this.apuntada; return { nombre: 'Hackear cámara', dura: 1.3, lapa: true, hacer: () => { c.bucle = 28 - this.mision.dif * 5; c.deteccion = 0; this.sonido.exito(); this.radio('Faro: Cámara en bucle. Tienes ' + Math.round(c.bucle) + ' segundos.', 2.6); } }; }
    return null;
  }
  private camaraApuntada(): CamaraVig | null {
    const j = this.jugador, oy = j.p.y + j.ojo; let m: CamaraVig | null = null, mejor = .16; for (const c of this.esc.camaras) { if (c.zona !== this.zona || !c.activa) continue; const x = c.p.x - j.p.x, z = c.p.z - j.p.z, d = Math.hypot(x, z); if (d > 18) continue; const a = Math.hypot(angulo(Math.atan2(-x, -z) - j.yaw), Math.atan2(c.p.y - oy, d) - j.pitch); if (a < mejor && this.esc.mundo.visible(j.p.x, oy, j.p.z, c.p.x - x / d * .25, c.p.y, c.p.z - z / d * .25)) { mejor = a; m = c; } } return m;
  }
  private baja(g: Guardia, callado = false) { this.mision.bajas++; this.caidos.add(g.id); if (!callado) this.sonido.caida(g.p); }

  // ---------- Disparo y asistencia ----------
  private blanco(): Blanco | null {
    if (ajustes.asist === 0) return null; const j = this.jugador, ox = j.p.x, oy = j.p.y + j.ojo, oz = j.p.z; let mejor: Blanco | null = null; const mirar = (q: { x: number; y: number; z: number }) => { const x = q.x - ox, z = q.z - oz, d = Math.hypot(x, z); return { q, d, dYaw: angulo(Math.atan2(-x, -z) - j.yaw), dPitch: Math.atan2(q.y - oy, d) - j.pitch }; };
    for (const g of this.guardias) {
      if (!g.vivo || Math.hypot(g.p.x - ox, g.p.z - oz) > 40) continue; const { cabeza, pecho } = g.puntos(), t = mirar(pecho); if (Math.abs(t.dYaw) > .3) continue; const c = mirar(cabeza), m = Math.abs(c.dPitch) < Math.abs(t.dPitch) ? c : t, ang = Math.hypot(m.dYaw, m.dPitch);   // torso, salvo que la mira ya esté más cerca de la cabeza
      if (m.d < .8 || ang > .2 || (mejor && ang >= mejor.ang) || !this.esc.mundo.visible(ox, oy, oz, m.q.x, m.q.y, m.q.z)) continue; mejor = { dYaw: m.dYaw, dPitch: m.dPitch, ang, d: m.d };
    }
    return mejor;
  }
  private disparar(b: Blanco | null) {
    const r = this.arma.intentar(this.entrada.fuego); if (r === 'vacio') { if (this.arma.recargar()) this.sonido.recarga(this.arma.actual); else this.sonido.vacio(); } if (r !== 'disparo') return;
    const f = this.arma.ficha, j = this.jugador, M = this.esc.mundo, o = j.p, oy = o.y + j.ojo; this.mision.disparos++; this.sonido.disparo(this.arma.actual); this.esc.disparoJugador(this.camara, this.arma.actual); const e = this.arma.dispersion(j.vel, j.agachado); let toco = false, metal = 0;
    for (let i = 0; i < f.perdigones; i++) {
      const a = Math.random() * 6.28, m = Math.sqrt(Math.random()) * e; let yaw = j.yaw + Math.cos(a) * m, pitch = j.pitch + Math.sin(a) * m; if (b && b.ang < .027 * ajustes.asist / 60 + .12 / b.d) { yaw += b.dYaw * .8; pitch += b.dPitch * .8; }   // imantación: corrige errores menores a ~1,5° según el ajuste
      const d = this.frente.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), w = M.rayo(o.x, oy, o.z, d.x, d.y, d.z, 90); let t = w?.t ?? 90, da: Guardia | null = null, parte: 'cabeza' | 'torso' | 'pierna' = 'torso', cam: CamaraVig | null = null;
      for (const g of this.guardias) { const h = g.vivo ? g.impacto(o.x, oy, o.z, d.x, d.y, d.z) : null; if (h && h.t < t) { t = h.t; da = g; parte = h.parte; } } for (const c of this.esc.camaras) { const h = c.impacto(o.x, oy, o.z, d.x, d.y, d.z); if (h !== null && h < t) { t = h; da = null; cam = c; } }
      const p = new THREE.Vector3(o.x, oy, o.z).addScaledVector(d, t);
      if (da) { this.esc.golpe(p, d); const cae = Math.min(1, Math.max(.45, 1.25 - t / f.cae)), v = da.vivo; da.herir(f.dano[parte] * cae, this.ctx); toco = true; if (v && !da.vivo) this.baja(da); }
      else if (cam) { cam.rota = true; this.esc.impacto(p, new THREE.Vector3().copy(d).negate()); this.sonido.impacto(p, true); toco = true; } else if (w && (i < 5 || !metal)) { if (this.esc.impacto(p, new THREE.Vector3(w.nx, w.ny, w.nz))) metal++; if (i < 2) this.sonido.impacto(p, metal > 0); }
    }
    if (toco) { this.mision.aciertos++; this.tAcierto = .18; this.sonido.carne(); } j.pitch += f.patada * (1 - this.arma.mira * .35); j.yaw += (Math.random() - .5) * f.patada * .55; this.ruido(f.ruido, true);
  }

  // ---------- Paso de simulación ----------
  simular(dt: number, mira: { x: number; y: number }) {
    const e = this.esc, j = this.jugador, a = this.arma, E = this.entrada; this.libre = true; this.mision.tiempo += dt; this.latido += dt; this.tAcierto -= dt; this.tAviso -= dt; this.tRotulo -= dt; if (this.cola.length && this.mision.tiempo >= this.cola[0].en) { const q = this.cola.shift()!; if (this.zona === 'muelle' && !this.visto) this.radio(q.t, q.s); }
    const m = E.movimiento(), apunta = E.apuntar && a.recargando <= 0; if (E.pulso('agachar') || (m.correr && j.agachado && m.y > .7)) j.alternarAgachado(e.mundo); if (E.pulso('recargar') && a.recargar()) this.sonido.recarga(a.actual); if (E.pulso('arma') && a.rotar()) this.sonido.cambio(); if (m.correr) E.apuntar = false;
    // Asistencia: la mira frena sobre el blanco y lo sigue apenas mientras el jugador se mueve o mira
    const asi = this.blanco(), f = ajustes.asist / 100; this.asistido = !!asi && asi.ang < .05 + .25 / asi.d; let gx = mira.x, gy = mira.y;
    if (asi && f > 0) { const dentro = asi.ang < .07 + .3 / asi.d; if (dentro) { gx *= 1 - .5 * f; gy *= 1 - .5 * f; } if (dentro && (Math.abs(mira.x) + Math.abs(mira.y) > .0005 || Math.hypot(m.x, m.y) > .1 || E.fuego)) { const k = (apunta ? 5 : 3) * f * dt; j.yaw += asi.dYaw * k; j.pitch += asi.dPitch * k; } }
    j.yaw = angulo(j.yaw - gx); j.pitch = Math.max(-1.45, Math.min(1.45, j.pitch - gy));
    if (E.apuntar !== this.apuntaba) { this.apuntaba = E.apuntar; this.sonido.tela(); } if (j.mover(dt, m, e.mundo, apunta)) { this.sonido.paso(j.agachado ? .12 : m.correr ? .6 : .3, suelo(j.p.x, j.p.y, j.p.z)); this.ruido(j.agachado ? 1.5 : m.correr ? 13 : 6.5 * Math.min(1, j.vel / 3.7)); }   // el sigilo depende de la velocidad
    this.disparar(asi);
    for (const g of this.guardias) { if (g.zona !== this.zona && !this.sale) { if (g.zona !== SIGUIENTE[this.zona] || e.puerta(PASO[g.zona as keyof typeof PASO].puerta).bloqueada) continue; } g.actualizar(dt, this.ctx); }
    for (const g of this.guardias) if (!g.vivo) { const c = e.centro(g); if (!g.hallado) for (const q of this.guardias) if (q.hallar(g, c.x, c.z, this.ctx)) break; if (!this.saqueados.has(g) && Math.hypot(c.x - j.p.x, c.z - j.p.z) < 1.3) { const n = (a.tiene.has('tordo') ? a.recoge('tordo', 15) : 0) + a.recoge('vencejo', 8); if (a.tiene.has('tordo')) this.saqueados.add(g); else if (n) this.saqueados.add(g); if (n) { this.sonido.recoger(); this.avisar('+' + n + ' balas'); } } }
    for (const c of e.camaras) if (c.zona === this.zona) { const antes = c.deteccion; c.actualizar(dt, this.ctx, () => { if (this.alarma <= 0) { this.radio('Faro: ¡Te captó una cámara!', 3); this.mision.detecciones++; this.sonarAlarma(); } else this.alarma = Math.max(this.alarma, 10); }); if (antes <= .03 && c.deteccion > .03 && c.veo) this.sonido.camara(c.p); }
    this.ambiente(dt);
    if (this.alarma > 0) { this.alarma -= dt; if (this.guardias.some(g => g.alerta)) this.alarma = Math.max(this.alarma, 10); this.refuerzo(dt); if (this.alarma <= 0) this.cortar(); }
    if (this.compuerta > 0 && this.compuerta < 1) { const v = this.compuerta; this.compuerta = Math.min(1, v + dt / 14); e.n.desplazar('compuerta', 0, this.compuerta * 5.9, 0); e.ext.abierto = true; if (this.compuerta >= 1) this.radio('Faro: ¡Compuerta arriba! A la lancha.', 4); }
    this.zonas();

    const ac = this.accion = this.buscarAccion(); if (ac) { this.avanceUso = E.usar ? this.avanceUso + dt / ac.dura : 0; if (this.avanceUso >= 1) { this.avanceUso = 0; E.usar = false; ac.hacer(); } } else { this.avanceUso = 0; E.usar = false; }
    const usa = this.avanceUso > 0; a.usaLapa = usa && !!ac?.lapa; const T = e.arma3d.tarea; if (a.usaLapa) { T.nombre = ac!.nombre; T.avance = this.avanceUso; } else if (a.lapa > .1 && T.avance > .6) T.avance = 1; this.sonido.hackeo(a.usaLapa); if (a.actualizar(dt, apunta, j.vel, gx, gy, m.correr || (usa && !ac?.lapa && ac?.nombre !== 'Neutralizar'))) this.sonido.cartucho();
  }
  private tDetalle = 5; private sospechaba = false;
  /** Música y detalles de sonido según el peligro. */
  private ambiente(dt: number) {
    const d = this.deteccion, v = this.visto, s = d > .35 || this.buscado; this.sonido.musica(v ? 1 : s ? .85 : this.alarma > 0 ? .7 : Math.min(.45, d * 1.2), v ? 1 : this.alarma > 0 ? .55 : 0); if (s && !this.sospechaba && !v) this.sonido.sospecha(); this.sospechaba = s || v; if ((this.tDetalle -= dt) <= 0) { this.tDetalle = 4 + Math.random() * 7; this.sonido.detalle(); }
  }
  /** Lo que sigue moviéndose aunque el jugador ya no tenga el control. */
  puertas(dt: number) { const p = this.jugador.p; this.esc.moverPuertas(dt, [...(p.y < 2 ? [p] : []), ...this.guardias.filter(g => g.vivo).map(g => g.p)], (d, abre) => { if (Math.hypot(d.x - p.x, d.z - p.z) < 20) this.sonido.puerta(d, abre); }); }
  zarpar(dt: number, cam: THREE.PerspectiveCamera) { if (!this.tZarpar) this.sonido.lancha(); this.tZarpar += dt; const t = this.tZarpar, s = t * t * 1.25, n = this.esc.n; n.desplazar('amarras', 0, -20, 0); n.desplazar('lancha', Math.min(1, t * .3) * 1.6, Math.sin(t * 2.1) * .03, -s); cam.position.set(26.75 + Math.min(1, t * .3) * 1.6, 1.25 + Math.sin(t * 2.1) * .03, -52.0 - s); cam.rotation.set(-.03 + Math.sin(t * 1.3) * .012, 0, Math.sin(t * .9) * .016); return t > 6.2; }
  /** Datos para el marcador: lo pendiente más cercano en esta zona. */
  marcas() { const j = this.jugador.p; return this.mision.pendientes(this.zona).filter(o => o.id !== 'lancha' || this.compuerta > 0).sort((a, b) => Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z)); }
  /** Salida de la zona cuando ya no queda nada por hacer. */
  salida(): { x: number; y: number; z: number } | null { const s = SIGUIENTE[this.zona]; if (!s || !this.mision.completa(this.zona)) return null; const p = this.esc.puerta(PASO[s as keyof typeof PASO].puerta); return { x: p.x, y: 1.4, z: p.z }; }
  get deteccion() { let d = 0; for (const g of this.guardias) if (g.vivo && g.zona === this.zona) d = Math.max(d, g.deteccion); for (const c of this.esc.camaras) if (c.zona === this.zona) d = Math.max(d, c.deteccion); return d; }
  get visto() { return this.guardias.some(g => g.vivo && g.alerta && g.zona === this.zona); } get buscado() { return this.guardias.some(g => g.vivo && g.estado === 'busca' && g.zona === this.zona); }
}
export { FICHAS, OBJETIVOS, type IdArma };
