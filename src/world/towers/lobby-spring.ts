import { paint } from '../architecture/elements.ts';
import type { Piece } from '../rooms/room.ts';
import type { Random } from '../random.ts';
import { grow } from '../street/green.ts';
import { fine, slab } from '../street/craft.ts';
import { brass, glow, warmLine } from '../street/kinds.ts';
import { curve, disc, hoop, lathe, TAU, type Profile } from '../street/shapes.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from './draft.ts';
import { sideAt, zone, type FurnishLobby } from './lobby.ts';
import { drawCore, liftDoors, paintWith } from './lobby-shell.ts';
import { directory, lowTable, nameOnWall, reception, roundRug, roundSofa } from './lobby-things.ts';

const CLAY = paint('plaster', [1.05, 0.72, 0.5], 0.05);
const CREAM = paint('plaster', [1.12, 1.02, 0.88], 0.05);
const TILE = paint('ceramic', [0.86, 0.4, 0.2], 0.05);
const GOLD = paint('brass', [1, 0.86, 0.62], 0.12);
const BRONZE = paint('brass', [0.62, 0.5, 0.42], 0.1);
const FLOOR = paint('ceramic', [0.64, 0.34, 0.18], 0.05);
const OAK = paint('beam', [1.12, 0.94, 0.74], 0.1);
const SAND = paint('plaster', [1.1, 1, 0.86], 0.05);
const INK = paint('plaster', [0.34, 0.14, 0.08], 0);
const GLAZES: readonly Vec3[] = [
  [0.12, 0.4, 0.46],
  [0.86, 0.4, 0.2],
  [0.94, 0.8, 0.58],
  [0.18, 0.26, 0.46],
  [0.42, 0.56, 0.38],
  [0.95, 0.62, 0.16],
];

/** Where the spring stands, counted from the wall of the core and from the middle of the hall. */
export const SPRING = {
  pool: { x: 1.7, z: 6.9, r: 2.7, y: 0.3 },
  low: { x: 0.55, z: 6.2, r: 1.15, y: 1.68 },
  high: { x: 0.1, z: 7.45, r: 0.95, y: 3 },
  /** Mouth of the pipe above the upper bowl. */
  mouth: { x: 0.42, z: 7.45, y: 3.86 },
} as const;

/** Seeds from here on show a pool in the shader of the windows, see `towers/hearts.ts`. */
const POOL = 8;

/** Round water. Its uv counts in metres from its own middle. */
function water(d: Draft, x: number, y: number, z: number, r: number, rows: number): void {
  const sides = 40;
  d.use('window', [1, 1, 1], 0, POOL + r, 0.7);
  d.grid(sides, rows, true, (i, j, p) => {
    const a = -((i % sides) / sides) * TAU;
    const q = r * (1 - j / rows);
    p[3] = Math.cos(a) * q;
    p[4] = Math.sin(a) * q;
    p[0] = x + p[3];
    p[1] = y;
    p[2] = z + p[4];
  });
}

