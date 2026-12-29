import type { MotifId } from '../postcards.ts';
import type { Result, Spot, Task } from './task.ts';

/** Emil would like a picture of something that he can't visit himself. */
export class Card implements Task {
  readonly title = 'A picture for Emil';
  private readonly cards: ReadonlySet<MotifId>;
  private readonly home: Spot;

  constructor(cards: ReadonlySet<MotifId>, home: Spot) {
    this.cards = cards;
    this.home = home;
  }

  get ready(): boolean {
    return this.cards.has('ducks');
  }

  get text(): string {
    return this.ready
      ? 'You have a postcard of the ducks. Bring it to Emil.'
      : 'The ducks swim on the canals and on the river with their young ones. Press P and take a postcard of them.';
  }

  get goal(): Spot | undefined {
    return this.ready ? this.home : undefined;
  }

  /** Only a talk with Emil ends it. */
  step(): Result {
    return 'going';
  }
}
