import { orb, rod, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { ship } from './home-boats.ts';
import { cloth, CORAL, CREAM, flat, matt, PLUM, SKY, SUN, TEAL, turned } from './home-things.ts';
import { sheetOn } from './theatre-flat.ts';
import { dragon } from './theatre-props.ts';
import { armLamp, paints, spool, TINTS } from './theatre-work.ts';
import { creature } from './toys-animals.ts';
import { BEECH, pullDuck, RED, wheels } from './toys-things.ts';
import { toolbox } from './workshop-goods.ts';
import { benchAt, mug, stoolAt, vice } from './workshop-things.ts';

/** Smaller things at Frieda's: what is left on the shelf, and where the next ones are made. */

/** Kites, ducks and dragons are sold out. The shelf still shows where they were. */
export function soldOut(x: number, z: number, turn: number): Piece {
  const [half, deep, top] = [1.05, 0.34, 1.5];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: top + 0.3 },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      const third = (half * 2) / 3;
      const tints: readonly Vec3[] = [SKY, SUN, [0.3, 0.5, 0.24]];
      for (let k = 0; k < 3; k++) {
        matt(d, tints[k]!);
        const b = half - (k + 0.5) * third;
        d.quad(
          [0.012, 0.1, b + third / 2],
          [0.012, 0.1, b - third / 2],
          [0.012, top, b - third / 2],
          [0.012, top, b + third / 2],
        );
        // A round sign with a picture of what is missing
        const p = sheetOn(d, deep / 2, top + 0.15, b, 1.15, { step: 0.0015 });
        p.oval(CREAM, 0, 0, 0.17, 0.17, 0, 20);
        p.oval(tints[k]!, 0, 0, 0.152, 0.152, 0, 20);
        if (k === 0) {
          p.area(RED, [
            [0.02, 0.12],
            [0.1, 0.03],
            [0.02, -0.07],
            [-0.06, 0.03],
          ]);
          p.line(
            CREAM,
            [
              [0.02, -0.07],
              [-0.02, -0.1],
              [-0.05, -0.08],
              [-0.09, -0.11],
            ],
            0.005,
          );
        } else if (k === 1) {
          p.oval(CREAM, -0.02, -0.03, 0.08, 0.045);
          p.oval(CREAM, 0.05, 0.045, 0.036, 0.036);
          p.area(
            [0.9, 0.42, 0.08],
            [
              [0.08, 0.055],
              [0.125, 0.04],
              [0.08, 0.03],
            ],
          );
          p.oval([0.05, 0.05, 0.06], 0.058, 0.055, 0.007, 0.007, 0, 8);
        } else {
          p.line(
            CORAL,
            [
              [-0.11, -0.05],
              [-0.06, 0.0],
              [-0.01, -0.05],
              [0.04, 0.0],
              [0.06, 0.06],
            ],
            0.02,
          );
          p.oval(CORAL, 0.085, 0.07, 0.04, 0.024);
          p.area(SUN, [
            [-0.03, -0.02],
            [0.02, -0.01],
            [-0.04, 0.09],
          ]);
        }
        matt(d, CREAM);
        rod(d, [deep / 2 - 0.004, top, b], [deep / 2 - 0.004, top + 0.05, b], 0.012, 5);
      }
      wood(d, 0.4);
      for (let k = 0; k <= 3; k++)
        slab(d, deep / 2, 0, -half + k * third, deep / 2, top, 0.014, 0, flat);
      for (const y of [0.1, 0.56, 1.03, top])
        slab(d, deep / 2, y - 0.026, 0, deep / 2, y, half, 0, flat);
      // Straw, a feather, one duck that nobody wanted to leave alone
      for (let k = 0; k < 9; k++) {
        const b = half - ((k % 3) + 0.5) * third;
        const y = [0.1, 0.56, 1.03][Math.floor(k / 3)]!;
        d.use('plaster', [0.86, 0.68, 0.32], 0.2, 0.4);
        for (let i = 0; i < 4; i++) {
          const [u, w] = [rng.range(0.08, 0.26), b + rng.range(-0.24, 0.24)];
          const a = rng.range(0, TAU);
          d.tube(
            [
              [u - Math.cos(a) * 0.05, y + 0.005, w - Math.sin(a) * 0.05],
              [u, y + 0.014, w],
              [u + Math.cos(a) * 0.05, y + 0.005, w + Math.sin(a) * 0.05],
            ],
            0.004,
            3,
          );
        }
      }
      pullDuck(d.at(0.17, 0.56, 0.12, -0.35), SUN);
      creature(d.at(0.15, 1.03, half - third * 2.4, 0.4), 'rabbit', 1);
      cloth(d, TEAL);
      orb(d, 0.17, 0.16, half - third * 0.5, 0.09, { sides: 9, rows: 6, tall: 0.7 });
    },
  };
}

