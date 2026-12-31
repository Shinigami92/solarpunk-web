/** Things that the player learns at the beginning, one after the other. */
export type LessonId =
  | 'look'
  | 'walk'
  | 'run'
  | 'seed'
  | 'plant'
  | 'ride'
  | 'map'
  | 'next'
  | 'tower'
  | 'lift'
  | 'fly'
  | 'dive'
  | 'climb'
  | 'ring';

export type Key = 'look' | 'move' | 'run' | 'jump' | 'use' | 'ride' | 'map';

export type Gear = 'bicycle' | 'glider';

/** What the player has done since the lessons began. */
export interface Practice {
  /** Radians that the view was turned. */
  turned: number;
  /** Metres on foot, running and on the bicycle. */
  walked: number;
  ran: number;
  ridden: number;
  jumps: number;
  maps: number;
  seeds: number;
  hearts: number;
  carried: number;
  lifts: number;
  rings: number;
  /** Seconds in the air, highest speed there, and metres climbed after a dive. */
  glided: number;
  speed: number;
  rose: number;
  /** Whether the lift of any skyscraper has power. */
  awake: boolean;
}

interface Lesson {
  id: LessonId;
  title: string;
  text: string;
  keys: readonly Key[];
  /** From 0 to 1. The lesson is over at 1. */
  progress(practice: Practice): number;
}

const done = (value: boolean): number => (value ? 1 : 0);

export const LESSONS: readonly Lesson[] = [
  {
    id: 'look',
    title: 'Look around',
    text: 'This city fell asleep. You can wake it up again.',
    keys: ['look'],
    progress: ({ turned }) => turned / 2.4,
  },
  {
    id: 'walk',
    title: 'Walk',
    text: 'Take a few steps towards the golden light.',
    keys: ['move'],
    progress: ({ walked }) => walked / 5,
  },
  {
    id: 'run',
    title: 'Run and jump',
    text: 'Keep the first one pressed to run, and jump with the second. Jump at low walls to climb them.',
    keys: ['run', 'jump'],
    progress: ({ ran, jumps }) => Math.min(1, ran / 7) * 0.5 + done(jumps > 0) * 0.5,
  },
  {
    id: 'seed',
    title: 'Pick up the seed',
    text: 'Follow the marker and walk through the golden glow.',
    keys: ['move'],
    progress: ({ seeds, carried }) => done(seeds > 0 || carried > 0),
  },
  {
    id: 'plant',
    title: 'Wake the stone flower',
    text: 'White stone flowers sleep all over the city. Give this one your seed.',
    keys: ['use'],
    progress: ({ hearts }) => done(hearts > 0),
  },
  {
    id: 'ride',
    title: 'A bicycle for you',
    text: 'A neighbour woke up and lends you theirs. Get on and ride towards the marker.',
    keys: ['ride', 'move'],
    progress: ({ ridden }) => ridden / 60,
  },
  {
    id: 'map',
    title: 'Look at the map',
    text: 'Colour shows what is awake. You can travel to every flower that you woke. The same key closes it.',
    keys: ['map'],
    progress: ({ maps }) => done(maps > 0),
  },
  {
    id: 'next',
    title: 'Find another seed',
    text: 'One glows at the foot of the skyscraper. Sun drops along the way grow into seeds, too.',
    keys: ['ride', 'move'],
    progress: ({ carried, hearts, awake }) => done(carried > 0 || hearts > 1 || awake),
  },
  {
    id: 'tower',
    title: 'Wake the skyscraper',
    text: 'Plant the seed in the stone flower beside it, and its lift gets power again.',
    keys: ['use'],
    progress: ({ awake }) => done(awake),
  },
  {
    id: 'lift',
    title: 'Ride to the sky garden',
    text: 'The glass lift waits in front of the tower. Something for you lies up there.',
    keys: ['use'],
    progress: ({ lifts }) => done(lifts > 0),
  },
  {
    id: 'fly',
    title: 'Open your wing',
    text: 'Run off the roof and press the key in the air. Falling never hurts you, so be brave.',
    keys: ['jump', 'jump'],
    progress: ({ glided }) => glided / 1.2,
  },
  {
    id: 'dive',
    title: 'Dive',
    text: 'You fly where you look. Look down until the wind roars.',
    keys: ['look'],
    // A ring on the way teaches the same.
    progress: ({ speed, rings }) => (rings > 0 ? 1 : (speed - 14) / 5),
  },
  {
    id: 'climb',
    title: 'Climb',
    text: 'Now look up. The speed carries you higher.',
    keys: ['look'],
    progress: ({ rose, rings }) => (rings > 0 ? 1 : rose / 4),
  },
  {
    id: 'ring',
    title: 'Fly through a ring',
    text: 'Rings of light give you speed and wake the streets below.',
    keys: ['look'],
    progress: ({ rings }) => done(rings > 0),
  },
];

