"""Genera el soporte del cabello: assets/casco.json (rejilla sobre el craneo, ligada a la malla de piel) y assets/m_cab.webp.

m_cab lleva, en el atlas del rostro: R distancia con signo a la linea de nacimiento (0.5 = linea, +-4 cm), G altura, B azimut (0 frente, 1 nuca).
La rejilla guarda los mismos tres valores por vertice, asi el rapado pintado y las hebras comparten corte."""
import json, base64, os, numpy as np, cv2
from scipy.spatial import cKDTree
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
C = json.load(open(f'{A}/cuerpo.json'))['piel']; I = lambda k, t: np.frombuffer(base64.b64decode(C[k]), t)
P, UV, T, G = I('pos', '<i2').reshape(-1, 3)/16000, I('uv', '<u2').reshape(-1, 2)/65535, I('idx', '<u2').reshape(-1, 3).astype(int), np.round(I('aux', 'u1').reshape(-1, 4)[:, 1]/60)
T = T[G[T[:, 0]] == 0]; CEN = np.array([0, .845, .052]); POLO = np.array([0, .94, -.34]); POLO /= np.linalg.norm(POLO)   # coronilla
Y0, Y1 = .74, .94; NA, NS = 26, 64; TMAX = 2.25
def rayos(D):
    """Primer impacto de cada rayo que sale del centro: posicion y uv."""
    a, b, c = P[T[:, 0]]-CEN, P[T[:, 1]]-CEN, P[T[:, 2]]-CEN; e1, e2 = b-a, c-a; X, U = np.full((len(D), 3), np.nan), np.full((len(D), 2), np.nan)
    for i in range(0, len(D), 256):
        d = D[i:i+256, None]; p = np.cross(d, e2); det = (p*e1).sum(-1); inv = 1/np.where(np.abs(det) < 1e-12, 1e-12, det); u = (-a*p).sum(-1)*inv; q = np.cross(-a, e1); v = (d*q).sum(-1)*inv; t = (e2*q).sum(-1)*inv; t = np.where((u >= -1e-4) & (v >= -1e-4) & (u+v <= 1.0001) & (t > .03), t, 9); j = t.argmin(1); k = np.arange(len(j)); ok = t[k, j] < 8; s = i+np.nonzero(ok)[0]; j, k = j[ok], k[ok]; X[s] = CEN+D[s]*t[k, j][:, None]; U[s] = UV[T[j, 0]]*(1-u[k, j]-v[k, j])[:, None]+UV[T[j, 1]]*u[k, j][:, None]+UV[T[j, 2]]*v[k, j][:, None]
    return X, U