/** A hall of clay around a spring. The water falls from bowl to bowl into a wide pool. */
export const spring: FurnishLobby = (hall) => {
  const { x0, x1, half, height } = hall;
  const desk = { x: x0 + 3.2, z: -7.75 };
  const nook = { x: x1 - 3, z: 7.5 };

  const pieces: Piece[] = [
    fountain(x0),
    chimes(x0 + SPRING.pool.x + 0.7, SPRING.pool.z, height),
    ...[-1, 1].map((side) => twistedColumn(x0 + 5.7, side * 3.15, height, side)),
    reception(desk.x, desk.z, 0.1, 2.8, 0.7, TILE, OAK),
    gallery(x0, desk.z - 0.05),
    directory(
      x1 - 3.4,
      2.2,
      -0.28,
      SAND,
      INK,
      [GLAZES[0]!, GLAZES[1]!, GLAZES[5]!],
      'SPRING HOUSE',
      [
        [36, 'SKY GARDEN'],
        [33, 'RAIN TANKS'],
        [26, 'HOMES'],
        [21, 'BATHS'],
        [17, 'HERB GARDEN'],
        [12, 'HOMES'],
        [7, 'POTTERS'],
        [4, 'KITCHEN'],
        [0, 'THE SPRING'],
      ],
    ),
    roundRug(nook.x, nook.z, 1.95, [0.78, 0.42, 0.26], [0.94, 0.86, 0.68]),
    roundSofa(nook.x, nook.z, 0.62, 2, 1.05, [0.24, 0.42, 0.42]),
    lowTable(nook.x - 0.15, nook.z - 0.1, 0.5, TILE),
    ...(
      [
        [x1 - 2.4, -4.35, 0.62, 1.05, 0],
        [x1 - 2.1, -7.2, 0.36, 1.45, 3],
        [x1 - 4.3, -9.3, 0.5, 1.2, 5],
      ] as const
    ).map(([x, z, foot, tall, glaze]) => vaseOnPlinth(x, z, foot, tall, GLAZES[glaze]!)),
    ...[-1.15, 0, 1.15].map((off) => clayLamp(desk.x - 0.9, desk.z + off, 2.75, 0.3, height, 1.5)),
    clayLamp(nook.x, nook.z, 3.1, 0.55, height, 2.8),
    clayLamp(x1 - 3.1, -7, 3.6, 0.45, height, 2.4),
    nameOnWall(x0, 4.35, desk.z - 0.05, 'SPRING HOUSE', 0.34),
  ];

  return {
    bars: paint('brass', [0.72, 0.52, 0.4], 0.15),
    stone: CREAM,
    pieces,
    people: [
      { x: desk.x - 1.05, z: desk.z, turn: 0.1, does: 'stand', host: true },
      { x: x0 + 4.6, z: 5, turn: 2.56, does: 'stand' },
      { x: nook.x + 1.42, z: nook.z + 0.9, turn: Math.PI + 0.6, does: 'sit' },
    ],
    floor(d) {
      paintWith(d, FLOOR, 0.6);
      zone(d, hall, 0, -half, -1.29);
      zone(d, hall, 0, 1.29, half);
      brass(d);
      for (const side of [-1, 1]) zone(d, hall, 0, side * 1.27 - 0.02, side * 1.27 + 0.02);
      // Bands of glazed tiles, darker towards the edges of the way
      for (const side of [-1, 1]) {
        const [a, b] = [side * 0.72, side * 1.25];
        d.use('terracotta', [0.9, 0.62, 0.5], 0.05, 0.3);
        zone(d, hall, 0, Math.min(a, b), Math.max(a, b));
      }
      d.use('mosaic', [1.25, 0.78, 0.5], 0.05, 0.6);
      zone(d, hall, 0, -0.72, 0.72);
      ripples(d);
    },
    ceiling(d) {
      paintWith(d, CREAM);
      zone(d, hall, height, -half, half, false);
      fan(d);
    },
    core(d) {
      drawCore(d, hall, CLAY, paint('mosaic', [0.3, 0.55, 0.85], 0.05), GOLD, BRONZE);
      for (const [k, z] of [-2.65, -4.3].entries())
        liftDoors(d, hall, z, GOLD, BRONZE, k ? 0.85 : 0.3);
    },
  };

  /** Rings of brass spread from the pool through the floor. */
  function ripples(d: Draft): void {
    brass(d);
    for (const [k, r] of [3.15, 3.75, 4.5].entries()) {
      const points: Vec3[] = [];
      for (let i = 0; i <= 60; i++) {
        const a = -Math.PI / 2 + (i / 60) * Math.PI;
        const x = x0 + SPRING.pool.x + Math.cos(a) * r;
        const z = SPRING.pool.z + Math.sin(a) * r;
        if (z > sideAt(hall, x) - 0.2) break;
        points.push([x, -0.006, z]);
      }
      d.tube(points, 0.014 - k * 0.002, 6);
    }
  }

  /** Beams that spread from the arch of the lift, each a little lower than the one before. */
  function fan(d: Draft): void {
    const count = 22;
    const reach = (a: number): number => {
      let r = 2.2;
      while (r < 20) {
        const [x, z] = [x0 + Math.cos(a) * r, Math.sin(a) * r];
        if (x > x1 - 0.12 || Math.abs(z) > sideAt(hall, x) - 0.12) break;
        r += 0.05;
      }
      return r;
    };
    for (let k = 0; k < count; k++) {
      const a = ((k + 0.5) / count - 0.5) * Math.PI;
      const r = reach(a);
      paintWith(d, OAK, (k * 0.37) % 1);
      const deep = 0.13 + 0.15 * (k / (count - 1));
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const middle = (r + 1.95) / 2;
      slab(d, x0 + c * middle, height - deep, s * middle, (r - 1.95) / 2, height + 0.01, 0.05, a, {
        shift: k,
        bevel: 0,
      });
    }
    paintWith(d, GOLD);
    const ring = Array.from({ length: 33 }, (_, i): Vec3 => {
      const a = (i / 32 - 0.5) * Math.PI;
      return [x0 + Math.cos(a) * 1.95, height - 0.12, Math.sin(a) * 1.95];
    });
    d.tube(ring, 0.1, 8);
    warmLine(d);
    d.tube(
      ring.map(([x, , z]): Vec3 => [x, height - 0.235, z]),
      0.018,
      4,
    );
  }
};

