import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { grow } from '../street/green.ts';
import { brass, coolLine, glow, shell, wood } from '../street/kinds.ts';
import { fine, plank } from '../street/craft.ts';
import { ball, disc, face, hoop, lathe, shut, TAU } from '../street/shapes.ts';
import {
  band,
  bed,
  bedShape,
  drawPetal,
  DUSK,
  lay,
  LIFT,
  PALE,
  ribbon,
  SAND,
  SEA,
  terrace,
  type Reach,
  type Site,
} from './common.ts';
import { roundBench, stand, trestle } from './details.ts';
import { Basins } from '../../gameplay/puzzles.ts';
import {
  BASINS,
  DUCT_ENDS,
  DUCTS,
  hubRoutes,
  SLUICES,
  SPRING,
  VALVES,
  waterRoutes,
} from './routes.ts';

/** Two wheels lift the water from the sluices into the aqueducts. */
export const WHEEL = 2.1;
export const WHEELS = ([0, 1] as const).map((i) => {
  const [a, b] = DUCT_ENDS[i];
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  // The wheel stands beside the first trough.
  const side = i === 0 ? 0.95 : -0.95;
  return {
    x: a[0] + Math.cos(angle) * 1.5 - Math.sin(angle) * side,
    z: a[1] + Math.sin(angle) * 1.5 + Math.cos(angle) * side,
    y: LIFT + WHEEL + 0.35,
    angle,
  };
});

const DARK = [0.1, 0.24, 0.27] as const;
/** Arches of an aqueduct. An odd number keeps the middle free, where the valves stand. */
const SPANS = 3;

/** Glass column that shows how much water a basin holds: its foot, one part, and its radius. */
export const COLUMN = { foot: LIFT + 0.72, part: 0.46, radius: 0.6 } as const;

/** Brass would look the same in daylight. */
const coral = (d: Draft): void => void d.use('emissive', [1, 0.26, 0.2], 0, 0.8);

/** One brass ring for each part of water, and a bright one for the amount that is wanted. */
function gauge(d: Draft, x: number, z: number, k: number): void {
  const { foot, part, radius } = COLUMN;
  const size = Basins.SIZES[k]!;
  const goal = Basins.GOAL[k]!;
  const top = foot + size * part;
  const n = d.by(24, 9, 6, 4);
  shell(d);
  lathe(
    d,
    x,
    z,
    [
      [0.97, LIFT - 0.01],
      [0.92, LIFT + 0.46],
      [0.76, LIFT + 0.6],
      [radius + 0.1, foot - 0.02],
      [radius + 0.02, foot],
    ],
    n,
    { sharp: true },
  );
  // Crown like an opening bud
  for (let i = 0; i < d.by(6, 4, 0, 0); i++)
    drawPetal(
      d,
      {
        x,
        z,
        angle: (i / d.by(6, 4, 1, 1)) * TAU,
        spine: (t) => [radius + 0.03 + 0.34 * t ** 1.7, top + 0.52 * t],
        width: 0.5,
        cup: 0.12,
      },
      d.by(3, 1, 1, 1),
      d.by(3, 2, 1, 1),
      () => d.use('ceramic', [0.5, 0.9, 0.86], 0.05, 0.3),
      () => shell(d),
    );
  if (d.lod > 1) return;
  const ring = (level: number, far: number, thick: number): void =>
    void d.tube(
      hoop(x, foot + level * part, z, radius + far, d.by(20, 9, 6, 6)),
      thick,
      d.by(4, 3, 3, 3),
    );
  brass(d);
  ring(0, 0.03, 0.045);
  ring(size, 0.03, 0.045);
  coral(d);
  ring(goal, 0.13, goal ? 0.055 : 0.03);
  if (d.lod > 0) return;
  fine(d, () => {
    brass(d);
    for (let i = 1; i < size; i++) ring(i, 0.03, 0.02);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.6 + (k * TAU) / 3;
      const [px, pz] = [x + Math.cos(a) * (radius + 0.045), z + Math.sin(a) * (radius + 0.045)];
      d.tube(
        [
          [px, foot, pz],
          [px, top, pz],
        ],
        0.022,
        4,
      );
    }
    if (goal === 0) return;
    // Pearls of light on the wanted ring, so that nobody mistakes it for the others.
    coral(d);
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU;
      const far = radius + 0.13;
      ball(d, x + Math.cos(a) * far, foot + goal * part, z + Math.sin(a) * far, 0.085, 7);
    }
  });
}

