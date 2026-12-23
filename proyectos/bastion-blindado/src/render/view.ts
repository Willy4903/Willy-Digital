/** Tablero visto desde arriba, dibujado a la resolución real de la pantalla. */
import { COLS, ENEMY_SPAWNS, H, PLAYER_SPAWNS, REGIONS, ROWS, W } from '../config';
import type { Game, Tank } from '../sim/game';
import { Cell, type Dir, type GameEvent } from '../types';
import {
  beaconArt, brickArt, bushArt, clearArt, hullArt, iceArt, POWER_COLOR, powerArt, shadowOf, steelArt, TANK_CANVAS,
  TREAD_FRAMES, turretArt, WATER_FRAMES, waterArt, type Art,
} from './art';

/** Unidades del tablero por celda de la simulación (una casilla mide 16). */
const U = 8;
const BW = W * U;
const BH = H * U;

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; spin: number }
interface Smoke { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; shade: number }
interface Burst { kind: 'fire' | 'ring' | 'spark'; x: number; y: number; t: number; dur: number; r: number; color: string }
interface Pose { hull: number; turret: number; recoil: number; tread: number; smoke: number }

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const angleOf = (d: Dir) => (d * Math.PI) / 2;
const approach = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);

export class View {
  readonly canvas: HTMLCanvasElement;
  /** Fracción de la altura reservada para el marcador superior. */
  topInset = 0.07;
  /** En vertical el tablero va arriba y los controles quedan debajo. */
  alignTop = false;
  /** Grosor del marco; en teléfonos se reduce para agrandar el tablero. */
  frame = 6;

  private g: CanvasRenderingContext2D;
  private ground = document.createElement('canvas');
  private terrain = document.createElement('canvas');
  /** Celdas ya dibujadas, para repintar solo las que cambian. */
  private drawn = new Uint8Array(W * H);
  private bushes = document.createElement('canvas');
  private game: Game | null = null;
  private region = 0;
  private gridVersion = -1;
  private time = 0;
  private shake = 0;
  private editing = false;
  private poses = new Map<number, Pose>();
  private particles: Particle[] = [];
  private smoke: Smoke[] = [];
  private bursts: Burst[] = [];
  private scorches: Array<{ x: number; y: number; r: number }> = [];
  private scale = 1;
  private ox = 0;
  private oy = 0;

  constructor(el: HTMLCanvasElement) {
    this.canvas = el;
    const g = el.getContext('2d');
    if (!g) throw new Error('canvas 2d no disponible');
    this.g = g;
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round((this.canvas.clientWidth || window.innerWidth) * dpr);
    const h = Math.round((this.canvas.clientHeight || window.innerHeight) * dpr);
    this.canvas.width = w;
    this.canvas.height = h;
    const top = Math.round(h * this.topInset);
    const scale = Math.min(w / (BW + this.frame * 2), (h - top) / (BH + this.frame * 2));
    this.ox = Math.round((w - BW * scale) / 2);
    this.oy = Math.round(this.alignTop ? top + this.frame * scale : top + (h - top - BH * scale) / 2);
    if (scale !== this.scale) {
      this.scale = scale;
      clearArt();
      this.gridVersion = -1;
    }
  }

  load(game: Game, region: number): void {
    this.game = game;
    this.region = region;
    this.gridVersion = -1;
    this.poses.clear();
    this.particles = [];
    this.smoke = [];
    this.bursts = [];
    this.scorches = [];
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
    const c = Math.floor((x - this.ox) / (this.scale * U * 2));
    const row = Math.floor((y - this.oy) / (this.scale * U * 2));
    return c >= 0 && row >= 0 && c < COLS && row < ROWS ? [c, row] : null;
  }

  // ---------- Efectos ----------

