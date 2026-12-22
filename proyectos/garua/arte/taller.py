"""Constructor de mallas para el nivel. Coordenadas del juego: x este, y arriba, z sur; metros.
Clase 'M' = iluminación en lightmap (superficies grandes); clase 'V' = iluminación por vértice (tubos, cables y objetos)."""
import numpy as np, math

class Marco:
    """Sistema local apoyado en una superficie: X a la derecha, Y arriba, Z hacia afuera."""
    def __init__(s, o=(0, 0, 0), giro=0., m=None):
        c, n = math.cos(giro), math.sin(giro); s.o = np.array(o, float); s.R = np.array([[c, 0, n], [0, 1, 0], [-n, 0, c]]) if m is None else np.array(m, float)
    def p(s, v): return np.asarray(v, float)@s.R.T+s.o
    def d(s, v): return np.asarray(v, float)@s.R.T
    def en(s, o, giro=0., m=None): h = Marco(o, giro, m); return Marco(s.p(h.o), m=s.R@h.R)
MUNDO = Marco()
def marco_eje(o, eje, giro=0.):
    """Marco cuyo eje Y sigue la dirección dada."""
    y = np.array(eje, float); y /= np.linalg.norm(y); a = np.array([1, 0, 0]) if abs(y[0]) < .9 else np.array([0, 0, 1]); x = np.cross(y, np.cross(a, y)); x /= np.linalg.norm(x); z = np.cross(x, y)
    c, n = math.cos(giro), math.sin(giro); return Marco(o, m=np.stack([x*c+z*n, y, z*c-x*n], 1))

