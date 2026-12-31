import type { Random } from '../../random.ts';
import { iron, orb, rod, rubber, slab, strokes } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { around, circle, foam, overflow, ripple, tileBand, water } from './bath-pools.ts';
import { ENAMEL, LIME, TOMATO } from './farm-field.ts';
import { carp, fullBowl, head, loam, morning, pad, pipe, valve } from './farm-things.ts';
import {
  CREAM,
  cutlery,
  flat,
  glaze,
  matt,
  panel,
  plate,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { herb, tomato } from './seeds-crops.ts';
import { shade as vary } from './seeds-plants.ts';
import { cycle, wheel } from './workshop-cycle.ts';
import { mug, UP } from './workshop-things.ts';

/** The heart of the farm at the market: its fish, the pump, the mushrooms and the table. */

/** Round basin with fish. Two rings of lettuce turn their heads to the room above it. */
export function carousel(room: Room, x: number, z: number, r: number): Piece {
  const [top, level] = [0.54, 0.45];
  const rings = [
    { q: r - 0.42, y: 1.18, leaf: 0.17 },
    { q: r - 0.82, y: 1.92, leaf: 0.18 },
  ] as const;
  const roof = 2.62;
  return {
    x,
    z,
    large: true,
    more: [0, 1, 2, 3].map((k) => ({
      x: 0,
      z: 0,
      turn: (k / 8) * TAU,
      hx: r + 0.03,
      hz: r * 0.42,
      top,
    })),
    glow: { y: 1.7, power: 1.5 },
    draw(d, rng) {
      const ring = circle(r, 40);
      matt(d, [0.8, 0.82, 0.76]);
      around(d, ring, [
        [0, 0],
        [0, top - 0.05],
      ]);
      const [leaf, white, deep]: Vec3[] = [LIME, ENAMEL, [0.1, 0.32, 0.3]];
      tileBand(d, ring, 0, [0.03, top - 0.05], 0.115, (i, j) => {
        if (j === 3) return deep;
        // Waves of tiles run around it.
        const wave = 1.1 + 1.2 * Math.sin((i / 8) * TAU);
        return vary(rng, j < wave ? deep : j < wave + 1 ? leaf! : white!, 0.08);
      });
      wood(d, 0.4);
      around(d, ring, [
        [0, top - 0.05],
        [0.045, top - 0.045],
        [0.045, top],
        [-0.12, top],
        [-0.12, level - 0.03],
      ]);
      water(d, ring, 0.12, level, { r: r - 0.12, tint: [0.86, 1, 0.92] });
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4 + 0.3;
        const q = (0.42 + 0.5 * ((k * 0.37) % 1)) * r;
        carp(
          d.at(Math.cos(a) * q, level, Math.sin(a) * q, a + 1.57 + rng.range(-0.5, 0.5)),
          rng,
          rng.range(0.22, 0.38),
          k,
        );
      }
      for (let k = 0; k < 7; k++) {
        const a = 2.4 + k * 0.3 + (k > 3 ? 1.6 : 0);
        const q = r - 0.27 - (k % 2) * 0.13;
        pad(
          d.at(Math.cos(a) * q, level + k * 0.0011, Math.sin(a) * q, k * 1.9),
          rng.range(0.07, 0.12),
          rng.range(0.85, 1.25),
        );
      }

      // Posts, and the pipe in the middle that brings the water up
      matt(d, TOMATO);
      const post = rings[1].q + 0.17;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.5;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(d, [c * post, 0.2, s * post], [c * post, roof, s * post], 0.021, 8);
        for (const { q, y } of rings)
          rod(d, [c * post, y + 0.035, s * post], [c * q, y + 0.035, s * q], 0.012, 5);
        rod(d, [c * post, roof - 0.02, s * post], [0, roof - 0.02, 0], 0.014, 5);
      }
      pipe(
        d,
        [
          [0, 0.3, 0],
          [0, room.height - 0.32, 0],
        ],
        0.05,
        ENAMEL,
      );
      rings.forEach(({ q, y, leaf: size }, k) => {
        const w = 0.105;
        glaze(d, ENAMEL);
        turned(
          d,
          0,
          y,
          0,
          [
            [q - w, 0.11],
            [q - w * 0.8, 0],
            [q + w * 0.8, 0],
            [q + w, 0.11],
            [q + w - 0.014, 0.112],
          ],
          40,
        );
        loam(d);
        turned(
          d,
          0,
          y,
          0,
          [
            [q + w - 0.012, 0.1],
            [q - w + 0.012, 0.1],
          ],
          40,
        );
        const count = Math.round((TAU * q) / 0.225);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU;
          head(
            d.at(Math.cos(a) * q, y + 0.1, Math.sin(a) * q, a),
            rng,
            size * rng.range(0.9, 1.12),
            (i + k) % 4 === 0,
            7,
          );
        }
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + 0.5 + Math.PI / 4;
          rod(d, [0, y + 0.05, 0], [Math.cos(a) * q, y + 0.05, Math.sin(a) * q], 0.014, 5);
          // What the plants leave over falls back to the fish.
          const own = d.at(0, 0, 0, a);
          const low = k ? rings[0].y + 0.13 : level;
          const out = k ? 0.24 : 0.12;
          brass(own);
          rod(own, [q + w * 0.8, y + 0.045, 0], [q + w + 0.05, y + 0.035, 0], 0.016, 6);
          overflow(own, rng, [q + w + 0.05, y + 0.035, 0], 0.017, low, {
            reach: out,
            strands: 3,
          });
          if (k) continue;
          foam(own, rng, level, 3, (t) => [q + w + 0.15 + t * 0.04, (t - 0.5) * 0.08], 0.024);
          for (const wide of [0.08, 0.13]) ripple(own, q + w + 0.17, level, 0, wide);
        }
      });
      // A ring of light above each ring of plants
      for (const [q, y] of [
        [rings[0].q - 0.02, 1.74],
        [rings[1].q, roof - 0.06],
      ] as const) {
        glaze(d, LIME);
        d.tube(hoop(0, y + 0.02, 0, q, 36), 0.026, 6);
        morning(d);
        d.tube(hoop(0, y - 0.008, 0, q, 36), 0.014, 4);
        matt(d, TOMATO);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + 0.5;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          rod(d, [c * post, y + 0.02, s * post], [c * q, y + 0.02, s * q], 0.009, 4);
        }
      }
    },
  };
}

