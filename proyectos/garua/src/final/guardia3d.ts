import * as THREE from 'three';
import type { Lote } from './recursos';
import type { Nivel3D, Clave, Sala } from './nivel3d';
import { copiaSala, uniSala, type Motor } from './motor';

const u = <T>(value: T) => ({ value }), NH = 22;
const LOMO1 = 2, LOMO2 = 3, CUELLO = 4, CABEZA = 5, MANO = 13, PANT_I = 15, PIE_I = 16, PANT_D = 19, PIE_D = 20, PUNTA_I = 17, PUNTA_D = 21;
interface Clip { n: number; fps: number; vel: number; ini: number }
interface Datos { escala: number; centro: number[]; niveles: number[]; padre: number[]; bindR: number[]; bindP: number[]; off: number[]; clips: Record<string, Clip>; arma: { q: number[]; p: number[] }; partes: Record<string, [number, number]> }

const PIEL = /* glsl */`
uniform vec4 uH[66]; uniform vec4 uCaja; in vec4 position, tangent, pesos, huesos; in vec3 normal; in vec2 uv;
void piel(out vec3 P, out vec3 N, out vec3 T) {
  vec4 a = vec4(0.), b = vec4(0.), c = vec4(0.); ivec4 h = ivec4(huesos + .5) * 3;
  for (int i = 0; i < 4; i++) { float w = pesos[i]; if (w <= 0.) continue; a += uH[h[i]] * w; b += uH[h[i] + 1] * w; c += uH[h[i] + 2] * w; }
  vec4 p = vec4(position.xyz * uCaja.w + uCaja.xyz, 1.); P = vec3(dot(a, p), dot(b, p), dot(c, p)); N = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal)); T = vec3(dot(a.xyz, tangent.xyz), dot(b.xyz, tangent.xyz), dot(c.xyz, tangent.xyz));
}`;
const VERT = /* glsl */`
precision highp float; uniform mat4 viewMatrix, projectionMatrix; ${PIEL}
out vec3 vP, vN; out vec4 vT; out vec2 vU;
void main() { vec3 t; piel(vP, vN, t); vT = vec4(t, tangent.w); vU = uv; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
// Dos juegos de armónicos, a la altura del pecho y de las rodillas, para que la luz caiga hacia los pies como en el pasillo
const LUZ = /* glsl */`
uniform vec3 uSA[9], uSB[9]; uniform vec4 uClaveP; uniform vec3 uClaveC; uniform float uBase;
vec3 sh(vec3 n, vec3 P) { float k = clamp((P.y - uBase - .45) / .95, 0., 1.); vec3 s = vec3(0.); float y[9] = float[9](1., n.y, n.z, n.x, n.x * n.y, n.y * n.z, 3. * n.z * n.z - 1., n.x * n.z, n.x * n.x - n.y * n.y); for (int i = 0; i < 9; i++) s += mix(uSB[i], uSA[i], k) * y[i]; return max(s, vec3(0.)); }`;
const FRAG = /* glsl */`
${LUZ}
in vec3 vP, vN; in vec4 vT; in vec2 vU; out vec4 o; uniform sampler2D tC, tN, tO, tTela;
void main() {
  vec3 V = uOjo - vP; float dist = length(V); V /= dist; vec3 G = normalize(vN), T = normalize(vT.xyz - G * dot(vT.xyz, G)), B = cross(G, T) * sign(vT.w);
  vec3 alb = texture(tC, vU).rgb, q = texture(tO, vU).rgb; vec2 nx = texture(tN, vU).ga * 2. - 1.; float ao = q.r, rug = q.g, met = q.b, tela = smoothstep(.70, .84, rug), cerca = tela * (1. - smoothstep(1.3, 3.2, dist));
  // El cuero y el metal son casi grises: ahí se descarta el matiz, donde la compresión deja vetas violetas
  float cx = max(alb.r, max(alb.g, alb.b)); alb = mix(luma(alb) * vec3(.94, 1.01, 1.07), alb, smoothstep(.21, .28, (cx - min(alb.r, min(alb.g, alb.b))) / max(cx, 1e-4)));
  // Por las rendijas entre piezas se ve el interior de la malla: se pinta casi negro para que no asome la niebla de atrás
  if (!gl_FrontFacing) { o = salida(alb * sh(-G, vP) * .03, vP); return; }
  if (cerca > 0.) { vec4 d = texture(tTela, vU * vec2(150., 75.)) - .5; nx += d.rg * cerca * .8; alb *= 1. + d.b * cerca * 1.5; }
  vec3 N = normalize(T * nx.x + B * nx.y + G * sqrt(max(1. - dot(nx, nx), .03)));
  // La garúa deja húmedos hombros y casco
  float moja = smoothstep(.35, .95, G.y) * .55; rug = mix(rug, .30, moja); alb *= 1. - moja * .3;
  vec3 L = uClaveP.xyz - vP; float d2 = dot(L, L); L *= inversesqrt(d2); float nl = max(dot(N, L), 0.) * smoothstep(-.08, .25, dot(G, L)); vec3 K = uClaveC * min(uClaveP.w / d2, 2.6) * mix(1., ao, .55), S = sh(N, vP) * mix(ao * ao, ao, .5), E = S + K * nl;
  float nv = clamp(dot(N, V), .03, 1.); vec3 f0 = mix(vec3(.04), alb, met); vec2 ab = brdf(rug, nv); float so = clamp(pow(nv + ao, exp2(-16. * rug - 1.)) - 1. + ao, 0., 1.);
  vec3 R = reflect(-V, N); R = mix(R, N, rug * rug * .5); vec3 col = alb * (1. - met) * E * .31830989 + reflejo(vP, R, rug) * (f0 * ab.x + ab.y) * so * (1. - .45 * tela);
  float a = max(rug * rug, .03), nh = max(dot(N, normalize(L + V)), 0.), k = nh * nh * (a * a - 1.) + 1.; col += K * nl * f0 * min(a * a / (3.14159 * k * k), 40.) * .25 * so;
  col += tela * pow(1. - nv, 3.5) * E * alb * 1.2; if (uLin[0].w + uLin[1].w + uDes.w + uMia.w > 0.) col += moviles(vP, N, V, alb * (1. - met) * ao, f0 * ao, rug);
  o = salida(col, vP);
}`;
const FRAG_ESPEJO = /* glsl */`
${LUZ}
in vec3 vP, vN; in vec4 vT; in vec2 vU; out vec4 o; uniform sampler2D tC;
void main() { vec3 N = normalize(vN), L = uClaveP.xyz - vP; float d2 = dot(L, L); vec3 a = texture(tC, vU).rgb, E = sh(N, vP) + uClaveC * min(uClaveP.w / d2, 2.6) * max(dot(N, L) * inversesqrt(d2), 0.); o = vec4(cod(a * E * .32), clamp(vP.y / 3., 0., 1.)); }`;
// Visor de policarbonato: casi todo reflejo, con rayas finas que se encienden a contraluz
const FRAG_VISOR = /* glsl */`
${LUZ}
in vec3 vP, vN; in vec4 vT; in vec2 vU; out vec4 o; uniform sampler2D tC, tO;
void main() {
  vec3 V = normalize(uOjo - vP), N = normalize(vN); if (!gl_FrontFacing) N = -N; float nv = clamp(dot(N, V), .03, 1.), rug = texture(tO, vU).g; vec3 s = texture(tC, vU).rgb; float F = .045 + .955 * pow(1. - nv, 5.);
  vec3 L = uClaveP.xyz - vP; float d2 = dot(L, L); L *= inversesqrt(d2); float nh = max(dot(N, normalize(L + V)), 0.), a = .06, k = nh * nh * (a * a - 1.) + 1.;
  vec3 col = reflejo(vP, reflect(-V, N), rug * .6) * F * 1.25 + s * sh(N, vP) * .25 + uClaveC * min(uClaveP.w / d2, 2.6) * max(dot(N, L), 0.) * .045 * min(a * a / (3.14159 * k * k), 40.) * .25;
  if (uLin[0].w + uLin[1].w + uDes.w + uMia.w > 0.) col += min(moviles(vP, N, V, s * .4, vec3(.05), .12), vec3(.22));   // su propia linterna está a un palmo: sin tope, el canto del visor sería una línea blanca
  // La niebla que hay delante tapa el visor igual que al resto del casco
  float n = luma(niebla(vec3(0.), vP)) * uExpo, k2 = .06 / (.06 + n); o = vec4(tono(col * uExpo), .30 + F * .6 + s.r * .5) * k2;
}`;

/** Datos compartidos por todos los guardias: malla, texturas y clips. */
export class ModeloGuardia {
  readonly d: Datos; readonly clips: Int16Array; private at: Record<string, THREE.BufferAttribute> = {}; private idx: THREE.BufferAttribute; readonly rangos: [number, number][] = [];
  static async cargar(p: Nivel3D, c: Lote) {
    const L = ['guardia_color', 'guardia_normal', 'guardia_orm'], [b, tela, ...t] = await Promise.all([c.binario('guardia/guardia.bin'), c.textura('arma/tela.ktx2', { aniso: 4 }), ...L.map(n => c.textura(`guardia/${n}.ktx2`, { aniso: 4 }))]); return new ModeloGuardia(p, b as Uint8Array, [...t, tela] as THREE.Texture[]);
  }
  constructor(readonly p: Nivel3D, b: Uint8Array, readonly tex: THREE.Texture[]) {
    const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true); this.d = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); const P = (k: string) => { const [o, l] = this.d.partes[k]; return b.slice(4 + n + o, 4 + n + o + l).buffer; }, A = (k: string, a: THREE.TypedArray, i: number, norm: boolean) => { this.at[k] = new THREE.BufferAttribute(a, i, norm); };
    A('position', new Int16Array(P('pos')), 4, true); A('normal', new Int8Array(P('normal')), 4, true); A('tangent', new Int8Array(P('tangente')), 4, true); A('uv', new Uint16Array(P('uv')), 2, true); A('huesos', new Uint8Array(P('huesos')), 4, false); A('pesos', new Uint8Array(P('pesos')), 4, true); this.idx = new THREE.BufferAttribute(new Uint16Array(P('indices')), 1); this.clips = new Int16Array(P('clips'));
    let o = 0; for (const k of this.d.niveles) { this.rangos.push([o, k]); o += k; }
  }
  geometria(nivel: number) { const g = new THREE.BufferGeometry(); for (const k in this.at) g.setAttribute(k, this.at[k]); g.setIndex(this.idx); g.setDrawRange(...this.rangos[nivel]); return g; }
}

/** Lo que el modelo necesita saber del guardia. La lógica no conoce el modelo. */
export interface EstadoGuardia { p: { x: number; y: number; z: number }; dir: number; vel: number; estado: string; alerta: boolean; agachado: number; quieto: number; tiros: number; golpes: number; golpeDir: number; foco: { x: number; y: number; z: number } | null }
interface Capa { c: Clip; nombre: string; t: number; w: number; fundido: number; ciclo: boolean }

const mul = (a: Float32Array, i: number, b: Float32Array, j: number, o: Float32Array, k: number) => { const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; o[k] = aw * bx + ax * bw + ay * bz - az * by; o[k + 1] = aw * by - ax * bz + ay * bw + az * bx; o[k + 2] = aw * bz + ax * by - ay * bx + az * bw; o[k + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const gira = (q: Float32Array, i: number, x: number, y: number, z: number, o: Float32Array, k: number) => { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[k] = x + w * tx + b * tz - c * ty; o[k + 1] = y + w * ty + c * tx - a * tz; o[k + 2] = z + w * tz + a * ty - b * tx; };
const dif = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), lim = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export class Guardia3D {
  readonly grupo = new THREE.Group(); readonly boca = new THREE.Vector3(); readonly bocaD = new THREE.Vector3(); readonly lampara = new THREE.Vector3(); readonly lamparaD = new THREE.Vector3(); readonly centro = new THREE.Vector3(); visible = true; linterna = 1; nivel = -1;
  /** Sala donde está y copia de sus uniformes: el modelo toma reflejos y luces de ahí. */
  sala: Sala | null = null; private S = uniSala(); private ta = new Float32Array(27); private tb = new Float32Array(27); private tc: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() }; private nuevo = true;
  private M: Motor; private H = new Float32Array(NH * 12); private q = new Float32Array(NH * 4); private q2 = new Float32Array(NH * 4); private W = new Float32Array(NH * 4); private X = new Float32Array(NH * 3); private pv = new Float32Array(3); private pv2 = new Float32Array(3); private capas: Capa[] = [];
  private U = { uH: u(this.H), uCaja: u(new THREE.Vector4()), uSA: u(Array.from({ length: 9 }, () => new THREE.Vector3())), uSB: u(Array.from({ length: 9 }, () => new THREE.Vector3())), uClaveP: u(new THREE.Vector4()), uClaveC: u(new THREE.Vector3()), uBase: u(0) };
  private cuerpo: THREE.Mesh; private visor: THREE.Mesh; private reflejo: THREE.Mesh; private brillo: THREE.Mesh; private brilloR: THREE.Mesh; private haz: THREE.Mesh; private fogon: THREE.Mesh; private uB = { uLP: u(new THREE.Vector3()), uLK: u(new THREE.Vector2()) }; private uZ = { uZP: u(new THREE.Vector3()), uZD: u(new THREE.Vector3()), uZK: u(0) }; private uF = { uFP: u(new THREE.Vector3()), uFK: u(0), uGiro: u(0) };
  private sa = new Float32Array(27); private sb = new Float32Array(27); private clave: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() }; private clave2: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() };
  private cab = [0, 0]; private pun = 0; private tiros = 0; private golpes = 0; private tFuego = 9; private emp = 0; private vEmp = 0; private tor = 0; private vTor = 0; private pat = 0; private vPat = 0; private giroPrev = 0; private vGiro = 0; private caido = ''; private lomo = new Float32Array(4); private ad = new Float32Array(16); private v = new Float32Array(3);

  constructor(readonly mod: ModeloGuardia) {
    const M = this.M = mod.p.motor, d = mod.d, [tC, tN, tO, tTela] = mod.tex; this.U.uCaja.value.set(d.centro[0], d.centro[1], d.centro[2], d.escala);
    const malla = (n: number, o: Parameters<Motor['propio']>[0], esc: THREE.Object3D, orden: number) => { const m = new THREE.Mesh(mod.geometria(n), M.propio(o)); m.frustumCulled = false; m.renderOrder = orden; esc.add(m); return m; }, uni = { ...this.S, ...this.U, tC: u(tC), tN: u(tN), tO: u(tO), tTela: u(tTela) };
    this.cuerpo = malla(0, { vert: VERT, frag: FRAG, uni, side: THREE.DoubleSide }, this.grupo, -1); this.reflejo = malla(2, { vert: VERT, frag: FRAG_ESPEJO, uni, side: THREE.BackSide }, M.espejo, 0);
    this.visor = malla(3, { vert: VERT, frag: FRAG_VISOR, uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, this.grupo, 5);
    const suma: Partial<THREE.ShaderMaterialParameters> = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }, quad = new THREE.PlaneGeometry(2, 2);
    // Destello de la lámpara: disco siempre de cara a la cámara, más grande cuando el guardia te apunta con la cabeza
    const VB = 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo, uLP; uniform vec2 uLK; in vec3 position; out vec2 q; void main() { q = position.xy; vec3 f = normalize(uOjo - uLP), r = normalize(vec3(f.z, 0., -f.x)); vec3 p = uLP + f * .04 + (r * q.x + cross(f, r) * q.y) * uLK.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }';
    const brillo = (esp: boolean) => { const m = new THREE.Mesh(quad, M.propio({ vert: VB, frag: `in vec2 q; out vec4 o; uniform vec2 uLK; void main() { float r = length(q); if (r > 1.) discard; float n = exp(-r * r * 260.) * 1.9 + exp(-r * 12.) * .38 + (1. - r) * (1. - r) * .06 + exp(-abs(q.y) * 70.) * (1. - abs(q.x)) * .10; vec3 c = vec3(1., .97, .90) * n * uLK.x; o = ${esp ? 'vec4(cod(c * 3.), .5)' : 'vec4(c, clamp(n * uLK.x * .35, 0., 1.))'}; }`, uni: this.uB, ...suma })); m.frustumCulled = false; m.renderOrder = 7; return m; };
    this.brillo = brillo(false); this.brilloR = brillo(true); this.grupo.add(this.brillo); M.espejo.add(this.brilloR);
    // Haz en el aire húmedo: cono con densidad que cae con la distancia y se apaga en los bordes
    const cono = new THREE.CylinderGeometry(1, .02, 1, 28, 6, true).translate(0, .5, 0);
    this.haz = new THREE.Mesh(cono, M.propio({ vert: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uZP, uZD; in vec3 position, normal; out vec3 vP, vN; out float h; void main() { vec3 r = normalize(cross(uZD, vec3(0., 1., .001))), s = cross(r, uZD); float l = position.y * 7.; h = l; vec2 c = position.xz; vP = uZP + uZD * l + (r * c.x + s * c.y) * 7. * .30; vN = normalize(r * normal.x + s * normal.z); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
      frag: 'uniform vec3 uZP, uZD; uniform float uZK; in vec3 vP, vN; in float h; out vec4 o; void main() { vec3 V = normalize(uOjo - vP); vec3 w = normalize(V - uZD * dot(V, uZD)); float e = abs(dot(normalize(vN), w)); e = e * e * e; float n = .8 + .2 * sin(vP.x * 5. + uT * .7) * sin(vP.y * 7. - uT * .5) ; float a = e * n * uZK / (1. + h * h * .9) * smoothstep(7., 3., h) * smoothstep(.0, .25, h) * smoothstep(.15, 1.2, distance(uOjo, vP)); o = vec4(vec3(.95, .97, .92) * a + (ign(gl_FragCoord.xy) - .5) / 255., 0.); }', uni: this.uZ, ...suma })); this.haz.frustumCulled = false; this.haz.renderOrder = 8; this.grupo.add(this.haz);
    this.fogon = new THREE.Mesh(quad, M.propio({ vert: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo, uFP; in vec3 position; out vec2 q; void main() { q = position.xy; vec3 f = normalize(uOjo - uFP), r = normalize(vec3(f.z, 0., -f.x)); gl_Position = projectionMatrix * viewMatrix * vec4(uFP + f * .05 + (r * q.x + cross(f, r) * q.y) * .34, 1.); }', frag: 'uniform float uFK, uGiro; in vec2 q; out vec4 o; void main() { float r = length(q), a = atan(q.y, q.x) + uGiro; if (r > 1.) discard; float k = pow(max(cos(a * 2.5), 0.), 6.) * .8 + pow(max(cos(a * 4. + 1.), 0.), 3.) * .4, f = exp(-r * 6.) * 2.4 + k * exp(-r * 3.6) * (1. - r); o = vec4(vec3(1., .74, .40) * f * uFK, clamp(f * uFK * .5, 0., 1.)); }', uni: this.uF, ...suma })); this.fogon.frustumCulled = false; this.fogon.renderOrder = 9; this.grupo.add(this.fogon); M.escena.add(this.grupo);
  }
  /** Tiempo que pasó sin dibujarse: se recupera de golpe al volver a la vista. */
  pendiente = 0;
  ocultar() { this.grupo.visible = this.reflejo.visible = this.brilloR.visible = false; this.fuego = 0; }
  liberar() { for (const m of [this.cuerpo, this.visor, this.reflejo, this.brillo, this.brilloR, this.haz, this.fogon]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.removeFromParent(); } this.grupo.removeFromParent(); }

  /** Vuelve a la pose inicial, sin fundidos ni restos de la vida anterior. */
  reiniciar(e: EstadoGuardia) { this.capas = []; this.caido = ''; this.tiros = e.tiros; this.golpes = e.golpes; this.emp = this.vEmp = this.tor = this.vTor = this.pat = this.vPat = this.pun = 0; this.cab = [0, 0]; this.linterna = 1; this.giroPrev = e.dir; this.tFuego = 9; this.nuevo = true; }

  private pon(nombre: string, fundido: number, o: { ciclo?: boolean; t?: number } = {}) {
    const a = this.capas[this.capas.length - 1]; if (a?.nombre === nombre) return; const c = this.mod.d.clips[nombre]; let t = o.t ?? 0;
    if (a && a.c.vel > 0 && c.vel > 0) t = (a.t * a.c.fps / a.c.n % 1) * c.n / c.fps;                       // el paso continúa donde iba
    this.capas.push({ c, nombre, t, w: a ? 0 : 1, fundido, ciclo: o.ciclo !== false }); if (this.capas.length > 4) this.capas.splice(0, 1);
  }
  private muestra(l: Capa, q: Float32Array, p: Float32Array) {
    const C = this.mod.clips, c = l.c, A = NH * 4 + 3; let f = l.t * c.fps, a: number, b: number; if (l.ciclo) { f %= c.n; a = Math.floor(f); b = (a + 1) % c.n; } else { f = Math.min(f, c.n - 1); a = Math.floor(f); b = Math.min(a + 1, c.n - 1); } f -= a; const i = (c.ini + a) * A, j = (c.ini + b) * A;
    for (let k = 0; k < NH * 4; k += 4) { const s = C[i + k] * C[j + k] + C[i + k + 1] * C[j + k + 1] + C[i + k + 2] * C[j + k + 2] + C[i + k + 3] * C[j + k + 3] < 0 ? -f : f; for (let m = 0; m < 4; m++) q[k + m] = (C[i + k + m] * (1 - f) + C[j + k + m] * s) / 32767; }
    for (let m = 0; m < 3; m++) p[m] = (C[i + NH * 4 + m] * (1 - f) + C[j + NH * 4 + m] * f) / 1e4;
  }

  /** `libre` devuelve cuánto espacio hay desde el guardia hacia un rumbo, para que el cuerpo no atraviese paredes al caer. */
  actualizar(dt: number, e: EstadoGuardia, cam: THREE.PerspectiveCamera, libre: (rumbo: number) => number) {
    if (dt > .25) { const n = Math.min(12, Math.ceil(dt / .12)); dt = Math.min(dt, 1.4) / n; for (let i = 1; i < n; i++) this.actualizar(dt, e, cam, libre); }
    const d = this.mod.d, v = e.vel; this.vGiro += ((dt > 0 ? Math.abs(dif(e.dir - this.giroPrev)) / dt : 0) - this.vGiro) * Math.min(1, dt * 10); this.giroPrev = e.dir; let dir = e.dir, ritmo = 1;
    if (e.golpes !== this.golpes) { this.golpes = e.golpes; const r = dif(e.golpeDir - e.dir); this.vEmp += Math.cos(r) * 5.5; this.vTor += Math.sin(r) * 6 + (Math.random() - .5) * 3; }
    if (e.tiros !== this.tiros) { this.tiros = e.tiros; this.tFuego = 0; this.vPat += 1.5; this.uF.uGiro.value = Math.random() * 6; } this.tFuego += dt;
    if (e.estado === 'caido') {
      if (!this.caido) { const r = dif(e.golpeDir - e.dir), op = Math.cos(r) > -.2 ? ['cae_atras', 'cae_frente'] : ['cae_frente', 'cae_atras']; this.caido = op.find(() => libre(e.dir + Math.PI) > 2.1) ?? op[0]; let m = -1; this.giroCaida = 0; for (const g of [0, .5, -.5, 1, -1, 1.57, -1.57]) { const s = Math.min(libre(e.dir + Math.PI + g), 2.2) - Math.abs(g) * .15; if (s > m) { m = s; this.giroCaida = g; } } this.tCaida = 0; this.pon(this.caido, .10, { ciclo: false }); }
      this.tCaida += dt; dir += this.giroCaida * lim(this.tCaida / .55, 0, 1); if (this.tCaida > 1.5 && this.linterna > 0) this.linterna = Math.random() < .12 ? .25 : 1; if (this.tCaida > 3.2) this.linterna = Math.max(0, this.linterna - dt * 3);
    } else {
      const giro = v < .35 && this.vGiro > 1.1;
      if (e.agachado > .5) this.pon('rodilla', .22);
      else if (v > .35 || giro) { const n = v > 3.4 ? 'corre' : v > 2.15 ? 'trota' : e.estado === 'patrulla' ? 'camina' : 'avanza'; this.pon(n, .24); ritmo = giro ? .75 : lim(v / d.clips[n].vel, .6, 1.7); }
      else this.pon(e.estado === 'patrulla' ? (e.quieto > .3 ? 'mira' : 'quieto') : e.estado === 'corre_alarma' ? 'quieto' : 'apunta', e.alerta ? .16 : .28);
    }
    // Mezcla de capas: cada una cubre a la anterior mientras entra
    for (const l of this.capas) { l.t += dt * (l.c.vel > 0 ? ritmo : l.nombre === 'mira' ? 1.35 : 1); l.w = Math.min(1, l.w + dt / l.fundido); } while (this.capas.length > 1 && this.capas[1].w >= 1) this.capas.shift();
    this.muestra(this.capas[0], this.q, this.pv); for (let k = 1; k < this.capas.length; k++) { const l = this.capas[k], w = l.w * l.w * (3 - 2 * l.w); this.muestra(l, this.q2, this.pv2); const q = this.q, r = this.q2; for (let i = 0; i < NH * 4; i += 4) { const s = q[i] * r[i] + q[i + 1] * r[i + 1] + q[i + 2] * r[i + 2] + q[i + 3] * r[i + 3] < 0 ? -w : w; let n = 0; for (let m = i; m < i + 4; m++) { q[m] = q[m] * (1 - w) + r[m] * s; n += q[m] * q[m]; } n = 1 / Math.sqrt(n); for (let m = i; m < i + 4; m++) q[m] *= n; } for (let m = 0; m < 3; m++) this.pv[m] += (this.pv2[m] - this.pv[m]) * w; }
    // Resortes: golpe recibido y patada del arma
    const N = Math.max(1, Math.ceil(dt / .008)), h = dt / N; for (let i = 0; i < N; i++) { this.vEmp += (-this.emp * 170 - this.vEmp * 15) * h; this.emp += this.vEmp * h; this.vTor += (-this.tor * 170 - this.vTor * 15) * h; this.tor += this.vTor * h; this.vPat += (-this.pat * 520 - this.vPat * 30) * h; this.pat += this.vPat * h; }
    // Puntería vertical con el tronco y mirada con la cabeza
    let my = 0, mp = 0, pun = 0; if (e.foco && !this.caido) { const dx = e.foco.x - e.p.x, dz = e.foco.z - e.p.z, D = Math.hypot(dx, dz), y0 = e.p.y + 1.42 - e.agachado * .45; my = lim(dif(Math.atan2(-dx, -dz) - e.dir), -1.1, 1.1); mp = lim(Math.atan2(e.foco.y - y0, Math.max(D, .6)), -.6, .5); if (e.alerta && Math.abs(my) < .5) pun = mp; }
    const s = 1 - Math.exp(-9 * dt); this.pun += (pun - this.pun) * s; this.cab[0] += (my - this.cab[0]) * s; this.cab[1] += (mp - this.pun - this.cab[1]) * s; this.arma(dir, e);
    // Nivel de detalle, luz y visibilidad
    const X = this.X, cx = X[0], cy = X[1], cz = X[2], o = cam.position; this.centro.set(cx, cy, cz); const dist = Math.hypot(cx - o.x, cy - o.y, cz - o.z) * cam.fov / 52; this.nivel = dist < (this.nivel === 0 ? 7.5 : 6.5) ? 0 : dist < (this.nivel < 2 ? 19 : 17) ? 1 : 2; this.cuerpo.geometry.setDrawRange(...this.mod.rangos[this.nivel]);
    const P = this.mod.p, pt = this.pt.set(cx, Math.min(Math.max(cy + .42, e.p.y + .4), e.p.y + 2.2), cz), pb = this.pb.set(cx, e.p.y + .45, cz), sala = this.sala = P.luzEn(pt, this.ta, this.tc); P.luzEn(pb, this.tb, this.clave2, 0, sala); this.quitaClave(pb); copiaSala(this.S, sala.U);
    // La luz del lugar llega de a poco: al cruzar una puerta el guardia no cambia de tono de golpe
    const q = this.nuevo || dt <= 0 ? 1 : 1 - Math.exp(-11 * dt), U = this.U, A = this.sa, B = this.sb; this.nuevo = false; for (let i = 0; i < 27; i++) { A[i] += (this.ta[i] - A[i]) * q; B[i] += (this.tb[i] - B[i]) * q; } this.clave.color.lerp(this.tc.color, q); this.clave.pos.lerp(this.tc.pos, q); for (let i = 0; i < 9; i++) { U.uSA.value[i].fromArray(A, i * 3); U.uSB.value[i].fromArray(B, i * 3); }
    U.uClaveP.value.set(this.clave.pos.x, this.clave.pos.y, this.clave.pos.z, Math.max(this.clave.pos.distanceToSquared(pt), .05)); U.uClaveC.value.copy(this.clave.color); U.uBase.value = e.p.y;
    this.efectos(cam);
  }
  private giroCaida = 0; private tCaida = 0; private pt = new THREE.Vector3(); private pb = new THREE.Vector3();
  /** El juego bajo de armónicos incluye el foco principal: se resta para no contarlo dos veces. */
  private quitaClave(p: THREE.Vector3) {
    const c = this.tc, d = new THREE.Vector3().copy(c.pos).sub(p), q = Math.max(d.lengthSq(), .05); d.normalize(); const e = Math.max(new THREE.Vector3().copy(c.pos).distanceToSquared(new THREE.Vector3(p.x, p.y + .97, p.z)), .05) / q, B = this.tb, y = [.282095 * 3.1415927 * .282095, 2.0943951 * .488603 * .488603 * d.y, 2.0943951 * .488603 * .488603 * d.z, 2.0943951 * .488603 * .488603 * d.x, .7853982 * 1.092548 * 1.092548 * d.x * d.y * .8, .7853982 * 1.092548 * 1.092548 * d.y * d.z * .8, .7853982 * .315392 * .315392 * (3 * d.z * d.z - 1) * .8, .7853982 * 1.092548 * 1.092548 * d.x * d.z * .8, .7853982 * .546274 * .546274 * (d.x * d.x - d.y * d.y) * .8];
    for (let i = 0; i < 9; i++) { B[i * 3] -= y[i] * c.color.x * e; B[i * 3 + 1] -= y[i] * c.color.y * e; B[i * 3 + 2] -= y[i] * c.color.z * e; }
  }

  /** Cinemática directa y matrices de piel en coordenadas del mundo. */
  private arma(dir: number, e: EstadoGuardia) {
    const D = this.mod.d, Q = this.q, W = this.W, X = this.X, H = this.H, v = this.v, A = this.ad, cy = Math.cos(dir / 2), sy = Math.sin(dir / 2), rx = Math.cos(dir), rz = -Math.sin(dir); const raiz = this.lomo; raiz[0] = 0; raiz[1] = sy; raiz[2] = 0; raiz[3] = cy;
    // Giro extra por hueso: cabeceo sobre el eje derecho del guardia y torsión sobre la vertical
    const extra = (k: number, cab: number, tor: number) => { const a = Math.sin(cab / 2), b = Math.cos(cab / 2), c = Math.sin(tor / 2), g = Math.cos(tor / 2); A[k] = g * rx * a + c * rz * a; A[k + 1] = c * b; A[k + 2] = g * rz * a - c * rx * a; A[k + 3] = g * b; };
    extra(0, this.pun * .5 + this.emp * .5 + this.pat * .3, this.tor * .5); extra(4, this.pun * .5 + this.emp * .5 + this.pat * .7, this.tor * .5); extra(8, this.cab[1] * .35 - this.emp * .3, this.cab[0] * .4); extra(12, this.cab[1] * .65 - this.emp * .4, this.cab[0] * .6);
    for (let i = 0; i < NH; i++) {
      const p = D.padre[i]; if (p < 0) { mul(raiz, 0, Q, 0, W, 0); gira(raiz, 0, this.pv[0], this.pv[1], this.pv[2], X, 0); X[0] += e.p.x; X[1] += e.p.y; X[2] += e.p.z; }
      else { mul(W, p * 4, Q, i * 4, W, i * 4); gira(W, p * 4, D.off[i * 3], D.off[i * 3 + 1], D.off[i * 3 + 2], v, 0); X[i * 3] = X[p * 3] + v[0]; X[i * 3 + 1] = X[p * 3 + 1] + v[1]; X[i * 3 + 2] = X[p * 3 + 2] + v[2]; }
      const x = i === LOMO1 ? 0 : i === LOMO2 ? 4 : i === CUELLO ? 8 : i === CABEZA ? 12 : -1; if (x >= 0) mul(A, x, W, i * 4, W, i * 4);
      // Matriz = giro actual · inverso del giro de reposo
      const b = i * 4, w = i * 4, ax = W[w], ay = W[w + 1], az = W[w + 2], aw = W[w + 3], bx = -D.bindR[b], by = -D.bindR[b + 1], bz = -D.bindR[b + 2], bw = D.bindR[b + 3], qx = aw * bx + ax * bw + ay * bz - az * by, qy = aw * by - ax * bz + ay * bw + az * bx, qz = aw * bz + ax * by - ay * bx + az * bw, qw = aw * bw - ax * bx - ay * by - az * bz, o = i * 12, u0 = D.bindP[i * 3], u1 = D.bindP[i * 3 + 1], u2 = D.bindP[i * 3 + 2];
      const a00 = 1 - 2 * (qy * qy + qz * qz), a01 = 2 * (qx * qy - qz * qw), a02 = 2 * (qx * qz + qy * qw), a10 = 2 * (qx * qy + qz * qw), a11 = 1 - 2 * (qx * qx + qz * qz), a12 = 2 * (qy * qz - qx * qw), a20 = 2 * (qx * qz - qy * qw), a21 = 2 * (qy * qz + qx * qw), a22 = 1 - 2 * (qx * qx + qy * qy);
      H[o] = a00; H[o + 1] = a01; H[o + 2] = a02; H[o + 3] = X[i * 3] - a00 * u0 - a01 * u1 - a02 * u2; H[o + 4] = a10; H[o + 5] = a11; H[o + 6] = a12; H[o + 7] = X[i * 3 + 1] - a10 * u0 - a11 * u1 - a12 * u2; H[o + 8] = a20; H[o + 9] = a21; H[o + 10] = a22; H[o + 11] = X[i * 3 + 2] - a20 * u0 - a21 * u1 - a22 * u2;
    }
    const pt = (b: number, x: number, y: number, z: number, o: THREE.Vector3, w = 1) => { const k = b * 12; return o.set(H[k] * x + H[k + 1] * y + H[k + 2] * z + H[k + 3] * w, H[k + 4] * x + H[k + 5] * y + H[k + 6] * z + H[k + 7] * w, H[k + 8] * x + H[k + 9] * y + H[k + 10] * z + H[k + 11] * w); };
    pt(CABEZA, -.173, 1.6975, -.0365, this.lampara); pt(CABEZA, .05, -.13, -.99, this.lamparaD, 0).normalize();
    gira(D.arma.q as any, 0, 0, 0, -.285, v, 0); gira(W, MANO * 4, v[0] + D.arma.p[0], v[1] + D.arma.p[1], v[2] + D.arma.p[2], v, 0); this.boca.set(X[MANO * 3] + v[0], X[MANO * 3 + 1] + v[1], X[MANO * 3 + 2] + v[2]); gira(D.arma.q as any, 0, 0, 0, -1, v, 0); gira(W, MANO * 4, v[0], v[1], v[2], v, 0); this.bocaD.set(v[0], v[1], v[2]);
  }
  /** Impacto contra la pose real: cabeza, tronco y piernas como esferas en los huesos. */
  impacto(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, margen: number) {
    const H = this.H, X = this.X, k = CABEZA * 12, B = this.bolas; let n = 0, mejor: { t: number; parte: 'cabeza' | 'torso' | 'pierna' } | null = null;
    const pon = (x: number, y: number, z: number, r: number, parte: number) => { B[n++] = x; B[n++] = y; B[n++] = z; B[n++] = r; B[n++] = parte; }, med = (a: number, b: number, f: number, r: number, parte: number) => { a *= 3; b *= 3; pon(X[a] + (X[b] - X[a]) * f, X[a + 1] + (X[b + 1] - X[a + 1]) * f, X[a + 2] + (X[b + 2] - X[a + 2]) * f, r, parte); };
    pon(H[k + 1] * 1.70 - H[k + 2] * .02 + H[k + 3], H[k + 5] * 1.70 - H[k + 6] * .02 + H[k + 7], H[k + 9] * 1.70 - H[k + 10] * .02 + H[k + 11], .155, 0); med(LOMO2, CUELLO, .35, .215, 1); med(LOMO1, LOMO2, .2, .21, 1); med(0, LOMO1, .1, .20, 1); med(14, 15, .4, .125, 2); med(18, 19, .4, .125, 2); med(15, 16, .35, .10, 2); med(19, 20, .35, .10, 2);
    for (let i = 0; i < n; i += 5) { const cx = B[i] - ox, cy = B[i + 1] - oy, cz = B[i + 2] - oz, pr = cx * dx + cy * dy + cz * dz; if (pr < 0) continue; const R = B[i + 3] + margen, d2 = cx * cx + cy * cy + cz * cz - pr * pr; if (d2 > R * R) continue; const t = pr - Math.sqrt(R * R - d2); if (!mejor || t < mejor.t) mejor = { t, parte: (['cabeza', 'torso', 'pierna'] as const)[B[i + 4]] }; }
    return mejor;
  }
  private bolas = new Float32Array(48);
  puntos() { const H = this.H, k = CABEZA * 12, X = this.X; return { cabeza: { x: H[k + 1] * 1.69 + H[k + 3], y: H[k + 5] * 1.69 + H[k + 7], z: H[k + 9] * 1.69 + H[k + 11] }, pecho: { x: X[LOMO2 * 3], y: X[LOMO2 * 3 + 1] + .04, z: X[LOMO2 * 3 + 2] } }; }
  hueso(i: number, o: THREE.Vector3) { return o.set(this.X[i * 3], this.X[i * 3 + 1], this.X[i * 3 + 2]); }

  private efectos(cam: THREE.PerspectiveCamera) {
    const L = this.lampara, D = this.lamparaD, o = cam.position, dx = o.x - L.x, dy = o.y - L.y, dz = o.z - L.z, d = Math.hypot(dx, dy, dz), c = (dx * D.x + dy * D.y + dz * D.z) / d, k = this.linterna, on = k > .02, q = Math.max(0, c); this.uB.uLP.value.copy(L); this.uB.uLK.value.set(on ? k * (.10 + .9 * q ** 3) : 0, (.10 + .55 * q ** 24) * (.6 + Math.min(d, 9) * .11)); this.uZ.uZP.value.copy(L); this.uZ.uZD.value.copy(D); this.uZ.uZK.value = k * .24;
    const f = Math.max(0, 1 - this.tFuego / .05); this.uF.uFP.value.copy(this.boca); this.uF.uFK.value = f; this.fogon.visible = this.visible && f > 0; this.cuerpo.visible = this.reflejo.visible = this.visible; this.visor.visible = this.visible && this.nivel < 2; this.brillo.visible = on && c > -.15; this.brilloR.visible = this.brillo.visible; this.haz.visible = on; this.fuego = f;
  }
  fuego = 0;
  /** Pone su linterna en una sala, si le queda lugar para una más. */
  alumbra(s: Sala) { const L = s.U.uLin.value, i = L[0].w <= 0 ? 0 : L[1].w <= 0 ? 1 : -1; if (i < 0) return; L[i].set(this.lampara.x, this.lampara.y, this.lampara.z, 26 * this.linterna); s.U.uLinD.value[i].set(this.lamparaD.x, this.lamparaD.y, this.lamparaD.z, .86); }
  /** Sombras de contacto sobre el piso. */
  aporta() {
    const U = this.M.U, X = this.X;
    // Pies, pantorrillas y cadera como esferas que tapan la luz del piso
    const pon = (x: number, y: number, z: number, r: number) => { const n = U.uNBulto.value; if (n >= 10) return; U.uBulto.value[n].set(x, y, z, r); U.uNBulto.value = n + 1; };
    for (const [p, q, c] of [[PIE_I, PUNTA_I, PANT_I], [PIE_D, PUNTA_D, PANT_D]] as const) { const f = p * 3, t = q * 3, k = c * 3; pon((X[f] + X[t]) / 2, (X[f + 1] + X[t + 1]) / 2 + .03, (X[f + 2] + X[t + 2]) / 2, .155); pon((X[f] + X[k]) / 2, (X[f + 1] + X[k + 1]) / 2, (X[f + 2] + X[k + 2]) / 2, .17); } pon(X[0], X[1], X[2], .36);
  }
}
