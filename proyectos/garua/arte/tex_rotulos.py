"""Segunda lámina de rótulos (letrerosB, RGBA de 2048²): placas de las salas nuevas, carta náutica, pantallas, etiquetas y estarcidos.
Las pantallas de las cámaras se rellenan con capturas reales del juego si existen (arte/camaras/camN.jpg)."""
import sys, json; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *
from tex_varios import fuente
from PIL import Image, ImageDraw, ImageFilter
N = 2048; AZ, NEG, AMA, ROJ, VER, TINTA = '#1f3b52', '#16191a', '#e0ac1f', '#a3201c', '#0d6b45', '#1d2a2a'; AQUI = os.path.dirname(os.path.abspath(__file__))
im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); D = ImageDraw.Draw(im); est = Image.new('L', (N, N), 0); DE = ImageDraw.Draw(est); lim = np.zeros((N, N), np.float32); R = {}
def marca(n, x, y, w, h): R[n] = [x/N, 1-(y+h)/N, (x+w)/N, 1-y/N]
def ajusta(t, f, w, tam):
    while fuente(f, tam).getlength(t) > w and tam > 8: tam -= 1
    return fuente(f, tam)
def rot(n, x, y, w, h, fondo, txt, tinta='#f2f1ea', f='c', borde=None, tam=None, sub=None, estar=False):
    marca(n, x, y, w, h)
    if fondo: D.rounded_rectangle([x, y, x+w-1, y+h-1], 12 if h > 90 else 3, fill=fondo)
    if borde: D.rounded_rectangle([x+8, y+8, x+w-9, y+h-9], 8, outline=borde, width=5)
    hs = h*.17 if sub else 0; D.text((x+w/2, y+h/2-hs), txt, tinta, ajusta(txt, f, w*.90, tam or round(h*.62)), anchor='mm')
    if sub: D.text((x+w/2, y+h*.76), sub, tinta, ajusta(sub, 'm', w*.88, round(h*.24)), anchor='mm')
    if estar: DE.rectangle([x, y, x+w-1, y+h-1], fill=255)
def lamina(n, x, y, i, limpia=True):
    im.paste(i.convert('RGB'), (x, y)); marca(n, x+1, y+1, i.width-2, i.height-2)
    if limpia: lim[y:y+i.height, x:x+i.width] = 1
def logo(d, cx, cy, r, tinta, fondo=None):
    d.polygon([(cx+r*np.cos(a), cy+r*np.sin(a)) for a in np.arange(6)*np.pi/3+np.pi/6], fill=fondo, outline=tinta, width=max(2, round(r*.08)))
    for i in range(3): d.line([(cx-r*.61+k*r*.0265, cy-r*.29+i*r*.31+r*.107*np.sin(k/46*np.pi*3+i)) for k in range(47)], fill=tinta, width=max(2, round(r*.10)), joint='curve')

