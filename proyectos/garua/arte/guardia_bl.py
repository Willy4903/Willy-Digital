"""blender -b -P guardia_bl.py -- salida.npz : lee el personaje y los clips de Microsoft Rocketbox (MIT) y guarda mallas, pesos y matrices."""
import bpy, sys, glob, os, numpy as np
R = os.environ.get('ROCKETBOX', '/home/user/microsoft/microsoft-rocketbox')+'/Assets/'; sal = sys.argv[sys.argv.index('--')+1]; O = {}
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=R+'Avatars/Professions/Police_Female_01/Export/Police_Female_01.fbx')
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); ob = next(o for o in bpy.data.objects if o.type == 'MESH'); me = ob.data; B = [b.name for b in arm.data.bones]; O['huesos'] = np.array(B); O['padre'] = np.array([B.index(b.parent.name) if b.parent else -1 for b in arm.data.bones]); O['bind'] = np.array([np.array(arm.matrix_world@b.matrix_local) for b in arm.data.bones])
M = np.array(ob.matrix_world); me.calc_loop_triangles(); nv = len(me.vertices); V = np.empty(nv*3); me.vertices.foreach_get('co', V); O['V'] = V.reshape(-1, 3)@M[:3, :3].T+M[:3, 3]
T = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('loops', T); mt = np.empty(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('material_index', mt); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); N = np.empty(len(me.loops)*3); me.corner_normals.foreach_get('vector', N); Q = M[:3, :3]/np.linalg.norm(M[:3, :3], axis=0); uv = np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv', uv)
O.update(T=T.reshape(-1, 3), mat=mt, lv=lv, N=N.reshape(-1, 3)@Q.T, uv=uv.reshape(-1, 2), mats=np.array([m.name for m in ob.data.materials])); W = np.zeros((nv, len(B)), np.float32); g = [B.index(v.name) if v.name in B else -1 for v in ob.vertex_groups]
for v in me.vertices:
    for e in v.groups:
        if g[e.group] >= 0: W[v.index, g[e.group]] += e.weight
O['W'] = W; print('avatar', nv, len(mt), [(m, round(float(uv.min()), 2), round(float(uv.max()), 2)) for m in O['mats'][:1]])
CL = ['m_idle_breathe_01', 'm_idle_look_around_01', 'm_idle_look_around_02', 'm_idle_neutral_01', 'm_walk_neutral', 'm_walk_neutral_01', 'm_walk_slow_01', 'm_run_neutral', 'm_run_slow_01', 'm_crouch_idle']
for c in CL:
    f = glob.glob(f'{R}Animations/*/{c}.max.fbx')[0]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); a = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); S = bpy.context.scene; ac = [x for x in bpy.data.actions]; r = (min(x.frame_range[0] for x in ac), max(x.frame_range[1] for x in ac)); n = [b.name for b in a.pose.bones]; ix = [n.index(b) if b in n else -1 for b in B]; X = []
    for k in range(int(r[0]), int(r[1])+1): S.frame_set(k); m = np.array(a.matrix_world); X.append([m@np.array(a.pose.bones[i].matrix) if i >= 0 else np.eye(4) for i in ix])
    O['c|'+c] = np.array(X, np.float32); O['r|'+c] = np.array([np.array(a.matrix_world@a.data.bones[i].matrix_local) if i >= 0 else np.eye(4) for i in ix], np.float32); print(c, 'cuadros', len(X), 'fps', S.render.fps, 'faltan', sum(i < 0 for i in ix), 'pelvis', X[0][0][:3, 3].round(3), X[-1][0][:3, 3].round(3))
np.savez(sal, **O)
