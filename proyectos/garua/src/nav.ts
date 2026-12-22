import type { Mundo } from './mundo';
import type { Puerta } from './nivel';

export interface Punto { x: number; z: number }
const LADO = 0.5, X0 = -22, Z0 = -62, ANCHO = 112, ALTO = 224;

/** Malla de navegación en cuadrícula de 0,5 m con A*. */
export class Nav {
  private libre = new Uint8Array(ANCHO * ALTO);
  private g = new Float32Array(ANCHO * ALTO);
  private desde = new Int32Array(ANCHO * ALTO);
  private cerrado = new Uint8Array(ANCHO * ALTO);

  constructor(private mundo: Mundo, private puertas: Puerta[]) { this.recalcular(); }

  /** Se llama al inicio y cada vez que se desbloquea una puerta. */
  recalcular() {
    const ignorar = new Set(this.puertas.filter(p => !p.bloqueada).map(p => p.caja));
    const obst = this.mundo.cajas.filter(c => c.y1 > 0.35 && c.y0 < 1.7 && !ignorar.has(c));
    const pisos = this.mundo.cajas.filter(c => c.y1 > -0.1 && c.y1 <= 0.35);
    const r = 0.34;
    for (let j = 0; j < ALTO; j++) for (let i = 0; i < ANCHO; i++) {
      const x = X0 + (i + 0.5) * LADO, z = Z0 + (j + 0.5) * LADO;
      this.libre[j * ANCHO + i] = +(
        pisos.some(c => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) &&
        !obst.some(c => x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r));
    }
  }

  private celda(x: number, z: number): number {
    const i = Math.floor((x - X0) / LADO), j = Math.floor((z - Z0) / LADO);
    for (let r = 0; r < 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const u = i + a, v = j + b;
      if (u >= 0 && v >= 0 && u < ANCHO && v < ALTO && this.libre[v * ANCHO + u]) return v * ANCHO + u;
    }
    return -1;
  }
  private punto(c: number): Punto { return { x: X0 + (c % ANCHO + 0.5) * LADO, z: Z0 + (Math.floor(c / ANCHO) + 0.5) * LADO }; }

  esLibre(x: number, z: number): boolean {
    const i = Math.floor((x - X0) / LADO), j = Math.floor((z - Z0) / LADO);
    return i >= 0 && j >= 0 && i < ANCHO && j < ALTO && !!this.libre[j * ANCHO + i];
  }

  private recta(a: Punto, b: Punto): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.2);
    for (let k = 1; k < n; k++) if (!this.esLibre(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) return false;
    return true;
  }

  ruta(x0: number, z0: number, x1: number, z1: number): Punto[] | null {
    const ini = this.celda(x0, z0), fin = this.celda(x1, z1);
    if (ini < 0 || fin < 0) return null;
    this.g.fill(Infinity); this.cerrado.fill(0);
    const fx = fin % ANCHO, fz = Math.floor(fin / ANCHO);
    const h = (c: number) => {
      const a = Math.abs(c % ANCHO - fx), b = Math.abs(Math.floor(c / ANCHO) - fz);
      return Math.max(a, b) + 0.414 * Math.min(a, b);
    };
    const mont: number[] = [], pri: number[] = [];
    const meter = (c: number, f: number) => {
      let k = mont.length; mont.push(c); pri.push(f);
      while (k > 0) { const p = (k - 1) >> 1; if (pri[p] <= f) break; mont[k] = mont[p]; pri[k] = pri[p]; k = p; }
      mont[k] = c; pri[k] = f;
    };
    const sacar = () => {
      const r = mont[0], c = mont.pop()!, f = pri.pop()!, n = mont.length;
      if (n) {
        let k = 0;
        for (;;) {
          let q = 2 * k + 1; if (q >= n) break;
          if (q + 1 < n && pri[q + 1] < pri[q]) q++;
          if (pri[q] >= f) break;
          mont[k] = mont[q]; pri[k] = pri[q]; k = q;
        }
        mont[k] = c; pri[k] = f;
      }
      return r;
    };
    this.g[ini] = 0; this.desde[ini] = -1; meter(ini, h(ini));
    while (mont.length) {
      const c = sacar();
      if (c === fin) break;
      if (this.cerrado[c]) continue;
      this.cerrado[c] = 1;
      const i = c % ANCHO, j = Math.floor(c / ANCHO);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const u = i + a, v = j + b, n = v * ANCHO + u;
        if ((!a && !b) || u < 0 || v < 0 || u >= ANCHO || v >= ALTO || !this.libre[n] || this.cerrado[n]) continue;
        if (a && b && (!this.libre[j * ANCHO + u] || !this.libre[v * ANCHO + i])) continue;
        const g = this.g[c] + (a && b ? 1.414 : 1);
        if (g < this.g[n]) { this.g[n] = g; this.desde[n] = c; meter(n, g + h(n)); }
      }
    }
    if (this.g[fin] === Infinity) return null;
    const crudo: Punto[] = [];
    for (let c = fin; c >= 0; c = this.desde[c]) crudo.push(this.punto(c));
    crudo.reverse();
    const r: Punto[] = [];
    let k = 0;
    while (k < crudo.length - 1) {
      let n = Math.min(crudo.length - 1, k + 40);
      while (n > k + 1 && !this.recta(crudo[k], crudo[n])) n--;
      r.push(crudo[n]); k = n;
    }
    return r.length ? r : [crudo[0]];
  }
}

export function largo(x: number, z: number, r: Punto[]): number {
  let d = 0;
  for (const p of r) { d += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; }
  return d;
}
