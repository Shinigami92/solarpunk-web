import { Random } from '../../world/random.ts';
import type { P3, WeaveMesh } from './weave.ts';
import { bend, stand, STUFF, Workshop } from './workshop.ts';
import type { Tint } from './tram-kit.ts';

/** What turns around what. The number of a load is added in steps of ten. */
export const TURNS = {
  still: 0,
  /** Everything that follows the handlebar. */
  steer: 1,
  front: 2,
  rear: 3,
  crank: 4,
  right: 5,
  left: 6,
} as const;
/** Radius of the cranks. */
export const ARM = 0.165;
/** Half of the thickness of a tyre. */
const TYRE = 0.022;

/** Measures of a bicycle. It looks to +z and stands on the ground at 0. Points are [y, z]. */
export interface BikeShape {
  /** Radius of the wheels with their tyres. */
  wheel: number;
  front: number;
  rear: number;
  crank: readonly [y: number, z: number];
  saddle: readonly [y: number, z: number];
  /** Upper end of the steering axis, and how far it moves back per metre of height. */
  head: readonly [y: number, z: number];
  rake: number;
  /** Middle of the left grip and its direction to the front. */
  grip: P3;
  hold: P3;
  /** From the handlebar to the upper end of the frame, and to its lower end. */
  neck: readonly [number, number];
  /** The own bicycle has a dial, a load in its basket and wings beside the lamp. */
  own: boolean;
}

/** Fits the pose of the riders: hands, seat and feet are where the clip `cycle` has them. */
export const CITY_BIKE: BikeShape = {
  wheel: 0.34,
  front: 0.76,
  rear: -0.56,
  crank: [0.235, 0.2],
  saddle: [0.9, -0.24],
  head: [0.99, 0.35],
  rake: 0.29,
  grip: [0.23, 0.978, 0.326],
  hold: [0.1, 0.52, 0.85],
  neck: [0.13, 0.31],
  own: false,
};
/** The bicycle of the player is taller and longer, so that it shows in front of the eyes. */
export const OWN_BIKE: BikeShape = {
  wheel: 0.362,
  front: 0.66,
  rear: -1.06,
  crank: [0.27, -0.44],
  saddle: [0.915, -0.8],
  head: [1.28, 0.27],
  rake: 0.2,
  grip: [0.3, 1.28, -0.05],
  hold: [0, 0.02, 1],
  neck: [0.3, 0.47],
  own: true,
};

const TAU = Math.PI * 2;
const CREAM: Tint = [0.78, 0.74, 0.64];
const BRASS: Tint = [0.72, 0.5, 0.24];
const STEEL: Tint = [0.62, 0.63, 0.62];
const DARK: Tint = [0.045, 0.05, 0.052];
const HIDE: Tint = [0.3, 0.13, 0.055];
const TIMBER: Tint = [1, 1, 1];
const TEAL: Tint = [0.3, 1, 0.78];
const LEAF: Tint = [0.13, 0.26, 0.05];

/** Loads of the bicycles in the city. Each copy shows one of them. */
export const LOADS = 3;

const unit = ([x, y, z]: P3): P3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

