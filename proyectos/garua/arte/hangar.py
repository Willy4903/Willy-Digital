"""Hangar con dársena interior. Uso: python3 hangar.py (deja escena_hangar.npz y luces_hangar.json)"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
X0, X1, Z0, Z1, ALTO = 2.15, 33.85, -61.85, -28.15, 10.0; DX, DZ = 24.5, -42.0          # la dársena ocupa la esquina noreste
G = Sala('hangar', X0, X1, Z0, Z1, ALTO); ACERO, CHAPA, MURO = tinte('46565a', 1.7), tinte('7f9397', 1.55), tinte('a3a59d', 1.9); AMAR = tinte('b8962e', 1.7)
VG = {'o': [(-40, 2.0, 2.4)], 'n': [(29, 8.0, 6.0)]}; EJES = [-31.0, -36.4, -41.8, -47.2, -52.6, -58.0]

# ---------- Casco: zócalo de concreto, chapa y pórticos ----------
def pared_nave(l, vanos=[]):
    m = getattr(G, l); a, b = G.lim(l); V = [(G.pos(l, c), w, h) for c, w, h in vanos]
    muro(m, a, b, [(c, w, 2.4) for c, w, h in V], 2.4, mat='concreto', esc=(3, 3), col=MURO, prio=.75); T.pieza('concreto', 'M', .5); T.caja(m, a, b, 2.4, 2.52, 0, .05, .012, 'z-', tinte('5d6260', 1.4), esc=3); n = max(1, round((b-a)/6.0)); X = np.linspace(a, b, n+1)
    for u, v in zip(X[:-1], X[1:]):
        for y0, y1 in ((2.52, 6.0), (6.0, ALTO)):
            R = [(u, v)]
            for c, w, h in V:
                if h > y0+.1: R = [r for p, q in R for r in ((p, min(q, c-w/2)), (max(p, c+w/2), q)) if r[1]-r[0] > .05]
            for p, q in R: T.pieza('corrugado', 'M', .5); T.panel(m, p, q, y0, y1, 0, CHAPA, uv=(p/6, .504+(y0 % 3)/6.2, q/6, .504+(y0 % 3)/6.2+min(y1-y0, 2.95)/6.2))
    e = a-.3
    def caja(p, q, y0, y1): A = np.array([m.p((p, y0, -.3)), m.p((q, y1, 0))]); lo, hi = A.min(0), A.max(0); choque(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]) if q-p > .01 else None
    for c, w, h in sorted(V): caja(e, c-w/2, -2, ALTO); caja(c-w/2, c+w/2, h, ALTO); e = c+w/2
    caja(e, b+.3, -2, ALTO)
for l in 'nsoe': pared_nave(l, VG.get(l, []))
for u, v in libres(*G.lim('o'), [(G.pos('o', -40)-1.1, G.pos('o', -40)+1.1)]): curbado(G.o, u, v)
curbado(G.s, *G.lim('s')); puerta(G.en('o', -40), 'servidoresP', 'p13', w=2.0, id='hangar', lado=-1, col=tinte('41565f'))
for i, z in enumerate(EJES):                                # pórticos: columnas en I y celosía de lado a lado
    for x, s in ((X0+.18, 1), (X1-.18, -1)):
        if x > 20 and z < DZ: viga((x, -.2, z), (x, ALTO-.1, z), .30, .20, ACERO, arriba=(1, 0, 0))
        else: viga((x, 0, z), (x, ALTO-.1, z), .30, .20, ACERO, arriba=(1, 0, 0)); T.pieza('metal', 'V'); T.caja(MUNDO, x-.22, x+.22, 0, .025, z-.2, z+.2, .003, 'y-', ACERO, esc=2)
        choque(x-.17, x+.17, 0, ALTO, z-.12, z+.12)
    cercha((X0+.3, ALTO-.35, z), (X1-.3, ALTO-.35, z), 1.25, 14, ACERO)
for x in (6.5, 12.0, 18.0, 24.2, 29.5): viga((x, ALTO-.22, Z0), (x, ALTO-.22, Z1), .16, .10, ACERO)
n = 6
for i in range(n):
    for j in range(6): a, b, c, d = X0+(X1-X0)*i/n, X0+(X1-X0)*(i+1)/n, Z0+(Z1-Z0)*j/6, Z0+(Z1-Z0)*(j+1)/6; T.pieza('corrugado', 'M', .34); T.panel(Marco((0, ALTO, 0), m=CIELO), a, b, c, d, 0, tinte('6d7d80', 1.5), uv=(a/6, .505, b/6, .995))
choque(X0, X1, ALTO, ALTO+.4, Z0, Z1)
for i, z in enumerate((-33.7, -39.1, -44.5, -49.9, -55.3)):  # ventanales altos del muro este y del oeste
    for l in 'eo':
        if l == 'o' and i > 2: continue
        ventana(G.en(l, z, 7.6), 3.4, 1.3, 11, reja=False, col=(.017, .027, .042)); m = G.en(l, z, 7.6); T.pieza('metal', 'V'); [T.caja(m, x-.02, x+.02, -.61, .61, 0, .045, .003, 'z-', MARCO, esc=2) for x in (-.85, 0, .85)]; T.caja(m, -1.66, 1.66, -.02, .02, 0, .045, .003, 'z-', MARCO, esc=2)

# ---------- Piso y dársena ----------
for x0, x1, z0, z1 in ((X0, DX-.45, Z0, Z1), (DX-.45, X1, DZ+.45, Z1)): suelo('patio', x0, x1, z0, z1, (5, 5), 5.4, tinte('a7aaa6', 1.35))
choque(X0-.4, DX, -.5, 0, Z0-.4, Z1+.4); choque(DX, X1+.4, -.5, 0, DZ, Z1+.4)
CANTO = tinte('8f918c', 1.5); T.pieza('concreto', 'M'); T.caja(MUNDO, DX-.45, DX, -.30, .02, Z0, DZ+.45, .03, 'y- z- z+ x-', CANTO, esc=3); T.pieza('concreto', 'M'); T.caja(MUNDO, DX, X1, -.30, .02, DZ, DZ+.45, .03, 'y- z+ x-', CANTO, esc=3)
# Pared mojada de la dársena, con su línea de algas
m = Marco((DX, 0, 0), PI/2); [(T.pieza('concreto', 'M', .6), T.panel(m, a, a+4.95, -.72, -.28, 0, tinte('6f726c', 1.3), uv=(a/3, .1, a/3+1.6, .24)), T.pieza('concreto', 'M', .5), T.panel(m, a, a+4.95, -1.7, -.72, 0, tinte('2f3a2c', 1.2), uv=(a/3, .24, a/3+1.6, .57))) for a in np.arange(42.0, 61.5, 4.96)]
m = Marco((0, 0, DZ), PI); [(T.pieza('concreto', 'M', .6), T.panel(m, a, a+4.66, -.72, -.28, 0, tinte('6f726c', 1.3), uv=(a/3, .1, a/3+1.5, .24)), T.pieza('concreto', 'M', .5), T.panel(m, a, a+4.66, -1.7, -.72, 0, tinte('2f3a2c', 1.2), uv=(a/3, .24, a/3+1.5, .57))) for a in (-X1, -X1+4.67)]
for r in ((DX-.30, Z0+.1, DX-.10, DZ+.30, 1), (DX-.10, DZ+.10, X1-.1, DZ+.30, 0)):       # franja de peligro en el borde
    x0, z0, x1, z1, v = r; L = (z1-z0) if v else (x1-x0); T.pieza('franjas', 'M', .8); P = [(x0, .0235, z1), (x1, .0235, z1), (x1, .0235, z0), (x0, .0235, z0)]; T.poli(P, [(0, 1, 0)]*4, [(0, .755), (0, .995), (L/.8, .995), (L/.8, .755)] if v else [(0, .755), (L/.8, .755), (L/.8, .995), (0, .995)], BLANCO)
choque(DX-.06, DX, 0, 1.0, Z0, -53.2, opaca=False); choque(DX-.06, DX, 0, 1.0, -51.8, DZ, opaca=False); choque(DX-.06, DX, 0, 1.0, -53.2, -51.8, opaca=False); choque(DX, X1, 0, 1.0, DZ, DZ+.06, opaca=False)
for z in (-44.2, -48.6, -56.4, -60.4): bolardo(DX-.75, z)
for z in (-46.4, -50.6, -54.6, -58.6):                        # llantas de defensa colgadas del muelle
    objeto('llanta', Marco((DX+.10, -.55, z), PI/2), 1.15); [T.tubo([(DX+.1, -.22, z+d), (DX+.06, .02, z+d*.8), (DX-.3, .04, z+d*.5)], .008, 5, tinte('6b7072', 1.)) for d in (-.1, .1)]
T.pieza('acero', 'V'); [T.tubo([(DX+.05, -1.6, z), (DX+.05, .0, z), (DX+.02, .55, z), (DX-.3, .62, z)], .022, 7, tinte('a8892c', 1.2)) for z in (-43.15, -42.75)]; [T.tubo([(DX+.05, y, -43.15), (DX+.05, y, -42.95), (DX+.05, y, -42.75)], .016, 6, tinte('a8892c', 1.2)) for y in np.arange(-1.4, .1, .3)]
with movil('lancha'): lancha(Marco((26.75, -.95, -52.5), 0))
with movil('amarras'): [soga(P) for P in ([(25.7, .08, -48.6), (25.0, -.05, -48.6), (24.3, .25, -48.62), (23.78, .33, -48.6)], [(25.5, .0, -56.2), (25.0, -.12, -56.3), (24.3, .22, -56.4), (23.78, .33, -56.4)])]
T.pieza('metal', 'M'); T.caja(MUNDO, 24.2, 25.55, .03, .07, -52.95, -52.05, .005, '', tinte('8a9698', 1.5), esc=2); T.pieza('franjas', 'V'); T.panel(Marco((0, .0715, 0), m=SUELO), 24.22, 25.53, 52.07, 52.93, 0, uv=(0, .255, 1.6, .495))

# ---------- Compuerta ----------
with movil('compuerta'):
    m = Marco((29, 0, Z0-.18), 0); T.pieza('metal', 'M', .6); T.caja(m, -4.1, 4.1, -.6, 6.05, -.10, 0, .01, 'z-', tinte('4d5f63', 1.6), esc=2)
    for i in range(7): y = -.5+i*1.05; T.pieza('metal', 'M', .5); T.caja(m, -4.05, 4.05, y, y+.16, 0, .10, .012, 'z- x- x+', tinte('43545a', 1.6), esc=2)
    for x in (-4.0, -2.0, 0, 2.0, 4.0): T.pieza('metal', 'M', .5); T.caja(m, x-.09, x+.09, -.6, 6.0, .0, .115, .012, 'z-', tinte('43545a', 1.6), esc=2)
    T.pieza('franjas', 'V'); T.caja(m, -4.0, 4.0, -.62, -.42, .0, .12, .004, 'z-', uv=uv_fr(2, .8, eje=0)); cartel(m, 'darsena', -1.55, 1.55, 3.05, 3.82, .118)
choque(24.9, 33.1, -.6, 6.05, Z0-.32, Z0-.1)
for x in (24.86, 33.14): viga((x, -.6, Z0+.12), (x, ALTO-.4, Z0+.12), .34, .22, tinte('3b4648', 1.7), arriba=(1, 0, 0))
viga((24.8, 6.3, Z0+.14), (33.2, 6.3, Z0+.14), .40, .24, tinte('3b4648', 1.7)); T.pieza('metal', 'V'); T.caja(MUNDO, 28.3, 29.7, 6.55, 7.1, Z0+.02, Z0+.5, .02, '', AMAR, esc=2); T.torno(marco_eje((27.6, 6.82, Z0+.26), (1, 0, 0)), [(.16, 0), (.16, 2.8), (0, 2.8)], 14, OSC, 2)
farol(Marco((23.9, 4.6, Z0), 0), L=(26, 5, 2.4), col=(14, 2.2, .9, 1)); farol(Marco((33.45, 4.6, Z0), 0), L=(26, 5, 2.4), col=(14, 2.2, .9, 1))

# ---------- Altillo y cabina de mando ----------
AY = 3.6; AX, AZ = 5.75, -46.2; T.pieza('metal', 'M', .7)
for i in range(4): a, b = Z0+(AZ-Z0)*i/4, Z0+(AZ-Z0)*(i+1)/4; suelo('metal', X0, AX, a, b, (2, 2), 4, tinte('59686b', 1.5), y=AY); T.pieza('metal', 'M', .5); T.panel(Marco((0, AY-.14, 0), m=CIELO), X0, AX, a, b, 0, ACERO, uv=(0, 0, 1.8, 2))
for x in (X0+.1, AX-.08): viga((x, AY-.17, Z0), (x, AY-.17, AZ), .30, .16, ACERO)
for z in np.linspace(Z0+.1, AZ-.1, 7): viga((X0+.1, AY-.12, z), (AX-.1, AY-.12, z), .20, .10, ACERO)
choque(X0, AX, AY-.3, AY, Z0, AZ)
for z in (-46.4, -51.4, -56.6): viga((AX-.1, 0, z), (AX-.1, AY-.3, z), .22, .18, ACERO, arriba=(1, 0, 0)); choque(AX-.24, AX+.04, 0, AY-.3, z-.12, z+.12)
baranda_tubo((AX-.05, AZ-.05), (AX-.05, -57.4), AY); baranda_tubo((4.62, AZ-.05), (AX-.05, AZ-.05), AY)
escalera(Marco((3.75, 0, -41.22), 0), 12, .30, .42, 1.5, ACERO); choque(X0, 3.0, 0, 3.3, -46.2, -45.9)
m = Marco((X0, AY, -57.5), 0); K = tinte('59686b', 1.6)       # cabina vidriada
for q in ((0, 1.15, 0, 1.0), (2.15, 3.55, 0, 1.0), (0, 1.15, 2.3, 2.5), (2.15, 3.55, 2.3, 2.5), (1.15, 2.15, 2.3, 2.5)): T.pieza('metal', 'M', .7); T.caja(m, *q, -.04, .04, .006, '', K, esc=2)
for x in (.03, 1.15, 2.15, 3.52): T.pieza('metal', 'V'); T.caja(m, x-.03, x+.03, 0, 2.3, -.04, .04, .004, '', K, esc=2)
q = Marco((AX-.05, AY, -57.5), PI/2); T.pieza('metal', 'M', .7); T.caja(q, 0, 4.3, 0, 1.0, -.04, .04, .006, '', K, esc=2); T.pieza('metal', 'M', .5); T.caja(q, 0, 4.3, 2.3, 2.5, -.04, .04, .006, '', K, esc=2); T.pieza('metal', 'V'); [T.caja(q, x-.03, x+.03, 1.0, 2.3, -.04, .04, .004, '', K, esc=2) for x in (.03, 1.45, 2.9, 4.27)]
T.pieza('metal', 'M', .5); T.caja(MUNDO, X0, AX, AY+2.5, AY+2.58, Z0, -57.45, .01, 'x-', K, esc=2)
for r in ((X0, 3.3, -57.56, -57.44), (4.3, AX, -57.56, -57.44)): choque(r[0], r[1], AY, AY+1.0, r[2], r[3]); 
choque(AX-.1, AX, AY, AY+1.0, Z0, -57.5)
q = Marco((4.0, AY, -60.95), 0); T.pieza('metal', 'M'); T.caja(q, -1.2, 1.2, .72, .78, -.40, .40, .01, 'y-', tinte('4b5a5e', 1.6), esc=2); [T.caja(q, x-.03, x+.03, 0, .72, -.36, .36, .006, 'y+', tinte('4b5a5e', 1.6), esc=2) for x in (-1.14, 1.14)]; T.pieza('esmalte', 'V'); T.caja(q, -.45, .45, .78, .98, -.30, .16, .02, 'y-', tinte('69757b', 1.8), esc=1)
pantalla(q.en((-.82, 1.10, -.1), .35), 'terminal', .42, .315, 1.2); pantalla(q.en((.82, 1.10, -.1), -.35), 'cam6', .42, .315, 1.0); T.pieza('acero', 'V')
for i, c in enumerate(((3.2, .2, .1), (3.0, 1.6, .1), (.1, 3.0, .6))): t = q.en((-.28+i*.12, .98, .02)); T.pieza('esmalte', 'V'); T.torno(t, [(.032, 0), (.032, .012), (.024, .016)], 14, tinte('23292c', 1.8)); T.pieza('emisivo', 'V', grupo=5 if i == 1 else 1); T.torno(t, [(.022, .012), (.022, .026), (.012, .032), (0, .033)], 12, (*c, 1))
with movil('mando'): t = q.en((.22, .98, -.05)); T.pieza('acero', 'V'); T.tubo([t.p((0, 0, 0)), t.p((0, .13, .05)), t.p((0, .25, .10))], .012, 8); T.pieza('esmalte', 'V'); T.torno(t.en((0, .24, .095)), [(0, 0), (.028, .012), (.034, .034), (.026, .056), (0, .064)], 14, tinte('a5281e', 1.9), suave=60)
bloque_choque(q, -1.2, 1.2, 0, .98, -.40, .40); poner('silla', 2.95, -60.2, .5, y=AY, caja=None); lampara(Marco((3.9, AY+2.22, -59.6)), 'on', AY+2.5)

# ---------- Grúa y casco en reparación ----------
for x in (12.0, 24.05):
    viga((x, 7.55, -57.6), (x, 7.55, -31.2), .50, .24, AMAR); T.pieza('acero', 'V'); T.caja(MUNDO, x-.03, x+.03, 7.80, 7.86, -57.6, -31.2, .004, 'y-')
    for z in (-57.0, -49.0, -41.0, -33.0): viga((x, 0, z), (x, 7.3, z), .32, .26, ACERO, arriba=(1, 0, 0)); T.pieza('metal', 'V'); T.caja(MUNDO, x-.26, x+.26, 0, .03, z-.24, z+.24, .004, 'y-', ACERO, esc=2); choque(x-.18, x+.18, 0, 7.3, z-.15, z+.15); T.pieza('franjas', 'V'); T.caja(MUNDO, x-.165, x+.165, .15, 1.35, z-.135, z+.135, .003, 'y- y+', uv=uv_fr(2, .42))
objeto('puente', Marco((18.02, 8.62, -46.6)), .985)
lancha(Marco((17.6, 1.42, -47.4), .06), col=tinte('8f9a94', 1.5), franja=tinte('7a5a34', 1.6), cabina=False)
for z in (-44.2, -47.0, -49.8):                              # picaderos y puntales
    T.pieza('techo', 'V'); T.caja(Marco((17.6, 0, z)), -.75, .75, 0, .22, -.14, .14, .01, 'y-', MADERA, esc=1.1); T.caja(Marco((17.6, 0, z)), -.35, .35, .22, .78 if z > -49 else .92, -.12, .12, .01, 'y-', MADERA, esc=1.1)
    for g in (-1, 1): barra((17.6+g*1.75, .02, z), (17.6+g*1.02, 1.28, z), .035, OSC, 6); T.pieza('metal', 'V'); T.caja(Marco((17.6+g*1.75, 0, z)), -.14, .14, 0, .02, -.14, .14, .003, 'y-', OSC, esc=2)
choque(16.1, 19.1, .55, 2.4, -51.9, -43.0); choque(16.7, 18.5, 0, .8, -50.2, -43.9)
objeto('soldadora', Marco((20.4, 0, -44.0), -.6)); choque(19.95, 20.85, 0, 1.4, -44.45, -43.55); objeto('escalerilla', Marco((15.55, 0, -46.0), -PI/2).en((0, 0, 0), m=[[1, 0, 0], [0, math.cos(.2), math.sin(.2)], [0, -math.sin(.2), math.cos(.2)]])); poner('cajaherr', 20.2, -46.5, .7); poner('carrito', 14.6, -49.6, 1.2, caja=(1.3, .96, .8), opaca=False); poner('bidon', 14.45, -49.9, .4, y=.865)
with movil('ch'): objeto('municion', Marco((14.65, .865, -49.45), 1.1)); objeto('municion', Marco((14.78, .865, -49.3), 1.4))

# ---------- Carga y coberturas ----------
CO = [tinte('2f5f6a', 1.8), tinte('8a4a2f', 1.8), tinte('6b6f58', 1.8), tinte('7d8a8c', 1.8)]
contenedor(Marco((8.7, 0, -33.6), .02), CO[0]); contenedor(Marco((9.2, 0, -31.0), PI-.01), CO[1]); contenedor(Marco((8.9, 0, -31.4), .01), CO[3], y=2.6); contenedor(Marco((21.6, 0, -34.8), PI/2+.03), CO[2], abierta=True, rot=('contenedor', None))
for x, z, g in ((15.2, -36.2, .1), (15.25, -37.0, -.05), (15.95, -36.6, PI/2)): caja_mil(x, 0, z, g)
caja_mil(15.2, .30, -36.25, PI+.04); caja_mil(15.3, .60, -36.2, .02); caja_mil(15.92, .30, -36.55, PI/2+.1); choque(14.7, 16.35, 0, .9, -37.3, -35.85)
for x, z, c in ((11.0, -39.0, BLANCO), (11.65, -38.75, (1., .55, .42, 1)), (11.3, -38.35, (.62, .85, .75, 1)), (22.9, -40.6, BLANCO), (22.3, -40.9, (1., .55, .42, 1))): poner('barril', x, z, x*3, col=c, caja=(.62, .93, .62))
for x, z, g in ((20.6, -54.6, .05), (20.9, -40.0, 1.5), (13.6, -55.0, -.1), (8.6, -45.2, PI/2+.05)): poner('barrera', x, z, g, caja=(1.55, .82, .62))
for x, z, g in ((8.6, -50.4, .0), (8.65, -51.75, .04)): poner('baulmil', x, z, g, caja=(1.25, .46, .54)); poner('baulmil', x+.03, z+.02, g+PI, y=.455); choque(x-.63, x+.63, 0, .92, z-.28, z+.28)
poner('cajazul', 9.6, -51.0, .3, caja=(.5, .42, .66)); poner('cajazul', 9.62, -51.02, .42, y=.40); poner('jaba', 9.6, -50.3, .9); poner('jaba', 9.62, -50.32, 1.1, y=.245)
for i, (x, z) in enumerate(((23.0, -46.3), (23.05, -46.28), (22.98, -46.33))): objeto('llanta', Marco((x, .09+i*.165, z), m=Marco((0, 0, 0), i*1.1).R@np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)), 1.1)
choque(22.65, 23.35, 0, .55, -46.65, -45.95, opaca=False)
for x, z, g in ((22.9, -50.4, PI/2+.2), (22.9, -43.4, PI/2-.35)):    # reflectores que alumbran la lancha
    objeto('reflector', Marco((x, 0, z), g)); choque(x-.4, x+.4, 0, 1.7, z-.4, z+.4, opaca=False)
    for u in (-.15, .25): w = Marco((x, 0, z), g).en((u, 1.505, .258)); T.pieza('emisivo', 'V', grupo=1); T.panel(w, -.105, .105, -.08, .08, 0, (38, 40, 38, 1), nx=2, ny=2); luces.append(dict(tipo='rect', c=w.p((0, 0, .03)).tolist(), u=w.d((.105, 0, 0)).tolist(), v=w.d((0, .08, 0)).tolist(), n=w.d((0, 0, 1)).tolist(), L=[1500, 1590, 1530], grupo=0))
# Taller contra el muro sur
mesa(G.en('s', 14.6).en((0, 0, .45)), 2.6, .8, .90, cajon=True); mesa(G.en('s', 17.4).en((0, 0, .45)), 2.6, .8, .90); q = lambda x, d=.42: G.en('s', x).en((0, .902, d)); objeto('taladro', q(13.8)); objeto('tornillo', q(15.4, .66).en((0, .09, 0))); objeto('cajaherr', q(14.7, .4).en((0, 0, 0), .3)); objeto('radio', q(17.9, .35)); 
with movil('ch2'): objeto('municion', q(17.35, .5).en((0, 0, 0), .2)); objeto('municion', q(17.55, .45).en((0, 0, 0), -.1))
objeto('cajonera', G.en('s', 19.3).en((0, 0, .25))); choque(18.9, 19.7, 0, .66, -28.65, -28.15, opaca=False); objeto('balon', G.en('s', 20.2).en((0, 0, .25))); objeto('balon', G.en('s', 20.6).en((0, 0, .27), 1.)); objeto('generador', Marco((11.6, 0, -28.7), PI)); choque(11.1, 12.1, 0, .6, -29.05, -28.15, opaca=False)
m = G.en('s', 16.0, 1.72); T.pieza('metal', 'V'); T.caja(m, -1.5, 1.5, -.42, .42, 0, .02, .005, 'z-', tinte('59686b', 1.6), esc=2); T.pieza('acero', 'V')
for i in range(13): x = -1.36+i*.225; h = .16+.05*((i*7) % 4); T.tubo([m.p((x, .30, .035)), m.p((x, .30-h/2, .035)), m.p((x, .30-h, .035))], .011, 6, tinte(['8f9695', '6b7072', 'a33a2a'][i % 3], 1.1)); T.torno(ACOST(m, (x, .30, .02)), [(.030, 0), (.030, .014), (.014, .014), (.014, 0)], 9, tinte('8f9695', 1.1))
poner('carretilla', 21.6, -28.55, PI, caja=(.6, 1.4, .5), opaca=False); poner('tacho', 22.5, -28.6, .3, caja=(.6, .92, .55)); poner('carton', 23.2, -28.6, .2, caja=(.44, .34, .5)); poner('carton', 23.25, -28.58, -.1, y=.33)
cartel(G.o, 'hangar1', 33.0, 37.2, 3.1, 4.08); cartel(G.n, 'talasa2', 8.0, 15.0, 5.2, 7.1); cartel(G.e, 'cargamax', -40.6, -35.4, 3.0, 4.2); cartel(G.s, 'bajamar2', -13.2, -4.2, 4.6, 6.15); placa(G.en('s', 12.6), 'extintor', 0, 1.62, .21, .294); objeto('extintor', G.en('s', 12.6, .62, .085)); placa(G.en('o', -38.6), 'nofumar', 0, 1.62, .22, .22); placa(G.en('o', -38.3), 'riesgo', 0, 1.62, .22, .22); objeto('salvavidas', G.en('n', 23.2, 1.6, .06))
for p, q in (((6.6, -28.6), (6.6, -61.2)),): 
    for a in np.arange(-61.0, -29, 3.2): T.pieza('franjas', 'M', .6); T.poli([(p[0]-.05, .003, a+2.4), (p[0]+.05, .003, a+2.4), (p[0]+.05, .003, a), (p[0]-.05, .003, a)], [(0, 1, 0)]*4, [(0, .80), (0, .82), (.02, .82), (.02, .80)], tinte('d8a92c', 2.))
for x, z, e in ((8.0, -36.4, 1), (17.5, -33.6, 0), (27.5, -34.6, 1), (8.0, -44.5, 0), (17.5, -41.8, 1), (28.5, -39.0, 0), (9.0, -54.5, 1), (17.5, -55.3, 1), (28.8, -50.0, 1)):
    campana(x, z, 7.35, (132, 106, 66), 1.5, bool(e), ALTO-.3)
panel_alarma(G.en('o', -37.4)); panel_alarma(G.en('s', 23.9)); baliza(G.en('o', -42.2, 3.3)); baliza(G.en('e', -36.5, 4.2)); camara(G.en('s', 12.2, 4.2), 'hangar1', -.35); camara(Marco((12.0, 4.4, -49.0+.15), 0), 'hangar2', -.6)
tuberia([(X0+.5, 5.2, Z1-.1), (X0+.5, 5.2, -45.6)], .10, VERDE, bridas=(3.4, 9.6), paso=1.2); tuberia([(X0+.42, 5.6, Z1-.1), (X0+.42, 5.6, -45.6)], .055, AZUL, lados=12, bridas=(5.0,), paso=1.2)
for z in np.arange(-44.6, -28.6, 2.7): viga((X0, 5.02, z), (X0+.75, 5.02, z), .08, .06, OSC)
objeto('armario', G.en('e', -30.0).en((0, 0, .24))); objeto('armario', G.en('e', -31.0).en((0, 0, .24))); choque(X1-.5, X1, 0, 1.12, -31.5, -29.5); poner('barril', 33.2, -33.0, .4, caja=(.62, .93, .62)); poner('barril', 33.2, -33.7, 1.4, col=(.62, .85, .75, 1), caja=(.62, .93, .62)); contenedor(Marco((29.6, 0, -31.2), .0), CO[0]); caja_mil(27.6, 0, -37.8, .1); caja_mil(27.65, .30, -37.75, PI); caja_mil(28.5, 0, -37.9, .0); choque(27.15, 29.0, 0, .62, -38.2, -37.4)

guarda('hangar', charcos=[(3.4, -39.8, 1.2, .7), (13.4, -41.4, 1.7, .9), (22.6, -52.8, 1.8, .95), (18.4, -57.6, 2.0, .9), (7.4, -56.4, 1.6, .8), (26.8, -40.4, 1.8, .9), (11.2, -46.6, 1.3, .8), (19.6, -38.4, 1.5, .85), (5.4, -34.6, 1.1, .7)], humedad=.20, chorros=[], cielo='portales',
  salas=[dict(id='hangar', caja=[X0, X1, 0, ALTO, Z0, Z1], sondas=dict(p=[13.6, 2.2, -32.4], d=[0, 0, -8.2], n=4), malla=dict(x=[2.8, 5.6, 8.4, 11.2, 13.8, 16.2, 19.2, 21.8, 24.0, 26.8, 29.8, 33.0], y=[.4, 1.4, 2.6, 5.0, 7.6], z0=-61.0, nz=12, dz=2.9), niebla=[.0120, .0008, 1., .062], aire=[.0100, .0120, .0136])])
