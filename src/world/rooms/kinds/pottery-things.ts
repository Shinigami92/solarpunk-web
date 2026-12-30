import type { Random } from '../../random.ts';
import { fine, orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, disc, face, lathe, TAU, type Profile } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';

/** Boxes that together fit a round thing, for the collision. */
export function round(
  r: number,
  top: number,
  {
    x = 0,
    z = 0,
    bottom = 0,
    parts = 3,
  }: { x?: number; z?: number; bottom?: number; parts?: number } = {},
): NonNullable<Piece['more']>[number][] {
  const step = Math.PI / parts / 2;
  return Array.from({ length: parts }, (_, k) => ({
    x,
    z,
    turn: k * step * 2,
    hx: r * Math.cos(step),
    hz: r * Math.sin(step),
    bottom,
    top,
  }));
}

/** Glazed tiles on a wall behind them. No two of them lie quite the same way. */
export function tiles(
  x: number,
  z: number,
  turn: number,
  half: number,
  [low, high]: readonly [number, number],
  size: number,
  glaze: (column: number, line: number, rng: Random) => Vec3,
): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      d.use('plaster', [0.8, 0.74, 0.64], 0.1, 0.3);
      d.quad([0.005, low, half], [0.005, low, -half], [0.005, high, -half], [0.005, high, half]);
      const columns = Math.round((half * 2) / size);
      const lines = Math.round((high - low) / size);
      const [w, h] = [(half * 2) / columns, (high - low) / lines];
      const gap = 0.003;
      for (let i = 0; i < columns; i++)
        for (let j = 0; j < lines; j++) {
          const tint = glaze(i, j, rng);
          const tone = rng.range(0.93, 1.06);
          d.use('ceramic', [tint[0] * tone, tint[1] * tone, tint[2] * tone], 0.05, 0.3);
          const [z0, y0] = [half - i * w - gap, low + j * h + gap];
          const [z1, y1] = [z0 - w + gap * 2, y0 + h - gap * 2];
          const o = (): number => 0.0105 + rng.range(-0.0012, 0.0012);
          d.quad([o(), y0, z0], [o(), y0, z1], [o(), y1, z1], [o(), y1, z0], 0.5, 1.5);
        }
    },
  };
}

/** Clay on its way: from the wheel, dry, and after the first fire. */
export const WET: Vec3 = [0.5, 0.375, 0.29];
export const DRY: Vec3 = [0.74, 0.62, 0.5];
export const BISQUE: Vec3 = [0.78, 0.43, 0.27];
export const CREAM: Vec3 = [0.96, 0.93, 0.85];

export const mixed = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const shade = (a: Vec3, by: number): Vec3 => [a[0] * by, a[1] * by, a[2] * by];

const [TEAL, CORAL, SUN, SKY, PLUM] = ACCENTS as unknown as readonly [Vec3, Vec3, Vec3, Vec3, Vec3];
/** The glazes in the order in which they flow into each other. */
export const GLAZES: readonly Vec3[] = [TEAL, SKY, PLUM, CORAL, SUN];

/** A glaze between those of the list. `t` runs from 0 to 1, `light` from dark to pale. */
export function glazeAt(t: number, light: number): Vec3 {
  const at = Math.min(0.9999, Math.max(0, t)) * (GLAZES.length - 1);
  const k = Math.floor(at);
  const hue = mixed(GLAZES[k]!, GLAZES[k + 1]!, at - k);
  return light < 0.5 ? shade(hue, 0.32 + light * 1.36) : mixed(hue, CREAM, (light - 0.5) * 1.5);
}

