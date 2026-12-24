import * as THREE from 'three';
import { FRAG_BARATO, FRAG_FIJO, FRAG_LUZ, VERT_FIJO, VERT_LUZ, VERT_PLENO, COMUN } from './glsl';

const u = <T>(value: T) => ({ value });
type Uniformes = Record<string, { value: any }>;
export interface Opciones { reflejo: boolean; resplandor: boolean; msaa: number; escala: number }

export interface Foco { p: THREE.Vector3; c: THREE.Vector3; g: number; w: number; sala: ReturnType<typeof uniSala>; r: number }
/** Uniformes propios de una sala. Los objetos que se mueven tienen un juego propio que copia el de la sala donde están. */
export const uniSala = () => ({
  uGrupo: u(new THREE.Vector4(1, 1, 1, 0)), uTinte: u(new THREE.Vector3(.838, 1, .892)), uCajaA: u(new THREE.Vector3(-1, 0, -1)), uCajaB: u(new THREE.Vector3(1, 3, 1)), uSonda: u(new THREE.Vector3()), uSondaD: u(new THREE.Vector3(1, 0, 0)), uSondaN: u(new THREE.Vector2(1, 0)),
  tR1: u(null as THREE.Texture | null), tR2: u(null as THREE.Texture | null), uBaliza: u([0, 1].map(() => new THREE.Vector3(1e3, 0, 1e3))), uLin: u([0, 1].map(() => new THREE.Vector4())), uLinD: u([0, 1].map(() => new THREE.Vector4(0, 0, -1, .8))), uDes: u(new THREE.Vector4()),
});
export type UniSala = ReturnType<typeof uniSala>;
export function copiaSala(a: UniSala, b: UniSala) {
  a.uGrupo.value.copy(b.uGrupo.value); a.uTinte.value.copy(b.uTinte.value); a.uCajaA.value.copy(b.uCajaA.value); a.uCajaB.value.copy(b.uCajaB.value); a.uSonda.value.copy(b.uSonda.value); a.uSondaD.value.copy(b.uSondaD.value); a.uSondaN.value.copy(b.uSondaN.value); a.tR1.value = b.tR1.value; a.tR2.value = b.tR2.value; a.uDes.value.copy(b.uDes.value);
  for (let i = 0; i < 2; i++) { a.uBaliza.value[i].copy(b.uBaliza.value[i]); a.uLin.value[i].copy(b.uLin.value[i]); a.uLinD.value[i].copy(b.uLinD.value[i]); }
}

