import type { Random } from '../../random.ts';
import { rod, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { enamel, matt, toned, turned } from './kitchen-things.ts';

/** Cushion of cloth, soft at all edges. Its middle is the origin and it lies flat. */
export function pillow(d: Draft, hx: number, hz: number, tall: number, tint: Vec3): void {
  d.use('fabric', tint, 0.1, 0.05);
  for (const up of [1, -1])
    d.grid(6, 6, false, (i, j, p) => {
      const [u, v] = [(i / 6) * 2 - 1, ((j / 6) * 2 - 1) * up];
      const bulge = ((1 - u ** 4) * (1 - v ** 4)) ** 0.6;
      const pinch =
        1 - 0.07 * (1 - Math.abs(u * v)) * (Math.abs(u) > 0.99 || Math.abs(v) > 0.99 ? 1 : 0);
      p.set([v * hx * pinch, up * bulge * tall * 0.5, u * hz * pinch, u * 0.2, v * 0.2]);
    });
}

/** Deep chair for somebody who stays longer than they planned. */
export function armchair(x: number, z: number, turn: number, tint: Vec3, cushion: Vec3): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.33, hz: 0.36, top: 0.46, walkable: true },
    more: [{ x: -0.3, z: 0, hx: 0.09, hz: 0.36, top: 0.95 }],
    draw(d) {
      wood(d, 0.4);
      for (const [a, b] of [
        [0.27, 0.29],
        [0.27, -0.29],
        [-0.27, 0.29],
        [-0.27, -0.29],
      ] as const)
        rod(d, [a * 1.08, 0, b * 1.04], [a, 0.2, b], 0.022, 6);
      const cloth = (): void => void d.use('fabric', tint, 0.1, 0.05);
      cloth();
      slab(d, 0, 0.18, 0, 0.31, 0.34, 0.34, 0, { bevel: 0.04 });
      for (const way of [-1, 1]) {
        slab(d, 0.02, 0.3, way * 0.3, 0.29, 0.58, 0.065, 0, { bevel: 0.05 });
      }
      // The back leans, and gets round at the top.
      d.sheet(
        8,
        6,
        0.13,
        (i, j, p) => {
          const [u, t] = [1 - (i / 8) * 2, j / 6];
          const half = 0.35 * (1 - 0.3 * Math.max(0, t - 0.55) ** 1.3 * 2);
          p[0] = -0.24 - t * 0.12 + 0.05 * u * u;
          p[1] = 0.3 + t * 0.66 - 0.05 * u ** 4 * t;
          p[2] = u * half;
          p[3] = u * 0.3;
          p[4] = t * 0.6;
        },
        cloth,
        cloth,
      );
      pillow(d.at(0.04, 0.39, 0, 0), 0.27, 0.235, 0.15, toned(tint, 1.12));
      const back = d.at(0, 0, 0, 0);
      back.use('fabric', cushion, 0.1, 0.05);
      slab(d, -0.16, 0.45, 0.06, 0.05, 0.75, 0.17, 0.1, { bevel: 0.045 });
    },
  };
}

/** Teapot, two cups and a small plate on a round table between two chairs. */
export function teaTable(
  x: number,
  z: number,
  { glaze, cups, top = 0.52 }: { glaze: Vec3; cups: Vec3; top?: number },
  more: (d: Draft, rng: Random, y: number) => void = () => {},
): Piece {
  return {
    x,
    z,
    solid: { hx: 0.27, hz: 0.27, top },
    draw(d, rng) {
      wood(d, 0.3);
      turned(
        d,
        [0, 0, 0],
        [
          [0.31, top - 0.035],
          [0.33, top - 0.02],
          [0.32, top],
          [0, top + 0.001],
        ],
        20,
      );
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5;
        rod(
          d,
          [Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26],
          [Math.cos(a) * 0.1, top - 0.03, Math.sin(a) * 0.1],
          0.018,
          6,
        );
      }
      for (const way of [-1, 1]) teacup(d.at(0.05, top, way * 0.2, way), cups);
      kettle(d.at(-0.06, top, 0, 2.2), glaze, 0.92);
      more(d, rng, top);
    },
  };
}

export function teacup(d: Draft, tint: Vec3): void {
  enamel(d, tint);
  turned(
    d,
    [0, 0, 0],
    [
      [0.035, 0],
      [0.064, 0.012],
      [0.06, 0.012],
      [0, 0.006],
    ],
    12,
  );
  turned(
    d,
    [0, 0.008, 0],
    [
      [0.018, 0],
      [0.036, 0.02],
      [0.042, 0.056],
      [0.038, 0.056],
    ],
    11,
  );
  matt(d, [0.5, 0.34, 0.1]);
  turned(
    d,
    [0, 0.054, 0],
    [
      [0.039, 0],
      [0, 0.0005],
    ],
    10,
  );
  enamel(d, tint);
  d.tube(
    [
      [0, 0.052, 0.038],
      [0, 0.05, 0.062],
      [0, 0.03, 0.06],
      [0, 0.024, 0.034],
    ],
    0.0045,
    4,
  );
}

/** Pot for tea with a spout along x. */
export function kettle(d: Draft, tint: Vec3, size: number): void {
  const s = size;
  enamel(d, tint);
  turned(
    d,
    [0, 0, 0],
    [
      [0.055 * s, 0],
      [0.088 * s, 0.03 * s],
      [0.095 * s, 0.07 * s],
      [0.072 * s, 0.115 * s],
      [0.05 * s, 0.128 * s],
      [0.014 * s, 0.14 * s],
      [0.017 * s, 0.158 * s],
      [0, 0.166 * s],
    ],
    14,
  );
  d.tube(
    [
      [0.075 * s, 0.05 * s, 0],
      [0.125 * s, 0.08 * s, 0],
      [0.15 * s, 0.13 * s, 0],
    ],
    (t) => (0.02 - 0.009 * t) * s,
    7,
  );
  d.tube(
    curve(
      [
        [-0.07 * s, 0.11 * s, 0],
        [-0.13 * s, 0.12 * s, 0],
        [-0.14 * s, 0.06 * s, 0],
        [-0.085 * s, 0.035 * s, 0],
      ],
      6,
    ),
    0.008 * s,
    5,
  );
}
