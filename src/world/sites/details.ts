import type { Draft } from '../towers/draft.ts';
import type { Vec3 } from '../surface.ts';
import {
  bolt,
  cross,
  fine,
  iron,
  nut,
  orb,
  piece,
  plank,
  rubber,
  slab,
  steel,
  strokes,
  unit,
} from '../street/craft.ts';
import { brass, glow, wood } from '../street/kinds.ts';
import { curve, disc, hoop, lathe, pole, TAU, type Boxes } from '../street/shapes.ts';

type Point = [number, number];

const ringOf = (x: number, y: number, r: number, n = 14, from = 0, to = TAU): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

/** Signs that are engraved in the plates of the machines, in units of half a plate. */
const SIGNS = {
  /** A lever that goes to and fro. */
  lever: [
    [
      [0, -0.6],
      [0.32, 0.25],
    ],
    ringOf(0.4, 0.45, 0.16, 8),
    ringOf(0, -0.6, 0.85, 8, 0.9, 2.3),
    [
      [-0.4, 0.28],
      [-0.6, 0.05],
      [-0.3, -0.02],
    ],
  ],
  wind: [
    [[-0.75, 0.3], [0.3, 0.3], ...ringOf(0.3, 0.52, 0.22, 7, -Math.PI / 2, 2.6)],
    [
      [-0.75, 0],
      [0.62, 0],
    ],
    [[-0.75, -0.3], [0.1, -0.3], ...ringOf(0.1, -0.52, 0.22, 7, Math.PI / 2, -2.6)],
  ],
  water: [
    [[0, 0.75], [0.34, 0.1], ...ringOf(0, -0.05, 0.38, 8, 0.2, -Math.PI - 0.2), [0, 0.75]],
    [
      [-0.6, -0.74],
      [-0.2, -0.62],
      [0.2, -0.74],
      [0.6, -0.62],
    ],
  ],
  track: [
    [
      [-0.1, -0.75],
      [-0.1, 0.75],
    ],
    [
      [-0.1, -0.3],
      [0.12, 0.1],
      [0.5, 0.42],
      [0.5, 0.75],
    ],
    [
      [-0.3, 0.55],
      [-0.1, 0.78],
      [0.1, 0.55],
    ],
  ],
} satisfies Record<string, Point[][]>;
export type Sign = keyof typeof SIGNS;

interface Panel {
  front: Vec3;
  right: Vec3;
  up: Vec3;
  /** Point to the right, up and in front of the middle. */
  at(a: number, b: number, c: number): Vec3;
}

/** Directions of a plate that looks along `n`, as somebody in front of it sees them. */
function facing(o: Vec3, n: Vec3): Panel {
  const front = unit(n);
  const flat = Math.hypot(front[0], front[2]) || 1;
  const right: Vec3 = [front[2] / flat, 0, -front[0] / flat];
  const up = cross(front, right);
  return {
    front,
    right,
    up,
    at: (a, b, c) => [
      o[0] + right[0] * a + up[0] * b + front[0] * c,
      o[1] + right[1] * a + up[1] * b + front[1] * c,
      o[2] + right[2] * a + up[2] * b + front[2] * c,
    ],
  };
}

/** Engraved plate with four screws. `n` is its front, `up` its upper direction. */
export function plate(d: Draft, o: Vec3, n: Vec3, half: number, sign: Sign): void {
  const { front, right, up, at } = facing(o, n);
  brass(d);
  piece(d, o, right, up, [half, half * 1.15, 0.006], { bevel: 0.003 });
  for (const a of [-0.84, 0.84])
    for (const b of [-0.98, 0.98]) bolt(d, at(a * half, b * half, 0.006), front, half * 0.09);
  d.use('iron', [0.14, 0.17, 0.18], 0, 0.4);
  strokes(d, { o: at(0, 0, 0.0065), right, up }, SIGNS[sign], half * 0.05, half * 0.86);
}

