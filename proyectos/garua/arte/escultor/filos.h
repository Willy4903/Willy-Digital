// Armas blancas: el cuchillo Colibrí y la hachuela de emergencia, con la mano que empuña cualquiera de los dos.
// Las dos comparten el mango, y por eso la mano se modela y se pinta una sola vez. El mango sigue la inclinación de una empuñadura de pistola:
// en esta postura la hoja sale hacia arriba, y el juego gira el conjunto entero para dar el tajo.
// Materiales propios: 10 hoja oscura con el filo desnudo, 11 esmalte rojo, 12 goma del mango, 13 pasadores y testigo
#pragma once
#include "manos.h"
#include "tordo.h"
/** Coordenadas del mango: x derecha, w hacia la palma (atrás) y s a lo largo, creciente hacia la hoja. El origen queda bajo el índice. */
static const float M_I = .322f, M_C = .9465f, M_S = .3227f;                      // inclinación de 18,8° respecto de la vertical
struct Eje { float x, w, s; };
static inline Eje alMango(V p) { float y = p.y+38, z = p.z-64; return {p.x, z*M_C+y*M_S, y*M_C-z*M_S}; }
static inline V delMango(float x, float w, float s) { return {x, -38+s*M_C+w*M_S, 64-s*M_S+w*M_C}; }
static const float MZ = 9.6f, MW = 14.2f;                                          // semiejes del mango
/** Sección del mango: ovalada, con panza al centro y apoyo para cada dedo por delante. */
static float mango(Eje q, float extra = 0) {
  float pan = 1.5f*expf(-powf((q.s+44)/30, 2)), on = q.w < 0 ? 1.1f*cosf((q.s-6)*.293f)*paso(14, 2, q.s)*paso(-88, -78, q.s) : 0;
  float a = MZ+pan*.7f+extra, b = MW+pan+on+extra; float k = L2(q.x/a, q.w/b); return (k-1)*min(a, b)*.92f+max(0.f, fabsf(q.w)-b)*.08f;
}
/** Goma con puntas de diamante en los costados. */
static float grabadoGoma(Eje q) { float u = (q.w+q.s)*.707f/2.4f, v = (q.w-q.s)*.707f/2.4f; u -= roundf(u); v -= roundf(v); float z = paso(9, 5, fabsf(q.w))*paso(-88, -82, q.s)*paso(6, 1, q.s); return z*(.42f*(1-2*max(fabsf(u), fabsf(v)))-.18f); }

