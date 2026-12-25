"""Genera assets/cuerpo.json: piel, uniforme, cabellos, esqueleto y deformaciones faciales."""
from cuerpo import *
import base64, subprocess, glob, re
OUT = '../assets'
BN = ['pelvis','spine1','spine2','spine3','neck','head','clavL','uarmL','larmL','handL','clavR','uarmR','larmR','handR','thighL','calfL','footL','toeL','thighR','calfR','footR','toeR']
PAR = [-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20]
def bmap(n):
    s = n[-1].upper()
    for a, b in dict(pelvis='pelvis', Root='pelvis', spine_01='spine1', spine_02='spine2', spine_03='spine3', neck_01='neck', head='head').items():
        if n == a: return BN.index(b)
    p = n[:-2]
    return BN.index({'clavicle':'clav','upperarm':'uarm','lowerarm':'larm','thigh':'thigh','calf':'calf','foot':'foot','ball':'toe'}.get(p, 'hand') + s)
WG = np.zeros((len(B), len(BN)))
for n, l in json.load(open(f'{MPFB}/rigs/standard/weights.game_engine.json'))['weights'].items():
    for i, w in l: WG[i, bmap(n)] += w
WG /= np.maximum(WG.sum(1, keepdims=True), 1e-6)
rig = json.load(open(f'{MPFB}/rigs/standard/rig.game_engine.json'))
gidx = {}
for q, g in zip(F, G): gidx.setdefault(g, set()).update(a for a, _ in q)
def jp(c):
    if c['strategy'] == 'CUBE': return B[sorted(gidx[c['cube_name']])].mean(0)
    return B[c['vertex_indices']].mean(0) if 'vertex_indices' in c else np.zeros(3)
J = np.zeros((len(BN), 3)); T = np.zeros((len(BN), 3))
for n, d in rig.items():
    if n == 'Root' or re.match(r'(index|middle|ring|pinky|thumb)', n): continue
    J[bmap(n)], T[bmap(n)] = jp(d['head']), jp(d['tail'])

parts = {'piel': [], 'kit': []}   # cada vertice: (pos, uv, pesos, clave de soldadura, indice base o (idx, w))
def tri(f): return [[f[0], f[i], f[i+1]] for i in range(1, len(f)-1)]
class Part:
    def __init__(s): s.v = {}; s.P = []; s.UV = []; s.Wt = []; s.weld = []; s.D = []; s.T = []; s.tag = []
    def add(s, key, p, uv, w, weld, src, tag=0):
        k = (key, round(uv[0], 5), round(uv[1], 5))
        if k not in s.v:
            s.v[k] = len(s.P); s.P.append(p); s.UV.append(uv); s.Wt.append(w); s.weld.append(weld); s.D.append(src); s.tag.append(tag)
        return s.v[k]
S, K = Part(), Part()
# --- piel: cabeza
HB = (.635, .165, 1.0, .865)  # recorte UV de MakeHuman para la cabeza
bf = [f for f, g in zip(F, G) if g == 'body']
def huv(u): return ((VT[u][0]-HB[0])/(HB[2]-HB[0]), (VT[u][1]-HB[1])/(HB[3]-HB[1])*.8)   # v hacia arriba; la cara ocupa 0..0.8
for f in bf:
    p = B[[a for a, _ in f]]; uv = VT[[u for _, u in f]]
    if uv[:, 0].min() > HB[0]-.002 and uv[:, 1].min() > .16 and p[:, 1].min() > 5.75 and abs(p[:, 0]).max() < 1.45:
        S.T += tri([S.add(('b', a), B[a], huv(u), WG[a], ('b', a), ([a]*3, [1, 0, 0]), 1) for a, u in f])
for f in bf:   # cuello y clavicula (otra isla UV): color de piel liso
    p = B[[a for a, _ in f]]; uv = VT[[u for _, u in f]]
    if p[:, 1].min() > 5.75 and abs(p[:, 0]).max() < 1.5 and not (uv[:, 0].min() > HB[0]-.002 and uv[:, 1].min() > .16) and not (uv[:, 0].max() < .17 or uv[:, 1].max() < .2):
        S.T += tri([S.add(('b', a), B[a], (.45+.1*min(1, abs(B[a][0])), .83+.1*np.clip((B[a][1]-5.7)/1.6, 0, 1)), WG[a], ('b', a), ([a]*3, [1, 0, 0]), 1) for a, u in f])
