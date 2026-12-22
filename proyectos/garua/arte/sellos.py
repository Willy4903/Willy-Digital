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
if __name__ == '__main__':
    os.makedirs('/opt/arte/arma', exist_ok=True); S = [texto('VENCEJO 9', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 5.2, .05, .5), texto('CAL. 9 MM   N.º 0417-B', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 2.6, .035, .1), texto('9 × 19', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 2.6, .035, .1), texto('S9', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 3, .05), ave(), texto('TORDO C', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 7, .07, .8), texto('T C - 3 1 1 8', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 3, .05), texto('1  R  S', 'barlow-condensed/files/barlow-condensed-latin-600-normal', 3.2, .05, .4), texto('PELÍCANO 12', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 7, .07, .8), texto('P 1 2 - 0 7 6 2   CAL. 12', 'share-tech-mono/files/share-tech-mono-latin-400-normal', 3.2, .04, .1), texto('LAPA', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal', 5, .05, .5)]
    with open('/opt/arte/arma/sellos.bin', 'wb') as f:
        f.write(struct.pack('<i', len(S)))
        for d, mm in S: f.write(struct.pack('<iif', d.shape[1], d.shape[0], mm)); f.write(d.tobytes())
