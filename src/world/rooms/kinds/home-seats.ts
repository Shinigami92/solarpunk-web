import type { Random } from '../../random.ts';
import { iron, orb, plank, rod, slab } from '../../street/craft.ts';
import { brass, glow } from '../../street/kinds.ts';
import { curve, disc, hoop, lathe } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Person, Piece } from '../room.ts';
import { floorCushion } from './home-cloth.ts';
import { flat, glaze, matt, shade, turned } from './home-things.ts';
import { round } from './pottery-things.ts';

/** Chairs of all kinds, the tables they stand around, and the lamps beside them. */

/** Height of a table and of a seat. */
export const TABLE = 0.74;
const SEAT = 0.455;

export type Chair = 'spindle' | 'ladder' | 'panel' | 'cross' | 'stool';

/** Wood, or paint if there is a colour. */
const timber = (d: Draft, tint: Vec3 | undefined, seed: number, by = 1): void => {
  if (tint) matt(d, shade(tint, by));
  else d.use('beam', [0.92 * by, 0.76 * by, 0.6 * by], 0.12, seed);
};

/** Chair that looks along x. No two kinds of them have the same back. */
export function chairAt(d: Draft, kind: Chair, tint?: Vec3, cushion?: Vec3): void {
  const [f, b, w] = [0.17, -0.18, 0.17];
  timber(d, tint, 0.3);
  if (kind === 'stool') {
    turned(
      d,
      0,
      0,
      0,
      [
        [0.15, SEAT - 0.04],
        [0.172, SEAT - 0.03],
        [0.17, SEAT - 0.006],
        [0.155, SEAT],
      ],
      14,
    );
    disc(d, 0, SEAT, 0, 0.156, 14);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI * (0.25 + k / 2);
      rod(
        d,
        [Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19],
        [Math.cos(a) * 0.1, SEAT - 0.03, Math.sin(a) * 0.1],
        0.014,
        5,
      );
    }
  } else {
    slab(d, 0, SEAT - 0.035, 0, 0.205, SEAT, 0.205, 0, { bevel: 0.012 });
    timber(d, tint, 0.6, 0.86);
    const splay = kind === 'spindle' ? 0.05 : 0.012;
    for (const s of [-1, 1]) {
      d.tube(
        [
          [f + splay, 0, s * (w + splay)],
          [f - 0.01, SEAT - 0.03, s * (w - 0.01)],
        ],
        0.015,
        5,
      );
      d.tube(
        [
          [b - splay, 0, s * (w + splay)],
          [b + 0.01, SEAT - 0.03, s * (w - 0.01)],
        ],
        0.015,
        5,
      );
      d.tube(
        [
          [f, 0.19, s * w],
          [b, 0.19, s * w],
        ],
        0.009,
        4,
      );
    }
    d.tube(
      [
        [0, 0.19, -w],
        [0, 0.19, w],
      ],
      0.009,
      4,
    );
    timber(d, tint, 0.2);
    back(d, kind, b, w);
  }
  if (cushion) floorCushion(d, 0.01, SEAT - 0.004, 0, 0.17, cushion, 0, false, 0.022);
}

function back(d: Draft, kind: Chair, b: number, w: number): void {
  const at = (h: number, z: number, out = 0): Vec3 => [b - (h - SEAT) * 0.17 - out, h, z];
  const top = 0.87;
  if (kind === 'spindle') {
    const rail = (t: number): Vec3 => at(top - 0.05 * t * t, t * 0.2, 0.05 * (1 - t * t));
    d.tube([-1, -0.5, 0, 0.5, 1].map(rail), 0.017, 6);
    for (const t of [-0.8, -0.4, 0, 0.4, 0.8])
      d.tube([at(SEAT - 0.01, t * 0.17), rail(t)], 0.0075, 4);
    return;
  }
  for (const s of [-1, 1]) d.tube([at(SEAT - 0.02, s * w), at(top, s * w)], 0.016, 5);
  if (kind === 'ladder')
    for (const h of [0.58, 0.7, 0.82])
      d.grid(4, 1, false, (i, j, p) => {
        const t = 1 - i / 2;
        p.set([
          ...at(h + (j ? 0.028 : -0.028), t * w, 0.02 * (1 - t * t) - 0.012),
          t * w,
          h + j * 0.05,
        ]);
      });
  if (kind === 'ladder')
    for (const h of [0.58, 0.7, 0.82])
      d.grid(4, 1, false, (i, j, p) => {
        const t = i / 2 - 1;
        p.set([
          ...at(h + (j ? 0.028 : -0.028), t * w, 0.02 * (1 - t * t) + 0.004),
          t * w,
          h + j * 0.05,
        ]);
      });
  if (kind === 'panel')
    plank(d, at(0.6, 0), at(0.86, 0), w * 2 - 0.02, 0.016, [1, 0.17, 0], { bevel: 0.006 });
  if (kind === 'cross') {
    plank(d, at(0.82, 0), at(0.875, 0), w * 2 + 0.03, 0.022, [1, 0.17, 0], { bevel: 0.007 });
    for (const s of [-1, 1])
      d.tube(curve([at(SEAT, s * w), at(0.66, 0, 0.012), at(0.82, -s * w)], 6), 0.009, 4);
  }
}

