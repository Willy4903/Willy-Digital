import * as THREE from 'three';
import { Nivel } from './nivel';
import { Nav, type Punto } from './nav';
import { Guardia } from './guardia';
import { CajasGuardia } from './cajas_guardia';
import type { Cuadro, Escenario } from './escenario';

/** Misión de la fase 1 con cajas grises. */
export class EscenarioCajas implements Escenario {
  readonly tipo = 'cajas'; readonly escena = new THREE.Scene(); readonly nivel: Nivel; readonly nav: Nav; readonly guardia: Guardia;
  private cuerpo = new CajasGuardia(); private marcas: THREE.InstancedMesh; private iMarca = 0; private traza: THREE.Mesh; private tTraza = 0; private sinCuerpo = false;

  constructor(private render: THREE.WebGLRenderer) {
    const e = this.escena; e.background = new THREE.Color(0x1d2b34); e.fog = new THREE.Fog(0x1d2b34, 14, 75); e.add(new THREE.HemisphereLight(0xd6e4ee, 0x8f8579, 2.5));
    const luna = new THREE.DirectionalLight(0xffe9cc, 1.3); luna.position.set(0.45, 1, 0.7); e.add(luna);
    this.nivel = new Nivel(e); this.nav = new Nav(this.nivel.mundo, this.nivel.puertas); this.guardia = new Guardia(this.nivel.ronda); e.add(this.cuerpo.grupo);
    this.marcas = new THREE.InstancedMesh(new THREE.CircleGeometry(0.035, 8), new THREE.MeshBasicMaterial({ color: 0x15181a, polygonOffset: true, polygonOffsetFactor: -2 }), 48); this.marcas.count = 0; this.marcas.frustumCulled = false; e.add(this.marcas);
    this.traza = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 1), new THREE.MeshBasicMaterial({ color: 0xffd79a })); this.traza.visible = false; e.add(this.traza);
  }
  get mundo() { return this.nivel.mundo; } get paneles() { return this.nivel.panelesAlarma; } get inicio() { return this.nivel.inicio; }
  get metas() { return [this.nivel.documento, this.nivel.consola, this.nivel.lancha]; }
  zonaDe(x: number, z: number) { return this.nivel.zonaDe(x, z); }
  aplicarEtapa(e: number) { this.nivel.aplicarEtapa(e); this.nav.recalcular(); }
  /** Al cargar una partida donde el guardia ya cayó, no queda cuerpo. */
  reiniciar(vivo: boolean) { this.guardia.colocar(vivo); this.sinCuerpo = !vivo; this.marcas.count = 0; for (const q of this.nivel.puertas) q.abierta = 0; }
  alarma(si: boolean) { this.nivel.luzAlarma.color.setHex(si ? 0xff3a24 : 0x5a1a14); }
  impacto(p: THREE.Vector3, n: THREE.Vector3) {
    this.marcas.setMatrixAt(this.iMarca, new THREE.Matrix4().compose(p.clone().addScaledVector(n, 0.006), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), new THREE.Vector3(1, 1, 1)));
    this.iMarca = (this.iMarca + 1) % 48; this.marcas.count = Math.max(this.marcas.count, this.iMarca || 48); this.marcas.instanceMatrix.needsUpdate = true;
  }
  golpe() {} disparoJugador() {}
  disparoGuardia(b: THREE.Vector3) {
    const g = this.guardia, a = new THREE.Vector3(g.p.x - Math.sin(g.dir) * 0.8, g.ojoY - 0.35, g.p.z - Math.cos(g.dir) * 0.8);
    this.traza.position.copy(a).lerp(b, 0.45); this.traza.lookAt(b); this.traza.scale.z = a.distanceTo(b) * 0.6; this.traza.visible = true; this.tTraza = 0.05;
  }
  puertas(dt: number, cerca: Punto[]) { return this.nivel.actualizarPuertas(dt, cerca); }
  tamano(w: number, h: number, escala: number) { this.render.setPixelRatio(escala); this.render.setSize(w, h, false); }
  dibujar({ dt, t, cam, arma, modo, conArma }: Cuadro) {
    const zarpa = modo === 'zarpando' ? Math.max(0, -49 - cam.position.z) : 0; this.nivel.mecer(t, zarpa); this.nivel.ocluir(modo === 'zarpando' ? (zarpa > 12 ? 'muelle' : 'hangar') : this.zonaDe(cam.position.x, cam.position.z));
    this.tTraza -= dt; if (this.tTraza <= 0) this.traza.visible = false; const g = this.guardia; this.cuerpo.actualizar(dt, g); this.cuerpo.grupo.visible = this.nivel.grupos[this.zonaDe(g.p.x, g.p.z)].visible && !this.sinCuerpo;
    const r = this.render; r.autoClear = false; r.clear(); r.render(this.escena, cam); if (conArma) { arma.camara.aspect = cam.aspect; arma.camara.updateProjectionMatrix(); r.clearDepth(); r.render(arma.escena, arma.camara); }
  }
  memoria() { const c = this.render.domElement; return c.width * c.height * 36; }
  liberar() { this.escena.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) { (x as THREE.MeshLambertMaterial).map?.dispose(); x.dispose(); } } }); }
}
