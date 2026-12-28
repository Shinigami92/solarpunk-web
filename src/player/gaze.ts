/** Views shorter than this end at a wall. */
const WALL = 14;
const DIRECTIONS = 24;
const SECONDS = 2.6;

const between = (from: number, to: number): number =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Turns the view gently to the open side when a lift arrives in front of a wall. */
export class Gaze {
  private rising = false;
  private goal: number | undefined;
  private last = 0;
  private left = 0;

  /**
   * How far the view turns in this frame. `riding` is true until the view may turn, and `free` tells
   * how many metres are free in a direction. Any move of the player's own hand ends the turn.
   */
  update(riding: boolean, yaw: number, delta: number, free: (yaw: number) => number): number {
    if (riding) {
      this.rising = true;
      this.goal = undefined;
      return 0;
    }
    if (this.rising) {
      this.rising = false;
      if (free(yaw) < WALL) this.toward(yaw, this.widest(yaw, free));
    }
    if (this.goal === undefined) return 0;
    this.left -= delta;
    if (this.left < 0 || Math.abs(between(this.last, yaw)) > 1e-3) {
      this.goal = undefined;
      return 0;
    }
    const turn = between(yaw, this.goal) * (1 - Math.exp(-2.4 * delta));
    this.last = yaw + turn;
    return turn;
  }

  /** Begins to turn the view to a direction. */
  toward(yaw: number, goal: number): void {
    this.goal = goal;
    this.left = SECONDS;
    this.last = yaw;
  }

  /** The widest view, or one of the wide ones that needs less turning. */
  private widest(yaw: number, free: (yaw: number) => number): number {
    let best = yaw;
    let most = -Infinity;
    for (let i = 0; i < DIRECTIONS; i++) {
      const at = yaw + (i / DIRECTIONS) * Math.PI * 2;
      const side = Math.PI / DIRECTIONS;
      const wide = Math.min(free(at), free(at - side), free(at + side), 90);
      const worth = wide - Math.abs(between(yaw, at)) * 9;
      if (worth <= most) continue;
      most = worth;
      best = at;
    }
    return best;
  }
}
