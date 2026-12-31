import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import {
  bolt,
  boltRing,
  fine,
  iron,
  plank,
  rod,
  rope,
  rubber,
  slab,
  steel,
} from '../street/craft.ts';
import { blooms, crate, pot, wateringCan } from '../street/goods.ts';
import { grow } from '../street/green.ts';
import { brass, glow, soil, warmLine, wood } from '../street/kinds.ts';
import { curve, hoop, lathe, pole, TAU, type Boxes } from '../street/shapes.ts';
import { LIFT } from './common.ts';

/** What the gardeners of the great vine have built and left standing on their plaza. */

const GLAZE: readonly Vec3[] = [
  [0.16, 0.5, 0.48],
  [0.9, 0.62, 0.2],
  [0.95, 0.93, 0.86],
  [0.3, 0.42, 0.7],
];

/** Work bench for young plants. Its front looks along x, and it is 2 m long. */
export function pottingBench(d: Draft, rng: Random): void {
  const top = 0.86;
  wood(d, 0.2);
  if (d.lod > 1) return;
  if (d.lod === 1) {
    slab(d, 0, top - 0.05, 0, 0.34, top, 1);
    slab(d, -0.3, 0, 0, 0.04, 1.5, 0.95);
    return;
  }
  for (const x of [-0.29, 0.27])
    for (const z of [-0.9, 0.9]) {
      const high = x < 0 ? 1.72 : top - 0.045;
      wood(d, 0.3 + x + z * 0.1);
      slab(d, x, 0.02, z, 0.032, high, 0.032, 0, { shift: x + z });
      fine(d, () => {
        brass(d);
        slab(d, x, 0, z, 0.038, 0.09, 0.038, 0, { bevel: 0.004 });
      });
    }
  // Boards of the top and the shelf below, with a gap between them
  for (let k = 0; k < 5; k++) {
    wood(d, (k * 0.37) % 1);
    const x = -0.27 + k * 0.137;
    slab(d, x, top - 0.042, 0, 0.064, top, 1.02, 0, { shift: k });
    if (k < 4) slab(d, x + 0.06, 0.26, 0, 0.055, 0.285, 0.92, 0, { bevel: 0, shift: k + 0.4 });
  }
  wood(d, 0.7);
  for (const y of [1.3, 1.62])
    slab(d, -0.27, y, 0, y > 1.5 ? 0.02 : 0.095, y + (y > 1.5 ? 0.07 : 0.025), 0.98, 0);
  fine(d, () => {
    wood(d, 0.5);
    for (const z of [-0.9, 0.9]) {
      slab(d, -0.01, 0.2, z, 0.28, 0.26, 0.02, 0, { bevel: 0.004 });
      slab(d, -0.01, top - 0.12, z, 0.28, top - 0.045, 0.02, 0, { bevel: 0.004 });
      plank(d, [-0.25, 0.3, z], [0.24, 0.76, z], 0.04, 0.016, [0, 0, 1], { bevel: 0.003 });
    }
    brass(d);
    for (const z of [-0.9, 0.9])
      for (const [x, y] of [
        [0.27, 0.23],
        [0.27, top - 0.08],
        [-0.29, 1.64],
      ] as const)
        bolt(d, [x, y, z + Math.sign(z) * 0.033], [0, 0, Math.sign(z)], 0.011);
    // Tools hang in a row from the upper rail.
    for (let k = 0; k < 4; k++) {
      const z = -0.62 + k * 0.17;
      brass(d);
      rod(d, [-0.25, 1.655, z], [-0.205, 1.67, z], 0.006, 5);
      wood(d, 0.2 + k * 0.2);
      rod(d, [-0.21, 1.66, z], [-0.215, 1.53, z], 0.014, 7);
      steel(d);
      if (k % 2) {
        for (const s of [-1, 0, 1])
          d.tube(
            curve(
              [
                [-0.215, 1.53, z],
                [-0.2, 1.48, z + s * 0.028],
                [-0.21, 1.39, z + s * 0.028],
              ],
              4,
            ),
            (t) => 0.006 - 0.003 * t,
            4,
          );
      } else {
        rod(d, [-0.215, 1.54, z], [-0.21, 1.49, z], 0.006, 5);
        d.sheet(
          2,
          4,
          0.004,
          (i, j, p) => {
            const [s, t] = [i - 1, j / 4];
            const half = 0.034 * Math.sqrt(Math.max(0.04, 1 - t * t));
            p[0] = -0.21 + 0.012 * s * s;
            p[1] = 1.495 - t * 0.13;
            p[2] = z - s * half;
            p[3] = s * 0.03;
            p[4] = t * 0.13;
          },
          () => steel(d),
          () => steel(d),
          'rim',
        );
      }
    }
    // Rope that waits for its use, on a peg in the upper rail
    rod(d, [-0.255, 1.627, 0.72], [-0.15, 1.634, 0.72], 0.007, 5);
    const loop = hoop(-0.2, 1.528, 0.72, 0.115, 16, [0, 1, 0], [0, 0, 1]);
    rope(d);
    for (const by of [0, 0.014, 0.027])
      d.tube(
        loop.map(([x, y, z]): Vec3 => [x + by, y - by * 0.5, z + by * 0.4]),
        0.009,
        5,
      );
    // Pots on the shelf at the back, some with flowers
    for (let k = 0; k < 3; k++) {
      const z = -0.7 + k * 0.42;
      const r = 0.055 + (k % 3) * 0.008;
      pot(d, -0.265, 1.325, z, r, r * 1.7, k % 2 ? GLAZE[k % 4] : undefined);
      if (k !== 1) blooms(d, rng, [-0.265, 1.325 + r * 1.5, z], r * 1.3, 0.15, FLOWERS[k % 4]!, 4);
    }
    // Trays with seedlings
    for (const [z, tone] of [
      [-0.62, 1],
      [-0.12, 0.9],
    ] as const) {
      crate(d, (a, up, b) => [-0.02 + a, top + up, z + b], 0.2, 0.22, 0.075, tone);
      soil(d);
      d.quad(
        [0.17, top + 0.055, z + 0.2],
        [0.17, top + 0.055, z - 0.2],
        [-0.21, top + 0.055, z - 0.2],
        [-0.21, top + 0.055, z + 0.2],
      );
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++)
          sprout(d, -0.14 + i * 0.12, top + 0.055, z - 0.13 + j * 0.13, i * 1.7 + j, tone);
    }
    pot(d, 0.1, top, 0.3, 0.085, 0.14);
    wateringCan(d, 0.02, top, 0.72, -2.2, GLAZE[0]!, 0.95);
    // Larger pots below
    for (let k = 0; k < 2; k++) pot(d, 0.02, 0.285 + k * 0.05, 0.1, 0.105, 0.17);
    pot(d, -0.02, 0.285, 0.42, 0.12, 0.2, GLAZE[3]);
  });
}

