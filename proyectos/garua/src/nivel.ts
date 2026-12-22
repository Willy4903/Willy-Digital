import * as THREE from 'three';
import { Mundo, type Caja } from './mundo';
import type { Punto } from './nav';

export type Zona = 'muelle' | 'pasillos' | 'servidores' | 'hangar';
type Grupo = Zona | 'comun' | 'mar';

export interface Puerta {
  id: string; x: number; z: number; eje: 'x' | 'z'; ancho: number; alto: number;
  zonas: [Zona, Zona]; bloqueada: boolean; abierta: number; caja: Caja;
  hoja: THREE.Mesh; luz: THREE.Mesh; manual: boolean;
}

const GRIS = { piso: 0x6d747a, muro: 0x9aa1a6, muroAzul: 0x8295a4, muroHangar: 0x93968c, techo: 0x7b8287, mueble: 0x707a80,
  carga: 0x8a7a66, contA: 0x5c7a80, contB: 0x90655a, rack: 0x4f5b66, clave: 0xd59a4e, metal: 0x596066, lancha: 0xb4bcc0 };

/** Acumula cajas en una sola malla por zona: una zona cuesta una llamada de dibujo. */
class Constructor {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; ind: number[] = [];
  caja(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number) {
    const c = new THREE.Color(color);
    const cara = (v: number[][], n: number[], u: number, w: number) => {
      const b = this.pos.length / 3;
      for (const p of v) { this.pos.push(...p); this.nor.push(...n); this.uv.push(p[u], p[w]); this.col.push(c.r, c.g, c.b); }
      this.ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    cara([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], 2, 1);
    cara([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], 2, 1);
    cara([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], 0, 2);
    cara([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], 0, 2);
    cara([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], 0, 1);
    cara([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], 0, 1);
  }
  malla(mat: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.ind);
    const m = new THREE.Mesh(g, mat);
    m.matrixAutoUpdate = false;
    return m;
  }
}

