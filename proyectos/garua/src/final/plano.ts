/** Plano de la estación: zonas que se cargan juntas, texturas que pide cada bloque y puertas que unen las salas. */
export type Zona = 'muelle' | 'base' | 'servidores' | 'hangar';
export const BLOQUES: Record<Zona, string[]> = { muelle: ['muelle'], base: ['sur', 'norte', 'oficinas', 'control'], servidores: ['servidores'], hangar: ['hangar'] };
const BASE = ['pared', 'piso', 'techo', 'metal', 'acero', 'franjas', 'objetos', 'letreros'];
const MAS = ['letrerosB', 'enseres', 'equipos', 'esmalte'];
export const TEXTURAS: Record<string, string[]> = { sur: BASE, norte: [...BASE, ...MAS], oficinas: [...BASE, ...MAS, 'baldosa', 'azulejo'], control: [...BASE, ...MAS, 'azulejo'], servidores: ['techo', 'metal', 'acero', 'franjas', 'objetos', 'letreros', 'losa', ...MAS], muelle: ['metal', 'acero', 'franjas', 'objetos', 'patio', 'tablas', 'corrugado', 'concreto', 'letrerosB', 'equipos', 'esmalte'], hangar: ['techo', 'metal', 'acero', 'franjas', 'objetos', 'letreros', 'patio', 'corrugado', 'concreto', ...MAS] };
/** Materiales que solo traen color: los demás tienen también relieve y rugosidad. */
export const SOLO_COLOR = new Set(['letreros', 'letrerosB']);

/** `eje` es la dirección del muro. La hoja se desliza hacia `corre` (+1 o -1 sobre ese eje); `doble` abre hacia ambos lados. */
export interface Hueco { id: string; a: string; b: string; x: number; z: number; eje: 'x' | 'z'; w: number; h: number; corre?: 1 | -1; doble?: boolean; y?: number }
export const PUERTAS: Hueco[] = [
  { id: 'entrada', a: 'muelle', b: 'vestibulo', x: -6, z: 0, eje: 'x', w: 1.6, h: 2.4, corre: 1 },
  { id: 'esclusa', a: 'vestibulo', b: 'sur', x: -6, z: -6, eje: 'x', w: 1.6, h: 2.4, corre: 1 },
  { id: 'oeste', a: 'sur', b: 'oeste', x: -16.5, z: -9.4, eje: 'x', w: 2.4, h: 2.5, doble: true },
  { id: 'vestuario', a: 'sur', b: 'vestuario', x: -9, z: -9, eje: 'x', w: 1.6, h: 2.4, corre: -1 },
  { id: 'guardia', a: 'sur', b: 'guardia', x: 6, z: -9, eje: 'x', w: 1.6, h: 2.4, corre: -1 },
  { id: 'archivo', a: 'oeste', b: 'archivo', x: -15, z: -20, eje: 'z', w: 1.6, h: 2.4, corre: -1 },
  { id: 'archivo2', a: 'vestuario', b: 'archivo', x: -5, z: -16, eje: 'x', w: 1.6, h: 2.4, corre: -1 },
  { id: 'taquilla', a: 'guardia', b: 'laboratorio', x: 12, z: -17, eje: 'x', w: 1.6, h: 2.4, corre: -1 },
  { id: 'laboratorio2', a: 'laboratorio', b: 'norte', x: 6, z: -25, eje: 'x', w: 1.6, h: 2.4, corre: 1 },
  { id: 'hangar', a: 'servidores', b: 'hangar', x: 2, z: -40, eje: 'z', w: 2, h: 2.4, corre: -1 },
  { id: 'servidores', a: 'norte', b: 'servidores', x: -9, z: -28, eje: 'x', w: 1.6, h: 2.4, corre: -1 },
];

/** Cerraduras: puerta que cierra cada zona. Al cruzarla se traba detrás y la zona anterior sale de la memoria. */
export const PASO: Record<Exclude<Zona, 'muelle'>, { puerta: string; de: Zona; dentro: (x: number, z: number) => boolean; entrada: { x: number; z: number; yaw: number } }> = {
  base: { puerta: 'entrada', de: 'muelle', dentro: (_x, z) => z < -1.15, entrada: { x: -6, z: -1.5, yaw: 0 } },
  servidores: { puerta: 'servidores', de: 'base', dentro: (x, z) => z < -29.3 && x < 2, entrada: { x: -9, z: -29.5, yaw: 0 } },
  hangar: { puerta: 'hangar', de: 'servidores', dentro: x => x > 3.3, entrada: { x: 3.5, z: -40, yaw: -Math.PI / 2 } },
};
export const INICIO = { x: 0, z: 46.4, yaw: 0 };
export const zonaDe = (x: number, z: number): Zona => z > -.05 ? 'muelle' : z > -28 ? 'base' : x > 2 ? 'hangar' : 'servidores';

