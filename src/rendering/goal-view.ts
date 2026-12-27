import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three/webgpu';
import { attribute } from 'three/tsl';
import type { Control, Director } from '../gameplay/director.ts';
import { SITES } from '../world/plan/layout.ts';
import { Blossoms } from './blossoms.ts';
import { ceramic, glowing, merged, metal, PALETTE, turned, wing } from './kit.ts';

const UP = new Vector3(0, 1, 0);
const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const GOLDEN = 0.618034;

type Glow = Mesh<BufferGeometry, MeshStandardNodeMaterial>;

/** Everything the player can collect, plant or use. */
export class GoalView {
  readonly group = new Group();
  private readonly director: Director;
  private readonly seeds: InstancedMesh;
  private readonly rings: InstancedMesh;
  private readonly hearts: InstancedMesh;
  private readonly rims: InstancedMesh;
  private readonly flowers: Blossoms;
  private readonly vines: Blossoms;
  private readonly controls = new Map<string, Object3D>();
  private readonly lights = new Map<string, Glow>();
  private readonly beam: InstancedMesh;
  private readonly blades = new Object3D();
  private readonly head = new Object3D();
  private readonly basins: Glow[] = [];
  private readonly receiver: Glow;
  private readonly shafts: { pads: InstancedMesh; lines: InstancedMesh; power: Float32Array };
  private readonly cabin: Group;
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly tumble = new Euler();
  private time = 0;
  private spin = 0;

  constructor(director: Director) {
    this.director = director;
    const { goals } = director;

    this.seeds = this.many(
      turned(
        [
          [0, -0.24],
          [0.1, -0.2],
          [0.16, -0.08],
          [0.14, 0.06],
          [0.07, 0.2],
          [0, 0.34],
        ],
        10,
      ),
      glowing(PALETTE.gold, 5),
      goals.seeds.length,
    );
    this.rings = this.many(
      new TorusGeometry(0.34, 0.012, 5, 32),
      glowing(0xffe0a0, 3),
      goals.seeds.length,
    );
    this.hearts = this.many(
      turned(
        [
          [0, 0],
          [0.72, 0],
          [0.66, 0.06],
          [0.42, 0.2],
          [0.5, 0.4],
          [0.92, 0.6],
          [1.16, 0.74],
          [1.2, 0.78],
          [1.1, 0.79],
          [0.95, 0.68],
          [0, 0.66],
        ],
        32,
      ),
      ceramic(),
      goals.hearts.length,
    );
    this.rims = this.many(
      new TorusGeometry(1.17, 0.022, 6, 40).rotateX(Math.PI / 2),
      new MeshStandardNodeMaterial({ color: 0x8fe0b4, emissive: 0x49d08a, emissiveIntensity: 1.6 }),
      goals.hearts.length,
    );
    this.flowers = new Blossoms(
      goals.hearts.map(({ id, x, y, z }) => {
        const hue = (id * GOLDEN) % 1;
        // Coral, violet, white-pink and gold, no green or blue petals.
        return {
          x,
          y: y + 0.66,
          z,
          size: 0.95,
          hue: hue < 0.6 ? 0.92 + hue * 0.28 : 0.74 + hue * 0.1,
        };
      }),
    );
    this.vines = new Blossoms(
      goals.vine.map(({ x, y, z }) => ({ x, y: y + 0.25, z, size: 0.8, hue: 0.93 })),
    );
    this.addTrellises();
    this.beam = this.many(
      new CylinderGeometry(0.045, 0.045, 1, 8, 1, true),
      glowing(0xffdf8c, 9),
      16,
    );
    this.beam.castShadow = false;
    this.group.add(this.flowers.mesh, this.vines.mesh);

    for (const control of director.controls) {
      if (control.site !== 'tower') this.addControl(control);
    }
    this.shafts = this.addTowerLifts();
    this.cabin = this.createCabin();
    this.receiver = this.addSites();
    this.refresh(true);
  }

  private many(geometry: BufferGeometry, material: Material, count: number): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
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

