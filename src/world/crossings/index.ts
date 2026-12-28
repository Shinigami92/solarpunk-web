import { type Crossing, toCrossing } from '../plan/crossings.ts';
import { hash, Random } from '../random.ts';
import type { SurfaceBuilder } from '../surface.ts';
import { Draft } from '../towers/draft.ts';
import { PLANT_SIZE, type PlantPlacement, TREE_KINDS } from '../vegetation/kinds.ts';
import { buildArbour } from './arbour.ts';
import { buildArch } from './arch.ts';
import { buildHanging } from './hanging.ts';
import { buildIsle } from './isle.ts';
import { buildMoon } from './moon.ts';
import { buildPads } from './pads.ts';
import { halfAt } from './shape.ts';

type Build = (d: Draft, rng: Random, c: Crossing) => void;

const BUILDERS: Record<Crossing['kind'], Build> = {
  arch: buildArch,
  arbour: buildArbour,
  moon: buildMoon,
  pads: buildPads,
  hanging: buildHanging,
  isle: buildIsle,
};

export function buildCrossing(out: SurfaceBuilder, c: Crossing, lod: 0 | 1 | 2 | 3): void {
  const d = new Draft(out, lod, c.x, 0, c.z, c.angle);
  BUILDERS[c.kind](d, new Random(hash(Math.floor(c.seed * 1e9), 431)), c);
}

/** Whether a wild plant stands where one of the crossings is, or in front of its ends. */
export function givesWay(
  crossings: readonly Crossing[],
  { kind, x, z, scale }: PlantPlacement,
): boolean {
  return crossings.some((c) => {
    if (Math.abs(c.x - x) > 32 || Math.abs(c.z - z) > 32) return false;
    const [px, pz] = toCrossing(c, x, z);
    const tree = TREE_KINDS.includes(kind);
    const { radius } = PLANT_SIZE[kind];
    const space = tree ? Math.max(1.1, radius * scale * 0.62) : radius * scale * 0.7;
    if (c.kind === 'pads') {
      const pad = c.pads.some((p) => Math.hypot(p.x - px, p.z - pz) < p.r + space + 0.1);
      const ashore =
        Math.abs(px) > c.face - 0.6 && Math.abs(px) < c.face + 2.4 && Math.abs(pz) < 3.1 + space;
      return pad || ashore;
    }
    const beside = c.kind === 'arch' ? 0.65 : c.kind === 'arbour' ? 0.9 : 0.35;
    return (
      px > c.start - 2.6 - space &&
      px < c.end + 2.6 + space &&
      Math.abs(pz) < halfAt(c, px) + beside + space
    );
  });
}