/** Round gauge in a frame of brass. The needle shows `value` from 0 to 1. */
export function gauge(d: Draft, o: Vec3, n: Vec3, r: number, value: number): void {
  const { front, right, up, at } = facing(o, n);
  const sides = 18;
  iron(d);
  // The case opens up to the frame.
  d.tube(
    [at(0, 0, -r * 0.82), at(0, 0, -r * 0.8), at(0, 0, -r * 0.1)],
    (t) => (t === 0 ? 0 : t === 1 ? r * 1.06 : r * 0.93),
    sides,
  );
  brass(d);
  // Frame: up the outside, over the edge and down to the dial
  const cut = [
    [1.06, -0.1],
    [1.09, 0.1],
    [1.0, 0.22],
    [0.88, 0.18],
    [0.86, 0.04],
  ] as const;
  d.grid(sides, cut.length - 1, true, (i, j, p) => {
    const a = ((i % sides) / sides) * TAU;
    const [q, c] = cut[j]!;
    p.set(at(Math.cos(a) * q * r, Math.sin(a) * q * r, c * r));
    p[3] = (i / sides) * 0.5;
    p[4] = j * 0.02;
  });
  d.use('ceramic', [0.98, 0.97, 0.92], 0.02, 0.3);
  const middle = at(0, 0, r * 0.05);
  const rim = (i: number): Vec3 => {
    const a = (i / sides) * TAU;
    return at(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, r * 0.05);
  };
  for (let i = 0; i < sides; i += 2) d.quad(middle, rim(i), rim(i + 1), rim(i + 2));
  const board = { o: at(0, 0, r * 0.06), right, up };
  const ray = (t: number, from: number, to: number): Point[] => {
    const a = Math.PI * (1.25 - 1.5 * t);
    return [
      [Math.cos(a) * from, Math.sin(a) * from],
      [Math.cos(a) * to, Math.sin(a) * to],
    ];
  };
  d.use('iron', [0.12, 0.14, 0.15], 0, 0.4);
  strokes(
    d,
    board,
    Array.from({ length: 11 }, (_, i) => ray(i / 10, i % 5 ? 0.66 : 0.54, 0.78)),
    r * 0.022,
    r,
  );
  d.use('plaster', [0.2, 0.62, 0.4], 0, 0.3);
  strokes(d, board, [ringOf(0, 0, 0.83, 6, Math.PI * -0.25, Math.PI * 0.2)], r * 0.03, r);
  d.use('plaster', [0.82, 0.16, 0.08], 0, 0.3);
  strokes(d, { ...board, o: at(0, 0, r * 0.085) }, [ray(value, -0.2, 0.68)], r * 0.032, r);
  brass(d);
  bolt(d, at(0, 0, r * 0.09), front, r * 0.1);
}

/** Radius of the turned stand in `rendering/site-view.ts` at a height above the floor. */
const stem = (y: number): number =>
  y < 0.2 ? 0.34 - (y - 0.05) * 1.27 : y < 0.6 ? 0.15 - (y - 0.2) * 0.1 : 0.11 + (y - 0.6) * 0.28;

/**
 * Everything around the stand of a control that doesn't move: foot with nuts, collar, gauge,
 * engraved plate, box with the cables and a pipe. The floor is at height 0.
 */
export function stand(d: Draft, sign: Sign, value = 0.6): void {
  // From afar the stand itself is enough, which `rendering/site-view.ts` draws.
  if (d.lod === 0) fine(d, () => standParts(d, sign, value));
}

