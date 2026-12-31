import { orb, rod, slab } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { CORAL, CREAM, flat, matt, onWallRound, shade, turned } from './home-things.ts';
import { chrome, DARK, meter } from './radio-desk.ts';

/** Machines as large as cupboards: for the tapes, for the loudspeakers and for the mast. */

/** Reel of a tape machine on a wall that looks along x. `full` is how much tape it holds. */
export function reel(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  full: number,
  tint: Vec3,
): void {
  matt(d, [0.2, 0.105, 0.06]);
  onWallRound(
    d,
    x,
    y,
    z,
    [
      [r * (0.4 + 0.52 * full), 0],
      [r * (0.4 + 0.52 * full), 0.016],
      [r * 0.3, 0.016],
    ],
    26,
  );
  chrome(d);
  onWallRound(
    d,
    x,
    y,
    z,
    [
      [r, 0.016],
      [r, 0.02],
      [r * 0.9, 0.022],
    ],
    28,
  );
  onWallRound(
    d,
    x,
    y,
    z,
    [
      [r * 0.34, 0.017],
      [r * 0.32, 0.024],
      [0, 0.025],
    ],
    18,
  );
  // Three spokes
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + y * 5 + z;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (q: number, w: number): Vec3 => [x + 0.0215, y + s * q + c * w, z - c * q + s * w];
    d.quad(
      at(r * 0.3, -r * 0.13),
      at(r * 0.95, -r * 0.2),
      at(r * 0.95, r * 0.2),
      at(r * 0.3, r * 0.13),
    );
  }
  matt(d, tint);
  onWallRound(
    d,
    x,
    y,
    z,
    [
      [r * 0.17, 0.025],
      [r * 0.15, 0.036],
      [0, 0.038],
    ],
    12,
  );
}

/** Machine as tall as a person, with two large reels. Its back stands at x = 0. */
export function tapeMachine(x: number, z: number, turn: number, tint: Vec3, full: number): Piece {
  const [deep, half, tall] = [0.46, 0.4, 1.78];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d) {
      matt(d, DARK);
      slab(d, deep / 2, 0, 0, deep / 2 - 0.04, 0.09, half - 0.04, 0, flat);
      matt(d, tint);
      slab(d, deep / 2, 0.09, 0, deep / 2, 0.74, half, 0, { bevel: 0.02 });
      slab(d, deep / 2 - 0.05, 0.74, 0, deep / 2 - 0.05, tall, half, 0, { bevel: 0.02 });
      const front = deep - 0.1;
      matt(d, [0.8, 0.79, 0.73]);
      slab(d, front, 0.98, 0, 0.012, tall - 0.05, half - 0.045, 0, { bevel: 0.006 });
      const o = front + 0.0125;
      reel(d, o, 1.47, 0.183, 0.168, full, CORAL);
      reel(d, o, 1.47, -0.183, 0.168, 1 - full, CORAL);
      // Heads, rollers and the tape between them
      matt(d, DARK);
      slab(d, o + 0.02, 1.08, 0, 0.02, 1.17, 0.12, 0, { bevel: 0.01 });
      chrome(d);
      for (const [b, y] of [
        [-0.29, 1.15],
        [0.29, 1.15],
        [-0.17, 1.1],
        [0.17, 1.1],
      ] as const)
        rod(d, [o, y, b], [o + 0.036, y, b], 0.018, 10);
      matt(d, [0.2, 0.105, 0.06]);
      const run = (a: Vec2, b: Vec2): void =>
        rod(d, [o + 0.022, a[1], a[0]], [o + 0.022, b[1], b[0]], 0.004, 4);
      run([0.183 + 0.168 * (0.4 + 0.5 * full), 1.45], [0.306, 1.15]);
      run([0.29, 1.133], [0.17, 1.083]);
      run([0.17, 1.083], [-0.17, 1.083]);
      run([-0.17, 1.083], [-0.29, 1.133]);
      run([-0.183 - 0.168 * (0.4 + 0.5 * (1 - full)), 1.45], [-0.306, 1.15]);
      // Below: dials, buttons and a grille
      const low = deep + 0.0005;
      meter(d, low, 0.6, 0.18, 0.17, full);
      meter(d, low, 0.6, -0.18, 0.17, 0.6);
      for (let k = 0; k < 6; k++) {
        matt(d, k === 1 ? [0.8, 0.12, 0.06] : CREAM);
        slab(d, deep + 0.004, 0.41, 0.2 - k * 0.08, 0.008, 0.45, 0.03, 0, flat);
      }
      matt(d, shade(tint, 0.42));
      for (let k = 0; k < 6; k++)
        slab(d, deep + 0.0005, 0.15 + k * 0.034, 0, 0.003, 0.166 + k * 0.034, 0.28, 0, flat);
      d.use('lightline', [1, 0.12, 0.05], 0, 0.7);
      orb(d, o + 0.004, 1.02, 0.3, 0.011, { sides: 7, rows: 4 });
    },
  };
}