/** Three bowls and the pool, with ferns where it stays wet. */
function fountain(x0: number): Piece {
  const { pool, low, high, mouth } = SPRING;
  const ring = 9;
  return {
    x: x0,
    z: 0,
    large: true,
    more: [
      ...Array.from({ length: ring }, (_, i) => {
        const turn = ((i + 0.5) / ring - 0.5) * Math.PI * 1.36;
        const r = pool.r - 0.2;
        return {
          x: pool.x + Math.cos(turn) * r,
          z: pool.z + Math.sin(turn) * r,
          turn,
          hx: 0.2,
          hz: pool.r * Math.tan((Math.PI * 0.68) / ring),
          top: 0.45,
          walkable: true,
        };
      }),
      { x: low.x, z: low.z, hx: low.r * 0.75, hz: low.r * 0.85, bottom: 0, top: low.y + 0.1 },
      { x: 0.1, z: high.z, hx: 0.6, hz: high.r * 0.8, bottom: 0, top: high.y + 0.1 },
    ],
    glow: { x: pool.x, y: 1.1, z: pool.z - 1.4, power: 1.2 },
    draw(d, rng) {
      // The pool with its seat
      paintWith(d, TILE, 0.4);
      const rim: Profile = [
        [pool.r, 0],
        [pool.r, 0.34],
      ];
      lathe(d, pool.x, pool.z, rim, 64);
      paintWith(d, SAND, 0.4);
      lathe(
        d,
        pool.x,
        pool.z,
        [
          [pool.r, 0.34],
          [pool.r + 0.05, 0.37],
          [pool.r + 0.05, 0.43],
          [pool.r + 0.01, 0.455],
          [pool.r - 0.38, 0.455],
          [pool.r - 0.42, 0.43],
          [pool.r - 0.42, 0.12],
        ],
        64,
      );
      warmLine(d);
      d.tube(hoop(pool.x, 0.355, pool.z, pool.r + 0.022, 64), 0.012, 4);
      water(d, pool.x, pool.y, pool.z, pool.r - 0.41, 4);

      for (const { x, z, r, y } of [low, high]) {
        paintWith(d, TILE, 0.5);
        // The glaze ran down in waves before it was fired.
        lathe(
          d,
          x,
          z,
          [
            [0.12, y - 0.72],
            [r * 0.42, y - 0.62],
            [r * 0.78, y - 0.34],
            [r * 0.96, y - 0.05],
            [r + 0.02, y + 0.04],
          ],
          40,
          { plain: true },
        );
        d.use('ceramic', GLAZES[0]!, 0.05, 0.3);
        lathe(
          d,
          x,
          z,
          [
            [r + 0.02, y + 0.04],
            [r + 0.015, y + 0.075],
            [r - 0.05, y + 0.08],
            [r - 0.1, y + 0.03],
            [r - 0.16, y - 0.1],
          ],
          40,
          { plain: true },
        );
        water(d, x, y + 0.015, z, r - 0.1, 2);
        // A foot in the wall carries each bowl.
        paintWith(d, SAND, 0.4);
        slab(d, 0.05, y - 1.05, z, 0.14, y - 0.5, 0.2, 0, { bevel: 0.05 });
      }
      brass(d);
      d.tube(
        curve(
          [
            [-0.05, mouth.y - 0.25, mouth.z],
            [0.12, mouth.y + 0.12, mouth.z],
            [mouth.x - 0.06, mouth.y + 0.12, mouth.z],
            [mouth.x, mouth.y, mouth.z],
          ],
          12,
        ),
        (t) => 0.055 + 0.03 * t ** 4,
        12,
      );
      for (const [x, z, kind, scale] of [
        [0.45, 9.05, 'fern', 0.8],
        [1.05, 8.75, 'reed', 0.62],
        [0.4, 8.35, 'fern', 0.6],
        [0.5, 4.75, 'fern', 0.75],
        [1.2, 4.95, 'fern', 0.5],
      ] as const)
        grow(d, rng, kind, x, 0.3, z, scale, 1);
      for (const [x, z, scale] of [
        [2.5, 8.2, 0.34],
        [3, 7.2, 0.22],
      ] as const)
        grow(d, rng, 'lily', x, pool.y + 0.03, z, scale, 1);
      grow(d, rng, 'trailing', 0.05, high.y + 0.75, high.z + 1.25, 0.8, 1, 0);
      grow(d, rng, 'trailing', 0.05, 5.2, high.z + 2.4, 1, 1.3, 0);
      grow(d, rng, 'trailing', 0.05, 5.4, low.z - 1.6, 0.9, 1.5, 0);
    },
  };
}

