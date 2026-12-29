import { createRootsData } from '../../world/roots/data.ts';

/** Builds the root hall next to the main thread, while the player is still above the ground. */
self.addEventListener('message', () => {
  const data = createRootsData();
  const buffers = new Set<ArrayBufferLike>();
  const collect = (value: unknown): void => {
    if (ArrayBuffer.isView(value)) buffers.add(value.buffer);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  collect(data);
  self.postMessage(data, { transfer: [...buffers] as ArrayBuffer[] });
});
