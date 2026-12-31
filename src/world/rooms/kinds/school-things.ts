import type { Random } from '../../random.ts';
import { fine, iron, orb, rod, rope, slab, strokes } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { bookRow } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, face, hoop, TAU } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { boot, coat, floorCushion, leaningCushion } from './home-cloth.ts';
import { drawn } from './home-drawings.ts';
import type { Motif } from './home-motifs.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  matt,
  onWallRound,
  panel,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { hanging, scribble, sheet } from './study-paper.ts';
import { UP } from './workshop-things.ts';

/** Furniture and tools for a school without rows. Everything is as low as those who use it. */

/** Height of the tables. */
export const LOW = 0.54;

export const smallChair = (x: number, z: number, turn: number, tint: Vec3): Piece => ({
  x,
  z,
  turn,
  solid: { hx: 0.14, hz: 0.14, top: 0.31, walkable: true },
  draw(d) {
    wood(d, 0.35);
    for (const s of [-1, 1]) {
      rod(d, [0.13, 0, s * 0.13], [0.115, 0.3, s * 0.115], 0.012, 5);
      rod(d, [-0.15, 0, s * 0.13], [-0.13, 0.58, s * 0.125], 0.012, 5);
    }
    matt(d, tint);
    slab(d, 0, 0.29, 0, 0.145, 0.312, 0.145, 0, { bevel: 0.007 });
    d.sheet(
      4,
      1,
      0.014,
      (i, j, p) => {
        const b = (i / 4) * 2 - 1;
        p.set([
          -0.135 - 0.03 * (1 - b * b) - (j ? 0.012 : 0),
          0.43 + j * 0.15,
          -b * 0.15,
          i * 0.1,
          j * 0.15,
        ]);
      },
      () => matt(d, tint),
      () => matt(d, shade(tint, 0.85)),
    );
  },
});

/** Chairs around a low table, a few of them pushed away in a hurry. */
export function chairsAround(
  x: number,
  z: number,
  r: number,
  count: number,
  turn: number,
  tints: readonly Vec3[],
): Piece[] {
  return Array.from({ length: count }, (_, k) => {
    const a = turn + (k / count) * TAU;
    const q = r + 0.1 + ((k * 5) % 3) * 0.05;
    return smallChair(
      x + Math.cos(a) * q,
      z + Math.sin(a) * q,
      a + Math.PI + (((k * 7) % 5) - 2) * 0.07,
      tints[k % tints.length]!,
    );
  });
}

/** Low table with as many sides as friends sit around it. */
export function groupTable(
  x: number,
  z: number,
  r: number,
  sides: number,
  tint: Vec3,
  lay: (d: Draft, rng: Random) => void,
  turn = 0,
): Piece {
  const inner = r * Math.cos(Math.PI / sides) - 0.05;
  return {
    x,
    z,
    turn,
    large: true,
    more: [0, 1].map((k) => ({
      x: 0,
      z: 0,
      turn: (k * Math.PI) / 4,
      hx: inner * 0.86,
      hz: inner * 0.86,
      top: LOW,
    })),
    draw(d, rng) {
      const ring = (q: number, y: number): Vec3[] =>
        Array.from({ length: sides }, (_, k): Vec3 => {
          const a = ((k + 0.5) / sides) * TAU;
          return [Math.cos(a) * q, y, Math.sin(a) * q];
        });
      const [low, high] = [ring(r, LOW - 0.032), ring(r, LOW - 0.004)];
      wood(d, 0.2);
      for (let k = 0; k < sides; k++) {
        const n = (k + 1) % sides;
        d.quad(low[n]!, low[k]!, high[k]!, high[n]!);
      }
      face(d, high, 0, 1, 0);
      face(d, low, 0, -1, 0);
      matt(d, tint);
      face(d, ring(r - 0.03, LOW), 0, 1, 0);
      wood(d, 0.5);
      const legs = Math.min(sides, 5);
      for (let k = 0; k < legs; k++) {
        const a = ((k + 0.5) / legs) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(
          d,
          [c * (r - 0.12), 0, s * (r - 0.12)],
          [c * (r - 0.2), LOW - 0.03, s * (r - 0.2)],
          0.022,
          7,
        );
      }
      d.out.detail(() => lay(d.at(0, LOW, 0, 0), rng));
    },
  };
}

