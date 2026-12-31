import { orb, rod, rubber, slab, steel } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, curve } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Piece, Room } from '../room.ts';
import { CREAM, cloth, flat, glaze, lie, matt, shade } from './home-things.ts';
import { piano, pianoStool } from './music-piano.ts';
import { cycle, wheel } from './workshop-cycle.ts';
import { tag } from './workshop-goods.ts';
import { teapot } from './workshop-machines.ts';
import { UP } from './workshop-things.ts';
import { dye } from './swap-clothes.ts';
import { hat } from './swap-fitting.ts';
import { navy } from './swap-goods.ts';

/** What has come on wheels, and what hangs above it. */

/**
 * The piano on the cargo bicycle that brought it. The bicycle stands along z with its front wheel at
 * +z, and the keys look along x.
 */
export function bikePiano(x: number, z: number, turn: number): Piece {
  const bed = 0.36;
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0, z: 0, hx: 0.38, hz: 0.82, top: 1.62 },
      { x: 0, z: -1.5, hx: 0.12, hz: 0.72, top: 1.0 },
      { x: 0, z: 1.35, hx: 0.1, hz: 0.55, top: 0.8 },
      // The step on which the stool stands
      { x: 1.0, z: 0, hx: 0.48, hz: 0.55, top: 0.34, walkable: true },
      { x: 1.6, z: 0, hx: 0.14, hz: 0.42, top: 0.17, walkable: true },
    ],
    glow: { x: 1.2, y: 2.0, power: 2.1 },
    draw(d) {
      // Its own frame: the bicycle rides along x.
      const own = d.at(0, 0, 0, Math.PI / 2);
      const X: Vec3 = [1, 0, 0];
      wheel(own, [-1.85, 0.34, 0], X, UP, 0.34);
      wheel(own, [1.55, 0.27, 0], X, UP, 0.27);
      glaze(own, [0.05, 0.5, 0.62]);
      const bar = (points: readonly Vec3[], r: number, sides = 8): void =>
        own.tube(points, r, sides);
      for (const s of [-1, 1]) {
        bar(
          curve(
            [
              [-1.5, 0.3, s * 0.03],
              [-1.15, 0.27, s * 0.12],
              [-0.86, 0.29, s * 0.26],
              [0.86, 0.29, s * 0.26],
              [1.12, 0.36, s * 0.08],
            ],
            10,
          ),
          0.022,
        );
        bar(
          [
            [-1.85, 0.34, s * 0.06],
            [-1.42, 0.3, s * 0.03],
          ],
          0.011,
          5,
        );
        bar(
          [
            [-1.85, 0.34, s * 0.06],
            [-1.6, 0.78, s * 0.02],
          ],
          0.01,
          5,
        );
        bar(
          [
            [1.13, 0.62, s * 0.03],
            [1.36, 0.52, s * 0.06],
            [1.55, 0.27, s * 0.06],
          ],
          0.014,
          5,
        );
      }
      bar(
        [
          [-1.42, 0.3, 0],
          [-1.62, 0.86, 0],
        ],
        0.02,
      );
      bar(
        [
          [-1.6, 0.76, 0],
          [-1.3, 0.72, 0],
          [-1.0, 0.34, 0],
        ],
        0.024,
      );
      bar(
        [
          [-1.0, 0.3, 0],
          [-1.12, 0.98, 0],
        ],
        0.022,
      );
      bar(
        [
          [1.1, 0.34, 0],
          [1.13, 0.7, 0],
        ],
        0.026,
      );
      steel(own);
      bar(
        curve(
          [
            [-1.36, 1.1, -0.3],
            [-1.2, 1.12, -0.26],
            [-1.12, 1.03, 0],
            [-1.2, 1.12, 0.26],
            [-1.36, 1.1, 0.3],
          ],
          10,
        ),
        0.011,
        5,
      );
      rod(own, [-1.42, 0.3, -0.08], [-1.42, 0.3, 0.08], 0.05, 9);
      own.tube(
        [
          [-1.42, 0.35, 0.05],
          [-1.85, 0.375, 0.05],
        ],
        0.004,
        3,
      );
      own.tube(
        [
          [-1.42, 0.25, 0.05],
          [-1.85, 0.305, 0.05],
        ],
        0.004,
        3,
      );
      rubber(own);
      for (const s of [-1, 1]) {
        rod(own, [-1.4, 1.1, s * 0.302], [-1.26, 1.118, s * 0.284], 0.016, 6);
        slab(
          own,
          -1.42 + s * 0.13,
          0.27 - s * 0.07,
          s * 0.13,
          0.04,
          0.29 - s * 0.07,
          0.04,
          0,
          flat,
        );
      }
      matt(own, [0.3, 0.16, 0.09]);
      slab(own, -1.68, 0.87, 0, 0.13, 0.92, 0.075, 0, { bevel: 0.022 });
      brass(own);
      orb(own, 1.2, 0.72, 0, 0.055, { sides: 9, rows: 6 });
      // The bed, and blocks that keep it upright since that Tuesday
      wood(own, 0.35);
      slab(own, 0, bed - 0.05, 0, 0.84, bed, 0.39, 0, { bevel: 0.008 });
      for (const a of [-0.62, 0.62]) slab(own, a, 0, 0, 0.09, bed - 0.05, 0.3, 0, { bevel: 0.01 });
      piano(d.at(-0.33, bed, 0, 0), [0.62, 0.1, 0.09]);
      // Straps
      matt(d, [0.9, 0.62, 0.1]);
      for (const b of [-0.5, 0.52]) {
        const line: readonly Vec3[] = [
          [-0.36, bed, b],
          [-0.345, bed + 1.29, b],
          [0.0, bed + 1.29, b],
        ];
        d.tube(line, 0.021, 4, 0.3);
      }
      // On top of it: a bowl, a metronome of books, and flowers
      teapot(d, -0.12, bed + 1.27, 0.3, [0.93, 0.7, 0.16], 1.1);
      matt(d, [0.1, 0.3, 0.42]);
      slab(d, -0.14, bed + 1.27, -0.3, 0.09, bed + 1.31, 0.13, 0.2, flat);
      matt(d, [0.86, 0.8, 0.62]);
      slab(d, -0.14, bed + 1.31, -0.3, 0.085, bed + 1.35, 0.12, -0.1, flat);
      hat(d.at(-0.13, bed + 1.35, -0.3, 0), 'bowler', [0.12, 0.14, 0.2], [0.7, 0.14, 0.12]);
      tag(d, [0.345, bed + 0.98, 0.7], 0, [0.98, 0.9, 0.6]);
      // Two steps and the stool
      navy(d);
      slab(d, 1.0, 0, 0, 0.48, 0.3, 0.55, 0, flat);
      slab(d, 1.6, 0, 0, 0.14, 0.14, 0.42, 0, flat);
      d.use('beam', [1.15, 1.1, 1], 0.1, 0.4);
      slab(d, 1.0, 0.3, 0, 0.5, 0.34, 0.57, 0, { bevel: 0.01 });
      slab(d, 1.6, 0.14, 0, 0.15, 0.17, 0.44, 0, { bevel: 0.01 });
      pianoStool(d.at(1.0, 0.34, 0, 0), [0.93, 0.7, 0.16]);
    },
  };
}

