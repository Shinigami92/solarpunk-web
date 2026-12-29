/** Pictures that people in the city would like to have. Photo mode recognises them by itself. */
export type MotifId =
  | 'elevator'
  | 'whale'
  | 'drone'
  | 'ducks'
  | 'butterfly'
  | 'bridge'
  | 'ring'
  | 'tram'
  | 'lotus'
  | 'turbine'
  | 'city'
  | 'evening'
  | 'fish'
  | 'sand'
  | 'hall'
  | 'rainbow';

export interface Motif {
  id: MotifId;
  title: string;
  /** Tells where to look, as long as the card is empty. */
  hint: string;
  /** Written on the back of the finished card. */
  text: string;
  /** Size of the thing in metres, and the share of the picture's height that it has to fill. */
  size: number;
  share: number;
  /** Earliest time of day, on the scale of the light. */
  dusk?: number;
  /** How far in front of its middle a wall may be, for things that have a solid body themselves. */
  body?: number;
  /** Lowest and highest place of the camera, measured from the sea. */
  above?: number;
  below?: number;
}

export const MOTIFS: readonly Motif[] = [
  {
    id: 'elevator',
    title: 'The way to the stars',
    hint: 'A thread between the sea and the sky, far in the south',
    text: 'On clear days you can see the cabins climb. Grandmother always waves.',
    size: 900,
    share: 0.1,
  },
  {
    id: 'whale',
    title: 'A whale in the sky',
    hint: 'The airships land at the Sky Port, north of the towers',
    text: 'They are slow, and that is the best thing about them.',
    size: 40,
    share: 0.24,
    body: 6,
  },
  {
    id: 'drone',
    title: 'The messenger',
    hint: 'Small drones wait at street corners and nod when you come close',
    text: 'It brought me a tomato once. Nobody knows from whom.',
    size: 0.9,
    share: 0.14,
  },
  {
    id: 'ducks',
    title: 'The duck family',
    hint: 'They swim on the canals and on the river, the young ones behind',
    text: 'Four of them in spring, and all four are still here.',
    size: 0.5,
    share: 0.05,
  },
  {
    id: 'butterfly',
    title: 'Somebody with wings',
    hint: 'They only visit flowers that are awake. Go very close',
    text: 'It held still for exactly one picture.',
    size: 0.16,
    share: 0.045,
  },
  {
    id: 'bridge',
    title: 'Half a moon',
    hint: 'One bridge on the canals is steep and round, and the water makes it a circle',
    text: 'My favourite way home, even if it is longer.',
    size: 11,
    share: 0.28,
  },
  {
    id: 'ring',
    title: 'Hoops for birds',
    hint: 'Rings of light hang in the air between the towers',
    text: 'The birds were first. We only learned it from them.',
    size: 9,
    share: 0.16,
  },
  {
    id: 'tram',
    title: 'On time',
    hint: 'A tram that drives, not one that sleeps',
    text: 'Two minutes late, but nobody minded.',
    size: 10,
    share: 0.24,
  },
  {
    id: 'lotus',
    title: 'The lotus is open',
    hint: 'The tower of the solar array, once its light runs again',
    text: 'It was closed for so long that some thought it was made of stone.',
    size: 14,
    share: 0.24,
  },
  {
    id: 'turbine',
    title: 'The wind is back',
    hint: 'The great wind turbine, once it turns again',
    text: 'You hear it before you see it, like an old friend.',
    size: 42,
    share: 0.3,
  },
  {
    id: 'city',
    title: 'All of us in one picture',
    hint: 'The great tower in the middle, seen from very high up',
    text: 'I found our roof. It is the one with the laundry.',
    size: 150,
    share: 0.2,
    above: 105,
  },
  {
    id: 'evening',
    title: 'When the lamps are lit',
    hint: 'The towers in the evening, from the ground',
    text: 'All this light, and all of it from yesterday’s sun.',
    size: 190,
    share: 0.24,
    dusk: 0.75,
  },
  {
    id: 'fish',
    title: 'The other city',
    hint: 'Schools of fish in the river, for those who dive',
    text: 'They have streets down there, too. They just never wrote it down.',
    size: 0.4,
    share: 0.055,
    below: -0.1,
  },
  {
    id: 'sand',
    title: 'Built in one afternoon',
    hint: 'A small city of sand on the beach in the south',
    text: 'The architects are six and eight years old. The towers are true to scale.',
    size: 2.4,
    share: 0.24,
  },
  {
    id: 'hall',
    title: 'Older than all of us',
    hint: 'A lift next to the water channel goes down, once the water runs',
    text: 'Hold it to your ear. I am sure you can hear them sing.',
    size: 12,
    share: 0.3,
    below: -20,
  },
  {
    id: 'rainbow',
    title: 'After the shower',
    hint: 'When the sun comes back after a summer rain, turn your back to it',
    text: 'We ran outside, all of us, and nobody took an umbrella.',
    size: 300,
    share: 0.12,
  },
];

export interface Place {
  x: number;
  y: number;
  z: number;
}

/** What the camera sees: its place, direction, the angle of its height and the shape of the picture. */
export interface Shot extends Place {
  yaw: number;
  pitch: number;
  fov: number;
  aspect: number;
  dusk: number;
}

/** Subjects may touch the border of the picture, but not stand outside of it. */
const BORDER = 0.86;

/** Share of the picture's height that something fills, or 0 if it is not in the picture. */
export function shareOf(shot: Shot, place: Place, size: number): number {
  const dx = place.x - shot.x;
  const dy = place.y - shot.y;
  const dz = place.z - shot.z;
  const [sy, cy] = [Math.sin(shot.yaw), Math.cos(shot.yaw)];
  const [sp, cp] = [Math.sin(shot.pitch), Math.cos(shot.pitch)];
  const level = -dx * sy - dz * cy;
  const depth = level * cp + dy * sp;
  if (depth < 0.15) return 0;
  const half = Math.tan(shot.fov / 2) * depth;
  const x = (dx * cy - dz * sy) / (half * shot.aspect);
  const y = (dy * cp - level * sp) / half;
  if (Math.abs(x) > BORDER || Math.abs(y) > BORDER) return 0;
  return size / (2 * half);
}

/** Where things are right now. Motifs that can't be seen at the moment have no places. */
export type Subjects = Record<MotifId, () => Iterable<Place>>;

/** Distance to the first wall between the camera and a place, or null if the view is free. */
export type Look = (from: Place, to: Place, distance: number) => number | null;

/** The best motif in the picture. Cards that are still missing come first. */
export function motifIn(
  shot: Shot,
  subjects: Subjects,
  taken: ReadonlySet<string>,
  look: Look,
): Motif | undefined {
  let best: Motif | undefined;
  for (const motif of MOTIFS) {
    const { id, size, share, dusk = 0, above = -Infinity, below = Infinity } = motif;
    const { body = size * 0.6 } = motif;
    if (best && taken.has(id)) continue;
    if (shot.dusk < dusk || shot.y < above || shot.y > below) continue;
    for (const place of subjects[id]()) {
      if (shareOf(shot, place, size) < share) continue;
      const distance = Math.hypot(place.x - shot.x, place.y - shot.y, place.z - shot.z);
      const wall = look(shot, place, distance);
      if (wall !== null && wall < distance - body - 0.5) continue;
      if (!taken.has(id)) return motif;
      best = motif;
      break;
    }
  }
  return best;
}

export const isMotif = (value: unknown): value is MotifId => MOTIFS.some(({ id }) => id === value);
