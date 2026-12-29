/**
 * The skill tree. It grows from one seed, branches and joins again, and is paid with light crystals.
 * Skills make ways more playful, and nothing in the city needs one of them. All together cost more
 * than anybody can earn, so the player chooses, and may give skills back at any time.
 */
export type SkillId =
  | 'wings'
  | 'gust'
  | 'turns'
  | 'wheels'
  | 'spring'
  | 'strokes'
  | 'bloom'
  | 'sense'
  | 'growth'
  | 'leap'
  | 'whistle'
  | 'dolphin'
  | 'falcon'
  | 'throw'
  | 'friends'
  | 'lilies'
  | 'vine'
  | 'petals'
  | 'eyes'
  | 'catapult';

export type Branch = 'ways' | 'wind' | 'garden';

export interface Skill {
  id: SkillId;
  name: string;
  /** What it does, in one or two short sentences. */
  text: string;
  /** How to use it. Names of actions in braces become keys or buttons. Only new moves have this. */
  use?: string;
  /** Light crystals. */
  cost: number;
  branch: Branch;
  /** One of these is enough to go on from. Without any, the skill grows right out of the seed. */
  after: readonly SkillId[];
}

export const BRANCH_NAMES: Record<Branch, string> = {
  ways: 'Ways',
  wind: 'Wind',
  garden: 'Garden',
};

/** From the seed upwards. Saved games contain the ids, and the first nine keep price and effect. */
export const SKILLS: readonly Skill[] = [
  {
    id: 'wheels',
    name: 'Light wheels',
    text: 'The bicycle gets a third faster.',
    cost: 1,
    branch: 'ways',
    after: [],
  },
  {
    id: 'wings',
    name: 'Long wings',
    text: 'The glider sinks much more slowly.',
    cost: 1,
    branch: 'wind',
    after: [],
  },
  {
    id: 'sense',
    name: 'Far sense',
    text: 'The sense for seeds reaches twice as far.',
    cost: 1,
    branch: 'garden',
    after: [],
  },
  {
    id: 'strokes',
    name: 'Strong strokes',
    text: 'You swim and climb faster.',
    cost: 1,
    branch: 'ways',
    after: ['wheels'],
  },
  {
    id: 'leap',
    name: 'Wheel leap',
    text: 'The bicycle jumps as high as a house. In the air, the wing opens as always.',
    use: 'On the bicycle, hold {jump} to wind up and let go to leap.',
    cost: 2,
    branch: 'ways',
    after: ['wheels', 'wings'],
  },
  {
    id: 'turns',
    name: 'Tight turns',
    text: 'The glider turns faster.',
    cost: 1,
    branch: 'wind',
    after: ['wings'],
  },
  {
    id: 'growth',
    name: 'Quick seeds',
    text: 'A seed grows from fewer sun drops.',
    cost: 1,
    branch: 'garden',
    after: ['sense'],
  },
  {
    id: 'whistle',
    name: 'Drone whistle',
    text: 'A messenger drone comes flying and leads you to a hidden seed, wherever you are.',
    use: 'Press {sense} to whistle for it.',
    cost: 2,
    branch: 'garden',
    after: ['sense'],
  },
  {
    id: 'dolphin',
    name: 'Dolphin leap',
    text: 'You shoot through the water, and out of it, high enough to open the wing.',
    use: 'Dive, hold {run} and swim up steeply.',
    cost: 2,
    branch: 'ways',
    after: ['strokes'],
  },
  {
    id: 'spring',
    name: 'Spring step',
    text: 'You jump a good deal higher.',
    cost: 2,
    branch: 'ways',
    after: ['strokes', 'leap'],
  },
  {
    id: 'gust',
    name: 'Strong gust',
    text: 'Awake ground lifts the glider much higher when it opens.',
    cost: 2,
    branch: 'wind',
    after: ['turns', 'leap'],
  },
  {
    id: 'falcon',
    name: 'Falcon dive',
    text: 'The wing folds and you fall like a falcon. Pull up, and the speed carries you back into the sky.',
    use: 'In the air, hold {run} to dive. Let go and look up.',
    cost: 2,
    branch: 'wind',
    after: ['turns'],
  },
  {
    id: 'throw',
    name: 'Seed throw',
    text: 'You plant from far away, even in the middle of a flight.',
    use: 'Look at a sleeping stone flower and press {use}.',
    cost: 2,
    branch: 'garden',
    after: ['growth', 'turns'],
  },
  {
    id: 'bloom',
    name: 'Wide bloom',
    text: 'Every stone flower wakes a larger area.',
    cost: 2,
    branch: 'garden',
    after: ['growth', 'whistle'],
  },
  {
    id: 'friends',
    name: 'Good neighbour',
    text: 'People thank you for a greeting. All sun drops around fly to you.',
    use: 'Walk up to somebody and press {use}.',
    cost: 2,
    branch: 'garden',
    after: ['whistle'],
  },
  {
    id: 'lilies',
    name: 'Lily steps',
    text: 'Lily pads open below your feet. River, canals and sea carry you while you run.',
    use: 'Hold {run} and run or ride out onto the water. While you swim, hold {run} and press {jump}.',
    cost: 4,
    branch: 'ways',
    after: ['dolphin', 'spring'],
  },
  {
    id: 'vine',
    name: 'Vine rope',
    text: 'A vine shoots up to the edge of a roof or a terrace and pulls you there.',
    use: 'Look at an edge above you and press {reach}. With {jump} you let go on the way.',
    cost: 4,
    branch: 'wind',
    after: ['spring', 'gust'],
  },
  {
    id: 'petals',
    name: 'Petal wind',
    text: 'A whirl of petals lifts you in the middle of a flight. Every ring of light gives you a new one.',
    use: 'Press {use} in the air, once in each flight.',
    cost: 4,
    branch: 'wind',
    after: ['gust', 'falcon'],
  },
  {
    id: 'eyes',
    name: "Bird's eyes",
    text: 'From the air you see every seed shine, even through roofs.',
    use: 'Open the wing and look down.',
    cost: 2,
    branch: 'garden',
    after: ['falcon', 'throw'],
  },
  {
    id: 'catapult',
    name: 'Flower catapult',
    text: 'Every stone flower that blooms can throw you high into the sky.',
    use: 'Stand at a blooming stone flower and press {use}. Then {jump} opens the wing.',
    cost: 4,
    branch: 'garden',
    after: ['throw', 'bloom'],
  },
];

