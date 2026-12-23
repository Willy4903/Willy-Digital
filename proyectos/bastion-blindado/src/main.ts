import './styles.css';
import { Audio } from './audio/audio';
import { ENEMY_STATS, REGIONS } from './config';
import { Input } from './input/input';
import { CAMPAIGN } from './levels/campaign';
import { View, type Quality } from './render/view';
import { load, record, save, defaults, type Checkpoint } from './save/storage';
import { Game, type Modifiers } from './sim/game';
import { CHALLENGES, levelFor, SCORE_TIME, type ModeId } from './sim/modes';
import type { EnemyKind, LevelDef, PlayerCommand } from './types';
import { button, h } from './ui/dom';
import { Editor } from './ui/editor';
import { Hud } from './ui/hud';

interface Session extends Checkpoint {
  mode: ModeId;
  level: LevelDef;
  mods: Modifiers;
  recordKey: string | null;
  title: string;
}

type State = 'menu' | 'intro' | 'play' | 'pause' | 'result' | 'editor';

const STEP = 1 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const screen = $('screen');
const hudRoot = $('hud');
const data = load();
const audio = new Audio();
const input = new Input($('touch'));

function fatal(message: string): void {
  screen.replaceChildren(h('div', { class: 'panel' }, h('h2', {}, 'No se pudo iniciar'), h('p', {}, message)));
}

let view: View;
try {
  view = new View($<HTMLCanvasElement>('board'));
} catch (error) {
  fatal('Este navegador no tiene WebGL disponible. Activa la aceleración por hardware o prueba con otro navegador.');
  throw error;
}

const hud = new Hud(hudRoot, () => togglePause());
const editor = new Editor(view, screen, data, testMap, () => {
  editor.close();
  toMenu();
});

let state: State = 'menu';
let game: Game;
let session: Session | null = null;
let fromEditor = false;
let acc = 0;
let introLeft = 0;
let last = performance.now();
let demoTime = 0;
let demoDir: PlayerCommand = { dir: 0, fire: true };
let slow = 0;
let frames = 0;
let autoQuality: Quality = input.isTouch ? 'media' : 'alta';

function applySettings(): void {
  audio.music = data.settings.music;
  audio.sfx = data.settings.sfx;
  audio.muted = data.settings.muted;
  audio.apply();
  view.setQuality(data.settings.quality === 'auto' ? autoQuality : data.settings.quality);
}

// ---------- Pantallas ----------

function show(node: HTMLElement | null, dim = false): void {
  screen.className = dim ? 'dim' : '';
  screen.replaceChildren(...(node ? [node] : []));
  screen.scrollTop = 0;
  (screen.querySelector('button.primary') as HTMLButtonElement | null)?.focus({ preventScroll: true });
}

const panel = (title: string, ...children: Array<Node | string>) => h('div', { class: 'panel' }, h('h2', {}, title), ...children);
const logo = () => h('div', { class: 'logo' }, h('b', {}, 'BASTIÓN'), h('span', {}, 'BLINDADO 3D'));
const fmt = (n: number) => n.toLocaleString('es-PE');

function setPlaying(on: boolean): void {
  input.enabled = on;
  input.reset();
  hudRoot.hidden = !on;
  $('touch').hidden = !on;
  document.body.classList.toggle('playing', on);
}

function startDemo(): void {
  const stage = Math.floor(Math.random() * CAMPAIGN.length);
  game = new Game({ level: CAMPAIGN[stage], stage, players: 1, lives: [99] });
  view.load(game, CAMPAIGN[stage].region);
  demoTime = 0;
}

