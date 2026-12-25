// Estadio: cesped, lineas, arcos con red, tribunas con publico animado, vallas LED, cielo e iluminacion.
import * as THREE from '../vendor/three.module.min.js'
import { textura } from './recursos.js'
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
let sem = 11; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647
export const uT = { value: 0 }, uEmo = { value: 0 }, uRed = { value: new THREE.Vector4(0, 0, 0, 0) }

const memo = {}, una = (k, f) => memo[k] ??= f()   // texturas compartidas entre partidos
// ---------- cesped: foto real como detalle, franjas de corte que dependen de la mirada y capas de pasto en primeros planos
const CESPED = `
      float ln(float d, float w) { float a = fwidth(d) * .75 + .004; return 1. - smoothstep(w - a, w + a, abs(d)); }
      float bx(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
      float lineas(vec2 p) { const float w = .06; vec2 q = vec2(abs(p.x), p.y); float l = ln(bx(p, vec2(0.), vec2(52.5, 34.)), w);
        float in1 = step(abs(p.y), 34.05) * step(q.x, 52.55); l = max(l, ln(p.x, w) * in1); float r = length(p); l = max(l, ln(r - 9.15, w)); l = max(l, 1. - smoothstep(.14, .17, r));
        l = max(l, ln(bx(q, vec2(44.25, 0.), vec2(8.25, 20.16)), w)); l = max(l, ln(bx(q, vec2(49.75, 0.), vec2(2.75, 9.16)), w)); float a = length(q - vec2(41.5, 0.)); l = max(l, 1. - smoothstep(.13, .16, a)); l = max(l, ln(a - 9.15, w) * step(q.x, 36.));
        float e = length(vec2(q.x, abs(p.y)) - vec2(52.5, 34.)); l = max(l, ln(e - 1., w) * in1); return l; }
      vec3 colCesped(vec2 p, vec3 t, vec3 vd, float alto) {
        vec3 m1 = texture2D(uC, p * .047 + .31).rgb, m2 = texture2D(uC, p.yx * .0113 + .12).rgb; float mac = (m1.r + m2.r) - 1.; float dentro = smoothstep(.0, .3, 4.5 - (max(abs(p.x) - 52.5, abs(p.y) - 34.)));
        float s1 = smoothstep(-.012, .012, sin((p.x / 10.5 + .25) * 6.28318)), s2 = smoothstep(-.012, .012, sin((p.y / 11.33) * 6.28318)), s3 = smoothstep(-.02, .02, sin(length(p) / 10. * 6.28318));
        float f = uDis < .5 ? s1 : uDis < 1.5 ? abs(s1 - s2) : s3, k = (f * 2. - 1.) * (.30 + .70 * clamp(vd.z * 1.35, -1., 1.) * (uDis > 1.5 ? .6 : 1.));   // hojas inclinadas hacia o contra la camara
        vec3 g = mix(vec3(.040, .112, .016), vec3(.074, .176, .027), .5 + .42 * k); g *= 1. + mac * 1.5; g = mix(g, vec3(.115, .150, .036), clamp(.10 + mac * 1.1, 0., .4)); g *= mix(1., t.r * 2., .85) * (.94 + .12 * alto);
        float gast = exp(-dot(vec2(abs(p.x) - 49.5, p.y) * vec2(.36, .21), vec2(abs(p.x) - 49.5, p.y) * vec2(.36, .21))) * .5 + exp(-dot(vec2(abs(p.x) - 41.5, p.y) * .9, vec2(abs(p.x) - 41.5, p.y) * .9)) * .3 + exp(-dot(p, p) * .35) * .22; g = mix(g, vec3(.135, .125, .052) * (.6 + t.r), clamp(gast * smoothstep(.40, .66, m1.r * .6 + t.r * .45), 0., .8));
        g = mix(vec3(.034, .085, .028) * (.6 + t.r * .8), g, dentro); float L = lineas(p); return mix(g, vec3(.70, .73, .68) * (.55 + t.r * .9), L * (.80 + .14 * smoothstep(.3, .6, t.r))); }`
