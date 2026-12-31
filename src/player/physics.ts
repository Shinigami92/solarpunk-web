import {
  Capsule,
  ColliderDesc,
  init,
  Ray,
  World,
  type Collider,
  type KinematicCharacterController,
} from '@dimforge/rapier3d-compat';
import { CONFIG } from '../config.ts';
import {
  CHUNK_CELLS,
  CHUNK_COUNT,
  CHUNK_SIZE,
  chunkDistance,
  chunkIndex,
  chunkKey,
  chunkOrigin,
} from '../world/chunks.ts';
import { crossingStrips, crossingVolumes } from '../world/crossings/shape.ts';
import { toCity } from '../world/plan/crossings.ts';
import { furnitureWalls } from '../world/street/walls.ts';
import { archVolumes, closed, measureBridge, type Bridge } from '../world/architecture/bridge.ts';
import type { Quay } from '../world/architecture/quay.ts';
import { forEachDeck, lotHeight } from '../world/greybox.ts';
import { isStation, platformSlabs } from '../world/life/stations.ts';
import { roomVolumes } from '../world/rooms/index.ts';
import { landmarkVolumes } from '../world/towers/landmark.ts';
import { skybridgeRings, skybridgeVolumes } from '../world/towers/skybridge.ts';
import type { Volume } from '../world/towers/volumes.ts';
import { towerHulls, towerProps } from '../world/towers/walls.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { SIDE } from '../world/plan/raster.ts';

export const BODY = { radius: 0.32, height: 1.75 } as const;

/** Highest edge that the player walks up without a jump. */
const STEP_HEIGHT = 0.46;
/** How far behind an edge there has to be ground to stand on. */
const STEP_DEPTH = 0.12;
/** Steepest ground that counts as the top of a step. */
const FLAT = 0.72;
/** The body for sweeps is slimmer by this, so that it never starts inside of what it stands at. */
const SLIM = 0.03;
const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };

const LOAD_RADIUS = 110;
/** Chunks this close exist at once. Others follow one per step, because towers take some time. */
const NEAR_RADIUS = 48;
const KEEP_RADIUS = 170;

const yaw = (angle: number) => ({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) });

interface Slab {
  x: number;
  /** Height of the surface. */
  y: number;
  z: number;
  /** Direction of the length. */
  angle: number;
  slope: number;
  width: number;
  length: number;
}

const slab = ({ x, y, z, angle, slope, width, length }: Slab, half = 0.25): ColliderDesc => {
  const pitch = Math.atan(slope) / 2;
  const turn = -angle / 2;
  return ColliderDesc.cuboid(length / 2, half, width / 2)
    .setTranslation(x, y - half, z)
    .setRotation({
      x: Math.sin(turn) * Math.sin(pitch),
      y: Math.sin(turn) * Math.cos(pitch),
      z: Math.cos(turn) * Math.sin(pitch),
      w: Math.cos(turn) * Math.cos(pitch),
    });
};

/** The walkable strip on top of a quay, one slab between two samples. */
export const quaySlabs = ({ samples }: Quay): Slab[] =>
  samples.slice(1).map((b, i) => {
    const a = samples[i]!;
    const shelf = (a[5] + b[5]) / 2;
    // The strip reaches from the coping back to the land.
    const middle = (0.28 - shelf) / 2;
    const run = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return {
      x: (a[0] + b[0]) / 2 + ((a[2] + b[2]) / 2) * middle,
      y: (a[4] + b[4]) / 2 + 0.04,
      z: (a[1] + b[1]) / 2 + ((a[3] + b[3]) / 2) * middle,
      angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
      slope: (b[4] - a[4]) / (run || 1),
      width: shelf + 0.28,
      length: run + 0.3,
    };
  });

/** Height of a railing above the deck of a bridge. */
const RAIL = 1.1;

