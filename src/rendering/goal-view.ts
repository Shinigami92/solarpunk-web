import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Object3D,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three/webgpu';
import type { Control, Director } from '../gameplay/director.ts';
import { SITES } from '../world/plan/layout.ts';

const UP = new Vector3(0, 1, 0);
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

/** Stand-in visuals for everything the player can collect, plant or use. */
export class GoalView {
  readonly group = new Group();
  private readonly director: Director;
  private readonly seeds: InstancedMesh;
  private readonly hearts: InstancedMesh;
  private readonly vines: InstancedMesh;
  private readonly controls = new Map<string, Mesh>();
  private readonly beam: InstancedMesh;
  private readonly blades = new Object3D();
  private readonly head = new Object3D();
  private readonly basins: Mesh[] = [];
  private readonly lamps: Mesh[] = [];
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private time = 0;
  private spin = 0;

  constructor(director: Director) {
    this.director = director;
    const { goals } = director;
    const glow = (color: number, strength = 1): MeshBasicNodeMaterial => {
      const material = new MeshBasicNodeMaterial({
        color: new Color(color).multiplyScalar(strength),
      });
      material.fog = false;
      return material;
    };
    const solid = (color: number): MeshStandardNodeMaterial =>
      new MeshStandardNodeMaterial({ color, roughness: 0.7 });

    this.seeds = this.many(
      new IcosahedronGeometry(0.22, 1),
      glow(0xffc04d, 2.2),
      goals.seeds.length,
    );
    this.hearts = this.many(
      new CylinderGeometry(1, 0.75, 0.7, 16),
      solid(0xffffff),
      goals.hearts.length,
    );
    this.vines = this.many(new IcosahedronGeometry(0.4, 1), glow(0xff8fb0, 1.6), goals.vine.length);
    const trellis = this.many(
      new BoxGeometry(0.12, 1, 1.6),
      solid(0x8a5a33),
      goals.trellises.length,
    );
    goals.trellises.forEach(({ x, z, bottom, top, facing }, i) => {
      this.put(trellis, i, x, (bottom + top) / 2, z, -facing, 1, top - bottom, 1);
    });
    this.beam = this.many(new CylinderGeometry(0.06, 0.06, 1, 6), glow(0xffe08a, 3), 16);

    for (const control of director.controls) this.addControl(control, solid);
    this.addSites(solid, glow);
    this.refresh();
  }

  private many(geometry: BufferGeometry, material: Material, count: number): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  private put(
    mesh: InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    this.matrix.compose(
      this.spot.set(x, y, z),
      this.turn.setFromAxisAngle(UP, yaw),
      this.size.set(sx, sy, sz),
    );
    mesh.setMatrixAt(index, this.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }

  private addControl(control: Control, solid: (color: number) => Material): void {
    const { site, index, x, y, z } = control;
    const mirror = site === 'solar';
    const height = mirror ? 1.5 : 1.1;
    const post = new Mesh(new CylinderGeometry(0.09, 0.14, height, 10), solid(0x5b7f72));
    post.position.set(x, y + height / 2, z);
    const handle = new Mesh(
      mirror ? new BoxGeometry(0.08, 1.1, 1.5) : new BoxGeometry(0.9, 0.12, 0.12),
      solid(mirror ? 0xdfeaf2 : site === 'stop' ? 0x3f7350 : 0xc77b3a),
    );
    handle.position.set(x, y + height + (mirror ? 0.45 : 0.05), z);
    post.castShadow = handle.castShadow = true;
    this.group.add(post, handle);
    this.controls.set(`${site}-${index}`, handle);
  }

  private addSites(
    solid: (color: number) => Material,
    glow: (color: number, strength?: number) => Material,
  ): void {
    const { director } = this;
    const at = (id: string) => SITES.find((site) => site.id === id)!;
    const ground = (x: number, z: number): number =>
      director.controls.find((c) => Math.hypot(c.x - x, c.z - z) < 40)?.y ?? 0;

    const target = director.gridPlace(director.solar.target.x, director.solar.target.z);
    const tower = new Mesh(new CylinderGeometry(0.5, 0.9, 9, 12), solid(0xd9c39a));
    tower.position.set(target.x, ground(target.x, target.z) + 4.5, target.z);

    const wind = at('wind');
    const base = ground(wind.x, wind.z);
    const mast = new Mesh(new CylinderGeometry(0.9, 2, 46, 16), solid(0xe9e2d0));
    mast.position.set(wind.x, base + 23, wind.z);
    this.head.position.set(wind.x, base + 46, wind.z);
    for (let i = 0; i < 3; i++) {
      const blade = new Mesh(new BoxGeometry(0.4, 17, 1.5).translate(0, 9, 0), solid(0xf4efe2));
      blade.rotation.x = (i / 3) * Math.PI * 2;
      blade.castShadow = true;
      this.blades.add(blade);
    }
    this.blades.position.x = 2.4;
    this.head.add(this.blades, new Mesh(new BoxGeometry(4, 2, 2), solid(0xc77b3a)));

    const water = at('water');
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      const basin = new Mesh(new CylinderGeometry(3, 3, 0.4, 24), glow(0x2c4a50));
      basin.position.set(
        water.x + Math.cos(angle) * 7,
        ground(water.x, water.z) + 0.2,
        water.z + Math.sin(angle) * 7,
      );
      this.basins.push(basin);
    }
    for (const control of director.controls.filter(({ site }) => site === 'tram')) {
      const lamp = new Mesh(new IcosahedronGeometry(0.2, 1), glow(0x40332a));
      lamp.position.set(control.x, control.y + 1.9, control.z);
      this.lamps.push(lamp);
    }
    for (const mesh of [tower, mast]) mesh.castShadow = true;
    this.group.add(tower, mast, this.head, ...this.basins, ...this.lamps);
  }