/** Colibrí: hoja fija de 142 mm de punta caída, con canal, sierra corta junto al mango y espiga a la vista. */
static R colibri(V p) {
  Eje q = alMango(p); float ax = fabsf(q.x);
  // Hoja: el filo mira hacia adelante (-w) y el lomo hacia la palma
  float s = q.s-22, L = 142, t = lim(s/L, 0, 1), lomo = 13.2f-9.6f*paso(.60f, 1.f, t)*t, vientre = -15.6f+1.2f*sinf(t*3.1f)+19.f*powf(max(0.f, (t-.56f)/.44f), 2.1f);
  float perfil = umax(umax(q.w-lomo, vientre-q.w, .6f), umax(-s-4, s-L, .5f), .5f); perfil = umax(perfil, (q.w-lomo)*.55f+(s-L)*.83f+1.5f, 1.2f);
  float ancho = max(lomo-vientre, 1.f), h = lim((q.w-vientre)/ancho, 0, 1), alto = lim((q.w-vientre)/(ancho*.62f), 0, 1), esp = mez(.34f, 2.35f, alto)*mez(1.f, .55f, paso(.55f, 1.f, t)); esp = min(esp, .30f+max(0.f, q.w-vientre)*.42f);       // vaceo plano y bisel del filo
  { float c = paso(.70f, .52f, h)*0; (void)c; float lo = lomo-q.w; if (t > .62f) esp = min(esp, .5f+max(0.f, lo)*.36f); }                                                          // contrafilo en la punta
  float ho = umax(perfil, ax-esp, .22f)*.82f;
  { float ca = caja2(q.w-6.2f, s-52, 1.9f, 38, 1.9f); ho = umax(ho, -max(ca, 1.45f-ax), .5f); }                                                                                      // canal
  if (s > 4 && s < 37 && q.w < -4) { float k = (s-20.5f)/5.4f, u = (k-roundf(k))*5.4f; if (fabsf(s-20.5f) < 14.8f) ho = umax(ho, -(L2(u, q.w-vientre+1.0f)-2.7f), .3f); }                 // sierra
  if (q.x < 0) ho = max(ho, -max(S[T_COLI].en(-(s-54), q.w+.6f), 1.72f-ax)); else ho = max(ho, -max(S[T_AVEC].en(s-66, q.w+5.6f), 1.86f-ax));
  R r = {ho, 10};
  // Guarda corta, con rebaje para el pulgar
  float g = umax(caja2(q.x, q.w+1, 8.4f, 23.5f, 6), fabsf(q.s-14.5f)-3.4f, 1.6f); g = umax(g, -(L2(q.w-26, q.s-20)-7.5f), 1.2f); une(r, g, 4);
  // Mango de goma y espiga completa
  float mg = umax(mango(q), umax(q.s-11.4f, -92-q.s, 1.2f), 1.6f)-grabadoGoma(q); { float a = fabsf(q.s-7.4f)-.55f, b = fabsf(q.s+86.5f)-.55f, d = -mango(q)-.7f; mg = umax(mg, -max(min(a, b), d), .3f); } une(r, mg, 12);
  float es = umax(caja2(q.x, q.w, 2.5f, MW+1.5f, 1.f), umax(q.s-12, -103-q.s, 1), .8f); es = umax(es, mango(q, .55f), .3f); { float po = umax(caja2(q.x, q.w-1, 6.6f, 12.4f, 5), fabsf(q.s+97.5f)-5.2f, 1.6f); po = umax(po, -(L2(q.w-1.5f, q.s+98)-3.2f), .8f); es = min(es, po); } une(r, es, 2);
  for (float c : {-4.f, -78.f}) { float b = L2(q.w, q.s-c); r.d = umax(r.d, -max(b-3.9f, MZ-1.2f-ax), .4f); une(r, umax(b-3.5f, ax-(MZ-.1f), .5f), 13); float a = atan2f(q.s-c, q.w), e = 1.35f+.40f*cosf(a*6); r.d = max(r.d, -max(b-e, MZ-1.4f-ax)); }
  return r;
}