function standParts(d: Draft, sign: Sign, value: number): void {
  iron(d);
  lathe(
    d,
    0,
    0,
    [
      [0.47, -0.02],
      [0.47, 0.03],
      [0.455, 0.042],
      [0.38, 0.05],
      [0.33, 0.066],
      [0.1, 0.068],
    ],
    30,
  );
  steel(d);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    nut(d, [Math.cos(a) * 0.42, 0.045, Math.sin(a) * 0.42], [0, 1, 0], 0.02);
  }
  brass(d);
  for (const [y, r] of [
    [0.215, 0.158],
    [0.6, 0.124],
  ] as const)
    lathe(
      d,
      0,
      0,
      [
        [r - 0.016, y - 0.024],
        [r, y - 0.018],
        [r, y + 0.018],
        [r - 0.016, y + 0.024],
        [0.02, y + 0.024],
      ],
      20,
    );
  // Lug that closes the collar
  slab(d, 0.09, 0.582, -0.105, 0.018, 0.618, 0.02, -0.8, { bevel: 0.003 });
  // Plate on the front, tilted like the page of a book
  iron(d);
  plank(d, [0.1, 0.66, 0], [0.225, 0.7, 0], 0.05, 0.02, [0, 1, 0], { bevel: 0.003 });
  plate(d, [0.245, 0.73, 0], [1, 0.5, 0], 0.092, sign);
  // Gauge at the side on a short pipe
  brass(d);
  d.tube(
    [
      [0.03, 0.67, 0.1],
      [0.03, 0.69, 0.16],
      [0.03, 0.71, 0.18],
    ],
    0.016,
    7,
  );
  gauge(d, [0.03, 0.74, 0.215], [0.25, 0.55, 1], 0.07, value);
  // Box for the cables on the back
  iron(d);
  slab(d, -0.17, 0.32, 0, 0.045, 0.53, 0.07, 0, { bevel: 0.006 });
  d.use('ceramic', [0.56, 0.76, 0.72], 0.1, 0.3);
  slab(d, -0.217, 0.335, 0, 0.004, 0.515, 0.058, 0, { bevel: 0.002 });
  steel(d);
  for (const y of [0.35, 0.5])
    for (const z of [-0.047, 0.047]) bolt(d, [-0.221, y, z], [-1, 0, 0], 0.006);
  glow(d);
  bolt(d, [-0.221, 0.47, 0], [-1, 0, 0], 0.007);
  d.use('iron', [0.14, 0.17, 0.18], 0, 0.4);
  for (let k = 0; k < 4; k++) d.block(-0.2215, 0.37 + k * 0.016, 0, 0.001, 0.376 + k * 0.016, 0.03);
  rubber(d);
  for (const z of [-0.035, 0, 0.035])
    pole(
      d,
      curve(
        [
          [-0.17, 0.33, z],
          [-0.19, 0.22, z * 1.2],
          [-0.27, 0.12, z * 1.6],
          [-0.36, 0.03, z * 2],
        ],
        8,
      ),
      0.009,
      5,
      [0, 0, 1],
    );
  // Pipe that climbs to the head, with a clamp
  brass(d);
  const climb = [0.05, 0.2, 0.36, 0.52, 0.68, 0.84, 0.95].map((y): Vec3 => {
    const r = stem(y) + 0.028;
    return [Math.cos(-2) * r, y, Math.sin(-2) * r];
  });
  pole(d, climb, 0.011, 6, [Math.sin(2), 0, Math.cos(2)]);
  const [px, , pz] = climb[2]!;
  slab(d, px, 0.35, pz, 0.022, 0.375, 0.02, -2, { bevel: 0.003 });
}

/** Toothed ring on which a mirror turns. It stays below the arrow that shows the direction. */
export function turntable(d: Draft): void {
  if (d.lod > 1) return;
  iron(d);
  // Plain plate for the distance. Up close a rim covers its edge.
  disc(d, 0, 0.019, 0, 0.868, d.by(32, 14, 4, 4));
  if (d.lod > 0) return;
  fine(d, () => {
    const n = 36;
    lathe(
      d,
      0,
      0,
      [
        [0.88, -0.01],
        [0.88, 0.012],
        [0.87, 0.021],
        [0.79, 0.022],
        [0.6, 0.023],
      ],
      n,
    );
    brass(d);
    lathe(
      d,
      0,
      0,
      [
        [0.785, 0.018],
        [0.785, 0.034],
        [0.72, 0.036],
        [0.6, 0.03],
      ],
      n,
    );
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * TAU;
      slab(d, Math.cos(a) * 0.794, 0.018, Math.sin(a) * 0.794, 0.011, 0.033, 0.018, a, {
        bevel: 0,
      });
    }
    steel(d);
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) / 12) * TAU;
      bolt(d, [Math.cos(a) * 0.842, 0.021, Math.sin(a) * 0.842], [0, 1, 0], 0.013);
    }
  });
}