import type { Parada } from '../guardia';
import type { IdArma } from '../arsenal';
const PI = Math.PI;
/** Rondas. `dif` es la dificultad mínima en que aparece el guardia: 0 Llovizna, 1 Garúa, 2 Temporal. */
export const GUARDIAS: { id: string; zona: Zona; dif: number; ronda: Parada[] }[] = [
  { id: 'm1', zona: 'muelle', dif: 0, ronda: [{ x: 1.4, z: 25.4, pausa: 3.2, dir: PI }, { x: 4.6, z: 19.4, pausa: 1 }, { x: 4.4, z: 9.2, pausa: 2.4, dir: PI * .8 }, { x: -1.2, z: 15.6, pausa: 1.2 }] },
  { id: 'm2', zona: 'muelle', dif: 0, ronda: [{ x: -8.9, z: 21.6, pausa: 2.6, dir: PI }, { x: -14.0, z: 21.8, pausa: 1.4 }, { x: -14.4, z: 12.2, pausa: 2, dir: -PI / 2 }, { x: -8.9, z: 11.6, pausa: 1.6 }] },
  { id: 'm3', zona: 'muelle', dif: 0, ronda: [{ x: -4.4, z: 1.7, pausa: 6, dir: PI }, { x: 1.8, z: 2.7, pausa: 4, dir: PI }] },
  { id: 'm4', zona: 'muelle', dif: 2, ronda: [{ x: 9.3, z: 10.4, pausa: 2, dir: PI * .75 }, { x: 17.4, z: 11.0, pausa: 2 }, { x: 17.9, z: 2.2, pausa: 2.5 }, { x: 10.2, z: 2.0, pausa: 1.5 }] },
  { id: 'b1', zona: 'base', dif: 0, ronda: [{ x: -8.95, z: -4.35, pausa: 8, dir: -PI * .75 }, { x: -3.6, z: -4.6, pausa: 3, dir: PI * .8 }] },
  { id: 'b2', zona: 'base', dif: 0, ronda: [{ x: 4.2, z: -7.7, pausa: 2 }, { x: -1.4, z: -7.3, pausa: 2.4, dir: 0 }, { x: -13.6, z: -7.5, pausa: 2.2 }, { x: 14.4, z: -7.6, pausa: 2.4 }] },
  { id: 'b3', zona: 'base', dif: 0, ronda: [{ x: -16.5, z: -12.2, pausa: 2 }, { x: -16.5, z: -26.3, pausa: 1.6 }, { x: -2.4, z: -26.3, pausa: 2.2 }, { x: 7.2, z: -26.1, pausa: 2.4 }] },
  { id: 'b4', zona: 'base', dif: 0, ronda: [{ x: -13.7, z: -20.0, pausa: 2 }, { x: -8.45, z: -20.0, pausa: 1.2 }, { x: -8.45, z: -23.8, pausa: 3, dir: 0 }, { x: -5.3, z: -21.6, pausa: 3.4, dir: -PI / 2 }] },
  { id: 'b5', zona: 'base', dif: 0, ronda: [{ x: 2.6, z: -12.6, pausa: 9, dir: PI / 2 }, { x: 10.4, z: -11.2, pausa: 3, dir: -PI / 2 }, { x: 12.2, z: -15.3, pausa: 2 }] },
  { id: 'b6', zona: 'base', dif: 1, ronda: [{ x: 2.6, z: -23.2, pausa: 5, dir: 0 }, { x: 10.2, z: -23.2, pausa: 4, dir: 0 }, { x: 10.4, z: -19.3, pausa: 2 }] },
  { id: 'b7', zona: 'base', dif: 2, ronda: [{ x: -12.8, z: -11.4, pausa: 3 }, { x: -8.1, z: -11.2, pausa: 1.5 }, { x: -7.2, z: -14.2, pausa: 2.4 }] },
  { id: 's1', zona: 'servidores', dif: 0, ronda: [{ x: -9, z: -31.6, pausa: 2.2, dir: PI }, { x: -9, z: -41.0, pausa: 2.6, dir: 0 }] },
  { id: 's2', zona: 'servidores', dif: 0, ronda: [{ x: -15.15, z: -31.0, pausa: 1.6 }, { x: -15.15, z: -41.4, pausa: 2 }, { x: -2.85, z: -41.4, pausa: 1.8 }, { x: -2.85, z: -31.0, pausa: 1.4 }] },
  { id: 's3', zona: 'servidores', dif: 1, ronda: [{ x: -11.6, z: -43.4, pausa: 5, dir: PI }, { x: -6.2, z: -43.4, pausa: 4, dir: PI }] },
  { id: 's4', zona: 'servidores', dif: 2, ronda: [{ x: .45, z: -31.4, pausa: 2 }, { x: .45, z: -41.0, pausa: 3, dir: PI / 2 }] },
  { id: 'h1', zona: 'hangar', dif: 0, ronda: [{ x: 5.4, z: -36.6, pausa: 2.4 }, { x: 7.0, z: -43.6, pausa: 1.6 }, { x: 7.0, z: -57.2, pausa: 2.6 }] },
  { id: 'h2', zona: 'hangar', dif: 0, ronda: [{ x: 13.6, z: -39.2, pausa: 2 }, { x: 20.2, z: -39.0, pausa: 1.6 }, { x: 20.8, z: -57.4, pausa: 2.4 }, { x: 14.0, z: -57.2, pausa: 2 }] },
  { id: 'h3', zona: 'hangar', dif: 0, ronda: [{ x: 22.9, z: -48.0, pausa: 5, dir: -PI / 2 }, { x: 22.8, z: -59.4, pausa: 3, dir: -PI / 2 }] },
  { id: 'h4', zona: 'hangar', dif: 1, ronda: [{ x: 25.6, z: -34.6, pausa: 2 }, { x: 31.4, z: -39.6, pausa: 2.4 }, { x: 25.2, z: -40.6, pausa: 2 }] },
  { id: 'h5', zona: 'hangar', dif: 2, ronda: [{ x: 11.0, z: -52.6, pausa: 3 }, { x: 10.6, z: -43.0, pausa: 2 }, { x: 13.8, z: -46.0, pausa: 1.6 }] },
];
/** Por dónde entran los refuerzos cuando suena la alarma: solo donde el jugador no los vea aparecer. */
export const REFUERZOS: Record<Zona, { x: number; z: number }[]> = {
  muelle: [{ x: 20.3, z: 2.2 }, { x: -20.4, z: 2.4 }, { x: 13.6, z: 22.0 }], base: [{ x: 16.4, z: -7.5 }, { x: 7.8, z: -26.4 }, { x: -13.6, z: -14.6 }, { x: 13.6, z: -10.6 }],
  servidores: [{ x: -16.9, z: -29.4 }, { x: .9, z: -44.6 }, { x: -2.9, z: -29.8 }], hangar: [{ x: 32.6, z: -36.0 }, { x: 13.0, z: -29.8 }, { x: 8.6, z: -60.4 }, { x: 22.6, z: -31.0 }],
};