  /** Slender lattices of warm wood, one rung every 0.4 m. */
  private addTrellises(): void {
    const { trellises } = this.director.goals;
    const wood = new MeshStandardNodeMaterial({ color: PALETTE.wood, roughness: 0.6 });
    const rails = this.many(
      merged(
        new BoxGeometry(0.06, 1, 0.07).translate(0.06, 0, -0.72),
        new BoxGeometry(0.06, 1, 0.07).translate(0.06, 0, 0),
        new BoxGeometry(0.06, 1, 0.07).translate(0.06, 0, 0.72),
      ),
      wood,
      trellises.length,
    );
    const steps = trellises.map(({ bottom, top }) => Math.floor((top - bottom) / 0.4));
    const rungs = this.many(
      new BoxGeometry(0.045, 0.045, 1.56).translate(0.09, 0, 0),
      wood,
      steps.reduce((sum, count) => sum + count, 0),
    );
    let rung = 0;
    trellises.forEach(({ x, z, bottom, top, facing }, i) => {
      this.put(rails, i, x, (bottom + top) / 2, z, -facing, 1, top - bottom, 1);
      for (let j = 0; j < steps[i]!; j++) {
        this.put(rungs, rung++, x, bottom + 0.3 + j * 0.4, z, -facing);
      }
    });
  }

  private solid(geometry: BufferGeometry, material: Material): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  private addControl({ id, site, index, x, y, z }: Control): void {
    const place = new Group();
    place.position.set(x, y, z);
    const head = new Object3D();
    const light = new Mesh(
      new TorusGeometry(0.17, 0.016, 8, 40).rotateX(Math.PI / 2),
      glowing(site === 'stop' ? 0x7fe8c8 : PALETTE.gold, 2.5),
    ) as Glow;
    if (site === 'solar') {
      place.add(
        this.solid(
          turned([
            [0, 0],
            [0.5, 0],
            [0.46, 0.05],
            [0.16, 0.16],
            [0.075, 0.5],
            [0.06, 1.2],
          ]),
          ceramic(),
        ),
      );
      const mirror = new MeshStandardNodeMaterial({
        color: 0xf4f8ff,
        roughness: 0.03,
        metalness: 1,
      });
      const dish = this.solid(
        new CylinderGeometry(0.78, 0.78, 0.035, 64).rotateZ(Math.PI / 2),
        mirror,
      );
      const ring = this.solid(
        new TorusGeometry(0.8, 0.045, 12, 72).rotateY(Math.PI / 2),
        metal(PALETTE.metal),
      );
      const fork = this.solid(
        new TorusGeometry(0.92, 0.035, 10, 48, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2),
        ceramic(),
      );
      head.position.y = 1.95;
      head.add(dish, ring, fork);
      light.position.y = 1.08;
      light.scale.setScalar(0.62);
    } else {
      const height = site === 'stop' ? 1.25 : 0.98;
      place.add(
        this.solid(
          turned([
            [0, 0],
            [0.32, 0],
            [0.3, 0.05],
            [0.13, 0.2],
            [0.1, height * 0.6],
            [0.2, height * 0.94],
            [0.24, height],
            [0.2, height + 0.03],
            [0, height + 0.035],
          ]),
          ceramic(site === 'tram' ? 0xf0dcc0 : PALETTE.ceramic),
        ),
      );
      head.position.y = height + 0.1;
      if (site === 'water') {
        const wheel = merged(
          new TorusGeometry(0.34, 0.028, 10, 48).rotateY(Math.PI / 2),
          new BoxGeometry(0.03, 0.64, 0.035),
          new BoxGeometry(0.03, 0.035, 0.64),
          new SphereGeometry(0.06, 16, 12),
        );
        const mesh = this.solid(wheel, metal());
        mesh.position.y = 0.32;
        head.add(mesh);
      } else if (site === 'stop') {
        const sail = this.solid(
          wing(
            1.5,
            (t) => 0.5 * Math.sin(Math.PI * (0.12 + t * 0.86)),
            (t) => t * 0.7,
            (t) => t * t * 0.3,
            0.12,
          ),
          ceramic(PALETTE.teal),
        );
        head.add(sail);
      } else {
        const lever = this.solid(
          merged(
            new CylinderGeometry(0.022, 0.03, 0.52, 12).translate(0, 0.26, 0),
            new SphereGeometry(0.062, 20, 14).translate(0, 0.54, 0),
          ),
          metal(),
        );
        head.add(lever);
      }
      light.position.y = height + 0.03;
    }
    place.add(head, light);
    this.group.add(place);
    this.controls.set(id, head);
    if (index >= 0) this.lights.set(id, light);
  }

