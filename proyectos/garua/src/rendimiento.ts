import type * as THREE from 'three';

/** Resolución dinámica y panel de medición. */
export class Rendimiento {
  escala = 1; private inicio = 1; private techo = 1; private tiempos: number[] = []; private anterior = 0;
  private fijo = 0; private inutiles = 0; private antesDe = 0; private tPanel = 0;
  cpu = 0; llamadas = 0; triangulos = 0;
  private panel = document.querySelector('#depuracion') as HTMLElement;

  constructor(private r: THREE.WebGLRenderer) {}
  /** `inicial` es la escala que dejó la medición: se usa como punto de partida y como techo. */
  configurar(maxima: number, inicial = maxima) { this.inicio = this.escala = this.techo = Math.min(maxima, Math.max(1, inicial)); this.inutiles = 0; this.fijo = 0; this.reiniciar(); }

  /** Devuelve true si cambió la escala. */
  cuadro(ahora: number): boolean {
    const d = ahora - this.anterior; this.anterior = ahora;
    if (d > 0 && d < 500) { this.tiempos.push(d); if (this.tiempos.length > 240) this.tiempos.shift(); }
    if (ahora < this.fijo || this.tiempos.length < 60) return false;
    let m = 0; for (let i = this.tiempos.length - 60; i < this.tiempos.length; i++) m += this.tiempos[i]; m /= 60;
    this.fijo = ahora + 1000;
    if (this.antesDe) {
      // Si bajar la resolución no ayuda, el límite es otro (modo de bajo consumo o CPU): se restaura la nitidez
      if (m > this.antesDe * 0.95 && m > 18) this.inutiles++; else this.inutiles = 0;
      this.antesDe = 0;
      if (this.inutiles >= 3) { this.escala = this.inicio; this.fijo = Infinity; return true; }
    }
    if (m > 17.9 && this.escala > 1) { this.antesDe = m; this.techo = Math.max(1, this.escala * 0.96); this.escala = Math.max(1, this.escala * 0.9); this.tiempos.length = 0; return true; }
    // Sube de a poco y nunca por encima de donde ya falló
    if (m < 17 && this.escala < this.techo - 0.01) { this.escala = Math.min(this.techo, this.escala * 1.05); this.fijo = ahora + 6000; return true; }
    return false;
  }
  reiniciar() { this.tiempos.length = 0; this.anterior = performance.now(); this.antesDe = 0; if (this.fijo !== Infinity) this.fijo = this.anterior + 2000; }
  fps() { const t = this.tiempos; return t.length ? 1000 * t.length / t.reduce((a, b) => a + b, 0) : 0; }

  mostrar(ahora: number, extra: string, memoria: number) {
    if (ahora - this.tPanel < 400) return; this.tPanel = ahora;
    const o = [...this.tiempos].sort((a, b) => b - a), peor = o[Math.floor(o.length * 0.01)] || 0;
    const heap = (performance as any).memory?.usedJSHeapSize, i = this.r.info, c = this.r.domElement;
    this.panel.textContent =
      `fps ${this.fps().toFixed(0)}  1% bajo ${(1000 / (peor || 1e9)).toFixed(0)}  cpu ${this.cpu.toFixed(1)} ms\n` +
      `draw calls ${this.llamadas}  triángulos ${this.triangulos}\n` +
      `memoria gráfica ~${(memoria / 1048576).toFixed(0)} MB  JS ${heap ? (heap / 1048576).toFixed(0) + ' MB' : 'n/d en Safari'}\n` +
      `geometrías ${i.memory.geometries}  texturas ${i.memory.textures}\n` +
      `imagen ${c.width}×${c.height}  escala ${this.escala.toFixed(2)}\n${extra}`;
  }
}
