import * as THREE from 'three';
import type { Nivel3D, Sala } from './nivel3d';

const SUMA: Partial<THREE.ShaderMaterialParameters> = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide };
const semillas = (n: number) => { const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
/** Agua que se ve caer. Bajo una reja, los hilos y las salpicaduras se quedan en el hueco; al aire libre acompañan a la cámara. */
export class Ambiente {
  private propias = new Map<string, THREE.Mesh[]>();
  constructor(private n: Nivel3D) { const c = n.alCargar, s = n.alSoltar; n.alCargar = b => { c(b); for (const r of b.d.rejas ?? []) this.reja(b.id, b.salas[0], r); }; n.alSoltar = b => { s(b); for (const m of this.propias.get(b.id) ?? []) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } if (this.propias.delete(b.id) && b.d.rejas?.length) n.motor.U.uReja.value.set(1e4, 1e4, 1e4, 1e4); }; }
  private pon(id: string, s: Sala, m: THREE.Mesh, orden: number) { m.frustumCulled = false; m.renderOrder = orden; m.visible = s.visible; this.n.motor.escena.add(m); s.mallas.push(m); this.propias.set(id, [...this.propias.get(id) ?? [], m]); }

  private reja(id: string, sala: Sala, r: number[]) {
    const M = this.n.motor, uni = sala.U; M.U.uReja.value.fromArray(r);
    const CAB = 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo; uniform vec4 uReja; uniform float uT; in vec3 position; in vec4 s; out vec2 q; out float k; out vec3 vP;\n';
    // Hilos de lluvia: cada uno mide según su velocidad y el tiempo de obturación
    this.pon(id, sala, new THREE.Mesh(semillas(260), M.propio({ ...SUMA, uni, vert: CAB + `void main() { float v = 7.5 + s.w * 2.; float y = 4.3 * (1. - fract(s.z + uT * v / 4.3)); vec3 p = vec3(mix(uReja.x, uReja.y, s.x), y, mix(uReja.z, uReja.w, s.y)); p.x += (4.3 - y) * .05; vec3 a = uOjo - p; vec2 l = normalize(vec2(a.z, -a.x)); float d = length(a);
      vec3 w = p + vec3(l.x, 0., l.y) * position.x * max(.0022, d * .0011) + vec3(.05, -1., 0.) * position.y * (.16 + .14 * s.w); q = position.xy; k = (.5 + s.w) * min(1., .0022 / (d * .0011) + .35) * smoothstep(0., .4, d - .25); vP = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      frag: 'in vec2 q; in float k; in vec3 vP; out vec4 o; void main() { float a = (1. - abs(q.x) * 2.) * (.25 - q.y * q.y) * 4. * k; o = vec4(tono((C_CIELO * uGrupo.z * .34 + vec3(.9, 1., .95) * uGrupo.x * .05) * uExpo) * a * .55, 0.); }' })), 8);
    // Salpicaduras: corona breve donde cae cada gota
    this.pon(id, sala, new THREE.Mesh(semillas(90), M.propio({ ...SUMA, uni, vert: CAB + `float h(float n) { return fract(sin(n) * 43758.5453); } void main() { float t = uT * (2.2 + s.z) + s.w * 9., n = floor(t), f = fract(t); vec3 p = vec3(mix(uReja.x - .05, uReja.y + .15, h(n * 1.37 + s.x * 91.)), .004, mix(uReja.z - .05, uReja.w + .05, h(n * 2.11 + s.y * 57.))); vec3 a = uOjo - p; vec2 l = normalize(vec2(a.z, -a.x)); float z = .018 + .035 * f;
      vec3 w = p + vec3(l.x, 0., l.y) * position.x * z * 1.7 + vec3(0., 1., 0.) * (position.y + .5) * z; q = vec2(position.x * 2., position.y + .5); k = (1. - f) * (1. - f); vP = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      frag: 'in vec2 q; in float k; in vec3 vP; out vec4 o; void main() { float r = length(vec2(q.x, q.y * .9)); float a = smoothstep(.16, .0, abs(r - .72)) * (.6 + .4 * sin(q.x * 19.)) + smoothstep(.12, 0., abs(q.x)) * (1. - q.y) * .5; o = vec4(tono(C_CIELO * uGrupo.z * .5 * uExpo) * a * k * .7, 0.); }' })), 8);
    // Lo que se alcanza a ver por la rendija de la cortina metálica: piso y muro del otro lado, bajo un farol
    const g = new THREE.BufferGeometry(), P: number[] = [], I: number[] = [], c = (a: number[], b: number[], d: number[], e: number[]) => { const n = P.length / 3; P.push(...a, ...b, ...d, ...e); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    c([-8, 0, -10.6], [5, 0, -10.6], [5, .7, -10.6], [-8, .7, -10.6]); for (const [a, b] of [[-8, -2.84], [-.16, 5]]) c([a, .0005, -9.8], [b, .0005, -9.8], [b, .0005, -10.6], [a, .0005, -10.6]); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
    this.pon(id, sala, new THREE.Mesh(g, M.propio({ uni, side: THREE.DoubleSide, vert: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', frag: 'in vec3 vP; out vec4 o; void main() { float d = max(abs(vP.x + 1.5) - 1.2, 0.); vec3 c = vec3(.20, .125, .055) * exp(-d * .8) * (1. - vP.y * .9) * uGrupo.x + vec3(.010, .016, .024); o = salida(c, vP); }' })), 4);
  }
}
