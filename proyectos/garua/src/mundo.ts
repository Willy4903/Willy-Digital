/** Colisiones y rayos contra cajas alineadas a los ejes. Cada bloque del nivel trae las suyas y se las lleva al descargarse. */
export interface Caja {
  x0: number; y0: number; z0: number; x1: number; y1: number; z1: number;
  activa: boolean;
  /** false: barandas y mallas que frenan el paso, pero dejan ver y disparar. */
  opaca: boolean;
  grupo: string;
}
export interface Impacto { t: number; nx: number; ny: number; nz: number }

export class Mundo {
  cajas: Caja[] = [];

  agregar(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, opaca = true, grupo = ''): Caja {
    const c = { x0, x1, y0, y1, z0, z1, activa: true, opaca, grupo };
    this.cajas.push(c);
    return c;
  }

  quitar(grupo: string) { this.cajas = this.cajas.filter(c => c.grupo !== grupo); }

  rayo(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): Impacto | null {
    let mejor = max, eje = -1, signo = 0;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    for (const c of this.cajas) {
      if (!c.activa || !c.opaca) continue;
      let a = (c.x0 - ox) * ix, b = (c.x1 - ox) * ix;
      let t0 = Math.min(a, b), t1 = Math.max(a, b), e = 0;
      a = (c.y0 - oy) * iy; b = (c.y1 - oy) * iy;
      let m = Math.min(a, b);
      if (m > t0) { t0 = m; e = 1; }
      t1 = Math.min(t1, Math.max(a, b));
      a = (c.z0 - oz) * iz; b = (c.z1 - oz) * iz;
      m = Math.min(a, b);
      if (m > t0) { t0 = m; e = 2; }
      t1 = Math.min(t1, Math.max(a, b));
      if (t0 <= t1 && t0 > 0 && t0 < mejor) { mejor = t0; eje = e; signo = -Math.sign([dx, dy, dz][e]); }
    }
    if (eje < 0) return null;
    return { t: mejor, nx: eje === 0 ? signo : 0, ny: eje === 1 ? signo : 0, nz: eje === 2 ? signo : 0 };
  }

  visible(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    return d < 1e-3 || !this.rayo(ax, ay, az, dx / d, dy / d, dz / d, d);
  }

  /** Empuja un cilindro fuera de las cajas; permite deslizarse por las paredes. */
  separar(p: { x: number; y: number; z: number }, radio: number, alto: number, paso: number) {
    for (let k = 0; k < 3; k++) {
      let movio = false;
      for (const c of this.cajas) {
        if (!c.activa || c.y1 <= p.y + paso || c.y0 >= p.y + alto) continue;
        const qx = Math.max(c.x0, Math.min(p.x, c.x1)), qz = Math.max(c.z0, Math.min(p.z, c.z1));
        const dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
        if (d2 >= radio * radio) continue;
        movio = true;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          p.x = qx + dx / d * radio; p.z = qz + dz / d * radio;
        } else {
          const l = p.x - c.x0, r = c.x1 - p.x, n = p.z - c.z0, s = c.z1 - p.z, m = Math.min(l, r, n, s);
          if (m === l) p.x = c.x0 - radio; else if (m === r) p.x = c.x1 + radio;
          else if (m === n) p.z = c.z0 - radio; else p.z = c.z1 + radio;
        }
      }
      if (!movio) break;
    }
  }

  suelo(x: number, z: number, tope: number, radio: number): number {
    let y = -Infinity;
    for (const c of this.cajas) {
      if (c.activa && c.y1 <= tope && c.y1 > y && x > c.x0 - radio && x < c.x1 + radio && z > c.z0 - radio && z < c.z1 + radio) y = c.y1;
    }
    return y;
  }

  /** true si el cilindro no está metido en ninguna caja. */
  holgado(p: { x: number; y: number; z: number }, radio: number, alto: number, paso: number): boolean {
    const r2 = (radio - .002) ** 2;
    return !this.cajas.some(c => { if (!c.activa || c.y1 <= p.y + paso || c.y0 >= p.y + alto) return false; const dx = p.x - Math.max(c.x0, Math.min(p.x, c.x1)), dz = p.z - Math.max(c.z0, Math.min(p.z, c.z1)); return dx * dx + dz * dz < r2; });
  }

  techoLibre(x: number, y: number, z: number, radio: number, alto: number): boolean {
    return !this.cajas.some(c => c.activa && c.y1 > y + 0.4 && c.y0 < y + alto &&
      x > c.x0 - radio && x < c.x1 + radio && z > c.z0 - radio && z < c.z1 + radio);
  }
}
