import {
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
import { furnitureVolumes } from '../world/street/furniture.ts';
import type { Quay } from '../world/architecture/quay.ts';
import { forEachDeck, lotHeight } from '../world/greybox.ts';
import { landmarkVolumes } from '../world/towers/landmark.ts';
import { skybridgeVolumes } from '../world/towers/skybridge.ts';
import { towerVolumes, type Volume } from '../world/towers/volumes.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { SIDE } from '../world/plan/raster.ts';

export const BODY = { radius: 0.32, height: 1.75 } as const;

const LOAD_RADIUS = 110;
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

const slab = ({ x, y, z, angle, slope, width, length }: Slab): ColliderDesc => {
  const pitch = Math.atan(slope) / 2;
  const turn = -angle / 2;
  return ColliderDesc.cuboid(length / 2, 0.25, width / 2)
    .setTranslation(x, y - 0.25, z)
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

const cuboid = ({ x, z, angle, width, depth, bottom, top }: Volume): ColliderDesc =>
  ColliderDesc.cuboid(depth / 2, (top - bottom) / 2, width / 2)
    .setTranslation(x, (top + bottom) / 2, z)
    .setRotation(yaw(-angle));

/** Collision for the player. Only the surroundings of the player exist here. */
export class Physics {
  readonly movement = { x: 0, y: 0, z: 0 };
  grounded = false;
  private readonly world: World;
  private readonly controller: KinematicCharacterController;
  private readonly body: Collider;
  private readonly chunks = new Map<number, Collider[]>();
  private readonly plan: CityPlan;
  private readonly wish = { x: 0, y: 0, z: 0 };
  private readonly target = { x: 0, y: 0, z: 0 };

  private constructor(plan: CityPlan) {
    this.plan = plan;
    this.world = new World({ x: 0, y: 0, z: 0 });
    this.world.timestep = CONFIG.loop.step;
    this.controller = this.world.createCharacterController(0.02);
    this.controller.enableAutostep(0.45, 0.18, false);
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

  /** Loads and removes collision around a position. */
  surround(x: number, z: number): void {
    let changed = false;
    for (const [key, colliders] of this.chunks) {
      const distance = chunkDistance(key % CHUNK_COUNT, Math.floor(key / CHUNK_COUNT), x, z);
      if (distance < KEEP_RADIUS) continue;
      for (const collider of colliders) this.world.removeCollider(collider, false);
      this.chunks.delete(key);
      changed = true;
    }
    const last = CHUNK_COUNT - 1;
    const x1 = Math.min(last, chunkIndex(x + LOAD_RADIUS));
    const z1 = Math.min(last, chunkIndex(z + LOAD_RADIUS));
    for (let cz = Math.max(0, chunkIndex(z - LOAD_RADIUS)); cz <= z1; cz++) {
      for (let cx = Math.max(0, chunkIndex(x - LOAD_RADIUS)); cx <= x1; cx++) {
        const key = chunkKey(cx, cz);
        if (this.chunks.has(key) || chunkDistance(cx, cz, x, z) > LOAD_RADIUS) continue;
        this.chunks.set(
          key,
          this.describe(cx, cz).map((desc) => this.world.createCollider(desc)),
        );
        changed = true;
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
      result.push(...skybridgeVolumes(bridge).map(cuboid));
    }
    if (chunkIndex(0) === cx && chunkIndex(0) === cz) {
      result.push(...landmarkVolumes(plan.height.sample(0, 0)).map(cuboid));
    }
    for (const item of plan.furniture) {
      if (chunkIndex(item.x) !== cx || chunkIndex(item.z) !== cz) continue;
      result.push(...furnitureVolumes(item).map(cuboid));
    }
    for (const lot of plan.lots) {
      if (lot.floors === 0 || chunkIndex(lot.x) !== cx || chunkIndex(lot.z) !== cz) continue;
      if (lot.roof === 'tower') {
        result.push(...towerVolumes(lot).map(cuboid));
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
    for (const quay of plan.quays) {
      if (chunkIndex(quay.x) !== cx || chunkIndex(quay.z) !== cz) continue;
      result.push(...quaySlabs(quay).map(slab));
    }
    return result;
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
    if (enabled) this.controller.enableSnapToGround(0.35);
    else this.controller.disableSnapToGround();
  }

  /** Tries to move the body and stores the result in `movement` and `grounded`. */
  move(x: number, y: number, z: number): void {
    this.wish.x = x;
    this.wish.y = y;
    this.wish.z = z;
    this.controller.computeColliderMovement(this.body, this.wish);
    this.controller.computedMovement(this.movement);
    this.grounded = this.controller.computedGrounded();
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

  dispose(): void {
    this.world.free();
  }
}
