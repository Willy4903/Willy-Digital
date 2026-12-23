/** Tablero 2D visto desde arriba: se dibuja en baja resolución y se amplía sin suavizado. */
import { COLS, ENEMY_SPAWNS, H, PLAYER_SPAWNS, REGIONS, ROWS, W } from '../config';
import type { Game, Tank } from '../sim/game';
import { Cell, type GameEvent } from '../types';
import {
  beaconSprite, brickSprite, bushSprite, canvas, iceSprite, POWER_COLOR, powerSprite, steelSprite, tankSprite, waterSprite,
} from './sprites';

/** Píxeles de arte por celda de la simulación (una casilla mide 16). */
const PX = 8;
const BW = W * PX;
const BH = H * PX;
const FRAME = 6;

interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
interface Burst { x: number; y: number; t: number; dur: number; r: number; color?: string }

export class View {
  readonly canvas: HTMLCanvasElement;
  /** Fracción de la altura reservada para el marcador superior. */
  topInset = 0.07;

  private ctx: CanvasRenderingContext2D;
  private board: HTMLCanvasElement;
  private b: CanvasRenderingContext2D;
  private terrain: HTMLCanvasElement;
  private bushes: HTMLCanvasElement;
  private game: Game | null = null;
  private region = 0;
  private gridVersion = -1;
  private time = 0;
  private shake = 0;
  private editing = false;
  private particles: Particle[] = [];
  private bursts: Burst[] = [];
  private scale = 1;
  private ox = 0;
  private oy = 0;

  constructor(el: HTMLCanvasElement) {
    this.canvas = el;
    const ctx = el.getContext('2d');
    if (!ctx) throw new Error('canvas 2d no disponible');
    this.ctx = ctx;
    [this.board, this.b] = canvas(BW, BH);
    this.terrain = canvas(BW, BH)[0];
    this.bushes = canvas(BW, BH)[0];
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round((this.canvas.clientWidth || window.innerWidth) * dpr);
    const h = Math.round((this.canvas.clientHeight || window.innerHeight) * dpr);
    this.canvas.width = w;
    this.canvas.height = h;
    const top = Math.round(h * this.topInset);
    const fit = Math.min(w / (BW + FRAME * 2), (h - top) / (BH + FRAME * 2));
    // Escala entera (píxeles parejos) salvo que desperdicie demasiado espacio.
    this.scale = Math.floor(fit) >= 1 && Math.floor(fit) / fit > 0.86 ? Math.floor(fit) : fit;
    this.ox = Math.round((w - BW * this.scale) / 2);
    this.oy = Math.round(top + (h - top - BH * this.scale) / 2);
    this.ctx.imageSmoothingEnabled = false;
  }

  load(game: Game, region: number): void {
    this.game = game;
    this.region = region;
    this.gridVersion = -1;
    this.particles = [];
    this.bursts = [];
    this.shake = 0;
  }

  setEditing(on: boolean): void {
    this.editing = on;
  }

  /** Casilla bajo el puntero (para el editor). */
  pick(clientX: number, clientY: number): [number, number] | null {
    const r = this.canvas.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * this.canvas.width;
    const y = ((clientY - r.top) / r.height) * this.canvas.height;
    const c = Math.floor((x - this.ox) / (this.scale * PX * 2));
    const row = Math.floor((y - this.oy) / (this.scale * PX * 2));
    return c >= 0 && row >= 0 && c < COLS && row < ROWS ? [c, row] : null;
  }

