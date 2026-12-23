/**
 * Dibujo vectorial propio en alta resolución. Cada pieza se pinta una vez al
 * tamaño real de pantalla y se reutiliza como imagen.
 * Los vehículos se dibujan centrados en (0,0), mirando hacia arriba, en un
 * espacio donde una casilla mide 64.
 */
import type { Tank } from '../sim/game';
import type { PowerKind } from '../types';

export type Art = HTMLCanvasElement;
type G = CanvasRenderingContext2D;

const cache = new Map<string, Art>();
/** Al cambiar el tamaño de pantalla todo se vuelve a pintar a la nueva resolución. */
export const clearArt = () => cache.clear();

/** Lienzo cuadrado de `size` unidades, a `scale` píxeles por unidad. */
function art(key: string, size: number, scale: number, draw: (g: G) => void): Art {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = Math.max(1, Math.ceil(size * scale));
    const g = c.getContext('2d')!;
    g.scale(c.width / size, c.height / size);
    draw(g);
    cache.set(key, c);
  }
  return c;
}

// ---------- Utilidades de trazo ----------

function box(g: G, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function poly(g: G, pts: number[]): void {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}

/** Completa un contorno simétrico a partir de su mitad derecha (de arriba abajo). */
function mirror(half: number[]): number[] {
  const out = [...half];
  for (let i = half.length - 2; i >= 0; i -= 2) out.push(-half[i], half[i + 1]);
  return out;
}

/** Degradado horizontal con brillo al centro: da volumen y no depende del giro. */
function round(g: G, half: number, light: string, mid: string, dark: string): CanvasGradient {
  const k = g.createLinearGradient(-half, 0, half, 0);
  k.addColorStop(0, dark);
  k.addColorStop(0.22, mid);
  k.addColorStop(0.5, light);
  k.addColorStop(0.78, mid);
  k.addColorStop(1, dark);
  return k;
}

function rivets(g: G, pts: number[]): void {
  for (let i = 0; i < pts.length; i += 2) {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.beginPath();
    g.arc(pts[i] + 0.3, pts[i + 1] + 0.4, 0.95, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.beginPath();
    g.arc(pts[i], pts[i + 1], 0.6, 0, 7);
    g.fill();
  }
}

// ---------- Vehículos ----------

interface Tone { light: string; mid: string; dark: string; camo: string; accent: string }

const TONES: Record<string, Tone> = {
  p1: { light: '#5fb8a8', mid: '#2b7f73', dark: '#123f3a', camo: '#1c5c54', accent: '#ffc21f' },
  p2: { light: '#a08ed0', mid: '#66549c', dark: '#2f2552', camo: '#4b3c7a', accent: '#7dfbe0' },
  explorador: { light: '#c9c3b1', mid: '#958e7b', dark: '#4a463b', camo: '#77705f', accent: '#e2583a' },
  veloz: { light: '#8db6d3', mid: '#4b7a9c', dark: '#1f3b50', camo: '#365f7e', accent: '#f2f6fa' },
  artillero: { light: '#d99a63', mid: '#a5622f', dark: '#4f2b12', camo: '#7f4a22', accent: '#ffd45c' },
  coloso4: { light: '#84a066', mid: '#4f6b38', dark: '#24331a', camo: '#3a5129', accent: '#d9c65f' },
  coloso3: { light: '#a9a463', mid: '#736f36', dark: '#363417', camo: '#575327', accent: '#d9c65f' },
  coloso2: { light: '#b98a55', mid: '#80592c', dark: '#3c2811', camo: '#634420', accent: '#ffd089' },
  coloso1: { light: '#b9695c', mid: '#83392f', dark: '#3d1712', camo: '#642a22', accent: '#ffb199' },
  alerta: { light: '#ff8fa6', mid: '#d92c50', dark: '#6d1024', camo: '#b01d3e', accent: '#ffffff' },
  hielo: { light: '#dff3fd', mid: '#93bfd6', dark: '#46728a', camo: '#7eadc6', accent: '#ffffff' },
  aturdido: { light: '#ffffff', mid: '#cfd6df', dark: '#7d8794', camo: '#b9c1cc', accent: '#ffffff' },
};

/** Oruga: banda de goma, eslabones que avanzan y ruedas de apoyo. `phase` va de 0 a 1. */
function track(g: G, x: number, w: number, h: number, phase: number): void {
  g.save();
  box(g, x - w / 2, -h / 2, w, h, w * 0.42);
  const k = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  k.addColorStop(0, '#0e0f12');
  k.addColorStop(0.5, '#3a3d43');
  k.addColorStop(1, '#0e0f12');
  g.fillStyle = k;
  g.fill();
  g.clip();
  const pitch = 4.6;
  for (let y = -h / 2 - pitch + phase * pitch; y < h / 2 + pitch; y += pitch) {
    g.fillStyle = '#5b5f67';
    g.fillRect(x - w / 2 + 0.6, y, w - 1.2, 2.5);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(x - w / 2 + 0.6, y, w - 1.2, 0.7);
    g.fillStyle = '#1b1c20';
    g.fillRect(x - w * 0.12, y, w * 0.24, 2.5);
  }
  // Curvatura en los extremos.
  const e = g.createLinearGradient(0, -h / 2, 0, h / 2);
  e.addColorStop(0, 'rgba(0,0,0,0.75)');
  e.addColorStop(0.14, 'rgba(0,0,0,0)');
  e.addColorStop(0.86, 'rgba(0,0,0,0)');
  e.addColorStop(1, 'rgba(0,0,0,0.75)');
  g.fillStyle = e;
  g.fillRect(x - w / 2, -h / 2, w, h);
  g.restore();
}

function wheel(g: G, x: number, y: number, phase: number): void {
  g.save();
  box(g, x - 4.6, y - 6.4, 9.2, 12.8, 2.6);
  const k = g.createLinearGradient(x - 4.6, 0, x + 4.6, 0);
  k.addColorStop(0, '#0c0d0f');
  k.addColorStop(0.5, '#41444a');
  k.addColorStop(1, '#0c0d0f');
  g.fillStyle = k;
  g.fill();
  g.clip();
  g.strokeStyle = 'rgba(0,0,0,0.7)';
  g.lineWidth = 1.1;
  for (let i = -3; i < 5; i++) {
    const yy = y - 6.4 + (i + phase) * 3.2;
    g.beginPath();
    g.moveTo(x - 5, yy + 1.8);
    g.lineTo(x, yy);
    g.lineTo(x + 5, yy + 1.8);
    g.stroke();
  }
  g.restore();
}

/** Chapa con volumen, manchas de camuflaje, suciedad y borde iluminado. */
function plate(g: G, pts: number[], half: number, t: Tone, camo: boolean, seed: number): void {
  poly(g, pts);
  g.fillStyle = round(g, half, t.light, t.mid, t.dark);
  g.fill();
  g.save();
  g.clip();
  if (camo) {
    g.fillStyle = t.camo;
    g.globalAlpha = 0.62;
    for (let i = 0; i < 7; i++) {
      const a = seed * 1.7 + i * 2.4;
      const x = Math.sin(a) * half * 0.8;
      const y = Math.cos(a * 1.3) * 24;
      g.beginPath();
      g.ellipse(x, y, 5 + ((i * 3) % 5), 3 + ((i * 2) % 3), a, 0, 7);
      g.ellipse(x + 4, y + 3, 4, 2.6, a + 1, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  // Luz frontal y sombra trasera.
  const v = g.createLinearGradient(0, -30, 0, 30);
  v.addColorStop(0, 'rgba(255,255,255,0.2)');
  v.addColorStop(0.35, 'rgba(255,255,255,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = v;
  g.fillRect(-40, -40, 80, 80);
  g.restore();
  poly(g, pts);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(0,0,0,0.65)';
  g.lineWidth = 1.5;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.2)';
  g.lineWidth = 0.6;
  g.stroke();
}

function grille(g: G, y: number, w: number, h: number): void {
  box(g, -w / 2, y, w, h, 1.4);
  g.fillStyle = '#17181b';
  g.fill();
  for (let i = 1.4; i < h - 0.8; i += 2.2) {
    g.fillStyle = '#5a5e66';
    g.fillRect(-w / 2 + 1.4, y + i, w / 2 - 2.2, 1);
    g.fillRect(0.8, y + i, w / 2 - 2.2, 1);
  }
}

function lamp(g: G, x: number, y: number): void {
  const k = g.createRadialGradient(x, y, 0, x, y, 5);
  k.addColorStop(0, 'rgba(255,246,200,0.95)');
  k.addColorStop(0.35, 'rgba(255,225,130,0.6)');
  k.addColorStop(1, 'rgba(255,215,110,0)');
  g.fillStyle = k;
  g.fillRect(x - 5, y - 5, 10, 10);
}

function gun(g: G, x: number, from: number, to: number, w: number, brake: number, t: Tone): void {
  const k = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  k.addColorStop(0, '#1d1f23');
  k.addColorStop(0.4, '#a3a9b2');
  k.addColorStop(1, '#25272c');
  g.fillStyle = k;
  g.fillRect(x - w / 2, to, w, from - to);
  // Evacuador de gases.
  const mid = from + (to - from) * 0.45;
  box(g, x - w * 0.72, mid - 3, w * 1.44, 6, 1.2);
  g.fillStyle = round(g, w, t.light, t.mid, t.dark);
  g.fill();
  if (brake) {
    box(g, x - brake / 2, to - 1, brake, 6, 1.4);
    g.fillStyle = '#4a4e56';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.7)';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#0d0e10';
    g.fillRect(x - brake / 2, to + 1.2, brake * 0.28, 1.8);
    g.fillRect(x + brake * 0.22, to + 1.2, brake * 0.28, 1.8);
  }
}

function hatch(g: G, x: number, y: number, r: number, t: Tone): void {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  const k = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
  k.addColorStop(0, t.light);
  k.addColorStop(0.7, t.mid);
  k.addColorStop(1, t.dark);
  g.fillStyle = k;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 0.9;
  g.stroke();
  g.fillStyle = '#0c1a22';
  g.fillRect(x - r * 0.5, y - r * 0.72, r, r * 0.34);
  g.fillStyle = 'rgba(120,220,255,0.55)';
  g.fillRect(x - r * 0.4, y - r * 0.68, r * 0.5, r * 0.14);
}

function antenna(g: G, x: number, y: number, len: number): void {
  g.strokeStyle = '#121316';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + len * 0.16, y + len);
  g.stroke();
  g.fillStyle = '#2b2d32';
  g.beginPath();
  g.arc(x, y, 1.4, 0, 7);
  g.fill();
}

const HULLS: Record<Tank['kind'], (g: G, t: Tone, phase: number) => void> = {
  player(g, t, p) {
    for (const s of [-1, 1]) track(g, s * 23.5, 13, 58, p);
    plate(g, mirror([10, -29, 17, -22, 18, 22, 14, 28]), 18, t, true, 1);
    poly(g, mirror([9, -26, 14, -20, 0, -13]));
    g.fillStyle = 'rgba(255,255,255,0.13)';
    g.fill();
    // Galón distintivo.
    g.strokeStyle = t.accent;
    g.lineWidth = 2.2;
    g.lineJoin = 'miter';
    g.beginPath();
    g.moveTo(-8, -17);
    g.lineTo(0, -23);
    g.lineTo(8, -17);
    g.stroke();
    grille(g, 14, 24, 11);
    for (const s of [-1, 1]) lamp(g, s * 12.5, -25);
    rivets(g, [-15, -14, 15, -14, -15, 0, 15, 0, -15, 11, 15, 11]);
  },
  explorador(g, t, p) {
    for (const s of [-1, 1]) track(g, s * 20.5, 11, 50, p);
    plate(g, mirror([9, -24, 15, -18, 15, 20, 11, 24]), 15, t, true, 4);
    grille(g, 13, 18, 8);
    for (const s of [-1, 1]) lamp(g, s * 10, -20);
    rivets(g, [-12, -12, 12, -12, -12, 9, 12, 9]);
  },
  veloz(g, t, p) {
    g.fillStyle = '#17181b';
    for (const y of [-19, -4, 13]) g.fillRect(-20, y - 1.2, 40, 2.4);
    for (const s of [-1, 1]) for (const y of [-19, -4, 13]) wheel(g, s * 18.5, y, p);
    plate(g, mirror([3, -30, 11, -17, 13, 4, 13, 20, 9, 26]), 13, t, false, 2);
    // Franjas de carrera.
    g.fillStyle = t.accent;
    g.globalAlpha = 0.85;
    g.fillRect(-4, -20, 2.4, 40);
    g.fillRect(1.6, -20, 2.4, 40);
    g.globalAlpha = 1;
    poly(g, mirror([5, -19, 8.5, -12]));
    g.fillStyle = '#0d1c26';
    g.fill();
    g.fillStyle = 'rgba(140,225,255,0.4)';
    g.fillRect(-4, -18.4, 5, 2);
    grille(g, 15, 15, 7);
    for (const s of [-1, 1]) lamp(g, s * 5, -25);
  },
  artillero(g, t, p) {
    for (const s of [-1, 1]) track(g, s * 23, 12, 54, p);
    plate(g, mirror([13, -23, 18, -16, 18, 25, 15, 28]), 18, t, true, 7);
    // Estabilizadores traseros.
    for (const s of [-1, 1]) {
      box(g, s * 13 - 3, 22, 6, 9, 1.5);
      g.fillStyle = '#42454c';
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.stroke();
    }
    for (const s of [-1, 1]) lamp(g, s * 13, -20);
    rivets(g, [-15, -10, 15, -10, -15, 4, 15, 4, -15, 17, 15, 17]);
  },
  coloso(g, t, p) {
    for (const s of [-1, 1]) track(g, s * 24.5, 14, 62, p);
    plate(g, mirror([13, -31, 20, -23, 20, 25, 16, 31]), 20, t, true, 9);
    // Faldones blindados.
    for (const s of [-1, 1]) {
      for (const y of [-25, -8, 9]) {
        box(g, s * 27 - 4.5, y, 9, 15.5, 1.5);
        g.fillStyle = s < 0 ? t.mid : t.camo;
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.65)';
        g.lineWidth = 1;
        g.stroke();
        rivets(g, [s * 27, y + 3, s * 27, y + 12.5]);
      }
    }
    grille(g, 18, 26, 10);
    for (const s of [-1, 1]) lamp(g, s * 14, -26);
  },
};

const TURRETS: Record<Tank['kind'], (g: G, t: Tone) => void> = {
  player(g, t) {
    gun(g, 0, -8, -41, 5, 10, t);
    plate(g, mirror([5, -14, 12, -8, 14, 5, 9, 14]), 14, t, false, 3);
    box(g, -8, 9, 16, 5.5, 1.5);
    g.fillStyle = t.camo;
    g.fill();
    hatch(g, 5, 2, 4.8, t);
    g.fillStyle = t.accent;
    g.fillRect(-10, -3, 6, 1.8);
    g.fillRect(-10, 0, 6, 1.8);
    antenna(g, -8, 11, 15);
  },
  explorador(g, t) {
    gun(g, 0, -7, -31, 4.4, 0, t);
    g.beginPath();
    g.arc(0, 0, 11, 0, 7);
    const k = g.createRadialGradient(-3, -4, 1, 0, 0, 11);
    k.addColorStop(0, t.light);
    k.addColorStop(0.65, t.mid);
    k.addColorStop(1, t.dark);
    g.fillStyle = k;
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.65)';
    g.lineWidth = 1.4;
    g.stroke();
    hatch(g, 2.5, 2.5, 4, t);
    g.fillStyle = t.accent;
    g.beginPath();
    g.arc(-5, -2, 1.7, 0, 7);
    g.fill();
  },
  veloz(g, t) {
    gun(g, 0, -4, -29, 2.8, 5, t);
    plate(g, mirror([3, -9, 7.5, -2, 7.5, 6, 4, 9]), 8, t, false, 5);
    hatch(g, 0, 2, 3.3, t);
    antenna(g, -5, 7, 14);
    antenna(g, 5, 7, 11);
  },
  artillero(g, t) {
    gun(g, 0, -10, -47, 5.6, 13, t);
    plate(g, mirror([9, -12, 14, -7, 14, 15, 11, 19]), 14, t, true, 6);
    // Munición y caja de herramientas.
    for (let i = 0; i < 4; i++) {
      box(g, -10.5 + i * 5.4, 11, 4.4, 6, 1);
      g.fillStyle = '#c9a24a';
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.55)';
      g.lineWidth = 0.7;
      g.stroke();
    }
    hatch(g, -5.5, 2, 4.4, t);
    box(g, 4, -3, 7, 9, 1.2);
    g.fillStyle = t.dark;
    g.fill();
  },
  coloso(g, t) {
    for (const s of [-1, 1]) gun(g, s * 5.5, -10, -39, 5, 8.5, t);
    plate(g, mirror([9, -15, 16, -8, 17, 6, 11, 16]), 17, t, true, 8);
    hatch(g, -6, 3, 4.8, t);
    hatch(g, 6.5, 5, 3.8, t);
    g.fillStyle = t.accent;
    poly(g, mirror([0, -11, 4, -7, 0, -3]));
    g.fill();
    rivets(g, [-12, -5, 12, -5, -12, 9, 12, 10]);
    antenna(g, 10, 11, 14);
  },
};

