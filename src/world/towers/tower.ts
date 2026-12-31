import type { Lot } from '../plan/buildings.ts';
import { Random } from '../random.ts';
import type { SurfaceBuilder } from '../surface.ts';
import { base } from './base.ts';
import { crown } from './crown.ts';
import { BASE, describeTower, type Family, type Finish } from './design.ts';
import { Draft } from './draft.ts';
import { soffit } from './garden.ts';
import { gardens } from './gardens.ts';
import { buildLobby } from './lobby-build.ts';
import { dress, planOf, structure } from './skins.ts';
import { storeys } from './storeys.ts';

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
  if (design.open && lod === 0) buildLobby(out, design, lot);
  for (const body of design.bodies) {
    dress(d, design, body);
    // Undersides show where a body hangs over a garden.
    if (body.y0 > BASE + 1 && body.skin !== 'core') {
      const under = design.bodies.find((other) => Math.abs(other.y1 - body.y0) < 0.01);
      if (under?.skin === 'core') soffit(d, design, planOf(body, body.y0), body.y0);
    }
  }
  structure(d, design);
  storeys(d, design);
  gardens(d, design, lot);
  crown(d, design, new Random(lot.seed ^ 0xc403));
}
