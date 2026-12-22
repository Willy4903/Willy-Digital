// Manos con guantes tácticos, modeladas ya en su postura alrededor del arma. El arma se resta del guante, así el contacto queda exacto.
// Materiales: 0 tela elástica, 1 gamuza sintética, 2 goma protectora, 3 correa
#pragma once
#include "arma.h"
struct Dedo { V j[4]; float r[4]; }; struct Mano { Dedo d[5]; V mu, codo, dorso; };          // d[0] es el pulgar
static const Mano DER = {{
  {{{4, -56, 122}, {-14, -27, 95}, {-21.5f, -21, 60}, {-21.5f, -18, 32}}, {15, 12.6f, 11.2f, 9.6f}}, {{{29, -25, 70}, {24.5f, -31, 26}, {16.5f, -37, 3}, {-5, -39.5f, 0}}, {12, 10.4f, 9.4f, 8.3f}},
  {{{32, -45, 74}, {17.5f, -54, 30}, {-13, -56, 35}, {-25.5f, -57, 57}}, {12.6f, 11, 10, 8.8f}}, {{{31, -65, 80}, {17.5f, -74.5f, 36}, {-12, -76.5f, 41}, {-25, -77.5f, 62}}, {12.2f, 10.7f, 9.7f, 8.5f}}, {{{27, -84, 88}, {18, -93, 53}, {-4, -96, 47}, {-22.5f, -97, 60}}, {11, 9.5f, 8.7f, 7.7f}}},
  {25, -76, 146}, {62, -176, 330}, {.86f, .35f, .36f}};
static const Mano IZQ = {{
  {{{-30, -72, 112}, {-28.5f, -42, 78}, {-27, -34.5f, 42}, {-23.5f, -31.5f, 13}}, {15, 12.8f, 11.3f, 9.7f}}, {{{-41, -47, 50}, {-21, -60, 11}, {5, -63, 5}, {27.5f, -61, 14}}, {12, 10.4f, 9.4f, 8.2f}},
  {{{-43.5f, -67, 56}, {-21, -79, 14}, {9, -82, 8.5f}, {33, -80, 19}}, {12.6f, 11, 10, 8.7f}}, {{{-41, -87, 63}, {-20.5f, -97.5f, 23}, {8, -100, 17.5f}, {31, -98, 29}}, {12.2f, 10.7f, 9.7f, 8.4f}}, {{{-35.5f, -104, 73}, {-20.5f, -113, 41}, {-1, -115, 34}, {18.5f, -114, 41}}, {11, 9.5f, 8.7f, 7.6f}}},
  {-50, -92, 136}, {-168, -196, 300}, {-.84f, .34f, -.42f}};
static const Mano CARGA = {{
  {{{-34, -166, 124}, {-33, -136, 111}, {-24.5f, -106, 95}, {-21, -80, 84}}, {15, 12.6f, 11.2f, 9.6f}}, {{{-23, -153, 72}, {-9, -115, 55}, {-3, -89, 50}, {-1, -66, 44}}, {12, 10.4f, 9.4f, 8.2f}},
  {{{-15, -160, 82}, {13, -128, 58}, {25, -110, 77}, {22, -102, 101}}, {12.6f, 11, 10, 8.7f}}, {{{-8, -166, 97}, {19, -139, 76}, {27, -121, 95}, {23.5f, -113, 117}}, {12.2f, 10.7f, 9.7f, 8.4f}}, {{{-4, -168, 113}, {18, -148, 97}, {27, -136, 111}, {23, -130, 129}}, {11, 9.5f, 8.7f, 7.6f}}},
  {-40, -196, 142}, {-150, -330, 250}, {.25f, -.86f, -.42f}};