/** Bench below the mountain with a boat that is not ready, and too many colours. */
export function boatBench(x: number, z: number, half: number): Piece {
  const [hx, tall] = [0.36, 0.84];
  return {
    x,
    z,
    large: true,
    solid: { hx, hz: half, top: tall },
    more: [{ x: hx + 0.36, z: 0.3, hx: 0.17, hz: 0.17, top: 0.46, walkable: true }],
    glow: { x: 0.5, y: 1.85, power: 1.7 },
    draw(d, rng) {
      benchAt(d, hx, half, tall, 1);
      stoolAt(d, hx + 0.36, 0.3, 0.46, CORAL);
      ship(d, 0.02, tall + 0.03, 0.35, -Math.PI / 2 + 0.2, 0.44);
      for (const b of [0.24, 0.46]) {
        wood(d, 0.4);
        slab(d, 0.02, tall, b, 0.06, tall + 0.05, 0.012, 0.2, flat);
      }
      paints(d, 0.2, tall, -0.3, TINTS);
      armLamp(d, -0.16, tall, -0.45, 0.5, TEAL);
      vice(d, 0.24, tall, half - 0.25, [0.5, 0.2, 0.16]);
      toolbox(d, rng, -0.08, tall, half - 0.5, 0.1);
      mug(d, 0.12, tall, -0.62, SUN);
      for (const [k, b] of [-0.82, -0.92, -1.0].entries())
        spool(d, 0.05 + 0.08 * (k % 2), tall, b, [CREAM, RED, PLUM][k]!);
      // Hulls that wait for a mast
      for (let k = 0; k < 3; k++) {
        d.use('beam', [1.2, 0.88, 0.58], 0.1, 0.3 + k * 0.2);
        d.tube(
          [
            [-0.18, tall + 0.05, -1.32 + k * 0.13],
            [-0.05, tall + 0.045, -1.32 + k * 0.13],
            [0.1, tall + 0.045, -1.32 + k * 0.13],
            [0.24, tall + 0.06, -1.32 + k * 0.13],
          ],
          (t) => 0.008 + 0.042 * Math.sin(t * Math.PI) ** 0.7,
          8,
        );
      }
    },
  };
}

