import type { Point, Resident } from '../world/life/crowd.ts';
import type { Random } from '../world/random.ts';

/** What people say to each other. Only the melody of it can be heard. */
const LINES = [
  'Did you see the flowers this morning?',
  'The tomatoes are ripe.',
  'My sister baked bread again!',
  'Is the water warm already?',
  'We could sit down by the canal.',
  'Listen, the birds are back!',
  'Who left this ladder here?',
  'I mended the old kite.',
];
const REPLIES = [
  'Oh, really?',
  'Yes, I know.',
  'How lovely!',
  'Tomorrow, maybe.',
  'You always say that.',
];

/** Metres. Closer than this somebody would talk into the ear of the player. */
const NEAREST = 2.5;
const FARTHEST = 17;
/** Metres between two people who talk to each other. */
const TOGETHER = 2.6;
/** Voices of others stay in the background. */
const LEVEL = 0.5;

export type Say = (who: Resident, text: string, level: number) => void;

/** Lets people who stand together talk to each other when the player comes by. */
export class Chatter {
  private readonly random: Random;
  private wait = 4;
  private answer: { who: Resident; text: string } | undefined;

  constructor(random: Random) {
    this.random = random;
  }

  /** `busy` says whether somebody is talking right now. */
  step(delta: number, ears: Point, people: readonly Resident[], busy: boolean, say: Say): void {
    if (busy) return;
    this.wait -= delta;
    if (this.wait > 0) return;
    const { random, answer } = this;
    if (answer) {
      this.answer = undefined;
      this.wait = random.range(6, 13);
      if (answer.who.slot >= 0 && answer.who.talk === 0) say(answer.who, answer.text, LEVEL);
      return;
    }
    this.wait = random.range(3, 7);
    const calm = people.filter((r) => {
      const gap = Math.hypot(r.x - ears.x, r.y - ears.y, r.z - ears.z);
      return gap > NEAREST && gap < FARTHEST && r.still > 0.9 && r.talk === 0;
    });
    if (calm.length < 2) return;
    const first = random.pick(calm);
    const second = calm.find(
      (r) => r !== first && Math.hypot(r.x - first.x, r.z - first.z) < TOGETHER,
    );
    if (!second) return;
    say(first, random.pick(LINES), LEVEL);
    this.answer = { who: second, text: random.pick(REPLIES) };
    this.wait = random.range(0.15, 0.5);
  }
}
