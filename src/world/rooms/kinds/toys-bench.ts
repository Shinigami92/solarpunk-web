import type { Random } from '../../random.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  candle,
  cloth,
  CORAL,
  CREAM,
  matt,
  mix,
  panel,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { sheetOn } from './theatre-flat.ts';
import { armLamp, paints, spool, TINTS } from './theatre-work.ts';
import { creature } from './toys-animals.ts';
import { BEECH, NIGHT, RED } from './toys-things.ts';
import { toolbox } from './workshop-goods.ts';
import { benchAt, mug, posed, stoolAt, vice } from './workshop-things.ts';

/** Where Otto paints faces. Nobody knows why they all look a little worried. */

const HAIR: readonly Vec3[] = [
  [0.12, 0.08, 0.06],
  [0.56, 0.24, 0.08],
  [0.86, 0.6, 0.22],
  [0.72, 0.7, 0.66],
  [0.3, 0.16, 0.08],
];
const SKIN: readonly Vec3[] = [
  [0.93, 0.73, 0.56],
  [0.52, 0.31, 0.19],
  [0.8, 0.56, 0.38],
  [0.36, 0.21, 0.14],
];

/** Head of a doll on a foot of wood. It is 1 high without its foot, and it is worried. */
export function worried(d: Draft, k: number, painted = 1, near = false): void {
  const large = near ? { sides: 16, rows: 10 } : { sides: 10, rows: 6 };
  const small = near ? { sides: 10, rows: 6 } : { sides: 6, rows: 3 };
  const edge = near ? 6 : 4;
  wood(d, 0.4);
  turned(
    d,
    0,
    -0.32,
    0,
    [
      [0.3, 0],
      [0.3, 0.06],
      [0.08, 0.12],
      [0.08, 0.4],
    ],
    8,
  );
  const skin = painted > 0 ? SKIN[k % 4]! : BEECH;
  matt(d, skin);
  turned(
    d,
    0,
    0,
    0,
    [
      [0.16, -0.02],
      [0.14, 0.12],
    ],
    9,
  );
  orb(d, 0, 0.5, 0, 0.42, { ...large, tall: 1.12 });
  orb(d, 0.42, 0.42, 0, 0.055, small);
  for (const s of [-1, 1]) orb(d, -0.02, 0.46, s * 0.42, 0.075, small);
  if (painted === 0) return;
  const at = (y: number, z: number): Vec3 => {
    const v = (y - 0.5) / (0.42 * 1.12);
    return [Math.sqrt(Math.max(0, 1 - v * v - (z / 0.42) ** 2)) * 0.42 + 0.006, y, z];
  };
  for (const s of [-1, 1]) {
    matt(d, [0.98, 0.97, 0.93]);
    orb(d, ...at(0.55, s * 0.15), 0.075, { ...small, tall: 1.15 });
    matt(
      d,
      [
        [0.1, 0.3, 0.4],
        [0.16, 0.09, 0.05],
        [0.16, 0.34, 0.16],
      ][k % 3] as unknown as Vec3,
    );
    // They look to the side, in case something falls down.
    const eye = at(0.555, s * 0.15 + 0.018 * ((k % 3) - 1));
    orb(d, eye[0] + 0.05, eye[1], eye[2], 0.036, small);
    // The inner ends of the brows go up.
    matt(d, shade(HAIR[k % 5]!, 0.8));
    d.tube([at(0.755, s * 0.06), at(0.715, s * 0.15), at(0.655, s * 0.24)], 0.017, edge);
    if (near) {
      matt(d, mix(skin, RED, 0.35));
      orb(d, at(0.38, s * 0.24)[0] - 0.025, 0.38, s * 0.24, 0.05, small);
    }
  }
  matt(d, RED);
  const mouth = k % 3;
  if (mouth === 0)
    d.tube([at(0.235, -0.09), at(0.27, -0.03), at(0.27, 0.03), at(0.235, 0.09)], 0.015, edge);
  else if (mouth === 1)
    d.tube(
      [at(0.25, -0.1), at(0.275, -0.05), at(0.245, 0), at(0.275, 0.05), at(0.25, 0.1)],
      0.014,
      edge,
    );
  else orb(d, ...at(0.255, 0), 0.034, { ...small, tall: 1.2 });
  if (painted < 1) return;
  cloth(d, HAIR[k % 5]!);
  if (k % 4 === 1) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      orb(d, -0.06 + Math.cos(a) * 0.22, 0.88 - 0.06 * Math.cos(a), Math.sin(a) * 0.29, 0.13, {
        sides: 6,
        rows: 3,
      });
    }
    orb(d, -0.1, 0.94, 0, 0.2, { sides: 7, rows: 4 });
    return;
  }
  orb(d, -0.075, 0.56, 0, 0.435, { ...large, tall: 1.12 });
  if (k % 4 === 2)
    for (const s of [-1, 1])
      d.tube(
        curve(
          [
            [-0.05, 0.6, s * 0.4],
            [0.02, 0.3, s * 0.52],
            [0.05, 0.02, s * 0.48],
          ],
          7,
        ),
        (t) => 0.085 * (1.1 - t * 0.6),
        6,
      );
  if (k % 4 === 3) orb(d, -0.15, 1.08, 0, 0.17, { sides: 7, rows: 4 });
  if (k % 4 === 0) {
    matt(d, [RED, TEAL, SUN][k % 3]!);
    turned(
      d,
      -0.04,
      0.8,
      0,
      [
        [0.36, 0],
        [0.4, 0.05],
        [0.3, 0.22],
        [0.1, 0.32],
        [0, 0.33],
      ],
      9,
    );
  }
}

