"""Esqueleto reducido, agarre del arma, cinemática inversa, clips y caídas del guardia. Ejes del juego: mira a -z, y arriba, x a su derecha."""
import numpy as np
C = np.array([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], float); FU = '/opt/arte/guardia'
HUESOS = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'L UpperArm', 'L Forearm', 'L Hand', 'R Clavicle', 'R UpperArm', 'R Forearm', 'R Hand', 'L Thigh', 'L Calf', 'L Foot', 'L Toe0', 'R Thigh', 'R Calf', 'R Foot', 'R Toe0']
PADRE = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]; H = {h: i for i, h in enumerate(HUESOS)}
nor = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def rot(e, a): e = nor(np.asarray(e, float)); K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def entre(a, b):                                                                  # giro mínimo que lleva a sobre b
    a, b = nor(a), nor(b); v = np.cross(a, b); c = a@b
    if c < -.9999: return rot(np.cross(a, [1, 0, 0]) if abs(a[0]) < .9 else np.cross(a, [0, 1, 0]), np.pi)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c)
G = np.pi/180; Z = np.load(f'{FU}/crudo.npz'); NB = [str(b).replace('Bip01 ', '') for b in Z['huesos']]; IX = [NB.index(h) for h in HUESOS]
def lleva(M): R = C@M[..., :3, :3]; return R/np.linalg.norm(R, axis=-2, keepdims=True), (M[..., :3, 3]@C.T)
BR, BP = lleva(Z['bind']); BR0, BP0 = BR[IX], BP[IX]; OFF = np.array([BP0[i] if p < 0 else BR0[p].T@(BP0[i]-BP0[p]) for i, p in enumerate(PADRE)])

def clip(n):
    """Rotaciones locales y posición de la pelvis, sin el avance del cuerpo."""
    R, P = lleva(Z['c|m_'+n].astype(float)); R, P = R[:, IX], P[:, IX]; L = np.array([[R[f, i] if p < 0 else R[f, p].T@R[f, i] for i, p in enumerate(PADRE)] for f in range(len(R))]); pv = P[:, 0].copy(); av = pv[-1, 2]-pv[0, 2]
    if abs(av) > .2: pv[:, 2] -= np.linspace(0, av, len(pv))
    return L, pv, abs(av)/((len(pv)-1)/30)
def fk(L, pv):
    R, P = np.empty((22, 3, 3)), np.empty((22, 3))
    for i, p in enumerate(PADRE): R[i], P[i] = (L[i], pv) if p < 0 else (R[p]@L[i], P[p]+R[p]@OFF[i])
    return R, P
def local(R): return np.array([R[i] if p < 0 else R[p].T@R[i] for i, p in enumerate(PADRE)])

# Agarre: los dedos se doblan una sola vez y desde ahí la mano es rígida
def mano(l):
    q = lambda n: BP[NB.index(f'{l} {n}')]; w, i, m, p = q('Hand'), q('Finger1'), q('Finger2'), q('Finger4'); f = nor(m-w); n = nor(np.cross(i-w, p-w)); d = q('Finger22')-m; n = n if n@d > 0 else -n; k = nor(p-i-n*((p-i)@n)); return w, f, n, k, np.linalg.norm(m-w)
def dobla(V, N, W):
    """Curva los dedos de ambas manos alrededor de su empuñadura; devuelve posiciones y normales nuevas."""
    V, N = V.copy(), N.copy()
    for l, A in (('R', {1: (30, 28, 12), 2: (62, 72, 38), 3: (64, 74, 40), 4: (66, 74, 40), 0: (18, 20, 18)}), ('L', {1: (52, 66, 36), 2: (56, 70, 38), 3: (58, 72, 40), 4: (60, 72, 40), 0: (16, 20, 16)})):
        w, f, n, k, _ = mano(l); T = {}
        for d, an in A.items():
            R, t = np.eye(3), np.zeros(3); pts = [NB.index(f'{l} Finger{d}'+s) for s in ('', '1', '2')]
            for j, a in zip(pts, an): P0 = BP[j]; nx = pts[pts.index(j)+1] if j != pts[-1] else None; dr = nor((BP[nx]-P0) if nx is not None else P0-BP[pts[1]]); e = np.cross(dr, n); q = rot(R@e, a*G); p = R@P0+t; R2 = q@R; t = p-R2@P0; R = R2; T[j] = (R, t)
        idx = list(T); s = W[:, idx].sum(1); m = s > 1e-4; r = 1-s[m]; v, nn = V[m]*r[:, None], N[m]*r[:, None]
        for j in idx: R, t = T[j]; x = W[m, j][:, None]; v += x*(V[m]@R.T+t); nn += x*(N[m]@R.T)
        V[m], N[m] = v, nor(nn)
    return V, N