/** Builds one bicycle. `fine` is for copies near the player, the others need few triangles. */
export function buildBicycle(shape: BikeShape, fine: boolean): WeaveMesh {
  const w = new Workshop(fine && !shape.own ? 0.55 : 1);
  const rng = new Random(411);
  const { front, rear, crank, saddle, head, rake, wheel, own } = shape;
  const axle = wheel;
  const onHead = (down: number): P3 => [0, head[0] - down, head[1] + down * rake];
  const sides = fine ? 10 : 4;
  const few = fine ? 6 : 3;
  /** What follows turns with a part, and only shows with a load. */
  const turn = (part: number, load = 0): void => {
    w.slide = part + load * 10;
  };
  const paint = (cream = 0): Workshop => w.use(STUFF.paint, [cream, 1, 1]);
  const steel = (): Workshop => w.use(STUFF.metal, STEEL);
  const brass = (): Workshop => w.use(STUFF.metal, BRASS);

  const buildWheel = (z: number): void => {
    const at: P3 = [0, axle, z];
    const rim = wheel - 0.045;
    w.use(STUFF.rubber, DARK);
    w.ring(at, 'x', wheel - TYRE, TYRE, fine ? 72 : 18, fine ? 10 : 4);
    if (!fine) {
      brass();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        w.bar(at, [0, axle + c * rim, z + s * rim], 0.0055, 3);
      }
      w.use(STUFF.glow, TEAL);
      w.ring(at, 'x', 0.062, 0.016, 8, 3);
      return;
    }
    // Rim. It looks to the hub, so its places run backwards.
    brass().turned(
      at,
      'x',
      [
        [wheel - 0.036, -0.014],
        [rim - 0.012, -0.012],
        [rim - 0.02, 0],
        [rim - 0.012, 0.012],
        [wheel - 0.036, 0.014],
      ].toReversed() as [number, number][],
      56,
    );
    // Petals of bent tube between thin spokes that cross each other
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      const point = (r: number, da: number): P3 => [
        0,
        axle + Math.cos(a + da) * r,
        z + Math.sin(a + da) * r,
      ];
      brass().tube(
        bend(
          [
            point(0.05, -0.1),
            point(0.15, -0.36),
            point(0.25, -0.3),
            point(rim - 0.02, 0),
            point(0.25, 0.3),
            point(0.15, 0.36),
            point(0.05, 0.1),
          ],
          18,
        ),
        0.0036,
        5,
      );
    }
    steel();
    for (let k = 0; k < 24; k++) {
      const side = k % 2 ? 1 : -1;
      const a = ((k + 0.5) / 24) * TAU;
      const b = a + 0.45 * (k % 4 < 2 ? 1 : -1);
      w.bar(
        [side * 0.026, axle + Math.cos(b) * 0.05, z + Math.sin(b) * 0.05],
        [side * 0.004, axle + Math.cos(a) * (rim - 0.016), z + Math.sin(a) * (rim - 0.016)],
        0.0013,
        3,
      );
    }
    // Motor in the hub, with a ring of light on both sides
    w.use(STUFF.plain, CREAM).turned(
      at,
      'x',
      [
        [0.03, -0.034],
        [0.05, -0.032],
        [0.062, -0.024],
        [0.066, 0],
        [0.062, 0.024],
        [0.05, 0.032],
        [0.03, 0.034],
      ],
      28,
    );
    for (const side of [-1, 1]) {
      w.use(STUFF.glow, TEAL).ring([side * 0.0325, axle, z], 'x', 0.043, 0.0042, 28, 6);
      brass().turned(
        [side * 0.034, axle, z],
        'x',
        side > 0
          ? [
              [0.0315, 0],
              [0.024, 0.008],
              [0.001, 0.011],
            ]
          : [
              [0.001, -0.011],
              [0.024, -0.008],
              [0.0315, 0],
            ],
        16,
      );
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        steel().blob(
          [side * 0.036, axle + Math.cos(a) * 0.022, z + Math.sin(a) * 0.022],
          [0.006, 0.0032, 0.0032],
          1,
          1,
        );
      }
    }
  };
  turn(TURNS.front);
  buildWheel(front);
  turn(TURNS.rear);
  buildWheel(rear);

  /** Bent strip of wood over a wheel. Angles start at the front and rise over the top. */
  const mudguard = (z: number, from: number, to: number): void => {
    const r = wheel + 0.02;
    const steps = fine ? 26 : 8;
    const across = fine ? [-1, -0.6, 0, 0.6, 1] : [-1, 0, 1];
    const strip = (lift: number): P3[][] =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const a = from + ((to - from) * i) / steps;
        const end = Math.min(1, Math.min(i, steps - i) / 2 + 0.55);
        return across.map((k): P3 => {
          const h = r + lift + 0.012 * (1 - k * k);
          return [k * 0.032 * end, axle + Math.sin(a) * h, z + Math.cos(a) * h];
        });
      });
    const out = (p: P3): P3 => [0, p[1] - axle, p[2] - z];
    const uv = (p: P3, i: number): [number, number] => [p[0], (i / steps) * (to - from) * r];
    // Far away nobody sees how thick it is, only gaps.
    const [upper, lower] = fine ? [strip(0.002), strip(-0.002)] : [strip(0), strip(0)];
    w.use(STUFF.wood, TIMBER).net(upper, out, { uv });
    w.use(STUFF.wood, [0.6, 0.6, 0.6], 0.6).net(lower, (p) => {
      const [x, y, q] = out(p);
      return [-x, -y, -q];
    });
    if (!fine) return;
    for (const [i, next] of [
      [0, 1],
      [steps, steps - 1],
    ] as const) {
      const [a, b] = [upper[i]![2]!, upper[next]![2]!];
      w.net([upper[i]!, lower[i]!], [0, a[1] - b[1], a[2] - b[2]]);
    }
    // Both edges are bound in brass.
    brass();
    for (const k of [0, across.length - 1])
      w.tube(
        strip(0).map((row) => row[k]!),
        0.0028,
        4,
      );
    for (const a of [from + 0.35, to - 0.35])
      for (const side of [-1, 1])
        w.bar(
          [side * 0.028, axle + Math.sin(a) * r, z + Math.cos(a) * r],
          [side * 0.05, axle, z],
          0.0024,
          4,
        );
  };

  // Everything that turns with the handlebar
  turn(TURNS.steer);
  mudguard(front, own ? 0.35 : 0.3, own ? 2.75 : 2.55);
  const crown = onHead(shape.neck[1] + 0.025);
  steel().tube([onHead(0), crown], fine ? 0.0145 : 0.017, sides);
  for (const side of [-1, 1]) {
    const reach = front - crown[2];
    const legs: P3[] = [
      [side * 0.012, crown[1], crown[2]],
      [side * 0.046, crown[1] - 0.03, crown[2] + reach * 0.1],
      [side * 0.05, axle + (crown[1] - axle) * 0.45, crown[2] + reach * 0.36],
      [side * 0.05, axle, front],
    ];
    if (fine) paint().tube(bend(legs, 12), (t) => 0.0145 - 0.005 * t, 8);
    else paint().tube([legs[1]!, legs[3]!], 0.013, 3, true);
    if (fine) {
      steel().turned(
        [side * 0.05, axle, front],
        'x',
        side > 0
          ? [
              [0.013, 0],
              [0.013, 0.008],
              [0.007, 0.012],
              [0.001, 0.012],
            ]
          : [
              [0.001, -0.012],
              [0.007, -0.012],
              [0.013, -0.008],
              [0.013, 0],
            ],
        6,
      );
    }
  }
  const [gx, gy, gz] = shape.grip;
  const hold = unit(shape.hold);
  const along = (side: number, by: number, out = 0, down = 0): P3 => [
    side * (gx + hold[0] * by + out),
    gy + hold[1] * by - down,
    gz + hold[2] * by,
  ];
  const middle = onHead(-0.004);
  const bar: P3[] = own
    ? [
        along(-1, 0.02),
        along(-1, 0.12),
        [-0.225, gy + 0.012, 0.215],
        [-0.09, middle[1] + 0.004, 0.287],
        [0, middle[1], middle[2] + 0.02],
        [0.09, middle[1] + 0.004, 0.287],
        [0.225, gy + 0.012, 0.215],
        along(1, 0.12),
        along(1, 0.02),
      ]
    : [
        along(-1, 0.02),
        along(-1, 0.085),
        [-0.17, 1.035, 0.42],
        [0, middle[1] + 0.012, middle[2] + 0.045],
        [0.17, 1.035, 0.42],
        along(1, 0.085),
        along(1, 0.02),
      ];
  steel().tube(fine ? bend(bar, 44) : bar, 0.0115, fine ? 12 : 4);
  for (const side of [-1, 1]) {
    // Grips of cork between two rings
    const long = own ? 0.078 : 0.058;
    w.use(STUFF.leather, own ? [0.52, 0.3, 0.14] : HIDE);
    const profile = (t: number): number =>
      0.0168 + 0.0035 * Math.sin(Math.PI * t) ** 0.6 + (fine ? 0.0006 * Math.sin(t * 60) : 0);
    const steps = fine ? 30 : 2;
    w.tube(
      Array.from({ length: steps + 1 }, (_, i) => along(side, -long + (2 * long * i) / steps)),
      profile,
      fine ? 14 : 4,
      !fine,
    );
    if (!fine) continue;
    brass();
    w.tube([along(side, long), along(side, long + 0.008)], 0.0205, 14, true);
    w.tube([along(side, -long - 0.008), along(side, -long)], 0.0195, 14, true);
    w.blob(along(side, -long - 0.008), [0.017, 0.017, 0.005], 3, 1);
    // Clamp and lever of the brake
    const clamp = along(side, long + 0.035);
    steel().tube([along(side, long + 0.022), along(side, long + 0.048)], 0.0175, 12, true);
    w.blob([clamp[0] + side * 0.02, clamp[1] - 0.004, clamp[2]], [0.012, 0.011, 0.014], 3, 0.6);
    w.tube(
      bend(
        [
          [clamp[0] + side * 0.024, clamp[1] - 0.006, clamp[2] + 0.004],
          along(side, long - 0.005, 0.048, 0.016),
          along(side, long - 0.08, 0.046, 0.02),
          along(side, long - 0.13, 0.056, 0.02),
        ],
        12,
      ),
      (t) => 0.0052 + 0.0026 * t ** 3,
      7,
      true,
    );
  }
  if (fine) buildCockpit(w, shape, onHead, along, bar);
  buildBasket(w, shape, fine, onHead, turn, rng);

  turn(TURNS.still);
  // One flowing line from the head down to the pedals and up to the saddle
  const [cy, cz] = crank;
  const seat = saddle[0];
  const neck = onHead((shape.neck[0] + shape.neck[1]) / 2);
  const spine: P3[] = own
    ? [
        neck,
        [0, 0.66, 0.25],
        [0, 0.4, 0.03],
        [0, 0.275, -0.24],
        [0, cy, cz],
        [0, 0.42, -0.57],
        [0, 0.68, -0.69],
        [0, 0.8, -0.735],
      ]
    : [
        neck,
        [0, 0.56, 0.44],
        [0, 0.37, 0.34],
        [0, 0.25, 0.2],
        [0, 0.34, -0.03],
        [0, 0.6, -0.16],
        [0, 0.78, -0.2],
      ];
  const line = bend(spine, fine ? 46 : 9);
  paint().tube(line, fine ? (t) => 0.029 - 0.008 * t : 0.027, fine ? 14 : 4);
  paint(0.9).tube([onHead(shape.neck[0]), onHead(shape.neck[1])], 0.0265, sides, !fine);
  if (fine) {
    brass();
    for (const y of shape.neck) w.tube([onHead(y - 0.007), onHead(y + 0.007)], 0.034, 14, true);
    // A thread of light runs along the frame.
    w.use(STUFF.glow, TEAL);
    for (const side of own ? [0] : [-1, 1])
      w.tube(
        line.slice(4, own ? 40 : 24).map(([, y, z], i, all): P3 => {
          if (side) return [side * (0.0275 - i * 0.00016), y, z];
          // The rider looks at the upper side of the frame.
          const [, y0, z0] = all[Math.max(0, i - 1)]!;
          const [, y1, z1] = all[Math.min(all.length - 1, i + 1)]!;
          const l = Math.hypot(y1 - y0, z1 - z0) || 1;
          const r = 0.028 - (i + 4) * 0.000175;
          return [0, y + ((z0 - z1) / l) * r, z + ((y1 - y0) / l) * r];
        }),
        own ? 0.003 : 0.0022,
        own ? 8 : 4,
      );
    // Seat post with its clamp
    const top = line.at(-1)!;
    steel().tube([top, [0, seat - 0.025, saddle[1] + 0.012]], 0.0125, 10);
    brass().tube(
      [
        [0, top[1] - 0.012, top[2] + 0.004],
        [0, top[1] + 0.008, top[2] - 0.003],
      ],
      0.025,
      12,
      true,
    );
  } else steel().bar(line.at(-1)!, [0, seat - 0.02, saddle[1]], 0.013, 3);
  for (const side of [-1, 1]) {
    const stay: P3[] = [
      [side * 0.016, cy, cz - 0.02],
      [side * 0.052, cy + 0.02, cz - 0.17],
      [side * 0.052, axle, rear],
    ];
    const upper: P3[] = [
      [side * 0.014, seat - 0.16, saddle[1] + 0.05],
      [side * 0.05, seat - 0.24, saddle[1] - 0.06],
      [side * 0.052, axle, rear],
    ];
    paint();
    for (const [points, r] of [
      [stay, 0.0115],
      [upper, 0.0095],
    ] as const) {
      if (fine) w.tube(bend(points, 12), r, 8, true);
      else w.bar(points[1]!, points[2]!, r, 3);
    }
  }
  mudguard(rear, own ? 0.45 : 0.5, own ? 3.3 : 3.2);
  buildSaddle(w, shape, fine);
  buildDrive(w, shape, fine, turn);
  buildCarrier(w, shape, fine, few, turn, rng);
  if (fine) {
    // Bottle in its cage, where the frame is lowest
    const at = line[own ? 15 : 13]!;
    const next = line[own ? 17 : 15]!;
    const lean = Math.atan2(next[2] - at[2], next[1] - at[1]);
    w.put(stand([0, at[1] + 0.052, at[2] - 0.02], lean + Math.PI), () => {
      w.use(STUFF.plain, [0.1, 0.32, 0.31]).turned(
        [0, 0, 0],
        'y',
        [
          [0.001, -0.075],
          [0.03, -0.075],
          [0.033, -0.06],
          [0.033, 0.045],
          [0.018, 0.07],
        ],
        16,
      );
      w.use(STUFF.wood, TIMBER).turned(
        [0, 0, 0],
        'y',
        [
          [0.019, 0.066],
          [0.019, 0.09],
          [0.001, 0.092],
        ],
        12,
      );
      brass();
      for (const y of [-0.03, 0.02]) w.ring([0, y, 0], 'y', 0.036, 0.0025, 18, 4);
    });
  }
  return w.build();
}

