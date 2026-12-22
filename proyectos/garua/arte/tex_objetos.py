"""Reúne los objetos de Poly Haven en un solo atlas de 2048 × 3584 y sustituye marcas y rótulos extranjeros."""
import sys, json; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from comun import *
from tex_varios import fuente
from PIL import Image, ImageDraw
AN, AL = 2048, 3584
SITIO = {'modular_industrial_pipes_01_group01': (0, 0, 1024), 'modular_industrial_pipes_01_group02': (1024, 0, 1024), 'old_military_crate': (0, 1024, 1024), 'utility_box_01': (1024, 1024, 1024),
  'power_box_01': (0, 2048, 1024), 'security_camera_02': (1024, 2048, 512), 'industrial_wall_lamp': (1536, 2048, 512), 'barrel_03': (1024, 2560, 512), 'plastic_crate_02': (1536, 2560, 512),
  'lifebuoy': (0, 3072, 512), 'korean_fire_extinguisher_01_body': (512, 3072, 512), 'WetFloorSign_01': (1024, 3072, 512), 'modular_electric_cables_boxes': (1536, 3072, 512)}
CARPETA = {'modular_industrial_pipes_01_group01': 'modular_industrial_pipes_01', 'modular_industrial_pipes_01_group02': 'modular_industrial_pipes_01', 'korean_fire_extinguisher_01_body': 'korean_fire_extinguisher_01', 'modular_electric_cables_boxes': 'modular_electric_cables'}

def rotulo(n):
    R = json.load(open(f'{SAL}/letreros.json'))[n]; L = cv2.imread(f'{SAL}/letreros_color.png', -1); H, W = L.shape[:2]
    return L[round((1-R[3])*H):round((1-R[1])*H), round(R[0]*W):round(R[2]*W)]
def pega(m, r, x, y, w, h, giro=0, alfa=1.):
    """Coordenadas en unidades de 560 px, como en la hoja de revisión."""
    k = m.shape[0]/560; r = np.rot90(r, giro); x, y, w, h = [round(v*k) for v in (x, y, w, h)]; r = cv2.resize(r, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32); a = r[..., 3:]/255*alfa
    m[y:y+h, x:x+w] = (m[y:y+h, x:x+w]*(1-a)+r[..., :3]*a).astype(np.uint8)
def tapa(m, *cajas):
    k = m.shape[0]/560; z = np.zeros(m.shape[:2], np.uint8)
    for x, y, w, h in cajas: z[round(y*k):round((y+h)*k), round(x*k):round((x+w)*k)] = 255
    s = cv2.resize(m, (560, 560), interpolation=cv2.INTER_AREA); t = cv2.inpaint(s, cv2.resize(z, (560, 560)), 4, cv2.INPAINT_TELEA); t = cv2.resize(t, m.shape[1::-1], interpolation=cv2.INTER_CUBIC).astype(np.float32)
    g = np.random.default_rng(3).normal(0, 5, m.shape[:2])[..., None]; q = cv2.GaussianBlur(z, (0, 0), 3).astype(np.float32)[..., None]/255
    m[:] = np.clip(m*(1-q)+(t+g)*q, 0, 255).astype(np.uint8)
def texto(w, h, lineas, tinta, fondo=None):
    im = Image.new('RGBA', (w, h), fondo or (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for t, y, tam, f in lineas: d.text((w/2, y), t, tinta, fuente(f, tam), anchor='mm')
    return np.asarray(im)[..., [2, 1, 0, 3]].copy()

def main():
    C = np.zeros((AL, AN, 3), np.uint8); Nn = np.full((AL, AN, 3), (255, 128, 128), np.uint8); O = np.zeros((AL, AN, 3), np.uint8)
    for a, (x, y, s) in SITIO.items():
        d = f"{FUENTE}/ph/modelos/{CARPETA.get(a, a)}/textures/{a}_"; m = {k: cv2.imread(f'{d}{k}_2k.jpg') for k in ('diff', 'nor_gl', 'arm')}; c = m['diff']
        if a == 'WetFloorSign_01':
            c[:] = (np.array([38, 172, 208])*(0.86+.28*ruido(2048, 2048, 500, 5)[..., None])).clip(0, 255).astype(np.uint8); r = rotulo('mojado'); pega(c, r, 22, 212, 98, 122, 2); pega(c, r, 90, 440, 122, 98, 1)
        elif a == 'utility_box_01': tapa(c, (150, 308, 32, 38), (388, 308, 32, 38), (209, 492, 44, 46)); pega(c, rotulo('alta'), 212, 486, 40, 53, 2); pega(c, rotulo('logo'), 420, 470, 60, 60, 2, .9)
        elif a == 'power_box_01': tapa(c, (274, 284, 72, 20), (232, 338, 46, 46), (46, 290, 48, 46))
        elif a == 'lifebuoy': tapa(c, (425, 88, 34, 50), (455, 120, 50, 90), (345, 385, 40, 40), (350, 405, 75, 100))
        elif a == 'korean_fire_extinguisher_01_body': pega(c, texto(780, 294, [('EXTINTOR PQS', 62, 96, 'c'), ('Clases A · B · C     6 kg', 150, 58, 'm'), ('Estación Bajamar · Recarga 03/2026', 226, 44, 'm')], '#1c2226', '#e6e2d6'), 107, 328, 130, 49)
        elif a == 'security_camera_02': tapa(c, (233, 118, 16, 14), (2, 340, 16, 16), (196, 342, 18, 16))
        elif a == 'old_military_crate': tapa(c, (453, 438, 22, 118)); pega(c, texto(900, 130, [('MANIPULAR CON CUIDADO', 65, 96, 'c')], '#8d927c'), 455, 440, 16, 114, 3, .85)
        i = lambda t: cv2.resize(t, (s, s), interpolation=cv2.INTER_AREA)
        C[y:y+s, x:x+s] = i(c); Nn[y:y+s, x:x+s] = i(m['nor_gl']); O[y:y+s, x:x+s] = i(m['arm'])
    for n, m in (('objetos_color', C), ('objetos_normal', Nn), ('objetos_orm', cv2.resize(O, (AN//2, AL//2), interpolation=cv2.INTER_AREA))): cv2.imwrite(f'{SAL}/{n}.png', m, [cv2.IMWRITE_PNG_COMPRESSION, 1])
    json.dump({k: [x/AN, 1-(y+s)/AL, s/AN, s/AL] for k, (x, y, s) in SITIO.items()}, open(f'{SAL}/objetos.json', 'w'))
if __name__ == '__main__': main()
