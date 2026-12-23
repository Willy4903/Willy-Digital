import { H, W } from '../config';
import { Cell, type Dir } from '../types';

export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

const NW = W - 1;
const NH = H - 1;

/** Coste de ocupar la posición (x,y) con un tanque 2x2; Infinity si es infranqueable. */
export function positionCost(cells: Uint8Array, x: number, y: number): number {
  let cost = 1;
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const c = cells[(y + dy) * W + x + dx];
      if (c === Cell.Steel || c === Cell.Water) return Infinity;
      if (c === Cell.Brick) cost += 1.6;
    }
  }
  return cost;
}

/**
 * A* sobre posiciones de tanque. El adobe es transitable con coste extra
 * (hay que abrirse paso a disparos). Devuelve las posiciones sin incluir el origen.
 */
export function findPath(cells: Uint8Array, sx: number, sy: number, gx: number, gy: number): Array<[number, number]> | null {
  const n = NW * NH;
  const g = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const start = sy * NW + sx;
  const goal = gy * NW + gx;
  const heap: Array<[number, number]> = [[0, start]];
  g[start] = 0;

  const push = (f: number, node: number) => {
    heap.push([f, node]);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  while (heap.length) {
    const [, node] = pop();
    if (node === goal) {
      const path: Array<[number, number]> = [];
      for (let c = goal; c !== start; c = from[c]) path.push([c % NW, Math.floor(c / NW)]);
      return path.reverse();
    }
    if (closed[node]) continue;
    closed[node] = 1;
    const x = node % NW;
    const y = Math.floor(node / NW);
    for (let d = 0 as Dir; d < 4; d++) {
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= NW || ny >= NH) continue;
      const next = ny * NW + nx;
      // La casilla objetivo (la baliza o un tanque) se admite aunque esté ocupada.
      const cost = next === goal ? 1 : positionCost(cells, nx, ny);
      if (cost === Infinity) continue;
      const ng = g[node] + cost;
      if (ng < g[next]) {
        g[next] = ng;
        from[next] = node;
        push(ng + Math.abs(nx - gx) + Math.abs(ny - gy), next);
      }
    }
  }
  return null;
}
