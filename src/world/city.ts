import {
  BufferAttribute,
  BufferGeometry,
  type EventDispatcher,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  type Material,
  Sphere,
  Vector3,
} from 'three/webgpu';
import { FAR_SHADOW_LAYER } from '../rendering/far-shadow.ts';
import { COARSE_SHADOW_LAYER, NEAR_LAYER } from '../rendering/layers.ts';
import {
  CHUNK_COUNT,
  CHUNK_SIZE,
  chunkDistance,
  chunkKey,
  chunkLod,
  chunkOrigin,
} from './chunks.ts';
import type { CityPlan } from './plan/plan.ts';
import type { ChunkData, Swaps } from './chunk-builder.ts';
import type { PlantPlacement } from './vegetation/kinds.ts';
import { unpackPlants } from './vegetation/packing.ts';
import { PART, showsFine, showsFull, SPLIT } from './split.ts';
import { unpackPlan, type WorkerRequest, type WorkerResponse } from './protocol.ts';

/** A part whose small details are only drawn nearby. */
interface FinePart {
  mesh: Mesh;
  /** Middle of its square cell. */
  x: number;
  z: number;
  start: number;
  /** Count of all indices, and of those that are always drawn. */
  count: number;
  coarse: number;
  shown: boolean;
}

/** Houses of one cell in two shapes, of which one is drawn. */
interface Swap {
  full: Mesh;
  simple: Mesh;
  /** Area on the map. */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  near: boolean;
}

interface Chunk {
  key: number;
  cx: number;
  cz: number;
  /** Level shown now, or -1. */
  lod: number;
  /** Level that is being generated, or -1. */
  pending: number;
  meshes: Mesh[];
  fine: FinePart[];
  swaps: Swap[];
}

export interface CityMaterials {
  terrain: Material;
  structures: Material;
}

const MAX_REQUESTS = 6;

const cellSize = (lod: number): number => CHUNK_SIZE / SPLIT[lod as 0 | 1 | 2 | 3];

