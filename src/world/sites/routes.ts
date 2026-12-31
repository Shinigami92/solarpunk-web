import type { Vec3 } from '../surface.ts';
import { curve, TAU } from '../street/shapes.ts';
import { LIFT } from './common.ts';

/**
 * Ways of light, wind, water and current on the sites, in metres from the middle of a site. The
 * static city draws their dark beds, and the game lights the lines in them.
 */
export interface Route {
  /** Tells the game which part of a puzzle fills this line. */
  id: string;
  points: Vec3[];
}

type Point = readonly [x: number, z: number];

const flat = ([x, z]: Point, y = LIFT): Vec3 => [x, y, z];

const straight = (a: Point, b: Point, steps: number, y = LIFT): Vec3[] =>
  Array.from({ length: steps + 1 }, (_, i) =>
    flat([a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps], y),
  );

const smooth = (points: readonly Point[], steps: number, y = LIFT): Vec3[] =>
  curve(
    points.map((p) => flat(p, y)),
    steps,
  );

/** Part of a circle. `dent` brings its middle closer to the centre. */
const around = (r: number, from: number, to: number, steps: number, dent = 0): Vec3[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    const far = r - dent * Math.sin((Math.PI * i) / steps);
    return flat([Math.cos(a) * far, Math.sin(a) * far]);
  });

const polar = (r: number, a: number): Point => [Math.cos(a) * r, Math.sin(a) * r];

/** Sun, four mirrors and the tower that receives the light. */
export const SOLAR_NODES: readonly Point[] = [
  [-19.5, 0],
  [-6.5, 0],
  [-6.5, 19.5],
  [13, 19.5],
  [13, -6.5],
  [19.5, -13],
];
export const solarRoutes: readonly Route[] = SOLAR_NODES.slice(1).map((b, i) => {
  const a = SOLAR_NODES[i]!;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const gap = 1.15 / l;
  const at = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return { id: `solar-${i}`, points: straight(at(gap), at(1 - gap), Math.ceil(l)) };
});

/** Angle from which the wind blows, the only one in which the head can lock. */
export const WIND_FROM = (5 / 8) * TAU;
export const CLAMPS = [0, 1, 2].map((i) => 0.4 + (i / 3) * TAU);
/** Distance of the clamps from the mast. */
export const CLAMP = 22.5;
export const HEAD_CONTROL = polar(6, 2.2);
export const windRoutes: readonly Route[] = [
  ...CLAMPS.map((a, i) => ({
    id: `wind-${i}`,
    points: straight(polar(14.9, a), polar(3.5, a), 12),
  })),
  { id: 'wind-head', points: straight(HEAD_CONTROL, polar(3.2, 2.2), 4) },
];

export const SLUICES = [0, 1, 2, 3].map((i) => polar(15, 0.7 + (i / 4) * TAU));
export const BASINS = [0, 1, 2].map((i) => polar(7, (i / 3) * TAU));
/** Valves of the basins, in the middle where all of them can be seen. */
export const VALVES = [0, 1, 2].map((i) => polar(2.05, 0.42 + (i / 3) * TAU));
/** Way of the water between a basin and the pool in the middle. */
export const hubRoutes: readonly Route[] = [0, 1, 2].map((i) => {
  const a = (i / 3) * TAU;
  return { id: `b${i}`, points: straight(polar(3.12, a), polar(0.8, a), 8) };
});
/** Heights of the two aqueducts that cross in the middle. */
export const DUCTS = [3.4, 4.7] as const;
const near = (from: Point, to: Point, distance: number): Point => {
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [
    from[0] + ((to[0] - from[0]) * distance) / l,
    from[1] + ((to[1] - from[1]) * distance) / l,
  ];
};
const [G0, G1, G2, G3] = SLUICES as [Point, Point, Point, Point];
const [B0, B1, B2] = BASINS as [Point, Point, Point];
/** Where aqueducts begin and end. */
export const DUCT_ENDS = [
  [near(G0, G2, 3.5), near(G2, G0, 3.5)],
  [near(G1, G3, 3.5), near(G3, G1, 3.5)],
] as const;
/** Here the water of the canal rises into the terrace. */
export const SPRING = polar(18.6, 0.86);
const duct = (i: 0 | 1): Vec3[] =>
  straight(DUCT_ENDS[i][0], DUCT_ENDS[i][1], 20, DUCTS[i] + LIFT - 0.06);
