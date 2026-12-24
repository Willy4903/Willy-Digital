import * as THREE from 'three';
import { Lote, Recursos, type DatosBloque, type DatosSala } from './recursos';
import { Motor, uniSala, copiaSala, type Foco, type UniSala } from './motor';
import { BLOQUES, PUERTAS, SOLO_COLOR, TEXTURAS, type Hueco, type Zona } from './plano';

const ORDEN: Record<string, number> = { pared: 2, azulejo: 2, corrugado: 2, piso: 1, baldosa: 1, patio: 1, tablas: 1, losa: 1, techo: 3, franjas: 1, letreros: 6, letrerosB: 6 }, SIN_ESPEJO = new Set(['piso', 'baldosa', 'patio', 'tablas', 'losa', 'franjas']);
// Bandas de armónicos esféricos ya convolucionadas con el coseno
const PI = Math.PI, A = [PI * .282095, 2 * PI / 3 * .488603, 2 * PI / 3 * .488603, 2 * PI / 3 * .488603, PI / 4 * 1.092548, PI / 4 * 1.092548, PI / 4 * .315392, PI / 4 * 1.092548, PI / 4 * .546274];
const base = (x: number, y: number, z: number, o: Float32Array) => { o[0] = .282095; o[1] = .488603 * y; o[2] = .488603 * z; o[3] = .488603 * x; o[4] = 1.092548 * x * y; o[5] = 1.092548 * y * z; o[6] = .315392 * (3 * z * z - 1); o[7] = 1.092548 * x * z; o[8] = .546274 * (x * x - y * y); };
const tramo = (v: number, a: number[]) => { let i = 0; while (i < a.length - 2 && v > a[i + 1]) i++; return i; }, parte = (v: number, a: number[], i: number) => a.length < 2 ? 0 : Math.min(1, Math.max(0, (v - a[i]) / (a[i + 1] - a[i])));
const V = (a: number[]) => new THREE.Vector3().fromArray(a);

export interface Clave { dir: THREE.Vector3; color: THREE.Vector3; pos: THREE.Vector3 }
interface Lampara { a: THREE.Vector3; u: THREE.Vector3; n: number; r: number; c: THREE.Vector3; g: number }
interface Pieza { m: THREE.Mesh; e: THREE.Mesh | null; base: THREE.Matrix4; lado: number }

/** Una sala: su luz, sus sondas y sus mallas. Solo se dibuja si se alcanza a ver desde la cámara. */
export class Sala {
  readonly U = uniSala(); readonly mallas: THREE.Object3D[] = []; readonly lamparas: Lampara[] = []; readonly focos: Foco[] = []; readonly pasos: Paso[] = []; visible = false; vista = 0; readonly area: number[]; pares: number[] = []; T = new Float32Array(0);
  parpadeo = 1; private tP = 0; private estP = 1; alarma = 0; /** Luz general: 1 normal, 0 sin corriente. */ luz = 1; tapa = 1;
  constructor(readonly d: DatosSala, readonly b: DatosBloque) {
    const U = this.U, c = d.caja, s = d.sondas; this.area = d.area ?? [c[0], c[1], c[4], c[5]]; U.uCajaA.value.set(c[0], c[2], c[4]); U.uCajaB.value.set(c[1], c[3], c[5]); U.uSonda.value.fromArray(s.p); U.uSondaD.value.fromArray(s.d); U.uSondaN.value.set(s.n, s.capa); U.tR1.value = b.t1; U.tR2.value = b.t2; if (d.tinte) U.uTinte.value.fromArray(d.tinte);
  }
  dentro(x: number, z: number) { const a = this.area; return x >= a[0] && x <= a[1] && z >= a[2] && z <= a[3]; }
  /** Distancia en planta a la sala; 0 si el punto está adentro. */
  lejos(x: number, z: number) { const a = this.area; return Math.hypot(Math.max(a[0] - x, x - a[1], 0), Math.max(a[2] - z, z - a[3], 0)); }
  actualizar(dt: number, al: number) {
    this.tP -= dt; if (this.tP <= 0) { const r = Math.random(); this.estP = r < .55 ? 1 : r < .8 ? .25 + Math.random() * .4 : .03; this.tP = this.estP === 1 ? .3 + Math.random() * 2.6 : .03 + Math.random() * .09; }
    this.parpadeo += (this.estP - this.parpadeo) * Math.min(1, dt * 45); this.alarma = al; const k = this.luz * (1 - .58 * al); this.U.uGrupo.value.set(k, this.parpadeo * k, 1, al * 7);
  }
}
/** Abertura entre dos salas. `puerta` es la hoja que la tapa, si tiene. */
interface Paso { a: Sala; b: Sala; esq: THREE.Vector3[]; c: THREE.Vector3; puerta: string }
interface Bloque { id: string; lote: Lote; d: DatosBloque; salas: Sala[]; mallas: THREE.Mesh[] }
interface Material { lote: Lote; usos: number; tex: Record<string, THREE.Texture>; listo: Promise<unknown> }