const head = (
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  size: number,
  k: number,
  painted = 1,
): void =>
  posed(
    d,
    [x, y + 0.32 * size, z],
    [Math.cos(turn), 0, Math.sin(turn)],
    [0, 1, 0],
    (own) => worried(own, k, painted, size > 0.3),
    size,
  );

/** The bench stands with its back to a wall and is worked at from x. */
export function faceBench(x: number, z: number, half: number): Piece {
  const [hx, tall] = [0.36, 0.84];
  return {
    x,
    z,
    large: true,
    solid: { hx, hz: half, top: tall },
    more: [{ x: hx + 0.42, z: -0.62, hx: 0.17, hz: 0.17, top: 0.46, walkable: true }],
    glow: { x: 0.45, y: 1.9, power: 2.1 },
    draw(d, rng) {
      benchAt(d, hx, half, tall, 2);
      stoolAt(d, hx + 0.42, -0.62, 0.46, SUN);
      // Two boards on the wall, full of faces
      for (const [j, y] of [1.42, 1.88].entries()) {
        wood(d, 0.3 + j * 0.3);
        slab(d, -hx + 0.11, y - 0.026, 0, 0.11, y, half, 0, { bevel: 0.004 });
        for (const b of [-half * 0.7, 0, half * 0.7])
          slab(d, -hx + 0.07, y - 0.15, b, 0.07, y - 0.026, 0.014, 0, { bevel: 0 });
        const count = Math.round((half * 2) / 0.35);
        for (let k = 0; k < count; k++) {
          const b = half - ((k + 0.5) / count) * half * 2;
          head(
            d,
            -hx + 0.12,
            y,
            b,
            rng.range(-0.25, 0.25),
            0.235 + 0.02 * ((k * 5) % 3),
            k * 3 + j * 7,
            j === 1 && k > count - 4 ? 0 : 1,
          );
        }
      }
      // The one he is working on is as large as a pumpkin.
      head(d, -0.02, tall, 0.12, 0.12, 0.42, 8, 0.5);
      paints(d, 0.16, tall, -0.28, TINTS);
      armLamp(d, -0.2, tall, 0.62, -0.5, RED);
      brushesIn(d, 0.12, tall, 0.52, rng);
      candle(d, -0.1, tall, -0.62, 0.13);
      // Wax, string and wood
      for (const [a, b, r, tint] of [
        [0.12, 0.86, 0.055, [0.9, 0.62, 0.2]],
        [0.02, 0.96, 0.05, [0.95, 0.72, 0.3]],
        [0.16, 1.0, 0.045, [0.86, 0.56, 0.16]],
      ] as const) {
        matt(d, tint as unknown as Vec3);
        turned(
          d,
          a,
          tall,
          b,
          [
            [r, 0],
            [r * 0.96, 0.035],
            [r * 0.7, 0.045],
            [0, 0.045],
          ],
          12,
        );
      }
      for (const [k, b] of [1.2, 1.32, 1.43].entries())
        spool(d, -0.05 + 0.06 * (k % 2), tall, b, [RED, CREAM, NIGHT][k]!);
      d.use('plaster', [0.82, 0.7, 0.5], 0.2, 0.4);
      orb(d, 0.18, tall + 0.055, 1.28, 0.06, { sides: 10, rows: 6 });
      d.tube(
        curve(
          [
            [0.18, tall + 0.01, 1.22],
            [0.26, tall + 0.006, 1.1],
            [0.2, tall + 0.006, 0.7],
            [0.27, tall + 0.006, 0.4],
          ],
          14,
        ),
        0.004,
        4,
      );
      wood(d, 0.6);
      for (let k = 0; k < 5; k++)
        slab(
          d,
          -0.12,
          tall + k * 0.034,
          1.72 - (k % 2) * 0.02,
          0.1,
          tall + 0.032 + k * 0.034,
          0.13,
          rng.range(-0.2, 0.2),
          { bevel: 0.003 },
        );
      vice(d, 0.24, tall, -1.28, [0.16, 0.36, 0.3]);
      toolbox(d, rng, -0.14, tall, -1.62, 0.2);
      mug(d, 0.2, tall, -0.92, SKY);
      creature(d.at(0.1, tall, -1.05, 0.7), 'bear', 0.9);
    },
  };
}

