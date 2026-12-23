/** Editor de mapas sobre el propio tablero 3D. */
import { COLS, DEFAULT_BASE, ENEMY_SPAWNS, ENEMY_STATS, PLAYER_SPAWNS, REGIONS, ROWS } from '../config';
import { buildGrid, expandRow } from '../levels/parse';
import type { View } from '../render/view';
import { save, type SaveData, validMap } from '../save/storage';
import { Game } from '../sim/game';
import type { LevelDef } from '../types';
import { button, h } from './dom';

const TOOLS: Array<[string, string]> = [
  ['B', 'Adobe'], ['n', 'Medio arriba'], ['u', 'Medio abajo'], ['S', 'Acero'],
  ['V', 'Vegetación'], ['W', 'Agua'], ['I', 'Hielo'], ['X', 'Baliza'], ['.', 'Borrar'],
];

export const blankMap = (): LevelDef => ({
  name: 'Mi mapa', region: 0, enemies: [10, 4, 4, 2], base: [...DEFAULT_BASE],
  rows: Array(ROWS).fill('.'.repeat(COLS)),
});

export class Editor {
  level: LevelDef = blankMap();
  private tool = 'B';
  private game!: Game;
  private painting = false;
  private abort: AbortController | null = null;

  private view: View;
  private panel: HTMLElement;
  private data: SaveData;
  private onTest: (level: LevelDef, players: 1 | 2) => void;
  private onExit: () => void;

  constructor(view: View, panel: HTMLElement, data: SaveData, onTest: (level: LevelDef, players: 1 | 2) => void, onExit: () => void) {
    this.view = view;
    this.panel = panel;
    this.data = data;
    this.onTest = onTest;
    this.onExit = onExit;
  }

  open(): void {
    document.body.classList.add('editing');
    this.panel.className = 'editor';
    this.draw();
    this.view.resize();
    this.reload();
    this.view.setEditing(true);
    this.abort?.abort();
    this.abort = new AbortController();
    const canvas = this.view.renderer.domElement;
    const signal = this.abort.signal;
    canvas.addEventListener('pointerdown', (e) => {
      this.painting = true;
      canvas.setPointerCapture(e.pointerId);
      this.paint(e);
    }, { signal });
    canvas.addEventListener('pointermove', (e) => this.painting && this.paint(e), { signal });
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => (this.painting = false), { signal });
  }

  close(): void {
    this.abort?.abort();
    this.painting = false;
    document.body.classList.remove('editing');
    this.view.setEditing(false);
  }

  /** Reconstruye la vista (cambios de baliza o de ambiente). */
  private reload(): void {
    this.level.rows = this.level.rows.map(expandRow);
    this.game = new Game({ level: this.level, stage: 0, players: 1, lives: [0] });
    this.view.load(this.game, this.level.region);
  }

  private paint(e: PointerEvent): void {
    const cell = this.view.pick(e.clientX, e.clientY);
    if (!cell) return;
    const [c, r] = cell;
    const same = ([a, b]: [number, number]) => a === c && b === r;
    if (ENEMY_SPAWNS.some(same) || PLAYER_SPAWNS.some(same)) return;
    if (this.tool === 'X') {
      this.level.base = [c, r];
      this.setChar(c, r, '.');
      this.reload();
      return;
    }
    if (same(this.level.base ?? DEFAULT_BASE)) return;
    this.setChar(c, r, this.tool);
    this.game.cells.set(buildGrid(this.level).cells);
    this.game.gridVersion++;
  }

  private setChar(c: number, r: number, ch: string): void {
    const row = this.level.rows[r];
    this.level.rows[r] = row.slice(0, c) + ch + row.slice(c + 1);
  }

  private store(): void {
    const copy = structuredClone(this.level);
    const i = this.data.maps.findIndex((m) => m.name === copy.name);
    if (i >= 0) this.data.maps[i] = copy;
    else this.data.maps.push(copy);
    save(this.data);
  }

  private replace(level: LevelDef): void {
    this.level = structuredClone(level);
    this.draw();
    this.reload();
  }

  private draw(): void {
    const tools = TOOLS.map(([id, label]) => {
      const b = button(label, () => {
        this.tool = id;
        tools.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      });
      b.setAttribute('aria-pressed', String(id === this.tool));
      return b;
    });
    const name = h('input', { type: 'text', value: this.level.name, maxLength: 30, oninput: () => (this.level.name = name.value.trim() || 'Mi mapa') });
    const theme = h('select', {
      onchange: () => {
        this.level.region = Number(theme.value);
        this.reload();
      },
    }, ...REGIONS.map((r, i) => h('option', { value: String(i), selected: i === this.level.region }, r.name)));
    const enemies = Object.values(ENEMY_STATS).map((s, i) => {
      const input = h('input', {
        type: 'number', min: '0', max: '50', value: String(this.level.enemies[i]),
        onchange: () => (this.level.enemies[i] = Math.max(0, Math.min(50, Math.round(Number(input.value) || 0)))),
      });
      return h('div', { class: 'field' }, s.label, input);
    });
    const saved = h('select', {}, ...this.data.maps.map((m, i) => h('option', { value: String(i) }, m.name)));
    const code = h('textarea', { placeholder: 'JSON del mapa', spellcheck: false });
    const note = h('p', {});
    const test = (players: 1 | 2) => {
      if (this.level.enemies.every((n) => n === 0)) {
        note.textContent = 'Agrega al menos un enemigo.';
        return;
      }
      this.onTest(structuredClone(this.level), players);
    };

    this.panel.replaceChildren(h('div', { class: 'panel' },
      h('h2', {}, 'Editor'),
      h('div', { class: 'tools' }, ...tools),
      h('div', { class: 'row' }, button('Probar', () => test(1), { class: 'primary' }), button('Probar 2J', () => test(2))),
      h('h3', {}, 'Mapa'),
      h('div', { class: 'stack' }, name, theme),
      h('div', { class: 'row' },
        button('Guardar', () => {
          this.store();
          this.draw();
        }),
        button('Limpiar', () => this.replace({ ...blankMap(), name: this.level.name, region: this.level.region })),
        button('Salir', this.onExit),
      ),
      h('h3', {}, 'Guardados'),
      this.data.maps.length
        ? h('div', { class: 'stack' }, saved, h('div', { class: 'row' },
            button('Cargar', () => this.replace(this.data.maps[Number(saved.value)])),
            button('Eliminar', () => {
              this.data.maps.splice(Number(saved.value), 1);
              save(this.data);
              this.draw();
            }),
          ))
        : h('p', {}, 'Aún no hay mapas guardados.'),
      h('h3', {}, 'Enemigos'),
      ...enemies,
      h('h3', {}, 'Compartir'),
      code,
      h('div', { class: 'row' },
        button('Exportar', () => {
          code.value = JSON.stringify(this.level);
          code.select();
        }),
        button('Importar', () => {
          try {
            const m: unknown = JSON.parse(code.value);
            if (!validMap(m)) throw new Error('formato');
            this.replace({ ...m, region: REGIONS[m.region] ? m.region : 0 });
          } catch {
            note.textContent = 'El texto no es un mapa válido.';
          }
        }),
      ),
      note,
    ));
  }
}
