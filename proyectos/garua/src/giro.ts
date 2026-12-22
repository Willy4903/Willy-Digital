import * as THREE from 'three';

const q = new THREE.Quaternion(), previa = new THREE.Quaternion(), inv = new THREE.Quaternion(), lado = new THREE.Quaternion(), e = new THREE.Euler(), arriba = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1), ATRAS = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), G = Math.PI / 180;
/**
 * Giroscopio: el cambio de orientación del teléfono entre dos lecturas mueve la mira. Se usa la orientación completa y no la velocidad
 * de cada eje, porque los navegadores no los nombran igual. El giro lateral se mide respecto de la vertical real: responde igual con el
 * teléfono derecho, inclinado o jugando recostado.
 */
export class Giro {
  x = 0; y = 0; private lecturas = 0; private hay = false; private activo = false;
  private alGirar = (ev: DeviceOrientationEvent) => {
    if (ev.alpha === null || ev.beta === null || ev.gamma === null) return; this.lecturas++;
    q.setFromEuler(e.set(ev.beta * G, ev.alpha * G, -ev.gamma * G, 'YXZ')).multiply(ATRAS).multiply(lado.setFromAxisAngle(Z, -(screen.orientation?.angle ?? (window as any).orientation ?? 0) * G));
    if (this.hay) {
      inv.copy(previa).invert(); arriba.set(0, 1, 0).applyQuaternion(inv); inv.multiply(q); const s = inv.w < 0 ? -2 : 2, a = inv.x * s, b = inv.y * s, c = inv.z * s;
      if (Math.hypot(a, b, c) < .6) {   // un salto mayor es la pantalla cambiando de lado, no un gesto
        const v = b * arriba.y + c * arriba.z, giro = Math.sign(v) * Math.min(Math.abs(v) * 1.41, Math.hypot(b, c)), k = Math.min(1, Math.hypot(a, giro) / .0009);   // k quita el temblor de la mano
        this.x -= giro * k; this.y -= a * k;
      }
    }
    previa.copy(q); this.hay = true;
  };
  /** Pide permiso (Safari solo lo muestra dentro de un toque) y empieza a leer. Devuelve si el teléfono entrega datos. */
  async encender(): Promise<boolean> {
    if (this.activo) return true;
    try { const D = (window as any).DeviceOrientationEvent; if (!D || D.requestPermission && await D.requestPermission() !== 'granted') return false; } catch { return false; }
    if (this.activo) return true; this.activo = true; this.lecturas = 0; addEventListener('deviceorientation', this.alGirar);
    await new Promise(r => setTimeout(r, 800)); if (!this.lecturas) this.apagar(); return this.lecturas > 0;
  }
  apagar() { removeEventListener('deviceorientation', this.alGirar); this.activo = false; this.soltar(); }
  soltar() { this.x = this.y = 0; this.hay = false; }
}
