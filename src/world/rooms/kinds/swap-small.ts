import type { Random } from '../../random.ts';
import { orb, rod, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, face } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { CREAM, cloth, flat, lie, matt, mix, shade, turned } from './home-things.ts';
import { envelope } from './school-letters.ts';
import { dye, garment } from './swap-clothes.ts';
import { hat } from './swap-fitting.ts';

/** Letters in pockets, bags, shoes, and the cabin in which somebody is trying something on. */

/** Cloth on a wall with twelve pockets in all colours. In some of them there is a letter. */
export function pocketWall(x: number, y: number, z: number, turn: number): Piece {
  const [wide, tall] = [1.9, 1.4];
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d, rng) {
      cloth(d, [0.93, 0.86, 0.74]);
      slab(d, 0.012, -tall / 2, 0, 0.012, tall / 2, wide / 2, 0, flat);
      wood(d, 0.4);
      rod(
        d,
        [0.02, tall / 2 + 0.015, -wide / 2 - 0.07],
        [0.02, tall / 2 + 0.015, wide / 2 + 0.07],
        0.017,
        7,
      );
      for (let k = 0; k < 15; k++) {
        const [col, row] = [k % 5, Math.floor(k / 5)];
        const b = wide / 2 - (col + 0.5) * (wide / 5);
        const o = tall / 2 - 0.16 - row * 0.45;
        const tint = dye(((col + row * 5) % 15) / 14);
        const [w, h] = [0.128, 0.23];
        if (k % 4 !== 3) {
          envelope(
            d,
            {
              o: [0.034, o + 0.02, b + 0.01],
              right: [0, 0.08 * (k % 3) - 0.08, -1],
              up: [0, 1, 0.08 * (k % 3) - 0.08],
            },
            rng,
            mix(CREAM, dye((k * 0.37) % 1), 0.18),
            1.15,
          );
          matt(d, CREAM);
          lieUp(d, 0.036, o + 0.06, b - 0.02, 0.05, 0.05);
        }
        cloth(d, tint);
        // A pocket is cut off old trousers, so it ends in a point.
        const line: readonly Vec2[] = [
          [-w, 0],
          [-w * 0.92, -h * 0.78],
          [0, -h],
          [w * 0.92, -h * 0.78],
          [w, 0],
        ];
        face(
          d,
          line.map(([u, v]): Vec3 => [0.05, o + v, b - u]),
          1,
          0,
          0,
        );
        slab(d, 0.045, o - 0.028, b, 0.011, o, w, 0, flat);
        matt(d, [0.96, 0.82, 0.4]);
        strokes(
          d,
          { o: [0.0515, o, b], right: [0, 0, -1], up: [0, 1, 0] },
          [line.map(([u, v]): Vec2 => [u * 0.88, v * 0.92 - 0.01])],
          0.002,
        );
      }
    },
  };
}

/** Sheet of paper that stands upright and looks along x. */
function lieUp(d: Draft, x: number, y: number, z: number, hy: number, hz: number): void {
  d.quad([x, y - hy, z + hz], [x, y - hy, z - hz], [x, y + hy, z - hz], [x, y + hy, z + hz]);
}

/** Round table with what came in today. Nobody has taken it yet. */
export function giftTable(d: Draft, rng: Random): void {
  cloth(d, [0.94, 0.52, 0.5]);
  lie(d, 0, 0.002, 0, 0.3, 0.3, 0.5);
  for (const [k, [a, b]] of (
    [
      [-0.22, 0.2],
      [0.24, 0.16],
      [0.02, -0.28],
    ] as const
  ).entries())
    for (let i = 0; i < 3; i++) {
      cloth(d, dye((k * 0.34 + i * 0.08) % 1), i === 1);
      slab(d, a, 0.004 + i * 0.04, b, 0.11, 0.04 + i * 0.04, 0.085, k + i * 0.06, { bevel: 0.016 });
    }
  hat(d.at(0.02, 0.01, 0.02, 0), 'sun', [0.94, 0.72, 0.3], [0.7, 0.14, 0.36]);
  envelope(
    d,
    { o: [0.28, 0.004, -0.12], right: [0.3, 0, 0.954], up: [-0.954, 0, 0.3] },
    rng,
    CREAM,
    0.9,
  );
}