S.T = [t for t in S.T if not all(S.P[a][1] < 7.0-.64*((np.cos(np.arctan2(S.P[a][0], S.P[a][2]-.12))+1)/2)**.9 and np.hypot(S.P[a][0], S.P[a][2]-.12) > .78 for a in t)]; print('cabeza', len(S.P))
# --- brazos, manos, piernas: UV por angulo y longitud en la banda inferior de la textura
def limb(f, side, a0, a1, umin, umax, tag):
    ax = a1-a0; L = np.linalg.norm(ax); ax /= L; r = []
    for a, _ in f:
        d = B[a]-a0; t = d@ax; q = d-t*ax; ang = np.arctan2(q[2], q[0]*side) / np.pi   # -1..1
        r.append(S.add(('b', a), B[a], (umin+(umax-umin)*(.04+.92*abs(ang)), .82+.17*(1-np.clip(t/L, 0, 1))), WG[a], ('b', a), ([a]*3, [1, 0, 0]), tag))
    S.T.extend(tri(r))
b = BN.index
for f in bf:
    p = B[[a for a, _ in f]]; c = p.mean(0); s = 1 if c[0] > 0 else -1; side = 'L' if s > 0 else 'R'
    arm = WG[[a for a, _ in f]][:, [b('uarm'+side), b('larm'+side), b('hand'+side)]].sum(1).min()
    if arm > .5 and abs(p[:, 0]).min() > 2.35:
        limb(f, s, J[b('uarm'+side)]*.45+J[b('larm'+side)]*.55, J[b('hand'+side)]+(J[b('hand'+side)]-J[b('larm'+side)])*.7, *((0, .2) if s > 0 else (.2, .4)), 2)
    elif p[:, 1].max() < -.9 and p[:, 1].min() > -4.7:
        limb(f, s, np.array([J[b('thigh'+side)][0]*1.1*1, -.9, 0]), np.array([J[b('calf'+side)][0]*1.05, -4.1, .1]), .4, .6, 3)
# --- ojos
P, idx, w, o = mhclo(f'{SYS}/eyes/low-poly/low-poly.mhclo', B); _, vt, f, _ = load_obj(o)
if len(P) != len(_): pass
def cloth(P, idx, w): ww = (WG[idx]*w[..., None]).sum(1); ww = np.maximum(ww, 0); return ww/ww.sum(1, keepdims=True)
cw = cloth(P, idx, w); evt = vt
for q in f: S.T += tri([S.add(('e', a), P[a], (.6+.4*vt[u][0], .81+.19*vt[u][1]), cw[a], ('e', a), (idx[a], w[a]), 4) for a, u in q])
print('piel', len(S.P), len(S.T))

# --- uniforme
def vnorm(P, f):
    N = np.zeros_like(P)
    for q in f:
        for t in tri([a for a, _ in q]): n = np.cross(P[t[1]]-P[t[0]], P[t[2]]-P[t[0]]); N[t] += n
    return N/np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def smooth(P, f, n, lam=.5, fix=None):
    nb = [set() for _ in P]
    for q in f:
        a = [x for x, _ in q]
        for i in range(len(a)): nb[a[i]].add(a[i-1]); nb[a[i-1]].add(a[i])
    for _ in range(n):
        M = np.array([P[list(s)].mean(0) if s else P[i] for i, s in enumerate(nb)]); Q = P+lam*(M-P)
        if fix is not None: Q[fix] = P[fix]
        P = Q
    return P
def planar(part, P, f, cw, idx, w, box, rf, rb, name, tag):
    N = vnorm(P, f); x0, y0, x1, y1 = box
    for q in f:
        a = [x for x, _ in q]; n = N[a].mean(0); r = rf if n[2] > 0 else rb
        def uv(p):
            u = (p[0]-x0)/(x1-x0); v = (p[1]-y0)/(y1-y0)
            if r is rb: u = 1-u
            return (r[0]+(r[2]-r[0])*u, r[1]+(r[3]-r[1])*v)
        part.T += tri([part.add((name, x), P[x], uv(P[x]), cw[x], (name, x), (idx[x], w[x]), tag) for x in a])
