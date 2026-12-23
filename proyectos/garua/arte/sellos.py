"""Convierte textos y el dibujo del vencejo en campos de distancia para grabarlos en el arma."""
import os, struct, sys, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from PIL import Image, ImageDraw, ImageFont; from scipy import ndimage as nd
F = os.environ.get('GARUA_FUENTES_TEXTO', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'node_modules/@fontsource'))
def fuente(n): return f'{F}/{n}.woff'
def campo(m, mm): a = np.asarray(m) > 127; return ((nd.distance_transform_edt(~a)-nd.distance_transform_edt(a))*mm).astype(np.float32)
def texto(t, n, alto, mm=.05, esp=0):
    f = ImageFont.truetype(fuente(n), 200); c = f.getbbox('H'); k = alto/mm/(c[3]-c[1])*200; f = ImageFont.truetype(fuente(n), k); a = sum(f.getlength(ch)+esp/mm for ch in t); im = Image.new('L', (int(a+40), int(alto/mm*1.9+20))); d = ImageDraw.Draw(im); x = 20
    for ch in t: d.text((x, im.height/2), ch, fill=255, font=f, anchor='lm'); x += f.getlength(ch)+esp/mm
    return campo(im, mm), mm
def ave(mm=.03, an=9.5):
    # Silueta de vencejo: dos alas en guadaña y cola ahorquillada
    N = int(an/mm)+40; im = Image.new('L', (N, N)); d = ImageDraw.Draw(im); t = np.linspace(0, 1, 40); L = N/2-14; c = N/2
    for s in (-1, 1):
        a = np.stack([c+s*L*t, c-L*.10-L*.42*np.sin(t*2.2)*(1-t*.25)+L*.50*t**2.4], 1); b = np.stack([c+s*L*t, c+L*.13-L*.30*np.sin(t*2.0)*(1-t*.2)+L*.40*t**2.0], 1); d.polygon([tuple(q) for q in np.concatenate([a, b[::-1]])], fill=255)
        d.polygon([(c, c+L*.10), (c+s*L*.12, c+L*.05), (c+s*L*.20, c+L*.78), (c, c+L*.42)], fill=255)
    d.ellipse([c-L*.12, c-L*.36, c+L*.12, c+L*.22], fill=255); return campo(im, mm), mm
def colibri(mm=.03, an=17.):
    # Colibrí en vuelo suspendido: pico largo, alas arriba y cola abierta
    N = int(an/mm)+40; im = Image.new('L', (N, N)); d = ImageDraw.Draw(im); k = N/100; P = lambda l: d.polygon([(x*k, y*k) for x, y in l], fill=255)
    P([(97, 33), (70, 34.5), (68, 38.5), (96.5, 34.6)]); d.ellipse([56*k, 28*k, 73*k, 44*k], fill=255); P([(60, 31), (72, 41), (58, 60), (46, 74), (38, 78), (42, 62), (50, 44)]); P([(42, 66), (50, 72), (30, 96), (27, 93), (24, 95), (24, 90), (19, 90)])
    P([(54, 50), (44, 30), (28, 14), (8, 5), (14, 14), (12, 15), (19, 22), (17, 24), (25, 31), (24, 34), (32, 40), (32, 43), (42, 50), (48, 56)]); P([(60, 42), (58, 24), (50, 8), (47, 3), (45, 12), (42, 12), (44, 22), (48, 34), (54, 46)]); d.ellipse([64*k, 33.4*k, 66.6*k, 36*k], fill=0); return campo(im, mm), mm
if __name__ == '__main__':
    os.makedirs('/opt/arte/arma', exist_ok=True); S = [texto('VENCEJO 9', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 5.2, .05, .5), texto('CAL. 9 MM   N.º 0417-B', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 2.6, .035, .1), texto('9 × 19', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 2.6, .035, .1), texto('S9', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 3, .05), ave(), texto('TORDO C', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 7, .07, .8), texto('T C - 3 1 1 8', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 3, .05), texto('1  R  S', 'barlow-condensed/files/barlow-condensed-latin-600-normal', 3.2, .05, .4), texto('PELÍCANO 12', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 7, .07, .8), texto('P 1 2 - 0 7 6 2   CAL. 12', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 3.2, .04, .1), texto('LAPA', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 5, .05, .5), texto('COLIBRÍ', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 6.4, .05, .9), colibri(), texto('TALASA', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 8, .06, .8), texto('CERNÍCALO 7', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 7, .07, .8), texto('C 7 - 0 2 4 4   CAL. 7', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 3.2, .04, .1)]
    with open('/opt/arte/arma/sellos.bin', 'wb') as f:
        f.write(struct.pack('<i', len(S)))
        for d, mm in S: f.write(struct.pack('<iif', d.shape[1], d.shape[0], mm)); f.write(d.tobytes())
