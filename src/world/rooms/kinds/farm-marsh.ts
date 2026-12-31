import type { Random } from '../../random.ts';
import { basket, orb, rod, rope, slab, strokes } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { boots } from './bath-rest.ts';
import { carp, cress, crop, fullBowl, loam, pad } from './farm-things.ts';
import { CREAM, flat, glaze, matt, shade, turned } from './home-things.ts';
import { chives, herb } from './seeds-crops.ts';
import { chip, fern, leaf, ROUND, shade as vary, stalk, trailing } from './seeds-plants.ts';

/** What grows, hangs and lies around in the house at the pond. */

export const DUCK: Vec3 = [0.12, 0.4, 0.38];
export const RUST: Vec3 = [0.74, 0.32, 0.14];
export const STRAW: Vec3 = [0.86, 0.68, 0.36];
const ash = (d: Draft, tone = 1, seed = 0.3): void =>
  void d.use('beam', [0.86 * tone, 0.8 * tone, 0.7 * tone], 0.15, seed);

type Green = (d: Draft, rng: Random) => void;

/** Blades of grass that lean out of one place. */
function tuft(
  d: Draft,
  rng: Random,
  count: number,
  tall: number,
  wide: number,
  tint: Vec3,
  lean = 0.4,
): void {
  for (let k = 0; k < count; k++)
    chip(d, vary(rng, tint, 0.2), {
      at: [Math.cos(k * 2.4) * 0.02, 0, Math.sin(k * 2.4) * 0.02],
      angle: k * 2.4 + rng.range(-0.3, 0.3),
      long: tall * rng.range(0.75, 1.1),
      wide,
      lift: 1.52 - lean * rng.range(0.2, 1),
      bend: 0.9,
    });
}

/** Eleven kinds of green, from the highest box to the lowest one. */
export const GREENS: readonly Green[] = [
  // Flowering rush, straight and dark
  (d, rng) => {
    for (let k = 0; k < 20; k++) {
      const [a, b] = [Math.sin(k * 2.4) * 0.12, -0.24 + (k / 19) * 0.48];
      const tall = rng.range(0.3, 0.5);
      stalk(
        d,
        [
          [a, 0, b],
          [a + rng.range(-0.03, 0.03), tall, b + rng.range(-0.03, 0.03)],
        ],
        (t) => 0.0065 - 0.004 * t,
        [0.12, 0.34, 0.16],
      );
      if (k % 5 === 2) {
        matt(d, [0.46, 0.26, 0.12]);
        orb(d, a, tall, b, 0.014, { sides: 6, rows: 4, tall: 1.4 });
      }
    }
  },
  // Mint
  (d, rng) => {
    for (const b of [-0.18, 0, 0.18])
      herb(d.at(b * 0.2, 0, b, b * 9), rng, 0.27, [0.22, 0.52, 0.26], 5);
  },
  // Rice with ripe ears
  (d, rng) => {
    for (const b of [-0.18, 0.02, 0.2]) {
      const own = d.at(0.03 * Math.sign(b), 0, b, b * 11);
      tuft(own, rng, 9, 0.44, 0.022, [0.44, 0.6, 0.18], 0.6);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.6;
        const tip: Vec3 = [Math.cos(a) * 0.15, 0.36, Math.sin(a) * 0.15];
        stalk(
          own,
          curve([[0, 0, 0], [Math.cos(a) * 0.05, 0.36, Math.sin(a) * 0.05], tip], 4),
          0.003,
          [0.56, 0.58, 0.2],
        );
        chip(own, [0.86, 0.66, 0.24], {
          at: tip,
          angle: a,
          long: 0.13,
          wide: 0.036,
          lift: -0.5,
          bend: 1,
        });
      }
    }
  },
  // Taro: large leaves on long stems
  (d, rng) => {
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const tall = rng.range(0.2, 0.4);
      const top: Vec3 = [c * 0.1, tall, s * 0.16];
      stalk(
        d,
        curve([[c * 0.02, 0, s * 0.05], [c * 0.05, tall * 0.7, s * 0.12], top], 4),
        0.006,
        [0.36, 0.42, 0.2],
      );
      leaf(d, vary(rng, [0.14, 0.42, 0.2], 0.12), {
        at: [top[0] - c * 0.05, top[1] + 0.03, top[2] - s * 0.05],
        angle: a,
        long: rng.range(0.2, 0.27),
        wide: 0.19,
        lift: -0.3,
        bend: 0.7,
        cut: ROUND,
      });
    }
  },
  // Watercress, which also hangs over the edge
  (d, rng) => {
    for (const b of [-0.15, 0.13]) cress(d.at(-0.02, 0, b, b), rng, 0.15, 34, 0.09);
    trailing(d.at(-0.12, 0.02, 0, 0), rng, 0.08, 0.26, [0.3, 0.58, 0.18], 5);
  },
  // Fern
  (d, rng) => {
    for (const b of [-0.13, 0.15]) fern(d.at(0, 0, b, b * 5), rng, 0.56);
  },
  // Chard with stalks in three colours
  (d, rng) => {
    for (let k = 0; k < 6; k++)
      crop(d.at((k % 2) * 0.16 - 0.08, 0, -0.22 + k * 0.088, k), rng, 'chard');
  },
  // Sweet flag, broad and pale
  (d, rng) => {
    for (const b of [-0.18, 0, 0.18])
      tuft(
        d.at(0, 0, b, b * 7),
        rng,
        8,
        0.42,
        0.036,
        b ? [0.3, 0.56, 0.2] : [0.62, 0.7, 0.36],
        0.5,
      );
  },
  // Chives with their purple heads
  (d, rng) => {
    for (const b of [-0.17, 0.02, 0.19]) chives(d.at(0, 0, b, b * 3), rng, 0.28);
  },
  // Water spinach
  (d, rng) => {
    for (let k = 0; k < 6; k++)
      crop(d.at((k % 2) * 0.17 - 0.085, 0, -0.22 + k * 0.088, k), rng, k % 3 ? 'spinach' : 'red');
  },
  // Moneywort, the lowest one, almost back in the water
  (d, rng) => {
    cress(d.at(0, 0, 0, 0), rng, 0.17, 26, 0.05);
    for (const b of [-0.18, 0.18])
      trailing(d.at(-0.08, 0.02, b, 0), rng, 0.1, 0.3, [0.5, 0.66, 0.16], 6);
  },
];

