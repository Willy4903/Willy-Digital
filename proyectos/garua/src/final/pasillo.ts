import * as THREE from 'three';
import { Cargador, type DatosLuz } from './recursos';
import { Motor } from './motor';
import { ONDAS } from './glsl';

const TEX = ['pared', 'piso', 'techo', 'metal', 'acero', 'franjas', 'objetos'];
const ORDEN: Record<string, number> = { pared: 2, piso: 1, techo: 3, metal: 0, objetos: 0, acero: 0, liso: 0, franjas: 1, emisivo: 0, letreroLuz: 0, letreros: 6 };
// Orden de las bandas de armónicos esféricos ya convolucionadas con el coseno
const PI = Math.PI, A = [PI * .282095, 2 * PI / 3 * .488603, 2 * PI / 3 * .488603, 2 * PI / 3 * .488603, PI / 4 * 1.092548, PI / 4 * 1.092548, PI / 4 * .315392, PI / 4 * 1.092548, PI / 4 * .546274];
const base = (x: number, y: number, z: number, o: Float32Array) => { o[0] = .282095; o[1] = .488603 * y; o[2] = .488603 * z; o[3] = .488603 * x; o[4] = 1.092548 * x * y; o[5] = 1.092548 * y * z; o[6] = .315392 * (3 * z * z - 1); o[7] = 1.092548 * x * z; o[8] = .546274 * (x * x - y * y); };
const tramo = (v: number, a: number[]) => { let i = 0; while (i < a.length - 2 && v > a[i + 1]) i++; return i; }, parte = (v: number, a: number[], i: number) => Math.min(1, Math.max(0, (v - a[i]) / (a[i + 1] - a[i])));

export interface Clave { dir: THREE.Vector3; color: THREE.Vector3; pos: THREE.Vector3 }
/** Escena del pasillo final: geometría, luz por grupos, lluvia bajo la reja y luz para objetos móviles. */
export class Pasillo {
  readonly motor: Motor; readonly luz: DatosLuz; parpadeo = 1; alarma = 0; private tP = 0; private estadoP = 1; private lamparas: { a: THREE.Vector3; u: THREE.Vector3; r: number; c: THREE.Vector3; g: number }[] = [];
  static async cargar(render: THREE.WebGLRenderer, avance: (f: number) => void) {
    const c = new Cargador(render, avance), tex: Record<string, THREE.Texture> = {}, t: Promise<unknown>[] = [], pon = (n: string, o = {}) => t.push(c.textura(`pasillo/${n}.ktx2`, o).then(x => { tex[n] = x; }));
    for (const n of TEX) { pon(n + '_color', { aniso: 8 }); pon(n + '_normal', { aniso: 4 }); pon(n + '_orm', { aniso: 2 }); } pon('letreros_color', { aniso: 8, fijo: true }); pon('detalle', { aniso: 2 }); for (const n of ['luzA', 'luzB', 'luzC']) pon(n, { fijo: true });
    const [luz, g] = await Promise.all([c.luz('pasillo/luz.bin'), c.modelo('pasillo/pasillo.glb'), ...t]); return new Pasillo(render, c, luz as DatosLuz, tex, (g as any).scene);
  }
  constructor(render: THREE.WebGLRenderer, readonly cargador: Cargador, luz: DatosLuz, readonly tex: Record<string, THREE.Texture>, raiz: THREE.Object3D) {
    this.luz = luz; const M = this.motor = new Motor(render, luz), V = (a: number[]) => new THREE.Vector3().fromArray(a);
    raiz.updateMatrixWorld(true); const piezas: THREE.Mesh[] = []; raiz.traverse(o => { if ((o as THREE.Mesh).isMesh) piezas.push(o as THREE.Mesh); });
    for (const p of piezas) {
      const [tipo, clase] = p.name.split('_'), m = new THREE.Mesh(p.geometry, M.material(tipo, clase === 'M', tex)); m.name = p.name; m.matrixAutoUpdate = false; m.matrix.copy(p.matrixWorld); m.matrixWorld.copy(p.matrixWorld); m.frustumCulled = false; m.renderOrder = ORDEN[tipo] ?? 0; M.escena.add(m);
      if (tipo === 'piso' || tipo === 'franjas') continue; const e = new THREE.Mesh(p.geometry, M.material(tipo, clase === 'M', tex, true)); e.matrixAutoUpdate = false; e.matrix.copy(p.matrixWorld); e.matrixWorld.copy(p.matrixWorld); e.frustumCulled = false; e.renderOrder = m.renderOrder; M.espejo.add(e);
    }
    for (const l of luz.luces) { const c = l.grupo === 3 ? V([l.L[0], l.L[0] * .06, l.L[0] * .03]) : V(l.L); if (l.tipo === 'tubo') this.lamparas.push({ a: V(l.a!).add(V(l.b!)).multiplyScalar(.5), u: V(l.b!).sub(V(l.a!)), r: l.r!, c, g: l.grupo }); else { const area = 4 * V(l.u!).length() * V(l.v!).length(); this.lamparas.push({ a: V(l.c!), u: new THREE.Vector3(), r: area * (l.volumen ? .7 : .5), c, g: l.grupo }); } }
    const L = this.lamparas; this.T = new Float32Array(L.length); this.pares = L.map((l, i) => { const k = L.findIndex(o => o.a.distanceTo(l.a) < .3); return k < 0 ? i : k; });
    this.lluvia(); this.patio();
  }