/** Bicycle on a stand. Its rear wheel turns the pump that lifts the water to all the fields. */
export function pumpBike(x: number, z: number, turn: number, ceiling: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0, z: 0, hx: 0.88, hz: 0.28, top: 1.1 },
      { x: -1.2, z: 0, hx: 0.3, hz: 0.26, top: 1.2 },
    ],
    draw(d) {
      const bike = d.at(0, 0.09, 0, 0);
      cycle(bike, { tint: SUN, low: true });
      // Stand with two feet, and a shoe for the front wheel
      matt(d, TOMATO);
      for (const s of [-1, 1]) {
        rod(d, [-0.5, 0.42, s * 0.09], [-0.72, 0.02, s * 0.24], 0.016, 6);
        rod(d, [-0.5, 0.42, s * 0.09], [-0.28, 0.02, s * 0.24], 0.016, 6);
        rod(d, [-0.76, 0.02, s * 0.24], [-0.24, 0.02, s * 0.24], 0.018, 6);
      }
      rod(d, [-0.72, 0.02, -0.24], [-0.72, 0.02, 0.24], 0.016, 6);
      wood(d, 0.5);
      slab(d, 0.53, 0, 0, 0.2, 0.08, 0.09, 0, { bevel: 0.01 });
      // The pump: a wheel with a belt, a cylinder and a round vessel for the air
      const [px, py] = [-1.22, 0.5];
      wood(d, 0.3);
      slab(d, px, 0, 0, 0.26, 0.09, 0.24, 0, { bevel: 0.01 });
      iron(d);
      for (const s of [-1, 1]) slab(d, px, 0.09, s * 0.1, 0.05, py, 0.018, 0, flat);
      wheel(d, [px, py, 0], [1, 0, 0], UP, 0.24, true);
      rubber(d);
      for (const s of [-1, 1])
        rod(d, [-0.5, 0.42 + s * 0.31, 0], [px, py + s * 0.235, 0], 0.007, 4);
      glaze(d, [0.08, 0.34, 0.32]);
      turned(
        d,
        px - 0.02,
        0.09,
        -0.17,
        [
          [0.075, 0],
          [0.07, 0.03],
          [0.055, 0.04],
          [0.055, 0.42],
          [0.09, 0.46],
          [0.1, 0.6],
          [0.07, 0.72],
          [0.03, 0.76],
        ],
        14,
      );
      brass(d);
      rod(d, [px, py + 0.12, 0.02], [px - 0.02, 0.62, -0.17], 0.012, 6);
      pipe(
        d,
        [
          [px - 0.02, 0.8, -0.17],
          [px - 0.02, ceiling - 0.24, -0.17],
        ],
        0.036,
        ENAMEL,
      );
      valve(d, px + 0.01, 1.45, -0.17, TOMATO);
      // Round dial: how much water one rider lifts
      brass(d);
      orb(d, px + 0.035, 1.14, -0.17, 0.062, { sides: 14, rows: 6 });
      // Bottle in its holder
      glaze(d, TEAL);
      rod(bike, [0.12, 0.42, 0], [0.22, 0.6, 0], 0.032, 9);
    },
  };
}