/** Boards on the gravel, so that everybody comes to the pond with dry feet. */
export function jetty(
  parts: readonly (readonly [x: number, z: number, long: number, half: number, turn: number])[],
): Piece {
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d, rng) {
      parts.forEach(([x, z, long, half, turn], part) => {
        const o = d.at(x, 0, z, turn);
        const count = Math.round((long * 2) / 0.17);
        for (let k = 0; k < count; k++) {
          const a = -long + ((k + 0.5) / count) * long * 2;
          const tone = rng.range(0.82, 1.12);
          d.use('timber', [1.02 * tone, 0.98 * tone, 0.86 * tone], 0.2, rng.next());
          const y = 0.022 + part * 0.002;
          slab(
            o,
            a,
            0.001,
            rng.range(-0.02, 0.02),
            long / count - 0.006,
            y,
            half + rng.range(-0.03, 0.02),
            0,
            flat,
          );
        }
      });
    },
  };
}

/** Lamp in an old trap for eels. */
export function trapLamp(room: Room, x: number, z: number, low: number, power: number): Piece {
  const [r, tall] = [0.17, 0.52];
  return {
    x,
    z,
    glow: { y: low - 0.05, power },
    draw(d) {
      const line = (t: number): number =>
        r * (t < 0.18 ? 0.82 + t : 1 - 0.72 * ((t - 0.18) / 0.82) ** 1.6);
      const n = 14;
      matt(d, [0.62, 0.43, 0.22]);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        d.tube(
          Array.from({ length: 6 }, (_, j): Vec3 => {
            const t = j / 5;
            return [Math.cos(a) * line(t), low + t * tall, Math.sin(a) * line(t)];
          }),
          0.0055,
          3,
        );
      }
      for (const t of [0, 0.18, 0.4, 0.62, 0.82, 1])
        d.tube(hoop(0, low + t * tall, 0, line(t) + 0.004, 14), t === 0 ? 0.011 : 0.007, 4);
      d.use('emissive', [1, 0.76, 0.42], 0, 0.9);
      orb(d, 0, low + 0.17, 0, 0.062, { sides: 10, rows: 7, tall: 1.2 });
      rope(d);
      d.tube(
        [
          [0, low + tall, 0],
          [0, room.height, 0],
        ],
        0.007,
        4,
      );
    },
  };
}

