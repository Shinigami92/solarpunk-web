import type { Random } from '../../random.ts';
import { iron, orb, plank, rod, rope, slab, strokes } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { writing } from '../furniture.ts';
import type { Piece, Room } from '../room.ts';
import { bowl, CORAL, SUN, TEAL } from './bakery-things.ts';
import { bunch, type Dry } from './herbs-plants.ts';
import { cutting, harvest, vegetable, type Veg } from './kitchen-harvest.ts';
import { BLUE, CHALK, PALE, platter } from './kitchen-hearth.ts';
import { grey, lantern, umbel } from './kitchen-jetty.ts';
import {
  bowls,
  cookpot,
  copper,
  enamel,
  FLAT,
  jug,
  matt,
  toned,
  towel,
  turned,
} from './kitchen-things.ts';

/** Water has to be carried from far away: large jars, buckets and the yoke for them. */
export function waterPlace(x: number, z: number, half: number): Piece {
  return {
    x,
    z,
    large: true,
    more: [
      { x: 0.36, z: 0, hx: 0.36, hz: half, top: 1.12 },
      { x: 0.92, z: half * 0.45, hx: 0.16, hz: 0.16, top: 0.36 },
      { x: 0.96, z: half * 0.45 - 0.42, hx: 0.16, hz: 0.16, top: 0.36 },
    ],
    draw(d, rng) {
      d.use('limestone', [0.86, 0.87, 0.84], 0.2, 0.4);
      slab(d, 0.35, 0, 0, 0.35, 0.3, half, 0, { bevel: 0.02 });
      const count = 3;
      for (let k = 0; k < count; k++) {
        const b = -half + ((k + 0.5) / count) * half * 2;
        const r = [0.3, 0.27, 0.31][k]!;
        const tone = rng.range(0.92, 1.08);
        const clay: Vec3 = [0.72 * tone, 0.4 * tone, 0.25 * tone];
        d.use('plaster', clay, 0.2, 0.3);
        turned(
          d,
          [0.36, 0.3, b],
          [
            [r * 0.5, 0],
            [r * 0.86, 0.12],
            [r, 0.34],
            [r * 0.94, 0.52],
            [r * 0.62, 0.68],
            [r * 0.64, 0.73],
            [r * 0.72, 0.75],
          ],
          20,
          [toned(clay, 0.7), clay, clay, k === 1 ? CHALK : clay, clay, clay, clay],
        );
        wood(d, k * 0.3);
        turned(
          d,
          [0.36, 1.05, b],
          [
            [r * 0.76, 0],
            [r * 0.76, 0.025],
            [0, 0.026],
          ],
          16,
        );
        orb(d, 0.36, 1.09, b, 0.026, { sides: 7, rows: 4 });
        brass(d);
        d.tube(
          [
            [0.36 + r * 0.9, 0.44, b],
            [0.36 + r + 0.07, 0.44, b],
            [0.36 + r + 0.075, 0.41, b],
          ],
          0.012,
          6,
        );
      }
      for (const k of [0, 1]) bucket(d.at(0.92 + k * 0.04, 0, half * 0.45 - k * 0.42, k + 0.4));
      // The yoke hangs on two nails.
      wood(d, 0.7);
      const bow = curve(
        [
          [0.06, 1.62, -0.62],
          [0.05, 1.7, -0.3],
          [0.05, 1.72, 0],
          [0.05, 1.7, 0.3],
          [0.06, 1.62, 0.62],
        ],
        10,
      );
      d.tube(bow, (t) => 0.02 + 0.022 * Math.sin(Math.PI * t), 7);
      rope(d);
      for (const way of [-1, 1]) {
        d.tube(
          [
            [0.06, 1.62, way * 0.6],
            [0.06, 1.3, way * 0.6],
          ],
          0.006,
          4,
        );
        iron(d);
        d.tube(
          [
            [0.06, 1.3, way * 0.6],
            [0.085, 1.25, way * 0.6],
            [0.05, 1.22, way * 0.6],
          ],
          0.006,
          4,
        );
        rod(d, [0, 1.655, way * 0.36], [0.09, 1.665, way * 0.36], 0.008, 5);
        rope(d);
      }
    },
  };
}

