"""Construye camiseta y short, los simula y guarda las mallas (gruesa, media y fina) en pose de reposo."""
from tela import *
from previa import norm
ST = lambda t, a, c: np.clip((t-a)/(c-a), 0, 1)
SM = lambda t, a, c: (lambda u: u*u*(3-2*u))(ST(t, a, c))
def quads(f): return np.array([[q[0][0], q[i][0], q[i+1][0]] for q in f for i in range(1, len(q)-1)])
def pesos(idx, w): ww = np.maximum((WG[idx]*w[..., None]).sum(1), 0); return ww/ww.sum(1, keepdims=True)
def anillo(P, f, ymin, xmax):
    ed = {}
    for q in f:
        a = [x for x, _ in q]
        for i in range(len(a)): e = tuple(sorted((a[i-1], a[i]))); ed[e] = ed.get(e, 0)+1
    return sorted({x for e, c in ed.items() if c == 1 for x in e if P[x, 1] > ymin and abs(P[x, 0]) < xmax}, key=lambda x: np.arctan2(P[x, 0], P[x, 2]-.12))
_mb = trimesh.Trimesh(B, TB, process=False); ZC = .12
def linea_cuello(th):
    """Altura del escote redondo: baja adelante, sube en los hombros y se mantiene alto en la nuca."""
    c = np.cos(np.asarray(th, float)); return np.where(c > 0, 6.8-.64*np.abs(c)**1.25, 6.8-.12*np.abs(c)**1.6)
def _radio(th, y):
    d = np.stack([np.sin(th), 0*th, np.cos(th)], 1); loc, ir, _ = _mb.ray.intersects_location(np.stack([0*th, y, 0*th+ZC], 1)+d*3.2, -d, multiple_hits=False); r = np.full(len(th), .8); r[ir] = np.hypot(loc[:, 0], loc[:, 2]-ZC); return r
_ta = np.linspace(-np.pi, np.pi, 145); _per = lambda q, n=13: (lambda k: np.convolve(np.r_[q[-n:-1], q, q[1:n]], k/k.sum(), 'same')[n-1:len(q)+n-1])(np.hanning(n+2)[1:-1]); _r0, _r1 = (_per(np.maximum(_radio(_ta, linea_cuello(_ta)+h), .66)) for h in (.035, .17)); _r0 = np.minimum(_r0, 1.12); _r1 = np.minimum(_r1, _r0-.0)
def radio_cuello(th, alto=False): return np.interp(th, _ta, (_r1 if alto else _r0))
MANGA = 1.66   # largo de manga desde el hombro (dm); el codo queda a ~2.5
def camiseta():
    P, idx, w, o = mhclo(f'{W}/packs/shirts01/clothes/elvs_crude_t-shirt_male/elvs_crude_t-shirt_male.mhclo', B); _, _, f, _ = load_obj(o); f = list(f); Wt = pesos(idx, w)
    # cuello: tres anillos hasta la base del cuello
    zc = ZC; lp = anillo(P, f, 5.4, 1.75); th = np.arctan2(P[lp, 0], P[lp, 2]-zc); n = len(lp); yc = linea_cuello(th); r0, r1 = radio_cuello(th)+.05, radio_cuello(th, True)+.045; ring = np.stack([r0*np.sin(th), yc+.035, zc+r0*np.cos(th)], 1); rin2 = np.stack([r1*np.sin(th), yc+.17, zc+r1*np.cos(th)], 1); e5 = np.eye(len(BN))[b('spine3')]; e6 = np.eye(len(BN))[b('neck')]; P0 = P[lp]; N0 = len(P)
    capas = [P0*.5+ring*.5+[0, .05, 0], ring, rin2]; P = np.concatenate([P]+capas); Wt = np.concatenate([Wt, Wt[lp]*.6+e5*.4, e5[None]*.85+np.repeat(e6[None], n, 0)*.15, e5[None]*.7+np.repeat(e6[None], n, 0)*.3]); L_ = [lp]+[list(range(N0+k*n, N0+(k+1)*n)) for k in range(3)]
    for a_, b_ in zip(L_, L_[1:]):
        for i in range(n): j = (i+1) % n; f.append([(a_[i], 0), (a_[j], 0), (b_[j], 0), (b_[i], 0)])
    T = quads(f); nn = np.cross(P[T[:, 1]]-P[T[:, 0]], P[T[:, 2]]-P[T[:, 0]]); c = P[T].mean(1); fuera = (nn*np.stack([c[:, 0], 0*c[:, 0], c[:, 2]-.2], 1)).sum(1); nq = 2*n*3
    if fuera[-nq:].sum() < 0: T[-nq:] = T[-nq:, ::-1]
    # patron
    R = P.copy(); ax = {}
    hom = {s: J[b('uarm'+s)] for s in 'LR'}; cod = {s: J[b('larm'+s)] for s in 'LR'}
    sg = np.sign(R[:, 0]); lado = np.where(sg >= 0, 'L', 'R'); tors = np.ones(len(R)); u = np.zeros(len(R))
    for s in 'LR':
        a0, a1 = hom[s], cod[s]; d = a1-a0; Lb = np.linalg.norm(d); d /= Lb; m_ = lado == s; q = R[m_]-a0; h = q@d; rad = q-h[:, None]*d; wa = Wt[m_][:, [b('uarm'+s), b('larm'+s)]].sum(1); k = SM(wa, .35, .9)*SM(h, -.35, .35)*(R[m_][:, 1] > 3.4)
        fin = h[wa > .95].max(); h2 = np.where(h > 0, h*(MANGA/fin), h); arr = np.array([d[1]*-np.sign(d[0])*-1, abs(d[0]), 0]); arr = np.array([-d[1]*np.sign(d[0]), abs(d[0]), 0]); cap = (1+(rad@arr)/np.maximum(np.linalg.norm(rad, axis=1), 1e-6))/2; h2 = h2+.62*cap*SM(h2, 0, 1.6)*(h > 0); esc = 1.04+.2*SM(h, .1, 1.0); R2 = a0+h2[:, None]*d+rad*esc[:, None]; R[m_] = R[m_]*(1-k[:, None])+R2*k[:, None]; tors[m_] = 1-SM(wa, .05, .5)
    y = R[:, 1]; k = tors*(1-SM(y, 4.7, 5.7)); per = np.interp(y, [1.0, 2, 3, 4, 4.8, 6], [9.9, 9.6, 9.5, 10.2, 10.9, 11.0]); asp = np.interp(y, [1, 3, 4.6], [1.5, 1.52, 1.62]); bb = per/(2*np.pi*np.sqrt((asp**2+1)/2)); aa = bb*asp; z0 = np.interp(y, [1, 3, 4.6], [.2, .32, .3]); the = np.arctan2(R[:, 0]/asp, R[:, 2]-z0); E_ = np.stack([aa*np.sin(the), y, z0+bb*np.cos(the)], 1); R = R*(1-k[:, None])+E_*k[:, None]
    # largo: bajo hasta media cadera
    y0 = R[:, 1]; yb = y0.min(); R[:, 1] = np.where(y0 < 4.4, 4.4-(4.4-y0)*(4.4-.72)/(4.4-yb), y0)
    fij = np.zeros(len(P)); fij[L_[2]] = 1; fij[L_[3]] = 1
    return R, T, Wt, fij, dict(ncol=2*n*2)