export interface House {
  /** Point on the wall of the machine house, `r` as a share of its outline. */
  wall(a: number, r: number, y: number): Vec3;
  /** Height of its floor. */
  floor: number;
}

/** Frames, rivets, hatch, door, louvres and gauges of a machine house in the wind park. */
export function machinery(d: Draft, { wall, floor }: House, seed: number): void {
  const y = (h: number): number => floor + h;
  const loop = (r: number, h: number, n: number): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => wall((-(i % n) / n) * TAU, r, y(h)));
  const outward = (a: number, r: number, h: number): Vec3 => {
    const [ax, , az] = wall(a - 0.05, r, h);
    const [bx, , bz] = wall(a + 0.05, r, h);
    return unit([bz - az, 0, ax - bx]);
  };
  // Frames above and below the glass, and bars between its panes
  brass(d);
  fine(d, () => {
    d.tube(loop(1.02, 1.3, 32), 0.032, 6);
    d.tube(loop(0.985, 2.1, 32), 0.032, 6);
  });
  const bars = 13;
  for (let k = 1; k < bars; k++) {
    const a = (k / bars) * TAU;
    const n = outward(a, 1, 1.3);
    fine(d, () =>
      plank(d, wall(a, 1.02, y(1.3)), wall(a, 0.985, y(2.1)), 0.05, 0.05, n, { bevel: 0.008 }),
    );
  }
  // Ribs over the seams of the roof
  d.use('ceramic', [0.8, 0.86, 0.86], 0.1, 0.3);
  fine(d, () => {
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * TAU;
      const n = outward(a, 1, 2.1);
      pole(
        d,
        [
          wall(a, 0.985, y(2.12)),
          wall(a, 0.81, y(2.76)),
          wall(a, 0.455, y(3.12)),
          wall(a, 0.1, y(3.215)),
        ],
        0.026,
        5,
        [-n[2], 0, n[0]],
      );
    }
  });
  door(d, y, seed);
  hatch(d, y);
  // Plinth of stone
  d.use('limestone', [0.86, 0.84, 0.8], 0.4, 0.4);
  const n = 32;
  const cut = [
    [1.13, -0.02],
    [1.13, 0.07],
    [1.115, 0.085],
    [1.03, 0.095],
  ] as const;
  d.grid(n, cut.length - 1, true, (i, j, p) => {
    const [r, h] = cut[j]!;
    p.set(wall((-(i % n) / n) * TAU, r, y(h)));
    p[3] = (i / n) * 13;
    p[4] = j * 0.09;
  });
  fine(d, () => {
    // Rivets along the copper, which has 24 flat sides
    d.use('copper', [1.1, 0.95, 0.85], 0.1, seed);
    const sheet = (a: number, h: number): Vec3 => {
      const side = (a / TAU) * 24;
      const t = side - Math.floor(side);
      const [p, q] = [0, 1].map((i) =>
        wall(((Math.floor(side) + i) / 24) * TAU, 1.04 + h * 0.041, y(h)),
      ) as [Vec3, Vec3];
      return [p[0] + (q[0] - p[0]) * t, p[1], p[2] + (q[2] - p[2]) * t];
    };
    for (let k = 0; k < 44; k++) {
      const a = (k / 44) * TAU;
      if (Math.abs(a - Math.PI) < 0.42) continue;
      for (const h of [0.15, 0.44]) bolt(d, sheet(a, h), outward(a, 1, h), 0.014);
    }
    for (const sign of [-1, 1]) {
      // Louvres let the heat of the winch out.
      const a = sign * 1.35;
      const front = outward(a, 1, 1);
      const side: Vec3 = [-front[2], 0, front[0]];
      const at = (b: number, h: number, out: number): Vec3 => {
        const [x, , z] = wall(a, 1.01, 0);
        return [x + side[0] * b + front[0] * out, y(h), z + side[2] * b + front[2] * out];
      };
      const up: Vec3 = [0, 1, 0];
      iron(d);
      for (const b of [-0.36, 0.36]) piece(d, at(b, 0.95, 0.01), side, up, [0.02, 0.25, 0.03], {});
      for (const h of [0.71, 1.19]) piece(d, at(0, h, 0.01), side, up, [0.38, 0.02, 0.03], {});
      d.use('iron', [0.9, 0.98, 0.98], 0.2, 0.4);
      for (let k = 0; k < 7; k++)
        piece(
          d,
          at(0, 0.765 + k * 0.062, 0.015),
          side,
          unit([front[0] * -0.7, 1, front[2] * -0.7]),
          [0.35, 0.034, 0.004],
          { bevel: 0 },
        );
    }
    // Pressure of the brake and force on the cable, with the name plate below
    for (const [a, value] of [
      [0.52, 0.35 + seed * 0.4],
      [0.68, 0.8 - seed * 0.3],
    ] as const) {
      const front = outward(a, 1, 1);
      const [x, h, z] = wall(a, 1.0, y(1.02));
      gauge(d, [x + front[0] * 0.07, h, z + front[2] * 0.07], front, 0.105, value);
    }
    const front = outward(-0.55, 1, 1);
    const [x, h, z] = wall(-0.55, 1.012, y(0.97));
    plate(d, [x + front[0] * 0.02, h, z + front[2] * 0.02], front, 0.17, 'wind');
  });
  pulley(d, y);
}

