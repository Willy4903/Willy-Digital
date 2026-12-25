"""Lee GLB de la base CMU (esqueleto con reposo identidad) y devuelve rotaciones globales por fotograma."""
import json, struct, numpy as np, glob, os
from mh import W
def qmul(a, b):
    x1, y1, z1, w1 = np.moveaxis(a, -1, 0); x2, y2, z2, w2 = np.moveaxis(b, -1, 0)
    return np.stack([w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2], -1)
def qrot(q, v): u = q[..., :3]; t = 2*np.cross(u, v); return v+q[..., 3:]*t+np.cross(u, t)
qinv = lambda q: q*np.array([-1, -1, -1, 1])
def load(name):
    p = glob.glob(f'{W}/glb/{name}-*.glb')[0]; d = open(p, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20+n]); b = d[28+n:]
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        return np.frombuffer(b, '<f4', a['count']*c, bv.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, c)
    N = j['nodes']; an = j['animations'][0]; par = {}
    for i, x in enumerate(N):
        for c in x.get('children', []): par[c] = i
    t = None; R = {}; Tr = {}
    for ch in an['channels']:
        s = an['samplers'][ch['sampler']]; k = ch['target']['node']
        tt = acc(s['input'])[:, 0]; t = tt if t is None or len(tt) > len(t) else t
        (R if ch['target']['path'] == 'rotation' else Tr)[k] = (tt, acc(s['output']))
    n = len(t); G = {}; P = {}; off = {}
    for i, x in enumerate(N):
        off[i] = np.array(x.get('translation', [0, 0, 0]))
        q = R[i][1] if i in R and len(R[i][1]) == n else np.tile(np.array(x.get('rotation', [0, 0, 0, 1])), (n, 1))
        tr = Tr[i][1] if i in Tr and len(Tr[i][1]) == n else np.tile(off[i], (n, 1))
        if i in par: G[i] = qmul(G[par[i]], q); P[i] = P[par[i]]+qrot(G[par[i]], tr)
        else: G[i] = q; P[i] = tr
    nm = {x.get('name'): i for i, x in enumerate(N)}
    return dict(t=t, G={k: G[v] for k, v in nm.items() if k}, P={k: P[v] for k, v in nm.items() if k}, off={k: off[v] for k, v in nm.items() if k})
if __name__ == '__main__':
    for p in sorted(glob.glob(f'{W}/glb/*.glb')):
        n = os.path.basename(p).split('-')[0]; m = load(n); t = m['t']; r = m['P']['root']; dt = t[1]-t[0]
        f = lambda k: np.linalg.norm(np.diff(m['P'][k], axis=0), axis=1)/dt
        i, l = f('rfoot'), f('lfoot'); path = np.linalg.norm(np.diff(r[:, [0, 2]], axis=0), axis=1).sum()
        print(f"{os.path.basename(p)[:-4]:38s} {t[-1]:5.1f}s v={path/t[-1]:.1f} m/s yraiz {r[:,1].min():.2f}-{r[:,1].max():.2f} pieR {i.max():.0f}@{t[i.argmax()]:.2f} pieL {l.max():.0f}@{t[l.argmax()]:.2f} toe {m['P']['ltoes'][:,1].min():.2f}")
