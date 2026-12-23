export type Dir = 0 | 1 | 2 | 3; // arriba, derecha, abajo, izquierda

export const enum Cell {
  Empty = 0,
  Brick = 1,
  Steel = 2,
  Water = 3,
  Ice = 4,
  Bush = 5,
}

export type EnemyKind = 'explorador' | 'veloz' | 'artillero' | 'coloso';
export type PowerKind = 'mejora' | 'vida' | 'onda' | 'pausa' | 'fortin' | 'escudo';

export interface LevelDef {
  name: string;
  /** 13 filas. 17 caracteres, o 9 que se reflejan (la columna 8 es el eje). */
  rows: string[];
  /** Cantidad de enemigos: explorador, veloz, artillero, coloso. */
  enemies: [number, number, number, number];
  region: number;
  /** Columna y fila de la baliza. */
  base?: [number, number];
}

export interface PlayerCommand {
  dir: Dir | null;
  fire: boolean;
}

export type GameEvent =
  | { type: 'shot'; x: number; y: number; dir: Dir; owner: number }
  | { type: 'brick'; cells: Array<[number, number]>; x: number; y: number }
  | { type: 'steel'; x: number; y: number; broken: boolean; cells: Array<[number, number]> }
  | { type: 'hit'; x: number; y: number }
  | { type: 'explode'; x: number; y: number; big: boolean }
  | { type: 'spawn'; x: number; y: number }
  | { type: 'powerAppear' }
  | { type: 'power'; kind: PowerKind; x: number; y: number; player: number }
  | { type: 'extraLife'; player: number }
  | { type: 'baseDown'; x: number; y: number }
  | { type: 'grid' }
  | { type: 'clear' }
  | { type: 'over'; reason: 'base' | 'lives' | 'time' };
