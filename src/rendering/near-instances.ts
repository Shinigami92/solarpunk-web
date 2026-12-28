import type { InstancedBufferAttribute, InstancedMesh } from 'three/webgpu';

/** The picture changes only after the player has moved this far. */
const STEP = 8;

/** Finds out which of many fixed places are close enough to be drawn. */
export class NearPlaces {
  /** Indices of the places in reach. */
  readonly shown: number[] = [];
  private readonly places: readonly { x: number; z: number }[];
  private readonly reach: number;
  private x = Infinity;
  private z = Infinity;

  constructor(places: readonly { x: number; z: number }[], reach: number) {
    this.places = places;
    this.reach = reach;
  }

  /** Returns true if the list may have changed. */
  update(x: number, z: number): boolean {
    if (Math.hypot(x - this.x, z - this.z) < STEP) return false;
    this.x = x;
    this.z = z;
    this.shown.length = 0;
    this.places.forEach((place, i) => {
      if (Math.hypot(place.x - x, place.z - z) < this.reach) this.shown.push(i);
    });
    return true;
  }
}

/** Values of all copies for one attribute, of which only the close ones reach the GPU. */
interface Values {
  target: InstancedBufferAttribute;
  all: Float32Array;
}

/** Draws only the close copies of a mesh. */
export class NearInstances {
  private readonly mesh: InstancedMesh;
  private readonly values: Values[];
  private readonly near: NearPlaces;
  private stale = true;

  /**
   * All copies have to be placed already. `extra` are attributes that differ between the copies. Who
   * changes a matrix or one of these numbers later calls `touch`.
   */
  constructor(mesh: InstancedMesh, reach: number, extra: readonly InstancedBufferAttribute[] = []) {
    this.mesh = mesh;
    this.values = [mesh.instanceMatrix, ...extra].map((target) => ({
      target,
      all: target.array.slice() as Float32Array,
    }));
    const { all } = this.values[0]!;
    const places = Array.from({ length: mesh.count }, (_, i) => ({
      x: all[i * 16 + 12]!,
      z: all[i * 16 + 14]!,
    }));
    this.near = new NearPlaces(places, reach);
  }

  /** Numbers of one attribute for all copies: 0 is the matrix, the others follow in their order. */
  source(index: number): Float32Array {
    return this.values[index]!.all;
  }

  touch(): void {
    this.stale = true;
  }

  update(x: number, z: number): void {
    if (!this.near.update(x, z) && !this.stale) return;
    this.stale = false;
    const { shown } = this.near;
    for (const { target, all } of this.values) {
      const size = target.itemSize;
      shown.forEach((from, to) => {
        target.array.set(all.subarray(from * size, (from + 1) * size), to * size);
      });
      target.needsUpdate = true;
    }
    this.mesh.count = shown.length;
    this.mesh.visible = shown.length > 0;
  }
}
