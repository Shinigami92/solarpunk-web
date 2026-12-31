import type { Random } from '../../random.ts';
import { bow, iron, orb, rod, slab, strokes } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { shade } from './home-things.ts';
import { FLAT, copper, enamel, matt, turned } from './kitchen-things.ts';
import { round } from './pottery-things.ts';
import { cut } from './workshop-things.ts';
import { MIXED, TALL } from './glass-canal.ts';
import {
  CLEAR,
  HUES,
  archLine,
  blowerBench,
  bright,
  heat,
  mouth,
  onBench,
  pipe,
  pipeRack,
  shards,
  toneOf,
  vessel,
} from './glass-things.ts';

/** The round furnace of the canals, and all that has to be close to it. */

const DRUM = 0.98;

/** Round furnace of brick. Its large mouth looks along x, and two small ones are half closed. */
export function furnace(room: Room, x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      ...round(1.1, 1.95, { parts: 4 }),
      { x: 1.12, z: 0, hx: 0.14, hz: 0.42, top: 1.55, bottom: 0.7 },
      { x: 1.86, z: 0.0, hx: 0.08, hz: 0.2, top: 1.05 },
    ],
    glow: { x: 1.9, y: 1.25, power: 2.4 },
    draw(d, rng) {
      d.use('limestone', [0.82, 0.86, 0.86], 0.1, 0.3);
      turned(
        d,
        [0, 0, 0],
        [
          [1.12, 0],
          [1.12, 0.09],
          [1.1, 0.11],
          [DRUM, 0.11],
        ],
        28,
      );
      d.use('brick', [1.12, 0.92, 0.8], 0.2, 0.4);
      d.grid(28, 2, true, (i, j, p) => {
        const a = (-(i % 28) / 28) * TAU;
        const y = 0.1 + j * 0.67;
        p.set([Math.cos(a) * DRUM, y, Math.sin(a) * DRUM, (i / 28) * TAU, y]);
      });
      // A shelf of stone all around, always warm
      d.use('limestone', [0.92, 0.94, 0.92], 0.1, 0.5);
      turned(
        d,
        [0, 0.77, 0],
        [
          [DRUM, 0],
          [1.1, 0.012],
          [1.1, 0.06],
          [DRUM, 0.065],
        ],
        28,
      );
      iron(d);
      for (const y of [0.24, 1.33])
        turned(
          d,
          [0, y, 0],
          [
            [DRUM, 0],
            [DRUM + 0.016, 0.004],
            [DRUM + 0.016, 0.05],
            [DRUM, 0.054],
          ],
          28,
        );
      dome(d, rng);
      copper(d, 0.9);
      turned(
        d,
        [0, 0, 0],
        [
          [0.46, 1.86],
          [0.4, 1.93],
          [0.27, 2.2],
          [0.235, 2.42],
          [0.23, room.height],
        ],
        18,
      );
      brass(d);
      for (const y of [1.88, 2.42, room.height - 0.05])
        turned(
          d,
          [0, y, 0],
          [
            [y < 2 ? 0.45 : 0.23, -0.02],
            [y < 2 ? 0.475 : 0.26, -0.01],
            [y < 2 ? 0.465 : 0.26, 0.02],
            [y < 2 ? 0.42 : 0.23, 0.03],
          ],
          18,
        );
      mouth(d.at(1.24, 0, 0, 0), 0.92, 0.25, 0.5, 0.34);
      for (const a of [2.05, -2.05]) smallMouth(d.at(0, 0, 0, a));
      heating(d);
      // What waits on the warm stone
      for (const [k, a] of [0.62, 0.86, 1.1, -0.66, -0.92, 2.8, 3.1, 3.4].entries())
        vessel(
          d,
          (['tumbler', 'vase', 'tumbler', 'bowl', 'goblet', 'jar', 'vase', 'carafe'] as const)[k]!,
          Math.cos(a) * 1.045,
          0.835,
          Math.sin(a) * 1.045,
          [0.1, 0.17, 0.09, 0.05, 0.16, 0.12, 0.2, 0.2][k]!,
          HUES[(k * 3 + 1) % 10]!,
          { sides: 8, sheen: a - 0.3 },
        );
    },
  };
}

