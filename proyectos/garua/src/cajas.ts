import * as THREE from 'three';
import { Nivel } from './nivel';
import { Nav, type Punto } from './nav';
import { Guardia } from './guardia';
import { CajasGuardia } from './cajas_guardia';
import type { Cuadro, Escenario } from './escenario';

/** Misión de la fase 1 con cajas grises. */
export class EscenarioCajas implements Escenario {
  readonly tipo = 'cajas'; readonly escena = new THREE.Scene(); readonly nivel: Nivel; readonly nav: Nav; readonly guardia: Guardia;
  readonly caidos = [];
  // El lienzo no pide suavizado propio (el motor final no lo usa y costaría memoria): aquí se suaviza en un búfer aparte
  private rt = Object.assign(new THREE.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8', generateMipmaps: false }), { isXRRenderTarget: true });
  private pleno = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture }, k: { value: 1 } }, vertexShader: 'in vec3 position; out vec2 u; uniform float k; void main() { u = (position.xy * .5 + .5) * k; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; void main() { o = vec4(texture(t, u).rgb, 1.); }' }));
  private plano = new THREE.Scene(); private camP = new THREE.OrthographicCamera(); private W = 1; private k = 1;
  private cuerpo = new CajasGuardia(); private marcas: THREE.InstancedMesh; private iMarca = 0; private traza: THREE.Mesh; private tTraza = 0; private sinCuerpo = false;

  constructor(private render: THREE.WebGLRenderer) {
    const e = this.escena; e.background = new THREE.Color(0x1d2b34); e.fog = new THREE.Fog(0x1d2b34, 14, 75); e.add(new THREE.HemisphereLight(0xd6e4ee, 0x8f8579, 2.5));
    const luna = new THREE.DirectionalLight(0xffe9cc, 1.3); luna.position.set(0.45, 1, 0.7); e.add(luna);
    this.nivel = new Nivel(e); this.nav = new Nav(this.nivel.mundo, this.nivel.puertas); this.guardia = new Guardia(this.nivel.ronda); e.add(this.cuerpo.grupo);
    this.pleno.frustumCulled = false; this.plano.add(this.pleno);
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
  relevar() { return null; }
  tamano(w: number, h: number, maxima: number) { this.W = maxima; this.render.setPixelRatio(1); this.render.setSize(Math.round(w * maxima), Math.round(h * maxima), false); this.rt.setSize(Math.round(w * maxima), Math.round(h * maxima)); this.escala(maxima); }
  escala(s: number) { this.k = Math.min(1, s / this.W); const a = Math.round(this.rt.width * this.k), b = Math.round(this.rt.height * this.k); this.rt.viewport.set(0, 0, a, b); this.rt.scissor.set(0, 0, a, b); this.rt.scissorTest = true; this.pleno.material.uniforms.k.value = a / this.rt.width; }
  dibujar({ dt, t, cam, arma, modo, conArma }: Cuadro) {
    const zarpa = modo === 'zarpando' ? Math.max(0, -49 - cam.position.z) : 0; this.nivel.mecer(t, zarpa); this.nivel.ocluir(modo === 'zarpando' ? (zarpa > 12 ? 'muelle' : 'hangar') : this.zonaDe(cam.position.x, cam.position.z));
    this.tTraza -= dt; if (this.tTraza <= 0) this.traza.visible = false; const g = this.guardia; this.cuerpo.actualizar(dt, g); this.cuerpo.grupo.visible = this.nivel.grupos[this.zonaDe(g.p.x, g.p.z)].visible && !this.sinCuerpo;
    const r = this.render; r.autoClear = false; r.setRenderTarget(this.rt); r.clear(); r.render(this.escena, cam); if (conArma) { arma.camara.aspect = cam.aspect; arma.camara.updateProjectionMatrix(); r.clearDepth(); r.render(arma.escena, arma.camara); } r.setRenderTarget(null); r.render(this.plano, this.camP);
  }
  memoria() { return this.rt.width * this.rt.height * 44; }
  liberar() { this.marcas.dispose(); this.rt.dispose(); this.pleno.geometry.dispose(); this.pleno.material.dispose(); this.escena.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) { (x as THREE.MeshLambertMaterial).map?.dispose(); x.dispose(); } } }); }
}
