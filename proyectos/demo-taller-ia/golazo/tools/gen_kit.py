"""Uniforme: paneles UV aplanados como patrones de costura, malla media, medias, chimpunes con tacos y mapa de normales + oclusion horneado de la simulacion."""
from prendas import *
from previa import norm
import cv2
TAM = 2048
# rectangulos del atlas en pixeles sobre 2048 (x0, y0 desde arriba, ancho, alto) y escala en px por dm
ATL = dict(frente=(4, 4, 872, 1076), espalda=(884, 4, 872, 1076), mangaI=(4, 1088, 736, 400), mangaD=(748, 1088, 736, 400), shortF=(4, 1496, 796, 548), shortE=(808, 1496, 796, 548), media=(1768, 4, 276, 540), chimpun=(1492, 1088, 552, 400), cuello=(1612, 1496, 432, 100))
ESC = dict(frente=135, espalda=135, mangaI=152, mangaD=152, shortF=118, shortE=118)
def relaja(U, E, L, fijo, it=500):
    """Aplana un panel: resortes 2D cuyas longitudes son las de la tela."""
    n = len(U); g = np.bincount(E.ravel(), minlength=n)[:, None].astype(float)
    for _ in range(it):
        d = U[E[:, 0]]-U[E[:, 1]]; l = np.linalg.norm(d, axis=1)+1e-9; c = (d*((l-L)/l/2)[:, None]); S = np.zeros_like(U); np.add.at(S, E[:, 0], -c); np.add.at(S, E[:, 1], c); S = S/g*1.4; S[fijo] *= [0, 1]; U = U+S
    return U
def arap(X, T, u0, it=30):
    """Aplanado tan rigido como sea posible (Liu et al. 2008): conserva formas y evita pliegues en el UV."""
    import scipy.sparse as sp; from scipy.sparse.linalg import splu
    n = len(X); a, b_, c = X[T[:, 0]], X[T[:, 1]], X[T[:, 2]]; e1 = b_-a; l1 = np.linalg.norm(e1, axis=1)+1e-9; ex = e1/l1[:, None]; N_ = np.cross(e1, c-a); N_ /= np.linalg.norm(N_, axis=1, keepdims=True)+1e-9; ey = np.cross(N_, ex); q = np.zeros((len(T), 3, 2)); q[:, 1, 0] = l1; q[:, 2, 0] = ((c-a)*ex).sum(1); q[:, 2, 1] = ((c-a)*ey).sum(1)
    d1, d2 = u0[T[:, 1]]-u0[T[:, 0]], u0[T[:, 2]]-u0[T[:, 0]]; sg = np.sign(np.median(d1[:, 0]*d2[:, 1]-d1[:, 1]*d2[:, 0])); q[:, 2, 1] *= sg   # misma orientacion que el patron
    cot = np.zeros((len(T), 3))
    for k in range(3): i, j, o = (k+1) % 3, (k+2) % 3, k; v1, v2 = q[:, i]-q[:, o], q[:, j]-q[:, o]; cot[:, k] = np.clip((v1*v2).sum(1)/(np.abs(v1[:, 0]*v2[:, 1]-v1[:, 1]*v2[:, 0])+1e-9), .05, 20)*.5
    I, Jj, V_ = [], [], []
    for k in range(3): i, j = T[:, (k+1) % 3], T[:, (k+2) % 3]; w = cot[:, k]; I += [i, j, i, j]; Jj += [i, j, j, i]; V_ += [w, w, -w, -w]
    Lp = sp.csc_matrix((np.concatenate(V_), (np.concatenate(I), np.concatenate(Jj))), (n, n))+sp.eye(n)*1e-7; f = splu(Lp.tocsc()); u = u0.copy()
    for _ in range(it):
        S_ = np.zeros((len(T), 2, 2))
        for k in range(3): i, j = (k+1) % 3, (k+2) % 3; S_ += cot[:, k, None, None]*np.einsum('ti,tj->tij', u[T[:, i]]-u[T[:, j]], q[:, i]-q[:, j])
        U_, _, Vt = np.linalg.svd(S_); D_ = np.linalg.det(U_@Vt); U_[:, :, 1] *= D_[:, None]; R_ = U_@Vt; bb = np.zeros((n, 2))
        for k in range(3): i, j = (k+1) % 3, (k+2) % 3; h = cot[:, k, None]*np.einsum('tij,tj->ti', R_, q[:, i]-q[:, j]); np.add.at(bb, T[:, i], h); np.add.at(bb, T[:, j], -h)
        u = f.solve(bb+1e-7*u)
    c0, c1 = u.mean(0), u0.mean(0); U_, _, Vt = np.linalg.svd((u-c0).T@(u0-c1)); R_ = U_@Vt; u = (u-c0)@R_+c1; d1, d2 = u[T[:, 1]]-u[T[:, 0]], u[T[:, 2]]-u[T[:, 0]]; print('   arap: triangulos invertidos', int((np.sign(d1[:, 0]*d2[:, 1]-d1[:, 1]*d2[:, 0]) != sg).sum()), 'de', len(T)); return u
