import * as THREE from 'three';
import type { Nivel3D } from './nivel3d';
import { ONDAS } from './glsl';

const u = <T>(value: T) => ({ value });
/** Nivel del mar. */
export const MAR = -.95;
const LUNA = new THREE.Vector3(-.75, .625, .217).normalize();
const semillas = (n: number) => { const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); const a = new Float32Array(n * 4); let s = 9; for (let i = 0; i < a.length; i++) a[i] = (s = (s * 16807) % 2147483647) / 2147483647; g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
const SUMA: Partial<THREE.ShaderMaterialParameters> = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide };

/** Cielo: domo con la foto del HDRI, comprimida con sqrt(x/(x+1)). Cubre de 90° a −22° de elevación. */
const CIELO = /* glsl */`uniform sampler2D tCielo; vec3 cielo(vec3 d) { float v = acos(clamp(d.y, -1., 1.)) * .31830989 / .625; vec3 c = textureLod(tCielo, vec2(atan(d.z, d.x) * .15915494 + .5, clamp(v, .002, .998)), 0.).rgb; c *= c; c = c / (1.004 - c) * vec3(.074, .076, .078); return mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, .66); }\nvec3 bruma(vec3 c, float y) { float a = max(y, 0.); return mix(c, uAire * uNiebla.z, exp(-a * 5.5) * .72 + exp(-a * 26.) * .28); }\n/** Luz de los faroles dispersada a lo largo de un rayo que no choca con nada. */\nvec3 velo(vec3 d) { vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec3 q = uFoco[i].xyz - uOjo; float b = dot(q, d), h = sqrt(max(dot(q, q) - b * b, uFoco[i].w)); s += uFocoC[i] * (atan((300. - b) / h) + atan(b / h)) / h * uNiebla.y; } return s; }\n`;
/** Cielo, mar y lluvia que acompañan a la cámara. Se dibujan solo si se alcanza a ver el exterior. */
export class Exterior {
  private mallas: THREE.Mesh[] = []; private agua: THREE.Mesh; private U = { tCielo: u(null as THREE.Texture | null), tOla: u(null as THREE.Texture | null), uZona: u(new THREE.Vector4(-60, 60, .15, 90)), uLluvia: u(1) }; listo = false; private halo = u(new THREE.Vector4(.034, .034, .012, 0)); /** Lo pone el juego: la compuerta del hangar está abierta. */ abierto = false; cantidad = 1;
  constructor(private n: Nivel3D) {
    const M = n.motor, U = this.U, pon = (m: THREE.Mesh, orden: number, esc: THREE.Scene = M.escena) => { m.frustumCulled = false; m.renderOrder = orden; m.visible = false; esc.add(m); this.mallas.push(m); return m; };
    const domo = new THREE.SphereGeometry(1, 40, 24), VD = 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo; in vec3 position; out vec3 d; void main() { d = position; vec3 p = uOjo + position * 300.; ESPEJO gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_Position.z = gl_Position.w * .99999; }';
    pon(new THREE.Mesh(domo, M.propio({ uni: U, side: THREE.BackSide, depthWrite: false, vert: VD.replace('ESPEJO', ''), frag: CIELO + 'in vec3 d; out vec4 o; void main() { vec3 e = normalize(d), c = cielo(e); c = (bruma(c, e.y) + velo(e)) * uExpo; o = vec4(tono(c) + (ign(gl_FragCoord.xy) - .5) / 255., 0.); }' })), 40);
    // En la imagen reflejada el domo se dibuja al derecho: la cámara ya está invertida
    pon(new THREE.Mesh(domo, M.propio({ uni: U, side: THREE.FrontSide, depthWrite: false, vert: VD.replace('ESPEJO', 'p.y -= uOjo.y * 2. * 0.;'), frag: CIELO + 'in vec3 d; out vec4 o; void main() { vec3 e = normalize(d); if (e.y < -.05) discard; vec3 c = bruma(cielo(vec3(e.x, max(e.y, 0.), e.z)), e.y); o = vec4(cod(c), 1.); }' })), 40, M.espejo);

    // Mar: un plano que llega al horizonte, más fino cerca de la cámara
    const g = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2); this.agua = pon(new THREE.Mesh(g, M.propio({ uni: { ...n.motor.sala, ...U }, vert: `precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo; in vec3 position; out vec3 vP; void main() { vP = vec3(uOjo.x + position.x * 900., ${MAR.toFixed(2)}, uOjo.z + position.z * 900.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
      frag: ONDAS + CIELO + `uniform sampler2D tOla, tPl0, tPl1, tPl2; uniform vec4 uRes, uZona; uniform mat4 uVP; uniform float uLluvia; in vec3 vP; out vec4 o;
      vec2 ola(vec2 p, vec2 d, float k, float v) { return (texture(tOla, p * k + d * uT * v).rg - .5) * 2.; }
      void main() {
        vec3 V = uOjo - vP; float L = length(V); V /= L; float lejos = smoothstep(4., 90., L); vec2 p = vP.xz;
        // Oleaje: dos trenes largos y rizado de viento con la textura de detalle en tres escalas
        vec2 s = vec2(.8, .6) * cos(dot(p, vec2(.8, .6)) * .55 - uT * .9) * .035 + vec2(-.3, .95) * cos(dot(p, vec2(-.3, .95)) * .92 - uT * 1.25) * .028 + vec2(.98, -.2) * cos(dot(p, vec2(.98, -.2)) * 1.9 - uT * 1.9) * .020;
        vec2 r = ola(p, vec2(.6, .8), .11, .012) * .55 + ola(p, vec2(-.8, .5), .31, .022) * .40 + ola(p.yx, vec2(.4, -.9), .83, .05) * .25 * (1. - lejos); vec2 n = s + r * mix(.42, .16, lejos);
        if (L < 11. && uLluvia > 0. && p.x > uZona.x && p.x < uZona.y && (p.y > uZona.z || p.y < -62.)) n += (ondas(p, .22, uT * 1.7) + ondas(p + 5.1, .15, uT * 2.3) * .7) * .16 * uLluvia / (1. + L * .15);
        vec3 N = normalize(vec3(-n.x, 1., -n.y)); float nv = clamp(dot(N, V), .02, 1.), F = .02 + .98 * pow(1. - nv, 5.); F = mix(F, min(F, .55), lejos);
        // El reflejo se dibujó para el piso (y = 0): se corrige a la altura del agua suponiendo que lo reflejado está a unos metros
        vec3 R = reflect(-V, normalize(vec3(N.x * .5, 1., N.z * .5))); vec3 H = vP + R * mix(7., 40., lejos); vec4 q = uVP * vec4(H.x, -H.y, H.z, 1.); vec2 uv = clamp(q.xy / q.w * .5 + .5 + n * vec2(.10, .05) * (1. - lejos * .7), .002, .998);
        vec4 a = texture(tPl1, uv), b = texture(tPl2, uv); vec3 rf = mix(dec(a.rgb), dec(b.rgb), .45); if (q.w < .1) rf = bruma(cielo(vec3(R.x, abs(R.y), R.z)), abs(R.y));
        vec3 c = rf * F * 1.25 + vec3(.0035, .0088, .0100) * (.6 + .6 * max(n.x + n.y, 0.));
        // Brillo de la luna roto por las olas
        vec3 l = vec3(${LUNA.toArray().map(x => x.toFixed(4)).join(', ')}); float nh = max(dot(normalize(vec3(-n.x * 1.6, 1., -n.y * 1.6)), normalize(l + V)), 0.); c += vec3(.42, .56, .74) * (pow(nh, 420.) * 1.6 + pow(nh, 60.) * .05) * mix(1., .5, lejos);
        if (uLin[0].w + uLin[1].w + uDes.w + uMia.w > 0.) c += moviles(vP, N, V, vec3(.004), vec3(.03), .22); o = salida(c, vP);
      }` })), 38);

    // Garúa: hilos finos en una caja que sigue a la cámara; brillan cerca de los focos
    const CAB = 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo; uniform vec4 uZona, uFoco[4]; uniform vec3 uFocoC[4]; uniform float uT, uLluvia; in vec3 position; in vec4 s; out vec2 q; out vec3 k; out vec3 vP;\nbool fuera(vec2 p) { return p.x < uZona.x || p.x > uZona.y || (p.y < uZona.z && p.y > -62.1); }\nvec3 brillo(vec3 p) { vec3 b = vec3(.040, .056, .078); for (int i = 0; i < 4; i++) { vec3 d = uFoco[i].xyz - p; b += uFocoC[i] * .075 / (1.2 + dot(d, d)); } return b; }\n';
    pon(new THREE.Mesh(semillas(900), M.propio({ ...SUMA, uni: U, vert: CAB + `void main() { vec3 B = vec3(15., 9., 15.); float v = 6.2 + s.w * 2.4; vec3 p0 = vec3(s.x * B.x + uT * .75, s.y * B.y - uT * v, s.z * B.z + uT * .35), p = uOjo + mod(p0 - uOjo, B) - B * .5; vec3 a = uOjo - p; float d = length(a); vec2 l = normalize(vec2(a.z, -a.x) + 1e-4);
      vec3 w = p + vec3(l.x, 0., l.y) * position.x * max(.0016, d * .00095) + vec3(.10, -1., .05) * position.y * (.13 + .11 * s.w); q = position.xy; vP = w; k = brillo(p) * smoothstep(0., .8, d - .35) * smoothstep(8., 5.5, d) * (.5 + s.w); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); if (fuera(p.xz) || p.y < ${MAR.toFixed(2)} || s.w > uLluvia) gl_Position = vec4(2., 2., 2., 1.); }`,
      frag: 'in vec2 q; in vec3 k, vP; out vec4 o; void main() { float a = (1. - abs(q.x) * 2.) * (.25 - q.y * q.y) * 4.; o = vec4(tono(k * 2.2 * uExpo) * a * .8, 0.); }' })), 42);
    pon(new THREE.Mesh(semillas(150), M.propio({ ...SUMA, uni: U, vert: CAB + `float h(float n) { return fract(sin(n) * 43758.5453); } void main() { float t = uT * (2.4 + s.z * 1.4) + s.w * 9., n = floor(t), f = fract(t); vec2 c = vec2(h(n * 1.37 + s.x * 91.), h(n * 2.11 + s.y * 57.)); vec2 g = uOjo.xz + (c - .5) * 12.; vec3 p = vec3(g.x, .006, g.y); if (p.z > 24. && abs(p.x) > 4.) p.y = ${MAR.toFixed(2)}; vec3 a = uOjo - p; vec2 l = normalize(vec2(a.z, -a.x) + 1e-4); float z = .014 + .030 * f;
      vec3 w = p + vec3(l.x, 0., l.y) * position.x * z * 1.8 + vec3(0., 1., 0.) * (position.y + .5) * z; q = vec2(position.x * 2., position.y + .5); k = brillo(p + vec3(0., .5, 0.)) * (1. - f) * (1. - f); vP = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); if (fuera(p.xz) || s.w > uLluvia) gl_Position = vec4(2., 2., 2., 1.); }`,
      frag: 'in vec2 q; in vec3 k, vP; out vec4 o; void main() { float r = length(vec2(q.x, q.y * .9)); float a = smoothstep(.16, .0, abs(r - .72)) * (.6 + .4 * sin(q.x * 19.)) + smoothstep(.12, 0., abs(q.x)) * (1. - q.y) * .5; o = vec4(tono(k * 2.6 * uExpo) * a * .8, 0.); }' })), 42);
    // Halo de cada farol en la garúa: la luz que dispersa el aire cae como 1/h con la distancia h entre el rayo y el foco
    const MH = M.propio({ ...SUMA, side: THREE.FrontSide, uni: { ...U, uHalo: this.halo }, vert: `precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo; uniform vec4 uHalo; in vec3 position; in vec4 f; in vec4 g; out vec2 q; out vec3 k; out float r;
      void main() { vec3 a = uOjo - f.xyz; float d = length(a); a /= d; vec3 l = normalize(vec3(a.z, 0., -a.x)), t = cross(a, l); r = f.w; q = position.xy * 2.; k = g.rgb * (g.a < .5 ? uHalo.x : g.a < 1.5 ? uHalo.y : 0.) * smoothstep(.8, 5., d) * exp(-d * uHalo.z); gl_Position = projectionMatrix * viewMatrix * vec4(f.xyz + a * .12 + (l * position.x + t * position.y) * 2. * r, 1.); }`,
      frag: 'in vec2 q; in vec3 k; in float r; out vec4 o; void main() { float h = length(q); if (h > 1.) discard; float w = 1. - h * h; vec3 c = k * (1. / (.16 + h * r) - 1. / (.16 + r)) * w * w; o = vec4(tono(c * uExpo) - tono(vec3(0.)), 0.); o.rgb += (ign(gl_FragCoord.xy) - .5) / 255. * w; }' });
    const alc = n.alCargar, als = n.alSoltar; let hm: THREE.Mesh | null = null; n.alSoltar = b => { if (b.id === 'muelle' && hm) { hm.removeFromParent(); hm.geometry.dispose(); this.mallas = this.mallas.filter(x => x !== hm); hm = null; } als(b); };
    n.alCargar = b => { alc(b); if (b.id === 'muelle') { const F = b.salas[0].focos.filter(f => f.g < 2), G = new THREE.InstancedBufferGeometry(), P = new THREE.PlaneGeometry(1, 1), v = new Float32Array(F.length * 4), w = new Float32Array(F.length * 4); G.index = P.index; G.setAttribute('position', P.attributes.position); F.forEach((f, i) => { const m = Math.max(f.c.x, f.c.y, f.c.z), z = Math.min(1, Math.sqrt(m / 22)); v.set([f.p.x, f.p.y, f.p.z, 1.6 + 3.4 * z], i * 4); w.set([f.c.x / m * z, f.c.y / m * z, f.c.z / m * z, f.g], i * 4); }); G.setAttribute('f', new THREE.InstancedBufferAttribute(v, 4)); G.setAttribute('g', new THREE.InstancedBufferAttribute(w, 4)); G.instanceCount = F.length; hm = pon(new THREE.Mesh(G, MH), 41); } if (b.d.extra?.mar || b.id === 'hangar') this.cargar(); if (b.d.extra?.lluvia) U.uZona.value.fromArray(b.d.extra.lluvia); }; n.alMirar.push(() => this.ver());
  }
  private async cargar() { if (this.listo) return; this.listo = true; const c = this.n.comun, [a, b] = await Promise.all([c.textura('mat/cielo.ktx2', { fijo: true }), c.textura('mat/detalle.ktx2', { aniso: 2 })]); a.wrapS = THREE.RepeatWrapping; this.U.tCielo.value = a; this.U.tOla.value = b; }
  private ver() {
    const m = this.n.salas.get('muelle'), h = this.n.salas.get('hangar'), ex = !!m?.visible, ha = !!h?.visible, si = !!this.U.tCielo.value; this.U.uLluvia.value = this.cantidad; const cielo = si && (ex || (ha && this.abierto));
    this.mallas.forEach(x => { x.visible = cielo; }); this.agua.visible = si && (ex || ha);
  }
}
