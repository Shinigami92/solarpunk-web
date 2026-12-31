import { basket, orb, rod, rope, slab, unit } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { circle, floating, water } from './bath-pools.ts';
import { EVEN, LEMON, PEAT } from './bath-spring.ts';
import { basinBowl, foldedTowels, LINEN, times } from './bath-things.ts';
import { bundle } from './seeds-crops.ts';
import { shade } from './seeds-plants.ts';
import { ribbon } from './study-marsh.ts';

/** Work and rest in the wetlands: the mixing table, warm benches, foot baths and a hammock. */

/** Table on which peat, chamomile and salt are mixed. Whoever works there stands behind it. */
export function mixing(room: Room, x: number, z: number, turn: number): Piece {
  const [hx, hz, top] = [0.36, 1.05, 0.88];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top },
    glow: { y: 1.7, power: 1.5 },
    draw(d, rng) {
      wood(d, 0.35);
      slab(d, 0, top - 0.06, 0, hx, top, hz, 0, { bevel: 0.014 });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          d.tube(
            [
              [a * (hx - 0.07), top - 0.05, b * (hz - 0.13)],
              [a * (hx - 0.05), 0, b * (hz - 0.09)],
            ],
            0.035,
            7,
          );
      slab(d, 0, 0.24, 0, hx - 0.09, 0.27, hz - 0.16, 0, { bevel: 0.006 });
      // Three big bowls: what goes into the water
      const goods: readonly [Vec3, number][] = [
        [[0.1, 0.06, 0.035], 0.17],
        [[0.92, 0.72, 0.26], 0.15],
        [[0.95, 0.93, 0.9], 0.13],
      ];
      goods.forEach(([tint, r], k) => {
        const b = 0.66 - k * 0.4;
        wood(d, k * 0.3);
        basinBowl(d, 0.1, top, b, r, tint);
        if (k === 0) return;
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4;
          const q = r * 0.62 * Math.sqrt(i / 9);
          if (k === 2) {
            // Crystals of salt
            d.use('ceramic', [0.96, 0.94, 0.92], 0, 0.3);
            slab(
              d,
              0.1 + Math.cos(a) * q,
              top + r * 0.5,
              b + Math.sin(a) * q,
              0.013,
              top + r * 0.72,
              0.012,
              a,
              { bevel: 0.003 },
            );
          } else
            floating(
              d,
              rng,
              top + r * 0.68,
              1,
              () => [0.1 + Math.cos(a) * q, b + Math.sin(a) * q],
              0.026,
              [0.96, 0.95, 0.9],
              [0.95, 0.68, 0.1],
            );
        }
      });
      // Mortar, bottles and lemons
      d.use('limestone', [0.9, 0.88, 0.84], 0.1, 0.3);
      basinBowl(d, -0.14, top, 0.05, 0.085, [0.62, 0.66, 0.3]);
      wood(d, 0.7);
      rod(d, [-0.14, top + 0.06, 0.05], [-0.07, top + 0.2, 0.11], 0.012, 6);
      basket(d, 0.02, top, -0.62, 0.11, 0.17, 0.11, { sides: 14, rows: 4 });
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4;
        const q = 0.1 * Math.sqrt(k / 9);
        d.use('ceramic', shade(rng, LEMON, 0.1), 0.05, 0.3);
        orb(
          d,
          0.02 + Math.cos(a) * q,
          top + 0.12 + 0.03 * (1 - k / 9),
          -0.62 + Math.sin(a) * q,
          0.036,
          { tall: 1.15, sides: 8, rows: 5 },
        );
      }
      for (const [a, b, tint] of [
        [-0.2, 0.42, [0.3, 0.42, 0.2]],
        [-0.22, 0.55, [0.62, 0.4, 0.14]],
        [-0.17, -0.25, [0.2, 0.36, 0.4]],
      ] as const) {
        d.use('ceramic', tint, 0.05, 0.3);
        lathe(
          d,
          a,
          b,
          [
            [0.036, top],
            [0.04, top + 0.01],
            [0.04, top + 0.12],
            [0.014, top + 0.16],
            [0.014, top + 0.19],
          ],
          9,
          { plain: true },
        );
        wood(d, 0.3);
        lathe(
          d,
          a,
          b,
          [
            [0.012, top + 0.19],
            [0.014, top + 0.21],
            [0, top + 0.212],
          ],
          7,
          { plain: true },
        );
      }
      // Below: a tub, towels and more peat
      sack(d, rng, 0, 0.27, 0.55, 0.18, 0.34, [0.16, 0.1, 0.06]);
      foldedTowels(d, rng, 0, 0.27, -0.2, 5, [LINEN, [0.62, 0.52, 0.34], [0.5, 0.56, 0.4]]);
      basket(d, 0, 0.27, -0.66, 0.15, 0.2, 0.24, { sides: 14, rows: 5 });
      // Chamomile and mint dry on a pole above the table.
      const high = 2.5;
      rope(d);
      for (const b of [-0.8, 0.8])
        d.tube(
          [
            [0, high, b],
            [0, room.height, b],
          ],
          0.006,
          4,
        );
      wood(d, 0.5);
      rod(d, [0, high, -1.0], [0, high, 1.0], 0.016, 6);
      for (let k = 0; k < 8; k++) {
        const tints: readonly Vec3[] = [
          [0.95, 0.86, 0.5],
          [0.92, 0.9, 0.8],
          [0.4, 0.5, 0.26],
        ];
        bundle(d.at(0, high, -0.86 + k * 0.245, k), rng, rng.range(0.34, 0.46), tints[k % 3]!);
      }
    },
  };
}