/** Bulkhead behind the brake wheel, with the axle, its bearing and the brake. */
function hatch(d: Draft, y: (h: number) => number): void {
  const at = (x: number, r: number, a: number): Vec3 => [
    x,
    y(1.35) + Math.cos(a) * r,
    Math.sin(a) * r,
  ];
  const cut = [
    [1.45, 0.98],
    [1.79, 0.98],
    [1.81, 0.96],
    [1.81, 0.76],
    [1.78, 0.73],
    [1.78, 0.2],
  ] as const;
  const n = 32;
  d.use('ceramic', [0.42, 0.66, 0.64], 0.12, 0.3);
  d.grid(n, cut.length - 1, true, (i, j, p) => {
    const [x, r] = cut[j]!;
    p.set(at(x, r, ((i % n) / n) * TAU));
    // One spot of the glaze, without joints
    p[3] = 0.55;
    p[4] = 1.5;
  });
  iron(d);
  d.tube([at(1.7, 0, 0), at(1.86, 0, 0), at(1.88, 0, 0)], (t) => (t > 0.95 ? 0.16 : 0.2), 16);
  steel(d);
  d.tube([at(1.86, 0, 0), at(1.99, 0, 0)], 0.055, 10);
  fine(d, () => {
    for (let k = 0; k < 16; k++) bolt(d, at(1.81, 0.86, (k / 16) * TAU), [1, 0, 0], 0.022);
    for (let k = 0; k < 6; k++) nut(d, at(1.875, 0.125, (k / 6) * TAU), [1, 0, 0], 0.02);
  });
  // Brake shoe that grips the wheel from below
  d.use('plaster', [0.86, 0.3, 0.16], 0.25, 0.3);
  slab(d, 1.87, y(0.36), 0, 0.1, y(0.62), 0.13, 0, { bevel: 0.02 });
  fine(d, () => {
    rubber(d);
    pole(
      d,
      curve(
        [
          [1.9, y(0.42), 0.12],
          [1.92, y(0.3), 0.3],
          [1.86, y(0.16), 0.5],
          [1.7, y(0.12), 0.62],
        ],
        9,
      ),
      0.016,
      6,
      [1, 0, 0],
    );
    steel(d);
    for (const z of [-0.08, 0.08]) bolt(d, [1.97, y(0.49), z], [1, 0, 0], 0.02);
  });
}

