// Pelícano 12 (escopeta de corredera), la Lapa (dispositivo de intrusión) y las manos de cada una. Mismos ejes y materiales que la pistola; 8 = plástico rojo de los cartuchos, 9 = pantalla.
#pragma once
#include "manos.h"
#include "tordo.h"
static const float YB = -28;                                                       // eje del tubo de munición
static R peliP(V p, int parte) {
  float ax = fabsf(p.x);
  if (parte == 3) { float c = L2(p.z+6, p.y+36), t = umax(umax(c-24, 19.8f-c, 1.2f), umax(p.y+20, -48.5f-p.y, 1), 1.2f); return {umax(umax(t, -p.z, .5f), ax-3.6f, 1.2f), 4}; }
  if (parte == 2) {                                                                // guardamanos corredizo con estrías anchas
    float ro = L2(p.x, (p.y-YB)*1.06f), d = umax(ro-22.5f, fabsf(p.z+196)-56, 5); float k = p.z-roundf(p.z/11)*11; if (fabsf(p.z+196) < 46) d = umax(d, -(L2(k, ro-23.6f)-3.1f), 1.4f); d = umax(d, -(fabsf(p.y-YB)-.1f+max(0.f, 16.f-ax)*2), .0001f);
    float sup = p.y-(YB+17.5f); d = umax(d, sup, 1.6f); d = umax(d, -(L2(p.x, p.y-YB)-14.6f), .6f); R r = {d, 1}; float an = cilz(p, 0, YB, -146, -138, 17.6f, 1); an = umax(an, -(L2(p.x, p.y-YB)-14.6f), .5f); une(r, an, 0); for (float s : {-1.f, 1.f}) { float b = caja(p, {s*12.4f, YB+6, -108}, {1.6f, 4.2f, 34}, .8f); une(r, b, 2); } return r;
  }
  // Cajón de mecanismos: acero, con lomo redondeado, ventana de expulsión y portacartuchos a la izquierda
  float ca = umax(caja(p, {0, -6, 34}, {17.5f, 27, 78}, 5), L2(p.x*.9f, p.y+10)-29.5f, 3); ca = umax(ca, -(p.z+44)*.9f-(p.y+33)*.44f+7, 2.f);
  { float j = max(fabsf(p.y+19)-.45f, 16.6f-ax); ca = umax(ca, -j, .3f); } if (p.x > 0) { ca = umax(ca, -max(caja2(p.y-3, p.z-2, 9.2f, 34, 4), 11.f-p.x), 1.f); }
  R r = {ca, 0}; une(r, umax(caja(p, {1, 3, 2}, {12, 8.2f, 33}, 2), -max(caja2(p.y-3, p.z-12, 1.2f, 16, 1), 12.4f-p.x), .4f), 2);
  if (p.x > 0) { if (p.y < 30) r.d = max(r.d, -max(S[T_PELI].en(-(p.z-76), p.y+6), 16.f-ax)); } else r.d = max(r.d, -max(S[T_NUMP].en(p.z-92, p.y+13), 16.2f-ax));
  // Boca de carga por debajo
  { float b = max(caja2(p.x, p.z-6, 9.5f, 33, 7), -(p.y+21.f)); r.d = umax(r.d, -max(b, -(p.y+60)), 1.f); une(r, umax(caja(p, {0, -24.5f, 8}, {9, 1.2f, 31}, 1), caja2(p.x, p.z-8, 9, 31, 7), .5f), 2); }
  // Cañón, banda superior ventilada, punto de mira y mira trasera de aro
  float ro = L2(p.x, p.y), cn = cilz(p, 0, 0, -418, -30, 11.4f, .8f); cn = umin(cn, cilz(p, 0, 0, -52, -28, 14.2f, 1), 1); cn = umax(cn, -(ro-9.3f), .5f); une(r, cn, 0);
  { float z = p.z+215, b = caja(p, {0, 15.4f, -215}, {3.9f, 1.3f, 188}, .4f); float k = p.z-roundf(p.z/26)*26; b = min(b, caja({p.x, p.y, k}, {0, 12.8f, 0}, {2.2f, 2.8f, 3.2f}, .5f)+max(0.f, fabsf(z)-186)); float e = p.z-roundf(p.z/2.2f)*2.2f; b = umax(b, -(L2(e, p.y-16.9f)-.42f), .1f); une(r, b, 0); }
  { float g = umax(caja(p, {0, 21, -400}, {2.1f, 6, 8}, .8f), (p.y-22)*.8f+(p.z+402)*-.35f-4, 1); une(r, g, 4); une(r, cilz(p, 0, 23.4f, -409, -391.5f, 1.5f, .3f), 5); for (float s : {-1.f, 1.f}) une(r, caja(p, {s*7.4f, 24, -400}, {1.3f, 8, 7}, 1), 4); une(r, caja(p, {0, 16.6f, -400}, {8.6f, 1.6f, 7}, .8f), 4); }
  { float aro = umax(fabsf(L2(p.x, p.y-31.5f)-6.2f)-1.5f, fabsf(p.z-62)-2.2f, .8f); float ba = caja(p, {0, 22.6f, 62}, {9, 3, 11}, 1); for (float s : {-1.f, 1.f}) ba = umin(ba, caja(p, {s*10.4f, 29, 62}, {1.5f, 8.5f, 6}, 1), 1); une(r, umin(aro, ba, 1.4f), 4); }
  // Tubo de munición, tapa y abrazadera
  float tb = cilz(p, 0, YB, -372, -40, 12.8f, .5f), ta = cilz(p, 0, YB, -392, -364, 15.2f, 2); { float a = atan2f(p.y-YB, p.x), k = 3.14159265f/9, b = a-roundf(a/k)*k, s = L2(p.x, p.y-YB); ta = umax(ta, -(L2(s*cosf(b)-16, s*sinf(b))-1.4f), .4f); } une(r, umin(tb, ta, .6f), 0);
  { float ab = umax(umin(L2(p.x, p.y)-15.2f, L2(p.x, p.y-YB)-16.4f, 9), fabsf(p.z+352)-7.5f, 1.4f); ab = umax(ab, -min(ro-11.5f, L2(p.x, p.y-YB)-12.9f), .3f); une(r, ab, 0); float t = cilx(p, -14, -352, -19, 19, 3, .5f); une(r, t, 2); }
  // Empuñadura con punteado, guardamonte y culata fija de polímero con cantonera
  float zc = 66-(p.y+26)*.34f, w = (p.z-zc)*.947f, h = 1.8f*expf(-powf((p.y+74)/20, 2))*(w > 0), em = umax(caja2(p.x, w-h*.5f, 13.2f, 21.5f+h*.5f, 10), umax(p.y+16, -113-p.y, 1), 2.2f); { float s = paso(.3f, -.5f, umax(caja2(w, p.y+70, 18.5f, 30, 6), 0, 2)); int f = (int)floorf(p.y/2.1f); float cx = w/2.3f+(f&1)*.5f, cy = p.y/2.1f; cx -= floorf(cx)+.5f; cy -= floorf(cy)+.5f; em -= (lim(1.1f-2.2f*L2(cx, cy), 0, 1)*.6f-.3f)*s; } em = umin(em, umax(caja2(p.x, w, 14.4f, 22.8f, 10.5f), fabsf(p.y+113)-3, 1.5f), 1);
  float gm = umax(caja2(p.z-16, p.y+38, 35, 21, 8), -caja2(p.z-17, p.y+36.6f, 29, 17.2f, 7), 1.5f); gm = umax(gm, umax(ax-6.6f, p.y+16, 1), 1.6f); em = umin(em, gm, 4);
  { V a = p; float t = lim((a.z-100)/190, 0, 1), y0 = mez(-14, -22, t), hh = mez(17, 31, t*t), cu = umax(caja2(a.x, a.y-y0, mez(15, 16.5f, t), hh, 12), umax(96-a.z, a.z-288, 2), 3); float h2 = caja2(a.y+23.5f, a.z-206, 6.8f, 42, 6.5f); cu = umax(cu, -h2, 4); cu = umin(cu, caja(a, {0, -8, 104}, {16.4f, 19, 13}, 7), 4); em = umin(em, cu, 7); }
  if (em < r.d) r = {em, 1}; else r.d = min(r.d, em);
  { float cj = caja(p, {0, -23, 295}, {16.8f, 41, 9}, 7); if (p.z > 297) { float k = p.y-roundf(p.y/5.5f)*5.5f; cj = umax(cj, -(L2(k, p.z-304.6f)-1.5f), .4f); } une(r, cj, 1); }
  // Portacartuchos lateral con cuatro cartuchos
  if (p.x < 6) { float ba = caja(p, {-18.4f, -8, 40}, {3.f, 15, 47}, 1); une(r, ba, 1); for (int i = 0; i < 4; i++) { float z = 8+i*21.5f; float en = umax(fabsf(L2(p.x+28.5f, p.z-z)-10.6f)-1.5f, fabsf(p.y+15)-6.5f, .7f); une(r, en, 1); float cu = cily(p, -28.5f, z, -31, 16, 9.9f, 1.2f), la = cily(p, -28.5f, z, -40.5f, -27, 10.3f, .8f); une(r, cu, 8); une(r, umin(la, cily(p, -28.5f, z, -41, -39.6f, 11.2f, .4f), .3f), 7); } }
  for (auto s : {V{0, -16, 70}, V{0, -16, 28}}) { float b = L2(p.y-s.y, p.z-s.z); r.d = max(r.d, -max(b-3.2f, 14-ax)); une(r, umax(b-2.8f, ax-17.f, .5f), 2); }
  { float b = L2(p.y+33, p.z-46.5f); une(r, umax(b-4.2f, ax-9.5f, .8f), 4); } return r;
}
static R peli_cuerpo(V p) { return peliP(p, 1); } static R peli_bomba(V p) { return peliP(p, 2); } static R peli_gatillo(V p) { return peliP(p, 3); }
static R cartucho(V p) { R r = {cilz(p, 0, 0, -34, 24, 9.9f, 1.4f), 8}; float k = L2(p.x, p.y); r.d = umax(r.d, -max(k-6.f, -(p.z+32.6f)), .8f); une(r, umin(cilz(p, 0, 0, 14, 33, 10.3f, .6f), cilz(p, 0, 0, 31.6f, 34, 11.3f, .4f), .3f), 7); r.d = umax(r.d, -(L2(k-3.6f, p.z-34)-.5f), .2f); return r; }

