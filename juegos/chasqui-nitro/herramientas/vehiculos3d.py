"""vehiculos3d.py · Los seis vehículos y sus pilotos, y su render a img/.

Uso (con bpy y pillow instalados):
  python vehiculos3d.py killa pista    -> img/v-killa.webp  (48 ángulos, 8 x 6 cuadros)
  python vehiculos3d.py killa vitrina  -> img/g-killa.webp  (toma grande para menús)
El juego no necesita este archivo para funcionar.
"""
import math
import os
import sys
import tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import taller3d as T
from taller3d import *

AQUI = os.path.dirname(os.path.abspath(__file__))
NARANJA, VERDE, TURQUESA = (.55, .13, .015), (.07, .12, .045), (.01, .16, .2)


def brazos(x, z, w, xm, zm, m, r=.05, mano=None):
    """Hombros, codos y puños aferrados al timón."""
    for s in (-1, 1):
        h, c, p = (x, s * w, z), ((x + xm) / 2 - .02, s * (w + .07), (z + zm) / 2 - .06), (xm, s * .13, zm)
        cil(h, c, r * 1.15, m, r * .95)
        bola(*c, r, m, sub=2)
        cil(c, p, r * .95, m, r * .7)
        bola(*p, r * .95, mano or cuero(), (1, .9, 1), sub=2)


# ---------------------------------------------------------------- 1. Killa
def killa():
    pint = mat('pint_killa', NARANJA, .1, .36, .3, .45, capa=1, color2=(.3, .06, .01))
    osc = mat('osc_killa', (.03, .028, .05), .3, .42, .2, .4, capa=.7)
    llanta(-.55, .5, .33, .3, puas=True)
    llanta(-.55, -.5, .33, .3, puas=True)
    llanta(.78, 0, .25, .2, tacos=16)
    cil((-.55, -.46, .33), (-.55, .46, .33), .045, acero())
    for s in (-1, 1):  # bastidor tubular a la vista, horquilla y amortiguadores
        tubo([(.55, s * .1, .52), (.2, s * .2, .24), (-.3, s * .22, .2), (-.62, s * .2, .34), (-.72, s * .16, .62)], .027, acero())
        tubo([(.55, s * .08, .55), (.1, s * .22, .5), (-.35, s * .24, .52), (-.72, s * .16, .62)], .022, acero())
        cil((.78, s * .135, .25), (.6, s * .11, .58), .026, cromo())
        resorte((.74, s * .15, .34), (.63, s * .125, .54), .034, pint)
        resorte((-.5, s * .3, .36), (-.4, s * .2, .66), .05, osc)
        tubo([(.18, s * .16, .3), (-.1, s * .33, .24), (-.5, s * .3, .2), (-1.0, s * .27, .3)], .036, cromo())
        cil((-.98, s * .27, .295), (-1.06, s * .27, .315), .048, negro(), .056)
    motor_v(.12, 0, .34, 1.15)
    # Carenado delantero blindado con dentadura de ariete
    casco([(.42, .5), (.7, .44), (1.08, .4), (1.12, .47), (.88, .6), (.52, .74), (.36, .7)], lambda x, z: .2 - max(0, x - .5) * .14, pint, .02)
    casco([(.62, .6), (.95, .505), (.96, .53), (.6, .7)], .055, osc, .006)
    dientes(1.09, .43, .1, .12, 7, .085, acero())
    faro(1.02, .1, .55, .04, (1, .5, .12), 25, False), faro(1.02, -.1, .55, .04, (1, .5, .12), 25, False)
    casco([(-.2, .5), (-.75, .56), (-.86, .72), (-.6, .76), (-.24, .6)], .19, pint, .02)
    caja(-.3, 0, .62, .34, .27, .07, cuero(), (0, 4, 0), .03)
    caja(-.5, 0, .76, .08, .26, .26, cuero(), (0, -18, 0), .03)
    # Hoja en media luna: alerón trasero
    N = 14
    pts = [(-.86 + math.cos(t) * -.12, math.sin(t) * .52, .95 + .02 * math.cos(t)) for t in [(-.5 + i / N) * math.pi for i in range(N + 1)]]

    def luna(b):
        A = [b.verts.new((-.78 - .2 * math.cos((-.5 + i / N) * math.pi), .56 * math.sin((-.5 + i / N) * math.pi), .93)) for i in range(N + 1)]
        B = [b.verts.new((-.72 - .04 * math.cos((-.5 + i / N) * math.pi), .56 * math.sin((-.5 + i / N) * math.pi), .95)) for i in range(N + 1)]
        C = [b.verts.new((v.co.x, v.co.y, v.co.z + .022)) for v in A + B]
        for i in range(N):
            b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
            b.faces.new((C[i], C[i + 1], C[N + 2 + i], C[N + 1 + i]))
            b.faces.new((A[i], A[i + 1], C[i + 1], C[i]))
            b.faces.new((B[i], B[i + 1], C[N + 2 + i], C[N + 1 + i]))
    T._obj(T._bm(luna), acero(), 0, False)
    for s in (-1, 1):
        cil((-.7, s * .12, .7), (-.82, s * .16, .94), .02, acero())
    # Lanzadardos doble
    for s in (-1, 1):
        cil((.18, s * .34, .62), (.7, s * .34, .6), .06, osc, n=18)
        cil((.69, s * .34, .6), (.71, s * .34, .6), .045, negro(), n=14)
        cil((.62, s * .34, .605), (.8, s * .34, .597), .03, mat('dardo', (1, .42, .05), emite=5), .002, n=10)
        cil((.2, s * .16, .56), (.32, s * .3, .61), .022, acero())
    tubo([(.5, 0, .7), (.42, .1, .78), (.36, .22, .8)], .014, hierro()), tubo([(.5, 0, .7), (.42, -.1, .78), (.36, -.22, .8)], .014, hierro())
    # Piloto: zorra con casaca de vuelo
    cha = mat('casaca', (.018, .022, .05), 0, .42, 0, .1, color2=(.008, .009, .02))
    bola(-.28, 0, .86, .2, cha, (.8, 1.02, 1.12))
    bola(-.26, 0, .7, .17, cuero(), (.9, 1, .8))
    for s in (-1, 1):
        bola(-.28, s * .19, .97, .085, cha)
        caja(-.29, s * .2, 1.035, .14, .1, .025, acero(), (s * -22, 0, 0))
        cil((-.2, s * .1, .68), (.12, s * .21, .62), .07, cuero(), .055), cil((.12, s * .21, .62), (.1, s * .24, .4), .05, cuero(), .045)
    brazos(-.27, .96, .2, .36, .8, cha)
    tubo([(-.16, .13, 1.0), (-.08, .02, .88), (-.12, -.14, .74)], .022, mat('tela', (.5, .3, .03), 0, .8, 0, 0, color2=(.35, .01, .08)))
    cz = 1.17
    cab = [bola(-.2, 0, cz, .15, None, (1.02, .98, .95)), bola(-.07, 0, cz - .045, .085, None, (1.75, .72, .62)), bola(-.13, .075, cz - .05, .075, None), bola(-.13, -.075, cz - .05, .075, None), bola(-.26, 0, cz - .12, .13, None)]
    ore = [cil((-.24, s * .09, cz + .08), (-.31, s * .17, cz + .25), .074, mat('oreja', (.03, .012, .008), 0, .8), .004, n=10) for s in (-1, 1)]
    bola(.075, 0, cz - .035, .024, negro()), caja(.0, 0, cz - .105, .14, .075, .02, mat('boca', (.12, .008, .01), 0, .3), (0, 10, 0))
    dientes(.055, cz - .078, .04, .05, 6, .032), dientes(.05, cz - .125, .036, .05, 6, .024, abajo=True)
    for s in (-1, 1):
        ojo(-.068, s * .064, cz + .035, .021, (1, .5, .03), 5)
        caja(-.058, s * .062, cz + .062, .07, .1, .024, mat('ceja', (.05, .014, .006), 0, .9), (s * 27, 14, s * 20))
    for o in cab:
        o.data.materials.append(mat('piel_z', (.1, .03, .01), 0, .9))
    cl = lambda p: ((.62, .52, .42), (.4, .32, .25)) if p.z < cz - .065 and p.x > -.24 else None
    pelaje(cab, 26000, .03, .0009, (.42, .1, .015), (.2, .04, .008), claro=cl), pelaje(ore, 5000, .02, .0009, (.3, .07, .012), (.03, .012, .008), (-.3, 0, .9))
    tubo([(-.34, .06, cz - .04), (-.46, .1, 1.04), (-.5, .13, .84), (-.48, .14, .7)], .03, mat('trenza', (.09, .025, .008), 0, .9))
    for q in ((-.45, .1, 1.05), (-.5, .13, .86)):
        cil((q[0], q[1], q[2] - .015), (q[0], q[1], q[2] + .015), .038, laton())


