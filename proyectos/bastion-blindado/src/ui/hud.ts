import { POWER_LABEL } from '../config';
import type { Game } from '../sim/game';
import { button, h } from './dom';

export class Hud {
  private last = '';
  private stage = h('div', { class: 'hud-stage' });
  private players = h('div', { class: 'hud-players' });

  constructor(root: HTMLElement, onPause: () => void) {
    // El botón no se vuelve a crear en cada cambio: así no se pierde un toque.
    root.replaceChildren(this.stage, this.players, button('Pausa', onPause, { class: 'hud-pause' }));
  }

  update(game: Game, title: string, infinite: boolean): void {
    type Chip = [cls: string, label: string, value: string];
    const stage: Chip[] = [['', '', title], ['', 'Enemigos', infinite ? `${game.killed} abatidos` : `${game.remaining}`]];
    stage.push([game.baseAlive ? '' : 'bad', 'Baliza', !game.baseAlive ? 'destruida' : game.fortify > 0 ? `fortín ${Math.ceil(game.fortify)}s` : 'activa']);
    if (game.frozen > 0) stage.push(['fx', 'Pausa táctica', `${Math.ceil(game.frozen)}s`]);
    if (game.mods.timeLimit) stage.push(['fx', 'Tiempo', `${Math.max(0, Math.ceil(game.mods.timeLimit - game.time))}s`]);
    const players: Chip[] = [];
    for (let p = 0; p < game.players; p++) {
      const t = game.tanks.find((x) => x.player === p);
      const extra = [
        `vidas ${Math.max(0, game.lives[p])}`,
        `cañón ${game.upgradeOf(p) + 1}`,
        t && t.shield > 0 ? `${POWER_LABEL.escudo.toLowerCase()} ${Math.ceil(t.shield)}s` : '',
      ].filter(Boolean).join(' · ');
      players.push([`p${p + 1}`, `J${p + 1}`, `${game.scores[p].toLocaleString('es-PE')} · ${extra}`]);
    }
    if (game.players === 2) players.push(['team', 'Equipo', (game.scores[0] + game.scores[1]).toLocaleString('es-PE')]);

    const key = JSON.stringify([stage, players]);
    if (key === this.last) return;
    this.last = key;
    const draw = (list: Chip[]) => list.map(([cls, label, value]) => h('span', { class: `chip ${cls}` }, label ? `${label} ` : '', h('b', {}, value)));
    this.stage.replaceChildren(...draw(stage));
    this.players.replaceChildren(...draw(players));
  }

  reset(): void {
    this.last = '';
    this.stage.replaceChildren();
    this.players.replaceChildren();
  }
}
