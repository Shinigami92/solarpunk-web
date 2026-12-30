import { orb, rod, slab, steel } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { bar, bend, ebony, loft, neck, plate, ribs, shaded, varnish } from './music-strings.ts';
import { UP, chip, cut, onWall, posed, round, shift } from './workshop-things.ts';

/** Guitar and lute, in the same upright frame of 1 m as the violins. */

const GUITAR = bend(
  [
    [0, 0],
    [0.004, 0.13],
    [0.03, 0.25],
    [0.1, 0.342],
    [0.2, 0.38],
    [0.32, 0.36],
    [0.45, 0.285],
    [0.57, 0.243],
    [0.69, 0.256],
    [0.82, 0.29],
    [0.92, 0.265],
    [0.98, 0.17],
    [1, 0],
  ],
  24,
);

const LUTE = bend(
  [
    [0, 0],
    [0.008, 0.13],
    [0.055, 0.24],
    [0.16, 0.31],
    [0.29, 0.325],
    [0.45, 0.285],
    [0.64, 0.195],
    [0.84, 0.095],
    [1, 0.05],
  ],
  18,
);

export interface PluckedLook {
  top: Vec3;
  sides: Vec3;
  strings: number;
  back?: boolean;
}

/** Guitar, or a ukulele if it is small and has four strings. */
export function guitar(d: Draft, { top: face, sides, strings, back = false }: PluckedLook): void {
  const deep = 0.195;
  varnish(d, face);
  plate(d, GUITAR, deep, 0, true, face, 0.22);
  varnish(d, sides);
  ribs(d, GUITAR, 0, deep, 0);
  if (back) plate(d, GUITAR, 0, 0.014, false, sides, 0.15);
  // Pale line around the front, and the ring around the hole
  d.use('ceramic', [0.9, 0.78, 0.55], 0.05, 0.3);
  ribs(d, GUITAR, deep - 0.012, deep + 0.0005, -0.002);
  const front = onWall(deep, 0.675, 0);
  varnish(d, shaded(sides, 0.8));
  cut(d, front, round(0, 0, 0.124, 22), 0.002);
  brass(d);
  cut(d, front, round(0, 0, 0.111, 22), 0.003);
  varnish(d, shaded(sides, 0.8));
  cut(d, front, round(0, 0, 0.104, 22), 0.004);
  d.use('ceramic', [0.02, 0.014, 0.01], 0, 0.3, 0.5);
  cut(d, front, round(0, 0, 0.09, 22), 0.005);
  varnish(d, shaded(sides, 0.8));
  slab(d, deep + 0.009, 0.255, 0, 0.012, 0.31, 0.19, 0, { bevel: 0.006 });
  // Neck, fingerboard with frets, and the head
  varnish(d, shaded(sides, 1.25));
  loft(d, [
    neck(0.985, deep + 0.004, 0.06, deep * 0.95),
    neck(1.03, deep + 0.004, 0.058, 0.08),
    neck(1.09, deep + 0.004, 0.056, 0.045),
    neck(1.66, deep + 0.004, 0.052, 0.042),
  ]);
  ebony(d);
  const board = deep + 0.019;
  loft(
    d,
    (
      [
        [0.79, board, 0],
        [0.791, board, 0.064],
        [1.66, board, 0.052],
        [1.661, board, 0],
      ] as const
    ).map(bar(0.017)),
  );
  brass(d);
  for (let k = 1; k <= 14; k++) {
    const y = 1.66 - 1.375 * (1 - 0.5 ** (k / 12));
    const w = 0.052 + (0.012 * (1.66 - y)) / 0.87;
    chip(d, [board + 0.004, y, 0], [0, 0, 1], UP, [w, 0.003, 0.0035]);
  }
  posed(d, [deep + 0.008, 1.66, 0], [0.978, 0.2085, 0], [-0.2085, 0.978, 0], (own) => {
    varnish(own, shaded(sides, 1.1));
    const h = 0.37;
    const line: Vec2[] = [
      [-0.052, 0],
      [0.052, 0],
      [0.074, 0.05],
      [0.07, h - 0.02],
      [0.03, h + 0.015],
      [0, h],
      [-0.03, h + 0.015],
      [-0.07, h - 0.02],
      [-0.074, 0.05],
    ];
    cut(own, onWall(-0.035, 0, 0), line, 0.035, { bevel: 0.005, back: true });
    const rows = strings / 2;
    for (let k = 0; k < rows; k++)
      for (const s of [-1, 1]) {
        const y = 0.09 + (k / Math.max(1, rows - 1)) * 0.21;
        brass(own);
        own.tube(
          [
            [-0.018, y, s * 0.06],
            [-0.018, y, s * 0.105],
          ],
          0.007,
          4,
        );
        rod(own, [-0.001, y, s * 0.035], [0.02, y, s * 0.035], 0.008, 5);
        own.use('ceramic', [0.9, 0.86, 0.74], 0, 0.3);
        orb(own, -0.018, y, s * 0.115, 0.02, { sides: 6, rows: 3 });
      }
  });
  steel(d);
  for (let k = 0; k < strings; k++) {
    const u = (k / (strings - 1)) * 2 - 1;
    d.tube(
      [
        [deep + 0.026, 0.285, u * 0.056],
        [board + 0.0115, 1.66, u * 0.043],
        [deep + 0.02, 1.75 + 0.16 * (1 - Math.abs(u)), u * 0.036],
      ],
      0.0022,
      3,
    );
  }
}