function texturaCuadricula() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const k = c.getContext('2d')!;
  k.fillStyle = '#f2f2f2'; k.fillRect(0, 0, 128, 128);
  k.fillStyle = '#e4e4e4'; k.fillRect(0, 0, 64, 64); k.fillRect(64, 64, 64, 64);
  k.strokeStyle = '#9d9d9d'; k.lineWidth = 3; k.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Nivel {
  mundo = new Mundo();
  puertas: Puerta[] = [];
  grupos: Record<Grupo, THREE.Group>;
  inicio = { x: 0, z: 46, yaw: 0 };
  documento = { x: -13.2, y: 1.05, z: -23.6 };
  consola = { x: -8, y: 1.15, z: -44.7 };
  lancha = { x: 23.3, y: 0.9, z: -50 };
  panelesAlarma = [{ x: 15.7, z: -13 }, { x: -15.7, z: -13 }];
  ronda: Punto[] = [{ x: 16.5, z: -26.5 }, { x: -16.5, z: -26.5 }, { x: -16.5, z: -7.5 }, { x: 16.5, z: -7.5 }];
  luzAlarma: THREE.MeshBasicMaterial;
  private expediente!: THREE.Mesh;
  private pantalla!: THREE.MeshBasicMaterial;
  private bote!: THREE.Group;
  private cons = {} as Record<Grupo, Constructor>;

  constructor(escena: THREE.Scene) {
    this.grupos = {} as Record<Grupo, THREE.Group>;
    for (const z of ['muelle', 'pasillos', 'servidores', 'hangar', 'comun', 'mar'] as Grupo[]) {
      this.grupos[z] = new THREE.Group(); this.cons[z] = new Constructor(); escena.add(this.grupos[z]);
    }
    this.luzAlarma = new THREE.MeshBasicMaterial({ color: 0x5a1a14 });
    this.muelle(); this.pasillos(); this.servidores(); this.hangar();

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: texturaCuadricula() });
    for (const z of Object.keys(this.cons) as Grupo[]) if (this.cons[z].ind.length) this.grupos[z].add(this.cons[z].malla(mat));

    const mar = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x1b3440 }));
    mar.rotation.x = -Math.PI / 2; mar.position.y = -1.1; this.grupos.mar.add(mar);
  }

  // Ayudas de construcción
  private c(g: Grupo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number, choca = true, opaca = true) {
    this.cons[g].caja(x0, x1, y0, y1, z0, z1, color);
    if (choca) this.mundo.agregar(x0, x1, y0, y1, z0, z1, opaca);
  }
  /** Bulto apoyado en el piso, por centro y tamaño. */
  private b(g: Grupo, x: number, z: number, ax: number, alto: number, az: number, color: number, y = 0) {
    this.c(g, x - ax / 2, x + ax / 2, y, y + alto, z - az / 2, z + az / 2, color);
  }
  private muro(g: Grupo, eje: 'x' | 'z', fijo: number, a: number, b: number, alto: number, color: number, vanos: { c: number; w: number; h?: number }[] = [], base = 0) {
    const e = 0.15;
    const p = (u0: number, u1: number, y0: number, y1: number) => eje === 'x'
      ? this.c(g, u0, u1, y0, y1, fijo - e, fijo + e, color)
      : this.c(g, fijo - e, fijo + e, y0, y1, u0, u1, color);
    let u = a;
    for (const v of [...vanos].sort((m, n) => m.c - n.c)) {
      p(u, v.c - v.w / 2, base, alto);
      p(v.c - v.w / 2, v.c + v.w / 2, base + (v.h ?? 2.4), alto);
      u = v.c + v.w / 2;
    }
    p(u, b, base, alto);
  }
  private puerta(id: string, eje: 'x' | 'z', x: number, z: number, zonas: [Zona, Zona], bloqueada = false, ancho = 1.6, alto = 2.4, manual = false) {
    const g = new THREE.BoxGeometry(eje === 'x' ? ancho : 0.1, alto, eje === 'x' ? 0.1 : ancho);
    const hoja = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x4d6470 }));
    hoja.position.set(x, alto / 2, z);
    const luz = new THREE.Mesh(new THREE.BoxGeometry(eje === 'x' ? 0.5 : 0.36, 0.08, eje === 'x' ? 0.36 : 0.5), new THREE.MeshBasicMaterial());
    luz.position.set(x, alto + 0.05, z);
    this.grupos.comun.add(hoja, luz);
    const caja = eje === 'x' ? this.mundo.agregar(x - ancho / 2, x + ancho / 2, 0, alto, z - 0.06, z + 0.06)
      : this.mundo.agregar(x - 0.06, x + 0.06, 0, alto, z - ancho / 2, z + ancho / 2);
    const p = { id, x, z, eje, ancho, alto, zonas, bloqueada, abierta: 0, caja, hoja, luz, manual };
    this.puertas.push(p); this.pintarPuerta(p);
  }
  pintarPuerta(p: Puerta) { (p.luz.material as THREE.MeshBasicMaterial).color.setHex(p.bloqueada ? 0xff4a38 : 0x62e08c); }

  private letrero(g: Grupo, texto: string, x: number, y: number, z: number, giro: number, ancho = 2.2) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const k = c.getContext('2d')!;
    k.fillStyle = '#1b2227'; k.fillRect(0, 0, 512, 96);
    k.fillStyle = '#f0f3f2'; k.textAlign = 'center'; k.textBaseline = 'middle';
    k.font = '600 58px "Helvetica Neue",Arial,sans-serif'; k.fillText(texto, 256, 51, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho * 96 / 512), new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(x, y, z); m.rotation.y = giro; this.grupos[g].add(m);
  }

  private muelle() {
    const c = this.c.bind(this), b = this.b.bind(this);
    c('muelle', -4, 4, -2, 0, 24, 50, GRIS.piso);
    c('muelle', -22, 22, -2, 0, 0, 24, GRIS.piso);
    // Barandas: se ve y se dispara a través de ellas
    const bar = (x0: number, x1: number, z0: number, z1: number) => {
      const largoX = x1 - x0 > z1 - z0, n = Math.max(1, Math.round(Math.max(x1 - x0, z1 - z0) / 2));
      this.mundo.agregar(x0, x1, 0, 1.15, z0, z1, false);
      c('muelle', x0, x1, 1.0, 1.08, z0, z1, GRIS.metal, false);
      c('muelle', x0, x1, 0.52, 0.57, z0, z1, GRIS.metal, false);
      for (let i = 0; i <= n; i++) {
        const u = largoX ? x0 + (x1 - x0) * i / n : (x0 + x1) / 2, w = largoX ? (z0 + z1) / 2 : z0 + (z1 - z0) * i / n;
        c('muelle', u - 0.05, u + 0.05, 0, 1.0, w - 0.05, w + 0.05, GRIS.metal, false);
      }
    };
    bar(-4, -3.9, 24, 50); bar(3.9, 4, 24, 50); bar(-4, 4, 49.9, 50);
    bar(-22, -4, 23.9, 24); bar(4, 22, 23.9, 24);
    this.muro('comun', 'z', -22, 0, 24, 4, GRIS.muro); this.muro('comun', 'z', 22, 0, 24, 4, GRIS.muro);
    this.muro('comun', 'x', 0, -22, -18, 5, GRIS.muro); this.muro('comun', 'x', 0, 18, 22, 5, GRIS.muro);
    // Carga y coberturas
    b('muelle', -2.6, 38, 1.4, 1.1, 1.4, GRIS.carga); b('muelle', 2.6, 32, 1.4, 1.1, 2.2, GRIS.carga);
    b('muelle', -2.7, 27.5, 1.2, 1.1, 1.2, GRIS.carga);
    b('muelle', -13, 16, 6.06, 2.6, 2.44, GRIS.contA); b('muelle', -13, 12.8, 6.06, 2.6, 2.44, GRIS.contB);
    b('muelle', -13, 14.4, 6.06, 2.6, 2.44, GRIS.contA, 2.6);
    b('muelle', 5.5, 15, 2.44, 2.6, 6.06, GRIS.contB); b('muelle', 14, 17, 6.06, 2.6, 2.44, GRIS.contA);
    b('muelle', 15.5, 7, 2.44, 2.6, 6.06, GRIS.contB); b('muelle', 15.5, 7, 2.44, 2.6, 6.06, GRIS.contA, 2.6);
    b('muelle', -2.5, 9, 2.4, 1.1, 1.2, GRIS.carga); b('muelle', 1.5, 5, 1.2, 1.1, 2.4, GRIS.carga);
    b('muelle', -9.5, 4, 1.2, 1.1, 1.2, GRIS.carga); b('muelle', -17, 5, 2.4, 1.1, 1.2, GRIS.carga);
    // Grúa pórtico
    for (const [x, z] of [[8.5, 2.5], [8.5, 21.5], [20, 2.5], [20, 21.5]]) b('muelle', x, z, 0.6, 9, 0.6, GRIS.metal);
    c('muelle', 8.2, 20.3, 9, 9.8, 2, 3, GRIS.metal); c('muelle', 8.2, 20.3, 9, 9.8, 21, 22, GRIS.metal);
    c('muelle', 13.4, 14.8, 9.8, 10.6, 1, 23, GRIS.metal);
    // Balsa de llegada
    c('muelle', -1, 1, -1.15, -0.7, 50.4, 53.6, 0x3f474c, false);
    this.letrero('muelle', 'ESTACIÓN BAJAMAR', -6, 3.55, 0.17, 0, 4.6);
  }

  private pasillos() {
    const b = this.b.bind(this), P: Zona = 'pasillos';
    this.c(P, -18, 18, -0.3, 0, -28, 0, GRIS.piso);
    this.c(P, -18, 18, 3, 3.2, -28, 0, GRIS.techo);
    this.muro('comun', 'x', 0, -18, 18, 5, GRIS.muro, [{ c: -6, w: 1.6 }]);
    this.muro('comun', 'z', -18, -46, 0, 5, GRIS.muro); this.muro('comun', 'z', 18, -28, 0, 5, GRIS.muro);
    this.muro('comun', 'x', -28, -18, 18, 5, GRIS.muro, [{ c: -9, w: 1.6 }]);
    this.muro(P, 'x', -6, -18, 18, 3, GRIS.muro, [{ c: -14, w: 1.6 }, { c: -6, w: 1.6 }, { c: 8, w: 1.6 }]);
    this.muro(P, 'z', -10, -6, 0, 3, GRIS.muro); this.muro(P, 'z', -2, -6, 0, 3, GRIS.muro);
    this.muro(P, 'x', -9, -15, 15, 3, GRIS.muro, [{ c: -9, w: 1.6 }, { c: -1.5, w: 2.7, h: 2.7 }, { c: 6, w: 1.6 }]);
    this.muro(P, 'x', -25, -15, 15, 3, GRIS.muro, [{ c: -1.5, w: 2.7, h: 2.7 }, { c: 6, w: 1.6 }]);
    this.muro(P, 'z', -15, -25, -9, 3, GRIS.muro, [{ c: -20, w: 1.6 }]);
    this.muro(P, 'z', 15, -25, -9, 3, GRIS.muro, [{ c: -21, w: 1.6 }]);
    this.muro(P, 'z', -3, -25, -9, 3, GRIS.muro); this.muro(P, 'z', 0, -25, -9, 3, GRIS.muro, [{ c: -13, w: 1.6 }]);
    this.muro(P, 'x', -16, -15, -3, 3, GRIS.muro, [{ c: -5, w: 1.6 }]);
    this.muro(P, 'x', -17, 0, 15, 3, GRIS.muro, [{ c: 12, w: 1.6 }]);
    const d: [Zona, Zona] = [P, P];
    this.puerta('entrada', 'x', -6, 0, ['muelle', P]); this.puerta('esclusa', 'x', -6, -6, d);
    this.puerta('almacen', 'x', -14, -6, d); this.puerta('taller', 'x', 8, -6, d);
    this.puerta('vestuario', 'x', -9, -9, d); this.puerta('archivo', 'z', -15, -20, d);
    this.puerta('archivo2', 'x', -5, -16, d); this.puerta('guardia', 'x', 6, -9, d);
    this.puerta('guardia2', 'z', 0, -13, d); this.puerta('laboratorio', 'z', 15, -21, d);
    this.puerta('laboratorio2', 'x', 6, -25, d); this.puerta('taquilla', 'x', 12, -17, d);
    this.puerta('servidores', 'x', -9, -28, [P, 'servidores'], true);
    // Columnas y bultos que rompen las líneas de visión de los pasillos
    for (const x of [-11.6, 2.4, 11]) b(P, x, -8.62, 0.5, 3, 0.45, GRIS.muroAzul);
    for (const x of [-4.4, 3, 12]) b(P, x, -25.38, 0.5, 3, 0.45, GRIS.muroAzul);
    b(P, -0.6, -6.5, 1.3, 1.1, 0.7, GRIS.carga); b(P, 13.4, -6.55, 1.2, 1.1, 0.8, GRIS.carga);
    b(P, 17.4, -16, 0.9, 1.1, 1.6, GRIS.carga); b(P, -17.4, -13, 0.9, 1.1, 1.6, GRIS.carga);
    b(P, -13.2, -27.4, 1.6, 1.1, 0.9, GRIS.carga); b(P, 9, -27.4, 1.4, 1.1, 0.9, GRIS.carga);
    b(P, -0.6, -19, 0.8, 1.1, 1.4, GRIS.carga);
    // Vestuario
    for (const x of [-13.5, -11.5]) b(P, x, -12.6, 0.6, 2, 3.6, GRIS.mueble);
    b(P, -7, -12.5, 0.5, 0.45, 2.6, GRIS.mueble);
    // Archivo: estantes y escritorio con el expediente
    for (const x of [-11, -8.8, -6.6]) b(P, x, -21.4, 0.6, 2.2, 4.4, GRIS.mueble);
    b(P, -13.4, -24.2, 1.8, 0.8, 0.9, GRIS.mueble);
    // Sala de guardias
    b(P, 6, -13.2, 2.4, 0.8, 1.2, GRIS.mueble); b(P, 13.9, -10, 1.6, 2, 0.6, GRIS.mueble); b(P, 2.2, -16.3, 3, 0.8, 0.8, GRIS.mueble);
    // Laboratorio
    b(P, 4, -21, 3, 0.95, 1, GRIS.mueble); b(P, 9.5, -21, 3, 0.95, 1, GRIS.mueble); b(P, 1, -18, 1, 2, 1, GRIS.mueble);
    // Almacén y taller
    b(P, -17, -2, 1.2, 2, 3, GRIS.mueble); b(P, -12, -1.2, 2, 1.1, 1.2, GRIS.carga);
    b(P, 3, -1, 5, 0.9, 1, GRIS.mueble); b(P, 15.5, -2.6, 2.4, 1.6, 2, GRIS.carga);

    const e = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.25), new THREE.MeshBasicMaterial({ color: GRIS.clave }));
    e.position.set(this.documento.x, 0.83, -24); e.rotation.y = 0.3; this.grupos[P].add(e); this.expediente = e;
    for (const p of this.panelesAlarma) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.3), this.luzAlarma);
      m.position.set(Math.sign(p.x) * 15.21, 1.4, p.z); this.grupos[P].add(m);
    }
    this.letrero(P, 'ARCHIVO', -15.17, 2.76, -20, -Math.PI / 2, 1.5);
    this.letrero(P, 'SERVIDORES', -9, 2.8, -27.83, 0, 1.7);
    this.letrero(P, 'VESTUARIO', -9, 2.76, -8.83, 0, 1.5);
    this.letrero(P, 'GUARDIA', 6, 2.76, -8.83, 0, 1.5);
    this.letrero(P, 'LABORATORIO', 15.17, 2.76, -21, Math.PI / 2, 1.5);
    this.letrero(P, 'SALIDA', -6, 2.76, -6.17, Math.PI, 1.5);
  }

  private servidores() {
    const S: Zona = 'servidores', b = this.b.bind(this);
    this.c(S, -18, 2, -0.3, 0, -46, -28, GRIS.piso);
    this.c(S, -18, 2, 4.5, 4.7, -46, -28, GRIS.techo);
    this.muro('comun', 'x', -46, -18, 2, 5, GRIS.muroAzul);
    for (const x of [-15, -12, -5, -2]) { b(S, x, -40, 1, 2.2, 4, GRIS.rack); b(S, x, -33.6, 1, 2.2, 3.6, GRIS.rack); }
    b(S, -8.5, -36.5, 1.6, 1.1, 1.6, GRIS.rack);
    b(S, -8, -45.4, 3.2, 0.9, 0.8, GRIS.mueble);
    this.c(S, -17.8, 1.8, 3.6, 3.75, -37.2, -36.4, GRIS.metal, false);
    this.pantalla = new THREE.MeshBasicMaterial({ color: 0x4fc3e8 });
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 0.06), this.pantalla);
    p.position.set(-8, 1.45, -45.6); this.grupos[S].add(p);
    this.letrero(S, 'NEREA', -8, 2.5, -45.83, 0, 2.6);
    this.puerta('hangar', 'z', 2, -40, [S, 'hangar'], true, 2);
    this.letrero(S, 'HANGAR', 1.83, 2.8, -40, -Math.PI / 2, 1.7);
  }

  private hangar() {
    const H: Zona = 'hangar', b = this.b.bind(this), c = this.c.bind(this);
    c(H, 2, 24, -2, 0, -62, -28, GRIS.piso); c(H, 24, 34, -2, 0, -42, -28, GRIS.piso);
    c(H, 2, 34, 10, 10.3, -62, -28, GRIS.techo);
    this.muro('comun', 'z', 2, -62, -28, 10, GRIS.muroHangar, [{ c: -40, w: 2 }]);
    this.muro('comun', 'z', 34, -62, -28, 10, GRIS.muroHangar, [], -2);
    this.muro('comun', 'x', -28, 2, 18, 10, GRIS.muroHangar, [], 5); this.muro('comun', 'x', -28, 18, 34, 10, GRIS.muroHangar);
    this.muro('comun', 'x', -62, 2, 34, 10, GRIS.muroHangar, [{ c: 29, w: 8, h: 6 }]);
    this.puerta('compuerta', 'x', 29, -62, [H, 'muelle'], true, 8, 6, true);
    for (const x of [7, 13, 19, 25, 31]) c(H, x - 0.2, x + 0.2, 9.2, 10, -62, -28, GRIS.metal, false);
    // Borde de la dársena
    this.mundo.agregar(23.9, 24, 0, 1.15, -62, -51.4, false); this.mundo.agregar(23.9, 24, 0, 1.15, -48.6, -42, false);
    this.mundo.agregar(24, 34, 0, 1.15, -42, -41.9, false); this.mundo.agregar(23.95, 24, 0, 1.15, -51.4, -48.6, false);
    for (const [x0, x1, z0, z1] of [[23.9, 24, -62, -51.4], [23.9, 24, -48.6, -42], [24, 34, -42, -41.9]]) {
      c(H, x0, x1, 1, 1.08, z0, z1, GRIS.metal, false);
      c(H, x0, x1, 0.02, 0.1, z0, z1, GRIS.clave, false);
      const n = 5;
      for (let i = 0; i <= n; i++) {
        const u = x1 - x0 > 1 ? x0 + (x1 - x0) * i / n : 23.95, w = x1 - x0 > 1 ? -41.95 : z0 + (z1 - z0) * i / n;
        c(H, u - 0.05, u + 0.05, 0, 1, w - 0.05, w + 0.05, GRIS.metal, false);
      }
    }
    // Altillo con escalera de peldaños de 0,3 m
    c(H, 2.15, 14, 2.75, 3, -34, -28.15, GRIS.metal);
    for (const x of [6, 13.7]) b(H, x, -33.7, 0.3, 2.75, 0.3, GRIS.metal);
    for (let i = 0; i < 9; i++) c(H, 14 + i * 0.5, 14.5 + i * 0.5, 0, 2.7 - i * 0.3, -30.2, -28.15, GRIS.metal);
    this.mundo.agregar(2.15, 14, 3, 4.1, -34, -33.9, false); c(H, 2.15, 14, 4, 4.08, -34, -33.92, GRIS.metal, false);
    this.mundo.agregar(13.9, 14, 3, 4.1, -34, -30.2, false); c(H, 13.92, 14, 4, 4.08, -34, -30.2, GRIS.metal, false);
    // Carga y coberturas
    b(H, 9, -41, 2.44, 2.6, 6.06, GRIS.contA); b(H, 16, -36.5, 2.4, 1.1, 1.2, GRIS.carga); b(H, 14, -44, 1.2, 1.1, 2.4, GRIS.carga);
    b(H, 8, -52, 6.06, 2.6, 2.44, GRIS.contB); b(H, 8, -54.5, 6.06, 2.6, 2.44, GRIS.contA); b(H, 17.5, -51, 2.4, 1.1, 1.2, GRIS.carga);
    b(H, 20, -58.5, 3, 2, 2, GRIS.carga); b(H, 28, -33, 5, 1.6, 2.6, GRIS.mueble); b(H, 21, -43.5, 1.2, 1.1, 1.2, GRIS.carga);
    b(H, 4, -46.5, 1.4, 1.1, 1.4, GRIS.carga); b(H, 15, -57, 1.2, 1.1, 2.4, GRIS.carga);
    // Lancha
    const l = new Constructor();
    l.caja(-1.4, 1.4, -0.5, 0.25, -3.4, 4, GRIS.lancha); l.caja(-0.95, 0.95, -0.45, 0.2, -5, -3.4, GRIS.lancha);
    l.caja(-0.9, 0.9, 0.25, 0.95, -1.4, 0.2, 0x3d474d); l.caja(-0.9, 0.9, 0.25, 0.6, 2.8, 3.9, 0x3d474d);
    this.bote = new THREE.Group(); this.bote.add(l.malla(new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.bote.position.set(26, -0.75, -50); this.grupos[H].add(this.bote);
    this.letrero(H, 'DÁRSENA', 20, 7.2, -61.83, 0, 5);
  }

  buscarPuerta(id: string) { return this.puertas.find(p => p.id === id)!; }

  zonaDe(x: number, z: number): Zona {
    if (z > 0) return 'muelle';
    if (z > -28 && x < 18) return 'pasillos';
    return x < 2 ? 'servidores' : 'hangar';
  }

  /** Oclusión por portales: solo se dibujan las zonas conectadas por una puerta abierta. */
  ocluir(z: Zona) {
    const vis = new Set<Zona>([z]);
    for (let k = 0; k < 2; k++) for (const p of this.puertas) if (p.abierta > 0 && p.zonas[0] !== p.zonas[1]) {
      if (vis.has(p.zonas[0])) vis.add(p.zonas[1]); else if (vis.has(p.zonas[1])) vis.add(p.zonas[0]);
    }
    for (const n of ['muelle', 'pasillos', 'servidores', 'hangar'] as Zona[]) this.grupos[n].visible = vis.has(n);
    this.grupos.mar.visible = vis.has('muelle') || vis.has('hangar');
  }

  /** `cerca` son las posiciones de personajes que activan las puertas. Devuelve la puerta que empezó a abrirse. */
  actualizarPuertas(dt: number, cerca: Punto[]): Puerta | null {
    let nueva: Puerta | null = null;
    for (const p of this.puertas) {
      const abrir = !p.bloqueada && (p.manual || cerca.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 1.9));
      const antes = p.abierta;
      p.abierta = Math.max(0, Math.min(1, p.abierta + (abrir ? 1 : -1) * dt * (p.manual ? 0.3 : 2.6)));
      if (antes === 0 && p.abierta > 0) nueva = p;
      p.caja.activa = p.abierta < 0.6;
      if (p.manual) p.hoja.position.y = p.alto / 2 + p.abierta * p.alto * 0.62;
      else p.hoja.position[p.eje] = p[p.eje] + p.abierta * p.ancho * 0.96;
      p.hoja.visible = p.abierta < 1 || p.manual;
    }
    return nueva;
  }

  /** Ajusta el mapa a la etapa: 0 robar, 1 servidor, 2 escapar. */
  aplicarEtapa(e: number) {
    this.expediente.visible = e < 1;
    this.pantalla.color.setHex(e < 2 ? 0x4fc3e8 : 0x40211c);
    for (const [id, minimo] of [['servidores', 1], ['hangar', 2], ['compuerta', 2]] as const) {
      const p = this.buscarPuerta(id); p.bloqueada = e < minimo; this.pintarPuerta(p);
    }
  }
  mecer(t: number, zarpar: number) {
    this.bote.position.set(26, -0.75 + Math.sin(t * 1.3) * 0.05, -50 - zarpar);
    this.bote.rotation.set(Math.sin(t * 1.1) * 0.012, 0, Math.sin(t * 0.9) * 0.02);
  }
}
