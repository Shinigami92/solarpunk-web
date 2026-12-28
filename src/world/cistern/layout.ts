import { SITES } from '../plan/layout.ts';
import { Random } from '../random.ts';
import { LIFT as TERRACE } from '../sites/common.ts';
import { STONES } from './stones.ts';

/**
 * The old cistern below the water channel. All places are in the frame of the hall: its middle is
 * the origin, y = 0 is the paving and x points from the lift to the picture wall.
 */

export interface Spot {
  x: number;
  z: number;
}
export interface Round extends Spot {
  r: number;
}

const TAU = Math.PI * 2;

/** Distance between two columns. */
export const BAY = 7;
/** Half the side of the hall. Nine bays fit into it. */
export const HALF = BAY * 4.5;
/** Metres below the terrace of the water channel. */
export const DEPTH = 45;
export const WATER = -0.2;
export const BED = -0.56;

/** Heights of the columns: top of the base, of the shaft, of the capital and of the impost. */
export const COLUMN = {
  base: 0.62,
  shaft: 5.7,
  capital: 6.75,
  impost: 7.35,
  radius: 0.43,
} as const;
/** Where the arches begin, and the highest point of the vaults. */
export const SPRING = COLUMN.impost;
export const CROWN = SPRING + BAY / 2;
/** The dome over the middle covers three by three bays. */
export const DOME = {
  half: BAY * 1.5,
  high: 9.6,
  reach: BAY * 1.5 * Math.SQRT2,
  eye: 1.9,
} as const;

/** Height of the vault of the middle at a distance from its axis. */
export const domeHeight = (r: number): number =>
  SPRING + DOME.high * Math.sqrt(Math.max(0, 1 - (r / DOME.reach) ** 2));

/** The glass lift arrives in the bay in front of the western wall. Its door looks along +x. */
export const LIFT = { x: -BAY * 4, z: 0, radius: 1.22, door: 0.78 } as const;

/** Where the lift stands in the city, relative to the middle of the water channel. */
const HEAD = { x: -14.44, z: 1.3 } as const;
const site = SITES.find(({ id }) => id === 'water')!;
/** The lift in the world. Its floor lies on the terrace. */
export const LIFT_HEAD = { x: site.x + HEAD.x, z: site.z + HEAD.z, up: TERRACE } as const;

/** Moves places of the hall into the world. `ground` is the height at the water channel. */
export const hallOrigin = (ground: number): { x: number; y: number; z: number } => ({
  x: LIFT_HEAD.x - LIFT.x,
  y: ground + TERRACE - DEPTH,
  z: LIFT_HEAD.z - LIFT.z,
});

const lines = [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5].map((k) => k * BAY);
export const COLUMNS: readonly Spot[] = lines.flatMap((x) =>
  lines.filter((z) => Math.abs(x) > BAY || Math.abs(z) > BAY).map((z) => ({ x, z })),
);
/** Half the side of the square plinth below a column. */
export const PLINTH = 0.64;

/** Round openings to the daylight. The first one is the eye of the dome. */
export const WELLS: readonly (Round & { top: number })[] = [
  { x: 0, z: 0, r: DOME.eye, top: SPRING + DOME.high },
  ...[
    [-2, -2],
    [2, -2],
    [-2, 2],
    [2, 2],
    [4, 0],
    [0, -4],
    [0, 4],
  ].map(([i, k]) => ({ x: i! * BAY, z: k! * BAY, r: 1.15, top: CROWN })),
];

/** The round place in the middle has two steps. */
export const PLAZA = { r: 9, step: 0.16, tread: 0.42 } as const;
export const TOP = PLAZA.step * 2;
/** Radius of the bowl with the golden bud. */
export const BUD = 1.25;
/** Ways over the water, and the walk along the walls. */
export const CAUSEWAY = 1.55;
export const WALK = 28.55;

const RING = 5.5;
/** Places of the singing stones, in the order of `STONES`. */
export const STONE_SPOTS: readonly Spot[] = STONES.map((_, i) => {
  // The first one stands to the left of whoever comes from the lift.
  const angle = Math.PI + Math.PI / 6 + (i * TAU) / 6;
  return { x: Math.cos(angle) * RING, z: Math.sin(angle) * RING };
});
export const STONE_FOOT = 0.72;

/** Small gardens below four of the light wells. */
export const ISLES: readonly Round[] = WELLS.slice(1, 5).map(({ x, z }, i) => ({
  x: x + (i % 2 ? 0.4 : -0.5),
  z: z + (i > 1 ? 0.5 : -0.3),
  r: 2.35 + (i % 3) * 0.25,
}));
export const ISLE_TOP = 0.34;

/** Stepping stones from the place in the middle over each isle to the corner of the walk. */
export const STEPS: readonly Round[] = (() => {
  const rng = new Random(4471);
  const result: Round[] = [];
  ISLES.forEach((isle, i) => {
    const sx = Math.sign(isle.x);
    const sz = Math.sign(isle.z);
    // Between the columns, never against one of them.
    const ways: Spot[][] = [
      [
        { x: sx * 5.6, z: sz * 7.3 },
        { x: sx * 7.4, z: sz * 11.4 },
        { x: isle.x - sx * 1.6, z: isle.z - sz * 1 },
      ],
      [
        { x: isle.x + sx * 1.4, z: isle.z + sz * 1 },
        { x: sx * 20.6, z: sz * 17.6 },
        { x: sx * 21.4, z: sz * 21.4 },
        { x: sx * (i % 2 ? 24.6 : 21.2), z: sz * (i % 2 ? 21.2 : 28) },
        { x: sx * (i % 2 ? 28.4 : 21), z: sz * (i % 2 ? 21 : 28.4) },
      ],
    ];
    for (const way of ways) {
      let carry = 0.55;
      for (let k = 1; k < way.length; k++) {
        const a = way[k - 1]!;
        const b = way[k]!;
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        while (carry < length) {
          const t = carry / length;
          const spot = {
            x: a.x + (b.x - a.x) * t + rng.range(-0.12, 0.12),
            z: a.z + (b.z - a.z) * t + rng.range(-0.12, 0.12),
            r: rng.range(0.44, 0.6),
          };
          const free =
            Math.hypot(spot.x, spot.z) > PLAZA.r + 0.5 &&
            Math.hypot(spot.x - isle.x, spot.z - isle.z) > isle.r + 0.35 &&
            Math.max(Math.abs(spot.x), Math.abs(spot.z)) < WALK - 0.4 &&
            COLUMNS.every((c) => Math.hypot(c.x - spot.x, c.z - spot.z) > PLINTH * 1.3 + spot.r);
          if (free) result.push(spot);
          carry += 1.24;
        }
        carry -= length;
      }
    }
  });
  return result;
})();
export const STEP_TOP = 0.02;

/** Height of the floor. */
export function floorAt(x: number, z: number): number {
  const far = Math.hypot(x, z);
  if (far < PLAZA.r) {
    if (far < BUD + 0.12) return TOP + 0.5;
    return far < PLAZA.r - PLAZA.tread ? TOP : PLAZA.step;
  }
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (Math.max(ax, az) > WALK) return 0;
  if (Math.min(ax, az) < CAUSEWAY) return 0;
  if (Math.hypot(x - LIFT.x, z - LIFT.z) < 4.2) return 0;
  for (const isle of ISLES) {
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < isle.r) return ISLE_TOP * Math.min(1, (isle.r - d) / 0.9) ** 0.7;
  }
  for (const s of STEPS) if (Math.hypot(x - s.x, z - s.z) < s.r) return STEP_TOP;
  return BED;
}