/** Bell, dial, cables and the small things around the stem. */
function buildCockpit(
  w: Workshop,
  shape: BikeShape,
  onHead: (down: number) => P3,
  along: (side: number, by: number, out?: number, down?: number) => P3,
  bar: readonly P3[],
): void {
  const { own } = shape;
  const way = bend(bar, 60);
  const near = (x: number): P3 =>
    way.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
  // Clamp of the stem
  const middle = near(0);
  w.use(STUFF.metal, BRASS);
  w.tube([near(-0.028), middle, near(0.028)], 0.019, 14, true);
  w.tube([onHead(-0.006), onHead(0.03)], 0.021, 14, true);
  w.blob([0, middle[1], (middle[2] + onHead(0)[2]) / 2], [0.015, 0.014, 0.024], 3, 0.6);
  for (const x of [-0.016, 0.016])
    w.use(STUFF.metal, STEEL).blob([x, middle[1] + 0.017, middle[2]], [0.004, 0.004, 0.004], 1, 1);
  // Bell with its thumb lever
  const bell = near(own ? 0.13 : 0.11);
  w.put(stand([bell[0], bell[1] + 0.022, bell[2]], own ? -0.35 : -0.2, 0, 0), () => {
    w.use(STUFF.metal, [0.8, 0.56, 0.26]).turned(
      [0, 0, 0],
      'y',
      [
        [0.0285, -0.004],
        [0.029, 0.004],
        [0.0265, 0.014],
        [0.02, 0.021],
        [0.01, 0.025],
        [0.001, 0.026],
      ].map(([r, y]) => [r!, y!] as const),
      26,
    );
    w.use(STUFF.metal, STEEL).blob([0, 0.027, 0], [0.005, 0.004, 0.005], 2, 1);
    w.use(STUFF.plain, DARK).turned(
      [0, 0, 0],
      'y',
      [
        [0.011, -0.02],
        [0.0285, -0.004],
      ],
      14,
    );
    w.use(STUFF.metal, STEEL).tube(
      bend(
        [
          [-0.012, -0.006, -0.02],
          [-0.03, -0.002, -0.028],
          [-0.044, 0.004, -0.026],
        ],
        5,
      ),
      0.0035,
      6,
    );
  });
  // Dial that shows the speed, tilted to the eyes of the rider
  if (own) {
    const at = onHead(-0.046);
    w.put(stand([0, at[1] + 0.004, at[2] - 0.004], -0.82), () => {
      w.use(STUFF.wood, [0.85, 0.85, 0.85]).turned(
        [0, 0, 0],
        'y',
        [
          [0.03, -0.022],
          [0.041, -0.006],
          [0.042, 0.004],
        ],
        32,
      );
      w.use(STUFF.metal, BRASS).ring([0, 0.004, 0], 'y', 0.0405, 0.003, 36, 6);
      w.use(STUFF.dial);
      w.net(
        [0.0005, 0.02, 0.039].map((r) =>
          Array.from({ length: 33 }, (_, i): P3 => {
            const a = ((i % 32) / 32) * TAU;
            return [Math.cos(a) * r, 0.003, Math.sin(a) * r];
          }),
        ),
        [0, 1, 0],
        { closed: true, uv: (p) => [-p[0] / 0.039, p[2] / 0.039] },
      );
    });
    // Compass flower on the other side of the bell: a small vase with a fresh blossom
    const vase = near(-0.13);
    w.use(STUFF.metal, BRASS).tube(
      [
        [vase[0], vase[1], vase[2] + 0.012],
        [vase[0], vase[1], vase[2] + 0.03],
      ],
      0.004,
      6,
    );
    w.use(STUFF.plain, [0.55, 0.68, 0.62]).turned(
      [vase[0], vase[1], vase[2] + 0.038],
      'y',
      [
        [0.001, -0.045],
        [0.008, -0.043],
        [0.0135, -0.02],
        [0.0095, 0.012],
        [0.0115, 0.024],
        [0.0085, 0.024],
        [0.006, 0.01],
      ],
      14,
    );
    const top: P3 = [vase[0] - 0.012, vase[1] + 0.085, vase[2] + 0.052];
    w.use(STUFF.leaf, LEAF).tube(
      bend(
        [
          [vase[0], vase[1] + 0.01, vase[2] + 0.038],
          [vase[0] + 0.004, vase[1] + 0.05, vase[2] + 0.044],
          top,
        ],
        6,
      ),
      0.0014,
      4,
    );
    w.blossom(top, 0.026, 8, [0.95, 0.72, 0.62], [0.95, 0.6, 0.1], 0.5, 0.3);
    w.use(STUFF.leaf, LEAF);
    w.leaf(
      [vase[0], vase[1] + 0.03, vase[2] + 0.04],
      [0.035, 0.022, 0.01],
      [0, 0.004, 0.014],
      0.008,
    );
  }
  // Cables of the brakes and the lamp swing in front of the handlebar.
  const inside = onHead(shape.neck[0] + 0.05);
  for (const side of [-1, 1]) {
    const long = own ? 0.078 : 0.058;
    const from = along(side, long + 0.05, 0.02, 0.004);
    const k = own ? 1 : 0.7;
    const swing = bend(
      [
        from,
        [side * (from[0] * side - 0.05 * k), from[1] + 0.02, from[2] + 0.085 * k],
        [side * 0.12 * k, from[1] - 0.012, inside[2] + 0.115 * k],
        [side * 0.045, inside[1] + 0.06, inside[2] + 0.075 * k],
        [side * 0.026, inside[1], inside[2] + 0.012],
      ],
      18,
    );
    w.use(STUFF.plain, side > 0 ? DARK : [0.06, 0.2, 0.19]).tube(swing, 0.0031, 6);
    w.use(STUFF.metal, BRASS).tube(swing.slice(0, 2), 0.0062, 6, true);
  }
}