/** El nivel con acabado final: carga y suelta zonas, decide qué salas se ven y da la luz a lo que se mueve. */
export class Nivel3D {
  readonly motor: Motor; readonly rec: Recursos; readonly comun: Lote; readonly salas = new Map<string, Sala>(); readonly bloques = new Map<string, Bloque>(); readonly zonas = new Set<Zona>(); private mats = new Map<string, Material>(); private pasos: Paso[] = [];
  /** Cuánto está abierta cada puerta, de 0 a 1. */
  readonly abertura = new Map<string, number>(); private piezas = new Map<string, Pieza[]>(); private vacia: Sala; actual: Sala; alarma = 0;
  /** Se llama en cada cuadro después de decidir qué se ve. */
  readonly alMirar: ((dt: number) => void)[] = [];
  private marca = 0; private vp = new THREE.Matrix4(); private pend = 0;
  /** Comprueba si un muro tapa el segmento: lo pone el juego, que es quien conoce los choques. */
  visible: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean = () => true;
  constructor(readonly render: THREE.WebGLRenderer) {
    this.rec = new Recursos(render); this.comun = new Lote(this.rec); this.motor = new Motor(render); const n = new THREE.Texture();
    this.vacia = this.actual = new Sala({ id: '', caja: [-1, 1, 0, 3, -1, 1], sondas: { p: [0, 1.5, 0], d: [1, 0, 0], n: 1, capa: 0 }, malla: { x: [0], y: [0], z: [0], desde: 0 } }, { t1: n, t2: n, sh: new Float32Array(54) } as any);
  }

