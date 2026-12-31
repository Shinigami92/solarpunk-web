import { orb, slab } from '../../street/craft.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { CORAL, CREAM, flat, matt, shade, SUN, TEAL, turned } from './home-things.ts';

/** Houses of the small market, in real metres. */

const GLASS: Vec3 = [0.16, 0.26, 0.34];
const LIT: Vec3 = [1.0, 0.82, 0.46];
const CELLS: Vec3 = [0.05, 0.1, 0.24];
const LEAVES: readonly Vec3[] = [
  [0.24, 0.46, 0.14],
  [0.36, 0.54, 0.18],
  [0.18, 0.38, 0.18],
];

/** House whose door looks along x. Roofs: 0 garden, 1 gable, 2 sun, 3 gable of slate. */
export function building(
  d: Draft,
  half: number,
  deep: number,
  floors: number,
  tint: Vec3,
  roof: number,
): void {
  const top = floors * 3;
  matt(d, tint);
  slab(d, 0, 0, 0, deep, top, half, 0, flat);
  // Shop on the ground floor, with a striped awning
  matt(d, shade(tint, 0.6));
  face(
    d,
    [
      [deep + 0.05, 0.2, half - 0.6],
      [deep + 0.05, 0.2, -half + 0.6],
      [deep + 0.05, 2.6, -half + 0.6],
      [deep + 0.05, 2.6, half - 0.6],
    ],
    1,
    0,
    0,
  );
  const bays = Math.max(2, Math.round((half * 2) / 3));
  const wide = (half * 2) / bays;
  for (const s of [1, -1])
    for (let j = 0; j < floors; j++)
      for (let k = 0; k < bays; k++) {
        const b = -half + wide * (k + 0.5);
        const x = s * (deep + (j === 0 ? 0.1 : 0.06));
        matt(d, (k * 5 + j * 3 + bays) % 4 === 0 ? LIT : GLASS);
        const [w, low, high] =
          j === 0 ? [wide * 0.36, 0.5, 2.3] : [wide * 0.24, j * 3 + 0.8, j * 3 + 2.5];
        face(
          d,
          [
            [x, low, b - w],
            [x, low, b + w],
            [x, high, b + w],
            [x, high, b - w],
          ],
          s,
          0,
          0,
        );
      }
  for (let k = 0; k < bays * 2; k++) {
    const b = -half + (wide / 2) * k;
    matt(
      d,
      k % 2 ? CREAM : [CORAL, TEAL, SUN, [0.3, 0.44, 0.24] as Vec3][(bays + floors + roof) % 4]!,
    );
    face(
      d,
      [
        [deep, 3.1, b],
        [deep, 3.1, b + wide / 2],
        [deep + 1.7, 2.5, b + wide / 2],
        [deep + 1.7, 2.5, b],
      ],
      0.3,
      1,
      0,
    );
  }
  if (roof % 2) {
    const ridge = top + deep * 0.8;
    const [ex, ez] = [deep + 0.6, half + 0.4];
    matt(d, tint);
    for (const s of [-1, 1])
      face(
        d,
        [
          [-deep, top, s * half],
          [deep, top, s * half],
          [0, ridge, s * half],
        ],
        0,
        0,
        s,
      );
    matt(d, roof === 1 ? [0.62, 0.24, 0.14] : [0.26, 0.32, 0.4]);
    for (const s of [-1, 1]) {
      const eave: readonly Vec3[] = [
        [0, ridge + 0.35, -ez],
        [0, ridge + 0.35, ez],
        [s * ex, top - 0.15, ez],
        [s * ex, top - 0.15, -ez],
      ];
      face(d, eave, s, 1, 0);
      face(
        d,
        eave.map(([x, y, z]): Vec3 => [x, y - 0.35, z]),
        -s,
        -1,
        0,
      );
    }
    matt(d, CELLS);
    face(
      d,
      [
        [1.2, ridge - 0.4, -half * 0.6],
        [1.2, ridge - 0.4, half * 0.6],
        [deep - 0.8, top + 1.15, half * 0.6],
        [deep - 0.8, top + 1.15, -half * 0.6],
      ],
      0.8,
      1,
      0,
    );
    return;
  }
  matt(d, shade(tint, 0.8));
  slab(d, 0, top, 0, deep + 0.3, top + 0.8, half + 0.3, 0, flat);
  if (roof === 0) {
    for (let k = 0; k < 7; k++) {
      matt(d, LEAVES[k % 3]!);
      orb(
        d,
        ((k * 37) % 7) - 3,
        top + 1.4,
        -half + 1 + (k / 6) * (half * 2 - 2),
        1.1 + 0.4 * (k % 3),
        { sides: 5, rows: 3 },
      );
    }
    return;
  }
  matt(d, CELLS);
  for (const a of [-2.6, 0.2, 3])
    face(
      d,
      [
        [a - 1.2, top + 1.9, -half + 0.6],
        [a - 1.2, top + 1.9, half - 0.6],
        [a + 1.1, top + 0.95, half - 0.6],
        [a + 1.1, top + 0.95, -half + 0.6],
      ],
      0.5,
      1,
      0,
    );
}

