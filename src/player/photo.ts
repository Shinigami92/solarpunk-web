import type { PerspectiveCamera } from 'three/webgpu';
import { clamp, lerp } from '../world/random.ts';
import type { Flight, Intent } from './input.ts';

/** How far the camera may leave the player. */
const REACH = 30;
const SPEED = 4;
const FAST = 11;
/** Room between the camera and walls. */
const ROOM = 0.4;
const NARROW = 14;
const WIDE = 95;
/** Afternoon, sunset and evening on the scale of the atmosphere. Undefined leaves the light alone. */
export const LIGHTS = [
  { name: 'Light as it is', dusk: undefined },
  { name: 'Afternoon', dusk: 0 },
  { name: 'Sunset', dusk: 0.8 },
  { name: 'Evening', dusk: 1 },
] as const;

interface Point {
  x: number;
  y: number;
  z: number;
}

export interface PhotoWorld {
  /** Height of the ground or the water. */
  ground: (x: number, z: number) => number;
  /** Distance to the first obstacle, or null. */
  ray: Ray;
}

type Ray = (
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
) => number | null;

/** A camera that flies freely around the resting player. */
export class PhotoCamera {
  on = false;
  private readonly world: PhotoWorld;
  /** Relative to the player, so that it stays with whoever rides on something. */
  private readonly offset: Point = { x: 0, y: 0, z: 0 };
  private readonly velocity: Point = { x: 0, y: 0, z: 0 };
  private readonly wish = { x: 0, y: 0, z: 0, speed: SPEED };
  private fov = 70;
  private shown = 70;
  private light = 0;

  constructor(world: PhotoWorld) {
    this.world = world;
  }

  get dusk(): number | undefined {
    return this.on ? LIGHTS[this.light]!.dusk : undefined;
  }

  get lightName(): string {
    return LIGHTS[this.light]!.name;
  }

  /** Focal length on 35 mm film, which photographers know. */
  get lens(): number {
    return Math.round(12 / Math.tan((this.fov * Math.PI) / 360));
  }

  open(camera: PerspectiveCamera, player: Point): void {
    this.on = true;
    this.light = 0;
    this.fov = this.shown = camera.fov;
    this.offset.x = camera.position.x - player.x;
    this.offset.y = camera.position.y - player.y;
    this.offset.z = camera.position.z - player.z;
    this.velocity.x = this.velocity.y = this.velocity.z = 0;
    this.wish.x = this.wish.y = this.wish.z = 0;
  }

  close(): void {
    this.on = false;
  }

  nextLight(): void {
    this.light = (this.light + 1) % LIGHTS.length;
  }

  steer(
    { moveX, moveZ, sprint }: Pick<Intent, 'moveX' | 'moveZ' | 'sprint'>,
    { rise, zoom }: Flight,
    yaw: number,
    pitch: number,
  ): void {
    const flat = Math.cos(pitch) * moveZ;
    this.wish.x = Math.cos(yaw) * moveX - Math.sin(yaw) * flat;
    this.wish.y = Math.sin(pitch) * moveZ + rise;
    this.wish.z = -Math.sin(yaw) * moveX - Math.cos(yaw) * flat;
    this.wish.speed = sprint ? FAST : SPEED;
    if (zoom) this.fov = clamp(this.fov * Math.exp(zoom), NARROW, WIDE);
  }

  /** Call once per frame, instead of the camera of the player. */
  update(
    camera: PerspectiveCamera,
    player: Point,
    yaw: number,
    pitch: number,
    delta: number,
  ): void {
    const { offset, velocity, wish, world } = this;
    const follow = 1 - Math.exp(-7 * delta);
    velocity.x = lerp(velocity.x, wish.x * wish.speed, follow);
    velocity.y = lerp(velocity.y, wish.y * wish.speed, follow);
    velocity.z = lerp(velocity.z, wish.z * wish.speed, follow);
    // One axis after the other, so that the camera slides along walls.
    for (const axis of ['x', 'y', 'z'] as const) {
      const way = velocity[axis] * delta;
      if (Math.abs(way) < 1e-6) continue;
      const side = Math.sign(way);
      const free = world.ray(
        player.x + offset.x,
        player.y + offset.y,
        player.z + offset.z,
        axis === 'x' ? side : 0,
        axis === 'y' ? side : 0,
        axis === 'z' ? side : 0,
        Math.abs(way) + ROOM,
      );
      if (free === null) offset[axis] += way;
      else velocity[axis] = 0;
    }
    const far = Math.hypot(offset.x, offset.y, offset.z);
    if (far > REACH) {
      offset.x *= REACH / far;
      offset.y *= REACH / far;
      offset.z *= REACH / far;
    }
    const x = player.x + offset.x;
    const z = player.z + offset.z;
    offset.y = Math.max(offset.y, world.ground(x, z) + ROOM - player.y);
    camera.position.set(x, player.y + offset.y, z);
    camera.rotation.set(pitch, yaw, 0);
    this.shown = lerp(this.shown, this.fov, 1 - Math.exp(-10 * delta));
    if (Math.abs(camera.fov - this.shown) > 0.005) {
      camera.fov = this.shown;
      camera.updateProjectionMatrix();
    }
  }
}
