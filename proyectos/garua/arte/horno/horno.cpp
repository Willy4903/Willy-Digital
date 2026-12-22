// Horneador de luz de Garúa: radiosidad por pasadas sobre receptores (texeles y vértices) con Embree.
// Grupos: 0-2 = luz fija en RGB, 3 = tubo que parpadea, 4 = cielo y luna, 5 = balizas de alarma.
// Las salas cerradas reciben el cielo por portales; en las abiertas (op[0] = 1), los rayos que escapan leen el mapa de cielo.
// Compilar: g++ -O3 -march=native -ffast-math -fopenmp -std=c++17 horno/horno.cpp -o /opt/arte/horno -lembree4   (igual para filtro.cpp, sin -lembree4)
// Uso: horno entrada.bin salida.bin muestrasDirectas muestrasRebote rebotes (con 0 muestras directas reutiliza la salida y solo recalcula las sondas)
#include <embree4/rtcore.h>
#include <omp.h>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <algorithm>
#include <chrono>
using namespace std;
struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x+b.x, a.y+b.y, a.z+b.z}; } static inline V operator-(V a, V b) { return {a.x-b.x, a.y-b.y, a.z-b.z}; } static inline V operator*(V a, float k) { return {a.x*k, a.y*k, a.z*k}; }
static inline float dot(V a, V b) { return a.x*b.x+a.y*b.y+a.z*b.z; } static inline V cruz(V a, V b) { return {a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x}; } static inline V uni(V a) { return a*(1/sqrtf(max(dot(a, a), 1e-20f))); }
struct Rng { uint64_t s; Rng(uint64_t a) : s(a*0x9E3779B97F4A7C15ull^0xD1B54A32D192ED03ull) { u(); u(); } uint32_t u() { s = s*6364136223846793005ull+1442695040888963407ull; uint32_t x = uint32_t(((s>>18)^s)>>27), r = uint32_t(s>>59); return (x>>r)|(x<<((-r)&31)); } float f() { return (u()>>8)*(1.f/16777216.f); } };
constexpr int G = 6; constexpr float PI = 3.14159265f;
struct Tri { V a, b, c; float uv[6], lm[6]; int32_t vid[3], mat; float col[3], emi[3]; int32_t grupo; };      // vid: receptores de vértice, o -1 si usa lightmap
struct Rec { V p, n, t; float s; V du, dv; int32_t isla, px; };
struct Luz { int32_t tipo, grupo; V a, u, v; float r, L[3]; float n[3]; int32_t doble; };                               // tipo 0 tubo (a, u = eje), 1 rectángulo (a centro, u y v semiejes), 2 portal de cielo, 3 luna (a = dirección)
struct Mat { int32_t w, h, off, tinte; };
static vector<Tri> T; static vector<Rec> R; static vector<Luz> L; static vector<Mat> M; static vector<float> tex; static vector<int32_t> mapa; static int W, H; static RTCScene esc;
struct Sonda { V p; }; static vector<Sonda> sh, rf;
template <class A> static void lee(FILE* f, vector<A>& v) { int32_t n; if (fread(&n, 4, 1, f) != 1) exit(1); v.resize(n); if (n && fread(v.data(), sizeof(A), n, f) != (size_t)n) exit(1); }

static inline void rayo(RTCRayHit& r, V o, V d, float t0, float t1) { r.ray.org_x = o.x; r.ray.org_y = o.y; r.ray.org_z = o.z; r.ray.dir_x = d.x; r.ray.dir_y = d.y; r.ray.dir_z = d.z; r.ray.tnear = t0; r.ray.tfar = t1; r.ray.mask = -1; r.ray.flags = 0; r.ray.time = 0; r.hit.geomID = RTC_INVALID_GEOMETRY_ID; r.hit.instID[0] = RTC_INVALID_GEOMETRY_ID; rtcIntersect1(esc, &r); }
static inline bool tapado(V o, V d, float t0, float t1) { RTCRay r; r.org_x = o.x; r.org_y = o.y; r.org_z = o.z; r.dir_x = d.x; r.dir_y = d.y; r.dir_z = d.z; r.tnear = t0; r.tfar = t1; r.mask = 1; r.flags = 0; r.time = 0; rtcOccluded1(esc, &r); return r.tfar < 0; }

