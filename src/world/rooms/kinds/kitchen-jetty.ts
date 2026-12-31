import type { Random } from '../../random.ts';
import { iron, orb, plank, rod, rope, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { boule, bowl, bread, spotAt } from './bakery-things.ts';
import { vegetable } from './kitchen-harvest.ts';
import { BLUE, CHALK, PALE } from './kitchen-hearth.ts';
import {
  bowls,
  cookpot,
  enamel,
  FLAT,
  jar,
  jug,
  matt,
  setting,
  toned,
  turned,
} from './kitchen-things.ts';

/** Wood that has stood in the water for many years. */
export const grey = (d: Draft, tone = 1, seed = 0.3): void =>
  void d.use('beam', [0.98 * tone, 1.12 * tone, 1.2 * tone], 0.35, seed);

/** Piles with the marks of ropes, and boards across them: a table for the whole quarter. */
export function jettyTable(x: number, z: number, half: number): Piece {
  const [hx, y] = [0.52, 0.76];
  const rows = 4;
  const posts = Array.from(
    { length: rows + 1 },
    (_, k) => -half + 0.16 + (k / rows) * (half * 2 - 0.32),
  );
  return {
    x,
    z,
    large: true,
    solid: { hx: hx + 0.03, hz: half, top: y + 0.02 },
    more: [-1, 1].flatMap((a) =>
      [-1, 1].map((b) => ({
        x: a * (hx - 0.03),
        z: b * (half - 0.16),
        hx: 0.1,
        hz: 0.1,
        top: 1.02,
      })),
    ),
    draw(d, rng) {
      const count = Math.round((half * 2) / 0.19);
      const step = (half * 2) / count;
      for (let k = 0; k < count; k++) {
        const b = -half + (k + 0.5) * step;
        grey(d, rng.range(0.82, 1.16), rng.next());
        // Each board ends where somebody has sawed it off.
        const [e0, e1] = [rng.range(-0.02, 0.025), rng.range(-0.02, 0.025)];
        slab(
          d,
          (e1 - e0) / 2,
          y - 0.045,
          b,
          hx + (e0 + e1) / 2,
          y + rng.range(-0.001, 0.0015),
          step / 2 - 0.004,
          0,
          {
            bevel: 0.007,
            shift: k,
          },
        );
        if (k % 2) continue;
        iron(d);
        for (const a of [-0.36, 0.36])
          orb(d, a, y + 0.001, b, 0.009, { tall: 0.4, sides: 5, rows: 3 });
      }
      grey(d, 0.72, 0.6);
      for (const a of [-1, 1]) slab(d, a * 0.36, y - 0.17, 0, 0.05, y - 0.045, half - 0.1, 0, FLAT);
      for (const [k, b] of posts.entries())
        for (const a of [-1, 1]) {
          const end = k === 0 || k === rows;
          pile(d, a * (hx - 0.03), b, end ? 1.02 : y - 0.05, end, k * 2 + a);
        }
      // Boards that keep the piles together
      for (const b of posts) {
        grey(d, 0.7, 0.8);
        slab(d, 0, 0.2, b, hx - 0.06, 0.27, 0.025, 0, FLAT);
      }
      // A rope that nobody took off, and a cleat of iron
      rope(d);
      const [ra, rb] = [hx - 0.03, half - 0.16];
      d.tube(
        Array.from({ length: 31 }, (_, i): Vec3 => {
          const a = (i / 10) * TAU;
          return [ra + Math.cos(a) * 0.1, 0.875 + (i / 30) * 0.055, rb + Math.sin(a) * 0.1];
        }),
        0.0125,
        5,
      );
      d.tube(
        curve(
          [
            [ra + 0.1, 0.88, rb],
            [ra + 0.13, 0.7, rb - 0.04],
            [ra + 0.1, 0.52, rb - 0.02],
            [ra + 0.12, 0.44, rb + 0.01],
          ],
          6,
        ),
        0.012,
        5,
      );
      iron(d);
      const cleat = d.at(hx + 0.02, y - 0.1, -half * 0.42, 0);
      slab(cleat, 0.01, -0.02, 0, 0.03, 0.02, 0.03, 0, FLAT);
      cleat.tube(
        [
          [0.05, 0.03, -0.12],
          [0.045, 0.018, -0.05],
          [0.045, 0.018, 0.05],
          [0.05, 0.03, 0.12],
        ],
        0.013,
        6,
      );
      laid(d, rng, y + 0.002, half);
    },
  };
}

/** Pile of a jetty. Ropes have worn two pale rings into it, and the water left a dark one. */
export function pile(
  d: Draft,
  x: number,
  z: number,
  top: number,
  worn: boolean,
  seed: number,
): void {
  d.use('beam', [1, 1, 1], 0.4, (seed * 0.37 + 5) % 1);
  const dark: Vec3 = [0.34, 0.44, 0.44];
  const wet: Vec3 = [0.42, 0.6, 0.52];
  const dry: Vec3 = [0.92, 1.04, 1.08];
  const pale: Vec3 = [1.3, 1.3, 1.1];
  const r = 0.086;
  const line: readonly (readonly [number, number, Vec3])[] = worn
    ? [
        [r * 1.05, 0, dark],
        [r * 1.03, 0.2, wet],
        [r, 0.3, dry],
        [r, 0.84, dry],
        [r * 0.88, 0.862, pale],
        [r * 0.88, 0.888, pale],
        [r, 0.905, dry],
        [r * 0.9, 0.925, pale],
        [r * 0.98, 0.95, dry],
        [r * 0.96, top - 0.02, dry],
        [r * 0.8, top, pale],
        [0, top + 0.006, pale],
      ]
    : [
        [r * 1.05, 0, dark],
        [r * 1.03, 0.2, wet],
        [r, 0.3, dry],
        [r, top, dry],
      ];
  turned(
    d,
    [x, 0, z],
    line.map(([q, h]) => [q, h] as const),
    11,
    line.map(([, , tint]) => tint),
  );
}

/** What stands on the long table: plates, bread, jugs with a blue line, and lamps. */
export function laid(d: Draft, rng: Random, y: number, half: number): void {
  const count = Math.floor((half * 2 - 0.5) / 0.78);
  for (let k = 0; k < count; k++)
    for (const way of [-1, 1]) {
      if (rng.chance(0.1)) continue;
      const b = -half + 0.4 + ((k + 0.5) / count) * (half * 2 - 0.8) + rng.range(-0.05, 0.05);
      setting(
        d.at(way * 0.36, y, b, way > 0 ? Math.PI : 0),
        rng,
        k % 3 === 1 ? PALE : CHALK,
        [0.42, 0.24, 0.1],
        k % 2 ? BLUE : [0.5, 0.68, 0.64],
      );
    }
  jug(d.at(0.03, y, -half * 0.62, 1), CHALK, 1.15, BLUE);
  jug(d.at(-0.05, y, half * 0.3, -0.8), CHALK, 1.05, BLUE);
  for (const b of [-half * 0.3, half * 0.64]) {
    wood(d, 0.2);
    slab(d, 0.02, y, b, 0.11, y + 0.018, 0.25, 0.1, { bevel: 0.005 });
    boule(d, spotAt(0.02, y + 0.018, b - 0.09, 0.3), 0.12, 1.1);
    bread(d, spotAt(0.03, y + 0.018, b + 0.14, 0.2), 0.2, 0.1, 0.08, 2, 0.9);
  }
  cookpot(d.at(0, y, half * 0.02, 0.4), rng, {
    r: 0.15,
    tall: 0.16,
    skin: BLUE,
    soup: [0.44, 0.25, 0.1],
    bits: [[0.86, 0.36, 0.08]],
  });
  bowl(d, 0.02, y, half * 0.86, 0.14, PALE, [0.36, 0.56, 0.2]);
  // Fennel in a jug, as others put flowers there
  jug(d.at(0, y, -half * 0.08 - 0.5, 0.3), BLUE, 0.8, CHALK);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4;
    const tip: Vec3 = [
      Math.cos(a) * 0.1,
      y + 0.36 + (k % 3) * 0.05,
      -half * 0.08 - 0.5 + Math.sin(a) * 0.1,
    ];
    enamel(d, [0.42, 0.6, 0.22]);
    d.tube([[0, y + 0.17, -half * 0.08 - 0.5], tip], 0.003, 3);
    umbel(d, tip, 0.05, [0.86, 0.76, 0.16]);
  }
}

