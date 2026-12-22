"""Ícono de la app a partir de una captura del guardia hecha con el propio juego: python3 icono.py captura.png"""
import sys, cv2, numpy as np
a = cv2.imread(sys.argv[1]); L = 620; x, y = 868-L//2, 340-L//2; c = a[y:y+L, x:x+L]
m = np.zeros((L, L), np.uint8); m[196:332, 0:46] = 255; c = cv2.inpaint(c, m, 5, cv2.INPAINT_TELEA)      # borra el letrero cortado del borde
yy, xx = np.mgrid[0:L, 0:L].astype(np.float32)/L; g = lambda cx, cy, r: np.exp(-((xx-cx)**2+(yy-cy)**2)/(2*r*r))[..., None]
c = c.astype(np.float32)/255*(1.22+1.5*g(.62, .47, .10)+.55*g(.50, .30, .17))                              # abre la cara y el casco para que se lean en chico
c = np.clip(c, 0, 1)**(1/1.38); l = c.mean(2, keepdims=True); c = np.clip(l+(c-l)*1.25, 0, 1)*(1-.35*np.clip(np.hypot(xx-.5, yy-.5)-.42, 0, 1)[..., None])
for n in (512, 192, 180):
    cv2.imwrite(f'../public/icono-{n}.png', (cv2.resize(c, (n, n), interpolation=cv2.INTER_AREA)*255+.5).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])
