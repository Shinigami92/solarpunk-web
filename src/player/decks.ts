import { ColliderDesc } from '@dimforge/rapier3d-compat';
import type { RoofDeck } from '../gameplay/roof-decks.ts';
import type { Physics } from './physics.ts';

/** Makes the decks between the roofs solid. They stay for the whole game. */
export function addDecks(physics: Physics, decks: readonly RoofDeck[]): void {
  for (const { x, z, angle, length, width, top } of decks)
    physics.addMover(
      ColliderDesc.cuboid(length / 2, 0.15, width / 2)
        .setTranslation(x, top - 0.15, z)
        .setRotation({ x: 0, y: Math.sin(-angle / 2), z: 0, w: Math.cos(-angle / 2) }),
    );
  physics.refresh();
}
