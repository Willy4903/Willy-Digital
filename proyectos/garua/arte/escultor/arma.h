// Vencejo 9: pistola ficticia con silenciador. Cada pieza devuelve distancia y material.
// Materiales: 0 acero pavonado, 1 polímero, 2 acero desnudo, 3 silenciador, 4 mandos, 5 tritio, 6 pintura blanca, 7 latón
#pragma once
#include "sdf.h"
static vector<Sello> S; enum { T_NOMBRE, T_SERIE, T_CALIBRE, T_SILEN, T_AVE, T_TORDO, T_NUM, T_SELECTOR, T_PELI, T_NUMP, T_LAPA, T_COLI, T_AVEC, T_HACHA, T_CERNI, T_NUMC };
struct R { float d; int m; }; static inline R une(R a, R b) { return a.d < b.d ? a : b; } static inline void une(R& a, float d, int m) { if (d < a.d) a = {d, m}; }
static float grabado(float d, float sup, float t2, float prof) { return max(d, -max(t2, sup-prof < 0 ? -(sup+prof) : sup)); }   // resta un sello de poca profundidad

static R corredera(V p) {
  float ax = fabsf(p.x), d = umax(ax-12.7f, p.y-13.3f, 1.4f); d = umax(d, ax*.66f+p.y*.752f-17.2f, .9f); d = umax(d, -11.7f-p.y, .5f); d = umax(d, ax*.95f-p.z*.312f-(12.7f*.95f+89*.312f), 1.2f); d = umax(d, p.y*.95f-p.z*.312f-(13.3f*.95f+93*.312f), 1.2f); d = umax(d, -100-p.z, 1.6f); d = umax(d, p.z+p.y*.05f-86, 1.3f);
  // Estrías de agarre inclinadas, atrás y adelante
  for (int k = 0; k < 2; k++) { float u = p.z+p.y*.24f-(k ? -84.f : 53.f), n = k ? 4 : 7, i = lim(roundf(u/3.7f), 0, n), q = u-i*3.7f; float g = L2(ax-13.55f, q)-1.65f; d = umax(d, -g, .35f); }
  // Lomo rayado contra reflejos
  if (p.z > -80 && p.z < 17) { float q = p.x-roundf(p.x/1.3f)*1.3f; if (ax < 5.6f) d = umax(d, -(L2(q, p.y-13.55f)-.52f), .12f); }
  // Ventana de expulsión con el cañón a la vista
  d = umax(d, -caja(p, {7.5f, 13, -7}, {13.5f, 10.2f, 20.5f}, 2.2f), .5f);
  // Placa superior con dos tornillos
  float pl = caja2(p.x, p.z-40, 8.6f, 19.5f, 2.2f); if (p.y > 9) { d = umax(d, -max(fabsf(pl)-.22f, 12.6f-p.y), .2f); for (float z : {27.5f, 52.5f}) { float r = L2(p.x, p.z-z); d = umax(d, -max(r-2.9f, 12.2f-p.y), .3f); float a = atan2f(p.z-z, p.x), h = 1.05f+.32f*cosf(a*6); d = min(d, max(max(r-2.6f, p.y-12.75f+max(r-2.1f, 0.f)*.6f), -max(r-h, 11.6f-p.y))); } }
  // Extractor embutido y placa trasera
  if (p.x > 9) { float e = caja2(p.y-3.4f, p.z-30, 2.1f, 15.5f, .8f); d = umax(d, -max(fabsf(e)-.2f, 11.7f-p.x), .15f); d = umax(d, -max(caja2(p.y-3.4f, p.z-20.5f, 1.2f, 2.2f, .5f), 12.1f-p.x), .2f); }
  if (p.z > 80) { float e = caja2(p.x, p.y+1.2f, 7.6f, 8.6f, 2.f), f = p.z+p.y*.05f; d = umax(d, -max(fabsf(e)-.24f, 84.8f-f), .2f); d = umax(d, -max(L2(p.x, p.y+1)-1.9f, 84.3f-f), .3f); d = min(d, max(L2(p.x, p.y+1)-1.45f, f-85.5f)); d = max(d, -max(S[T_AVE].en(p.x, p.y+6.2f), 85.72f-f)); }
  // Hueco del cañón y canal inferior
  d = umax(d, -(L2(p.x, p.y)-8.2f+(p.z > -60 ? 9.f : 0.f)), .5f);
  if (p.x < -11) d = max(d, -max(S[T_NOMBRE].en(p.z+14, p.y-1.2f), 12.42f-ax)); if (p.x > 11) d = max(d, -max(S[T_SERIE].en(-(p.z+52), p.y-1.2f), 12.45f-ax));
  R r = {d, 0};
  // Alza y punto de mira altos, para apuntar por encima del silenciador
  float al = caja(p, {0, 18, 73.5f}, {10.6f, 5.8f, 6.8f}, .8f); al = umax(al, p.y*.86f-p.z*.51f-(23.8f*.86f-70*.51f), .6f); al = umax(al, ax*.94f+p.y*.34f-(10.6f*.94f+17*.34f), .7f); al = umax(al, -caja2(p.x, p.y-24.6f, 1.75f, 4.f, .25f), .25f);
  if (p.z > 78) { float q = p.y-roundf(p.y/1.15f)*1.15f; al = umax(al, -(L2(q, p.z-80.5f)-.38f), .1f); }
  float pm = caja(p, {0, 17.5f, -88}, {1.75f, 6.f, 4.6f}, .35f); pm = umax(pm, -p.z*.45f+p.y*.893f-(93.f*.45f+19.6f*.893f), .5f); pm = min(pm, caja(p, {0, 13.3f, -88}, {3.4f, 1.1f, 6.f}, .5f)); une(r, umin(al, d, .5f) < d ? al : 9, 0); une(r, pm, 0);
  for (float s : {-1.f, 1.f}) { float q = L2(p.x-s*5.4f, p.y-20.2f); r.d = max(r.d, -max(q-1.75f, 79.3f-p.z)); if (p.z > 60) { une(r, max(q-1.72f, fabsf(p.z-79.4f)-.45f), 6); une(r, max(q-1.12f, fabsf(p.z-79.5f)-.6f), 5); } }
  { float q = L2(p.x, p.y-21.6f); r.d = max(r.d, -max(q-1.42f, max(-84.6f-p.z, p.z+82))); if (p.z < -60) { une(r, max(q-1.4f, fabsf(p.z+84.4f)-.5f), 6); une(r, max(q-.95f, fabsf(p.z+84.3f)-.65f), 5); } }
  return r;
}
static inline float ejeZ(float y) { return 62-(y+20)*.30f; }                       // línea central de la empuñadura
static float empunadura(V p, float extra = 0) { float zc = ejeZ(p.y), q = (p.z-zc)*.958f; float hinch = 2.4f*expf(-powf((p.y+80)/20, 2))*(q > 0 ? 1 : .15f), e = 1.2f*expf(-powf((p.y+66)/26, 2)); float d = caja2(p.x, q-hinch*.5f, 13.6f+e+extra, 24.5f+hinch*.5f+extra, 10.5f+extra); return d; }
static R armazon(V p, bool fino = true) {
  float ax = fabsf(p.x);
  // Cubrepolvo con riel
  float cu = caja(p, {0, -20.4f, -23}, {12.5f, 8.3f, 63}, 1.6f); cu = umax(cu, ax*.80f-p.y*.60f-(12.5f*.80f+25*.60f), .9f); cu = umax(cu, -caja(p, {ax < 0 ? 0 : (p.x > 0 ? 14.f : -14.f), -23.4f, -62}, {3.1f, 1.5f, 30}, .5f), .4f);
  if (p.z < -30) for (float z : {-74.f, -64.f, -54.f, -44.f}) cu = umax(cu, -caja(p, {0, -30, z}, {20, 3.1f, 2.6f}, .6f), .4f);
  float em = umax(empunadura(p), umax(p.y+13.5f, -117.5f-p.y, 1.f), 1.6f);
  float ta = umax(caja(p, {0, -19, 52}, {12.9f, 7.2f, 34}, 2.2f), ax*.9f-p.y*.43f-(12.9f*.9f+23*.43f), 1.5f), d = umin(umin(cu, ta, 5), em, 7);
  // Cola de castor bajo la corredera
  float co = caja(p, {0, -16.5f-paso(82, 98, p.z)*1.8f, 84}, {9.2f-3.f*paso(88, 99, p.z), 4.4f, 14.5f}, 3.6f); d = umin(d, co, 9);
  // Guardamonte
  float ex = caja2(p.z-15.5f, p.y+43.5f, 32.5f, 19.2f, 8.5f), in = caja2(p.z-11.5f, p.y+42.2f, 23.2f, 14.4f, 8.f); ex = umax(ex, (p.y+62)*-.94f+(p.z+16)*-.34f, 4); float gm = umax(umax(ex, -in, 1.8f), umax(ax-6.4f-1.6f*paso(-6, -17, p.z), p.y+22, 1.f), 1.8f); d = umin(d, gm, 3.5f); d = umax(d, -umax(in, ax-9, 1.f), 1.2f);
  d = umax(d, -(L2(p.y+68.5f, p.z-39)-9.f), 4.f);                        // apoyo del dedo medio
  if (fino) {
    if (p.z < -10 && p.y < -31) { float q = p.y-roundf(p.y/2.1f)*2.1f; d = umax(d, -(L2(q, p.z+17.6f)-.75f), .2f); }
    // Panel con puntas de agarre; el borde queda marcado por un surco
    float zc = ejeZ(p.y), q = p.z-zc, pa = umax(caja2(q+1.f, p.y+72, 21.5f, 37, 6), -(L2(q+22, p.y+34)-9), 2.f); float rebaje = umin(0, pa+1.6f, 1.2f)*0;
    if (p.y < -33) { float s = paso(.3f, -.5f, pa), b = expf(-powf((pa+.1f)/.55f, 2)); float u = (q*.8f+p.x*.9f*(q > 15 || q < -15 ? 1.f : .0f))/1.9f, v = (p.y+p.z*.3f)/1.65f, fx = u+(((int)floorf(v)) & 1)*.5f; float cx = fx-floorf(fx)-.5f, cy = v-floorf(v)-.5f, c = lim(1.15f-2.2f*L2(cx, cy), 0, 1); d += -.62f*c*s+.30f*s+b*.55f+rebaje; }
  }
  // Brocal del cargador
  d = umin(d, umax(umax(empunadura(p, 1.6f), p.y+108.5f, 1.4f), -117.8f-p.y, 1.2f), 2.5f); d = umax(d, -max(caja2(p.x, (p.z-ejeZ(p.y))*.958f, 11.4f, 18.6f, 3), p.y+100), .8f);
  R r = {d, 1};
  if (fino) {
    // Mandos: retén de corredera, palanca de desarme, botón del cargador y pasadores
    if (p.x < 0) { float re = umax(caja2(p.z-46+(p.y+16)*.3f, p.y+16.2f, 17.5f, 2.9f, 1.5f), fabsf(p.x+14.1f)-1.1f, .7f); re = min(re, umax(caja2(p.z-58.5f, p.y+15.2f, 5.6f, 3.8f, 1.2f), fabsf(p.x+14.6f)-1.9f, .7f)); if (p.z > 53) { float q = p.z-roundf(p.z/1.7f)*1.7f; re = umax(re, -(L2(q, p.x+16.7f)-.6f), .15f); } r.d = umax(r.d, -(re-.35f), .3f); une(r, re, 4); }
    { float pd = umax(caja2(p.z+3, p.y+16.6f, 4.8f, 2.4f, 1.1f), fabsf(ax-13.2f)-1.5f, .6f); r.d = umax(r.d, -(pd-.4f), .3f); float q = p.y-roundf(p.y/1.2f)*1.2f; pd = umax(pd, -(L2(q, ax-14.95f)-.42f), .1f); une(r, pd, 4); }
    { float b = L2(p.y+38.5f, p.z-46.5f), bo = umax(b-4.3f, ax-15.4f, .8f); r.d = umax(r.d, -max(b-4.8f, 10-ax), .5f); float u = (p.y+p.z)*.707f, w = (p.y-p.z)*.707f; u -= roundf(u/1.5f)*1.5f; w -= roundf(w/1.5f)*1.5f; bo = umax(bo, -min(L2(u, ax-15.6f)-.45f, L2(w, ax-15.6f)-.45f), .1f); une(r, bo, 4); }
    for (auto q : {V{0, -21.5f, 33}, V{0, -22.5f, 12}, V{0, -28.5f, 76}}) { float b = L2(p.y-q.y, p.z-q.z); r.d = umax(r.d, -max(b-1.95f, 9-ax), .3f); une(r, umax(b-1.65f, ax-(q.z > 70 ? 13.1f : 12.5f), .5f), 2); }
  }
  // Cañón, recámara y silenciador
  float ca = umin(cilz(p, 0, 0, -113, 10, 7.5f, .5f), umax(caja(p, {0, 3.2f, -6.5f}, {8.8f, 9.6f, 19.4f}, 1.f), L2(p.x, p.y+2)-15.2f, .6f), .6f); ca = umax(ca, -(L2(p.x, p.y)-4.6f), .4f); if (fino && p.y > 10) ca = max(ca, -max(S[T_CALIBRE].en(p.z+8, -(p.x-1.5f)), 12.55f-p.y)); une(r, ca, 2);
  float ro = L2(p.x, p.y), si = cilz(p, 0, 0, -262, -116, 17, 1.6f), an = atan2f(p.y, p.x);
  if (fino) {
    si = umax(si, -(L2(ro-17.3f, p.z+136.5f)-.9f), .3f); si = umax(si, -(L2(ro-17.3f, p.z+252)-.9f), .3f); if (p.z > -133.5f && p.z < -119) { float a = an*17, u = (a+p.z)*.707f, w = (a-p.z)*.707f, k = 2*3.14159265f*17*.707f/53; u -= roundf(u/k)*k; w -= roundf(w/k)*k; si = umax(si, -min(L2(u, ro-17.15f)-.5f, L2(w, ro-17.15f)-.5f), .15f); }
    if (p.z < -139 && p.z > -250) { float k = 3.14159265f/6, b = an-roundf(an/k)*k, z = fabsf(p.z+194.5f)-50; si = umax(si, -(L2(L2(ro*cosf(b)-18.6f, ro*sinf(b)), max(z, 0.f))-2.5f), .5f); }
    si = max(si, -max(S[T_SILEN].en(p.z+126.f, 0)+99, 0.f)); if (p.z < -255) { float k = 3.14159265f/3, b = an-roundf(an/k)*k; si = umax(si, -caja(V{ro*cosf(b), ro*sinf(b), p.z}, {15.4f, 0, -262}, {2.2f, 1.6f, 1.6f}, .5f), .3f); }
  }
  si = umax(si, -(ro-5.4f), .8f); si = umax(si, -max(ro-11, -(p.z+258.8f)), .6f); une(r, si, 3); return r;
}
static R gatillo(V p) {
  float ax = fabsf(p.x), c = L2(p.z+9.5f, p.y+41.5f), d = umax(umax(c-23.8f, 19.4f-c, 1.2f), umax(-(p.y+27.5f)*-1.f, -(p.y+53.5f), 1.f), 1.4f); d = umax(d, -p.z, .5f); d = umax(d, ax-3.9f, 1.4f); float h = umax(umax(c-22, 18.3f-c, .8f), umax(-(p.y+34)*-1.f, -(p.y+52), .8f), .9f); h = umax(umax(h, -p.z, .5f), ax-1.35f, .6f); d = umax(d, -max(ax-1.75f, 20.4f-c)*1.f+0*c, .3f); return une({d, 4}, {h, 0});
}
static R cargador(V p) {
  float q = (p.z-ejeZ(p.y))*.958f, ax = fabsf(p.x), d = umax(caja2(p.x, q, 10.7f, 17.6f, 2.6f), umax(p.y+17, -119-p.y, .5f), .8f);
  for (int i = 0; i < 5; i++) d = umax(d, -max(L2(p.y+48+i*13, q-11)-1.8f, 9.6f-ax), .4f); d = umax(d, -(L2(max(fabsf(p.y+72)-38, 0.f), L2(ax-11.6f, q+4)-1.7f)), .4f);
  float b = umax(caja2(p.x, q+1.5f, 14.6f, 27.4f, 8), umax(p.y+118, -127.5f-p.y, 1.f), 1.8f); b = umax(b, -(L2(p.y+122.7f, caja2(p.x, q+1.5f, 14.9f, 27.7f, 8))-.8f), .3f); R r = une({d, 0}, {b, 1});
  // Cartucho superior a la vista
  float y = -13.5f; float e = L2(p.x, p.y-y+.0f*q), vz = q; une(r, umax(umax(e-4.95f, fabsf(vz-4)-9.8f, .4f), -max(fabsf(L2(e, 0)-4.95f)-.5f, fabsf(vz-12.6f)-.6f), .2f), 7); une(r, umax(L2(e, max(-(vz+6), 0.f)*.62f)-4.55f, vz+5.6f, .3f), 2); return r;
}
