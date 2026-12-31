import { clamp, smoothstep } from '../world/random.ts';
import type { Settings } from './bridge.ts';

const SUNSET = 28;
/** In the finale it gets dark much faster, while the camera still flies over the city. */
const FINALE = 12;
const NIGHT = 240;
const SUNRISE = 60;
const DAY = 300;
const CYCLE = SUNSET + NIGHT + SUNRISE + DAY;
/** How late it is after each restored site. The last one brings the evening itself. */
const STORY = [0, 0.14, 0.32, 0.52, 0.7] as const;
/** Seconds of a whole change when the player chooses another time of day. */
const TURN = 9;

/** Sunset, night, sunrise and day, in this order. */
function phase(seconds: number): number {
  const t = seconds % CYCLE;
  return smoothstep(0, SUNSET, t) * (1 - smoothstep(SUNSET + NIGHT, SUNSET + NIGHT + SUNRISE, t));
}

/**
 * Time of day from 0 (golden afternoon) to 1 (blue hour). In the story every restored site brings
 * the evening a little closer. The finale lets dusk fall, and afterwards day and night take turns.
 */
export class DayCycle {
  /** Seconds since the finale, or undefined before it. */
  private since: number | undefined;
  /** For day and night from the beginning. It starts in the middle of the day. */
  private clock = CYCLE - DAY * 0.6;
  private value = 0;
  /** How late it was when the finale began. */
  private from = 0;

  /** Starts the finale. After loading a finished game the evening is there at once. */
  finish(now = false): void {
    this.since = now ? SUNSET : 0;
    this.clock = this.since;
    this.from = this.value;
    if (now) this.value = 1;
  }

  /** Back to the afternoon at which every game begins. */
  reset(): void {
    this.since = undefined;
    this.clock = CYCLE - DAY * 0.6;
    this.value = 0;
  }

  update(delta: number, sites: number, time: Settings['time'] = 'story'): number {
    this.clock += delta;
    if (this.since !== undefined) this.since += delta;
    const to = (goal: number, seconds: number): number => {
      this.value += clamp(goal - this.value, -delta / seconds, delta / seconds);
      return this.value;
    };
    if (time === 'day' || time === 'evening') return to(time === 'day' ? 0 : 1, TURN);
    if (time === 'cycle') return to(phase(this.clock), TURN);
    // Every site moves the light so slowly that nobody sees it happen.
    if (this.since === undefined) {
      const goal = STORY[Math.min(sites, STORY.length - 1)]!;
      return to(goal, this.value > goal + 0.01 ? TURN : 150);
    }
    if (this.since >= SUNSET) return to(phase(this.since), TURN);
    return to(this.from + (1 - this.from) * smoothstep(0, FINALE, this.since), TURN);
  }
}
