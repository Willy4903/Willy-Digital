"""Pasillo sur de la Estación Bajamar con la geometría final. Mismas medidas que el nivel de cajas grises.
Salida: escena.npz con las mallas por material, luces.json para el horneado y el juego."""
import json, os, sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from taller import *
from comun import hexa, FUENTE, SAL
rng = np.random.default_rng(7); PI = math.pi
XW, XE, ZN, ZS, H = -17.85, 17.85, -8.85, -6.15, 3.0
VIGAS = [-15., -11.6, -7.5, -3.5, 2.4, 6.9, 11., 15.]
REJA = (-2.9, -.1, -7.9, -6.75)                        # hueco del techo: x0, x1, z0, z1
CANAL = (-6.62, -6.42)
LET, OBJ = json.load(open(f'{SAL}/letreros.json')), json.load(open(f'{SAL}/objetos.json'))
T = Taller(); luces = []
N_, S_, O_, E_ = (lambda x, y=0, d=0: Marco((x, y, ZN+d), 0)), (lambda x, y=0, d=0: Marco((x, y, ZS-d), PI)), (lambda z, y=0, d=0: Marco((XW+d, y, z), PI/2)), (lambda z, y=0, d=0: Marco((XE-d, y, z), -PI/2))
def tinte(h, k=2., a=1.): c = hexa(h)*k; return (*c, a)
BLANCO = (1, 1, 1, 1); PUERTA, MARCO, RIEL = tinte('5d6d70'), tinte('3b4648'), tinte('4a5552'); ROJO, AZUL, VERDE = tinte('8c2a22'), tinte('3f5f6e'), tinte('3c6a55'); OSC = tinte('23282a'); GALV = (1, 1, 1, 1)

# ---------- Muros, techo y piso ----------
k_seg = [0]
def tramo(m, a, b, y0=0., y1=H, z=0.):
    """Paño de muro entre a y b (local). Cada tramo toma otro sector de la textura, a veces en espejo."""
    if b-a < .02: return
    k_seg[0] += 1; u0 = (k_seg[0]*.37) % 1; g = -1 if k_seg[0] % 3 == 0 else 1
    T.pieza('pared', 'M'); T.panel(m, a, b, y0, y1, z, uv=(u0, y0/H, u0+g*(b-a)/6, y1/H))
def uv_pared(e, g, p, lim):
    if e == 1: return np.array([p[0]/6, .9+p[2]/3])
    return np.array([(p[0] if e == 2 else -g*p[2])/6+.31*lim[0][0], p[1]/H])
def muro(lado, a, b, vanos):
    u = a
    for c, w, h in sorted(vanos, key=lambda v: v[0]): tramo(lado, u, c-w/2); tramo(lado, c-w/2, c+w/2, h, H); u = c+w/2
    tramo(lado, u, b)
N0, S0 = N_(0), S_(0)
VN = [(-9, 1.6, 2.4), (-1.5, 2.7, 2.7), (6, 1.6, 2.4)]; VS = [(-14, 1.6, 2.4), (-6, 1.6, 2.4), (8, 1.6, 2.4)]
def corta(lado, a, b, vanos, cortes):
    """Divide el muro en las pilastras para que cada paño sea independiente."""
    c = [a]+[q for q in sorted(cortes) if a < q < b]+[b]
    for i in range(len(c)-1): muro(lado, c[i], c[i+1], [v for v in vanos if c[i] < v[0] < c[i+1]])
corta(N0, -15.15, 15.15, VN, [-11.6, -7.5, -3.5, 2.4, 11.]); corta(S0, -XE, -XW, [(-c, w, h) for c, w, h in VS], [-q for q in [-11.6, -7.5, -3.5, 2.4, 6.9, 11., 15.]])
for m in (O_(0), E_(0)): 
    a, b = (6.15, 9.25) if m.R[0, 2] > 0 else (-9.25, -6.15); tramo(m, a, b)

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
PIL_N, PIL_S = [-7.5, -3.5], [-11.6, -7.5, -3.5, 2.4, 6.9, 11., 15.]; COL = [-11.6, 2.4, 11.]
bn = [(c-w/2-.09, c+w/2+.09) for c, w, h in VN]+[(x-.15, x+.15) for x in PIL_N]+[(x-.25, x+.25) for x in COL]
bs = [(c-w/2-.09, c+w/2+.09) for c, w, h in VS]+[(x-.15, x+.15) for x in PIL_S]
for a, b in libres(-15.15, 15.15, bn): curbado(N0, a, b); 
for a, b in libres(XW, XE, bs): curbado(S0, -b, -a)
for a, b in libres(-14.6, 14.6, bn): 
    if b-a > .8: baranda(N0, a+.06, b-.06)
for a, b in libres(XW+.4, XE-1.2, bs): 
    if b-a > .8 and not (-4.9 < a < -3.3): baranda(S0, -b+.06, -a-.06)
for m, a, b in ((O_(0), 6.15, 8.85), (E_(0), -8.85, -6.15)): curbado(m, a, b)

