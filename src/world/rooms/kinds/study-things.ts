import { slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, disc, face, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { matt, glaze, kingfisher } from './study-animals.ts';
import { hanging, sheet } from './study-paper.ts';
import { ribbon, reedmace } from './study-marsh.ts';
import { snail } from './study-finds.ts';

/** Shelves, plants in pots, and footprints on the floor. */

const COVERS: readonly Vec3[] = [
  [0.14, 0.3, 0.26],
  [0.42, 0.14, 0.1],
  [0.12, 0.24, 0.36],
  [0.64, 0.46, 0.16],
  [0.72, 0.64, 0.5],
  [0.24, 0.34, 0.14],
  [0.12, 0.13, 0.17],
  [0.56, 0.28, 0.14],
];

/** What the shelves hold: mostly books, but also boxes, jars and rolled maps. */
export function collection(d: Draft, rng: Random, level: number, from: number, to: number): void {
  const deep = 0.32;
  const kind = level < 0.1 ? 1 : rng.int(0, 9);
  // Shelves show nothing but fronts and tops.
  const front = (a: number, b: number, low: number, high: number, x: number): void =>
    d.quad([x, low, b], [x, low, a], [x, high, a], [x, high, b]);
  const top = (a: number, b: number, y: number, x0: number, x1: number): void =>
    d.quad([x0, y, a], [x0, y, b], [x1, y, b], [x1, y, a]);
  if (kind === 1) {
    for (let z = from + 0.012; z + 0.2 < to; z += 0.216) {
      const x = deep - rng.range(0.025, 0.05);
      const high = level + rng.range(0.2, 0.26);
      matt(
        d,
        rng.pick([
          [0.34, 0.44, 0.38],
          [0.6, 0.5, 0.36],
          [0.46, 0.22, 0.16],
        ] as const),
      );
      front(z, z + 0.204, level, high, x);
      top(z, z + 0.204, high, 0.04, x);
      sheet(d, hanging(x, high - 0.08, z + 0.102), 0.11, 0.05);
      brass(d);
      front(z + 0.082, z + 0.122, level + 0.05, level + 0.064, x + 0.001);
    }
    return;
  }
  if (kind === 2) {
    for (let z = from + 0.08; z < to - 0.05; z += 0.15) {
      const tall = rng.range(0.14, 0.22);
      const jar = (tint: Vec3, profile: readonly (readonly [number, number])[]): void => {
        glaze(d, tint);
        lathe(
          d,
          0.18,
          z,
          profile.map(([r, h]) => [r, level + h] as const),
          8,
          { plain: true },
        );
      };
      const inside: Vec3 = rng.pick([
        [0.6, 0.5, 0.32],
        [0.24, 0.38, 0.16],
        [0.7, 0.64, 0.5],
        [0.3, 0.42, 0.44],
      ] as const);
      jar(inside, [
        [0.052, 0],
        [0.055, tall * 0.7],
      ]);
      // The empty part of the glass is pale.
      jar(
        [0.7, 0.82, 0.78],
        [
          [0.055, tall * 0.7],
          [0.042, tall],
        ],
      );
      jar(
        [0.5, 0.32, 0.18],
        [
          [0.045, tall],
          [0.045, tall + 0.025],
          [0, tall + 0.027],
        ],
      );
    }
    return;
  }
  if (kind === 3) {
    const r = 0.036;
    const middle = (from + to) / 2;
    const paper = [0.86 * rng.range(0.9, 1.1), 0.82, 0.66] as const;
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 6 - row; k++) {
        const z = middle + (k - (5 - row) / 2) * r * 2.03;
        const y = level + r + row * r * 1.75;
        const end = deep - rng.range(0.02, 0.06);
        const roll: Vec3[] = [
          [0.05, y, z],
          [end, y, z],
        ];
        matt(d, paper);
        d.tube(roll, r, 7);
        matt(d, [0.42, 0.34, 0.24]);
        d.tube([[end - 0.001, y, z], roll[1]!], (t) => r * (1 - t), 7);
      }
    return;
  }
  const end = rng.chance(0.4) ? from + (to - from) * rng.range(0.55, 0.8) : to;
  let z = from;
  while (z < end - 0.03) {
    const thick = Math.min(end - z, rng.range(0.024, 0.062));
    const high = level + 0.3 * rng.range(0.68, 0.98);
    const x = deep - rng.range(0.05, 0.085);
    const [a, b] = [z + 0.001, z + thick - 0.001];
    const tone = rng.range(0.75, 1.25);
    const cover = rng.pick(COVERS);
    matt(d, [cover[0] * tone, cover[1] * tone, cover[2] * tone]);
    front(a, b, level, high, x);
    // The last book of a row shows its side.
    if (z + thick >= end - 0.03)
      d.quad([0.05, level, b], [x, level, b], [x, high, b], [0.05, high, b]);
    if (level < 1.6) {
      matt(d, [0.86, 0.8, 0.66]);
      top(a, b, high, x - 0.17, x);
    }
    if (rng.chance(0.4)) {
      matt(d, [0.92, 0.76, 0.46]);
      const h = level + (high - level) * rng.range(0.6, 0.78);
      front(a, b, h, h + 0.018, x + 0.0012);
    }
    z += thick;
  }
  if (to - end < 0.2 || level < 0.8 || level > 1.6) return;
  const own = d.at(0.2, level, (end + to) / 2, rng.range(-0.3, 0.3));
  if (kind < 6) {
    wood(own, 0.6);
    slab(own, 0, 0, 0, 0.05, 0.02, 0.07, 0, { bevel: 0 });
    kingfisher(own.at(0, 0.03, 0, 0.9), 0.95);
  } else snail(own, -0.07, 0, 0, 0.5, 0.19, [0.86, 0.72, 0.52]);
}

