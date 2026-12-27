import type { PlantAnchor } from '../architecture/building.ts';
import { Random } from '../random.ts';
import type { PlantKind, PlantPlacement } from './kinds.ts';

const BEDS: readonly PlantKind[] = ['lavender', 'fern', 'hydrangea', 'daisy', 'broom'];

/** Fills the planters, balconies and roof edges of houses with real plants. */
export function growOnHouses(anchors: readonly PlantAnchor[], seed: number): PlantPlacement[] {
  const rng = new Random(seed * 31 + 7);
  const plants: PlantPlacement[] = [];
  for (const { x, y, z, nx, nz, length, kind } of anchors) {
    const trail = kind === 'trail';
    const spacing = trail ? 1.15 : 0.75;
    const count = Math.max(1, Math.min(12, Math.round(length / spacing)));
    const bed = rng.pick(BEDS);
    for (let i = 0; i < count; i++) {
      // Along the wall, with a little disorder.
      const along = ((i + 0.5) / count - 0.5) * length + rng.range(-0.12, 0.12);
      plants.push({
        kind: trail ? 'trailing' : bed,
        x: x - nz * along,
        y,
        z: z + nx * along,
        yaw: trail ? Math.atan2(nz, nx) + rng.range(-0.15, 0.15) : rng.range(0, Math.PI * 2),
        scale: trail ? rng.range(0.55, 1) : rng.range(0.4, 0.62),
        stretch: rng.range(0.85, 1.2),
        seed: rng.next(),
      });
    }
  }
  return plants;
}
