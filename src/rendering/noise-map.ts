import { float, texture, vec2 } from 'three/tsl';
import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  type Node,
} from 'three/webgpu';
import { Random } from '../world/random.ts';

const SIZE = 512;
/** Cells of the noise along one side of the map. After that many it repeats. */
export const CELLS = 64;

/**
 * Four independent fields of gradient noise with values from about -0.7 to 0.7, the same kind as
 * `mx_noise_float`. The ground needs many of them for every pixel, and reading them from a map
 * costs far less than computing them.
 */
export function bakeNoise(): Float32Array {
  const values = new Float32Array(SIZE * SIZE * 4);
  const random = new Random(4711);
  const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  const step = CELLS / SIZE;
  for (let channel = 0; channel < 4; channel++) {
    const kinds = Uint8Array.from({ length: CELLS * CELLS }, () => Math.floor(random.next() * 8));
    const corner = (cx: number, cy: number, x: number, y: number): number => {
      const kind = kinds[(cy % CELLS) * CELLS + (cx % CELLS)]!;
      const u = kind < 4 ? x : y;
      const v = 2 * (kind < 4 ? y : x);
      return (kind & 1 ? -u : u) + (kind & 2 ? -v : v);
    };
    for (let iy = 0; iy < SIZE; iy++) {
      for (let ix = 0; ix < SIZE; ix++) {
        const [px, py] = [(ix + 0.5) * step, (iy + 0.5) * step];
        const [cx, cy] = [Math.floor(px), Math.floor(py)];
        const [x, y] = [px - cx, py - cy];
        const [u, v] = [fade(x), fade(y)];
        const low = corner(cx, cy, x, y) * (1 - u) + corner(cx + 1, cy, x - 1, y) * u;
        const high =
          corner(cx, cy + 1, x, y - 1) * (1 - u) + corner(cx + 1, cy + 1, x - 1, y - 1) * u;
        values[(iy * SIZE + ix) * 4 + channel] = (low * (1 - v) + high * v) * 0.6616;
      }
    }
  }
  return values;
}

let map: DataTexture | undefined;

function noiseMap(): DataTexture {
  if (map) return map;
  map = new DataTexture(
    Uint16Array.from(bakeNoise(), (value) => DataUtils.toHalfFloat(value)),
    SIZE,
    SIZE,
    RGBAFormat,
    HalfFloatType,
  );
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** Four noise values. One unit of `place` is one cell, like in `mx_noise_float`. */
export const noise4 = (place: Node<'vec2'>): Node<'vec4'> =>
  texture(noiseMap(), place.div(CELLS)) as unknown as Node<'vec4'>;

/** The same for places that jump from pixel to pixel, which would confuse the choice of a mipmap. */
export const noise4Sharp = (place: Node<'vec2'>): Node<'vec4'> =>
  texture(noiseMap(), place.div(CELLS)).level(float(0)) as unknown as Node<'vec4'>;

/** Folds a place in space onto the map, for walls and slopes. */
export const wallPlace = (place: Node<'vec3'>): Node<'vec2'> =>
  vec2(place.x.add(place.z.mul(0.83)), place.y);