export const TREAD_FRAMES = 6;
/** Lado, en casillas, del lienzo de un vehículo (deja margen para el cañón). */
export const TANK_CANVAS = 1.75;

const tankArt = (key: string, px: number, draw: (g: G) => void) =>
  art(key, 64 * TANK_CANVAS, px / 64, (g) => {
    g.translate(32 * TANK_CANVAS, 32 * TANK_CANVAS);
    draw(g);
  });

export const hullArt = (kind: Tank['kind'], tone: string, frame: number, px: number) =>
  tankArt(`h${kind}${tone}${frame}`, px, (g) => HULLS[kind](g, TONES[tone], frame / TREAD_FRAMES));

export const turretArt = (kind: Tank['kind'], tone: string, px: number) =>
  tankArt(`t${kind}${tone}`, px, (g) => TURRETS[kind](g, TONES[tone]));

/** Silueta para la sombra proyectada. */
export function shadowOf(source: Art, key: string): Art {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = source.width;
    c.height = source.height;
    const g = c.getContext('2d')!;
    g.drawImage(source, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    cache.set(key, c);
  }
  return c;
}

// ---------- Terrenos (una celda es media casilla y mide 8) ----------

export const brickArt = (color: string, variant: number, scale: number) =>
  art(`adobe${color}${variant}`, 8, scale, (g) => {
    g.fillStyle = '#2b211b';
    g.fillRect(0, 0, 8, 8);
    for (let row = 0; row < 2; row++) {
      const cuts = (row + variant) % 2 ? [-2, 2, 6, 10] : [0, 4, 8];
      for (let i = 0; i < cuts.length - 1; i++) {
        const x = cuts[i] + 0.2;
        const w = 3.6;
        const y = row * 4 + 0.2;
        box(g, x, y, w, 3.6, 0.45);
        g.fillStyle = color;
        g.fill();
        const shade = ((variant * 5 + row * 3 + i * 7) % 5) / 5;
        g.fillStyle = `rgba(0,0,0,${0.05 + shade * 0.2})`;
        g.fill();
        const k = g.createLinearGradient(0, y, 0, y + 3.6);
        k.addColorStop(0, 'rgba(255,235,210,0.42)');
        k.addColorStop(0.3, 'rgba(255,235,210,0.06)');
        k.addColorStop(1, 'rgba(0,0,0,0.36)');
        g.fillStyle = k;
        g.fill();
        g.fillStyle = 'rgba(0,0,0,0.2)';
        for (let d = 0; d < 4; d++) g.fillRect(x + ((d * 1.7 + variant) % 3.2), y + ((d * 1.1 + i) % 3.2), 0.3, 0.3);
      }
    }
  });