/** Bucket of staves with hoops, full of water. */
export function bucket(d: Draft, inside: Vec3 = [0.24, 0.42, 0.46], r = 0.15, tall = 0.27): void {
  d.use('beam', [0.92, 0.76, 0.58], 0.2, 0.3);
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.82, 0],
      [r, tall],
      [r * 0.9, tall],
      [r * 0.86, tall * 0.8],
    ],
    14,
  );
  iron(d);
  for (const t of [0.2, 0.72]) {
    const q = r * (0.82 + 0.18 * t);
    turned(
      d,
      [0, t * tall, 0],
      [
        [q + 0.003, -0.012],
        [q + 0.006, 0.012],
      ],
      14,
    );
  }
  enamel(d, inside);
  turned(
    d,
    [0, tall * 0.82, 0],
    [
      [r * 0.92, 0],
      [0, 0.001],
    ],
    12,
  );
  rope(d);
  d.tube(
    curve(
      [
        [0, tall * 0.94, -r * 0.98],
        [r * 0.7, tall * 1.02, -r * 0.5],
        [r * 0.85, tall * 1.04, 0],
        [r * 0.7, tall * 1.02, r * 0.5],
        [0, tall * 0.94, r * 0.98],
      ],
      8,
    ),
    0.007,
    4,
  );
}

/** Lentils in four colours, laid like a shell, since they are on the table every day. */
function lentils(d: Draft, r: number): void {
  enamel(d, BLUE);
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.6, 0],
      [r * 1.02, 0.05],
      [r * 1.08, 0.056],
      [r * 1.02, 0.05],
      [r * 0.98, 0.04],
    ],
    28,
    [BLUE, BLUE, CHALK, CHALK, CHALK],
  );
  const kinds: readonly Vec3[] = [
    [0.84, 0.34, 0.1],
    [0.3, 0.34, 0.12],
    [0.88, 0.68, 0.24],
    [0.12, 0.09, 0.08],
  ];
  const [arms, wide, rings] = [12, 3, 8];
  const at = (a: number, q: number): Vec3 => {
    // The arms bend more the further out they are.
    const b = a + q * 2.1;
    return [Math.cos(b) * q * r, 0.044 + 0.016 * (1 - q * q), Math.sin(b) * q * r];
  };
  for (let arm = 0; arm < arms; arm++) {
    matt(d, kinds[arm % 4]!);
    d.grid(wide, rings, false, (i, j, p) =>
      p.set([...at(((arm + i / wide) / arms) * TAU, 0.08 + (0.84 * j) / rings), 0.5, 1.5]),
    );
  }
  matt(d, kinds[2]!);
  orb(d, 0, 0.052, 0, r * 0.13, { tall: 0.3, sides: 10, rows: 4 });
  matt(d, kinds[1]!);
  d.grid(arms * wide, 1, true, (i, j, p) => {
    const a = ((i % (arms * wide)) / (arms * wide)) * TAU;
    const [px, py, pz] = at(a, j ? 0.985 : 0.92);
    p.set([px, py + 0.002, pz, 0.5, 1.5]);
  });
}

