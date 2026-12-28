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

export const SWITCH = (i: number): number => 0.3 + (i / 4) * TAU;
const [S0, S1, S2, S3] = [0, 1, 2, 3].map((i) => polar(12, SWITCH(i))) as [
  Point,
  Point,
  Point,
  Point,
];
/** Where the line leaves for the avenue. */
export const EXIT = 2.36 - TAU;
/** From switch to switch, named like the ways in the puzzle. */
export const tramRoutes: readonly Route[] = [
  { id: 'in', points: smooth([[15.9, 1.4], [13.8, 2.8], S0], 6) },
  { id: 's0>s1', points: around(12, SWITCH(0), SWITCH(1), 20) },
  { id: 's0>s2', points: straight(S0, S2, 12) },
  { id: 's1>s3', points: straight(S1, S3, 12) },
  { id: 's2>s3', points: around(12, SWITCH(2), SWITCH(3), 20) },
  { id: 's1>end', points: straight(S1, polar(15.3, SWITCH(1)), 3) },
  { id: 's2>end', points: straight(S2, polar(9.2, SWITCH(2) - 0.22), 3) },
  { id: 's3>end', points: straight(S3, polar(15.3, SWITCH(3) + 0.12), 3) },
  {
    id: 's3>stop',
    points: [
      ...smooth([S3, polar(13.4, SWITCH(3) - TAU - 0.24), polar(14.8, SWITCH(3) - TAU - 0.62)], 8),
      ...around(14.8, SWITCH(3) - TAU - 0.7, EXIT + 0.35, 30),
      ...smooth([polar(14.8, EXIT + 0.3), polar(15.2, EXIT + 0.12), polar(16.4, EXIT)], 6),
    ],
  },
];