export function seat(
  x: number,
  z: number,
  turn: number,
  kind: Chair,
  tint?: Vec3,
  cushion?: Vec3,
): Piece {
  return {
    x,
    z,
    turn,
    solid:
      kind === 'stool'
        ? { hx: 0.16, hz: 0.16, top: 0.46, walkable: true }
        : { hx: 0.2, hz: 0.2, top: 0.86 },
    draw: (d) => chairAt(d, kind, tint, cushion),
  };
}

/** Somebody who sits on a chair or on a bench at this place. */
export const sitting = (x: number, z: number, turn: number, y = 0): Person => ({
  x,
  z,
  turn,
  does: 'sit',
  ...(y ? { y } : {}),
});

/** Long seat without a back. It stands along z. */
export function bench(
  x: number,
  z: number,
  turn: number,
  half: number,
  tint?: Vec3,
  cushions: readonly Vec3[] = [],
): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.17, hz: half, top: 0.46, walkable: true },
    draw(d) {
      timber(d, tint, 0.7);
      slab(d, 0, SEAT - 0.04, 0, 0.17, SEAT, half, 0, { bevel: 0.01 });
      timber(d, tint, 0.4, 0.86);
      for (const s of [-1, 1])
        slab(d, 0, 0, s * (half - 0.2), 0.14, SEAT - 0.04, 0.02, 0, { bevel: 0.005 });
      slab(d, 0, 0.16, 0, 0.02, 0.21, half - 0.18, 0, flat);
      cushions.forEach((dye, k) =>
        floorCushion(
          d,
          0,
          SEAT - 0.004,
          ((k + 0.5) / cushions.length - 0.5) * (half * 2 - 0.1),
          0.165,
          dye,
          k,
          k % 2 === 1,
          0.03,
        ),
      );
    },
  };
}

export interface TableLook {
  tint?: Vec3;
  legs?: Vec3;
  /** Trestles leave more room for knees. */
  trestle?: boolean;
  tall?: number;
}

/** Table along x. `lay` draws what lies on it, from the height of its top. */
export function longTable(
  x: number,
  z: number,
  turn: number,
  [hx, hz]: Vec2,
  { tint, legs, trestle = false, tall = TABLE }: TableLook,
  lay: (d: Draft, rng: Random) => void,
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: hx - 0.03, hz: hz - 0.03, top: tall },
    draw(d, rng) {
      const boards = Math.max(3, Math.round(hz / 0.12));
      const wide = hz / boards;
      for (let k = 0; k < boards; k++) {
        timber(d, tint, (k * 0.29) % 1);
        slab(d, 0, tall - 0.035, -hz + (k * 2 + 1) * wide, hx, tall, wide - 0.0015, 0, {
          bevel: 0.006,
          shift: k,
        });
      }
      timber(d, legs ?? tint, 0.45, 0.88);
      if (trestle)
        for (const s of [-1, 1]) {
          const a = s * (hx - 0.32);
          slab(d, a, tall - 0.1, 0, 0.035, tall - 0.035, hz - 0.08, 0, flat);
          for (const e of [-1, 1])
            plank(
              d,
              [a, 0.01, e * (hz - 0.1)],
              [a, tall - 0.08, e * 0.05],
              0.07,
              0.035,
              [1, 0, 0],
              { bevel: 0.006 },
            );
          slab(d, a, 0.24, 0, 0.018, 0.3, hz - 0.18, 0, flat);
        }
      else {
        for (const s of [-1, 1])
          slab(d, 0, tall - 0.12, s * (hz - 0.09), hx - 0.1, tall - 0.035, 0.012, 0, flat);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            lathe(
              d,
              a * (hx - 0.09),
              b * (hz - 0.09),
              [
                [0.021, 0],
                [0.028, 0.08],
                [0.024, 0.14],
                [0.038, tall - 0.18],
                [0.038, tall - 0.035],
              ],
              8,
              { plain: true },
            );
      }
      if (trestle) slab(d, 0, 0.255, 0, hx - 0.3, 0.29, 0.03, 0, flat);
      d.out.detail(() => lay(d.at(0, tall, 0, 0), rng));
    },
  };
}

