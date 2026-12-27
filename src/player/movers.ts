import { ColliderDesc, type Collider } from '@dimforge/rapier3d-compat';
import type { Physics } from './physics.ts';
import type { Player } from './player.ts';

/** Something that drives, swims or flies. */
export interface Moving {
  kind: string;
  x: number;
  y: number;
  z: number;
  /** Direction of travel, 0 is +z and grows towards +x. */
  angle: number;
  length: number;
  width: number;
}

interface Mover {
  vehicle: Moving;
  collider: Collider;
  /** Height of the middle of the collider above the origin of the vehicle. */
  up: number;
  x: number;
  y: number;
  z: number;
  angle: number;
  active: boolean;
}

const TRAM_HEIGHT = 3.28;
const NEAR = 60;
/** Colliders of distant vehicles wait below the world. */
const AWAY = { x: 0, y: -900, z: 0 };
/** Cross-sections of an airship from nose to tail: place, half width, back and height of the spine. */
const WHALE = [
  [0.975, 1.9, 1.4, -0.5],
  [0.88, 4.6, 3.1, -0.25],
  [0.68, 7.2, 4.6, 0],
  [0.4, 8.2, 5.2, 0.1],
  [0.08, 7.6, 5, 0.2],
  [-0.28, 5.5, 3.8, 0.6],
  [-0.6, 3, 2.2, 1.3],
  [-0.84, 1.3, 1, 2],
  [-0.97, 0.55, 0.5, 2.5],
] as const;

function shapeOf({ kind, length, width }: Moving): { desc: ColliderDesc; up: number } | undefined {
  if (kind === 'tram') {
    const desc = ColliderDesc.cuboid(width / 2, TRAM_HEIGHT / 2, length / 2);
    return { desc, up: TRAM_HEIGHT / 2 };
  }
  if (kind !== 'airship') return undefined;
  const points: number[] = [];
  for (const [z, half, back, spine] of WHALE) {
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      points.push(Math.cos(a) * half, spine + Math.sin(a) * back, (z * length) / 2);
    }
    points.push(0, spine - half * 0.6, (z * length) / 2);
  }
  const desc = ColliderDesc.convexHull(new Float32Array(points));
  return desc ? { desc, up: 0 } : undefined;
}

/** Lets the player bump into trams and airships, stand on them and travel along. */
export class Movers {
  /** What the player stands on, for example `tram`. */
  riding: string | undefined;
  private readonly physics: Physics;
  private readonly movers: Mover[] = [];

  constructor(physics: Physics, vehicles: readonly Moving[]) {
    this.physics = physics;
    for (const vehicle of vehicles) {
      const shape = shapeOf(vehicle);
      if (!shape) continue;
      const { x, y, z, angle } = vehicle;
      const collider = physics.addMover(shape.desc);
      collider.setTranslation(AWAY);
      this.movers.push({ vehicle, collider, up: shape.up, x, y, z, angle, active: false });
    }
  }

  /** Call after the vehicles have moved. Returns how far the player was turned. */
  update(player: Player): number {
    const { position } = player;
    const near: Mover[] = [];
    for (const mover of this.movers) {
      const { vehicle: v, collider, active } = mover;
      mover.active =
        Math.abs(v.x - position.x) < NEAR &&
        Math.abs(v.z - position.z) < NEAR &&
        Math.abs(v.y - position.y) < NEAR;
      if (mover.active) near.push(mover);
      else if (active) collider.setTranslation(AWAY);
    }
    this.riding = undefined;
    player.riding = false;
    if (near.length === 0) return 0;
    const below = player.grounded
      ? this.physics.under(position.x, position.y, position.z)?.handle
      : undefined;
    let turn = 0;
    for (const mover of near) {
      const { vehicle: v, collider } = mover;
      if (collider.handle === below) {
        this.riding = v.kind;
        player.riding = true;
        const raw = v.angle - mover.angle;
        turn = Math.atan2(Math.sin(raw), Math.cos(raw));
        const dx = position.x - mover.x;
        const dz = position.z - mover.z;
        const cos = Math.cos(turn);
        const sin = Math.sin(turn);
        player.shift(
          v.x + dx * cos + dz * sin - position.x,
          v.y - mover.y,
          v.z + dz * cos - dx * sin - position.z,
        );
      }
    }
    for (const mover of near) {
      const { vehicle: v, collider, up } = mover;
      collider.setTranslation({ x: v.x, y: v.y + up, z: v.z });
      collider.setRotation({ x: 0, y: Math.sin(v.angle / 2), z: 0, w: Math.cos(v.angle / 2) });
      mover.x = v.x;
      mover.y = v.y;
      mover.z = v.z;
      mover.angle = v.angle;
    }
    this.physics.refresh();
    return turn;
  }
}
