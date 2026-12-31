import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { cloth, CORAL, glaze, matt, mix, shade, SUN, turned } from './home-things.ts';
import { sheetOn } from './theatre-flat.ts';
import { block, line } from './theatre-stage.ts';
import { BEECH, RED } from './toys-things.ts';
import { cut, posed, UP } from './workshop-things.ts';

/** The largest toy: a whale that will clap its tail one day. */

const DEEP: Vec3 = [0.05, 0.36, 0.56];
const PALE: Vec3 = [1.05, 1.16, 1.26];

const Y = 1.12;

/** Whale that looks along x and is about 4.4 long, on two trestles. */
export function whale(room: Room, x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 1.62, hz: 0.6, top: 1.75, bottom: 0 },
    more: [
      { x: -1.98, z: 0, hx: 0.36, hz: 0.2, bottom: 0.9, top: 1.7 },
      { x: 1.0, z: -1.02, hx: 0.2, hz: 0.24, top: 0.6 },
    ],
    glow: { x: 0.5, y: 2.45, z: -1.5, power: 2.4 },
    draw(d) {
      const span: Vec2 = [-1.05, 1.62];
      hull(d, span);
      const last = [
        [span[0], Y - 0.02, 0.265],
        [-1.2, Y, 0.22],
      ] as const;
      // Wooden ends, so that one sees that the parts are solid
      const cap = (a: number, y: number, r: number, way: number, tilt = 0): void => {
        d.use('beam', [1.3, 0.96, 0.62], 0.1, 0.7);
        face(
          d,
          Array.from({ length: 18 }, (_, k): Vec3 => [
            a - Math.sin((k / 18) * TAU) * r * tilt,
            y + Math.sin((k / 18) * TAU) * r,
            Math.cos((k / 18) * TAU) * r * 0.95,
          ]),
          way,
          way * tilt,
          0,
        );
      };
      cap(last[0][0], last[0][1], last[0][2], -1);
      const joints: readonly (readonly [a: Vec2, b: Vec2, r0: number, r1: number])[] = [
        [[-1.12, Y], [-1.46, Y + 0.05], 0.235, 0.185],
        [[-1.53, Y + 0.07], [-1.82, Y + 0.17], 0.172, 0.13],
        [[-1.88, Y + 0.2], [-2.12, Y + 0.34], 0.12, 0.08],
      ];
      joints.forEach(([a, b, r0, r1], k) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const u: Vec3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, 0];
        posed(d, [a[0], a[1], 0], [u[1], -u[0], 0], u, (own) => {
          matt(own, shade(BEECH, 0.9 + 0.08 * (k % 2)));
          turned(
            own,
            0,
            0,
            0,
            [
              [0, 0],
              [r0, 0],
              [r0, 0.012],
              [(r0 + r1) / 2 + 0.01, l / 2],
              [r1, l - 0.01],
              [r1, l],
              [0, l],
            ],
            16,
          );
        });
        // Hinge of brass between the parts
        brass(d);
        const before = k === 0 ? [span[0], Y - 0.02] : joints[k - 1]![1];
        const m: Vec2 = [(before[0]! + a[0]) / 2, (before[1]! + a[1]) / 2];
        rod(d, [m[0], m[1], -r0 * 0.8], [m[0], m[1], r0 * 0.8], 0.018, 8);
        for (const s of [-1, 1]) orb(d, m[0], m[1], s * r0 * 0.84, 0.03, { sides: 8, rows: 5 });
      });
      tail(d);
      fins(d);
      look(d);
      strings(d, room);
      trestles(d);
      workplace(d.at(1.0, 0, -1.02, 0.3));
    },
  };
}

const NOSE = 0.8;

