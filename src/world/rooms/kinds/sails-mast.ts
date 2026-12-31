import { slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { lathe, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { turned } from './home-things.ts';
import { FOAM, PORT } from './sails-ship.ts';
import { canvas, hank, sailTools } from './sails-things.ts';
import { block, line } from './theatre-stage.ts';

/** The mast in the middle of the house, and the sail that everybody can see from every bridge. */

/** Where the mast stands, how long its yard is, and where the sail comes down. */
const YARD = { half: 2.75, y: 2.62, out: 0.24 } as const;

/** Way of the cloth from the yard: straight down, over the bench and on to the deck. */
function fall(s: number): Vec2 {
  const drop = YARD.y - 0.5;
  if (s < drop - 0.2) return [0.05 * Math.sin((s / drop) * 3), YARD.y - s];
  if (s < drop + 0.2) {
    const q = (s - drop + 0.2) / 0.4;
    return [0.02 + 0.25 * q * q, YARD.y - drop + 0.2 - 0.23 * q * (2 - q)];
  }
  const rest = s - drop - 0.2;
  if (rest < 0.42) return [0.27 + rest, 0.468];
  if (rest < 0.86) {
    const q = (rest - 0.42) / 0.44;
    return [0.69 + 0.16 * Math.sin(q * 1.57), 0.468 - 0.44 * q ** 1.3];
  }
  return [0.85 + (rest - 0.86), 0.026];
}

/** The mast with the striped sail of the ferry. One end of it lies on the bench and is being sewn. */
export function mast(room: Room, x: number, z: number): Piece {
  const { half, y: high, out } = YARD;
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.4, hz: 0.4, top: 1.02 },
    more: [{ x: out + 0.5, z: -half + 0.55, hx: 0.23, hz: 0.72, top: 0.47, walkable: true }],
    draw(d, rng) {
      d.use('beam', [1.0, 0.76, 0.5], 0.12, 0.2);
      lathe(
        d,
        0,
        0,
        [
          [0.2, 0],
          [0.2, 0.09],
          [0.155, 0.12],
          [0.145, 1.4],
          [0.128, room.height],
        ],
        16,
        { plain: true },
      );
      brass(d);
      for (const y of [0.13, 1.34, 2.3])
        turned(
          d,
          0,
          y,
          0,
          [
            [0.156, 0],
            [0.162, 0.01],
            [0.162, 0.05],
            [0.152, 0.06],
          ],
          16,
        );
      // Rail around it, with a rope on every pin
      wood(d, 0.4);
      for (const s of [-1, 1]) {
        slab(d, 0, 0.94, s * 0.36, 0.42, 1.0, 0.045, 0, { bevel: 0.01 });
        slab(d, s * 0.36, 0.941, 0, 0.045, 0.999, 0.32, 0, { bevel: 0.01 });
        for (const t of [-1, 1])
          turned(
            d,
            s * 0.36,
            0,
            t * 0.36,
            [
              [0.045, 0],
              [0.045, 0.1],
              [0.028, 0.16],
              [0.036, 0.5],
              [0.028, 0.82],
              [0.045, 0.88],
              [0.045, 0.95],
            ],
            9,
          );
      }
      const ropes: readonly Vec3[] = [[0.76, 0.6, 0.4], [0.84, 0.76, 0.6], PORT, [0.7, 0.54, 0.34]];
      for (let k = 0; k < 8; k++) {
        const side = k % 4;
        const t = k < 4 ? -0.16 : 0.16;
        const own = d.at(0, 0, 0, side * (Math.PI / 2));
        own.use('beam', [1.05, 0.72, 0.44], 0.1, 0.3);
        turned(
          own,
          0.36,
          0.84,
          t,
          [
            [0.008, 0],
            [0.013, 0.02],
            [0.013, 0.16],
            [0.023, 0.19],
            [0.02, 0.28],
            [0, 0.29],
          ],
          7,
        );
        hank(own, 0.4, 0.97, t, ropes[(k * 3) % 4]!, 0.32 + 0.06 * (k % 3), k);
      }
      // The yard and what holds it
      d.use('beam', [1.0, 0.76, 0.5], 0.12, 0.7);
      d.tube(
        Array.from({ length: 9 }, (_, k): Vec3 => [
          out - 0.06,
          high + 0.07,
          -half - 0.12 + (k / 8) * (half * 2 + 0.24),
        ]),
        (t) => 0.028 + 0.034 * Math.sin(t * Math.PI),
        9,
      );
      for (const s of [-1, 1]) {
        line(
          d,
          [out - 0.06, high + 0.1, s * half * 0.9],
          [0, room.height - 0.03, s * 0.12],
          0,
          0.011,
        );
        block(d, [out - 0.05, high - 0.12, s * (half + 0.04)], 0.17);
      }
      sail(d);
      // The bench below the end of the sail
      wood(d, 0.2);
      slab(d, out + 0.5, 0.4, -half + 0.55, 0.21, 0.45, 0.72, 0, { bevel: 0.008 });
      for (const s of [-1, 1])
        slab(d, out + 0.5, 0, -half + 0.55 + s * 0.56, 0.18, 0.4, 0.03, 0, { bevel: 0.006 });
      sailTools(d, out + 0.5, 0.45, -half + 1.14, 0.4 + rng.range(0, 0.1));
    },
  };
}

