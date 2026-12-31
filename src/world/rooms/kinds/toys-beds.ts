import type { Random } from '../../random.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { ship } from './home-boats.ts';
import { patchwork, puff } from './home-cloth.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  matt,
  panel,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { line } from './theatre-stage.ts';
import { crescent, sheetOn, starOf } from './theatre-flat.ts';
import { creature, type CreatureName } from './toys-animals.ts';
import { BEECH, NIGHT, RED, WHITE } from './toys-things.ts';
import { posed, UP } from './workshop-things.ts';

/** In the evening Frieda puts the wooden animals to bed. The boats stay up and wait for water. */

const QUILTS: readonly (readonly [Vec3, Vec3, Vec3])[] = [
  [CORAL, CREAM, SUN],
  [TEAL, SKY, CREAM],
  [PLUM, SUN, CREAM],
  [[0.3, 0.5, 0.24], CREAM, CORAL],
];

/** One bed, 0.8 long along z. Its guest looks into the room over the edge of the quilt. */
function berth(d: Draft, who: CreatureName, k: number, wide: number): void {
  cloth(d, WHITE);
  slab(d, 0.27, 0, 0, 0.25, 0.09, wide / 2 - 0.02, 0, { bevel: 0.02 });
  puff(d, [0.42, 0.12, 0], [0, 0, 1], [1, 0, 0], [0.16, 0.1, 0.04], [0.95, 0.94, 0.9], false, 0.5);
  // Its legs are in the mattress, and nobody has to know that.
  posed(
    d,
    [0.2, 0.0, 0],
    [0.985, 0.17, 0],
    [-0.17, 0.985, 0],
    (own) => creature(own, who, 1, true),
    1.15,
  );
  const [a, b, c] = QUILTS[k % 4]!;
  patchwork(
    d,
    [
      [0.4, 0.13],
      [0.36, 0.23],
      [0.24, 0.265],
      [0.1, 0.24],
      [0.03, 0.13],
    ],
    Math.min(0.2, wide / 2 - 0.05),
    [4, 4],
    (i, j) => [a, b, c][(i + j * 2) % 3],
  );
  if (k % 3 === 1) {
    // Some do not sleep without a cap.
    posed(d, [0.36, 0.385, 0], [1, 0, 0], [0.3, 0.95, 0], (own) => {
      cloth(own, a, true);
      turned(
        own,
        0,
        0,
        0,
        [
          [0.046, 0],
          [0.04, 0.035],
          [0.022, 0.09],
          [0, 0.15],
        ],
        9,
      );
      cloth(own, CREAM);
      turned(
        own,
        0,
        -0.008,
        0,
        [
          [0.046, 0],
          [0.052, 0.01],
          [0.046, 0.02],
        ],
        9,
      );
      orb(own, 0, 0.15, 0, 0.016, { sides: 6, rows: 4 });
    });
  }
}

