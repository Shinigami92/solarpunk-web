import type { Random } from '../../random.ts';
import { orb, plank, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, hoop, lathe, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { shelves } from '../furniture.ts';
import type { Piece } from '../room.ts';
import {
  CORAL,
  CREAM,
  flat,
  glaze,
  matt,
  mix,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { ellipse, inkOn, type Box, type Ink } from './print-paper.ts';
import { hanging, lying } from './study-paper.ts';
import { bow2, starOf } from './theatre-flat.ts';
import { posed } from './workshop-things.ts';

/** Records: four thousand on the wall, one on the plate, and what they are played with. */

const NIGHT: Vec3 = [0.05, 0.06, 0.12];
const PAIRS: readonly (readonly [Vec3, Vec3, Vec3])[] = [
  [SUN, [0.62, 0.12, 0.07], CREAM],
  [NIGHT, SUN, CORAL],
  [TEAL, CREAM, SUN],
  [CORAL, NIGHT, CREAM],
  [CREAM, CORAL, TEAL],
  [PLUM, SUN, CREAM],
  [SKY, CREAM, NIGHT],
  [[0.16, 0.24, 0.14], SUN, CREAM],
];

/** Front of a record, 1 wide and 1 high. No two neighbours look the same. */
export function cover(p: Ink, k: number): void {
  const [back, one, two] = PAIRS[(k * 3 + Math.floor(k / 8)) % PAIRS.length]!;
  p.boxes(back, [[-0.5, -0.5, 0.5, 0.5]]);
  const what = k % 9;
  if (what === 0)
    for (const [i, r] of [0.42, 0.33, 0.24, 0.15, 0.06].entries())
      p.oval(i % 2 ? back : one, 0, 0, r, r, 0, 22);
  else if (what === 1) {
    p.oval(one, 0.08, 0.1, 0.26, 0.26, 0, 20);
    p.area(two, [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, -0.12],
      [0.2, 0.06],
      [-0.06, -0.18],
      [-0.28, 0],
      [-0.5, -0.2],
    ]);
  } else if (what === 2)
    p.boxes(
      one,
      Array.from({ length: 6 }, (_, i): Box => [
        -0.4,
        -0.38 + i * 0.13,
        -0.4 + 0.8 * [0.5, 0.9, 1, 0.75, 0.4, 0.2][i]!,
        -0.3 + i * 0.13,
      ]),
    );
  else if (what === 3) {
    for (let i = 0; i < 3; i++)
      p.line(
        i === 1 ? two : one,
        Array.from({ length: 15 }, (_, t): Vec2 => [
          -0.42 + t * 0.06,
          0.2 - i * 0.2 + 0.08 * Math.sin(t * 0.9 + i),
        ]),
        0.03,
      );
  } else if (what === 4) {
    // A face in profile that sings
    p.area(one, [
      [-0.3, -0.5],
      [0.1, -0.5],
      [0.08, -0.3],
      [0.24, -0.27],
      [0.22, -0.16],
      [0.14, -0.1],
      [0.26, -0.02],
      [0.2, 0.05],
      [0.22, 0.2],
      [0.08, 0.36],
      [-0.18, 0.38],
      [-0.34, 0.2],
      [-0.32, -0.1],
    ]);
    p.oval(two, 0.3, 0.3, 0.05, 0.04, 0.4, 9);
    p.line(
      two,
      [
        [0.34, 0.3],
        [0.36, 0.46],
      ],
      0.012,
    );
  } else if (what === 5) {
    p.together(() => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        p.area(
          one,
          [
            [0, 0],
            [Math.cos(a) * 0.62, Math.sin(a) * 0.62],
            [Math.cos(a + 0.26) * 0.62, Math.sin(a + 0.26) * 0.62],
          ].map(([u, v]): Vec2 => [
            Math.max(-0.5, Math.min(0.5, u!)),
            Math.max(-0.5, Math.min(0.5, v!)),
          ]),
        );
      }
    });
    p.oval(two, 0, 0, 0.15, 0.15, 0, 16);
  } else if (what === 6) {
    p.area(one, bow2(0, -0.2, 0.34, 0, Math.PI, 16));
    p.boxes(two, [
      [-0.42, -0.26, 0.42, -0.2],
      [-0.42, -0.34, 0.42, -0.31],
    ]);
    p.area(two, starOf(0.26, 0.32, 0.08));
  } else if (what === 7) {
    p.together(() => {
      for (let i = 0; i < 9; i++)
        p.oval(one, -0.28 + (i % 3) * 0.28, -0.28 + Math.floor(i / 3) * 0.28, 0.1, 0.1, 0, 12);
    });
    p.oval(two, 0, 0, 0.1, 0.1, 0, 12);
  } else {
    p.area(one, ellipse(-0.12, -0.02, 0.13, 0.3, 0.5, 14));
    p.area(two, ellipse(0.14, 0.04, 0.12, 0.28, -0.5, 14));
    p.line(
      CREAM,
      [
        [0, -0.42],
        [0, 0.1],
      ],
      0.012,
    );
  }
}