const SHAPES = {
  vase: [
    [0.045, 0],
    [0.05, 0.01],
    [0.094, 0.1],
    [0.09, 0.18],
    [0.04, 0.27],
    [0.034, 0.31],
    [0.05, 0.345],
    [0.043, 0.343],
    [0.026, 0.3],
  ],
  moon: [
    [0.06, 0],
    [0.07, 0.012],
    [0.12, 0.075],
    [0.126, 0.14],
    [0.09, 0.215],
    [0.054, 0.24],
    [0.062, 0.262],
    [0.052, 0.26],
    [0.045, 0.23],
  ],
  bottle: [
    [0.05, 0],
    [0.058, 0.012],
    [0.062, 0.12],
    [0.048, 0.17],
    [0.02, 0.21],
    [0.018, 0.28],
    [0.026, 0.295],
    [0.014, 0.293],
  ],
  bowl: [
    [0.036, 0],
    [0.04, 0.012],
    [0.085, 0.045],
    [0.106, 0.085],
    [0.099, 0.086],
    [0.07, 0.045],
    [0, 0.022],
  ],
  cup: [
    [0.028, 0],
    [0.034, 0.008],
    [0.041, 0.05],
    [0.042, 0.09],
    [0.037, 0.09],
    [0.033, 0.03],
    [0, 0.012],
  ],
  jug: [
    [0.055, 0],
    [0.06, 0.01],
    [0.085, 0.09],
    [0.07, 0.17],
    [0.054, 0.215],
    [0.066, 0.25],
    [0.058, 0.25],
    [0.045, 0.2],
  ],
  plate: [
    [0.06, 0],
    [0.1, 0.012],
    [0.128, 0.022],
    [0.121, 0.026],
    [0.09, 0.014],
    [0, 0.012],
  ],
  planter: [
    [0.06, 0],
    [0.075, 0.015],
    [0.1, 0.15],
    [0.112, 0.16],
    [0.112, 0.185],
    [0.098, 0.185],
    [0.09, 0.12],
  ],
  jar: [
    [0.055, 0],
    [0.07, 0.01],
    [0.09, 0.06],
    [0.088, 0.13],
    [0.068, 0.152],
    [0.074, 0.158],
    [0.05, 0.18],
    [0.013, 0.188],
    [0.021, 0.21],
    [0, 0.222],
  ],
} as const satisfies Record<string, Profile>;

export type Shape = keyof typeof SHAPES | 'pot';

/** How a vessel looks: bare clay, or glazes above a foot that stays bare. */
export interface Skin {
  clay: Vec3;
  glaze?: Vec3;
  /** Runs down from the rim over the other one. */
  second?: Vec3;
}

export const RAW: Skin = { clay: WET };
export const DRIED: Skin = { clay: DRY };
export const FIRED: Skin = { clay: BISQUE };

/** Something from the wheel. Jugs, cups and pots for tea have a handle at the given angle. */
export function vessel(
  d: Draft,
  shape: Shape,
  [x, y, z]: Vec3,
  size: number,
  { clay, glaze, second }: Skin,
  { sides = 12, angle = 1, open = true }: { sides?: number; angle?: number; open?: boolean } = {},
): void {
  const profile: Profile = SHAPES[shape === 'pot' ? 'jar' : shape];
  const tall = Math.max(...profile.map(([, h]) => h));
  const rim = profile.findIndex(([, h]) => h === tall);
  const flat = shape === 'plate';
  const tints = profile.map(([, h], j): Vec3 => {
    if (!glaze) return j > rim ? shade(clay, 0.75) : clay;
    if (j > rim) return second && !flat ? second : glaze;
    const t = h / tall;
    if (t < 0.03 || (t < 0.1 && !flat)) return clay;
    return second && t > 0.68 ? second : glaze;
  });
  d.use(glaze || clay === WET ? 'ceramic' : 'plaster', clay, 0.05, 0.3);
  d.grid(
    sides,
    // Where nobody can look inside, there is no inside.
    open ? profile.length - 1 : Math.min(rim + 1, profile.length - 1),
    true,
    (i, j, p) => {
      const a = (-(i % sides) / sides) * TAU;
      const [r, h] = profile[j]!;
      p.set([
        x + Math.cos(a) * r * size,
        y + h * size,
        z + Math.sin(a) * r * size,
        0.5 + i * 0.008,
        1.5 + j * 0.01,
      ]);
    },
    (_, j) => tints[j]!,
  );
  if (shape !== 'jug' && shape !== 'cup' && shape !== 'pot') return;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const at = (out: number, h: number): Vec3 => [
    x + c * out * size,
    y + h * size,
    z + s * out * size,
  ];
  d.use(glaze || clay === WET ? 'ceramic' : 'plaster', glaze ?? clay, 0.05, 0.3);
  if (shape === 'cup')
    d.tube(
      [at(0.04, 0.074), at(0.068, 0.07), at(0.068, 0.036), at(0.036, 0.026)],
      0.0055 * size,
      5,
    );
  else if (shape === 'jug')
    d.tube(
      curve([at(0.056, 0.235), at(0.115, 0.22), at(0.125, 0.14), at(0.078, 0.07)], 6),
      0.0085 * size,
      5,
    );
  else {
    d.tube(
      curve([at(0.07, 0.14), at(0.13, 0.15), at(0.135, 0.07), at(0.086, 0.045)], 6),
      0.0075 * size,
      5,
    );
    d.tube(
      [at(-0.08, 0.06), at(-0.12, 0.09), at(-0.15, 0.15)],
      (t) => (0.02 - 0.011 * t) * size,
      6,
    );
  }
}