/** Gear that comes with the start of a lesson. */
export const GIFTS: Partial<Record<LessonId, Gear>> = { ride: 'bicycle', fly: 'glider' };

/** What the card says to somebody who stands on the ground again before a lesson of the air is over. */
export const LANDED = 'You landed. Follow the marker back to the lift, and jump again up there.';

/** Lessons that need rising air or speed and are easy to lose after landing. */
const AIR: ReadonlySet<LessonId> = new Set(['dive', 'climb']);

/** Counts that go on from an older game, when the lessons are repeated. */
export interface Since {
  seeds: number;
  hearts: number;
  lifts: number;
  rings: number;
}

export interface LessonSave {
  step: number;
  since: Since;
}

export const NOTHING: Since = { seeds: 0, hearts: 0, lifts: 0, rings: 0 };

/** Leads the player from the first look around to the first flight. */
export class Lessons {
  step = 0;
  since: Since = NOTHING;
  readonly practice: Practice = {
    turned: 0,
    walked: 0,
    ran: 0,
    ridden: 0,
    jumps: 0,
    maps: 0,
    seeds: 0,
    hearts: 0,
    carried: 0,
    lifts: 0,
    rings: 0,
    glided: 0,
    speed: 0,
    rose: 0,
    awake: false,
  };
  /** How far the lesson is, from 0 to 1. */
  progress = 0;
  /** Seconds for which a finished lesson stays, so that nobody misses that it is over. */
  private rest = 0;

  get current(): Lesson | undefined {
    return LESSONS[this.step];
  }

  get finished(): boolean {
    return this.step >= LESSONS.length;
  }

  /** Starts again from the beginning. What was done before no longer counts. */
  restart(since: Since): void {
    this.step = 0;
    this.since = since;
    this.rest = this.progress = 0;
    const { practice } = this;
    for (const key of Object.keys(practice) as (keyof Practice)[]) {
      if (key === 'awake') practice.awake = false;
      else practice[key] = 0;
    }
  }

  skip(): void {
    this.step = LESSONS.length;
  }

  load({ step, since }: LessonSave): void {
    this.step = step;
    this.since = since;
  }

  save(): LessonSave {
    return { step: this.step, since: this.since };
  }

  /** Returns the lesson that has just ended. `flying` is true under the wing. */
  update(delta: number, flying: boolean): Lesson | undefined {
    const { current, practice } = this;
    if (!current) return undefined;
    if (this.rest > 0) {
      this.rest -= delta;
      if (this.rest > 0) return undefined;
      this.step++;
      this.progress = 0;
      return current;
    }
    const value = Math.max(0, Math.min(1, current.progress(practice)));
    // A bar that has filled doesn't sink again.
    this.progress = Math.max(this.progress, value);
    if (this.progress === 1) this.rest = AIR.has(current.id) && flying ? 0.5 : 0.8;
    return undefined;
  }
}