/** Lapa: equipo de mano con carcasa de goma, pantalla, tres teclas y dos antenas cortas. La pantalla mira hacia +z. */
static R lapa(V p) {
  float ax = fabsf(p.x), ay = fabsf(p.y); float d = extru(caja2(p.x, p.y, 36, 62, 8), fabsf(p.z)-11, 3.5f); d = umax(d, -max(caja2(p.x, p.y-9, 29, 41, 3), 7.6f-p.z), .8f); R r = {d, 1};
  { float m = extru(fabsf(caja2(p.x, p.y, 36, 62, 8)+1.5f)-2.8f, fabsf(p.z)-12.6f, 1.6f); float q = max(ax-22, ay-46); m = umax(m, -q*.7f+1.f, 2); float k = (p.x+p.y)-roundf((p.x+p.y)/6)*6; m = umax(m, -max(fabsf(k)*.7f-.7f, 11.6f-fabsf(p.z)), .4f); une(r, m, 1); }
  une(r, extru(caja2(p.x, p.y-9, 28.6f, 40.6f, 2.6f), fabsf(p.z-7.4f)-.6f, .3f), 9);
  for (int i = -1; i < 2; i++) { float t = extru(caja2(p.x-i*17.f, p.y+45, 6.4f, 4.4f, 2.4f), fabsf(p.z-10.6f)-2.4f, 1); une(r, t, 4); } une(r, extru(L2(p.x-24, p.y-55.5f)-1.9f, fabsf(p.z-10.8f)-.9f, .4f), 5); r.d = max(r.d, -max(S[T_LAPA].en(p.x+4, p.y-55.3f), 10.45f-p.z));
  for (float s : {-1.f, 1.f}) { float a = cono(p, {s*22, 56, -2}, {s*22, 88, -4}, 6.2f, 4.4f); float k = p.y-roundf(p.y/4)*4; if (p.y > 66) a = umax(a, -(L2(k, L2(p.x-s*22, p.z+3)-5.2f)-.8f), .4f); une(r, a, 1); une(r, umax(L2(p.x-s*22, p.z+2)-7.2f, fabsf(p.y-62)-2.2f, .8f), 2); }
  { float v = caja2(p.y+4, p.x, 34, 22, 5), k = fabsf(p.y-roundf(p.y/6)*6)-1.3f; r.d = umax(r.d, -max(max(v, p.z+9.6f), k), .4f); } for (float x : {-24.f, 24.f}) for (float y : {-52.f, 46.f}) { float s = L2(p.x-x, p.y-y), t = umax(s-7.5f, fabsf(p.z+14.5f)-3.5f, 1.6f); t = umax(t, -(L2(s, p.z+22)-6.8f), .6f); une(r, t, 1); } return r;
}