function toMenu(): void {
  // La demostración de fondo se rehace al volver de una partida o del editor.
  const needsDemo = !game || state !== 'menu' || session !== null;
  session = null;
  fromEditor = false;
  state = 'menu';
  setPlaying(false);
  view.topInset = 0;
  view.resize();
  if (needsDemo) startDemo();
  audio.motor(null);
  audio.setTrack('menu');
  const cp = data.checkpoint;
  show(h('div', { class: 'panel' },
    logo(),
    h('div', { class: 'menu' },
      button('Nueva campaña', () => startCampaign(0, 1), { class: cp ? '' : 'primary' }),
      button(cp ? `Continuar · fase ${cp.stage + 1}` : 'Continuar', () => cp && resume(cp), { disabled: !cp, class: cp ? 'primary' : '' }),
      button('Seleccionar fase', () => stageSelect(1)),
      button('Cooperativo (2 jugadores)', () => stageSelect(2)),
      button('Supervivencia', () => freeMode('survival')),
      button('Puntuación (3 min)', () => freeMode('score')),
      button('Desafíos', challengeSelect),
      button('Editor de mapas', openEditor),
      button('Configuración', settings, { class: 'full' }),
    ),
    h('p', {}, input.isTouch ? 'Controles táctiles: joystick a la izquierda, fuego a la derecha.' : 'Mover: WASD o flechas. Disparar: Espacio. Pausa: Esc.'),
  ));
}

function stageSelect(players: 1 | 2): void {
  const grid = REGIONS.flatMap((region, r) => [
    h('h3', {}, region.name),
    h('div', { class: 'stages' }, ...CAMPAIGN.slice(r * 7, r * 7 + 7).map((level, k) => {
      const i = r * 7 + k;
      const b = button(String(i + 1), () => startCampaign(i, players), {
        disabled: i > data.unlocked,
        class: data.completed[i] ? 'done' : i === data.unlocked ? 'primary' : '',
        title: level.name,
      });
      const best = data.records[`fase-${i + 1}`];
      b.append(h('small', {}, best ? fmt(best) : ''));
      return b;
    })),
  ]);
  const p = panel(players === 2 ? 'Cooperativo: elige fase' : 'Elige fase', ...grid, h('div', { class: 'row' }, button('Volver', toMenu)));
  p.classList.add('wide');
  if (players === 2) {
    p.querySelector('h2')!.after(h('p', {}, 'J1: WASD y Espacio. J2: flechas y Enter. También sirven dos mandos, o pantalla táctil ancha (tablet).'));
  }
  show(p, true);
}

/** Supervivencia y puntuación usan el mapa de una fase ya desbloqueada. */
function freeMode(mode: 'survival' | 'score'): void {
  const map = h('select', {},
    ...CAMPAIGN.slice(0, data.unlocked + 1).map((l, i) => h('option', { value: `c${i}` }, `${i + 1}. ${l.name}`)),
    ...data.maps.map((m, i) => h('option', { value: `m${i}` }, `Mi mapa: ${m.name}`)),
  );
  const go = (players: 1 | 2) => {
    const custom = map.value[0] === 'm';
    const n = Number(map.value.slice(1));
    const level = custom ? data.maps[n] : levelFor(n);
    begin({
      mode, level, stage: custom ? 8 : n, players, lives: [3, 3], scores: [0, 0], upgrades: [0, 0],
      mods: mode === 'survival' ? { infinite: true } : { infinite: true, timeLimit: SCORE_TIME },
      recordKey: mode, title: mode === 'survival' ? 'Supervivencia' : 'Puntuación',
    });
  };
  show(panel(mode === 'survival' ? 'Supervivencia' : 'Puntuación',
    h('p', {}, mode === 'survival' ? 'Oleadas sin fin y cada vez más duras.' : 'Suma todos los puntos que puedas en 3 minutos.'),
    h('p', {}, `Récord: ${fmt(data.records[mode] ?? 0)}`),
    h('div', { class: 'field' }, 'Mapa', map),
    h('div', { class: 'row' }, button('1 jugador', () => go(1), { class: 'primary' }), button('2 jugadores', () => go(2))),
    h('div', { class: 'row' }, button('Volver', toMenu)),
  ), true);
}

function challengeSelect(): void {
  show(panel('Desafíos',
    h('div', { class: 'stack' }, ...CHALLENGES.map((c) => button(
      `${c.name}. ${c.text}${data.records[`reto-${c.id}`] ? ` Récord ${fmt(data.records[`reto-${c.id}`])}` : ''}`,
      () => begin({
        mode: 'challenge', level: levelFor(c.stage), stage: c.stage, players: 1, lives: [3, 0], scores: [0, 0], upgrades: [0, 0],
        mods: c.mods, recordKey: `reto-${c.id}`, title: c.name,
      }),
    ))),
    h('div', { class: 'row' }, button('Volver', toMenu)),
  ), true);
}

