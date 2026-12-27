// Cabello por capas: una rejilla sobre el craneo se repite hacia afuera y cada capa recorta la seccion de las hebras.
// El corte (largos, direccion, rizo, linea de nacimiento) es una lista de numeros por jugador; el rapado pintado en la piel usa la misma funcion.
import * as THREE from '../vendor/three.module.min.js'
import { U16, I16, U8 } from './recursos.js'
const { min, max, sin, cos, hypot, PI } = Math, C = THREE.ShaderChunk
/** al: alto arriba (cm) · la: largo peinado (cm) · px, pz: hacia donde cae · si: alto a los lados · nu: melena en la nuca · li: linea frontal (+ sube) · en: entradas
 *  co: altura del corte entre lados y arriba (0 oreja, 1 coronilla) · du: suavidad de ese paso · ri: rizo · me: mechones · tr: hileras de trenzas · rn, rl, rz: rastas (cantidad, largo, 0 toda la cabeza a 1 solo nuca)
 *  mo: mono (cm) · cr: cresta · pu: desde que altura de hebra va el color de puntas (cp) */
export const BASE = { al: 2, la: 1.5, px: 0, pz: 1, si: .5, nu: 0, li: 0, en: .3, co: .58, du: .22, ri: 0, me: .45, tr: 0, rn: 0, rl: 0, rz: 0, mo: 0, cr: 0, pu: .45 }
export const CORTES = {
  calvo: { al: 0, la: 0, si: 0 }, rapado: { al: .25, la: 0, si: .12, me: 0 }, buzz: { al: .7, la: .2, si: .25, me: .1 },
  corto: { al: 1.6, la: 1.8, pz: 1, px: .3, si: .35 }, flequillo: { al: 1.6, la: 4.2, pz: 1, px: .25, si: .4, li: -.2, en: 0, me: .7 }, texturado: { al: 2.6, la: 1.6, pz: .5, px: .4, si: .3, me: .9, ri: .1 },
  punta: { al: 3, la: 1, pz: .1, px: .2, si: .35, me: .9 }, atras: { al: 1.9, la: 4, pz: -1, si: .7, me: .5 }, tupe: { al: 3.4, la: 3, pz: -.7, px: .4, si: .5, me: .6 }, lado: { al: 2.3, la: 4, pz: .35, px: 1, si: .7, me: .5 },
  clasico: { al: 1.9, la: 3, pz: -.4, px: .9, si: .9, me: .4 }, ondulado: { al: 2.8, la: 3, pz: .7, px: .5, si: .9, ri: .4, me: .8 }, rizado: { al: 3.2, la: 1.5, pz: .6, si: .6, ri: .75, me: .85, en: .1 },
  afroCorto: { al: 1.1, la: 0, si: .3, ri: 1, me: .35, en: .1, du: .36 }, afroMedio: { al: 2.8, la: 0, si: .5, ri: 1, me: .5, en: .1, du: .36 }, afro: { al: 4.2, la: 0, si: 2.6, ri: 1, me: .5, en: .1, co: .3, du: .6 }, ondas: { al: .5, la: 0, si: .25, ri: .8, me: .1, en: .1 },
  trenzas: { al: .55, la: 0, si: .5, tr: 9, me: 0, en: .1 }, rastas: { al: .7, la: 0, si: .4, tr: 9, rn: 34, rl: 11, rz: .15, me: .2 }, medio: { al: 2, la: 5, pz: -.6, px: .7, si: 1.7, nu: 5, me: .75, co: .4, du: .5 }, largo: { al: 1.7, la: 6, pz: -.7, px: .7, si: 1.8, nu: 13, me: .8, co: .4, du: .5 },
  mono: { al: 1.1, la: 5, pz: -1, si: .8, me: .6, mo: 3.2 }, mohicano: { al: 4.5, la: 1, pz: -.4, si: .1, me: .8, cr: 1, co: .75, du: .1 }
}
export const NOMBRES = Object.keys(CORTES)
export const corteDe = L => ({ ...BASE, ...(typeof L.corte === 'string' ? CORTES[L.corte] : CORTES.corto), ...L.pelo })
// vectores del sombreador
export const uCorte = c => ({ uLar: { value: new THREE.Vector4(c.al, c.si, c.nu, c.la) }, uLin: { value: new THREE.Vector4(c.li, c.en, c.co, c.du) }, uDir: { value: new THREE.Vector4(c.px, c.pz, c.cr, c.tr) } })
/** d: distancia a la linea (cm), y: altura 0..1, az: azimut 0..1, lat: |x| en cm. Devuelve alto de hebra (cm), borde y cuanto pertenece a la parte de arriba. */
export const GLSL_CORTE = `uniform vec4 uLar, uLin, uDir;
  vec3 corte( vec3 k, float lat ) { float d = ( k.x - .5 ) * 8., az = k.z, fr = 1. - smoothstep( .20, .36, az ); d -= uLin.x * fr; float e = ( az - .19 ) / .065; d -= uLin.y * 1.6 * exp( - e * e ); e = ( az - .345 ) / .10; d += .95 * exp( - e * e ) + 1.35 * fr; e = ( az - .25 ) / .06; d += .45 * exp( - e * e );
    float co = mix( .46, .97, uLin.z ), up = smoothstep( co - uLin.w * .5, co + uLin.w * .5, k.y + .05 * smoothstep( .3, .0, az ) ); if ( uDir.z > .5 ) up *= smoothstep( 3.1, 2.3, lat );
    float h = mix( uLar.y, uLar.x, up ); return vec3( h, d, up ); }`
