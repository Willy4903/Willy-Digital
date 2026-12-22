"""Piezas comunes de la estación: muros, pisos, puertas, luminarias, tuberías, rótulos y objetos. Cada bloque del nivel (pasillo.py, oficinas.py…)
las usa y termina con guarda(nombre), que deja escena_<nombre>.npz para el horno y luces_<nombre>.json para el juego."""
import json, os, sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from taller import *
from comun import hexa, FUENTE, SAL
PI = math.pi; H = 3.0
LET, OBJ = json.load(open(f'{SAL}/letreros.json')), json.load(open(f'{SAL}/objetos.json'))
LETB = json.load(open(f'{SAL}/letrerosB.json')) if os.path.exists(f'{SAL}/letrerosB.json') else {}
ATLAS = {k: ('objetos', a) for k, a in OBJ.items()}
for n in ('enseres', 'equipos'):
    if os.path.exists(f'{SAL}/{n}.json'): ATLAS.update({k: (n, a) for k, a in json.load(open(f'{SAL}/{n}.json')).items()})
T = Taller(); luces, colis, celdas = [], [], []                                           # luminarias, cajas de choque (x0, x1, y0, y1, z0, z1, opaca) y salas
rng = np.random.default_rng(7)
def tinte(h, k=2., a=1.): c = hexa(h)*k; return (*c, a)
BLANCO = (1, 1, 1, 1); PUERTA, MARCO, RIEL = tinte('5d6d70'), tinte('3b4648'), tinte('4a5552'); ROJO, AZUL, VERDE = tinte('8c2a22'), tinte('3f5f6e'), tinte('3c6a55'); OSC = tinte('23282a'); GALV = (1, 1, 1, 1)
SUELO = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]; CIELO = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]    # marcos tumbados: hacia arriba y hacia abajo

def choque(*c, opaca=True): colis.append([*map(float, c), opaca])
def ACOST(m, p): return Marco(m.p(p), m=np.stack([m.R[:, 0], m.R[:, 2], -m.R[:, 1]], 1))      # Y local sale del muro
def corrida(x0, z0, x1, z1, y=0.):
    """Marco para lo que corre a lo largo de una línea: X avanza, Y sube y Z queda a la derecha. Devuelve también el largo."""
    d = np.array([x1-x0, z1-z0], float); l = np.hypot(*d); return Marco((x0, y, z0), math.atan2(-d[1], d[0])), l

# ---------- Muros ----------
k_seg = [0]; capa = [None]
def tramo(m, a, b, y0=0., y1=H, z=0., mat='pared', col=BLANCO, esc=(6, 3), prio=1.):
    """Paño de muro entre a y b (local). Cada tramo toma otro sector de la textura, a veces en espejo."""
    if b-a < .02 or y1-y0 < .02: return
    if capa[0] and y0 < capa[0][0]-.01:                    # muro en dos materiales: el de abajo llega hasta la altura de la capa
        h, o = g = capa[0]; capa[0] = None; tramo(m, a, b, y0, min(y1, h), z, **{**dict(col=BLANCO, prio=prio), **o}); tramo(m, a, b, h, y1, z, mat, col, esc, prio); capa[0] = g; return
    k_seg[0] += 1; u0 = (k_seg[0]*.37) % 1; g = -1 if k_seg[0] % 3 == 0 else 1
    T.pieza(mat, 'M', prio); T.panel(m, a, b, y0, y1, z, col, uv=(u0, y0/esc[1], u0+g*(b-a)/esc[0], y1/esc[1]))
def uv_pared(e, g, p, lim):
    if e == 1: return np.array([p[0]/6, .9+p[2]/3])
    return np.array([(p[0] if e == 2 else -g*p[2])/6+.31*lim[0][0], p[1]/H])
def muro(lado, a, b, vanos, alto=H, **o):
    u = a
    for c, w, h in sorted(vanos, key=lambda v: v[0]): tramo(lado, u, c-w/2, 0, alto, **o); tramo(lado, c-w/2, c+w/2, h, alto, **o); u = c+w/2
    tramo(lado, u, b, 0, alto, **o)
def corta(lado, a, b, vanos, cortes, alto=H, **o):
    """Divide el muro en las pilastras para que cada paño sea independiente."""
    c = [a]+[q for q in sorted(cortes) if a < q < b]+[b]
    for i in range(len(c)-1): muro(lado, c[i], c[i+1], [v for v in vanos if c[i] < v[0] < c[i+1]], alto, **o)
def curbado(m, a, b, z=0.):                              # zócalo de concreto oscuro
    T.pieza('techo', 'M', .7); T.caja(m, a, b, 0, .10, z, z+.028, .008, 'z- y-', tinte('4c4f4d', 1.), esc=3)
def baranda(m, a, b):                                    # riel de protección contra carros
    T.pieza('metal', 'M', .8); T.caja(m, a, b, .84, .99, .035, .062, .006, 'z-', RIEL, esc=2)
    T.pieza('metal', 'V'); n = max(2, round((b-a)/1.15))
    for i in range(n):
        x = a+.12+(b-a-.24)*i/(n-1); T.caja(m, x-.03, x+.03, .86, .97, 0, .036, .003, 'z- z+', OSC, esc=2)
        for y in (.885, .945): T.perno(Marco(m.p((x, y, .062)), m=np.stack([m.R[:, 0], m.R[:, 2], -m.R[:, 1]], 1)), .010, .006, OSC)
def libres(a, b, bloqueos):
    o = []; u = a
    for c, d in sorted(bloqueos):
        if c > u: o.append((u, min(c, b)))
        u = max(u, d)
    if u < b: o.append((u, b))
    return [(p, q) for p, q in o if q-p > .25]
def uv_fr(fila, L=.8, A=.2, eje=1):
    """Franja horizontal del atlas: se repite a lo largo y ocupa una fila de alto."""
    def f(e, g, p, lim): 
        lo, hi = lim; a, b = ((p[1], p[0]) if eje == 1 else (p[0], p[1])) if e != 1 else (p[0], p[2]); c = ({1: 0, 0: 1}[eje] if e != 1 else 2)
        t = np.clip((b-lo[c])/max(hi[c]-lo[c], 1e-6), .02, .98) if e != 0 or eje == 0 else np.clip((p[2]-lo[2])/max(hi[2]-lo[2], 1e-6), .02, .98); return np.array([a/L, (fila+t)/4])
    return f

# ---------- Rótulos ----------
def rotulo(n): return ('letrerosB', LETB[n]) if n in LETB else ('letreros', LET[n])      # cada lámina de rótulos es un material
def cartel(m, n, x0, x1, y0, y1, z=.004, mat=None, col=BLANCO, clase='M', prio=1.):
    q, u = rotulo(n); T.pieza(mat or q, clase, prio); T.panel(m, x0, x1, y0, y1, z, col, uv=u)
def placa(m, n, cx, cy, w, h, z=.0, esp=.012):              # letrero rígido con canto y cuatro tornillos
    T.pieza('metal', 'V'); T.caja(m, cx-w/2, cx+w/2, cy-h/2, cy+h/2, z, z+esp, .003, 'z- z+', OSC, esc=2); cartel(m, n, cx-w/2, cx+w/2, cy-h/2, cy+h/2, z+esp+.0006)
    T.pieza('acero', 'V')
    for a in (-1, 1):
        for b in (-1, 1): T.perno(ACOST(m, (cx+a*(w/2-.02), cy+b*(h/2-.02), z+esp)), .006, .003)

# ---------- Puertas ----------
def hoja(m, x0, x1, h, z, col, ventana=None, manija=1, luz=None):
    """Hoja de acero: plancha, bastidor perimetral, travesaños, pernos, visor y tirador."""
    w = x1-x0; T.pieza('metal', 'M'); T.caja(m, x0, x1, .012, h, z-.05, z, .004, 'z- y+', col, esc=2)
    r = z+.016; b = .095
    T.pieza('metal', 'M', .9); [T.caja(m, a, c, .012, h, z, r, .005, 'z-', col, esc=2) for a, c in ((x0+.004, x0+b), (x1-b, x1-.004))]
    yv = [.012, h-.10]+([1.30, 1.86] if ventana else [1.42]); T.pieza('metal', 'M', .9)
    for y in yv: T.caja(m, x0+b, x1-b, y, y+.09, z, r, .005, 'z- x- x+', col, esc=2)
    T.pieza('metal', 'V')
    for x in (x0+.05, x1-.05):
        for i in range(8): T.perno(ACOST(m, (x, .10+(h-.2)*i/7, r)), .011, .008, col)
    for y in yv[1:]:
        for i in range(1, 5): T.perno(ACOST(m, (x0+b+(w-2*b)*i/5, y+.045, r)), .009, .007, col)
    T.pieza('franjas', 'V'); T.caja(m, x0+b+.01, x1-b-.01, .115, .335, z, z+.005, .001, 'z-', uv=uv_fr(2, .9, eje=0))
    if ventana:
        a, c = ventana; T.pieza('metal', 'V')
        for q in ((a-.03, a, 1.42, 1.84), (c, c+.03, 1.42, 1.84), (a-.03, c+.03, 1.40, 1.43), (a-.03, c+.03, 1.83, 1.86)): T.caja(m, *q, z, z+.02, .004, 'z-', OSC, esc=2)
        T.pieza('letreroLuz' if luz else 'vidrio', 'V'); T.panel(m, a, c, 1.43, 1.83, z+.006, (*(luz or (.02, .025, .03)), 1), uv=LET['visor'] if luz else (0, 0, 1, 1), nx=3, ny=3)
    mx = (x1-.20 if manija > 0 else x0+.20); T.pieza('acero', 'V'); P = [(mx, .98, z), (mx, .98, z+.055), (mx, 1.28, z+.055), (mx, 1.28, z)]; T.tubo(m.p(codo(P, .03, 4)), .011, 8, tinte('b9bdbd', 1.), 1.)
    for y in (.98, 1.28): T.torno(ACOST(m, (mx, y, z)), [(.024, 0), (.024, .006), (0, .006)], 10)