function cesped(op) {
  const u = { uC: { value: textura('cesped', { rep: 1, an: 16 }) }, uDis: { value: op.corte ?? 0 }, uHum: { value: op.lluvia ? 1 : 0 }, uF: { value: new THREE.Vector3() } }, G = new THREE.Group()
  const mat = capa => { const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .9 }); if (capa) m.alphaToCoverage = true
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = (capa ? 'attribute float aN; varying float vN; uniform vec3 uF;' : '') + 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', capa ? 'vec3 transformed = vec3( position.x * 13. + uF.x, .0018 + aN * .0062, position.z * 13. + uF.z ); vP = transformed; vN = aN;' : '#include <begin_vertex>\n vP = position;')
      s.fragmentShader = `varying vec3 vP; ${capa ? 'varying float vN; uniform vec3 uF;' : ''} uniform sampler2D uC; uniform float uDis, uHum;${CESPED}\n` + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 p = vP.xz; vec3 vd = normalize(cameraPosition - vP), tz = texture2D(uC, p * .37).rgb; ${capa ? 'float al = texture2D(uC, p * .74 + vec2(.13, .57)).r; float nv = vN / 7.; float ca = smoothstep(nv * .52 + .20, nv * .52 + .27, al) * (1. - smoothstep(8.5, 12.5, length(p - uF.xz))); if (ca < .35) discard; diffuseColor.a = ca; tz.r = .40 + nv * .16;' : ''}
        diffuseColor.rgb = colCesped(p, tz, vd, ${capa ? 'nv * 2.' : '0.'});`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(${capa ? '1.' : '.88'}, .42 + .3 * tz.r, uHum);`)
        .replace('#include <normal_fragment_maps>', `vec2 nn = (tz.gb * 2. - 1.) * ${capa ? '.35' : 'mix(1.1, .35, smoothstep(12., 60., length(vViewPosition)))'}; normal = normalize((viewMatrix * vec4(normalize(vec3(nn.x, 1., -nn.y)), 0.)).xyz);`)
    }; m.customProgramCacheKey = () => 'cesped' + (capa ? 1 : 0); return m }
  const g = new THREE.PlaneGeometry(150, 112); g.rotateX(-Math.PI / 2); const k = new THREE.Mesh(g, mat(false)); k.receiveShadow = true; G.add(k)
  const q = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2); b.rotateX(-Math.PI / 2); q.index = b.index; q.setAttribute('position', b.attributes.position); q.setAttribute('normal', b.attributes.normal); q.setAttribute('uv', b.attributes.uv); q.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array([1, 2, 3, 4, 5, 6, 7]), 1)); q.instanceCount = 7; const c = new THREE.Mesh(q, mat(true)); c.frustumCulled = false; c.receiveShadow = true; c.visible = false; G.add(c); G.userData = { u, capas: c }; return G
}

