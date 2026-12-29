import { clamp, lerp, smoothstep } from '../random.ts';

/**
 * Numbers of the way to the space elevator, for the models, the rules and the tests. The harbour
 * and the garden in the sky have frames of their own: x to the east, z to the south, and the tether
 * runs through the middle.
 */

/** Foot of the tether, far out at sea in front of the southern beach. */
export const ELEVATOR = { x: 330, z: 4300 } as const;

/** The sea line runs straight to the south and passes the island on its western side. */
export const LINE = {
  x: 226,
  /** The rails lie this high above the sea. */
  y: 1.35,
  from: 1016,
  to: 4334,
} as const;
/** Height of the platforms, level with the floor of the tram. */
export const DECK = LINE.y + 0.34;
/** Where the tram stops, counted from the ends of its track. */
export const STOP = 34;

/** The boardwalk leads from the sand to the platform of the pier. All places are in the world. */
export const PIER = {
  /** Middle of the platform. */
  x: LINE.x - 5.36,
  z: LINE.from + STOP,
  /** Half of the width of the boardwalk, and where it begins on the sand. */
  half: 1.9,
  start: 984,
  /** Back and end of the wide deck around the platform. */
  back: 212.5,
  end: LINE.from + STOP + 21,
} as const;

/** Height of the boardwalk: it rises softly from the sand to the platform. */
export const boardwalkAt = (z: number): number =>
  lerp(0.86, DECK, smoothstep(PIER.start + 1, PIER.start + 34, z));

/** Lanterns of the pier. `way` is the side to which their heads hang, over the boards. */
export const PIER_LAMPS = Array.from({ length: 8 }, (_, i) => {
  const front = PIER.z - 21;
  if (i > 5)
    return { x: PIER.back + 0.4, y: DECK, z: i > 6 ? PIER.end - 2.4 : front + 2.4, way: 1 };
  const z = lerp(PIER.start + 12, front - 2, i / 5);
  const way = i % 2 ? -1 : 1;
  return { x: PIER.x - way * (PIER.half + 0.1), y: boardwalkAt(z), z, way };
});

/** Radii and heights of the island. */
export const ISLAND = {
  /** Outer edge of the quay. */
  quay: 96,
  /** The garden begins behind a low wall. */
  garden: 72,
  gardenHigh: 3.5,
  /** Inner edge of the garden and the ring canal behind it. */
  canal: 37,
  plaza: 28.5,
  canalWater: 2.95,
  /** The stage in the middle, three steps higher. */
  stage: 13.4,
  stageHigh: 4.4,
  /** Half of the width of the four ways, and of their bridges over the canal. */
  way: 5,
  bridge: 3.4,
} as const;

/** The straight platform at the western side, where the tram stops. */
export const BERTH = {
  /** Middle of the edge at the tram. */
  x: LINE.x + 2.15 + 1.32 - ELEVATOR.x,
  z: LINE.to - STOP - ELEVATOR.z,
  half: 22,
} as const;

/** The climber stands north of the tether, so that nothing hides the city from it. */
export const CLIMBER = { x: 0, z: -8.6, radius: 3.5 } as const;
/** Free floor of the climber, and the opening of its door, which looks to the north. */
export const CABIN = { room: 2.95, door: 1.05 } as const;
/** The tether with its rails. Nobody gets closer. */
export const MAST = 3.1;

/** The tower: distance of its ribs to the middle, and their height, from the sea to the top. */
export const RIB: readonly (readonly [r: number, y: number])[] = [
  [356, -20],
  [324, 3],
  [282, 27],
  [218, 58],
  [150, 101],
  [100, 166],
  [64, 266],
  [40, 400],
  [27, 560],
  [19.5, 760],
];
export const RIBS = 12;
/** The first rib stands to the side, so that the way to the city stays open. */
export const RIB_TURN = Math.PI / RIBS;
export const TOP = RIB.at(-1)![1];

/** Distance of the ribs to the middle at a height. */
export function ribAt(y: number): number {
  const i = clamp(
    RIB.findIndex(([, high]) => high >= y),
    1,
    RIB.length - 1,
  );
  const [r0, y0] = RIB[i - 1]!;
  const [r1, y1] = RIB[i]!;
  return lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1));
}

/** Floors with rooms and greenhouses between the ribs. The rest of the tower is an open lattice. */
export const DRUMS: readonly (readonly [from: number, to: number])[] = [
  [196, 236],
  [318, 372],
  [452, 520],
  [600, 668],
];
/** Rings that float around the tower, held by spokes. */
export const HALOS: readonly (readonly [r: number, y: number, tube: number])[] = [
  [176, 112, 3.4],
  [104, 214, 3],
  [74, 344, 2.6],
  [56, 486, 2.2],
  [44, 634, 1.9],
];
/** Open space in the middle through which the climbers rise. */
export const CORE = 14.6;

