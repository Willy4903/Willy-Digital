"""Descarga recursos CC0 de Poly Haven a la carpeta actual (/opt/arte/ph). Anota los autores en autores.json. Uso: cd /opt/arte/ph && python3 .../polyhaven.py"""
import json,urllib.request,os,concurrent.futures as cf
H={'User-Agent':'asset-fetch/1.0'}
def pide(u):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90).read()
        except Exception as e: err=e
    raise err
g=lambda u: json.loads(pide(u))
def baja(t):
    u,p=t
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True)
    try: open(p,'wb').write(pide(u))
    except Exception as e: print('ERROR',u,e)
D=lambda r,s: dict.fromkeys(s.split(),r)
modelos={**D('2k','mounted_fluorescent_lights industrial_wall_lamp modular_industrial_pipes_01 security_camera_02 lifebuoy old_military_crate rollershutter_door power_box_01 korean_fire_extinguisher_01 WetFloorSign_01 modular_electric_cables barrel_03 plastic_crate_02 utility_box_01'), **D('4k','garden_gloves_01'),
 # fase 3: interiores
 **D('2k','metal_office_desk worn_metal_rack cardboard_box_01 television_02 classic_laptop vintage_radio_transceiver drill_press_01 metal_tool_chest ocean_buoy'),
 **D('1k','plastic_monobloc_chair_01 metal_stool_02 Television_01 wall_clock metal_trash_can desk_lamp_arm_01 binder_notebook fire_alarm industrial_microscope bench_vice_01 tool_cart hanging_industrial_lamp painted_wooden_bench metal_toolbox ammo_box'),
 # fase 3: hangar y muelle
 **D('2k','overhead_crane concrete_road_barrier portable_generator flood_lights wooden_crate_01 wooden_military_crate utility_box_02'),
 **D('1k','old_tyre hand_truck metal_jerrycan_green propane_tank industrial_pastic_container security_light portable_welding_cart ladder_sectioned_01')}
texturas={**D('4k','peeling_painted_wall garage_floor concrete_floor_worn_001'), **D('2k','painted_plaster_wall hangar_concrete_floor wood_textured_concrete concrete_wall_006 concrete_layers_02 green_metal_rust blue_metal_plate rusty_metal_04 metal_plate_02 damaged_plaster'),
 **D('2k','container_side factory_wall weathered_planks concrete_floor_02 cracked_concrete floor_tiles_06 large_floor_tiles_02 long_white_tiles metal_plate')}
hdris={'kloppenheim_07_puresky':'2k'}
aut=json.load(open('autores.json')) if os.path.exists('autores.json') else {}
def lista(x):
    a,r,c=x; f=g(f'https://api.polyhaven.com/files/{a}'); T=[]; q=aut.get(a) or list(g(f'https://api.polyhaven.com/info/{a}')['authors'])
    if c=='m': f=f['gltf'][r]['gltf']; T=[(f['url'],f'modelos/{a}/{a}.gltf')]+[(v['url'],f'modelos/{a}/{n}') for n,v in f['include'].items()]
    elif c=='h': T=[(f['hdri'][r]['hdr']['url'],f'hdri/{a}.hdr')]
    else:
        for k,d in (('Diffuse','jpg'),('nor_gl','png'),('Rough','jpg'),('AO','jpg'),('Displacement','png')):
            if k in f and r in f[k]: z=f[k][r]; e=d if d in z else list(z)[0]; T.append((z[e]['url'],f'texturas/{a}/{k}.{e}'))
            else: print('falta',a,k)
    return a,q,T
if __name__=='__main__':
    T=[]
    with cf.ThreadPoolExecutor(8) as ex:
        for a,q,t in ex.map(lista,[(a,r,'m') for a,r in modelos.items()]+[(a,r,'t') for a,r in texturas.items()]+[(a,r,'h') for a,r in hdris.items()]): aut[a]=q; T+=t
        json.dump(aut,open('autores.json','w'),indent=1); list(ex.map(baja,T))
    print(len(T),'archivos')