def marcop(m, w, h, fondo=.17, col=MARCO):
    e = .085
    for x0, x1 in ((-w/2-e, -w/2+.012), (w/2-.012, w/2+e)): T.pieza('metal', 'M', .9); T.caja(m, x0, x1, 0, h+e, -fondo, .020, .006, 'z- y-', col, esc=2)
    T.pieza('metal', 'M', .9); T.caja(m, -w/2, w/2, h-.012, h+e, -fondo, .020, .006, 'z- x- x+', col, esc=2)
    T.pieza('franjas', 'M', .8); T.panel(Marco(m.p((0, .006, 0)), m=m.R@np.array(SUELO, float)), -w/2, w/2, -.05, fondo, 0, uv=(0, .755, w/.55, .995))
    T.pieza('metal', 'V')
    for x in (-w/2-e/2, w/2+e/2):
        for i in range(5): T.perno(ACOST(m, (x, .25+(h-.3)*i/4, .020)), .010, .007, col)
def cerradura(m, x, abierta=False, testigo=True):
    """Teclado con testigo. El testigo de las puertas del nivel lo dibuja el juego (rojo o verde) y aquí se deja apagado."""
    T.pieza('metal', 'V'); T.caja(m, x-.055, x+.055, 1.17, 1.35, 0, .036, .006, 'z-', OSC, esc=2)
    T.pieza('acero', 'V')
    for i in range(3):
        for j in range(3): T.caja(m, x-.034+i*.024, x-.016+i*.024, 1.195+j*.024, 1.213+j*.024, .036, .041, .002, 'z-', tinte('6f7576', 1.))
    if testigo: T.pieza('emisivo', 'V'); T.caja(m, x-.034, x+.034, 1.295, 1.318, .036, .040, .002, 'z-', (.05, 2.2, .5, 1) if abierta else (3.2, .12, .06, 1))
testigos = []
def movil(id):
    """Lo que se modele dentro del bloque `with` pertenece a una pieza que el juego desplaza."""
    class C:
        def __enter__(s): s.a = T.movil; T.movil = id
        def __exit__(s, *_): T.movil = s.a
    return C()
def puerta(m, n, cod, w=1.6, h=2.4, col=PUERTA, ventana=True, lado=1, luz=None, letrero=True, id=None):
    """Con `id`, la hoja es una pieza móvil del juego; sin él, la puerta es decorado y no se abre."""
    marcop(m, w, h)
    with movil(id or ''):
        hoja(m, -w/2+.012, w/2-.012, h-.01, -.115, col, (-.02-.21, -.02+.21) if ventana else None, lado, luz)
    cerradura(m, lado*(w/2+.20), testigo=not id)
    if id: testigos.append(dict(id=id, c=m.p((lado*(w/2+.20), 1.3065, .0405)).tolist(), n=m.d((0, 0, 1)).tolist()))
    with movil(id or ''):
        if cod: cartel(m, cod, -w/2+.14, -w/2+.44, 2.06, 2.21, -.112)
        if letrero: placa(m, n, .20, 2.12, .80, .20, z=-.115)      # en la hoja y no sobre el marco: arriba lo tapan la bandeja y los tubos
def porton(m, w=2.4, h=2.5, col=PUERTA, id=None, muro_y=None):
    """Doble hoja de acero que se abre hacia los lados."""
    marcop(m, w, h)
    for q in (-1, 1):
        with movil(f'{id}{"<" if q < 0 else ">"}' if id else ''): hoja(m, *((-w/2+.01, -.004) if q < 0 else (.004, w/2-.01)), h-.01, -.115, col, (-w/2+.45, -.45) if q < 0 else (.45, w/2-.45), -q)

# ---------- Salas ----------
class Sala:
    """Caja interior de una sala. n, s, o, e son los marcos de sus cuatro muros vistos desde adentro; pos() pasa de coordenada del mundo a la del muro."""
    def __init__(s, id, x0, x1, z0, z1, alto=3.):
        s.id, s.x0, s.x1, s.z0, s.z1, s.alto = id, x0, x1, z0, z1, alto; T.celda = id
        s.n, s.s, s.o, s.e = Marco((0, 0, z0), 0), Marco((0, 0, z1), PI), Marco((x0, 0, 0), PI/2), Marco((x1, 0, 0), -PI/2)
    def pos(s, l, v): return v if l in 'ne' else -v
    def lim(s, l): return (s.x0, s.x1) if l == 'n' else (-s.x1, -s.x0) if l == 's' else (-s.z1, -s.z0) if l == 'o' else (s.z0, s.z1)
    def en(s, l, v, y=0., d=0.):
        """Marco sobre el muro l en la coordenada v del mundo, a la altura y y separado d hacia adentro."""
        m = getattr(s, l); return Marco(m.p((s.pos(l, v), y, d)), m=m.R)
    def muros(s, vanos={}, cortes={}, lados='nsoe', choca=True, esp=.30, bajo=None, **o):
        """Muros con vanos {lado: [(centro, ancho, alto)]} en coordenadas del mundo, y sus cajas de choque. bajo = (altura, opciones) reviste la parte inferior."""
        capa[0] = bajo
        for l in lados:
            V = [(s.pos(l, c), w, h) for c, w, h in vanos.get(l, [])]; a, b = s.lim(l); corta(getattr(s, l), a, b, V, [s.pos(l, c) for c in cortes.get(l, [])], s.alto, **o)
            if not choca: continue
            m = getattr(s, l); u = a-esp
            def caja(p, q, y0, y1):
                if q-p > .01 and y1-y0 > .01: A = np.array([m.p((p, y0, -esp)), m.p((q, y1, 0))]); lo, hi = A.min(0), A.max(0); choque(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2])
            for c, w, h in sorted(V): caja(u, c-w/2, 0, s.alto); caja(c-w/2, c+w/2, h, s.alto); u = c+w/2
            caja(u, b+esp, 0, s.alto)
        capa[0] = None
    def zocalos(s, vanos={}, lados='nsoe', riel=False, salvo={}):
        for l in lados:
            a, b = s.lim(l); q = [(s.pos(l, c)-w/2-.09, s.pos(l, c)+w/2+.09) for c, w, h in vanos.get(l, [])]+[tuple(sorted((s.pos(l, x), s.pos(l, y)))) for x, y in salvo.get(l, [])]
            for u, v in libres(a, b, q): 
                curbado(getattr(s, l), u, v)
                if riel and v-u > .9: baranda(getattr(s, l), u+.08, v-.08)
    def piso(s, mat='piso', esc=(5.4, 2.7), paso=4., col=BLANCO, giro=False, y=0., area=None, prio=1.):
        x0, x1, z0, z1 = area or (s.x0, s.x1, s.z0, s.z1); suelo(mat, x0, x1, z0, z1, esc, paso, col, giro, y, prio)
        if not area: choque(x0-.4, x1+.4, -.4, 0, z0-.4, z1+.4)
    def techo(s, vigas=(), eje='x', col=None, esc=3., mat='techo', huecos=(), prio=.75, viga=(.15, .22), choca=True):
        """Losa entre vigas. eje 'x': las vigas cruzan en z a la altura de cada x. huecos: rectángulos (x0, x1, z0, z1) sin losa."""
        col = col or tinte('8d8f8c', 1.75); a, b, c0, c1 = (s.x0, s.x1, s.z0, s.z1) if eje == 'x' else (s.z0, s.z1, s.x0, s.x1); w, h = viga
        for v in vigas:
            T.pieza('techo', 'M'); q = (v-w, v+w, s.alto-h, s.alto, c0, c1) if eje == 'x' else (c0, c1, s.alto-h, s.alto, v-w, v+w); T.caja(MUNDO, *q, .02, 'y+ z- z+' if eje == 'x' else 'y+ x- x+', col, esc=3)
        for p, q in zip([a]+[v+w for v in vigas], [v-w for v in vigas]+[b]):
            R = [(p, q, c0, c1)]
            for hx0, hx1, hz0, hz1 in huecos:
                h0, h1, g0, g1 = (hx0, hx1, hz0, hz1) if eje == 'x' else (hz0, hz1, hx0, hx1); N = []
                for r0, r1, t0, t1 in R:
                    if h1 <= r0 or h0 >= r1 or g1 <= t0 or g0 >= t1: N.append((r0, r1, t0, t1)); continue
                    i0, i1 = max(h0, r0), min(h1, r1); N += [r for r in ((r0, i0, t0, t1), (i1, r1, t0, t1), (i0, i1, t0, g0), (i0, i1, g1, t1)) if r[1]-r[0] > .01 and r[3]-r[2] > .01]
                R = N
            for r0, r1, t0, t1 in R: X = (r0, r1, t0, t1) if eje == 'x' else (t0, t1, r0, r1); T.pieza(mat, 'M', prio); T.panel(Marco((0, s.alto, 0), m=CIELO), *X, 0, col, uv=(X[0]/esc, X[2]/esc, X[1]/esc, X[3]/esc))
        if choca: choque(s.x0-.3, s.x1+.3, s.alto, s.alto+.4, s.z0-.3, s.z1+.3)
def suelo(mat, x0, x1, z0, z1, esc=(5.4, 2.7), paso=4., col=BLANCO, giro=False, y=0., prio=1.):
    """Piso en paños de hasta `paso` metros. `giro` orienta la textura a lo largo de z."""
    nx, nz = max(1, round((x1-x0)/paso)), max(1, round((z1-z0)/paso))
    for i in range(nx):
        for j in range(nz):
            a, b, c, d = x0+(x1-x0)*i/nx, x0+(x1-x0)*(i+1)/nx, z0+(z1-z0)*j/nz, z0+(z1-z0)*(j+1)/nz; T.pieza(mat, 'M', prio); P = [(a, y, d), (b, y, d), (b, y, c), (a, y, c)]
            T.poli(P, [(0, 1, 0)]*4, [((-p[2]/esc[0], p[0]/esc[1]) if giro else (p[0]/esc[0], -p[2]/esc[1])) for p in P], col)