/** En los bordes suavizados la GPU puede calcular el color fuera del triángulo y leer otra parte de la textura (puntos de colores); `centroid` la obliga a quedarse dentro. */
let centroide = true;
const dentro = (s: string, v: 'in' | 'out') => !centroide ? s : s.replace(new RegExp(`(^|[;}\\n]\\s*)${v} (?=(?:vec[234]|float) )`, 'g'), `$1centroid ${v} `);
/** Compila un programa mínimo: si algún controlador rechaza `centroid`, el juego sigue sin él en vez de quedarse sin imagen. */
const admiteCentroide = (gl: WebGL2RenderingContext) => {
  const p = gl.createProgram()!, s = (t: number, c: string) => { const h = gl.createShader(t)!; gl.shaderSource(h, '#version 300 es\nprecision highp float; ' + c); gl.compileShader(h); gl.attachShader(p, h); gl.deleteShader(h); };
  s(gl.VERTEX_SHADER, 'in vec2 a; centroid out vec2 v; void main() { v = a; gl_Position = vec4(a, 0., 1.); }'); s(gl.FRAGMENT_SHADER, 'centroid in vec2 v; out vec4 o; void main() { o = vec4(v, 0., 1.); }');
  gl.linkProgram(p); const ok = !!gl.getProgramParameter(p, gl.LINK_STATUS); gl.deleteProgram(p); return ok;
};
const SUELOS = new Set(['piso', 'baldosa', 'tablas', 'patio', 'losa']), CROMO = new Set(['acero', 'franjas', 'objetos', 'enseres', 'equipos']);
/** Fuerza del relieve, repetición del microrrelieve y fuerza de este, por material. */
const DETALLE: Record<string, number[]> = { pared: [1, 17, .5], piso: [1, 15, .45], techo: [1, 9, .5], metal: [1, 7, .22], acero: [1, 4, .2], franjas: [1, 4, .15], baldosa: [1, 10, .30], azulejo: [1, 4, .12], corrugado: [1, 17, .2], tablas: [1, 11, .35], patio: [1, 14, .5], losa: [1, 4, .1], esmalte: [1, 6, .06], concreto: [1, 13, .35], letreros: [0, 1, 0], letrerosB: [0, 1, 0] };
/** Canal de dibujo: reflejo del piso, escena con MSAA, resplandor y acabado de cine. */
export class Motor {
  readonly escena = new THREE.Scene(); readonly espejo = new THREE.Scene();
  /** Uniformes globales, más los de sala que usan los objetos sueltos (efectos): siguen a la sala de la cámara. */
  readonly sala = uniSala();
  readonly U = {
    uVP: u(new THREE.Matrix4()), uT: u(0), uExpo: u(1.65), uOjo: u(new THREE.Vector3()), uMia: u(new THREE.Vector4()), uMiaD: u(new THREE.Vector3(0, 0, -1)), uFoco: u([0, 1, 2, 3].map(() => new THREE.Vector4(0, 99, 0, 1))), uFocoC: u([0, 1, 2, 3].map(() => new THREE.Vector3())),
    uNiebla: u(new THREE.Vector4(.026, .0036, .7, .062)), uAire: u(new THREE.Vector3(.030, .036, .034)), uReja: u(new THREE.Vector4(1e4, 1e4, 1e4, 1e4)),
    uRes: u(new THREE.Vector4()), tPl0: u(null as THREE.Texture | null), tPl1: u(null as THREE.Texture | null), tPl2: u(null as THREE.Texture | null), uBulto: u(Array.from({ length: 10 }, () => new THREE.Vector4())), uNBulto: u(0),
  };
  op: Opciones = { reflejo: true, resplandor: true, msaa: 4, escala: 1.5 };
  readonly acabado: THREE.RawShaderMaterial;
  private rt!: Record<'p' | 'r' | 'r1' | 'r2' | 'b0' | 'b1' | 'b2' | 'b3', THREE.WebGLRenderTarget>; private W = 0; private H = 0; private w = 0;
  private camR = new THREE.PerspectiveCamera(); private vuelta = new THREE.Matrix4().makeScale(1, -1, 1); private camP = new THREE.OrthographicCamera(); private pleno: THREE.Mesh; private esPleno = new THREE.Scene(); private mats: Record<string, THREE.RawShaderMaterial> = {};
  /** Luces que se ven en el aire húmedo. El nivel actualiza la lista y su peso (0 si la tapa un muro). */
  focos: Foco[] = [];

