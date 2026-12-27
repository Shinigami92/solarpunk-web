import { buildGreyboxChunk } from './greybox.ts';
import { createPlan, type CityPlan } from './plan/plan.ts';
import { packPlan, type WorkerRequest, type WorkerResponse } from './protocol.ts';

let plan: CityPlan | undefined;

function handle(request: WorkerRequest): void {
  plan ??= createPlan();
  if (request.type === 'plan') {
    post({ type: 'plan', plan: packPlan(plan) });
    return;
  }
  const mesh = buildGreyboxChunk(plan, request.key, request.lod);
  post({ type: 'chunk', key: request.key, lod: request.lod, mesh }, [
    mesh.position.buffer,
    mesh.normal.buffer,
    mesh.color.buffer,
    mesh.index.buffer,
  ]);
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