# ---------- Luminarias, tuberías y cables ----------
def lampara(m, estado='on', alto=H, L=.62, luz=(62, 74, 66)):
    """Regleta industrial de dos tubos con reflector, colgada de dos varillas. m: centro, con X a lo largo de los tubos."""
    blanco = tinte('c9cbc4', 1.7); T.pieza('metal', 'V'); T.caja(m, -L, L, 0, .05, -.032, .032, .006, '', blanco, esc=2)
    for g in (-1, 1):                                       # alas del reflector, dos caras
        for lado in (1, -1):
            a, b = np.array([0, .004, g*.030]), np.array([0, -.030, g*.108]); e = np.cross([1, 0, 0], b-a); e = e/np.linalg.norm(e); e = e*(1 if (e[1] < 0) == (lado > 0) else -1); k = 6; X = np.linspace(-L, L, k+1)
            for q in range(k):
                P = [np.array([X[q], *a[1:]]), np.array([X[q+1], *a[1:]]), np.array([X[q+1], *b[1:]]), np.array([X[q], *b[1:]])]; P = [p+e*.0008 for p in P]
                if np.dot(np.cross(P[1]-P[0], P[2]-P[0]), e) < 0: P = P[::-1]
                T.poli(m.p(P), m.d([e]*4), [(p[0]/2, p[2]/2) for p in P], blanco)
        for t in (-.056, .056): T.caja(m, g*(L-.012)-.012, g*(L-.012)+.012, -.045, .002, t-.012, t+.012, .003, '', blanco, esc=2)
    for t in (-.056, .056):
        q = Marco(m.p((-L+.02, -.026, t)), m=m.R@np.array([[0, 1, 0], [1, 0, 0], [0, 0, -1]], float))
        if estado in ('on', 'parpadeo'):
            T.pieza('emisivo', 'V', grupo={'on': 1, 'parpadeo': 2}[estado]); T.torno(q, [(.013, 0), (.013, 2*L-.04)], 10, (*(np.array(luz)*.49), 1), suave=10)
            luces.append(dict(tipo='tubo', a=m.p((-L+.02, -.026, t)).tolist(), b=m.p((L-.02, -.026, t)).tolist(), r=.013, L=list(luz), grupo={'on': 0, 'parpadeo': 1}[estado]))
        else: T.pieza('metal', 'V'); T.torno(q, [(.013, 0), (.013, .05), (.013, 2*L-.09), (.013, 2*L-.04)], 10, tinte('8f918a', 1.6), suave=10)
    T.pieza('acero', 'V')
    for g in (-1, 1): p = m.p((g*(L-.12), .05, 0)); T.tubo(np.linspace(p, (p[0], alto, p[2]), 3), .004, 6); T.torno(Marco((p[0], alto, p[2]), m=[[1, 0, 0], [0, -1, 0], [0, 0, -1]]), [(.022, 0), (.022, .012), (0, .012)], 8)
    T.pieza('caucho', 'V'); p = m.p((L-.04, .05, 0)); d = m.d((0, 0, -1)); T.tubo(curva([p, p+[0, .10, 0]+m.d((.05, 0, .01)), np.array([p[0], alto-.04, p[2]])+d*.12, np.array([p[0], alto, p[2]])+d*.2], 5), .0045, 5, tinte('2a2c2c', 1.))
def tuberia(pts, r, col, mat='metal', lados=14, paso=.7, bridas=(), esc=2):
    """Tubo por una polilínea. bridas: distancias desde el inicio, sobre el primer tramo recto."""
    pts = np.asarray(pts, float); P = codo(pts, r*2.6, 6); Q = [P[0]]; e = (pts[1]-pts[0])/np.linalg.norm(pts[1]-pts[0])
    for a, b in zip(P[:-1], P[1:]): n = max(1, int(np.linalg.norm(b-a)/paso)); Q += [a+(b-a)*(i+1)/n for i in range(n)]
    T.pieza(mat, 'V'); T.tubo(Q, r, lados, col, esc)
    for x in bridas:
        p = pts[0]+e*x; T.pieza(mat, 'V'); m = marco_eje(p-e*.022, e); R = r*1.62; T.torno(m, [(r, 0), (R, 0), (R, .020), (R*.985, .022), (R, .024), (R, .044), (r, .044)], 18, col, esc, suave=30)
        for k in range(6): a = k*PI/3; o = (r*1.32*math.cos(a), 0, r*1.32*math.sin(a)); T.perno(m.en((o[0], .044, o[2])), .010, .010, col); T.perno(Marco(m.p(o), m=m.R@np.diag([1, -1, -1.])), .010, .010, col)
def soporte(p, q, y, alto=H):
    """Perfil ranurado colgado de dos varillas, entre p y q (x, z)."""
    m, l = corrida(*p, *q, y); T.pieza('acero', 'V'); T.caja(m, 0, l, -.041, 0, -.0205, .0205, .003, '', tinte('8a8f90', 1.))
    for u in (.03, l-.03): a = m.p((u, -.05, 0)); T.tubo([a, (a[0], alto, a[2])], .005, 6); T.torno(Marco(m.p((u, -.041, 0)), m=[[1, 0, 0], [0, -1, 0], [0, 0, -1]]), [(.012, 0), (.012, .009), (0, .009)], 6, suave=10)
def charola(p, q, y, ancho=.30, cables=8, sem=7, apoyos=2.4, alto=H, evita=(), fino=False):
    """Bandeja portacables ranurada de p a q (x, z), con sus cables y soportes. evita: distancias donde hay vigas."""
    m, L = corrida(*p, *q, y); n = max(1, round(L/2.7)); a2 = ancho/2; g = np.random.default_rng(sem)
    for i in range(n):
        a, b = L*i/n, L*(i+1)/n; T.pieza('franjas', 'M', .6); T.panel(m.en((0, 0, 0), m=CIELO), a+.004, b-.004, -a2, a2, 0, uv=(a/.8, .255, b/.8, .495)); T.pieza('acero', 'V')
        for z, s in ((-a2, -1), (a2, 1)):
            for k in range(3): u, w = a+(b-a)*k/3, a+(b-a)*(k+1)/3; T.caja(m, u, w, 0, .06, z-.0015, z+.0015, 0, 'y- x- x+', tinte('9a9f9f', 1.)); T.caja(m, u, w, .06, .063, z-(.012 if s > 0 else 0), z+(.012 if s < 0 else 0), 0, 'x- x+', tinte('9a9f9f', 1.))
    for u in np.arange(apoyos*.5, L, apoyos):
        if any(abs(u-v) < .2 for v in evita): u += .35
        c = m.p((u, 0, 0)); d = m.d((0, 0, 1)); soporte((c-d*(a2+.05))[[0, 2]], (c+d*(a2+.05))[[0, 2]], y-.002, alto)
    CC = ['1d1f20', '26292b', '1d1f20', '2b3d52', '1d1f20', '5a3a22', '232627', '1d1f20']; T.pieza('caucho', 'V'); k = max(8, int(L*(1.1 if fino else 2.1)))
    for j in range(cables): r = [.011, .008, .014, .007, .010, .007, .012, .006][j % 8]; X = np.linspace(0, L, k); w = np.cumsum(g.normal(0, .006, k)); w -= np.linspace(w[0], w[-1], k); s = .02*np.abs(np.sin(X*1.7+j)); T.tubo(m.p(np.stack([X, np.full(k, .004+r)+s*(j % 3 == 0), -a2+.03+j*(ancho-.06)/max(cables-1, 1)+np.clip(w, -.03, .03)], 1)), r, 5 if fino else 6, tinte(CC[j % 8], 1.))
def cuelga(p, q, h, r=.0075, col='1b1d1e', n=18):         # cable flojo entre dos puntos
    t = np.linspace(0, 1, n)[:, None]; P = np.asarray(p)*(1-t)+np.asarray(q)*t; P[:, 1] -= (h*4*t*(1-t))[:, 0]; T.pieza('caucho', 'V'); T.tubo(P, r, 6, tinte(col, 1.))
def bajante(m, y0, y1, r=.011, col=GALV, mat='acero'):     # tubo eléctrico pegado al muro
    T.pieza(mat, 'V'); T.tubo([m.p((0, y0, r+.006)), m.p((0, (y0+y1)/2, r+.006)), m.p((0, y1, r+.006))], r, 7, col)
    for y in np.arange(y0+.25, y1, .8): T.caja(m, -.024, .024, y-.008, y+.008, 0, r*2+.010, .002, 'z-', tinte('8a8f90', 1.))

# ---------- Objetos ----------
_o = {}; uno = lambda u: np.where((u >= 0) & (u <= 1), u, u-np.floor(u))
def objeto(n, m, esc=1., mat=None, col=BLANCO, grupo=0, solo=None):
    """Coloca un objeto de Poly Haven ya simplificado; su textura vive en uno de los atlas."""
    if n not in _o: _o[n] = np.load(f'{FUENTE}/mallas/{n}.npz', allow_pickle=True)
    d = _o[n]; mats = [str(x) for x in d['mats']]; at = {'military_crate_m_01': 'old_military_crate'}; U = d['U'].copy(); M = np.repeat(d['M'], 3); por = {}
    for i, k in enumerate(mats):
        k = at.get(k, k); s = M == i
        if k in ATLAS and (solo is None or k in solo): t, a = ATLAS[k]; U[s] = np.stack([a[0]+uno(U[s, 0])*a[2], a[1]+uno(U[s, 1])*a[3]], 1); por.setdefault(mat or t, []).append(i)
    V, N = d['V']*esc, d['N']
    for t, ids in por.items(): T.pieza(t, 'V', grupo=grupo); T.malla(m.p(V), m.d(N), U, d['T'][np.isin(d['M'], ids)], col)
    return d, mats
def farol(m, L=(13, 6.2, 1.9), grupo=0, col=(9, 4.3, 1.35, 1)):
    """Farol enrejado; el vidrio es emisivo."""
    d, mats = objeto('farol', m); T.pieza('emisivo', 'V', grupo=1); i = [k for k, x in enumerate(mats) if x.endswith('glass')][0]; f = d['T'][d['M'] == i]; T.malla(m.p(d['V']), m.d(d['N']), d['U'], f, col)
    luces.append(dict(tipo='rect', c=m.p((0, 0, .10)).tolist(), u=m.d((.055, 0, 0)).tolist(), v=m.d((0, .11, 0)).tolist(), L=list(L), grupo=grupo, volumen=1))
