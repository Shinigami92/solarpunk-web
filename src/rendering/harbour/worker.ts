import { createData, type PartOfWay } from '../../world/harbour/data.ts';

/** Builds the models of the journey next to the main thread. */
self.addEventListener('message', ({ data }: MessageEvent<PartOfWay>) => {
  const parts = createData(data);
  const buffers = new Set<ArrayBufferLike>();
  for (const mesh of Object.values(parts).flat())
    for (const array of Object.values(mesh))
      if (ArrayBuffer.isView(array)) buffers.add(array.buffer);
  self.postMessage(parts, { transfer: [...buffers] as ArrayBuffer[] });
});
