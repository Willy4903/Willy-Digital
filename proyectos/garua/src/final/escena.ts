import * as THREE from 'three';
import { Mundo } from '../mundo';
import { Nav } from '../nav';
import { Guardia } from '../guardia';
import type { Cuadro, Escenario, Panel } from '../escenario';
import type { Jugador } from '../jugador';
import type { Arma } from '../arma';
import { Pasillo } from './pasillo';
import { Arma3D } from './arma3d';
import { Guardia3D, ModeloGuardia, type EstadoGuardia } from './guardia3d';
import { Efectos } from './efectos';

const PI = Math.PI, LEJOS = 15.6;
/** Ronda del pasillo: se detiene ante la cortina metálica y en cada extremo. */
const RONDA = () => [{ x: 4.2, z: -7.7 }, { x: -1.4, z: -7.3 }, { x: -LEJOS, z: -7.5 }, { x: 9.4, z: -7.6 }];
interface Cuerpo { g: Guardia3D; e: EstadoGuardia; libre: boolean }
const estado0 = (): EstadoGuardia => ({ p: { x: 0, y: -9, z: -7.5 }, dir: 0, vel: 0, estado: 'patrulla', alerta: false, agachado: 0, quieto: 0, tiros: 0, golpes: 0, golpeDir: 0, foco: null });
/** El pasillo sur con acabado final, jugable: colisiones, guardia, arma, efectos y dibujo. */
export class EscenaFinal implements Escenario {
  readonly tipo = 'pasillo'; readonly mundo = new Mundo(); readonly nav: Nav; readonly guardia: Guardia; readonly metas = []; readonly inicio = { x: 16.4, z: -7.5, yaw: PI / 2 };
  readonly paneles: Panel[] = [{ x: 7.15, z: -8.35, dir: 0 }, { x: -7.85, z: -8.35, dir: 0 }];
  readonly efectos: Efectos; readonly cuerpos: Cuerpo[] = []; private vivo = 0; private si = false; private tFuego = 9; private fr = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private esf = new THREE.Sphere(new THREE.Vector3(), 1.25); private max = 2;
  /** Mayor que cero cuando la medición mueve a los guardias por guion en lugar de la lógica del juego. */
  figurantes = 0; readonly caidos: { x: number; z: number; visto: boolean }[] = [];

