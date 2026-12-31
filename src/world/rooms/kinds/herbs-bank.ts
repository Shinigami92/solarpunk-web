import type { Random } from '../../random.ts';
import { basket, iron, orb, rope, slab } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { curve, face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { bog, HONEY } from './herbs-canal.ts';
import { bunch, iris, meadowsweet, mint, weed, type Dry } from './herbs-plants.ts';
import { bottle, dryJar, GLASS } from './herbs-stills.ts';
import { gathered, upright } from './herbs-things.ts';
import { enamel, FLAT, matt, toned, turned } from './kitchen-things.ts';
import { reedmace } from './study-marsh.ts';
import { posed } from './workshop-things.ts';

/** Basin of old bricks with water from the canal, and what grows at its bank. */
export function basin(x: number, z: number, turn: number, half: number): Piece {
  const [deep, top] = [1, 0.5];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top }],
    glow: { x: 0.75, y: 1.9, power: 1.6 },
    draw(d, rng) {
      const wall = 0.1;
      d.use('brick', [0.66, 0.72, 0.66], 0.3, 0.4);
      slab(d, deep - wall / 2, 0, 0, wall / 2, top - 0.05, half, 0, FLAT);
      for (const way of [-1, 1])
        slab(
          d,
          deep / 2 - 0.05,
          0,
          way * (half - wall / 2),
          deep / 2 - 0.05,
          top - 0.05,
          wall / 2,
          0,
          FLAT,
        );
      d.use('limestone', [0.7, 0.76, 0.7], 0.2, 0.4);
      slab(d, deep - wall / 2, top - 0.05, 0, wall / 2 + 0.025, top, half + 0.02, 0, {
        bevel: 0.014,
      });
      for (const way of [-1, 1])
        slab(
          d,
          deep / 2 - 0.06,
          top - 0.05,
          way * (half - wall / 2),
          deep / 2 - 0.06,
          top,
          wall / 2 + 0.02,
          0,
          { bevel: 0.014 },
        );
      const level = top - 0.1;
      d.use('ceramic', [0.05, 0.17, 0.16], 0, 0.3);
      d.grid(16, 5, false, (i, j, p) =>
        p.set([
          (1 - j / 5) * (deep - wall),
          level + 0.004 * Math.sin(i * 2.3 + j * 1.7),
          (1 - (i / 16) * 2) * (half - wall),
          0.5,
          1.5,
        ]),
      );
      // Leaves that swim
      for (let k = 0; k < 8; k++) {
        const [a, b, r] = [
          rng.range(0.3, 0.78),
          rng.range(-0.85, 0.85) * (half - 0.2),
          rng.range(0.05, 0.095),
        ];
        const cut = rng.next() * TAU;
        enamel(d, toned([0.2, 0.44, 0.18], rng.range(0.8, 1.25)));
        face(
          d,
          [
            [a, level + 0.008, b] as Vec3,
            ...Array.from({ length: 11 }, (_, i): Vec3 => {
              const t = cut - (0.06 + (i / 10) * 0.88) * TAU;
              return [a + Math.cos(t) * r, level + 0.009, b + Math.sin(t) * r];
            }),
          ].toReversed(),
          0,
          1,
          0,
        );
      }
      const MINT: Vec3 = [0.2, 0.42, 0.2];
      const MAUVE: Vec3 = [0.62, 0.42, 0.68];
      for (const [a, b, size] of [
        [0.22, -half + 0.3, 0.46],
        [0.5, -half + 0.42, 0.38],
        [0.2, -half + 0.74, 0.5],
        [0.24, 0.12, 0.44],
        [0.24, half - 0.98, 0.46],
        [0.52, half - 0.86, 0.36],
      ] as const)
        mint(d.at(a, level - 0.04, b, rng.next() * TAU), rng, size, MINT, 8, MAUVE);
      iris(d.at(0.2, level - 0.02, -0.36, 0), rng, 0.86);
      iris(d.at(0.26, level - 0.02, half - 0.36, 1), rng, 0.78);
      meadowsweet(d.at(0.18, level, half - 0.66, 0.4), rng, 1.08, 6, 0.24);
      meadowsweet(d.at(0.16, level, -half + 0.52, 1.4), rng, 0.98, 5, 0.22);
      reedmace(d, rng, 0.14, level - 0.02, 0.42, 1.24, { blades: 8, cobs: 3 });
      frog(d.at(deep - 0.045, top, 0.46, 0.5));
      // The ladle for the watering, and a jug that stands ready
      const pipe: Vec3[] = curve(
        [
          [0.02, 1.05, -0.02],
          [0.24, 1.08, -0.02],
          [0.34, 1.04, -0.02],
          [0.36, 0.95, -0.02],
        ],
        6,
      );
      brass(d);
      d.tube(pipe, 0.017, 7);
      d.use('ceramic', [0.5, 0.72, 0.74], 0, 0.3);
      d.tube(
        [
          [0.36, 0.95, -0.02],
          [0.365, 0.7, -0.02],
          [0.365, level, -0.02],
        ],
        (t) => 0.006 - 0.002 * t,
        5,
      );
      for (const r of [0.05, 0.1]) d.tube(hoop(0.365, level + 0.005, -0.02, r, 12), 0.0025, 3);
    },
  };
}