for x in PIL_N: T.pieza('pared', 'M'); T.caja(N0, x-.15, x+.15, 0, H, 0, .07, .014, 'z- y- y+', uv=uv_pared); curbado(N0, x-.165, x+.165, .07)
for x in PIL_S: T.pieza('pared', 'M'); T.caja(S0, -x-.15, -x+.15, 0, H, 0, .07, .014, 'z- y- y+', uv=uv_pared); curbado(S0, -x-.165, -x+.165, .07)
def uv_fr(fila, L=.8, A=.2, eje=1):
    """Franja horizontal del atlas: se repite a lo largo y ocupa una fila de alto."""
    def f(e, g, p, lim): 
        lo, hi = lim; a, b = ((p[1], p[0]) if eje == 1 else (p[0], p[1])) if e != 1 else (p[0], p[2]); c = ({1: 0, 0: 1}[eje] if e != 1 else 2)
        t = np.clip((b-lo[c])/max(hi[c]-lo[c], 1e-6), .02, .98) if e != 0 or eje == 0 else np.clip((p[2]-lo[2])/max(hi[2]-lo[2], 1e-6), .02, .98); return np.array([a/L, (fila+t)/4])
    return f
for x in COL:
    T.pieza('pared', 'M'); T.caja(N0, x-.25, x+.25, 0, H, 0, .45, .02, 'z- y- y+', uv=uv_pared)
    T.pieza('techo', 'M', .7); T.caja(N0, x-.27, x+.27, 0, .12, 0, .47, .01, 'z- y-', tinte('4c4f4d', 1.), esc=3)
    T.pieza('franjas', 'V')
    for g in (-1, 1): 
        T.caja(N0, x+g*.253-.004, x+g*.253+.004, .13, 1.25, .38, .455, .002, '', uv=uv_fr(2, .42)); T.caja(N0, x+g*.215-.04, x+g*.215+.04, .13, 1.25, .449, .456, .002, 'z-', uv=uv_fr(2, .42))

xs = [XW]+VIGAS+[XE]
for x in VIGAS:
    T.pieza('techo', 'M'); T.caja(MUNDO, x-.15, x+.15, 2.78, H, ZN, ZS, .02, 'y+ z- z+', tinte('8d8f8c', 1.75), esc=3)
    if x in (-15., 15., 6.9):                               # ménsulas donde no hay pilastra
        T.pieza('metal', 'V')
        for m, sx in ((N0, 1), (S0, -1)):
            if m is S0 and x in PIL_S: continue
            T.caja(m, sx*x-.12, sx*x+.12, 2.74, 2.78, 0, .24, .004, 'z-', OSC, esc=2); T.caja(m, sx*x-.012, sx*x+.012, 2.52, 2.74, 0, .20, .003, 'z- y+', OSC, esc=2)
for i in range(len(xs)-1):
    a, b = xs[i]+(.15 if i else 0), xs[i+1]-(.15 if i < len(xs)-2 else 0); z0, z1 = ZN, ZS
    def losa(x0, x1, za, zb):
        T.pieza('techo', 'M', .75); R = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]).T; m = Marco((0, H, 0), m=[[1, 0, 0], [0, 0, -1], [0, 1, 0]]); T.panel(m, x0, x1, za, zb, 0, tinte('8d8f8c', 1.75), uv=(x0/3, za/3, x1/3, zb/3))
    if i == 4: x0, x1, za, zb = REJA; losa(a, x0, z0, z1); losa(x1, b, z0, z1); losa(x0, x1, z0, za); losa(x0, x1, zb, z1)
    else: losa(a, b, z0, z1)
for g in (-1, 1): x0, x1 = (XW, -15.15) if g < 0 else (15.15, XE); losa(x0, x1, -9.25, ZN)
SUELO = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
def piso(x0, x1, z0, z1, prio=1.):
    T.pieza('piso', 'M', prio); v = lambda z: (ZS-z)/2.7; T.panel(Marco((0, 0, 0), m=SUELO), x0, x1, -z1, -z0, 0, uv=(x0/5.4, v(z1), x1/5.4, v(z0)))
js = [XW]+VIGAS+[XE]
for i in range(len(js)-1):
    a, b = js[i]+.006*(i > 0), js[i+1]-.006*(i < len(js)-2)
    for z0, z1 in ((ZN, CANAL[0]), (CANAL[1], ZS)):
        n = max(1, round((b-a)/4.2)); 
        for q in range(n): piso(a+(b-a)*q/n, a+(b-a)*(q+1)/n, z0, z1)
T.pieza('techo', 'V')
for i in range(18): T.caja(MUNDO, XW+i*35.7/18, XW+(i+1)*35.7/18, -.03, -.008, ZN-1.0, ZS+.3, 0, 'x- x+ y- z- z+', tinte('1c1e1d', 1.), esc=3)     # fondo de juntas
for g in (-1, 1): x0, x1 = (XW, -15.15) if g < 0 else (15.15, XE); piso(x0, x1, -9.35, ZN)
piso(-2.85, -.15, -9.80, ZN)

# Canaleta con rejilla de fundición y marco de ángulo
for i in range(9):
    a, b = XW+i*35.7/9, XW+(i+1)*35.7/9; T.pieza('franjas', 'M', .8); T.panel(Marco((0, -.004, 0), m=SUELO), a+.003, b-.003, -CANAL[1]+.005, -CANAL[0]-.005, 0, uv=(a/.8, .005, b/.8, .245))