/** Flower of fennel, dill or meadowsweet: many small ones on rays. */
export function umbel(d: Draft, [x, y, z]: Vec3, r: number, tint: Vec3, rays = 8): void {
  for (let k = 0; k < rays; k++) {
    const a = k * 2.4;
    const q = r * Math.sqrt((k + 0.3) / rays);
    matt(d, tint);
    const [px, py, pz] = [x + Math.cos(a) * q, y + 0.02 - q * 0.3, z + Math.sin(a) * q];
    orb(d, px, py, pz, r * 0.2, { tall: 0.6, sides: 5, rows: 3 });
    matt(d, [0.46, 0.58, 0.22]);
    d.tube(
      [
        [x, y - 0.02, z],
        [px, py, pz],
      ],
      0.0012,
      3,
    );
  }
}

/** Water of glazed tiles on the floor, with rings around the piles of the table. */
export function tileWater(
  x: number,
  z: number,
  hx: number,
  hz: number,
  piles: readonly (readonly [number, number])[],
): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      const size = 0.155;
      const [n, m] = [Math.round((hx * 2) / size), Math.round((hz * 2) / size)];
      const [w, l] = [(hx * 2) / n, (hz * 2) / m];
      matt(d, [0.66, 0.68, 0.64]);
      d.quad([-hx, 0.004, -hz], [-hx, 0.004, hz], [hx, 0.004, hz], [hx, 0.004, -hz]);
      for (let i = 0; i < n; i++)
        for (let k = 0; k < m; k++) {
          const [a, b] = [-hx + (i + 0.5) * w, -hz + (k + 0.5) * l];
          const near = Math.min(...piles.map(([p, q]) => Math.hypot(a - p, b - q)));
          const swell = Math.sin(b * 2.2 + Math.sin(a * 1.9 + b * 0.6) * 1.5);
          const ring = near < 0.75 ? Math.cos(near * 20) * (1 - near / 0.75) : 0;
          const rim = i === 0 || k === 0 || i === n - 1 || k === m - 1;
          const light = 0.42 + swell * 0.24 + ring * 0.5 + rng.range(-0.1, 0.1);
          const deep: Vec3 = [0.06, 0.24, 0.36];
          const pale: Vec3 = [0.44, 0.7, 0.7];
          const t = Math.min(1, Math.max(0, light));
          enamel(
            d,
            rim
              ? toned(CHALK, 0.94)
              : [
                  deep[0] + (pale[0] - deep[0]) * t,
                  deep[1] + (pale[1] - deep[1]) * t,
                  deep[2] + (pale[2] - deep[2]) * t,
                ],
          );
          const [p, q] = [w / 2 - 0.004, l / 2 - 0.004];
          d.quad(
            [a - p, 0.0065, b - q],
            [a - p, 0.0065, b + q],
            [a + p, 0.0065, b + q],
            [a + p, 0.0065, b - q],
            0.5,
            1.5,
          );
        }
    },
  };
}