let R = null, geos = null
export function cargaCasco(j) { R = { na: j.na, ns: j.ns, cen: j.cen, pos: Float32Array.from(I16(j.pos), v => v / 16000), dat: U8(j.dat), ang: Float32Array.from(I16(j.ang), v => v / 5000), bi: U16(j.bi), bw: U8(j.bw) } }
function indices(pa, ps) { const ix = [], { na, ns, dat } = R, f = (a, s) => a * ns + (s % ns), v = (a, s) => dat[f(a, s) * 3] / 255 > .5 - .017 * 8 / 8 * 1.6; for (let a = 0; a < na - 1; a += pa) for (let s = 0; s < ns; s += ps) { const a2 = min(na - 1, a + pa), q = [[a, s], [a2, s], [a2, s + ps], [a, s + ps]]; if (!q.some(p => v(...p))) continue; ix.push(f(...q[0]), f(...q[1]), f(...q[2])); if (a) ix.push(f(...q[0]), f(...q[2]), f(...q[3])) } return new THREE.BufferAttribute(new Uint16Array(ix), 1) }
const capas = n => new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => n > 1 ? i / (n - 1) : 0), 1)
/** Rejilla del jugador: sigue los rasgos de su craneo. pos/base: malla de piel deformada y original. J: articulacion de la cabeza. */
function rejilla(pos, base, J) {
  const n = R.na * R.ns, p = new Float32Array(R.pos); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = R.bi[i * 3 + k] * 3, w = R.bw[i * 3 + k] / 255; for (let e = 0; e < 3; e++) p[i * 3 + e] += (pos[v + e] - base[v + e]) * w }
  for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) p[i * 3 + e] -= J[e]; return p
}
const ruido = `vec3 h3( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( .1031, .1030, .0973 ) ); q += dot( q, q.yxz + 33.33 ); return fract( ( q.xxy + q.yzz ) * q.zyx ); }
  float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h3( i ).x, h3( i + vec2( 1., 0. ) ).x, f.x ), mix( h3( i + vec2( 0., 1. ) ).x, h3( i + 1. ).x, f.x ), f.y ); }`
