import type { Lot } from '../plan/buildings.ts';
import { Random } from '../random.ts';
import type { SurfaceBuilder } from '../surface.ts';
import { base } from './base.ts';
import { crown } from './crown.ts';
import { terracePlaces } from '../../gameplay/towers.ts';
import { BASE, describeTower, type Family, type Finish } from './design.ts';
import { Draft } from './draft.ts';
import { garden, soffit } from './garden.ts';
import { grow } from './shape.ts';
import { dress, planOf, structure } from './skins.ts';

/** Draws a skyscraper. The same lot always gives the same tower. */
export function buildTower(
  out: SurfaceBuilder,
  lot: Lot,
  lod: 0 | 1 | 2 | 3,
  ground: (x: number, z: number) => number,
  family?: Family,
  finish?: Finish,
): void {
  const design = describeTower(lot, family, finish);
  const d = new Draft(out, lod, lot.x, lot.y, lot.z, lot.facing);
  const cos = Math.cos(lot.facing);
  const sin = Math.sin(lot.facing);
  const local = (x: number, z: number): number =>
    ground(lot.x + x * cos - z * sin, lot.z + x * sin + z * cos) - lot.y;
  base(d, design, new Random(lot.seed ^ 0xba5e), local);
  for (const body of design.bodies) {
    dress(d, design, body);
    // Undersides show where a body hangs over a garden.
    if (body.y0 > BASE + 1 && body.skin !== 'core') {
      const under = design.bodies.find((other) => Math.abs(other.y1 - body.y0) < 0.01);
      if (under?.skin === 'core') soffit(d, design, planOf(body, body.y0), body.y0);
    }
  }
  structure(d, design);
  // Visitors arrive here with the lift, and things to collect float here.
  const landings =
    lod < 2
      ? terracePlaces(lot).map(({ x, y, z }) => {
          const [dx, dz] = [x - lot.x, z - lot.z];
          return { x: dx * cos + dz * sin, y: y - lot.y, z: dz * cos - dx * sin };
        })
      : [];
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
      { ...terrace, outline: terrace.slab === 0 ? grow(outline, 0) : outline },
      rng,
      landings.filter(({ y }) => Math.abs(y - terrace.y) < 0.5),
    );
  });
  crown(d, design, new Random(lot.seed ^ 0xc403));
}
