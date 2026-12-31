import type { Random } from '../../random.ts';
import { fine, orb, rod, slab } from '../../street/craft.ts';
import { blooms } from '../../street/goods.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { curve, lathe } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { bowl, preserve } from './bakery-things.ts';
import { foldedPile } from './home-cloth.ts';
import {
  CORAL,
  CREAM,
  cloth,
  flat,
  glaze,
  jug,
  LINEN,
  matt,
  mix,
  onWallRound,
  panel,
  plate,
  shade,
  SILVER,
  SUN,
  turned,
} from './home-things.ts';
import { casserole } from './home-food.ts';
import { jarAt, mug } from './workshop-things.ts';

/** The kitchen of a home: cupboards in a row, a shelf above them, and a dresser for the good cups. */

/** Height and depth of the worktop. */
export const TOP = 0.91;
const DEEP = 0.62;

export type Unit = 'door' | 'drawers' | 'oven' | 'sink' | 'curtain' | 'open';

export interface KitchenLook {
  front: Vec3;
  /** Every second front may have another colour. */
  other?: Vec3;
  top: Vec3 | 'wood';
  curtain?: Vec3;
  oven?: Vec3;
}

const front = (d: Draft, b: number, y0: number, y1: number, half: number, tint: Vec3): void => {
  matt(d, tint);
  slab(d, DEEP - 0.045, y0, b, 0.012, y1, half, 0, { bevel: 0.004 });
  if (y1 - y0 > 0.3)
    slab(d, DEEP - 0.033, y0 + 0.07, b, 0.006, y1 - 0.07, half - 0.07, 0, { bevel: 0.005 });
};

const knob = (d: Draft, y: number, b: number): void => {
  brass(d);
  orb(d, DEEP - 0.016, y, b, 0.015, { sides: 7, rows: 4 });
};

function oven(d: Draft, b: number, half: number, tint: Vec3): void {
  glaze(d, tint);
  slab(d, DEEP - 0.05, 0.08, b, 0.03, TOP - 0.05, half - 0.005, 0, { bevel: 0.012, shift: 0.13 });
  const x = DEEP - 0.018;
  d.use('emissive', [1, 0.5, 0.2], 0, 0.1);
  panel(d, x, 0.3, 0.55, b + half - 0.1, b - half + 0.1);
  brass(d);
  rod(d, [x + 0.045, 0.64, b - half + 0.07], [x + 0.045, 0.64, b + half - 0.07], 0.01, 7);
  for (const s of [-1, 1])
    rod(d, [x, 0.64, b + s * (half - 0.09)], [x + 0.045, 0.64, b + s * (half - 0.09)], 0.007, 5);
  for (let k = 0; k < 4; k++)
    orb(d, x + 0.008, 0.76, b + (k - 1.5) * 0.09, 0.02, { sides: 8, rows: 4 });
  // Plates of the hob
  for (const [a, s] of [
    [0.19, -1],
    [0.19, 1],
    [0.44, -1],
    [0.44, 1],
  ] as const) {
    glaze(d, [0.06, 0.06, 0.065]);
    turned(
      d,
      a,
      TOP,
      b + s * half * 0.46,
      [
        [0.092, 0],
        [0.09, 0.007],
        [0, 0.008],
      ],
      14,
    );
  }
  // A towel dries on the rail.
  cloth(d, LINEN, true);
  const w = b + half * 0.35;
  panel(d, x + 0.058, 0.36, 0.652, w + 0.08, w - 0.08);
  d.quad(
    [x + 0.036, 0.45, w - 0.08],
    [x + 0.036, 0.45, w + 0.08],
    [x + 0.036, 0.652, w + 0.08],
    [x + 0.036, 0.652, w - 0.08],
  );
  d.quad(
    [x + 0.036, 0.652, w - 0.08],
    [x + 0.036, 0.652, w + 0.08],
    [x + 0.058, 0.652, w + 0.08],
    [x + 0.058, 0.652, w - 0.08],
  );
}

