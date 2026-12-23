/** Teclado, mandos (Gamepad API) y controles táctiles unificados en PlayerCommand. */
import type { Dir, PlayerCommand } from '../types';

const WASD: Record<string, Dir> = { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 };
const ARROWS: Record<string, Dir> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
const FIRE_SOLO = ['Space', 'Enter', 'KeyJ', 'NumpadEnter'];
const FIRE_P1 = ['Space', 'KeyJ', 'KeyF'];
const FIRE_P2 = ['Enter', 'NumpadEnter', 'Numpad0', 'ControlRight', 'KeyL'];

interface Pad {
  dir: Dir | null;
  fire: boolean;
}

export class Input {
  players: 1 | 2 = 1;
  enabled = false;
  onPause: () => void = () => {};
  onMenuPad: (action: 'prev' | 'next' | 'ok' | 'back') => void = () => {};
  private keys: string[] = [];
  /** Pulsaciones breves que no deben perderse entre dos pasos de la simulación. */
  private tapped = new Set<string>();
  private touch: Pad[] = [{ dir: null, fire: false }, { dir: null, fire: false }];
  private fireTap = [false, false];
  private padPrev: boolean[][] = [];
  private root: HTMLElement;
  readonly isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  constructor(root: HTMLElement) {
    this.root = root;
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) this.onPause();
        return;
      }
      if (!this.enabled) return;
      if (e.code in WASD || e.code in ARROWS || FIRE_SOLO.includes(e.code) || FIRE_P2.includes(e.code)) e.preventDefault();
      if (!this.keys.includes(e.code)) this.keys.push(e.code);
      this.tapped.add(e.code);
    });
    addEventListener('keyup', (e) => {
      this.keys = this.keys.filter((k) => k !== e.code);
    });
    addEventListener('blur', () => this.reset());
  }

  reset(): void {
    this.keys = [];
    this.tapped.clear();
    this.touch.forEach((t) => {
      t.dir = null;
      t.fire = false;
    });
    this.fireTap = [false, false];
    this.root.querySelectorAll<HTMLElement>('.knob').forEach((k) => (k.style.transform = ''));
  }

  /**
   * Controles táctiles. Con un jugador, la mitad izquierda entera es joystick
   * (aparece donde se apoya el pulgar) y la derecha entera dispara. Con dos,
   * cada uno tiene su joystick y su botón.
   */
  build(players: 1 | 2, showTouch: boolean): void {
    this.players = players;
    this.reset();
    this.root.innerHTML = '';
    if (!showTouch) return;
    const add = (tag: string, cls: string, text = '') => {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = text;
      this.root.append(el);
      return el;
    };
    const two = players === 2;
    for (let p = 0; p < players; p++) {
      const side = p === 1 ? 'right' : 'left';
      const stick = add('div', `stick ${side}`);
      stick.innerHTML = '<div class="knob"></div>';
      const fire = add('div', `fire ${two ? `two ${side}` : 'right'}`, two ? `FUEGO ${p + 1}` : 'FUEGO');
      this.bindStick(two ? stick : add('div', 'zone left'), stick, p, !two);
      this.bindFire(two ? fire : add('div', 'zone right'), fire, p);
    }
    // Safari: sin esto aparecen la lupa, el zoom por doble toque y el arrastre de página.
    for (const el of this.root.children) el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }

  private bindStick(area: HTMLElement, stick: HTMLElement, p: number, floating: boolean): void {
    const knob = stick.firstElementChild as HTMLElement;
    const t = this.touch[p];
    let pointer: number | null = null;
    let cx = 0;
    let cy = 0;
    let max = 40;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        // El centro sigue al pulgar: invertir la marcha responde de inmediato.
        const pull = floating ? 1 - max / len : 0;
        cx += dx * pull;
        cy += dy * pull;
        dx *= max / len;
        dy *= max / len;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      if (len < 9) {
        t.dir = null;
        return;
      }
      // Histéresis para que las diagonales no alternen de dirección.
      const horizontal = t.dir === 1 || t.dir === 3 ? Math.abs(dx) * 1.3 > Math.abs(dy) : Math.abs(dx) > Math.abs(dy) * (t.dir === null ? 1 : 1.3);
      t.dir = (horizontal ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0) as Dir;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      t.dir = null;
      knob.style.transform = '';
      stick.style.transform = '';
      stick.classList.remove('on');
    };
    area.addEventListener('pointerdown', (e) => {
      if (pointer !== null) return;
      pointer = e.pointerId;
      area.setPointerCapture(e.pointerId);
      stick.style.transform = '';
      const r = stick.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      max = floating ? 28 : r.width * 0.32;
      if (floating) {
        stick.style.transform = `translate(${e.clientX - cx}px, ${e.clientY - cy}px)`;
        cx = e.clientX;
        cy = e.clientY;
      }
      stick.classList.add('on');
      move(e);
    });
    area.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) area.addEventListener(type, end);
  }

  private bindFire(area: HTMLElement, button: HTMLElement, p: number): void {
    area.addEventListener('pointerdown', (e) => {
      this.touch[p].fire = true;
      this.fireTap[p] = true;
      button.classList.add('on');
      area.setPointerCapture(e.pointerId);
    });
    const off = () => {
      this.touch[p].fire = false;
      button.classList.remove('on');
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) area.addEventListener(type, off);
  }

  private gamepad(i: number): Pad {
    const gp = navigator.getGamepads?.()[i];
    if (!gp) return { dir: null, fire: false };
    const b = (n: number) => !!gp.buttons[n]?.pressed;
    const ax = gp.axes[0] ?? 0;
    const ay = gp.axes[1] ?? 0;
    let dir: Dir | null = b(12) ? 0 : b(15) ? 1 : b(13) ? 2 : b(14) ? 3 : null;
    if (dir === null && Math.hypot(ax, ay) > 0.45) dir = (Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 1 : 3) : ay > 0 ? 2 : 0) as Dir;
    return { dir, fire: b(0) || b(2) || b(7) };
  }

  /** Llamar una vez por cuadro: pausa con Start y navegación de menús. */
  poll(): void {
    const pads = navigator.getGamepads?.() ?? [];
    for (let i = 0; i < Math.min(2, pads.length); i++) {
      const gp = pads[i];
      if (!gp) continue;
      const now = gp.buttons.map((b) => b.pressed);
      const prev = this.padPrev[i] ?? [];
      const edge = (n: number) => now[n] && !prev[n];
      if (edge(9)) this.onPause();
      if (!this.enabled) {
        if (edge(12) || edge(14)) this.onMenuPad('prev');
        if (edge(13) || edge(15)) this.onMenuPad('next');
        if (edge(0)) this.onMenuPad('ok');
        if (edge(1)) this.onMenuPad('back');
      }
      this.padPrev[i] = now;
    }
  }

  private keyboard(map: Array<Record<string, Dir>>, fire: string[]): Pad {
    let dir: Dir | null = null;
    // Manda la última dirección pulsada.
    const all = [...this.tapped, ...this.keys];
    for (let i = all.length - 1; i >= 0 && dir === null; i--) {
      for (const m of map) if (all[i] in m) dir = m[all[i]];
    }
    return { dir, fire: fire.some((k) => this.keys.includes(k) || this.tapped.has(k)) };
  }

  commands(): PlayerCommand[] {
    const solo = this.players === 1;
    const out = [0, 1].map((p) => {
      const kb = solo
        ? p === 0 ? this.keyboard([WASD, ARROWS], FIRE_SOLO) : { dir: null, fire: false }
        : p === 0 ? this.keyboard([WASD], FIRE_P1) : this.keyboard([ARROWS], FIRE_P2);
      const pad = p < this.players ? this.gamepad(p) : { dir: null, fire: false };
      const t = this.touch[p];
      return { dir: t.dir ?? kb.dir ?? pad.dir, fire: t.fire || this.fireTap[p] || kb.fire || pad.fire };
    });
    this.tapped.clear();
    this.fireTap = [false, false];
    return out;
  }
}