/** Placa de una casilla completa; cada celda usa su cuarto. */
export const steelArt = (scale: number) =>
  art('acero', 16, scale, (g) => {
    box(g, 0.2, 0.2, 15.6, 15.6, 1);
    const k = g.createLinearGradient(0, 0, 16, 16);
    k.addColorStop(0, '#d5dce4');
    k.addColorStop(0.45, '#8d97a3');
    k.addColorStop(0.55, '#a9b3be');
    k.addColorStop(1, '#565f6a');
    g.fillStyle = k;
    g.fill();
    g.strokeStyle = '#2c3138';
    g.lineWidth = 0.4;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 0.12;
    for (let i = 1; i < 16; i += 0.6) {
      g.beginPath();
      g.moveTo(1, i);
      g.lineTo(15, i);
      g.stroke();
    }
    box(g, 2.6, 2.6, 10.8, 10.8, 0.7);
    g.strokeStyle = 'rgba(0,0,0,0.42)';
    g.lineWidth = 0.35;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fill();
    for (const x of [1.5, 14.5]) {
      for (const y of [1.5, 14.5]) {
        g.fillStyle = '#3c434c';
        g.beginPath();
        g.arc(x, y, 0.65, 0, 7);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.6)';
        g.beginPath();
        g.arc(x - 0.18, y - 0.18, 0.25, 0, 7);
        g.fill();
      }
    }
  });

