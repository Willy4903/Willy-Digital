import { POWER_LABEL } from '../config';
import type { Game } from '../sim/game';
import { button, h } from './dom';

export class Hud {
  private last = '';
  private root: HTMLElement;
  private onPause: () => void;

  constructor(root: HTMLElement, onPause: () => void) {
    this.root = root;
    this.onPause = onPause;
  }

  update(game: Game, title: string, infinite: boolean): void {
    const chips: Array<[string, string, string]> = [['', '', title]];
    chips.push(['', 'Enemigos', infinite ? `${game.killed} abatidos` : `${game.remaining}`]);
    for (let p = 0; p < game.players; p++) {
      const t = game.tanks.find((x) => x.player === p);
      const extra = [
        `vidas ${Math.max(0, game.lives[p])}`,
        `cañón ${game.upgradeOf(p) + 1}`,
        t && t.shield > 0 ? `${POWER_LABEL.escudo.toLowerCase()} ${Math.ceil(t.shield)}s` : '',
      ].filter(Boolean).join(' · ');
      chips.push([`p${p + 1}`, `J${p + 1}`, `${game.scores[p].toLocaleString('es-PE')} · ${extra}`]);
    }
    if (game.players === 2) chips.push(['', 'Equipo', (game.scores[0] + game.scores[1]).toLocaleString('es-PE')]);
    chips.push([game.baseAlive ? '' : 'bad', 'Baliza', !game.baseAlive ? 'destruida' : game.fortify > 0 ? `fortificada ${Math.ceil(game.fortify)}s` : 'activa']);
    if (game.frozen > 0) chips.push(['fx', 'Pausa táctica', `${Math.ceil(game.frozen)}s`]);
    if (game.mods.timeLimit) chips.push(['fx', 'Tiempo', `${Math.max(0, Math.ceil(game.mods.timeLimit - game.time))}s`]);

    const key = JSON.stringify(chips);
    if (key === this.last) return;
    this.last = key;
    this.root.replaceChildren(
      ...chips.map(([cls, label, value]) => h('span', { class: `chip ${cls}` }, label ? `${label} ` : '', h('b', {}, value))),
      button('Pausa', this.onPause),
    );
  }

  reset(): void {
    this.last = '';
    this.root.replaceChildren();
  }
}
