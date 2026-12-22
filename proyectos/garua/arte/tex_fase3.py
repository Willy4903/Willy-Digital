"""Materiales de las zonas nuevas: baldosa, azulejo, corrugado, tablas, patio, losa técnica y cielo. Mismo formato que los del pasillo:
color, relieve y ORM (oclusión o máscara de pintura, rugosidad, altura o metal). Uso: python3 tex_fase3.py [nombre…]"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *
P = 'ph/texturas/'
def lote(n, t, k=1.): return lee(f'{P}{n}/Diffuse.jpg', t, True), n_lee(f'{P}{n}/nor_gl.png', t, k), gris(lee(f'{P}{n}/Rough.jpg', t)), gris(lee(f'{P}{n}/Displacement.png', t))
UNO = lambda h, w: np.ones((h, w, 3), np.float32)
def funde(m, h, w, sem, espejo=True, s=1.):
    """Tres copias desplazadas unidas por máscaras irregulares: rompe la repetición de la muestra."""
    m1, m2 = pasa(ruido(h, w, h*.33, sem), .48, .52), pasa(ruido(h, w, h*.3, sem+1), .52, .56); a, b, e = mosaico(m, h, w, 37, 211), mosaico(m, h, w, 503, 771, espejo), mosaico(m, h, w, 911, 409)
    if s < 0 and espejo: b = b*np.array([-1, 1, 1], np.float32)
    return mezcla(mezcla(a, b, m1), e, m2)
def saca(n, col, nor, orm, k=1):
    guarda(n+'_color', np.asarray(col, np.float32), True); guarda_n(n+'_normal', nor); o = np.dstack(orm).astype(np.float32); guarda(n+'_orm', cv2.resize(o, (o.shape[1]//2, o.shape[0]//2), interpolation=cv2.INTER_AREA) if k == 2 else o)

def baldosa():                                 # 2048² = 3,6 × 3,6 m, 64 baldosas de 45 cm en damero; las del mismo tono se barajan
    N = 2048; q = N//8; t = q*4; c, n, r, d = lote('floor_tiles_06', t, 1.1); o = -round(t*.180), -round(t*.006); g = np.random.default_rng(5); C, Nn, R, D = np.zeros((N, N, 3), np.float32), np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    c, n, r, d = (np.roll(m, o, (0, 1)) for m in (c, n, r, d)); par = [[(i, j) for i in range(4) for j in range(4) if (i+j) % 2 == p] for p in (0, 1)]
    for i in range(8):
        for j in range(8):
            a, b = par[(i+j) % 2][g.integers(8)]; s = np.s_[a*q:(a+1)*q, b*q:(b+1)*q]; z = np.s_[i*q:(i+1)*q, j*q:(j+1)*q]; f = g.integers(4); C[z], R[z], D[z] = (np.rot90(m[s], f) for m in (c, r, d)); x = np.rot90(n[s], f).copy(); k = f % 4; u, v = x[..., 0].copy(), x[..., 1].copy()
            x[..., 0], x[..., 1] = [(u, v), (-v, u), (-u, -v), (v, -u)][k]; Nn[z] = x; C[z] *= .90+.2*g.random()
    y, x = np.mgrid[0:N, 0:N].astype(np.float32); b = np.minimum(np.minimum(x % q, q-1-x % q), np.minimum(y % q, q-1-y % q)); j = 1-pasa(b+ruido(N, N, 30, 4)*1.2, 1.4, 3.2)
    L = luma(C)[..., None]; C = (L*.62+C*.38)*np.array([.94, 1.0, .96], np.float32)*.62; suc = pasa(ruido(N, N, 700, 6, 2.0), .46, .82); f = ruido(N, N, 22, 7, 1.2); C = C*(1-suc[..., None]*np.array([.34, .37, .43], np.float32)); C = mezcla(C, hexa('2b2a26')*UNO(N, N), j*.8)
    roto = pasa(ruido(N, N, 300, 8, 2.2)+(ruido(N, N, 40, 3, 1.4)-.5)*.12, .82, .85); C = mezcla(C, hexa('45433d')*(.7+.5*f[..., None]), roto*.85); h = (1-j*.5)*(1-roto*.6); saca('baldosa', C, n_suma(Nn, normal_de(borra(h, .9), 2.6)), [1-.4*j, np.clip(.36+(R-R.mean())*.8+suc*.24+j*.4+roto*.35, .16, 1), np.clip(.5+(ruido(N, N, 620, 9, 2.1)-.5)*.9-j*.22-roto*.2+(D-D.mean())*.2, 0, 1)], 2)

def azulejo():                                 # 1024² = 1,27 m: azulejo alargado, verde pálido, juntas sucias y piezas saltadas
    N = 1024; c, n, r, d = lote('long_white_tiles', N, 1.); L = luma(c); jt = 1-pasa(borra(d, .6), .30, .55); g = ruido(N, N, 320, 11, 1.8); f = ruido(N, N, 16, 12, 1.1); C = c*np.array([.74, .84, .76], np.float32)*.72*(.88+.24*g[..., None])
    y = (np.arange(N, dtype=np.float32)/N)[:, None]*np.ones((1, N), np.float32); ch = pasa(ruido(N, N, 200, 13, 1.5, ex=.14, ey=2.4)*.75+ruido(N, N, 380, 14, 2.)*.25, .56, .84); C = C*(1-(ch*.34)[..., None]*np.array([.7, .85, 1.1], np.float32)); C = mezcla(C, hexa('4a4336')*UNO(N, N), jt*pasa(f*.5+g*.5, .3, .7)*.75)
    saca('azulejo', C, n, [1-jt*.35, np.clip(.16+(r-r.mean())*.5+jt*.6+ch*.18, .10, 1), d])

def corrugado():
    """2048²: v 0–.5 costado de contenedor (5,82 × 2,6 m), .5–1 chapa de nave con pernos (6 × 3 m). R del ORM = máscara de pintura para teñir."""
    N = 2048; Q = N//2; col = np.zeros((N, N, 3), np.float32); nn = np.zeros((N, N, 3), np.float32); pi, ru = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32); ab, ar = np.s_[Q:], np.s_[:Q]                      # la fila 0 de la imagen es v = 1
    est = lambda m, w: np.tile(cv2.resize(m, (N//w, Q), interpolation=cv2.INTER_AREA), (1, w)+(1,)*(m.ndim-2)); y = np.arange(Q, dtype=np.float32)[:, None]/Q*np.ones((1, N), np.float32); oxi = lambda s: mezcla(hexa('2f1c12')*UNO(Q, N), hexa('7b4524')*UNO(Q, N), ruido(Q, N, 46, s, 1.2))
    # Contenedor: rayas de grúa, óxido en golpes y chorreado bajo el riel
    m3 = lambda m: cv2.resize(np.tile(cv2.resize(m, (683, Q), interpolation=cv2.INTER_AREA), (1, 3)+(1,)*(m.ndim-2)), (N, Q), interpolation=cv2.INTER_AREA); c, n, r, d = (m3(m) for m in lote('container_side', 2048, 1.)); L = luma(c); vl = np.clip(L/np.median(L), .6, 1.5); f = ruido(Q, N, 20, 21, 1.1); g = ruido(Q, N, 420, 22, 1.9)
    v, b = escamas(Q, N, 26, 23, ruido(256, 512, 40, 24, 1.5)-.5); go = pasa(v+(f-.5)*.12+(d-.5)*.10+.10*np.exp(-(1-y)/.05), .470, .492); ra = pasa(ruido(Q, N, 420, 25, 1.3, ex=7, ey=.05), .86, .90)*pasa(d, .5, .7)*pasa(g, .45, .6); le = gris(lee('acg/Leaking003/Leaking003_2K-JPG_Opacity.jpg', N)); le = cv2.resize(le, (N, Q)); ba = np.clip(le*pasa(g, .40, .62), 0, 1)
    p = 1-np.clip(go+ra*.7, 0, 1); q = mezcla(oxi(26), UNO(Q, N)*(vl*(.82+.30*g))[..., None]*.5, p); q = q*(1-(np.clip(borra(1-p, 9)*1.2, 0, .5)*p)[..., None]*np.array([.4, .7, .9], np.float32)); q = q*(1-ba[..., None]*np.array([.22, .42, .52], np.float32)); mug = np.exp(-(1-y)/.10)*.6*(.5+f); q = q*(1-mug[..., None]*np.array([.5, .52, .55], np.float32))
    col[ab], nn[ab], pi[ab], ru[ab] = q, n_suma(n, normal_de(borra(p*.6, .8), 2.2)), p*(1-ba*.15), np.clip(.46+(r-r.mean())*.4+(1-p)*.38+ba*.2+(g-.5)*.12, .2, 1)
    # Chapa de la nave
    c, n, r, d = (est(m, 2) for m in lote('factory_wall', 2048, 1.1)); g = ruido(Q, N, 500, 27, 1.9); L = luma(c); p = pasa(borra(c[..., 1]/np.maximum(c[..., 0], 1e-3), 1.1), .40, .58); vl = np.clip(L/np.median(L[p > .9]), .4, 1.7); mu = c*np.array([.80, .62, .62], np.float32); q = mezcla(mu*.8, UNO(Q, N)*(vl*(.80+.36*g))[..., None]*.5, p)
    ox = pasa(ruido(Q, N, 130, 28, 1.6)*.62+ruido(Q, N, 620, 31, 1.7)*.46+(d-.5)*.10+.13*np.exp(-(1-y)/.07), .80, .90); q = mezcla(q, oxi(29), ox*.85); le = np.roll(cv2.resize(gris(lee('acg/Leaking003/Leaking003_2K-JPG_Opacity.jpg', N)), (N, Q)), 700, 1)[:, ::-1]; ba = np.clip(le*pasa(g, .46, .66)*.8, 0, 1); q = q*(1-ba[..., None]*np.array([.3, .45, .55], np.float32))
    col[ar], nn[ar], pi[ar], ru[ar] = q, n, p*(1-ox), np.clip(.50+(r-r.mean())*.5+ox*.35+ba*.15, .22, 1); saca('corrugado', col, nn, [pi, ru, np.zeros_like(pi)])

def tablas():
    """2048² = 3,58 × 3,58 m: 16 tablones a lo largo de u, cada uno corrido al azar y con una junta de testa."""
    N = 2048; t = 2048; c, n, r, d = lote('weathered_planks', t, 1.15); c, r, d = (np.rot90(m) for m in (c, r, d)); x = np.rot90(n).copy(); u, v = x[..., 0].copy(), x[..., 1].copy(); x[..., 0], x[..., 1] = -v, u; n = x; g = np.random.default_rng(8)
    s = sorted(2047-q for q in [114, 343, 572, 804, 1031, 1262, 1493, 1723, 1947]); al = N//16; C, Nn, R, D = np.zeros((N, N, 3), np.float32), np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32), np.zeros((N, N), np.float32); jx = np.zeros((N, N), np.float32); X = np.arange(N, dtype=np.float32)
    for i in range(16):
        k = g.integers(8); a, b = s[k], s[k+1]; z = np.s_[i*al:(i+1)*al]; o = g.integers(t); f = lambda m: cv2.resize(np.roll(m[a:b], o, 1), (N, al), interpolation=cv2.INTER_AREA); C[z] = f(c)*(.72+.56*g.random()); Nn[z] = f(n); R[z] = f(r); D[z] = f(d); e = g.integers(N); dx = np.abs((X-e+N/2) % N-N/2); jx[z] = np.maximum(jx[z], pasa(dx, 3.2, 1.6)[None])
    y = np.arange(N, dtype=np.float32)[:, None]*np.ones((1, N), np.float32); bo = np.minimum(y % al, al-1-y % al); ran = np.maximum(pasa(bo, 3.6, 1.6), jx); L = luma(C)[..., None]; C = (L*.7+C*.3)*np.array([1.06, 1.0, .90], np.float32)*1.45; mo = pasa(ruido(N, N, 520, 31, 2.)+(D-D.mean())*.6, .50, .80); C = C*(1-mo[..., None]*np.array([.42, .34, .46], np.float32))
    sa = pasa(ruido(N, N, 160, 32, 1.7)+(D-.5)*.3, .55, .98); C = mezcla(C, hexa('8d8a80')*UNO(N, N), sa*.22); C = C*(1-ran[..., None]*.93); h = np.clip(.52+(D-D.mean())*.8+(ruido(N, N, 700, 33, 2.1)-.5)*.6-ran*.5, 0, 1); saca('tablas', C, n_suma(Nn, normal_de(borra(-ran*.8, .8), 2.6)), [1-ran*.8, np.clip(.72+(R-R.mean())*.6-mo*.1+ran*.2, .3, 1), h], 2)

def patio():
    """2048² = 5 × 5 m: losa de concreto con juntas cada 2,5 m, grietas, manchas de aceite y rodadas."""
    N = 2048; ppm = N/5; t = round(2.2*ppm); c, n, r, d = lote('concrete_floor_02', t, 1.2); c, n, r, d = funde(c, N, N, 41), funde(n, N, N, 41, s=-1), funde(r, N, N, 41), funde(d, N, N, 41); gc, gn, gr, gd = lote('cracked_concrete', round(2.5*ppm)); gd = mosaico(gd, N, N, 60, 90); gn = mosaico(gn, N, N, 60, 90)
    y, x = np.mgrid[0:N, 0:N].astype(np.float32); q = N/2; w = (ruido(N, N, 90, 42)-.5)*5; jt = np.maximum(pasa(np.abs((x+w) % q-q/2), 4.2, 2.6), pasa(np.abs((y+w) % q-q/2), 4.2, 2.6)); zo = pasa(ruido(N, N, 640, 43, 2.1), .54, .64); gr = pasa(gd, .42, .30)*zo; f = ruido(N, N, 20, 44, 1.1); g = ruido(N, N, 760, 45, 2.)
    L = luma(c)[..., None]; C = (L*.72+c*.28)*np.array([.92, .98, 1.03], np.float32)*.80; ac = pasa(ruido(N, N, 300, 46, 2.2), .70, .92); C = C*(1-ac[..., None]*.55); ru = pasa(ruido(N, N, 420, 47, 1.4, ex=3.4, ey=.08), .60, .80); C = C*(1-ru[..., None]*.26); C = C*(.80+.40*g[..., None]); C = mezcla(C, hexa('17181a')*UNO(N, N), np.clip(jt*.85+gr*.8, 0, 1)); mu = pasa(f+jt*.4+gr*.3, .72, .95)*pasa(g, .5, .7); C = mezcla(C, hexa('39412f')*UNO(N, N), mu*.5)
    h = np.clip(.52+(ruido(N, N, 700, 48, 2.2)-.5)*1.15+(d-d.mean())*.45-gr*.25-jt*.2-ru*.04, 0, 1); saca('patio', C, n_suma(mezcla(n, gn, zo*.8), normal_de(borra(-jt*.8, .9), 2.4)), [1-np.clip(jt*.6+gr*.6, 0, .85), np.clip(.80+(r-r.mean())*.6-ac*.35-ru*.10, .26, 1), h], 2)

def losa():
    """1024² = 1,2 × 1,2 m: piso técnico de 60 cm. Laminado gris con canto negro; roces y marcas de ventosa."""
    N = 1024; q = N//2; g = np.random.default_rng(9); y, x = np.mgrid[0:N, 0:N].astype(np.float32); f = ruido(N, N, 3, 51, .4); m = ruido(N, N, 420, 52, 1.8); C = hexa('8b9499')*UNO(N, N)*(.86+.28*f[..., None]); 
    for i in range(2):
        for j in range(2): C[i*q:(i+1)*q, j*q:(j+1)*q] *= .92+.16*g.random()
    b = np.minimum(np.minimum(x % q, q-1-x % q), np.minimum(y % q, q-1-y % q)); jt = pasa(b, 2.6, 1.4); ca = pasa(b, 9.5, 8.)*(1-jt); C = mezcla(C, hexa('1d2022')*UNO(N, N), ca*.92); C = C*(1-jt[..., None]*.96); ray = pasa(ruido(N, N, 300, 53, 1.6, ex=.3, ey=3.), .84, .95)*.6; suc = pasa(m, .5, .85); C = C*(1-suc[..., None]*np.array([.24, .23, .22], np.float32)); C = mezcla(C, hexa('b9c0c2')*UNO(N, N), ray*.25)
    saca('losa', C, normal_de(borra(-jt*.9-ca*.05, .8)+f*.012, 3.), [1-jt*.7, np.clip(.30+suc*.22+ray*.12+(f-.5)*.08+ca*.1, .14, 1), np.clip(.5+(m-.5)*.6-jt*.3, 0, 1)])

def concreto():
    """2048² = 3 m: concreto encofrado con tablas (concrete_layers_02), con chorreaduras y sales marinas suaves. Más claro que el del techo y sin hongos."""
    N = 2048; c, n, r, h = lote('concrete_layers_02', N, .9); l = luma(c)[..., None]; c = l*.8+c*.2; m = ruido(N, N, 700, 71, 1.9); ch = pasa(ruido(N, N, 260, 72, 1.7, ex=.16, ey=3.4), .58, .86); sal = pasa(ruido(N, N, 240, 73, 1.7)*.6+ruido(N, N, 16, 74, 1.2)*.4, .60, .78)
    c = c/c.mean()*.36*(.88+.24*m[..., None]); c *= 1-ch[..., None]*np.array([.24, .23, .20], np.float32); c = mezcla(c, np.array([.52, .52, .49], np.float32)*UNO(N, N), sal*.30)
    saca('concreto', c, n, [np.clip(.65+h*.45, 0, 1), np.clip(r*.9-ch*.12+sal*.08, .3, 1), np.zeros((N, N), np.float32)], 2)

def esmalte():
    """1024² = 1 m: pintura al horno y plástico de equipos. Casi limpia: grano fino, polvo, huellas y roces leves. El color lo pone el vértice."""
    N = 1024; f = ruido(N, N, 2.2, 61, .3); g = ruido(N, N, 5, 62, .8); m = ruido(N, N, 380, 63, 1.9); q = ruido(N, N, 60, 64, 1.6); C = np.full((N, N, 3), .5, np.float32)*(.90+.12*m[..., None]+.05*g[..., None]); ray = np.maximum(pasa(ruido(N, N, 260, 65, 1.5, ex=.14, ey=2.6), .88, .96), pasa(ruido(N, N, 200, 66, 1.5, ex=2.2, ey=.12), .91, .97))*.7; polvo = pasa(m*.6+q*.4, .56, .82)
    C = mezcla(C, np.array([.56, .54, .50], np.float32)*UNO(N, N), polvo*.16); C *= 1-ray[..., None]*.22; hue = pasa(q, .62, .80)*pasa(ruido(N, N, 150, 67, 1.7), .5, .7)
    saca('esmalte', C, normal_de(f*.05+g*.035-ray*.10, 2.2), [np.ones((N, N), np.float32), np.clip(.40+polvo*.20+(g-.5)*.10+ray*.10-hue*.10, .16, 1), np.zeros((N, N), np.float32)])

def cielo():
    """Cielo nocturno nublado (HDRI). 2048 × 640: de 90° a −22° de elevación, comprimido con sqrt(x/(x+1)). También deja env.npy para el horno. La luna queda al oeste-noroeste."""
    h = cv2.imread(f'{FUENTE}/ph/hdri/kloppenheim_07_puresky.hdr', -1)[..., ::-1].astype(np.float32); W = h.shape[1]; h = np.roll(h, round((.455-.601)*W), 1)            # u = atan2(z, x)/2π: 0,5 mira al oeste
    L = luma(h)[..., None]; h = (L*.55+h*.45)*np.array([.60, .80, 1.10], np.float32); f = h.shape[0]; bajo = h[round(f*.5):round(f*.52)].mean(0, keepdims=True); h[round(f*.52):] = bajo*.55; h = np.clip(h, 0, 6)
    np.save(f'{SAL}/env.npy', cv2.resize(h, (256, 128), interpolation=cv2.INTER_AREA)); r = cv2.resize(h[:round(f*.625)], (2048, 640), interpolation=cv2.INTER_AREA); guarda('cielo_color', np.sqrt(r/(r+1)), False); print('cielo medio', r[:512].mean((0, 1)))

if __name__ == '__main__':
    for a in sys.argv[1:] or ['baldosa', 'azulejo', 'corrugado', 'tablas', 'patio', 'losa', 'esmalte', 'concreto', 'cielo']: globals()[a]()