/** Low hooks, each below the sign of its owner, and boots in a row on the bench. */
export function lowHooks(x: number, z: number, turn: number, count: number, filled: number): Piece {
  const step = 0.23;
  const half = (count * step) / 2;
  return {
    x,
    z,
    turn,
    more: [{ x: 0.16, z: 0, hx: 0.16, hz: half, top: 0.28, walkable: true }],
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.012, 1.06, 0, 0.012, 1.17, half, 0, { bevel: 0.005 });
      slab(d, 0.16, 0.25, 0, 0.16, 0.28, half, 0, { bevel: 0.006 });
      for (const b of [-half + 0.03, 0, half - 0.03])
        slab(d, 0.15, 0, b, 0.13, 0.25, 0.015, 0, flat);
      fine(d, () => {
        for (let k = 0; k < count; k++) {
          const b = (k - (count - 1) / 2) * step;
          const tint = ACCENTS[(k * 3) % ACCENTS.length] as Vec3;
          brass(d);
          d.tube(
            [
              [0.024, 1.1, b],
              [0.06, 1.095, b],
              [0.07, 1.12, b],
            ],
            0.005,
            5,
          );
          sign(d, k, 1.27, b, tint);
          if ((k * 5) % count < filled) {
            if (k % 4 === 3) bag(d, b, tint);
            else
              coat(
                d,
                1.085,
                b,
                0.52 + (k % 3) * 0.05,
                shade(rng.pick([CORAL, SUN, TEAL, SKY, PLUM]), rng.range(0.8, 1.05)),
                k % 5 === 1,
              );
          }
          if (k % 7 !== 5) {
            const boots = shade(
              rng.pick([CORAL, SUN, TEAL, SKY, PLUM, [0.4, 0.24, 0.14] as Vec3]),
              0.85,
            );
            const y = k % 3 ? 0.28 : 0;
            boot(d.at(0.13, y, b - 0.045, 0), 0, 0, 0, 0, boots, 0.58);
            boot(d.at(0.13, y, b + 0.045, rng.range(-0.15, 0.15)), 0, 0, 0, 0, boots, 0.58);
          }
        }
      });
    },
  };
}

function bag(d: Draft, z: number, tint: Vec3): void {
  cloth(d, tint);
  slab(d, 0.075, 0.76, z, 0.055, 1.0, 0.09, 0, { bevel: 0.025 });
  cloth(d, shade(tint, 0.75));
  slab(d, 0.135, 0.78, z, 0.014, 0.89, 0.065, 0, { bevel: 0.01 });
  d.tube(
    [
      [0.07, 1.0, z - 0.05],
      [0.064, 1.1, z],
      [0.07, 1.0, z + 0.05],
    ],
    0.007,
    4,
  );
}

/** Small round picture by which you find your hook before you can read. */
function sign(d: Draft, k: number, y: number, z: number, tint: Vec3): void {
  matt(d, CREAM);
  onWallRound(
    d,
    0,
    y,
    z,
    [
      [0.052, 0],
      [0.052, 0.004],
      [0, 0.004],
    ],
    14,
  );
  matt(d, tint);
  const at = (a: number, b: number): Vec3 => [0.0055, y + b * 0.034, z - a * 0.034];
  const star = (n: number, q: number): Vec3[] =>
    Array.from({ length: n * 2 }, (_, i) =>
      at(
        Math.sin((i / n) * Math.PI) * (i % 2 ? q : 1),
        Math.cos((i / n) * Math.PI) * (i % 2 ? q : 1),
      ),
    );
  const shapes: readonly Vec3[][] = [
    star(5, 0.45),
    [at(-0.9, -0.7), at(0.9, -0.7), at(0, 0.9)],
    star(8, 0.7),
    [at(-0.8, -0.8), at(0.8, -0.8), at(0.8, 0.2), at(0, 1), at(-0.8, 0.2)],
    star(3, 0.4),
    [at(0, -0.9), at(1, 0.1), at(0.6, 0.8), at(0, 0.4), at(-0.6, 0.8), at(-1, 0.1)],
    star(12, 0.85),
  ];
  face(d, shapes[k % shapes.length]!, 1, 0, 0);
}

