// Banco de imágenes para revisar el acabado: prueba.html?v=x,y,z,yaw,pitch
import * as THREE from 'three'; import { Pasillo } from './pasillo'; import { Arma3D } from './arma3d';
const q = new URLSearchParams(location.search), c = document.createElement('canvas'); document.body.append(c); document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
const r = new THREE.WebGLRenderer({ canvas: c, antialias: false, alpha: false }); r.debug.onShaderError = (gl, _p, v, f) => { const e = gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || ''; console.error('SHADER', e.slice(0, 600)); };
const cam = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, .05, 60); cam.rotation.order = 'YXZ';
const p = await Pasillo.cargar(r, () => {}); p.motor.op.escala = +(q.get('e') ?? 1); p.motor.op.msaa = +(q.get('m') ?? 4); p.motor.tamano(innerWidth, innerHeight, p.motor.op.escala); (window as any).P = p;
const A = await Arma3D.cargar(p, p.cargador); const E = { mira: 0, recarga: -1, vacia: false, vx: 0, vy: 0, bajada: 0, fase: 0, paso: 0 };
(window as any).estado = (e: object) => Object.assign(E, e); (window as any).A = A; A.grupo.visible = false; (window as any).conArma = (v: boolean) => { A.grupo.visible = v; };
(window as any).foto = (v: number[], alarma = 0, t = 3, parp = 1) => { cam.position.set(v[0], v[1], v[2]); cam.rotation.set(v[4] ?? 0, v[3], 0); cam.fov = v[5] ?? 52; cam.updateProjectionMatrix(); p.actualizar(0, t); p.motor.U.uGrupo.value.set(1, parp, 1, alarma); r.info.reset(); r.info.autoReset = false; cam.updateMatrixWorld(); if (A.grupo.visible) { A.actualizar(0, cam, E); A.sombras(); } p.motor.dibujar(cam); r.getContext().finish(); return { d: r.info.render.calls, t: r.info.render.triangles }; };
(window as any).listo = true;
