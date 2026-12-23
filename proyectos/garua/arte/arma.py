"""Hornea y pinta las armas y los guantes. Antes: armas.sh (mallas y despliegue). Uso: arma.py hornea ATLAS… | pinta ATLAS… | tramas | glb ARMA…"""
import sys, os, struct, subprocess; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *; from glb import *
A = f'{FUENTE}/arma'; N = 2048; UV = {'arma': ['corredera', 'armazon', 'gatillo', 'cargador'], 'manos': ['mano_der', 'mano_izq', 'mano_carga'], 'tordo1': ['tordo_cuerpo', 'tordo_cargador', 'tordo_cierre', 'tordo_gatillo'], 'manost': ['tordo_der', 'tordo_izq', 'tordo_carga'],
  'peli': ['peli_cuerpo', 'peli_bomba', 'peli_gatillo', 'cartucho'], 'manosp': ['peli_der', 'peli_izq'], 'lapa': ['lapa'], 'manosl': ['lapa_mano'], 'filos': ['colibri', 'hacha'], 'manosf': ['filo_der'], 'cerni': ['cerni_cuerpo', 'cerni_visor', 'cerni_cargador', 'cerni_cierre', 'cerni_gatillo']}
# Cada arma en primera persona: atlas de metal, atlas de manos y mangas (muñeca, codo, giro y mano que cubre)
ARMAS = {'arma': (['arma', 'manos'], [('der', (25, -76, 146), (62, -176, 330), 2.2, 1, 'mano_der'), ('izq', (-50, -92, 136), (-168, -196, 300), -.6, -1, 'mano_izq'), ('carga', (-40, -196, 142), (-150, -330, 250), .4, -1, 'mano_carga')]),
  'tordo': (['tordo1', 'manost'], [('der', (25, -79, 151), (62, -178, 335), 2.2, 1, 'tordo_der'), ('izq', (-46, -90, -80), (-158, -216, 100), -.6, -1, 'tordo_izq'), ('carga', (-40, -254, -20), (-150, -388, 88), .4, -1, 'tordo_carga')]),
  'pelicano': (['peli', 'manosp'], [('der', (25, -79, 151), (62, -178, 335), 2.2, 1, 'peli_der'), ('izq', (-20, -78, -112), (-128, -190, 92), -.6, -1, 'peli_izq')]), 'lapa': (['lapa', 'manosl'], [('izq', (-36, -92, -34), (-104, -262, 96), .3, -1, 'lapa_mano')]),
  # Las armas blancas comparten mano y atlas; el fusil usa las manos del Tordo y la izquierda del Pelícano. «atlas:piezas» toma solo esas piezas
  'colibri': (['filos:colibri', 'manosf'], [('der', (27, -84, 146), (70, -176, 332), 2.2, 1, 'filo_der')]), 'hacha': (['filos:hacha', 'manosf'], [('der', (27, -84, 146), (70, -176, 332), 2.2, 1, 'filo_der')]),
  'cernicalo': (['cerni', 'manost:tordo_der,tordo_carga', 'manosp:peli_izq'], [('der', (25, -79, 151), (62, -178, 335), 2.2, 1, 'tordo_der'), ('izq', (-20, -78, -112), (-128, -190, 92), -.6, -1, 'peli_izq'), ('carga', (-40, -254, -20), (-150, -388, 88), .4, -1, 'tordo_carga')])}
def piezas(at): n, _, l = at.partition(':'); return n, (l.split(',') if l else UV[n])
GRUPO = {**{n: ['cerni_cuerpo', 'cerni_visor', 'cerni_cargador', 'cerni_cierre', 'cerni_gatillo', 'tordo_der', 'peli_izq@28'] for n in UV['cerni']}, 'colibri': ['colibri', 'filo_der'], 'hacha': ['hacha', 'filo_der'], 'filo_der': ['colibri', 'filo_der'], 'tordo_carga': ['tordo_cargador', 'tordo_carga'], 'tordo_cargador': ['tordo_cuerpo', 'tordo_cargador'], 'cartucho': ['cartucho'], 'mano_carga': ['cargador', 'mano_carga'], 'tordo': ['tordo']}
def vecinas(n):
    """Piezas que le hacen sombra a otra: las que se ven junto a ella en reposo."""
    if n in GRUPO: return GRUPO[n]
    for at, _ in ARMAS.values():
        l = [q for g in at for q in piezas(g)[1] if q not in ('mano_carga', 'tordo_carga', 'cartucho')]
        if n in l: return l
    return [n]