// ---------- Manos ----------
static const Mano T_DER = {{
  {{{4, -61, 127}, {-14, -37.5f, 101}, {-22, -35, 68}, {-20.5f, -39, 42}}, {15, 12.6f, 11.2f, 9.6f}}, {{{29, -29, 75}, {25, -32, 32}, {17.5f, -36, 8}, {-4, -37.5f, 4.5f}}, {12, 10.4f, 9.4f, 8.3f}},
  {{{32, -48.5f, 78.5f}, {17.5f, -57, 35}, {-13, -59, 39.5f}, {-25.5f, -60, 61}}, {12.6f, 11, 10, 8.8f}}, {{{31, -68, 84.5f}, {17.5f, -77, 40.5f}, {-12, -79, 45.5f}, {-25, -80, 66.5f}}, {12.2f, 10.7f, 9.7f, 8.5f}}, {{{27, -87, 93}, {18, -95.5f, 58}, {-4, -98.5f, 52}, {-22.5f, -99.5f, 65}}, {11, 9.5f, 8.7f, 7.7f}}},
  {25, -79, 151}, {62, -178, 335}, {.86f, .35f, .36f}};
static const Mano T_IZQ = {{
  {{{-33, -62, -122}, {-33.5f, -44, -146}, {-29.5f, -31, -176}, {-25.5f, -26, -204}}, {14.6f, 12.4f, 11, 9.5f}}, {{{-28.5f, -36, -157}, {-1, -38, -195}, {22.5f, -39.5f, -180}, {23, -40.5f, -159}}, {12, 10.4f, 9.4f, 8.2f}},
  {{{-30.5f, -53, -153}, {-2, -56, -192}, {22.5f, -57.5f, -176}, {23, -58, -154}}, {12.4f, 10.8f, 9.8f, 8.6f}}, {{{-30, -70, -150}, {-2, -73, -187.5f}, {22, -74.5f, -172}, {22.5f, -75, -151}}, {12, 10.5f, 9.5f, 8.3f}}, {{{-26, -86, -146}, {-3, -89, -176}, {17, -90, -166}, {20, -90, -148}}, {10.8f, 9.3f, 8.5f, 7.5f}}},
  {-46, -90, -80}, {-158, -216, 100}, {-.90f, .34f, -.18f}};
