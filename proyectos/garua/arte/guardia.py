"""Guardia de Talasa sobre un personaje de Microsoft Rocketbox: 22 huesos, atlas propio, oclusión, tres niveles de detalle y clips.
guardia.py [arma] [texturas] [exporta]   Antes: guardia_bl.py en Blender y la malla `tordo` del escultor (ver README)."""
import sys, os, json, zlib, subprocess; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *; import guardia_poses as gp; from guardia_poses import C, H, HUESOS, PADRE, BR0, BP0, OFF, nor; import arma as ar; from PIL import Image, ImageDraw, ImageFont
A, SA = f'{FUENTE}/arma', f'{FUENTE}/guardia'; RB = os.environ.get('ROCKETBOX', '/home/user/microsoft/microsoft-rocketbox')+'/Assets/Avatars/Professions/Police_Female_01/Textures/'; LET = os.environ.get('GARUA_FUENTES_TEXTO', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'node_modules/@fontsource'))
AW, AH = 4096, 2048; ZONA = dict(body=(0, 0, 2048), helmet=(2048, 0, 1024), equipment=(3072, 0, 1024), tordo=(2048, 1024, 1024), head=(3072, 1024, 512), opacity=(3584, 1024, 512))

def geometria():
    Z = gp.Z; W0 = Z['W'].astype(float); NB = gp.NB; V = Z['V']@C.T; Nc = Z['N']@C.T; T, lv, mats = Z['T'], Z['lv'], [str(m).replace('m157_', '') for m in Z['mats']]
    Nv = np.zeros_like(V); np.add.at(Nv, lv, Nc); V2, _ = gp.dobla(V, nor(Nv), W0); mapa = [H[n] if n in H else H[n.split(' ')[0]+' Hand'] if 'Finger' in n else H['Head'] for n in NB]; W = np.zeros((len(V), 22)); np.add.at(W.T, mapa, W0.T); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    # Normales de los dedos doblados: se recalculan por áreas y solo se usan donde hubo giro
    F = lv[T]; g = np.cross(V2[F[:, 1]]-V2[F[:, 0]], V2[F[:, 2]]-V2[F[:, 0]]); q = np.zeros_like(V2); [np.add.at(q, F[:, i], g) for i in range(3)]; q = nor(q); mov = np.linalg.norm(V2-V, axis=1) > 1e-4; Nc = np.where(mov[lv][:, None], q[lv], Nc); P, N, U, J, M, X = [], [], [], [], [], []; base = 0
    ocl = V2[F[np.isin(Z['mat'], [mats.index(k) for k in ('body', 'head', 'equipment', 'helmet')])]].reshape(-1, 9); vis = oc(ocl, V2[F].mean(1), nor(g), 64, 2.); G = {}
    for k in ('body', 'helmet', 'equipment', 'head', 'opacity'):
        t = T[(Z['mat'] == mats.index(k)) & ((vis > .015) | (k == 'opacity'))]; c = t.ravel(); key = np.c_[lv[c], np.round(Z['uv'][c]*1e5), np.round(Nc[c]*300)].astype(np.int64); _, pr, iv = np.unique(key, axis=0, return_index=True, return_inverse=True); cc = c[pr]; x, y, s = ZONA[k]; uv = Z['uv'][cc]; G[k] = (V2[lv[cc]], Nc[cc], uv, iv.reshape(-1, 3))
        P.append(V2[lv[cc]]); N.append(Nc[cc]); U.append(np.c_[(x+uv[:, 0]*s)/AW, (y+(1-uv[:, 1])*s)/AH]); J.append(W[lv[cc]]); X.append(iv.reshape(-1, 3)+base); M += [k]*len(t); base += len(cc)
    D = np.load(f'{A}/uv_tordo.npz'); Rg, tg = gp.AD; v = BP0[13]+(D['tordo|V']/1000@Rg.T+tg)@BR0[13].T; n = D['tordo|N']@Rg.T@BR0[13].T; uv = D['tordo|U']; x, y, s = ZONA['tordo']; P.append(v); N.append(n); U.append(np.c_[(x+uv[:, 0]*s)/AW, (y+(1-uv[:, 1])*s)/AH]); w = np.zeros((len(v), 22)); w[:, 13] = 1; J.append(w); X.append(D['tordo|F']+base); M += ['tordo']*len(X[-1])
    print({k: M.count(k) for k in dict.fromkeys(M)}, 'vértices', base+len(v)); return np.concatenate(P), nor(np.concatenate(N)), np.concatenate(U), np.concatenate(J), np.concatenate(X), np.array(M), G, ocl
