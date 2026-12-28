import { Random } from '../random.ts';
import { ball, hoop, lathe, TAU } from '../street/shapes.ts';
import type { SurfaceMesh, Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { BUD, LIFT, STONE_FOOT, STONE_SPOTS, TOP } from './layout.ts';
import { RING, STONE_BASE } from './light.ts';
import { drawing } from './masonry.ts';
import { CHANNELS, STONES } from './stones.ts';

/** The singing stones, the channels between them, the golden bud, and the glass lift. */

/** Flat facet. Crystals have no soft edges. */
function facet(d: Draft, points: readonly Vec3[]): void {
  const [a, b, c] = points as [Vec3, Vec3, Vec3];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const n = [
    u[1] * w[2] - u[2] * w[1],
    u[2] * w[0] - u[0] * w[2],
    u[0] * w[1] - u[1] * w[0],
  ] as const;
  const l = Math.hypot(...n) || 1;
  const first = d.out.vertices;
  points.forEach(([x, y, z], i) =>
    d.vertex(x, y, z, n[0] / l, n[1] / l, n[2] / l, i === 1 || i === 2 ? 1 : 0, y),
  );
  for (let i = 2; i < points.length; i++) d.out.triangle(first, first + i - 1, first + i);
}

/** Radius of a stone, and the heights of its gold rings: one at the top of every part of light. */
export const stoneRadius = (rings: number): number => 0.27 + rings * 0.006;
export const ringHeights = (rings: number): number[] =>
  Array.from({ length: rings }, (_, j) => STONE_BASE + (j + 1) * RING);

/**
 * All six stones. Occlusion holds the height in parts of light, wear is 0 for the main crystal and
 * 1 for the small ones at its foot, and the seed is the number of the stone. The main crystal has
 * no tip of glass, because it would be counted as one more part.
 */
export const buildStones = (): SurfaceMesh =>
  drawing((d) => {
    const rng = new Random(2026);
    STONES.forEach(({ rings }, k) => {
      const { x, z } = STONE_SPOTS[k]!;
      const crystal = (
        cx: number,
        cz: number,
        radius: number,
        rows: number,
        row: number,
        small: number,
        lean: Vec3,
      ): void => {
        const turn = rng.range(0, TAU);
        const corners = Array.from({ length: 6 }, (_, i) => ({
          a: turn - (i / 6) * TAU + rng.range(-0.13, 0.13),
          r: radius * rng.range(0.9, 1.08),
        }));
        const at = (i: number, y: number, wide: number): Vec3 => {
          const { a, r } = corners[i % 6]!;
          return [
            cx + Math.cos(a) * r * wide + lean[0] * y,
            // The lowest edge hides in the foot.
            STONE_BASE + (y || -0.02),
            cz + Math.sin(a) * r * wide + lean[2] * y,
          ];
        };
        const total = rows * row;
        const width = (y: number): number =>
          0.86 + 0.2 * Math.sin(Math.PI * (0.12 + (y / total) * 0.7));
        const tip: Vec3 = [
          cx + rng.range(-0.3, 0.3) * radius + lean[0] * total,
          STONE_BASE + total + radius * 0.9,
          cz + rng.range(-0.3, 0.3) * radius + lean[2] * total,
        ];
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < 6; i++) {
            const y0 = j * row;
            const y1 = (j + 1) * row;
            const { brush } = d.out;
            brush.occlusion = small ? 0 : j + 0.5;
            const grooves = small ? 0 : 0.034;
            const steps: readonly (readonly [number, number])[] = [
              [y0, width(y0) - grooves * 2.4],
              [y0 + grooves, width(y0)],
              [y1 - grooves, width(y1)],
              [y1, width(y1) - grooves * 2.4],
            ];
            const parts = small
              ? [[steps[0]!, steps[3]!] as const]
              : [0, 1, 2].map((q) => [steps[q]!, steps[q + 1]!] as const);
            for (const [low, high] of parts)
              facet(d, [
                at(i, low[0], low[1]),
                at(i + 1, low[0], low[1]),
                at(i + 1, high[0], high[1]),
                at(i, high[0], high[1]),
              ]);
          }
        if (!small) return;
        d.out.brush.occlusion = 0;
        for (let i = 0; i < 6; i++)
          facet(d, [at(i, total, width(total)), at(i + 1, total, width(total)), tip]);
      };
      d.use('glass', [1, 1, 1], 0, k, 0);
      crystal(x, z, stoneRadius(rings), rings, RING, 0, [0, 0, 0]);
      d.use('glass', [1, 1, 1], 1, k, 0);
      const count = 7;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + rng.range(-0.25, 0.25);
        const far = rng.range(0.4, 0.5);
        const lean = rng.range(0.5, 0.95);
        crystal(
          x + Math.cos(a) * far,
          z + Math.sin(a) * far,
          rng.range(0.06, 0.12),
          1,
          // Low enough to leave the first ring free
          rng.range(0.07, 0.15),
          1,
          [Math.cos(a) * lean, 0, Math.sin(a) * lean],
        );
      }
    });
  });

