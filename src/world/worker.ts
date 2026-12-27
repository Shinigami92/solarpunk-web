import { buildChunk } from './chunk-builder.ts';
import { createPlan, type CityPlan } from './plan/plan.ts';
import { packPlan, type WorkerRequest, type WorkerResponse } from './protocol.ts';

let plan: CityPlan | undefined;

function handle(request: WorkerRequest): void {
  plan ??= createPlan();
  if (request.type === 'plan') {
    post({ type: 'plan', plan: packPlan(plan) });
    return;
  }
  const data = buildChunk(plan, request.key, request.lod);
  const { terrain, structures, parts, shade, plants } = data;
  const buffers = [
    ...Object.values(terrain),
    ...Object.values(structures),
    ...Object.values(shade ?? {}),
    parts,
    plants,
  ].map((array: Float32Array | Uint32Array) => array.buffer);
  post({ type: 'chunk', key: request.key, lod: request.lod, data }, buffers);
}

function post(response: WorkerResponse, transfer: Transferable[] = []): void {
  self.postMessage(response, { transfer });
}

self.addEventListener('message', ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    handle(data);
  } catch (error) {
    post({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
});