E1 = np.array([1., 0, 0]); E2 = np.cross(E1, POLO)   # E2 apunta al frente
def direc(th, ph): return np.cos(th)[..., None]*POLO+np.sin(th)[..., None]*(np.sin(ph)[..., None]*E1+np.cos(ph)[..., None]*E2)
if E2[2] < 0: E2 = -E2
# ---- mascara densa y distancia a la linea de nacimiento
M = cv2.GaussianBlur(cv2.imread(f'{A}/m_craneo.webp')[..., 2].astype(np.float32)/255, (0, 0), 7); th, ph = np.meshgrid(np.linspace(.01, 2.5, 150), np.arange(300)/300*2*np.pi, indexing='ij'); X, U = rayos(direc(th, ph).reshape(-1, 3)); ok = ~np.isnan(X[:, 0]); m = np.zeros(len(X), bool); px = lambda u: (np.clip((1-u[:, 1])*1024, 0, 1023).astype(int), np.clip(u[:, 0]*1024, 0, 1023).astype(int)); m[ok] = M[px(U[ok])] > .5
m = m.reshape(150, 300); m = cv2.morphologyEx(np.pad(m.astype('u1'), ((0, 0), (20, 20)), 'wrap'), cv2.MORPH_OPEN, np.ones((3, 3), 'u1'))[:, 20:-20] > 0; m |= (np.arange(150) < 40)[:, None]; m = (m | m[:, (-np.arange(300)) % 300]).ravel()   # simetrica
din, dout = cKDTree(X[ok & m]), cKDTree(X[ok & ~m])
def dist(Q): a, b = din.query(Q)[0], dout.query(Q)[0]; return np.where(a < b, b, -a)
def datos(Q): r = Q-CEN; return np.stack([np.clip(.5+dist(Q)/.08, 0, 1), np.clip((Q[:, 1]-Y0)/(Y1-Y0), 0, 1), np.abs(np.arctan2(r[:, 0], r[:, 2]))/np.pi], 1)
if __name__ == '__main__':
    # ---- atlas
    N = 512; pos = np.full((N, N, 3), np.nan)
    for t in T:
        q = np.stack([UV[t, 0]*N, (1-UV[t, 1])*N], 1); lo, hi = np.floor(q.min(0)).astype(int), np.ceil(q.max(0)).astype(int)
        if (hi-lo).max() > 200: continue
        xx, yy = np.meshgrid(np.arange(lo[0], hi[0]+1), np.arange(lo[1], hi[1]+1)); d = (q[1]-q[0])[0]*(q[2]-q[0])[1]-(q[1]-q[0])[1]*(q[2]-q[0])[0]
        if abs(d) < 1e-9: continue
        px_, py_ = xx+.5-q[0, 0], yy+.5-q[0, 1]; u = (px_*(q[2]-q[0])[1]-py_*(q[2]-q[0])[0])/d; v = ((q[1]-q[0])[0]*py_-(q[1]-q[0])[1]*px_)/d; k = (u >= -.02) & (v >= -.02) & (u+v <= 1.02) & (xx >= 0) & (xx < N) & (yy >= 0) & (yy < N); pos[yy[k], xx[k]] = P[t[0]]*(1-u[k]-v[k])[:, None]+P[t[1]]*u[k][:, None]+P[t[2]]*v[k][:, None]
    ok2 = ~np.isnan(pos[..., 0]); im = np.zeros((N, N, 3)); im[ok2] = datos(pos[ok2]); lib = np.nonzero(~ok2); nn = cKDTree(np.stack(np.nonzero(ok2), 1)).query(np.stack(lib, 1))[1]; im[lib] = im[ok2][nn]; cv2.imwrite(f'{A}/m_cab.webp', np.round(cv2.GaussianBlur(im, (0, 0), .8)*255).astype('u1')[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
    # ---- rejilla de hebras
    th, ph = np.meshgrid(np.concatenate([[0], np.linspace(.09, TMAX, NA)]), np.arange(NS)/NS*2*np.pi, indexing='ij'); D = direc(th, ph).reshape(-1, 3); X, _ = rayos(D); r = np.linalg.norm(X-CEN, axis=1).reshape(th.shape)
    for i in range(1, len(r)): r[i] = np.where(np.isnan(r[i]), r[i-1], r[i])
    s = r.copy()   # suaviza sin meter la rejilla bajo la piel
    for _ in range(2): s = (np.roll(s, 1, 1)+np.roll(s, -1, 1)+2*s)/4; s[1:-1] = (s[:-2]+s[2:]+2*s[1:-1])/4
    r = np.maximum(r, s); X = CEN+D*r.reshape(-1, 1); F = datos(X); hid = np.nonzero(G == 0)[0]; dd, nn = cKDTree(P[hid]).query(X, k=3); w = 1/(dd**2+1e-6); w /= w.sum(1, keepdims=True)
    e = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
    json.dump(dict(na=NA+1, ns=NS, cen=CEN.tolist(), pos=e(np.round(X*16000), '<i2'), dat=e(np.round(F*255), 'u1'), ang=e(np.round(np.stack([th.ravel(), ph.ravel()], 1)*5000), '<i2'), bi=e(hid[nn], '<u2'), bw=e(np.round(w*255), 'u1')), open(f'{A}/casco.json', 'w'), separators=(',', ':')); print(os.path.getsize(f'{A}/casco.json')//1024, 'KB', os.path.getsize(f'{A}/m_cab.webp')//1024, 'KB', 'radio', r.min().round(3), r.max().round(3), 'dentro', (F[:, 0] > .5).mean().round(2))
