"""Genera assets/cuerpo.json: piel, detalle de boca y pestanas, uniforme, cabellos, esqueleto, rasgos, complexion y expresiones."""
from gen_kit import *
from rostro_uv import huv, HB
import base64, subprocess, pickle
OUT = '../assets'
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
tri = lambda f: [[f[0], f[i], f[i+1]] for i in range(1, len(f)-1)]
# ---------- manos: posicion relajada en reposo; puno y mano abierta como deformaciones
def mano(X, fl, junta, pulgar):
    def ang(n):
        d, k, l = n.split('_'); L = l.upper(); mu = J[b('hand'+L)]; i0, p0, m0 = D[f'index_01_{l}'][0], D[f'pinky_01_{l}'][0], D[f'middle_01_{l}'][0]; nrm = np.cross(i0-mu, p0-mu)*(1 if l == 'l' else -1); nrm /= np.linalg.norm(nrm); h, t_ = D[n]; dr = t_-h; dr /= np.linalg.norm(dr); dm = D[f'middle_01_{l}'][1]-m0; dm /= np.linalg.norm(dm); eje = np.cross(nrm, dr); eje /= np.linalg.norm(eje); j = int(k)-1
        if d == 'thumb':
            v = m0-mu; v /= np.linalg.norm(v); e2 = np.cross(dr, v); e2 /= np.linalg.norm(e2)+1e-9; return [(e2, pulgar[0] if j == 0 else 0), (np.cross(nrm, dr), pulgar[1+j])]
        r = [(eje, fl[d][j])]
        if j == 0: s = np.degrees(np.arcsin(np.clip(np.cross(dr, dm)@nrm, -1, 1))); r.append((nrm, s*junta))
        return r
    return posa_dedos(X, D, ang)
REL = mano(B, dict(index=(14, 24, 14), middle=(20, 28, 16), ring=(24, 32, 18), pinky=(27, 34, 20)), .62, (14, 6, 10, 14))
PUNO = mano(B, dict(index=(62, 88, 52), middle=(68, 92, 55), ring=(72, 92, 55), pinky=(74, 90, 52)), .85, (34, 20, 26, 40))
ABI = mano(B, dict(index=(2, 6, 4), middle=(3, 7, 4), ring=(4, 8, 5), pinky=(5, 9, 6)), .15, (0, 2, 4, 4))
B0 = B.copy()
# ---------- expresiones (unidades faciales de MakeHuman)
ex = lambda n, w=1: w*target('expression/units/caucasian/'+n)
dos = lambda n, w=1: ex(n.replace('*', 'left'), w)+ex(n.replace('*', 'right'), w)
EXPR = dict(boca=ex('mouth-open', .75)+ex('mouth-parling', .3), sonrisa=ex('mouth-corner-puller', .85)+ex('mouth-elevation', .15)+dos('eye-*-slit', .28)+ex('mouth-parling', .25), parpado=dos('eye-*-closure', 1.0), ceno=dos('eyebrows-*-down', .75)+ex('nose-compression', .25)+dos('eye-*-slit', .2), esfuerzo=ex('mouth-retraction', .55)+ex('mouth-parling', .75)+dos('eyebrows-*-down', .45)+dos('eye-*-slit', .45)+ex('nose-compression', .3), grito=ex('mouth-open', 1.0)+ex('mouth-corner-puller', .45)+ex('mouth-elevation', .3)+dos('eyebrows-*-down', .3)+dos('eye-*-slit', .35))
X0 = REL.copy(); X0[:len(EXPR['parpado'])] -= .07*EXPR['parpado'][:len(X0)]   # parpados un poco mas abiertos que en la base
FUE = (m('universal-male-young-maxmuscle-maxweight')-uni)*.42; DEL = (m('universal-male-young-averagemuscle-minweight')-uni)*.8
baja_ = lambda X: (1-SM(X[:, 1], 6.7, 7.3))[:, None]
_nk = np.nonzero((np.abs(X0[:, 0]) < 1.35) & (X0[:, 1] > 5.8) & (X0[:, 1] < 7.3))[0]; _th = np.arctan2(X0[_nk, 0], X0[_nk, 2]-ZC); _t = SM(X0[_nk, 1]-linea_cuello(_th), .27, .10)[:, None]   # el cuello entra holgado en la camiseta
X0[_nk] = X0[_nk]*[1, 1, 1]-(X0[_nk]-np.array([0, 0, ZC]))*[1, 0, 1]*.075*_t
class Part:
    def __init__(s): s.v = {}; s.P = []; s.UV = []; s.Wt = []; s.weld = []; s.D = []; s.T = []; s.z = []
    def add(s, key, p, uv, w, weld, src, z=0):
        k = (key, round(float(uv[0]), 5), round(float(uv[1]), 5))
        if k not in s.v: s.v[k] = len(s.P); s.P.append(p); s.UV.append(uv); s.Wt.append(w); s.weld.append(weld); s.D.append(src); s.z.append(z)
        return s.v[k]
