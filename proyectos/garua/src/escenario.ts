import type * as THREE from 'three';
import type { Mundo } from './mundo';
import type { Nav, Punto } from './nav';
import type { Guardia } from './guardia';
import type { Jugador } from './jugador';
import type { Arma } from './arma';
import type { Zona } from './nivel';

export interface Panel extends Punto { dir?: number }
export interface V3 { x: number; y: number; z: number }
export interface Cuadro { dt: number; t: number; cam: THREE.PerspectiveCamera; jugador: Jugador; arma: Arma; modo: string; conArma: boolean; mover: boolean; dano: number }
/** Lo que el juego pide a un nivel, sea el de cajas grises o el definitivo. */
export interface Escenario {
  readonly tipo: 'cajas' | 'pasillo'; readonly mundo: Mundo; readonly nav: Nav; readonly guardia: Guardia; readonly paneles: Panel[]; readonly inicio: { x: number; z: number; yaw: number };
  /** Metas de la misión, en orden. Vacío si el nivel es de práctica: ahí el guardia caído se releva solo. */
  readonly metas: V3[];
  zonaDe(x: number, z: number): Zona;
  aplicarEtapa(e: number): void;
  reiniciar(guardiaVivo: boolean): void;
  alarma(si: boolean): void;
  impacto(p: THREE.Vector3, n: THREE.Vector3): void;
  golpe(p: THREE.Vector3, d: THREE.Vector3): void;
  disparoJugador(cam: THREE.PerspectiveCamera): void;
  disparoGuardia(hasta: THREE.Vector3): void;
  /** Hace entrar a otro guardia por un extremo que el jugador no esté viendo. Devuelve por dónde, o null si aún no se puede. */
  relevar(cam: THREE.PerspectiveCamera): 'este' | 'oeste' | null;
  /** Guardias caídos que otro puede encontrar. */
  readonly caidos: { x: number; z: number; visto: boolean }[];
  /** Mueve puertas; devuelve la que empezó a abrirse, para que suene. */
  puertas(dt: number, cerca: Punto[]): Punto | null;
  /** Reserva los búferes para la mayor resolución. `escala` luego dibuja en una parte de ellos, sin volver a pedir memoria. */
  tamano(w: number, h: number, maxima: number, techo?: number): void;
  escala(s: number): void;
  dibujar(c: Cuadro): void;
  /** Memoria gráfica estimada, en bytes. */
  memoria(): number;
  liberar(): void;
}
