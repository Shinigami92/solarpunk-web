import { basket, orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, lathe } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { brushes } from './pottery-things.ts';
import { cloth, eyes, HEAD, INK, painted, R, smile, times } from './theatre-heads.ts';
import { dragon } from './theatre-props.ts';
import { sewingMachine } from './workshop-goods.ts';
import { benchAt, mug, posed, stoolAt, UP } from './workshop-things.ts';

/** Where puppets get their noses and costumes. */

const WOODEN: Vec3 = [0.88, 0.66, 0.42];

/** Head of a puppet on a stick in a block. Without paint it is only wood, and some lack a nose. */
export function headOn(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  { skin, hair, nose, face = true }: { skin: Vec3; hair?: Vec3; nose?: Vec3; face?: boolean },
): void {
  wood(d, 0.3);
  slab(d, x, y, z, 0.045, y + 0.03, 0.045, turn, { bevel: 0.004 });
  rod(d, [x, y + 0.03, z], [x, y + 0.13, z], 0.006, 5);
  const own = d.at(x, y + 0.13 - (HEAD - R) * 0.56, z, turn);
  posed(
    own,
    [0, 0, 0],
    [1, 0, 0],
    UP,
    (h) => {
      painted(h, skin);
      orb(h, 0, HEAD, 0, R, { tall: 1.06, sides: 10, rows: 7 });
      lathe(
        h,
        0,
        0,
        [
          [0.05, HEAD - R - 0.03],
          [0.045, HEAD - R + 0.03],
        ],
        9,
        { plain: true },
      );
      if (hair) {
        painted(h, hair);
        for (let k = 0; k < 12; k++) {
          const a = k * 2.4;
          const up = 0.95 - (k / 12) * 0.85;
          const q = Math.sqrt(1 - up * up);
          if (Math.cos(a) * q > 0.6 && up < 0.5) continue;
          orb(
            h,
            Math.cos(a) * q * 0.12 - 0.02,
            HEAD + 0.03 + up * 0.11,
            Math.sin(a) * q * 0.12,
            0.06,
            { sides: 6, rows: 3 },
          );
        }
      }
      if (face) {
        eyes(h, HEAD + 0.024, 0.044, R * 0.9);
        smile(h, R * 0.93, HEAD - 0.062, 0.042);
      } else {
        // Pencil lines where the eyes will be
        painted(h, times(skin, 0.45));
        for (const s of [-1, 1])
          orb(h, R * 0.93, HEAD + 0.024, s * 0.044, 0.008, { sides: 5, rows: 3 });
      }
      if (nose) {
        painted(h, nose);
        orb(h, R * 1.05, HEAD - 0.015, 0, 0.028, { sides: 8, rows: 5 });
      } else {
        painted(h, times(skin, 0.5));
        orb(h, R * 0.985, HEAD - 0.015, 0, 0.009, { sides: 6, rows: 3 });
      }
    },
    0.56,
  );
}

/** Roll of cloth that lies along z. */
export function roll(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  half: number,
  tint: Vec3,
  striped = false,
): void {
  for (const s of [-1, 1]) {
    posed(d, [x, y + r, z], [0, 1, 0], [0, 0, s], (own) => {
      cloth(own, tint, striped);
      lathe(
        own,
        0,
        0,
        [
          [r, 0],
          [r, half],
          [r * 0.3, half],
        ],
        10,
        { plain: true },
      );
      own.use('plaster', [0.7, 0.54, 0.36], 0.1, 0.4);
      lathe(
        own,
        0,
        0,
        [
          [r * 0.32, half + 0.012],
          [0, half + 0.012],
        ],
        7,
        { plain: true },
      );
    });
  }
}

export const spool = (d: Draft, x: number, y: number, z: number, tint: Vec3): void => {
  wood(d, 0.4);
  for (const h of [0, 0.045])
    lathe(
      d,
      x,
      z,
      [
        [0.018, y + h],
        [0.018, y + h + 0.006],
        [0, y + h + 0.007],
      ],
      8,
      { plain: true },
    );
  cloth(d, tint);
  lathe(
    d,
    x,
    z,
    [
      [0.014, y + 0.006],
      [0.0155, y + 0.025],
      [0.014, y + 0.045],
    ],
    8,
    { plain: true },
  );
};