  /** Light pads in front of the towers and the line of light that their lifts follow. */
  private addTowerLifts(): { pads: InstancedMesh; lines: InstancedMesh; power: Float32Array } {
    const { towers } = this.director;
    const light = (strength: number): MeshStandardNodeMaterial => {
      const material = new MeshStandardNodeMaterial({ color: 0x20302e, roughness: 0.4 });
      material.emissiveNode = attribute<'vec3'>('power', 'vec3').mul(strength);
      return material;
    };
    const pads = this.many(
      merged(
        new TorusGeometry(1.12, 0.035, 8, 64).rotateX(Math.PI / 2).translate(0, 0.05, 0),
        new TorusGeometry(0.82, 0.018, 8, 56).rotateX(Math.PI / 2).translate(0, 0.045, 0),
      ),
      light(3.4),
      towers.length,
    );
    const lines = this.many(
      new CylinderGeometry(0.07, 0.07, 1, 8, 1, true).translate(0, 0.5, 0),
      light(4.5),
      towers.length,
    );
    lines.castShadow = false;
    const power = new Float32Array(towers.length * 3);
    for (const mesh of [pads, lines]) {
      mesh.geometry.setAttribute('power', new InstancedBufferAttribute(power, 3));
    }
    towers.forEach(({ foot, path }, i) => {
      const [, low, high] = path;
      this.put(pads, i, foot.x, foot.y + 0.03, foot.z);
      this.put(lines, i, low!.x, foot.y + 5, low!.z, 0, 1, high!.y - foot.y - 6, 1);
    });
    return { pads, lines, power };
  }

  /** Round glass cabin around the player during the ride. */
  private createCabin(): Group {
    const cabin = new Group();
    const frame = this.solid(
      merged(
        new CylinderGeometry(1.1, 1.1, 0.06, 48).translate(0, -0.03, 0),
        new TorusGeometry(1.1, 0.03, 8, 64).rotateX(Math.PI / 2).translate(0, 1.02, 0),
        new TorusGeometry(1.1, 0.045, 8, 64).rotateX(Math.PI / 2).translate(0, 2.5, 0),
      ),
      ceramic(),
    );
    const ring = new Mesh(
      new TorusGeometry(1.06, 0.018, 8, 64).rotateX(Math.PI / 2).translate(0, 0.03, 0),
      glowing(0x8ff5d8, 3),
    );
    cabin.add(frame, ring);
    cabin.visible = false;
    this.group.add(cabin);
    return cabin;
  }

  private updateTowerLifts(delta: number): void {
    const { pads, lines, power } = this.shafts;
    const { director } = this;
    let changed = false;
    director.towers.forEach((_, i) => {
      const goal = director.liftRuns(i) ? 1 : 0.015;
      const value = power[i * 3 + 1]! / 0.85;
      if (Math.abs(goal - value) < 0.002) return;
      const next = value + (goal - value) * (1 - Math.exp(-1.4 * delta));
      power.set([next * 0.45, next * 0.85, next * 0.68], i * 3);
      changed = true;
    });
    if (changed) {
      for (const mesh of [pads, lines]) mesh.geometry.getAttribute('power').needsUpdate = true;
    }
  }

  /** Moves the cabin with the player. */
  showCabin(x: number, y: number, z: number, visible: boolean): void {
    this.cabin.visible = visible;
    this.cabin.position.set(x, y, z);
  }