S = Part(); una = lambda a: ([a]*3, [1, 0, 0]); HU = huv(VT); BOCA_F = []
RAD = np.hypot(X0[:, 0], X0[:, 2]-.12); CUE = linea_cuello(np.arctan2(X0[:, 0], X0[:, 2]-ZC))
for f in bf:
    a = [x for x, _ in f]; u = [x for _, x in f]; p = X0[a]; uv = VT[u]; c = p.mean(0); s = 'L' if c[0] > 0 else 'R'; arm = WG[a][:, [b('uarm'+s), b('larm'+s), b('hand'+s)]].sum(1).min()
    if uv[:, 0].min() > HB[0]-.002 and uv[:, 1].min() > .144 and p[:, 1].min() > 5.75 and abs(p[:, 0]).max() < 1.45: S.T += tri([S.add(('b', i), X0[i], HU[j], WG[i], ('b', i), una(i), 0) for i, j in f])   # cara y craneo
    elif p[:, 1].min() > 7.0 and abs(p[:, 0]).max() < .7 and uv[:, 1].max() < .7: BOCA_F.append(f)   # interior de la boca
    elif p[:, 1].min() > 5.9 and abs(p[:, 0]).max() < 1.5:
        rc = radio_cuello(np.arctan2(c[0], c[2]-ZC)); dy = (p[:, 1]-CUE[a])
        if c[1] < 6.0 or abs(c[0]) > .5 and RAD[a].mean() > rc-.02 and dy.mean() < .4 or dy.max() < .0: continue
        S.T += tri([S.add(('b', i), X0[i], VT[j], WG[i], ('b', i), una(i), 1) for i, j in f])   # cuello
    elif arm > .5 and ((p-J[b('uarm'+s)])@((J[b('larm'+s)]-J[b('uarm'+s)])/np.linalg.norm(J[b('larm'+s)]-J[b('uarm'+s)]))).min() > 1.22: S.T += tri([S.add(('b', i), X0[i], VT[j], WG[i], ('b', i), una(i), 2 if WG[a][:, b('hand'+s)].min() > .55 else 1) for i, j in f])   # brazo (1) y mano (2)
    elif p[:, 1].max() < -1.0 and p[:, 1].min() > -4.45: S.T += tri([S.add(('b', i), X0[i], VT[j], WG[i], ('b', i), una(i), 1) for i, j in f])   # muslo y rodilla
def cloth(idx, w): ww = np.maximum((WG[idx]*w[..., None]).sum(1), 0); return ww/ww.sum(1, keepdims=True)
P, idx, w, o = mhclo(f'{SYS}/eyes/low-poly/low-poly.mhclo', REL); _, vt, f, _ = load_obj(o); cw = cloth(idx, w); OJOS = [np.array([s*.314, 8.201, 1.46]) for s in (1, -1)]
uv_ojo = lambda p: tuple(np.clip((p[:2]-OJOS[0 if p[0] > 0 else 1][:2])/.44+.5, 0, 1))   # centro del iris; 0.44 dm = todo el ancho
for q in f: S.T += tri([S.add(('e', a), P[a], uv_ojo(P[a]), cw[a], ('e', a), (idx[a], w[a]), 3) for a, u in q])   # ojos
print('piel', len(S.P), len(S.T), 'caras boca', len(BOCA_F))
# ---------- detalle: cavidad, dientes, lengua, pestanas (solo en primeros planos)
O = Part()
for f in BOCA_F: O.T += tri([O.add(('b', a), X0[a], (.02, .02), WG[a], ('b', a), una(a), 0) for a, u in f])
def agrega(cl, z, rect, simp=1.):
    P, idx, w, o = mhclo(cl, X0); _, vt, f, _ = load_obj(o); cw = cloth(idx, w); n0 = len(O.T); vt = np.clip(vt, 0, 1)
    for q in f: O.T += tri([O.add((z, a), P[a], (rect[0]+vt[u][0]*rect[2], rect[1]+vt[u][1]*rect[3]), cw[a], (z, a), (idx[a], w[a]), z) for a, u in q])
    return n0
