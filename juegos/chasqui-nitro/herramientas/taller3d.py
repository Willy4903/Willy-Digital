"""taller3d.py · Piezas y materiales para modelar vehículos en Blender (módulo bpy).

Ejes: X adelante, Y a la izquierda, Z arriba; 1 unidad = 1 casilla del juego.
Todo se construye por código: no se importa ningún modelo ni textura externa.
"""
import math
import random
import bpy
import bmesh
from mathutils import Matrix, Vector, noise

TAU = math.tau
RAIZ = None
MATS = {}


def limpiar():
    global RAIZ
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    RAIZ = bpy.data.objects.new('raiz', None)
    bpy.context.scene.collection.objects.link(RAIZ)


# ---------------------------------------------------------------- materiales
def mat(nombre, color, metal=0.0, rug=0.5, oxido=0.0, barro=0.35, emite=0.0, capa=0.0, escala=1.0, color2=None):
    """Material físico con óxido, desgaste en los filos y barro en la parte baja."""
    if nombre in MATS:
        return MATS[nombre]
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = n.get('Principled BSDF')
    rgb = lambda c: (*c, 1)
    if emite:
        p.inputs['Base Color'].default_value = rgb((0, 0, 0))
        p.inputs['Emission Color'].default_value = rgb(color)
        p.inputs['Emission Strength'].default_value = min(emite, .75 + emite * .055)
        MATS[nombre] = m
        return m
    tc = n.new('ShaderNodeTexCoord')

    def ruido(esc, det=6, dist=0.0):
        t = n.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = esc * escala
        t.inputs['Detail'].default_value = det
        t.inputs['Distortion'].default_value = dist
        l.new(tc.outputs['Object'], t.inputs['Vector'])
        return t.outputs[0]

    def rampa(v, a, b):
        r = n.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value = a
        r.inputs['From Max'].default_value = b
        l.new(v, r.inputs['Value'])
        return r.outputs[0]

    def op(tipo, a, b):
        o = n.new('ShaderNodeMath')
        o.operation = tipo
        o.use_clamp = True
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                o.inputs[i].default_value = v
            else:
                l.new(v, o.inputs[i])
        return o.outputs[0]

    def mezcla(f, a, b, tipo='MIX'):
        x = n.new('ShaderNodeMix')
        x.data_type = 'RGBA'
        x.blend_type = tipo
        e = [i for i in x.inputs if i.type == 'RGBA']
        l.new(f, x.inputs[0]) if not isinstance(f, float) else setattr(x.inputs[0], 'default_value', f)
        for s, v in zip(e, (a, b)):
            if isinstance(v, tuple):
                s.default_value = rgb(v)
            else:
                l.new(v, s)
        return [o for o in x.outputs if o.type == 'RGBA'][0]

    base = mezcla(rampa(ruido(7), 0.3, 0.75), color, color2 or tuple(c * 0.62 for c in color))
    metal_v, rug_v = metal, rug
    geo = n.new('ShaderNodeNewGeometry')
    filo = rampa(geo.outputs['Pointiness'], 0.52, 0.6)
    if capa:  # pintura saltada: asoma el acero en filos y rayones
        salto = op('MAXIMUM', op('MULTIPLY', filo, rampa(ruido(14), 0.35, 0.55)), rampa(ruido(17, 9, 1.2), 0.7 - capa * 0.09, 0.73 - capa * 0.08))
        base = mezcla(salto, base, (0.33, 0.32, 0.31))
        metal_v, rug_v = salto, 0.42
    if oxido:
        ox = op('MULTIPLY', rampa(ruido(10, 10, 0.5), 0.64 - oxido * 0.2, 0.74 - oxido * 0.12), rampa(ruido(22), 0.25, 0.5))
        base = mezcla(ox, base, mezcla(rampa(ruido(30), 0.3, 0.7), (0.17, 0.05, 0.018), (0.33, 0.115, 0.035)))
        metal_v = op('SUBTRACT', metal_v, ox) if metal_v else 0.0
        rug_v = op('MAXIMUM', op('MULTIPLY', ox, 0.9), rug)
    if barro:
        sep = n.new('ShaderNodeSeparateXYZ')
        l.new(geo.outputs['Position'], sep.inputs[0])
        alto = rampa(sep.outputs[2], 0.42, 0.02)
        ba = op('MULTIPLY', op('ADD', op('MULTIPLY', alto, barro * 1.5), barro * 0.12), rampa(ruido(8, 8), 0.34, 0.62))
        base = mezcla(ba, base, (0.13, 0.092, 0.058))
        rug_v = op('MAXIMUM', op('MULTIPLY', ba, 0.95), rug_v)
        if metal_v:
            metal_v = op('SUBTRACT', metal_v, ba)
    ao = n.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.09
    ao.samples = 4
    base = mezcla(0.75, base, ao.outputs['Color'], 'MULTIPLY')
    l.new(base, p.inputs['Base Color'])
    for k, v in (('Metallic', metal_v), ('Roughness', rug_v)):
        if isinstance(v, (int, float)):
            p.inputs[k].default_value = v
        else:
            l.new(v, p.inputs[k])
    b = n.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = 0.07 if metal > .5 else 0.2
    b.inputs['Distance'].default_value = 0.02
    l.new(ruido(26, 8), b.inputs['Height'])
    l.new(b.outputs[0], p.inputs['Normal'])
    MATS[nombre] = m
    return m


