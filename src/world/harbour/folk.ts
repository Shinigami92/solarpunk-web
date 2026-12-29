import type { Look } from '../life/actors.ts';
import { createLook, FACE, type Role } from '../life/people.ts';
import type { ClipName } from '../life/poses.ts';
import { Random } from '../random.ts';
import { DECK, ISLAND, SKY } from './layout.ts';

export interface Seat {
  place: 'island' | 'sky';
  x: number;
  z: number;
  /** Direction of view, as a yaw of the player. */
  turn: number;
}

export interface Person {
  place: 'island' | 'sky';
  name: string;
  x: number;
  y: number;
  z: number;
  /** Direction of view, 0 is +z and grows towards +x. */
  yaw: number;
  clip: ClipName;
  look: Look;
  lines?: readonly string[];
  /** What they say once the last seed is in the ground. */
  after?: readonly string[];
}

/** Yaw of somebody at one place who looks to another. */
const towards = (x: number, z: number, tx: number, tz: number): number =>
  Math.atan2(tx - x, tz - z);

/** The first look from a row of random ones that fits. */
function look(seed: number, role: Role, fits: (one: Look) => boolean = () => true): Look {
  const rng = new Random(seed);
  for (let i = 0; i < 400; i++) {
    const one = createLook(rng, role);
    if (fits(one)) return one;
  }
  return createLook(rng, role);
}

const child = (one: Look): boolean => one.face >= FACE.child;
const grown = (one: Look): boolean => one.face < FACE.child;
const { stageHigh, gardenHigh } = ISLAND;

/** Juna came up here with the last climber. */
export const JUNA = {
  x: SKY.bench.x + Math.cos(SKY.bench.turn) * 0.46,
  z: SKY.bench.z - Math.sin(SKY.bench.turn) * 0.46,
} as const;