/** Shelf whose books show their faces, as small people choose by the picture. */
export function pictureBooks(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.16, hz: half, top: 0.95 },
    draw(d, rng) {
      const at = d.at(-0.16, 0, 0, 0);
      wood(at, 0.3);
      for (const s of [-1, 1]) slab(at, 0.15, 0, s * (half - 0.012), 0.15, 0.96, 0.012, 0, flat);
      panel(at, 0.02, 0.04, 0.95, half, -half);
      for (const y of [0.05, 0.37, 0.69]) {
        const out = 0.26 - y * 0.16;
        wood(at, y);
        slab(at, out / 2 + 0.02, y - 0.02, 0, out / 2 + 0.02, y, half - 0.02, 0, flat);
        rod(
          at,
          [out + 0.03, y + 0.05, -half + 0.02],
          [out + 0.03, y + 0.05, half - 0.02],
          0.008,
          5,
        );
      }
      fine(d, () => {
        const covers: readonly Motif[] = [
          'lily',
          'cat',
          'boat',
          'tree',
          'beetle',
          'tram',
          'kite',
          'duck',
          'flowers',
          'house',
          'rainbow',
        ];
        let k = rng.int(0, 9);
        for (const y of [0.05, 0.37, 0.69])
          for (let b = -half + 0.13; b < half - 0.1; b += 0.235) {
            const out = 0.22 - y * 0.16;
            const lean: Vec3 = [-0.3, 0.954, 0];
            const tint = shade(ACCENTS[k % ACCENTS.length] as Vec3, rng.range(0.85, 1.1));
            const o: Vec3 = [out - 0.035, y + 0.13, b];
            const board: Board = { o, right: [0, 0, -1], up: lean };
            matt(at, tint);
            const wide = 0.2;
            sheet(at, board, wide, 0.26, tint);
            drawn(
              at,
              { ...board, o: [o[0] + 0.003, o[1] + 0.015, o[2]] },
              covers[k % covers.length]!,
              0.165,
              shade(tint, 1.25),
            );
            k++;
          }
        bookRow(d, rng, -0.02, 0.962, -half + 0.05, -half * 0.2, 0.2);
      });
    },
  };
}

/** Round roof of cloth that hangs from the ceiling above a heap of cushions. */
export function canopy(
  x: number,
  z: number,
  height: number,
  r: number,
  tints: readonly Vec3[],
): Piece {
  return {
    x,
    z,
    large: true,
    glow: { y: 1.55, power: 1.8 },
    draw(d) {
      const top = height - 0.3;
      const low = height - 0.98;
      rope(d);
      rod(d, [0, top, 0], [0, height, 0], 0.006, 4);
      const parts = 10;
      d.sheet(
        parts * 2,
        5,
        0.008,
        (i, j, p) => {
          const a = (i / (parts * 2)) * TAU;
          const t = j / 5;
          const q = 0.03 + (r - 0.03) * (t < 0.8 ? (t / 0.8) ** 1.25 : 1);
          const y =
            t < 0.8
              ? top - (top - low - 0.16) * (t / 0.8) ** 0.75
              : low + 0.16 * (1 - (t - 0.8) / 0.2) + (i % 2 ? 0.05 : 0);
          p.set([Math.cos(a) * q, y, Math.sin(a) * q, a, t]);
        },
        () => cloth(d, tints[0]!),
        () => cloth(d, tints[1]!),
      );
      brass(d);
      d.tube(hoop(0, low + 0.16, 0, r, 30), 0.009, 5);
      d.use('emissive', [1, 0.8, 0.5], 0, 0.35);
      for (let k = 0; k < parts; k++) {
        const a = ((k + 0.5) / parts) * TAU;
        orb(d, Math.cos(a) * r, low + 0.02, Math.sin(a) * r, 0.02, { sides: 6, rows: 4 });
      }
    },
  };
}