/** Pots of paint without lids, in a row along z. */
export function paints(d: Draft, x: number, y: number, z: number, tints: readonly Vec3[]): void {
  tints.forEach((tint, k) => {
    const b = z + k * 0.085;
    d.use('ceramic', [0.86, 0.84, 0.78], 0.15, 0.3);
    lathe(
      d,
      x + (k % 2) * 0.05,
      b,
      [
        [0.028, y],
        [0.032, y + 0.045],
        [0.028, y + 0.045],
        [0.026, y + 0.034],
      ],
      10,
      { plain: true },
    );
    painted(d, tint);
    lathe(
      d,
      x + (k % 2) * 0.05,
      b,
      [
        [0.0275, y + 0.034],
        [0, y + 0.035],
      ],
      10,
      { plain: true },
    );
  });
}

export const TINTS: readonly Vec3[] = [
  [0.72, 0.14, 0.1],
  [0.92, 0.66, 0.16],
  [0.16, 0.38, 0.5],
  [0.2, 0.44, 0.18],
  [0.94, 0.9, 0.8],
  [0.36, 0.16, 0.38],
];

/** Shelf on a wall with heads, paint and boxes. It hangs at the height `y`. */
export function headShelf(x: number, y: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.15, hz: half, top: y + 0.5, bottom: y - 0.05 },
    draw(outer, rng) {
      const d = outer.at(-0.15, 0, 0, 0);
      const skins: readonly Vec3[] = [
        WOODEN,
        [0.5, 0.29, 0.17],
        WOODEN,
        [0.9, 0.68, 0.5],
        [0.3, 0.17, 0.11],
        WOODEN,
        [0.72, 0.48, 0.32],
      ];
      wood(d, 0.3);
      slab(d, 0.14, y - 0.025, 0, 0.14, y, half, 0, { bevel: 0.004 });
      for (const b of [-half + 0.12, half - 0.12])
        slab(d, 0.09, y - 0.16, b, 0.09, y - 0.025, 0.012, 0, { bevel: 0 });
      const count = Math.floor((half * 2) / 0.29);
      for (let k = 0; k < count; k++) {
        const b = half - ((k + 0.5) / count) * half * 2;
        const raw = k % 2 === 0;
        headOn(d, 0.15, y, b, rng.range(-0.3, 0.3), {
          skin: skins[k % skins.length]!,
          hair: raw ? undefined : TINTS[(k * 2) % 6]!,
          nose: raw ? undefined : [0.86, 0.4, 0.3],
          face: !raw,
        });
      }
    },
  };
}

