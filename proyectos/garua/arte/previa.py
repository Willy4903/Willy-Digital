"""blender -b -P previa.py -- salida.png muestras "x,y,z,yaw,pitch" ... : imagen de referencia con Cycles, para revisar geometría y composición."""
import bpy, sys, os, json, math, numpy as np
from mathutils import Vector, Matrix
F = os.environ.get('GARUA_FUENTES', '/opt/arte'); TEX = os.environ.get('GARUA_TEX', f'{F}/tex')
a = sys.argv[sys.argv.index('--')+1:]; sal, spp, vistas = a[0], int(a[1]), a[2:]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; Z = np.load(f'{F}/escena.npz')
MET = {'acero': 1, 'franjas': 1, 'objetos': 1}
def material(m):
    M = bpy.data.materials.new(m); M.use_nodes = True; T = M.node_tree; B = T.nodes['Principled BSDF']; L = T.links.new; A = T.nodes.new('ShaderNodeVertexColor'); A.layer_name = 'c'
    if m in ('emisivo', 'vidrio', 'caucho'):
        L(A.outputs[0], B.inputs['Emission Color'] if m == 'emisivo' else B.inputs['Base Color']); B.inputs['Emission Strength'].default_value = 1 if m == 'emisivo' else 0; B.inputs['Roughness'].default_value = .12 if m == 'vidrio' else .55; return M
    n = 'letreros' if m == 'letreroLuz' else m; C = T.nodes.new('ShaderNodeTexImage'); C.image = bpy.data.images.load(f'{TEX}/{n}_color.png')
    if m == 'letreroLuz': X = T.nodes.new('ShaderNodeMixRGB'); X.blend_type = 'MULTIPLY'; X.inputs[0].default_value = 1; L(C.outputs[0], X.inputs[1]); L(A.outputs[0], X.inputs[2]); L(X.outputs[0], B.inputs['Emission Color']); B.inputs['Emission Strength'].default_value = 1; return M
    X = T.nodes.new('ShaderNodeMixRGB'); X.blend_type = 'MULTIPLY'; X.inputs[0].default_value = 1; L(C.outputs[0], X.inputs[1]); L(A.outputs[0], X.inputs[2]); L(X.outputs[0], B.inputs['Base Color'])
    if m == 'letreros': L(C.outputs[1], B.inputs['Alpha']); B.inputs['Roughness'].default_value = .5; return M
    O = T.nodes.new('ShaderNodeTexImage'); O.image = bpy.data.images.load(f'{TEX}/{n}_orm.png'); O.image.colorspace_settings.name = 'Non-Color'; P = T.nodes.new('ShaderNodeSeparateColor'); L(O.outputs[0], P.inputs[0]); L(P.outputs[1], B.inputs['Roughness'])
    if m == 'metal': L(P.outputs[0], X.inputs[0])
    if m in MET: L(P.outputs[2], B.inputs['Metallic'])
    I = T.nodes.new('ShaderNodeTexImage'); I.image = bpy.data.images.load(f'{TEX}/{n}_normal.png'); I.image.colorspace_settings.name = 'Non-Color'; Q = T.nodes.new('ShaderNodeNormalMap'); L(I.outputs[0], Q.inputs['Color']); L(Q.outputs[0], B.inputs['Normal'])
    if m == 'piso': B.inputs['Coat Weight'].default_value = .7; B.inputs['Coat Roughness'].default_value = .10; B.inputs['Coat IOR'].default_value = 1.33
    return M
g = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); mats = {}
for k in sorted({k.rsplit('|', 1)[0] for k in Z.files if '|' in k}):
    V, N, U, C, T = (Z[f'{k}|{q}'] for q in 'VNUCF'); m = k.split('|')[0]; me = bpy.data.meshes.new(k); me.from_pydata(g(V).tolist(), [], T.tolist()); me.uv_layers.new(name='u').data.foreach_set('uv', U[T.ravel()].ravel()); c = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', C.ravel())
    me.normals_split_custom_set_from_vertices(g(N).tolist()); mats.setdefault(m, material(m) if m not in mats else None); me.materials.append(mats[m]); S.collection.objects.link(bpy.data.objects.new(k, me))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.30, .48, .78, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
l = bpy.data.lights.new('luna', 'SUN'); l.energy = 7; l.color = (.62, .78, 1); l.angle = .03; o = bpy.data.objects.new('luna', l); d = Vector((.50, .12, -1)); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = spp; S.cycles.use_denoising = True; S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 5; S.cycles.sample_clamp_indirect = 4; S.cycles.use_adaptive_sampling = True
S.render.resolution_x, S.render.resolution_y = 1278, 590; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = float(os.environ.get('EXPO', '0'))
c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(52); c.clip_start = .05; co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co
for i, v in enumerate(vistas):
    x, y, z, yaw, pit = map(float, v.split(',')); co.location = (x, -z, y); co.rotation_euler = (math.pi/2+pit, 0, yaw); S.render.filepath = sal.replace('.png', f'_{i}.png'); bpy.ops.render.render(write_still=True)
