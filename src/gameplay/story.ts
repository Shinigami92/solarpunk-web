import type { Gear } from './lessons.ts';
import type { GardenId, SiteId } from '../world/plan/layout.ts';

export interface StoryState {
  hearts: number;
  heartTotal: number;
  gear: ReadonlySet<Gear>;
  sites: ReadonlySet<SiteId>;
  /** Solved levels of each light garden. */
  riddles: Partial<Record<GardenId, number>>;
  /** The stones of the old cistern sing again. */
  cistern: boolean;
  /** The player has been in the garden at the end of the tether. */
  elevator: boolean;
  finale: boolean;
}

export interface Letter {
  id: string;
  title: string;
  text: string;
  /** Tells whoever has not found it yet where to look. */
  where: string;
  found(state: StoryState): boolean;
}

const site =
  (id: SiteId) =>
  ({ sites }: StoryState): boolean =>
    sites.has(id);
const garden =
  (id: GardenId) =>
  ({ riddles }: StoryState): boolean =>
    (riddles[id] ?? 0) > 0;

/**
 * Letters that the last gardener left behind. They tell why the city fell asleep, and in any order
 * they make sense, because the player chooses the way.
 */
export const LETTERS: readonly Letter[] = [
  {
    id: 'flower',
    title: 'Under the first flower',
    where: 'Under the first stone flower that you wake',
    text: 'If you can read this, a flower is open again. Good. My name is Juna, and I was the last gardener of this city. Nothing here is broken. It only fell asleep, because nobody was left who looked after it.',
    found: ({ hearts }) => hearts > 0,
  },
  {
    id: 'wing',
    title: 'Next to the wing',
    where: 'In the sky garden where the wing waits',
    text: 'I sewed this wing from the sail of our first airship. My knees no longer like roofs, so it is yours. Falling is allowed here. This city was built by people who fell a lot, and they made the ground kind.',
    found: ({ gear }) => gear.has('glider'),
  },
  {
    id: 'solar',
    title: 'Behind the mirrors',
    where: 'At the solar array',
    text: 'We built machines that needed nobody. That was our mistake. The mirrors turned by themselves for forty years, and in the end no child could say any more why the evenings were bright.',
    found: site('solar'),
  },
  {
    id: 'wind',
    title: 'On the third winch',
    where: 'At the wind turbine',
    text: 'When the turbine stopped, we heard the silence for the first time. Some said: at last. Some packed their things. I closed three rings of sails around it, so that no storm would take it before you came.',
    found: site('wind'),
  },
  {
    id: 'garden',
    title: 'In the great vine',
    where: 'On the roofs, at the end of the great vine',
    text: 'This vine is older than the houses under it. It does not grow towards the light, whatever the books say. It grows towards whoever walks ahead of it.',
    found: site('garden'),
  },
  {
    id: 'water',
    title: 'Under the last sluice',
    where: 'At the water channel',
    text: 'Every quarter wanted the water first. So we closed the sluices until we would agree. We were still talking when the last basin was dry. Three valves, and nobody opened one.',
    found: site('water'),
  },
  {
    id: 'tram',
    title: 'In the signal box',
    where: 'At the tram stop',
    text: 'The last tram took eleven people to the elevator and came back empty. I left its wagons in the wrong order on purpose. An empty tram that rings its bell in front of dark houses is hard to bear.',
    found: site('tram'),
  },
  {
    id: 'mirrors',
    title: 'From the first light garden',
    where: 'In the Garden of Mirrors',
    text: 'The light gardens were our school. Nobody gave lessons here. The children got a lantern, a flower, and as much time as they wanted.',
    found: garden('mirrors'),
  },
  {
    id: 'colours',
    title: 'From the second light garden',
    where: 'In the Garden of Colours',
    text: 'Red and blue argued here for a whole summer about who of them opens the violet flower. It was the best class that I ever had.',
    found: garden('colours'),
  },
  {
    id: 'gates',
    title: 'From the third light garden',
    where: 'In the Garden of Gates',
    text: 'Here the light opens its own way. I always came to this garden when I did not know how to go on. You give a little light to something that is closed, and then you look again.',
    found: garden('gates'),
  },
  {
    id: 'cistern',
    title: 'Inside the golden bud',
    where: 'Far below the water channel',
    text: 'This hall is older than every house above it. They sang here, and each stone held its note until the next voice came. When I was the last one, I could never make them ring together. It takes somebody who turns back for the others.',
    found: ({ cistern }) => cistern,
  },
  {
    id: 'finale',
    title: 'For the evening when the lamps are lit',
    where: 'When all five sites run again',
    text: 'They went up the elevator to plant gardens where there has never been one. I used to think that they had forgotten us. Now I believe that they need a light down here to find the way back. Leave the lamps on.',
    found: ({ finale }) => finale,
  },
  {
    id: 'last',
    title: 'The last letter',
    where: 'When every stone flower blooms',
    text: 'So many flowers. I planted the first one, and I never thought that somebody would wake the last. The city has a gardener again. That is you, in case nobody has told you yet.',
    found: ({ hearts, heartTotal }) => hearts === heartTotal,
  },
  {
    id: 'tether',
    title: 'At the end of the tether',
    where: 'Where the space elevator ends',
    text: 'So you came up. The eleven never forgot us. They watched our dark coast every night. I kept one seed for this bed, but it is not mine to plant. Put it into the ground, and then look down.',
    found: ({ elevator }) => elevator,
  },
];

/** Seconds that a letter stays on the screen, long enough to read it twice. */
export const readingTime = ({ text }: Pick<Letter, 'text'>): number =>
  6 + text.split(' ').length * 0.42;
