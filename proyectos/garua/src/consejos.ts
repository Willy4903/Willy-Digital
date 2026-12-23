import { ajustes, guardarAjustes } from './ajustes';
import type { Entrada } from './entrada';
import type { Juego } from './juego';
import { angulo } from './guardia';
import { tecla, type Accion } from './teclas';

interface Consejo { id: string; /** Se muestra cuando es verdad; deja de insistir después. */ si: (J: Juego, E: Entrada) => boolean; raton: string; tactil: string; dura?: number }
/** «{usar}» se cambia por la tecla vigente. Cada uno sale una sola vez, cuando viene al caso. */
const LISTA: Consejo[] = [
  { id: 'andar', si: J => J.jugador.recorrido - J.inicioRecorrido < 3 && J.mision.tiempo > .6, raton: '{adelante}{izquierda}{atras}{derecha} para caminar y el ratón para mirar. {correr} para correr.', tactil: 'Pulgar izquierdo para caminar, derecho para mirar. Empuja la palanca a fondo para correr.', dura: 7 },
  { id: 'ruta', si: J => J.mision.tiempo > 9 && !J.visto, raton: 'Sigue la línea del mapa: lleva al objetivo. {mapa} lo abre completo.', tactil: 'Sigue la línea del mapa: lleva al objetivo. Tócalo para verlo completo.', dura: 7 },
  { id: 'visor', si: J => J.zona === 'muelle' && J.arma.puede('cernicalo') && J.mision.tiempo > 17 && J.jugador.p.z > 24 && !J.visto, raton: '{arma4} saca el Cernícalo 7. {apuntar} mira por el visor, y {siguiente} acerca más.', tactil: 'En «Arma» elige el Cernícalo 7. «Apuntar» abre el visor de francotirador.', dura: 8 },
  { id: 'aliento', si: (J, E) => J.arma.lente > .9 && E.modo === 'raton', raton: 'Mantén {correr} para contener la respiración: la mira se queda quieta.', tactil: '', dura: 6 },
  { id: 'agachar', si: J => !J.visto && !J.jugador.agachado && J.guardias.some(g => g.vivo && g.zona === J.zona && J.marcado(g) > 0 && Math.hypot(g.p.x - J.jugador.p.x, g.p.z - J.jugador.p.z) < 15), raton: '{agachar} te agacha: casi no haces ruido y tardan el doble en verte.', tactil: '«Agachar»: casi no haces ruido y tardan el doble en verte.' },
  { id: 'espalda', si: J => J.guardias.some(g => g.vivo && !g.alerta && g.zona === J.zona && J.marcado(g) > 0 && Math.hypot(g.p.x - J.jugador.p.x, g.p.z - J.jugador.p.z) < 6 && Math.abs(angulo(Math.atan2(J.jugador.p.x - g.p.x, J.jugador.p.z - g.p.z) - g.dir)) < 1.2), raton: 'Está de espaldas: {golpe} lo derriba en silencio con el cuchillo.', tactil: 'Está de espaldas: «Cuchillo» lo derriba en silencio.' },
  { id: 'camara', si: J => J.arma.lapa < .1 && !!J.apuntada, raton: 'Mantén {usar} para dejar la cámara en bucle con la Lapa.', tactil: 'Mantén el botón del centro para dejar la cámara en bucle.' },
  { id: 'recargar', si: J => { const a = J.arma, f = a.ficha; return !f.blanca && a.reserva[a.actual] > 0 && a.carga[a.actual] <= f.capacidad * .3 && a.recargando <= 0; }, raton: 'Quedan pocas balas en el cargador: {recargar} recarga.', tactil: 'Quedan pocas balas en el cargador: toca «Recargar».' },
  { id: 'filo', si: J => !!J.arma.ficha.blanca, raton: '{fuego} da un tajo y {apuntar} una estocada más lenta y más fuerte.', tactil: 'El botón de disparo da tajos; «Apuntar», una estocada más lenta y más fuerte.' },
  { id: 'alarma', si: J => J.alarma > 0, raton: 'Alarma: córtala en un panel (cuadro rojo del mapa) con {usar}, o escóndete hasta que termine.', tactil: 'Alarma: córtala en un panel (cuadro rojo del mapa) o escóndete hasta que termine.', dura: 7 },
  { id: 'vida', si: J => J.jugador.vida < 45, raton: 'Ponte a cubierto: la vida vuelve sola tras seis segundos sin recibir daño.', tactil: 'Ponte a cubierto: la vida vuelve sola tras seis segundos sin recibir daño.', dura: 6 },
];
/** Enseña de a poco: un consejo a la vez, en el momento en que sirve. */
export class Consejos {
  t = 0; private descanso = 1; private cada = 0; html = '';
  reiniciar() { this.t = 0; this.descanso = 1; }
  actualizar(dt: number, J: Juego, E: Entrada) {
    this.t -= dt; this.descanso -= dt; if (!ajustes.consejos || this.t > 0 || this.descanso > 0 || (this.cada -= dt) > 0) return; this.cada = .25;
    for (const c of LISTA) { const t = c[E.modo]; if (!t || ajustes.vistos.includes(c.id) || !c.si(J, E)) continue; ajustes.vistos.push(c.id); guardarAjustes(); this.html = conTeclas(t); this.t = c.dura ?? 5.5; this.descanso = this.t + 2.5; return; }
  }
}
const seguro = (t: string) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
/** Cambia «{accion}» por la tecla dibujada. */
export const conTeclas = (t: string) => seguro(t).replace(/\{(\w+)\}/g, (_, a) => `<kbd>${seguro(tecla(a as Accion))}</kbd> `).replace(/<\/kbd> ([.:,)])/g, '</kbd>$1');