T.pieza('acero', 'V')
for z in CANAL: 
    for i in range(24): a = XW+i*35.7/24; T.caja(MUNDO, a, a+35.7/24, -.03, .002, z-.007, z+.007, .001, 'y- x- x+', tinte('5a5f60', 1.))

# ---------- Puertas ----------
def ACOST(m, p): return Marco(m.p(p), m=np.stack([m.R[:, 0], m.R[:, 2], -m.R[:, 1]], 1))      # Y local sale del muro
def cartel(m, n, x0, x1, y0, y1, z=.004, mat='letreros', col=BLANCO, clase='M', prio=1.):
    u = LET[n]; T.pieza(mat, clase, prio); T.panel(m, x0, x1, y0, y1, z, col, uv=u)
def placa(m, n, cx, cy, w, h, z=.0, esp=.012):              # letrero rígido con canto y cuatro tornillos
    T.pieza('metal', 'V'); T.caja(m, cx-w/2, cx+w/2, cy-h/2, cy+h/2, z, z+esp, .003, 'z- z+', OSC, esc=2); cartel(m, n, cx-w/2, cx+w/2, cy-h/2, cy+h/2, z+esp+.0006)
    T.pieza('acero', 'V')
    for a in (-1, 1):
        for b in (-1, 1): T.perno(ACOST(m, (cx+a*(w/2-.02), cy+b*(h/2-.02), z+esp)), .006, .003)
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
def cerradura(m, x, abierta=False):
    T.pieza('metal', 'V'); T.caja(m, x-.055, x+.055, 1.17, 1.35, 0, .036, .006, 'z-', OSC, esc=2)
    T.pieza('acero', 'V')
    for i in range(3):
        for j in range(3): T.caja(m, x-.034+i*.024, x-.016+i*.024, 1.195+j*.024, 1.213+j*.024, .036, .041, .002, 'z-', tinte('6f7576', 1.))
    T.pieza('emisivo', 'V'); T.caja(m, x-.034, x+.034, 1.295, 1.318, .036, .040, .002, 'z-', (.05, 2.2, .5, 1) if abierta else (3.2, .12, .06, 1))
def puerta(m, n, cod, w=1.6, h=2.4, col=PUERTA, ventana=True, lado=1, luz=None, letrero=True):
    marcop(m, w, h); hoja(m, -w/2+.012, w/2-.012, h-.01, -.115, col, (-.02-.21, -.02+.21) if ventana else None, lado, luz); cerradura(m, lado*(w/2+.20))
    cartel(m, cod, -w/2+.14, -w/2+.44, 2.06, 2.21, -.112)
    if letrero: placa(m, n, .20, 2.12, .80, .20, z=-.115)      # en la hoja y no sobre el marco: arriba lo tapan la bandeja y los tubos
puerta(N_(-9), 'vestuario', 'p01'); puerta(N_(6), 'guardia', 'p02', luz=(1.5, .95, .42)); puerta(S_(-14), 'almacen', 'p03', ventana=False); puerta(S_(8), 'taller', 'p04'); puerta(S_(-6), 'salida', 'p05', col=tinte('4f6f5c'), letrero=False)

# Cierres de los extremos: portón doble de acero en un muro retranqueado
for g in (-1, 1):
    cx = g*16.5; m = Marco((cx, 0, -9.25), 0); tramo(m, -1.35, -1.20); tramo(m, 1.20, 1.35); tramo(m, -1.20, 1.20, 2.5, H); marcop(m, 2.4, 2.5)
    for q in (-1, 1): hoja(m, *((-1.19, -.004) if q < 0 else (.004, 1.19)), 2.49, -.115, PUERTA, (-.75, -.45) if q < 0 else (.45, .75), -q)
    # Canto del muro del corredor transversal
    T.pieza('pared', 'M'); mm = Marco((g*15.15, 0, -9.05), g*PI/2); T.panel(mm, -.2, .2, 0, H, 0, uv=(.1, 0, .1+.4/6, 1))

# Cortina metálica del cruce, entreabierta: por abajo se escapa luz
z = -9.80; fr = N_(-1.5, 0, 0)
for g in (-1, 1): T.pieza('pared', 'M'); T.panel(Marco((-1.5+g*1.35, 0, -9.325), -g*PI/2), -.475, .475, 0, 2.7, 0, uv=(.2, 0, .2+.95/6, .9))
T.pieza('techo', 'M', .75); T.panel(Marco((0, 2.7, 0), m=[[1, 0, 0], [0, 0, -1], [0, 1, 0]]), -2.85, -.15, -9.80, ZN, 0, tinte('8d8f8c', 1.6), uv=(0, 0, .9, .32))
T.pieza('metal', 'M', .9); T.caja(N0, -2.85, -.15, 2.7, 2.86, .0, .012, .004, 'z-', MARCO, esc=2)
for g in (-1, 1): T.pieza('metal', 'M', .9); T.caja(Marco((-1.5, 0, z)), g*1.30-.05, g*1.30+.05, 0, 2.7, 0, .07, .006, 'z- y- y+', MARCO, esc=2)
T.pieza('metal', 'M', .9); T.caja(Marco((-1.5, 0, z)), -1.25, 1.25, 2.40, 2.70, 0, .22, .015, 'z- y+ x- x+', MARCO, esc=2)
P = 27; y0 = .17
for i in range(P):                                        # tablillas curvas
    a = y0+.075+i*(2.40-y0-.075)/P; b = y0+.075+(i+1)*(2.40-y0-.075)/P; T.pieza('metal', 'M', .8); T.caja(Marco((-1.5, 0, z)), -1.25, 1.25, a+.002, b-.002, 0, .020, .011, 'z- x- x+', tinte('7b8079'), esc=2)