/** Beds for nine, in a house of wood with a roof and a moon. Its open side looks along x. */
export function bedHouse(x: number, z: number, turn: number): Piece {
  const [half, deep, columns, rows, high] = [1.26, 0.58, 3, 3, 0.56];
  const wide = (half * 2) / columns;
  const top = 0.16 + rows * high;
  const guests: readonly CreatureName[] = [
    'fox',
    'bear',
    'rabbit',
    'pig',
    'cow',
    'wolf',
    'elephant',
    'bear',
    'fox',
  ];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: top + 0.3 },
    glow: { x: 0.75, y: 1.95, power: 1.7 },
    draw(outer) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      const frame: Vec3 = [0.3, 0.5, 0.62];
      matt(d, shade(NIGHT, 1.15));
      panel(d, 0.012, 0.1, top, -half, half);
      const sky = sheetOn(d, 0.0135, 0, 0, 1);
      for (let k = 0; k < 24; k++) {
        const [u, v] = [
          -half + 0.15 + ((k * 0.618) % 1) * (half * 2 - 0.3),
          0.55 + ((k * 0.377) % 1) * (top - 0.65),
        ];
        sky.area([0.98, 0.86, 0.5], starOf(u, v, 0.018 + 0.008 * (k % 3)));
      }
      matt(d, frame);
      for (let i = 0; i <= columns; i++)
        slab(d, deep / 2, 0, -half + i * wide, deep / 2, top, 0.018, 0, flat);
      for (let j = 0; j <= rows; j++)
        slab(d, deep / 2, 0.1 + j * high, 0, deep / 2, 0.14 + j * high, half + 0.02, 0, flat);
      for (let j = 0; j < rows; j++) {
        // Low board so that nobody falls out
        matt(d, [CORAL, CREAM, SUN][j]!);
        for (let i = 0; i < columns; i++) {
          const b = half - (i + 0.5) * wide;
          slab(
            d,
            deep - 0.01,
            0.14 + j * high,
            b,
            0.012,
            0.215 + j * high,
            wide / 2 - 0.018,
            0,
            flat,
          );
          berth(d.at(0, 0.14 + j * high, b, 0), guests[i + j * 3]!, i + j * 2, wide - 0.05);
          matt(d, [CORAL, CREAM, SUN][j]!);
        }
      }
      // Roof with a chimney and a window for the moon
      matt(d, [0.78, 0.3, 0.2]);
      const ridge = top + 0.52;
      for (const s of [-1, 1]) {
        const slope: Vec3[] = [
          [-0, ridge + 0.03, 0],
          [deep + 0.06, ridge + 0.03, 0],
          [deep + 0.06, top - 0.04, s * (half + 0.12)],
          [0, top - 0.04, s * (half + 0.12)],
        ];
        face(d, slope, 0, 1, s);
        face(
          d,
          slope.map(([a, y, b]): Vec3 => [a, y - 0.05, b]),
          0,
          -1,
          -s,
        );
        face(
          d,
          [
            slope[1]!,
            slope[2]!,
            [deep + 0.06, top - 0.09, s * (half + 0.12)],
            [deep + 0.06, ridge - 0.02, 0],
          ],
          1,
          0,
          0,
        );
      }
      matt(d, frame);
      face(
        d,
        [
          [deep - 0.02, top, half],
          [deep - 0.02, top, -half],
          [deep - 0.02, ridge - 0.02, 0],
        ],
        1,
        0,
        0,
      );
      const gable = sheetOn(d, deep - 0.018, top + 0.21, 0, 1, { step: 0.0015 });
      gable.oval(CREAM, 0, 0, 0.17, 0.17, 0, 24);
      gable.oval(NIGHT, 0, 0, 0.145, 0.145, 0, 24);
      const light = sheetOn(d, deep - 0.012, top + 0.21, 0, 1, { light: true });
      light.area([1, 0.88, 0.55], crescent(-0.01, 0, 0.09));
      light.area([1, 0.88, 0.55], starOf(0.07, 0.06, 0.02));
      // Ladder to the upper beds
      wood(d, 0.4);
      const foot = (t: number, s: number): Vec3 => [
        deep + 0.22 - 0.2 * t,
        t * 1.36,
        wide / 2 + s * 0.11,
      ];
      for (const s of [-1, 1]) d.tube([foot(0, s), foot(1, s)], 0.014, 5);
      for (let k = 1; k < 6; k++) rod(d, foot(k / 6, -1), foot(k / 6, 1), 0.011, 5);
    },
  };
}

const LINES: readonly (readonly [hull: Vec3, stripe: Vec3, sail: Vec3, second: Vec3])[] = [
  [TEAL, WHITE, CORAL, WHITE],
  [RED, SUN, WHITE, SKY],
  [[0.3, 0.48, 0.24], WHITE, SUN, SUN],
  [NIGHT, CORAL, WHITE, CORAL],
  [SUN, NIGHT, SKY, WHITE],
  [PLUM, WHITE, WHITE, SUN],
];