/** Two tiers of warm wood along a wall, with cushions, a bucket and a ladle. */
export function tiers(x: number, z: number, turn: number, half: number): Piece {
  const [low, high] = [0.45, 0.9];
  const [first, second] = [0.62, 0.62];
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: second / 2, z: 0, hx: second / 2, hz: half, top: high, walkable: true },
      { x: second + first / 2, z: 0, hx: first / 2, hz: half, top: low, walkable: true },
    ],
    draw(d, rng) {
      const board = (a: number, y: number, k: number): void => {
        d.use('beam', [1.08, 0.88, 0.66], 0.12, (k * 0.37) % 1);
        slab(d, a, y - 0.035, 0, 0.068, y, half, 0, { bevel: 0.008, shift: k });
      };
      for (let k = 0; k < 4; k++) {
        board(0.09 + k * 0.148, high, k);
        board(second + 0.08 + k * 0.148, low, k + 5);
      }
      d.use('beam', [0.8, 0.62, 0.45], 0.12, 0.4, 0.8);
      const stands = Math.max(2, Math.round(half * 1.3));
      for (let k = 0; k <= stands; k++) {
        const b = -half + 0.05 + (k / stands) * (half * 2 - 0.1);
        slab(d, second + first - 0.06, 0, b, 0.03, low - 0.035, 0.03, 0, { bevel: 0 });
        slab(d, second - 0.03, 0, b, 0.03, high - 0.035, 0.03, 0, { bevel: 0 });
      }
      for (const y of [0.12, 0.24])
        slab(d, second + first - 0.05, y, 0, 0.01, y + 0.06, half - 0.03, 0, { bevel: 0 });
      for (const y of [0.56, 0.7])
        slab(d, second - 0.02, y, 0, 0.01, y + 0.06, half - 0.03, 0, { bevel: 0 });
      // Rest for the back
      for (const y of [1.12, 1.3, 1.48]) {
        d.use('beam', [1.08, 0.88, 0.66], 0.12, y % 1);
        slab(d, 0.03, y, 0, 0.012, y + 0.12, half - 0.05, 0, { bevel: 0.005 });
      }
      const cushions: readonly Vec3[] = [
        [0.62, 0.5, 0.26],
        [0.42, 0.5, 0.34],
        [0.84, 0.8, 0.68],
        [0.6, 0.3, 0.16],
      ];
      const count = Math.round(half * 1.6);
      for (let k = 0; k < count; k++) {
        const b = -half + ((k + 0.5) / count) * half * 2 + rng.range(-0.1, 0.1);
        d.use('fabric', cushions[k % 4]!, 0.1, k % 2 ? 0.05 : 0.1);
        const up = k % 2 === 0;
        slab(
          d,
          up ? 0.32 : second + 0.3,
          up ? high : low,
          b,
          0.2,
          (up ? high : low) + 0.055,
          0.22,
          rng.range(-0.1, 0.1),
          { bevel: 0.024 },
        );
      }
      // Bucket with a ladle, and rolled towels
      bucketAt(d, second + 0.34, low, half - 0.3, 0.13, 0.24);
      foldedTowels(d, rng, 0.3, high, -half + 0.3, 4, [LINEN, [0.62, 0.52, 0.34]]);
    },
  };
}

