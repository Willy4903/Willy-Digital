import { describe, expect, it } from 'vitest';
import { COLS, DEFAULT_BASE, ENEMY_SPAWNS, PLAYER_SPAWNS, ROWS } from '../src/config';
import { CAMPAIGN } from '../src/levels/campaign';
import { buildGrid, expandRow } from '../src/levels/parse';
import { findPath } from '../src/sim/ai';

describe('campaña', () => {
  it('tiene 35 fases con nombre y diseño únicos', () => {
    expect(CAMPAIGN).toHaveLength(35);
    expect(new Set(CAMPAIGN.map((l) => l.name)).size).toBe(35);
    expect(new Set(CAMPAIGN.map((l) => l.rows.join('|'))).size).toBe(35);
  });

  CAMPAIGN.forEach((level, i) => {
    it(`fase ${i + 1} (${level.name}) es válida y transitable`, () => {
      expect(level.rows).toHaveLength(ROWS);
      for (const row of level.rows) {
        expect([9, COLS]).toContain(row.length);
        expect(expandRow(row)).toMatch(/^[.BSWIVnu]{17}$/);
      }
      const { cells } = buildGrid(level);
      // La aparición central no debe tener un tiro casi libre sobre la baliza.
      const centro = level.rows.slice(1, 11).map((r) => expandRow(r)[8]);
      expect(centro.includes('S') || centro.filter((c) => c === 'B').length >= 3, 'columna central desprotegida').toBe(true);
      const goal: [number, number] = [DEFAULT_BASE[0] * 2, DEFAULT_BASE[1] * 2];
      for (const [c, r] of [...ENEMY_SPAWNS, ...PLAYER_SPAWNS]) {
        expect(findPath(cells, c * 2, r * 2, goal[0], goal[1]), `desde ${c},${r}`).not.toBeNull();
      }
    });
  });
});
