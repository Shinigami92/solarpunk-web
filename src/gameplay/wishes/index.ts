import type { FreeSpace } from '../../world/life/places.ts';
import type { Neighbour, NeighbourId } from '../../world/life/neighbours.ts';
import type { CityPlan } from '../../world/plan/plan.ts';
import type { MotifId } from '../postcards.ts';
import { Card } from './card.ts';
import { Hide, hidingPlaces } from './hide.ts';
import { Landing } from './landing.ts';
import { Race, type Track } from './race.ts';
import { Soup } from './soup.ts';
import { far, type Body, type Spot, type Stage, type Task } from './task.ts';
import { bellPlaces, Tune } from './tune.ts';
import { sunkenPlace, Watch } from './watch.ts';

export type WishId = 'hide' | 'tune' | 'soup' | 'race' | 'watch' | 'landing' | 'card';

interface Wish {
  id: WishId;
  who: NeighbourId;
  /** First words, thanks, and what they say when the player comes by later. */
  ask: string;
  thanks: string;
  later: string;
  /** Farther away than this, the wish has to wait. */
  leash: number;
  /** It is fun more than once. */
  again?: boolean;
  /** Nothing gets cold or runs away, so it steps back while the player is busy with a riddle. */
  waits?: boolean;
}

/** Emil doesn't mind when, so his wish is only on the screen close to him. */
const CARD_NEAR = 120;

export const WISHES: readonly Wish[] = [
  {
    id: 'hide',
    who: 'tilda',
    ask: 'We play hide and seek, and I have looked everywhere. Can you find the other three?',
    thanks: 'All three! You are nearly as good as me.',
    later: 'They hide again. Your turn!',
    leash: 150,
    again: true,
  },
  {
    id: 'tune',
    who: 'noor',
    ask: 'My bells are lonely since the city fell asleep. Listen, and play it back to me.',
    thanks: 'That was beautiful. Now I know the end of my song.',
    later: 'Another tune? My bells know many.',
    leash: 40,
    again: true,
  },
  {
    id: 'soup',
    who: 'oskar',
    ask: 'My soup is ready, and Ilse has a cold. Could you bring her a bowl before it gets cold, too?',
    thanks: 'Still hot! Tell Oskar that he is a good soul. And so are you.',
    later: 'Ilse asks for more. Would you go once again?',
    leash: 900,
    again: true,
  },
  {
    id: 'race',
    who: 'jun',
    ask: 'Nobody in this quarter is faster than my drone. Do you want to try?',
    thanks: 'It has never lost before! I have to oil its rotors tonight.',
    later: 'My drone wants a second chance.',
    leash: 900,
    again: true,
  },
  {
    id: 'watch',
    who: 'ada',
    ask: 'My watch fell into the river. My wife gave it to me. I can still hear it tick at night.',
    thanks: 'It still runs, forty years and one bath later. Thank you, dear.',
    later: 'It ticks louder than before, I think it liked the water.',
    leash: 160,
    waits: true,
  },
  {
    id: 'landing',
    who: 'lea',
    ask: 'I have painted a sun for those who fly. Nobody has ever landed on it. Would you?',
    thanks: 'What a landing! I will paint your name next to it.',
    later: 'Come down on my sun once more. I love to watch that.',
    leash: 700,
    again: true,
    waits: true,
  },
  {
    id: 'card',
    who: 'emil',
    ask: 'There are ducks with young ones on the water, they say. My wheels do not get down there. Would you bring me a picture?',
    thanks: 'Four little ones! It goes right next to my window.',
    later: 'Every morning I say hello to the four of them.',
    leash: Infinity,
    waits: true,
  },
];

/** Words of somebody whose wish is still open when the player talks to them again. */
const REMIND: Record<WishId, string> = {
  hide: 'Two ears are better than two eyes for this.',
  tune: 'Take your time. Press the key for a hint, and I play it once more.',
  soup: 'Go, go, before it gets cold!',
  race: 'On your bicycle, then we start.',
  watch: 'It must be right down there. Can you see it blink?',
  landing: 'Start from high up, and come down slowly.',
  card: 'I can wait. I am good at that.',
};

export interface WishEvents extends Stage {
  /** Somebody asks for something. */
  begun(id: WishId, who: Neighbour, line: string): void;
  /** `first` is false when it was only for fun. */
  granted(id: WishId, who: Neighbour, line: string, first: boolean): void;
}

