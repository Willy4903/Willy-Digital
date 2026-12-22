"""Vestíbulo, vestuario y archivo. Uso: python3 oficinas.py (deja escena_oficinas.npz y luces_oficinas.json)"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
BAL = dict(mat='baldosa', esc=(3.6, 3.6), paso=3.9)

# ---------- Vestíbulo ----------
V = Sala('vestibulo', -9.85, -2.15, -5.85, -.15); VV = {'s': [(-6, 1.6, 2.4)], 'n': [(-6, 1.6, 2.4)]}
V.muros(VV, {'s': [-3.9], 'n': [-3.9]}); V.zocalos(VV, salvo={'s': [(-4.05, -3.75)], 'n': [(-4.05, -3.75)]}); V.piso(**BAL); V.techo([-7.7, -3.9]); pilastra(V.s, 3.9); pilastra(V.n, -3.9)
puerta(V.en('s', -6), 'salidaB', 'p09', id='entrada', lado=1); puerta(V.en('n', -6), 'guardiaB', 'p10', id='esclusa', lado=1, letrero=False)
lampara(Marco((-4.7, 2.66, -3.0), PI/2), 'on'); lampara(Marco((-7.3, 2.66, -3.2), PI/2), 'on')
T.pieza('caucho', 'M', .8); T.caja(MUNDO, -6.85, -5.15, .0, .014, -1.35, -.35, .004, 'y-', tinte('17191a', 1.)); T.pieza('caucho', 'V'); [T.caja(MUNDO, -6.80, -5.20, .014, .019, -1.31+i*.075, -1.28+i*.075, .001, 'y-', tinte('0d0f10', 1.)) for i in range(13)]
# Mostrador de recepción con la televisión prendida
poner('escritorio', -8.25, -2.75, PI/2, caja=(2.0, .79, .95)); poner('silla', -9.15, -2.55, PI/2-.4, caja=(.6, .88, .6), opaca=False)
m = Marco((-8.52, .785, -3.42), PI/2-.55); objeto('tele', m); T.pieza('letreroLuzB', 'V'); T.panel(m, -.155, .085, .085, .325, .118, (.9, 1.1, 1.5, 1), uv=rotulo('sinsenal')[1], nx=2, ny=2)
objeto('flexo', Marco((-8.42, .875, -1.98), 1.9)); luces.append(dict(tipo='rect', c=[-8.28, 1.30, -2.18], u=[.05, 0, 0], v=[0, 0, .05], n=[0, -1, 0], L=[190, 118, 48], grupo=0))
objeto('libretas', Marco((-8.05, .787, -2.70), 1.3)); objeto('radio', Marco((-8.55, .787, -2.55), PI/2+.1))
objeto('reloj', V.en('n', -7.9, 2.15))
corcho(V.en('o', -2.9, 1.62), 1.5, .95, [('plano', -.70, -.32, .78), ('calendario', .16, -.10, .26), ('seguridad', .47, -.28, .22), ('carta', .10, -.43, .32)])
cartel(V.e, 'bajamar2', -4.85, -1.35, 1.52, 2.12); poner('banca', -2.48, -2.1, -PI/2, caja=(1.16, .5, .5), opaca=False); poner('banca', -2.48, -3.5, -PI/2+.02, caja=(1.16, .5, .5), opaca=False)
ventana(V.en('s', -3.05, 1.95), 1.1, .62, 16); ventana(V.en('s', -8.6, 1.95), 1.3, .62, 16)
poner('tacho', -2.62, -5.35, .3, caja=(.6, .92, .55)); poner('aviso', -4.75, -1.75, .7, caja=(.4, .6, .4), opaca=False); poner('carton', -9.45, -5.45, .1, caja=(.42, .34, .5)); poner('carton', -9.43, -5.42, .35, y=.325, esc=.9); poner('carton', -9.0, -5.50, -.2, esc=1.05, caja=(.42, .34, .5))
objeto('extintor', V.en('n', -4.55, .62, .085)); placa(V.en('n', -4.55), 'extintor', 0, 1.62, .21, .294); panel_alarma(V.en('n', -2.75)); baliza(V.en('n', -7.15, 2.40)); camara(V.en('e', -5.35, 2.36), 'vestibulo', .55)
objeto('gabinete', Marco((-9.60, .02, -.62), PI/2)); choque(-9.85, -9.35, 0, 1.15, -.95, -.25); bajante(V.en('o', -.62), 1.12, 3.0); placa(V.en('s', -7.35), 'nofumar', 0, 1.62, .22, .22); placa(V.en('n', -7.25), 'riesgo', 0, 1.62, .26, .26)
tuberia([(-9.62, 2.66, -5.84), (-9.62, 2.66, -.16)], .06, VERDE, lados=12, bridas=(2.6,)); [soporte((-9.83, z), (-9.45, z), 2.598) for z in (-4.6, -1.4)]
charola((-2.55, -5.8), (-2.55, -.2), 2.55, .24, 5, 4)

# ---------- Vestuario ----------
W = Sala('vestuario', -14.85, -3.15, -15.85, -9.15); VW = {'s': [(-9, 1.6, 2.4)], 'n': [(-5, 1.6, 2.4)]}
W.muros(VW, bajo=(2.10, dict(mat='azulejo', esc=(1.27, 1.27)))); W.piso(**BAL); W.techo([-11.2, -7.2])
for l in 'nsoe':                                             # remate de los azulejos y zócalo sanitario
    a, b = W.lim(l); q = [(W.pos(l, c)-w/2-.08, W.pos(l, c)+w/2+.08) for c, w, h in VW.get(l, [])]
    for u, v in libres(a, b, q): T.pieza('azulejo', 'M', .7); T.caja(getattr(W, l), u, v, 2.09, 2.125, 0, .018, .006, 'z-', tinte('5f8f92', 1.7), esc=1.27); T.caja(getattr(W, l), u, v, 0, .11, 0, .016, .006, 'z- y-', tinte('5f8f92', 1.7), esc=1.27)
puerta(W.en('s', -9), 'salidaB', None, id='vestuario', lado=-1, letrero=False); puerta(W.en('n', -5), 'archivo', 'p11', id='archivo2')
for c, e in (((-12.7, 2.66, -10.75), 'on'), ((-8.7, 2.66, -10.75), 'on'), ((-12.2, 2.66, -14.3), 'on'), ((-8.6, 2.66, -14.3), 'parpadeo'), ((-5.0, 2.66, -13.6), 'on')): lampara(Marco(c), e)
casilleros(W.en('o', -12.45), 13, 1, abiertos=(3, 9), sem=4); casilleros(Marco((-10.3, 0, -12.42), 0), 10, 14, abiertos=(7,), sem=5); casilleros(Marco((-10.3, 0, -12.44), PI), 10, 24, abiertos=(2, 6), sem=6)
banco(Marco((-11.3, 0, -10.75)), 1.8); banco(Marco((-9.6, 0, -14.35)), 1.8); banco(Marco((-12.3, 0, -14.35)), 1.6)
# Duchas: murete de azulejo, tres rociadores, canaleta y piso siempre mojado
T.pieza('azulejo', 'M'); T.caja(MUNDO, -6.95, -4.55, 0, 2.05, -11.96, -11.84, .012, 'y-', esc=1.27); choque(-6.95, -4.55, 0, 2.05, -11.96, -11.84); T.pieza('azulejo', 'M'); T.caja(MUNDO, -6.95, -6.83, 0, 2.05, -11.84, -10.55, .012, 'y- z-', esc=1.27); choque(-6.95, -6.83, 0, 2.05, -11.84, -10.55)
for z in (-11.25, -10.35, -9.6):
    m = W.en('e', z); T.pieza('acero', 'V'); T.tubo(m.p(codo([(0, 1.02, .05), (0, 2.16, .05), (0, 2.22, .26)], .09, 6)), .011, 8, tinte('c4c8c6', 1.2)); T.torno(Marco(m.p((0, 2.215, .27)), m=m.R@np.array([[1, 0, 0], [0, -1, 0], [0, 0, -1.]])), [(.012, 0), (.018, .012), (.050, .030), (.055, .042), (0, .042)], 16, tinte('c4c8c6', 1.2), suave=25)
    for y in (1.3, 1.95): T.torno(ACOST(m, (0, y, 0)), [(.022, 0), (.022, .006), (.012, .012), (.012, .05)], 10, tinte('c4c8c6', 1.2))
    for x in (-.09, .09): T.torno(ACOST(m, (x, 1.02, .0)), [(.026, 0), (.026, .008), (.014, .016), (.014, .05), (.032, .056), (.032, .078), (0, .084)], 12, tinte('c4c8c6', 1.2))
    T.tubo([m.p((-.09, 1.02, .05)), m.p((0, 1.02, .05)), m.p((.09, 1.02, .05))], .010, 7, tinte('c4c8c6', 1.2))
T.pieza('franjas', 'M', .8); T.panel(Marco((0, .004, 0), m=SUELO), -6.7, -3.3, 10.72, 10.88, 0, uv=(0, .255, 4.2, .495)); farol(W.en('s', -5.0, 2.35), L=(9, 7.6, 4.6), col=(6, 5, 3, 1))
# Lavadero de acero con espejo
m = W.en('n', -10.6); T.pieza('acero', 'V'); INX = tinte('aeb4b3', 1.2)
for q in ((-1.35, 1.35, .84, .865, .02, .05), (-1.35, 1.35, .84, .865, .45, .48), (-1.35, -1.32, .84, .865, .05, .45), (1.32, 1.35, .84, .865, .05, .45), (-1.33, 1.33, .66, .84, .03, .04), (-1.33, 1.33, .66, .84, .455, .465), (-1.33, -1.32, .66, .84, .04, .455), (1.32, 1.33, .66, .84, .04, .455), (-1.33, 1.33, .655, .665, .03, .465)): T.caja(m, *q, .003, '', INX, esc=1)
for x in (-1.2, 1.2): [T.tubo([m.p((x, 0, z)), m.p((x, .33, z)), m.p((x, .66, z))], .018, 8, INX) for z in (.08, .42)]
for x in (-.9, 0, .9): T.torno(ACOST(m, (x, 1.06, 0)), [(.024, 0), (.024, .008), (.013, .014), (.013, .06)], 10, INX); T.tubo(m.p(codo([(x, 1.06, .05), (x, 1.10, .10), (x, 1.10, .20), (x, 1.02, .215)], .035, 5)), .010, 8, INX); T.torno(m.en((x, 1.10, .08)), [(.008, 0), (.008, .03), (.026, .034), (.026, .046), (0, .05)], 10, INX)
bloque_choque(m, -1.35, 1.35, 0, .87, 0, .48); T.pieza('metal', 'V'); T.caja(m, -1.3, 1.3, 1.27, 1.95, 0, .012, .004, 'z-', OSC, esc=2); T.pieza('acero', 'V'); T.panel(m, -1.27, 1.27, 1.30, 1.92, .0125, tinte('cfd6d4', 1.5), uv=(0, 0, 1.2, .3), nx=8, ny=3); placa(W.en('n', -8.35), 'aviso', 0, 1.65, .22, .30)
poner('tacho', -7.45, -15.45, .8, caja=(.6, .92, .55)); poner('cajazul', -3.55, -12.6, .1, caja=(.5, .42, .66)); poner('cajazul', -3.57, -12.62, .16, y=.40); poner('baulmil', -7.9, -9.52, .02, caja=(1.25, .46, .54)); objeto('cajaherr', Marco((-8.2, .46, -9.50), .5))
camara(W.en('n', -14.2, 2.45), 'vestuario', -.5); objeto('reloj', W.en('e', -14.6, 2.42)); tuberia([(-3.40, 2.62, -15.84), (-3.40, 2.62, -9.16)], .05, AZUL, lados=12, bridas=(3.1,)); [soporte((-3.62, z), (-3.17, z), 2.568) for z in (-14.4, -10.6)]; baliza(W.en('s', -6.9, 2.5))
ventana(W.en('o', -14.9, 2.42), 1.0, .5, 14)

# ---------- Archivo ----------
A = Sala('archivo', -14.85, -3.15, -24.85, -16.15); VA = {'o': [(-20, 1.6, 2.4)], 's': [(-5, 1.6, 2.4)]}
A.muros(VA, {'n': [-9.0], 's': [-9.0]}); A.zocalos(VA); A.piso('baldosa', (3.6, 3.6), 3.9, tinte('b8a98c', 1.35)); A.techo([-11.6, -7.6])
puerta(A.en('o', -20), 'archivo', 'p06', id='archivo', lado=-1, letrero=False); puerta(A.en('s', -5), 'vestuarioB', 'p11', id='archivo2', lado=-1)
for x, e in ((-13.2, 'on'), (-9.4, 'on'), (-5.9, 'no')): lampara(Marco((x, 2.66, -20.0)), e)
for x, z, e in ((-11.05, -22.7, 'on'), (-8.45, -22.9, 'parpadeo'), (-11.05, -17.7, 'on'), (-7.2, -17.6, 'on')): lampara(Marco((x, 2.66, z), PI/2), e)
C = ['cajas', 'todo', 'cajas', 'lomos', 'cajas', 'todo']
for i, x in enumerate((-12.35, -9.75, -7.15)): anaquel(Marco((x+.005, 0, -22.85), PI/2), 3, carga=C[i], sem=10+i); anaquel(Marco((x-.005, 0, -22.85), -PI/2), 3, carga=C[i+3], sem=20+i)
for i, x in enumerate((-12.35, -9.75)): anaquel(Marco((x+.005, 0, -17.75), PI/2), 3, carga=C[(i+2) % 6], sem=30+i); anaquel(Marco((x-.005, 0, -17.75), -PI/2), 3, carga=C[(i+4) % 6], sem=40+i)
anaquel(A.en('n', -4.35), 2, carga='todo', sem=51)
# Escritorio del archivero: el expediente queda bajo la única lámpara prendida
poner('escritorio', -3.72, -20.6, -PI/2, caja=(2.0, .79, .95)); poner('silla', -4.75, -20.35, -PI/2+.5, caja=(.6, .88, .6), opaca=False); objeto('flexo', Marco((-3.55, .875, -21.30), -1.05)); luces.append(dict(tipo='rect', c=[-3.86, 1.33, -20.98], u=[.06, 0, 0], v=[0, 0, .06], n=[0, -1, 0], L=[330, 205, 84], grupo=0))
with movil('expediente'):                                   # el juego la quita al robarla
    m = Marco((-3.92, .788, -20.72), -PI/2+.12); T.pieza('techo', 'V'); T.caja(m, -.125, .125, 0, .016, -.165, .165, .003, 'y-', tinte('a5813f', 1.5), esc=.8); cartel(m.en((0, .0166, 0), m=SUELO), 'expediente', -.12, .12, -.15, .15, 0, clase='V')
objeto('libretas', Marco((-3.60, .787, -20.15), .4)); objeto('cajonera', Marco((-3.48, .0, -18.9), -PI/2)); choque(-3.75, -3.15, 0, .66, -19.3, -18.5, opaca=False); objeto('carton', Marco((-3.5, .655, -18.85), -1.4), .9)
m = A.en('e', -20.55, 1.78); T.pieza('techo', 'V'); T.caja(m, -.80, .80, -.58, .58, 0, .02, .006, 'z-', MADERA, esc=1.2); cartel(m, 'carta', -.755, .755, -.538, .538, .0212)
corcho(A.en('e', -22.75, 1.65), 1.0, .72, [('plano', -.46, -.22, .56), ('calendario', .16, -.12, .24)]); objeto('reloj', A.en('e', -19.15, 2.2)); placa(A.en('o', -18.6), 'nofumar', 0, 1.62, .22, .22); panel_alarma(A.en('o', -21.6)); baliza(A.en('n', -5.3, 2.5)); camara(A.en('s', -7.9, 2.44), 'archivo', .35)
poner('tacho', -3.62, -22.35, .5, caja=(.6, .92, .55)); poner('carton', -5.7, -24.35, .2, caja=(.44, .34, .5)); poner('carton', -6.0, -23.85, 1.1, esc=1.1, caja=(.5, .36, .5)); poner('carton', -5.72, -24.33, -.15, y=.33, esc=.92)
objeto('escalerilla', A.en('s', -7.0).en((0, 0, .26), m=[[1, 0, 0], [0, math.cos(.10), math.sin(.10)], [0, -math.sin(.10), math.cos(.10)]])); choque(-7.35, -6.65, 0, 2.1, -16.55, -16.15); charola((-14.8, -19.0), (-3.2, -19.0), 2.55, .24, 5, 9, evita=[3.25, 7.25]); tuberia([(-14.84, 2.62, -21.2), (-3.16, 2.62, -21.2)], .07, VERDE, bridas=(2.0, 8.2)); [soporte((x, -21.38), (x, -21.02), 2.548) for x in (-13.6, -10.4, -8.9, -5.2)]

guarda('oficinas', charcos=[(-6.0, -1.0, 1.3, .95), (-5.4, -2.6, .9, .7), (-7.3, -5.0, .8, .6), (-5.3, -10.5, 2.0, 1.0), (-4.2, -11.4, 1.0, .95), (-7.5, -10.6, .9, .7), (-10.6, -15.1, 1.2, .8), (-12.9, -13.6, .8, .5), (-6.2, -20.6, .8, .55)], humedad=.13,
  chorros=[('vestibulo', 'n', -9.0, 1.3, '001'), ('vestibulo', 'e', -.9, 1.2, '003'), ('archivo', 'o', -23.6, 1.6, '003'), ('archivo', 'n', -10.6, 1.8, '006'), ('archivo', 's', -10.9, 1.6, '004'), ('archivo', 'e', -17.4, 1.4, '001')], cielo='portales',
  salas=[dict(id='vestibulo', caja=[-9.85, -2.15, 0, 3, -5.85, -.15], sondas=dict(p=[-7.9, 1.5, -3.0], d=[3.8, 0, 0], n=2), malla=dict(x0=-9.3, nx=7, dx=1.1, y=[.4, 1.4, 2.2], z=[-5.4, -4.2, -3.0, -1.8, -.6]), niebla=[.020, .0023, .5, .062]),
         dict(id='vestuario', caja=[-14.85, -3.15, 0, 3, -15.85, -9.15], sondas=dict(p=[-12.6, 1.5, -10.6], d=[7.6, 0, -1.2], n=2), malla=dict(x0=-14.0, nx=10, dx=1.15, y=[.4, 1.4, 2.2], z=[-15.4, -14.2, -13.2, -11.7, -10.6, -9.6]), niebla=[.020, .0021, .5, .062]),
         dict(id='archivo', caja=[-14.85, -3.15, 0, 3, -24.85, -16.15], sondas=dict(p=[-13.6, 1.5, -20.0], d=[4.4, 0, 0], n=3), malla=dict(x0=-14.3, nx=11, dx=1.08, y=[.4, 1.4, 2.2], z=[-24.3, -22.9, -21.4, -20.0, -18.6, -17.4, -16.6]), niebla=[.020, .0024, .5, .062])])