/** Bench on which the dragon is mended. Its lamp lies beside it, as it was never a real fire. */
export function dragonBench(x: number, z: number, turn: number): Piece {
  const [hx, hz, top] = [0.4, 1.25, 0.88];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top },
    more: [{ x: 0, z: 0.1, hx: 0.2, hz: 0.9, top: 1.35, bottom: 0.88 }],
    glow: { x: 0.1, y: 1.9, power: 1.8 },
    draw(d, rng) {
      benchAt(d, hx, hz, top, 1);
      // It lies along the bench and rests its head on a cushion.
      const own = d.at(-0.05, top, 0, -Math.PI / 2);
      cloth(d, [0.62, 0.2, 0.14], true);
      slab(d, -0.05, top, -0.82, 0.17, top + 0.09, 0.2, 0, { bevel: 0.035 });
      dragon(
        own,
        [
          [-1.02, 0.05, 0],
          [-0.7, 0.05, 0],
          [-0.38, 0.13, 0],
          [-0.05, 0.19, 0],
          [0.22, 0.13, 0],
          [0.42, 0.16, 0],
          [0.56, 0.23, 0],
        ],
        {
          tint: [0.1, 0.36, 0.28],
          belly: [0.9, 0.7, 0.32],
          wing: [0.78, 0.3, 0.1],
          r: 0.115,
          lamp: false,
        },
      );
      // The fire: a bulb with a red shade and its cable
      const [lx, lz] = [0.24, -0.92];
      brass(d);
      lathe(
        d,
        lx,
        lz,
        [
          [0.03, top],
          [0.032, top + 0.03],
          [0.02, top + 0.045],
        ],
        10,
        { plain: true },
      );
      d.use('emissive', [1, 0.42, 0.12], 0, 0.9);
      orb(d, lx, top + 0.08, lz, 0.04, { tall: 1.2, sides: 9, rows: 6 });
      painted(d, [0.12, 0.3, 0.6]);
      d.tube(
        curve(
          [
            [lx - 0.02, top + 0.008, lz + 0.02],
            [0.3, top + 0.006, -0.7],
            [0.18, top + 0.006, -0.6],
            [0.06, top + 0.02, -0.72],
          ],
          9,
        ),
        0.005,
        4,
      );
      paints(d, 0.25, top, 0.5, TINTS);
      brushes(d, rng, 0.3, top, 0.38);
      mug(d, 0.28, top, -0.36, [0.62, 0.3, 0.16]);
      // Pliers, a screwdriver and small screws
      d.use('plaster', [0.6, 0.62, 0.62], 0.2, 0.4);
      rod(d, [0.2, top + 0.008, -0.1], [0.3, top + 0.008, 0.02], 0.005, 5);
      painted(d, [0.72, 0.14, 0.1]);
      rod(d, [0.3, top + 0.012, 0.02], [0.35, top + 0.012, 0.08], 0.012, 7);
      for (let k = 0; k < 6; k++) {
        d.use('plaster', [0.6, 0.62, 0.62], 0.2, 0.4);
        orb(d, 0.2 + rng.range(-0.05, 0.05), top + 0.005, 0.18 + rng.range(-0.06, 0.06), 0.007, {
          sides: 5,
          rows: 3,
        });
      }
      basket(d, 0, 0.225, 0.62, 0.2, 0.28, 0.24, { sides: 14, rows: 5 });
      for (let k = 0; k < 3; k++)
        roll(
          d,
          -0.06 + k * 0.1,
          0.225 + (k === 1 ? 0.11 : 0),
          -0.45,
          0.07,
          0.34,
          TINTS[(k * 2 + 1) % 6]!,
          k === 1,
        );
    },
  };
}

/** Round table lamp of iron on a long arm, fixed to the edge of a table. */
export function armLamp(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const own = d.at(x, y, z, turn);
  brass(own);
  orb(own, 0, 0.02, 0, 0.03, { sides: 8, rows: 5 });
  own.tube(
    [
      [0, 0.02, 0],
      [-0.1, 0.32, 0],
      [0.12, 0.55, 0],
    ],
    0.009,
    5,
  );
  posed(
    own,
    [0.17, 0.52, 0],
    [Math.cos(-0.5), Math.sin(-0.5), 0],
    [-Math.sin(-0.5), Math.cos(-0.5), 0],
    (h) => {
      h.use('ceramic', tint, 0.1, 0.3);
      lathe(
        h,
        0,
        0,
        [
          [0.1, -0.06],
          [0.07, 0.02],
          [0.03, 0.07],
          [0, 0.08],
        ],
        12,
        { plain: true },
      );
      h.use('emissive', [1, 0.8, 0.5], 0, 0.8);
      lathe(
        h,
        0,
        0,
        [
          [0, -0.045],
          [0.088, -0.05],
        ],
        12,
        { plain: true },
      );
    },
  );
}

