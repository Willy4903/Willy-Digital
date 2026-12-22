// Prefiltro GGX de sondas equirrectangulares. Uso: filtro entrada.bin salida.bin n ancho niveles   (6 canales float32 por texel, alto = ancho/2)
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std; constexpr float PI = 3.14159265f;
int main(int, char** v) {
  int n = atoi(v[3]), W = atoi(v[4]), K = atoi(v[5]), H = W/2; vector<float> S(size_t(n)*W*H*6); FILE* f = fopen(v[1], "rb"); if (fread(S.data(), 4, S.size(), f) != S.size()) return 1; fclose(f); f = fopen(v[2], "wb");
  auto baja = [&](const vector<float>& a, int w, int h) { vector<float> b(size_t(n)*(w/2)*(h/2)*6); for (int i = 0; i < n; i++) for (int y = 0; y < h/2; y++) for (int x = 0; x < w/2; x++) for (int c = 0; c < 6; c++) { const float* p = &a[(size_t(i)*h*w+size_t(y)*2*w+x*2)*6+c]; b[(size_t(i)*(h/2)*(w/2)+size_t(y)*(w/2)+x)*6+c] = (p[0]+p[6]+p[w*6]+p[w*6+6])*.25f; } return b; };
  vector<float> F = baja(S, W, H); int w = W/2, h = H/2; fwrite(F.data(), 4, F.size(), f);          // nivel 0: mitad de la fuente
  vector<float> src = F; int sw = w, sh = h;
  for (int k = 1; k < K; k++) {
    int a = w>>k, b = h>>k; float r = float(k)/(K-1), al = r*r, a2 = al*al; if (k == 3 || k == 5) { src = baja(src, sw, sh); sw /= 2; sh /= 2; }
    vector<float> d(size_t(sw)*sh*4), o(size_t(n)*a*b*6); for (int y = 0; y < sh; y++) for (int x = 0; x < sw; x++) { float t = PI*(y+.5f)/sh, p = 2*PI*(x+.5f)/sw; float* q = &d[(size_t(y)*sw+x)*4]; q[0] = sinf(t)*cosf(p); q[1] = cosf(t); q[2] = sinf(t)*sinf(p); q[3] = sinf(t); }
    #pragma omp parallel for schedule(dynamic, 1)
    for (int y = 0; y < b; y++) { vector<float> pe(size_t(sw)*sh); vector<int> id; for (int x = 0; x < a; x++) {
      float t = PI*(y+.5f)/b, p = 2*PI*(x+.5f)/a, nx = sinf(t)*cosf(p), ny = cosf(t), nz = sinf(t)*sinf(p), s = 0; id.clear();
      for (int j = 0; j < sw*sh; j++) { const float* q = &d[size_t(j)*4]; float c = q[0]*nx+q[1]*ny+q[2]*nz; if (c <= 0) continue; float nh2 = (1+c)*.5f, e = nh2*(a2-1)+1, g = a2/(e*e)*c*q[3]; if (g < 1e-4f) continue; pe[id.size()] = g; id.push_back(j); s += g; }
      for (int i = 0; i < n; i++) { float z[6] = {}; const float* q = &src[size_t(i)*sw*sh*6]; for (size_t j = 0; j < id.size(); j++) for (int c = 0; c < 6; c++) z[c] += q[size_t(id[j])*6+c]*pe[j]; for (int c = 0; c < 6; c++) o[(size_t(i)*a*b+size_t(y)*a+x)*6+c] = z[c]/s; }
    } }
    fwrite(o.data(), 4, o.size(), f);
  }
  fclose(f); return 0;
}