const FLOWERS: readonly Vec3[] = [
  [0.9, 0.42, 0.52],
  [0.95, 0.94, 0.88],
  [0.95, 0.62, 0.12],
  [0.62, 0.32, 0.72],
];

/** Young plant with two pairs of leaves. */
function sprout(d: Draft, x: number, y: number, z: number, turn: number, tone: number): void {
  d.use('plaster', [0.3 * tone, 0.6 * tone, 0.14], 0, 0.3);
  const high = 0.05 + 0.025 * Math.abs(Math.sin(turn * 3));
  d.tube(
    [
      [x, y, z],
      [x, y + high, z],
    ],
    0.0025,
    3,
  );
  for (let k = 0; k < 4; k++) {
    const a = turn + (k * TAU) / 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const up = y + high * (k % 2 ? 0.7 : 1);
    const at = (u: number, v: number, rise: number): Vec3 => [
      x + c * u - s * v,
      up + rise,
      z + s * u + c * v,
    ];
    const [root, left, tip, right] = [
      at(0, 0, 0),
      at(0.022, 0.013, 0.012),
      at(0.045, 0, 0.008),
      at(0.022, -0.013, 0.012),
    ];
    d.quad(root, left, tip, right);
    d.quad(
      [root[0], root[1] - 0.0006, root[2]],
      [right[0], right[1] - 0.0006, right[2]],
      [tip[0], tip[1] - 0.0006, tip[2]],
      [left[0], left[1] - 0.0006, left[2]],
    );
  }
}

