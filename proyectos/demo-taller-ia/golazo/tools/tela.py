"""Simulacion de tela (XPBD) sobre el cuerpo: camiseta y short con pliegues reales.
Salida: _trabajo/tela_<prenda>.npz con la malla fina y la media ya devueltas a la pose de reposo."""
import sys; sys.path.insert(0, '.')
from esqueleto import *
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
import numba as nb, trimesh, time
bf = [f for f, g in zip(F, G) if g == 'body']; TB = np.array([[f[0][0], f[i][0], f[i+1][0]] for f in bf for i in range(1, len(f)-1)])
J, TT, D = articula(B)
# ---------- pose de simulacion: brazos casi caidos, codos y rodillas apenas flexionados
def pose_sim(arr=0):
    z, x, y = [0, 0, 1], [1, 0, 0], [0, 1, 0]
    R = {'uarmL': R_eje(z, -27)@R_eje(x, -6), 'uarmR': R_eje(z, 27)@R_eje(x, -6), 'larmL': R_eje(x, -14)@R_eje(z, -6), 'larmR': R_eje(x, -14)@R_eje(z, 6), 'thighL': R_eje(z, -5), 'thighR': R_eje(z, 5), 'spine1': R_eje(y, 4)@R_eje(x, 1), 'spine2': R_eje(z, 1.5)@R_eje(y, 2)}
    return fk(R, J)
A, t = pose_sim(); BP = lbs(B, WG, A, t)

# ---------- subdivision por puntos medios (conserva los indices originales)
def subdivide(P, T, *atr):
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1); n, m_ = len(P), len(T); a, b_, c = inv[:m_]+n, inv[m_:2*m_]+n, inv[2*m_:]+n
    T2 = np.concatenate([np.stack([T[:, 0], a, c], 1), np.stack([a, T[:, 1], b_], 1), np.stack([c, b_, T[:, 2]], 1), np.stack([a, b_, c], 1)]); f = lambda X: np.concatenate([X, (X[u[:, 0]]+X[u[:, 1]])/2]); return (f(P), T2, *[f(x) for x in atr])
def suaviza_loop(P, T, n0, it=1, lam=.5, fijo=None):
    """Suaviza (laplaciano) para quitar las aristas de la malla gruesa tras subdividir."""
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); g = np.bincount(e.ravel(), minlength=len(P)).astype(float)
    bo = borde(T, len(P))
    for _ in range(it):
        S = np.zeros_like(P); np.add.at(S, e[:, 0], P[e[:, 1]]); np.add.at(S, e[:, 1], P[e[:, 0]]); Q = P+lam*(S/g[:, None]-P); Q[bo] = P[bo]
        if fijo is not None: Q[fijo] = P[fijo]
        P = Q
    return P
def borde(T, n):
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); m_ = np.zeros(n, bool); m_[u[c == 1].ravel()] = True; return m_

# ---------- campo de distancia del cuerpo
class SDF:
    def __init__(s, P, T, lo, hi, h=.08, off=.03, grosor=None):
        s.lo, s.h = np.array(lo, float), h; s.n = np.ceil((np.array(hi)-lo)/h).astype(int)+1; me = trimesh.Trimesh(P, T, process=False); q, fi = trimesh.sample.sample_surface(me, 160000, seed=1); nq = me.face_normals[fi]
        g = np.stack(np.meshgrid(*[s.lo[i]+np.arange(s.n[i])*h for i in range(3)], indexing='ij'), -1).reshape(-1, 3); d, i = cKDTree(q).query(g, k=3, workers=-1); v = g[:, None]-q[i]; sg = np.sign((v*nq[i]).sum(2).sum(1)); s.D = gaussian_filter((d[:, 0]*sg-(grosor[T[fi]].mean(1)[i].mean(1) if grosor is not None else 0)).reshape(s.n), .6).astype(np.float32)-off
@nb.njit(fastmath=True)
def muestra(D, lo, h, px, py, pz):
    x, y, z = (px-lo[0])/h, (py-lo[1])/h, (pz-lo[2])/h; i, j, k = int(x), int(y), int(z)
    if i < 0 or j < 0 or k < 0 or i >= D.shape[0]-1 or j >= D.shape[1]-1 or k >= D.shape[2]-1: return 9., 0., 1., 0.
    u, v, w = x-i, y-j, z-k
    a, b_, c, d, e, f, g_, h_ = D[i, j, k], D[i+1, j, k], D[i, j+1, k], D[i+1, j+1, k], D[i, j, k+1], D[i+1, j, k+1], D[i, j+1, k+1], D[i+1, j+1, k+1]
    gx = ((b_-a)*(1-v)*(1-w)+(d-c)*v*(1-w)+(f-e)*(1-v)*w+(h_-g_)*v*w)/h; gy = ((c-a)*(1-u)*(1-w)+(d-b_)*u*(1-w)+(g_-e)*(1-u)*w+(h_-f)*u*w)/h; gz = ((e-a)*(1-u)*(1-v)+(f-b_)*u*(1-v)+(g_-c)*(1-u)*v+(h_-d)*u*v)/h
    return (a*(1-u)*(1-v)+b_*u*(1-v)+c*(1-u)*v+d*u*v)*(1-w)+(e*(1-u)*(1-v)+f*u*(1-v)+g_*(1-u)*v+h_*u*v)*w, gx, gy, gz