/** Basket, lamp and what lies in front of the handlebar. */
function buildBasket(
  w: Workshop,
  shape: BikeShape,
  fine: boolean,
  onHead: (down: number) => P3,
  turn: (part: number, load?: number) => void,
  rng: Random,
): void {
  const { own, head } = shape;
  const base = own ? head[0] - 0.262 : 0.735;
  const cz = own ? head[1] + 0.262 : 0.655;
  const high = own ? 0.19 : 0.16;
  const [r0, r1] = own ? [0.155, 0.192] : [0.12, 0.148];
  const lampAt: P3 = own ? [0, base + 0.05, cz + 0.235] : [0, 0.69, 0.625];

  turn(TURNS.steer);
  // Bracket that carries basket and lamp
  const arm = onHead(own ? 0.3 : 0.29);
  w.use(STUFF.metal, STEEL);
  if (fine) {
    for (const x of [-0.065, 0.065])
      w.tube(bend([arm, [x, base - 0.008, cz - 0.13], [x, base - 0.008, cz + 0.1]], 10), 0.0055, 6);
    if (own)
      w.tube(
        bend([[0, base - 0.008, cz + 0.05], [0, base - 0.012, cz + 0.17], lampAt], 8),
        0.0065,
        6,
      );
    else w.tube([[0, base - 0.02, cz - 0.1], lampAt], 0.0065, 6);
  }
  // Lamp: a cup of brass with a lens
  w.put(stand(lampAt, 0.12), () => {
    if (!fine) {
      w.use(STUFF.lamp, [1, 0.86, 0.62]).blob([0, 0, 0.01], [0.032, 0.032, 0.03], 1, 1);
      return;
    }
    w.use(STUFF.metal, BRASS).turned(
      [0, 0, 0],
      'z',
      [
        [0.001, -0.045],
        [0.018, -0.042],
        [0.032, -0.02],
        [0.0375, 0.012],
        [0.0405, 0.028],
        [0.036, 0.028],
      ],
      26,
    );
    w.use(STUFF.lamp, [1, 0.86, 0.62]).turned(
      [0, 0, 0],
      'z',
      [
        [0.036, 0.024],
        [0.028, 0.033],
        [0.012, 0.038],
        [0.001, 0.039],
      ],
      24,
    );
    // Small roof over the lamp
    w.use(STUFF.metal, BRASS).net(
      [0.02, 0.05].map((z) =>
        Array.from({ length: 9 }, (_, i): P3 => {
          const a = (0.15 + (i / 8) * 0.7) * Math.PI;
          return [Math.cos(a) * 0.0425, Math.sin(a) * 0.0425, z * (1 - Math.abs(i / 4 - 1) * 0.35)];
        }),
      ),
      (p) => [p[0], p[1], 0],
    );
  });
  if (own) {
    // Leaves with solar cells spread from both sides of the basket, like the wings of a beetle.
    for (const side of [-1, 1]) {
      const root: P3 = [side * 0.19, base + 0.15, cz + 0.03];
      w.use(STUFF.metal, BRASS).tube(
        bend(
          [[side * 0.165, base + 0.05, cz + 0.02], [side * 0.2, base + 0.08, cz + 0.03], root],
          6,
        ),
        0.006,
        8,
      );
      w.blob(root, [0.012, 0.012, 0.012], 3, 1);
      w.put(stand(root, -0.12, side * 1.2, side * -0.16), () =>
        w.solarLeaf(0.27, 0.115, 14, 0.0032),
      );
      w.put(
        stand([root[0], root[1] - 0.012, root[2] - 0.012], -0.02, side * 1.85, side * -0.1),
        () => w.solarLeaf(0.21, 0.095, 12, 0.0032),
      );
    }
  }

  /** Wall of woven willow, with a braided edge. */
  const steps = fine ? 40 : 10;
  const weave = (load: number): void => {
    turn(TURNS.steer, load);
    const ring = (y: number, r: number): P3[] =>
      Array.from({ length: steps + 1 }, (_, i): P3 => {
        const a = ((i % steps) / steps) * TAU;
        const s = Math.sin(a);
        // Flat at the back, where the handlebar is
        return [Math.cos(a) * r * 1.06, y, cz + s * r * (s < 0 ? 0.82 : 1)];
      });
    const rows = fine ? 6 : 1;
    const wall = (inset: number): P3[][] =>
      Array.from({ length: rows + 1 }, (_, i) => {
        const t = i / rows;
        const belly = Math.sin(t * Math.PI) * 0.006;
        return ring(base + t * high, r0 + (r1 - r0) * t + belly - inset);
      });
    const uv = (p: P3, _: number, j: number): [number, number] => [
      (j / steps) * TAU * r1,
      p[1] - base,
    ];
    w.use(STUFF.wicker, [1, 1, 1], 1).net(wall(0), (p) => [p[0], 0, p[2] - cz], {
      closed: true,
      uv,
    });
    w.use(STUFF.wicker, [0.8, 0.8, 0.8], 0.55).net(wall(0.007), (p) => [-p[0], 0, cz - p[2]], {
      closed: true,
      uv,
    });
    w.use(STUFF.wicker, [0.7, 0.7, 0.7], 0.4).net(
      [ring(base + 0.012, 0.001), ring(base + 0.012, r0)],
      [0, 1, 0],
      { closed: true, uv: (p) => [p[0], p[2]] },
    );
    if (!fine) return;
    const rim = ring(base + high, r1 - 0.003);
    w.use(STUFF.rope, [0.62, 0.38, 0.17]).tube(rim, 0.0095, 8);
    w.use(STUFF.rope, [0.5, 0.29, 0.13]).tube(ring(base + 0.004, r0), 0.008, 6);
    // Straps of leather around the handlebar side
    for (const x of [-0.07, 0.07]) {
      w.use(STUFF.leather, HIDE);
      const z = cz - r1 * 0.82 * Math.sqrt(Math.max(0, 1 - (x / (r1 * 1.06)) ** 2));
      w.box([x, base + high - 0.045, z - 0.003], [0.011, 0.05, 0.0035]);
      w.use(STUFF.metal, BRASS).box([x, base + high - 0.04, z - 0.008], [0.009, 0.007, 0.002]);
    }
  };
  if (own) {
    weave(0);
    if (fine) fillBasket(w, base, cz, rng);
    return;
  }
  // In the city some baskets are full of flowers, and other people carry bread and vegetables.
  weave(2);
  for (let i = 0; i < (fine ? 11 : 4); i++) {
    const a = i * 2.4;
    const r = 0.1 * Math.sqrt(i / (fine ? 11 : 4));
    const at: P3 = [Math.cos(a) * r, base + high + 0.02 + rng.range(0, 0.05), cz + Math.sin(a) * r];
    const tint = rng.pick<Tint>([
      [0.95, 0.42, 0.3],
      [0.95, 0.75, 0.25],
      [0.85, 0.5, 0.75],
      [0.92, 0.9, 0.82],
    ]);
    if (fine) {
      w.tuft([at[0], base + 0.1, at[2]], 0.13, 5, rng, LEAF, 2);
      w.blossom(at, 0.034, 7, tint, [0.9, 0.55, 0.08], rng.range(-0.5, 0.5), a);
    } else {
      w.use(STUFF.leaf, i % 2 ? LEAF : tint).blob(at, [0.06, 0.04, 0.06], 1, 1);
    }
  }
}

