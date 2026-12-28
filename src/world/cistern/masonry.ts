import type { Vec3 } from '../surface.ts';
import { SurfaceBuilder, type SurfaceMesh } from '../surface.ts';
import { ball, lathe, TAU } from '../street/shapes.ts';
import { Draft } from '../towers/draft.ts';
import { BAY, BED, COLUMN, PLINTH, SPRING } from './layout.ts';

/** Parts of the hall that stand many times in it: columns, arches and vaults. */

const STONE: Vec3 = [0.92, 0.95, 0.96];
const WARM: Vec3 = [1.02, 0.94, 0.84];
const BRICK: Vec3 = [0.95, 0.8, 0.74];

export const drawing = (draw: (d: Draft) => void): SurfaceMesh => {
  const out = new SurfaceBuilder();
  draw(new Draft(out, 0, 0, 0, 0, 0));
  return out.build();
};

/** Soft bulge of the shaft that makes a column look alive. */
const shaftRadius = (t: number): number =>
  COLUMN.radius * (1 - 0.13 * t ** 1.6 + 0.02 * Math.sin(Math.PI * t));

function base(d: Draft): void {
  d.use('limestone', STONE, 0.75, 0, 0.8);
  d.block(0, BED - 0.1, 0, PLINTH, 0.14, PLINTH);
  d.use('limestone', STONE, 0.6, 0, 0.9);
  const torus = (y: number, r: number, h: number): [number, number][] =>
    [0, 1, 2, 3, 4, 5].map((k) => {
      const a = -Math.PI / 2 + (k / 5) * Math.PI;
      return [r + Math.cos(a) * h * 0.62, y + h / 2 + (Math.sin(a) * h) / 2];
    });
  lathe(
    d,
    0,
    0,
    [
      ...torus(0.14, 0.52, 0.17),
      [0.49, 0.335],
      [0.455, 0.37],
      [0.46, 0.42],
      ...torus(0.43, 0.455, 0.12),
      [0.47, 0.57],
      [shaftRadius(0) + 0.015, COLUMN.base],
    ],
    30,
  );
}

const ROWS = [1, 1, 34, 40] as const;

/** 0 is smooth, 1 has upright flutes, 2 has flutes that wind upwards, 3 is carved with drops. */
export type ColumnKind = 0 | 1 | 2 | 3;

function shaft(d: Draft, kind: ColumnKind): void {
  const { base: low, shaft: high } = COLUMN;
  const tall = high - low;
  d.use('limestone', kind === 3 ? [0.86, 0.98, 0.93] : kind ? STONE : WARM, 0.4, 0, 1);
  const sides = [30, 80, 60, 64][kind]!;
  const rows = Math.max(ROWS[kind], 10);
  d.grid(sides, rows, true, (i, j, p) => {
    const t = j / rows;
    const angle = (-(i % sides) / sides) * TAU;
    let r = shaftRadius(t);
    const y = low + tall * t;
    // Flutes run out softly at both ends.
    const ends = Math.min(1, t * 14, (1 - t) * 14);
    if (kind === 1) r -= 0.028 * ends * Math.abs(Math.sin(angle * 10)) ** 0.7;
    if (kind === 2) r -= 0.036 * ends * Math.abs(Math.sin(angle * 5 + t * 9)) ** 0.8;
    if (kind === 3) {
      // Rows of hanging drops, as on the crying column of an old story.
      const row = t * 13;
      const u = ((((angle / TAU) * 8 + (Math.floor(row) % 2) * 0.5) % 1) + 1) % 1;
      const v = row % 1;
      const wide = 0.4 * Math.sin(Math.PI * Math.min(1, v * 1.05) ** 0.62);
      const edge = wide - Math.abs(u - 0.5);
      r += edge > 0 ? 0.034 * Math.min(1, edge * 7) * ends : 0;
    }
    p[0] = Math.cos(angle) * r;
    p[1] = y;
    p[2] = Math.sin(angle) * r;
    p[3] = (i / sides) * TAU * COLUMN.radius;
    p[4] = y;
    p[5] = 0.86 + 0.14 * Math.min(1, t * 5);
  });
  d.use('limestone', STONE, 0.4, 0, 0.95);
  const top = shaftRadius(1);
  lathe(
    d,
    0,
    0,
    [
      [top, high - 0.1],
      [top + 0.05, high - 0.07],
      [top + 0.07, high - 0.03],
      [top + 0.05, high + 0.01],
      [top, high + 0.04],
    ],
    30,
  );
}

