import { basket, cross, iron, orb, plank, rod, rope, slab } from '../../street/craft.ts';
import { coil } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, hoop, pole, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { picture } from '../furniture.ts';
import type { Piece } from '../room.ts';
import { bread } from './bakery-things.ts';
import { COATS, curledCat } from './home-cat.ts';
import { leaningCushion } from './home-cloth.ts';
import { drawn } from './home-drawings.ts';
import { hangingCup } from './home-kitchen.ts';
import { household } from './home-shelf.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  LINEN,
  matt,
  panel,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
} from './home-things.ts';
import { fruit } from './home-food.ts';
import { decoy } from './study-animals.ts';
import { hanging, INK } from './study-paper.ts';
import { posed, UP } from './workshop-things.ts';

/** Furniture for somebody who would rather live on the water. */

const NAVY: Vec3 = [0.07, 0.17, 0.3];
const FOAM: Vec3 = [0.86, 0.9, 0.88];
const ROPE: Vec3 = [0.72, 0.56, 0.36];

/** Half a rowing boat that stands on its stern. Its boards hold books, ducks and jars. */
export function boatShelf(x: number, z: number): Piece {
  const [tall, half, deep] = [2.72, 0.62, 0.46];
  const wide = (t: number): number =>
    half *
    (t < 0.36
      ? 0.84 + 0.16 * Math.sin((t / 0.36) * (Math.PI / 2))
      : Math.cos(((t - 0.36) / 0.64) * (Math.PI / 2)) ** 0.62);
  const depth = (t: number): number => deep * (1 - 0.3 * t ** 3);
  const at = (s: number, t: number, out = 0): Vec3 => {
    const w = wide(t);
    const q = Math.abs(s);
    return [
      depth(t) * q ** 2.3 + 0.02 - out,
      0.03 + t * tall,
      Math.sign(s) * w * q ** 0.8 * (1 + out),
    ];
  };
  const levels = [0.14, 0.32, 0.49, 0.65, 0.79];
  return {
    x,
    z,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: 2.2 }],
    draw(d, rng) {
      const [n, m] = [12, 18];
      for (const inner of [true, false]) {
        if (inner) matt(d, [0.22, 0.5, 0.52]);
        else matt(d, FOAM);
        d.grid(
          n,
          m,
          false,
          (i, j, p) => {
            const s = 1 - (i / n) * 2;
            p.set(at(inner ? s : -s, j / m, inner ? 0 : 0.03));
          },
          inner
            ? (i) => (i % 3 === 0 ? [0.14, 0.36, 0.38] : [0.22, 0.5, 0.52])
            : (_, j) => (j < 1 ? CORAL : FOAM),
        );
      }
      wood(d, 0.25);
      for (const s of [-1, 1])
        d.tube(
          Array.from({ length: 15 }, (_, k) => at(s, k / 14)),
          0.02,
          6,
        );
      // The stern stands on the floor.
      slab(d, deep / 2, 0, 0, deep / 2, 0.05, wide(0) + 0.02, 0, { bevel: 0.006 });
      for (const [k, t] of levels.entries()) {
        const y = 0.03 + t * tall;
        const front = depth(t) - 0.03;
        const edge = Array.from({ length: 9 }, (_, i): Vec3 => {
          const [a, , b] = at(1 - i / 4, t);
          return [Math.min(front, a), y, b * 0.985];
        });
        d.use('beam', [0.9, 0.74, 0.56], 0.12, k * 0.3);
        face(d, edge, 0, 1, 0);
        const w = wide(t) * 0.97;
        slab(d, front, y - 0.026, 0, 0.014, y, w, 0, flat);
      }
      const fill = household(['mixed', 'jugs', 'books', 'photos'], 0.3);
      d.out.detail(() => {
        const inside = d.at(0.1, 0, 0, 0);
        fill(inside, rng, 0.055, -0.38, 0.38);
        for (const [k, t] of levels.entries()) {
          const [y, w] = [0.03 + t * tall, wide(t) - 0.12];
          if (k === 0) fill(inside, rng, y, -w, w);
          else if (k === 1) {
            decoy(d.at(0.27, y, 0.14, 0.5), true, 0.62);
            decoy(d.at(0.27, y, -0.24, 0.2), false, 0.5);
          } else if (k === 4) ship(d, 0.24, y + 0.02, 0, Math.PI / 2, 0.26);
          else fill(inside, rng, y, -w, w);
        }
      });
      // Its name is still there.
      matt(d, NAVY);
      brass(d);
      orb(d, depth(1) * 0.9, 0.05 + tall, 0, 0.032, { sides: 8, rows: 5 });
    },
  };
}