def colgada(x, z, alto=H, L=(46, 40, 29), esc=1., grupo=0):
    """Campana industrial colgada del techo, con el foco a la vista."""
    m = Marco((x, alto-.01, z)); d, _ = objeto('colgante', m, esc); y = float(d['V'][:, 1].min())*esc; T.pieza('emisivo', 'V', grupo=grupo+1); T.torno(m.en((0, y+.03*esc, 0)), [(0, -.012*esc), (.075*esc, .006*esc), (.125*esc, .05*esc)], 18, (9, 7.4, 5, 1), suave=60)
    luces.append(dict(tipo='rect', c=m.p((0, y-.02, 0)).tolist(), u=[.11*esc, 0, 0], v=[0, 0, .11*esc], n=[0, -1, 0], L=[q*4.2 for q in L], grupo=grupo))
def campana(x, z, y, L=(46, 40, 29), esc=1., prendida=True, techo=None, col=tinte('3f4d47', 1.7)):
    """Campana de nave alta: reflector de chapa con su cable. y: altura de la boca."""
    m = Marco((x, y, z)); T.pieza('metal', 'V'); P = [(.045, .46), (.070, .44), (.085, .30), (.11, .26), (.24, .10), (.275, 0)]; T.torno(m, [(r*esc, v*esc) for r, v in P[::-1]], 20, col, 2, suave=50); T.torno(m, [(r*esc-.004, v*esc) for r, v in P], 20, tinte('c9cbc4', 1.7), 2, suave=50); T.torno(m, [(.05*esc, .44*esc), (.05*esc, .56*esc), (0, .56*esc)], 12, col, 2)
    if techo: T.pieza('acero', 'V'); T.tubo([(x, y+.55*esc, z), (x, (y+techo)/2, z), (x, techo, z)], .012, 6)
    if prendida:                                              # la bombilla va hundida: la campana recorta el haz y deja un charco de luz en el piso
        T.pieza('emisivo', 'V', grupo=1); T.torno(m, [(0, .205*esc), (.055*esc, .215*esc), (.085*esc, .25*esc), (.07*esc, .30*esc)], 16, (26, 20, 12.5, 1), suave=60); luces.append(dict(tipo='rect', c=[x, y+.19*esc, z], u=[.085*esc, 0, 0], v=[0, 0, .085*esc], n=[0, -1, 0], L=[q*27 for q in L], grupo=0))
def baliza(m):                                             # baliza roja de alarma
    T.pieza('metal', 'V'); T.torno(ACOST(m, (0, 0, 0)), [(.062, 0), (.062, .03), (.050, .042), (.050, .05)], 14, OSC, 2); T.pieza('emisivo', 'V', grupo=3); T.torno(ACOST(m, (0, 0, .05)), [(.044, 0), (.044, .05), (.036, .075), (.018, .088), (0, .091)], 14, (6, .35, .18, 1), suave=60)
    T.pieza('acero', 'V')
    for k in range(4): a = k*PI/2+PI/4; T.tubo(curva([m.p((.052*math.cos(a), .052*math.sin(a), .045)), m.p((.056*math.cos(a), .056*math.sin(a), .10)), m.p((.030*math.cos(a), .030*math.sin(a), .148)), m.p((0, 0, .152))], 4), .0028, 5, tinte('5a5f60', 1.))
    luces.append(dict(tipo='rect', c=m.p((0, 0, .10)).tolist(), u=m.d((.05, 0, 0)).tolist(), v=m.d((0, .05, 0)).tolist(), L=[26, 26, 26], grupo=3, volumen=1))
def caja_mil(x, y, z, giro, n='caja'):
    o = (-.5, 0, .003) if n == 'caja' else (.495, 0, -.18); m = Marco((x, y, z), giro); objeto(n, Marco(m.p((-o[0], 0, -o[2])), m=m.R))

def pilastra(m, u, ancho=.30, fondo=.07, alto=H):
    T.pieza('pared', 'M'); T.caja(m, u-ancho/2, u+ancho/2, 0, alto, 0, fondo, .014, 'z- y- y+', uv=uv_pared); curbado(m, u-ancho/2-.015, u+ancho/2+.015, fondo)
def columna(m, u, ancho=.5, fondo=.45, alto=H, franja=True):
    """Columna adosada con franjas de peligro en las esquinas; también frena el paso."""
    T.pieza('pared', 'M'); T.caja(m, u-ancho/2, u+ancho/2, 0, alto, 0, fondo, .02, 'z- y- y+', uv=uv_pared); T.pieza('techo', 'M', .7); T.caja(m, u-ancho/2-.02, u+ancho/2+.02, 0, .12, 0, fondo+.02, .01, 'z- y-', tinte('4c4f4d', 1.), esc=3)
    if franja:
        T.pieza('franjas', 'V')
        for g in (-1, 1): T.caja(m, u+g*(ancho/2+.003)-.004, u+g*(ancho/2+.003)+.004, .13, 1.25, fondo-.07, fondo+.005, .002, '', uv=uv_fr(2, .42)); T.caja(m, u+g*(ancho/2-.035)-.04, u+g*(ancho/2-.035)+.04, .13, 1.25, fondo-.001, fondo+.006, .002, 'z-', uv=uv_fr(2, .42))
    P = np.array([m.p((u-ancho/2, 0, 0)), m.p((u+ancho/2, alto, fondo))]); lo, hi = P.min(0), P.max(0); choque(lo[0], hi[0], 0, alto, lo[2], hi[2])
camaras = []
def camara(m, id, giro=0., baja=.42):
    """Soporte de cámara en el muro. El cuerpo lo dibuja y mueve el juego; aquí quedan la base y el cable. giro: hacia dónde mira en reposo respecto del muro."""
    T.pieza('metal', 'V'); T.torno(ACOST(m, (0, 0, 0)), [(.055, 0), (.055, .012), (.030, .020), (.022, .14), (.030, .15), (0, .15)], 14, tinte('b9bdb8', 1.6), 2, suave=30); T.pieza('caucho', 'V'); T.tubo(curva([m.p((0, .05, .01)), m.p((.03, .14, .02)), m.p((.03, .5, .012))], 5), .006, 6, tinte('1b1d1e', 1.))
    camaras.append(dict(id=id, p=m.p((0, -.02, .20)).tolist(), rumbo=float(math.atan2(-m.R[0, 2], -m.R[2, 2])+giro), baja=baja))
paneles = []
def panel_alarma(m, y=1.42):
    """Pulsador de alarma con su sirena; el guardia corre hasta aquí y el jugador puede cortarla."""
    objeto('pulsador', m.en((0, y, .001)), 1.7); T.pieza('metal', 'V'); T.caja(m, -.11, .11, y+.20, y+.42, 0, .075, .010, 'z-', tinte('8c2a22', 1.8), esc=2); T.pieza('caucho', 'V')
    for i in range(5): T.caja(m, -.075, .075, y+.235+i*.034, y+.25+i*.034, .074, .079, .001, 'z-', tinte('101112', 1.))
    bajante(m.en((0, 0, 0)), y+.42, 2.50, .009); p = m.p((0, 0, .62)); paneles.append(dict(x=float(p[0]), z=float(p[2]), dir=float(math.atan2(m.R[0, 2], m.R[2, 2]))))
def poner(n, x, z, giro=0., y=0., esc=1., col=BLANCO, caja=None, opaca=True):
    """Objeto suelto sobre el piso; `caja` = (ancho, alto, fondo) agrega el choque, ya girado a la malla del mundo."""
    objeto(n, Marco((x, y, z), giro), esc, col=col)
    if caja: a, h, b = caja; c, s = abs(math.cos(giro)), abs(math.sin(giro)); u, v = (a*c+b*s)/2, (a*s+b*c)/2; choque(x-u, x+u, y, y+h, z-v, z+v, opaca=opaca)
def baldado(P, col, mat='metal', esc=2., uv=None):        # polígono plano de dos caras
    P = np.asarray(P, float); n = np.cross(P[1]-P[0], P[2]-P[0]); n /= np.linalg.norm(n); e = np.argmax(np.abs(n)); q = [i for i in range(3) if i != e]; U = uv or [(p[q[0]]/esc, p[q[1]]/esc) for p in P]
    T.pieza(mat, 'V'); T.poli(P+n*.0006, [n]*len(P), U, col); T.poli((P-n*.0006)[::-1], [-n]*len(P), U[::-1], col)

# ---------- Muebles ----------
CARTON, MADERA, PLAST = tinte('b08a5c', 2.3), tinte('7d5c3a', 1.5), tinte('2b2e2f', 1.6)
def bloque_choque(m, x0, x1, y0, y1, z0, z1, opaca=True):
    A = np.array([m.p((a, b, c)) for a in (x0, x1) for b in (y0, y1) for c in (z0, z1)]); lo, hi = A.min(0), A.max(0); choque(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], opaca=opaca)
def casilleros(m, n, num=1, w=.40, h=1.82, f=.48, col=None, abiertos=(), sem=1):
    """Fila de casilleros sobre el muro o de espaldas a otra fila. m: centro de la base, con Z hacia el frente. `abiertos` lista las puertas entornadas."""
    col = col or tinte('4f6a72', 1.7); L = n*w; a = -L/2; g = np.random.default_rng(sem); T.pieza('metal', 'M'); T.caja(m, a, a+L, .08, h, 0, f-.022, .004, 'z- y-', col, esc=2); T.pieza('techo', 'M', .6); T.caja(m, a+.01, a+L-.01, 0, .08, 0, f-.05, .003, 'z- y- y+', tinte('3a3d3c', 1.), esc=3)
    for i in range(n):
        x = a+i*w; q = m
        if i in abiertos:                                   # interior oscuro y puerta girada sobre su bisagra
            T.pieza('metal', 'V'); T.panel(m, x+.012, x+w-.012, .10, h-.02, f-.0215, tinte('14181a', 1.), uv=(0, 0, .2, .9)); an = -(.5+g.random()*1.1); q = m.en((x+.004, 0, f-.02), an); x = 0
        T.pieza('metal', 'M', .8); y0, y1 = (0, .02) if i in abiertos else (f-.021, f); T.caja(q, x+.005, x+w-.005, .095, h-.012, y0, y1, .004, '' if i in abiertos else 'z-', col, esc=2); T.pieza('caucho', 'V'); c = x+w/2
        for y in (h-.20, h-.17, h-.14, .20, .23, .26): T.caja(q, c-.085, c+.085, y, y+.011, y1-.001, y1+.0012, 0, 'z- x- x+ y- y+', tinte('0b0d0e', 1.))
        T.pieza('acero', 'V'); T.caja(q, x+w-.075, x+w-.050, .86, .98, y1, y1+.016, .004, 'z-', tinte('b5b9b8', 1.)); T.torno(ACOST(q, (x+w-.062, .80, y1)), [(.012, 0), (.012, .010), (0, .010)], 10, tinte('8f9493', 1.))
        k = (num+i-1) % 32+1; cartel(q, f'n{k}', c-.032, c+.032, h-.105, h-.041, y1+.0012, clase='V')
    bloque_choque(m, a, a+L, 0, h, 0, f)
