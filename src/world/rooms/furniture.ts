import { bookRow, pot } from '../street/goods.ts';
import { chalk, fine, orb, plank, rod, slab, slate, strokes } from '../street/craft.ts';
import { brass, glow, wood } from '../street/kinds.ts';
import { disc, drawLeaf, lathe, TAU } from '../street/shapes.ts';
import { ACCENTS, chair, setTable } from '../street/small.ts';
import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import type { Person, Piece, Room } from './room.ts';

/** Furniture that several kinds of rooms use. Every piece looks along x. */

export const PLASTER: Vec3 = [0.95, 0.9, 0.8];

/** Somebody on one of the chairs of a round table. */
export function guest(x: number, z: number, chairs: number, turn: number, seat: number): Person {
  const [a, cx, cz] = around(chairs, 0.72)[seat % chairs]!;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return { x: x + cx * c - cz * s, z: z + cx * s + cz * c, turn: turn + a, does: 'sit' };
}

/** Round table with chairs around it, and what the last guests left on it. */
export function table(x: number, z: number, chairs: number, turn: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.34, hz: 0.34, top: 0.75 },
    more: around(chairs, 0.72).map(([a, cx, cz]) => ({
      x: cx,
      z: cz,
      turn: a,
      hx: 0.2,
      hz: 0.2,
      top: 0.86,
    })),
    draw(d, rng) {
      d.use('iron', [0.62, 0.68, 0.66], 0.35, 0.4);
      lathe(
        d,
        0,
        0,
        [
          [0.24, 0],
          [0.235, 0.022],
          [0.07, 0.06],
          [0.036, 0.12],
          [0.034, 0.66],
          [0.12, 0.715],
        ],
        16,
        { plain: true },
      );
      brass(d);
      lathe(
        d,
        0,
        0,
        [
          [0.35, 0.708],
          [0.386, 0.713],
          [0.386, 0.743],
          [0.374, 0.7465],
        ],
        26,
      );
      wood(d, rng.next());
      disc(d, 0, 0.746, 0, 0.3755, 26);
      setTable(d, rng);
      const soft = rng.chance(0.6) ? rng.pick(ACCENTS) : undefined;
      for (const [a, cx, cz] of around(chairs, 0.72))
        chair(d.at(cx, 0, cz, a), 0, rng.range(-0.2, 0.2), tint, soft);
    },
  };
}

/** Chairs in a circle, each looking at its middle: angle and place. */
const around = (count: number, r: number): [number, number, number][] =>
  Array.from({ length: count }, (_, k) => {
    const a = (k / count) * TAU;
    return [a + Math.PI, Math.cos(a) * r, Math.sin(a) * r];
  });

/** Lamp that hangs from the ceiling: a flower of glazed clay with a bulb. */
export function pendant(
  room: Room,
  x: number,
  z: number,
  low: number,
  tint: Vec3,
  power = 2.6,
): Piece {
  const top = room.height - (low > room.height - 0.4 ? 0 : 0.02);
  return {
    x,
    z,
    glow: { y: low - 0.12, power },
    draw(d) {
      d.use('iron', [0.3, 0.3, 0.32], 0.1, 0.3);
      d.tube(
        [
          [0, low + 0.2, 0],
          [0, top, 0],
        ],
        0.006,
        5,
      );
      brass(d);
      lathe(
        d,
        0,
        0,
        [
          [0.05, top - 0.035],
          [0.055, top],
        ],
        12,
      );
      lathe(
        d,
        0,
        0,
        [
          [0.03, low + 0.14],
          [0.036, low + 0.2],
          [0.012, low + 0.24],
        ],
        12,
      );
      const petals = (a: number, t: number): number => 1 + 0.07 * (1 - t) * Math.cos(a * 7);
      d.use('ceramic', tint, 0.05, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [0.21, low - 0.03],
          [0.19, low + 0.03],
          [0.12, low + 0.11],
          [0.035, low + 0.16],
        ],
        28,
        { plain: true, shape: petals },
      );
      // The inside is pale and shines.
      d.use('emissive', [1, 0.86, 0.66], 0, 0.12);
      lathe(
        d,
        0,
        0,
        [
          [0.034, low + 0.155],
          [0.117, low + 0.106],
          [0.187, low + 0.027],
          [0.21, low - 0.03],
        ],
        28,
        { plain: true, shape: (a, t) => petals(a, 1 - t) },
      );
      glow(d);
      orb(d, 0, low + 0.01, 0, 0.045, { tall: 1.25, sides: 12, rows: 7 });
    },
  };
}

