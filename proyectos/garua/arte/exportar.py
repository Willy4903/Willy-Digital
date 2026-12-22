"""Convierte la escena y su luz horneada en archivos del juego: pasillo.glb (sin comprimir), lightmaps PNG y luz.bin."""
import sys, json, subprocess, zlib; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *; from glb import *
LUZ = f'{FUENTE}/luz'; Z = np.load(f'{FUENTE}/escena.npz'); J = json.load(open(f'{FUENTE}/luces.json')); X0, X1, Z0, Z1 = J['reja']
cod = lambda x: np.sqrt(np.maximum(x, 0)/(np.maximum(x, 0)+1))          # compresión del rango: se decodifica con c²/(1-c²)
def muestra(m, x, y): return cv2.remap(m, (x*m.shape[1] % m.shape[1]).astype(np.float32), (y*m.shape[0] % m.shape[0]).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
N1, N2 = ruido(512, 512, 170, 11, 1.7), ruido(512, 512, 90, 12, 1.5)
def humedad(x, z):
    """Agua en el piso: lluvia bajo la reja, filtración de la cortina, goteras y humedad general."""
    n = muestra(N1, x/6, z/6)-.5; m = muestra(N2, x/2.2, z/2.2)-.5; d = np.hypot(np.maximum(np.maximum(X0-x, x-X1), 0), np.maximum(np.maximum(Z0-z, z-Z1), 0)); w = 1.05-pasa(d+n*.9+m*.4, .1, 1.15)
    w = np.maximum(w, .95*pasa(x, X0-.3, X0+.2)*(1-pasa(x, X1-.2, X1+.4))*pasa(z, -6.95, -6.75)*(1-pasa(z, -6.45, -6.38)))
    w = np.maximum(w, .92*(1-pasa(z+8.85+n*.8+m*.3, .1, .75))*pasa(x, -2.9, -2.5)*(1-pasa(x, -.5, -.1)))
    for cx, cz, r, k in ((-10.7, -6.95, 1.0, .9), (-12.9, -8.0, .8, .72), (3.5, -7.1, .9, .85), (5.9, -7.95, 1.3, .95), (9.3, -6.75, 1.0, .95), (13.5, -7.9, .9, .8), (-6.2, -7.5, 1.1, .7), (-15.6, -7.2, .8, .7)):
        q = np.hypot((x-cx)*.75, z-cz)+n*.9+m*.35; w = np.maximum(w, k*(1-pasa(q, r*.35, r)))
    return np.clip(np.maximum(w, .24+n*.5+m*.25), 0, 1)
LEAK = {i: cv2.resize(cv2.imread(f'{FUENTE}/acg/Leaking{i}/Leaking{i}_2K-JPG_Opacity.jpg', 0), (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32)/255 for i in ('001', '003', '004', '006')}
CHORROS = [(+1, -13.2, 1.5, '001'), (+1, -4.7, 1.3, '006'), (+1, 1.3, 1.6, '003'), (+1, 9.6, 1.5, '004'), (+1, 13.7, 1.2, '001'), (-1, -9.6, 1.6, '003'), (-1, -4.6, 1.2, '004'), (-1, .3, 1.7, '006'), (-1, 5.1, 1.4, '001'), (-1, 12.9, 1.5, '003')]
def chorreras(P, N):
    o = np.zeros(P.shape[:2], np.float32)
    for s, cx, an, i in CHORROS:
        u = (P[..., 0]-cx)/an+.5; v = (3-P[..., 1])/2.7; m = (N[..., 2]*s > .5) & (u > .02) & (u < .98) & (v > 0) & (v < .98); o[m] = np.maximum(o[m], muestra(LEAK[i], u, v)[m])
    return o

d = np.load(f'{LUZ}/crudo.npz'); A, B, D = (d[k].astype(np.float32) for k in 'ABD'); ao = d['ao'].astype(np.float32); pos = np.load(f'{LUZ}/posicion.npz')['p']; P, N = pos[..., :3], pos[..., 3:]
mojado = np.where((N[..., 1] > .5) & (P[..., 1] < .06), humedad(P[..., 0], P[..., 2]), 0).astype(np.float32); chorro = chorreras(P, N); razon = D/np.maximum(D.mean(2, keepdims=True), 1e-5)/3
rgba = lambda c, a: cv2.cvtColor(u1(np.dstack([c, a])), cv2.COLOR_RGBA2BGRA); baja = lambda m: cv2.resize(m, (1024, 1024), interpolation=cv2.INTER_AREA)
os.makedirs(f'{FUENTE}/salida', exist_ok=True); cv2.imwrite(f'{FUENTE}/salida/luzA.png', rgba(cod(A), mojado)); cv2.imwrite(f'{FUENTE}/salida/luzB.png', rgba(baja(razon), baja(chorro))); cv2.imwrite(f'{FUENTE}/salida/luzC.png', rgba(cod(baja(B)), baja(np.clip(ao, 0, 1))))

VL = np.load(f'{LUZ}/vertices.npz'); mallas = []; LISO = {'caucho': .55, 'vidrio': .10}
def luz_vertice(k):
    o = VL[k].copy(); mal = o[:, 10] > .3; F = Z[f'{k}|F']; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    for _ in range(6):                                                        # vértices metidos en otra pieza: toman la luz de sus vecinos
        if not mal.any(): break
        q = e[mal[e[:, 0]] & ~mal[e[:, 1]]]; s = np.zeros_like(o); c = np.zeros(len(o)); np.add.at(s, q[:, 0], o[q[:, 1]]); np.add.at(c, q[:, 0], 1); y = c > 0; o[y] = s[y]/c[y, None]; mal = mal & ~y
    r = o[:, 6:9]/np.maximum(o[:, 6:9].mean(1, keepdims=True), 1e-5)/3; return u1(np.c_[cod(o[:, :3]), np.clip(o[:, 9], 0, 1)]), u1(np.c_[cod(o[:, 3:6]), np.zeros(len(o))]), u1(np.c_[r, np.zeros(len(o))])
grupos = {}
for k in sorted({k.rsplit('|', 1)[0] for k in Z.files if '|' in k}):
    m, c, g = k.split('|'); V, Nn, T, U, C, L, F = (Z[f'{k}|{q}'] for q in 'VNTUCLF'); C = C.copy(); n = 'liso' if m in LISO else m
    if m in LISO: C[:, 3] = LISO[m]
    at = dict(P=V, N=Nn, F=F)
    if m == 'emisivo': at['C'] = np.c_[C[:, :3], np.full(len(C), float(g))].astype(np.float32)
    else:
        if n != 'liso': at['T'] = T; at['U'] = np.round(np.c_[U[:, 0], 1-U[:, 1]]*8192)/8192
        at['C'] = C.astype(np.float32) if m == 'letreroLuz' else C
        if m != 'letreroLuz':
            if c == 'M': at['L'] = L
            else: at['LA'], at['LB'], at['LC'] = luz_vertice(k)
    grupos.setdefault((n, c), []).append(at)
for (n, c), l in grupos.items():
    q = {k: np.concatenate([a[k] for a in l]) for k in l[0] if k != 'F'}; b = 0; F = []
    for a in l: F.append(a['F']+b); b += len(a['P'])
    p, e, t = cuantiza(q['P']); at = dict(POSITION=p, NORMAL=i2(q['N']) if c == 'V' and n != 'objetos' else i1(q['N']))
    if 'T' in q: at['TANGENT'] = i1(q['T']); at['TEXCOORD_0'] = q['U'].astype(np.float32)
    at['COLOR_0'] = q['C'] if n in ('emisivo', 'letreroLuz') else u1(q['C'])
    if 'L' in q: at['TEXCOORD_1'] = u2(q['L'])
    if 'LA' in q: at['_LUZA'], at['_LUZB'], at['_LUZC'] = q['LA'], q['LB'], q['LC']
    mallas.append(dict(n=f'{n}_{c}', at=at, idx=np.concatenate(F), esc=e, tras=t))
escribe(f'{FUENTE}/salida/pasillo_crudo.glb', mallas); print(len(mallas), 'mallas', sum(len(m['idx']) for m in mallas), 'triángulos')

# Sondas: armónicos (float16) y reflejos prefiltrados en RGBA8 (A = tubo que parpadea) más cielo y alarma
S = np.load(f'{LUZ}/sondas.npz'); R = S['reflejo'].astype(np.float32); n = len(R); R.tofile('/tmp/refl_in.bin'); subprocess.run([f'{FUENTE}/filtro', '/tmp/refl_in.bin', '/tmp/refl_out.bin', str(n), '512', '7'], check=True); q = np.fromfile('/tmp/refl_out.bin', np.float32); os.remove('/tmp/refl_in.bin'); os.remove('/tmp/refl_out.bin'); o = 0; b1, b2 = [], []
for k in range(7):
    w, h = 256 >> k, 128 >> k; m = q[o:o+n*w*h*6].reshape(n, h, w, 6); o += m.size; b1.append(u1(cod(np.concatenate([m[..., :3], m[..., 3:4]], 3))).tobytes())
    if k: b2.append(u1(cod(np.concatenate([m[..., 4:], m[..., :2]*0], 3))).tobytes())
from hornear import SH, SONDAS_X
sh = S['sh'].astype(np.float16).tobytes(); cab = dict(sh=dict(**SH, bytes=len(sh)), reflejo=dict(x=SONDAS_X, y=1.5, z=-7.5, niveles=7, ancho=256, bytes1=sum(map(len, b1)), bytes2=sum(map(len, b2))), luces=J['luces'], choques=J['choques'], reja=J['reja'], vigas=J['vigas'], focos=J['focos'])
c = json.dumps(cab).encode(); c += b' '*(-len(c) % 4); crudo = np.uint32(len(c)).tobytes()+c+sh+b'\0'*(-len(sh) % 4)+b''.join(b1)+b''.join(b2); open(f'{FUENTE}/salida/luz.bin', 'wb').write(zlib.compress(crudo, 9)); print('luz.bin', round(len(crudo)/1e6, 2), '→', round(os.path.getsize(f'{FUENTE}/salida/luz.bin')/1e6, 2), 'MB')
