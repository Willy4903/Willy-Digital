import * as THREE from 'three';
import type { Clave, Nivel3D } from './nivel3d';
import type { Mundo } from '../mundo';

const NM = 40, NP = 110, NC = 8;
/** Marcas de bala, polvo, chispas, casquillos y trazadoras. Todo en cuatro llamadas de dibujo y sin crear objetos al disparar. */
export class Efectos {
  private marcas: THREE.InstancedBufferGeometry; private iM = 0; private part: THREE.InstancedBufferGeometry; private iP = 0; private cas: THREE.InstancedMesh; private iC = 0; private traza: THREE.Mesh; private tTraza = 0; private uT = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uK: { value: 0 } };
  private vuelo = Array.from({ length: NC }, () => ({ t: 9, p: new THREE.Vector3(), v: new THREE.Vector3(), e: new THREE.Euler(), w: new THREE.Vector3(), rebotes: 0, tam: 1 })); private mallas: THREE.Mesh[] = [];
  private sh = new Float32Array(27); private cl: Clave = { dir: new THREE.Vector3(), color: new THREE.Vector3(), pos: new THREE.Vector3() }; private E = new THREE.Vector3(); private q = new THREE.Vector3(); private m4 = new THREE.Matrix4(); private qu = new THREE.Quaternion(); private uno = new THREE.Vector3(1, 1, 1); private y = new Float32Array(9); private arriba = new THREE.Vector3(0, 1, 0);
  /** Se llama cuando un casquillo toca el piso. */
  alCaer: (p: THREE.Vector3) => void = () => {};

  constructor(private p: Nivel3D, private mundo: Mundo) {
    const M = p.motor, quad = new THREE.PlaneGeometry(2, 2), geo = (n: number, at: Record<string, number>) => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); for (const k in at) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * at[k]), at[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return g; };
    const pon = (g: THREE.BufferGeometry, o: Parameters<typeof M.propio>[0], orden: number) => { const m = new THREE.Mesh(g, M.propio(o)); m.frustumCulled = false; m.renderOrder = orden; M.escena.add(m); this.mallas.push(m); return m; };
    this.marcas = geo(NM, { iP: 3, iN: 3, iL: 4, iS: 2 });
    pon(this.marcas, { vert: `precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position, iP, iN; in vec4 iL; in vec2 iS; out vec2 q; out vec3 vP, vN; out vec4 vL; out float vS;
      void main() { vec3 t = abs(iN.y) > .9 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), iN)), b = cross(iN, t); q = position.xy; vP = iP + (t * q.x + b * q.y) * iS.y + iN * .002; vN = iN; vL = iL; vS = iS.x; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
      frag: `in vec2 q; in vec3 vP, vN; in vec4 vL; in float vS; out vec4 o;
      void main() {
        float r = length(q), a = atan(q.y, q.x), n = sin(a * 3. + vS) * .11 + sin(a * 7. + vS * 2.3) * .07 + sin(a * 13. + vS * 5.1) * .045, me = vL.a, bo = mix(.60 + n, .40 + n * .15, me), nu = mix(.17, .22, me) + n * .22; vec2 d = q / max(r, 1e-3);
        // Cráter visto con luz de arriba: el borde superior queda en sombra y el inferior la recibe
        float pe = smoothstep(bo + .02, bo - .16, r) * smoothstep(nu, nu + .10, r), luz = 1. - d.y * pe * .62; vec3 alb = mix(vec3(.36, .34, .30) * (.8 + .4 * fract(sin(dot(floor(q * 14.), vec2(12.9, 78.2)) + vS) * 437.5)), vec3(.40, .41, .42), me); alb = mix(alb, vec3(.006), smoothstep(nu + .05, nu - .02, r));
        float k = smoothstep(bo + .04, bo - .03, r); alb = mix(vec3(.02), alb, k); float al = max(k, smoothstep(1., bo, r) * .38); vec3 c = alb * vL.rgb * luz * .31831; if (uLin[0].w + uLin[1].w + uDes.w + uMia.w > 0.) c += moviles(vP, normalize(vN + vec3(d.x, -d.y, d.x) * pe * .3), normalize(uOjo - vP), alb, vec3(.04), .7);
        o = vec4(salida(c, vP).rgb, al);
      }`, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, 6.5);
    // Partículas: iT = nacimiento, vida, tipo (0 polvo, 1 chispa) y semilla. La trayectoria se resuelve en el sombreador
    this.part = geo(NP, { iP: 3, iV: 3, iT: 4, iL: 3 });
    pon(this.part, { vert: `precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo; uniform float uT; in vec3 position, iP, iV, iL; in vec4 iT; out vec2 q; out vec3 vL; out vec3 vK;
      void main() { float t = uT - iT.x, f = t / iT.y; q = position.xy; vL = iL; if (f < 0. || f > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        if (iT.z < .5) { float fr = 1. - exp(-t * 5.); vec3 p = iP + iV * fr * .2 + vec3(0., -.10 * t * t, 0.), v = normalize(uOjo - p), r = normalize(cross(vec3(0., 1., 0.), v)), s = cross(v, r); float g = iT.w * 6.28 + t * .6, z = mix(.025, .20, sqrt(f)) * (.7 + iT.w * .6); vec2 e = mat2(cos(g), sin(g), -sin(g), cos(g)) * q * z; p += r * e.x + s * e.y; vK = vec3(1. - f, 0., iT.w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }
        else { vec3 p = iP + iV * t + vec3(0., -4.9 * t * t, 0.), w = iV + vec3(0., -9.8 * t, 0.), a = p - w * .010, v = normalize(uOjo - p), s = normalize(cross(w, v)); vec3 P = mix(a, p, q.y * .5 + .5) + s * q.x * .0016 * max(1., distance(uOjo, p) * .6); vK = vec3(1. - f, 1., iT.w); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); } }`,
      frag: `in vec2 q; in vec3 vL, vK; out vec4 o; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float vr(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() { if (vK.y < .5) { float r = length(q); if (r > 1.) discard; float n = vr(q * 2.3 + vK.z * 40.) * .6 + vr(q * 5. + vK.z * 90.) * .4, a = smoothstep(1., .1, r + (n - .5) * .8) * vK.x * vK.x * .42; o = vec4(tono(vL * .16 * uExpo) * a, a); } else { float a = (1. - abs(q.x)) * vK.x; o = vec4(vec3(1., .72, .36) * a * 1.6, 0.); } }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, 8.5);
    // Casquillos de latón de 9 mm
    const c = new THREE.CylinderGeometry(.0049, .0049, .019, 10, 1), b = new THREE.CylinderGeometry(.0050, .0050, .0014, 10, 1).translate(0, -.0088, 0); this.cas = new THREE.InstancedMesh(unir(c, b), M.propio({ vert: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position, normal; in mat4 instanceMatrix; out vec3 vP, vN; void main() { vec4 p = instanceMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
      frag: 'in vec3 vP, vN; out vec4 o; uniform vec3 uE; void main() { vec3 V = normalize(uOjo - vP), N = normalize(vN), f0 = vec3(.88, .66, .34); float nv = max(dot(N, V), .05); vec2 ab = brdf(.24, nv); vec3 c = reflejo(vP, reflect(-V, N), .24) * (f0 * ab.x + ab.y) + f0 * uE * .06; if (uLin[0].w + uLin[1].w + uDes.w + uMia.w > 0.) c += moviles(vP, N, V, f0 * .15, f0, .24); o = salida(c, vP); }', uni: { uE: { value: this.E } } }), NC); this.cas.frustumCulled = false; this.cas.count = 0; this.cas.renderOrder = -2; M.escena.add(this.cas); this.mallas.push(this.cas);
    this.traza = pon(quad, { vert: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOjo, uA, uB; in vec3 position; out vec2 q; void main() { q = position.xy; vec3 p = mix(uA, uB, q.y * .5 + .5), s = normalize(cross(uB - uA, uOjo - p)); p += s * q.x * max(.006, distance(p, uOjo) * .0011); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', frag: 'in vec2 q; out vec4 o; uniform float uK; void main() { float a = exp(-q.x * q.x * 5.) * smoothstep(-1., .6, q.y) * uK; o = vec4(vec3(1., .80, .48) * a, a * .3); }', uni: this.uT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }, 8.6); this.traza.visible = false;
  }
  /** Irradiancia en un punto y una normal, para que marcas y polvo tomen la luz del lugar. */
  private luz(p: THREE.Vector3, n: THREE.Vector3, o: THREE.Vector3) { this.p.luzEn(p, this.sh, this.cl, 0); const s = this.sh, y = this.y; y[0] = 1; y[1] = n.y; y[2] = n.z; y[3] = n.x; y[4] = n.x * n.y; y[5] = n.y * n.z; y[6] = 3 * n.z * n.z - 1; y[7] = n.x * n.z; y[8] = n.x * n.x - n.y * n.y; o.set(0, 0, 0); for (let i = 0; i < 9; i++) { o.x += s[i * 3] * y[i]; o.y += s[i * 3 + 1] * y[i]; o.z += s[i * 3 + 2] * y[i]; } return o.max(this.q.set(0, 0, 0)); }
  private escribe(g: THREE.InstancedBufferGeometry, i: number, v: Record<string, number[]>) { for (const k in v) { const a = g.getAttribute(k) as THREE.InstancedBufferAttribute; a.array.set(v[k], i * a.itemSize); a.needsUpdate = true; } }

  /** `tam` menor que 1 es la marca de una hoja: más chica y con menos polvo. */
  impacto(p: THREE.Vector3, n: THREE.Vector3, metal: boolean, t: number, tam = 1) {
    const e = this.luz(new THREE.Vector3().copy(p).addScaledVector(n, .25), n, new THREE.Vector3()), L = [e.x, e.y, e.z]; this.escribe(this.marcas, this.iM, { iP: p.toArray(), iN: n.toArray(), iL: [...L, +metal], iS: [Math.random() * 40, (metal ? .021 : .030 + Math.random() * .014) * tam] }); this.iM = (this.iM + 1) % NM; this.marcas.instanceCount = Math.max(this.marcas.instanceCount, this.iM || NM);
    const r = () => Math.random() - .5, nueva = (v: number[], vida: number, tipo: number) => { this.escribe(this.part, this.iP, { iP: [p.x + n.x * .01, p.y + n.y * .01, p.z + n.z * .01], iV: v, iT: [t + Math.random() * .02, vida, tipo, Math.random()], iL: L }); this.iP = (this.iP + 1) % NP; this.part.instanceCount = Math.max(this.part.instanceCount, this.iP || NP); };
    for (let i = 0; i < (metal ? 1 : 4); i++) nueva([n.x * (1.2 + Math.random() * 1.4) + r() * .7, n.y * 1.4 + r() * .7 + .15, n.z * (1.2 + Math.random() * 1.4) + r() * .7], .55 + Math.random() * .7, 0); for (let i = 0; i < (metal ? 9 : 4); i++) { const k = 2 + Math.random() * 4; nueva([(n.x + r() * 1.5) * k, (n.y + r() * 1.5) * k + .8, (n.z + r() * 1.5) * k], .10 + Math.random() * .22, 1); }
  }
  /** Polvo sin marca, para impactos en el uniforme del guardia. */
  roce(p: THREE.Vector3, d: THREE.Vector3, t: number) { const e = this.luz(p, this.arriba, new THREE.Vector3()), r = () => Math.random() - .5; for (let i = 0; i < 3; i++) { this.escribe(this.part, this.iP, { iP: p.toArray(), iV: [-d.x * 1.2 + r() * .8, .3 + r() * .6, -d.z * 1.2 + r() * .8], iT: [t, .4 + Math.random() * .35, 0, Math.random()], iL: [e.x * .55, e.y * .55, e.z * .6] }); this.iP = (this.iP + 1) % NP; this.part.instanceCount = Math.max(this.part.instanceCount, this.iP || NP); } }
  /** Sale de la ventana de la corredera. La posición se corrige porque el arma se dibuja con otro ángulo de visión. */
  casquillo(cam: THREE.PerspectiveCamera, cuerpo: THREE.Matrix4, fovArma: number, boca: [number, number, number] = [.016, .012, -.02], tam = 1) {
    const v = this.vuelo[this.iC]; this.iC = (this.iC + 1) % NC; const k = Math.tan(cam.fov * Math.PI / 360) / Math.tan(fovArma * Math.PI / 360); v.p.set(...boca).applyMatrix4(cuerpo).applyMatrix4(cam.matrixWorldInverse); v.p.x *= k; v.p.y *= k; v.p.applyMatrix4(cam.matrixWorld);
    v.v.set(1.5 + Math.random() * .7, 1.35 + Math.random() * .6, .35 + Math.random() * .5).applyQuaternion(cam.quaternion); v.e.set(Math.random() * 3, cam.rotation.y, 1.57); v.w.set(22 + Math.random() * 16, Math.random() * 14, 12 - Math.random() * 24); v.t = 0; v.rebotes = 0; v.tam = tam;
  }
  disparoLejano(a: THREE.Vector3, b: THREE.Vector3) { this.uT.uA.value.copy(a).lerp(b, .12); this.uT.uB.value.copy(a).lerp(b, .92); this.tTraza = .05; }
  actualizar(dt: number) {
    this.tTraza -= dt; this.traza.visible = this.tTraza > 0; this.uT.uK.value = Math.max(0, this.tTraza / .05); let n = 0;
    for (const v of this.vuelo) {
      if (v.t > 7) continue; v.t += dt;
      if (v.rebotes < 3) { v.v.y -= 9.81 * dt; v.p.addScaledVector(v.v, dt); v.e.x += v.w.x * dt; v.e.y += v.w.y * dt; v.e.z += v.w.z * dt; const l = v.v.length() * dt + .01, w = this.mundo.rayo(v.p.x, v.p.y, v.p.z, v.v.x * dt / l, v.v.y * dt / l, v.v.z * dt / l, l); if (w && !w.ny) { v.p.addScaledVector(v.v, -dt); if (w.nx) v.v.x *= -.4; else v.v.z *= -.4; } const suelo = Math.max(-1.2, this.mundo.suelo(v.p.x, v.p.z, v.p.y + .3, 0)) + .005; if (v.p.y < suelo) { v.p.y = suelo; if (v.rebotes === 0) this.alCaer(v.p); v.rebotes++; v.v.set(v.v.x * .45, Math.abs(v.v.y) * .32, v.v.z * .45); v.w.multiplyScalar(.5); if (v.rebotes === 3) v.e.set(0, v.e.y, Math.PI / 2); } }
      this.cas.setMatrixAt(n++, this.m4.compose(v.p, this.qu.setFromEuler(v.e), this.uno.setScalar(v.tam)));
    }
    this.cas.count = n; this.cas.visible = n > 0; if (n) { this.cas.instanceMatrix.needsUpdate = true; this.luz(this.vuelo[(this.iC + NC - 1) % NC].p, this.arriba, this.E); }
  }
  limpiar() { this.tTraza = 0; this.traza.visible = false; this.marcas.instanceCount = this.part.instanceCount = this.iM = this.iP = 0; for (const v of this.vuelo) v.t = 9; }
  liberar() { for (const m of this.mallas) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
function unir(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry(), na = a.attributes.position.count; for (const k of ['position', 'normal']) { const x = a.attributes[k].array, y = b.attributes[k].array, f = new Float32Array(x.length + y.length); f.set(x); f.set(y, x.length); g.setAttribute(k, new THREE.BufferAttribute(f, 3)); }
  g.setIndex([...a.index!.array, ...Array.from(b.index!.array, i => i + na)]); return g;
}
