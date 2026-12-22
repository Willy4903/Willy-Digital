// Operaciones de campo de distancia (milímetros). El arma apunta hacia -z; y arriba; x a la derecha; el eje del cañón es y = 0.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
using namespace std;
struct V { float x, y, z; }; static inline V operator+(V a, V b) { return {a.x+b.x, a.y+b.y, a.z+b.z}; } static inline V operator-(V a, V b) { return {a.x-b.x, a.y-b.y, a.z-b.z}; } static inline V operator*(V a, float k) { return {a.x*k, a.y*k, a.z*k}; }
static inline float dot(V a, V b) { return a.x*b.x+a.y*b.y+a.z*b.z; } static inline float largo(V a) { return sqrtf(dot(a, a)); } static inline V cruz(V a, V b) { return {a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x}; } static inline V uni(V a) { return a*(1/max(largo(a), 1e-9f)); }
static inline float L2(float a, float b) { return sqrtf(a*a+b*b); } static inline float lim(float x, float a, float b) { return x < a ? a : x > b ? b : x; } static inline float mez(float a, float b, float t) { return a+(b-a)*t; }
static inline float paso(float a, float b, float x) { float t = lim((x-a)/(b-a), 0, 1); return t*t*(3-2*t); }
static inline float umin(float a, float b, float k) { float h = max(k-fabsf(a-b), 0.f)/k; return min(a, b)-h*h*k*.25f; } static inline float umax(float a, float b, float k) { return -umin(-a, -b, k); }
/** Caja redondeada con centro c, semiejes b y radio r. */
static inline float caja(V p, V c, V b, float r) { p = p-c; V q = {fabsf(p.x)-b.x+r, fabsf(p.y)-b.y+r, fabsf(p.z)-b.z+r}; return largo({max(q.x, 0.f), max(q.y, 0.f), max(q.z, 0.f)})+min(max(q.x, max(q.y, q.z)), 0.f)-r; }
static inline float caja2(float x, float y, float a, float b, float r) { float u = fabsf(x)-a+r, v = fabsf(y)-b+r; return L2(max(u, 0.f), max(v, 0.f))+min(max(u, v), 0.f)-r; }
/** Extrusión de un perfil 2D con canto redondeado. */
static inline float extru(float d2, float h, float r) { float u = d2+r, v = h+r; return L2(max(u, 0.f), max(v, 0.f))+min(max(u, v), 0.f)-r; }
static inline float cilz(V p, float cx, float cy, float z0, float z1, float R, float r) { return extru(L2(p.x-cx, p.y-cy)-R, fabsf(p.z-(z0+z1)*.5f)-(z1-z0)*.5f, r); }
static inline float cilx(V p, float cy, float cz, float x0, float x1, float R, float r) { return extru(L2(p.y-cy, p.z-cz)-R, fabsf(p.x-(x0+x1)*.5f)-(x1-x0)*.5f, r); }
static inline float cily(V p, float cx, float cz, float y0, float y1, float R, float r) { return extru(L2(p.x-cx, p.z-cz)-R, fabsf(p.y-(y0+y1)*.5f)-(y1-y0)*.5f, r); }
/** Cono redondeado entre dos puntos. */
static inline float cono(V p, V a, V b, float r1, float r2) {
  V ba = b-a; float l2 = dot(ba, ba), rr = r1-r2, a2 = l2-rr*rr, il2 = 1/l2; V pa = p-a; float y = dot(pa, ba), z = y-l2; V q = pa*l2-ba*y; float x2 = dot(q, q), y2 = y*y*l2, z2 = z*z*l2, k = (rr > 0 ? 1 : -1)*rr*rr*x2;
  if ((z > 0 ? 1 : -1)*a2*z2 > k) return sqrtf(x2+z2)*il2-r2; if ((y > 0 ? 1 : -1)*a2*y2 < k) return sqrtf(x2+y2)*il2-r1; return (sqrtf(x2*a2*il2)+y*rr)*il2-r1;
}
static inline float azar(int x, int y, int z) { unsigned h = x*374761393u+y*668265263u+z*2147483647u*3u; h = (h^(h>>13))*1274126177u; return ((h^(h>>16))&0xffffff)/16777215.f; }
static inline float ruido(V p) { int x = (int)floorf(p.x), y = (int)floorf(p.y), z = (int)floorf(p.z); float a = p.x-x, b = p.y-y, c = p.z-z; a = a*a*(3-2*a); b = b*b*(3-2*b); c = c*c*(3-2*c);
  auto f = [&](int i, int j, int k) { return azar(x+i, y+j, z+k); }; return mez(mez(mez(f(0,0,0), f(1,0,0), a), mez(f(0,1,0), f(1,1,0), a), b), mez(mez(f(0,0,1), f(1,0,1), a), mez(f(0,1,1), f(1,1,1), a), b), c)*2-1; }
/** Texto o dibujo como campo de distancia 2D: negativo dentro del trazo. */
struct Sello { int w = 0, h = 0; float mm = 1; vector<float> d; float en(float u, float v) const { float x = u/mm+w*.5f-.5f, y = h*.5f-.5f-v/mm; if (x < 0 || y < 0 || x >= w-1 || y >= h-1) return 9; int i = (int)x, j = (int)y; float a = x-i, b = y-j; const float* q = &d[size_t(j)*w+i]; return mez(mez(q[0], q[1], a), mez(q[w], q[w+1], a), b); } };