/** Wooden bucket with a handle of rope and a ladle in it. */
export function bucketAt(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tall: number,
  tint: Vec3 = [0.72, 0.98, 0.76],
): void {
  wood(d, 0.5);
  const n = 12;
  lathe(
    d,
    x,
    z,
    [
      [r * 0.84, y],
      [r, y + tall],
      [r * 0.9, y + tall],
      [r * 0.88, y + tall * 0.7],
    ],
    n,
  );
  brass(d);
  for (const h of [0.2, 0.75]) {
    const q = r * (0.845 + 0.16 * h);
    lathe(
      d,
      x,
      z,
      [
        [q + 0.001, y + tall * h],
        [q + 0.005, y + tall * h + 0.003],
        [q + 0.006, y + tall * h + 0.024],
        [q + 0.002, y + tall * h + 0.027],
      ],
      n,
      { plain: true },
    );
  }
  water(d.at(x, 0, z, 0), circle(r * 0.89, n), 0, y + tall * 0.75, { ...EVEN, tint, rows: 1 });
  rope(d);
  d.tube(
    curve(
      [
        [x, y + tall, z - r * 0.95],
        [x + 0.05, y + tall + r * 0.75, z],
        [x, y + tall, z + r * 0.95],
      ],
      7,
    ),
    0.008,
    5,
  );
}

/** Bench at a window, with tubs for tired feet in front of it. */
export function footBaths(x: number, z: number, turn: number, half: number): Piece {
  const seats = Math.round((half * 2) / 0.72);
  const at = (k: number): number => half - ((k + 0.5) / seats) * half * 2;
  return {
    x,
    z,
    turn,
    solid: { hx: 0.24, hz: half, top: 0.46, walkable: true },
    more: Array.from({ length: seats }, (_, k) => ({
      x: 0.55,
      z: at(k),
      hx: 0.19,
      hz: 0.19,
      top: 0.24,
      walkable: true,
    })),
    draw(d, rng) {
      for (let k = 0; k < 3; k++) {
        d.use('beam', [1.02, 0.82, 0.6], 0.12, k * 0.3);
        slab(d, -0.155 + k * 0.155, 0.415, 0, 0.073, 0.46, half, 0, { bevel: 0.01, shift: k });
      }
      d.use('beam', [0.8, 0.62, 0.45], 0.12, 0.6);
      for (const b of [-half + 0.14, 0, half - 0.14])
        slab(d, 0, 0, b, 0.2, 0.415, 0.035, 0, { bevel: 0.01 });
      for (let k = 0; k < seats; k++) {
        const b = at(k);
        wood(d, k * 0.21);
        lathe(
          d,
          0.55,
          b,
          [
            [0.165, 0],
            [0.195, 0.22],
            [0.195, 0.235],
            [0.172, 0.235],
            [0.166, 0.16],
          ],
          18,
          { sharp: true },
        );
        brass(d);
        lathe(
          d,
          0.55,
          b,
          [
            [0.176, 0.05],
            [0.181, 0.053],
            [0.184, 0.078],
            [0.18, 0.081],
          ],
          18,
          { plain: true },
        );
        const tint: Vec3 = k % 3 === 1 ? PEAT : k % 3 ? [0.72, 0.98, 0.76] : [1.9, 0.92, 0.3];
        water(d.at(0.55, 0, b, 0), circle(0.17, 18), 0, 0.175, { ...EVEN, tint, rows: 1 });
        floating(
          d,
          rng,
          0.176,
          6,
          () => [0.55 + rng.range(-0.1, 0.1), b + rng.range(-0.1, 0.1)],
          0.024,
          [0.96, 0.95, 0.9],
          [0.95, 0.68, 0.1],
        );
        d.use('fabric', k % 2 ? [0.62, 0.52, 0.34] : LINEN, 0.1, k % 2 ? 0.1 : 0.05);
        slab(d, 0, 0.46, b, 0.2, 0.485, 0.24, 0, { bevel: 0.011 });
      }
    },
  };
}

/** Boots of the farmers, who come straight from the fields. */
export function boots(d: Draft, x: number, z: number, turn: number, tint: Vec3): void {
  const own = d.at(x, 0, z, turn);
  for (const side of [-1, 1]) {
    own.use('ceramic', tint, 0.15, 0.3);
    const b = side * 0.075;
    lathe(
      own,
      -0.04,
      b,
      [
        [0.05, 0.02],
        [0.05, 0.13],
        [0.055, 0.32 + side * 0.01],
        [0.049, 0.32 + side * 0.01],
        [0.046, 0.2],
      ],
      10,
      { plain: true },
    );
    orb(own, 0.045, 0.048, b, 0.052, { tall: 0.85, sides: 9, rows: 5 });
    orb(own, 0, 0.055, b, 0.052, { tall: 0.95, sides: 9, rows: 5 });
    own.use('plaster', times(tint, 0.35), 0.2, 0.3);
    slab(own, 0.005, 0, b, 0.1, 0.022, 0.05, 0, { bevel: 0.008 });
  }
}

