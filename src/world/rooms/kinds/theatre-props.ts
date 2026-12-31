import type { Random } from '../../random.ts';
import { iron, orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { flap, loft } from './study-animals.ts';
import { bow2, crescent, paintPoster, sheetOn, starOf, type Poster } from './theatre-flat.ts';
import { CREAM, GOLD, INK, LEAF, painted, times, type Puppet } from './theatre-heads.ts';
import { strung, type Hung } from './theatre-puppets.ts';
import { posed } from './workshop-things.ts';

/** What hangs on the walls of a puppet theatre and lies in its chests. */

/** Rail on a wall with puppets that wait for their evening. `high` is the height of the rail. */
export function rail(
  x: number,
  z: number,
  turn: number,
  half: number,
  high: number,
  who: readonly (Omit<Hung, 'cross'> & { cross?: number; puppet: Puppet })[],
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.2, hz: half, top: high, bottom: Math.max(0.5, high - 0.95) },
    draw(outer) {
      const d = outer.at(-0.2, 0, 0, 0);
      wood(d, 0.3);
      slab(d, 0.012, high - 0.05, 0, 0.012, high + 0.05, half, 0, { bevel: 0.004 });
      who.forEach((own, k) => {
        const b = half - ((k + 0.5) / who.length) * half * 2;
        const cross = own.cross ?? 0.78;
        // The peg goes through a loop of leather below the cross.
        wood(d, 0.6);
        rod(d, [0.02, high - 0.01, b], [0.2, high + 0.012, b], 0.011, 6);
        strung(d, [0.15, high - cross - 0.018, b], { ...own, cross });
      });
    },
  };
}

/** Posters of the plays, side by side on a wall. */
export function posters(
  x: number,
  y: number,
  z: number,
  turn: number,
  what: readonly Poster[],
  gap = 0.72,
  size = 1,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      what.forEach((own, k) => {
        const b = ((what.length - 1) / 2 - k) * gap;
        paintPoster(sheetOn(d, 0.006, 0, b, size, { step: 0.0009 }), own);
        brass(d);
        for (const [u, v] of [
          [-0.285, 0.405],
          [0.285, 0.405],
        ] as const)
          orb(d, 0.014, v * size, b - u * size, 0.009, { sides: 6, rows: 3 });
      });
    },
  };
}

interface Beast {
  tint: Vec3;
  belly: Vec3;
  wing: Vec3;
  r: number;
  /** Has nothing in its throat while its lamp is being mended. */
  lamp: boolean;
}

/**
 * Dragon of hoops and cloth along a line from its tail to its neck. The line lies in the plane of x
 * and y, and the head looks along its end.
 */
