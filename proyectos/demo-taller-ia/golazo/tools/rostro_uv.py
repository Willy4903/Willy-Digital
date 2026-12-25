"""Atlas del rostro: el recorte UV de MakeHuman se deforma para dar mas resolucion a la cara y menos al craneo."""
import numpy as np
from scipy.interpolate import PchipInterpolator as PC
HB = (.635, .165, 1.0, .865)
_a = ([-.03, 0, .28, .42, .9, 1.0, 1.03], [-.01, .004, .125, .265, .93, .996, 1.008])
_c = ([-.034, 0, .215, .30, .455, .61, .695, 1.0, 1.034], [.0015, .012, .118, .2, .47, .74, .824, .990, .9985])
WA, WC = PC(*_a), PC(*_c); _f = np.linspace(-.034, 1.034, 4000); IA = lambda x: np.interp(x, WA(_f), _f); IC = lambda x: np.interp(x, WC(_f), _f)
def huv(u):
    """UV de MakeHuman -> UV del atlas (v hacia arriba)."""
    u = np.asarray(u); return np.stack([WA((u[..., 0]-HB[0])/(HB[2]-HB[0])), WC((u[..., 1]-HB[1])/(HB[3]-HB[1]))], -1)
def inversa(N):
    """Para cada texel (fila desde arriba) del atlas N x N: UV de MakeHuman."""
    x = (np.arange(N)+.5)/N; A, C = np.meshgrid(IA(x), IC(1-x)); return HB[0]+A*(HB[2]-HB[0]), HB[1]+C*(HB[3]-HB[1])