/** Point on the hull at an angle, 0 is one side and a quarter is the back, and at a way t. */
function onHull(span: Vec2, angle: number, t: number): Vec3 {
  const mid = [-0.02, 0, 0.01, 0.02, 0.02, -0.04] as const;
  const high = [0.27, 0.42, 0.55, 0.58, 0.5, 0.42] as const;
  const wide = [0.25, 0.42, 0.54, 0.57, 0.52, 0.46] as const;
  const spots = [0, 0.206, 0.468, 0.73, 0.9, 1] as const;
  // Smooth between the places, as a body has no corners
  let k = 0;
  while (k < 4 && t > spots[k + 1]!) k++;
  const pick = (row: readonly number[]): number => {
    const [p1, p2] = [row[k]!, row[k + 1]!];
    const w = spots[k + 1]! - spots[k]!;
    const slope = (i: number): number => {
      const [e, f] = [Math.max(0, i - 1), Math.min(5, i + 1)];
      return ((row[f]! - row[e]!) / (spots[f]! - spots[e]!)) * w;
    };
    const q = (t - spots[k]!) / w;
    return (
      p1 * (2 * q ** 3 - 3 * q ** 2 + 1) +
      slope(k) * (q ** 3 - 2 * q ** 2 + q) +
      p2 * (3 * q ** 2 - 2 * q ** 3) +
      slope(k + 1) * (q ** 3 - q ** 2)
    );
  };
  // The nose is round.
  const nose = Math.sqrt(Math.max(0, 1 - (Math.max(0, t - NOSE) / (1 - NOSE)) ** 2));
  return [
    span[0] + (span[1] - span[0]) * t,
    Y + pick(mid) + Math.sin(angle) * pick(high) * nose,
    Math.cos(angle) * pick(wide) * nose,
  ];
}

/** The hull is made of boards. Its front is painted, and the colour ends where she stopped. */
function hull(d: Draft, span: Vec2): void {
  const boards = 16;
  const rows = 26;
  // The rows get closer to each other where the nose bends.
  const way = (j: number): number =>
    j < 17 ? (j / 17) * NOSE : NOSE + (1 - NOSE) * Math.sin(((j - 17) / 9) * (Math.PI / 2));
  for (let k = 0; k < boards; k++) {
    // The seams lie at the same height on both sides.
    const [from, to] = [(k / boards) * TAU, ((k + 1) / boards) * TAU];
    const up = Math.sin((from + to) / 2);
    const stop = Math.round(19 * (0.4 + 0.045 * Math.sin(k * 2.3) + 0.04 * up));
    const belly = up < -0.3;
    const strip = (a: number, b: number, tint: Vec3): void => {
      matt(d, tint);
      d.grid(2, b - a, false, (i, j, p) => {
        // The outside is where i runs against the angle.
        const w = to + ((from - to) * i) / 2;
        p.set([...onHull(span, w, way(a + j)), i * 0.1 + k, j * 0.1]);
      });
    };
    strip(0, stop, shade(BEECH, 0.86 + 0.1 * ((k * 5) % 3)));
    if (belly) strip(stop, rows, k % 2 ? PALE : shade(PALE, 0.8));
    else strip(stop, rows, mix(DEEP, [0.09, 0.5, 0.7], 0.3 * up + 0.4 * (k % 2)));
  }
  // Light spots on its back, like rain on the water
  matt(d, [0.46, 0.72, 0.76]);
  for (let k = 0; k < 26; k++) {
    const t = 0.46 + ((k * 0.618) % 1) * 0.46;
    const angle = Math.PI / 2 + (((k * 0.414) % 1) - 0.5) * 2.3;
    const [o, a, b] = [
      onHull(span, angle, t),
      onHull(span, angle, t + 0.01),
      onHull(span, angle + 0.02, t),
    ];
    const u = unit([a[0] - o[0], a[1] - o[1], a[2] - o[2]]);
    const v = unit([b[0] - o[0], b[1] - o[1], b[2] - o[2]]);
    const n: Vec3 = [
      u[2] * v[1] - u[1] * v[2],
      u[0] * v[2] - u[2] * v[0],
      u[1] * v[0] - u[0] * v[1],
    ];
    const r = 0.022 + 0.026 * ((k * 0.27) % 1);
    face(
      d,
      Array.from({ length: 10 }, (_, i): Vec3 => {
        const [c, s] = [Math.cos((i / 10) * TAU) * r * 1.3, Math.sin((i / 10) * TAU) * r];
        return [0, 1, 2].map(
          (x) => o[x]! + u[x]! * c + v[x]! * s + n[x]! * 0.006,
        ) as unknown as Vec3;
      }),
      ...n,
    );
  }
}

