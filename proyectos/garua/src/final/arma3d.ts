import * as THREE from 'three';
import type { Lote } from './recursos';
import type { IdArma } from '../arsenal';
import type { Nivel3D, Clave } from './nivel3d';

const u = <T>(value: T) => ({ value });
/** Luz de objetos móviles: armónicos esféricos, foco principal y sombra propia. */
export const LUZ_MOVIL = /* glsl */`
uniform vec3 uSH[9]; uniform vec3 uClaveD, uClaveC;
vec3 armonicos(vec3 n) { return max(uSH[0] + uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x + uSH[4] * (n.x * n.y) + uSH[5] * (n.y * n.z) + uSH[6] * (3. * n.z * n.z - 1.) + uSH[7] * (n.x * n.z) + uSH[8] * (n.x * n.x - n.y * n.y), vec3(0.)); }`;

const VERT = /* glsl */`
precision highp float; uniform mat4 modelMatrix, viewMatrix, uProy, uSomM; in vec3 position, normal; in vec4 tangent; in vec2 uv; out vec3 vP, vN, vS; out vec4 vT; out vec2 vU; out float vAO;
#ifdef MANGA
in vec4 color;
#endif
void main() {
  vec4 p = modelMatrix * vec4(position, 1.); mat3 m = mat3(modelMatrix); vP = p.xyz; vN = m * normal; vT = vec4(m * tangent.xyz, tangent.w * sign(determinant(m))); vU = uv; vec4 s = uSomM * p; vS = s.xyz * .5 + .5; vAO = 1.;
#ifdef MANGA
  vAO = color.r;
#endif
  gl_Position = uProy * viewMatrix * p; gl_Position.z = gl_Position.z * .05 - gl_Position.w * .95;      // siempre delante del mundo, sin limpiar la profundidad
}`;
const FRAG = /* glsl */`
${LUZ_MOVIL}
in vec3 vP, vN, vS; in vec4 vT; in vec2 vU; in float vAO; out vec4 o; uniform sampler2DShadow tSom; uniform sampler2D tTela, tGam; uniform float uFogon, uRelleno; uniform vec3 uRelD;
#ifndef MANGA
uniform sampler2D tC, tN, tO;
#endif
float sombra(vec3 n) { float s = 0., g = ign(gl_FragCoord.xy) * 6.2832; vec3 q = vS; q.z -= .004; for (int i = 0; i < 5; i++) { float a = g + float(i) * 2.399, r = sqrt((float(i) + .5) / 5.) * .011; s += texture(tSom, q + vec3(cos(a) * r, sin(a) * r, 0.)); } return s * .2; }
void main() {
  vec3 V = normalize(uOjo - vP), N = normalize(vN), T = normalize(vT.xyz - N * dot(vT.xyz, N)), B = cross(N, T) * sign(vT.w), alb; float rug, met = 0., ao, felpa = 0., emi = 0.; vec2 nx;
#ifdef MANGA
  vec4 d = texture(tTela, vU) - .5, d2 = texture(tTela, vU * .13) - .5; alb = vec3(.031, .035, .041) * (1. + d.b * 2.6 + d2.b * .8); rug = .80 + d.a; ao = vAO; nx = d.rg * 1.1; felpa = 1.;
#else
  vec4 c = texture(tC, vU); vec3 q = texture(tO, vU).rgb; nx = texture(tN, vU).ga * 2. - 1.; alb = c.rgb; ao = q.r; rug = q.g; emi = 1. - c.a;
  #ifdef GUANTE
  // La tela es gris neutra: se descarta el color, donde la compresión deja líneas violetas
  vec4 te = texture(tTela, vU * 21.) - .5, ga = texture(tGam, vU * 34.) - .5; alb = luma(alb) * vec3(2.15, 2.05, 1.85); float t = 1. - smoothstep(.15, .35, q.b), g = smoothstep(.2, .4, q.b) * (1. - smoothstep(.65, .85, q.b)); nx += te.rg * t * 1.0 + ga.rg * g * .75; alb *= 1. + te.b * t * 2.2 + ga.b * g * 1.6; rug += te.a * t * .6 + ga.a * g * .6; felpa = t * .8 + g * .5;
  #else
  met = q.b;
  #endif
#endif
  vec3 nt = vec3(nx, sqrt(max(1. - dot(nx, nx), .03))); vec3 G = N; N = normalize(T * nt.x + B * nt.y + N * nt.z);
  float nv = clamp(dot(N, V), .03, 1.), nl = max(dot(N, uClaveD), 0.), som = sombra(G) * smoothstep(-.05, .15, dot(G, uClaveD)); float a2 = ao * ao;
  vec3 E = armonicos(N) * mix(a2, ao, .5) + uClaveC * nl * som * mix(1., ao, .35); E += vec3(9., 5.2, 2.2) * uFogon * max(dot(N, normalize(uFocoArma - vP)), 0.) * ao;
  E += vec3(.92, 1., .97) * uRelleno * (.32 + .30 * nv + .75 * max(dot(N, uRelD), 0.)) * ao; E /= 1. + .28 * luma(E);   // relleno que acompaña a la cámara desde arriba a la izquierda: en zonas oscuras las manos conservan volumen
  vec3 f0 = mix(vec3(.04), alb, met); vec2 ab = brdf(rug, nv); float so = clamp(pow(nv + ao, exp2(-16. * rug - 1.)) - 1. + ao, 0., 1.);
  vec3 R = reflect(-V, N); R = mix(R, N, rug * rug * .5); vec3 rf = reflejo(vP, R, rug), col = alb * (1. - met) * E * .31830989 + mix(rf, vec3(luma(rf)), .45) * (f0 * ab.x + ab.y) * so * (1. - .5 * felpa);
  // Brillo directo del foco principal, con su sombra
  vec3 H = normalize(uClaveD + V); float a = max(rug * rug, .03), nh = max(dot(N, H), 0.), k = nh * nh * (a * a - 1.) + 1.; col += uClaveC * som * nl * f0 * min(a * a / (3.14159 * k * k), 40.) * .25 * so;
  if (uLin[0].w + uLin[1].w + uDes.w > 0.) col += moviles(vP, N, V, alb * (1. - met) * ao, f0 * ao, rug);
  col += felpa * pow(1. - nv, 3.5) * E * alb * 1.5; col += emi * vec3(.12, 1.0, .42) * 1.1 / uExpo;
  col *= uExpo; float m = max(col.r, max(col.g, col.b)); o = vec4(tono(col) + (ign(gl_FragCoord.xy) - .5) / 255., clamp((m - 1.6) * .07, 0., 1.) + emi * .12);
}`;

