"""blender -b -P uv.py -- salida.npz pieza=peso ... : despliega y empaqueta varias piezas en un solo atlas. El peso da más o menos resolución."""
import bpy, sys, math, numpy as np
a = sys.argv[sys.argv.index('--')+1:]; sal, pz = a[0], [q.split('=') for q in a[1:]]; bpy.ops.wm.read_factory_settings(use_empty=True); O = []
for n, w in pz:
    d = open(f'/opt/arte/arma/{n}_lp.bin', 'rb').read(); nv, nt = np.frombuffer(d, np.uint32, 2); V = np.frombuffer(d, np.float32, nv*3, 8).reshape(-1, 3); N = np.frombuffer(d, np.float32, nv*3, 8+nv*12).reshape(-1, 3); F = np.frombuffer(d, np.uint32, nt*3, 8+nv*24).reshape(-1, 3)
    me = bpy.data.meshes.new(n); me.from_pydata((V*float(w)).tolist(), [], F.tolist()); me.uv_layers.new(name='u'); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); O.append((o, V, N, F))
for o, *_ in O: o.select_set(True)
bpy.context.view_layer.objects.active = O[0][0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(80 if 'mano' in pz[0][0] else 64), island_margin=0, area_weight=.4, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', shape_method='CONCAVE', margin_method='FRACTION', margin=.0016, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
R = {}
for (n, w), (o, V, N, F) in zip(pz, O):
    u = np.empty(len(o.data.loops)*2, np.float32); o.data.uv_layers['u'].data.foreach_get('uv', u); u = u.reshape(-1, 2); vi = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', vi)
    k = np.c_[vi, np.round(u*1e5).astype(np.int64)]; _, pr, iv = np.unique(k, axis=0, return_index=True, return_inverse=True); R[n+'|V'], R[n+'|N'], R[n+'|U'], R[n+'|F'] = V[vi[pr]], N[vi[pr]], u[pr], iv.reshape(-1, 3).astype(np.int32)
    e = np.abs(np.cross(*(np.moveaxis(u[iv.reshape(-1, 3)*0+np.arange(len(vi)).reshape(-1, 3)], 1, 0)[[1, 2]]-u[np.arange(len(vi)).reshape(-1, 3)[:, 0]]))).sum()/2; print('UV', n, 'verts', len(V), '→', len(pr), 'área', round(float(e), 3))
np.savez(sal, **R)
