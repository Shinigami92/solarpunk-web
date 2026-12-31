import type { Random } from '../../random.ts';
import { fine, orb, rod, slab, strokes } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  CORAL,
  CREAM,
  flat,
  glaze,
  matt,
  mix,
  panel,
  shade,
  SKY,
  turned,
  LEAF,
} from './home-things.ts';
import { nameStick } from './school-things.ts';
import { hanging, INK, scribble, sheet } from './study-paper.ts';
import { clay } from './seeds-plants.ts';

/** Every child here has planted a tree. The class measures, draws and presses whatever grows on them. */

/** Paper strip from the floor to the ceiling and on along it: a tree is measured here each spring. */
export function treeRuler(x: number, z: number, turn: number, height: number, more: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      matt(d, [0.96, 0.92, 0.8]);
      panel(d, 0.004, 0.1, height - 0.003, 0.13, -0.13);
      d.quad(
        [0.004, height - 0.004, -0.13],
        [more, height - 0.02, -0.13],
        [more, height - 0.02, 0.13],
        [0.004, height - 0.004, 0.13],
      );
      const wall = hanging(0.005, 0, 0);
      const roof = {
        o: [0, height - 0.006, 0] as Vec3,
        right: [0, 0, -1] as Vec3,
        up: [1, -0.012, 0] as Vec3,
      };
      matt(d, [0.36, 0.24, 0.14]);
      const trunk = (b: typeof roof, from: number, to: number, w0: number, w1: number): void => {
        strokes(
          d,
          b,
          [
            Array.from({ length: 11 }, (_, k): Vec2 => [
              0.02 * Math.sin(k * 0.9 + from),
              from + ((to - from) * k) / 10,
            ]),
          ],
          (w0 + w1) / 2,
        );
      };
      trunk(wall, 0.1, height * 0.5, 0.034, 0.028);
      trunk(wall, height * 0.48, height, 0.026, 0.02);
      trunk(roof, 0, more * 0.8, 0.018, 0.012);
      const leaf = (b: typeof roof, a: number, y: number, size: number): void => {
        matt(
          d,
          shade(
            rng.pick<Vec3>([
              [0.3, 0.5, 0.2],
              [0.42, 0.58, 0.2],
              [0.18, 0.42, 0.26],
            ]),
            rng.range(0.9, 1.12),
          ),
        );
        strokes(
          d,
          b,
          [
            [
              [a, y],
              [a + (a > 0 ? size : -size), y + size * 0.55],
            ],
          ],
          size * 0.3,
        );
      };
      for (let k = 0; k < 26; k++)
        leaf(wall, k % 2 ? 0.03 : -0.03, 0.5 + k * 0.1, rng.range(0.05, 0.085));
      for (let k = 0; k < 16; k++)
        leaf(roof, k % 2 ? 0.02 : -0.02, 0.08 + (k / 16) * more * 0.85, rng.range(0.05, 0.085));
      matt(d, INK);
      const marks: Vec2[][] = [];
      for (let y = 0.2; y < height - 0.05; y += 0.1)
        marks.push([
          [-0.128, y],
          [Math.round(y * 10) % 5 === 0 ? -0.07 : -0.1, y],
        ]);
      strokes(d, wall, marks, 0.0025);
      for (const [k, y] of [0.42, 0.83, 1.3, 1.86, 2.44].entries()) {
        matt(d, ACCENTS[k % ACCENTS.length] as Vec3);
        strokes(
          d,
          wall,
          [
            [
              [-0.05, y],
              [0.125, y],
            ],
            ...scribble(rng, 0.045, y + 0.012, 0.07, 0.018),
          ],
          0.003,
        );
      }
      matt(d, CORAL);
      strokes(
        d,
        roof,
        [
          [
            [-0.12, more * 0.86],
            [0.12, more * 0.86],
          ],
          ...scribble(rng, -0.1, more * 0.9, 0.18, 0.035),
        ],
        0.004,
      );
      void mix;
    },
  };
}

type Leaf = 'oak' | 'ginkgo' | 'maple' | 'birch' | 'willow' | 'chestnut';