/** Record in its cover that stands on something and leans back at a wall. */
export function standing(
  d: Draft,
  x: number,
  y: number,
  z: number,
  k: number,
  lean = 0.12,
  size = 0.31,
): void {
  const up: Vec3 = [-Math.sin(lean), Math.cos(lean), 0];
  const o: Vec3 = [x + (up[0] * size) / 2, y + (up[1] * size) / 2, z];
  matt(d, shade(CREAM, 0.6));
  plank(d, [x, y, z], [x + up[0] * size, y + up[1] * size, z], size, 0.004, [1, lean, 0], flat);
  cover(inkOn(d, { o: [o[0] + 0.0025, o[1], o[2]], right: [0, 0, -1], up }, size, 0.0005), k);
}

const TONES: readonly Vec3[] = [
  [0.62, 0.14, 0.09],
  [0.86, 0.46, 0.12],
  [0.9, 0.78, 0.5],
  [0.3, 0.42, 0.18],
  [0.08, 0.34, 0.36],
  [0.12, 0.2, 0.42],
  [0.34, 0.13, 0.3],
  [0.08, 0.08, 0.1],
];

/** How many records Kofi has, and he knows all of them. */
const COUNT = 4000;
const LEVELS = [0.1, 0.45, 0.8, 1.15, 1.5, 1.85, 2.2] as const;

/** Shelves of records along a whole wall. Those who count will find four thousand of them. */
export function recordWall(x: number, z: number, half: number): Piece {
  const parts = Math.max(1, Math.round((half * 2) / 0.95));
  // In some places a few of them look into the room.
  const shown = (part: number, row: number): boolean =>
    row > 1 && row < 6 && (part * 5 + row * 7) % 11 === 3;
  const places: number[] = [];
  for (let row = 0; row < LEVELS.length; row++)
    for (let part = 0; part < parts; part++) if (!shown(part, row)) places.push(row * parts + part);
  const deep = 0.34;
  return shelves(x + deep / 2, z, 0, {
    half,
    deep,
    tall: 2.55,
    levels: LEVELS,
    fill(d, rng, level, from, to) {
      const row = LEVELS.findIndex((y) => Math.abs(y - level) < 0.01);
      const part = Math.round(((from + half) / (half * 2)) * parts - 0.02);
      const place = places.indexOf(row * parts + part);
      const size = 0.302;
      if (place < 0) {
        for (const [k, b] of [0.27, 0.73].entries())
          standing(d, 0.32, level + 0.001, from + (to - from) * b, part * 3 + row * 5 + k, 0.1);
        return;
      }
      const all = Math.floor(COUNT / places.length) + (place < COUNT % places.length ? 1 : 0);
      const thick = (to - from) / all;
      // Every compartment has a mood, which slowly changes along the wall.
      const mood = ((part * 0.62 + row * 1.7) % TONES.length) | 0;
      let end = to;
      for (let k = 0; k < all; k++) {
        const own = rng.chance(0.55)
          ? TONES[(mood + rng.int(0, 1)) % TONES.length]!
          : rng.pick(TONES);
        const out = 0.305 + (rng.chance(0.05) ? rng.range(0.012, 0.03) : rng.range(-0.004, 0.004));
        matt(d, mix(own, [0.4, 0.33, 0.24], rng.range(0, 0.4)));
        const next = end - thick;
        d.quad(
          [out, level, end],
          [out, level, next + 0.0008],
          [out, level + size, next + 0.0008],
          [out, level + size, end],
        );
        end = next;
      }
      if (level > 1.7) return;
      matt(d, [0.5, 0.45, 0.36]);
      d.quad(
        [0.05, level + size - 0.003, from],
        [0.05, level + size - 0.003, to],
        [0.3, level + size - 0.003, to],
        [0.3, level + size - 0.003, from],
      );
    },
  });
}