/** The dome is set with leftover shards, like scales. */
function dome(d: Draft, rng: Random): void {
  const line: readonly Vec2[] = [
    [DRUM + 0.03, 1.4],
    [DRUM + 0.03, 1.46],
    [0.93, 1.6],
    [0.8, 1.73],
    [0.62, 1.83],
    [0.4, 1.9],
  ];
  matt(d, [0.9, 0.9, 0.84]);
  turned(d, [0, 0, 0], line, 28);
  for (let row = 0; row < 4; row++) {
    const [[r0, y0], [r1, y1]] = [line[row + 1]!, line[row + 2]!];
    const count = 34 - row * 4;
    const up = Math.hypot(r1 - r0, y1 - y0);
    const [nr, ny] = [(y1 - y0) / up, (r0 - r1) / up];
    for (let k = 0; k < count; k++) {
      const hue = HUES[Math.floor(((k / count) * 10 + row * 0.5) % 10)]!;
      enamel(d, toneOf(hue, rng.range(0.6, 1.8)));
      const put = (s: number, t: number): Vec3 => {
        const a = -((k + 0.5 + s * 0.42) / count) * TAU;
        const r = r0 + (r1 - r0) * t + nr * 0.008;
        return [Math.cos(a) * r, y0 + (y1 - y0) * t + ny * 0.008, Math.sin(a) * r];
      };
      const e = (): number => rng.range(-0.12, 0.12);
      d.quad(
        put(-1 + e(), 0.1 + e() / 2),
        put(1 + e(), 0.1),
        put(1 + e(), 0.9),
        put(-1, 0.9 + e() / 2),
      );
    }
  }
}

/** Working hole whose iron door leaves only a gap. */
function smallMouth(d: Draft): void {
  mouth(d.at(1.12, 0, 0, 0), 0.95, 0.15, 0.32, 0.22);
  iron(d);
  slab(d, 1.135, 0.93, 0.07, 0.012, 1.29, 0.13, 0, { bevel: 0.004 });
  brass(d);
  rod(d, [1.15, 1.02, 0.0], [1.15, 1.16, 0.0], 0.01, 6);
}

/** A pipe rests in a fork in front of the mouth. What hangs at its end is almost white with heat. */
function heating(d: Draft): void {
  iron(d);
  rod(d, [1.86, 0, 0], [1.86, 0.92, 0], 0.022, 7);
  slab(d, 1.86, 0, 0, 0.16, 0.025, 0.16, 0, { bevel: 0.006 });
  for (const s of [-1, 1]) rod(d, [1.86, 0.9, 0], [1.86, 1.04, s * 0.09], 0.014, 6);
  bright(d);
  for (const s of [-1, 1]) orb(d, 1.86, 1.03, s * 0.04, 0.026, { sides: 7, rows: 4 });
  pipe(d, [2.62, 1.04, 0.02], [1.22, 1.12, 0]);
  d.use('emissive', [1, 0.95, 0.6], 0, 1);
  orb(d, 1.17, 1.115, 0, 0.075, { tall: 0.9, sides: 10, rows: 6 });
}

/** Ring of broken glass in the floor. Whoever stands behind it is safe from the heat. */
export function safeRing(x: number, z: number, r: number): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      const count = 72;
      for (let row = 0; row < 2; row++)
        for (let k = 0; k < count; k++) {
          enamel(
            d,
            toneOf(HUES[Math.floor(((k + row * 4) / count) * 10) % 10]!, rng.range(0.5, 1.5)),
          );
          const put = (s: number, t: number): Vec3 => {
            const a = ((k + 0.5 + s * 0.43) / count) * TAU;
            const q = r + (row + t) * 0.11;
            return [Math.cos(a) * q, 0.005, Math.sin(a) * q];
          };
          const e = (): number => rng.range(-0.2, 0.1);
          d.quad(
            put(1, 0.06),
            put(1 + e(), 0.94 + e() / 3),
            put(-1 - e() / 2, 0.94),
            put(-1, 0.06),
          );
        }
    },
  };
}

/** Table of iron with a stone top, on which hot glass gets round. Grains of colour lie ready. */
export function marver(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.34, hz: 0.6, top: 0.84 },
    draw(d, rng) {
      iron(d);
      for (const a of [-0.27, 0.27])
        for (const b of [-0.52, 0.52]) slab(d, a, 0, b, 0.028, 0.77, 0.028, 0, FLAT);
      slab(d, 0, 0.2, 0, 0.26, 0.225, 0.52, 0, FLAT);
      slab(d, 0, 0.74, 0, 0.3, 0.77, 0.56, 0, FLAT);
      d.use('limestone', [0.62, 0.72, 0.76], 0.05, 0.4);
      slab(d, 0, 0.77, 0, 0.34, 0.84, 0.6, 0, { bevel: 0.012 });
      const y = 0.842;
      for (const [k, tint] of [HUES[6]!, HUES[1]!, HUES[4]!].entries())
        for (let i = 0; i < 26; i++) {
          enamel(d, toneOf(tint, rng.range(0.7, 1.7)));
          const [a, b] = [-0.2 + k * 0.12 + rng.range(-0.035, 0.035), rng.range(-0.5, 0.05)];
          const s = rng.range(0.006, 0.012);
          d.quad(
            [a - s, y, b - s],
            [a - s * 0.6, y, b + s],
            [a + s, y, b + s * 0.7],
            [a + s, y, b - s],
          );
        }
      pipe(d, [0.1, y + 0.012, -0.95], [0.16, y + 0.03, 0.42]);
      d.use('emissive', [1, 0.72, 0.3], 0, 0.5);
      orb(d, 0.162, y + 0.04, 0.44, 0.045, { sides: 9, rows: 5 });
      for (const [k, b] of [-0.34, 0, 0.32].entries()) {
        enamel(d, [0.9, 0.9, 0.85]);
        turned(
          d,
          [0, 0.225, b],
          [
            [0.1, 0],
            [0.13, 0.13],
            [0.12, 0.13],
            [0.1, 0.09],
          ],
          12,
        );
        shards(d, rng, [0, 0.31, b], 0.11, HUES[k * 3]!, 12);
      }
    },
  };
}