/** Bucket or crock with glaze in it, and the runs of it on the outside. */
export function bucket(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tall: number,
  glaze: Vec3,
): void {
  d.use('ceramic', [0.86, 0.84, 0.78], 0.05, 0.3);
  const sides = 14;
  const rows: Profile = [
    [r * 0.84, y],
    [r * 0.93, y + tall * 0.62],
    [r, y + tall * 0.97],
    [r * 0.99, y + tall],
    [r * 0.93, y + tall],
    [r * 0.9, y + tall * 0.7],
  ];
  d.grid(
    sides,
    rows.length - 1,
    true,
    (i, j, p) => {
      const a = (-(i % sides) / sides) * TAU;
      const [q, h] = rows[j]!;
      p.set([x + Math.cos(a) * q, h, z + Math.sin(a) * q, 0.5 + i * 0.01, 1.5 + j * 0.02]);
    },
    (i, j) => (j > 1 && (j > 2 || i % 5 === 1 || i % 7 === 3) ? glaze : [0.86, 0.84, 0.78]),
  );
  d.use('ceramic', glaze, 0.05, 0.3);
  disc(d, x, y + tall * 0.8, z, r * 0.92, sides);
}

/** Brushes that stand in a jar. */
export function brushes(d: Draft, rng: Random, x: number, y: number, z: number, count = 7): void {
  vessel(d, 'cup', [x, y, z], 1.25, { clay: BISQUE, glaze: rng.pick(GLAZES) });
  for (let k = 0; k < count; k++) {
    const a = k * 2.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const tall = rng.range(0.2, 0.28);
    const at = (t: number): Vec3 => [
      x + c * (0.012 + 0.045 * t),
      y + 0.03 + tall * t,
      z + s * (0.012 + 0.045 * t),
    ];
    wood(d, rng.next());
    rod(d, at(0), at(0.82), 0.0045, 5);
    d.use('plaster', rng.pick([[0.3, 0.2, 0.12], [0.62, 0.45, 0.28], ...GLAZES] as Vec3[]), 0, 0.3);
    d.tube([at(0.8), at(0.9), at(1.02)], (t) => (t < 0.6 ? 0.008 : 0.001), 5);
  }
}

/** Damp block of clay with the marks of the wire. */
export function clayBlock(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  turn = 0,
  tint: Vec3 = WET,
): void {
  const tone = rng.range(0.88, 1.12);
  d.use('ceramic', shade(tint, tone), 0.05, 0.3);
  slab(d, x, y, z, 0.075, y + 0.14, 0.14, turn, { bevel: 0.018, shift: 0.2 });
}