def aristas(T): return np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
class Pieza:
    """Malla con costuras UV: vertices duplicados por panel."""
    def __init__(s): s.k = {}; s.src = []; s.uv = []; s.T = []; s.pan = []
    def tri(s, t, uv, pan):
        r = []
        for a, u in zip(t, uv):
            k = (int(a), pan)
            if k not in s.k: s.k[k] = len(s.src); s.src.append(int(a)); s.uv.append(u); s.pan.append(pan)
            r.append(s.k[k])
        s.T.append(r)
def pesos_torso(Wt, P):
    """El brazo no debe arrastrar el pecho: su peso cae hacia adentro de la sisa y pasa a clavicula y torax."""
    Wt = Wt.copy()
    for s, sg in (('L', 1), ('R', -1)):
        x = P[:, 0]*sg; h = J[b('uarm'+s)][0]*sg; k = SM(x-.12*(P[:, 1]-5.4), h-.62, h+.42); q = Wt[:, b('uarm'+s)]*(1-k); Wt[:, b('uarm'+s)] -= q; al = SM(P[:, 1], 4.6, 6.0)*.5; Wt[:, b('clav'+s)] += q*al; Wt[:, b('spine3')] += q*(1-al); c = Wt[:, b('clav'+s)]*(1-SM(x, .1, h-.2))*.7; Wt[:, b('clav'+s)] -= c; Wt[:, b('spine3')] += c
    return Wt
def carga(nom):
    d = np.load(f'{W}/tela_{nom}.npz'); P = lbs_inv(d['P'], d['W'], A, t); r = {**{k: d[k] for k in d.files}, 'Q': P}
    r['Wo'] = r['W'].copy()
    if nom == 'camiseta': r['W'] = pesos_torso(r['W'], P)
    return r
def suave_fino(P, T, it):
    e = aristas(T); g = np.bincount(e.ravel(), minlength=len(P))[:, None].astype(float); bo = borde(T, len(P))
    for _ in range(it): S = np.zeros_like(P); np.add.at(S, e[:, 0], P[e[:, 1]]); np.add.at(S, e[:, 1], P[e[:, 0]]); Q = P+.5*(S/g-P); Q[bo] = P[bo]; P = Q
    return P
def paneles_camiseta(d):
    R0 = d['R'][:d['N0']]; T0 = d['T0']; W0 = d['W'][:d['N0']]; c = R0[T0].mean(1); nn = np.cross(R0[T0[:, 1]]-R0[T0[:, 0]], R0[T0[:, 2]]-R0[T0[:, 0]]); nn /= np.linalg.norm(nn, axis=1, keepdims=True)+1e-9
    arm = {s: W0[T0][:, :, [b('uarm'+s), b('larm'+s)]].sum(2).min(1) for s in 'LR'}; col = np.arange(len(T0)) >= len(T0)-int(d['ncol'])
    p = np.where(nn[:, 2] > np.where(c[:, 1] > 5.9, -.12, 0), 0, 1); p[arm['L'] > .52] = 2; p[arm['R'] > .52] = 3; p[col] = 4; return p
def uv_camiseta(d, p0):
    n1 = int(d['N1']); R1 = d['R'][:n1]; T1 = d['T1']; p1 = np.concatenate([p0]*4); U = {}
    for k, nom in enumerate(['frente', 'espalda']):
        m_ = p1 == k; vs = np.unique(T1[m_]); mp = -np.ones(n1, int); mp[vs] = np.arange(len(vs)); T = mp[T1[m_]]; X = R1[vs]; th = np.arctan2(X[:, 0]/1.55, (X[:, 2]-.28)*(1 if k == 0 else -1)); s = np.where(X[:, 1] < 4.7, 1.56*th, 0); q = SM(X[:, 1], 4.4, 5.6); u = np.stack([s*(1-q)+X[:, 0]*1.06*q, X[:, 1]], 1); E = aristas(T); L = np.linalg.norm(d['Pm'][vs][E[:, 0]]-d['Pm'][vs][E[:, 1]], axis=1); fijo = np.abs(X[:, 0]) < .02
        u = relaja(u, E, np.linalg.norm(X[E[:, 0]]-X[E[:, 1]], axis=1), fijo, 400); u = arap(d['Pl'][vs], T, u); er = np.linalg.norm(u[E[:, 0]]-u[E[:, 1]], axis=1)/L; print(f'   {nom}: distorsion p5/p95 {np.percentile(er,5):.2f}/{np.percentile(er,95):.2f}  x {u[:,0].min():.2f}..{u[:,0].max():.2f}  y {u[:,1].min():.2f}..{u[:,1].max():.2f}')
        U[k] = {int(v): (u[i][0]*(1 if k == 0 else -1), u[i][1]) for i, v in enumerate(vs)}
    for k, s in ((2, 'L'), (3, 'R')):
        m_ = p1 == k; vs = np.unique(T1[m_]); a0, a1 = J[b('uarm'+s)], J[b('larm'+s)]; ax = a1-a0; ax /= np.linalg.norm(ax); sg = 1 if s == 'L' else -1; up = np.array([-ax[1]*sg*1.0, ax[0]*sg, 0]); up = up*np.sign(up[1]) ; fr = np.array([0, 0, 1.]); X = R1[vs]-a0; h = X@ax; rad = X-h[:, None]*ax; an = np.arctan2(rad@fr, rad@up); r = np.linalg.norm(rad, axis=1); rm = np.median(r); PER[k] = 2*np.pi*rm; U[k] = {int(v): (an[i]*rm*(sg), h[i]) for i, v in enumerate(vs)}; print('   manga', s, 'radio', rm.round(2), 'h', h.min().round(2), h.max().round(2))
    m_ = p1 == 4; vs = np.unique(T1[m_]); X = R1[vs]; an = np.arctan2(X[:, 0], X[:, 2]-.12); lc = linea_cuello(an); U[4] = {int(v): (an[i], X[i, 1]-lc[i]) for i, v in enumerate(vs)}
    return U, p1