/** Deep sink of white clay with a tap of brass. */
function sink(d: Draft, b: number, half: number, tint: Vec3): void {
  front(d, b, 0.09, 0.62, half - 0.004, tint);
  knob(d, 0.55, b + half - 0.06);
  matt(d, [0.92, 0.9, 0.84]);
  const [low, high] = [0.64, TOP + 0.008];
  const [x0, x1] = [0.1, DEEP + 0.012];
  const rim = 0.035;
  slab(d, x1 - rim / 2, low, b, rim / 2, high, half, 0, { bevel: 0.01 });
  slab(d, x0 + rim / 2, low, b, rim / 2, high, half, 0, { bevel: 0.006 });
  for (const s of [-1, 1])
    slab(
      d,
      (x0 + x1) / 2,
      low,
      b + s * (half - rim / 2),
      (x1 - x0) / 2 - rim + 0.004,
      high,
      rim / 2,
      0,
      { bevel: 0.006 },
    );
  matt(d, [0.7, 0.69, 0.65]);
  d.quad(
    [x0, low + 0.05, b - half],
    [x0, low + 0.05, b + half],
    [x1 - 0.01, low + 0.05, b + half],
    [x1 - 0.01, low + 0.05, b - half],
  );
  // Dishes that wait for somebody
  bowl(d, 0.3, low + 0.05, b - 0.06, 0.09, SUN);
  plate(d, 0.42, low + 0.06, b + 0.08, 0.11, CREAM);
  mug(d, 0.24, low + 0.05, b + 0.12, CORAL);
  brass(d);
  d.tube(
    curve(
      [
        [0.06, TOP, b],
        [0.06, TOP + 0.24, b],
        [0.13, TOP + 0.31, b],
        [0.22, TOP + 0.27, b],
        [0.235, TOP + 0.18, b],
      ],
      9,
    ),
    0.012,
    7,
  );
  for (const s of [-1, 1]) {
    rod(d, [0.06, TOP, b + s * 0.1], [0.06, TOP + 0.06, b + s * 0.1], 0.011, 6);
    rod(
      d,
      [0.06, TOP + 0.065, b + s * 0.1 - 0.03],
      [0.06, TOP + 0.065, b + s * 0.1 + 0.03],
      0.008,
      5,
    );
  }
}

/** Cupboards in a row. Their back stands at x = 0, and `units` run from z = half to -half. */
export function kitchenRow(
  x: number,
  z: number,
  turn: number,
  units: readonly Unit[],
  look: KitchenLook,
  things?: (d: Draft, rng: Random) => void,
  wide = 0.62,
): Piece {
  const half = (units.length * wide) / 2;
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: DEEP / 2 + 0.01, z: 0, hx: DEEP / 2, hz: half, top: TOP }],
    draw(d, rng) {
      const h = wide / 2;
      const { other = look.front } = look;
      matt(d, [0.12, 0.1, 0.09]);
      panel(d, DEEP - 0.09, 0, 0.09, half, -half);
      panel(d, DEEP - 0.058, 0.07, TOP - 0.04, half, -half);
      matt(d, look.front);
      for (const s of [-1, 1])
        slab(
          d,
          DEEP / 2 - 0.02,
          0.0,
          s * (half - 0.009),
          DEEP / 2 - 0.02,
          TOP - 0.04,
          0.009,
          0,
          flat,
        );
      const top = (from: number, to: number): void => {
        if (look.top === 'wood') wood(d, 0.15);
        else matt(d, look.top);
        slab(
          d,
          DEEP / 2 + 0.005,
          TOP - 0.04,
          (from + to) / 2,
          DEEP / 2 + 0.005,
          TOP,
          Math.abs(from - to) / 2,
          0,
          { bevel: 0.008 },
        );
      };
      let start = half + 0.012;
      units.forEach((unit, k) => {
        const b = half - h - k * wide;
        const tint = k % 2 ? other : look.front;
        const w = h - 0.004;
        if (unit === 'door') {
          front(d, b, 0.09, TOP - 0.05, w, tint);
          knob(d, 0.72, b - w + 0.05);
        } else if (unit === 'drawers')
          for (const [y0, y1] of [
            [0.09, 0.355],
            [0.363, 0.63],
            [0.638, TOP - 0.05],
          ] as const) {
            front(d, b, y0, y1, w, tint);
            knob(d, (y0 + y1) / 2 + 0.02, b);
          }
        else if (unit === 'oven') oven(d, b, h, look.oven ?? CREAM);
        else if (unit === 'sink') {
          if (start - (b + h) > 0.02) top(start, b + h);
          start = b - h;
          sink(d, b, h, tint);
        } else if (unit === 'curtain') hangingCloth(d, b, h, look.curtain ?? CORAL);
        else openShelf(d, rng, b, h);
      });
      if (start + half > 0.02) top(start, -half - 0.012);
      fine(d, () => things?.(d.at(0, TOP, 0, 0), rng));
    },
  };
}

