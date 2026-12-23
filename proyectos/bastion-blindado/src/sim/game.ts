/** Simulación del juego, sin dependencias gráficas. Unidades: celdas (media casilla). */
import { ENEMY_SPAWNS, ENEMY_STATS, EXTRA_LIFE_EVERY, H, PLAYER_SHOT, PLAYER_SPAWNS, PLAYER_SPEED, TANK, W } from '../config';
import { baseRing, buildGrid, idx } from '../levels/parse';
import { Cell, type Dir, type EnemyKind, type GameEvent, type LevelDef, type PlayerCommand, type PowerKind } from '../types';
import { DX, DY, findPath, positionCost } from './ai';

export interface Modifiers {
  infinite?: boolean;
  timeLimit?: number;
  oneLife?: boolean;
  onlyKind?: EnemyKind;
  noPowers?: boolean;
  exposedBase?: boolean;
}

export interface GameOptions {
  level: LevelDef;
  stage: number; // 0..34, fija la dificultad
  players: 1 | 2;
  lives?: number[];
  scores?: number[];
  upgrades?: number[];
  mods?: Modifiers;
  seed?: number;
}

export interface Tank {
  id: number;
  player: number; // -1 para enemigos
  kind: EnemyKind | 'player';
  x: number;
  y: number;
  dir: Dir;
  hp: number;
  alive: boolean;
  moving: boolean;
  cooldown: number;
  shield: number;
  stun: number;
  spawning: number;
  slide: number;
  upgrade: number;
  carrier: boolean;
  path: Array<[number, number]>;
  think: number;
  goal: 'base' | 'player' | 'wander';
  wanderDir: Dir;
  stuck: number;
}

export interface Bullet {
  id: number;
  x: number;
  y: number;
  dir: Dir;
  speed: number;
  owner: number;
  player: number;
  power: number;
  dead: boolean;
}

export interface PowerUp {
  id: number;
  kind: PowerKind;
  x: number;
  y: number;
  ttl: number;
}

const POWERS: PowerKind[] = ['mejora', 'vida', 'onda', 'pausa', 'fortin', 'escudo'];
const SPAWN_TIME = 0.9;
/** Posiciones (en la cola de 'total') de los enemigos que portan un potenciador. */
const CARRIERS = [4, 10, 16, 22];

export class Game {
  readonly cells: Uint8Array;
  readonly base: [number, number];
  readonly mods: Modifiers;
  readonly stage: number;
  readonly players: 1 | 2;
  tanks: Tank[] = [];
  bullets: Bullet[] = [];
  powerUps: PowerUp[] = [];
  events: GameEvent[] = [];
  queue: EnemyKind[] = [];
  lives: number[];
  scores: number[];
  kills: Array<Record<EnemyKind, number>>;
  baseAlive = true;
  frozen = 0;
  fortify = 0;
  time = 0;
  gridVersion = 0;
  spawned = 0;
  killed = 0;
  state: 'play' | 'clear' | 'over' = 'play';
  overReason: 'base' | 'lives' | 'time' | null = null;

  private nextId = 1;
  private spawnTimer = 0.3;
  private spawnPoint = 0;
  private endTimer = 0;
  private respawn = [0, 0];
  private nextLife: number[];
  private upgrades: number[];
  private seed: number;