def a_px(nom, x, y, y1):
    X, Y, Wd, H = ATL[nom]; e = ESC[nom]; return (X+Wd/2+x*e, Y+(y1-y)*e)
Y1 = dict(frente=7.66, espalda=7.66)
PER = {}
def arma_camiseta(d):
    p0 = paneles_camiseta(d); U, p1 = uv_camiseta(d, p0); T1 = d['T1']; z = Pieza()
    for t_, p in zip(T1, p1):
        q = []
        us = [U[p][int(a)] for a in t_]
        if p in (2, 3, 4):  # costura del cilindro: evita triangulos que cruzan el corte
            x = np.array([v[0] for v in us]); lim = PER[p] if p in PER else 2*np.pi
            if x.max()-x.min() > lim/2: x = np.where(x < 0, x+lim, x)
            us = [(x[i], us[i][1]) for i in range(3)]
        for (x, y) in us:
            if p == 0: q.append(a_px('frente', x, y, Y1['frente']))
            elif p == 1: q.append(a_px('espalda', x, y, Y1['espalda']))
            elif p in (2, 3): q.append(a_px('mangaI' if p == 2 else 'mangaD', x, -y, .2))
            else: X, Y, Wd, H = ATL['cuello']; q.append((X+Wd/2+x/(2*np.pi)*(Wd-30), Y+8+(.22-y)/.24*(H-16)))
        # los vertices que cruzan el corte van con clave propia
        cr = p in (2, 3, 4) and any(v[0] > (PER.get(p, 2*np.pi))/2+1e-6 for v in us); z.tri(t_, q, (int(p), cr))
    return z, p1
def arma_short(d):
    n1 = int(d['N1']); R1 = d['R'][:n1]; T0 = d['T0']; T1 = d['T1']; R0 = d['R'][:d['N0']]; nn = np.cross(R0[T0[:, 1]]-R0[T0[:, 0]], R0[T0[:, 2]]-R0[T0[:, 0]]); c = R0[T0].mean(1); p0 = np.where(nn[:, 2] > 0, 0, 1); p1 = np.concatenate([p0]*4); z = Pieza(); UU = {}
    for k, nom in enumerate(['shortF', 'shortE']):
        m_ = p1 == k; vs = np.unique(T1[m_]); mp = -np.ones(n1, int); mp[vs] = np.arange(len(vs)); T = mp[T1[m_]]; X = R1[vs]; u = np.stack([X[:, 0]*1.25, X[:, 1]], 1); E = aristas(T); L = np.linalg.norm(d['Pm'][vs][E[:, 0]]-d['Pm'][vs][E[:, 1]], axis=1); u = relaja(u, E, np.linalg.norm(X[E[:, 0]]-X[E[:, 1]], axis=1), np.abs(X[:, 0]) < .02, 700); u = arap(d['Pl'][vs], T, u); er = np.linalg.norm(u[E[:, 0]]-u[E[:, 1]], axis=1)/L; print(f'   {nom}: distorsion {np.percentile(er,5):.2f}/{np.percentile(er,95):.2f} x {u[:,0].min():.2f}..{u[:,0].max():.2f} y {u[:,1].min():.2f}..{u[:,1].max():.2f}'); sg = 1 if k == 0 else -1
        UU[k] = {int(v): a_px(nom, u[i][0]*sg, u[i][1], 2.25) for i, v in enumerate(vs)}
    for t_, p in zip(T1, p1): z.tri(t_, [UU[p][int(a)] for a in t_], (5+int(p), False))
    return z, p1