/** Distance from a place to the square cell of a part. */
function cellDistance(part: FinePart, half: number, x: number, z: number): number {
  const dx = Math.max(0, Math.abs(x - part.x) - half);
  const dz = Math.max(0, Math.abs(z - part.z) - half);
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Frees a mesh for good. The renderer keeps what it knows about a mesh, with all its arrays, until
 * the mesh itself says that it is gone. Its materials live on, so nothing else would tell it.
 */
export function release(mesh: Mesh): void {
  mesh.geometry.dispose();
  (mesh as unknown as EventDispatcher<{ dispose: object }>).dispatchEvent({ type: 'dispose' });
}

/** Meshes that share the vertices of the whole one, but each draws only its own triangles. */
function splitIntoParts(whole: Mesh, parts: Float32Array): Mesh[] {
  const meshes: Mesh[] = [];
  for (let i = 0; i < parts.length; i += PART) {
    const geometry = new BufferGeometry();
    for (const [name, attribute] of Object.entries(whole.geometry.attributes)) {
      geometry.setAttribute(name, attribute);
    }
    geometry.setIndex(whole.geometry.index);
    geometry.setDrawRange(parts[i]!, parts[i + 1]!);
    geometry.boundingSphere = new Sphere(
      new Vector3(parts[i + 2], parts[i + 3], parts[i + 4]),
      parts[i + 5],
    );
    const mesh = whole.clone();
    mesh.geometry = geometry;
    mesh.layers.mask = whole.layers.mask;
    meshes.push(mesh);
  }
  return meshes;
}

/** The parts with small details. They start without them, until the player comes close. */
function findFine(
  { cx, cz }: Chunk,
  lod: number,
  meshes: readonly Mesh[],
  parts: Float32Array,
): FinePart[] {
  const size = cellSize(lod);
  const cells = SPLIT[lod as 0 | 1 | 2 | 3];
  return meshes.flatMap((mesh, i): FinePart[] => {
    const [start, count, , , , , coarse, cell] = parts.subarray(i * PART, (i + 1) * PART);
    if (coarse === count) return [];
    mesh.geometry.setDrawRange(start!, coarse!);
    mesh.visible = coarse! > 0;
    return [
      {
        mesh,
        x: chunkOrigin(cx) + ((cell! % cells) + 0.5) * size,
        z: chunkOrigin(cz) + (Math.floor(cell! / cells) + 0.5) * size,
        start: start!,
        count: count!,
        coarse: coarse!,
        shown: false,
      },
    ];
  });
}

/** The houses start in their simple shape, until the player comes close. */
function findSwaps(whole: Mesh, { full, simple, areas }: Swaps): Swap[] {
  const near = splitIntoParts(whole, full);
  return splitIntoParts(whole, simple).flatMap((mesh, i): Swap[] => {
    if (full[i * PART + 1] === 0 && simple[i * PART + 1] === 0) return [];
    const [x0, z0, x1, z1] = areas.subarray(i * 4, i * 4 + 4);
    near[i]!.visible = false;
    return [{ full: near[i]!, simple: mesh, x0: x0!, z0: z0!, x1: x1!, z1: z1!, near: false }];
  });
}

/** Keeps the city around the player loaded in the right level of detail. */
export class City {
  readonly group = new Group();
  readonly plan: CityPlan;
  /** Called with everything that grows in a chunk whenever the chunk changes. */
  onPlants: ((key: number, plants: PlantPlacement[]) => void) | undefined;
  private readonly worker: Worker;
  private readonly chunks: Chunk[] = [];
  private readonly ready: { chunk: Chunk; lod: number; data: ChunkData }[] = [];
  private materials: CityMaterials | undefined;
  private readonly shade = new MeshBasicNodeMaterial();
  private requests = 0;
  private error: Error | undefined;

  private constructor(worker: Worker, plan: CityPlan) {
    this.worker = worker;
    this.plan = plan;
    for (let cz = 0; cz < CHUNK_COUNT; cz++) {
      for (let cx = 0; cx < CHUNK_COUNT; cx++) {
        this.chunks.push({
          key: chunkKey(cx, cz),
          cx,
          cz,
          lod: -1,
          pending: -1,
          meshes: [],
          fine: [],
          swaps: [],
        });
      }
    }
    worker.addEventListener('message', ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.type === 'error') this.error = new Error(data.message);
      if (data.type !== 'chunk') return;
      this.requests--;
      this.ready.push({ chunk: this.chunks[data.key]!, lod: data.lod, data: data.data });
    });
  }

  static async create(): Promise<City> {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const plan = await new Promise<CityPlan>((resolve, reject) => {
      const onMessage = ({ data }: MessageEvent<WorkerResponse>): void => {
        worker.removeEventListener('message', onMessage);
        if (data.type === 'plan') resolve(unpackPlan(data.plan));
        else reject(new Error(data.type === 'error' ? data.message : 'Unexpected worker answer'));
      };
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', (event) => reject(new Error(event.message)), { once: true });
      worker.postMessage({ type: 'plan' } satisfies WorkerRequest);
    });
    return new City(worker, plan);
  }

  get loaded(): number {
    return this.chunks.reduce((sum, chunk) => sum + (chunk.lod >= 0 ? 1 : 0), 0);
  }

  get total(): number {
    return this.chunks.length;
  }

  /** True when every chunk shows the right level of detail for this position. */
  settled(x: number, z: number): boolean {
    return this.chunks.every(
      ({ cx, cz, lod }) => lod >= 0 && chunkLod(chunkDistance(cx, cz, x, z), lod) === lod,
    );
  }

  /** Has to be called before the first chunk is shown. */
  setMaterials(materials: CityMaterials): void {
    this.materials = materials;
  }

  /**
   * Requests missing chunks, nearest first, and shows at most one finished chunk per call. `eye` is
   * the height of the camera. Without it the player stands on the ground.
   */
  update(x: number, z: number, uploads = 1, eye = -Infinity): void {
    if (this.error) throw this.error;
    for (let i = 0; i < uploads; i++) {
      const next = this.ready.shift();
      if (!next) break;
      this.show(next.chunk, next.lod, next.data);
    }
    this.request(x, z, MAX_REQUESTS);
    this.updateFine(x, z, Math.max(0, eye - this.plan.height.sample(x, z)));
  }

  /** Lets the worker generate the closest missing chunks until `limit` of them are on their way. */
  request(x: number, z: number, limit: number): void {
    while (this.requests < limit) {
      let best: Chunk | undefined;
      let bestScore = Infinity;
      let bestLod = 0;
      for (const chunk of this.chunks) {
        if (chunk.pending >= 0) continue;
        const distance = chunkDistance(chunk.cx, chunk.cz, x, z);
        const lod = chunkLod(distance, chunk.lod);
        if (lod === chunk.lod) continue;
        // Holes are worse than a wrong level of detail.
        const score = distance + (chunk.lod < 0 ? 0 : 400);
        if (score >= bestScore) continue;
        best = chunk;
        bestScore = score;
        bestLod = lod;
      }
      if (!best) break;
      best.pending = bestLod;
      this.requests++;
      this.worker.postMessage({
        type: 'chunk',
        key: best.key,
        lod: bestLod,
      } satisfies WorkerRequest);
    }
  }

  /** Runs every frame and must not create objects. Only a changed range is written. */
  private updateFine(x: number, z: number, height: number): void {
    for (const { fine, swaps, lod } of this.chunks) {
      for (const swap of swaps) {
        const dx = Math.max(swap.x0 - x, 0, x - swap.x1);
        const dz = Math.max(swap.z0 - z, 0, z - swap.z1);
        const near = showsFull(Math.sqrt(dx * dx + dz * dz), swap.near, height);
        if (near === swap.near) continue;
        swap.near = swap.full.visible = near;
        swap.simple.visible = !near;
      }
      if (fine.length === 0) continue;
      const half = cellSize(lod) / 2;
      for (const part of fine) {
        const shown = showsFine(cellDistance(part, half, x, z), part.shown);
        if (shown === part.shown) continue;
        part.shown = shown;
        const count = shown ? part.count : part.coarse;
        part.mesh.geometry.setDrawRange(part.start, count);
        part.mesh.visible = count > 0;
      }
    }
  }

  private show(
    chunk: Chunk,
    lod: number,
    { terrain, structures, parts, swaps, shade, plants }: ChunkData,
  ): void {
    if (!this.materials) throw new Error('The city has no materials yet.');
    const meshes = [this.createMesh(terrain, this.materials.terrain)];
    let fine: FinePart[] = [];
    let pairs: Swap[] = [];
    if (structures.index.length > 0) {
      const whole = this.createMesh(structures, this.materials.structures);
      if (shade) {
        // The far shadows show a simpler shape of what stands around the player.
        whole.layers.disable(0);
        whole.layers.enable(NEAR_LAYER);
        meshes.push(this.createShade(shade));
      }
      const split = splitIntoParts(whole, parts);
      meshes.push(...split);
      fine = findFine(chunk, lod, split, parts);
      if (swaps) pairs = findSwaps(whole, swaps);
      for (const { full, simple } of pairs) meshes.push(full, simple);
    }
    for (const mesh of chunk.meshes) {
      this.group.remove(mesh);
      release(mesh);
    }
    this.group.add(...meshes);
    this.onPlants?.(chunk.key, unpackPlants(plants));
    chunk.meshes = meshes;
    chunk.fine = fine;
    chunk.swaps = pairs;
    chunk.lod = lod;
    chunk.pending = -1;
  }

  private createMesh(
    data: ChunkData['terrain'] & Partial<ChunkData['structures']>,
    material: Material,
  ): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.position, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normal, 3));
    if (data.uv) geometry.setAttribute('uv', new BufferAttribute(data.uv, 2));
    if (data.color) geometry.setAttribute('color', new BufferAttribute(data.color, 3));
    if (data.surface) geometry.setAttribute('surface', new BufferAttribute(data.surface, 4));
    geometry.setIndex(new BufferAttribute(data.index, 1));
    geometry.computeBoundingSphere();
    geometry.boundingSphere ??= new Sphere(new Vector3(), Infinity);
    const mesh = new Mesh(geometry, material);
    mesh.static = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.layers.enable(FAR_SHADOW_LAYER);
    return mesh;
  }

  private createShade({ position, index }: NonNullable<ChunkData['shade']>): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, this.shade);
    mesh.static = true;
    mesh.castShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.layers.set(COARSE_SHADOW_LAYER);
    return mesh;
  }

  dispose(): void {
    this.shade.dispose();
    this.worker.terminate();
    for (const { meshes } of this.chunks) for (const mesh of meshes) release(mesh);
    this.materials?.terrain.dispose();
    this.materials?.structures.dispose();
  }
}
