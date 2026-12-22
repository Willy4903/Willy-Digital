"""Franjas pintadas a medida: muro de 6 × 3 m y piso de 5,4 × 2,7 m, ambas de 4096 × 2048 y continuas en horizontal."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *
W, H = 4096, 2048

def pared():
    ppm = W/6; t = round(1.9*ppm); P = 'ph/texturas/peeling_painted_wall/'
    c, n, r, ao, d = lee(P+'Diffuse.jpg', t, True), n_lee(P+'nor_gl.png', t, 1.25), gris(lee(P+'Rough.jpg', t)), gris(lee(P+'AO.jpg', t)), gris(lee(P+'Displacement.png', t))
    # Tres copias desplazadas, unidas por máscaras irregulares: la muestra de 1,8 m deja de reconocerse
    m1, m2 = pasa(ruido(H, W, 700, 1), .49, .51), pasa(ruido(H, W, 620, 2), .52, .54)
    def u(m, s=1.):
        a, b, e = mosaico(m, H, W, 0, 200), mosaico(m, H, W, 610, 830, True), mosaico(m, H, W, 990, 470)
        if s < 0: b = b*np.array([-1, 1, 1], np.float32)
        return mezcla(mezcla(a, b, m1), e, m2)
    c, n, r, ao, d = u(c), u(n, -1), u(r), u(ao), u(d)
    y = (H-1-np.arange(H, dtype=np.float32))[:, None]/ppm*np.ones((1, W), np.float32)   # altura en metros
    rojo = c[..., 0]/np.maximum(c[..., 1], 1e-3); p0 = pasa(rojo, 1.45, 1.75)
    # Descascarado propio, en escamas: sobre todo al pie, por la humedad, y bajo el techo, por las filtraciones
    fino = ruido(H, W, 26, 4, 1.2); g = ruido(H, W, 520, 3, 2.1)
    campo = (g-.5)*1.25+.62*np.exp(-y/.13)+.40*np.exp(-(3-y)/.10)-.02
    v1, b1 = escamas(H, W, 95, 40, campo); v2, b2 = escamas(H, W, 34, 41, campo)
    p1 = 1-np.maximum(pasa(v1+b1*.05+(fino-.5)*.05, .335, .345), pasa(v2+(fino-.5)*.04, .375, .385))
    grieta = pasa(b1, .030, .012)*pasa(ruido(H, W, 460, 42), .52, .60)*p1      # grietas que siguen a las escamas
    p = p0*p1*(1-grieta*.8)
    capa = np.clip(borra(1-p1, 4)*2.0, 0, 1)*p*pasa(ruido(H, W, 110, 43), .42, .55)     # pintura antigua que asoma en el borde
    base = lee('ph/texturas/concrete_layers_02/Diffuse.jpg', round(2*ppm), True); base = mosaico(base, H, W, 300, 100)
    cem = luma(base)[..., None]*np.array([1.08, 1., .88], np.float32)*1.05*(0.75+.5*ruido(H, W, 90, 5)[..., None])
    det = luma(c); det = det/borra(det, 60); det = np.clip(1+(det-1)*.8, .55, 1.3)
    brocha = ruido(H, W, 60, 6, 1.1, ex=.12, ey=1.6)-.5; nube = ruido(H, W, 900, 7)-.5
    limite = 1.36+.004*np.sin(np.arange(W)/W*np.pi*2*7)[None]+(ruido(H, W, 120, 8)-.5)*.012
    crema, verde, franja = hexa('c3bda4'), hexa('44645f'), hexa('263a39')
    e = np.ones((H, W, 1), np.float32)
    k = np.where((y > limite+.045)[..., None], crema*e, np.where((y > limite)[..., None], franja*e, verde*e))
    k = k*(det*(1+brocha*.10+nube*.22))[..., None]
    amar = pasa(ruido(H, W, 800, 9, 2.2), .45, 1.)*(y > 1.4); k = k*(1-amar[..., None]*np.array([.05, .10, .24], np.float32))   # crema amarillento por zonas
    vieja = np.where((y > 1.36)[..., None], hexa('8fa294')*e, hexa('9c9a83')*e)*det[..., None]
    k = mezcla(k, vieja, pasa(capa, .25, .6)*.85)
    col = mezcla(cem, k, p)
    # Suciedad: zócalo, chorreaduras y roces a la altura de los carros
    ch = 1-gris(lee('acg/Leaking003/Leaking003_2K-JPG_Opacity.jpg')); ch = cv2.resize(ch, (W//2, H))
    ch = np.hstack([ch, ch[:, ::-1]]); ch = (1-ch)*pasa(ruido(H, W, 420, 10), .46, .62)
    mugre = np.clip(.95*np.exp(-y/.13)+.32*np.exp(-y/.55)+.30*np.exp(-(3-y)/.18), 0, 1)*(.35+1.1*ruido(H, W, 120, 11))
    roce = pasa(ruido(H, W, 220, 12, 1.35, ex=2.6, ey=.10), .66, .76)*pasa(ruido(H, W, 500, 44), .48, .62)*np.exp(-((y-.66)/.22)**2)
    mano = pasa(ruido(H, W, 260, 13), .5, .8)*np.exp(-((y-1.15)/.3)**2)*.35
    s = np.clip(mugre*.75+ch*.42+roce*.62+mano*.5, 0, .92)
    col = col*(1-s[..., None]*(1-np.array([.24, .21, .17], np.float32)))
    # Óxido fino bajo la franja de grietas
    ox = pasa(ruido(H, W, 45, 14, 1.4, ex=1.8, ey=.22), .70, .84)*pasa(ruido(H, W, 500, 15), .55, .7)
    col = mezcla(col, hexa('5b3a22')*e, ox*.45)
    alt = p*.55+borra(p0, 1.2)*.25+d*.35
    n = n_suma(n, normal_de(borra(p1*.6, .9), 3.2)); n = n_suma(n, normal_de(brocha, 1.1)); 
    brillo = np.where(y > limite, .56, .36)+(ruido(H, W, 200, 16)-.5)*.16+(1-det)*.4
    rug = np.clip(mezcla(np.full((H, W), .93, np.float32), brillo.astype(np.float32), p)+s*.42+(r-r.mean())*.5, .22, 1)
    guarda('pared_color', col, True); guarda_n('pared_normal', n)
    guarda('pared_orm', cv2.resize(np.dstack([ao*(1-.25*(1-p)), rug, alt]).astype(np.float32), (W//2, H//2), interpolation=cv2.INTER_AREA))

def piso():
    ppm = W/5.4; t = round(1.9*ppm); G = 'ph/texturas/garage_floor/'; C = 'ph/texturas/concrete_floor_worn_001/'
    c, n, r, d = lee(G+'Diffuse.jpg', t, True), n_lee(G+'nor_gl.png', t, 1.15), gris(lee(G+'Rough.jpg', t)), gris(lee(G+'Displacement.png', t))
    m1, m2 = pasa(ruido(H, W, 600, 21), .48, .52), pasa(ruido(H, W, 700, 22), .53, .57)
    def u(m, s=1.):
        a, b, e = mosaico(m, H, W, 130, 0), mosaico(m, H, W, 800, 600, True), mosaico(m, H, W, 420, 1010)
        if s < 0: b = b*np.array([-1, 1, 1], np.float32)
        return mezcla(mezcla(a, b, m1), e, m2)
    c, n, r, d = u(c), u(n, -1), u(r), u(d)
    t2 = round(3*ppm); n2 = mosaico(n_lee(C+'nor_gl.png', t2, .9), H, W, 77, 55); c2 = luma(mosaico(lee(C+'Diffuse.jpg', t2, True), H, W, 77, 55))
    z = np.arange(H, dtype=np.float32)[:, None]/ppm*np.ones((1, W), np.float32)    # 0 = muro norte, 2,7 = muro sur
    L = luma(c)[..., None]; cem = (L*.7+c*.3)*np.array([.88, .97, 1.04], np.float32)*.78
    # Pintura epóxica gris verdosa: se gasta siguiendo el relieve de la muestra, sobre todo en el paso central
    g, f = ruido(H, W, 620, 23, 2.0), ruido(H, W, 24, 24, 1.1)
    paso = np.exp(-((z-1.28)/.42)**2); l0 = luma(c); det = np.clip(l0/borra(l0, 50), .5, 1.5)
    ep = pasa((g-.5)*.9+(det-1)*.55+(f-.5)*.22+.10-.20*paso+.05*np.abs(z-1.35), -.05, .05)
    k = hexa('5a6460')*(.66+.34*det[..., None])*np.clip(c2/c2.mean(), .6, 1.3)[..., None]
    col = mezcla(cem, k*np.ones_like(cem), ep*.80)
    # Líneas amarillas de tránsito, casi borradas
    amarillo = np.zeros((H, W), np.float32)
    for z0 in (.36, 2.02): amarillo += pasa(np.abs(z-z0-.04+(ruido(H, W, 300, 33)-.5)*.01), .042, .038)
    ya = amarillo*pasa((ruido(H, W, 300, 25, 1.9)-.5)+(det-1)*.8+(f-.5)*.45, -.03, .05)*ep
    col = mezcla(col, hexa('a3812f')*(.55+.45*det[..., None]), np.clip(ya, 0, 1)*.8)
    # Manchas suaves, sales, suciedad contra los muros y rodadas a lo largo
    ac = pasa(ruido(H, W, 420, 26, 2.3)+(det-1)*.12, .60, .92); col = col*(1-ac[..., None]*.30)
    sal = pasa(ruido(H, W, 60, 27, 1.35), .66, .84)*pasa(ruido(H, W, 700, 28, 2.1), .55, .75); col = mezcla(col, hexa('a8a79f')*np.ones_like(col), sal*.28)
    borde = np.clip(np.exp(-z/.10)+np.exp(-(2.7-z)/.10), 0, 1)*(.4+ruido(H, W, 80, 29)); col = col*(1-np.clip(borde, 0, 1)[..., None]*np.array([.62, .66, .72], np.float32))
    ruta = pasa(ruido(H, W, 260, 30, 1.5, ex=3.2, ey=.09), .56, .78)*np.exp(-((z-1.3)/.7)**2); col = col*(1-ruta[..., None]*.26)
    raya = pasa(ruido(H, W, 420, 34, 1.2, ex=5, ey=.05), .72, .80)*np.exp(-((z-1.3)/.8)**2); col = mezcla(col, hexa('8b8c88')*np.ones_like(col), raya*.25)
    n = n_suma(n, n2*np.array([1, 1, 1], np.float32)); n = n_suma(n, normal_de(borra(ep*.5+ya*.35, .8), 1.6))
    # Altura para los charcos: gran escala + desgaste + detalle fino
    alt = np.clip(.5+(ruido(H, W, 520, 31, 2.1)-.5)*1.05+(d-d.mean())*.55+ep*.04-.05*paso, 0, 1)
    rug = np.clip(.80+(r-r.mean())*.55-ep*.26-ac*.22+sal*.1+(f-.5)*.10-ruta*.08, .28, 1)
    guarda('piso_color', col, True); guarda_n('piso_normal', n)
    guarda('piso_orm', cv2.resize(np.dstack([1-.35*(1-det), rug, alt]).astype(np.float32), (W//2, H//2), interpolation=cv2.INTER_AREA))

if __name__ == '__main__':
    for a in sys.argv[1:] or ['pared', 'piso']: globals()[a]()