/** Chalk drawing: one hour on the bicycle is one head of lettuce. */
export const oneSalad = (): Vec2[][] => {
  const ring = (x: number, y: number, r: number, from = 0, to = TAU, n = 14): Vec2[] =>
    Array.from({ length: n + 1 }, (_, k): Vec2 => {
      const a = from + ((to - from) * k) / n;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r];
    });
  const [a, b] = [-0.36, -0.14];
  return [
    ring(a, 0.02, 0.075),
    ring(b, 0.02, 0.075),
    [
      [a, 0.02],
      [a + 0.07, 0.12],
      [b - 0.03, 0.13],
      [b, 0.02],
    ],
    [
      [a + 0.07, 0.12],
      [-0.255, 0.02],
      [b - 0.03, 0.13],
      [b - 0.045, 0.18],
      [b - 0.005, 0.19],
    ],
    [
      [a + 0.07, 0.12],
      [a + 0.055, 0.165],
    ],
    [
      [a + 0.025, 0.168],
      [a + 0.09, 0.168],
    ],
    [
      [a, 0.02],
      [-0.255, 0.02],
    ],
    [
      [0.0, 0.07],
      [0.08, 0.07],
    ],
    [
      [0.0, 0.035],
      [0.08, 0.035],
    ],
    ring(0.27, 0.03, 0.06, 0, TAU, 10),
    ...[0.2, 0.9, 1.6, 2.3, 3, 3.7, 4.4, 5.1, 5.8].map((q) =>
      ring(0.27 + Math.cos(q) * 0.075, 0.04 + Math.sin(q) * 0.07, 0.045, q - 1.5, q + 1.5, 6),
    ),
    // One hour
    [
      [-0.3, -0.17],
      [-0.27, -0.13],
      [-0.27, -0.22],
    ],
    [
      [-0.2, -0.13],
      [-0.2, -0.22],
    ],
    [
      [-0.2, -0.175],
      [-0.17, -0.165],
      [-0.165, -0.22],
    ],
    [
      [0.25, -0.17],
      [0.28, -0.13],
      [0.28, -0.22],
    ],
  ];
};

const CAPS: readonly Vec3[] = [
  [0.74, 0.7, 0.64],
  [0.86, 0.5, 0.48],
  [0.9, 0.72, 0.3],
  [0.42, 0.36, 0.34],
];

