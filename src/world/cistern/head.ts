import { drawPetal, lay, onPetal, PALE, SEA, type Petal } from '../sites/common.ts';
import { ball, disc, hoop, lathe, TAU } from '../street/shapes.ts';
import type { SurfaceMesh, Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { LIFT } from './layout.ts';
import { drawing } from './masonry.ts';

/**
 * The pavilion over the lift in the city: a flower of stone around the cabin, with a closed golden
 * bud on top. Whoever knows it recognises the other bud below. The floor of the lift is the origin
 * and the door looks along +x.
 */

const PETALS = 7;
/** Half the angle without petals, where the door is. */
const GAP = LIFT.door;
/** Height at which the arches meet and carry the bud. */
const CREST = 3.62;
const DARK: Vec3 = [0.05, 0.08, 0.09];
const SHELL: Vec3 = [1, 0.96, 0.88];

const petals: readonly Petal[] = Array.from({ length: PETALS }, (_, k) => ({
  x: 0,
  z: 0,
  angle: GAP + ((TAU - GAP * 2) * (k + 0.5)) / PETALS,
  spine: (t) => [1.62 + 0.2 * t + 0.62 * t ** 4, 2.9 * t],
  width: 1.02,
  cup: 0.12,
  belly: 0.72,
}));

/** A closed petal of the bud on top. */
const leaf = (d: Draft, k: number, fine: boolean): void =>
  drawPetal(
    d,
    {
      x: 0,
      z: 0,
      angle: ((k + 0.5) / 6) * TAU,
      spine: (t) => [0.05 + 0.31 * Math.sin(Math.PI * (0.12 + 0.86 * t) ** 0.85), CREST + 1.05 * t],
      width: 0.44,
      cup: 0.2,
      belly: 0.8,
    },
    fine ? 4 : 2,
    fine ? 9 : 4,
    () => d.use('brass', [1, 0.78, 0.42], 0.05, 0.3),
    () => d.use('brass', [1, 0.8, 0.46], 0.05, 0.6),
  );

export const buildHead = (fine: boolean): SurfaceMesh =>
  drawing((d) => {
    const round = fine ? 64 : 24;
    lay(d, PALE, 0.2);
    lathe(
      d,
      0,
      0,
      [
        [2.3, -0.02],
        [2.27, 0.014],
        [2.02, 0.02],
      ],
      round,
    );
    lay(d, SEA, 0.7);
    lathe(
      d,
      0,
      0,
      [
        [2.02, 0.02],
        [1.5, 0.021],
      ],
      round,
    );
    d.use('brass', [1, 0.8, 0.5], 0.15);
    lathe(
      d,
      0,
      0,
      [
        [1.5, 0.021],
        [1.36, 0.024],
        [1.3, 0.002],
      ],
      round,
    );
    // The shaft below the cabin is only darkness.
    d.use('ceramic', DARK, 0.4);
    disc(d, 0, 0.004, 0, 1.31, round);

    for (const petal of petals)
      drawPetal(
        d,
        petal,
        fine ? 8 : 3,
        fine ? 16 : 5,
        () => d.use('ceramic', [0.52, 0.86, 0.84], 0.15, 0.3),
        () => d.use('ceramic', SHELL, 0.25, 0.4),
      );
    d.use('brass', [1, 0.8, 0.5], 0.15);
    if (fine)
      for (const petal of petals)
        for (const s of [-1, 1])
          d.tube(
            Array.from({ length: 17 }, (_, j) => onPetal(petal, s, 0.02 + (j / 16) * 0.97)),
            0.022,
            5,
          );
    // Arches between the petals meet below the bud.
    for (let k = 0; k <= PETALS; k++) {
      const a = GAP + ((TAU - GAP * 2) * k) / PETALS;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const rows = fine ? 14 : 6;
      d.tube(
        Array.from({ length: rows + 1 }, (_, i): Vec3 => {
          // Straight up to the ring, then a quarter of an ellipse
          const t = i / rows;
          const u = Math.max(0, (t - 0.42) / 0.58) * 1.42;
          const r = 1.64 * Math.cos(u);
          const y = t < 0.42 ? (2.45 * t) / 0.42 : 2.45 + 1.2 * Math.sin(u);
          return [c * r, y, s * r];
        }),
        k === 0 || k === PETALS ? 0.055 : 0.038,
        fine ? 7 : 3,
      );
    }
    d.tube(hoop(0, 2.45, 0, 1.64, round), 0.04, fine ? 6 : 3);
    d.use('ceramic', SHELL, 0.1, 0.3);
    lathe(
      d,
      0,
      0,
      [
        [0.02, CREST - 0.1],
        [0.24, CREST - 0.06],
        [0.3, CREST + 0.02],
        [0.2, CREST + 0.1],
        [0.02, CREST + 0.12],
      ],
      fine ? 28 : 10,
    );
    for (let k = 0; k < 6; k++) leaf(d, k, fine);
  });

/** Everything on the pavilion that shines once the water runs. Its material is a plain light. */
export const buildHeadLight = (): SurfaceMesh =>
  drawing((d) => {
    d.use('emissive', [1, 0.76, 0.42]);
    // The heart of the bud shows between its petals.
    lathe(
      d,
      0,
      0,
      [
        [0.02, CREST + 0.1],
        [0.2, CREST + 0.24],
        [0.24, CREST + 0.48],
        [0.13, CREST + 0.82],
        [0.01, CREST + 1.02],
      ],
      14,
    );
    // Two lanterns beside the door
    for (const side of [-1, 1]) {
      const a = side * GAP;
      ball(d, Math.cos(a) * 1.86, 2.2, Math.sin(a) * 1.86, 0.1, 12);
    }
    // A ring in the floor
    lathe(
      d,
      0,
      0,
      [
        [2.06, 0.021],
        [2.05, 0.026],
        [2.0, 0.026],
        [1.99, 0.021],
      ],
      72,
    );
    // The lamp of the cabin
    d.tube(hoop(0, 2.32, 0, 1.12, 48), 0.018, 4);
  });

/** A part of the pavilion that nobody can walk through, as a box or as an upright cylinder. */
export type HeadSolid =
  | { kind: 'box'; x: number; z: number; hx: number; hz: number; top: number; turn: number }
  | { kind: 'round'; radius: number; bottom: number; top: number };

export const HEAD_SOLIDS: readonly HeadSolid[] = [
  ...Array.from({ length: 12 }, (_, k): HeadSolid => {
    const angle = GAP + 0.06 + ((TAU - (GAP + 0.06) * 2) * (k + 0.5)) / 12;
    return {
      kind: 'box',
      x: Math.cos(angle) * 1.52,
      z: Math.sin(angle) * 1.52,
      hx: 0.32,
      hz: 0.36,
      top: 2.7,
      turn: angle,
    };
  }),
  { kind: 'round', radius: 1.5, bottom: 2.75, top: 3.1 },
  { kind: 'round', radius: 0.36, bottom: 3.1, top: CREST + 0.9 },
];