export const FOLK: readonly Person[] = [
  {
    place: 'island',
    name: 'Harbour master',
    x: -88.5,
    y: DECK,
    z: 7.6,
    yaw: towards(-88.5, 7.6, -98, 2),
    clip: 'wave',
    look: look(11, 'stand', grown),
    lines: [
      'Eleven people left from here, long ago. You are the first one who comes after them.',
      'We kept one light on, in case somebody would look this way. It was a very small light.',
      'The climber is in the middle. Hold on to the railing where the clouds begin.',
    ],
    after: ['The whole coast is lit tonight. I had forgotten how long it is.'],
  },
  {
    place: 'island',
    name: 'Gardener of the island',
    x: 34.5,
    y: gardenHigh,
    z: 47.2,
    yaw: 2.2,
    clip: 'tend',
    look: look(23, 'tend'),
    lines: [
      'Salt is hard on lettuce. So we asked it politely, for about ten years.',
      'What grows here goes up with the climbers. They pay with seeds that nobody down here knows.',
    ],
  },
  {
    place: 'island',
    name: 'Engineer',
    x: 6.6,
    y: stageHigh,
    z: -4.4,
    yaw: towards(6.6, -4.4, 0, -8),
    clip: 'look',
    look: look(37, 'stand', grown),
    lines: [
      'The tether is thinner than your bicycle at its ends. It carries, because it hangs from above.',
      'People ask what holds it up. The turning of the earth does. We only hold on.',
    ],
  },
  {
    place: 'island',
    name: 'Somebody with time',
    x: 26.8,
    y: DECK,
    z: -86.2,
    yaw: Math.PI,
    clip: 'look',
    look: look(41, 'stand', grown),
    lines: [
      'From here the city fits behind my thumb. Everybody I know, behind one thumb.',
      'In the evening I count the windows. Yesterday I had to give up.',
    ],
  },
  {
    place: 'island',
    name: '',
    x: -8.4,
    y: gardenHigh,
    z: -25.2,
    yaw: 0.9,
    clip: 'talk',
    look: look(53, 'talk', grown),
  },
  {
    place: 'island',
    name: '',
    x: -7.3,
    y: gardenHigh,
    z: -24.4,
    yaw: -2.2,
    clip: 'listen',
    look: look(59, 'talk', grown),
  },
  {
    place: 'island',
    name: '',
    x: 28.1,
    y: DECK,
    z: -85.4,
    yaw: Math.PI,
    clip: 'look',
    look: look(61, 'walk', child),
  },
  {
    place: 'island',
    name: '',
    x: 46.2,
    y: gardenHigh,
    z: 21.4,
    yaw: 0.4,
    clip: 'tend',
    look: look(67, 'tend'),
  },
  {
    place: 'island',
    name: '',
    x: -84,
    y: DECK,
    z: -13.4,
    yaw: 1.2,
    clip: 'talk',
    look: look(71, 'talk', grown),
  },
  {
    place: 'island',
    name: '',
    x: -82.9,
    y: DECK,
    z: -12.8,
    yaw: -2,
    clip: 'listen',
    look: look(73, 'talk', grown),
  },
  {
    place: 'island',
    name: '',
    x: 61,
    y: DECK,
    z: 62,
    yaw: 0.8,
    clip: 'idle',
    look: look(79, 'stand', grown),
  },
  {
    place: 'sky',
    name: 'Juna',
    x: JUNA.x,
    y: 0,
    z: JUNA.z,
    yaw: SKY.bench.turn + Math.PI,
    clip: 'sit',
    look: look(97, 'sit', ({ face }) => face >= FACE.oldWoman && face < FACE.oldMan),
    lines: [
      'You left the lamps on. I could see it from here.',
      'I kept the last seed for somebody who turns back for others. It lies in front of us.',
    ],
    after: [
      'Look at them. They only waited for somebody to begin.',
      'I will stay a little longer. The city has you now.',
      'Go home before the bread is cold. And come again.',
    ],
  },
  {
    place: 'sky',
    name: 'One of the eleven',
    x: 7.4,
    y: 0,
    z: 25.6,
    yaw: -0.4,
    clip: 'tend',
    look: look(101, 'tend'),
    lines: [
      'Every evening we looked for your lights. When they went out, we thought that you had left.',
      'Nothing grew here at first. Then somebody sang to the beans. We don’t talk about who it was.',
    ],
    after: ['So many lights. We will have to write a lot of letters.'],
  },
  {
    place: 'sky',
    name: 'Born up here',
    x: 26.9,
    y: 0,
    z: -13.2,
    yaw: towards(26.9, -13.2, 40, -18),
    clip: 'look',
    look: look(103, 'walk', child),
    lines: [
      'Is it true that your sky is blue, and that it falls down as water?',
      'I have never seen the sea from below. I mean, from next to it.',
    ],
  },
];

const benches: [number, number][] = [
  [-0.62, 88.2],
  [-1.2, 88.2],
  [-1.94, 88.2],
  [-2.52, 88.2],
  [2.4, 88.2],
  [0.72, 88.2],
];

/** Benches on which the player can rest. Those on the quay look out to the sea. */
export const BENCHES: readonly (Seat & { y: number })[] = [
  ...benches.map(([a, r]) => ({
    place: 'island' as const,
    x: Math.cos(a) * r,
    y: DECK,
    z: Math.sin(a) * r,
    turn: Math.atan2(-Math.cos(a), -Math.sin(a)),
  })),
  { place: 'sky' as const, x: SKY.bench.x, y: 0, z: SKY.bench.z, turn: SKY.bench.turn },
  ...[0.95, 2.35, -0.55].map((a) => ({
    place: 'sky' as const,
    x: Math.cos(a) * 32.9,
    y: 0,
    z: Math.sin(a) * 32.9,
    turn: Math.atan2(-Math.cos(a), -Math.sin(a)),
  })),
];

/** A bench has room for two. Next to Juna one place is free. */
export const SEATS: readonly Seat[] = BENCHES.map(({ place, x, z, turn }) => {
  const juna = place === 'sky' && x === SKY.bench.x;
  const side = juna ? 0.5 : 0;
  return { place, x: x - Math.cos(turn) * side, z: z + Math.sin(turn) * side, turn };
});