function aqueduct(d: Draft, i: 0 | 1): void {
  const [a, b] = DUCT_ENDS[i];
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = Math.hypot(dx, dz);
  const c = dx / l;
  const s = dz / l;
  const top = DUCTS[i] + LIFT;
  const put = (along: number, side: number, y: number): Vec3 => [
    a[0] + c * along - s * side,
    y,
    a[1] + s * along + c * side,
  ];
  const n = d.by(36, 12, 4, 2);
  // Trough with a round belly
  const cut: readonly (readonly [number, number])[] =
    d.lod > 1
      ? [
          [0.5, 0],
          [0, -0.6],
          [-0.5, 0],
        ]
      : [
          // Down to the bed of the channel
          [0.37, -0.09],
          [0.4, 0.04],
          [0.52, 0.04],
          [0.54, -0.1],
          [0.4, -0.38],
          [0, -0.52],
          [-0.4, -0.38],
          [-0.54, -0.1],
          [-0.52, 0.04],
          [-0.4, 0.04],
          [-0.37, -0.09],
        ];
  shell(d, 0.3);
  d.grid(cut.length - 1, n, false, (k, j, p) => {
    const [side, y] = cut[k]!;
    p.set(put((l * j) / n, side, top + y));
    p[3] = k * 0.2;
    p[4] = (l * j) / n;
  });
  if (d.lod < 2)
    for (const end of [0, 1])
      face(
        d,
        cut.map(([side, y]) => put(l * end, side, top + y)),
        c * (end * 2 - 1),
        0,
        s * (end * 2 - 1),
      );
  d.use('ceramic', DARK, 0, 0.3);
  ribbon(
    d,
    Array.from({ length: n + 1 }, (_, k) => put((l * k) / n, 0, top - 0.09)),
    0.37,
  );
  // Slender arches with leaves as capitals
  const steps = d.by(12, 6, 3, 2);
  for (let k = 0; k < SPANS; k++) {
    const from = (l * k) / SPANS;
    const to = (l * (k + 1)) / SPANS;
    if (d.lod > 2) continue;
    for (const side of [-0.42, 0.42]) {
      shell(d);
      const arch = Array.from({ length: steps + 1 }, (_, j) => {
        const t = j / steps;
        const high = Math.sin(Math.PI * t) ** 0.55;
        return put(
          from + (to - from) * t,
          side * (1.5 - 0.5 * high),
          LIFT + 1 + (top - LIFT - 1.4) * high,
        );
      });
      const thick = (t: number): number => 0.1 + 0.06 * Math.abs(t * 2 - 1);
      // One sees their ends from below.
      const [points, radius] = d.lod ? [arch, thick] : shut(arch, thick);
      d.tube(points, radius, d.by(6, 4, 3, 3));
    }
  }
  for (let k = 0; k <= SPANS; k++) {
    const [x, , z] = put((l * k) / SPANS, 0, 0);
    if (d.lod > 1) {
      shell(d);
      d.tube(
        [
          [x, 0, z],
          [x, top - 0.4, z],
        ],
        0.24,
        3,
      );
      continue;
    }
    shell(d);
    lathe(
      d,
      x,
      z,
      [
        [0.62, LIFT - 0.02],
        [0.56, LIFT + 0.14],
        [0.3, LIFT + 0.5],
        [0.2, LIFT + 1.3],
        [0.17, top - 1.1],
        [0.34, top - 0.45],
      ],
      d.by(16, 7, 4, 4),
      { plain: true },
    );
    if (d.lod > 0) continue;
    brass(d);
    d.tube(hoop(x, LIFT + 1.3, z, 0.22, 14), 0.04, 4);
  }
  if (d.lod > 0) return;
  coolLine(d);
  for (const side of [-0.55, 0.55])
    d.tube(
      Array.from({ length: 13 }, (_, k) => put((l * k) / 12, side, top - 0.08)),
      0.016,
      3,
    );
}