def banco(m, L=1.6, h=.45, f=.34):
    """Banco de listones sobre patas de acero."""
    for i in range(3): T.pieza('techo', 'M', .9); z = -f/2+(f+.012)*i/3; T.caja(m, -L/2, L/2, h-.035, h, z, z+f/3-.012, .006, '', MADERA, esc=1.1)
    for x in (-L/2+.18, L/2-.18):
        T.pieza('acero', 'V'); T.tubo(m.p(codo([(x, 0, -f/2+.03), (x, h-.05, -f/2+.03), (x, h-.05, f/2-.03), (x, 0, f/2-.03)], .05, 5)), .015, 8, tinte('6a7071', 1.)); [T.torno(m.en((x, 0, z)), [(.03, 0), (.03, .006), (.016, .008)], 10, tinte('6a7071', 1.)) for z in (-f/2+.03, f/2-.03)]
    bloque_choque(m, -L/2, L/2, 0, h, -f/2, f/2, opaca=False)
def anaquel(m, n=1, w=.95, h=2.05, f=.46, niveles=5, sem=3, carga='cajas', atras=True):
    """Estantería de ángulo ranurado con cajas de archivo o archivadores. m: centro de la base, frente hacia +Z."""
    g = np.random.default_rng(sem); L = n*w; a = -L/2; gris = tinte('7f8a8c', 1.1)
    for i in range(n+1):
        for z in (.012, f-.012): T.pieza('metal', 'V'); x = a+i*w; T.caja(m, x-.019, x+.019, 0, h, z-.002, z+.002, 0, '', gris, esc=2); T.caja(m, x-.002, x+.002, 0, h, min(z, z+(.038 if z < .2 else -.038)), max(z, z+(.038 if z < .2 else -.038)), 0, '', gris, esc=2)
    for j in range(niveles):
        y = .10+(h-.16)*j/(niveles-1); T.pieza('metal', 'M', .7); T.caja(m, a+.004, a+L-.004, y-.03, y, .004, f-.004, .003, '', gris, esc=2)
        if j == niveles-1 and carga != 'todo': continue
        for i in range(n):
            x = a+i*w+.035; fin = a+(i+1)*w-.035
            while x < fin-.12:
                if g.random() < .10: x += .18+g.random()*.14; continue
                if carga == 'lomos' or (carga == 'todo' and g.random() < .4) or (carga == 'cajas' and g.random() < .30):
                    b = min(.30, fin-x); hb = .29; s = b/.30; u = LETB['lomos']; T.pieza('metal', 'V'); T.caja(m, x, x+b, y+.001, y+hb, .07, f-.10, .002, 'y- z+', tinte('2f3335', 1.3), esc=2); T.pieza('letrerosB', 'V'); T.panel(m, x, x+b, y+.001, y+hb, f-.0995, (.8, .8, .8, 1), uv=(u[0], u[1], u[0]+(u[2]-u[0])*s, u[3])); x += b+.006
                else:
                    b, hb, d = .30+g.random()*.06, .24+g.random()*.05, .30+g.random()*.05
                    if x+b > fin: break
                    t = .72+g.random()*.4; col = (CARTON[0]*t, CARTON[1]*t, CARTON[2]*t, 1); q = m.en((x+b/2, y+.001, f-.05-d/2-g.random()*.03), (g.random()-.5)*.12); T.pieza('techo', 'V'); T.caja(q, -b/2, b/2, 0, hb, -d/2, d/2, .004, 'y-', col, esc=.9); T.caja(q, -b/2-.005, b/2+.005, hb-.055, hb+.004, -d/2-.005, d/2+.005, .003, 'y-', (col[0]*1.12, col[1]*1.12, col[2]*1.12, 1), esc=.9)
                    T.pieza('caucho', 'V'); T.caja(q, -.045, .045, hb*.55, hb*.55+.028, d/2, d/2+.0012, 0, 'z- x- x+ y- y+', tinte('0c0a08', 1.)); cartel(q, f'et{g.integers(1, 5)}', -b*.36, b*.36, .035, .035+b*.72*.3, d/2+.0015, clase='V'); x += b+.015
    if atras: T.pieza('acero', 'V'); [T.tubo([m.p((a+i*w+.02, .2, .006)), m.p((a+(i+.5)*w, h/2, .006)), m.p((a+(i+1)*w-.02, h-.2, .006))], .004, 5, tinte('8a8f90', 1.)) for i in range(n)]
    bloque_choque(m, a, a+L, 0, h, 0, f)
def mesa(m, L=1.8, f=.75, h=.88, tapa=None, repisa=True, cajon=False):
    """Banco de trabajo: tablero, bastidor de tubo cuadrado y repisa baja. m: centro de la base."""
    gris = tinte('4d5a5e', 1.6); T.pieza('techo' if tapa is None else 'metal', 'M', 1.1); T.caja(m, -L/2, L/2, h-.045, h, -f/2, f/2, .006, '', tapa or MADERA, esc=1.3)
    for x in (-L/2+.05, L/2-.05):
        for z in (-f/2+.05, f/2-.05): T.pieza('metal', 'V'); T.caja(m, x-.025, x+.025, 0, h-.045, z-.025, z+.025, .004, 'y+', gris, esc=2)
    T.pieza('metal', 'V'); [T.caja(m, -L/2+.075, L/2-.075, h-.115, h-.045, z-.02, z+.02, .003, 'x- x+', gris, esc=2) for z in (-f/2+.05, f/2-.05)]
    if repisa: T.pieza('metal', 'M', .7); T.caja(m, -L/2+.03, L/2-.03, .20, .225, -f/2+.03, f/2-.03, .003, '', gris, esc=2)
    if cajon: T.pieza('metal', 'M'); T.caja(m, -.28, .28, h-.20, h-.05, -f/2+.08, f/2-.02, .004, 'y+', gris, esc=2); T.pieza('acero', 'V'); T.tubo(m.p(codo([(-.07, h-.12, f/2-.02), (-.07, h-.12, f/2+.02), (.07, h-.12, f/2+.02), (.07, h-.12, f/2-.02)], .015, 4)), .006, 7)
    bloque_choque(m, -L/2, L/2, 0, h, -f/2, f/2)
def pantalla(m, n, w=.46, h=.345, luz=1., marco=.028, fondo=.05, pie=True, grupo=0):
    """Monitor. m: centro de la imagen, Z hacia quien la mira. La imagen es luz propia y también alumbra la sala."""
    T.pieza('esmalte', 'V'); T.caja(m, -w/2-marco, w/2+marco, -h/2-marco, h/2+marco, -fondo, .012, .008, '', PLAST, esc=1); T.caja(m, -w*.32, w*.32, -h*.32, h*.32, -fondo-.05, -fondo, .01, 'z+', PLAST, esc=1)
    if pie: T.caja(m, -.03, .03, -h/2-.12, -h/2, -fondo-.03, -fondo+.005, .004, '', PLAST, esc=1); T.caja(m, -.13, .13, -h/2-.135, -h/2-.12, -fondo-.10, -fondo+.10, .005, '', PLAST, esc=1)
    q, u = rotulo(n); T.pieza('letreroLuzB', 'V'); T.panel(m, -w/2, w/2, -h/2, h/2, .0125, (luz, luz, luz, 1), uv=u, nx=2, ny=2)
def teclado(m, w=.42, f=.15):
    T.pieza('esmalte', 'V'); T.caja(m, -w/2, w/2, 0, .018, -f/2, f/2, .005, 'y-', PLAST, esc=1); T.pieza('caucho', 'V')
    for j in range(4):
        for i in range(12): T.caja(m, -w/2+.018+i*.0325, -w/2+.046+i*.0325, .018, .024, -f/2+.014+j*.032, -f/2+.040+j*.032, .003, 'y-', tinte('3c4042', 1.))
def paneluz(m, w, h, col, luz, grupo=0, marco=True):
    """Rectángulo que da luz: ventana, pantalla de lámpara. m: centro, Z hacia la sala."""
    T.pieza('emisivo', 'V', grupo=grupo+1); T.panel(m, -w/2, w/2, -h/2, h/2, 0, (*col, 1), nx=2, ny=2); luces.append(dict(tipo='rect', c=m.p((0, 0, .02)).tolist(), u=m.d((w/2, 0, 0)).tolist(), v=m.d((0, h/2, 0)).tolist(), L=list(luz), grupo=grupo))
def ventana(m, w=1.2, h=.6, luz=14., reja=True, col=(.10, .165, .26)):
    """Ventana alta de vidrio esmerilado: de noche apenas azulea y deja entrar la luz del cielo. m: centro del vano."""
    T.pieza('metal', 'M', .8); a, b = w/2, h/2
    for q in ((-a, a, -b, -b+.04), (-a, a, b-.04, b), (-a, -a+.04, -b+.04, b-.04), (a-.04, a, -b+.04, b-.04)): T.caja(m, *q, -.02, .05, .006, 'z-', MARCO, esc=2)
    T.pieza('emisivo', 'V', grupo=4); T.panel(m, -a+.04, a-.04, -b+.04, b-.04, .004, (*col, 1), nx=4, ny=2); T.pieza('acero', 'V')
    if reja: n = max(3, round(w/.14)); [T.tubo([m.p((x, -b+.03, .028)), m.p((x, 0, .028)), m.p((x, b-.03, .028))], .009, 6, tinte('4a4f50', 1.)) for x in np.linspace(-a+.18, a-.18, n-1)]; T.caja(m, -a+.03, a-.03, -.012, .012, .020, .034, .002, '', tinte('4a4f50', 1.))
    luces.append(dict(tipo='portal', c=m.p((0, 0, .03)).tolist(), u=m.d((a-.05, 0, 0)).tolist(), v=m.d((0, b-.05, 0)).tolist(), n=m.d((0, 0, 1)).tolist(), L=[luz, 0, 0], grupo=2))