/** A board with a hook for everybody who has ever sat at the table. Some still wait. */
export function cupWall(x: number, z: number, turn: number): Piece {
  const [columns, rows] = [9, 5];
  const [hz, low] = [0.17 * (columns / 2) + 0.06, 1.18];
  const high = low + rows * 0.245 + 0.03;
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      matt(d, [0.2, 0.36, 0.44]);
      slab(d, 0.012, low, 0, 0.012, high, hz, 0, { bevel: 0.004 });
      wood(d, 0.3);
      for (const y of [low, high])
        slab(d, 0.018, y - 0.02, 0, 0.018, y + 0.02, hz + 0.03, 0, { bevel: 0.005 });
      for (const s of [-1, 1])
        slab(d, 0.018, low, s * (hz + 0.01), 0.018, high, 0.02, 0, { bevel: 0.005 });
      const glazes = [
        CORAL,
        SUN,
        TEAL,
        SKY,
        PLUM,
        CREAM,
        NAVY,
        [0.4, 0.52, 0.28],
        [0.72, 0.5, 0.36],
      ] as const;
      d.out.detail(() => {
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < columns; i++) {
            const [y, b] = [high - 0.075 - j * 0.245, (i - (columns - 1) / 2) * 0.17];
            brass(d);
            d.tube(
              [
                [0.024, y + 0.012, b],
                [0.062, y, b],
                [0.074, y + 0.016, b],
              ],
              0.0035,
              4,
            );
            matt(d, CREAM);
            panel(d, 0.0255, y - 0.158, y - 0.132, b + 0.04, b - 0.04);
            // Nobody has claimed the last ones yet.
            if (j * columns + i > rows * columns - 5) continue;
            matt(d, INK);
            panel(d, 0.0262, y - 0.148, y - 0.143, b + 0.03, b - rng.range(0, 0.03));
            hangingCup(
              d.at(0.068, y + 0.002, b, rng.range(-0.25, 0.25)),
              rng.pick<Vec3>(glazes),
              rng.chance(0.4) ? rng.pick<Vec3>(glazes) : undefined,
            );
          }
      });
    },
  };
}

/** Arm with a pulley above the window. The basket comes up from the boat. */
export function hoist(x: number, z: number): Piece {
  return {
    x,
    z,
    more: [{ x: -0.45, z: 0, hx: 0.17, hz: 0.17, bottom: 0.9, top: 1.35 }],
    draw(d, rng) {
      const [out, top] = [-0.4, 2.86];
      wood(d, 0.4);
      slab(d, out / 2, top, 0, -out / 2 + 0.05, top + 0.07, 0.03, 0, { bevel: 0.006 });
      plank(d, [-0.01, top - 0.02, 0.0], [out + 0.12, top + 0.01, 0], 0.03, 0.03, [0, 0, 1], flat);
      brass(d);
      pole(d, hoop(out, top - 0.07, 0, 0.05, 14, [1, 0, 0], UP), 0.013, 6, cross([1, 0, 0], UP));
      rod(d, [out, top - 0.07, -0.03], [out, top - 0.07, 0.03], 0.012, 6);
      rope(d);
      const y = 0.98;
      d.tube(
        [
          [out - 0.058, top - 0.07, 0],
          [out - 0.058, y + 0.36, 0],
        ],
        0.006,
        4,
      );
      d.tube(
        curve(
          [
            [out + 0.058, top - 0.07, 0],
            [-0.1, 2.0, 0.42],
            [-0.05, 1.24, 0.72],
          ],
          6,
        ),
        0.006,
        4,
      );
      const o = d.at(out - 0.058, y, 0, 0.4);
      for (const s of [-1, 1])
        o.tube(
          [
            [0, 0.36, 0],
            [0, 0.17, s * 0.16],
          ],
          0.005,
          4,
        );
      basket(o, 0, 0, 0, 0.13, 0.17, 0.17, { sides: 14, rows: 4 });
      for (const [k, b] of [-0.06, 0.02].entries())
        posed(o, [-0.04 + k * 0.05, 0.16, b], [0.94, 0.34, 0], [-0.34, 0.94, 0], (own) =>
          bread(own, (a, up, c) => [up, a, c], 0.46, 0.07, 0.06, 4, 1.1 - k * 0.1),
        );
      for (let k = 0; k < 5; k++)
        fruit(
          o,
          rng,
          0.07 + (k % 2) * 0.04,
          0.12 + (k % 2) * 0.02,
          -0.08 + k * 0.04,
          0.034,
          'tomato',
        );
      glaze(o, [0.24, 0.42, 0.14]);
      for (let k = 0; k < 6; k++)
        o.tube(
          [
            [-0.02, 0.12, 0.09],
            [-0.05 + k * 0.02, 0.32, 0.12 + (k % 3) * 0.02],
          ],
          (t) => 0.006 + 0.012 * t,
          4,
          0.4,
        );
      // Cleat on the wall
      iron(d);
      rod(d, [-0.045, 1.24, 0.66], [-0.045, 1.24, 0.82], 0.011, 6);
      rod(d, [0, 1.24, 0.74], [-0.045, 1.24, 0.74], 0.014, 6);
      coil(d, -0.12, 0.02, 0.76, 0.12, 4);
    },
  };
}