/** Rug with a border. Two of them never lie at the same height. */
export function rug(x: number, z: number, hx: number, hz: number, tint: Vec3, level = 0): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      const y = 0.007 + level * 0.004;
      const flat = (a: number, b: number, h: number): void =>
        d.quad([-a, h, -b], [-a, h, b], [a, h, b], [a, h, -b]);
      d.use('fabric', tint, 0.1, 0.05);
      slab(d, 0, 0, 0, hx, y, hz, 0, { bevel: 0.003 });
      d.use('fabric', rng.pick(ACCENTS), 0.1, 0.1);
      flat(hx - 0.09, hz - 0.09, y + 0.0015);
      d.use('fabric', [tint[0] * 0.8, tint[1] * 0.8, tint[2] * 0.8], 0.1, 0.62);
      flat(hx - 0.15, hz - 0.15, y + 0.003);
    },
  };
}

/** Large leaves on bending stems, in a glazed pot. */
export function houseplant(x: number, z: number, size: number, rngTint: Vec3, y = 0): Piece {
  const r = 0.17 * size + 0.03;
  return {
    x,
    z,
    y,
    ...(y === 0 ? { solid: { hx: r, hz: r, top: 0.9 * size } } : {}),
    draw(d, rng) {
      const tall = 0.32 * size;
      pot(d, 0, 0, 0, r, tall, rngTint);
      const count = Math.round(9 + 6 * size);
      const tone = rng.range(0.8, 1.15);
      for (let k = 0; k < count; k++) {
        const t = k / count;
        const angle = k * 2.4 + rng.range(-0.3, 0.3);
        const lift = (0.95 - 0.7 * t) * size;
        const reach = (0.1 + 0.3 * t) * size;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const foot: Vec3 = [c * 0.02, tall * 0.88, s * 0.02];
        const end: Vec3 = [c * reach, tall + lift, s * reach];
        d.use('planter', [0.42, 0.62, 0.3], 0.1, 0.3, 0.8);
        d.tube(
          [foot, [c * reach * 0.35, tall + lift * 0.6, s * reach * 0.35], end],
          0.007 * size,
          4,
        );
        const leaf = {
          x: end[0],
          y: end[1],
          z: end[2],
          angle,
          length: rng.range(0.26, 0.38) * size,
          width: rng.range(0.15, 0.22) * size,
          rise: 0.03 * size,
          tip: -0.13 * size,
        };
        const green = (g: number) => (): void =>
          void d.use('ceramic', [0.13 * g * tone, 0.36 * g, 0.1 * g], 0.05, rng.next(), 0.95);
        drawLeaf(d, leaf, 4, 6, 0.003, green(rng.range(0.85, 1.2)), green(1.35));
      }
    },
  };
}