def oc(T, P, Nn, rayos, dist):
    w = lambda r, a: open(r, 'wb').write(np.int32(len(a)).tobytes()+np.ascontiguousarray(a, np.float32).tobytes()); w(f'{SA}/t.bin', T); w(f'{SA}/p.bin', np.c_[P+Nn*.0012, Nn]); subprocess.run([f'{FUENTE}/oclusion', f'{SA}/t.bin', f'{SA}/p.bin', f'{SA}/o.bin', str(rayos), str(dist)], check=True); return np.fromfile(f'{SA}/o.bin', np.float32)

def pinta_tordo():
    ar.UV['tordo'] = ['tordo']; ar.N = 1024; ar.hornea('tordo'); d = np.load(f'{A}/horneado_tordo.npz'); buf, o = d['buf'], d['o']; m = d['pid'] >= 0; b, r = buf[m], o[m]; P, G, cur, hue, mat, ao = r[:, :3], ar.norma(r[:, 3:6]), r[:, 6], r[:, 7], np.round(r[:, 8]).astype(int), np.clip(r[:, 9], 0, 1); Nl = ar.norma(b[:, 3:6]); T = b[:, 6:9]; T = ar.norma(T-Nl*(T*Nl).sum(1, keepdims=True)); B = np.cross(Nl, T)*np.sign(b[:, 9:]); nt = np.stack([(G*T).sum(1), (G*B).sum(1), np.maximum((G*Nl).sum(1), .05)], 1)
    f1, f3 = ar.tri(ruido(512, 512, 60, 11, 1.5), P, G, 60), ar.tri(ruido(512, 512, 200, 13, 1.7), P, G, 190); n = len(P); c = np.array([[.085, .087, .094], [.030, .031, .033], [.45, .44, .42], [.05, .05, .05], [.07, .07, .075], [.9, .08, .05], [.6, .6, .6], [.7, .5, .2]], np.float32)[mat]*(.8+.4*f3)[:, None]; met = np.isin(mat, (0, 2, 4, 7)).astype(np.float32); rug = np.array([.38, .62, .28, .5, .42, .25, .5, .3], np.float32)[mat]+.14*(f3-.5)
    k = ar.sp(.4, 1.2, cur*(.45+1.1*f1))*(mat == 0)*.8; c = c*(1-k[:, None])+np.float32([.42, .41, .40])*k[:, None]; k = ar.sp(.5, 1.4, cur*(.45+1.1*f1))*(mat == 1)*.5; c = c*(1-k[:, None])+np.float32([.09, .09, .09])*k[:, None]; S = ar.sellos(); x, y, z = P.T; t = np.full(n, 9., np.float32); q = (x < -13.5) & (z > 0); t[q] = np.minimum(ar.en(S[5], z[q]-66, y[q]+5), ar.en(S[7], z[q]-116, y[q]-9.5)); q = x > 13.5; t[q] = ar.en(S[6], -(z[q]-70), y[q]+5); k = (1-ar.sp(-.03, .08, t))*.95; c = c*(1-k[:, None])+np.float32([.55, .55, .52])*k[:, None]; met *= 1-k
    from scipy import ndimage as nd; i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True)
    def im(v): a = np.zeros((ar.N, ar.N, 3), np.float32); a[m] = v; return a[i[0], i[1]]
    return im(c), im(nt/np.linalg.norm(nt, axis=1, keepdims=True)), im(np.stack([ao, np.clip(rug, .2, .95), met], 1))