/** Radius of the bell below the leaves of a capital. */
const bell = (t: number): number => shaftRadius(1) + 0.02 + 0.2 * t ** 2.4;

function capital(d: Draft): void {
  const { shaft: low, capital: high, impost } = COLUMN;
  const tall = high - low - 0.13;
  d.use('limestone', [0.7, 0.75, 0.74], 0.5, 0, 0.55);
  lathe(
    d,
    0,
    0,
    Array.from({ length: 7 }, (_, k): [number, number] => [bell(k / 6), low + (tall * k) / 6]),
    24,
  );
  const front = (): void => void d.use('limestone', STONE, 0.35, 0, 1);
  const back = (): void => void d.use('limestone', [0.75, 0.79, 0.78], 0.4, 0, 0.7);
  for (const [row, count, reach, tip, wide] of [
    [0, 8, 0.52, 0.13, 0.23],
    [1, 8, 0.86, 0.19, 0.25],
  ] as const) {
    for (let k = 0; k < count; k++) {
      const middle = ((k + row * 0.5) / count) * TAU;
      d.sheet(
        4,
        9,
        0.022,
        (i, j, p) => {
          const s = 1 - (i / 4) * 2;
          const t = j / 9;
          const h = reach * t;
          // The tip bends over and hangs down a little.
          const out = 0.018 + row * 0.012 + tip * t ** 3.2;
          const y = low + tall * (h - 0.16 * Math.max(0, t - 0.72) ** 1.4);
          const fringe = 1 + 0.16 * Math.sin(t * 24) * (Math.abs(s) > 0.9 ? 1 : 0);
          const half = wide * Math.sin(Math.PI * (0.16 + 0.8 * t)) ** 0.7 * fringe;
          const r = bell(h) + out + 0.03 * (1 - s * s) - 0.02 * Math.abs(s);
          const a = middle + (s * half * 0.5) / r;
          p[0] = Math.cos(a) * r;
          p[1] = y;
          p[2] = Math.sin(a) * r;
          p[3] = s * half;
          p[4] = h;
          p[5] = 0.55 + 0.45 * t;
        },
        front,
        back,
        'sharp',
      );
    }
  }
  // Two spirals meet below every corner of the plate.
  front();
  for (let k = 0; k < 4; k++) {
    const corner = (k / 4) * TAU + TAU / 8;
    for (const side of [-1, 1]) {
      const points: Vec3[] = [];
      for (let j = 0; j <= 20; j++) {
        const t = j / 20;
        const turn = t * TAU * 1.35;
        const coil = 0.105 * (1 - t * 0.78);
        const stem = Math.max(0, 1 - t * 5);
        const away = 0.71 - 0.02 + Math.cos(turn) * coil - stem * 0.18;
        const a = corner + side * (0.05 + stem * 0.32);
        points.push([
          Math.cos(a) * away,
          high - 0.26 + Math.sin(turn) * coil - stem * 0.1,
          Math.sin(a) * away,
        ]);
      }
      d.tube(points, (t) => 0.032 * (1 - t * 0.4), 5);
    }
    const flower = (k / 4) * TAU;
    ball(d, Math.cos(flower) * 0.57, high - 0.07, Math.sin(flower) * 0.57, 0.075, 7);
  }
  // The plate has hollow sides, and the block above it carries the arches.
  const n = 24;
  const outline = (i: number, half: number, hollow: number): readonly [number, number] => {
    const at = (i % n) / 6;
    const f = (at % 1) * 2 - 1;
    const depth = half - hollow * (1 - f * f);
    const a = (-Math.floor(at) / 4) * TAU;
    return [
      depth * Math.cos(a) + f * half * Math.sin(a),
      depth * Math.sin(a) - f * half * Math.cos(a),
    ];
  };
  // Pairs of height and half the width: closed below and above
  const plate = (steps: readonly (readonly [y: number, half: number])[]): void => {
    for (let k = 0; k + 1 < steps.length; k++)
      d.grid(n, 1, true, (i, j, p) => {
        const [y, half] = steps[k + j]!;
        const [x, z] = outline(i, half, half > 0 ? 0.11 : 0);
        p[0] = x;
        p[1] = y;
        p[2] = z;
        p[3] = (i / n) * 4.8;
        p[4] = y + half;
      });
  };
  plate([
    [high - 0.13, 0],
    [high - 0.13, 0.59],
    [high - 0.05, 0.6],
    [high - 0.05, 0.64],
    [high, 0.64],
    [high, 0],
  ]);
  d.use('limestone', WARM, 0.45, 0, 0.9);
  const [h0, h1] = [0.46, 0.6];
  const ring = (y: number, h: number): Vec3[] => [
    [h, y, h],
    [h, y, -h],
    [-h, y, -h],
    [-h, y, h],
  ];
  const [a, b] = [ring(high, h0), ring(impost - 0.12, h1)];
  for (let k = 0; k < 4; k++) d.quad(a[k]!, a[(k + 1) % 4]!, b[(k + 1) % 4]!, b[k]!);
  d.block(0, impost - 0.12, 0, h1 + 0.03, impost, h1 + 0.03);
  // A disc with a seed on each side of the block
  for (let k = 0; k < 4; k++) {
    const turn = (k / 4) * TAU;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const at = (r: number, y: number, side: number): Vec3 => [
      c * r - s * side,
      y,
      s * r + c * side,
    ];
    const y = (high + impost - 0.12) / 2;
    d.tube(
      Array.from({ length: 17 }, (_, i) => {
        const q = (i / 16) * TAU;
        return at(0.545 + Math.sin(q) * 0.03, y + Math.sin(q) * 0.15, Math.cos(q) * 0.15);
      }),
      0.018,
      4,
    );
    const [bx, by, bz] = at(0.53, y, 0);
    ball(d, bx, by, bz, 0.06, 6, 1.5);
  }
}

