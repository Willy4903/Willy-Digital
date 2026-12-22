// Banco de imágenes para revisar el acabado sin jugar. Solo existe en desarrollo: prueba.html?z=base,servidores
import * as THREE from 'three'; import { Nivel3D } from './nivel3d'; import { Ambiente } from './ambiente'; import { Exterior } from './exterior'; import { Arma3D, type EstadoArma } from './arma3d'; import { Guardia3D, ModeloGuardia, type EstadoGuardia } from './guardia3d'; import { BLOQUES, type Zona } from './plano';
const q = new URLSearchParams(location.search), c = document.createElement('canvas'); document.body.append(c); document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
const r = new THREE.WebGLRenderer({ canvas: c, antialias: false, alpha: false }); r.debug.onShaderError = (gl, _p, v, f) => { const e = gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || ''; console.error('SHADER', e.slice(0, 600)); };
const cam = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, .05, 400); cam.rotation.order = 'YXZ'; const n = new Nivel3D(r), M = n.motor; new Ambiente(n); const X = new Exterior(n); (window as any).X = X;
if (q.has('b')) for (const z of (q.get('z') ?? 'base').split(',')) BLOQUES[z as Zona] = q.get('b')!.split(',');
for (const z of (q.get('z') ?? 'base').split(',')) await n.cargarZona(z as Zona); M.op.escala = +(q.get('e') ?? 1); M.op.msaa = +(q.get('m') ?? 4); M.tamano(innerWidth, innerHeight, M.op.escala); const W = window as any; W.N = n; W.THREE = THREE;
const A = q.has('a') ? await Arma3D.cargar(n, n.comun) : null, E: EstadoArma = { mira: 0, recarga: -1, vacia: false, vx: 0, vy: 0, bajada: 0, fase: 0, paso: 0, cambio: 0, arma: 'vencejo', lapa: 0, bomba: 0 }; if (A) { await A.traerLapa(n.comun); await A.traer('tordo', n.comun); await A.traer('pelicano', n.comun); } const G: { g: Guardia3D; e: EstadoGuardia }[] = [], mod = q.has('g') ? await ModeloGuardia.cargar(n, n.comun) : null;
/** Coloca un guardia y simula `seg` segundos con ese estado para llegar a la pose. */
W.guardia = (i: number, e: Partial<EstadoGuardia>, seg = 1.5, antes?: Partial<EstadoGuardia>) => {
  const s = G[i] ??= { g: new Guardia3D(mod!), e: { p: { x: 0, y: 0, z: -7.5 }, dir: 0, vel: 0, estado: 'patrulla', alerta: false, agachado: 0, quieto: 0, tiros: 0, golpes: 0, golpeDir: 0, foco: null } }; cam.updateMatrixWorld(); Object.assign(s.e, { estado: 'patrulla', vel: 0, alerta: false, agachado: 0, foco: null, quieto: 0 }, antes ?? e); s.g.reiniciar(s.e); if (antes) { for (let t = 0; t < 1; t += 1 / 60) s.g.actualizar(1 / 60, s.e, cam, () => 9); Object.assign(s.e, e); } for (let t = 0; t < seg; t += 1 / 60) s.g.actualizar(1 / 60, s.e, cam, () => 9); return s.g.nivel;
};
W.estado = (e: object) => Object.assign(E, e); W.A = A; W.G = G; W.puerta = (id: string, f: number) => n.poner(id, f); W.cam = cam;
/** Una foto: c = [x, y, z, rumbo, cabeceo, ángulo]; puertas = {id: abertura}. */
W.foto = (o: { c: number[]; alarma?: number; t?: number; parp?: number; puertas?: Record<string, number>; arma?: boolean; antes?: string }) => {
  const v = o.c; if (A) A.grupo.visible = !!o.arma; for (const k in o.puertas ?? {}) n.poner(k, o.puertas![k]); cam.position.set(v[0], v[1], v[2]); cam.rotation.set(v[4] ?? 0, v[3], 0); cam.fov = v[5] ?? 52; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (o.antes) (0, eval)(o.antes);
  n.alarma = o.alarma ?? 0; n.actualizar(0, o.t ?? 3); for (const s of n.salas.values()) { s.parpadeo = o.parp ?? 1; s.actualizar(0, n.alarma); for (const l of s.U.uLin.value) l.w = 0; s.U.uDes.value.w = 0; } n.mirar(cam, 0); M.U.uNBulto.value = 0; r.info.reset(); r.info.autoReset = false;
  G.forEach(s => { s.g.actualizar(0, s.e, cam, () => 9); if (s.g.sala) s.g.alumbra(s.g.sala); s.g.aporta(); }); if (A && o.arma) { A.actualizar(0, cam, E); A.sombras(); } M.dibujar(cam); r.getContext().finish(); return { d: r.info.render.calls, t: r.info.render.triangles, ven: [...n.salas.values()].filter(s => s.visible).map(s => s.d.id).join(' '), mb: Math.round(n.bytes / 1048576) };
};
await new Promise(r => setTimeout(r, 300)); while (X.listo && !(X as any).U.tCielo.value) await new Promise(r => setTimeout(r, 50));
W.listo = true;