/** Seedling, bread, apples, a blanket and a bottle in the basket of the player. */
function fillBasket(w: Workshop, base: number, cz: number, rng: Random): void {
  // Blanket along one side, rolled and tied
  const roll: P3[] = [
    [0.11, base + 0.075, cz - 0.075],
    [0.125, base + 0.078, cz + 0.0],
    [0.09, base + 0.075, cz + 0.095],
  ];
  w.use(STUFF.cloth, [0.75, 0.3, 0.16]).tube(bend(roll, 12), 0.048, 16);
  for (const end of [roll[0]!, roll[2]!])
    w.use(STUFF.cloth, [0.86, 0.76, 0.58]).blob(end, [0.043, 0.043, 0.012], 3, 0.9);
  w.use(STUFF.leather, HIDE);
  for (const t of [3, 9]) {
    const line = bend(roll, 12);
    w.tube([line[t]!, line[t + 1]!], 0.0505, 16);
  }
  // Pot of clay with a seedling
  const pot: P3 = [-0.085, base + 0.012, cz + 0.055];
  w.use(STUFF.plain, [0.55, 0.23, 0.12]).turned(
    pot,
    'y',
    [
      [0.001, 0],
      [0.036, 0],
      [0.05, 0.085],
      [0.056, 0.086],
      [0.057, 0.106],
      [0.049, 0.106],
      [0.047, 0.092],
    ],
    24,
  );
  w.use(STUFF.plain, [0.07, 0.045, 0.03], 0.7).turned(
    pot,
    'y',
    [
      [0.047, 0.093],
      [0.02, 0.099],
      [0.001, 0.1],
    ],
    16,
  );
  const stem = bend(
    [
      [pot[0], pot[1] + 0.09, pot[2]],
      [pot[0] + 0.008, pot[1] + 0.15, pot[2] + 0.004],
      [pot[0] - 0.004, pot[1] + 0.21, pot[2] + 0.008],
    ],
    6,
  );
  w.use(STUFF.leaf, [0.16, 0.3, 0.06]).tube(stem, 0.003, 5);
  for (let i = 0; i < 9; i++) {
    const at = stem[Math.min(6, 1 + Math.floor(i * 0.62))]!;
    const a = i * 2.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const l = 0.062 - i * 0.0028;
    const k = rng.range(0.8, 1.3);
    w.use(STUFF.leaf, [0.17 * k, 0.34 * k, 0.07 * k]);
    w.leaf(at, [c * l, 0.026, s * l], [-s * l * 0.52, 0, c * l * 0.52], 0.02, 5);
  }
  // Apples, two loaves and a bottle
  for (const [x, z, y, tint] of [
    [-0.03, -0.045, 0.045, [0.62, 0.07, 0.035]],
    [-0.095, -0.055, 0.043, [0.66, 0.36, 0.05]],
    [-0.055, -0.005, 0.044, [0.55, 0.1, 0.04]],
    [-0.062, -0.043, 0.108, [0.3, 0.42, 0.07]],
    [0.012, 0.03, 0.044, [0.62, 0.14, 0.05]],
  ] as const) {
    const at: P3 = [x, base + y, cz + z];
    w.use(STUFF.plain, tint).blob(at, [0.036, 0.033, 0.036], 5, 1);
    w.use(STUFF.wood, [0.5, 0.5, 0.5]).bar(
      [x, at[1] + 0.028, at[2]],
      [x + 0.005, at[1] + 0.046, at[2] + 0.003],
      0.0016,
      4,
    );
    w.use(STUFF.leaf, LEAF).leaf(
      [x, at[1] + 0.034, at[2]],
      [0.022, 0.008, 0.01],
      [-0.005, 0, 0.012],
      0.006,
      2,
    );
  }
  for (const [x, z, lean] of [
    [0.022, 0.1, 0.3],
    [0.055, 0.105, 0.42],
  ] as const) {
    w.put(stand([x, base + 0.13, cz + z], 0.16, 0, -lean), () => {
      w.use(STUFF.leather, [0.62, 0.34, 0.12]);
      w.tube(
        Array.from({ length: 13 }, (_, i): P3 => [0, -0.11 + (0.22 * i) / 12, 0]),
        (t) => 0.026 * Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, t))) ** 0.35,
        12,
        true,
      );
      w.use(STUFF.plain, [0.8, 0.62, 0.38]);
      for (let k = 0; k < 4; k++)
        w.put(stand([0, -0.03 + k * 0.034, -0.0235], 0, 0, 0.6), () =>
          w.blob([0, 0, 0], [0.013, 0.004, 0.004], 2, 1),
        );
    });
  }
  const neck: P3 = [0.03, base + 0.02, cz - 0.09];
  w.use(STUFF.plain, [0.12, 0.42, 0.4]).turned(
    neck,
    'y',
    [
      [0.03, 0],
      [0.031, 0.11],
      [0.026, 0.135],
      [0.0125, 0.158],
      [0.0125, 0.185],
    ],
    18,
  );
  w.use(STUFF.metal, BRASS).turned(
    neck,
    'y',
    [
      [0.0145, 0.18],
      [0.0145, 0.196],
      [0.001, 0.198],
    ],
    14,
  );
  w.use(STUFF.plain, [0.85, 0.8, 0.68]).turned(
    neck,
    'y',
    [
      [0.0316, 0.035],
      [0.0318, 0.085],
    ],
    18,
  );
}