/** Oyster mushrooms that grow out of a block of old coffee. They look along x. */
function cluster(d: Draft, rng: Random, y: number, size: number, tint: Vec3): void {
  for (let k = 0; k < 5; k++) {
    const b = Math.sin(k * 2.4) * size * 0.8;
    const h = y + Math.cos(k * 2.4) * size * 0.65;
    const r = size * rng.range(0.5, 0.76);
    const out = r * rng.range(0.7, 1.1);
    matt(d, [0.92, 0.88, 0.8]);
    d.tube(
      [
        [-0.02, y, b * 0.3],
        [out, h, b],
      ],
      (t) => 0.008 + r * 0.16 * t,
      5,
    );
    glaze(d, vary(rng, tint, 0.14));
    orb(d, out, h + r * 0.08, b, r, { tall: 0.36, sides: 8, rows: 3 });
  }
}

/** Dark hut in a corner of the hall. Its shelves carry coffee from the cafés, and mushrooms on it. */
export function mushroomHut(x0: number, z0: number, deep: number, wide: number): Piece {
  const top = 2.3;
  return {
    x: x0,
    z: z0,
    large: true,
    glow: { x: 1.15, y: 1.75, z: wide / 2, power: 0.75 },
    more: [
      { x: deep / 2, z: wide, hx: deep / 2, hz: 0.04, top },
      { x: 0.22, z: wide / 2, hx: 0.22, hz: wide / 2 - 0.06, top: 1.95 },
      { x: 0.95, z: 0.2, hx: 0.4, hz: 0.2, top: 0.62 },
    ],
    draw(d, rng) {
      const dark = (k: number): void =>
        void d.use('timber', [0.4 + (k % 3) * 0.05, 0.36, 0.34], 0.2, (k * 0.31) % 1);
      const count = Math.round(deep / 0.21);
      for (let k = 0; k < count; k++) {
        dark(k);
        slab(d, ((k + 0.5) / count) * deep, 0, wide, deep / count / 2 - 0.004, top, 0.022, 0, flat);
      }
      for (let k = 0; k < 9; k++) {
        dark(k);
        slab(
          d,
          deep / 2,
          top,
          ((k + 0.5) / 9) * wide,
          deep / 2 + 0.05,
          top + 0.025,
          wide / 18 - 0.004,
          0,
          flat,
        );
      }
      wood(d, 0.2);
      slab(d, deep, top - 0.12, wide / 2, 0.03, top + 0.04, wide / 2 + 0.03, 0, { bevel: 0.006 });
      slab(d, deep, 0, wide, 0.03, top, 0.035, 0, { bevel: 0.006 });
      // Dark walls inside
      matt(d, [0.13, 0.12, 0.14]);
      panel(d, 0.012, 0, top, wide - 0.02, 0.01);
      d.quad([deep, 0, 0.012], [0, 0, 0.012], [0, top, 0.012], [deep, top, 0.012]);
      // A curtain of felt keeps the light out. It is drawn halfway.
      d.use('fabric', [0.2, 0.26, 0.24], 0.1, 0.05);
      d.sheet(
        22,
        1,
        0.01,
        (i, j, p) => {
          const t = i / 22;
          p.set([
            deep - 0.06 + Math.sin(t * 40) * 0.03,
            0.06 + (1 - j) * (top - 0.18),
            wide * (0.62 + 0.36 * t),
            t,
            j,
          ]);
        },
        () => d.use('fabric', [0.2, 0.28, 0.26], 0.1, 0.05),
        () => d.use('fabric', [0.16, 0.22, 0.2], 0.1, 0.05),
      );
      for (const [row, y] of [0.18, 0.78, 1.38].entries()) {
        wood(d, 0.4 + row * 0.2);
        slab(d, 0.22, y - 0.03, wide / 2, 0.21, y, wide / 2 - 0.08, 0, flat);
        const blocks = 5;
        for (let k = 0; k < blocks; k++) {
          const b = 0.22 + ((k + 0.5) / blocks) * (wide - 0.34);
          matt(d, vary(rng, [0.24, 0.15, 0.09], 0.15));
          turned(
            d,
            0.2,
            y,
            b,
            [
              [0.105, 0],
              [0.12, 0.03],
              [0.115, 0.24],
              [0.07, 0.29],
              [0, 0.29],
            ],
            9,
          );
          cluster(d.at(0.31, y, b, rng.range(-0.3, 0.3)), rng, 0.15, 0.085, CAPS[(k + row) % 4]!);
        }
      }
      wood(d, 0.7);
      for (const b of [0.08, wide - 0.09]) slab(d, 0.4, 0, b, 0.02, 1.95, 0.02, 0, flat);
      // Sacks with coffee from the cafés, and cups in which somebody has already tried
      sack(d, rng, 0.78, 0, 0.23, 0.18, 0.5, [0.2, 0.11, 0.06]);
      sack(d, rng, 1.16, 0, 0.24, 0.17, 0.42, [0.24, 0.14, 0.08]);
      for (const [k, b] of [0.5, 0.62, 0.74].entries())
        mug(d, 0.3, 1.38, wide - 0.1 - b * 0.4, [CREAM, TEAL, TOMATO][k]!);
      // Small lamp in the colour of an evening
      iron(d);
      rod(d, [1.15, top, wide / 2], [1.15, 2.0, wide / 2], 0.006, 4);
      d.use('emissive', [1, 0.42, 0.2], 0, 0.6);
      orb(d, 1.15, 1.94, wide / 2, 0.05, { sides: 10, rows: 6 });
      // Its name above the entrance: a mushroom and a cup
      matt(d, [0.9, 0.86, 0.74]);
      const line = (points: readonly Vec2[]): void =>
        strokes(
          d,
          { o: [deep + 0.032, top - 0.04, wide / 2], right: [0, 0, -1], up: UP },
          [points],
          0.006,
        );
      line([
        [-0.17, 0],
        [-0.15, 0.04],
        [-0.11, 0.055],
        [-0.07, 0.04],
        [-0.05, 0],
        [-0.17, 0],
      ]);
      line([
        [-0.12, 0],
        [-0.125, -0.05],
        [-0.095, -0.05],
        [-0.1, 0],
      ]);
      line([
        [0.05, 0.04],
        [0.06, -0.04],
        [0.13, -0.04],
        [0.14, 0.04],
        [0.05, 0.04],
      ]);
    },
  };
}