def short():
    P, idx, w, o = mhclo(f'{SYS}/clothes/male_casualsuit04/male_casualsuit04.mhclo', B); _, _, f, _ = load_obj(o); Wt = pesos(idx, w); par = list(range(len(P)))
    def rt(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for q in f:
        for a, _ in q[1:]: par[rt(a)] = rt(q[0][0])
    low = rt(int(np.argmin(P[:, 1]))); CUT = -2.02; fs = [q for q in f if rt(q[0][0]) == low and P[[a for a, _ in q]][:, 1].max() > CUT]; T = quads(fs); us = np.unique(T); mp = -np.ones(len(P), int); mp[us] = np.arange(len(us)); T = mp[T]; P = P[us]; Wt = Wt[us]; bo = borde(T, len(P)); P[P[:, 1] < CUT, 1] = CUT
    P = suaviza_loop(P, T, 0, 4, .5, fijo=bo); R = P.copy(); c = np.where(R[:, 0] > 0, 1, -1); k = SM(R[:, 1], 1.0, -1.2); cx = 1.18*c
    a = np.interp(R[:, 1], [CUT, -1, .4, 1.4, 2.2], [1.34, 1.27, 1.16, 1.1, 1.02]); R[:, 0] = np.where(R[:, 1] < .7, cx+(R[:, 0]-cx)*(1+(a-1)*1.0), R[:, 0]*(1+(a-1)*.8)); R[:, 2] = .12+(R[:, 2]-.12)*a
    yt = R[:, 1].max(); fij = (R[:, 1] > yt-.28).astype(float); return R, T, Wt, fij, {}
def une(P, T, *atr, tol=1e-4):
    k = np.round(P/tol).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); T = inv[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0])]; return (P[i], T, *[a[i] for a in atr])
INFO = {}
def prepara(nom):
    R, T, Wt, fij, inf = camiseta() if nom == 'camiseta' else short(); n = len(R); R, T, Wt, fij = une(R, T, Wt, fij); INFO.update(inf); print(nom, n, '->', len(R), 'nodos', len(T), 'triangulos', R.min(0).round(2), R.max(0).round(2)); return R, T, Wt, fij