function buildSaddle(w: Workshop, shape: BikeShape, fine: boolean): void {
  const [y, z] = shape.saddle;
  const rows = fine ? 14 : 4;
  const columns = fine ? 20 : 6;
  w.use(STUFF.leather, HIDE);
  const net = Array.from({ length: rows + 1 }, (_, i) => {
    const t = Math.min(0.997, Math.max(0.003, i / rows));
    // From the tail to the nose
    const wide = 0.024 + 0.064 * (1 - Math.min(1, Math.max(0, (t - 0.1) / 0.6))) ** 1.3;
    const end = i % rows === 0 ? 0 : Math.sin(Math.PI * t) ** 0.34;
    const at = z - 0.13 + 0.27 * t;
    const lift = 0.012 * (1 - t) ** 2 + 0.006 * t ** 3;
    return Array.from({ length: columns + 1 }, (__, j): P3 => {
      const a = ((j % columns) / columns) * TAU;
      const up = Math.sin(a);
      // A flat groove runs along the middle.
      const groove = up > 0 ? 0.006 * Math.cos(a) ** 2 - 0.003 : 0;
      return [
        Math.cos(a) * wide * end,
        y -
          0.004 +
          lift +
          (up > 0 ? up * 0.02 : up * 0.026 * Math.abs(Math.cos(a)) ** 0.2) * end +
          groove,
        at,
      ];
    });
  });
  w.net(net, (p) => [p[0], p[1] - y, 0], { closed: true, uv: (p) => [p[0], p[2]] });
  if (!fine) return;
  w.use(STUFF.metal, BRASS);
  for (const [x, dz] of [
    [-0.058, -0.105],
    [0.058, -0.105],
    [-0.025, -0.118],
    [0.025, -0.118],
    [0, 0.128],
  ] as const)
    w.blob([x, y + 0.021, z + dz], [0.005, 0.003, 0.005], 2, 1);
  // Two springs
  w.use(STUFF.metal, STEEL);
  for (const side of [-1, 1]) {
    const coil = Array.from({ length: 41 }, (_, i): P3 => {
      const a = (i / 40) * TAU * 4;
      return [
        side * 0.042 + Math.cos(a) * 0.012,
        y - 0.075 + (i / 40) * 0.055,
        z - 0.07 + Math.sin(a) * 0.012,
      ];
    });
    w.tube(coil, 0.0022, 4);
    w.tube(
      bend(
        [
          [side * 0.042, y - 0.076, z - 0.07],
          [side * 0.022, y - 0.062, z + 0.0],
          [side * 0.012, y - 0.022, z + 0.1],
        ],
        6,
      ),
      0.0032,
      5,
    );
  }
}

