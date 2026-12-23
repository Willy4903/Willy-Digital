// Escultor: convierte campos de distancia en mallas, hornea detalle a texturas y dibuja vistas previas.
//   escultor malla PIEZA paso salida.bin            vértices, normales y triángulos
//   escultor hornea PIEZA puntos.bin salida.bin     por punto: posición, normal, curvatura, hueco y material
//   escultor ve salida.ppm ancho alto ex ey ez bx by bz fov PIEZA...
#include "manos.h"
#include "armas2.h"
#include "tordo.h"
#include "filos.h"
#include "cernicalo.h"
struct Pieza { const char* n; R (*f)(V); V a, b; };
static const Pieza P[] = { {"corredera", corredera, {-17, -15, -104}, {17, 27, 90}}, {"armazon", armazon2, {-20, -124, -266}, {20, 20, 128}}, {"gatillo", gatillo, {-7, -57, -4}, {7, -24, 18}}, {"cargador", cargador, {-18, -131, 34}, {18, -6, 126}},
  {"mano_der", mano_der, {-46, -130, -18}, {66, 6, 215}}, {"mano_izq", mano_izq, {-100, -150, -14}, {58, -8, 210}}, {"mano_carga", mano_carga, {-100, -260, 28}, {50, -44, 205}}, {"tordo", tordo, {-40, -190, -276}, {24, 72, 312}},
  {"tordo_cuerpo", tordo_cuerpo, {-22, -120, -276}, {22, 72, 312}}, {"tordo_cargador", tordo_cargador, {-15, -188, -92}, {15, -26, -20}}, {"tordo_cierre", tordo_cierre, {-38, -2, -66}, {17, 21, 4}}, {"tordo_gatillo", tordo_gatillo, {-6, -51, -2}, {6, -17, 20}}, {"tordo_der", tordo_der, {-46, -130, -14}, {70, 0, 220}}, {"tordo_izq", tordo_izq, {-110, -150, -225}, {42, 8, 30}}, {"tordo_carga", tordo_carga, {-102, -316, -134}, {50, -98, 46}},
  {"peli_cuerpo", peli_cuerpo, {-42, -122, -424}, {26, 44, 308}}, {"peli_bomba", peli_bomba, {-28, -58, -256}, {28, -2, -136}}, {"peli_gatillo", peli_gatillo, {-6, -51, -2}, {6, -17, 20}}, {"peli_der", peli_der, {-46, -130, -14}, {70, 0, 220}}, {"peli_izq", peli_izq, {-84, -112, -262}, {52, 16, 0}}, {"cartucho", cartucho, {-13, -13, -36}, {13, 13, 36}},
  {"lapa", lapa, {-44, -70, -22}, {44, 96, 18}}, {"lapa_mano", lapa_mano, {-78, -186, -66}, {60, 44, 34}},
  {"colibri", colibri, {-14, -150, -26}, {14, 132, 132}}, {"hacha", hacha, {-17, -152, -74}, {17, 192, 134}}, {"filo_der", filo_der, {-50, -142, -18}, {76, 24, 216}},
  {"cerni_cuerpo", cerni_cuerpo, {-24, -120, -656}, {24, 38, 314}}, {"cerni_visor", cerni_visor, {-37, 24, -184}, {40, 104, 128}}, {"cerni_visorl", cerni_visorl, {-37, 24, -184}, {40, 104, 128}}, {"cerni_cargador", cerni_cargador, {-15, -135, -90}, {15, -20, -30}}, {"cerni_cierre", cerni_cierre, {-13, -10, -44}, {35, 18, 60}}, {"cerni_gatillo", cerni_gatillo, {-6, -51, -2}, {6, -17, 20}} };
