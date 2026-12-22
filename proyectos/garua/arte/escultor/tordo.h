// Tordo C: subfusil ficticio de los guardias. Mismos ejes y materiales que la pistola.
#pragma once
#include "arma.h"
static R armazon2(V p) { return armazon(p, true); }
/** parte: 0 completo (el que cargan los guardias), 1 sin piezas móviles, 2 cargador, 3 palanca de carga y cierre, 4 disparador. */
static R tordoP(V p, int parte) {
  float ax = fabsf(p.x);
  // Cajón de mecanismos con chaflán, rebaje lateral y ventana de expulsión con el cierre a la vista
  float ca = caja(p, {0, 1, 24}, {16.5f, 23, 118}, 3.5f); ca = umax(ca, ax*.78f+p.y*.62f-25.2f, 1.2f); ca = umax(ca, -max(caja2(p.y+5, p.z-62, 8.5f, 66, 4), 15.2f-ax), .9f);
  { float j = fabsf(p.y+15.5f)-.45f; ca = umax(ca, -max(j, 15.6f-ax), .3f); float k = fabsf(p.z+20)-.4f; if (p.y > -15) ca = umax(ca, -max(k, 15.9f-ax), .3f); }
  if (p.x > 0) ca = umax(ca, -max(caja2(p.y-7, p.z+24, 7.6f, 26, 2), 10.5f-p.x), .8f); else ca = umax(ca, -max(caja2(p.y-13.5f, p.z+34, 2.3f, 44, 2.2f), 9.f-ax), .5f);
  if (p.x < 0) { ca = max(ca, -max(S[T_TORDO].en(p.z-66, p.y+5), 14.85f-ax)); ca = max(ca, -max(S[T_SELECTOR].en(p.z-116, p.y-9.5f), 16.15f-ax)); } else ca = max(ca, -max(S[T_NUM].en(-(p.z-70), p.y+5), 14.9f-ax));
  R r = {ca, 1};
  une(r, umax(caja(p, {0, 6, -22}, {11.6f, 9, 36}, 2), -caja(p, {13, 8, -4}, {3, 3.4f, 5}, .8f), .4f), 2);
  // Riel superior continuo
  float q = p.z-roundf(p.z/10)*10, ri = caja(p, {0, 26, -38}, {10.6f, 3.6f, 172}, .7f); ri = umax(ri, -caja({p.x, p.y, q}, {0, 30, 0}, {20, 2.9f, 2.7f}, .4f), .3f); ri = umax(ri, -caja(p, {p.x > 0 ? 11.8f : -11.8f, 25.2f, p.z}, {2.4f, 1.1f, 5}, .3f), .4f); une(r, ri, 0);
  // Guardamanos octogonal con ventanas alargadas
  float gy = fabsf(p.y), gu = umax(umax(ax-17.2f, gy-17.8f, 1), (ax+gy)*.7071f-20.6f, 1.5f); gu = umax(gu, fabsf(p.z+153)-62.5f, 1.8f); gu = umax(gu, -(L2(p.x, p.y)-12.6f), .8f);
  { float z = p.z+153, i = lim(roundf(z/38), -1, 1), w = z-i*38; gu = umax(gu, -caja2(p.y, w, 4.6f, 14, 4.5f), 1); if (p.y < 0) gu = umax(gu, -caja2(p.x, w, 4.2f, 13, 4), 1); float u = (ax-gy)*.7071f; gu = umax(gu, -max(caja2(u, w, 2.6f, 11, 2.5f), 14.f-(ax+gy)*.7071f), .8f); } une(r, gu, 1);
  // Cañón y bocacha con tres cortes
  float ro = L2(p.x, p.y), cn = cilz(p, 0, 0, -240, 0, 7.4f, .4f), bo = cilz(p, 0, 0, -272, -226, 11.8f, 1.4f); for (float z : {-262.f, -253.f, -244.f}) bo = umax(bo, -max(fabsf(p.z-z)-1.7f, 3.4f-ax), .4f); { float a = atan2f(p.y, p.x), k = 3.14159265f/6, b = a-roundf(a/k)*k; if (p.z > -239) bo = umax(bo, -(L2(ro*cosf(b)-12.4f, ro*sinf(b))-1.5f), .3f); } cn = umin(cn, bo, .8f); cn = umax(cn, -(ro-4.7f), .4f); une(r, cn, 0);
  // Empuñadura de pistola con punteado
  float zc = 66-(p.y+26)*.34f, w = (p.z-zc)*.947f, h = 1.8f*expf(-powf((p.y+74)/20, 2))*(w > 0), em = umax(caja2(p.x, w-h*.5f, 13.2f, 21.5f+h*.5f, 10), umax(p.y+16, -113-p.y, 1), 2.2f); { float s = paso(.3f, -.5f, umax(caja2(w, p.y+70, 18.5f, 30, 6), 0, 2)); int f = (int)floorf(p.y/2.1f); float cx = w/2.3f+(f&1)*.5f, cy = p.y/2.1f; cx -= floorf(cx)+.5f; cy -= floorf(cy)+.5f; em -= (lim(1.1f-2.2f*L2(cx, cy), 0, 1)*.6f-.3f)*s; } em = umin(em, umax(caja2(p.x, w, 14.4f, 22.8f, 10.5f), fabsf(p.y+113)-3, 1.5f), 1);
  // Guardamonte, brocal y disparador
  float gm = umax(caja2(p.z-16, p.y+36, 35, 21, 8), -caja2(p.z-17, p.y+34.6f, 29, 17.2f, 7), 1.5f); gm = umax(gm, umax(ax-6.6f, p.y+16, 1), 1.6f); em = umin(em, gm, 4); float zb = -47-.0009f*(p.y+20)*(p.y+20), br = umax(caja2(p.x, p.z-zb, 15.4f, 27.5f, 4.5f), umax(p.y+16, -56-p.y, 1), 1.8f); br = umax(br, -(L2(p.y+36, ax-16.6f)-1.9f), .6f); br = umax(br, -(L2(p.y+44, ax-16.6f)-1.9f), .6f); em = umin(em, br, 5); if (em < r.d) r = {em, 1}; else r.d = min(r.d, em);
  if (parte == 0 || parte == 4) { float c = L2(p.z+6, p.y+36), t = umax(umax(c-24, 19.8f-c, 1.2f), umax(p.y+20, -48.5f-p.y, 1), 1.2f); t = umax(umax(t, -p.z, .5f), ax-3.6f, 1.2f); if (parte == 4) return {t, 4}; une(r, t, 4); }
  // Cargador curvo con costillas y tope
  float mz = p.z-zb, mg = umax(caja2(p.x, mz, 11.2f, 22.5f, 3), umax(p.y+30, -178-p.y, .5f), .8f); for (int i = 0; i < 7; i++) mg = umax(mg, -max(L2(p.y+70+i*14, ax-11.9f)-1.5f, fabsf(mz)-15), .5f); float tope = umax(caja2(p.x, mz, 13.2f, 25, 4.5f), fabsf(p.y+180)-5, 1.5f); if (parte == 2) { R q = {mg, 0}; une(q, tope, 1); return q; } if (parte == 0) { une(r, mg, 0); une(r, tope, 1); } else if (parte == 1) r.d = umax(r.d, -max(caja2(p.x, mz, 11.8f, 23.1f, 3), -52.f-p.y), .3f);
  // Culata: dos tubos, apoyo de mejilla y cantonera de goma
  float cu = min(cilz({ax, p.y, p.z}, 9, 9, 130, 292, 4.3f, .6f), cilz(p, 0, -13, 130, 288, 4.3f, .6f)); cu = umin(cu, caja(p, {0, 1, 146}, {15, 20, 7}, 4), 1.2f); une(r, cu, 0); float ap = umax(caja(p, {0, 15, 218}, {13.5f, 8.5f, 44}, 5), -caja(p, {0, 4, 218}, {7, 8, 60}, 3), 1); une(r, ap, 1);
  float cj = caja(p, {0, -26, 297-.10f*fabsf(p.y+26)*.4f}, {14, 47, 9}, 6); if (p.z > 300) { float k = p.y-roundf(p.y/5)*5; cj = umax(cj, -(L2(k, p.z-306.5f)-1.3f), .4f); } une(r, cj, 1);
  // Empuñadura delantera corta
  float ed = cono(p, {0, -24, -170}, {0, -74, -160}, 14.5f, 13.2f); ed = umin(ed, caja(p, {0, -18.5f, -168}, {12, 4.5f, 26}, 2.5f), 5); { float k = p.y-roundf(p.y/6)*6; if (p.y < -34) ed = umax(ed, -(L2(k, L2(p.x, p.z+166)-15.4f)-1.7f), .7f); } une(r, ed, 1);
  // Mira de punto rojo: base, capota y lentes
  float mb = caja(p, {0, 34, 20}, {13, 5, 27}, 2), mh = umax(caja(p, {0, 51, 6}, {17.5f, 16.5f, 13}, 4), -caja(p, {0, 51.5f, 6}, {14, 13, 30}, 3), 1); mh = umax(mh, p.z*.35f+p.y*.94f-(18*.35f+63*.94f), 1); mb = umin(mb, mh, 2); for (float z : {4.f, 36.f}) mb = min(mb, umax(L2(p.y-31, p.z-z)-3.6f, fabsf(p.x-13)-4, .8f)); une(r, mb, 0); if (parte == 0) une(r, caja(p, {0, 51.5f, 1}, {14.3f, 13.3f, .9f}, .3f), 4);   // en primera persona el vidrio es transparente y lo dibuja el juego une(r, caja(p, {0, 41, 28}, {2.2f, 1.6f, 2.2f}, .5f), 5);
  // Mandos: palanca de carga, selector y pasadores
  float pc = 1e9f; if (p.x < 0) { pc = cilx(p, 13.5f, -58, -36, -9, 5, 1); { float a = atan2f(p.y-13.5f, p.z+58), k = 3.14159265f/8, b = a-roundf(a/k)*k, s = L2(p.y-13.5f, p.z+58); if (p.x < -20) pc = umax(pc, -(L2(s*cosf(b)-5.3f, s*sinf(b))-.7f), .2f); } if (parte == 0) une(r, pc, 4); float a = -.5f, y = p.y+.5f, z = p.z-94, u = z*cosf(a)-y*sinf(a), v = z*sinf(a)+y*cosf(a); float se = umax(umin(L2(y, z)-6, caja2(u-9, v, 11, 2.6f, 2), 2), fabsf(p.x+16.6f)-2.4f, .7f); une(r, se, 4); }
  if (parte == 3) { R q = {pc, 4}; une(q, umax(caja(p, {12.6f, 7, -24}, {2.1f, 6.8f, 25}, 1), -max(caja2(p.y-7, p.z+24, 2, 14, 1.8f), 13.9f-p.x), .4f), 2); return q; }
  for (auto s : {V{0, -10, 24}, V{0, -10, 84}, V{0, -18, -75}, V{0, 14, 108}}) { float b = L2(p.y-s.y, p.z-s.z); r.d = max(r.d, -max(b-2.9f, 13.5f-ax)); une(r, umax(b-2.6f, ax-(s.z < 0 ? 15.6f : 16.f), .5f), 2); }
  // Anilla de correa trasera
  float an = L2(L2(p.y-2, p.z-153)-6.5f, p.x+16.5f)-1.6f; une(r, an, 2); return r;
}
static R tordo(V p) { return tordoP(p, 0); } static R tordo_cuerpo(V p) { return tordoP(p, 1); } static R tordo_cargador(V p) { return tordoP(p, 2); } static R tordo_cierre(V p) { return tordoP(p, 3); } static R tordo_gatillo(V p) { return tordoP(p, 4); }