/** Steps lead down to a basin like to the edge of a pond. */
function around(d: Draft, x: number, z: number, k: number): void {
  const n = d.by(56, 20, 8, 6);
  if (d.lod > 1) {
    lay(d, PALE, 0.3);
    band(
      d,
      [
        [3.9, LIFT],
        [3.14, LIFT + 0.7],
        [2.9, LIFT + 0.7],
      ],
      n,
      0,
      TAU,
      x,
      z,
    );
    d.use('ceramic', DARK, 0, 0.3);
    disc(d, x, LIFT + 0.55, z, 2.95, n);
    gauge(d, x, z, k);
    return;
  }
  lay(d, SAND, 0.3 + k * 0.2);
  band(
    d,
    [
      [3.95, LIFT],
      [3.95, LIFT + 0.13],
      [3.92, LIFT + 0.16],
      [3.56, LIFT + 0.16],
    ],
    n,
    0,
    TAU,
    x,
    z,
  );
  lay(d, PALE, 0.5);
  band(
    d,
    [
      [3.56, LIFT + 0.16],
      [3.56, LIFT + 0.33],
      [3.53, LIFT + 0.36],
      [3.1, LIFT + 0.36],
      [3.1, LIFT + 0.02],
    ],
    n,
    0,
    TAU,
    x,
    z,
  );
  gauge(d, x, z, k);
  // Lotus around the foot of the column
  for (const [count, far, high, wide] of [
    [9, 0.95, 0.16, 0.95],
    [7, 0.55, 0.3, 0.72],
  ] as const) {
    for (let i = 0; i < d.by(count, count, 1, 1); i++)
      drawPetal(
        d,
        {
          x,
          z,
          angle: ((i + far) / count) * TAU,
          spine: (t) => [0.8 + far * t, LIFT + 0.4 + high * t ** 1.6 + 0.1 * t],
          width: wide,
          cup: 0.2,
        },
        d.by(3, 1, 1, 1),
        d.by(4, 2, 1, 1),
        () => d.use('ceramic', [1, 0.86, 0.84], 0.05, 0.3),
        () => d.use('ceramic', [0.98, 0.74, 0.74], 0.05, 0.3),
      );
  }
  if (d.lod > 0) return;
  coolLine(d);
  band(
    d,
    [
      [3.575, LIFT + 0.2],
      [3.575, LIFT + 0.235],
    ],
    n,
    0,
    TAU,
    x,
    z,
  );
}

function mount(d: Draft, { x, z, y, angle }: (typeof WHEELS)[number], i: number): void {
  if (d.lod > 1) return;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const put = (along: number, side: number, h: number): Vec3 => [
    x + c * along - s * side,
    h,
    z + s * along + c * side,
  ];
  wood(d, 0.2 + i * 0.3);
  for (const side of [-0.62, 0.62]) {
    const bar = [put(-0.8, side * 1.08, LIFT + 1.1), put(0.8, side * 1.08, LIFT + 1.1)] as const;
    if (d.lod === 0) {
      const out: Vec3 = [-s * Math.sign(side), 0, c * Math.sign(side)];
      const look = { bevel: 0.016 };
      for (const foot of [-1.15, 1.15])
        plank(
          d,
          put(foot, side * 1.15, LIFT - 0.05),
          put(0, side, y - 0.12),
          0.19,
          0.15,
          out,
          look,
        );
      plank(d, bar[0], bar[1], 0.15, 0.09, out, look);
      continue;
    }
    for (const foot of [-1.15, 1.15])
      d.tube([put(foot, side * 1.15, LIFT - 0.05), put(0, side, y + 0.1)], 0.09, 3);
    d.tube(bar, 0.055, 3);
  }
  if (d.lod === 0) trestle(d, put, angle, LIFT, y);
  brass(d);
  d.tube([put(0, -0.75, y), put(0, 0.75, y)], 0.13, d.by(10, 4, 3, 3));
  // Dark pool below the wheel
  shell(d);
  band(
    d,
    [
      [1.75, LIFT],
      [1.7, LIFT + 0.24],
      [1.5, LIFT + 0.24],
      [1.45, LIFT + 0.08],
    ],
    d.by(32, 12, 4, 4),
    0,
    TAU,
    x,
    z,
  );
  d.use('ceramic', DARK, 0, 0.3);
  disc(d, x, LIFT + 0.12, z, 1.5, d.by(48, 12, 4, 4));
}