/** Heavy table with a top of pale stone, where Pilar arranges what there is. */
export function stoneTable(x: number, z: number, half: number): Piece {
  const [hx, top] = [0.42, 0.9];
  return {
    x,
    z,
    large: true,
    solid: { hx: hx + 0.02, hz: half + 0.02, top },
    draw(d, rng) {
      d.use('limestone', [0.98, 0.99, 0.97], 0.05, 0.4);
      slab(d, 0, top - 0.05, 0, hx + 0.02, top, half + 0.02, 0, { bevel: 0.012 });
      d.use('beam', [0.5, 0.86, 1.2], 0.15, 0.4);
      slab(d, 0, top - 0.2, 0, hx - 0.03, top - 0.05, half - 0.03, 0, FLAT);
      for (const a of [-1, 1])
        for (const b of [-1, 0, 1])
          slab(d, a * (hx - 0.07), 0, b * (half - 0.08), 0.04, top - 0.2, 0.04, 0, {
            bevel: 0.006,
          });
      slab(d, 0, 0.2, 0, hx - 0.06, 0.23, half - 0.06, 0, FLAT);
      for (let k = 0; k < 3; k++)
        for (const way of [-1, 1]) {
          const b = ((k - 1) / 1.5) * half;
          d.use('beam', [0.62, 1.02, 1.36], 0.15, k * 0.3);
          slab(d, way * (hx - 0.024), top - 0.185, b, 0.01, top - 0.065, half / 3 - 0.03, 0, {
            bevel: 0.005,
          });
          brass(d);
          orb(d, way * (hx - 0.002), top - 0.125, b, 0.014, { sides: 7, rows: 4 });
        }
      const y = top + 0.001;
      lentils(d.at(0.1, y, 0.05, 0), 0.27);
      for (const [a, b, r, tint] of [
        [-0.24, 0.44, 0.09, [0.84, 0.34, 0.1]],
        [-0.28, 0.2, 0.08, [0.3, 0.34, 0.12]],
        [-0.29, -0.04, 0.075, [0.88, 0.68, 0.24]],
        [-0.25, -0.28, 0.07, [0.12, 0.09, 0.08]],
      ] as const)
        bowl(d, a, y, b, r, CHALK, tint);
      cutting(d.at(0.12, y, -half + 0.38, 0.1), rng, 'fennel', [0.82, 0.88, 0.66]);
      cutting(d.at(-0.12, y, half - 0.36, Math.PI + 0.1), rng, 'carrot', [0.94, 0.4, 0.08]);
      bowl(d, 0.22, y, half - 0.42, 0.13, BLUE, [0.92, 0.4, 0.08]);
      jug(d.at(-0.24, y, -half + 0.2, 0.6), CHALK, 1, BLUE);
      towel(d.at(hx + 0.035, top - 0.02, half * 0.62, 0), 0.16, 0.36, PALE);
      for (const [b, r] of [
        [-half + 0.4, 0.21],
        [half - 0.42, 0.18],
      ] as const) {
        copper(d);
        turned(
          d,
          [0, 0.23, b],
          [
            [r * 0.7, 0],
            [r, r * 0.7],
            [r * 1.06, r * 0.72],
            [r * 0.96, r * 0.7],
            [r * 0.6, 0.02],
            [0, 0.015],
          ],
          18,
        );
      }
      cookpot(d.at(0, 0.23, 0, 0.3), rng, { r: 0.19, tall: 0.27, skin: PALE, lid: true });
    },
  };
}

/** A shoal of fish on seven ropes: each cook has one, and hangs it below a day. */
export function shoal(x: number, y: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      grey(d, 1, 0.4);
      d.tube(
        curve(
          [
            [0.05, 0.62, half + 0.1],
            [0.06, 0.65, 0.2],
            [0.05, 0.61, -half - 0.1],
          ],
          8,
        ),
        0.022,
        6,
      );
      d.use('plaster', [0.94, 0.95, 0.92], 0.1, 0.3);
      slab(d, 0.03, 0.74, 0, 0.012, 0.98, half * 0.72, 0, { bevel: 0.005 });
      d.use('plaster', BLUE, 0, 0.4);
      strokes(
        d,
        { o: [0.0425, 0.86, 0], right: [0, 0, -1], up: [0, 1, 0] },
        writing(rng, -half * 0.6, -0.04, half * 1.25, 0.1),
        0.007,
      );
      const tints: readonly Vec3[] = [
        TEAL,
        CORAL,
        SUN,
        BLUE,
        PALE,
        [0.72, 0.4, 0.18],
        [0.5, 0.24, 0.4],
      ];
      for (let day = 0; day < 7; day++) {
        const b = half - ((day + 0.5) / 7) * half * 2;
        rope(d);
        d.tube(
          [
            [0.05, 0.62, b],
            [0.05, -0.62, b],
          ],
          0.004,
          3,
        );
        for (let week = 0; week < 5; week++) {
          if ((day * 5 + week * 3) % 11 === 0) continue;
          const own = d.at(0.056, 0.46 - week * 0.24, b, 0);
          fish(
            own,
            0.12 * rng.range(0.85, 1.1),
            tints[(day * 3 + week * 2) % 7]!,
            (day + week) % 2 ? 1 : -1,
          );
        }
      }
    },
  };
}