/** Bench of old boat boards, on which the paint of the boats can still be seen. */
export function boatBench(x: number, z: number, half: number, tints: readonly [Vec3, Vec3]): Piece {
  return {
    x,
    z,
    solid: { hx: 0.17, hz: half, top: 0.46, walkable: true },
    draw(d) {
      tints.forEach((tint, k) => {
        d.use('beam', toned(tint, 1.5), 0.35, k * 0.4 + half);
        slab(d, (k - 0.5) * 0.17, 0.415, 0, 0.082, 0.46, half - k * 0.03, 0, {
          bevel: 0.008,
          shift: k + half,
        });
      });
      grey(d, 0.75);
      for (const b of [-half + 0.28, half - 0.28]) {
        for (const a of [-1, 1])
          plank(d, [a * 0.16, 0, b], [a * 0.09, 0.42, b], 0.06, 0.045, [0, 0, 1], FLAT);
        slab(d, 0, 0.2, b, 0.12, 0.25, 0.018, 0, FLAT);
      }
    },
  };
}

/** Lantern of brass with a flame that shines. It hangs from the origin. */
export function lantern(d: Draft, size: number): void {
  const s = size;
  brass(d);
  d.tube(
    [
      [0, 0, 0],
      [0.03 * s, -0.03 * s, 0],
      [0, -0.075 * s, 0],
      [-0.03 * s, -0.03 * s, 0],
      [0, 0, 0],
    ],
    0.005 * s,
    4,
  );
  turned(
    d,
    [0, -0.36 * s, 0],
    [
      [0.02 * s, 0.29 * s],
      [0.07 * s, 0.25 * s],
      [0.105 * s, 0.215 * s],
      [0.105 * s, 0.2 * s],
    ].toReversed() as [number, number][],
    6,
  );
  turned(
    d,
    [0, -0.38 * s, 0],
    [
      [0.09 * s, 0],
      [0.108 * s, 0.012 * s],
      [0.108 * s, 0.035 * s],
      [0, 0.036 * s],
    ],
    6,
  );
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    rod(
      d,
      [Math.cos(a) * 0.098 * s, -0.35 * s, Math.sin(a) * 0.098 * s],
      [Math.cos(a) * 0.098 * s, -0.155 * s, Math.sin(a) * 0.098 * s],
      0.005 * s,
      4,
    );
  }
  d.use('emissive', [1, 0.72, 0.38], 0, 0.75);
  turned(
    d,
    [0, -0.345 * s, 0],
    [
      [0.05 * s, 0],
      [0.055 * s, 0.03 * s],
      [0.05 * s, 0.13 * s],
      [0.02 * s, 0.17 * s],
      [0, 0.18 * s],
    ],
    8,
  );
}

