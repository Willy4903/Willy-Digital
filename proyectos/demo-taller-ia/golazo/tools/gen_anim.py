"""Genera assets/anim.json: clips de captura CMU reorientados al esqueleto del juego y poses clave propias."""
import json, base64, sys, numpy as np
from mocap import load, qmul, qrot, qinv
C = json.load(open('../assets/cuerpo.json')); BN, PAR = C['bones'], C['parent']; J, T = np.array(C['joints']), np.array(C['tails']); b = BN.index; NB = len(BN)
SRC = dict(pelvis='root', spine1='lowerback', spine2='upperback', spine3='thorax', neck='lowerneck', head='head', clavL='lclavicle', uarmL='lhumerus', larmL='lradius', handL='lwrist', clavR='rclavicle', uarmR='rhumerus', larmR='rradius', handR='rwrist', thighL='lfemur', calfL='ltibia', footL='lfoot', toeL='ltoes', thighR='rfemur', calfR='rtibia', footR='rfoot', toeR='rtoes')
NEXT = dict(uarmL='lradius', larmL='lwrist', handL='lhand', uarmR='rradius', larmR='rwrist', handR='rhand', thighL='ltibia', calfL='lfoot', footL='ltoes', toeL='ltoes_end', thighR='rtibia', calfR='rfoot', footR='rtoes', toeR='rtoes_end')
TN = dict(uarmL='larmL', larmL='handL', uarmR='larmR', larmR='handR', thighL='calfL', calfL='footL', footL='toeL', thighR='calfR', calfR='footR', footR='toeR')
nrm = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def between(a, c):
    a, c = nrm(np.asarray(a, float)), nrm(np.asarray(c, float)); w = 1+(a*c).sum(-1, keepdims=True); q = np.concatenate([np.cross(a, c), w], -1)
    bad = w[..., 0] < 1e-4
    if np.any(bad): q = np.where(bad[..., None], np.array([1., 0, 0, 0]), q)
    return nrm(q)
def axis(v, deg): a = np.radians(deg)/2; return np.array([*(nrm(np.array(v, float))*np.sin(a)), np.cos(a)])
rest = {n: nrm(J[b(TN[n])]-J[b(n)]) if n in TN else nrm(T[b(n)]-J[b(n)]) for n in BN}
def cont(q):  # continuidad de signo
    q = q.copy()
    for i in range(1, len(q)): s = np.sign((q[i]*q[i-1]).sum(-1, keepdims=True)); q[i] *= np.where(s == 0, 1, s)
    return q
def local(Gl):  # n x NB x 4 global -> local
    L = Gl.copy()
    for i, p in enumerate(PAR):
        if p >= 0: L[:, i] = qmul(qinv(Gl[:, p]), Gl[:, i])
    return cont(nrm(L))
def fk(L, root):
    G = L.copy(); P = np.zeros((len(L), NB, 3))
    for i, p in enumerate(PAR):
        if p < 0: P[:, i] = root
        else: G[:, i] = qmul(G[:, p], L[:, i]); P[:, i] = P[:, p]+qrot(G[:, p], np.tile(J[i]-J[p], (len(L), 1)))
    return G, P
GROUND = min(T[b('toeL')][1], J[b('toeL')][1])
PISO = float(np.frombuffer(base64.b64decode(C['kit']['pos']), '<i2')[1::3].min())/16000   # suela con tacos
HIP = J[b('pelvis')][1]; LEG = J[b('thighL')][1]-J[b('footL')][1]
def retarget(name, t0=None, t1=None, fps=30):
    m = load(name); t = m['t']; t0 = t0 or 0; t1 = t1 or t[-1]; ts = np.arange(t0, t1+1e-6, 1/fps); ii = np.clip(np.searchsorted(t, ts), 0, len(t)-1)
    Gl = np.zeros((len(ts), NB, 4))
    for n in BN:
        q = m['G'][SRC[n]][ii]
        if n in NEXT: q = qmul(q, np.tile(between(rest[n], m['off'][NEXT[n]]), (len(ts), 1)))
        Gl[:, b(n)] = q
    leg = np.linalg.norm(m['off']['ltibia'])+np.linalg.norm(m['off']['lfoot']); k = LEG/leg
    root = m['P']['root'][ii]*k
    return Gl, root, ts-t0