export interface EstadoArma { mira: number; recarga: number; vacia: boolean; vx: number; vy: number; bajada: number; fase: number; paso: number; cambio: number; arma: IdArma; lapa: number; bomba: number; tajo: number; tipo: number; rapido: number; lente: number }
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Cómo se sostiene cada arma: pose de cadera (posición, giro y ángulo de visión), pose con la mira en el ojo, boca del cañón y ventana de expulsión. */
interface Postura { x: number; y: number; z: number; rx: number; ry: number; rz: number; fov: number; my: number; mz: number; mrx: number; mfov: number; boca: number; fuego: number; expulsa: [number, number, number]; sombra: number; retro: number; /** Corrimiento de la mano izquierda y de la que recarga, cuando vienen de otra arma. */ izq?: number[]; carga?: number[] }
const POSTURA: Record<IdArma, Postura> = {
  vencejo: { x: .095, y: -.072, z: -.41, rx: .022, ry: .085, rz: -.04, fov: 42, my: -.0216, mz: -.335, mrx: 0, mfov: 41, boca: -.275, fuego: .16, expulsa: [.016, .012, -.02], sombra: .33, retro: 1 },
  tordo: { x: .098, y: -.098, z: -.335, rx: .020, ry: .070, rz: -.035, fov: 46, my: -.0515, mz: -.215, mrx: 0, mfov: 40, boca: -.29, fuego: .26, expulsa: [.018, .007, -.02], sombra: .40, retro: .62 },
  pelicano: { x: .100, y: -.092, z: -.350, rx: .024, ry: .075, rz: -.035, fov: 48, my: -.0322, mz: -.205, mrx: .0165, mfov: 42, boca: -.435, fuego: .34, expulsa: [.020, .004, .0], sombra: .44, retro: 1.9 },
  cernicalo: { x: .122, y: -.158, z: -.400, rx: .040, ry: .095, rz: -.050, fov: 47, my: -.0610, mz: -.205, mrx: 0, mfov: 34, boca: -.655, fuego: .13, expulsa: [.020, .006, -.004], sombra: .52, retro: 1.7, izq: [0, .028, -.004], carga: [0, .074, .008] },
  colibri: { x: .150, y: -.105, z: -.400, rx: -.42, ry: .42, rz: .34, fov: 44, my: -.105, mz: -.40, mrx: 0, mfov: 44, boca: -.2, fuego: .01, expulsa: [0, 0, 0], sombra: .30, retro: 0 },
  hacha: { x: .165, y: -.150, z: -.430, rx: -.46, ry: .34, rz: .20, fov: 46, my: -.150, mz: -.43, mrx: 0, mfov: 46, boca: -.2, fuego: .01, expulsa: [0, 0, 0], sombra: .34, retro: 0 },
};
/** Armas blancas: la postura se da con la muñeca, el codo y el giro del antebrazo, en metros desde el ojo. Así el brazo entra siempre desde abajo.
 *  Cada fila es [avance, muñeca xyz, codo xyz, giro]; con giro 0 la hoja apunta hacia arriba y, al crecer, se acuesta a la izquierda. En la tercera fila la hoja llega al blanco. */