static const Mano T_CARGA = {{
  {{{-34, -224, -36}, {-33, -194, -49}, {-25, -164, -63}, {-21.5f, -138, -72}}, {15, 12.6f, 11.2f, 9.6f}}, {{{-23, -210, -90}, {-9, -174, -106}, {-3, -147, -107}, {-1, -124, -104}}, {12, 10.4f, 9.4f, 8.2f}},
  {{{-15, -218, -80}, {13, -187, -104}, {26, -168, -86}, {23.5f, -160, -62}}, {12.6f, 11, 10, 8.7f}}, {{{-8, -224, -65}, {19, -198, -86}, {28, -180, -68}, {25, -172, -46}}, {12.2f, 10.7f, 9.7f, 8.4f}}, {{{-4, -226, -49}, {18, -207, -65}, {27.5f, -195, -52}, {24, -189, -34}}, {11, 9.5f, 8.7f, 7.6f}}},
  {-40, -254, -20}, {-150, -388, 88}, {.25f, -.86f, -.42f}};
static const Mano P_IZQ = {{
  {{{-25, -60, -146}, {-33, -44, -168}, {-31.5f, -27, -196}, {-26.5f, -17, -221}}, {14.6f, 12.4f, 11, 9.5f}}, {{{-7, -65, -226}, {29, -48, -234}, {30, -20, -235}, {21, -5, -233}}, {12, 10.4f, 9.4f, 8.2f}},
  {{{-7.5f, -66, -206}, {30, -47.5f, -212}, {30.5f, -19, -212.5f}, {21.5f, -4, -211}}, {12.4f, 10.8f, 9.8f, 8.6f}}, {{{-8, -65.5f, -186}, {29.5f, -48, -190}, {30, -20.5f, -191}, {21.5f, -5.5f, -190}}, {12, 10.5f, 9.5f, 8.3f}}, {{{-9.5f, -62, -168}, {24, -49.5f, -170}, {27.5f, -26, -171}, {22.5f, -11, -171}}, {10.8f, 9.3f, 8.5f, 7.5f}}},
  {-20, -78, -112}, {-128, -190, 92}, {-.30f, -.93f, .05f}};