/** Ladder with wheels, for the upper rows. It hangs in a rail and looks along x. */
export function shelfLadder(x: number, z: number, half: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.22, hz: 0.24, top: 2.4 },
    draw(d) {
      const at = (y: number, side: number): Vec3 => [0.2 - y * 0.115, y, side * 0.2];
      wood(d, 0.15);
      for (const s of [-1, 1]) rod(d, at(0.05, s), at(2.52, s), 0.018, 6);
      for (let k = 1; k < 9; k++) rod(d, at(k * 0.28, -1), at(k * 0.28, 1), 0.012, 5);
      brass(d);
      rod(d, [-0.12, 2.44, -half], [-0.12, 2.44, half], 0.012, 7);
      for (const s of [-1, 1]) {
        rod(d, [0.2, 0.04, s * 0.215], [0.2, 0.04, s * 0.19], 0.042, 11);
        d.tube(
          [
            [-0.075, 2.4, s * 0.2],
            [-0.1, 2.47, s * 0.2],
            [-0.13, 2.47, s * 0.2],
          ],
          0.009,
          5,
        );
      }
    },
  };
}

/** Black disc with grooves and a coloured label. */
export function record(d: Draft, x: number, y: number, z: number, label: Vec3, r = 0.15): void {
  glaze(d, [0.035, 0.035, 0.04]);
  turned(
    d,
    x,
    y,
    z,
    [
      [r, 0],
      [r, 0.003],
      [r * 0.97, 0.004],
    ],
    28,
  );
  for (const [k, q] of [0.97, 0.82, 0.8, 0.6, 0.58].entries()) {
    glaze(d, k % 2 ? [0.1, 0.1, 0.11] : [0.03, 0.03, 0.035]);
    turned(
      d,
      x,
      y,
      z,
      [
        [r * q, 0.004],
        [r * ([0.82, 0.8, 0.6, 0.58, 0.36][k] ?? 0), 0.004],
      ],
      28,
    );
  }
  matt(d, label);
  turned(
    d,
    x,
    y,
    z,
    [
      [r * 0.36, 0.0042],
      [0, 0.0044],
    ],
    18,
  );
  brass(d);
  orb(d, x, y + 0.006, z, 0.005, { sides: 6, rows: 4 });
}

