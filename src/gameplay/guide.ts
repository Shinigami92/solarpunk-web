import type { SiteId } from '../world/plan/layout.ts';
import { WindRings } from './puzzles.ts';

/** What the guide needs to know about the game. */
export interface GuideState {
  walked: number;
  seeds: number;
  hearts: number;
  carried: number;
  glided: number;
  lifts: number;
  rings: number;
  sites: ReadonlySet<SiteId>;
  finale: boolean;
  /** Site whose place the player is on, if it still waits. */
  site: SiteId | undefined;
  /** Buds of the great vine that are still closed. */
  blossoms: number;
  /** The first of them is open already. */
  climbed: boolean;
  /** How much help a riddle gives, after the player has tried it for a while without success. */
  puzzled: { solar: number; wind: number; water: number; tram: number };
  /** Light crystals that were earned, and those that can be spent. */
  riddles: number;
  crystals: number;
  /** Whether a skyscraper stands in an awake block. */
  liftReady: boolean;
  /** Steps that the gates of the wind turbine are away from the wind. */
  missing: readonly number[];
  /** The next step of the riddle, if the player has asked for it. */
  nextStep: string;
}

/** What the golden mark points at. */
export type GoalKind = 'seed' | 'heart' | 'lift' | 'ring' | 'riddle' | 'site' | 'blossom';

export interface Objective {
  title: string;
  text: string;
  goal?: GoalKind;
  /** Rules of a riddle stay on the screen as long as the player is there. */
  stays?: boolean;
  /** Whether the hint key knows more about it. */
  help?: boolean;
}

const PUZZLES: Record<SiteId, Objective> = {
  solar: {
    title: 'Solar array',
    text: 'Turn the mirrors until the light runs from one to the next and reaches the tower. Each one also turns the mirror before it.',
  },
  wind: {
    title: 'Wind turbine',
    text: 'Bring the round gates of all three rings into the golden wind. Every winch turns two rings.',
  },
  garden: {
    title: 'Rooftop garden',
    text: 'Climb the stairs of the great vine and lead it across the roofs, from bud to bud.',
  },
  water: {
    title: 'Water channel',
    text: 'Share the water evenly: fill the great and the middle basin up to their red rings. Open one basin, then the one it should run into. The water stops when one is empty or the other is full.',
  },
  tram: {
    title: 'Tram stop',
    text: 'Line up the wagons as on the board. A lever pulls a wagon onto the turntable, or pushes it onto its track. The long siding has room for two, a short one for one.',
  },
};

/** Names of the sites, for the map. */
export const siteName = (site: SiteId): string => PUZZLES[site].title;

const WATER_HELP: readonly Objective[] = [
  {
    title: 'What stays behind',
    text: 'A basin can only be emptied or filled to the brim. But what stays behind in the other one is a new amount: the middle basin fills the small one, and 2 parts are left.',
  },
  {
    title: 'The first half of the way',
    text: 'Great into middle, middle into small, small into great, middle into small. Then the small basin has room for just one more part.',
  },
];
const WIND_HELP: readonly Objective[] = [
  {
    title: 'Count before you pull',
    text: 'One ring alone never works, because each winch moves two. The order does not matter, only how often you use each winch.',
  },
  {
    title: 'A little sum',
    text: 'For each winch: add the steps of its two rings, subtract the third, halve the rest. That is how often it has to pull. Below 0 means: turn back.',
  },
];
const TRAM_HELP: readonly Objective[] = [
  {
    title: 'The track of the tram is a siding too',
    text: 'The sun wagon has to be the first one behind the tram. Until then, other wagons may wait there, even in the wrong order.',
  },
  {
    title: 'A place to aim for',
    text: 'Try to get here: sun and wave each alone on a short siding, blossom on the long one with leaf in front of it. Then the track of the tram is empty.',
  },
];
const MIRROR_HELP: Objective = {
  title: 'Think backwards',
  text: 'Whoever follows the light undoes their own work. Set the mirror next to the tower first, and go back from there.',
};
const THOUGHTS = {
  solar: [MIRROR_HELP],
  wind: WIND_HELP,
  water: WATER_HELP,
  tram: TRAM_HELP,
} as const;