# ---------------------------------------------------------------- 2. Rumi
def rumi():
    pint = mat('pint_rumi', VERDE, .1, .55, .5, .7, capa=.9, color2=(.035, .06, .025))
    for x in (-.68, 0, .64):
        for s in (-1, 1):
            llanta(x, s * .47, .29, .27, hierro(), 16)
            resorte((x, s * .28, .34), (x - .05, s * .24, .58), .045, acero(), 5)
        cil((x, -.4, .29), (x, .4, .29), .045, hierro())
    casco([(-1.0, .36), (1.0, .34), (1.06, .5), (.98, .62), (-1.0, .62)], .3, pint, .02)
    for s in (-1, 1):
        for x in (-.68, 0, .64):  # guardabarros angulares
            casco([(x - .33, .5), (x - .24, .66), (x + .22, .66), (x + .31, .5), (x + .28, .5), (x + .2, .63), (x - .22, .63), (x - .3, .5)], .13, pint, .006, s * .47)
        caja(.02, s * .32, .5, 1.7, .03, .2, pint)
        remaches(linea((-.8, s * .34, .56), (.86, s * .34, .56), 16), acero())
    # Cabina blindada con mirilla y rejas
    casco([(.18, .6), (.98, .58), (1.0, .72), (.74, .86), (.3, .9), (.18, .88)], lambda x, z: .3 - max(0, z - .66) * .25, pint, .02)
    caja(.86, 0, .72, .03, .4, .06, negro(), (0, -28, 0))
    for y in (-.16, -.08, 0, .08, .16):
        cil((.99, y, .6), (.86, y, .8), .011, acero(), n=8)
    # Pala rompe-pistas con púas
    casco([(1.1, .1), (1.24, .12), (1.2, .3), (1.24, .52), (1.18, .56), (1.12, .32)], .6, acero(), .01)
    for i in range(7):
        pinche((1.2, -.51 + i * .17, .16), (1.42, -.51 + i * .17, .13), .036)
    for s in (-1, 1):
        cil((.9, s * .22, .4), (1.14, s * .3, .34), .04, cromo()), cil((.7, s * .22, .42), (.95, s * .235, .395), .058, hierro())
        faro(.86, s * .19, .85, .055, (1, .82, .55), 22), cil((.8, s * .19, .76), (.8, s * .19, .84), .018, hierro())
        tubo([(.3, s * .33, .62), (.2, s * .36, .8), (.12, s * .36, 1.2)], .035, hierro()), cil((.12, s * .36, 1.18), (.09, s * .36, 1.3), .045, acero(), .052)
    # Carga: apacheta de roca encadenada
    piedra = mat('piedra', (.2, .18, .155), 0, .92, 0, .5, color2=(.09, .08, .07))
    for i, (x, y, z, r, e) in enumerate(((-.72, .13, .74, .2, (1.2, 1, .75)), (-.7, -.15, .73, .19, (1.1, 1, .8)), (-.45, .02, .74, .19, (.9, 1.35, .75)), (-.66, 0, .92, .17, (1.2, 1.2, .7)), (-.63, .02, 1.07, .11, (1.2, 1, .75)))):
        bola(x, y, z, r, piedra, e, 3, lambda c, i=i: c * (1 + .34 * noise.noise(c * 1.6 + Vector((i * 7, 0, 0)))), (i * 31, i * 17, i * 47))
    cadena([(-.95, .3, .62), (-.8, .22, .9), (-.66, 0, 1.06), (-.5, -.2, .9), (-.35, -.3, .62)], acero())
    cadena([(-.95, -.3, .62), (-.82, -.2, .88), (-.64, .02, 1.05), (-.45, .2, .88), (-.32, .3, .62)], acero())
    # Martillo sísmico y piloto
    for s in (-1, 1):
        cil((-.1, s * .36, .4), (-.1, s * .36, .95), .055, hierro()), cil((-.1, s * .36, .62), (-.1, s * .36, 1.06), .034, cromo()), caja(-.1, s * .36, 1.1, .17, .16, .1, acero(), bisel=.02)
        remaches([(-.1 + .06 * a, s * .36 + .055 * b, 1.155) for a in (-1, 1) for b in (-1, 1)], hierro())
    pon = mat('poncho', (.17, .01, .014), 0, .95, 0, .2, color2=(.07, .004, .008))
    ps = bola(.02, 0, .98, .27, pon, (.82, 1.12, .92), 4, lambda c: c * (1 + .06 * math.sin(math.atan2(c.y, c.x) * 11) * max(0, .4 - c.z)))
    for z, m in ((.9, mat('fr1', (.45, .24, .02), 0, .95, 0, .1)), (.86, mat('fr2', (.015, .012, .02), 0, .95)), (.82, mat('fr3', (.4, .33, .22), 0, .95, 0, .1))):
        e = math.sqrt(max(0, 1 - ((z - .98) / .27 / .92) ** 2)) * .27
        tubo([(.02 + math.cos(i / 16 * TAU) * e * .84, math.sin(i / 16 * TAU) * e * 1.14, z) for i in range(16)], .017, m, True)
    for s in (-1, 1):
        for k in range(3):
            caja(.02, s * (.24 + k * .045), 1.14 - k * .05, .25, .1, .022, hierro(), (s * (-24 - k * 14), 0, 0))
        pinche((.02, s * .28, 1.14), (.02, s * .38, 1.27), .028)
    piel = mat('piel_o', (.02, .012, .008), 0, .9)
    garra = [bola(.3, s * .2, .93, .075, piel, (1.4, .9, .9)) for s in (-1, 1)] + [cil((.06, s * .27, 1.02), (.28, s * .21, .94), .085, piel, .075) for s in (-1, 1)]
    for s in (-1, 1):
        for k in range(4):
            cil((.38, s * .2 + (k - 1.5) * .032, .93), (.44, s * .2 + (k - 1.5) * .034, .89), .011, hueso(), .001, n=7, bisel=0)
    cz = 1.32
    cab = [bola(.06, 0, cz, .185, piel, (1, 1.02, .92)), bola(.2, 0, cz - .055, .1, piel, (1.25, .92, .78)), bola(.08, .11, cz - .07, .1, piel), bola(.08, -.11, cz - .07, .1, piel), bola(.0, 0, cz - .16, .18, piel)]
    ore = [bola(-.0, s * .16, cz + .14, .056, piel, (.5, 1, 1)) for s in (-1, 1)]
    bola(.325, 0, cz - .02, .035, negro(), (.7, 1.25, .8)), caja(.24, 0, cz - .125, .15, .12, .035, mat('boca', (.12, .008, .01), 0, .3), (0, 12, 0))
    bola(.2, 0, cz - .165, .075, piel, (1.3, .95, .4))
    dientes(.305, cz - .092, .062, .07, 7, .042), dientes(.29, cz - .158, .056, .07, 7, .034, abajo=True)
    for s in (-1, 1):
        ojo(.222, s * .074, cz + .043, .022, (1, .4, .02), 5)
        caja(.232, s * .074, cz + .072, .08, .115, .03, negro(), (s * 25, 14, s * 16))

    def cl(p):
        if p.x > .1 and p.z > cz - .04 and .085 < math.hypot(abs(p.y) - .075, p.z - cz - .04) + .04 < .125:
            return ((.5, .37, .2), (.32, .22, .11))
        return ((.3, .2, .11), (.16, .1, .05)) if p.x > .22 and p.z > cz - .13 else None
    pelaje(cab + ore, 30000, .038, .0011, (.035, .02, .013), (.012, .008, .006), claro=cl), pelaje(garra, 9000, .03, .0011, (.035, .02, .013), (.012, .008, .006))
    tubo([(-.1, .2, 1.17), (.14, .12, 1.12), (.24, -.04, .98), (.2, -.2, .82)], .026, mat('soga', (.3, .2, .09), 0, .95, 0, .1))


