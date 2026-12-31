import { terracePlaces } from '../../gameplay/towers.ts';
import type { Lot } from '../plan/buildings.ts';
import { Random } from '../random.ts';
import { describeTower, type Design } from './design.ts';
import type { Draft } from './draft.ts';
import { garden } from './garden.ts';
import { solidsOf } from './ghost.ts';
import { heartOf, type Heart, type HeartKind } from './hearts.ts';
import { planOf } from './skins.ts';
import type { Volume } from './volumes.ts';

/** Places in the frame of the lot where visitors arrive with the lift, and where goals float. */
function landingsOf(lot: Lot): { x: number; y: number; z: number }[] {
  const [cos, sin] = [Math.cos(lot.facing), Math.sin(lot.facing)];
  return terracePlaces(lot).map(({ x, y, z }) => {
    const [dx, dz] = [x - lot.x, z - lot.z];
    return { x: dx * cos + dz * sin, y: y - lot.y, z: dz * cos - dx * sin };
  });
}

/** What stands in the middle of each garden, in the frame of the lot. */
export function heartsOf(
  lot: Lot,
  design: Design = describeTower(lot),
  landings = landingsOf(lot),
): (Heart | undefined)[] {
  // The terraces are not sorted by height, but the order never changes.
  let below: HeartKind | undefined;
  return design.terraces.map(({ y }, i) => {
    const here = landings.filter((place) => Math.abs(place.y - y) < 0.5);
    const heart = heartOf(design, i, here, below);
    if (heart) below = heart.kind;
    return heart;
  });
}

/** Draws all gardens of a tower. */
export function gardens(d: Draft, design: Design, lot: Lot): void {
  const landings = d.lod < 3 ? landingsOf(lot) : [];
  const hearts = d.lod < 3 ? heartsOf(lot, design, landings) : [];
  design.terraces.forEach((terrace, i) => {
    // Every garden has its own random numbers, so that levels of detail plant the same beds.
    const rng = new Random((lot.seed ^ (i * 7919 + 13)) >>> 0);
    const outline =
      terrace.slab === 0
        ? planOf(
            design.bodies.find((b) => Math.abs(b.y1 - terrace.y) < 0.01)!,
            terrace.y,
          )
        : terrace.outline;
    garden(
      d,
      design,
      { ...terrace, outline },
      rng,
      landings.filter(({ y }) => Math.abs(y - terrace.y) < 0.5),
      hearts[i],
    );
  });
}

/** Furniture, trees and hearts of the sky gardens as walls, only for the player. */
export const gardenVolumes = (lot: Lot): Volume[] =>
  solidsOf([lot.x, lot.y, lot.z, lot.facing], (d) => gardens(d, describeTower(lot), lot));
