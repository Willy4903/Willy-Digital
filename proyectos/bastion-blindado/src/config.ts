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
  { name: 'Costa', ground: '#2a2117', ground2: '#4a3a26', brick: '#d0693a', leaf: '#6fae45', frame: '#8a6a3c' },
  { name: 'Sierra', ground: '#1f1b24', ground2: '#3a3342', brick: '#b97845', leaf: '#9aa83c', frame: '#6d5a72' },
  { name: 'Selva', ground: '#0d1c12', ground2: '#1c3a24', brick: '#a96032', leaf: '#2e9e4b', frame: '#3f6a3a' },
  { name: 'Nevados', ground: '#101c2e', ground2: '#2a3f60', brick: '#a86a62', leaf: '#4f9486', frame: '#6c88aa' },
  { name: 'Ciudadela', ground: '#17171c', ground2: '#303038', brick: '#c04c38', leaf: '#5c9150', frame: '#6a6470' },
];