def corcho(m, w, h, papeles):
    """Tablero de corcho con papeles: [(rótulo, x0, y0, ancho)], medidos desde el centro."""
    T.pieza('techo', 'V'); T.caja(m, -w/2, w/2, -h/2, h/2, 0, .022, .005, 'z-', tinte('8a6540', 1.3), esc=1.4)
    for n, x, y, a in papeles: u = rotulo(n)[1]; r = abs((u[3]-u[1])/(u[2]-u[0])); cartel(m, n, x, x+a, y, y+a*r, .0232, clase='V'); T.pieza('acero', 'V'); T.torno(ACOST(m, (x+a/2, y+a*r-.012, .0235)), [(.006, 0), (.006, .004), (0, .006)], 8, tinte('b03a2c', 1.5))

# ---------- Acero estructural, contenedores y muelle ----------
def viga(p, q, alto=.30, ancho=.18, col=OSC, clase='V', alma=.012, ala=.016, arriba=(0, 1, 0), prio=.7):
    """Perfil en I entre dos puntos. `arriba` orienta el alma."""
    p, q = np.array(p, float), np.array(q, float); d = q-p; L = np.linalg.norm(d); x = d/L; y = np.array(arriba, float); y -= x*(y@x); y /= np.linalg.norm(y); m = Marco(p, m=np.stack([x, y, np.cross(x, y)], 1))
    for r in ((0, L, -alto/2, -alto/2+ala, -ancho/2, ancho/2), (0, L, alto/2-ala, alto/2, -ancho/2, ancho/2), (0, L, -alto/2+ala, alto/2-ala, -alma/2, alma/2)): T.pieza('metal', clase, prio); T.caja(m, *r, .003, 'x- x+', col, esc=2)
    return m, L
def barra(p, q, r=.03, col=OSC, lados=4, mat='metal'): T.pieza(mat, 'V'); p, q = np.array(p, float), np.array(q, float); T.tubo([p, (p+q)/2, q], r, lados, col, 2)
def cercha(p, q, alto=1.1, n=12, col=OSC):
    """Celosía horizontal: cordones, montantes y diagonales. p y q son los extremos del cordón superior."""
    p, q = np.array(p, float), np.array(q, float); b = np.array([0, -alto, 0]); viga(p, q, .14, .14, col); viga(p+b, q+b, .12, .12, col); P = [p+(q-p)*i/n for i in range(n+1)]
    for i in range(n+1): barra(P[i], P[i]+b, .028, col)
    for i in range(n): barra(P[i] if i % 2 == 0 else P[i+1], (P[i+1] if i % 2 == 0 else P[i])+b, .026, col)
def baranda_tubo(p, q, y, h=1.05, col=tinte('b8962e', 1.7), paso=1.4, zoc=True):
    """Barandal de tubo con pasamanos, travesaño y rodapié, de p a q (x, z). Frena el paso sin tapar la vista."""
    m, L = corrida(*p, *q, y); n = max(1, round(L/paso)); T.pieza('metal', 'V')
    for i in range(n+1): x = L*i/n; T.tubo([m.p((x, 0, 0)), m.p((x, h/2, 0)), m.p((x, h-.02, 0))], .019, 7, col, 2)
    for v in (h, h*.52): T.tubo(m.p([(L*i/max(2, n*2), v, 0) for i in range(max(2, n*2)+1)]), .021 if v == h else .016, 8, col, 2)
    if zoc: T.caja(m, 0, L, .01, .11, -.004, .004, 0, '', col, esc=2)
    A = np.array([m.p((0, 0, -.04)), m.p((L, h, .04)), m.p((0, h, .04)), m.p((L, 0, -.04))]); lo, hi = A.min(0), A.max(0); choque(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], opaca=False)
def escalera(m, n, sube=.30, huella=.42, ancho=1.2, col=OSC, lados='id'):
    """Escalera recta de rejilla. m: arranque al pie, avanza hacia -Z local y sube."""
    for i in range(n): y = (i+1)*sube; z = -i*huella; T.pieza('franjas', 'M', .8); T.panel(m.en((0, y, 0), m=SUELO), -ancho/2, ancho/2, -z, -z+huella+.02, 0, tinte('9aa3a4', 1.), uv=(0, .255, ancho/.8, .495)); T.pieza('metal', 'V'); T.caja(m, -ancho/2, ancho/2, y-.045, y-.002, z-.012, z+.004, .003, '', col, esc=2); T.caja(m, -ancho/2, ancho/2, y-.03, y-.004, z-huella-.02, z-huella, 0, 'z+', col, esc=2)
    for g in (-1, 1):
        a, b = m.p((g*(ancho/2+.02), sube*.5-.1, .1)), m.p((g*(ancho/2+.02), n*sube-.12, -(n-1)*huella-.35)); viga(a, b, .22, .06, col)
        if ('i' if g < 0 else 'd') in lados:
            c = tinte('b8962e', 1.7); T.pieza('metal', 'V'); h = lambda i, v: m.p((g*(ancho/2+.02), (i+1)*sube+v, -i*huella-.1))
            for i in range(3, n, 3): T.tubo([h(i, -.1), h(i, .5), h(i, 1.0)], .018, 7, c, 2)
            T.tubo([h(0, -.1), h(0, .45), h(0, .84), h(.02, .92), h(.09, .975), h(.22, 1.0)]+[h(i, 1.0) for i in np.linspace(1, n-1, 7)], .020, 9, c, 2)      # el primer poste y el pasamanos son un solo tubo doblado
            T.tubo([h(i, .55) for i in np.linspace(0, n-1, 7)], .016, 8, c, 2)
    A = [m.p((x, y, z)) for x in (-ancho/2, ancho/2) for y, z in ((0, 0), (0, -huella))]
    for i in range(n): P = np.array([m.p((x, 0, z)) for x in (-ancho/2, ancho/2) for z in (-i*huella+.001, -(i+1)*huella-.02)]); lo, hi = P.min(0), P.max(0); choque(lo[0], hi[0], m.o[1]+(i+1)*sube-.12, m.o[1]+(i+1)*sube, lo[2], hi[2])
    for g in (-1, 1): P = np.array([m.p((g*(ancho/2+x), 0, z)) for x in (.0, .05) for z in (0, -n*huella)]); lo, hi = P.min(0), P.max(0); choque(lo[0], hi[0], m.o[1], m.o[1]+n*sube+1.0, lo[2], hi[2], opaca=False)
def contenedor(m, col, L=6.06, W=2.44, h=2.59, rot=('contenedor', 'talasa2'), puertas=1, abierta=False, y=0.):
    """Contenedor marítimo de 20 pies. m: centro de la base, X a lo largo; las puertas quedan en +X."""
    a, b, c = L/2, W/2, .14; m = m.en((0, y, 0)); osc = (col[0]*.72, col[1]*.72, col[2]*.72, 1)
    for g in (-1, 1):
        q = m.en((0, 0, g*(b-.045)), 0 if g > 0 else PI); T.pieza('corrugado', 'M'); T.panel(q, -a+c, a-c, c, h-c, 0, col, uv=(0, .004, (L-2*c)/5.82, .496))
        for r in ((-a, a, 0, c), (-a, a, h-c, h)): T.pieza('metal', 'M', .7); T.caja(q, *r, -.06, .045, .008, 'z-', osc, esc=2)
        for s in (-1, 1): T.pieza('metal', 'M', .7); T.caja(q, min(s*a, s*(a-c)), max(s*a, s*(a-c)), c, h-c, -.06, .045, .008, 'z- y- y+', osc, esc=2)
        if rot[0]: cartel(q, rot[0], a-1.55, a-.35, h-.85, h-.85+.55, .006)
        if rot[1]: cartel(q, rot[1], -a+.6, -a+2.75, 1.0, 1.0+.59, .006)
    q = m.en((-a+.05, 0, 0), -PI/2); T.pieza('corrugado', 'M'); T.panel(q, -b+c, b-c, c, h-c, 0, col, uv=(.1, .004, .1+(W-2*c)/5.82, .496)); q = m.en((a-.05, 0, 0), PI/2)
    for o in ((m.en((-a+.05, 0, 0), -PI/2)), q):
        for r in ((-b, b, 0, c), (-b, b, h-c, h)): T.pieza('metal', 'M', .7); T.caja(o, *r, -.04, .05, .008, 'z- x- x+', osc, esc=2)
        for s in (-1, 1): T.pieza('metal', 'V'); T.caja(o, min(s*b, s*(b-.10)), max(s*b, s*(b-.10)), c, h-c, -.04, .05, .006, 'z- y- y+', osc, esc=2)
    for s in (-1, 1):                                        # hojas con sus barras de cierre
        x0, x1 = (-b+.11, -.006) if s < 0 else (.006, b-.11); o = q
        if abierta and s > 0: o = q.en((b-.11, 0, .02), -2.2); x0, x1 = -(b-.117), 0
        T.pieza('metal', 'M', .9); T.caja(o, x0, x1, c+.01, h-c-.01, -.03, .02, .006, '' if abierta and s > 0 else 'z-', col, esc=2); T.pieza('acero', 'V'); w = x1-x0
        for f in (.28, .74):
            u = x0+w*f; T.tubo([o.p((u, c+.04, .048)), o.p((u, h/2, .048)), o.p((u, h-c-.04, .048))], .016, 7, tinte('a9afae', 1.1)); [T.caja(o, u-.035, u+.035, v-.03, v+.03, .018, .062, .004, 'z-', tinte('8f9695', 1.1)) for v in (c+.10, h*.36, h*.66, h-c-.10)]; T.caja(o, u-.012, u+.20*(1 if s < 0 else -1) if s < 0 else u+.012, 1.06, 1.10, .055, .075, .004, '', tinte('8f9695', 1.1)) if s < 0 else T.caja(o, u-.20, u+.012, 1.06, 1.10, .055, .075, .004, '', tinte('8f9695', 1.1))
    if abierta: T.pieza('techo', 'M', .5); T.panel(m.en((0, c+.01, 0), m=SUELO), -a+.1, a-.05, -b+.1, b-.1, 0, MADERA, uv=(0, 0, 4, 1.6)); [(T.pieza('corrugado', 'M', .5), T.panel(m.en((0, 0, g*(b-.06)), PI if g > 0 else 0), -a+c, a-.06, c, h-c, 0, col, uv=(0, .004, 1, .496))) for g in (-1, 1)]; T.pieza('corrugado', 'M', .5); T.panel(m.en((-a+.07, 0, 0), PI/2), -b+c, b-c, c, h-c, 0, col, uv=(0, .004, .38, .496)); T.pieza('techo', 'M', .5); T.panel(m.en((0, h-c, 0), m=CIELO), -a+.1, a-.05, -b+.1, b-.1, 0, osc, uv=(0, 0, 2, .8))
    T.pieza('corrugado', 'M', .5); T.panel(m.en((0, h-.02, 0), m=SUELO), -a+.05, a-.05, -b+.05, b-.05, 0, col, uv=(0, .004, 1, .47)); T.pieza('acero', 'V')
    for x in (-a, a):
        for z in (-b, b):
            for v in (0, h-.12): T.caja(m, x-(.17 if x > 0 else -.004), x+(.004 if x > 0 else .17), v-.003, v+.123, z-(.155 if z > 0 else -.004), z+(.004 if z > 0 else .155), .006, '', tinte('6d7473', 1.1))
    if abierta:
        for r in ((-a, a, 0, h, b-.10, b), (-a, a, 0, h, -b, -b+.10), (-a, -a+.1, 0, h, -b, b), (-a, a, h-.1, h, -b, b)): bloque_choque(m, *r)
        P = np.array([q.en((b-.11, 0, .02), -2.2).p((x, 0, z)) for x in (0, -(b-.117)) for z in (0, .03)]); choque(P[:, 0].min(), P[:, 0].max(), m.o[1], m.o[1]+h, P[:, 2].min(), P[:, 2].max())
    else: bloque_choque(m, -a, a, 0, h, -b, b)
