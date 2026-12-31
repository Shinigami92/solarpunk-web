import type { Random } from '../../random.ts';
import { orb, rod, rubber, slab } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { curve } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { foldedPile } from './home-cloth.ts';
import { tableLamp } from './home-seats.ts';
import { CREAM, cloth, flat, glaze, matt, mix, shade, turned } from './home-things.ts';
import { clock, fan, radio, toaster } from './workshop-goods.ts';
import { teapot } from './workshop-machines.ts';
import { dye } from './swap-clothes.ts';
import { hat } from './swap-fitting.ts';

/** Everything that can be swapped at the market, except clothes. */

/** Navy blue wood of this shop. */
export const navy = (d: Draft, by = 1): void =>
  void d.use('beam', [0.2 * by, 0.31 * by, 0.54 * by], 0.1, 0.3);

/** Floor like a board for draughts. The other half of the squares is the floor itself. */
export function chequers(x0: number, x1: number, z0: number, z1: number): Piece {
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d) {
      const size = 0.62;
      const [nx, nz] = [Math.ceil((x1 - x0) / size), Math.ceil((z1 - z0) / size)];
      for (let i = 0; i < nx; i++)
        for (let k = i % 2; k < nz; k += 2) {
          const [a, b] = [x0 + i * size, z0 + k * size];
          const [c, e] = [Math.min(x1, a + size), Math.min(z1, b + size)];
          d.use('plaster', [0.17, 0.25, 0.4], 0.2, ((i * 7 + k * 3) % 10) / 10);
          d.quad([a, 0.005, b], [a, 0.005, e], [c, 0.005, e], [c, 0.005, b]);
        }
    },
  };
}

type Thing =
  | 'box'
  | 'books'
  | 'teapot'
  | 'ball'
  | 'lamp'
  | 'plates'
  | 'cloth'
  | 'clock'
  | 'radio'
  | 'toaster'
  | 'fan'
  | 'vase'
  | 'tin'
  | 'hat'
  | 'watering'
  | 'case'
  | 'car';

/** Half the width of each thing along the shelf. */
export const WIDE: Record<Thing, number> = {
  box: 0.12,
  books: 0.14,
  teapot: 0.13,
  ball: 0.1,
  lamp: 0.13,
  plates: 0.12,
  cloth: 0.15,
  clock: 0.08,
  radio: 0.2,
  toaster: 0.16,
  fan: 0.18,
  vase: 0.09,
  tin: 0.08,
  hat: 0.15,
  watering: 0.15,
  case: 0.2,
  car: 0.13,
};

const EVERY = Object.keys(WIDE) as Thing[];

/** One thing in a colour. It stands at the origin and looks along x. */
export function thing(d: Draft, rng: Random, what: Thing, tint: Vec3): void {
  const other = shade(tint, rng.range(0.6, 0.8));
  const pale = mix(tint, CREAM, 0.55);
  switch (what) {
    case 'box':
      matt(d, tint);
      slab(d, 0, 0, 0, 0.12, 0.13, 0.11, 0, { bevel: 0.006 });
      matt(d, pale);
      slab(d, 0, 0.11, 0, 0.124, 0.15, 0.114, 0, { bevel: 0.006 });
      break;
    case 'books':
      for (let k = 0, b = -0.13; k < 6; k++) {
        const thick = rng.range(0.028, 0.05);
        const tall = rng.range(0.19, 0.29);
        matt(d, mix(k % 2 ? tint : other, CREAM, k % 3 === 2 ? 0.3 : 0));
        slab(d, 0.02, 0, b + thick / 2, 0.08, tall, thick / 2 - 0.001, 0, flat);
        b += thick;
      }
      break;
    case 'teapot':
      teapot(d.at(0, 0, 0, 1.2), 0, 0, 0, tint, 1.15);
      break;
    case 'ball':
      glaze(d, tint);
      orb(d, 0, 0.1, 0, 0.1, { sides: 10, rows: 6 });
      glaze(d, pale);
      turned(
        d,
        0,
        0.1,
        0,
        [
          [0.1005, -0.014],
          [0.1015, 0],
          [0.1005, 0.014],
        ],
        14,
      );
      break;
    case 'lamp':
      tableLamp(d, 0, 0, 0, other, tint, 0.85);
      break;
    case 'plates':
      for (let k = 0; k < 3; k++) {
        glaze(d, k % 2 ? pale : tint);
        turned(
          d,
          0,
          k * 0.02,
          0,
          [
            [0.06, 0],
            [0.12, 0.022],
            [0.118, 0.026],
            [0.06, 0.012],
          ],
          12,
        );
      }
      glaze(d, tint);
      turned(
        d,
        0,
        0.1,
        0,
        [
          [0.04, 0],
          [0.085, 0.05],
          [0.08, 0.05],
          [0.03, 0.01],
        ],
        12,
      );
      break;
    case 'cloth':
      foldedPile(d, 0, 0, 0, [0.12, 0.145], [tint, other, pale, tint], 0.046);
      break;
    case 'clock':
      clock(d, 0, 0, 0, 0, tint);
      break;
    case 'radio':
      radio(d, 0, 0, 0, 0, tint);
      break;
    case 'toaster':
      toaster(d, 0, 0, 0, 0, tint);
      break;
    case 'fan':
      fan(d, 0, 0, 0, 0, tint);
      break;
    case 'vase':
      glaze(d, tint);
      turned(
        d,
        0,
        0,
        0,
        [
          [0.045, 0],
          [0.085, 0.09],
          [0.07, 0.19],
          [0.032, 0.25],
          [0.045, 0.3],
          [0.03, 0.29],
        ],
        12,
      );
      break;
    case 'tin':
      for (const [k, y] of [0, 0.135].entries()) {
        glaze(d, k ? pale : tint);
        turned(
          d,
          0,
          y,
          0,
          [
            [0.072, 0],
            [0.072, 0.11],
            [0.076, 0.112],
            [0.076, 0.13],
            [0, 0.133],
          ],
          12,
        );
      }
      break;
    case 'hat':
      hat(d, rng.pick(['bowler', 'felt', 'top', 'straw'] as const), tint, pale);
      break;
    case 'watering':
      glaze(d, tint);
      turned(
        d,
        0,
        0,
        0.03,
        [
          [0.085, 0],
          [0.09, 0.01],
          [0.078, 0.17],
          [0.05, 0.17],
          [0.045, 0.15],
        ],
        12,
      );
      d.tube(
        [
          [0, 0.05, -0.05],
          [0, 0.12, -0.12],
          [0, 0.22, -0.16],
        ],
        (t) => 0.017 - 0.006 * t,
        6,
      );
      d.tube(
        curve(
          [
            [0, 0.17, -0.03],
            [0, 0.26, 0.03],
            [0, 0.2, 0.13],
            [0, 0.06, 0.12],
          ],
          7,
        ),
        0.008,
        5,
      );
      brass(d);
      orb(d, 0, 0.225, -0.165, 0.026, { tall: 0.7, sides: 7, rows: 4 });
      break;
    case 'case':
      cloth(d, tint);
      slab(d, 0, 0, 0, 0.09, 0.26, 0.19, 0, { bevel: 0.02 });
      matt(d, [0.42, 0.26, 0.15]);
      for (const s of [-1, 1]) slab(d, 0, -0.0005, s * 0.11, 0.0915, 0.262, 0.014, 0, flat);
      d.tube(
        [
          [0, 0.26, -0.05],
          [0, 0.29, -0.04],
          [0, 0.29, 0.04],
          [0, 0.26, 0.05],
        ],
        0.009,
        5,
      );
      break;
    case 'car':
      glaze(d, tint);
      slab(d, 0, 0.03, 0, 0.055, 0.08, 0.125, 0, { bevel: 0.014 });
      glaze(d, pale);
      slab(d, 0, 0.08, 0.015, 0.045, 0.125, 0.065, 0, { bevel: 0.016 });
      rubber(d);
      for (const b of [-0.075, 0.08]) rod(d, [-0.06, 0.03, b], [0.06, 0.03, b], 0.03, 9);
      break;
  }
}