rng = np.random.default_rng(12)
def costa(w, h):
    """Línea de costa y curvas de profundidad de la bahía ficticia, a partir de un campo de ruido inclinado."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); return (x/w-.30)*1.5+(ruido(h, w, w*.55, 71, 2.3)-.5)*1.25+(ruido(h, w, w*.12, 72, 1.7)-.5)*.18-np.exp(-(((x-w*.36)/(w*.14))**2+((y-h*.55)/(h*.2))**2))*.35
BALIZAS = [(.64, .13), (.66, .38), (.60, .58), (.78, .66), (.70, .84), (.88, .30), (.90, .82)]
def carta(w=896, h=640):
    c = costa(h=h, w=w); t = np.zeros((h, w, 3), np.float32); t[:] = np.array([.86, .89, .86]); t[c > .10] = [.72, .83, .88]; t[c > .30] = [.80, .88, .90]; t[c > .58] = [.90, .93, .91]; t[c <= 0] = [.85, .78, .60]
    g = np.gradient(c); m = np.hypot(*g)+1e-6
    for v, an in ((0, 2.2), (.10, 1.), (.30, 1.), (.58, 1.)): t[np.abs(c-v)/m < an] = [.22, .24, .22]
    i = Image.fromarray((t*255).astype(np.uint8)); d = ImageDraw.Draw(i); gris = '#5b5f58'
    for k in range(1, 7): d.line([(w*k/7, 0), (w*k/7, h)], fill='#9aa09a', width=1); d.line([(0, h*k/7), (w, h*k/7)], fill='#9aa09a', width=1)
    for _ in range(230):
        a, b = rng.random(2); q = c[int(b*h*.999), int(a*w*.999)]
        if q > .06: d.text((a*w, b*h), f'{int(4+q*58)}', '#3f4a50', fuente('m', 13), anchor='mm')
    cx, cy, r = w*.84, h*.17, 62; d.ellipse([cx-r, cy-r, cx+r, cy+r], outline='#8c2f45', width=2); d.ellipse([cx-r*.72, cy-r*.72, cx+r*.72, cy+r*.72], outline='#8c2f45', width=1)
    for k in range(72): s = np.radians(k*5); q = .90 if k % 2 else .84; d.line([(cx+r*q*np.sin(s), cy-r*q*np.cos(s)), (cx+r*np.sin(s), cy-r*np.cos(s))], fill='#8c2f45', width=1)
    d.polygon([(cx, cy-r*.66), (cx+7, cy), (cx, cy+r*.66), (cx-7, cy)], fill='#8c2f45'); d.text((cx, cy-r-9), 'N', '#8c2f45', fuente('c', 20), anchor='mm')
    P = [(a*w, b*h) for a, b in BALIZAS]; d.line([(w*.36, h*.55), P[1], P[3], P[6]], fill='#a3201c', width=3)
    for k, (a, b) in enumerate(P): d.ellipse([a-10, b-10, a+10, b+10], outline='#a3201c', width=4); d.text((a+15, b-10), f'B-{k+1}', '#a3201c', fuente('c', 24), anchor='lm')
    d.line([(P[1][0]-13, P[1][1]-13), (P[1][0]+13, P[1][1]+13)], fill='#a3201c', width=4); d.rectangle([14, 14, 330, 118], fill='#eef0e6', outline=NEG, width=2); d.text((172, 40), 'CARTA NÁUTICA 2210', NEG, fuente('c', 32), anchor='mm'); d.text((172, 70), 'BAHÍA BAJAMAR Y APROCHES', NEG, fuente('m', 23), anchor='mm'); d.text((172, 97), 'Sondas en metros · Escala 1:25 000', gris, fuente('m', 18), anchor='mm')
    d.text((w*.12, h*.72), 'ESTACIÓN', NEG, fuente('c', 22), anchor='mm'); d.text((w*.12, h*.755), 'BAJAMAR', NEG, fuente('c', 22), anchor='mm'); d.text((w*.60, h*.955), 'desvío real 2,4 millas', '#a3201c', fuente('m', 26), anchor='mm'); d.rectangle([0, 0, w-1, h-1], outline=NEG, width=5); return i
def plano(w=640, h=448):
    i = Image.new('RGB', (w, h), '#1d4168'); d = ImageDraw.Draw(i); L = '#c9dbe6'
    for k in range(0, w, 20): d.line([(k, 0), (k, h)], fill='#2a507a', width=1)
    for k in range(0, h, 20): d.line([(0, k), (w, k)], fill='#2a507a', width=1)
    X = 170; d.polygon([(X-70, 270), (X+70, 270), (X+58, 315), (X-58, 315)], outline=L, width=2); d.rectangle([X-22, 315, X+22, 372], outline=L, width=2); d.line([(X-52, 270), (X-20, 90)], fill=L, width=2); d.line([(X+52, 270), (X+20, 90)], fill=L, width=2); d.ellipse([X-34, 78, X+34, 94], outline=L, width=2); d.rectangle([X-14, 44, X+14, 78], outline=L, width=2)
    for y0 in (130, 170, 210, 250): q = 20+(y0-90)/180*32; d.line([(X-q, y0), (X+q, y0)], fill=L, width=1); d.line([(X-q, y0), (X+q-7, y0-40)], fill=L, width=1)
    for a, b, t in (((X+16, 60), (360, 60), 'Óptica LED 9 millas'), ((X+30, 150), (360, 120), 'Receptor de enlace NEREA'), ((X+60, 285), (360, 180), 'Flotador, 1,1 m'), ((X+20, 345), (360, 240), 'Lastre y fondeo falso')): d.line([a, b, (b[0]+18, b[1])], fill=L, width=1); d.ellipse([a[0]-3, a[1]-3, a[0]+3, a[1]+3], fill=L); d.text((b[0]+24, b[1]), t, L, fuente('m', 21), anchor='lm')
    d.rectangle([356, 300, w-14, h-14], outline=L, width=2); d.text((492, 326), 'BALIZA CIEGA TIPO B', L, fuente('c', 28), anchor='mm'); d.text((492, 358), 'Consorcio Talasa · Hoja 3 de 7', L, fuente('m', 20), anchor='mm'); d.text((492, 384), 'Rev. 04 · 11/09/2026', L, fuente('t', 20), anchor='mm'); d.text((492, 412), 'NO FIGURA EN CARTAS', '#e8b9a8', fuente('c', 22), anchor='mm'); d.rectangle([6, 6, w-7, h-7], outline=L, width=3); return i
def nerea(w=1024, h=512):
    i = Image.new('RGB', (w, h), '#04121a'); d = ImageDraw.Draw(i); C, S, A = '#7fe3ff', '#2f7d96', '#ffb35c'; c = cv2.resize(costa(640, 440), (640, 440)); g = np.gradient(c); m = np.hypot(*g)+1e-6; t = np.zeros((440, 640, 3), np.float32); t[:] = np.array([4, 20, 29])/255; t[c <= 0] = np.array([12, 42, 52])/255
    for v, k in ((0, 1.), (.10, .45), (.30, .35), (.58, .28)): t[np.abs(c-v)/m < 1.2] = np.array([127, 227, 255])/255*k
    i.paste(Image.fromarray((t*255).astype(np.uint8)), (16, 56)); d.rectangle([16, 56, 655, 495], outline=S, width=2)
    for k in range(1, 5): d.line([(16+128*k, 56), (16+128*k, 495)], fill='#10323f', width=1); d.line([(16, 56+88*k), (655, 56+88*k)], fill='#10323f', width=1)
    d.rectangle([0, 0, w, 44], fill='#0b3342'); d.text((20, 22), 'NEREA', '#e9fbff', fuente('c', 36), anchor='lm'); d.text((118, 24), 'Núcleo de Enlace y Radioayudas', C, fuente('m', 22), anchor='lm'); d.text((w-20, 23), 'EN LÍNEA', '#8dffb0', fuente('c', 26), anchor='rm')
    P = [(16+a*640, 56+b*440) for a, b in BALIZAS]
    for k, (a, b) in enumerate(P):
        q = A if k in (1, 3, 6) else C; d.ellipse([a-6, b-6, a+6, b+6], fill=q); d.ellipse([a-15, b-15, a+15, b+15], outline=q, width=2); d.text((a+20, b-11), f'B-{k+1}', q, fuente('t', 20), anchor='lm')
    d.line([(16+.36*640, 56+.55*440), P[1], P[3], P[6]], fill=A, width=2); X = 676; d.text((X, 72), 'RED DE BALIZAS', C, fuente('c', 26), anchor='lm')
    for k in range(7): y = 104+k*36; f = k in (1, 3, 6); d.rectangle([X, y, w-16, y+30], fill='#3a2410' if f else '#0a2530'); d.text((X+10, y+15), f'B-{k+1}', '#e9fbff', fuente('t', 20), anchor='lm'); d.text((X+86, y+15), ['fija', 'desvío 2,4 mi', 'fija', 'desvío 1,9 mi', 'fija', 'fija', 'desvío 3,1 mi'][k], A if f else C, fuente('m', 21), anchor='lm'); d.text((w-26, y+15), f'{92-k*3} %', '#e9fbff', fuente('t', 19), anchor='rm')
    d.text((X, 376), 'ENLACE SATELITAL', C, fuente('c', 24), anchor='lm'); pts = [(X+k*4, 440-26*abs(np.sin(k*.21))*rng.random()-6) for k in range(82)]; d.line(pts, fill='#8dffb0', width=2); d.text((X, 474), 'Próximo barco: 02:40 · MN Aurora', A, fuente('m', 22), anchor='lm'); return i
def camara(k, w=256, h=192):
    f = f'{AQUI}/camaras/cam{k}.jpg'; t = ['MUELLE', 'VESTÍBULO', 'PASILLO SUR', 'PASILLO OESTE', 'PASILLO NORTE', 'HANGAR'][k-1]
    if os.path.exists(f): i = Image.open(f).convert('L').resize((w, h), Image.LANCZOS); a = np.asarray(i).astype(np.float32)/255; a = np.clip((a-a.min())/(np.percentile(a, 99.5)-a.min()+1e-3), 0, 1)**.8
    else:                                        # provisional: perspectiva simple de un pasillo
        y, x = np.mgrid[0:h, 0:w].astype(np.float32); u, v = (x-w/2)/w*2, (y-h*.42)/h*2; p = np.maximum(np.abs(u), np.abs(v)*1.1)+.05; a = np.clip(.12+.5*p+.25*np.exp(-((u*3)**2+(v*4)**2)), 0, 1)*(.8+.4*ruido(h, w, 40, 80+k))
    a = a*(.86+.14*np.sin(np.arange(h)/h*np.pi*2*96))[:, None]+rng.normal(0, .03, (h, w)); c = np.clip(a, 0, 1)[..., None]*np.array([.62, .95, .80])+np.array([.015, .035, .03]); i = Image.fromarray((np.clip(c, 0, 1)*255).astype(np.uint8)); d = ImageDraw.Draw(i)
    d.text((10, 14), f'CÁM {k}', '#e8fff4', fuente('t', 20), anchor='lm'); d.text((10, h-14), t, '#e8fff4', fuente('m', 19), anchor='lm'); d.ellipse([w-22, 9, w-12, 19], fill='#ff5a48'); return i
def terminal(w=256, h=192):
    i = Image.new('RGB', (w, h), '#06120c'); d = ImageDraw.Draw(i)
    for k, t in enumerate(['> inventario balizas', 'B-1 ok   B-2 ciega', 'B-3 ok   B-4 ciega', 'B-5 ok   B-6 ok', 'B-7 ciega', '> exportar rutas', 'EXPEDIENTE BAJAMAR', 'copia única en papel', '> _']): d.text((10, 14+k*20), t, '#7dffa8', fuente('t', 18), anchor='lm')
    return i
def sinsenal(w=256, h=192): a = np.clip(rng.normal(.20, .11, (h, w)), 0, 1)[..., None]*np.array([.7, .8, .9]); i = Image.fromarray((a*255).astype(np.uint8)); d = ImageDraw.Draw(i); d.rectangle([48, 74, 208, 118], fill='#0a0d10'); d.text((128, 96), 'SIN SEÑAL', '#d8e4ea', fuente('c', 32), anchor='mm'); return i
def calendario(w=256, h=320):
    i = Image.new('RGB', (w, h), '#e7e2d2'); d = ImageDraw.Draw(i); d.rectangle([0, 0, w, 96], fill='#2b5a66'); d.line([(0, 78+8*np.sin(k*.35)) if False else (k*8, 70+9*np.sin(k*.6)) for k in range(33)], fill='#cfe2e4', width=5); d.text((w/2, 34), 'DICIEMBRE', '#eef4f2', fuente('c', 40), anchor='mm')
    for k, t in enumerate('LMMJVSD'): d.text((24+k*35, 116), t, '#7a2a22' if k == 6 else '#33352f', fuente('c', 22), anchor='mm')
    for n in range(1, 32): p = n+0; q, r = (p % 7), p//7; x, y = 24+q*35, 146+r*34; d.text((x, y), str(n), '#7a2a22' if q == 6 else '#33352f', fuente('m', 22), anchor='mm'); (d.ellipse([x-16, y-16, x+16, y+16], outline='#a3201c', width=3) if n == 22 else None)
    return i
def seguridad(w=256, h=384):
    i = Image.new('RGB', (w, h), '#d9b23a'); d = ImageDraw.Draw(i); d.rectangle([12, 12, w-13, h-13], outline=NEG, width=5); d.text((w/2, 50), 'EN SILENCIO', NEG, fuente('c', 46), anchor='mm'); d.text((w/2, 88), 'SE TRABAJA MEJOR', NEG, fuente('c', 28), anchor='mm'); d.ellipse([w/2-62, 116, w/2+62, 250], fill=NEG); d.ellipse([w/2-34, 160, w/2-16, 176], fill='#d9b23a'); d.ellipse([w/2+16, 160, w/2+34, 176], fill='#d9b23a'); d.rounded_rectangle([w/2-7, 186, w/2+9, 290], 8, fill='#d9b23a', outline=NEG, width=4); d.rounded_rectangle([w/2-30, 262, w/2+44, 312], 14, fill='#d9b23a', outline=NEG, width=4); d.text((w/2, 344), 'CONSORCIO TALASA', NEG, fuente('m', 25), anchor='mm'); return i
def expediente(w=256, h=320):
    i = Image.new('RGB', (w, h), '#b08a4e'); a = np.asarray(i).astype(np.float32)*(.86+.28*ruido(h, w, 90, 90))[..., None]; i = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(i); d.rectangle([28, 56, w-28, 156], fill='#e9e3d0', outline=NEG, width=2); d.text((w/2, 84), 'EXPEDIENTE', NEG, fuente('c', 32), anchor='mm'); d.text((w/2, 124), 'BAJAMAR', NEG, fuente('c', 44), anchor='mm'); s = Image.new('RGBA', (220, 60), (0, 0, 0, 0)); q = ImageDraw.Draw(s); q.rectangle([3, 3, 216, 56], outline='#a3201c', width=5); q.text((110, 30), 'CONFIDENCIAL', '#a3201c', fuente('c', 38), anchor='mm'); s = s.rotate(14, expand=True, resample=Image.BICUBIC); i.paste(s, (14, 190), s); return i
def lomos(w=256, h=256):
    i = Image.new('RGB', (w, h), '#1a1a18'); d = ImageDraw.Draw(i); x = 2
    while x < w-8:
        k = int(rng.integers(18, 34)); c = ['#2c4a3e', '#5a2e26', '#2d3f56', '#6a5a34', '#3a3a3a', '#77705c'][rng.integers(6)]; t = int(rng.integers(0, 14)); d.rectangle([x, t, x+k-2, h], fill=c); d.rectangle([x+3, t+40, x+k-5, t+120], fill='#ded8c4'); d.text((x+k/2-1, t+80), str(rng.integers(100, 999)), NEG, fuente('m', 13), anchor='mm'); d.ellipse([x+k/2-6, h-44, x+k/2+4, h-34], fill='#101010'); x += k
    return i

def main():
    for k, (n, t, s) in enumerate([('archivo', 'ARCHIVO', 'DOCUMENTACIÓN TÉCNICA'), ('laboratorio', 'LABORATORIO', 'ENSAMBLE DE BALIZAS'), ('servidoresP', 'SERVIDORES', 'ACCESO CON TARJETA'), ('hangar', 'HANGAR', 'DÁRSENA CUBIERTA'), ('guardiaB', 'GUARDIA', 'CONTROL DE ACCESO'), ('vestuarioB', 'VESTUARIO', 'PERSONAL DE TURNO')]): rot(n, k % 3*640, k//3*160, 640, 160, AZ, t, borde='#c9d2d4', sub=s)
    for k in range(8): rot(f'p{k+6:02d}', 1920, k*40, 128, 40, None, f'P-{k+6:02d}', '#d8d6cc', 's', tam=34, estar=True)
    rot('salidaB', 0, 320, 448, 160, VER, 'SALIDA', tam=126); rot('muelle', 448, 320, 640, 160, AZ, 'PATIO Y MUELLE', borde='#c9d2d4', sub='USE IMPERMEABLE'); rot('darsena', 1088, 320, 640, 160, '#1c4f86', 'DÁRSENA', tam=88, borde='#dfe6ea', sub='CHALECO OBLIGATORIO')
    marca('nofumar', 1728, 320, 160, 160); D.ellipse([1734, 326, 1882, 474], fill='#e8e4d8', outline=ROJ, width=16); D.rectangle([1764, 394, 1840, 408], fill=NEG); D.rectangle([1842, 394, 1850, 408], fill='#c9772f'); D.line([(1760, 352), (1856, 448)], fill=ROJ, width=16); rot('riesgo', 1888, 320, 160, 160, AMA, '', borde=NEG); D.polygon([(1968, 342), (2030, 452), (1906, 452)], outline=NEG, width=8); D.text((1968, 420), '!', NEG, fuente('c', 84), anchor='mm')
    lamina('nerea', 0, 480, nerea()); [lamina(f'cam{k+1}', 1024+k % 3*256, 480+k//3*192, camara(k+1)) for k in range(6)]; lamina('terminal', 1792, 480, terminal()); lamina('sinsenal', 1792, 672, sinsenal())
    for k in range(32): x, y = 1024+k % 16*64, 864+k//16*64; marca(f'n{k+1}', x, y, 64, 64); D.rounded_rectangle([x+4, y+12, x+59, y+51], 5, fill='#d9d5c4', outline='#4b5254', width=2); D.text((x+32, y+32), f'{k+1:02d}', NEG, fuente('c', 34), anchor='mm')
    lamina('carta', 0, 992, carta(), False); lamina('plano', 896, 992, plano(), False); lamina('calendario', 1536, 992, calendario(), False); lamina('seguridad', 1792, 992, seguridad(), False); lamina('expediente', 1536, 1312, expediente(), False); lamina('lomos', 1792, 1376, lomos(), False)
    for k, (a, b) in enumerate([('BALIZAS B-1 A B-4', 'Registro 2025'), ('RUTAS Y PRÁCTICOS', 'Caja 014'), ('TALASA · REPUESTOS', 'Óptica LED x 12'), ('MANTENIMIENTO', 'Caja 027')]): rot(f'et{k+1}', 896+k % 2*320, 1440+k//2*96, 320, 96, '#ddd8c6', a, NEG, 'c', sub=b, tam=44)
    rot('bajamar2', 0, 1632, 1024, 176, None, 'ESTACIÓN BAJAMAR', '#d8d6cc', 's', tam=150, estar=True); rot('talasa2', 1024, 1632, 640, 176, None, 'TALASA', '#e2e0d6', 's', tam=170, estar=True); rot('contenedor', 1664, 1632, 384, 176, None, 'TLSU 204718', '#e2e0d6', 'c', tam=84, sub='22G1 · MÁX. 30 480 kg', estar=True)
    rot('oeste', 0, 1808, 768, 120, None, 'PASILLO OESTE', TINTA, 's', tam=110, estar=True); rot('norte', 768, 1808, 768, 120, None, 'PASILLO NORTE', TINTA, 's', tam=110, estar=True); rot('b1', 1536, 1808, 256, 120, None, 'B1', TINTA, 's', tam=120, estar=True); rot('b3', 1792, 1808, 256, 120, None, 'B3', TINTA, 's', tam=120, estar=True)
    rot('hangar1', 0, 1928, 512, 120, None, 'HANGAR 1', '#e2e0d6', 's', tam=112, estar=True); rot('nereaE', 512, 1928, 512, 120, None, 'NEREA', '#dfe9ec', 's', tam=118, estar=True); rot('cargamax', 1024, 1928, 512, 120, None, 'CARGA MÁX. 5 t', NEG, 's', tam=96, estar=True)
    marca('logoB', 1536, 1928, 120, 120); logo(D, 1596, 1988, 54, '#e2e0d6'); DE.rectangle([1536, 1928, 1655, 2047], fill=255); marca('flechaB', 1656, 1928, 256, 120); D.polygon([(1664, 1974), (1820, 1974), (1820, 1940), (1904, 1988), (1820, 2036), (1820, 2002), (1664, 2002)], fill='#b98f2a'); DE.rectangle([1656, 1928, 1911, 2047], fill=255)
    a = np.asarray(im).astype(np.float32)/255; col, alfa = lin(a[..., :3]), a[..., 3]; e = np.asarray(est).astype(np.float32)/255; f, g2, l = ruido(N, N, 14, 191, 1.05), ruido(N, N, 260, 192, 1.6), ruido(N, N, 90, 193, 1.3); grano = g2*.62+f*.38; gasto = pasa(grano, .575, .63)
    npz, pz, es, _ = cv2.connectedComponentsWithStats(((alfa > .5) & (e > .5)).astype(np.uint8), connectivity=8)
    for i in range(1, npz):                      # ninguna letra pierde más de un sexto
        x0, y0, w0, h0 = es[i, :4]; c = np.s_[y0:y0+h0, x0:x0+w0]; m = cv2.dilate((pz[c] == i).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        if gasto[c][m].mean() > .16: q = np.quantile(grano[c][m], .86); gasto[c][m] = pasa(grano[c][m], q-.012, q+.043)
    alfa = alfa*np.where(e > .5, (1-gasto)*(.80+.2*l), 1); suc = (ruido(N, N, 420, 194, 1.7)*.5+ruido(N, N, 200, 195, 1.3, ex=.2, ey=1.8)*.5)*(1-lim); sal = pasa(ruido(N, N, 60, 196, 1.2), .76, .82)*(1-lim)
    col = np.where((e > .5)[..., None], col, mezcla(col*(1-pasa(suc, .45, .75)[..., None]*np.array([.30, .34, .42], np.float32)), hexa('5b3a24')*np.ones_like(col), sal*.6))
    k = alfa > .02; b = borra(np.where(k[..., None], col, 0).astype(np.float32), 9); w = borra(k.astype(np.float32), 9); col = np.where(k[..., None], col, b/np.maximum(w, 1e-3)[..., None]); guarda('letrerosB_color', np.dstack([col, alfa]).astype(np.float32), True); json.dump(R, open(f'{SAL}/letrerosB.json', 'w'))
if __name__ == '__main__': main()