/** Loudspeaker of wood and cloth. It looks along x. */
export function loudspeaker(d: Draft, tall: number, tint: Vec3, seed = 0.2): void {
  const [hx, hz] = [tall * 0.21, tall * 0.25];
  d.use('beam', [0.66, 0.44, 0.29], 0.12, seed);
  slab(d, 0, 0, 0, hx, tall, hz, 0, { bevel: 0.02 });
  d.use('fabric', tint, 0.1, 0.05);
  slab(d, hx, tall * 0.05, 0, 0.012, tall * 0.95, hz * 0.88, 0, { bevel: 0.008 });
  const cone = (y: number, r: number): void => {
    chrome(d);
    onWallRound(
      d,
      hx + 0.012,
      y,
      0,
      [
        [r * 1.12, 0],
        [r * 1.1, 0.012],
        [r, 0.012],
      ],
      24,
    );
    matt(d, [0.06, 0.055, 0.055]);
    onWallRound(
      d,
      hx + 0.012,
      y,
      0,
      [
        [r, 0.01],
        [r * 0.9, 0.014],
        [r * 0.82, 0.006],
        [r * 0.36, -0.012 - r * 0.02 + 0.014],
      ],
      24,
    );
    matt(d, [0.72, 0.46, 0.2]);
    onWallRound(
      d,
      hx + 0.012,
      y,
      0,
      [
        [r * 0.37, 0.002],
        [r * 0.24, 0.016],
        [0, 0.022],
      ],
      14,
    );
  };
  cone(tall * 0.34, hz * 0.7);
  cone(tall * 0.72, hz * 0.42);
  cone(tall * 0.88, hz * 0.15);
}

export const speakerAt = (x: number, z: number, turn: number, tall: number, tint: Vec3): Piece => ({
  x,
  z,
  turn,
  large: true,
  solid: { hx: tall * 0.21, hz: tall * 0.25, top: tall },
  draw: (d) => loudspeaker(d, tall, tint, (z * 0.3 + 5) % 1),
});

