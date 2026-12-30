import type { Random } from '../../random.ts';
import { fine, iron, rubber, slab, steel } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { lathe } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cycle, wheel } from './workshop-cycle.ts';
import { tag } from './workshop-goods.ts';
import { bikeStand, truingStand } from './workshop-machines.ts';
import { CREAM, UP, benchAt, bin, mug } from './workshop-things.ts';

/** Places for bicycles: on stands, in a rack, on the wall, and the bench for their wheels. */

const [TEAL, CORAL, SUN, SKY] = ACCENTS as [Vec3, Vec3, Vec3, Vec3];
const LEFT = Math.PI / 2;
const flat = { bevel: 0 };

/** Bicycles that are ready to go, in a rack on the floor. They stand along x, side by side. */
export function parked(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  const wide = 0.62;
  const spots = tints.map((_, k) => (k - (tints.length - 1) / 2) * wide);
  return {
    x,
    z,
    turn,
    large: true,
    more: spots.map((b) => ({ x: 0, z: b, hx: 0.84, hz: 0.24, top: 1 })),
    draw(d) {
      steel(d);
      const half = (tints.length * wide) / 2;
      for (const a of [0.2, 0.86]) slab(d, a, 0, 0, 0.018, 0.03, half, 0, flat);
      for (const [k, b] of spots.entries()) {
        for (const s of [-1, 1])
          d.tube(
            [
              [0.25, 0.02, b + s * 0.035],
              [0.4, 0.4, b + s * 0.035],
              [0.62, 0.4, b + s * 0.035],
              [0.8, 0.02, b + s * 0.035],
            ],
            0.008,
            5,
          );
        cycle(d.at(0, 0, b, 0), { tint: tints[k]!, low: k % 2 === 0, drop: k % 2 === 1 });
        tag(d, [0.3, 0.92, b + 0.04], 1.4, k % 2 ? SUN : CREAM);
        steel(d);
      }
    },
  };
}

/** Bicycle in a stand. */
export function stand(
  x: number,
  z: number,
  turn: number,
  tint: Vec3,
  draw: (d: Draft, rng: Random) => void,
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.86, hz: 0.31, top: 1.4 },
    draw(d, rng) {
      bikeStand(d, tint);
      draw(d.at(0, 0.36, 0, 0), rng);
    },
  };
}

/** Bench where wheels are made round again. More of them hang above it. */
export function wheelBench(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.33, hz: 1.05, top: 0.88 },
    draw(d, rng) {
      const y = 0.86;
      benchAt(d, 0.33, 1.05, y);
      truingStand(d.at(0.04, y, 0.3, 1.1), CORAL);
      const wall = -0.33;
      iron(d);
      slab(d, wall + 0.012, 2.2, 0, 0.012, 2.25, 1.1, 0, flat);
      for (const [k, b] of [-0.75, 0, 0.75].entries()) {
        iron(d);
        slab(d, wall + 0.05, 2.16, b, 0.05, 2.175, 0.01, 0, flat);
        wheel(d, [wall + 0.07, 1.87, b], [0, 0, -1], UP, k === 1 ? 0.28 : 0.33, k === 2);
      }
      bin(d, rng, [-0.12, y, -0.72], [0.14, 0.16, 0.2], TEAL);
      // Spokes in a tall tin
      steel(d);
      d.tube(
        [
          [-0.1, y, -0.32],
          [-0.1, y + 0.13, -0.32],
        ],
        0.04,
        9,
      );
      fine(d, () => {
        for (let k = 0; k < 9; k++) {
          const [c, s] = [Math.cos(k * 2.4), Math.sin(k * 2.4)];
          d.tube(
            [
              [-0.1 + c * 0.015, y + 0.02, -0.32 + s * 0.015],
              [-0.1 + c * 0.05, y + 0.3, -0.32 + s * 0.05],
            ],
            0.0016,
            3,
          );
        }
        mug(d, 0.16, y, -0.4, SUN);
      });
      for (const k of [-0.6, 0, 0.55]) bin(d, rng, [0, 0.225, k], [0.22, 0.24, 0.24]);
    },
  };
}

/** Two bicycles on a wall, above a low shelf with helmets and pumps. The wall is at z. */
export function bikeWall(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 0.2, z: 0, hx: 0.2, hz: 1.95, top: 0.62 }],
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.2, 0.52, 0, 0.2, 0.56, 1.95, 0, { bevel: 0.008 });
      slab(d, 0.2, 0.06, 0, 0.18, 0.09, 1.93, 0, flat);
      for (const k of [-1.93, -0.65, 0.65, 1.93]) slab(d, 0.2, 0, k, 0.19, 0.52, 0.015, 0, flat);
      for (let k = 0; k < 7; k++)
        if (k !== 4) bin(d, rng, [0.21, 0.09, -1.62 + k * 0.54], [0.17, 0.3, 0.22]);
      // Rail for the hooks
      wood(d, 0.3);
      slab(d, 0.015, 1.86, 0, 0.015, 1.96, 1.95, 0, flat);
      for (const [k, b] of [-1, 1].entries()) {
        iron(d);
        for (const s of [-0.17, 0.12])
          d.tube(
            [
              [0.03, 1.9, b + s],
              [0.36, 1.84, b + s],
              [0.38, 1.88, b + s],
            ],
            0.01,
            5,
          );
        cycle(d.at(0.33, 1.08, b, LEFT), { tint: tints[k]!, low: k === 0, drop: k === 1 });
        tag(d, [0.4, 1.8, b], 0, k ? SUN : CREAM);
      }
      for (const [b, tint] of [
        [-1.5, CORAL],
        [-1.15, SKY],
        [0.2, SUN],
      ] as const)
        helmet(d, 0.2, 0.56, b, tint);
      for (const b of [1.3, 1.5]) pump(d, 0.2, 0.56, b, b > 1.4 ? TEAL : CORAL);
    },
  };
}

function helmet(d: Draft, x: number, y: number, z: number, tint: Vec3): void {
  d.use('ceramic', tint, 0.05, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.115, y],
      [0.12, y + 0.04],
      [0.105, y + 0.1],
      [0.065, y + 0.14],
      [0, y + 0.155],
    ],
    12,
    { plain: true, shape: (a) => 1 + 0.15 * Math.abs(Math.sin(a)) },
  );
  rubber(d);
  for (const s of [-0.035, 0, 0.035]) slab(d, x + s, y + 0.1, z, 0.006, y + 0.152, 0.07, 0, flat);
}

function pump(d: Draft, x: number, y: number, z: number, tint: Vec3): void {
  d.use('ceramic', tint, 0.1, 0.3);
  slab(d, x, y, z, 0.05, y + 0.015, 0.07, 0, flat);
  d.tube(
    [
      [x, y + 0.01, z],
      [x, y + 0.4, z],
    ],
    0.018,
    7,
  );
  wood(d, 0.4);
  d.tube(
    [
      [x, y + 0.44, z - 0.08],
      [x, y + 0.44, z + 0.08],
    ],
    0.012,
    6,
  );
  steel(d);
  d.tube(
    [
      [x, y + 0.4, z],
      [x, y + 0.44, z],
    ],
    0.006,
    4,
  );
}
