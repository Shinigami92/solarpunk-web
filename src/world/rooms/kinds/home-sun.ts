import type { Random } from '../../random.ts';
import { cross, fine, iron, orb, rod, slab, strokes, unit } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { disc, face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  cloth,
  CORAL,
  CREAM,
  cutlery,
  flat,
  glaze,
  LEAF,
  matt,
  mix,
  onWallRound,
  panel,
  shade,
  SKY,
  TEAL,
  turned,
} from './home-things.ts';
import { hanging } from './study-paper.ts';
import { posed, UP } from './workshop-things.ts';

/** Things of somebody who has turned mirrors to the sun for forty years. */

export const GOLD: Vec3 = [0.93, 0.7, 0.2];
export const NIGHT: Vec3 = [0.1, 0.17, 0.3];

/** What a mirror shows: the sky above, a bright horizon, and the floor below. */
const shine = (t: number, u: number): Vec3 => {
  const sky =
    t > 0.5
      ? mix([0.93, 0.95, 0.9], [0.42, 0.62, 0.76], (t - 0.5) * 2)
      : mix([0.36, 0.44, 0.48], [0.93, 0.95, 0.9], t * 2);
  const glint = Math.max(0, 1 - Math.abs(t * 0.7 + u * 0.5 - 0.72) * 7);
  return mix(sky, [1.25, 1.2, 1.05], glint * 0.8);
};

/** Round mirror. Its back lies at `o`, and it looks along `n`. */
export function roundMirror(
  d: Draft,
  o: Vec3,
  n: Vec3,
  r: number,
  frame: 'brass' | 'wood' | Vec3,
  hollow = 0,
): void {
  const front = unit(n);
  const side = unit(cross(UP, front));
  const up = cross(front, side);
  const at = (a: number, q: number, out: number): Vec3 =>
    [0, 1, 2].map(
      (k) => o[k]! + front[k]! * out + (side[k]! * Math.cos(a) + up[k]! * Math.sin(a)) * q,
    ) as unknown as Vec3;
  const [sides, rows] = [28, 4];
  d.use('ceramic', [1, 1, 1], 0, 0.3);
  d.grid(
    sides,
    rows,
    true,
    (i, j, p) => {
      const a = ((i % sides) / sides) * TAU;
      const q = 1 - j / rows;
      p.set(at(a, r * q, 0.022 - hollow * (1 - q * q)));
      p[3] = 0.5 + Math.cos(a) * q * 0.04;
      p[4] = 1.5 + Math.sin(a) * q * 0.04;
    },
    (i, j) => {
      const a = ((i % sides) / sides) * TAU;
      const q = 1 - j / rows;
      return shine(0.5 + Math.sin(a) * q * 0.5, 0.5 + Math.cos(a) * q * 0.5);
    },
  );
  if (frame === 'brass') brass(d);
  else if (frame === 'wood') wood(d, 0.3);
  else matt(d, frame);
  d.tube(
    Array.from({ length: sides + 1 }, (_, k) => at(((k % sides) / sides) * TAU, r + 0.004, 0.014)),
    0.014 + r * 0.025,
    6,
  );
  // Back
  matt(d, shade(NIGHT, 0.9));
  face(
    d,
    Array.from({ length: 20 }, (_, k) => at((k / 20) * TAU, r, -hollow * 0.6)),
    -front[0],
    -front[1],
    -front[2],
  );
}

/** One of the old mirrors of the field, on the foot that turns it. */
export function fieldMirror(x: number, z: number, turn: number, r: number, pitch: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.34, hz: 0.34, top: 1.5 },
    draw(d) {
      const y = r + 0.42;
      iron(d);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5;
        d.tube(
          [
            [0, 0.32, 0],
            [Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2],
            [Math.cos(a) * 0.36, 0.012, Math.sin(a) * 0.36],
          ],
          0.018,
          6,
        );
      }
      rod(d, [0, 0.12, 0], [0, 0.42, 0], 0.03, 9);
      brass(d);
      turned(
        d,
        0,
        0.36,
        0,
        [
          [0.05, 0],
          [0.085, 0.015],
          [0.085, 0.045],
          [0.04, 0.06],
        ],
        16,
      );
      // Fork that holds the axle
      const fork = Array.from({ length: 13 }, (_, k): Vec3 => {
        const a = Math.PI + (k / 12) * Math.PI;
        return [0, y + Math.sin(a) * (r + 0.075), Math.cos(a) * (r + 0.075)];
      });
      d.tube(fork, 0.016, 6);
      for (const s of [-1, 1]) {
        rod(d, [0, y, s * (r - 0.01)], [0, y, s * (r + 0.12)], 0.013, 8);
        d.tube(hoop(0, y, s * (r + 0.11), 0.05, 12, [1, 0, 0], [0, 1, 0]), 0.008, 5);
      }
      roundMirror(d, [0, y, 0], [Math.cos(pitch), Math.sin(pitch), 0], r, 'brass', 0.07);
    },
  };
}

