import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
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
  type Node,
} from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  Fn,
  positionGeometry,
  positionLocal,
  positionPrevious,
  positionView,
  vec3,
} from 'three/tsl';
import type { Director } from '../gameplay/director.ts';
import { bowlMaterial, buildBowl } from './bowl.ts';
import { Beacons } from './beacons.ts';
import { Blossoms } from './blossoms.ts';
import { ceramic, glowing, merged, PALETTE } from './kit.ts';
import { NEAR_LAYER } from './layers.ts';
import { buildSeed, seedMaterial } from './seed.ts';
import { NearInstances, NearPlaces } from './near-instances.ts';
import type { ShuntingView } from './shunting.ts';
import { SiteView } from './site-view.ts';

const UP = new Vector3(0, 1, 0);
/** Metres up to which seeds and the stone bowls are drawn. */
const SEED_REACH = 260;
const HEART_REACH = 320;
const CABIN_REACH = 230;
const GOLDEN = 0.618034;
/** Radius of the lines of light that the lifts follow, in metres. */
const LINE = 0.07;
/** Least width of such a line for each metre of distance: a little more than a pixel. */
const LEAST = 0.0014;

/**
 * Upright rods of light get wider with the distance and less bright in return. Narrower than a
 * pixel they would break into rows of white dots while the player flies.
 */