/** Small racing boat, 0.42 long, on a stand. It looks along x. */
function racer(d: Draft, k: number): void {
  const [hull, stripe, sail, second] = LINES[k % 6]!;
  const o = d.at(0, 0.03, 0, 0);
  wood(o, 0.4);
  for (const a of [-0.1, 0.1]) slab(o, a, -0.03, 0, 0.008, 0.02, 0.045, 0, flat);
  const rim = (t: number): number =>
    0.062 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.12)) ** 0.7;
  for (const s of [-1, 1])
    o.grid(
      8,
      2,
      false,
      (i, j, p) => {
        const t = s > 0 ? 1 - i / 8 : i / 8;
        const h = j / 2;
        p.set([
          (t - 0.5) * 0.42,
          0.07 * h + 0.016 * h * (2 * t - 1) ** 2,
          s * rim(t) * h ** 0.6,
          0.5,
          1.5,
        ]);
      },
      (_, j) => (j === 1 ? stripe : hull),
    );
  matt(o, BEECH);
  face(
    o,
    Array.from({ length: 16 }, (_, i): Vec3 => {
      const t = i < 8 ? i / 7 : 1 - (i - 8) / 7;
      return [(t - 0.5) * 0.42, 0.064, (i < 8 ? 1 : -1) * rim(t) * 0.95];
    }),
    0,
    1,
    0,
  );
  wood(o, 0.6);
  const mast = 0.4 + 0.05 * (k % 3);
  rod(o, [0.03, 0.06, 0], [0.025, mast + 0.03, 0], 0.005, 4);
  const cloths: readonly (readonly [Vec3, readonly Vec3[]])[] = [
    [
      sail,
      [
        [0.02, 0.105, 0.003],
        [-0.19, 0.11, 0.018],
        [0.02, mast, 0.003],
      ],
    ],
    [
      second,
      [
        [0.2, 0.09, 0],
        [0.04, 0.1, 0.014],
        [0.03, mast * 0.88, 0],
      ],
    ],
  ];
  for (const [tint, corners] of cloths)
    for (const s of [-1, 1]) {
      cloth(o, tint);
      face(
        o,
        corners.map(([a, y, b]): Vec3 => [a, y, b + s * 0.0006]),
        0,
        0,
        s,
      );
    }
  matt(o, RED);
  for (const s of [-1, 1])
    face(
      o,
      [
        [0.024, mast + 0.03, 0],
        [0.024, mast + 0.005, 0],
        [-0.035, mast + 0.018, 0],
      ],
      0,
      0,
      s,
    );
}

/** Boards with the boats that wait for Sunday, above the marble run. */
export function boatWall(
  x: number,
  z: number,
  turn: number,
  half: number,
  levels: readonly number[],
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      let k = 0;
      for (const y of levels) {
        wood(d, 0.4);
        slab(d, 0.13, y - 0.024, 0, 0.13, y, half, 0, { bevel: 0.004 });
        for (const b of [-half * 0.8, 0, half * 0.8]) {
          matt(d, SKY);
          face(
            d,
            [
              [0.004, y - 0.024, b + 0.01],
              [0.2, y - 0.024, b + 0.01],
              [0.004, y - 0.17, b + 0.01],
            ],
            0,
            0,
            1,
          );
          face(
            d,
            [
              [0.004, y - 0.024, b - 0.01],
              [0.2, y - 0.024, b - 0.01],
              [0.004, y - 0.17, b - 0.01],
            ],
            0,
            0,
            -1,
          );
          face(
            d,
            [
              [0.2, y - 0.024, b + 0.01],
              [0.2, y - 0.024, b - 0.01],
              [0.004, y - 0.17, b - 0.01],
              [0.004, y - 0.17, b + 0.01],
            ],
            1,
            -1,
            0,
          );
        }
        const count = Math.round((half * 2) / 0.52);
        for (let i = 0; i < count; i++, k++) {
          const b = half - ((i + 0.5) / count) * half * 2;
          racer(d.at(0.13, y, b, Math.PI / 2 + rng.range(-0.25, 0.25)), k);
        }
      }
    },
  };
}

