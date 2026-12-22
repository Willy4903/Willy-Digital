// Banco de imágenes para revisar el acabado sin jugar. Solo existe en desarrollo: prueba.html
import * as THREE from 'three'; import { Pasillo } from './pasillo'; import { Arma3D } from './arma3d'; import { Guardia3D, ModeloGuardia, type EstadoGuardia } from './guardia3d';
const q = new URLSearchParams(location.search), c = document.createElement('canvas'); document.body.append(c); document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
const r = new THREE.WebGLRenderer({ canvas: c, antialias: false, alpha: false }); r.debug.onShaderError = (gl, _p, v, f) => { const e = gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || ''; console.error('SHADER', e.slice(0, 600)); };
const cam = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, .05, 60); cam.rotation.order = 'YXZ';
const p = await Pasillo.cargar(r, () => {}); p.motor.op.escala = +(q.get('e') ?? 1); p.motor.op.msaa = +(q.get('m') ?? 4); p.motor.tamano(innerWidth, innerHeight, p.motor.op.escala); const W = window as any; W.P = p; W.THREE = THREE;
const A = await Arma3D.cargar(p, p.cargador); const E = { mira: 0, recarga: -1, vacia: false, vx: 0, vy: 0, bajada: 0, fase: 0, paso: 0 };
const G: { g: Guardia3D; e: EstadoGuardia }[] = [], mod = q.has('g') ? await ModeloGuardia.cargar(p, p.cargador) : null;
/** Coloca un guardia y simula `seg` segundos con ese estado para llegar a la pose. */
W.guardia = (i: number, e: Partial<EstadoGuardia>, seg = 1.5, antes?: Partial<EstadoGuardia>) => {
  const s = G[i] ??= { g: new Guardia3D(mod!), e: { p: { x: 0, y: 0, z: -7.5 }, dir: 0, vel: 0, estado: 'patrulla', alerta: false, agachado: 0, quieto: 0, tiros: 0, golpes: 0, golpeDir: 0, foco: null } }; cam.updateMatrixWorld(); Object.assign(s.e, { estado: 'patrulla', vel: 0, alerta: false, agachado: 0, foco: null, quieto: 0 }, antes ?? e); s.g.reiniciar(s.e); if (antes) { for (let t = 0; t < 1; t += 1 / 60) s.g.actualizar(1 / 60, s.e, cam, () => 9); Object.assign(s.e, e); } for (let t = 0; t < seg; t += 1 / 60) s.g.actualizar(1 / 60, s.e, cam, () => 9); return s.g.nivel;
};
W.estado = (e: object) => Object.assign(E, e); W.A = A; W.G = G; A.grupo.visible = false; W.conArma = (v: boolean) => { A.grupo.visible = v; };
W.foto = (v: number[], alarma = 0, t = 3, parp = 1) => {
  cam.position.set(v[0], v[1], v[2]); cam.rotation.set(v[4] ?? 0, v[3], 0); cam.fov = v[5] ?? 52; cam.updateProjectionMatrix(); p.actualizar(0, t); const U = p.motor.U; p.poner(parp, alarma); U.uNBulto.value = 0; U.uDes.value.w = 0; r.info.reset(); r.info.autoReset = false; cam.updateMatrixWorld();
  G.forEach((s, i) => { s.g.actualizar(0, s.e, cam, () => 9); s.g.aporta(i); }); if (A.grupo.visible) { A.actualizar(0, cam, E); A.sombras(); } p.motor.dibujar(cam); r.getContext().finish(); return { d: r.info.render.calls, t: r.info.render.triangles };
};
W.listo = true;