/** Wheelbarrow with earth and a spade. It looks along x. */
export function wheelbarrow(d: Draft, rng: Random): void {
  if (d.lod === 0) fine(d, () => barrow(d, rng));
}

function barrow(d: Draft, rng: Random): void {
  // Tub: outside and inside
  const rim = 0.62;
  const low = 0.3;
  const tub = (t: number): readonly [x0: number, x1: number, half: number, y: number] => [
    -0.3 - 0.12 * t,
    0.28 + 0.3 * t,
    0.2 + 0.11 * t,
    low + (rim - low) * t,
  ];
  const corner = (i: number, t: number, by: number): Vec3 => {
    const [x0, x1, half, y] = tub(t);
    // Rounded rectangle with twelve points
    const k = i % 12;
    const sx = k < 3 || k > 8 ? 1 : -1;
    const sz = k < 6 ? 1 : -1;
    const step = [0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0][k]!;
    const r = 0.09;
    const a = (step / 2) * (Math.PI / 2);
    const [cx, cz] = [sx > 0 ? x1 - r : x0 + r, sz * (half - r)];
    return [cx + sx * Math.cos(a) * (r - by), y, cz + sz * Math.sin(a) * (r - by)];
  };
  d.use('ceramic', [0.2, 0.52, 0.44], 0.35, 0.3);
  d.grid(12, 2, true, (i, j, p) => p.set(corner(12 - (i % 12), j / 2, 0)));
  d.use('ceramic', [0.15, 0.4, 0.34], 0.5, 0.3, 0.7);
  d.grid(12, 2, true, (i, j, p) => p.set(corner(i % 12, j / 2, 0.012)));
  const base = Array.from({ length: 12 }, (_, i) => corner(i, 0, 0));
  for (const up of [true, false])
    for (let i = 1; i + 2 < 12; i += 2) {
      const [a, b, c, e] = [base[0]!, base[i]!, base[i + 1]!, base[i + 2]!];
      if (up) d.quad(a, e, c, b);
      else d.quad(a, b, c, e);
    }
  steel(d);
  d.tube(
    Array.from({ length: 13 }, (_, i) => corner(i % 12, 1, 0.005)),
    0.012,
    5,
  );
  soil(d);
  d.grid(12, 2, true, (i, j, p) => {
    const [x, y, z] = corner(12 - (i % 12), 0.8, 0.012);
    const t = j / 2;
    p[0] = x * (1 - t) + 0.06 * t;
    p[1] = y + 0.13 * t * (1.4 - 0.4 * t) + 0.02 * Math.sin((i % 12) * 2.3) * t * (1 - t) * 4;
    p[2] = z * (1 - t);
    p[3] = p[0]!;
    p[4] = p[2]!;
  });
  // Bars run from the wheel below the tub to the handles.
  for (const s of [-1, 1]) {
    wood(d, 0.4 + s * 0.1);
    pole(
      d,
      curve(
        [
          [0.86, 0.19, s * 0.07],
          [0.3, 0.27, s * 0.17],
          [-0.35, 0.33, s * 0.24],
          [-0.98, 0.58, s * 0.29],
        ],
        8,
      ),
      0.021,
      6,
      [0, 1, 0],
    );
    rubber(d);
    rod(d, [-0.86, 0.532, s * 0.281], [-1.0, 0.588, s * 0.292], 0.026, 8);
    steel(d);
    pole(
      d,
      curve(
        [
          [-0.1, 0.3, s * 0.21],
          [-0.26, 0.04, s * 0.24],
          [-0.4, 0.012, s * 0.24],
          [-0.44, 0.34, s * 0.25],
        ],
        8,
      ),
      0.012,
      5,
      [0, 0, 1],
    );
    iron(d);
    bolt(d, [0.8, 0.2, s * 0.1], [0, 0, s], 0.02);
  }
  // Wheel: a tyre, a rim and five spokes
  rubber(d);
  d.tube(hoop(0.8, 0.2, 0, 0.165, 16, [1, 0, 0], [0, 1, 0]), 0.036, 5);
  d.use('ceramic', [0.92, 0.7, 0.24], 0.2, 0.3);
  d.tube(hoop(0.8, 0.2, 0, 0.128, 12, [1, 0, 0], [0, 1, 0]), 0.014, 4);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    rod(d, [0.8, 0.2, 0], [0.8 + Math.cos(a) * 0.125, 0.2 + Math.sin(a) * 0.125, 0], 0.011, 5);
  }
  steel(d);
  rod(d, [0.8, 0.2, -0.1], [0.8, 0.2, 0.1], 0.016, 7);
  // Spade that stands in the earth
  wood(d, 0.8);
  rod(d, [0.1, 0.66, 0.05], [-0.42, 1.24, -0.1], 0.016, 7);
  rod(d, [-0.4, 1.23, -0.17], [-0.44, 1.25, -0.03], 0.016, 7);
  iron(d);
  plank(d, [0.09, 0.67, 0.047], [0.22, 0.525, 0.085], 0.17, 0.008, [0.72, 0.65, 0.2]);
  grow(d, rng, 'daisy', 0.3, 0.66, -0.08, 0.16);
}

