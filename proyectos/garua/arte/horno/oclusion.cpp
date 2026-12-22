// Oclusión ambiental con Embree. oclusion malla.bin puntos.bin salida.bin rayos distancia   (malla: n + n·9 floats; puntos: n + n·6 floats)
#include <embree4/rtcore.h>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;
int main(int, char** v) {
  auto lee = [](const char* r, int k) { FILE* f = fopen(r, "rb"); int n; if (!f || fread(&n, 4, 1, f) != 1) exit(1); vector<float> a(size_t(n)*k); if (fread(a.data(), 4, a.size(), f) != a.size()) exit(1); fclose(f); return a; };
  vector<float> T = lee(v[1], 9), P = lee(v[2], 6); int n = P.size()/6, R = atoi(v[4]); float D = atof(v[5]); vector<float> o(n); RTCDevice d = rtcNewDevice(nullptr); RTCScene s = rtcNewScene(d); RTCGeometry g = rtcNewGeometry(d, RTC_GEOMETRY_TYPE_TRIANGLE); size_t t = T.size()/9;
  float* a = (float*)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, 12, t*3); unsigned* x = (unsigned*)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, 12, t); for (size_t i = 0; i < T.size(); i++) a[i] = T[i]; for (size_t i = 0; i < t*3; i++) x[i] = i; rtcCommitGeometry(g); rtcAttachGeometry(s, g); rtcCommitScene(s);
  #pragma omp parallel for schedule(dynamic, 1024)
  for (int i = 0; i < n; i++) {
    float* p = &P[size_t(i)*6]; float nx = p[3], ny = p[4], nz = p[5], sg = nz >= 0 ? 1 : -1, q = -1/(sg+nz), b = nx*ny*q, t1[3] = {1+sg*nx*nx*q, sg*b, -sg*nx}, t2[3] = {b, sg+ny*ny*q, -ny}; float h = 0; unsigned r = i*2654435761u; float j1 = (r&0xffff)/65536.f, j2 = (r>>16)/65536.f;
    for (int k = 0; k < R; k++) { float u = (k+j1)/R, w = fmodf(k*.61803399f+j2, 1.f)*6.2831853f, c = sqrtf(u), z = sqrtf(1-u), cx = c*cosf(w), cy = c*sinf(w); RTCRayHit y; y.ray.org_x = p[0]+nx*D*2e-3f; y.ray.org_y = p[1]+ny*D*2e-3f; y.ray.org_z = p[2]+nz*D*2e-3f; y.ray.dir_x = t1[0]*cx+t2[0]*cy+nx*z; y.ray.dir_y = t1[1]*cx+t2[1]*cy+ny*z; y.ray.dir_z = t1[2]*cx+t2[2]*cy+nz*z; y.ray.tnear = 0; y.ray.tfar = D; y.ray.mask = -1; y.ray.flags = 0; y.ray.time = 0; y.hit.geomID = RTC_INVALID_GEOMETRY_ID; y.hit.instID[0] = RTC_INVALID_GEOMETRY_ID; rtcIntersect1(s, &y); if (y.hit.geomID != RTC_INVALID_GEOMETRY_ID) { float f = 1-y.ray.tfar/D; h += f; } }
    o[i] = 1-h/R;
  }
  FILE* f = fopen(v[3], "wb"); fwrite(o.data(), 4, n, f); fclose(f); return 0;
}