static const Mano L_MANO = {{
  {{{-40, -52, -26}, {-50, -30, -14}, {-49, -2, 3}, {-39.5f, 18, 14.5f}}, {14.6f, 12.2f, 10.8f, 9.4f}}, {{{-20, 14, -36}, {19, 20, -33}, {44, 22.5f, -18}, {47, 23, 3}}, {12, 10.4f, 9.4f, 8.2f}},
  {{{-20, -6, -37.5f}, {20.5f, -1, -34}, {45, 1, -17.5f}, {47.5f, 1.5f, 4}}, {12.4f, 10.8f, 9.8f, 8.6f}}, {{{-21, -26, -37}, {19, -21.5f, -34}, {44.5f, -20, -18}, {47, -19.5f, 3}}, {12, 10.5f, 9.5f, 8.3f}}, {{{-23, -44, -34.5f}, {12, -42, -33}, {36, -41, -22}, {45, -40.5f, -4}}, {10.8f, 9.3f, 8.5f, 7.5f}}},
  {-36, -92, -34}, {-104, -262, 96}, {-.12f, .10f, -.98f}};
#define RESTA(a) r.d = umax(r.d, -((a)-.12f), 1.4f)
static R tordo_der(V p) { R r = mano(p, T_DER, true); RESTA(min(tordo_cuerpo(p).d, tordo_gatillo(p).d)); return r; }
static R tordo_izq(V p) { R r = mano(p, T_IZQ, true); RESTA(tordo_cuerpo(p).d); return r; }
static R tordo_carga(V p) { R r = mano(p, T_CARGA, true); RESTA(tordo_cargador(p).d); return r; }
static R peli_der(V p) { R r = mano(p, T_DER, true); RESTA(min(peli_cuerpo(p).d, peli_gatillo(p).d)); return r; }
static R peli_izq(V p) { R r = mano(p, P_IZQ, true); RESTA(min(peli_bomba(p).d, min(L2(p.x, p.y)-11.4f, L2(p.x, p.y-YB)-12.8f))); return r; }
static R lapa_mano(V p) { R r = mano(p, L_MANO, true); RESTA(lapa(p).d); return r; }