/** Picture in a frame. It hangs on a wall behind it. */
export function picture(
  x: number,
  y: number,
  z: number,
  turn: number,
  wide: number,
  high: number,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, rng.next());
      for (const [cy, cz, hy, hz] of [
        [high / 2 - 0.015, 0, 0.015, wide / 2],
        [-high / 2 + 0.015, 0, 0.015, wide / 2],
        [0, wide / 2 - 0.015, high / 2 - 0.03, 0.015],
        [0, -wide / 2 + 0.015, high / 2 - 0.03, 0.015],
      ] as const)
        slab(d, 0.014, cy - hy, cz, 0.014, cy + hy, hz);
      // Hills below a sun, in colours that go together
      const at = (u: number, v: number, o: number): Vec3 => [
        o,
        (v - 0.5) * (high - 0.06),
        (0.5 - u) * (wide - 0.06),
      ];
      d.use('plaster', [0.93, 0.84, 0.68], 0.05, 0.4);
      d.quad(at(0, 0, 0.006), at(1, 0, 0.006), at(1, 1, 0.006), at(0, 1, 0.006));
      const sun = rng.range(0.25, 0.75);
      d.use('plaster', rng.pick(ACCENTS), 0.05, 0.4);
      const middle = at(sun, 0.66, 0.0075);
      const rim = Array.from({ length: 18 }, (_, k): Vec3 => {
        const a = (k / 18) * TAU;
        return [
          0.0075,
          middle[1] + Math.sin(a) * high * 0.15,
          middle[2] - Math.cos(a) * high * 0.15,
        ];
      });
      for (let k = 0; k < 18; k++) triangle(d, middle, rim[k]!, rim[(k + 1) % 18]!);
      for (let layer = 0; layer < 3; layer++) {
        d.use('plaster', rng.pick(ACCENTS).map((v) => v * (0.8 - layer * 0.2)) as never, 0.05, 0.4);
        const phase = rng.range(0, 6);
        const hill = (u: number): number =>
          0.5 - layer * 0.14 + 0.09 * Math.sin(u * 5 + phase) + 0.03 * Math.sin(u * 11 + phase);
        const o = 0.009 + layer * 0.0015;
        for (let k = 0; k < 14; k++) {
          const [u0, u1] = [k / 14, (k + 1) / 14];
          triangle(d, at(u0, 0, o), at(u1, 0, o), at(u1, hill(u1), o));
          triangle(d, at(u0, 0, o), at(u1, hill(u1), o), at(u0, hill(u0), o));
        }
      }
    },
  };
}

/** Flat triangle that faces x. */
function triangle(d: Draft, a: Vec3, b: Vec3, c: Vec3): void {
  const i = d.vertex(...a, 1, 0, 0, a[2], a[1]);
  d.vertex(...b, 1, 0, 0, b[2], b[1]);
  d.vertex(...c, 1, 0, 0, c[2], c[1]);
  d.out.triangle(i, i + 1, i + 2);
}

export interface Shelves {
  /** Half its width, its depth and its height. */
  half: number;
  deep: number;
  tall: number;
  /** Heights of the boards that carry something. */
  levels: readonly number[];
  /** Fills one compartment: its board, from side to side. */
  fill(d: Draft, rng: Random, level: number, from: number, to: number): void;
}

/** Shelves whose back stands at x = 0. */
export function shelves(
  x: number,
  z: number,
  turn: number,
  { half, deep, tall, levels, fill }: Shelves,
): Piece {
  const parts = Math.max(1, Math.round((half * 2) / 0.95));
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: tall },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      d.use('beam', [0.86, 0.66, 0.47], 0.12, 0.6, 0.6);
      d.quad([0.012, 0.06, half], [0.012, 0.06, -half], [0.012, tall, -half], [0.012, tall, half]);
      for (const y of [0.06, ...levels.filter((l) => l > 0.1), tall]) {
        wood(d, (y * 0.71) % 1);
        slab(d, deep / 2, y - 0.028, 0, deep / 2, y, half);
      }
      for (let k = 0; k <= parts; k++) {
        const at = -half + (k / parts) * half * 2;
        wood(d, 0.4);
        slab(d, deep / 2, 0, at, deep / 2 + 0.004, tall + 0.012, 0.015);
        if (k === parts) continue;
        fine(d, () => {
          for (const level of levels)
            fill(d, rng, level, at + 0.022, at + (half * 2) / parts - 0.022);
        });
      }
    },
  };
}

/** Books from side to side, with a gap here and there. */
export const books =
  (deep: number, tall = 0.26) =>
  (d: Draft, rng: Random, level: number, from: number, to: number): void => {
    const end = rng.chance(0.3) ? from + (to - from) * rng.range(0.5, 0.85) : to;
    bookRow(d, rng, deep * 0.52, level, from, end, tall);
  };

