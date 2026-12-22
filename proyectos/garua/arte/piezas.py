"""Objetos que el juego mueve por su cuenta (cuerpo de las cámaras): malla sin luz horneada. Uso: python3 piezas.py (deja salida/piezas/malla.glb; luego comprimir.mjs glb)"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *; from glb import *
def pieza(n):
    T.movil = n; T.celda = 'p'
d = np.load(f'{FUENTE}/mallas/camara.npz', allow_pickle=True); f = d['T'][d['M'] == 0]; U = d['U'].copy(); q = ATLAS['security_camera_02'][1]; U = np.stack([q[0]+uno(U[:, 0])*q[2], q[1]+uno(U[:, 1])*q[3]], 1)
pieza('camara'); T.pieza('objetos', 'V'); T.malla(d['V']-[0, .05, .17], d['N'], U, f, BLANCO)          # solo el cuerpo, con el giro en el origen y el lente hacia +Z
G, _ = cierra(); mallas = []
for (m, c, g, sala, mov), d in G.items():
    p, e, t = cuantiza(d['V']); mallas.append(dict(n=f'{mov}.{m}', at=dict(POSITION=p, NORMAL=i1(d['N']), TANGENT=i1(d['T']), TEXCOORD_0=np.c_[d['U'][:, 0], 1-d['U'][:, 1]].astype(np.float32)), idx=d['F'], esc=e, tras=t))
S = f'{FUENTE}/salida/piezas'; os.makedirs(S, exist_ok=True); escribe(f'{S}/malla.glb', mallas); print([(m['n'], len(m['idx'])) for m in mallas])
