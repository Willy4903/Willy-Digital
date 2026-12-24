import type { Mundo } from './mundo';

export class Jugador {
  p = { x: 0, y: 0, z: 0 };
  yaw = 0; pitch = 0; vida = 100; agachado = false;
  /** Cuánto lo esconde la oscuridad, de 0 a 1. */
  sombra = 0;
  vel = 0; ojo = 1.62; pasos = 0; recorrido = 0;
  /** Último sitio con piso debajo y sin nada encima: ahí vuelve si un choque lo saca del nivel. */
  private firme = { x: 0, y: 0, z: 0 };
  private vx = 0; private vz = 0; private vy = 0; private sinDano = 99;

  get alto() { return this.agachado ? 1.15 : 1.75; }

  mover(dt: number, m: { x: number; y: number; correr: boolean }, mundo: Mundo, apuntando: boolean, paso = 1) {
    const tope = (this.agachado ? 1.8 : apuntando ? 2.1 : m.correr ? 5.6 : 3.7) * paso;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const tx = (m.x * c - m.y * s) * tope, tz = (-m.x * s - m.y * c) * tope;
    const k = 1 - Math.exp(-12 * dt);
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    const x0 = this.p.x, z0 = this.p.z;
    this.p.x += this.vx * dt; this.p.z += this.vz * dt;
    mundo.separar(this.p, 0.32, this.alto, 0.36);
    let y = mundo.suelo(this.p.x, this.p.z, this.p.y + 0.37, 0.2);
    // Entre dos obstáculos muy juntos, como la bita y la baranda del dique, el empuje puede echarlo al otro lado de la baranda: ahí no hay piso
    if (y === -Infinity) { Object.assign(this.p, this.firme); this.vx = this.vz = this.vy = 0; y = mundo.suelo(this.p.x, this.p.z, this.p.y + 0.37, 0.2); }
    if (y > -Infinity && this.p.y - y > 0.4) { this.vy -= 14 * dt; this.p.y = Math.max(y, this.p.y + this.vy * dt); }
    else if (y > -Infinity) { this.vy = 0; this.p.y += (y - this.p.y) * (1 - Math.exp(-18 * dt)); }
    if (this.vy === 0 && y > -Infinity && mundo.holgado(this.p, 0.32, this.alto, 0.36)) { this.firme.x = this.p.x; this.firme.y = this.p.y; this.firme.z = this.p.z; }
    const d = Math.hypot(this.p.x - x0, this.p.z - z0);
    this.vel = d / dt; this.recorrido += d;
    this.ojo += ((this.agachado ? 1.0 : 1.62) - this.ojo) * (1 - Math.exp(-11 * dt));
    this.sinDano += dt;
    if (this.sinDano > 6 && this.vida < 100) this.vida = Math.min(100, this.vida + 7 * dt);
    // Devuelve true cuando toca sonar un paso
    this.pasos += d;
    if (this.pasos > (this.agachado ? 1.0 : m.correr ? 2.0 : 1.55)) { this.pasos = 0; return true; }
    return false;
  }
  colocar(x: number, y: number, z: number, yaw: number) { this.p.x = x; this.p.y = y; this.p.z = z; Object.assign(this.firme, this.p); this.yaw = yaw; this.pitch = this.vx = this.vz = this.vy = this.vel = this.pasos = 0; this.agachado = false; this.ojo = 1.62; this.sinDano = 99; this.sombra = 0; }
  alternarAgachado(mundo: Mundo) {
    if (this.agachado && !mundo.techoLibre(this.p.x, this.p.y, this.p.z, 0.3, 1.75)) return;
    this.agachado = !this.agachado;
  }
  empujar(x: number, z: number) { this.vx += x; this.vz += z; }
  herir(d: number) { this.vida = Math.max(0, this.vida - d); this.sinDano = 0; }
}