/** Way in on the side of the mast. */
function door(d: Draft, y: (h: number) => number, seed: number): void {
  const x = -1.84;
  wood(d, seed);
  for (const z of [-0.52, 0.52])
    slab(d, x + 0.02, y(-0.02), z, 0.12, y(2.12), 0.07, 0, { bevel: 0.014 });
  slab(d, x + 0.02, y(2.1), 0, 0.14, y(2.24), 0.64, 0, { bevel: 0.014 });
  d.use('timber', [0.5, 0.92, 0.86], 0.25, seed);
  slab(d, x + 0.02, y(0.05), 0, 0.05, y(2.1), 0.46, 0, { bevel: 0.006 });
  d.use('limestone', [0.86, 0.84, 0.8], 0.4, 0.4);
  slab(d, x - 0.2, y(-0.02), 0, 0.24, y(0.1), 0.66, 0, { bevel: 0.012 });
  fine(d, () => {
    iron(d);
    for (const h of [0.4, 1.72]) {
      slab(d, x - 0.035, y(h - 0.03), -0.14, 0.005, y(h + 0.03), 0.31, 0, { bevel: 0.002 });
      for (const z of [-0.38, -0.2, -0.02]) bolt(d, [x - 0.04, y(h), z], [-1, 0, 0], 0.013);
    }
    brass(d);
    slab(d, x - 0.034, y(0.98), 0.36, 0.005, y(1.18), 0.032, 0, { bevel: 0.002 });
    d.tube(
      [
        [x - 0.03, y(1.1), 0.36],
        [x - 0.09, y(1.1), 0.36],
        [x - 0.095, y(1.1), 0.34],
        [x - 0.095, y(1.095), 0.22],
      ],
      0.013,
      6,
    );
    // Round window
    d.tube(hoop(x - 0.03, y(1.52), 0, 0.15, 18, [0, 1, 0], [0, 0, -1]), 0.018, 6);
    d.use('window', [1, 1, 1], 0.05, 0.4);
    const p = (i: number): Vec3 => {
      const a = (i / 12) * TAU;
      return [x - 0.034, y(1.52) + Math.cos(a) * 0.145, -Math.sin(a) * 0.145];
    };
    for (let i = 0; i < 12; i += 2) d.quad([x - 0.034, y(1.52), 0], p(i), p(i + 1), p(i + 2));
    glow(d);
    orb(d, x - 0.16, y(2.17), 0, 0.045, { tall: 0.8 });
  });
}

/** Wheel over which the cable leaves the roof. */
function pulley(d: Draft, y: (h: number) => number): void {
  iron(d);
  for (const z of [-0.09, 0.09])
    plank(d, [-0.62, y(2.95), z], [-0.78, y(3.62), z], 0.16, 0.025, [0, 0, 1], { bevel: 0.006 });
  steel(d);
  const at = (r: number, z: number, a: number): Vec3 => [
    -0.76 + Math.cos(a) * r,
    y(3.52) + Math.sin(a) * r,
    z,
  ];
  const cut = [
    [0.02, -0.045],
    [0.24, -0.045],
    [0.18, 0],
    [0.24, 0.045],
    [0.02, 0.045],
  ] as const;
  d.grid(18, cut.length - 1, true, (i, j, p) => {
    const [r, z] = cut[j]!;
    p.set(at(r, z, ((i % 18) / 18) * TAU));
    p[3] = i * 0.08;
    p[4] = j * 0.05;
  });
  for (const z of [-1, 1]) bolt(d, [-0.76, y(3.52), z * 0.103], [0, 0, z], 0.05);
}