/** Net of rope between two hooks, with a blanket and a cat who thinks that nobody sees it. */
export function hammock(a: Vec3, b: Vec3): Piece {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const long = Math.hypot(dx, dz);
  const turn = Math.atan2(dz, dx);
  const half = long / 2;
  return {
    x: (a[0] + b[0]) / 2,
    z: (a[2] + b[2]) / 2,
    turn,
    solid: { hx: half * 0.62, hz: 0.3, bottom: 0.5, top: 1.05 },
    draw(d) {
      const top = a[1];
      const at = (u: number, v: number): Vec3 => {
        const t = Math.abs(u);
        const open = Math.max(0, 1 - (t / 0.68) ** 2) ** 0.5;
        const y = top - 0.86 * (1 - (u * 0.98) ** 2) + 0.17 * v * v * open;
        return [u * half, y, v * (0.02 + 0.36 * open)];
      };
      const [m, n] = [16, 5];
      d.sheet(
        n,
        m,
        0.01,
        (i, j, p) => {
          const [u, v] = [((j / m) * 2 - 1) * 0.68, (i / n) * 2 - 1];
          p.set(at(u, v));
          p[3] = u * half;
          p[4] = v * 0.4;
        },
        () => cloth(d, [0.86, 0.8, 0.66]),
        () => cloth(d, [0.7, 0.62, 0.48]),
      );
      d.use('plaster', ROPE, 0.2, 0.4);
      for (const s of [-1, 1])
        for (const v of [-1, -0.5, 0, 0.5, 1]) d.tube([at(s * 0.98, 0), at(s * 0.66, v)], 0.004, 3);
      iron(d);
      for (const s of [-1, 1]) orb(d, s * half * 0.985, top, 0, 0.022, { sides: 6, rows: 4 });
      const [cx, cy] = at(0.16, 0);
      cloth(d, CORAL, true);
      d.sheet(
        5,
        6,
        0.012,
        (i, j, p) => {
          const [u, v] = [-0.42 + (j / 6) * 0.4, ((i / 5) * 2 - 1) * 1.02];
          const [px, py, pz] = at(u, v);
          p.set([px, py + 0.02, pz]);
          p[3] = u;
          p[4] = v * 0.3;
        },
        () => cloth(d, CORAL, true),
        () => cloth(d, shade(CORAL, 0.8), true),
      );
      curledCat(d, cx, cy + 0.02, 0, 0.6, COATS.black);
    },
  };
}

/** Chest with a round lid and bands of iron. */
export function seaChest(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.25, hz: 0.42, top: 0.52 },
    draw(d) {
      matt(d, [0.14, 0.3, 0.34]);
      slab(d, 0, 0.02, 0, 0.24, 0.36, 0.4, 0, { bevel: 0.008 });
      d.grid(6, 1, false, (i, j, p) => {
        const q = (i / 6) * Math.PI;
        p.set([Math.cos(q) * 0.25, 0.37 + Math.sin(q) * 0.14, (j ? -1 : 1) * 0.41]);
        p[3] = i * 0.1;
        p[4] = j;
      });
      for (const s of [-1, 1])
        face(
          d,
          Array.from({ length: 7 }, (_, i): Vec3 => [
            Math.cos((i / 6) * Math.PI) * 0.25,
            0.37 + Math.sin((i / 6) * Math.PI) * 0.14,
            s * 0.41,
          ]),
          0,
          0,
          s,
        );
      brass(d);
      for (const b of [-0.28, 0.28])
        d.tube(
          Array.from({ length: 7 }, (_, i): Vec3 => [
            Math.cos((i / 6) * Math.PI) * 0.252,
            0.37 + Math.sin((i / 6) * Math.PI) * 0.142,
            b,
          ]),
          0.012,
          4,
          0.5,
        );
      slab(d, 0.25, 0.3, 0, 0.008, 0.4, 0.04, 0, { bevel: 0.003 });
    },
  };
}