/** The railings on both sides of a bridge, by their upper edge. They leave side streets open. */
export const bridgeRails = (bridge: Bridge): Slab[] => {
  const { points, width, gaps } = bridge;
  const { run, length } = measureBridge(points);
  const result: Slab[] = [];
  for (const [i, b] of points.slice(1).entries()) {
    const a = points[i]!;
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const long = Math.hypot(dx, dz) || 1;
    const [from, to] = [run[i]! / length, run[i + 1]! / length];
    gaps.forEach((open, hand) => {
      const side = hand === 0 ? 1 : -1;
      for (const [start, end] of closed(open)) {
        const [t0, t1] = [Math.max(from, start), Math.min(to, end)];
        if (t1 - t0 < 1e-6) continue;
        const t = ((t0 + t1) / 2 - from) / (to - from);
        result.push({
          x: a[0] + dx * t - (dz / long) * side * (width / 2),
          y: a[1] + (b[1] - a[1]) * t + RAIL,
          z: a[2] + dz * t + (dx / long) * side * (width / 2),
          angle: Math.atan2(dz, dx),
          slope: (b[1] - a[1]) / long,
          width: 0.14,
          length: (t1 - t0) * length + 0.1,
        });
      }
    });
  }
  return result;
};

const cuboid = ({ x, z, angle, width, depth, bottom, top }: Volume): ColliderDesc =>
  ColliderDesc.cuboid(depth / 2, (top - bottom) / 2, width / 2)
    .setTranslation(x, (top + bottom) / 2, z)
    .setRotation(yaw(-angle));

/** The solid part of a tree. */
export interface Trunk {
  x: number;
  /** Height of the root. */
  y: number;
  z: number;
  radius: number;
  height: number;
}

/** Collision for the player. Only the surroundings of the player exist here. */
export class Physics {
  readonly movement = { x: 0, y: 0, z: 0 };
  grounded = false;
  private readonly world: World;
  private readonly controller: KinematicCharacterController;
  private readonly body: Collider;
  private readonly chunks = new Map<number, Collider[]>();
  private readonly trunks = new Map<number, readonly Trunk[]>();
  private readonly planted = new Map<number, Collider[]>();
  private readonly posts = new Map<string, Collider[]>();
  private readonly plan: CityPlan;
  private readonly wish = { x: 0, y: 0, z: 0 };
  private readonly target = { x: 0, y: 0, z: 0 };
  private readonly probe = new Capsule(BODY.height / 2 - BODY.radius, BODY.radius - SLIM);
  private snap = true;
  /** While the body is above an edge: the way that is left until its middle is over the step. */
  private readonly stepping = { x: 0, z: 0, left: 0 };

  private constructor(plan: CityPlan) {
    this.plan = plan;
    this.world = new World({ x: 0, y: 0, z: 0 });
    this.world.timestep = CONFIG.loop.step;
    this.controller = this.world.createCharacterController(0.02);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((58 * Math.PI) / 180);
    this.body = this.world.createCollider(
      ColliderDesc.capsule(BODY.height / 2 - BODY.radius, BODY.radius),
    );
  }

  static async create(plan: CityPlan): Promise<Physics> {
    await init();
    return new Physics(plan);
  }

  /** Round posts of something that changes its shape, for example a light garden. */
  setPosts(id: string, posts: readonly { x: number; y: number; z: number }[], radius: number) {
    for (const collider of this.posts.get(id) ?? []) this.world.removeCollider(collider, false);
    this.posts.set(
      id,
      posts.map(({ x, y, z }) =>
        this.world.createCollider(ColliderDesc.cylinder(1, radius).setTranslation(x, y + 1, z)),
      ),
    );
    this.world.step();
  }

