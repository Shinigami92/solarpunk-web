import type { Random } from '../random.ts';
import type { Draft } from '../towers/draft.ts';
import { bush, fork, tree } from '../towers/foliage.ts';
import { PLANT_SIZE, type PlantKind } from '../vegetation/kinds.ts';
import { TAU } from './shapes.ts';

/** A chosen plant. Where real ones are not available, a modelled one of the same size. */
export function grow(
  d: Draft,
  rng: Random,
  kind: PlantKind,
  x: number,
  y: number,
  z: number,
  scale: number,
  stretch = 1,
  /** Direction for vines and crop rows. */
  angle?: number,
): void {
  const own = fork(rng);
  const look = { angle: angle ?? own.range(0, TAU), scale, stretch, seed: own.next() };
  if (d.plant(kind, x, y - 0.04, z, look)) return;
  const { radius, height } = PLANT_SIZE[kind];
  if (height > 3) return tree(d, own, x, y, z, height * scale * stretch, 0.8);
  const r = Math.min(radius * scale, 0.5) * 0.9;
  bush(d, own, x, y, z, r, height * scale * stretch * 0.6, r, 0.6);
}

/** Plants that look good together: a tall one and what grows at its feet. */
const MIXES: readonly (readonly [high: PlantKind, low: PlantKind])[] = [
  ['lavender', 'daisy'],
  ['hydrangea', 'fern'],
  ['broom', 'lavender'],
  ['oleander', 'fern'],
  ['hydrangea', 'lavender'],
  ['laurel', 'poppy'],
];

export interface Mix {
  high: PlantKind;
  low: PlantKind;
}

export function mixture(rng: Random): Mix {
  const [high, low] = rng.pick(MIXES);
  return { high, low };
}

/** Plants in a circle, tall ones and low ones in turn. */
export function wreath(
  d: Draft,
  rng: Random,
  mix: Mix,
  x: number,
  y: number,
  z: number,
  r: number,
  count: number,
  /** Radius of one plant. */
  size: number,
): void {
  const turn = rng.range(0, TAU);
  for (let k = 0; k < count; k++) {
    const kind = k % 2 ? mix.low : mix.high;
    const a = turn + (k / count) * TAU + rng.range(-0.12, 0.12);
    const scale = (size / PLANT_SIZE[kind].radius) * rng.range(0.85, 1.15);
    grow(d, rng, kind, x + Math.cos(a) * r, y, z + Math.sin(a) * r, scale, rng.range(0.85, 1.1));
  }
}

/** Plants in a row along z. */
export function row(
  d: Draft,
  rng: Random,
  mix: Mix,
  x: number,
  y: number,
  half: number,
  count: number,
  size: number,
): void {
  for (let k = 0; k < count; k++) {
    const kind = k % 3 === 1 ? mix.low : mix.high;
    const z = count > 1 ? -half + (k * half * 2) / (count - 1) : 0;
    const scale = (size / PLANT_SIZE[kind].radius) * rng.range(0.85, 1.15);
    grow(d, rng, kind, x + rng.range(-0.05, 0.05), y, z, scale, rng.range(0.85, 1.1));
  }
}