T.pieza('metal', 'M', .8); T.caja(Marco((-1.5, 0, z)), -1.25, 1.25, y0, y0+.075, -.02, .035, .005, 'x- x+', OSC, esc=2)
cartel(Marco((-1.5, 0, z)), 'talasa', -.72, .72, 1.20, 1.70, .0215)
T.pieza('techo', 'M', .5); T.panel(Marco((0, 0, 0), m=SUELO), -2.85, -.15, 9.80, 10.6, 0, tinte('8d8f8c', 1.2), uv=(0, 0, .9, .26))
luces.append(dict(tipo='rect', c=[-1.5, .13, -10.45], u=[1.2, 0, 0], v=[0, .10, 0], L=[7.5, 4.6, 1.9], grupo=0))

# ---------- Reja del techo y ducto a la intemperie ----------
x0, x1, za, zb = REJA; alto = 1.35
for g, a, b, c in ((0, x0, x1, za), (PI, -x1, -x0, zb)): T.pieza('techo', 'M', .7); T.panel(Marco((0, H, c), g), a, b, 0, alto, 0, tinte('6d706d', 1.7), uv=(a/3, 0, b/3, alto/3))
for g, a, b, c in ((PI/2, -zb, -za, x0), (-PI/2, za, zb, x1)): T.pieza('techo', 'M', .7); T.panel(Marco((c, H, 0), g), a, b, 0, alto, 0, tinte('6d706d', 1.7), uv=(a/3, 0, b/3, alto/3))
T.pieza('acero', 'V'); ang = tinte('7a7f80', 1.)
for q in ((x0-.05, x1+.05, za-.05, za+.02), (x0-.05, x1+.05, zb-.02, zb+.05), (x0-.05, x0+.02, za, zb), (x1-.02, x1+.05, za, zb), (-1.53, -1.47, za, zb)): T.caja(MUNDO, q[0], q[1], 2.985, 3.03, q[2], q[3], .003, '', ang)
n = 31
for i in range(1, n):
    x = x0+(x1-x0)*i/n; T.caja(MUNDO, x-.0035, x+.0035, 3.0, 3.036, za, zb, .001, 'z- z+', ang)
for i in range(1, 6): z = za+(zb-za)*i/6; T.caja(MUNDO, x0, x1, 3.012, 3.024, z-.004, z+.004, .001, 'x- x+', ang)

# ---------- Luminarias ----------
def lampara(i, x, estado, z=-7.5, y=2.66, giro=0.):
    """Regleta industrial de dos tubos con reflector, colgada de dos varillas."""
    m = Marco((x, y, z), m=marco_eje((0, 0, 0), (-math.sin(giro), math.cos(giro), 0)).R if giro else np.eye(3)); L = .62; blanco = tinte('c9cbc4', 1.7)
    if giro: c, s = math.cos(giro), math.sin(giro); m = Marco((x, y, z), m=[[c, -s, 0], [s, c, 0], [0, 0, 1]])
    T.pieza('metal', 'V', grupo=0); T.caja(m, -L, L, 0, .05, -.032, .032, .006, '', blanco, esc=2)
    for g in (-1, 1):                                       # alas del reflector, dos caras
        for lado in (1, -1):
            a, b = np.array([0, .004, g*.030]), np.array([0, -.030, g*.108]); e = np.cross([1, 0, 0], b-a); e = e/np.linalg.norm(e); e = e*(1 if (e[1] < 0) == (lado > 0) else -1); k = 6; X = np.linspace(-L, L, k+1)
            for q in range(k):
                P = [np.array([X[q], *a[1:]]), np.array([X[q+1], *a[1:]]), np.array([X[q+1], *b[1:]]), np.array([X[q], *b[1:]])]; P = [p+e*.0008 for p in P]
                if np.dot(np.cross(P[1]-P[0], P[2]-P[0]), e) < 0: P = P[::-1]
                T.poli(m.p(P), m.d([e]*4), [(p[0]/2, p[2]/2) for p in P], blanco)
    tubos = [-.056, .056] if estado != 'rota' else [.056]
    for g in (-1, 1):
        for t in (-.056, .056): T.caja(m, g*(L-.012)-.012, g*(L-.012)+.012, -.045, .002, t-.012, t+.012, .003, '', blanco, esc=2)
    for t in tubos:
        c = Marco(m.p((-L+.02, -.026, t)), m=m.R@np.array([[0, 1, 0], [1, 0, 0], [0, 0, -1]], float))
        if estado in ('on', 'parpadeo'):
            T.pieza('emisivo', 'V', grupo={'on': 1, 'parpadeo': 2}[estado]); T.torno(c, [(.013, 0), (.013, 2*L-.04)], 10, (30, 36, 33, 1), suave=10)
            luces.append(dict(tipo='tubo', a=m.p((-L+.02, -.026, t)).tolist(), b=m.p((L-.02, -.026, t)).tolist(), r=.013, L=[62, 74, 66], grupo={'on': 0, 'parpadeo': 1}[estado], foco=i))
        else: T.pieza('metal', 'V'); T.torno(c, [(.013, 0), (.013, .05), (.013, 2*L-.09), (.013, 2*L-.04)], 10, tinte('8f918a', 1.6), suave=10)
    T.pieza('acero', 'V')
    for g in ((-1, 1) if estado != 'rota' else (1,)):
        p = m.p((g*(L-.12), .05, 0)); T.tubo(np.linspace(p, (p[0], H, z), 3), .004, 6); T.torno(Marco((p[0], H, z), m=[[1, 0, 0], [0, -1, 0], [0, 0, -1]]), [(.022, 0), (.022, .012), (0, .012)], 8)
    if estado != 'rota': T.pieza('caucho', 'V'); p = m.p((L-.04, .05, 0)); T.tubo(curva([p, p+[.05, .10, .01], (p[0]+.02, H-.04, z-.12), (p[0]+.05, H, z-.2)], 5), .0045, 5, tinte('2a2c2c', 1.))
    else:
        T.pieza('caucho', 'V'); p = m.p((-L+.03, .03, 0)); T.tubo(curva([p, p+[-.10, -.06, .02], p+[-.14, .15, .03], (p[0]-.05, H, z+.03)], 6), .0045, 5, tinte('2a2c2c', 1.)); T.tubo(curva([p, p+[-.02, -.08, .0], p+[.03, -.16, .01], p+[.02, -.21, .02]], 5), .003, 5, tinte('6b2a22', 1.))
