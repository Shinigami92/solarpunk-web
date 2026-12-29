import { clamp, lerp } from '../../world/random.ts';
import { far, type Body, type Result, type Spot, type Stage, type Task } from './task.ts';

/** A way with the metres from its start up to each point. */
export interface Track {
  path: readonly Spot[];
  run: readonly number[];
}

/** Speed of the drone, and how much it waits for a player who falls back, or hurries. */
const SPEED = 11;
const SLOW = 8.8;
const FAST = 12.6;
const GAP = 45;
const REACHED = 7;

/** Jun's drone flies through the streets. Whoever is at the goal first has won. */
export class Race implements Task {
  readonly title = 'A race with Jun’s drone';
  readonly racer: Spot & { yaw: number; speed: number };
  private readonly track: Track;
  private readonly stage: Stage;
  private phase: 'waits' | 'counts' | 'runs' = 'waits';
  private count = 3;
  private at = 0;
  private time = 0;
  private last: Spot | undefined;

  constructor(track: Track, stage: Stage) {
    this.track = track;
    this.stage = stage;
    this.racer = { ...track.path[0]!, yaw: this.heading(0), speed: 0 };
  }

  get goal(): Spot {
    const end = this.track.path.at(-1)!;
    return { ...end, y: end.y - 1.95 };
  }

  get text(): string {
    if (this.phase === 'waits') return 'Get on your bicycle (B), and the drone starts.';
    if (this.phase === 'counts') return 'Ready …';
    return 'Be at the golden mark before the drone. Any street is allowed, but no wings and no tram.';
  }

  /** Seconds since the start, 0 while the drone still waits. */
  get running(): number {
    return this.time;
  }

  get state(): string {
    if (this.phase === 'waits') return '';
    if (this.phase === 'counts') return `${Math.ceil(this.count)}`;
    return `${this.time.toFixed(1)} s`;
  }

  step(delta: number, body: Body): Result {
    const { last } = this;
    this.last = { x: body.x, y: body.y, z: body.z };
    if (this.phase === 'waits') {
      if (body.mode === 'ride') {
        this.phase = 'counts';
        this.stage.cue('count', body, 3);
      }
      return 'going';
    }
    if (this.phase === 'counts') {
      const before = Math.ceil(this.count);
      this.count -= delta;
      if (far(body, this.track.path[0]!) > 14) {
        this.count = 3;
        this.phase = 'waits';
        this.stage.say('Too early', 'Come back to Jun and wait for the start.');
      } else if (this.count <= 0) {
        this.phase = 'runs';
        this.stage.cue('go', body);
      } else if (Math.ceil(this.count) < before) this.stage.cue('count', body, before - 1);
      return 'going';
    }
    this.time += delta;
    const cheats = body.mode === 'glide' || body.mode === 'lift';
    if (cheats || (last && far(last, body) > 25)) {
      this.stage.say(
        'That does not count',
        'Jun laughs: only on the ground! Ask for another race.',
      );
      return 'failed';
    }
    const { run, path } = this.track;
    const length = run.at(-1)!;
    const mine = far(body, path.at(-1)!);
    const lead = mine - far(this.racer, path.at(-1)!);
    const wish = lead > GAP ? SLOW : lead < -GAP / 3 ? FAST : SPEED;
    this.racer.speed += clamp(wish - this.racer.speed, -9 * delta, 6 * delta);
    this.at = Math.min(length, this.at + this.racer.speed * delta);
    this.place(delta);
    if (mine < REACHED) return 'done';
    if (this.at < length) return 'going';
    this.stage.say('The drone was faster', `You were ${Math.round(mine)} m behind. Once more?`);
    return 'failed';
  }

  private segment(at: number): number {
    const { run } = this.track;
    let i = 1;
    while (i < run.length - 1 && run[i]! < at) i++;
    return i;
  }

  private heading(at: number): number {
    const i = this.segment(at);
    const [a, b] = [this.track.path[i - 1]!, this.track.path[i]!];
    return Math.atan2(b.x - a.x, b.z - a.z);
  }

  private place(delta: number): void {
    const { path, run } = this.track;
    const i = this.segment(this.at);
    const [a, b] = [path[i - 1]!, path[i]!];
    const t = clamp((this.at - run[i - 1]!) / (run[i]! - run[i - 1]! || 1), 0, 1);
    const turn = this.heading(this.at) - this.racer.yaw;
    this.racer.x = lerp(a.x, b.x, t);
    this.racer.y = lerp(a.y, b.y, t);
    this.racer.z = lerp(a.z, b.z, t);
    this.racer.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-7 * delta));
  }
}