  private debris(x: number, y: number, color: string, n: number, speed: number, size = 2): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random());
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.35, color, size });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  private burst(x: number, y: number, r: number, dur: number, color?: string): void {
    this.bursts.push({ x, y, r, dur, color, t: 0 });
  }

  handle(events: GameEvent[]): void {
    const brick = REGIONS[this.region].brick;
    for (const ev of events) {
      switch (ev.type) {
        case 'shot':
          this.burst(ev.x * PX, ev.y * PX, 4, 0.1);
          break;
        case 'brick':
          for (const [x, y] of ev.cells) this.debris((x + 0.5) * PX, (y + 0.5) * PX, brick, 5, 45);
          break;
        case 'steel':
          for (const [x, y] of ev.cells) this.debris((x + 0.5) * PX, (y + 0.5) * PX, '#cfd8e3', 5, 55);
          this.burst(ev.x * PX, ev.y * PX, 4, 0.12, '#ffffff');
          break;
        case 'hit':
          this.burst(ev.x * PX, ev.y * PX, 5, 0.18);
          break;
        case 'explode':
          this.burst(ev.x * PX, ev.y * PX, ev.big ? 18 : 13, 0.45);
          this.debris(ev.x * PX, ev.y * PX, '#ffd257', ev.big ? 26 : 16, 75);
          this.shake = Math.min(3, this.shake + (ev.big ? 2 : 1));
          break;
        case 'spawn':
          this.burst(ev.x * PX, ev.y * PX, 11, 0.6, '#8ff6ff');
          break;
        case 'power':
          this.burst(ev.x * PX, ev.y * PX, ev.kind === 'onda' ? BW : 20, ev.kind === 'onda' ? 0.7 : 0.4, POWER_COLOR[ev.kind]);
          break;
        case 'baseDown':
          this.burst(ev.x * PX, ev.y * PX, 30, 0.8);
          this.debris(ev.x * PX, ev.y * PX, '#7ff5ff', 60, 90, 3);
          this.shake = 4;
          break;
      }
    }
  }

  private buildLayers(game: Game): void {
    const region = REGIONS[this.region];
    const low = this.terrain.getContext('2d')!;
    const high = this.bushes.getContext('2d')!;
    low.fillStyle = region.ground;
    low.fillRect(0, 0, BW, BH);
    low.fillStyle = region.ground2;
    for (let i = 0; i < 420; i++) low.fillRect((i * 83) % BW, (i * 47 + (i % 7) * 13) % BH, 1, 1);
    high.clearRect(0, 0, BW, BH);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = game.cells[y * W + x];
        if (c === Cell.Brick) low.drawImage(brickSprite(region.brick, y % 2), x * PX, y * PX);
        else if (c === Cell.Steel) low.drawImage(steelSprite(), x * PX, y * PX);
        else if (c === Cell.Ice) low.drawImage(iceSprite(), x * PX, y * PX);
        else if (c === Cell.Bush) high.drawImage(bushSprite(region.leaf, (x + y) % 2), x * PX, y * PX);
      }
    }
  }

  private drawTank(t: Tank, frozen: boolean): void {
    const b = this.b;
    const x = Math.round(t.x * PX);
    const y = Math.round(t.y * PX);
    const blink = (hz: number) => Math.floor(this.time * hz) % 2 === 0;
    if (t.spawning > 0) {
      const r = 2 + Math.floor((t.spawning * 14) % 6);
      b.fillStyle = blink(12) ? '#ffffff' : '#8ff6ff';
      b.fillRect(x + 7, y + 8 - r, 2, r * 2);
      b.fillRect(x + 8 - r, y + 7, r * 2, 2);
      return;
    }
    let tone = t.player === 0 ? 'p1' : t.player === 1 ? 'p2' : t.kind === 'coloso' ? `coloso${Math.max(1, Math.min(4, t.hp))}` : t.kind;
    if (t.player < 0 && frozen) tone = 'hielo';
    if (t.carrier && blink(5)) tone = 'alerta';
    if (t.stun > 0 && blink(10)) tone = 'aturdido';
    b.save();
    b.translate(x + 8, y + 8);
    b.rotate((t.dir * Math.PI) / 2);
    b.drawImage(tankSprite(t.kind, tone, t.moving ? Math.floor(this.time * 14) % 2 : 0), -8, -8);
    b.restore();
    if (t.shield > 0 && (t.shield > 2 || blink(8))) {
      b.strokeStyle = blink(14) ? '#ffffff' : '#8ff6ff';
      b.lineWidth = 1;
      b.setLineDash([3, 2]);
      b.strokeRect(x - 0.5, y - 0.5, 17, 17);
      b.setLineDash([]);
    }
  }

  private drawBoard(game: Game, dt: number): void {
    const b = this.b;
    if (game.gridVersion !== this.gridVersion) {
      this.gridVersion = game.gridVersion;
      this.buildLayers(game);
    }
    b.drawImage(this.terrain, 0, 0);
    const wave = Math.floor(this.time * 2.5) % 4;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (game.cells[y * W + x] === Cell.Water) b.drawImage(waterSprite(wave), x * PX, y * PX);
      }
    }
    b.drawImage(beaconSprite(game.baseAlive, Math.floor(this.time * 3) % 2), game.base[0] * PX * 2, game.base[1] * PX * 2);
    for (const t of game.tanks) if (t.alive) this.drawTank(t, game.frozen > 0);
    for (const s of game.bullets) {
      const vertical = s.dir % 2 === 0;
      b.fillStyle = s.player >= 0 ? '#fff6b0' : '#ff9a6c';
      b.fillRect(Math.round(s.x * PX) - (vertical ? 1 : 3), Math.round(s.y * PX) - (vertical ? 3 : 1), vertical ? 3 : 5, vertical ? 5 : 3);
    }
    b.drawImage(this.bushes, 0, 0);
    for (const p of game.powerUps) {
      if (p.ttl > 4 || Math.floor(this.time * 8) % 2 === 0) {
        b.drawImage(powerSprite(p.kind), p.x * PX, p.y * PX + Math.round(Math.sin(this.time * 5)));
      }
    }
    // Flecha sobre cada jugador para no perderlo bajo la vegetación.
    for (const t of game.tanks) {
      if (t.player < 0 || !t.alive || t.spawning > 0) continue;
      const x = Math.round(t.x * PX) + 8;
      const y = Math.max(0, Math.round(t.y * PX) - 6 + Math.round(Math.sin(this.time * 5)));
      b.fillStyle = t.player ? '#7dfbe0' : '#ffc21f';
      b.fillRect(x - 3, y, 6, 1);
      b.fillRect(x - 2, y + 1, 4, 1);
      b.fillRect(x - 1, y + 2, 2, 1);
    }
    this.drawEffects(dt);
    if (this.editing) this.drawGuides();
  }

  private drawEffects(dt: number): void {
    const b = this.b;
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      b.fillStyle = p.color;
      b.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const e of this.bursts) {
      e.t += dt;
      const k = Math.min(1, e.t / e.dur);
      const r = Math.max(1, e.r * (0.3 + 0.7 * k));
      if (e.color) {
        // Anillo de puntos.
        b.fillStyle = e.color;
        const n = Math.min(120, Math.max(12, Math.round(r)));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          b.fillRect(Math.round(e.x + Math.cos(a) * r) - 1, Math.round(e.y + Math.sin(a) * r) - 1, 2, 2);
        }
      } else {
        const rings: Array<[number, string]> = [[1, '#e2462f'], [0.72, '#ff9a2a'], [0.45, '#ffe066'], [0.22, '#ffffff']];
        for (const [f, color] of rings) {
          if (k > 0.55 && f < (k - 0.55) * 2) continue;
          const s = r * f;
          b.fillStyle = color;
          b.fillRect(Math.round(e.x - s), Math.round(e.y - s * 0.5), Math.round(s * 2), Math.round(s));
          b.fillRect(Math.round(e.x - s * 0.5), Math.round(e.y - s), Math.round(s), Math.round(s * 2));
        }
      }
    }
    this.bursts = this.bursts.filter((e) => e.t < e.dur);
    this.shake = Math.max(0, this.shake - dt * 12);
  }

  private drawGuides(): void {
    const b = this.b;
    b.fillStyle = 'rgba(255,255,255,0.18)';
    for (let c = 1; c < COLS; c++) b.fillRect(c * PX * 2, 0, 1, BH);
    for (let r = 1; r < ROWS; r++) b.fillRect(0, r * PX * 2, BW, 1);
    const marks: Array<[[number, number], string]> = [
      ...ENEMY_SPAWNS.map((p): [[number, number], string] => [p, '#ff5a3c']),
      ...PLAYER_SPAWNS.map((p, i): [[number, number], string] => [p, i ? '#8b5cf6' : '#14a89a']),
    ];
    for (const [[c, r], color] of marks) {
      b.strokeStyle = color;
      b.lineWidth = 2;
      b.strokeRect(c * PX * 2 + 3, r * PX * 2 + 3, 10, 10);
    }
  }

  /** Actualiza la imagen. `dt` es 0 mientras la partida está en pausa. */
  render(dt: number): void {
    const game = this.game;
    if (!game) return;
    this.time += dt;
    this.drawBoard(game, dt);
    const g = this.ctx;
    const s = this.scale;
    const region = REGIONS[this.region];
    g.fillStyle = '#05070d';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const jitter = () => (dt > 0 ? Math.round((Math.random() - 0.5) * this.shake) * s : 0);
    const x = this.ox + jitter();
    const y = this.oy + jitter();
    // Marco con remaches.
    g.fillStyle = region.frame;
    g.fillRect(x - FRAME * s, y - FRAME * s, (BW + FRAME * 2) * s, (BH + FRAME * 2) * s);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let i = 0; i <= BW; i += 16) {
      for (const yy of [-4, BH + 2]) g.fillRect(x + i * s - s, y + yy * s, 2 * s, 2 * s);
    }
    for (let i = 0; i <= BH; i += 16) {
      for (const xx of [-4, BW + 2]) g.fillRect(x + xx * s, y + i * s - s, 2 * s, 2 * s);
    }
    g.drawImage(this.board, x, y, BW * s, BH * s);
  }
}