FOCOS = [(-13.3, 'on'), (-9.5, 'on'), (-5.5, 'parpadeo'), (.95, 'rota'), (4.65, 'on'), (8.95, 'muerta'), (13., 'on')]
for i, (x, e) in enumerate(FOCOS): lampara(i, x, e, giro=.20 if e == 'rota' else 0., y=2.66 if e != 'rota' else 2.55)

_o = {}
def objeto(n, m, esc=1., mat='objetos', col=BLANCO, grupo=0):
    if n not in _o: _o[n] = np.load(f'{FUENTE}/mallas/{n}.npz', allow_pickle=True)
    d = _o[n]; mats = [str(x) for x in d['mats']]; T.pieza(mat, 'V', grupo=grupo)
    at = {'military_crate_m_01': 'old_military_crate'}; U = d['U'].copy(); M = np.repeat(d['M'], 3)
    vis = np.ones(len(d['T']), bool)
    for i, k in enumerate(mats):
        k = at.get(k, k); s = M == i
        if k in OBJ: a = OBJ[k]; U[s] = np.stack([a[0]+np.clip(U[s, 0], 0, 1)*a[2], a[1]+np.clip(U[s, 1], 0, 1)*a[3]], 1)
        else: vis &= ~(d['M'] == i)
    V, N = d['V']*esc, d['N']; T.malla(m.p(V), m.d(N), U, d['T'][vis], col); return d, mats
def farol(m, L=(13, 6.2, 1.9), grupo=0, col=(9, 4.3, 1.35, 1)):
    """Farol enrejado; el vidrio es emisivo."""
    d, mats = objeto('farol', m); T.pieza('emisivo', 'V', grupo=1); i = [k for k, x in enumerate(mats) if x.endswith('glass')][0]; f = d['T'][d['M'] == i]; T.malla(m.p(d['V']), m.d(d['N']), d['U'], f, col)
    luces.append(dict(tipo='rect', c=m.p((0, 0, .10)).tolist(), u=m.d((.055, 0, 0)).tolist(), v=m.d((0, .11, 0)).tolist(), L=list(L), grupo=grupo, volumen=1))
farol(S_(9.42, 2.02)); farol(N_(-10.5, 2.02)); farol(O_(-7.5, 2.18)); 

def baliza(m):                                             # baliza roja de alarma
    T.pieza('metal', 'V'); T.torno(ACOST(m, (0, 0, 0)), [(.062, 0), (.062, .03), (.050, .042), (.050, .05)], 14, OSC, 2); T.pieza('emisivo', 'V', grupo=3); T.torno(ACOST(m, (0, 0, .05)), [(.044, 0), (.044, .05), (.036, .075), (.018, .088), (0, .091)], 14, (6, .35, .18, 1), suave=60)
    T.pieza('acero', 'V')
    for k in range(4): a = k*PI/2+PI/4; T.tubo(curva([m.p((.052*math.cos(a), .052*math.sin(a), .045)), m.p((.056*math.cos(a), .056*math.sin(a), .10)), m.p((.030*math.cos(a), .030*math.sin(a), .148)), m.p((0, 0, .152))], 4), .0028, 5, tinte('5a5f60', 1.))
    luces.append(dict(tipo='rect', c=m.p((0, 0, .10)).tolist(), u=m.d((.05, 0, 0)).tolist(), v=m.d((0, .05, 0)).tolist(), L=[26, 26, 26], grupo=3, volumen=1))
baliza(N_(-4.15, 2.42)); baliza(S_(12.2, 2.42)); baliza(E_(-7.5, 2.62))

