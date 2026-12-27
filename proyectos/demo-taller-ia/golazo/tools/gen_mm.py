"""Base de movimiento para motion matching: tramos de captura (CMU y 100STYLE) reorientados al esqueleto, con raiz suavizada, velocidades y apoyos."""
from gen_anim import *
import bvh, mocap, sys
from scipy.signal import savgol_filter
from scipy.ndimage import median_filter
FPS = 30
CMU = '''35_01 08_01 35_17 35_22 35_24 35_26 16_35 16_45 16_55 09_01 09_03 09_06 09_10 02_03 102_10 102_05 141_01 141_02 141_03 143_01 127_06
16_37 16_39 16_41 16_43 16_51 16_53 16_48 16_50 127_09 127_11 127_15 127_16 128_02 128_03 102_06 102_07 102_08 38_03 139_12 139_13
104_53 104_54 104_55 104_56 104_57 143_02 143_03 127_04 127_05 127_17 127_19 128_05 128_06 16_57 102_30 127_13 127_14
102_22 102_23 102_24 102_25 111_01 143_40 113_17'''.split()
ST_SRC = dict(pelvis='Hips', spine1='Chest', spine2='Chest2', spine3='Chest4', neck='Neck', head='Head', clavL='LeftCollar', uarmL='LeftShoulder', larmL='LeftElbow', handL='LeftWrist', clavR='RightCollar', uarmR='RightShoulder', larmR='RightElbow', handR='RightWrist', thighL='LeftHip', calfL='LeftKnee', footL='LeftAnkle', toeL='LeftToe', thighR='RightHip', calfR='RightKnee', footR='RightAnkle', toeR='RightToe')
ST_NEXT = dict(uarmL='LeftElbow', larmL='LeftWrist', handL='LeftWrist_fin', uarmR='RightElbow', larmR='RightWrist', handR='RightWrist_fin', thighL='LeftKnee', calfL='LeftAnkle', footL='LeftToe', toeL='LeftToe_fin', thighR='RightKnee', calfR='RightAnkle', footR='RightToe', toeR='RightToe_fin')
def ret_st(n, a, c):
    m = bvh.load(n); t = m['t']; i0, _ = bvh.rango(n); ii = i0+np.arange(a*2, c*2, 2); Gl = np.zeros((len(ii), NB, 4))
    for x in BN:
        q = m['G'][ST_SRC[x]][ii]
        if x in ST_NEXT: q = qmul(q, np.tile(between(rest[x], m['off'][ST_NEXT[x]]), (len(ii), 1)))
        Gl[:, b(x)] = q
    k = LEG/(np.linalg.norm(m['off']['LeftKnee'])+np.linalg.norm(m['off']['LeftAnkle'])); return Gl, m['P']['Hips'][ii]*k
# Los sujetos 139, 141 y 143 se grabaron a 60 cuadros por segundo pero el archivo declara 120: leidos tal cual corren al doble (en vuelo caen a ~3 g).
LENTOS = ('139_', '141_', '143_')
def a_tiempo_real(q, o):
    """q: n x 66 (xyz de cuaterniones), o: pelvis(3), velocidad(2), giro, apoyos. Duplica los cuadros y divide la velocidad."""
    n = len(q); m = 2*n-1; i = np.arange(m)//2; j = np.minimum(n-1, i+np.arange(m) % 2); X = q.reshape(n, -1, 3)/32767; Q = np.concatenate([X, np.sqrt(np.maximum(0, 1-(X**2).sum(-1, keepdims=True)))], -1); B_ = Q[j]*np.where((Q[i]*Q[j]).sum(-1, keepdims=True) < 0, -1, 1); R = Q[i]+B_; R /= np.linalg.norm(R, axis=-1, keepdims=True); R *= np.where(R[..., 3:] < 0, -1, 1)
    O = (o[i].astype(float)+o[j])/2; O[:, 3:6] /= 2; O[:, 6] = o[i, 6] & o[j, 6]; return np.round(R[..., :3]*32767).astype('<i2').reshape(m, -1), np.round(O).astype('<i2')