export function fish(d: Draft, size: number, tint: Vec3, way: 1 | -1): void {
  const at = (u: number, v: number, o: number): Vec3 => [o, v * size, -u * size * way];
  const half: readonly (readonly [number, number])[] = [
    [0.78, 0],
    [0.55, 0.2],
    [0.1, 0.32],
    [-0.3, 0.18],
    [-0.5, 0.06],
    [-0.85, 0.28],
    [-0.75, 0],
  ];
  const line = [
    ...half,
    ...half
      .slice(1, -1)
      .toReversed()
      .map(([u, v]) => [u, -v] as const),
  ];
  enamel(d, tint);
  face(
    d,
    line.map(([u, v]) => at(u, v, 0.004)),
    1,
    0,
    0,
  );
  enamel(d, toned(tint, 0.62));
  face(
    d,
    [
      at(0.12, 0.29, 0.006),
      at(0.02, 0, 0.006),
      at(0.12, -0.29, 0.006),
      at(-0.02, -0.26, 0.006),
      at(-0.12, 0, 0.006),
      at(-0.02, 0.26, 0.006),
    ],
    1,
    0,
    0,
  );
  matt(d, [0.08, 0.08, 0.1]);
  orb(d, 0.006, 0.07 * size, -0.5 * size * way, 0.05 * size + 0.002, { sides: 5, rows: 3 });
}

/** What the blue shelf holds: plates that lean, bowls and jugs. */
export function crockery(d: Draft, _rng: Random, level: number, from: number, to: number): void {
  const wide = to - from;
  const kind = Math.round(level * 10 + from * 3 + 40) % 3;
  if (level > 1.6 || kind === 0) {
    const count = Math.floor(wide / 0.27);
    for (let k = 0; k < count; k++)
      platter(d.at(0.07, level, from + ((k + 0.5) / count) * wide, 0), 0.128, k + kind);
    return;
  }
  if (kind === 1) {
    const count = Math.floor(wide / 0.23);
    for (let k = 0; k < count; k++)
      bowls(
        d.at(0.17, level, from + ((k + 0.5) / count) * wide, 0),
        0.105,
        k % 2 ? [CHALK, CHALK, BLUE] : [BLUE, PALE, CHALK, CHALK],
      );
    return;
  }
  const count = Math.floor(wide / 0.24);
  for (let k = 0; k < count; k++)
    jug(
      d.at(0.16, level, from + ((k + 0.5) / count) * wide, 0.6 + k * 0.3),
      k % 3 === 2 ? BLUE : CHALK,
      0.95,
      k % 3 === 2 ? CHALK : BLUE,
    );
}