ST = lambda t, a, c: np.clip((t-a)/(c-a), 0, 1)
P, idx, w, o = mhclo(f'{W}/packs/shirts01/clothes/elvs_crude_t-shirt_male/elvs_crude_t-shirt_male.mhclo', B); _, _, f, _ = load_obj(o)
n0 = len(_) if False else None
cw = cloth(P, idx, w); N = vnorm(P, f)
infl = .05+.16*(1-ST(P[:, 1], 1.5, 5.2)) + .16*ST(abs(P[:, 0]), 2.2, 3.0)
P = P+N*infl[:, None]*(np.array([1, .3, 1]))
sl = abs(P[:, 0]) > 2.3   # manga mas larga
P[sl] += (np.stack([np.sign(P[sl, 0])*.75, np.full(sl.sum(), -.75), np.zeros(sl.sum())], 1))*(ST(abs(P[sl, 0]), 2.3, 3.0)**1.0)[:, None]*.62
k = ST(P[:, 1], 5.7, 6.5)*(1-ST(abs(P[:, 0]), 1.15, 1.75)); P[:, 0] *= 1-.2*k; P[:, 2] = .12+(P[:, 2]-.12)*(1-.17*k); P[:, 1] += .16*k*(P[:, 2] > .3)+.05*k   # cuello mas cerrado
SH = (-3.75, 1.2, 3.75, 7.1)
# cuello redondo: se prolonga el borde de la prenda hasta la base del cuello
ed = {}
for q in f:
    a = [x for x, _ in q]
    for i in range(len(a)): e = tuple(sorted((a[i-1], a[i]))); ed[e] = ed.get(e, 0)+1
bo = {x for e, c in ed.items() if c == 1 for x in e if P[x, 1] > 5.4 and abs(P[x, 0]) < 1.75}
zc = .12; lp = sorted(bo, key=lambda x: np.arctan2(P[x, 0], P[x, 2]-zc)); th_ = np.array([np.arctan2(P[x, 0], P[x, 2]-zc) for x in lp]); n = len(lp); print('borde cuello', n)
body_n = B[(abs(B[:, 0]) < 1.0) & (B[:, 1] > 6.45) & (B[:, 1] < 6.75)][:]; RX = .80; RZ = .80
fr = (np.cos(th_)+1)/2; ring = np.stack([RX*np.sin(th_), 7.04-.64*fr**.9, zc+RZ*np.cos(th_)+.02], 1); P0 = P[lp]
P = np.concatenate([P, P0*.45+ring*.55+[0, .07, 0], ring, ring*[.93, 1, .93]+[0, .1, .008]]); base_n = len(cw); cw = np.concatenate([cw]+[cw[lp]*.6+np.eye(len(BN))[BN.index('spine3')]*.4]*2+[cw[lp]*.5+np.eye(len(BN))[BN.index('spine3')]*.5]); idx = np.concatenate([idx]+[idx[lp]]*3); w = np.concatenate([w]+[w[lp]]*3)
f = list(f); capas = [lp]+[list(range(base_n+k*n, base_n+(k+1)*n)) for k in range(3)]
for a_, b_ in zip(capas, capas[1:]):
    for i in range(n): j = (i+1) % n; f.append([(a_[i], 0), (a_[j], 0), (b_[j], 0), (b_[i], 0)])
nt = vnorm(P, f)[capas[2]]; c0 = (nt*np.stack([np.sin(th_), .6*np.ones(n), np.cos(th_)], 1)).sum()
if c0 < 0:
    for i in range(3*n): f[-1-i] = f[-1-i][::-1]