# ---------------------------------------------------------------- 3. Wayra
def wayra():
    pint = mat('pint_wayra', TURQUESA, .55, .27, .12, .1, capa=.9, color2=(.005, .06, .09))
    osc = mat('osc_wayra', (.02, .022, .028), .6, .35, .1, .1, capa=.7)
    hielo = mat('hielo', (.25, .85, 1), emite=9)
    Z = .16
    casco([(1.3, .3 + Z), (.7, .22 + Z), (-.7, .2 + Z), (-.95, .34 + Z), (-.6, .47 + Z), (.1, .46 + Z), (.65, .42 + Z)], lambda x, z: .2 if x < .3 else max(.015, .2 - (x - .3) * .185), pint, .018)
    casco([(1.1, .32 + Z), (.2, .47 + Z), (-.1, .54 + Z), (-.2, .46 + Z), (.6, .33 + Z)], lambda x, z: .1 - max(0, x - .4) * .1, osc, .01)
    for s in (-1, 1):
        def ala(b, s=s):  # alas en flecha de tres hojas con filo
            for k in range(3):
                x0, xl = .28 - k * .34, .3
                p = [(x0, .16), (x0 - .4, .8 - k * .07), (x0 - .56, .86 - k * .07), (x0 - xl, .16)]
                A = [b.verts.new((x, s * y, .4 + Z - k * .02 + y * .12)) for x, y in p]
                B = [b.verts.new((x, s * y, .43 + Z - k * .02 + y * .12)) for x, y in p]
                b.faces.new(A), b.faces.new(B)
                for i in range(4):
                    b.faces.new((A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]))
        T._obj(T._bm(ala), pint, .008)
        for k in range(3):
            x0 = .28 - k * .34
            cil((x0, s * .16, .43 + Z), (x0 - .4, s * (.8 - k * .07), .51 + Z), .012, acero(), n=8)
        # Turbinas
        cil((.12, s * .33, .32 + Z), (-.55, s * .33, .32 + Z), .125, osc, .105, n=26)
        cil((.12, s * .33, .32 + Z), (.18, s * .33, .32 + Z), .13, acero(), .115, n=26)
        cil((.185, s * .33, .32 + Z), (.12, s * .33, .32 + Z), .1, negro(), n=20), cil((.14, s * .33, .32 + Z), (.24, s * .33, .32 + Z), .035, acero(), .003, n=12)
        for i in range(9):
            t = i / 9 * TAU
            cil((.17, s * .33, .32 + Z), (.17, s * .33 + math.cos(t) * .1, .32 + Z + math.sin(t) * .1), .01, cromo(), n=6, bisel=0)
        cil((-.55, s * .33, .32 + Z), (-.66, s * .33, .32 + Z), .1, acero(), .08, n=26), cil((-.6, s * .33, .32 + Z), (-.668, s * .33, .32 + Z), .066, hielo, n=20)
        for x in (.42, -.4):
            cil((x, s * .13, .2 + Z), (x, s * .13, .13 + Z), .09, osc, .1, n=20), cil((x, s * .13, .14 + Z), (x, s * .13, .122 + Z), .075, hielo, n=20)
        # Derivas afiladas
        casco([(-.5, .45 + Z), (-.98, .92 + Z), (-1.1, .9 + Z), (-.86, .42 + Z)], .012, osc, .004, s * .2)
        canon(.35, s * .235, .46 + Z, .62, .026, 1, osc, hielo)
        for k in range(4):
            pinche((.45 + k * .1, s * .235, .48 + Z), (.43 + k * .1, s * .26, .56 + Z - k * .01), .014, mat('escarcha', (.6, .85, .95), 0, .15, 0, 0))
    for x in (-.55, -.68, -.8):
        caja(x, 0, .47 + Z, .02, .26, .05, acero(), (0, -20, 0))
    # Piloto: colibrí inclinado al ataque
    arn = cuero()
    pecho = [bola(-.2, 0, .66 + Z, .15, mat('base_pl', (.01, .05, .04), 0, .6), (1.15, .95, 1.15), giro=(0, 25, 0))]
    cab = [bola(-.04, 0, .92 + Z, .115, mat('base_pl', (.01, .05, .04)), (1.1, .92, .95)), bola(-.1, 0, .8 + Z, .095, mat('base_pl', (.01, .05, .04)), (1, .95, 1.4))]
    met = [((.01, .2, .1), .7), ((.32, .012, .13), .7), ((.015, .07, .09), .5)]
    plumas(cab, 1100, .055, .016, met, filtro=lambda p: 1 if p.z < .88 + Z and p.x > -.1 else 0), plumas(pecho, 900, .07, .021, met, (-.4, 0, -1), filtro=lambda p: 2)
    for k in range(9):  # cresta de cuchillas
        a = (k - 4) * .16
        cil((-.08, a * .1, .99 + Z), (-.34 - .05 * math.cos(a * 2), a * .28, 1.13 + Z - abs(a) * .1), .015, mat('pluma_c', (.2, .015, .13) if k % 2 else (.01, .16, .1), .6, .3), .002, n=6, bisel=0)
    cil((.06, 0, .925 + Z), (.44, 0, .84 + Z), .033, osc, .004, n=12), cil((.28, 0, .876 + Z), (.45, 0, .838 + Z), .021, acero(), .002, n=10)
    for s in (-1, 1):
        ojo(.028, s * .07, .95 + Z, .023, (1, .13, .02), 6)
        caja(.034, s * .068, .977 + Z, .09, .06, .018, negro(), (s * 24, 14, s * 14))
        tubo([(-.12, s * .1, .84 + Z), (-.03, s * .13, .7 + Z), (-.12, s * .14, .54 + Z)], .017, arn)
        ab = cil((-.2, s * .13, .74 + Z), (.16, s * .16, .58 + Z), .05, mat('base_pl', (.01, .05, .04)), .03)
        plumas([ab], 200, .08, .02, [met[0]])
    cil((-.04, 0, .69 + Z), (-.02, 0, .695 + Z), .04, laton()), cil((-.022, 0, .69 + Z), (-.012, 0, .69 + Z), .03, hielo)
    tubo([(.16, -.2, .6 + Z), (.24, 0, .58 + Z), (.16, .2, .6 + Z)], .014, hierro())