/** Umbrellas that somebody has left somewhere, open and in the right order. */
export function umbrellas(room: Room, x: number, z: number, count: number): Piece {
  const n = 8;
  return {
    x,
    z,
    large: true,
    draw(d) {
      for (let k = 0; k < count; k++) {
        const t = k / (count - 1);
        const [a, b] = [k % 2 ? 0.55 : -0.55, (0.5 - t) * (count - 1) * 1.18];
        const y = room.height - 0.34 - (k % 3) * 0.06;
        const [r, tall] = [0.6, 0.23];
        const own = d.at(a, y, b, k * 0.7);
        const rows = 3;
        for (const side of [1, -1]) {
          cloth(own, dye(t));
          own.grid(
            n * 2,
            rows,
            true,
            (i, j, p) => {
              const q = ((i % (n * 2)) / (n * 2)) * TAU * (side > 0 ? -1 : 1);
              const f = 1 - j / rows;
              // Between two ribs, the edge is cut out a little.
              const edge = i % 2 ? 1 - 0.07 * f : 1;
              p.set([
                Math.cos(q) * r * f * edge,
                tall * (1 - f * f) - (side > 0 ? 0 : 0.004) + (i % 2 ? 0.012 * f : 0),
                Math.sin(q) * r * f * edge,
                i * 0.1,
                f,
              ]);
            },
            (i) => shade(dye(t), (side > 0 ? 1 : 0.78) * (Math.floor(i / 2) % 2 ? 1.12 : 0.92)),
          );
        }
        steel(own);
        for (let i = 0; i < n; i++) {
          const q = (i / n) * TAU;
          rod(
            own,
            [Math.cos(q) * r * 0.55, tall * 0.68, Math.sin(q) * r * 0.55],
            [0, tall * 0.28, 0],
            0.003,
            3,
          );
        }
        rod(own, [0, -0.36, 0], [0, room.height - y - 0.01, 0], 0.007, 5);
        wood(own, 0.3);
        own.tube(
          curve(
            [
              [0, -0.34, 0],
              [0, -0.46, 0],
              [0.04, -0.5, 0],
              [0.08, -0.45, 0],
            ],
            6,
          ),
          0.012,
          6,
        );
      }
    },
  };
}

