"""Render rapido por trazado de rayos (embree) para revisar mallas sin abrir el juego."""
import numpy as np, trimesh, cv2
def ver(mallas, png, ojo, mira, fov=30, wh=(700, 900), n_ao=5, sol=(.5, .8, .7)):
    """mallas: [(P, T, color|colores por vertice, normales o None)]"""
    P, T, C, N, o = [], [], [], [], 0
    for p, t, c, n in mallas:
        t = np.asarray(t); m = trimesh.Trimesh(p, t, process=False); P.append(p); T.append(t+o); o += len(p); C.append(np.broadcast_to(np.asarray(c, float), (len(p), 3))); N.append(n if n is not None else m.vertex_normals)
    P, T, C, N = map(np.concatenate, (P, T, C, N)); M = trimesh.Trimesh(P, T, process=False); RI = trimesh.ray.ray_pyembree.RayMeshIntersector(M) if hasattr(trimesh.ray, 'ray_pyembree') else M.ray
    ojo, mira = np.array(ojo, float), np.array(mira, float); f = mira-ojo; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f); w, h = wh; k = np.tan(np.radians(fov)/2); X, Y = np.meshgrid((np.arange(w)+.5-w/2)/(h/2)*k, -(np.arange(h)+.5-h/2)/(h/2)*k); d = f+X[..., None]*r+Y[..., None]*u; d = (d/np.linalg.norm(d, axis=-1, keepdims=True)).reshape(-1, 3); O = np.tile(ojo, (len(d), 1))
    loc, ir, it = RI.intersects_location(O, d, multiple_hits=False); im = np.full((w*h, 3), .82)
    if len(ir):
        t = T[it]; a, b_, c = P[t[:, 0]], P[t[:, 1]], P[t[:, 2]]; bc = trimesh.triangles.points_to_barycentric(np.stack([a, b_, c], 1), loc); n = (N[t]*bc[..., None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-9; s = np.sign(-(n*d[ir]).sum(1, keepdims=True)); n *= s; col = (C[t]*bc[..., None]).sum(1); L = np.array(sol, float); L /= np.linalg.norm(L); eps = loc+n*.012
        sh = ~RI.intersects_any(eps, np.tile(L, (len(eps), 1))); rng = np.random.default_rng(0); ao = np.zeros(len(eps))
        for _ in range(n_ao): v = rng.standard_normal((len(eps), 3)); v /= np.linalg.norm(v, axis=1, keepdims=True); v = n+v; v /= np.linalg.norm(v, axis=1, keepdims=True)+1e-9; ao += ~RI.intersects_any(eps, v)
        ao /= max(n_ao, 1); dl = np.clip((n*L).sum(1), 0, 1)*sh; im[ir] = col*(dl[:, None]*.95+ao[:, None]*np.array([.42, .45, .5]))
    im = (np.clip(im, 0, 1)**(1/2.2)*255).astype(np.uint8).reshape(h, w, 3)
    if png: cv2.imwrite(png, im[..., ::-1])
    return im
def norm(P, T):
    P = np.asarray(P); T = np.asarray(T); n = np.cross(P[T[:, 1]]-P[T[:, 0]], P[T[:, 2]]-P[T[:, 0]]); N = np.zeros_like(P)
    for i in range(3): np.add.at(N, T[:, i], n)
    return N/np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