function settings(): void {
  const slider = (label: string, key: 'music' | 'sfx') => {
    const input = h('input', {
      type: 'range', min: '0', max: '1', step: '0.05', value: String(data.settings[key]),
      oninput: () => {
        data.settings[key] = Number(input.value);
        applySettings();
        save(data);
      },
    });
    return h('div', { class: 'field' }, label, input);
  };
  const mute = h('input', { type: 'checkbox', checked: data.settings.muted, onchange: () => {
    data.settings.muted = mute.checked;
    applySettings();
    save(data);
  } });
  const quality = h('select', { onchange: () => {
    data.settings.quality = quality.value as typeof data.settings.quality;
    applySettings();
    save(data);
  } }, ...(['auto', 'baja', 'media', 'alta'] as const).map((q) => h('option', { value: q, selected: q === data.settings.quality }, q)));
  show(panel('Configuración',
    slider('Música', 'music'),
    slider('Efectos', 'sfx'),
    h('div', { class: 'field' }, 'Silenciar todo', mute),
    h('div', { class: 'field' }, 'Calidad gráfica', quality),
    h('div', { class: 'row' },
      button('Pantalla completa', () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => {});
      }, { disabled: !document.documentElement.requestFullscreen }),
      button('Borrar progreso', () => {
        if (!confirm('Se borrarán fases, récords y la partida guardada. Los mapas propios se conservan.')) return;
        Object.assign(data, defaults(), { maps: data.maps, settings: data.settings });
        save(data);
        settings();
      }),
    ),
    h('div', { class: 'row' }, button('Volver', toMenu, { class: 'primary' })),
  ), true);
}

function openEditor(): void {
  state = 'editor';
  session = null;
  fromEditor = false;
  setPlaying(false);
  audio.motor(null);
  view.topInset = 0;
  screen.replaceChildren();
  editor.open();
}

function testMap(level: LevelDef, players: 1 | 2): void {
  editor.close();
  fromEditor = true;
  begin({
    mode: 'custom', level, stage: 8, players, lives: [3, 3], scores: [0, 0], upgrades: [0, 0],
    mods: {}, recordKey: null, title: level.name,
  });
}

// ---------- Partida ----------

function startCampaign(stage: number, players: 1 | 2): void {
  resume({ stage, players, lives: [3, 3], scores: [0, 0], upgrades: [0, 0] });
}

function resume(cp: Checkpoint): void {
  const level = levelFor(cp.stage);
  begin({
    ...structuredClone(cp), mode: 'campaign', level, mods: {}, recordKey: 'campaign',
    title: `Fase ${cp.stage + 1} · ${level.name}`,
  });
}

function begin(s: Session): void {
  session = s;
  if (s.mode === 'campaign') {
    // Guardado automático al entrar en cada fase.
    data.checkpoint = { stage: s.stage, players: s.players, lives: [...s.lives], scores: [...s.scores], upgrades: [...s.upgrades] };
    save(data);
  }
  game = new Game({ level: s.level, stage: s.stage, players: s.players, lives: s.lives, scores: s.scores, upgrades: s.upgrades, mods: s.mods });
  setPlaying(true);
  hud.reset();
  input.build(s.players, input.isTouch);
  hud.update(game, s.title, !!s.mods.infinite);
  view.topInset = Math.min(0.16, (hudRoot.offsetHeight + 4) / Math.max(1, $('board').clientHeight));
  view.resize();
  view.load(game, s.level.region);
  state = 'intro';
  introLeft = 1.8;
  acc = 0;
  audio.setTrack(null);
  audio.victory();
  show(h('div', { class: 'banner' },
    h('span', {}, s.mode === 'campaign' ? REGIONS[s.level.region].name : s.title),
    h('b', {}, s.mode === 'campaign' ? `FASE ${String(s.stage + 1).padStart(2, '0')}` : 'PREPÁRATE'),
    h('span', {}, s.level.name),
  ));
}