function brushesIn(d: Draft, x: number, y: number, z: number, rng: Random): void {
  d.use('ceramic', TEAL, 0.05, 0.3);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.038, 0],
      [0.042, 0.1],
      [0.037, 0.1],
      [0.036, 0.07],
      [0, 0.07],
    ],
    11,
  );
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    const [u, w] = [Math.cos(a), Math.sin(a)];
    const h = rng.range(0.2, 0.27);
    wood(d, k * 0.1);
    d.tube(
      [
        [x + u * 0.012, y + 0.06, z + w * 0.012],
        [x + u * 0.05, y + h, z + w * 0.05],
      ],
      0.004,
      4,
    );
    matt(d, [RED, SUN, NIGHT, CREAM, TEAL, CORAL, [0.2, 0.42, 0.16] as Vec3][k]!);
    orb(d, x + u * 0.053, y + h + 0.012, z + w * 0.053, 0.008, { sides: 5, rows: 4, tall: 2 });
  }
}

const FUR: Vec3 = [0.48, 0.28, 0.13];
const fur = (d: Draft, by = 1): void => void d.use('fabric', shade(FUR, by), 0.2, 0.05);

/** Ear of cloth with a light inside, 1 high. Its cut edge is at the bottom. */
function ear(d: Draft, tint: Vec3, inner: Vec3, long = 1): void {
  const line = (r: number): Vec2[] =>
    Array.from({ length: 13 }, (_, k): Vec2 => [
      Math.cos((k / 12) * Math.PI) * r * 0.62,
      Math.sin((k / 12) * Math.PI) * r * long,
    ]);
  for (const s of [1, -1]) {
    cloth(d, tint);
    const rim = line(1);
    for (let k = 0; k < rim.length - 1; k++) {
      const [a, b] = [rim[k]!, rim[k + 1]!];
      face(
        d,
        [
          [0, a[1], -a[0]],
          [0, b[1], -b[0]],
          [s * 0.1, b[1] * 0.84, -b[0] * 0.84],
          [s * 0.1, a[1] * 0.84, -a[0] * 0.84],
        ],
        s,
        a[1],
        0,
      );
    }
    face(
      d,
      line(0.84).map(([u, v]): Vec3 => [s * 0.1, v, -u]),
      s,
      0,
      0,
    );
    if (s > 0) {
      cloth(d, inner);
      face(
        d,
        line(0.62).map(([u, v]): Vec3 => [0.112, v + 0.02, -u]),
        1,
        0,
        0,
      );
    }
  }
}