/** The wall behind the piano: red on the left, violet on the right, and he has sorted it twice. */
export function colourShelf(x: number, z: number, turn: number, half: number): Piece {
  const [deep, columns] = [0.36, 12];
  const levels = [0.12, 0.62, 1.08, 1.54, 2.0];
  const tall = 2.46;
  const wide = (half * 2) / columns;
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d, rng) {
      for (let k = 0; k < columns; k++) {
        const b = half - (k + 0.5) * wide;
        const tint = dye(k / (columns - 1));
        // The back of each part is painted, so the order can be seen from the street.
        d.use('plaster', mix(tint, [1, 0.96, 0.88], 0.42), 0.05, 0.3);
        d.quad(
          [0.015, 0, b + wide / 2],
          [0.015, 0, b - wide / 2],
          [0.015, tall, b - wide / 2],
          [0.015, tall, b + wide / 2],
        );
      }
      // Boards of one part each: a single long one would be cut into slivers by the light.
      matt(d, [0.98, 0.95, 0.88]);
      for (let k = 0; k < columns; k++) {
        const b = half - (k + 0.5) * wide;
        for (const y of [...levels, tall])
          slab(d, deep / 2, y - 0.03, b, deep / 2, y, wide / 2, 0, flat);
        slab(d, deep / 2, 0, b, deep / 2 - 0.02, levels[0]! - 0.03, wide / 2, 0, flat);
      }
      for (let k = 0; k <= columns; k++) {
        const b = half - k * wide;
        slab(d, deep / 2 + 0.003, 0, b, deep / 2, tall, 0.014, 0, flat);
      }
      let last: Thing = 'box';
      for (let k = 0; k < columns; k++)
        for (const [j, y] of levels.entries()) {
          const from = half - k * wide - 0.03;
          const to = from - wide + 0.06;
          let b = from;
          while (b - to > 0.17) {
            const fits = EVERY.filter(
              (w) =>
                WIDE[w] * 2 < b - to &&
                w !== last &&
                (j < 4 || w !== 'lamp') &&
                // There are only two fans in the whole city that nobody needs.
                (w !== 'fan' || (k % 7 === 3 && j === 3)),
            );
            if (!fits.length) break;
            const what = rng.pick(fits);
            last = what;
            const space = WIDE[what];
            const t = (k + (from - b + space) / wide) / columns;
            const own = d.at(deep / 2 + 0.02, y, b - space, rng.range(-0.14, 0.14));
            if (!rng.chance(0.05)) thing(own, rng, what, shade(dye(t), rng.range(1, 1.45)));
            b -= space * 2 + rng.range(0.015, 0.05);
          }
        }
      // Large things on top
      for (let k = 0; k < columns; k += 1) {
        const b = half - (k + 0.5) * wide;
        const what = (['case', 'box', 'watering', 'case', 'ball', 'hat'] as const)[k % 6]!;
        thing(d.at(deep / 2, tall, b, 0), rng, what, dye((k + 0.5) / columns));
      }
    },
  };
}