/** Lute with a back like half a pear, made of strips, and a head that is bent back. */
export function lute(d: Draft, { top: face, sides, strings }: PluckedLook, bent = true): void {
  const deep = 0.3;
  varnish(d, face);
  plate(d, LUTE, deep, 0, true, face, 0.16);
  // Strips of two kinds of wood
  const across = 18;
  varnish(d, sides);
  d.grid(
    across,
    LUTE.length - 1,
    false,
    (i, j, p) => {
      const [y, w] = LUTE[j]!;
      const t = (i / across) * Math.PI;
      p[0] = deep - Math.sin(t) * w * 0.94;
      p[1] = y;
      p[2] = -Math.cos(t) * w;
      p[3] = 0.55 + y * 0.03;
      p[4] = 1.5 + i * 0.003;
    },
    (i) => (Math.floor(i / 2) % 2 ? shaded(sides, 1.45) : shaded(sides, 0.8)),
  );
  // Rose of cut wood: a dark ground with rings and rays
  const front = onWall(deep, 0.61, 0);
  d.use('ceramic', [0.05, 0.03, 0.02], 0, 0.3, 0.6);
  cut(d, front, round(0, 0, 0.1, 20), 0.001);
  varnish(d, shaded(face, 0.72));
  const ring = (r: number, w: number): void => {
    for (let k = 0; k < 20; k++) {
      const [a, b] = [(k / 20) * Math.PI * 2, ((k + 1) / 20) * Math.PI * 2];
      const spot = (t: number, q: number): Vec3 =>
        shift(front, Math.cos(t) * q, Math.sin(t) * q, 0.0025).o;
      d.quad(spot(a, r - w), spot(a, r + w), spot(b, r + w), spot(b, r - w));
    }
  };
  ring(0.1, 0.008);
  ring(0.052, 0.005);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const spot = (r: number, o: number): Vec2 => [c * r - s * o, s * r + c * o];
    cut(d, front, [spot(0, 0), spot(0.05, -0.016), spot(0.096, 0), spot(0.05, 0.016)], 0.0022);
  }
  ebony(d);
  slab(d, deep + 0.008, 0.16, 0, 0.009, 0.19, 0.17, 0, { bevel: 0.004 });
  varnish(d, sides);
  loft(d, [
    neck(0.97, deep + 0.002, 0.06, 0.07),
    neck(1.05, deep + 0.002, 0.056, 0.05),
    neck(1.52, deep + 0.002, 0.048, 0.042),
  ]);
  ebony(d);
  loft(
    d,
    (
      [
        [0.82, deep + 0.012, 0],
        [0.821, deep + 0.012, 0.062],
        [1.52, deep + 0.012, 0.05],
        [1.521, deep + 0.012, 0],
      ] as const
    ).map(bar(0.012)),
  );
  d.use('ceramic', [0.9, 0.84, 0.66], 0, 0.3);
  for (let k = 1; k <= 7; k++) {
    const y = 1.52 - 1.34 * (1 - 0.5 ** (k / 12));
    chip(d, [deep + 0.014, y, 0], [0, 0, 1], UP, [0.05 + (1.52 - y) * 0.017, 0.0035, 0.0045]);
  }
  const lean = bent ? 1.15 : 0.18;
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  posed(d, [deep - 0.01, 1.515, 0], [c, s, 0], [-s, c, 0], (own) => {
    varnish(own, shaded(sides, 0.8));
    cut(
      own,
      onWall(-0.03, 0, 0),
      [
        [-0.046, 0],
        [0.046, 0],
        [0.03, 0.34],
        [-0.03, 0.34],
      ],
      0.045,
      { back: true },
    );
    for (let k = 0; k < strings; k++) {
      const [y, side] = [0.04 + (k / strings) * 0.29, k % 2 ? 1 : -1];
      ebony(own);
      own.tube(
        [
          [0, y, side * 0.03],
          [0, y, side * 0.1],
        ],
        0.006,
        4,
      );
      orb(own, 0, y, side * 0.112, 0.018, { sides: 5, rows: 3 });
    }
  });
  steel(d);
  for (let k = 0; k < strings; k++) {
    const u = (k / (strings - 1)) * 2 - 1;
    d.tube(
      [
        [deep + 0.02, 0.175, u * 0.075],
        [deep + 0.024, 1.52, u * 0.038],
      ],
      0.002,
      3,
    );
  }
}
