import { clamp, smoothstep } from '../world/random.ts';

const SUNSET = 48;
const NIGHT = 240;
const SUNRISE = 60;
const DAY = 300;

/**
 * Time of day from 0 (golden afternoon) to 1 (blue hour). Every restored site brings the evening
 * a little closer. The finale lets dusk fall, and afterwards day and night take turns.
 */
export class DayCycle {
  /** Seconds since the finale, or undefined before it. */
  private since: number | undefined;
  private value = 0;

  /** Starts the finale. After loading a finished game the evening is there at once. */
  finish(now = false): void {
    this.since = now ? SUNSET : 0;
    if (now) this.value = 1;
  }

  update(delta: number, sites: number): number {
    if (this.since === undefined) {
      const goal = sites * 0.055;
      this.value += clamp(goal - this.value, -delta * 0.01, delta * 0.01);
      return this.value;
    }
    this.since += delta;
    const cycle = SUNSET + NIGHT + SUNRISE + DAY;
    const t = this.since % cycle;
    const start = this.since < cycle ? this.value : 0;
    if (t < SUNSET) {
      const goal = smoothstep(0, SUNSET, t);
      return Math.max(start, goal);
    }
    this.value = 0;
    return 1 - smoothstep(SUNSET + NIGHT, SUNSET + NIGHT + SUNRISE, t);
  }
}