/** Outline of a leaf with its stalk at the origin, 1 tall. */
function outline(kind: Leaf): Vec2[][] {
  const mirrored = (half: readonly Vec2[]): Vec2[] => [
    ...half,
    ...half
      .slice(1, -1)
      .toReversed()
      .map(([a, b]): Vec2 => [-a, b]),
  ];
  const lens = (long: number, wide: number, lean: number): Vec2[] => {
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    const half = Array.from({ length: 8 }, (_, k): Vec2 => {
      const t = k / 7;
      return [wide * Math.sin(Math.PI * t ** 0.8), 0.12 + t * long];
    });
    return mirrored(half).map(([a, b]): Vec2 => [a * c + b * s, b * c - a * s]);
  };
  if (kind === 'oak')
    return [
      mirrored([
        [0, 0.12],
        [0.12, 0.2],
        [0.08, 0.3],
        [0.22, 0.36],
        [0.13, 0.48],
        [0.3, 0.58],
        [0.17, 0.7],
        [0.24, 0.84],
        [0.1, 0.9],
        [0, 1],
      ]),
    ];
  if (kind === 'maple')
    return [
      mirrored([
        [0, 0.14],
        [0.24, 0.12],
        [0.2, 0.24],
        [0.48, 0.34],
        [0.38, 0.44],
        [0.46, 0.62],
        [0.26, 0.56],
        [0.2, 0.62],
        [0.24, 0.8],
        [0.12, 0.76],
        [0, 1],
      ]),
    ];
  if (kind === 'ginkgo')
    return [
      mirrored([
        [0, 0.36],
        [0.2, 0.56],
        [0.44, 0.68],
        [0.42, 0.82],
        [0.26, 0.92],
        [0.06, 0.93],
        [0, 0.72],
      ]),
    ];
  if (kind === 'birch') return [lens(0.8, 0.3, 0)];
  if (kind === 'willow') return [lens(0.86, 0.09, 0.1), lens(0.6, 0.07, -0.7)];
  return [-1.5, -0.75, 0, 0.75, 1.5].map((lean) => lens(0.72 - Math.abs(lean) * 0.14, 0.12, lean));
}

/** Sheets with pressed leaves, one from every street where a tree of the class stands. */
export function pressedLeaves(
  x: number,
  y: number,
  z: number,
  turn: number,
  [columns, rows]: Vec2,
): Piece {
  const kinds: readonly Leaf[] = ['oak', 'ginkgo', 'maple', 'birch', 'willow', 'chestnut'];
  const tints: readonly Vec3[] = [
    [0.42, 0.5, 0.16],
    [0.86, 0.66, 0.16],
    [0.72, 0.24, 0.1],
    [0.3, 0.44, 0.2],
    [0.76, 0.48, 0.16],
  ];
  const [wide, high] = [0.3, 0.38];
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      for (let row = 0; row < rows; row++) {
        const h = ((rows - 1) / 2 - row) * (high + 0.07);
        // Each row hangs on a string with pegs.
        matt(d, [0.5, 0.42, 0.3]);
        const long = (columns * (wide + 0.06)) / 2;
        rod(
          d,
          [0.014, h + high / 2 - 0.012, -long],
          [0.014, h + high / 2 - 0.012, long],
          0.0025,
          4,
        );
        for (let k = 0; k < columns; k++) {
          const n = row * columns + k;
          const at = ((columns - 1) / 2 - k) * (wide + 0.06) + rng.range(-0.012, 0.012);
          const lean = rng.range(-0.035, 0.035);
          sheet(
            d,
            hanging(0.005, h, at, lean),
            wide,
            high,
            n % 4 === 1 ? [0.9, 0.86, 0.74] : CREAM,
          );
          const board = hanging(0.0062, h, at, lean);
          const size = 0.24;
          const put = ([a, b]: Vec2): Vec3 => {
            const [u, v] = [a * size, b * size - 0.1];
            const { o, right, up } = board;
            return [0, 1, 2].map((i) => o[i]! + right[i]! * u + up[i]! * v) as unknown as Vec3;
          };
          const tint = shade(tints[(n * 2 + row) % tints.length]!, rng.range(0.85, 1.12));
          matt(d, tint);
          const kind = kinds[(n * 5 + row) % kinds.length]!;
          const parts = outline(kind);
          for (const part of parts) face(d, part.map(put), 1, 0, 0);
          fine(d, () => {
            matt(d, shade(tint, 0.62));
            const veins: Vec2[][] = [
              [
                [0, -0.1],
                [0, size * (kind === 'ginkgo' ? 0.4 : 0.92) - 0.1],
              ],
            ];
            if (parts.length === 1 && kind !== 'ginkgo')
              for (const t of [0.3, 0.48, 0.64])
                for (const s of [-1, 1])
                  veins.push([
                    [0, t * size - 0.1],
                    [s * 0.13 * size * (1.4 - t), (t + 0.13) * size - 0.1],
                  ]);
            strokes(
              d,
              { ...board, o: [board.o[0] + 0.0006, board.o[1], board.o[2]] },
              veins,
              0.0016,
            );
            matt(d, INK);
            strokes(d, board, scribble(rng, -0.1, -high / 2 + 0.025, 0.2, 0.018), 0.0016);
            wood(d, 0.5);
            slab(d, 0.014, h + high / 2 - 0.03, at, 0.006, h + high / 2 + 0.014, 0.006, 0, flat);
          });
        }
      }
    },
  };
}

