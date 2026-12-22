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
# ---------- Fase 3: enseres (interiores) y equipos (hangar y muelle) ----------
def reparte(filas):
    """filas = [(alto, [(textura, lado), ...])]: coloca los cuadros de izquierda a derecha; los de 256 se apilan de a dos."""
    S = {}; y = 0
    for alto, l in filas:
        x = 0; pend = None
        for n, k in l:
            if k == alto: S[n] = (x, y, k); x += k
            elif pend is None: S[n] = (x, y, k); pend = (x, y+k); x += k
            else: S[n] = (*pend, k); pend = None
        y += alto
    return S, y
ENSERES = reparte([(1024, [('metal_office_desk', 1024), ('worn_metal_rack', 1024)]), (1024, [('ocean_buoy', 1024)]), (512, [('metal_tool_chest', 512), ('drill_press_01', 512), ('tool_cart', 512), ('painted_wooden_bench', 512)]),
  (512, [(n, 256) for n in 'plastic_monobloc_chair_01 metal_stool_02 wall_clock metal_trash_can desk_lamp_arm_01 binder_notebook fire_alarm industrial_microscope bench_vice_01 hanging_industrial_lamp metal_toolbox ammo_box vintage_radio_transceiver_accessories'.split()])])
ENSERES[0].update(cardboard_box_01=(1024, 1024, 512), television_02=(1536, 1024, 512), classic_laptop=(1024, 1536, 512), vintage_radio_transceiver=(1536, 1536, 512))
EQUIPOS = reparte([(1024, [('overhead_crane', 1024), ('overhead_crane_trim', 1024)]), (1024, [('ocean_buoy', 1024), ('concrete_road_barrier', 1024)]), (512, [('portable_generator', 512), ('flood_lights', 512), ('wooden_crate_01', 512), ('wooden_military_crate', 512)]),
  (512, [('utility_box_02', 512), ('portable_welding_cart', 512)]+[(n, 256) for n in 'old_tyre hand_truck metal_jerrycan_green propane_tank industrial_pastic_container security_light ladder_sectioned_01 fire_alarm'.split()])])
OTRA = {'vintage_radio_transceiver_accessories': 'vintage_radio_transceiver', 'overhead_crane_trim': 'overhead_crane'}; ALIAS = {'ocean_buoy': ['buoy']}
def arregla(a, c):
    T = lambda t, tinta, w=600, h=160, tam=120, f='c': texto(w, h, [(t, h/2, tam, f)], tinta)
    if a == 'fire_alarm':
        tapa(c, (3, 8, 82, 48), (165, 26, 46, 80), (430, 108, 32, 134), (462, 132, 42, 126)); pega(c, T('ALARMA', '#f4f1e6'), 6, 14, 76, 34, 2); pega(c, T('JALAR', '#a3201c', 520, 170, 150), 432, 118, 28, 116, 3)
    elif a == 'classic_laptop': tapa(c, (246, 260, 32, 24), (308, 420, 22, 36), (20, 216, 156, 78))
    elif a == 'metal_tool_chest': tapa(c, (150, 176, 18, 62))
    elif a == 'wall_clock': tapa(c, (136, 332, 34, 30)); pega(c, T('TALASA', '#3a3f42', 520, 150, 110), 134, 338, 38, 11)
    elif a == 'ammo_box': tapa(c, (34, 276, 56, 218)); pega(c, T('TALASA  9 mm', '#a59a3c', 900, 150, 120), 48, 296, 30, 180, 1, .8)
    elif a == 'propane_tank': tapa(c, (150, 274, 72, 56), (236, 286, 22, 42))
    elif a == 'utility_box_02': tapa(c, (226, 376, 40, 42), (212, 506, 22, 44)); pega(c, rotulo('alta'), 228, 378, 34, 40, 1)
    elif a == 'industrial_pastic_container': c[:] = np.clip((c.astype(np.float32)*.52+c.astype(np.float32).mean(2, keepdims=True)*.48)*np.float32([.80, .92, .78]), 0, 255).astype(np.uint8)      # azul de uso, no de fábrica
    elif a == 'wooden_military_crate': tapa(c, (282, 388, 22, 140), (0, 378, 14, 150))
def atlas(n, sitio, AL):
    AN = 2048; C = np.zeros((AL, AN, 3), np.uint8); Nn = np.full((AL, AN, 3), (255, 128, 128), np.uint8); O = np.zeros((AL, AN, 3), np.uint8)
    for a, (x, y, s) in sitio.items():
        d = f'{FUENTE}/ph/modelos/{OTRA.get(a, a)}/textures/{a}_'; r = '2k' if os.path.exists(f'{d}diff_2k.jpg') else '1k'; m = {k: cv2.imread(f'{d}{k}_{r}.jpg') for k in ('diff', 'nor_gl', 'arm')}; arregla(a, m['diff']); i = lambda t: cv2.resize(t, (s, s), interpolation=cv2.INTER_AREA)
        C[y:y+s, x:x+s] = i(m['diff']); Nn[y:y+s, x:x+s] = i(m['nor_gl']); O[y:y+s, x:x+s] = i(m['arm'])
    for k, m in (('color', C), ('normal', Nn), ('orm', cv2.resize(O, (AN//2, AL//2), interpolation=cv2.INTER_AREA))): cv2.imwrite(f'{SAL}/{n}_{k}.png', m, [cv2.IMWRITE_PNG_COMPRESSION, 1])
    U = {k: [x/AN, 1-(y+s)/AL, s/AN, s/AL] for k, (x, y, s) in sitio.items()}; U.update({b: U[a] for a, l in ALIAS.items() if a in U for b in l}); json.dump(U, open(f'{SAL}/{n}.json', 'w')); print(n, AN, AL)
def enseres(): atlas('enseres', *ENSERES)
def equipos(): atlas('equipos', *EQUIPOS)
if __name__ == '__main__':
    for a in sys.argv[1:] or ['main']: globals()[a]()
