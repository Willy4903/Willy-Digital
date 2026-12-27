"""Genera assets/ciclos.json: ciclos de zancada periodicos (caminar, trotar, correr, sprint) sacados de la base de captura mov.json.

Cada ciclo se ajusta con una serie de Fourier usando a la vez el cuerpo y su espejo desfasado medio ciclo, de modo que cierra sin saltos.
Las capturas disponibles llegan a 5.4 m/s; el sprint se construye sobre esa carrera con curvas de cadera, rodilla, tobillo y brazo
propias de un sprint (valores tipicos de la biomecanica de la carrera, aproximados). El pie de apoyo se corrige con cinematica inversa para que no patine."""
import json, base64, struct, os, numpy as np
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
C = json.load(open(f'{A}/cuerpo.json')); J, TT = np.array(C['joints']), np.array(C['tails']); PAR, BN = C['parent'], C['bones']; NB = len(BN); b = BN.index
OPU = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 6, 7, 8, 9, 18, 19, 20, 21, 14, 15, 16, 17]; M = 48; FI = np.arange(M)/M; PISO = min(TT[b('toeL')][1], J[b('toeL')][1])
# ciclo: clip, velocidad (m/s), frecuencia de zancada (Hz), armonicos, inicio y fin del apoyo izquierdo (fase 0: el pie pasa bajo la cadera)
FUENTES = [('35_01', 1.37, .89, 5, (-.29, .22)), ('08_01', 1.87, .99, 5, (-.27, .22)), ('02_03', 2.82, 1.30, 5, (-.12, .14)), ('35_17', 3.39, 1.33, 5, (-.13, .13)), ('16_45', 4.36, 1.44, 5, (-.11, .125)), ('102_10', 5.36, 1.55, 4, (-.10, .115))]
ALZA, DES = .0, .05; SPRINT = dict(v=9.2, f=2.18, ap=(-.075, .115))
nrm = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def qmul(a, c):
    x1, y1, z1, w1 = np.moveaxis(a, -1, 0); x2, y2, z2, w2 = np.moveaxis(c, -1, 0); return np.stack([w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2], -1)
def qrot(q, v): u = q[..., :3]; t = 2*np.cross(u, v); return v+q[..., 3:]*t+np.cross(u, t)
qinv = lambda q: q*np.array([-1, -1, -1, 1])
def ejeq(v, a): a = np.asarray(a)[..., None]/2; return np.concatenate([np.asarray(v)*np.sin(a), np.cos(a)], -1)
def entre(a, c): a, c = nrm(a), nrm(c); return nrm(np.concatenate([np.cross(a, c), 1+(a*c).sum(-1, keepdims=True)], -1))
def fk(Q, po):
    G = Q.copy(); P = np.zeros((len(Q), NB, 3))
    for i, p in enumerate(PAR):
        if p < 0: P[:, 0] = J[0]+po
        else: G[:, i] = qmul(G[:, p], Q[:, i]); P[:, i] = P[:, p]+qrot(G[:, p], np.tile(J[i]-J[p], (len(Q), 1)))
    return G, P
def local(G): L = G.copy(); [L.__setitem__((slice(None), i), qmul(qinv(G[:, p]), G[:, i])) for i, p in enumerate(PAR) if p >= 0]; return L
def clips():
    B = base64.b64decode(json.load(open(f'{A}/mov.json'))); n0 = struct.unpack('<I', B[:4])[0]; cab = json.loads(B[4:4+n0]); D = np.frombuffer(B[4+n0:], '<i2').reshape(-1, NB*3+7); r, a = {}, 0
    for n, k in cab['clips']: d = D[a:a+k]; a += k; q = d[:, :NB*3].reshape(-1, NB, 3)/32767; r[n] = (np.concatenate([q, np.sqrt(np.maximum(0, 1-(q**2).sum(-1, keepdims=True)))], -1), d[:, NB*3:NB*3+3]/10000, cab['fps'])
    return r
