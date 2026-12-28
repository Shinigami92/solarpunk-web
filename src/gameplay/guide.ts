import type { SiteId } from '../world/plan/layout.ts';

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
  /** True once the player has turned the mirrors for a while without success. */
  puzzled: boolean;
  /** Light crystals that were earned, and those that can be spent. */
  riddles: number;
  crystals: number;
  /** Whether a skyscraper stands in an awake block. */
  liftReady: boolean;
}

export interface Objective {
  title: string;
  text: string;
}

const PUZZLES: Record<SiteId, Objective> = {
  solar: {
    title: 'Solar array',
    text: 'Turn the mirrors until the light runs from one to the next and reaches the tower. Each one also turns the mirror before it.',
  },
  wind: {
    title: 'Wind turbine',
    text: 'Release the three clamps, then turn the head until the arrow on the ground meets the golden wind line.',
  },
  garden: {
    title: 'Rooftop garden',
    text: 'Climb the stairs of the great vine and lead it across the roofs, from blossom to blossom.',
  },
  water: {
    title: 'Water channel',
    text: 'Set the four sluices so that water reaches every basin.',
  },
  tram: {
    title: 'Tram stop',
    text: 'Throw the switches until the line to the city is connected.',
  },
};

const MIRROR_HELP: Objective = {
  title: 'Think backwards',
  text: 'Whoever follows the light undoes their own work. Set the mirror next to the tower first, and go back from there.',
};

/** The next thing worth doing. It suggests and never forces. */
export function objective(state: GuideState): Objective | undefined {
  if (state.site === 'solar' && state.puzzled) return MIRROR_HELP;
  if (state.site) return PUZZLES[state.site];
  if (state.finale) return undefined;
  if (state.walked < 5 && state.seeds === 0) {
    return { title: 'Good afternoon', text: 'Look around with the mouse and walk with WASD.' };
  }
  if (state.seeds === 0) {
    return { title: 'A seed glows ahead', text: 'Walk through the golden light to pick it up.' };
  }
  if (state.hearts === 0) {
    return {
      title: 'Plant the seed',
      text: 'Bring it to the white stone flower and press E. The block around it will wake up.',
    };
  }
  if (state.carried >= 3) {
    return {
      title: 'Seeds to plant',
      text: `You carry ${state.carried} of them. Green light rises over every stone flower that still sleeps.`,
    };
  }
  if (state.glided < 3) {
    return {
      title: 'Fly into the city',
      text: 'Jump and press Space again in the air to open the wing. Look down to get faster, then up to climb.',
    };
  }
  if (state.lifts === 0) {
    return {
      title: 'Up into the sky gardens',
      text: state.liftReady
        ? 'A glass lift is running again. The compass shows the way to it.'
        : 'Wake the block around a skyscraper, then take its glass lift to the top.',
    };
  }
  if (state.rings < 3) {
    return {
      title: 'Ride the light rings',
      text: 'Jump from the roof and glide through the rings. Each one wakes the streets below.',
    };
  }
  if (state.crystals >= 2) {
    return {
      title: 'Crystals to spend',
      text: 'Open the pause menu and choose what your wing, your bicycle or your garden learns.',
    };
  }
  if (state.riddles === 0) {
    return {
      title: 'Riddles of light',
      text: 'Three light gardens wait in the city, blue on the map. Each solved riddle gives you a crystal.',
    };
  }
  const left = 5 - state.sites.size;
  if (left > 0) {
    return {
      title: left === 1 ? 'One site still sleeps' : `${left} sites still sleep`,
      text: 'Follow the compass or press M for the map. All five together wake the whole city.',
    };
  }
  return undefined;
}
