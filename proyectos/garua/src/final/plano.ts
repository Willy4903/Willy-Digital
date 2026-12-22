/** Plano de la estación: zonas que se cargan juntas, texturas que pide cada bloque y puertas que unen las salas. */
export type Zona = 'muelle' | 'base' | 'servidores' | 'hangar';
export const BLOQUES: Record<Zona, string[]> = { muelle: ['muelle'], base: ['sur', 'norte', 'oficinas', 'control'], servidores: ['servidores'], hangar: ['hangar'] };
const BASE = ['pared', 'piso', 'techo', 'metal', 'acero', 'franjas', 'objetos', 'letreros'];
const MAS = ['letrerosB', 'enseres', 'equipos', 'esmalte'];
export const TEXTURAS: Record<string, string[]> = { sur: BASE, norte: [...BASE, ...MAS], oficinas: [...BASE, ...MAS, 'baldosa', 'azulejo'], control: [...BASE, ...MAS, 'azulejo'], servidores: ['techo', 'metal', 'acero', 'franjas', 'objetos', 'letreros', 'losa', ...MAS], muelle: ['techo', 'metal', 'acero', 'franjas', 'objetos', 'letreros', 'patio', 'tablas', 'corrugado', 'concreto', ...MAS], hangar: ['techo', 'metal', 'acero', 'franjas', 'objetos', 'letreros', 'patio', 'corrugado', 'concreto', ...MAS] };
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