function arco(s) {
  const G = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: .35 }), r = .06, W = 3.66 + r, H = 2.44 + r
  const tubo = (a, b, rad = r) => { const d = new THREE.Vector3().subVectors(b, a), t = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, d.length(), 10), m); t.position.copy(a).addScaledVector(d, .5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); t.castShadow = true; G.add(t) }, V = (x, y, z) => new THREE.Vector3(s * x, y, z), X = 52.5, F = 54.5
  tubo(V(X, 0, -W), V(X, H, -W)); tubo(V(X, 0, W), V(X, H, W)); tubo(V(X, H, -W - r), V(X, H, W + r)); for (const k of [-1, 1]) { tubo(V(X, H, k * W), V(X + 1.0, H - .05, k * W), .025); tubo(V(F + .4, 0, k * (W + .1)), V(F + .3, H + .3, k * (W + .1)), .04) }
  // red
  const P = [], I = [], U = []; const cara = (f, nu, nv, du, dv) => { const b = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(...p); U.push(i / nu * du, j / nv * dv) } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1) } }
  const perfil = v => v < .32 ? [X + v / .32 * 1.05, H] : [X + 1.05 + (v - .32) / .68 * .95, H * (1 - (v - .32) / .68)]
  cara((u, v) => { const [x, y] = perfil(v); return [s * x, y - Math.sin(u * Math.PI) * .05, -W + u * 2 * W] }, 24, 16, 7.4 / .13, 3.6 / .13)
  for (const k of [-1, 1]) cara((u, v) => { const [x, y] = perfil(v); return [s * (X + (x - X) * u), y * (u > 0 ? 1 : 1) * (v < .32 ? 1 : 1) * (u === 0 ? (1 - v) * H / (y || 1) : 1) || 0, k * W] }, 8, 10, 2 / .13, 2.4 / .13)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals()
  const [c, x] = lienzo(64, 64); x.strokeStyle = '#fff'; x.lineWidth = 9; x.strokeRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1, 1)
  const mr = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, color: '#e8edf0' })
  mr.onBeforeCompile = q => { q.uniforms.uRed = uRed; q.uniforms.uT = uT; q.vertexShader = 'uniform vec4 uRed; uniform float uT;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float d = distance(position, uRed.xyz), e = exp(-uRed.w * 2.2) * exp(-d * d * .55); float w = smoothstep(0., .3, abs(position.x) - 52.5) * step(.05, position.y); transformed.x += sign(position.x) * w * e * (.75 * cos(uRed.w * 9.)); transformed.y += w * e * .15; transformed.z += w * sin(uT * 1.3 + position.y * 2.) * .015; }`) }
  const red = new THREE.Mesh(g, mr); red.frustumCulled = false; G.add(red); return G
}

