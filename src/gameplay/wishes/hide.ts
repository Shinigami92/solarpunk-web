import type { CityPlan } from '../../world/plan/plan.ts';
import type { FreeSpace } from '../../world/life/places.ts';
import { Random } from '../../world/random.ts';
import { directionName } from '../talk.ts';
import { far, type Body, type Result, type Spot, type Stage, type Task } from './task.ts';

export const HIDERS = 3;
const NEAREST = 13;
const FARTHEST = 46;
/** Children who hide keep away from each other. */
const APART = 13;
const FOUND = 2.5;
/** Seconds between two giggles. */
const GIGGLE = [2.6, 5.2] as const;

/** Whether a house stands between two places. */
function hidden(plan: CityPlan, a: Spot, b: { x: number; z: number }): boolean {
  return plan.lots.some(({ x, z, facing, depth, width, floors }) => {
    if (floors === 0) return false;
    const c = Math.cos(facing);
    const s = Math.sin(facing);
    let [from, to] = [0, 1];
    // The way between them, cut by the two pairs of walls
    for (const [ax, az, half] of [
      [c, s, depth / 2],
      [-s, c, width / 2],
    ] as const) {
      const start = (a.x - x) * ax + (a.z - z) * az;
      const way = (b.x - a.x) * ax + (b.z - a.z) * az;
      if (Math.abs(way) < 1e-6) {
        if (Math.abs(start) > half) return false;
        continue;
      }
      const [t, u] = [(-half - start) / way, (half - start) / way];
      from = Math.max(from, Math.min(t, u));
      to = Math.min(to, Math.max(t, u));
    }
    return from < to;
  });
}

/** Places behind the corners of houses that can't be seen from `home`. */
export function hidingPlaces(plan: CityPlan, free: FreeSpace, home: Spot): Spot[] {
  const places: Spot[] = [];
  for (const { x, z, facing, depth, width, floors } of plan.lots) {
    if (floors === 0 || Math.hypot(x - home.x, z - home.z) > FARTHEST + 14) continue;
    const c = Math.cos(facing);
    const s = Math.sin(facing);
    for (const [a, b] of [-1, 1].flatMap((i) => [-1, 1].map((j) => [i, j] as const))) {
      // Beside each of the two walls that meet at the corner
      for (const [front, side] of [
        [a * (depth / 2 + 0.95), b * (width / 2 - 0.9)],
        [a * (depth / 2 - 0.9), b * (width / 2 + 0.95)],
      ] as const) {
        const px = x + c * front - s * side;
        const pz = z + s * front + c * side;
        const away = Math.hypot(px - home.x, pz - home.z);
        const y = plan.height.sample(px, pz);
        if (away < NEAREST || away > FARTHEST || Math.abs(y - home.y) > 5) continue;
        if (!free.isFree(px, pz, 0.35) || free.slope(px, pz) > 0.22) continue;
        if (hidden(plan, home, { x: px, z: pz })) places.push({ x: px, y, z: pz });
      }
    }
  }
  return places;
}

/** Three children hide behind the houses, and giggle because they can't help it. */
export class Hide implements Task {
  readonly title = 'Hide and seek';
  readonly hiders: (Spot & { found: boolean })[];
  private readonly stage: Stage;
  private readonly rng: Random;
  private wait = 1.5;
  private next = 0;
  private tip = '';

  constructor(places: readonly Spot[], stage: Stage, seed: number) {
    this.stage = stage;
    this.rng = new Random(seed);
    const chosen: Spot[] = [];
    const pool = [...places];
    for (let apart = APART; chosen.length < HIDERS && apart > 0; apart -= 4) {
      for (let tries = 0; chosen.length < HIDERS && tries < 60 && pool.length > 0; tries++) {
        const place = this.rng.pick(pool);
        if (chosen.every((other) => far(other, place) >= apart)) chosen.push(place);
      }
    }
    this.hiders = chosen.map(({ x, y, z }) => ({ x, y, z, found: false }));
  }

  get text(): string {
    return (
      this.tip ||
      "Three children hide behind the houses around Tilda. Listen: they can't help giggling."
    );
  }

  get state(): string {
    return `${this.hiders.filter(({ found }) => found).length} of ${this.hiders.length}`;
  }

  step(delta: number, body: Body): Result {
    for (const hider of this.hiders) {
      if (hider.found || far(hider, body) > FOUND || Math.abs(hider.y - body.y) > 2) continue;
      hider.found = true;
      this.tip = '';
      this.stage.cue('found', hider, this.hiders.filter(({ found }) => found).length);
    }
    const left = this.hiders.filter(({ found }) => !found);
    if (left.length === 0) return 'done';
    this.wait -= delta;
    if (this.wait <= 0) {
      this.wait = this.rng.range(...GIGGLE);
      this.stage.cue('giggle', left[this.next++ % left.length]!);
    }
    return 'going';
  }

  help(body: Body): void {
    const [near] = this.hiders
      .filter(({ found }) => !found)
      .toSorted((a, b) => far(a, body) - far(b, body));
    if (!near) return;
    const steps = Math.max(5, Math.round(far(near, body) / 5) * 5);
    const way = directionName(near.x - body.x, near.z - body.z);
    this.tip = `Tilda whispers: I saw one about ${steps} m to the ${way}.`;
    this.stage.cue('giggle', near);
  }
}
