/** Persistencia local. La interfaz es pequeña para poder sustituirla por una nube. */
import { COLS, ROWS } from '../config';
import { expandRow } from '../levels/parse';
import type { LevelDef } from '../types';

export interface Settings {
  music: number;
  sfx: number;
  muted: boolean;
  quality: 'auto' | 'baja' | 'media' | 'alta';
}

export interface Checkpoint {
  stage: number;
  players: 1 | 2;
  lives: number[];
  scores: number[];
  upgrades: number[];
}

export interface SaveData {
  unlocked: number;
  completed: boolean[];
  records: Record<string, number>;
  checkpoint: Checkpoint | null;
  settings: Settings;
  maps: LevelDef[];
}

const KEY = 'bastion.save.v1';

export const defaults = (): SaveData => ({
  unlocked: 0,
  completed: Array(35).fill(false),
  records: {},
  checkpoint: null,
  settings: { music: 0.5, sfx: 0.8, muted: false, quality: 'auto' },
  maps: [],
});

/** Valida un mapa importado o leído del almacenamiento. */
export function validMap(m: unknown): m is LevelDef {
  const l = m as LevelDef;
  return (
    !!l && typeof l.name === 'string' && Array.isArray(l.rows) && l.rows.length === ROWS &&
    l.rows.every((r) => typeof r === 'string' && (r.length === COLS || r.length === 9) && /^[.BSWIVnu]+$/.test(expandRow(r))) &&
    Array.isArray(l.enemies) && l.enemies.length === 4 && l.enemies.every((n) => Number.isInteger(n) && n >= 0 && n <= 50) &&
    (l.base === undefined || (Array.isArray(l.base) && l.base.length === 2 && l.base.every(Number.isInteger) && l.base[0] >= 0 && l.base[0] < COLS && l.base[1] >= 0 && l.base[1] < ROWS))
  );
}

export function load(): SaveData {
  const data = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<SaveData> | null;
    if (raw) {
      Object.assign(data, raw, { settings: { ...data.settings, ...raw.settings } });
      data.maps = (raw.maps ?? []).filter(validMap);
    }
  } catch {
    // Almacenamiento bloqueado o dañado: se juega sin progreso previo.
  }
  return data;
}

export function save(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Sin espacio o en modo privado.
  }
}

/** Guarda el récord y devuelve true si lo superó. */
export function record(data: SaveData, key: string, score: number): boolean {
  if (score <= (data.records[key] ?? 0)) return false;
  data.records[key] = score;
  return true;
}
