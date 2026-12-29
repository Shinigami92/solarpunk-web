import type { Heart } from './goals.ts';

interface Point {
  x: number;
  y: number;
  z: number;
}

/** Metres between the eyes and a stone flower that a seed can reach. */
export const THROW = { near: 4.5, far: 62, speed: 34 } as const;
/** The look may miss a flower by this many metres, or by this angle far away. */
const MISS = 1.9;
const ANGLE = 0.075;
const EYES = 1.6;
/** Middle of the stone flower above its ground. */
const MIDDLE = 0.8;

/** A seed on its way through the air. */
export interface Flight {
  heart: Heart;
  from: Point;
  time: number;
  duration: number;
}

/** Place of a thrown seed. `t` goes from 0 to 1. */
export function arc({ from, heart, duration }: Flight, t: number): Point {
  const up = 1.2 + duration * duration * 2.6;
  return {
    x: from.x + (heart.x - from.x) * t,
    y: from.y + (heart.y + MIDDLE - from.y) * t + up * 4 * t * (1 - t),
    z: from.z + (heart.z - from.z) * t,
  };
}

/** The skill of planting from far away. */
export class SeedThrow {
  readonly flights: Flight[] = [];

  /** The sleeping stone flower that the player looks at. `sees` tells whether the view is free. */
  aim(
    feet: Point,
    yaw: number,
    pitch: number,
    hearts: readonly Heart[],
    awake: ReadonlySet<number>,
    sees: (from: Point, to: Point) => boolean,
  ): Heart | undefined {
    const flat = Math.cos(pitch);
    const look = { x: -Math.sin(yaw) * flat, y: Math.sin(pitch), z: -Math.cos(yaw) * flat };
    const eye = { x: feet.x, y: feet.y + EYES, z: feet.z };
    let best: Heart | undefined;
    let least = Infinity;
    for (const heart of hearts) {
      const [dx, dy, dz] = [heart.x - eye.x, heart.y + MIDDLE - eye.y, heart.z - eye.z];
      const far = Math.hypot(dx, dy, dz);
      if (far < THROW.near || far > THROW.far || awake.has(heart.id)) continue;
      if (this.flights.some((flight) => flight.heart === heart)) continue;
      const along = (dx * look.x + dy * look.y + dz * look.z) / far;
      const angle = Math.acos(Math.min(1, along));
      if (angle > Math.max(ANGLE, Math.atan(MISS / far)) || angle >= least) continue;
      least = angle;
      best = heart;
    }
    if (!best) return undefined;
    return sees(eye, { x: best.x, y: best.y + 1.7, z: best.z }) ? best : undefined;
  }

  throw(feet: Point, heart: Heart): Flight {
    const from = { x: feet.x, y: feet.y + EYES - 0.3, z: feet.z };
    const far = Math.hypot(heart.x - from.x, heart.y - from.y, heart.z - from.z);
    const flight = { heart, from, time: 0, duration: 0.45 + far / THROW.speed };
    this.flights.push(flight);
    return flight;
  }

  /** Moves the seeds on. Returns the flowers that one has reached. */
  update(delta: number): Heart[] {
    if (this.flights.length === 0) return [];
    for (const flight of this.flights) flight.time += delta;
    const landed = this.flights.filter(({ time, duration }) => time >= duration);
    for (const flight of landed) this.flights.splice(this.flights.indexOf(flight), 1);
    return landed.map(({ heart }) => heart);
  }
}
