import { grassAt, type Way, type WayPoint, type Ways } from '../world/life/ways.ts';
import type { CityPlan } from '../world/plan/plan.ts';

interface Place {
  x: number;
  y: number;
  z: number;
}

/** Seconds for which the light runs ahead. */
const SHOWS = 11;
/** Goals that are closer than this are easy to see. */
const NEAR = 26;
/** Somebody who stands still for so long may have lost the way. */
const LOST = 7;
/** Seconds between two lights that nobody has asked for. */
const REST = 45;
/** Metres beside the way after which another one is searched. */
const ASTRAY = 16;
/** Ways along streets that are so much longer than the straight line are no help. */
const DETOUR = 2.1;
const STRAIGHT = 70;

/** Light on the ground that runs ahead to the next goal, for whoever asks or seems to be lost. */
export class Lead {
  /** What is shown at the moment. */
  way: Way | undefined;
  private readonly ways: Ways;
  private readonly plan: Pick<CityPlan, 'height' | 'water' | 'streetEdge'>;
  private left = 0;
  private rest = 8;
  private still = 0;
  private goal: Place | undefined;

  constructor(ways: Ways, plan: Pick<CityPlan, 'height' | 'water' | 'streetEdge'>) {
    this.ways = ways;
    this.plan = plan;
  }

  get shines(): boolean {
    return this.left > 0;
  }

  /**
   * `asked` is true when the player has pressed the key. With `free` false, for example during a
   * flight or a riddle, nothing starts. Returns true when a light starts that somebody asked for.
   */
  step(
    delta: number,
    player: Place,
    speed: number,
    goal: Place | undefined,
    asked: boolean,
    free: boolean,
  ): boolean {
    this.left = Math.max(0, this.left - delta);
    this.rest = Math.max(0, this.rest - delta);
    this.still = speed > 0.6 ? 0 : this.still + delta;
    const away = goal ? Math.hypot(goal.x - player.x, goal.z - player.z) : 0;
    if (!goal || !free || away < NEAR * 0.5) {
      this.left = Math.min(this.left, 1);
      return false;
    }
    const other = this.goal?.x !== goal.x || this.goal.z !== goal.z;
    if (this.left > 0) {
      if (other || this.astray(player)) this.search(player, goal);
      return false;
    }
    if (away < NEAR) return false;
    if (!asked && (this.rest > 0 || (this.still < LOST && !other))) return false;
    this.search(player, goal);
    this.left = SHOWS;
    this.rest = REST;
    this.still = 0;
    return asked;
  }

  stop(): void {
    this.left = 0;
    this.rest = 8;
    this.goal = this.way = undefined;
  }

  private astray({ x, z }: Place): boolean {
    return !this.way?.points.some((point) => Math.hypot(point.x - x, point.z - z) < ASTRAY);
  }

  private search(from: Place, to: Place): void {
    this.goal = { ...to };
    const away = Math.hypot(to.x - from.x, to.z - from.z);
    const way = this.ways.find(from, to);
    this.way = way && way.length < Math.max(away, 60) * DETOUR ? way : this.straight(from, to);
  }

  /** Over open ground, up to the next water. */
  private straight(from: Place, to: Place): Way {
    const away = Math.hypot(to.x - from.x, to.z - from.z);
    const points: WayPoint[] = [];
    for (let s = 0; s < Math.min(away, STRAIGHT); s++) {
      const x = from.x + ((to.x - from.x) * s) / away;
      const z = from.z + ((to.z - from.z) * s) / away;
      if (s > 0 && this.plan.water.edge.sample(x, z) < 0.4) break;
      points.push({ x, y: this.plan.height.sample(x, z), z, grass: grassAt(this.plan, x, z) });
    }
    return { points, length: points.length };
  }
}