/** The gold rings of the stones, as many as the touches that a stone rings for, and gold points. */
export const buildCollars = (): SurfaceMesh =>
  drawing((d) => {
    STONES.forEach(({ rings }, k) => {
      const { x, z } = STONE_SPOTS[k]!;
      d.use('brass', [1, 0.82, 0.5], 0.1);
      const r = stoneRadius(rings);
      const heights = ringHeights(rings);
      for (const y of heights) d.tube(hoop(x, y, z, r + 0.022, 28), 0.027, 6);
      // Slimmer than the rings, so that nobody takes it for one of them
      const top = heights.at(-1)!;
      lathe(
        d,
        x,
        z,
        [
          [r * 0.94, top - 0.01],
          [r * 0.7, top + 0.05],
          [r * 0.3, top + 0.11],
          [r * 0.16, top + 0.2],
          [0.002, top + 0.34],
        ],
        24,
      );
    });
  });

/** Way of each channel, from the edge of one stone's foot to the next. */
export const channelLine = (index: number, steps = 24): readonly (readonly [number, number])[] => {
  const [a, b] = CHANNELS[index]!;
  const [p, q] = [STONE_SPOTS[a]!, STONE_SPOTS[b]!];
  const apart = Math.min(Math.abs(a - b), 6 - Math.abs(a - b));
  const points = Array.from({ length: 65 }, (_, i): readonly [number, number] => {
    const t = i / 64;
    const x = p.x + (q.x - p.x) * t;
    const z = p.z + (q.z - p.z) * t;
    // Neighbours are joined by an arc, the others by a line that bends around the bud.
    const bend = (apart === 1 ? 0.62 : 0.28) * Math.sin(Math.PI * t);
    const l = Math.hypot(x, z) || 1;
    return [x + (x / l) * bend, z + (z / l) * bend];
  }).filter(
    ([x, z]) =>
      Math.hypot(x - p.x, z - p.z) > STONE_FOOT - 0.02 &&
      Math.hypot(x - q.x, z - q.z) > STONE_FOOT - 0.02,
  );
  return Array.from({ length: steps + 1 }, (_, i) => {
    const at = (i / steps) * (points.length - 1);
    const k = Math.min(points.length - 2, Math.floor(at));
    const f = at - k;
    const [u, v] = [points[k]!, points[k + 1]!];
    return [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f] as const;
  });
};

/** Grooves with glass. The seed is the number of the channel, u runs from 0 to 1 along it. */
export const buildChannels = (): SurfaceMesh =>
  drawing((d) => {
    CHANNELS.forEach((_, k) => {
      const line = channelLine(k);
      const strip = (from: number, to: number, y: number): void =>
        d.grid(line.length - 1, 1, false, (i, j, p) => {
          const [x, z] = line[i]!;
          const [ax, az] = line[Math.max(0, i - 1)]!;
          const [bx, bz] = line[Math.min(line.length - 1, i + 1)]!;
          const l = Math.hypot(bx - ax, bz - az);
          const side = j ? from : to;
          p[0] = x - ((bz - az) / l) * side;
          p[1] = y;
          p[2] = z + ((bx - ax) / l) * side;
          p[3] = i / (line.length - 1);
          p[4] = j;
        });
      d.use('brass', [1, 0.82, 0.5], 0.1, k);
      strip(-0.17, -0.12, TOP + 0.012);
      strip(0.12, 0.17, TOP + 0.012);
      d.use('glass', [1, 1, 1], 0, k);
      strip(-0.12, 0.12, TOP + 0.009);
    });
  });

/** Rows of petals: how many, how long, how far they open, and where their hinge is. */
export const PETALS = [
  { count: 9, long: 1.25, wide: 0.62, shut: 1.42, open: 0.38, foot: 0.62 },
  { count: 8, long: 1.35, wide: 0.6, shut: 1.5, open: 0.82, foot: 0.48 },
  { count: 6, long: 1.2, wide: 0.52, shut: 1.54, open: 1.16, foot: 0.32 },
] as const;
export const BUD_FOOT = TOP + 0.42;

/**
 * One petal of a row that lies along +x with its hinge at the origin. The uv is the share across and
 * along it.
 */