def espejo(Q, po): Q = Q[:, OPU]*[1, -1, -1, 1]; return Q, po*[-1, 1, 1]
def serie(Q, po, fps, f, K):
    """Ajuste periodico de la pose y de su espejo a medio ciclo; devuelve M cuadros por ciclo."""
    Qe, pe = espejo(Q, po); t = np.arange(len(Q))/fps*f; base = lambda t: np.concatenate([[np.ones_like(t)], *[[np.cos(2*np.pi*k*t), np.sin(2*np.pi*k*t)] for k in range(1, K+1)]]).T
    ref = Q[len(Q)//2]; sg = lambda X: X*np.where((X*ref).sum(-1, keepdims=True) < 0, -1, 1); Y = np.concatenate([np.concatenate([sg(Q).reshape(len(Q), -1), po], 1), np.concatenate([sg(Qe).reshape(len(Q), -1), pe], 1)]); X = np.concatenate([base(t), base(t+.5)])
    s = np.linalg.lstsq(X.T@X+np.eye(2*K+1)*1e-3, X.T@Y, rcond=None)[0]; y = base(FI)@s; return nrm(y[:, :-3].reshape(M, NB, 4)), y[:, -3:]
def pierna(G, P, s, meta, w):
    """Cinematica inversa: lleva la articulacion del dedo del pie s a 'meta' conservando la orientacion del pie."""
    a, k, t, d = [b(x+s) for x in ('thigh', 'calf', 'foot', 'toe')]; tob = P[:, t]+(meta-P[:, d])*w[:, None]; l1, l2 = np.linalg.norm(J[k]-J[a]), np.linalg.norm(J[t]-J[k]); D = tob-P[:, a]; L = np.linalg.norm(D, axis=1); Lm = np.minimum(L, (l1+l2)*.996); D = D*(Lm/L)[:, None]
    u = nrm(D); r = P[:, k]-P[:, a]; r = r-u*(r*u).sum(1, keepdims=True); fr = qrot(G[:, a], np.tile([0., 0, 1], (len(P), 1))); fr = fr-u*(fr*u).sum(1, keepdims=True); r = nrm(nrm(r)*np.clip(np.linalg.norm(r, axis=1)/.05, 0, 1)[:, None]+nrm(fr)*.35)
    c = (l1*l1+Lm*Lm-l2*l2)/(2*l1*Lm); ro = P[:, a]+u*(l1*c)[:, None]+r*(l1*np.sqrt(np.maximum(0, 1-c*c)))[:, None]; te = P[:, a]+D
    G[:, a] = qmul(entre(P[:, k]-P[:, a], ro-P[:, a]), G[:, a]); G[:, k] = qmul(entre(P[:, t]-P[:, k], te-ro), G[:, k]); return G
def fase0(Q, po):
    """Cuadro (fraccion) en que el pie izquierdo pasa por debajo de la cadera durante el apoyo."""
    _, P = fk(Q, po); z = P[:, b('toeL'), 2]-P[:, b('thighL'), 2]; y = P[:, b('toeL'), 1]; c = np.fft.rfft(y*0+np.where(y < np.percentile(y, 45), 1., 0))[1]; m = (-np.angle(c)/(2*np.pi)) % 1; k = [(i, z[i-1]/(z[i-1]-z[i])) for i in range(M) if z[i-1] > 0 >= z[i]]; r = [(i-1+u)/M for i, u in k]; return min(r, key=lambda q: abs((q-m+.5) % 1-.5))
def gira(X, f):
    F = np.fft.rfft(X.reshape(M, -1), axis=0)*np.exp(2j*np.pi*np.arange(M//2+1)*f)[:, None]; F[-1] = F[-1].real; return np.fft.irfft(F, M, axis=0).reshape(X.shape)
def apoya(Q, po, v, f, ap):
    """Fija el pie durante el apoyo (retrocede a -v); fuera de el solo impide que atraviese el piso."""
    a0, a1 = ap
    for _ in range(4):
        G, P = fk(Q, po)
        for s, d in (('L', 0), ('R', .5)):
            toe = P[:, b('toe'+s)]; u = (FI-d+.5) % 1-.5; on = (u >= a0) & (u <= a1); w = np.clip(1-np.maximum(a0-u, u-a1)/.09, 0, 1); w = w*w*(3-2*w); zc = (toe[on, 2]+v*u[on]/f).mean(); meta = np.stack([np.full(M, toe[on, 0].mean()), PISO+np.clip((u-a1*.35)/a1, 0, 1)*.022, zc-v*u/f], 1)
            borde = np.interp(u, [a0, a1], [a0, a1]); err = np.stack([np.interp(borde, u[np.argsort(u)], (meta-toe)[np.argsort(u), e]) for e in range(3)], 1); libre = toe+err*w[:, None]; libre[:, 1] = np.maximum(libre[:, 1], PISO+.012*(1-w)); G = pierna(G, P, s, libre, np.ones(M))
        Q = local(G)
    return Q
def curva(ks): x, y = np.array(ks, float).T; x = np.concatenate([x-1, x, x+1]); y = np.tile(y, 3); from scipy.interpolate import PchipInterpolator as PC; g = PC(x, y)(np.arange(-M, 2*M)/M); h = np.array([1, 2, 3, 2, 1])/9; g = np.convolve(g, h, 'same'); return g[M:2*M]
def sprint(Q, po, v, f, ap):
    """Sprint: reemplaza el plano sagital de las piernas y amplia los brazos sobre la carrera capturada."""
    # fase 0 = contacto; se desplaza para que 0 sea el centro del apoyo
    c0 = -ap[0]+DES; k = lambda ks: curva(sorted(((x-c0) % 1, y) for x, y in ks))
    cad = k([(0, 44), (.10, 24), (.20, -4), (.27, -14), (.36, -6), (.50, 34), (.62, 66), (.70, 76), (.78, 72), (.90, 54)]); rod = k([(0, 24), (.09, 38), (.19, 22), (.25, 20), (.34, 52), (.47, 116), (.55, 128), (.64, 112), (.76, 64), (.88, 22), (.95, 18)]); tob = k([(0, 4), (.10, 20), (.19, 0), (.25, -28), (.36, -20), (.55, 0), (.75, 6), (.92, 2)])
    G, P = fk(Q, po); X = np.array([1., 0, 0]); inc = 14.
    # tronco: inclinacion leve, pelvis con mas giro
    tr = P[:, b('neck')]-P[:, 0]; pit = np.degrees(np.arctan2(tr[:, 2], tr[:, 1])); L = Q.copy(); L[:, 0] = qmul(np.tile(ejeq(X, np.radians(inc-pit.mean())), (M, 1)), L[:, 0]); G, P = fk(L, po)
    for s, d in (('L', 0), ('R', .5)):
        r = lambda c: np.roll(c, int(round(d*M))); a, kn, t, to = [b(x+s) for x in ('thigh', 'calf', 'foot', 'toe')]
        def sag(q, v0): w = qrot(q, np.tile(v0, (M, 1))); return np.arctan2(w[:, 2], -w[:, 1])   # angulo hacia adelante respecto de la vertical
        mus = np.radians(r(cad)-4); act = sag(G[:, a], J[kn]-J[a]); G[:, a] = qmul(ejeq(X, -(mus-act)), G[:, a])   # muslo
        pan = mus-np.radians(r(rod)); act = sag(G[:, kn], J[t]-J[kn]); G[:, kn] = qmul(ejeq(X, -(pan-act)), G[:, kn]); pr = J[t]-J[kn]; rep = np.arctan2(pr[2], -pr[1]); g = ejeq(X, -(pan-rep)-np.radians(r(tob))); G[:, t] = g; ded = r(k([(0, 0), (.12, 0), (.20, 22), (.25, 26), (.34, 6), (.6, 0)])); G[:, to] = qmul(g, ejeq(X, -np.radians(ded)))
    L2 = local(G)
    # brazos: mas recorrido del hombro y codo cerca de 90 grados
    for s in 'LR':
        for n, k_ in (('uarm', 1.42), ('clav', 1.3)):
            i = b(n+s); m = nrm(L2[:, i].mean(0)); d = qmul(np.tile(qinv(m), (M, 1)), L2[:, i]); d = d*np.sign(d[:, 3:]); an = 2*np.arccos(np.clip(d[:, 3], -1, 1)); ej = nrm(d[:, :3]+1e-12); L2[:, i] = qmul(np.tile(m, (M, 1)), ejeq(ej, an*k_))
    # altura de la cadera: minima a mitad del apoyo, maxima en el vuelo
    p2 = po.copy(); p2[:, 1] = po[:, 1].mean()+ALZA-.026*np.cos(4*np.pi*(FI-.02)); p2[:, 0] *= .7; return L2, p2
def informe(n, Q, po, v, f, ap):
    G, P = fk(Q, po); t = P[:, b('toeL')]; u = (FI+.5) % 1-.5; on = (u > ap[0]+.01) & (u < ap[1]-.01); dz = (np.roll(t[:, 2], -1)-np.roll(t[:, 2], 1))*M*f/2; kn = np.degrees(np.arccos(np.clip((nrm(P[:, b('calfL')]-P[:, b('thighL')])*nrm(P[:, b('footL')]-P[:, b('calfL')])).sum(-1), -1, 1))); print(f"{n:8s} v {v:.2f} pasos/s {2*f:.2f} zancada {v/2/f:.2f}  desliz apoyo {np.abs(dz[on]+v).max():.2f} m/s  alto apoyo {np.ptp(t[on, 1])*100:.1f} cm  min pie {100*(t[:, 1].min()-PISO):.1f}  rodilla {kn.min():.0f}-{kn.max():.0f}  cadera {np.ptp(P[:, 0, 1])*100:.1f} cm")
def genera():
    cl = clips(); R = []
    for n, v, f, K, ap in FUENTES:
        Q, po = serie(*cl[n], f, K); s = fase0(Q, po); Q, po = nrm(gira(Q, s)), gira(po, s); po[:, [0, 2]] -= po[:, [0, 2]].mean(0); G, P = fk(Q, po); po[:, 1] += PISO-np.percentile(np.minimum(P[:, b('toeL'), 1], P[:, b('toeR'), 1]), 10)
        crudo = (Q, po); po = po-[0, .012, 0]; Q = apoya(Q, po, v, f, ap); R.append((v, f, ap, Q, po)); informe(n, Q, po, v, f, ap)
    Q, po = sprint(*crudo, **SPRINT); v, f, ap = SPRINT['v'], SPRINT['f'], SPRINT['ap']; Q = apoya(Q, po, v, f, ap); R.append((v, f, ap, Q, po)); informe('sprint', Q, po, v, f, ap); return R
if __name__ == '__main__':
    R = genera(); s = lambda Q: Q*np.where((Q*R[0][3][:1]).sum(-1, keepdims=True) < 0, -1, 1); e = lambda a, k: base64.b64encode(np.round(np.asarray(a)*k).astype('<i2').tobytes()).decode()
    json.dump(dict(m=M, c=[dict(v=v, f=f, ap=ap, q=e(s(Q), 32767), p=e(po, 10000)) for v, f, ap, Q, po in R]), open(f'{A}/ciclos.json', 'w'), separators=(',', ':')); print(os.path.getsize(f'{A}/ciclos.json')//1024, 'KB')