/** Turntable of wood with a heavy plate. Its front looks along x. */
export function turntable(d: Draft, tint: Vec3, label: Vec3): void {
  wood(d, 0.2);
  slab(d, 0, 0.015, 0, 0.19, 0.085, 0.235, 0, { bevel: 0.008 });
  matt(d, [0.07, 0.07, 0.08]);
  for (const a of [-0.14, 0.14])
    for (const b of [-0.18, 0.18])
      turned(
        d,
        a,
        0,
        b,
        [
          [0.022, 0],
          [0.022, 0.016],
        ],
        8,
      );
  matt(d, tint);
  slab(d, 0, 0.085, 0, 0.182, 0.091, 0.227, 0, flat);
  d.use('iron', [1.6, 1.6, 1.62], 0.1, 0.4);
  turned(
    d,
    0,
    0.091,
    0.045,
    [
      [0.155, 0],
      [0.16, 0.012],
      [0.155, 0.02],
      [0.15, 0.021],
    ],
    28,
  );
  record(d, 0, 0.112, 0.045, label);
  // Arm
  brass(d);
  turned(
    d,
    -0.13,
    0.091,
    -0.17,
    [
      [0.034, 0],
      [0.032, 0.02],
      [0.016, 0.026],
      [0.016, 0.05],
      [0, 0.052],
    ],
    12,
  );
  d.tube(
    curve(
      [
        [-0.165, 0.138, -0.182],
        [-0.13, 0.14, -0.17],
        [0.03, 0.142, -0.135],
        [0.07, 0.131, -0.075],
      ],
      8,
    ),
    0.0052,
    6,
  );
  matt(d, [0.09, 0.09, 0.1]);
  slab(d, 0.077, 0.118, -0.064, 0.014, 0.134, 0.01, 0.9, flat);
  rod(d, [-0.19, 0.137, -0.19], [-0.165, 0.138, -0.182], 0.016, 8);
  brass(d);
  for (const b of [-0.2, -0.155])
    turned(
      d,
      0.145,
      0.091,
      b,
      [
        [0.015, 0],
        [0.013, 0.013],
        [0, 0.014],
      ],
      10,
    );
}

/** Gramophone whose horn sings out of the window. The horn looks along x. */
export function gramophone(d: Draft, y: number): void {
  const o = d.at(0, y, 0, 0);
  wood(o, 0.1);
  slab(o, 0, 0, 0, 0.21, 0.035, 0.21, 0, { bevel: 0.01 });
  slab(o, 0, 0.035, 0, 0.18, 0.17, 0.18, 0, { bevel: 0.006 });
  slab(o, 0, 0.17, 0, 0.2, 0.19, 0.2, 0, { bevel: 0.008 });
  brass(o);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) orb(o, a * 0.17, 0.1, b * 0.17, 0.02, { tall: 3, sides: 6, rows: 5 });
  record(o, 0.02, 0.2, 0, [0.7, 0.16, 0.08], 0.14);
  brass(o);
  rod(o, [0, 0.1, 0.18], [0, 0.1, 0.27], 0.007, 6);
  rod(o, [0, 0.1, 0.265], [0, 0.03, 0.275], 0.007, 6);
  o.tube(
    curve(
      [
        [0.05, 0.22, 0.02],
        [-0.06, 0.24, 0.0],
        [-0.2, 0.27, 0],
        [-0.24, 0.36, 0],
        [-0.2, 0.46, 0],
      ],
      12,
    ),
    0.015,
    8,
  );
  // The horn opens like a flower.
  const c = Math.cos(0.72);
  const s = Math.sin(0.72);
  const line: Vec2[] = [
    [0.017, 0],
    [0.026, 0.1],
    [0.044, 0.22],
    [0.082, 0.34],
    [0.15, 0.43],
    [0.25, 0.49],
    [0.3, 0.495],
  ];
  const petals = (a: number, t: number): number => 1 + 0.07 * t * t * Math.cos(a * 9);
  posed(o, [-0.2, 0.455, 0], [c, -s, 0], [s, c, 0], (own) => {
    own.use('brass', [1, 0.72, 0.4], 0.1, 0.3);
    lathe(own, 0, 0, line, 27, { plain: true, shape: petals });
    own.use('ceramic', [0.62, 0.1, 0.07], 0.05, 0.3);
    lathe(own, 0, 0, line.map(([r, h]) => [r - 0.004, h + 0.002] as const).toReversed(), 27, {
      plain: true,
      shape: (a, t) => petals(a, 1 - t),
    });
  });
}

