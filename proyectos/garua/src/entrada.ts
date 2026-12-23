import { ajustes } from './ajustes';
import type { IdArma } from './arsenal';
import { Giro } from './giro';
import { accionesDe, prohibida, type Accion } from './teclas';
const $ = (s: string) => document.querySelector(s) as HTMLElement;
/** Con qué se está jugando. Cambia solo: basta tocar la pantalla, mover el ratón o pulsar una tecla. */
export type Modo = 'raton' | 'tactil';

/** Pantalla táctil, teclado y ratón. Todo termina en las mismas órdenes, y el resto del juego no sabe de dónde vienen. */
export class Entrada {
  movX = 0; movY = 0; correr = false; fuego = false; usar = false; apuntar = false; readonly giro = new Giro(); /** Arma tocada en la barra. */ pedida: IdArma | null = null;
  modo: Modo = matchMedia('(pointer:fine)').matches ? 'raton' : 'tactil';
  /** El ratón necesita un clic del jugador para quedar atrapado en la partida: mientras sea true, la misión espera. */ esperaClic = false;
  /** El navegador no deja atrapar el ratón (por ejemplo, dentro de otra página): se juega igual, con el puntero suelto. */ libre = false;
  alCambiarModo: (m: Modo) => void = () => {}; /** El jugador soltó el ratón con Esc o cambió de ventana. */ alPerder: () => void = () => {}; /** Teclas que funcionan también fuera de la partida. */ alTeclear: (codigo: string) => boolean = () => false;
  private dx = 0; private dy = 0; private pulsos = new Set<string>(); private abajo = new Map<Accion, number>(); private palancaId = -1; private ox = 0; private oy = 0; private miradas = new Map<number, { x: number; y: number }>(); private palanca = $('#palanca'); private perilla = $('#palanca i');
  private tomado = false; private pedido = false; private intento = 0; private tSalida = -1e4; private tGesto = -1e4; /** El juego avisa cuando se mira por el visor: ahí correr significa contener la respiración. */ conVisor = false; private rueda = 0; private tRueda = 0; private bx = 0; private by = 0; private tBorde = 0; private centrado = false;