def insignia(w, h, texto, letra=.62, fondo=(.018, .026, .030), tinta=(.62, .64, .60), marca=True, borde=True):
    """Parche bordado: emblema de las tres olas de Talasa y texto."""
    K = 4; im = Image.new('L', (w*K, h*K)); d = ImageDraw.Draw(im); hh = h*K; x = hh*.16
    if marca:
        r = hh*.36; cx, cy = x+r, hh/2; d.regular_polygon((cx, cy, r), 6, rotation=30, outline=255, width=max(2, int(r*.13)))
        for j in (-1, 0, 1): p = [(cx+r*u*.62, cy+j*r*.34+np.sin(u*np.pi*1.9)*r*.12) for u in np.linspace(-1, 1, 24)]; d.line(p, fill=255, width=max(2, int(r*.16)), joint='curve')
        x += r*2+hh*.14
    f = ImageFont.truetype(f'{LET}/barlow-condensed/files/barlow-condensed-latin-700-normal.woff', hh*letra*1.35); b = f.getbbox(texto); W = w*K-x-hh*.14; t = Image.new('L', (b[2]-b[0]+4, b[3]-b[1]+4)); ImageDraw.Draw(t).text((2-b[0], 2-b[1]), texto, fill=255, font=f); e = min(W/t.width, 1.25); t = t.resize((max(1, int(t.width*e)), int(min(hh*letra, t.height*max(1, e*.9))))); im.paste(t, (int(x+(W-t.width)/2), (hh-t.height)//2)); m = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32)/255
    if borde: q = np.zeros((h, w), np.float32); g = max(1, h//22); q[g:h-g, g:w-g] = 1; q[2*g:h-2*g, 2*g:w-2*g] = 0; m = np.maximum(m, q*.45)
    hilo = (.86+.14*np.sin(np.arange(w)[None]*2.4+np.arange(h)[:, None]*1.1))[..., None]; return np.float32(fondo)*(1-m[..., None])+np.float32(tinta)*m[..., None]*hilo

def texturas(G, ocl):
    col, nrm, orm = np.zeros((AH, AW, 3), np.float32), np.zeros((AH, AW, 3), np.float32), np.zeros((AH, AW, 3), np.float32); nrm[..., 2] = 1; orm[..., :2] = 1
    L = lambda k, t: np.asarray(Image.open(f'{RB}m157_{k}_{t}.tga')).astype(np.float32)/255
    for k in ('body', 'helmet', 'equipment', 'head'):
        c, nn, sp = lin(L(k, 'color')[..., :3]), L(k, 'normal')[..., :3]*2-1, L(k, 'specular')[..., 0]
        if k == 'body':
            # Quita los rótulos del original y cose los de Talasa en el mismo sitio
            b = cv2.dilate((L(k, 'color')[..., :3].min(2) > .42).astype(np.uint8), np.ones((9, 9))); z8 = np.zeros_like(b)
            for x, y, w, h in ((890, 876, 172, 72), (1692, 1066, 124, 56), (245, 1068, 124, 56), (1030, 1700, 160, 290)): z8[y:y+h, x:x+w] = b[y:y+h, x:x+w]
            c = lin(cv2.inpaint((srgb(c)*255).astype(np.uint8), z8, 5, cv2.INPAINT_TELEA).astype(np.float32)/255); sp[z8 > 0] = .05
        c = np.minimum(c*{'body': 2.9, 'helmet': 2.2, 'equipment': 2.2, 'head': 1.5}[k]*np.float32({'body': (.80, .95, 1.12), 'helmet': (.92, 1, 1.05), 'equipment': (.95, 1, 1), 'head': (1, 1, 1)}[k]), .8)
        ru = np.clip({'body': .90, 'helmet': .62, 'equipment': .74, 'head': .92}[k]-sp*{'body': 1.6, 'helmet': 1.1, 'equipment': 1.2, 'head': .6}[k], .28, .95); me = np.zeros_like(ru)
        if k == 'equipment': q = pasa(-c.min(2), -.45, -.75); me = q*.9; ru = ru*(1-q)+.3*q; c = c*(1-q[..., None]*.35)
        if k == 'body':
            def cose(x, y, w, h, im, giro=0):
                if giro: im = np.rot90(im, giro)
                bo = np.zeros((h, w), np.float32); bo[2:-2, 2:-2] = 1; bo = cv2.GaussianBlur(bo, (0, 0), .9)[..., None]; c[y:y+h, x:x+w] = c[y:y+h, x:x+w]*(1-bo)+im*bo; ru[y:y+h, x:x+w] = ru[y:y+h, x:x+w]*(1-bo[..., 0])+.78*bo[..., 0]
            cose(888, 880, 178, 62, insignia(178, 62, 'TALASA')); cose(1694, 1072, 122, 46, insignia(122, 46, 'SEGURIDAD', marca=False, letra=.5)); cose(246, 1074, 122, 46, insignia(122, 46, 'SEGURIDAD', marca=False, letra=.5))
            # Espalda: franja vertical en la textura, un poco inclinada
            e = np.rot90(insignia(268, 118, 'TALASA', letra=.66), -1); Mx = cv2.getRotationMatrix2D((59, 134), 4., 1); Mx[:, 2] += (1049-0, 1711-0); ca = cv2.warpAffine(np.dstack([e, np.ones(e.shape[:2], np.float32)]), Mx, (2048, 2048), flags=cv2.INTER_LINEAR); a = ca[..., 3:]; c = c*(1-a)+ca[..., :3]; ru = ru*(1-a[..., 0])+.78*a[..., 0]
        x, y, s = ZONA[k]; r = lambda a: cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA) if s != 2048 else a
        # Oclusión por texel en la pose de reposo
        v, no, uv, F = G[k]; ar.N = 1024 if s == 2048 else s; buf, prof = np.zeros((ar.N, ar.N, 10), np.float32), np.full((ar.N, ar.N), -9., np.float32); ar.raster(v.astype(np.float32), no.astype(np.float32), np.zeros((len(v), 4), np.float32), uv.astype(np.float32), F, buf, prof); m = prof > -9; o = np.ones((ar.N, ar.N), np.float32); o[m] = oc(ocl, buf[m][:, :3], ar.norma(buf[m][:, 3:6]), 48, .30)
        from scipy import ndimage as nd; i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); o = cv2.resize(o[i[0], i[1]], (s, s), interpolation=cv2.INTER_LINEAR); nn = r(nn); nn /= np.linalg.norm(nn, axis=2, keepdims=True); col[y:y+s, x:x+s], nrm[y:y+s, x:x+s], orm[y:y+s, x:x+s] = r(c), nn, np.dstack([o, r(ru), r(me)]); print(k, 'ao', o[::4, ::4].mean().round(2))
    x, y, s = ZONA['tordo']; col[y:y+s, x:x+s], nrm[y:y+s, x:x+s], orm[y:y+s, x:x+s] = pinta_tordo()
    # Visor: rayas finas y borde sucio; el color guarda la suciedad
    x, y, s = ZONA['opacity']; ra = np.maximum(ruido(s, s, 40, 71, .7, ex=.05, ey=1.4), ruido(s, s, 40, 72, .7, ex=1.4, ey=.06)); su = np.clip((ruido(s, s, 120, 73, 1.6)-.45)*2, 0, 1); col[y:y+s, x:x+s] = np.dstack([.02+su*.10+pasa(-ra, -.74, -.84)*.10]*3); orm[y:y+s, x:x+s] = np.dstack([np.ones((s, s)), .08+su*.22+pasa(-ra, -.74, -.84)*.2, np.zeros((s, s))])
    g = lambda n, a: cv2.imwrite(f'{SA}/{n}.png', (np.clip(a[..., ::-1], 0, 1)*255+.5).astype(np.uint8)); g('guardia_color', srgb(col)); g('guardia_normal', nrm*.5+.5); g('guardia_orm', orm)

def quat(R):
    q = np.empty(R.shape[:-2]+(4,)); m = R; t = np.trace(m, axis1=-2, axis2=-1); K = np.stack([1+m[..., 0, 0]-m[..., 1, 1]-m[..., 2, 2], 1-m[..., 0, 0]+m[..., 1, 1]-m[..., 2, 2], 1-m[..., 0, 0]-m[..., 1, 1]+m[..., 2, 2], 1+t], -1); a, b, c = m[..., 2, 1]-m[..., 1, 2], m[..., 0, 2]-m[..., 2, 0], m[..., 1, 0]-m[..., 0, 1]; d, e, f = m[..., 1, 0]+m[..., 0, 1], m[..., 0, 2]+m[..., 2, 0], m[..., 2, 1]+m[..., 1, 2]
    o = np.stack([np.stack([K[..., 0], d, e, a], -1), np.stack([d, K[..., 1], f, b], -1), np.stack([e, f, K[..., 2], c], -1), np.stack([a, b, c, K[..., 3]], -1)], -2); q = np.take_along_axis(o, K.argmax(-1)[..., None, None], -2)[..., 0, :]; return q/np.linalg.norm(q, axis=-1, keepdims=True)
def exporta(P, N, U, W, F, M):
    vis = M == 'opacity'; Fo = F[~vis]; T = ar.tangentes(P.astype(np.float32), N.astype(np.float32), np.c_[U[:, 0]*AW/AH, 1-U[:, 1]].astype(np.float32), F)
    with open(f'{SA}/lod_in.bin', 'wb') as f: f.write(np.uint32([len(P), Fo.size]).tobytes()+P.astype(np.float32).tobytes()+np.c_[N, U*[8, 4]].astype(np.float32).tobytes()+Fo.astype(np.uint32).tobytes())
    subprocess.run(['node', f'{os.path.dirname(os.path.abspath(__file__))}/lod.mjs', f'{SA}/lod_in.bin', f'{SA}/lod_out.bin', '99999', '5200', '2000:.05'], check=True); d = np.fromfile(f'{SA}/lod_out.bin', np.uint32); n = d[0]; L = d[1:1+n]; o = 1+n; I = []
    for l in L: I.append(d[o:o+l]); o += l
    I.append(F[vis].ravel()); ix = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ix, 1); w /= w.sum(1, keepdims=True); q = np.floor(w*255).astype(int); q[:, 0] += 255-q.sum(1); a, b = P.min(0), P.max(0); c, e = (a+b)/2, (b-a).max()/2; p = np.round((P-c)/e*32767).astype('i2'); i1 = lambda v: np.round(np.clip(v, -1, 1)*127).astype('i1'); partes = dict(pos=np.c_[p, np.zeros(len(p), 'i2')], normal=np.c_[i1(N), np.zeros(len(p), 'i1')], tangente=i1(T), uv=np.round(U*65535).astype('u2'), huesos=ix.astype('u1'), pesos=q.astype('u1'), indices=np.concatenate(I).astype('u2'))
    K = gp.clips(); cl, B, o = {}, [], 0
    for k, (Lr, pv, vel) in K.items():
        qq = quat(Lr); s = np.sign((qq[1:]*qq[:-1]).sum(-1)); s[s == 0] = 1; qq[1:] *= np.cumprod(s, 0)[..., None]; cl[k] = dict(n=len(qq), fps=gp.FPS.get(k, 30), vel=round(float(vel), 3), ini=o); B.append(np.c_[np.round(qq.reshape(len(qq), -1)*32767), np.round(pv*10000)].astype('i2')); o += len(qq)
    partes['clips'] = np.concatenate(B); cab = dict(escala=float(e), centro=c.tolist(), niveles=[len(i) for i in I], huesos=HUESOS, padre=PADRE, bindR=quat(BR0).round(6).ravel().tolist(), bindP=BP0.round(5).ravel().tolist(), off=OFF.round(5).ravel().tolist(), clips=cl, arma=dict(q=quat(gp.AD[0]).round(6).tolist(), p=gp.AD[1].round(5).tolist()), partes={}); cu = b''
    for k, v in partes.items(): r = v.tobytes(); cab['partes'][k] = [len(cu), len(r)]; cu += r+b'\0'*(-len(r) % 4)
    j = json.dumps(cab).encode(); j += b' '*(-len(j) % 4); cr = np.uint32(len(j)).tobytes()+j+cu; z = zlib.compress(cr, 9); open(f'{SA}/guardia.bin', 'wb').write(z); print('guardia.bin', len(cr), '→', len(z), 'bytes;', {k: (c['n'], c['vel']) for k, c in cl.items()})
if __name__ == '__main__':
    if 'uv' in sys.argv: subprocess.run([f'{FUENTE}/blender/blender', '-b', '-P', f'{os.path.dirname(os.path.abspath(__file__))}/uv.py', '--', f'{A}/uv_tordo.npz', 'tordo=1'], check=True, stdout=subprocess.DEVNULL)
    P, N, U, W, F, M, G, ocl = geometria()
    if 'texturas' in sys.argv: texturas(G, ocl)
    if 'exporta' in sys.argv: exporta(P, N, U, W, F, M)
