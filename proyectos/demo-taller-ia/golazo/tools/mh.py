"""Utilidades para leer los recursos de MakeHuman (CC0): malla base, objetivos, ropa y pesos."""
import gzip, json, os, numpy as np
W = os.environ.get('GOLAZO_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_trabajo'))
MPFB = f'{W}/anny/anny/data/mpfb2'; SYS = f'{W}/packs/sys'

def load_obj(p):
    v, vt, f, g, gr = [], [], [], '', []
    for l in open(p, errors='ignore'):
        t = l.split()
        if not t: continue
        if t[0] == 'v': v.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt': vt.append([float(x) for x in t[1:3]])
        elif t[0] == 'g': g = t[1] if len(t) > 1 else ''
        elif t[0] == 'f':
            f.append([(int(a.split('/')[0]) - 1, int(a.split('/')[1]) - 1 if '/' in a and a.split('/')[1] else 0) for a in t[1:]]); gr.append(g)
    return np.array(v), np.array(vt), f, gr

def target(rel, n=19158):
    d = np.zeros((n, 3))
    with gzip.open(f'{MPFB}/targets/{rel}.target.gz', 'rt') as fh:
        for l in fh:
            if l[0] == '#': continue
            t = l.split()
            if len(t) == 4: d[int(t[0])] = [float(x) for x in t[1:]]
    return d

def mhclo(path, base):
    """Ajusta una prenda al cuerpo. Devuelve posiciones y (indices, pesos) sobre la malla base."""
    sc = {'x': 1, 'y': 1, 'z': 1}; idx, w, off = [], [], []; obj = None
    for l in open(path):
        t = l.split()
        if not t or l[0] == '#':
            continue
        if t[0] == 'obj_file': obj = t[1]
        elif t[0] in ('x_scale', 'y_scale', 'z_scale'):
            a = 'xyz'.index(t[0][0]); sc[t[0][0]] = abs(base[int(t[1])][a] - base[int(t[2])][a]) / float(t[3])
        elif t[0].lstrip('-').isdigit():
            try: q = [float(x) for x in t]
            except ValueError: continue
            if len(t) == 1: idx.append([int(t[0])] * 3); w.append([1, 0, 0]); off.append([0, 0, 0])
            elif len(t) >= 6:
                idx.append([int(x) for x in q[:3]]); w.append(q[3:6]); off.append(q[6:9] if len(t) >= 9 else [0, 0, 0])
    idx = np.array(idx); w = np.array(w); off = np.array(off) * [sc['x'], sc['y'], sc['z']]
    return (base[idx] * w[..., None]).sum(1) + off, idx, w, os.path.join(os.path.dirname(path), obj)
