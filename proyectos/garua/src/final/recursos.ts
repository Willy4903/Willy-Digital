import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';

export type V3 = [number, number, number];
export interface Luz { tipo: 'tubo' | 'rect' | 'portal'; grupo: number; L: V3; a?: V3; b?: V3; r?: number; c?: V3; u?: V3; v?: V3; volumen?: number }
/** Una sala: su caja (x0, x1, y0, y1, z0, z1), la línea de sondas de reflejo y la malla de sondas de luz ambiente. `area` acota a qué piso pertenece cuando dos cajas se cruzan. */
export interface DatosSala { id: string; caja: number[]; area?: number[]; sondas: { p: V3; d: V3; n: number; capa: number }; malla: { x: number[]; y: number[]; z: number[]; desde: number }; niebla?: number[]; aire?: V3; exterior?: boolean; tinte?: V3 }
export interface DatosBloque {
  salas: DatosSala[]; luces: Luz[]; choques: [number, number, number, number, number, number, boolean][]; testigos: { id: string; c: V3; n: V3 }[]; camaras: { id: string; p: V3; rumbo: number; baja: number }[]; paneles: { x: number; z: number; dir: number }[];
  portales?: { a: string; b: string; caja: number[] }[]; rejas?: number[][]; extra?: Record<string, any>; sh: Float32Array; t1: THREE.Texture; t2: THREE.Texture;
}

const B = import.meta.env.BASE_URL;
// three abre el lector de Zstandard con fetch('data:…'), que una página con política de seguridad estricta bloquea: aquí se resuelve sin pasar por la red
const red = window.fetch.bind(window), WASM = 'data:application/wasm;base64,';
window.fetch = (r, o) => typeof r === 'string' && r.startsWith(WASM) ? Promise.resolve(new Response(Uint8Array.from(atob(r.slice(WASM.length)), c => c.charCodeAt(0)))) : red(r, o);

/** Decodificadores compartidos. Mientras se juega (`suave`), lo que llega sube a la GPU de a una pieza por cuadro para no provocar tirones. */
export class Recursos {
  private k?: KTX2Loader; private g?: GLTFLoader; private cola: (() => void)[] = []; private activos = 0; private despacio = false;
  constructor(readonly render: THREE.WebGLRenderer) {}
  get ktx() { return this.k ??= new KTX2Loader().setTranscoderPath(B + 'basis/').setWorkerLimit(3).detectSupport(this.render); }
  get gltf() { return this.g ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); }
  get suave() { return this.despacio; }
  /** Al dejar de repartir el trabajo se atiende lo que estaba en espera: durante una pantalla de carga nadie llama a `cuadro` y se quedaría ahí para siempre. */
  set suave(s: boolean) { this.despacio = s; if (!s) for (const f of this.cola.splice(0)) f(); }
  /** Espera el turno para un trabajo que ocupa el hilo principal. */
  turno() { return this.suave ? new Promise<void>(r => this.cola.push(r)) : Promise.resolve(); }
  /** Se llama una vez por cuadro: atiende lo que quepa en unos 3 ms, y siempre al menos un trabajo. */
  cuadro() { const t = performance.now(); do { const f = this.cola.shift(); if (!f) return; f(); } while (performance.now() - t < 3); }
  /** Pasa la textura a la GPU apenas llega y suelta la copia que queda en memoria: así el pico de la carga no se duplica. */
  subir(t: THREE.Texture) { const m = (t.mipmaps ?? []) as { data?: ArrayBufferView | null }[]; let b = 0; for (const x of m) b += x.data?.byteLength ?? 0; this.render.initTexture(t); for (const x of m) x.data = null; return b; }
  async usa<T>(p: () => Promise<T>) { this.activos++; try { return await p(); } finally { if (!--this.activos) setTimeout(() => { if (!this.activos) this.reposa(); }, 1500); } }
  /** Texturas en memoria por ruta: varios lotes pueden pedir la misma y se libera con el último. */
  readonly texturas = new Map<string, { p: Promise<THREE.Texture>; usos: number; bytes: number }>();
  /** Sin nada que bajar, suelta los hilos del decodificador: cada uno retiene varios megabytes. */
  reposa() { this.k?.dispose(); this.k = undefined; }
}

