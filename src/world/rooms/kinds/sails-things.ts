import { coil } from '../../street/goods.ts';
import { orb, rod, rope, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, disc, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, matt, shade, turned } from './home-things.ts';
import type { Board } from '../../street/craft.ts';

/** What sailmakers have around them: cloth, thread, bags and their small tools. */

/** The lamps are warm, so white cloth has to be a little blue. */
export const CANVAS: Vec3 = [1.14, 1.24, 1.32];
export const EDGE: Vec3 = [0.62, 0.55, 0.43];
export const THREAD: Vec3 = [0.82, 0.07, 0.06];
/** The colours of the three rings around the turbine. */
export const FLAME: Vec3 = [0.88, 0.33, 0.21];
export const AMBER: Vec3 = [0.94, 0.62, 0.19];
export const SEA: Vec3 = [0.13, 0.5, 0.46];
export const NAVY: Vec3 = [0.07, 0.15, 0.29];

type Spot = (u: number, v: number) => Vec3;
type Dye = (u: number, v: number) => Vec3;

/** Cloth that is seen from both sides. u and v run from 0 to 1, and its front is u x v. */
export function canvas(
  d: Draft,
  across: number,
  rows: number,
  at: Spot,
  dye: Vec3 | Dye,
  {
    wide = 1,
    tall = 1,
    front = true,
    back = true,
    dark,
  }: {
    /** Size of the cloth in metres, for its weave. */
    wide?: number;
    tall?: number;
    front?: boolean;
    back?: boolean;
    /** How much light its folds get. */
    dark?: (u: number, v: number) => number;
  } = {},
): void {
  for (const way of [true, false]) {
    if (way ? !front : !back) continue;
    cloth(d, [1, 1, 1]);
    const side = (i: number): number => (way ? i / across : 1 - i / across);
    d.grid(
      across,
      rows,
      false,
      (i, j, p) => {
        const [u, v] = [side(i), j / rows];
        p.set(at(u, v));
        p[3] = u * wide;
        p[4] = v * tall;
        if (dark) p[5] = dark(u, v);
      },
      (i, j) => {
        const tint = typeof dye === 'function' ? dye(side(i), j / rows) : dye;
        return way ? tint : shade(tint, 0.85);
      },
      true,
    );
  }
}

/** A place on a wall whose upper end turns to the side by an angle, for wings and hands. */
export const spun = (x: number, y: number, z: number, a: number): Board => ({
  o: [x, y, z],
  right: [0, Math.sin(a), -Math.cos(a)],
  up: [0, Math.cos(a), Math.sin(a)],
});

/** Large cone of thread, as machines use it. */
export function cone(d: Draft, x: number, y: number, z: number, tint: Vec3, size = 1): void {
  matt(d, [0.8, 0.72, 0.56]);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.05 * size, 0],
      [0.05 * size, 0.012 * size],
      [0.042 * size, 0.014 * size],
    ],
    9,
  );
  cloth(d, tint);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.042 * size, 0.013 * size],
      [0.047 * size, 0.03 * size],
      [0.024 * size, 0.14 * size],
      [0.012 * size, 0.147 * size],
      [0.01 * size, 0.165 * size],
      [0, 0.166 * size],
    ],
    9,
  );
}

/** Rack that carries cones of thread in the order of the rainbow. It looks along x. */
export function coneRack(d: Draft, half: number, rows: number, tints: readonly Vec3[]): void {
  wood(d, 0.4);
  const step = 0.19;
  for (const s of [-1, 1]) {
    slab(d, -0.02, 0, s * half, 0.02, rows * step + 0.02, 0.012, 0, { bevel: 0.003 });
    slab(d, 0, 0, s * half, 0.13, 0.03, 0.012, 0, { bevel: 0.003 });
  }
  const count = Math.floor((half * 2 - 0.04) / 0.112);
  for (let j = 0; j < rows; j++) {
    const y = 0.02 + j * step;
    wood(d, 0.2 + j * 0.2);
    slab(d, 0.02, y, 0, 0.055, y + 0.014, half - 0.01, 0, { bevel: 0.003 });
    for (let k = 0; k < count; k++) {
      const b = half - 0.02 - ((k + 0.5) / count) * (half * 2 - 0.04);
      const tint = tints[(k + j * 2) % tints.length]!;
      cone(d, 0.025, y + 0.014, b, shade(tint, 1.08 - 0.14 * j), 0.98);
    }
  }
}

/** Thread from violet over red and yellow to blue. */
export const RAINBOW: readonly Vec3[] = [
  [0.44, 0.18, 0.4],
  [0.68, 0.14, 0.24],
  THREAD,
  FLAME,
  [0.93, 0.48, 0.16],
  AMBER,
  [0.86, 0.76, 0.3],
  [0.42, 0.56, 0.2],
  [0.13, 0.46, 0.32],
  SEA,
  [0.16, 0.44, 0.66],
  [0.12, 0.22, 0.48],
  CANVAS,
];