/** Cloth on a wire instead of a door. */
function hangingCloth(d: Draft, b: number, half: number, tint: Vec3): void {
  const folds = 6;
  cloth(d, tint, true);
  d.grid(folds * 4, 1, false, (i, j, p) => {
    const t = i / (folds * 4);
    p[0] = DEEP - 0.05 + Math.sin(t * folds * 6.283) * (j ? 0.01 : 0.016);
    p[1] = j ? TOP - 0.07 : 0.1;
    p[2] = b + (1 - t * 2) * (half - 0.01);
    p[3] = t * folds * 0.13;
    p[4] = p[1]!;
  });
  brass(d);
  rod(
    d,
    [DEEP - 0.045, TOP - 0.075, b - half + 0.01],
    [DEEP - 0.045, TOP - 0.075, b + half - 0.01],
    0.006,
    5,
  );
}

function openShelf(d: Draft, rng: Random, b: number, half: number): void {
  wood(d, 0.55);
  for (const s of [-1, 1])
    slab(d, DEEP / 2, 0.07, b + s * (half - 0.011), DEEP / 2 - 0.05, TOP - 0.04, 0.011, 0, flat);
  slab(d, DEEP / 2, 0.07, b, DEEP / 2 - 0.045, 0.09, half - 0.02, 0, flat);
  slab(d, DEEP / 2, 0.46, b, DEEP / 2 - 0.045, 0.48, half - 0.02, 0, flat);
  casserole(d, 0.4, 0.09, b + 0.04, 0.15, 0.17, rng.pick(ACCENTS));
  casserole(d, 0.42, 0.48, b + 0.13, 0.1, 0.11, rng.pick(ACCENTS));
  for (let k = 0; k < 4; k++)
    bowl(d, 0.42, 0.48 + k * 0.026, b - 0.13, 0.1, k % 2 ? CREAM : rng.pick(ACCENTS));
}

/** Dishes that dry in a rack of wood. It stands along z. */
export function dishRack(d: Draft, rng: Random, x: number, y: number, z: number): void {
  wood(d, 0.6);
  for (const a of [-0.1, 0.1]) {
    rod(d, [x + a, y + 0.02, z - 0.2], [x + a, y + 0.02, z + 0.2], 0.008, 5);
    rod(d, [x + a, y + 0.13, z - 0.2], [x + a, y + 0.13, z + 0.2], 0.006, 5);
  }
  for (let k = 0; k <= 6; k++)
    for (const a of [-0.1, 0.1])
      rod(d, [x + a, y, z + (k - 3) * 0.065], [x + a, y + 0.135, z + (k - 3) * 0.065], 0.004, 4);
  for (let k = 0; k < 5; k++) {
    glaze(d, k % 2 ? CREAM : rng.pick(ACCENTS));
    const b = z + (k - 2.4) * 0.065;
    d.grid(12, 2, true, (i, j, p) => {
      const a = (-(i % 12) / 12) * Math.PI * 2;
      const q = [0.1, 0.07, 0][j]!;
      p.set([
        x + Math.cos(a) * q,
        y + 0.115 + Math.sin(a) * q,
        b + [0.012, 0, 0][j]!,
        0.5 + i * 0.01,
        1.5 + j * 0.02,
      ]);
    });
    d.grid(12, 1, true, (i, j, p) => {
      const a = ((i % 12) / 12) * Math.PI * 2;
      const q = [0.1, 0][j]!;
      p.set([
        x + Math.cos(a) * q,
        y + 0.115 + Math.sin(a) * q,
        b + [0.011, -0.002][j]!,
        0.5 + i * 0.01,
        1.5 + j * 0.02,
      ]);
    });
  }
}