  private debris(x: number, y: number, color: string, n: number, speed: number, size = 1.6): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random());
      const life = 0.3 + Math.random() * 0.45;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, size: size * (0.5 + Math.random()), spin: Math.random() * 12 });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  private puff(x: number, y: number, size: number, life: number, shade: number, speed = 6): void {
    this.smoke.push({ x, y, vx: (Math.random() - 0.5) * speed, vy: (Math.random() - 0.5) * speed - 3, life, max: life, size, shade });
    if (this.smoke.length > 120) this.smoke.shift();
  }

  private burst(kind: Burst['kind'], x: number, y: number, r: number, dur: number, color = '#ffffff'): void {
    this.bursts.push({ kind, x, y, r, dur, color, t: 0 });
  }

  private explode(x: number, y: number, k: number): void {
    this.burst('fire', x, y, 15 * k, 0.5);
    this.burst('ring', x, y, 20 * k, 0.4, '#ffdca0');
    this.debris(x, y, '#ffb347', Math.round(14 * k), 80, 1.1);
    this.debris(x, y, '#2e3036', Math.round(12 * k), 55, 2);
    for (let i = 0; i < 8 * k; i++) this.puff(x + (Math.random() - 0.5) * 9, y + (Math.random() - 0.5) * 9, 7 * k, 0.8 + Math.random() * 0.6, 45, 14);
    this.scorches.push({ x, y, r: 9 * k });
    if (this.scorches.length > 24) this.scorches.shift();
  }

  handle(events: GameEvent[]): void {
    const brick = REGIONS[this.region].brick;
    for (const ev of events) {
      switch (ev.type) {
        case 'shot': {
          const pose = this.poses.get(ev.owner);
          if (pose) pose.recoil = 1;
          const a = angleOf(ev.dir) - Math.PI / 2;
          const x = ev.x * U + Math.cos(a) * 3;
          const y = ev.y * U + Math.sin(a) * 3;
          this.burst('spark', x, y, 6, 0.11);
          this.puff(x, y, 3.5, 0.4, 150);
          break;
        }
        case 'brick':
          for (const [x, y] of ev.cells) this.debris((x + 0.5) * U, (y + 0.5) * U, brick, 6, 45, 2);
          this.puff(ev.x * U, ev.y * U, 6, 0.5, 130);
          break;
        case 'steel':
          for (const [x, y] of ev.cells) this.debris((x + 0.5) * U, (y + 0.5) * U, '#b9c3ce', 6, 55, 2);
          this.burst('spark', ev.x * U, ev.y * U, 5, 0.14);
          this.debris(ev.x * U, ev.y * U, '#ffe9a8', 6, 70, 0.7);
          break;
        case 'hit':
          this.burst('spark', ev.x * U, ev.y * U, 6, 0.16);
          this.debris(ev.x * U, ev.y * U, '#ffd58a', 5, 60, 0.7);
          break;
        case 'explode':
          this.explode(ev.x * U, ev.y * U, ev.big ? 1.35 : 1);
          this.shake = Math.min(3, this.shake + (ev.big ? 2 : 1));
          break;
        case 'spawn':
          this.burst('ring', ev.x * U, ev.y * U, 13, 0.6, '#8ff6ff');
          break;
        case 'power':
          this.burst('ring', ev.x * U, ev.y * U, ev.kind === 'onda' ? BW : 22, ev.kind === 'onda' ? 0.7 : 0.45, POWER_COLOR[ev.kind]);
          break;
        case 'baseDown':
          this.explode(ev.x * U, ev.y * U, 2);
          this.debris(ev.x * U, ev.y * U, '#7ff5ff', 50, 90, 2);
          this.shake = 4;
          break;
      }
    }
  }

  // ---------- Capas fijas ----------

  private buildLayers(game: Game): void {
    const s = this.scale;
    const region = REGIONS[this.region];
    for (const c of [this.ground, this.terrain, this.bushes]) {
      c.width = Math.ceil(BW * s);
      c.height = Math.ceil(BH * s);
    }
    const low = this.ground.getContext('2d')!;
    const high = this.bushes.getContext('2d')!;
    low.setTransform(s, 0, 0, s, 0, 0);
    high.setTransform(s, 0, 0, s, 0, 0);

    // Suelo: manchas amplias, grava y piedras.
    low.fillStyle = region.ground;
    low.fillRect(0, 0, BW, BH);
    for (let i = 0; i < 70; i++) {
      const x = hash(i) * BW;
      const y = hash(i + 200) * BH;
      const r = 14 + hash(i + 400) * 30;
      const k = low.createRadialGradient(x, y, 0, x, y, r);
      k.addColorStop(0, i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.2)');
      k.addColorStop(1, 'rgba(0,0,0,0)');
      low.fillStyle = k;
      low.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 1500; i++) {
      low.fillStyle = i % 3 ? region.ground2 : 'rgba(0,0,0,0.35)';
      low.globalAlpha = 0.25 + hash(i + 9) * 0.6;
      low.beginPath();
      low.arc(hash(i * 1.3) * BW, hash(i * 2.1 + 5) * BH, 0.2 + hash(i + 77) ** 3 * 0.9, 0, 7);
      low.fill();
    }
    low.globalAlpha = 1;

    const each = (type: Cell, f: (x: number, y: number) => void) => {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (game.cells[y * W + x] === type) f(x, y);
    };
    const quarter = (img: Art, x: number, y: number) => {
      const h = img.width / 2;
      low.drawImage(img, (x % 2) * h, (y % 2) * h, h, h, x * U, y * U, U + 0.1, U + 0.1);
    };
    each(Cell.Ice, (x, y) => quarter(iceArt(s), x, y));

    high.shadowColor = 'rgba(0,0,0,0.5)';
    high.shadowBlur = 2 * s;
    high.shadowOffsetX = 0.8 * s;
    high.shadowOffsetY = 1.2 * s;
    each(Cell.Bush, (x, y) => high.drawImage(bushArt(region.leaf, Math.floor(hash(y * W + x + 3) * 4), s), x * U - 3, y * U - 3, 14, 14));
    high.shadowColor = 'transparent';
    this.drawWalls(game, 0, 0, W, H);
    this.drawn.set(game.cells);
  }

  /** Repinta suelo, sombras y muros dentro de un rectángulo de celdas. */
  private drawWalls(game: Game, x0: number, y0: number, x1: number, y1: number): void {
    const s = this.scale;
    const g = this.terrain.getContext('2d')!;
    // Recorte en píxeles enteros para no dejar costuras.
    const px = Math.floor(x0 * U * s);
    const py = Math.floor(y0 * U * s);
    const pw = Math.min(this.terrain.width, Math.ceil(x1 * U * s)) - px;
    const ph = Math.min(this.terrain.height, Math.ceil(y1 * U * s)) - py;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath();
    g.rect(px, py, pw, ph);
    g.clip();
    g.drawImage(this.ground, px, py, pw, ph, px, py, pw, ph);
    g.setTransform(s, 0, 0, s, 0, 0);
    const each = (f: (x: number, y: number, c: Cell) => void) => {
      for (let y = Math.max(0, y0 - 1); y < Math.min(H, y1 + 1); y++) {
        for (let x = Math.max(0, x0 - 1); x < Math.min(W, x1 + 1); x++) {
          const c = game.cells[y * W + x];
          if (c === Cell.Brick || c === Cell.Steel) f(x, y, c);
        }
      }
    };
    g.fillStyle = 'rgba(0,0,0,0.42)';
    each((x, y) => g.fillRect(x * U + 1.4, y * U + 1.8, U, U));
    const steel = steelArt(s);
    const h = steel.width / 2;
    each((x, y, c) => {
      if (c === Cell.Steel) g.drawImage(steel, (x % 2) * h, (y % 2) * h, h, h, x * U, y * U, U + 0.1, U + 0.1);
      else g.drawImage(brickArt(REGIONS[this.region].brick, (y % 2) + 2 * Math.floor(hash(y * W + x) * 3), s), x * U, y * U, U + 0.05, U + 0.05);
    });
    g.restore();
  }

  /** Actualiza solo lo que cambió desde el último cuadro. */
  private patchLayers(game: Game): void {
    const wall = (c: number) => c === Cell.Empty || c === Cell.Brick || c === Cell.Steel;
    const changed: number[] = [];
    for (let i = 0; i < game.cells.length; i++) if (game.cells[i] !== this.drawn[i]) changed.push(i);
    if (changed.some((i) => !wall(game.cells[i]) || !wall(this.drawn[i]))) {
      this.buildLayers(game);
      return;
    }
    for (const i of changed) {
      const x = i % W;
      const y = Math.floor(i / W);
      this.drawWalls(game, x, y, Math.min(W, x + 2), Math.min(H, y + 2));
      this.drawn[i] = game.cells[i];
    }
  }

  private drawWater(game: Game): void {
    const g = this.g;
    const img = waterArt(Math.floor(this.time * 7) % WATER_FRAMES, this.scale);
    const h = img.width / 2;
    const water = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || game.cells[y * W + x] === Cell.Water;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (game.cells[y * W + x] !== Cell.Water) continue;
        const X = x * U;
        const Y = y * U;
        g.drawImage(img, (x % 2) * h, (y % 2) * h, h, h, X, Y, U + 0.1, U + 0.1);
        // Orilla: sombra arriba y a la izquierda, espuma en el resto.
        g.fillStyle = 'rgba(0,0,0,0.4)';
        if (!water(x, y - 1)) g.fillRect(X, Y, U, 1.3);
        if (!water(x - 1, y)) g.fillRect(X, Y, 1.1, U);
        g.fillStyle = 'rgba(200,235,250,0.35)';
        if (!water(x, y + 1)) g.fillRect(X, Y + U - 0.6, U, 0.6);
        if (!water(x + 1, y)) g.fillRect(X + U - 0.6, Y, 0.6, U);
      }
    }
  }

  // ---------- Vehículos ----------

  private blink(hz: number): boolean {
    return Math.floor(this.time * hz) % 2 === 0;
  }

  private toneOf(t: Tank, frozen: boolean): string {
    if (t.stun > 0 && this.blink(10)) return 'aturdido';
    if (t.player >= 0) return t.player ? 'p2' : 'p1';
    if (t.carrier && this.blink(4)) return 'alerta';
    if (frozen) return 'hielo';
    return t.kind === 'coloso' ? `coloso${Math.max(1, Math.min(4, t.hp))}` : t.kind;
  }

  private drawTank(t: Tank, frozen: boolean, dt: number): void {
    const g = this.g;
    const cx = t.x * U + U;
    const cy = t.y * U + U;
    const target = angleOf(t.dir);
    let pose = this.poses.get(t.id);
    if (!pose) this.poses.set(t.id, (pose = { hull: target, turret: target, recoil: 0, tread: 0, smoke: 0 }));
    pose.hull = approach(pose.hull, target, dt * 20);
    pose.turret = approach(pose.turret, target, dt * 12);
    pose.recoil = Math.max(0, pose.recoil - dt * 6);
    if (t.moving) pose.tread += dt * 22;

    if (t.spawning > 0) {
      const k = 0.5 + 0.5 * Math.sin(this.time * 18);
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 10);
      glow.addColorStop(0, `rgba(200,250,255,${0.5 + k * 0.4})`);
      glow.addColorStop(1, 'rgba(90,220,255,0)');
      g.fillStyle = glow;
      g.fillRect(cx - 10, cy - 10, 20, 20);
      return;
    }

    const px = 16 * this.scale;
    const size = 16 * TANK_CANVAS;
    const tone = this.toneOf(t, frozen);
    const frame = ((Math.floor(-pose.tread) % TREAD_FRAMES) + TREAD_FRAMES) % TREAD_FRAMES;
    const hull = hullArt(t.kind, tone, frame, px);
    const turret = turretArt(t.kind, tone, px);
    const part = (img: Art, angle: number, dx: number, dy: number, back = 0) => {
      g.save();
      g.translate(cx + dx, cy + dy);
      g.rotate(angle);
      g.drawImage(img, -size / 2, -size / 2 + back, size, size);
      g.restore();
    };
    const kick = pose.recoil * 1.3;
    g.globalAlpha = 0.42;
    part(shadowOf(hull, `sh${t.kind}`), pose.hull, 1.1, 1.5);
    g.globalAlpha = 1;
    part(hull, pose.hull, 0, 0);
    g.globalAlpha = 0.35;
    part(shadowOf(turret, `st${t.kind}`), pose.turret, 0.6, 0.9, kick);
    g.globalAlpha = 1;
    part(turret, pose.turret, 0, 0, kick);

    // Polvo al avanzar y humo del coloso dañado.
    pose.smoke -= dt;
    if (pose.smoke <= 0 && dt > 0) {
      const hurt = t.kind === 'coloso' && t.hp <= 2;
      if (hurt) this.puff(cx, cy + 2, 4.5, 0.9, 35);
      else if (t.moving) this.puff(cx - Math.cos(target - Math.PI / 2) * 7, cy - Math.sin(target - Math.PI / 2) * 7, 3, 0.45, 120, 4);
      pose.smoke = hurt ? 0.12 : 0.14;
    }

    if (t.shield > 0 && (t.shield > 2 || this.blink(8))) {
      const bubble = g.createRadialGradient(cx, cy, 6, cx, cy, 11);
      bubble.addColorStop(0, 'rgba(120,235,255,0)');
      bubble.addColorStop(0.8, 'rgba(120,235,255,0.28)');
      bubble.addColorStop(1, 'rgba(210,250,255,0.75)');
      g.fillStyle = bubble;
      g.beginPath();
      g.arc(cx, cy, 11 + Math.sin(this.time * 9) * 0.3, 0, 7);
      g.fill();
    }
  }

  private drawBullets(game: Game): void {
    const g = this.g;
    for (const s of game.bullets) {
      g.save();
      g.translate(s.x * U, s.y * U);
      g.rotate(angleOf(s.dir));
      const color = s.player >= 0 ? '255,236,150' : '255,140,90';
      const trail = g.createLinearGradient(0, 0, 0, 10);
      trail.addColorStop(0, `rgba(${color},0.7)`);
      trail.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = trail;
      g.fillRect(-0.8, 0, 1.6, 10);
      g.fillStyle = `rgb(${color})`;
      g.beginPath();
      g.ellipse(0, 0, 1.15, 2.4, 0, 0, 7);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(0, -0.5, 0.5, 1.3, 0, 0, 7);
      g.fill();
      g.restore();
    }
  }

  private drawBeacon(game: Game): void {
    const g = this.g;
    const x = game.base[0] * U * 2;
    const y = game.base[1] * U * 2;
    g.drawImage(beaconArt(game.baseAlive, this.scale), x, y, 16, 16);
    if (!game.baseAlive) return;
    const r = 11 + Math.sin(this.time * 3) * 1.5;
    const k = g.createRadialGradient(x + 8, y + 8, 0, x + 8, y + 8, r);
    k.addColorStop(0, 'rgba(110,240,255,0.42)');
    k.addColorStop(1, 'rgba(110,240,255,0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = k;
    g.fillRect(x + 8 - r, y + 8 - r, r * 2, r * 2);
    g.globalCompositeOperation = 'source-over';
  }

  private drawEffects(dt: number): void {
    const g = this.g;
    for (const p of this.smoke) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) continue;
      const t = 1 - p.life / p.max;
      const r = p.size * (0.5 + t);
      const k = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      k.addColorStop(0, `rgba(${p.shade},${p.shade},${p.shade},${0.45 * (1 - t)})`);
      k.addColorStop(1, `rgba(${p.shade},${p.shade},${p.shade},0)`);
      g.fillStyle = k;
      g.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }
    this.smoke = this.smoke.filter((p) => p.life > 0);

    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 2.5);
      p.vy *= Math.exp(-dt * 2.5);
      if (p.life <= 0) continue;
      g.save();
      g.globalAlpha = Math.min(1, (p.life / p.max) * 2);
      g.translate(p.x, p.y);
      g.rotate(p.spin * p.life);
      g.fillStyle = p.color;
      g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
      g.restore();
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    g.globalCompositeOperation = 'lighter';
    for (const e of this.bursts) {
      e.t += dt;
      const t = Math.min(1, e.t / e.dur);
      if (e.kind === 'ring') {
        g.globalAlpha = 1 - t;
        g.strokeStyle = e.color;
        g.lineWidth = 0.6 + 2 * (1 - t);
        g.beginPath();
        g.arc(e.x, e.y, Math.max(0.1, e.r * (0.2 + 0.8 * t)), 0, 7);
        g.stroke();
        g.globalAlpha = 1;
        continue;
      }
      const r = e.r * (e.kind === 'fire' ? 0.45 + 0.75 * Math.sqrt(t) : 1 - t * 0.4);
      const a = (1 - t) ** 0.8;
      const k = g.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
      k.addColorStop(0, `rgba(255,250,220,${a})`);
      k.addColorStop(0.3, `rgba(255,200,90,${a * 0.9})`);
      k.addColorStop(0.65, `rgba(235,95,25,${a * 0.6})`);
      k.addColorStop(1, 'rgba(120,20,0,0)');
      g.fillStyle = k;
      g.fillRect(e.x - r, e.y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'source-over';
    this.bursts = this.bursts.filter((e) => e.t < e.dur);
    this.shake = Math.max(0, this.shake - dt * 12);
  }

  private drawGuides(): void {
    const g = this.g;
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 0.35;
    g.beginPath();
    for (let c = 1; c < COLS; c++) {
      g.moveTo(c * U * 2, 0);
      g.lineTo(c * U * 2, BH);
    }
    for (let r = 1; r < ROWS; r++) {
      g.moveTo(0, r * U * 2);
      g.lineTo(BW, r * U * 2);
    }
    g.stroke();
    const marks: Array<[[number, number], string]> = [
      ...ENEMY_SPAWNS.map((p): [[number, number], string] => [p, '#ff5a3c']),
      ...PLAYER_SPAWNS.map((p, i): [[number, number], string] => [p, i ? '#8b5cf6' : '#14a89a']),
    ];
    g.lineWidth = 1.5;
    for (const [[c, r], color] of marks) {
      g.strokeStyle = color;
      g.beginPath();
      g.arc(c * U * 2 + 8, r * U * 2 + 8, 5, 0, 7);
      g.stroke();
    }
  }

  private drawFrame(): void {
    const g = this.g;
    const { frame } = REGIONS[this.region];
    g.fillStyle = frame;
    g.fillRect(-this.frame, -this.frame, BW + this.frame * 2, BH + this.frame * 2);
    const k = g.createLinearGradient(0, -this.frame, 0, BH + this.frame);
    k.addColorStop(0, 'rgba(255,255,255,0.22)');
    k.addColorStop(0.5, 'rgba(0,0,0,0.12)');
    k.addColorStop(1, 'rgba(0,0,0,0.4)');
    g.fillStyle = k;
    g.fillRect(-this.frame, -this.frame, BW + this.frame * 2, BH + this.frame * 2);
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.lineWidth = 1.2;
    g.strokeRect(-0.6, -0.6, BW + 1.2, BH + 1.2);
    if (this.frame < 6) return;
    const bolt = (x: number, y: number) => {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.beginPath();
      g.arc(x, y, 1.1, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.arc(x - 0.3, y - 0.3, 0.5, 0, 7);
      g.fill();
    };
    for (let x = 0; x <= BW; x += 16) for (const y of [-3.4, BH + 3.4]) bolt(x, y);
    for (let y = 16; y < BH; y += 16) for (const x of [-3.4, BW + 3.4]) bolt(x, y);
  }

  /** Actualiza la imagen. `dt` es 0 mientras la partida está en pausa. */
  render(dt: number): void {
    const game = this.game;
    if (!game) return;
    this.time += dt;
    if (game.gridVersion !== this.gridVersion) {
      const fresh = this.gridVersion < 0;
      this.gridVersion = game.gridVersion;
      if (fresh) this.buildLayers(game);
      else this.patchLayers(game);
    }
    const g = this.g;
    const s = this.scale;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#05070d';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const jitter = () => (dt > 0 ? (Math.random() - 0.5) * this.shake * s : 0);
    g.setTransform(s, 0, 0, s, this.ox + jitter(), this.oy + jitter());
    this.drawFrame();
    g.save();
    g.beginPath();
    g.rect(0, 0, BW, BH);
    g.clip();

    g.drawImage(this.terrain, 0, 0, this.terrain.width / s, this.terrain.height / s);
    this.drawWater(game);
    for (const m of this.scorches) {
      const k = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      k.addColorStop(0, 'rgba(0,0,0,0.5)');
      k.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = k;
      g.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
    }
    this.drawBeacon(game);
    const live = new Set<number>();
    for (const t of game.tanks) {
      if (!t.alive) continue;
      live.add(t.id);
      this.drawTank(t, game.frozen > 0, dt);
    }
    for (const id of this.poses.keys()) if (!live.has(id)) this.poses.delete(id);
    this.drawBullets(game);
    g.drawImage(this.bushes, 0, 0, this.bushes.width / s, this.bushes.height / s);
    for (const p of game.powerUps) {
      if (p.ttl <= 4 && !this.blink(8)) continue;
      const y = p.y * U + Math.sin(this.time * 4) * 0.8;
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.ellipse(p.x * U + 8.6, p.y * U + 15, 6, 2, 0, 0, 7);
      g.fill();
      g.drawImage(powerArt(p.kind, s), p.x * U, y, 16, 16);
    }
    // Flecha sobre cada jugador para no perderlo bajo la vegetación.
    for (const t of game.tanks) {
      if (t.player < 0 || !t.alive || t.spawning > 0) continue;
      const x = t.x * U + U;
      const y = Math.max(1, t.y * U - 7 + Math.sin(this.time * 5) * 0.8);
      g.fillStyle = t.player ? '#7dfbe0' : '#ffc21f';
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(x - 2.8, y);
      g.lineTo(x + 2.8, y);
      g.lineTo(x, y + 3);
      g.closePath();
      g.fill();
      g.stroke();
    }
    this.drawEffects(dt);
    if (this.editing) this.drawGuides();
    g.restore();
  }
}
