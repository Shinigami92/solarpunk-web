import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { pierSolids } from '../world/harbour/pier.ts';
import type { Physics } from './physics.ts';

/** Makes the pier of the sea line solid. Its few boxes stay for the whole game. */
export function addPier(physics: Physics): void {
  for (const { x, y, z, hx, hy, hz, lean } of pierSolids())
    physics.addMover(
      ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(x, y, z)
        .setRotation({ x: Math.sin(lean / 2), y: 0, z: 0, w: Math.cos(lean / 2) }),
    );
  physics.refresh();
}
