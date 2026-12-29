import type { CityPlan } from '../../world/plan/plan.ts';
import { far, type Body, type Result, type Spot, type Stage, type Task } from './task.ts';

const REACH = 2.1;

/** A place on the bed of the water, close to somebody who has dropped something. */
export function sunkenPlace(plan: CityPlan, home: Spot): Spot {
  let best: Spot | undefined;
  let most = Infinity;
  for (let x = home.x - 60; x <= home.x + 60; x += 2) {
    for (let z = home.z - 60; z <= home.z + 60; z += 2) {
      // Away from walls, boats and stairs, so that a diver gets there from all sides
      if (plan.water.edge.sample(x, z) > -10) continue;
      const y = plan.height.sample(x, z);
      const away = far(home, { x, z });
      if (y > -2.4 || away < 9 || away >= most) continue;
      most = away;
      best = { x, y: y + 0.16, z };
    }
  }
  if (!best) throw new Error('There is no water around here.');
  return best;
}

/** Ada's old watch lies on the bed of the river. Dive for it and bring it back. */
export class Watch implements Task {
  readonly title = 'Ada’s watch';
  /** Where it lies, or undefined once the player has it. */
  lost: Spot | undefined;
  private readonly home: Spot;
  private readonly stage: Stage;
  private wait = 0;

  constructor(lost: Spot, home: Spot, stage: Stage) {
    this.lost = lost;
    this.home = home;
    this.stage = stage;
  }

  get goal(): Spot {
    return this.lost ? { ...this.lost, y: 0 } : this.home;
  }

  get text(): string {
    return this.lost
      ? 'It lies on the bed of the water, below the golden mark, and still ticks. Swim there, look down and dive.'
      : 'You have it. Bring it back to Ada.';
  }

  step(delta: number, body: Body): Result {
    if (!this.lost) return far(body, this.home) < 2.6 ? 'done' : 'going';
    this.wait -= delta;
    if (this.wait <= 0 && far(body, this.lost) < 45) {
      this.wait = 1;
      this.stage.cue('glint', this.lost);
    }
    // A diver lies in the water, so the hands reach forwards and down.
    const { x, y, z } = this.lost;
    if (Math.hypot(body.x - x, body.y + 0.6 - y, body.z - z) > REACH) return 'going';
    this.stage.cue('pick', this.lost);
    this.lost = undefined;
    return 'going';
  }
}
