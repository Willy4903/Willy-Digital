import * as THREE from 'three';
import type { Escena } from './escena';
import type { Juego } from '../juego';
import type { Estado } from '../guardia';

export interface Resultado { texto: string; escala: number; filas: [string, string][] }
interface Aviso { (texto: string, avance: number): void }
const ESPERA = () => new Promise<number>(r => requestAnimationFrame(r)), PI = Math.PI, n1 = (x: number) => x.toFixed(1).replace('.', ','), n2 = (x: number) => x.toFixed(2).replace('.', ',');

/**
 * Prueba de rendimiento en el teléfono. Primero dibuja ráfagas sin esperar a la pantalla, para saber cuántos milisegundos
 * cuesta cada parte aunque Safari limite a 60 cuadros por segundo. Con eso elige la resolución y la comprueba en un recorrido real.
 */
export class Medicion {
  private gl: WebGL2RenderingContext; private px = new Uint8Array(4); private t = 0; private cpu = 0; private cpuN = 0; cancelada = false;
  constructor(private e: Escena, private cam: THREE.PerspectiveCamera, private juego: Juego, private carga: { ms: number; prep: number; mb: number }, private breve = false) { this.gl = e.render.getContext() as WebGL2RenderingContext; }

  private cuadro(dt: number) { const a = performance.now(); this.t += dt; this.e.dibujar({ dt, t: this.t, cam: this.cam, jugador: this.juego.jugador, arma: this.juego.arma, conArma: true, mover: true, dano: 0 }); this.cpu += performance.now() - a; this.cpuN++; }
  /** Obliga a terminar todo lo pendiente: leer un píxel espera a la GPU. */
  private fin() { this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.px); }
  private async rafaga() {
    const previos = this.breve ? 1 : 3; for (let i = 0; i < previos; i++) this.cuadro(1 / 60); this.fin(); let N = previos, a = performance.now(); for (let i = 0; i < N; i++) this.cuadro(1 / 60); this.fin(); let ms = (performance.now() - a) / N;
    const meta = this.breve ? 60 : 320; N = Math.min(80, Math.max(this.breve ? 1 : 6, Math.round(meta / Math.max(ms, 1)))); let mejor = Infinity;
    for (let k = 0; k < (this.breve ? 1 : 2) && !this.cancelada; k++) { await ESPERA(); a = performance.now(); for (let i = 0; i < N; i++) this.cuadro(1 / 60); this.fin(); mejor = Math.min(mejor, (performance.now() - a) / N); } return mejor;
  }
  private guardia(i: number, x: number, z: number, dir: number, estado: Estado, vel = 0) { const c = this.e.cuerpos[i]; Object.assign(c.e, { p: { x, y: 0, z }, dir, vel, estado, alerta: estado === 'combate' || estado === 'corre_alarma', agachado: 0, quieto: 0, foco: estado === 'combate' ? { x: this.cam.position.x, y: 1.4, z: this.cam.position.z } : null }); c.g.visible = true; return c.e; }
  private ver(x: number, z: number, yaw: number, pitch: number) { this.cam.position.set(x, 1.62, z); this.cam.rotation.set(pitch, yaw, 0); this.cam.fov = 52; this.cam.updateProjectionMatrix(); }
  /** Dos vistas exigentes al aire libre: el patio con dos guardias de cerca, y un charco bajo la lluvia con la grúa al fondo. */
  private vista(k: number) { if (k === 0) { this.ver(.6, 20.4, .22, -.04); this.guardia(0, -.6, 17.4, PI, 'combate'); this.guardia(1, -3.6, 14.2, PI, 'patrulla', 1.4); } else { this.ver(-6.4, 5.0, -2.35, -.34); this.guardia(0, -1.8, 9.4, .6, 'patrulla', 1.4); this.guardia(1, 2.6, 14.6, .5, 'patrulla', 1.4); } }

  /** Devuelve null si se canceló; en ese caso deja el motor como estaba. */
  async correr(ancho: number, alto: number, aviso: Aviso): Promise<Resultado | null> {
    // En una pantalla de computadora las tres escalas se achican, para no pedir más de unos 3,7 millones de píxeles
    const u = Math.min(1, Math.sqrt(9.2e5 / (ancho * alto))), e = this.e, M = e.n.motor, base = { reflejo: true, resplandor: true, msaa: 4, escala: 1.5 * u }, R: Record<string, number> = {}; this.juego.empezar(1, null); e.figurantes = 2; e.alarma = false; for (const c of e.cuerpos) c.e.p.y = -9; let paso = 0; const total = 13;
    const mide = async (n: string, texto: string, v: number, op: Partial<typeof base> = {}, arma = true) => { if (this.cancelada) return; aviso(texto, .6 * paso++ / total); await ESPERA(); const antes = M.op.msaa; Object.assign(M.op, base, op); if (M.op.msaa !== antes) M.tamano(ancho, alto, 2 * u); this.vista(v); e.arma3d.cuerpo.visible = arma; R[n] = await this.rafaga(); e.arma3d.cuerpo.visible = true; await ESPERA(); };
    M.tamano(ancho, alto, 2 * u); await mide('calienta', 'Preparando', 0, { escala: u });
    for (const s of [1, 1.5, 2]) { await mide('a' + s, `Patio a escala ${n1(s * u)}`, 0, { escala: s * u }); await mide('b' + s, `Charco a escala ${n1(s * u)}`, 1, { escala: s * u }); }
    this.cpu = this.cpuN = 0; await mide('sinReflejo', 'Sin reflejo del piso', 0, { reflejo: false }); const cpu = this.cpu / Math.max(1, this.cpuN); await mide('sinBrillo', 'Sin resplandor', 0, { resplandor: false }); await mide('sinSuave', 'Sin suavizado de bordes', 0, { msaa: 0 }); await mide('sinArma', 'Sin arma', 0, {}, false); for (const c of e.cuerpos) c.e.p.y = -9; const vista = this.vista; this.vista = () => this.ver(.6, 20.4, .22, -.04); await mide('sinGuardias', 'Sin guardias', 0); this.vista = vista;
    Object.assign(M.op, base); M.tamano(ancho, alto, 2 * u); if (this.cancelada) { e.figurantes = 0; return null; } aviso('Midiendo la pantalla', .58);
    // Costo = fijo + por píxel. Se busca la escala que deja unos 4 ms libres de los 16,7
    const peor = (s: number) => Math.max(R['a' + s], R['b' + s]), s2 = [1, 2.25, 4], ys = [peor(1), peor(1.5), peor(2)], mx = (s2[0] + s2[1] + s2[2]) / 3, my = (ys[0] + ys[1] + ys[2]) / 3; let nu = 0, de = 0; for (let i = 0; i < 3; i++) { nu += (s2[i] - mx) * (ys[i] - my); de += (s2[i] - mx) ** 2; }
    const b = Math.max(nu / de, 1e-4), a = my - b * mx, menor = u < 1 ? .7 : 1, escala = Math.round(Math.min(2, Math.max(menor, Math.sqrt(Math.max(.01, (12.5 - a) / b)))) * u * 20) / 20; M.tamano(ancho, alto, 2 * u, escala); M.op.escala = escala; const refresco = await this.refresco(), rec = await this.recorrido(aviso); if (this.cancelada) { e.figurantes = 0; return null; }
    const o = [...rec].sort((x, y) => y - x), k = Math.max(1, Math.round(o.length * .01)), lento = o.slice(0, k).reduce((x, y) => x + y, 0) / k, media = rec.reduce((x, y) => x + y, 0) / rec.length, saltos = rec.filter(x => x > 25).length; e.figurantes = 0; return this.informe(R, u, { cpu, escala, refresco, fps: 1000 / media, lento: 1000 / lento, saltos, n: rec.length }, ancho, alto);
  }
  /** Ritmo de la pantalla sin carga: 16,7 ms es lo normal; 33 ms indica el modo de bajo consumo. */
  private async refresco() { let a = await ESPERA(); const d: number[] = []; for (let i = 0; i < 30; i++) { const b = await ESPERA(); d.push(b - a); a = b; } return d.sort((x, y) => x - y)[15]; }

  /** Recorrido automático de 20 segundos por el muelle y el patio, con patrulla, tiroteo, charcos, alarma y un guardia que corre hacia la cámara. */
  private async recorrido(aviso: Aviso) {
    const D = this.breve ? 1.5 : 20, d: number[] = [], e = this.e, suave = (x: number) => x * x * (3 - 2 * x), tramo = (a: number, b: number, t: number) => suave(Math.min(1, Math.max(0, (t - a) / (b - a)))), cam = this.cam; const g0 = this.guardia(0, 1.4, 21, PI, 'patrulla', 1.4); let t = 0, tiro = 0, previo = await ESPERA(), fase = 0; e.cuerpos[1].e.p.y = -9;
    while (t < D && !this.cancelada) {
      const ahora = await ESPERA(), ms = ahora - previo, dt = Math.min(.05, ms / 1000); previo = ahora; if (fase++ > 4) d.push(ms); t += dt; const T = t * 20 / D;
      const z = 33 - 9 * tramo(0, 8, T) - 8 * tramo(9.5, 14, T) - 8 * tramo(15, 20, T); cam.position.set(.4 - 3.2 * tramo(10, 18, T) + Math.sin(T * .5) * .3, 1.62 + Math.sin(T * 9) * .012, z); cam.rotation.set(-.03 - .32 * tramo(9, 11.5, T) * (1 - tramo(13, 14.5, T)), Math.sin(T * .7) * .3 + .2 * tramo(14, 18, T), 0); cam.updateMatrixWorld();
      if (T < 7) { g0.p.z = Math.min(z - 2.6, 21 + 1.4 * T * D / 20); g0.vel = 1.4; } else if (g0.estado !== 'caido') { g0.vel = 0; g0.estado = 'combate'; g0.alerta = true; g0.foco = { x: cam.position.x, y: 1.4, z }; if (T > 9.2) { g0.estado = 'caido'; g0.golpeDir = PI; } }
      if (T > 7 && T < 9.2 && (tiro -= dt * 20 / D) <= 0) { tiro = .28; e.disparoJugador(cam); g0.tiros++; g0.golpes++; e.impacto(new THREE.Vector3(g0.p.x - 1 + Math.random() * 2, .02, g0.p.z - 2 - Math.random()), new THREE.Vector3(0, 1, 0)); e.efectos.disparoLejano(e.cuerpos[0].g.boca, new THREE.Vector3(cam.position.x + .8, 1.5, z + 2)); }
      if (T > 14) { e.alarma = true; const g1 = e.cuerpos[1].e; if (g1.p.y < -5) this.guardia(1, -4.4, 2, PI, 'corre_alarma', 4.2); g1.p.z = Math.min(z - 1.9, 2 + 4.2 * (T - 14) * D / 20); if (g1.p.z >= z - 2) { g1.vel = 0; g1.estado = 'combate'; g1.foco = { x: cam.position.x, y: 1.4, z }; } }
      const p = this.juego.arma.pose; p.fase = T * 5; p.paso = .006; this.cuadro(dt); aviso('Recorrido de prueba', .6 + .4 * t / D);
    }
    e.alarma = false; return d.length ? d : [16.7];
  }

  private informe(R: Record<string, number>, u: number, r: { cpu: number; escala: number; refresco: number; fps: number; lento: number; saltos: number; n: number }, w: number, h: number): Resultado {
    const gl = this.gl, inf = gl.getExtension('WEBGL_debug_renderer_info'), gpu = inf ? String(gl.getParameter(inf.UNMASKED_RENDERER_WEBGL)) : 'n/d', ua = navigator.userAgent, v = /Version\/([\d.]+)/.exec(ua)?.[1], so = /OS ([\d_]+) like/.exec(ua)?.[1]?.replace(/_/g, '.'), f = new Date();
    const instalada = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true, ahorro = r.refresco > 25, dif = (k: string) => `${n1(R[k])} (${n1(R[k] - R['a1.5'])})`;
    const filas: [string, string][] = [
      ['Recorrido de 20 s', `${n1(r.fps)} fps; 1 % más lento, ${n1(r.lento)} fps; ${r.saltos} de ${r.n} cuadros pasaron de 25 ms`],
      ['Escala elegida', `${n2(r.escala)} (${Math.round(w * r.escala)} × ${Math.round(h * r.escala)})`],
      ['Patio con dos guardias', `${n1(R.a1)} / ${n1(R['a1.5'])} / ${n1(R.a2)} ms a escala ${n1(u)} / ${n1(1.5 * u)} / ${n1(2 * u)}`], ['Charco y lluvia', `${n1(R.b1)} / ${n1(R['b1.5'])} / ${n1(R.b2)} ms`],
      ['Sin reflejo', dif('sinReflejo') + ` ms a escala ${n1(1.5 * u)}`], ['Sin resplandor', dif('sinBrillo') + ' ms'], ['Sin suavizado', dif('sinSuave') + ' ms'], ['Sin arma', dif('sinArma') + ' ms'], ['Sin guardias', dif('sinGuardias') + ' ms'], ['Procesador', n1(r.cpu) + ' ms por cuadro'],
      ['Carga', `${n1(this.carga.mb)} MB en ${n1(this.carga.ms / 1000)} s, de ellos ${n1(this.carga.prep / 1000)} s preparando sombreadores`], ['Memoria gráfica estimada', Math.round(this.e.memoria() / 1048576) + ' MB'],
      ['Equipo', `${so ? 'iOS ' + so + ', ' : ''}${v ? 'Safari ' + v + ', ' : ''}${gpu}, ${w} × ${h} a ${n1(devicePixelRatio)}x${instalada ? ', instalada' : ', en el navegador'}${ahorro ? ', pantalla limitada a 30 (modo de bajo consumo)' : ''}`],
    ];
    const fecha = f.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + f.toTimeString().slice(0, 5); return { escala: r.escala, filas, texto: `Garúa, medición del muelle, ${fecha}\n` + filas.map(([a, b]) => `${a}: ${b}`).join('\n') };
  }
}