# ---------------------------------------------------------------- 4. Grillete
def grillete():
    pint = mat('pint_gri', (.12, .13, .14), .35, .5, .75, .6, capa=.9, color2=(.06, .065, .07))
    ama = mat('ama', (.5, .28, .015), .1, .5, .45, .4, capa=1)
    for s in (-1, 1):  # orugas eslabón por eslabón
        y = s * .46
        ruta, R = [], .2
        for i in range(60):
            t = i / 60
            L = 1.3
            per = 2 * L + TAU * R
            d = t * per
            if d < L:
                p, a = (-L / 2 + d, 2 * R + .02), 0
            elif d < L + math.pi * R:
                q = (d - L) / R
                p, a = (L / 2 + math.sin(q) * R, R + .02 + math.cos(q) * R), q
            elif d < 2 * L + math.pi * R:
                p, a = (L / 2 - (d - L - math.pi * R), .02), math.pi
            else:
                q = (d - 2 * L - math.pi * R) / R
                p, a = (-L / 2 - math.sin(q) * R, R + .02 - math.cos(q) * R), math.pi + q
            ruta.append((p, a))

        def esl(b, y=y):
            for (px, pz), a in ruta:
                M = Matrix.Translation((px, y, pz)) @ Matrix.Rotation(a, 4, 'Y')
                bmesh.ops.create_cube(b, size=1, matrix=M @ Matrix.Diagonal((.056, .27, .03, 1)))
                bmesh.ops.create_cube(b, size=1, matrix=M @ Matrix.Translation((0, 0, .022)) @ Matrix.Diagonal((.018, .27, .03, 1)))
        T._obj(T._bm(esl), hierro(), .004, seg=1)
        for i, x in enumerate((-.65, -.33, 0, .33, .65)):
            r = .17 if i in (0, 4) else .13
            cil((x, y - s * .1, .22 if i in (0, 4) else .17), (x, y + s * .1, .22 if i in (0, 4) else .17), r, pint, n=24), cil((x, y + s * .1, .22 if i in (0, 4) else .17), (x, y + s * .125, .22 if i in (0, 4) else .17), r * .45, acero(), n=12)
        casco([(-.9, .4), (.92, .4), (.86, .5), (-.84, .5)], .16, pint, .01, y)
        remaches(linea((-.8, s * .6, .505), (.8, s * .6, .505), 15), acero(), .015)
        cadena([(-.84, s * .625, .45), (-.45, s * .64, .33), (0, s * .64, .3), (.45, s * .64, .33), (.86, s * .625, .45)], acero(), .034, .011)
    casco([(-.95, .3), (.9, .26), (1.02, .42), (.86, .58), (-.95, .58)], .32, pint, .02)
    # Pala con franjas de peligro
    casco([(1.02, .1), (1.14, .1), (1.12, .32), (1.18, .52), (1.1, .54), (1.03, .3)], .62, ama, .01)
    for i in range(6):
        caja(1.135, -.5 + i * .2, .32, .06, .07, .42, negro(), (28, 0, 0), .003)
    for i in range(5):
        pinche((1.12, -.48 + i * .24, .52), (1.24, -.48 + i * .24, .62), .035)
    # Jaula
    caja(-.5, 0, .6, .84, .72, .05, pint), caja(-.5, 0, 1.13, .88, .76, .06, pint, bisel=.02)
    for x in (-.9, -.1):
        for y in (-.34, .34):
            caja(x, y, .86, .06, .06, .5, pint)
    for i in range(7):
        x = -.84 + i * .113
        for y in (-.34, .34):
            cil((x, y, .62), (x, y, 1.1), .016, acero(), n=10)
    for i in range(6):
        cil((-.9, -.26 + i * .104, .62), (-.9, -.26 + i * .104, 1.1), .016, acero(), n=10)
    for y in (-.345, .345):
        caja(-.5, y, .87, .84, .02, .05, hierro())
    caja(-.93, 0, .86, .05, .14, .17, laton(), bisel=.02)
    for i in range(4):  # cepos listos para soltar
        x = -.74 + i * .17
        cil((x, 0, .64), (x, 0, .67), .13, hierro(), n=20)
        for k in range(8):
            t = k / 8 * TAU
            pinche((x + math.cos(t) * .11, math.sin(t) * .11, .66), (x + math.cos(t) * .09, math.sin(t) * .09, .75), .016)
    remaches([(-.9 + i * .1, y, 1.165) for i in range(9) for y in (-.33, .33)], acero(), .015)
    cil((-.5, 0, 1.16), (-.5, 0, 1.2), .09, hierro()), cil((-.5, 0, 1.2), (-.5, 0, 1.3), .065, mat('sirena', (1, .02, .02), emite=9), .055)
    for s in (-1, 1):
        faro(.8, s * .3, .66, .065, (1, .78, .5), 22), cil((-.02, s * .3, .58), (-.02, s * .3, 1.2), .032, hierro()), cil((-.02, s * .3, 1.18), (-.06, s * .3, 1.27), .036, acero())
    # Piloto: yelmo de rastrillo
    caja(.34, 0, .72, .34, .44, .3, pint, bisel=.04), caja(.5, 0, .72, .05, .36, .22, ama, bisel=.01)
    for i in range(3):
        caja(.53, -.11 + i * .11, .72, .012, .035, .24, negro(), (30, 0, 0), .001)
    for s in (-1, 1):
        bola(.34, s * .32, .88, .15, pint, (1, 1, .8)), remaches([(.34 + math.cos(t) * .13, s * .33 + math.sin(t) * .13, .92) for t in [i / 7 * TAU for i in range(7)]], acero(), .015)
        cil((.36, s * .37, .84), (.52, s * .38, .68), .06, hierro(), .05), cil((.52, s * .38, .68), (.76, s * .28, .7), .055, pint, .065), caja(.8, s * .27, .7, .1, .11, .1, hierro(), bisel=.02)
        for k in range(2):
            pinche((.32 + k * .07, s * .36, .99), (.32 + k * .08, s * .42, 1.12), .024)
    cil((.33, 0, .85), (.33, 0, .98), .09, negro())
    casco([(.18, .95), (.46, .92), (.5, 1.0), (.5, 1.18), (.4, 1.33), (.24, 1.33), (.17, 1.2)], lambda x, z: .145 - max(0, z - 1.18) * .4, pint, .016)
    caja(.49, 0, 1.15, .05, .23, .04, negro()), bola(.505, .05, 1.15, .027, mat('ojo_r', (1, .015, .01), emite=22)), caja(.5, 0, 1.19, .04, .27, .035, acero(), (0, 8, 0))
    caja(.49, 0, 1.03, .03, .21, .13, negro())
    for i in range(6):
        cil((.515, -.09 + i * .036, 1.11), (.505, -.09 + i * .036, .93), .011, acero(), .004, n=8, bisel=0)
    casco([(.16, 1.24), (.44, 1.27), (.38, 1.42), (.14, 1.38)], .018, acero(), .004)
    cadena([(.42, -.24, .88), (.53, -.1, .82), (.53, .1, .82), (.42, .24, .88)], acero(), .03, .01)


