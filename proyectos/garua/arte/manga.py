"""blender -b -P manga.py -- salida.npz : manga de chaqueta por simulación de tela. El tubo es más largo que el brazo y se arruga al empujarlo hacia la muñeca."""
import bpy, sys, math, numpy as np, random
sal = sys.argv[sys.argv.index('--')+1]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; K = 10.; random.seed(4)
A, L, LARGO, FIN = 44, 76, .40, .27; n = A*(L+1); V, F = [], []
r0 = lambda t: .0405+.0150*t                                      # radio de la manga; el brazo es más delgado
for j in range(L+1):
    t = j/L
    for i in range(A): a = 2*math.pi*(i+.5*(j % 2))/A; r = r0(t)*(1-.13*math.exp(-(j/2.)**2))*(1+.030*math.sin(j*.62+2.2*math.sin(a*2+j*.21))*min(1, j/6)*min(1, (L-j)/6)); V.append((K*r*math.cos(a), K*r*math.sin(a), K*LARGO*t))
for j in range(L):
    for i in range(A): F.append((j*A+i, j*A+(i+1) % A, (j+1)*A+(i+1) % A, (j+1)*A+i))
me = bpy.data.meshes.new('m'); me.from_pydata(V, [], F); ob = bpy.data.objects.new('m', me); S.collection.objects.link(ob); g = ob.vertex_groups.new(name='fijo'); g.add(list(range(A*2)), 1, 'REPLACE'); g.add(list(range(A*(L-1), n)), 1, 'REPLACE')
ob.shape_key_add(name='b'); k = ob.shape_key_add(name='k'); T = 34
for v in range(n): k.data[v].co.z = k.data[v].co.z*FIN/LARGO                      # los dos extremos se acercan: la mitad de arriba baja y el puño sube
for v in range(A*(L-1), n): k.data[v].co.x += K*.010; k.data[v].co.y -= K*.008
for v in range(A*2): k.data[v].co.z += K*.05
for v in range(A*(L-1), n): k.data[v].co.z += K*.05
k.value = 0; k.keyframe_insert('value', frame=1); k.value = 1; k.keyframe_insert('value', frame=T)
c = ob.modifiers.new('c', 'CLOTH').settings; m = ob.modifiers['c']; c.quality = 6; c.mass = .5; c.tension_stiffness = c.compression_stiffness = 60; c.shear_stiffness = 22; c.bending_stiffness = 2.2; c.tension_damping = c.compression_damping = 22; c.shear_damping = 18; c.bending_damping = 1.; c.air_damping = 3; c.vertex_group_mass = 'fijo'; m.collision_settings.distance_min = .035; m.collision_settings.use_self_collision = False; m.collision_settings.collision_quality = 2
bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=K*.0295, radius2=K*.041, depth=K*.6, location=(0, 0, K*.22)); br = bpy.context.object; mc = br.modifiers.new('c', 'COLLISION'); br.collision.thickness_outer = .02; br.collision.cloth_friction = 1.5
S.gravity = (-3.4, -9.0, 0); S.frame_end = T+8; m.point_cache.frame_end = T+8
for f in range(1, T+9): S.frame_set(f)
s = ob.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; dg = bpy.context.evaluated_depsgraph_get(); q = ob.evaluated_get(dg).to_mesh(); q.calc_loop_triangles()
v = np.empty(len(q.vertices)*3, np.float32); q.vertices.foreach_get('co', v); nn = np.empty(len(q.vertices)*3, np.float32); q.vertices.foreach_get('normal', nn); t = np.empty(len(q.loop_triangles)*3, np.int32); q.loop_triangles.foreach_get('vertices', t)
v[2::3] -= K*.05; np.savez(sal, V=v.reshape(-1, 3)/K, N=nn.reshape(-1, 3), F=t.reshape(-1, 3), A=A, L=L); print('manga', len(q.vertices), len(q.loop_triangles), v.reshape(-1, 3).min(0)/K, v.reshape(-1, 3).max(0)/K)
if '--ver' in sys.argv:
    ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.shade_smooth(); mt = bpy.data.materials.new('t'); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.06, .07, .08, 1); me.materials.append(mt); br.hide_render = True
    l = bpy.data.lights.new('l', 'AREA'); l.energy = 900; l.size = 2; o = bpy.data.objects.new('l', l); o.location = (3, -4, 5); from mathutils import Vector; o.rotation_euler = (Vector((0, 0, 1.3))-o.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
    cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); co.location = (2.6, -4.2, .4); co.rotation_euler = (Vector((0, 0, 1.2))-co.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(co); S.camera = co; S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.cycles.use_denoising = True; w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = .5; S.render.resolution_x, S.render.resolution_y = 700, 560; S.render.filepath = sal.replace('.npz', '.png'); bpy.ops.render.render(write_still=True)