def yaw(q, deg): return qmul(np.tile(axis([0, 1, 0], deg), q.shape[:-1]+(1,)), q)
def heading(Gl): f = qrot(Gl[:, 0], np.tile([0., 0, 1], (len(Gl), 1))); return np.degrees(np.arctan2(f[:, 0], f[:, 2]))
clips = {}
def fitGround(L, root):
    G, P = fk(L, root); f = np.minimum.reduce([P[:, b(x), 1]+o for x, o in [('toeL', 0), ('toeR', 0), ('footL', -.07), ('footR', -.07)]]); return f
def emit(name, Gl, root, loop=False, fps=30, travel=None, ground='min', headZero=True, **info):
    if headZero:
        h = heading(Gl); h0 = np.degrees(np.angle(np.exp(1j*np.radians(h)).mean())) if loop else h[0]
        if travel == 'path': d = root[-1]-root[0]; h0 = np.degrees(np.arctan2(d[0], d[2]))
        Gl = yaw(Gl, -h0); root = qrot(np.tile(axis([0, 1, 0], -h0), (len(root), 1)), root)
    root = root-np.array([root[0, 0], 0, root[0, 2]]); L = local(Gl); speed = 0; info = dict(info, dirx=1 if root[-1, 0] > 0 else -1)
    if loop:
        n = len(L); d = root[-1]-root[0]; speed = float(np.hypot(d[0], d[2])/((n-1)/fps)); lin = np.linspace(0, 1, n)[:, None]*np.array([[d[0], 0, d[2]]]); root = root-lin
        k = max(3, n//5); w = np.linspace(0, 1, k)[:, None, None]  # funde el final con el inicio
        dq = L[-1]; sgn = np.sign((L[0]*dq).sum(-1, keepdims=True))
        for i in range(n):  # reparte el error de cierre a lo largo del ciclo
            u = i/(n-1); err = nrm((1-u)*np.array([0, 0, 0, 1.])+u*nrm(qmul(L[0]*sgn, qinv(L[-1])))); L[i] = nrm(qmul(err, L[i]))
            root[i] = root[i]+u*(root[0]-root[-1]) if i < n-1 else root[i]
        root[-1] = root[0]
        z = np.array([qrot(G0, np.array([0, -1., 0]))[2] for G0 in fk(L, root)[0][:, b('thighL')]]); s = int(np.argmax(z[:-1])); L = np.concatenate([L[s:-1], L[:s+1]]); root = np.concatenate([root[s:-1], root[:s+1]])
    f = fitGround(L, root); off = np.percentile(f, 8)-GROUND if ground == 'min' else (f[0]-GROUND if ground == 'first' else 0); root[:, 1] -= off
    clips[name] = dict(L=cont(L), root=root-np.array([0, HIP, 0]), fps=fps, loop=loop, speed=round(speed, 3), **info); return clips[name]
def cycle(src, name, lo=.5, hi=1.0, t0=None, t1=None, **k):
    Gl, root, ts = retarget(src, t0, t1); h = heading(Gl); L = local(Gl); best = None
    for i in range(0, len(L)-int(lo*30)):
        for j in range(i+int(lo*30), min(len(L), i+int(hi*30)+1)):
            e = (1-abs((L[i]*L[j]).sum(-1)))[[b(x) for x in ('thighL', 'thighR', 'calfL', 'calfR', 'uarmL', 'uarmR', 'spine2')]].sum()+.5*abs(root[i, 1]-root[j, 1])
            if best is None or e < best[0]: best = (e, i, j)
    e, i, j = best; c = emit(name, Gl[i:j+1], root[i:j+1].copy(), loop=True, **k); print(f'{name:10s} ciclo {i}-{j} err {e:.3f} v={c["speed"]:.2f} n={j-i+1}'); return c
def cut(src, name, t0, t1, **k):
    Gl, root, ts = retarget(src, t0, t1); c = emit(name, Gl, root, **k); print(f'{name:10s} {len(Gl)} cuadros'); return c

# ---------- poses propias: se fijan direcciones globales de cada segmento ----------
def E(x=0, y=0, z=0): return qmul(qmul(axis([0, 1, 0], y), axis([1, 0, 0], x)), axis([0, 0, 1], z))
def pose(root=(0, 0, 0), pel=(0, 0, 0), sp=(0, 0, 0), head=(0, 0, 0), aL=None, fL=None, aR=None, fR=None, tL=None, cL=None, tR=None, cR=None, ftL=None, ftR=None, hL=None, hR=None):
    """aL/fL: brazo y antebrazo; tL/cL: muslo y pantorrilla; ftL: pie. Vectores en el marco de la pelvis (x izquierda, y arriba, z frente)."""
    G = np.zeros((NB, 4)); G[:, 3] = 1; G[0] = E(*pel)
    s = np.array(sp, float)
    for i, n in enumerate(['spine1', 'spine2', 'spine3']): G[b(n)] = qmul(G[b(n)-1], E(*(s/3)))
    G[b('neck')] = qmul(G[b('spine3')], E(*(np.array(head)/2))); G[b('head')] = qmul(G[b('neck')], E(*(np.array(head)/2)))
    def seg(n, d, base):
        par = G[PAR[b(n)]]
        if d is None: G[b(n)] = par; return
        w = qrot(base, nrm(np.array(d, float))); cur = qrot(par, rest[n]); G[b(n)] = qmul(between(cur, w), par)
    for sd, a, f, t, c, ft, h in (('L', aL, fL, tL, cL, ftL, hL), ('R', aR, fR, tR, cR, ftR, hR)):
        G[b('clav'+sd)] = G[b('spine3')]
        k = 1 if sd == 'L' else -1; a = a if a is not None else (k*.25, -1, 0); f = f if f is not None else (k*.12, -1, .15); t = t if t is not None else (k*.06, -1, 0); c = c if c is not None else (k*.02, -1, -.05)
        seg('uarm'+sd, a, G[b('spine3')]); seg('larm'+sd, f, G[b('spine3')]); seg('hand'+sd, h, G[b('spine3')]) if h else None
        if not h: G[b('hand'+sd)] = G[b('larm'+sd)]
        seg('thigh'+sd, t, G[0]); seg('calf'+sd, c, G[0])
        if ft: seg('foot'+sd, ft, G[0])
        else: G[b('foot'+sd)] = qmul(between(qrot(G[b('calf'+sd)], np.array([0, 1., 0])), qrot(G[0], np.array([0, 1., 0]))), G[b('calf'+sd)])
        G[b('toe'+sd)] = G[b('foot'+sd)]
    return G, np.array(root, float)
def keyed(name, keys, loop=False, ground=True, fps=30, **info):
    """keys: [(t, pose, 'suelo'|None)]; interpola con suavizado."""
    n = int(round(keys[-1][0]*fps))+1; Gs = np.stack([k[1][0] for k in keys]); L = local(Gs); R = np.stack([k[1][1] for k in keys])+[0, HIP, 0]
    if ground:
        for i, k in enumerate(keys):
            if len(k) > 2: R[i, 1] += PISO-min(lowest(L[i:i+1], R[i:i+1])) if k[2] == 'suelo' else 0
    out, rt = np.zeros((n, NB, 4)), np.zeros((n, 3)); tk = [k[0] for k in keys]
    for f in range(n):
        t = f/fps; i = min(max(np.searchsorted(tk, t, 'right')-1, 0), len(tk)-2); u = np.clip((t-tk[i])/(tk[i+1]-tk[i]), 0, 1); u = u*u*(3-2*u)
        q = L[i+1]*np.where((L[i]*L[i+1]).sum(-1, keepdims=True) < 0, -1, 1); out[f] = nrm(L[i]*(1-u)+q*u); rt[f] = R[i]*(1-u)+R[i+1]*u
    clips[name] = dict(L=cont(out), root=rt-np.array([0, HIP, 0]), fps=fps, loop=loop, speed=0, **info)
def lowest(L, root):
    G, P = fk(L, root); q = [P[:, b(n), 1]-r for n, r in [('toeL', .036), ('toeR', .036), ('footL', .085), ('footR', .085), ('calfL', .055), ('calfR', .055), ('pelvis', .115), ('spine2', .115), ('handL', .03), ('handR', .03), ('larmL', .045), ('larmR', .045), ('head', .08)]]
    return np.min(q, 0)
if __name__ == '__main__':
    exec(open('clips.py').read())
    out = {}
    for n, c in clips.items():
        q = np.round(c['L']*32767).astype('<i2'); r = np.round(c['root']*1000).astype('<i2')
        out[n] = dict(n=len(q), fps=c['fps'], loop=c['loop'], speed=c['speed'], q=base64.b64encode(q.tobytes()).decode(), r=base64.b64encode(r.tobytes()).decode(), **{k: v for k, v in c.items() if k not in ('L', 'root', 'fps', 'loop', 'speed')})
    json.dump(out, open('../assets/anim.json', 'w'), separators=(',', ':')); import os; print(len(out), 'clips', os.path.getsize('../assets/anim.json')//1024, 'KB')