/** An oar that carries three lanterns above the long table. Its blade points along z. */
export function oarLamp(
  room: Room,
  x: number,
  z: number,
  y: number,
  turn: number,
  half = 1.45,
): Piece {
  return {
    x,
    z,
    turn,
    glow: { y: y - 0.35, power: 2.4 },
    draw(d) {
      wood(d, 0.2);
      d.tube(
        [
          [0, y, -half],
          [0, y, -half + 0.01],
          [0, y, half - 0.75],
          [0, y, half - 0.7],
        ],
        (t) => (t === 0 ? 0 : 0.027),
        7,
      );
      // Its blade
      for (const side of [1, -1])
        d.grid(4, 6, false, (i, j, p) => {
          const t = j / 6;
          const w =
            (0.03 + 0.055 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.7)) ** 0.8) *
            (t > 0.95 ? 0.8 : 1);
          const u = ((i / 4) * 2 - 1) * side;
          p.set([
            side * (0.024 * (1 - t) + 0.007) * (1 - 0.5 * u * u),
            y + u * w,
            half - 0.72 + t * 0.72,
            u * w,
            t,
          ]);
        });
      rope(d);
      for (const b of [-half * 0.66, half * 0.5]) {
        d.tube(
          [
            [0, y - 0.03, b],
            [0, room.height, b],
          ],
          0.008,
          4,
        );
        d.tube(
          Array.from({ length: 13 }, (_, i): Vec3 => [
            Math.cos((i / 6) * TAU) * 0.034,
            y + Math.sin((i / 6) * TAU) * 0.034,
            b + (i / 12 - 0.5) * 0.05,
          ]),
          0.007,
          4,
        );
      }
      for (let k = 0; k < 3; k++) {
        const b = -half + 0.25 + k * ((half * 2 - 1.2) / 2);
        const drop = [0.12, 0.22, 0.1][k]!;
        rope(d);
        d.tube(
          [
            [0, y, b],
            [0, y - drop, b],
          ],
          0.005,
          4,
        );
        lantern(d.at(0, y - drop, b, k), 0.92);
      }
    },
  };
}

