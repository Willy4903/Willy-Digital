// Cernícalo 7: fusil de precisión ficticio, semiautomático, con visor telescópico y silenciador. Empuñadura, guardamonte y disparador son los del Tordo:
// así la mano derecha sirve para los dos. El guardamanos tiene el radio de la corredera del Pelícano, y la mano izquierda también se comparte.
// Material propio: 14 chasis ocre, 15 lente
#pragma once
#include "tordo.h"
static const float YV = 61;                                                        // eje del visor
/** El visor va aparte: el ocular queda a un palmo del ojo y necesita su propia cuota de triángulos. Con `LISO` sale sin estrías ni tornillos: la malla
 *  final parte de esa versión, para gastar los triángulos en las curvas, y las estrías llegan en el relieve. */
static bool LISO = false;
static R cerni_visor(V p) {
  float ax = fabsf(p.x); R r = {1e9f, 0};
  // Visor: tubo, campana del objetivo, ocular, tres torretas y dos anillas
  float rv = L2(p.x, p.y-YV), av = atan2f(p.y-YV, p.x), tu = umax(rv-15.2f, fabsf(p.z+8)-100, 1); float cz = lim((-66-p.z)/50, 0, 1), camp = umax(rv-mez(15.2f, 27.6f, cz*cz*(3-2*cz)), fabsf(p.z+122)-58, 1.6f); camp = umin(camp, umax(rv-28.8f, fabsf(p.z+172)-7, 1.4f), 1); float oc = lim((p.z-46)/18, 0, 1), ocu = umax(rv-mez(15.2f, 21.4f, oc*oc*(3-2*oc)), fabsf(p.z-84)-38, 1.4f); { float k = 3.14159265f/20, b = av-roundf(av/k)*k; if (!LISO && p.z > 72 && p.z < 98) ocu = umax(ocu, -(L2(rv*cosf(b)-21.9f, rv*sinf(b))-.95f), .3f); }
  float vi = umin(umin(tu, camp, 2), ocu, 2); vi = umin(vi, caja(p, {0, YV, -10}, {18.6f, 18.6f, 16}, 7), 3); vi = umax(vi, -max(rv-24.6f, p.z+168), 1); vi = umax(vi, -max(rv-17.6f, 113-p.z), 1); if (!LISO) for (float z : {-66.f, 58.f}) vi = umax(vi, -(L2(p.z-z, rv-(z < 0 ? 15.4f : 19.5f))-.7f), .3f); une(r, vi, 4);
  auto perilla = [&](float a, float b, float l0, float l1, float R0, float l) { float s = L2(a, b), t = atan2f(b, a), k = 3.14159265f/16, c = t-roundf(t/k)*k, d = extru(s-R0, fabsf(l-(l0+l1)*.5f)-(l1-l0)*.5f, 1.4f); if (!LISO && l > l0+5 && l < l1-1.5f) d = umax(d, -(L2(s*cosf(c)-R0-.35f, s*sinf(c))-.95f), .25f); if (!LISO) d = umax(d, -(L2(l-l0-3.4f, s-R0-.2f)-.8f), .3f); return d; };
  une(r, perilla(p.x, p.z+10, YV+17, YV+40, 13.4f, p.y), 4); une(r, perilla(p.y-YV, p.z+10, 17, 37, 12.4f, p.x), 4); une(r, perilla(p.y-YV, p.z+10, 17, 34, 14, -p.x), 4);
  une(r, umax(umax(rv-22.6f, 19.2f-rv, .8f), fabsf(p.z-121)-4, 1.6f), 1);                                                                                                     // goma del ocular
  une(r, umax(rv-17.8f, fabsf(p.z-114+rv*rv*.006f)-.7f, .3f), 15); une(r, umax(rv-24.8f, fabsf(p.z+170-rv*rv*.004f)-.7f, .3f), 15);
  for (float z : {-46.f, 34.f}) { float a = umax(umax(caja2(p.x, p.y-YV, 20.4f, 20.4f, 13), rv-20.8f, 1), fabsf(p.z-z)-8.5f, 1.4f), b = caja(p, {0, 36, z}, {14.4f, 10, 8.5f}, 2); a = umin(a, b, 5); a = umax(a, -(rv-15.0f), .2f); a = umax(a, -max(fabsf(p.y-YV)-.7f, 15.f-ax), .3f); une(r, a, 0); if (!LISO) for (float s : {-5.f, 5.f}) { float k = L2(ax-18.2f, p.z-z-s); r.d = umax(r.d, -max(k-2.2f, YV+9.5f-p.y), .3f); une(r, umax(k-1.8f, fabsf(p.y-YV-7)-5, .5f), 2); } }
  return r;
}
static R cerni_visorl(V p) { LISO = true; return cerni_visor(p); }
static R cerniP(V p, int parte) {
  float ax = fabsf(p.x), ro = L2(p.x, p.y);
  if (parte == 2) { float mz = p.z+60, mg = umax(caja2(p.x, mz, 11.2f, 22.5f, 3), umax(p.y+30, -126-p.y, .5f), .8f); for (float z : {-9.f, 9.f}) mg = umax(mg, -max(caja2(p.y+82, mz-z, 34, 3.4f, 3.2f), 10.3f-ax), .5f); for (int i = 0; i < 4; i++) mg = umax(mg, -max(L2(p.y+58+i*16, ax-11.8f)-1.2f, fabsf(mz)-17), .4f); R q = {mg, 0}; float t = umax(caja2(p.x, mz+1, 13.4f, 26, 5), fabsf(p.y+128)-5, 1.8f); if (p.y > -131) { float k = p.z-roundf(p.z/4)*4; t = umax(t, -(L2(k, ax-13.7f)-1.1f), .4f); } une(q, t, 1); float ca = umax(L2(p.x, p.y+27)-5.6f, fabsf(mz+2)-19, 1); une(q, ca, 7); return q; }
  if (parte == 3) { float b = cilz(p, 0, 4, -42, 58, 11.6f, 1.2f); if (p.x > 4) b = umax(b, -max(caja2(p.y-4, p.z-10, 1.4f, 26, 1.3f), 10.4f-p.x), .4f); R q = {b, 2}; float m = cilx(p, 7, -18, 9, 33, 5.2f, 1.4f); { float a = atan2f(p.y-7, p.z+18), k = 3.14159265f/8, c = a-roundf(a/k)*k, s = L2(p.y-7, p.z+18); if (p.x > 19) m = umax(m, -(L2(s*cosf(c)-5.5f, s*sinf(c))-.7f), .2f); } une(q, m, 4); return q; }
  // Caja de mecanismos cilíndrica con lomo plano, ventana de expulsión y tapa trasera
  float ac = umax(umax(ro-19.2f, fabsf(p.z-26)-92, 2), umax(ax-17.4f, p.y-16.5f, 3), 1.5f); if (p.x > 0) ac = umax(ac, -max(caja2(p.y-6, p.z+4, 8.2f, 40, 3.2f), 7.5f-p.x), .8f); for (float z : {-56.f, 70.f, 112.f}) ac = umax(ac, -(L2(p.z-z, ro-19.6f)-1.1f), .4f);
  if (p.x < 0) { ac = max(ac, -max(S[T_CERNI].en(p.z-34, p.y-3), 16.9f-ax)); } R r = {ac, 0}; une(r, umax(L2(p.x, p.y-4)-10.6f, fabsf(p.z-10)-50, 1), 2);
  // Chasis: se abre hacia atrás y abraza la caja de mecanismos
  float ch = caja(p, {0, -15, 16}, {16.6f, 13, 104}, 3); ch = umax(ch, ax*.80f-p.y*.60f-32.4f, 1.4f); { float s = max(caja2(p.y+15.5f, p.z-86, 4.4f, 20, 4), 14.8f-ax), t = max(caja2(p.y+15.5f, p.z+6, 4.4f, 22, 4), 14.8f-ax); ch = umax(ch, -min(s, t), .8f); } if (p.x > 0) ch = max(ch, -max(S[T_NUMC].en(-(p.z-40), p.y+15.5f), 16.2f-ax));
  // Guardamanos cilíndrico con ventanas ciegas (macizo por dentro: lo que no se ve no gasta textura); en la zona de la mano queda liso
  float gu = umax(ro-22.5f, fabsf(p.z+231)-161, 3); gu = umax(gu, -max(ro-15.5f, p.z+383), .8f); { float z = p.z+318, i = lim(roundf(z/44), -1, 1), w = z-i*44, u = (ax-p.y)*.7071f, v = (ax+p.y)*.7071f; gu = umax(gu, -max(caja2(p.y, w, 4.4f, 17, 4.2f), 15.4f-ax), 1); gu = umax(gu, -max(caja2(u, w, 4.4f, 17, 4.2f), 15.4f-v), 1); gu = umax(gu, -max(caja2(v, w, 4.4f, 17, 4.2f), 15.4f-u), 1); if (p.y < 0) gu = umax(gu, -max(caja2(p.x, w, 4.4f, 17, 4.2f), 15.4f+p.y), 1); }
  for (float z : {-96.f, -240.f, -384.f}) gu = umax(gu, -(L2(p.z-z, ro-22.9f)-1.2f), .4f); if (gu < ch) ch = umin(ch, gu, 1.5f); else ch = umin(ch, gu, 1.5f); une(r, ch, 14);
  // Riel superior
  float q = p.z-roundf(p.z/10)*10, ri = caja(p, {0, 23.6f, -136}, {10.6f, 4.4f, 252}, .7f); ri = umax(ri, -caja({p.x, p.y, q}, {0, 28.4f, 0}, {20, 2.9f, 2.7f}, .4f), .3f); ri = umax(ri, -caja(p, {p.x > 0 ? 11.8f : -11.8f, 23.8f, p.z}, {2.4f, 1.1f, 5}, .3f), .4f); une(r, ri, 0);
  // Cañón acanalado y silenciador
  float an = atan2f(p.y, p.x), ca = cilz(p, 0, 0, -486, -380, 10.2f, .6f); { float k = 3.14159265f/3, b = an-roundf(an/k)*k; if (p.z > -468) ca = umax(ca, -(L2(ro*cosf(b)-11.8f, ro*sinf(b))-3.1f), .5f); } une(r, ca, 0);
  float si = cilz(p, 0, 0, -652, -474, 18.6f, 1.8f); si = umax(si, -(L2(ro-18.9f, p.z+498)-1.f), .3f); si = umax(si, -(L2(ro-18.9f, p.z+638)-1.f), .3f); if (p.z > -495 && p.z < -478) { float a = an*18.6f, u = (a+p.z)*.707f, w = (a-p.z)*.707f, k = 2*3.14159265f*18.6f*.707f/57; u -= roundf(u/k)*k; w -= roundf(w/k)*k; si = umax(si, -min(L2(u, ro-18.75f)-.5f, L2(w, ro-18.75f)-.5f), .15f); }
  if (p.z < -506 && p.z > -630) { float k = 3.14159265f/4, b = an-roundf(an/k)*k, z = fabsf(p.z+568)-54; si = umax(si, -(L2(L2(ro*cosf(b)-20.4f, ro*sinf(b)), max(z, 0.f))-2.9f), .6f); } si = umax(si, -(ro-5.8f), .8f); si = umax(si, -max(ro-11.5f, -(p.z+647)), .8f); une(r, si, 3);
  // Empuñadura, guardamonte y brocal
  float zc = 66-(p.y+26)*.34f, w = (p.z-zc)*.947f, h = 1.8f*expf(-powf((p.y+74)/20, 2))*(w > 0), em = umax(caja2(p.x, w-h*.5f, 13.2f, 21.5f+h*.5f, 10), umax(p.y+16, -113-p.y, 1), 2.2f); { float s = paso(.3f, -.5f, umax(caja2(w, p.y+70, 18.5f, 30, 6), 0, 2)); int f = (int)floorf(p.y/2.1f); float cx = w/2.3f+(f&1)*.5f, cy = p.y/2.1f; cx -= floorf(cx)+.5f; cy -= floorf(cy)+.5f; em -= (lim(1.1f-2.2f*L2(cx, cy), 0, 1)*.6f-.3f)*s; } em = umin(em, umax(caja2(p.x, w, 14.4f, 22.8f, 10.5f), fabsf(p.y+113)-3, 1.5f), 1); une(r, em, 1);
  float gm = umax(caja2(p.z-16, p.y+36, 35, 21, 8), -caja2(p.z-17, p.y+34.6f, 29, 17.2f, 7), 1.5f); gm = umax(gm, umax(ax-6.6f, p.y+16, 1), 1.6f); float br = umax(caja2(p.x, p.z+60, 15.6f, 28, 5), umax(p.y+16, -52-p.y, 1), 2); br = umax(br, -(L2(p.y+44, ax-16.8f)-1.9f), .6f); gm = umin(gm, br, 4); une(r, gm, 14); r.d = umax(r.d, -max(caja2(p.x, p.z+60, 11.8f, 23.1f, 3), -54.f-p.y), .3f);
  // Culata de chasis: lomo, puntal, carrillera regulable y cantonera de goma
  { float t = lim((p.z-116)/176, 0, 1), lo = umax(caja2(p.x, p.y+4-t*4, mez(12.5f, 9.5f, t), mez(17, 11, t), 5), umax(110-p.z, p.z-292, 2), 2), pu = umax(caja2(p.x, p.y+44+t*14, 8.6f, mez(8, 14, t), 5), umax(196-p.z, p.z-292, 2), 2); { float d = (p.y+46)*.80f+(p.z-190)*.60f; float bi = umax(caja2(p.x, d-6, 7.6f, 8, 4), umax(-60-p.y, p.y+2, 2), 3); bi = umax(bi, 150-p.z, 3); lo = umin(lo, umax(bi, p.z-262, 3), 5); } lo = umin(lo, pu, 6); { float s = max(caja2(p.y+2, p.z-168, 4.6f, 24, 4.4f), 6-ax); lo = umax(lo, -s, 1); } une(r, lo, 14); }
  float ap = umax(caja(p, {0, 27, 214}, {13, 7.5f, 46}, 6), -99.f, .1f); une(r, ap, 1); for (float z : {186.f, 240.f}) une(r, cily(p, 0, z, 6, 24, 4.4f, .5f), 2); { float b = cilx(p, 2, 214, 8, 20, 7, 1.6f); if (p.x > 0) { float a = atan2f(p.y-2, p.z-214), k = 3.14159265f/9, c = a-roundf(a/k)*k, s = L2(p.y-2, p.z-214); b = umax(b, -(L2(s*cosf(c)-7.4f, s*sinf(c))-.8f), .2f); une(r, b, 4); } }
  { float cj = caja(p, {0, -24, 300-.03f*fabsf(p.y+24)}, {15, 46, 9}, 7); if (p.z > 303) { float k = p.y-roundf(p.y/5)*5; cj = umax(cj, -(L2(k, p.z-309.5f)-1.4f), .4f); } une(r, cj, 1); }
  // Pasadores y seguro
  for (auto s : {V{0, -12, 50}, V{0, -20, -24}, V{0, -10, 108}}) { float b = L2(p.y-s.y, p.z-s.z); r.d = max(r.d, -max(b-3.1f, 14.8f-ax)); une(r, umax(b-2.8f, ax-16.9f, .5f), 2); } if (p.x < 0) { float a = -.45f, y = p.y+5, z = p.z-92, u = z*cosf(a)-y*sinf(a), v = z*sinf(a)+y*cosf(a); une(r, umax(umin(L2(y, z)-5.6f, caja2(u-8, v, 10, 2.5f, 2), 2), fabsf(p.x+17.6f)-2.4f, .7f), 4); }
  return r;
}
static R cerni_cuerpo(V p) { return cerniP(p, 1); } static R cerni_cargador(V p) { return cerniP(p, 2); } static R cerni_cierre(V p) { return cerniP(p, 3); } static R cerni_gatillo(V p) { return tordo_gatillo(p); }
