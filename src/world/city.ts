import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  type Material,
  Sphere,
  Vector3,
} from 'three/webgpu';
import { FAR_SHADOW_LAYER } from '../rendering/far-shadow.ts';
import { CHUNK_COUNT, chunkDistance, chunkKey, chunkLod } from './chunks.ts';
import type { CityPlan } from './plan/plan.ts';
import type { ChunkData } from './chunk-builder.ts';
import type { PlantPlacement } from './vegetation/kinds.ts';
import { unpackPlants } from './vegetation/packing.ts';
import { unpackPlan, type WorkerRequest, type WorkerResponse } from './protocol.ts';

interface Chunk {
  key: number;
  cx: number;
  cz: number;
  /** Level shown now, or -1. */
  lod: number;
  /** Level that is being generated, or -1. */
  pending: number;
  meshes: Mesh[];
}

export interface CityMaterials {
  terrain: Material;
  structures: Material;
}

const MAX_REQUESTS = 6;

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
  private requests = 0;
  private error: Error | undefined;

  private constructor(worker: Worker, plan: CityPlan) {
    this.worker = worker;
    this.plan = plan;
    for (let cz = 0; cz < CHUNK_COUNT; cz++) {
      for (let cx = 0; cx < CHUNK_COUNT; cx++) {
        this.chunks.push({ key: chunkKey(cx, cz), cx, cz, lod: -1, pending: -1, meshes: [] });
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

  /** Requests missing chunks, nearest first, and shows at most one finished chunk per call. */
  update(x: number, z: number, uploads = 1): void {
    if (this.error) throw this.error;
    for (let i = 0; i < uploads; i++) {
      const next = this.ready.shift();
      if (!next) break;
      this.show(next.chunk, next.lod, next.data);
    }
    while (this.requests < MAX_REQUESTS) {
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

  private show(chunk: Chunk, lod: number, { terrain, structures, plants }: ChunkData): void {
    if (!this.materials) throw new Error('The city has no materials yet.');
    const meshes = [this.createMesh(terrain, this.materials.terrain)];
    if (structures.index.length > 0) {
      meshes.push(this.createMesh(structures, this.materials.structures));
    }
    for (const mesh of chunk.meshes) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
    }
    this.group.add(...meshes);
    this.onPlants?.(chunk.key, unpackPlants(plants));
    chunk.meshes = meshes;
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

  dispose(): void {
    this.worker.terminate();
    for (const { meshes } of this.chunks) for (const mesh of meshes) mesh.geometry.dispose();
    this.materials?.terrain.dispose();
    this.materials?.structures.dispose();
  }
}