export function dragon(
  d: Draft,
  path: readonly Vec3[],
  { tint, belly, wing, r, lamp }: Beast,
): void {
  const body = curve(path, 44);
  const n = body.length - 1;
  const width = (t: number): number =>
    r *
    (0.16 + 0.92 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) ** 1.2) *
    (t > 0.8 ? 1 - (t - 0.8) * 1.5 : 1);
  // Cloth that sinks in a little between the hoops
  d.use('fabric', [1, 1, 1], 0.1, 0.05);
  const sides = 12;
  const frame = (j: number): { o: Vec3; up: Vec3 } => {
    const [a, b] = [body[Math.max(0, j - 1)]!, body[Math.min(n, j + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return { o: body[j]!, up: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, 0] };
  };
  d.grid(
    sides,
    n,
    true,
    (i, j, p) => {
      const { o, up } = frame(j);
      const a = ((i % sides) / sides) * TAU;
      const w = width(j / n) * (j % 3 === 0 ? 1.06 : 0.97);
      p.set([
        o[0] + up[0] * Math.cos(a) * w,
        o[1] + up[1] * Math.cos(a) * w,
        o[2] + Math.sin(a) * w,
        i * 0.05,
        j * 0.06,
      ]);
    },
    (i, j) => {
      const a = ((i % sides) / sides) * TAU;
      if (Math.cos(a) < -0.45) return j % 3 === 0 ? times(belly, 0.75) : belly;
      return j % 3 === 0 ? times(tint, 0.6) : Math.floor(j / 3) % 2 ? tint : times(tint, 1.25);
    },
  );
  // Teeth of felt along its back
  painted(d, wing);
  for (let j = 3; j < n - 1; j += 2) {
    const [a, b] = [frame(j - 1), frame(j + 1)];
    const [w0, w1] = [width((j - 1) / n) * 0.96, width((j + 1) / n) * 0.96];
    const m = frame(j);
    const tall = width(j / n) * 1.75;
    flap(
      d,
      [a.o[0] + a.up[0] * w0, a.o[1] + a.up[1] * w0, a.o[2]],
      [b.o[0] + b.up[0] * w1, b.o[1] + b.up[1] * w1, b.o[2]],
      [
        m.o[0] + m.up[0] * tall - (b.o[0] - a.o[0]) * 0.4,
        m.o[1] + m.up[1] * tall - (b.o[1] - a.o[1]) * 0.4,
        m.o[2],
      ],
    );
  }
  // Wings between ribs of cane
  const root = frame(Math.round(n * 0.62));
  const s = r * 5.2;
  for (const side of [-1, 1]) {
    const o: Vec3 = [root.o[0], root.o[1] + r * 0.7, root.o[2] + side * r * 0.6];
    const tips: Vec3[] = [
      [o[0] + s * 0.42, o[1] + s * 0.46, o[2] + side * s * 0.62],
      [o[0] + s * 0.05, o[1] + s * 0.36, o[2] + side * s * 0.92],
      [o[0] - s * 0.38, o[1] + s * 0.2, o[2] + side * s * 0.8],
      [o[0] - s * 0.55, o[1] + s * 0.02, o[2] + side * s * 0.34],
    ];
    d.use('fabric', wing, 0.1, 0.05);
    for (let k = 0; k < 3; k++) {
      const [a, b] = [tips[k]!, tips[k + 1]!];
      const m: Vec3 = [
        (a[0] + b[0]) / 2 + (o[0] - (a[0] + b[0]) / 2) * 0.2,
        (a[1] + b[1]) / 2 + (o[1] - (a[1] + b[1]) / 2) * 0.2,
        (a[2] + b[2]) / 2 + (o[2] - (a[2] + b[2]) / 2) * 0.2,
      ];
      flap(d, o, a, m);
      flap(d, o, m, b);
    }
    d.use('beam', [1, 0.8, 0.55], 0.1, 0.4);
    for (const tip of tips) d.tube([o, tip], r * 0.07, 4);
  }
  // Head
  const end = body[n]!;
  const before = body[n - 1]!;
  const l = Math.hypot(end[0] - before[0], end[1] - before[1]) || 1;
  // It holds its head level, whatever its neck does.
  const lean = Math.atan2((end[1] - before[1]) / l, (end[0] - before[0]) / l) * 0.35;
  posed(
    d,
    end,
    [Math.cos(lean), Math.sin(lean), 0],
    [-Math.sin(lean), Math.cos(lean), 0],
    (h) => {
      loft(
        h,
        {
          line: [
            [-0.3, 0.02],
            [0, 0.12],
            [0.32, 0.1],
            [0.72, 0.03],
            [0.92, 0.05],
          ],
          high: [0.2, 0.34, 0.25, 0.13, 0.08],
          wide: [0.22, 0.36, 0.3, 0.2, 0.12],
          sides: 12,
          rows: 12,
        },
        (up) => (up < -0.5 ? times(tint, 0.7) : times(tint, 1.15)),
      );
      // Lower jaw, which hangs open
      loft(
        h,
        {
          line: [
            [0.0, -0.14],
            [0.35, -0.27],
            [0.76, -0.33],
          ],
          high: [0.09, 0.07, 0.04],
          wide: [0.25, 0.2, 0.1],
          sides: 10,
          rows: 8,
        },
        (up) => (up > 0.2 ? [0.62, 0.12, 0.12] : belly),
      );
      painted(h, CREAM);
      for (const side of [-1, 1])
        for (let k = 0; k < 4; k++) {
          const x = 0.42 + k * 0.12;
          const b = side * (0.24 - k * 0.035);
          flap(h, [x - 0.035, -0.06, b], [x + 0.035, -0.06, b], [x, -0.16, b * 0.98]);
        }
      if (lamp) {
        h.use('emissive', [1, 0.6, 0.22], 0, 1);
        orb(h, 0.3, -0.14, 0, 0.09, { sides: 8, rows: 6 });
      } else {
        // Two loose wires
        for (const [b, wire] of [
          [0.06, [0.72, 0.16, 0.1]],
          [-0.05, [0.12, 0.3, 0.6]],
        ] as const) {
          painted(h, wire);
          h.tube(
            curve(
              [
                [0.2, -0.12, b],
                [0.6, -0.16, b * 1.6],
                [0.92, -0.26, b * 3],
                [1.0, -0.42, b * 2],
              ],
              6,
            ),
            0.013,
            4,
          );
        }
      }
      for (const side of [-1, 1]) {
        painted(h, [0.98, 0.84, 0.3]);
        orb(h, 0.2, 0.33, side * 0.2, 0.1, { sides: 9, rows: 6 });
        painted(h, INK);
        orb(h, 0.27, 0.34, side * 0.225, 0.05, { sides: 7, rows: 4, tall: 1.4 });
        painted(h, times(tint, 0.6));
        h.tube(
          [
            [0.32, 0.42, side * 0.14],
            [0.2, 0.46, side * 0.2],
            [0.08, 0.42, side * 0.26],
          ],
          0.03,
          5,
        );
        orb(h, 0.9, 0.12, side * 0.07, 0.045, { sides: 7, rows: 4 });
        painted(h, GOLD);
        h.tube(
          curve(
            [
              [-0.05, 0.4, side * 0.16],
              [-0.25, 0.62, side * 0.24],
              [-0.52, 0.68, side * 0.22],
            ],
            6,
          ),
          (t) => 0.055 * (1 - t) + 0.008,
          6,
        );
        painted(h, wing);
        flap(h, [-0.1, 0.12, side * 0.32], [-0.12, -0.12, side * 0.3], [-0.42, 0.1, side * 0.56]);
        flap(h, [-0.06, 0.28, side * 0.3], [-0.1, 0.1, side * 0.32], [-0.4, 0.4, side * 0.52]);
      }
    },
    r * 1.55,
  );
}

/** Hoop crown that belongs to nobody at the moment. */
export function crown(d: Draft, [x, y, z]: Vec3, r: number, lean = 0): void {
  posed(
    d,
    [x, y, z],
    [Math.cos(lean), Math.sin(lean), 0],
    [-Math.sin(lean), Math.cos(lean), 0],
    (own) => {
      own.use('brass', [1.1, 0.9, 0.5], 0.05, 0.3);
      for (const way of [1, -1])
        own.grid(14, 1, true, (i, j, p) => {
          const a = ((-(i % 14) * way) / 14) * TAU;
          const q = 0.9 + j * 0.12;
          p.set([Math.cos(a) * q, j * (i % 2 ? 0.95 : 0.45), Math.sin(a) * q, 0.5, 0.5]);
        });
      own.use('ceramic', [0.72, 0.08, 0.1], 0, 0.3);
      for (let k = 0; k < 7; k++) {
        const a = -((k * 2 + 1) / 14) * TAU;
        orb(own, Math.cos(a) * 1.03, 0.98, Math.sin(a) * 1.03, 0.11, { sides: 6, rows: 4 });
      }
    },
    r,
  );
}

/** Chest of props with its lid open. A crown, a sword, a fish and a mask stick out of it. */
export function propChest(x: number, z: number, turn: number, tint: Vec3): Piece {
  const [hx, hz, tall] = [0.3, 0.52, 0.42];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top: 0.6 },
    draw(d, rng) {
      const skin = (): void => skinOf(d, tint);
      skin();
      const t = 0.02;
      slab(d, hx - t, 0.03, 0, t, tall, hz, 0, { bevel: 0.006 });
      slab(d, -hx + t, 0.03, 0, t, tall, hz, 0, { bevel: 0.006 });
      for (const s of [-1, 1])
        slab(d, 0, 0.03, s * (hz - t), hx - 0.01, tall, t, 0, { bevel: 0.006 });
      // The lid leans against the wall, and its lining is full of stars.
      const lid = [Math.cos(1.95), Math.sin(1.95)] as const;
      posed(d, [-hx + 0.02, tall, 0], [lid[0], lid[1], 0], [-lid[1], lid[0], 0], (own) => {
        skinOf(own, tint);
        slab(own, 0.28, 0.0, 0, 0.28, 0.05, hz, 0, { bevel: 0.008 });
        own.use('fabric', [0.1, 0.16, 0.4], 0.1, 0.05);
        own.quad(
          [0.03, -0.002, -hz + 0.03],
          [0.53, -0.002, -hz + 0.03],
          [0.53, -0.002, hz - 0.03],
          [0.03, -0.002, hz - 0.03],
        );
      });
      d.use('brass', [1, 0.86, 0.55], 0.2, 0.3);
      for (const b of [-0.36, 0.36])
        slab(d, hx + 0.003, 0.02, b, 0.006, tall + 0.004, 0.025, 0, { bevel: 0 });
      slab(d, hx + 0.004, tall - 0.12, 0, 0.01, tall, 0.045, 0, { bevel: 0.004 });
      // Cloth on top hides how full it is.
      const cloths: readonly Vec3[] = [
        [0.72, 0.24, 0.14],
        [0.9, 0.7, 0.24],
        [0.2, 0.42, 0.44],
        [0.52, 0.3, 0.5],
      ];
      for (let k = 0; k < 7; k++) {
        d.use('fabric', cloths[k % 4]!, 0.1, k % 2 ? 0.1 : 0.05);
        orb(d, rng.range(-0.12, 0.12), tall - 0.05, -0.38 + k * 0.127, 0.14, {
          tall: 0.6,
          sides: 9,
          rows: 5,
          shape: (q) => 0.9 + 0.15 * Math.sin(q * 9 + k),
        });
      }
      d.use('fabric', cloths[1]!, 0.1, 0.1);
      d.grid(4, 6, false, (i, j, p) => {
        const q = j / 6;
        p.set([
          hx + 0.012 + 0.012 * Math.sin(i * 2 + j),
          tall + 0.03 - q * 0.26,
          0.34 - i * 0.055,
          i * 0.05,
          q * 0.3,
        ]);
      });
      crown(d, [0.04, tall + 0.06, 0.22], 0.085, 0.3);
      // Sword of wood
      d.use('plaster', [0.76, 0.78, 0.78], 0.1, 0.4);
      d.tube(
        [
          [-0.02, tall, -0.18],
          [0.03, tall + 0.44, -0.3],
        ],
        (q) => 0.022 - 0.01 * q,
        4,
      );
      painted(d, GOLD);
      // Feather, ball and a mask of the wind
      d.use('fabric', [0.9, 0.88, 0.8], 0.1, 0.05);
      d.tube(
        curve(
          [
            [0.1, tall, 0.4],
            [0.12, tall + 0.25, 0.44],
            [0.02, tall + 0.36, 0.5],
          ],
          7,
        ),
        (q) => 0.03 * Math.sin(q * 2.6) + 0.003,
        5,
      );
      d.use('ceramic', [0.78, 0.2, 0.12], 0.1, 0.3);
      orb(d, 0.17, tall + 0.06, -0.02, 0.075, { sides: 10, rows: 7 });
      const p = sheetOn(d, 0.12, tall + 0.14, -0.38, 0.17, { step: 0.003 });
      p.oval([0.94, 0.88, 0.74], 0, 0, 0.6, 0.85);
      for (const s of [-1, 1]) p.oval(INK, s * 0.24, 0.2, 0.15, 0.1, s * 0.3, 10);
      p.oval([0.7, 0.16, 0.12], 0, -0.4, 0.22, 0.12, 0, 12);
    },
  };
}

