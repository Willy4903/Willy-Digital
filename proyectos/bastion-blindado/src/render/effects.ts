/** Partículas, escombros, destellos y ondas, todo con reservas reutilizables. */
import {
  AdditiveBlending, BoxGeometry, Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PointLight, Quaternion, RingGeometry, Scene, Sprite, SpriteMaterial, Vector3, Euler,
} from 'three';
import { puffTexture } from './textures';

interface Debris { p: Vector3; v: Vector3; r: Vector3; s: number; life: number }
interface Puff { sprite: Sprite; v: Vector3; life: number; max: number; size: number; grow: number; alpha: number }
interface Ring { mesh: Mesh; life: number; max: number; size: number }

const MAX_DEBRIS = 260;
const rand = (a: number) => (Math.random() - 0.5) * 2 * a;

export class Effects {
  density = 1;
  shake = 0;
  private debris: Debris[] = [];
  private debrisMesh: InstancedMesh;
  private next = 0;
  private puffs: Puff[] = [];
  private nextPuff = 0;
  private lights: Array<{ light: PointLight; life: number }> = [];
  private nextLight = 0;
  private rings: Ring[] = [];
  private nextRing = 0;
  private m = new Matrix4();
  private q = new Quaternion();
  private e = new Euler();
  private sc = new Vector3();

  constructor(scene: Scene) {
    this.debrisMesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.8 }), MAX_DEBRIS);
    this.debrisMesh.frustumCulled = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris.push({ p: new Vector3(), v: new Vector3(), r: new Vector3(), s: 0, life: 0 });
      this.debrisMesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
      this.debrisMesh.setColorAt(i, new Color(0xffffff));
    }
    scene.add(this.debrisMesh);
    const map = puffTexture();
    for (let i = 0; i < 120; i++) {
      const sprite = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false }));
      sprite.visible = false;
      scene.add(sprite);
      this.puffs.push({ sprite, v: new Vector3(), life: 0, max: 1, size: 1, grow: 0, alpha: 1 });
    }
    for (let i = 0; i < 3; i++) {
      const light = new PointLight(0xffa040, 0, 6, 1.5);
      scene.add(light);
      this.lights.push({ light, life: 0 });
    }
    for (let i = 0; i < 8; i++) {
      const mesh = new Mesh(
        new RingGeometry(0.7, 1, 32),
        new MeshBasicMaterial({ color: 0xffd28a, transparent: true, blending: AdditiveBlending, side: DoubleSide, depthWrite: false }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      this.rings.push({ mesh, life: 0, max: 1, size: 1 });
    }
  }

  chunks(x: number, y: number, z: number, color: number, count: number, size: number, power: number): void {
    const c = new Color(color);
    for (let i = 0; i < Math.ceil(count * this.density); i++) {
      const k = this.next++ % MAX_DEBRIS;
      const d = this.debris[k];
      d.p.set(x + rand(0.2), y + rand(0.15), z + rand(0.2));
      d.v.set(rand(power), 1 + Math.random() * power * 1.4, rand(power));
      d.r.set(rand(6), rand(6), rand(6));
      d.s = size * (0.6 + Math.random() * 0.8);
      d.life = 0.8 + Math.random() * 0.7;
      this.debrisMesh.setColorAt(k, c);
    }
    this.debrisMesh.instanceColor!.needsUpdate = true;
  }

  puff(x: number, y: number, z: number, color: number, size: number, life: number, opts: { glow?: boolean; rise?: number; spread?: number; grow?: number; alpha?: number } = {}): void {
    const p = this.puffs[this.nextPuff++ % this.puffs.length];
    const mat = p.sprite.material;
    mat.color.setHex(color);
    mat.blending = opts.glow ? AdditiveBlending : 1;
    p.sprite.position.set(x, y, z);
    p.sprite.visible = true;
    const spread = opts.spread ?? 0.2;
    p.v.set(rand(spread), opts.rise ?? 0.4, rand(spread));
    p.life = p.max = life;
    p.size = size;
    p.grow = opts.grow ?? 1.4;
    p.alpha = opts.alpha ?? 1;
  }

  flash(x: number, y: number, z: number, intensity: number, color = 0xffa040): void {
    const l = this.lights[this.nextLight++ % this.lights.length];
    l.light.position.set(x, y, z);
    l.light.color.setHex(color);
    l.light.intensity = intensity;
    l.life = 0.25;
  }

  ring(x: number, z: number, size: number, color = 0xffd28a, life = 0.45): void {
    const r = this.rings[this.nextRing++ % this.rings.length];
    r.mesh.position.set(x, 0.08, z);
    (r.mesh.material as MeshBasicMaterial).color.setHex(color);
    r.mesh.visible = true;
    r.life = r.max = life;
    r.size = size;
  }

  explosion(x: number, z: number, big: boolean): void {
    const k = big ? 1.5 : 1;
    this.flash(x, 1, z, 22 * k);
    this.ring(x, z, 1.5 * k);
    for (let i = 0; i < 9 * this.density * k; i++) this.puff(x + rand(0.3), 0.3 + rand(0.2), z + rand(0.3), i % 2 ? 0xff7a1a : 0xffd257, 0.6 * k, 0.45, { glow: true, spread: 1.2 });
    for (let i = 0; i < 8 * this.density * k; i++) this.puff(x + rand(0.4), 0.4, z + rand(0.4), 0x4a4440, 0.5 * k, 1.1, { rise: 0.8, alpha: 0.7 });
    this.chunks(x, 0.3, z, 0x33363c, 16 * k, 0.09, 2.6);
    this.chunks(x, 0.3, z, 0xff9a2a, 8 * k, 0.05, 3.2);
    this.shake = Math.min(0.35, this.shake + 0.12 * k);
  }

  clear(): void {
    for (const d of this.debris) d.life = 0;
    for (const p of this.puffs) p.life = 0;
    this.update(0.001);
  }

  update(dt: number): void {
    this.debris.forEach((d, i) => {
      if (d.life < -1) return;
      d.life -= dt;
      if (d.life <= 0) {
        d.life = -2;
        this.debrisMesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
        return;
      }
      d.v.y -= 9 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.p.y < d.s / 2) {
        d.p.y = d.s / 2;
        d.v.y *= -0.35;
        d.v.x *= 0.7;
        d.v.z *= 0.7;
      }
      this.e.set(d.r.x * d.life, d.r.y * d.life, d.r.z * d.life);
      this.m.compose(d.p, this.q.setFromEuler(this.e), this.sc.setScalar(d.s * Math.min(1, d.life * 3)));
      this.debrisMesh.setMatrixAt(i, this.m);
    });
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    for (const p of this.puffs) {
      if (!p.sprite.visible) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        continue;
      }
      const t = 1 - p.life / p.max;
      p.sprite.position.addScaledVector(p.v, dt);
      p.sprite.scale.setScalar(p.size * (0.5 + t * p.grow));
      p.sprite.material.opacity = (1 - t) * p.alpha;
    }
    for (const l of this.lights) {
      if (l.life <= 0) continue;
      l.life -= dt;
      l.light.intensity = l.life <= 0 ? 0 : l.light.intensity * Math.exp(-dt * 9);
    }
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.max;
      r.mesh.scale.setScalar(0.2 + t * r.size);
      (r.mesh.material as MeshBasicMaterial).opacity = 1 - t;
    }
    this.shake = Math.max(0, this.shake - dt * 0.9);
  }
}
