"""Texturas de rostro (piel CC0 de MakeHuman) y mascaras de cejas, barba y cuero cabelludo en el espacio UV de la cabeza."""
from cuerpo import *
from PIL import Image
import cv2, glob
OUT = '../assets'; TW, TH = 512, 820
HB = (.635, .165, 1.0, .865)
SK = f'{SYS}/skins'
def crop(p):
    im = cv2.imread(p); h, w = im.shape[:2]
    y0, y1 = int((1-HB[3])*h), int((1-HB[1])*h); c = im[y0:y1, int(HB[0]*w):w]
    return cv2.resize(c, (TW, TH), interpolation=cv2.INTER_AREA)
light = crop(f'{SK}/young_caucasian_male/young_lightskinned_male_diffuse.png'); dark = crop(f'{SK}/young_african_male/young_darkskinned_male_diffuse.png'); asia = crop(f'{SK}/young_asian_male/young_lightskinned_male_diffuse3.png'); old = crop(f'{SK}/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png')
# mapa de posiciones 3D por texel
pos = np.full((TH, TW, 3), np.nan, np.float32)
def raster(pts, val):
    x0, y0 = np.floor(pts.min(0)).astype(int); x1, y1 = np.ceil(pts.max(0)).astype(int)
    x0, y0 = max(x0-1, 0), max(y0-1, 0); x1, y1 = min(x1+1, TW-1), min(y1+1, TH-1)
    if x1 < x0 or y1 < y0: return
    X, Y = np.meshgrid(np.arange(x0, x1+1)+.5, np.arange(y0, y1+1)+.5); a, b_, c = pts
    d = (b_[1]-c[1])*(a[0]-c[0])+(c[0]-b_[0])*(a[1]-c[1])
    if abs(d) < 1e-9: return
    l1 = ((b_[1]-c[1])*(X-c[0])+(c[0]-b_[0])*(Y-c[1]))/d; l2 = ((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; l3 = 1-l1-l2
    m = (l1 > -.06) & (l2 > -.06) & (l3 > -.06); r = pos[y0:y1+1, x0:x1+1]; r[m] = (l1[..., None]*val[0]+l2[..., None]*val[1]+l3[..., None]*val[2])[m]
for f, g in zip(F, G):
    if g != 'body': continue
    uv = VT[[u for _, u in f]]; p = B[[a for a, _ in f]]
    if uv[:, 0].min() > HB[0]-.002 and uv[:, 1].min() > .16 and p[:, 1].min() > 5.5 and abs(p[:, 0]).max() < 1.6:
        q = np.stack([(uv[:, 0]-HB[0])/(HB[2]-HB[0])*TW, (1-(uv[:, 1]-HB[1])/(HB[3]-HB[1]))*TH], 1)
        for i in range(1, len(f)-1): raster(q[[0, i, i+1]], p[[0, i, i+1]])
ok = ~np.isnan(pos[..., 0]); X, Y, Z = [np.nan_to_num(pos[..., i], nan=-99) for i in range(3)]; ax = abs(X)
S = lambda t, a, b: np.clip((t-a)/(b-a), 0, 1)
blur = lambda m, k: cv2.GaussianBlur(m.astype(np.float32), (0, 0), k)
rng = np.random.default_rng(4)

nz = lambda k: (lambda n: (n-n.min())/(n.max()-n.min()))(blur(rng.standard_normal((TH, TW)), k))
th = np.arctan2(ax, Z-.3)
hl = np.interp(th, [0, .3, .5, .75, .95, 1.08, 1.2, 1.36, 1.45, 1.75, 1.95, 2.3, 3.2], [8.9, 8.93, 8.98, 8.86, 8.5, 8.1, 7.88, 7.9, 8.32, 8.34, 7.6, 7.35, 7.28])
n1, n2 = nz(1.2), nz(5)
d = (Y-hl)+(n1-.5)*.16+(n2-.5)*.1
scalp = np.where(ok, S(d, -.03, .1), 0); scalp *= 1-(ax > .845)*(Y < 8.42)*(Z > .05); fade = np.where(ok, S(Y, 7.5, 9.0), 0)
hlB = hl-.3; hlB = np.where((th > 1.62) & (th < 2.4), 7.3, hlB); scalpBig = blur(np.where(ok, S(Y-hlB, 0, .25), 1), 4)
lipE = np.sqrt((X/.27)**2+((Y-7.465)/.088)**2); lips = np.where(ok & (Z > .9), S(lipE, 1.25, .85), 0)
top = np.interp(th, [0, .12, .24, .34, .45, .6, .8, 1.0, 1.12, 1.36, 1.5], [7.66, 7.68, 7.69, 7.6, 7.5, 7.5, 7.6, 7.78, 8.05, 7.95, 6.9])
jn = (n1-.5)*.14+(n2-.5)*.08
face = np.where(ok, S(top-Y+jn, -.02, .08)*S(Y+jn, 6.72, 6.95)*S(th+jn, 1.5, 1.38)*(1-S(lipE, 1.35, 1.0)), 0)
mus = face*S(Y+jn*.5, 7.5, 7.56)*S(ax+jn*.4, .36, .27)*S(Z, .9, 1.0)
chin = face*S(ax+jn, .4, .28)*S(Y, 7.62, 7.5)*(1-mus)*S(Z, .55, .75)
cheek = face*(1-np.maximum(mus, chin))
def fill(im):
    fz = ok & (Y > 8.55) & (Y < 8.8) & (ax < .4) & (Z > .8); c = im[fz].mean(0); lum = im.mean(2, keepdims=True); hf = lum-cv2.GaussianBlur(lum, (0, 0), 6)[..., None] if lum.ndim == 3 else 0
    f = c*(1-.04*S(Y, 9.2, 7.4)[..., None])+hf*.35; m = scalpBig[..., None]; return np.clip(im*(1-m)+f*m, 0, 255).astype(np.uint8)
def save(a, n, **k): Image.fromarray(a[..., ::-1] if a.ndim == 3 and a.shape[2] == 3 else a).save(f'{OUT}/{n}', **k); print(n, os.path.getsize(f'{OUT}/{n}')//1024, 'KB')
for n, im in dict(clara=light, oscura=dark, asia=asia, mayor=old).items(): save(fill(im), f'piel_{n}.webp', quality=86)
q = lambda *c: (np.clip(np.stack(c, -1), 0, 1)*255).astype(np.uint8)
save(q(cheek, chin, mus), 'm_barba.png', optimize=True)      # R bigote, G menton, B mejillas
save(q(lips, fade, scalp), 'm_craneo.png', optimize=True)    # R cuero cabelludo, G altura para degradado, B labios
# cejas: proyecta cada ceja (CC0) sobre la cara
from scipy.spatial import cKDTree
reg = ok & (Y > 8.1) & (Y < 8.8) & (Z > .8) & (ax < .95); rp = pos[reg]; ch = []
for n in ['001', '004', '009', '012', '006', '008']:
    P, idx, w, o = mhclo(f'{SYS}/eyebrows/eyebrow{n}/eyebrow{n}.mhclo', B); v, vt, f, _ = load_obj(o)
    tx = cv2.imread(glob.glob(f'{SYS}/eyebrows/eyebrow{n}/*.png')[0], -1); hh, ww = tx.shape[:2]; pts, al = [], []
    for fq in f:
        for i in range(1, len(fq)-1):
            t = [fq[0], fq[i], fq[i+1]]; r = rng.random((700, 2)); sw = r.sum(1) > 1; r[sw] = 1-r[sw]; bc = np.c_[1-r.sum(1), r]
            pts.append(bc@P[[a for a, _ in t]]); uv = bc@vt[[u for _, u in t]]; al.append(tx[np.clip(((1-uv[:, 1])*hh).astype(int), 0, hh-1), np.clip((uv[:, 0]*ww).astype(int), 0, ww-1), 3]/255.)
    pts, al = np.concatenate(pts), np.concatenate(al); dd, ii = cKDTree(pts).query(rp, k=4); a = np.where(dd[:, 0] < .06, al[ii].mean(1), 0)
    m = np.zeros((TH, TW), np.float32); m[reg] = a; ch.append(m); print(n, m.max(), (m > .3).sum())
save(q(*ch[:3]), 'm_cejas1.png', optimize=True); save(q(*ch[3:]), 'm_cejas2.png', optimize=True)
# cabellos: luminancia normalizada + alfa
H = dict(corto1=('sys/hair/short01/short01_diffuse.png'), corto2='sys/hair/short02/short02_diffuse.png', corto3='sys/hair/short03/short03_diffuse.png', corto4='sys/hair/short04/short04_diffuse.png', afro='sys/hair/afro01/afro_diffuse.png', medio='hair01/hair/culturalibre_hair_05/hair_05.png', melena='sys/hair/bob01/bob01_diffuse.png', largo='hair01/hair/sonntag78_junglebook_hair/Hairblackseamless2png.png', cola='sys/hair/ponytail01/ponytail01_diffuse.png', mono='hair01/hair/rehmanpolanski_hair_bun_brown/Hair_bun_brown.png', clasico='hair01/hair/culturalibre_hair_02/male02_diffuse_black.png', revuelto='hair01/hair/cortu_short_messy_hair/short_messy_diff.png')
for n, p in H.items():
    im = cv2.imread(f'{W}/packs/{p}', -1); im = cv2.resize(im, (512, 512), interpolation=cv2.INTER_AREA).astype(float); a = im[..., 3]; l = im[..., :3].mean(2); m = a > 60
    if l[m].std() < 4 or m.mean() > .97:  # textura plana: se sintetizan mechones
        st = cv2.GaussianBlur(rng.standard_normal((512, 512)), (0, 0), sigmaX=1.5, sigmaY=40); l = (st-st.min())/(st.max()-st.min())*255; a[:] = 255; m = a > 60
    lo, hi = np.percentile(l[m], [2, 98]); l = np.clip((l-lo)/(hi-lo+1e-3), 0, 1)*200+40
    Image.fromarray(np.stack([l, l, l, a], -1).astype(np.uint8), 'RGBA').save(f'{OUT}/pelo_{n}.webp', quality=70, alpha_quality=80, exact=True); print(n, os.path.getsize(f'{OUT}/pelo_{n}.webp')//1024)
ey = np.concatenate([cv2.resize(cv2.imread(f'{SYS}/eyes/materials/{c}_eye.png')[..., :3], (256, 256), interpolation=cv2.INTER_AREA) for c in ['brown', 'brownlight', 'blue', 'green', 'grey']], 1); mar = ey[:, :256].astype(float); lu = mar.mean(2, keepdims=True); ey[:, :256] = np.clip(np.where((mar[..., 2:]-mar[..., :1]) > 12, lu*[.55, .92, 1.45], mar), 0, 255); save(ey, 'ojos.webp', quality=88)
sheet = np.concatenate([np.concatenate([fill(light), q(cheek, chin, mus)], 1), np.concatenate([fill(dark), q(lips, fade, scalp)], 1), np.concatenate([q(*ch[:3]), q(*ch[3:])], 1)], 1); cv2.imwrite(f'{W}/masks.png', cv2.resize(sheet, None, fx=.6, fy=.6))
z = cv2.imread(f'{SYS}/clothes/shoes05/shoes05_diffuse.png'); h, w = z.shape[:2]; z = z[int((1-.9809)*h):int((1-.0095)*h), int(.0367*w):int(.98*w)]; z = cv2.resize(cv2.cvtColor(z, cv2.COLOR_BGR2GRAY), (256, 208), interpolation=cv2.INTER_AREA).astype(float); z = np.clip((z-np.percentile(z, 3))/(np.percentile(z, 90)-np.percentile(z, 3)), 0, 1)*225+30
Image.fromarray(z.astype(np.uint8)).save(f'{OUT}/chimpun.webp', quality=85)
