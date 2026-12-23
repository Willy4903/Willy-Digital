/** Sprites propios en pixel art, dibujados por código. Los vehículos miran hacia arriba. */
import type { Tank } from '../sim/game';
import type { PowerKind } from '../types';

export type Sprite = HTMLCanvasElement;
type Painter = (x: number, y: number, w: number, h: number, color: string) => void;

export function canvas(w: number, h: number): [Sprite, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

const cache = new Map<string, Sprite>();
function sprite(key: string, size: number, draw: (p: Painter) => void): Sprite {
  let s = cache.get(key);
  if (!s) {
    const [c, g] = canvas(size, size);
    draw((x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    });
    cache.set(key, (s = c));
  }
  return s;
}

/** [claro, medio, oscuro, detalle] */
type Tones = [string, string, string, string];

const TONES: Record<string, Tones> = {
  p1: ['#7ff0dc', '#14a89a', '#07564f', '#ffc21f'],
  p2: ['#d3bfff', '#8b5cf6', '#46248f', '#7dfbe0'],
  explorador: ['#eef1f5', '#a7adb5', '#535a64', '#ff7a59'],
  veloz: ['#b9e2ff', '#2f8fd8', '#134a78', '#ffffff'],
  artillero: ['#ffc08f', '#d9642b', '#73300f', '#ffe066'],
  coloso4: ['#a8d98a', '#4f7a3a', '#25421a', '#d6c25a'],
  coloso3: ['#d8d58a', '#77772f', '#3c3c15', '#d6c25a'],
  coloso2: ['#e8bd83', '#98632b', '#4c2f10', '#ffe08a'],
  coloso1: ['#f09a92', '#a13630', '#4f1512', '#ffd0a0'],
  alerta: ['#ffd0dc', '#ff2f62', '#85102d', '#ffffff'],
  hielo: ['#e8f8ff', '#7fbfe0', '#3a6f92', '#ffffff'],
  aturdido: ['#ffffff', '#dfe6f0', '#8c96a8', '#ffffff'],
};

function track(p: Painter, x: number, y: number, w: number, h: number, frame: number): void {
  p(x, y, w, h, '#2c2f38');
  for (let row = y + frame; row < y + h; row += 2) p(x, row, w, 1, '#8b92a1');
}

const BODIES: Record<Tank['kind'], (p: Painter, c: Tones, frame: number) => void> = {
  player: (p, [light, mid, dark, trim], f) => {
    track(p, 1, 3, 3, 12, f);
    track(p, 12, 3, 3, 12, f);
    p(4, 5, 8, 9, dark);
    p(5, 4, 6, 9, mid);
    p(5, 4, 1, 2, trim);
    p(10, 4, 1, 2, trim);
    p(5, 12, 6, 1, dark);
    p(6, 7, 4, 6, light);
    p(5, 8, 6, 4, light);
    p(7, 9, 2, 2, trim);
    p(7, 1, 2, 7, light);
    p(6, 0, 4, 2, trim);
  },
  explorador: (p, [light, mid, dark, trim], f) => {
    track(p, 2, 4, 3, 11, f);
    track(p, 11, 4, 3, 11, f);
    p(5, 5, 6, 9, mid);
    p(5, 13, 6, 1, dark);
    p(6, 7, 4, 4, light);
    p(7, 8, 2, 2, trim);
    p(7, 2, 2, 5, light);
  },
  veloz: (p, [light, mid, dark, trim], f) => {
    track(p, 3, 5, 2, 9, f);
    track(p, 11, 5, 2, 9, f);
    p(7, 3, 2, 1, mid);
    p(6, 4, 4, 2, mid);
    p(5, 6, 6, 8, mid);
    p(4, 13, 8, 2, dark);
    p(3, 14, 2, 1, trim);
    p(11, 14, 2, 1, trim);
    p(6, 8, 4, 3, light);
    p(7, 1, 2, 7, light);
    p(7, 9, 2, 1, trim);
  },
  artillero: (p, [light, mid, dark, trim], f) => {
    track(p, 1, 5, 3, 10, f);
    track(p, 12, 5, 3, 10, f);
    p(4, 7, 8, 7, dark);
    p(5, 6, 6, 7, mid);
    p(5, 8, 6, 4, light);
    p(9, 10, 2, 2, trim);
    p(7, 1, 2, 8, light);
    p(5, 0, 6, 2, dark);
    p(6, 0, 4, 1, trim);
  },
  coloso: (p, [light, mid, dark, trim], f) => {
    track(p, 0, 3, 4, 13, f);
    track(p, 12, 3, 4, 13, f);
    p(3, 4, 10, 11, dark);
    p(4, 5, 8, 9, mid);
    for (const y of [5, 9, 13]) {
      p(0, y, 2, 2, mid);
      p(14, y, 2, 2, mid);
    }
    p(5, 8, 6, 5, light);
    p(4, 9, 8, 3, light);
    p(7, 10, 2, 2, trim);
    p(5, 1, 2, 7, light);
    p(9, 1, 2, 7, light);
    p(5, 0, 2, 1, trim);
    p(9, 0, 2, 1, trim);
  },
};

export function tankSprite(kind: Tank['kind'], tone: string, frame: number): Sprite {
  return sprite(`t-${kind}-${tone}-${frame}`, 16, (p) => BODIES[kind](p, TONES[tone], frame));
}

export function brickSprite(color: string, variant: number): Sprite {
  return sprite(`adobe-${color}-${variant}`, 8, (p) => {
    p(0, 0, 8, 8, '#2a1c16');
    const off = variant ? 4 : 0;
    for (const [row, shift] of [[0, 0], [4, 4]] as const) {
      for (let i = -1; i < 2; i++) {
        const x = i * 8 + ((shift + off) % 8);
        p(x, row, 7, 3, color);
        p(x, row, 7, 1, 'rgba(255,255,255,0.28)');
        p(x, row + 2, 7, 1, 'rgba(0,0,0,0.22)');
      }
    }
  });
}

export const steelSprite = () =>
  sprite('acero', 8, (p) => {
    p(0, 0, 8, 8, '#59636f');
    p(0, 0, 7, 7, '#e9eef4');
    p(1, 1, 6, 6, '#9aa5b2');
    p(2, 2, 2, 2, '#e9eef4');
    p(5, 5, 1, 1, '#59636f');
  });

export const waterSprite = (frame: number) =>
  sprite(`agua-${frame}`, 8, (p) => {
    p(0, 0, 8, 8, '#14589c');
    const s = frame * 2;
    for (const [x, y, w] of [[1, 1, 3], [5, 3, 2], [2, 5, 2], [6, 6, 2]]) p((x + s) % 8, y, w, 1, '#62c3f0');
    p((4 + s) % 8, 0, 2, 1, '#0d3f74');
  });

export const iceSprite = () =>
  sprite('hielo', 8, (p) => {
    p(0, 0, 8, 8, '#b7d9ee');
    for (let i = 0; i < 4; i++) p(4 - i, 1 + i, 1, 1, '#ffffff');
    p(6, 4, 1, 1, '#ffffff');
    p(5, 5, 1, 1, '#ffffff');
    p(7, 7, 1, 1, '#8db8d6');
    p(0, 7, 2, 1, '#8db8d6');
  });

export function bushSprite(color: string, variant: number): Sprite {
  return sprite(`mata-${color}-${variant}`, 8, (p) => {
    const leaves = variant ? [[0, 0], [4, 1], [1, 4], [5, 5]] : [[2, 0], [0, 3], [5, 3], [3, 5]];
    p(1, 1, 6, 6, 'rgba(12,40,20,0.85)');
    for (const [x, y] of leaves) {
      p(x, y, 3, 3, color);
      p(x, y, 2, 1, 'rgba(255,255,255,0.35)');
      p(x + 1, y + 2, 2, 1, 'rgba(0,0,0,0.3)');
    }
  });
}

export const beaconSprite = (alive: boolean, lit: number) =>
  sprite(`baliza-${alive}-${lit}`, 16, (p) => {
    p(1, 13, 14, 3, '#5a6478');
    p(3, 11, 10, 2, '#8792a8');
    if (!alive) {
      for (const [x, y, w, h] of [[2, 10, 4, 2], [7, 9, 3, 3], [11, 10, 3, 2], [5, 12, 5, 1]]) p(x, y, w, h, '#3d4556');
      p(8, 10, 1, 1, '#7ff5ff');
      return;
    }
    const core = lit ? '#ffffff' : '#c8fbff';
    for (let i = 0; i < 5; i++) p(7 - i, 1 + i, 2 + i * 2, 1, '#4fdcf0');
    for (let i = 0; i < 5; i++) p(4 + i, 6 + i, 8 - i * 2, 1, '#1a9fc4');
    p(6, 4, 2, 4, core);
    p(7, 3, 1, 1, core);
  });

export const POWER_COLOR: Record<PowerKind, string> = {
  mejora: '#ffc928', vida: '#ff5d7a', onda: '#ff8a3c', pausa: '#57c7ff', fortin: '#9be15d', escudo: '#8ff6ff',
};

export const powerSprite = (kind: PowerKind) =>
  sprite(`pot-${kind}`, 16, (p) => {
    const c = POWER_COLOR[kind];
    p(2, 0, 12, 16, c);
    p(0, 2, 16, 12, c);
    p(2, 2, 12, 12, '#141b2c');
    switch (kind) {
      case 'mejora':
        for (const y of [3, 7]) for (let i = 0; i < 4; i++) {
          p(7 - i, y + i, 1, 2, c);
          p(8 + i, y + i, 1, 2, c);
        }
        break;
      case 'vida':
        p(6, 4, 4, 8, c);
        p(4, 6, 8, 4, c);
        break;
      case 'onda':
        p(7, 7, 2, 2, '#fff');
        for (const [x, y, w, h] of [[5, 3, 6, 1], [5, 12, 6, 1], [3, 5, 1, 6], [12, 5, 1, 6], [4, 4, 1, 1], [11, 4, 1, 1], [4, 11, 1, 1], [11, 11, 1, 1]]) p(x, y, w, h, c);
        break;
      case 'pausa':
        p(5, 4, 2, 8, c);
        p(9, 4, 2, 8, c);
        break;
      case 'fortin':
        p(4, 7, 8, 5, c);
        for (const x of [4, 7, 10]) p(x, 4, 2, 3, c);
        break;
      case 'escudo':
        p(4, 4, 8, 4, c);
        p(5, 8, 6, 2, c);
        p(6, 10, 4, 1, c);
        p(7, 11, 2, 1, c);
        p(7, 5, 2, 4, '#141b2c');
        break;
    }
  });
