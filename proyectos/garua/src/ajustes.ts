const CLAVE = 'garua.ajustes', PARTIDA = 'garua.partida';
import type { Zona } from './final/plano';
import type { Guardado } from './arsenal';
/** `escala` es la resolución que dejó la última medición (0: sin medir). `giro`: 0 apagado, 1 solo al apuntar, 2 siempre; al 100 % la mira gira lo mismo que el teléfono.
 *  `mantener`: el clic derecho apunta mientras se tiene pulsado. `teclas` guarda solo lo que el jugador cambió. `botones`: tamaño, mano y sitio de los botones táctiles. `consejos`: los que ya salieron. */
export const ajustes = {
  dif: 1, sens: 100, sensraton: 100, sensmira: 70, sensvisor: 100, asist: 60, brillo: 100, giro: 0, sensgiro: 200, efectos: 100, musica: 70, vision: 52, calidad: 0, invertir: false, silencio: false, debug: false, escala: 0, mantener: true, manteneragachado: false, mapa: true, ruta: true, consejos: true,
  teclas: {} as Record<string, string[]>, botones: { tam: 100, zurdo: false, pos: {} as Record<string, [number, number]> }, vistos: [] as string[],
};
/** Punto de control: se guarda al entrar a una zona y al cumplir cada objetivo. */
export interface Partida {
  v: 2; dif: number; zona: Zona; x: number; y: number; z: number; yaw: number; hechos: string[]; tiempo: number; detecciones: number; disparos: number; aciertos: number; bajas: number; alarmas: number; muertes: number; caidos: string[]; tomadas: string[];
  arma: Guardado;
}

const leer = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const escribir = (k: string, v: unknown) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* almacenamiento bloqueado: se juega sin guardar */ } };

Object.assign(ajustes, leer(CLAVE) ?? {});
/** Dentro de claude.ai la dirección no pasa parámetros a la página: por eso también vale #debug. */
export const debugPorUrl = new URLSearchParams(location.search).get('debug') === '1' || location.hash === '#debug';
export const guardarAjustes = () => escribir(CLAVE, ajustes);
export const leerPartida = (): Partida | null => { const p = leer(PARTIDA); return p?.v === 2 ? p : null; };
export const guardarPartida = (p: Partida | null) => escribir(PARTIDA, p);