struct Loc { float d; int h; float t, a, cosd, arco, r; };                       // hueso, avance 0-1, avance mm, coseno con el dorso, arco mm, radio
static Loc dedo(V p, const Dedo& f) {
  Loc o = {1e9f, 0, 0, 0, 0, 0, 1}; V n = uni(cruz(f.j[1]-f.j[0], f.j[2]-f.j[1])); float mejor = 1e9f;
  for (int i = 0; i < 3; i++) {
    V b = f.j[i+1]-f.j[i]; float l = largo(b); V u = b*(1/l); float t = lim(dot(p-f.j[i], u)/l, 0, 1), e = cono(p, f.j[i], f.j[i+1], f.r[i], f.r[i+1])-.7f*sinf(t*3.1416f); o.d = i ? umin(o.d, e, 3.f) : e;
    if (e < mejor) { mejor = e; V dor = uni(cruz(u, n)), q = p-(f.j[i]+u*(t*l)); float rr = max(largo(q), 1e-3f); o.h = i; o.t = t; o.a = t*l; o.cosd = lim(dot(q, dor)/rr, -1, 1); o.r = mez(f.r[i], f.r[i+1], t); float s = dot(q, n) > 0 ? 1.f : -1.f; o.arco = s*acosf(o.cosd)*o.r; }
  }
  return o;
}
static inline float campana(float x, float s) { return expf(-x*x/(s*s)); }
static float cresta(float n) { return 1-sqrtf(n*n+.012f); }
/** Pliegues de tela: crestas suaves estiradas en la dirección `e`. */
static float arrugas(V p, float k, V e = {0, 0, 0}) { V q = p-e*(dot(p, e)*.62f); q = q*k; q = q+V{ruido(q*.6f+V{9, 2, 1}), ruido(q*.6f+V{3, 8, 5}), ruido(q*.6f+V{1, 4, 7})}*.55f; float a = cresta(ruido(q)), b = cresta(ruido(q*1.9f+V{5, 5, 5})); return a*a*.75f+b*b*.25f; }
static R mano(V p, const Mano& M, bool fino) {
  float palma = 1e9f, dd = 1e9f; Loc L[5]; int k = 0; V eje = uni(M.mu-M.codo), dor = uni(M.dorso-eje*dot(M.dorso, eje)), lat = cruz(eje, dor);
  for (int i = 0; i < 5; i++) { L[i] = dedo(p, M.d[i]); if (L[i].d < dd) { dd = L[i].d; k = i; } }
  for (int i = 1; i < 5; i++) { float q = (i-2.5f)*7.f; V m = M.d[i].j[0]; V lado = uni(M.d[4].j[0]-M.d[1].j[0]); palma = umin(palma, cono(p, M.mu+lado*q, m, 17.5f, M.d[i].r[0]+.8f), 10); }
  palma = umin(palma, cono(p, M.mu+(M.d[0].j[0]-M.mu)*.35f, M.d[0].j[1], 17, M.d[0].r[1]), 12); palma = umin(palma, cono(p, M.d[0].j[1], M.d[1].j[0], 7.5f, 8.5f), 9);
  float brazo = cono(p, M.mu, M.codo, 27, 40); { V q = p-M.mu; float a = dot(q, eje), b = dot(q, dor); brazo += .10f*fabsf(b)*(a > -60 ? 1 : 0); }
  // Dedos entre sí: unión casi seca para que quede el pliegue; con la palma, unión amplia
  float d = L[0].d; for (int i = 1; i < 5; i++) d = umin(d, L[i].d, 1.1f); float dp = d; d = umin(d, palma, 7.f); d = umin(d, brazo, 14.f); int mat = 0;
  if (!fino) return {d, 0};
  float muA = dot(p-M.mu, eje)*-1.f, enDedo = paso(-1.5f, 2.5f, palma-dp); const Loc& l = L[k];                                 // muA: avance desde la muñeca hacia el codo
  if (enDedo > .02f && muA < 0) {
    float s = 0, cd = l.cosd, costura = fabsf(l.arco)-1.72f*l.r; mat = cd < -.12f ? 1 : 0;
    s -= .55f*campana(costura, .55f); s += .30f*campana(costura-1.5f, .38f)*(.5f+.5f*sinf(l.a*2.62f)); s += .22f*paso(0, .7f, costura);                           // costura lateral con puntadas; la gamuza queda más alta
    for (int j = 1; j < 3; j++) { float q = l.h == j ? l.a : l.h == j-1 ? -(1-l.t)*largo(M.d[k].j[j]-M.d[k].j[j-1]) : 99; if (fabsf(q) < 14) {
      if (cd < .25f) s -= paso(.25f, -.5f, cd)*(1.25f*campana(q, 1.1f)+.85f*campana(q-4.4f, .9f)+.75f*campana(q+4.6f, .9f)); else s += paso(.25f, .6f, cd)*.42f*sinf(q*1.75f)*campana(q, 7.f); } }
    if (l.h == 2) { float q = l.t-.42f; s -= .5f*campana(q*16, .6f)*(cd < .2f ? 1 : .35f); if (cd > .72f && l.t > .5f) s += .35f*paso(.72f, .9f, cd)*paso(.5f, .65f, l.t); }
    s += .75f*(arrugas(p, .11f)-.55f)*(mat ? .7f : 1.f); d -= s*enDedo;
    // Protector de goma en la primera falange
    if (l.h == 0 && k > 0) { float z = largo(M.d[k].j[1]-M.d[k].j[0]), h = l.d, c = caja2(l.a-z*.60f, l.arco, z*.19f, l.r*.58f, 2.6f), g = l.a-roundf(l.a/3.4f)*3.4f, pa = umax(extru(c, fabsf(h-.9f)-1.5f, .8f), -(L2(g, h-2.7f)-.75f), .3f); if (pa < d) mat = 2; d = umin(d, pa, .35f); }
  } else {
    float ar = arrugas(p, .062f, eje)-.55f, cd = dot(uni(p-M.mu+eje*muA), dor); mat = 0;
    // Dorso: costuras que nacen entre los nudillos; palma: refuerzo de gamuza
    V c = M.d[2].j[0]; float altura = dot(p-c, dor); if (altura < -13) mat = 1; float bor = altura+13; if (muA < 0) { d -= -.5f*campana(bor, .6f)+.28f*campana(bor-1.6f, .4f)*(.5f+.5f*sinf(dot(p, eje)*2.62f)); d -= ar*(altura > -10 ? 1.7f : 1.1f); for (int i = 1; i < 4; i++) { V a = (M.d[i].j[0]+M.d[i+1].j[0])*.5f, b = M.mu+(a-M.mu)*.32f; V u = uni(b-a), q = p-a; float t = dot(q, u); if (t > 6 && t < largo(b-a) && altura > -4) { V w = q-u*t; float x = dot(w, uni(cruz(u, dor))); d -= -.45f*campana(x, .6f)+.25f*campana(fabsf(x)-1.6f, .4f)*(.5f+.5f*sinf(t*2.62f)); } } }
    // Muñeca: puño elástico, correa con cierre y dobladillo
    if (muA > -14) { float ce = muA-8, an = atan2f(dot(p-M.mu, lat), dot(p-M.mu, dor)); d -= .55f*paso(-14, -9, muA)*sinf(muA*1.5f)*(fabsf(ce) > 13 ? 1.f : 0.f); float h = d, co = caja2(ce, 0, 12.5f, 9, 1.f), cx = extru(co, fabsf(h-.8f)-1.6f, .7f), pu = extru(caja2(ce, (an-.55f)*28, 11, 19, 6), fabsf(h-2.f)-1.9f, .6f); float bo = fabsf(caja2(ce, (an-.55f)*28, 11, 19, 6)+1.8f);
      cx = min(cx, pu+.28f*campana(bo, .45f)); if (cx < d+.1f) mat = 3; d = umin(d, cx, .3f); if (muA > 26) { d -= -.6f*campana(muA-28, .8f); } }
  }
  // Protector de los cuatro nudillos
  if (muA < 0) for (int i = 1; i < 5; i++) { V c = M.d[i].j[0], a = uni(uni(M.d[i].j[1]-c)+uni(c-M.mu)), n = uni(dor*.75f+uni(cruz(uni(M.d[i].j[1]-c), uni(cruz(M.d[i].j[1]-c, M.d[i].j[2]-M.d[i].j[1]))))*.45f); n = uni(n-a*dot(n, a)); V b = cruz(a, n), q = p-c; float x = dot(q, a), y = dot(q, b), z = dot(q, n), R0 = M.d[i].r[0]; if (z < 0 || z > 30) continue;
      float h = L2(z, y)-(R0+1.2f)-.012f*0; float w = R0*.80f, s = extru(caja2(x+1.5f, y, 11.5f, w, 4.2f), fabsf(h-1.f)-(2.7f-.012f*x*x-.012f*y*y), 1.1f); float g = fabsf(y)*.7f+x; g = g-roundf((g-1)/6.5f)*6.5f-1; s = umax(s, -(L2(g, h-3.9f)-1.0f), .5f); if (s < d) mat = 2; d = umin(d, s, .4f); }
  return {d, mat};
}
static R mano_der(V p) { R r = mano(p, DER, true); float a = min(min(corredera(p).d, armazon(p, false).d), gatillo(p).d); r.d = umax(r.d, -(a-.12f), 1.4f); return r; }
static R mano_izq(V p) { R r = mano(p, IZQ, true); float a = min(corredera(p).d, armazon(p, false).d), b = mano(p, DER, false).d; b = umax(b, -(a-.12f), 1.4f); r.d = umax(umax(r.d, -(a-.12f), 1.4f), -(b-.2f), 1.8f); return r; }
static R mano_carga(V p) { R r = mano(p, CARGA, true); r.d = umax(r.d, -(cargador(p).d-.12f), 1.4f); return r; }
