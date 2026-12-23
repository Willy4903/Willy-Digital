import { describe, expect, it } from 'vitest';
import { baseRing } from '../src/levels/parse';
import { record, defaults, validMap } from '../src/save/storage';
import { Game, type Tank } from '../src/sim/game';
import { Cell, type LevelDef, type PlayerCommand } from '../src/types';

const DT = 1 / 60;
const empty = (rows: Record<number, string> = {}): LevelDef => ({
  name: 'prueba', region: 0, enemies: [1, 0, 0, 0],
  rows: Array.from({ length: 13 }, (_, i) => rows[i] ?? '.'.repeat(17)),
});
const IDLE: PlayerCommand = { dir: null, fire: false };
const run = (g: Game, seconds: number, cmd: PlayerCommand[] = [IDLE, IDLE]) => {
  for (let i = 0; i < seconds / DT; i++) g.update(DT, cmd);
};
/** Partida sin enemigos en cola, con el jugador ya materializado. */
function solo(level = empty(), players: 1 | 2 = 1): Game {
  const g = new Game({ level, stage: 0, players, seed: 1, mods: { infinite: true } });
  g.mods.infinite = false;
  // Un enemigo en cola que nunca aparece evita que la fase se dé por superada.
  g.queue.length = 0;
  g.queue.push('explorador');
  (g as unknown as { spawnTimer: number }).spawnTimer = 1e9;
  for (const t of g.tanks) t.spawning = 0;
  return g;
}
const me = (g: Game, p = 0) => g.tanks.find((t) => t.player === p) as Tank;
/** Columna de la fila 8 sobre el punto de aparición del jugador 1. */
const above = (ch: string) => empty({ 8: '.....' + ch + '...........' });
const at = (g: Game, x: number, y: number) => g.cells[y * 34 + x];

describe('terrenos', () => {
  it('el adobe se destruye a disparos', () => {
    const g = solo(above('B'));
    me(g).cooldown = 0;
    g.fire(me(g));
    run(g, 0.5);
    expect(at(g, 10, 17)).toBe(Cell.Empty);
    expect(at(g, 11, 17)).toBe(Cell.Empty);
    expect(at(g, 10, 16)).toBe(Cell.Brick);
  });

  it('el acero resiste salvo con la mejora máxima', () => {
    const g = solo(above('S'));
    g.fire(me(g));
    run(g, 0.5);
    expect(at(g, 10, 17)).toBe(Cell.Steel);
    me(g).upgrade = 3;
    g.fire(me(g));
    run(g, 0.5);
    expect(at(g, 10, 17)).toBe(Cell.Empty);
  });

  it('el agua detiene vehículos pero no proyectiles', () => {
    const g = solo(empty({ 10: '.....W...........', 8: '.....B...........' }));
    run(g, 2, [{ dir: 0, fire: false }]);
    expect(me(g).y).toBe(22);
    g.fire(me(g));
    run(g, 0.6);
    expect(at(g, 10, 17)).toBe(Cell.Empty);
  });

  it('el hielo prolonga el desplazamiento y el terreno libre no', () => {
    const slide = (ch: string) => {
      const g = solo(empty(Object.fromEntries([7, 8, 9, 10, 11, 12].map((r) => [r, `.....${ch}...........`]))));
      run(g, 0.3, [{ dir: 0, fire: false }]);
      const y = me(g).y;
      run(g, 0.6);
      return y - me(g).y;
    };
    expect(slide('I')).toBeGreaterThan(1);
    expect(slide('.')).toBe(0);
  });
});

describe('combate', () => {
  it('destruir la baliza causa la derrota', () => {
    const g = solo();
    const t = me(g);
    for (const [x, y] of baseRing(g.base)) g.cells[y * 34 + x] = Cell.Empty;
    t.x = 12;
    t.y = 24;
    t.dir = 1;
    g.fire(t);
    run(g, 3);
    expect(g.baseAlive).toBe(false);
    expect(g.state).toBe('over');
    expect(g.overReason).toBe('base');
  });

  it('al eliminar todos los enemigos se supera la fase', () => {
    const g = new Game({ level: empty(), stage: 0, players: 1, seed: 1 });
    run(g, 1.5);
    g.applyPower(me(g), 'onda');
    run(g, 3);
    expect(g.state).toBe('clear');
    expect(g.remaining).toBe(0);
  });

  it('sin vidas termina la partida', () => {
    const g = new Game({ level: empty(), stage: 0, players: 1, lives: [1], seed: 1 });
    run(g, 1);
    const t = me(g);
    t.shield = 0;
    g.bullets.push({ id: 999, x: t.x + 1, y: t.y - 0.5, dir: 2, speed: 12, owner: -5, player: -1, power: 0, dead: false });
    run(g, 3);
    expect(g.lives[0]).toBe(0);
    expect(g.overReason).toBe('lives');
  });

  it('el fuego amigo aturde sin destruir', () => {
    const g = solo(empty(), 2);
    const a = me(g, 0);
    const b = me(g, 1);
    b.x = a.x;
    b.y = 10;
    b.shield = 0;
    g.fire(a);
    run(g, 1);
    expect(b.alive).toBe(true);
    expect(b.stun).toBeGreaterThan(0);
  });

  it('el coloso necesita cuatro impactos', () => {
    const g = solo();
    const t = me(g);
    g.queue.unshift('coloso');
    (g as unknown as { spawnTimer: number }).spawnTimer = 0;
    run(g, 0.4);
    g.frozen = 99;
    const enemy = g.tanks.find((e) => e.player < 0)!;
    enemy.spawning = 0;
    enemy.x = t.x;
    enemy.y = 14;
    enemy.carrier = false;
    for (let i = 1; i <= 4; i++) {
      t.cooldown = 0;
      g.fire(t);
      run(g, 0.6);
      expect(enemy.alive).toBe(i < 4);
    }
    expect(g.scores[0]).toBe(400);
  });
});

describe('potenciadores', () => {
  it('mejora, vida, pausa, escudo y fortín', () => {
    const g = solo();
    const t = me(g);
    g.applyPower(t, 'mejora');
    expect(t.upgrade).toBe(1);
    g.applyPower(t, 'vida');
    expect(g.lives[0]).toBe(4);
    g.applyPower(t, 'pausa');
    expect(g.frozen).toBeGreaterThan(0);
    g.applyPower(t, 'escudo');
    expect(t.shield).toBeGreaterThan(10);
    g.applyPower(t, 'fortin');
    const ring = baseRing(g.base);
    expect(ring.every(([x, y]) => at(g, x, y) === Cell.Steel)).toBe(true);
    run(g, 17);
    expect(ring.every(([x, y]) => at(g, x, y) === Cell.Brick)).toBe(true);
  });

  it('se recogen al pasar por encima', () => {
    const g = solo();
    const t = me(g);
    g.dropPower('vida');
    g.powerUps[0].x = t.x;
    g.powerUps[0].y = t.y;
    run(g, 0.1);
    expect(g.powerUps).toHaveLength(0);
    expect(g.lives[0]).toBe(4);
  });
});

describe('guardado', () => {
  it('solo registra récords superiores y rechaza mapas inválidos', () => {
    const data = defaults();
    expect(record(data, 'x', 100)).toBe(true);
    expect(record(data, 'x', 50)).toBe(false);
    expect(validMap(empty())).toBe(true);
    expect(validMap({ ...empty(), rows: ['zzz'] })).toBe(false);
    expect(validMap(null)).toBe(false);
  });
});
