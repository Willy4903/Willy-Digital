// Materiales de los personajes: piel con dispersion, ojos, tela deportiva, chimpunes y cabello. Tambien compone en GPU la textura de cada rostro.
import * as THREE from '../vendor/three.module.min.js'
import { textura, hex } from './recursos.js'
const C = THREE.ShaderChunk
export const uBorde = { value: .35 }, uTiempo = { value: 0 }
// curva filmica propia (Uchimura 2017): contraste de transmision deportiva sin virar los colores
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 x ) { x *= toneMappingExposure; const float P = 1., a = 1.06, m = .20, l = .36, c = 1.28; const float l0 = ( P - m ) * l / a, S0 = m + l0, S1 = m + a * l0, C2 = a * P / ( P - S1 ); vec3 w0 = 1. - smoothstep( 0., m, x ), w2 = step( m + l0, x ), w1 = 1. - w0 - w2; vec3 T = m * pow( x / m, vec3( c ) ), S = P - ( P - S1 ) * exp( - C2 / P * ( x - S0 ) ), L = m + a * ( x - m ); vec3 o = T * w0 + L * w1 + S * w2; float y = dot( o, vec3( .2126, .7152, .0722 ) ); return saturate( mix( vec3( y ), o, 1.04 - .16 * smoothstep( .75, 1., y ) ) ); }`)
if (!C.tonemapping_pars_fragment.includes('Uchimura') && !C.tonemapping_pars_fragment.includes('S0 = m + l0')) console.warn('materiales: curva de tono no aplicada')
// ---------- piezas comunes ----------
const MARCO = `
mat3 marcoUV( vec3 P, vec3 n, vec2 u ) { vec3 q0 = dFdx( P ), q1 = dFdy( P ); vec2 s0 = dFdx( u ), s1 = dFdy( u ); vec3 a = cross( q1, n ), b = cross( n, q0 ); vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max( dot( T, T ), dot( B, B ) ), k = d == 0. ? 0. : inversesqrt( d ); return mat3( T * k, B * k, n ); }`
const DEF = n => `
uniform highp sampler2D uDef; vec3 defo( int e ) { int i = gl_VertexID; return texelFetch( uDef, ivec2( i & 1023, ( i >> 10 ) + e * ${n} ), 0 ).xyz; }`
/** Textura con los desplazamientos por vertice de cada deformacion (compartida por todas las figuras). */
export function texDef(n, lista) {
  const filas = Math.ceil(n / 1024), d = new Uint16Array(1024 * filas * lista.length * 4)
  lista.forEach((m, e) => { if (m) for (let i = 0, j = 0; i < m.i.length; i++, j += 3) { const o = (m.i[i] + e * filas * 1024) * 4; for (let k = 0; k < 3; k++) d[o + k] = THREE.DataUtils.toHalfFloat(m.d[j + k] * m.s) } })
  const t = new THREE.DataTexture(d, 1024, filas * lista.length, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; t.userData = { filas }; return t
}
// luz directa con difusion envolvente: el rojo penetra mas que el azul
const REPIEL = C.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;', `float dNL = dot( geometryNormal, directLight.direction ); float dotNL = saturate( dNL ); vec3 irradiance = dotNL * directLight.color; vec3 irrPiel = saturate( ( dNL + gDisp ) / ( 1. + gDisp ) ) * directLight.color;`)
const conDifusa = s => { const i = s.indexOf('void RE_Direct_Physical'), j = s.indexOf('void RE_IndirectDiffuse_Physical'), m = s.slice(i, j); return s.slice(0, i) + m.replace(/reflectedLight\.directDiffuse \+= irradiance/, 'reflectedLight.directDiffuse += irrPiel') + s.slice(j) }
const SOMBRA = C.lights_fragment_begin.replace(/(directionalLightShadow = directionalLightShadows\[ i \];\s*directLight\.color \*= \( directLight\.visible && receiveShadow \) \? )(getShadow\([\s\S]*?\)) : 1\.0;/, '$1sombraC( $2 ) : vec3( 1.0 );')
if (!SOMBRA.includes('sombraC') || !REPIEL.includes('irrPiel')) console.warn('materiales: cambio la version de three')
// ---------- composicion del rostro ----------
const RAMPA = [[0, 238, 196, 172], [.18, 228, 180, 150], [.35, 211, 160, 126], [.5, 184, 132, 98], [.65, 148, 100, 70], [.8, 110, 72, 50], [.92, 82, 54, 39], [1, 62, 42, 33]]
export function tonoPiel(t) { let i = 1; while (i < RAMPA.length - 1 && RAMPA[i][0] < t) i++; const a = RAMPA[i - 1], b = RAMPA[i], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * u) }
const CEJAS = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]
let comp = null, R = null, tam = 1024
export const usaRenderer = (r, t = 1024) => { R = r; tam = t; comp = null }
function compositor() {
  const T = n => ({ value: textura(n) }), m = new THREE.ShaderMaterial({
    uniforms: { a: T('piel_clara'), b: T('piel_oscura'), c: T('piel_asia'), d: T('piel_mayor'), mBar: T('m_barba'), mCra: T('m_craneo'), mCe: { value: null }, tes: { value: textura('tesela', { rep: 1, an: 1 }) }, W: { value: new THREE.Vector4() }, T: { value: new THREE.Vector3() }, pc: { value: new THREE.Vector3() }, bc: { value: new THREE.Vector3() }, cc: { value: new THREE.Vector3() }, lab: { value: new THREE.Vector4() }, bar: { value: new THREE.Vector4() }, cra: { value: new THREE.Vector4() }, cej: { value: new THREE.Vector4() }, sem: { value: new THREE.Vector4() } },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }', depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 u; uniform sampler2D a, b, c, d, mBar, mCra, mCe, tes; uniform vec4 W, lab, bar, cra, cej, sem; uniform vec3 T, pc, bc, cc;
    float h1( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
    void main() {
      vec3 q = ( texture2D( a, u ).rgb * W.x + texture2D( b, u ).rgb * W.y + texture2D( c, u ).rgb * W.z + texture2D( d, u ).rgb * W.w ) * 2.;
      q = 1. + ( q - 1. ) * 1.25; float rub = exp( -dot( ( u - vec2( .64, .28 ) ) * 5.5, ( u - vec2( .64, .28 ) ) * 5.5 ) ) + exp( -dot( ( u - vec2( .64, .72 ) ) * 5.5, ( u - vec2( .64, .72 ) ) * 5.5 ) ) + .8 * exp( -dot( ( u - vec2( .57, .5 ) ) * vec2( 8., 13. ), ( u - vec2( .57, .5 ) ) * vec2( 8., 13. ) ) );
      q *= mix( vec3( 1. ), vec3( 1.05, .93, .92 ), rub * .75 ); vec3 col = q * T;
      vec3 cr = texture2D( mCra, u ).rgb, ba = texture2D( mBar, u ).rgb; vec2 v = u.yx; vec3 t1 = texture2D( tes, v * 5.3 + sem.x ).rgb, t2 = texture2D( tes, v * 9.7 + sem.y ).rgb, t3 = texture2D( tes, v * 2.1 ).rgb;
      col *= .955 + .09 * t3.b * t1.b;                                                             // moteado fino
      for ( int i = 0; i < 5; i ++ ) { float f = float( i ) + sem.z * 31.; vec2 p = vec2( .4 + h1( f ) * .5, .2 + h1( f + 9. ) * .6 ); col *= 1. - .5 * step( h1( f + 3. ), .55 ) * smoothstep( .0042, .0016, length( ( u - p ) * vec2( 1., 1.1 ) ) ); }   // lunares
      float lb = cr.b * lab.x; vec3 lc = vec3( T.r * .80 + .05, T.g * .60, T.b * .62 ); col = mix( col, lc * dot( col, vec3( .3333 ) ) / dot( T, vec3( .3333 ) ), lb );
      // cuero cabelludo rapado y degradado
      float pelo = 0., s = cr.r * cra.x; if ( s > 0. ) { float alt = cr.g; if ( cra.y > 0. ) s *= clamp( ( alt - .3 - cra.y * .12 ) / .3, .1 * ( 1. - cra.y ) + .04, 1. );
        float pl = max( t1.r, t2.g ); float k = .55 + .75 * t2.r; if ( cra.z > 0. ) { float y = abs( fract( u.y * cra.z * 1.7 ) - .5 ) * 2.; if ( y > .8 ) s *= .3; else k *= .8 + .5 * ( 1. - y ) * ( .6 + .4 * sin( u.x * 900. ) ); }
        float al = clamp( s * ( .52 + .62 * pl ), 0., 1. ); col = mix( col, pc * k, al ); pelo = max( pelo, s ); }
      // barba: sombra + hebras
      float B = clamp( ba.r * bar.x + ba.g * bar.y + ba.b * bar.z, 0., 1. ); if ( B > .01 ) { float he = max( t1.r, t2.r * .9 ), den = smoothstep( .9 - B * .95, 1.12 - B * .8, he * .75 + .25 * t1.g ); float al = clamp( B * B * .62 + den * ( .3 + .65 * B ), 0., .96 ); col = mix( col, bc * ( .55 + .8 * t2.g * t1.r + .25 * he ), al ); pelo = max( pelo, al ); }
      // cejas
      vec3 ce = texture2D( mCe, u ).rgb; float e = clamp( dot( ce, cej.xyz ) * 1.2 * cej.w, 0., 1. ); col = mix( col, mix( cc, col * .55, .22 ) * ( .75 + .6 * t2.g ), smoothstep( .05, .95, e ) * .80 ); pelo = max( pelo, e );
      col = clamp( col, 0., 1. ); gl_FragColor = vec4( mix( col / 12.92, pow( ( col + .055 ) / 1.055, vec3( 2.4 ) ), step( .04045, col ) ), 1. - pelo ); }` })
  const e = new THREE.Scene(), mq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mq.frustumCulled = false; e.add(mq); return { m, e, cam: new THREE.Camera() }
}
/** Compone el rostro de un jugador (tono, rasgos, barba, cejas, rapado) en una textura propia. */
export function componeRostro(L) {
  const tam_ = L.estrella || tam < 1024 ? tam : 768; comp ??= compositor(); const u = comp.m.uniforms, T = tonoPiel(L.t), osc = Math.min(1, Math.max(0, (L.t - .5) / .25)), asi = Math.min(1, L.asi || 0), edad = Math.min(1, L.edad || 0), v3 = a => a.map(x => x / 255), pc = L.pc || '#1d1512', bc = L.bc || pc, [bm, bch, bj] = L.barba || [0, 0, 0], ci = CEJAS[(L.ceja ?? 2) % 6]
  u.W.value.set((1 - osc) * (1 - asi) * (1 - edad), osc, (1 - osc) * asi, (1 - osc) * (1 - asi) * edad); u.T.value.fromArray(v3(T)); u.pc.value.fromArray(v3(hex(pc))); u.bc.value.fromArray(v3(hex(bc))); u.cc.value.fromArray(v3(hex(L.cc || pc)))
  u.lab.value.set(L.labio ?? .35, 0, 0, 0); u.bar.value.set(bj, bch, bm, 0); u.cra.value.set(L.craneo ?? 1, L.fade || 0, L.trenzas || 0, 0); u.mCe.value = textura(ci[0] ? 'm_cejas2' : 'm_cejas1'); const w = [0, 0, 0]; w[ci[1]] = 1; u.cej.value.set(...w, L.cejaF ?? 1); let h = 0; for (const c of JSON.stringify(L.m || {})) h = (h * 31 + c.charCodeAt(0)) >>> 0; u.sem.value.set(h % 97 / 97, h % 89 / 89, h % 83 / 83, 0)
  const rt = new THREE.WebGLRenderTarget(tam_, tam_, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, anisotropy: 4 }), pr = R.getRenderTarget(), tm = R.toneMapping, xs = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(rt); R.render(comp.e, comp.cam); R.setRenderTarget(pr); R.toneMapping = tm; R.shadowMap.autoUpdate = xs; return rt
}
// ---------- piel ----------
const OJOS = [[.085, .042, .02], [.17, .085, .032], [.16, .27, .40], [.17, .23, .11], [.27, .31, .32]]
export function matPiel(L, rostro, def, o = {}) {
  const T = tonoPiel(L.t).map(x => x / 255), g = new THREE.Color(o.guantes || '#000'), mg = new THREE.Color(o.manga || '#000'), osc = Math.min(1, Math.max(0, (L.t - .4) / .4))
  const u = { uCuerpo: { value: textura('piel_cuerpo') }, uTatT: { value: textura('tatuaje') }, uNR: { value: textura('n_rostro') }, uNM: { value: textura('n_mayor') }, uTes: { value: textura('tesela', { rep: 1, an: 1 }) }, uDef: { value: def }, uTono: { value: new THREE.Vector3(...T) }, uTat: { value: new THREE.Vector2(L.tatI || 0, L.tatD || 0) }, uGua: { value: g }, uMan: { value: o.guantes ? 1 : 0 }, uMg: { value: mg }, uMgl: { value: o.manga ? 1 : 0 }, uEdad: { value: (L.edad || 0) * .5 }, uOjo: { value: new THREE.Vector3(...OJOS[L.ojo || 0]) }, uMira: { value: new THREE.Vector2() }, uE: { value: new Float32Array(6) }, uDed: { value: new THREE.Vector4() }, uComp: { value: new THREE.Vector2(L.fuerte || 0, L.delgado || 0) }, uSudor: { value: .25 }, uOsc: { value: osc }, uBorde }
  const m = new THREE.MeshStandardMaterial({ map: rostro, roughness: .5 }); m.userData.u = u
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = `attribute vec4 aux; varying vec4 vAux; varying vec3 vPosO; uniform float uE[ 6 ], uMan, uMgl; uniform vec4 uDed; uniform vec2 uComp;${DEF(def.userData.filas)}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAux = aux; vPosO = position; float tgv = aux.y * 4.25;
      if ( tgv < .5 || tgv > 2.5 ) for ( int i = 0; i < 6; i ++ ) if ( uE[ i ] > .002 ) transformed += defo( i ) * uE[ i ];
      if ( tgv > .5 && tgv < 2.5 ) { vec2 dd = position.x > 0. ? uDed.xy : uDed.zw; if ( dd.x > .002 ) transformed += defo( 6 ) * dd.x; if ( dd.y > .002 ) transformed += defo( 7 ) * dd.y; }
      if ( uComp.x > .01 ) transformed += defo( 8 ) * uComp.x; if ( uComp.y > .01 ) transformed += defo( 9 ) * uComp.y;
      if ( tgv > 1.5 && tgv < 2.5 ) transformed += objectNormal * .0055 * uMan; else if ( abs( position.x ) > .17 && position.y > .1 && tgv < 1.5 && tgv > .5 ) transformed += objectNormal * .005 * uMgl;`)
    s.fragmentShader = `varying vec4 vAux; varying vec3 vPosO; uniform sampler2D uCuerpo, uTatT, uNR, uNM, uTes; uniform vec3 uTono, uGua, uMg, uOjo; uniform vec2 uTat, uMira; uniform float uMan, uMgl, uEdad, uBorde, uSudor, uOsc; vec3 gDisp = vec3( 0. ); float gRug = .5, gEsp = 1.;
      vec3 sombraC( float s ) { return mix( vec3( s ), pow( vec3( max( s, 0. ) ), vec3( .55, .95, 1.1 ) ), step( .001, gDisp.x ) ); }${MARCO}\n` + s.fragmentShader.replace('#include <lights_physical_pars_fragment>', conDifusa(REPIEL)).replace('#include <lights_fragment_begin>', SOMBRA)
      .replace('#include <map_fragment>', `
      float tg = vAux.y * 4.25; bool ojo = tg > 2.5, cara = tg < .5, tela = false; vec3 piel;
      if ( ojo ) { vec2 d = ( vMapUv - .5 ) * 7.46, e = d - uMira; float r = length( e ), a = atan( e.y, e.x );   // unidades: radio del iris
        float fib = .5 + .5 * sin( a * 37. + sin( a * 13. ) * 3. + r * 9. ), fi2 = .5 + .5 * sin( a * 83. + cos( a * 29. ) * 4. ); vec3 iris = uOjo * ( .5 + .8 * fib * fi2 + .7 * smoothstep( .85, .42, r ) ) * ( 1. - .82 * smoothstep( .74, 1.02, r ) ); iris *= .7 + .9 * smoothstep( .2, -.8, e.y );
        vec3 bl = vec3( .56, .515, .475 ) * ( 1. - .3 * smoothstep( 1., 2.2, abs( d.x ) ) ); bl = mix( bl, vec3( .46, .22, .18 ), .6 * smoothstep( 1.5, 2.3, abs( d.x ) ) + .12 * smoothstep( .6, 1., texture2D( uTes, d * .07 ).g ) );
        piel = mix( iris, bl, smoothstep( .93, 1.07, r ) ) * ( smoothstep( .30, .42, r ) * .975 + .025 ); piel *= mix( 1., .40, smoothstep( .05, .95, d.y ) ) * mix( 1., .72, smoothstep( -.55, -1., d.y ) ); piel += vec3( .75 ) * smoothstep( .16, .07, length( e - vec2( -.34, .38 ) ) ); gRug = .1; gDisp = vec3( .12, .06, .04 ); }
      else if ( cara ) { vec4 tm = texture2D( map, vMapUv ); piel = tm.rgb; float br = texture2D( uNR, vMapUv ).b; float po = texture2D( uTes, vMapUv * 5. ).b; gRug = mix( .56, .40, br ) - .05 * uOsc + ( .5 - po ) * .10; gRug = mix( gRug, .27, uSudor * smoothstep( .35, .8, texture2D( uTes, vMapUv * 1.7 ).b * .7 + br * .5 ) ); gDisp = mix( vec3( .44, .17, .09 ), vec3( .26, .12, .08 ), uOsc ) * ( .3 + .7 * tm.a ); gRug = mix( .82, gRug, tm.a ); gEsp = mix( .35, 1., tm.a ); }
      else { vec3 d = texture2D( uCuerpo, vMapUv ).rgb * 2.; float mo = texture2D( uTes, vMapUv * 7. ).b; vec3 q = uTono * ( 1. + ( d - 1. ) * 1.35 ) * ( .95 + .08 * mo ); float ti = texture2D( uTatT, vMapUv ).r * ( vPosO.x > 0. ? uTat.x : uTat.y ); q = mix( q, q * vec3( .16, .20, .27 ) + vec3( .02, .025, .035 ), min( ti * .95, .88 ) ); piel = pow( max( q, 0. ), vec3( 2.2 ) ); gRug = mix( .55, .33, uSudor * smoothstep( .4, .75, mo ) ); gDisp = mix( vec3( .36, .15, .08 ), vec3( .22, .11, .07 ), uOsc );
        if ( uMan > .5 && tg > 1.5 ) { piel = uGua * ( .75 + .5 * mo ); gRug = .85; gDisp = vec3( 0. ); tela = true; } else if ( uMgl > .5 && abs( vPosO.x ) > .17 && vPosO.y > .1 ) { piel = uMg; gRug = .82; gDisp = vec3( 0. ); tela = true; } }
      diffuseColor.rgb = piel;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;')
      .replace('#include <normal_fragment_maps>', `
      if ( ! ojo && ! tela ) { mat3 tb = marcoUV( - vViewPosition, normal, vMapUv ); vec2 n2 = vec2( 0. ); float cer = 1. - smoothstep( .0012, .006, length( fwidth( vMapUv ) ) ); if ( cara ) { n2 = ( texture2D( uNR, vMapUv ).xy * 2. - 1. ) * .5 + ( texture2D( uNM, vMapUv ).xy * 2. - 1. ) * uEdad; }
        if ( cer > .01 ) { vec2 k = vMapUv * ( cara ? 5. : 8. ); float p0 = texture2D( uTes, k ).b; n2 += vec2( p0 - texture2D( uTes, k + vec2( .004, 0. ) ).b, p0 - texture2D( uTes, k + vec2( 0., .004 ) ).b ) * .22 * cer; } normal = normalize( tb * vec3( n2, 1. ) ); }`)
      .replace('#include <aomap_fragment>', `float ao = vAux.x; vec3 aoc = ojo ? vec3( .72 ) : pow( vec3( ao ), vec3( .72, 1.02, 1.12 ) ); reflectedLight.indirectDiffuse *= aoc; reflectedLight.indirectSpecular *= ( ojo ? .22 : ao * mix( .55, 1., ao ) ) * gEsp; if ( ! ojo ) { reflectedLight.directDiffuse *= mix( vec3( 1. ), aoc, .4 ); reflectedLight.directSpecular *= mix( 1., ao, .7 ) * gEsp; }`)
      .replace('#include <opaque_fragment>', `float fr = pow( 1. - saturate( dot( normalize( vViewPosition ), normal ) ), 4. ); if ( ! ojo ) outgoingLight += diffuseColor.rgb * fr * uBorde * ( .4 + .6 * vAux.x );\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'piel2'; return m
}
// ---------- uniforme ----------
export function matKit(mapa, dorsal, def, o = {}) {
  const u = { uDor: { value: dorsal }, uBot: { value: new THREE.Color(o.bot || '#e8e8e8') }, uBot2: { value: new THREE.Color(o.bot2 || '#1b1b1f') }, uNK: { value: textura('n_ropa', { an: 8 }) }, uTej: { value: textura('tejido', { rep: 1, an: 8 }) }, uDef: { value: def }, uComp: { value: new THREE.Vector2(o.fuerte || 0, o.delgado || 0) }, uVel: { value: new THREE.Vector3() }, uFase: { value: Math.random() * 60 }, uCap: { value: new THREE.Vector4(0, 0, 0, 0) }, uPecho: { value: o.pecho ? 1 : 0 }, uSuc: { value: 0 }, uTes: { value: textura('tesela', { rep: 1, an: 1 }) }, uBorde, uTi: uTiempo }
  const m = new THREE.MeshStandardMaterial({ map: mapa, roughness: .8, side: THREE.DoubleSide }); m.userData.u = u
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = `attribute vec4 aux; varying vec4 vAux; varying vec3 vPosO; uniform vec3 uVel; uniform vec2 uComp; uniform float uTi, uFase;${DEF(def.userData.filas)}\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float sl = aux.z, vv = min( length( uVel ), 9.5 ), am = sl * ( .0025 + .0017 * vv ), f1 = position.y * 26. + position.x * 7. - uTi * ( 5. + vv * 1.5 ) + uFase, f2 = position.y * 43. - position.x * 19. + position.z * 23. - uTi * ( 7. + vv * 2.4 ); float on = ( sin( f1 ) + .55 * sin( f2 ) ) * am; vec3 gr = ( vec3( 7., 26., 0. ) * cos( f1 ) + .55 * vec3( -19., 43., 23. ) * cos( f2 ) ) * am; objectNormal = normalize( objectNormal - ( gr - objectNormal * dot( gr, objectNormal ) ) );`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vAux = aux; vPosO = position; transformed += normal * on; if ( vv > .3 ) { vec3 dv = uVel / vv; transformed -= dv * sl * vv * vv * .00042 * ( .55 + .45 * sin( f1 * .37 ) ); }
      if ( uComp.x > .01 ) transformed += defo( 0 ) * uComp.x; if ( uComp.y > .01 ) transformed += defo( 1 ) * uComp.y;`)
    s.fragmentShader = `varying vec4 vAux; varying vec3 vPosO; uniform sampler2D uDor, uNK, uTej, uTes; uniform vec3 uBot, uBot2; uniform vec4 uCap; uniform float uBorde, uPecho, uSuc; float gRug = .8, gAo = 1.;${MARCO}
      vec4 dor( vec2 p, vec2 a, vec2 b, vec2 c, vec2 d, vec2 gx, vec2 gy ) { vec2 q = ( p - a ) / ( b - a ); if ( q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. ) return vec4( 0. ); vec2 k = ( d - c ) / ( b - a ) / vec2( 512., 640. ); vec2 t = ( c + q * ( d - c ) ) / vec2( 512., 640. ); return textureGrad( uDor, vec2( t.x, 1. - t.y ), gx * k * vec2( 1., -1. ), gy * k * vec2( 1., -1. ) ); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
      float tg = floor( vAux.y * 6.375 + .5 ); vec2 px = vec2( vMapUv.x, 1. - vMapUv.y ) * 2048., gx = dFdx( px ), gy = dFdy( px ); vec4 nk = texture2D( uNK, vMapUv ); gAo = nk.b * vAux.x; vec3 tj = texture2D( uTej, vMapUv * 42. ).rgb;
      if ( tg < 2.5 ) { vec4 d = vec4( 0. ); if ( gl_FrontFacing ) { d = dor( px, vec2( 1100., 176. ), vec2( 1540., 614. ), vec2( 0. ), vec2( 512., 510. ), gx, gy ); d += dor( px, vec2( 494., 1838. ), vec2( 628., 1972. ), vec2( 64., 530. ), vec2( 192., 640. ), gx, gy ); if ( uPecho > .5 ) d += dor( px, vec2( 378., 466. ), vec2( 502., 575. ), vec2( 320., 530. ), vec2( 448., 640. ), gx, gy ); }
        diffuseColor.rgb = diffuseColor.rgb * ( 1. - d.a ) + d.rgb; if ( uCap.w > .5 && px.x > 4. && px.x < 744. && px.y > 1226. && px.y < 1312. && tg < 1.5 ) { diffuseColor.rgb = uCap.rgb; gAo *= smoothstep( 1226., 1232., px.y ) * smoothstep( 1312., 1306., px.y ) * .5 + .5; }
        gRug = .70 + .14 * tj.b; diffuseColor.rgb *= .90 + .10 * tj.b; if ( ! gl_FrontFacing ) diffuseColor.rgb *= .5; }
      else if ( tg < 3.5 ) { gRug = .92; diffuseColor.rgb *= .86 + .14 * nk.b; }
      else { vec3 k = diffuseColor.rgb; float up = tg > 4.5 ? 0. : smoothstep( .3, .7, k.r ); vec3 su = mix( vec3( .03 ), uBot2 * .75, .5 ); diffuseColor.rgb = mix( su, mix( uBot, uBot2, min( k.g, 1. ) * .92 ), up ) * ( 1. - .5 * k.b ); gRug = mix( .5, .34, up ); }
      if ( uSuc > .01 ) { float z = tg < 1.5 ? smoothstep( .35, .1, vPosO.y ) * .5 : tg < 2.5 ? .9 : 1.; float no = texture2D( uTes, px / 900. ).b * .6 + texture2D( uTes, px / 2300. + .4 ).b * .6; float su = z * uSuc * smoothstep( .62, .95, no + uSuc * .28 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .075, .085, .022 ) + diffuseColor.rgb * .12, su * .62 ); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;')
      .replace('#include <normal_fragment_maps>', `{ mat3 tb = marcoUV( - vViewPosition, normal, vMapUv ); if ( ! gl_FrontFacing ) { tb[ 0 ] *= -1.; tb[ 1 ] *= -1.; } vec2 n2 = ( nk.xy * 2. - 1. ) * 1.18; if ( tg < 2.5 ) n2 += ( tj.xy * 2. - 1. ) * .28 * ( 1. - smoothstep( .0004, .0018, length( fwidth( vMapUv ) ) ) ); normal = normalize( tb * vec3( n2, sqrt( max( .04, 1. - dot( n2, n2 ) ) ) ) ); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= gAo * gAo; reflectedLight.directDiffuse *= mix( 1., gAo, .45 );')
      .replace('#include <opaque_fragment>', `float fr = pow( 1. - saturate( dot( normalize( vViewPosition ), normal ) ), 3. ); outgoingLight += ( diffuseColor.rgb * .8 + .02 ) * fr * uBorde * gAo * ( tg < 3.5 ? 1. : .3 );\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'kit2'; return m
}
// ---------- boca y pestanas ----------
export function matDetalle(def, uPiel) {
  const m = new THREE.MeshStandardMaterial({ map: textura('boca', { srgb: 1 }), roughness: .3, alphaTest: .35, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uDef: { value: def }, uE: uPiel.uE }); s.vertexShader = `uniform float uE[ 6 ]; varying float vPr;${DEF(def.userData.filas)}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n for ( int i = 0; i < 6; i ++ ) if ( uE[ i ] > .002 ) transformed += defo( i ) * uE[ i ]; vPr = smoothstep( .085, .128, position.z );'); s.fragmentShader = 'varying float vPr;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if ( vMapUv.y > .5 ) diffuseColor = vec4( diffuseColor.rgb * mix( .10, .85, vPr ), 1. );') }; m.customProgramCacheKey = () => 'boca'; return m
}
// ---------- cabello ----------
const REPELO = (() => { const s = C.lights_physical_pars_fragment, i = s.indexOf('void RE_Direct_Physical'), j = s.indexOf('void RE_IndirectDiffuse_Physical'); return s.slice(0, i) + s.slice(i, j).replace(/reflectedLight\.directSpecular \+= irradiance \* BRDF_GGX[^;]*;/, `{ vec3 H = normalize( directLight.direction + geometryViewDir ); float a = dot( gT, H ), sa = sqrt( max( 0., 1. - a * a ) ), b = dot( normalize( gT + geometryNormal * .16 ), H ), sb = sqrt( max( 0., 1. - b * b ) ); reflectedLight.directSpecular += directLight.color * smoothstep( -.25, .5, dot( geometryNormal, directLight.direction ) ) * ( .040 * pow( sa, 90. ) + ( material.diffuseColor * .95 + .006 ) * pow( sb, 20. ) ) * gMec; }`) + s.slice(j) })()
export function matPelo(n, color, esc = 1, fade = 0) {
  const atras = /cola|mono/.test(n), corto = atras || /corto|clasico|revuelto/.test(n) ? 1 : 0   // direccion del peinado: desde la coronilla o recogido hacia la nuca
  const c = new THREE.Color(color), kl = 3.1 - 1.95 * Math.min(1, (c.r + c.g + c.b) / .6); c.setRGB(Math.max(c.r, .011) * kl, Math.max(c.g, .008) * kl, Math.max(c.b, .0065) * kl); const m = new THREE.MeshStandardMaterial({ map: textura('pelo_' + n, { srgb: 1, rep: esc > 1 }), color: c, roughness: .62, alphaTest: .32, alphaToCoverage: true, side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    s.uniforms.uBorde = uBorde; s.uniforms.uEsc = { value: esc }; s.uniforms.uFade = { value: fade }; s.uniforms.uCor = { value: corto }; s.uniforms.uPolo = { value: atras ? new THREE.Vector3(0, .42, -.907) : new THREE.Vector3(0, .906, -.423) }; s.uniforms.uTes = { value: textura('tesela', { rep: 1, an: 1 }) }; s.vertexShader = 'attribute float raiz; varying float vR; varying vec3 vPosO; uniform float uEsc;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv *= uEsc; vR = raiz; vPosO = position;')
    s.fragmentShader = `varying float vR; varying vec3 vPosO; uniform sampler2D uTes; uniform vec3 uPolo; uniform float uBorde, uFade, uCor; vec3 gT = vec3( 0., 1., 0. ); float gMec = 1.;${MARCO}\n` + s.fragmentShader.replace('#include <lights_physical_pars_fragment>', REPELO)
      .replace('#include <map_fragment>', `#include <map_fragment>\n float lm = texture2D( map, vMapUv ).g, hb = texture2D( uTes, vec2( vMapUv.y * 1.3, vMapUv.x * 9. ).yx ).g; vec3 hd = normalize( vPosO - vec3( 0., .055, .012 ) ), hk = uPolo; float hp = acos( clamp( dot( hd, hk ), -1., 1. ) );
      if ( uCor > .5 ) { float az = atan( hd.x, dot( hd, vec3( 0., -hk.z, hk.y ) ) ), lo = log2( max( length( fwidth( vPosO ) ) * 5200., 1. ) ); az += .10 * sin( hp * 9. + az * 3. ); vec2 hu = vec2( az * ( .55 + sin( min( hp, 1.57 ) ) * 1.1 ), hp * 1.15 ); hb = max( textureLod( uTes, hu * vec2( 2.2, 1. ), lo ).g, .75 * textureLod( uTes, hu * vec2( 4.6, 1.7 ) + .37, lo + 1. ).g ); float me = textureLod( uTes, hu * vec2( .42, .30 ), lo * .5 ).b; lm = .30 + .75 * me; }
      gMec = ( .18 + 1.5 * lm * lm ) * ( .25 + 1.5 * hb * hb ); diffuseColor.rgb *= mix( .74, 1.06, vR ) * ( .42 + 1.05 * hb ) * ( .55 + .75 * lm ); diffuseColor.a *= smoothstep( .0, .30, vR + ( hb - .5 ) * .30 ); if ( uFade > .02 ) { float h0 = mix( -.045, .072, uFade ); diffuseColor.a *= smoothstep( h0 - .010, h0 + .020, vPosO.y + ( hb - .5 ) * .022 + .02 * smoothstep( .0, .07, vPosO.z ) ); }`)
      .replace('#include <normal_fragment_maps>', `gT = normalize( marcoUV( - vViewPosition, normal, vMapUv )[ 1 ] ); if ( uCor > .5 ) { vec3 dx = dFdx( hd ), dy = dFdy( hd ), px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition ); float gx = dFdx( hp ), gy = dFdy( hp ); vec3 n1 = normal, r1 = cross( py, n1 ), r2 = cross( n1, px ); vec3 gt = r1 * gx + r2 * gy; gT = normalize( gt + 1e-6 ); vec3 bt = normalize( cross( gT, normal ) ); normal = normalize( normal + bt * ( hb - .4 ) * .55 ); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix( .62, 1., vR ); reflectedLight.indirectSpecular *= .25 * vR;')
      .replace('#include <opaque_fragment>', 'float fr = pow( 1. - saturate( abs( dot( normalize( vViewPosition ), normal ) ) ), 3. ); outgoingLight += diffuseColor.rgb * fr * uBorde * vR * .5;\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'pelo2'; return m
}