/** How many thoughts there are before the game gives away the next step. */
export const thoughtsOf = (site: keyof typeof THOUGHTS): number => THOUGHTS[site].length;

const ONWARD = 'Lead the vine on to the next bud. After a fall, its stairs bring you up again.';

const stepsOf = (missing: readonly number[]): string =>
  `Steps to go: ${missing.map((n, i) => `${WindRings.NAMES[i]} ${n}`).join(', ')}.`;

/** The next thing worth doing. It suggests and never forces. */
export function objective(state: GuideState): Objective | undefined {
  const { site, puzzled } = state;
  const riddle = site !== undefined && site !== 'garden';
  if (riddle && state.nextStep) {
    return { title: 'The next step', text: state.nextStep, stays: true, help: true };
  }
  const thought =
    site === undefined || site === 'garden' ? undefined : THOUGHTS[site][puzzled[site] - 1];
  const steps =
    site === 'wind'
      ? ` ${stepsOf(state.missing)}`
      : site === 'garden'
        ? ` ${state.blossoms === 1 ? 'One bud is' : `${state.blossoms} buds are`} still closed.`
        : '';
  if (thought) return { ...thought, text: thought.text + steps, stays: true, help: true };
  if (state.site) {
    const { title, text } = PUZZLES[state.site];
    const onward = state.site === 'garden' && state.climbed;
    return {
      title,
      text: (onward ? ONWARD : text) + steps,
      stays: true,
      help: riddle,
      goal: state.site === 'garden' ? 'blossom' : undefined,
    };
  }
  if (state.finale) return undefined;
  if (state.walked < 5 && state.seeds === 0) {
    return {
      title: 'Good afternoon',
      text: 'Look around with the mouse and walk with WASD.',
      goal: 'seed',
    };
  }
  if (state.seeds === 0) {
    return {
      title: 'A seed glows ahead',
      text: 'Walk through the golden light to pick it up.',
      goal: 'seed',
    };
  }
  if (state.hearts === 0) {
    return {
      title: 'Plant the seed',
      text: 'Bring it to the white stone flower and press E. The block around it will wake up.',
      goal: state.carried > 0 ? 'heart' : 'seed',
    };
  }
  if (state.carried >= 3) {
    return {
      title: 'Seeds to plant',
      text: `You carry ${state.carried} of them. Green light rises over every stone flower that still sleeps.`,
      goal: 'heart',
    };
  }
  if (state.glided < 3) {
    return {
      title: 'Fly into the city',
      text: 'Jump and press Space again in the air to open the wing. Look down to get faster, then up to climb.',
      goal: 'lift',
    };
  }
  if (state.lifts === 0) {
    return {
      title: 'Up into the sky gardens',
      text: state.liftReady
        ? 'A glass lift is running again. The compass shows the way to it.'
        : 'Wake the block around a skyscraper, then take its glass lift to the top.',
      goal: state.liftReady ? 'lift' : state.carried > 0 ? 'heart' : 'seed',
    };
  }
  // Whoever has found a riddle to like doesn't need to fly first.
  if (state.rings < 3 && state.riddles === 0 && state.sites.size === 0) {
    return {
      title: 'Ride the light rings',
      text: `Jump from the roof and glide through the rings, ${state.rings} of 3 so far. Each one wakes the streets below.`,
      goal: 'ring',
    };
  }
  if (state.crystals >= 2) {
    return {
      title: 'Crystals to spend',
      text: 'Press K and let your skill tree grow: new moves for you, your wing and your bicycle.',
    };
  }
  if (state.riddles === 0 && state.sites.size < 3) {
    return {
      title: 'The light gardens',
      text: 'Three of them wait in the city, blue on the map. Each solved riddle gives you a crystal.',
      goal: 'riddle',
    };
  }
  const left = 5 - state.sites.size;
  if (left > 0) {
    return {
      title: left === 1 ? 'One site still sleeps' : `${left} sites still sleep`,
      text: 'Follow the golden mark or press M for the map. All five together wake the whole city.',
      goal: 'site',
    };
  }
  return undefined;
}