export const WATER_FRAMES = 16;
/** Tesela continua de una casilla con oleaje en bucle. */
export const waterArt = (frame: number, scale: number) =>
  art(`agua${frame}`, 16, scale, (g) => {
    const t = (frame / WATER_FRAMES) * Math.PI * 2;
    const f = (Math.PI * 2) / 16;
    g.fillStyle = '#12466f';
    g.fillRect(0, 0, 16, 16);
    for (let band = 0; band < 4; band++) {
      const wave = (x: number) => band * 4 + 2 + Math.sin(x * f + t + band * 1.6) * 0.8 + Math.sin(x * f * 2 - t + band) * 0.4;
      g.beginPath();
      for (let x = 0; x <= 16; x += 0.5) g.lineTo(x, wave(x));
      g.strokeStyle = 'rgba(70,150,195,0.32)';
      g.lineWidth = 1.7;
      g.stroke();
      g.strokeStyle = 'rgba(205,240,255,0.4)';
      g.lineWidth = 0.28;
      g.stroke();
    }
  });

export const iceArt = (scale: number) =>
  art('hielo', 16, scale, (g) => {
    const k = g.createLinearGradient(0, 0, 16, 16);
    k.addColorStop(0, '#cfe8f6');
    k.addColorStop(0.5, '#a3cbe2');
    k.addColorStop(1, '#c4e2f2');
    g.fillStyle = k;
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = 'rgba(255,255,255,0.4)';
    poly(g, [2, 0, 6, 0, 0, 6, 0, 2]);
    g.fill();
    poly(g, [14, 5, 16, 3, 16, 7, 7, 16, 3, 16]);
    g.fill();
    g.strokeStyle = 'rgba(70,120,155,0.4)';
    g.lineWidth = 0.22;
    for (const line of [[3, 9, 6, 11, 7, 14], [6, 11, 10, 10], [11, 3, 12, 6, 15, 8]]) {
      g.beginPath();
      for (let i = 0; i < line.length; i += 2) g.lineTo(line[i], line[i + 1]);
      g.stroke();
    }
  });

