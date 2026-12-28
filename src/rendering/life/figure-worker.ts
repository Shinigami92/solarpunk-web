import { buildPart } from './figure.ts';

/** Builds the parts of residents next to the main thread, so that nobody stutters into view. */
export interface PartRequest {
  id: number;
  name: string;
  lod: number;
}
export interface PartResponse {
  id: number;
  data: Float32Array<ArrayBuffer>;
}

self.addEventListener('message', ({ data: { id, name, lod } }: MessageEvent<PartRequest>) => {
  const data = buildPart(name, lod) as Float32Array<ArrayBuffer>;
  self.postMessage({ id, data } satisfies PartResponse, { transfer: [data.buffer] });
});