/** Mirrors of forty years, large and small, that hang on one wall. */
export function mirrorWall(
  x: number,
  z: number,
  turn: number,
  places: readonly (readonly [at: number, y: number, r: number, frame: 'brass' | 'wood' | Vec3])[],
): Piece {
  return {
    x,
    z,
    turn,
    draw(d) {
      for (const [at, y, r, frame] of places) roundMirror(d, [0.012, y, -at], [1, 0, 0], r, frame);
    },
  };
}

/** One picture for each year: always the same field, always another light. */
export function fortyYears(
  x: number,
  y: number,
  z: number,
  turn: number,
  [columns, rows]: readonly [number, number],
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      const [w, h] = [0.2, 0.17];
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < columns; i++) {
          const [b, v] = [(i - (columns - 1) / 2) * w, ((rows - 1) / 2 - j) * h];
          const [hw, hh] = [0.078, 0.06];
          const year = (j * columns + i) / (columns * rows);
          wood(d, (i * 0.3 + j * 0.17) % 1);
          slab(d, 0.008, v - hh - 0.008, -b, 0.008, v + hh + 0.008, hw + 0.008, 0, flat);
          const sky = rng.pick<Vec3>([
            mix(SKY, CREAM, 0.4),
            [0.93, 0.66, 0.42],
            [0.62, 0.66, 0.7],
            [0.36, 0.42, 0.6],
            [0.95, 0.82, 0.56],
          ]);
          matt(d, sky);
          panel(d, 0.0168, v - hh, v + hh, -b + hw, -b - hw);
          matt(
            d,
            shade(
              rng.pick<Vec3>([
                [0.46, 0.5, 0.26],
                [0.66, 0.56, 0.3],
                [0.8, 0.8, 0.76],
              ]),
              rng.range(0.85, 1.1),
            ),
          );
          panel(d, 0.0172, v - hh, v - hh * 0.15, -b + hw, -b - hw);
          fine(d, () => {
            // The field grows with the years.
            const count = 1 + Math.round(year * 5);
            for (let k = 0; k < count; k++) {
              const a = ((k + 0.5) / count - 0.5) * hw * 1.6;
              matt(d, [0.93, 0.95, 0.96]);
              const o: Vec3[] = [
                [0.0176, v - 0.022, -b - a + 0.009],
                [0.0176, v - 0.022, -b - a - 0.009],
                [0.0176, v - 0.006, -b - a - 0.006],
                [0.0176, v - 0.006, -b - a + 0.012],
              ];
              face(d, o, 1, 0, 0);
              matt(d, [0.3, 0.3, 0.32]);
              panel(d, 0.0176, v - 0.034, v - 0.022, -b - a + 0.0015, -b - a - 0.0015);
            }
            if (rng.chance(0.6)) {
              matt(d, GOLD);
              onWallRound(
                d,
                0.0174,
                v + hh * rng.range(0.2, 0.6),
                -b + rng.range(-0.045, 0.045),
                [
                  [0.011, 0],
                  [0, 0.0003],
                ],
                10,
              );
            }
          });
        }
    },
  };
}

/** Polished spoons on a cloth, in a row by size, and the ones that still wait. */
export function spoons(d: Draft, rng: Random): void {
  cloth(d, NIGHT);
  slab(d, 0.05, 0, 0, 0.62, 0.004, 0.17, 0, flat);
  for (let k = 0; k < 15; k++)
    cutlery(
      d,
      -0.5 + k * 0.078,
      0.005,
      0.01,
      -Math.PI / 2,
      'spoon',
      1.35 - k * 0.045,
      [0.86, 0.87, 0.88],
    );
  matt(d, CREAM);
  for (const [k, tint] of [CREAM, [0.86, 0.68, 0.5], CREAM].entries()) {
    cloth(d, tint as Vec3);
    posed(
      d,
      [0.82 + k * 0.03, 0.004 + k * 0.012, -0.12 + k * 0.05],
      [Math.cos(k), 0, Math.sin(k)],
      UP,
      (o) => slab(o, 0, 0, 0, 0.085, 0.012, 0.075, 0, { bevel: 0.005 }),
    );
  }
  brass(d);
  turned(
    d,
    0.84,
    0,
    0.2,
    [
      [0.042, 0],
      [0.042, 0.035],
      [0.034, 0.035],
      [0.034, 0.028],
      [0, 0.028],
    ],
    14,
  );
  matt(d, CORAL);
  turned(
    d,
    0.94,
    0,
    0.17,
    [
      [0.044, 0],
      [0.044, 0.012],
      [0, 0.013],
    ],
    14,
  );
  // A jar full of tarnish
  glaze(d, TEAL);
  turned(
    d,
    -0.78,
    0,
    0.12,
    [
      [0.05, 0],
      [0.062, 0.06],
      [0.056, 0.13],
      [0.05, 0.13],
      [0.052, 0.03],
      [0, 0.03],
    ],
    14,
  );
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    posed(
      d,
      [-0.78 + Math.cos(a) * 0.02, 0.13, 0.12 + Math.sin(a) * 0.02],
      [Math.cos(a) * 0.22, 0.97, Math.sin(a) * 0.22],
      [Math.cos(a) * 0.97, -0.22, Math.sin(a) * 0.97],
      (o) => cutlery(o, 0, 0, 0, 0, rng.pick(['spoon', 'fork', 'spoon']), 1.1, [0.4, 0.36, 0.28]),
    );
  }
}

