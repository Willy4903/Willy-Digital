/** Recorre las 35 fases en la simulación y, con AUDITORIA=1, escribe AUDITORIA.md. */
import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DEFAULT_BASE, ENEMY_SPAWNS, PLAYER_SPAWNS, REGIONS, TANK, W } from '../src/config';
import { CAMPAIGN } from '../src/levels/campaign';
import { buildGrid } from '../src/levels/parse';
import { findPath } from '../src/sim/ai';
import { Game } from '../src/sim/game';
import { Cell } from '../src/types';

const DT = 1 / 60;

/** Jugador inmóvil: mide si la IA avanza y alcanza la baliza. */
function pasivo(i: number) {
  const g = new Game({ level: CAMPAIGN[i], stage: i, players: 1, lives: [99], seed: 100 + i });
  let dentroDeMuro = false;
  let seconds = 0;
  for (; seconds < 240 && g.state === 'play'; seconds += DT) {
    g.update(DT, [{ dir: null, fire: false }]);
    g.events.length = 0;
    for (const t of g.tanks) {
      for (let y = Math.floor(t.y + 0.01); y < t.y + TANK - 0.01; y++) {
        for (let x = Math.floor(t.x + 0.01); x < t.x + TANK - 0.01; x++) {
          const c = g.cells[y * W + x];
          // El anillo del fortín puede cambiar bajo un vehículo; agua y acero del mapa, no.
          if (c === Cell.Water || (c === Cell.Steel && g.fortify <= 0)) dentroDeMuro = true;
        }
      }
    }
  }
  return { dentroDeMuro, seconds, spawned: g.spawned, baseCaida: !g.baseAlive };
}

/** Elimina enemigos al aparecer: comprueba la condición de victoria. */
function victoria(i: number) {
  const g = new Game({ level: CAMPAIGN[i], stage: i, players: 1, seed: i });
  for (let s = 0; s < 200 && g.state === 'play'; s += DT) {
    g.update(DT, [{ dir: null, fire: false }]);
    const p = g.tanks.find((t) => t.player === 0);
    if (p && g.tanks.some((t) => t.player < 0 && t.spawning <= 0)) g.applyPower(p, 'onda');
    g.events.length = 0;
  }
  return { ok: g.state === 'clear', total: g.total, killed: g.killed };
}

it('las 35 fases se juegan, se ganan y la IA las recorre', () => {
  const filas: string[] = [];
  let alcanzadas = 0;
  CAMPAIGN.forEach((level, i) => {
    const { cells } = buildGrid(level);
    const count = (c: Cell) => cells.filter((x) => x === c).length;
    const rutas = [...ENEMY_SPAWNS, ...PLAYER_SPAWNS].every(([c, r]) => findPath(cells, c * 2, r * 2, DEFAULT_BASE[0] * 2, DEFAULT_BASE[1] * 2));
    const a = pasivo(i);
    const v = victoria(i);
    const esperado = level.enemies.reduce((x, y) => x + y, 0);
    expect(rutas, `rutas fase ${i + 1}`).toBe(true);
    expect(a.dentroDeMuro, `colisiones fase ${i + 1}`).toBe(false);
    expect(a.spawned, `apariciones fase ${i + 1}`).toBeGreaterThanOrEqual(4);
    expect(v.ok, `victoria fase ${i + 1}`).toBe(true);
    expect(v.total).toBe(esperado);
    if (a.baseCaida) alcanzadas++;
    filas.push(
      `| ${i + 1} | ${level.name} | ${REGIONS[level.region].name} | ${count(Cell.Brick)}/${count(Cell.Steel)}/${count(Cell.Water)}/${count(Cell.Bush)}/${count(Cell.Ice)} | ${level.enemies.join('/')} | ${rutas ? 'sí' : 'no'} | ${a.baseCaida ? `${Math.round(a.seconds)} s` : 'no en 240 s'} | ${v.ok ? 'sí' : 'no'} |`,
    );
  });
  // Con el jugador quieto, la IA debe poder derrotarlo en la gran mayoría de fases.
  expect(alcanzadas).toBeGreaterThanOrEqual(25);

  if (process.env.AUDITORIA) {
    writeFileSync('AUDITORIA.md', `# Auditoría automática de las 35 fases

Generada con \`npm run auditoria\`. Los mapas son diseños originales de este proyecto.

Qué comprueba cada columna (en simulación, sin gráficos):

- Celdas: adobe / acero / agua / vegetación / hielo.
- Enemigos: explorador / veloz / artillero / coloso.
- Rutas: desde las 3 apariciones enemigas y las 2 de jugador hay camino a la baliza.
- IA llega: tiempo en que la IA destruye la baliza si el jugador no hace nada.
- Victoria: al eliminar todos los enemigos la fase se da por superada.

No sustituye una prueba de juego humana: el equilibrio de dificultad de cada fase está pendiente de validar.

| Fase | Nombre | Región | Celdas | Enemigos | Rutas | IA llega | Victoria |
|---|---|---|---|---|---|---|---|
${filas.join('\n')}
`);
  }
}, 120000);
