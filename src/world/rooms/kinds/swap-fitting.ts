import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, curve, face } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, glaze, matt, mix, shade, turned } from './home-things.ts';
import { round } from './pottery-things.ts';
import { dye } from './swap-clothes.ts';

/** Hats and a mirror: what it takes to find out whether something fits. */

export type Hat = 'straw' | 'top' | 'bowler' | 'beret' | 'wool' | 'felt' | 'sun';

const HATS: Record<Hat, readonly Vec2[]> = {
  straw: [
    [0.18, 0.0],
    [0.182, 0.008],
    [0.1, 0.018],
    [0.094, 0.095],
    [0.06, 0.115],
    [0, 0.118],
  ],
  top: [
    [0.14, 0.022],
    [0.15, 0.03],
    [0.09, 0.012],
    [0.082, 0.1],
    [0.096, 0.21],
    [0, 0.212],
  ],
  bowler: [
    [0.14, 0.03],
    [0.146, 0.038],
    [0.092, 0.01],
    [0.09, 0.07],
    [0.062, 0.12],
    [0, 0.138],
  ],
  beret: [
    [0.078, 0],
    [0.084, 0.02],
    [0.135, 0.045],
    [0.125, 0.07],
    [0.06, 0.088],
    [0, 0.092],
  ],
  wool: [
    [0.094, 0],
    [0.104, 0.03],
    [0.096, 0.055],
    [0.086, 0.115],
    [0.05, 0.16],
    [0, 0.175],
  ],
  felt: [
    [0.16, -0.012],
    [0.162, -0.004],
    [0.095, 0.014],
    [0.088, 0.09],
    [0.066, 0.115],
    [0, 0.092],
  ],
  sun: [
    [0.25, -0.03],
    [0.252, -0.022],
    [0.105, 0.014],
    [0.094, 0.08],
    [0.056, 0.104],
    [0, 0.108],
  ],
};

/** Hat that stands on something. */
export function hat(d: Draft, what: Hat, tint: Vec3, band: Vec3): void {
  const line = HATS[what];
  const n = 14;
  cloth(d, tint);
  d.grid(
    n,
    line.length - 1,
    true,
    (i, j, p) => {
      const a = (-(i % n) / n) * TAU;
      const [r, y] = line[j]!;
      p.set([Math.cos(a) * r, y, Math.sin(a) * r, i * 0.04, y]);
    },
    (_, j) => (j === 0 ? shade(tint, 0.7) : tint),
  );
  // The band is its own strip, otherwise its colour would run into the hat.
  if (what !== 'beret') {
    const [[r0, y0], [r1, y1]] = [line[2]!, line[3]!];
    const at = (t: number): Vec2 => [r0 + (r1 - r0) * t + 0.003, y0 + (y1 - y0) * t];
    cloth(d, band);
    turned(d, 0, 0, 0, [at(0.04), at(what === 'top' ? 0.6 : 0.42)], n);
  }
  if (what === 'wool') {
    cloth(d, band);
    orb(d, 0, 0.195, 0, 0.034, { sides: 7, rows: 5 });
  }
}

/** Tree with a hat on each branch. */
export function hatTree(x: number, z: number, turn: number): Piece {
  const kinds: readonly Hat[] = [
    'straw',
    'bowler',
    'felt',
    'wool',
    'sun',
    'beret',
    'top',
    'straw',
    'felt',
    'wool',
    'bowler',
    'beret',
  ];
  return {
    x,
    z,
    turn,
    more: round(0.32, 2.0, { parts: 2 }),
    draw(d) {
      wood(d, 0.35);
      d.tube(
        [
          [0, 0, 0],
          [0.015, 0.7, 0.01],
          [-0.01, 1.4, 0],
          [0, 2.02, 0],
        ],
        (t) => 0.04 - 0.018 * t,
        8,
      );
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + 0.3;
        d.tube(
          [
            [0, 0.16, 0],
            [Math.cos(a) * 0.16, 0.1, Math.sin(a) * 0.16],
            [Math.cos(a) * 0.3, 0.015, Math.sin(a) * 0.3],
          ],
          (t) => 0.026 - 0.008 * t,
          6,
        );
      }
      kinds.forEach((what, k) => {
        const a = k * 2.4;
        const y = 0.86 + k * 0.1;
        const r = 0.36 - k * 0.012;
        const end: Vec3 = [Math.cos(a) * r, y + 0.17, Math.sin(a) * r];
        wood(d, 0.35);
        d.tube(
          [[0, y, 0], [end[0] * 0.65, y + 0.06, end[2] * 0.65], end],
          (t) => 0.016 - 0.006 * t,
          5,
        );
        hat(
          d.at(end[0], end[1] - 0.05, end[2], a),
          what,
          dye((k * 0.31 + 0.05) % 1),
          dye((k * 0.31 + 0.5) % 1),
        );
      });
      hat(d.at(0, 2.0, 0, 0), 'top', [0.66, 0.1, 0.2], [0.94, 0.76, 0.2]);
    },
  };
}

