import { Random } from '../../world/random.ts';
import { far, type Body, type Result, type Spot, type Stage, type Task } from './task.ts';

export const BELLS = 5;
/** Metres from the musician to the bells, and the angle between two of them. */
const OUT = 3.3;
const FAN = 0.46;
const REACH = 2.3;
/** Seconds between two notes when Noor plays. */
const BEAT = 0.62;
/** Colours of the bells, from the lowest to the highest. */
const NAMES = ['red', 'yellow', 'green', 'blue', 'violet'] as const;

/** Short tunes from the lowest bell to the highest. They end where one likes to end. */
const TUNES: readonly (readonly (readonly number[])[])[] = [
  [
    [0, 2, 4],
    [4, 2, 0],
    [2, 1, 0],
    [0, 1, 3],
  ],
  [
    [0, 2, 1, 3],
    [4, 3, 1, 2],
    [2, 4, 3, 0],
    [1, 3, 2, 0],
  ],
  [
    [0, 2, 4, 3, 1],
    [4, 1, 3, 2, 0],
    [2, 0, 1, 4, 2],
    [3, 4, 2, 1, 0],
  ],
];

export function bellPlaces({ x, y, z, yaw }: Spot & { yaw: number }): Spot[] {
  return Array.from({ length: BELLS }, (_, i) => {
    // The lowest one stands on the left of somebody who looks at the musician.
    const a = yaw + ((BELLS - 1) / 2 - i) * -FAN;
    return { x: x + Math.sin(a) * OUT, y, z: z + Math.cos(a) * OUT };
  });
}

/** Noor plays a tune on her bells, and the player repeats it from memory. */
export class Tune implements Task {
  readonly title = 'Noor’s bells';
  prompt = '';
  /** How brightly each bell shines. */
  readonly glow: number[] = Array.from({ length: BELLS }, () => 0);
  private readonly bells: readonly Spot[];
  private readonly stage: Stage;
  private readonly tunes: readonly (readonly number[])[];
  private round = 0;
  private heard = 0;
  private played = 0;
  private wait = 1.6;
  private phase: 'plays' | 'listens' = 'plays';
  private aim: number | undefined;
  /** The player has turned to the bells. The first tune waits for that. */
  private ready = false;

  constructor(bells: readonly Spot[], stage: Stage, seed: number) {
    this.bells = bells;
    this.stage = stage;
    const rng = new Random(seed);
    this.tunes = TUNES.map((tunes) => rng.pick(tunes));
  }

  get text(): string {
    if (!this.ready) return 'Turn around to the glass bells, then the tune begins.';
    return this.phase === 'plays'
      ? 'Listen, and watch which bells light up.'
      : 'Your turn. Play the same tune.';
  }

  get state(): string {
    return `Tune ${this.round + 1} of ${this.tunes.length}`;
  }

  get silent(): boolean {
    return this.phase === 'plays';
  }

  get tune(): readonly number[] {
    return this.tunes[this.round]!;
  }

  step(delta: number, body: Body): Result {
    this.glow.forEach((glow, i) => (this.glow[i] = Math.max(0, glow - delta * 1.7)));
    this.aim = undefined;
    this.prompt = '';
    if (!this.ready) {
      this.ready = this.facing(this.bells[(BELLS - 1) / 2]!, body) > 0.75;
      return 'going';
    }
    this.wait -= delta;
    if (this.phase === 'plays') {
      if (this.wait > 0) return 'going';
      if (this.heard < this.tune.length) {
        this.ring(this.tune[this.heard++]!);
        this.wait = BEAT;
      } else this.phase = 'listens';
      return 'going';
    }
    if (this.played === this.tune.length) {
      if (this.wait > 0) return 'going';
      if (this.round === this.tunes.length - 1) return 'done';
      this.round++;
      // Time to step back, so that all bells can be seen.
      this.replay(2);
      return 'going';
    }
    let best = -Infinity;
    this.bells.forEach((bell, i) => {
      const away = far(bell, body);
      if (away > REACH || Math.abs(bell.y - body.y) > 2) return;
      const facing = this.facing(bell, body);
      // Whoever looks at a bell means that one, even if another one is closer.
      const fit = facing * 14 - away;
      if (facing < 0.5 || fit < best) return;
      best = fit;
      this.aim = i;
    });
    if (this.aim !== undefined) {
      this.prompt = `Ring the ${NAMES[this.aim]!} bell`;
      this.glow[this.aim] = Math.max(this.glow[this.aim]!, 0.22);
    }
    return 'going';
  }

  use(): boolean {
    const { aim, tune } = this;
    if (aim === undefined) return false;
    this.ring(aim);
    if (aim === tune[this.played]) {
      this.played++;
      if (this.played === tune.length) {
        this.wait = 0.9;
        this.stage.cue('right', this.bells[aim]!, this.round);
      }
    } else {
      this.stage.cue('wrong', this.bells[aim]!);
      this.replay(1.5);
    }
    return true;
  }

  help(): void {
    if (this.phase === 'listens' && this.played < this.tune.length) this.replay(0.4);
  }

  /** 1 for somebody who looks straight at a bell, and -1 if it stands behind them. */
  private facing(bell: Spot, body: Body): number {
    const [dx, dz] = [bell.x - body.x, bell.z - body.z];
    return -(dx * Math.sin(body.yaw) + dz * Math.cos(body.yaw)) / Math.max(Math.hypot(dx, dz), 0.2);
  }

  private replay(wait: number): void {
    this.phase = 'plays';
    this.heard = this.played = 0;
    this.wait = wait;
  }

  private ring(bell: number): void {
    this.glow[bell] = 1;
    this.stage.cue('bell', this.bells[bell]!, bell);
  }
}