/** Tomato on its string, with basil or lettuce at its foot. */
export const vine = (d: Draft, rng: Random, k: number): void => {
  tomato(d, rng, 2.0 + (k % 3) * 0.14);
  if (k % 2) head(d.at(0.08, 0, 0.3, 0), rng, 0.19, k % 4 === 1);
  else herb(d.at(0.08, 0, 0.3, 0), rng, 0.24, [0.27, 0.56, 0.13], 4);
};

/** The end of the forty steps: a large salad for everybody. */
export const lunch = (d: Draft, rng: Random): void => {
  const inside = fullBowl(d, 0, 0, 0, 0.2, TEAL, [0.3, 0.5, 0.14]);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4;
    const q = 0.1 * Math.sqrt(k / 5);
    head(d.at(Math.cos(a) * q, inside - 0.02, Math.sin(a) * q, k), rng, 0.085, k % 3 === 1, 5);
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + 0.6;
    glaze(d, k % 3 ? [0.82, 0.1, 0.05] : [0.92, 0.6, 0.12]);
    orb(d, Math.cos(a) * 0.13, inside + 0.025, Math.sin(a) * 0.13, 0.018, { sides: 7, rows: 4 });
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const own = d.at(0, 0, 0, a);
    plate(own, 0.38, 0, 0, 0.115, k % 2 ? CREAM : [0.8, 0.88, 0.78]);
    for (let i = 0; i < 3; i++)
      head(
        own.at(0.38 + Math.cos(i * 2.1) * 0.035, 0.012, Math.sin(i * 2.1) * 0.035, i),
        rng,
        0.05,
        i === 1,
        4,
      );
    glaze(own, [0.82, 0.1, 0.05]);
    orb(own, 0.35, 0.03, 0.045, 0.016, { sides: 7, rows: 4 });
    cutlery(own, 0.38, 0, 0.17, 0, 'fork');
  }
};