function frog(d: Draft): void {
  const skin = (tone: number): void => enamel(d, toned([0.28, 0.5, 0.14], tone));
  skin(1);
  orb(d, 0, 0.022, 0, 0.026, { tall: 0.85, sides: 8, rows: 5 });
  orb(d, 0.02, 0.036, 0, 0.018, { tall: 0.8, sides: 7, rows: 4 });
  skin(0.8);
  for (const way of [-1, 1]) {
    orb(d, -0.012, 0.012, way * 0.024, 0.015, { tall: 0.8, sides: 6, rows: 3 });
    orb(d, 0.018, 0.006, way * 0.02, 0.008, { tall: 0.7, sides: 5, rows: 3 });
  }
  matt(d, [0.05, 0.05, 0.04]);
  for (const way of [-1, 1]) orb(d, 0.024, 0.05, way * 0.012, 0.006, { sides: 5, rows: 3 });
}

/** Crates with what the gardeners found between the stones. They call it weeds. */
export function weeds(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.24, z: 0, hx: 0.24, hz: 0.52, top: 0.42 }],
    draw(d, rng) {
      for (const [k, y] of [0, 0.21].entries()) {
        const own = d.at(0.24, y, k ? -0.18 : 0, 0);
        const h = k ? 0.3 : 0.5;
        d.use('beam', [0.92, 0.78, 0.6], 0.3, 0.3 + k * 0.3);
        slab(own, 0, 0.01, 0, 0.21, 0.03, h, 0, FLAT);
        for (const way of [-1, 1]) {
          for (const at of [0.03, 0.115])
            slab(own, way * 0.215, at, 0, 0.008, at + 0.07, h, 0, FLAT);
          for (const at of [0.03, 0.115])
            slab(own, 0, at, way * h, 0.215, at + 0.07, 0.008, 0, FLAT);
        }
        matt(d, [0.2, 0.14, 0.09]);
        own.quad([-0.2, 0.13, -h], [-0.2, 0.13, h], [0.2, 0.13, h], [0.2, 0.13, -h]);
        const count = k ? 5 : 4;
        for (let i = 0; i < count; i++)
          weed(
            own.at(
              rng.range(-0.1, 0.1),
              0.13,
              k ? (i / (count - 1) - 0.5) * 0.48 : 0.2 + i * 0.09,
              i,
            ),
            rng,
            rng.range(0.24, 0.32),
          );
      }
    },
  };
}

/** A crock as high as a child's knee with the first meadowsweet of the year. */
export function crock(x: number, z: number, size: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.2, hz: 0.2, top: 0.6 },
    draw(d, rng) {
      const glaze: Vec3 = [0.1, 0.34, 0.4];
      enamel(d, glaze);
      turned(
        d,
        [0, 0, 0],
        [
          [0.13, 0],
          [0.19, 0.12],
          [0.2, 0.3],
          [0.13, 0.46],
          [0.14, 0.52],
          [0.12, 0.52],
          [0.1, 0.44],
        ],
        18,
        [toned(glaze, 0.6), glaze, glaze, HONEY, HONEY, HONEY, toned(glaze, 0.5)],
      );
      meadowsweet(d.at(0, 0.42, 0, 0), rng, size, 9, 0.38);
      mint(d.at(0, 0.44, 0, 1), rng, 0.4, [0.2, 0.42, 0.2], 5);
    },
  };
}