/** Chess in the middle of a game that has lasted since spring. */
export function chess(d: Draft, rng: Random): void {
  wood(d, 0.2);
  slab(d, 0, 0, 0, 0.23, 0.02, 0.23, 0, { bevel: 0.004 });
  const c = 0.05;
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      matt(d, (i + j) % 2 ? [0.9, 0.82, 0.62] : [0.3, 0.17, 0.09]);
      const [x, z] = [(i - 3.5) * c, (j - 3.5) * c];
      const h = c / 2;
      d.quad(
        [x - h, 0.0205, z - h],
        [x - h, 0.0205, z + h],
        [x + h, 0.0205, z + h],
        [x + h, 0.0205, z - h],
      );
    }
  const used = new Set<number>();
  for (let k = 0; k < 19; k++) {
    const light = k % 2 === 0;
    const i = Math.min(7, Math.max(0, Math.round((light ? 1.6 : 5.4) + rng.range(-1.7, 1.7))));
    const j = rng.int(0, 7);
    if (used.has(i * 8 + j)) continue;
    used.add(i * 8 + j);
    const tall = k < 2 ? 0.085 : k < 8 ? 0.062 : 0.042;
    glaze(d, light ? [0.92, 0.86, 0.7] : [0.16, 0.09, 0.06]);
    turned(
      d,
      (i - 3.5) * c,
      0.021,
      (j - 3.5) * c,
      [
        [0.016, 0],
        [0.016, 0.006],
        [0.007, tall * 0.4],
        [0.012, tall * 0.78],
        [0.006, tall],
        [0, tall],
      ],
      8,
    );
  }
}

/** Sunflower that turns its head to the window. */
export function sunflower(d: Draft, rng: Random, tall: number, tint: Vec3): void {
  glaze(d, tint);
  turned(
    d,
    0,
    0,
    0,
    [
      [0.11, 0],
      [0.15, 0.2],
      [0.16, 0.24],
      [0.14, 0.24],
      [0.13, 0.2],
    ],
    14,
  );
  d.use('planter', [0.5, 0.42, 0.3], 0.3, 0.3);
  disc(d, 0, 0.21, 0, 0.135, 12);
  const lean = rng.range(-0.05, 0.05);
  const top: Vec3 = [0.1, tall, lean];
  matt(d, LEAF);
  d.tube([[0, 0.2, 0], [-0.03, tall * 0.55, lean * 0.4], [0.02, tall * 0.97, lean], top], 0.013, 6);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4 + rng.range(0, 1);
    const y = 0.34 + (k / 6) * (tall - 0.55);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const l = rng.range(0.2, 0.28);
    matt(d, shade([0.24, 0.44, 0.14], rng.range(0.85, 1.2)));
    d.sheet(
      2,
      4,
      0.004,
      (i, j, p) => {
        const t = j / 4;
        const w = (i - 1) * 0.08 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08));
        p.set([
          -0.02 + c * l * t - s * w,
          y + 0.06 * Math.sin(t * 2.6) - 0.05 * t * t + Math.abs(i - 1) * 0.012,
          lean * 0.4 + s * l * t + c * w,
        ]);
        p[3] = t;
        p[4] = i * 0.1;
      },
      () => matt(d, [0.24, 0.44, 0.14]),
      () => matt(d, [0.32, 0.5, 0.22]),
    );
  }
  posed(d, top, unit([0.92, 0.36, 0]), [0, 0, 1], (o) => {
    // The head looks along y of this frame's normal
    for (const [n, r, wide] of [
      [17, 0.125, 0.02],
      [14, 0.105, 0.019],
    ] as const)
      for (let k = 0; k < n; k++) {
        const a = ((k + (n === 14 ? 0.5 : 0)) / n) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        for (const way of [1, -1]) {
          matt(o, shade(GOLD, way > 0 ? rng.range(0.92, 1.12) : 0.8));
          const out = n === 14 ? 0.012 : 0.004;
          const p = (q: number, w: number, lift: number): Vec3 => [
            out + lift + way * 0.0008,
            c * q - s * w,
            s * q + c * w,
          ];
          face(
            o,
            [
              p(0.045, wide * 0.6, 0),
              p(0.045, -wide * 0.6, 0),
              p(r * 0.7, -wide, 0.012),
              p(r, 0, 0.004),
              p(r * 0.7, wide, 0.012),
            ],
            way,
            0,
            0,
          );
        }
      }
    matt(o, [0.26, 0.14, 0.06]);
    onWallRound(
      o,
      0.006,
      0,
      0,
      [
        [0.06, 0],
        [0.054, 0.018],
        [0.03, 0.024],
        [0, 0.018],
      ],
      14,
    );
  });
}