/** Transmitter with tubes behind a grille, dials and a coil. Its wire leads up to the mast. */
export function transmitter(x: number, z: number, turn: number, height: number, tint: Vec3): Piece {
  const [deep, half, tall] = [0.55, 0.78, 2.05];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d) {
      matt(d, DARK);
      slab(d, deep / 2, 0, 0, deep / 2 - 0.04, 0.1, half - 0.04, 0, flat);
      matt(d, tint);
      for (const s of [-1, 1])
        slab(d, deep / 2, 0.1, s * (half - 0.03), deep / 2, tall, 0.03, 0, { bevel: 0.012 });
      slab(d, deep / 2, tall - 0.06, 0, deep / 2, tall, half - 0.06, 0, flat);
      slab(d, deep / 2 - 0.02, 0.1, 0, deep / 2 - 0.02, 0.98, half - 0.06, 0, flat);
      slab(d, deep / 2 - 0.02, 1.62, 0, deep / 2 - 0.02, tall - 0.06, half - 0.06, 0, flat);
      matt(d, shade(tint, 0.3));
      d.quad(
        [0.02, 0.98, half - 0.06],
        [0.02, 0.98, -half + 0.06],
        [0.02, 1.62, -half + 0.06],
        [0.02, 1.62, half - 0.06],
      );
      // Tubes of glass whose wires glow
      for (const [k, b] of [-0.52, -0.18, 0.18, 0.52].entries()) {
        matt(d, DARK);
        turned(
          d,
          0.3,
          0.98,
          b,
          [
            [0.075, 0],
            [0.075, 0.07],
            [0.05, 0.08],
          ],
          14,
        );
        // They only shine when the mast is awake.
        d.use('lightline', [1, 0.42, 0.12], 0, 0.14);
        turned(
          d,
          0.3,
          1.06,
          b,
          [
            [0.055, 0],
            [0.085, 0.09],
            [0.085, 0.22],
            [0.05, 0.34],
            [0.018, 0.38],
            [0, 0.4],
          ],
          14,
        );
        d.use('lightline', [1, 0.76, 0.46], 0, 0.8);
        rod(d, [0.386, 1.14, b], [0.386, 1.3, b], 0.006, 4);
        brass(d);
        turned(
          d,
          0.3,
          1.45,
          b,
          [
            [0.022, 0],
            [0.024, 0.02],
            [0.01, 0.04],
          ],
          8,
        );
        if (k < 3)
          d.tube(
            curve(
              [
                [0.3, 1.48, b],
                [0.3, 1.56, b + 0.17],
                [0.3, 1.48, b + (k === 1 ? 0.36 : 0.34)],
              ],
              6,
            ),
            0.006,
            4,
          );
      }
      brass(d);
      for (let k = 0; k < 13; k++) {
        const b = -half + 0.1 + (k / 12) * (half * 2 - 0.2);
        rod(d, [deep - 0.04, 0.98, b], [deep - 0.04, 1.62, b], 0.005, 4);
      }
      for (const [k, b] of [-0.44, 0, 0.44].entries())
        meter(d, deep - 0.04, 1.8, b, 0.3, [0.1, 0.16, 0.06][k]!);
      for (const [k, b] of [-0.45, -0.15, 0.15, 0.45].entries()) {
        matt(d, k % 2 ? DARK : [0.78, 0.14, 0.08]);
        onWallRound(
          d,
          deep - 0.04,
          0.74,
          b,
          [
            [0.07, 0],
            [0.064, 0.03],
            [0, 0.034],
          ],
          16,
        );
        matt(d, CREAM);
        slab(d, deep - 0.005, 0.735, b, 0.003, 0.79, 0.006, 0, flat);
      }
      // A lever that is as heavy as it looks
      brass(d);
      slab(d, deep - 0.035, 0.3, 0, 0.008, 0.55, 0.12, 0, { bevel: 0.004 });
      rod(d, [deep - 0.03, 0.36, 0], [deep + 0.09, 0.5, 0], 0.014, 7);
      matt(d, DARK);
      rod(d, [deep + 0.085, 0.49, 0], [deep + 0.15, 0.57, 0], 0.022, 8);
      d.use('brass', [1, 0.58, 0.32], 0.1, 0.3);
      d.tube(
        Array.from({ length: 73 }, (_, k): Vec3 => [
          deep / 2 + Math.cos((k / 12) * TAU) * 0.085,
          tall + 0.06 + k * 0.0052,
          Math.sin((k / 12) * TAU) * 0.085,
        ]),
        0.009,
        5,
      );
      brass(d);
      d.tube(
        curve(
          [
            [deep / 2 + 0.085, tall + 0.43, 0],
            [deep / 2, tall + 0.6, 0.04],
            [deep / 2 - 0.1, height, 0.08],
          ],
          8,
        ),
        0.007,
        5,
      );
    },
  };
}
