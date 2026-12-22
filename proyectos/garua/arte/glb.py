"""Escritura mínima de GLB con atributos propios. malla = dict(n=nombre, at={SEMANTICA: arreglo}, idx=índices, esc, tras, extras)."""
import json, struct, numpy as np
CT = {np.dtype('i1'): 5120, np.dtype('u1'): 5121, np.dtype('i2'): 5122, np.dtype('u2'): 5123, np.dtype('u4'): 5125, np.dtype('f4'): 5126}
def escribe(ruta, mallas):
    J = dict(asset=dict(version='2.0', generator='garua/arte'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(mallas))))], nodes=[], meshes=[], accessors=[], bufferViews=[], buffers=[{}]); B = bytearray()
    def acc(a, obj, minmax=False):
        a = np.ascontiguousarray(a); n = a.shape[1] if a.ndim == 2 else 1; raw = a.tobytes(); paso = a.itemsize*n
        if obj == 34962 and paso % 4: p = np.zeros((len(a), (paso+3)//4*4), np.uint8); p[:, :paso] = a.view(np.uint8).reshape(len(a), paso); raw = p.tobytes()
        J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(raw), target=obj, **(dict(byteStride=len(raw)//len(a)) if obj == 34962 else {}))); B.extend(raw); B.extend(b'\0'*(-len(B) % 4))
        d = dict(bufferView=len(J['bufferViews'])-1, componentType=CT[a.dtype], count=len(a), type=['SCALAR', 'VEC2', 'VEC3', 'VEC4'][n-1])
        if obj == 34962 and a.dtype != np.float32: d['normalized'] = True
        if minmax: d['min'], d['max'] = [float(x) for x in a.min(0)], [float(x) for x in a.max(0)]
        J['accessors'].append(d); return len(J['accessors'])-1
    for m in mallas:
        at = {k: acc(v, 34962, k == 'POSITION') for k, v in m['at'].items()}; i = acc(np.asarray(m['idx']).ravel().astype(np.uint32), 34963); J['meshes'].append(dict(name=m['n'], primitives=[dict(attributes=at, indices=i)]))
        J['nodes'].append(dict(name=m['n'], mesh=len(J['meshes'])-1, scale=[m.get('esc', 1)]*3, translation=[float(x) for x in m.get('tras', (0, 0, 0))], **(dict(extras=m['extras']) if m.get('extras') else {})))
    J['buffers'][0]['byteLength'] = len(B); j = json.dumps(J).encode(); j += b' '*(-len(j) % 4)
    open(ruta, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(j)+len(B))+struct.pack('<II', len(j), 0x4E4F534A)+j+struct.pack('<II', len(B), 0x004E4942)+bytes(B))
i2 = lambda a: np.clip(np.round(a*32767), -32767, 32767).astype(np.int16); i1 = lambda a: np.clip(np.round(a*127), -127, 127).astype(np.int8); u1 = lambda a: np.clip(np.round(a*255), 0, 255).astype(np.uint8); u2 = lambda a: np.clip(np.round(a*65535), 0, 65535).astype(np.uint16)
def cuantiza(V): c = (V.max(0)+V.min(0))/2; e = float(np.abs(V-c).max())*1.0001; return i2((V-c)/e), e, c