def bolardo(x, z, y=0.):
    T.pieza('metal', 'V'); T.torno(Marco((x, y, z)), [(.24, 0), (.24, .03), (.15, .05), (.13, .30), (.15, .34), (.21, .37), (.21, .43), (.16, .47), (0, .48)], 18, tinte('2f3436', 1.7), 2, suave=35); [T.perno(Marco((x+.20*math.cos(k*PI/3), y+.03, z+.20*math.sin(k*PI/3))), .017, .014, OSC) for k in range(6)]; choque(x-.2, x+.2, y, y+.48, z-.2, z+.2, opaca=False)
def soga(P, r=.018, col='8a7a58', n=6): T.pieza('caucho', 'V'); T.tubo(curva(P, n), r, 6, tinte(col, 1.))
def lancha(m, col=tinte('dfe3e1', 1.7), franja=tinte('a83a24', 1.8), cabina=True, id=None):
    """Lancha de práctico de 8,6 m. m: centro a la altura del agua, la proa apunta a -Z. El casco se genera por cuadernas."""
    n, k = 26, 13; L = 8.6
    def cuaderna(t):                                         # t: 0 popa, 1 proa. Devuelve el perfil de la quilla a la borda
        b = 1.38*(1-max(0, (t-.45)/.55)**2.3)*(.90+.10*min(1, t/.25)); f = -.62+.55*max(0, (t-.62)/.38)**2; y1 = .86+.42*max(0, (t-.3)/.7)**2; co = -.12+.30*max(0, (t-.5)/.5)**1.6; bc = b*(.86-.30*max(0, (t-.5)/.5)); P = []
        for s in np.linspace(0, 1, k):
            if s < .5: q = s/.5; P.append((bc*q, f+(co-f)*q**1.25))
            else: q = (s-.5)/.5; P.append((bc+(b-bc)*q**.7, co+(y1-co)*q))
        return np.array(P)
    X = [cuaderna(i/n) for i in range(n+1)]; Z = [L/2-L*(i/n) for i in range(n+1)]
    for g in (-1, 1):
        V = np.array([[(g*x, y, Z[i]-(max(0, i/n-.8)/.2)*.35*max(0, y)/1.28) for x, y in X[i]] for i in range(n+1)]); du, dv = np.gradient(V, axis=0), np.gradient(V, axis=1); N = np.cross(dv, du); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); N *= np.where((N*np.stack([V[..., 0], V[..., 1]-1.1, V[..., 2]*0], 2)).sum(2, keepdims=True) < 0, -1, 1); U = np.stack([V[..., 2], V[..., 1]], 2)
        for i0, i1, c in ((0, 7, tinte('5a2219', 1.7)), (7, 8, franja), (8, k-1, col)):
            T.pieza('esmalte', 'V'); T.malla(m.p(V[:, i0:i1+1].reshape(-1, 3)), m.d(N[:, i0:i1+1].reshape(-1, 3)), U[:, i0:i1+1].reshape(-1, 2), [f if g < 0 else f[::-1] for i in range(n) for j in range(i1-i0) for f in [[i*(i1-i0+1)+j, (i+1)*(i1-i0+1)+j, (i+1)*(i1-i0+1)+j+1, i*(i1-i0+1)+j+1]]], c)
        T.pieza('caucho', 'V'); T.tubo(m.p([V[i, -1]+[g*.03, -.04, 0] for i in range(n+1)]), .065, 8, tinte('16191a', 1.2))
    p = X[0]; T.pieza('esmalte', 'V'); T.poli(m.p([(x, y, L/2) for x, y in p]+[(-x, y, L/2) for x, y in p[::-1][:-1]]), m.d([(0, 0, 1)]*(2*k-1)), [(x, y) for x, y in p]+[(-x, y) for x, y in p[::-1][:-1]], col)
    for i in range(n):                                       # cubierta con antideslizante; su borde sigue el ancho del casco a esa altura, menor que en la borda
        a, b = X[i][-1], X[i+1][-1]; ya, yb = (.38 if Z[i] > -.8 else a[1]-.05), (.38 if Z[i+1] > -.8 else b[1]-.05); T.pieza('techo', 'V'); wa, wb = (float(np.interp(h, p[:, 1], p[:, 0])) for h, p in ((ya, X[i]), (yb, X[i+1]))); W = lambda q, s: s*max((wa if q is a else wb)-.16, .02); [T.poli(m.p([(W(a, s0), ya, Z[i]), (W(a, s1), ya, Z[i]), (W(b, s1), yb, Z[i+1]-.02), (W(b, s0), yb, Z[i+1]-.02)]), m.d([(0, 1, 0)]*4), [(W(a, s0), Z[i]), (W(a, s1), Z[i]), (W(b, s1), Z[i+1]), (W(b, s0), Z[i+1])], tinte('6f7b7c', 1.7)) for s0, s1 in ((-1, 0), (0, 1))]; [T.poli(m.p([(W(a, s), ya, Z[i]), (s*max(wa-.025, .03), ya, Z[i]), (s*max(wb-(.025 if abs(yb-ya) < .3 else .14), .03), yb, Z[i+1]-.02), (W(b, s), yb, Z[i+1]-.02)]), m.d([(0, 1, 0)]*4), [(0, Z[i]), (.1, Z[i]), (.1, Z[i+1]), (0, Z[i+1])], tinte('6f7b7c', 1.7)) for s in (-1, 1)]
        if Z[i] > -.8: T.pieza('esmalte', 'V'); [T.poli(m.p([(g*(float(np.interp(.38, X[i][:, 1], X[i][:, 0]))-.04), .38, Z[i]), (g*(float(np.interp(.38, X[i+1][:, 1], X[i+1][:, 0]))-.04), .38, Z[i+1]), (g*(b[0]-.04), b[1], Z[i+1]), (g*(a[0]-.04), a[1], Z[i])][::g]), m.d([(-g, 0, 0)]*4), [(Z[i], .3), (Z[i+1], .3), (Z[i+1], 1), (Z[i], 1)][::g], col) for g in (-1, 1)]
    T.pieza('esmalte', 'V'); T.caja(m, -1.2, 1.2, .38, .86, L/2-.10, L/2-.02, .01, 'y-', col, esc=1)
    if cabina:
        c = col; T.caja(m, -.92, .92, .38, 1.05, -.95, 1.15, .03, 'y-', c, esc=1); T.caja(m, -1.0, 1.0, 2.05, 2.15, -1.05, 1.35, .03, '', c, esc=1)
        for x, z in ((-.89, -.92), (.89, -.92), (-.89, 1.12), (.89, 1.12), (-.89, .1), (.89, .1), (0, -.92)): T.caja(m, x-.03, x+.03, 1.05, 2.06, z-.03, z+.03, .006, '', c, esc=1)
        T.pieza('vidrio', 'V')
        for g in (-1, 1): T.panel(m.en((g*.90, 1.55, .1), g*PI/2), -1.0, 1.0, -.5, .5, 0, (.012, .018, .022, 1), nx=4, ny=2)
        T.panel(m.en((0, 1.55, -.94), PI), -.87, .87, -.5, .5, 0, (.012, .018, .022, 1), nx=4, ny=2); T.pieza('esmalte', 'V'); T.caja(m, -.8, .8, .9, 1.16, -.85, -.45, .02, '', tinte('2b3236', 1.8), esc=1); T.pieza('acero', 'V'); q = m.en((-.35, 1.22, -.38), m=[[1, 0, 0], [0, .8, .6], [0, -.6, .8]]); A = np.linspace(0, 2*PI, 19); T.tubo(q.p(np.stack([.19*np.cos(A), .19*np.sin(A), 0*A], 1)), .012, 6, tinte('1b1e1f', 1.2)); [T.tubo([q.p((0, 0, 0)), q.p((.09*math.cos(w), .09*math.sin(w), 0)), q.p((.19*math.cos(w), .19*math.sin(w), 0))], .008, 5) for w in (.5, 2.6, 4.7)]
        T.tubo([m.p((0, 2.15, .6)), m.p((0, 2.8, .65)), m.p((0, 3.3, .7))], .035, 9, tinte('c9cfcd', 1.2)); T.pieza('esmalte', 'V'); T.caja(m, -.5, .5, 2.86, 2.95, .58, .74, .02, '', col, esc=1); T.torno(m.en((.62, 2.15, -.7)), [(.10, 0), (.10, .05), (.07, .12), (0, .14)], 14, tinte('2b3236', 1.8), 1); T.pieza('emisivo', 'V', grupo=1); T.torno(m.en((0, 3.3, .7)), [(.035, 0), (.035, .06), (0, .08)], 10, (4, 4, 3.6, 1)); T.torno(m.en((-.95, 2.15, -.5)), [(.03, 0), (.03, .05), (0, .06)], 8, (4, .15, .08, 1)); T.torno(m.en((.95, 2.15, -.5)), [(.03, 0), (.03, .05), (0, .06)], 8, (.1, 3.2, .7, 1))
        for g in (-1, 1): q = m.en((g*1.395, .50, 1.9), g*PI/2); cartel(q, 'talasa2', -.95, .95, -.10, .422, .02, clase='V')
    for x in (-.42, .42):                                    # motores fuera de borda
        q = m.en((x, 0, L/2+.12)); T.pieza('esmalte', 'V'); T.caja(q, -.17, .17, .72, 1.28, -.10, .48, .06, '', tinte('22282b', 1.9), esc=1); T.caja(q, -.09, .09, -.45, .74, .04, .26, .03, '', tinte('22282b', 1.9), esc=1); T.caja(q, -.12, .12, .55, .76, -.22, .10, .02, '', tinte('6d7473', 1.6), esc=1)
    T.pieza('acero', 'V'); INX = tinte('c4c9c8', 1.2)
    for g in (-1, 1): R = [np.array([g*(X[i][-1][0]-.10), X[i][-1][1]+.42, Z[i]-.1]) for i in range(16, n-1, 2)]; T.tubo(m.p(curva(R, 4)), .016, 7, INX); [T.tubo([m.p(r-[0, .42, 0]), m.p(r-[0, .2, 0]), m.p(r)], .013, 6, INX) for r in R[::1]]
    for g in (-1, 1):
        for z in (-1.6, 1.4): q = m.en((g*1.47, .55, z)); T.pieza('caucho', 'V'); T.torno(q.en((0, -.55, 0)), [(0, 0), (.08, .04), (.12, .12), (.12, .48), (.08, .56), (0, .60)], 12, tinte('c9d0d0', 1.5), suave=60); T.tubo([q.p((0, .04, 0)), q.p((-g*.02, .22, 0)), q.p((-g*.07, .40, 0))], .008, 5, tinte('8a7a58', 1.))