function togglePause(): void {
  if (state === 'pause') {
    state = 'play';
    input.enabled = true;
    input.reset();
    audio.setTrack('batalla');
    show(null);
    return;
  }
  if ((state !== 'play' && state !== 'intro') || !session) return;
  state = 'pause';
  input.enabled = false;
  input.reset();
  audio.motor(null);
  audio.setTrack(null);
  const s = session;
  show(panel('Pausa',
    h('div', { class: 'stack' },
      button('Reanudar', togglePause, { class: 'primary' }),
      button('Reiniciar fase', () => begin(s)),
      button(data.settings.muted ? 'Activar sonido' : 'Silenciar', () => {
        data.settings.muted = !data.settings.muted;
        applySettings();
        save(data);
        state = 'play';
        togglePause();
      }),
      fromEditor ? button('Volver al editor', openEditor) : button('Menú principal', toMenu),
    ),
  ), true);
}

function stageTable(g: Game): HTMLElement {
  const ids = Array.from({ length: g.players }, (_, p) => p);
  return h('table', {},
    h('tr', {}, h('th', {}, 'Enemigo'), ...ids.map((p) => h('th', {}, `J${p + 1}`))),
    ...(Object.keys(ENEMY_STATS) as EnemyKind[]).map((k) => h('tr', {},
      h('td', {}, `${ENEMY_STATS[k].label} (${ENEMY_STATS[k].score})`),
      ...ids.map((p) => h('td', {}, String(g.kills[p][k]))),
    )),
    h('tr', {}, h('td', {}, 'Puntaje'), ...ids.map((p) => h('td', {}, h('b', {}, fmt(g.scores[p]))))),
  );
}

function finish(cleared: boolean): void {
  const s = session!;
  const g = game;
  state = 'result';
  setPlaying(false);
  audio.motor(null);
  audio.setTrack(null);
  if (cleared) audio.victory();
  else audio.defeat();

  const total = g.scores[0] + g.scores[1];
  const stageScore = total - s.scores[0] - s.scores[1];
  let isRecord = s.recordKey ? record(data, s.recordKey, total) : false;
  const restart = () => begin(s);
  let title = cleared ? 'Victoria' : 'Fin de la partida';
  const actions: HTMLButtonElement[] = [];
  let note = !cleared
    ? g.overReason === 'base' ? 'La baliza fue destruida.' : g.overReason === 'time' ? 'Se acabó el tiempo.' : 'Sin vehículos disponibles.'
    : '';

  if (s.mode === 'campaign') {
    if (cleared) {
      isRecord = record(data, `fase-${s.stage + 1}`, stageScore) || isRecord;
      data.completed[s.stage] = true;
      data.unlocked = Math.max(data.unlocked, Math.min(34, s.stage + 1));
      const next: Checkpoint = {
        stage: s.stage + 1, players: s.players,
        lives: [0, 1].map((p) => (p < s.players ? Math.max(1, g.lives[p]) : 0)),
        scores: [...g.scores],
        upgrades: [0, 1].map((p) => (g.lives[p] > 0 ? g.upgradeOf(p) : 0)),
      };
      if (s.stage === 34) {
        data.checkpoint = null;
        title = 'Campaña completada';
        note = 'Defendiste la baliza en las 35 fases.';
        actions.push(button('Menú principal', toMenu, { class: 'primary' }));
      } else {
        data.checkpoint = next;
        title = `Fase ${s.stage + 1} superada`;
        actions.push(button('Siguiente fase', () => resume(next), { class: 'primary' }), button('Menú principal', toMenu));
      }
    } else {
      data.checkpoint = { stage: s.stage, players: s.players, lives: [3, 3], scores: [0, 0], upgrades: [0, 0] };
      actions.push(button('Reintentar fase', () => startCampaign(s.stage, s.players), { class: 'primary' }), button('Menú principal', toMenu));
    }
  } else if (fromEditor) {
    actions.push(button('Volver al editor', openEditor, { class: 'primary' }), button('Reintentar', restart));
  } else {
    if (s.mode === 'score' && g.overReason === 'time') title = 'Tiempo cumplido';
    actions.push(button('Jugar otra vez', restart, { class: 'primary' }), button('Menú principal', toMenu));
  }
  save(data);

  show(panel(title,
    ...(note ? [h('p', {}, note)] : []),
    stageTable(g),
    ...(isRecord ? [h('p', {}, 'Nuevo récord.')] : []),
    h('div', { class: 'row' }, ...actions),
  ), true);
}