/** Two bicycles that wait for somebody to ride them. They look along x. */
export function bikePair(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [
      { x: 0, z: -0.3, hx: 0.85, hz: 0.1, top: 0.95 },
      { x: 0, z: 0.3, hx: 0.85, hz: 0.1, top: 0.95 },
    ],
    draw(d) {
      cycle(d.at(0, 0, -0.3, 0.03), { tint: [0.96, 0.66, 0.08], low: true });
      cycle(d.at(0.06, 0, 0.3, -0.03), { tint: [0.1, 0.5, 0.52] });
      navy(d);
      slab(d, -0.5, 0, 0, 0.16, 0.035, 0.5, 0, flat);
      steel(d);
      for (const b of [-0.3, 0.3])
        for (const s of [-1, 1])
          d.tube(
            [
              [-0.62, 0.03, b + s * 0.045],
              [-0.56, 0.36, b + s * 0.045],
              [-0.44, 0.36, b + s * 0.045],
              [-0.38, 0.03, b + s * 0.045],
            ],
            0.008,
            5,
          );
      tag(d, [-0.2, 0.78, -0.33], 1.4);
      tag(d, [-0.14, 0.78, 0.33], 1.7);
    },
  };
}

/** Old bath full of books. Whoever dives deep enough finds one that is still missing at home. */
export function bookBath(x: number, z: number, turn: number): Piece {
  const n = 22;
  const line: readonly (readonly [number, number, number])[] = [
    [0.46, 0.2, 0.13],
    [0.68, 0.33, 0.24],
    [0.76, 0.38, 0.46],
    [0.82, 0.42, 0.62],
    [0.87, 0.47, 0.64],
    [0.86, 0.46, 0.665],
    [0.79, 0.39, 0.65],
    [0.74, 0.36, 0.5],
  ];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.82, hz: 0.42, top: 0.78 },
    draw(d, rng) {
      const tint: Vec3 = [0.92, 0.32, 0.2];
      glaze(d, tint);
      d.grid(
        n,
        line.length - 1,
        true,
        (i, j, p) => {
          const a = (-(i % n) / n) * TAU;
          const [l, w, y] = line[j]!;
          // One end is higher, to lean against.
          const lift = j > 2 ? 0.14 * Math.max(0, -Math.cos(a)) ** 2 : 0;
          p.set([Math.cos(a) * l, y + lift, Math.sin(a) * w, 0.5 + i * 0.01, 1.5 + j * 0.01]);
        },
        (_, j) => (j < 4 ? tint : CREAM),
      );
      brass(d);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          d.tube(
            [
              [a * 0.42, 0.2, b * 0.2],
              [a * 0.52, 0.12, b * 0.27],
              [a * 0.5, 0.025, b * 0.28],
              [a * 0.55, 0.02, b * 0.3],
            ],
            (t) => 0.034 - 0.012 * t,
            6,
          );
      matt(d, [0.3, 0.2, 0.15]);
      lie(d, 0, 0.5, 0, 0.6, 0.26);
      for (let k = 0; k < 34; k++) {
        const a = k * 2.4;
        const q = Math.sqrt((k % 17) / 17);
        const [bx, bz] = [Math.cos(a) * q * 0.56, Math.sin(a) * q * 0.23];
        const y = 0.52 + (k < 17 ? 0 : 0.075) + (1 - q) * 0.08 + rng.range(0, 0.03);
        const own = d.at(bx, y, bz, rng.range(0, 3));
        matt(own, dye(rng.next()));
        slab(own, 0, 0, 0, 0.085, 0.034, 0.12, 0, flat);
        matt(own, [0.92, 0.88, 0.76]);
        slab(own, 0.004, 0.005, 0, 0.0835, 0.029, 0.1205, 0, flat);
      }
    },
  };
}
