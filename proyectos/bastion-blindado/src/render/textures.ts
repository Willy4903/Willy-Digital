/** Texturas procedurales dibujadas en canvas (no se usan imágenes externas). */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

function make(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function speckle(g: CanvasRenderingContext2D, s: number, n: number, dark: number, light: number): void {
  for (let i = 0; i < n; i++) {
    const v = Math.random() < 0.5 ? `rgba(0,0,0,${dark})` : `rgba(255,255,255,${light})`;
    g.fillStyle = v;
    const r = 1 + Math.random() * 3;
    g.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
}

/** Sillares de adobe (gris claro: el color lo pone el material). */
export const brickTexture = () =>
  make(128, (g, s) => {
    g.fillStyle = '#6f6660';
    g.fillRect(0, 0, s, s);
    const h = s / 3;
    for (let row = 0; row < 3; row++) {
      for (let i = -1; i < 3; i++) {
        const w = s / 2;
        const x = i * w + (row % 2 ? w / 2 : 0);
        const v = 205 + Math.floor(Math.random() * 45);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x + 3, row * h + 3, w - 6, h - 6);
      }
    }
    speckle(g, s, 260, 0.22, 0.14);
  });

export const groundTexture = () =>
  make(256, (g, s) => {
    g.fillStyle = '#e6e6e6';
    g.fillRect(0, 0, s, s);
    speckle(g, s, 2600, 0.1, 0.16);
    g.strokeStyle = 'rgba(0,0,0,0.09)';
    g.lineWidth = 3;
    g.strokeRect(0, 0, s, s);
  });

export const plateTexture = () =>
  make(128, (g, s) => {
    g.fillStyle = '#c3cbd4';
    g.fillRect(0, 0, s, s);
    speckle(g, s, 200, 0.08, 0.2);
    g.strokeStyle = '#5b6470';
    g.lineWidth = 8;
    g.strokeRect(6, 6, s - 12, s - 12);
    g.fillStyle = '#4a525c';
    for (const x of [22, s - 22]) {
      for (const y of [22, s - 22]) {
        g.beginPath();
        g.arc(x, y, 7, 0, Math.PI * 2);
        g.fill();
      }
    }
  });

export const treadTexture = () =>
  make(64, (g, s) => {
    g.fillStyle = '#23252a';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#5c6068';
    for (let y = 0; y < s; y += 16) g.fillRect(3, y, s - 6, 7);
  });

export const puffTexture = () =>
  make(64, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
