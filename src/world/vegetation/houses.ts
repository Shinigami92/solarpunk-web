import type { PlantAnchor } from '../architecture/building.ts';
import { noise2, Random } from '../random.ts';
import type { PlantKind, PlantPlacement } from './kinds.ts';

const BEDS: readonly PlantKind[] = ['lavender', 'fern', 'hydrangea', 'daisy', 'broom'];

/** Fills the planters, balconies and roof edges of houses with real plants. */
export function growOnHouses(anchors: readonly PlantAnchor[], seed: number): PlantPlacement[] {
  const rng = new Random(seed * 31 + 7);
  const plants: PlantPlacement[] = [];
  for (const { x, y, z, nx, nz, length, kind } of anchors) {
    const trail = kind === 'trail';
    const spacing = trail ? 1.2 : 0.75;
    const count = Math.max(1, Math.min(12, Math.round(length / spacing)));
    const bed = rng.pick(BEDS);
    for (let i = 0; i < count; i++) {
      // Along the wall, with a little disorder.
      const along = ((i + 0.5) / count - 0.5) * length + rng.range(-0.12, 0.12);
      const px = x - nz * along;
      const pz = z + nx * along;
      // Some stretches of an edge stay bare, besides the gaps within the plants.
      if (trail && count > 2 && noise2(px / 2.3 + y, pz / 2.3 - y * 1.7, seed) < -0.27) continue;
      plants.push({
        kind: trail ? 'trailing' : bed,
        x: px,
        y,
        z: pz,
        yaw: trail ? Math.atan2(nz, nx) + rng.range(-0.15, 0.15) : rng.range(0, Math.PI * 2),
        scale: trail ? rng.range(0.55, 1) : rng.range(0.4, 0.62),
        stretch: trail ? rng.range(0.6, 1.25) : rng.range(0.85, 1.2),
        seed: rng.next(),
      });
    }
  }
  return plants;
}