export const buildColumn = (kind: ColumnKind): SurfaceMesh =>
  drawing((d) => {
    base(d);
    shaft(d, kind);
    capital(d);
  });

/** Half the width of an arch, and its inner radius. */
const WIDE = 0.46;
const INNER = BAY / 2 - 0.5;
const STONES = 19;

/** Arch along x whose middle is the origin. Bricks and pale stones take turns. */
export const buildArch = (): SurfaceMesh =>
  drawing((d) => {
    const outer = BAY / 2 + 0.03;
    for (let k = 0; k < STONES; k++) {
      const pale = k % 2 === 0;
      const deep = pale ? 0.018 : 0;
      const from = (k / STONES) * Math.PI + 0.003;
      const to = ((k + 1) / STONES) * Math.PI - 0.003;
      const tone = 0.88 + ((k * 7) % 5) * 0.04;
      if (pale) d.use('limestone', [1.0 * tone, 0.95 * tone, 0.86 * tone], 0.35, 0, 0.95);
      else d.use('brick', [BRICK[0] * tone, BRICK[1] * tone, BRICK[2] * tone], 0.4, 0, 0.9);
      const w = WIDE + deep;
      const r = INNER - deep;
      const cut: [number, number][] = [
        [-w, outer],
        [-w, r + 0.03],
        [-w + 0.03, r],
        [w - 0.03, r],
        [w, r + 0.03],
        [w, outer],
      ];
      for (let c = 0; c + 1 < cut.length; c++)
        d.grid(2, 1, false, (i, j, p) => {
          const a = from + ((to - from) * i) / 2;
          const [z, far] = cut[c + j]!;
          p[0] = -Math.cos(a) * far;
          p[1] = SPRING + Math.sin(a) * far;
          p[2] = z;
          p[3] = a * INNER;
          p[4] = c === 2 ? z : far;
          p[5] = c === 2 ? 1 : 1 - 0.45 * j ** 2 * (c < 2 ? 0 : 1);
        });
    }
  });

