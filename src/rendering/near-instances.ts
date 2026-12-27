import type { InstancedMesh } from 'three/webgpu';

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

/** Draws only the close copies of a mesh whose copies never move. */
export class NearInstances {
  private readonly mesh: InstancedMesh;
  private readonly all: Float32Array;
  private readonly near: NearPlaces;

  /** All copies have to be placed already. */
  constructor(mesh: InstancedMesh, reach: number) {
    this.mesh = mesh;
    this.all = mesh.instanceMatrix.array.slice() as Float32Array;
    const places = Array.from({ length: mesh.count }, (_, i) => ({
      x: this.all[i * 16 + 12]!,
      z: this.all[i * 16 + 14]!,
    }));
    this.near = new NearPlaces(places, reach);
  }

  update(x: number, z: number): void {
    if (!this.near.update(x, z)) return;
    const { shown } = this.near;
    const target = this.mesh.instanceMatrix;
    shown.forEach((from, to) => {
      target.array.set(this.all.subarray(from * 16, from * 16 + 16), to * 16);
    });
    target.needsUpdate = true;
    this.mesh.count = shown.length;
    this.mesh.visible = shown.length > 0;
  }
}