def acero(): return mat('acero', (0.36, 0.36, 0.37), 1, 0.36, 0.5, 0.35)
def hierro(): return mat('hierro', (0.1, 0.1, 0.108), 0.9, 0.48, 0.35, 0.35)
def cromo(): return mat('cromo', (0.62, 0.62, 0.64), 1, 0.14, 0.12, 0.18)
def caucho(): return mat('caucho', (0.02, 0.019, 0.019), 0, 0.82, 0, 0.62)
def cuero(): return mat('cuero', (0.055, 0.03, 0.02), 0, 0.5, 0, 0.1, color2=(0.02, 0.013, 0.01))
def negro(): return mat('negro', (0.012, 0.012, 0.014), 0.2, 0.4, 0, 0.1)
def laton(): return mat('laton', (0.62, 0.4, 0.13), 1, 0.27, 0.1, 0.12)
def cobre(): return mat('cobre', (0.55, 0.21, 0.09), 1, 0.32, 0.2, 0.15, color2=(0.2, 0.1, 0.06))
def hueso(): return mat('hueso', (0.62, 0.53, 0.38), 0, 0.42, 0, 0.0)


# ---------------------------------------------------------------- geometría
def _obj(me, m, bisel=0.0, liso=True, padre=None, seg=2):
    o = bpy.data.objects.new('p', me)
    bpy.context.scene.collection.objects.link(o)
    if m:
        me.materials.append(m)
    if liso:
        for f in me.polygons:
            f.use_smooth = True
    if bisel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bisel
        b.segments = seg
        b.limit_method = 'ANGLE'
        b.harden_normals = True
    o.parent = padre or RAIZ
    return o


def _bm(fn, matriz=None):
    b = bmesh.new()
    fn(b)
    if matriz is not None:
        b.transform(matriz)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    me = bpy.data.meshes.new('m')
    b.to_mesh(me)
    b.free()
    return me


def rot(rx=0, ry=0, rz=0):
    r = math.radians
    return Matrix.Rotation(r(rz), 4, 'Z') @ Matrix.Rotation(r(ry), 4, 'Y') @ Matrix.Rotation(r(rx), 4, 'X')


def caja(x, y, z, l, w, h, m, r=(0, 0, 0), bisel=0.012):
    """Caja centrada en (x, y, z)."""
    M = Matrix.Translation((x, y, z)) @ rot(*r) @ Matrix.Diagonal((l, w, h, 1))
    return _obj(_bm(lambda b: bmesh.ops.create_cube(b, size=1), M), m, min(bisel, l * .3, w * .3, h * .3))


def cil(a, b, r, m, r2=None, n=20, bisel=0.006):
    """Cilindro o cono entre dos puntos."""
    a, b = Vector(a), Vector(b)
    d = b - a
    M = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return _obj(_bm(lambda k: bmesh.ops.create_cone(k, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length), M), m, bisel)