/** Hall with a round roof of glass, where the tram stops. */
export function solarHall(d: Draft): void {
  const [half, r, n] = [15, 8, 10];
  const at = (k: number, z: number, q = r): Vec3 => [
    Math.cos((k / n) * Math.PI) * q,
    3.4 + Math.sin((k / n) * Math.PI) * q * 0.9,
    z,
  ];
  matt(d, CREAM);
  for (let k = 0; k <= 5; k++) {
    const z = -half + k * (half / 2.5);
    for (const s of [-1, 1]) slab(d, s * r, 0, z, 0.35, 3.4, 0.35, 0, flat);
    if (k === 5) break;
    for (let i = 0; i < n; i++) {
      matt(
        d,
        i > 1 && i < 6
          ? (i + k) % 2
            ? CELLS
            : [0.08, 0.16, 0.32]
          : (i + k) % 2
            ? [0.6, 0.8, 0.8]
            : [0.48, 0.72, 0.74],
      );
      const [a, b] = [z + 0.2, z + half / 2.5 - 0.2];
      const m = ((i + 0.5) / n) * Math.PI;
      face(d, [at(i, a), at(i + 1, a), at(i + 1, b), at(i, b)], Math.cos(m), Math.sin(m), 0);
      face(
        d,
        [at(i, a, r - 0.2), at(i + 1, a, r - 0.2), at(i + 1, b, r - 0.2), at(i, b, r - 0.2)],
        -Math.cos(m),
        -Math.sin(m),
        0,
      );
    }
  }
  matt(d, CREAM);
  for (let k = 0; k <= 5; k++)
    d.tube(
      Array.from({ length: n + 1 }, (_, i) => at(i, -half + k * (half / 2.5))),
      0.3,
      4,
    );
  // The tram that waits in it
  matt(d, SUN);
  slab(d, 0, 0.6, 1, 1.5, 3.9, 9, 0, flat);
  matt(d, GLASS);
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const b = 1 + (k - 2.5) * 2.8;
      face(
        d,
        [
          [s * 1.55, 1.9, b - 1.1],
          [s * 1.55, 1.9, b + 1.1],
          [s * 1.55, 3.3, b + 1.1],
          [s * 1.55, 3.3, b - 1.1],
        ],
        s,
        0,
        0,
      );
    }
}

/** Tower with gardens on every terrace, as they stand in this city. */
export function treeTower(d: Draft, x: number, y: number, z: number, size = 1): void {
  const levels = 7;
  for (let k = 0; k < levels; k++) {
    const r = (9.5 - k * 0.75 + 1.2 * Math.sin(k * 1.7)) * size;
    const low = y + k * 5.6 * size;
    matt(d, k % 2 ? [0.82, 0.88, 0.84] : [0.9, 0.86, 0.76]);
    turned(
      d,
      x,
      low,
      z,
      [
        [r * 0.8, 0],
        [r * 0.8, 4.6 * size],
      ],
      12,
    );
    matt(d, GLASS);
    for (let i = 0; i < 12; i += 1) {
      const a = ((i + 0.5) / 12) * TAU;
      const q = r * 0.8 * Math.cos(Math.PI / 12) + 0.06;
      const w = r * 0.13;
      const p = (s: number, h: number): Vec3 => [
        x + Math.cos(a) * q - Math.sin(a) * s * w,
        low + h * size,
        z + Math.sin(a) * q + Math.cos(a) * s * w,
      ];
      matt(d, (i * 7 + k * 3) % 5 === 0 ? LIT : GLASS);
      face(d, [p(-1, 1), p(1, 1), p(1, 3.8), p(-1, 3.8)], Math.cos(a), 0, Math.sin(a));
    }
    matt(d, CREAM);
    turned(
      d,
      x,
      low + 4.6 * size,
      z,
      [
        [r * 0.8, 0],
        [r * 1.08, 0.5 * size],
        [r * 1.08, 1 * size],
        [0, 1 * size],
      ],
      14,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + k;
      matt(d, LEAVES[(i + k) % 3]!);
      orb(
        d,
        x + Math.cos(a) * r * 0.95,
        low + 6 * size,
        z + Math.sin(a) * r * 0.95,
        (0.9 + 0.35 * (i % 3)) * size,
        { sides: 5, rows: 3 },
      );
    }
  }
}
