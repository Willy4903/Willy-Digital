import * as THREE from 'three';
import type { Lote } from './recursos';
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
  vec4 p = modelMatrix * vec4(position, 1.); mat3 m = mat3(modelMatrix); vP = p.xyz; vN = m * normal; vT = vec4(m * tangent.xyz, tangent.w); vU = uv; vec4 s = uSomM * p; vS = s.xyz * .5 + .5; vAO = 1.;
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
  vec4 d = texture(tTela, vU) - .5, d2 = texture(tTela, vU * .13) - .5; alb = vec3(.056, .063, .074) * (1. + d.b * 2.6 + d2.b * .8); rug = .80 + d.a; ao = vAO; nx = d.rg * 1.1; felpa = 1.;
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

export interface EstadoArma { mira: number; recarga: number; vacia: boolean; vx: number; vy: number; bajada: number; fase: number; paso: number }
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Arma y manos en primera persona con la geometría final. Lee el estado de la lógica y solo se ocupa de la pose. */
export class Arma3D {
  readonly grupo = new THREE.Group(); readonly cuerpo = new THREE.Group(); readonly piezas: Record<string, THREE.Mesh> = {}; private izq = new THREE.Group(); private carga = new THREE.Group(); private carga0 = new THREE.Vector3();
  readonly proy = new THREE.PerspectiveCamera(46, 1, .02, 4); private U = { uProy: u(this.proy.projectionMatrix), uSomM: u(new THREE.Matrix4()), uSH: u(Array.from({ length: 9 }, () => new THREE.Vector3())), uClaveD: u(new THREE.Vector3(0, 1, 0)), uClaveC: u(new THREE.Vector3()), tSom: u(null as THREE.Texture | null), uFogon: u(0), uRelleno: u(0), uRelD: u(new THREE.Vector3()), uFocoArma: u(new THREE.Vector3()) };
  private rtS = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: true }); private camS = new THREE.OrthographicCamera(-.33, .33, .33, -.33, .01, 1.4); private matS = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); private esS = new THREE.Scene();
  /** Pose de cadera (posición y giro) y ángulo de visión del arma. */
  readonly cadera = { x: .095, y: -.072, z: -.41, rx: .022, ry: .085, rz: -.04, fov: 42 };
  private clave: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() }; private tc: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() }; private sh = new Float32Array(27); private th = new Float32Array(27); private nuevo = true; private golpe = 0; private vGolpe = 0; private corre = 0; private tFuego = 9; private corr0 = new THREE.Vector3(); private carg0 = new THREE.Vector3(); private gat0 = new THREE.Vector3(); private centro = new THREE.Vector3(); fogon: THREE.Mesh;

  static async cargar(p: Nivel3D, c: Lote) {
    const t: Record<string, THREE.Texture> = {}, L = ['arma_color', 'arma_normal', 'arma_orm', 'manos_color', 'manos_normal', 'manos_orm', 'tela', 'gamuza'];
    const [g] = await Promise.all([c.modelo('arma/arma.glb'), ...L.map(n => c.textura(`arma/${n}.ktx2`, { aniso: 4 }).then(x => { t[n] = x; }))]); return new Arma3D(p, t, g.scene);
  }
  constructor(readonly p: Nivel3D, t: Record<string, THREE.Texture>, raiz: THREE.Object3D) {
    const d = this.rtS.depthTexture = new THREE.DepthTexture(512, 512, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.magFilter = d.minFilter = THREE.LinearFilter; this.U.tSom.value = d;
    const M = (def: Record<string, string>, n?: string) => p.motor.propio({ vert: VERT, frag: 'uniform vec3 uFocoArma;\n' + FRAG, def, uni: { ...this.U, tTela: u(t.tela), tGam: u(t.gamuza), ...(n ? { tC: u(t[n + '_color']), tN: u(t[n + '_normal']), tO: u(t[n + '_orm']) } : {}) } });
    const mA = M({}, 'arma'), mG = M({ GUANTE: '' }, 'manos'), mM = M({ MANGA: '' }); raiz.updateMatrixWorld(true);
    for (const m of [...raiz.children] as THREE.Mesh[]) { const n = m.name; m.material = n.startsWith('manga') ? mM : n.startsWith('mano') ? mG : mA; m.frustumCulled = false; m.renderOrder = -10; this.piezas[n] = m; (n === 'mano_izq' || n === 'manga_izq' ? this.izq : n === 'mano_carga' || n === 'manga_carga' ? this.carga : this.cuerpo).add(m); }
    this.cuerpo.add(this.izq, this.carga); this.grupo.add(this.cuerpo); this.grupo.matrixAutoUpdate = false; p.motor.escena.add(this.grupo); this.corr0.copy(this.piezas.corredera.position); this.carg0.copy(this.piezas.cargador.position); this.gat0.copy(this.piezas.gatillo.position); this.carga0.set(0, 0, 0); this.carga.visible = false;
    this.fogon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), p.motor.propio({ vert: 'precision highp float; uniform mat4 modelViewMatrix, uProy; in vec3 position; in vec2 uv; out vec2 q; void main() { q = uv * 2. - 1.; gl_Position = uProy * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.z * .05 - gl_Position.w * .95; }', frag: 'in vec2 q; out vec4 o; uniform float uFogon, uGiro; void main() { float r = length(q), a = atan(q.y, q.x) + uGiro, k = pow(max(cos(a * 2.5), 0.), 6.) * .7 + pow(max(cos(a * 4. + 1.), 0.), 3.) * .35; float f = exp(-r * 7.) * 2.2 + k * exp(-r * 4.2) * (1. - r); o = vec4(vec3(1., .72, .38) * f * uFogon, f * uFogon * .5); if (r > 1.) discard; }', uni: { uProy: this.U.uProy, uFogon: this.U.uFogon, uGiro: u(0) }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    this.fogon.position.set(0, 0, -.275); this.fogon.scale.setScalar(.16); this.fogon.frustumCulled = false; this.fogon.renderOrder = 9; this.fogon.visible = false; this.cuerpo.add(this.fogon);
  }
  /** Deja el arma quieta: sin destello, retroceso ni corredera en marcha. */
  reposo() { this.tFuego = 9; this.golpe = this.vGolpe = this.corre = this.U.uFogon.value = 0; this.fogon.visible = false; }
  disparar() { this.vGolpe += 3.6; this.corre = 1; this.tFuego = 0; (this.fogon.material as THREE.RawShaderMaterial).uniforms.uGiro.value = Math.random() * 6; }

  /** `recarga` va de 0 a 1 mientras dura la recarga, o -1 si no hay. */
  actualizar(dt: number, cam: THREE.PerspectiveCamera, e: EstadoArma) {
    const m = e.mira, q = 1 - m, r = e.recarga, P = this.piezas; this.tFuego += dt;
    // Retroceso con resorte amortiguado; la corredera va y vuelve en unas centésimas
    const n = Math.ceil(dt / .004); for (let i = 0; i < n; i++) { const h = dt / n; this.vGolpe += (-this.golpe * 420 - this.vGolpe * 26) * h; this.golpe += this.vGolpe * h; } this.corre = Math.max(0, this.corre - dt * 13); const g = this.golpe * 9;
    const abre = Math.max(Math.sin(Math.min(1, this.corre) * Math.PI) * .042, e.vacia || (r >= 0 && r < .80 && e.vacia) ? .038 : 0); P.corredera.position.copy(this.corr0); P.corredera.position.z += abre; P.gatillo.position.copy(this.gat0); P.gatillo.position.z += this.tFuego < .12 ? .004 : 0;
    // Recarga: sale el cargador, la mano baja, vuelve con otro y lo empuja
    const cae = suave(.08, .30, r), sube = suave(.36, .70, r), golpea = suave(.66, .70, r) * (1 - suave(.70, .78, r)), R = r < 0 ? 0 : 1, eje = -.30;
    this.izq.visible = r < 0 || r < .20 || r > .82; const baja = r < 0 ? 0 : suave(.02, .18, r) * (1 - suave(.84, .99, r)); this.izq.position.set(-.05 * baja, -.26 * baja, .06 * baja); this.izq.rotation.set(.3 * baja, 0, .35 * baja);
    P.cargador.position.copy(this.carg0); P.cargador.visible = !R || r < .30 || r > .36; const f = R ? (r < .33 ? cae * .30 : (1 - sube) * .17) : 0; P.cargador.position.y -= f; P.cargador.position.z -= f * eje;
    this.carga.visible = R > 0 && r > .33 && r < .93; const v = suave(.74, .92, r) * .30, d = (1 - sube) * .17 + v; this.carga.position.set(-v * .4, -d, -d * eje); this.carga.rotation.z = v * .6;
    const giro = R ? suave(.02, .22, r) * (1 - suave(.80, .98, r)) : 0, cos = Math.cos(e.fase), sen = Math.sin(e.fase), b = e.paso * (1 - m * .85);
    const C = this.cadera; this.cuerpo.position.set(C.x * q + cos * b - e.vx * .22 - giro * .045, C.y * q - .0216 * m + Math.abs(sen) * b * 1.3 + e.vy * .18 - e.bajada * .13 + giro * .098 + golpea * .014, C.z * q - giro * .03 - .335 * m + g * .030 * (1 - m * .35));
    this.cuerpo.rotation.set(C.rx * q + g * .115 * (1 - m * .55) - e.vy * .75 - e.bajada * .62 + giro * .52 + golpea * .06, C.ry * q - e.vx * 1.1 + giro * .30, C.rz * q - e.vx * .8 + giro * -.52 + cos * b * 1.5, 'YXZ');
    const fu = Math.max(0, 1 - this.tFuego / .045); this.U.uFogon.value = fu; this.fogon.visible = fu > 0; this.grupo.matrix.copy(cam.matrixWorld); this.grupo.updateMatrixWorld(true); this.U.uFocoArma.value.set(0, 0, -.29).applyMatrix4(this.cuerpo.matrixWorld);
    this.proy.aspect = cam.aspect; this.proy.fov = C.fov - (C.fov - 41) * m; this.proy.updateProjectionMatrix();
    const o = this.centro.set(0, -.05, -.2).applyMatrix4(this.cuerpo.matrixWorld); this.p.luzEn(o, this.th, this.tc, .85); const qs = dt <= 0 || this.nuevo ? 1 : 1 - Math.exp(-10 * dt); this.nuevo = false; for (let i = 0; i < 27; i++) this.sh[i] += (this.th[i] - this.sh[i]) * qs; this.clave.color.lerp(this.tc.color, qs); this.clave.dir.lerp(this.tc.dir, qs).normalize(); for (let i = 0; i < 9; i++) this.U.uSH.value[i].fromArray(this.sh, i * 3); this.U.uClaveD.value.copy(this.clave.dir); this.U.uClaveC.value.copy(this.clave.color); const luz = this.sh[1] + this.clave.color.y * .35; this.U.uRelleno.value = .24 + .14 * Math.min(1, luz) + .34 * Math.max(0, 1 - luz / .6); this.U.uRelD.value.set(-.40, .74, .54).transformDirection(cam.matrixWorld);
  }
  /** Las mallas cuelgan de la escena del motor y se liberan con ella; aquí, solo lo propio de la sombra. */
  liberar() { this.rtS.depthTexture?.dispose(); this.rtS.dispose(); this.matS.dispose(); }
  /** Sombra que el arma y las manos se hacen a sí mismas, vista desde el foco principal. */
  sombras() {
    const R = this.p.motor.render, C = this.camS, c = this.centro.set(0, -.05, .0).applyMatrix4(this.cuerpo.matrixWorld), d = this.clave.dir; C.position.copy(c).addScaledVector(d, .7); C.up.set(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0); C.lookAt(c); C.updateMatrixWorld(); this.U.uSomM.value.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse);
    const padre = this.grupo.parent; this.esS.overrideMaterial = this.matS; this.esS.add(this.grupo); const f = this.fogon.visible; this.fogon.visible = false; R.setRenderTarget(this.rtS); R.autoClear = false; R.clear(true, true, false); R.render(this.esS, C); this.fogon.visible = f; padre?.add(this.grupo);
  }
}