# ---------------------------------------------------------------- 5. Fumarola
def fumarola():
    neg = mat('neg_fu', (.03, .026, .024), .7, .5, .5, .5)
    fuego = mat('fuego', (1, .13, .0), emite=16)
    for x, r in ((-.5, .38), (.55, .29)):
        for s in (-1, 1):
            y = s * .46
            cil((x, y - .045, r), (x, y + .045, r), r, neg, n=44), cil((x, y - .05, r), (x, y + .05, r), r * .82, negro(), n=36)
            for i in range(10):
                t = i / 10 * TAU
                cil((x + math.cos(t) * r * .2, y + s * .03, r + math.sin(t) * r * .2), (x + math.cos(t) * r * .86, y + s * .03, r + math.sin(t) * r * .86), .02, acero(), n=8)
            cil((x, y, r), (x, y + s * .12, r), r * .24, cobre(), r * .17, n=20)

            def dien(b, x=x, y=y, r=r):
                n = int(r * 66)
                for i in range(n):
                    bmesh.ops.create_cube(b, size=1, matrix=Matrix.Translation((x, y, r)) @ Matrix.Rotation(i / n * TAU, 4, 'Y') @ Matrix.Translation((r * 1.02, 0, 0)) @ Matrix.Diagonal((.06, .1, .045, 1)))
            T._obj(T._bm(dien), acero(), .008, seg=1)
        cil((x, -.42, r), (x, .42, r), .05, hierro())
    for s in (-1, 1):  # biela que une las ruedas, pistón y cañerías
        cil((-.5 + .12, s * .59, .46), (.55 + .1, s * .59, .37), .026, cromo()), cil((-.38, s * .54, .46), (-.38, s * .62, .46), .04, laton()), cil((.65, s * .54, .37), (.65, s * .62, .37), .036, laton())
        cil((.1, s * .4, .42), (.42, s * .4, .42), .075, cobre(), n=22), cil((.02, s * .4, .42), (.12, s * .4, .42), .025, cromo())
        for k in range(3):
            tubo([(.5 - k * .16, s * .24, .5), (.46 - k * .16, s * (.43 + .02 * k), .66), (.2 - k * .16, s * .4, .88), (-.05 - k * .1, s * .28, .92)], .023, (cobre(), laton(), hierro())[k])
    casco([(-.9, .32), (.8, .3), (.84, .42), (-.9, .46)], .3, neg, .015)
    cil((-.18, 0, .64), (.78, 0, .6), .3, cobre(), .28, n=40)
    for x in (-.14, .16, .46, .75):
        cil((x, 0, .63 - x * .03), (x + .04, 0, .63 - x * .03), .315, laton() if x in (-.14, .75) else neg, n=40)
        remaches([(x + .02, math.cos(t) * .32, .63 - x * .03 + math.sin(t) * .32) for t in [i / 18 * TAU for i in range(18)]], acero(), .014)
    # Boca del horno al frente
    cil((.78, 0, .6), (.86, 0, .6), .27, neg, .25, n=36), cil((.85, 0, .6), (.868, 0, .6), .2, fuego, n=30)
    for i in range(7):
        y = -.17 + i * .057
        h = math.sqrt(max(0, .21 ** 2 - y * y))
        cil((.885, y, .6 - h), (.885, y, .6 + h), .015, neg, n=8)
    for i in range(6):
        pinche((.84, -.4 + i * .16, .3), (1.12, -.32 + i * .128, .2), .04, neg)
    caja(.86, 0, .32, .08, .9, .09, neg, bisel=.02)
    for y, h in ((.17, 1.42), (-.17, 1.28)):  # chimeneas
        cil((-.72, y, .46), (-.76, y, h), .07, neg, .062, n=22), cil((-.76, y, h - .03), (-.765, y, h + .07), .068, laton(), .1, n=22), cil((-.765, y, h + .05), (-.766, y, h + .075), .075, mat('brasa', (1, .12, .01), emite=5), n=18)
    casco([(-1.0, .44), (-.5, .44), (-.5, .74), (-.6, .8), (-1.04, .76)], .26, neg, .015)
    carb = mat('carbon', (.012, .012, .013), .1, .35, 0, 0)
    for i in range(16):
        bola(-.94 + (i % 4) * .1, -.18 + (i // 4) * .12, .8 + .03 * math.sin(i * 5), .066, carb, (1, .9, .8), 2, lambda c, i=i: c * (1 + .4 * noise.noise(c * 2 + Vector((i, 0, 0)))), (i * 40, i * 71, 0))
    for y in (-.16, .02):
        cil((.3, y, .86), (.32, y, .98), .02, laton()), cil((.3, y, 1.0), (.33, y, 1.0), .06, laton(), n=20), cil((.33, y, 1.0), (.334, y, 1.0), .05, hueso(), n=20), caja(.338, y + .01, 1.01, .004, .008, .06, negro(), (30, 0, 0), .0005)
    # Piloto: la caldera viva
    cz = 1.17
    verd = mat('patina', (.32, .12, .05), .9, .42, .25, .05, color2=(.05, .16, .12))
    cil((-.24, 0, .86), (-.24, 0, .98), .15, neg), bola(-.24, 0, .93, .27, verd, (.85, 1.25, .62))
    for s in (-1, 1):
        cil((-.2, s * .3, .95), (-.02, s * .38, .85), .06, neg), cil((-.02, s * .38, .85), (.16, s * .24, .95), .055, verd, .065), caja(.19, s * .22, .97, .11, .1, .1, neg, bisel=.02)
        remaches([(-.24 + math.cos(t) * .16, s * .26 + math.sin(t) * .06, 1.05) for t in [i / 6 * TAU for i in range(6)]], laton())
    bola(-.22, 0, cz, .2, verd, (.96, 1.02, .98), 4)
    cil((-.22, 0, cz - .02), (-.22, 0, cz + .02), .206, neg, n=36), remaches([(-.22 + math.cos(t) * .208, math.sin(t) * .208, cz) for t in [i / 20 * TAU for i in range(20)]], laton(), .012)
    cil((-.28, .06, cz + .14), (-.32, .08, cz + .34), .05, neg, .056), cil((-.32, .08, cz + .33), (-.325, .08, cz + .345), .045, mat('brasa', (1, .12, .01), emite=5))
    for s in (-1, 1):
        caja(-.05, s * .085, cz + .075, .06, .1, .038, mat('fuego_o', (1, .22, .0), emite=24), (s * 26, 14, s * 24), .012)
        caja(-.045, s * .085, cz + .112, .09, .14, .03, neg, (s * 26, 14, s * 24), .008)
        cil((-.24, s * .2, cz + .04), (-.24, s * .25, cz + .04), .055, laton(), n=20)
    caja(-.05, 0, cz - .085, .07, .23, .09, fuego, bisel=.02)
    dientes(-.005, cz - .03, .115, .06, 9, .055, neg), dientes(-.005, cz - .14, .11, .06, 9, .05, neg, True)


# ---------------------------------------------------------------- 6. Ohm
def ohm():
    pint = mat('pint_ohm', (.04, .008, .085), .55, .14, 0, .1, color2=(.022, .005, .05))
    arco = mat('arco', (.35, .6, 1), emite=14)
    for x in (-.72, .74):
        for s in (-1, 1):
            llanta(x, s * .4, .25, .2, laton(), 22, True)
    # Carrocería larga de guardabarros ondulados
    casco([(-1.15, .28), (1.12, .24), (1.16, .5), (1.02, .56), (.3, .6), (-.4, .58), (-1.12, .54), (-1.22, .42)], lambda x, z: .27 - max(0, x - .4) * .06, pint, .04)
    for s in (-1, 1):
        for x in (-.72, .74):
            casco([(x - .4, .3), (x - .3, .48), (x - .1, .56), (x + .14, .55), (x + .32, .42), (x + .37, .28), (x + .31, .28), (x + .24, .41), (x + .1, .5), (x - .1, .51), (x - .25, .43), (x - .33, .29)], .12, pint, .014, s * .4)
        caja(0, s * .36, .27, .86, .16, .03, hierro()), cil((-.4, s * .44, .29), (.4, s * .44, .29), .014, laton())
        tubo([(1.0, s * .28, .52), (.4, s * .29, .59), (-.4, s * .285, .57), (-1.12, s * .27, .5)], .01, laton())
        for k in range(4):  # escapes laterales
            tubo([(.62 - k * .11, s * .25, .47), (.58 - k * .11, s * .34, .45), (.48 - k * .11, s * .36, .33), (.3 - k * .1, s * .35, .27)], .025, cromo())
        faro(1.04, s * .27, .52, .075, (.5, .75, 1), 24, False), cil((1.0, s * .27, .52), (.86, s * .27, .52), .078, laton(), .02)
        canon(.5, s * .2, .66, .7, .03, 3, hierro(), arco)
    # Parrilla como verja de púas
    casco([(1.1, .22), (1.2, .22), (1.17, .62), (1.1, .62)], .17, laton(), .01)
    caja(1.18, 0, .41, .04, .27, .33, negro())
    for i in range(8):
        pinche((1.205, -.12 + i * .034, .24), (1.185, -.12 + i * .034, .7 - abs(i - 3.5) * .018), .011, cromo())
    tubo([(1.12, -.42, .22), (1.26, -.2, .2), (1.28, 0, .2), (1.26, .2, .2), (1.12, .42, .22)], .03, cromo())
    for s in (-1, 1):
        pinche((1.25, s * .22, .2), (1.45, s * .24, .2), .035, cromo())
    # Cabina baja con ventanas de tronera
    casco([(-.82, .56), (-.76, .8), (-.5, .86), (-.3, .86), (-.3, .56)], lambda x, z: .25 - max(0, z - .56) * .16, pint, .03)
    for s in (-1, 1):
        caja(-.54, s * .228, .72, .34, .02, .07, mat('vidrio', (.01, .012, .02), .3, .05, 0, 0), (s * 9, 0, 0))
        # Bobinas de alta tensión
        cil((-.92, s * .19, .55), (-.92, s * .19, .62), .1, laton(), n=24), cil((-.92, s * .19, .62), (-.92, s * .19, 1.08), .05, negro(), n=18)
        tubo([(-.92 + math.cos(t) * .062, s * .19 + math.sin(t) * .062, .64 + .42 * i / 120) for i, t in ((i, i / 120 * TAU * 15) for i in range(121))], .0105, cobre())
        tubo([(-.92 + math.cos(i / 12 * TAU) * .1, s * .19 + math.sin(i / 12 * TAU) * .1, 1.12) for i in range(12)], .042, cromo(), True)
        cil((-.92, s * .19, 1.07), (-.92, s * .19, 1.16), .03, laton()), bola(-.92, s * .19, 1.19, .035, arco)
    for k in range(3):
        a = random.Random(k + 4)
        tubo([(-.92 + a.uniform(-.05, .05) * (0 < i < 7), -.19 + .38 * i / 7, 1.2 + (.07 + .05 * k) * math.sin(i / 7 * math.pi) + a.uniform(-.035, .035) * (0 < i < 7)) for i in range(8)], .006, arco)
    # Piloto: baronesa de porcelana con armadura
    ter = mat('terciopelo', (.022, .006, .04), 0, .75, 0, 0)
    por = mat('porcelana', (.68, .62, .57), 0, .16, 0, 0, color2=(.6, .53, .48))
    caja(-.2, 0, .66, .22, .42, .12, cuero(), bisel=.04)
    casco([(-.26, .6), (-.02, .6), (.02, .84), (-.06, 1.0), (-.22, 1.0), (-.28, .84)], lambda x, z: .11 + max(0, z - .8) * .2, hierro(), .03)
    for s in (-1, 1):
        bola(-.13, s * .17, .97, .08, hierro(), (1, 1, .75)), tubo([(-.06, s * .15, 1.01), (-.12, s * .23, .99), (-.2, s * .17, 1.0)], .011, laton()), pinche((-.13, s * .19, 1.02), (-.14, s * .28, 1.14), .02, laton())
    brazos(-.12, .95, .19, .2, .78, ter, .042, hierro())
    tubo([(.2, -.14, .78), (.26, 0, .8), (.2, .14, .78)], .013, laton())
    cil((-.12, 0, .98), (-.11, 0, 1.08), .036, laton())

    def cuello(b):
        n = 12
        A, B = [], []
        for i in range(n + 1):
            t = math.radians(55 + 250 * i / n)
            A.append(b.verts.new((-.12 + math.cos(t) * .1, math.sin(t) * .1, .99)))
            h = .24 - .1 * abs(i / n - .5)
            B.append(b.verts.new((-.13 + math.cos(t) * .22, math.sin(t) * .21, .99 + h + .025 * (i % 2))))
        for i in range(n):
            b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    o = T._obj(T._bm(cuello), ter)
    k = o.modifiers.new('s', 'SOLIDIFY')
    k.thickness = .012
    cz = 1.2
    bola(-.1, 0, cz, .105, por, (.98, .84, 1.16), 4, lambda c: Vector((c.x + (.1 if c.x > .5 and abs(c.y) < .16 and -.3 < c.z < .05 else 0), c.y * (1 - max(0, -c.z - .2) * .55), c.z)))
    bola(-.13, 0, cz + .015, .108, mat('pelo_o', (.012, .01, .016), 0, .3, 0, 0), (.95, .95, 1.06))
    cil((-.01, 0, cz + .01), (.022, 0, cz - .02), .008, por, .015, n=8), caja(-.008, 0, cz - .06, .02, .044, .012, mat('labio', (.16, .003, .015), 0, .2, 0, 0), bisel=.005)
    caja(-.004, .036, cz + .022, .018, .03, .009, mat('ojo_v', (.6, .15, 1), emite=9), (18, 0, 18), .003), caja(.0, .036, cz + .042, .02, .045, .009, negro(), (24, 0, 18), .002)
    cil((-.02, -.036, cz + .022), (.012, -.038, cz + .022), .03, laton(), n=20), cil((.011, -.038, cz + .022), (.016, -.038, cz + .022), .021, mat('lente', (.1, .7, 1), emite=14), n=18)
    for i in range(6):
        a = random.Random(i)
        tubo([(-.004 - .02 * abs(v), .015 + .055 * v, cz - .03 - .045 * u) for u, v in ((0, a.uniform(0, 1)), (.5, a.uniform(.1, 1)), (1, a.uniform(0, .8)))], .0016, negro())
    cil((-.12, 0, cz + .07), (-.12, 0, cz + .11), .102, laton(), .112, n=28)
    for i in range(9):
        t = i / 9 * TAU
        x, y = -.12 + math.cos(t) * .105, math.sin(t) * .1
        cil((x, y, cz + .1), (x * 1.0 + math.cos(t) * .02, y * 1.2, cz + .2 + .05 * (i % 2)), .014, cobre(), .01, n=10), bola(x + math.cos(t) * .024, y * 1.24, cz + .215 + .05 * (i % 2), .014, arco, sub=2)


VEH = dict(killa=killa, rumi=rumi, wayra=wayra, grillete=grillete, fumarola=fumarola, ohm=ohm)
ANG, COLS, LADO, ANCHO = 48, 8, 192, 3.0           # cuadros, columnas, píxeles por cuadro y casillas que abarca cada uno


def pista(id_, salida, angulos=None, esc=1.5, muestras=20):
    from PIL import Image
    s = estudio()
    VEH[id_]()
    # Misma proyección que el juego: ortográfica, azimut 45° y elevación 30°
    d = Vector((1, -1, math.sqrt(2) * math.tan(math.radians(30)))).normalized()
    c = Vector((0, 0, .5))
    camara(c + d * 12, c, ANCHO)
    sol((-.35, -1, 1.25), 4.2, (1, .93, .82)), sol((.7, 1, .5), 1.5, (.55, .7, 1))
    s.cycles.samples = muestras
    n = int(LADO * esc)
    s.render.resolution_x = s.render.resolution_y = n
    hoja = Image.new('RGBA', (LADO * COLS, LADO * (ANG // COLS)))
    tmp = tempfile.mkdtemp()
    for k in angulos or range(ANG):
        T.RAIZ.rotation_euler = (0, 0, -k / ANG * TAU)       # el juego gira en sentido horario
        s.render.filepath = os.path.join(tmp, '%d.png' % k)
        bpy.ops.render.render(write_still=True)
        im = Image.open(s.render.filepath).convert('RGBA').resize((LADO, LADO), Image.LANCZOS)
        hoja.paste(im, (k % COLS * LADO, k // COLS * LADO))
    hoja.save(salida, quality=86, method=6)


def foco(pos, vatios, color, cono, radio):
    d = bpy.data.lights.new('f', 'SPOT')
    d.energy, d.color, d.spot_size, d.spot_blend, d.shadow_soft_size = vatios, color, math.radians(cono), .7, radio
    o = bpy.data.objects.new('f', d)
    o.location = pos
    o.rotation_euler = (Vector(pos) - Vector((0, 0, .6))).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


def vitrina(id_, salida, muestras=96, w=960, h=640):
    from PIL import Image
    s = estudio()
    VEH[id_]()
    T.RAIZ.rotation_euler = (0, 0, math.radians(-14))
    s.render.film_transparent = False
    su = bpy.data.materials.new('suelo')
    su.use_nodes = True
    n, l = su.node_tree.nodes, su.node_tree.links
    p = n['Principled BSDF']
    t, r, b = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeValToRGB'), n.new('ShaderNodeBump')
    t.inputs['Scale'].default_value, t.inputs['Detail'].default_value = 11, 14
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (.004, .004, .004, 1), (.03, .026, .023, 1)
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .35, .68
    co = n.new('ShaderNodeNewGeometry')
    l.new(co.outputs['Position'], t.inputs['Vector']), l.new(t.outputs[0], r.inputs[0]), l.new(r.outputs[0], p.inputs['Base Color']), l.new(t.outputs[0], b.inputs['Height']), l.new(b.outputs[0], p.inputs['Normal'])
    b.inputs['Strength'].default_value = .6
    p.inputs['Roughness'].default_value = .7
    g = bpy.data.meshes.new('g')
    g.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
    g.materials.append(su)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('g', g))
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .13
    col = dict(killa=(1, .4, .12), rumi=(.5, 1, .4), wayra=(.2, .8, 1), grillete=(1, .15, .12), fumarola=(1, .35, .08), ohm=(.55, .3, 1))[id_]
    foco((2.2, -3.4, 3.6), 620, (1, .9, .78), 34, .5), foco((-3.4, 2.4, 2.4), 760, col, 42, .4), foco((1.2, 3.8, 1.6), 260, col, 40, .4), foco((4.2, .8, .9), 110, (.75, .85, 1), 40, .8)
    camara((4.3, -3.5, 1.75), (.05, .0, .64), None, 74)
    bpy.context.scene.camera.data.dof.use_dof = True
    bpy.context.scene.camera.data.dof.focus_distance = 5.4
    bpy.context.scene.camera.data.dof.aperture_fstop = 5.6
    s.view_settings.exposure = .75
    s.cycles.samples = muestras
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.filepath = os.path.join(tempfile.mkdtemp(), 'v.png')
    bpy.ops.render.render(write_still=True)
    Image.open(s.render.filepath).convert('RGB').save(salida, quality=84, method=6)


if __name__ == '__main__':
    id_, que = sys.argv[1:3]
    sal = sys.argv[3] if len(sys.argv) > 3 else os.path.join(AQUI, '..', 'img')
    limpiar()
    if que == 'vitrina':
        vitrina(id_, os.path.join(sal, 'g-%s.webp' % id_))
    elif que == 'boceto':
        vitrina(id_, os.path.join(sal, 'b-%s.webp' % id_), 14, 720, 480)
    else:
        pista(id_, os.path.join(sal, 'v-%s.webp' % id_))