/** Copa de follaje vista desde arriba; sobresale un poco de su celda. */
export const bushArt = (color: string, variant: number, scale: number) =>
  art(`mata${color}${variant}`, 14, scale, (g) => {
    g.translate(7, 7);
    const leaf = (x: number, y: number, r: number, a: number, shade: string) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.5, 0, 0, 7);
      g.fillStyle = color;
      g.fill();
      g.fillStyle = shade;
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.22)';
      g.lineWidth = 0.14;
      g.beginPath();
      g.moveTo(-r, 0);
      g.lineTo(r, 0);
      g.stroke();
      g.restore();
    };
    const layers: Array<[number, number, string]> = [
      [13, 4.6, 'rgba(0,18,6,0.62)'], [11, 3.5, 'rgba(0,18,6,0.34)'], [8, 2.2, 'rgba(255,255,200,0.02)'], [5, 1, 'rgba(255,255,190,0.24)'],
    ];
    layers.forEach(([n, d, shade], l) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + l * 0.7 + variant * 1.1;
        leaf(Math.cos(a) * d, Math.sin(a) * d, 1.9 + ((i * 7 + variant) % 3) * 0.25, a + 0.5, shade);
      }
    });
  });

// ---------- Baliza y potenciadores ----------

export const beaconArt = (alive: boolean, scale: number) =>
  art(`baliza${alive}`, 16, scale, (g) => {
    g.translate(8, 8);
    const ring = (r: number, light: string, dark: string) => {
      const k = g.createLinearGradient(-r, -r, r, r);
      k.addColorStop(0, light);
      k.addColorStop(1, dark);
      g.beginPath();
      for (let i = 0; i < 8; i++) g.lineTo(Math.cos(((i + 0.5) * Math.PI) / 4) * r, Math.sin(((i + 0.5) * Math.PI) / 4) * r);
      g.closePath();
      g.fillStyle = k;
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.55)';
      g.lineWidth = 0.3;
      g.stroke();
    };
    ring(7.8, '#8d98aa', '#333b49');
    ring(6.2, '#3a4353', '#6c7789');
    ring(5, '#141a25', '#273042');
    if (!alive) {
      g.fillStyle = '#0b0d12';
      g.beginPath();
      g.arc(0, 0, 4.2, 0, 7);
      g.fill();
      const shards = [[-3, -1, 1.4], [1.5, -2.4, 1.1], [2.6, 1.8, 1.5], [-1.2, 2.6, 1]];
      for (const [x, y, r] of shards) {
        poly(g, [x, y - r, x + r * 0.7, y, x, y + r, x - r * 0.5, y + 0.2]);
        g.fillStyle = '#3f6b78';
        g.fill();
      }
      return;
    }
    // Cristal facetado.
    const facets: Array<[number[], string]> = [
      [[0, -4.6, 3.1, 0, 0, 0], '#8ff2ff'], [[0, -4.6, -3.1, 0, 0, 0], '#e6fdff'],
      [[0, 4.6, 3.1, 0, 0, 0], '#1383a8'], [[0, 4.6, -3.1, 0, 0, 0], '#36bfdc'],
    ];
    for (const [pts, c] of facets) {
      poly(g, pts);
      g.fillStyle = c;
      g.fill();
    }
    poly(g, [0, -4.6, 3.1, 0, 0, 4.6, -3.1, 0]);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 0.25;
    g.stroke();
  });

