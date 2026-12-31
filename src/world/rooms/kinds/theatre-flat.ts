import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { CREAM, GOLD, INK, LEAF, times } from './theatre-heads.ts';

/** Painted boards, posters and shadows: flat pictures of layers that lie closely on each other. */

export interface Sheet {
  /** One area of a colour. Its corners run around it in any direction. */
  area(tint: Vec3, points: readonly Vec2[]): void;
  oval(tint: Vec3, u: number, v: number, a: number, b: number, lean?: number, n?: number): void;
  line(tint: Vec3, points: readonly Vec2[], half: number): void;
}

/**
 * Picture that looks along x. u runs to the right as seen from the front and v upwards. Every area
 * lies a little in front of the last one.
 */
export function sheetOn(
  d: Draft,
  x: number,
  y: number,
  z: number,
  size = 1,
  { step = 0.0007, light = false }: { step?: number; light?: boolean } = {},
): Sheet {
  let out = x;
  const at = ([u, v]: Vec2): Vec3 => [out, y + v * size, z - u * size];
  const brush = (tint: Vec3): void => {
    if (light) d.use('emissive', tint, 0, 0.55);
    else d.use('plaster', tint, 0.05, 0.4);
    out += step;
  };
  const area: Sheet['area'] = (tint, points) => {
    brush(tint);
    face(d, points.map(at), 1, 0, 0);
  };
  return {
    area,
    oval(tint, u, v, a, b, lean = 0, n = 16) {
      const [c, s] = [Math.cos(lean), Math.sin(lean)];
      area(
        tint,
        Array.from({ length: n }, (_, i): Vec2 => {
          const t = (i / n) * TAU;
          const [p, q] = [Math.cos(t) * a, Math.sin(t) * b];
          return [u + p * c - q * s, v + p * s + q * c];
        }),
      );
    },
    line(tint, points, half) {
      brush(tint);
      for (let i = 0; i < points.length - 1; i++) {
        const [a, b] = [points[i]!, points[i + 1]!];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [p, q] = [((a[1] - b[1]) / l) * half, ((b[0] - a[0]) / l) * half];
        const [e, f] = [((b[0] - a[0]) / l) * half * 0.5, ((b[1] - a[1]) / l) * half * 0.5];
        face(
          d,
          (
            [
              [a[0] - p - e, a[1] - q - f],
              [b[0] - p + e, b[1] - q + f],
              [b[0] + p + e, b[1] + q + f],
              [a[0] + p - e, a[1] + q - f],
            ] as const
          ).map(at),
          1,
          0,
          0,
        );
      }
    },
  };
}

/** Points on an arc, from the angle a to b. */
export const bow2 = (u: number, v: number, r: number, a: number, b: number, n = 8): Vec2[] =>
  Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const t = a + ((b - a) * i) / n;
    return [u + Math.cos(t) * r, v + Math.sin(t) * r];
  });

export const starOf = (u: number, v: number, r: number, turn = 0, points = 5): Vec2[] =>
  Array.from({ length: points * 2 }, (_, i): Vec2 => {
    const t = turn + (i / (points * 2)) * TAU + Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    return [u + Math.cos(t) * q, v + Math.sin(t) * q];
  });

/** Crescent whose open side looks to the right. */
export const crescent = (u: number, v: number, r: number, way: 1 | -1 = 1): Vec2[] => [
  ...bow2(0, 0, r, 0.75, TAU - 0.75, 16).map(([a, b]): Vec2 => [u + a * way, v + b]),
  ...bow2(r * 0.271, 0, r * 0.82, TAU - 0.977, 0.977, 12).map(([a, b]): Vec2 => [
    u + a * way,
    v + b,
  ]),
];

/** Head of a wolf that looks to the right. It is also the shape of its shadow. */
export const wolfHead = (u: number, v: number, s: number, way: 1 | -1 = 1): Vec2[] =>
  (
    [
      [-0.5, -0.5],
      [0.02, -0.5],
      [0.1, -0.3],
      [0.3, -0.24],
      [0.62, -0.2],
      [0.72, -0.1],
      [0.66, 0.0],
      [0.36, 0.08],
      [0.2, 0.24],
      [0.12, 0.56],
      [0.0, 0.3],
      [-0.1, 0.58],
      [-0.2, 0.26],
      [-0.36, 0.1],
      [-0.5, -0.1],
    ] as const
  ).map(([a, b]): Vec2 => [u + a * s * way, v + b * s]);

const petal = (u: number, v: number, r: number, a: number, w: number): Vec2[] => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return (
    [
      [0.2, 0],
      [0.6, -w],
      [1, 0],
      [0.6, w],
    ] as const
  ).map(([p, q]): Vec2 => [u + (p * c - q * s) * r, v + (p * s + q * c) * r]);
};

