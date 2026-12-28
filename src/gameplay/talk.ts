import type { DistrictId } from '../world/plan/layout.ts';
import { hash } from '../world/random.ts';
import type { Hint } from './director.ts';

export interface TalkState {
  /** Nearest goals, as in the compass. */
  hints: readonly Pick<Hint, 'kind' | 'x' | 'z' | 'distance'>[];
  /** Position of the player. */
  x: number;
  z: number;
  /** How awake the place is, 0 to 1. */
  bloom: number;
  carried: number;
  /** Seconds in the air so far. */
  glided: number;
  updrafts: boolean;
  finale: boolean;
  /** Quarter in which the two stand. */
  quarter?: DistrictId;
  /** The resident sells something on a market. */
  sells?: boolean;
}

const WINDS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
];

/** Name of the direction from one place to another. North is -z, as in the compass. */
export function directionName(dx: number, dz: number): string {
  const share = Math.atan2(dx, -dz) / (Math.PI / 4);
  return WINDS[(Math.round(share) + 8) % 8]!;
}

const ASLEEP = [
  'It has been so quiet here since the city fell asleep.',
  'I still remember how the vines used to bloom on these walls.',
  'They say one seed is enough to wake a whole block.',
  'Juna was our last gardener. There must be letters all over the city.',
];
const AWAKE = [
  'Listen, the water runs again! Thank you.',
  'I had forgotten how many colours this street has.',
  'My neighbours are all outside today. It must be the flowers.',
  'What a day. I think I will stay out until the lamps light up.',
];
const TIPS = [
  'Do you have a camera? Press P. I would love a postcard with ducks on it.',
  'You can swim in the canals. Just climb up the wall when you have had enough.',
  'On the map you can travel to every flower that you woke.',
  'The signposts are right again. Somebody must have turned them.',
  'The airships land at the Sky Port, north of the towers. Take the lift at its foot. A ship comes about every minute.',
  'If you want to see everything, take the whale from the Sky Port. The pilot knows every corner.',
  'A bicycle is the best way along the avenues. Press B, there is always one nearby.',
  'Take a deep breath and look down while you swim. The bed of the river is full of light.',
  'In the south the city ends in sand. Children have built a small city there, with towers and all.',
];
/** What people tell about the place where they live. */
const HOMES: Record<DistrictId, readonly string[]> = {
  centre: [
    'From the sky garden of my tower I see the elevator far out in the sea. It goes up to the stars, they say.',
    'We grow our salad on the fourth floor. The lift smells of basil every morning.',
  ],
  canals: [
    'My grandfather painted half of the house fronts here. The other half was painted by his sister.',
    'At night one can hear stones singing, deep under the water channel. Nobody believes me.',
  ],
  terraces: [
    'The oranges in this street belong to everybody. Take the ones that the sun has reached.',
    'Up here every house has its own spring. In a good year, all of them meet at the river.',
  ],
  market: [
    'What breaks in this city is repaired in this quarter. I have had my kettle for forty years.',
    'My workshop has no lock. Whoever needs a tool brings it back in the evening.',
  ],
  energy: [
    'On this hill the wind never really stops. You get used to leaning a little.',
    'We used to send light to the whole city from here. The cables are still good.',
  ],
  wetlands: [
    'The reeds clean our water, and the frogs tell us when it is ready.',
    'Walk slowly here. The herons were in this place long before the houses.',
  ],
};
const TRADE = [
  'Try one! Everything on this table grew within an hour of here.',
  'Nobody pays on this market. You bring something when you have too much of it.',
  'I trade two of these for a good story. Do you have one?',
  'My neighbour has the better bread, but do not tell anybody that I said so.',
];

const PLACES: Partial<Record<Hint['kind'], string>> = {
  lift: 'The glass lift of a skyscraper runs again. Have you seen the city from up there?',
  solar: 'Somebody should look after the mirrors of the solar array.',
  wind: 'Three rings of sails keep the wind away from the old turbine. My grandmother knew how to turn them.',
  garden: 'The great vine on the roofs waits for somebody to lead it.',
  water: 'All the water of the channel stands in one basin. Nobody remembers how to share it.',
  riddle:
    'In the light gardens you have to bring light to every flower. My head still hurts from the last one.',
  tram: 'The little train at the tram stop fell to pieces. Somebody has to put its wagons in the right order.',
};

/**
 * What a resident says. `seed` belongs to the person and `count` to how often the player has asked,
 * so that everybody has something else to tell.
 */
export function answer(state: TalkState, seed: number, count: number): string {
  const lines: string[] = [];
  const where = ({ x, z, distance }: TalkState['hints'][number]): string =>
    `about ${Math.max(10, Math.round(distance / 10) * 10)} m to the ${directionName(x - state.x, z - state.z)}`;
  for (const hint of state.hints) {
    if (hint.kind === 'seed' && hint.distance < 400) {
      lines.push(`I saw a golden glow, ${where(hint)}.`);
    } else if (hint.kind === 'heart' && state.carried > 0) {
      lines.push(`You carry a seed! A stone flower still sleeps ${where(hint)}.`);
    } else if (PLACES[hint.kind]) lines.push(`${PLACES[hint.kind]} It is ${where(hint)}.`);
  }
  // People alternate between a hint and something of their own.
  const own = [
    ...(state.quarter ? HOMES[state.quarter] : []),
    ...(state.bloom > 0.4 ? AWAKE : ASLEEP),
    ...TIPS,
  ];
  if (state.finale) own.push('The whole city is awake. I still can not believe it.');
  if (state.updrafts) own.push('Birds circle over the flowers all day. The air carries them up.');
  else if (state.glided < 20) own.push('With a wing like yours I would start from a roof.');
  const turn = hash(Math.floor(seed * 1e6), 41) + count;
  // Who sells something talks about that first.
  if (state.sells && turn % 2 === 1) return TRADE[Math.floor(turn / 2) % TRADE.length]!;
  const list = turn % 2 === 0 && lines.length > 0 ? lines : own;
  return list[Math.floor(turn / 2) % list.length]!;
}