/** A tractor in an oval frame: the grandfather of the farmer, who would not believe a word of this. */
export function grandfather(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      const oval = (o: number, a: number, b: number, n = 26): Vec3[] =>
        Array.from({ length: n }, (_, k): Vec3 => {
          const t = (k / n) * TAU;
          return [o, Math.sin(t) * b, -Math.cos(t) * a];
        });
      const flatShape = (tint: Vec3, o: number, points: readonly Vec2[]): void => {
        matt(d, tint);
        face(
          d,
          points.map(([u, v]): Vec3 => [o, v, -u]),
          1,
          0,
          0,
        );
      };
      matt(d, [0.76, 0.66, 0.48]);
      face(d, oval(0.012, 0.36, 0.27), 1, 0, 0);
      brass(d);
      d.tube([...oval(0.012, 0.365, 0.275), oval(0.012, 0.365, 0.275)[0]!], 0.017, 6);
      const ring = (x1: number, y1: number, r: number): Vec2[] =>
        Array.from({ length: 16 }, (_, k): Vec2 => [
          x1 + Math.cos((k / 16) * TAU) * r,
          y1 + Math.sin((k / 16) * TAU) * r,
        ]);
      const [sepia, dim, light]: Vec3[] = [
        [0.26, 0.17, 0.1],
        [0.5, 0.38, 0.24],
        [0.86, 0.78, 0.6],
      ];
      flatShape(dim!, 0.013, [
        [-0.33, -0.1],
        [0.33, -0.12],
        [0.2, -0.21],
        [-0.2, -0.21],
      ]);
      flatShape(sepia!, 0.015, [
        [-0.16, -0.06],
        [0.17, -0.06],
        [0.17, 0.04],
        [0.02, 0.05],
        [0.0, 0.0],
        [-0.16, 0.02],
      ]);
      flatShape(sepia!, 0.015, ring(-0.13, -0.05, 0.1));
      flatShape(light!, 0.0165, ring(-0.13, -0.05, 0.045));
      flatShape(sepia!, 0.015, ring(0.14, -0.09, 0.06));
      flatShape(light!, 0.0165, ring(0.14, -0.09, 0.025));
      flatShape(sepia!, 0.015, [
        [0.11, 0.04],
        [0.125, 0.04],
        [0.125, 0.12],
        [0.11, 0.12],
      ]);
      // He sits on it, with his hat on.
      flatShape(sepia!, 0.0155, [
        [-0.13, 0.02],
        [-0.05, 0.02],
        [-0.04, 0.12],
        [-0.12, 0.13],
      ]);
      flatShape(light!, 0.0155, ring(-0.075, 0.16, 0.03));
      flatShape(sepia!, 0.017, [
        [-0.13, 0.175],
        [-0.02, 0.175],
        [-0.045, 0.19],
        [-0.055, 0.215],
        [-0.1, 0.215],
        [-0.105, 0.19],
      ]);
    },
  };
}

/** Painted soles on the floor. Every one of the forty steps of the basil has its place. */
export function fortySteps(path: readonly Vec2[], count: number): Piece {
  const long = path.slice(1).map(([x, z], k) => Math.hypot(x - path[k]![0], z - path[k]![1]));
  const total = long.reduce((sum, l) => sum + l, 0);
  return {
    x: 0,
    z: 0,
    draw(d) {
      for (let k = 0; k < count; k++) {
        let at = ((k + 0.5) / count) * total;
        let part = 0;
        while (at > long[part]! && part < long.length - 1) at -= long[part++]!;
        const [[ax, az], [bx, bz]] = [path[part]!, path[part + 1]!];
        const t = at / long[part]!;
        const own = d.at(
          ax + (bx - ax) * t,
          0.0085,
          az + (bz - az) * t,
          Math.atan2(bz - az, bx - ax),
        );
        const b = k % 2 ? 0.075 : -0.075;
        matt(own, k === 0 || k === count - 1 ? TOMATO : [0.12, 0.42, 0.2]);
        const sole = (x: number, hx: number, hz: number, n: number): void =>
          face(
            own,
            Array.from({ length: n }, (_, i): Vec3 => {
              const a = (i / n) * TAU;
              return [x + Math.cos(a) * hx, 0, b + Math.sin(a) * hz];
            }),
            0,
            1,
            0,
          );
        sole(0.045, 0.075, 0.042, 10);
        sole(-0.085, 0.035, 0.032, 8);
      }
    },
  };
}
