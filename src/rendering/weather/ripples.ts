import { dot, exp, float, floor, fract, sin, smoothstep, uniform, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { CELLS, noise4 } from '../noise-map.ts';
import { windTime } from '../wind.ts';

/** Texels of the noise per cell. */
const TEXELS = 512 / CELLS;

/**
 * Noise in a level of detail that fits its size in the picture. `footprint` is the size of a pixel
 * in cells. It works inside of branches, where a texture can't find out its level by itself.
 */
export const noiseAt = (place: Node<'vec2'>, footprint: Node<'float'>): Node<'vec4'> =>
  (noise4(place) as unknown as { level(level: Node<'float'>): Node<'vec4'> }).level(
    footprint.mul(TEXELS).max(1).log2(),
  );

/** How hard it rains, from 0 to 1. */
export const rainFall = uniform(0);

/**
 * The rendering in which the wet ground has copied the picture last. Water that comes after it can
 * use the same copy, because a second one costs a whole millisecond.
 */
export const pictureCopy = { render: -1 };

/** Two random numbers for a cell. */
const random2 = (cell: Node<'vec2'>, salt: number): Node<'vec2'> => {
  const p = fract(
    vec3(cell.x, cell.y, cell.x)
      .mul(vec3(0.1031, 0.103, 0.0973))
      .add(salt),
  ).toVar();
  p.addAssign(dot(p, p.yzx.add(33.33)));
  return fract(p.xx.add(p.yz).mul(p.zy)) as unknown as Node<'vec2'>;
};

/**
 * Slope of the rings that rain drops draw on calm water. `amount` is the share of cells in which
 * one falls. Has to be called inside of `Fn`.
 */
export function rainRings(place: Node<'vec2'>, amount: Node<'float'>): Node<'vec2'> {
  const slope = vec2(0).toVar();
  for (const [size, speed, salt] of [
    [0.31, 1.55, 0.17],
    [0.47, 1.2, 0.61],
  ] as const) {
    const grid = place
      .div(size)
      .add(salt * 7)
      .toVar();
    const cell = floor(grid).toVar();
    const phase = random2(cell, salt);
    const clock = windTime.mul(speed).add(phase.x.mul(19)).toVar();
    // In each round the next drop falls somewhere else.
    const spot = random2(cell.add(floor(clock).mul(13)), salt + 0.3).toVar();
    const age = fract(clock).toVar();
    const away = fract(grid).sub(spot.mul(0.4).add(0.3)).toVar();
    const far = away.length().max(0.001).toVar();
    const front = far.sub(age.mul(0.34)).mul(26).toVar();
    // One high ring and a smaller one behind it.
    const wave = sin(front.mul(1.5)).mul(exp(front.mul(front).mul(-0.32)));
    const falls = smoothstep(0, 0.02, amount.sub(fract(spot.x.mul(7.7))));
    const fade = float(1)
      .sub(age)
      .mul(smoothstep(0, 0.12, age))
      .mul(falls);
    slope.addAssign(away.div(far).mul(wave).mul(fade));
  }
  return slope;
}
