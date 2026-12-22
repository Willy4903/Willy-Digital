"""Techo, metales, franjas repetibles y letreros."""
import sys, json; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *
from PIL import Image, ImageDraw, ImageFont

def techo():                                   # 2048² = 3 × 3 m, repetible
    N = 2048; ppm = N/3; t = N                 # la muestra de 2 m se estira a 3 m para que encaje sin costura
    A = 'ph/texturas/concrete_layers_02/'
    c, n, r, d = lee(A+'Diffuse.jpg', t, True), n_lee(A+'nor_gl.png', t, 1.5), gris(lee(A+'Rough.jpg', t)), gris(lee(A+'Displacement.png', t))
    L = luma(c)[..., None]; col = (L*.6+c*.4)*np.array([.97, 1., .98], np.float32)*.70
    hum = pasa(ruido(N, N, 700, 51, 2.0)+(d-d.mean())*.4, .50, .74); borde = pasa(np.abs(ruido(N, N, 700, 51, 2.0)+(d-d.mean())*.4-.52), .018, .0)
    col = col*(1-hum[..., None]*np.array([.26, .29, .34], np.float32)); col = mezcla(col, hexa('6b5a43')*np.ones_like(col), borde*.22)
    ox = pasa(ruido(N, N, 90, 52, 1.5), .70, .86)*hum; col = mezcla(col, hexa('5a3a24')*np.ones_like(col), ox*.6)
    guarda('techo_color', col, True); guarda_n('techo_normal', n)
    guarda('techo_orm', np.dstack([1-.25*hum, np.clip(.86+(r-r.mean())*.5-hum*.22, .3, 1), d]))