function consume(): void {
  view.handle(game.events);
  const audible = state === 'play' || state === 'result';
  for (const ev of game.events) {
    if (!audible) break;
    switch (ev.type) {
      case 'shot': audio.shot(!!game.tanks.find((t) => t.id === ev.owner && t.player >= 0)); break;
      case 'brick': audio.brick(); break;
      case 'steel': audio.steel(); break;
      case 'hit': audio.hit(); break;
      case 'explode': audio.explosion(ev.big); break;
      case 'spawn': audio.spawn(); break;
      case 'powerAppear': audio.powerAppear(); break;
      case 'power': audio.power(); break;
      case 'extraLife': audio.life(); break;
      case 'baseDown': audio.alarm(); break;
    }
  }
  const over = game.events.find((e) => e.type === 'clear' || e.type === 'over');
  game.events.length = 0;
  if (over && state === 'play') finish(over.type === 'clear');
}

function frame(now: number): void {
  const elapsed = (now - last) / 1000;
  const dt = Math.min(0.1, elapsed);
  last = now;
  input.poll();

  // Calidad automática: si el equipo no sostiene ~40 fps, baja un nivel.
  if (data.settings.quality === 'auto' && state === 'play' && elapsed < 0.25) {
    frames++;
    if (elapsed > 0.025) slow++;
    if (frames >= 180) {
      if (slow > 120 && autoQuality !== 'baja') {
        autoQuality = autoQuality === 'alta' ? 'media' : 'baja';
        view.setQuality(autoQuality);
      }
      frames = slow = 0;
    }
  }

  let viewDt = dt;
  if (state === 'intro') {
    introLeft -= dt;
    if (introLeft <= 0) {
      state = 'play';
      audio.setTrack('batalla');
      show(null);
    }
    viewDt = 0;
  } else if (state === 'pause' || state === 'editor') {
    viewDt = state === 'pause' ? 0 : dt;
  } else {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      if (state === 'play') {
        game.update(STEP, input.commands());
      } else if (state === 'menu') {
        demoTime += STEP;
        if (Math.random() < 0.025) demoDir = { dir: Math.floor(Math.random() * 4) as 0 | 1 | 2 | 3, fire: Math.random() < 0.7 };
        game.update(STEP, [demoDir]);
        if (game.state !== 'play' || demoTime > 90) startDemo();
      } else {
        // En el resumen solo siguen los efectos.
        break;
      }
      consume();
    }
    if (state === 'play' && session) {
      hud.update(game, session.title, !!session.mods.infinite);
      const mine = game.tanks.filter((t) => t.player >= 0);
      audio.motor(mine.length ? mine.some((t) => t.moving) : null);
    }
  }
  view.render(viewDt);
  requestAnimationFrame(frame);
}

// ---------- Arranque ----------

input.onPause = () => togglePause();
input.onMenuPad = (action) => {
  const items = [...screen.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  if (!items.length) return;
  const i = items.indexOf(document.activeElement as HTMLButtonElement);
  if (action === 'ok') items[Math.max(0, i)].click();
  else if (action === 'back') items.find((b) => b.textContent === 'Volver')?.click();
  else items[(i + (action === 'next' ? 1 : items.length - 1)) % items.length].focus();
};
addEventListener('keydown', (e) => {
  if (input.enabled || state === 'editor' || (e.target as HTMLElement).matches('input, select, textarea')) return;
  if (e.code === 'ArrowDown' || e.code === 'ArrowRight') input.onMenuPad('next');
  else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') input.onMenuPad('prev');
  else return;
  e.preventDefault();
});
for (const type of ['pointerdown', 'keydown']) {
  addEventListener(type, () => {
    audio.unlock();
    if (state === 'menu') audio.setTrack('menu');
  }, { capture: true });
}
screen.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('button')) audio.click();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state === 'play') togglePause();
    audio.motor(null);
  }
  last = performance.now();
});
addEventListener('resize', () => view.resize());
addEventListener('contextmenu', (e) => e.preventDefault());
$<HTMLCanvasElement>('board').addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  location.reload();
});

applySettings();
toMenu();
requestAnimationFrame(frame);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
// Gancho para las pruebas automáticas.
if (new URLSearchParams(location.search).has('prueba')) {
  (window as any).__juego = () => ({ state, game, session });
}