export const buildPetal = (row: 0 | 1 | 2): SurfaceMesh =>
  drawing((d) => {
    const { long, wide } = PETALS[row];
    d.sheet(
      8,
      12,
      0.022,
      (i, j, p) => {
        const s = (i / 8) * 2 - 1;
        const t = j / 12;
        const half = (wide / 2) * Math.sin(Math.PI * (0.1 + 0.9 * t) ** 0.85) ** 0.75;
        const cup = 0.24 * s * s * half * 2 + 0.05 * Math.sin(Math.PI * t);
        p[0] = long * t;
        p[1] = cup + 0.24 * t ** 2.2 * long * 0.6;
        p[2] = -s * half;
        p[3] = i / 8;
        p[4] = t;
      },
      () => d.use('ceramic', [1, 1, 1], 0, 1),
      () => d.use('ceramic', [1, 1, 1], 0, 0),
      'sharp',
    );
  });

export const BUD_RADIUS = BUD;

/** Height of the cabin up to its roof. */
export const CABIN = 2.62;

/** Floor, frame and roof of the cabin. Its floor is the origin and its door looks along +x. */
export const buildCabin = (lamp = true): SurfaceMesh =>
  drawing((d) => {
    const r = LIFT.radius;
    d.use('limestone', [1, 0.96, 0.88], 0.1);
    lathe(
      d,
      0,
      0,
      [
        [r - 0.25, -0.16],
        [r + 0.02, -0.12],
        [r + 0.06, -0.03],
        [r + 0.02, 0.005],
        [r - 0.14, 0.01],
      ],
      56,
    );
    d.use('mosaic', [0.5, 0.95, 1], 0.1, 0.6);
    lathe(
      d,
      0,
      0,
      [
        [r - 0.14, 0.01],
        [r - 0.42, 0.012],
      ],
      56,
    );
    d.use('beam', [0.9, 0.72, 0.52], 0.1);
    lathe(
      d,
      0,
      0,
      [
        [r - 0.42, 0.012],
        [0.001, 0.013],
      ],
      40,
    );
    d.use('brass', [1, 0.82, 0.52], 0.1);
    for (const y of [0.03, 0.95, CABIN - 0.12]) {
      const open = y > 0.5 && y < 2 ? LIFT.door : y < 0.5 ? 0 : 0;
      const points: Vec3[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = open + ((TAU - open * 2) * i) / 48;
        points.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
      d.tube(points, y > 0.5 && y < 2 ? 0.024 : 0.034, 6);
    }
    const ribs = 10;
    for (let k = 0; k < ribs; k++) {
      const a = LIFT.door + ((TAU - LIFT.door * 2) * k) / (ribs - 1);
      const c = Math.cos(a);
      const s = Math.sin(a);
      // The ribs bend inwards above the glass and carry the lantern.
      d.tube(
        [
          [c * r, 0, s * r],
          [c * r, 1.2, s * r],
          [c * r, CABIN - 0.1, s * r],
          [c * r * 0.88, CABIN + 0.14, s * r * 0.88],
          [c * r * 0.5, CABIN + 0.34, s * r * 0.5],
          [c * 0.1, CABIN + 0.4, s * 0.1],
        ],
        k === 0 || k === ribs - 1 ? 0.034 : 0.022,
        6,
      );
    }
    d.use('ceramic', [1, 0.98, 0.92], 0.05, 0.3);
    lathe(
      d,
      0,
      0,
      [
        [r * 0.62, CABIN + 0.24],
        [r * 0.66, CABIN + 0.32],
        [r * 0.4, CABIN + 0.44],
        [0.16, CABIN + 0.5],
        [0.1, CABIN + 0.66],
        [0.002, CABIN + 0.7],
      ],
      40,
    );
    // Underside of the roof
    lathe(
      d,
      0,
      0,
      [
        [0.002, CABIN + 0.36],
        [r * 0.4, CABIN + 0.33],
        [r * 0.62, CABIN + 0.24],
      ],
      40,
    );
    if (!lamp) return;
    d.use('emissive', [1, 0.76, 0.46], 0, 0.8);
    ball(d, 0, CABIN + 0.2, 0, 0.13, 14);
  });

/** Curved glass around the cabin, open at the door. */
export const buildGlass = (): SurfaceMesh =>
  drawing((d) => {
    const r = LIFT.radius - 0.01;
    d.use('glass', [1, 1, 1], 0, 0);
    d.grid(44, 1, false, (i, j, p) => {
      const a = -LIFT.door - ((TAU - LIFT.door * 2) * i) / 44;
      p[0] = Math.cos(a) * r;
      p[1] = j ? CABIN - 0.12 : 0.05;
      p[2] = Math.sin(a) * r;
      p[3] = i / 44;
      p[4] = j;
    });
  });

/** Posts around the lift that nobody can walk through, at the angles that are not the door. */
export const CAGE: readonly { x: number; z: number; r: number }[] = Array.from(
  { length: 15 },
  (_, k) => {
    const a = LIFT.door + ((TAU - LIFT.door * 2) * k) / 14;
    return { x: Math.cos(a) * LIFT.radius, z: Math.sin(a) * LIFT.radius, r: 0.1 };
  },
);