/** From pool to pool and basin. The first and the fourth always carry water, the others at last. */
export const waterRoutes: readonly Route[] = [
  { id: 'in', points: smooth([SPRING, [13.6, 12.2], G0], 8) },
  { id: 'g0>g1', points: around(15, 0.7, 0.7 + TAU / 4, 26) },
  { id: 'g2>g3', points: around(15, 0.7 + TAU / 2, 0.7 + (TAU * 3) / 4, 26, 0.7) },
  { id: 'g0>b0', points: smooth([G0, [11.2, 5.6], near(B0, [10.6, 3.4], 3.7)], 10) },
  {
    id: 'g1>b0',
    points: smooth([G1, [-3.5, 12.6], [2.2, 9.4], near(B0, [4.2, 5], 3.7)], 24),
  },
  { id: 'g1>b1', points: smooth([G1, [-7.6, 9.6], near(B1, G1, 3.7)], 6) },
  { id: 'g2>b2', points: smooth([G2, [-8.6, -8.9], near(B2, G2, 3.7)], 6) },
  { id: 'g3>b2', points: smooth([G3, [4.2, -11.4], near(B2, [0.4, -8.6], 3.7)], 14) },
  { id: 'g0>g2', points: duct(0) },
  { id: 'g1>g3', points: duct(1) },
  { id: 'g0>g2', points: straight(near(G2, G0, 2.9), G2, 4) },
  { id: 'g1>g3', points: straight(near(G3, G1, 2.9), G3, 4) },
  { id: 'g0>g2', points: straight(G0, near(G0, G2, 3.6), 4) },
  { id: 'g1>g3', points: straight(G1, near(G1, G3, 3.6), 4) },
];

/** Where the line leaves for the avenue. */
export const EXIT = 2.36 - TAU;
/**
 * Tram stop: tracks like the rays of a star around a turntable. The first one has room for two
 * wagons, the next two for one, and the last one is the exit, where the engine waits for its train.
 */
export const TRACK = (i: number): number => EXIT - ((3 - i) / 4) * TAU;
export const YARD = {
  /** Radius of the turntable. */
  table: 2.05,
  /** Distance between two wagons that stand one behind the other. */
  pitch: 2.75,
  /**
   * Distances from the turntable to the last place of each track, and to the end of the rails. Behind
   * a full siding there must be no room that looks as if one more wagon would fit.
   */
  last: [6.7, 3.95, 3.95, 12.2],
  end: [8.4, 5.65, 5.65, 17.1],
  /** Place of the engine on the exit track. */
  engine: 14.98,
  /** Half the distance between two rails. */
  gauge: 0.45,
  /** Height of the overhead line above the terrace. */
  wire: 4.2,
} as const;
/** Distance from the turntable to a place, counted from the end of its track. */
export const slotAt = (track: number, place: number): number =>
  YARD.last[track]! - place * YARD.pitch;
/** Levers stand beside the tracks, close to the turntable. */
export const LEVER = 4.15;
export const LEVER_TURN = 0.5;
export const LEVERS = [0, 1, 2, 3].map((i) => {
  const angle = TRACK(i) + LEVER_TURN;
  return { x: Math.cos(angle) * LEVER, z: Math.sin(angle) * LEVER };
});
/** Small desks to the right of the levers. They show the finished train too. */
export const DESKS = [0, 1, 2, 3].map((i) => {
  const angle = TRACK(i) + LEVER_TURN;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return { x: c * (LEVER + 0.12) + s * 0.68, z: s * (LEVER + 0.12) - c * 0.68, angle };
});
/** Between the exit and the first siding: the picture of the finished train. */
export const PLAN = { r: 8.4, angle: TRACK(0) - TAU / 8 } as const;
/** The rails from the turntable to the end of each track. */
export const tramRoutes: readonly Route[] = YARD.end.map((end, i) => ({
  id: `track-${i}`,
  points: straight(polar(YARD.table + 0.12, TRACK(i)), polar(end, TRACK(i)), 14),
}));