agrega(f'{SYS}/teeth/teeth_base/teeth_base.mhclo', 1, (0, .5, .5, .5)); agrega(f'{SYS}/tongue/tongue01/tongue01.mhclo', 2, (.5, .5, .5, .5)); agrega(f'{SYS}/eyelashes/eyelashes02/eyelashes02.mhclo', 3, (0, 0, 1, .5))
# ---------- oclusion por vertice en la pose de simulacion, con la ropa puesta
K = pickle.load(open(f'{W}/kit.pkl', 'rb'))
def oclusion(P, N, W_, extra=(), rayos=72, off=.02):
    PP = lbs(np.array(P), np.array(W_), A, t); Np = norm(PP, np.array(N)) if np.ndim(N) == 2 and len(N) and np.array(N).dtype.kind == 'i' else N; Ms = [(lbs(X0, WG, A, t), TB), (lbs(K['P'], K['Wo'], A, t), K['T'])]+list(extra); V_, T_, o = [], [], 0
    for v, q in Ms: V_.append(v); T_.append(np.asarray(q)+o); o += len(v)
    RI = trimesh.Trimesh(np.concatenate(V_), np.concatenate(T_), process=False).ray; rng = np.random.default_rng(5); r = np.zeros(len(PP))
    for _ in range(rayos): v = rng.standard_normal(Np.shape); v /= np.linalg.norm(v, axis=1, keepdims=True); v = Np+v*.99; v /= np.linalg.norm(v, axis=1, keepdims=True)+1e-9; r += ~RI.intersects_any(PP+Np*off, v)
    return r/rayos
AO = oclusion(S.P, np.array(S.T, int), S.Wt); AOK = oclusion(K['P'], np.array(K['T'], int), K['Wo'], rayos=40); AO = suave_fino(AO[:, None], np.array(S.T), 1)[:, 0]; print('oclusion piel', AO.min().round(2), AO.mean().round(2), 'kit', AOK.mean().round(2))
# ---------- simplificacion y empaquetado
def simp(P, T, uv, tag, keep, lod):
    json.dump({'p': np.round(P, 5).tolist(), 't': np.asarray(T).tolist(), 'tag': np.asarray(tag).tolist(), 'uv': np.asarray(uv).tolist(), 'keep': {'keep': keep, 'lod': lod}}, open(W+'/_s.json', 'w')); subprocess.check_call(['node', 'simplifica.mjs', W+'/_s.json', W+'/_o.json'], env={**os.environ, 'NODE_PATH': W+'/node_modules'}); r = json.load(open(W+'/_o.json')); return r['t'], r['lod']
