"""blender -b -P objetos_malla.py : simplifica los objetos de Poly Haven y los guarda en coordenadas del juego (y arriba)."""
import bpy, os, sys, json, numpy as np
F = os.environ.get('GARUA_FUENTES', '/opt/arte'); SAL = f'{F}/mallas'; os.makedirs(SAL, exist_ok=True)
# objeto: (carpeta, nombres de malla por prefijo, proporción que se conserva)
L = {'caja': ('old_military_crate', ['old_military_crate_a', 'old_military_crate_lid_a', 'old_military_crate_loop_a', 'old_military_crate_latch_a'], .20),
     'caja_abierta': ('old_military_crate', ['old_military_crate_b', 'old_military_crate_lid_b', 'old_military_crate_loop_b', 'old_military_crate_latch_b', 'old_military_crate_cloth_b'], .22),
     'camara': ('security_camera_02', ['security_camera_02'], .22), 'tablero': ('power_box_01', ['power_box_01'], .16), 'gabinete': ('utility_box_01', ['utility_box_01'], .5),
     'farol': ('industrial_wall_lamp', ['industrial_wall_lamp'], .42), 'barril': ('barrel_03', ['barrel_03'], .7), 'jaba': ('plastic_crate_02', ['plastic_crate_02'], .40),
     'salvavidas': ('lifebuoy', ['lifebuoy'], .20), 'extintor': ('korean_fire_extinguisher_01', ['korean_fire_extinguisher_01'], .30), 'aviso': ('WetFloorSign_01', ['WetFloorSign_01'], 1),
     'valvula': ('modular_industrial_pipes_01', ['modular_industrial_pipes_01_pipe08'], .45), 'tuboS': ('modular_industrial_pipes_01', ['modular_industrial_pipes_01_pipe04'], .8),
     'caja3': ('modular_electric_cables', ['cable_box_3way'], .5), 'caja4': ('modular_electric_cables', ['cable_box_4way'], .5), 'toma': ('modular_electric_cables', ['cable_box_double'], .5)}
for n, (carp, mallas, k) in L.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{F}/ph/modelos/{carp}/{carp}.gltf')
    obs = [o for o in bpy.data.objects if o.type == 'MESH']; elegidos = [o for o in obs if any(o.name == m or (carp not in ('old_military_crate', 'modular_electric_cables', 'modular_industrial_pipes_01') and o.name.startswith(m)) for m in mallas)]
    V, N, U, T, M = [], [], [], [], []; b = 0; mats = []
    for o in elegidos:
        o.data = o.data.copy(); bpy.context.view_layer.objects.active = o
        for q in obs: q.select_set(q is o)
        # Se quitan los vidrios y, en el extintor, la base con rótulo coreano y el papel
        quita = [i for i, m in enumerate(o.data.materials) if m and (m.name.endswith('glass') or m.name.endswith('paper'))]
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
        for p in o.data.polygons: p.select = p.material_index in quita and n != 'farol'
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
        if n == 'extintor':
            import bmesh
            bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); vis = set(); islas = []
            for v in bm.verts:
                if v in vis: continue
                pila = [v]; vis.add(v); isla = []
                while pila:
                    x = pila.pop(); isla.append(x)
                    for e in x.link_edges:
                        y = e.other_vert(x)
                        if y not in vis: vis.add(y); pila.append(y)
                islas.append(isla)
            # La base con rótulo coreano está formada por las islas que terminan por debajo de 13 cm
            bmesh.ops.delete(bm, geom=[v for i in islas if max(v.co.z for v in i) < .13 for v in i], context='VERTS'); bm.to_mesh(o.data)
            bm.free()
        if k < 1:
            d = o.modifiers.new('d', 'DECIMATE'); d.ratio = k; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
        t = o.modifiers.new('t', 'TRIANGULATE'); t.keep_custom_normals = True; bpy.ops.object.modifier_apply(modifier='t')
        me = o.data; W = np.array(o.matrix_world); nl = len(me.loops)
        co = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)@W[:3, :3].T+W[:3, 3]; vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi)
        no = np.array([tuple(x.vector) for x in me.corner_normals])@np.linalg.inv(W[:3, :3]); no /= np.linalg.norm(no, axis=1, keepdims=True)
        uv = np.empty(nl*2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); mi = np.empty(len(me.polygons), int); me.polygons.foreach_get('material_index', mi)
        V.append(co[vi]); N.append(no); U.append(uv); T.append(np.arange(nl).reshape(-1, 3)+b); b += nl
        for m in o.data.materials: mats.append(m.name)
        M.append(mi+len(mats)-len(o.data.materials))
    V, N, U, T, M = map(np.concatenate, (V, N, U, T, M)); g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); V, N = g(V), g(N)
    np.savez(f'{SAL}/{n}.npz', V=V, N=N, U=U, T=T, M=M, mats=np.array(mats)); print('OBJ', n, len(T), 'tri', V.min(0).round(3), V.max(0).round(3), mats)
