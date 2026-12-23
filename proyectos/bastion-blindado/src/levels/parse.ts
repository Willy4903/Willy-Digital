import { COLS, DEFAULT_BASE, ENEMY_SPAWNS, H, PLAYER_SPAWNS, ROWS, W } from '../config';
import { Cell, type LevelDef } from '../types';

export interface Grid {
  cells: Uint8Array;
  base: [number, number];
}

export const idx = (x: number, y: number) => y * W + x;

/** Devuelve la fila completa de 17 columnas. */
export function expandRow(row: string): string {
  if (row.length === COLS) return row;
  return row + [...row.slice(0, -1)].reverse().join('');
}

export function setTile(cells: Uint8Array, col: number, row: number, ch: string): void {
  const map: Record<string, Cell> = { B: Cell.Brick, S: Cell.Steel, W: Cell.Water, I: Cell.Ice, V: Cell.Bush, n: Cell.Brick, u: Cell.Brick };
  const value = map[ch] ?? Cell.Empty;
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const skip = (ch === 'n' && dy === 1) || (ch === 'u' && dy === 0);
      cells[idx(col * 2 + dx, row * 2 + dy)] = skip ? Cell.Empty : value;
    }
  }
}

/** Celdas del anillo que protege la baliza. */
export function baseRing([col, row]: [number, number]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let y = row * 2 - 1; y <= row * 2 + 2; y++) {
    for (let x = col * 2 - 1; x <= col * 2 + 2; x++) {
      const inner = x >= col * 2 && x < col * 2 + 2 && y >= row * 2 && y < row * 2 + 2;
      if (!inner && x >= 0 && y >= 0 && x < W && y < H) out.push([x, y]);
    }
  }
  return out;
}

export function buildGrid(level: LevelDef, ring = true): Grid {
  const cells = new Uint8Array(W * H);
  const base = level.base ?? DEFAULT_BASE;
  for (let r = 0; r < ROWS; r++) {
    const row = expandRow(level.rows[r] ?? '.'.repeat(COLS));
    for (let c = 0; c < COLS; c++) setTile(cells, c, r, row[c] ?? '.');
  }
  // Puntos de aparición y entorno de la baliza siempre libres.
  for (const [c, r] of [...ENEMY_SPAWNS, ...PLAYER_SPAWNS, base]) setTile(cells, c, r, '.');
  for (const [x, y] of baseRing(base)) cells[idx(x, y)] = ring ? Cell.Brick : Cell.Empty;
  return { cells, base };
}