function keepWide(material: MeshStandardNodeMaterial, radius: number): void {
  const wider = (distance: Node<'float'>): Node<'float'> =>
    distance.mul(LEAST / (radius * 2)).max(1) as Node<'float'>;
  material.positionNode = (
    Fn as unknown as (f: (builder: { needsPreviousData(): boolean }) => Node) => () => Node<'vec3'>
  )((builder) => {
    const wide = wider(cameraPosition.distance(positionLocal) as Node<'float'>);
    const out = positionGeometry
      .mul(vec3(1, 0, 1))
      .mul(wide.sub(1))
      .toVar();
    if (builder.needsPreviousData()) positionPrevious.addAssign(out);
    return positionLocal.add(out);
  })();
  const dim = wider(positionView.length() as Node<'float'>).pow(-0.8);
  material.emissiveNode = (material.emissiveNode as Node<'vec3'>).mul(dim) as never;
}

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
  private readonly shafts: { pads: NearInstances; lines: InstancedMesh; power: Float32Array };
  private readonly rungs: NearInstances;
  private readonly cabin: Group;
  /** Cabins that wait at the foot of the towers whose lifts have power. */
  private readonly waiting: readonly InstancedMesh[];
  private readonly nearTowers: NearPlaces;
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly tumble = new Euler();
  private readonly color = new Color();
  private readonly nearHearts: NearPlaces;
  /** True when a stone flower has changed. */
  private stale = true;
  private time = 0;
  /** True when a cabin came or went. */
  private moved = true;
  private riding = false;

  constructor(director: Director) {
    this.director = director;
    const { goals } = director;

    this.seeds = this.many(buildSeed(), seedMaterial(), goals.seeds.length);
    this.rings = this.many(
      new TorusGeometry(0.34, 0.012, 5, 32),
      glowing(0xffcf7a, 1.9),
      goals.seeds.length,
    );
    this.hearts = this.many(buildBowl(), bowlMaterial(), goals.hearts.length);
    this.rims = this.many(
      new TorusGeometry(1.088, 0.012, 6, 72).rotateX(Math.PI / 2),
      new MeshStandardNodeMaterial({ color: 0x8fe0b4, emissive: 0x49d08a, emissiveIntensity: 1.6 }),
      goals.hearts.length,
    );
    this.flowers = new Blossoms(
      goals.hearts.map(({ id, x, y, z }) => {
        const hue = (id * GOLDEN) % 1;
        // Coral, violet, white-pink and gold, no green or blue petals.
        return {
          x,
          y: y + 0.715,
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
    this.addDecks();
    this.beacons = new Beacons(goals.hearts);
    this.group.add(this.flowers.mesh, this.vines.mesh, this.beacons.mesh);
    for (const { mesh } of [this.flowers, this.vines]) mesh.layers.set(NEAR_LAYER);

    // Light doesn't cast shadows.
    this.rings.castShadow = this.rims.castShadow = false;
    this.nearHearts = new NearPlaces(goals.hearts, HEART_REACH);
    this.shafts = this.addTowerLifts();
    this.cabin = this.createCabin();
    this.waiting = this.createWaiting();
    this.nearTowers = new NearPlaces(
      director.towers.map(({ foot }) => foot),
      CABIN_REACH,
    );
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

  /** Boards on two beams, where the way of the vine crosses the slits between the roofs. */
  private addDecks(): void {
    const { decks } = this.director.goals;
    const wood = new MeshStandardNodeMaterial({ color: PALETTE.wood, roughness: 0.65 });
    const dark = new MeshStandardNodeMaterial({ color: 0x6d4527, roughness: 0.7 });
    const boards: BufferGeometry[] = [];
    const frame: BufferGeometry[] = [];
    for (const { x, z, angle, length, width, top, base } of decks) {
      const set = (geometry: BufferGeometry, along: number, y: number, across: number) =>
        geometry.translate(along, y, across).rotateY(-angle).translate(x, 0, z);
      const count = Math.round(length / 0.2);
      const pitch = length / count;
      for (let i = 0; i < count; i++) {
        // No two boards are sawn alike.
        const odd = ((i * GOLDEN) % 1) * 0.12;
        const along = (i + 0.5) * pitch - length / 2;
        boards.push(
          set(new BoxGeometry(pitch - 0.018, 0.05, width - 0.06 + odd), along, top - 0.025, 0),
        );
      }
      for (const side of [-0.36, 0.36]) {
        frame.push(set(new BoxGeometry(length, 0.14, 0.12), 0, top - 0.12, side * width));
        const foot = top - 0.19 - base;
        const at = 0.12 - length / 2;
        frame.push(set(new BoxGeometry(0.14, foot, 0.14), at, base + foot / 2, side * width));
        frame.push(set(new BoxGeometry(0.14, foot, 0.14), at + 1, base + foot / 2, side * width));
      }
    }
    this.group.add(this.solid(merged(...boards), wood), this.solid(merged(...frame), dark));
  }

  private solid(geometry: BufferGeometry, material: Material): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /** Light pads in front of the towers and the line of light that their lifts follow. */
  private addTowerLifts(): { pads: NearInstances; lines: InstancedMesh; power: Float32Array } {
    const { towers } = this.director;
    const light = (strength: number): MeshStandardNodeMaterial => {
      const material = new MeshStandardNodeMaterial({ color: 0x20302e, roughness: 0.4 });
      material.emissiveNode = attribute<'vec3'>('power', 'vec3').mul(strength);
      return material;
    };
    const pads = this.many(
      merged(
        new TorusGeometry(1.12, 0.035, 6, 48).rotateX(Math.PI / 2).translate(0, 0.05, 0),
        new TorusGeometry(0.82, 0.018, 5, 40).rotateX(Math.PI / 2).translate(0, 0.045, 0),
      ),
      light(3.4),
      towers.length,
    );
    // Without power a dark rod would hang in the air.
    const beam = light(4.5);
    beam.opacityNode = attribute<'vec3'>('power', 'vec3').length().step(0.02);
    beam.alphaTest = 0.5;
    keepWide(beam, LINE);
    const lines = this.many(
      new CylinderGeometry(LINE, LINE, 1, 8, 1, true).translate(0, 0.5, 0),
      beam,
      towers.length,
    );
    pads.castShadow = lines.castShadow = false;
    const power = new Float32Array(towers.length * 3);
    const attributes = [pads, lines].map((mesh) => {
      const values = new InstancedBufferAttribute(power.slice(), 3);
      mesh.geometry.setAttribute('power', values);
      return values;
    });
    towers.forEach(({ foot, path }, i) => {
      const [, low, high] = path;
      this.put(pads, i, foot.x, foot.y + 0.03, foot.z);
      this.put(lines, i, low!.x, foot.y + 5, low!.z, 0, 1, high!.y - foot.y - 6, 1);
    });
    return { pads: new NearInstances(pads, 170, [attributes[0]!]), lines, power };
  }

  /** Glass cabins with an open side. The glass is only a few bright edges and a breath of light. */
  private createWaiting(): InstancedMesh[] {
    const { length } = this.director.towers;
    const open = 0.9;
    const around = Math.PI * 2 - open;
    const wall = (height: number, y: number, segments: number): BufferGeometry =>
      new CylinderGeometry(1.1, 1.1, height, segments, 1, true, open / 2, around).translate(
        0,
        y,
        0,
      );
    const posts = [0, 1, 2, 3, 4].map((i) => {
      const angle = open / 2 + (around * i) / 4;
      return new CylinderGeometry(0.028, 0.028, 2.5, 8).translate(
        Math.sin(angle) * 1.1,
        1.25,
        Math.cos(angle) * 1.1,
      );
    });
    const frame = this.many(
      merged(
        new CylinderGeometry(1.16, 1.2, 0.07, 40).translate(0, 0.035, 0),
        new CylinderGeometry(0.55, 1.18, 0.2, 40).translate(0, 2.62, 0),
        new TorusGeometry(1.1, 0.05, 8, 48).rotateX(Math.PI / 2).translate(0, 2.5, 0),
        ...posts,
      ),
      ceramic(),
      length,
    );
    const light = this.many(
      merged(
        new TorusGeometry(0.86, 0.022, 6, 48).rotateX(Math.PI / 2).translate(0, 0.085, 0),
        new TorusGeometry(0.7, 0.035, 6, 40).rotateX(Math.PI / 2).translate(0, 2.5, 0),
      ),
      glowing(0x8ff5d8, 2.6),
      length,
    );
    const glass = this.many(
      wall(2.4, 1.27, 32),
      new MeshStandardNodeMaterial({
        color: 0xbfeee2,
        transparent: true,
        opacity: 0.22,
        roughness: 0.06,
        metalness: 0.2,
        side: DoubleSide,
        depthWrite: false,
      }),
      length,
    );
    glass.castShadow = light.castShadow = false;
    glass.renderOrder = 5;
    return [frame, light, glass];
  }

  private drawWaiting(x: number, z: number): void {
    const { director, waiting } = this;
    let count = 0;
    for (const i of this.nearTowers.shown) {
      const { foot, path } = director.towers[i]!;
      if (!director.liftRuns(i)) continue;
      if (this.riding && Math.hypot(foot.x - x, foot.z - z) < 40) continue;
      // The open side looks away from the tower.
      const yaw = Math.atan2(path[1]!.x - foot.x, path[1]!.z - foot.z);
      for (const mesh of waiting) this.put(mesh, count, foot.x, foot.y + 0.02, foot.z, yaw);
      count++;
    }
    for (const mesh of waiting) {
      mesh.count = count;
      mesh.visible = count > 0;
    }
  }

  /** Round cabin around the player during the ride. */
  private createCabin(): Group {
    const cabin = new Group();
    const frame = this.solid(
      merged(
        ...[0, 1, 2, 3, 4].map((i) => {
          // Without posts, both rings would float.
          const angle = ((i + 0.5) / 5) * Math.PI * 2;
          return new CylinderGeometry(0.02, 0.02, 2.5, 6, 1, true).translate(
            Math.sin(angle) * 1.1,
            1.25,
            Math.cos(angle) * 1.1,
          );
        }),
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
      this.moved = true;
      pads.source(1).set(power);
      pads.touch();
      const values = lines.geometry.getAttribute('power') as InstancedBufferAttribute;
      values.array.set(power);
      values.needsUpdate = true;
    }
  }

  /** Moves the cabin with the player. */
  showCabin(x: number, y: number, z: number, visible: boolean): void {
    if (visible !== this.riding) this.moved = true;
    this.riding = visible;
    this.cabin.visible = visible;
    this.cabin.position.set(x, y, z);
  }

  /** Shows the current state after something changed. */
  refresh(now = false): void {
    const { director } = this;
    const { goals, progress } = director;
    for (const { id } of goals.hearts) {
      const awake = progress.hearts.has(id);
      this.flowers.set(id, awake, now);
      this.beacons.set(id, !awake);
    }
    this.stale = true;
    goals.vine.forEach((_, i) => this.vines.set(i, i < director.vine.reached, now));

    this.sites.refresh(now);
  }

  /** The tram stop, with wagons which the player can bump into. */
  get shunting(): ShuntingView {
    return this.sites.shunting;
  }

  /** Bowls and golden rims of the stone flowers in reach. */
  private drawHearts(): void {
    this.stale = false;
    const { goals, progress } = this.director;
    const { hearts, rims, nearHearts } = this;
    let awake = 0;
    nearHearts.shown.forEach((id, i) => {
      const { x, y, z } = goals.hearts[id]!;
      const blooms = progress.hearts.has(id);
      this.put(hearts, i, x, y, z);
      hearts.setColorAt(i, this.color.set(blooms ? 0xffffff : 0x9a8d78));
      if (blooms) this.put(rims, awake++, x, y + 0.762, z);
    });
    hearts.count = nearHearts.shown.length;
    rims.count = awake;
    hearts.visible = hearts.count > 0;
    rims.visible = awake > 0;
    if (hearts.instanceColor) hearts.instanceColor.needsUpdate = true;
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
    this.shafts.pads.update(x, z);
    if (this.nearHearts.update(x, z) || this.stale) this.drawHearts();
    if (this.nearTowers.update(x, z) || this.moved) {
      this.moved = false;
      this.drawWaiting(x, z);
    }
    let count = 0;
    for (const seed of goals.seeds) {
      const { id } = seed;
      if (progress.seeds.has(id) || Math.hypot(seed.x - x, seed.z - z) > SEED_REACH) continue;
      const lift = seed.y + 1.1 + Math.sin(time * 1.8 + id) * 0.14;
      this.put(this.seeds, count, seed.x, lift, seed.z, time + id);
      this.matrix.compose(
        this.spot.set(seed.x, lift, seed.z),
        this.turn.setFromEuler(this.tumble.set(time * 0.9 + id, time * 0.6, id)),
        this.size.setScalar(1 + Math.sin(time * 2.4 + id) * 0.06),
      );
      this.rings.setMatrixAt(count++, this.matrix);
    }
    this.seeds.count = this.rings.count = count;
    this.seeds.visible = this.rings.visible = count > 0;
    this.rings.instanceMatrix.needsUpdate = true;
    this.sites.update(delta, { x, z });
  }
}