/** Board on two brackets. `fill` draws what stands on it, along z. */
export function wallShelf(
  x: number,
  y: number,
  z: number,
  turn: number,
  half: number,
  deep: number,
  fill: (d: Draft, rng: Random) => void,
  /** Hooks below its edge, for example for cups. */
  hooks?: (d: Draft, b: number, k: number, rng: Random) => void,
  step = 0.13,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.25);
      slab(d, deep / 2, -0.028, 0, deep / 2, 0, half, 0, { bevel: 0.006 });
      for (const b of half > 0.5 ? [-half + 0.14, half - 0.14] : [-half * 0.6, half * 0.6]) {
        slab(d, 0.012, -0.2, b, 0.012, -0.028, 0.014, 0, flat);
        d.tube(
          [
            [0.02, -0.18, b],
            [deep * 0.45, -0.1, b],
            [deep * 0.82, -0.03, b],
          ],
          0.01,
          5,
        );
      }
      fine(d, () => {
        fill(d, rng);
        if (!hooks) return;
        const count = Math.floor((half * 2 - 0.4) / step);
        for (let k = 0; k <= count; k++) {
          const b = (k - count / 2) * step;
          brass(d);
          d.tube(
            [
              [deep * 0.6, -0.028, b],
              [deep * 0.6, -0.05, b],
              [deep * 0.6 + 0.012, -0.058, b],
              [deep * 0.6 + 0.022, -0.046, b],
            ],
            0.0028,
            4,
          );
          hooks(d.at(deep * 0.6 + 0.012, -0.055, b, 0), b, k, rng);
        }
      });
    },
  };
}

/** Cup that hangs from its handle, seen from the side. */
export function hangingCup(d: Draft, tint: Vec3, band?: Vec3): void {
  glaze(d, tint);
  const rows = [
    [0.03, 0],
    [0.039, 0.012],
    [0.041, 0.05],
    [0.041, 0.085],
    [0.035, 0.083],
    [0, 0.03],
  ] as const;
  // The cup lies on its side below the hook: its mouth looks along z.
  d.grid(
    10,
    rows.length - 1,
    true,
    (i, j, p) => {
      const a = (-(i % 10) / 10) * Math.PI * 2;
      const [r, h] = rows[j]!;
      p.set([Math.sin(a) * r, -0.064 + Math.cos(a) * r, h - 0.042, 0.5 + i * 0.01, 1.5 + j * 0.02]);
    },
    (_, j) => (band && j === 2 ? band : tint),
  );
  d.tube(
    [
      [0, -0.024, -0.026],
      [0, 0, -0.018],
      [0, 0.002, 0.012],
      [0, -0.022, 0.024],
    ],
    0.005,
    4,
  );
}

/** What stands on the shelf of a kitchen: jars, bowls, plates and a plant. */
export function larder(half: number, contents: readonly Vec3[]): (d: Draft, rng: Random) => void {
  return (d, rng) => {
    let b = -half + 0.09;
    while (b < half - 0.09) {
      const kind = rng.int(0, 5);
      if (kind < 2) {
        jarAt(d, 0.12, 0, b, rng.pick(contents), 0.045, rng.range(0.13, 0.19));
        b += 0.115;
      } else if (kind === 2) {
        preserve(d, rng, 0.12, 0, b, contents);
        b += 0.13;
      } else if (kind === 3) {
        const tint = rng.pick(ACCENTS);
        for (let k = 0; k < 3; k++) bowl(d, 0.13, k * 0.03, b + 0.04, 0.09, k % 2 ? CREAM : tint);
        b += 0.22;
      } else if (kind === 4) {
        const tint = rng.pick([CREAM, ...ACCENTS]);
        for (let k = 0; k < 6; k++)
          plate(d, 0.13, k * 0.012, b + 0.05, 0.095, k % 3 ? CREAM : tint, 10);
        b += 0.23;
      } else {
        jug(d, 0.13, 0, b + 0.02, rng.range(-1, 1), rng.pick(ACCENTS), 0.8);
        b += 0.18;
      }
    }
  };
}