/** Table at the door with bowls of cress. Whoever leaves takes one along. */
export function cressTable(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.33, hz: half, top: 0.78 },
    draw(d, rng) {
      ash(d, 1, 0.4);
      for (const s of [-1, 1]) {
        slab(d, s * 0.165, 0.735, 0, 0.16, 0.78, half, 0, { bevel: 0.01, shift: s });
        for (const b of [-half + 0.2, half - 0.2])
          rod(d, [s * 0.27, 0, b], [s * 0.2, 0.74, b], 0.028, 7);
      }
      slab(d, 0, 0.2, 0, 0.23, 0.225, half - 0.16, 0, flat);
      const glazes: readonly Vec3[] = [DUCK, CREAM, RUST, [0.36, 0.52, 0.62], STRAW];
      let k = 0;
      for (let b = -half + 0.2; b < half - 0.12; b += 0.27)
        for (const a of [-0.15, 0.15]) {
          if (k++ === 5) continue;
          const o = d.at(a + rng.range(-0.02, 0.02), 0.78, b + (a > 0 ? 0.06 : 0), k);
          const r = rng.range(0.088, 0.108);
          const y = fullBowl(o, 0, 0, 0, r, glazes[k % 5]!, [0.16, 0.13, 0.08]);
          cress(o.at(0, y - 0.012, 0, 0), rng, r * 0.94, 26, 0.055);
        }
      // Bundles that are ready to go, in a wet cloth
      for (const [i, b] of [-half + 0.5, 0.1, half - 0.5].entries()) {
        const o = d.at(0, 0.225, b, 0.2 * i);
        basket(o, 0, 0, 0, 0.15, 0.2, 0.16, { sides: 14, rows: 4 });
        cress(o.at(0, 0.12, 0, 0), rng, 0.17, 30, 0.07);
      }
      // Heart on a slate: for you
      const o = d.at(0.06, 0.78, half - 0.16, 0.25);
      matt(o, [0.1, 0.13, 0.12]);
      slab(o, 0, 0, 0, 0.012, 0.21, 0.13, 0, { bevel: 0.004 });
      matt(o, [0.95, 0.93, 0.86]);
      const heart = Array.from({ length: 19 }, (_, i): Vec2 => {
        const t = (i / 18) * TAU;
        return [
          0.0042 * 16 * Math.sin(t) ** 3,
          0.12 +
            0.0042 *
              (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
        ];
      });
      strokes(o, { o: [0.0135, 0, 0], right: [0, 0, -1], up: [0, 1, 0] }, [heart], 0.005);
    },
  };
}

/** Strokes for every bunch of cress, one row for each morning. */
export const mornings = (rng: Random): Vec2[][] => {
  const lines: Vec2[][] = [];
  for (let row = 0; row < 6; row++) {
    const y = 0.3 - row * 0.115;
    const count = [17, 18, 18, 21, 20, row][row]!;
    lines.push([
      [-0.33, y - 0.02],
      [-0.3, y + 0.03],
      [-0.27, y - 0.02],
      [-0.3, y + 0.005],
      [-0.33, y - 0.02],
    ]);
    for (let k = 0; k < count; k++) {
      const u = -0.2 + k * 0.021 + Math.floor(k / 5) * 0.014;
      if (k % 5 === 4)
        lines.push([
          [u - 0.095, y - 0.024],
          [u - 0.008, y + 0.034],
        ]);
      else
        lines.push([
          [u, y - 0.03 + rng.range(-0.004, 0.004)],
          [u + rng.range(-0.004, 0.006), y + 0.04],
        ]);
    }
  }
  return lines;
};

