import type { EnemyKind, PowerKind } from './types';

export const COLS = 17;
export const ROWS = 13;
/** Cada casilla se divide en 2x2 celdas, que es la unidad de destrucción. */
export const W = COLS * 2;
export const H = ROWS * 2;
export const TANK = 2;

export const ENEMY_SPAWNS: Array<[number, number]> = [[0, 0], [8, 0], [16, 0]];
export const PLAYER_SPAWNS: Array<[number, number]> = [[5, 12], [11, 12]];
export const DEFAULT_BASE: [number, number] = [8, 12];

export const ENEMY_STATS: Record<EnemyKind, { speed: number; hp: number; shot: number; cooldown: number; score: number; label: string }> = {
  explorador: { speed: 4.0, hp: 1, shot: 13, cooldown: 1.5, score: 100, label: 'Explorador' },
  veloz: { speed: 7.4, hp: 1, shot: 15, cooldown: 1.3, score: 200, label: 'Veloz' },
  artillero: { speed: 4.8, hp: 2, shot: 23, cooldown: 0.95, score: 300, label: 'Artillero' },
  coloso: { speed: 3.4, hp: 4, shot: 16, cooldown: 1.4, score: 400, label: 'Coloso' },
};

export const PLAYER_SPEED = 6.6;
export const PLAYER_SHOT = [15, 23, 23, 25];
export const EXTRA_LIFE_EVERY = 20000;

export const POWER_LABEL: Record<PowerKind, string> = {
  mejora: 'Mejora de cañón',
  vida: 'Vida extra',
  onda: 'Onda de choque',
  pausa: 'Pausa táctica',
  fortin: 'Fortín',
  escudo: 'Escudo',
};

export const REGIONS = [
  { name: 'Costa', ground: 0xc9a66b, ground2: 0xb8935a, brick: 0xb4532f, sky: 0x1b2a3f, leaf: 0x5f8f3a },
  { name: 'Sierra', ground: 0x8d7a5c, ground2: 0x7a684d, brick: 0xa8613a, sky: 0x1d2540, leaf: 0x7d8c35 },
  { name: 'Selva', ground: 0x55703c, ground2: 0x466031, brick: 0x96542c, sky: 0x0f2a24, leaf: 0x1f7a3a },
  { name: 'Nevados', ground: 0xc3d0dc, ground2: 0xafbfce, brick: 0x8f5a50, sky: 0x18263c, leaf: 0x3f7566 },
  { name: 'Ciudadela', ground: 0x5d6066, ground2: 0x4f5258, brick: 0xaa4434, sky: 0x1a1726, leaf: 0x4d7740 },
];
