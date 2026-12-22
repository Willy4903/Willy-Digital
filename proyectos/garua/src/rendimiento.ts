import type * as THREE from 'three';

/** Resolución dinámica y panel de medición. */
export class Rendimiento {
  escala: number; private max: number; private tiempos: number[] = []; private anterior = 0;
  private fijo = 0; private inutiles = 0; private cambios = 0; private antesDe = 0; private tPanel = 0;
  cpu = 0; llamadas = 0; triangulos = 0;
  private panel = document.querySelector('#depuracion') as HTMLElement;

  constructor(private r: THREE.WebGLRenderer) {
    this.max = Math.min(devicePixelRatio, 2.5); this.escala = this.max;
  }
  /** Devuelve true si cambió la escala y hay que redimensionar. */
  cuadro(ahora: number): boolean {
    const d = ahora - this.anterior; this.anterior = ahora;
    if (d > 0 && d < 500) { this.tiempos.push(d); if (this.tiempos.length > 240) this.tiempos.shift(); }
    if (ahora < this.fijo || this.tiempos.length < 90) return false;
    const u = this.tiempos.slice(-90), m = u.reduce((a, b) => a + b, 0) / 90;
    this.fijo = ahora + 1500;
    if (this.antesDe) {
      // Si bajar la resolución no ayuda, el límite es otro (modo de bajo consumo o CPU): se restaura la nitidez
      if (m > this.antesDe * 0.94 && m > 18) this.inutiles++; else this.inutiles = 0;
      this.antesDe = 0;
      if (this.inutiles >= 2) { this.escala = this.max; this.fijo = Infinity; return true; }
    }
    if (m > 18.2 && this.escala > 1) { this.antesDe = m; this.escala = Math.max(1, this.escala - 0.25); this.cambios++; this.tiempos.length = 0; return true; }
    // Sube solo si hay margen, con tope de cambios para no oscilar
    if (m < 17 && this.cpu < 7 && this.escala < this.max && this.cambios < 6) { this.escala = Math.min(this.max, this.escala + 0.25); this.cambios++; this.fijo = ahora + 8000; this.tiempos.length = 0; return true; }
    return false;
  }
  reiniciar() { this.tiempos.length = 0; this.anterior = performance.now(); this.antesDe = 0; if (this.fijo !== Infinity) this.fijo = this.anterior + 2500; }

  private memoriaGpu(): number {
    const c = this.r.domElement; return c.width * c.height * 4 * (4 + 4 + 1) / 1048576; // MSAA 4x color + profundidad + resolución final
  }
  fps() { const t = this.tiempos; return t.length ? 1000 * t.length / t.reduce((a, b) => a + b, 0) : 0; }

  mostrar(ahora: number, extra: string) {
    if (ahora - this.tPanel < 400) return; this.tPanel = ahora;
    const o = [...this.tiempos].sort((a, b) => b - a), peor = o[Math.floor(o.length * 0.01)] || 0;
    const heap = (performance as any).memory?.usedJSHeapSize, i = this.r.info, c = this.r.domElement;
    this.panel.textContent =
      `fps ${this.fps().toFixed(0)}  1% bajo ${(1000 / (peor || 1e9)).toFixed(0)}  cpu ${this.cpu.toFixed(1)} ms\n` +
      `draw calls ${this.llamadas}  triángulos ${this.triangulos}\n` +
      `memoria JS ${heap ? (heap / 1048576).toFixed(0) + ' MB' : 'n/d en Safari'}  búferes ~${this.memoriaGpu().toFixed(0)} MB\n` +
      `geometrías ${i.memory.geometries}  texturas ${i.memory.textures}\n` +
      `imagen ${c.width}×${c.height}  escala ${this.escala.toFixed(2)}\n${extra}`;
  }
}