type Brazo = [number, number, number, number, number, number, number, number];
const FILOS: Record<'colibri' | 'hacha', { reposo: Brazo; tajos: Brazo[][] }> = {
  colibri: { reposo: [0, .252, -.134, -.330, .378, -.145, -.202, .12], tajos: [
    [[.16, .235, -.045, -.30, .360, -.170, -.17, -.55], [.34, .030, -.075, -.40, .170, -.190, -.24, 1.05], [.50, -.170, -.150, -.34, -.020, -.250, -.22, 1.75]],
    [[.17, -.070, -.060, -.35, .090, -.190, -.24, 1.70], [.34, .070, -.070, -.42, .200, -.200, -.25, .55], [.52, .250, -.100, -.32, .350, -.230, -.17, -.75]],
    [[.20, .200, -.130, -.27, .300, -.220, -.10, .75], [.34, .040, -.100, -.53, .180, -.205, -.33, 1.10], [.52, .046, -.104, -.51, .186, -.210, -.31, 1.05]],
  ] },
  hacha: { reposo: [0, .236, -.158, -.335, .355, -.200, -.205, .04], tajos: [
    [[.25, .200, -.020, -.30, .320, -.170, -.17, -.35], [.42, .020, -.105, -.44, .160, -.160, -.26, .65], [.56, -.100, -.210, -.40, .050, -.225, -.24, 1.25]],
    [[.25, -.080, -.050, -.36, .090, -.190, -.24, 1.45], [.42, .060, -.090, -.45, .190, -.180, -.27, .50], [.58, .240, -.150, -.34, .350, -.250, -.19, -.60]],
    [[.28, .130, .040, -.27, .230, -.140, -.13, .05], [.42, .030, -.100, -.46, .165, -.165, -.27, .25], [.58, .020, -.240, -.42, .160, -.240, -.24, .30]],
  ] },
};
/** Postura en el avance `t` de un tajo; con t < 0, en reposo. */
function brazoEn(id: 'colibri' | 'hacha', tipo: number, t: number): Brazo {
  const F = FILOS[id], R = F.reposo; if (t < 0) return R; const l = [R, ...F.tajos[tipo], [1, ...R.slice(1)] as Brazo]; let i = 0; while (i < l.length - 2 && t > l[i + 1][0]) i++;
  const a = l[i], b = l[i + 1], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), k = i === 1 ? u * u * (1.6 - .6 * u) : u * u * (3 - 2 * u); return a.map((v, n) => v + (b[n] - v) * k) as Brazo;
}
const MUNECA = new THREE.Vector3(.027, -.084, .146), EJE0 = new THREE.Vector3(.043, -.092, .186).normalize(), HOJA0 = new THREE.Vector3(0, .9465, -.3227), MARCO0 = (() => { const b = HOJA0.clone().addScaledVector(EJE0, -HOJA0.dot(EJE0)).normalize(); return new THREE.Matrix4().makeBasis(EJE0, b, new THREE.Vector3().crossVectors(EJE0, b)).transpose(); })();
const CARPETA: Record<IdArma, { glb: string; metal: string; manos: string; /** Otra pintura para la mano izquierda. */ izq?: string }> = { cernicalo: { glb: 'cernicalo', metal: 'cerni', manos: 'manost', izq: 'manosp' }, colibri: { glb: 'colibri', metal: 'filos', manos: 'manosf' }, hacha: { glb: 'hacha', metal: 'filos', manos: 'manosf' }, vencejo: { glb: 'arma', metal: 'arma', manos: 'manos' }, tordo: { glb: 'tordo', metal: 'tordo', manos: 'manost' }, pelicano: { glb: 'pelicano', metal: 'peli', manos: 'manosp' } };
interface Modelo { id: IdArma; cuerpo: THREE.Group; izq: THREE.Group; carga: THREE.Group; piezas: Record<string, THREE.Mesh>; base: Record<string, THREE.Vector3>; fogon: THREE.Mesh; punto?: THREE.Mesh }