/** Wire from the panel on the roof: a small box with a needle, one lamp and one song. */
export function roofWire(
  x: number,
  z: number,
  turn: number,
  height: number,
  to: readonly Vec3[],
): Piece {
  return {
    x,
    z,
    turn,
    draw(d) {
      matt(d, [0.93, 0.9, 0.8]);
      slab(d, 0.045, 1.5, 0, 0.045, 1.8, 0.11, 0, { bevel: 0.012 });
      matt(d, CREAM);
      onWallRound(
        d,
        0.091,
        1.69,
        0,
        [
          [0.07, 0],
          [0.07, 0.006],
          [0, 0.006],
        ],
        16,
      );
      brass(d);
      d.tube(hoop(0.097, 1.69, 0, 0.07, 16, [0, 1, 0], [0, 0, 1]), 0.006, 5);
      matt(d, CORAL);
      strokes(
        d,
        hanging(0.098, 1.66, 0),
        [
          [
            [0, 0],
            [0.032, 0.066],
          ],
        ],
        0.003,
      );
      glow(d);
      orb(d, 0.092, 1.55, 0.05, 0.009, { sides: 6, rows: 4 });
      matt(d, [0.14, 0.13, 0.13]);
      d.tube(
        [
          [0.03, 1.8, 0.05],
          [0.02, 1.95, 0.05],
          [0.02, height, 0.05],
        ],
        0.006,
        5,
      );
      d.tube([[0.04, 1.5, 0], [0.05, 1.42, 0], ...to], 0.005, 5);
    },
  };
}

/** Small mirrors on threads. They throw light on everything, and most of all on the cat. */
export function sunCatcher(x: number, z: number, height: number, low: number): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      wood(d, 0.4);
      const y = height - 0.42;
      rod(d, [0, y, -0.34], [0, y, 0.34], 0.008, 6);
      matt(d, [0.5, 0.46, 0.4]);
      for (const s of [-1, 1]) rod(d, [0, y, s * 0.2], [0, height, 0], 0.0025, 3);
      for (let k = 0; k < 7; k++) {
        const b = (k - 3) * 0.105;
        let at = y;
        while (at > low + 0.25 + 0.1 * Math.abs(k - 3)) {
          const next = at - rng.range(0.13, 0.22);
          matt(d, [0.5, 0.46, 0.4]);
          rod(d, [0, at, b], [0, next, b], 0.0018, 3);
          const a = rng.range(0, TAU);
          const r = rng.range(0.022, 0.042);
          roundMirrorSmall(d, [0, next, b], [Math.cos(a), rng.range(-0.2, 0.2), Math.sin(a)], r);
          at = next;
        }
      }
    },
  };
}

function roundMirrorSmall(d: Draft, o: Vec3, n: Vec3, r: number): void {
  const front = unit(n);
  const side = unit(cross(UP, front));
  const up = cross(front, side);
  for (const way of [1, -1]) {
    d.use('ceramic', way > 0 ? [0.86, 0.94, 0.98] : [1.1, 1.02, 0.8], 0, 0.3);
    face(
      d,
      Array.from({ length: 10 }, (_, k): Vec3 => {
        const a = (k / 10) * TAU;
        return [0, 1, 2].map(
          (i) =>
            o[i]! + front[i]! * way * 0.0015 + (side[i]! * Math.cos(a) + up[i]! * Math.sin(a)) * r,
        ) as unknown as Vec3;
      }),
      front[0] * way,
      front[1] * way,
      front[2] * way,
    );
  }
}