static void albedo(const Tri& t, float u, float v, float* a) {
  const Mat& m = M[t.mat]; float w = 1-u-v, s = t.uv[0]*w+t.uv[2]*u+t.uv[4]*v, q = t.uv[1]*w+t.uv[3]*u+t.uv[5]*v; s -= floorf(s); q -= floorf(q);
  int x = min(int(s*m.w), m.w-1), y = min(int((1-q)*m.h), m.h-1); const float* c = &tex[m.off+(size_t(y)*m.w+x)*4]; for (int i = 0; i < 3; i++) a[i] = min(c[i]*(m.tinte ? 1+(t.col[i]-1)*c[3] : t.col[i]), .92f);
}
static vector<float> env; static vector<int32_t> op;         // cielo equirrectangular de 256 × 128 (luminancia) y opciones
static void cielo(V d, float* c) {
  if (!env.empty()) { float u = (atan2f(d.z, d.x)/(2*PI)+1)*256-.5f, v = acosf(min(max(d.y, -1.f), 1.f))/PI*128-.5f; int x = int(floorf(u)), y = min(max(int(floorf(v)), 0), 126); float a = u-x, b = min(max(v-y, 0.f), 1.f); auto e = [&](int i, int j) { return env[size_t(j)*256+((i%256)+256)%256]; }; float l = ((e(x, y)*(1-a)+e(x+1, y)*a)*(1-b)+(e(x, y+1)*(1-a)+e(x+1, y+1)*a)*b)*1.85f; c[0] = l*.62f; c[1] = l*1.04f; c[2] = l*1.77f; return; }
  float h = max(d.y, 0.f); for (int i = 0; i < 3; i++) c[i] = (.35f+.65f*h)*(i == 0 ? .30f : i == 1 ? .50f : .85f); }