  static async cargar(render: THREE.WebGLRenderer, avance: (f: number) => void) {
    const p = await Pasillo.cargar(render, f => avance(f * .72)); const c = p.cargador, h = c.hechos, n = c.total; c.avance = () => avance(.72 + .26 * (c.hechos - h) / Math.max(1, c.total - n));
    const [a, m] = await Promise.all([Arma3D.cargar(p, c), ModeloGuardia.cargar(p, c)]); c.cerrar(); return new EscenaFinal(render, p, a, m);
  }
  constructor(readonly render: THREE.WebGLRenderer, readonly pasillo: Pasillo, readonly arma3d: Arma3D, readonly modelo: ModeloGuardia) {
    const m = this.mundo, A = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, op = true) => m.agregar(x0, x1, y0, y1, z0, z1, op); A(-19, 19, -.4, 0, -11, -5); A(-19, 19, 3, 3.4, -11, -5); A(-19, -2.85, 0, 3, -9.4, -8.85); A(-.15, 19, 0, 3, -9.4, -8.85); A(-2.85, -.15, 0, 3, -10.3, -9.72); A(-2.85, -.15, 2.7, 3, -9.72, -8.85); A(-19, 19, 0, 3, -6.15, -5.6); A(-18.4, -17.85, 0, 3, -9.4, -5.6); A(17.85, 18.4, 0, 3, -9.4, -5.6);
    for (const x of [-11.6, 2.4, 11]) A(x - .25, x + .25, 0, 3, -8.85, -8.40); for (const c of pasillo.luz.choques) A(c[0], c[1], c[2], c[3], c[4], c[5], c[6]); this.nav = new Nav(m, []);
    this.guardia = new Guardia(RONDA()); this.efectos = new Efectos(pasillo); for (let i = 0; i < 3; i++) { const g = new Guardia3D(modelo); g.visible = false; g.linterna = 0; this.cuerpos.push({ g, e: estado0(), libre: true }); }
  }
  zonaDe() { return 'pasillos' as const; } aplicarEtapa() {} puertas() { return null; }

  /** Pone un guardia nuevo en otro cuerpo; el anterior se queda donde cayó. */
  private relevo() { const a = this.cuerpos[this.vivo]; if (a.e.estado === 'caido' && a.e.p.y > -5) this.caidos.push({ x: a.g.centro.x, z: a.g.centro.z, visto: false }); if (this.caidos.length > this.cuerpos.length - 1) this.caidos.shift(); a.libre = false; this.vivo = (this.vivo + 1) % this.cuerpos.length; const c = this.cuerpos[this.vivo]; c.libre = false; this.copia(c.e, null); c.g.visible = true; c.g.reiniciar(c.e); this.guardia.cuerpo = c.g; }
  reiniciar(vivo: boolean) { const g = this.guardia; g.ronda = RONDA(); for (const c of this.cuerpos) { c.g.visible = false; c.g.linterna = 0; c.e.p.y = -9; } g.colocar(vivo); this.caidos.length = 0; this.cuerpos[this.vivo].e.estado = 'patrulla'; this.relevo(); this.efectos.limpiar(); this.arma3d.reposo(); this.tFuego = 9; this.figurantes = 0; this.pasillo.alarma = 0; }
  /** Los extremos del pasillo hacen de puerta: solo entra alguien por el que quede lejos y fuera de la vista. */
  relevar(cam: THREE.PerspectiveCamera) {
    this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const o = cam.position, op = [-LEJOS, LEJOS - 1].filter(x => Math.abs(x - o.x) > 7 && !this.fr.intersectsSphere(this.esf.set(this.esf.center.set(x, .9, -7.5), 1.25))); if (!op.length) return null;
    const l = op.sort((a, b) => Math.abs(b - o.x) - Math.abs(a - o.x))[0], g = this.guardia; g.ronda = [{ x: l, z: -7.5 }, { x: -l * .8, z: -7.6 }]; g.colocar(true); g.dir = l < 0 ? -PI / 2 : PI / 2; this.relevo(); return l < 0 ? 'oeste' as const : 'este' as const;
  }
  alarma(si: boolean) { this.si = si; }
  private metal(p: THREE.Vector3, n: THREE.Vector3) { const v = (x: number, c: number, a: number) => Math.abs(x - c) < a; return n.z > .5 ? (p.y < 2.4 && (v(p.x, -9, .8) || v(p.x, 6, .8))) || v(p.x, -1.5, 1.35) : n.z < -.5 ? p.y < 2.4 && (v(p.x, -14, .8) || v(p.x, -6, .8) || v(p.x, 8, .8)) : n.y < -.5; }
  impacto(p: THREE.Vector3, n: THREE.Vector3) { if (p.z < -9.75) p.z = -9.775; this.efectos.impacto(p, n, this.metal(p, n), this.pasillo.motor.U.uT.value); }
  golpe(p: THREE.Vector3, d: THREE.Vector3) { this.efectos.roce(p, d, this.pasillo.motor.U.uT.value); }
  disparoJugador(cam: THREE.PerspectiveCamera) { const a = this.arma3d; a.disparar(); this.tFuego = 0; this.efectos.casquillo(cam, a.cuerpo.matrixWorld, a.proy.fov); }
  disparoGuardia(b: THREE.Vector3) { this.efectos.disparoLejano(this.cuerpos[this.vivo].g.boca, b); }

  private copia(e: EstadoGuardia, foco: EstadoGuardia['foco']) { const g = this.guardia; e.p.x = g.p.x; e.p.y = g.p.y; e.p.z = g.p.z; e.dir = g.dir; e.vel = g.vel; e.estado = g.estado; e.alerta = g.alerta; e.agachado = g.agachado; e.quieto = g.quieto; e.tiros = g.tiros; e.golpes = g.golpes; e.golpeDir = g.golpeDir; e.foco = foco; }
  tamano(w: number, h: number, maxima: number, techo = maxima) { this.max = techo; this.pasillo.motor.tamano(w, h, maxima, techo); }
  escala(s: number) { this.pasillo.motor.op.escala = Math.min(s, this.max); }
  /** Dibuja una vez todo lo que puede aparecer, para que Safari prepare los sombreadores durante la carga y no en pleno juego. */
  calentar(cam: THREE.PerspectiveCamera, jugador: Jugador, arma: Arma) {
    const M = this.pasillo.motor, op = { ...M.op }; M.op.escala = .5; this.reiniciar(true); this.figurantes = 1; cam.position.set(4, 1.62, -7.5); cam.rotation.set(-.1, PI / 2, 0); cam.updateMatrixWorld();
    this.cuerpos.forEach((c, i) => { c.g.visible = true; c.g.reiniciar(c.e); Object.assign(c.e, { estado: 'combate', alerta: true, dir: -PI / 2 }); c.e.tiros++; c.e.p = { x: 1.5 - i * 6, y: 0, z: -7.5 }; }); this.disparoJugador(cam); this.efectos.disparoLejano(new THREE.Vector3(-3, 1.4, -7.5), new THREE.Vector3(3, 1.5, -7.2)); this.impacto(new THREE.Vector3(1, 1.5, -8.85), new THREE.Vector3(0, 0, 1));
    for (let i = 0; i < 2; i++) this.dibujar({ dt: .001, t: .02 * i, cam, jugador, arma, modo: 'carga', conArma: true, mover: true, dano: 0 }); Object.assign(M.op, op); this.reiniciar(true);
  }

  dibujar({ dt, t, cam, jugador, arma, conArma, mover, dano }: Cuadro) {
    const P = this.pasillo, M = P.motor, U = M.U, d = mover ? dt : 0; P.alarma += (+this.si - P.alarma) * (1 - Math.exp(-5 * d)); P.actualizar(d, t); U.uNBulto.value = 0; U.uDes.value.w = 0; U.uLin.value[0].w = U.uLin.value[1].w = 0; cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if (!this.figurantes) this.copia(this.cuerpos[this.vivo].e, this.guardia.foco(jugador)); let l = 0;
    for (const c of this.cuerpos) {
      if (c.e.p.y < -5) { c.g.grupo.visible = false; c.g.visible = false; c.g.actualizar(0, c.e, cam, () => 3); continue; } c.g.grupo.visible = true; this.esf.center.set(c.g.nivel < 0 ? c.e.p.x : c.g.centro.x, c.e.p.y + .9, c.g.nivel < 0 ? c.e.p.z : c.g.centro.z); c.g.visible = this.fr.intersectsSphere(this.esf);
      c.g.actualizar(d, c.e, cam, r => this.mundo.rayo(c.e.p.x, c.e.p.y + .45, c.e.p.z, -Math.sin(r), 0, -Math.cos(r), 3.2)?.t ?? 3.2); if (c.g.linterna > 0 && l < 2) c.g.aporta(l++); else c.g.aporta(9);
    }
    const a = this.arma3d; a.grupo.visible = conArma; this.tFuego += d; if (conArma) { a.actualizar(d, cam, arma.pose); a.sombras(); const f = Math.max(0, 1 - this.tFuego / .045); if (f > 0 && U.uDes.value.w <= 0) U.uDes.value.set(cam.position.x - Math.sin(cam.rotation.y) * .75, cam.position.y - .08, cam.position.z - Math.cos(cam.rotation.y) * .75, 1.1 * f); }
    this.efectos.actualizar(d); M.acabado.uniforms.uF.value.w = dano; M.dibujar(cam);
  }
  memoria() { return this.pasillo.cargador.bytes + this.pasillo.motor.bytes + 512 * 512 * 8; }
  liberar() { for (const c of this.cuerpos) c.g.liberar(); this.efectos.liberar(); this.arma3d.liberar(); this.pasillo.liberar(); }
}