def metal():                                   # pintura sobre acero; canal R del ORM = máscara de pintura para teñir por vértice
    N = 2048; A = 'ph/texturas/green_metal_rust/'
    c, n, r = lee(A+'Diffuse.jpg', N//2, True), n_lee(A+'nor_gl.png', N//2, 1.3), gris(lee(A+'Rough.jpg', N//2))
    m1 = pasa(ruido(N, N, 420, 61), .48, .52); q = lambda m, s=1.: mezcla(mosaico(m, N, N), mosaico(m, N, N, 390, 610, True)*(np.array([-1, 1, 1], np.float32) if s < 0 else 1), m1)
    c, n, r = q(c), q(n, -1), q(r)
    B = 'ph/texturas/blue_metal_plate/'; rb = lee(B+'Rough.jpg', N); rb = gris(rb)
    pint = pasa(c[..., 1]/np.maximum(c[..., 0], 1e-3), 1.02, 1.35); L = luma(c); vl = np.clip(L/np.median(L[pint > .9]), .4, 1.8)
    # Golpes: la pintura salta y asoma imprimación y óxido
    campo = ruido(256, 256, 60, 62, 1.6)-.5; v, b = escamas(N, N, 40, 63, campo); f = ruido(N, N, 18, 64, 1.1)
    golpe = pasa(v+(f-.5)*.12, .405, .425); pint = pint*(1-golpe)
    raya = pasa(ruido(N, N, 260, 65, 1.1, ex=.35, ey=.35), .80, .86)
    oxido = mezcla(hexa('3a2417')*np.ones((N, N, 3), np.float32), hexa('7a4a28')*np.ones((N, N, 3), np.float32), ruido(N, N, 40, 66, 1.2))
    halo = np.clip(borra(1-pint, 14)*1.3, 0, .55)*pint
    suc = ruido(N, N, 600, 67, 1.9)
    col = mezcla(oxido, np.ones_like(oxido)*vl[..., None]*(.80+.4*suc[..., None])*.5, pint)      # la pintura queda en gris 0,5 y se tiñe
    col = col*(1-halo[..., None]*np.array([.42, .72, .92], np.float32))                                # el óxido mancha la pintura de alrededor
    n = n_suma(n, normal_de(borra(pint*.6, .8), 2.4))
    rug = np.clip(mezcla(np.full((N, N), .86, np.float32), .42+(r-r.mean())*.4+(rb-rb.mean())*.6+(suc-.5)*.14, pint), .2, 1)
    guarda('metal_color', col, True); guarda_n('metal_normal', n); guarda('metal_orm', np.dstack([pint, rug, np.zeros_like(rug)]))

def acero():                                   # galvanizado: charolas, abrazaderas, tubos finos
    N = 1024; A = 'acg/Metal041A/Metal041A_2K-JPG_'
    c, n, r = lee(A+'Color.jpg', N, True), n_lee(A+'NormalGL.jpg', N, 1.), gris(lee(A+'Roughness.jpg', N))
    ox = pasa(ruido(N, N, 200, 71, 1.5)+(ruido(N, N, 14, 72, 1.1)-.5)*.25, .60, .72); f = ruido(N, N, 60, 73, 1.3)[..., None]
    col = c*np.array([.62, .66, .68], np.float32)*(.65+.6*f); col = mezcla(col, hexa('5f3f29')*(.5+f), ox*.85)
    guarda('acero_color', col, True); guarda_n('acero_normal', n); guarda('acero_orm', np.dstack([1-ox*.3, np.clip(.38+(r-r.mean())+f[..., 0]*.12+ox*.45, .2, 1), 1-ox]))

def franjas():
    """1024²: v 0–.25 rejilla de canaleta (0,8 × 0,2 m), .25–.5 charola ranurada, .5–.75 peligro amarillo y negro, .75–1 chapa estriada."""
    N = 1024; Q = N//4; h = np.zeros((N, N), np.float32); col = np.zeros((N, N, 3), np.float32); met = np.ones((N, N), np.float32); rug = np.full((N, N), .45, np.float32); ao = np.ones((N, N), np.float32)
    x = np.arange(N, dtype=np.float32)[None]*np.ones((Q, 1), np.float32); y = np.arange(Q, dtype=np.float32)[:, None]*np.ones((1, N), np.float32)
    def caps(px, py, a, b, rr): qx, qy = np.maximum(np.abs(px)-a+rr, 0), np.maximum(np.abs(py)-b+rr, 0); return np.hypot(qx, qy)-rr       # rectángulo redondeado
    f = ruido(N, N, 60, 81, 1.3); g = ruido(N, N, 16, 82, 1.1); ox = pasa(ruido(N, N, 170, 83, 1.5)+(g-.5)*.3, .50, .66)
    s0 = N-Q                                  # la fila 0 de la imagen es v = 1
    def fila(k): return slice(N-(k+1)*Q, N-k*Q)
    # 0: rejilla de fundición con ranuras de 2,2 × 14 cm
    p = N/20; d = caps((x % p)-p/2, y-Q/2, p*.27, Q*.36, p*.2); hu = pasa(d, 1.5, -1.5)
    k = fila(0); h[k] = 1-hu; col[k] = mezcla(hexa('3a3f42')*np.ones((Q, N, 3)), hexa('4c3324')*np.ones((Q, N, 3)), ox[k]*.8)*(.7+.6*f[k][..., None])*(1-hu[..., None]*.93); rug[k] = .5+.35*ox[k]; met[k] = (1-ox[k])*(1-hu); ao[k] = 1-hu*.9
    borde = pasa(np.abs(y-Q/2), Q*.44, Q*.47); h[k] -= borde*.35*(1-hu)
    # 1: charola con ranuras alternadas
    p = N/16; d = np.minimum(caps((x % p)-p/2, y-Q*.28, p*.33, Q*.045, Q*.045), caps(((x+p/2) % p)-p/2, y-Q*.72, p*.33, Q*.045, Q*.045)); hu = pasa(d, 1.2, -1.2)
    k = fila(1); h[k] = 1-hu; col[k] = hexa('8b9294')*(.6+.6*f[k][..., None])*(1-hu[..., None]*.95); rug[k] = .36+.2*f[k]; met[k] = 1-hu; ao[k] = 1-hu*.9
    # 2: franja de peligro gastada
    am = pasa(((x+y) % (N/8))/(N/8), .498, .502)*(1-pasa(((x+y) % (N/8))/(N/8), .990, .999)); k = fila(2)
    des = pasa(ruido(N, N, 120, 84, 1.5)[k]*.7+g[k]*.3, .60, .64)
    col[k] = mezcla(mezcla(hexa('191a1a')*np.ones((Q, N, 3)), hexa('c2932a')*np.ones((Q, N, 3)), am)*(.6+.6*f[k][..., None]), hexa('4c3626')*(.5+f[k][..., None]), des); h[k] = 1-des*.25; rug[k] = .5+des*.35; met[k] = 0
    # 3: chapa estriada
    k = fila(3); p = N/16
    def lag(px, py, s): u, w = (px+py*s)*.7071, (py-px*s)*.7071; return np.clip(1-(u/(p*.40))**2-(w/(p*.10))**2, 0, 1)**.5
    cx, cy = (x % (2*p)), (y % (2*p)); r = np.zeros_like(x)
    for (a, b, s) in ((p/2, p/2, 1), (p*1.5, p*1.5, 1), (p/2, p*1.5, -1), (p*1.5, p/2, -1)): r = np.maximum(r, lag(cx-a, cy-b, s))
    h[k] = r*.6; col[k] = mezcla(hexa('5a6062')*np.ones((Q, N, 3)), hexa('4c3324')*np.ones((Q, N, 3)), ox[k]*.7)*(.6+.5*f[k][..., None]+.25*r[..., None]); rug[k] = .42+.35*ox[k]-r*.1; met[k] = 1-ox[k]
    guarda('franjas_color', col.astype(np.float32), True); guarda_n('franjas_normal', n_suma(normal_de(borra(h, 1.0), 5.), normal_de(g, .7))); guarda('franjas_orm', np.dstack([ao, np.clip(rug, .2, 1), met]).astype(np.float32))

# ---------- Letreros ----------
F = os.environ.get('GARUA_FUENTES_TEXTO', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'node_modules/@fontsource'))
def fuente(n, t): return ImageFont.truetype({'c': f'{F}/barlow-condensed/files/barlow-condensed-latin-700-normal.woff', 'm': f'{F}/barlow-condensed/files/barlow-condensed-latin-600-normal.woff',
    's': f'{F}/saira-stencil-one/files/saira-stencil-one-latin-400-normal.woff', 't': f'{F}/share-tech-mono/files/share-tech-mono-latin-400-normal.woff'}[n], t)