  constructor(private activo: () => boolean) {
    const izq = $('#zona-izq'), der = $('#zona-der'); document.documentElement.dataset.modo = this.modo;
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.pointerType === 'pen') this.cambiar('tactil'); else if (e.pointerType === 'mouse') this.cambiar('raton'); }, { capture: true });
    izq.addEventListener('pointerdown', e => {
      if (this.palancaId >= 0) return; e.preventDefault(); this.palancaId = e.pointerId; const r = 58; this.ox = Math.min(innerWidth - r, Math.max(r, e.clientX)); this.oy = Math.min(innerHeight - r, Math.max(r, e.clientY));
      this.palanca.classList.remove('reposo'); Object.assign(this.palanca.style, { left: this.ox + 'px', top: this.oy + 'px' }); this.moverPalanca(e);
    });
    der.addEventListener('pointerdown', e => { e.preventDefault(); this.miradas.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    // Los botones de acción también permiten arrastrar para mirar mientras se disparan
    const boton = (id: string, abajo: () => void, arriba?: () => void) => {
      const b = $(id);
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); if (!this.activo()) return; abajo(); this.miradas.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const fin = (f: PointerEvent) => { if (f.pointerId !== e.pointerId) return; arriba?.(); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin); };
        addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
      });
    };
    boton('#b-fuego', () => { this.fuego = true; this.pulsos.add('fuego'); }, () => { this.fuego = false; }); boton('#b-usar', () => { this.usar = true; }, () => { this.usar = false; }); boton('#b-apuntar', () => { this.apuntar = !this.apuntar; this.pulsos.add('apuntar'); });
    for (const [id, p] of [['#b-agachar', 'agachar'], ['#b-recargar', 'recargar'], ['#b-golpe', 'golpe'], ['#b-aumento', 'siguiente']]) boton(id, () => { this.pulsos.add(p); });
    addEventListener('pointermove', e => {
      if (e.pointerId === this.palancaId) { this.moverPalanca(e); return; } const m = this.miradas.get(e.pointerId); if (m) { this.dx += e.clientX - m.x; this.dy += e.clientY - m.y; m.x = e.clientX; m.y = e.clientY; return; }
      if (e.pointerType !== 'mouse' || !this.activo() || !(this.tomado || this.libre)) return; if (Math.abs(e.movementX) < 500 && Math.abs(e.movementY) < 500) { this.dx += e.movementX * .6; this.dy += e.movementY * .6; }   // algunos navegadores dan un salto enorme al tomar el ratón
      if (this.libre && (e.movementX || e.movementY)) { const b = (v: number, t: number) => { const m = Math.min(60, t * .06); return v < m ? v / m - 1 : v > t - m ? 1 - (t - v) / m : 0; }; const x = b(e.clientX, innerWidth), y = b(e.clientY, innerHeight); this.centrado ||= !x && !y; if (this.centrado) { this.bx = x; this.by = y; } }   // el borde gira la vista solo después de haber pasado por el centro: si no, el clic en un botón del menú la dejaría girando
    });
    const soltar = (e: PointerEvent) => { if (e.pointerId === this.palancaId) this.soltarPalanca(); this.miradas.delete(e.pointerId); }; addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
    // Safari: evita zoom por doble toque, desplazamiento y menú contextual durante el juego
    document.addEventListener('touchmove', e => { if (this.activo()) e.preventDefault(); }, { passive: false }); for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());

    // ---------- Teclado y ratón ----------
    for (const t of ['mousedown', 'keydown', 'click']) addEventListener(t, () => { this.tGesto = performance.now(); }, { capture: true });
    addEventListener('keydown', e => {
      const c = e.code; if (!this.activo()) { if (!e.repeat && !e.ctrlKey && !e.metaKey && this.alTeclear(c)) e.preventDefault(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return; if (accionesDe(c).length || c === 'Space') e.preventDefault(); if (e.repeat) return; this.cambiar('raton'); if (this.esperaClic) { if (!prohibida(c)) this.tomar(); return; } this.baja(c);
    });
    addEventListener('keyup', e => this.sube(e.code));
    addEventListener('mousedown', e => {
      if (!this.activo() || this.modo !== 'raton') return; if (e.button > 2) e.preventDefault(); if (this.esperaClic || !(this.tomado || this.libre)) { this.tomar(); return; } this.baja('Mouse' + e.button);
    });
    addEventListener('mouseup', e => { if (e.button > 2 && this.activo()) e.preventDefault(); this.sube('Mouse' + e.button); });
    addEventListener('wheel', e => {
      if (!this.activo() || this.modo !== 'raton') return; e.preventDefault(); const n = performance.now(); if (n - this.tRueda > 250) this.rueda = 0; this.tRueda = n; this.rueda += e.deltaMode ? e.deltaY * 40 : e.deltaY;   // los paneles táctiles mandan muchos pasos chicos: se juntan
      if (Math.abs(this.rueda) >= 50) { const c = this.rueda > 0 ? 'WheelDown' : 'WheelUp'; this.rueda = 0; this.baja(c); this.sube(c); }
    }, { passive: false });
    document.addEventListener('pointerlockchange', () => { const antes = this.tomado; this.tomado = !!document.pointerLockElement; if (this.tomado) { this.esperaClic = this.libre = false; this.pedido = false; if (!this.activo()) this.soltar(); } else if (antes) { this.tSalida = performance.now(); if (this.activo() && !this.soltado) this.alPerder(); } this.soltado = false; });
    document.addEventListener('pointerlockerror', () => this.fallo());
    addEventListener('blur', () => { if (this.activo() && this.modo === 'raton') this.alPerder(); });
    // Ctrl + W con el dedo en la W cierra la pestaña: solo en ese caso se pide confirmación
    let ctrl = false; for (const t of ['keydown', 'keyup'] as const) addEventListener(t, e => { ctrl = t === 'keydown' && (e.ctrlKey || e.metaKey); }); addEventListener('beforeunload', e => { if (ctrl && this.activo()) e.preventDefault(); });
    $('#b-pausa').addEventListener('pointerdown', e => { e.preventDefault(); this.pulsos.add('pausa'); }); $('#b-manual').addEventListener('pointerdown', e => { e.preventDefault(); this.pulsos.add('manual'); }); $('#mapa').addEventListener('pointerdown', e => { e.preventDefault(); this.pulsos.add('mapa'); });
  }
  cambiar(m: Modo) { if (m === this.modo) return; this.modo = m; document.documentElement.dataset.modo = m; this.limpiar(); if (m === 'tactil') this.soltar(); else if (this.activo()) this.tomar(); this.alCambiarModo(m); }

  // ---------- Atrapar el ratón ----------
  private soltado = false;
  /** Pide el ratón. El navegador solo lo entrega poco después de un clic: si la carga tardó más que eso, se espera otro. `otraVez` vuelve a intentarlo aunque antes no se haya podido. */
  tomar(otraVez = false) {
    if (otraVez) this.libre = false; if (this.modo !== 'raton' || this.tomado || this.pedido) return; if (this.libre) { this.esperaClic = false; return; } const l = $('#lienzo'); if (!l.requestPointerLock) { this.libre = true; this.esperaClic = false; return; }
    this.pedido = true; const n = ++this.intento; setTimeout(() => { if (n === this.intento && !this.tomado) this.fallo(); }, 1500); try { (l.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => this.fallo()); } catch { this.fallo(); }
  }
  private fallo() {
    if (!this.pedido) return; this.pedido = false; if (!this.activo() || this.modo !== 'raton') return; const ahora = performance.now(), gesto = navigator.userActivation?.isActive ?? ahora - this.tGesto < 900;
    // Después de Esc, Chrome niega el ratón durante algo más de un segundo: se insiste sin molestar
    if (gesto && ahora - this.tSalida < 2600) { setTimeout(() => { if (this.activo()) this.tomar(); }, 300); return; } if (!gesto) { this.esperaClic = true; return; } this.libre = true; this.esperaClic = false;
  }
  /** Devuelve el ratón al jugador sin que cuente como pausa. */
  soltar() { this.esperaClic = false; if (document.pointerLockElement) { this.soltado = true; document.exitPointerLock(); } }

  // ---------- Teclas ----------
  private baja(c: string) {
    for (const a of accionesDe(c)) {
      const n = this.abajo.get(a) ?? 0; this.abajo.set(a, n + 1); if (n) continue; this.pulsos.add(a); if (a === 'fuego') this.fuego = true; else if (a === 'usar') this.usar = true; else if (a === 'apuntar') this.apuntar = ajustes.mantener ? true : !this.apuntar;
    }
  }
  private sube(c: string) {
    for (const a of accionesDe(c)) {
      const n = this.abajo.get(a) ?? 0; if (!n) continue; if (n > 1) { this.abajo.set(a, n - 1); continue; } this.abajo.delete(a); if (a === 'fuego') this.fuego = false; else if (a === 'usar') this.usar = false; else if (a === 'apuntar' && ajustes.mantener) this.apuntar = false; else if (a === 'agachar' && ajustes.manteneragachado) this.pulsos.add('agachar');
    }
  }
  private va(a: Accion) { return this.abajo.has(a) ? 1 : 0; }

  // ---------- Palanca táctil ----------
  private moverPalanca(e: PointerEvent) {
    let x = e.clientX - this.ox, y = e.clientY - this.oy; const d = Math.hypot(x, y), R = 50; this.correr = d > 72 && y < -Math.abs(x) * 0.8; if (d > R) { x *= R / d; y *= R / d; } this.perilla.style.transform = `translate(${x}px,${y}px)`; this.palanca.classList.toggle('correr', this.correr);
    const m = Math.min(1, Math.max(0, (d - 7) / (R - 7))), q = Math.hypot(x, y) || 1; this.movX = x / q * m; this.movY = y / q * m;
  }
  private soltarPalanca() { this.palancaId = -1; this.movX = this.movY = 0; this.correr = false; this.palanca.className = 'reposo'; this.palanca.style.left = this.palanca.style.top = this.perilla.style.transform = ''; }

  // ---------- Lo que lee el juego ----------
  /** Movimiento en ejes locales: x derecha, y adelante. */
  movimiento() {
    const kx = this.va('derecha') - this.va('izquierda'), ky = this.va('adelante') - this.va('atras'); if (kx || ky) { const n = Math.hypot(kx, ky); return { x: kx / n, y: ky / n, correr: !!this.va('correr') && ky > 0 && !(this.apuntar && (ajustes.mantener || this.conVisor)) }; }
    return { x: this.movX, y: -this.movY, correr: this.correr };
  }
  /** Contiene la respiración con el visor puesto. */
  get aliento() { return this.modo === 'raton' && this.abajo.has('correr'); }
  /** `f` reduce el giro cuando la imagen está ampliada. */
  mirada(apuntando: boolean, f = 1) {
    const raton = this.modo === 'raton', k = (raton ? .0037 * ajustes.sensraton : .0046 * ajustes.sens) / 100 * f, r = { x: this.dx * k, y: this.dy * k * (ajustes.invertir ? -1 : 1) * (raton ? 1 : .8) }; this.dx = this.dy = 0;
    if (raton && this.libre) { const n = performance.now(), dt = Math.min(.05, (n - this.tBorde) / 1000); this.tBorde = n; r.x += this.bx * dt * 2.2 * f; r.y += this.by * dt * 1.1 * f; }
    if (ajustes.giro === 2 || ajustes.giro === 1 && apuntando) { const g = ajustes.sensgiro / 100 * (apuntando ? .7 : 1) * Math.min(1, f / .7); r.x += this.giro.x * g; r.y += this.giro.y * g; } this.giro.x = this.giro.y = 0; return r;
  }
  pulso(n: string) { return this.pulsos.delete(n); }
  limpiar() { this.soltarPalanca(); this.miradas.clear(); this.pulsos.clear(); this.abajo.clear(); this.fuego = this.usar = this.apuntar = false; this.pedida = null; this.dx = this.dy = this.bx = this.by = 0; this.centrado = false; this.giro.soltar(); }
}