# Caja luminosa SALIDA, transversal al pasillo
m = Marco((-6., 2.44, -6.95)); T.pieza('metal', 'V'); T.caja(m, -.045, .045, -.125, .125, -.33, .33, .008, 'x- x+', OSC, esc=2); T.pieza('acero', 'V')
for g in (-1, 1): T.tubo([(-6., 2.56, -6.95+g*.24), (-6., H, -6.95+g*.24)], .005, 6)
for g in (-1, 1):
    mm = Marco((-6.+g*.046, 2.44, -6.95), g*PI/2); T.pieza('letreroLuz', 'V'); T.panel(mm, -.318, .318, -.113, .113, 0, (3.0, 3.0, 3.0, 1), uv=LET['salida'], nx=4, ny=2); luces.append(dict(tipo='rect', c=mm.p((0, 0, .004)).tolist(), u=mm.d((.318, 0, 0)).tolist(), v=(0, .113, 0), L=[.16, 1.75, .85], grupo=0))

# ---------- Tuberías, charola y cables ----------
def tuberia(pts, r, col, mat='metal', lados=14, paso=.7, bridas=(), esc=2):
    P = codo(pts, r*2.6, 6); Q = [P[0]]
    for a, b in zip(P[:-1], P[1:]):
        n = max(1, int(np.linalg.norm(b-a)/paso)); Q += [a+(b-a)*(i+1)/n for i in range(n)]
    T.pieza(mat, 'V'); T.tubo(Q, r, lados, col, esc)
    for x in bridas:
        p = np.array([x, pts[0][1], pts[0][2]]); T.pieza(mat, 'V'); m = marco_eje(p-np.array([.022, 0, 0]), (1, 0, 0)); R = r*1.62; T.torno(m, [(r, 0), (R, 0), (R, .020), (R*.985, .022), (R, .024), (R, .044), (r, .044)], 18, col, esc, suave=30)
        for k in range(6):
            a = k*PI/3; o = (r*1.32*math.cos(a), 0, r*1.32*math.sin(a)); T.perno(m.en((o[0], .044, o[2])), .010, .010, col); T.perno(Marco(m.p(o), m=m.R@np.diag([1, -1, -1.])), .010, .010, col)
PZ, PY = -6.42, 2.60
tuberia([(XW+.02, PY, PZ), (9.28, PY, PZ)], .08, AZUL, bridas=(-14.6, -10.2, -4.9, .7, 5.5)); tuberia([(9.72, PY, PZ), (17.2, PY, PZ), (17.2, 0, PZ)], .08, AZUL, bridas=(12.6, 15.7))
tuberia([(XW, 2.67, -6.655), (17.45, 2.67, -6.655), (17.45, 0, -6.655)], .042, ROJO, lados=12, bridas=(-12.4, -7., .1, 6.4, 13.6))
tuberia([(-7.02, 2.67, -6.655), (-7.02, 2.67, -6.21), (-7.02, 1.42, -6.21)], .024, ROJO, lados=10)
for j, (y, z, r) in enumerate([(2.71, -6.80, .013), (2.71, -6.84, .013), (2.71, -6.875, .010)]): tuberia([(XW, y, z), (XE, y, z)], r, tinte('9a9e9d', 1.), 'acero', 7, 1.2, esc=1)
# Válvula de volante en la tubería principal (el eje del objeto es Y)
d = np.load(f'{FUENTE}/mallas/valvula.npz', allow_pickle=True); v = d['V']; print('valvula', v.min(0), v.max(0))
VAL = dict(cx=-.271, cz=0., y0=v[:, 1].min(), y1=v[:, 1].max())
k = .44/(VAL['y1']-VAL['y0']); m = Marco((9.28, PY, PZ), m=np.stack([np.array([0, 1, 0]), np.array([1, 0, 0]), np.array([0, 0, -1])], 1).astype(float)); objeto('valvula', Marco(m.p(np.array([-VAL['cx'], -VAL['y0'], 0])*k), m=m.R), k)
def trapecio(x, z0, z1, y=2.50):                          # soporte colgante de perfil ranurado
    T.pieza('acero', 'V'); T.caja(MUNDO, x-.0205, x+.0205, y-.041, y, z0, z1, .003, '', tinte('8a8f90', 1.))
    for z in (z0+.03, z1-.03): T.tubo([(x, y-.05, z), (x, H, z)], .005, 6); T.torno(Marco((x, y-.041, z), m=[[1, 0, 0], [0, -1, 0], [0, 0, -1]]), [(.012, 0), (.012, .009), (0, .009)], 6, suave=10)
for x in np.arange(-16.8, 17, 2.4):
    if min(abs(x-v) for v in VIGAS) < .2: x += .35
    trapecio(x, -6.93, -6.28, 2.515)
