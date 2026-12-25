"""Lee BVH de 100STYLE (Ian Mason, CC BY 4.0): reposo en T, 60 cuadros por segundo, centimetros."""
import numpy as np, os, csv
from mh import W
from mocap import qmul, qrot
D = f'{W}/st'
def eje(a, i):
    a = np.radians(a)/2; q = np.zeros(a.shape+(4,)); q[..., i] = np.sin(a); q[..., 3] = np.cos(a); return q
_c = {}
def load(n):
    if n in _c: return _c[n]
    L = open(f'{D}/{n}.bvh').read().split('\n'); nm, off, par, ch, pila = [], [], [], [], []; i = 0; fin = False
    while not L[i].startswith('MOTION'):
        t = L[i].split()
        if t and t[0] in ('ROOT', 'JOINT'): nm.append(t[1]); par.append(pila[-1] if pila else -1); cur = len(nm)-1
        elif t and t[0] == 'End': nm.append(nm[cur]+'_fin'); par.append(cur); ch.append(0); cur = len(nm)-1
        elif t and t[0] == '{': pila.append(cur)
        elif t and t[0] == '}': pila.pop(); cur = pila[-1] if pila else -1
        elif t and t[0] == 'OFFSET': off.append([float(x)/100 for x in t[1:4]])
        elif t and t[0] == 'CHANNELS': ch.append(int(t[1]))
        i += 1
    # el orden de ch: los extremos se agregan antes que su OFFSET, por eso se reconstruye
    A = np.array([np.fromstring(x, sep=' ') for x in L[i+3:] if x.strip()]); G, P = {}, {}; k = 0; idx = {}
    for j, s in enumerate(nm):
        o = np.array(off[j])
        if par[j] < 0: p = A[:, 0:3]/100; r = A[:, 3:6]; k = 6; q = qmul(qmul(eje(r[:, 0], 1), eje(r[:, 1], 0)), eje(r[:, 2], 2)); G[s], P[s] = q, p
        elif s.endswith('_fin'): u = nm[par[j]]; G[s] = G[u]; P[s] = P[u]+qrot(G[u], np.tile(o, (len(A), 1)))
        else: r = A[:, k:k+3]; k += 3; u = nm[par[j]]; q = qmul(qmul(eje(r[:, 0], 1), eje(r[:, 1], 0)), eje(r[:, 2], 2)); G[s] = qmul(G[u], q); P[s] = P[u]+qrot(G[u], np.tile(o, (len(A), 1)))
    assert k == A.shape[1], (k, A.shape); _c[n] = dict(t=np.arange(len(A))/60, G=G, P=P, off={s: np.array(o) for s, o in zip(nm, off)}); return _c[n]
CUT = {r['STYLE_NAME']: r for r in csv.DictReader(open(f'{D}/Frame_Cuts.csv'))} if os.path.exists(f'{D}/Frame_Cuts.csv') else {}
def rango(n): s, m = n.rsplit('_', 1); return int(CUT[s][m+'_START']), int(CUT[s][m+'_STOP'])
if __name__ == '__main__':
    import glob
    for f in sorted(glob.glob(D+'/*.bvh')):
        n = os.path.basename(f)[:-4]; m = load(n); a, b = rango(n); r = m['P']['Hips'][a:b]; v = (r[30:]-r[:-30])[:, [0, 2]]*2; s = np.linalg.norm(v, axis=1); fx = qrot(m['G']['Hips'][a:b][15:15+len(v)], np.tile([0., 0, 1], (len(v), 1))); h = np.arctan2(fx[:, 0], fx[:, 2]); vh = np.arctan2(v[:, 0], v[:, 1]); d = np.degrees(np.angle(np.exp(1j*(vh-h))))
        ft = m['P']['LeftToe'][a:b, 1]; print(f'{n:16s} {b-a:5d}c  vel p10/50/90/max {np.percentile(s,10):.2f} {np.median(s):.2f} {np.percentile(s,90):.2f} {s.max():.2f}  rumbo rel. {np.median(np.abs(d)):.0f}  cadera {r[:,1].min():.2f}-{r[:,1].max():.2f}')