def bola(x, y, z, r, m, esc=(1, 1, 1), sub=3, deforma=None, giro=(0, 0, 0)):
    me = _bm(lambda b: bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1))
    M = Matrix.Translation((x, y, z)) @ rot(*giro) @ Matrix.Diagonal((r * esc[0], r * esc[1], r * esc[2], 1))
    for v in me.vertices:
        c = v.co.copy()
        if deforma:
            c = deforma(c)
        v.co = M @ c
    return _obj(me, m)


def casco(perfil, ancho, m, bisel=0.02, y=0.0):
    """Extruye un perfil lateral [(x, z), ...]. ancho: número o función (x, z) -> semiancho."""
    f = ancho if callable(ancho) else (lambda x, z: ancho)

    def hacer(b):
        A = [b.verts.new((x, y + f(x, z), z)) for x, z in perfil]
        B = [b.verts.new((x, y - f(x, z), z)) for x, z in perfil]
        b.faces.new(A)
        b.faces.new(B[::-1])
        for i in range(len(perfil)):
            j = (i + 1) % len(perfil)
            b.faces.new((A[i], B[i], B[j], A[j]))
    return _obj(_bm(hacer), m, bisel, seg=3)


def tubo(pts, r, m, cerrado=False):
    """Caño curvo que pasa por los puntos."""
    c = bpy.data.curves.new('t', 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = r
    c.bevel_resolution = 4
    c.use_fill_caps = True
    s = c.splines.new('BEZIER')
    s.bezier_points.add(len(pts) - 1)
    s.use_cyclic_u = cerrado
    for q, p in zip(s.bezier_points, pts):
        q.co = p
        q.handle_left_type = q.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', c)
    bpy.context.scene.collection.objects.link(o)
    c.materials.append(m)
    o.parent = RAIZ
    return o


def resorte(a, b, r, m, vueltas=7, g=0.011):
    a, b = Vector(a), Vector(b)
    d = b - a
    q = d.to_track_quat('Z', 'Y')
    tubo([a + q @ Vector((math.cos(t * TAU) * r, math.sin(t * TAU) * r, d.length * t / vueltas)) for t in [i / 8 for i in range(vueltas * 8 + 1)]], g, m)
    cil(a, b, r * 0.45, cromo())


def remaches(pts, m, r=0.013):
    def hacer(b):
        for p in pts:
            bmesh.ops.create_icosphere(b, subdivisions=1, radius=r, matrix=Matrix.Translation(p))
    return _obj(_bm(hacer), m)


def linea(a, b, n):
    a, b = Vector(a), Vector(b)
    return [a.lerp(b, i / (n - 1)) for i in range(n)]


def cadena(pts, m, r=0.028, g=0.009):
    """Eslabones alternados a lo largo de una poligonal."""
    v = [Vector(p) for p in pts]
    tot = sum((v[i + 1] - v[i]).length for i in range(len(v) - 1))
    n = max(2, int(tot / (r * 1.75)))
    for k in range(n):
        s = tot * k / (n - 1)
        i = 0
        while i < len(v) - 2 and s > (v[i + 1] - v[i]).length:
            s -= (v[i + 1] - v[i]).length
            i += 1
        d = (v[i + 1] - v[i])
        c = v[i] + d.normalized() * s
        q = d.to_track_quat('X', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(math.pi / 2 * (k % 2), 4, 'X')
        tubo([c + q.to_3x3() @ Vector((math.cos(t) * r * 1.4, math.sin(t) * r * 0.8, 0)) for t in [j / 8 * TAU for j in range(8)]], g, m, True)


def llanta(x, y, r, w, aro=None, tacos=18, puas=False, z=None):
    """Neumático con tacos, aro hundido, tuercas y, si se pide, púas en el cubo."""
    z = r if z is None else z
    N = 40
    perfil = [(0.6, .36), (0.72, .47), (0.86, .5), (0.95, .46), (0.985, .34), (1.0, .15), (1.0, -.15), (0.985, -.34), (0.95, -.46), (0.86, -.5), (0.72, -.47), (0.6, -.36)]

    def goma(b):
        an = [[b.verts.new((math.cos(i / N * TAU) * p * r, q * w, math.sin(i / N * TAU) * p * r)) for p, q in perfil] for i in range(N)]
        for i in range(N):
            for k in range(len(perfil)):
                b.faces.new((an[i][k], an[(i + 1) % N][k], an[(i + 1) % N][(k + 1) % len(perfil)], an[i][(k + 1) % len(perfil)]))
    M = Matrix.Translation((x, y, z))
    _obj(_bm(goma, M), caucho())

    def taco(b):
        for i in range(tacos):
            for s in (-1, 1):
                a = (i + (0.25 if s > 0 else -0.25)) / tacos * TAU
                T = Matrix.Rotation(-a, 4, 'Y') @ Matrix.Translation((r * 1.0, s * w * 0.27, 0)) @ Matrix.Rotation(s * 0.35, 4, 'X') @ Matrix.Diagonal((r * 0.13, w * 0.5, r * TAU / tacos * 0.52, 1))
                bmesh.ops.create_cube(b, size=1, matrix=T)
    _obj(_bm(taco, M), caucho(), 0.006, seg=1)
    s = 1 if y >= 0 else -1
    a = aro or acero()
    cil((x, y - s * w * .3, z), (x, y + s * w * .2, z), r * .64, hierro(), n=28)
    cil((x, y + s * w * .2, z), (x, y + s * w * .36, z), r * .62, a, r * .66, n=28)
    cil((x, y + s * w * .3, z), (x, y + s * w * .5, z), r * .27, a, r * .2, n=16)
    for i in range(6):
        t = i / 6 * TAU
        c, e = math.cos(t), math.sin(t)
        cil((x + c * r * .16, y + s * w * .4, z + e * r * .16), (x + c * r * .56, y + s * w * .4, z + e * r * .56), r * .075, a, r * .06, n=8)
        cil((x + c * r * .42, y + s * w * .36, z + e * r * .42), (x + c * r * .42, y + s * w * .47, z + e * r * .42), r * .045, cromo(), n=6, bisel=0)
    if puas:
        cil((x, y + s * w * .5, z), (x, y + s * (w * .5 + r * .75), z), r * .15, acero(), 0.004, n=12)


def pinche(a, b, r, m=None):
    cil(a, b, r, m or acero(), 0.002, n=10, bisel=0)


def motor_v(x, y, z, e, aire=True):
    """Bloque en V con culatas aleteadas, admisión y correas."""
    caja(x, y, z, .34 * e, .2 * e, .2 * e, hierro())
    for s in (-1, 1):
        for i in range(4):
            cx = x + (i - 1.5) * .083 * e
            for k in range(5):
                h = .09 + k * .026
                cil((cx, y + s * h * e * .8, z + h * e), (cx, y + s * (h + .012) * e * .8, z + (h + .012) * e), .042 * e, acero(), n=14, bisel=0)
            tubo([(cx, y + s * .19 * e, z + .14 * e), (cx, y + s * .27 * e, z + .1 * e), (cx - .04 * e, y + s * .27 * e, z - .04 * e)], .017 * e, cobre())
        caja(x, y + s * .175 * e, z + .215 * e, .34 * e, .075 * e, .045 * e, mat('culata', (.32, .02, .015), .1, .35, .1, .1, capa=.7), (s * -40, 0, 0))
    if aire:
        caja(x, y, z + .2 * e, .24 * e, .13 * e, .1 * e, acero())
        for i in range(3):
            cil((x + (i - 1) * .08 * e, y, z + .24 * e), (x + (i - 1) * .08 * e, y, z + .33 * e), .034 * e, cromo(), .042 * e, n=16)
    for q in ((.06, .0), (-.03, .07), (-.03, -.07)):
        cil((x + .17 * e, y + q[1] * e, z + q[0] * e), (x + .21 * e, y + q[1] * e, z + q[0] * e), .042 * e, cromo(), n=18)


def faro(x, y, z, r, color=(1, .8, .5), fuerza=14, rejilla=True):
    cil((x - r * .9, y, z), (x + r * .1, y, z), r * .7, hierro(), r * 1.08, n=20)
    cil((x + r * .1, y, z), (x + r * .16, y, z), r * .9, mat('luz%s' % str(color), color, emite=fuerza), n=20, bisel=0)
    if rejilla:
        for i in (-.45, 0, .45):
            cil((x + r * .25, y + i * r, z - r * .95), (x + r * .25, y + i * r, z + r * .95), r * .07, hierro(), n=6, bisel=0)


def canon(x, y, z, l, r, n=1, m=None, boca=None):
    """Cañón con camisa perforada, freno de boca y recámara. Varias bocas si n > 1."""
    m = m or hierro()
    caja(x, y, z, l * .34, r * 4, r * 3.6, m, bisel=.01)
    caja(x - l * .05, y, z + r * 2.1, l * .2, r * 2, r * 1, acero())
    for i in range(n):
        t = i / n * TAU
        oy, oz = (math.cos(t) * r * 1.1, math.sin(t) * r * 1.1) if n > 1 else (0, 0)
        cil((x + l * .15, y + oy, z + oz), (x + l * .85, y + oy, z + oz), r * .62, acero(), n=14)
        cil((x + l * .82, y + oy, z + oz), (x + l, y + oy, z + oz), r * .9, m, n=14)
        cil((x + l * .99, y + oy, z + oz), (x + l * 1.004, y + oy, z + oz), r * .55, boca or negro(), n=12, bisel=0)
    for k in (.35, .55, .72):
        cil((x + l * k, y, z), (x + l * (k + .03), y, z), r * (2 if n > 1 else 1.05), m, n=16)


# ---------------------------------------------------------------- pelo, plumas y rostros
def pelaje(objs, n, largo, r, color, color2, peine=(-1, 0, -.4), semilla=1, claro=None):
    """Hebras reales (curvas) repartidas sobre la malla. claro(p) devuelve otro color o None."""
    rnd = random.Random(semilla)
    grupos = {}
    for o in objs:
        me = o.data
        tri = [(me.polygons[i], me.polygons[i].area) for i in range(len(me.polygons))]
        W = [a for _, a in tri]
        for f in rnd.choices([t[0] for t in tri], W, k=int(n / len(objs))):
            vs = [me.vertices[i].co for i in f.vertices]
            a, b = rnd.random(), rnd.random()
            if a + b > 1:
                a, b = 1 - a, 1 - b
            p = vs[0] + (vs[1] - vs[0]) * a + (vs[2] - vs[0]) * b
            c = claro(p) if claro else None
            if c == 0:
                continue
            grupos.setdefault(c, []).append((p, f.normal.copy()))
    pe = Vector(peine)
    for c, L in grupos.items():
        h = bpy.data.hair_curves.new('h')
        h.add_curves([5] * len(L))  # cinco puntos por hebra
        pos, rad = [], []
        for p, nn in L:
            lg = largo * rnd.uniform(.6, 1.25)
            d = (nn * .8 + pe * .75 + Vector((rnd.gauss(0, .22), rnd.gauss(0, .22), rnd.gauss(0, .22)))).normalized()
            for k in range(5):
                t = k / 4
                q = p + d * lg * t + pe * (lg * .45 * t * t)
                pos += q[:]
                rad.append(r * (1 - t * .85))
        h.position_data.foreach_set('vector', pos)
        at = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT')
        at.data.foreach_set('value', rad)
        k1, k2 = c if c else (color, color2)
        m = bpy.data.materials.new('pelo')
        m.use_nodes = True
        N, K = m.node_tree.nodes, m.node_tree.links
        b = N['Principled BSDF']
        i = N.new('ShaderNodeHairInfo')
        x = N.new('ShaderNodeMix')
        x.data_type = 'RGBA'
        e = [q for q in x.inputs if q.type == 'RGBA']
        e[0].default_value, e[1].default_value = (*k1, 1), (*k2, 1)
        K.new(i.outputs['Random'], x.inputs[0])
        K.new([q for q in x.outputs if q.type == 'RGBA'][0], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = .5
        o = bpy.data.objects.new('h', h)
        h.materials.append(m)
        bpy.context.scene.collection.objects.link(o)
        o.parent = RAIZ


def plumas(objs, n, largo, ancho, colores, peine=(-1, 0, -.3), semilla=2, filtro=None):
    """Láminas en forma de hoja superpuestas, con brillo tornasolado."""
    rnd = random.Random(semilla)
    lotes = [[] for _ in colores]
    for o in objs:
        me = o.data
        P = list(me.polygons)
        for f in rnd.choices(P, [q.area for q in P], k=int(n / len(objs))):
            k = filtro(f.center) if filtro else 0
            lotes[k].append((f.center + Vector((rnd.gauss(0, .006), rnd.gauss(0, .006), rnd.gauss(0, .006))), f.normal.copy()))
    pe = Vector(peine)
    for (c, met), L in zip(colores, lotes):
        if not L:
            continue

        def hacer(b):
            for p, nn in L:
                d = (pe - nn * pe.dot(nn) + nn * .28).normalized()
                s = d.cross(nn).normalized()
                lg, an = largo * rnd.uniform(.7, 1.2), ancho * rnd.uniform(.8, 1.1)
                v = [b.verts.new(p + d * lg * u + s * an * w + nn * (.25 * an * (1 - abs(w)))) for u, w in ((0, -.3), (.45, -1), (1, 0), (.45, 1), (0, .3))]
                b.faces.new(v)
        _obj(_bm(hacer), mat('pluma%s' % str(c), c, met, .3, 0, 0, color2=tuple(q * .35 for q in c)))


def ojo(x, y, z, r, color, fuerza=2.2):
    bola(x, y, z, r * 1.25, negro(), (1, 1, .8), sub=2)
    m = mat('iris%s' % str(color), color, 0, .12, 0, 0, color2=tuple(c * .5 for c in color))
    m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (*color, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .55
    bola(x + r * .62, y, z, r * .8, m, (.85, 1, .62), sub=2)
    bola(x + r * 1.2, y, z, r * .3, negro(), (.5, .42, 1.45), sub=2)


def dientes(cx, z, ancho, largo, n, alto, m=None, abajo=False):
    """Hilera de colmillos en arco (los de los extremos, más largos)."""
    for i in range(n):
        t = (i / (n - 1) - .5) * 2
        y = t * ancho
        x = cx - abs(t) ** 2.2 * largo
        h = alto * (1.7 if abs(abs(t) - .55) < .2 else .8)
        cil((x, y, z), (x + .004, y, z + (h if abajo else -h)), alto * .3, m or hueso(), .001, n=7, bisel=0)


# ---------------------------------------------------------------- estudio y cámara
def estudio(ang_sol=(38, 0, 0)):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 5
    s.render.use_persistent_data = True
    s.render.film_transparent = True
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = .3
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    tc, sp, r = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB')
    l.new(tc.outputs['Generated'], sp.inputs[0])
    l.new(sp.outputs[2], r.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0, (.09, .075, .06, 1)
    e[1].position, e[1].color = 1, (.36, .46, .66, 1)
    for p, c in ((.03, (.17, .14, .11, 1)), (.07, (1.05, .92, .8, 1)), (.3, (.52, .6, .76, 1))):
        k = e.new(p)
        k.color = c
    bg = n['Background']
    l.new(r.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = .62
    return s


def sol(dir_, fuerza, color, ang=4):
    d = bpy.data.lights.new('s', 'SUN')
    d.energy, d.color, d.angle = fuerza, color, math.radians(ang)
    o = bpy.data.objects.new('s', d)
    o.rotation_euler = Vector(dir_).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def camara(pos, mira, orto=None, lente=60):
    c = bpy.data.cameras.new('c')
    o = bpy.data.objects.new('c', c)
    o.location = pos
    o.rotation_euler = (Vector(pos) - Vector(mira)).to_track_quat('Z', 'Y').to_euler()
    if orto:
        c.type = 'ORTHO'
        c.ortho_scale = orto
    else:
        c.lens = lente
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o