/** Armas, manos y Lapa en primera persona. Lee el estado de la lógica y solo se ocupa de la pose. La pistola llega con el juego; lo demás, en segundo plano. */
export class Arma3D {
  readonly grupo = new THREE.Group(); private modelos = new Map<IdArma, Modelo>(); private act!: Modelo; readonly proy = new THREE.PerspectiveCamera(46, 1, .02, 4); private tramas: Record<string, THREE.Texture> = {};
  private U = { uProy: u(this.proy.projectionMatrix), uSomM: u(new THREE.Matrix4()), uSH: u(Array.from({ length: 9 }, () => new THREE.Vector3())), uClaveD: u(new THREE.Vector3(0, 1, 0)), uClaveC: u(new THREE.Vector3()), tSom: u(null as THREE.Texture | null), uFogon: u(0), uRelleno: u(0), uRelD: u(new THREE.Vector3()), uFocoArma: u(new THREE.Vector3()) };
  private rtS = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: true }); private camS = new THREE.OrthographicCamera(-.33, .33, .33, -.33, .01, 1.4); private matS = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); private esS = new THREE.Scene();
  private clave: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() }; private tc: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() }; private sh = new Float32Array(27); private th = new Float32Array(27); private nuevo = true; private golpe = 0; private vGolpe = 0; private corre = 0; private tFuego = 9; private centro = new THREE.Vector3(); private uGiro = u(0);
  private lapa: { grupo: THREE.Group; lienzo: HTMLCanvasElement; tex: THREE.CanvasTexture; t: number } | null = null; /** Lo que la Lapa muestra en su pantalla. */ readonly tarea = { nombre: '', avance: 0 };

  static async cargar(p: Nivel3D, c: Lote) {
    const a = new Arma3D(p), [x, y] = await Promise.all([c.textura('arma/tela.ktx2', { aniso: 4 }), c.textura('arma/gamuza.ktx2', { aniso: 4 })]); a.tramas = { tela: x, gamuza: y }; await a.traer('vencejo', c); a.act = a.modelos.get('vencejo')!; return a;
  }
  constructor(readonly p: Nivel3D) { const d = this.rtS.depthTexture = new THREE.DepthTexture(512, 512, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.magFilter = d.minFilter = THREE.LinearFilter; this.U.tSom.value = d; this.grupo.matrixAutoUpdate = false; p.motor.escena.add(this.grupo); }
  tiene(id: IdArma) { return this.modelos.has(id); }
  get cuerpo() { return this.act.cuerpo; }
  get expulsa() { return POSTURA[this.act.id].expulsa; }

  private material(def: Record<string, string>, t: Record<string, THREE.Texture>, n?: string) { return this.p.motor.propio({ vert: VERT, frag: 'uniform vec3 uFocoArma;\n' + FRAG, def: { ...def, SIN_MIA: '' }, uni: { ...this.U, tTela: u(this.tramas.tela), tGam: u(this.tramas.gamuza), ...(n ? { tC: u(t.c), tN: u(t.n), tO: u(t.o) } : {}) } }); }
  private async atlas(c: Lote, n: string) { const [a, b, o] = await Promise.all(['color', 'normal', 'orm'].map(k => c.textura(`arma/${n}_${k}.ktx2`, { aniso: 4 }))); return { c: a, n: b, o }; }
  private enCurso = new Map<IdArma, Promise<void>>();
  /** Si el arma ya se está cargando, devuelve la misma espera. */
  traer(id: IdArma, c: Lote): Promise<void> { const v = this.enCurso.get(id); if (v) return v; const p = this.traer1(id, c).finally(() => this.enCurso.delete(id)); this.enCurso.set(id, p); return p; }
  private async traer1(id: IdArma, c: Lote) {
    if (this.modelos.has(id)) return; const F = CARPETA[id], [g, metal, manos, otra] = await Promise.all([c.modelo(`arma/${F.glb}.glb`), this.atlas(c, F.metal), this.atlas(c, F.manos), F.izq ? this.atlas(c, F.izq) : null]), mA = this.material({}, metal, 'a'), mG = this.material({ GUANTE: '' }, manos, 'm'), mI = otra ? this.material({ GUANTE: '' }, otra, 'm') : mG, mM = this.material({ MANGA: '' }, {}); (g as any).scene.updateMatrixWorld(true);
    const m: Modelo = { id, cuerpo: new THREE.Group(), izq: new THREE.Group(), carga: new THREE.Group(), piezas: {}, base: {}, fogon: null as any }, S = POSTURA[id];
    for (const x of [...(g as any).scene.children] as THREE.Mesh[]) {
      const n = x.name.replace(/^(tordo|peli|cerni|filo)_/, ''), mano = /^(mano_)?(der|izq|carga)$/.test(n); x.material = n.startsWith('manga') ? mM : mano ? n.endsWith('izq') ? mI : mG : mA; x.frustumCulled = false; x.renderOrder = -10; const k = mano ? n.replace('mano_', 'mano_').replace(/^(?=der|izq|carga)/, 'mano_') : n; m.piezas[k] = x; m.base[k] = x.position.clone();
      (k === 'mano_izq' || k === 'manga_izq' ? m.izq : k === 'mano_carga' || k === 'manga_carga' ? m.carga : m.cuerpo).add(x);
    }
    m.cuerpo.add(m.izq, m.carga); m.carga.visible = false; m.cuerpo.visible = false; this.grupo.add(m.cuerpo);
    m.fogon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.p.motor.propio({ vert: 'precision highp float; uniform mat4 modelViewMatrix, uProy; in vec3 position; in vec2 uv; out vec2 q; void main() { q = uv * 2. - 1.; gl_Position = uProy * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.z * .05 - gl_Position.w * .95; }', frag: 'in vec2 q; out vec4 o; uniform float uFogon, uGiro; void main() { float r = length(q), a = atan(q.y, q.x) + uGiro, k = pow(max(cos(a * 2.5), 0.), 6.) * .7 + pow(max(cos(a * 4. + 1.), 0.), 3.) * .35; float f = exp(-r * 7.) * 2.2 + k * exp(-r * 4.2) * (1. - r); o = vec4(vec3(1., .72, .38) * f * uFogon, f * uFogon * .5); if (r > 1.) discard; }', uni: { uProy: this.U.uProy, uFogon: this.U.uFogon, uGiro: this.uGiro }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    m.fogon.position.set(0, 0, S.boca); m.fogon.scale.setScalar(S.fuego); m.fogon.frustumCulled = false; m.fogon.renderOrder = 9; m.fogon.visible = false; m.cuerpo.add(m.fogon);
    // Punto rojo de la mira: se ve solo con el ojo alineado, como en un visor réflex
    if (id === 'tordo') { m.punto = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.p.motor.propio({ vert: 'precision highp float; uniform mat4 modelViewMatrix, uProy; in vec3 position; in vec2 uv; out vec2 q; out vec3 v; void main() { q = uv * 2. - 1.; vec4 p = modelViewMatrix * vec4(position, 1.); v = p.xyz; gl_Position = uProy * p; gl_Position.z = gl_Position.z * .05 - gl_Position.w * .9502; }', frag: 'in vec2 q; in vec3 v; out vec4 o; void main() { vec2 e = v.xy / -v.z; float r = length(e) * 900., a = exp(-r * r * .10) * 2.4 + exp(-r * .30) * .10; o = vec4(vec3(1., .09, .05) * a + vec3(.004, .008, .010), .03); }', uni: { uProy: this.U.uProy }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.punto.position.set(0, .0512, .001); m.punto.scale.set(.0272, .0252, 1); m.punto.frustumCulled = false; m.punto.renderOrder = 8.9; m.cuerpo.add(m.punto); }
    this.modelos.set(id, m); if (id === 'pelicano') this.alMostrar(id, ['cuerpo', 'bomba', 'gatillo'].map(k => m.piezas[k]), metal); if (id === 'hacha') this.alMostrar(id, [m.piezas.hacha], metal);
  }
  /** Avisa cuando un arma que está en el nivel ya llegó a la memoria, para mostrarla también en su sitio. */
  alMostrar: (id: 'pelicano' | 'hacha', piezas: THREE.Mesh[], tex: { c: THREE.Texture; n: THREE.Texture; o: THREE.Texture }) => void = () => {};
  /** Dispositivo de intrusión con su pantalla viva. */
  async traerLapa(c: Lote) {
    if (this.lapa) return; const [g, metal, manos] = await Promise.all([c.modelo('arma/lapa.glb'), this.atlas(c, 'lapa'), this.atlas(c, 'manosl')]), G = new THREE.Group(), mA = this.material({}, metal, 'a'), mG = this.material({ GUANTE: '' }, manos, 'm'), mM = this.material({ MANGA: '' }, {}); (g as any).scene.updateMatrixWorld(true);
    for (const x of [...(g as any).scene.children] as THREE.Mesh[]) { x.material = x.name.startsWith('manga') ? mM : x.name.includes('mano') ? mG : mA; x.frustumCulled = false; x.renderOrder = -10; G.add(x); }
    const l = document.createElement('canvas'); l.width = 256; l.height = 364; const tex = new THREE.CanvasTexture(l); tex.colorSpace = THREE.NoColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(.0572, .0812), this.p.motor.propio({ vert: 'precision highp float; uniform mat4 modelViewMatrix, uProy; in vec3 position; in vec2 uv; out vec2 q; void main() { q = uv; gl_Position = uProy * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.z * .05 - gl_Position.w * .95; }', frag: 'in vec2 q; out vec4 o; uniform sampler2D tP; void main() { vec3 c = texture(tP, q).rgb; c *= .94 + .06 * sin(q.y * 1140.); vec2 b = abs(q - .5); c *= 1. - smoothstep(.44, .5, max(b.x, b.y)) * .5; o = vec4(c + vec3(.012, .018, .018), .10); }', uni: { uProy: this.U.uProy, tP: u(tex) } }));
    s.position.set(0, .009, .0083); s.frustumCulled = false; s.renderOrder = -9; G.add(s); G.visible = false; this.grupo.add(G); this.lapa = { grupo: G, lienzo: l, tex, t: 0 };
  }
  get conLapa() { return !!this.lapa; }
  private pintarLapa(t: number) {
    const { lienzo: l, tex } = this.lapa!, k = l.getContext('2d')!, a = Math.min(1, this.tarea.avance), W = 256, H = 364; k.fillStyle = '#061110'; k.fillRect(0, 0, W, H); k.fillStyle = '#0d2a26'; k.fillRect(0, 0, W, 34); k.fillStyle = '#8ff0cf'; k.font = '600 19px ui-monospace,Menlo,monospace'; k.textBaseline = 'middle'; k.fillText('LAPA 3', 10, 18); k.textAlign = 'right'; k.fillText(a >= 1 ? 'LISTO' : a > 0 ? 'EN LINEA' : 'BUSCA', W - 10, 18); k.textAlign = 'left';
    // Señal: portadora que se ordena a medida que avanza
    k.strokeStyle = '#1b4a41'; k.lineWidth = 1; for (let i = 0; i < 7; i++) { k.beginPath(); k.moveTo(10, 52 + i * 20); k.lineTo(W - 10, 52 + i * 20); k.stroke(); } k.strokeStyle = '#59e0b4'; k.lineWidth = 2.5; k.beginPath(); for (let i = 0; i <= 118; i++) { const x = 10 + i * 2, r = Math.sin(i * 12.9898 + Math.floor(t * 14) * 78.233) * 43758.5453, n = (r - Math.floor(r)) * 2 - 1, y = 112 + (Math.sin(i * .21 - t * 9) * 30 * (.35 + a * .65) + n * 34 * (1 - a)); i ? k.lineTo(x, y) : k.moveTo(x, y); } k.stroke();
    k.font = '17px ui-monospace,Menlo,monospace'; k.fillStyle = '#4fae93'; for (let i = 0; i < 5; i++) { let s = ''; for (let j = 0; j < 8; j++) { const q = Math.sin((i * 8 + j) * 3.17 + (j / 8 < a ? 1 : Math.floor(t * 12))) * 9999; s += '0123456789ABCDEF'[Math.floor((q - Math.floor(q)) * 16)] + (j % 2 ? ' ' : ''); } k.fillText(s, 12, 200 + i * 21); }
    k.strokeStyle = '#59e0b4'; k.strokeRect(12, 312, W - 24, 20); k.fillStyle = '#59e0b4'; k.fillRect(15, 315, (W - 30) * a, 14); k.fillStyle = '#d8fff1'; k.font = '600 17px ui-monospace,Menlo,monospace'; k.fillText(this.tarea.nombre.toUpperCase().slice(0, 17), 12, 349); k.textAlign = 'right'; k.fillText(Math.round(a * 100) + '%', W - 12, 349); k.textAlign = 'left'; tex.needsUpdate = true;
  }
  /** Deja el arma quieta: sin destello, retroceso ni corredera en marcha. */
  reposo() { this.tFuego = 9; this.golpe = this.vGolpe = this.corre = this.U.uFogon.value = 0; for (const m of this.modelos.values()) m.fogon.visible = false; }
  disparar() { this.vGolpe += 3.6 * POSTURA[this.act.id].retro; this.corre = 1; this.tFuego = 0; this.uGiro.value = Math.random() * 6; }

  /** `recarga` va de 0 a 1 mientras dura la recarga, o -1 si no hay. */
  actualizar(dt: number, cam: THREE.PerspectiveCamera, e: EstadoArma) {
    const M = this.act = this.modelos.get(e.arma) ?? this.act, S = POSTURA[M.id]; for (const x of this.modelos.values()) x.cuerpo.visible = x === M && e.lente < .5; const m = e.mira, blanca = M.id === 'colibri' || M.id === 'hacha', I = S.izq ?? [0, 0, 0], N = S.carga ?? [0, 0, 0], q = 1 - m, r = e.recarga, P = M.piezas, B = M.base, L = e.lapa; this.tFuego += dt;
    // Retroceso con resorte amortiguado; el cierre va y vuelve en unas centésimas
    const n = Math.ceil(dt / .004); for (let i = 0; i < n; i++) { const h = dt / n; this.vGolpe += (-this.golpe * 420 - this.vGolpe * 26) * h; this.golpe += this.vGolpe * h; } this.corre = Math.max(0, this.corre - dt * 13); const g = this.golpe * 9, ciclo = Math.sin(Math.min(1, this.corre) * Math.PI), pon = (k: string, z: number, y = 0) => { if (P[k]) { P[k].position.copy(B[k]); P[k].position.z += z; P[k].position.y += y; } };
    M.izq.position.set(I[0], I[1], I[2]); M.izq.rotation.set(0, 0, 0); M.izq.visible = L < .06 && e.rapido < 0; M.carga.visible = false; let giro = 0, golpea = 0;
    pon('gatillo', this.tFuego < .12 ? .004 : 0);
    if (M.id === 'pelicano') {
      // Corredera: atrás y adelante después de cada disparo; al cargar, la mano lleva los cartuchos uno a uno a la boca de carga
      const t = 1 - e.bomba, z = e.bomba > 0 ? (suave(.22, .46, t) - suave(.54, .80, t)) * .078 : 0; pon('bomba', z); M.izq.position.z = z; const c = P.cartucho; if (c) c.visible = false;
      if (r >= 0) { const va = suave(0, .30, r) * (1 - suave(.82, 1, r)), mete = suave(.38, .72, r); M.izq.position.set(-.012 * va, -.050 * va + .026 * va * mete, .178 * va + .020 * va * mete * -1); M.izq.rotation.set(.10 * va, 0, .16 * va); if (c) { c.visible = r < .74 && r > .06; c.position.set(B.cartucho.x, -.066 + .026 * mete - (1 - va) * .05, .030 - .024 * mete); c.rotation.set(-.22 * (1 - mete), 0, 0); } giro = .55 * va; }
    } else if (!blanca) {
      const largo = M.id !== 'vencejo', abre = Math.max(ciclo * (largo ? .034 : .042), !largo && (e.vacia || (r >= 0 && r < .80 && e.vacia)) ? .038 : 0, largo && r > .80 ? Math.sin(suave(.80, .97, r) * Math.PI) * .046 : 0); pon('corredera', abre); pon('cierre', abre);
      // Recarga: sale el cargador, la mano baja, vuelve con otro y lo empuja
      const cae = suave(.08, .30, r), sube = suave(.36, .70, r); golpea = suave(.66, .70, r) * (1 - suave(.70, .78, r)); const R = r < 0 ? 0 : 1, eje = largo ? .06 : -.30; if (L < .06) M.izq.visible = e.rapido < 0 && (r < 0 || r < .20 || r > .82); const baja = r < 0 ? 0 : suave(.02, .18, r) * (1 - suave(.84, .99, r)); M.izq.position.set(I[0] - .05 * baja, I[1] - .26 * baja, I[2] + .06 * baja); M.izq.rotation.set(.3 * baja, 0, .35 * baja);
      const f = R ? (r < .33 ? cae * .30 : (1 - sube) * .17) : 0; pon('cargador', -f * eje, -f); P.cargador.visible = !R || r < .30 || r > .36; M.carga.visible = R > 0 && r > .33 && r < .93 && L < .06; const v = suave(.74, .92, r) * .30, d = (1 - sube) * .17 + v; M.carga.position.set(N[0] - v * .4, N[1] - d, N[2] - d * eje); M.carga.rotation.z = v * .6; giro = R ? suave(.02, .22, r) * (1 - suave(.80, .98, r)) : 0;
    }
    const cos = Math.cos(e.fase), sen = Math.sin(e.fase), b = e.paso * (1 - m * .85), ra = e.rapido >= 0 ? Math.sin(Math.min(1, e.rapido * 1.04) * Math.PI) : 0, bj = Math.max(e.bajada * (blanca ? .35 : 1), e.cambio * 1.9, L * .55, ra * .95), lg = M.id === 'vencejo' ? 1 : .55;
    M.cuerpo.position.set(S.x * q + cos * b - e.vx * .22 - giro * .045 * lg + L * .035 + ra * .045, S.y * q + S.my * m + Math.abs(sen) * b * 1.3 + e.vy * .18 - bj * .13 + giro * .098 * lg + golpea * .014, S.z * q - giro * .03 + S.mz * m + g * .030 * (1 - m * .35));
    M.cuerpo.rotation.set(S.rx * q + S.mrx * m + g * .115 * (1 - m * .55) * (M.id === 'vencejo' ? 1 : .6) - e.vy * .75 - bj * .62 + giro * .52 * lg + golpea * .06, S.ry * q - e.vx * 1.1 + giro * .30 * lg, S.rz * q - e.vx * .8 + giro * -.52 * lg + cos * b * 1.5 - ra * .30, 'YXZ'); if (blanca) this.empuna(M.cuerpo, brazoEn(M.id as 'colibri' | 'hacha', e.tipo, e.tajo), cos * b * 1.6 - e.vx * .30, Math.abs(sen) * b * 1.8 + e.vy * .22 - bj * .17, bj * .5 + e.vy * .5, 1); this.zurda(e);
    if (M.punto) M.punto.visible = true; const fu = Math.max(0, 1 - this.tFuego / .045); this.U.uFogon.value = fu; M.fogon.visible = fu > 0; this.grupo.matrix.copy(cam.matrixWorld); this.grupo.updateMatrixWorld(true); this.U.uFocoArma.value.set(0, 0, S.boca - .015).applyMatrix4(M.cuerpo.matrixWorld);
    if (this.lapa) { const G = this.lapa.grupo; G.visible = L > .02; if (G.visible) { const s = suave(0, 1, L); G.position.set(-.082 + cos * b, -.175 + .128 * s + Math.abs(sen) * b, -.335); G.rotation.set(-.42 + .20 * s, .26, .06 + (1 - s) * .3, 'YXZ'); G.updateMatrixWorld(true); if ((this.lapa.t -= dt) <= 0) { this.lapa.t = .08; this.pintarLapa(performance.now() / 1000); } } }
    this.proy.aspect = cam.aspect; this.proy.fov = S.fov - (S.fov - S.mfov) * m; this.proy.updateProjectionMatrix(); const o = this.centro.set(0, -.05, -.2).applyMatrix4(M.cuerpo.matrixWorld); this.p.luzEn(o, this.th, this.tc, .85); const qs = dt <= 0 || this.nuevo ? 1 : 1 - Math.exp(-10 * dt); this.nuevo = false; for (let i = 0; i < 27; i++) this.sh[i] += (this.th[i] - this.sh[i]) * qs; this.clave.color.lerp(this.tc.color, qs); this.clave.dir.lerp(this.tc.dir, qs).normalize(); for (let i = 0; i < 9; i++) this.U.uSH.value[i].fromArray(this.sh, i * 3);
    this.U.uClaveD.value.copy(this.clave.dir); this.U.uClaveC.value.copy(this.clave.color); const luz = this.sh[1] + this.clave.color.y * .35; this.U.uRelleno.value = .24 + .14 * Math.min(1, luz) + .34 * Math.max(0, 1 - luz / .6); this.U.uRelD.value.set(-.40, .74, .54).transformDirection(cam.matrixWorld);
  }
  private ej = [0, 1, 2, 3].map(() => new THREE.Vector3()); private mb = new THREE.Matrix4(); private qb = new THREE.Quaternion(); private qe = new THREE.Quaternion(); private ee = new THREE.Euler();
  /** Coloca una hoja según la muñeca, el codo y el giro del antebrazo. `lado` -1 la refleja en la mano izquierda. */
  private empuna(g: THREE.Group, B: Brazo, dx: number, dy: number, baja: number, lado: number) {
    const [a, b, c, r] = this.ej; a.set(B[4] - B[1], B[5] - B[2], B[6] - B[3]).normalize(); r.set(0, 1, 0).addScaledVector(a, -a.y).normalize(); c.crossVectors(a, r); b.copy(r).multiplyScalar(Math.cos(B[7])).addScaledVector(c, Math.sin(B[7])); c.crossVectors(a, b); this.qb.setFromRotationMatrix(this.mb.makeBasis(a, b, c).multiply(MARCO0)); this.qb.premultiply(this.qe.setFromEuler(this.ee.set(-baja, 0, 0)));
    r.copy(MUNECA).applyQuaternion(this.qb); g.position.set(B[1] + dx - r.x, B[2] + dy - r.y, B[3] - r.z); if (lado < 0) { g.position.x *= -1; this.qb.y *= -1; this.qb.z *= -1; } g.quaternion.copy(this.qb); g.scale.x = lado;
  }
  /** Cuchillada rápida: el mismo cuchillo en la mano izquierda, reflejado, mientras la derecha conserva el arma. */
  private zurda(e: EstadoArma) {
    const K = this.modelos.get('colibri'); if (!K || K === this.act) return; K.cuerpo.visible = e.rapido >= 0 && e.lente < .5; if (!K.cuerpo.visible) return; const t = e.rapido, f = 1 - suave(0, .14, t) + suave(.60, .96, t); this.empuna(K.cuerpo, brazoEn('colibri', 0, Math.min(1, t)), .04 * f, -.24 * f, f * .4, -1);
  }
  /** Las mallas cuelgan de la escena del motor y se liberan con ella; aquí, solo lo propio. */
  liberar() { this.rtS.depthTexture?.dispose(); this.rtS.dispose(); this.matS.dispose(); this.lapa?.tex.dispose(); }
  /** Sombra que el arma y las manos se hacen a sí mismas, vista desde el foco principal. */
  sombras() {
    const R = this.p.motor.render, C = this.camS, M = this.act, s = POSTURA[M.id].sombra; if (C.right !== s) { C.left = C.bottom = -s; C.right = C.top = s; C.updateProjectionMatrix(); } const c = this.centro.set(0, -.05, M.id === 'vencejo' ? 0 : -.05).applyMatrix4(M.cuerpo.matrixWorld), d = this.clave.dir; C.position.copy(c).addScaledVector(d, .7); C.up.set(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0); C.lookAt(c); C.updateMatrixWorld(); this.U.uSomM.value.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse);
    const padre = this.grupo.parent, f = M.fogon.visible, p = M.punto; M.fogon.visible = false; if (p) p.visible = false; this.esS.overrideMaterial = this.matS; this.esS.add(this.grupo); R.setRenderTarget(this.rtS); R.autoClear = false; R.clear(true, true, false); R.render(this.esS, C); M.fogon.visible = f; if (p) p.visible = true; padre?.add(this.grupo);
  }
}