/** Distance from a point to the edge of the terrace. */
const shore =
  (reach: Reach, x: number, z: number): Reach =>
  (angle) => {
    let near = 0;
    let far = 40;
    for (let i = 0; i < 14; i++) {
      const r = (near + far) / 2;
      const px = x + Math.cos(angle) * r;
      const pz = z + Math.sin(angle) * r;
      if (Math.hypot(px, pz) < reach(Math.atan2(pz, px)) - 1.4) near = r;
      else far = r;
    }
    return near;
  };

export const water: Site = {
  draw(stage) {
    const { d, rng, spot } = stage;
    terrace(d, stage.reach, [PALE, SAND, PALE], [11.6, 11.4]);
    if (d.lod < 2) {
      // Rings spread from every basin and cross each other, as after rain.
      for (const [k, [x, z]] of BASINS.entries()) {
        const most = shore(stage.reach, x, z);
        for (let i = 0; i < d.by(6, 3, 0, 0); i++) {
          const r = 4.75 + i * 1.15;
          lay(d, i % 2 ? DUSK : SEA, 0.2 + k * 0.2 + i * 0.05);
          band(
            d,
            [
              [(a) => Math.min(r + 0.2 - i * 0.022, most(a)), LIFT + 0.004 + k * 0.002],
              [(a) => Math.min(r, most(a)), LIFT + 0.004 + k * 0.002],
            ],
            d.by(48, 24, 4, 4),
            0,
            TAU,
            x,
            z,
          );
        }
      }
      for (const { points } of [...waterRoutes, ...hubRoutes]) {
        if (points[0]![1] > 1) continue;
        shell(d, 0.4);
        ribbon(d, points, 0.52, 0.014);
        d.use('ceramic', DARK, 0, 0.3);
        ribbon(d, points, 0.36, 0.023);
      }
      // From bottom to top: stone, ring, channel and water, which the renderer adds.
      for (const [x, z] of [...SLUICES, [0, 0] as const]) {
        shell(d, 0.4);
        disc(d, x, LIFT + 0.0165, z, 1.35, d.by(48, 12, 4, 4));
        d.use('ceramic', DARK, 0, 0.3);
        disc(d, x, LIFT + 0.0262, z, 1.12, d.by(48, 12, 4, 4));
        brass(d);
        band(
          d,
          [
            [1.4, LIFT + 0.0195],
            [1.32, LIFT + 0.0195],
          ],
          d.by(48, 12, 4, 4),
          0,
          TAU,
          x,
          z,
        );
      }
    }
    for (const [k, [x, z]] of BASINS.entries()) around(d, x, z, k);
    aqueduct(d, 0);
    aqueduct(d, 1);
    if (d.lod < 2) {
      const n = d.by(36, 14, 4, 4);
      shell(d, 0.3);
      lathe(
        d,
        SPRING[0],
        SPRING[1],
        [
          [1.25, LIFT],
          [1.2, LIFT + 0.34],
          [1.12, LIFT + 0.4],
          [0.98, LIFT + 0.4],
          [0.92, LIFT + 0.3],
        ],
        n,
        { sharp: true },
      );
      d.use('ceramic', DARK, 0, 0.3);
      disc(d, SPRING[0], LIFT + 0.3, SPRING[1], 0.95, n);
      for (let k = 0; k < 7; k++)
        drawPetal(
          d,
          {
            x: SPRING[0],
            z: SPRING[1],
            angle: 0.86 + Math.PI + ((k + 0.5) / 7 - 0.5) * 4.4 + Math.PI,
            spine: (t) => [1.05 + 0.75 * t, LIFT + 0.1 + 2.1 * t - 0.5 * t * t],
            width: 1,
            cup: 0.16,
          },
          d.by(3, 2, 1, 1),
          d.by(6, 3, 1, 1),
          () => d.use('ceramic', [0.5, 0.9, 0.86], 0.05, 0.3),
          () => shell(d),
        );
    }
    for (const [i, item] of WHEELS.entries()) mount(d, item, i);
    for (const [r0, r1, from, to] of BEDS) bed(stage, r0, r1, from, to, 'willow', 0.62);
    if (d.lod > 1) return;
    for (const [k, [a, r]] of SEATS.entries()) roundBench(d, r, a, 1.35, LIFT, 0, k * 0.3);
    for (const [i, [x, z]] of VALVES.entries())
      stand(spot(x, z, Math.atan2(z, x), LIFT + 0.03), 'water', 0.25 + i * 0.18);
    if (d.lod > 0) return;
    for (const [x, z] of BASINS)
      for (let k = 0; k < 5; k++) {
        const a = k * 1.31 + x;
        grow(d, rng, 'lily', x + Math.cos(a) * 2.25, LIFT + 0.4, z + Math.sin(a) * 2.25, 0.34);
      }
    glow(d);
    for (const [r0, , from] of BEDS)
      ball(
        d,
        Math.cos(from - 0.04) * (r0 + 0.5),
        LIFT + 0.14,
        Math.sin(from - 0.04) * (r0 + 0.5),
        0.12,
        8,
      );
  },
  shape(b) {
    for (const [k, [x, z]] of BASINS.entries()) {
      b.ring(x, z, 3.53, 0.42, 0, TAU, 16, 0, LIFT + 0.16, true);
      b.ring(x, z, 3.33, 0.23, 0, TAU, 16, 0, LIFT + 0.36, true);
      b.ring(x, z, 2.98, 0.14, 0, TAU, 16, 0, LIFT + 0.74, true);
      for (let j = 0; j < 4; j++) b.add(x, z, 2.7, 1.1, 0, LIFT + 0.4, true, (j * Math.PI) / 4);
      b.add(x, z, 0.6, 0.6, 0, COLUMN.foot + Basins.SIZES[k]! * COLUMN.part);
    }
    for (const i of [0, 1] as const) {
      const [a, e] = DUCT_ENDS[i];
      const l = Math.hypot(e[0] - a[0], e[1] - a[1]);
      const angle = Math.atan2(e[1] - a[1], e[0] - a[0]);
      for (let k = 0; k <= SPANS; k++) {
        const x = a[0] + ((e[0] - a[0]) * k) / SPANS;
        const z = a[1] + ((e[1] - a[1]) * k) / SPANS;
        b.add(x, z, 0.24, 0.24, 0, DUCTS[i]);
        // Here the arches begin on both sides.
        b.add(x, z, 0.24, 0.76, LIFT + 0.9, DUCTS[i], false, angle);
      }
      b.add(
        (a[0] + e[0]) / 2,
        (a[1] + e[1]) / 2,
        l / 2,
        0.5,
        DUCTS[i] - 0.15,
        DUCTS[i] + LIFT + 0.04,
        true,
        angle,
      );
    }
    for (let k = 0; k < 4; k++)
      b.add(SPRING[0], SPRING[1], 1.14, 0.47, 0, LIFT + 0.4, false, 0.86 + (k * Math.PI) / 4);
    // Petals around the back of the spring
    b.ring(SPRING[0], SPRING[1], 1.28, 0.16, 0.86 - 2.2, 0.86 + 2.2, 7, 0, LIFT + 1.1);
    b.ring(SPRING[0], SPRING[1], 1.55, 0.14, 0.86 - 2.2, 0.86 + 2.2, 7, LIFT + 1.1, LIFT + 1.7);
    for (const { x, z, angle } of WHEELS) b.add(x, z, 1.5, 0.75, 0, LIFT + 3.4, false, angle);
    for (const [r0, r1, from, to] of BEDS) bedShape(b, r0, r1, from, to);
    for (const [a, r] of SEATS)
      b.add(Math.cos(a) * r, Math.sin(a) * r, 0.24, 1.4, 0, LIFT + 0.46, true, a);
  },
};

const BEDS = [
  [17.4, 19.8, 1.1, 1.55],
  [17.4, 19.8, 1.85, 2.25],
  [17.4, 19.8, 2.6, 3.1],
] as const;
const SEATS = [
  [1.7, 18.4],
  [2.42, 18.4],
  [3.4, 18.2],
] as const;