const unit = ([a, b, c]: Vec3): Vec3 => {
  const l = Math.hypot(a, b, c) || 1;
  return [a / l, b / l, c / l];
};

function tail(d: Draft): void {
  // The fluke stands up, as if the whale was about to go down.
  const lift = 0.95;
  posed(d, [-2.13, Y + 0.35, 0], [-Math.cos(lift), Math.sin(lift), 0], [0, 0, 1], (own) => {
    const half: Vec2[] = [
      [-0.02, 0.05],
      [0.1, 0.1],
      [0.14, 0.34],
      [0.32, 0.62],
      [0.42, 0.68],
      [0.44, 0.52],
      [0.38, 0.26],
      [0.24, 0.0],
    ];
    const outline: Vec2[] = [
      ...half,
      ...half
        .slice(0, -1)
        .toReversed()
        .map(([a, b]): Vec2 => [a, -b]),
    ];
    matt(own, [1.0, 0.76, 0.5]);
    cut(own, { o: [0, 0, -0.03], right: [1, 0, 0], up: UP }, outline.toReversed(), 0.055, {
      back: true,
      bevel: 0.012,
    });
    // Pencil lines of how it will be painted
    matt(own, [0.24, 0.3, 0.4]);
    for (const s of [-1, 1])
      for (const side of [0.0265, -0.0325])
        own.tube(
          curve(
            [
              [0.12, 0.08 * s, side],
              [0.24, 0.3 * s, side],
              [0.37, 0.54 * s, side],
            ],
            6,
          ),
          0.004,
          3,
        );
  });
  brass(d);
  orb(d, -2.13, Y + 0.35, 0, 0.07, { sides: 10, rows: 6 });
}

function fins(d: Draft): void {
  for (const s of [-1, 1]) {
    const o: Vec3 = [0.72, Y - 0.24, s * 0.52];
    posed(d, o, [-0.8, -0.42, s * 0.42], [0.42 * 0.9, -0.05, s * 0.9], (own) => {
      const outline: Vec2[] = [
        [-0.12, 0],
        [0.12, 0],
        [0.4, 0.16],
        [0.72, 0.42],
        [0.78, 0.54],
        [0.66, 0.56],
        [0.34, 0.42],
        [0.02, 0.24],
      ];
      matt(own, s < 0 ? [0.12, 0.46, 0.56] : BEECH);
      cut(own, { o: [0, 0, -0.02], right: [1, 0, 0], up: UP }, outline, 0.045, {
        back: true,
        bevel: 0.01,
      });
    });
    brass(d);
    orb(d, o[0], o[1], o[2] + s * 0.03, 0.045, { sides: 10, rows: 6 });
  }
}

function look(d: Draft): void {
  for (const s of [-1, 1]) {
    matt(d, [0.98, 0.97, 0.92]);
    orb(d, 1.17, Y + 0.12, s * 0.468, 0.075, { sides: 12, rows: 7 });
    matt(d, [0.32, 0.18, 0.08]);
    orb(d, 1.185, Y + 0.12, s * 0.513, 0.046, { sides: 10, rows: 6 });
    d.use('ceramic', [0.02, 0.02, 0.025], 0, 0.3);
    orb(d, 1.19, Y + 0.12, s * 0.534, 0.03, { sides: 9, rows: 5 });
    matt(d, [1, 1, 1]);
    orb(d, 1.2, Y + 0.142, s * 0.553, 0.01, { sides: 5, rows: 3 });
    matt(d, DEEP);
    d.tube(
      curve(
        [
          [1.09, Y + 0.2, s * 0.525],
          [1.17, Y + 0.235, s * 0.505],
          [1.25, Y + 0.205, s * 0.475],
        ],
        6,
      ),
      (t) => 0.006 + 0.014 * Math.sin(t * Math.PI),
      5,
    );
    // A mouth that knows a joke
    matt(d, [0.04, 0.12, 0.2]);
    const smile = [-0.3, -0.33, -0.36, -0.34, -0.26, -0.1, 0.06];
    d.tube(
      smile.map((a, k): Vec3 => {
        const t = [0.997, 0.975, 0.93, 0.88, 0.825, 0.775, 0.745][k]!;
        const q = onHull([-1.05, 1.62], s > 0 ? a : Math.PI - a, t);
        return [q[0] + (k < 3 ? 0.004 : 0), q[1], q[2] + s * 0.004];
      }),
      0.012,
      5,
    );
  }
  // Water from its back: wire with beads of glass
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    const way = curve(
      [
        [0.62, Y + 0.56, 0],
        [0.62 + Math.cos(a) * 0.07, Y + 0.92, Math.sin(a) * 0.07],
        [0.62 + Math.cos(a) * 0.24, Y + 1.0, Math.sin(a) * 0.24],
        [0.62 + Math.cos(a) * 0.33, Y + 0.78, Math.sin(a) * 0.33],
      ],
      9,
    );
    brass(d);
    d.tube(way, 0.004, 3);
    way.slice(3).forEach((p, i) => {
      if ((i + k) % 2) return;
      glaze(d, i % 4 === 0 ? [0.66, 0.88, 0.92] : [0.2, 0.6, 0.72]);
      orb(d, ...p, 0.022, { sides: 6, rows: 4, tall: 1.25 });
    });
  }
}