  // ---------- Carga y descarga ----------
  private material(n: string) {
    let m = this.mats.get(n); if (m) { m.usos++; return m; } const l = new Lote(this.rec), tex: Record<string, THREE.Texture> = {}, pon = (c: string, o: object) => l.textura(`mat/${n}_${c}.ktx2`, o).then(t => { tex[`${n}_${c}`] = t; });
    m = { lote: l, usos: 1, tex, listo: Promise.all(SOLO_COLOR.has(n) ? [pon('color', { aniso: 8, fijo: true })] : [pon('color', { aniso: 8 }), pon('normal', { aniso: 4 }), pon('orm', { aniso: 2 })]) }; this.mats.set(n, m); return m;
  }
  private soltarMaterial(n: string) { const m = this.mats.get(n); if (m && !--m.usos) { this.mats.delete(n); m.listo.catch(() => {}).then(() => m.lote.liberar()); m.lote.liberar(); } }
  /** Cuántas piezas tiene una zona, para el avance de la carga. */
  private piezasDe(z: Zona) { const t = new Set(BLOQUES[z].flatMap(b => TEXTURAS[b])); let n = BLOQUES[z].length * 5; for (const x of t) if (!this.mats.has(x)) n += SOLO_COLOR.has(x) ? 1 : 3; return n; }
  private enCurso = new Map<Zona, Promise<void>>();
  /** Si la zona ya se está cargando, devuelve la misma espera. Si se soltó a medio cargar, espera a que termine y la carga de nuevo. */
  cargarZona(z: Zona, avance: (f: number) => void = () => {}): Promise<void> { const v = this.enCurso.get(z); if (v) return this.zonas.has(z) ? v : v.catch(() => {}).then(() => this.cargarZona(z, avance)); const p = this.cargarZona1(z, avance).finally(() => this.enCurso.delete(z)); this.enCurso.set(z, p); return p; }
  private async cargarZona1(z: Zona, avance: (f: number) => void) {
    if (this.zonas.has(z)) return; this.zonas.add(z); const total = this.piezasDe(z), lotes: Lote[] = []; let max = 0; const ver = () => { max = Math.max(max, Math.min(1, lotes.reduce((s, l) => s + l.hechos, 0) / total)); avance(max); };
    this.pend++; try { await Promise.all(BLOQUES[z].map(async id => { const b = await this.cargarBloque(id, l => { lotes.push(l); l.avance = ver; }); if (!this.zonas.has(z)) this.soltarBloque(b); })); } catch (e) { this.soltarZona(z); throw e; } finally { this.pend--; } this.enlazar(); avance(1);
  }
  private async cargarBloque(id: string, suma: (l: Lote) => void) {
    const l = new Lote(this.rec); suma(l); const mats = TEXTURAS[id].map(n => { const nuevo = !this.mats.has(n), m = this.material(n); if (nuevo) suma(m.lote); return m; }), luz = ['A', 'B', 'C'].map(k => l.textura(`nivel/${id}_luz${k}.ktx2`, { fijo: true })); const det = this.comun.textura('mat/detalle.ktx2', { aniso: 2 });
    const [d, g, a, b, c, detalle] = await Promise.all([l.bloque(`nivel/${id}.bin`), l.modelo(`nivel/${id}.glb`), ...luz, det, ...mats.map(m => m.listo)]) as [DatosBloque, any, THREE.Texture, THREE.Texture, THREE.Texture, THREE.Texture];
    const tex: Record<string, THREE.Texture> = { luzA: a, luzB: b, luzC: c, detalle }; for (const m of mats) Object.assign(tex, m.tex); await this.rec.turno(); return this.armar(id, l, d, tex, g.scene);
  }
  private armar(id: string, lote: Lote, d: DatosBloque, tex: Record<string, THREE.Texture>, raiz: THREE.Object3D) {
    const M = this.motor, B: Bloque = { id, lote, d, salas: d.salas.map(s => new Sala(s, d)), mallas: [] }, S = new Map(B.salas.map(s => [s.d.id, s])), piezas: THREE.Mesh[] = []; raiz.updateMatrixWorld(true); raiz.traverse(o => { if ((o as THREE.Mesh).isMesh) piezas.push(o as THREE.Mesh); }); const cache = new Map<string, THREE.Material>();
    for (const p of piezas) {
      const [sala, mov, mc] = String(p.userData.name ?? p.parent?.userData.name).split('.'), [tipo, clase] = mc.split('_'), s = S.get(sala); if (!s) { console.warn('Sala desconocida', sala); continue; }
      p.geometry.computeBoundingBox(); const hondo = p.geometry.boundingBox!.clone().applyMatrix4(p.matrixWorld).min.y < -.05;
      const crea = (espejo: boolean) => { const k = `${sala}.${mc}.${espejo}.${hondo}`; let q = cache.get(k); if (!q) cache.set(k, q = M.material(tipo, clase === 'M', tex, s.U, espejo, !!s.d.exterior, hondo)); const m = new THREE.Mesh(p.geometry, q); m.name = `${sala}.${mov}.${mc}`; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrix.copy(p.matrixWorld); m.matrixWorld.copy(p.matrixWorld); m.frustumCulled = false; m.renderOrder = ORDEN[tipo] ?? 0; m.visible = false; (espejo ? M.espejo : M.escena).add(m); s.mallas.push(m); B.mallas.push(m); return m; };
      const m = crea(false), e = SIN_ESPEJO.has(tipo) ? null : crea(true); if (mov) { const k = mov.replace(/[<>]$/, ''), l = this.piezas.get(k) ?? []; l.push({ m, e, base: p.matrixWorld.clone(), lado: mov.endsWith('<') ? -1 : mov.endsWith('>') ? 1 : 0 }); this.piezas.set(k, l); }
    }
    for (const l of d.luces) {
      if (l.tipo === 'portal') continue; const c = l.grupo === 3 ? V([l.L[0], l.L[0] * .06, l.L[0] * .03]) : V(l.L), tubo = l.tipo === 'tubo', p = tubo ? V(l.a!).add(V(l.b!)).multiplyScalar(.5) : V(l.c!), s = B.salas.reduce((a, b) => b.lejos(p.x, p.z) < a.lejos(p.x, p.z) ? b : a), area = tubo ? 2 * l.r! * V(l.b!).distanceTo(V(l.a!)) : 4 * V(l.u!).length() * V(l.v!).length();
      if (tubo) { const u = V(l.b!).sub(V(l.a!)), n = u.length(); s.lamparas.push({ a: p, u, n, r: l.r!, c, g: l.grupo }); } else s.lamparas.push({ a: p, u: new THREE.Vector3(), n: 0, r: area * (l.volumen ? .7 : .5), c, g: l.grupo });
      // Velo de luz en el aire: los tubos de una misma lámpara cuentan como uno
      const q = l.grupo === 3 ? V([26 * area, 1.6 * area, .9 * area]) : V(l.L).multiplyScalar(tubo || l.volumen ? area : area * .22), f = s.focos.find(f => f.p.distanceTo(p) < .4); if (l.grupo === 3) { const n = s.lamparas.filter(x => x.g === 3).length - 1; if (n < 2) s.U.uBaliza.value[n].copy(p); if (n === 0) s.U.uBaliza.value[1].copy(p); } if (f) f.c.add(q); else s.focos.push({ p: p.clone(), c: q, g: l.grupo, w: 0, sala: s.U, r: s.d.exterior || s.d.caja[3] > 6 ? 34 : 14 });
    }
    for (const s of B.salas) { const L = s.lamparas; s.T = new Float32Array(L.length); s.pares = L.map((l, i) => { const k = L.findIndex(o => o.a.distanceTo(l.a) < .3); return k < 0 ? i : k; }); this.salas.set(s.d.id, s); } this.bloques.set(id, B); for (const [k, f] of this.abertura) this.poner(k, f); this.alCargar(B); return B;
  }
  /** Sube la geometría de una zona a la GPU, una malla por turno, para que la primera vez que se vea no haya tirón. */
  async subirMallas(z: Zona) {
    const e = new THREE.Scene(), c = new THREE.Camera(), rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false }), vistas = new Set<THREE.BufferGeometry>(); e.matrixWorldAutoUpdate = false;
    for (const id of BLOQUES[z]) for (const m of this.bloques.get(id)?.mallas ?? []) { if (vistas.has(m.geometry)) continue; vistas.add(m.geometry); await this.rec.turno(); if (!this.zonas.has(z)) break; const q = new THREE.Mesh(m.geometry, mat); q.frustumCulled = false; e.add(q); this.render.setRenderTarget(rt); this.render.render(e, c); this.render.setRenderTarget(null); e.remove(q); } rt.dispose(); mat.dispose();
  }
  /** Avisa al juego que un bloque ya está en memoria (choques, cámaras, testigos). */
  alCargar: (b: Bloque) => void = () => {}; alSoltar: (b: Bloque) => void = () => {};
  soltarZona(z: Zona) { if (!this.zonas.delete(z)) return; for (const id of BLOQUES[z]) { const b = this.bloques.get(id); if (b) this.soltarBloque(b); } this.enlazar(); this.render.renderLists.dispose(); }
  private soltarBloque(b: Bloque) {
    if (this.bloques.get(b.id) !== b) return; this.alSoltar(b); this.bloques.delete(b.id); for (const s of b.salas) this.salas.delete(s.d.id); if (b.salas.includes(this.actual)) this.actual = this.vacia; const vistos = new Set<THREE.Material>(); for (const m of b.mallas) { m.removeFromParent(); vistos.add(m.material as THREE.Material); } for (const m of vistos) m.dispose(); for (const [k, l] of this.piezas) { const q = l.filter(p => !b.mallas.includes(p.m)); if (q.length) this.piezas.set(k, q); else this.piezas.delete(k); } b.lote.liberar(); for (const n of TEXTURAS[b.id]) this.soltarMaterial(n);
  }
  get cargando() { return this.pend > 0; }
  private enlazar() {
    this.pasos = []; for (const s of this.salas.values()) s.pasos.length = 0; const pon = (a: string, b: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, puerta: string) => { const A = this.salas.get(a), B = this.salas.get(b); if (!A || !B) return; const px = x1 - x0 > z1 - z0, zc = (z0 + z1) / 2, xc = (x0 + x1) / 2, p: Paso = { a: A, b: B, puerta, c: new THREE.Vector3(xc, (y0 + y1) / 2, zc), esq: px ? [V([x0, y0, zc]), V([x1, y0, zc]), V([x1, y1, zc]), V([x0, y1, zc])] : [V([xc, y0, z0]), V([xc, y0, z1]), V([xc, y1, z1]), V([xc, y1, z0])] }; this.pasos.push(p); A.pasos.push(p); B.pasos.push(p); };
    for (const p of PUERTAS) { const w = p.w / 2, y = p.y ?? 0; pon(p.a, p.b, p.eje === 'x' ? p.x - w : p.x, p.eje === 'x' ? p.x + w : p.x, y, y + p.h, p.eje === 'z' ? p.z - w : p.z, p.eje === 'z' ? p.z + w : p.z, p.id); } for (const b of this.bloques.values()) for (const p of b.d.portales ?? []) pon(p.a, p.b, ...p.caja as [number, number, number, number, number, number], '');
  }

  // ---------- Puertas y piezas móviles ----------
  poner(id: string, f: number) {
    this.abertura.set(id, f); const l = this.piezas.get(id), h = PUERTAS.find(p => p.id === id); if (!l || !h) return; for (const p of l) { const d = (p.lado || h.corre || 1) * (h.doble ? h.w / 2 : h.w) * f * .985; this.mueve(p, h.eje === 'x' ? d : 0, 0, h.eje === 'z' ? d : 0); }
  }
  /** Desplaza una pieza suelta que no es puerta (la compuerta, el gancho de la grúa). */
  desplazar(id: string, x: number, y: number, z: number) { for (const p of this.piezas.get(id) ?? []) this.mueve(p, x, y, z); }
  private mueve(p: Pieza, x: number, y: number, z: number) { for (const m of [p.m, p.e]) if (m) { m.matrix.copy(p.base); m.matrix.elements[12] += x; m.matrix.elements[13] += y; m.matrix.elements[14] += z; m.matrixWorld.copy(m.matrix); } }

  // ---------- Qué se ve ----------
  salaEn(x: number, z: number): Sala { if (this.actual !== this.vacia && this.actual.dentro(x, z)) return this.actual; let m = this.vacia, d = Infinity; for (const s of this.salas.values()) { const q = s.lejos(x, z); if (q < d) { d = q; m = s; if (!q) break; } } return m; }
  private poli: number[][] = []; private ver(s: Sala, x0: number, y0: number, x1: number, y1: number, n: number, viene: Paso | null) {
    s.vista = this.marca; if (n > 7) return; const e = this.vp.elements;
    for (const p of s.pasos) {
      if (p === viene || (p.puerta && !(this.abertura.get(p.puerta)! > .004))) continue; const P = this.poli; P.length = 0; let antes = 0;
      for (const v of p.esq) { const w = e[3] * v.x + e[7] * v.y + e[11] * v.z + e[15]; P.push([e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12], e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13], w]); if (w < .02) antes++; }
      if (antes === 4) continue; let a = 1, b = 1, c = -1, d = -1; const mete = (x: number, y: number) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); };
      for (let i = 0; i < 4; i++) { const q = P[i], r = P[(i + 1) % 4]; if (q[2] >= .02) mete(q[0] / q[2], q[1] / q[2]); if ((q[2] < .02) !== (r[2] < .02)) { const t = (.02 - q[2]) / (r[2] - q[2]); mete((q[0] + (r[0] - q[0]) * t) / .02, (q[1] + (r[1] - q[1]) * t) / .02); } }
      a = Math.max(a, x0); b = Math.max(b, y0); c = Math.min(c, x1); d = Math.min(d, y1); if (c - a > .001 && d - b > .001) this.ver(p.a === s ? p.b : p.a, a, b, c, d, n + 1, p);
    }
  }
  /** Marca las salas que se alcanzan a ver a través de las puertas abiertas y ajusta el aire de la escena. */
  mirar(cam: THREE.PerspectiveCamera, dt: number) {
    const o = cam.position, M = this.motor, U = M.U, s = this.actual = this.salaEn(o.x, o.z); this.marca++; this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.ver(s, -1, -1, 1, 1, 0, null);
    // Parado en un vano, el recorte puede perder la sala vecina: se incluye siempre
    for (const p of s.pasos) if ((!p.puerta || this.abertura.get(p.puerta)! > .004) && p.c.distanceToSquared(o) < 4) (p.a === s ? p.b : p.a).vista = this.marca;
    for (const q of this.salas.values()) { const v = q.vista === this.marca; if (v !== q.visible) { q.visible = v; for (const m of q.mallas) m.visible = v; } }
    copiaSala(M.sala, s.U); for (const f of this.alMirar) f(dt); const n = s.d.niebla ?? [.026, .0036, .7, .062], a = s.d.aire ?? [.030, .036, .034], k = dt > 0 ? 1 - Math.exp(-3 * dt) : 1; const N = U.uNiebla.value; N.x += (n[0] - N.x) * k; N.y += (n[1] - N.y) * k; N.z += (n[2] - N.z) * k; N.w += (n[3] - N.w) * k; const R = U.uAire.value; R.x += (a[0] - R.x) * k; R.y += (a[1] - R.y) * k; R.z += (a[2] - R.z) * k;
    // Velo de las lámparas: solo cuentan las que se ven, y entran y salen de a poco
    const F = M.focos; F.length = 0; const kf = dt > 0 ? 1 - Math.exp(-7 * dt) : 1; for (const q of this.salas.values()) { if (!q.visible) { for (const f of q.focos) f.w = 0; continue; } for (const f of q.focos) { const m = Math.hypot(f.p.x - o.x, f.p.y - o.y, f.p.z - o.z); const t = m < f.r && (q === s && !s.d.exterior && s.d.caja[3] < 6 || this.visible(o.x, o.y, o.z, f.p.x, f.p.y, f.p.z)) ? 1 : 0; f.w += (t - f.w) * kf; F.push(f); } }
  }
  actualizar(dt: number, t: number) { this.motor.U.uT.value = t; for (const s of this.salas.values()) s.actualizar(dt, s.d.exterior ? 0 : this.alarma); }

  // ---------- Luz para lo que se mueve ----------
  /** Luz ambiente (27 coeficientes) y foco principal en un punto. El foco dominante se separa para dar volumen y sombra; al cambiar de foco pasa por cero y no salta.
   *  Se llama varias veces por cuadro: no crea objetos, para no provocar pausas del recolector de memoria. */
  luzEn(p: THREE.Vector3, sh: Float32Array, clave: Clave, suave = 1, sala = this.salaEn(p.x, p.z)) {
    const m = sala.d.malla, C = sala.b.sh, G = sala.U.uGrupo.value, K = sala.U.uTinte.value, ny = m.y.length, nz = m.z.length, L = sala.lamparas, n = L.length, T = sala.T, P = sala.pares; sh.fill(0);
    const ix = tramo(p.x, m.x), iy = tramo(p.y, m.y), iz = tramo(p.z, m.z), tx = parte(p.x, m.x, ix), ty = parte(p.y, m.y, iy), tz = parte(p.z, m.z, iz);
    for (let a = 0; a < 8; a++) {
      const w = ((a & 1) ? tx : 1 - tx) * ((a & 2) ? ty : 1 - ty) * ((a & 4) ? tz : 1 - tz); if (w < 1e-4) continue; const b = (m.desde + (ix + (a & 1)) * ny * nz + (iy + (a >> 1 & 1)) * nz + iz + (a >> 2 & 1)) * 54;
      for (let l = 0; l < 9; l++) { const o = b + l * 6, k = w * A[l], f = C[o + 3] * G.y, c = C[o + 4] * G.z, r = C[o + 5] * G.w; sh[l * 3] += k * (C[o] * G.x + K.x * f + .46 * c + r); sh[l * 3 + 1] += k * (C[o + 1] * G.x + K.y * f + .70 * c + .055 * r); sh[l * 3 + 2] += k * (C[o + 2] * G.x + K.z * f + c + .03 * r); }
    }
    // Los tubos van de a pares: se suman para elegir el foco dominante
    let m1 = 0, m2 = 0, im = -1; T.fill(0); for (let i = 0; i < n; i++) T[P[i]] += this.flujo(L[i], G, p) * (L[i].g === 3 ? L[i].c.x : L[i].c.y);
    for (let i = 0; i < n; i++) { if (T[i] > m1) { m2 = m1; m1 = T[i]; im = i; } else if (T[i] > m2) m2 = T[i]; } const parteC = m1 > 0 ? Math.min(1, (m1 - m2) / m1 * 2.5) * suave : 0;
    clave.color.set(0, 0, 0); clave.pos.copy(im < 0 ? p : L[im].a); clave.dir.copy(clave.pos).sub(p).normalize(); const d = this.d, y = this.y;
    for (let i = 0; i < n; i++) { const l = L[i], f = this.flujo(l, G, p), es = P[i] === im ? 1 - parteC : 1; if (es < 1) clave.color.addScaledVector(l.c, f * parteC); if (es > 0) { base(d.x, d.y, d.z, y); for (let q = 0; q < 9; q++) { const k = y[q] * A[q] * f * es * (q > 3 ? .8 : 1); sh[q * 3] += k * l.c.x; sh[q * 3 + 1] += k * l.c.y; sh[q * 3 + 2] += k * l.c.z; } } }
    return sala;
  }
  private d = new THREE.Vector3(); private y = new Float32Array(9);
  /** Luz que llega a p desde una lámpara; deja en `d` la dirección hacia ella. */
  private flujo(l: Lampara, G: THREE.Vector4, p: THREE.Vector3) { const d = this.d; d.copy(l.a).sub(p); const q = Math.max(d.lengthSq(), .05); d.multiplyScalar(1 / Math.sqrt(q)); let s = l.r; if (l.n > 0) { const c = d.dot(l.u) / l.n; s = 2 * l.r * l.n * Math.sqrt(Math.max(0, 1 - c * c)); } return s / q * (l.g === 0 ? G.x : l.g === 1 ? G.y : l.g === 2 ? G.z : G.w * .6); }

  /** Memoria gráfica estimada, en bytes. */
  get bytes() { let b = this.comun.bytes + this.motor.bytes; for (const x of this.bloques.values()) b += x.lote.bytes; for (const m of this.mats.values()) b += m.lote.bytes; return b; }
  liberar() { for (const z of [...this.zonas]) this.soltarZona(z); this.comun.liberar(); this.motor.liberar(); this.rec.reposa(); }
}
export type { UniSala, Hueco };