planar(K, P, f, cw, idx, w, SH, (.002, .45, .498, .998), (.502, .45, .998, .998), 'cam', 1)
shirtP = P
# short: pantalon de MakeHuman recortado sobre la rodilla y con vuelo
P, idx, w, o = mhclo(f'{SYS}/clothes/male_casualsuit04/male_casualsuit04.mhclo', B); v, vt, f, g = load_obj(o)
pf = [q for q in f if P[[a for a, _ in q]][:, 1].min() < 1.3 or P[[a for a,_ in q]][:,1].max() < 2.2]
# separa el pantalon por conectividad
par = list(range(len(P)))
def rt(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for q in f:
    for a, _ in q[1:]: par[rt(a)] = rt(q[0][0])
low = rt(int(np.argmin(P[:, 1]))); CUT = -2.25
pf = [q for q in f if rt(q[0][0]) == low and P[[a for a, _ in q]][:, 1].max() > CUT]
cw = cloth(P, idx, w)
bel = P[:, 1] < CUT
P = P.copy(); P[bel, 1] = CUT + .25*(P[bel, 1]-CUT)*0
P = smooth(P, pf, 3, .5, fix=bel)
c = np.where(P[:, 0] > 0, 1, -1); cx = 1.22*c; k = ST(P[:, 1], .6, CUT)
fl = 1.05+.22*k
P[:, 0] = np.where(P[:, 1] < .5, cx+(P[:, 0]-cx)*fl, P[:, 0]*1.04); P[:, 2] = .1+(P[:, 2]-.1)*(1.05+.16*k)
# evita que ambas perneras se crucen
P[:, 0] = np.where((P[:, 1] < .2) & (abs(P[:, 0]) < .1), .1*c*k + P[:, 0]*(1-k), P[:, 0])
planar(K, P, pf, cw, idx, w, (-2.9, -2.4, 2.9, 2.3), (.002, .2, .498, .446), (.502, .2, .998, .446), 'sho', 2)
# medias: pantorrilla del cuerpo, ligeramente inflada
VN = np.zeros_like(B)
for q in bf:
    for t in tri([a for a, _ in q]): n = np.cross(B[t[1]]-B[t[0]], B[t[2]]-B[t[0]]); VN[t] += n
VN /= np.maximum(np.linalg.norm(VN, axis=1, keepdims=True), 1e-9)
for q in bf:
    a = [x for x, _ in q]; p = B[a]
    if p[:, 1].max() < -3.62 and p[:, 1].min() > -7.75:
        s = 1 if p[:, 0].mean() > 0 else -1; r = []; cx = J[b('calfL')][0]*s
        for x in a:
            top = ST(B[x, 1], -4.0, -3.7); q2 = B[x]+VN[x]*(.055+.05*top); t = ST(B[x, 1], -7.75, -3.6)
            cxx = s*(J[b('calfL')][0]*t+J[b('footL')][0]*(1-t)); ang = abs(np.arctan2(q2[0]*s-cxx*s, q2[2]-.1))/np.pi
            r.append(K.add(('med', x), q2, (.002+.246*ang, .005+.185*t), WG[x], ('med', x), ([x]*3, [1, 0, 0]), 3))
        K.T += tri(r)
# chimpunes
P, idx, w, o = mhclo(f'{SYS}/clothes/shoes05/shoes05.mhclo', B); v, vt, f, _ = load_obj(o); cw = cloth(P, idx, w)
par = list(range(len(P)))
for q in f:
    for a, _ in q[1:]: par[rt(a)] = rt(q[0][0])
big = [r for r in {rt(a) for a in range(len(P))} if sum(rt(q[0][0]) == r for q in f) > 400]
u0 = np.array([vt[u] for q in f if rt(q[0][0]) in big for _, u in q]); print('uv chimpun', u0.min(0), u0.max(0))
um, uM = u0.min(0), u0.max(0)
for q in f:
    if rt(q[0][0]) in big:
        K.T += tri([K.add(('chi', x), P[x], tuple(np.array([.26, .005])+(vt[u]-um)/(uM-um)*[.235, .185]), cw[x], ('chi', x), (idx[x], w[x]), 4) for x, u in q])
print('kit', len(K.P), len(K.T))

# --- simplificacion con meshoptimizer (manos densas) y nivel de detalle lejano
def simp(part, keep):
    json.dump({'p': np.round(np.array(part.P), 5).tolist(), 't': np.array(part.T).tolist(), 'tag': part.tag, 'uv': part.UV, 'weld': [str(x) for x in part.weld], 'keep': keep}, open(W+'/_s.json', 'w'))
    subprocess.check_call(['node', 'simplifica.mjs', W+'/_s.json', W+'/_o.json'], env={**os.environ, 'NODE_PATH': W+'/node_modules'})
    r = json.load(open(W+'/_o.json')); return r['t'], r['lod']
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def pack(part, keep, lodk):
    t, lod = simp(part, {'keep': keep, 'lod': lodk})
    used = sorted(set(t) | set(lod)); mp = {a: i for i, a in enumerate(used)}
    P = np.array(part.P)[used]/10; UV = np.array(part.UV)[used]; Wt = np.array(part.Wt)[used]
    ix = np.argsort(-Wt, 1)[:, :4]; ww = np.take_along_axis(Wt, ix, 1); ww /= ww.sum(1, keepdims=True); wq = np.round(ww*255).astype(int); wq[:, 0] += 255-wq.sum(1)
    we = {}; weld = [we.setdefault(part.weld[a], len(we)) for a in used]
    print('   verts', len(used), 'tris', len(t)//3, 'lod', len(lod)//3)
    return dict(n=len(used), pos=b64(P.astype('<f4')), uv=b64(UV.astype('<f4')), si=b64(ix.astype('u1')), sw=b64(wq.astype('u1')), weld=b64(np.array(weld, '<u2')), tag=b64(np.array(part.tag, 'u1')[used]),
                idx=b64(np.array([mp[a] for a in t], '<u2')), lod=b64(np.array([mp[a] for a in lod], '<u2'))), used
out = {'bones': BN, 'parent': PAR, 'joints': np.round(J/10, 5).tolist(), 'tails': np.round(T/10, 5).tolist()}
out['piel'], us = pack(S, {'1': .8, '2': .22, '3': .5, '4': 1}, .3)
out['kit'], uk = pack(K, {'1': 1, '2': 1, '3': .45, '4': .5}, .32)

# --- deformaciones faciales
TG = [l.strip() for l in open('objetivos.txt') if l.strip() and l[0] != '#']
hd = np.array([S.tag[a] in (1, 4) for a in us]); hid = np.nonzero(hd)[0]
fade = lambda y: ST(y, 6.2, 7.0)
def sk(d):  # delta sobre los vertices exportados de la cabeza
    r = np.array([(d[S.D[us[i]][0]]*np.array(S.D[us[i]][1])[:, None]).sum(0) for i in hid])
    return r*fade(np.array(S.P)[[us[i] for i in hid]][:, 1])[:, None]
names, blobs = [], []
def addT(n, d):
    r = sk(d)/10; nz = np.nonzero(np.abs(r).max(1) > 5e-5)[0]; s = np.abs(r).max()/32767 or 1
    names.append(n); blobs.append(dict(i=b64(hid[nz].astype('<u2')), d=b64(np.round(r[nz]/s).astype('<i2')), s=float(s)))
hh = np.array([a for a in range(13380) if B[a][1] > 7.35 and abs(B[a][0]) < 1.1])
def forma_pura(d):  # quita traslacion y escala globales: solo queda el cambio de forma del rostro
    X = B[hh]; Y = X+d[hh]; cx, cy = X.mean(0), Y.mean(0); k = np.linalg.norm(Y-cy)/np.linalg.norm(X-cx); return ((B+d-cy)/k+cx)-B
addT('africano', forma_pura(afr-cau)); addT('asiatico', forma_pura(asi-cau)); addT('mayor', forma_pura(m('caucasian-male-old')-cau))
for t in TG:
    n, rel = t.split('=')
    addT(n, sum(target(x) for x in rel.split('+')))
out['morphs'] = dict(zip(names, blobs)); print(len(names), 'deformaciones', sum(len(x['i'])+len(x['d']) for x in blobs)//1024, 'KB')

# --- cabellos
HAIR = dict(corto1=f'{SYS}/hair/short01/short01.mhclo', corto2=f'{SYS}/hair/short02/short02.mhclo', corto3=f'{SYS}/hair/short03/short03.mhclo', corto4=f'{SYS}/hair/short04/short04.mhclo', afro=f'{SYS}/hair/afro01/afro01.mhclo',
  medio=f'{W}/packs/hair01/hair/culturalibre_hair_05/culturalibre_hair_05.mhclo', melena=f'{SYS}/hair/bob01/bob01.mhclo', largo=f'{W}/packs/hair01/hair/sonntag78_junglebook_hair/sonntag78_junglebook_hair.mhclo', cola=f'{SYS}/hair/ponytail01/ponytail01.mhclo', mono=f'{W}/packs/hair01/hair/rehmanpolanski_hair_bun_brown/rehmanpolanski_hair_bun_brown.mhclo', clasico=f'{W}/packs/hair01/hair/culturalibre_hair_02/culturalibre_hair_02.mhclo', revuelto=f'{W}/packs/hair01/hair/cortu_short_messy_hair/cortu_short_messy_hair.mhclo')
hv = np.array(S.P)[[us[i] for i in hid]]; out['pelo'] = {}
for n, p in HAIR.items():
    P, idx, w, o = mhclo(p, B); v, vt, f, _ = load_obj(o)
    pt = Part(); cw = cloth(P, idx, w)
    for q in f: pt.T += tri([pt.add(a, P[a], tuple(vt[u]), cw[a], a, None, 1) for a, u in q])
    P2 = np.array(pt.P); D = ((P2[:, None]-hv[None])**2).sum(2); nn = np.argsort(D, 1)[:, :3]; dw = 1/(np.take_along_axis(D, nn, 1)+1e-3); dw /= dw.sum(1, keepdims=True)
    we = {}; print(n, len(P2), len(pt.T), P2.min(0).round(1), P2.max(0).round(1))
    out['pelo'][n] = dict(n=len(P2), pos=b64((P2/10).astype('<f4')), uv=b64(np.array(pt.UV).astype('<f4')), weld=b64(np.array([we.setdefault(a, len(we)) for a in pt.weld], '<u2')), idx=b64(np.array(pt.T).astype('<u2')), bi=b64(hid[nn].astype('<u2')), bw=b64(np.round(dw*255).astype('u1')))
json.dump(out, open(f'{OUT}/cuerpo.json', 'w'), separators=(',', ':')); print(os.path.getsize(f'{OUT}/cuerpo.json')//1024, 'KB')
