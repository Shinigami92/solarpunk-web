import type { CityPlan } from '../plan/plan.ts';
import { smoothstep } from '../random.ts';

/**
 * The sky port: a mooring deck on a lattice stem, on the open meadow above the centre. In its own
 * frame x points to the airships and z in the direction in which they leave.
 */
export const PORT = { x: -107, z: -404, angle: -Math.PI / 2, name: 'Sky Port' } as const;
/** Height of the deck above the ground. */
export const HIGH = 44;
/** Height of the terrace at the foot. The lawn rises to the east, and no blade reaches this high. */
export const FOOT = 1;
export const TERRACE = 7.6;
/** Round stairs on the side of the city, between two angles in the frame of the port. */
export const STAIRS = {
  from: Math.PI * 0.89,
  to: Math.PI * 1.45,
  steps: [
    [9.6, 0.34],
    [8.6, 0.67],
  ],
} as const;
/** The middle line of a moored ship. */
export const BERTH = 12.6;
/** Front edge of the deck, where the gangway arrives. */
export const EDGE = 9;
/** Half of the gap in the railing for the gangway. */
export const PASS = 0.85;
/** Half of the length of the deck, and how far it reaches back. */
const LONG = 15;
const BACK = 9.4;
/** The glass shaft of the lift in the middle of the stem. */
export const SHAFT = 1.38;
export const RAIL = 1.12;
/** A springboard for gliders, with nothing around its end. */
export const JETTY = { z: 7.4, half: 1, from: -8, to: -13 } as const;
/** The tall leaf with the light that shows the way from afar. */
export const MAST = { x: -8.1, z: -7.2, top: 24 } as const;
/** The lattice of the stem: radius at the foot and at the calyx, turn of its bars and their count. */
export const STEM = { low: 5.7, high: 5, turn: 1.92, bars: 10, top: HIGH - 5 } as const;

export interface Place {
  x: number;
  y: number;
  z: number;
}

/** From the frame of the port to the world. `y` counts from the ground. */
export function onPort(ground: number, x: number, y: number, z: number): Place {
  const c = Math.cos(PORT.angle);
  const s = Math.sin(PORT.angle);
  return { x: PORT.x + x * c - z * s, y: ground + y, z: PORT.z + x * s + z * c };
}

/** From the world to the frame of the port. */
export function toPort(x: number, z: number): readonly [x: number, z: number] {
  const c = Math.cos(PORT.angle);
  const s = Math.sin(PORT.angle);
  const dx = x - PORT.x;
  const dz = z - PORT.z;
  return [dx * c + dz * s, dz * c - dx * s];
}

/** Height of the ground below the port. All heights of the port count from here. */
export const portGround = (plan: Pick<CityPlan, 'height'>): number =>
  plan.height.sample(PORT.x, PORT.z);

/** Outline of the deck: almost straight in front, round at the back. `a` is 0 in front. */
export function deckAt(a: number, grow = 0): readonly [x: number, z: number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const power = 2 / (c > 0 ? 5 : 2.5);
  const pow = (v: number, k: number): number => Math.sign(v) * Math.abs(v) ** k;
  const ease = smoothstep(-0.35, 0.35, c);
  const across = 2 / (2.5 + 2.5 * ease);
  return [pow(c, power) * ((c > 0 ? EDGE : BACK) + grow), pow(s, across) * (LONG + grow)];
}