/** Cushions on a mat, where a story begins every morning. */
export function cushions(
  x: number,
  z: number,
  r: number,
  count: number,
  tints: readonly Vec3[],
): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      for (let k = 0; k < count; k++) {
        const a = (k / count) * TAU + rng.range(-0.15, 0.15);
        floorCushion(
          d,
          Math.cos(a) * r,
          0.012,
          Math.sin(a) * r,
          rng.range(0.2, 0.25),
          tints[k % tints.length]!,
          rng.range(0, 3),
          k % 3 === 1,
        );
      }
      leaningCushion(d, 0.05, 0.1, 0.05, 0.2, tints[1]!, { lean: 1.2, turn: 0.6 });
    },
  };
}

/** Pot of glue with a brush, a run down its side and a print of a thumb. */
export function glue(d: Draft, x: number, z: number, turn: number): void {
  const o = d.at(x, 0, z, turn);
  glaze(o, [0.94, 0.93, 0.88]);
  turned(
    o,
    0,
    0,
    0,
    [
      [0.034, 0],
      [0.038, 0.05],
      [0.036, 0.075],
      [0.03, 0.075],
      [0.03, 0.05],
      [0, 0.05],
    ],
    12,
  );
  matt(o, [0.98, 0.97, 0.93]);
  o.tube(
    [
      [0.034, 0.076, 0.004],
      [0.043, 0.05, 0.008],
      [0.043, 0.02, 0.006],
    ],
    (t) => 0.006 + 0.003 * t,
    5,
  );
  disc(o, 0.075, 0.0015, 0.02, 0.03, 9);
  disc(o, 0.12, 0.0015, -0.015, 0.013, 8);
  wood(o, 0.5);
  rod(o, [0, 0.05, 0], [-0.045, 0.17, 0.02], 0.0055, 5);
}

/** Crayons in a jar and scissors that only cut paper. */
export function pencils(d: Draft, rng: Random, x: number, z: number): void {
  glaze(d, rng.pick(ACCENTS));
  turned(
    d,
    x,
    0,
    z,
    [
      [0.034, 0],
      [0.036, 0.09],
      [0.031, 0.09],
      [0.03, 0.02],
      [0, 0.02],
    ],
    12,
  );
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    matt(d, rng.pick(ACCENTS));
    rod(
      d,
      [x + Math.cos(a) * 0.012, 0.02, z + Math.sin(a) * 0.012],
      [x + Math.cos(a) * 0.034, rng.range(0.13, 0.17), z + Math.sin(a) * 0.034],
      0.0046,
      5,
    );
  }
}

/** Label of paper on a stick, with a name that somebody has just learned to write. */
export function nameStick(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  tint: Vec3,
): void {
  wood(d, 0.6);
  rod(d, [x, y, z], [x, y + 0.13, z], 0.0035, 4);
  sheet(d, { o: [x + 0.005, y + 0.135, z], right: [0, 0, -1], up: UP }, 0.1, 0.045, tint);
  sheet(d, { o: [x - 0.005, y + 0.135, z], right: [0, 0, 1], up: UP }, 0.1, 0.045, tint);
  matt(d, [0.16, 0.18, 0.24]);
  strokes(
    d,
    { o: [x + 0.0062, y + 0.13, z], right: [0, 0, -1], up: UP },
    scribble(rng, -0.036, 0, 0.07, 0.016),
    0.0018,
  );
}

/** Long strings of children's pictures from wall to wall need clips of iron. */
export function pictureBoard(
  x: number,
  z: number,
  turn: number,
  half: number,
  [low, high]: Vec2,
  tint: Vec3,
  motifs: readonly (readonly [motif: Motif, at: number, y: number, wide: number])[],
): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.01, low, 0, 0.01, high, half, 0, { bevel: 0.004 });
      cloth(d, tint);
      slab(d, 0.012, low + 0.03, 0, 0.0095, high - 0.03, half - 0.03, 0, flat);
      for (const [motif, at, y, wide] of motifs) {
        drawn(
          d,
          hanging(0.024, y, at, rng.range(-0.06, 0.06)),
          motif,
          wide,
          rng.pick<Vec3>([CREAM, CREAM, [0.9, 0.84, 0.66], [0.8, 0.88, 0.88]]),
        );
        matt(d, rng.pick(ACCENTS));
        fine(d, () => orb(d, 0.034, y + wide * 0.33, at, 0.011, { sides: 6, rows: 4 }));
      }
      iron(d);
    },
  };
}