/** The garden at the end of the tether. Its floor lies at height 0 of its own frame. */
export const SKY = {
  /** The hub around the tether. */
  hub: 13.5,
  /** Inner and outer edge of the ring garden. */
  inner: 23,
  outer: 36,
  /** Half of the width of the three bridges, and the directions in which they leave the hub. */
  bridge: 1.7,
  bridges: [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6],
  /** The lookout in the west: middle of its round floor and radius. */
  lookout: { x: -40.5, z: 0, r: 8.6 },
  /** The bed that waits for the last seed. */
  bed: { x: -42.6, z: -0.4, r: 1.25 },
  bench: { x: -36.4, z: 3.4, turn: 1.12 },
} as const;
/** Where the garden in the sky stands in the world while the player is there. */
export const SKY_HIGH = 6000;

/** Seconds of the way up, and the moment in which clouds hide the change to the sky. */
export const RIDE = { up: 80, clouds: 38, down: 34 } as const;
const PULL = 7;
const PACE = 58;

/** Height of the climber above the stage during the first part of the ride. */
export function climbAt(time: number): number {
  const t = Math.max(0, time);
  if (t < PULL) return (PACE * t * t) / (2 * PULL);
  return (PACE * PULL) / 2 + PACE * (t - PULL);
}

const LOW = climbAt(RIDE.clouds);
/**
 * Height of the garden above the sea, in metres. Higher up, the edge of the earth would sink below
 * the railings.
 */
export const ORBIT = 190_000;

/** Height above the sea in the second part. It grows faster and faster, then softly ends. */
export function orbitAt(time: number): number {
  const share = clamp((time - RIDE.clouds) / (RIDE.up - RIDE.clouds), 0, 1);
  const eased = lerp(share, 1 - (1 - share) ** 2, 0.75);
  return LOW * (ORBIT / LOW) ** eased;
}

/** Distance to the garden, which comes down from above during the last seconds. */
export function dockAt(time: number): number {
  const left = clamp((RIDE.up - time) / 19, 0, 1);
  return 5200 * left ** 3.4;
}

/** Lamps of the island along its ways and on the quay, and small ones in the garden in the sky. */
export function lampsOf(place: 'island' | 'sky'): { x: number; y: number; z: number }[] {
  const result: { x: number; y: number; z: number }[] = [];
  const TAU = Math.PI * 2;
  if (place === 'sky') {
    for (let i = 0; i < 18; i++) {
      const a = ((i + 0.25) / 18) * TAU;
      const r = i % 2 ? 27.2 : 31.8;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x - SKY.lookout.x, z - SKY.lookout.z) > SKY.lookout.r + 0.4)
        result.push({ x, y: 0, z });
    }
    return result;
  }
  const { way, gardenHigh, plaza } = ISLAND;
  for (let q = 0; q < 4; q++) {
    const c = Math.cos((q / 4) * TAU);
    const s = Math.sin((q / 4) * TAU);
    for (const out of [39.4, 47, 55, 63, 70.6])
      for (const side of [-1, 1]) {
        const off = side * (way - 0.25);
        result.push({ x: c * out - s * off, y: gardenHigh, z: s * out + c * off });
      }
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + TAU / 24;
    result.push({ x: Math.cos(a) * (plaza - 0.8), y: gardenHigh, z: Math.sin(a) * (plaza - 0.8) });
  }
  for (let i = 0; i < 28; i++) {
    const a = ((i + 0.5) / 28) * TAU;
    const x = Math.cos(a) * 93.6;
    const z = Math.sin(a) * 93.6;
    if (x > -84 || Math.abs(z) > BERTH.half) result.push({ x, y: DECK, z });
  }
  return result;
}

/** Where the stems of the petals above the platform of the island stand, along the train. */
export const PETALS = [-15.6, -5.2, 5.2, 15.6] as const;
/** The stems lean, and this is their place on the ground. */
export const STEM_X = -90.3;

/** Groups of four crates on the quay. */
export const CRATES = (
  [
    [0.32, 87.5],
    [0.42, 88.4],
    [1.2, 88.6],
    [2.02, 88.2],
    [-2.15, 87.8],
    [-0.92, 88.3],
  ] as const
).map(([a, r]) => ({ x: Math.cos(a) * r + 0.1, z: Math.sin(a) * r + 0.05, r: 1.75 }));