static const Pieza& busca(const char* n) { for (auto& p : P) if (!strcmp(p.n, n)) return p; fprintf(stderr, "pieza desconocida %s\n", n); exit(1); }
static V grad(R (*f)(V), V p, float e) { static const V k[4] = {{1, -1, -1}, {-1, -1, 1}, {-1, 1, -1}, {1, 1, 1}}; V g = {0, 0, 0}; for (auto& q : k) g = g+q*f(p+q*e).d; return uni(g); }
int main(int ac, char** av) {
  { FILE* f = fopen("/opt/arte/arma/sellos.bin", "rb"); int n; if (!f || fread(&n, 4, 1, f) != 1) { fprintf(stderr, "faltan sellos\n"); return 1; } S.resize(n); for (auto& s : S) { if (fread(&s.w, 4, 1, f)+fread(&s.h, 4, 1, f)+fread(&s.mm, 4, 1, f) != 3) return 1; s.d.resize(size_t(s.w)*s.h); if (fread(s.d.data(), 4, s.d.size(), f) != s.d.size()) return 1; } fclose(f); }
  string modo = av[1];
  if (modo == "malla") {
    const Pieza& q = busca(av[2]); float h = atof(av[3]); int nx = ceilf((q.b.x-q.a.x)/h)+1, ny = ceilf((q.b.y-q.a.y)/h)+1, nz = ceilf((q.b.z-q.a.z)/h)+1; vector<float> D(size_t(nx)*ny*nz, 9.f); auto id = [&](int x, int y, int z) { return (size_t(z)*ny+y)*nx+x; };
    // Bloques de 8: solo se evalúan los cercanos a la superficie
    #pragma omp parallel for schedule(dynamic, 1) collapse(2)
    for (int bz = 0; bz < nz; bz += 8) for (int by = 0; by < ny; by += 8) for (int bx = 0; bx < nx; bx += 8) {
      float c = q.f(q.a+V{(bx+4)*h, (by+4)*h, (bz+4)*h}).d; bool lejos = fabsf(c) > 8*h*.87f*1.7f+1.2f;
      for (int z = bz; z < min(bz+8, nz); z++) for (int y = by; y < min(by+8, ny); y++) for (int x = bx; x < min(bx+8, nx); x++) D[id(x, y, z)] = lejos ? c : q.f(q.a+V{x*h, y*h, z*h}).d;
    }
    vector<int> I(D.size(), -1); vector<V> v; static const int e[12][2] = {{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};
    for (int z = 0; z < nz-1; z++) for (int y = 0; y < ny-1; y++) for (int x = 0; x < nx-1; x++) { float c[8]; int m = 0; for (int i = 0; i < 8; i++) { c[i] = D[id(x+(i&1), y+(i>>1&1), z+(i>>2))]; m |= (c[i] < 0)<<i; } if (!m || m == 255) continue; V s = {0, 0, 0}; int n = 0; for (auto& k : e) if ((c[k[0]] < 0) != (c[k[1]] < 0)) { float t = c[k[0]]/(c[k[0]]-c[k[1]]); V a = {float(k[0]&1), float(k[0]>>1&1), float(k[0]>>2)}, b = {float(k[1]&1), float(k[1]>>1&1), float(k[1]>>2)}; s = s+a+(b-a)*t; n++; } I[id(x, y, z)] = v.size(); v.push_back(q.a+(V{float(x), float(y), float(z)}+s*(1.f/n))*h); }
    vector<int> t; auto cara = [&](int a, int b, int c, int d, bool g) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (g) swap(b, d); for (int i : {a, b, c, a, c, d}) t.push_back(i); };
    for (int z = 1; z < nz-1; z++) for (int y = 1; y < ny-1; y++) for (int x = 1; x < nx-1; x++) { bool a = D[id(x, y, z)] < 0; if (a != (D[id(x+1, y, z)] < 0)) cara(I[id(x, y-1, z-1)], I[id(x, y, z-1)], I[id(x, y, z)], I[id(x, y-1, z)], !a); if (a != (D[id(x, y+1, z)] < 0)) cara(I[id(x-1, y, z-1)], I[id(x-1, y, z)], I[id(x, y, z)], I[id(x, y, z-1)], !a); if (a != (D[id(x, y, z+1)] < 0)) cara(I[id(x-1, y-1, z)], I[id(x, y-1, z)], I[id(x, y, z)], I[id(x-1, y, z)], !a); }
    vector<V> n(v.size());
    #pragma omp parallel for schedule(dynamic, 512)
    for (size_t i = 0; i < v.size(); i++) { for (int k = 0; k < 2; k++) { V g = grad(q.f, v[i], h*.25f); float d = lim(q.f(v[i]).d, -h*.6f, h*.6f); v[i] = v[i]-g*d; } n[i] = grad(q.f, v[i], h*.7f); }
    FILE* f = fopen(av[4], "wb"); int c[2] = {(int)v.size(), (int)t.size()/3}; fwrite(c, 4, 2, f); fwrite(v.data(), 12, v.size(), f); fwrite(n.data(), 12, n.size(), f); fwrite(t.data(), 4, t.size(), f); fclose(f); printf("%s %d vértices %d triángulos\n", av[2], c[0], c[1]);
  } else if (modo == "hornea") {
    const Pieza& q = busca(av[2]); FILE* f = fopen(av[3], "rb"); int n; if (fread(&n, 4, 1, f) != 1) return 1; vector<float> p(size_t(n)*6), o(size_t(n)*9); if (fread(p.data(), 4, p.size(), f) != p.size()) return 1; fclose(f); float al = ac > 5 ? atof(av[5]) : 1.2f;
    #pragma omp parallel for schedule(dynamic, 1024)
    for (int i = 0; i < n; i++) {
      V a = {p[i*6], p[i*6+1], p[i*6+2]}, b = uni({p[i*6+3], p[i*6+4], p[i*6+5]}); float t = al; R r{9, 0}; for (int k = 0; k < 14; k++) { r = q.f(a+b*t); if (fabsf(r.d) < .004f || t < -al) break; t -= r.d*.85f; } if (t < -al || t > al*2) { t = 0; r = q.f(a); }
      V c = a+b*t, g = grad(q.f, c, .06f); r = q.f(c); float m = 0; V u = uni(fabsf(g.y) < .9f ? cruz(g, {0, 1, 0}) : cruz(g, {1, 0, 0})), w = cruz(g, u); const float e = .55f; for (V k : {u, w, u*-1, w*-1}) m += q.f(c+k*e).d; m = m/(e*e)*.5f; float hu = (q.f(c+g*1.f).d+q.f(c+g*2.5f).d)/3.5f;
      float* s = &o[size_t(i)*9]; s[0] = c.x; s[1] = c.y; s[2] = c.z; s[3] = g.x; s[4] = g.y; s[5] = g.z; s[6] = m; s[7] = hu; s[8] = r.m;
    }
    f = fopen(av[4], "wb"); fwrite(o.data(), 4, o.size(), f); fclose(f);
  } else {
    int W = atoi(av[3]), H = atoi(av[4]); V o = {(float)atof(av[5]), (float)atof(av[6]), (float)atof(av[7])}, b = {(float)atof(av[8]), (float)atof(av[9]), (float)atof(av[10])}; float fo = tanf(atof(av[11])*.00872665f); vector<const Pieza*> q; for (int i = 12; i < ac; i++) q.push_back(&busca(av[i])); V z = uni(b-o), x = uni(cruz(z, {0, 1, 0})), y = cruz(x, z); vector<unsigned char> im(size_t(W)*H*3); V l1 = uni({-.35f, .85f, .3f}), l2 = uni({.8f, .1f, .5f});
    #pragma omp parallel for schedule(dynamic, 2)
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
      V d = uni(z+x*((i+.5f-W*.5f)/H*2*fo)+y*((H*.5f-j-.5f)/H*2*fo)); float t = 0; int hit = -1, m = 0; float t1 = 1500; const Pieza* pz = nullptr; vector<const Pieza*> act; float te = 1500;
      for (auto* k : q) { V a = k->a, b2 = k->b; float n0 = 0, n1 = 1500; float O[3] = {o.x, o.y, o.z}, Dd[3] = {d.x, d.y, d.z}, A[3] = {a.x, a.y, a.z}, B[3] = {b2.x, b2.y, b2.z}; for (int c = 0; c < 3; c++) { float u = (A[c]-O[c])/Dd[c], w = (B[c]-O[c])/Dd[c]; n0 = max(n0, min(u, w)); n1 = min(n1, max(u, w)); } if (n0 >= n1 || n0 > t1) continue; float s = n0; for (int c = 0; c < 170 && s < min(n1, t1); c++) { R r = k->f(o+d*s); if (r.d < .02f) { t1 = s; pz = k; m = r.m; hit = 1; break; } s += r.d*.75f; } }
      (void)t; (void)te; float c[3] = {.10f, .11f, .12f};
      if (hit > 0) { V p = o+d*t1, n = grad(pz->f, p, .05f); static const float col[16][3] = {{.10f,.105f,.115f},{.055f,.058f,.06f},{.42f,.42f,.43f},{.075f,.075f,.07f},{.05f,.05f,.055f},{.2f,1.f,.45f},{.8f,.8f,.78f},{.7f,.5f,.2f},{.3f,.03f,.03f},{.01f,.01f,.012f},{.10f,.105f,.115f},{.42f,.035f,.025f},{.045f,.046f,.05f},{.75f,.42f,.12f},{.13f,.088f,.052f},{.02f,.018f,.04f}}, cm[4][3] = {{.12f,.125f,.13f},{.085f,.08f,.075f},{.04f,.04f,.042f},{.06f,.062f,.066f}}; const float* a = (!strncmp(pz->n, "mano", 4) || strstr(pz->n, "_der") || strstr(pz->n, "_izq") || strstr(pz->n, "_carga") || strstr(pz->n, "_mano")) ? cm[m&3] : col[m&15]; float ao = 1; for (int k = 1; k < 5; k++) { float s = k*k*.9f, e = 1e9f; for (auto* w : q) { V pp = p+n*s; if (pp.x < w->a.x-9 || pp.y < w->a.y-9 || pp.z < w->a.z-9 || pp.x > w->b.x+9 || pp.y > w->b.y+9 || pp.z > w->b.z+9) continue; e = min(e, w->f(pp).d); } ao *= lim(.35f+.65f*e/s, 0, 1); }
        V h1 = uni(l1-d), h2 = uni(l2-d); float df = max(dot(n, l1), 0.f)*2.6f+max(dot(n, l2), 0.f)*.9f+.35f+.25f*n.y, sp = powf(max(dot(n, h1), 0.f), 40)*.55f+powf(max(dot(n, h2), 0.f), 40)*.30f; for (int k = 0; k < 3; k++) c[k] = (a[k]*df+sp*(a[0] > .3f ? .9f : .35f))*ao; }
      for (int k = 0; k < 3; k++) im[(size_t(j)*W+i)*3+k] = (unsigned char)(255*powf(lim(c[k]*1.5f/(1+c[k]*.5f), 0, 1), .4545f));
    }
    FILE* f = fopen(av[2], "wb"); fprintf(f, "P6\n%d %d\n255\n", W, H); fwrite(im.data(), 1, im.size(), f); fclose(f);
  }
  return 0;
}
