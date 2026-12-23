"""Iconos de la barra de armas: silueta de perfil sacada de las mismas mallas que se ven en la mano. Uso: python3 -I siluetas.py   (escribe src/siluetas.ts)"""
import os, numpy as np, cv2
A = '/opt/arte/arma'; AQUI = os.path.dirname(os.path.abspath(__file__))
PZ = {'vencejo': ['corredera', 'armazon', 'gatillo', 'cargador'], 'tordo': ['tordo_cuerpo', 'tordo_cargador', 'tordo_gatillo'], 'pelicano': ['peli_cuerpo', 'peli_bomba', 'peli_gatillo'], 'cernicalo': ['cerni_cuerpo', 'cerni_visor', 'cerni_cargador', 'cerni_gatillo'], 'colibri': ['colibri'], 'hacha': ['hacha']}
def lp(n): d = open(f'{A}/{n}_lp.bin', 'rb').read(); nv, nt = np.frombuffer(d, np.uint32, 2); return np.frombuffer(d, np.float32, nv*3, 8).reshape(-1, 3), np.frombuffer(d, np.uint32, nt*3, 8+nv*24).reshape(-1, 3)
S = []
for n, l in PZ.items():
    T = []
    for q in l: V, F = lp(q); T.append((np.stack([(V[:, 1]+38)*.9465-(V[:, 2]-64)*.3227, (V[:, 2]-64)*.9465+(V[:, 1]+38)*.3227], 1) if n in ('colibri', 'hacha') else np.stack([-V[:, 2], V[:, 1]], 1))[F])
    P = np.concatenate(T); a, b = P.reshape(-1, 2).min(0), P.reshape(-1, 2).max(0); k = 900/(b-a)[0]; Q = np.round((P-a)*k+12).astype(np.int32); H, W = int((b-a)[1]*k)+24, 924; im = np.zeros((H, W), np.uint8); [cv2.fillConvexPoly(im, t, 255) for t in Q]; im = im[::-1]
    im = cv2.morphologyEx(im, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)); C, _ = cv2.findContours(np.ascontiguousarray(im), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); e = 100/900; d = ''
    for c in C:
        if cv2.contourArea(c) < 120: continue
        q = cv2.approxPolyDP(c, 2.3, True)[:, 0]*e; d += 'M'+'L'.join(f'{x:.1f} {y:.1f}'.replace('.0', '') for x, y in q)+'Z'
    S.append(f"  {n}: [{W*e:.1f}, {H*e:.1f}, '{d}'],"); print(n, round(W*e), round(H*e), len(d), 'letras')
open(f'{AQUI}/../src/siluetas.ts', 'w').write("import type { IdArma } from './arsenal';\n/** Perfil de cada arma: ancho, alto y trazo. Lo genera arte/siluetas.py a partir de las mallas. */\nexport const SILUETAS: Record<IdArma, [number, number, string]> = {\n"+'\n'.join(S)+"\n};\n/** Dibujo listo para poner en un botón. */\nexport const silueta = (a: IdArma) => { const [w, h, d] = SILUETAS[a]; return `<svg viewBox=\"0 0 ${w} ${h}\" aria-hidden=\"true\"><path fill-rule=\"evenodd\" d=\"${d}\"/></svg>`; };\n")