def lp(n, k='lp'): d = open(f'{A}/{n}_{k}.bin', 'rb').read(); nv, nt = np.frombuffer(d, np.uint32, 2); return np.frombuffer(d, np.float32, nv*3, 8).reshape(-1, 3), np.frombuffer(d, np.float32, nv*3, 8+nv*12).reshape(-1, 3), np.frombuffer(d, np.uint32, nt*3, 8+nv*24).reshape(-1, 3)
def tangentes(V, Nn, U, F):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; u, v = U[F[:, 1]]-U[F[:, 0]], U[F[:, 2]]-U[F[:, 0]]; d = u[:, 0]*v[:, 1]-v[:, 0]*u[:, 1]; s = np.where(np.abs(d) < 1e-12, 0, 1/np.where(np.abs(d) < 1e-12, 1, d))[:, None]
    t, w = ((b-a)*v[:, 1:]-(c-a)*u[:, 1:])*s, ((c-a)*u[:, :1]-(b-a)*v[:, :1])*s; ar = np.linalg.norm(np.cross(b-a, c-a), axis=1, keepdims=True); t = t/np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)*ar; w = w/np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9)*ar
    T, B = np.zeros_like(V), np.zeros_like(V)
    for i in range(3): np.add.at(T, F[:, i], t); np.add.at(B, F[:, i], w)
    T = T-Nn*(T*Nn).sum(1, keepdims=True); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); return np.c_[T, np.where((np.cross(Nn, T)*B).sum(1) < 0, -1., 1.)].astype(np.float32)