function sail(d: Draft): void {
  const { half, y: high, out } = YARD;
  const stripes = 13;
  const swags = 4;
  /** Where the long end begins, along the yard. */
  const long = (u: number): number => {
    const q = Math.min(1, Math.max(0, (0.36 - u) / 0.13));
    return q * q * (3 - 2 * q);
  };
  const at = (u: number, v: number): Vec3 => {
    const b = -half + u * half * 2;
    const bow = Math.abs(Math.sin(((u - 0.28) / 0.72) * Math.PI * (swags - 1)));
    const q = long(u);
    const short = 0.34 + 0.5 * bow ** 0.7;
    const length = short + (3.75 - 0.35 * Math.sin(u * 9) - short) * q;
    const s = v * length;
    const [fx, fy] = fall(s);
    // Drawn up in bows, the cloth hangs forward and folds.
    const belly = (1 - q) * (0.1 * bow * Math.sin(v * 2.6) + 0.025 * Math.sin(v * 16) * bow);
    const folds =
      0.03 *
      Math.sin(u * 60) *
      Math.min(1, s * 1.5) *
      (q > 0.5 && s > 2 ? 0.35 : 1) *
      (0.35 + 0.65 * q);
    const flat = fy < 0.6;
    return [
      out + fx + belly + (flat ? 0 : folds),
      fy + (flat ? Math.max(0, folds * 0.5 + 0.012) : 0),
      b * (1 - 0.05 * q * v),
    ];
  };
  for (let k = 0; k < stripes; k++) {
    const [a, b] = [k / stripes, (k + 1) / stripes];
    const deep = long((a + b) / 2) > 0.02;
    canvas(d, deep ? 6 : 4, deep ? 30 : 12, (u, v) => at(a + (b - a) * u, v), k % 2 ? FOAM : PORT, {
      wide: 0.42,
      tall: 2,
      dark: (u, v) => 0.84 + 0.16 * Math.sin((a + (b - a) * u) * 60) * Math.min(1, v * 2),
    });
  }
  // Rings around the yard, and lines that draw the cloth up
  for (let k = 0; k <= 13; k++) {
    const b = -half + (k / 13) * half * 2;
    d.use('plaster', [0.76, 0.6, 0.4], 0.2, 0.4);
    d.tube(
      Array.from({ length: 9 }, (_, i): Vec3 => [
        out - 0.03 + Math.cos((i / 8) * TAU) * 0.085,
        high + 0.05 + Math.sin((i / 8) * TAU) * 0.08,
        b,
      ]),
      0.008,
      4,
    );
  }
  for (let k = 0; k < swags; k++) {
    const u = 0.28 + (k / (swags - 1)) * 0.72;
    const p = at(Math.min(0.995, u), 1);
    if (k > 0) line(d, [out + 0.03, high, p[2]], [p[0] + 0.02, p[1] - 0.02, p[2]], 0, 0.008);
  }
}