/** Shoes side by side in the order of the rainbow. */
function shoeRow(d: Draft, y: number, from: number, to: number, x: number, shift: number): void {
  const count = Math.floor((to - from) / 0.27);
  for (let k = 0; k < count; k++) {
    const b = to - ((k + 0.5) / count) * (to - from);
    for (const s of [-1, 1])
      shoe(d.at(x, y, b + s * 0.055, s * 0.07), dye((k / count + shift) % 1), k % 3);
  }
}

/** Shoe that looks along x: 0 is low, 1 reaches over the ankle and 2 is open. */
export function shoe(d: Draft, tint: Vec3, kind: number): void {
  const high = kind === 1 ? 0.14 : 0.075;
  matt(d, kind === 2 ? [0.6, 0.42, 0.26] : CREAM);
  slab(d, 0, 0, 0, 0.128, 0.022, 0.042, 0, { bevel: 0.006 });
  cloth(d, tint);
  const rows: readonly (readonly [number, number, number])[] = [
    [0.122, 0.04, 0.02],
    [0.116, 0.037, 0.05],
    [0.062, 0.034, high],
  ];
  d.grid(
    8,
    2,
    true,
    (i, j, p) => {
      const [l, w, y] = rows[j]!;
      const a = (-(i % 8) / 8) * TAU;
      p.set([Math.cos(a) * l - j * j * 0.014, y, Math.sin(a) * w, i * 0.03, y]);
    },
    (_, j) => (j === 2 && kind !== 1 ? shade(tint, 0.8) : tint),
  );
  matt(d, shade(tint, 0.25));
  turnedTop(d, -0.056, high - 0.002);
  matt(d, CREAM);
  for (let k = 0; k < 2; k++)
    rod(
      d,
      [0.022 + k * 0.024, 0.075 - k * 0.012, -0.02],
      [0.022 + k * 0.024, 0.075 - k * 0.012, 0.02],
      0.003,
      3,
    );
}

function turnedTop(d: Draft, x: number, y: number): void {
  face(
    d,
    Array.from({ length: 8 }, (_, k): Vec3 => [
      x + Math.cos((k / 8) * TAU) * 0.06,
      y,
      Math.sin((k / 8) * TAU) * 0.032,
    ]),
    0,
    1,
    0,
  );
}

/** Low shelf in a window with shoes that look into the room. */
export function shoeShelf(x: number, z: number, half: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.17, hz: half, top: 0.6 },
    draw(outer) {
      const d = outer.at(0, 0, 0, Math.PI);
      for (const y of [0.18, 0.44]) {
        d.use('beam', [1.3, 1.1, 0.95], 0.1, 0.3);
        slab(d, 0, y - 0.03, 0, 0.16, y, half, 0, flat);
        shoeRow(d, y, -half + 0.05, half - 0.05, 0, y);
      }
      for (const s of [-1, 1]) slab(d, 0, 0, s * (half - 0.02), 0.16, 0.46, 0.02, 0, flat);
    },
  };
}

/**
 * Cabin in a corner: a round rail with a striped curtain that is half open. The corner is at the
 * origin, and the cabin fills the quarter between x and −z.
 */
