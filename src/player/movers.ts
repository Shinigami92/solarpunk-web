import { ColliderDesc, type Collider } from '@dimforge/rapier3d-compat';
import { BODY, type Physics } from './physics.ts';
import type { Player } from './player.ts';

/** Something that drives, swims or flies. */
export interface Moving {
  kind: string;
  x: number;
  y: number;
  z: number;
  /** Direction of travel, 0 is +z and grows towards +x. */
  angle: number;
  /** Where the front of the body is, if it may differ from the direction of travel. */
  body?: number;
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

const TRAM_HEIGHT = 3.4;
/** The small wagons of the turntable at the tram stop. */
const WAGON_HEIGHT = 2.05;
/** How far a wagon pushes the player aside in one frame. */
const NUDGE = 0.09;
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
  if (kind === 'wagon') {
    const desc = ColliderDesc.cuboid(width / 2, WAGON_HEIGHT / 2, length / 2);
    return { desc, up: WAGON_HEIGHT / 2 };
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

/** Pushes the player aside where a tram drives into their place, so that nobody is ever inside. */
function makeRoom({ vehicle: { width, length }, x, y, z, angle }: Mover, player: Player): void {
  const { position } = player;
  const above = position.y - y;
  if (above > TRAM_HEIGHT - 0.25 || above < -BODY.height) return;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = position.x - x;
  const dz = position.z - z;
  const across = dx * cos - dz * sin;
  if (Math.abs(dx * sin + dz * cos) > length / 2) return;
  const miss = width / 2 + BODY.radius - Math.abs(across);
  // Whoever leans against a standing tram is not in the way.
  if (miss < 0.01) return;
  const side = (across < 0 ? -1 : 1) * (miss + 0.02);
  player.shift(side * cos, 0, -side * sin);
}

/** Whether a wagon rolls through the player. Leaning against a standing one does not count. */
function rollsInto({ vehicle, x, y, z, angle }: Mover, { position }: Player): number {
  const above = position.y - y;
  if (above > WAGON_HEIGHT - 0.25 || above < -BODY.height) return 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = position.x - x;
  const dz = position.z - z;
  const across = dx * cos - dz * sin;
  const miss = vehicle.width / 2 + BODY.radius - Math.abs(across);
  const ahead = vehicle.length / 2 + BODY.radius - Math.abs(dx * sin + dz * cos);
  return miss < 0.03 || ahead < 0.03 ? 0 : (across < 0 ? -1 : 1) * Math.min(miss, NUDGE);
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
      const { x, y, z, angle: way, body: angle = way } = vehicle;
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
    const inside = player.cabin?.inside === true;
    this.riding = inside ? 'tram' : undefined;
    player.riding = inside;
    if (near.length === 0) return 0;
    const below =
      player.grounded && !inside
        ? this.physics.under(position.x, position.y, position.z)?.handle
        : undefined;
    let turn = 0;
    for (const mover of near) {
      const { vehicle: v, collider } = mover;
      if (collider.handle === below) {
        this.riding = v.kind;
        player.riding = true;
        const raw = (v.body ?? v.angle) - mover.angle;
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
      const angle = v.body ?? v.angle;
      collider.setTranslation({ x: v.x, y: v.y + up, z: v.z });
      collider.setRotation({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) });
      mover.x = v.x;
      mover.y = v.y;
      mover.z = v.z;
      mover.angle = angle;
      if (v.kind === 'tram' && !inside && collider.handle !== below) makeRoom(mover, player);
      const side = v.kind === 'wagon' ? rollsInto(mover, player) : 0;
      if (side === 0) continue;
      // It pushes the player gently aside, as far as there is room, and isn't solid meanwhile. So
      // nobody is ever caught between a wagon and a wall.
      collider.setTranslation(AWAY);
      this.physics.refresh();
      const { grounded, movement } = this.physics;
      this.physics.move(side * Math.cos(angle), 0, -side * Math.sin(angle));
      this.physics.grounded = grounded;
      player.shift(movement.x, 0, movement.z);
    }
    this.physics.refresh();
    return turn;
  }
}