/** Hachuela de emergencia: mango largo de goma, cabeza roja con filo desnudo y pico corto. */
static R hacha(V p) {
  Eje q = alMango(p); float ax = fabsf(q.x);
  // Vástago de acero que se ve entre la goma y la cabeza
  float cur = 5.5f*powf(lim((q.s-20)/190, 0, 1), 2), w = q.w-cur, va = umax(caja2(q.x, w, 6.2f, 10.8f, 4.4f), umax(-q.s, q.s-196, 1), 1); R r = {va, 0};
  float gm = umax(umin(mango(q), umax(caja2(q.x, w, 8.6f, 13.6f, 6), umax(-q.s, q.s-62, 1), 1), 9), umax(q.s-64, -98-q.s, 1.2f), 2); gm -= grabadoGoma(q); { float k = q.s-roundf(q.s/7)*7; if (q.s > 16 && q.s < 58) gm = umax(gm, -(L2(k, max(0.f, -caja2(q.x, w, 8.6f, 13.6f, 6)))-.9f), .5f); } une(r, gm, 12);
  { float po = umax(caja2(q.x, q.w-1, 11.2f, 17.4f, 7.5f), fabsf(q.s+99)-4.6f, 2.2f); po = umax(po, -(L2(q.w, q.s+99)-3.4f), .8f); une(r, po, 12); }
  // Cabeza: cuña con filo curvo hacia adelante (-w) y pico atrás
  float s = q.s-176, f = -w, bar = L2(f-(-46), s+4)-108, sup = s-(21+max(0.f, f-14)*.24f), inf = -(s+19+max(0.f, f-14)*.36f), ca = umax(umax(bar, umax(sup, inf, 3), .5f), -f-13, 2);
  float esp = f > 12 ? mez(8.8f, .42f, paso(0, 1, lim((f-12)/50, 0, 1))*.35f+lim((f-12)/50, 0, 1)*.65f) : 9.2f, filo = -bar; esp = min(esp, .35f+max(0.f, filo)*.36f+0*esp); ca = umax(ca, ax-esp, .5f)*.86f;
  { float pi = -f-12, a = lim(pi/52, 0, 1), y = s-2+a*a*9; float d = umax(umax(caja2(q.x, y, mez(8.2f, .8f, a), mez(11.5f, .9f, a), .7f), umax(-pi-6, pi-52, .5f), .6f), -99.f, .1f); ca = umin(ca, d*.86f, 3); }
  ca = umin(ca, umax(caja2(q.x, w, 11.4f, 16.4f, 6), fabsf(s-1)-21, 2.2f), 3); if (q.x < 0) ca = max(ca, -max(S[T_HACHA].en(-(f-36), s), esp-.5f-ax));
  // El filo y las aristas quedan sin pintura: lo decide el pintor con la distancia al borde
  if (ca < r.d) r = {ca, 11}; else r.d = min(r.d, ca);
  { float b = L2(w, s-1); r.d = umax(r.d, -max(b-4.4f, 10.2f-ax), .4f); une(r, umax(b-4.f, ax-11.5f, .6f), 13); } une(r, umax(caja2(q.x, w, 5.4f, 9.4f, 3), umax(-(s-20), s-26, .6f), .8f), 2); return r;
}

// ---------- La mano ----------
/** Puño cerrado sobre el mango: cada dedo rodea la sección ovalada, de la palma (derecha) hasta la yema (izquierda). */
static Mano puno() {
  Mano M; const float r[4][4] = {{12, 10.6f, 9.6f, 8.4f}, {12.5f, 11, 10, 8.7f}, {12.1f, 10.7f, 9.7f, 8.5f}, {11, 9.6f, 8.8f, 7.8f}}, s[4] = {-6, -28.5f, -50.5f, -71}, av[4] = {1.5f, 0, -1, -3};
  for (int i = 0; i < 4; i++) {
    float R = r[i][1], a = MZ+R*.86f, b = MW+R*.80f; Dedo& d = M.d[i+1]; for (int k = 0; k < 4; k++) d.r[k] = r[i][k];
    d.j[0] = delMango(a+9.5f, 13.5f+av[i], s[i]+3.5f); d.j[1] = delMango(a*.80f+3, -b*.98f-1.5f, s[i]+1.5f); d.j[2] = delMango(-a*.84f, -b*.80f, s[i]); d.j[3] = delMango(-a*1.02f, b*.30f, s[i]-.5f); }
  // El pulgar baja por el lado izquierdo y cierra sobre el índice
  Dedo& p = M.d[0]; const float rp[4] = {15, 12.8f, 11.4f, 9.7f}; for (int k = 0; k < 4; k++) p.r[k] = rp[k]; p.j[0] = delMango(9, 45, -40); p.j[1] = delMango(-12.5f, 31, -8); p.j[2] = delMango(-22.5f, 7, 4.5f); p.j[3] = delMango(-23, -17, 1.5f);
  M.mu = {27, -84, 146}; M.codo = {70, -176, 332}; M.dorso = {.86f, .35f, .36f}; return M;
}
static const Mano F_DER = puno();
static R filo_der(V p) { R r = mano(p, F_DER, true); Eje q = alMango(p); float a = umax(mango(q), umax(q.s-11.4f, -92-q.s, 1.2f), 1.6f), g = umax(caja2(q.x, q.w+1, 8.4f, 23.5f, 6), fabsf(q.s-14.5f)-3.4f, 1.6f); r.d = umax(r.d, -(min(a, g)-.12f), 1.4f); return r; }