/** Folding screen of woven reeds, behind which people change. */
export function screen(x: number, z: number, turn: number): Piece {
  const [half, tall] = [0.42, 1.72];
  const leaves = [-1, 0, 1].map((k) => ({ x: k ? 0.17 : 0, z: k * half * 1.86, turn: k * -0.42 }));
  return {
    x,
    z,
    turn,
    large: true,
    more: leaves.map((leaf) => ({ ...leaf, hx: 0.03, hz: half, top: tall })),
    draw(outer, rng) {
      for (const leaf of leaves) {
        const d = outer.at(leaf.x, 0, leaf.z, leaf.turn);
        wood(d, 0.4);
        for (const b of [-half, half]) slab(d, 0, 0, b, 0.018, tall, 0.018, 0, { bevel: 0.004 });
        for (const y of [0.12, 0.95, tall - 0.06])
          slab(d, 0, y, 0, 0.012, y + 0.04, half, 0, { bevel: 0 });
        const count = 30;
        for (let k = 0; k < count; k++) {
          const b = -half + 0.03 + ((k + 0.5) / count) * (half * 2 - 0.06);
          const tone = rng.range(0.78, 1.15);
          d.use('plaster', [0.72 * tone, 0.58 * tone, 0.34 * tone], 0.1, 0.4);
          d.tube(
            [
              [rng.range(-0.004, 0.004), 0.16, b],
              [0, 0.6, b],
              [rng.range(-0.004, 0.004), tall - 0.06, b],
            ],
            0.0125,
            4,
          );
        }
        rope(d);
        for (const y of [0.4, 0.68, 1.2, 1.44])
          for (const s of [-1, 1])
            d.tube(
              [
                [s * 0.014, y, -half + 0.02],
                [s * 0.014, y, half - 0.02],
              ],
              0.005,
              4,
            );
      }
    },
  };
}

/** Hammock of striped cloth that hangs from two beams. It runs along z. */
export function hammock(room: Room, x: number, z0: number, z1: number, tint: Vec3): Piece {
  const [middle, reach] = [(z0 + z1) / 2, (z1 - z0) / 2];
  const long = reach * 0.62;
  const top = room.height - 0.2;
  const sag = (s: number): number => 0.52 + 0.62 * s * s;
  return {
    x,
    z: middle,
    solid: { hx: 0.34, hz: long * 0.72, bottom: 0.3, top: 0.72 },
    draw(d, rng) {
      const [across, rows] = [8, 14];
      const cloth = (way: number): void => {
        d.use('fabric', tint, 0.1, 0.1);
        d.grid(across, rows, false, (i, j, p) => {
          const s = (j / rows) * 2 - 1;
          const u = ((i / across) * 2 - 1) * way;
          const wide = 0.46 * Math.sqrt(1 - 0.86 * s * s);
          p[0] = Math.sin(u * 1.1) * wide;
          p[1] = sag(s) + 0.26 * (1 - s * s * 0.8) * u * u + way * -0.004;
          p[2] = s * long;
          p[3] = u * 0.5;
          p[4] = s * long;
        });
      };
      cloth(-1);
      cloth(1);
      rope(d);
      for (const side of [-1, 1]) {
        const ring: Vec3 = [0, sag(1) + 0.42, side * (long + 0.36)];
        for (let k = 0; k < 7; k++) {
          const u = (k / 6) * 2 - 1;
          d.tube([[Math.sin(u * 1.1) * 0.17, sag(1) + 0.05 * u * u, side * long], ring], 0.004, 3);
        }
        d.tube([ring, [0, top, side * reach]], 0.012, 5);
        d.tube(
          Array.from({ length: 9 }, (_, k): Vec3 => {
            const a = ((k % 8) / 8) * TAU;
            return [Math.cos(a) * 0.13, room.height - 0.12 + Math.sin(a) * 0.1, side * reach];
          }),
          0.012,
          5,
        );
      }
      d.use('fabric', [0.9, 0.82, 0.62], 0.1, 0.05);
      slab(d, 0, sag(0.66) + 0.05, long * 0.66, 0.18, sag(0.66) + 0.15, 0.13, 0, { bevel: 0.045 });
      // Fringe on both sides
      for (const side of [-1, 1])
        for (let k = 0; k < 26; k++) {
          const s = ((k + 0.5) / 26) * 1.7 - 0.85;
          const e: Vec3 = [
            side * Math.sin(1.1) * 0.46 * Math.sqrt(1 - 0.86 * s * s),
            sag(s) + 0.26 * (1 - s * s * 0.8),
            s * long,
          ];
          ribbon(
            d,
            [
              e,
              [e[0] + side * 0.012, e[1] - 0.06, e[2]],
              [e[0] + side * 0.01, e[1] - 0.12 - rng.range(0, 0.02), e[2]],
            ],
            unit([0, 0, 1]),
            () => 0.012,
            () => [0.86, 0.78, 0.6],
          );
        }
    },
  };
}