/** Rail on a wall with pans, ladles and sieves on hooks. */
export function utensils(
  x: number,
  y: number,
  z: number,
  turn: number,
  half: number,
  tint: Vec3,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      brass(d);
      rod(d, [0.05, 0, -half], [0.05, 0, half], 0.008, 6);
      for (const b of [-half + 0.06, half - 0.06]) rod(d, [0, 0, b], [0.05, 0, b], 0.006, 5);
      const count = Math.max(3, Math.round((half * 2) / 0.16));
      for (let k = 0; k < count; k++) {
        const b = ((k + 0.5) / count - 0.5) * (half * 2 - 0.12);
        brass(d);
        d.tube(
          [
            [0.05, 0.012, b],
            [0.062, 0, b],
            [0.05, -0.03, b],
          ],
          0.003,
          4,
        );
        if (k % 4 === 1) {
          // Pan with its bottom to the room
          const r = rng.range(0.085, 0.11);
          glaze(d, k % 8 === 1 ? tint : [0.62, 0.34, 0.2]);
          onWallRound(
            d,
            0.015,
            -0.2 - r,
            b,
            [
              [r, 0],
              [r * 0.86, 0.045],
              [0, 0.047],
            ],
            14,
          );
          matt(d, [0.3, 0.2, 0.13]);
          rod(d, [0.05, -0.03, b], [0.045, -0.2, b], 0.009, 5);
        } else {
          const long = rng.range(0.2, 0.26);
          if (k % 4 === 2) wood(d, 0.4);
          else glaze(d, SILVER);
          rod(d, [0.05, -0.028, b], [0.045, -long, b], 0.005, 5);
          if (k % 4 === 0) orb(d, 0.052, -long - 0.02, b, 0.032, { tall: 0.8, sides: 8, rows: 4 });
          else if (k % 4 === 2)
            slab(d, 0.045, -long - 0.075, b, 0.004, -long + 0.005, 0.022, 0, { bevel: 0.002 });
          else
            for (let q = 0; q < 3; q++) {
              const w = 0.026 * (q / 2) + 0.004;
              d.tube(
                [
                  [0.045, -long, b],
                  [0.045, -long - 0.05, b + w],
                  [0.045, -long - 0.1, b],
                  [0.045, -long - 0.05, b - w],
                  [0.045, -long, b],
                ],
                0.0018,
                3,
              );
            }
        }
      }
    },
  };
}

/** Cupboard with doors below and open boards above, for the cups and plates that people love. */
export function dresser(
  x: number,
  z: number,
  turn: number,
  half: number,
  tint: Vec3,
  inner: Vec3,
  cups: readonly Vec3[],
): Piece {
  const [deep, waist, tall] = [0.44, 0.86, 2.06];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d, rng) {
      matt(d, tint);
      for (const s of [-1, 1]) {
        slab(d, deep / 2, 0, s * (half - 0.015), deep / 2 - 0.02, waist, 0.015, 0, flat);
        slab(d, 0.13, waist, s * (half - 0.015), 0.13, tall, 0.015, 0, flat);
      }
      slab(d, 0.14, tall - 0.01, 0, 0.16, tall + 0.03, half + 0.02, 0, { bevel: 0.012 });
      matt(d, inner);
      panel(d, 0.012, waist, tall, half - 0.03, -half + 0.03);
      const doors = Math.max(2, Math.round(half / 0.24));
      const w = (half - 0.02) / doors;
      for (let k = 0; k < doors; k++) {
        const b = half - 0.02 - (k * 2 + 1) * w;
        matt(d, tint);
        slab(d, deep - 0.03, 0.08, b, 0.012, waist - 0.05, w - 0.004, 0, { bevel: 0.004 });
        matt(d, mix(tint, inner, 0.6));
        slab(d, deep - 0.019, 0.15, b, 0.005, waist - 0.12, w - 0.06, 0, { bevel: 0.004 });
        brass(d);
        orb(d, deep - 0.006, 0.55, b + (k % 2 ? 1 : -1) * (w - 0.035), 0.013, {
          sides: 7,
          rows: 4,
        });
      }
      wood(d, 0.3);
      slab(d, deep / 2, waist - 0.03, 0, deep / 2 + 0.015, waist, half + 0.015, 0, {
        bevel: 0.008,
      });
      const boards = [1.27, 1.66];
      for (const y of boards) slab(d, 0.125, y - 0.022, 0, 0.115, y, half - 0.03, 0, flat);
      fine(d, () => {
        for (const [row, y] of boards.entries()) {
          // Plates lean at the back.
          const count = Math.floor((half * 2 - 0.1) / 0.25);
          for (let k = 0; k < count; k++) {
            const b = ((k + 0.5) / count - 0.5) * (half * 2 - 0.1);
            const r = 0.108;
            const hue = cups[(k + row * 2) % cups.length]!;
            glaze(d, k % 2 ? mix(hue, CREAM, 0.75) : hue);
            onWallRound(
              d,
              0.04,
              y + r,
              b,
              [
                [r, 0],
                [r * 0.95, 0.012],
                [r * 0.62, 0.004],
                [0, 0.003],
              ],
              14,
            );
            glaze(d, k % 2 ? hue : CREAM);
            onWallRound(
              d,
              0.046,
              y + r,
              b,
              [
                [r * 0.42, 0],
                [r * 0.34, 0.001],
              ],
              12,
            );
          }
          for (let b = -half + 0.12; b < half - 0.08; b += 0.135) {
            if (rng.chance(0.25)) continue;
            mug(d, 0.18, y, b + rng.range(-0.015, 0.015), rng.pick(cups));
          }
        }
        jug(d, 0.2, waist, -half + 0.2, 0.6, rng.pick(cups), 1.15);
        foldedPile(
          d,
          0.22,
          waist,
          half - 0.24,
          [0.12, 0.15],
          [LINEN, rng.pick(cups), CREAM, rng.pick(cups)],
          0.03,
        );
        turned(
          d,
          0.22,
          waist,
          0.02,
          [
            [0.05, 0],
            [0.075, 0.08],
            [0.05, 0.16],
            [0.055, 0.18],
            [0.04, 0.17],
          ],
          12,
        );
        blooms(d, rng, [0.22, waist + 0.16, 0.02], 0.12, 0.22, rng.pick(cups), 7);
      });
    },
  };
}