def hornea(d, z, p1, Pm, N, T_f, usado):
    """Rasteriza en UV la normal fina respecto de la media (espacio tangente) y la oclusion."""
    n1 = int(d['N1']); T1 = d['T1']; Q = d['Q']; T3 = d['T3']; uv1 = np.array(z.uv); Tz = np.array(z.T)
    Nf = norm(Q, T3); m3 = trimesh.Trimesh(d['P'], T3, process=False)
    # oclusion: rayos desde la malla fina contra tela + cuerpo en la pose simulada
    Nw = norm(d['P'], T3); PT = np.concatenate([d['P'], BP]); TT_ = np.concatenate([T3, TB+len(d['P'])]); RI = trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(PT, TT_, process=False)) if hasattr(trimesh.ray, 'ray_pyembree') else trimesh.Trimesh(PT, TT_, process=False).ray; rng = np.random.default_rng(1); ao = np.zeros(len(Q)); K = 40
    for _ in range(K): v = rng.standard_normal(Nw.shape); v /= np.linalg.norm(v, axis=1, keepdims=True); v = Nw+v*.98; v /= np.linalg.norm(v, axis=1, keepdims=True); ao += ~RI.intersects_any(d['P']+Nw*.025, v)
    ao = ao/K; ao = suave_fino(ao[:, None], T3, 3)[:, 0]
    # base tangente de la malla media por triangulo UV
    Pz = Pm[np.array(z.src)]; Nz = N[np.array(z.src)]
    # el triangulo k de nivel 1 genera 16 de nivel 3 con las mismas coordenadas baricentricas: se propaga por subdivision del indice
    B1 = np.tile(np.eye(3)[None], (len(T1), 1, 1)); ids = np.arange(len(T1)); Tk, Bk = T1.copy(), B1
    def sub(Bk, ids): a, b_, c = Bk[:, 0], Bk[:, 1], Bk[:, 2]; ab, bc, ca = (a+b_)/2, (b_+c)/2, (c+a)/2; return np.concatenate([np.stack([a, ab, ca], 1), np.stack([ab, b_, bc], 1), np.stack([ca, bc, c], 1), np.stack([ab, bc, ca], 1)]), np.concatenate([ids]*4)
    for _ in range(2): Bk, ids = sub(Bk, ids)
    assert len(Bk) == len(T3); UV3 = np.einsum('tij,tjk->tik', Bk, uv1[Tz[ids]]); N3l = np.einsum('tij,tjk->tik', Bk, Nz[Tz[ids]])
    e1 = Pz[Tz[:, 1]]-Pz[Tz[:, 0]]; e2 = Pz[Tz[:, 2]]-Pz[Tz[:, 0]]; g1 = uv1[Tz[:, 1]]-uv1[Tz[:, 0]]; g2 = uv1[Tz[:, 2]]-uv1[Tz[:, 0]]; det = g1[:, 0]*g2[:, 1]-g1[:, 1]*g2[:, 0]; det = np.where(np.abs(det) < 1e-9, 1e-9, det); Tn = (e1*g2[:, 1:2]-e2*g1[:, 1:2])/det[:, None]; Bt = -(-e1*g2[:, 0:1]+e2*g1[:, 0:1])/det[:, None]  # v crece hacia arriba (y de pixel hacia abajo)
    Tn, Bt = Tn[ids], Bt[ids]
    lienz = np.zeros((TAM, TAM, 4), np.float32); raster_uv(lienz, UV3.astype(np.float64), np.concatenate([Nf[T3], ao[T3][..., None]], 2), N3l, Tn, Bt); return lienz