const skinOf = (d: Draft, tint: Vec3): void => void d.use('beam', tint, 0.3, 0.5);

/** Lantern of paper in the shape of a star or a moon. */
export function paperLight(
  x: number,
  z: number,
  y: number,
  top: number,
  r: number,
  star: boolean,
  tint: Vec3,
): Piece {
  return {
    x,
    z,
    glow: { y: y - r, power: 1.1 },
    draw(d) {
      iron(d);
      d.tube(
        [
          [0, y, 0],
          [0, top - 0.01, 0],
        ],
        0.004,
        4,
      );
      const line = star ? starOf(0, 0, r, 0, 5) : crescent(0, 0, r);
      for (const way of [0, Math.PI]) {
        const own = d.at(0, 0, 0, way + 0.5);
        if (star) {
          own.use('emissive', tint, 0, 0.7);
          // Folded paper: every ray has an edge in its middle.
          line.forEach(([a, b], i) => {
            const [e, f] = line[(i + 1) % line.length]!;
            flap(own, [r * 0.24, y, 0], [0, y + b, -a], [0, y + f, -e]);
          });
        } else sheetOn(own, 0.02, y, 0, 1, { light: true }).area(tint, line);
      }
      if (!star) {
        const p = sheetOn(d.at(0, 0, 0, 0.5), 0.022, y, 0);
        p.line(INK, bow2(-r * 0.74, r * 0.2, r * 0.11, Math.PI + 0.2, TAU - 0.2, 5), r * 0.025);
      }
    },
  };
}