export function ropeOnHook(d: Draft, y: number): void {
  iron(d);
  rod(d, [0, y, 0], [0.13, y + 0.012, 0], 0.011, 6);
  rope(d);
  for (let k = 0; k < 6; k++)
    pole(
      d,
      hoop(0.028 + (k % 3) * 0.028, y - 0.18 - (k >> 1) * 0.014, 0, 0.18, 18, [0, 1, 0], [0, 0, 1]),
      0.014,
      5,
      [1, 0, 0],
    );
}

export function crossedOars(d: Draft): void {
  for (const [k, s] of [-1, 1].entries()) {
    const x = 0.03 + k * 0.035;
    const at = (t: number): Vec3 => [x, (t - 0.5) * 1.1, s * (t - 0.5) * 1.75];
    wood(d, 0.2);
    rod(d, at(0), at(0.76), 0.016, 7);
    matt(d, k ? CORAL : FOAM);
    plank(d, at(0.74), at(1), 0.13, 0.018, [1, 0, 0], { bevel: 0.006 });
  }
}

export function lifebuoy(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      const [n, m] = [32, 8];
      matt(d, CREAM);
      d.grid(
        m,
        n,
        true,
        (i, j, p) => {
          const a = ((j % n) / n) * TAU;
          const b = (-(i % m) / m) * TAU;
          const r = 0.26 + Math.cos(b) * 0.058;
          p.set([0.13 + Math.sin(b) * 0.05, Math.sin(a) * r, Math.cos(a) * r, 0.5, 1.5]);
        },
        (_, j) => (j % 8 < 3 ? CORAL : CREAM),
      );
    },
  };
}

/** Bell that rang on the ferry once. */
export function bell(x: number, y: number, z: number): Piece {
  return {
    x,
    y,
    z,
    turn: Math.PI,
    draw(d) {
      wood(d, 0.4);
      slab(d, 0.012, -0.12, 0, 0.012, 0.12, 0.05, 0, { bevel: 0.004 });
      brass(d);
      d.tube(
        [
          [0.02, 0.07, 0],
          [0.12, 0.09, 0],
          [0.13, 0.05, 0],
        ],
        0.01,
        5,
      );
      d.grid(14, 4, true, (i, j, p) => {
        const a = (-(i % 14) / 14) * TAU;
        const [r, h] = (
          [
            [0.075, -0.1],
            [0.062, -0.075],
            [0.048, -0.02],
            [0.034, 0.03],
            [0, 0.045],
          ] as const
        )[j]!;
        p.set([0.13 + Math.cos(a) * r, h, Math.sin(a) * r, i * 0.03, j * 0.03]);
      });
      rope(d);
      d.tube(
        [
          [0.13, -0.09, 0],
          [0.135, -0.2, 0.01],
          [0.13, -0.3, 0],
        ],
        0.008,
        5,
      );
    },
  };
}

/** Somebody has hung this up askew, so the duck behind it can look out. */
export function crookedPicture(x: number, y: number, z: number): Piece {
  return {
    x,
    y,
    z,
    turn: Math.PI,
    draw(d, rng) {
      drawn(d, hanging(0.004, -0.1, 0.05, 0), 'duck', 0.4, [1.0, 0.98, 0.9]);
      posed(d, [0.02, 0.06, 0], [1, 0, 0], [0, Math.cos(0.3), Math.sin(0.3)], (o) =>
        picture(0, 0, 0, 0, 0.44, 0.34).draw(o, rng),
      );
    },
  };
}

export function gluePot(d: Draft, x: number, z: number): void {
  glaze(d, SUN);
  d.grid(10, 3, true, (i, j, p) => {
    const a = (-(i % 10) / 10) * TAU;
    const [r, h] = (
      [
        [0.04, 0],
        [0.045, 0.07],
        [0.038, 0.07],
        [0, 0.05],
      ] as const
    )[j]!;
    p.set([x + Math.cos(a) * r, h, z + Math.sin(a) * r, 0.5 + i * 0.01, 1.5 + j * 0.01]);
  });
  wood(d, 0.6);
  rod(d, [x, 0.03, z], [x + 0.05, 0.17, z + 0.02], 0.006, 5);
}