/** Low cupboard with a long tub on it: the start of the race, as long as there is no water. */
export function raceTable(x: number, z: number, turn: number, half: number): Piece {
  const [hx, top] = [0.24, 0.62];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz: half, top: 0.8 },
    draw(d, rng) {
      matt(d, [0.9, 0.84, 0.7]);
      slab(d, 0, 0.06, 0, hx - 0.02, top - 0.03, half - 0.02, 0, { bevel: 0.006 });
      wood(d, 0.4);
      slab(d, 0, top - 0.03, 0, hx, top, half, 0, { bevel: 0.006 });
      const doors = Math.round((half * 2) / 0.6);
      for (let k = 0; k < doors; k++) {
        const b = -half + ((k + 0.5) / doors) * half * 2;
        matt(d, [CORAL, SKY, SUN, TEAL][k % 4]!);
        slab(d, hx - 0.015, 0.1, b, 0.01, top - 0.07, half / doors - 0.03, 0, { bevel: 0.004 });
        const p = sheetOn(d, hx - 0.0045, 0.33, b, 1);
        const pale = CREAM;
        if (k % 3 === 0) p.area(pale, starOf(0, 0, 0.09));
        else if (k % 3 === 1) {
          p.oval(pale, -0.02, 0, 0.09, 0.045);
          p.area(pale, [
            [0.05, 0],
            [0.13, 0.05],
            [0.13, -0.05],
          ]);
        } else {
          p.area(pale, [
            [-0.09, -0.03],
            [0.09, -0.03],
            [0.05, -0.08],
            [-0.05, -0.08],
          ]);
          p.area(pale, [
            [-0.005, -0.02],
            [-0.005, 0.11],
            [-0.08, -0.02],
          ]);
          p.area(pale, [
            [0.01, -0.02],
            [0.07, -0.02],
            [0.01, 0.08],
          ]);
        }
        brass(d);
        orb(d, hx + 0.004, 0.44, b + half / doors - 0.08, 0.014, { sides: 6, rows: 4 });
      }
      // The tub is empty, but its floor is already painted like water.
      matt(d, [0.12, 0.36, 0.48]);
      for (const s of [-1, 1]) {
        slab(d, s * 0.16, top, 0.1, 0.012, top + 0.13, half - 0.2, 0, flat);
        slab(d, 0, top, 0.1 + s * (half - 0.2), 0.172, top + 0.13, 0.012, 0, flat);
      }
      matt(d, [0.36, 0.7, 0.76]);
      d.quad(
        [-0.15, top + 0.01, 0.1 - half + 0.2],
        [-0.15, top + 0.01, 0.1 + half - 0.2],
        [0.15, top + 0.01, 0.1 + half - 0.2],
        [0.15, top + 0.01, 0.1 - half + 0.2],
      );
      for (const [k, a] of [-0.07, 0.07].entries())
        racer(d.at(a, top + 0.012, half - 0.55 - k * 0.18, -Math.PI / 2), k * 3 + 1);
      matt(d, CREAM);
      for (const s of [-1, 1])
        rod(d, [s * 0.16, top + 0.13, half - 0.95], [s * 0.16, top + 0.4, half - 0.95], 0.007, 5);
      flagLine(d, [-0.16, top + 0.4, half - 0.95], [0.16, top + 0.4, half - 0.95], 4, rng);
    },
  };
}

function flagLine(d: Draft, a: Vec3, b: Vec3, count: number, rng: Random): void {
  d.use('plaster', CREAM, 0.1, 0.4);
  line(d, a, b, 0.03, 0.003);
  for (let k = 0; k < count; k++) {
    const at = (t: number, drop: number): Vec3 => [
      a[0] + (b[0] - a[0]) * t,
      a[1] - 0.12 * t * (1 - t) - drop,
      a[2] + (b[2] - a[2]) * t,
    ];
    cloth(d, [RED, SUN, TEAL, CORAL, SKY][(k + rng.int(0, 1)) % 5]!);
    const corners = [
      at((k + 0.1) / count, 0),
      at((k + 0.9) / count, 0),
      at((k + 0.5) / count, 0.09),
    ];
    const n: Vec3 = [b[2] - a[2], 0, a[0] - b[0]];
    face(d, corners, ...n);
    face(d, corners, -n[0], 0, -n[2]);
  }
}