  /** The larger machines of the five sites. Returns the light that receives the sun beam. */
  private addSites(): Glow {
    const { director } = this;
    const at = (id: string) => SITES.find((site) => site.id === id)!;
    const ground = (x: number, z: number): number =>
      director.controls.find((c) => Math.hypot(c.x - x, c.z - z) < 40)?.y ?? 0;

    const target = director.gridPlace(director.solar.target.x, director.solar.target.z);
    const tower = new Group();
    tower.position.set(target.x, ground(target.x, target.z), target.z);
    tower.add(
      this.solid(
        turned(
          [
            [0, 0],
            [1.5, 0],
            [1.3, 0.2],
            [0.6, 0.9],
            [0.42, 1.5],
          ],
          64,
        ),
        ceramic(),
      ),
    );
    for (let i = 0; i < 6; i++) {
      const petal = this.solid(
        wing(
          5.2,
          (t) => 1.25 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.8,
          () => Math.PI / 2,
          (t) => 0.5 + Math.sin(t * 2.6) * 1.35,
          0.05,
        ),
        i % 2 === 0 ? ceramic() : metal(0x2f6a72),
      );
      petal.position.y = 0.6;
      petal.rotation.y = (i / 6) * Math.PI * 2;
      tower.add(petal);
    }
    const receiver = new Mesh(new SphereGeometry(0.42, 40, 28), glowing(0x7fffe0, 0.4)) as Glow;
    receiver.position.y = 1.95;
    tower.add(receiver);

    const wind = at('wind');
    const base = ground(wind.x, wind.z);
    const mast = this.solid(
      turned(
        [
          [0, 0],
          [3.4, 0],
          [2.5, 0.8],
          [1.7, 4],
          [1.25, 14],
          [0.95, 30],
          [0.8, 46],
        ],
        64,
      ),
      ceramic(),
    );
    mast.position.set(wind.x, base, wind.z);
    this.head.position.set(wind.x, base + 47, wind.z);
    const blade = wing(
      19,
      (t) => 2.1 * (1 - t) ** 0.55 * (0.35 + 0.65 * Math.min(1, t * 6)) + 0.18,
      (t) => 1.1 * (1 - t) ** 1.8 + 0.12,
      (t) => t * t * -1.5,
      0.16,
      40,
    ).rotateY(Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const mesh = this.solid(blade, ceramic());
      mesh.rotation.x = (i / 3) * Math.PI * 2;
      this.blades.add(mesh);
    }
    this.blades.add(this.solid(new SphereGeometry(1.15, 40, 24).scale(1.5, 1, 1), metal()));
    this.blades.position.x = 2.8;
    this.head.add(
      this.blades,
      this.solid(new SphereGeometry(1.35, 48, 28).scale(2.1, 0.85, 0.9), ceramic()),
      this.solid(
        wing(
          3.4,
          (t) => 2.2 * (1 - t * 0.6),
          () => 0,
          () => 0,
          0.08,
        ).translate(-2.3, 0.6, 0),
        ceramic(PALETTE.coral),
      ),
    );

    const water = at('water');
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      const place = new Group();
      place.position.set(
        water.x + Math.cos(angle) * 7,
        ground(water.x, water.z),
        water.z + Math.sin(angle) * 7,
      );
      place.add(
        this.solid(
          turned(
            [
              [0, 0],
              [2.1, 0],
              [2.3, 0.1],
              [3, 0.62],
              [3.14, 0.7],
              [3.08, 0.76],
              [2.92, 0.7],
              [2.5, 0.3],
              [0, 0.22],
            ],
            72,
          ),
          ceramic(),
        ),
      );
      const surface = new Mesh(
        new CylinderGeometry(2.86, 2.86, 0.02, 64),
        new MeshStandardNodeMaterial({ color: 0x123238, roughness: 0.04 }),
      ) as Glow;
      surface.position.y = 0.66;
      place.add(surface);
      this.basins.push(surface);
      this.group.add(place);
    }
    this.group.add(tower, mast, this.head);
    return receiver;
  }

  /** Shows the current state after something changed. */
  refresh(now = false): void {
    const { director } = this;
    const { goals, progress } = director;
    const color = new Color();
    goals.hearts.forEach(({ id, x, y, z }) => {
      const awake = progress.hearts.has(id);
      this.put(this.hearts, id, x, y, z);
      this.hearts.setColorAt(id, color.set(awake ? 0xffffff : 0x9a8d78));
      if (awake) this.put(this.rims, id, x, y + 0.79, z);
      else this.rims.setMatrixAt(id, HIDDEN);
      this.flowers.set(id, awake, now);
    });
    this.rims.instanceMatrix.needsUpdate = true;
    if (this.hearts.instanceColor) this.hearts.instanceColor.needsUpdate = true;
    goals.vine.forEach((_, i) => this.vines.set(i, i < director.vine.reached, now));

    const { path, solved } = director.solar.trace();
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
    this.receiver.material.emissiveIntensity = solved ? 7 : 0.4;

    const flow = director.water.flow().basins;
    this.basins.forEach(({ material }, i) => {
      material.emissive.set(flow.has(i) ? 0x1fa7b8 : 0x000000);
      material.emissiveIntensity = 0.55;
    });
    const { powered } = director.tram.route();
    const lit = (id: string, on: boolean): void => {
      const light = this.lights.get(id);
      if (light) light.material.emissiveIntensity = on ? 5 : 0.5;
    };
    director.controls.forEach(({ id, site, index }) => {
      if (site === 'tram') lit(id, powered.includes(index));
      else if (site === 'tower') return;
      else if (site === 'stop') lit(id, progress.has('tram'));
      else if (site === 'wind')
        lit(id, index < 3 ? director.wind.clamps[index]! : director.wind.free);
      else lit(id, progress.sites.has(site) || site === 'solar');
    });
  }

  update(delta: number): void {
    this.time += delta;
    const { director, time } = this;
    const { goals, progress } = director;
    const ease = 1 - Math.exp(-7 * delta);
    this.updateTowerLifts(delta);
    this.flowers.update(delta);
    this.vines.update(delta);
    for (const { id, x, y, z } of goals.seeds) {
      if (progress.seeds.has(id)) {
        this.seeds.setMatrixAt(id, HIDDEN);
        this.rings.setMatrixAt(id, HIDDEN);
        continue;
      }
      const lift = y + 1.1 + Math.sin(time * 1.8 + id) * 0.14;
      this.put(this.seeds, id, x, lift, z, time + id);
      this.matrix.compose(
        this.spot.set(x, lift, z),
        this.turn.setFromEuler(this.tumble.set(time * 0.9 + id, time * 0.6, id)),
        this.size.setScalar(1 + Math.sin(time * 2.4 + id) * 0.06),
      );
      this.rings.setMatrixAt(id, this.matrix);
    }
    this.seeds.instanceMatrix.needsUpdate = true;
    this.rings.instanceMatrix.needsUpdate = true;
    director.solar.mirrors.forEach(({ turn }, i) => {
      const handle = this.controls.get(`solar-${i}`)!;
      const goal = (-turn * Math.PI) / 4;
      handle.rotation.y +=
        Math.atan2(Math.sin(goal - handle.rotation.y), Math.cos(goal - handle.rotation.y)) * ease;
    });
    const swing = (id: string, angle: number): void => {
      const handle = this.controls.get(id);
      if (handle) handle.rotation.x += (angle - handle.rotation.x) * ease;
    };
    director.water.gates.forEach((gate, i) => swing(`water-${i}`, gate * Math.PI));
    director.tram.points.forEach((point, i) => swing(`tram-${i}`, point === 1 ? 0.6 : -0.6));
    director.wind.clamps.forEach((open, i) => swing(`wind-${i}`, open ? 0.7 : -0.7));
    const goal = (-director.wind.heading / 8) * Math.PI * 2;
    this.head.rotation.y +=
      Math.atan2(Math.sin(goal - this.head.rotation.y), Math.cos(goal - this.head.rotation.y)) *
      (1 - Math.exp(-2 * delta));
    this.spin +=
      ((progress.sites.has('wind') ? 1.5 : 0) - this.spin) * (1 - Math.exp(-0.6 * delta));
    this.blades.rotation.x += this.spin * delta;
  }
}
