import { far, type Body, type Result, type Spot, type Stage, type Task } from './task.ts';

/** Radius of the painted sun, and of its heart. */
export const SUN = 5;
export const HEART = 1.6;
/** Seconds in the air that make a flight. */
const FLIGHT = 4;

/** Land with the wing on a sun that is painted on the ground. */
export class Landing implements Task {
  readonly title = 'A landing on the sun';
  readonly goal: Spot;
  /** Metres to the middle at the last landing. */
  missed = Infinity;
  private air = 0;
  private flown = 0;
  private readonly stage: Stage;

  constructor(goal: Spot, stage: Stage) {
    this.goal = goal;
    this.stage = stage;
  }

  get text(): string {
    return this.air > FLIGHT
      ? 'Come down on the painted sun, and let your feet touch it first.'
      : 'Start from a roof or a skyscraper and come down on the painted sun next to Lea.';
  }

  get state(): string {
    return this.missed < 100 ? `last time ${this.missed.toFixed(1)} m off` : '';
  }

  step(delta: number, body: Body): Result {
    if (body.mode === 'glide') this.air += delta;
    // The feet touch the ground a moment after the wing has closed.
    else if (body.grounded || body.mode === 'swim') {
      this.flown = this.air;
      this.air = 0;
    }
    if (this.flown < FLIGHT) return 'going';
    this.flown = 0;
    this.missed = far(body, this.goal);
    if (this.missed <= SUN && Math.abs(body.y - this.goal.y) < 2) return 'done';
    if (this.missed < 60) {
      this.stage.say(
        'Almost',
        `${this.missed.toFixed(0)} m from the middle. Lea waves: once more!`,
      );
    }
    return 'going';
  }
}