@nb.njit(parallel=False, fastmath=True)
def raster_uv(im, UV, VAL, NL, Tn, Bt):
    H, W_ = im.shape[0], im.shape[1]
    for t_ in range(len(UV)):
        a, b_, c = UV[t_, 0], UV[t_, 1], UV[t_, 2]; x0 = max(int(min(a[0], b_[0], c[0]))-1, 0); x1 = min(int(max(a[0], b_[0], c[0]))+2, W_-1); y0 = max(int(min(a[1], b_[1], c[1]))-1, 0); y1 = min(int(max(a[1], b_[1], c[1]))+2, H-1); den = (b_[1]-c[1])*(a[0]-c[0])+(c[0]-b_[0])*(a[1]-c[1])
        if abs(den) < 1e-9: continue
        for y in range(y0, y1+1):
            for x in range(x0, x1+1):
                px, py = x+.5, y+.5; l1 = ((b_[1]-c[1])*(px-c[0])+(c[0]-b_[0])*(py-c[1]))/den; l2 = ((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/den; l3 = 1-l1-l2
                if l1 < -.02 or l2 < -.02 or l3 < -.02: continue
                nx = l1*VAL[t_, 0, 0]+l2*VAL[t_, 1, 0]+l3*VAL[t_, 2, 0]; ny = l1*VAL[t_, 0, 1]+l2*VAL[t_, 1, 1]+l3*VAL[t_, 2, 1]; nz = l1*VAL[t_, 0, 2]+l2*VAL[t_, 1, 2]+l3*VAL[t_, 2, 2]
                mx = l1*NL[t_, 0, 0]+l2*NL[t_, 1, 0]+l3*NL[t_, 2, 0]; my = l1*NL[t_, 0, 1]+l2*NL[t_, 1, 1]+l3*NL[t_, 2, 1]; mz = l1*NL[t_, 0, 2]+l2*NL[t_, 1, 2]+l3*NL[t_, 2, 2]; ml = np.sqrt(mx*mx+my*my+mz*mz)+1e-9; mx /= ml; my /= ml; mz /= ml
                tx, ty, tz = Tn[t_, 0], Tn[t_, 1], Tn[t_, 2]; d = tx*mx+ty*my+tz*mz; tx -= d*mx; ty -= d*my; tz -= d*mz; tl = np.sqrt(tx*tx+ty*ty+tz*tz)+1e-9; tx /= tl; ty /= tl; tz /= tl
                bx, by, bz = my*tz-mz*ty, mz*tx-mx*tz, mx*ty-my*tx
                if bx*Bt[t_, 0]+by*Bt[t_, 1]+bz*Bt[t_, 2] < 0: bx = -bx; by = -by; bz = -bz
                im[y, x, 0] = nx*tx+ny*ty+nz*tz; im[y, x, 1] = nx*bx+ny*by+nz*bz; im[y, x, 2] = nx*mx+ny*my+nz*mz; im[y, x, 3] = max(1e-3, l1*VAL[t_, 0, 3]+l2*VAL[t_, 1, 3]+l3*VAL[t_, 2, 3])

@nb.njit(fastmath=True)
def raster_attr(im, UV, V_, exp):
    H, W_, K = im.shape[0], im.shape[1], im.shape[2]-1
    for t_ in range(len(UV)):
        a, b_, c = UV[t_, 0], UV[t_, 1], UV[t_, 2]; x0 = max(int(min(a[0], b_[0], c[0]))-1, 0); x1 = min(int(max(a[0], b_[0], c[0]))+2, W_-1); y0 = max(int(min(a[1], b_[1], c[1]))-1, 0); y1 = min(int(max(a[1], b_[1], c[1]))+2, H-1); den = (b_[1]-c[1])*(a[0]-c[0])+(c[0]-b_[0])*(a[1]-c[1])
        if abs(den) < 1e-9: continue
        for y in range(y0, y1+1):
            for x in range(x0, x1+1):
                l1 = ((b_[1]-c[1])*(x+.5-c[0])+(c[0]-b_[0])*(y+.5-c[1]))/den; l2 = ((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den; l3 = 1-l1-l2
                if l1 < -exp or l2 < -exp or l3 < -exp: continue
                if im[y, x, K] > 0 and (l1 < 0 or l2 < 0 or l3 < 0): continue
                for k in range(K): im[y, x, k] = l1*V_[t_, 0, k]+l2*V_[t_, 1, k]+l3*V_[t_, 2, k]
                im[y, x, K] = 1.
def rellena(im, mask, it=10):
    """Extiende el borde de las islas para que los mipmaps no mezclen fondo."""
    im = im.copy(); m_ = mask.astype(np.float32)
    for _ in range(it):
        k = np.ones((3, 3), np.float32); s = cv2.filter2D(im*m_[..., None], -1, k, borderType=cv2.BORDER_REPLICATE); w = cv2.filter2D(m_, -1, k, borderType=cv2.BORDER_REPLICATE); n = (m_ == 0) & (w > 0); im[n] = s[n]/w[n][:, None]; m_[n] = 1
    return im
def uv_fina(d, z):
    B1 = np.tile(np.eye(3)[None], (len(d['T1']), 1, 1)); ids = np.arange(len(d['T1']))
    for _ in range(2): a, b_, c = B1[:, 0], B1[:, 1], B1[:, 2]; ab, bc, ca = (a+b_)/2, (b_+c)/2, (c+a)/2; B1 = np.concatenate([np.stack([a, ab, ca], 1), np.stack([ab, b_, bc], 1), np.stack([ca, bc, c], 1), np.stack([ab, bc, ca], 1)]); ids = np.concatenate([ids]*4)
    return np.einsum('tij,tjk->tik', B1, np.array(z.uv)[np.array(z.T)[ids]])
CRESTA = None
S_ = lambda t, a, b_: np.clip((t-a)/(b_-a), 0, 1)
def mascaras(d, z, nom, im):
    global CRESTA
    if nom == 'camiseta':
        xs, zz = np.arange(.7, 3.8, .2), []
        for x_ in xs: q_ = d['R'][np.abs(np.abs(d['R'][:, 0])-x_) < .08]; zz.append(np.mean(q_[np.argsort(-q_[:, 1])[:14], 2]) if len(q_) > 20 else zz[-1])
        CRESTA = lambda a: np.interp(a, xs, cv2.GaussianBlur(np.array(zz, np.float32)[None], (0, 0), 1.2)[0])
    """manga, cuello, puno, costado, hombro, costura en funcion del patron (no de los triangulos)."""
    R, T3 = d['R'], d['T3']; N3 = norm(R, T3); bo = np.nonzero(borde(T3, len(R)))[0]; X = R[bo]; dist = lambda s: cKDTree(X[s]).query(R)[0] if s.any() else np.full(len(R), 9.); ax = np.abs(R[:, 0]); y = R[:, 1]; bl = lambda v, c, w: np.clip((c-v)/w+.5, 0, 1); q = .012; M = np.zeros((len(R), 6))
    if nom == 'camiseta':
        dp, dbj, dc = dist((np.abs(X[:, 0]) > 2.4) & (X[:, 1] > 2.6)), dist(X[:, 1] < 1.6), dist(X[:, 1] > 6.1); f = np.where(ax > 1.8, .97*(ax-1.95)-.243*(y-5.6), -1); the = np.arctan2(ax/1.55, R[:, 2]-.28)
        M[:, 0] = bl(-f, 0, q); cu = linea_cuello(np.arctan2(R[:, 0], R[:, 2]-ZC))+.06; r = np.hypot(R[:, 0], R[:, 2]-.12); M[:, 1] = bl(-(y-(cu-.045)), 0, q)*(r < 1.25); M[:, 2] = bl(dp, .17, q); M[:, 3] = bl(np.abs(the-np.pi/2-.05), .2+.0*y, .02)*(f < 0)*bl(y, 5.0, .2); M[:, 4] = bl(np.abs(R[:, 2]-CRESTA(ax)), .17, q)*(N3[:, 1] > .1)*(ax > .8)
        M[:, 5] = np.maximum.reduce([bl(np.abs(f), .011, .01), bl(np.abs(dp-.17), .008, .01), bl(np.abs(dbj-.15), .008, .01), bl(np.abs(dbj-.12), .006, .01)*.6, bl(np.abs(y-(cu-.045)), .01, .01)*(r < 1.25)])
    else:
        di, dw = dist(X[:, 1] < -.5), dist(X[:, 1] > .8); the = np.abs(R[:, 0]); lat = np.interp(y, [-2, -1, .5, 2], [1, 1, 1, 1]); s = np.abs(R[:, 2]-.25); M[:, 1] = bl(dw, .36, q); M[:, 2] = bl(di, .15, q); M[:, 3] = bl(s, .26, .02)*(ax > np.interp(y, [-2.1, 0, 1.5], [1.9, 1.75, 1.3])); M[:, 5] = np.maximum.reduce([bl(np.abs(di-.15), .008, .01), bl(np.abs(dw-.36), .01, .01), bl(ax, .012, .01)*.7])
    raster_attr(im, uv_fina(d, z).astype(np.float64)/2, M[T3].astype(np.float64), .02)
def media(lado):
    """Media: rejilla limpia (angulo x altura) proyectada sobre la pierna, con canillera, puno y pliegues en el tobillo."""
    s = 1 if lado == 'L' else -1; me = trimesh.Trimesh(B, TB, process=False); kn, an = J[b('calf'+lado)], J[b('foot'+lado)]; NA, NH = 26, 30; hs = np.concatenate([np.linspace(-3.84, -4.12, 4), np.linspace(-4.2, -7.0, 16), np.linspace(-7.12, -7.86, NH-20)]); th = np.arange(NA)/NA*2*np.pi-np.pi; P, U_ = [], []; T = []
    for h in hs:
        u_ = (kn[1]-h)/(kn[1]-an[1]); ej = kn+(an-kn)*u_; ej = ej+np.array([0, 0, -.12*SM(h, -4.6, -5.4)*(1-SM(h, -5.4, -7))]); d = np.stack([np.sin(th)*s, 0*th, np.cos(th)], 1); loc, ir, _ = me.ray.intersects_location(np.tile([ej[0], h, ej[2]], (NA, 1)), d, multiple_hits=False); r = np.full(NA, .5); r[ir] = np.hypot(loc[:, 0]-ej[0], loc[:, 2]-ej[2]); r = np.minimum(r, 1.0); r = np.convolve(np.r_[r[-2:], r, r[:2]], [.1, .2, .4, .2, .1], 'same')[2:-2]
        can = SM(h, -6.9, -6.3)*(1-SM(h, -5.1, -4.5))*np.clip(np.cos(th), 0, 1)**2; pu = SM(h, -4.17, -4.12); rr = r+.05+.055*can+.035*pu+.028*np.sin(h*24+np.sin(th*2+1)*1.6)*SM(-h, 6.9, 7.25)-.06*SM(-h, 7.6, 7.86); rr = rr-(.03 if h > -3.85 else 0)
        P += (np.array([ej[0], h, ej[2]])+d*rr[:, None]).tolist()
    for i in range(NH-1):
        for j in range(NA): k = (j+1) % NA; q = [i*NA+j, i*NA+k, (i+1)*NA+j, (i+1)*NA+k]; T += [[q[0], q[2], q[1]], [q[1], q[2], q[3]]] if s > 0 else [[q[0], q[1], q[2]], [q[1], q[3], q[2]]]
    P = np.array(P); dd, ii = cKDTree(B[np.unique(TB)]).query(P, k=4); w = 1/(dd+.02); w /= w.sum(1, keepdims=True); Wm = (WG[np.unique(TB)][ii]*w[..., None]).sum(1); return P, np.array(T), np.tile(th, NH), np.repeat(hs, NA), Wm
def chimpun(lado):
    P, idx, w, o = mhclo(f'{SYS}/clothes/shoes05/shoes05.mhclo', B); _, _, f, _ = load_obj(o); par = list(range(len(P)))
    def rt(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for q in f:
        for a, _ in q[1:]: par[rt(a)] = rt(q[0][0])
    n = {}
    for q in f: n[rt(q[0][0])] = n.get(rt(q[0][0]), 0)+1
    s = 1 if lado == 'L' else -1; g = [r for r, c in n.items() if c > 400 and P[r, 0]*s > 0][0]; T = quads([q for q in f if rt(q[0][0]) == g]); us = np.unique(T); X = P[us].copy(); ww = pesos(idx, w)[us]; z0, z1 = X[:, 2].min(), X[:, 2].max(); u = (X[:, 2]-z0)/(z1-z0); ys = X[:, 1].min()
    cx = np.interp(u, np.linspace(0, 1, 12), [np.mean([X[np.abs(u-c) < .07][:, 0].min(), X[np.abs(u-c) < .07][:, 0].max()]) for c in np.linspace(.02, .98, 12)])
    X[:, 0] = cx+(X[:, 0]-cx)*np.interp(u, [0, .3, .5, .7, .85, 1], [.98, 1.0, .96, .9, .87, .8]); X[:, 1] = ys+(X[:, 1]-ys)*np.interp(u, [0, .35, .55, .7, .85, 1], [1.02, 1.04, 1.0, .88, .82, .78]); sole = SM(X[:, 1], ys+.2, ys+.02); X[:, 1] = np.where(X[:, 1] < ys+.1, ys+.03*(X[:, 1]-ys), X[:, 1]); yc = ys+.42; th = np.arctan2((X[:, 0]-cx)*s, -(X[:, 1]-yc)); return us, X, T, u, th, ww, ys, cx, (z0, z1)
def tacos(X, u, ys, zz, s, cx):
    P, T = [], []; z0, z1 = zz
    for uu, xo in [(.93, 0), (.82, .27), (.82, -.27), (.66, .33), (.66, -.33), (.72, 0), (.22, .22), (.22, -.22), (.08, .17), (.08, -.17)]:
        c = np.array([np.interp(uu, np.sort(u), cx[np.argsort(u)])+xo*s, ys+.03, z0+uu*(z1-z0)]); n = 6; o = len(P)
        for r, y in ((.075, 0), (.045, -.12)):
            for i in range(n): a = i/n*2*np.pi; P.append(c+[r*np.cos(a), y, r*np.sin(a)])
        P.append(c+[0, -.12, 0])
        for i in range(n): j = (i+1) % n; T += [[o+i, o+n+i, o+j], [o+j, o+n+i, o+n+j], [o+n+i, o+2*n, o+n+j]]
    return np.array(P), np.array(T)
def kit(hornear=True):
    """Devuelve dict con la malla del uniforme lista para exportar y escribe las texturas compartidas."""
    out = dict(P=[], uv=[], W=[], Wo=[], weld=[], T=[], tag=[], suelto=[]); o = 0; nw = 0; txt = np.zeros((TAM, TAM, 4), np.float32); mas = np.zeros((TAM//2, TAM//2, 7), np.float64)
    import pickle, glob as gl
    for nom, arma, tag in (('short', arma_short, 2), ('camiseta', arma_camiseta, 1)):
        d = carga(nom); n1 = int(d['N1']); Pm = suave_fino(d['Q'], d['T3'], 6)[:n1]; d['Pm'] = Pm; d['Pl'] = suave_fino(Pm, d['T1'], 10); z, p1 = arma(d)
        if nom == 'short': SH = trimesh.Trimesh(Pm, d['T1'], process=False); SHW = d['W'][:n1]; SHN = norm(Pm, d['T1'])
        else:   # el bajo de la camiseta sigue al short (mismos pesos) y nunca queda por dentro
            ba = np.nonzero(Pm[:, 1] < 2.0)[0]; k = SM(Pm[ba, 1], 1.95, 1.15)[:, None]; dd, ii = cKDTree(SH.vertices).query(Pm[ba], k=3); w = 1/(dd+.05); w /= w.sum(1, keepdims=True); Wn = (SHW[ii]*w[..., None]).sum(1); d['W'][:n1][ba] = d['W'][:n1][ba]*(1-k)+Wn*k
            for _ in range(4):
                cp, di, ti = trimesh.proximity.closest_point(SH, Pm[ba]); fn = SH.face_normals[ti]; c = SH.triangles_center[ti]; fn = fn*np.sign((fn*(c-[0, 0, .2])*[1, 0, 1]).sum(1))[:, None]; s_ = ((Pm[ba]-cp)*fn).sum(1); s_ = np.where(np.abs(s_) < di*.5, di*np.sign(s_+1e-9), s_); falta = np.clip(.055-s_, 0, .3)*(s_ < .055)*SM(Pm[ba, 1], 1.75, 1.35); Pm[ba] += fn*falta[:, None]
            Pm = suave_fino(Pm, d['T1'], 1)
        N = norm(Pm, d['T1']); src = np.array(z.src); sd = pickle.load(open(sorted(gl.glob(f'{W}/sdf_*{nom}_*.pkl'))[-1], 'rb')); sl = np.array([muestra(sd.D, sd.lo, sd.h, *p)[0] for p in d['P'][:n1]])
        if hornear:
            im = hornea(d, z, p1, Pm, N, None, None); m_ = im[..., 3] > 0; txt[m_] = im[m_]; mascaras(d, z, nom, mas)
        out['P'].append(Pm[src]); out['uv'].append(np.array(z.uv)); out['W'].append(d['W'][:n1][src]); out['Wo'].append(d['Wo'][:n1][src]); out['weld'].append(src+nw); Tz_ = np.array(z.T); Tz_ = Tz_[(Pm[src][Tz_][:, :, 1] < 1.3).any(1)] if nom == 'short' else Tz_; out['T'].append(Tz_+o); out['tag'].append(np.full(len(src), tag)); out['suelto'].append(np.clip(sl[src], 0, .8)*(d['f'][:n1][src] < .5)); o += len(src); nw += n1
    for s, sg in (('L', 1), ('R', -1)):
        P, T, th, y, Wm = media(s); X, Y, Wd, H = ATL['media']; z = Pieza()
        for i in T:
            an = th[i]
            if an.max()-an.min() > np.pi: an = np.where(an < 0, an+2*np.pi, an)
            z.tri(i, [(X+Wd/2+an[k]/(2*np.pi)*(Wd-26), Y+6+(-3.8-y[i[k]])/4.1*(H-12)) for k in range(3)], (9, an.max() > np.pi))
        src = np.array(z.src); out['P'].append(P[src]); out['uv'].append(np.array(z.uv)); out['W'].append(Wm[src]); out['Wo'].append(Wm[src]); out['weld'].append(src+nw); out['T'].append(np.array(z.T)+o); out['tag'].append(np.full(len(src), 3)); out['suelto'].append(np.zeros(len(src))); o += len(src); nw += len(P)
        us, P, T, u, th, ww, ys, cx, zz = chimpun(s); mp = {int(a): i for i, a in enumerate(us)}; X, Y, Wd, H = ATL['chimpun']; z = Pieza()
        for t_ in T:
            i = [mp[int(a)] for a in t_]; an = th[i]
            if an.max()-an.min() > np.pi: an = np.where(an < 0, an+2*np.pi, an)
            z.tri(i, [(X+10+u[i[k]]*(Wd-20), Y+H/2+an[k]/(2*np.pi)*(H-24)) for k in range(3)], (10, an.max() > np.pi))
        src = np.array(z.src); out['P'].append(P[src]); out['uv'].append(np.array(z.uv)); out['W'].append(ww[src]); out['Wo'].append(ww[src]); out['weld'].append(src+nw); out['T'].append(np.array(z.T)+o); out['tag'].append(np.full(len(src), 4)); out['suelto'].append(np.zeros(len(src))); o += len(src); nw += len(us)
        Pt, Tt = tacos(P, u, ys, zz, sg, cx); w_ = ww[cKDTree(P[:, [0, 2]]+(P[:, 1:2]-ys > .3)*50).query(Pt[:, [0, 2]])[1]]; cada = len(Pt)//10; w_ = np.repeat(np.array([w_[i*cada:(i+1)*cada].mean(0) for i in range(10)]), cada, 0); out['P'].append(Pt); out['uv'].append(np.tile([X+Wd/2, Y+H-4], (len(Pt), 1))); out['W'].append(w_); out['Wo'].append(w_); out['weld'].append(np.arange(len(Pt))+nw); out['T'].append(Tt+o); out['tag'].append(np.full(len(Pt), 5)); out['suelto'].append(np.zeros(len(Pt))); o += len(Pt); nw += len(Pt)
    r = {k: np.concatenate(v) for k, v in out.items()}
    if hornear:
        m_ = txt[..., 3] > 0; txt[~m_] = [0, 0, 1, 1]; n = txt[..., :3]; n /= np.linalg.norm(n, axis=2, keepdims=True)+1e-9
        im = rellena(np.dstack([n[..., 0], n[..., 1], txt[..., 3]]), m_, 8); im[~m_ & (rellena(np.dstack([m_*1.]*3), m_, 8)[..., 0] == 0)] = [0, 0, 1]
        for nz_ in ('shortF', 'shortE'):
            X, Y, Wd, H = ATL[nz_]; yy, xx = np.mgrid[0:H, 0:Wd]; k = np.exp(-((xx-Wd/2)/46.)**4)*S_(yy, 130, 200); k = k[..., None].astype(np.float32); r_ = im[Y:Y+H, X:X+Wd]; sv = cv2.GaussianBlur(r_, (0, 0), 14); sv[..., :2] *= .5; sv[..., 2] = np.maximum(sv[..., 2], .55); im[Y:Y+H, X:X+Wd] = r_*(1-k)+sv*k
        im = np.nan_to_num(im, nan=0.)
        for nz_ in ('frente', 'espalda', 'mangaI', 'mangaD', 'shortF', 'shortE'):   # axilas y dobleces cerrados: el relieve se apaga donde la tela se da la vuelta
            X, Y, Wd, H = ATL[nz_]; r_ = im[Y:Y+H, X:X+Wd].astype(np.float32); du = (np.hypot(r_[..., 0], r_[..., 1]) > .62).astype(np.float32); k = np.clip(cv2.GaussianBlur(cv2.dilate(du, np.ones((9, 9), np.uint8)), (0, 0), 9)*1.7, 0, 1)[..., None]; sv = cv2.GaussianBlur(r_, (0, 0), 22); sv[..., :2] *= .45; sv[..., 2] = np.maximum(sv[..., 2], .6); im[Y:Y+H, X:X+Wd] = r_*(1-k)+sv*k
        im[..., 2] = np.maximum(cv2.bilateralFilter(im[..., 2].astype(np.float32), 7, .2, 3), .3); im[..., :2] = np.clip(im[..., :2], -.8, .8)
        np.save(f'{W}/ropa_n.npy', im.astype(np.float32)); np.save(f'{W}/ropa_m.npy', rellena(mas[..., :6], mas[..., 6] > 0, 5).astype(np.float32))
    return r
if __name__ == '__main__':
    import time, pickle; t0 = time.time(); r = kit(); pickle.dump(r, open(f'{W}/kit.pkl', 'wb')); print('kit', len(r['P']), 'vertices', len(r['T']), 'triangulos', round(time.time()-t0, 1), 's')
    n = np.load(f'{W}/ropa_n.npy'); m_ = np.load(f'{W}/ropa_m.npy'); a = np.dstack([n[..., 0]*.5+.5, n[..., 1]*.5+.5, n[..., 2]]); q = np.vstack([np.hstack([cv2.resize(m_[..., i].astype(np.float32), (512, 512), interpolation=cv2.INTER_AREA) for i in range(3)]), np.hstack([cv2.resize(m_[..., i].astype(np.float32), (512, 512), interpolation=cv2.INTER_AREA) for i in range(3, 6)])]); cv2.imwrite(f'{W}/prev.png', np.hstack([(cv2.resize(a, (1024, 1024), interpolation=cv2.INTER_AREA)*255)[..., ::-1], np.dstack([q*255]*3)]).astype(np.uint8))
