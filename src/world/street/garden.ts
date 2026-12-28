import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { blooms, book } from './goods.ts';
import { bolt, chalk, fine, iron, orb, plank, rod, rope, slab, slate, strokes } from './craft.ts';
import { brass, wood } from './kinds.ts';
import { curve, lathe, pole, TAU, type Profile } from './shapes.ts';

/** Doors of greenhouses and small parts of hives, pergolas and sun decks, seen from close by. */

/** Door of a greenhouse in its frame: rails, hinges, handle and a sign. */
export function greenhouseDoor(d: Draft, x: number, seed: number): void {
  wood(d, seed + 0.5);
  const at = (y: number, z: number): Vec3 => [x, y, z];
  for (const z of [-0.42, 0.42]) plank(d, at(0.06, z), at(2.03, z), 0.08, 0.035, [1, 0, 0]);
  for (const [y, high] of [
    [0.12, 0.13],
    [1.0, 0.08],
    [1.99, 0.08],
  ] as const)
    plank(d, at(y, 0.38), at(y, -0.38), high, 0.033, [1, 0, 0]);
  fine(d, () => {
    d.use('timber', [0.5, 0.92, 0.86], 0.25, seed);
    slab(d, x - 0.004, 0.17, 0, 0.009, 0.97, 0.385, 0, { bevel: 0 });
    iron(d);
    for (const y of [0.35, 1.8]) {
      slab(d, x + 0.02, y - 0.02, 0.36, 0.004, y + 0.02, 0.13, 0, { bevel: 0.001 });
      for (const z of [0.27, 0.36, 0.44]) bolt(d, [x + 0.024, y, z], [1, 0, 0], 0.008);
    }
    brass(d);
    d.tube(
      curve(
        [
          [x + 0.018, 1.0, -0.42],
          [x + 0.07, 1.02, -0.42],
          [x + 0.07, 1.16, -0.42],
          [x + 0.018, 1.18, -0.42],
        ],
        8,
      ),
      0.009,
      6,
    );
    slate(d);
    slab(d, x + 0.03, 1.42, 0, 0.005, 1.62, 0.17, 0, { bevel: 0.002 });
    chalk(d);
    strokes(
      d,
      { o: [x + 0.036, 1.52, 0], right: [0, 0, -1], up: [0, 1, 0] },
      [
        [
          [0, -0.07],
          [0, 0.02],
          [-0.05, 0.065],
          [-0.075, 0.03],
          [0, -0.01],
          [0.075, 0.03],
          [0.05, 0.065],
          [0, 0.02],
        ],
      ],
      0.004,
    );
    rope(d);
    for (const z of [-0.12, 0.12])
      d.tube(
        [
          [x + 0.03, 1.62, z],
          [x + 0.02, 1.74, 0],
        ],
        0.003,
        3,
      );
  });
}

