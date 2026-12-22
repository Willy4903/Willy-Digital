"""Pasillos oeste y norte: del portón del pasillo sur a la puerta de servidores. Uso: python3 norte.py (deja escena_norte.npz y luces_norte.json)"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
O, N = Sala('oeste', -17.85, -15.15, -27.85, -9.55), None; dentro = lambda l, *v: [q for q in v]

# ---------- Pasillo oeste ----------
VO = {'e': [(-20, 1.6, 2.4), (-26.5, 2.7, 3.0)], 's': [(-16.5, 2.4, 2.5)]}; VIG = [-12.4, -15.9, -22.6, -25.3]
O.muros(VO, {'o': [-12.4, -15.9, -19.2, -22.6], 'e': [-12.4, -15.9, -22.6]}); O.zocalos({'e': VO['e'], 's': VO['s']}, riel=True, salvo={'o': [(z-.15, z+.15) for z in (-12.4, -15.9, -19.2, -22.6)]+[(-14.0, -12.6)], 'e': [(z-.15, z+.15) for z in (-12.4, -15.9, -22.6)]+[(-13.4, -12.6)]})
for z in (-12.4, -15.9, -19.2, -22.6): pilastra(O.o, O.pos('o', z))
for z in (-12.4, -15.9, -22.6): pilastra(O.e, O.pos('e', z))
O.piso('piso', (5.4, 2.7), 4.2, giro=True); O.techo(VIG, 'z')
porton(O.en('s', -16.5), id='oeste'); puerta(O.en('e', -20), 'archivo', 'p06', id='archivo')
for z, e in ((-11.0, 'on'), (-14.6, 'no'), (-17.6, 'parpadeo'), (-21.0, 'on'), (-24.4, 'on')): lampara(Marco((-16.5, 2.66, z), PI/2), e)
# Ventanas altas con reja hacia el exterior: por ellas entra la luna
for z in (-14.1, -17.6, -20.9):
    m = O.en('o', z, 2.28); T.pieza('metal', 'M', .8)
    for q in ((-.60, .60, -.30, -.26), (-.60, .60, .26, .30), (-.60, -.56, -.26, .26), (.56, .60, -.26, .26)): T.caja(m, *q, -.02, .05, .006, 'z-', MARCO, esc=2)
    T.pieza('emisivo', 'V', grupo=4); T.panel(m, -.56, .56, -.26, .26, .004, (.55, .78, 1.05, 1), nx=4, ny=2); T.pieza('acero', 'V'); [T.tubo([m.p((x, -.27, .028)), m.p((x, 0, .028)), m.p((x, .27, .028))], .009, 6, tinte('4a4f50', 1.)) for x in (-.42, -.28, -.14, 0, .14, .28, .42)]
    T.caja(m, -.57, .57, -.012, .012, .020, .034, .002, '', tinte('4a4f50', 1.)); luces.append(dict(tipo='portal', c=m.p((0, 0, .03)).tolist(), u=m.d((.55, 0, 0)).tolist(), v=m.d((0, .25, 0)).tolist(), n=m.d((0, 0, 1)).tolist(), L=[26, 0, 0], grupo=2))
tuberia([(-17.60, 2.62, -9.56), (-17.60, 2.62, -27.62), (-14.0, 2.62, -27.62)], .085, VERDE, bridas=(2.2, 6.8, 12.4)); tuberia([(-17.36, 2.68, -9.56), (-17.36, 2.68, -27.42), (-14.0, 2.68, -27.42)], .045, AZUL, lados=12, bridas=(3.4, 9.1)); tuberia([(-17.80, 1.95, -23.2), (-17.80, .02, -23.2)], .05, VERDE, lados=12)
for z in np.arange(-11.2, -25, -2.4): soporte((-17.76, z), (-17.22, z), 2.53)
charola((-15.52, -9.6), (-15.52, -25.2), 2.50, .30, 7, 21, evita=[abs(v+9.6) for v in VIG])
baliza(O.en('e', -17.3, 2.40)); panel_alarma(O.en('e', -13.0)); camara(O.en('n', -16.5, 2.36), 'oeste', 0.)
# Carga y objetos
caja_mil(-17.42, 0, -13.55, PI/2+.05); caja_mil(-17.44, .30, -13.52, -PI/2+.04); caja_mil(-17.40, 0, -12.70, .10); caja_mil(-17.45, .60, -13.48, PI/2-.06); choque(-17.85, -17.05, 0, .95, -14.05, -12.25)
poner('barril', -17.50, -23.9, .6, caja=(.62, .93, .62)); poner('barril', -17.46, -24.62, 2.2, col=(.62, .85, .75, 1), caja=(.62, .93, .62)); poner('barrera', -15.55, -10.6, PI/2+.03, esc=.8, caja=None) if False else None
poner('tacho', -15.52, -23.4, .4, caja=(.6, .92, .55)); poner('banca', -15.45, -11.4, -PI/2, caja=(1.16, .5, .45), opaca=False); poner('cajaherr', -15.42, -11.2, 1.2, y=.43)
cartel(O.o, 'oeste', *sorted((O.pos('o', -11.0), O.pos('o', -9.75))), 1.55, 1.745); cartel(O.o, 'bajamar', *sorted((O.pos('o', -22.3), O.pos('o', -19.6))), 1.50, 1.96); cartel(O.o, 'b1', *sorted((O.pos('o', -26.9), O.pos('o', -25.7))), 1.45, 2.01)
m = O.en('e', -17.9); T.pieza('metal', 'V'); T.caja(m, -.62, .62, 1.05, 1.95, 0, .025, .006, 'z-', tinte('6b5236', 1.2), esc=2); cartel(m, 'carta', -.56, .30, 1.22, 1.834, .0262); cartel(m, 'calendario', .34, .58, 1.52, 1.82, .0262); cartel(m, 'aviso', .34, .57, 1.12, 1.427, .0262)
cartel(O.en('e', -14.4), 'seguridad', -.20, .20, 1.30, 1.90); objeto('toma', O.en('o', -16.9, 1.15).en((.29, -.10, 0))); bajante(O.en('o', -16.9), 1.25, 2.55); objeto('caja4', O.en('e', -21.4, 1.9).en((.2, -.55, 0))); bajante(O.en('e', -21.4), 1.95, 2.50)
cuelga((-15.7, 2.50, -11.6), (-15.75, 2.50, -13.2), .30); cuelga((-15.72, 2.50, -22.8), (-15.70, 2.50, -24.6), .22)

# ---------- Pasillo norte ----------
N = Sala('norte', -15.15, 8.85, -27.85, -25.15); VN = {'n': [(-9, 1.6, 2.4)], 's': [(6, 1.6, 2.4)], 'e': [(-26.5, 2.4, 2.5)]}; VX = [-11.8, -7.2, -3.4, .4, 4.2]; PN, PS = [-11.8, -7.2, -3.4, .4, 4.2], [-7.2, .4]
N.muros(VN, {'n': PN, 's': PN}, 'nse'); N.zocalos(VN, 'nse', riel=True, salvo={'n': [(x-.15, x+.15) for x in PN]+[(1.5, 2.3)], 's': [(x-.15, x+.15) for x in PS]+[(x-.25, x+.25) for x in (-11.8, -3.4, 4.2)]})
for x in PN: pilastra(N.n, x)
for x in PS: pilastra(N.s, -x)
for x in (-11.8, -3.4, 4.2): columna(N.s, -x)
N.piso('piso', (5.4, 2.7), 4.2); N.techo(VX)
puerta(N.en('n', -9), 'servidoresP', 'p07', col=tinte('41565f'), id='servidores'); puerta(N.en('s', 6), 'laboratorio', 'p08', luz=(1.1, 1.25, 1.0), id='laboratorio2'); porton(N.en('e', -26.5), col=tinte('5d6d70'))
for x, e in ((-13.4, 'on'), (-9.0, 'on'), (-5.3, 'no'), (-1.4, 'no'), (2.3, 'on'), (6.6, 'on')): lampara(Marco((x, 2.66, -26.5)), e)
# Tubo frío sobre la puerta de servidores
m = N.en('n', -9, 2.62); T.pieza('metal', 'V'); T.caja(m, -.62, .62, -.03, .03, 0, .06, .006, 'z-', OSC, esc=2); T.pieza('emisivo', 'V', grupo=1); T.caja(m, -.58, .58, -.016, .016, .058, .068, .003, 'z-', (6, 17, 26, 1)); luces.append(dict(tipo='rect', c=m.p((0, 0, .075)).tolist(), u=m.d((.58, 0, 0)).tolist(), v=m.d((0, .02, 0)).tolist(), L=[34, 92, 140], grupo=0, volumen=1))
farol(N.en('s', -10.2, 2.06)); farol(N.en('s', 1.9, 2.06))
tuberia([(-14.0, 2.62, -27.62), (-7.4, 2.62, -27.62)], .085, VERDE, bridas=(3.0,)); tuberia([(-6.6, 2.62, -27.62), (8.84, 2.62, -27.62)], .085, VERDE, bridas=(1.4, 6.0, 11.5)); T.pieza('metal', 'V')
tuberia([(-14.0, 2.68, -27.42), (8.84, 2.68, -27.42)], .045, AZUL, lados=12, bridas=(4.5, 10.8, 17.2)); tuberia([(-7.4, 2.62, -27.62), (-6.6, 2.62, -27.62)], .092, tinte('6b6f6c'), lados=14)
for x in np.arange(-13.0, 8.6, 2.4):
    if min(abs(x-v) for v in VX) < .2: x += .35
    soporte((x, -27.78), (x, -27.26), 2.53)
charola((-15.1, -25.55), (8.8, -25.55), 2.50, .30, 8, 33, evita=[v+15.1 for v in VX]); tuberia([(-13.0, 2.60, -27.25), (-13.0, 2.60, -25.95), (-13.0, 2.44, -25.6)], .03, ROJO, lados=10)
baliza(N.en('s', -6.0, 2.42)); baliza(N.en('n', 5.0, 2.42)); panel_alarma(N.en('n', 1.9)); camara(N.en('e', -25.6, 2.42), 'norte', .0)
poner('barril', -13.2, -27.45, .2, caja=(.62, .93, .62)); poner('barril', -13.9, -27.42, 1.3, col=(1., .55, .42, 1), caja=(.62, .93, .62)); poner('jaba', -13.22, -27.45, .4, y=.932)
caja_mil(-1.60, 0, -27.50, .03); caja_mil(-1.62, .30, -27.48, PI-.05); caja_mil(-.72, 0, -27.52, -.04); caja_mil(-1.55, .60, -27.50, .02); caja_mil(-.74, .30, -27.50, .07); choque(-2.1, -.22, 0, .92, -27.85, -27.18)
poner('carrito', 7.6, -27.30, .05, caja=(1.3, .96, .75), opaca=False); poner('bidon', 7.35, -27.32, .4, y=.865); poner('municion', 7.9, -27.28, 1.9, y=.865); objeto('gabinete', Marco((8.50, .02, -25.75), -PI/2)); choque(8.2, 8.85, 0, 1.2, -26.2, -25.3)
poner('aviso', -5.9, -26.2, .5, caja=(.4, .6, .4), opaca=False); poner('tacho', 3.3, -25.5, .9, caja=(.6, .92, .55)); objeto('extintor', N.en('s', -8.3, .62, .085)); placa(N.en('s', -8.3), 'extintor', 0, 1.62, .21, .294); T.pieza('metal', 'V'); m = N.en('s', -8.3); T.caja(m, -.05, .05, .98, 1.06, 0, .03, .003, 'z-', OSC, esc=2); T.caja(m, -.09, .09, .66, .68, 0, .16, .003, 'z-', OSC, esc=2)
cartel(N.s, 'norte', .75, 3.05, 1.50, 1.86); cartel(N.n, 'bajamar', -6.9, -3.7, 1.50, 2.045); cartel(N.n, 'logo', -7.0+.02, -6.98+.0, 1.5, 1.52) if False else None; placa(N.en('n', -7.55), 'riesgo', 0, 1.62, .26, .26); placa(N.en('n', -10.55), 'camara', 0, 1.62, .40, .20); placa(N.en('n', -10.55), 'nofumar', 0, 1.34, .22, .22)
cartel(Marco((0, .0015, 0), m=SUELO), 'noobstruir', -10.3, -8.1, 26.6, 27.32); cartel(Marco((0, .0015, 0), m=SUELO), 'flecha', -13.6, -12.4, 26.2, 26.69); placa(N.en('n', 3.1), 'placa', 0, 1.50, .30, .107); objeto('tablero', N.en('n', 3.1, 1.95, .048)) if False else None
objeto('tablero', N.en('n', 7.0, 1.55, .048)); bajante(N.en('n', 7.0), 1.80, 2.5); placa(N.en('n', 7.62), 'alta', 0, 1.62, .24, .32); cuelga((-4.6, 2.50, -25.75), (-2.9, 2.50, -25.75), .34); cuelga((-.6, 2.50, -25.75), (.2, 2.50, -25.72), .20)

guarda('norte', charcos=[(-16.9, -14.2, 1.0, .9), (-16.2, -18.0, .9, .8), (-16.8, -21.4, 1.1, .85), (-13.2, -26.7, 1.3, .95), (-5.6, -26.3, 1.4, 1.0), (-2.6, -26.9, 1.0, .85), (3.6, -26.5, 1.1, .8), (7.4, -26.0, .8, .7)], chorros=[('o', -13.2, 1.3, '001'), ('o', -18.4, 1.5, '003'), ('o', -24.2, 1.4, '006'), ('n', -5.4, 1.5, '003'), ('n', -12.9, 1.3, '004'), ('s', -1.0, 1.6, '001'), ('n', 4.6, 1.2, '006'), ('s', 8.0, 1.2, '004')],
  salas=[dict(id='oeste', caja=[-17.85, -15.15, 0, 3, -27.85, -9.55], sondas=dict(p=[-16.5, 1.5, -26.5], d=[0, 0, 3.2], n=6), malla=dict(x=[-17.3, -16.5, -15.7], y=[.4, 1.4, 2.2], z0=-27.5, nz=19, dz=1)), dict(id='norte', caja=[-17.85, 8.85, 0, 3, -27.85, -25.15], sondas=dict(p=[-13.6, 1.5, -26.5], d=[3.5, 0, 0], n=7), malla=dict(x0=-15, nx=25, dx=1, y=[.4, 1.4, 2.2], z=[-27.3, -26.5, -25.7]))],
  portales=[dict(a='oeste', b='norte', caja=[-15.15, -15.15, 0, 3, -27.85, -25.15])])