ZC0, ZC1, YC = -8.36, -8.06, 2.52                          # charola portacables
for i in range(13):
    a, b = XW+i*35.7/13, XW+(i+1)*35.7/13; T.pieza('franjas', 'M', .6); T.panel(Marco((0, YC, 0), m=[[1, 0, 0], [0, 0, -1], [0, 1, 0]]), a+.004, b-.004, ZC0, ZC1, 0, uv=(a/.8, .255, b/.8, .495))
    T.pieza('acero', 'V')
    for z, g in ((ZC0, -1), (ZC1, 1)):
        for q in range(3): p, w = a+(b-a)*q/3+(.004 if q == 0 else 0), a+(b-a)*(q+1)/3-(.004 if q == 2 else 0); T.caja(MUNDO, p, w, YC, YC+.06, z-.0015, z+.0015, 0, 'y- x- x+', tinte('9a9f9f', 1.)); T.caja(MUNDO, p, w, YC+.06, YC+.063, z-(.012 if g > 0 else 0), z+(.012 if g < 0 else 0), 0, 'x- x+', tinte('9a9f9f', 1.))
for x in np.arange(-16.6, 17, 2.4):
    if min(abs(x-v) for v in VIGAS) < .2: x += .35
    trapecio(x, ZC0-.05, ZC1+.05, YC-.002)
T.pieza('caucho', 'V'); CC = ['1d1f20', '26292b', '1d1f20', '2b3d52', '1d1f20', '5a3a22', '232627', '1d1f20']
for j in range(8):
    r = [.011, .008, .014, .007, .010, .007, .012, .006][j]; z = ZC0+.03+j*.033; X = np.linspace(XW, XE, 75); w = np.cumsum(rng.normal(0, .006, 75)); w -= np.linspace(w[0], w[-1], 75); sube = .02*np.abs(np.sin(X*1.7+j)); T.tubo(np.stack([X, np.full(75, YC+.004+r)+sube*(j % 3 == 0), z+np.clip(w, -.03, .03)], 1), r, 6, tinte(CC[j], 1.))
# Cables que caen de la charola y retazos colgantes
def baja(x, z, y, d, col='1d1f20', r=.006): T.tubo(curva([(x-.25, YC+.03, z), (x-.05, YC+.055, z-.03), (x, YC-.08, d), (x, (YC+y)/2, d-.004), (x, y, d)], 6), r, 6, tinte(col, 1.))
T.pieza('caucho', 'V')
for x0, x1, h, z in ((-13.9, -12.3, .28, ZC1+.012), (3.2, 4.9, .34, ZC1+.015), (9.4, 10.6, .20, ZC1+.012), (-6.9, -5.8, .22, ZC1+.012)):
    t = np.linspace(0, 1, 18); T.tubo(np.stack([x0+(x1-x0)*t, YC+.06-h*4*t*(1-t), z+.01*np.sin(t*9)], 1), .0075, 6, tinte('1b1d1e', 1.)); T.tubo(np.stack([x0+.1+(x1-x0-.3)*t, YC+.06-h*.6*4*t*(1-t), z+.02+.008*np.cos(t*7)], 1), .005, 6, tinte('2b3d52', 1.))

# ---------- Objetos ----------
colis = []                                                 # cajas de choque: x0, x1, y0, y1, z0, z1, opaca
def choque(*c, opaca=True): colis.append([*map(float, c), opaca])
def caja_mil(x, y, z, giro, n='caja'):
    o = (-.5, 0, .003) if n == 'caja' else (.495, 0, -.18); m = Marco((x, y, z), giro); objeto(n, Marco(m.p((-o[0], 0, -o[2])), m=m.R))
caja_mil(-.80, 0, -6.42, .02); caja_mil(-.76, .30, -6.43, PI+.05); caja_mil(-.82, .60, -6.41, -.03); caja_mil(-.13, 0, -6.52, PI/2+.04); caja_mil(-.12, .30, -6.50, -PI/2-.03); caja_mil(-.72, .90, -6.44, .10)
choque(-1.25, .12, 0, 1.12, -6.86, -6.15)
objeto('barril', Marco((13.10, 0, -6.52), .4)); objeto('barril', Marco((13.76, 0, -6.50), 2.1), col=(1., .55, .42, 1)); objeto('jaba', Marco((13.12, .932, -6.52), .35)); choque(12.78, 14.10, 0, 1.15, -6.86, -6.15)
objeto('jaba', Marco((14.45, 0, -6.45), 1.35)); choque(14.2, 14.7, 0, .3, -6.75, -6.15, opaca=False)
objeto('gabinete', Marco((17.56, .10, -8.1), -PI/2)); objeto('gabinete', Marco((17.56, .10, -7.52), -PI/2)); T.pieza('techo', 'V'); T.caja(MUNDO, 17.3, XE, 0, .10, -8.42, -7.2, .012, 'x+ y-', tinte('6d706d', 1.6), esc=3); choque(17.3, 17.85, 0, 1.25, -8.42, -7.2)
objeto('tablero', N_(12.75, 1.55, .048)); placa(N_(13.35), 'placa', 0, 1.50, .30, .107); placa(N_(13.35), 'alta', 0, 1.80, .24, .32)
T.pieza('acero', 'V'); [T.tubo([(12.62+i*.05, 1.80, ZN+.02), (12.62+i*.05, YC-.02, ZN+.02), (12.62+i*.05, YC+.04, ZN+.30), (12.62+i*.05, YC+.04, ZC0)], .011, 7) for i in range(4)]
objeto('camara', Marco((3.0, 2.28, ZS-.002), PI-.55)); T.pieza('emisivo', 'V'); mm = Marco((3.0, 2.28, ZS-.002), PI-.55); T.torno(ACOST(mm, (.028, .07, .372)), [(.0035, 0), (.0035, .003), (0, .003)], 8, (5, .1, .05, 1)); placa(S_(3.55), 'camara', 0, 1.78, .40, .20)
objeto('extintor', Marco((-4.45, .62, ZS-.085), PI)); T.pieza('metal', 'V'); T.caja(S_(-4.45), -.05, .05, .98, 1.06, 0, .03, .003, 'z-', OSC, esc=2); T.caja(S_(-4.45), -.09, .09, .66, .68, 0, .16, .003, 'z-', OSC, esc=2); placa(S_(-4.45), 'extintor', 0, 1.62, .21, .294)
objeto('salvavidas', O_(-8.25, 1.52, .07), 1.); T.pieza('acero', 'V'); T.tubo(O_(-8.25, 1.52).p([(0, .34, 0), (0, .34, .13), (0, .37, .16)]), .008, 6)
objeto('aviso', Marco((-4.35, 0, -7.95), 1.15)); choque(-4.55, -4.15, 0, .6, -8.15, -7.75, opaca=False)
for x, m in ((-10.5, N_(-10.5, 2.36)), (9.42, S_(9.42, 2.36))): objeto('caja3', m.en((.166, -.30, 0)))
objeto('toma', N_(-13.6, 1.15).en((.29, -.10, 0))); objeto('caja4', N_(4.3, 1.9).en((.2, -.55, 0)))
T.pieza('caucho', 'V'); 
for x, y in ((-10.5, 2.46), (4.3, 2.02), (-13.6, 1.25)): baja(x, ZC0+.04, y, ZN+.012)

