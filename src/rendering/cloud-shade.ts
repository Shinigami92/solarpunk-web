import { float, mix, positionWorld, renderGroup, smoothstep, texture, uniform } from 'three/tsl';
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  UnsignedByteType,
  Vector2,
  type Node,
} from 'three/webgpu';
import { hash } from '../world/random.ts';

const SIZE = 256;
/** Metres after which the pattern repeats. */
const TILE = 1700;
/** Height of the clouds. */
const HEIGHT = 700;
/** Share of the sun that gets through a cloud, and through the clouds of a shower. */
const THROUGH = 0.34;
const RAIN = 0.05;
const SPEED = 2.2;

/** Share of the sky that rain clouds cover for the sun. */
export const rainCover = uniform(0);

/** Soft hills of noise that repeat without a seam, from 0 to 1. */
export function cloudPattern(size: number): Float32Array {
  const values = new Float32Array(size * size);
  let share = 0;
  for (const [octave, cells] of [3, 6, 12, 24, 48].entries()) {
    const weight = 0.56 ** octave;
    share += weight;
    const corner = (x: number, y: number): number =>
      (hash(4471 + octave, x % cells, y % cells) >>> 0) / 2 ** 32;
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const x = (i / size) * cells;
        const y = (j / size) * cells;
        const x0 = Math.floor(x);
        const y0 = Math.floor(y);
        const u = (x - x0) ** 2 * (3 - 2 * (x - x0));
        const v = (y - y0) ** 2 * (3 - 2 * (y - y0));
        const top = corner(x0, y0) * (1 - u) + corner(x0 + 1, y0) * u;
        const low = corner(x0, y0 + 1) * (1 - u) + corner(x0 + 1, y0 + 1) * u;
        values[j * size + i]! += (top * (1 - v) + low * v) * weight;
      }
    }
  }
  return values.map((value) => value / share);
}

/** Shadows of clouds that drift over the city. */
export class CloudShade {
  // Chunks that never change only read values that all objects share.
  private readonly drift = uniform(new Vector2()).setGroup(renderGroup);
  private readonly slope = uniform(new Vector2()).setGroup(renderGroup);
  private readonly map: DataTexture;

  constructor() {
    const pattern = cloudPattern(SIZE);
    const bytes = Uint8Array.from(pattern, (value) => Math.round(value * 255));
    this.map = new DataTexture(bytes, SIZE, SIZE, RedFormat, UnsignedByteType);
    this.map.wrapS = this.map.wrapT = RepeatWrapping;
    this.map.magFilter = LinearFilter;
    this.map.minFilter = LinearMipmapLinearFilter;
    this.map.generateMipmaps = true;
    this.map.needsUpdate = true;
  }

  /** 1 in the sun, less below a cloud. */
  node(dusk: Node<'float'>): Node<'float'> {
    // Follow the light up to the clouds.
    const place = positionWorld.xz.add(this.slope.mul(float(HEIGHT).sub(positionWorld.y)));
    const cloud = (texture(this.map, place.div(TILE).sub(this.drift)) as unknown as Node<'vec4'>).r;
    // The shadows of all clouds grow until they are one.
    const rain = rainCover;
    const shade = smoothstep(0.5, 0.62, cloud.add(rain.mul(0.7))).mul(
      mix(float(1), float(0.25), dusk).max(rain),
    );
    return mix(float(1), mix(float(THROUGH), RAIN, rain), shade) as unknown as Node<'float'>;
  }

  update(seconds: number, sun: { x: number; y: number; z: number }, wind: Vector2): void {
    const way = (seconds * SPEED) / TILE;
    this.drift.value.set(wind.x * way, wind.y * way);
    // A sinking sun would send the shadows racing over the city.
    const steep = Math.max(sun.y, 0.35);
    this.slope.value.set(sun.x / steep, sun.z / steep);
  }

  dispose(): void {
    this.map.dispose();
  }
}