/** Distance of a beam of a `leafGate` from the middle of the way, by the share of its height. */
const beamSide = (size: number, t: number): number =>
  size * 0.62 * (1 - t ** 2.6) * (1 + 0.42 * Math.sin(Math.PI * t));

/** The beams of a `leafGate` for the player, in pieces that lean with them. */
export function leafGateShape(b: Boxes, x: number, z: number, angle: number, size: number): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const cuts = [0, 0.1, 0.22, 0.36, 0.52];
  for (let i = 1; i < cuts.length; i++) {
    const [from, to] = [cuts[i - 1]!, cuts[i]!];
    const t = (from + to) / 2;
    // A second, thinner beam runs outside.
    const wide = 0.36 * Math.sin(Math.PI * t) ** 0.75;
    const out = Math.sin(Math.PI * t) * size * 0.1;
    for (const sign of [-1, 1]) {
      const side = sign * (beamSide(size, t) + wide / 2);
      b.add(
        x + c * out - s * side,
        z + s * out + c * side,
        0.15,
        wide / 2 + 0.12,
        i > 1 ? LIFT - 0.05 + size * 1.32 * from : 0,
        LIFT - 0.05 + size * 1.32 * to,
        false,
        angle,
      );
    }
  }
}

/** Two bent beams of layered wood that lean together above the way, with a lantern below. */
export function leafGate(
  d: Draft,
  rng: Random,
  x: number,
  z: number,
  angle: number,
  size: number,
): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const n = d.by(14, 8, 4, 3);
  const at = (sign: number, t: number, push: number, along = 0): Vec3 => {
    const side = sign * (beamSide(size, t) + push * Math.sin(Math.PI * t) ** 0.75);
    const out = Math.sin(Math.PI * t) * size * 0.1 + along;
    return [x + c * out - s * side, LIFT - 0.05 + size * 1.32 * t, z + s * out + c * side];
  };
  const rib = (sign: number, push: number, from = 0, to = 1): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => at(sign, from + ((to - from) * i) / n, push));
  for (const sign of [-1, 1]) {
    wood(d, 0.3);
    pole(d, rib(sign, 0), (t) => 0.15 - 0.07 * t, d.by(7, 4, 3, 3), [c, 0, s]);
    if (d.lod > 1) continue;
    wood(d, 0.6);
    pole(d, rib(sign, 0.36), (t) => 0.075 - 0.02 * t, d.by(5, 3, 3, 3), [c, 0, s]);
    if (d.lod > 0) continue;
    warmLine(d);
    d.tube(
      rib(sign, 0, 0.1, 0.86).map(([px, py, pz]): Vec3 => {
        // On the inner side of the beam
        return [px + s * sign * 0.125, py, pz - c * sign * 0.125];
      }),
      0.016,
      3,
    );
    // Shoe of cast brass
    const [fx, , fz] = at(sign, 0.02, 0);
    d.use('brass', [1, 0.86, 0.66], 0.25);
    lathe(
      d,
      fx,
      fz,
      [
        [0.34, LIFT + 0.03],
        [0.325, LIFT + 0.045],
        [0.2, LIFT + 0.1],
        [0.185, LIFT + 0.36],
        [0.205, LIFT + 0.38],
        [0.205, LIFT + 0.42],
        [0.08, LIFT + 0.44],
      ],
      12,
    );
    boltRing(d, fx, LIFT + 0.066, fz, 0.275, 6, 0.022, 0.3);
    fine(d, () => {
      // Struts go to and fro between both beams.
      for (let k = 0; k < 13; k++) {
        const t = 0.17 + k * 0.055;
        const [a, b] = k % 2 ? [0, 0.36] : [0.36, 0];
        wood(d, (k * 0.31) % 1);
        plank(d, at(sign, t, a), at(sign, t + 0.055, b), 0.045, 0.022, [c, 0, s], {
          bevel: 0,
        });
        brass(d);
        const end = at(sign, t, 0.36);
        bolt(d, [end[0] + c * 0.07, end[1], end[2] + s * 0.07], [c, 0, s], 0.024);
      }
      // Rings of brass hold the layers of the beam together.
      for (const t of [0.24, 0.66]) {
        const [a, b] = [at(sign, t - 0.008, 0), at(sign, t + 0.008, 0)];
        d.tube([a, a, b, b], (u) => (u === 0 || u === 1 ? 0.1 : 0.162 - 0.07 * t), 9);
      }
    });
    for (const t of [0.62, 0.76, 0.88]) {
      const [px, py, pz] = at(sign, t, 0.36);
      grow(d, rng, 'trailing', px, py + 0.06, pz, 0.3, 0.75 + t * 0.4);
    }
  }
  if (d.lod > 0) return;
  // Clasp where the beams meet, and a lantern on a chain
  const [ax, ay, az] = at(1, 1, 0);
  brass(d);
  lathe(
    d,
    ax,
    az,
    [
      [0.03, ay - 0.24],
      [0.13, ay - 0.18],
      [0.17, ay - 0.05],
      [0.15, ay + 0.06],
      [0.06, ay + 0.14],
      [0.05, ay + 0.24],
      [0.015, ay + 0.42],
      [0, ay + 0.44],
    ],
    12,
    { plain: true },
  );
  rod(d, [ax, ay - 0.2, az], [ax, ay - 0.56, az], 0.009, 5);
  glow(d);
  lathe(
    d,
    ax,
    az,
    [
      [0, ay - 0.945],
      [0.095, ay - 0.86],
      [0.11, ay - 0.76],
      [0.07, ay - 0.64],
    ],
    10,
    { plain: true },
  );
  brass(d);
  fine(d, () => {
    lathe(
      d,
      ax,
      az,
      [
        [0.06, ay - 0.65],
        [0.15, ay - 0.655],
        [0.13, ay - 0.63],
        [0.05, ay - 0.57],
        [0, ay - 0.55],
      ],
      12,
      { plain: true },
    );
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      const wire = (
        [
          [0.125, 0.64],
          [0.135, 0.76],
          [0.11, 0.88],
          [0.02, 0.98],
        ] as const
      ).map(([r, y]): Vec3 => [ax + Math.cos(a) * r, ay - y, az + Math.sin(a) * r]);
      d.tube(wire, 0.007, 3);
    }
  });
}