/** The bow of an old rowing boat, which stands at a wall and holds what the boats bring. */
export function boatShelf(x: number, z: number, turn: number, tint: Vec3): Piece {
  const [tall, wide, deep] = [2.42, 0.58, 0.42];
  const width = (y: number): number =>
    wide *
    Math.sqrt(Math.max(0.0004, 1 - (y / tall) ** 2.4)) *
    (0.86 + 0.14 * Math.min(1, y / 0.7));
  const back = (y: number): number =>
    deep - (deep - 0.02) * Math.sqrt(Math.max(0.02, 1 - (y / tall) ** 3));
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: deep / 2, z: 0, hx: deep / 2, hz: wide * 0.95, top: 1.5 },
      { x: deep / 2, z: 0, hx: deep / 2, hz: wide * 0.6, bottom: 1.5, top: 2.3 },
    ],
    draw(d, rng) {
      const [n, m] = [10, 14];
      const hull = (inner: boolean): void =>
        d.grid(
          n,
          m,
          false,
          (i, j, p) => {
            const y = (j / m) * tall;
            const a = ((inner ? i : n - i) / n) * Math.PI;
            const w = width(y) - (inner ? 0.014 : 0);
            // Clinker boards: each one overlaps the next.
            const lap = inner ? 0 : 0.008 * ((n - i) % 2);
            const [c, s] = [Math.cos(a), Math.sin(a)];
            p.set([
              deep - (deep - back(y)) * Math.max(0, s) ** 0.7 - lap,
              y,
              Math.sign(c) * Math.abs(c) ** 0.7 * (w + lap),
              i * 0.1,
              y,
            ]);
          },
          (_, j) =>
            inner ? [0.92, 0.8, 0.64] : j === 11 || j === 12 ? [1.7, 1.66, 1.5] : toned(tint, 2),
        );
      d.use('beam', [1, 1, 1], 0.25, 0.3);
      hull(true);
      hull(false);
      wood(d, 0.5);
      d.tube(
        Array.from({ length: m * 2 + 1 }, (_, k): Vec3 => {
          const y = (1 - Math.abs(k / m - 1)) * tall;
          return [deep, Math.min(tall - 0.005, y), (k < m ? 1 : -1) * width(y)];
        }),
        0.021,
        6,
      );
      const levels = [0.05, 0.48, 0.88, 1.26, 1.6, 1.9];
      for (const [k, y] of levels.entries()) {
        const w = Math.min(width(y), width(y + 0.03)) - 0.02;
        wood(d, y);
        // The hull gets narrow towards the wall, and so do the boards.
        const [mid, near] = [deep * 0.5, back(y) + 0.05];
        slab(d, (deep + mid) / 2, y - 0.025, 0, (deep - mid) / 2 - 0.005, y, w * 0.93, 0, FLAT);
        if (mid - near > 0.04)
          slab(d, (mid + near) / 2, y - 0.025, 0, (mid - near) / 2, y, w * 0.6, 0, FLAT);
        stow(d.at(deep * 0.56, y, 0, 0), rng, k, w - 0.03);
      }
      // The ring for the rope
      iron(d);
      d.tube(
        Array.from({ length: 11 }, (_, i): Vec3 => [
          deep + 0.03,
          tall - 0.16 + Math.sin((i / 10) * TAU) * 0.04,
          Math.cos((i / 10) * TAU) * 0.04,
        ]),
        0.007,
        4,
      );
    },
  };
}

function stow(d: Draft, rng: Random, level: number, half: number): void {
  if (level === 0) {
    for (const [k, b] of [-0.28, 0.08, 0.34].entries())
      vegetable(d.at(k % 2 ? 0.04 : -0.02, 0, b, k), rng, 'pumpkin', 0.95 + (k % 2) * 0.15);
    return;
  }
  if (level === 1) {
    boule(d, spotAt(0, 0, -0.32, 0.5), 0.13, 1);
    boule(d, spotAt(0.02, 0, -0.03, 1.2), 0.14, 0.85);
    bread(d, spotAt(0.02, 0, 0.3, 0.2), 0.26, 0.15, 0.11, 3, 1.05);
    return;
  }
  if (level === 4) {
    jug(d.at(0, 0, 0.12, 0.4), CHALK, 0.9, BLUE);
    bowls(d.at(0, 0, -0.14, 0), 0.1, [BLUE, CHALK, PALE]);
    return;
  }
  const dry: readonly Vec3[] =
    level === 2
      ? [
          [0.42, 0.24, 0.1],
          [0.78, 0.34, 0.1],
          [0.4, 0.46, 0.16],
          [0.12, 0.1, 0.09],
        ]
      : [
          [0.9, 0.84, 0.66],
          [0.62, 0.14, 0.08],
          [0.86, 0.6, 0.16],
        ];
  const count = Math.max(1, Math.floor((half * 2) / 0.145));
  for (let k = 0; k < count; k++)
    jar(
      d.at(rng.range(-0.02, 0.03), 0, -half + ((k + 0.5) / count) * half * 2, 0),
      dry[k % dry.length]!,
      0.058,
      rng.range(0.16, 0.23),
      rng.range(0.5, 0.85),
    );
}
