import type { Mundo } from './mundo';
import type { Nav, Punto } from './nav';
import type { Jugador } from './jugador';

export type Estado = 'patrulla' | 'investiga' | 'combate' | 'cubierto' | 'busca' | 'corre_alarma' | 'caido';
/** Parada de la ronda: cuánto se queda y hacia dónde mira. */
export interface Parada extends Punto { pausa?: number; dir?: number }
/** Lo que cambia con la dificultad. */
export interface Temple { vista: number; punteria: number; dano: number; tiradores: number; vida: number }

/** Lo que el guardia necesita del juego, sin conocer el resto. */
export interface Contexto {
  mundo: Mundo; nav: Nav; jugador: Jugador; paneles: (Punto & { dir?: number })[]; alarmaActiva: boolean; temple: Temple; guardias: Guardia[];
  activarAlarma(g: Guardia | null): void; disparoGuardia(g: Guardia, acierta: boolean, dano: number): void;
  detectado(g: Guardia): void; decir(g: Guardia, t: string): void; paso(g: Guardia): void;
  /** Cálculos pesados: uno por cuadro entre todos. */
  permiso(): boolean;
}

/** Cuerpo visible: si existe, los impactos y la puntería usan la pose real y no la aproximación. */
export interface Cuerpo {
  impacto(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, margen: number): Acierto | null;
  puntos(): { cabeza: { x: number; y: number; z: number }; pecho: { x: number; y: number; z: number } };
}
export interface Acierto { t: number; parte: 'cabeza' | 'torso' | 'pierna' }
const azar = <T>(...l: T[]) => l[Math.floor(Math.random() * l.length)];

/** Decisiones del guardia. No sabe cómo se dibuja: el aspecto lee estos campos. */
export class Guardia {
  p = { x: 0, y: 0, z: 0 }; dir = 0; vida = 100;
  estado: Estado = 'patrulla'; deteccion = 0; veo = false; agachado = 0;
  cuerpo: Cuerpo | null = null;
  /** Contadores que el modelo observa para animar disparos y golpes, y velocidad suavizada para el paso. */
  tiros = 0; golpes = 0; golpeDir = 0; vel = 0; danado = 0; /** Momento en que cayó y si alguien ya lo encontró. */ hallado = false;
  private camino: Punto[] = []; private iRonda = 0; private espera = 0; private t = Math.random() * 9;
  private ultimo: Punto = { x: 0, z: 0 }; private tSinVer = 0; private rafaga = 0; private tDisparo = 0;
  private tCobertura = 0; private asomar = 0; private metaDir = 0; private tHabla = 0;
  private busquedas = 0; private panel?: Punto & { dir?: number }; private paso = 0; private tAlarma = 0; private avanza = Math.random() < .5;

  constructor(readonly id: string, readonly zona: string, public ronda: Parada[]) {}

  colocar(vivo: boolean) {
    const r = this.ronda[0]; this.p.x = r.x; this.p.z = r.z; this.p.y = 0; this.dir = this.metaDir = r.dir ?? (this.ronda[1] ? Math.atan2(r.x - this.ronda[1].x, r.z - this.ronda[1].z) : 0);
    this.vida = 100; this.estado = 'patrulla'; this.deteccion = 0; this.camino = []; this.iRonda = this.ronda.length > 1 ? 1 : 0; this.espera = r.pausa ?? 1; this.agachado = 0; this.hallado = false;
    this.veo = false; this.vel = 0; this.ultimo = { x: r.x, z: r.z };
    if (!vivo) this.estado = 'caido';
  }
  get vivo() { return this.estado !== 'caido'; }
  get alerta() { return this.estado === 'combate' || this.estado === 'cubierto' || this.estado === 'corre_alarma'; }
  get ojoY() { return 1.62 - this.agachado * 0.62; }
  /** Segundos que le quedan de pausa en la ronda o la búsqueda. */
  get quieto() { return this.ronda.length < 2 && this.estado === 'patrulla' ? (this.t % 9 < 4 ? 1 : 0) : this.espera; }
  /** Lo que mira: el jugador si lo ve, o el último sitio sospechoso. */
  foco(j: Jugador): { x: number; y: number; z: number } | null {
    if (this.estado === 'patrulla' || this.estado === 'corre_alarma') return null;
    return this.veo ? { x: j.p.x, y: j.p.y + j.ojo * 0.8, z: j.p.z } : this.estado === 'busca' ? null : { x: this.ultimo.x, y: 1.2, z: this.ultimo.z };
  }
  puntos() {
    if (this.cuerpo) return this.cuerpo.puntos();
    const b = -this.agachado * 0.62; return { cabeza: { x: this.p.x, y: this.p.y + 1.64 + b, z: this.p.z }, pecho: { x: this.p.x, y: this.p.y + 1.28 + b, z: this.p.z } };
  }