/** Low round table where guests help. There are always more brushes than ideas. */
export function paintTable(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.42, hz: 0.42, top: 0.7 },
    glow: { y: 1.9, power: 1.9 },
    draw(d, rng) {
      matt(d, CORAL);
      turned(
        d,
        0,
        0,
        0,
        [
          [0.24, 0],
          [0.24, 0.03],
          [0.06, 0.08],
          [0.05, 0.62],
        ],
        12,
      );
      matt(d, CREAM);
      turned(
        d,
        0,
        0.62,
        0,
        [
          [0.05, 0],
          [0.48, 0.03],
          [0.5, 0.045],
          [0.5, 0.065],
          [0.48, 0.075],
          [0, 0.075],
        ],
        24,
      );
      // Rings and drops of paint from all the years
      for (let k = 0; k < 9; k++) {
        matt(d, [RED, SUN, TEAL, SKY, PLUM][k % 5]!);
        const [a, r] = [k * 2.4, 0.16 + 0.03 * k];
        turned(
          d,
          Math.cos(a) * r,
          0.695,
          Math.sin(a) * r,
          [
            [0.018 + 0.006 * (k % 3), 0],
            [0, 0.0016],
          ],
          8,
        );
      }
      paints(d, 0.12, 0.695, 0.06, TINTS);
      creature(d.at(-0.2, 0.695, 0.2, 0.9), 'wolf', 0.9);
      creature(d.at(-0.14, 0.695, -0.2, -0.6), 'giraffe', 0.8);
      wood(d, 0.4);
      for (let k = 0; k < 4; k++)
        rod(
          d,
          [0.2, 0.702, -0.18 - k * 0.03],
          [0.34, 0.702, -0.12 - k * 0.04 + rng.range(-0.02, 0.02)],
          0.005,
          4,
        );
    },
  };
}

/** Duck on wheels, and all those that follow it to the river. */
export function ducks(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.24, hz: 0.14, top: 0.5 },
    draw(d) {
      pullDuck(d, SUN, 1.5);
      for (let k = 0; k < 5; k++) {
        const own = d.at(-0.42 - k * 0.21, 0, 0.05 * Math.sin(k * 1.9), 0.25 * Math.cos(k * 1.9));
        wheels(own, [-0.03, 0.03], 0.026, 0.014, RED);
        matt(own, k === 3 ? CREAM : SUN);
        orb(own, -0.005, 0.058, 0, 0.042, { sides: 8, rows: 5, tall: 0.85 });
        orb(own, 0.03, 0.105, 0, 0.026, { sides: 7, rows: 5 });
        matt(own, [0.9, 0.42, 0.08]);
        orb(own, 0.058, 0.102, 0, 0.01, { sides: 5, rows: 3, tall: 0.6 });
        matt(own, [0.03, 0.03, 0.035]);
        for (const s of [-1, 1]) orb(own, 0.046, 0.113, s * 0.016, 0.0052, { sides: 5, rows: 3 });
      }
    },
  };
}

/** The last dragon. It rides on wheels until it is taken home, and looks along x. */
export function dragonOnWheels(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.82, hz: 0.26, top: 1.0 },
    draw(d) {
      matt(d, CORAL);
      slab(d, -0.05, 0.15, 0, 0.62, 0.2, 0.17, 0, { bevel: 0.012 });
      for (const a of [-0.45, 0.35])
        for (const s of [-1, 1]) {
          matt(d, SUN);
          rod(d, [a, 0.13, s * 0.18], [a, 0.13, s * 0.225], 0.13, 16);
          matt(d, CORAL);
          rod(d, [a, 0.13, s * 0.22], [a, 0.13, s * 0.235], 0.05, 10);
        }
      wood(d, 0.4);
      for (const a of [-0.32, 0.22]) rod(d, [a, 0.2, 0], [a, 0.4, 0], 0.03, 7);
      dragon(
        d,
        [
          [-0.98, 0.86, 0],
          [-0.86, 0.62, 0],
          [-0.58, 0.44, 0],
          [-0.2, 0.52, 0],
          [0.18, 0.5, 0],
          [0.42, 0.66, 0],
          [0.5, 0.94, 0],
        ],
        {
          tint: [0.26, 0.5, 0.2],
          belly: [0.93, 0.8, 0.46],
          wing: CORAL,
          r: 0.17,
          lamp: false,
        },
      );
      d.use('plaster', CREAM, 0.1, 0.4);
      d.tube(
        curve(
          [
            [0.58, 0.18, 0],
            [0.8, 0.03, 0.08],
            [1.0, 0.012, 0.0],
            [1.12, 0.012, 0.16],
          ],
          9,
        ),
        0.008,
        4,
      );
      matt(d, BEECH);
      rod(d, [1.12, 0.018, 0.08], [1.12, 0.018, 0.24], 0.016, 7);
    },
  };
}