/** Landing nets, a trap and waders on pegs, with a row of boots below. */
export function netWall(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.17, z: 0, hx: 0.17, hz: half, top: 0.36 }],
    draw(d, rng) {
      ash(d, 0.9, 0.2);
      slab(d, 0.018, 1.92, 0, 0.018, 2.0, half, 0, { bevel: 0.005 });
      slab(d, 0.17, 0, 0, 0.17, 0.05, half, 0, { bevel: 0.008 });
      const nets = [
        [-half + 0.32, 0.25, 1.45, DUCK],
        [-half + 0.98, 0.2, 1.6, RUST],
        [-half + 1.55, 0.27, 1.4, [0.24, 0.3, 0.36]],
      ] as const;
      for (const [b, r, y, tint] of nets) {
        wood(d, (b * 3 + 9) % 1);
        rod(d, [0.05, y + r - 0.03, b], [0.05, Math.min(2.62, y + r + 1.05), b], 0.016, 7);
        rod(d, [0, 1.96, b - 0.02], [0.08, 1.98, b - 0.02], 0.012, 5);
        d.tube(hoop(0.05, y, b, r, 20, [0, 0, 1], [0, 1, 0]), 0.012, 5);
        // The bag of the net hangs down flat on the wall.
        matt(d, tint);
        const bag = (u: number, v: number): Vec2 => [
          Math.sin(u * 1.45) * r * (1 - v * 0.55),
          -Math.cos(u * 1.45) * r * (1 - v) * 0.2 - v * r * 2.3,
        ];
        const lines: Vec2[][] = [];
        for (let k = -4; k <= 4; k++) {
          lines.push(
            Array.from({ length: 7 }, (_, i) =>
              bag(Math.max(-1, Math.min(1, k / 4 + i * 0.09)), i / 6),
            ),
          );
          lines.push(
            Array.from({ length: 7 }, (_, i) =>
              bag(Math.max(-1, Math.min(1, k / 4 - i * 0.09)), i / 6),
            ),
          );
        }
        lines.push([bag(-1, 1), bag(0, 1), bag(1, 1)]);
        strokes(d, { o: [0.045, y, b], right: [0, 0, -1], up: [0, 1, 0] }, lines, 0.0035);
      }
      // Oilskins in two sizes
      for (const [b, tall, tint] of [
        [half - 0.95, 1.0, [0.9, 0.62, 0.12]],
        [half - 0.35, 0.74, DUCK],
      ] as const) {
        d.sheet(
          14,
          5,
          0.02,
          (i, j, p) => {
            const u = i / 14 - 0.5;
            const t = j / 5;
            const wide = t > 0.9 ? 0.2 : 0.44 - t * 0.06;
            p.set([
              0.1 + 0.05 * Math.cos(u * Math.PI) + 0.012 * Math.sin(u * 26),
              1.9 - tall * (1 - t),
              b - u * wide,
            ]);
          },
          () => glaze(d, tint),
          () => glaze(d, shade(tint, 0.7)),
        );
        for (const s of [-1, 1]) {
          glaze(d, shade(tint, 0.92));
          d.tube(
            [
              [0.12, 1.85, b + s * 0.14],
              [0.14, 1.6, b + s * 0.23],
              [0.13, 1.9 - tall * 0.62, b + s * 0.24],
            ],
            (t) => 0.05 - 0.008 * t,
            7,
          );
        }
        matt(d, [0.3, 0.2, 0.12]);
        rod(d, [0, 1.96, b], [0.13, 1.98, b], 0.012, 5);
      }
      const tints: readonly Vec3[] = [
        [0.12, 0.3, 0.22],
        RUST,
        [0.16, 0.24, 0.36],
        [0.86, 0.6, 0.14],
        [0.13, 0.14, 0.15],
      ];
      const places = Math.floor((half * 2) / 0.42);
      for (let k = 0; k < places; k++)
        boots(
          d.at(0, 0.05, 0, 0),
          0.18,
          -half + 0.24 + k * 0.42,
          rng.range(-0.15, 0.15),
          tints[k % 5]!,
        );
    },
  };
}