# ---------- Rótulos y estarcidos ----------
cartel(N0, 'nivel', -14.95, -13.30, 1.52, 1.88); cartel(N0, 'bajamar', 7.35, 10.6, 1.56, 2.114); cartel(E_(-6.72), 'sector', -.52, .52, 1.42, 2.265)
cartel(S0, 'bajamar', 8.0, 11.2, 1.56, 2.105); cartel(S0, 'logo', 7.62, 7.95+.0, 1.62, 1.95)
placa(S_(1.35), 'servidores', 0, 1.80, .80, .28); placa(N_(-12.95), 'mareas', 0, 1.42, .36, .514); placa(N_(-12.42), 'aviso', .02, 1.45, .30, .40); placa(N_(4.05+.25), 'ruido', .0, 1.52, .40, .20)
cartel(Marco((0, .0015, 0), m=SUELO), 'flecha', -11.2, -10.0, 7.15, 7.64); cartel(Marco((0, .0015, 0), m=SUELO), 'flecha', 5.0, 6.2, 7.15, 7.64); cartel(Marco((0, .0015, 0), m=SUELO), 'noobstruir', -1.9-.8, -1.9+1.6, 8.20, 8.74)
placa(S_(10.35), 'valvula', 0, 2.24, .34, .121)

# ---------- Salida ----------
def cierra():
    """Une las piezas por material y clase; arma tangentes y triángulos y reserva las islas del lightmap."""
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
        g = G.setdefault((p['mat'], p['clase'], p['grupo'] if p['mat'] == 'emisivo' else 0), dict(V=[], N=[], T=[], U=[], C=[], L=[], F=[], k=0)); L = np.zeros((len(V), 2))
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
                v = np.concatenate(fs); e = np.argmax(np.abs(nn)); r = np.cross([0, 1, 0], nn) if abs(nn[1]) < .7 else np.array([1., 0, 0]); r = r-nn*(r@nn); r /= np.linalg.norm(r); s = np.cross(nn, r); q = np.stack([V[v]@r, V[v]@s], 1); islas.append(dict(g=(p['mat'], p['clase'], 0), v=v+g['k'], q=q-q.min(0), t=np.ptp(q, axis=0), prio=p['prio']))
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

if __name__ == '__main__':
    G, islas = cierra(); dens, P = empaca(islas); print('densidad', round(dens, 1), 'texeles/m;', len(islas), 'islas')
    rect = np.zeros((len(islas), 5), int); usados = 0
    for i, s in enumerate(islas):
        x, y, w, h, g = P[i]; q = s['q']/np.maximum(s['t'], 1e-9); q = q[:, ::-1] if g else q; G[s['g']]['L'][s['v']] = np.stack([(x+.5+q[:, 0]*(w-1))/2048, (y+.5+q[:, 1]*(h-1))/2048], 1); rect[i] = (x, y, w, h, g); usados += w*h
    print('uso', round(usados/2048**2*100, 1), '%'); tot = 0; sal = {}
    for (m, c, g), d in sorted(G.items()):
        tot += len(d['F']); print(f"{m:11s} {c} {g} vert {len(d['V']):6d} tri {len(d['F']):6d}"); n = f'{m}|{c}|{g}'
        for k, v in d.items(): sal[f'{n}|{k}'] = v.astype(np.int32 if k == 'F' else np.float32)
    print('triángulos', tot, 'luces', len(luces)); np.savez(f'{FUENTE}/escena.npz', islas=rect, **sal)
    json.dump(dict(luces=luces, choques=colis, vigas=VIGAS, reja=REJA, focos=[[x, e] for x, e in FOCOS]), open(f'{FUENTE}/luces.json', 'w'))