/** A long counter with a wooden top. Its front looks along x. */
export function counter(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.36, hz: half, top: 1.05 },
    draw(d) {
      d.use('terracotta', [tint[0] * 1.5, tint[1] * 1.5, tint[2] * 1.5], 0.05, 0.3, 0.9);
      d.quad([0.3, 0.1, half], [0.3, 0.1, -half], [0.3, 1, -half], [0.3, 1, half]);
      d.use('beam', [0.8, 0.6, 0.42], 0.12, 0.3, 0.8);
      slab(d, 0, 0, 0, 0.27, 0.1, half - 0.03);
      wood(d, 0.35);
      for (const side of [-1, 1]) slab(d, 0, 0.1, side * (half - 0.02), 0.31, 1, 0.02);
      slab(d, -0.28, 0.1, 0, 0.02, 1, half - 0.04);
      const posts = Math.max(1, Math.round(half / 0.6));
      for (let k = 1; k < posts * 2; k++)
        slab(d, 0.306, 0.1, -half + (k / (posts * 2)) * half * 2, 0.01, 1, 0.022);
      wood(d, 0.15);
      slab(d, 0.02, 1, 0, 0.38, 1.045, half + 0.03, 0, { bevel: 0.012 });
      brass(d);
      const rail = 0.4;
      rod(d, [rail, 0.17, -half + 0.05], [rail, 0.17, half - 0.05], 0.014, 8);
      for (const at of [-half + 0.15, 0, half - 0.15])
        rod(d, [0.3, 0.17, at], [rail, 0.17, at], 0.01, 6);
    },
  };
}

/** Deep armchair or, if it is wide, a sofa. */
export function sofa(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.4, hz: half + 0.12, top: 0.45, walkable: true },
    more: [{ x: -0.32, z: 0, hx: 0.1, hz: half + 0.12, top: 0.86 }],
    draw(d, rng) {
      wood(d, 0.5);
      for (const a of [-0.3, 0.3])
        for (const b of [-half, half]) slab(d, a, 0, b, 0.022, 0.16, 0.022);
      d.use('fabric', tint, 0.1, 0.1, 0.9);
      slab(d, 0, 0.14, 0, 0.38, 0.3, half + 0.02, 0, { bevel: 0.03 });
      const seats = Math.max(1, Math.round((half * 2) / 0.65));
      for (let k = 0; k < seats; k++) {
        const b = -half + ((k + 0.5) / seats) * half * 2;
        const h = half / seats - 0.012;
        slab(d, 0.05, 0.3, b, 0.33, 0.44, h, 0, { bevel: 0.045, shift: k });
        plank(d, [-0.21, 0.42, b], [-0.32, 0.86, b], h * 2, 0.15, [1, 0.25, 0], { bevel: 0.045 });
      }
      for (const side of [-1, 1])
        slab(d, -0.01, 0.16, side * (half + 0.06), 0.36, 0.58, 0.06, 0, { bevel: 0.04 });
      d.use('fabric', rng.pick(ACCENTS), 0.1, 0.05);
      const b = rng.chance(0.5) ? half - 0.2 : -half + 0.2;
      plank(d, [-0.07, 0.45, b], [-0.16, 0.77, b], 0.34, 0.12, [1, 0.3, 0], { bevel: 0.05 });
    },
  };
}

/** Slate with a frame of wood. The chalk drawing comes from `lines`. */
export function board(
  x: number,
  y: number,
  z: number,
  turn: number,
  wide: number,
  high: number,
  lines: (rng: Random) => readonly (readonly (readonly [number, number])[])[],
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.012, -high / 2, 0, 0.012, high / 2, wide / 2, 0, { bevel: 0.004 });
      slate(d);
      const [h, w] = [high / 2 - 0.035, wide / 2 - 0.035];
      d.quad([0.0255, -h, w], [0.0255, -h, -w], [0.0255, h, -w], [0.0255, h, w]);
      chalk(d);
      strokes(d, { o: [0.0255, 0, 0], right: [0, 0, -1], up: [0, 1, 0] }, lines(rng), 0.0045);
    },
  };
}

/** Lines that look like writing from some distance. */
export function writing(
  rng: Random,
  left: number,
  y: number,
  long: number,
  size = 0.03,
): (readonly [number, number])[][] {
  const words: (readonly [number, number])[][] = [];
  let x = left;
  while (x < left + long - size * 2) {
    const letters = rng.int(3, 7);
    const word: [number, number][] = [];
    for (let k = 0; k <= letters * 2; k++)
      word.push([
        x + k * size * 0.32,
        y +
          (k % 2
            ? size * rng.range(0.35, rng.chance(0.25) ? 1.5 : 0.8)
            : rng.range(-0.1, 0.1) * size),
      ]);
    words.push(word);
    x += letters * size * 0.64 + size * 0.9;
  }
  return words;
}