/** Small wishes of neighbours all over the city. One at a time, and nobody is ever angry. */
export class Wishes {
  readonly people: readonly Neighbour[];
  task: Task | undefined;
  active: Wish | undefined;
  readonly bells: readonly Spot[];
  readonly sun: Spot;
  private readonly plan: CityPlan;
  private readonly free: FreeSpace;
  private readonly done: Set<WishId>;
  private readonly cards: ReadonlySet<MotifId>;
  private readonly events: WishEvents;
  private readonly wayTo: (from: Spot, to: Spot) => Track | undefined;
  private hiding: Spot[] | undefined;
  private rounds = 0;

  constructor(
    plan: CityPlan,
    free: FreeSpace,
    people: readonly Neighbour[],
    save: { wishes: Set<WishId>; cards: ReadonlySet<MotifId> },
    wayTo: (from: Spot, to: Spot) => Track | undefined,
    events: WishEvents,
  ) {
    this.plan = plan;
    this.free = free;
    this.people = people;
    this.done = save.wishes;
    this.cards = save.cards;
    this.wayTo = wayTo;
    this.events = events;
    this.bells = bellPlaces(this.of('noor'));
    this.sun = this.of('lea').middle!;
  }

  of(id: NeighbourId): Neighbour {
    return this.people.find((person) => person.id === id)!;
  }

  /** The task as it belongs on the screen. `busy` is true at a riddle that is not solved yet. */
  shown(body: Pick<Spot, 'x' | 'z'>, busy: boolean): Task | undefined {
    const { active, task } = this;
    if (!active || !task || (busy && active.waits)) return undefined;
    if (task instanceof Card && !task.ready) {
      const { x, z } = this.of(active.who);
      if (Math.hypot(x - body.x, z - body.z) > CARD_NEAR) return undefined;
    }
    return task;
  }

  /** The wish that somebody still has. */
  openOf(id: NeighbourId): Wish | undefined {
    return WISHES.find((wish) => wish.who === id && !this.done.has(wish.id));
  }

  /** Everybody who would be happy about some help now. */
  get waiting(): Neighbour[] {
    return this.people.filter(({ id }) => id !== this.active?.who && this.openOf(id));
  }

  /** What somebody answers. It may begin or end a wish. Undefined if they only have small talk. */
  talk(who: Neighbour): string | undefined {
    const { active } = this;
    if (who.id === 'ilse' && active?.id !== 'soup') return undefined;
    const wish = WISHES.find((one) => one.who === who.id);
    if (!wish) return undefined;
    if (active === wish) {
      if (this.task instanceof Card && this.task.ready) this.grant();
      else return REMIND[wish.id];
      return '';
    }
    const known = this.done.has(wish.id);
    if (known && !wish.again) return wish.later;
    const task = this.begin(wish.id, who);
    if (!task) return known ? wish.later : wish.ask;
    if (active)
      this.events.say(`${this.of(active.who).name} can wait`, 'Come back whenever you like.');
    this.active = wish;
    this.task = task;
    this.rounds++;
    this.events.begun(wish.id, who, known ? wish.later : wish.ask);
    if (task instanceof Card && task.ready) this.grant();
    return '';
  }

  private begin(id: WishId, who: Neighbour): Task | undefined {
    const { events, plan } = this;
    if (id === 'hide') {
      this.hiding ??= hidingPlaces(plan, this.free, who);
      return new Hide(this.hiding, events, 77 + this.rounds);
    }
    if (id === 'tune') return new Tune(this.bells, events, 31 + this.rounds);
    if (id === 'watch') return new Watch(sunkenPlace(plan, who), who, events);
    if (id === 'landing') return new Landing(this.sun, events);
    if (id === 'card') return new Card(this.cards, who);
    if (id === 'soup') {
      const goal = this.of('ilse');
      const track = this.wayTo(who, goal);
      return new Soup(goal, track?.run.at(-1) ?? far(who, goal) * 1.35, events);
    }
    const track = this.wayTo(who, { x: -150, y: 0, z: -430 });
    return track && new Race(track, events);
  }

  private grant(): void {
    const { active } = this;
    if (!active) return;
    const first = !this.done.has(active.id);
    this.done.add(active.id);
    this.stop();
    this.events.granted(
      active.id,
      this.of(active.id === 'soup' ? 'ilse' : active.who),
      active.thanks,
      first,
    );
  }

  stop(): void {
    this.active = undefined;
    this.task = undefined;
  }

  step(delta: number, body: Body): void {
    const { active, task } = this;
    if (!active || !task) return;
    const who = this.of(active.who);
    if (far(body, who) > active.leash) {
      this.stop();
      this.events.say(`${who.name} can wait`, 'Come back whenever you like.');
      return;
    }
    const result = task.step(delta, body);
    if (result === 'done') this.grant();
    else if (result === 'failed') this.stop();
  }
}

export type { Body, Spot, Stage, Task } from './task.ts';