  constructor(readonly render: THREE.WebGLRenderer) {
    centroide = admiteCentroide(render.getContext() as WebGL2RenderingContext);
    this.camR.matrixAutoUpdate = this.camR.matrixWorldAutoUpdate = false; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.pleno = new THREE.Mesh(g); this.pleno.frustumCulled = false; this.esPleno.add(this.pleno);
    // Triángulo vacío que se dibuja al final: marca el momento justo, antes de que three reúna las muestras, para descartar la profundidad
    const cierre = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float; in vec3 position; void main() { gl_Position = vec4(position, 1.); }', fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(0.); }', transparent: true, depthTest: false, depthWrite: false, colorWrite: false }));
    cierre.frustumCulled = false; cierre.renderOrder = 1e6; cierre.onAfterRender = () => this.olvida(); this.escena.add(cierre);
    const paso = (frag: string, uni: Uniformes = {}, extra: Partial<THREE.ShaderMaterialParameters> = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT_PLENO, fragmentShader: 'precision highp float; in vec2 u; out vec4 o;\n' + frag, uniforms: { t: u(null), uE: u(new THREE.Vector4()), ...uni }, depthTest: false, depthWrite: false, ...extra });
    // uE: escala activa de la textura (xy) y tamaño de un texel (zw). lee() evita salir de la zona dibujada
    const LEE = 'uniform sampler2D t; uniform vec4 uE; vec4 lee(vec2 p) { return texture(t, clamp(p, uE.zw * .5, uE.xy - uE.zw * .5)); }\n';
    const DEC = 'vec3 dec(vec3 c) { c *= c; return c / (1.004 - c); } vec3 cod(vec3 x) { return sqrt(x / (x + 1.)); }\n';
    this.mats.reflejo = paso(LEE + DEC + 'uniform vec2 uS; void main() { vec3 s = vec3(0.); float w = 0., a = 0.; vec2 p = u * uE.xy; for (int i = -4; i <= 4; i++) for (int j = -1; j <= 1; j++) { float k = exp(-float(i * i) * .11 - float(j * j) * .7); vec4 c = lee(p + vec2(float(j) * uS.x, float(i) * uS.y) * uE.zw); s += dec(c.rgb) * k; a += c.a * k; w += k; } o = vec4(cod(s / w), a / w); }', { uS: u(new THREE.Vector2(1.6, 2)) });
    this.mats.brillo = paso(LEE + 'void main() { vec2 p = u * uE.xy; vec4 s = vec4(0.); for (int i = 0; i < 4; i++) { vec4 c = lee(p + (vec2(i & 1, i >> 1) * 2. - 1.) * uE.zw); s.rgb += c.rgb * c.a; } o = s * .25; }');
    this.mats.baja = paso(LEE + 'void main() { vec2 p = u * uE.xy, e = uE.zw; o = (lee(p) * 4. + lee(p + e) + lee(p - e) + lee(p + vec2(e.x, -e.y)) + lee(p - vec2(e.x, -e.y))) * .125; }');
    this.mats.sube = paso(LEE + 'uniform float uK; void main() { vec2 p = u * uE.xy, e = uE.zw * .5; vec4 s = lee(p + vec2(-2. * e.x, 0.)) + lee(p + vec2(2. * e.x, 0.)) + lee(p + vec2(0., 2. * e.y)) + lee(p - vec2(0., 2. * e.y)) + (lee(p + e) + lee(p - e) + lee(p + vec2(e.x, -e.y)) + lee(p - vec2(e.x, -e.y))) * 2.; o = s * uK / 12.; }', { uK: u(1) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.acabado = this.mats.final = paso(LEE + `uniform sampler2D tB; uniform vec4 uF; uniform vec2 uB; uniform vec3 uTinte; uniform vec2 uLado, uVis;   // uVis: visor puesto y radio del círculo, en alturas de pantalla. uF: tiempo, nitidez, resplandor, daño
      float az(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec2 zv = (u - .5) * vec2(uLado.x / uLado.y, 1.); float rv = uVis.x > 0. ? length(zv) / uVis.y : 0., qv = smoothstep(.5, 1., rv); vec2 p = ((u - .5) * (1. - .045 * qv * qv) + .5) * uE.xy, e = uE.zw; vec3 c = lee(p).rgb, a = lee(p + vec2(e.x, 0.)).rgb, b = lee(p - vec2(e.x, 0.)).rgb, d = lee(p + vec2(0., e.y)).rgb, f = lee(p - vec2(0., e.y)).rgb;
        vec3 mn = min(c, min(min(a, b), min(d, f))), mx = max(c, max(max(a, b), max(d, f))), w = -sqrt(clamp(min(mn, 1. - mx) / max(mx, 1e-3), 0., 1.)) * uF.y; c = clamp((c + (a + b + d + f) * w) / (1. + 4. * w), 0., 1.);
        c = 1. - (1. - c) * (1. - texture(tB, min(u * uB, uB - .001)).rgb * uF.z);
        // Color de cine: sombras frías, luces apenas cálidas, viñeta y grano
        float l = dot(c, vec3(.2126, .7152, .0722)); c += (vec3(-.012, .004, .010) * (1. - l) * smoothstep(0., .18, l) + vec3(.022, .008, -.020) * smoothstep(.45, 1., l)); c = mix(vec3(l), c, 1.04) * uTinte;
        vec2 q = (u - .5) * vec2(uLado.x / uLado.y, 1.); float v = 1. - smoothstep(.35, 1.25, length(q)) * .42; c *= v; c = mix(c, c * vec3(.62, .10, .07) + vec3(.10, 0., 0.) * (1. - v), uF.w * smoothstep(.2, 1.1, length(q)));
        float g = az(gl_FragCoord.xy + fract(uF.x * 7.13) * 311.) + az(gl_FragCoord.yx * 1.7 + fract(uF.x * 5.37) * 173.) - 1.; c += g * mix(.012, .022, smoothstep(0., .25, l)) * (1. - l * .6); if (uVis.x > 0.) { c *= (1. - smoothstep(.955, 1., rv)) * (1. - .5 * qv); c += vec3(.030, .034, .038) * smoothstep(1.004, 1.012, rv) * (1. - smoothstep(1.02, 1.07, rv)) * (.35 + .65 * max(0., dot(normalize(zv + 1e-4), vec2(-.45, .89)))); } o = vec4(c, 1.);
      }`, { tB: u(null), uF: u(new THREE.Vector4(0, .10, .9, 0)), uB: u(new THREE.Vector2(1, 1)), uTinte: u(new THREE.Vector3(1, 1, 1)), uLado: u(new THREE.Vector2(1, 1)), uVis: u(new THREE.Vector2()) });
  }
  /** Radio del círculo del visor, en alturas de pantalla: el dibujo de la retícula usa el mismo. */
  static readonly RADIO = .47;
  /** `k` va de 0 (sin visor) a 1. El ojo se acerca y la imagen se cierra; a la mitad, ya ampliada, se vuelve a abrir. */
  visor(k: number) { this.acabado.uniforms.uVis.value.set(+(k > .001), k < .5 ? 1.5 - 2.9 * k : .05 + (Motor.RADIO - .05) * (k * 2 - 1) ** .6); }

  /** Material de una superficie fija. `mapa` indica luz por lightmap; si no, luz por vértice. `tex` trae las texturas del material y los lightmaps del bloque. */
  material(tipo: string, mapa: boolean, tex: Record<string, THREE.Texture>, sala: UniSala, espejo = false, exterior = false, corte = false): THREE.RawShaderMaterial {
    const luzPropia = tipo === 'emisivo' || tipo.startsWith('letreroLuz'), liso = tipo === 'liso', D: Record<string, string> = {}; const uni: Uniformes = { ...this.U, ...sala }, rot = tipo.startsWith('letrero') ? tipo.endsWith('B') ? 'letrerosB' : 'letreros' : tipo === 'madera' ? 'tablas' : tipo;
    if (mapa) { D.MAPA = ''; uni.tLA = u(tex.luzA); uni.tLB = u(tex.luzB); uni.tLC = u(tex.luzC); } if (liso) D.LISO = ''; if (SUELOS.has(tipo)) D.PISO = ''; if (tipo === 'metal' || tipo === 'corrugado') D.METAL = ''; if (tipo === rot && rot.startsWith('letreros')) D.CALCO = ''; if (CROMO.has(tipo)) D.CROMO = ''; if (tipo.startsWith('letreroLuz')) D.LETRERO = ''; if (exterior) D.EXTERIOR = ''; if (espejo && corte) D.CORTE = ''; if (espejo) D.BARATO = '';
    if (!liso && tipo !== 'emisivo') { const n = rot; uni.tC = u(tex[n + '_color']); uni.tN = u(tex[n + '_normal'] ?? tex.metal_normal); uni.tO = u(tex[n + '_orm'] ?? tex.metal_orm); uni.tD = u(tex.detalle); uni.uTex = u(new THREE.Vector3(...(DETALLE[n] ?? [1, 1, 0]) as [number, number, number])); }
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: D, uniforms: uni, vertexShader: dentro(luzPropia ? VERT_LUZ : VERT_FIJO, 'out'), fragmentShader: dentro(luzPropia ? FRAG_LUZ : espejo ? FRAG_BARATO : FRAG_FIJO, 'in'), side: espejo ? THREE.BackSide : THREE.FrontSide });
    if (D.CALCO === '' && !espejo) Object.assign(m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    return m;
  }
  /** Material libre que usa los uniformes globales (lluvia, personajes, arma). */
  propio(o: { vert: string; frag: string; uni?: Uniformes; def?: Record<string, string> } & Partial<THREE.ShaderMaterialParameters>) {
    const { vert, frag, uni, def, ...r } = o; return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: dentro(vert, 'out'), fragmentShader: COMUN + dentro(frag, 'in'), uniforms: { ...this.U, ...this.sala, ...uni }, defines: def ?? {}, ...r });
  }

  /** `maxEscala` da el tamaño del lienzo; `techo`, la mayor escala a la que se dibujará: los búferes no reservan más que eso. */
  tamano(w: number, h: number, maxEscala = 2, techo = maxEscala) {
    const W = Math.ceil(w * techo / 8) * 8, H = Math.ceil(h * techo / 8) * 8; this.w = w; this.render.setPixelRatio(1); this.render.setSize(Math.round(w * maxEscala), Math.round(h * maxEscala), false); this.acabado.uniforms.uLado.value.set(w, h);
    if (this.rt && W === this.W && H === this.H && this.rt.p.samples === this.op.msaa) return; this.liberarRT(); this.W = W; this.H = H;
    const rt = (k: number, o: THREE.RenderTargetOptions = {}) => { const t = new THREE.WebGLRenderTarget(Math.ceil(W / k), Math.ceil(H / k), { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, resolveDepthBuffer: false, ...o }); return t; };
    this.rt = { p: rt(1, { depthBuffer: true, samples: this.op.msaa }), r: rt(2, { depthBuffer: true }), r1: rt(4), r2: rt(8), b0: rt(4), b1: rt(8), b2: rt(16), b3: rt(32) };
    this.U.tPl0.value = this.rt.r.texture; this.U.tPl1.value = this.rt.r1.texture; this.U.tPl2.value = this.rt.r2.texture; this.U.uRes.value.set(W, H, 1 / W, 1 / H);
  }
  /** Memoria aproximada de los búferes de dibujo, incluidas las muestras de suavizado. */
  get bytes() { if (!this.rt) return 0; let b = this.render.domElement.width * this.render.domElement.height * 8; for (const t of Object.values(this.rt)) b += t.width * t.height * (4 + (t.samples ? t.samples * 8 : t.depthBuffer ? 4 : 0)); return b; }
  liberarRT() { if (this.rt) for (const t of Object.values(this.rt)) t.dispose(); }
  /** Compila todos los sombreadores a la vez y sin congelar la página; el primer cuadro ya los encuentra listos. */
  async compilar(cam: THREE.Camera) {
    const pases = new THREE.Scene(); for (const m of Object.values(this.mats)) pases.add(new THREE.Mesh(this.pleno.geometry, m));
    const R = this.render, l: [THREE.Object3D, THREE.Camera][] = [[this.escena, cam], [this.espejo, cam], [pases, this.camP]];
    if (R.extensions.has('KHR_parallel_shader_compile')) await Promise.all(l.map(([o, c]) => R.compileAsync(o, c))); else for (const [o, c] of l) { R.compile(o, c); await new Promise(r => setTimeout(r)); }
  }
  /** Suelta todo lo que el motor y sus escenas dejaron en la GPU. */
  liberar() {
    this.liberarRT(); this.pleno.geometry.dispose(); for (const m of Object.values(this.mats)) m.dispose();
    for (const e of [this.escena, this.espejo]) e.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }
  // Sin recorte a propósito: en una GPU por mosaicos, borrar el búfer entero evita traer de la memoria la imagen anterior; borrar solo una parte obliga a leerla
  private destino(rt: THREE.WebGLRenderTarget, f: number) { const a = Math.max(2, Math.round(rt.width * f)), b = Math.max(2, Math.round(rt.height * f)); rt.viewport.set(0, 0, a, b); this.render.setRenderTarget(rt); }
  private pase(m: THREE.RawShaderMaterial, src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget | null, f: number) {
    m.uniforms.t.value = src.texture; m.uniforms.uE.value.set(src.viewport.z / src.width, src.viewport.w / src.height, 1 / src.width, 1 / src.height); this.pleno.material = m; if (dst) this.destino(dst, f); else this.render.setRenderTarget(null); this.render.render(this.esPleno, this.camP);
  }
  /** La profundidad solo sirve mientras se dibuja: descartarla ahorra escribirla en memoria en cada cuadro (con suavizado 4×, unos 20 MB). */
  private olvida() { const gl = this.render.getContext() as WebGL2RenderingContext; gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); }
  private orden = [0, 0, 0, 0, 0].map(() => ({ w: 0, i: -1 }));
  /** Elige los cuatro focos que más iluminan el aire cercano. Se resta el quinto para que ninguno aparezca de golpe. */
  private aire(cam: THREE.Camera) {
    const U = this.U, o = U.uOjo.value, e = cam.matrixWorld.elements, L = this.orden, F = this.focos; for (const x of L) { x.w = 0; x.i = -1; }
    for (let i = 0; i < F.length; i++) {
      const f = F[i]; if (f.w <= 0) continue; const dx = f.p.x - o.x, dy = f.p.y - o.y, dz = f.p.z - o.z, d = Math.hypot(dx, dy, dz), at = -(dx * e[8] + dy * e[9] + dz * e[10]), G = f.sala.uGrupo.value, k = f.g === 0 ? G.x : f.g === 1 ? G.y : f.g === 2 ? G.z : G.w;
      const v = Math.max(f.c.x, f.c.y, f.c.z) * k * f.w * Math.max(0, 1 - d / f.r) ** 2 * Math.min(1, Math.max(0, (at + 3) / 3)); if (v <= L[4].w) continue; L[4].w = v; L[4].i = i; for (let j = 4; j > 0 && L[j].w > L[j - 1].w; j--) { const a = L[j]; L[j] = L[j - 1]; L[j - 1] = a; }
    }
    for (let j = 0; j < 4; j++) {
      const x = L[j]; if (x.i < 0) { U.uFocoC.value[j].set(0, 0, 0); U.uFoco.value[j].set(0, 99, 0, 1); continue; } const f = F[x.i], w = Math.max(f.c.x, f.c.y, f.c.z); U.uFoco.value[j].set(f.p.x, f.p.y - .05, f.p.z, f.g === 0 && f.c.y > 1 ? .10 : .02);
      const c = Math.min(1, Math.max(0, (f.p.distanceTo(o) - .9) / 2.3)); U.uFocoC.value[j].copy(f.c).multiplyScalar((x.w - L[4].w) / w * (.35 + .65 * c * c * (3 - 2 * c)));   // bajo la lámpara el velo se aligera para no aplanar la imagen
    }
  }
  dibujar(cam: THREE.PerspectiveCamera) {
    const R = this.render, U = this.U, op = this.op, rt = this.rt, f = Math.min(1, op.escala * this.w / this.W); cam.updateMatrixWorld(); U.uOjo.value.setFromMatrixPosition(cam.matrixWorld); U.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.aire(cam); R.autoClear = false;
    // El piso solo se ve si el borde inferior de la imagen mira hacia abajo
    const verPiso = op.reflejo && cam.rotation.x - cam.fov * Math.PI / 360 < -.01;
    if (verPiso) {
      const E = this.vuelta; this.camR.matrixWorldInverse.multiplyMatrices(cam.matrixWorldInverse, E); this.camR.matrixWorld.multiplyMatrices(E, cam.matrixWorld); this.camR.projectionMatrix.copy(cam.projectionMatrix); this.camR.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
      this.destino(rt.r, f); R.setClearColor(0, 0); R.clear(); R.render(this.espejo, this.camR); this.olvida(); this.mats.reflejo.uniforms.uS.value.set(1.3, 2.2); this.pase(this.mats.reflejo, rt.r, rt.r1, f); this.mats.reflejo.uniforms.uS.value.set(1.6, 3.4); this.pase(this.mats.reflejo, rt.r1, rt.r2, f);
    } else if (!op.reflejo) { this.destino(rt.r2, f); R.setClearColor(0x40484a, 0); R.clear(); this.destino(rt.r1, f); R.clear(); this.destino(rt.r, f); R.clear(); }
    this.destino(rt.p, f); R.setClearColor(0x020304, 0); R.clear(); R.render(this.escena, cam);
    if (op.resplandor) { const m = this.mats; this.pase(m.brillo, rt.p, rt.b0, f); this.pase(m.baja, rt.b0, rt.b1, f); this.pase(m.baja, rt.b1, rt.b2, f); this.pase(m.baja, rt.b2, rt.b3, f); m.sube.uniforms.uK.value = 1.1; this.pase(m.sube, rt.b3, rt.b2, f); this.pase(m.sube, rt.b2, rt.b1, f); m.sube.uniforms.uK.value = .9; this.pase(m.sube, rt.b1, rt.b0, f); }
    const F = this.acabado.uniforms; F.tB.value = rt.b0.texture; F.uB.value.set(rt.b0.viewport.z / rt.b0.width, rt.b0.viewport.w / rt.b0.height); F.uF.value.x = U.uT.value % 97; F.uF.value.z = op.resplandor ? .85 : 0; this.pase(this.acabado, rt.p, null, 1);
  }
}