def raster(V, Nn, T, U, F, buf, prof, borde=.75):
    q = np.stack([U[:, 0]*N-.5, (1-U[:, 1])*N-.5], 1)
    for f in F:
        a, b, c = q[f]; x0, y0 = np.floor(q[f].min(0)-borde).astype(int); x1, y1 = np.ceil(q[f].max(0)+borde).astype(int); x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, N-1), min(y1, N-1)
        d = (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1+1), np.arange(y0, y1+1)); u = ((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; v = ((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d; m = np.minimum(np.minimum(u, v), 1-u-v); k = np.sqrt(abs(d)); ok = (m*k > -borde) & (m*k > prof[Y, X])
        if not ok.any(): continue
        X, Y, u, v = X[ok], Y[ok], u[ok], v[ok]; prof[Y, X] = np.minimum(m[ok]*k, .4); w = 1-u-v; I = np.concatenate([V, Nn, T], 1); buf[Y, X] = w[:, None]*I[f[0]]+u[:, None]*I[f[1]]+v[:, None]*I[f[2]]
norma = lambda v: v/np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
def remapea(img, x, y, **k):                             # cv2.remap no admite filas de más de 32 767 muestras
    n = len(x); h = -(-n//4096); c = lambda a: np.resize(np.pad(a.astype(np.float32), (0, h*4096-n)), (h, 4096)); s = cv2.remap(img, c(x), c(y), cv2.INTER_LINEAR, **k); return s.reshape(h*4096, *s.shape[2:])[:n]
def tri(img, P, Nn, mm):
    """Muestreo triplanar en milímetros."""
    w = np.abs(Nn)**4; w /= w.sum(1, keepdims=True); o = 0
    for i, (a, b) in enumerate(((2, 1), (0, 2), (0, 1))):
        x, y = P[:, a]/mm*img.shape[1] % img.shape[1], P[:, b]/mm*img.shape[0] % img.shape[0]; s = remapea(img, x, y, borderMode=cv2.BORDER_WRAP); o = o+s*(w[:, i] if s.ndim == 1 else w[:, i:i+1])
    return o
sp = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def sellos():
    f = open(f'{A}/sellos.bin', 'rb'); n = struct.unpack('<i', f.read(4))[0]; S = []
    for _ in range(n): w, h, mm = struct.unpack('<iif', f.read(12)); S.append((np.frombuffer(f.read(w*h*4), np.float32).reshape(h, w), mm))
    return S
def en(s, u, v): d, mm = s; x, y = u/mm+d.shape[1]*.5-.5, d.shape[0]*.5-.5-v/mm; return remapea(d, x, y, borderMode=cv2.BORDER_CONSTANT, borderValue=9) if len(x) else x
def sopa(nn):                                               # «pieza@dy» la pone más arriba, donde la lleva otra arma
    def una(n): n, _, dy = n.partition('@'); V, _, F = lp(n, 'hp'); return (V+np.array([0, float(dy or 0), 0], np.float32))[F].reshape(-1, 9)
    return np.concatenate([una(n) for n in nn])        # malla fina: con la simplificada hay puntos que quedan dentro
def oclusion(nombres, P, Nn, rayos=40, dist=55, extra=None):
    T = sopa(nombres); T = T if extra is None else np.concatenate([T, extra]); w = lambda r, a: open(r, 'wb').write(np.int32(len(a)).tobytes()+np.ascontiguousarray(a, np.float32).tobytes()); z = os.getpid(); w(f'{A}/t{z}.bin', T); w(f'{A}/p{z}.bin', np.c_[P+Nn*.35, Nn]); subprocess.run([f'{FUENTE}/oclusion', f'{A}/t{z}.bin', f'{A}/p{z}.bin', f'{A}/o{z}.bin', str(rayos), str(dist)], check=True); o = np.fromfile(f'{A}/o{z}.bin', np.float32); [os.remove(f'{A}/{k}{z}.bin') for k in 'tpo']; return o

def hornea(at):
    Z = np.load(f'{A}/uv_{at}.npz'); buf, prof = np.zeros((N, N, 10), np.float32), np.full((N, N), -9., np.float32); pid = np.full((N, N), -1, np.int8); D = {}
    for i, n in enumerate(UV[at]):
        V, Nn, U, F = (Z[f'{n}|{k}'] for k in 'VNUF'); T = tangentes(V, Nn, U, F); a = prof.copy(); raster(V, Nn, T, U, F, buf, prof); pid[prof > a] = i
    o = np.zeros((N, N, 10), np.float32)
    for i, n in enumerate(UV[at]):
        m = pid == i; b = buf[m]; open(f'{A}/q_{n}.bin', 'wb').write(np.int32(len(b)).tobytes()+np.c_[b[:, :3], norma(b[:, 3:6])].astype(np.float32).tobytes()); subprocess.run([f'{FUENTE}/escultor', 'hornea', n, f'{A}/q_{n}.bin', f'{A}/r_{n}.bin', '1.0' if at in ('arma', 'tordo1', 'peli', 'lapa', 'filos', 'cerni') else '2.0' if at == 'tordo' else '1.6'], check=True); r = np.fromfile(f'{A}/r_{n}.bin', np.float32).reshape(-1, 9)
        o[m] = np.c_[r, oclusion(vecinas(n), r[:, :3], r[:, 3:6])]
    np.savez(f'{A}/horneado_{at}.npz', buf=buf, pid=pid, o=o); print(at, 'cobertura', round(float((pid >= 0).mean()), 3))

def pinta(at):
    d = np.load(f'{A}/horneado_{at}.npz'); buf, pid, o = d['buf'], d['pid'], d['o']; m = pid >= 0; b, r = buf[m], o[m]; p = pid[m]; P, G, cur, hue, mat, ao = r[:, :3], norma(r[:, 3:6]), r[:, 6], r[:, 7], np.round(r[:, 8]).astype(int), np.clip(r[:, 9], 0, 1)
    Nl = norma(b[:, 3:6]); T = b[:, 6:9]; T = norma(T-Nl*(T*Nl).sum(1, keepdims=True)); B = np.cross(Nl, T)*np.sign(b[:, 9:]); nt = np.stack([(G*T).sum(1), (G*B).sum(1), (G*Nl).sum(1)], 1); nt[:, 2] = np.maximum(nt[:, 2], .05)
    f1, f2, f3 = (tri(ruido(512, 512, e, s, k), P, G, mm) for e, s, k, mm in ((60, 1, 1.5, 40), (30, 2, 1.1, 15), (200, 3, 1.7, 110))); raya = tri(ruido(1024, 1024, 40, 5, .75, ex=.05, ey=1.6), P, G, 60); huella = tri(np.ascontiguousarray(gris(lee('acg/Fingerprints002/Fingerprints002_2K-JPG_Opacity.jpg', 1024))), P, G, 95); imp = np.ascontiguousarray(gris(lee('acg/SurfaceImperfections003/SurfaceImperfections003_2K-JPG_Opacity.jpg', 1024))); imp = tri(imp, P, G, 80)
    n = len(P); c, met, rug, emi = np.zeros((n, 3), np.float32), np.zeros(n, np.float32), np.full(n, .6, np.float32), np.zeros(n, np.float32); filo = lambda a, z: sp(a, z, cur*(.45+1.1*f1)+(f2-.5)*.5); hondo = 1-sp(.35, .95, hue)
    def pon(q, col, me, ru): c[q] = np.asarray(col, np.float32) if np.ndim(col) < 2 else col[q]; met[q] = me; rug[q] = ru if np.ndim(ru) == 0 else ru[q]
    def capa(k, col, me, ru): c[:] = c*(1-k[:, None])+np.asarray(col, np.float32)*k[:, None]; met[:] = met*(1-k)+me*k; rug[:] = rug*(1-k)+(ru if np.ndim(ru) == 0 else ru)*k
    if not at.startswith('manos'):
        var = (.86+.28*f3)[:, None]
        pon(mat == 0, np.array([.088, .091, .099])*var, 1, .37+.13*(f3-.5)+.10*(f2-.5)); pon(mat == 1, np.array([.0175, .0180, .0190])*(.8+.4*f3)[:, None]+.006*np.clip(cur, 0, 1)[:, None], 0, .60+.16*(f3-.5)-.10*sp(.1, .8, cur)); pon(mat == 2, np.array([.46, .445, .425])*var, 1, .27+.16*(raya-.5)); pon(mat == 3, np.array([.060, .056, .048])*var, 0, .56+.18*(f3-.5)); pon(mat == 4, np.array([.080, .081, .086])*var, 1, .40+.12*(f2-.5)); pon(mat == 5, (.10, .55, .26), 0, .25); pon(mat == 6, (.62, .62, .58), 0, .5); pon(mat == 7, (.78, .50, .20), 1, .24); pon(mat == 8, np.array([.150, .0105, .0085])*var, 0, .46+.14*(f2-.5)); pon(mat == 9, (.004, .005, .006), 0, .10)
        pon(mat == 10, np.array([.052, .054, .060])*var, 1, .40+.12*(f3-.5)+.12*(raya-.5)); pon(mat == 11, np.array([.300, .0165, .0110])*var, 0, .34+.14*(f2-.5)); pon(mat == 12, np.array([.0185, .0190, .0205])*(.8+.4*f3)[:, None]+.007*np.clip(cur, 0, 1)[:, None], 0, .72-.12*sp(.1, .8, cur)); pon(mat == 13, np.array([.52, .30, .10])*var, 1, .30); pon(mat == 14, np.array([.128, .088, .053])*(.84+.32*f3)[:, None], 0, .52+.14*(f2-.5)); pon(mat == 15, (.062, .046, .098), 1, .07)
        ac = ((mat == 0)|(mat == 4))*np.where((at == 'cerni') & (p == 1), .22, 1.); capa(filo(.62, 1.5)*ac*.85, (.43, .42, .40), 1, .30); capa(filo(.55, 1.3)*(mat == 3)*.9, (.50, .50, .49), 1, .36); capa(filo(.60, 1.4)*(mat == 14)*.8, (.47, .46, .44), 1, .34); capa(filo(.45, 1.1)*(mat == 11)*.95, (.36, .35, .34), 1, .36); capa(sp(.70, .80, raya)*(mat == 11)*.30, (.12, .012, .009), 0, .5); capa(sp(.735, .80, raya)*ac*.35*(cur > -.2), (.20, .20, .20), 1, .30)
        if at == 'cerni': rug[:] = rug+.10*((p == 1) & (mat == 4))               # anodizado mate del visor
        rug[:] = np.clip(rug-.10*sp(.35, .8, huella)*ac+.13*sp(.45, .85, imp)*ac, .18, .95); capa(hondo*.55*(mat != 5)*(mat != 6)*(mat != 15)*sp(.3, .7, f3+.2), (.016, .0155, .0145), 0, .88)
        # Hollín en la boca y rótulos pintados sobre el grabado
        S = sellos(); x, y, z = P.T; t = np.full(n, 9., np.float32); bl = (.30, .31, .31)
        if at == 'arma':
            capa(sp(-248, -262, P[:, 2])*(p == 1)*.7*sp(.3, .6, f3+.25), (.012, .011, .010), 0, .8); cor = p == 0
            q = cor & (x < -11); t[q] = en(S[0], z[q]+14, y[q]-1.2); q = cor & (x > 11); t[q] = en(S[1], -(z[q]+52), y[q]-1.2); q = cor & (z > 80); t[q] = en(S[4], x[q], y[q]+6.2); capa((1-sp(-.02, .06, t))*.92, (.30, .31, .31), 0, .62)
            q = (p == 1) & (mat == 2) & (y > 10); t[:] = 9; t[q] = en(S[2], z[q]+8, -(x[q]-1.5)); capa((1-sp(-.02, .05, t))*.8, (.05, .05, .05), 0, .7)
        elif at == 'tordo1':
            c0 = p == 0; q = c0 & (x < -11); t[q] = np.minimum(en(S[5], z[q]-66, y[q]+5), en(S[7], z[q]-116, y[q]-9.5)); q = c0 & (x > 11); t[q] = en(S[6], -(z[q]-70), y[q]+5); capa((1-sp(-.02, .06, t))*.92, bl, 0, .62); capa(sp(-236, -258, z)*c0*(mat == 0)*.75*sp(.3, .6, f3+.25), (.012, .011, .010), 0, .8)
        elif at == 'peli':
            # Vaina de plástico: estrías a lo largo y cierre en estrella en la punta
            q = mat == 8; suelto = p == 3; zi = 8+21.5*np.clip(np.round((z-8)/21.5), 0, 3); u, v = np.where(suelto, x, x+28.5), np.where(suelto, y, z-zi); R_ = np.maximum(np.hypot(u, v), 1e-3); th = np.arctan2(v, u); et = np.where(suelto[:, None], np.stack([-v, u, u*0], 1), np.stack([-v, u*0, u], 1))/R_[:, None]
            tapa_ = np.abs(np.where(suelto, G[:, 2], G[:, 1])) > .8; k = np.where(tapa_, .55*np.sign(np.sin(8*th))*np.exp(-(np.sin(4*th)*R_/1.1)**2)*(R_ > 1.4), .42*np.sin(30*th))*q; nt[:, :2] += np.stack([(et*T).sum(1), (et*B).sum(1)], 1)*k[:, None]
            c[q & tapa_] *= (1-.65*np.exp(-(np.sin(4*th)*R_/.8)**2))[q & tapa_][:, None]; c[q & (R_ < 1.6) & tapa_] *= .35; capa(q*.35*sp(.35, .8, f1), (.020, .014, .012), 0, .7)
            c0 = p == 0; q = c0 & (x > 12); t[q] = en(S[8], -(z[q]-76), y[q]+6); q = c0 & (x < -12) & (z > 88); t[q] = en(S[9], z[q]-92, y[q]+13); capa((1-sp(-.02, .06, t))*.92, bl, 0, .62); capa(sp(-392, -412, z)*c0*sp(-8, 2, y)*.75*sp(.3, .6, f3+.25), (.012, .011, .010), 0, .8)
        elif at == 'cerni':
            c0 = p == 0; q = c0 & (x < -11) & (mat == 0); t[q] = en(S[14], z[q]-34, y[q]-3); q = c0 & (x > 11) & (mat == 14); t[q] = en(S[15], -(z[q]-40), y[q]+15.5); capa((1-sp(-.02, .06, t))*.92, bl, 0, .62); capa(sp(-628, -650, z)*c0*(mat == 3)*.8*sp(.3, .6, f3+.25), (.012, .011, .010), 0, .8)
            # Marcas blancas de las torretas y un aro de color en el ocular
            rv = np.hypot(x, y-61); ar = np.arctan2(z+10, x); k = (p == 1) & (mat == 4); q = k & (y > 79) & (y < 82.6) & (np.hypot(x, z+10) < 14.5); u = ar/(2*np.pi)*40; t[:] = 9; t[q] = np.abs(u-np.round(u))[q]*2.1-.28; ar = np.arctan2(z+10, y-61); u = ar/(2*np.pi)*40; q = k & (np.abs(x) > 18.2) & (np.abs(x) < 21.4) & (np.hypot(y-61, z+10) < 14.8); t[q] = np.abs(u-np.round(u))[q]*2-.28; capa((1-sp(-.02, .06, t))*.85, (.42, .42, .40), 0, .6)
        elif at == 'filos':
            # Coordenadas del mango (las mismas de filos.h): w hacia la palma y s hacia la hoja
            q_s, q_w = (y+38)*.9465-(z-64)*.3227, (z-64)*.9465+(y+38)*.3227; hoja = mat == 10; s_ = q_s-22; tt = np.clip(s_/142, 0, 1); lomo = 13.2-9.6*sp(.60, 1, tt)*tt; vien = -15.6+1.2*np.sin(tt*3.1)+19*np.maximum(0, (tt-.56)/.44)**2.1; b1, b2 = q_w-vien, lomo-q_w
            bis = np.maximum(1-sp(4.6, 5.0, b1+(f2-.5)*.25), (1-sp(3.0, 3.4, b2+(f2-.5)*.25))*(tt > .62)); capa(bis*hoja, np.array([.50, .49, .475])*(.86+.28*raya)[:, None], 1, .22+.12*(raya-.5)); capa((1-sp(.12, .5, b1))*hoja, (.74, .73, .71), 1, .16); capa(sp(.72, .82, raya)*hoja*.45, (.24, .24, .245), 1, .30)
            q = hoja & (x < 0); t[q] = en(S[11], -(s_[q]-54), q_w[q]+.6); q = hoja & (x > 0); t[q] = en(S[12], s_[q]-66, q_w[q]+5.6); capa((1-sp(-.02, .06, t))*.92, (.40, .40, .39), 0, .55)
            # Cabeza de la hachuela: filo desnudo de borde irregular y letras blancas gastadas
            roja = mat == 11; w2 = q_w-5.5*np.clip((q_s-20)/190, 0, 1)**2; hf, hs = -w2, q_s-176; fl = 108-np.hypot(hf+46, hs+4)+(f1-.5)*2.4+(f2-.5)*1.4; capa((1-sp(8.6, 9.2, fl))*roja*(hf > 12), np.array([.46, .45, .435])*(.84+.32*raya)[:, None], 1, .25+.14*(raya-.5)); capa((1-sp(.2, .8, 108-np.hypot(hf+46, hs+4)))*roja, (.72, .71, .69), 1, .17)
            t[:] = 9; q = roja & (x < 0); t[q] = en(S[13], -(hf[q]-36), hs[q]); capa((1-sp(-.03, .08, t))*.9*sp(.12, .3, f1), (.55, .54, .50), 0, .6)
        elif at == 'lapa': q = z > 9; t[q] = en(S[10], x[q]+4, y[q]-55.3); capa((1-sp(-.02, .06, t))*.92, (.42, .43, .42), 0, .6)
        emi[mat == 5] = 1; sel = met
        g = tri(ruido(512, 512, 7, 31, .8), P, G, 7)-.5; nt[:, :2] += (np.stack([g, tri(ruido(512, 512, 7, 32, .8), P, G, 7)-.5], 1)*.20)*(mat == 1)[:, None]
    else:
        var = (.88+.24*f3)[:, None]; pon(mat == 0, np.array([.0215, .0225, .0245])*var, 0, .88); pon(mat == 1, np.array([.0300, .0295, .0285])*var, 0, .84+.06*(f2-.5)); pon(mat == 2, np.array([.0130, .0135, .0140])*var, 0, .44+.12*(f3-.5)); pon(mat == 3, np.array([.0165, .0170, .0185])*var, 0, .72)
        capa(sp(.10, .55, cur*(.6+.8*f1))*.40*(mat != 2), (.058, .057, .054), 0, .84); capa(filo(.35, 1.0)*(mat == 2)*.5, (.045, .045, .045), 0, .55); capa(hondo*.55, (.006, .006, .006), 0, .92)
        sel = np.choose(np.clip(mat, 0, 3), [0., .5, 1., 0.]).astype(np.float32)          # qué trama usa el sombreador
    def im(v, k): a = np.zeros((N, N, k), np.float32); a[m] = v if k > 1 else v[:, None]; return a
    from scipy import ndimage as nd; i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); L = lambda a: a[i[0], i[1]]
    ng = (nt/np.linalg.norm(nt, axis=1, keepdims=True))*.5+.5; esc = lambda n_, a: cv2.imwrite(f'{A}/{at}_{n_}.png', (np.clip(a[..., [2, 1, 0]+([3] if a.shape[2] == 4 else [])], 0, 1)*255+.5).astype(np.uint8))
    esc('color', np.dstack([srgb(L(im(c, 3))), L(im(1-emi, 1))])); esc('normal', L(im(ng, 3))); esc('orm', L(im(np.stack([ao, rug, sel], 1), 3)))

def tramas():
    """Tela y gamuza repetibles para el detalle fino de guantes y mangas: normales en RG, color en B y rugosidad en A."""
    def guarda_t(n, h, nn, k): h = (h-h.mean())/h.std(); cv2.imwrite(f'{A}/{n}.png', (np.clip(np.dstack([.5+h*.10, .5+nn[..., 1]*.5*k, .5+nn[..., 0]*.5*k, .5-h*.05]), 0, 1)*255+.5).astype(np.uint8))
    nn = lee('acg/Fabric030/Fabric030_2K-JPG_NormalGL.jpg', 2048)[..., :3]*2-1; r = lambda a: cv2.resize(a, (1024, 1024), interpolation=cv2.INTER_AREA); cc = luma(lee('acg/Fabric030/Fabric030_2K-JPG_Color.jpg', 2048, True)); guarda_t('tela', r(cc), r(nn), 1.5)
    N2 = 512; h = ruido(N2, N2, 9, 61, .75)+.6*ruido(N2, N2, 26, 62, 1.); guarda_t('gamuza', h, normal_de(h, 3.2), 1.)

def mangas(arma='arma'):
    d = np.load(f'{A}/manga.npz'); V, Nn, F = d['V']*1000, d['N'], d['F']; open(f'{A}/manga_hp.bin', 'wb').write(np.uint32([len(V), len(F)]).tobytes()+V.astype(np.float32).tobytes()+Nn.astype(np.float32).tobytes()+F.astype(np.uint32).tobytes()); subprocess.run(['node', f'{os.path.dirname(os.path.abspath(__file__))}/simplifica.mjs', f'{A}/manga_hp.bin', f'{A}/manga_lp.bin', '5600'], check=True)
    V, Nn, F = lp('manga'); F = F.astype(np.int64); R = {}
    for n, mu, codo, giro, esp, cc in ARMAS[arma][1]:
        mu, codo = np.array(mu, float), np.array(codo, float); z = (codo-mu)/np.linalg.norm(codo-mu); x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); y = np.cross(z, x); c, s = np.cos(giro), np.sin(giro); X, Y = x*c+y*s, y*c-x*s; M = np.stack([X*esp, Y, z], 1); W = V@M.T+mu+z*19; Q = norma(Nn@M.T); f = F if esp > 0 else F[:, ::-1]
        # Costura de la textura del lado de abajo, lejos de la cámara
        ab = np.arctan2((W-mu)@x, (W-mu)@y); u = ab/(2*np.pi)*20; v = V[:, 2]/13.; q = u[f]; cr = np.ptp(q, axis=1) > 10; f2 = f.copy(); idx = {}; Va, Na, Ua, Oa = [W], [Q], [np.c_[u, v]], len(W); ex = []
        for i in np.nonzero(cr)[0]:
            for k in range(3):
                j = f[i, k]
                if u[j] < 0:
                    if j not in idx: idx[j] = Oa+len(ex); ex.append(j)
                    f2[i, k] = idx[j]
        ex = np.array(ex, int); W2, Q2, U2 = np.r_[W, W[ex]], np.r_[Q, Q[ex]], np.r_[np.c_[u, v], np.c_[u[ex]+20, v[ex]]]; ext = W[f].reshape(-1, 9); todos = vecinas(cc); ao = oclusion(todos, W2, Q2, 96, 60, ext.astype(np.float32))
        R[n] = (W2.astype(np.float32), Q2.astype(np.float32), U2.astype(np.float32), f2, ao); print('manga', n, len(W2), len(f2), 'ao', ao.mean().round(2))
    return R

def glb(arma='arma'):
    M = []; ats, _ = ARMAS[arma]
    for at, pz in map(piezas, ats):
        Z = np.load(f'{A}/uv_{at}.npz')
        for n in pz:
            V, Nn, U, F = (Z[f'{n}|{k}'] for k in 'VNUF'); T = tangentes(V, Nn, U, F); p, e, t = cuantiza(V); M.append(dict(n=n, at=dict(POSITION=p, NORMAL=i2(Nn), TANGENT=i1(T), TEXCOORD_0=u2(np.c_[U[:, 0], 1-U[:, 1]])), idx=F, esc=e/1000, tras=t/1000))
    for n, (V, Nn, U, F, ao) in mangas(arma).items(): T = tangentes(V, Nn, U, F); p, e, t = cuantiza(V); M.append(dict(n=f'manga_{n}', at=dict(POSITION=p, NORMAL=i2(Nn), TANGENT=i1(T), TEXCOORD_0=(np.round(np.c_[U[:, 0], -U[:, 1]]*4096)/4096).astype(np.float32), COLOR_0=u1(np.c_[ao, ao, ao, ao*0+1])), idx=F, esc=e/1000, tras=t/1000))
    escribe(f'{FUENTE}/salida/{arma}_crudo.glb', M); print(arma, sum(len(m['idx']) for m in M), 'triángulos')
if __name__ == '__main__':
    # arma.py hornea|pinta ATLAS… | tramas | glb ARMA…
    if sys.argv[1] == 'tramas': tramas()
    else: [{'hornea': lambda: (hornea(q), pinta(q)), 'pinta': lambda: pinta(q), 'glb': lambda: glb(q)}[sys.argv[1]]() for q in sys.argv[2:]]