const R = BAY / 2;
const barrel = (s: number): number => Math.sqrt(Math.max(0, R * R - s * s));

/** Vault over one bay. With an opening it has a round light well in its crown. */
export const buildVault = (hole: number): SurfaceMesh =>
  drawing((d) => {
    const across = 12;
    const rows = 12;
    for (let web = 0; web < 4; web++) {
      const turn = (web / 4) * TAU;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const tone = 0.94 + web * 0.02;
      d.use('brick', [BRICK[0] * tone, BRICK[1] * tone, BRICK[2] * tone], 0.45);
      d.grid(across, rows, false, (i, j, p) => {
        const a = (0.5 - i / across) * (TAU / 4);
        const t = j / rows;
        // From the opening, or a point, to the straight side of the bay
        const edge = R / Math.cos(a);
        const far = Math.max(hole, 0.002) + (edge - Math.max(hole, 0.002)) * t;
        const x = Math.cos(a) * far;
        const z = Math.sin(a) * far;
        p[0] = x * c - z * s;
        p[1] = SPRING + barrel(z);
        p[2] = x * s + z * c;
        p[3] = x;
        p[4] = R * Math.asin(Math.max(-1, Math.min(1, z / R)));
        const corner = Math.min(Math.abs(x), Math.abs(z)) / R;
        p[5] = 1 - 0.55 * corner ** 2.5;
      });
    }
    // Ribs over both diagonals
    d.use('limestone', [0.9, 0.9, 0.86], 0.45, 0, 0.92);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + TAU / 8;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const start = Math.max(hole, 0.12);
      const end = R * Math.SQRT2 - 0.72;
      const cut: readonly (readonly [number, number])[] = [
        [-0.13, 0.03],
        [-0.11, -0.09],
        [-0.05, -0.15],
        [0.05, -0.15],
        [0.11, -0.09],
        [0.13, 0.03],
      ];
      d.grid(5, 14, false, (i, j, p) => {
        const far = start + (end - start) * (1 - (1 - j / 14) ** 1.6);
        const [side, down] = cut[i]!;
        p[0] = c * far + s * side;
        p[1] = SPRING + barrel(far / Math.SQRT2) + down;
        p[2] = s * far - c * side;
        p[3] = side;
        p[4] = far;
      });
    }
    const y = SPRING + R;
    if (hole > 0) {
      d.use('limestone', WARM, 0.5, 0, 0.95);
      lathe(
        d,
        0,
        0,
        [
          [hole - 0.1, y + 0.3],
          [hole - 0.12, y - 0.04],
          [hole - 0.06, y - 0.16],
          [hole + 0.08, y - 0.2],
          [hole + 0.2, y - 0.14],
          [hole + 0.26, y + 0.02],
        ],
        36,
      );
      // Wall of the well, seen from below
      d.use('rock', [0.75, 0.85, 0.8], 0.8, 0, 0.8);
      d.grid(24, 4, true, (i, j, p) => {
        const a = ((i % 24) / 24) * TAU;
        const r = hole - 0.1 + (j % 2) * 0.05;
        p[0] = Math.cos(a) * r;
        p[1] = y + 0.2 + j * 1.6;
        p[2] = Math.sin(a) * r;
        p[3] = a * r;
        p[4] = p[1]!;
      });
      return;
    }
    // Rosette in the crown
    d.use('limestone', WARM, 0.4, 0, 0.95);
    lathe(
      d,
      0,
      0,
      [
        [0.002, y - 0.3],
        [0.1, y - 0.27],
        [0.14, y - 0.2],
        [0.24, y - 0.19],
        [0.34, y - 0.12],
        [0.36, y + 0.01],
      ],
      24,
      { shape: (a, t) => 1 + 0.09 * Math.sin(a * 8) * t },
    );
  });
