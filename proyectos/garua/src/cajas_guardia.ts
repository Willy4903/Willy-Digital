import * as THREE from 'three';
import type { Guardia } from './guardia';

/** Aspecto provisional del guardia, hecho con cajas, para el nivel de la fase 1. */
export class CajasGuardia {
  readonly grupo = new THREE.Group();
  private cuerpo = new THREE.Group(); private piernas: THREE.Mesh[] = []; private mat: THREE.MeshLambertMaterial; private andado = 0; private tCaida = 0;

  constructor() {
    const M = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    this.mat = M(0x7a4a3a); const osc = M(0x35302e), visor = new THREE.MeshBasicMaterial({ color: 0xffb45c }), arma = M(0x22262a);
    const caja = (a: number, b: number, c: number, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); p.add(o); return o;
    };
    caja(0.46, 0.6, 0.26, this.mat, 0, 1.15, 0, this.cuerpo); caja(0.5, 0.34, 0.32, osc, 0, 1.22, 0, this.cuerpo);
    caja(0.25, 0.28, 0.28, osc, 0, 1.63, 0, this.cuerpo); caja(0.2, 0.08, 0.02, visor, 0, 1.64, -0.145, this.cuerpo);
    caja(0.11, 0.11, 0.42, this.mat, 0.24, 1.24, -0.2, this.cuerpo).rotation.y = 0.2;
    caja(0.11, 0.11, 0.46, this.mat, -0.18, 1.2, -0.24, this.cuerpo).rotation.y = -0.5;
    caja(0.06, 0.12, 0.72, arma, 0.09, 1.27, -0.4, this.cuerpo);
    for (const x of [-0.12, 0.12]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 0.2).translate(0, -0.44, 0), osc);
      l.position.set(x, 0.88, 0); this.piernas.push(l); this.grupo.add(l);
    }
    this.grupo.add(this.cuerpo);
  }
  actualizar(dt: number, g: Guardia) {
    this.mat.emissive.setHex(g.danado > 0 ? 0x992211 : 0);
    this.tCaida = g.vivo ? 0 : Math.min(1, this.tCaida + dt * 2.4);
    this.grupo.position.set(g.p.x, g.p.y + 0.13 * this.tCaida, g.p.z); this.grupo.rotation.set(-Math.PI / 2 * this.tCaida * this.tCaida, g.dir, 0, 'YXZ');
    if (!g.vivo) return;
    this.andado += g.vel * dt * 3.6; this.cuerpo.position.y = -g.agachado * 0.62; this.cuerpo.rotation.x = g.vel > 3 ? -0.12 : 0;
    const s = Math.sin(this.andado) * Math.min(1, g.vel / 2.4) * 0.65;
    this.piernas[0].rotation.x = s; this.piernas[1].rotation.x = -s;
    for (const l of this.piernas) { l.position.y = 0.88 - g.agachado * 0.62; l.scale.y = 1 - g.agachado * 0.7; }
  }
}