  /** Esferas de impacto: cabeza, torso y piernas. */
  impacto(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, margen = 0): Acierto | null {
    if (!this.vivo) return null;
    if (this.cuerpo) return this.cuerpo.impacto(ox, oy, oz, dx, dy, dz, margen);
    const b = -this.agachado * 0.62; let r: Acierto | null = null;
    for (const [y, rad, parte] of [[1.64 + b, 0.165, 'cabeza'], [1.36 + b, 0.25, 'torso'], [1.1 + b, 0.25, 'torso'], [0.88 + b, 0.23, 'torso'], [0.6 + b * 0.5, 0.19, 'pierna'], [0.25, 0.17, 'pierna']] as const) {
      const cx = this.p.x - ox, cy = this.p.y + y - oy, cz = this.p.z - oz, pr = cx * dx + cy * dy + cz * dz; if (pr < 0) continue;
      const R = rad + margen, d2 = cx * cx + cy * cy + cz * cz - pr * pr; if (d2 > R * R) continue;
      const t = pr - Math.sqrt(R * R - d2); if (!r || t < r.t) r = { t, parte };
    }
    return r;
  }

  herir(d: number, c: Contexto) {
    this.vida -= (this.alerta ? d : d * 1.6) / c.temple.vida; this.danado = 0.1; this.golpes++; this.golpeDir = Math.atan2(this.p.x - c.jugador.p.x, this.p.z - c.jugador.p.z);
    if (this.vida <= 0) { this.caer(); return; }
    this.ultimo = { x: c.jugador.p.x, z: c.jugador.p.z };
    if (!this.alerta) this.entrarCombate(c);
    this.tCobertura = Math.min(this.tCobertura, 0.15);
  }
  /** Un golpe de cerca lo deja sin disparar un momento. */
  aturdir(s: number) { this.rafaga = 0; this.tDisparo = Math.max(this.tDisparo, s); }
  caer() { this.estado = 'caido'; this.vida = 0; this.deteccion = 0; this.veo = false; this.vel = 0; }