def letreros():
    """Atlas RGBA de 2048²: rótulos rígidos (alfa 1) y estarcidos gastados (alfa por máscara). Las posiciones van a letreros.json."""
    N = 2048; im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); D = ImageDraw.Draw(im); R = {}; est = Image.new('L', (N, N), 0); DE = ImageDraw.Draw(est)
    def rot(n, x, y, w, h, fondo, txt, tinta='#f2f1ea', f='c', borde=None, tam=None, sub=None, estar=False):
        R[n] = [x/N, 1-(y+h)/N, (x+w)/N, 1-y/N]; d = D
        if fondo: d.rounded_rectangle([x, y, x+w-1, y+h-1], 14, fill=fondo)
        if borde: d.rounded_rectangle([x+9, y+9, x+w-10, y+h-10], 9, outline=borde, width=5)
        t = tam or round(h*.62); hs = 0
        while fuente(f, t).getlength(txt) > w*.90 and t > 8: t -= 2
        if sub: hs = h*.17
        d.text((x+w/2, y+h/2-hs), txt, tinta, fuente(f, t), anchor='mm')
        if sub:
            t2 = round(h*.24)
            while fuente('m', t2).getlength(sub) > w*.88: t2 -= 1
            d.text((x+w/2, y+h*.76), sub, tinta, fuente('m', t2), anchor='mm')
        if estar: DE.rectangle([x, y, x+w-1, y+h-1], fill=255)
    az, neg, ama, roj, ver = '#1f3b52', '#16191a', '#e0ac1f', '#a3201c', '#0d6b45'
    rot('vestuario', 0, 0, 640, 160, az, 'VESTUARIO', borde='#c9d2d4', sub='PERSONAL DE TURNO')
    rot('guardia', 640, 0, 640, 160, az, 'GUARDIA', borde='#c9d2d4', sub='CONTROL DE ACCESO')
    rot('almacen', 1280, 0, 640, 160, az, 'ALMACÉN 01', borde='#c9d2d4', sub='REPUESTOS DE BALIZA')
    rot('taller', 0, 160, 640, 160, az, 'TALLER', borde='#c9d2d4', sub='MANTENIMIENTO')
    rot('salida', 640, 160, 640, 224, ver, 'SALIDA', tam=170)
    rot('servidores', 1280, 160, 640, 224, '#d9d5c4', 'SERVIDORES', tinta='#22282a', sub='ARCHIVO · HANGAR · DÁRSENA')
    # Peligro eléctrico
    rot('alta', 0, 320, 384, 512, '#e2dfd2', '', borde='#22282a'); D.rounded_rectangle([18, 338, 365, 438], 6, fill=roj); D.text((192, 388), 'PELIGRO', '#f4f1e6', fuente('c', 92), anchor='mm')
    D.polygon([(192, 462), (300, 650), (84, 650)], fill=ama, outline=neg, width=9); D.polygon([(200, 505), (166, 580), (190, 580), (178, 632), (222, 560), (196, 560), (212, 505)], fill=neg)
    D.text((192, 700), 'ALTA TENSIÓN', neg, fuente('c', 62), anchor='mm'); D.text((192, 756), 'RIESGO DE MUERTE', neg, fuente('m', 44), anchor='mm')
    # Piso mojado
    rot('mojado', 384, 384, 384, 448, '#e3bd21', ''); D.text((576, 432), 'CUIDADO', neg, fuente('c', 84), anchor='mm'); D.polygon([(576, 480), (710, 706), (442, 706)], outline=neg, width=16, fill='#e3bd21')
    D.ellipse([540, 545, 574, 579], fill=neg); D.line([(560, 582), (592, 622), (640, 612)], fill=neg, width=20, joint='curve'); D.line([(592, 622), (560, 662)], fill=neg, width=18); D.line([(565, 590), (530, 622)], fill=neg, width=14); D.line([(575, 590), (616, 572)], fill=neg, width=14); D.line([(478, 684), (674, 684)], fill=neg, width=8)
    D.text((576, 768), 'PISO MOJADO', neg, fuente('c', 78), anchor='mm')
    # Extintor
    rot('extintor', 768, 384, 320, 448, roj, '', borde='#f1ece0'); D.rounded_rectangle([880, 480, 970, 700], 34, fill='#f1ece0'); D.rectangle([908, 446, 942, 486], fill='#f1ece0'); D.line([(890, 448), (986, 432)], fill='#f1ece0', width=14); D.arc([830, 440, 930, 640], 150, 285, fill='#f1ece0', width=12); D.text((928, 764), 'EXTINTOR', '#f1ece0', fuente('c', 72), anchor='mm')
    # Avisos sueltos
    rot('ruido', 1088, 384, 384, 224, '#1c4f86', 'USE PROTECTOR', sub='AUDITIVO EN HANGAR', tam=84); rot('camara', 1472, 384, 448, 224, '#e2dfd2', 'ZONA VIGILADA', tinta='#22282a', sub='CONSORCIO TALASA', borde='#22282a', tam=88)
    rot('mareas', 1088, 608, 448, 640, '#cfc8b2', ''); D.text((1312, 660), 'TABLA DE MAREAS', '#2a2c28', fuente('c', 58), anchor='mm'); D.text((1312, 706), 'Estación Bajamar', '#2a2c28', fuente('m', 34), anchor='mm')
    g = np.random.default_rng(5)
    for i in range(12):
        yy = 748+i*38; D.line([(1112, yy+19), (1512, yy+19)], fill='#8f897699', width=2); D.text((1120, yy), f'{i*2:02d}:{g.integers(0, 60):02d}', '#33352f', fuente('t', 30), anchor='lm'); D.text((1280, yy), f'{g.random()*1.6:.2f} m', '#33352f', fuente('t', 30), anchor='lm'); D.text((1420, yy), ['PLEA', 'BAJA'][i % 2], '#6d2a22' if i % 2 else '#33352f', fuente('t', 28), anchor='lm')
    rot('aviso', 1536, 608, 384, 512, '#d8d2be', ''); D.rectangle([1536, 608, 1919, 700], fill='#22282a'); D.text((1728, 654), 'TURNO NOCHE', '#e7e2d2', fuente('c', 66), anchor='mm')
    for i, t in enumerate(['Ronda cada 6 minutos.', 'Puertas con seguro.', 'Reporte por canal 4.', 'No operar NEREA', 'sin autorización.', '', 'J. de guardia: O. Rivas']): D.text((1560, 736+i*50), t, '#2a2c28', fuente('m', 38), anchor='lm')
    # Estarcidos sobre muro y piso
    rot('nivel', 0, 832, 1024, 224, None, 'PASILLO SUR', tinta='#1d2a2a', f='s', tam=190, estar=True)
    rot('sector', 0, 1056, 512, 416, None, 'B2', tinta='#1d2a2a', f='s', tam=420, estar=True)
    rot('bajamar', 0, 1472, 1408, 240, None, 'ESTACIÓN BAJAMAR', tinta='#1d2a2a', f='s', tam=200, estar=True)
    rot('flecha', 512, 1056, 512, 208, None, '', estar=True); D.polygon([(530, 1130), (820, 1130), (820, 1072), (1008, 1160), (820, 1248), (820, 1190), (530, 1190)], fill='#b98f2a')
    rot('noobstruir', 512, 1264, 576, 208, None, 'NO OBSTRUIR', tinta='#b98f2a', f='s', tam=130, estar=True)
    rot('talasa', 1408, 1248, 640, 224, None, 'TALASA', tinta='#d8d6cc', f='s', tam=210, estar=True); rot('carga', 1408, 1472, 512, 240, None, 'BALIZA N.º 7', tinta='#d8d6cc', f='s', tam=120, sub='MANIPULAR CON CUIDADO', estar=True)
    # Logotipo de Talasa: tres olas dentro de un hexágono
    rot('logo', 0, 1712, 336, 336, None, '', estar=False); c = (168, 1880); D.polygon([(c[0]+150*np.cos(a), c[1]+150*np.sin(a)) for a in np.arange(6)*np.pi/3+np.pi/6], fill='#17313d', outline='#c9d2d4', width=12)
    for i in range(3): D.line([(c[0]-92+k*4, c[1]-44+i*46+16*np.sin(k*4/184*np.pi*3+i)) for k in range(47)], fill='#c9d2d4', width=15, joint='curve')
    for i, (n, t) in enumerate([('p01', 'P-01'), ('p02', 'P-02'), ('p03', 'P-03'), ('p04', 'P-04'), ('p05', 'P-05')]): rot(n, 336+i*224, 1712, 224, 112, None, t, tinta='#d8d6cc', f='s', tam=84, estar=True)
    rot('placa', 336, 1824, 448, 160, '#8f9698', 'TABLERO TD-3', tinta='#1d2224', sub='220 V · 60 Hz', borde='#4b5254'); rot('valvula', 784, 1824, 448, 160, '#b0281f', 'AGUA CONTRA INCENDIO', tam=60, sub='NO CERRAR'); rot('tubo', 1232, 1824, 448, 128, '#2f6d4f', 'AGUA SALADA', tam=66); D.polygon([(1612, 1864), (1612, 1912), (1652, 1888)], fill='#f2f1ea')
    # Interior de la guardia visto por vidrio armado: persiana, lámpara y siluetas desenfocadas
    from PIL import ImageFilter
    v = Image.new('RGB', (320, 320), '#6b5a3c'); d = ImageDraw.Draw(v); d.rectangle([0, 210, 320, 320], fill='#2a241a'); d.ellipse([170, 20, 300, 120], fill='#fff2c4'); d.rectangle([20, 60, 120, 230], fill='#3a3324'); d.rectangle([40, 80, 100, 150], fill='#8fb0a8'); d.rectangle([140, 150, 250, 230], fill='#1f1b14')
    v = v.filter(ImageFilter.GaussianBlur(17)); d = ImageDraw.Draw(v)
    for i in range(0, 321, 32): d.line([(i, 0), (i, 320)], fill='#3b3426', width=2); d.line([(0, i), (320, i)], fill='#3b3426', width=2)
    im.paste(v, (1700, 1712)); R['visor'] = [1702/N, 1-2030/N, 2018/N, 1-1714/N]
    a = np.asarray(im).astype(np.float32)/255; col, alfa = lin(a[..., :3]), a[..., 3]; e = np.asarray(est).astype(np.float32)/255
    f, g2, l = ruido(N, N, 14, 91, 1.05), ruido(N, N, 260, 92, 1.6), ruido(N, N, 90, 93, 1.3)
    grano = g2*.62+f*.38; gasto = pasa(grano, .575, .63)
    # Ninguna letra pierde más de la quinta parte: donde el desgaste se ensaña, el umbral sube solo para esa pieza y el rótulo se sigue leyendo
    npz, pz, est_, _ = cv2.connectedComponentsWithStats(((alfa > .5) & (e > .5)).astype(np.uint8), connectivity=8)
    for i in range(1, npz):
        x0, y0, w0, h0 = est_[i, :4]; c = np.s_[y0:y0+h0, x0:x0+w0]; m = cv2.dilate((pz[c] == i).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        if gasto[c][m].mean() > .20: q = np.quantile(grano[c][m], .83); gasto[c][m] = pasa(grano[c][m], q-.012, q+.043)
    gasto[1240:1480, 500:1100] *= .45; alfa = alfa*np.where(e > .5, (1-gasto)*(.80+.2*l), 1)
    # Los rótulos rígidos se ensucian: velo, bordes oxidados y escurridos
    suc = (ruido(N, N, 420, 94, 1.7)*.5+ruido(N, N, 200, 95, 1.3, ex=1.8, ey=.2)*.5); sal = pasa(ruido(N, N, 60, 96, 1.2), .74, .80); sal[1712:2032, 1700:2020] = 0; suc[1712:2032, 1700:2020] = 0
    col = np.where((e > .5)[..., None], col, mezcla(col*(1-pasa(suc, .45, .75)[..., None]*np.array([.38, .42, .5], np.float32)), hexa('5b3a24')*np.ones_like(col), sal*.75))
    # Bajo los estarcidos se extiende el color para que los mips no se oscurezcan
    k = alfa > .02; b = borra(np.where(k[..., None], col, 0).astype(np.float32), 9); w = borra(k.astype(np.float32), 9); col = np.where(k[..., None], col, b/np.maximum(w, 1e-3)[..., None])
    guarda('letreros_color', np.dstack([col, alfa]).astype(np.float32), True); json.dump(R, open(f'{SAL}/letreros.json', 'w'))

def detalle():
    """Microrrelieve repetible para ver de cerca: normales en RG, variación de color en B y de rugosidad en A, todo centrado en 0,5."""
    N = 512; c = luma(lee('ph/texturas/concrete_wall_006/Diffuse.jpg', 2048, True)); n = lee('ph/texturas/concrete_wall_006/nor_gl.png', 2048)[..., :3]*2-1
    def periodica(m):                                  # funde el borde con una copia desplazada para que repita sin costura
        a = m[200:200+N, 300:300+N]; b = m[200+N//2:200+N//2+N, 300+N//2+400:300+N//2+N+400]; x = np.minimum(np.arange(N), np.arange(N)[::-1])/(N*.18); t = np.clip(np.minimum(x[None], x[:, None]), 0, 1); t = (t*t*(3-2*t))
        b = np.roll(b, (N//2, N//2), (0, 1)); return a*(t[..., None] if a.ndim == 3 else t)+b*(1-(t[..., None] if a.ndim == 3 else t))
    alto = lambda m, s: m-borra(m, s)
    h = alto(periodica(c), 14); h /= h.std(); g = ruido(N, N, 5, 71, .9)-.5; h = h*.8+g/g.std()*.55; nn = normal_de(h, 1.1)[..., :2]*.55+alto(periodica(n[..., :2]), 14)*.9
    o = np.dstack([np.clip(nn*.5+.5, 0, 1), np.clip(h*.075+.5, 0, 1), np.clip(-h*.07+.5, 0, 1)]); cv2.imwrite(f'{SAL}/detalle.png', (o[..., [2, 1, 0, 3]]*255+.5).astype(np.uint8)); print('detalle', o.std((0, 1)))

if __name__ == '__main__':
    for a in sys.argv[1:]: globals()[a]()