/** Large flower pot with papyrus, which likes wet feet. */
export function papyrus(x: number, z: number, tall: number, tint: Vec3): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.24, hz: 0.24, top: 0.9 },
    draw(d, rng) {
      glaze(d, tint);
      lathe(
        d,
        0,
        0,
        [
          [0.17, 0],
          [0.24, 0.12],
          [0.26, 0.3],
          [0.235, 0.4],
          [0.25, 0.43],
          [0.225, 0.43],
          [0.21, 0.38],
        ],
        22,
        { plain: true },
      );
      glaze(d, [0.03, 0.08, 0.07]);
      disc(d, 0, 0.385, 0, 0.215, 18);
      for (let k = 0; k < 10; k++) {
        const a = k * 2.4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const r = 0.13 * Math.sqrt(k / 11);
        const high = tall * rng.range(0.7, 1);
        const lean = high * (0.05 + 0.17 * (k / 11));
        const top: Vec3 = [c * (r + lean), high, s * (r + lean)];
        const g = rng.range(0.85, 1.2);
        glaze(d, [0.24 * g, 0.42 * g, 0.13 * g]);
        d.tube(
          [[c * r, 0.37, s * r], [c * (r + lean * 0.35), high * 0.6, s * (r + lean * 0.35)], top],
          0.0065,
          5,
        );
        const rays = 12;
        for (let i = 0; i < rays; i++) {
          const b = (i / rays) * TAU + k;
          const long = 0.2 * rng.range(0.75, 1.1);
          const [e, f] = [Math.cos(b), Math.sin(b)];
          const up = i % 2 ? 0.45 : 0.75;
          ribbon(
            d,
            [
              top,
              [top[0] + e * long * 0.6, top[1] + long * up * 0.8, top[2] + f * long * 0.6],
              [top[0] + e * long, top[1] + long * (up - 0.45), top[2] + f * long],
            ],
            [-f, 0, e],
            (t) => 0.007 * (1 - t) + 0.0012,
            (t) => [0.28 * g + 0.12 * t, 0.5 * g + 0.05 * t, 0.14 * g],
          );
        }
      }
    },
  };
}

/** Vase with reed mace. */
export function vase(d: Draft, rng: Random, x: number, y: number, z: number, tint: Vec3): void {
  glaze(d, tint);
  lathe(
    d,
    x,
    z,
    [
      [0.05, y],
      [0.085, y + 0.06],
      [0.09, y + 0.14],
      [0.05, y + 0.25],
      [0.056, y + 0.28],
      [0.046, y + 0.275],
    ],
    16,
    { plain: true },
  );
  reedmace(d, rng, x, y + 0.2, z, 0.72, { blades: 7, cobs: 4, spread: 0.035 });
}