const BY_ID = new Map<unknown, Skill>(SKILLS.map((skill) => [skill.id, skill]));

export const isSkill = (id: unknown): id is SkillId => BY_ID.has(id);

export const skillOf = (id: SkillId): Skill => BY_ID.get(id)!;

export const costOf = (skills: Iterable<SkillId>): number =>
  [...skills].reduce((sum, id) => sum + skillOf(id).cost, 0);

/** Whether the tree has grown up to this skill. */
const reached = (id: SkillId, taken: ReadonlySet<SkillId>): boolean => {
  const { after } = skillOf(id);
  return after.length === 0 || after.some((before) => taken.has(before));
};

export type Offer = 'taken' | 'free' | 'costly' | 'locked';

/** Whether a skill can be taken now, or what is missing. */
export function offer(id: SkillId, taken: ReadonlySet<SkillId>, crystals: number): Offer {
  if (taken.has(id)) return 'taken';
  if (!reached(id, taken)) return 'locked';
  return skillOf(id).cost <= crystals ? 'free' : 'costly';
}

/** Whether any skill can be taken now. */
export const canLearn = (taken: ReadonlySet<SkillId>, crystals: number): boolean =>
  crystals > 0 && SKILLS.some(({ id }) => offer(id, taken, crystals) === 'free');

/**
 * The skills of a list that hang together with the seed and can be paid. The order doesn't matter,
 * because branches that were cut and grown again may stand in any order.
 */
export function grow(wanted: Iterable<SkillId>, crystals: number): Set<SkillId> {
  const taken = new Set<SkillId>();
  const waiting = new Set(wanted);
  let left = crystals;
  for (let found = true; found;) {
    found = false;
    for (const id of waiting) {
      if (offer(id, taken, left) !== 'free') continue;
      taken.add(id);
      waiting.delete(id);
      left -= skillOf(id).cost;
      found = true;
    }
  }
  return taken;
}

/** Skills that would lose their hold and go together with this one, from it upwards. */
export function cutWith(id: SkillId, taken: ReadonlySet<SkillId>): SkillId[] {
  if (!taken.has(id)) return [];
  const rest = grow(
    [...taken].filter((other) => other !== id),
    Infinity,
  );
  return SKILLS.filter((skill) => taken.has(skill.id) && !rest.has(skill.id)).map(
    (skill) => skill.id,
  );
}

/** Skills on the shortest way from the learned ones up to this one, itself included. */
export function wayTo(id: SkillId, taken: ReadonlySet<SkillId>): SkillId[] {
  if (taken.has(id)) return [];
  const { after } = skillOf(id);
  if (reached(id, taken)) return [id];
  const ways = after.map((before) => wayTo(before, taken));
  return [...ways.reduce((a, b) => (costOf(b) < costOf(a) ? b : a)), id];
}
