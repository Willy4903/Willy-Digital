"""Sala de servidores y núcleo NEREA. Uso: python3 servidores.py (deja escena_servidores.npz y luces_servidores.json)"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from contextlib import nullcontext
S = Sala('servidores', -17.85, 1.85, -45.85, -28.15, 4.5); VS = {'s': [(-9, 1.6, 2.4)], 'e': [(-40, 2.0, 2.4)]}; EJE = -9.0
NEGRO, FRIO = tinte('2b3236', 2.), (72, 98, 112); led = lambda c: (*c, 1)
VERDE_L, AZUL_L, AMBAR_L, CIAN = (.10, 2.6, .55), (.12, .75, 3.4), (3.0, 1.15, .06), (.30, 2.2, 3.4)

# ---------- Casco: paneles de acero, viga perimetral y concreto arriba ----------
S.muros(VS, mat='techo', esc=(3, 3), col=tinte('8d8f8c', 1.6), prio=.6); S.piso('losa', (1.2, 1.2), 3.6); S.techo([-13.4, -9.0, -4.6], viga=(.18, .34))
for l in 'nsoe':
    a, b = S.lim(l); m = getattr(S, l); q = [(S.pos(l, c)-w/2-.09, S.pos(l, c)+w/2+.09) for c, w, h in VS.get(l, [])]; n = round((b-a)/1.2); X = np.linspace(a, b, n+1)
    for u, v in zip(X[:-1], X[1:]):
        for p, r in libres(u, v, q): T.pieza('esmalte', 'M', .8); T.caja(m, p+.004, r-.004, .12, 3.0, 0, .03, .006, 'z-', tinte('8b999d', 1.7), esc=1)
    for c, w, h in VS.get(l, []): T.pieza('esmalte', 'M', .8); c = S.pos(l, c); T.caja(m, c-w/2-.09, c+w/2+.09, h+.09, 3.0, 0, .03, .006, 'z-', tinte('8b999d', 1.7), esc=1)
    T.pieza('techo', 'M', .7); T.caja(m, a, b, 3.0, 3.22, 0, .12, .012, 'z-', tinte('5d6260', 1.4), esc=3)
    for u, v in libres(a, b, q): T.pieza('metal', 'M', .6); T.caja(m, u, v, 0, .12, 0, .035, .006, 'z- y-', NEGRO, esc=2)
puerta(S.en('s', -9), 'salidaB', None, id='servidores', lado=-1, letrero=False, col=tinte('41565f')); puerta(S.en('e', -40), 'hangar', 'p13', w=2.0, id='hangar', col=tinte('41565f'))

# ---------- Bastidores ----------
def equipo(m, x0, x1, y0, y1, z, g):
    """Un equipo de rack: frente, asas, bahías o rejilla y sus testigos."""
    h = y1-y0; c = tinte(['39424a', '23292e', '4a545a', '2c3438', '69757b'][g.integers(5)], 2.); T.pieza('esmalte', 'V'); d = g.uniform(-.006, .008); T.caja(m, x0, x1, y0+.002, y1-.002, z-.02, z+d, .0018, 'z- x- x+', c, esc=1); z += d; t = g.integers(4); T.pieza('caucho', 'V'); w = x1-x0
    if t == 0 and h > .07: n = int(w/.055); [(T.panel(m, x0+.03+i*(w-.06)/n, x0+.03+(i+1)*(w-.06)/n-.005, y0+.010, y1-.010, z+.0012, tinte('4a5358', 1.1)), T.panel(m, x0+.034+i*(w-.06)/n, x0+.03+(i+1)*(w-.06)/n-.012, y0+.014, y0+.014+(h-.028)*.55, z+.0022, tinte('1a1f22', 1.))) for i in range(n)]
    elif t == 1: [T.panel(m, x0+.05, x1-.14, y0+(i+1)*h/(int(h/.014)+1)-.002, y0+(i+1)*h/(int(h/.014)+1)+.003, z+.0012, tinte('050607', 1.)) for i in range(int(h/.014))]
    elif t == 2: [T.panel(m, x0+.05+i*.020, x0+.064+i*.020, y0+h*.3, y0+h*.3+.012, z+.0012, tinte('050607', 1.)) for i in range(int((w-.16)/.020))]
    T.pieza('emisivo', 'V', grupo=5); C = [VERDE_L, VERDE_L, AZUL_L, AMBAR_L, CIAN]
    for i in range(g.integers(3, 9)):
        c = C[g.choice(5, p=[.42, .2, .2, .08, .10])]; u = x1-.024-.014*i if t != 2 else x0+.055+.040*i
        if u > x0+.03 and u < x1-.012: v = y0+h*(.72 if t == 2 else .5); T.panel(m, u-.0045, u+.0045, v-.0045, v+.0045, z+.0075 if t == 0 else z+.0016, led(c))
def hilera(x, z0, n, frente, sem):
    """n bastidores en fila a lo largo de z desde z0 hacia el norte; `frente` mira al este (+1) o al oeste (-1)."""
    g = np.random.default_rng(sem); w, h, f = .60, 2.10, 1.0; L = n*w; m = Marco((x-frente*f/2, 0, z0-L/2), frente*PI/2); a = -L/2
    T.pieza('esmalte', 'M', .5); T.caja(m, a, a+L, .04, h, 0, f-.09, .006, 'z+ y-', NEGRO, esc=1)
    for u, sg in ((a, -1), (a+L, 1)):                        # tapas laterales de los extremos, con sus cerrojos y rejillas
        q = Marco(m.p((u, 0, f/2)), m=m.R@np.array([[0, 0, sg], [0, 1, 0], [-sg, 0, 0]], float))
        for y0, y1 in ((.10, 1.06), (1.08, h-.04)): T.pieza('esmalte', 'M', .7); T.caja(q, -f/2+.05, f/2-.12, y0, y1, 0, .014, .005, 'z-', NEGRO, esc=1); T.pieza('caucho', 'V'); [T.panel(q, -.16, .16, y1-.10-.016*k, y1-.093-.016*k, .0148, tinte('050607', 1.)) for k in range(5)]; T.pieza('acero', 'V'); [T.torno(ACOST(q, (x, (y0+y1)/2, .014)), [(.014, 0), (.014, .003), (0, .003)], 10, tinte('8d9495', 1.)) for x in (-f/2+.10, f/2-.17)]
    for i in range(n+1): T.pieza('esmalte', 'V'); u = a+i*w; T.caja(m, u-.022, u+.022, .04, h, f-.09, f, .004, 'z- y-', NEGRO, esc=1)
    T.pieza('esmalte', 'M', .5); T.caja(m, a, a+L, h-.05, h, f-.09, f-.004, .004, 'z- x- x+', NEGRO, esc=1); T.pieza('esmalte', 'M', .5); T.caja(m, a, a+L, 0, .05, .02, f-.02, .004, 'z- y-', tinte('14181a', 1.4), esc=1)
    for i in range(n):
        u, v = a+i*w+.024, a+(i+1)*w-.024; k = g.random()
        if k < .30:                                          # puerta perforada: solo se adivinan los testigos
            T.pieza('franjas', 'V'); T.panel(m, u, v, .06, h-.055, f-.012, tinte('5b666b', 1.1), uv=(0, .255, 2.4, .495), nx=1, ny=1); T.pieza('esmalte', 'V'); [T.caja(m, *q, f-.018, f-.002, .003, 'z-', NEGRO, esc=1) for q in ((u, u+.03, .06, h-.055), (v-.03, v, .06, h-.055), (u+.03, v-.03, .06, .10), (u+.03, v-.03, h-.095, h-.055))]; T.pieza('acero', 'V'); T.caja(m, v-.026, v-.008, .98, 1.14, f-.002, f+.014, .003, 'z-')
            T.pieza('emisivo', 'V', grupo=5)
            for _ in range(26): c = [VERDE_L, AZUL_L, CIAN][g.integers(3)]; p, q = g.uniform(u+.05, v-.05), .12+.0445*g.integers(0, 42); T.panel(m, p-.0042, p+.0042, q-.0042, q+.0042, f-.010, led(np.array(c)))
            continue
        T.pieza('caucho', 'V'); T.panel(m, u, v, .05, h-.05, f-.075, tinte('07090a', 1.)); y = .07
        while y < h-.10:
            if g.random() < .13: y += .0445*g.integers(1, 5); continue
            q = .0445*g.choice([1, 1, 2, 2, 3, 4]); 
            if y+q > h-.06: break
            equipo(m, u, v, y, y+q, f-.030, g); y += q
        if g.random() < .45:                                 # mazo de cables de red por un costado
            s = 1 if g.random() < .5 else -1; e = v-.03 if s > 0 else u+.03; T.pieza('caucho', 'V'); c0 = ['2b5a8c', 'c9a227', '1d6b52', 'a9b0ae'][g.integers(4)]
            for j in range(2): y0 = g.uniform(.4, 1.0); y1 = g.uniform(1.3, 1.95); T.tubo(curva([m.p((e-s*.16, y0, f-.025)), m.p((e-s*.05, y0+.05, f+.012)), m.p((e+j*.006, (y0+y1)/2, f+.008)), m.p((e-s*.05, y1-.05, f+.012)), m.p((e-s*.18, y1, f-.025))], 3), .0035, 4, tinte(c0, 1.3))
    bloque_choque(m, a, a+L, 0, h, 0, f)
XS = [(-16.55, 1), (-13.75, -1), (-12.55, 1), (-5.45, -1), (-4.25, 1), (-1.45, -1)]; TZ = [(-31.7, 6), (-36.9, 6)]
for i, (x, fr) in enumerate(XS):
    for j, (z, n) in enumerate(TZ): hilera(x, z, n-(i == 5 and j == 1)*2, fr, 100+i*7+j)
hilera(-10.95, -31.7, 5, 1, 171); hilera(-10.95, -37.5, 5, 1, 173); hilera(-7.05, -31.7, 5, -1, 177); hilera(-7.05, -37.5, 5, -1, 179)
# Bandejas de cables sobre las hileras, con bajadas
for i, x in enumerate((-16.55, -13.15, -10.95, -7.05, -4.85, -1.45)): charola((x, -30.4), (x, -44.6), 2.72, .40, 7, 50+i, 2.9, 4.5, fino=True)
for z in (-30.7, -42.2): charola((-17.6, z), (1.6, z), 2.98, .50, 7, 60, 3.1, 4.5, fino=True)
g = np.random.default_rng(5)
for x in (-16.55, -13.15, -10.95, -7.05, -4.85, -1.45):
    for z in np.arange(-32.3, -40.4, -1.9):
        for j in range(2): cuelga((x+.05*j, 2.74, z+.06*j), (x+g.uniform(-.2, .2), 2.10, z-.25+g.uniform(-.1, .1)), .10, .009, ['1b1d1e', '26384a'][j], 9)
# Guías de luz en el piso del pasillo central y tiras al pie de NEREA
for x in (-10.32, -7.68): T.pieza('acero', 'V'); T.caja(MUNDO, x-.03, x+.03, 0, .012, -41.0, -29.4, .003, 'y-', tinte('6f7678', 1.)); T.pieza('emisivo', 'V', grupo=1); [T.panel(Marco((x, .0135, z), m=SUELO), -.012, .012, -.55, .55, 0, led((.5, 2.4, 3.4))) for z in np.arange(-30.1, -41, -1.3)]; luces.append(dict(tipo='rect', c=[x, .03, -35.2], u=[.014, 0, 0], v=[0, 0, 5.6], n=[0, 1, 0], L=[10, 40, 58], grupo=0))

# ---------- Núcleo NEREA ----------
T.pieza('esmalte', 'M'); T.caja(MUNDO, -12.6, -5.4, 0, .16, -45.85, -41.7, .012, 'y- z-', tinte('394347', 1.6), esc=1); choque(-12.6, -5.4, 0, .16, -45.85, -41.7); T.pieza('franjas', 'M', .8); T.panel(Marco((0, .1615, 0), m=SUELO), -12.55, -5.45, 41.75, 41.93, 0, uv=(0, .755, 9, .995))
m = Marco((EJE, .16, -45.82), 0); hN = 2.05
for i in range(8):                                           # torres negras con una junta de luz entre cada dos
    u = -3.2+i*.80; T.pieza('esmalte', 'M', .9); T.caja(m, u+.022, u+.778, 0, hN, 0, .95, .014, 'z- y-', tinte('171b1e', 1.7), esc=1); T.pieza('vidrio', 'V'); T.panel(m, u+.09, u+.71, .18, hN-.14, .9515, (.010, .013, .016, 1), nx=2, ny=6); T.pieza('emisivo', 'V', grupo=5); q = np.random.default_rng(300+i)
    for k in range(70): a, b = u+.13+.026*q.integers(0, 21), .24+.045*q.integers(0, 36); T.panel(m, a, a+.012, b, b+.006, .953, led(np.array(CIAN if q.random() < .75 else AZUL_L)*q.uniform(.3, 1)))
for i in range(9): u = -3.2+i*.80; T.pieza('emisivo', 'V', grupo=1); T.panel(m, u-.020, u+.020, .05, hN-.05, .90, led((.35, 2.3, 3.5)), ny=5)
for u in (-1.9, 1.9): luces.append(dict(tipo='rect', c=[EJE+u, 1.15, -44.80], u=[1.2, 0, 0], v=[0, .9, 0], n=[0, 0, 1], L=[2.2, 11, 16], grupo=0))
T.pieza('esmalte', 'M', .8); T.caja(m, -2.30, 2.30, 2.18, 4.26, .30, .42, .012, 'z-', tinte('1c2124', 1.6), esc=1); q, uv = rotulo('nerea'); T.pieza('letreroLuzB', 'V'); T.panel(m, -2.16, 2.16, 2.14+.02, 2.14+.02+2.156-.06, .4215, (1.25, 1.25, 1.25, 1), uv=uv, nx=6, ny=3); luces.append(dict(tipo='rect', c=[EJE, 3.35, -45.36], u=[2.1, 0, 0], v=[0, 1.0, 0], n=[0, 0, 1], L=[2.6, 7.5, 9.5], grupo=0))
for u in (-1.6, 1.6): T.pieza('acero', 'V'); T.tubo([m.p((u, 4.26, .36)), m.p((u, 4.32, .36)), m.p((u, 4.34, .36))], .02, 8)
# Consola de mando con su palanca de corte
c = Marco((EJE, .16, -43.05), 0); T.pieza('esmalte', 'M')
for q in ((-1.35, 1.35, .70, .76, -.42, .42), (-1.35, -1.27, 0, .70, -.36, .36), (1.27, 1.35, 0, .70, -.36, .36), (-1.27, 1.27, .08, .70, -.36, -.32)): T.pieza('esmalte', 'M'); T.caja(c, *q, .010, 'y-' if q[2] else 'y-', tinte('2b3236', 1.7), esc=1)
for g_, (u, an) in enumerate(((-.82, .35), (.0, .0), (.82, -.35))): pantalla(c.en((u, 1.10, -.16), an), 'terminal' if g_ != 1 else 'nerea', .52 if g_ != 1 else .60, .39 if g_ != 1 else .30, 1.2)
for u, an in ((-.62, .2), (.55, -.15)): teclado(c.en((u, .762, .18), an))
T.pieza('esmalte', 'V'); T.caja(c, -.14, .14, .76, .84, .06, .34, .008, 'y-', tinte('c9a227', 1.7), esc=1); T.pieza('franjas', 'V'); T.caja(c, -.155, .155, .76, .785, .05, .35, .003, 'y-', uv=uv_fr(2, .3))
with movil('palanca'): T.pieza('esmalte', 'V'); T.torno(c.en((0, .84, .20)), [(.020, 0), (.020, .035), (.055, .045), (.062, .062), (.055, .082), (0, .088)], 20, tinte('a5281e', 1.9), 1, suave=35)
bloque_choque(c, -1.36, 1.36, 0, .80, -.42, .42); poner('silla', -10.0, -42.25, PI+.5, y=.16, caja=(.6, .88, .6), opaca=False); cartel(S.en('n', -14.6).en((0, 0, .031)), 'nereaE', -1.5, 1.5, 1.7, 2.40)

# ---------- Aire acondicionado, tableros y detalles ----------
def cifras(m, x, y, a, t, z, col):
    """Dígitos de siete segmentos hechos con paneles luminosos."""
    S = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}; w, g = a*.52, a*.11
    P = dict(a=(g, w-g, a-g, a), d=(g, w-g, 0, g), g=(g, w-g, a/2-g/2, a/2+g/2), f=(0, g, a/2+g/3, a-g*.6), b=(w-g, w, a/2+g/3, a-g*.6), e=(0, g, g*.6, a/2-g/3), c=(w-g, w, g*.6, a/2-g/3))
    for i, k in enumerate(t): [T.panel(m, x+i*a*.72+P[q][0], x+i*a*.72+P[q][1], y+P[q][2], y+P[q][3], z, col) for q in S[k]]
def clima(m, w=1.9, h=2.05, f=.82, id='', grados='18'):
    T.pieza('esmalte', 'M', .8); T.caja(m, -w/2, w/2, .05, h, 0, f, .012, 'z- y-', tinte('8b979a', 1.6), esc=1); T.pieza('esmalte', 'M', .5); T.caja(m, -w/2+.02, w/2-.02, 0, .05, .02, f-.03, 0, 'z- y- y+', NEGRO, esc=1); T.pieza('esmalte', 'V')
    for i in range(3): a, b = -w/2+.06+i*(w-.12)/3, -w/2+.06+(i+1)*(w-.12)/3; T.caja(m, a+.008, b-.008, .14, h-.52, f-.002, f+.010, .003, 'z-', tinte('8b979a', 1.6), esc=1); [T.caja(m, a+.03, b-.03, y, y+.018, f+.009, f+.014, .001, 'z-', tinte('454f53', 1.5), esc=1) for y in np.arange(.22, h-.62, .045)]
    T.pieza('caucho', 'V'); T.caja(m, -.20, .20, h-.40, h-.14, f, f+.008, .002, 'z-', tinte('0b0e10', 1.)); T.panel(m, -.168, .048, h-.372, h-.188, f+.0085, tinte('04181d', 1.))
    with (movil(id) if id else nullcontext()): T.pieza('emisivo', 'V', grupo=1); cifras(m, -.150, h-.345, .125, grados, f+.0095, led((.25, 1.7, 2.1))); [T.panel(m, .008+i*.012, .016+i*.012, h-.345, h-.345+.030*(i+1), f+.0095, led((.15, 1.0, 1.3))) for i in range(3)]
    T.pieza('emisivo', 'V', grupo=5); [T.panel(m, .08+i*.03, .092+i*.03, h-.29, h-.278, f+.009, led([VERDE_L, AMBAR_L, AZUL_L][i])) for i in range(3)]; bloque_choque(m, -w/2, w/2, 0, h, 0, f)
clima(S.en('e', -33.4)); clima(S.en('e', -36.4), id='frioB', grados='16'); clima(S.en('n', -15.6), id='frioA', grados='16'); clima(S.en('n', -2.2)); clima(S.en('s', -14.6))
for z in (-33.4, -36.4): T.pieza('esmalte', 'M', .6); T.caja(S.en('e', z), -.62, .62, 2.05, 3.9, .12, .68, .008, 'y-', tinte('9aa3a3', 1.4), esc=1)
tuberia([(-17.62, 4.0, -45.8), (-17.62, 4.0, -28.2)], .11, AZUL, bridas=(4.2, 11.0)); tuberia([(-17.30, 3.86, -45.8), (-17.30, 3.86, -28.2)], .07, VERDE, lados=12, bridas=(6.0, 13.0)); [soporte((-17.8, z), (-17.1, z), 3.78, 4.5) for z in np.arange(-44, -28.5, 2.9)]
for x, z, e in ((-15.15, -33.5, 'on'), (-15.15, -39.0, 'on'), (-11.75, -33.0, 'on'), (-11.75, -39.0, 'no'), (EJE, -30.0, 'on'), (EJE, -35.5, 'on'), (EJE, -40.2, 'no'), (-6.25, -33.0, 'no'), (-6.25, -39.0, 'on'), (-2.85, -33.5, 'on'), (-2.85, -39.2, 'parpadeo'), (-15.4, -43.6, 'on'), (-2.6, -43.6, 'on'), (.6, -40.0, 'on')): lampara(Marco((x, 3.62, z), PI/2 if x != EJE else 0), e, 4.5, luz=FRIO)
objeto('gabinete', Marco((-6.95, .02, -28.42), PI)); objeto('gabinete', Marco((-6.40, .02, -28.42), PI)); choque(-7.25, -6.1, 0, 1.15, -28.7, -28.15); objeto('tablero', S.en('s', -5.4, 1.55, .078)); bajante(S.en('s', -5.4), 1.82, 4.4); objeto('extintor', S.en('s', -11.0, .62, .115)); placa(S.en('s', -11.0), 'extintor', 0, 1.62, .21, .294, z=.03); placa(S.en('s', -7.6), 'alta', 0, 1.62, .24, .32, z=.03); placa(S.en('s', -10.4), 'ruido', 0, 1.62, .26, .26, z=.03)
panel_alarma(S.en('s', -12.2, 0, .03)); panel_alarma(S.en('e', -42.4, 0, .03)); baliza(S.en('n', -13.0, 3.4)); baliza(S.en('s', -3.0, 3.4)); camara(S.en('n', -5.6, 2.75, .03), 'servidores1', -.35); camara(S.en('s', .9, 2.7, .03), 'servidores2', .5)
poner('carrito', -13.9, -29.1, .1, caja=(1.3, .96, .8), opaca=False); objeto('portatil', Marco((-14.15, .865, -29.1), PI+.2))
with movil('cs'): objeto('municion', Marco((-13.55, .865, -29.02), .3)); objeto('municion', Marco((-13.52, .865, -29.2), -.2))
poner('carton', -16.9, -29.0, .3, caja=(.44, .34, .5)); poner('carton', -17.2, -29.6, -.2, caja=(.44, .34, .5)); poner('carton', -16.95, -29.1, .1, y=.33); objeto('escalerilla', Marco((1.30, 0, -29.3), -PI/2)); choque(1.05, 1.6, 0, 2.1, -29.7, -28.9)
# Baldosa levantada: se ve el entrepiso con cables
T.pieza('esmalte', 'V'); T.caja(Marco((-6.9, 0, -30.2), .4), -.29, .29, 0, .035, -.29, .29, .004, 'y-', tinte('8a9295', 1.5), esc=1); T.pieza('acero', 'V'); q = Marco((-6.9, .035, -30.2), .4); [T.torno(q.en((x, 0, 0)), [(.055, 0), (.055, .006), (.03, .02), (.012, .03), (.012, .08), (0, .08)], 14, tinte('2a2d2e', 1.4)) for x in (-.13, .13)]; T.tubo(q.p([(-.13, .075, 0), (0, .078, 0), (.13, .075, 0)]), .010, 7, tinte('2a2d2e', 1.4))

guarda('servidores', charcos=[(-9.2, -28.9, .9, .55), (-14.9, -42.8, 1.2, .75), (.3, -39.8, 1.0, .6)], humedad=.10, chorros=[],
  salas=[dict(id='servidores', caja=[-17.85, 1.85, 0, 4.5, -45.85, -28.15], sondas=dict(p=[EJE, 1.7, -30.2], d=[0, 0, -4.1], n=4), malla=dict(x=[-17.3, -15.15, -13.15, -11.7, -9.9, -8.1, -6.3, -4.85, -2.85, -.5, 1.4], y=[.4, 1.4, 2.4, 3.6], z0=-45.0, nz=13, dz=1.36), niebla=[.024, .0026, .8, .062], aire=[.016, .034, .046])], extra=dict(potencia='servidores'))
