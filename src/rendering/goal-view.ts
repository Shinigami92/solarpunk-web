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
  Quaternion,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three/webgpu';
import { attribute } from 'three/tsl';
import type { Director } from '../gameplay/director.ts';
import { Beacons } from './beacons.ts';
import { Blossoms } from './blossoms.ts';
import { ceramic, glowing, merged, PALETTE, turned } from './kit.ts';
import { NEAR_LAYER } from './layers.ts';
import { NearInstances } from './near-instances.ts';
import { SiteView } from './site-view.ts';

const UP = new Vector3(0, 1, 0);
const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const GOLDEN = 0.618034;

/** Everything the player can collect, plant or use. */
export class GoalView {
  readonly group = new Group();
  private readonly director: Director;
  private readonly seeds: InstancedMesh;
  private readonly rings: InstancedMesh;
  private readonly hearts: InstancedMesh;
  private readonly rims: InstancedMesh;
  private readonly flowers: Blossoms;
  private readonly beacons: Beacons;
  private readonly vines: Blossoms;
  private readonly sites: SiteView;
  private readonly shafts: { pads: InstancedMesh; lines: InstancedMesh; power: Float32Array };
  private readonly rungs: NearInstances;
  private readonly cabin: Group;
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly tumble = new Euler();
  private time = 0;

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
    this.rungs = this.addTrellises();
    this.beacons = new Beacons(goals.hearts);
    this.group.add(this.flowers.mesh, this.vines.mesh, this.beacons.mesh);
    for (const { mesh } of [this.flowers, this.vines]) mesh.layers.set(NEAR_LAYER);

    this.shafts = this.addTowerLifts();
    this.cabin = this.createCabin();
    this.sites = new SiteView(director, this.group);
    this.refresh(true);
  }

  private many(geometry: BufferGeometry, material: Material, count: number): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.set(NEAR_LAYER);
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
  private addTrellises(): NearInstances {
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
    return new NearInstances(rungs, 240);
  }

  private solid(geometry: BufferGeometry, material: Material): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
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
      this.beacons.set(id, !awake);
    });
    this.rims.instanceMatrix.needsUpdate = true;
    if (this.hearts.instanceColor) this.hearts.instanceColor.needsUpdate = true;
    goals.vine.forEach((_, i) => this.vines.set(i, i < director.vine.reached, now));

    this.sites.refresh(now);
  }

  /** `x` and `z` tell from where the player looks. */
  update(delta: number, x: number, z: number): void {
    this.time += delta;
    const { director, time } = this;
    const { goals, progress } = director;
    this.updateTowerLifts(delta);
    this.beacons.update(delta, progress.carried > 0);
    this.flowers.update(delta, x, z);
    this.vines.update(delta, x, z);
    this.rungs.update(x, z);
    for (const seed of goals.seeds) {
      const { id } = seed;
      if (progress.seeds.has(id)) {
        this.seeds.setMatrixAt(id, HIDDEN);
        this.rings.setMatrixAt(id, HIDDEN);
        continue;
      }
      const lift = seed.y + 1.1 + Math.sin(time * 1.8 + id) * 0.14;
      this.put(this.seeds, id, seed.x, lift, seed.z, time + id);
      this.matrix.compose(
        this.spot.set(seed.x, lift, seed.z),
        this.turn.setFromEuler(this.tumble.set(time * 0.9 + id, time * 0.6, id)),
        this.size.setScalar(1 + Math.sin(time * 2.4 + id) * 0.06),
      );
      this.rings.setMatrixAt(id, this.matrix);
    }
    this.seeds.instanceMatrix.needsUpdate = true;
    this.rings.instanceMatrix.needsUpdate = true;
    this.sites.update(delta);
  }
}