/** Places around the outline at even distances. */
export function deckOutline(count: number, grow = 0): (readonly [x: number, z: number])[] {
  const FINE = 720;
  const points = Array.from({ length: FINE + 1 }, (_, i) => deckAt((i / FINE) * Math.PI * 2, grow));
  const run = [0];
  for (let i = 1; i <= FINE; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    run.push(run[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  let k = 0;
  return Array.from({ length: count }, (_, i) => {
    const wish = (i / count) * run.at(-1)!;
    while (run[k + 1]! < wish) k++;
    const f = (wish - run[k]!) / (run[k + 1]! - run[k]! || 1);
    const [a, b] = [points[k]!, points[k + 1]!];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  });
}

/** Whether the railing leaves a gap here: at the gangway and at the springboard. */
export const isGap = (x: number, z: number): boolean =>
  (x > 0 && Math.abs(z) < PASS) || (x < 0 && Math.abs(z - JETTY.z) < JETTY.half + 0.05);

/** Pieces of the railing between its posts, with the gaps left out. */
export function railing(): (readonly [ax: number, az: number, bx: number, bz: number])[] {
  const COUNT = 64;
  const line = deckOutline(COUNT, -0.16);
  const result: [number, number, number, number][] = [];
  /** Where the railing ends at a gap, on the piece from a to b. */
  const cut = (
    a: readonly [number, number],
    b: readonly [number, number],
  ): readonly [number, number] => {
    let [from, to] = [0, 1];
    for (let i = 0; i < 16; i++) {
      const t = (from + to) / 2;
      if (isGap(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) to = t;
      else from = t;
    }
    return [a[0] + (b[0] - a[0]) * from, a[1] + (b[1] - a[1]) * from];
  };
  line.forEach((a, i) => {
    const b = line[(i + 1) % COUNT]!;
    const [open, shut] = [isGap(...a), isGap(...b)];
    if (open && shut) return;
    const from = open ? cut(b, a) : a;
    const to = shut ? cut(a, b) : b;
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.05)
      result.push([from[0], from[1], to[0], to[1]]);
  });
  return result;
}

/** Bar of the lattice. `t` runs from the foot to the calyx, `way` is the direction of its turn. */
export function barAt(index: number, way: number, t: number): readonly [number, number, number] {
  const { low, high, turn, bars, top } = STEM;
  const from = ((index + 0.5) / bars) * Math.PI * 2;
  const to = from + way * turn;
  return [
    Math.cos(from) * low * (1 - t) + Math.cos(to) * high * t,
    FOOT + (top - FOOT) * t,
    Math.sin(from) * low * (1 - t) + Math.sin(to) * high * t,
  ];
}

/** Benches on the deck: middle, direction to which people look, and half of the length. */
export const BENCHES = [
  { x: -6.9, z: 0, look: Math.PI, half: 1.7 },
  { x: -3.4, z: -10.4, look: 0, half: 1.5 },
  { x: -3.4, z: 10.4, look: 0, half: 1.5 },
] as const;
/** The two glass leaves that keep rain off the benches. They stand on one foot behind them. */
export const LEAVES = [
  { x: -4.7, z: -10.4 },
  { x: -4.7, z: 10.4 },
] as const;
/** Round pots with plants: x, z and radius. */
export const POTS: readonly (readonly [x: number, z: number, r: number])[] = [
  [7.2, -3.4, 0.62],
  [7.2, 3.4, 0.62],
  [-7.2, 3.6, 0.66],
  [-7.4, -3.4, 0.66],
  [1.2, -12.9, 0.78],
  [1.2, 12.9, 0.78],
];
/** Round beds with a small tree and a bench around them. */
export const ISLANDS: readonly (readonly [x: number, z: number])[] = [
  [2.3, -7],
  [2.3, 7],
];
export const ISLAND = 1.5;
/** For looking at the city. */
export const TELESCOPE = { x: -8.1, z: 3.1 } as const;
/** Lamps on slender stems. */
export const LAMPS: readonly (readonly [x: number, z: number])[] = [
  [7.4, -8.4],
  [7.4, 8.4],
  [-6.2, -5],
  [-6.2, 5],
];

/** Arch above the way to the gangway: place, half of its width and height. */
export const GANTRY = { x: 7.9, half: 1.5, top: 3.05 } as const;
/** Sign at the foot. It looks to the south, from where people come. `y` is the middle of its board. */
export const TOTEM = { x: -6.6, z: 2.6, y: 2.35 } as const;

/** Simple solid shapes in the frame of the port, `y` from the ground. */
export type Solid =
  | {
      kind: 'box';
      x: number;
      z: number;
      hx: number;
      hz: number;
      bottom: number;
      top: number;
      turn: number;
    }
  | { kind: 'round'; x: number; z: number; radius: number; bottom: number; top: number }
  | { kind: 'hull'; points: readonly (readonly [x: number, y: number, z: number])[] };

const box = (
  x: number,
  z: number,
  hx: number,
  hz: number,
  bottom: number,
  top: number,
  turn = 0,
): Solid => ({ kind: 'box', x, z, hx, hz, bottom, top, turn });
const round = (x: number, z: number, radius: number, bottom: number, top: number): Solid => ({
  kind: 'round',
  x,
  z,
  radius,
  bottom,
  top,
});

/** Closes the gap for the gangway while no ship is there. */
export const BARRIER = box(EDGE - 0.16, 0, 0.06, PASS + 0.08, HIGH - 0.2, HIGH + RAIL);

/** Everything that stops the player at the port. */
export function portSolids(): Solid[] {
  const edge = deckOutline(40);
  const neck = Array.from({ length: 16 }, (_, i): [number, number, number] => {
    const a = (i / 16) * Math.PI * 2;
    return [Math.cos(a) * STEM.high, STEM.top, Math.sin(a) * STEM.high];
  });
  const solids: Solid[] = [
    round(0, 0, TERRACE, -3, FOOT),
    ...STAIRS.steps.map(([radius, top]): Solid => ({
      kind: 'hull',
      points: [0, ...Array.from({ length: 13 }, () => radius)].flatMap(
        (r, i): [number, number, number][] => {
          const a = STAIRS.from + ((STAIRS.to - STAIRS.from) * Math.max(0, i - 1)) / 12;
          return [
            [Math.cos(a) * r, -3, Math.sin(a) * r],
            [Math.cos(a) * r, top, Math.sin(a) * r],
          ];
        },
      ),
    })),
    // The deck with the calyx below it
    {
      kind: 'hull',
      points: [
        ...edge.flatMap(([x, z]): [number, number, number][] => [
          [x, HIGH, z],
          [x * 0.99, HIGH - 0.6, z * 0.99],
        ]),
        ...neck,
      ],
    },
    round(0, 0, 3.1, 7, STEM.top),
    // Both houses of the lift. The ride itself passes through them.
    round(0, 0, SHAFT + 0.16, FOOT - 0.2, FOOT + 3.3),
    round(0, 0, SHAFT + 0.16, HIGH - 0.2, HIGH + 3.3),
    box(
      (JETTY.from + JETTY.to) / 2,
      JETTY.z,
      (JETTY.from - JETTY.to) / 2,
      JETTY.half,
      HIGH - 0.3,
      HIGH + 0.02,
    ),
    round(MAST.x, MAST.z, 0.42, HIGH - 0.2, HIGH + 6),
    ...[-1, 1].map((side) =>
      round(GANTRY.x, side * GANTRY.half, 0.11, HIGH - 0.2, HIGH + GANTRY.top - 0.4),
    ),
    ...[-1, 1].map((side) => round(TOTEM.x, TOTEM.z + side * 0.55, 0.09, FOOT - 0.2, FOOT + 2)),
    ...LEAVES.map(({ x, z }) => round(x, z, 0.2, HIGH - 0.2, HIGH + 3)),
    ...POTS.map(([x, z, r]) => round(x, z, r, HIGH - 0.2, HIGH + 0.62)),
    ...ISLANDS.map(([x, z]) => round(x, z, ISLAND, HIGH - 0.2, HIGH + 0.46)),
    round(TELESCOPE.x, TELESCOPE.z, 0.16, HIGH - 0.2, HIGH + 1.4),
    ...LAMPS.map(([x, z]) => round(x, z, 0.09, HIGH - 0.2, HIGH + 2.8)),
    ...BENCHES.map(({ x, z, half }) => box(x, z, 0.27, half, HIGH - 0.2, HIGH + 0.47)),
  ];
  for (const [ax, az, bx, bz] of railing()) {
    const long = Math.hypot(bx - ax, bz - az);
    solids.push(
      box(
        (ax + bx) / 2,
        (az + bz) / 2,
        0.05,
        long / 2 + 0.03,
        HIGH - 0.2,
        HIGH + RAIL,
        Math.atan2(-(bx - ax), bz - az),
      ),
    );
  }
  // The bars of the lattice, as high as somebody can jump
  for (let i = 0; i < STEM.bars; i++) {
    for (const way of [-1, 1]) {
      for (const t of [0.02, 0.06, 0.1]) {
        const [x, y, z] = barAt(i, way, t);
        solids.push(round(x, z, 0.2, y - 1.2, y + 1));
      }
    }
  }
  return solids;
}

/** Where the lift is called and where it lets people out, at the foot and on the deck. */
export const LIFT_FOOT = { x: -2.5, y: FOOT, z: 0 } as const;
export const LIFT_DECK = { x: 2.7, y: HIGH, z: 0 } as const;

/** Corners of the way of the lift, from the foot to the deck. */
export function liftPath(ground: number): Place[] {
  return [
    onPort(ground, LIFT_FOOT.x, FOOT + 0.05, 0),
    onPort(ground, 0, FOOT + 0.1, 0),
    onPort(ground, 0, HIGH + 0.1, 0),
    onPort(ground, LIFT_DECK.x, HIGH + 0.05, 0),
  ];
}