/** Conjunto de recursos que se cargan y se liberan juntos, con su avance. */
export class Lote {
  hechos = 0; total = 0; bytes = 0; vivo = true; private propios: { dispose(): void }[] = []; private vistas = new Map<string, Promise<THREE.Texture>>();
  constructor(readonly rec: Recursos, public avance: (f: number) => void = () => {}) {}
  private async cuenta<T>(p: () => Promise<T>): Promise<T> { this.total++; const r = await this.rec.usa(p); this.hechos++; this.avance(this.hechos / this.total); return r; }
  textura(ruta: string, o: { aniso?: number; fijo?: boolean } = {}): Promise<THREE.Texture> {
    const v = this.vistas.get(ruta); if (v) return v; const R = this.rec.texturas; let r = R.get(ruta);
    if (!r) {
      const q = r = { p: null as any as Promise<THREE.Texture>, usos: 0, bytes: 0 }; R.set(ruta, q); q.p = this.rec.usa(() => this.rec.ktx.loadAsync(B + ruta).then(async t => {
        t.wrapS = t.wrapT = o.fijo ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = Math.min(o.aniso ?? 1, this.rec.render.capabilities.getMaxAnisotropy()); t.magFilter = THREE.LinearFilter; t.minFilter = (t.mipmaps?.length ?? 1) > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true;
        await this.rec.turno(); if (q.usos > 0) q.bytes = this.rec.subir(t as THREE.Texture); return t as THREE.Texture;
      })); q.p.catch(() => { if (R.get(ruta) === q) R.delete(ruta); });
    }
    const q = r; q.usos++; this.propios.push({ dispose: () => { if (--q.usos > 0) return; if (R.get(ruta) === q) R.delete(ruta); q.p.then(t => t.dispose(), () => {}); } }); const p = this.cuenta(() => q.p).then(t => { this.bytes += q.bytes / Math.max(1, q.usos); return t; }); this.vistas.set(ruta, p); return p;
  }
  private subir(t: THREE.Texture) { if (!this.vivo) { t.dispose(); return; } this.propios.push(t); this.bytes += this.rec.subir(t); }
  modelo(ruta: string) { return this.cuenta(() => this.rec.gltf.loadAsync(B + ruta).then(g => { g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { this.propios.push(m.geometry); for (const a of Object.values(m.geometry.attributes) as THREE.BufferAttribute[]) this.bytes += a.array.byteLength; if (m.geometry.index) this.bytes += m.geometry.index.array.byteLength; } }); g.scene.updateMatrixWorld(true); return g; })); }
  binario(ruta: string) { return this.cuenta(() => fetch(B + ruta).then(async r => { if (!r.ok) throw new Error(`${ruta}: ${r.status}`); return unzlibSync(new Uint8Array(await r.arrayBuffer())); })); }
  /** Datos de un bloque: salas, luces, choques, armónicos y reflejos prefiltrados. */
  async bloque(ruta: string): Promise<DatosBloque> {
    const d = await this.binario(ruta), n = new DataView(d.buffer, d.byteOffset).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(d.subarray(4, 4 + n))); let o = 4 + n;
    const h = new Uint16Array(d.slice(o, o + j.bytesSh).buffer), sh = new Float32Array(h.length); for (let i = 0; i < h.length; i++) sh[i] = THREE.DataUtils.fromHalfFloat(h[i]); o += j.bytesSh + (-j.bytesSh & 3);
    const arreglo = async (w: number, k: number) => {
      const m: THREE.CompressedTextureMipmap[] = [], l = j.capas; for (let i = 0; i < k; i++) { const a = w >> i, b = a >> 1, t = a * b * 4 * l; m.push({ data: d.slice(o, o + t), width: a, height: b }); o += t; }
      const t = new THREE.CompressedArrayTexture(m, w, w >> 1, l, THREE.RGBAFormat as any, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; await this.rec.turno(); this.subir(t); return t;
    };
    const t1 = await arreglo(256, 7), t2 = await arreglo(128, 6); return { ...j, sh, t1, t2 } as DatosBloque;
  }
  liberar() { this.vivo = false; for (const p of this.propios) p.dispose(); this.propios = []; this.vistas.clear(); }
}
