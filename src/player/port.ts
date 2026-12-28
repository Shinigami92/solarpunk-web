import { ColliderDesc, type Collider } from '@dimforge/rapier3d-compat';
import {
  BARRIER,
  EDGE,
  HIGH,
  onPort,
  PASS,
  PORT,
  portSolids,
  toPort,
  type Solid,
} from '../world/life/skyport.ts';
import type { Physics } from './physics.ts';

/** The sky port as something to stand on. Its colliders stay for the whole game. */
export class PortSolids {
  private readonly physics: Physics;
  private readonly barrier: Collider;
  private readonly ground: number;
  private open = false;

  constructor(physics: Physics, ground: number) {
    this.physics = physics;
    this.ground = ground;
    for (const solid of portSolids()) this.add(solid);
    this.barrier = this.add(BARRIER);
    physics.refresh();
  }

  private add(solid: Solid): Collider {
    return this.physics.addMover(this.describe(solid));
  }

  private describe(solid: Solid): ColliderDesc {
    const { ground } = this;
    if (solid.kind === 'hull') {
      const points = solid.points.flatMap(([x, y, z]) => {
        const p = onPort(ground, x, y, z);
        return [p.x, p.y, p.z];
      });
      const desc = ColliderDesc.convexHull(new Float32Array(points));
      if (!desc) throw new Error('The deck of the sky port has no shape.');
      return desc;
    }
    const half = (solid.top - solid.bottom) / 2;
    const { x, y, z } = onPort(ground, solid.x, (solid.top + solid.bottom) / 2, solid.z);
    if (solid.kind === 'round') {
      return ColliderDesc.cylinder(half, solid.radius).setTranslation(x, y, z);
    }
    const turn = -(PORT.angle + solid.turn) / 2;
    return ColliderDesc.cuboid(solid.hx, half, solid.hz)
      .setTranslation(x, y, z)
      .setRotation({ x: 0, y: Math.sin(turn), z: 0, w: Math.cos(turn) });
  }

  /**
   * The barrier at the berth sinks into the deck while a gangway is there. It stays down as long as
   * the player stands in its place.
   */
  setOpen(open: boolean, player: { x: number; y: number; z: number }): void {
    if (open === this.open) return;
    const [px, pz] = toPort(player.x, player.z);
    const high = player.y - this.ground - HIGH;
    const inWay = Math.abs(px - EDGE + 0.16) < 0.45 && Math.abs(pz) < PASS + 0.4;
    if (!open && inWay && Math.abs(high) < 2) return;
    this.open = open;
    const { x, y, z } = onPort(
      this.ground,
      BARRIER.kind === 'box' ? BARRIER.x : 0,
      BARRIER.kind === 'box' ? (BARRIER.top + BARRIER.bottom) / 2 - (open ? 900 : 0) : 0,
      0,
    );
    this.barrier.setTranslation({ x, y, z });
    this.physics.refresh();
  }
}
