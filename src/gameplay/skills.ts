/**
 * Small gifts that the player chooses for light crystals. They make ways quicker and more playful,
 * and nothing in the city needs one of them.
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
  | 'growth';

export interface Skill {
  id: SkillId;
  name: string;
  text: string;
  /** Light crystals. */
  cost: number;
}

export interface Branch {
  name: string;
  /** Each skill needs the one before it. */
  skills: readonly Skill[];
}

export const BRANCHES: readonly Branch[] = [
  {
    name: 'Wind',
    skills: [
      { id: 'wings', name: 'Long wings', text: 'The glider sinks much more slowly.', cost: 1 },
      { id: 'turns', name: 'Tight turns', text: 'The glider turns faster.', cost: 1 },
      { id: 'gust', name: 'Strong gust', text: 'Awake ground lifts you much higher.', cost: 2 },
    ],
  },
  {
    name: 'Ways',
    skills: [
      { id: 'wheels', name: 'Light wheels', text: 'The bicycle gets a third faster.', cost: 1 },
      { id: 'strokes', name: 'Strong strokes', text: 'You swim and climb faster.', cost: 1 },
      { id: 'spring', name: 'Spring step', text: 'You jump a good deal higher.', cost: 2 },
    ],
  },
  {
    name: 'Garden',
    skills: [
      { id: 'sense', name: 'Far sense', text: 'The sense reaches twice as far.', cost: 1 },
      { id: 'growth', name: 'Quick seeds', text: 'A seed grows from fewer sun drops.', cost: 1 },
      { id: 'bloom', name: 'Wide bloom', text: 'Every flower wakes a larger area.', cost: 2 },
    ],
  },
];

const SKILLS = BRANCHES.flatMap(({ skills }) => skills);

export const isSkill = (id: unknown): id is SkillId => SKILLS.some((skill) => skill.id === id);

export const costOf = (skills: Iterable<SkillId>): number =>
  [...skills].reduce((sum, id) => sum + SKILLS.find((skill) => skill.id === id)!.cost, 0);

/** Whether a skill can be taken now, or what is missing. */
export function offer(
  id: SkillId,
  taken: ReadonlySet<SkillId>,
  crystals: number,
): 'taken' | 'free' | 'costly' | 'locked' {
  if (taken.has(id)) return 'taken';
  const { skills } = BRANCHES.find((branch) => branch.skills.some((skill) => skill.id === id))!;
  const at = skills.findIndex((skill) => skill.id === id);
  if (at > 0 && !taken.has(skills[at - 1]!.id)) return 'locked';
  return skills[at]!.cost <= crystals ? 'free' : 'costly';
}