/** The bench of the blower with a vase that is not finished. `way` is the side of the vase. */
export const workBench = (x: number, z: number, turn: number, tint: Vec3, way: 1 | -1): Piece => ({
  x,
  z,
  turn,
  large: true,
  solid: { hx: 0.2, hz: 0.6, top: 0.46, walkable: true },
  more: [
    { x: 0.31, z: 0.62, hx: 0.68, hz: 0.05, top: 0.8 },
    { x: 0.31, z: -0.62, hx: 0.68, hz: 0.05, top: 0.8 },
    { x: 0.22, z: 0.86, hx: 0.38, hz: 0.18, top: 0.6 },
  ],
  glow: { x: 0.62, y: 1, z: way * 1.05, power: 0.7 },
  draw(d) {
    blowerBench(d, [0.16, 0.42, 0.52]);
    onBench(d, tint, way, 1.1);
  },
});

/** Long box in which finished glass cools down for a night. Its back stands at x = 0. */
export function coolingOven(x: number, z: number, turn: number, tint: Vec3): Piece {
  const [deep, half, tall] = [0.72, 0.95, 1.06];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d, rng) {
      matt(d, tint);
      slab(d, deep / 2, 0.1, 0, deep / 2, tall, half, 0, { bevel: 0.02 });
      iron(d);
      slab(d, deep / 2, 0, 0, deep / 2 - 0.06, 0.1, half - 0.06, 0, FLAT);
      for (const s of [-1, 1]) {
        matt(d, shade(tint, 1.35));
        slab(d, deep, 0.24, s * 0.46, 0.014, 0.9, 0.42, 0, { bevel: 0.006 });
        brass(d);
        rod(d, [deep + 0.035, 0.78, s * 0.2], [deep + 0.035, 0.78, s * 0.66], 0.012, 6);
        // A small pane shows that it is warm inside.
        heat(d.at(deep + 0.0148, 0, s * 0.46, 0), 0, 0.42, archLine(0.13, 0.22), 0.45);
      }
      enamel(d, [0.93, 0.92, 0.86]);
      const dial = d.at(deep + 0.004, 0.97, 0, 0);
      const face = Array.from({ length: 14 }, (_, k): Vec2 => {
        const a = (k / 14) * TAU;
        return [Math.cos(a) * 0.045, Math.sin(a) * 0.045];
      });
      cut(dial, { o: [0, 0, 0], right: [0, 0, -1], up: [0, 1, 0] }, face, 0.008);
      matt(d, [0.7, 0.1, 0.06]);
      strokes(
        dial,
        { o: [0.009, 0, 0], right: [0, 0, -1], up: [0, 1, 0] },
        [
          [
            [0, 0],
            [0.02, 0.028],
          ],
          bow(0, 0, 0.036, 0.3, 2.8),
        ],
        0.002,
      );
      for (let k = 0; k < 9; k++) {
        const what = MIXED[(k * 3) % 8]!;
        vessel(
          d,
          what,
          0.36 + (k % 2 ? 0.13 : -0.13),
          tall,
          -0.8 + k * 0.2,
          TALL[what] * rng.range(1, 1.3),
          k % 3 ? CLEAR : HUES[(k * 2) % 10]!,
          { sides: 9, sheen: 0.4 },
        );
      }
    },
  };
}

export const pipes = (x: number, z: number, turn: number, half: number, count: number): Piece => ({
  x,
  z,
  turn,
  more: [{ x: 0.07, z: 0, hx: 0.08, hz: half, top: 1.5 }],
  draw: (d) => pipeRack(d, half, count),
});