  /** Lo que se alcanza a ver por la rendija de la cortina metálica: piso y muro del patio, iluminados por el farol de afuera. */
  private patio() {
    const M = this.motor, g = new THREE.BufferGeometry(), V: number[] = [], I: number[] = [], c = (a: number[], b: number[], d: number[], e: number[]) => { const n = V.length / 3; V.push(...a, ...b, ...d, ...e); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    c([-8, 0, -10.6], [5, 0, -10.6], [5, .7, -10.6], [-8, .7, -10.6]); for (const [a, b] of [[-8, -2.84], [-.16, 5]]) c([a, .0005, -9.8], [b, .0005, -9.8], [b, .0005, -10.6], [a, .0005, -10.6]); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V), 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, M.propio({ side: THREE.DoubleSide, vert: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', frag: 'in vec3 vP; out vec4 o; void main() { float d = max(abs(vP.x + 1.5) - 1.2, 0.); vec3 c = vec3(.20, .125, .055) * exp(-d * .8) * (1. - vP.y * .9) * uGrupo.x + vec3(.010, .016, .024); o = salida(c, vP); }' })); m.frustumCulled = false; m.renderOrder = 4; M.escena.add(m);
  }

  private lluvia() {
    const M = this.motor, quad = new THREE.PlaneGeometry(1, 1), inst = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
    const mezcla: Partial<THREE.ShaderMaterialParameters> = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide };
    const CAB = 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo; uniform vec4 uReja; uniform float uT; in vec3 position; in vec4 s; out vec2 q; out float k; out vec3 vP;\n';
    // Hilos de lluvia: cada uno mide según su velocidad y el tiempo de obturación
    const gotas = new THREE.Mesh(inst(260), M.propio({ ...mezcla, vert: CAB + `void main() { float v = 7.5 + s.w * 2.; float y = 4.3 * (1. - fract(s.z + uT * v / 4.3)); vec3 p = vec3(mix(uReja.x, uReja.y, s.x), y, mix(uReja.z, uReja.w, s.y)); p.x += (4.3 - y) * .05; vec3 a = uOjo - p; vec2 l = normalize(vec2(a.z, -a.x)); float d = length(a);
      vec3 w = p + vec3(l.x, 0., l.y) * position.x * max(.0022, d * .0011) + vec3(.05, -1., 0.) * position.y * (.16 + .14 * s.w); q = position.xy; k = (.5 + s.w) * min(1., .0022 / (d * .0011) + .35) * smoothstep(0., .4, d - .25); vP = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      frag: 'in vec2 q; in float k; in vec3 vP; out vec4 o; void main() { float a = (1. - abs(q.x) * 2.) * (.25 - q.y * q.y) * 4. * k; o = vec4(tono((C_CIELO * uGrupo.z * .34 + vec3(.9, 1., .95) * uGrupo.x * .05) * uExpo) * a * .55, 0.); }' }));
    // Salpicaduras: corona breve donde cae cada gota
    const salpica = new THREE.Mesh(inst(90), M.propio({ ...mezcla, vert: CAB + `float h(float n) { return fract(sin(n) * 43758.5453); } void main() { float t = uT * (2.2 + s.z) + s.w * 9., n = floor(t), f = fract(t); vec3 p = vec3(mix(uReja.x - .05, uReja.y + .15, h(n * 1.37 + s.x * 91.)), .004, mix(uReja.z - .05, uReja.w + .05, h(n * 2.11 + s.y * 57.))); vec3 a = uOjo - p; vec2 l = normalize(vec2(a.z, -a.x)); float z = .018 + .035 * f;
      vec3 w = p + vec3(l.x, 0., l.y) * position.x * z * 1.7 + vec3(0., 1., 0.) * (position.y + .5) * z; q = vec2(position.x * 2., position.y + .5); k = (1. - f) * (1. - f); vP = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      frag: 'in vec2 q; in float k; in vec3 vP; out vec4 o; void main() { float r = length(vec2(q.x, q.y * .9)); float a = smoothstep(.16, .0, abs(r - .72)) * (.6 + .4 * sin(q.x * 19.)) + smoothstep(.12, 0., abs(q.x)) * (1. - q.y) * .5; o = vec4(tono(C_CIELO * uGrupo.z * .5 * uExpo) * a * k * .7, 0.); }' }));
    for (const m of [gotas, salpica]) { m.frustumCulled = false; m.renderOrder = 8; M.escena.add(m); } void ONDAS;
  }

  /** Luz ambiente (27 coeficientes) y foco principal en un punto. El foco dominante se separa para dar volumen y sombra; al cambiar de foco pasa por cero y no salta.
   *  Se llama varias veces por cuadro: no crea objetos, para no provocar pausas del recolector de memoria. */
  luzEn(p: THREE.Vector3, sh: Float32Array, clave: Clave, suave = 1) {
    const S = this.luz.sh, G = this.motor.U.uGrupo.value, C = S.c, ny = S.ys.length, nz = S.zs.length, L = this.lamparas, n = L.length, T = this.T, P = this.pares; sh.fill(0); const fx = Math.min(Math.max(p.x - S.x0, 0), S.nx - 1.001), ix = Math.floor(fx);
    const iy = tramo(p.y, S.ys), iz = tramo(p.z, S.zs), ty = parte(p.y, S.ys, iy), tz = parte(p.z, S.zs, iz);
    for (let a = 0; a < 8; a++) {
      const w = ((a & 1) ? fx - ix : 1 - fx + ix) * ((a & 2) ? ty : 1 - ty) * ((a & 4) ? tz : 1 - tz); if (w < 1e-4) continue; const b = ((ix + (a & 1)) * ny * nz + (iy + (a >> 1 & 1)) * nz + iz + (a >> 2 & 1)) * 54;
      for (let l = 0; l < 9; l++) { const o = b + l * 6, k = w * A[l], f = C[o + 3] * G.y, c = C[o + 4] * G.z, r = C[o + 5] * G.w; sh[l * 3] += k * (C[o] * G.x + .838 * f + .46 * c + r); sh[l * 3 + 1] += k * (C[o + 1] * G.x + f + .70 * c + .055 * r); sh[l * 3 + 2] += k * (C[o + 2] * G.x + .892 * f + c + .03 * r); }
    }
    // Los tubos van de a pares: se suman para elegir el foco dominante
    let m1 = 0, m2 = 0, im = -1; T.fill(0); for (let i = 0; i < n; i++) T[P[i]] += this.flujo(i, p) * (L[i].g === 3 ? L[i].c.x : L[i].c.y);
    for (let i = 0; i < n; i++) { if (T[i] > m1) { m2 = m1; m1 = T[i]; im = i; } else if (T[i] > m2) m2 = T[i]; } const parteC = m1 > 0 ? Math.min(1, (m1 - m2) / m1 * 2.5) * suave : 0;
    clave.color.set(0, 0, 0); clave.pos.copy(im < 0 ? p : L[im].a); clave.dir.copy(clave.pos).sub(p).normalize(); const d = this.d, y = this.y;
    for (let i = 0; i < n; i++) { const f = this.flujo(i, p), l = L[i], es = P[i] === im ? 1 - parteC : 1; if (es < 1) clave.color.addScaledVector(l.c, f * parteC); if (es > 0) { base(d.x, d.y, d.z, y); for (let q = 0; q < 9; q++) { const k = y[q] * A[q] * f * es * (q > 3 ? .8 : 1); sh[q * 3] += k * l.c.x; sh[q * 3 + 1] += k * l.c.y; sh[q * 3 + 2] += k * l.c.z; } } }
  }
  private pares: number[] = []; private T = new Float32Array(0); private d = new THREE.Vector3(); private y = new Float32Array(9);
  /** Luz que llega a p desde la lámpara i; deja en `d` la dirección hacia ella. */
  private flujo(i: number, p: THREE.Vector3) { const l = this.lamparas[i], d = this.d, G = this.motor.U.uGrupo.value; d.copy(l.a).sub(p); const q = Math.max(d.lengthSq(), .05), n = l.u.length(); d.multiplyScalar(1 / Math.sqrt(q)); let s = l.r; if (n > 0) { const c = d.dot(l.u) / n; s = 2 * l.r * n * Math.sqrt(Math.max(0, 1 - c * c)); } return s / q * (l.g === 0 ? G.x : l.g === 1 ? G.y : G.w * .6); }

  actualizar(dt: number, t: number) {
    const U = this.motor.U; U.uT.value = t; this.tP -= dt;
    if (this.tP <= 0) { const r = Math.random(); this.estadoP = r < .55 ? 1 : r < .8 ? .25 + Math.random() * .4 : .03; this.tP = this.estadoP === 1 ? .3 + Math.random() * 2.6 : .03 + Math.random() * .09; }
    this.parpadeo += (this.estadoP - this.parpadeo) * Math.min(1, dt * 45); this.poner(this.parpadeo, this.alarma);
  }
  /** Con alarma la luz principal baja a emergencia y mandan las balizas. */
  poner(parp: number, al: number) { this.motor.U.uGrupo.value.set(1 - .58 * al, parp * (1 - .58 * al), 1, al * 7); }
  liberar() { this.motor.liberar(); this.cargador.liberar(); }
}