/** Cranks, pedals, chain and the case around it. */
function buildDrive(
  w: Workshop,
  shape: BikeShape,
  fine: boolean,
  turn: (part: number) => void,
): void {
  const [cy, cz] = shape.crank;
  const { rear, wheel } = shape;
  turn(TURNS.crank);
  w.use(STUFF.metal, STEEL);
  for (const side of [1, -1]) {
    const y = cy + side * ARM;
    if (fine) {
      w.tube(
        [
          [side * 0.05, cy, cz],
          [side * 0.072, cy + side * ARM * 0.2, cz],
          [side * 0.078, y, cz],
        ],
        (t) => 0.0125 - 0.003 * t,
        8,
        true,
      );
      w.blob([side * 0.056, cy, cz], [0.012, 0.016, 0.016], 3, 0.8);
      w.bar([side * 0.07, y, cz], [side * 0.15, y, cz], 0.0055, 6);
    } else w.bar([side * 0.06, cy, cz], [side * 0.075, y, cz], 0.01, 3);
  }
  if (fine) {
    // Chain ring cut like a flower
    const x = 0.043;
    w.use(STUFF.metal, BRASS).turned(
      [x, cy, cz],
      'x',
      [
        [0.066, -0.002],
        [0.079, -0.002],
        [0.079, 0.002],
        [0.066, 0.002],
        [0.066, -0.002],
      ],
      40,
    );
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      w.ring([x, cy + c * 0.045, cz + s * 0.045], 'x', 0.021, 0.0028, 14, 5);
    }
  }
  for (const side of [1, -1]) {
    turn(side > 0 ? TURNS.left : TURNS.right);
    const y = cy + side * ARM;
    w.use(STUFF.rubber, DARK).box([side * 0.112, y, cz], [0.042, 0.009, 0.038]);
    if (!fine) continue;
    w.use(STUFF.metal, STEEL);
    for (const z of [-0.04, 0.04]) w.box([side * 0.112, y, cz + z], [0.044, 0.011, 0.003]);
    w.use(STUFF.lamp, [1, 0.55, 0.12]);
    for (const z of [-0.044, 0.044]) w.box([side * 0.112, y, cz + z], [0.018, 0.005, 0.0015]);
  }
  turn(TURNS.still);
  if (!fine) return;
  // Chain around the ring and the small wheel at the back
  const x = 0.043;
  const [big, small] = [0.081, 0.036];
  const length = Math.hypot(rear - cz, wheel - cy);
  const slope = Math.atan2(wheel - cy, rear - cz);
  const lean = Math.acos((big - small) / length);
  const loop: P3[] = [];
  const arc = (y: number, z: number, r: number, from: number, to: number, steps: number): void => {
    for (let i = 0; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps;
      loop.push([x, y + Math.sin(a) * r, z + Math.cos(a) * r]);
    }
  };
  arc(cy, cz, big, slope + lean, slope - lean + TAU, 18);
  arc(wheel, rear, small, slope - lean + TAU, slope + lean + TAU, 12);
  loop.push([...loop[0]!]);
  w.use(STUFF.chain, STEEL).tube(loop, 0.0062, 6);
  // Guard of wood and brass above the chain
  const over: P3[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = slope + lean * 0.2 - (i / 12) * (lean * 1.2 + 0.9);
    over.push([x + 0.004, cy + Math.sin(a + 0.9) * 0.1, cz + Math.cos(a + 0.9) * 0.1]);
  }
  const top = (t: number): P3 => {
    const z = cz + (rear + 0.05 - cz) * t;
    return [x + 0.004, cy + 0.1 + (wheel + 0.055 - cy - 0.1) * t, z];
  };
  const strip = [0.02, 0.25, 0.5, 0.75, 1].map(top);
  w.use(STUFF.paint, [0.9, 1, 1]);
  const skin = (side: number): P3[][] =>
    [0.014, 0.004, -0.014, -0.03].map((d) =>
      strip.map(([px, py, pz], i): P3 => [
        px + 0.016 + side * 0.0022 - (d > 0.01 ? 0.016 : 0),
        py + d * (1 - i * 0.09),
        pz,
      ]),
    );
  const [outer, inner] = [skin(1), skin(-1)];
  w.net(outer, [1, 0.1, 0]);
  w.net(inner, [-1, 0.1, 0]);
  // Its edges, which the rider sees from above
  w.net([outer[0]!, inner[0]!], [0, 1, 0]);
  w.net([outer[3]!, inner[3]!], [0, -1, 0]);
  for (const [i, front] of [
    [0, 1],
    [4, -1],
  ] as const)
    w.net(
      [outer, inner].map((side) => side.map((row) => row[i]!)),
      [0, 0, front],
    );
}

