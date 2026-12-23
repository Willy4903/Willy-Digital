/** Vehículos propios, construidos por código. El frente apunta hacia -Z. */
import {
  AdditiveBlending, CircleGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, RingGeometry, type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Tank } from '../sim/game';
import type { Dir } from '../types';
import { treadTexture } from './textures';

export const DIR_ANGLE: Record<Dir, number> = { 0: 0, 1: -Math.PI / 2, 2: Math.PI, 3: Math.PI / 2 };

const PALETTE = {
  p1: { body: 0x14a89a, trim: 0xffc21f },
  p2: { body: 0x8b5cf6, trim: 0x7dfbe0 },
  explorador: { body: 0xa7adb5, trim: 0x5d646e },
  veloz: { body: 0x2f8fd8, trim: 0xdcefff },
  artillero: { body: 0xd9642b, trim: 0x2a1d18 },
  coloso: { body: 0x4f7a3a, trim: 0xd6c25a },
};
const COLOSO_HP = [0x8c2f2a, 0x8a5a2b, 0x6f6e30, 0x4f7a3a];

export interface TankModel {
  group: Group;
  hull: Group;
  turret: Group;
  barrels: Group;
  shield: Mesh;
  marker: Mesh | null;
  body: MeshStandardMaterial;
  tread: Texture;
  wheels: Mesh[];
  recoil: number;
  angle: number;
  turretAngle: number;
  smoke: number;
}

let treadBase: Texture | null = null;

const geo = new Map<string, any>();
function cached<T>(key: string, f: () => T): T {
  if (!geo.has(key)) geo.set(key, f());
  return geo.get(key) as T;
}
const box = (w: number, h: number, d: number, r = 0.03) =>
  cached(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)));
const cyl = (r1: number, r2: number, h: number, seg = 12) =>
  cached(`c${r1},${r2},${h},${seg}`, () => new CylinderGeometry(r1, r2, h, seg));