/** Shoes in which the strands of the great mast stand. */
export function mastFeet(d: Draft, count: number, r: number, floor: number): void {
  for (let k = 0; k < count; k++) {
    const a = (k / count) * TAU;
    const at = (out: number, y: number, side: number): Vec3 => [
      Math.cos(a) * out - Math.sin(a) * side,
      floor + y,
      Math.sin(a) * out + Math.cos(a) * side,
    ];
    iron(d);
    const [x, , z] = at(r, 0, 0);
    slab(d, x, floor - 0.02, z, 0.36, floor + 0.05, 0.3, a, { bevel: 0.01 });
    slab(d, x, floor + 0.05, z, 0.24, floor + 0.42, 0.17, a, { bevel: 0.03 });
    fine(d, () => {
      steel(d);
      for (const out of [-0.29, 0.29])
        for (const side of [-0.22, 0.22]) nut(d, at(r + out, 0.05, side), [0, 1, 0], 0.028);
      for (const side of [-1, 1])
        for (const out of [-0.12, 0.12])
          bolt(
            d,
            at(r + out, 0.24, side * 0.17),
            [-Math.sin(a) * side, 0, Math.cos(a) * side],
            0.024,
          );
    });
  }
}

/** Seat and outer back of a `roundBench` for the player. */
export function benchShape(b: Boxes, r: number, angle: number, half: number, floor: number): void {
  const wide = half / r;
  b.ring(0, 0, r, 0.27, angle - wide, angle + wide, 3, 0, floor + 0.45, true);
  b.ring(0, 0, r + 0.33, 0.06, angle - wide, angle + wide, 3, floor + 0.45, floor + 0.94);
}

/**
 * Curved bench of slats on cast frames around the middle of a site. `r` is the middle of the seat,
 * `back` the side of the back rest: 1 outside, -1 inside.
 */
export function roundBench(
  d: Draft,
  r: number,
  angle: number,
  half: number,
  floor: number,
  back: 1 | -1 | 0,
  seed: number,
): void {
  const at = (out: number, y: number, side: number): Vec3 => {
    const a = angle + side / r;
    return [Math.cos(a) * (r + out), floor + y, Math.sin(a) * (r + out)];
  };
  const steps = d.by(6, 2, 1, 1);
  const board = (
    out: number,
    y: number,
    wide: number,
    thick: number,
    lean: number,
    tone: number,
  ) => {
    wood(d, (seed + tone) % 1);
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    const e = d.lod ? 0 : 0.007;
    // Outline of the slat, seen along the bench
    const cut = (
      e
        ? [
            [-wide + e, -thick],
            [wide - e, -thick],
            [wide, -thick + e],
            [wide, thick - e],
            [wide - e, thick],
            [-wide + e, thick],
            [-wide, thick - e],
            [-wide, -thick + e],
          ]
        : [
            [-wide, -thick],
            [wide, -thick],
            [wide, thick],
            [-wide, thick],
          ]
    ).map(([u, v]): readonly [number, number] => [out + u! * c - v! * s, y + u! * s + v! * c]);
    const n = cut.length;
    d.grid(n, steps, true, (i, j, p) => {
      const [o, h] = cut[i % n]!;
      const side = -half + (2 * half * j) / steps;
      p.set(at(o, h, side));
      p[3] = side + tone;
      p[4] = (i / n) * (wide + thick) * 4;
    });
    for (const j of [0, steps]) {
      const side = -half + (2 * half * j) / steps;
      const p = (i: number): Vec3 => at(cut[i % n]![0], cut[i % n]![1], side);
      for (let i = 1; i + 2 < n + (n === 4 ? 1 : 0); i += 2) {
        if (j > 0) d.quad(p(0), p(i), p(i + 1), p(i + 2));
        else d.quad(p(0), p(i + 2), p(i + 1), p(i));
      }
    }
  };
  const count = d.by(5, 1, 1, 1);
  for (let k = 0; k < count; k++)
    board(-0.22 + (0.44 * (k + 0.5)) / count, 0.43, 0.22 / count - 0.007, 0.02, 0, k * 0.23);
  if (back)
    for (let k = 0; k < d.by(3, 1, 1, 1); k++)
      board(
        back * (0.27 + (d.lod ? 0.06 : k * 0.035)),
        d.lod ? 0.75 : 0.6 + k * 0.13,
        d.lod ? 0.17 : 0.053,
        0.013,
        back * 1.31,
        0.4 + k * 0.3,
      );
  if (d.lod > 1) return;
  const frames = Math.max(2, Math.round(half / 0.6) + 1);
  for (let k = 0; k < frames; k++) {
    const side = -half * 0.82 + (1.64 * half * k) / (frames - 1);
    const a = angle + side / r;
    const across: Vec3 = [-Math.sin(a), 0, Math.cos(a)];
    iron(d);
    if (d.lod) {
      d.tube([at(0, 0, side), at(0, 0.41, side)], 0.05, 3);
      continue;
    }
    const f = back || 1;
    pole(
      d,
      curve(
        [
          at(-f * 0.2, 0.01, side),
          at(-f * 0.22, 0.2, side),
          at(-f * 0.19, 0.375, side),
          at(0, 0.396, side),
          at(f * 0.19, 0.396, side),
          ...(back
            ? [at(f * 0.29, 0.6, side), at(f * 0.375, 0.92, side)]
            : [at(f * 0.22, 0.2, side), at(f * 0.2, 0.01, side)]),
        ],
        14,
      ),
      0.018,
      6,
      across,
    );
    if (back)
      pole(
        d,
        curve([at(f * 0.13, 0.392, side), at(f * 0.23, 0.24, side), at(f * 0.27, 0.01, side)], 6),
        0.018,
        6,
        across,
      );
    fine(d, () => {
      for (const out of [-f * 0.2, f * (back ? 0.27 : 0.2)]) {
        const [x, h, z] = at(out, 0, side);
        lathe(
          d,
          x,
          z,
          [
            [0.05, h - 0.02],
            [0.05, h + 0.01],
            [0.022, h + 0.02],
            [0.019, h + 0.05],
          ],
          9,
        );
      }
      brass(d);
      for (let q = 0; q < 5; q++) bolt(d, at(-0.176 + q * 0.088, 0.45, side), [0, 1, 0], 0.009);
    });
  }
}