/** Hexagonal hive of stacked boxes on a bench, whose top is at `low`. */
export function hive(d: Draft, z: number, boxes: readonly Vec3[], seed: number, low: number): void {
  let y = low;
  const r = 0.27;
  // Distance from the middle to a side, which looks to the front
  const flat = r * Math.cos(Math.PI / 6);
  const ring = (cut: Profile): void => lathe(d, 0, z, cut, 6, { sharp: true });
  for (const [j, tint] of boxes.entries()) {
    d.use('timber', tint, 0.25, (seed + j * 0.31) % 1);
    ring([
      [r, y],
      [r, y + 0.238],
      [r - 0.012, y + 0.25],
    ]);
    fine(d, () => {
      // Grips in the sides, a strap with a clip and the corner boards
      d.use('iron', [0.12, 0.1, 0.08], 0, 0.3);
      for (const a of [Math.PI / 3, -Math.PI / 3, Math.PI])
        slab(
          d,
          Math.cos(a) * (flat - 0.002),
          y + 0.12,
          z + Math.sin(a) * (flat - 0.002),
          0.004,
          y + 0.145,
          0.055,
          a,
          { bevel: 0 },
        );
      d.use('timber', [tint[0] * 1.12, tint[1] * 1.12, tint[2] * 1.12], 0.2, 0.7);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        rod(
          d,
          [Math.cos(a) * r, y + 0.004, z + Math.sin(a) * r],
          [Math.cos(a) * r, y + 0.236, z + Math.sin(a) * r],
          0.013,
          5,
        );
      }
      for (const b of [-0.1, 0.1]) {
        brass(d);
        bolt(d, [flat + 0.001, y + 0.205, z + b], [1, 0, 0], 0.008);
      }
    });
    y += 0.255;
  }
  d.use('copper', [1, 0.9, 0.8], 0.3, seed);
  ring([
    [r + 0.03, y - 0.04],
    [r + 0.045, y - 0.04],
    [r + 0.045, y + 0.02],
    [0.02, y + 0.17],
    [0, y + 0.17],
  ]);
  fine(d, () => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      rod(
        d,
        [Math.cos(a) * (r + 0.04), y + 0.024, z + Math.sin(a) * (r + 0.04)],
        [Math.cos(a) * 0.02, y + 0.174, z + Math.sin(a) * 0.02],
        0.007,
        5,
      );
    }
    brass(d);
    orb(d, 0, y + 0.19, z, 0.026);
    // Way in with a landing board, and a number
    d.use('iron', [0.08, 0.07, 0.06], 0, 0.3);
    slab(d, flat, low + 0.014, z, 0.003, low + 0.036, 0.075, 0, { bevel: 0 });
    wood(d, seed);
    slab(d, flat + 0.055, low - 0.004, z, 0.06, low + 0.01, 0.11, 0, { bevel: 0.003 });
    d.use('ceramic', [0.95, 0.92, 0.82], 0.05, 0.3);
    slab(d, flat + 0.002, low + 0.09, z, 0.004, low + 0.17, 0.04, 0, { bevel: 0.002 });
    d.use('plaster', [0.14, 0.12, 0.1], 0, 0.3);
    const marks = 1 + Math.floor(seed * 4);
    strokes(
      d,
      { o: [flat + 0.0068, low + 0.13, z], right: [0, 0, -1], up: [0, 1, 0] },
      Array.from({ length: marks }, (_, k) => {
        const u = (k - (marks - 1) / 2) * 0.014;
        return [
          [u, -0.022],
          [u, 0.022],
        ] as const;
      }),
      0.0025,
    );
    // Some bees sit at the way in.
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + seed * 9;
      const [bx, bz] = [flat + 0.05 + Math.cos(a) * 0.035, z + Math.sin(a) * 0.075];
      d.use('plaster', k % 2 ? [0.12, 0.08, 0.03] : [0.62, 0.36, 0.06], 0, 0.3);
      orb(d, bx, low + 0.016, bz, 0.0075, { tall: 0.8, sides: 5, rows: 3 });
    }
  });
}

/** Steel shoes and clamps at the crossings of a pergola. */
export function pergolaParts(
  d: Draft,
  frames: readonly number[],
  wide: number,
  beams: readonly (readonly [number, number])[],
): void {
  fine(d, () => {
    for (const z of frames) {
      for (const side of [-1, 1]) {
        iron(d);
        const x = side * (wide + 0.012);
        lathe(
          d,
          x,
          z,
          [
            [0.13, -0.05],
            [0.13, 0.012],
            [0.12, 0.02],
            [0.074, 0.024],
            [0.068, 0.19],
            [0.05, 0.2],
          ],
          12,
        );
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + 0.8;
          bolt(d, [x + Math.cos(a) * 0.1, 0.02, z + Math.sin(a) * 0.1], [0, 1, 0], 0.012);
        }
        bolt(d, [x + side * 0.068, 0.11, z], [side, 0, 0], 0.011);
      }
      brass(d);
      for (const [x, y] of beams) {
        rod(d, [x, y, z - 0.035], [x, y, z + 0.035], 0.041, 8);
        bolt(d, [x, y + 0.041, z], [0, 1, 0], 0.01);
      }
    }
  });
}

