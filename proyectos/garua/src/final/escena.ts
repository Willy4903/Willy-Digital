import * as THREE from 'three';
import { Mundo, type Caja } from '../mundo';
import { Nav, type Punto } from '../nav';
import { CamaraVig } from '../camara';
import type { Guardia } from '../guardia';
import type { Jugador } from '../jugador';
import type { Arsenal, IdArma } from '../arsenal';
import { Nivel3D, type Clave } from './nivel3d';
import { Ambiente } from './ambiente';
import { Exterior } from './exterior';
import { Lote } from './recursos';
import { BLOQUES, PUERTAS, type Hueco, type Zona } from './plano';
import { Arma3D } from './arma3d';
import { Guardia3D, ModeloGuardia, type EstadoGuardia } from './guardia3d';
import { Efectos } from './efectos';
import { Vigias } from './vigias';

export interface Puerta extends Hueco { abierta: number; bloqueada: boolean; caja: Caja; tVacia: number; quiere: boolean }
export interface Panel extends Punto { dir?: number; bloque: string }
export interface Cuadro { dt: number; t: number; cam: THREE.PerspectiveCamera; jugador: Jugador; arma: Arsenal; conArma: boolean; mover: boolean; dano: number }
interface Cuerpo3D { g: Guardia3D; e: EstadoGuardia; de: Guardia | null }
const estado0 = (): EstadoGuardia => ({ p: { x: 0, y: -9, z: -7.5 }, dir: 0, vel: 0, estado: 'patrulla', alerta: false, agachado: 0, quieto: 0, tiros: 0, golpes: 0, golpeDir: 0, foco: null });

/** Linterna del arma: potencia y sitio respecto del ojo (derecha, abajo). */
const LINTERNA = { fuerza: 90, x: .10, y: -.09 };