/** Cajas de munición, el armero de la sala de guardia y la hachuela del vestíbulo. */
export const MUNICION: { id: string; zona: Zona; x: number; y: number; z: number; arma?: IdArma }[] = [
  { id: 'armero', zona: 'base', x: 14.5, y: 1.0, z: -11.9, arma: 'pelicano' }, { id: 'hachuela', zona: 'base', x: -3.57, y: 1.4, z: -5.8, arma: 'hacha' }, { id: 'cm', zona: 'base', x: 8.95, y: .85, z: -12.62 }, { id: 'cs', zona: 'servidores', x: -13.9, y: .9, z: -29.1 }, { id: 'ch', zona: 'hangar', x: 14.6, y: .95, z: -49.6 }, { id: 'ch2', zona: 'hangar', x: 17.4, y: .95, z: -28.7 },
];
export type Suelo = 'madera' | 'mojado' | 'baldosa' | 'concreto' | 'metal' | 'tecnico';
/** Qué se pisa en cada lugar, para que los pasos suenen distinto. */
export function suelo(x: number, y: number, z: number): Suelo {
  if (z > 24) return 'madera'; if (z > 0) return 'mojado'; if (x > 2 && z < -28) return y > .2 ? 'metal' : 'concreto'; if (z < -28) return y > .1 ? 'metal' : 'tecnico'; if ((z > -6 && x < -2) || (x < -3 && x > -15 && z < -9 && z > -25)) return 'baldosa'; return 'concreto';
}