def agarre(l, g, centro, d1, d2):
    """Transformación arma → mano (en la pose de reposo): g es el eje de la empuñadura hacia abajo y centro su punto medio, en metros."""
    w, f, n, k, L = mano(l); s = -1 if l == 'R' else 1; g = nor(np.array(g, float)); e = np.array([0, g[2]*-1, g[1]]); e = e if e[2] < 0 else -e; f2 = nor(f-k*(f@k)-n*(f@n)); A = np.stack([n, k, f2], 1); B = np.stack([[s, 0, 0], g, e], 1); R = A@np.linalg.inv(B); c = w+f*L*d1+n*d2; b = H[f'{l} Hand']; return BR0[b].T@R, BR0[b].T@(c-R@np.array(centro)-w)          # en ejes de la mano
AD = agarre('R', (0, -1, .34), (0, -.058, .0765), .80, .030); AI = agarre('L', (0, -50, 10), (0, -.050, -.165), .86, .031)

def codo(a, c, l1, l2, polo):
    d = c-a; D = min(np.linalg.norm(d), (l1+l2)*.998); d = nor(d); x = (l1*l1-l2*l2+D*D)/(2*D); h = np.sqrt(max(l1*l1-x*x, 0)); p = polo-d*(polo@d); return a+d*x+nor(p)*h, a+d*D
