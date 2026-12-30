import type { Random } from '../../random.ts';
import { fine, plank, slab, steel } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec2 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { toolbox } from './workshop-goods.ts';
import { benchAt } from './workshop-things.ts';

/** Bench and plane of a joiner, and the curls that they leave. */

const flat = { bevel: 0 };

/** Bench of a joiner, with a plane and curls of wood. */
export function joinery(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.38, hz: 0.95, top: 0.9 },
    draw(d, rng) {
      const y = 0.88;
      benchAt(d, 0.38, 0.95, y);
      // Wooden vice at the front
      wood(d, 0.6);
      slab(d, 0.43, 0.66, 0.55, 0.03, y - 0.002, 0.22, 0, { bevel: 0.006 });
      d.tube(
        [
          [0.44, 0.74, 0.4],
          [0.56, 0.74, 0.4],
        ],
        0.02,
        7,
      );
      d.tube(
        [
          [0.55, 0.62, 0.4],
          [0.55, 0.86, 0.4],
        ],
        0.009,
        5,
      );
      // A new seat for the chair
      d.use('beam', [1.4, 1.22, 0.98], 0.1, 0.4);
      slab(d, 0.02, y, -0.1, 0.2, y + 0.03, 0.34, 0.12, { bevel: 0.006 });
      planeTool(d, 0.02, y + 0.03, -0.18, 0.12);
      toolbox(d, rng, -0.12, y, 0.62, 0.1);
      curls(d, rng, 6, y, [-0.3, 0.3], [-0.8, 0.5]);
      curls(d, rng, 12, 0, [0.45, 1], [-0.8, 0.8]);
    },
  };
}

/** Plane of a joiner, with its iron and its wedge. It lies along z. */
export function planeTool(d: Draft, x: number, y: number, z: number, turn: number): void {
  const own = d.at(x, y, z, turn);
  wood(own, 0.15);
  slab(own, 0, 0, 0, 0.032, 0.055, 0.13, 0, { bevel: 0.008 });
  slab(own, 0, 0.055, -0.09, 0.014, 0.115, 0.018, 0, { bevel: 0.007 });
  steel(own);
  plank(own, [0, 0.02, 0.01], [0, 0.12, -0.045], 0.045, 0.005, [0, 0.48, 0.88], flat);
}

/** Curls of wood that a plane has left. */
export function curls(
  d: Draft,
  rng: Random,
  count: number,
  y: number,
  [a0, a1]: Vec2,
  [b0, b1]: Vec2,
): void {
  fine(d, () => {
    for (let k = 0; k < count; k++) {
      const own = d.at(rng.range(a0, a1), y, rng.range(b0, b1), rng.range(0, 3));
      const r = rng.range(0.014, 0.026);
      own.use('beam', [1.6, 1.36, 1.05], 0.05, rng.next());
      own.sheet(
        8,
        1,
        0.0015,
        (i, j, p) => {
          const t = i / 8;
          const q = r * (1 - 0.35 * t);
          p[0] = Math.cos(t * 7.5) * q;
          p[1] = r + Math.sin(t * 7.5) * q;
          p[2] = (j - 0.5) * 0.05 + t * 0.03;
          p[3] = t * 0.2;
          p[4] = j * 0.04;
        },
        () => {},
        () => {},
      );
    }
  });
}
