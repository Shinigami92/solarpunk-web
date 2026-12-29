import {
  asin,
  atan,
  clamp,
  dot,
  exp,
  float,
  max,
  mix,
  pow,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
  type Node,
} from 'three/webgpu';
import { STRIP } from '../world/sky/heaps.ts';
import type { HeapRequest } from '../world/sky/worker.ts';
import { noise4Sharp } from './noise-map.ts';

const TAU = Math.PI * 2;

/** Heaped clouds that stand around the horizon. A worker paints them once, the sky colours them. */
export class HeapClouds {
  private readonly map: DataTexture;
  private readonly shown = uniform(0);
  private readonly worker: Worker;
  private readonly dusk: Node<'float'>;
  private readonly sun: Node<'vec3'>;

  constructor(dusk: Node<'float'>, sun: Node<'vec3'>, request: HeapRequest) {
    this.dusk = dusk;
    this.sun = sun;
    const { width, height } = STRIP;
    this.map = new DataTexture(
      new Uint8Array(width * height * 4),
      width,
      height,
      RGBAFormat,
      UnsignedByteType,
    );
    this.map.wrapS = RepeatWrapping;
    this.map.wrapT = ClampToEdgeWrapping;
    this.map.magFilter = LinearFilter;
    this.map.minFilter = LinearMipmapLinearFilter;
    this.map.generateMipmaps = true;
    this.map.needsUpdate = true;
    this.worker = new Worker(new URL('../world/sky/worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker.addEventListener('message', ({ data }: MessageEvent<Uint8Array>) => {
      this.worker.terminate();
      (this.map.image as { data: Uint8Array }).data = data;
      this.map.needsUpdate = true;
      this.shown.value = 1;
    });
    this.worker.postMessage(request);
  }

  /** Puts the clouds in front of a sky that has its final colours. Higher levels are blurrier. */
  over(
    sky: Node<'vec3'>,
    view: Node<'vec3'>,
    level = 0,
    seen: Node<'float'> = float(1),
  ): Node<'vec3'> {
    const up = asin(clamp(view.y, -1, 1)).toVar();
    const flat = vec2(atan(view.z, view.x).div(TAU), up.sub(STRIP.low).div(STRIP.high - STRIP.low));
    // The map has fewer pixels than the screen. Small curls hide that.
    const curl =
      level === 0
        ? noise4Sharp(vec2(flat.x.mul(960), flat.y.mul(150)))
            .xy.mul(vec2(0.00055, 0.0036))
            .add(noise4Sharp(vec2(flat.x.mul(2624), flat.y.mul(410))).xy.mul(vec2(0.00022, 0.0014)))
        : vec2(0);
    // The direction jumps at the seam, which would confuse the choice of a mipmap.
    const paint = (
      texture(this.map, flat.add(curl)).level(float(level)) as unknown as Node<'vec4'>
    ).toVar();
    const inside = smoothstep(0, 0.02, flat.y)
      .mul(smoothstep(1, 0.97, flat.y))
      .mul(this.shown)
      .mul(seen);
    const evening = smoothstep(0.25, 0.9, this.dusk);
    const late = smoothstep(0.75, 1, this.dusk);
    const light = mix(paint.x, paint.y, evening);
    const bright = mix(
      mix(vec3(1.08, 0.9, 0.68), vec3(1.25, 0.56, 0.27), evening),
      vec3(0.34, 0.14, 0.13),
      late,
    );
    const shade = mix(
      mix(vec3(0.33, 0.47, 0.67), vec3(0.36, 0.31, 0.42), evening),
      vec3(0.05, 0.06, 0.13),
      late,
    );
    const color = bright.mul(light).add(shade.mul(paint.z));
    // Air in front of them takes the colour of the sky, most of all low above the horizon.
    const air = exp(max(up, 0).mul(-7.5)).mul(0.62).add(0.04);
    const glow = pow(max(dot(view, this.sun), 0), 10).mul(0.55);
    const through = clamp(air.add(glow), 0, 1);
    const heap = mix(color, sky.mul(paint.w), through);
    return sky.mul(paint.w.mul(inside).oneMinus()).add(heap.mul(inside)) as unknown as Node<'vec3'>;
  }

  dispose(): void {
    this.worker.terminate();
    this.map.dispose();
  }
}