/** Plates that hang on a wall: two glazes and a drawing with the brush. */
export function wallPlates(x: number, z: number, turn: number, wide: number, low: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      const count = Math.max(4, Math.round(wide / 0.34));
      for (let k = 0; k < count; k++) {
        const r = [0.2, 0.15, 0.24, 0.17][k % 4]! * rng.range(0.94, 1.06);
        const y = low + (k % 2 ? 0.52 : 0.08) + rng.range(-0.06, 0.06);
        const b = (0.5 - (k + 0.5) / count) * wide;
        const hue = rng.pick(GLAZES);
        const ground = rng.chance(0.5) ? CREAM : mixed(hue, CREAM, 0.7);
        const sides = 22;
        const rows: Profile = [
          [r, 0.03],
          [r * 0.97, 0.036],
          [r * 0.7, 0.018],
          [0, 0.014],
        ];
        d.use('ceramic', ground, 0.05, 0.3);
        d.grid(
          sides,
          rows.length - 1,
          true,
          (i, j, p) => {
            const a = ((i % sides) / sides) * TAU;
            const [q, o] = rows[j]!;
            p.set([o, y + Math.sin(a) * q, b - Math.cos(a) * q, 0.5 + i * 0.006, 1.5 + j * 0.02]);
          },
          (_, j) => (j < 2 ? hue : ground),
        );
        // Petals around the middle, painted with single strokes
        d.use('ceramic', shade(rng.pick(GLAZES), 0.85), 0.02, 0.3);
        const petals = rng.int(5, 9);
        for (let q = 0; q < petals; q++) {
          const a = (q / petals) * TAU + k;
          const at = (out: number, side: number): Vec3 => [
            0.0205 + (out > 0.6 ? 0.002 : 0),
            y + (Math.sin(a) * out + Math.cos(a) * side) * r,
            b - (Math.cos(a) * out - Math.sin(a) * side) * r,
          ];
          face(d, [at(0.14, 0), at(0.4, 0.1), at(0.66, 0), at(0.4, -0.1)], 1, 0, 0);
        }
        orb(d, 0.02, y, b, r * 0.09, { tall: 1, sides: 6, rows: 3 });
      }
    },
  };
}

/** Leaves and drops of glazed clay on threads, which hang from a ring. */
export function chimes(x: number, z: number, top: number, low: number): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      const y = top - 0.3;
      d.use('plaster', [0.6, 0.46, 0.3], 0.1, 0.3);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU;
        d.tube(
          [
            [Math.cos(a) * 0.2, y, Math.sin(a) * 0.2],
            [0, top, 0],
          ],
          0.003,
          3,
        );
      }
      brass(d);
      d.tube(
        Array.from({ length: 19 }, (_, i): Vec3 => {
          const a = ((i % 18) / 18) * TAU;
          return [Math.cos(a) * 0.2, y, Math.sin(a) * 0.2];
        }),
        0.007,
        5,
      );
      fine(d, () => {
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * TAU;
          const [c, s] = [Math.cos(a) * 0.2, Math.sin(a) * 0.2];
          const end = low + (k % 3) * 0.13 + rng.range(0, 0.06);
          d.use('plaster', [0.6, 0.46, 0.3], 0.1, 0.3);
          d.tube(
            [
              [c, y, s],
              [c, end, s],
            ],
            0.002,
            3,
          );
          const count = Math.floor((y - end) / 0.16);
          for (let q = 0; q < count; q++) {
            d.use('ceramic', glazeAt((k + q * 0.7) / 11, 0.5 + 0.12 * (q % 3)), 0.05, 0.3);
            const at = end + q * 0.16;
            const turn = a + q * 0.9;
            const [u, w] = [Math.cos(turn), Math.sin(turn)];
            const leaf: readonly (readonly [number, number])[] = [
              [0, 0.1],
              [-0.026, 0.05],
              [-0.02, 0.012],
              [0, 0],
              [0.02, 0.012],
              [0.026, 0.05],
            ];
            for (const side of [1, -1])
              face(
                d,
                leaf.map(([p, h]): Vec3 => [
                  c + u * p - w * 0.002 * side,
                  at + h,
                  s + w * p + u * 0.002 * side,
                ]),
                -w * side,
                0,
                u * side,
              );
          }
        }
      });
    },
  };
}

