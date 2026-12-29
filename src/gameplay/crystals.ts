import { LIGHT_GARDENS, SITES } from '../world/plan/layout.ts';
import { MAIN_LEVELS } from './gardens.ts';
import { MOTIFS } from './postcards.ts';
import { RINGS_PER_TRAIL } from './rings.ts';
import { MAIN_ROOTS } from '../world/roots/levels.ts';
import { WISHES } from './wishes/index.ts';

export type SourceId =
  | 'gardens'
  | 'sites'
  | 'trails'
  | 'cards'
  | 'wishes'
  | 'cistern'
  | 'roots'
  | 'finale';

/** A kind of deed that brings light crystals. */
export interface CrystalSource {
  id: SourceId;
  title: string;
  /** How to get the next one, or a word about what was done. */
  text: string;
  /** Crystals that were earned here, and all that there are. */
  got: number;
  of: number;
}

/** What the count is made of. Nothing about it is saved, so old saves get everything at once. */
export interface Deeds {
  gardens: Partial<Record<string, { solved: number }>>;
  sites: ReadonlySet<unknown>;
  rings: ReadonlySet<number>;
  cards: ReadonlySet<unknown>;
  wishes: ReadonlySet<unknown>;
  cistern: { solved: boolean };
  /** Levels of the living roots that are done. Without it, that source is left out. */
  roots?: { solved: number };
  finale: boolean;
}

/** Complete ring trails, postcards and fulfilled wishes that bring a crystal. */
export const TRAIL_STEPS = [1, 4, 8] as const;
// Nobody can hurry the rainbow, so no crystal waits for it.
export const CARD_STEPS = [5, 10, MOTIFS.length - 1] as const;
export const WISH_STEPS = [2, 4, WISHES.length] as const;

/** Ring trails of which every ring was flown through at least once. */
export function trailsOf(rings: ReadonlySet<number>): number {
  const counts = new Map<number, number>();
  for (const id of rings) {
    const trail = Math.floor(id / RINGS_PER_TRAIL);
    counts.set(trail, (counts.get(trail) ?? 0) + 1);
  }
  return [...counts.values()].filter((count) => count === RINGS_PER_TRAIL).length;
}

const passed = (steps: readonly number[], count: number): number =>
  steps.filter((step) => count >= step).length;

const rootSource = (solved: number): CrystalSource => ({
  id: 'roots',
  title: 'Roots of the Lily',
  text:
    solved >= MAIN_ROOTS
      ? 'The Lily drinks from the deep again.'
      : `Let ${MAIN_ROOTS} levels of living roots bloom, far below the hall of the Lily. ${solved} so far.`,
  got: solved >= MAIN_ROOTS ? 1 : 0,
  of: 1,
});

/** All places where crystals come from, in the order in which most players find them. */
export function sourcesOf(deeds: Deeds): CrystalSource[] {
  const { gardens, sites, cards, wishes, cistern, roots, finale } = deeds;
  const riddles = LIGHT_GARDENS.reduce(
    (sum, { id }) => sum + Math.min(MAIN_LEVELS, gardens[id]?.solved ?? 0),
    0,
  );
  const trails = trailsOf(deeds.rings);
  const nextTrail = TRAIL_STEPS.find((step) => step > trails);
  const nextCard = CARD_STEPS.find((step) => step > cards.size);
  const nextWish = WISH_STEPS.find((step) => step > wishes.size);
  return [
    {
      id: 'gardens',
      title: 'Gardens of light',
      text: `The first ${MAIN_LEVELS} riddles in each of the three gardens.`,
      got: riddles,
      of: LIGHT_GARDENS.length * MAIN_LEVELS,
    },
    {
      id: 'sites',
      title: 'Restored sites',
      text: 'One for each of the five sites.',
      got: Math.min(SITES.length, sites.size),
      of: SITES.length,
    },
    {
      id: 'trails',
      title: 'Ring trails',
      text: nextTrail
        ? `Fly through all rings of ${nextTrail === 1 ? 'one trail' : `${nextTrail} trails`}. ${trails} so far.`
        : 'You have flown them all.',
      got: passed(TRAIL_STEPS, trails),
      of: TRAIL_STEPS.length,
    },
    {
      id: 'cards',
      title: 'Postcards',
      text: nextCard
        ? `Collect ${nextCard} in photo mode. ${cards.size} so far.`
        : 'The album has given all of its crystals.',
      got: passed(CARD_STEPS, cards.size),
      of: CARD_STEPS.length,
    },
    {
      id: 'wishes',
      title: 'Wishes',
      text: nextWish
        ? `Help ${nextWish} neighbours. ${wishes.size} so far.`
        : 'Everybody has what they wished for.',
      got: passed(WISH_STEPS, wishes.size),
      of: WISH_STEPS.length,
    },
    {
      id: 'cistern',
      title: 'Below the water',
      text: cistern.solved
        ? 'All six stones have sung.'
        : 'Something old sleeps below the water channel.',
      got: cistern.solved ? 1 : 0,
      of: 1,
    },
    ...(roots ? [rootSource(roots.solved)] : []),
    {
      id: 'finale',
      title: 'The whole city',
      text: finale ? 'It is awake.' : 'Wake it up.',
      got: finale ? 1 : 0,
      of: 1,
    },
  ];
}

export const earnedBy = (deeds: Deeds): number =>
  sourcesOf(deeds).reduce((sum, { got }) => sum + got, 0);