/** Bag full of sailcloth that stands on its bottom, tied with a cord. */
export function sailBag(
  d: Draft,
  x: number,
  z: number,
  r: number,
  tall: number,
  tint: Vec3,
  band: Vec3,
  phase = 0,
): void {
  const n = 14;
  const line: readonly Vec2[] = [
    [0.8, 0],
    [1, 0.1],
    [1.05, 0.36],
    [0.98, 0.66],
    [0.72, 0.82],
    [0.2, 0.9],
    [0.34, 1],
    [0.12, 0.99],
  ];
  cloth(d, [1, 1, 1]);
  d.grid(
    n,
    line.length - 1,
    true,
    (i, j, p) => {
      const k = i % n;
      const a = (-k / n) * TAU;
      const [q, h] = line[j]!;
      const lump = 1 + 0.07 * Math.sin(k * 1.9 + phase + j) * (j < 5 ? 1 : 2.2);
      p.set([
        x + Math.cos(a) * r * q * lump,
        h * tall,
        z + Math.sin(a) * r * q * lump,
        (i / n) * TAU * r,
        h * tall,
        j < 5 ? 1 : 0.8,
      ]);
    },
    (_, j) => (j === 2 || j === 3 ? band : tint),
  );
  rope(d);
  d.tube(
    Array.from({ length: 10 }, (_, k): Vec3 => {
      const a = (k / 9) * TAU;
      return [x + Math.cos(a) * r * 0.23, tall * 0.9, z + Math.sin(a) * r * 0.23];
    }),
    0.011,
    4,
  );
}

/** Heap of bags on which people sit as well. */
export function bagHeap(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.34, hz: 0.82, top: 0.46, walkable: true },
    draw(d) {
      // Two lie on their sides, one behind the other, and one stands beside them.
      for (const [k, b] of [-0.4, 0.42].entries()) {
        const tint = tints[k % tints.length]!;
        const n = 14;
        cloth(d, tint);
        d.grid(
          n,
          8,
          true,
          (i, j, p) => {
            const a = ((i % n) / n) * TAU;
            const t = j / 8;
            const r = [0, 0.16, 0.23, 0.25, 0.25, 0.24, 0.2, 0.07, 0.1][j]!;
            const flat = Math.max(-0.21, Math.sin(a) * r * (1 + 0.05 * Math.sin(i * 2 + j + k)));
            p.set([
              Math.cos(a) * r * 1.35,
              0.215 + Math.min(0.235, flat),
              b + (t - 0.5) * 0.82 * (k ? 1 : -1) * (k ? 1 : -1),
              i * 0.12,
              t,
            ]);
          },
          (_, j) => (j === 3 || j === 4 ? tints[(k + 2) % tints.length]! : tint),
        );
      }
    },
  };
}

/** Flat weights that keep cloth where it is. */
export function weight(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const own = d.at(x, y, z, turn);
  matt(own, tint);
  turned(
    own,
    0,
    0,
    0,
    [
      [0.085, 0],
      [0.09, 0.012],
      [0.09, 0.045],
      [0.08, 0.056],
      [0, 0.058],
    ],
    12,
  );
  matt(own, [0.3, 0.16, 0.09]);
  own.tube(
    curve(
      [
        [-0.05, 0.055, 0],
        [-0.03, 0.095, 0],
        [0.03, 0.095, 0],
        [0.05, 0.055, 0],
      ],
      6,
    ),
    0.009,
    4,
  );
}

/** Scissors for cloth, 0.28 long. */
export function shears(d: Draft, x: number, y: number, z: number, turn: number): void {
  const own = d.at(x, y, z, turn);
  matt(own, [0.66, 0.68, 0.7]);
  for (const s of [-1, 1])
    face(
      own,
      [
        [0, 0.007, s * 0.012],
        [0.03, 0.007, -s * 0.012],
        [0.16, 0.007, s * 0.012],
        [0.02, 0.007, s * 0.014],
      ],
      0,
      1,
      0,
    );
  matt(own, NAVY);
  for (const s of [-1, 1]) {
    own.tube(
      [
        [0.01, 0.007, 0],
        [-0.04, 0.008, s * 0.022],
      ],
      0.006,
      4,
    );
    own.tube(
      Array.from({ length: 9 }, (_, k): Vec3 => {
        const a = (k / 8) * TAU;
        return [-0.075 + Math.cos(a) * 0.036, 0.008, s * 0.036 + Math.sin(a) * 0.024];
      }),
      0.006,
      4,
    );
  }
}