Q = lambda P: np.round(np.asarray(P)/10*16000).astype('<i2')     # metros * 16000
def pack(P, UV, Wt, weld, T, tag, aux, keep, lod):
    tt, lo = simp(P, T, UV, tag, keep, lod); used = sorted(set(tt) | set(lo)); mp = {a: i for i, a in enumerate(used)}; P, UV, Wt = np.array(P)[used], np.array(UV)[used], np.array(Wt)[used]; ix = np.argsort(-Wt, 1)[:, :4]; ww = np.take_along_axis(Wt, ix, 1); ww /= ww.sum(1, keepdims=True); wq = np.round(ww*255).astype(int); wq[:, 0] += 255-wq.sum(1); we = {}; wl = [we.setdefault(weld[a], len(we)) for a in used]
    print('   vertices', len(used), 'triangulos', len(tt)//3, 'lejano', len(lo)//3); return dict(n=len(used), pos=b64(Q(P)), uv=b64(np.round(np.clip(UV, 0, 1)*65535).astype('<u2')), si=b64(ix.astype('u1')), sw=b64(wq.astype('u1')), weld=b64(np.array(wl, '<u2')), aux=b64(np.asarray(aux)[used].astype('u1')), idx=b64(np.array([mp[a] for a in tt], '<u2')), lod=b64(np.array([mp[a] for a in lo], '<u2'))), used
u8 = lambda x: np.clip(np.round(np.asarray(x)*255), 0, 255)
out = {'bones': BN, 'parent': PAR, 'joints': np.round(J/10, 5).tolist(), 'tails': np.round(TT/10, 5).tolist(), 'alto': round(float(np.ptp(B[np.unique(TB), 1])/10), 4), 'suelo': round(float(B[np.unique(TB), 1].min()/10), 5), 'ojos': np.round(np.array(OJOS)/10, 5).tolist()}
z = np.array(S.z); aux = np.stack([u8(AO), z*60, np.zeros(len(z)), np.zeros(len(z))], 1); out['piel'], us = pack(S.P, S.UV, S.Wt, S.weld, S.T, z, aux, {'0': 1, '1': .72, '2': .42, '3': 1}, .26)
uvk = np.stack([K['uv'][:, 0]/TAM, 1-K['uv'][:, 1]/TAM], 1); aux = np.stack([u8(AOK), K['tag']*40, u8(np.clip(K['suelto']/.8, 0, 1)), np.zeros(len(AOK))], 1); lodtag = K['tag'].copy(); out['kit'], uk = pack(K['P'], uvk, K['W'], K['weld'].tolist(), K['T'][K['tag'][K['T'][:, 0]] < 9], lodtag, aux, {'1': .82, '2': .8, '3': .8, '4': .6, '5': 1}, .17)
z = np.array(O.z); aux = np.stack([np.full(len(z), 255), z*60, z*0, z*0], 1); out['detalle'], uo = pack(O.P, O.UV, O.Wt, O.weld, O.T, z, aux, {'0': .5, '1': .2, '2': .6, '3': 1}, .99)
# ---------- deformaciones
def delta(d, part, used): return np.array([(d[part.D[i][0]]*np.array(part.D[i][1])[:, None]).sum(0) for i in used])
def cuanto(r, umb=6e-5): r = r/10; nz = np.nonzero(np.abs(r).max(1) > umb)[0]; s = np.abs(r).max()/32767 or 1; return dict(i=b64(nz.astype('<u2')), d=b64(np.round(r[nz]/s).astype('<i2')), s=float(s))
Ps = np.array(S.P)[us]; cab = SM(Ps[:, 1], 6.2, 7.0)[:, None]*np.isin(np.array(S.z)[us], [0, 1, 3])[:, None]*(np.abs(Ps[:, :1]) < 1.5)
TG = [l.strip() for l in open('objetivos.txt') if l.strip() and l[0] != '#']; mor = {}
hh = np.array([a for a in range(13380) if B[a][1] > 7.35 and abs(B[a][0]) < 1.1])
def forma_pura(d): X = B[hh]; Y = X+d[hh]; cx, cy = X.mean(0), Y.mean(0); k = np.linalg.norm(Y-cy)/np.linalg.norm(X-cx); return ((B+d[:len(B)]-cy)/k+cx)-B
for n, d in (('africano', forma_pura(afr-cau)), ('asiatico', forma_pura(asi-cau)), ('mayor', forma_pura(m('caucasian-male-old')-cau))): mor[n] = cuanto(delta(d, S, us)*cab)
for l in TG: n, rel = l.split('='); mor[n] = cuanto(delta(sum(target(x) for x in rel.split('+')), S, us)*cab)
for n, d in (('fuerte', FUE), ('delgado', DEL)): mor[n] = cuanto(delta(d*baja_(B), S, us))
out['morphs'] = mor; out['manos'] = dict(puno=cuanto(delta(PUNO-REL, S, us)), abierta=cuanto(delta(ABI-REL, S, us)))
out['expr'] = {n: dict(piel=cuanto(delta(d, S, us)), detalle=cuanto(delta(d, O, uo))) for n, d in EXPR.items()}
kd = cKDTree(X0[np.unique(TB)]); dd, ii = kd.query(K['P'][uk], k=6); ii = np.unique(TB)[ii]; ww = 1/(dd+.05)**2; ww /= ww.sum(1, keepdims=True); out['kitMorf'] = {n: cuanto((d[ii]*ww[..., None]).sum(1)) for n, d in (('fuerte', FUE), ('delgado', DEL))}
print(len(mor), 'rasgos', sum(len(x['i'])+len(x['d']) for x in mor.values())//1024, 'KB', len(EXPR), 'expresiones')
# ---------- union del detalle y los cabellos a la cabeza
hid = np.nonzero((np.array(S.z)[us] == 0) | (np.array(S.z)[us] == 3))[0]; hv = Ps[hid]
def liga(P2): DD, nn = cKDTree(hv).query(P2, k=3); dw = 1/(DD**2+1e-3); dw /= dw.sum(1, keepdims=True); return b64(hid[nn].astype('<u2')), b64(np.round(dw*255).astype('u1'))
out['detalle']['bi'], out['detalle']['bw'] = liga(np.array(O.P)[uo])
H1 = f'{W}/packs/hair01/hair'; HAIR = dict(corto1=f'{SYS}/hair/short01/short01.mhclo', corto2=f'{SYS}/hair/short02/short02.mhclo', corto3=f'{SYS}/hair/short03/short03.mhclo', corto4=f'{SYS}/hair/short04/short04.mhclo', afro=f'{SYS}/hair/afro01/afro01.mhclo', medio=f'{H1}/culturalibre_hair_05/culturalibre_hair_05.mhclo', largo=f'{H1}/sonntag78_junglebook_hair/sonntag78_junglebook_hair.mhclo', cola=f'{SYS}/hair/ponytail01/ponytail01.mhclo', mono=f'{H1}/rehmanpolanski_hair_bun_brown/rehmanpolanski_hair_bun_brown.mhclo', clasico=f'{H1}/culturalibre_hair_02/culturalibre_hair_02.mhclo', revuelto=f'{H1}/cortu_short_messy_hair/cortu_short_messy_hair.mhclo')
out['pelo'] = {}
for n, p in HAIR.items():
    P, idx, w, o = mhclo(p, X0); v, vt, f, _ = load_obj(o); pt = Part()
    for q in f: pt.T += tri([pt.add(a, P[a], tuple(vt[u]), np.zeros(1), a, None, 1) for a, u in q])
    P2 = np.array(pt.P); bi, bw = liga(P2); prof = cKDTree(X0[hh]).query(P2)[0]; we = {}; raiz = np.clip(prof/min(np.percentile(prof, 92), .16), 0, 1); print('  ', n, len(P2), len(pt.T)); uvh = np.array(pt.UV); uvh = uvh-np.floor(uvh.min(0)) if uvh.min() < 0 or uvh.max() > 1 else uvh; esc = max(1., uvh.max())
    _, lo_ = simp(P2, np.array(pt.T), uvh/esc, np.zeros(len(P2), int), {'0': 1}, .26)
    out['pelo'][n] = dict(n=len(P2), pos=b64(Q(P2)), uv=b64(np.round(np.clip(uvh/esc, 0, 1)*65535).astype('<u2')), uvE=float(esc), weld=b64(np.array([we.setdefault(a, len(we)) for a in pt.weld], '<u2')), idx=b64(np.array(pt.T).astype('<u2')), lod=b64(np.array(lo_).astype('<u2')), raiz=b64(u8(raiz).astype('u1')), bi=bi, bw=bw)
json.dump(out, open(f'{OUT}/cuerpo.json', 'w'), separators=(',', ':')); print(os.path.getsize(f'{OUT}/cuerpo.json')//1024, 'KB')
pickle.dump(dict(P=np.array(S.P), Wt=np.array(S.Wt), T=np.array(S.T), z=np.array(S.z), AO=AO), open(f'{W}/piel.pkl', 'wb'))
if __name__ == '__main__':
    from previa import ver
    ps = lbs(np.array(S.P), np.array(S.Wt), A, t); pk = lbs(K['P'], K['W'], A, t); Ts = np.array(S.T); c = np.array([[.72, .5, .4], [.72, .5, .4], [.72, .5, .4], [.9, .9, .9]])[np.array(S.z)]*AO[:, None]**.7; col = np.array([[0, 0, 0], [.75, .08, .1], [.9, .9, .9], [.9, .9, .9], [.1, .1, .12], [.6, .6, .6]])[K['tag']]
    ims = [ver([(ps, Ts, c, None), (pk, K['T'], col, None)], None, np.array(e), np.array(q), fo, (520, 800), n_ao=3) for e, q, fo in (((14, 3, 40), (0, .4, 0), 26), ((9, 2.4, 9), (4.0, 1.2, 2.6), 16), ((3, 8.2, 11), (0, 7.8, .6), 17))]
    cv2.imwrite(f'{W}/prev.png', np.hstack(ims)[..., ::-1])
