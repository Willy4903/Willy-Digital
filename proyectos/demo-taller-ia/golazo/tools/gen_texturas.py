"""Texturas compartidas: piel (CC0 de MakeHuman) normalizada en el atlas del rostro, mascaras de barba, cejas y cabello, piel del cuerpo, tatuajes, tejido y relieve de la ropa."""
from gen_kit import *
from rostro_uv import huv, inversa, HB
from PIL import Image, ImageDraw
import glob, sys, time
T0 = time.time()
OUT = '../assets'; N = 1024; SK = f'{SYS}/skins'
S = lambda t, a, b: np.clip((t-a)/(b-a), 0, 1)
blur = lambda m, k: cv2.GaussianBlur(np.asarray(m, np.float32), (0, 0), k)
q8 = lambda *c: (np.clip(np.stack(c, -1), 0, 1)*255+.5).astype(np.uint8)
def save(a, n, **k): Image.fromarray(a).save(f'{OUT}/{n}', **k); print('  ', n, a.shape, os.path.getsize(f'{OUT}/{n}')//1024, 'KB')
rng = np.random.default_rng(4); nz = lambda n, k: (lambda q: (q-q.min())/(q.max()-q.min()))(blur(rng.standard_normal((n, n)), k))
QUE = sys.argv[1:] or ['rostro', 'cuerpo', 'teselas', 'ropa', 'pelo']   # partes independientes: se pueden generar en paralelo
if 'rostro' in QUE:
    # ---------- posicion 3D por texel del atlas del rostro
    UVh, Ph = [], []
    for f, g in zip(F, G):
        if g != 'body': continue
        a = [x for x, _ in f]; uv = VT[[u for _, u in f]]; p = B[a]
        if uv[:, 0].min() > HB[0]-.002 and uv[:, 1].min() > .144 and p[:, 1].min() > 5.5 and abs(p[:, 0]).max() < 1.6:
            h = huv(uv); q = np.stack([h[:, 0]*N, (1-h[:, 1])*N], 1)
            for i in range(1, len(f)-1): UVh.append(q[[0, i, i+1]]); Ph.append(p[[0, i, i+1]])
    im = np.zeros((N, N, 4)); raster_attr(im, np.array(UVh, np.float64), np.array(Ph, np.float64), .06); ok = im[..., 3] > 0; pos = im[..., :3]; X, Y, Z = [np.where(ok, pos[..., i], -99) for i in range(3)]; ax = abs(X)
    mu, mv = inversa(N)
    def crop(p): im = cv2.imread(p); h, w = im.shape[:2]; return cv2.remap(im, (mu*w-.5).astype(np.float32), ((1-mv)*h-.5).astype(np.float32), cv2.INTER_LINEAR if N > 700 else cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)[..., ::-1].astype(np.float32)
    n1, n2 = nz(N, 2), nz(N, 9); th = np.arctan2(ax, Z-.3)
    hl = np.interp(th, [0, .3, .5, .75, .95, 1.08, 1.2, 1.36, 1.45, 1.75, 1.95, 2.3, 3.2], [8.9, 8.93, 8.98, 8.86, 8.5, 8.1, 7.88, 7.9, 8.32, 8.34, 7.6, 7.35, 7.28])
    d = (Y-hl)+(n1-.5)*.16+(n2-.5)*.12
    scalp = np.where(ok, S(d, -.03, .1), 0)*(1-(ax > .845)*(Y < 8.42)*(Z > .05)); fade = np.where(ok, S(Y, 7.5, 9.0), 0)
    hlB = np.where((th > 1.62) & (th < 2.4), 7.3, hl-.3); scalpBig = blur(np.where(ok, S(Y-hlB, 0, .25), 1), 7)
    lipE = np.sqrt((X/.27)**2+((Y-7.465)/.088)**2); lips = np.where(ok & (Z > .9), S(lipE, 1.25, .85), 0)
    top = np.interp(th, [0, .12, .24, .34, .45, .6, .8, 1.0, 1.12, 1.36, 1.5], [7.66, 7.68, 7.69, 7.6, 7.5, 7.5, 7.6, 7.78, 8.05, 7.95, 6.9]); jn = (n1-.5)*.12+(n2-.5)*.1
    face = np.where(ok, S(top-Y+jn, -.03, .1)*S(Y+jn, 6.72, 6.98)*S(th+jn, 1.5, 1.36)*(1-S(lipE, 1.35, 1.0)), 0)
    mus = face*S(Y+jn*.5, 7.5, 7.56)*S(ax+jn*.4, .36, .27)*S(Z, .9, 1.0); chin = face*S(ax+jn, .4, .28)*S(Y, 7.62, 7.5)*(1-mus)*S(Z, .55, .75); cheek = face*(1-np.maximum(mus, chin))
    borde_ = np.where(ok, S(Y, 6.55, 7.05), 0); borde_ = blur(np.where(ok & (Y < 6.75) & (Z < .2), S(Y, 6.35, 6.75), np.maximum(borde_, S(ax, 9, 10))), 3) if False else S(cv2.distanceTransform(((ok) & (Y > 6.0)).astype(np.uint8), cv2.DIST_L2, 5), 2, 40)
    borde_ = np.where(Y > 7.45, 1, np.maximum(borde_, 0))   # solo se funde hacia el cuello, no en la coronilla
    def rostro(p, n):
        im = crop(p); lum = im.mean(2, keepdims=True); hf = lum-blur(lum[..., 0], 12)[..., None]; fz = ok & (Y > 8.5) & (Y < 8.78) & (ax < .45) & (Z > .8); c = im[fz].mean(0); m_ = scalpBig[..., None]; im = im*(1-m_)+(c*(1-.05*S(Y, 9.2, 7.4)[..., None])+hf*.5)*m_
        me = im[ok & (ax < .75) & (ax > .3) & (Y > 7.4) & (Y < 8.0) & (Z > .6)].mean(0); r = im/me; b_ = borde_[..., None]; r = r*b_+(1-b_); r = rellena(r.astype(np.float32), ok, 12); save(q8(*(r[..., k]*.5 for k in range(3))), f'piel_{n}.webp', quality=88, method=6); return im, r
    base = {}
    for n, p in dict(clara='young_caucasian_male/young_lightskinned_male_diffuse.png', oscura='young_african_male/young_darkskinned_male_diffuse.png', asia='young_asian_male/young_lightskinned_male_diffuse3.png', mayor='middleage_caucasian_male/middleage_lightskinned_male_diffuse.png').items(): base[n] = rostro(f'{SK}/{p}', n)
    save(q8(cheek, chin, mus), 'm_barba.webp', quality=88, method=6); save(q8(scalp, fade, lips), 'm_craneo.webp', quality=90, method=6)
    # ---------- cejas: cada juego CC0 proyectado sobre la cara
    def ceja(sem, grosor, dens, arco, largo=.41, corte=False, larga=1.):
        """Ceja pelo a pelo en proyeccion frontal: nace hacia arriba, se acuesta en el arco y cae en la cola."""
        r = np.random.default_rng(sem); K = 1500; x0, y0 = .06, 8.18; w_, h_ = int(.86*K), int(.52*K); im = np.zeros((h_*2, w_*2), np.uint8); so = np.zeros((h_, w_), np.float32)
        def eje(t): return .155+t*largo, 8.372+.092*arco*np.sin(np.clip(t*1.25, 0, 1)*np.pi/2)-.15*arco*np.clip(t-.62, 0, 1)**1.35-.012
        gr = lambda t: grosor*np.interp(t, [0, .08, .3, .62, .85, 1], [.55, .95, 1, .8, .42, .12])
        for i in range(int(dens*620)):
            t = r.random()**.92; cx, cy = eje(t); u = r.uniform(-1, 1); g = gr(t); y = cy+u*g*.5; an = np.interp(t, [0, .15, .45, .75, 1], [1.35, .95, .42, .02, -.38])+r.normal()*.13-u*.28*(t > .15); L_ = larga*np.interp(t, [0, .3, 1], [.055, .075, .055])*r.uniform(.7, 1.2)
            if corte and .60 < t < .645: continue
            c_ = int(r.uniform(120, 255)); px = lambda a, b_: (int((a-x0)*K*2*8), int((h_-(b_-y0)*K)*2*8)); cv2.line(im, px(cx-np.cos(an)*L_*.35, y-np.sin(an)*L_*.35), px(cx+np.cos(an)*L_*.65, y+np.sin(an)*L_*.65), c_, 3 if r.random() < .5 else 2, cv2.LINE_AA, 3)
        yy, xx = np.mgrid[0:h_, 0:w_]; X_ = x0+xx/K; Y_ = y0+(h_-yy)/K; tt = (X_-.155)/largo; cx, cy = eje(np.clip(tt, 0, 1)); so = np.exp(-((Y_-cy)/(gr(np.clip(tt, 0, 1))*.5+.004))**2*1.2)*S(tt, -.02, .1)*S(tt, 1.02, .85); im = cv2.resize(im, (w_, h_), interpolation=cv2.INTER_AREA).astype(np.float32)/255
        v = np.clip(im*1.05+so*.34*min(dens, 1.2), 0, 1); mx = ((ax-x0)*K).astype(np.float32); my = (h_-(Y-y0)*K).astype(np.float32); return np.where(ok & (Z > .8), cv2.remap(cv2.GaussianBlur(v, (0, 0), 1.6), mx, my, cv2.INTER_LINEAR, borderValue=0), 0).astype(np.float32)
    ch = [ceja(1, .046, .50, .9), ceja(2, .058, .66, 1.0), ceja(3, .074, .90, .95, larga=1.05), ceja(4, .055, .64, .55, .42), ceja(5, .066, .80, 1.2, .40), ceja(6, .058, .70, 1.1, .41, True)]   # fina, media, poblada, recta, arqueada, con corte
    save(q8(*ch[:3]), 'm_cejas1.webp', quality=90, method=6); save(q8(*ch[3:]), 'm_cejas2.webp', quality=90, method=6)
    # ---------- relieve del rostro: normal desde el detalle de la piel + brillo por zona
    def relieve(lum, k0, k1, fz, mask):
        h = blur(lum, k0)-blur(lum, k1); h = np.where(mask, h, 0); s = np.std(h[mask]); h = np.clip(h/s, -3, 3); gx = cv2.Sobel(h.astype(np.float32), cv2.CV_32F, 1, 0, ksize=3)/8; gy = cv2.Sobel(h.astype(np.float32), cv2.CV_32F, 0, 1, ksize=3)/8; n = np.stack([-gx*fz, gy*fz, np.ones_like(gx)], -1); return n/np.linalg.norm(n, axis=2, keepdims=True)
    lu = base['clara'][0].mean(2); lm = base['mayor'][0].mean(2); nf = relieve(lu, 1.6, 7, 1.0, ok); kz = np.clip(.16+.75*blur(lips, 5)+.35*blur((ok & (np.abs(ax-.3) < .3) & (Y > 7.95) & (Y < 8.42) & (Z > .9)).astype(np.float32), 8)+.3*blur((ok & (ax < .34) & (Y > 7.6) & (Y < 7.95) & (Z > 1.2)).astype(np.float32), 6), 0, 1)[..., None]; nf = nf*kz+np.array([0, 0, 1.])*(1-kz); nm = relieve(lm, 2.0, 10, 1.2, ok)
    grasa = np.where(ok & (Z > .6), np.maximum.reduce([np.exp(-((X/.16)**2))*S(Y, 7.7, 7.85), np.exp(-((X/.55)**2+((Y-8.6)/.22)**2)), .8*np.exp(-((X/.2)**2+((Y-7.2)/.14)**2)), .6*np.exp(-(((ax-.52)/.2)**2+((Y-7.95)/.16)**2))]), 0)
    save(q8(nf[..., 0]*.5+.5, nf[..., 1]*.5+.5, blur(np.maximum(grasa, lips*.9), 4)), 'n_rostro.webp', quality=90, method=6)
    save(q8(nm[..., 0]*.5+.5, nm[..., 1]*.5+.5, np.zeros((N, N))), 'n_mayor.webp', quality=84, method=6)
if 'cuerpo' in QUE:
    # ---------- piel del cuerpo (cuello, brazos, manos, piernas) en el UV original
    sk = cv2.imread(f'{SK}/young_caucasian_male/young_lightskinned_male_diffuse.png')[..., ::-1].astype(np.float32); sk = cv2.resize(sk, (1024, 1024), interpolation=cv2.INTER_AREA); me = sk[430:560, 100:330].mean((0, 1)) if False else np.median(sk[sk.mean(2) > 90].reshape(-1, 3), 0)
    UVb, Pb = [], []
    for f in bf:
        a = [x for x, _ in f]; uv = VT[[u for _, u in f]]; q = np.stack([uv[:, 0]*1024, (1-uv[:, 1])*1024], 1); p = np.concatenate([B[a], WG[a][:, [b('uarmL'), b('larmL')]].sum(1)[:, None]+2*WG[a][:, [b('uarmR'), b('larmR')]].sum(1)[:, None]], 1)
        for i in range(1, len(f)-1): UVb.append(q[[0, i, i+1]]); Pb.append(p[[0, i, i+1]])
    pb = np.zeros((1024, 1024, 5)); raster_attr(pb, np.array(UVb, np.float64), np.array(Pb, np.float64), .06); okb = pb[..., 4] > 0; r = sk/me; Yb = np.where(okb, pb[..., 1], 0); cu = okb & (np.abs(pb[..., 0]) < 1.5) & (Yb > 5.9) & (Yb < 7.6); k = blur(cu.astype(np.float32), 5)[..., None]; r = r*(1-k)+k*(1+(r-1)*.25); r = rellena(np.where(okb[..., None], r, 1).astype(np.float32), okb, 8); save(q8(*(r[..., k]*.5 for k in range(3))), 'piel_cuerpo.webp', quality=86, method=6)
    # ---------- tatuajes: disenos en (angulo, largo) llevados al brazo
    def disenio(sem):
        r = np.random.default_rng(sem); im = Image.new('L', (900, 900), 0); g = ImageDraw.Draw(im)
        def rosa(x, y, R):
            for i in range(5):
                q = R*(1-i*.19); k = 5+i; pts = [(x+np.cos(a)*q*(1+.13*np.cos(k*a+i)), y+np.sin(a)*q*(1+.13*np.cos(k*a+i))) for a in np.linspace(0, 2*np.pi, 60)]; g.line(pts, fill=230, width=5); g.polygon(pts, fill=70+i*22) if i % 2 == 0 else None; g.line(pts, fill=235, width=4)
            for s in range(6): a = s*1.05+r.random(); pts = [(x+np.cos(a+b_)*q, y+np.sin(a+b_)*q) for b_, q in ((-.25, R*.95), (0, R*1.75), (.25, R*.95))]; g.polygon(pts, fill=130); g.line(pts, fill=235, width=4)
        def rayo(x, y, R):
            for a in np.linspace(0, 2*np.pi, 14, endpoint=False): g.line([(x+np.cos(a)*R*.5, y+np.sin(a)*R*.5), (x+np.cos(a)*R, y+np.sin(a)*R)], fill=210, width=5)
            g.ellipse([x-R*.45, y-R*.45, x+R*.45, y+R*.45], outline=235, width=7)
        def letras(x, y, L_):
            for i in range(L_): X0 = x+i*26; g.line([(X0+20*np.sin(t*.8+i)+t*3, y+18*np.sin(t*1.7+i*2)) for t in np.linspace(0, 7, 18)], fill=230, width=5)
        def ala(x, y, R, s):
            for i in range(8): g.arc([x-R, y-R+i*R*.2, x+R, y+R+i*R*.2], 180 if s > 0 else 270, 270 if s > 0 else 360, fill=225, width=6)
        def onda(y, h):
            for j in range(4): g.line([(x, y+j*h/4+h*.18*np.sin(x*.035+j)) for x in range(0, 900, 6)], fill=190+j*10, width=5)
        y = 40
        while y < 880:
            for x in np.arange(60, 900, 170)+r.integers(-20, 20): r.choice([rosa, rayo, rosa])(x+r.integers(-20, 20), y+r.integers(-10, 25), r.integers(48, 74)); ala(x+80, y+10, 45, r.choice([-1, 1]))
            if r.random() < .5: letras(40, y+95, 30)
            else: onda(y+80, 40)
            y += 165
        a = np.asarray(im, np.float32)/255; som = blur(r.random((900, 900)) > .5, 3); return np.clip(a*.85+blur(a, 16)*.55*(.7+.6*som), 0, 1)
    tat = np.zeros((1024, 1024), np.float32)
    for lado, k, sem in (('L', 1, 3), ('R', 2, 9)):
        a0, a1, a2 = J[b('uarm'+lado)], J[b('larm'+lado)], J[b('hand'+lado)]; P = pb[..., :3]; m_ = okb & (np.abs(pb[..., 3]-k) < .55) & (np.sign(P[..., 0]) == (1 if k == 1 else -1)); q = P[m_]; D_ = disenio(sem); L1, L2 = np.linalg.norm(a1-a0), np.linalg.norm(a2-a1); u1, u2 = (a1-a0)/L1, (a2-a1)/L2; s1 = (q-a0)@u1; s2 = (q-a1)@u2; en2 = s2 > 0; h = np.where(en2, L1+s2, np.minimum(s1, L1)); rad = np.where(en2[:, None], q-a1-s2[:, None]*u2, q-a0-s1[:, None]*u1); an = np.arctan2(rad[:, 2], rad@np.array([-u1[1], u1[0], 0])*(1 if k == 1 else -1))
        x = (an/(2*np.pi)+.5)*899; y = np.clip(h/(L1+L2)*899, 0, 899); v = cv2.remap(D_, x.astype(np.float32)[None], y.astype(np.float32)[None], cv2.INTER_LINEAR)[0]; tat[m_] = v*S(h, .2, .5)*S(L1+L2-h, .05, .25)
    save((tat*255).astype(np.uint8), 'tatuaje.webp', quality=80, method=6)
if 'teselas' in QUE:
    # ---------- teselas: hebras cortas (barba y rapado), poros, tejido deportivo
    T_ = 512; heb = np.zeros((T_, T_), np.float32)
    def pinta(im, n, L, w, ang, disp, vmin=.35):
        big = np.zeros((T_*2, T_*2), np.uint8); a = np.zeros((T_, T_), np.float32)
        for i in range(n):
            x, y = rng.random(2)*T_; t = ang+rng.normal()*disp; l = L*(.6+.8*rng.random()); c = int(255*(vmin+(1-vmin)*rng.random())); dx, dy = np.cos(t)*l, np.sin(t)*l
            for ox in (0, T_):
                for oy in (0, T_): cv2.line(big, (int((x+ox)*8), int((y+oy)*8)), (int((x+ox+dx)*8), int((y+oy+dy)*8)), c, w, cv2.LINE_AA, 3)
        q = big[T_//2:T_//2+T_, T_//2:T_//2+T_]; return q.astype(np.float32)/255
    corta = pinta(None, 9000, 6, 1, np.pi*.5, .45); larga = pinta(None, 9000, 15, 1, np.pi*.5, .22, .2); 
    pt = rng.random((2600, 2))*T_; pt9 = np.concatenate([pt+[i*T_, j*T_] for i in (-1, 0, 1) for j in (-1, 0, 1)]); gx, gy = np.meshgrid(np.arange(T_)+.5, np.arange(T_)+.5); dd, _ = cKDTree(pt9).query(np.stack([gx.ravel(), gy.ravel()], 1), k=2); poro = np.clip((dd[:, 1]-dd[:, 0])/4.5, 0, 1).reshape(T_, T_)
    save(q8(corta, larga, poro), 'tesela.webp', quality=90, method=6)
    gy_, gx_ = np.mgrid[0:256, 0:256]; ce = 16; fx, fy = gx_ % ce/ce-.5, (gy_+(gx_//ce % 2)*ce/2) % ce/ce-.5; hueco = np.exp(-((fx/.17)**2+(fy/.22)**2)); hilo = .5+.5*np.sin(gx_/256*2*np.pi*64)*np.cos(gy_/256*2*np.pi*32); hh = -hueco*1.0+hilo*.25; roll = lambda a, s, e: np.roll(a, s, e); nx = (roll(hh, 1, 1)-roll(hh, -1, 1))*.8; ny = -(roll(hh, 1, 0)-roll(hh, -1, 0))*.8; nn = np.stack([nx, ny, np.ones_like(nx)], -1); nn /= np.linalg.norm(nn, axis=2, keepdims=True); save(q8(nn[..., 0]*.5+.5, nn[..., 1]*.5+.5, 1-hueco*.75), 'tejido.webp', quality=92, method=6)
if 'ropa' in QUE:
    # ---------- ropa: normal + oclusion y mascaras de corte y costura; relieve de medias y chimpunes
    n = np.load(f'{W}/ropa_n.npy'); ms = np.load(f'{W}/ropa_m.npy')
    x, y, w, h = ATL['media']; gx_, gy_ = np.meshgrid(np.arange(w), np.arange(h)); al_ = (3.8+gy_/h*4.1); can = np.sin(gx_/w*2*np.pi*46); aco = np.cos(gx_/w*2*np.pi*46); plg = 0*al_; n[y:y+h, x:x+w, 0] = .30*can*(1-.4*S(al_, 7, 7.3)); n[y:y+h, x:x+w, 1] = plg; n[y:y+h, x:x+w, 2] = .86+.14*aco
    x, y, w, h = ATL['chimpun']; sh = cv2.resize(blur(rng.standard_normal((h, w)), 1.0), (w, h)); u = np.linspace(0, 1, w)[None]; v = np.linspace(-.5, .5, h)[:, None]; hb = np.zeros((h, w), np.float32)
    hb += .9*np.exp(-((np.abs(v)-.315)/.012)**2)*(u > .02)                                  # union con la suela
    for c in np.linspace(.34, .62, 6): hb += 1.1*(np.abs(v-.5*np.sign(v+1e-6)) < .105)*np.exp(-((u-c)/.012)**2)        # cordones
    hb += .5*np.exp(-((np.abs(np.abs(v)-.5)-.115)/.008)**2)*(u > .3)*(u < .66)
    for c in np.linspace(.70, .93, 6): hb += .45*np.exp(-((u-c-.05*np.cos(v*6))/.007)**2)*(np.abs(np.abs(v)-.5) < .2)   # textura de golpeo
    hb = blur(hb+sh*.25, 1.2); n[y:y+h, x:x+w, 0] = -cv2.Sobel(hb, cv2.CV_32F, 1, 0, ksize=3)/4; n[y:y+h, x:x+w, 1] = cv2.Sobel(hb, cv2.CV_32F, 0, 1, ksize=3)/4; n[y:y+h, x:x+w, 2] = np.clip(1-.25*hb, .6, 1)
    n[..., :2] = np.clip(n[..., :2], -.95, .95); save(q8(n[..., 0]*.5+.5, n[..., 1]*.5+.5, n[..., 2]), 'n_ropa.webp', quality=86, method=6)
    save(q8(ms[..., 0], ms[..., 1], ms[..., 2]), 'm_ropa1.webp', quality=88, method=6); save(q8(ms[..., 3], ms[..., 4], ms[..., 5]), 'm_ropa2.webp', quality=88, method=6)
    # ---------- boca y pestanas
    te = cv2.resize(cv2.imread(f'{SYS}/teeth/teeth_base/teeth.png')[..., [2, 1, 0]], (256, 256), interpolation=cv2.INTER_AREA); le = cv2.resize(cv2.imread(f'{SYS}/tongue/tongue01/tongue01_diffuse.png')[..., ::-1], (256, 256), interpolation=cv2.INTER_AREA); pe = cv2.resize(cv2.imread(f'{SYS}/eyelashes/eyelashes02/eyelashes02.png', -1), (512, 256), interpolation=cv2.INTER_AREA)
    bo = np.zeros((512, 512, 4), np.uint8); bo[:256, :256, :3] = te; bo[:256, 256:, :3] = le; bo[:256, :, 3] = 255; bo[256:, :, 3] = (pe[..., 3]*.72).astype(np.uint8); bo[256:, :, :3] = 26; bo[496:, :16] = [60, 14, 14, 255]; save(bo, 'boca.webp', quality=86, method=6)
if 'pelo' in QUE:
    # ---------- cabellos: luminancia normalizada + alfa
    H = dict(corto1='sys/hair/short01/short01_diffuse.png', corto2='sys/hair/short02/short02_diffuse.png', corto3='sys/hair/short03/short03_diffuse.png', corto4='sys/hair/short04/short04_diffuse.png', afro='sys/hair/afro01/afro_diffuse.png', medio='hair01/hair/culturalibre_hair_05/hair_05.png', largo='hair01/hair/sonntag78_junglebook_hair/Hairblackseamless2png.png', cola='sys/hair/ponytail01/ponytail01_diffuse.png', mono='hair01/hair/rehmanpolanski_hair_bun_brown/Hair_bun_brown.png', clasico='hair01/hair/culturalibre_hair_02/male02_diffuse_black.png', revuelto='hair01/hair/cortu_short_messy_hair/short_messy_diff.png')
    for n, p in H.items():
        im = cv2.imread(f'{W}/packs/{p}', -1); im = cv2.resize(im, (768, 768) if im.shape[0] > 700 else (512, 512), interpolation=cv2.INTER_AREA).astype(float); a = im[..., 3]; l = im[..., :3].mean(2); m_ = a > 60; t = im.shape[0]
        if l[m_].std() < 4 or m_.mean() > .97: st = cv2.GaussianBlur(rng.standard_normal((t, t)), (0, 0), sigmaX=1.3, sigmaY=40); l = (st-st.min())/(st.max()-st.min())*255; a[:] = 255; m_ = a > 60
        lo, hi = np.percentile(l[m_], [2, 98]); l = np.clip((l-lo)/(hi-lo+1e-3), 0, 1)*200+40; Image.fromarray(np.stack([l, l, l, a], -1).astype(np.uint8), 'RGBA').save(f'{OUT}/pelo_{n}.webp', quality=72, alpha_quality=85, exact=True, method=5)
print(QUE, round(time.time()-T0, 1), 's')
