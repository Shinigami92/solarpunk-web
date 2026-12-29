import { far, type Body, type Result, type Spot, type Stage, type Task } from './task.ts';

/** The soup swings in its bowl like a pendulum. Hertz, damping, and how far it may swing. */
const SWING = Math.PI * 2 * 1.15;
const DAMP = 3.2;
const BRIM = 0.46;
/** Percent per second for each part above the brim. */
const LOSS = 170;
/** Less than this is no soup any more. */
const LEAST = 50;
/** Metres per second that the way needs at least. Walking is a little too slow. */
const PACE = 4.8;
/** Metres from the kitchen after which the soup begins to cool. Until then there is time to read. */
const DOOR = 2.5;

/** Bring a bowl through the streets while it is hot, but not so fast that it spills. */
export class Soup implements Task {
  readonly title = 'Hot soup for Ilse';
  readonly goal: Spot;
  full = 100;
  private left: number;
  private readonly stage: Stage;
  private swingX = 0;
  private swingZ = 0;
  private speedX = 0;
  private speedZ = 0;
  private before: Body | undefined;
  private lost = 0;
  private start: Spot | undefined;
  private going = false;

  constructor(goal: Spot, length: number, stage: Stage) {
    this.goal = goal;
    this.stage = stage;
    this.left = Math.ceil(length / PACE);
  }

  get text(): string {
    if (!this.going)
      return 'Ilse waits at the golden mark. Run, or take your bicycle. The time starts when you leave.';
    return 'Be quick, but start, turn and brake gently, and do not jump.';
  }

  get state(): string {
    return `${Math.round(this.full)} % full, warm for ${Math.ceil(this.left)} s`;
  }

  step(delta: number, body: Body): Result {
    const { before } = this;
    this.before = { ...body };
    this.start ??= { x: body.x, y: body.y, z: body.z };
    this.going ||= far(this.start, body) > DOOR;
    if (this.going) this.left -= delta;
    if (before) {
      // The start and the end of a jump, but not the steps of stairs
      const change = Math.max(0, body.vy - before.vy);
      const fall = change > 3 ? change * 0.75 : 0;
      this.speedX += before.vx - body.vx;
      this.speedZ += before.vz - body.vz + fall;
    }
    // Small steps keep the pendulum stable when a frame takes long.
    for (let rest = delta; rest > 0; rest -= 1 / 120) {
      const dt = Math.min(rest, 1 / 120);
      this.speedX += (-SWING * SWING * this.swingX - DAMP * this.speedX) * dt;
      this.speedZ += (-SWING * SWING * this.swingZ - DAMP * this.speedZ) * dt;
      this.swingX += this.speedX * dt;
      this.swingZ += this.speedZ * dt;
      const over = Math.hypot(this.swingX, this.swingZ) - BRIM;
      if (over > 0) this.full = Math.max(0, this.full - over * LOSS * dt);
    }
    if (100 - this.full > this.lost + 6) {
      this.lost = 100 - this.full;
      this.stage.cue('spill', body);
    }
    if (body.mode === 'swim' || this.full < LEAST) {
      this.stage.say(
        'Too little is left',
        'Oskar fills the bowl again. Come back whenever you like.',
      );
      return 'failed';
    }
    if (body.mode === 'glide' || (before && far(before, body) > 25)) {
      this.stage.say('Only on the ground', 'Half of it rains on the roofs. Oskar has more.');
      return 'failed';
    }
    if (this.left <= 0) {
      this.stage.say('The soup is cold', 'Oskar warms up a new bowl. Come back whenever you like.');
      return 'failed';
    }
    return far(body, this.goal) < 2.6 && Math.abs(body.y - this.goal.y) < 2 ? 'done' : 'going';
  }
}