/** Jars with cuttings of water plants for the board of a window. */
export function cuttings(d: Draft, rng: Random, count: number): void {
  for (let k = 0; k < count; k++) {
    const z = (k - (count - 1) / 2) * 0.17 + rng.range(-0.02, 0.02);
    const tall = rng.range(0.11, 0.15);
    glaze(
      d,
      rng.pick([
        [0.42, 0.66, 0.6],
        [0.5, 0.7, 0.56],
        [0.36, 0.58, 0.62],
      ] as const),
    );
    lathe(
      d,
      0,
      z,
      [
        [0.036, 0],
        [0.042, 0.008],
        [0.042, tall - 0.03],
        [0.03, tall - 0.012],
        [0.034, tall],
      ],
      10,
      { plain: true },
    );
    glaze(d, [0.08, 0.2, 0.16]);
    disc(d, 0, tall - 0.004, z, 0.033, 10);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + k;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const long = rng.range(0.12, 0.22);
      const g = rng.range(0.8, 1.2);
      ribbon(
        d,
        [
          [0, tall - 0.01, z],
          [c * 0.02, tall + long * 0.6, z + s * 0.02],
          [c * 0.055, tall + long * 0.85, z + s * 0.055],
          [c * 0.1, tall + long * 0.72, z + s * 0.1],
        ],
        [-s, 0, c],
        (t) => 0.004 + 0.016 * Math.sin(Math.PI * t ** 1.4),
        (t) => [0.22 * g + 0.1 * t, 0.46 * g, 0.14 * g],
      );
    }
  }
}

/** Footprints in white paint on the boards: who walked here, and where to? */
export function tracks(
  points: readonly (readonly [x: number, z: number])[],
  who: 'heron' | 'duck' | 'otter',
): Piece {
  const [step, side, size] = {
    heron: [0.42, 0.05, 0.1],
    duck: [0.2, 0.055, 0.075],
    otter: [0.3, 0.06, 0.06],
  }[who] as [number, number, number];
  return {
    x: 0,
    z: 0,
    draw(d) {
      const way = curve(
        points.map(([x, z]): Vec3 => [x, 0, z]),
        90,
      );
      matt(d, [0.88, 0.86, 0.74]);
      let gone = 0;
      let foot = 1;
      for (let k = 1; k < way.length; k++) {
        const [a, b] = [way[k - 1]!, way[k]!];
        gone += Math.hypot(b[0] - a[0], b[2] - a[2]);
        if (gone < step) continue;
        gone -= step;
        foot = -foot;
        const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
        const [c, s] = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
        const at = (u: number, v: number): Vec3 => [
          b[0] + c * u * size - s * (v * size + foot * side),
          0.003,
          b[2] + s * u * size + c * (v * size + foot * side),
        ];
        const toe = (angle: number, long: number, from = 0): void => {
          const [e, f] = [Math.cos(angle), Math.sin(angle)];
          face(
            d,
            [
              at(e * from, f * from),
              at(e * long * 0.6 + f * 0.09, f * long * 0.6 - e * 0.09),
              at(e * long, f * long),
              at(e * long * 0.6 - f * 0.09, f * long * 0.6 + e * 0.09),
            ],
            0,
            1,
            0,
          );
        };
        const round = (u: number, v: number, r: number): void =>
          face(
            d,
            Array.from({ length: 6 }, (_, i) =>
              at(u + Math.cos((i / 6) * TAU) * r, v + Math.sin((i / 6) * TAU) * r * 1.2),
            ),
            0,
            1,
            0,
          );
        if (who === 'heron') {
          for (const angle of [-0.62, 0, 0.62]) toe(angle, 1);
          toe(Math.PI + foot * 0.15, 0.75);
        } else if (who === 'duck')
          face(
            d,
            (
              [
                [0, 0],
                [0.86, -0.62],
                [0.74, -0.24],
                [1, 0],
                [0.74, 0.24],
                [0.86, 0.62],
              ] as const
            ).map(([u, v]) => at(u, v)),
            0,
            1,
            0,
          );
        else {
          round(0, 0, 0.34);
          for (const angle of [-1, -0.5, 0, 0.5, 1])
            round(Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, 0.15);
        }
      }
    },
  };
}
