/** Escena 3D: tablero, terrenos, baliza, vehículos, proyectiles y cámara. 1 unidad = 1 casilla. */
import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry,
  DirectionalLight, Float32BufferAttribute, Fog, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh,
  LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  OctahedronGeometry, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PMREMGenerator, Quaternion, Raycaster, RingGeometry,
  Scene, ShaderMaterial, SphereGeometry, TorusGeometry, Euler, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLS, ENEMY_SPAWNS, H, PLAYER_SPAWNS, REGIONS, ROWS, W } from '../config';
import type { Game } from '../sim/game';
import { Cell, type GameEvent, type PowerKind } from '../types';
import { Effects } from './effects';
import { animateTank, createTank, disposeTank, type TankModel } from './tankModel';
import { brickTexture, groundTexture, plateTexture } from './textures';

export type Quality = 'baja' | 'media' | 'alta';

/** Celda de la simulación a coordenada del mundo. */
export const wx = (x: number) => x / 2 - COLS / 2;
export const wz = (y: number) => y / 2 - ROWS / 2;

const POWER_COLOR: Record<PowerKind, number> = { mejora: 0xffc928, vida: 0xff4d6d, onda: 0xff7b2e, pausa: 0x57c7ff, fortin: 0x9be15d, escudo: 0x8ff6ff };

/** Libera geometrías y materiales de un objeto que sale de la escena. */
const dispose = (root: Group) =>
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

function powerModel(kind: PowerKind): Group {
  const g = new Group();
  const c = POWER_COLOR[kind];
  const mat = new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.25 });
  const add = (geo: BufferGeometry, x = 0, y = 0, z = 0) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  switch (kind) {
    case 'mejora': // tres galones
      for (let i = 0; i < 3; i++) add(new ConeGeometry(0.3 - i * 0.05, 0.14, 4), 0, -0.2 + i * 0.2, 0);
      break;
    case 'vida': // cruz
      add(new RoundedBoxGeometry(0.56, 0.2, 0.2, 2, 0.05));
      add(new RoundedBoxGeometry(0.2, 0.56, 0.2, 2, 0.05));
      break;
    case 'onda':
      add(new SphereGeometry(0.15, 16, 12));
      add(new TorusGeometry(0.28, 0.035, 8, 24));
      add(new TorusGeometry(0.28, 0.035, 8, 24)).rotation.x = Math.PI / 2;
      break;
    case 'pausa':
      for (const x of [-0.13, 0.13]) add(new RoundedBoxGeometry(0.15, 0.5, 0.15, 2, 0.04), x);
      break;
    case 'fortin':
      add(new BoxGeometry(0.5, 0.22, 0.3), 0, -0.08);
      for (const x of [-0.19, 0, 0.19]) add(new BoxGeometry(0.12, 0.14, 0.3), x, 0.12);
      break;
    case 'escudo':
      add(new CylinderGeometry(0.3, 0.3, 0.1, 6)).rotation.x = Math.PI / 2;
      add(new TorusGeometry(0.34, 0.03, 6, 6));
      break;
  }
  const halo = new Mesh(new TorusGeometry(0.44, 0.02, 6, 32), new MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8 }));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.36;
  g.add(halo);
  return g;
}

export class View {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(34, 1, 0.5, 200);
  readonly effects: Effects;
  quality: Quality = 'alta';
  /** Fracción de la altura reservada para el marcador superior. */
  topInset = 0.07;

