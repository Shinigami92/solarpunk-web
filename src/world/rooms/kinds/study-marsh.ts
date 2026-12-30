import { orb, slab, unit } from '../../street/craft.ts';
import { brass, coolLine, wood } from '../../street/kinds.ts';
import { curve, drawLeaf, face, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  tilted,
  blend,
  matt,
  glaze,
  flap,
  heron,
  kingfisher,
  frog,
  dragonfly,
  fish,
} from './study-animals.ts';

/** Water and what grows in it: the pond in the middle of the room, the tank, and pots. */

/** Long leaf, reed or ribbon that is seen from both sides. */
export function ribbon(
  d: Draft,
  points: readonly Vec3[],
  side: Vec3,
  half: (t: number) => number,
  tint: (t: number) => Vec3,
): void {
  const rows = points.length - 1;
  d.use('ceramic', [1, 1, 1], 0.05, 0.4, 0.95);
  for (const way of [1, -1])
    d.grid(
      1,
      rows,
      false,
      (i, j, p) => {
        const c = points[j]!;
        const w = half(j / rows) * (i * 2 - 1) * way;
        for (let k = 0; k < 3; k++) p[k] = c[k as 0]! + side[k as 0]! * w;
        p[3] = 0.55 + i * 0.01;
        p[4] = 1.5 + j * 0.01;
      },
      (_, j) => tint(j / rows),
    );
}

/** Reed mace: long blades and brown cobs on stalks. */
export function reedmace(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  tall: number,
  { blades = 9, cobs = 3, spread = 0.09 } = {},
): void {
  for (let k = 0; k < blades; k++) {
    const a = k * 2.4 + rng.range(-0.3, 0.3);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = spread * Math.sqrt((k + 0.5) / blades);
    const high = tall * rng.range(0.65, 1.02);
    const lean = high * rng.range(0.08, 0.26);
    const drop = rng.chance(0.3) ? high * 0.16 : 0;
    const g = rng.range(0.8, 1.25);
    ribbon(
      d,
      [0, 0.38, 0.74, 1].map((t): Vec3 => {
        const out = r + lean * t * t;
        return [x + c * out, y + high * t - drop * t ** 5, z + s * out];
      }),
      [-s, 0, c],
      (t) => 0.0085 * (1 - t ** 3) + 0.0008,
      (t) => [0.2 * g + 0.12 * t, 0.38 * g + 0.03 * t, 0.12 * g],
    );
  }
  for (let k = 0; k < cobs; k++) {
    const a = k * 2.1 + 0.7;
    const [px, pz] = [x + Math.cos(a) * spread * 0.6, z + Math.sin(a) * spread * 0.6];
    const top = y + tall * (0.98 - k * 0.09);
    glaze(d, [0.36, 0.46, 0.16]);
    d.tube(
      [
        [px, y, pz],
        [px, top, pz],
      ],
      0.0045,
      5,
    );
    matt(d, [0.24, 0.11, 0.045]);
    lathe(
      d,
      px,
      pz,
      [
        [0.004, top - 0.21],
        [0.0155, top - 0.2],
        [0.0165, top - 0.07],
        [0.004, top - 0.055],
      ],
      8,
      { plain: true },
    );
  }
}

/** Round leaf of a water lily with its notch. */
function pad(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  turn: number,
  tone: number,
): void {
  glaze(d, [0.14 * tone, 0.36 * tone, 0.12 * tone]);
  const n = 14;
  const rim = Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const a = turn + 0.16 + (i / n) * (TAU - 0.32);
    return [x + Math.cos(a) * r, y + 0.004 + 0.003 * Math.sin(a * 5), z + Math.sin(a) * r];
  });
  face(d, [[x, y + 0.003, z], ...rim], 0, 1, 0);
}

