import * as THREE from 'three';

/** Pistola ficticia Vencejo 9 en escena propia: se dibuja encima y nunca atraviesa paredes. */
export class Arma {
  escena = new THREE.Scene();
  camara = new THREE.PerspectiveCamera(46, 1, 0.02, 4);
  readonly capacidad = 12;
  carga = 12; reserva = 48;
  mira = 0; recargando = 0; durRecarga = 1.5;
  /** Estado que leen los modelos para posar el arma. */
  readonly pose = { mira: 0, recarga: -1, vacia: false, vx: 0, vy: 0, bajada: 0, fase: 0, paso: 0 };
  private enfriar = 0; private retro = 0; private fase = 0;
  private vx = 0; private vy = 0; private bajada = 0;
  private modelo = new THREE.Group(); private corredera!: THREE.Mesh; private cargador!: THREE.Mesh; private izq!: THREE.Group;
  private fogonazo: THREE.Mesh; private tFogon = 0;

  constructor() {
    this.escena.add(new THREE.HemisphereLight(0xcfdce6, 0x4a4540, 2.4));
    const l = new THREE.DirectionalLight(0xffe2bd, 2.2); l.position.set(-1, 2, 1); this.escena.add(l);
    const M = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const negro = M(0x343a40), acero = M(0x59626a), guante = M(0x3c4438), manga = M(0x2c353c), punto = new THREE.MeshBasicMaterial({ color: 0x9dffb0 });
    const caja = (a: number, b: number, c: number, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = this.modelo) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); p.add(o); return o;
    };
    // Origen: eje de miras a la altura y=0,05
    this.corredera = caja(0.03, 0.032, 0.19, acero, 0, 0.022, -0.02);
    caja(0.028, 0.022, 0.17, negro, 0, -0.005, -0.025);
    caja(0.028, 0.1, 0.045, negro, 0, -0.06, 0.045).rotation.x = 0.22;
    this.cargador = caja(0.022, 0.09, 0.034, acero, 0, -0.074, 0.049); this.cargador.rotation.x = 0.22;
    caja(0.008, 0.004, 0.045, negro, 0, -0.045, -0.005); caja(0.008, 0.03, 0.004, negro, 0, -0.03, -0.028);
    const sil = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 16), negro);
    sil.rotation.x = Math.PI / 2; sil.position.set(0, 0.018, -0.18); this.modelo.add(sil);
    caja(0.004, 0.01, 0.006, negro, 0, 0.043, -0.105, this.modelo); caja(0.003, 0.003, 0.001, punto, 0, 0.0455, -0.1015);
    for (const x of [-0.0085, 0.0085]) { caja(0.007, 0.01, 0.008, negro, x, 0.043, 0.065); caja(0.003, 0.003, 0.001, punto, x, 0.045, 0.0695); }
    // Mano derecha
    const der = new THREE.Group(); this.modelo.add(der);
    caja(0.044, 0.075, 0.05, guante, 0.006, -0.055, 0.062, der).rotation.x = 0.22;
    for (let i = 0; i < 3; i++) caja(0.04, 0.018, 0.03, guante, -0.002, -0.045 - i * 0.02, 0.018 + i * 0.004, der);
    caja(0.014, 0.014, 0.055, guante, 0.02, -0.012, 0.0, der); caja(0.014, 0.018, 0.05, guante, -0.02, -0.012, 0.045, der);
    const a = caja(0.075, 0.075, 0.34, manga, 0.045, -0.125, 0.23, der); a.rotation.set(0.32, 0.24, 0);
    // Mano izquierda
    this.izq = new THREE.Group(); this.modelo.add(this.izq);
    caja(0.03, 0.075, 0.055, guante, -0.03, -0.058, 0.035, this.izq).rotation.x = 0.15;
    for (let i = 0; i < 3; i++) caja(0.05, 0.017, 0.022, guante, -0.004, -0.052 - i * 0.019, 0.0, this.izq);
    caja(0.014, 0.016, 0.06, guante, -0.024, -0.014, 0.018, this.izq);
    const b = caja(0.075, 0.075, 0.36, manga, -0.1, -0.135, 0.2, this.izq); b.rotation.set(0.3, -0.42, 0);

    this.fogonazo = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), new THREE.MeshBasicMaterial({ map: destello(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.fogonazo.position.set(0, 0.018, -0.26); this.fogonazo.visible = false; this.modelo.add(this.fogonazo);
    this.escena.add(this.modelo);
  }

  intentar(): 'disparo' | 'vacio' | null {
    if (this.enfriar > 0 || this.recargando > 0) return null;
    if (this.carga === 0) { this.enfriar = 0.3; return 'vacio'; }
    this.carga--; this.enfriar = 0.17; this.retro = Math.min(1.4, this.retro + 1); this.tFogon = 0.035;
    this.fogonazo.rotation.z = Math.random() * 6;
    return 'disparo';
  }
  recargar(): boolean {
    if (this.recargando > 0 || this.carga === this.capacidad || this.reserva === 0) return false;
    this.recargando = this.durRecarga; return true;
  }
  dispersion(vel: number, agachado: boolean) { return (0.006 + vel * 0.0022 + this.retro * 0.006) * (agachado ? 0.7 : 1) * (1 - this.mira * 0.82); }

  actualizar(dt: number, apuntar: boolean, vel: number, giroX: number, giroY: number, bajar: boolean) {
    this.enfriar -= dt; this.tFogon -= dt; this.fogonazo.visible = this.tFogon > 0;
    if (this.recargando > 0) {
      this.recargando -= dt;
      if (this.recargando <= 0) { const n = Math.min(this.capacidad - this.carga, this.reserva); this.carga += n; this.reserva -= n; }
    }
    const k = (v: number) => 1 - Math.exp(-v * dt);
    this.mira += (+(apuntar && this.recargando <= 0 && !bajar) - this.mira) * k(14);
    this.bajada += (+bajar - this.bajada) * k(10);
    this.retro += -this.retro * k(13);
    this.vx += (Math.max(-0.05, Math.min(0.05, giroX)) - this.vx) * k(12); this.vy += (Math.max(-0.05, Math.min(0.05, giroY)) - this.vy) * k(12);
    this.fase += dt * (vel > 0.2 ? 5 + vel * 1.5 : 1.4);
    const m = this.mira, bal = (vel > 0.2 ? 0.0035 * vel / 3.6 : 0.0012) * (1 - m * 0.85);
    const D = this.durRecarga, r = this.recargando > 0 ? Math.sin(Math.PI * (1 - this.recargando / D)) : 0;
    Object.assign(this.pose, { mira: m, recarga: this.recargando > 0 ? 1 - this.recargando / D : -1, vacia: this.carga === 0, vx: this.vx, vy: this.vy, bajada: this.bajada, fase: this.fase, paso: bal });
    this.modelo.position.set(
      0.105 * (1 - m) + Math.cos(this.fase) * bal - this.vx * 0.25,
      -0.115 + (0.115 - 0.0455) * m + Math.abs(Math.sin(this.fase)) * bal * 1.4 + this.vy * 0.2 - r * 0.05 - this.bajada * 0.12,
      -0.4 + 0.06 * m + this.retro * 0.035);
    this.modelo.rotation.set(this.retro * 0.11 * (1 - m * 0.6) - this.vy * 0.8 + r * 0.45 - this.bajada * 0.7, 0.05 * (1 - m) - this.vx * 1.2, r * 0.5 - this.vx * 0.8);
    this.corredera.position.z = -0.02 + Math.min(1, this.retro) * 0.022 + (this.carga === 0 && this.recargando <= 0 ? 0.03 : 0);
    this.cargador.visible = !(this.recargando > D * 0.37 && this.recargando < D * 0.77);
    this.izq.position.y = this.recargando > 0 ? -0.12 * Math.sin(Math.PI * Math.min(1, (D - this.recargando) / (D * 0.87))) : 0;
  }
}

function destello() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const k = c.getContext('2d')!, g = k.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#ffdf9a'); g.addColorStop(0.6, '#a04a10'); g.addColorStop(1, '#000');
  k.fillStyle = g; k.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