/** Carrier over the rear wheel, its lamp and its loads. */
function buildCarrier(
  w: Workshop,
  shape: BikeShape,
  fine: boolean,
  few: number,
  turn: (part: number, load?: number) => void,
  rng: Random,
): void {
  const { rear, saddle, wheel } = shape;
  const y = wheel * 2 + 0.055;
  const [z0, z1] = [saddle[1] - 0.1, rear - 0.33];
  turn(TURNS.still);
  w.use(STUFF.metal, STEEL);
  for (const side of [-1, 1]) {
    const x = side * 0.062;
    const bar: P3[] = [
      [side * 0.014, y + 0.03, saddle[1] + 0.03],
      [x, y, z0],
      [x, y, z1],
    ];
    if (fine) w.tube(bend(bar, 12), 0.0055, 6);
    else w.bar(bar[1]!, bar[2]!, 0.0075, 3);
    w.bar([x, y, rear - 0.1], [side * 0.052, wheel, rear], 0.0045, few);
  }
  if (fine) {
    w.bar([-0.062, y, z1], [0.062, y, z1], 0.0055, 6);
    for (const x of [-0.034, 0, 0.034])
      w.use(STUFF.wood, TIMBER).box(
        [x, y + 0.008, (z0 + z1) / 2],
        [0.0125, 0.004, (z0 - z1) / 2 - 0.004],
      );
  }
  // Tail lamp in the shape of a drop
  w.use(STUFF.metal, BRASS).box([0, y - 0.045, z1 + 0.004], [0.034, 0.018, 0.006]);
  w.use(STUFF.lamp, [1, 0.1, 0.04]).blob(
    [0, y - 0.045, z1 - 0.004],
    [0.028, 0.013, 0.008],
    fine ? 3 : 1,
    0.7,
  );

  // First load: a box of thin wood with vegetables
  const mid = (z0 + z1) / 2 - 0.02;
  const crate = (load: number): void => {
    turn(TURNS.still, load);
    const [hx, hz, top] = [0.165, 0.185, y + 0.165];
    if (fine) {
      for (const h of [0.03, 0.08, 0.13]) {
        w.use(STUFF.wood, TIMBER);
        for (const side of [-1, 1]) {
          w.box([side * hx, y + 0.012 + h, mid], [0.005, 0.0205, hz]);
          w.box([0, y + 0.012 + h, mid + side * hz], [hx, 0.0205, 0.005]);
        }
      }
      w.use(STUFF.wood, [0.72, 0.72, 0.72]);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          w.box([sx * (hx - 0.014), y + 0.09, mid + sz * (hz - 0.014)], [0.011, 0.078, 0.011]);
      w.box([0, y + 0.016, mid], [hx, 0.004, hz]);
    } else {
      w.use(STUFF.wood, TIMBER).box([0, (y + top) / 2 + 0.01, mid], [hx, (top - y) / 2, hz]);
    }
  };
  if (!shape.own) {
    crate(1);
    if (fine) {
      // Cabbages, carrots and herbs
      for (const [x, z, r] of [
        [-0.085, 0.09, 0.075],
        [0.075, 0.1, 0.07],
        [0.08, -0.03, 0.066],
      ] as const) {
        const at: P3 = [x, y + 0.115, mid + z];
        w.use(STUFF.leaf, [0.26, 0.42, 0.14]).blob(
          [at[0], at[1] + 0.02, at[2]],
          [r * 0.72, r * 0.68, r * 0.72],
          4,
          1,
        );
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const k = rng.range(0.8, 1.2);
          w.use(STUFF.leaf, [0.17 * k, 0.33 * k, 0.1 * k]);
          w.leaf(
            [at[0] + c * r * 0.3, at[1] - r * 0.3, at[2] + s * r * 0.3],
            [c * r * 0.85, r * 1.0, s * r * 0.85],
            [-s * r * 1.5, 0, c * r * 1.5],
            r * 0.5,
            4,
          );
        }
      }
      for (let i = 0; i < 6; i++) {
        const x = -0.13 + i * 0.022;
        const z = mid - 0.05 + rng.range(-0.02, 0.02);
        w.use(STUFF.plain, [0.72, 0.24, 0.03]).tube(
          [
            [x, y + 0.145, z],
            [x + 0.004, y + 0.142, z - 0.06],
            [x, y + 0.135, z - 0.12],
          ],
          (t) => 0.0135 * (1 - t * 0.85),
          7,
          true,
        );
        w.tuft([x, y + 0.146, z], 0.07, 4, rng, [0.12, 0.28, 0.05], 2);
      }
      w.tuft([0.08, y + 0.1, mid - 0.12], 0.15, 12, rng, [0.13, 0.25, 0.07]);
    } else {
      w.use(STUFF.leaf, [0.2, 0.36, 0.1]);
      w.blob([-0.07, y + 0.17, mid + 0.07], [0.09, 0.05, 0.1], 1, 1);
      w.blob([0.07, y + 0.17, mid - 0.06], [0.09, 0.05, 0.11], 1, 1);
    }
    // Second load: a rolled mat behind the basket of flowers
    turn(TURNS.still, 2);
    w.use(STUFF.cloth, [0.24, 0.42, 0.36]).tube(
      [
        [-0.16, y + 0.06, mid + 0.05],
        [0.16, y + 0.06, mid + 0.05],
      ],
      0.05,
      fine ? 16 : 5,
      true,
    );
    if (fine)
      for (const x of [-0.16, 0.16])
        w.use(STUFF.cloth, [0.75, 0.68, 0.5]).blob(
          [x, y + 0.06, mid + 0.05],
          [0.008, 0.046, 0.046],
          3,
          0.9,
        );
  }
  // Third load: a pair of wings with solar cells that charge the motor
  turn(TURNS.still, shape.own ? 0 : 3);
  w.use(STUFF.metal, BRASS);
  if (fine) w.blob([0, y + 0.05, z0 - 0.03], [0.02, 0.04, 0.03], 3, 0.7);
  for (const side of [-1, 1]) {
    for (const [back, turned, long] of [
      [0, 1.95, 0.42],
      [-0.03, 2.55, 0.36],
    ] as const) {
      const root: P3 = [side * 0.012, y + 0.075, z0 - 0.02 + back];
      w.put(stand(root, -0.3, side * turned, 0), () =>
        w.solarLeaf(long, 0.15, fine ? 12 : 3, fine ? 0.004 : 0.006),
      );
    }
  }
}