  /** Loads and removes collision around a position. */
  surround(x: number, z: number): void {
    let changed = false;
    let built = false;
    for (const [key, colliders] of this.chunks) {
      const distance = chunkDistance(key % CHUNK_COUNT, Math.floor(key / CHUNK_COUNT), x, z);
      if (distance < KEEP_RADIUS) continue;
      for (const collider of colliders) this.world.removeCollider(collider, false);
      this.chunks.delete(key);
      this.uproot(key);
      changed = true;
    }
    const last = CHUNK_COUNT - 1;
    const x1 = Math.min(last, chunkIndex(x + LOAD_RADIUS));
    const z1 = Math.min(last, chunkIndex(z + LOAD_RADIUS));
    for (let cz = Math.max(0, chunkIndex(z - LOAD_RADIUS)); cz <= z1; cz++) {
      for (let cx = Math.max(0, chunkIndex(x - LOAD_RADIUS)); cx <= x1; cx++) {
        const key = chunkKey(cx, cz);
        const far = chunkDistance(cx, cz, x, z);
        if (this.chunks.has(key) || far > (built ? NEAR_RADIUS : LOAD_RADIUS)) continue;
        this.chunks.set(
          key,
          this.describe(cx, cz).map((desc) => this.world.createCollider(desc)),
        );
        this.plant(key);
        changed = built = true;
      }
    }
    if (changed) this.world.step();
  }

  private describe(cx: number, cz: number): ColliderDesc[] {
    const { plan } = this;
    const x0 = chunkOrigin(cx);
    const z0 = chunkOrigin(cz);
    const side = CHUNK_CELLS + 1;
    const heights = new Float32Array(side * side);
    // Rapier wants the heights column by column, with columns along x.
    for (let ix = 0; ix < side; ix++) {
      for (let iz = 0; iz < side; iz++) {
        const cell = (cz * CHUNK_CELLS + iz) * SIDE + cx * CHUNK_CELLS + ix;
        heights[ix * side + iz] = plan.height.data[cell]!;
      }
    }
    const result = [
      ColliderDesc.heightfield(CHUNK_CELLS, CHUNK_CELLS, heights, {
        x: CHUNK_SIZE,
        y: 1,
        z: CHUNK_SIZE,
      }).setTranslation(x0 + CHUNK_SIZE / 2, 0, z0 + CHUNK_SIZE / 2),
    ];
    for (const bridge of plan.skybridges) {
      const { x, z } = bridge.from;
      if (chunkIndex(x) !== cx || chunkIndex(z) !== cz) continue;
      result.push(...[...skybridgeVolumes(bridge), ...skybridgeRings(bridge)].map(cuboid));
    }
    if (chunkIndex(0) === cx && chunkIndex(0) === cz) {
      result.push(...landmarkVolumes(plan.height.sample(0, 0), true).map(cuboid));
    }
    for (const item of plan.furniture) {
      if (chunkIndex(item.x) !== cx || chunkIndex(item.z) !== cz) continue;
      result.push(...furnitureWalls(item).map(cuboid));
      if (isStation(item)) result.push(...platformSlabs(item).map((strip) => slab(strip, 0.45)));
    }
    for (const { x, y, z, height } of plan.lamps) {
      if (chunkIndex(x) !== cx || chunkIndex(z) !== cz) continue;
      result.push(ColliderDesc.cylinder(height / 4, 0.1).setTranslation(x, y + height / 4, z));
    }
    for (const lot of plan.lots) {
      if (lot.floors === 0 || chunkIndex(lot.x) !== cx || chunkIndex(lot.z) !== cz) continue;
      if (lot.roof === 'tower') {
        const ground = (x: number, z: number): number => plan.height.sample(x, z);
        for (const hull of towerHulls(lot)) result.push(ColliderDesc.convexHull(hull)!);
        result.push(...towerProps(lot, ground).map(cuboid));
        continue;
      }
      if (lot.room) {
        result.push(...roomVolumes(lot).map(cuboid));
        continue;
      }
      const half = (lotHeight(lot.floors) + 6) / 2;
      result.push(
        ColliderDesc.cuboid(lot.depth / 2, half, lot.width / 2)
          .setTranslation(lot.x, lot.y - 6 + half, lot.z)
          .setRotation(yaw(-lot.facing)),
      );
    }
    forEachDeck(plan, cx, cz, (deck) => result.push(slab(deck)));
    for (const bridge of plan.bridges) {
      if (chunkIndex(bridge.x) !== cx || chunkIndex(bridge.z) !== cz) continue;
      result.push(...bridgeRails(bridge).map((strip) => slab(strip, RAIL / 2 + 0.05)));
      result.push(...archVolumes(bridge).map(cuboid));
    }
    for (const crossing of plan.crossings) {
      if (chunkIndex(crossing.x) !== cx || chunkIndex(crossing.z) !== cz) continue;
      result.push(...crossingStrips(crossing).map((strip) => slab(strip, strip.deep / 2)));
      result.push(...crossingVolumes(crossing).map(cuboid));
      for (const { x, y, z, r } of crossing.pads) {
        const [px, pz] = toCity(crossing, x, z);
        result.push(ColliderDesc.cylinder(0.08, r).setTranslation(px, y - 0.08, pz));
      }
    }
    for (const quay of plan.quays) {
      if (chunkIndex(quay.x) !== cx || chunkIndex(quay.z) !== cz) continue;
      // Down to the bed, so that nobody swims into the wall.
      result.push(...quaySlabs(quay).map((strip) => slab(strip, 2)));
    }
    return result;
  }