/** Strings run from the tail over two blocks to the handle that Frieda pulls. It nods, at least. */
function strings(d: Draft, room: Room): void {
  const top = room.height - 0.24;
  const tip = Math.cos(0.95) * 0.42;
  for (const s of [-1, 1]) {
    const end: Vec3 = [-2.13 - tip, Y + 0.35 + Math.sin(0.95) * 0.42, s * 0.6];
    matt(d, RED);
    line(d, end, [-2.0, top - 0.1, s * 0.3], 0, 0.007);
    line(d, [-1.9, top - 0.1, s * 0.3], [-1.35, 1.3, s * 0.42 - 0.1], 0, 0.007);
    block(d, [-1.95, top - 0.02, s * 0.3], 0.13);
    wood(d, 0.4);
    rod(d, [-1.95, top, s * 0.3], [-1.95, room.height, s * 0.3], 0.02, 6);
  }
  wood(d, 0.6);
  rod(d, [-1.35, 1.3, -0.6], [-1.35, 1.3, 0.4], 0.02, 8);
}

function trestles(d: Draft): void {
  for (const a of [-0.62, 0.92]) {
    const top = a < 0 ? 0.72 : 0.56;
    wood(d, 0.3);
    slab(d, a, top - 0.08, 0, 0.05, top, 0.52, 0, { bevel: 0.008 });
    for (const s of [-1, 1]) {
      for (const t of [-1, 1])
        d.tube(
          [
            [a + t * 0.02, top - 0.04, s * 0.38],
            [a + t * 0.22, 0, s * 0.5],
          ],
          0.028,
          5,
        );
      rod(d, [a - 0.14, 0.26, s * 0.45], [a + 0.14, 0.26, s * 0.45], 0.014, 5);
      cloth(d, CORAL, true);
      orb(d, a, top + 0.04, s * 0.3, 0.085, { sides: 10, rows: 6, tall: 0.75 });
    }
  }
}

/** A box with paint and brushes at the place where the colour ends. */
function workplace(d: Draft): void {
  matt(d, [0.76, 0.58, 0.36]);
  slab(d, 0, 0, 0, 0.18, 0.42, 0.22, 0, { bevel: 0.008 });
  for (const [a, b, r, tint] of [
    [-0.05, 0.1, 0.07, [0.12, 0.46, 0.56]],
    [0.06, -0.06, 0.06, PALE],
  ] as const) {
    d.use('ceramic', [0.7, 0.72, 0.72], 0.2, 0.3);
    turned(
      d,
      a,
      0.42,
      b,
      [
        [r * 0.94, 0],
        [r, 0.12],
        [r * 0.93, 0.12],
      ],
      14,
    );
    matt(d, tint);
    turned(
      d,
      a,
      0.42,
      b,
      [
        [r * 0.93, 0.108],
        [0, 0.108],
      ],
      14,
    );
  }
  wood(d, 0.5);
  rod(d, [-0.05, 0.5, 0.1], [0.05, 0.66, 0.14], 0.008, 5);
}