/** Mallet, spikes of wood, wax and a ball of twine: what stands on every bench. */
export function sailTools(d: Draft, x: number, y: number, z: number, turn: number): void {
  const own = d.at(x, y, z, turn);
  wood(own, 0.5);
  rod(own, [0.02, 0.045, -0.1], [0.2, 0.02, -0.1], 0.011, 6);
  rod(own, [-0.02, 0.045, -0.16], [-0.02, 0.045, -0.04], 0.044, 9);
  for (let k = 0; k < 3; k++) {
    own.use('beam', [1.1, 0.86, 0.6], 0.1, k * 0.3);
    own.tube(
      [
        [-0.08, 0.018, 0.02 + k * 0.05],
        [0.02, 0.014, 0.025 + k * 0.05],
        [0.12 - k * 0.02, 0.006, 0.03 + k * 0.05],
      ],
      (t) => (0.018 - k * 0.003) * (1.02 - t),
      7,
    );
  }
  matt(own, [0.88, 0.62, 0.2]);
  turned(
    own,
    0.02,
    0,
    0.22,
    [
      [0.03, 0],
      [0.032, 0.02],
      [0, 0.021],
    ],
    10,
  );
  cloth(own, EDGE);
  orb(own, -0.1, 0.05, 0.24, 0.05, { sides: 10, rows: 6 });
}

/** Coils of rope around long pins on a rail. The wall is behind x = 0. */
export function pinRail(d: Draft, half: number, coils: readonly Vec3[]): void {
  wood(d, 0.4);
  slab(d, 0.05, -0.03, 0, 0.05, 0.03, half, 0, { bevel: 0.008 });
  coils.forEach((tint, k) => {
    const b = half - ((k + 0.5) / coils.length) * half * 2;
    d.use('beam', [1.05, 0.72, 0.44], 0.1, 0.3);
    turned(
      d,
      0.065,
      -0.14,
      b,
      [
        [0.008, 0],
        [0.013, 0.02],
        [0.013, 0.16],
        [0.022, 0.18],
        [0.024, 0.26],
        [0.012, 0.3],
        [0, 0.3],
      ],
      7,
    );
    hank(d, 0.075, 0.02, b, tint, 0.3 + 0.08 * (k % 3), k);
  });
}

/** Rope that hangs over a pin in long loops. */
export function hank(
  d: Draft,
  x: number,
  y: number,
  z: number,
  tint: Vec3,
  long: number,
  phase = 0,
): void {
  d.use('plaster', tint, 0.2, 0.4);
  const turns = 5;
  const steps = turns * 10;
  d.tube(
    Array.from({ length: steps + 1 }, (_, i): Vec3 => {
      const a = (i / 10) * TAU;
      const k = i / 10;
      const w = 0.055 + 0.02 * Math.sin(k * 2.1 + phase);
      return [
        x + 0.03 + 0.03 * Math.sin(k * 1.7 + phase) * Math.sin(a / 2) ** 2 + 0.008 * k,
        y - long / 2 + Math.cos(a) * (long / 2 + 0.012 * Math.sin(k * 3 + phase)),
        z + Math.sin(a) * w,
      ];
    }),
    0.0105,
    4,
  );
  // The last turn holds the others together.
  d.tube(
    Array.from({ length: 11 }, (_, i): Vec3 => {
      const a = (i / 5) * TAU;
      return [x + 0.045 + Math.cos(a) * 0.05, y - long * 0.3 + i * 0.004, z + Math.sin(a) * 0.05];
    }),
    0.0105,
    4,
  );
}

/** Coil of thick rope on the floor. */
export function heavyCoil(x: number, z: number, r: number, rows: number, tint: Vec3): Piece {
  return {
    x,
    z,
    solid: { hx: r * 0.86, hz: r * 0.86, top: rows * 0.05 + 0.03, walkable: true },
    draw(d) {
      d.use('plaster', tint, 0.2, 0.4);
      for (const [q, lift] of [
        [r, 0],
        [r - 0.062, 0.012],
      ] as const)
        d.tube(
          Array.from({ length: rows * 16 + 1 }, (_, i): Vec3 => {
            const a = (i / 16) * TAU;
            return [Math.cos(a) * q, 0.028 + lift + (i / 16) * 0.05, Math.sin(a) * q];
          }),
          0.029,
          6,
        );
      coil(d, r * 0.1, rows * 0.05 + 0.02, 0, r * 0.7, 2);
    },
  };
}

/** Brass ring that is pressed into the edge of a sail, lying flat. */
export function eyelet(d: Draft, x: number, y: number, z: number, r = 0.024): void {
  brass(d);
  disc(d, x, y, z, r, 8);
  matt(d, [0.12, 0.09, 0.06]);
  disc(d, x, y + 0.0012, z, r * 0.5, 6);
}