/** Her own boat. It has never won, as it is far too beautiful, and there is a spoon to prove it. */
export function beauty(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.24, hz: 0.42, top: 1.05 },
    glow: { x: 0.35, y: 2.2, power: 1.5 },
    draw(d) {
      matt(d, [0.93, 0.88, 0.76]);
      slab(d, 0, 0, 0, 0.22, 0.05, 0.4, 0, { bevel: 0.008 });
      slab(d, 0, 0.05, 0, 0.18, 0.6, 0.34, 0, { bevel: 0.008 });
      wood(d, 0.4);
      slab(d, 0, 0.6, 0, 0.22, 0.635, 0.4, 0, { bevel: 0.008 });
      ship(d, 0, 0.635, 0, -Math.PI / 2, 0.72);
      const o = d.at(0, 0.635, 0, -Math.PI / 2);
      // Gold where no other boat has any
      const gold = (): void => void o.use('brass', [1.1, 0.86, 0.45], 0.05, 0.3);
      gold();
      for (const s of [-1, 1]) {
        o.tube(
          curve(
            [
              [-0.35, 0.132, s * 0.05],
              [-0.1, 0.12, s * 0.094],
              [0.16, 0.12, s * 0.08],
              [0.355, 0.138, s * 0.012],
            ],
            10,
          ),
          0.007,
          5,
        );
        for (let k = 0; k < 6; k++)
          orb(o, -0.26 + k * 0.095, 0.085, s * (0.07 + 0.012 * Math.sin(k)), 0.01, {
            sides: 6,
            rows: 4,
          });
      }
      o.tube(
        curve(
          [
            [0.34, 0.13, 0],
            [0.42, 0.16, 0],
            [0.45, 0.22, 0],
            [0.41, 0.25, 0],
            [0.39, 0.21, 0],
          ],
          9,
        ),
        (t) => 0.015 * (1.1 - t * 0.6),
        6,
      );
      for (const s of [-1, 1]) {
        const p = sheetOn(
          o.at(-0.1, 0.36, s * 0.018, s > 0 ? Math.PI / 2 : -Math.PI / 2),
          0,
          0,
          0,
          1,
        );
        p.area(SUN, starOf(0, 0, 0.055, 0, 8));
        p.oval(CORAL, 0, 0, 0.022, 0.022, 0, 10);
      }
      // The wooden spoon for the last place, with a ribbon. There are seven of them.
      for (let k = 0; k < 7; k++) {
        const b = 0.24 - k * 0.08;
        wood(d, 0.2 + k * 0.1);
        rod(d, [0.19, 0.18, b], [0.19, 0.42, b], 0.007, 5);
        orb(d, 0.192, 0.45, b, 0.026, { sides: 8, rows: 5, tall: 1.35 });
        cloth(d, [RED, SKY, SUN][k % 3]!);
        orb(d, 0.198, 0.36, b, 0.014, { sides: 6, rows: 4 });
      }
    },
  };
}

/** Sea on the lower part of a wall. */
export function painted(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d) {
      const layers: readonly (readonly [
        tint: Vec3,
        y: number,
        amp: number,
        wide: number,
        shift: number,
      ])[] = [
        [[0.5, 0.74, 0.76], 1.02, 0.11, 0.62, 0.1],
        [WHITE, 0.8, 0.1, 0.5, 0.35],
        [[0.2, 0.54, 0.62], 0.765, 0.1, 0.5, 0.35],
        [[0.08, 0.36, 0.48], 0.46, 0.08, 0.44, 0.0],
      ];
      layers.forEach(([tint, y, amp, wide, shift], k) => {
        matt(d, tint);
        const x0 = 0.006 + k * 0.0013;
        const crest = (b: number): number => {
          const t = (((b / wide + shift) % 1) + 1) % 1;
          return y + amp * (1 - Math.abs(Math.sin(t * Math.PI))) ** 1.4;
        };
        const step = wide / 8;
        for (let b = -half; b < half - 1e-6; b += step) {
          const e = Math.min(half, b + step);
          d.quad([x0, 0.1, e], [x0, 0.1, b], [x0, crest(b), b], [x0, crest(e), e]);
        }
      });
    },
  };
}