/** The bear that is older than Otto. He sits upright, as he knows how this goes. */
function oldBear(d: Draft): void {
  const soft = { sides: 16, rows: 10 };
  fur(d);
  orb(d, 0, 0.36, 0, 0.33, { ...soft, tall: 1.15 });
  orb(d, 0.05, 0.9, 0, 0.255, { ...soft, tall: 0.95 });
  for (const s of [-1, 1]) {
    d.tube(
      curve(
        [
          [0.05, 0.12, s * 0.2],
          [0.28, 0.1, s * 0.27],
          [0.46, 0.1, s * 0.3],
        ],
        7,
      ),
      (t) => 0.135 - 0.02 * t,
      11,
    );
    d.tube(
      curve(
        [
          [-0.02, 0.62, s * 0.24],
          [0.1, 0.46, s * 0.42],
          [0.26, 0.36, s * 0.4],
        ],
        7,
      ),
      (t) => 0.1 - 0.012 * t,
      10,
    );
    orb(d, 0.27, 0.35, s * 0.4, 0.09, { sides: 10, rows: 6 });
    // Soles, with a patch on one of them
    fur(d, 1.5);
    posed(d, [0.475, 0.115, s * 0.3], [1, 0, 0], [0, 1, 0], (own) =>
      orb(own, 0, 0, 0, 0.128, { sides: 12, rows: 7, tall: 1.08 }),
    );
    fur(d);
  }
  fur(d, 1.5);
  orb(d, 0.265, 0.84, 0, 0.115, { sides: 12, rows: 7, tall: 0.84 });
  orb(d, 0.12, 0.34, 0, 0.24, { sides: 14, rows: 8, tall: 1.15 });
  d.use('ceramic', [0.03, 0.025, 0.025], 0, 0.3);
  orb(d, 0.375, 0.885, 0, 0.036, { sides: 9, rows: 6, tall: 0.8 });
  orb(d, 0.27, 0.985, 0.095, 0.026, { sides: 9, rows: 6 });
  // One eye is a button, from the war against the vacuum cleaner.
  matt(d, SKY);
  posed(d, [0.272, 0.985, -0.095], [0, 1, 0], [0.95, 0.1, -0.3], (own) =>
    turned(
      own,
      0,
      0,
      0,
      [
        [0.036, 0],
        [0.036, 0.008],
        [0.028, 0.011],
        [0, 0.007],
      ],
      12,
    ),
  );
  matt(d, [0.12, 0.08, 0.06]);
  d.tube(
    curve(
      [
        [0.36, 0.79, -0.06],
        [0.375, 0.772, 0],
        [0.36, 0.79, 0.06],
      ],
      6,
    ),
    0.006,
    4,
  );
  d.tube(
    [
      [0.377, 0.86, 0],
      [0.38, 0.775, 0],
    ],
    0.005,
    4,
  );
  // One ear is there, the other place is open and has threads.
  posed(
    d,
    [0.03, 1.08, 0.155],
    [1, 0, 0],
    [0, 0.86, 0.5],
    (own) => ear(own, FUR, shade(FUR, 1.6), 0.9),
    0.15,
  );
  cloth(d, CREAM);
  orb(d, 0.03, 1.095, -0.15, 0.052, { sides: 8, rows: 5, tall: 0.6 });
  matt(d, RED);
  for (let k = 0; k < 5; k++)
    d.tube(
      [
        [0.055, 1.105, -0.12 - k * 0.018],
        [0.075, 1.15 + 0.012 * (k % 2), -0.115 - k * 0.022],
      ],
      0.0035,
      3,
    );
  // Patches, and a bow tie for the visit to the doctor
  for (const [y, b, r, tint] of [
    [0.5, -0.12, 0.07, SUN],
    [0.24, 0.13, 0.06, TEAL],
  ] as const) {
    const own = sheetOn(d, Math.sqrt(0.24 ** 2 - b * b) + 0.135, y, b, r, { step: 0.002 });
    own.area(tint, [
      [-1, -0.8],
      [0.9, -1],
      [1, 0.85],
      [-0.85, 1],
    ]);
  }
  cloth(d, RED);
  for (const s of [-1, 1])
    for (const t of [1, -1])
      face(
        d,
        [
          [0.27, 0.66, 0],
          [0.27, 0.735, s * 0.13],
          [0.27, 0.585, s * 0.13],
        ],
        t,
        0,
        0,
      );
  orb(d, 0.275, 0.66, 0, 0.032, { sides: 8, rows: 5 });
}

