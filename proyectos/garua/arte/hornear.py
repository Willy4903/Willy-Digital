"""Prepara la escena para el horno, lo ejecuta, elimina el ruido y guarda lightmaps, luz por vértice y sondas."""
import sys, os, json, subprocess, ctypes as C; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *
W = H = 2048; LUZ = f'{FUENTE}/luz'; os.makedirs(LUZ, exist_ok=True)
SONDAS_X = [-16.5+3*i for i in range(12)]; SH = dict(x0=-17, nx=35, ys=[.4, 1.4, 2.2], zs=[-8.25, -7.5, -6.75])
TRI = np.dtype([('p', 'f4', 9), ('uv', 'f4', 6), ('lm', 'f4', 6), ('vid', 'i4', 3), ('mat', 'i4'), ('col', 'f4', 3), ('emi', 'f4', 3), ('g', 'i4')])
REC = np.dtype([('p', 'f4', 3), ('n', 'f4', 3), ('t', 'f4', 3), ('s', 'f4'), ('du', 'f4', 3), ('dv', 'f4', 3), ('isla', 'i4'), ('px', 'i4')])
LZ = np.dtype([('tipo', 'i4'), ('g', 'i4'), ('a', 'f4', 3), ('u', 'f4', 3), ('v', 'f4', 3), ('r', 'f4'), ('L', 'f4', 3), ('n', 'f4', 3), ('doble', 'i4')])

def denoise(img, filtro=b'RT'):
    L = '/opt/arte/blender/lib/'
    if not hasattr(denoise, 'lib'):
        C.CDLL(L+'libtbb.so.12', mode=C.RTLD_GLOBAL); denoise.lib = C.CDLL(L+'libOpenImageDenoise.so.2', mode=C.RTLD_GLOBAL)
    l = denoise.lib; vp = C.c_void_p; l.oidnNewDevice.restype = vp; l.oidnCommitDevice.argtypes = [vp]; l.oidnNewFilter.restype = vp; l.oidnNewFilter.argtypes = [vp, C.c_char_p]; l.oidnSetSharedFilterImage.argtypes = [vp, C.c_char_p, vp, C.c_int, C.c_size_t, C.c_size_t, C.c_size_t, C.c_size_t, C.c_size_t]; l.oidnSetFilterBool.argtypes = [vp, C.c_char_p, C.c_bool]; l.oidnCommitFilter.argtypes = [vp]; l.oidnExecuteFilter.argtypes = [vp]; l.oidnGetDeviceError.argtypes = [vp, C.POINTER(C.c_char_p)]; l.oidnGetDeviceError.restype = C.c_int
    d = l.oidnNewDevice(1); l.oidnCommitDevice(d); a = np.ascontiguousarray(img, np.float32); o = np.zeros_like(a); f = l.oidnNewFilter(d, filtro)
    for n, m in ((b'color', a), (b'output', o)): l.oidnSetSharedFilterImage(f, n, m.ctypes.data, 3, a.shape[1], a.shape[0], 0, 0, 0)
    if filtro == b'RT': l.oidnSetFilterBool(f, b'hdr', True)
    l.oidnCommitFilter(f); l.oidnExecuteFilter(f); m = C.c_char_p(); e = l.oidnGetDeviceError(d, C.byref(m)); assert e == 0, m.value
    return o