def colores(E, n):
    """Colorea aristas para resolver restricciones en paralelo sin conflictos."""
    c = np.full(len(E), -1); usado = [0]*n
    for i, (a, b_) in enumerate(E):
        m_ = usado[a] | usado[b_]; k = 0
        while m_ >> k & 1: k += 1
        c[i] = k; usado[a] |= 1 << k; usado[b_] |= 1 << k
    o = np.argsort(c, kind='stable'); return o, np.concatenate([[0], np.cumsum(np.bincount(c))])
@nb.njit(parallel=True, fastmath=True)
def simula(P, V_, E, L, K, ini, D, lo, h, fij, pasos, sub, grav, fric, amort, viento):
    n = len(P); dt = 1/60/sub; Q = P.copy()
    for s in range(pasos*sub):
        ff = 1.
        for i in nb.prange(n):
            if fij[i] > 0: V_[i] = 0; Q[i] = P[i]; continue
            V_[i, 1] -= grav*dt; V_[i, 0] += viento[0]*dt; V_[i, 2] += viento[2]*dt; V_[i] *= amort; Q[i] = P[i]+V_[i]*dt
        for c in range(len(ini)-1):
            for e in nb.prange(ini[c], ini[c+1]):
                a, b_ = E[e, 0], E[e, 1]; wa, wb = 1.-fij[a], 1.-fij[b_]; w = wa+wb
                if w == 0: continue
                dx, dy, dz = Q[a, 0]-Q[b_, 0], Q[a, 1]-Q[b_, 1], Q[a, 2]-Q[b_, 2]; l = np.sqrt(dx*dx+dy*dy+dz*dz)+1e-9; C = l-L[e]; al = K[e]/(dt*dt); lam = -C/(w+al)/l; Q[a, 0] += wa*lam*dx; Q[a, 1] += wa*lam*dy; Q[a, 2] += wa*lam*dz; Q[b_, 0] -= wb*lam*dx; Q[b_, 1] -= wb*lam*dy; Q[b_, 2] -= wb*lam*dz
        for i in nb.prange(n):
            if fij[i] > 0: continue
            d, gx, gy, gz = muestra(D, lo, h, Q[i, 0], Q[i, 1], Q[i, 2])
            if d < 0:
                gl = np.sqrt(gx*gx+gy*gy+gz*gz)+1e-9; nx, ny, nz = gx/gl, gy/gl, gz/gl; Q[i, 0] -= d*nx; Q[i, 1] -= d*ny; Q[i, 2] -= d*nz
                mx, my, mz = Q[i, 0]-P[i, 0], Q[i, 1]-P[i, 1], Q[i, 2]-P[i, 2]; mn = mx*nx+my*ny+mz*nz; Q[i, 0] -= fric*(mx-mn*nx); Q[i, 1] -= fric*(my-mn*ny); Q[i, 2] -= fric*(mz-mn*nz)
            V_[i] = (Q[i]-P[i])/dt; P[i] = Q[i]
    return P
def restricciones(R, T, k_est=2e-9, k_flex=2.5e-6):
    """Aristas (estiramiento) y vertices opuestos (flexion) con longitud de reposo tomada del patron R."""
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); op = np.concatenate([T[:, 2], T[:, 0], T[:, 1]]); s = np.sort(e, 1); o = np.lexsort((s[:, 1], s[:, 0])); s, op = s[o], op[o]; ig = (s[1:] == s[:-1]).all(1); fl = np.stack([op[:-1][ig], op[1:][ig]], 1); E = np.unique(s, axis=0); E2 = np.concatenate([E, fl]); L = np.linalg.norm(R[E2[:, 0]]-R[E2[:, 1]], axis=1); K = np.concatenate([np.full(len(E), k_est), np.full(len(fl), k_flex)]); o, ini = colores(E2.tolist(), len(R)); return E2[o].astype(np.int64), L[o], K[o], ini.astype(np.int64)
def corre(P, R, T, S, fij, pasos, sub=8, k_flex=2.5e-6, fric=.35, amort=.997, viento=(0, 0, 0), grav=98.1):
    E, L, K, ini = restricciones(R, T, k_flex=k_flex); t0 = time.time(); P = simula(P.copy(), np.zeros_like(P), E, L, K, ini, S.D, S.lo, S.h, fij.astype(float), pasos, sub, grav, fric, amort, np.array(viento, float)); print(f'   {len(P)} nodos, {len(E)} restricciones, {time.time()-t0:.1f} s'); return P
