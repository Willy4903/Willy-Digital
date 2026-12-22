"""Muelle, patio y fachada de la Estación Bajamar. Uso: python3 muelle.py (deja escena_muelle.npz y luces_muelle.json)"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
P = Sala('muelle', -22, 22, .15, 24, 5.2)      # la fachada queda a 30 cm del muro interior del vestíbulo
REV, FR, AZ = tinte('a39f92', 1.75), tinte('2f5f74', 1.7), tinte('38474c', 1.7); SODIO = (2100, 1180, 400)
CO = [tinte('2f5f6a', 1.8), tinte('8a4a2f', 1.8), tinte('6b6f58', 1.8), tinte('7d8a8c', 1.8), tinte('8c7a3a', 1.7)]

# ---------- Fachada ----------
F = P.n; VEN = [(-8.6, 1.3, .62), (-3.05, 1.1, .62), (1.6, 1.6, 1.0), (13.4, 1.6, 1.0), (17.8, 1.6, 1.0)]; CORT = [-14.5, -10.4, -.9, 4.4, 11.4, 15.6]
corta(F, -22, 22, [(-6, 1.6, 2.4), (7.9, 4.4, 3.6)], CORT, 4.9, mat='concreto', esc=(3, 3), col=REV, prio=.8)
for a, b in libres(-22, 22, [(-6.95, -5.05), (5.6, 10.2)]): T.pieza('concreto', 'M', .7); T.caja(F, a, b, 0, .62, 0, .07, .012, 'z- y-', tinte('6e6f68', 1.5), esc=3); T.pieza('concreto', 'M', .6); T.caja(F, a, b, .62, .96, 0, .006, 0, 'z- y- y+', FR, esc=3)
T.pieza('concreto', 'M', .7); T.caja(F, -22, 22, 4.75, 5.35, 0, .30, .02, 'z-', tinte('86857b', 1.6), esc=3); T.pieza('concreto', 'M', .5); T.caja(F, -22, 22, 4.63, 4.75, 0, .16, .01, 'z- y+', tinte('6e6f68', 1.5), esc=3)
for x in CORT: T.pieza('concreto', 'M', .7); T.caja(F, x-.22, x+.22, 0, 4.75, 0, .16, .016, 'z- y- y+', tinte('97948a', 1.7), esc=3)
puerta(P.en('n', -6), 'salidaB', None, id='entrada', lado=-1, letrero=False); cartel(P.en('n', -6).en((0, 0, -.1145)), 'guardiaB', -.62, .10, 2.06, 2.24)
choque(-22.3, -6.8, 0, 5.2, -.15, .15); choque(-5.2, 22.3, 0, 5.2, -.15, .15); choque(-6.8, -5.2, 2.4, 5.2, -.15, .15)
T.pieza('concreto', 'M', .8); T.caja(F, -7.7, -4.3, 2.82, 2.98, 0, 1.65, .02, 'z-', tinte('86857b', 1.6), esc=3); [barra((x, 4.2, .05), (x, 2.98, 1.45), .018, OSC, 6) for x in (-7.5, -4.5)]; T.pieza('metal', 'M', .6); T.caja(F, -7.72, -4.28, 2.90, 3.06, 1.64, 1.68, .006, '', FR, esc=2)
for x in (-7.35, -4.65): farol(P.en('n', x, 2.25), L=(110, 66, 26), col=(15, 8.4, 3.2, 1))
cartel(F, 'bajamar2', -9.9, -2.1, 3.22, 4.56, .012); placa(P.en('n', -4.35), 'riesgo', 0, 1.6, .30, .30); placa(P.en('n', -4.35), 'nofumar', 0, 1.22, .26, .26); cartel(F, 'logoB', -13.45, -11.75, 2.05, 3.85, .012)
for i, (x, w, h) in enumerate(VEN):                          # ventanas: las del vestíbulo dejan salir su luz
    m = P.en('n', x, 1.95 if i < 2 else 2.1); T.pieza('metal', 'M', .7); [T.caja(m, *q, -.02, .09, .008, 'z-', MARCO, esc=2) for q in ((-w/2-.05, w/2+.05, -h/2-.07, -h/2), (-w/2-.05, w/2+.05, h/2, h/2+.06), (-w/2-.05, -w/2, -h/2, h/2), (w/2, w/2+.05, -h/2, h/2))]
    c = ((2.3, 1.75, .95), (90, 68, 36)) if i < 2 or i == 3 else None
    if c: T.pieza('emisivo', 'V', grupo=1); T.panel(m, -w/2, w/2, -h/2, h/2, .008, (*c[0], 1), nx=3, ny=2); luces.append(dict(tipo='rect', c=m.p((0, 0, .06)).tolist(), u=m.d((w/2, 0, 0)).tolist(), v=m.d((0, h/2, 0)).tolist(), L=[q*.11 for q in c[1]], grupo=0))
    else: T.pieza('vidrio', 'V'); T.panel(m, -w/2, w/2, -h/2, h/2, .008, (.010, .014, .018, 1), nx=4, ny=2)
    T.pieza('acero', 'V'); [T.tubo([m.p((u, -h/2, .06)), m.p((u, 0, .06)), m.p((u, h/2, .06))], .010, 6, tinte('4a4f50', 1.)) for u in np.linspace(-w/2+.14, w/2-.14, max(3, round(w/.16)))]
m = P.en('n', 7.9); T.pieza('corrugado', 'M', .8); T.panel(m, -2.2, 2.2, .1, 3.6, -.12, tinte('5f7377', 1.6), uv=(0, .505, .73, .995)); T.pieza('metal', 'M', .7); [T.caja(m, *q, -.14, .10, .01, 'z-', AZ, esc=2) for q in ((-2.42, -2.2, 0, 3.6), (2.2, 2.42, 0, 3.6), (-2.42, 2.42, 3.6, 3.92))]; T.pieza('franjas', 'M', .8); T.panel(m, -2.2, 2.2, .02, .24, -.10, uv=(0, .505, 5.5, .745)); cartel(m, 'cargamax', -1.5, 1.5, 2.2, 2.9, -.105); choque(5.4, 10.4, 0, 3.6, -.15, .15)
for x in (-14.2, 4.1, 15.9): bajante(P.en('n', x), 0, 4.65, .055, tinte('6e7672', 1.6), 'metal')
for x, y in ((19.6, 1.0), (20.8, 1.0), (1.6, 3.4)):          # equipos de aire
    m = P.en('n', x, y); T.pieza('esmalte', 'V'); T.caja(m, -.42, .42, 0, .62, .04, .38, .012, '', tinte('a9afab', 1.7), esc=1); T.pieza('caucho', 'V'); T.torno(ACOST(m, (-.10, .31, .381)), [(.25, 0), (.25, .002), (0, .002)], 24, tinte('16191a', 1.)); T.pieza('acero', 'V'); [T.tubo(m.p(np.stack([-.10+r*np.cos(A), .31+r*np.sin(A), np.full(13, .392)], 1)), .004, 4, tinte('6f7776', 1.)) for r in (.08, .15, .22) for A in (np.linspace(0, 2*PI, 13),)]
tuberia([(-21.8, 4.3, .20), (-15.2, 4.3, .20)], .07, VERDE, bridas=(2.4,)); tuberia([(11.8, 4.35, .20), (21.8, 4.35, .20)], .05, AZUL, lados=12, bridas=(3.4, 7.6)); objeto('gabinete', P.en('n', -12.6).en((0, .02, .3))); objeto('armario', P.en('n', -11.5).en((0, .02, .3))); choque(-12.95, -11.0, 0, 1.15, 0, .7); bajante(P.en('n', -12.6), 1.1, 4.7); baliza(P.en('n', -8.0, 3.2)); baliza(P.en('n', 12.4, 3.2)); camara(P.en('n', -3.7, 2.62), 'muelle1', .25); panel_alarma(P.en('n', -9.75))
# Antena de la red de balizas, sobre el techo
B = np.array([2.6, 5.3, -5.0]); ht = 24
for i in range(12):
    y0, y1 = ht*i/12, ht*(i+1)/12; r0, r1 = 1.0*(1-y0/ht*.72), 1.0*(1-y1/ht*.72); A = [np.array([math.cos(k*2*PI/3+.3), 0, math.sin(k*2*PI/3+.3)]) for k in range(3)]; c = tinte('a83a24', 1.7) if (i//2) % 2 == 0 else tinte('c9cdc9', 1.6)
    for k in range(3): barra(B+A[k]*r0+[0, y0, 0], B+A[k]*r1+[0, y1, 0], .045, c, 5); barra(B+A[k]*r0+[0, y0, 0], B+A[(k+1) % 3]*r1+[0, y1, 0], .022, c, 4); barra(B+A[k]*r1+[0, y1, 0], B+A[(k+1) % 3]*r1+[0, y1, 0], .022, c, 4)
for y, s in ((9.5, 1), (13.5, -1), (17.0, 1)): T.pieza('esmalte', 'V'); T.torno(marco_eje(B+[s*.5, y, .45], (s*.6, .05, .8)), [(0, 0), (.45, .06), (.62, .16), (.62, .20), (.44, .10), (0, .05)], 20, tinte('c9cdc9', 1.6), 1, suave=50)
for y in (ht+.1, 12.2): T.pieza('emisivo', 'V', grupo=1); T.torno(Marco(B+[0, y, .0 if y > 20 else .75]), [(0, 0), (.14, .04), (.14, .24), (0, .3)], 10, (22, 1.3, .5, 1), suave=60)

# ---------- Piso, borde y cerco ----------
suelo('patio', -22, 22, .15, 23.55, (5, 5), 5.6, tinte('a7aaa6', 1.35)); choque(-22.4, 22.4, -.5, 0, -.4, 24.0); choque(-4.0, 4.0, -.5, 0, 24.0, 50.2)
CANTO = tinte('8f918c', 1.5)
for a, b in ((-22, -4.0), (4.0, 22)):
    T.pieza('concreto', 'M', .9); T.caja(MUNDO, a, b, -.35, .02, 23.55, 24.0, .03, 'y- z- x- x+', CANTO, esc=3); n = round((b-a)/4.5); X = np.linspace(a, b, n+1); m = Marco((0, 0, 24.0), 0)
    for u, v in zip(X[:-1], X[1:]): T.pieza('concreto', 'M', .5); T.panel(m, u, v, -.8, -.33, 0, tinte('6f726c', 1.3), uv=(u/3, .1, v/3, .26)); T.pieza('concreto', 'M', .4); T.panel(m, u, v, -1.9, -.8, 0, tinte('2f3a2c', 1.2), uv=(u/3, .26, v/3, .6))
    L = b-a; T.pieza('franjas', 'M', .7); T.poli([(a, .0235, 23.94), (b, .0235, 23.94), (b, .0235, 23.74), (a, .0235, 23.74)], [(0, 1, 0)]*4, [(0, .755), (L/.8, .755), (L/.8, .995), (0, .995)], BLANCO); choque(a, b, 0, 1.1, 23.9, 24.0, opaca=False)
T.pieza('concreto', 'M', .9); T.caja(MUNDO, -4.0, 4.0, -.35, .012, 23.55, 24.0, .01, 'y- z- x- x+', CANTO, esc=3)
for l, g in (('o', 1), ('e', -1)):                           # cerco perimetral con alambre
    m = getattr(P, l); a, b = P.lim(l); n = 5; X = np.linspace(a, b, n+1)
    for u, v in zip(X[:-1], X[1:]): T.pieza('concreto', 'M', .6); T.panel(m, u, v, 0, 2.7, 0, tinte('8d8f88', 1.6), uv=(u/3, 0, v/3, .9)); T.pieza('concreto', 'M', .5); T.caja(m, u-.16, u+.16, 0, 2.95, 0, .14, .014, 'z- y-', tinte('7a7c75', 1.5), esc=3)
    T.pieza('concreto', 'M', .5); T.caja(m, a, b, 2.7, 2.82, -.10, .12, .012, '', tinte('7a7c75', 1.5), esc=3); T.pieza('acero', 'V'); A = np.arange(0, 24*2.3*2*PI, PI/3); T.tubo(m.p(np.stack([a+(b-a)*A/A[-1], 3.12+.24*np.sin(A), .24*np.cos(A)], 1)), .006, 3, tinte('9aa09e', 1.)); [T.tubo([m.p((u, 2.8, 0)), m.p((u, 3.1, 0)), m.p((u, 3.42, 0))], .018, 6, OSC) for u in np.linspace(a+.2, b-.2, 9)]; x = -22 if g > 0 else 22; choque(min(x, x-g*.3), max(x, x-g*.3), 0, 3.4, -.3, 24.3)
for z in (3.4, 11.0, 18.4): T.pieza('franjas', 'M', .6); T.panel(Marco((0, .004, 0), m=SUELO), -3.2, 3.2, -z-.06, -z+.06, 0, tinte('d8a92c', 2.), uv=(0, .80, .1, .82))
for x, z in ((-19.5, 23.2), (-14.0, 23.2), (-7.4, 23.2), (7.6, 23.2), (13.4, 23.2), (20.0, 23.2)): bolardo(x, z)
for x in (-20.6, -16.8, -12.6, -9.0, 9.2, 11.6, 15.2, 18.4): objeto('llanta', Marco((x, -.55, 24.12), 0), 1.2); [T.tubo([(x+d, -.2, 24.12), (x+d*.8, .03, 24.06), (x+d*.5, .05, 23.8)], .008, 5, tinte('6b7072', 1.)) for d in (-.12, .12)]

# ---------- Muelle de madera ----------
suelo('tablas', -3.8, 3.8, 24.0, 50.0, (3.58, 3.58), 3.8); MAD = tinte('6b5641', 1.5)
for g in (-1, 1): T.pieza('madera', 'M', .7); T.caja(MUNDO, g*3.9-.12, g*3.9+.12, -.30, .16, 24.0, 50.05, .02, 'z-', MAD, esc=3.58); choque(g*3.9-.12, g*3.9+.12, 0, 1.1, 24.0, 50.1, opaca=False)
T.pieza('madera', 'M', .7); T.caja(MUNDO, -4.02, 4.02, -.30, .16, 49.95, 50.2, .02, '', MAD, esc=3.58); choque(-4.0, 4.0, 0, 1.1, 49.95, 50.2, opaca=False); T.pieza('madera', 'M', .4)
for z in np.arange(26.0, 50.1, 3.0):
    T.pieza('madera', 'M', .4); T.caja(MUNDO, -3.95, 3.95, -.55, -.28, z-.13, z+.13, .015, 'y+', tinte('4c4034', 1.4), esc=3.58)
    for g in (-1, 1): T.pieza('madera', 'V'); T.torno(Marco((g*3.72, -2.2, z)), [(.17, 0), (.17, .9), (.16, 1.9)], 12, tinte('4c4034', 1.3), 9., suave=30, veta=(z*.21, (round(z*3) % 16)/16+.004)); alto = 1.12; T.torno(Marco((g*3.92, .12, z)), [(.085, 0), (.08, alto-.05), (.06, alto), (0, alto+.01)], 10, MAD, 9., suave=35, veta=(z*.37+g*.2, (round(z*5+g) % 16)/16+.003))
for g in (-1, 1):
    for h in (.62, 1.06): soga([(g*3.92, h+.03, 26.0+3*i*.5) if i % 2 == 0 else (g*3.92, h-.09, 26.0+3*i*.5) for i in range(17)], .017, '7d6e52', 4)
T.pieza('acero', 'V'); [T.tubo([(x, -1.8, 50.28), (x, .0, 50.28), (x, .75, 50.26), (x, .85, 50.0)], .024, 7, tinte('a8892c', 1.2)) for x in (-1.75, -1.3)]; [T.tubo([(-1.75, y, 50.28), (-1.52, y, 50.28), (-1.3, y, 50.28)], .017, 6, tinte('a8892c', 1.2)) for y in np.arange(-1.6, .1, .3)]
for z in (28.5, 38.5, 48.6): objeto('salvavidas', Marco((-3.80 if z != 38.5 else 3.80, .80, z), PI/2 if z != 38.5 else -PI/2), .85)
caja_mil(2.6, 0, 40.4, .1); caja_mil(2.65, .30, 40.45, PI+.05); caja_mil(2.6, .60, 40.4, .03); caja_mil(3.0, 0, 39.7, PI/2); choque(2.0, 3.4, 0, .92, 39.3, 40.75); poner('barril', -2.9, 36.6, .4, caja=(.62, .93, .62)); poner('barril', -3.1, 35.9, 1.7, col=(1., .55, .42, 1), caja=(.62, .93, .62)); poner('cajazul', -2.7, 35.0, .3, caja=(.5, .42, .66)); poner('cajazul', -2.72, 35.02, .42, y=.41); poner('jaba', 2.9, 31.0, .2, caja=(.5, .5, .4)); poner('jaba', 2.92, 31.02, .35, y=.245); poner('jaba', 2.4, 31.3, 1.1); soga([(3.0+.3*math.cos(a)*(1-a*.012), .02+a*.0022, 45.6+.3*math.sin(a)*(1-a*.012)) for a in np.arange(0, 26, .55)], .017, '8a7a58', 2); cartel(Marco((0, .0025, 0), m=SUELO), 'flechaB', -.7, .7, -27.6, -26.94)

# ---------- Alumbrado ----------
def poste(x, z, giro, alto=5.8, brazo=1.3, prendido=True, L=SODIO, col=(60, 33, 11, 1)):
    m = Marco((x, 0, z), giro); T.pieza('metal', 'V'); T.torno(m, [(.17, 0), (.17, .02), (.10, .04), (.10, .75), (.075, .80), (.060, alto-.3)], 12, AZ, 2, suave=30); T.tubo(curva([m.p((0, alto-.5, 0)), m.p((0, alto-.05, .10)), m.p((0, alto+.14, brazo*.5)), m.p((0, alto+.16, brazo))], 5), .036, 9, AZ, 2); T.caja(m, -.13, .13, alto+.08, alto+.22, brazo-.06, brazo+.52, .03, '', AZ, esc=2)
    [T.perno(m.en((.13*math.cos(k*PI/2+PI/4), .02, .13*math.sin(k*PI/2+PI/4))), .014, .02, OSC) for k in range(4)]; choque(x-.12, x+.12, 0, alto, z-.12, z+.12)
    q = m.en((0, alto+.076, brazo+.23), m=[[1, 0, 0], [0, 0, -1], [0, 1, 0]])
    if prendido: T.pieza('emisivo', 'V', grupo=1); T.panel(q, -.10, .10, -.24, .24, 0, col, nx=2, ny=2); luces.append(dict(tipo='rect', c=q.p((0, 0, .03)).tolist(), u=q.d((.10, 0, 0)).tolist(), v=q.d((0, .24, 0)).tolist(), n=q.d((0, 0, 1)).tolist(), L=list(L), grupo=0))
poste(-3.55, 30.8, PI/2, 4.6, 1.0, L=(1350, 760, 262)); poste(3.55, 43.4, -PI/2, 4.6, 1.0, L=(1350, 760, 262)); poste(-7.8, 13.4, PI/2); poste(6.8, 12.2, -PI/2+.3); poste(18.8, 9.6, PI/2+.6, prendido=False); poste(-18.6, 13.0, .9); poste(16.4, 22.4, PI)

# ---------- Patio: contenedores, grúa, caseta y boyas ----------
contenedor(Marco((-14.4, 0, 5.4), .0), CO[0]); contenedor(Marco((-14.2, 0, 5.45), PI), CO[1], y=2.6); contenedor(Marco((-15.0, 0, 8.6), .02), CO[3]); contenedor(Marco((-11.6, 0, 17.2), PI/2+.03), CO[2]); contenedor(Marco((12.7, 0, 5.4), PI/2), CO[4]); contenedor(Marco((15.5, 0, 5.3), PI/2-.01), CO[0]); contenedor(Marco((15.4, 0, 5.4), -PI/2), CO[3], y=2.6); contenedor(Marco((11.2, 0, 16.0), -.03), CO[1]); contenedor(Marco((19.4, 0, 14.6), PI/2), CO[2])
def baliza_lista(x, z, g): cuna_ = Marco((x, 0, z), g); T.pieza('madera', 'V'); [T.caja(cuna_, -.62, .62, .0, .12, s*.40-.07, s*.40+.07, .008, 'y-', MAD, esc=3.58) for s in (-1, 1)]; [T.caja(cuna_, s*.42-.06, s*.42+.06, .12, .60, -.36, .36, .008, 'y-', MAD, esc=3.58) for s in (-1, 1)]; objeto('boya', Marco((x, .84, z), g)); choque(x-.5, x+.5, 0, 1.7, z-.5, z+.5)
baliza_lista(-17.6, 20.4, .3); baliza_lista(-15.8, 21.4, 1.4); baliza_lista(-19.6, 18.9, 2.2)
for x, z, g in ((-2.6, 19.2, .08), (1.6, 12.6, -.12), (-2.2, 6.6, .2), (-6.6, 21.2, PI/2)): poner('barrera', x, z, g, caja=(1.55, .82, .62))
for x, z, c in ((-8.9, 9.6, BLANCO), (-9.5, 9.2, (1., .55, .42, 1)), (-9.4, 10.0, (.62, .85, .75, 1)), (8.6, 4.2, BLANCO), (9.2, 3.8, (.62, .85, .75, 1)), (4.2, 17.6, (1., .55, .42, 1))): poner('barril', x, z, x*2.3, col=c, caja=(.62, .93, .62))
caja_mil(5.2, 0, 6.0, .06); caja_mil(5.25, .30, 6.05, PI); caja_mil(6.1, 0, 5.9, -.1); caja_mil(5.9, .30, 5.95, .2); choque(4.7, 6.6, 0, .62, 5.6, 6.35); poner('carretilla', 10.4, .35, 0, caja=(.6, 1.4, .5), opaca=False); poner('baulmil', -7.6, 4.6, .4, caja=(1.3, .46, .8)); poner('baulmil', -7.55, 4.62, .5, y=.455); choque(-8.25, -6.95, 0, .92, 4.2, 5.0)
# Caseta del vigilante
m = Marco((7.4, 0, 20.6), 0); K = tinte('8d978f', 1.7)
for q in ((-1.1, 1.1, 0, 1.0, .95, 1.0), (-1.1, 1.1, 0, 1.0, -1.0, -.95), (1.05, 1.1, 0, 1.0, -.95, .95), (-1.1, -1.05, 0, 1.0, .05, .95), (-1.1, 1.1, 2.05, 2.25, -1.0, 1.0)): T.pieza('metal', 'M', .8); T.caja(m, *q, .008, '', K, esc=2)
T.pieza('metal', 'M', .7); T.caja(m, -1.3, 1.3, 2.25, 2.33, -1.2, 1.2, .02, '', FR, esc=2)
for x, z in ((-1.07, -.97), (1.07, -.97), (-1.07, .97), (1.07, .97), (-1.07, .05)): T.pieza('metal', 'V'); T.caja(m, x-.035, x+.035, 0, 2.1, z-.035, z+.035, .005, '', K, esc=2)
lampara(Marco((7.4, 2.0, 20.6)), 'on', 2.06, L=.45, luz=(74, 62, 38)); T.pieza('madera', 'V'); T.caja(m, -.2, 1.04, .82, .87, -.94, -.45, .006, '', MAD, esc=3.58); poner('jaba', 7.62, 20.95, .4); poner('bidon', 8.1, 19.95, .3, y=.872, esc=.8); bloque_choque(m, -1.1, 1.1, 0, 2.3, -1.0, 1.0)
# Grúa de puerto: pórtico, torre y pluma
g0 = np.array([17.6, 0, 18.4]); AM = tinte('b08a2a', 1.7)
for dx in (-1.8, 1.8):
    for dz in (-1.8, 1.8): viga(g0+[dx, 0, dz], g0+[dx*.72, 5.2, dz*.72], .36, .28, AM, arriba=(1, 0, 0)); T.pieza('metal', 'V'); T.caja(Marco(g0+[dx, 0, dz]), -.35, .35, 0, .22, -.24, .24, .02, 'y-', OSC, esc=2); choque(g0[0]+dx-.3, g0[0]+dx+.3, 0, 5, g0[2]+dz-.3, g0[2]+dz+.3)
for a, b in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): p, q = g0+[a[0]*1.36, 5.05, a[1]*1.36], g0+[b[0]*1.36, 5.05, b[1]*1.36]; viga(p, q, .34, .24, AM); barra(g0+[a[0]*1.75, .5, a[1]*1.75], g0+[b[0]*1.42, 4.4, b[1]*1.42], .05, AM, 5)
T.pieza('metal', 'V'); T.torno(Marco(g0+[0, 5.2, 0]), [(1.0, 0), (1.0, .35), (.8, .4), (.8, .6)], 24, OSC, 2, suave=30); T.caja(Marco(g0+[0, 5.8, 0], .5), -1.1, 1.1, 0, 2.0, -1.5, 1.6, .05, '', AM, esc=2); c = Marco(g0+[0, 5.8, 0], .5); T.pieza('esmalte', 'V'); T.caja(c, .55, 1.65, .5, 2.4, -2.5, -1.2, .04, '', tinte('c9cdc9', 1.6), esc=1); T.pieza('vidrio', 'V'); T.panel(c.en((1.1, 1.65, -2.51), PI), -.45, .45, -.5, .5, 0, (.012, .018, .022, 1), nx=2, ny=2); T.panel(c.en((.54, 1.65, -1.85), -PI/2), -.5, .5, -.5, .5, 0, (.012, .018, .022, 1), nx=2, ny=2)
A, Bp = c.p((-.35, 1.2, -1.4)), c.p((-.35, 10.4, -12.6)); lat = c.d((1, 0, 0)); d = Bp-A; up = np.cross(d, lat); up /= np.linalg.norm(up)
for i in range(13):                                          # pluma en celosía
    t0, t1 = i/13, (i+1)/13; w = lambda t: .45-.27*t; C = lambda t: [A+d*t+lat*s*w(t)+up*u*w(t) for s, u in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; p, q = C(t0), C(t1)
    for k in range(4): barra(p[k], q[k], .045, AM, 4); barra(p[k], q[(k+1) % 4], .022, AM, 4)
barra(c.p((-.35, 4.6, 1.0)), Bp, .02, OSC, 5); barra(c.p((-.35, 2.0, .9)), c.p((-.35, 4.7, 1.0)), .09, AM, 6); barra(Bp, Bp-[0, 9.0, 0], .014, OSC, 5); T.pieza('metal', 'V'); T.torno(Marco(Bp-[0, 9.5, 0]), [(0, 0), (.16, .08), (.16, .4), (.05, .52), (0, .52)], 12, AM, 2); T.pieza('acero', 'V'); T.tubo(curva([Bp-[0, 9.45, 0], Bp-[0, 9.75, 0], Bp+[.10, -9.92, 0], Bp+[.2, -9.75, 0], Bp+[.17, -9.62, 0]], 5), .028, 7, tinte('5a5f60', 1.)); T.pieza('emisivo', 'V', grupo=1); T.torno(Marco(Bp+[0, .2, 0]), [(0, 0), (.09, .03), (.09, .16), (0, .2)], 8, (18, 1.1, .4, 1), suave=60)
camara(P.en('n', 11.4, 3.4, .16), 'muelle2', -.45); objeto('luzseg', P.en('n', -14.5, 3.6, .16)); objeto('luzseg', P.en('n', 4.4, 3.6, .16)); poner('cajazul', -10.55, .55, .12, caja=(.5, .42, .66)); poner('cajazul', -10.52, .57, .02, y=.41); poner('balon', 3.2, .4, 0); poner('balon', 3.6, .42, 1.)

guarda('muelle', charcos=[(-5.6, 2.2, 1.6, 1.), (-1.0, 9.2, 2.4, 1.), (3.6, 15.4, 2.2, 1.), (-6.4, 16.6, 2.0, 1.), (9.4, 9.6, 2.2, .95), (-19.2, 11.4, 1.8, .95), (1.2, 21.6, 1.8, 1.), (14.4, 11.6, 2.0, .95), (-9.6, 3.0, 1.4, .9), (.8, 34.0, 1.6, .8), (-1.4, 43.0, 1.5, .8)], humedad=.52, chorros=[('muelle', 'n', -17.6, 2.2, '003'), ('muelle', 'n', 2.9, 1.6, '001'), ('muelle', 'n', 14.6, 2.0, '006')],
  cielo='abierto', cielo_k=.062, luna=dict(dir=[.75, -.625, -.217], r=.045, L=[1.15, 0, 0]), extra=dict(mar=True, lluvia=[-60, 60, .15, 90]),
  salas=[dict(id='muelle', exterior=1, caja=[-300, 300, 0, 300, -300, 300], area=[-22.5, 22.5, .15, 60], sondas=dict(p=[-2.0, 1.7, 7.0], d=[1.0, 0, 15.0], n=3), malla=dict(x=[-20.5, -17.2, -12.9, -8.6, -5.8, -2.6, .4, 3.2, 6.0, 9.4, 13.9, 17.4, 20.8], y=[.4, 1.4, 2.6, 5.0], z=[.8, 3.0, 5.4, 7.0, 10.2, 13.0, 15.0, 17.8, 20.6, 22.8, 27, 32, 37, 42, 47]), niebla=[.0125, .0022, 1., .062], aire=[.0110, .0140, .0180])])