/** Water lily: three rings of pointed petals around a yellow heart. */
function lily(d: Draft, x: number, y: number, z: number, r: number, tint: Vec3): void {
  const own = tilted(d.at(x, y, z, 0), 0.1);
  const q = r * 10;
  for (const [count, out, high, tone] of [
    [9, 1, 0.28, 0.9],
    [8, 0.8, 0.6, 1],
    [6, 0.5, 0.78, 1.05],
  ] as const) {
    matt(own, [tint[0] * tone, tint[1] * tone, tint[2] * tone]);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU + count;
      const at = (s: number, u: number, h: number): Vec3 => [
        (Math.cos(a) * u - Math.sin(a) * s) * q,
        h * q,
        (Math.sin(a) * u + Math.cos(a) * s) * q,
      ];
      const [foot, tip] = [at(0, 0.08, 0.05), at(0, out, high)];
      const [left, right] = [at(-0.17, out * 0.6, high * 0.45), at(0.17, out * 0.6, high * 0.45)];
      flap(own, foot, left, right);
      flap(own, left, tip, right);
    }
  }
  matt(own, [0.95, 0.68, 0.1]);
  orb(own, 0, 0.3 * q, 0, 0.2 * q, { sides: 8, rows: 4 });
}

/** Tub full of life in the middle of the room, with the animals that everybody asks about. */
export function pond(x: number, z: number): Piece {
  const r = 0.86;
  const water = 0.37;
  return {
    x,
    z,
    large: true,
    more: [0, 1, 2, 3].map((k) => ({
      x: 0,
      z: 0,
      turn: (k / 8) * TAU,
      hx: r - 0.01,
      hz: 0.37,
      top: 0.44,
    })),
    draw(d, rng) {
      const n = 32;
      wood(d, 0.35);
      // Staves, each a little thicker in its middle
      lathe(
        d,
        0,
        0,
        [
          [r - 0.07, 0],
          [r - 0.03, 0.14],
          [r - 0.01, 0.42],
        ],
        n * 2,
        { shape: (a) => 1 + (Math.round((a / TAU) * n * 2) % 2 ? 0.004 : -0.004) },
      );
      lathe(
        d,
        0,
        0,
        [
          [r - 0.01, 0.42],
          [r + 0.012, 0.432],
          [r + 0.012, 0.45],
          [r - 0.055, 0.45],
          [r - 0.06, water - 0.02],
        ],
        n,
        { sharp: true },
      );
      brass(d);
      for (const [y, q] of [
        [0.09, r - 0.035],
        [0.31, r - 0.008],
      ] as const)
        lathe(
          d,
          0,
          0,
          [
            [q, y],
            [q + 0.008, y + 0.004],
            [q + 0.012, y + 0.036],
            [q + 0.004, y + 0.04],
          ],
          n,
          { plain: true },
        );
      // Dark water, paler where the bottom rises
      d.use('ceramic', [1, 1, 1], 0, 0.3);
      const rows = 5;
      d.grid(
        n,
        rows,
        true,
        (i, j, p) => {
          const a = (-(i % n) / n) * TAU;
          const q = (r - 0.055) * (1 - j / rows);
          p[0] = Math.cos(a) * q;
          p[1] = water;
          p[2] = Math.sin(a) * q;
          p[3] = 0.55;
          p[4] = 1.5;
        },
        (i, j) => {
          const shore = Math.max(0, 1 - j / 2.2) * (0.6 + 0.4 * Math.sin(i * 0.5));
          return blend([0.012, 0.055, 0.06], [0.1, 0.16, 0.09], shore);
        },
      );
      const stone = (px: number, pz: number, q: number, tall: number, tone: number): void => {
        d.use('plaster', [0.42 * tone, 0.42 * tone, 0.38 * tone], 0.1, 0.4);
        lathe(
          d,
          px,
          pz,
          [
            [q * 1.05, water - 0.03],
            [q, water + tall * 0.5],
            [q * 0.72, water + tall * 0.94],
            [0, water + tall],
          ],
          11,
          {
            plain: true,
            shape: (a) => 1 + 0.12 * Math.sin(a * 2 + q * 50) + 0.05 * Math.sin(a * 5),
          },
        );
      };
      stone(-0.02, 0.02, 0.21, 0.13, 1);
      stone(0.22, -0.13, 0.09, 0.04, 0.85);
      stone(-0.56, 0.16, 0.14, 0.09, 0.8);
      stone(-0.42, 0.42, 0.1, 0.06, 1.05);
      stone(0.5, 0.42, 0.11, 0.05, 0.9);
      heron(d.at(-0.03, water + 0.127, 0, 0.25));
      // Rings where a drop has fallen from its bill
      for (const q of [0.05, 0.1, 0.16]) {
        glaze(d, [0.2, 0.34, 0.34]);
        lathe(
          d,
          0.42,
          0.12,
          [
            [q + 0.004, water + 0.0005],
            [q, water + 0.003],
            [q - 0.004, water + 0.0005],
          ],
          22,
          { plain: true },
        );
      }
      reedmace(d, rng, -0.6, water - 0.05, -0.22, 1.35, { blades: 16, cobs: 4, spread: 0.14 });
      reedmace(d, rng, -0.3, water - 0.05, 0.62, 1.05, { blades: 13, cobs: 3, spread: 0.12 });
      reedmace(d, rng, -0.28, water - 0.05, -0.64, 0.85, { blades: 12, cobs: 2, spread: 0.1 });
      for (const [px, pz, q, a] of [
        [0.52, -0.32, 0.16, 0.5],
        [0.28, -0.52, 0.13, 2.4],
        [0.62, -0.02, 0.12, 4],
        [0.18, 0.56, 0.14, 1.2],
        [0.36, 0.38, 0.09, 5],
      ] as const)
        pad(d, px, water, pz, q, a, rng.range(0.85, 1.25));
      lily(d, 0.27, water + 0.008, -0.5, 0.075, [0.95, 0.72, 0.78]);
      lily(d, 0.64, water + 0.004, 0.22, 0.065, [0.96, 0.95, 0.9]);
      frog(d.at(0.53, water + 0.006, -0.33, 0.35), 0.95);
      // A branch as a perch for the kingfisher
      matt(d, [0.34, 0.25, 0.17]);
      d.tube(
        curve(
          [
            [-0.1, water - 0.04, -0.74],
            [0.04, 0.62, -0.66],
            [0.2, 0.78, -0.55],
            [0.42, 0.86, -0.5],
          ],
          9,
        ),
        (t) => 0.021 - 0.011 * t,
        7,
      );
      d.tube(
        [
          [0.2, 0.78, -0.55],
          [0.24, 0.9, -0.62],
          [0.23, 0.98, -0.66],
        ],
        (t) => 0.01 - 0.006 * t,
        5,
      );
      kingfisher(d.at(0.31, 0.845, -0.525, 0.5), 1.25);
      dragonfly(d.at(-0.27, water + 0.99, 0.6, 0.9), 0.17);
    },
  };
}