/** Split wood in a frame, and above it the pots that are too large for the shelf. */
export function woodStore(x: number, z: number, half: number): Piece {
  return {
    x,
    z,
    large: true,
    more: [{ x: 0.21, z: 0, hx: 0.21, hz: half, top: 1.12 }],
    draw(d, rng) {
      grey(d, 0.9, 0.4);
      for (const b of [-half + 0.03, half - 0.03])
        slab(d, 0.2, 0, b, 0.2, 1.1, 0.03, 0, { bevel: 0.008 });
      slab(d, 0.2, 0.05, 0, 0.2, 0.1, half - 0.06, 0, FLAT);
      slab(d, 0.21, 1.08, 0, 0.22, 1.12, half + 0.02, 0, { bevel: 0.008 });
      const [r, inner] = [0.062, half - 0.08];
      const across = Math.floor((inner * 2) / (r * 2));
      for (let j = 0; j < 8; j++)
        for (let k = 0; k < across - (j % 2); k++) {
          if (j === 7 && rng.chance(0.4)) continue;
          const b = -inner + r + k * r * 2 + (j % 2) * r;
          const y = 0.1 + r + j * r * 1.72;
          const q = r * rng.range(0.86, 1);
          const end = 0.39 + rng.range(-0.025, 0.015);
          const sides = 5 + ((j + k) % 3);
          const a0 = rng.next() * TAU;
          const at = (i: number): readonly [number, number] => [
            y + Math.sin(a0 + (i / sides) * TAU) * q,
            b - Math.cos(a0 + (i / sides) * TAU) * q,
          ];
          d.use('plaster', toned([0.8, 0.58, 0.35], rng.range(0.8, 1.1)), 0.2, rng.next());
          face(
            d,
            Array.from({ length: sides }, (_, i): Vec3 => [end, ...at(i)]),
            1,
            0,
            0,
          );
          d.use('beam', toned([0.62, 0.5, 0.42], rng.range(0.8, 1.15)), 0.4, rng.next());
          d.grid(sides, 1, true, (i, m, p) => {
            const [h, c] = at(i % sides);
            p.set([m ? end : 0.26, h, c, i * 0.05, m]);
          });
        }
      for (const [b, size] of [
        [-half * 0.55, 0.2],
        [half * 0.5, 0.17],
      ] as const)
        cookpot(d.at(0.21, 1.12, b, 0.4), rng, { r: size, tall: size * 1.2, lid: true });
      jug(d.at(0.2, 1.12, 0, 0.5), BLUE, 1, CHALK);
    },
  };
}

const ROOF: readonly Dry[] = ['sage', 'mint', 'marigold', 'balm', 'lavender'];

/** Bunches from the roof on a ladder that hangs flat below the ceiling. */
export function roofHerbs(room: Room, x: number, z: number, half: number): Piece {
  const y = 2.42;
  return {
    x,
    z,
    draw(d, rng) {
      grey(d, 1, 0.7);
      for (const a of [-0.2, 0.2]) rod(d, [a, y, -half], [a, y, half], 0.021, 7);
      const rungs = Math.round(half / 0.18);
      for (let k = 0; k <= rungs; k++) {
        const b = -half + 0.08 + (k / rungs) * (half * 2 - 0.16);
        grey(d, 0.92, 0.2);
        rod(d, [-0.2, y, b], [0.2, y, b], 0.014, 6);
        for (const a of k % 2 ? [-0.03] : [-0.14, 0.13])
          bunch(
            d.at(a, y - 0.014, b, 0),
            rng,
            ROOF[(k * 3 + (a > 0 ? 1 : 0)) % 5]!,
            rng.range(0.34, 0.42),
          );
      }
      rope(d);
      for (const b of [-half * 0.7, half * 0.7])
        for (const a of [-0.2, 0.2])
          d.tube(
            [
              [a, y, b],
              [a * 0.4, room.height, b],
            ],
            0.006,
            4,
          );
    },
  };
}

/** A lamp in the window until the last one has eaten. */
export function windowLight(x: number, z: number, y: number): Piece {
  return {
    x,
    z,
    y,
    glow: { x: -0.1, y: 0.25, power: 1.7 },
    draw(d) {
      grey(d, 0.95, 0.4);
      slab(d, 0, -0.03, 0, 0.12, 0, 0.62, 0, { bevel: 0.006 });
      for (const b of [-0.48, 0.48])
        plank(d, [0.1, -0.2, b], [-0.08, -0.03, b], 0.03, 0.02, [0, 0, 1], FLAT);
      lantern(d.at(0, 0.45, 0, 0.3), 1.18);
      jug(d.at(0, 0, -0.38, 2.4), BLUE, 0.85, CHALK);
      for (let k = 0; k < 5; k++) {
        const tip: Vec3 = [
          Math.cos(k * 2.4) * 0.07,
          0.36 + (k % 3) * 0.04,
          -0.38 + Math.sin(k * 2.4) * 0.09,
        ];
        matt(d, [0.4, 0.56, 0.2]);
        d.tube([[0, 0.18, -0.38], tip], 0.0025, 3);
        umbel(d, tip, 0.045, [0.88, 0.78, 0.18], 7);
      }
      bowls(d.at(0, 0, 0.36, 0), 0.09, [CHALK, PALE, CHALK]);
    },
  };
}

