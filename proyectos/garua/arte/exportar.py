"""Convierte un bloque y su luz horneada en archivos del juego: malla GLB (sin comprimir), lightmaps PNG y luz.bin. Uso: python3 exportar.py bloque…
Cada malla se llama sala.móvil.material_clase; comprimir.mjs deja todo en public/nivel."""
import sys, json, subprocess, zlib; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *; from glb import *
cod = lambda x: np.sqrt(np.maximum(x, 0)/(np.maximum(x, 0)+1))          # compresión del rango: se decodifica con c²/(1-c²)
def muestra(m, x, y): return cv2.remap(m, (x*m.shape[1] % m.shape[1]).astype(np.float32), (y*m.shape[0] % m.shape[0]).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
N1, N2 = ruido(512, 512, 170, 11, 1.7), ruido(512, 512, 90, 12, 1.5)
def humedad(x, z, J):
    """Agua en el piso: lluvia bajo las rejas, charcos por goteras y humedad general."""
    n = muestra(N1, x/6, z/6)-.5; m = muestra(N2, x/2.2, z/2.2)-.5; w = J.get('humedad', .24)+n*.5+m*.25
    for X0, X1, Z0, Z1 in J.get('rejas', []): d = np.hypot(np.maximum(np.maximum(X0-x, x-X1), 0), np.maximum(np.maximum(Z0-z, z-Z1), 0)); w = np.maximum(w, 1.05-pasa(d+n*.9+m*.4, .1, 1.15))
    if J.get('nombre') == 'sur':
        X0, X1 = J['rejas'][0][:2]; w = np.maximum(w, .95*pasa(x, X0-.3, X0+.2)*(1-pasa(x, X1-.2, X1+.4))*pasa(z, -6.95, -6.75)*(1-pasa(z, -6.45, -6.38))); w = np.maximum(w, .92*(1-pasa(z+8.85+n*.8+m*.3, .1, .75))*pasa(x, -2.9, -2.5)*(1-pasa(x, -.5, -.1)))
    for cx, cz, r, k in J.get('charcos', []): q = np.hypot((x-cx)*.75, z-cz)+n*.9+m*.35; w = np.maximum(w, k*(1-pasa(q, r*.35, r)))
    return np.clip(w, 0, 1)
LEAK = {i: cv2.resize(cv2.imread(f'{FUENTE}/acg/Leaking{i}/Leaking{i}_2K-JPG_Opacity.jpg', 0), (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32)/255 for i in ('001', '003', '004', '006')}
LADO = dict(n=(2, 1, 0), s=(2, -1, 0), o=(0, 1, 2), e=(0, -1, 2))          # eje de la normal, signo y eje a lo largo del muro
def chorreras(P, N, J):
    o = np.zeros(P.shape[:2], np.float32); cajas = {s['id']: s['caja'] for s in J['salas']}
    for sala, lado, c, an, i in J.get('chorros', []):
        en, sg, ea = LADO[lado]; x0, x1, y0, y1, z0, z1 = cajas[sala]; u = (P[..., ea]-c)/an*(1 if lado in 'ne' else -1)+.5; v = (y1-P[..., 1])/2.7; m = (N[..., en]*sg > .5) & (u > .02) & (u < .98) & (v > 0) & (v < .98) & (P[..., 0] > x0-.1) & (P[..., 0] < x1+.1) & (P[..., 2] > z0-.1) & (P[..., 2] < z1+.1); o[m] = np.maximum(o[m], muestra(LEAK[i], u, v)[m])
    return o
LISO = {'caucho': .55, 'vidrio': .10}; LUZ_PROPIA = ('letreroLuz', 'letreroLuzB'); SUELOS = ('piso', 'baldosa', 'tablas', 'patio', 'losa')

def bloque(nombre):
    LUZ = f'{FUENTE}/luz/{nombre}'; SALIDA = f'{FUENTE}/salida/{nombre}'; os.makedirs(SALIDA, exist_ok=True); Z = np.load(f'{FUENTE}/escena_{nombre}.npz'); J = json.load(open(f'{FUENTE}/luces_{nombre}.json')); J['nombre'] = nombre
    d = np.load(f'{LUZ}/crudo.npz'); A, B, D = (d[k].astype(np.float32) for k in 'ABD'); ao = d['ao'].astype(np.float32); pos = np.load(f'{LUZ}/posicion.npz')['p']; P, N = pos[..., :3], pos[..., 3:]
    mojado = np.where((N[..., 1] > .5) & (P[..., 1] < .06), humedad(P[..., 0], P[..., 2], J), 0).astype(np.float32); chorro = chorreras(P, N, J); razon = D/np.maximum(D.mean(2, keepdims=True), 1e-5)/3
    rgba = lambda c, a: cv2.cvtColor(u1(np.dstack([c, a])), cv2.COLOR_RGBA2BGRA); baja = lambda m: cv2.resize(m, (1024, 1024), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{SALIDA}/luzA.png', rgba(cod(A), mojado)); cv2.imwrite(f'{SALIDA}/luzB.png', rgba(baja(razon), baja(chorro))); cv2.imwrite(f'{SALIDA}/luzC.png', rgba(cod(baja(B)), baja(np.clip(ao, 0, 1))))
    VL = np.load(f'{LUZ}/vertices.npz')
    def luz_vertice(k):
        o = VL[k].copy(); mal = o[:, 10] > .3; F = Z[f'{k}|F']; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
        for _ in range(6):                                                        # vértices metidos en otra pieza: toman la luz de sus vecinos
            if not mal.any(): break
            q = e[mal[e[:, 0]] & ~mal[e[:, 1]]]; s = np.zeros_like(o); c = np.zeros(len(o)); np.add.at(s, q[:, 0], o[q[:, 1]]); np.add.at(c, q[:, 0], 1); y = c > 0; o[y] = s[y]/c[y, None]; mal = mal & ~y
        r = o[:, 6:9]/np.maximum(o[:, 6:9].mean(1, keepdims=True), 1e-5)/3; return u1(np.c_[cod(o[:, :3]), np.clip(o[:, 9], 0, 1)]), u1(np.c_[cod(o[:, 3:6]), np.zeros(len(o))]), u1(np.c_[r, np.zeros(len(o))])
    mallas, grupos = [], {}
    for k in sorted({k.rsplit('|', 1)[0] for k in Z.files if '|' in k}):
        m, c, g, sala, mov = k.split('|'); V, Nn, T, U, C, L, F = (Z[f'{k}|{q}'] for q in 'VNTUCLF'); C = C.copy(); n = 'liso' if m in LISO else m
        if m in LISO: C[:, 3] = LISO[m]
        at = dict(P=V, N=Nn, F=F)
        if m == 'emisivo': at['C'] = np.c_[C[:, :3], np.full(len(C), float(g))].astype(np.float32)
        else:
            if n != 'liso': at['T'] = T; at['U'] = np.round(np.c_[U[:, 0], 1-U[:, 1]]*8192)/8192
            at['C'] = C.astype(np.float32) if m in LUZ_PROPIA else C
            if m not in LUZ_PROPIA:
                if c == 'M': at['L'] = L
                else: at['LA'], at['LB'], at['LC'] = luz_vertice(k)
        grupos.setdefault((sala, mov, n, c), []).append(at)
    for (sala, mov, n, c), l in grupos.items():
        q = {k: np.concatenate([a[k] for a in l]) for k in l[0] if k != 'F'}; b = 0; F = []
        for a in l: F.append(a['F']+b); b += len(a['P'])
        p, e, t = cuantiza(q['P']); at = dict(POSITION=p, NORMAL=i2(q['N']) if c == 'V' and n not in ('objetos', 'enseres', 'equipos') else i1(q['N']))
        if 'T' in q: at['TANGENT'] = i1(q['T']); at['TEXCOORD_0'] = q['U'].astype(np.float32)
        at['COLOR_0'] = q['C'] if n == 'emisivo' or n in LUZ_PROPIA else u1(q['C'])
        if 'L' in q: at['TEXCOORD_1'] = u2(q['L'])
        if 'LA' in q: at['_LUZA'], at['_LUZB'], at['_LUZC'] = q['LA'], q['LB'], q['LC']
        mallas.append(dict(n=f'{sala}.{mov}.{n}_{c}', at=at, idx=np.concatenate(F), esc=e, tras=t))
    escribe(f'{SALIDA}/malla.glb', mallas); print(nombre, len(mallas), 'mallas', sum(len(m['idx']) for m in mallas), 'triángulos')
    # Sondas: armónicos (float16) y reflejos prefiltrados en RGBA8 (A = grupo secundario), y aparte cielo y alarma. Las salas los comparten en orden
    S = np.load(f'{LUZ}/sondas.npz'); R = S['reflejo'].astype(np.float32); n = len(R); i, o_ = f'{SALIDA}/r_in.bin', f'{SALIDA}/r_out.bin'; R.tofile(i); subprocess.run([f'{FUENTE}/filtro', i, o_, str(n), '512', '7'], check=True); q = np.fromfile(o_, np.float32); os.remove(i); os.remove(o_); o = 0; b1, b2 = [], []
    for k in range(7):
        w, h = 256 >> k, 128 >> k; m = q[o:o+n*w*h*6].reshape(n, h, w, 6); o += m.size; b1.append(u1(cod(np.concatenate([m[..., :3], m[..., 3:4]], 3))).tobytes())
        if k: b2.append(u1(cod(np.concatenate([m[..., 4:], m[..., :2]*0], 3))).tobytes())
    sh = S['sh'].astype(np.float16).tobytes(); a = b = 0
    for s in J['salas']: s['malla']['desde'] = a; a += len(s['malla']['x'])*len(s['malla']['y'])*len(s['malla']['z']); s['sondas']['capa'] = b; b += s['sondas']['n']
    cab = dict(bytesSh=len(sh), capas=n, bytes1=sum(map(len, b1)), bytes2=sum(map(len, b2)), **{k: J[k] for k in ('salas', 'luces', 'choques', 'testigos', 'camaras', 'paneles', 'portales', 'rejas', 'vigas', 'extra') if k in J})
    c = json.dumps(cab).encode(); c += b' '*(-len(c) % 4); crudo = np.uint32(len(c)).tobytes()+c+sh+b'\0'*(-len(sh) % 4)+b''.join(b1)+b''.join(b2); open(f'{SALIDA}/luz.bin', 'wb').write(zlib.compress(crudo, 9)); print('luz.bin', round(len(crudo)/1e6, 2), '→', round(os.path.getsize(f'{SALIDA}/luz.bin')/1e6, 2), 'MB')
if __name__ == '__main__':
    for n in sys.argv[1:]: bloque(n)
