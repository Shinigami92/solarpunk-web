import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { HEAD_SOLIDS } from '../world/cistern/head.ts';
import { DEPTH, hallOrigin, LIFT_HEAD } from '../world/cistern/layout.ts';
import type { Physics } from './physics.ts';

/** Makes the pavilion over the old lift solid. Its colliders stay for the whole game. */
export function addLiftHead(physics: Physics, ground: number): void {
  const { x, z } = LIFT_HEAD;
  const y = hallOrigin(ground).y + DEPTH;
  for (const solid of HEAD_SOLIDS) {
    if (solid.kind === 'round') {
      const half = (solid.top - solid.bottom) / 2;
      physics.addMover(
        ColliderDesc.cylinder(half, solid.radius).setTranslation(x, y + solid.bottom + half, z),
      );
      continue;
    }
    const half = solid.top / 2;
    physics.addMover(
      ColliderDesc.cuboid(solid.hx, half, solid.hz)
        .setTranslation(x + solid.x, y + half, z + solid.z)
        .setRotation({ x: 0, y: Math.sin(-solid.turn / 2), z: 0, w: Math.cos(-solid.turn / 2) }),
    );
  }
  physics.refresh();
}