  /** Un ruido llega entero con línea directa y a la mitad a través de muros. */
  oir(x: number, z: number, radio: number, fuerte: boolean, c: Contexto) {
    if (!this.vivo || this.alerta) return;
    const d = Math.hypot(x - this.p.x, z - this.p.z); if (d > radio) return;
    if (d > radio * 0.55 && !c.mundo.visible(this.p.x, 1.6, this.p.z, x, 1.2, z)) return;
    this.deteccion = Math.max(this.deteccion, fuerte ? 0.6 : 0.35); this.ultimo = { x, z };
    if (this.estado !== 'investiga') { this.estado = 'investiga'; this.espera = 0.7; this.camino = []; c.decir(this, fuerte ? azar('¿Eso fue un disparo?', '¡Disparos! Voy a ver.') : azar('¿Hay alguien ahí?', '¿Oíste eso?', 'Algo se movió por allá.')); }
    else this.ir(c.nav, x, z);
    this.t = 0;
  }
  /** Encuentra a un compañero en el piso: si lo tiene a la vista, va a revisarlo y registra la zona. */
  hallar(g: Guardia, x: number, z: number, c: Contexto) {
    const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz);
    if (g.hallado || !this.vivo || this.alerta || d > 13 || Math.abs(angulo(Math.atan2(-dx, -dz) - this.dir)) > 0.9 || !c.mundo.visible(this.p.x, 1.6, this.p.z, x, 0.35, z)) return false;
    g.hallado = true; this.deteccion = Math.max(this.deteccion, 0.6); this.ultimo = { x, z }; this.camino = []; this.estado = 'investiga'; this.espera = 0.9; this.t = 0; c.decir(this, azar('¡Compañero caído! Hay alguien aquí.', '¡Hombre en el piso! Todos atentos.')); return true;
  }
  /** Aviso por radio o por gritos: va hacia donde se vio al intruso. */
  avisar(c: Contexto, x = c.jugador.p.x, z = c.jugador.p.z) {
    if (!this.vivo || this.alerta) return;
    const a = Math.random() * 6.28, r = 1 + Math.random() * 3; this.estado = 'busca'; this.busquedas = 6; this.espera = Math.random() * .6; this.ultimo = { x, z }; this.deteccion = Math.max(this.deteccion, .45); if (!this.ir(c.nav, x + Math.cos(a) * r, z + Math.sin(a) * r)) this.ir(c.nav, x, z);
  }

  private ir(nav: Nav, x: number, z: number) { this.camino = nav.ruta(this.p.x, this.p.z, x, z) ?? []; return this.camino.length > 0; }

  private ver(c: Contexto, dt: number) {
    const j = c.jugador, dx = j.p.x - this.p.x, dz = j.p.z - this.p.z, d = Math.hypot(dx, dz), ang = Math.abs(angulo(Math.atan2(-dx, -dz) - this.dir)), alcance = this.alerta || c.alarmaActiva ? 34 : 24; let parte = 0;
    if (j.vida > 0 && d < alcance && (ang < (this.alerta ? 1.5 : 1.0) || d < 1.1)) {
      const e = this.p.y + this.ojoY;
      if (c.mundo.visible(this.p.x, e, this.p.z, j.p.x, j.p.y + j.ojo, j.p.z)) parte += 0.6;
      if (c.mundo.visible(this.p.x, e, this.p.z, j.p.x, j.p.y + j.ojo * 0.55, j.p.z)) parte += 0.4;
    }
    this.veo = parte > 0;
    if (this.alerta) { this.deteccion = 1; return; }
    if (parte > 0) {
      const cerca = Math.max(0.1, 1 - d / alcance), v = parte * (0.25 + 3.2 * cerca * cerca) * (j.agachado ? 0.5 : 1) * (1 - .55 * j.sombra) * (ang > 0.55 ? 0.5 : 1) * (this.estado === 'patrulla' ? 1 : 1.6) * c.temple.vista;
      this.deteccion = Math.min(1, this.deteccion + v * dt); this.ultimo = { x: j.p.x, z: j.p.z };
      if (this.deteccion >= 1) this.entrarCombate(c);
      else if (this.deteccion > 0.4 && this.estado === 'patrulla') { this.estado = 'investiga'; this.espera = 0.9; this.t = 0; this.camino = []; c.decir(this, azar('¿Quién anda ahí?', '¿Eh? ¿Quién es?', 'Me pareció ver algo.')); }
    } else this.deteccion = Math.max(0, this.deteccion - dt * (this.estado === 'patrulla' ? 0.22 : 0.07));
  }

  private entrarCombate(c: Contexto) {
    this.deteccion = 1; this.tSinVer = 0; this.rafaga = 0; this.tDisparo = 0.55; this.tCobertura = 0.6 + Math.random() * .8; this.asomar = 0; this.estado = 'combate'; this.camino = []; c.detectado(this);
    // Grita: los que estén cerca se suman
    for (const g of c.guardias) if (g !== this && g.vivo && !g.alerta && Math.hypot(g.p.x - this.p.x, g.p.z - this.p.z) < 15) g.avisar(c);
    // De cerca responde al fuego; de lejos uno solo corre al panel de alarma
    if (!c.alarmaActiva && Math.hypot(c.jugador.p.x - this.p.x, c.jugador.p.z - this.p.z) > 7 && !c.guardias.some(g => g.estado === 'corre_alarma') && this.correrPanel(c, 26)) { c.decir(this, azar('¡Intruso! ¡Doy la alarma!', '¡Lo vi! ¡Voy al panel!')); return; }
    c.decir(this, azar('¡Contacto! ¡Abro fuego!', '¡Ahí está! ¡Fuego!', '¡Intruso! ¡No lo dejen pasar!'));
  }
  private correrPanel(c: Contexto, tope: number) {
    if (!c.nav.inunda(this.p.x, this.p.z, tope)) return false; let mejor = tope; for (const p of c.paneles) { const l = c.nav.costo(p.x, p.z), dj = Math.hypot(c.jugador.p.x - p.x, c.jugador.p.z - p.z); if (l < mejor && dj > 4) { mejor = l; this.panel = p; } }
    if (mejor >= tope) return false; this.camino = c.nav.rutaA(this.panel!.x, this.panel!.z) ?? []; this.espera = 0; this.estado = 'corre_alarma'; return true;
  }

  /** Si el tiroteo se alarga y perdió de vista al jugador, aprovecha para dar la alarma. */
  private alarmaPendiente(c: Contexto, dt: number) {
    if (c.alarmaActiva || this.veo) { this.tAlarma = 0; return; }
    this.tAlarma += dt; if (this.tAlarma < 2.5) return; this.tAlarma = 0;
    if (!c.guardias.some(g => g.estado === 'corre_alarma') && c.permiso() && this.correrPanel(c, 26)) c.decir(this, '¡Doy la alarma!');
  }

  /** Busca un punto donde el jugador no lo vea agachado, cercano y con distancia prudente. Una sola exploración sirve para todos los candidatos. */
  private buscarCobertura(c: Contexto): boolean {
    const j = c.jugador; if (!c.nav.inunda(this.p.x, this.p.z, 13)) return false; let mejor = -Infinity, mx = 0, mz = 0;
    for (let a = 0; a < 16; a++) for (const r of [0, 1.5, 3, 5, 7.5]) {
      const x = this.p.x + Math.cos(a * Math.PI / 8) * r, z = this.p.z + Math.sin(a * Math.PI / 8) * r; if (!c.nav.esLibre(x, z)) continue;
      const l = c.nav.costo(x, z), dj = Math.hypot(x - j.p.x, z - j.p.z); if (l > 13 || dj < 3.5) continue;
      if (c.guardias.some(g => g !== this && g.vivo && Math.hypot(g.p.x - x, g.p.z - z) < 1.3) || c.mundo.visible(x, 0.8, z, j.p.x, j.p.y + j.ojo, j.p.z)) continue;
      const dePie = c.mundo.visible(x, 1.6, z, j.p.x, j.p.y + j.ojo, j.p.z), n = (dePie ? 4 : 0) - l * 0.6 - Math.abs(dj - (this.avanza ? 6 : 10)) * 0.3;   // cobertura baja: puede asomarse
      if (n > mejor) { mejor = n; mx = x; mz = z; }
      if (r === 0) break;
    }
    if (mejor === -Infinity) return false; this.camino = c.nav.rutaA(mx, mz) ?? []; return true;
  }

  private disparar(c: Contexto, dt: number) {
    if (!this.veo) return; this.tDisparo -= dt; if (this.tDisparo > 0) return;
    const j = c.jugador, d = Math.hypot(j.p.x - this.p.x, j.p.z - this.p.z);
    if (Math.abs(angulo(Math.atan2(this.p.x - j.p.x, this.p.z - j.p.z) - this.dir)) > 0.25) return;
    if (this.rafaga <= 0) {
      // No disparan todos a la vez: los que sobran se cubren o avanzan
      if (c.guardias.filter(g => g !== this && g.rafaga > 0 && g.alerta).length >= c.temple.tiradores) { this.tDisparo = .25; return; }
      this.rafaga = 3;
    }
    const prob = Math.max(0.12, 0.62 - d * 0.02) * (j.vel > 3 ? 0.6 : 1) * (j.agachado ? 0.8 : 1) * c.temple.punteria; this.tiros++; c.disparoGuardia(this, Math.random() < prob, 9 * c.temple.dano);
    this.rafaga--; this.tDisparo = this.rafaga > 0 ? 0.13 : 0.9 + Math.random() * 0.8;
  }

  actualizar(dt: number, c: Contexto) {
    this.danado -= dt; this.tHabla -= dt; if (!this.vivo) return;
    this.t += dt; this.ver(c, dt);
    const j = c.jugador; let v = 0, bajo = 0; const mirarA = (x: number, z: number) => { this.metaDir = Math.atan2(this.p.x - x, this.p.z - z); };

    switch (this.estado) {
      case 'patrulla': {
        const q = this.ronda[this.iRonda];
        if (this.espera > 0) { this.espera -= dt; if (q.dir !== undefined && this.camino.length === 0 && Math.hypot(q.x - this.p.x, q.z - this.p.z) < .6) this.metaDir = q.dir + Math.sin(this.t * .8) * .35; else if (this.espera < 1.4) this.metaDir += Math.sin(this.t * 2) * dt * 0.8; if (this.espera <= 0 && this.ronda.length > 1 && Math.hypot(q.x - this.p.x, q.z - this.p.z) < .6) this.iRonda = (this.iRonda + 1) % this.ronda.length; break; }
        if (!this.camino.length) { if (this.ronda.length < 2 && Math.hypot(q.x - this.p.x, q.z - this.p.z) < .6) { this.espera = 3; break; } if (!this.ir(c.nav, q.x, q.z)) { this.espera = 2; break; } }
        v = 1.45; if (this.avanzar(dt, v, c)) this.espera = q.pausa ?? 2.2; break;
      }
      case 'investiga':
        if (this.espera > 0) { this.espera -= dt; mirarA(this.ultimo.x, this.ultimo.z); if (this.espera <= 0) this.ir(c.nav, this.ultimo.x, this.ultimo.z); break; }
        v = 1.9; if (this.avanzar(dt, v, c)) { this.estado = 'busca'; this.busquedas = 2; this.espera = 1.6; } break;
      case 'busca':
        if (this.espera > 0) { this.espera -= dt; this.metaDir += dt * 1.3 * Math.sin(this.t * 1.4); break; }
        v = 2.5;
        if (this.avanzar(dt, v, c)) {
          if (this.busquedas-- <= 0 && !c.alarmaActiva) { this.estado = 'patrulla'; this.camino = []; this.espera = 0.5; c.decir(this, azar('No hay nadie. Sigo la ronda.', 'Nada por aquí. Vuelvo a mi puesto.')); break; }
          this.espera = 1.3; if (!c.permiso()) { this.espera = .1; break; } if (!c.nav.inunda(this.p.x, this.p.z, 20)) break;
          for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, r = 3 + Math.random() * 7, x = this.ultimo.x + Math.cos(a) * r, z = this.ultimo.z + Math.sin(a) * r; if (c.nav.esLibre(x, z) && c.nav.costo(x, z) < 20) { this.camino = c.nav.rutaA(x, z) ?? []; break; } }
        }
        break;
      case 'corre_alarma':
        v = 4.3; if (c.alarmaActiva) { this.estado = 'combate'; this.camino = []; break; }
        if (this.avanzar(dt, v, c)) { if (this.panel!.dir !== undefined) this.metaDir = this.panel!.dir; this.espera += dt; if (this.espera > 1) { this.espera = 0; c.activarAlarma(this); this.estado = 'combate'; this.tCobertura = 0.3; } } else this.espera = 0;
        break;
      case 'combate':
        this.alarmaPendiente(c, dt); if ((this.estado as Estado) !== 'combate') break;
        if (this.veo) { this.ultimo = { x: j.p.x, z: j.p.z }; this.tSinVer = 0; } else this.tSinVer += dt;
        this.tCobertura -= dt; if (this.tCobertura <= 0 && c.permiso()) { if (this.buscarCobertura(c)) { this.estado = 'cubierto'; this.asomar = 0; break; } this.tCobertura = 1; }
        if (this.camino.length) { v = 2.8; this.avanzar(dt, v, c); if (this.veo) this.camino = []; } else mirarA(this.ultimo.x, this.ultimo.z);
        this.disparar(c, dt); if (this.tSinVer > 1.2 && !this.camino.length) this.ir(c.nav, this.ultimo.x, this.ultimo.z);
        if (this.tSinVer > 6) { this.estado = 'busca'; this.busquedas = 5; this.espera = 0.6; this.deteccion = 0.6; this.camino = []; this.rafaga = 0; c.decir(this, azar('Lo perdí. Registro la zona.', '¿Dónde se metió? Búsquenlo.')); }
        break;
      case 'cubierto':
        if (this.camino.length) { v = 4.2; this.avanzar(dt, v, c); this.disparar(c, dt * 0.4); break; }
        mirarA(this.ultimo.x, this.ultimo.z); this.asomar += dt;
        if (this.asomar < 1.3) bajo = 1; else { if (this.veo) { this.ultimo = { x: j.p.x, z: j.p.z }; this.tSinVer = 0; } this.disparar(c, dt); }
        if (!this.veo) this.tSinVer += dt;
        // Tras asomarse sin ver a nadie, avanza; si lo rodean, cambia de cobertura
        if (this.asomar > 4 || (bajo && this.veo && this.asomar > 0.4)) { this.estado = 'combate'; this.tCobertura = this.veo ? 0.5 : 3.5; this.avanza = Math.random() < .5; }
        break;
    }
    this.agachado += (bajo - this.agachado) * (1 - Math.exp(-9 * dt)); this.dir += Math.max(-6.5 * dt, Math.min(6.5 * dt, angulo(this.metaDir - this.dir)));
    this.vel += (v - this.vel) * (1 - Math.exp(-10 * dt)); this.paso += this.vel * dt; if (this.paso > (v > 3 ? 1.7 : 0.95)) { this.paso = 0; c.paso(this); }
    const y = c.mundo.suelo(this.p.x, this.p.z, .4, .1); if (y > -1) this.p.y += (y - this.p.y) * Math.min(1, dt * 14);
  }

  /** Sigue el camino; true al llegar. */
  private avanzar(dt: number, v: number, c: Contexto): boolean {
    let resto = v * dt;
    while (this.camino.length && resto > 0) {
      const q = this.camino[0], dx = q.x - this.p.x, dz = q.z - this.p.z, d = Math.hypot(dx, dz); if (d < 0.05) { this.camino.shift(); continue; }
      const giro = Math.atan2(-dx, -dz); this.metaDir = giro; if (Math.abs(angulo(giro - this.dir)) > 1.2) resto *= 0.25;
      const m = Math.min(d, resto); this.p.x += dx / d * m; this.p.z += dz / d * m; resto -= m; if (m < d) break;
    }
    // No se encima con el jugador ni con sus compañeros
    let toco = false; const aparta = (x: number, z: number, r: number) => { const d = Math.hypot(this.p.x - x, this.p.z - z); if (d < r && d > .01) { this.p.x = x + (this.p.x - x) / d * r; this.p.z = z + (this.p.z - z) / d * r; toco = true; } };
    aparta(c.jugador.p.x, c.jugador.p.z, .65); for (const g of c.guardias) if (g !== this && g.vivo) aparta(g.p.x, g.p.z, .6); if (toco) c.mundo.separar(this.p, 0.3, 1.7, 0.36);
    return !this.camino.length;
  }
  /** Frases con pausa mínima para que no se pisen. */
  get calla() { return this.tHabla > 0; } habla(s: number) { this.tHabla = s; }
}
export function angulo(a: number) { return Math.atan2(Math.sin(a), Math.cos(a)); }