/** Low shelf with a box for everybody. What nobody can put away stands on top of it. */
export function cubbies(
  x: number,
  z: number,
  turn: number,
  count: number,
  tints: readonly Vec3[],
  lay: (d: Draft, rng: Random) => void,
): Piece {
  const [half, top] = [count * 0.18, 0.62];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 0.17, z: 0, hx: 0.17, hz: half + 0.01, top }],
    draw(d, rng) {
      wood(d, 0.35);
      slab(d, 0.17, top - 0.026, 0, 0.175, top, half + 0.012, 0, { bevel: 0.006 });
      slab(d, 0.16, 0.05, 0, 0.155, 0.072, half, 0, flat);
      slab(d, 0.16, 0.325, 0, 0.155, 0.343, half, 0, flat);
      slab(d, 0.15, 0, 0, 0.14, 0.05, half - 0.02, 0, flat);
      matt(d, [0.6, 0.5, 0.36]);
      slab(d, 0.008, 0.05, 0, 0.006, top - 0.03, half, 0, flat);
      wood(d, 0.35);
      for (let k = 0; k <= count; k++)
        slab(d, 0.16, 0.05, (k - count / 2) * 0.36, 0.155, top - 0.026, 0.009, 0, flat);
      for (let k = 0; k < count; k++)
        for (const [row, y] of [0.072, 0.343].entries()) {
          const b = (k - (count - 1) / 2) * 0.36;
          // Somebody is using theirs just now.
          if ((k * 3 + row * 4) % 7 === 5) continue;
          const tint = tints[(k + row * 2) % tints.length]!;
          const out = 0.15 + rng.range(-0.012, 0.03);
          matt(d, tint);
          slab(d, out, y, b, 0.14, y + 0.19, 0.15, 0, { bevel: 0.008 });
          matt(d, shade(tint, 0.42));
          slab(d, out, y + 0.186, b, 0.128, y + 0.1905, 0.138, 0, flat);
          fine(d, () => {
            sheet(d, hanging(out + 0.1415, y + 0.1, b), 0.13, 0.065, CREAM);
            matt(d, INK);
            strokes(
              d,
              hanging(out + 0.1428, y + 0.1, b),
              scribble(rng, -0.05, -0.008, 0.1, 0.022),
              0.002,
            );
          });
        }
      const o = d.at(0.17, top, 0, 0);
      lay(o, rng);
    },
  };
}

/** Rocket of cardboard rolls. It has been to the ceiling. */
export function rocket(d: Draft, x: number, z: number, size: number): void {
  matt(d, CREAM);
  turned(
    d,
    x,
    0.05 * size,
    z,
    [
      [0.045, 0],
      [0.055, 0.04],
      [0.055, 0.26],
      [0.05, 0.3],
    ].map(([r, y]): Vec2 => [r! * size, y! * size]),
    14,
  );
  matt(d, CORAL);
  turned(
    d,
    x,
    0.05 * size,
    z,
    [
      [0.06, 0.3],
      [0.045, 0.37],
      [0.022, 0.43],
      [0, 0.455],
    ].map(([r, y]): Vec2 => [r! * size, y! * size]),
    14,
  );
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (r: number, y: number): Vec3 => [x + c * r * size, y * size, z + s * r * size];
    const fin = [at(0.052, 0.18), at(0.13, 0.02), at(0.12, 0), at(0.05, 0.07)];
    face(d, fin, -s, 0, c);
    face(d, fin, s, 0, -c);
  }
  glaze(d, SKY);
  orb(d, x + 0.05 * size, 0.25 * size, z, 0.022 * size, { sides: 9, rows: 6 });
}

/** Young trees in pots, each with the name of the child it belongs to. */
export function saplings(
  x: number,
  y: number,
  z: number,
  count: number,
  step: number,
  tints: readonly Vec3[],
): Piece {
  return {
    x,
    y,
    z,
    draw(d, rng) {
      for (let k = 0; k < count; k++) {
        const o = d.at(-0.02, 0, (k - (count - 1) / 2) * step, 0);
        const tint = tints[k % tints.length]!;
        clay(o, 0.07, 0.11, k % 3 ? tint : undefined);
        const tall = rng.range(0.24, 0.62);
        const lean = rng.range(-0.03, 0.03);
        wood(o, 0.4);
        o.tube(
          [
            [0, 0.09, 0],
            [lean, 0.09 + tall * 0.5, 0.01],
            [lean * 0.5, 0.1 + tall, 0],
          ],
          (t) => 0.0075 - 0.004 * t,
          5,
        );
        const leaves = Math.round(6 + tall * 16);
        const green = shade(k % 4 === 2 ? [0.5, 0.52, 0.18] : LEAF, rng.range(0.95, 1.25));
        for (let i = 0; i < leaves; i++) {
          const a = i * 2.4;
          const h = 0.1 + tall * (0.35 + (0.68 * i) / leaves);
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const l = rng.range(0.05, 0.085);
          matt(o, shade(green, rng.range(0.85, 1.25)));
          o.tube(
            [
              [lean * 0.6, h, 0],
              [lean * 0.6 + c * l * 0.6, h + 0.02, s * l * 0.6],
              [lean * 0.6 + c * l * 1.25, h + 0.006, s * l * 1.25],
            ],
            (t) => 0.002 + 0.017 * Math.sin(Math.PI * t),
            4,
            1.1,
          );
        }
        nameStick(o, rng, -0.045, 0.08, 0.03, tint);
      }
    },
  };
}
