import { CAMPAIGN } from '../levels/campaign';
import type { LevelDef } from '../types';
import type { Modifiers } from './game';

export type ModeId = 'campaign' | 'survival' | 'score' | 'challenge' | 'custom';

export interface Challenge {
  id: string;
  name: string;
  text: string;
  stage: number;
  mods: Modifiers;
}

export const CHALLENGES: Challenge[] = [
  { id: 'una-vida', name: 'Sin margen', text: 'Fase 5 con una sola vida.', stage: 4, mods: { oneLife: true } },
  { id: 'rayo', name: 'Tormenta veloz', text: 'Fase 10: todos los enemigos son veloces.', stage: 9, mods: { onlyKind: 'veloz' } },
  { id: 'expuesta', name: 'Baliza expuesta', text: 'Fase 14 sin el muro de la baliza.', stage: 13, mods: { exposedBase: true } },
  { id: 'austero', name: 'Sin suministros', text: 'Fase 21 sin potenciadores.', stage: 20, mods: { noPowers: true } },
  { id: 'colosos', name: 'Marcha de colosos', text: 'Fase 30: solo colosos.', stage: 29, mods: { onlyKind: 'coloso' } },
];

export const SCORE_TIME = 180;

export const levelFor = (stage: number): LevelDef => CAMPAIGN[stage];