/** Plinth of white plaster under something fine. */
export function plinth(d: Draft, x: number, z: number, half: number, top: number): void {
  d.use('plaster', [1.04, 1, 0.93], 0.05, 0.3);
  slab(d, x, 0, z, half, top, half, 0, { bevel: 0.008 });
}

/** Round stool of wood with three legs. */
export function stool(d: Draft, x: number, z: number, tall = 0.46): void {
  wood(d, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.14, tall - 0.045],
      [0.165, tall - 0.035],
      [0.165, tall - 0.01],
      [0.15, tall],
    ],
    16,
    { plain: true },
  );
  disc(d, x, tall, z, 0.151, 16);
  d.use('beam', [0.76, 0.54, 0.36], 0.12, 0.6);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    rod(d, [x + c * 0.17, 0, z + s * 0.17], [x + c * 0.09, tall - 0.04, z + s * 0.09], 0.016, 6);
  }
}

/** Picture in the floor, made of broken pots: a sun whose rays run into the glazes of the city. */
export function shards(x: number, z: number, r: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      const y = 0.006;
      d.use('plaster', [0.7, 0.64, 0.55], 0.2, 0.3);
      disc(d, 0, y, 0, r, 40);
      const rings = Math.round(r / 0.115);
      for (let j = 0; j < rings; j++) {
        const [r0, r1] = [(j / rings) * r + 0.004, ((j + 1) / rings) * r - 0.004];
        const count = Math.max(6, Math.round((r0 + r1) * 13));
        for (let k = 0; k < count; k++) {
          const a0 = ((k + rng.range(0.03, 0.08)) / count) * TAU;
          const a1 = ((k + rng.range(0.92, 0.97)) / count) * TAU;
          const a = ((a0 + a1) / 2) % TAU;
          const t = j / (rings - 1);
          // Eight rays that get narrow towards the rim
          const ray = Math.abs((((a / TAU) * 8 + 0.5) % 1) - 0.5) * 2 < 1.05 - t;
          // Around the rim the glazes go there and back, so that they meet.
          const glaze =
            t < 0.24
              ? glazeAt(1, 0.5)
              : j === rings - 1
                ? glazeAt(1 - Math.abs((a / TAU) * 2 - 1), 0.36)
                : ray
                  ? glazeAt(1 - t * 0.3, 0.45)
                  : glazeAt(0.08 + t * 0.22, 0.34 + t * 0.2);
          d.use('ceramic', shade(glaze, rng.range(0.86, 1.08)), 0.05, 0.3);
          const at = (b: number, q: number): Vec3 => [
            Math.cos(b) * (q + rng.range(-0.004, 0.004)),
            y + 0.002,
            Math.sin(b) * (q + rng.range(-0.004, 0.004)),
          ];
          d.quad(at(a0, r0), at(a1, r0), at(a1, r1), at(a0, r1), 0.5, 1.5);
        }
      }
    },
  };
}

/** Clay that has dried on the floor around a wheel. */
export function splashes(d: Draft, rng: Random, r: number): void {
  for (let k = 0; k < 16; k++) {
    const a = rng.range(0, TAU);
    const q = r * Math.sqrt(rng.next());
    d.use('plaster', shade(DRY, rng.range(0.72, 0.95)), 0, 0.4);
    disc(d, Math.cos(a) * q, 0.003, Math.sin(a) * q, rng.range(0.012, 0.055), 8);
  }
}

/** Place on a circle around the middle of a piece. */
export const spot = (a: number, r: number, y: number): Vec3 => [
  Math.cos(a) * r,
  y,
  Math.sin(a) * r,
];