if __name__ == '__main__':
    nom = sys.argv[1]; R, T, Wt, fij = prepara(nom); lo, hi = ([-5.2, -.6, -2.2], [5.2, 7.6, 3.4]) if nom == 'camiseta' else ([-3.4, -3.4, -2.2], [3.4, 3.0, 2.6])
    import time as _t; _0 = _t.time(); 
    import hashlib, pickle; cl = f"{W}/sdf_{nom}_{hashlib.md5(BP.tobytes()).hexdigest()[:8]}.pkl"
    gro = None
    if nom == 'camiseta':   # la camiseta cae por fuera del short: el cuerpo se engrosa con el vuelo del short
        q = np.load(f'{W}/tela_short.npz'); ms = trimesh.Trimesh(q['P'], q['T3'], process=False); nb_ = norm(BP, TB); v = np.nonzero((B[:, 1] < 1.9) & (B[:, 1] > -2.2) & (np.abs(B[:, 0]) < 2.6) & (WG[:, [b('handL'), b('handR'), b('larmL'), b('larmR')]].sum(1) < .1))[0]; v = np.intersect1d(v, np.unique(TB)); loc, ir, _ = ms.ray.intersects_location(BP[v]+nb_[v]*.005, nb_[v], multiple_hits=False); gro = np.zeros(len(BP)); gro[v[ir]] = np.minimum(np.linalg.norm(loc-BP[v[ir]], axis=1), .7)+.03; gro = suaviza_loop(gro[:, None], TB, 0, 25, .5)[:, 0]*(1-SM(B[:, 1], 1.15, 1.75)); cl = cl.replace('sdf_', 'sdf_s')
    if os.path.exists(cl): S = pickle.load(open(cl, 'rb'))
    else: S = SDF(BP, TB, lo, hi, .08, off=.035, grosor=gro); pickle.dump(S, open(cl, 'wb'))
    print('   campo de distancia', round(_t.time()-_0, 1), 's')
    N0 = len(R); R1, T1, W1, f1 = subdivide(R, T, Wt, fij); R1 = suaviza_loop(R1, T1, N0, 2, .5, fijo=f1 > .99); N1 = len(R1); R2, T2, W2, f2 = subdivide(R1, T1, W1, f1); R2 = suaviza_loop(R2, T2, N1, 2, .5, fijo=f2 > .99); f1 = (f1 > .99).astype(float); f2 = (f2 > .99).astype(float); W1 /= W1.sum(1, keepdims=True); W2 /= W2.sum(1, keepdims=True)
    rng = np.random.default_rng(3); FR = .1 if nom == 'camiseta' else .3; P1 = lbs(R1, W1, A, t); P1 += rng.normal(0, .004, P1.shape)*(1-f1[:, None])
    def ondas(X, a, k=1.7):   # perturbacion suave para romper la simetria de la malla
        o = np.zeros_like(X)
        for _ in range(7): q = rng.normal(0, k, 3); o += np.sin(X@q+rng.uniform(0, 6.28))[:, None]*rng.normal(0, a, 3)
        return o
    P1 += ondas(P1, .07)*(1-f1[:, None]); g = 98.1
    P1 = corre(P1, R1, T1, S, f1, 70, 10, k_flex=2.2e-7, viento=(16, 0, 7), fric=FR); P2 = subdivide(P1, T1)[0]; P2 += ondas(P2, .006, 5)*(1-f2[:, None]); P2 = corre(P2, R2, T2, S, f2, 50, 14, k_flex=5e-7, fric=FR)
    N2 = len(R2); R3, T3, W3, f3 = subdivide(R2, T2, W2, f2); R3 = suaviza_loop(R3, T3, N2, 1, .5, fijo=f3 > .99); f3 = (f3 > .99).astype(float); W3 /= W3.sum(1, keepdims=True); P3 = subdivide(P2, T2)[0]; P3 = suaviza_loop(P3, T3, N2, 1, .4, fijo=f3 > .99); P3 = corre(P3, R3, T3, S, f3, 22, 18, k_flex=1.2e-6, fric=FR)
    if nom == 'short':   # lo que tapa la camiseta queda cenido al cuerpo
        for _ in range(6):
            D_ = np.array([muestra(S.D, S.lo, S.h, *q) for q in P3]); gn = D_[:, 1:]/(np.linalg.norm(D_[:, 1:], axis=1, keepdims=True)+1e-9); P3 = P3-gn*(np.clip(D_[:, :1], -1, 2)-.03)*SM(P3[:, 1:2], .7, 1.15)*.6
    np.savez(f'{W}/tela_{nom}.npz', P=P3, W=W3, T3=T3, T2=T2, T1=T1, T0=T, N0=N0, N1=N1, N2=N2, R=R3, f=f3, ncol=INFO.get('ncol', 0)); P2, T2 = P3, T3
    from previa import ver
    ims = [ver([(BP, TB, (.72, .5, .4), None), (P2, T2, (.8, .1, .13), None)]+([(q['P'], q['T3'], (.8, .8, .8), None)] if nom == 'camiseta' else []), None, (np.sin(a)*24, 4, np.cos(a)*24), (0, 3.6 if nom == 'camiseta' else 0, 0), 22, (620, 800)) for a in (0, .8, 2.6)]
    import cv2; cv2.imwrite(f'{W}/prev_{nom}.png', np.hstack(ims)[..., ::-1])