/** What she needs at the bank: boots, a cape against the rain and baskets. */
export function bankThings(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.15, z: 0, hx: 0.15, hz: 0.42, top: 0.36 }],
    draw(d, rng) {
      bog(d, 1.3, 0.4);
      slab(d, 0.014, 1.7, 0, 0.014, 1.79, 0.46, 0, { bevel: 0.005 });
      for (const b of [-0.3, 0.02, 0.32]) {
        iron(d);
        d.tube(
          [
            [0.02, 1.74, b],
            [0.08, 1.72, b],
            [0.095, 1.765, b],
          ],
          0.006,
          5,
        );
      }
      // Cape in the yellow of the iris, with deep folds and a hood
      const paint = (): void => void d.use('plaster', [0.8, 0.54, 0.09], 0.12, 0.3);
      d.sheet(
        18,
        6,
        0.008,
        (i, j, p) => {
          const u = 1 - (i / 18) * 2;
          const t = 1 - j / 6;
          const w = 0.055 + 0.2 * Math.min(1, t * 2.4) ** 0.6 + 0.03 * t;
          p[0] = 0.075 + 0.045 * (1 - u * u) + 0.034 * Math.sin(u * 14) * t ** 0.7;
          p[1] = 1.7 - t * (0.92 + 0.03 * Math.cos(u * 14));
          p[2] = -0.17 + u * w;
          p[3] = u * 0.3;
          p[4] = t;
        },
        paint,
        paint,
      );
      paint();
      orb(d, 0.095, 1.665, -0.17, 0.085, {
        tall: 1.25,
        sides: 9,
        rows: 6,
        shape: (t) => 1 - 0.35 * t,
      });
      matt(d, [0.34, 0.22, 0.05]);
      orb(d, 0.135, 1.63, -0.17, 0.055, { tall: 1.3, sides: 8, rows: 4 });
      gathered(d.at(0.14, 1.36, 0.32, Math.PI / 2), rng, 0.13, 'meadowsweet', 3);
      // Boots, still wet
      for (const way of [-1, 1]) {
        const boot = d.at(0.13, 0, 0.18 + way * 0.07, way * 0.12);
        enamel(boot, [0.07, 0.24, 0.2]);
        turned(
          boot,
          [-0.02, 0, 0],
          [
            [0.044, 0],
            [0.047, 0.1],
            [0.052, 0.3],
            [0.046, 0.3],
            [0.04, 0.2],
          ],
          10,
        );
        orb(boot, 0.055, 0.035, 0, 0.044, { tall: 0.8, sides: 8, rows: 4 });
        orb(boot, 0.015, 0.035, 0, 0.044, { tall: 0.8, sides: 8, rows: 4 });
      }
      basket(d, 0.17, 0, -0.2, 0.13, 0.17, 0.2, { sides: 14, rows: 5 });
      for (let k = 0; k < 4; k++)
        upright(
          d.at(0.17 + Math.cos(k * 1.6) * 0.06, 0.05, -0.2 + Math.sin(k * 1.6) * 0.06, k),
          rng,
          k % 2 ? 'mint' : 'meadowsweet',
          0.3,
        );
    },
  };
}

/** Shelf in the corner with jars of every size, and what she got as thanks for them. */
export function jarShelf(d: Draft, rng: Random, level: number, from: number, to: number): void {
  const wide = to - from;
  const kinds: readonly Dry[] = [
    'nettle',
    'meadowsweet',
    'mint',
    'marigold',
    'rose',
    'sage',
    'lavender',
    'yarrow',
  ];
  if (level < 0.2) {
    for (const b of [0.5])
      gathered(
        d.at(0.17, level, from + wide * b, 0.7),
        rng,
        Math.min(0.15, wide * 0.17),
        rng.pick(kinds),
        3,
      );
    return;
  }
  let at = from + 0.02;
  let k = rng.int(0, 7);
  while (at < to - 0.1) {
    const r = rng.range(0.048, 0.078);
    if (at + r * 2 > to - 0.01) break;
    const own = d.at(0.12 + rng.range(-0.01, 0.03), level, at + r, 0);
    if (k % 5 === 3) bottle(own, GLASS[k % 8]!, rng.range(0.2, 0.28), k);
    else dryJar(own, kinds[k % 8]!, r, rng.range(0.17, 0.27), k);
    at += r * 2 + rng.range(0.012, 0.03);
    k++;
  }
}

/** Net between two hooks below the ceiling, in which large leaves dry. */
export function netOfLeaves(room: Room, x: number, z: number, hx: number, hz: number): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      const roof = room.height - 0.2;
      const at = (u: number, v: number): Vec3 => [
        u * hx,
        roof - 0.42 * (1 - u * u) * (1 - v ** 4) - 0.03,
        v * hz,
      ];
      rope(d);
      const n = 8;
      for (let k = 0; k <= n; k++) {
        const t = (k / n) * 2 - 1;
        d.tube(
          Array.from({ length: 9 }, (_, i) => at(t, (i / 8) * 2 - 1)),
          0.0035,
          3,
        );
        d.tube(
          Array.from({ length: 9 }, (_, i) => at((i / 8) * 2 - 1, t)),
          0.0035,
          3,
        );
      }
      for (let k = 0; k < 9; k++) {
        const [u, v] = [rng.range(-0.55, 0.55), rng.range(-0.75, 0.75)];
        const [px, py, pz] = at(u, v);
        posed(d, [px, py + 0.05, pz], [0, 1, 0], [Math.cos(k * 2), 0.06, Math.sin(k * 2)], (own) =>
          bunch(own, rng, k % 3 ? 'nettle' : 'sage', 0.32),
        );
      }
    },
  };
}