  private sun = new DirectionalLight(0xfff0d8, 2.4);
  private hemi = new HemisphereLight(0xdfeaff, 0x3a2f25, 0.75);
  private ground: Mesh;
  private frame = new Group();
  private gridLines: LineSegments;
  private spawnMarks = new Group();
  private bricks: InstancedMesh;
  private steels: InstancedMesh;
  private waters: InstancedMesh;
  private ices: InstancedMesh;
  private leaves: InstancedMesh;
  private decor: InstancedMesh;
  private base = new Group();
  private crystal: Mesh;
  private crystalMat: MeshStandardMaterial;
  private tanks = new Map<number, TankModel>();
  private shells = new Map<number, Mesh>();
  private powers = new Map<number, Group>();
  private gridVersion = -1;
  private game: Game | null = null;
  private region = 0;
  private time = 0;
  private baseDead = false;
  private camPos = new Vector3();
  private camTarget = new Vector3();
  private waterMat: ShaderMaterial;
  private shellGeo = new SphereGeometry(0.09, 8, 6);
  private shellMat = new MeshBasicMaterial({ color: 0xfff1a8 });
  private enemyShellMat = new MeshBasicMaterial({ color: 0xff8a5c });
  private m = new Matrix4();
  private q = new Quaternion();
  private e = new Euler();
  private v = new Vector3();
  private s = new Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = PCFShadowMap;
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    this.sun.position.set(-6, 14, 6);
    const sc = this.sun.shadow.camera;
    sc.left = -11; sc.right = 11; sc.top = 9; sc.bottom = -9;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.hemi);

    const groundMap = groundTexture();
    groundMap.repeat.set(COLS, ROWS);
    this.ground = new Mesh(new PlaneGeometry(COLS, ROWS), new MeshStandardMaterial({ map: groundMap, roughness: 0.95 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground, this.frame);

    const lines: number[] = [];
    for (let c = 0; c <= COLS; c++) lines.push(c - COLS / 2, 0.03, -ROWS / 2, c - COLS / 2, 0.03, ROWS / 2);
    for (let r = 0; r <= ROWS; r++) lines.push(-COLS / 2, 0.03, r - ROWS / 2, COLS / 2, 0.03, r - ROWS / 2);
    const lg = new BufferGeometry();
    lg.setAttribute('position', new Float32BufferAttribute(lines, 3));
    this.gridLines = new LineSegments(lg, new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    this.gridLines.visible = false;
    this.scene.add(this.gridLines);
    const marks: Array<[[number, number], number]> = [
      ...ENEMY_SPAWNS.map((p): [[number, number], number] => [p, 0xff5a3c]),
      ...PLAYER_SPAWNS.map((p, i): [[number, number], number] => [p, i ? 0x8b5cf6 : 0x14a89a]),
    ];
    for (const [[c, r], color] of marks) {
      const ring = new Mesh(new RingGeometry(0.26, 0.42, 20), new MeshBasicMaterial({ color }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(c + 0.5 - COLS / 2, 0.04, r + 0.5 - ROWS / 2);
      this.spawnMarks.add(ring);
    }
    this.spawnMarks.visible = false;
    this.scene.add(this.spawnMarks);

    const count = W * H;
    const inst = (geo: BufferGeometry, mat: any, n = count, shadow = true) => {
      const mesh = new InstancedMesh(geo, mat, n);
      mesh.count = 0;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return mesh;
    };
    this.bricks = inst(new RoundedBoxGeometry(0.49, 0.48, 0.49, 1, 0.035), new MeshStandardMaterial({ map: brickTexture(), roughness: 0.85 }));
    this.steels = inst(new RoundedBoxGeometry(0.49, 0.6, 0.49, 2, 0.07), new MeshStandardMaterial({ map: plateTexture(), metalness: 0.85, roughness: 0.3 }));
    this.waterMat = new ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `uniform float time; varying vec2 p;
        void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position,1.0); p = w.xz;
          w.y += sin(w.x*3.1+time*1.9)*0.018 + cos(w.z*2.7+time*1.4)*0.018;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float time; varying vec2 p;
        void main(){ float a = sin(p.x*5.0+time*1.6+sin(p.y*3.0+time)); float b = sin(p.y*6.0-time*2.1+sin(p.x*4.0));
          float f = smoothstep(1.35,1.95,a+b);
          vec3 c = mix(vec3(0.02,0.16,0.34), vec3(0.05,0.42,0.62), 0.5+0.25*(a*b));
          gl_FragColor = vec4(c + f*vec3(0.55,0.75,0.8), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const flat = new PlaneGeometry(0.5, 0.5, 2, 2);
    flat.rotateX(-Math.PI / 2);
    this.waters = inst(flat, this.waterMat, count, false);
    this.ices = inst(
      new RoundedBoxGeometry(0.5, 0.05, 0.5, 1, 0.015),
      new MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.06, metalness: 0.15, clearcoat: 1, envMapIntensity: 2.2, transparent: true, opacity: 0.85 }),
      count, false,
    );
    this.leaves = inst(new IcosahedronGeometry(0.21, 0), new MeshStandardMaterial({ roughness: 0.9, flatShading: true }), count * 3);
    this.decor = inst(new IcosahedronGeometry(0.2, 0), new MeshStandardMaterial({ roughness: 1, flatShading: true }), 90);

    // Baliza.
    const stone = new MeshStandardMaterial({ color: 0x3c4658, metalness: 0.7, roughness: 0.35 });
    const plinth = new Mesh(new CylinderGeometry(0.42, 0.5, 0.2, 8), stone);
    plinth.position.y = 0.1;
    plinth.castShadow = plinth.receiveShadow = true;
    this.crystalMat = new MeshStandardMaterial({ color: 0x7ff5ff, emissive: 0x20c8e8, emissiveIntensity: 1.6, roughness: 0.15, metalness: 0.3 });
    this.crystal = new Mesh(new OctahedronGeometry(0.27), this.crystalMat);
    this.crystal.scale.y = 1.55;
    this.crystal.position.y = 0.72;
    this.crystal.castShadow = true;
    const orbit = new Mesh(new TorusGeometry(0.38, 0.025, 8, 32), new MeshBasicMaterial({ color: 0x7ff5ff, blending: AdditiveBlending, transparent: true }));
    orbit.rotation.x = Math.PI / 2;
    orbit.position.y = 0.45;
    this.base.add(plinth, this.crystal, orbit);
    this.scene.add(this.base);

    this.effects = new Effects(this.scene);
  }

  setQuality(q: Quality): void {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(dpr, q === 'alta' ? 2 : q === 'media' ? 1.5 : 1));
    this.renderer.shadowMap.enabled = q !== 'baja';
    const size = q === 'alta' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sun.shadow.mapSize.set(size, size);
    }
    this.sun.castShadow = q !== 'baja';
    this.effects.density = q === 'alta' ? 1 : q === 'media' ? 0.65 : 0.35;
    this.scene.traverse((o) => {
      if (o instanceof Mesh) (o.material as any).needsUpdate = true;
    });
    this.resize();
  }

  resize(): void {
    const canvas = this.renderer.domElement;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.fitCamera();
  }

  /** Acerca la cámara al máximo manteniendo visible todo el tablero. */
  private fitCamera(): void {
    const pitch = (66 * Math.PI) / 180;
    const dir = new Vector3(0, Math.sin(pitch), Math.cos(pitch));
    const target = new Vector3(0, 0, 0.2);
    const corners: Vector3[] = [];
    for (const x of [-COLS / 2 - 0.3, COLS / 2 + 0.3]) {
      for (const z of [-ROWS / 2 - 0.3, ROWS / 2 + 0.3]) for (const y of [0, 0.7]) corners.push(new Vector3(x, y, z));
    }
    const top = 1 - this.topInset * 2;
    let lo = 8;
    let hi = 140;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2;
      this.camera.position.copy(target).addScaledVector(dir, d);
      this.camera.lookAt(target);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
      const fits = corners.every((c) => {
        const p = this.v.copy(c).project(this.camera);
        return Math.abs(p.x) <= 0.995 && p.y <= top && p.y >= -0.99;
      });
      if (fits) hi = d;
      else lo = d;
    }
    this.camPos.copy(target).addScaledVector(dir, hi);
    this.camTarget.copy(target);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.scene.fog = new Fog(REGIONS[this.region].sky, hi + 8, hi + 40);
  }

  load(game: Game, region: number): void {
    for (const m of this.tanks.values()) this.removeTank(m);
    for (const s of this.shells.values()) this.scene.remove(s);
    for (const p of this.powers.values()) {
      this.scene.remove(p);
      dispose(p);
    }
    this.tanks.clear();
    this.shells.clear();
    this.powers.clear();
    this.effects.clear();
    this.game = game;
    this.region = region;
    this.gridVersion = -1;
    this.baseDead = false;
    const r = REGIONS[region];
    this.scene.background = new Color(r.sky);
    (this.ground.material as MeshStandardMaterial).color.setHex(r.ground);
    (this.bricks.material as MeshStandardMaterial).color.setHex(r.brick);
    this.buildFrame(region);
    this.base.position.set(wx(game.base[0] * 2 + 1), 0, wz(game.base[1] * 2 + 1));
    this.base.visible = true;
    this.crystal.visible = true;
    this.crystalMat.color.setHex(0x7ff5ff);
    this.fitCamera();
  }

  private removeTank(m: TankModel): void {
    this.scene.remove(m.group);
    disposeTank(m);
  }

  private buildFrame(region: number): void {
    dispose(this.frame);
    this.frame.clear();
    const r = REGIONS[region];
    const wall = new MeshStandardMaterial({ color: new Color(r.ground2).multiplyScalar(0.55), roughness: 0.8, metalness: 0.2 });
    const bar = (w: number, d: number, x: number, z: number) => {
      const m = new Mesh(new RoundedBoxGeometry(w, 0.4, d, 2, 0.08), wall);
      m.position.set(x, 0.1, z);
      m.receiveShadow = true;
      this.frame.add(m);
    };
    bar(COLS + 0.6, 0.3, 0, -ROWS / 2 - 0.15);
    bar(COLS + 0.6, 0.3, 0, ROWS / 2 + 0.15);
    bar(0.3, ROWS, -COLS / 2 - 0.15, 0);
    bar(0.3, ROWS, COLS / 2 + 0.15, 0);
    const floor = new Mesh(new PlaneGeometry(90, 70), new MeshStandardMaterial({ color: new Color(r.ground2).multiplyScalar(0.4), roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.11;
    this.frame.add(floor);
    // Rocas y arbustos fuera del tablero.
    const color = new Color();
    let n = 0;
    for (let i = 0; i < 90; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (COLS / 2 + 1 + hash(i + region * 7) * 8);
      const z = (hash(i * 3 + 1) - 0.5) * (ROWS + 8);
      const s = 0.6 + hash(i * 5) * 2.4;
      this.m.compose(this.v.set(x, 0, z), this.q.setFromEuler(this.e.set(hash(i) * 3, hash(i + 2) * 3, 0)), this.s.set(s, s * 0.8, s));
      this.decor.setMatrixAt(n, this.m);
      color.setHex(i % 3 ? r.leaf : r.ground2).multiplyScalar(0.55 + hash(i * 11) * 0.3);
      this.decor.setColorAt(n++, color);
    }
    this.decor.count = n;
    this.decor.instanceMatrix.needsUpdate = true;
    this.decor.instanceColor!.needsUpdate = true;
  }

  private buildTerrain(game: Game): void {
    let b = 0, s = 0, w = 0, i = 0, l = 0;
    const leaf = new Color(REGIONS[this.region].leaf);
    const color = new Color();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = game.cells[y * W + x];
        if (c === Cell.Empty) continue;
        const X = wx(x + 0.5);
        const Z = wz(y + 0.5);
        const k = y * W + x;
        if (c === Cell.Brick) {
          this.bricks.setMatrixAt(b, this.m.makeTranslation(X, 0.24, Z));
          this.bricks.setColorAt(b++, color.setScalar(0.85 + hash(k) * 0.3));
        } else if (c === Cell.Steel) this.steels.setMatrixAt(s++, this.m.makeTranslation(X, 0.3, Z));
        else if (c === Cell.Water) this.waters.setMatrixAt(w++, this.m.makeTranslation(X, 0.035, Z));
        else if (c === Cell.Ice) this.ices.setMatrixAt(i++, this.m.makeTranslation(X, 0.025, Z));
        else if (c === Cell.Bush) {
          for (let n = 0; n < 3; n++) {
            const h = k * 3 + n;
            const size = 0.8 + hash(h + 3) * 0.5;
            this.m.compose(
              this.v.set(X + (hash(h) - 0.5) * 0.3, 0.42 + n * 0.14, Z + (hash(h + 1) - 0.5) * 0.3),
              this.q.setFromEuler(this.e.set(hash(h) * 3, hash(h + 2) * 3, 0)),
              this.s.set(size, size * 0.75, size),
            );
            this.leaves.setMatrixAt(l, this.m);
            this.leaves.setColorAt(l++, color.copy(leaf).multiplyScalar(0.75 + hash(h + 9) * 0.55));
          }
        }
      }
    }
    const counts: Array<[InstancedMesh, number]> = [[this.bricks, b], [this.steels, s], [this.waters, w], [this.ices, i], [this.leaves, l]];
    for (const [mesh, n] of counts) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  setEditing(on: boolean): void {
    this.gridLines.visible = on;
    this.spawnMarks.visible = on;
  }

  /** Casilla bajo el puntero (para el editor). */
  pick(clientX: number, clientY: number): [number, number] | null {
    const ray = new Raycaster();
    const r0 = this.renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((clientX - r0.left) / r0.width) * 2 - 1, -((clientY - r0.top) / r0.height) * 2 + 1), this.camera);
    const hit = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    if (!hit) return null;
    const c = Math.floor(hit.x + COLS / 2);
    const r = Math.floor(hit.z + ROWS / 2);
    return c >= 0 && r >= 0 && c < COLS && r < ROWS ? [c, r] : null;
  }

  handle(events: GameEvent[]): void {
    const fx = this.effects;
    const brick = REGIONS[this.region].brick;
    for (const ev of events) {
      switch (ev.type) {
        case 'shot': {
          const m = this.tanks.get(ev.owner);
          if (m) m.recoil = 0.11;
          const x = wx(ev.x);
          const z = wz(ev.y);
          fx.flash(x, 0.7, z, 7);
          fx.puff(x, 0.45, z, 0xffd27a, 0.45, 0.12, { glow: true, rise: 0 });
          fx.puff(x, 0.4, z, 0x9a948c, 0.3, 0.45, { alpha: 0.5 });
          break;
        }
        case 'brick':
          for (const [x, y] of ev.cells) fx.chunks(wx(x + 0.5), 0.3, wz(y + 0.5), brick, 6, 0.12, 2);
          fx.puff(wx(ev.x), 0.4, wz(ev.y), brick, 0.6, 0.6, { alpha: 0.6 });
          break;
        case 'steel':
          for (const [x, y] of ev.cells) fx.chunks(wx(x + 0.5), 0.35, wz(y + 0.5), 0xaab4c0, 6, 0.12, 2.2);
          fx.puff(wx(ev.x), 0.45, wz(ev.y), 0xfff3c0, 0.35, 0.18, { glow: true, rise: 0 });
          if (!ev.broken) fx.chunks(wx(ev.x), 0.4, wz(ev.y), 0xffe08a, 5, 0.04, 2);
          break;
        case 'hit':
          fx.puff(wx(ev.x), 0.45, wz(ev.y), 0xffc46b, 0.4, 0.2, { glow: true, rise: 0 });
          break;
        case 'explode':
          fx.explosion(wx(ev.x), wz(ev.y), ev.big);
          break;
        case 'spawn':
          fx.ring(wx(ev.x), wz(ev.y), 1.2, 0x8ff6ff, 0.8);
          for (let i = 0; i < 6; i++) fx.puff(wx(ev.x), 0.2 + i * 0.2, wz(ev.y), 0x66e0ff, 0.45, 0.5, { glow: true, spread: 0.1 });
          break;
        case 'power':
          fx.ring(wx(ev.x), wz(ev.y), ev.kind === 'onda' ? 14 : 2, POWER_COLOR[ev.kind], ev.kind === 'onda' ? 0.9 : 0.5);
          fx.flash(wx(ev.x), 1, wz(ev.y), 14, POWER_COLOR[ev.kind]);
          break;
        case 'baseDown': {
          this.baseDead = true;
          this.crystal.visible = false;
          const x = wx(ev.x);
          const z = wz(ev.y);
          fx.explosion(x, z, true);
          fx.chunks(x, 0.6, z, 0x7ff5ff, 40, 0.11, 3.4);
          fx.ring(x, z, 5, 0x7ff5ff, 0.9);
          fx.shake = 0.5;
          break;
        }
      }
    }
  }

  /** Actualiza la escena. `dt` es 0 mientras la partida está en pausa. */
  render(dt: number): void {
    const game = this.game;
    this.time += dt;
    this.waterMat.uniforms.time.value = this.time;
    if (game) {
      if (game.gridVersion !== this.gridVersion) {
        this.gridVersion = game.gridVersion;
        this.buildTerrain(game);
      }
      const live = new Set<number>();
      for (const t of game.tanks) {
        if (!t.alive) continue;
        live.add(t.id);
        let m = this.tanks.get(t.id);
        if (!m) {
          m = createTank(t);
          this.tanks.set(t.id, m);
          this.scene.add(m.group);
        }
        m.group.position.set(wx(t.x + 1), 0, wz(t.y + 1));
        animateTank(m, t, dt, this.time, game.frozen > 0);
        m.smoke -= dt;
        if (m.smoke <= 0) {
          const hurt = t.kind === 'coloso' && t.hp <= 2;
          if (hurt) this.effects.puff(wx(t.x + 1), 0.55, wz(t.y + 1), 0x3a3634, 0.35, 0.8, { rise: 0.8, alpha: 0.65 });
          else if (t.moving && this.quality === 'alta') this.effects.puff(wx(t.x + 1), 0.1, wz(t.y + 1), REGIONS[this.region].ground, 0.35, 0.5, { rise: 0.15, alpha: 0.35 });
          m.smoke = hurt ? 0.12 : 0.18;
        }
      }
      for (const [id, m] of this.tanks) {
        if (live.has(id)) continue;
        this.removeTank(m);
        this.tanks.delete(id);
      }

      const shells = new Set<number>();
      for (const b of game.bullets) {
        shells.add(b.id);
        let m = this.shells.get(b.id);
        if (!m) {
          m = new Mesh(this.shellGeo, b.player >= 0 ? this.shellMat : this.enemyShellMat);
          m.scale.set(b.dir % 2 ? 2 : 1, 1, b.dir % 2 ? 1 : 2);
          this.shells.set(b.id, m);
          this.scene.add(m);
        }
        m.position.set(wx(b.x), 0.44, wz(b.y));
      }
      for (const [id, m] of this.shells) {
        if (shells.has(id)) continue;
        this.scene.remove(m);
        this.shells.delete(id);
      }

      const powers = new Set<number>();
      for (const p of game.powerUps) {
        powers.add(p.id);
        let m = this.powers.get(p.id);
        if (!m) {
          m = powerModel(p.kind);
          this.powers.set(p.id, m);
          this.scene.add(m);
        }
        m.position.set(wx(p.x + 1), 0.9 + Math.sin(this.time * 4) * 0.1, wz(p.y + 1));
        m.rotation.y = this.time * 2;
        m.visible = p.ttl > 4 || Math.floor(this.time * 8) % 2 === 0;
      }
      for (const [id, m] of this.powers) {
        if (powers.has(id)) continue;
        this.scene.remove(m);
        dispose(m);
        this.powers.delete(id);
      }
      if (!this.baseDead) {
        this.crystal.rotation.y = this.time * 1.2;
        this.crystal.position.y = 0.72 + Math.sin(this.time * 2) * 0.05;
      }
    }
    this.effects.update(dt);
    const k = dt > 0 ? this.effects.shake : 0;
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * k, this.camPos.y + (Math.random() - 0.5) * k, this.camPos.z);
    this.renderer.render(this.scene, this.camera);
  }
}