class Taller:
    def __init__(s): s.piezas = []; s.act = None; s.celda = ''; s.movil = ''   # celda: sala a la que pertenece; movil: puerta u objeto que el juego mueve
    def pieza(s, mat, clase='V', prio=1., grupo=0):
        """Abre una pieza: todo lo que se agregue después pertenece a ella hasta abrir otra."""
        s.act = dict(mat=mat, clase=clase, prio=prio, grupo=grupo, celda=s.celda, movil=s.movil, v=[], n=[], uv=[], c=[], f=[], k=0); s.piezas.append(s.act); return s.act
    def poli(s, P, N, UV, col):
        a = s.act; k = a['k']; m = len(P); a['v'].append(np.asarray(P, float)); a['n'].append(np.asarray(N, float)); a['uv'].append(np.asarray(UV, float)); a['c'].append(np.tile(np.asarray(col, float), (m, 1))); a['f'].append(np.arange(k, k+m)); a['k'] += m
    def malla(s, V, N, UV, F, col):
        a = s.act; k = a['k']; a['v'].append(np.asarray(V, float)); a['n'].append(np.asarray(N, float)); a['uv'].append(np.asarray(UV, float)); c = np.asarray(col, float); a['c'].append(np.tile(c, (len(V), 1)) if c.ndim == 1 else c); a['f'] += [np.asarray(f)+k for f in F]; a['k'] += len(V)

    def caja(s, m, x0, x1, y0, y1, z0, z1, b=.008, sin='', col=(1, 1, 1, 1), uv=None, esc=1.):
        """Caja achaflanada; `sin` lista las caras que no se ven ('x- y+'). Los normales del chaflán se interpolan y el borde parece redondo."""
        lo, hi = np.array([x0, y0, z0], float), np.array([x1, y1, z1], float); b = min(b, *(.45*(hi-lo)))
        hay = {(e, g): f"{'xyz'[e]}{'+' if g > 0 else '-'}" not in sin for e in range(3) for g in (-1, 1)}
        ext = lambda e, g: hi[e] if g > 0 else lo[e]
        def nor(e, g): n = np.zeros(3); n[e] = g; return n
        def coord(e, g, p): 
            if uv: return uv(e, g, p, (lo, hi))
            return np.array([(-g*p[2], p[1]), (p[0], -g*p[2]), (g*p[0], p[1])][e])/esc
        def pon(P, N, e, g):
            P = np.array(P); q = np.cross(P[1]-P[0], P[2]-P[0])
            if q@np.sum(N, 0) < 0: P = P[::-1]; N = N[::-1]
            s.poli(m.p(P), m.d(np.array(N)), [coord(e, g, p) for p in P], col)
        for (e, g), si in hay.items():
            if not si: continue
            a, c = [i for i in range(3) if i != e]; P = []
            for ga, gc in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = np.zeros(3); p[e] = ext(e, g); p[a] = ext(a, ga)-ga*b*hay[a, ga]; p[c] = ext(c, gc)-gc*b*hay[c, gc]; P.append(p)
            pon(P, [nor(e, g)]*4, e, g)
        for e, a in ((0, 1), (0, 2), (1, 2)):
            c = 3-e-a
            for ge in (-1, 1):
                for ga in (-1, 1):
                    if not (hay[e, ge] and hay[a, ga]): continue
                    P = []
                    for w, gc in ((0, -1), (0, 1), (1, 1), (1, -1)):
                        p = np.zeros(3); p[e] = ext(e, ge)-ge*b*w; p[a] = ext(a, ga)-ga*b*(1-w); p[c] = ext(c, gc)-gc*b*hay[c, gc]; P.append(p)
                    pon(P, [nor(e, ge), nor(e, ge), nor(a, ga), nor(a, ga)], e, ge)
        for gx in (-1, 1):
            for gy in (-1, 1):
                for gz in (-1, 1):
                    if hay[0, gx] and hay[1, gy] and hay[2, gz]:
                        q = np.array([ext(0, gx), ext(1, gy), ext(2, gz)]); g = np.array([gx, gy, gz]); P = []
                        for i in range(3): p = q-g*b; p[i] = q[i]; P.append(p)
                        pon(P, [nor(0, gx), nor(1, gy), nor(2, gz)], 0, gx)

    def panel(s, m, x0, x1, y0, y1, z=0., col=(1, 1, 1, 1), uv=(0, 0, 1, 1), nx=1, ny=1):
        """Rectángulo en el plano XY local mirando a +Z, con UV dados (u0, v0, u1, v1)."""
        for i in range(nx):
            for j in range(ny):
                a, b, c, d = i/nx, (i+1)/nx, j/ny, (j+1)/ny; X = lambda t: x0+(x1-x0)*t; Y = lambda t: y0+(y1-y0)*t; U = lambda t: uv[0]+(uv[2]-uv[0])*t; W = lambda t: uv[1]+(uv[3]-uv[1])*t
                s.poli(m.p([(X(a), Y(c), z), (X(b), Y(c), z), (X(b), Y(d), z), (X(a), Y(d), z)]), m.d([(0, 0, 1)]*4), [(U(a), W(c)), (U(b), W(c)), (U(b), W(d)), (U(a), W(d))], col)

    def torno(s, m, perfil, lados=12, col=(1, 1, 1, 1), esc=1., suave=40, veta=None):
        """Revolución de un perfil [(radio, y)] alrededor de Y. Los quiebres mayores a `suave` grados quedan vivos. `veta` = (u, v) gira la textura para que la veta corra a lo largo del eje, desde ese punto."""
        P = np.array(perfil, float); T = np.diff(P, axis=0); L = np.hypot(T[:, 0], T[:, 1]); Nn = np.stack([T[:, 1], -T[:, 0]], 1)/np.maximum(L, 1e-9)[:, None]; acu = np.r_[0, np.cumsum(L)]
        A = np.arange(lados+1)/lados*2*np.pi; C, S = np.cos(A), np.sin(A); rm = P[:, 0].max()
        for i in range(len(T)):
            na = Nn[i].copy(); nb = Nn[i].copy()
            if i > 0 and Nn[i-1]@Nn[i] > math.cos(math.radians(suave)): na = Nn[i-1]*L[i-1]+Nn[i]*L[i]
            if i < len(T)-1 and Nn[i+1]@Nn[i] > math.cos(math.radians(suave)): nb = Nn[i+1]*L[i+1]+Nn[i]*L[i]
            na, nb = na/np.linalg.norm(na), nb/np.linalg.norm(nb); V, N, U = [], [], []
            for (r, y), n, u in ((P[i], na, acu[i]), (P[i+1], nb, acu[i+1])):
                V.append(np.stack([r*C, np.full_like(C, y), -r*S], 1)); N.append(np.stack([n[0]*C, np.full_like(C, n[1]), -n[0]*S], 1)); U.append(np.stack([A*rm/esc, np.full_like(A, u/esc)], 1) if veta is None else np.stack([np.full_like(A, veta[0]+u/esc), veta[1]+A*rm/esc], 1))
            k = lados+1; F = []
            for j in range(lados):
                f = [j, j+1, k+j+1, k+j]
                if P[i, 0] < 1e-6: f = [j, k+j+1, k+j]
                elif P[i+1, 0] < 1e-6: f = [j, j+1, k+j]
                F.append(f)
            s.malla(m.p(np.vstack(V)), m.d(np.vstack(N)), np.vstack(U), F, col)

    def tubo(s, pts, r, lados=8, col=(1, 1, 1, 1), esc=1., tapas=False):
        """Tubo que sigue una polilínea (coordenadas del mundo) con marcos sin torsión."""
        P = np.asarray(pts, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); a = np.array([0, 1, 0]) if abs(T[0, 1]) < .9 else np.array([1, 0, 0]); u = np.cross(T[0], a); u /= np.linalg.norm(u)
        A = np.arange(lados+1)/lados*2*np.pi; V, N, U = [], [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        for i, (p, t) in enumerate(zip(P, T)):
            u = u-t*(u@t); u /= np.linalg.norm(u); w = np.cross(t, u); n = np.outer(np.cos(A), u)+np.outer(np.sin(A), w); V.append(p+n*r); N.append(n); U.append(np.stack([A*r/esc, np.full_like(A, L[i]/esc)], 1))
        k = lados+1; F = [[i*k+j, i*k+j+1, (i+1)*k+j+1, (i+1)*k+j] for i in range(len(P)-1) for j in range(lados)]
        s.malla(np.vstack(V), np.vstack(N), np.vstack(U), F, col)
        if tapas:
            for i, g in ((0, -1), (-1, 1)):
                V2 = V[i][:-1] if g > 0 else V[i][:-1][::-1]; s.malla(V2, np.tile(T[i]*g, (lados, 1)), np.zeros((lados, 2)), [np.arange(lados)], col)

    def perno(s, m, r=.009, h=.007, col=(1, 1, 1, 1)): s.torno(m, [(r, 0), (r, h*.6), (r*.75, h), (0, h)], 6, col, suave=10)

def curva(pts, n=6):
    """Catmull-Rom por los puntos dados."""
    P = np.asarray(pts, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); o = []
    for i in range(1, len(Q)-2):
        for t in np.arange(n)/n: a, b, c, d = Q[i-1:i+3]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[P[-1]])
def codo(pts, r, n=5):
    """Polilínea con esquinas redondeadas de radio r."""
    P = np.asarray(pts, float); o = [P[0]]
    for i in range(1, len(P)-1):
        a, b = P[i-1]-P[i], P[i+1]-P[i]; la, lb = np.linalg.norm(a), np.linalg.norm(b); k = min(r, la*.49, lb*.49); p, q = P[i]+a/la*k, P[i]+b/lb*k
        for t in np.linspace(0, 1, n): o.append((1-t)**2*p+2*t*(1-t)*P[i]+t*t*q)
    return np.array(o+[P[-1]])
