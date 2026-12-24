// Fragmentos GLSL compartidos por todos los materiales finales (GLSL ES 3.0).

/** Uniformes globales, decodificación de luz, tono, niebla y reflejos por sonda. */
export const COMUN = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uT, uExpo; uniform vec3 uOjo;
// Propios de cada sala: grupos de luz (principal, secundario, cielo, alarma), color del secundario, caja y línea de sondas (primera, paso, cantidad y capa)
uniform vec4 uGrupo; uniform vec3 uTinte, uCajaA, uCajaB, uSonda, uSondaD, uAire; uniform vec2 uSondaN; uniform sampler2DArray tR1, tR2;
uniform vec4 uFoco[4]; uniform vec3 uFocoC[4]; uniform vec4 uNiebla; uniform vec4 uReja; uniform vec3 uBaliza[2];
const vec3 C_CIELO = vec3(.46, .70, 1.), C_ALARMA = vec3(1., .055, .03);
vec3 dec(vec3 c) { c *= c; return c / (1.004 - c); }
vec3 cod(vec3 x) { return sqrt(x / (x + 1.)); }
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
/** Curva tipo AgX: los brillos se blanquean como en película en vez de saturarse. */
vec3 tono(vec3 c) {
  c = mat3(.842479, .0423283, .0423757, .0784336, .878469, .0784336, .0792237, .0791661, .879142) * c;
  c = clamp((log2(max(c, 1e-6)) + 12.47393) / 16.5, 0., 1.); vec3 a = c * c, b = a * a;
  c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
  float l = dot(c, vec3(.2126, .7152, .0722)); c = l + (pow(max(c, 0.), vec3(1.16)) * 1.06 - l) * 1.22;
  return clamp(mat3(1.196879, -.0528969, -.0529716, -.0980209, 1.151903, -.0980435, -.0990297, -.0989612, 1.151074) * c, 0., 1.);
}
/** Barrido de las balizas: cada una gira y barre el pasillo con un haz. */
float giro(vec3 P) { vec2 a = P.xz - uBaliza[0].xz, b = P.xz - uBaliza[1].xz; vec2 q = dot(a, a) < dot(b, b) ? a : b; float g = atan(q.y, q.x) - uT * 5.2; float c = cos(g) * .5 + .5; return .25 + 2.6 * c * c * c * c; }
vec3 cajaProy(vec3 P, vec3 R) { vec3 a = (uCajaB - P) / R, b = (uCajaA - P) / R, m = max(a, b); return P + R * max(min(min(m.x, m.y), m.z), 0.); }
vec2 equi(vec3 d) { d = normalize(d); return vec2(atan(d.z, d.x) * .15915494, acos(clamp(d.y, -1., 1.)) * .31830989); }
/** Reflejo prefiltrado con corrección de paralaje a la caja de la sala. */
vec3 reflejo(vec3 P, vec3 R, float r) {
  vec3 H = cajaProy(clamp(P, uCajaA + .02, uCajaB - .02), R); float s = uSondaN.x > 1. ? clamp(dot(P - uSonda, uSondaD) / dot(uSondaD, uSondaD), 0., uSondaN.x - 1.) : 0., i = min(floor(s), max(uSondaN.x - 2., 0.)), j = min(i + 1., uSondaN.x - 1.), f = s - i, l = r * 6.;
  vec2 u0 = equi(H - uSonda - uSondaD * i), u1 = equi(H - uSonda - uSondaD * j);
  vec4 a = textureLod(tR1, vec3(u0, i + uSondaN.y), l), b = textureLod(tR1, vec3(u1, j + uSondaN.y), l); vec3 m = mix(dec(a.rgb), dec(b.rgb), f); float p = mix(a.a, b.a, f); p *= p; p /= 1.004 - p;
  vec2 q = dec(textureLod(tR2, vec3(f < .5 ? u0 : u1, (f < .5 ? i : j) + uSondaN.y), max(l - 1., 0.)).rgb).rg;
  return m * uGrupo.x + uTinte * p * uGrupo.y + C_CIELO * q.x * uGrupo.z + C_ALARMA * q.y * uGrupo.w * giro(P);
}
uniform vec4 uLin[2], uLinD[2]; uniform vec4 uDes;                            // linternas: posición e intensidad, eje y coseno del borde; destello: posición e intensidad
vec3 directa(vec3 l, vec3 E, vec3 N, vec3 V, vec3 dif, vec3 f0, float a) { float nl = max(dot(N, l), 0.), nh = max(dot(N, normalize(l + V)), 0.), k = nh * nh * (a * a - 1.) + 1.; return E * nl * (dif * .31830989 + f0 * min(a * a / (3.14159 * k * k), 30.) * .25); }
uniform vec4 uMia; uniform vec3 uMiaD;                                         // linterna del jugador: posición e intensidad, y eje
/** Linternas de los guardias, la del jugador y destellos de disparo: las únicas luces dinámicas. */
vec3 moviles(vec3 P, vec3 N, vec3 V, vec3 dif, vec3 f0, float rug) {
  vec3 s = vec3(0.); float a = max(rug * rug, .035);
  for (int i = 0; i < 2; i++) { if (uLin[i].w <= 0.) continue; vec3 l = uLin[i].xyz - P; float d2 = dot(l, l); l *= inversesqrt(d2); float c = dot(-l, uLinD[i].xyz); if (c < uLinD[i].w) continue; float k = smoothstep(uLinD[i].w, .97, c); k = k * k * .55 + smoothstep(.955, .997, c); s += directa(l, vec3(1., .96, .88) * uLin[i].w * k / max(d2, .09), N, V, dif, f0, a); }
#ifndef SIN_MIA
  // La del jugador cae más suave con la distancia: así no quema la pared que tiene al lado y alcanza el fondo de la sala
  if (uMia.w > 0.) { vec3 l = uMia.xyz - P; float d2 = dot(l, l); l *= inversesqrt(d2); float c = dot(-l, uMiaD), k = smoothstep(.87, .985, c); k = k * k * .6 + smoothstep(.95, .998, c) * .7; if (k > 0.) s += directa(l, vec3(1., .97, .90) * uMia.w * k / (d2 + 20.), N, V, dif, f0, max(a, .08)); }
#endif
  if (uDes.w > 0.) { vec3 l = uDes.xyz - P; float d2 = dot(l, l); s += directa(l * inversesqrt(d2), vec3(1., .66, .34) * uDes.w / (d2 + .35), N, V, dif, f0, max(a, .1)); }
  return s;
}
vec2 brdf(float r, float nv) { vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; return vec2(-1.04, 1.04) * a + q.zw; }
/** Dispersión de la luz en el aire húmedo: integral exacta por foco a lo largo del rayo, más el haz de luna de la reja. */
vec3 niebla(vec3 c, vec3 P) {
  vec3 d = P - uOjo; float L = length(d); d /= L; float e = exp(-L * uNiebla.x); vec3 s = uAire * (1. - e) * uNiebla.z;
  for (int i = 0; i < 4; i++) { vec3 q = uFoco[i].xyz - uOjo; float b = dot(q, d), h = sqrt(max(dot(q, q) - b * b, uFoco[i].w)); s += uFocoC[i] * (atan((L - b) / h) + atan(b / h)) / h * uNiebla.y; }
  // Haz inclinado: se endereza con un cizallamiento y se corta como caja
  vec3 o = vec3(uOjo.x - (3. - uOjo.y) * .5, uOjo.y, uOjo.z + (3. - uOjo.y) * .1), v = vec3(d.x + d.y * .5, d.y, d.z - d.y * .1); v += step(abs(v), vec3(1e-4)) * 1e-4;
  vec3 a = (vec3(uReja.x, 0., uReja.z) - o) / v, b = (vec3(uReja.y, 4.3, uReja.w) - o) / v, m = min(a, b), M = max(a, b); float t0 = max(max(m.x, m.y), max(m.z, 0.)), t1 = min(min(M.x, M.y), min(M.z, L));
  if (t1 > t0) { float h = 0., j = ign(gl_FragCoord.xy); for (int i = 0; i < 6; i++) { float t = mix(t0, t1, (float(i) + j) / 6.); vec3 p = o + v * t; vec2 q = smoothstep(vec2(0.), vec2(.75, .5), min(p.xz - uReja.xz, uReja.yw - p.xz)); h += q.x * q.y * (.17 + .275 * p.y) * smoothstep(0., 3., t); } s += vec3(.62, .82, 1.) * uGrupo.z * h * (t1 - t0) / 6. * uNiebla.w; }
  return c * e + s;
}
/** Salida común: niebla, exposición, tono, tramado contra bandas y brillo sobrante en alfa para el resplandor. */
vec4 salida(vec3 c, vec3 P) {
  c = niebla(c, P) * uExpo; float m = max(c.r, max(c.g, c.b)); return vec4(tono(c) + (ign(gl_FragCoord.xy) - .5) / 255., clamp((m - 1.6) * .07, 0., 1.));
}`;

/** Normal de un impacto de gota: ondas circulares que nacen al azar en una grilla. */
export const ONDAS = /* glsl */`
vec2 azar2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec2 ondas(vec2 p, float cel, float t) {
  vec2 s = vec2(0.), g = floor(p / cel); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = g + vec2(i, j); float k = azar2(c + 7.).x, n = floor(t + k), e = fract(t + k); vec2 o = (c + azar2(c + n * 3.7)) * cel, d = p - o; float r = length(d), w = r - e * cel * 1.1; s += d / max(r, 1e-3) * sin(w * 95.) * exp(-abs(w) * 55.) * (1. - e) * (1. - e); }
  return s;
}`;

export const VERT_FIJO = /* glsl */`
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; in vec4 color;
out vec3 vP, vN; out vec4 vC;
#ifndef LISO
in vec4 tangent; in vec2 uv; out vec4 vT; out vec2 vU;
#endif
#ifdef MAPA
in vec2 uv1; out vec2 vL;
#else
in vec4 _luza, _luzb, _luzc; out vec4 vLA, vLB, vLC;
#endif
void main() {
  vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = normal; vC = color;
#ifndef LISO
  vT = tangent; vU = uv;
#endif
#ifdef MAPA
  vL = uv1;
#else
  vLA = _luza; vLB = _luzb; vLC = _luzc;
#endif
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

export const FRAG_FIJO = /* glsl */`
${COMUN}
#ifdef PISO
${ONDAS}
uniform mat4 viewMatrix; uniform sampler2D tPl0, tPl1, tPl2; uniform vec4 uRes; uniform vec4 uBulto[10]; uniform float uNBulto;
#endif
in vec3 vP, vN; in vec4 vC; out vec4 o;
#ifndef LISO
in vec4 vT; in vec2 vU; uniform sampler2D tC, tN, tO, tD; uniform vec3 uTex;   // uTex: fuerza del relieve, repetición del detalle y fuerza del detalle
#endif
#ifdef MAPA
in vec2 vL; uniform sampler2D tLA, tLB, tLC;
#else
in vec4 vLA, vLB, vLC;
#endif
void main() {
  vec3 V = uOjo - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN);
#ifdef MAPA
  vec4 la = texture(tLA, vL), lb = texture(tLB, vL), lc = texture(tLC, vL);
#else
  vec4 la = vLA, lb = vec4(vLC.rgb, 0.), lc = vec4(vLB.rgb, vLA.a);
#endif
  float ao = lc.a, metal = 0., rug, ocl = 1.; vec3 alb, nt = vec3(0., 0., 1.);
#ifdef LISO
  alb = vC.rgb; rug = vC.a;
#else
  vec4 c = texture(tC, vU); vec3 orm = texture(tO, vU).rgb; vec2 nx = (texture(tN, vU).ga * 2. - 1.) * uTex.x; rug = orm.g;
  float cerca = (1. - smoothstep(1.2, 4.5, dist)) * uTex.z; vec4 dt = texture(tD, vU * uTex.y) - .5; nx += dt.rg * cerca * 1.5; c.rgb *= 1. + dt.b * cerca * 1.1; rug += dt.a * cerca * .35;
  #ifdef METAL
  vec3 ox = c.rgb * vec3(.54, .55, .56); alb = mix(mix(vec3(luma(ox)), ox, .66), c.rgb * vC.rgb, orm.r);   // el óxido no se tiñe
  #elif defined(CALCO)
  if (c.a < .02) discard; alb = c.rgb * vC.rgb; rug = .5;
  #else
  alb = c.rgb * vC.rgb; ocl = orm.r;
  #endif
  #ifdef CROMO
  metal = orm.b;
  #endif
  float cho = lb.a;
  #ifdef PISO
  float alt = orm.b, w = la.a, hum = smoothstep(.05, .42, w + (.5 - alt) * .4), ch = smoothstep(.0, .20, w * 1.45 - .36 - alt * .55);
  alb *= mix(1., .50, hum); rug = mix(mix(rug, max(rug * .48, .17), hum), .05, ch); nx *= 1. - ch * .96;
  #ifdef EXTERIOR
  vec2 lluvia = vec2(1., 0.);
  #else
  vec2 lluvia = vec2(smoothstep(.45, .0, max(max(uReja.x - vP.x, vP.x - uReja.y), max(uReja.z - vP.z, vP.z - uReja.w))), 0.);
  #endif
  if (lluvia.x > .01 && dist < 14.) { vec2 on = ondas(vP.xz, .17, uT * 1.9) + ondas(vP.xz + 3.3, .11, uT * 2.6) * .7; nx += on * .30 * ch * lluvia.x * uGrupo.z / (1. + dist * .12); }
  #else
  alb *= 1. - cho * .55; rug = mix(rug, .22, cho * .75);
  #endif
  nt = vec3(nx, sqrt(max(1. - dot(nx, nx), .02)));
  vec3 T = normalize(vT.xyz - N * dot(vT.xyz, N)), B = cross(N, T) * sign(vT.w); N = normalize(T * nt.x + B * nt.y + N * nt.z);
#endif
  // Luz difusa horneada; los tres pesos direccionales la vuelven sensible al relieve
  vec3 k = max(vec3(nt.x * .81649658 + nt.z * .57735, dot(nt, vec3(-.40824829, .70710678, .57735)), dot(nt, vec3(-.40824829, -.70710678, .57735))), 0.); k *= k; k /= k.x + k.y + k.z;
  float dir = dot(lb.rgb * 3., k); vec3 g = dec(lc.rgb), E = dec(la.rgb) * uGrupo.x + uTinte * g.x * uGrupo.y + C_CIELO * g.y * uGrupo.z + C_ALARMA * g.z * uGrupo.w * giro(vP); E *= dir;
#ifdef PISO
  // Sombra de contacto de los personajes, tratados como esferas
  for (int i = 0; i < 10; i++) { if (float(i) >= uNBulto) break; vec3 q = uBulto[i].xyz - vP; float d2 = dot(q, q), r = uBulto[i].w; E *= 1. - min(max(q.y, 0.) / sqrt(d2) * r * r / d2, 1.) * .88; }
#endif
  float nv = clamp(dot(N, V), .02, 1.); vec3 f0 = mix(vec3(.04), alb, metal); vec2 ab = brdf(rug, nv);
  vec3 col = alb * (1. - metal) * E * .31830989 * mix(ocl, 1., .25);
  float so = clamp(pow(nv + ao, exp2(-16. * rug - 1.)) - 1. + ao, 0., 1.) * ocl;
#ifdef PISO
  vec2 uv = gl_FragCoord.xy * uRes.zw; uv += vec2(dot(N, vec3(viewMatrix[0].x, 0., viewMatrix[2].x)), 0.) * .035 + vec2(0., (N.x * uTex.x + N.z) * .02) * (1. - ch * .5);
  vec4 r0 = texture(tPl0, uv), r1 = texture(tPl1, uv), r2 = texture(tPl2, uv); float bl = clamp((rug - .05) / .55, 0., 1.) * mix(.45, 1., smoothstep(0., .5, r1.a));
  vec3 rf = bl < .35 ? mix(dec(r0.rgb), dec(r1.rgb), bl / .35) : mix(dec(r1.rgb), dec(r2.rgb), (bl - .35) / .65); f0 = vec3(mix(.04, .028, ch)); ab = brdf(rug, max(dot(vec3(0., 1., 0.), V), .02));
  col += rf * (f0 * ab.x + ab.y) * mix(so, 1., .6);
#else
  vec3 R = reflect(-V, N); R = mix(R, N, rug * rug * .5); col += reflejo(vP, R, rug) * (f0 * ab.x + ab.y) * so;
#endif
  if (uLin[0].w + uLin[1].w + uDes.w + uMia.w > 0.) col += moviles(vP, N, V, alb * (1. - metal) * mix(ocl, 1., .25), f0, rug);
#ifdef CALCO
  o = salida(col, vP); o.a = c.a;
#else
  o = salida(col, vP);
#endif
}`;

/** Superficies que emiten luz: tubos, letrero, testigos y balizas. */
export const VERT_LUZ = /* glsl */`
precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; in vec4 color; in vec2 uv; out vec3 vP, vN; out vec4 vC; out vec2 vU;
void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = normal; vC = color; vU = uv; gl_Position = projectionMatrix * viewMatrix * p; }`;
export const FRAG_LUZ = /* glsl */`
${COMUN}
in vec3 vP, vN; in vec4 vC; in vec2 vU; out vec4 o;
#ifdef LETRERO
uniform sampler2D tC;
#endif
/** Testigos de los equipos: cada uno parpadea a su ritmo y todos se apagan si la sala se queda sin corriente. */
float testigo() { float n = fract(sin(dot(floor(vP * 40.), vec3(12.9898, 78.233, 37.719))) * 43758.5453); return smoothstep(.02, .2, uGrupo.x) * (n < .45 ? 1. : .06 + 1.1 * step(.42, fract(n * 9. + uT * (.35 + n * 2.6)))); }
vec3 emision() {
  vec3 c = vC.rgb;
#ifdef LETRERO
  c *= texture(tC, vU).rgb * smoothstep(.02, .2, uGrupo.x);
#else
  float g = floor(vC.a + .5); c *= g < .5 ? 1. : g < 1.5 ? uGrupo.x : g < 2.5 ? uGrupo.y : g < 3.5 ? .02 + uGrupo.w * giro(uOjo) * .8 : g < 4.5 ? uGrupo.z : testigo();
  c *= .55 + .45 * abs(dot(normalize(vN), normalize(uOjo - vP)));
#endif
  return c;
}
void main() {
#ifdef BARATO
  o = vec4(cod(emision()), clamp(vP.y / 3., 0., 1.));
#else
  o = salida(emision(), vP);
#endif
}`;

/** Versión barata para la imagen reflejada en el piso: color y luz, sin relieve ni reflejos. */
export const FRAG_BARATO = /* glsl */`
${COMUN}
in vec3 vP, vN; in vec4 vC; out vec4 o;
#ifndef LISO
in vec4 vT; in vec2 vU; uniform sampler2D tC, tO;
#endif
#ifdef MAPA
in vec2 vL; uniform sampler2D tLA, tLC;
#else
in vec4 vLA, vLB, vLC;
#endif
void main() {
#ifdef CORTE
  if (vP.y < -.02) discard;                 // lo que está bajo el piso no se refleja en él
#endif
#ifdef MAPA
  vec3 a = texture(tLA, vL).rgb, g = texture(tLC, vL).rgb;
#else
  vec3 a = vLA.rgb, g = vLB.rgb;
#endif
  g = dec(g); vec3 E = dec(a) * uGrupo.x + uTinte * g.x * uGrupo.y + C_CIELO * g.y * uGrupo.z + C_ALARMA * g.z * uGrupo.w * giro(vP), alb = vC.rgb;
#ifndef LISO
  vec4 c = texture(tC, vU);
  #ifdef METAL
  alb = mix(c.rgb * vec3(.52, .54, .56), c.rgb * vC.rgb, texture(tO, vU).r);
  #else
  alb *= c.rgb;
  #endif
  #ifdef CALCO
  if (c.a < .4) discard;
  #endif
#endif
  vec3 c0 = alb * E * .34; if (uLin[0].w + uLin[1].w + uDes.w + uMia.w > 0.) c0 += moviles(vP, normalize(vN), vec3(0., 1., 0.), alb, vec3(0.), 1.);
  o = vec4(cod(c0), clamp(vP.y / 3., 0., 1.));
}`;

export const VERT_PLENO = /* glsl */`
precision highp float; in vec3 position; out vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