def texeles(Z, grupos):
    """Rasteriza las islas: cada texel recibe posición, normal, tangente y huella. En el borde de la isla la muestra se corre hacia adentro."""
    islas = Z['islas']; mapa_isla = np.full((H, W), -1, np.int32)
    for i, (x, y, w, h, g) in enumerate(islas): mapa_isla[y:y+h, x:x+w] = i
    ex0, ey0 = islas[:, 0], islas[:, 1]; ex1, ey1 = islas[:, 0]+islas[:, 2]-1, islas[:, 1]+islas[:, 3]-1
    hecho = np.full((H, W), -9., np.float32); buf = np.zeros((H, W, 16), np.float32)
    for k in grupos:
        V, N, T, L, F = (Z[f'{k}|{q}'] for q in 'VNTLF')
        for f in F:
            q = L[f]*[W, H]; x0, y0 = np.floor(q.min(0)-.02).astype(int); x1, y1 = np.ceil(q.max(0)+.02).astype(int); x0, y0 = max(x0, 0), max(y0, 0)
            X, Y = np.meshgrid(np.arange(x0, min(x1, W-1)+1), np.arange(y0, min(y1, H-1)+1)); i = mapa_isla[Y, X]
            c = q.mean(0).astype(int); mia = mapa_isla[min(c[1], H-1), min(c[0], W-1)]; s = i == mia; X, Y, i = X[s], Y[s], i[s]
            if not len(X): continue
            e1, e2 = q[1]-q[0], q[2]-q[0]; det = e1[0]*e2[1]-e1[1]*e2[0]
            if abs(det) < 1e-9: continue
            def bar(px, py): d0, d1 = px-q[0, 0], py-q[0, 1]; b = (d0*e2[1]-d1*e2[0])/det; c = (d1*e1[0]-d0*e1[1])/det; return b, c
            b, c = bar(X+.5, Y+.5); d = np.minimum(np.minimum(b, c), 1-b-c)*np.sqrt(abs(det)); ok = d > -.02; ok &= d > hecho[Y, X]
            if not ok.any(): continue
            X, Y, i = X[ok], Y[ok], i[ok]; hecho[Y, X] = np.minimum(d[ok], .5)
            bx = np.clip(X, ex0[i]+.35, ex1[i]-.35)+.5; by = np.clip(Y, ey0[i]+.35, ey1[i]-.35)+.5; b, c = bar(bx, by); a = 1-b-c
            M = lambda A: a[:, None]*A[f[0]]+b[:, None]*A[f[1]]+c[:, None]*A[f[2]]
            P1, P2 = V[f[1]]-V[f[0]], V[f[2]]-V[f[0]]; gx = (P1*e2[1]-P2*e1[1])/det; gy = (P2*e1[0]-P1*e2[0])/det
            hx = np.where((X == ex0[i])|(X == ex1[i]), .34, .5)[:, None]; hy = np.where((Y == ey0[i])|(Y == ey1[i]), .34, .5)[:, None]
            buf[Y, X] = np.concatenate([M(V), M(N), M(T), gx*hx, gy*hy], 1)
    y, x = np.nonzero(hecho > -5); b = buf[y, x]; r = np.zeros(len(b), REC); n = b[:, 3:6]; n = n/np.linalg.norm(n, axis=1, keepdims=True); t = b[:, 6:9]; t = t-n*(t*n).sum(1, keepdims=True); t = t/np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-6)
    r['p'], r['n'], r['t'], r['s'], r['du'], r['dv'], r['isla'], r['px'] = b[:, :3], n, t, np.sign(b[:, 9]), b[:, 10:13], b[:, 13:16], mapa_isla[y, x], y*W+x
    return r, mapa_isla

