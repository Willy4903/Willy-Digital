import * as THREE from 'three';
import type { Lote } from './recursos';
import type { Clave, Nivel3D } from './nivel3d';
import type { CamaraVig } from '../camara';
import type { Escena } from './escena';
import { LUZ_MOVIL } from './arma3d';
import { copiaSala, uniSala } from './motor';
import { letreroHacha } from './letrero-hacha';

const u = <T>(value: T) => ({ value });
const SUMA: Partial<THREE.ShaderMaterialParameters> = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
/** Material de un objeto suelto que gira y se mueve: luz ambiente del lugar, foco principal y reflejo de la sala. */
export function materialMovil(n: Nivel3D, t: { c: THREE.Texture; n: THREE.Texture; o: THREE.Texture }, extra: Record<string, { value: any }>, def: Record<string, string> = {}) {
  return n.motor.propio({ def, uni: { ...extra, tC: u(t.c), tN: u(t.n), tO: u(t.o) }, vert: `precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; in vec4 tangent; in vec2 uv; out vec3 vP, vN; out vec4 vT; out vec2 vU; void main() { vec4 p = modelMatrix * vec4(position, 1.); mat3 m = mat3(modelMatrix); vP = p.xyz; vN = m * normal; vT = vec4(m * tangent.xyz, tangent.w); vU = uv; gl_Position = projectionMatrix * viewMatrix * p; }`,
    frag: LUZ_MOVIL + `in vec3 vP, vN; in vec4 vT; in vec2 vU; out vec4 o; uniform sampler2D tC, tN, tO; void main() { vec3 V = normalize(uOjo - vP), N = normalize(vN), T = normalize(vT.xyz - N * dot(vT.xyz, N)), B = cross(N, T) * sign(vT.w); vec4 c = texture(tC, vU); vec3 q = texture(tO, vU).rgb; vec2 nx = texture(tN, vU).ga * 2. - 1.; N = normalize(T * nx.x + B * nx.y + N * sqrt(max(1. - dot(nx, nx), .03)));
      float nv = clamp(dot(N, V), .03, 1.), met = q.b, rug = q.g; vec3 E = armonicos(N) + uClaveC * max(dot(N, uClaveD), 0.), f0 = mix(vec3(.04), c.rgb, met); vec2 ab = brdf(rug, nv); vec3 col = c.rgb * (1. - met) * E * .31830989 * q.r + reflejo(vP, reflect(-V, N), rug) * (f0 * ab.x + ab.y) * q.r; vec3 H = normalize(uClaveD + V); float a = max(rug * rug, .05), nh = max(dot(N, H), 0.), k = nh * nh * (a * a - 1.) + 1.; col += uClaveC * max(dot(N, uClaveD), 0.) * f0 * min(a * a / (3.14159 * k * k), 30.) * .25;
      if (uLin[0].w + uLin[1].w + uDes.w + uMia.w > 0.) col += moviles(vP, N, V, c.rgb * (1. - met), f0, rug); o = salida(col, vP); }` });
}
interface Vista { cam: CamaraVig; m: THREE.Mesh; luz: THREE.Mesh; haz: THREE.Mesh; S: ReturnType<typeof uniSala>; U: { uSH: { value: THREE.Vector3[] }; uClaveD: { value: THREE.Vector3 }; uClaveC: { value: THREE.Vector3 } }; uL: { uLed: { value: THREE.Vector3 }; uC: { value: THREE.Vector3 }; uK: { value: number } } }
/** Lo que se ve de la vigilancia: cuerpos de las cámaras con su testigo y su campo de visión, y las luces de las cerraduras. */
export class Vigias {
  private vistas = new Map<CamaraVig, Vista>(); private led: THREE.Mesh; private geo: THREE.BufferGeometry; private sh = new Float32Array(27); private cl: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() };
  static async cargar(n: Nivel3D, l: Lote) { const [g, c, no, o] = await Promise.all([l.modelo('nivel/piezas.glb'), l.textura('mat/objetos_color.ktx2', { aniso: 8 }), l.textura('mat/objetos_normal.ktx2', { aniso: 4 }), l.textura('mat/objetos_orm.ktx2', { aniso: 2 })]); const m: THREE.Mesh[] = []; (g as any).scene.traverse((x: THREE.Object3D) => { if ((x as THREE.Mesh).isMesh) m.push(x as THREE.Mesh); }); return new Vigias(n, m[0], { c, n: no, o }); }
  constructor(private n: Nivel3D, private pieza: THREE.Mesh, private tex: { c: THREE.Texture; n: THREE.Texture; o: THREE.Texture }) {
    this.pieza.updateMatrixWorld(true); this.geo = new THREE.BufferGeometry(); this.led = new THREE.Mesh(this.geo, n.motor.propio({ vert: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position, color; out vec3 vP, vC; void main() { vP = position; vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', frag: 'in vec3 vP, vC; out vec4 o; void main() { o = salida(vC, vP); }', side: THREE.DoubleSide })); this.led.frustumCulled = false; n.motor.escena.add(this.led);
  }
  /** Rojo con llave, verde sin llave. Se rehace al cambiar una cerradura o una zona. */
  testigos(e: Escena) {
    const P: number[] = [], C: number[] = [], I: number[] = []; for (const b of this.n.bloques.values()) for (const t of b.d.testigos) { const p = e.puertas.find(q => q.id === t.id); if (!p) continue; const x = [t.n[2], 0, -t.n[0]], k = P.length / 3, c = p.bloqueada ? [3.4, .13, .06] : [.05, 2.4, .5]; for (const [a, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(t.c[0] + x[0] * a * .034, t.c[1] + v * .0115, t.c[2] + x[2] * a * .034); C.push(...c); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    this.geo.dispose(); const g = this.geo; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); this.led.visible = I.length > 0;
  }
  /** Armas que se recogen: la escopeta en el armero y la hachuela en la pared del vestíbulo, con el mismo modelo que después se lleva en la mano. */
  private puestas: { id: 'pelicano' | 'hacha'; sala: string; m: THREE.Mesh[]; fijo: number; luz: THREE.Vector3; S: ReturnType<typeof uniSala>; U: Vista['U']; suelta: () => void }[] = []; /** El juego apaga las que el jugador ya tomó. */ readonly hay = { pelicano: true, hacha: true };
  mostrar(id: 'pelicano' | 'hacha', piezas: THREE.Mesh[], tex: { c: THREE.Texture; n: THREE.Texture; o: THREE.Texture }) {
    const S = uniSala(), U = { uSH: u(Array.from({ length: 9 }, () => new THREE.Vector3())), uClaveD: u(new THREE.Vector3(0, 1, 0)), uClaveC: u(new THREE.Vector3()) }, mat = materialMovil(this.n, tex, { ...S, ...U }), esc = id === 'pelicano';
    // Escopeta: de pie, de perfil a la sala y recostada en el riel. Hachuela: colgada en su tablero, con el rótulo de la cabeza hacia la sala
    const base = esc ? new THREE.Matrix4().makeRotationZ(-.06).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(14.62, .41, -11.92) : new THREE.Matrix4().set(0, .3227, .9465, -3.618, 0, .9465, -.3227, 1.414, -1, 0, 0, -5.798, 0, 0, 0, 1);
    const pon = (g: THREE.BufferGeometry, q: THREE.Material, l: THREE.Matrix4) => { const m = new THREE.Mesh(g, q); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld.copy(l); m.visible = false; this.n.motor.escena.add(m); return m; };
    const l = piezas.map(p => { p.updateMatrix(); return pon(p.geometry, mat, new THREE.Matrix4().multiplyMatrices(base, new THREE.Matrix4().compose(p.position, p.quaternion, p.scale))); }); let fijo = 0, suelta = () => mat.dispose();
    if (!esc) { const L = letreroHacha(), q = materialMovil(this.n, L.tex, { ...S, ...U }); l.unshift(pon(L.geo, q, new THREE.Matrix4().setPosition(-3.57, 1.42, -5.85))); fijo = 1; suelta = () => { mat.dispose(); q.dispose(); L.liberar(); }; }
    this.puestas.push({ id, sala: esc ? 'guardia' : 'vestibulo', m: l, fijo, luz: esc ? new THREE.Vector3(14.2, 1.2, -11.9) : new THREE.Vector3(-3.57, 1.4, -5.5), S, U, suelta });
  }
  private crea(cam: CamaraVig): Vista {
    const M = this.n.motor, S = uniSala(), U = { uSH: u(Array.from({ length: 9 }, () => new THREE.Vector3())), uClaveD: u(new THREE.Vector3(0, 1, 0)), uClaveC: u(new THREE.Vector3()) }, uL = { uLed: u(new THREE.Vector3()), uC: u(new THREE.Vector3(1, 0, 0)), uK: u(0) };
    const pon = (m: THREE.Mesh, orden: number) => { m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = orden; M.escena.add(m); return m; }, m = pon(new THREE.Mesh(this.pieza.geometry, materialMovil(this.n, this.tex, { ...S, ...U })), 0);
    const luz = pon(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), M.propio({ ...SUMA, uni: uL, vert: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo, uLed; in vec3 position; out vec2 q; void main() { q = position.xy; vec3 f = normalize(uOjo - uLed), r = normalize(vec3(f.z, 0., -f.x)); float z = .05 + distance(uOjo, uLed) * .012; gl_Position = projectionMatrix * viewMatrix * vec4(uLed + f * .02 + (r * q.x + cross(f, r) * q.y) * z, 1.); }', frag: 'uniform vec3 uC; in vec2 q; out vec4 o; void main() { float r = length(q); if (r > 1.) discard; float n = exp(-r * r * 60.) * 1.6 + exp(-r * 7.) * .35 * (1. - r); o = vec4(uC * n, clamp(n * .3, 0., 1.)); }' })), 7);
    // Cono tenue de lo que está mirando
    const cono = new THREE.ConeGeometry(.42, 1, 24, 4, true).translate(0, -.5, 0).rotateX(-Math.PI / 2), haz = pon(new THREE.Mesh(cono, M.propio({ ...SUMA, uni: uL, vert: 'precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; out vec3 vP, vN; out float h; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * normal; h = position.z; gl_Position = projectionMatrix * viewMatrix * p; }', frag: 'uniform vec3 uC; uniform float uK; in vec3 vP, vN; in float h; out vec4 o; void main() { vec3 V = normalize(uOjo - vP); float e = abs(dot(normalize(vN), V)), a = e * e * uK * smoothstep(1., .15, h) * smoothstep(0., .08, h) * smoothstep(.2, 1.5, distance(uOjo, vP)); o = vec4(uC * a + (ign(gl_FragCoord.xy) - .5) / 255., 0.); }' })), 8);
    return { cam, m, luz, haz, S, U, uL };
  }
  private m4 = new THREE.Matrix4(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private esc = new THREE.Vector3();
  actualizar(_dt: number, t: number, _cam: THREE.Camera, camaras: CamaraVig[]) {
    for (const E of this.puestas) { const s = this.n.salas.get(E.sala), v = !!s?.visible; E.m.forEach((m, i) => { m.visible = v && (i < E.fijo || this.hay[E.id]); }); if (!v) continue; copiaSala(E.S, s!.U); this.n.luzEn(E.luz, this.sh, this.cl, .8, s!); for (let i = 0; i < 9; i++) E.U.uSH.value[i].fromArray(this.sh, i * 3); E.U.uClaveD.value.copy(this.cl.dir); E.U.uClaveC.value.copy(this.cl.color); }
    for (const [c, x] of this.vistas) if (!camaras.includes(c)) { for (const m of [x.m, x.luz, x.haz]) { m.removeFromParent(); (m.material as THREE.Material).dispose(); if (m !== x.m) m.geometry.dispose(); } this.vistas.delete(c); }
    for (const c of camaras) {
      const s = this.n.salaEn(c.p.x, c.p.z); let x = this.vistas.get(c); if (!x) { if (!s.visible) continue; this.vistas.set(c, x = this.crea(c)); } x.m.visible = x.luz.visible = x.haz.visible = s.visible; if (!s.visible) continue;
      this.q.setFromEuler(this.e.set(-c.pitch, c.yaw + Math.PI, 0)); x.m.matrix.compose(this.v.set(c.p.x, c.p.y, c.p.z), this.q, this.esc.set(1, 1, 1)); x.m.matrixWorld.multiplyMatrices(x.m.matrix, this.pieza.matrixWorld);
      copiaSala(x.S, s.U); this.n.luzEn(this.v.set(c.p.x, c.p.y - .15, c.p.z), this.sh, this.cl, .8, s); for (let i = 0; i < 9; i++) x.U.uSH.value[i].fromArray(this.sh, i * 3); x.U.uClaveD.value.copy(this.cl.dir); x.U.uClaveC.value.copy(this.cl.color);
      const L = c.alcance * .55; x.haz.matrixWorld.multiplyMatrices(this.m4.compose(this.v.set(c.p.x, c.p.y, c.p.z), this.q, this.esc.set(L, L * .8, L)), this.m4b); x.uL.uLed.value.set(.045, .03, .21).applyMatrix4(this.m4.compose(this.v, this.q, this.esc.set(1, 1, 1)));
      const C = x.uL.uC.value, p = c.deteccion, al = c.rota || c.apagada; if (al) C.set(0, 0, 0); else if (c.bucle > 0) C.set(.10, .55, 1); else if (p > .02) C.set(1, .55 - .5 * p, .05); else C.set(.9, .10, .05); if (!al && c.bucle <= 0 && p > .02 && (t * (3 + p * 9)) % 1 > .5) C.multiplyScalar(.35);
      x.uL.uK.value = al ? 0 : c.bucle > 0 ? .02 : .055 + p * .12; x.luz.visible = x.haz.visible = !al;
    }
  }
  private m4b = new THREE.Matrix4();
  liberar() { for (const E of this.puestas) { E.suelta(); for (const m of E.m) m.removeFromParent(); } this.puestas = []; this.vistas.forEach(x => { for (const m of [x.m, x.luz, x.haz]) { m.removeFromParent(); (m.material as THREE.Material).dispose(); m.geometry.dispose(); } }); this.vistas.clear(); this.led.removeFromParent(); this.geo.dispose(); (this.led.material as THREE.Material).dispose(); }
}