/** A flat boat that has found a new trade: it is full of soil, and vegetables sail in it. */
export function gardenBoat(x: number, z: number, turn: number, half: number): Piece {
  const wide = 0.43;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: wide - 0.02, hz: half - 0.12, top: 0.6 },
    draw(d, rng) {
      const width = (t: number): number => wide * (0.34 + 0.66 * Math.sin(Math.PI * t) ** 0.55);
      const rim = (t: number): number => 0.58 + 0.17 * Math.abs(t * 2 - 1) ** 3;
      const keel = (t: number): number => 0.16 + 0.3 * Math.abs(t * 2 - 1) ** 4;
      const side = [-1, -0.94, -0.82, 0, 0.82, 0.94, 1];
      const planks: readonly Vec3[] = [[0.9, 0.86, 0.74], DUCK, DUCK, RUST];
      d.use('plaster', [1, 1, 1], 0.1, 0.4);
      const at =
        (inside: boolean) =>
        (i: number, j: number, p: Float64Array): void => {
          const t = j / 16;
          const s = side[inside ? 6 - i : i]!;
          const edge = Math.abs(s);
          const high = edge < 0.8 ? 0 : (edge - 0.82) / 0.18;
          const w = (width(t) - (inside ? 0.025 : 0)) * (0.74 + 0.26 * high);
          p.set([
            Math.sign(s) * w * (edge < 0.8 ? 0 : 1),
            keel(t) + (rim(t) - keel(t)) * high,
            half - t * half * 2,
            s,
            t * 2,
          ]);
        };
      d.grid(6, 16, false, at(false), (i) => planks[[0, 1, 3, 3, 3, 1, 0][i]!]!);
      d.use('plaster', [0.5, 0.42, 0.32], 0.1, 0.4);
      d.grid(6, 16, false, at(true));
      wood(d, 0.4);
      for (const s of [-1, 1])
        d.tube(
          Array.from({ length: 17 }, (_, j): Vec3 => [
            s * width(j / 16),
            rim(j / 16),
            half - (j / 16) * half * 2,
          ]),
          0.022,
          5,
        );
      for (const s of [-1, 1]) {
        slab(d, 0, rim(0) - 0.1, s * half, width(0), rim(0) + 0.02, 0.025, 0, flat);
        ash(d, 0.8, 0.5);
        slab(d, 0, 0, s * half * 0.55, 0.4, 0.17, 0.07, 0, { bevel: 0.01 });
        wood(d, 0.4);
      }
      loam(d);
      const y = 0.53;
      d.grid(1, 14, false, (i, j, p) => {
        const t = 0.05 + (j / 14) * 0.9;
        p.set([
          (i * 2 - 1) * (width(t) - 0.03),
          y + 0.02 * Math.sin(j * 2),
          half - t * half * 2,
          i,
          t,
        ]);
      });
      const kinds = [
        'green',
        'chard',
        'red',
        'leek',
        'green',
        'carrot',
        'spinach',
        'chard',
      ] as const;
      const rows = Math.round((half * 2 - 0.5) / 0.2);
      for (let k = 0; k <= rows; k++) {
        const b = half - 0.25 - (k / rows) * (half * 2 - 0.5);
        const w = width(0.5 - b / half / 2) - 0.1;
        const n = w > 0.27 ? 3 : 2;
        for (let i = 0; i < n; i++)
          crop(
            d.at(-w * 0.8 + (i / (n - 1)) * w * 1.6, y, b, rng.range(0, 6)),
            rng,
            kinds[(k >> 1) % 8]!,
          );
      }
      // A mast with a flag of cloth, so that it still knows the wind
      ash(d, 0.95, 0.7);
      rod(d, [0, 0.4, half * 0.62], [0, 1.62, half * 0.62], 0.018, 6);
      d.sheet(
        6,
        2,
        0.004,
        (i, j, p) => {
          const t = i / 6;
          p.set([
            Math.sin(t * 5) * 0.03,
            1.36 + (j / 2) * 0.24 * (1 - t) + t * 0.12,
            half * 0.62 - t * 0.42,
            t,
            j * 0.2,
          ]);
        },
        () => d.use('fabric', RUST, 0.1, 0.05),
        () => d.use('fabric', shade(RUST, 0.85), 0.1, 0.05),
      );
    },
  };
}

/** Barrel in which the small fish wait until the pond outside is deep enough again. */
export function nursery(x: number, z: number, r: number, tall: number): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: r * 0.92, hz: r * 0.92, top: tall },
    draw(d, rng) {
      ash(d, 0.86, (r * 7) % 1);
      turned(
        d,
        0,
        0,
        0,
        [
          [r * 0.86, 0],
          [r * 0.98, tall * 0.35],
          [r, tall * 0.6],
          [r * 0.93, tall],
          [r * 0.84, tall],
          [r * 0.85, tall - 0.06],
        ],
        24,
      );
      matt(d, [0.2, 0.22, 0.22]);
      for (const [t, q] of [
        [0.12, 0.915],
        [0.45, 1.0],
        [0.84, 0.965],
      ] as const)
        turned(
          d,
          0,
          tall * t,
          0,
          [
            [q * r + 0.002, 0],
            [q * r + 0.012, 0.004],
            [q * r + 0.012, 0.036],
            [q * r + 0.002, 0.04],
          ],
          24,
        );
      glaze(d, [0.05, 0.2, 0.17]);
      const y = tall - 0.05;
      face(
        d,
        Array.from({ length: 20 }, (_, k): Vec3 => [
          Math.cos((k / 20) * TAU) * r * 0.86,
          y,
          Math.sin((k / 20) * TAU) * r * 0.86,
        ]),
        0,
        1,
        0,
      );
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4;
        const q = r * 0.62 * Math.sqrt((k + 0.4) / 7);
        carp(
          d.at(Math.cos(a) * q, y, Math.sin(a) * q, a * 1.7),
          rng,
          rng.range(0.075, 0.12),
          k + 1,
        );
      }
      for (let k = 0; k < 3; k++)
        pad(
          d.at(
            Math.cos(k + r * 9) * r * 0.6,
            y + 0.003 + k * 0.001,
            Math.sin(k + r * 9) * r * 0.6,
            k * 2,
          ),
          0.065,
          1 + k * 0.1,
        );
    },
  };
}