/** The table of the woman who sews: a machine, a box full of noses, and heads that wait for one. */
export function sewingTable(x: number, z: number, turn: number): Piece {
  const [hx, hz, top] = [0.42, 1.15, 0.78];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top },
    more: [{ x: -0.72, z: -0.45, hx: 0.15, hz: 0.15, top: 0.46, walkable: true }],
    glow: { x: 0, y: 1.5, z: -0.2, power: 2 },
    draw(d, rng) {
      benchAt(d, hx, hz, top, 1);
      stoolAt(d, -0.72, -0.45, 0.46, [0.76, 0.28, 0.14]);
      sewingMachine(d, 0.02, top, 0.5, Math.PI);
      // Red cloth runs through the machine and over the edge.
      cloth(d, [0.72, 0.16, 0.1], true);
      d.grid(
        6,
        10,
        false,
        (i, j, p) => {
          const q = j / 10;
          const over = Math.max(0, q - 0.72);
          p.set([
            0.0 + Math.min(q, 0.72) * 0.58 + (over ? 0.012 : 0),
            top + 0.05 * (1 - q) + 0.012 + 0.012 * Math.sin(i * 1.7 + q * 7) - over * 1.3,
            0.72 - i * 0.075,
            i * 0.07,
            q * 0.8,
          ]);
        },
        undefined,
        true,
      );
      // Box with noses of every size, and one on the table
      wood(d, 0.5);
      const [bx, bz] = [0.1, -0.1];
      slab(d, bx, top, bz, 0.12, top + 0.012, 0.17, 0, { bevel: 0 });
      for (const s of [-1, 1]) {
        slab(d, bx + s * 0.114, top, bz, 0.006, top + 0.06, 0.17, 0, { bevel: 0 });
        slab(d, bx, top, bz + s * 0.164, 0.12, top + 0.06, 0.006, 0, { bevel: 0 });
      }
      slab(d, bx, top, bz, 0.12, top + 0.055, 0.004, 0, { bevel: 0 });
      const noses: readonly Vec3[] = [
        [0.86, 0.36, 0.26],
        INK,
        [0.92, 0.62, 0.44],
        [0.72, 0.14, 0.1],
        [0.5, 0.29, 0.17],
        [0.96, 0.56, 0.6],
      ];
      for (let k = 0; k < 26; k++) {
        const [i, j] = [k % 4, Math.floor(k / 4)];
        painted(d, noses[(k * 5 + j) % 6]!);
        orb(
          d,
          bx - 0.08 + i * 0.053,
          top + 0.032 + 0.012 * (k % 3),
          bz - 0.135 + j * 0.045,
          0.019 + 0.005 * (k % 3),
          { sides: 7, rows: 5 },
        );
      }
      headOn(d, -0.12, top, -0.42, Math.PI + 0.3, {
        skin: [0.62, 0.38, 0.24],
        hair: [0.12, 0.08, 0.06],
      });
      headOn(d, 0.18, top, -0.55, 0.2, {
        skin: [0.9, 0.7, 0.54],
        hair: [0.72, 0.3, 0.1],
        nose: [0.9, 0.42, 0.34],
      });
      headOn(d, 0.2, top, -0.86, -0.2, { skin: WOODEN, face: false });
      for (let k = 0; k < 7; k++)
        spool(d, -0.26 + (k % 2) * 0.05, top, 0.0 + k * 0.055, TINTS[k % 6]!);
      // Cushion for pins
      cloth(d, [0.76, 0.2, 0.16]);
      orb(d, -0.2, top + 0.025, -0.78, 0.05, { tall: 0.7, sides: 10, rows: 5 });
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4;
        const tip: Vec3 = [-0.2 + Math.cos(a) * 0.045, top + 0.085, -0.78 + Math.sin(a) * 0.045];
        d.use('plaster', [0.7, 0.72, 0.72], 0, 0.4);
        d.tube(
          [[-0.2 + Math.cos(a) * 0.02, top + 0.05, -0.78 + Math.sin(a) * 0.02], tip],
          0.0018,
          3,
        );
        painted(d, TINTS[k % 6]!);
        orb(d, ...tip, 0.007, { sides: 5, rows: 3 });
      }
      armLamp(d, -0.34, top, 0.12, 0.2, [0.2, 0.44, 0.46]);
      mug(d, -0.28, top, 1.0, [0.9, 0.62, 0.2]);
      basket(d, 0.02, 0.225, -0.72, 0.2, 0.28, 0.26, { sides: 14, rows: 5 });
      for (let k = 0; k < 5; k++) {
        cloth(d, TINTS[(k * 2 + 1) % 6]!, k % 2 === 0);
        orb(d, 0.02 + Math.cos(k * 2.4) * 0.1, 0.5, -0.72 + Math.sin(k * 2.4) * 0.11, 0.09, {
          tall: 0.8,
          sides: 8,
          rows: 5,
        });
      }
      for (let k = 0; k < 3; k++)
        roll(
          d,
          0.02 + rng.range(-0.02, 0.02) + (k - 1) * 0.15,
          0.225,
          -0.05,
          0.068,
          0.3,
          TINTS[k * 2]!,
          k === 1,
        );
    },
  };
}