/** The chair for patients. The bear in it comes every ten years, for a new ear. */
export function patient(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.42, hz: 0.5, top: 1.5 },
    glow: { x: 0.9, y: 2.1, power: 1.9 },
    draw(d) {
      wood(d, 0.4);
      for (const a of [-0.3, 0.3])
        for (const s of [-1, 1])
          turned(
            d,
            a,
            0,
            s * 0.36,
            [
              [0.03, 0],
              [0.045, 0.06],
              [0.035, 0.16],
            ],
            9,
          );
      const velvet = (by: number): void => cloth(d, [0.1 * by, 0.3 * by, 0.28 * by]);
      velvet(1);
      slab(d, 0, 0.16, 0, 0.4, 0.42, 0.44, 0, { bevel: 0.03 });
      velvet(1.25);
      slab(d, 0.03, 0.42, 0, 0.36, 0.5, 0.34, 0, { bevel: 0.03 });
      velvet(1.05);
      for (const s of [-1, 1]) {
        slab(d, 0, 0.42, s * 0.42, 0.38, 0.7, 0.07, 0, { bevel: 0.03 });
        rod(d, [-0.36, 0.72, s * 0.42], [0.39, 0.72, s * 0.42], 0.085, 10);
      }
      // A high back with buttons
      posed(d, [-0.3, 0.42, 0], [0.98, 0.17, 0], [-0.17, 0.98, 0], (own) => {
        cloth(own, [0.105, 0.31, 0.29]);
        slab(own, 0, 0, 0, 0.08, 1.12, 0.46, 0, { bevel: 0.05 });
        brass(own);
        for (let k = 0; k < 9; k++)
          orb(own, 0.082, 0.3 + Math.floor(k / 3) * 0.3, ((k % 3) - 1) * 0.28, 0.018, {
            sides: 7,
            rows: 4,
          });
      });
      oldBear(d.at(0.02, 0.47, 0, 0));
    },
  };
}

/** Little table on wheels beside the patient: the new ear, thread, and a cup of tea for the bear. */
export function trolley(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.24, hz: 0.34, top: 0.78 },
    draw(d, rng) {
      matt(d, CREAM);
      for (const y of [0.24, 0.72]) slab(d, 0, y, 0, 0.22, y + 0.022, 0.32, 0, { bevel: 0.006 });
      brass(d);
      for (const a of [-0.2, 0.2])
        for (const s of [-1, 1]) {
          rod(d, [a, 0.05, s * 0.3], [a, 0.8, s * 0.3], 0.011, 6);
          orb(d, a, 0.035, s * 0.3, 0.035, { sides: 7, rows: 5 });
        }
      posed(
        d,
        [0.04, 0.75, 0.12],
        [0, 1, 0],
        [0.4, 0, -0.92],
        (own) => ear(own, FUR, shade(FUR, 1.6), 0.9),
        0.17,
      );
      for (const [k, b] of [-0.06, -0.16, -0.24].entries())
        spool(d, 0.12, 0.742, b, [RED, FUR, CREAM][k]!);
      mug(d, -0.1, 0.742, -0.2, RED);
      brass(d);
      rod(d, [-0.12, 0.75, 0.02], [0.02, 0.75, -0.08], 0.003, 4);
      cloth(d, CREAM);
      for (let k = 0; k < 7; k++)
        orb(d, rng.range(-0.12, 0.12), 0.31 + 0.05 * (k % 2), rng.range(-0.2, 0.2), 0.06, {
          sides: 7,
          rows: 5,
        });
    },
  };
}

