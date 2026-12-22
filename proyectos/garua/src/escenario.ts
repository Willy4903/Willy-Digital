import type * as THREE from 'three';
import type { Mundo } from './mundo';
import type { Nav, Punto } from './nav';
import type { Guardia } from './guardia';
import type { Jugador } from './jugador';
import type { Arma } from './arma';
import type { Zona } from './nivel';

export interface Panel extends Punto { dir?: number }
export interface V3 { x: number; y: number; z: number }
export interface Cuadro { dt: number; t: number; cam: THREE.PerspectiveCamera; jugador: Jugador; arma: Arma; modo: string; conArma: boolean; mover: boolean }
/** Lo que el juego pide a un nivel, sea el de cajas grises o el definitivo. */
export interface Escenario {
  readonly tipo: 'cajas' | 'pasillo'; readonly mundo: Mundo; readonly nav: Nav; readonly guardia: Guardia; readonly paneles: Panel[]; readonly inicio: { x: number; z: number; yaw: number };
  /** Metas de la misión, en orden. Vacío si el nivel es de práctica. */
  readonly metas: V3[];
  zonaDe(x: number, z: number): Zona;
  aplicarEtapa(e: number): void;
  reiniciar(guardiaVivo: boolean): void;
  alarma(si: boolean): void;
  impacto(p: THREE.Vector3, n: THREE.Vector3): void;
  golpe(p: THREE.Vector3, d: THREE.Vector3): void;
  disparoJugador(cam: THREE.PerspectiveCamera): void;
  disparoGuardia(hasta: THREE.Vector3): void;
  /** Mueve puertas; devuelve la que empezó a abrirse, para que suene. */
  puertas(dt: number, cerca: Punto[]): Punto | null;
  tamano(w: number, h: number, escala: number): void;
  dibujar(c: Cuadro): void;
  /** Memoria gráfica estimada, en bytes. */
  memoria(): number;
  liberar(): void;
}