/** Wooden frame, wheels and head rest of a sun lounger whose cloth follows `at`. */
export function loungerFrame(
  d: Draft,
  z: number,
  h: number,
  tint: Vec3,
  at: (t: number) => readonly [x: number, y: number],
): void {
  const half = 0.315;
  // Bent side rails
  for (const side of [-1, 1]) {
    wood(d, 0.3 + side * 0.2);
    pole(
      d,
      Array.from({ length: 13 }, (_, i): Vec3 => {
        const [x, y] = at(i / 12);
        return [x, y + 0.012, z + side * half];
      }),
      0.026,
      6,
      [0, 0, 1],
    );
    for (const [x, t, lean] of [
      [0.95, 0.15, 0.06],
      [-0.2, 0.74, -0.08],
    ] as const)
      plank(
        d,
        [x + lean, h, z + side * (half - 0.03)],
        [x, at(t)[1], z + side * (half - 0.03)],
        0.05,
        0.032,
        [0, 0, 1],
        { bevel: 0.004 },
      );
  }
  fine(d, () => {
    wood(d, 0.4);
    for (const [x, y] of [
      [0.98, h + 0.15],
      [-0.24, h + 0.13],
    ] as const)
      rod(d, [x, y, z - half + 0.03], [x, y, z + half - 0.03], 0.016);
    brass(d);
    for (const side of [-1, 1])
      for (const t of [0.15, 0.74]) {
        const [x, y] = at(t);
        bolt(d, [x, y + 0.012, z + side * (half + 0.026)], [0, 0, side], 0.013);
      }
    // Roll for the head, held by two loops
    d.use('fabric', tint, 0.1, 0.6);
    const [x, y] = at(0.93);
    const q = (b: number): Vec3 => [x + 0.035, y + 0.105, z + b];
    d.tube(
      [q(-0.232), q(-0.228), q(-0.19), q(0), q(0.19), q(0.228), q(0.232)],
      (t) => (t === 0 || t === 1 ? 0 : t < 0.1 || t > 0.9 ? 0.036 : 0.055),
      10,
    );
    d.use('plaster', [0.95, 0.88, 0.72], 0.1, 0.3);
    for (const b of [-0.2, 0.2]) {
      const [cx, cy, cz] = q(b);
      d.tube(
        Array.from({ length: 11 }, (_, i): Vec3 => [
          cx + Math.cos((i / 10) * TAU) * 0.054,
          cy + Math.sin((i / 10) * TAU) * 0.054,
          cz,
        ]),
        0.004,
        3,
      );
    }
  });
}

/** What lies on the small table of a sun deck: a jug, a glass and a book. */
export function deckTable(d: Draft, rng: Random, x: number, y: number): void {
  fine(d, () => {
    brass(d);
    lathe(
      d,
      x,
      0,
      [
        [0.13, y - 0.42],
        [0.13, y - 0.405],
        [0.05, y - 0.39],
        [0.034, y - 0.36],
      ],
      14,
    );
    d.use('ceramic', [0.16, 0.5, 0.48], 0.05, 0.3);
    lathe(
      d,
      x - 0.07,
      0.05,
      (
        [
          [0.038, 0],
          [0.052, 0.04],
          [0.05, 0.09],
          [0.03, 0.14],
          [0.036, 0.165],
          [0.03, 0.16],
          [0, 0.1],
        ] as const
      ).map(([r, h]) => [r, y + h] as const),
      14,
      { plain: true },
    );
    blooms(d, rng, [x - 0.07, y + 0.12, 0.05], 0.06, 0.16, [0.95, 0.62, 0.16], 5);
    d.use('ceramic', [0.95, 0.93, 0.88], 0.02, 0.3);
    lathe(
      d,
      x + 0.06,
      0.09,
      (
        [
          [0.022, 0],
          [0.031, 0.02],
          [0.034, 0.075],
          [0.029, 0.075],
          [0, 0.03],
        ] as const
      ).map(([r, h]) => [r, y + h] as const),
      12,
      { plain: true },
    );
    book(d, x + 0.05, y, -0.1, [0.15, 0.024, 0.11], [0.86, 0.32, 0.2], 0.5);
  });
}
