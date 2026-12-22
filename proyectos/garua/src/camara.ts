import type { Contexto } from './guardia';
import { angulo } from './guardia';

/** Cámara de vigilancia: barre un arco, reconoce al jugador y da la alarma. La Lapa la deja en bucle; un disparo la destruye. */
export class CamaraVig {
  yaw: number; pitch: number; deteccion = 0; veo = false; bucle = 0; rota = false; apagada = false; hackeo = 0; private t = Math.random() * 6;
  constructor(readonly id: string, readonly zona: string, readonly p: { x: number; y: number; z: number }, readonly rumbo: number, readonly baja: number, readonly arco = .75, readonly alcance = 15) { this.yaw = rumbo; this.pitch = -baja; }
  get activa() { return !this.rota && !this.apagada && this.bucle <= 0; }
  /** Punto del cuerpo que se apunta y se dispara. */
  impacto(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) { if (this.rota) return null; const cx = this.p.x - ox, cy = this.p.y - oy, cz = this.p.z - oz, pr = cx * dx + cy * dy + cz * dz, d2 = cx * cx + cy * cy + cz * cz - pr * pr; return pr > 0 && d2 < .03 ? pr - .1 : null; }
  actualizar(dt: number, c: Contexto, alDetectar: () => void) {
    this.bucle = Math.max(0, this.bucle - dt); if (!this.activa) { this.deteccion = Math.max(0, this.deteccion - dt); this.veo = false; if (this.rota) this.pitch += (-1.1 - this.pitch) * Math.min(1, dt * 5); return; }
    const j = c.jugador, dx = j.p.x - this.p.x, dz = j.p.z - this.p.z, d = Math.hypot(dx, dz), rumbo = Math.atan2(-dx, -dz), y = j.p.y + j.ojo * .8, el = Math.atan2(y - this.p.y, d);
    this.veo = j.vida > 0 && d < this.alcance && Math.abs(angulo(rumbo - this.yaw)) < .46 && Math.abs(el - this.pitch) < .52 && c.mundo.visible(this.p.x, this.p.y, this.p.z, j.p.x, y, j.p.z);
    if (this.veo) {
      this.deteccion = Math.min(1, this.deteccion + dt * (.55 + 1.1 * (1 - d / this.alcance)) * (j.agachado ? .7 : 1) * c.temple.vista); this.yaw += angulo(rumbo - this.yaw) * Math.min(1, dt * 2.2); this.pitch += (el - this.pitch) * Math.min(1, dt * 2);
      if (this.deteccion >= 1) alDetectar();
    } else {
      this.deteccion = Math.max(0, this.deteccion - dt * .3); this.t += dt; const s = Math.sin(this.t * .42), q = Math.max(-1, Math.min(1, s * 1.35)); this.yaw += angulo(this.rumbo + q * this.arco - this.yaw) * Math.min(1, dt * 1.8); this.pitch += (-this.baja - this.pitch) * Math.min(1, dt * 2);
    }
  }
}
