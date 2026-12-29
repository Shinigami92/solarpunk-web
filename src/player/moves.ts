import { clamp, lerp, smoothstep } from '../world/random.ts';
import { BODY, type Physics } from './physics.ts';

/** Moves that the player learns in the skill tree. The effects in the picture follow these events. */
export type Move =
  /** The wing folds, and opens again. */
  | 'fold'
  | 'unfold'
  /** A whirl of petals below the wing. */
  | 'petals'
  /** The bicycle leaps off the ground. */
  | 'leap'
  /** Out of the water into the air. */
  | 'dolphin'
  /** A lily pad opens below a foot. */
  | 'lily'
  /** A vine has caught an edge, and lets go of the player. */
  | 'vine'
  | 'release'
  /** A stone flower throws the player up. */
  | 'catapult';

/** Tunable values of the moves, in metres and seconds. */
export const MOVES = {
  falcon: {
    /** Angle of the fall, its speed gained per second, and its top speed. */
    dive: -0.98,
    pull: 17,
    top: 44,
    drag: 0.25,
    /** After the dive the wing keeps its speed for some seconds. */
    swing: 3.6,
    swingDrag: 0.25,
  },
  petals: { time: 1.5, rise: 15, speed: 13, radius: 9, low: 14, high: 34, life: 9 },
  leap: { windUp: 0.75, jump: 18.5 },
  dolphin: {
    /** Factor for the speed below water, speed upwards that is enough, and the leap itself. */
    speed: 1.75,
    enough: 2.4,
    jump: 13.5,
    onward: 9,
  },
  lilies: { height: 0.07, sink: 0.45, run: 4.2, ride: 6.5, gap: 1.5, hop: 9.6 },
  vine: {
    reach: 30,
    /** The edge may be this much above the place that the player looks at. */
    above: 5,
    lowest: 1.6,
    speed: 25,
    /** Seconds until the vine has caught the edge. */
    throw: 0.16,
  },
  catapult: { height: 40, least: 9 },
} as const;

/** Speed that a throw needs to reach a height. */
export const throwSpeed = (height: number, gravity: number): number =>
  Math.sqrt(2 * gravity * height);

interface Point {
  x: number;
  y: number;
  z: number;
}

/** The part of the physics that looks for an edge. */
type Rays = Pick<Physics, 'ray'>;

const EYES = 1.6;

/** Whether somebody can stand at a place. The feet are a little above the ground. */
function room(physics: Rays, { x, y, z }: Point): boolean {
  return physics.ray(x, y + 0.2, z, 0, 1, 0, BODY.height) === null;
}

/**
 * The edge that a vine would catch: the player looks at the ground of a roof or a terrace, or at the
 * wall below it. Undefined if there is none, or if it is not above the feet.
 */
export function findEdge(
  physics: Rays,
  feet: Point,
  yaw: number,
  pitch: number,
): Point | undefined {
  const { reach, above, lowest } = MOVES.vine;
  const flat = Math.cos(pitch);
  const [dx, dy, dz] = [-Math.sin(yaw) * flat, Math.sin(pitch), -Math.cos(yaw) * flat];
  const eye = { x: feet.x, y: feet.y + EYES, z: feet.z };
  const far = physics.ray(eye.x, eye.y, eye.z, dx, dy, dz, reach);
  if (far === null) return undefined;
  const hit = { x: eye.x + dx * far, y: eye.y + dy * far, z: eye.z + dz * far };
  const [ax, az] = [-Math.sin(yaw), -Math.cos(yaw)];
  const land = (x: number, z: number, top: number, deep: number): Point | undefined => {
    const down = physics.ray(x, top, z, 0, -1, 0, deep);
    if (down === null) return undefined;
    const place = { x, y: top - down + 0.05, z };
    return place.y - feet.y > lowest && room(physics, place) ? place : undefined;
  };
  // From above, the look falls on the ground itself.
  if (dy < 0) return land(hit.x - ax * 0.3, hit.z - az * 0.3, hit.y + 1, 1.4);
  const back = { x: hit.x - ax * 0.35, z: hit.z - az * 0.35 };
  for (let up = 0; up <= above; up += 0.35) {
    const y = hit.y + up;
    // Something sticks out over the wall, so the way up is closed.
    if (up > 0 && physics.ray(back.x, y - 0.35, back.z, 0, 1, 0, 0.35) !== null) return undefined;
    if (physics.ray(back.x, y, back.z, ax, 0, az, 1.25) !== null) continue;
    const place = land(hit.x + ax * 0.55, hit.z + az * 0.55, y + 0.05, 0.9);
    if (place) return place;
  }
  return undefined;
}

/** The way of the player at a vine: up to the edge first, and over it at the end. */
export class VineRide {
  readonly from: Point;
  readonly to: Point;
  readonly duration: number;
  time = 0;
  private readonly near: number;

  constructor(from: Point, to: Point) {
    this.from = { ...from };
    this.to = { ...to };
    const flat = Math.hypot(to.x - from.x, to.z - from.z);
    const { speed } = MOVES.vine;
    this.duration = MOVES.vine.throw + 0.35 + Math.hypot(flat, to.y - from.y) / speed;
    // Share of the way up to the wall
    this.near = flat > 0 ? Math.max(0, (flat - 1.05) / flat) : 0;
  }

  /** Moves on and writes the place of the feet. True when the player has arrived. */
  step(delta: number, feet: Point): boolean {
    this.time = Math.min(this.duration, this.time + delta);
    const { from, to, near } = this;
    const wait = MOVES.vine.throw;
    const t = clamp((this.time - wait) / (this.duration - wait), 0, 1);
    const rise = smoothstep(0, 0.78, t);
    const over = near * smoothstep(0, 0.8, t) + (1 - near) * smoothstep(0.76, 1, t);
    feet.x = lerp(from.x, to.x, over);
    feet.z = lerp(from.z, to.z, over);
    // A little higher than the edge, then down onto it
    feet.y = lerp(from.y, to.y + 0.35, rise) - 0.35 * smoothstep(0.86, 1, t);
    return t >= 1;
  }
}

/** Air that rises in a whirl of petals. */
export class PetalWhirl {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  age = 0;

  constructor({ x, y, z }: Point) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  /** Speed upwards at a place, 0 outside. */
  at(x: number, y: number, z: number): number {
    const { radius, low, high, life } = MOVES.petals;
    const far = Math.hypot(x - this.x, z - this.z);
    const up = y - this.y;
    if (far > radius || up < -low || up > high || this.age > life) return 0;
    const calm = Math.min(1, (life - this.age) / 1.5) * Math.min(1, (high - up) / 6);
    return 11 * (1 - (far / radius) ** 2) * calm;
  }
}