function add(parent: Group, g: any, m: any, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createTank(t: Tank): TankModel {
  const key = t.player === 0 ? 'p1' : t.player === 1 ? 'p2' : (t.kind as keyof typeof PALETTE);
  const colors = PALETTE[key];
  const body = new MeshStandardMaterial({ color: colors.body, metalness: 0.55, roughness: 0.42 });
  const trim = new MeshStandardMaterial({ color: colors.trim, metalness: 0.6, roughness: 0.35 });
  const dark = new MeshStandardMaterial({ color: 0x2b2e34, metalness: 0.7, roughness: 0.45 });
  treadBase ??= treadTexture();
  const tread = treadBase.clone();
  tread.repeat.set(1, 3);
  const treadMat = new MeshStandardMaterial({ map: tread, roughness: 0.85, metalness: 0.2 });

  const kind = t.kind;
  const wide = kind === 'coloso' ? 0.36 : kind === 'veloz' ? 0.29 : 0.33;
  const long = kind === 'coloso' ? 0.94 : kind === 'veloz' ? 0.84 : 0.88;

  const group = new Group();
  const hull = new Group();
  group.add(hull);
  const wheels: Mesh[] = [];
  for (const side of [-1, 1]) {
    add(hull, box(0.2, 0.22, long, 0.1), treadMat, side * wide, 0.12, 0);
    for (let i = -1; i <= 1; i++) {
      const w = add(hull, cyl(0.075, 0.075, 0.03, 8), trim, side * (wide + 0.11), 0.11, i * long * 0.3);
      w.rotation.z = Math.PI / 2;
      wheels.push(w);
    }
  }
  add(hull, box(wide * 2 - 0.14, 0.2, long * 0.82), body, 0, 0.24, 0);
  add(hull, box(wide * 2 - 0.18, 0.08, 0.22), dark, 0, 0.34, long * 0.3);
  // Glacis delantero.
  const nose = add(hull, box(wide * 2 - 0.2, 0.07, 0.22), trim, 0, 0.31, -long * 0.36);
  nose.rotation.x = 0.45;
  if (kind === 'coloso') {
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) add(hull, box(0.06, 0.18, 0.26), body, side * (wide + 0.13), 0.24, i * 0.29);
    }
  }
  if (t.player >= 0) {
    const lamp = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2b0, emissiveIntensity: 2.2 });
    for (const side of [-1, 1]) add(hull, box(0.08, 0.06, 0.05), lamp, side * 0.14, 0.3, -long * 0.44);
  }

  const turret = new Group();
  turret.position.y = 0.36;
  group.add(turret);
  const barrels = new Group();
  turret.add(barrels);
  const barrel = (x: number, len: number, r: number, muzzle: boolean) => {
    const b = add(barrels, cyl(r, r * 1.15, len, 10), dark, x, 0.08, -0.14 - len / 2);
    b.rotation.x = Math.PI / 2;
    if (muzzle) {
      const m = add(barrels, cyl(r * 1.8, r * 1.8, 0.1, 8), trim, x, 0.08, -0.14 - len);
      m.rotation.x = Math.PI / 2;
    }
  };

  switch (kind) {
    case 'veloz': {
      const dome = add(turret, cyl(0.1, 0.2, 0.14, 4), body, 0, 0.07, 0.02);
      dome.rotation.y = Math.PI / 4;
      barrel(0, 0.36, 0.035, false);
      for (const side of [-1, 1]) add(turret, cyl(0.008, 0.008, 0.34, 5), trim, side * 0.13, 0.22, 0.14).rotation.x = 0.5;
      const fin = add(hull, box(0.4, 0.04, 0.12), trim, 0, 0.42, long * 0.42);
      fin.rotation.x = -0.25;
      break;
    }
    case 'artillero':
      add(turret, box(0.34, 0.16, 0.4, 0.06), body, 0, 0.08, 0.04);
      add(turret, box(0.14, 0.09, 0.14), trim, 0.08, 0.2, 0.1);
      barrel(0, 0.58, 0.045, true);
      break;
    case 'coloso':
      add(turret, cyl(0.24, 0.28, 0.2, 8), body, 0, 0.1, 0.02);
      add(turret, cyl(0.1, 0.12, 0.08, 8), trim, 0, 0.24, 0.06);
      barrel(-0.09, 0.42, 0.045, true);
      barrel(0.09, 0.42, 0.045, true);
      break;
    default:
      add(turret, cyl(0.17, 0.23, 0.17, 6), body, 0, 0.085, 0.03);
      add(turret, cyl(0.07, 0.07, 0.05, 10), trim, 0, 0.19, 0.07);
      barrel(0, 0.42, 0.045, t.player >= 0);
      if (t.player >= 0) {
        add(turret, cyl(0.007, 0.007, 0.42, 5), dark, -0.14, 0.32, 0.14);
        add(turret, box(0.11, 0.07, 0.01), trim, -0.09, 0.5, 0.14);
      }
  }

  const shield = new Mesh(
    cached('shield', () => new IcosahedronGeometry(0.68, 1)),
    new MeshBasicMaterial({ color: 0x8ff6ff, wireframe: true, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false }),
  );
  shield.position.y = 0.3;
  shield.visible = false;
  group.add(shield);

  let marker: Mesh | null = null;
  if (t.player >= 0) {
    marker = new Mesh(
      cached('marker', () => new ConeGeometry(0.11, 0.18, 4)),
      new MeshBasicMaterial({ color: colors.trim, depthTest: false, transparent: true, opacity: 0.9 }),
    );
    marker.rotation.x = Math.PI;
    marker.position.set(0, 1.15, 0);
    marker.renderOrder = 10;
    group.add(marker);
    const ring = new Mesh(
      cached('ring', () => new RingGeometry(0.52, 0.6, 24)),
      new MeshBasicMaterial({ color: colors.body, transparent: true, opacity: 0.75 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    group.add(ring);
  } else {
    const shadow = new Mesh(cached('blob', () => new CircleGeometry(0.5, 16)), new MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.2 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);
  }

  const angle = DIR_ANGLE[t.dir];
  return { group, hull, turret, barrels, shield, marker, body, tread, wheels, recoil: 0, angle, turretAngle: angle, smoke: 0 };
}

const approach = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

export function animateTank(m: TankModel, t: Tank, dt: number, time: number, frozen: boolean): void {
  const target = DIR_ANGLE[t.dir];
  m.angle = approach(m.angle, target, Math.min(1, dt * 22));
  m.turretAngle = approach(m.turretAngle, target, Math.min(1, dt * 11));
  m.hull.rotation.y = m.angle;
  m.turret.rotation.y = m.turretAngle;
  if (t.moving) {
    m.tread.offset.y += dt * 2.4;
    for (const w of m.wheels) w.rotation.x -= dt * 12;
  }
  m.hull.position.y = t.moving ? Math.abs(Math.sin(time * 26 + t.id)) * 0.014 : 0;
  m.recoil = Math.max(0, m.recoil - dt * 0.9);
  m.barrels.position.z = m.recoil;

  const spawn = t.spawning > 0 ? Math.max(0.05, 1 - t.spawning / 0.9) : 1;
  m.group.scale.setScalar(spawn);
  m.shield.visible = t.shield > 0 && (t.shield > 2 || Math.floor(time * 8) % 2 === 0);
  m.shield.rotation.y = time * 2.4;

  if (t.player < 0) {
    if (t.kind === 'coloso') m.body.color.setHex(COLOSO_HP[Math.max(0, Math.min(3, t.hp - 1))]);
    const flash = t.carrier && Math.floor(time * 5) % 2 === 0;
    m.body.emissive.setHex(flash ? 0xff1f4f : frozen ? 0x2a6c9c : 0x000000);
    m.body.emissiveIntensity = flash ? 0.9 : 0.55;
  } else {
    m.body.emissive.setHex(t.stun > 0 && Math.floor(time * 10) % 2 === 0 ? 0xffffff : 0x000000);
    if (m.marker) m.marker.position.y = 1.15 + Math.sin(time * 5) * 0.06;
  }
}

export function disposeTank(m: TankModel): void {
  m.tread.dispose();
  m.group.traverse((o) => {
    if (o instanceof Mesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((x) => x.dispose());
  });
}