def main(nd=24, nr=192, reb=5):
    Z = np.load(f'{FUENTE}/escena.npz'); J = json.load(open(f'{FUENTE}/luces.json')); K = sorted({k.rsplit('|', 1)[0] for k in Z.files if '|' in k}); KM = [k for k in K if k.split('|')[1] == 'M']; KV = [k for k in K if k.split('|')[1] == 'V']
    rt, mapa_isla = texeles(Z, KM); mapa = np.full(W*H, -1, np.int32); mapa[rt['px']] = np.arange(len(rt)); recs = [rt]; ini = {}; n = len(rt)
    for k in KV:
        V, N, T = (Z[f'{k}|{q}'] for q in 'VNT'); r = np.zeros(len(V), REC); r['p'], r['n'], r['t'], r['s'], r['px'], r['isla'] = V+N*.002, N, T[:, :3], T[:, 3], -1, -1; ini[k] = n; n += len(V); recs.append(r)
    mats, tex, tri, off = {}, [], [], 0; MT = []
    for k in K:
        m = k.split('|')[0]
        if m == 'letreros': continue                       # los estarcidos llevan alfa y no deben proyectar sombra
        if m not in mats:
            mats[m] = len(MT)
            if m in ('emisivo', 'vidrio', 'caucho', 'letreroLuz'): c = np.ones((1, 1, 4), np.float32)*(.6 if m == 'emisivo' else 1.); t = 0
            else:
                c = cv2.resize(lee(f'{SAL}/{m}_color.png', None, True)[..., :3], (1024 if m == 'objetos' else 512, 1024 if m == 'objetos' else 256 if m in ('pared', 'piso') else 512), interpolation=cv2.INTER_AREA); a = np.ones(c.shape[:2], np.float32); t = int(m == 'metal')
                if t: a = cv2.resize(lee(f'{SAL}/{m}_orm.png')[..., 0], c.shape[1::-1], interpolation=cv2.INTER_AREA)
                c = np.dstack([c, a])
            MT.append((c.shape[1], c.shape[0], off, t)); tex.append(c.ravel()); off += c.size
        V, U, L, Co, F = (Z[f'{k}|{q}'] for q in 'VULCF'); t = np.zeros(len(F), TRI); t['p'] = V[F].reshape(-1, 9); t['uv'] = U[F].reshape(-1, 6); t['lm'] = L[F].reshape(-1, 6); t['mat'] = mats[m]; t['g'] = int(k.split('|')[2]); col = Co[F[:, 0], :3]
        t['col'] = np.minimum(col, .8) if m in ('emisivo', 'letreroLuz') else col; t['emi'] = col if m in ('emisivo', 'letreroLuz') else 0; t['vid'] = F+ini[k] if k in ini else -1; tri.append(t)
    lz = np.zeros(len(J['luces'])+2, LZ)
    for q, l in zip(lz, J['luces']):
        q['g'], q['L'] = l['grupo'], l['L']
        if l['tipo'] == 'tubo': q['tipo'], q['a'], q['u'], q['r'] = 0, l['a'], np.subtract(l['b'], l['a']), l['r']
        else: q['tipo'], q['a'], q['u'], q['v'], q['doble'] = 1, l['c'], l['u'], l['v'], l.get('volumen', 0); nn = np.cross(l['u'], l['v']); q['n'] = nn/np.linalg.norm(nn)
    x0, x1, z0, z1 = J['reja']; q = lz[-2]; q['tipo'], q['g'], q['a'], q['u'], q['v'], q['n'], q['L'] = 2, 2, ((x0+x1)/2, 4.33, (z0+z1)/2), ((x1-x0)/2, 0, 0), (0, 0, (z1-z0)/2), (0, -1, 0), (4.5, 0, 0)
    q = lz[-1]; q['tipo'], q['g'], q['a'], q['r'], q['L'] = 3, 2, np.array([.50, -1, -.10])/np.linalg.norm([.50, -1, -.10]), .022, (5.0, 0, 0)
    sh = np.array([(SH['x0']+i, y, z) for i in range(SH['nx']) for y in SH['ys'] for z in SH['zs']], np.float32); rf = np.array([(x, 1.5, -7.5) for x in SONDAS_X], np.float32); R = np.concatenate(recs); T = np.concatenate(tri)
    with open('/opt/arte/horno_in.bin', 'wb') as f:
        def e(a, n): np.int32(n).tofile(f); np.ascontiguousarray(a).tofile(f)
        e(T, len(T)); e(R, len(R)); e(lz, len(lz)); e(np.array(MT, np.int32), len(MT)); tx = np.concatenate(tex).astype(np.float32); e(tx, len(tx)); np.array([W, H], np.int32).tofile(f); e(mapa, len(mapa)); e(sh, len(sh)); e(rf, len(rf))
    if nd: subprocess.run(['/opt/arte/horno', '/opt/arte/horno_in.bin', '/opt/arte/horno_out.bin', str(nd), str(nr), str(reb)], check=True)
    with open('/opt/arte/horno_out.bin', 'rb') as f:
        n = np.fromfile(f, np.int32, 1)[0]; O = np.fromfile(f, np.float32, n*12).reshape(n, 12); n = np.fromfile(f, np.int32, 1)[0]; S = np.fromfile(f, np.float32, n*54).reshape(n, 9, 6); n = np.fromfile(f, np.int32, 1)[0]; P = np.fromfile(f, np.float32, n*512*256*6).reshape(n, 256, 512, 6)
    I = np.zeros((H*W, 12), np.float32); nt = len(rt); I[rt['px']] = O[:nt]; I = I.reshape(H, W, 12); val = np.zeros(H*W, bool); val[rt['px']] = O[:nt, 10] < .22; val = val.reshape(H, W); isla = mapa_isla
    # Relleno: los inválidos toman el valor de su isla; el margen entre islas copia el texel más cercano
    from scipy import ndimage as nd2
    print('inválidos', round(100*(1-val[isla >= 0].mean()), 2), '%')
    def rellena(I, ok):
        # Dilatación dentro de la misma isla: promedio de vecinos ya válidos
        I = I.copy(); ok = ok.copy(); I[~ok] = 0
        for _ in range(400):
            falta = (isla >= 0) & ~ok; y, x = np.nonzero(falta)
            if not len(y): break
            s = np.zeros((len(y), I.shape[2]), np.float32); n = np.zeros((len(y), 1), np.float32)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                b, a = np.clip(y+dy, 0, H-1), np.clip(x+dx, 0, W-1); v = ok[b, a] & (isla[b, a] == isla[y, x]); s[v] += I[b[v], a[v]]; n[v] += 1
            v = n[:, 0] > 0
            if not v.any(): break
            I[y[v], x[v]] = s[v]/n[v]; ok[y[v], x[v]] = True
        return I, ok
    I, ok = rellena(I, val); ind = nd2.distance_transform_edt(~ok, return_distances=False, return_indices=True); I = I[ind[0], ind[1]]
    A = denoise(I[..., :3]); B = denoise(I[..., 3:6]*[1, 1, 1]); D = denoise(I[..., 6:9]); np.savez(f'{LUZ}/crudo.npz', A=A.astype(np.float16), B=B.astype(np.float16), D=D.astype(np.float16), ao=I[..., 9].astype(np.float16), isla=isla.astype(np.int16), val=val)
    pos = np.zeros((H*W, 6), np.float32); pos[rt['px'], :3] = rt['p']; pos[rt['px'], 3:] = rt['n']; np.savez(f'{LUZ}/posicion.npz', p=pos.reshape(H, W, 6)[ind[0], ind[1]].astype(np.float32))
    np.savez(f'{LUZ}/vertices.npz', **{k: O[ini[k]:ini[k]+len(Z[f'{k}|V'])] for k in KV}); np.savez(f'{LUZ}/sondas.npz', sh=S, reflejo=P.astype(np.float16)); print('E media', A[val].mean(0), 'p99', np.percentile(A[val], 99, axis=0), 'grupos p99', np.percentile(B[val], 99, axis=0))
if __name__ == '__main__': main(*map(int, sys.argv[1:]))