/** Upholstered bench along a wall. Its back stands at x = 0. */
export function wallBench(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.26, hz: half, top: 0.46, walkable: true },
    draw(outer, rng) {
      const d = outer.at(-0.26, 0, 0, 0);
      wood(d, 0.3);
      slab(d, 0.24, 0, 0, 0.2, 0.36, half - 0.02);
      slab(d, 0.25, 0.36, 0, 0.25, 0.39, half);
      d.use('fabric', tint, 0.1, 0.05, 0.9);
      const count = Math.max(1, Math.round((half * 2) / 0.8));
      for (let k = 0; k < count; k++) {
        const b = -half + ((k + 0.5) / count) * half * 2;
        const h = half / count - 0.008;
        slab(d, 0.27, 0.39, b, 0.22, 0.47, h, 0, { bevel: 0.03 });
        slab(d, 0.045, 0.52, b, 0.045, 0.98, h, 0, { bevel: 0.03 });
      }
      for (let k = 0; k < count; k++) {
        if (rng.chance(0.45)) continue;
        d.use('fabric', rng.pick(ACCENTS), 0.1, rng.next() * 0.4);
        const b = -half + ((k + 0.5) / count) * half * 2 + rng.range(-0.15, 0.15);
        plank(d, [0.2, 0.47, b], [0.12, 0.8, b], 0.36, 0.11, [1, 0.25, 0], { bevel: 0.045 });
      }
    },
  };
}

/** Pot on three cords, with long shoots over its rim. It hangs from the ceiling or a beam. */
export function hangingPlant(room: Room, x: number, z: number, y: number, tint: Vec3): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      pot(d, 0, y, 0, 0.13, 0.17, tint);
      d.use('plaster', [0.72, 0.56, 0.36], 0.2, 0.4);
      const top = room.height - 0.02;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU;
        const [c, s] = [Math.cos(a) * 0.138, Math.sin(a) * 0.138];
        d.tube(
          [
            [c, y + 0.15, s],
            [c * 0.5, y + 0.45, s * 0.5],
            [0, y + 0.72, 0],
          ],
          0.004,
          4,
        );
      }
      d.tube(
        [
          [0, y + 0.7, 0],
          [0, top, 0],
        ],
        0.005,
        4,
      );
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4 + rng.range(-0.2, 0.2);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const long = rng.range(0.15, 0.85);
        const r = rng.range(0.14, 0.24);
        const at = (t: number): Vec3 => [
          c * r * Math.min(1, t * 3),
          y + 0.18 + 0.05 * Math.sin(Math.min(1, t * 3) * 3) - long * Math.max(0, t - 0.25),
          s * r * Math.min(1, t * 3),
        ];
        const g = rng.range(0.8, 1.2);
        const green = (): void => void d.use('ceramic', [0.16 * g, 0.4 * g, 0.12 * g], 0.05, 0.3);
        green();
        d.tube([at(0), at(0.2), at(0.45), at(1)], 0.004, 4);
        const leaves = Math.round(2 + long * 9);
        for (let i = 0; i < leaves; i++) {
          const [lx, ly, lz] = at((i + 0.6) / leaves);
          const size = rng.range(0.055, 0.085);
          drawLeaf(
            d,
            {
              x: lx,
              y: ly,
              z: lz,
              angle: a + (i % 2 ? 0.9 : -0.9),
              length: size * 1.35,
              width: size,
              rise: 0.008,
              tip: -0.03,
            },
            2,
            4,
            0.002,
            green,
            green,
          );
        }
      }
    },
  };
}

/** Small lamp on a wall: a shell that throws its light up and down. */
export function sconce(x: number, y: number, z: number, turn: number, power = 0.9): Piece {
  return {
    x,
    y,
    z,
    turn,
    glow: { x: 0.16, y: 0, power },
    draw(d) {
      brass(d);
      slab(d, 0.012, -0.07, 0, 0.012, 0.07, 0.035);
      d.tube(
        [
          [0.02, 0, 0],
          [0.09, 0, 0],
        ],
        0.009,
        6,
      );
      glow(d);
      orb(d, 0.12, 0, 0, 0.06, { tall: 1.25, sides: 14, rows: 8 });
    },
  };
}