/** Model of a sailing boat, 1 long. It looks along x. */
export function ship(d: Draft, x: number, y: number, z: number, turn: number, size: number): void {
  const o = d.at(x, y, z, turn);
  const s = size;
  const rim = (t: number): number => 0.13 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.7;
  for (const side of [-1, 1]) {
    matt(o, CORAL);
    o.grid(
      10,
      3,
      false,
      (i, j, p) => {
        const t = side > 0 ? 1 - i / 10 : i / 10;
        const h = j / 3;
        const w = rim(t) * h ** 0.55;
        p.set([
          (t - 0.5) * s,
          (0.02 + 0.14 * h + 0.035 * h * (2 * t - 1) ** 2) * s,
          side * w * s,
          0.5,
          1.5,
        ]);
      },
      (_, j) => (j < 2 ? CORAL : FOAM),
    );
  }
  o.use('beam', [0.95, 0.76, 0.54], 0.1, 0.4);
  face(
    o,
    Array.from({ length: 20 }, (_, k): Vec3 => {
      const back = k >= 10;
      const t = back ? 1 - (k - 10) / 9 : k / 9;
      return [(t - 0.5) * s, 0.15 * s, (back ? -1 : 1) * rim(t) * 0.94 * s];
    }),
    0,
    1,
    0,
  );
  wood(o, 0.5);
  rod(o, [0.08 * s, 0.14 * s, 0], [0.06 * s, 0.98 * s, 0], 0.009 * s + 0.001, 5);
  rod(o, [0.075 * s, 0.24 * s, 0], [-0.42 * s, 0.26 * s, 0.02 * s], 0.007 * s + 0.001, 4);
  matt(o, [0.94, 0.9, 0.78]);
  for (const [a, b, c] of [
    [
      [0.05, 0.28, 0.004],
      [-0.4, 0.29, 0.024],
      [0.045, 0.93, 0.004],
    ],
    [
      [0.46, 0.2, 0],
      [0.11, 0.24, 0.03],
      [0.075, 0.86, 0],
    ],
  ] as const)
    for (const way of [1, -1])
      face(
        o,
        [a, b, c].map(([p, q, r]): Vec3 => [p * s, q * s, r * s + way * 0.0006]),
        0,
        0,
        way,
      );
}

/** Rug with waves, knotted from old ropes and rags. */
export function knottedRug(x: number, z: number, hx: number, hz: number): Piece {
  return {
    x,
    z,
    draw(d) {
      cloth(d, NAVY);
      slab(d, 0, 0, 0, hx, 0.009, hz, 0, { bevel: 0.003 });
      const waves = 5;
      for (let k = 0; k < waves; k++) {
        cloth(d, [SKY, FOAM, TEAL][k % 3] as Vec3);
        const w = ((k + 0.5) / waves - 0.5) * hz * 1.8;
        const n = 28;
        d.grid(n, 1, false, (i, j, p) => {
          const a = (i / n - 0.5) * 2 * (hx - 0.08);
          p.set([
            a,
            0.0105 + k * 0.0002,
            w + Math.sin(a * 5 + k) * 0.05 + (j ? -0.045 : 0.045),
            a,
            j * 0.1,
          ]);
        });
      }
      d.use('plaster', LINEN, 0.1, 0.4);
      for (const s of [-1, 1])
        for (let k = 0; k < 18; k++)
          rod(
            d,
            [s * hx, 0.004, ((k + 0.5) / 18 - 0.5) * hz * 2],
            [s * (hx + 0.07), 0.004, ((k + 0.5) / 18 - 0.5) * hz * 2 + 0.01],
            0.004,
            3,
          );
    },
  };
}