/** Enamelled cold box with round shoulders. Its door carries what `notes` draws at its front. */
export function coldBox(
  x: number,
  z: number,
  turn: number,
  tint: Vec3,
  notes?: (d: Draft, rng: Random) => void,
): Piece {
  const [hx, hz, tall] = [0.32, 0.33, 1.56];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: hx + 0.01, z: 0, hx, hz, top: tall }],
    draw(d, rng) {
      const o = d.at(hx + 0.01, 0, 0, 0);
      matt(o, shade(tint, 0.35));
      slab(o, -0.02, 0, 0, hx - 0.05, 0.08, hz - 0.03, 0, flat);
      matt(o, tint);
      slab(o, -0.03, 0.07, 0, hx - 0.03, tall, hz, 0, { bevel: 0.07 });
      for (const [y0, y1] of [
        [0.1, 1.04],
        [1.06, tall - 0.04],
      ] as const)
        slab(o, hx - 0.04, y0, 0, 0.035, y1, hz - 0.012, 0, { bevel: 0.026 });
      glaze(o, SILVER);
      for (const [y0, y1] of [
        [0.8, 0.98],
        [1.1, 1.22],
      ] as const)
        o.tube(
          [
            [hx - 0.006, y0, hz - 0.06],
            [hx + 0.03, y0 + 0.02, hz - 0.06],
            [hx + 0.03, y1 - 0.02, hz - 0.06],
            [hx - 0.006, y1, hz - 0.06],
          ],
          0.009,
          5,
        );
      if (notes) fine(d, () => notes(o.at(hx - 0.004, 0, 0, 0), rng));
    },
  };
}

/** Round lamp of paper around a bulb, on a cord from the ceiling. */
export function paperLamp(
  height: number,
  x: number,
  z: number,
  low: number,
  r: number,
  tint: Vec3 = [1, 0.84, 0.62],
  power = 2.2,
): Piece {
  const ribs = 9;
  return {
    x,
    z,
    glow: { y: low - 0.15, power },
    draw(d) {
      matt(d, [0.12, 0.11, 0.1]);
      d.tube(
        [
          [0, low + r * 1.7, 0],
          [0, height, 0],
        ],
        0.004,
        4,
      );
      d.use('emissive', tint, 0, 0.1);
      lathe(
        d,
        0,
        0,
        Array.from({ length: ribs * 2 + 1 }, (_, k) => {
          const a = (k / (ribs * 2) - 0.5) * Math.PI * 0.94;
          return [
            Math.cos(a) * r * (k % 2 ? 1 : 0.965),
            low + r * 0.88 + Math.sin(a) * r * 0.88,
          ] as const;
        }),
        18,
        { plain: true },
      );
      glow(d);
      orb(d, 0, low + 0.03, 0, 0.03, { sides: 6, rows: 4 });
    },
  };
}