/** Tall mirror on a foot. What it shows is only light: a pale window that is never quite straight. */
export function tallMirror(x: number, z: number, turn: number): Piece {
  const [half, y0, y1] = [0.36, 0.24, 1.96];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.2, hz: 0.44, top: 2.0 },
    draw(d) {
      const line = (by: number, n = 28): Vec2[] =>
        Array.from({ length: n }, (_, k): Vec2 => {
          const a = (k / n) * TAU;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const m = (y0 + y1) / 2;
          // An oval with straight sides
          const e = 0.55;
          return [
            Math.sign(c) * Math.abs(c) ** e * (half + by),
            m + Math.sign(s) * Math.abs(s) ** e * ((y1 - y0) / 2 + by),
          ];
        });
      const lean = (y: number): number => 0.09 - (y - y0) * 0.1;
      const glass = line(0);
      const m: Vec2 = [0, (y0 + y1) / 2];
      d.use('ceramic', [1, 1, 1], 0, 0.3);
      const rows = 5;
      d.grid(
        glass.length,
        rows,
        true,
        (i, j, p) => {
          const [u, v] = glass[i % glass.length]!;
          const t = 1 - j / rows;
          const y = m[1] + (v - m[1]) * t;
          p.set([lean(y) + 0.002, y, -u * t, 0.5 + u * 0.05, 1.5 + v * 0.02]);
        },
        (i, j) => {
          const [u, v] = glass[i % glass.length]!;
          const t = 1 - j / rows;
          const [a, b] = [u * t, (m[1] + (v - m[1]) * t - y0) / (y1 - y0)];
          return mix(
            [0.62, 0.7, 0.68],
            [0.98, 1.06, 1.12],
            Math.min(1, Math.max(0, b * 0.8 + a * 0.6 + 0.1)),
          );
        },
      );
      // The light of the window
      glaze(d, [1.25, 1.3, 1.32]);
      for (const [o, w] of [
        [-0.2, 0.075],
        [0.0, 0.028],
      ] as const) {
        const at = (y: number, u: number): Vec3 => [lean(y) + 0.0045, y, -u];
        d.quad(at(0.62, o - w), at(0.62, o + w), at(1.62, o + w + 0.2), at(1.62, o - w + 0.2));
      }
      wood(d, 0.2);
      const frame = [...line(0.02), line(0.02)[0]!];
      d.tube(
        frame.map(([u, v]): Vec3 => [lean(v), v, -u]),
        0.028,
        7,
      );
      matt(d, [0.3, 0.2, 0.15]);
      face(
        d,
        line(0.01).map(([u, v]): Vec3 => [lean(v) - 0.014, v, -u]),
        -1,
        -0.1,
        0,
      );
      wood(d, 0.4);
      for (const s of [-1, 1]) {
        slab(d, 0, 0, s * 0.43, 0.22, 0.05, 0.028, 0, { bevel: 0.012 });
        rod(d, [0, 0.04, s * 0.43], [0, 1.3, s * 0.43], 0.02, 7);
        brass(d);
        orb(d, 0, 1.33, s * 0.43, 0.03, { sides: 8, rows: 5 });
        rod(d, [0, 1.1, s * 0.37], [0, 1.1, s * 0.47], 0.012, 6);
        wood(d, 0.4);
      }
      rod(d, [0, 0.16, -0.43], [0, 0.16, 0.43], 0.014, 6);
      // A scarf that somebody has tried on hangs over the corner.
      cloth(d, dye(0.56));
      d.tube(
        curve(
          [
            [-0.06, 1.2, 0.36],
            [-0.05, 1.9, 0.33],
            [0.03, 1.97, 0.3],
            [0.08, 1.6, 0.31],
            [0.11, 1.1, 0.28],
          ],
          12,
        ),
        0.045,
        6,
        0.4,
      );
    },
  };
}
