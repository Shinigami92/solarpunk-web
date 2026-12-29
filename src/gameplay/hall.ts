import { TABLE } from '../world/towers/hall.ts';
import type { Progress } from './state.ts';

/** Seconds for which the model shows where seeds are hidden. */
const SHOWS = 18;
const INSIDE = 7;
/** The rim of the table can be touched from here. */
const NEAR = TABLE.r + 0.95;

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** The hall in the foot of the Solar Lily, as a place to use. */
export class Hall {
  /** Ground in front of the lily. */
  private readonly ground: number;
  private left = 0;
  private been = false;
  private inside = false;
  private near = false;

  constructor(ground: number) {
    this.ground = ground;
  }

  /** How bright the hidden seeds are shown. */
  get reveal(): number {
    return this.left > 0 ? 1 : 0;
  }

  get prompt(): string {
    return this.near && this.left <= 0 ? 'Look for hidden seeds' : '';
  }

  /** Returns 'first' when the player enters for the first time since the game has started. */
  step(delta: number, { x, y, z }: Spot, yaw: number): 'first' | 'enters' | undefined {
    this.left = Math.max(0, this.left - delta);
    const away = Math.hypot(x, z);
    const inside = away < INSIDE && Math.abs(y - this.ground) < 2.5;
    // Whoever looks away from the table wants something else.
    const facing = x * Math.sin(yaw) + z * Math.cos(yaw) > away * 0.4;
    this.near = inside && away < NEAR && facing;
    const enters = inside && !this.inside;
    this.inside = inside;
    if (!enters) return undefined;
    const first = !this.been;
    this.been = true;
    return first ? 'first' : 'enters';
  }

  /** The key was pressed. Returns whether that was meant for the model. */
  use(): boolean {
    if (!this.prompt) return false;
    this.left = SHOWS;
    return true;
  }

  stop(): void {
    this.left = 0;
    this.been = this.inside = this.near = false;
  }
}

/** What the keeper of the model says. Each talk brings another line that fits the city. */
export function keeperLine(
  progress: Progress,
  all: { hearts: number; seeds: number },
  talk: number,
): string {
  const flowers = progress.hearts.size;
  const left = all.hearts - flowers;
  const hidden = all.seeds - progress.seeds.size;
  if (flowers === 0) {
    return [
      'This is our city, asleep. Plant a seed in a stone flower, and a green light goes on in here.',
      'The diamonds are the five old sites. As long as they are amber, they wait for somebody clever.',
      'Touch the rim of the table. The model remembers where seeds are hidden.',
    ][talk % 3]!;
  }
  if (progress.finale && left === 0)
    return 'Look at it. Not one dark corner left. I come here just to stand still.';
  const lines = [
    `${flowers} green ${flowers === 1 ? 'light' : 'lights'}, and ${left} flowers that still sleep. I count them every morning.`,
    hidden > 0
      ? `One jar for each seed. ${hidden} are still empty. Touch the rim, and the model shows you where to look.`
      : 'Every jar on the shelf is full. I had to sit down when I saw it.',
    progress.sites.size < 5
      ? `${5 - progress.sites.size} of the five diamonds are still amber. Juna solved them all once, with a pencil behind her ear.`
      : 'All five diamonds are green. Can you hear the city hum?',
    'The small lights that move are trams and airships. They are where they are outside, at this very moment.',
  ];
  return lines[talk % lines.length]!;
}