/** Trestle of a water wheel: feet of steel, straps, wedges and the bearings of the axle. */
export function trestle(
  d: Draft,
  put: (along: number, side: number, y: number) => Vec3,
  angle: number,
  floor: number,
  axle: number,
): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  for (const side of [-1, 1]) {
    const out: Vec3 = [-s * side, 0, c * side];
    // Bearing block
    iron(d);
    const [x, , z] = put(0, side * 0.66, 0);
    slab(d, x, axle - 0.2, z, 0.3, axle - 0.12, 0.11, angle, { bevel: 0.012 });
    slab(d, x, axle - 0.12, z, 0.19, axle + 0.17, 0.09, angle, { bevel: 0.05 });
    fine(d, () => {
      steel(d);
      for (const along of [-0.24, 0.24])
        nut(d, put(along, side * 0.66, axle - 0.12), [0, 1, 0], 0.028);
      brass(d);
      // Oil cup
      lathe(
        d,
        x,
        z,
        [
          [0.03, axle + 0.16],
          [0.03, axle + 0.22],
          [0.016, axle + 0.235],
          [0, axle + 0.24],
        ],
        9,
      );
      nut(d, put(0, side * 0.75, axle), out, 0.06, 0.05);
      iron(d);
      for (const foot of [-1, 1]) {
        const [fx, , fz] = put(foot * 1.15, side * 0.713, 0);
        slab(d, fx, floor - 0.02, fz, 0.2, floor + 0.02, 0.16, angle, { bevel: 0.006 });
        steel(d);
        for (const a of [-0.15, 0.15])
          for (const b of [-0.11, 0.11])
            nut(d, put(foot * 1.15 + a, side * 0.713 + b, floor + 0.02), [0, 1, 0], 0.018);
        iron(d);
        // Strap where the cross bar meets the leg
        const [bx, , bz] = put(foot * 0.66, side * 0.67, 0);
        slab(d, bx, floor + 1.02, bz, 0.1, floor + 1.18, 0.11, angle, { bevel: 0.01 });
        bolt(d, put(foot * 0.66, side * 0.78, floor + 1.1), out, 0.025);
      }
    });
  }
}