/** A whole rowing boat on two cradles, full of cushions. The best seat of the house, and it never leaks. */
export function boatSeat(x: number, z: number, turn: number): Piece {
  const [half, beam] = [1.42, 0.52];
  const wide = (s: number): number => beam * (s > 0 ? (1 - s ** 2.3) ** 0.75 : 1 - 0.32 * s * s);
  const rim = (s: number): number => 0.62 + 0.13 * Math.abs(s) ** 2.6;
  const keel = (s: number): number => 0.16 + (s > 0 ? 0.2 * s ** 5 : 0.05 * s * s);
  const at = (s: number, q: number, thick = 0): Vec3 => {
    const w = Math.max(0, wide(s) - thick);
    const c = Math.abs(q);
    return [
      s * (half - thick),
      keel(s) + thick + (rim(s) - keel(s) - thick) * c ** 2.2,
      Math.sign(q) * w * c ** 0.72,
    ];
  };
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 1.1, hz: beam - 0.04, top: 0.46, walkable: true },
    more: [{ x: 1.2, z: 0, hx: 0.12, hz: 0.2, top: 0.9 }],
    glow: { x: 1.0, y: 1.35, power: 1.5 },
    draw(d) {
      const [n, m] = [20, 10];
      for (const inner of [false, true]) {
        const band = (j: number): Vec3 => {
          const c = Math.abs((j / m) * 2 - 1);
          if (inner) return [0.72, 0.6, 0.42];
          return c > 0.85 ? CORAL : c > 0.5 ? FOAM : TEAL;
        };
        matt(d, FOAM);
        d.grid(
          m,
          n,
          false,
          (i, j, p) => {
            const q = ((inner ? i : m - i) / m) * 2 - 1;
            p.set(at((j / n) * 2 - 1, q, inner ? 0.016 : 0));
          },
          (i) => band(i),
        );
      }
      // Flat stern
      matt(d, FOAM);
      const stern = Array.from({ length: 11 }, (_, k) => at(-1, (k / 10) * 2 - 1));
      face(d, stern, -1, 0, 0);
      face(
        d,
        stern.map(([a, y, b]): Vec3 => [a + 0.02, y, b]),
        1,
        0,
        0,
      );
      wood(d, 0.3);
      for (const s of [-1, 1])
        d.tube(
          Array.from({ length: 13 }, (_, k) => at((k / 12) * 2 - 1, s)),
          0.022,
          6,
        );
      rod(d, at(-1, -1), at(-1, 1), 0.02, 6);
      for (const a of [-0.75, 0.62]) {
        slab(d, a, 0, 0, 0.035, 0.09, 0.5, 0, { bevel: 0.006 });
        for (const s of [-1, 1])
          plank(d, [a, 0.05, s * 0.44], [a, 0.36, s * 0.3], 0.035, 0.03, [1, 0, 0], flat);
      }
      // Mattress, cushions and a blanket
      cloth(d, [0.86, 0.8, 0.66], true);
      slab(d, -0.18, 0.3, 0, 1.02, 0.44, 0.41, 0, { bevel: 0.03 });
      leaningCushion(d, -1.02, 0.44, 0.2, 0.2, CORAL, { lean: 0.5, turn: 0.2 });
      leaningCushion(d, -1.05, 0.44, -0.2, 0.19, SUN, { lean: 0.45, turn: -0.15, striped: true });
      leaningCushion(d, -0.84, 0.44, 0.02, 0.17, TEAL, { lean: 0.6, tilt: 0.5 });
      cloth(d, NAVY, true);
      d.sheet(
        6,
        5,
        0.014,
        (i, j, p) => {
          const [u, v] = [0.22 + (j / 5) * 0.56 + 0.02 * Math.sin(i * 2), (i / 6) * 2 - 1];
          const over = Math.max(0, Math.abs(v) - 0.62) / 0.38;
          p.set([
            u,
            0.462 +
              0.2 * Math.min(1, over * 1.6) -
              Math.max(0, over - 0.75) * 0.3 +
              0.008 * Math.sin(u * 14 + v * 5),
            v * 0.56,
          ]);
          p[3] = u;
          p[4] = v * 0.5;
        },
        () => cloth(d, NAVY, true),
        () => cloth(d, shade(NAVY, 0.8), true),
      );
      // Lantern on a pole at the bow
      wood(d, 0.4);
      rod(d, [1.12, 0.34, 0], [1.12, 1.62, 0], 0.017, 7);
      brass(d);
      d.tube(
        [
          [1.12, 1.6, 0],
          [1.02, 1.66, 0],
          [0.98, 1.6, 0],
        ],
        0.008,
        5,
      );
      for (const y of [1.3, 1.52])
        slab(d, 0.98, y, 0, 0.055, y + 0.016, 0.055, 0, { bevel: 0.004 });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          rod(
            d,
            [0.98 + a * 0.046, 1.31, b * 0.046],
            [0.98 + a * 0.046, 1.52, b * 0.046],
            0.005,
            4,
          );
      rod(d, [0.98, 1.536, 0], [0.98, 1.6, 0], 0.006, 5);
      d.use('emissive', [1, 0.78, 0.46], 0, 0.4);
      orb(d, 0.98, 1.4, 0, 0.032, { sides: 8, rows: 6, tall: 1.4 });
    },
  };
}