  /** Shows the current state after something changed. */
  refresh(): void {
    const { director } = this;
    const { goals, progress } = director;
    const color = new Color();
    goals.hearts.forEach(({ id, x, y, z }) => {
      this.put(this.hearts, id, x, y + 0.35, z);
      this.hearts.setColorAt(id, color.set(progress.hearts.has(id) ? 0x59b05e : 0x7d6d5a));
    });
    if (this.hearts.instanceColor) this.hearts.instanceColor.needsUpdate = true;

    const { path } = director.solar.trace();
    const y = (director.controls.find(({ site }) => site === 'solar')?.y ?? 0) + 1.95;
    for (let i = 0; i < 16; i++) {
      const from = path[i];
      const to = path[i + 1];
      if (!from || !to) {
        this.beam.setMatrixAt(i, HIDDEN);
        continue;
      }
      const a = director.gridPlace(from.x, from.z);
      const b = director.gridPlace(to.x, to.z);
      const span = new Vector3(b.x - a.x, 0, b.z - a.z);
      const length = span.length();
      this.matrix.compose(
        this.spot.set((a.x + b.x) / 2, y, (a.z + b.z) / 2),
        this.turn.setFromUnitVectors(UP, span.normalize()),
        this.size.set(1, length, 1),
      );
      this.beam.setMatrixAt(i, this.matrix);
    }
    this.beam.instanceMatrix.needsUpdate = true;

    const flow = director.water.flow().basins;
    this.basins.forEach((basin, i) => {
      (basin.material as MeshBasicNodeMaterial).color.set(flow.has(i) ? 0x4fd0dd : 0x2c4a50);
    });
    const { powered } = director.tram.route();
    this.lamps.forEach((lamp, i) => {
      (lamp.material as MeshBasicNodeMaterial).color.set(powered.includes(i) ? 0xffb347 : 0x40332a);
    });
  }

  update(delta: number): void {
    this.time += delta;
    const { director, time } = this;
    const { goals, progress, vine } = director;
    const ease = 1 - Math.exp(-7 * delta);
    for (const { id, x, y, z } of goals.seeds) {
      if (progress.seeds.has(id)) this.seeds.setMatrixAt(id, HIDDEN);
      else {
        const lift = 1.1 + Math.sin(time * 1.8 + id) * 0.14;
        this.put(this.seeds, id, x, y + lift, z, time + id);
      }
    }
    this.seeds.instanceMatrix.needsUpdate = true;
    goals.vine.forEach(({ x, y, z }, i) => {
      const next =
        i === vine.reached ? 1.4 + Math.sin(time * 4) * 0.2 : i < vine.reached ? 0.8 : 0.5;
      this.put(this.vines, i, x, y + 1, z, 0, next, next, next);
    });
    director.solar.mirrors.forEach(({ turn }, i) => {
      const handle = this.controls.get(`solar-${i}`)!;
      const goal = (-turn * Math.PI) / 4;
      handle.rotation.y +=
        Math.atan2(Math.sin(goal - handle.rotation.y), Math.cos(goal - handle.rotation.y)) * ease;
    });
    const swing = (id: string, on: boolean): void => {
      const handle = this.controls.get(id);
      if (handle) handle.rotation.z += ((on ? 0.7 : -0.7) - handle.rotation.z) * ease;
    };
    director.water.gates.forEach((gate, i) => swing(`water-${i}`, gate === 1));
    director.tram.points.forEach((point, i) => swing(`tram-${i}`, point === 1));
    director.wind.clamps.forEach((open, i) => swing(`wind-${i}`, open));
    const goal = (-director.wind.heading / 8) * Math.PI * 2;
    this.head.rotation.y +=
      Math.atan2(Math.sin(goal - this.head.rotation.y), Math.cos(goal - this.head.rotation.y)) *
      (1 - Math.exp(-2 * delta));
    this.spin +=
      ((progress.sites.has('wind') ? 1.5 : 0) - this.spin) * (1 - Math.exp(-0.6 * delta));
    this.blades.rotation.x += this.spin * delta;
  }
}