/** Ears of all sizes on a line, from the mouse to the elephant. */
export function earLine(x: number, y: number, z: number, turn: number, half: number): Piece {
  const kinds: readonly (readonly [size: number, long: number, tint: Vec3, inner: Vec3])[] = [
    [0.07, 1, [0.5, 0.5, 0.52], [0.9, 0.6, 0.58]],
    [0.12, 0.9, FUR, shade(FUR, 1.6)],
    [0.1, 2.5, [0.76, 0.7, 0.62], [0.92, 0.66, 0.62]],
    [0.12, 1.3, [0.82, 0.34, 0.1], CREAM],
    [0.15, 0.9, [0.16, 0.13, 0.12], [0.4, 0.3, 0.26]],
    [0.11, 2.3, [0.95, 0.92, 0.88], [0.92, 0.66, 0.62]],
    [0.13, 1, [0.9, 0.56, 0.5], [0.95, 0.74, 0.68]],
    [0.23, 1.15, [0.46, 0.54, 0.62], [0.78, 0.6, 0.6]],
    [0.13, 0.95, [0.86, 0.66, 0.34], CREAM],
  ];
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      const at = (t: number): Vec3 => [0.14, -0.14 * 4 * t * (1 - t), half - t * half * 2];
      brass(d);
      for (const s of [-1, 1]) {
        rod(d, [0, 0.02, s * half], [0.14, 0.02, s * half], 0.012, 6);
        orb(d, 0.15, 0.02, s * half, 0.022, { sides: 8, rows: 5 });
      }
      d.use('plaster', CREAM, 0.1, 0.4);
      d.tube(
        Array.from({ length: 15 }, (_, k) => at(k / 14)),
        0.005,
        4,
      );
      kinds.forEach(([size, long, tint, inner], k) => {
        const p = at((k + 0.6) / (kinds.length + 0.2));
        // They hang upside down, held at the edge that will be sewn.
        posed(
          d,
          [p[0], p[1] - 0.008, p[2]],
          [1, 0, 0],
          [0, -1, 0.06 * ((k % 3) - 1)],
          (own) => ear(own, tint, inner, long),
          size,
        );
        matt(d, [RED, SUN, TEAL][k % 3]!);
        for (const s of [-1, 1])
          slab(d, p[0], p[1] - 0.03, p[2] + s * size * 0.34, 0.012, p[1] + 0.025, 0.006, 0, {
            bevel: 0,
          });
      });
    },
  };
}

/** Drawing of a bear with everything that can be repaired. That is all of it. */
export function bearChart(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      wood(d, 0.5);
      for (const s of [-1, 1]) rod(d, [0.02, s * 0.5, -0.4], [0.02, s * 0.5, 0.4], 0.018, 8);
      matt(d, [0.93, 0.88, 0.74]);
      panel(d, 0.012, -0.5, 0.5, -0.37, 0.37);
      const p = sheetOn(d, 0.0125, 0, 0, 1);
      const coat: Vec3 = [0.62, 0.4, 0.2];
      for (const s of [-1, 1]) {
        p.oval(coat, s * 0.095, 0.29, 0.045, 0.045);
        p.oval([0.86, 0.66, 0.44], s * 0.095, 0.29, 0.024, 0.024);
        p.oval(coat, s * 0.15, 0.02, 0.045, 0.12, s * 0.5);
        p.oval(coat, s * 0.09, -0.24, 0.055, 0.12, s * 0.2);
      }
      p.oval(coat, 0, -0.05, 0.13, 0.17);
      p.oval([0.86, 0.66, 0.44], 0, -0.07, 0.08, 0.11);
      p.oval(coat, 0, 0.2, 0.12, 0.11);
      p.oval([0.86, 0.66, 0.44], 0, 0.165, 0.05, 0.04);
      p.oval([0.05, 0.04, 0.04], 0, 0.182, 0.017, 0.012);
      for (const s of [-1, 1]) p.oval([0.05, 0.04, 0.04], s * 0.045, 0.23, 0.012, 0.012);
      // Lines to the names, which are only waves
      const wave = (u: number, v: number, n: number): void =>
        p.line(
          [0.24, 0.22, 0.2],
          Array.from({ length: n }, (_, k): Vec2 => [u + k * 0.014, v + (k % 2) * 0.012]),
          0.0022,
        );
      for (const [u, v, a, b, n] of [
        [0.1, 0.3, 0.25, 0.38, 7],
        [0.06, 0.23, 0.26, 0.2, 6],
        [0.16, 0.0, 0.26, 0.02, 6],
        [0.1, -0.26, 0.25, -0.2, 7],
      ] as const) {
        p.line(
          RED,
          [
            [u, v],
            [a, b],
          ],
          0.0025,
        );
        wave(a + 0.005, b, n);
      }
      for (const [u, v, a, b, n] of [
        [-0.1, 0.3, -0.25, 0.4, 7],
        [-0.04, -0.06, -0.25, -0.04, 7],
        [-0.1, -0.24, -0.25, -0.3, 6],
      ] as const) {
        p.line(
          RED,
          [
            [u, v],
            [a, b],
          ],
          0.0025,
        );
        wave(a - 0.1, b, n);
      }
      for (const [k, u] of [-0.2, 0, 0.2].entries()) {
        p.oval([RED, SUN, TEAL][k]!, u, -0.44, 0.022, 0.022, 0, 10);
      }
    },
  };
}
