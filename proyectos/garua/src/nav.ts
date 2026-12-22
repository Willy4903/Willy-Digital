import type { Caja, Mundo } from './mundo';

export interface Punto { x: number; z: number }
const LADO = 0.5, X0 = -22, Z0 = -62, ANCHO = 112, ALTO = 226, R = 0.34;

/** Malla de navegación en cuadrícula de 0,5 m con A*. Solo cubre el piso: el altillo del hangar queda para el jugador. */
export class Nav {
  private libre = new Uint8Array(ANCHO * ALTO);
  private g = new Float32Array(ANCHO * ALTO); private sello = new Int32Array(ANCHO * ALTO); private cerrado = new Int32Array(ANCHO * ALTO); private vez = 0;
  private desde = new Int32Array(ANCHO * ALTO);
  private mont: number[] = []; private pri: number[] = [];

  /** `pasables` da las hojas de las puertas sin llave: el guardia las abre al llegar. */
  constructor(private mundo: Mundo, private pasables: () => Set<Caja>) { this.recalcular(); }

  /** Se llama al cargar o soltar una zona y cada vez que cambia una cerradura. Pinta las cajas sobre la cuadrícula. */
  recalcular() {
    const L = this.libre, no = this.pasables(); L.fill(0);
    const pinta = (c: Caja, m: number, v: number) => {
      const i0 = Math.max(0, Math.ceil((c.x0 - m - X0) / LADO - .5 + 1e-6)), i1 = Math.min(ANCHO - 1, Math.floor((c.x1 + m - X0) / LADO - .5 - 1e-6)), j0 = Math.max(0, Math.ceil((c.z0 - m - Z0) / LADO - .5 + 1e-6)), j1 = Math.min(ALTO - 1, Math.floor((c.z1 + m - Z0) / LADO - .5 - 1e-6));
      for (let j = j0; j <= j1; j++) L.fill(v, j * ANCHO + i0, j * ANCHO + Math.max(i0, i1 + 1));
    };
    for (const c of this.mundo.cajas) if (c.y1 > -.1 && c.y1 <= .35) pinta(c, 0, 1);
    for (const c of this.mundo.cajas) if (c.y1 > .35 && c.y0 < 1.7 && c.activa !== undefined && !no.has(c)) pinta(c, R, 0);
  }

  private celda(x: number, z: number): number {
    const i = Math.floor((x - X0) / LADO), j = Math.floor((z - Z0) / LADO);
    for (let r = 0; r < 7; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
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
  recta(a: Punto, b: Punto): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.2);
    for (let k = 1; k < n; k++) if (!this.esLibre(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) return false;
    return true;
  }

  private meter(c: number, f: number) {
    const mont = this.mont, pri = this.pri; let k = mont.length; mont.push(c); pri.push(f);
    while (k > 0) { const p = (k - 1) >> 1; if (pri[p] <= f) break; mont[k] = mont[p]; pri[k] = pri[p]; k = p; }
    mont[k] = c; pri[k] = f;
  }
  private sacar() {
    const mont = this.mont, pri = this.pri, r = mont[0], c = mont.pop()!, f = pri.pop()!, n = mont.length;
    if (n) {
      let k = 0;
      for (;;) { let q = 2 * k + 1; if (q >= n) break; if (q + 1 < n && pri[q + 1] < pri[q]) q++; if (pri[q] >= f) break; mont[k] = mont[q]; pri[k] = pri[q]; k = q; }
      mont[k] = c; pri[k] = f;
    }
    return r;
  }
  /** Busca desde `ini` hasta `fin` (o hasta gastar `max` celdas de costo si fin < 0). Las marcas por turno evitan limpiar los arreglos en cada llamada. */
  private busca(ini: number, fin: number, max: number) {
    const v = ++this.vez, g = this.g, S = this.sello, C = this.cerrado, L = this.libre, fx = fin % ANCHO, fz = Math.floor(fin / ANCHO); this.mont.length = this.pri.length = 0;
    const h = fin < 0 ? () => 0 : (c: number) => { const a = Math.abs(c % ANCHO - fx), b = Math.abs(Math.floor(c / ANCHO) - fz); return Math.max(a, b) + 0.414 * Math.min(a, b); };
    g[ini] = 0; S[ini] = v; this.desde[ini] = -1; this.meter(ini, h(ini));
    while (this.mont.length) {
      const c = this.sacar(); if (c === fin) return true; if (C[c] === v) continue; C[c] = v; if (g[c] > max) return false;
      const i = c % ANCHO, j = Math.floor(c / ANCHO);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const u = i + a, w = j + b, n = w * ANCHO + u; if ((!a && !b) || u < 0 || w < 0 || u >= ANCHO || w >= ALTO || !L[n] || C[n] === v) continue;
        if (a && b && (!L[j * ANCHO + u] || !L[w * ANCHO + i])) continue;
        const q = g[c] + (a && b ? 1.414 : 1); if (S[n] !== v || q < g[n]) { g[n] = q; S[n] = v; this.desde[n] = c; this.meter(n, q + h(n)); }
      }
    }
    return false;
  }
  private camino(fin: number): Punto[] {
    const crudo: Punto[] = []; for (let c = fin; c >= 0; c = this.desde[c]) crudo.push(this.punto(c)); crudo.reverse(); const r: Punto[] = []; let k = 0;
    while (k < crudo.length - 1) { let n = Math.min(crudo.length - 1, k + 40); while (n > k + 1 && !this.recta(crudo[k], crudo[n])) n--; r.push(crudo[n]); k = n; }
    return r.length ? r : [crudo[0]];
  }
  ruta(x0: number, z0: number, x1: number, z1: number, max = Infinity): Punto[] | null {
    const ini = this.celda(x0, z0), fin = this.celda(x1, z1); if (ini < 0 || fin < 0 || !this.busca(ini, fin, max / LADO)) return null; return this.camino(fin);
  }
  /** Explora todo lo que queda a menos de `max` metros caminando. Después, `costo` y `rutaA` responden al instante. */
  inunda(x: number, z: number, max: number) { const c = this.celda(x, z); if (c < 0) return false; this.busca(c, -1, max / LADO); return true; }
  costo(x: number, z: number) { const c = this.celda(x, z); return c >= 0 && this.sello[c] === this.vez ? this.g[c] * LADO : Infinity; }
  rutaA(x: number, z: number): Punto[] | null { const c = this.celda(x, z); return c >= 0 && this.sello[c] === this.vez ? this.camino(c) : null; }
}

export function largo(x: number, z: number, r: Punto[]): number {
  let d = 0;
  for (const p of r) { d += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; }
  return d;
}