  constructor(o: GameOptions) {
    this.mods = o.mods ?? {};
    this.stage = o.stage;
    this.players = o.players;
    this.seed = (o.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0;
    const grid = buildGrid(o.level, !this.mods.exposedBase);
    this.cells = grid.cells;
    this.base = grid.base;
    this.lives = [0, 1].map((i) => (i < o.players ? (this.mods.oneLife ? 1 : (o.lives?.[i] ?? 3)) : 0));
    this.scores = [0, 1].map((i) => o.scores?.[i] ?? 0);
    this.upgrades = [0, 1].map((i) => o.upgrades?.[i] ?? 0);
    this.nextLife = this.scores.map((s) => (Math.floor(s / EXTRA_LIFE_EVERY) + 1) * EXTRA_LIFE_EVERY);
    this.kills = [0, 1].map(() => ({ explorador: 0, veloz: 0, artillero: 0, coloso: 0 }));
    this.queue = this.buildQueue(o.level);
    for (let p = 0; p < o.players; p++) if (this.lives[p] > 0) this.spawnPlayer(p);
  }

  random(): number {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0;
    let t = this.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Segundos iniciales sin asalto directo a la baliza. */
  get grace(): number {
    return Math.max(12, 32 - this.stage * 0.55);
  }

  get total(): number {
    return this.spawned + this.queue.length;
  }

  get remaining(): number {
    return this.total - this.killed;
  }

  /** Potencia actual de cada jugador, para conservarla entre fases. */
  upgradeOf(p: number): number {
    return this.tanks.find((t) => t.player === p && t.alive)?.upgrade ?? this.upgrades[p];
  }

  private buildQueue(level: LevelDef): EnemyKind[] {
    const kinds: EnemyKind[] = ['explorador', 'veloz', 'artillero', 'coloso'];
    const list: EnemyKind[] = [];
    level.enemies.forEach((n, i) => {
      for (let k = 0; k < n; k++) list.push(this.mods.onlyKind ?? kinds[i]);
    });
    // Mezcla parcial: los tipos fuertes tienden a llegar al final.
    for (let i = 0; i < list.length - 1; i++) {
      const j = i + Math.floor(this.random() * Math.min(7, list.length - i));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  private newTank(partial: Pick<Tank, 'player' | 'kind' | 'x' | 'y' | 'dir' | 'hp'>): Tank {
    return {
      id: this.nextId++, alive: true, moving: false, cooldown: 0, shield: 0, stun: 0,
      spawning: SPAWN_TIME, slide: 0, upgrade: 0, carrier: false, path: [], think: 0,
      goal: 'base', wanderDir: 2, stuck: 0, ...partial,
    };
  }

  private spawnPlayer(p: number): void {
    const [c, r] = PLAYER_SPAWNS[p];
    const t = this.newTank({ player: p, kind: 'player', x: c * 2, y: r * 2, dir: 0, hp: 1 });
    t.spawning = 0.6;
    t.shield = 3.5;
    t.upgrade = this.upgrades[p];
    this.tanks.push(t);
    this.events.push({ type: 'spawn', x: t.x + 1, y: t.y + 1 });
  }

  private spawnEnemies(dt: number): void {
    if (this.mods.infinite && this.queue.length < 4) {
      const hard = Math.min(0.75, this.killed / 60);
      const r = this.random();
      const kind: EnemyKind = r < 0.45 - hard * 0.4 ? 'explorador' : r < 0.7 - hard * 0.3 ? 'veloz' : r < 0.9 - hard * 0.2 ? 'artillero' : 'coloso';
      this.queue.push(this.mods.onlyKind ?? kind);
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0 || !this.queue.length) return;
    const alive = this.tanks.filter((t) => t.player < 0 && t.alive).length;
    const max = (this.players === 2 ? 6 : 4) + (this.mods.infinite ? Math.min(2, Math.floor(this.killed / 25)) : 0);
    if (alive >= max) return;
    for (let i = 0; i < 3; i++) {
      const [c, r] = ENEMY_SPAWNS[(this.spawnPoint + i) % 3];
      const x = c * 2;
      const y = r * 2;
      if (this.tanks.some((t) => t.alive && Math.abs(t.x - x) < TANK && Math.abs(t.y - y) < TANK)) continue;
      const kind = this.queue.shift()!;
      const t = this.newTank({ player: -1, kind, x, y, dir: 2, hp: ENEMY_STATS[kind].hp });
      const n = this.spawned++;
      t.carrier = !this.mods.noPowers && (this.mods.infinite ? n % 6 === 4 : CARRIERS.includes(n));
      this.tanks.push(t);
      this.events.push({ type: 'spawn', x: x + 1, y: y + 1 });
      this.spawnPoint = (this.spawnPoint + i + 1) % 3;
      this.spawnTimer = Math.max(1.1, 2.8 - this.stage * 0.04 - (this.mods.infinite ? this.killed * 0.02 : 0));
      return;
    }
    this.spawnTimer = 0.3;
  }

  // ---------- Movimiento ----------

  private baseAt(x: number, y: number): boolean {
    const bx = this.base[0] * 2;
    const by = this.base[1] * 2;
    return x >= bx && x < bx + 2 && y >= by && y < by + 2;
  }

  private blockedByTerrain(x: number, y: number): boolean {
    if (x < -1e-6 || y < -1e-6 || x > W - TANK + 1e-6 || y > H - TANK + 1e-6) return true;
    for (let cy = Math.floor(y + 1e-6); cy < y + TANK - 1e-6; cy++) {
      for (let cx = Math.floor(x + 1e-6); cx < x + TANK - 1e-6; cx++) {
        const c = this.cells[idx(cx, cy)];
        if (c === Cell.Brick || c === Cell.Steel || c === Cell.Water || this.baseAt(cx, cy)) return true;
      }
    }
    return false;
  }

  private blockedByTank(self: Tank, x: number, y: number): boolean {
    return this.tanks.some((o) => {
      if (o === self || !o.alive || o.spawning > 0) return false;
      if (Math.abs(o.x - x) >= TANK - 0.05 || Math.abs(o.y - y) >= TANK - 0.05) return false;
      // Si ya estaban solapados, se permite separarse.
      return Math.abs(o.x - x) + Math.abs(o.y - y) < Math.abs(o.x - self.x) + Math.abs(o.y - self.y);
    });
  }

  private turn(t: Tank, dir: Dir): void {
    if (t.dir === dir) return;
    const perpendicular = (t.dir + dir) % 2 === 1;
    t.dir = dir;
    if (!perpendicular) return;
    const vertical = dir % 2 === 0;
    const v = vertical ? t.x : t.y;
    for (const snap of [Math.round(v), Math.floor(v), Math.ceil(v)]) {
      const x = vertical ? snap : t.x;
      const y = vertical ? t.y : snap;
      if (!this.blockedByTerrain(x, y)) {
        t.x = x;
        t.y = y;
        return;
      }
    }
  }

  /** Avanza en la dirección actual. Devuelve la distancia recorrida. */
  private advance(t: Tank, dist: number): number {
    let done = 0;
    while (done < dist - 1e-9) {
      const step = Math.min(0.25, dist - done);
      let x = t.x + DX[t.dir] * step;
      let y = t.y + DY[t.dir] * step;
      if (this.blockedByTerrain(x, y)) {
        // Ajusta al borde de la celda.
        x = DX[t.dir] ? Math.round(t.x) : t.x;
        y = DY[t.dir] ? Math.round(t.y) : t.y;
        if (!this.blockedByTerrain(x, y) && !this.blockedByTank(t, x, y)) {
          done += Math.abs(x - t.x) + Math.abs(y - t.y);
          t.x = x;
          t.y = y;
        }
        break;
      }
      if (this.blockedByTank(t, x, y)) break;
      t.x = x;
      t.y = y;
      done += step;
    }
    return done;
  }

  private onIce(t: Tank): boolean {
    return this.cells[idx(Math.min(W - 1, Math.floor(t.x + 1)), Math.min(H - 1, Math.floor(t.y + 1)))] === Cell.Ice;
  }

  // ---------- Disparo ----------

  fire(t: Tank): boolean {
    if (t.cooldown > 0 || t.spawning > 0) return false;
    const mine = this.bullets.filter((b) => b.owner === t.id && !b.dead).length;
    const isPlayer = t.player >= 0;
    if (mine >= (isPlayer && t.upgrade >= 2 ? 2 : 1)) return false;
    const speed = isPlayer ? PLAYER_SHOT[t.upgrade] : ENEMY_STATS[t.kind as EnemyKind].shot;
    this.bullets.push({
      id: this.nextId++,
      x: t.x + 1 + DX[t.dir] * 0.8,
      y: t.y + 1 + DY[t.dir] * 0.8,
      dir: t.dir, speed, owner: t.id, player: t.player,
      power: isPlayer ? t.upgrade : 0,
      dead: false,
    });
    t.cooldown = isPlayer ? (t.upgrade >= 2 ? 0.18 : 0.34) : ENEMY_STATS[t.kind as EnemyKind].cooldown;
    this.events.push({ type: 'shot', x: t.x + 1 + DX[t.dir], y: t.y + 1 + DY[t.dir], dir: t.dir, owner: t.id });
    return true;
  }

  private impactTerrain(b: Bullet): boolean {
    const vertical = b.dir % 2 === 0;
    const front = Math.floor(vertical ? b.y : b.x);
    const across = vertical ? b.x : b.y;
    const lanes = [Math.floor(across - 0.5), Math.floor(across + 0.5)];
    const at = (lane: number, depth: number): [number, number] => (vertical ? [lane, depth] : [depth, lane]);
    const inside = ([x, y]: [number, number]) => x >= 0 && y >= 0 && x < W && y < H;
    const cellsAt = (depth: number) => lanes.map((l) => at(l, depth)).filter(inside);

    const hit = cellsAt(front);
    if (!hit.length) {
      this.events.push({ type: 'hit', x: b.x, y: b.y });
      return true;
    }
    if (this.baseAlive && hit.some(([x, y]) => this.baseAt(x, y))) {
      this.destroyBase();
      return true;
    }
    const solid = hit.filter(([x, y]) => this.cells[idx(x, y)] === Cell.Brick || this.cells[idx(x, y)] === Cell.Steel);
    if (!solid.length) return false;

    const targets = b.power >= 3 ? [...hit, ...cellsAt(front + (b.dir === 1 || b.dir === 2 ? 1 : -1))] : hit;
    const bricks: Array<[number, number]> = [];
    const steels: Array<[number, number]> = [];
    for (const [x, y] of targets) {
      const c = this.cells[idx(x, y)];
      if (c === Cell.Brick) bricks.push([x, y]);
      else if (c === Cell.Steel && b.power >= 3) steels.push([x, y]);
      else continue;
      this.cells[idx(x, y)] = Cell.Empty;
    }
    if (bricks.length || steels.length) this.gridVersion++;
    if (bricks.length) this.events.push({ type: 'brick', cells: bricks, x: b.x, y: b.y });
    if (steels.length) this.events.push({ type: 'steel', x: b.x, y: b.y, broken: true, cells: steels });
    else if (!bricks.length) this.events.push({ type: 'steel', x: b.x, y: b.y, broken: false, cells: [] });
    return true;
  }

  private destroyBase(): void {
    this.baseAlive = false;
    this.events.push({ type: 'baseDown', x: this.base[0] * 2 + 1, y: this.base[1] * 2 + 1 });
  }

  private damage(t: Tank, byPlayer: number): void {
    if (t.player >= 0) {
      if (t.shield > 0) return;
      this.killPlayer(t);
      return;
    }
    if (t.carrier) {
      t.carrier = false;
      this.dropPower();
    }
    t.hp--;
    if (t.hp > 0) {
      this.events.push({ type: 'hit', x: t.x + 1, y: t.y + 1 });
      return;
    }
    this.killEnemy(t, byPlayer);
  }

  private killEnemy(t: Tank, byPlayer: number): void {
    t.alive = false;
    this.killed++;
    const kind = t.kind as EnemyKind;
    if (byPlayer >= 0) {
      this.kills[byPlayer][kind]++;
      this.addScore(byPlayer, ENEMY_STATS[kind].score);
    }
    this.events.push({ type: 'explode', x: t.x + 1, y: t.y + 1, big: kind === 'coloso' });
  }

  private killPlayer(t: Tank): void {
    t.alive = false;
    this.upgrades[t.player] = 0;
    this.lives[t.player]--;
    this.respawn[t.player] = 1.6;
    this.events.push({ type: 'explode', x: t.x + 1, y: t.y + 1, big: true });
  }

  private addScore(p: number, pts: number): void {
    this.scores[p] += pts;
    if (this.scores[p] >= this.nextLife[p]) {
      this.nextLife[p] += EXTRA_LIFE_EVERY;
      if (!this.mods.oneLife) {
        this.lives[p]++;
        this.events.push({ type: 'extraLife', player: p });
      }
    }
  }

  // ---------- Potenciadores ----------

  dropPower(kind?: PowerKind): void {
    let x = 0;
    let y = 0;
    for (let i = 0; i < 60; i++) {
      x = 2 * Math.floor(this.random() * (W / 2));
      y = 2 * (1 + Math.floor(this.random() * (H / 2 - 3)));
      if (positionCost(this.cells, x, y) !== Infinity) break;
    }
    this.powerUps = [{ id: this.nextId++, kind: kind ?? POWERS[Math.floor(this.random() * POWERS.length)], x, y, ttl: 20 }];
    this.events.push({ type: 'powerAppear' });
  }

  applyPower(t: Tank, kind: PowerKind): void {
    const p = t.player;
    this.events.push({ type: 'power', kind, x: t.x + 1, y: t.y + 1, player: p });
    this.addScore(p, 500);
    switch (kind) {
      case 'mejora':
        t.upgrade = Math.min(3, t.upgrade + 1);
        this.upgrades[p] = t.upgrade;
        break;
      case 'vida':
        this.lives[p]++;
        break;
      case 'onda':
        for (const e of this.tanks) if (e.player < 0 && e.alive && e.spawning <= 0) this.killEnemy(e, -1);
        break;
      case 'pausa':
        this.frozen = 9;
        break;
      case 'fortin':
        this.fortify = 16;
        this.setRing(Cell.Steel);
        break;
      case 'escudo':
        t.shield = 11;
        break;
    }
  }

  private setRing(cell: Cell): void {
    for (const [x, y] of baseRing(this.base)) {
      // No encierra a un tanque que esté sobre el anillo.
      if (this.tanks.some((t) => t.alive && x + 1 > t.x && x < t.x + TANK && y + 1 > t.y && y < t.y + TANK)) continue;
      this.cells[idx(x, y)] = cell;
    }
    this.gridVersion++;
    this.events.push({ type: 'grid' });
  }

  private updateFortify(dt: number): void {
    if (this.fortify <= 0) return;
    const before = this.fortify;
    this.fortify -= dt;
    if (this.fortify <= 0) this.setRing(Cell.Brick);
    else if (this.fortify < 3 && Math.floor(before * 3) !== Math.floor(this.fortify * 3)) {
      this.setRing(Math.floor(this.fortify * 3) % 2 ? Cell.Steel : Cell.Brick);
    }
  }

  // ---------- Inteligencia artificial ----------

  private lineOfSight(t: Tank, tx: number, ty: number, throughBrick: boolean): Dir | null {
    const dx = tx - t.x;
    const dy = ty - t.y;
    let dir: Dir;
    if (Math.abs(dx) < 1.2) dir = dy < 0 ? 0 : 2;
    else if (Math.abs(dy) < 1.2) dir = dx > 0 ? 1 : 3;
    else return null;
    const dist = Math.floor(Math.abs(dir % 2 === 0 ? dy : dx));
    for (let i = 1; i < dist; i++) {
      const x = Math.floor(t.x + 1 + DX[dir] * i);
      const y = Math.floor(t.y + 1 + DY[dir] * i);
      if (x < 0 || y < 0 || x >= W || y >= H) break;
      const c = this.cells[idx(x, y)];
      if (c === Cell.Steel || (!throughBrick && c === Cell.Brick)) return null;
    }
    return dir;
  }

  private nearestPlayer(t: Tank): Tank | undefined {
    let best: Tank | undefined;
    let d = Infinity;
    for (const p of this.tanks) {
      if (p.player < 0 || !p.alive) continue;
      const dd = Math.abs(p.x - t.x) + Math.abs(p.y - t.y);
      if (dd < d) {
        d = dd;
        best = p;
      }
    }
    return best;
  }

  private think(t: Tank): void {
    const skill = Math.min(1, this.stage / 34 + (this.mods.infinite ? this.killed / 80 : 0));
    const r = this.random();
    // Al empezar la fase patrullan más, para dar margen antes del asalto.
    const pBase = this.time < this.grace ? 0 : 0.12 + skill * 0.24;
    const pPlayer = (t.kind === 'artillero' || t.kind === 'veloz' ? 0.34 : 0.2) + skill * 0.12;
    t.goal = r < pBase ? 'base' : r < pBase + pPlayer ? 'player' : 'wander';
    t.think = 2.2 + this.random() * 2.8;
    if (t.goal === 'wander') {
      const d = this.random();
      t.wanderDir = (d < 0.45 ? 2 : d < 0.65 ? 1 : d < 0.85 ? 3 : 0) as Dir;
      t.think = 0.7 + this.random() * 1.6;
      t.path = [];
      return;
    }
    const target = t.goal === 'player' ? this.nearestPlayer(t) : undefined;
    const gx = target ? Math.round(target.x) : this.base[0] * 2;
    const gy = target ? Math.round(target.y) : this.base[1] * 2;
    t.path = findPath(this.cells, Math.round(t.x), Math.round(t.y), gx, gy) ?? [];
    if (!t.path.length) t.goal = 'wander';
  }

  private updateEnemy(t: Tank, dt: number): void {
    const stats = ENEMY_STATS[t.kind as EnemyKind];
    const speed = stats.speed * (1 + this.stage * 0.004);
    t.think -= dt;
    if (t.think <= 0) this.think(t);

    // Oportunidad de ataque: jugador o baliza en línea.
    const skill = 0.25 + Math.min(0.6, this.stage / 55);
    const player = this.nearestPlayer(t);
    let aim = player ? this.lineOfSight(t, player.x, player.y, false) : null;
    if (aim === null && this.baseAlive && this.time >= this.grace) aim = this.lineOfSight(t, this.base[0] * 2, this.base[1] * 2, true);
    if (aim !== null && t.cooldown <= 0 && this.random() < skill * dt * 8) {
      this.turn(t, aim);
      this.fire(t);
    }

    let dir: Dir = t.wanderDir;
    let limit = speed * dt;
    while (t.path.length && Math.abs(t.path[0][0] - t.x) + Math.abs(t.path[0][1] - t.y) < 0.05) t.path.shift();
    if (t.path.length) {
      const [nx, ny] = t.path[0];
      const dx = nx - t.x;
      const dy = ny - t.y;
      dir = (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0) as Dir;
      limit = Math.min(limit, Math.max(Math.abs(dx), Math.abs(dy)));
    } else if (t.goal !== 'wander') {
      t.think = 0;
    }
    this.turn(t, dir);
    const moved = this.advance(t, limit);
    t.moving = moved > 1e-4;
    if (moved < limit * 0.5) {
      t.stuck += dt;
      // Adobe delante: se abre paso a disparos.
      const ahead = [0, 1].some((lane) => {
        const x = Math.floor(t.x + (DX[t.dir] ? (DX[t.dir] > 0 ? 2 : -1) : lane));
        const y = Math.floor(t.y + (DY[t.dir] ? (DY[t.dir] > 0 ? 2 : -1) : lane));
        return x >= 0 && y >= 0 && x < W && y < H && (this.cells[idx(x, y)] === Cell.Brick || this.baseAt(x, y));
      });
      if (ahead) this.fire(t);
      if (t.stuck > (ahead ? 2.5 : 0.5)) {
        t.stuck = 0;
        t.goal = 'wander';
        t.wanderDir = Math.floor(this.random() * 4) as Dir;
        t.path = [];
        t.think = 0.5 + this.random();
      }
    } else {
      t.stuck = 0;
    }
    if (this.random() < dt * 0.22) this.fire(t);
  }

  private updatePlayer(t: Tank, cmd: PlayerCommand | undefined, dt: number): void {
    t.moving = false;
    const speed = PLAYER_SPEED * (t.upgrade > 0 ? 1.08 : 1);
    if (t.stun <= 0) {
      if (cmd && cmd.dir !== null) {
        this.turn(t, cmd.dir);
        this.advance(t, speed * dt);
        t.moving = true;
        t.slide = this.onIce(t) ? 0.45 : 0;
      } else if (t.slide > 0 && this.onIce(t)) {
        t.slide -= dt;
        t.moving = this.advance(t, speed * dt * 0.85) > 0;
      } else {
        t.slide = 0;
      }
    }
    if (cmd?.fire) this.fire(t);
  }

  // ---------- Bucle ----------

  private updateBullets(dt: number): void {
    const steps = Math.ceil((26 * dt) / 0.3);
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const b of this.bullets) {
        if (b.dead) continue;
        b.x += DX[b.dir] * b.speed * h;
        b.y += DY[b.dir] * b.speed * h;
        if (b.x < 0 || b.y < 0 || b.x >= W || b.y >= H) {
          b.dead = true;
          this.events.push({ type: 'hit', x: b.x, y: b.y });
          continue;
        }
        for (const t of this.tanks) {
          if (!t.alive || t.spawning > 0 || t.id === b.owner) continue;
          if (b.player < 0 && t.player < 0) continue;
          if (Math.abs(b.x - (t.x + 1)) >= 1.05 || Math.abs(b.y - (t.y + 1)) >= 1.05) continue;
          b.dead = true;
          if (b.player >= 0 && t.player >= 0) {
            if (t.shield <= 0) t.stun = 2; // fuego amigo: aturde sin destruir
            this.events.push({ type: 'hit', x: b.x, y: b.y });
          } else {
            this.damage(t, b.player);
          }
          break;
        }
        if (b.dead) continue;
        for (const o of this.bullets) {
          if (o === b || o.dead || (o.player < 0 && b.player < 0) || o.owner === b.owner) continue;
          if (Math.abs(o.x - b.x) < 0.7 && Math.abs(o.y - b.y) < 0.7) {
            o.dead = b.dead = true;
            this.events.push({ type: 'hit', x: b.x, y: b.y });
            break;
          }
        }
        if (!b.dead && this.impactTerrain(b)) b.dead = true;
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);
  }

  update(dt: number, commands: PlayerCommand[]): void {
    this.time += dt;
    for (const t of this.tanks) {
      t.cooldown = Math.max(0, t.cooldown - dt);
      t.shield = Math.max(0, t.shield - dt);
      t.stun = Math.max(0, t.stun - dt);
      t.spawning = Math.max(0, t.spawning - dt);
    }
    if (this.state !== 'play') return;

    this.frozen = Math.max(0, this.frozen - dt);
    this.updateFortify(dt);
    if (this.baseAlive) this.spawnEnemies(dt);

    for (const t of this.tanks) {
      if (!t.alive || t.spawning > 0) continue;
      if (t.player >= 0) this.updatePlayer(t, this.baseAlive ? commands[t.player] : undefined, dt);
      else if (this.frozen <= 0) this.updateEnemy(t, dt);
      else t.moving = false;
    }
    this.updateBullets(dt);

    for (const pu of this.powerUps) {
      pu.ttl -= dt;
      const taker = this.tanks.find((t) => t.player >= 0 && t.alive && Math.abs(t.x - pu.x) < 1.6 && Math.abs(t.y - pu.y) < 1.6);
      if (taker) {
        pu.ttl = 0;
        this.applyPower(taker, pu.kind);
      }
    }
    this.powerUps = this.powerUps.filter((p) => p.ttl > 0);
    this.tanks = this.tanks.filter((t) => t.alive);

    for (let p = 0; p < this.players; p++) {
      if (this.lives[p] > 0 && !this.tanks.some((t) => t.player === p)) {
        this.respawn[p] -= dt;
        if (this.respawn[p] <= 0) this.spawnPlayer(p);
      }
    }
    this.checkEnd(dt);
  }

  private checkEnd(dt: number): void {
    const outOfLives = this.lives.slice(0, this.players).every((l) => l <= 0);
    const timeUp = !!this.mods.timeLimit && this.time >= this.mods.timeLimit;
    const cleared = !this.mods.infinite && this.queue.length === 0 && !this.tanks.some((t) => t.player < 0);
    const reason = !this.baseAlive ? 'base' : outOfLives ? 'lives' : timeUp ? 'time' : null;
    if (!reason && !cleared) {
      this.endTimer = 0;
      return;
    }
    this.endTimer += dt;
    if (this.endTimer < (reason === 'time' ? 0 : 2.2)) return;
    if (reason) {
      this.state = 'over';
      this.overReason = reason;
      this.events.push({ type: 'over', reason });
    } else {
      this.state = 'clear';
      this.events.push({ type: 'clear' });
    }
  }
}
