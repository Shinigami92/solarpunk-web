import type { SurfaceMesh } from '../surface.ts';
import { buildFern, buildMushroom, buildRoots } from './growth.ts';
import { buildHall, buildLamp, buildPictures, SHAFT } from './hall.ts';
import {
  buildCabin,
  buildChannels,
  buildCollars,
  buildGlass,
  buildPetal,
  buildStones,
} from './heart.ts';
import { WELLS } from './layout.ts';
import { gatherLight, measureSight } from './light.ts';
import { buildArch, buildColumn, buildVault } from './masonry.ts';

const BUILDERS = {
  hall: buildHall,
  pictures: buildPictures,
  roots: buildRoots,
  lamp: buildLamp,
  column0: () => buildColumn(0),
  column1: () => buildColumn(1),
  column2: () => buildColumn(2),
  column3: () => buildColumn(3),
  arch: buildArch,
  vault: () => buildVault(0),
  well: () => buildVault(WELLS[1]!.r),
  shaft: () => buildVault(SHAFT + 0.1),
  fern: buildFern,
  mushroom0: () => buildMushroom(0),
  mushroom1: () => buildMushroom(1),
  mushroom2: () => buildMushroom(2),
  mushroom3: () => buildMushroom(3),
  stones: buildStones,
  collars: buildCollars,
  channels: buildChannels,
  petal0: () => buildPetal(0),
  petal1: () => buildPetal(1),
  petal2: () => buildPetal(2),
  cabin: buildCabin,
  glass: buildGlass,
} satisfies Record<string, () => SurfaceMesh>;

export type PartName = keyof typeof BUILDERS;

/** Everything about the hall that takes a moment to calculate. */
export interface HallData {
  parts: Record<PartName, SurfaceMesh>;
  sight: Uint8Array;
  asleep: Float32Array;
  awake: Float32Array;
}

export function createHallData(): HallData {
  const parts = Object.fromEntries(
    Object.entries(BUILDERS).map(([name, build]) => [name, build()]),
  ) as Record<PartName, SurfaceMesh>;
  return {
    parts,
    sight: measureSight(),
    asleep: gatherLight('asleep'),
    awake: gatherLight('awake'),
  };
}
