import { ajustes } from './ajustes';
import { Giro } from './giro';
const $ = (s: string) => document.querySelector(s) as HTMLElement;

/** Controles táctiles con eventos de puntero; teclado y ratón solo para pruebas en computadora. */
export class Entrada {
  movX = 0; movY = 0; correr = false;
  fuego = false; usar = false; apuntar = false; readonly giro = new Giro();
  private dx = 0; private dy = 0;
  private pulsos = new Set<string>();
  private teclas = new Set<string>();
  private palancaId = -1; private ox = 0; private oy = 0;
  private miradas = new Map<number, { x: number; y: number }>();
  private palanca = $('#palanca'); private perilla = $('#palanca i');

  constructor(private activo: () => boolean) {
    const izq = $('#zona-izq'), der = $('#zona-der');
    izq.addEventListener('pointerdown', e => {
      if (this.palancaId >= 0) return;
      e.preventDefault();
      this.palancaId = e.pointerId;
      const r = 58;
      this.ox = Math.max(r, e.clientX); this.oy = Math.min(innerHeight - r, Math.max(r, e.clientY));
      this.palanca.classList.remove('reposo');
      Object.assign(this.palanca.style, { left: this.ox + 'px', top: this.oy + 'px' });
      this.moverPalanca(e);
    });
    der.addEventListener('pointerdown', e => { e.preventDefault(); this.miradas.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    // Los botones de acción también permiten arrastrar para mirar mientras se disparan
    const boton = (id: string, abajo: () => void, arriba?: () => void) => {
      const b = $(id);
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); abajo(); this.miradas.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const fin = (f: PointerEvent) => { if (f.pointerId !== e.pointerId) return; arriba?.(); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin); };
        addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
      });
    };
    boton('#b-fuego', () => { this.fuego = true; }, () => { this.fuego = false; });
    boton('#b-usar', () => { this.usar = true; }, () => { this.usar = false; });
    boton('#b-apuntar', () => { this.apuntar = !this.apuntar; });
    boton('#b-agachar', () => { this.pulsos.add('agachar'); });
    boton('#b-recargar', () => { this.pulsos.add('recargar'); }); boton('#b-arma', () => { this.pulsos.add('arma'); });
    addEventListener('pointermove', e => {
      if (e.pointerId === this.palancaId) { this.moverPalanca(e); return; }
      const m = this.miradas.get(e.pointerId);
      if (m) { this.dx += e.clientX - m.x; this.dy += e.clientY - m.y; m.x = e.clientX; m.y = e.clientY; }
      else if (document.pointerLockElement) { this.dx += e.movementX * 0.6; this.dy += e.movementY * 0.6; }
    });
    const soltar = (e: PointerEvent) => { if (e.pointerId === this.palancaId) this.soltarPalanca(); this.miradas.delete(e.pointerId); };
    addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
    // Safari: evita zoom por doble toque, desplazamiento y menú contextual durante el juego
    document.addEventListener('touchmove', e => { if (this.activo()) e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());
    document.addEventListener('contextmenu', e => e.preventDefault());

    addEventListener('keydown', e => {
      if (!this.activo() || e.repeat) return;
      this.teclas.add(e.code);
      if (e.code === 'KeyC') this.pulsos.add('agachar');
      if (e.code === 'KeyR') this.pulsos.add('recargar');
      if (e.code === 'KeyQ') this.pulsos.add('arma');
      if (e.code === 'KeyE') this.usar = true;
      if (e.code === 'Escape') this.pulsos.add('pausa');
    });
    addEventListener('keyup', e => { this.teclas.delete(e.code); if (e.code === 'KeyE') this.usar = false; });
    addEventListener('mousedown', e => {
      if (!document.pointerLockElement) return;
      if (e.button === 0) this.fuego = true; else this.apuntar = !this.apuntar;
    });
    addEventListener('mouseup', () => { if (document.pointerLockElement) this.fuego = false; });
    $('#b-pausa').addEventListener('pointerdown', e => { e.preventDefault(); this.pulsos.add('pausa'); });
  }

  private moverPalanca(e: PointerEvent) {
    let x = e.clientX - this.ox, y = e.clientY - this.oy;
    const d = Math.hypot(x, y), R = 50;
    this.correr = d > 72 && y < -Math.abs(x) * 0.8;
    if (d > R) { x *= R / d; y *= R / d; }
    this.perilla.style.transform = `translate(${x}px,${y}px)`;
    this.palanca.classList.toggle('correr', this.correr);
    const m = Math.min(1, Math.max(0, (d - 7) / (R - 7))), q = Math.hypot(x, y) || 1;
    this.movX = x / q * m; this.movY = y / q * m;
  }
  private soltarPalanca() {
    this.palancaId = -1; this.movX = this.movY = 0; this.correr = false;
    this.palanca.className = 'reposo'; this.palanca.style.left = this.palanca.style.top = this.perilla.style.transform = '';
  }

  /** Movimiento en ejes locales: x derecha, y adelante. */
  movimiento() {
    const t = (a: string, b: string) => +this.teclas.has(a) - +this.teclas.has(b);
    const kx = t('KeyD', 'KeyA'), ky = t('KeyW', 'KeyS');
    if (kx || ky) { const n = Math.hypot(kx, ky); return { x: kx / n, y: ky / n, correr: this.teclas.has('ShiftLeft') && ky > 0 }; }
    return { x: this.movX, y: -this.movY, correr: this.correr };
  }
  mirada(apuntando: boolean) {
    const k = 0.0046 * (ajustes.sens / 100) * (apuntando ? ajustes.sensmira / 100 : 1);
    const r = { x: this.dx * k, y: this.dy * k * (ajustes.invertir ? -1 : 1) * 0.8 };
    this.dx = this.dy = 0;
    if (ajustes.giro === 2 || ajustes.giro === 1 && apuntando) { const g = ajustes.sensgiro / 100 * (apuntando ? .7 : 1); r.x += this.giro.x * g; r.y += this.giro.y * g; }
    this.giro.x = this.giro.y = 0; return r;
  }
  pulso(n: string) { return this.pulsos.delete(n); }
  limpiar() {
    this.soltarPalanca(); this.miradas.clear(); this.pulsos.clear(); this.teclas.clear();
    this.fuego = this.usar = this.apuntar = false; this.dx = this.dy = 0; this.giro.soltar();
  }
}
