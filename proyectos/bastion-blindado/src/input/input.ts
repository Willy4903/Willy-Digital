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

  /** Dibuja los controles táctiles; con dos jugadores se reparten la pantalla. */
  build(players: 1 | 2, showTouch: boolean): void {
    this.players = players;
    this.reset();
    this.root.innerHTML = '';
    if (!showTouch) return;
    const two = players === 2;
    for (let p = 0; p < players; p++) {
      const right = two && p === 1;
      const stick = document.createElement('div');
      stick.className = `stick ${right ? 'right' : 'left'}`;
      stick.innerHTML = '<div class="knob"></div>';
      const fire = document.createElement('button');
      fire.className = `fire ${two ? `two ${right ? 'right' : 'left'}` : 'right'}`;
      fire.textContent = two ? `FUEGO ${p + 1}` : 'FUEGO';
      this.root.append(stick, fire);
      this.bindStick(stick, p);
      this.bindFire(fire, p);
    }
  }

  private bindStick(el: HTMLElement, p: number): void {
    const knob = el.firstElementChild as HTMLElement;
    let pointer: number | null = null;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      const max = r.width * 0.32;
      const k = len > max ? max / len : 1;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      const t = this.touch[p];
      if (len < r.width * 0.1) {
        t.dir = null;
        return;
      }
      // Histéresis para que las diagonales no alternen de dirección.
      const horizontal = t.dir === 1 || t.dir === 3 ? Math.abs(dx) * 1.3 > Math.abs(dy) : Math.abs(dx) > Math.abs(dy) * 1.3;
      t.dir = (horizontal ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0) as Dir;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      this.touch[p].dir = null;
      knob.style.transform = '';
    };
    el.addEventListener('pointerdown', (e) => {
      pointer = e.pointerId;
      el.setPointerCapture(e.pointerId);
      move(e);
      e.preventDefault();
    });
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }

  private bindFire(el: HTMLElement, p: number): void {
    const off = () => (this.touch[p].fire = false);
    el.addEventListener('pointerdown', (e) => {
      this.touch[p].fire = true;
      this.fireTap[p] = true;
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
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
