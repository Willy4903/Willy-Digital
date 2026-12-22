"""Sala de guardia y laboratorio de balizas. Uso: python3 control.py (deja escena_control.npz y luces_control.json)"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *

# ---------- Sala de guardia ----------
G = Sala('guardia', .15, 14.85, -16.85, -9.15); VG = {'s': [(6, 1.6, 2.4)], 'n': [(12, 1.6, 2.4)]}; PX = [4.0, 8.4]
G.muros(VG, {'n': PX, 's': PX}); G.zocalos(VG, salvo={l: [(x-.15, x+.15) for x in PX] for l in 'ns'}); G.piso('piso', (5.4, 2.7), 3.9); G.techo(PX+[12.6])
for x in PX: pilastra(G.n, x); pilastra(G.s, -x)
puerta(G.en('s', 6), 'salidaB', None, id='guardia', lado=-1, letrero=False); puerta(G.en('n', 12), 'laboratorio', 'p12', id='taquilla')
for x, z, e, g in ((6.3, -12.6, 'on', 0), (10.6, -12.8, 'on', 0), (13.4, -12.8, 'on', PI/2), (2.6, -15.4, 'parpadeo', 0)): lampara(Marco((x, 2.66, z), g), e)
# Puesto de vigilancia: seis pantallas y dos terminales, de espaldas a la puerta
m = G.en('o', -12.6); mesa(m.en((0, 0, .46)), 3.3, .84, .76, tapa=tinte('59666a', 1.7), repisa=False); T.pieza('metal', 'V')
for x in (-1.14, 1.14): T.caja(m, x-.03, x+.03, .76, 2.16, .06, .12, .004, '', OSC, esc=2)
for y in (.98, 1.52, 2.10): T.caja(m, -1.17, 1.17, y-.02, y+.02, .07, .11, .004, '', OSC, esc=2)
for i in range(6): pantalla(m.en((-.74+(i % 3)*.74, 1.79-(i//3)*.545, .185), m=[[1, 0, 0], [0, math.cos(.10*(1 if i < 3 else 0)), math.sin(.10*(1 if i < 3 else 0))], [0, -math.sin(.10*(1 if i < 3 else 0)), math.cos(.10*(1 if i < 3 else 0))]]), f'cam{i+1}', .60, .45, 1.15, pie=False)
pantalla(m.en((-1.30, 1.02, .46), .45), 'terminal', .40, .30, 1.2); pantalla(m.en((1.32, 1.02, .46), -.45), 'terminal', .40, .30, .8); teclado(m.en((-1.05, .762, .68), .3)); teclado(m.en((.12, .762, .66), -.04)); teclado(m.en((1.05, .762, .68), -.35))
objeto('radio', m.en((.62, .762, .52), -.2), .92); objeto('libretas', m.en((-.42, .762, .64), .3)); objeto('flexo', m.en((1.52, .85, .30), -.6)) ; poner('silla', 1.62, -12.35, -PI/2+.25, caja=(.6, .88, .6), opaca=False); T.pieza('caucho', 'V')
for j in range(5): T.tubo(curva([m.p((-.9+j*.42, .95, .05)), m.p((-.8+j*.40, .55, .06)), m.p((-.5+j*.3, .25, .10)), m.p((-.2+j*.1, .03, .16)), m.p((.2+j*.05, .02, .9))], 6), .007, 5, tinte('17191a', 1.))
# Armero: la escopeta la dibuja el juego
m = G.en('e', -11.9); acer = tinte('4b5850', 1.6); T.pieza('metal', 'M'); T.caja(m, -.95, .95, 0, 2.0, 0, .03, .003, 'z-', acer, esc=2)
for q in ((-.95, -.91, 0, 2.0), (.91, .95, 0, 2.0), (-.91, .91, 1.96, 2.0), (-.91, .91, 0, .10)): T.pieza('metal', 'M', .8); T.caja(m, *q, .03, .42, .004, '', acer, esc=2)
for y in (.62, 1.18): T.pieza('metal', 'V'); T.caja(m, -.90, .90, y, y+.05, .03, .16, .004, '', OSC, esc=2); [T.caja(m, x-.012, x+.012, y+.05, y+.12, .10, .16, .003, '', tinte('3a2f26', 1.4), esc=2) for x in np.arange(-.75, .8, .25)]
for g in (-1, 1):                                            # puertas de malla, abiertas
    q = m.en((g*.93, 0, .42), g*1.85); w = -g*.90; a, b = min(0, w), max(0, w); T.pieza('metal', 'V'); [T.caja(q, *r, -.012, .012, .003, '', acer, esc=2) for r in ((a, b, .03, .07), (a, b, 1.93, 1.97), (a, a+.035, .07, 1.93), (b-.035, b, .07, 1.93), (a, b, .98, 1.02))]
    T.pieza('acero', 'V'); [T.tubo([q.p((x, .06, 0)), q.p((x, 1.0, 0)), q.p((x, 1.94, 0))], .003, 4, tinte('8a908c', 1.)) for x in np.arange(a+.09, b-.05, .075)]
bloque_choque(m, -.97, .97, 0, 2.0, 0, .42); 
with movil('armero'): poner('municion', 14.62, -12.5, .2, y=.10); poner('municion', 14.60, -12.36, -.1, y=.10); poner('municion', 14.62, -11.5, 1.4, y=.10)
poner('baulmil', 14.45, -14.55, PI/2+.03, caja=(1.25, .46, .54)); poner('baulmil', 14.47, -14.50, PI/2-.04, y=.455); choque(14.18, 14.85, 0, .92, -15.15, -13.9)
# Mesa del turno, casilleros y tableros
mesa(Marco((8.6, 0, -12.9), .06), 1.7, .95, .76, repisa=False); poner('silla', 7.45, -12.7, PI/2+.3, caja=(.6, .88, .6), opaca=False); poner('silla', 9.72, -13.15, -PI/2+.2, caja=(.6, .88, .6), opaca=False); poner('banqueta', 8.7, -14.0, .4, caja=(.46, .46, .46), opaca=False)
for x, z, r in ((8.15, -12.7, .3), (9.05, -13.1, 1.2)): q = Marco((x, .762, z), r); T.pieza('techo', 'V'); T.torno(q, [(0, .004), (.034, .004), (.040, .012), (.040, .092), (.036, .094), (.036, .016), (0, .016)], 16, tinte('b8c2bd', 1.7), 1, suave=30); T.tubo(q.p(curva([(.039, .076, 0), (.066, .072, 0), (.068, .036, 0), (.039, .028, 0)], 5)), .005, 6, tinte('b8c2bd', 1.7))
objeto('libretas', Marco((8.62, .762, -12.62), .8)); 
with movil('cm'): objeto('municion', Marco((8.95, .762, -12.62), .5)); objeto('municion', Marco((9.08, .762, -12.55), .62))
objeto('cajaherr', Marco((8.0, .762, -13.18), -.3), .8); T.pieza('letrerosB', 'V'); T.panel(Marco((8.55, .7625, -13.05), m=Marco((0, 0, 0), .3).R@np.array(SUELO, float)), -.17, .17, -.12, .12, 0, (.9, .9, .9, 1), uv=rotulo('plano')[1])
casilleros(G.en('n', 1.95), 8, 5, abiertos=(4,), sem=8); casilleros(G.en('n', 6.2), 8, 13, col=tinte('5d6a5c', 1.7), sem=9); corcho(G.en('s', 2.4, 1.6), 1.7, 1.0, [('carta', -.80, -.40, .92), ('calendario', .20, -.05, .27), ('seguridad', .52, -.32, .26), ('aviso', .22, -.44, .22)]); m = G.en('s', 10.4, 1.62); T.pieza('metal', 'V'); T.caja(m, -.85, .85, -.60, .60, 0, .02, .006, 'z-', tinte('8f9897', 1.7), esc=2); cartel(m, 'plano', -.80, .80, -.56, .56, .0212)
objeto('extintor', G.en('s', 7.45, .62, .085)); placa(G.en('s', 7.45), 'extintor', 0, 1.62, .21, .294); panel_alarma(G.en('s', 4.6)); baliza(G.en('n', 9.6, 2.45)); objeto('reloj', G.en('n', 9.2, 2.05)); poner('tacho', 9.7, -16.45, .3, caja=(.6, .92, .55)); poner('cajazul', 13.9, -9.62, .05, caja=(.5, .42, .66)); poner('jaba', 13.9, -9.55, .2, y=.41); poner('banca', 12.6, -9.45, PI, caja=(1.16, .5, .5), opaca=False)
charola((.2, -10.2), (14.8, -10.2), 2.55, .30, 8, 14, evita=[x-.2 for x in PX+[12.6]]); tuberia([(.16, 2.62, -16.5), (14.84, 2.62, -16.5)], .06, VERDE, lados=12, bridas=(3.0, 9.2)); [soporte((x, -16.72), (x, -16.3), 2.558) for x in (2.2, 6.4, 10.6, 13.8)]; objeto('tablero', G.en('e', -16.1, 1.55, .048)); bajante(G.en('e', -16.1), 1.8, 3.0); ventana(G.en('e', -14.6, 2.40), 1.2, .5, 14)

# ---------- Laboratorio ----------
B = Sala('laboratorio', .15, 14.85, -24.85, -17.15); VB = {'s': [(12, 1.6, 2.4)], 'n': [(6, 1.6, 2.4)]}; BX = [4.0, 8.4, 12.6]; TB = tinte('c3cfcb', 1.55)
B.muros(VB, bajo=(1.55, dict(mat='azulejo', esc=(1.27, 1.27), col=TB))); B.piso('piso', (5.4, 2.7), 3.9); B.techo(BX)
for l in 'nsoe':
    a, b = B.lim(l); q = [(B.pos(l, c)-w/2-.08, B.pos(l, c)+w/2+.08) for c, w, h in VB.get(l, [])]
    for u, v in libres(a, b, q): T.pieza('azulejo', 'M', .7); T.caja(getattr(B, l), u, v, 1.54, 1.575, 0, .018, .006, 'z-', tinte('4d7377', 1.7), esc=1.27); curbado(getattr(B, l), u, v)
puerta(B.en('s', 12), 'guardiaB', None, id='taquilla', lado=-1, letrero=False); puerta(B.en('n', 6), 'salidaB', None, id='laboratorio2', lado=-1, letrero=False)
for x, z in ((3.4, -21.1), (7.2, -21.1), (11.0, -21.1)): colgada(x, z)
for x, z, e in ((2.2, -23.6, 'on'), (10.6, -23.6, 'on'), (6.2, -18.4, 'parpadeo'), (13.2, -19.0, 'on')): lampara(Marco((x, 2.66, z)), e)
def cuna(x, z, giro):                                        # caballete de madera que sostiene la boya
    m = Marco((x, 0, z), giro)
    for g in (-1, 1): T.pieza('techo', 'V'); T.caja(m, -.62, .62, .0, .10, g*.36-.06, g*.36+.06, .006, 'y-', MADERA, esc=1.1); T.caja(m, -.10, .10, .10, .62, g*.36-.045, g*.36+.045, .006, 'y-', MADERA, esc=1.1); T.caja(m, -.48, .48, .52, .62, g*.40-.03, g*.40+.03, .006, '', MADERA, esc=1.1)
    for g in (-1, 1): T.caja(m, g*.40-.05, g*.40+.05, .10, .20, -.36, .36, .006, 'y-', MADERA, esc=1.1)
def boya(x, z, giro, n=None, abierta=False):
    """Baliza en armado: la boya real del modelo, con la caja de mando pirata de Talasa y su linterna."""
    cuna(x, z, giro); m = Marco((x, .86, z), giro); objeto('boya', m); choque(x-.55, x+.55, 0, 1.75, z-.55, z+.55); q = m.en((0, .40, .27)); T.pieza('metal', 'V'); T.caja(q, -.13, .13, 0, .34, 0, .11, .008, '', tinte('2f3a3f', 1.7), esc=2); T.pieza('emisivo', 'V')
    for i, c in enumerate(((.1, 3.2, .7), (3.4, .5, .08), (.1, 3.2, .7))): T.caja(q, -.09+i*.05, -.07+i*.05, .28, .295, .11, .115, .001, 'z-', (*c, 1))
    T.pieza('caucho', 'V'); [T.tubo(curva([q.p((-.08+.05*j, .01, .06)), q.p((-.10+.07*j, -.18, .12)), q.p((-.16+.10*j, -.42, .06+.02*j))], 6), .005, 5, tinte(['8c2a22', 'c9a227', '1b1d1e', '2b5a8c'][j], 1.2)) for j in range(4)]
    if n: cartel(q.en((0, .06, .1105)), n, -.12, .12, 0, .1125, .0008, clase='V')
boya(4.6, -21.2, .5, 'b3'); boya(8.5, -21.3, -.7, 'b1'); T.pieza('franjas', 'M', .8)
for x in (4.6, 8.5):
    for q in ((x-1.05, x+1.05, -22.33, -22.27), (x-1.05, x+1.05, -20.13, -20.07), (x-1.05, x-.99, -22.27, -20.13), (x+.99, x+1.05, -22.27, -20.13)): T.pieza('franjas', 'M', .6); u = q[1]-q[0] > q[3]-q[2]; L = max(q[1]-q[0], q[3]-q[2]); T.poli([(q[0], .003, q[3]), (q[1], .003, q[3]), (q[1], .003, q[2]), (q[0], .003, q[2])], [(0, 1, 0)]*4, [(0, .76), (L/.8, .76), (L/.8, .99), (0, .99)] if u else [(0, .76), (0, .99), (L/.8, .99), (L/.8, .76)], BLANCO)
# Bancos de trabajo contra el muro norte y el oeste
def placas(m, n, sem):                                       # tarjetas electrónicas sueltas
    g = np.random.default_rng(sem)
    for i in range(n):
        q = m.en((g.uniform(-.5, .5), 0, g.uniform(-.12, .14)), g.uniform(-1, 1)); a, b = g.uniform(.05, .09), g.uniform(.035, .06); T.pieza('caucho', 'V'); T.caja(q, -a, a, 0, .004, -b, b, .001, 'y-', tinte('1f5a3c', 1.3)); [T.caja(q, x-.009, x+.009, .004, .010, z-.007, z+.007, .001, 'y-', tinte('111314', 1.)) for x, z in g.uniform([-a*.8, -b*.7], [a*.8, b*.7], (7, 2))]
        T.pieza('acero', 'V'); [T.torno(q.en((x, .004, z)), [(.004, 0), (.004, .011), (0, .011)], 7, tinte('b9bdbd', 1.)) for x, z in g.uniform([-a*.8, -b*.7], [a*.8, b*.7], (3, 2))]
for x, L in ((2.4, 2.6), (9.6, 2.6), (12.6, 2.6)): mesa(B.en('n', x).en((0, 0, .42)), L, .78, .90, cajon=True)
q = lambda x, d=.4, y=.902: B.en('n', x).en((0, y, d)); objeto('microscopio', q(1.7, .38).en((0, 0, 0), -.3)); placas(q(2.6), 6, 3); objeto('tornillo', q(3.45, .62).en((0, .09, 0), .1)); objeto('flexo', q(2.2, .16).en((0, .09, 0), .5)); objeto('cajaherr', q(1.35, .30).en((0, 0, 0), .4)) ; objeto('taladro', q(8.75, .36).en((0, 0, 0), .15)); objeto('portatil', q(10.0, .36).en((0, 0, 0), -.25));
placas(q(10.5, .5), 3, 5); objeto('flexo', q(11.65, .16).en((0, .09, 0), -.3)); placas(q(12.3), 7, 8); objeto('radio', q(13.3, .34).en((0, 0, 0), -.3)); objeto('cajonera', Marco((14.35, 0, -22.6), -PI/2)); choque(14.05, 14.85, 0, .66, -23.0, -22.2, opaca=False); objeto('balon', Marco((14.45, 0, -21.7), .3)); objeto('balon', Marco((14.48, 0, -21.3), 1.3)); choque(14.2, 14.85, 0, .56, -21.95, -21.1, opaca=False)
for y in (1.72, 2.08):                                       # repisas sobre los bancos, con frascos y cajitas
    m = B.en('n', 2.4, y); T.pieza('metal', 'V'); T.caja(m, -1.25, 1.25, -.02, 0, .0, .26, .003, 'z-', tinte('59666a', 1.7), esc=2); g = np.random.default_rng(int(y*100))
    for x in np.arange(-1.15, 1.15, .17):
        if g.random() < .2: continue
        h, w = g.uniform(.09, .2), g.uniform(.05, .075); c = tinte(['6b5138', '4c5559', '8d9290', '5a3a34', '414f49'][g.integers(5)], 1.15)
        if g.random() < .5: T.pieza('techo', 'V'); T.caja(m.en((x, 0, .13), g.uniform(-.2, .2)), -w, w, 0, h, -.07, .07, .004, 'y-', c, esc=.9)
        else: T.pieza('metal', 'V'); T.torno(m.en((x, 0, .13)), [(w*.8, 0), (w*.8, h*.78), (w*.45, h*.88), (w*.45, h), (0, h)], 12, c, 1, suave=30)
objeto('soldadora', Marco((.75, 0, -18.1), PI/2-.3)); choque(.15, 1.25, 0, 1.4, -18.6, -17.6); objeto('carretilla', Marco((3.1, 0, -17.38), .0)) ; choque(2.75, 3.45, 0, 1.4, -17.9, -17.15, opaca=False); poner('barril', 1.75, -17.6, .4, col=(1., .5, .4, 1), caja=(.62, .93, .62)); objeto('generador', Marco((7.6, 0, -17.6), .1)); choque(7.15, 8.05, 0, .6, -17.95, -17.15, opaca=False); poner('cajazul', 9.2, -17.6, PI/2, caja=(.5, .42, .66)); poner('cajazul', 9.24, -17.58, PI/2+.1, y=.40); poner('bidon', 14.5, -20.5, 1.2, caja=(.4, .5, .25), opaca=False)
anaquel(B.en('e', -19.3), 2, carga='todo', sem=61); objeto('armario', B.en('o', -23.9).en((0, 0, .22))); choque(.15, .62, 0, 1.12, -24.4, -23.4); poner('carrito', 12.2, -20.6, PI/2-.2, caja=(1.3, .96, .8), opaca=False); objeto('cajaherr', Marco((12.25, .865, -20.5), .8)); placas(Marco((12.15, .866, -20.85)), 2, 12)
m = B.en('o', -20.6, 1.86); T.pieza('metal', 'V'); T.caja(m, -1.12, 1.12, -.80, .80, 0, .02, .006, 'z-', tinte('8f9897', 1.7), esc=2); cartel(m, 'plano', -1.07, 1.07, -.748, .748, .0212); corcho(B.en('o', -22.6, 1.86), .9, .7, [('expediente', -.40, -.15, .26), ('calendario', -.08, -.12, .24), ('seguridad', .20, -.28, .2)])
panel_alarma(B.en('s', 10.4)); baliza(B.en('n', 4.6, 2.45)); camara(B.en('s', 14.3, 2.44), 'laboratorio', .6); objeto('extintor', B.en('s', 13.6, .62, .085)); placa(B.en('s', 13.6), 'extintor', 0, 1.62, .21, .294); placa(B.en('n', 7.35), 'riesgo', 0, 1.75, .26, .26); placa(B.en('n', 7.75), 'alta', 0, 1.75, .24, .32); objeto('reloj', B.en('s', 5.4, 2.25)); cartel(B.s, 'bajamar', -8.3, -5.5, 1.75, 2.21)
charola((.2, -24.35), (14.8, -24.35), 2.55, .30, 8, 19, evita=[x-.2 for x in BX]); tuberia([(.16, 2.62, -17.5), (14.84, 2.62, -17.5)], .07, AZUL, bridas=(2.4, 8.6)); [soporte((x, -17.72), (x, -17.2), 2.548) for x in (1.4, 5.4, 9.8, 14.0)]; objeto('gabinete', Marco((14.62, .02, -23.9), -PI/2)); choque(14.35, 14.85, 0, 1.15, -24.2, -23.6); bajante(B.en('e', -23.9), 1.12, 3.0)

guarda('control', charcos=[(6.0, -9.9, 1.0, .7), (11.6, -16.2, 1.0, .6), (2.4, -11.4, .7, .4), (6.4, -23.4, 1.3, .8), (4.4, -20.4, 1.1, .75), (9.6, -19.6, 1.0, .8), (12.0, -18.2, .8, .6)], humedad=.12,
  chorros=[('guardia', 'n', 10.4, 1.4, '003'), ('guardia', 'e', -13.6, 1.3, '001'), ('guardia', 's', 13.6, 1.4, '006'), ('laboratorio', 'e', -20.8, 1.4, '003'), ('laboratorio', 's', 1.6, 1.4, '001')], cielo='portales',
  salas=[dict(id='guardia', caja=[.15, 14.85, 0, 3, -16.85, -9.15], sondas=dict(p=[2.6, 1.5, -12.8], d=[4.7, 0, 0], n=3), malla=dict(x0=.8, nx=13, dx=1.12, y=[.4, 1.4, 2.2], z=[-16.2, -14.8, -13.4, -12.0, -10.8, -9.7]), niebla=[.020, .0022, .5, .062]),
         dict(id='laboratorio', caja=[.15, 14.85, 0, 3, -24.85, -17.15], sondas=dict(p=[2.4, 1.5, -20.0], d=[4.7, 0, 0], n=3), malla=dict(x0=.8, nx=13, dx=1.12, y=[.4, 1.4, 2.2], z=[-23.7, -22.7, -21.3, -20.0, -18.8, -17.7]), niebla=[.018, .0018, .5, .062])])