# ---------- Salida ----------
def cierra():
    """Une las piezas por material, clase, sala y parte móvil; arma tangentes y triángulos y reserva las islas del lightmap."""
    G = {}; islas = []
    for p in T.piezas:
        if not p['v']: continue
        V, N, U, C = (np.concatenate(p[k]) for k in ('v', 'n', 'uv', 'c')); F = []; fi = []
        for i, f in enumerate(p['f']):
            for j in range(1, len(f)-1): F.append((f[0], f[j], f[j+1])); fi.append(i)
        F = np.array(F); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; ok = np.linalg.norm(np.cross(b-a, c-a), axis=1) > 1e-10; F = F[ok]; a, b, c = a[ok], b[ok], c[ok]
        nz = np.cross(b-a, c-a); gi = (nz*(N[F].sum(1))).sum(1) < 0; F[gi] = F[gi][:, [0, 2, 1]]; a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
        if p['clase'] == 'V':
            k = np.round(np.c_[V*2e4, N*200, U*8192, C*512]).astype(np.int64); _, pr, iv = np.unique(k, axis=0, return_index=True, return_inverse=True); V, N, U, C = V[pr], N[pr], U[pr], C[pr]; F = iv.ravel()[F]
        # Tangentes a partir de los UV
        ua, ub, uc = U[F[:, 0]], U[F[:, 1]], U[F[:, 2]]; d1, d2 = ub-ua, uc-ua; det = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det); t = ((b-a)*d2[:, 1:]-(c-a)*d1[:, 1:])/det[:, None]; bt = ((c-a)*d1[:, :1]-(b-a)*d2[:, :1])/det[:, None]
        area = np.linalg.norm(np.cross(b-a, c-a), axis=1)[:, None]; t = t/np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)*area; bt = bt/np.maximum(np.linalg.norm(bt, axis=1, keepdims=True), 1e-9)*area
        TT, BB = np.zeros_like(V), np.zeros_like(V)
        for k in range(3): np.add.at(TT, F[:, k], t); np.add.at(BB, F[:, k], bt)
        TT -= N*(TT*N).sum(1, keepdims=True); l = np.linalg.norm(TT, axis=1, keepdims=True); alt = np.cross(N, np.where(np.abs(N[:, 1:2]) < .9, [[0, 1, 0]], [[1, 0, 0]])); TT = np.where(l > 1e-9, TT/np.maximum(l, 1e-9), alt/np.linalg.norm(alt, axis=1, keepdims=True)); w = np.where((np.cross(N, TT)*BB).sum(1) < 0, -1., 1.)
        llave_g = (p['mat'], p['clase'], p['grupo'] if p['mat'] == 'emisivo' else 0, p['celda'], p['movil']); g = G.setdefault(llave_g, dict(V=[], N=[], T=[], U=[], C=[], L=[], F=[], k=0)); L = np.zeros((len(V), 2))
        if p['clase'] == 'M':
            # Isla por cara: se agrupa por normal dominante del polígono y conectividad de posición
            idx = {}
            for i, f in enumerate(p['f']):
                n = np.cross(V[f[1]]-V[f[0]], V[f[2]]-V[f[0]]); n /= max(np.linalg.norm(n), 1e-12); 
                if n@N[f].sum(0) < 0: n = -n
                q = N[f]; fijo = np.ptp(q, axis=0).max() < 1e-6
                idx.setdefault('caras', []).append((i, f, q[0] if fijo else None, n))
            caras = [x for x in idx['caras'] if x[2] is not None]; otros = [x for x in idx['caras'] if x[2] is None]; mias = [[x[1]] for x in caras]
            llave = lambda q: tuple(np.round(q*1e4).astype(int)); pos = [set(llave(V[j]) for j in x[1]) for x in caras]
            for i, f, _, n in otros:                    # cada chaflán va con la cara con la que comparte más vértices y normal
                best = max(range(len(caras)), key=lambda k: (sum((llave(V[j]) in pos[k]) and np.allclose(N[j], caras[k][2], atol=1e-4) for j in f), caras[k][2]@n)); mias[best].append(f)
            for (i, f0, nn, _), fs in zip(caras, mias):
                v = np.concatenate(fs); e = np.argmax(np.abs(nn)); r = np.cross([0, 1, 0], nn) if abs(nn[1]) < .7 else np.array([1., 0, 0]); r = r-nn*(r@nn); r /= np.linalg.norm(r); s = np.cross(nn, r); q = np.stack([V[v]@r, V[v]@s], 1); islas.append(dict(g=llave_g, v=v+g['k'], q=q-q.min(0), t=np.ptp(q, axis=0), prio=p['prio']))
        for k, x in zip('VNTUCL', (V, N, np.c_[TT, w], U, C, L)): g[k].append(x)
        g['F'].append(F+g['k']); g['k'] += len(V)
    return {k: {q: (np.concatenate(v[q])) for q in 'VNTUCLF'} for k, v in G.items()}, islas

def empaca(islas, W=2048, Hh=2048, borde=2):
    """Coloca las islas rectangulares alineadas a la grilla de texeles; el centro del primer y del último texel cae en el borde exacto."""
    def prueba(d):
        R = []
        for i, s in enumerate(islas):
            w, h = [max(2, int(math.ceil(x*d*s['prio'])))+1 for x in s['t']]; gira = h > w; R.append((h, w, i, 1) if gira else (w, h, i, 0))
        R.sort(key=lambda r: (-r[1], -r[0])); lib = [(0, 0, W, Hh)]; P = {}
        # Estantes por altura con huecos guillotina
        for w, h, i, g in R:
            w2, h2 = w+2*borde, h+2*borde; m = None
            for k, (x, y, a, b) in enumerate(lib):
                if w2 <= a and h2 <= b and (m is None or (b-h2, a-w2) < m[0]): m = ((b-h2, a-w2), k, x, y, a, b)
            if m is None: return None
            _, k, x, y, a, b = m; lib.pop(k); P[i] = (x+borde, y+borde, w, h, g)
            if a-w2 > 3: lib.append((x+w2, y, a-w2, h2))
            if b-h2 > 3: lib.append((x, y+h2, a, b-h2))
        return P
    a, b, r = 20., 140., None
    for _ in range(9):
        m = (a+b)/2; p = prueba(m)
        if p: a, r = m, p
        else: b = m
    return a, r

def guarda(nombre, **datos):
    """Empaqueta el lightmap y escribe la escena. `datos` pasa al juego: salas, portales, rejas, charcos…"""
    for q in datos.get('salas', []):             # las mallas de sondas se guardan siempre como listas de coordenadas
        m = q['malla']; q['malla'] = {e: m[e] if e in m else [round(m[e+'0']+m.get('d'+e, 1)*i, 3) for i in range(m['n'+e])] for e in 'xyz'}
    G, islas = cierra(); dens, P = empaca(islas); print(nombre, 'densidad', round(dens, 1), 'texeles/m;', len(islas), 'islas'); rect = np.zeros((len(islas), 5), int); usados = 0
    for i, s in enumerate(islas):
        x, y, w, h, g = P[i]; q = s['q']/np.maximum(s['t'], 1e-9); q = q[:, ::-1] if g else q; G[s['g']]['L'][s['v']] = np.stack([(x+.5+q[:, 0]*(w-1))/2048, (y+.5+q[:, 1]*(h-1))/2048], 1); rect[i] = (x, y, w, h, g); usados += w*h
    tot = 0; sal = {}; por = {}
    for k, d in sorted(G.items()):
        tot += len(d['F']); por[k[0]] = por.get(k[0], 0)+len(d['F']); n = '|'.join(map(str, k))
        for q, v in d.items(): sal[f'{n}|{q}'] = v.astype(np.int32 if q == 'F' else np.float32)
    print('uso', round(usados/2048**2*100, 1), '%; triángulos', tot, por, '; luces', len(luces)); np.savez(f'{FUENTE}/escena_{nombre}.npz', islas=rect, **sal)
    json.dump(dict(luces=luces, choques=colis, testigos=testigos, camaras=camaras, paneles=paneles, **datos), open(f'{FUENTE}/luces_{nombre}.json', 'w'))
