"""Utilidades de imagen compartidas por los generadores de texturas."""
import os, numpy as np, cv2
FUENTE = os.environ.get('GARUA_FUENTES', '/opt/arte')   # recursos CC0/MIT descargados (ver CREDITS.md)
SAL = os.environ.get('GARUA_TEX', '/opt/arte/tex')
cv2.setNumThreads(4)

def lin(a): return np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4).astype(np.float32)
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a*12.92, 1.055*a**(1/2.4)-.055).astype(np.float32)
def hexa(h): return lin(np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32)/255)

def lee(ruta, ancho=None, color=False):
    m = cv2.imread(ruta if ruta[0] == '/' else f'{FUENTE}/{ruta}', cv2.IMREAD_UNCHANGED)
    assert m is not None, ruta
    m = m.astype(np.float32)/(65535 if m.dtype == np.uint16 else 255)
    if m.ndim == 3: m = m[..., [2, 1, 0]+([3] if m.shape[2] == 4 else [])]
    if ancho and m.shape[1] != ancho: m = cv2.resize(m, (ancho, round(m.shape[0]*ancho/m.shape[1])), interpolation=cv2.INTER_AREA if ancho < m.shape[1] else cv2.INTER_CUBIC)
    return lin(m) if color else m
def gris(m): return m if m.ndim == 2 else m[..., 0]
def luma(c): return c[..., 0]*.2126+c[..., 1]*.7152+c[..., 2]*.0722

def mosaico(m, h, w, dx=0, dy=0, espejo=False):
    """Repite la muestra hasta h×w con desplazamiento; con espejo invierte la U (los normales cambian de signo en x)."""
    if espejo: m = m[:, ::-1]
    iy = (np.arange(h)+dy) % m.shape[0]; ix = (np.arange(w)+dx) % m.shape[1]
    return m[iy][:, ix]

def ruido(h, w, escala, semilla, pend=1.8, ex=1., ey=1.):
    """Ruido fractal periódico por filtrado espectral; escala = tamaño del rasgo mayor en píxeles. Rango ~[0,1]."""
    r = np.random.default_rng(semilla); f = np.fft.rfft2(r.standard_normal((h, w)).astype(np.float32))
    ky = np.fft.fftfreq(h)[:, None]*ey; kx = np.fft.rfftfreq(w)[None]*ex; k = np.hypot(ky, kx); k0 = 1/escala
    f *= 1/np.maximum(k, k0)**pend*(k > 0)
    a = np.fft.irfft2(f, (h, w)).astype(np.float32); return np.clip((a-a.mean())/a.std()*.2+.5, 0, 1)

def escamas(h, w, celda, semilla, campo, torcer=.35):
    """Celdas de Voronoi con bordes torcidos: devuelve el valor de `campo` en el centro de cada celda y la distancia al borde.
    Sirve para que la pintura salte en escamas angulosas y no en manchas redondas. Periódico en horizontal."""
    nx, ny = max(1, round(w/celda)), max(1, round(h/celda)); r = np.random.default_rng(semilla); jx, jy = r.random((ny+2, nx), np.float32), r.random((ny+2, nx), np.float32)
    X = (np.arange(w, dtype=np.float32)[None]+.5)/w*nx+(ruido(h, w, celda*1.3, semilla+90, 1.5)-.5)*torcer*4; Y = (np.arange(h, dtype=np.float32)[:, None]+.5)/h*ny+(ruido(h, w, celda*1.3, semilla+91, 1.5)-.5)*torcer*4
    ix, iy = np.floor(X).astype(np.int32), np.floor(Y).astype(np.int32); d1 = np.full((h, w), 9, np.float32); d2 = d1.copy(); v = np.zeros((h, w), np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            cx, cy = ix+a, iy+b; q = np.clip(cy+1, 0, ny+1); m = cx % nx; px, py = cx+jx[q, m], cy+jy[q, m]; d = np.hypot(px-X, py-Y)
            sx = (np.mod(px/nx, 1)*(campo.shape[1]-1)).astype(np.int32); sy = np.clip(py/ny*campo.shape[0], 0, campo.shape[0]-1).astype(np.int32); c = campo[sy, sx]
            n = d < d1; d2 = np.where(n, d1, np.minimum(d2, d)); d1 = np.where(n, d, d1); v = np.where(n, c, v)
    return v, d2-d1

def pasa(a, x0, x1): t = np.clip((x0-a)/(x0-x1), 0, 1); return t*t*(3-2*t)
def mezcla(a, b, t): t = t[..., None] if a.ndim == 3 and t.ndim == 2 else t; return a*(1-t)+b*t
def borra(m, s):
    k = int(s*3)*2+1; p = k//2
    return cv2.GaussianBlur(np.pad(m, [(p, p), (p, p)]+[(0, 0)]*(m.ndim-2), mode='wrap'), (k, k), s)[p:-p, p:-p]

def normal_de(alt, fuerza):
    """Normal OpenGL (y hacia arriba) desde un mapa de alturas periódico; fuerza en píxeles por unidad de altura."""
    dx = (np.roll(alt, -1, 1)-np.roll(alt, 1, 1))*.5*fuerza; dy = (np.roll(alt, 1, 0)-np.roll(alt, -1, 0))*.5*fuerza
    n = np.dstack([-dx, -dy, np.ones_like(dx)]); return n/np.linalg.norm(n, axis=2, keepdims=True)
def n_lee(ruta, ancho, k=1.):
    n = lee(ruta, ancho)[..., :3]*2-1; n[..., :2] *= k; n[..., 2] = np.sqrt(np.maximum(1-(n[..., :2]**2).sum(2), .05)); return n
def n_suma(a, b):
    n = np.dstack([a[..., 0]+b[..., 0], a[..., 1]+b[..., 1], a[..., 2]*b[..., 2]]); return n/np.linalg.norm(n, axis=2, keepdims=True)

def guarda(nombre, m, color=False):
    m = srgb(m) if color and m.shape[-1] == 3 else np.dstack([srgb(m[..., :3]), m[..., 3]]) if color else m
    m = np.clip(m, 0, 1); m = (m*255+.5).astype(np.uint8)
    if m.ndim == 3: m = m[..., [2, 1, 0]+([3] if m.shape[2] == 4 else [])]
    os.makedirs(SAL, exist_ok=True); cv2.imwrite(f'{SAL}/{nombre}.png', m, [cv2.IMWRITE_PNG_COMPRESSION, 1])
def guarda_n(nombre, n): guarda(nombre, n*.5+.5)