/** Crate of records whose covers can be leafed through. Its front looks along x. */
export function recordCrate(d: Draft, rng: Random, count: number, first: number): void {
  const [hx, hz] = [0.2, 0.18];
  for (const [k, s] of [-1, 1].entries()) {
    wood(d, k * 0.3 + 0.2);
    for (const y of [0.0, 0.13]) {
      slab(d, s * hx, y, 0, 0.008, y + 0.105, hz, 0, flat);
      slab(d, 0, y, s * hz, hx + 0.008, y + 0.105, 0.008, 0, flat);
    }
  }
  slab(d, 0, 0, 0, hx, 0.012, hz, 0, flat);
  for (let k = 0; k < count; k++) {
    const x = -hx + 0.07 + (k / count) * (hx * 2 - 0.09);
    const lean = 0.3 - (k / count) * 0.25 + rng.range(-0.02, 0.02);
    if (k > count - 4) standing(d, x, 0.014, rng.range(-0.008, 0.008), first + k, lean);
    else {
      matt(d, rng.pick(TONES));
      plank(
        d,
        [x, 0.014, 0],
        [x - Math.sin(lean) * 0.31, 0.014 + Math.cos(lean) * 0.31, 0],
        0.31,
        0.006,
        [1, lean, 0],
        flat,
      );
    }
  }
}

/** Covers in a grid of frames. They hang on a wall behind x = 0. */
export const coverWall = (
  x: number,
  y: number,
  z: number,
  turn: number,
  [columns, rows]: Vec2,
  first: number,
  size = 0.4,
): Piece => ({
  x,
  y,
  z,
  turn,
  large: true,
  draw(d) {
    const gap = size + 0.07;
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < columns; k++) {
        const [b, v] = [(k - (columns - 1) / 2) * gap, (r - (rows - 1) / 2) * gap];
        matt(d, [0.09, 0.07, 0.06]);
        slab(
          d,
          0.01,
          v - size / 2 - 0.018,
          b,
          0.01,
          v + size / 2 + 0.018,
          size / 2 + 0.018,
          0,
          flat,
        );
        cover(inkOn(d, hanging(0.0205, v, b), size, 0.0005), first + r * columns + k);
      }
  },
});

/** Records and covers that lie around on a table. */
export function played(
  d: Draft,
  spots: readonly (readonly [x: number, z: number, turn: number])[],
  first: number,
): void {
  spots.forEach(([x, z, turn], k) => {
    const y = 0.001 + k * 0.0045;
    if (k % 2) record(d, x, y, z, PAIRS[(first + k) % PAIRS.length]![1]);
    else {
      matt(d, shade(CREAM, 0.6));
      slab(d, x, y, z, 0.155, y + 0.003, 0.155, turn, flat);
      cover(inkOn(d, lying(x, y + 0.0032, z, turn), 0.31, 0.0004), first + k);
    }
  });
}

/** Ring of brass with globes of light, on three cords. */
export function ringLamp(
  x: number,
  z: number,
  height: number,
  low: number,
  r: number,
  count: number,
  power = 2.6,
): Piece {
  return {
    x,
    z,
    glow: { y: low - 0.1, power },
    draw(d) {
      brass(d);
      d.tube(hoop(0, low, 0, r, 36), 0.018, 7);
      d.tube(hoop(0, low, 0, r * 0.42, 24), 0.01, 6);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(d, [c * r * 0.42, low, s * r * 0.42], [c * r, low, s * r], 0.008, 5);
        rod(d, [c * r, low, s * r], [c * 0.05, height - 0.02, s * 0.05], 0.004, 4);
      }
      turned(
        d,
        0,
        height - 0.05,
        0,
        [
          [0.03, 0],
          [0.09, 0.03],
          [0.095, 0.05],
        ],
        14,
      );
      for (let k = 0; k < count; k++) {
        const a = (k / count) * TAU;
        const [px, pz] = [Math.cos(a) * r, Math.sin(a) * r];
        brass(d);
        turned(
          d,
          px,
          low - 0.05,
          pz,
          [
            [0.03, 0],
            [0.024, 0.03],
            [0.012, 0.045],
          ],
          8,
        );
        d.use('emissive', [1, 0.86, 0.62], 0, 0.42);
        orb(d, px, low - 0.105, pz, 0.066, { sides: 10, rows: 6 });
      }
    },
  };
}