/** How it is meant to work, in white on blue. The arrow at the tail has been drawn many times. */
export function whalePlan(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      const p = sheetOn(d, 0.01, 0, 0, 1, { step: 0.001 });
      const chalk: Vec3 = [0.92, 0.95, 0.96];
      p.area(
        [0.72, 0.54, 0.34],
        [
          [-0.78, -0.52],
          [0.78, -0.52],
          [0.78, 0.52],
          [-0.78, 0.52],
        ],
      );
      p.area(
        [0.1, 0.27, 0.5],
        [
          [-0.74, -0.48],
          [0.74, -0.48],
          [0.74, 0.48],
          [-0.74, 0.48],
        ],
      );
      for (let k = -3; k <= 3; k++)
        p.line(
          [0.17, 0.35, 0.58],
          [
            [k * 0.2, -0.47],
            [k * 0.2, 0.47],
          ],
          0.0015,
        );
      for (let k = -2; k <= 2; k++)
        p.line(
          [0.17, 0.35, 0.58],
          [
            [-0.73, k * 0.18],
            [0.73, k * 0.18],
          ],
          0.0015,
        );
      const back: Vec2[] = [
        [-0.62, 0.0],
        [-0.56, 0.14],
        [-0.4, 0.22],
        [-0.16, 0.21],
        [0.08, 0.13],
        [0.26, 0.05],
        [0.4, 0.08],
        [0.5, 0.16],
      ];
      const low: Vec2[] = [
        [-0.62, 0.0],
        [-0.52, -0.1],
        [-0.34, -0.15],
        [-0.1, -0.12],
        [0.12, -0.04],
        [0.28, -0.01],
        [0.42, 0.03],
        [0.5, 0.16],
      ];
      p.line(chalk, back, 0.005);
      p.line(chalk, low, 0.005);
      p.line(
        chalk,
        [
          [0.5, 0.16],
          [0.46, 0.28],
          [0.56, 0.22],
          [0.66, 0.27],
          [0.5, 0.16],
        ],
        0.005,
      );
      for (const [a, k] of [
        [0.2, 0.06],
        [0.3, 0.04],
        [0.4, 0.045],
      ] as const)
        p.line(
          chalk,
          [
            [a, 0.07 - k],
            [a, 0.07 + k],
          ],
          0.003,
        );
      p.oval(chalk, -0.48, 0.07, 0.02, 0.02, 0, 10);
      p.line(
        chalk,
        [
          [-0.6, -0.04],
          [-0.5, -0.03],
          [-0.42, 0.0],
        ],
        0.004,
      );
      p.line(
        chalk,
        [
          [-0.3, -0.06],
          [-0.2, -0.22],
          [-0.12, -0.2],
          [-0.18, -0.07],
        ],
        0.004,
      );
      // Strings, blocks, and the two ways of the tail
      p.line(
        SUN,
        [
          [0.6, 0.25],
          [0.52, 0.42],
          [0.16, 0.42],
          [0.1, 0.14],
        ],
        0.004,
      );
      for (const u of [0.52, 0.16]) p.oval(SUN, u, 0.42, 0.018, 0.018, 0, 10);
      p.line(
        CORAL,
        [
          [0.68, 0.16],
          [0.7, 0.04],
          [0.64, -0.08],
        ],
        0.006,
      );
      p.area(CORAL, [
        [0.6, -0.06],
        [0.68, -0.07],
        [0.62, -0.14],
      ]);
      p.line(
        CORAL,
        [
          [0.66, 0.3],
          [0.62, 0.38],
          [0.56, 0.42],
        ],
        0.006,
      );
      for (const [u, v, n] of [
        [-0.66, -0.3, 11],
        [-0.66, -0.36, 14],
        [-0.66, -0.42, 8],
        [0.2, -0.3, 12],
        [0.2, -0.36, 9],
      ] as const)
        p.line(
          chalk,
          Array.from({ length: n }, (_, k): Vec2 => [u + k * 0.022, v + (k % 2) * 0.016]),
          0.0025,
        );
      // A cup has stood here.
      p.oval([0.2, 0.32, 0.46], 0.56, -0.3, 0.07, 0.07, 0, 20);
      p.oval([0.1, 0.27, 0.5], 0.56, -0.3, 0.062, 0.062, 0, 20);
    },
  };
}