/** Round table on one foot, or on three legs if it is low. */
export function roundTable(
  x: number,
  z: number,
  r: number,
  { tint, legs, tall = TABLE }: TableLook,
  lay: (d: Draft, rng: Random) => void,
  turn = 0,
): Piece {
  return {
    x,
    z,
    turn,
    more: round(r * 0.97, tall),
    draw(d, rng) {
      timber(d, tint, 0.35);
      turned(
        d,
        0,
        tall,
        0,
        [
          [r * 0.9, -0.04],
          [r - 0.006, -0.032],
          [r, -0.02],
          [r, -0.006],
          [r - 0.008, 0],
        ],
        28,
      );
      disc(d, 0, tall, 0, r - 0.007, 28);
      timber(d, legs ?? tint, 0.7, 0.88);
      if (tall > 0.6) {
        turned(
          d,
          0,
          0,
          0,
          [
            [0.05, 0.06],
            [0.07, 0.12],
            [0.045, 0.24],
            [0.055, 0.5],
            [0.1, tall - 0.04],
          ],
          12,
        );
        for (let k = 0; k < 4; k++) {
          const a = (k / 4 + 0.125) * Math.PI * 2;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          d.tube(
            curve(
              [
                [c * 0.04, 0.16, s * 0.04],
                [c * r * 0.4, 0.09, s * r * 0.4],
                [c * r * 0.62, 0.015, s * r * 0.62],
              ],
              5,
            ),
            0.022,
            5,
          );
        }
      } else
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + 0.5;
          rod(
            d,
            [Math.cos(a) * r * 0.8, 0, Math.sin(a) * r * 0.8],
            [Math.cos(a) * r * 0.55, tall - 0.035, Math.sin(a) * r * 0.55],
            0.018,
            6,
          );
        }
      d.out.detail(() => lay(d.at(0, tall, 0, 0), rng));
    },
  };
}

/** Chairs around a round table, all of them looking at its middle. `gone` leaves places free. */
export const circle = (
  x: number,
  z: number,
  r: number,
  count: number,
  turn = 0,
): [x: number, z: number, turn: number][] =>
  Array.from({ length: count }, (_, k) => {
    const a = turn + (k / count) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r, a + Math.PI];
  });

/** Lamp on a tall foot whose arm reaches over a chair, along x. */
export function arcLamp(
  x: number,
  z: number,
  turn: number,
  tint: Vec3,
  power = 2,
  reach = 0.75,
): Piece {
  const shadeAt: Vec3 = [reach, 1.62, 0];
  return {
    x,
    z,
    turn,
    solid: { hx: 0.13, hz: 0.13, top: 1.5 },
    glow: { x: reach, y: 1.45, power },
    draw(d) {
      iron(d);
      turned(
        d,
        0,
        0,
        0,
        [
          [0.15, 0],
          [0.148, 0.02],
          [0.03, 0.035],
        ],
        18,
      );
      brass(d);
      d.tube(
        curve(
          [
            [0, 0.03, 0],
            [-0.02, 0.9, 0],
            [0.12, 1.72, 0],
            [reach * 0.7, 1.92, 0],
            [reach, 1.76, 0],
          ],
          14,
        ),
        0.011,
        6,
      );
      lampShade(d, shadeAt, tint, 0.2);
    },
  };
}

/** Shade like a hat with a bulb inside. */
export function lampShade(d: Draft, [x, y, z]: Vec3, tint: Vec3, r: number): void {
  const line: Vec2[] = [
    [r, 0],
    [r * 0.62, r * 0.78],
    [r * 0.2, r * 0.86],
    [0.012, r * 0.9],
  ];
  glaze(d, tint);
  turned(d, x, y, z, line, 18);
  d.use('emissive', [1, 0.84, 0.62], 0, 0.14);
  turned(
    d,
    x,
    y,
    z,
    line
      .slice(0, 3)
      .map(([q, h]) => [q - 0.004, h - 0.003] as const)
      .toReversed(),
    18,
  );
  glow(d);
  orb(d, x, y + r * 0.35, z, 0.034, { tall: 1.2, sides: 8, rows: 5 });
}

/** Small lamp for a shelf or a table. */
export function tableLamp(
  d: Draft,
  x: number,
  y: number,
  z: number,
  foot: Vec3,
  tint: Vec3,
  size = 1,
): void {
  const s = size;
  glaze(d, foot);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.05 * s, 0],
      [0.085 * s, 0.05 * s],
      [0.08 * s, 0.12 * s],
      [0.02 * s, 0.2 * s],
      [0.012 * s, 0.26 * s],
    ],
    14,
  );
  lampShade(d, [x, y + 0.24 * s, z], tint, 0.13 * s);
}

/** Sewn, woven or knotted: a round rug with rings. */
export function roundRug(
  x: number,
  z: number,
  r: number,
  tints: readonly Vec3[],
  level = 0,
): Piece {
  return {
    x,
    z,
    draw(d) {
      const sides = 36;
      tints.forEach((tint, k) => {
        const y = 0.006 + level * 0.004 + k * 0.0014;
        const q = r * (1 - k / tints.length);
        d.use('fabric', tint, 0.1, 0.05);
        disc(d, 0, y, 0, q, sides);
      });
      d.use('fabric', shade(tints[0]!, 0.7), 0.1, 0.05);
      d.tube(hoop(0, 0.005 + level * 0.004, 0, r, sides), 0.007, 4);
    },
  };
}