/** Pipes of clay on cords. Their lower ends turn once around, like the tower itself. */
function chimes(x: number, z: number, top: number): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      brass(d);
      for (const r of [0.55, 1.05]) d.tube(hoop(0, top - 0.34, 0, r, 40), 0.016, 6);
      for (const [count, r, from, tall] of [
        [24, 1.05, 1.35, 1.25],
        [13, 0.55, 1, 0.95],
      ] as const)
        for (let k = 0; k < count; k++) {
          const t = k / count;
          const a = t * TAU;
          const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
          const low = top - 0.7 - from * (0.25 + t) - rng.range(0, 0.05);
          const long = tall * (0.32 + 0.3 * Math.sin(t * Math.PI));
          d.use('plaster', [0.8, 0.8, 0.76], 0, 0.4);
          d.tube(
            [
              [c, low + long, s],
              [c, top - 0.34, s],
            ],
            0.0025,
            3,
          );
          const tint = GLAZES[k % 4 === 0 ? 0 : k % 4 === 2 ? 2 : 1]!;
          d.use('ceramic', tint, 0.05, 0.3);
          lathe(
            d,
            c,
            s,
            [
              [0.028, low],
              [0.036, low + 0.01],
              [0.032, low + long * 0.9],
              [0.014, low + long],
            ],
            9,
            { plain: true },
          );
        }
    },
  };
}