  /**
   * Makes the trees of a chunk solid. The list comes with every level of detail, and the distant
   * ones leave out trees on roofs.
   */
  setTrunks(key: number, trunks: readonly Trunk[]): void {
    if ((this.trunks.get(key)?.length ?? 0) >= trunks.length) return;
    this.trunks.set(key, trunks);
    if (!this.chunks.has(key)) return;
    this.uproot(key);
    this.plant(key);
    this.world.step();
  }

  private plant(key: number): void {
    const colliders = (this.trunks.get(key) ?? []).map(({ x, y, z, radius, height }) =>
      this.world.createCollider(
        ColliderDesc.cylinder(height / 2 + 0.5, radius).setTranslation(x, y + height / 2 - 0.5, z),
      ),
    );
    this.planted.set(key, colliders);
  }

  private uproot(key: number): void {
    for (const collider of this.planted.get(key) ?? []) this.world.removeCollider(collider, false);
    this.planted.delete(key);
  }

  /** Adds something that moves, such as a tram. */
  addMover(desc: ColliderDesc): Collider {
    return this.world.createCollider(desc);
  }

  /** Makes new positions of moving colliders known. */
  refresh(): void {
    this.world.step();
  }

  /** The collider right below the feet. */
  under(x: number, y: number, z: number): Collider | undefined {
    const ray = new Ray({ x, y: y + 0.5, z }, { x: 0, y: -1, z: 0 });
    return this.world.castRay(ray, 1, true, undefined, undefined, this.body)?.collider;
  }

  /** Puts the feet at a position without checking for collisions. */
  place(x: number, y: number, z: number): void {
    this.target.x = x;
    this.target.y = y + BODY.height / 2;
    this.target.z = z;
    this.body.setTranslation(this.target);
  }

  setSnap(enabled: boolean): void {
    this.snap = enabled;
  }

  /** Tries to move the body and stores the result in `movement` and `grounded`. */
  move(x: number, y: number, z: number): void {
    const { stepping, movement } = this;
    const wasGrounded = this.grounded;
    const onward = x * stepping.x + z * stepping.z;
    if (!this.snap || onward <= 0) stepping.left = 0;
    const above = stepping.left > 0;
    this.slide(x, above ? 0 : y, z, this.snap && !above);
    if (above) {
      this.grounded = true;
      stepping.left -= Math.max(0, movement.x * stepping.x + movement.z * stepping.z);
    }
    if (!this.snap || !wasGrounded) return;
    const { x: mx, y: my, z: mz } = movement;
    const wish = Math.hypot(x, z);
    if (wish < 1e-4 || Math.hypot(x - mx, z - mz) < wish * 0.12) return;
    // Sometimes the controller takes even ground for an obstacle. Slightly above it the way is free.
    this.slide(x, 0.004, z, false);
    this.grounded = true;
    if (Math.hypot(movement.x, movement.z) < Math.hypot(mx, mz) * 1.05) {
      movement.x = mx;
      movement.y = my;
      movement.z = mz;
    }
    this.stepUp(x, z);
  }