export function cabin(x: number, z: number, turn: number, r = 1.25): Piece {
  const top = 2.18;
  const parts = 4;
  const [a0, a1] = [0.62, Math.PI / 2];
  return {
    x,
    z,
    turn,
    large: true,
    more: Array.from({ length: parts }, (_, k) => {
      const a = a0 + ((k + 0.5) / parts) * (a1 - a0);
      return {
        x: Math.cos(a) * r,
        z: -Math.sin(a) * r,
        turn: -a,
        hx: 0.07,
        hz: ((a1 - a0) / parts) * r * 0.5,
        top,
      };
    }),
    glow: { x: 0.45, y: 1.9, z: -0.45, power: 1.1 },
    draw(d) {
      brass(d);
      d.tube(
        Array.from({ length: 13 }, (_, k): Vec3 => {
          const a = (k / 12) * (Math.PI / 2);
          return [Math.cos(a) * r, top + 0.03, -Math.sin(a) * r];
        }),
        0.014,
        6,
      );
      const folds = 13;
      const across = folds * 4;
      const tones: readonly [Vec3, Vec3] = [
        [1.2, 1.1, 0.95],
        [1.15, 0.3, 0.36],
      ];
      for (const [side, by] of [
        [1, 1],
        [-1, 0.7],
      ] as const) {
        d.use('fabric', tones[0], 0.1, 0.05);
        d.grid(
          across,
          3,
          false,
          (i, j, p) => {
            const t = side > 0 ? 1 - i / across : i / across;
            const a = a0 + (a1 - a0) * t;
            const q = r + 0.035 * Math.sin(t * folds * TAU) + (side > 0 ? 0.002 : -0.002);
            const y = 0.26 + (j / 3) * (top - 0.26);
            p.set([Math.cos(a) * q, y, -Math.sin(a) * q, t * 2, y]);
          },
          (i) => shade(tones[Math.floor(i / 4) % 2]!, by * (0.9 + 0.12 * Math.sin((i * TAU) / 4))),
        );
      }
      for (let k = 0; k <= folds; k++) {
        const a = a0 + ((a1 - a0) * k) / folds;
        brass(d);
        orb(d, Math.cos(a) * r, top + 0.015, -Math.sin(a) * r, 0.02, { sides: 6, rows: 3 });
      }
      // Two feet below the hem: it is taken at the moment.
      for (const s of [-1, 1])
        shoe(d.at(0.72 + s * 0.05, 0, -0.86 + s * 0.08, -0.75 + s * 0.12), [0.93, 0.66, 0.1], 1);
      // Hooks with what was worn before, and a stool
      wood(d, 0.4);
      slab(d, 0.014, 1.62, -0.6, 0.014, 1.72, 0.34, 0, { bevel: 0.006 });
      for (const [k, b] of [-0.42, -0.78].entries())
        garment(d.at(0.08, 1.66, b, Math.PI / 2), k ? 'jacket' : 'dress', dye(k ? 0.62 : 0.24));
      wood(d, 0.2);
      turned(
        d,
        0.55,
        0.42,
        -0.5,
        [
          [0.16, 0],
          [0.17, 0.02],
          [0.16, 0.04],
          [0, 0.041],
        ],
        14,
      );
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1;
        rod(
          d,
          [0.55 + Math.cos(a) * 0.15, 0, -0.5 + Math.sin(a) * 0.15],
          [0.55 + Math.cos(a) * 0.1, 0.42, -0.5 + Math.sin(a) * 0.1],
          0.013,
          6,
        );
      }
    },
  };
}

/** Board with hooks and a bag on each of them. It hangs at the wall behind x = 0. */
export function bagHooks(x: number, z: number, turn: number, half: number, shift: number): Piece {
  const y = 1.74;
  const count = Math.round(half / 0.19);
  return {
    x,
    z,
    turn,
    more: [{ x: 0.12, z: 0, hx: 0.11, hz: half, top: 1.82, bottom: 0.95 }],
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.014, y - 0.05, 0, 0.014, y + 0.06, half, 0, { bevel: 0.006 });
      for (let k = 0; k < count; k++) {
        const b = half - ((k + 0.5) / count) * half * 2;
        brass(d);
        rod(d, [0.028, y, b], [0.1, y + 0.02, b], 0.008, 6);
        const tint = shade(dye((k / count + shift) % 1), 1.35);
        const [w, tall, low] = [
          rng.range(0.11, 0.15),
          rng.range(0.26, 0.36),
          rng.range(1.12, 1.22),
        ];
        cloth(d, tint);
        slab(d, 0.075, low, b, 0.045, low + tall, w, 0, { bevel: 0.026 });
        cloth(d, shade(dye((k / count + shift + 0.4) % 1), 1.3));
        slab(d, 0.122, low + tall * 0.62, b, 0.006, low + tall * 0.7, w * 0.9, 0, flat);
        for (const a of [0.05, 0.1])
          d.tube(
            [
              [a, low + tall - 0.02, b - w * 0.55],
              [0.085, y + 0.022, b],
              [a, low + tall - 0.02, b + w * 0.55],
            ],
            0.009,
            5,
          );
      }
    },
  };
}