/** Tall tank with water plants and small fish, on a cabinet. Its back stands at the wall. */
export function tank(x: number, z: number, turn: number, half: number): Piece {
  const deep = 0.29;
  const [low, high] = [0.6, 1.94];
  const line = 1.8;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep, hz: half, top: 2.04 },
    glow: { x: 0.12, y: 1.7, power: 1 },
    draw(d, rng) {
      wood(d, 0.25);
      slab(d, 0, 0.06, 0, deep - 0.01, low - 0.03, half - 0.01);
      slab(d, 0, low - 0.03, 0, deep + 0.012, low, half + 0.012, 0, { bevel: 0.01 });
      slab(d, 0, high, 0, deep + 0.006, high + 0.1, half + 0.006, 0, { bevel: 0.012 });
      d.use('beam', [0.4, 0.3, 0.22], 0.1, 0.4);
      slab(d, -0.02, 0, 0, deep - 0.04, 0.06, half - 0.04);
      const doors = 3;
      for (let k = 0; k < doors; k++) {
        const b = -half + ((k + 0.5) / doors) * half * 2;
        d.use('timber', [0.6, 1.25, 1.45], 0.1, 0.2 + k * 0.2);
        slab(d, deep - 0.004, 0.1, b, 0.012, low - 0.06, half / doors - 0.02);
        brass(d);
        orb(d, deep + 0.022, 0.36, b + half / doors - 0.07, 0.014, { sides: 7, rows: 4 });
      }
      // Panes that nobody sees: only their edges and the frame show where the glass is.
      brass(d);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * (deep - 0.01), low, b * (half - 0.01), 0.011, high, 0.011);
      for (const a of [-1, 1]) slab(d, a * (deep - 0.01), low, 0, 0.012, low + 0.02, half - 0.02);
      // Water gets darker towards the bottom.
      const depth = (t: number): Vec3 => blend([0.03, 0.17, 0.2], [0.2, 0.58, 0.58], t ** 1.3);
      const wall = (ax: number, az: number, bx: number, bz: number): void => {
        d.use('ceramic', [1, 1, 1], 0, 0.3);
        d.grid(
          6,
          6,
          false,
          (i, j, p) => {
            p[0] = ax + ((bx - ax) * i) / 6;
            p[1] = low + ((line - low) * j) / 6;
            p[2] = az + ((bz - az) * i) / 6;
            p[3] = 0.55;
            p[4] = 1.5;
          },
          (_, j) => depth(j / 6),
        );
        matt(d, [0.8, 0.92, 0.88]);
        d.quad([ax, line, az], [bx, line, bz], [bx, high, bz], [ax, high, az]);
      };
      const [bx, fx, sz] = [-deep + 0.04, deep - 0.02, half - 0.02];
      wall(bx, sz, bx, -sz);
      wall(fx, sz, bx, sz);
      wall(bx, -sz, fx, -sz);
      glaze(d, [0.62, 0.95, 0.92]);
      slab(d, fx + 0.004, line - 0.004, 0, 0.003, line + 0.004, sz, 0, { bevel: 0 });
      coolLine(d);
      d.tube(
        [
          [0.1, high - 0.012, sz - 0.04],
          [0.1, high - 0.012, -sz + 0.04],
        ],
        0.009,
        5,
      );
      // Gravel, higher at the back
      const ground = (a: number, b: number): number =>
        low +
        0.045 +
        0.05 * ((deep - a) / (2 * deep)) +
        0.02 * Math.sin(b * 5) +
        0.008 * Math.sin(b * 23 + a * 31);
      d.use('plaster', [1, 1, 1], 0.1, 0.4);
      d.grid(
        5,
        26,
        false,
        (i, j, p) => {
          const [a, b] = [fx + ((bx - fx) * i) / 5, (j / 26) * sz * 2 - sz];
          p[0] = a;
          p[1] = i === 0 ? low + 0.01 : ground(a, b);
          p[2] = b;
          p[3] = b;
          p[4] = a;
        },
        (i, j) => ((i * 7 + j * 5) % 3 ? [0.6, 0.5, 0.34] : [0.4, 0.34, 0.25]),
      );
      for (const [a, b, r] of [
        [-0.05, 0.42, 0.1],
        [0.06, 0.28, 0.06],
        [-0.02, -0.55, 0.085],
        [0.1, -0.1, 0.04],
      ] as const) {
        d.use('plaster', [0.36, 0.38, 0.38], 0.1, 0.4);
        orb(d, a, ground(a, b) + r * 0.3, b, r, { tall: 0.8, sides: 9, rows: 5 });
      }
      // A root across the tank
      matt(d, [0.26, 0.15, 0.08]);
      for (const root of [
        [
          [-0.05, 0.68, 0.5],
          [0, 0.95, 0.3],
          [-0.03, 1.12, 0.02],
          [0.02, 1.3, -0.22],
        ],
        [
          [0, 0.95, 0.3],
          [0.08, 1.02, 0.12],
          [0.1, 0.92, -0.08],
          [0.09, 0.72, -0.2],
        ],
        [
          [-0.03, 1.1, 0.06],
          [-0.1, 1.3, 0.12],
          [-0.08, 1.42, 0.22],
        ],
      ] as const)
        d.tube(curve(root, 10), (t) => 0.034 - 0.024 * t, 7);
      for (let k = 0; k < 30; k++) {
        const b = (k < 17 ? -1 : 1) * rng.range(0.38, 0.76);
        const a = rng.range(-0.2, 0.08);
        const foot = ground(a, b);
        const tall = Math.min(line - foot - 0.02, rng.range(0.45, 1.25));
        const phase = rng.range(0, 6);
        const g = rng.range(0.75, 1.25);
        ribbon(
          d,
          [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Vec3 => [
            a + 0.03 * Math.sin(t * 4 + phase),
            foot + tall * t,
            b + 0.045 * t * Math.sin(t * 5 + phase),
          ]),
          unit([Math.sin(phase) * 0.6, 0, 1]),
          (t) => 0.009 * (1 - t ** 4) + 0.001,
          (t) => [0.16 * g + 0.1 * t, 0.4 * g + 0.12 * t, 0.1 * g],
        );
      }
      // Feathery milfoil
      for (const [a, b, tall] of [
        [-0.1, -0.16, 0.8],
        [-0.14, -0.26, 1],
        [-0.12, 0.0, 0.5],
        [-0.16, 0.24, 0.9],
      ] as const) {
        const foot = ground(a, b);
        glaze(d, [0.32, 0.4, 0.14]);
        d.tube(
          [
            [a, foot, b],
            [a + 0.02, foot + tall, b + 0.02],
          ],
          0.004,
          4,
        );
        for (let k = 1; k < tall * 13; k++) {
          const y = foot + k * 0.076;
          if (y > foot + tall) break;
          const long = 0.05 * (1 - (k * 0.076) / tall) + 0.024;
          const g = 0.8 + 0.5 * ((k * 0.076) / tall);
          matt(d, [0.3 * g, 0.52 * g, 0.12 * g]);
          for (let i = 0; i < 6; i++) {
            const q = (i / 6) * TAU + k;
            const [c, s] = [Math.cos(q), Math.sin(q)];
            flap(
              d,
              [a, y, b],
              [a + c * long - s * 0.007, y + 0.03, b + s * long + c * 0.007],
              [a + c * long + s * 0.007, y + 0.024, b + s * long - c * 0.007],
            );
          }
        }
      }
      // Broad leaves in front
      for (let k = 0; k < 9; k++) {
        const angle = k * 2.4;
        const green = (tone: number) => (): void =>
          glaze(d, [0.2 * tone, 0.44 * tone, 0.12 * tone]);
        const lift = 0.05 + (k % 3) * 0.05;
        drawLeaf(
          d,
          {
            x: 0.09,
            y: ground(0.09, 0.0) + lift * 0.4,
            z: 0.02,
            angle,
            length: 0.17,
            width: 0.06,
            rise: lift,
            tip: lift * 1.3,
          },
          2,
          4,
          0.002,
          green(rng.range(0.8, 1.3)),
          green(0.9),
        );
      }
      for (let k = 0; k < 11; k++) {
        const silver = k % 3 === 0;
        const a = rng.range(-0.1, 0.17);
        const b = rng.range(-0.62, 0.62);
        const y = rng.range(0.92, 1.68);
        fish(
          d.at(a, y, b, (rng.chance(0.6) ? 1 : -1) * (Math.PI / 2) + rng.range(-0.4, 0.4)),
          silver ? 0.15 : 0.1,
          silver ? [0.24, 0.36, 0.36] : [0.7, 0.24, 0.06],
          silver ? [0.78, 0.84, 0.8] : [0.95, 0.56, 0.14],
          silver ? [0.8, 0.22, 0.1] : [0.95, 0.66, 0.3],
        );
      }
      glaze(d, [0.8, 1, 0.98]);
      for (let k = 0; k < 9; k++)
        orb(
          d,
          0.14 + 0.008 * Math.sin(k * 2),
          0.78 + k * 0.115,
          -0.7 + 0.012 * Math.sin(k * 3),
          0.005 + k * 0.0004,
          { sides: 5, rows: 3 },
        );
    },
  };
}
