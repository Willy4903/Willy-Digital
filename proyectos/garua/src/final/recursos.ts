import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';

type V3 = [number, number, number];
export interface Luz { tipo: 'tubo' | 'rect'; grupo: number; L: V3; a?: V3; b?: V3; r?: number; c?: V3; u?: V3; v?: V3; volumen?: number; foco?: number }
export interface DatosLuz {
  luces: Luz[]; choques: [number, number, number, number, number, number, boolean][]; reja: [number, number, number, number]; vigas: number[]; focos: [number, string][];
  sh: { x0: number; nx: number; ys: number[]; zs: number[]; c: Float32Array }; reflejo: { x: number[]; t1: THREE.Texture; t2: THREE.Texture };
}

const B = import.meta.env.BASE_URL;
/** Descarga y decodifica los recursos de una zona, con avance. Todo queda en `propios` para liberarlo al salir. */
export class Cargador {
  readonly ktx: KTX2Loader; readonly gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); hechos = 0; total = 0; propios: { dispose(): void }[] = [];
  constructor(private render: THREE.WebGLRenderer, private avance: (f: number) => void) { this.ktx = new KTX2Loader().setTranscoderPath(B + 'basis/').setWorkerLimit(3).detectSupport(render); this.gltf.setKTX2Loader(this.ktx); }
  private async cuenta<T>(p: Promise<T>): Promise<T> { this.total++; const r = await p; this.hechos++; this.avance(this.hechos / this.total); return r; }
  textura(ruta: string, o: { aniso?: number; fijo?: boolean } = {}) {
    return this.cuenta(this.ktx.loadAsync(B + ruta).then(t => {
      t.wrapS = t.wrapT = o.fijo ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = Math.min(o.aniso ?? 1, this.render.capabilities.getMaxAnisotropy()); t.magFilter = THREE.LinearFilter;
      t.minFilter = (t.mipmaps?.length ?? 1) > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; this.propios.push(t); return t as THREE.Texture;
    }));
  }
  modelo(ruta: string) { return this.cuenta(this.gltf.loadAsync(B + ruta).then(g => { g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) this.propios.push(m.geometry); }); g.scene.updateMatrixWorld(true); return g; })); }
  async luz(ruta: string): Promise<DatosLuz> {
    return this.cuenta(fetch(B + ruta).then(async r => {
      if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
      const d = unzlibSync(new Uint8Array(await r.arrayBuffer())), n = new DataView(d.buffer, d.byteOffset).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(d.subarray(4, 4 + n))); let o = 4 + n;
      const h = new Uint16Array(d.slice(o, o + j.sh.bytes).buffer), c = new Float32Array(h.length); for (let i = 0; i < h.length; i++) c[i] = THREE.DataUtils.fromHalfFloat(h[i]); o += j.sh.bytes + (-j.sh.bytes & 3);
      const arreglo = (w: number, k: number) => {
        const m: THREE.CompressedTextureMipmap[] = [], l = j.reflejo.x.length; for (let i = 0; i < k; i++) { const a = w >> i, b = a >> 1, t = a * b * 4 * l; m.push({ data: d.slice(o, o + t), width: a, height: b }); o += t; }
        const t = new THREE.CompressedArrayTexture(m, w, w >> 1, l, THREE.RGBAFormat as any, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; this.propios.push(t); return t;
      };
      const t1 = arreglo(j.reflejo.ancho, j.reflejo.niveles), t2 = arreglo(j.reflejo.ancho / 2, j.reflejo.niveles - 1);
      return { ...j, sh: { ...j.sh, c }, reflejo: { x: j.reflejo.x, t1, t2 } } as DatosLuz;
    }));
  }
  liberar() { for (const p of this.propios) p.dispose(); this.propios = []; this.ktx.dispose(); }
}