def brazos(R, P, Ra, Pa, polos=((.55, -1, .35), (-.45, -1, .05)), izq=True):
    """Coloca los brazos para que las manos sostengan el arma en (Ra, Pa)."""
    for l, (Rg, tg), polo in (('R', AD, polos[0]), ('L', AI, polos[1])):
        if l == 'L' and not izq: continue
        cl, u, f, h = (H[f'{l} {n}'] for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand')); Rh = Ra@Rg.T; Ph = Pa-Rh@tg; l1, l2 = np.linalg.norm(OFF[f]), np.linalg.norm(OFF[h])
        a = P[cl]+R[cl]@OFF[u]; al = np.linalg.norm(Ph-a)-(l1+l2)*.965                   # si no alcanza, adelanta el hombro
        if al > 0: Q = entre(a-P[cl], a-P[cl]+nor(Ph-a)*min(al*1.3, .09)); R[cl] = Q@R[cl]; a = P[cl]+R[cl]@OFF[u]
        e, c = codo(a, Ph, l1, l2, np.array(polo, float)); P[u] = a; Ru = R[cl]@(BR0[cl].T@BR0[u]); R[u] = entre(Ru@OFF[f], e-a)@Ru
        # Rodillo del brazo: el eje de flexión del codo queda perpendicular al plano del brazo
        bis = np.cross(e-a, c-e); b0 = np.cross(BP0[f]-BP0[u], BP0[h]-BP0[f]); eje = R[u]@(BR0[u].T@nor(b0)); d = nor(e-a); x, y = nor(eje-d*(eje@d)), nor(bis-d*(bis@d)); an = np.arctan2(np.cross(x, y)@d, x@y); R[u] = rot(d, an)@R[u]
        P[f] = e; Rf = R[u]@(BR0[u].T@BR0[f]); Rf = entre(Rf@OFF[h], c-e)@Rf; d = nor(c-e); rf = Rf@(BR0[f].T@BR0[h]); v = Rh@OFF_DEDO[l]; w = rf@OFF_DEDO[l]; x, y = nor(w-d*(w@d)), nor(v-d*(v@d)); tw = np.arctan2(np.cross(x, y)@d, x@y); R[f] = rot(d, tw*.55)@Rf; P[h] = c; R[h] = Rh
    return R, P
OFF_DEDO = {l: BR0[H[f'{l} Hand']].T@mano(l)[3] for l in 'LR'}                       # línea de nudillos, para medir el giro de muñeca
def pierna(R, P, l, pie, polo, Rp=None):
    t, c, f, to = (H[f'{l} {n}'] for n in ('Thigh', 'Calf', 'Foot', 'Toe0')); a = P[t] = P[0]+R[0]@OFF[t]; k, q = codo(a, np.array(pie, float), np.linalg.norm(OFF[c]), np.linalg.norm(OFF[f]), np.array(polo, float)); R0 = R[0]@(BR0[0].T@BR0[t]); R[t] = entre(R0@OFF[c], k-a)@R0; bis = np.cross(k-a, q-k); eje = R[t]@BR0[t].T@np.array([1., 0, 0]); d = nor(k-a); x, y = nor(eje-d*(eje@d)), nor(bis-d*(bis@d)); y = y if x@y > 0 else -y; R[t] = rot(d, np.arctan2(np.cross(x, y)@d, x@y))@R[t]
    P[c] = k; Rc = R[t]@(BR0[t].T@BR0[c]); R[c] = entre(Rc@OFF[f], q-k)@Rc; P[f] = q; R[f] = (Rp if Rp is not None else np.eye(3))@BR0[f]; P[to] = P[f]+R[f]@OFF[to]; R[to] = R[f]@(BR0[f].T@BR0[to])
def arma(dir, arriba, empu): z = -nor(np.array(dir, float)); y = np.array(arriba, float); y = nor(y-z*(y@z)); R = np.stack([np.cross(y, z), y, z], 1); return R, np.array(empu, float)-R@np.array([0, -.058, .0765])
def centro(P): return (P[H['L UpperArm']]+P[H['R UpperArm']])/2

def gira_tronco(R, P, yaw, pitch, cabeza=1., roll=0):
    """Reparte un giro entre las tres vértebras; la cabeza conserva su dirección en la proporción pedida."""
    Rc = R[5].copy(); L = local(R); base = R[0]
    for i, w in ((1, .25), (2, .35), (3, .40)): p = PADRE[i]; q = rot([0, 1, 0], yaw*w*G)@rot([1, 0, 0], pitch*w*G)@rot([0, 0, 1], roll*w*G); Rp = R[p]; R[i] = q@(Rp@L[i]) if i == 1 else q@Rp@L[i]
    for i in range(4, 22):
        if i in (14, 18) or PADRE[i] in (14, 15, 16, 18, 19, 20): continue
        R[i] = R[PADRE[i]]@L[i]
    if cabeza: R[5] = mezcla(R[5], Rc, cabeza)
    return R, fkP(R, P[0])
def mezcla(A, B, t): D = B@A.T; a = np.arccos(np.clip((np.trace(D)-1)/2, -1, 1)); return A if a < 1e-5 else rot([D[2, 1]-D[1, 2], D[0, 2]-D[2, 0], D[1, 0]-D[0, 1]], a*t)@A
def fkP(R, pv):
    P = np.empty((22, 3))
    for i, p in enumerate(PADRE): P[i] = pv if p < 0 else P[p]+R[p]@OFF[i]
    return P

def postura(base, n=None, tipo='baja', bajar=0., piernas=None, yaw=0, pitch=0, saltar=1):
    L, pv, vel = clip(base); fr = []; m = len(L); c0 = None
    for f in range(0, m, saltar):
        R, P = fk(L[f], pv[f]-np.array([0, bajar, 0])); R, P = gira_tronco(R, P, yaw, pitch)
        if bajar and piernas is None:                                             # conserva los pies del clip con la cadera más baja
            R1, P1 = fk(L[f], pv[f])
            for l in 'LR': pierna(R, P, l, P1[H[f'{l} Foot']], nor(P1[H[f'{l} Calf']]-(P1[H[f'{l} Thigh']]+P1[H[f'{l} Foot']])/2+np.array([0, 0, -.05])), R1[H[f'{l} Foot']]@BR0[H[f'{l} Foot']].T)
        if piernas: piernas(R, P)
        c = centro(P); c0 = c if c0 is None else c0; q = c*.75+c0*.25; Rt = mezcla(np.eye(3), R[3]@BR0[3].T, .55)
        if tipo == 'baja': Ra, Pa = arma(Rt@[-.42, -.72, -1.], Rt@[-.15, 1, -.3], q+Rt@[.105, -.285, -.225]); po = ((.75, -1, .55), (-.55, -1, .1))
        elif tipo == 'cruzada': Ra, Pa = arma(Rt@[-.95, .30, -.62], Rt@[.1, 1, -.2], q+Rt@[.150, -.285, -.215]); po = ((.9, -.8, .5), (-.6, -1, .1))
        else: Ra, Pa = arma([-.03, 0, -1.], [.02, 1, 0], q+np.array([.075, .015, -.300])); po = ((.75, -1, .25), (-.38, -1, -.05))
        R, P = brazos(R, P, Ra, Pa, po); fr.append((local(R), P[0].copy()))
    return np.array([a for a, _ in fr]), np.array([b for _, b in fr]), vel
def pies_firmes(R, P): pierna(R, P, 'L', [-.125, .105, -.20], (-.18, .1, -1), rot([0, 1, 0], 6*G)); pierna(R, P, 'R', [.150, .105, .21], (.45, .1, -1), rot([0, 1, 0], -38*G))
def rodilla(R, P): pierna(R, P, 'L', [-.135, .105, -.33], (-.16, .3, -1), rot([0, 1, 0], 4*G)); pierna(R, P, 'R', [.135, .135, .43], (.10, -1, -.45), rot([0, 1, 0], -12*G)@rot([1, 0, 0], -62*G)); i, j = H['R Foot'], H['R Toe0']; R[j] = rot([0, 1, 0], -12*G)@rot([1, 0, 0], -8*G)@BR0[j]

# Caídas: cuerpo de partículas con uniones rígidas que pierde fuerza y cae sobre el piso
def caida(L0, pv0, golpe, sem=0, n=52, gira=0.):
    R0, P0 = fk(L0, pv0); J = ['Pelvis', 'Spine2', 'Neck', 'Head', 'L UpperArm', 'L Forearm', 'L Hand', 'R UpperArm', 'R Forearm', 'R Hand', 'L Thigh', 'L Calf', 'L Foot', 'R Thigh', 'R Calf', 'R Foot', 'L Toe0', 'R Toe0']; ix = [H[j] for j in J]; X = P0[ix].copy(); X = np.r_[X, [P0[5]+R0[5]@BR0[5].T@[0, .19, 0]], [P0[13]+(R0[13]@AD[0])@[0, 0, -.30]]]; K = {j: k for k, j in enumerate(J)}; cab, bar = 18, 19
    rad = np.array([.115, .13, .07, .10, .075, .055, .05, .075, .055, .05, .10, .07, .07, .10, .07, .07, .03, .03, .13, .03]); mas = np.array([9, 12, 3, 3, 3, 1.6, .8, 3, 1.6, 2.2, 6, 3.2, 1.2, 6, 3.2, 1.2, .5, .5, 3, 1.])
    pares = [('Pelvis', 'Spine2'), ('Spine2', 'Neck'), ('Neck', 'Head'), ('Spine2', 'L UpperArm'), ('Spine2', 'R UpperArm'), ('Neck', 'L UpperArm'), ('Neck', 'R UpperArm'), ('L UpperArm', 'R UpperArm'), ('Pelvis', 'L Thigh'), ('Pelvis', 'R Thigh'), ('L Thigh', 'R Thigh'), ('Spine2', 'L Thigh'), ('Spine2', 'R Thigh'), ('L UpperArm', 'L Thigh'), ('R UpperArm', 'R Thigh'), ('L UpperArm', 'R Thigh'), ('R UpperArm', 'L Thigh'), ('L UpperArm', 'L Forearm'), ('L Forearm', 'L Hand'), ('R UpperArm', 'R Forearm'), ('R Forearm', 'R Hand'), ('L Thigh', 'L Calf'), ('L Calf', 'L Foot'), ('R Thigh', 'R Calf'), ('R Calf', 'R Foot'), ('L Foot', 'L Toe0'), ('R Foot', 'R Toe0'), ('L Calf', 'L Toe0'), ('R Calf', 'R Toe0'), ('Head', 'L UpperArm'), ('Head', 'R UpperArm')]
    pares = [(K[a], K[b], 1. if not (a, b) in (('L Calf', 'L Toe0'), ('R Calf', 'R Toe0'), ('Head', 'L UpperArm'), ('Head', 'R UpperArm')) else .35) for a, b in pares]+[(3, cab, 1.), (2, cab, .5), (4, cab, .25), (7, cab, .25), (9, bar, 1.), (8, bar, .6)]; lg = [np.linalg.norm(X[a]-X[b]) for a, b, _ in pares]; blandos = [(X[a]-X[0]).copy() for a in range(20)]
    minimo = [(0, 2, .42), (4, 6, .22), (7, 9, .22), (10, 12, .36), (13, 15, .36), (11, 14, .13), (12, 15, .14), (5, 0, .24), (8, 0, .24), (6, 0, .20), (9, 0, .20), (18, 0, .56), (11, 1, .34), (14, 1, .34)]
    rng = np.random.default_rng(sem); V = np.zeros_like(X); g = np.array(golpe, float); V += g*np.clip((X[:, 1:2]-.25)/1.1, 0, 1.25); V[:, 0] += rng.normal(0, .06, 20); w = 1/mas; dt = 1/240; sal = []
    for s in range(n*8):
        t = s*dt; V[:, 1] -= 9.81*dt; V *= .9985; Y = X.copy(); X = X+V*dt
        fz = .055*np.exp(-t/.16)                                                    # tono muscular que se apaga
        c, s0 = np.cos(gira*min(t, .5)), np.sin(gira*min(t, .5)); Rq = np.array([[c, 0, s0], [0, 1, 0], [-s0, 0, c]]); X += ((X[0]+np.array(blandos)@Rq.T)-X)*fz*np.array([1, 1, 1, 1, .6, .4, .3, .6, .4, .3, 1, .7, .4, 1, .7, .4, .3, .3, 1, .3])[:, None]
        for _ in range(9):
            for (a, b, k), l in zip(pares, lg): d = X[b]-X[a]; q = np.linalg.norm(d); e = d/q*(q-l)*k/(w[a]+w[b]); X[a] += e*w[a]; X[b] -= e*w[b]
            for a, b, l in minimo:
                d = X[b]-X[a]; q = np.linalg.norm(d)
                if q < l: e = d/q*(q-l)*.6/(w[a]+w[b]); X[a] += e*w[a]; X[b] -= e*w[b]
            # Las rodillas solo doblan hacia adelante
            fr = nor(np.cross(X[1]-X[0], X[13]-X[10]))                                # frente de la cadera
            for a, m, b in ((10, 11, 12), (13, 14, 15)): h = X[m]-(X[a]+X[b])/2; q = fr*max(0, .015-h@fr)*.35; X[m] += q; X[a] -= q*.5; X[b] -= q*.5
            bj = X[:, 1] < rad; X[bj, 1] = rad[bj]
        V = (X-Y)/dt; q = np.linalg.norm(V, axis=1, keepdims=True); V *= np.minimum(1, 5.5/np.maximum(q, 1e-6)); t2 = X[:, 1] <= rad+1e-4; V[t2, 0] *= .90; V[t2, 2] *= .90; V[t2, 1] *= .2
        if s % 8 == 7: sal.append(X.copy())
    LL, PV = [], []; Rprev = R0.copy()
    for X in sal:
        R = R0.copy()
        marco = lambda x, y: (lambda a, b: np.stack([a, b, np.cross(a, b)], 1))(nor(x-nor(y)*(x@nor(y))), nor(y)); P0r = np.r_[P0[ix], [P0[5]+R0[5]@BR0[5].T@[0, .19, 0]], [P0[13]+(R0[13]@AD[0])@[0, 0, -.30]]]
        ca = marco(X[13]-X[10], X[1]-X[0])@marco(P0r[13]-P0r[10], P0r[1]-P0r[0]).T; tr = marco(X[7]-X[4], X[2]-X[0])@marco(P0r[7]-P0r[4], P0r[2]-P0r[0]).T; he = marco(X[7]-X[4], X[18]-X[3])@marco(P0r[7]-P0r[4], P0r[18]-P0r[3]).T
        R[0] = ca@R0[0]; R[1] = mezcla(ca, tr, .35)@R0[1]; R[2] = mezcla(ca, tr, .7)@R0[2]; R[3] = tr@R0[3]; R[4] = mezcla(tr, he, .5)@R0[4]; R[5] = he@R0[5]; pv = X[0]+ca@(P0[0]-P0r[0]); P = np.empty((22, 3))
        for i in range(6): P[i] = pv if i == 0 else P[PADRE[i]]+R[PADRE[i]]@OFF[i]
        def une(i, j, rp, dst): Q = rp@R0[i]; return entre(Q@OFF[j], dst)@Q
        for l, a, b, c_, ex in (('L', 4, 5, 6, None), ('R', 7, 8, 9, 19)):
            cl, u, f, h = (H[f'{l} {q}'] for q in ('Clavicle', 'UpperArm', 'Forearm', 'Hand')); P[cl] = P[3]+R[3]@OFF[cl]; R[cl] = tr@R0[cl]; P[u] = P[cl]+R[cl]@OFF[u]; R[u] = une(u, f, tr, X[b]-X[a]); P[f] = P[u]+R[u]@OFF[f]; R[f] = une(f, h, R[u]@R0[u].T, X[c_]-X[b]); P[h] = P[f]+R[f]@OFF[h]; q = R[f]@R0[f].T; R[h] = q@R0[h]
            if ex: v0 = q@(R0[h]@AD[0])@np.array([0, 0, -1.]); R[h] = entre(v0, X[ex]-X[c_])@R[h]
        for l, a, b, c_, d_ in (('L', 10, 11, 12, 16), ('R', 13, 14, 15, 17)):
            t_, c2, f, to = (H[f'{l} {q}'] for q in ('Thigh', 'Calf', 'Foot', 'Toe0')); P[t_] = P[0]+R[0]@OFF[t_]; R[t_] = une(t_, c2, ca, X[b]-X[a]); P[c2] = P[t_]+R[t_]@OFF[c2]; R[c2] = une(c2, f, R[t_]@R0[t_].T, X[c_]-X[b]); P[f] = P[c2]+R[c2]@OFF[f]; q = R[c2]@R0[c2].T; R[f] = entre(q@R0[f]@OFF[to], X[d_]-X[c_])@(q@R0[f]); P[to] = P[f]+R[f]@OFF[to]; R[to] = R[f]@(R0[f].T@R0[to])
        LL.append(local(R)); PV.append(pv)
    return np.array(LL), np.array(PV), 0.
def clips():
    K = {}; K['quieto'] = postura('idle_breathe_01', saltar=2); K['mira'] = postura('idle_look_around_01', saltar=2); K['camina'] = postura('walk_neutral'); K['trota'] = postura('run_slow_01', tipo='cruzada', pitch=-4); K['corre'] = postura('run_neutral', tipo='cruzada', pitch=-6)
    K['apunta'] = postura('idle_breathe_01', tipo='apunta', bajar=.085, piernas=pies_firmes, yaw=-24, pitch=-7, saltar=2); K['avanza'] = postura('walk_slow_01', tipo='apunta', bajar=.05, yaw=-20, pitch=-7); K['rodilla'] = postura('idle_breathe_01', tipo='apunta', bajar=.435, piernas=rodilla, yaw=-20, pitch=-6, saltar=2)
    a, b = K['apunta'][0][0], K['apunta'][1][0]; K['cae_atras'] = caida(a, b, (.15, .2, 2.1), 1, gira=.5); K['cae_frente'] = caida(K['quieto'][0][0], K['quieto'][1][0], (-.2, 0, -1.0), 2, gira=-.6); return K
FPS = {'quieto': 15, 'mira': 15, 'apunta': 15, 'rodilla': 15}
