"""Esqueleto de 22 huesos (mas falanges para posar manos), pesos y deformacion lineal."""
from cuerpo import *
import re
BN = ['pelvis','spine1','spine2','spine3','neck','head','clavL','uarmL','larmL','handL','clavR','uarmR','larmR','handR','thighL','calfL','footL','toeL','thighR','calfR','footR','toeR']
PAR = [-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20]
b = BN.index
_rig = json.load(open(f'{MPFB}/rigs/standard/rig.game_engine.json')); _w = json.load(open(f'{MPFB}/rigs/standard/weights.game_engine.json'))['weights']
DEDOS = [n for n in _rig if re.match(r'(thumb|index|middle|ring|pinky)', n)]
def bmap(n):
    d = dict(pelvis='pelvis', Root='pelvis', spine_01='spine1', spine_02='spine2', spine_03='spine3', neck_01='neck', head='head')
    if n in d: return b(d[n])
    return b({'clavicle':'clav','upperarm':'uarm','lowerarm':'larm','thigh':'thigh','calf':'calf','foot':'foot','ball':'toe'}.get(n[:-2], 'hand')+n[-1].upper())
gidx = {}
for q, g in zip(F, G): gidx.setdefault(g, set()).update(a for a, _ in q)
def articula(X):
    def jp(c): return X[sorted(gidx[c['cube_name']])].mean(0) if c['strategy'] == 'CUBE' else X[c['vertex_indices']].mean(0)
    J, T = np.zeros((len(BN), 3)), np.zeros((len(BN), 3)); D = {}
    for n, d in _rig.items():
        if n == 'Root': continue
        h, t = jp(d['head']), jp(d['tail'])
        if n in DEDOS: D[n] = (h, t)
        else: J[bmap(n)], T[bmap(n)] = h, t
    return J, T, D
WG = np.zeros((len(B), len(BN))); WD = {n: np.zeros(len(B)) for n in DEDOS}
for n, l in _w.items():
    for i, w in l:
        WG[i, bmap(n)] += w
        if n in WD: WD[n][i] += w
_s = np.maximum(WG.sum(1, keepdims=True), 1e-6); WG /= _s
for n in WD: WD[n] /= _s[:, 0]
# ---- rotaciones
def R_eje(v, g):
    v = np.array(v, float); v /= np.linalg.norm(v); a = np.radians(g); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def fk(R, J):
    """R: dict hueso->matriz local (ejes del mundo en reposo). Devuelve (A, t) por hueso: p' = A p + t"""
    A = [None]*len(BN); P = [None]*len(BN)
    for i, p in enumerate(PAR):
        L = R.get(BN[i], np.eye(3))
        if p < 0: A[i], P[i] = L, J[i]
        else: A[i] = A[p]@L; P[i] = P[p]+A[p]@(J[i]-J[p])
    return np.array(A), np.array([P[i]-A[i]@J[i] for i in range(len(BN))])
def lbs(X, W, A, t): M = np.einsum('vb,bij->vij', W, A); return np.einsum('vij,vj->vi', M, X)+W@t
def lbs_inv(Y, W, A, t): M = np.einsum('vb,bij->vij', W, A); return np.einsum('vij,vj->vi', np.linalg.inv(M), Y-W@t)
def posa_dedos(X, D, ang):
    """ang(nombre) -> (eje, grados) para cada falange, encadenadas."""
    Y = X.copy(); M = {}
    for lado in 'lr':
        for d in ('thumb', 'index', 'middle', 'ring', 'pinky'):
            A, t = np.eye(3), np.zeros(3)
            for k in ('01', '02', '03'):
                n = f'{d}_{k}_{lado}'; h = D[n][0]; Q = np.eye(3)
                for e, g in ang(n): Q = R_eje(e, g)@Q
                A2 = A@Q; t = A@h+t-A2@h; A = A2; M[n] = (A, t)
    for n, (A, t) in M.items(): w = WD[n][:, None]; Y += w*(X@A.T+t-X)
    return Y
