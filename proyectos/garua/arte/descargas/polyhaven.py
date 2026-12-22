import json,urllib.request,os,sys,concurrent.futures as cf
H={'User-Agent':'asset-fetch/1.0'}
g=lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=40))
def baja(u,p):
    os.makedirs(os.path.dirname(p),exist_ok=True)
    if os.path.exists(p): return
    for _ in range(3):
        try:
            d=urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90).read(); open(p,'wb').write(d); return
        except Exception as e: err=e
    print('ERROR',u,err)
modelos={'mounted_fluorescent_lights':'2k','industrial_wall_lamp':'2k','modular_industrial_pipes_01':'2k','garden_gloves_01':'4k','security_camera_02':'2k','lifebuoy':'2k','old_military_crate':'2k','rollershutter_door':'2k','power_box_01':'2k','korean_fire_extinguisher_01':'2k','WetFloorSign_01':'2k','modular_electric_cables':'2k','barrel_03':'2k','plastic_crate_02':'2k','utility_box_01':'2k'}
texturas={'peeling_painted_wall':'4k','painted_plaster_wall':'2k','garage_floor':'4k','concrete_floor_worn_001':'4k','hangar_concrete_floor':'2k','wood_textured_concrete':'2k','concrete_wall_006':'2k','concrete_layers_02':'2k','green_metal_rust':'2k','blue_metal_plate':'2k','rusty_metal_04':'2k','metal_plate_02':'2k','damaged_plaster':'2k'}
T=[]; aut={}
for a,r in modelos.items():
    f=g(f'https://api.polyhaven.com/files/{a}')['gltf'][r]['gltf']; aut[a]=list(g(f'https://api.polyhaven.com/info/{a}')['authors'])
    T.append((f['url'],f'modelos/{a}/{a}.gltf')); T+=[(x['url'],f'modelos/{a}/{n}') for n,x in f['include'].items()]
for a,r in texturas.items():
    f=g(f'https://api.polyhaven.com/files/{a}'); aut[a]=list(g(f'https://api.polyhaven.com/info/{a}')['authors'])
    for k,d in (('Diffuse','jpg'),('nor_gl','png'),('Rough','jpg'),('AO','jpg'),('Displacement','png')):
        if k in f and r in f[k]: q=f[k][r]; e=d if d in q else list(q)[0]; T.append((q[e]['url'],f'texturas/{a}/{k}.{e}'))
        else: print('falta',a,k, list(f.keys())[:12])
json.dump(aut,open('autores.json','w'),indent=1)
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(lambda t:baja(*t),T))
print(len(T),'archivos')