export const POWER_COLOR: Record<PowerKind, string> = {
  mejora: '#ffc928', vida: '#ff5d7a', onda: '#ff8a3c', pausa: '#57c7ff', fortin: '#9be15d', escudo: '#8ff6ff',
};

export const powerArt = (kind: PowerKind, scale: number) =>
  art(`pot${kind}`, 16, scale, (g) => {
    const c = POWER_COLOR[kind];
    g.translate(8, 8);
    box(g, -7, -7, 14, 14, 3.4);
    const k = g.createLinearGradient(0, -7, 0, 7);
    k.addColorStop(0, '#34415c');
    k.addColorStop(1, '#0e1422');
    g.fillStyle = k;
    g.fill();
    g.strokeStyle = c;
    g.lineWidth = 0.9;
    g.stroke();
    box(g, -6, -6, 12, 5, 2.6);
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fill();
    g.fillStyle = g.strokeStyle = c;
    g.lineWidth = 1.3;
    g.lineJoin = g.lineCap = 'round';
    switch (kind) {
      case 'mejora':
        for (const y of [-1.6, 1.4, 4.2]) {
          g.beginPath();
          g.moveTo(-3.4, y);
          g.lineTo(0, y - 2.6);
          g.lineTo(3.4, y);
          g.stroke();
        }
        break;
      case 'vida':
        g.fillRect(-1.4, -4, 2.8, 8);
        g.fillRect(-4, -1.4, 8, 2.8);
        break;
      case 'onda':
        for (const r of [1.2, 3, 4.7]) {
          g.beginPath();
          g.arc(0, 0, r, 0, 7);
          if (r < 2) g.fill();
          else g.stroke();
        }
        break;
      case 'pausa':
        box(g, -3.4, -3.8, 2.4, 7.6, 0.7);
        g.fill();
        box(g, 1, -3.8, 2.4, 7.6, 0.7);
        g.fill();
        break;
      case 'fortin':
        poly(g, [-4.2, 4, -4.2, -3.6, -2.2, -3.6, -2.2, -1.6, -1, -1.6, -1, -3.6, 1, -3.6, 1, -1.6, 2.2, -1.6, 2.2, -3.6, 4.2, -3.6, 4.2, 4]);
        g.fill();
        break;
      case 'escudo':
        g.beginPath();
        g.moveTo(0, -4.4);
        g.lineTo(3.8, -3);
        g.quadraticCurveTo(3.8, 2.4, 0, 4.7);
        g.quadraticCurveTo(-3.8, 2.4, -3.8, -3);
        g.closePath();
        g.stroke();
        g.globalAlpha = 0.45;
        g.fill();
        break;
    }
  });