def suav(x, w): w = min(w, (len(x)-1)//2*2-1); return savgol_filter(x, w, 1, axis=0, mode='interp') if w >= 3 else x
def tramo(Gl, root, nom):
    L = local(Gl); G, P = fk(L, root); f = np.minimum.reduce([P[:, b(x), 1]+o for x, o in [('toeL', 0), ('toeR', 0), ('footL', -.07), ('footR', -.07)]]); root = root.copy(); off = np.percentile(f, 12)-GROUND; root[:, 1] -= off; P[:, :, 1] -= off
    h = np.unwrap(np.arctan2(*(qrot(Gl[:, 0], np.tile([0., 0, 1], (len(Gl), 1)))[:, [0, 2]].T))); hs = suav(h, 13); rs = suav(root[:, [0, 2]], 9); v = np.gradient(rs, axis=0)*FPS; w = np.gradient(hs)*FPS
    c, s = np.cos(hs), np.sin(hs); lv = np.stack([v[:, 0]*c-v[:, 1]*s, v[:, 0]*s+v[:, 1]*c], 1); d = root[:, [0, 2]]-rs; po = np.stack([d[:, 0]*c-d[:, 1]*s, root[:, 1]-HIP, d[:, 0]*s+d[:, 1]*c], 1)
    yq = np.stack([0*hs, np.sin(-hs/2), 0*hs, np.cos(-hs/2)], 1); G2 = qmul(np.repeat(yq[:, None], NB, 1), Gl); L2 = local(G2); ap = []
    for sd in 'LR':
        t_, a_ = P[:, b('toe'+sd)], P[:, b('foot'+sd)]; vt = np.linalg.norm(np.gradient(t_, axis=0), axis=1)*FPS; ap.append(median_filter(((t_[:, 1]-GROUND < .045) & (vt < .22*np.linalg.norm(v, axis=1)+.45)).astype(int), 3))
    vq = np.linalg.norm(np.gradient(P[:, b('toeL')], axis=0), axis=1)*FPS; return dict(n=nom, L=L2, po=po, lv=lv, w=w, ap=np.stack(ap, 1), des=[np.mean(np.linalg.norm(np.gradient(P[:, b('toe'+sd)][:, [0, 2]], axis=0), axis=1)[ap[k] > 0]*FPS) if ap[k].any() else 0 for k, sd in enumerate('LR')])
if __name__ == '__main__':
    R = []
    for n in CMU:
        try: Gl, root, _ = retarget(n)
        except Exception as e: print('  falta', n, type(e).__name__); continue
        if len(Gl) < 16: print('  corto', n); continue
        # descarta giros imposibles o cortes del seguimiento
        q = local(Gl); sal = np.degrees(2*np.arccos(np.clip(np.abs((q[1:]*q[:-1]).sum(-1)), 0, 1))).max(1); mal = np.nonzero(sal > 62)[0]; i0 = 0
        cor = [0, *(mal+1), len(Gl)]; k = int(np.argmax(np.diff(cor))); a, c = cor[k], cor[k+1]
        if c-a < 16: print('  ruidoso', n, sal.max().round()); continue
        if n in ('111_01', '113_17'): c = min(c, a+130)
        R.append(tramo(Gl[a:c], root[a:c], n))
    for n, a, c in [('Neutral_BR', 300, 760), ('Neutral_SR', 300, 700), ('Neutral_BW', 200, 420), ('Neutral_SW', 200, 420), ('Neutral_TR1', 200, 760), ('StartStop_FR', 200, 560), ('StartStop_SR', 200, 460), ('Neutral_ID', 60, 240), ('Neutral_FW', 200, 520)]:
        try: Gl, root = ret_st(n, a, c); R.append(tramo(Gl, root, n))
        except Exception as e: print('  falla', n, repr(e)[:90])
    tot = 0
    for r in R:
        sp = np.linalg.norm(r['lv'], axis=1); tot += len(sp); print(f"{r['n']:13s} {len(sp):4d}c vel {np.percentile(sp,5):.1f}-{np.percentile(sp,95):.1f} giro max {np.degrees(np.abs(r['w'])).max():4.0f}/s lat {np.abs(r['lv'][:,0]).max():.1f} apoyo {r['ap'].mean(0).round(2)} desliz {np.round(r['des'],2)}")
    # empaquetado: xyz de cada cuaternion (w >= 0), pelvis, velocidad de raiz, giro y apoyos en int16
    import struct, os; cab = dict(fps=FPS, nb=NB, clips=[[r['n'], len(r['L'])] for r in R], hip=float(HIP)); L = np.concatenate([r['L'] for r in R]); L = L*np.where(L[..., 3:] < 0, -1, 1); q = np.round(L[..., :3]*32767).astype('<i2').reshape(len(L), -1); o = np.concatenate([np.round(np.concatenate([r['po'] for r in R])*10000), np.round(np.concatenate([r['lv'] for r in R])*3000), np.round(np.concatenate([r['w'] for r in R])[:, None]*5000), np.concatenate([r['ap'] for r in R])@np.array([[1], [2]])], 1).astype('<i2')
    a = 0; qs, os_ = [], []
    for c in cab['clips']:
        n = c[1]; qi, oi = q[a:a+n], o[a:a+n]; a += n
        if c[0].startswith(LENTOS): qi, oi = a_tiempo_real(qi, oi); c[1] = len(qi)
        qs.append(qi); os_.append(oi)
    q, o = np.concatenate(qs), np.concatenate(os_)
    j = json.dumps(cab, separators=(',', ':')).encode(); j += b' '*(-(len(j)+4) % 4); json.dump(base64.b64encode(struct.pack('<I', len(j))+j+np.concatenate([q, o], 1).tobytes()).decode(), open('../assets/mov.json', 'w')); print('total', tot, 'cuadros', os.path.getsize('../assets/mov.json')//1024, 'KB')