static vector<float> E;                                      // irradiancia previa por receptor
static inline void previa(const Tri& t, float u, float v, const float*& e, float* tmp) {
  if (t.vid[0] < 0) { float w = 1-u-v; int x = min(max(int((t.lm[0]*w+t.lm[2]*u+t.lm[4]*v)*W), 0), W-1), y = min(max(int((t.lm[1]*w+t.lm[3]*u+t.lm[5]*v)*H), 0), H-1); int k = mapa[size_t(y)*W+x]; static const float cero[G] = {}; e = k < 0 ? cero : &E[size_t(k)*G]; return; }
  float w = 1-u-v; const float *a = &E[size_t(t.vid[0])*G], *b = &E[size_t(t.vid[1])*G], *c = &E[size_t(t.vid[2])*G]; for (int i = 0; i < G; i++) tmp[i] = a[i]*w+b[i]*u+c[i]*v; e = tmp;
}
/** Radiancia saliente en un impacto, por grupo. Devuelve falso si es la cara de atrás. */
static bool saliente(const RTCRayHit& h, V d, float* o, bool emite) {
  const Tri& t = T[h.hit.primID]; V n = {h.hit.Ng_x, h.hit.Ng_y, h.hit.Ng_z}; for (int i = 0; i < G; i++) o[i] = 0; if (dot(n, d) > 0) return false;
  float a[3], tmp[G]; albedo(t, h.hit.u, h.hit.v, a); const float* e; previa(t, h.hit.u, h.hit.v, e, tmp);
  for (int i = 0; i < 3; i++) o[i] = a[i]*e[i]/PI; o[3] = (a[0]*.28f+a[1]*.44f+a[2]*.28f)*e[3]/PI; o[4] = (a[0]*.18f+a[1]*.32f+a[2]*.50f)*e[4]/PI; o[5] = a[0]*e[5]/PI;
  if (emite) { if (t.grupo <= 1) for (int i = 0; i < 3; i++) o[i] += t.emi[i]; else o[t.grupo == 2 ? 3 : t.grupo == 3 ? 5 : 4] += t.emi[t.grupo == 3 ? 0 : 1]; }
  return true;
}
struct Base { V t, b, n; }; static inline V mundo(const Base& m, V a) { return m.t*a.x+m.b*a.y+m.n*a.z; }
static const float B1[3] = {.81649658f, 0, .57735027f}, B2[3] = {-.40824829f, .70710678f, .57735027f}, B3[3] = {-.40824829f, -.70710678f, .57735027f};
struct Acu { float e[G], b[3]; };
static inline void suma(Acu& a, const Base& m, V d, const float* c, float k) {   // k = 1/pdf; c = radiancia
  float z = dot(d, m.n); if (z <= 0) return; float x = dot(d, m.t), y = dot(d, m.b); for (int i = 0; i < G; i++) a.e[i] += c[i]*z*k;
  float l = (c[0]*.3f+c[1]*.6f+c[2]*.1f+c[3]+c[4]*.8f)*k; a.b[0] += l*max(0.f, x*B1[0]+z*B1[2]); a.b[1] += l*max(0.f, x*B2[0]+y*B2[1]+z*B2[2]); a.b[2] += l*max(0.f, x*B3[0]+y*B3[1]+z*B3[2]);
}
/** Luz directa: una muestra por luz. */
static void directa(Acu& a, const Base& m, V p, Rng& g, float k, float estr) {
  for (const Luz& l : L) {
    float c[G] = {}; V d; float dist, w;
    if (l.tipo == 3) { V z = uni(l.a*-1), x = uni(cruz(z, {0, 0, 1})), y = cruz(z, x); float r = sqrtf(g.f())*l.r, q = g.f()*2*PI; d = uni(z+x*(r*cosf(q))+y*(r*sinf(q))); if (dot(d, m.n) <= 0) continue; dist = 50; w = 1; c[4] = l.L[0]; }
    else if (l.tipo == 0) { V q = l.a+l.u*fmodf(estr+g.f()*.25f, 1.f); d = q-p; float d2 = dot(d, d); dist = sqrtf(d2); d = d*(1/dist); if (dot(d, m.n) <= 0) continue; V e = uni(l.u); float sn = sqrtf(max(0.f, 1-dot(d, e)*dot(d, e))); w = 2*l.r*sqrtf(dot(l.u, l.u))*sn/max(d2, 4e-4f); }
    else {
      float s = fmodf(estr*7.f+g.f()*.25f, 1.f)*2-1, q = g.f()*2-1; V x = l.a+l.u*s+l.v*q, n = {l.n[0], l.n[1], l.n[2]}; d = x-p; float d2 = dot(d, d); dist = sqrtf(d2); d = d*(1/dist); if (dot(d, m.n) <= 0) continue; float cs = -dot(d, n); if (l.doble) cs = .35f+.65f*fabsf(cs); if (cs <= 0) continue; w = cs*4*sqrtf(dot(l.u, l.u)*dot(l.v, l.v))/max(d2, 1e-3f);
      if (l.tipo == 2) { float q3[3]; cielo(d, q3); c[4] = (q3[0]*.18f+q3[1]*.32f+q3[2]*.50f)*2*l.L[0]; }
    }
    if (l.tipo < 2) { if (l.grupo == 0) for (int i = 0; i < 3; i++) c[i] = l.L[i]; else c[l.grupo == 1 ? 3 : 5] = l.L[1]; }
    // Ruleta: las luces de aporte ínfimo se muestrean poco
    float ap = (c[0]+c[1]+c[2]+c[3]+c[4]+c[5])*w*dot(d, m.n), pr = min(1.f, ap/.02f); if (pr < 1) { if (g.f() > pr) continue; w /= pr; }
    float fin = l.tipo == 3 ? 60.f : dist-(l.tipo == 0 ? .02f : .05f); if (l.tipo == 2) fin = dist-.001f; if (fin > .002f && tapado(p, d, .001f, fin)) continue;
    suma(a, m, d, c, w*k);
  }
}
static inline V coseno(Rng& g, int i, int n) { int r = max(1, int(sqrtf(float(n)))); float u = i < r*r ? ((i%r)+g.f())/r : g.f(), v = i < r*r ? ((i/r)+g.f())/r : g.f(), q = sqrtf(u), a = 2*PI*v; return {q*cosf(a), q*sinf(a), sqrtf(max(0.f, 1-u))}; }
int main(int ac, char** av) {
  FILE* f = fopen(av[1], "rb"); int nd = atoi(av[3]), nr = atoi(av[4]), reb = atoi(av[5]); lee(f, T); lee(f, R); lee(f, L); lee(f, M); lee(f, tex); { int32_t q[2]; if (fread(q, 4, 2, f) != 2) return 1; W = q[0]; H = q[1]; } lee(f, mapa); lee(f, sh); lee(f, rf); lee(f, env); lee(f, op); fclose(f); const bool abierto = !op.empty() && op[0]; const float escCielo = op.size() > 1 ? op[1]/1000.f : 1.f;
  auto t0 = chrono::steady_clock::now(); auto seg = [&] { return chrono::duration<double>(chrono::steady_clock::now()-t0).count(); };
  RTCDevice dev = rtcNewDevice(nullptr); esc = rtcNewScene(dev); rtcSetSceneFlags(esc, RTC_SCENE_FLAG_ROBUST); rtcSetSceneBuildQuality(esc, RTC_BUILD_QUALITY_HIGH);
  // Dos geometrías con el mismo índice de triángulo: los emisores no proyectan sombra (máscara 2)
  vector<int32_t> ids[2]; for (size_t i = 0; i < T.size(); i++) ids[T[i].emi[0]+T[i].emi[1]+T[i].emi[2] > 0].push_back(i);
  { vector<Tri> q; q.reserve(T.size()); for (int k = 0; k < 2; k++) for (int i : ids[k]) q.push_back(T[i]); T.swap(q); }
  size_t n0 = ids[0].size();
  for (int k = 0; k < 2; k++) {
    size_t a = k ? n0 : 0, n = ids[k].size(); if (!n && k) continue; RTCGeometry g = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_TRIANGLE); float* v = (float*)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, 12, n*3); unsigned* x = (unsigned*)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, 12, n);
    for (size_t i = 0; i < n; i++) { const Tri& t = T[a+i]; V p[3] = {t.a, t.b, t.c}; for (int j = 0; j < 3; j++) { v[i*9+j*3] = p[j].x; v[i*9+j*3+1] = p[j].y; v[i*9+j*3+2] = p[j].z; x[i*3+j] = i*3+j; } }
    rtcSetGeometryMask(g, k ? 2 : 1); rtcCommitGeometry(g); rtcAttachGeometryByID(esc, g, k); rtcReleaseGeometry(g);
  }
  rtcCommitScene(esc); size_t N = R.size(); vector<Acu> D(N, Acu{}), I(N); vector<float> ao(N), inv(N); E.assign(N*G, 0);
  auto prim = [&](RTCRayHit& h) { if (h.hit.geomID == 1) h.hit.primID += n0; };
  auto base = [&](const Rec& r) { Base m; m.n = r.n; m.t = r.t; m.b = cruz(r.n, r.t)*r.s; return m; };
  fprintf(stderr, "%zu triángulos, %zu receptores, %zu luces\n", T.size(), N, L.size());
  // Oclusión corta y validez: un receptor metido en otra pieza ve caras traseras
  #pragma omp parallel for schedule(dynamic, 2048)
  for (size_t i = 0; i < N; i++) { const Rec& r = R[i]; Base m = base(r); Rng g(i+1); int tras = 0, n = 49; float o = 0; for (int k = 0; k < n; k++) { V d = mundo(m, coseno(g, k, n)); RTCRayHit h; rayo(h, r.p+r.n*.0015f, d, 0, 1e4f); if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) continue; prim(h); V ng = {h.hit.Ng_x, h.hit.Ng_y, h.hit.Ng_z}; if (dot(ng, d) > 0 && h.hit.geomID == 0) tras++; o += max(0.f, 1-h.ray.tfar/.6f); } ao[i] = 1-o/n; inv[i] = float(tras)/n; }
  fprintf(stderr, "validez %.1f s\n", seg());
  // Los texeles inválidos leen al válido más cercano de su isla
  { vector<int32_t> cola; vector<char> ok(N); for (size_t i = 0; i < N; i++) ok[i] = R[i].px < 0 || inv[i] < .22f; vector<int32_t> org(mapa); for (size_t p = 0; p < mapa.size(); p++) { int k = mapa[p]; if (k >= 0 && ok[k]) cola.push_back(p); else if (k >= 0) mapa[p] = -2-k; }
    for (size_t q = 0; q < cola.size(); q++) { int p = cola[q], x = p%W, y = p/W; int di[4][2] = {{1,0},{-1,0},{0,1},{0,-1}}; for (auto& d : di) { int a = x+d[0], b = y+d[1]; if (a < 0 || b < 0 || a >= W || b >= H) continue; int z = b*W+a; if (mapa[z] <= -2 && R[-2-mapa[z]].isla == R[mapa[p]].isla) { mapa[z] = mapa[p]; cola.push_back(z); } } } }
  #pragma omp parallel for schedule(dynamic, 512)
  for (size_t i = 0; i < N; i++) { const Rec& r = R[i]; Base m = base(r); Rng g(i*31+7); Acu a{}; for (int k = 0; k < nd; k++) { V p = r.p+r.du*(g.f()*2-1)+r.dv*(g.f()*2-1)+r.n*.0015f; directa(a, m, p, g, 1.f/nd, (k+g.f())/nd); } D[i] = a; }
  for (size_t i = 0; i < N; i++) for (int c = 0; c < G; c++) E[i*G+c] = D[i].e[c];
  fprintf(stderr, "directa %.1f s\n", seg());
  if (!nd) { FILE* p = fopen(av[2], "rb"); int32_t q; vector<float> o(N*(G+6)); if (!p || fread(&q, 4, 1, p) != 1 || size_t(q) != N || fread(o.data(), 4, o.size(), p) != o.size()) return 2; fclose(p); for (size_t i = 0; i < N; i++) { float* s = &o[i*(G+6)]; for (int c = 0; c < G; c++) E[i*G+c] = s[c]; for (int c = 0; c < 3; c++) { D[i].b[c] = s[G+c]; D[i].e[c] = s[G+5]; } } }   // solo recalcula sondas
  for (int b = 0; b < (nd ? reb : 0); b++) {
    bool fin = b == reb-1; int n0r = fin ? nr : max(16, nr/8);
    #pragma omp parallel for schedule(dynamic, 512)
    for (size_t i = 0; i < N; i++) {
      const Rec& r = R[i]; Base m = base(r); Rng g(i*17+b*1000003+3); Acu a{}; int n = r.px < 0 && fin ? n0r*3 : n0r;
      for (int k = 0; k < n; k++) { V d = mundo(m, coseno(g, k, n)); V p = r.p+r.du*(g.f()*2-1)+r.dv*(g.f()*2-1)+r.n*.0015f; RTCRayHit h; rayo(h, p, d, 0, 1e4f); float o[G] = {}; if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) { if (!abierto) continue; float q3[3]; cielo(d, q3); o[4] = q3[1]*2*escCielo; } else { prim(h); if (!saliente(h, d, o, false)) continue; } float z = max(dot(d, m.n), 1e-3f); suma(a, m, d, o, PI/z/n); }
      I[i] = a;
    }
    for (size_t i = 0; i < N; i++) for (int c = 0; c < G; c++) E[i*G+c] = D[i].e[c]+I[i].e[c];
    fprintf(stderr, "rebote %d (%d rayos) %.1f s\n", b+1, n0r, seg());
  }
  f = fopen(av[2], "wb"); int32_t q = N; fwrite(&q, 4, 1, f);
  for (size_t i = 0; i < N; i++) { float o[G+6]; for (int c = 0; c < G; c++) o[c] = E[i*G+c]; for (int c = 0; c < 3; c++) o[G+c] = D[i].b[c]+I[i].b[c]; o[G+3] = ao[i]; o[G+4] = inv[i]; o[G+5] = (D[i].e[0]+D[i].e[1]+D[i].e[2])/3; fwrite(o, 4, G+6, f); }
  // Sondas de armónicos esféricos (L2) para personajes y arma
  { vector<float> o(sh.size()*9*G, 0.f); const int n = 25600;
    #pragma omp parallel for schedule(dynamic, 1)
    for (size_t i = 0; i < sh.size(); i++) { Rng g(i+99); for (int k = 0; k < n; k++) { float z = 1-2*((k%160)+g.f())/160, a = 2*PI*((k/160)+g.f())/160, s = sqrtf(max(0.f, 1-z*z)); V d = {s*cosf(a), z, s*sinf(a)}; RTCRayHit h; rayo(h, sh[i].p, d, 0, 1e4f); float c[G] = {}; if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) { float q3[3]; cielo(d, q3); c[4] = abierto ? q3[1]*2*escCielo : q3[2]*3; } else { prim(h); saliente(h, d, c, false); }   // solo luz indirecta: el juego suma las lámparas
      float Y[9] = {.282095f, .488603f*d.y, .488603f*d.z, .488603f*d.x, 1.092548f*d.x*d.y, 1.092548f*d.y*d.z, .315392f*(3*d.z*d.z-1), 1.092548f*d.x*d.z, .546274f*(d.x*d.x-d.y*d.y)}; for (int q2 = 0; q2 < 9; q2++) for (int c2 = 0; c2 < G; c2++) o[(i*9+q2)*G+c2] += c[c2]*Y[q2]*4*PI/n; } }
    q = sh.size(); fwrite(&q, 4, 1, f); fwrite(o.data(), 4, o.size(), f); }
  // Sondas de reflejo en proyección equirrectangular de 512 × 256, sin filtrar
  { const int A = 512, B = 256, n = 24; vector<float> o(rf.size()*A*B*G, 0.f);
    #pragma omp parallel for schedule(dynamic, 1) collapse(2)
    for (size_t i = 0; i < rf.size(); i++) for (int y = 0; y < B; y++) for (int x = 0; x < A; x++) { Rng g((i*B+y)*A+x+5); float* s = &o[((i*B+y)*A+x)*G]; for (int k = 0; k < n; k++) { float th = PI*(y+g.f())/B, ph = 2*PI*(x+g.f())/A; V d = {sinf(th)*cosf(ph), cosf(th), sinf(th)*sinf(ph)}; RTCRayHit h; rayo(h, rf[i].p, d, 0, 1e4f); float c[G] = {}; if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) { float q3[3]; cielo(d, q3); c[4] = abierto ? q3[1]*2*escCielo*1.35f : q3[2]*3; } else { prim(h); saliente(h, d, c, true); } for (int j = 0; j < G; j++) s[j] += c[j]/n; } }
    q = rf.size(); fwrite(&q, 4, 1, f); fwrite(o.data(), 4, o.size(), f); }
  fclose(f); fprintf(stderr, "listo %.1f s\n", seg()); return 0;
}
