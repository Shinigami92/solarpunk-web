import type { Crossing } from '../plan/crossings.ts';
import { type Random, smoothstep } from '../random.ts';
import { boards, coolLine, shell, soil, warmLine } from '../street/kinds.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import type { PlantKind } from '../vegetation/kinds.ts';
import {
  type Cut,
  drawDoorsteps,
  fine,
  loft,
  mirror,
  plantBed,
  snailRail,
  steps,
} from './craft.ts';
import { bellyAt, halfAt, wayAt } from './shape.ts';

const BED = 0.5;
const TINTS: readonly Vec3[] = [
  [0.42, 0.95, 0.95],
  [1.05, 0.78, 0.42],
];
const FLOWERS: readonly (readonly PlantKind[])[] = [
  ['lavender', 'fern', 'daisy'],
  ['poppy', 'daisy', 'fern'],
];

/** A white shell as thin as a leaf, with a bed of flowers along both sides. */
export function buildArch(d: Draft, rng: Random, c: Crossing): void {
  const level = (x: number): number => wayAt(c, x);
  const half = (x: number): number => halfAt(c, x);
  const xs = steps(c.start, c.end, d.by(26, 10, 6, 3));
  const style = c.seed > 0.5 ? 1 : 0;

  boards(d, c.seed);
  loft(
    d,
    xs,
    (x) => [
      [-half(x) - 0.02, 0],
      [half(x) + 0.02, 0],
    ],
    level,
    { turn: true },
  );

  const outer = (x: number): number => half(x) + BED;
  // The beds grow out of the ground at both ends.
  const grown = (x: number): number =>
    smoothstep(0, 0.9, Math.min(x - c.start, c.end - x)) * 0.94 + 0.06;
  for (const side of [1, -1] as const) {
    const draw = (cuts: (w: number) => readonly Cut[]): void =>
      loft(
        d,
        xs,
        (x) => {
          const e = grown(x);
          const w = half(x);
          const cut = cuts(w).map(([z, y]): Cut => [
            w + (z - w) * (0.45 + 0.55 * e),
            y > 0 ? y * e : y,
          ]);
          return side > 0 ? cut : mirror(cut);
        },
        level,
      );
    if (d.lod > 1) {
      shell(d, c.seed);
      draw((w) => [
        [w, 0],
        [w + 0.04, 0.3],
        [w + BED, 0.3],
        [w + BED + 0.05, 0.05],
      ]);
      continue;
    }
    shell(d, c.seed);
    // The inner lip, then the outer one, which leans out and swings back below the walkway.
    draw((w) => [
      [w, -0.01],
      [w + 0.005, 0.22],
      [w + 0.02, 0.3],
      [w + 0.05, 0.32],
      [w + 0.08, 0.3],
      [w + 0.09, 0.2],
    ]);
    draw((w) => [
      [w + BED - 0.07, 0.2],
      [w + BED - 0.05, 0.33],
      [w + BED, 0.37],
      [w + BED + 0.055, 0.34],
      [w + BED + 0.06, 0.22],
      [w + BED + 0.02, 0.06],
    ]);
    soil(d, c.seed);
    draw((w) => [
      [w + 0.085, 0.24],
      [w + BED * 0.5, 0.29],
      [w + BED - 0.055, 0.24],
    ]);
    // One line of light below the lip and one along the feet.
    (style ? warmLine : coolLine)(d);
    draw((w) => [
      [w + BED + 0.034, 0.075],
      [w + BED + 0.008, 0.035],
    ]);
    if (d.lod === 0) {
      warmLine(d);
      draw((w) => [
        [w - 0.012, 0.012],
        [w - 0.002, 0.05],
      ]);
    }
  }
  shell(d, c.seed);
  // The belly, from one side to the other.
  loft(
    d,
    xs,
    (x) => {
      const w = half(x) + (BED + 0.02) * (0.45 + 0.55 * grown(x));
      const b = bellyAt(c, x);
      const shape: readonly Cut[] = [
        [w, 0.05],
        [w * 0.93, -b * 0.42],
        [w * 0.66, -b * 0.82],
        [0, -b],
        [-w * 0.66, -b * 0.82],
        [-w * 0.93, -b * 0.42],
        [-w, 0.05],
      ];
      return d.lod > 1 ? [shape[0]!, shape[3]!, shape[6]!] : shape;
    },
    level,
    { dark: (t) => 0.95 - 0.45 * Math.sin(t * Math.PI) },
  );

  drawDoorsteps(d, c, TINTS[style]!);
  for (const side of [1, -1] as const) {
    snailRail(d, c, side * (c.width / 2 + 0.07), 1.02, 0.03, d.by(16, 7, 4, 2));
    fine(d, () => stems(d, c, side));
    plantBed(
      d,
      rng,
      c,
      FLOWERS[style]!,
      side,
      (x) => half(x) + 0.27,
      (x) => [outer(x) + 0.07, 0.38],
      c.start + 0.75,
      c.end - 0.75,
      0.42,
      0.27,
      0.36,
      () => 0.95,
    );
  }
}

/** Slim stems that cross each other like reeds and carry the rail. */
function stems(d: Draft, c: Crossing, side: 1 | -1): void {
  const count = Math.round((c.end - c.start - 1.4) / 0.72);
  const x0 = c.start + 0.7;
  const pitch = (c.end - c.start - 1.4) / count;
  const z = side * (c.width / 2 + 0.07);
  shell(d);
  for (let i = 0; i < count; i++) {
    for (const way of [1, -1]) {
      const a = x0 + (i + (way > 0 ? 0 : 1)) * pitch;
      const b = a + way * pitch;
      const line = steps(0, 1, 6).map((t): Vec3 => {
        const x = a + (b - a) * smoothstep(0, 1, t);
        return [x, wayAt(c, x) + 0.26 + t * 0.75, z];
      });
      d.tube(line, 0.0105, 3);
    }
  }
}