/** Carp of cloth that swims below the beams. */
export function clothCarp(
  room: Room,
  x: number,
  y: number,
  z: number,
  turn: number,
  long: number,
  tint: Vec3,
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d) {
      const n = 12;
      const rows = 12;
      const bend = (t: number): number => 0.09 * Math.sin(t * 5.5) * t * long;
      const girth = (t: number): number =>
        long * (0.075 + 0.055 * Math.sin(Math.PI * Math.min(1, t * 1.5)) - 0.055 * t);
      d.use('fabric', [1, 1, 1], 0.1, 0.05);
      const pale: Vec3 = [0.95, 0.92, 0.84];
      const paint = (i: number, j: number): Vec3 => {
        const up = Math.sin((-(i % n) / n) * TAU);
        if (j < 2) return up > -0.5 ? shade(tint, 0.8) : pale;
        if (up < -0.6) return pale;
        return (i + j) % 2
          ? tint
          : [tint[0] * 0.6 + 0.36, tint[1] * 0.6 + 0.34, tint[2] * 0.6 + 0.3];
      };
      for (const inside of [false, true])
        d.grid(
          n,
          inside ? 3 : rows,
          true,
          (i, j, p) => {
            const t = (inside ? 3 - j : j) / rows;
            const a = (-(i % n) / n) * TAU;
            const r = girth(t);
            p.set([
              (0.5 - t) * long,
              y + Math.sin(a) * r * 1.15 - 0.12 * t * t * long,
              Math.cos(a) * r * (1 - t * 0.5) + bend(t),
              0.1,
              t,
            ]);
          },
          inside ? () => shade(pale, 0.7) : paint,
        );
      const e = [(0.5 - 1) * long, y - 0.12 * long, bend(1)] as const;
      for (const s of [1, -1]) {
        d.use('fabric', shade(tint, 0.85), 0.1, 0.05);
        const tail: Vec3[] = [
          [e[0] + 0.02 * long, e[1] + 0.06 * long, e[2]],
          [e[0] - 0.22 * long, e[1] + 0.15 * long, e[2] - 0.05],
          [e[0] - 0.12 * long, e[1], e[2] - 0.02],
          [e[0] - 0.22 * long, e[1] - 0.16 * long, e[2] - 0.05],
          [e[0] + 0.02 * long, e[1] - 0.06 * long, e[2]],
        ];
        face(d, s > 0 ? tail : tail.map(([a, b, c]): Vec3 => [a, b, c - 0.002]), 0, 0, s);
        // Eyes: white, with a dark ring
        const at = 0.42 * long;
        const r = girth(0.08) * 0.98;
        for (const [q, tone, out] of [
          [0.036, CREAM, 0.004],
          [0.021, [0.06, 0.07, 0.09], 0.007],
        ] as const) {
          matt(d, tone);
          face(
            d,
            Array.from({ length: 12 }, (_, k): Vec3 => [
              at + Math.cos((k / 12) * TAU) * q * long,
              y + 0.02 * long + Math.sin((k / 12) * TAU) * q * long,
              s * (r + out) + bend(0.08),
            ]),
            0,
            0,
            s,
          );
        }
      }
      rope(d);
      d.tube(hoop(0.5 * long, y, 0, girth(0) + 0.004, 14, [0, 1, 0], [0, 0, 1]), 0.008, 4);
      for (const s of [-1, 1])
        rod(d, [0.5 * long, y, s * girth(0)], [0.5 * long - 0.05, room.height, 0], 0.003, 3);
      rod(
        d,
        [-0.2 * long, y + girth(0.7), bend(0.7)],
        [-0.2 * long, room.height, bend(0.7)],
        0.003,
        3,
      );
    },
  };
}