/** La estación con acabado final: une el nivel, los choques, las puertas, los personajes, el arma y los efectos. */
export class Escena {
  readonly n: Nivel3D; readonly ext: Exterior; readonly mundo = new Mundo(); readonly nav: Nav; readonly puertas: Puerta[]; camaras: CamaraVig[] = []; paneles: Panel[] = []; guardias: Guardia[] = [];
  readonly cuerpos: Cuerpo3D[] = []; efectos!: Efectos; arma3d!: Arma3D; modelo!: ModeloGuardia; vigias!: Vigias; readonly personajes: Lote; alarma = false;
  /** Con la medición, los cuerpos siguen un guion en lugar de a la lógica. */
  figurantes = 0; private max = 2; private tFuego = 9; private fr = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private esf = new THREE.Sphere(new THREE.Vector3(), 1.25); private sh = new Float32Array(27); private cl: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() }; private tSombra = 0; private pv = new THREE.Vector3(); private listas = new Set<Zona>();

  constructor(readonly render: THREE.WebGLRenderer) {
    const n = this.n = new Nivel3D(render); n.visible = (a, b, c, d, e, f) => this.mundo.visible(a, b, c, d, e, f); new Ambiente(n); this.ext = new Exterior(n); this.personajes = new Lote(n.rec);
    this.puertas = PUERTAS.map(p => { const w = p.w / 2, y = p.y ?? 0, c = p.eje === 'x' ? this.mundo.agregar(p.x - w, p.x + w, y, y + p.h, p.z - .07, p.z + .07, true, 'puerta') : this.mundo.agregar(p.x - .07, p.x + .07, y, y + p.h, p.z - w, p.z + w, true, 'puerta'); return { ...p, abierta: 0, bloqueada: false, caja: c, tVacia: 9, quiere: false }; });
    this.nav = new Nav(this.mundo, () => new Set(this.puertas.filter(p => !p.bloqueada).map(p => p.caja)));
    const alc = n.alCargar, als = n.alSoltar;
    n.alCargar = b => { alc(b); for (const c of b.d.choques) this.mundo.agregar(c[0], c[1], c[2], c[3], c[4], c[5], c[6], b.id); const z = (Object.keys(BLOQUES) as Zona[]).find(z => BLOQUES[z].includes(b.id))!; for (const c of b.d.camaras) this.camaras.push(new CamaraVig(c.id, z, { x: c.p[0], y: c.p[1], z: c.p[2] }, c.rumbo, c.baja, .75, b.id === 'muelle' || b.id === 'hangar' ? 20 : 15)); for (const p of b.d.paneles) this.paneles.push({ ...p, bloque: b.id }); this.vigias?.testigos(this); };
    n.alSoltar = b => { als(b); this.mundo.quitar(b.id); this.camaras = this.camaras.filter(c => !b.d.camaras.some(k => k.id === c.id)); this.paneles = this.paneles.filter(p => p.bloque !== b.id); this.vigias?.testigos(this); };
  }
  /** Lo que se usa en todas las zonas: arma, manos, guardias y efectos. */
  async preparar(avance: (f: number) => void) {
    const l = this.personajes; l.avance = avance; const [a, m, v] = await Promise.all([Arma3D.cargar(this.n, l), ModeloGuardia.cargar(this.n, l), Vigias.cargar(this.n, l)]); this.arma3d = a; a.alMostrar = (id, p, t) => this.vigias.mostrar(id, p, t); this.modelo = m; this.vigias = v; this.efectos = new Efectos(this.n, this.mundo);
  }
  /** Las otras armas y la Lapa llegan con la partida en marcha: primero las que el jugador ya lleva. */
  async traerArmas(lleva: Iterable<IdArma> = []) { const l = this.personajes, a = this.arma3d; l.avance = () => {}; if (a.conLapa && a.tiene('pelicano') && a.tiene('hacha')) return; for (const k of lleva) await a.traer(k, l); await a.traerLapa(l); for (const k of ['colibri', 'cernicalo', 'hacha', 'tordo', 'pelicano'] as const) await a.traer(k, l); }
  /** Trae una zona. Con el juego en marcha, `suave` reparte el trabajo entre cuadros. */
  async traer(z: Zona, cam: THREE.Camera, avance: (f: number) => void = () => {}) { if (this.listas.has(z)) return; await this.n.cargarZona(z, avance); if (!this.n.zonas.has(z)) return; await this.n.motor.compilar(cam); await this.n.subirMallas(z); this.nav.recalcular(); this.listas.add(z); }
  tiene(z: Zona) { return this.listas.has(z); }
  soltar(z: Zona) { this.listas.delete(z); this.n.soltarZona(z); this.nav.recalcular(); }

  // ---------- Puertas ----------
  puerta(id: string) { return this.puertas.find(p => p.id === id)!; }
  cerrojo(id: string, si: boolean) { const p = this.puerta(id); if (p.bloqueada === si) return; p.bloqueada = si; this.nav.recalcular(); this.vigias?.testigos(this); }
  /** Abre lo que tenga a alguien cerca y cierra lo demás. Avisa cuál empieza a moverse, para que suene. */
  moverPuertas(dt: number, cerca: Punto[], suena: (p: Puerta, abre: boolean) => void) {
    for (const p of this.puertas) {
      const alc = p.doble ? 2.3 : 1.9, hay = !p.bloqueada && cerca.some(q => Math.abs(q.x - p.x) < (p.eje === 'x' ? p.w * .5 + .5 : alc) && Math.abs(q.z - p.z) < (p.eje === 'z' ? p.w * .5 + .5 : alc)); p.tVacia = hay ? 0 : p.tVacia + dt;
      const q = hay || (p.tVacia < 1.1 && p.abierta > .5 && !p.bloqueada); if (q !== p.quiere) { p.quiere = q; if (this.n.salas.has(p.a) || this.n.salas.has(p.b)) suena(p, q); }
      const antes = p.abierta; p.abierta = q ? Math.min(1, p.abierta + dt * 2.6) : Math.max(0, p.abierta - dt * 1.9); if (p.abierta !== antes) { const f = p.abierta; this.n.poner(p.id, f * f * (3 - 2 * f)); p.caja.activa = f < .72; }
    }
  }
  fijarPuerta(id: string, f: number) { const p = this.puerta(id); p.abierta = f; p.quiere = f > .5; p.tVacia = 9; p.caja.activa = f < .72; this.n.poner(id, f); }

  // ---------- Personajes ----------
  /** Reparte los modelos entre los guardias de la zona; al que no alcanza se le da el del más lejano. */
  asignar(guardias: Guardia[]) {
    this.guardias = guardias; for (const c of this.cuerpos) if (c.de && !guardias.includes(c.de)) this.suelta(c);
    for (const g of guardias) if (!this.cuerpos.some(c => c.de === g)) { let c = this.cuerpos.find(c => !c.de); if (!c) { const m = new Guardia3D(this.modelo); m.visible = false; m.linterna = 0; c = { g: m, e: estado0(), de: null }; this.cuerpos.push(c); } c.de = g; this.copia(c, null); c.g.visible = true; c.g.reiniciar(c.e); g.cuerpo = c.g; }
  }
  private suelta(c: Cuerpo3D) { if (c.de) c.de.cuerpo = null; c.de = null; c.e.p.y = -9; c.g.visible = false; c.g.linterna = 0; c.g.grupo.visible = false; c.g.ocultar(); }
  private copia(c: Cuerpo3D, foco: EstadoGuardia['foco']) { const g = c.de!, e = c.e; e.p.x = g.p.x; e.p.y = g.p.y; e.p.z = g.p.z; e.dir = g.dir; e.vel = g.vel; e.estado = g.estado; e.alerta = g.alerta; e.agachado = g.agachado; e.quieto = g.quieto; e.tiros = g.tiros; e.golpes = g.golpes; e.golpeDir = g.golpeDir; e.foco = foco; }
  /** Dónde quedó tendido un guardia. */
  centro(g: Guardia) { const c = this.cuerpos.find(c => c.de === g); return c && c.g.nivel >= 0 ? c.g.centro : this.pv.set(g.p.x, g.p.y, g.p.z); }

  // ---------- Disparos ----------
  impacto(p: THREE.Vector3, n: THREE.Vector3, tam = 1) { const s = this.n.salaEn(p.x, p.z).d.id, metal = s === 'hangar' || s === 'servidores' || s === 'muelle' ? n.y < .5 && !(s === 'hangar' && p.y < 2.4 && (p.x < 2.3 || p.x > 33.6)) && !(s === 'muelle' && p.z < .4) : n.y < -.5 || this.puertas.some(q => Math.abs(p.x - q.x) < (q.eje === 'x' ? q.w / 2 : .3) && Math.abs(p.z - q.z) < (q.eje === 'z' ? q.w / 2 : .3)); this.efectos.impacto(p, n, metal, this.n.motor.U.uT.value, tam); return metal; }
  golpe(p: THREE.Vector3, d: THREE.Vector3) { this.efectos.roce(p, d, this.n.motor.U.uT.value); }
  disparoJugador(cam: THREE.PerspectiveCamera, arma: IdArma = 'vencejo') { const a = this.arma3d; a.disparar(); this.tFuego = 0; if (cam.fov > 20) this.efectos.casquillo(cam, a.cuerpo.matrixWorld, a.proy.fov, a.expulsa, arma === 'pelicano' ? 2.1 : arma === 'cernicalo' ? 1.9 : 1); }
  disparoGuardia(g: Guardia, b: THREE.Vector3) { const c = this.cuerpos.find(c => c.de === g); if (c) this.efectos.disparoLejano(c.g.boca, b); }

  tamano(w: number, h: number, maxima: number, techo = maxima) { this.max = techo; this.n.motor.tamano(w, h, maxima, techo); }
  escala(s: number) { this.n.motor.op.escala = Math.min(s, this.max); }
  /** Cuánto esconde la penumbra en ese lugar, de 0 (bien iluminado) a 1. */
  penumbra(x: number, y: number, z: number) { this.n.luzEn(this.pv.set(x, y + 1.1, z), this.sh, this.cl, 1); const e = Math.max(0, this.sh[1]) + this.cl.color.y * .5; return 1 - Math.min(1, Math.max(0, (e - .10) / .55)); }

  /** Dibuja una vez todo lo que puede aparecer, para que Safari prepare los sombreadores durante la carga y no en pleno juego. */
  calentar(cam: THREE.PerspectiveCamera, jugador: Jugador, arma: Arsenal) {
    const M = this.n.motor, op = { ...M.op }; M.op.escala = .5; const f = new THREE.Vector3(-Math.sin(jugador.yaw), 0, -Math.cos(jugador.yaw)); this.disparoJugador(cam); this.efectos.disparoLejano(new THREE.Vector3().copy(cam.position).addScaledVector(f, 6), cam.position); this.impacto(new THREE.Vector3().copy(cam.position).addScaledVector(f, 3), new THREE.Vector3(0, 1, 0));
    for (const c of this.cuerpos) c.e.tiros++; for (let i = 0; i < 2; i++) this.dibujar({ dt: .001, t: .02 * i, cam, jugador, arma, conArma: true, mover: true, dano: 0 }); Object.assign(M.op, op); this.efectos.limpiar(); this.arma3d.reposo(); this.tFuego = 9;
  }

  dibujar({ dt, t, cam, jugador, arma, conArma, mover, dano }: Cuadro) {
    const n = this.n, M = n.motor, U = M.U, d = mover ? dt : 0, S = [...n.salas.values()]; n.alarma += (+this.alarma - n.alarma) * (1 - Math.exp(-5 * d)); n.actualizar(d, t); cam.updateMatrixWorld(); for (const s of S) { s.U.uLin.value[0].w = s.U.uLin.value[1].w = s.U.uDes.value.w = 0; } U.uNBulto.value = 0;
    n.mirar(cam, d); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const o = cam.position, orden: { c: Cuerpo3D; d: number }[] = [];
    for (const c of this.cuerpos) {
      if (!this.figurantes) { if (!c.de) continue; this.copia(c, c.de.foco(jugador)); } if (c.e.p.y < -5) { c.g.ocultar(); continue; }
      const s = n.salaEn(c.e.p.x, c.e.p.z), dd = Math.hypot(c.e.p.x - o.x, c.e.p.z - o.z); if (!s.visible && dd > 5) { c.g.ocultar(); c.g.pendiente += d; continue; } const y = c.g.nivel < 0 ? c.e.p.y : c.e.p.y; this.esf.center.set(c.g.nivel < 0 ? c.e.p.x : c.g.centro.x, y + .9, c.g.nivel < 0 ? c.e.p.z : c.g.centro.z); c.g.visible = s.visible && this.fr.intersectsSphere(this.esf); orden.push({ c, d: dd });
    }
    orden.sort((a, b) => a.d - b.d);
    for (const { c } of orden) {
      const g = c.g, e = c.e; g.grupo.visible = true; g.actualizar(d + g.pendiente, e, cam, r => this.mundo.rayo(e.p.x, e.p.y + .45, e.p.z, -Math.sin(r), 0, -Math.cos(r), 3.2)?.t ?? 3.2); g.pendiente = 0; g.aporta(); const s = g.sala; if (!s) continue;
      if (g.linterna > 0) { g.alumbra(s); for (const p of s.pasos) if ((!p.puerta || n.abertura.get(p.puerta)! > .3) && p.c.distanceToSquared(g.lampara) < 16) g.alumbra(p.a === s ? p.b : p.a); }
      if (g.fuego > 0) for (const q of S) if (q.visible) q.U.uDes.value.set(g.boca.x, g.boca.y, g.boca.z, 6 * g.fuego);
    }
    // Se enciende al apuntar con cualquier arma de fuego y se apaga al bajar la mira
    { const m = conArma ? THREE.MathUtils.smoothstep(arma.mira, .1, .6) : 0, e = cam.matrixWorld.elements, { x, y, fuerza } = LINTERNA; U.uMia.value.set(o.x + e[0] * x + e[4] * y, o.y + e[1] * x + e[5] * y, o.z + e[2] * x + e[6] * y, fuerza * m); U.uMiaD.value.set(-e[8], -e[9], -e[10]); }
    const a = this.arma3d; a.grupo.visible = conArma; this.tFuego += d; if (conArma) { a.actualizar(d, cam, arma.pose); a.sombras(); const f = Math.max(0, 1 - this.tFuego / .045); if (f > 0) { const k = arma.actual === 'vencejo' ? 1.1 : arma.actual === 'cernicalo' ? 1.6 : 5; for (const q of S) if (q.visible && q.U.uDes.value.w <= 0) q.U.uDes.value.set(o.x - Math.sin(cam.rotation.y) * .75, o.y - .08, o.z - Math.cos(cam.rotation.y) * .75, k * f); } }
    // Los objetos sueltos usan la luz de la sala de la cámara: se copia otra vez, ya con linternas y destellos
    const q = n.actual.U; for (let i = 0; i < 2; i++) { M.sala.uLin.value[i].copy(q.uLin.value[i]); M.sala.uLinD.value[i].copy(q.uLinD.value[i]); } M.sala.uDes.value.copy(q.uDes.value);
    if ((this.tSombra -= d) <= 0) { this.tSombra = .2; const p = jugador.p; jugador.sombra += (this.penumbra(p.x, p.y, p.z) - jugador.sombra) * .5; }
    this.vigias.actualizar(d, t, cam, this.camaras); this.efectos.actualizar(d); M.acabado.uniforms.uF.value.w = dano; M.visor(conArma ? arma.lente : 0); M.dibujar(cam); n.rec.cuadro();
  }
  memoria() { return this.n.bytes + this.personajes.bytes + 512 * 512 * 8; }
  liberar() { for (const c of this.cuerpos) c.g.liberar(); this.efectos?.liberar(); this.arma3d?.liberar(); this.vigias?.liberar(); this.personajes.liberar(); this.n.liberar(); }
}