/** Column that turns around itself on the way up. */
function twistedColumn(x: number, z: number, height: number, way: number): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.3, hz: 0.3, top: height },
    draw(d) {
      paintWith(d, TILE, 0.5);
      const rows = 20;
      const profile = Array.from({ length: rows + 1 }, (_, j) => {
        const t = j / rows;
        const r = 0.24 + 0.05 * (1 - t) ** 3 + 0.42 * Math.max(0, (t - 0.72) / 0.28) ** 2.4;
        return [r, 0.12 + t * (height - 0.1)] as const;
      });
      const sides = 40;
      // The fluting turns with the height, so the usual lathe would cut it off.
      d.grid(sides, rows, true, (i, j, p) => {
        const a = -((i % sides) / sides) * TAU;
        const [r, y] = profile[j]!;
        const flute = 1 + 0.11 * Math.cos(a * 5 + way * (j / rows) * 5.2);
        p[0] = Math.cos(a) * r * flute;
        p[1] = y;
        p[2] = Math.sin(a) * r * flute;
        p[3] = 0.15 + (i / sides) * 0.9;
        p[4] = y * 0.15;
      });
      paintWith(d, SAND, 0.4);
      lathe(
        d,
        0,
        0,
        [
          [0.42, 0],
          [0.42, 0.07],
          [0.36, 0.1],
          [0.3, 0.16],
        ],
        28,
        { plain: true },
      );
      warmLine(d);
      d.tube(hoop(0, 0.085, 0, 0.4, 28), 0.01, 4);
    },
  };
}

/** Vase whose shape and glaze come from its own random numbers. */
function vase(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  tall: number,
  glaze: Vec3,
): void {
  const belly = rng.range(0.24, 0.36) * tall;
  const at = rng.range(0.35, 0.62);
  const neck = rng.range(0.1, 0.16) * tall;
  const profile = Array.from({ length: 15 }, (_, j) => {
    const t = j / 14;
    const bulge = Math.exp(-(((t - at) / 0.24) ** 2));
    const lip = Math.max(0, (t - 0.9) / 0.1) ** 2 * neck * 0.6;
    return [neck * (0.95 - 0.1 * t) + (belly - neck) * bulge + lip, y + t * tall] as const;
  });
  const sides = 24;
  d.use('ceramic', glaze, 0.05, 0.3);
  lathe(d, x, z, profile, sides, { plain: true });
  // Inside of the neck
  const [r, top] = profile.at(-1)!;
  d.use('plaster', [0.3, 0.2, 0.14], 0, 0.4, 0.6);
  lathe(
    d,
    x,
    z,
    [
      [r, top],
      [r * 0.8, top - 0.01],
      [r * 0.62, top - 0.09 * tall],
    ],
    sides,
    { plain: true },
  );
  brass(d);
  const band = profile[Math.round(at * 14)]!;
  d.tube(hoop(x, band[1], z, band[0] + 0.001, 24), 0.006, 4);
}

function vaseOnPlinth(x: number, z: number, foot: number, tall: number, glaze: Vec3): Piece {
  return {
    x,
    z,
    solid: { hx: 0.36, hz: 0.36, top: foot + tall },
    draw(d, rng) {
      paintWith(d, SAND, 0.4);
      lathe(
        d,
        0,
        0,
        [
          [0.36, 0],
          [0.36, foot - 0.02],
          [0.345, foot],
        ],
        32,
        { plain: true },
      );
      disc(d, 0, foot, 0, 0.345, 32);
      warmLine(d);
      d.tube(hoop(0, 0.02, 0, 0.375, 32), 0.012, 4);
      vase(d, rng, 0, foot, 0, tall, glaze);
    },
  };
}