/** Bunch of paper flowers in a tin, as somebody always has to receive one. */
export function bouquet(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  size: number,
): void {
  d.use('ceramic', [0.3, 0.46, 0.5], 0.15, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.04 * size, y],
      [0.05 * size, y + 0.13 * size],
      [0.044 * size, y + 0.13 * size],
      [0.04 * size, y + 0.09 * size],
    ],
    10,
    { plain: true },
  );
  const tints: readonly Vec3[] = [
    [0.92, 0.36, 0.42],
    [0.95, 0.72, 0.2],
    [0.95, 0.93, 0.86],
    [0.56, 0.42, 0.74],
  ];
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    const q = 0.075 * Math.sqrt((k + 0.3) / 8) * size;
    const tip: Vec3 = [
      x + Math.cos(a) * q,
      y + (0.25 + 0.05 * rng.next()) * size,
      z + Math.sin(a) * q,
    ];
    painted(d, LEAF);
    d.tube([[x, y + 0.1 * size, z], tip], 0.003 * size, 3);
    painted(d, tints[k % 4]!);
    orb(d, ...tip, 0.028 * size, {
      tall: 0.7,
      sides: 7,
      rows: 4,
      shape: (t) => 0.8 + 0.3 * Math.sin(t * 14),
    });
  }
}