/** Clouds on the ceiling, between the beams. */
export function clouds(
  height: number,
  spots: readonly (readonly [x: number, z: number, size: number])[],
): Piece {
  return {
    x: 0,
    z: 0,
    draw(d) {
      for (const [x, z, s] of spots) {
        [
          [-0.42, 0.04, 0.26],
          [0.4, 0.06, 0.3],
          [-0.05, -0.08, 0.36],
          [0.14, 0.16, 0.26],
        ].forEach(([a, b, r], k) => {
          matt(d, shade([1.1, 1.36, 1.75], 1 - 0.05 * (k % 2)));
          face(
            d,
            Array.from({ length: 16 }, (_, i): Vec3 => [
              x + (b! + Math.sin((i / 16) * TAU) * r! * 0.8) * s,
              height - 0.005 - k * 0.0012,
              z + (a! + Math.cos((i / 16) * TAU) * r! * 1.25) * s,
            ]),
            0,
            -1,
            0,
          );
        });
      }
    },
  };
}

/** River that is painted on the floor, with fish that swim to the whale. */
export function river(
  way: readonly Vec3[],
  fishes: readonly (readonly [x: number, z: number, turn: number, tint: Vec3])[],
): Piece {
  return {
    x: 0,
    z: 0,
    draw(d) {
      const points = curve(
        way.map(([x, , z]): Vec3 => [x, 0, z]),
        34,
      );
      const widths = way.map(([, w]) => w);
      const width = (t: number): number => {
        const q = t * (widths.length - 1);
        const k = Math.min(widths.length - 2, Math.floor(q));
        const e = q - k;
        return widths[k]! + (widths[k + 1]! - widths[k]!) * e * e * (3 - 2 * e);
      };
      const layers: readonly (readonly [Vec3, number])[] = [
        [[1.0, 0.95, 0.84], 1.1],
        [[0.46, 0.74, 0.78], 1],
        [[0.24, 0.56, 0.66], 0.72],
      ];
      layers.forEach(([tint, by], l) => {
        const y = 0.004 + l * 0.0014;
        matt(d, tint);
        const at = (k: number, s: number): Vec3 => {
          const [a, b] = [points[Math.max(0, k - 1)]!, points[Math.min(points.length - 1, k + 1)]!];
          const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
          const w = width(k / (points.length - 1)) * by * (1 + 0.06 * Math.sin(k * 1.7 + s + l));
          const p = points[k]!;
          return [p[0] + ((b[2] - a[2]) / long) * w * s, y, p[2] - ((b[0] - a[0]) / long) * w * s];
        };
        for (let k = 0; k < points.length - 1; k++)
          face(d, [at(k, -1), at(k + 1, -1), at(k + 1, 1), at(k, 1)], 0, 1, 0);
      });
      for (const [x, z, turn, tint] of fishes)
        posed(d, [x, 0.0085, z], UP, [Math.cos(turn), 0, Math.sin(turn)], (own) => {
          const p = sheetOn(own, 0, 0, 0, 1);
          p.oval(tint, 0, 0.03, 0.07, 0.15);
          p.area(tint, [
            [0, -0.08],
            [0.09, -0.22],
            [-0.09, -0.22],
          ]);
          p.area(CREAM, [
            [-0.066, 0.0],
            [0.066, 0.0],
            [0.06, -0.04],
            [-0.06, -0.04],
          ]);
          p.oval([0.05, 0.05, 0.06], 0.03, 0.11, 0.012, 0.012, 0, 8);
        });
    },
  };
}