/** Arched frames on the wall, each with a lamp and the work of a potter. */
function gallery(x: number, z: number): Piece {
  const [wide, tall, gap] = [0.86, 1.02, 0.2];
  return {
    x,
    z,
    large: true,
    glow: { x: 0.6, y: 2, power: 1.4 },
    solid: { hx: 0.2, hz: 2.6, top: 0.5, bottom: 0 },
    draw(d, rng) {
      // A long chest below the frames
      paintWith(d, OAK, 0.2);
      slab(d, 0.14, 0.06, 0, 0.14, 0.52, 2.58, 0, { bevel: 0.01 });
      paintWith(d, BRONZE);
      for (let k = -2; k <= 2; k++) slab(d, 0.285, 0.36, k * 1.04, 0.008, 0.38, 0.12);
      for (let row = 0; row < 2; row++)
        for (let k = 0; k < 5; k++) {
          const at = (k - 2) * (wide + gap);
          const y = 0.78 + row * (tall + 0.42);
          const r = wide / 2;
          const arch: Vec3[] = [
            [0.05, y, -r],
            ...Array.from({ length: 13 }, (_, i): Vec3 => {
              const a = Math.PI - (i / 12) * Math.PI;
              return [0.05, y + tall - r + Math.sin(a) * r, Math.cos(a) * r];
            }),
            [0.05, y, r],
          ].map(([ax, ay, az]): Vec3 => [ax!, ay!, az! + at]);
          // Dark ground, so that the glaze shines
          d.use('plaster', [0.42, 0.2, 0.13], 0, 0.4);
          const first = d.vertex(0.012, y + tall * 0.45, at, 1, 0, 0, at, y);
          for (const [, ay, az] of arch) d.vertex(0.012, ay, az, 1, 0, 0, az, ay);
          for (let i = 0; i < arch.length; i++)
            d.out.triangle(first, first + 1 + ((i + 1) % arch.length), first + 1 + i);
          paintWith(d, SAND, 0.4);
          d.tube(arch, 0.05, 6);
          slab(d, 0.12, y - 0.05, at, 0.13, y, r + 0.05, 0, { bevel: 0.012 });
          warmLine(d);
          d.tube(
            arch
              .slice(1, -1)
              .map(([, ay, az]): Vec3 => [0.03, y + (ay - y) * 0.955, at + (az - at) * 0.88]),
            0.01,
            4,
          );
          fine(d, () =>
            vase(
              d,
              rng,
              0.14,
              y,
              at,
              rng.range(0.42, 0.74),
              GLAZES[(k * 2 + row * 3) % GLAZES.length]!,
            ),
          );
        }
    },
  };
}

/** Wide bell of clay with a golden inside. */
function clayLamp(x: number, z: number, low: number, r: number, top: number, power: number): Piece {
  return {
    x,
    z,
    large: true,
    glow: { y: low - 0.1, power },
    draw(d) {
      d.use('iron', [0.3, 0.3, 0.32], 0.1, 0.3);
      d.tube(
        [
          [0, low + r * 0.9, 0],
          [0, top, 0],
        ],
        0.007,
        5,
      );
      brass(d);
      lathe(
        d,
        0,
        0,
        [
          [0.05, top - 0.04],
          [0.06, top],
        ],
        14,
      );
      paintWith(d, TILE, 0.5);
      lathe(
        d,
        0,
        0,
        [
          [r, low],
          [r * 0.97, low + r * 0.28],
          [r * 0.72, low + r * 0.62],
          [r * 0.3, low + r * 0.84],
          [0.03, low + r * 0.95],
        ],
        30,
        { plain: true },
      );
      d.use('emissive', [1, 0.82, 0.58], 0, 0.16);
      lathe(
        d,
        0,
        0,
        [
          [0.03, low + r * 0.9],
          [r * 0.28, low + r * 0.8],
          [r * 0.69, low + r * 0.59],
          [r * 0.94, low + r * 0.27],
          [r, low],
        ],
        30,
        { plain: true },
      );
      glow(d);
      lathe(
        d,
        0,
        0,
        [
          [0, low + r * 0.1],
          [r * 0.2, low + r * 0.18],
          [r * 0.22, low + r * 0.32],
          [r * 0.12, low + r * 0.46],
        ],
        14,
        { plain: true },
      );
    },
  };
}