/** Low crates in front of the window with what came by boat today. */
export function landing(x: number, z: number, half: number): Piece {
  const sorts: readonly (readonly Veg[])[] = [['fennel'], ['leek'], ['cabbage', 'carrot']];
  return {
    x,
    z,
    turn: Math.PI,
    more: [{ x: 0.3, z: 0, hx: 0.28, hz: half, top: 0.44 }],
    draw(d, rng) {
      grey(d, 0.85, 0.3);
      for (const a of [0.1, 0.5]) slab(d, a, 0, 0, 0.05, 0.1, half - 0.02, 0, FLAT);
      sorts.forEach((kinds, k) =>
        harvest(
          d.at(0.3, 0.1, -half + ((k + 0.5) / 3) * half * 2, 0),
          rng,
          0.26,
          half / 3 - 0.015,
          kinds,
          0.24,
        ),
      );
    },
  };
}

/** Peel or stir? For those who peel there is a bucket, a sack and a place in the light. */
export function peeling(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.17, hz: 0.17, top: 0.34 },
    more: [{ x: -0.05, z: 0.48, hx: 0.22, hz: 0.22, top: 0.5 }],
    draw(d, rng) {
      bucket(d.at(0, 0, 0, 0.6), [0.4, 0.46, 0.42], 0.17, 0.3);
      for (let k = 0; k < 7; k++)
        vegetable(
          d.at(Math.cos(k * 2.4) * 0.08, 0.25 + (k === 0 ? 0.03 : 0), Math.sin(k * 2.4) * 0.08, k),
          rng,
          'potato',
          0.9,
        );
      sack(d, rng, -0.05, 0, 0.48, 0.23, 0.5, [0.72, 0.52, 0.3]);
      // Peel that missed the bucket
      for (let k = 0; k < 9; k++) {
        const a = k * 2.1;
        const [px, pz] = [Math.cos(a) * rng.range(0.24, 0.36), Math.sin(a) * rng.range(0.22, 0.3)];
        matt(d, [0.62, 0.44, 0.24]);
        d.tube(
          curve(
            [
              [px, 0.012, pz],
              [px + 0.03, 0.016, pz + 0.02],
              [px + 0.03, 0.01, pz + 0.055],
              [px, 0.012, pz + 0.07],
            ],
            4,
          ),
          0.006,
          3,
        );
      }
    },
  };
}

/** In summer they carry the tables out. Until then the chairs for it hang on the wall. */
export function foldedChairs(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.06, z: 0, hx: 0.06, hz: tints.length * 0.3, bottom: 0.95, top: 1.95 }],
    draw(d) {
      grey(d, 1, 0.4);
      slab(d, 0.015, 1.8, 0, 0.015, 1.88, tints.length * 0.3 + 0.06, 0, { bevel: 0.006 });
      tints.forEach((color, k) => {
        const b = (k - (tints.length - 1) / 2) * 0.6;
        wood(d, 0.5);
        rod(d, [0.02, 1.84, b], [0.13, 1.86, b], 0.013, 6);
        const paint = (tone = 1): void => void d.use('plaster', toned(color, tone), 0.12, 0.3);
        // Two frames that turned into each other, five slats of the seat and two of the back
        for (const way of [-1, 1]) {
          paint(0.9);
          slab(d, 0.05, 1, b + way * 0.2, 0.011, 1.9, 0.017, 0, FLAT);
          slab(d, 0.075, 1.02, b + way * 0.165, 0.011, 1.74, 0.017, 0, FLAT);
        }
        paint();
        for (const y of [1.8, 1.69]) slab(d, 0.062, y - 0.032, b, 0.008, y + 0.032, 0.19, 0, FLAT);
        for (let i = 0; i < 5; i++)
          slab(d, 0.092, 1.13 + i * 0.075, b, 0.008, 1.19 + i * 0.075, 0.18, 0, FLAT);
        iron(d);
        for (const way of [-1, 1])
          orb(d, 0.09, 1.42, b + way * 0.183, 0.011, { sides: 5, rows: 3 });
      });
    },
  };
}
