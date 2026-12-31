import { rod, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { BEASTS } from './theatre-beasts.ts';
import { CAST } from './theatre-cast.ts';
import { bow2, sheetOn } from './theatre-flat.ts';
import { CREAM, INK, painted, times } from './theatre-heads.ts';
import { strung } from './theatre-puppets.ts';
import {
  block,
  crest,
  drape,
  footlights,
  house,
  line,
  shipLantern,
  valance,
  type Stage,
} from './theatre-stage.ts';
import { box, ridge } from './theatre-scenery.ts';

/** The stage at the market: a ferry on the sea, and the nice wolf. */

const COLETTE: Stage = {
  half: 1.95,
  side: 2.5,
  floor: 0.88,
  spring: 2.1,
  crown: 2.62,
  top: 2.9,
  depth: 1.7,
  apron: 0.34,
};

/** Scallops of waves with white edges. */
function sea(
  d: Draft,
  x: number,
  half: number,
  low: number,
  tall: number,
  tint: Vec3,
  shift: number,
): void {
  const count = Math.round(half * 5);
  const crestAt = (q: number): number => {
    const t = (((q * count + shift) % 1) + 1) % 1;
    return (
      tall * (0.62 + 0.38 * (1 - Math.abs(Math.sin(t * Math.PI)) ** 0.7) * (t < 0.5 ? 1 : 0.86))
    );
  };
  const n = count * 6;
  ridge(
    d,
    x,
    [-half, half],
    low,
    (q) => low + crestAt(q),
    () => CREAM,
    n,
  );
  ridge(
    d,
    x + 0.004,
    [-half, half],
    low,
    (q) => low + crestAt(q) - 0.022,
    (_, up) => times(tint, up ? 1.25 : 0.62),
    n,
  );
}

/** The ferry, painted on a board, with the wolf at the bow. Its sail is striped like the curtain. */
function ferryBoard(d: Draft, x: number, y: number, z: number): void {
  const p = sheetOn(d, x, y, z, 1, { step: 0.0014 });
  p.area(
    [0.86, 0.3, 0.14],
    [
      [-0.78, 0.04],
      [0.7, 0.04],
      [0.92, 0.36],
      [0.6, 0.32],
      [-0.7, 0.32],
      [-0.9, 0.4],
    ],
  );
  p.area(CREAM, [
    [-0.86, 0.3],
    [-0.72, 0.265],
    [0.62, 0.265],
    [0.88, 0.31],
    [0.92, 0.36],
    [0.6, 0.32],
    [-0.7, 0.32],
    [-0.9, 0.4],
  ]);
  p.area([0.94, 0.9, 0.78], box(-0.62, 0.02, 0.32, 0.54));
  p.area(
    [0.2, 0.42, 0.44],
    [
      [-0.67, 0.54],
      [0.08, 0.54],
      [0.04, 0.6],
      [-0.62, 0.6],
    ],
  );
  for (let k = 0; k < 4; k++) {
    p.oval([0.2, 0.4, 0.44], -0.52 + k * 0.15, 0.43, 0.048, 0.048, 0, 12);
    p.oval([0.98, 0.84, 0.48], -0.52 + k * 0.15, 0.43, 0.036, 0.036, 0, 12);
  }
  p.line(
    [0.4, 0.24, 0.12],
    [
      [0.2, 0.3],
      [0.2, 1.2],
    ],
    0.018,
  );
  // Sail in stripes
  const stripes = 6;
  for (let k = 0; k < stripes; k++) {
    const [a, b] = [k / stripes, (k + 1) / stripes];
    const edge = (t: number): [Vec2, Vec2] => [
      [0.18 - 0.62 * (1 - t) - 0.1 * Math.sin(t * Math.PI), 0.66 + t * 0.48],
      [0.18, 0.66 + t * 0.48],
    ];
    p.area(k % 2 ? [0.94, 0.88, 0.74] : [0.78, 0.26, 0.13], [
      edge(a)[0],
      edge(a)[1],
      edge(b)[1],
      edge(b)[0],
    ]);
  }
  p.area(
    [0.95, 0.72, 0.2],
    [
      [0.2, 1.12],
      [0.4, 1.16],
      [0.2, 1.2],
    ],
  );
  for (let k = 0; k < 5; k++) p.oval([0.96, 0.92, 0.82], -0.5 + k * 0.27, 0.17, 0.04, 0.04, 0, 10);
}

/** The wolf goes to sea. He is nice, since the children voted on it. */
export function ferryStage(x: number, z: number): Piece {
  const s = COLETTE;
  return {
    x,
    z,
    large: true,
    solid: { hx: (s.depth + s.apron) / 2, hz: s.side, top: s.top },
    draw(outer, rng) {
      const d = outer.at(-(s.depth + s.apron) / 2, 0, 0, 0);
      const f = s.floor;
      house(d, s, [0.16, 0.42, 0.44], [0.9, 0.84, 0.7], [0.78, 0.28, 0.14], [0.36, 0.62, 0.74]);

      // A morning at sea
      painted(d, [1, 1, 1]);
      const sky: readonly Vec3[] = [
        [0.98, 0.76, 0.5],
        [0.97, 0.84, 0.64],
        [0.66, 0.84, 0.86],
        [0.4, 0.68, 0.8],
        [0.28, 0.56, 0.74],
      ];
      d.grid(
        1,
        4,
        false,
        (i, j, p) =>
          p.set([0.04, f + (j / 4) * (s.top - f), (s.half + 0.22) * (1 - 2 * i), 0.5, 0.5]),
        (_, j) => sky[j]!,
      );
      const back = sheetOn(d, 0.05, f, 0, 1, { step: 0.001 });
      const sun: Vec2 = [-1.0, 0.72];
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        back.area(
          [0.99, 0.88, 0.56],
          [
            [sun[0] + Math.cos(a - 0.1) * 0.3, sun[1] + Math.sin(a - 0.1) * 0.3],
            [
              sun[0] + Math.cos(a - 0.05) * (k % 2 ? 0.6 : 0.8),
              sun[1] + Math.sin(a - 0.05) * (k % 2 ? 0.6 : 0.8),
            ],
            [
              sun[0] + Math.cos(a + 0.05) * (k % 2 ? 0.6 : 0.8),
              sun[1] + Math.sin(a + 0.05) * (k % 2 ? 0.6 : 0.8),
            ],
            [sun[0] + Math.cos(a + 0.1) * 0.3, sun[1] + Math.sin(a + 0.1) * 0.3],
          ],
        );
      }
      back.oval([0.98, 0.66, 0.16], ...sun, 0.26, 0.26, 0, 24);
      for (const e of [-1, 1])
        back.line(INK, bow2(sun[0] + e * 0.09, sun[1] + 0.03, 0.04, 0.3, Math.PI - 0.3, 5), 0.01);
      back.line(INK, bow2(sun[0], sun[1] - 0.03, 0.11, Math.PI + 0.5, TAU - 0.5, 7), 0.01);

      // Clouds hang on ropes at different depths.
      const high = s.top - 0.06;
      for (const [a, u, v, w] of [
        [0.22, 0.5, 2.28, 0.36],
        [0.34, -0.35, 2.42, 0.28],
        [0.5, 1.35, 2.34, 0.32],
        [0.42, -1.45, 2.3, 0.3],
      ] as const) {
        const p = sheetOn(d, a, v, -u, 1, { step: 0.0012 });
        for (const [m, tone] of [
          [1.07, 0.8],
          [1, 1],
        ] as const) {
          const white: Vec3 = [0.97 * tone, 0.96 * tone, 0.94 * tone + 0.04];
          p.oval(white, 0, 0, w * 0.62 * m, 0.07 * m);
          p.oval(white, -w * 0.32, 0.045, w * 0.27 * m, 0.075 * m, 0, 12);
          p.oval(white, w * 0.1, 0.075, w * 0.33 * m, 0.105 * m, 0, 12);
          p.oval(white, w * 0.42, 0.03, w * 0.22 * m, 0.06 * m, 0, 12);
        }
        for (const e of [-0.4, 0.4])
          line(d, [a - 0.01, v + 0.05, -u - e * w], [a - 0.01, high, -u - e * w], 0, 0.004);
      }

      // Lighthouse on its rock
      const tower = sheetOn(d, 0.3, f, -1.42, 1, { step: 0.0014 });
      tower.area(
        [0.4, 0.36, 0.34],
        [
          [-0.4, 0],
          [0.42, 0],
          [0.3, 0.26],
          [0.1, 0.34],
          [-0.2, 0.32],
          [-0.33, 0.2],
        ],
      );
      for (let k = 0; k < 6; k++) {
        const w = (t: number): number => 0.15 - 0.055 * t;
        const [a, b] = [k / 6, (k + 1) / 6];
        tower.area(k % 2 ? CREAM : [0.76, 0.2, 0.12], [
          [-w(a), 0.3 + a * 0.74],
          [w(a), 0.3 + a * 0.74],
          [w(b), 0.3 + b * 0.74],
          [-w(b), 0.3 + b * 0.74],
        ]);
      }
      tower.area(INK, box(-0.13, 0.13, 1.04, 1.07));
      tower.area(
        [0.76, 0.2, 0.12],
        [
          [-0.11, 1.21],
          [0.11, 1.21],
          [0, 1.32],
        ],
      );
      sheetOn(d, 0.315, f, -1.42, 1, { light: true }).area(
        [1, 0.86, 0.5],
        box(-0.07, 0.07, 1.07, 1.21),
      );

      sea(d, 0.44, s.half + 0.2, f, 0.34, [0.3, 0.6, 0.66], 0.2);
      ferryBoard(d, 0.62, f + 0.08, 0.34);
      sea(d, 0.8, s.half + 0.2, f, 0.27, [0.16, 0.48, 0.58], 0.65);

      const size = 0.6;
      const cross = 1.16;
      // The wolf brings a flower to the goat, who is a bad sailor.
      strung(d, [1.12, f + 0.1, -0.38], {
        puppet: BEASTS.wolfWithFlower,
        pose: { left: [0.06, -0.12, 0.14], right: [0.24, -0.12, 0.02], step: 0.1 },
        size,
        cross,
        turn: 0.55,
      });
      strung(d, [1.14, f + 0.1, 0.2], {
        puppet: BEASTS.goat,
        pose: { left: [0.2, 0.06, 0.02], right: [0.2, 0.06, 0.02] },
        size: 0.56,
        cross,
        turn: -0.6,
      });
      strung(d, [1.06, f + 0.1, 0.78], {
        puppet: CAST.sailor,
        pose: { left: [0.1, 0.16, 0.16], right: [0.14, -0.1, 0.1] },
        size,
        cross,
        turn: -0.25,
      });
      strung(d, [1.06, f + 0.1, -0.98], {
        puppet: CAST.child,
        pose: { left: [0.1, 0.14, 0.14], right: [0.1, 0.12, 0.14], step: 0.14 },
        size: 0.5,
        cross: 1.12,
        turn: 0.35,
      });
      sea(d, 1.32, s.half + 0.16, f, 0.17, [0.08, 0.36, 0.5], 0.1);
      // Three fish of tin on wires
      for (const [b, h, tint] of [
        [1.3, 0.3, [0.95, 0.6, 0.2]],
        [-1.45, 0.27, [0.9, 0.42, 0.36]],
        [-0.1, 0.24, [0.6, 0.74, 0.7]],
      ] as const) {
        d.use('iron', [0.4, 0.4, 0.42], 0.2, 0.4);
        d.tube(
          [
            [1.27, f, b],
            [1.27, f + h, b],
          ],
          0.004,
          4,
        );
        const p = sheetOn(d, 1.275, f + h, b);
        p.area(tint, [
          [-0.16, 0.06],
          [-0.09, 0.0],
          [-0.16, -0.06],
          [-0.13, 0],
        ]);
        p.oval(tint, 0, 0, 0.11, 0.05, 0, 14);
        p.oval(INK, 0.065, 0.012, 0.01, 0.01, 0, 7);
      }

      // The sail: broad stripes, patches, and a hem of rope
      const SAIL: Vec3 = [0.92, 0.84, 0.68];
      const RUST: Vec3 = [0.72, 0.24, 0.12];
      for (const way of [1, -1])
        drape(d, {
          x: s.depth - 0.18,
          from: way * (s.half + 0.14),
          to: way * 0.3,
          top: s.crown + 0.14,
          low: f + 0.03,
          tight: 0.24,
          tie: 0.6,
          folds: 7,
          tint: (_, t) => (Math.floor(t * 7) % 2 ? RUST : SAIL),
          hem: [0.6, 0.44, 0.24],
        });
      valance(d, s.depth - 0.1, s.half + 0.12, s.crown + 0.1, 0.34, 7, RUST, SAIL);

      // Masts, blocks, ropes and lanterns of the ferry
      for (const way of [1, -1]) {
        const b = way * (s.side - 0.27);
        wood(d, 0.5);
        d.tube(
          [
            [s.depth + 0.06, f, b],
            [s.depth + 0.06, 1.9, b],
            [s.depth + 0.06, s.top + 0.02, b],
          ],
          (t) => 0.062 - 0.012 * t,
          10,
        );
        for (const y of [f + 0.24, 2.44]) {
          const turns = 3;
          d.use('plaster', [0.78, 0.6, 0.36], 0.2, 0.4);
          d.tube(
            Array.from({ length: turns * 8 + 1 }, (_, i): Vec3 => {
              const a = (i / 8) * TAU;
              return [
                s.depth + 0.06 + Math.cos(a) * 0.066,
                y + (i / 8) * 0.024,
                b + Math.sin(a) * 0.066,
              ];
            }),
            0.013,
            3,
          );
        }
        shipLantern(d, s.depth + 0.2, 1.8, b, 0.2, way > 0 ? [1, 0.42, 0.24] : [0.4, 1, 0.62]);
        d.use('iron', [0.4, 0.4, 0.42], 0.2, 0.4);
        rod(d, [s.depth + 0.06, 2.04, b], [s.depth + 0.2, 2.04, b], 0.009, 5);
        block(d, [s.depth + 0.08, 2.66, b - way * 0.16], 0.11);
        line(
          d,
          [s.depth + 0.08, 2.6, b - way * 0.16],
          [s.depth + 0.1, f + 0.32, b - way * 0.06],
          0,
          0.01,
        );
        block(d, [s.depth + 0.1, f + 0.32, b - way * 0.05], 0.1);
      }
      line(
        d,
        [s.depth + 0.08, 2.72, s.side - 0.43],
        [s.depth + 0.08, 2.72, -s.side + 0.43],
        0.0,
        0.012,
      );
      // Pennants on that rope
      const tints: readonly Vec3[] = [
        [0.9, 0.62, 0.16],
        [0.76, 0.24, 0.13],
        [0.92, 0.88, 0.76],
        [0.2, 0.46, 0.5],
      ];
      for (let k = 0; k < 13; k++) {
        const u = -1.86 + (k / 12) * 3.72;
        if (Math.abs(u) < 0.3) continue;
        sheetOn(d, s.depth + 0.075, 2.72, -u).area(tints[k % 4]!, [
          [-0.1, 0],
          [0.1, 0],
          [rng.range(-0.01, 0.01), -0.17],
        ]);
      }
      crest(d, s.depth + 0.1, 2.7, 0.15, true);
      footlights(d, s.depth + 0.18, f + 0.01, s.half + 0.1, 10, true);
      wood(d, 0.4);
      slab(d, s.depth + 0.02, s.top - 0.02, 0, 0.05, s.top + 0.03, s.side + 0.04, 0, {
        bevel: 0.01,
      });
    },
  };
}
