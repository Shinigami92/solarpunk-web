export interface StepResult {
  /** Number of fixed steps to simulate now. */
  steps: number;
  /** Position between the last two fixed steps, from 0 to 1, for interpolated rendering. */
  alpha: number;
}

/** Converts variable frame times into fixed simulation steps. */
export class FixedStepper {
  private accumulator = 0;
  private readonly result: StepResult = { steps: 0, alpha: 0 };

  constructor(
    private readonly step: number,
    private readonly maxSteps: number,
  ) {}

  /** The returned object is reused on every call. */
  advance(delta: number): StepResult {
    this.accumulator += Math.max(0, delta);
    // The epsilon keeps rounding errors from delaying a step by a whole frame.
    let steps = Math.floor(this.accumulator / this.step + 1e-9);
    if (steps > this.maxSteps) {
      steps = this.maxSteps;
      this.accumulator = 0;
    } else {
      this.accumulator = Math.max(0, this.accumulator - steps * this.step);
    }
    this.result.steps = steps;
    this.result.alpha = Math.min(1, this.accumulator / this.step);
    return this.result;
  }

  reset(): void {
    this.accumulator = 0;
  }
}
