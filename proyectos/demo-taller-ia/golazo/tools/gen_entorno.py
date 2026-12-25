"""Entorno: publico renderizado desde figuras 3D (16 personas), cesped fotografico (ambientCG, CC0)."""
import sys; ARG = sys.argv[1:] or ['publico', 'cesped']
import pickle, numpy as np, cv2, os
from PIL import Image
from scipy.ndimage import gaussian_filter
W = os.path.realpath('_trabajo'); OUT = '../assets'
if 'cesped' in ARG:
    d = f'{W}/tex/Grass005/Grass005_1K-JPG_'; c = cv2.imread(d+'Color.jpg').astype(np.float32)[..., ::-1]; n = cv2.imread(d+'NormalGL.jpg').astype(np.float32)[..., ::-1]/255; l = c.mean(2); l = l/gaussian_filter(l, 60, mode='wrap'); am = np.clip((c[..., 0]/(c[..., 1]+1)-.62)*2.2+.5, 0, 1)
    q = np.dstack([np.clip(l*.5, 0, 1), n[..., 0], n[..., 1]]); Image.fromarray((q*255).astype(np.uint8)).save(f'{OUT}/cesped.webp', quality=78, method=6); print('cesped', os.path.getsize(f'{OUT}/cesped.webp')//1024, 'KB', l.std().round(3))
if 'publico' in ARG:
    from gen_kit import *
    import gen_anim as GA
    from previa import ver
    X = pickle.load(open(f'{W}/piel.pkl', 'rb')); K = pickle.load(open(f'{W}/kit.pkl', 'rb')); Ps, Ws, Ts, zs = X['P'], X['Wt'], X['T'], X['z']
    H1 = f'{W}/packs/hair01/hair'; PE = [f'{SYS}/hair/short01/short01.mhclo', f'{SYS}/hair/short02/short02.mhclo', f'{SYS}/hair/bob01/bob01.mhclo', f'{SYS}/hair/afro01/afro01.mhclo', f'{H1}/culturalibre_hair_05/culturalibre_hair_05.mhclo', f'{SYS}/hair/ponytail01/ponytail01.mhclo', None]
    def mat(q): x, y, z, w = np.moveaxis(q, -1, 0); return np.stack([np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], -1), np.stack([2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], -1), np.stack([2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1)], -2)
    P = GA.pose; r = np.random.default_rng(5)
    POS = [ # 0-3 en reposo, 4-7 celebrando, 8-11 aplaude y alienta, 12-15 atento
        P(aL=(.3, -1, .1), fL=(.0, -1, .35), aR=(-.3, -1, .1), fR=(-.0, -1, .35)), P(pel=(0, 12, 0), aL=(.35, -.9, .3), fL=(-.7, -.1, .6), aR=(-.35, -.9, .3), fR=(.7, .05, .6)), P(pel=(0, -10, 0), aL=(.3, -1, .0), fL=(.1, -1, .2), aR=(-.5, -.8, .3), fR=(.3, .9, .4)), P(aL=(.3, -.95, .35), fL=(-.35, -.4, .8), aR=(-.3, -.95, .35), fR=(.35, -.4, .8)),
        P(aL=(.45, 1, .1), fL=(.2, 1, .05), aR=(-.45, 1, .1), fR=(-.2, 1, .05), head=(-14, 0, 0)), P(pel=(0, 8, 0), aL=(.75, .7, .1), fL=(.35, 1, .1), aR=(-.75, .7, .1), fR=(-.35, 1, .1)), P(aL=(.35, -.8, .4), fL=(-.2, .2, 1), aR=(-.4, 1, .15), fR=(-.1, 1, .1), head=(-8, 0, 6)), P(aL=(.6, .85, .1), fL=(-.35, 1, .1), aR=(-.6, .85, .1), fR=(.35, 1, .1), head=(-6, 0, 0)),
        P(aL=(.4, -.5, .7), fL=(-.45, .5, .7), aR=(-.4, -.5, .7), fR=(.45, .5, .7)), P(pel=(0, -8, 0), aL=(.5, -.25, .8), fL=(-.55, .6, .5), aR=(-.5, -.25, .8), fR=(.55, .6, .5)), P(aL=(.9, .25, .2), fL=(.6, .9, .1), aR=(-.4, -.9, .1), fR=(-.1, -.9, .4)), P(aL=(.55, .55, .4), fL=(-.3, .8, .3), aR=(-.55, .55, .4), fR=(.3, .8, .3)),
        P(pel=(0, 16, 0), aL=(.3, -1, .1), fL=(.1, -.9, .4), aR=(-.3, -1, .1), fR=(-.1, -.9, .4), head=(4, -14, 0)), P(sp=(8, 0, 0), aL=(.35, -.85, .4), fL=(-.6, .1, .7), aR=(-.35, -.85, .4), fR=(.6, .0, .7), head=(-4, 10, 0)), P(pel=(0, -14, 0), aL=(.4, -.7, .6), fL=(-.45, .85, -.1), aR=(-.4, -.7, .6), fR=(.45, .85, -.1)), P(aL=(.3, -1, .2), fL=(.05, -.7, .7), aR=(-.3, -1, .2), fR=(-.05, -.7, .7), head=(2, 8, 4))]
    HW, HH, SS = 96, 176, 3; hoja = np.zeros((HH*2, HW*8, 4), np.float32)
    for i, (G4, _) in enumerate(POS):
        A_ = mat(G4); t_ = np.zeros((len(BN), 3)); po = np.zeros((len(BN), 3)); po[0] = J[0]
        for b_, p_ in enumerate(PAR):
            if p_ >= 0: po[b_] = po[p_]+A_[p_]@(J[b_]-J[p_])
            t_[b_] = po[b_]-A_[b_]@J[b_]
        sk = lbs(Ps, Ws, A_, t_); kt = lbs(K['P'], K['W'], A_, t_); col = np.array([[1, 0, 0], [1, 0, 0], [0, 0, .5], [0, 0, .5], [0, 0, .3], [0, 0, .3]])[K['tag']]; L_ = [(sk, Ts, np.where((zs == 3)[:, None], [0, .8, .3], np.where((Ps[:, 1:2] < -.3) & (np.abs(Ps[:, :1]) < 2.6), [0, 0, .45], [0, 1., 0])), None), (kt, K['T'], col, None)]
        h = PE[[0, 1, 0, 4, 1, 0, 6, 2, 0, 5, 1, 3, 2, 0, 1, 4][i]]
        if h: hp, _, _, o_ = mhclo(h, B); _, _, hf, _ = load_obj(o_); ht = quads(hf); hd = b('head'); L_.append(((hp-J[hd])@A_[hd].T*1.02+po[hd], ht, (0, .0, 1), None))
        im = ver(L_, None, np.array([0, 5.5, 60.]), np.array([0, 2.6, 0]), 0, (HW*SS, HH*SS), n_ao=6) if False else ver(L_, None, np.array([0, 8.0, 62.]), np.array([0, 4.1, 0]), 14.9, (HW*SS, HH*SS), n_ao=5); fo = (im == int(.82**(1/2.2)*255)).all(2); im = np.asarray(im, np.float32)/255; a = (~fo).astype(np.float32); pm = np.dstack([im*a[..., None], a]); pm = pm.reshape(HH, SS, HW, SS, 4).mean((1, 3)); hoja[(i//8)*HH:(i//8+1)*HH, (i % 8)*HW:(i % 8+1)*HW] = pm
    al = hoja[..., 3:]; rgb = np.where(al > .01, hoja[..., :3]/np.maximum(al, .01), 0); m_ = al[..., 0] > .3; rgb = rellena(rgb.astype(np.float32), m_, 5); Image.fromarray((np.clip(np.dstack([rgb*1.05, al]), 0, 1)*255).astype(np.uint8), 'RGBA').save(f'{OUT}/publico.webp', quality=82, alpha_quality=90, method=6, exact=True); print('publico', os.path.getsize(f'{OUT}/publico.webp')//1024, 'KB'); Image.fromarray((np.clip(rgb*al+.25*(1-al), 0, 1)*255).astype(np.uint8)).resize((HW*16, HH*4)).save(f'{W}/prev.png')