  private slide(x: number, y: number, z: number, snap: boolean): void {
    if (snap) this.controller.enableSnapToGround(0.35);
    else this.controller.disableSnapToGround();
    this.wish.x = x;
    this.wish.y = y;
    this.wish.z = z;
    this.controller.computeColliderMovement(this.body, this.wish);
    this.controller.computedMovement(this.movement);
    this.grounded = this.controller.computedGrounded();
  }

  /**
   * Lifts the body over a low edge that has stopped it. The step of Rapier's own controller fails
   * at random, depending on the distance to the edge.
   */
  private stepUp(x: number, z: number): void {
    const { movement, stepping, target } = this;
    const wish = Math.hypot(x, z);
    let dx = x - movement.x;
    let dz = z - movement.z;
    const lost = Math.hypot(dx, dz);
    if (wish < 1e-4 || lost < wish * 0.12) return;
    dx /= lost;
    dz /= lost;
    const free = this.sweep(target.x, target.y, target.z, 0, 1, 0, STEP_HEIGHT + 0.1) - SLIM;
    const rise = Math.min(free, STEP_HEIGHT);
    if (rise < 0.05) return;
    const reach = BODY.radius + STEP_DEPTH;
    if (this.sweep(target.x, target.y + rise, target.z, dx, 0, dz, reach) < reach) return;
    const height = this.edge(dx * reach, dz * reach, rise);
    // A head inside of a ceiling could never move again.
    if (height < 0.03 || height + 0.04 > free) return;
    // Slopes slow the body down as well, but they keep rising.
    const before = this.edge(dx * (reach - 0.08), dz * (reach - 0.08), rise);
    if (movement.y > wish * 0.3 && Math.abs(height - before) > 0.012) return;
    movement.x = x;
    movement.y = height + 0.02;
    movement.z = z;
    this.grounded = true;
    stepping.x = dx;
    stepping.z = dz;
    stepping.left = reach;
  }

  /** How much higher than the feet the ground is at a place next to the body, or -1. */
  private edge(x: number, z: number, rise: number): number {
    const { target } = this;
    const from = target.y - BODY.height / 2 + rise + 0.02;
    const ray = new Ray({ x: target.x + x, y: from, z: target.z + z }, { x: 0, y: -1, z: 0 });
    const hit = this.world.castRayAndGetNormal(ray, rise, true, undefined, undefined, this.body);
    return hit && hit.normal.y > FLAT ? rise + 0.02 - hit.timeOfImpact : -1;
  }

  /** How far the body gets in a direction. */
  private sweep(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    max: number,
  ): number {
    const hit = this.world.castShape(
      { x, y, z },
      UPRIGHT,
      { x: dx, y: dy, z: dz },
      this.probe,
      0,
      max,
      false,
      undefined,
      undefined,
      this.body,
    );
    return hit?.time_of_impact ?? max;
  }

  /** Distance to the first obstacle, or null. */
  ray(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    max: number,
  ): number | null {
    const ray = new Ray({ x, y, z }, { x: dx, y: dy, z: dz });
    return (
      this.world.castRay(ray, max, true, undefined, undefined, this.body)?.timeOfImpact ?? null
    );
  }

  /** Distance to an upright wall in a direction, and how directly it is faced, from 0 to 1. */
  wall(
    { x, y, z }: { x: number; y: number; z: number },
    dx: number,
    dz: number,
    max: number,
  ): { far: number; nx: number; nz: number; facing: number } | null {
    const ray = new Ray({ x, y, z }, { x: dx, y: 0, z: dz });
    const hit = this.world.castRayAndGetNormal(ray, max, true, undefined, undefined, this.body);
    if (!hit || Math.abs(hit.normal.y) > 0.35) return null;
    const { x: nx, z: nz } = hit.normal;
    return { far: hit.timeOfImpact, nx, nz, facing: -(nx * dx + nz * dz) };
  }

  dispose(): void {
    this.world.free();
  }
}