// brillo a lo largo de la hebra (Kajiya) en lugar del lobulo de superficie
const BRILLO = (() => { const s = C.lights_physical_pars_fragment, i = s.indexOf('void RE_Direct_Physical'), j = s.indexOf('void RE_IndirectDiffuse_Physical'); return s.slice(0, i) + s.slice(i, j).replace(/reflectedLight\.directSpecular \+= irradiance \* BRDF_GGX[^;]*;/, `{ vec3 H = normalize( directLight.direction + geometryViewDir ); float a = dot( gT, H ), sa = sqrt( max( 0., 1. - a * a ) ), b = dot( normalize( gT + geometryNormal * .18 ), H ), sb = sqrt( max( 0., 1. - b * b ) ); reflectedLight.directSpecular += directLight.color * smoothstep( -.2, .5, dot( geometryNormal, directLight.direction ) ) * ( .030 * pow( sa, 70. ) + ( material.diffuseColor * .8 + .004 ) * pow( sb, 16. ) ) * gMec; }`) + s.slice(j) })()
function material(L, c, uBorde) {
  const col = new THREE.Color(L.pc || '#1d1512'), pun = new THREE.Color(L.cp || L.pc || '#1d1512'); for (const k of [col, pun]) k.setRGB(max(k.r, .010), max(k.g, .0075), max(k.b, .006))
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .75, alphaTest: .38, alphaToCoverage: true, side: THREE.DoubleSide }), u = m.userData.u = { ...uCorte(c), uCen: { value: new THREE.Vector3() }, uRiz: { value: new THREE.Vector4(c.ri, c.me, c.pu, L.cp ? 1 : 0) }, uCol: { value: col }, uPun: { value: pun }, uSem: { value: (L.sem || 0) * 17 }, uSemV: { value: (L.sem || 0) * 40 }, uFad: { value: L.fade || 0 }, uBorde }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = `attribute vec3 dat; attribute vec2 ang; attribute float capa; varying vec3 vDat, vPosC, vFl; varying vec2 vCh; varying float vT, vUp; uniform vec3 uCen; uniform vec4 uRiz; uniform float uSemV;${GLSL_CORTE}\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `
      vDat = dat; vT = capa; vCh = vec2( sin( ang.y ), cos( ang.y ) ) * ang.x * 9.5; vec3 rp = position - uCen; float rr = length( rp ); vec3 rn = rp / rr; vec3 k = corte( dat, abs( rp.x ) * 100. ); k.x *= 1. + uRiz.y * .22 * ( sin( vCh.x * 1.9 + uSemV ) * sin( vCh.y * 1.6 + uSemV * 2. ) + .6 * sin( vCh.x * 4.1 + vCh.y * 3.3 + uSemV ) ); vUp = k.z; float raz = dat.z;
      vec3 fArr = normalize( vec3( uDir.x, .001, uDir.y ) ); vec3 fLad = normalize( vec3( 0., -1., -.45 * smoothstep( .75, .35, raz ) ) ); vec3 fl = mix( fLad, fArr, k.z ); fl = normalize( fl - rn * dot( fl, rn ) + vec3( 1e-4 ) );
      float bor = smoothstep( -.5, 1.6, k.y ), al = k.x * mix( .45, 1., bor ), caida = uLar.z * smoothstep( .42, .62, raz ) * ( 1. - k.z * .6 ), pei = mix( min( uLar.y * 1.2, 1.6 ), uLar.w, k.z ) * mix( .6, 1., bor );
      float grosor = sin( min( 1., capa * 1.25 ) * 1.5708 ) * al * .80 * ( 1. - .35 * uDir.w / 10. );
      vec3 pc = normalize( rn + fl * ( pei * capa * .01 / rr ) ) * ( rr + ( grosor + .04 ) * .01 ); pc += vec3( 0., -1., - .10 ) * caida * .01 * capa * capa + rn * caida * .0012 * capa;
      vec3 objectNormal = normalize( mix( rn, normalize( pc ), .5 ) + fl * .25 * uRiz.y ); vFl = fl; vPosC = pc;
      #ifdef USE_TANGENT
      vec3 objectTangent = vec3( tangent.xyz );
      #endif`).replace('#include <begin_vertex>', 'vec3 transformed = pc + uCen;')
    s.fragmentShader = `varying vec3 vDat, vPosC, vFl; varying vec2 vCh; varying float vT, vUp; uniform vec4 uRiz; uniform vec3 uCol, uPun; uniform float uSem, uBorde, uFad; uniform mat4 modelViewMatrix; vec3 gT = vec3( 0., 1., 0. ), gN = vec3( 0. ); float gMec = 1., gRaiz = 1.;${GLSL_CORTE}${ruido}\n` + s.fragmentShader.replace('#include <lights_physical_pars_fragment>', BRILLO).replace('#include <map_fragment>', `
      vec3 k = corte( vDat, abs( vPosC.x ) * 100. ); vec2 q = vCh; float t = vT; if ( k.x < .32 || k.y < - .4 ) discard; float px = max( length( dFdx( vCh ) ), length( dFdy( vCh ) ) );   // cm por pixel
      float fc = mix( 1.5, 2.9, uRiz.x ) * mix( 1.4, .8, smoothstep( 1., 4., k.x ) ); vec2 ci = floor( q * fc ), cf = fract( q * fc ) - .5; vec3 hc = h3( ci + uSem ); vec2 dc = cf - ( hc.xy - .5 ) * .45;
      float ju = uRiz.y * t * 1.15; vec2 qs = q + dc / fc * ju; float mec = length( dc ) * ( 1. + ju );                                       // las puntas se juntan en mechones
      float gi = uRiz.x * smoothstep( .05, .5, t ); qs += gi * .30 * vec2( cos( t * 9. + hc.z * 6.28 ), sin( t * 9. + hc.z * 6.28 ) );         // rizo: la seccion gira al subir
      float F = 8.5; vec2 g = qs * F, id = floor( g ); vec3 h = h3( id + 7. ); vec2 f = fract( g ) - .5 - ( h.xy - .5 ) * .5; float r = mix( .62, .24, t ), lar = .5 + .5 * h.z, cer = 1. - smoothstep( .35, 1.1, px * F );
      float he = step( t, lar ) * smoothstep( r, r - .22, length( f ) ), me = clamp( 1.25 - t * .85, 0., 1. ); float lm = .62 + .38 * hc.z, vm = 1. - smoothstep( .35, 1.1, px * fc ); float a = mix( me, he, cer * ( 1. - .35 * uRiz.x ) ); a *= mix( 1., smoothstep( .74, .52, mec ), clamp( uRiz.y * t * 1.6, 0., 1. ) * ( 1. - smoothstep( .3, .9, px * fc ) ) );
      a *= mix( 1., smoothstep( lm + .10, lm - .04, t ), clamp( uRiz.y * 1.5, 0., 1. ) ); vec2 fd = normalize( mix( normalize( q + 1e-3 ), uDir.xy + 1e-3, k.z ) ); vec2 ve = vec2( dot( q, vec2( - fd.y, fd.x ) ), dot( q, fd ) ); float v1 = n2( ve * vec2( 5., .7 ) + uSem ), v2 = n2( ve * vec2( 11., 1.3 ) + 9. + uSem ), veta = mix( mix( v1, v2, .5 ), n2( q * 4.5 + 3. ) * .6 + n2( q * 10. + 5. ) * .4, uRiz.x );
      if ( t < .02 ) a = 1.; float ho = h3( floor( q * 6. ) + 3. ).x; float bo = smoothstep( -.12, .30, k.y + ( ho - .5 ) * .35 - t * .25 );
      if ( uDir.w > .5 ) { float w = 15. / uDir.w, s = vPosC.x * 100. / w, c = abs( fract( s + .5 ) - .5 ) * 2.; a = t < .02 ? 1. : a; a *= step( c, .93 - t * .55 ); gN = normalize( vec3( sign( fract( s + .5 ) - .5 ), 0., 0. ) ) * c; float z = q.y * 2.6 + ( fract( s + .5 ) > .5 ? 0. : .5 ); gRaiz *= ( .55 + .6 * abs( sin( z * 3.14159 ) ) ) * ( 1.1 - .75 * c ); }
      if ( k.x < .06 ) a = 0.; a *= bo; a *= smoothstep( .32, .42, k.x ); float baj = smoothstep( .28, .62, vDat.y + ( h.x - .5 ) * .1 ); a *= mix( 1., baj, uFad * ( 1. - k.z ) );
      vec3 co = uCol * mix( 1., .72 + .56 * h.x, cer ) * ( .78 + .44 * hc.z ) * ( .45 + 1.1 * veta ); if ( uRiz.w > .5 ) co = mix( co, uPun * ( .75 + .5 * h.y ), smoothstep( uRiz.z, uRiz.z + .3, t + ( hc.y - .5 ) * .25 ) * smoothstep( .3, .8, k.z ) );
      gRaiz *= mix( .30, 1.12, smoothstep( 0., .85, t ) ) * mix( 1., .62, smoothstep( .15, .6, mec ) * uRiz.y ); gMec = .15 + 1.5 * veta * veta * ( .5 + hc.x ); diffuseColor = vec4( co * gRaiz * 1.15, a );`)
      .replace('#include <normal_fragment_maps>', `if ( ! gl_FrontFacing ) normal = - normal; { vec3 fv = normalize( ( modelViewMatrix * vec4( vFl, 0. ) ).xyz ); vec3 bt = normalize( cross( fv, normal ) ); normal = normalize( normal + ( bt * dc.x + fv * dc.y * .5 ) * uRiz.y * .9 + bt * ( h.x - .5 ) * .5 * cer + bt * ( v1 - .5 ) * 1.1 * ( 1. - uRiz.x ) + ( bt * ( n2( q * 4.5 + 3. ) - .5 ) + fv * ( n2( q * 4.5 + 31. ) - .5 ) ) * 1.8 * uRiz.x + ( modelViewMatrix * vec4( gN, 0. ) ).xyz * .8 ); gT = normalize( fv + normal * ( .15 + uRiz.x * ( hc.x - .5 ) * 2. ) ); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix( .55, 1., vT ); reflectedLight.indirectSpecular *= .12 * vT;')
      .replace('#include <opaque_fragment>', 'float fr = pow( 1. - saturate( abs( dot( normalize( vViewPosition ), normal ) ) ), 3. ); outgoingLight += diffuseColor.rgb * fr * uBorde * vT * .5;\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'hebras1'; return m
}
/** Rastas, trenzas sueltas y mono: tubos rigidos a la cabeza. */
function tubos(c, p, sem, L) {
  let s = Math.floor(sem * 1e6) + 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, P = [], N = [], K = [], I = [], cen = R._c
  const tubo = (pts, rad, col0) => { const n = pts.length, k = 6, b = P.length / 3; for (let i = 0; i < n; i++) { const a = pts[max(0, i - 1)], d = pts[min(n - 1, i + 1)], t = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]).normalize(), u = new THREE.Vector3(.3, .2, 1).cross(t).normalize(), v = t.clone().cross(u), r = rad(i / (n - 1), i); for (let j = 0; j < k; j++) { const w = j / k * 2 * PI + i * .5, x = u.x * cos(w) + v.x * sin(w), y = u.y * cos(w) + v.y * sin(w), z = u.z * cos(w) + v.z * sin(w); P.push(pts[i][0] + x * r, pts[i][1] + y * r, pts[i][2] + z * r); N.push(x, y, z); K.push(i / (n - 1), .7 + .5 * (i % 2) * col0); if (i < n - 1) { const q = b + i * k + j, o = b + i * k + (j + 1) % k; I.push(q, o, q + k, o, o + k, q + k) } } } }
  const ras = []; for (let i = 0; i < R.na * R.ns; i++) { const th = R.ang[i * 2], az = R.dat[i * 3 + 2] / 255, y = R.dat[i * 3 + 1] / 255; if (R.dat[i * 3] / 255 > .56 && th < 1.9 && (c.rz < .5 ? y > (c.si < .3 ? .84 : .45) : az > .5) && az > c.rz * .9) ras.push(i) }
  for (let k = 0; k < c.rn && ras.length; k++) {
    const i = ras[rnd() * ras.length | 0] * 3, a = [p[i], p[i + 1], p[i + 2]], n = [a[0] - cen[0], a[1] - cen[1], a[2] - cen[2]], l = hypot(...n), len = c.rl * .01 * (.75 + rnd() * .5), M = 13, h = len / (M - 1), q = [a]; let d = [n[0] / l + c.px * .5, n[1] / l * .7, n[2] / l + c.pz * .5 * (c.rz < .5 ? 1 : 0)]; const cu = (rnd() - .5) * .5
    for (let m = 1; m < M; m++) { const o = q[m - 1]; d = [d[0] + cu * .12, d[1] - .55, d[2] + cu * .1]; const w = hypot(...d); d = d.map(x => x / w); let x = [o[0] + d[0] * h, o[1] + d[1] * h, o[2] + d[2] * h]; const e = [x[0] - cen[0], x[1] - cen[1], x[2] - cen[2]], v = hypot(e[0] * 1.08, e[1] * .9, e[2] * .92), mi = .098 + (k % 4) * .002; if (v < mi && x[1] > cen[1] - .11) x = [cen[0] + e[0] * mi / v, cen[1] + e[1] * mi / v, cen[2] + e[2] * mi / v]; q.push(x) } tubo(q, (t, m) => (.0056 + (m % 2) * .0011) * (1 - t * .35), 1)
  }
  if (c.mo) { const r = c.mo * .01, o = [cen[0], cen[1] + .062, cen[2] - .098]; for (let k = 0; k < 9; k++) { const q = [], g = k * .7; for (let m = 0; m < 11; m++) { const w = m / 10 * 2 * PI, e = r * .52; const x = cos(w) * e, y = sin(w) * e * cos(g), z = sin(w) * e * sin(g); q.push([o[0] + x, o[1] + y, o[2] + z]) } tubo(q, () => r * .42, .4) } }
  if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const a = new THREE.Color(L.pc || '#1d1512'), b = new THREE.Color(L.cp || L.pc || '#1d1512'), col = []; for (let i = 0; i < K.length; i += 2) { const w = L.cp ? min(1, max(0, (K[i] - .35) * 3)) : 0, f = K[i + 1] * 1.3; col.push((a.r + (b.r - a.r) * w) * f, (a.g + (b.g - a.g) * w) * f, (a.b + (b.b - a.b) * w) * f) } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }))
}
/** Vincha: anillo inclinado que sigue el craneo y aprieta el cabello. fina: banda negra sobre el pelo; ancha: a la altura de la frente. */
function banda(p, color, fina, k) {
  const c = R._c, y0 = c[1] + (fina ? .047 : .034), pe = fina ? .42 : .20, P = [], al = fina ? .0032 : .0085, { na, ns } = R, F = (i) => p[i * 3 + 1] - y0 - pe * (p[i * 3 + 2] - c[2] - .06), I = []
  for (let s = 0; s < ns; s++) { let a = 1; while (a < na - 1 && F(a * ns + s) > 0) a++; const i = (a - 1) * ns + s, j = a * ns + s, u = F(i) / (F(i) - F(j) || 1), q = [0, 1, 2].map(e => p[i * 3 + e] + (p[j * 3 + e] - p[i * 3 + e]) * u), d = q.map((v, e) => v - c[e]), l = hypot(...d), y = min(1, max(0, (R.dat[i * 3 + 1] / 255 - .41) / .5)), sa = fina ? .003 + (k.si + (k.al - k.si) * y * y * (3 - 2 * y)) * (R.dat[i * 3] > 118 ? .0098 : 0) : .003 + k.si * .0085; for (const [h, o] of [[-al, sa * .6], [-al * .7, sa], [al * .7, sa], [al, sa * .6]]) P.push(q[0] + d[0] / l * o, q[1] + d[1] / l * o + h, q[2] + d[2] / l * o); const t = (s + 1) % ns; for (let k = 0; k < 3; k++) I.push(s * 4 + k, t * 4 + k, s * 4 + k + 1, t * 4 + k, t * 4 + k + 1, s * 4 + k + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: .85, side: THREE.DoubleSide }))
}
/** Cabello completo de un jugador; se cuelga del hueso de la cabeza. */
export class Pelo {
  constructor(L, pos, base, J, uBorde) {
    const c = this.c = corteDe(L), p = rejilla(pos, base, J); R._c = R.cen.map((v, e) => v - J[e]); this.grupo = new THREE.Group(); this.capas = []; geos ??= { d: new THREE.BufferAttribute(new Uint8Array(R.dat), 3, true), a: new THREE.BufferAttribute(R.ang, 2), i: [indices(1, 1), indices(2, 2)] }
    if (max(c.al, c.si, c.nu) > .3) { const m = this.mat = material(L, c, uBorde), alto = max(c.al, c.si, c.la * .8, c.nu); m.userData.u.uCen.value.set(...R._c); const pa = new THREE.BufferAttribute(p, 3), nc = [Math.round(min(24, 8 + alto * 4.5)), alto > 1.5 ? 5 : 3]
      for (const l of [0, 1]) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', pa); g.setAttribute('dat', geos.d); g.setAttribute('ang', geos.a); g.setIndex(geos.i[l]); g.setAttribute('capa', capas(nc[l])); g.instanceCount = nc[l]; const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; q.visible = !l; this.grupo.add(q); this.capas.push(q) } }
    if (c.rn || c.mo) { const t = this.tubos = tubos(c, p, L.sem || .3, L); if (t) { t.castShadow = true; t.frustumCulled = false; this.grupo.add(t) } }
    if (L.vincha) { this.banda = banda(p, L.vincha, /^#[01]/.test(L.vincha), c); this.grupo.add(this.banda) }
  }
  lod(n) { this.capas.forEach((q, i) => { q.visible = i === n }) }
  libera() { this.capas.forEach(q => q.geometry.dispose()); this.mat?.dispose(); if (this.tubos) { this.tubos.geometry.dispose(); this.tubos.material.dispose() } if (this.banda) { this.banda.geometry.dispose(); this.banda.material.dispose() } }
}