export function flower(p: Sheet, u: number, v: number, r: number, tint: Vec3, n = 9): void {
  for (let i = 0; i < n; i++) p.area(tint, petal(u, v, r, (i / n) * TAU, 0.24));
  p.oval([0.5, 0.26, 0.06], u, v, r * 0.34, r * 0.34, 0, 10);
}

export type Poster = 'wolf' | 'city' | 'dragon' | 'king' | 'moon' | 'garden';

const lettersOf = (p: Sheet, tint: Vec3, v: number, half: number, seed: number): void => {
  // Bars stand for the letters of a title, as nobody can read them from the floor.
  let u = -half;
  for (let k = 0; u < half - 0.03; k++) {
    const w = 0.022 + ((k * 7 + seed * 5) % 4) * 0.008;
    if ((k + seed) % 6 !== 5)
      p.area(tint, [
        [u, v],
        [u + w, v],
        [u + w, v + 0.045 + ((k + seed) % 3) * 0.008],
        [u, v + 0.045 + ((k * 2 + seed) % 3) * 0.008],
      ]);
    u += w + 0.014;
  }
};

/** What is painted on a poster of 0.6 by 0.84, counted from its middle. */
export function paintPoster(p: Sheet, what: Poster): void {
  const back = (tint: Vec3, rim: Vec3): void => {
    p.area(CREAM, [
      [-0.3, -0.42],
      [0.3, -0.42],
      [0.3, 0.42],
      [-0.3, 0.42],
    ]);
    p.area(rim, [
      [-0.28, -0.4],
      [0.28, -0.4],
      [0.28, 0.4],
      [-0.28, 0.4],
    ]);
    p.area(tint, [
      [-0.265, -0.385],
      [0.265, -0.385],
      [0.265, 0.385],
      [-0.265, 0.385],
    ]);
  };
  const RED: Vec3 = [0.7, 0.14, 0.09];
  if (what === 'wolf') {
    back([0.95, 0.68, 0.22], RED);
    p.oval([0.98, 0.84, 0.46], 0.02, 0.04, 0.21, 0.21, 0, 22);
    p.area([0.3, 0.33, 0.38], wolfHead(-0.05, 0.05, 0.42));
    p.area(
      [0.78, 0.78, 0.74],
      [
        [-0.05, -0.155],
        [0.0, -0.06],
        [0.2, -0.04],
        [0.24, 0.005],
        [0.1, -0.01],
        [-0.06, 0.02],
        [-0.12, -0.155],
      ],
    );
    p.oval(INK, 0.24, 0.012, 0.022, 0.018, 0, 9);
    p.line(INK, bow2(0.03, 0.095, 0.022, 0.3, 2.9, 5), 0.005);
    p.line(
      [0.2, 0.44, 0.12],
      [
        [0.2, -0.04],
        [0.16, -0.16],
      ],
      0.006,
    );
    flower(p, 0.21, -0.02, 0.065, [0.94, 0.4, 0.5], 8);
    lettersOf(p, RED, -0.27, 0.21, 1);
    lettersOf(p, INK, -0.35, 0.14, 4);
  } else if (what === 'moon') {
    back([0.07, 0.1, 0.27], GOLD);
    p.area([0.96, 0.86, 0.55], crescent(0, 0.08, 0.19));
    p.line(INK, bow2(-0.133, 0.125, 0.024, Math.PI + 0.3, TAU - 0.3, 5), 0.005);
    p.oval([0.9, 0.5, 0.34], -0.135, 0.055, 0.022, 0.017, 0, 9);
    for (const [u, v, r] of [
      [0.12, 0.28, 0.035],
      [0.19, 0.13, 0.024],
      [0.13, -0.03, 0.03],
      [-0.2, 0.31, 0.024],
      [-0.21, -0.1, 0.03],
    ] as const)
      p.area(GOLD, starOf(u, v, r));
    lettersOf(p, CREAM, -0.24, 0.2, 2);
    lettersOf(p, GOLD, -0.33, 0.13, 3);
  } else if (what === 'king') {
    back([0.42, 0.62, 0.5], [0.3, 0.12, 0.34]);
    p.area(
      [0.4, 0.15, 0.42],
      [
        [-0.22, -0.2],
        [0.22, -0.2],
        [0.13, -0.02],
        [-0.13, -0.02],
      ],
    );
    p.oval(CREAM, 0, -0.03, 0.15, 0.045);
    p.oval([0.8, 0.08, 0.24], 0, 0.12, 0.17, 0.15);
    p.oval([0.96, 0.8, 0.8], 0, 0.015, 0.09, 0.035);
    for (const a of [0.9, 1.25, 1.57, 1.9, 2.25]) p.area(LEAF, petal(0, 0.24, 0.17, a, 0.14));
    for (const s of [-1, 1]) {
      p.oval(CREAM, s * 0.06, 0.15, 0.027, 0.032, 0, 10);
      p.oval(INK, s * 0.055, 0.15, 0.013, 0.016, 0, 8);
      p.area(CREAM, petal(0, 0.085, 0.11, s > 0 ? 0.35 : Math.PI - 0.35, 0.2));
    }
    lettersOf(p, CREAM, -0.28, 0.21, 3);
    lettersOf(p, INK, -0.36, 0.13, 1);
  } else if (what === 'dragon') {
    back([0.86, 0.3, 0.12], [0.12, 0.3, 0.28]);
    const green: Vec3 = [0.12, 0.42, 0.32];
    p.line(
      green,
      [
        [-0.2, -0.16],
        [0.06, -0.17],
        [0.16, -0.1],
        [0.13, -0.02],
        [-0.02, 0.0],
        [-0.15, 0.05],
        [-0.16, 0.15],
        [-0.05, 0.2],
        [0.06, 0.19],
      ],
      0.036,
    );
    p.area(green, wolfHead(0.09, 0.22, 0.22));
    for (let k = 0; k < 5; k++)
      p.area(GOLD, [
        [-0.17 + k * 0.06, -0.125],
        [-0.12 + k * 0.06, -0.125],
        [-0.145 + k * 0.06, -0.075],
      ]);
    p.oval(CREAM, 0.1, 0.25, 0.018, 0.018, 0, 8);
    p.area(
      [0.99, 0.8, 0.3],
      [
        [0.25, 0.2],
        [0.26, 0.32],
        [0.2, 0.27],
        [0.215, 0.22],
      ],
    );
    lettersOf(p, CREAM, -0.28, 0.21, 0);
    lettersOf(p, INK, -0.36, 0.12, 2);
  } else if (what === 'garden') {
    back([0.62, 0.78, 0.78], [0.2, 0.4, 0.16]);
    p.area(
      [0.3, 0.5, 0.18],
      [
        [-0.265, -0.2],
        [0.265, -0.2],
        [0.265, -0.05],
        [0.05, 0.0],
        [-0.265, -0.07],
      ],
    );
    for (const [u, v, r, tint] of [
      [-0.17, 0.05, 0.075, [0.94, 0.4, 0.5]],
      [0.0, 0.17, 0.1, [0.97, 0.76, 0.2]],
      [0.17, 0.08, 0.08, [0.95, 0.95, 0.9]],
    ] as const) {
      p.line(
        LEAF,
        [
          [u * 0.9, -0.12],
          [u, v],
        ],
        0.008,
      );
      flower(p, u, v, r, tint);
    }
    lettersOf(p, [0.2, 0.36, 0.16], -0.28, 0.21, 5);
    lettersOf(p, INK, -0.36, 0.13, 0);
  } else {
    // The city that fell asleep
    back([0.09, 0.13, 0.32], [0.95, 0.62, 0.3]);
    p.oval([0.98, 0.86, 0.56], 0.14, 0.25, 0.06, 0.06);
    for (const [u, w, h, tint] of [
      [-0.19, 0.075, 0.24, [0.76, 0.42, 0.28]],
      [-0.03, 0.08, 0.34, [0.86, 0.66, 0.34]],
      [0.15, 0.09, 0.2, [0.4, 0.55, 0.56]],
    ] as const) {
      p.area(tint, [
        [u - w, -0.2],
        [u + w, -0.2],
        [u + w, -0.2 + h],
        [u - w, -0.2 + h],
      ]);
      p.area(times(tint, 0.55), [
        [u - w - 0.015, -0.2 + h],
        [u + w + 0.015, -0.2 + h],
        [u + w * 0.5, -0.12 + h],
        [u - w * 0.5, -0.12 + h],
      ]);
      for (const s of [-1, 1])
        p.line(
          INK,
          bow2(u + s * w * 0.45, -0.24 + h, w * 0.26, Math.PI + 0.3, TAU - 0.3, 5),
          0.006,
        );
      p.oval(INK, u, -0.31 + h, w * 0.15, w * 0.2, 0, 8);
    }
    lettersOf(p, [0.95, 0.72, 0.4], -0.28, 0.21, 4);
    lettersOf(p, CREAM, -0.36, 0.15, 2);
  }
}