function camino(ex, ez, R, paso) { // rectangulo redondeado alrededor del campo
  const pts = [], L = []; const add = (x, z, nx, nz) => pts.push([x, z, nx, nz]); const hx = 52.5 + ex - R, hz = 34 + ez - R, esq = [[hx, hz, 0], [-hx, hz, 1], [-hx, -hz, 2], [hx, -hz, 3]]
  for (const [cx, cz, k] of esq) { const n = Math.max(6, Math.round(R * 1.57 / paso)); for (let i = 0; i <= n; i++) { const a = (k + i / n) * Math.PI / 2; add(cx + Math.cos(a) * R, cz + Math.sin(a) * R, Math.cos(a), Math.sin(a)) } const [nx, nz] = esq[(k + 1) % 4], a = (k + 1) * Math.PI / 2, x0 = cx + Math.cos(a) * R, z0 = cz + Math.sin(a) * R, x1 = nx + Math.cos(a) * R, z1 = nz + Math.sin(a) * R, d = Math.hypot(x1 - x0, z1 - z0), m = Math.round(d / paso); for (let i = 1; i < m; i++) add(x0 + (x1 - x0) * i / m, z0 + (z1 - z0) * i / m, Math.cos(a), Math.sin(a)) }
  pts.push(pts[0]); return pts
}
function extruye(pts, perfil, mat, uvEsc = 1) {
  const P = [], U = [], I = []; let s = 0; pts.forEach((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); let v = 0; perfil.forEach(([o, y], j) => { if (j) v += Math.hypot(o - perfil[j - 1][0], y - perfil[j - 1][1]); P.push(p[0] + p[2] * o, y, p[1] + p[3] * o); U.push(s * uvEsc, v * uvEsc) }) })
  const n = perfil.length; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; I.push(a, a + 1, b, a + 1, b + 1, b) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, mat)
}
/** Publico: personas renderizadas en 3D (atlas 8x2: rojo ropa, verde piel, azul cabello y pantalon) repartidas por filas, con pasillos. */
function publico(filas, colL, colV, dens, luz, noche) {
  const O = [], N = [], R = [], C = []; const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }, cl = colL.map(col), cv = colV.map(col), otros = ['#d9d7d0', '#1d2025', '#2b3442', '#51545a', '#6e2f2f', '#2f4a6b', '#6b6558', '#101216', '#8a8f96', '#3d4a3a'].map(col)
  for (const f of filas) { let s = 0, ant = null; for (const [x, z, nx, nz] of camino(f.o, f.o, f.R, .54)) { if (ant) s += Math.hypot(x - ant[0], z - ant[1]); ant = [x, z]; if ((s + f.o * .0) % 19 < 1.15 || rnd() > dens) continue; const vis = z < 0 && x > 26 || (x > 40 && z < 4), r = rnd(); const c = vis ? (r < .72 ? cv[rnd() * cv.length | 0] : otros[rnd() * otros.length | 0]) : r < .60 ? cl[rnd() * cl.length | 0] : otros[rnd() * otros.length | 0], w = .72 + rnd() * .5; O.push(x + (rnd() - .5) * .2, f.y + (rnd() - .5) * .1 - .1, z + (rnd() - .5) * .16); N.push(nx, nz); R.push(rnd(), rnd() * 16 | 0, rnd(), (vis ? 1 : 0) + (f.y > 13 ? 2 : 0)); C.push(c[0] * w, c[1] * w, c[2] * w) } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.46, 0, 0, .46, 0, 0, .46, 1.68, 0, -.46, 1.68, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(O), 3)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(N), 2)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(R), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(C), 3)); g.instanceCount = O.length / 3
  const m = new THREE.ShaderMaterial({ uniforms: { uM: { value: textura('publico', { an: 2 }) }, uT, uEmo, uLuz: { value: luz }, uFl: { value: noche ? 1 : 0 } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec3 aO, aC; attribute vec2 aN; attribute vec4 aR; uniform float uT, uEmo; varying vec2 vU; varying vec3 vC; varying vec4 vS;
      void main() { float vis = mod(aR.w, 2.), alto = step(1.5, aR.w), em = max(0., uEmo * (1. - vis * 1.6)) + max(0., -uEmo) * vis, k = step(aR.z * .85, em * 1.15); float fr = 2. + aR.x * 1.3, j = k * max(0., sin(uT * fr * 3.14 + aR.x * 40.)) * em * .34 + sin(uT * 1.1 + aR.x * 60.) * .012; float s = sin(uT * .9 + aR.z * 30.) * .035 + k * sin(uT * fr * 3.14 + aR.x * 40.) * .05;
        vec3 r = vec3(-aN.y, 0., aN.x) * (aR.x > .5 ? 1. : -1.), p = aO + r * (position.x + position.y * s) + vec3(0., position.y * (.93 + .12 * aR.z) + j, 0.); float pose = aR.y; if (k > .5) pose = aR.x < .62 ? 4. + floor(aR.x * 6.4) : 8. + mod(floor(aR.x * 40.) + floor(uT * 5. + aR.x * 9.), 2.); else if (pose > 3.5 && pose < 12.) pose = aR.z < .12 ? 8. + mod(floor(uT * 4. + aR.x * 9.), 2.) : mod(pose, 4.);
        pose = min(pose, 15.); vU = vec2((mod(pose, 8.) + .02 + uv.x * .96) / 8., (uv.y * .985 + .008 + (pose < 7.5 ? 1. : 0.)) / 2.); vC = aC; vS = vec4(.80 + aR.x * .35, aR.z, alto, uv.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform sampler2D uM; uniform vec3 uLuz; uniform float uFl; varying vec2 vU; varying vec3 vC; varying vec4 vS;
      void main() { vec4 t = texture2D(uM, vU); if (t.a < .3) discard; vec3 q = t.rgb * t.rgb; vec3 piel = mix(vec3(.50, .30, .20), vec3(.13, .07, .045), vS.y * vS.y), pelo = mix(vec3(.025, .02, .018), vec3(.16, .10, .05), step(.86, fract(vS.y * 7.)));
        float so = vS.w > .62 ? 1. : mix(.30, 1., smoothstep(.12, .62, vS.w)); vec3 c = vC * q.r + piel * q.g + pelo * q.b * 1.6; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .86) * uLuz * vS.x * so * mix(1., .58, vS.z * uFl); gl_FragColor = vec4(c, smoothstep(.3, .62, t.a));
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }` })
  const k = new THREE.Mesh(g, m); k.frustumCulled = false; return k
}
/** Personal alrededor de la cancha: fotografos, recogebolas, seguridad y suplentes calentando. */
function alrededor(luz) {
  const f = [], cs = ['#e8f03a', '#e8f03a', '#ff7a1a', '#1c2026', '#23303f', '#d9d9d6'], base = []; for (let i = 0; i < 46; i++) { const a = rnd() * 2 - 1, lado = i % 4; base.push(lado < 2 ? [a * 50, (lado ? 1 : -1) * (39.6 + rnd() * 1.4), 0, lado ? 1 : -1] : [(lado === 2 ? 1 : -1) * (58.6 + rnd() * 1.6), a * 34, lado === 2 ? 1 : -1, 0]) }
  void f; const k = publico([], ['#fff'], ['#fff'], 0, luz, false), g = k.geometry, O = [], N = [], R = [], C = []; for (const [x, z, nx, nz] of base) { const c = new THREE.Color(cs[rnd() * cs.length | 0]); O.push(x, -.42 + (rnd() < .5 ? -.35 : 0), z); N.push(nx, nz); R.push(rnd(), [0, 1, 3, 12, 13, 15][rnd() * 6 | 0], .2 + rnd() * .8, 0); C.push(c.r, c.g, c.b) }
  for (const [n, a, t] of [['aO', O, 3], ['aN', N, 2], ['aR', R, 4], ['aC', C, 3]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), t)); g.instanceCount = base.length; return k
}
const ANUNCIOS = [['GOLAZO 27', '#0b1f3a', '#ffd23f'], ['ANDINA AIR', '#c8102e', '#fff'], ['Café Chanchamayo', '#3a2115', '#f4d9a8'], ['KUSI bebidas', '#00856f', '#fff'], ['BODEGA TAMBORA', '#ffd23f', '#1a1a1a'], ['Banco Sillar', '#0f3d8c', '#fff'], ['QHAPAQ', '#111', '#ff5a36'], ['Ceviche Club', '#0aa2c0', '#fff'], ['LUMO telecom', '#5b1fa8', '#fff']]
function vallas() {
  const [c, x] = lienzo(4096, 64); ANUNCIOS.forEach(([t, a, b], i) => { const w = 4096 / ANUNCIOS.length; x.fillStyle = a; x.fillRect(i * w, 0, w + 1, 64); x.fillStyle = b; x.font = 'italic 700 46px "Oswald","Arial Narrow",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, (i + .5) * w, 35) })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.FrontSide, toneMapped: true }), G = new THREE.Group(), atras = new THREE.MeshStandardMaterial({ color: '#15181c' })
  const tira = (x, z, L, ry) => { const g = new THREE.PlaneGeometry(L, .95), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * L / 62 + (x + z) * .013); const q = new THREE.Mesh(g, m); q.position.set(x, .52, z); q.rotation.y = ry; G.add(q); const b = new THREE.Mesh(new THREE.BoxGeometry(L, 1, .18), atras); b.position.set(x - Math.sin(ry) * .11, .5, z - Math.cos(ry) * .11); b.rotation.y = ry; b.castShadow = true; G.add(b) }
  tira(0, -38.6, 104, 0); tira(0, 38.6, 104, Math.PI); for (const s of [-1, 1]) for (const k of [-1, 1]) tira(s * 57.4, k * 22, 30, -s * Math.PI / 2); G.userData.t = t; return G
}
export const AMBIENTES = {
  noche: { n: 'Noche', cielo: ['#050a17', '#101c36', '#22304f'], sol: '#f4f7ff', isol: 2.55, dir: [-40, 46, 34], hemi: ['#a9bfe6', '#3c5a30', .5], luz: [.42, .45, .52], exp: 1.04, borde: .3 },
  tarde: { n: 'Atardecer', cielo: ['#2b4a7f', '#d98a5a', '#ffd3a0'], sol: '#ffc58a', isol: 3.6, dir: [-56, 30, 26], hemi: ['#c9cfe8', '#54663c', .85], luz: [.78, .62, .50], exp: 1.05, borde: .35 },
  dia: { n: 'Día', cielo: ['#2f79c9', '#86bdea', '#dcecf7'], sol: '#fff3df', isol: 3.9, dir: [34, 58, 30], hemi: ['#bcd6ff', '#5d7a44', .95], luz: [.82, .82, .80], exp: 1.0, borde: .2 },
}
/** Sombras de contacto: manchas suaves bajo pies, cuerpo y balon. */
export function crearManchas(n) {
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2); b.rotateX(-Math.PI / 2); g.index = b.index; g.setAttribute('position', b.attributes.position); const D = new Float32Array(n * 4), E = new Float32Array(n * 3), aD = new THREE.InstancedBufferAttribute(D, 4), aE = new THREE.InstancedBufferAttribute(E, 3); aD.setUsage(THREE.DynamicDrawUsage); aE.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aD', aD); g.setAttribute('aE', aE); g.instanceCount = n
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute vec4 aD; attribute vec3 aE; varying vec2 vQ; varying float vA; void main() { vQ = position.xz; vA = aD.w; float c = cos(aE.z), s = sin(aE.z); vec2 p = position.xz * aE.xy; p = vec2(p.x * c + p.y * s, -p.x * s + p.y * c); gl_Position = projectionMatrix * viewMatrix * vec4(aD.x + p.x, .012, aD.z + p.y, 1.); }', fragmentShader: 'varying vec2 vQ; varying float vA; void main() { float d = 1. - min(1., dot(vQ, vQ)); gl_FragColor = vec4(.004, .012, .002, vA * d * d); }' })
  const k = new THREE.Mesh(g, m); k.frustumCulled = false; k.renderOrder = 1; let i = 0
  return { k, ini() { i = 0 }, pon(x, z, a, rx, rz, f) { if (i >= n) return; D[i * 4] = x; D[i * 4 + 2] = z; D[i * 4 + 3] = a; E[i * 3] = rx; E[i * 3 + 1] = rz; E[i * 3 + 2] = f; i++ }, fin() { g.instanceCount = i; aD.needsUpdate = aE.needsUpdate = true } }
}
export function crearEstadio(scene, renderer, op) {
  sem = 11; const A = AMBIENTES[op.hora] || AMBIENTES.noche, G = new THREE.Group(), noche = op.hora === 'noche' || !op.hora; scene.add(G)
  // cielo
  const cg = new THREE.SphereGeometry(420, 24, 16), cm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(A.cielo[0]) }, b: { value: new THREE.Color(A.cielo[1]) }, c: { value: new THREE.Color(A.cielo[2]) } }, vertexShader: 'varying vec3 p; void main() { p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 a, b, c; varying vec3 p; void main() { float h = p.y; vec3 k = mix(c, b, smoothstep(-.02, .22, h)); k = mix(k, a, smoothstep(.2, .8, h)); gl_FragColor = vec4(k, 1.);\n#include <colorspace_fragment>\n }' }); G.add(new THREE.Mesh(cg, cm))
  const ces = cesped(op); G.add(ces); G.add(arco(1), arco(-1)); const val = vallas(); G.add(val)
  // graderias
  const hor = new THREE.MeshStandardMaterial({ color: '#8d9096', roughness: .95, side: THREE.DoubleSide }), asi = new THREE.MeshStandardMaterial({ color: new THREE.Color(op.colL?.[0] || '#334').multiplyScalar(.35), roughness: .9, side: THREE.DoubleSide }), techo = new THREE.MeshStandardMaterial({ color: noche ? '#59606c' : '#c9ced6', roughness: .7, side: THREE.DoubleSide, metalness: .1 }), osc = new THREE.MeshStandardMaterial({ color: '#1a1e25', roughness: 1, side: THREE.DoubleSide })
  const E0 = 9, base = camino(E0, E0, 10, 3), filas = [], g1 = op.grande === false ? 15 : 19, g2 = op.grande === false ? 0 : 20, p1 = [[0, 0], [0, 1.5]]
  for (let i = 0; i < g1; i++) { const o = .3 + i * .82, y = 1.45 + i * .47; p1.push([o, y], [o + .82, y]); filas.push({ o: E0 + o + .3, y: y, R: 10 + o + .3 }) } G.add(extruye(base, p1, asi)); const o1 = .3 + g1 * .82, y1 = 1.45 + g1 * .47
  if (g2) { const p2 = [[o1 - 2.6, y1 + 2.9], [o1 - 2.6, y1 + 4.1]]; G.add(extruye(base, [[o1, y1 - .5], [o1 + 1.5, y1 - .5], [o1 + 1.5, y1 + 2.9], [o1 - 2.6, y1 + 2.9]], osc)); for (let i = 0; i < g2; i++) { const o = o1 - 2.5 + i * .78, y = y1 + 4 + i * .62; p2.push([o, y], [o + .78, y]); filas.push({ o: E0 + o + .3, y, R: 10 + o + .3 }) } G.add(extruye(base, p2, asi))
    const [lc, lx] = lienzo(2048, 32); lx.fillStyle = '#0a0f1c'; lx.fillRect(0, 0, 2048, 32); lx.fillStyle = '#ffd23f'; lx.font = '700 24px "Oswald",sans-serif'; for (let i = 0; i < 8; i++) lx.fillText(['GOLAZO 27', 'VAMOS CON TODO', (op.nomL || '').toUpperCase(), 'JUEGO LIMPIO'][i % 4], i * 256 + 20, 25); const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.wrapS = THREE.RepeatWrapping; const cinta = extruye(base, [[o1 - 2.65, y1 + 3.0], [o1 - 2.65, y1 + 4.0]], new THREE.MeshBasicMaterial({ map: lt, side: THREE.DoubleSide })), cu = cinta.geometry.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setXY(i, cu.getX(i) / 64, i % 2); G.add(cinta); G.userData.cinta = lt }
  const oF = g2 ? o1 - 2.5 + g2 * .78 : o1, yF = g2 ? y1 + 4 + g2 * .62 : y1; G.add(extruye(base, [[oF, yF], [oF + 2, yF], [oF + 2, yF + 6.5]], osc))
  if (op.techo !== false) { const tb = extruye(base, [[oF + 2.5, yF + 6.5], [oF - 13, yF + 8.4], [oF - 13, yF + 7.8], [oF + 2.5, yF + 5.9]], techo); G.add(tb) }
  G.add(extruye(base, [[oF + 2.4, 0], [oF + 2.4, yF + 6.5]], hor)); G.add(publico(filas, op.colL || ['#d5122a', '#fff'], op.colV || ['#345b8c'], op.lleno ?? .93, new THREE.Vector3(...A.luz), noche)); G.add(alrededor(new THREE.Vector3(...A.luz)))
  // focos
  if (op.hora !== 'dia') { const [c, x] = lienzo(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, 'rgba(240,247,255,.9)'); g.addColorStop(.35, 'rgba(200,220,255,.18)'); g.addColorStop(1, 'rgba(180,205,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c), P = []; const R = camino(E0 + oF - 12.6, E0 + oF - 12.6, 10 + oF - 12.6, 7.5); for (const p of R) P.push(p[0], yF + 7.6, p[1]); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const pm = new THREE.PointsMaterial({ map: t, size: 11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: noche ? '#fff' : '#ffe9c8', opacity: noche ? 1 : .55 }); const pp = new THREE.Points(pg, pm); pp.frustumCulled = false; G.add(pp) }
  // banderines, bancas
  const mb = new THREE.MeshStandardMaterial({ color: '#f2e23b' }), mp = new THREE.MeshStandardMaterial({ color: '#fafafa' }), ban = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5, 6), mp); p.position.set(a * 52.5, .75, b * 34); G.add(p); const f = new THREE.Mesh(new THREE.PlaneGeometry(.42, .3, 5, 1), new THREE.MeshStandardMaterial({ color: '#ff5a36', side: THREE.DoubleSide })); f.geometry.translate(.21, 0, 0); f.position.set(a * 52.5, 1.34, b * 34); ban.push(f); G.add(f) }
  for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(9, 2, 1.6), new THREE.MeshStandardMaterial({ color: '#2a303a', roughness: .5 })); q.position.set(s * 12, 1, -40.6); G.add(q) }
  // luces
  const sol = new THREE.DirectionalLight(A.sol, A.isol), focos = []; const prep = (l, t) => { l.castShadow = true; l.shadow.mapSize.set(t, t); const S = l.shadow.camera; S.left = -34; S.right = 34; S.top = 26; S.bottom = -26; S.near = 10; S.far = 190; l.shadow.bias = -.0005; l.shadow.normalBias = .025; l.shadow.radius = 2.2; l.shadow.intensity = noche ? .82 : .92; G.add(l, l.target) }; prep(sol, op.sombra || 2048)
  if (noche) { if ((op.sombra || 2048) > 1024) { const b = new THREE.DirectionalLight(A.sol, A.isol * .72); prep(b, 1024); b.userData.d = new THREE.Vector3(46, 40, 24); focos.push(b) } for (const [x, z, i] of [[-40, -46, 1.25], [42, -44, 1.25], ...(focos.length ? [] : [[46, 24, 1.4]])]) { const c = new THREE.DirectionalLight('#e8f0ff', i); c.position.set(x, z < 0 ? 17 : 36, z); G.add(c) } } else { const rell = new THREE.DirectionalLight('#cfe0ff', .55); rell.position.set(20, 30, -40); G.add(rell) }
  G.add(new THREE.HemisphereLight(A.hemi[0], A.hemi[1], A.hemi[2]))
  // reflejos de ambiente
  const es = new THREE.Scene(); es.add(new THREE.Mesh(cg, cm)); const su = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: '#1f3a1a' })); su.rotation.x = -Math.PI / 2; su.position.y = -6; es.add(su); for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(26, 5, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 5) })); const a = i / 6 * 6.28; l.position.set(Math.cos(a) * 90, 42, Math.sin(a) * 70); l.lookAt(0, 0, 0); es.add(l) } const reflejos = () => { const pm = new THREE.PMREMGenerator(renderer); scene.environment?.dispose(); scene.environment = pm.fromScene(es, .03).texture; pm.dispose() }; reflejos(); scene.environmentIntensity = noche ? .4 : .5;
  scene.fog = new THREE.Fog(A.cielo[2], 170, 520); renderer.toneMappingExposure = A.exp
  // lluvia
  let llu = null; if (op.lluvia) { const n = 2600, P = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (rnd() - .5) * 90, y = rnd() * 26, z = (rnd() - .5) * 70; P.set([x, y, z, x + .1, y - .75, z], i * 6) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const m = new THREE.LineBasicMaterial({ color: '#c9dcf2', transparent: true, opacity: .28 }); m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y = mod(position.y - uT * 19. - (mod(float(gl_VertexID), 2.) > .5 ? -.75 : 0.), 26.) - (mod(float(gl_VertexID), 2.) > .5 ? .75 : 0.);') }; llu = new THREE.LineSegments(g, m); llu.frustumCulled = false; G.add(llu) }
  return { G, sol, A, dir: new THREE.Vector3(...A.dir), ces, reflejos,
    /** foco: centro de interes; radio: tamano de la zona con sombra; cerca: activa las capas de pasto. */
    paso(dt, foco, radio = 34, cerca = false) { for (const l of [sol, ...focos]) { const S = l.shadow.camera; if (S.userData.r !== radio) { S.userData.r = radio; S.left = -radio; S.right = radio; S.top = radio * .78; S.bottom = -radio * .78; S.updateProjectionMatrix(); l.shadow.normalBias = .006 + radio * .0006 } } ces.userData.capas.visible = cerca; if (cerca) ces.userData.u.uF.value.set(foco.x, 0, foco.z); for (const l of focos) { l.target.position.set(foco.x, 0, foco.z); l.position.copy(l.target.position).add(l.userData.d) }
 uT.value += dt; uRed.value.w += dt; val.userData.t.offset.x -= dt * .018; if (G.userData.cinta) G.userData.cinta.offset.x += dt * .02; for (const f of ban) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(uT.value * 6 + p.getX(i) * 11) * p.getX(i) * .16); p.needsUpdate = true } sol.target.position.set(foco.x, 0, foco.z); sol.position.copy(sol.target.position).add(this.dir); if (llu) llu.position.set(foco.x, 0, foco.z) },
    libera() { G.traverse(o => { o.geometry?.dispose(); if (o.material) { for (const k of ['map']) o.material[k]?.dispose(); o.material.dispose() } }); G.removeFromParent(); scene.environment?.dispose() } }
}
