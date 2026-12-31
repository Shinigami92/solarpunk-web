import { noise2 } from '../../random.ts';
import { slab, strokes, type Board } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { floorCushion } from './home-cloth.ts';
import { cloth, matt, shade, turned } from './home-things.ts';
import {
  AMBER,
  canvas,
  CANVAS,
  cone,
  coneRack,
  EDGE,
  eyelet,
  FLAME,
  NAVY,
  RAINBOW,
  sailTools,
  SEA,
  shears,
  THREAD,
  weight,
} from './sails-things.ts';
import { flap } from './study-animals.ts';
import { armLamp, roll, spool } from './theatre-work.ts';
import { sewingMachine } from './workshop-goods.ts';
import { benchAt, mug, posed, stoolAt, UP } from './workshop-things.ts';

/** The low floor on which the sails of the wind turbine lie, and the table that sews them. */

/** Half the size of the floor and its height. */
export const LOFT = { hx: 3.25, hz: 5.6, top: 0.12 } as const;
const TABLE = { hx: 0.42, hz: 2.1, top: 0.74, z: 0.55 } as const;
/** Where the tear is, in the frame of the floor. */
export const TEAR: Vec2 = [0.1, -0.35];

/** A part of the sail climbs on to the table and through the machine. */
const climb = (v: number): number => {
  const near = Math.max(0, 1 - Math.abs(along(v) - TABLE.z) / 1.15);
  return 1.68 * near * near * (3 - 2 * near);
};
/** The rear edge of the sail, and its width. v runs from the wide end to the tip. */
const edge = (v: number): number => -2.85 + 1.95 * v ** 1.6 - climb(v);
const wide = (v: number): number =>
  5.45 * (1 - v ** 1.8) + 1.05 * v - 0.3 * (1 - v) ** 6 + climb(v);
const along = (v: number): number => -5.25 + v * 10.5;

/** Long folds, as cloth throws them when it is pulled over a floor: place, slope, width, height. */
const FOLDS: readonly (readonly [x: number, slope: number, w: number, high: number, z: number])[] =
  [
    [-1.55, 0.1, 0.13, 0.075, -2.6],
    [1.75, -0.2, 0.12, 0.07, -2.9],
    [0.75, 0.13, 0.1, 0.05, -3.7],
    [-0.9, 0.05, 0.11, 0.06, 2.6],
    [0.55, -0.13, 0.12, 0.075, 2.2],
    [-0.15, -0.04, 0.1, 0.055, 3.6],
    [1.5, -0.32, 0.12, 0.06, 0.7],
  ];

/** Height of the cloth above the floor. */
function lift(x: number, z: number): number {
  let y = 0.007 + 0.006 * (1 + noise2(x * 1.7, z * 1.1, 5));
  for (const [at, slope, w, high, middle] of FOLDS) {
    const off = (x - at - slope * (z - middle)) / w;
    y += high * Math.exp(-off * off) * Math.exp(-(((z - middle) / 1.5) ** 2));
  }
  // It has been pulled flat around the tear.
  const away = Math.hypot(x - TEAR[0], (z - TEAR[1]) * 0.8);
  const calm = 1 - Math.exp(-((away / 0.95) ** 4));
  y = 0.008 + (y - 0.008) * calm;
  const step = Math.min(1, Math.max(0, (-LOFT.hx + 0.6 - x) / 0.38));
  return y + (TABLE.top - LOFT.top + 0.022) * step * step * (3 - 2 * step);
}

const onSail = (u: number, v: number, out = 0): Vec3 => {
  const x = edge(v) + wide(v) * u;
  const z = along(v);
  return [x, LOFT.top + lift(x, z) + out, z];
};

/** Panels from the wide end to the tip, which has the colours of the rings. */
const PANELS: readonly (readonly [to: number, tint: Vec3])[] = [
  [0.09, SEA],
  [0.19, CANVAS],
  [0.3, [0.9, 0.86, 0.75]],
  [0.41, CANVAS],
  [0.52, [0.91, 0.87, 0.77]],
  [0.62, CANVAS],
  [0.7, [0.9, 0.86, 0.75]],
  [0.8, AMBER],
  [0.9, FLAME],
  [1, shade(FLAME, 0.86)],
];

/** Low floor with a sail of the turbine on it. Its long side runs along z. */
export function loftFloor(x: number, z: number): Piece {
  const { hx, hz, top } = LOFT;
  return {
    x,
    z,
    large: true,
    solid: { hx, hz, top, walkable: true },
    draw(d, rng) {
      // Long boards. Only their upper side is ever seen.
      const boards = 14;
      for (let k = 0; k < boards; k++) {
        d.use('beam', [1.14, 1.04, 0.86], 0.12, rng.next(), 0.95);
        const w = hx / boards;
        const at = -hx + w * 2 * k;
        d.quad(
          [at, top, -hz],
          [at, top, hz],
          [at + w * 2, top, hz],
          [at + w * 2, top, -hz],
          k * 0.7,
          k * 0.3,
        );
      }
      d.use('beam', [0.8, 0.68, 0.54], 0.12, 0.4);
      for (const s of [-1, 1]) {
        slab(d, 0, 0, s * (hz - 0.02), hx, top - 0.001, 0.02, 0, { bevel: 0 });
        slab(d, s * (hx - 0.02), 0, 0, 0.02, top - 0.001, hz - 0.04, 0, { bevel: 0 });
      }

      let from = 0;
      PANELS.forEach(([to, tint], k) => {
        const start = from;
        canvas(
          d,
          46,
          k === PANELS.length - 1 ? 6 : 5,
          (u, t) => onSail(1 - u, start + (to - start) * t),
          (u, t) => {
            const low = noise2(u * 5, (start + t) * 9, 3) * 0.05;
            return shade(tint, 1 + low);
          },
          { wide: 4, tall: 1, back: false },
        );
        // A seam lies over the edge of two panels.
        if (k > 0)
          canvas(
            d,
            46,
            1,
            (u, t) => onSail(1 - u, start - 0.0022 + 0.0044 * t, 0.004),
            shade(EDGE, 1.1),
            { wide: 4, tall: 0.04, back: false },
          );
        from = to;
      });
      hem(d);
      redThread(d);
      tear(d);
      // What was on the way when she knelt down
      floorCushion(d, 0.85, top + 0.012, 0.42, 0.21, SEA, 0.5, true, 0.05);
      sailTools(d, 0.62, top + 0.012, -1.35, 0.4);
      shears(d, 0.42, top + 0.014, 0.25, 2.2);
      for (const [u, v, turn, tint] of [
        [0.04, 0.03, 0.4, NAVY],
        [0.95, 0.04, 1.2, FLAME],
        [0.97, 0.33, 0.2, SEA],
        [0.03, 0.86, 1.5, AMBER],
        [0.94, 0.74, 0.9, NAVY],
      ] as const)
        weight(d, ...onSail(u, v), turn, tint);
    },
  };
}

/** Rope along the edge, and rings of brass that hold the sail on its frame. */
function hem(d: Draft): void {
  const line: Vec3[] = [];
  for (let k = 0; k <= 40; k++) line.push(onSail(0, k / 40, 0.008));
  for (let k = 1; k <= 8; k++) line.push(onSail(k / 8, 1, 0.008));
  for (let k = 39; k >= 0; k--) line.push(onSail(1, k / 40, 0.008));
  for (let k = 7; k >= 1; k--) line.push(onSail(k / 8, 0, 0.008));
  matt(d, shade(NAVY, 1.3));
  d.tube([...line, line[0]!], 0.014, 5);
  for (let k = 0; k < 18; k++) {
    const v = 0.03 + (k / 17) * 0.94;
    if (Math.abs(along(v) - TABLE.z) > 1.3) eyelet(d, ...onSail(0.022 + v * 0.05, v, 0.01), 0.028);
    eyelet(d, ...onSail(0.978 - v * 0.05, v, 0.01), 0.028);
  }
}

/** One red thread runs through every sail, from the wide end to the tip. */
function redThread(d: Draft): void {
  const at = (v: number): number =>
    (climb(v) + (wide(v) - climb(v)) * (0.3 + 0.05 * Math.sin(v * 5))) / wide(v);
  const line: Vec3[] = [];
  const steps = 150;
  for (let k = steps; k >= 0; k--) {
    const v = 0.012 + (k / steps) * 0.97;
    line.push(onSail(at(v) + (k % 2 ? 0.014 : -0.014) * (5 / (wide(v) + 1)), v, 0.006));
  }
  cloth(d, THREAD);
  d.tube(line, 0.0075, 3);
  // It leaves the sail and ends on its reel.
  const [x, , z] = line.at(-1)!;
  const y = LOFT.top + 0.008;
  d.tube(
    curve(
      [
        line.at(-1)!,
        [x + 0.25, y, z - 0.16],
        [x + 0.7, y, z - 0.05],
        [x + 0.95, y, z - 0.24],
        [x + 1.35, y, z - 0.12],
        [x + 1.5, y + 0.07, z - 0.17],
      ],
      26,
    ),
    0.0065,
    3,
  );
  const [rx, rz] = [x + 1.6, z - 0.17];
  wood(d, 0.5);
  for (const h of [0, 0.2])
    turned(
      d,
      rx,
      LOFT.top + h,
      rz,
      [
        [0.11, 0],
        [0.11, 0.022],
        [0, 0.024],
      ],
      14,
    );
  cloth(d, THREAD);
  turned(
    d,
    rx,
    LOFT.top,
    rz,
    [
      [0.075, 0.022],
      [0.092, 0.06],
      [0.094, 0.15],
      [0.078, 0.2],
    ],
    14,
  );
}

/** The tear in the middle. The floor shows below it, and threads still cross it. */
function tear(d: Draft): void {
  const [cx, cz] = TEAR;
  const y = LOFT.top + 0.02;
  const left: readonly Vec2[] = [
    [-0.01, -0.62],
    [-0.055, -0.46],
    [-0.04, -0.33],
    [-0.105, -0.2],
    [-0.09, -0.06],
    [-0.15, 0.05],
    [-0.1, 0.18],
    [-0.125, 0.3],
    [-0.05, 0.45],
    [0.02, 0.6],
  ];
  const right: readonly Vec2[] = [
    [-0.01, -0.62],
    [0.03, -0.45],
    [0.075, -0.32],
    [0.05, -0.18],
    [0.12, -0.05],
    [0.095, 0.08],
    [0.14, 0.2],
    [0.07, 0.32],
    [0.06, 0.46],
    [0.02, 0.6],
  ];
  d.use('beam', [0.5, 0.42, 0.32], 0.1, 0.4, 0.75);
  face(
    d,
    [...left, ...right.slice(1, -1).toReversed()].map(([a, b]): Vec3 => [cx + a, y, cz + b]),
    0,
    1,
    0,
  );
  // Both lips curl up, so the paler inside of the cloth shows.
  for (const [line, way] of [
    [left, -1],
    [right, 1],
  ] as const) {
    const points = curve(
      line.map(([a, b]): Vec3 => [cx + a, y, cz + b]),
      22,
    );
    canvas(
      d,
      22,
      3,
      (u, t) => {
        const [px, , pz] = points[Math.round(u * 22)]!;
        const open = Math.sin(u * Math.PI) ** 0.6;
        const bend = t * 2.1;
        return [
          px + way * open * (0.012 + 0.055 * (1 - Math.cos(bend))) * (0.8 + 0.3 * Math.sin(u * 17)),
          y + 0.002 + open * 0.06 * Math.sin(bend * 0.8),
          pz,
        ];
      },
      (_, t) => (t > 0.9 ? [0.98, 0.95, 0.88] : CANVAS),
      { wide: 1.2, tall: 0.1 },
    );
  }
  matt(d, [0.96, 0.93, 0.84]);
  for (let k = 0; k < 9; k++) {
    const i = 1 + (k % 8);
    const [a, b] = left[i]!;
    const [e, f] = right[i]!;
    if (k % 3 === 0)
      d.tube(
        [
          [cx + a, y + 0.02, cz + b],
          [cx + (a + e) / 2, y + 0.012, cz + (b + f) / 2 + 0.02],
          [cx + e, y + 0.02, cz + f],
        ],
        0.0032,
        3,
      );
    else
      d.tube(
        [
          [cx + a, y + 0.03, cz + b],
          [cx + a + 0.05, y + 0.05, cz + b + 0.03],
          [cx + a + 0.075, y + 0.01, cz + b + 0.05],
        ],
        0.0032,
        3,
      );
  }
  // Chalk around it, and a stroke for every day on which she has looked at it
  matt(d, [0.2, 0.42, 0.66]);
  const board: Board = { o: [cx, y - 0.004, cz], right: [0, 0, 1], up: [1, 0, 0] };
  const dash = Array.from({ length: 22 }, (_, k): Vec2[] => {
    const point = (t: number): Vec2 => [
      Math.cos((t / 22) * TAU) * 0.82,
      Math.sin((t / 22) * TAU) * (0.34 + 0.02 * Math.sin(t * 2)),
    ];
    return [point(k), point(k + 0.3), point(k + 0.6)];
  });
  strokes(d, board, dash, 0.0075);
  const days: Vec2[][] = [];
  for (let k = 0; k < 21; k++) {
    const group = Math.floor(k / 5);
    const left0 = -0.62 + group * 0.26;
    if (k % 5 === 4)
      days.push([
        [left0 - 0.02, 0.47],
        [left0 + 0.15, 0.56],
      ]);
    else
      days.push([
        [left0 + (k % 5) * 0.042, 0.45],
        [left0 + (k % 5) * 0.042 + 0.006, 0.58],
      ]);
  }
  strokes(d, board, days, 0.0065);
  for (const [a, b] of [
    [-0.24, -0.4],
    [0.22, -0.28],
    [-0.27, 0.22],
    [0.26, 0.4],
  ] as const) {
    matt(d, [0.7, 0.72, 0.74]);
    d.tube(
      [
        [cx + a, y - 0.01, cz + b],
        [cx + a + 0.02, y + 0.13, cz + b],
      ],
      0.004,
      4,
    );
    cloth(d, THREAD);
    flap(
      d,
      [cx + a + 0.02, y + 0.13, cz + b],
      [cx + a + 0.014, y + 0.085, cz + b],
      [cx + a + 0.02, y + 0.105, cz + b + 0.075],
    );
  }
}

/** Long table behind the floor. The sail comes up over its edge and runs through the machine. */
export function sailTable(x: number, z: number): Piece {
  const { hx, hz, top } = TABLE;
  return {
    x,
    z,
    large: true,
    solid: { hx, hz, top },
    more: [{ x: -0.72, z: 0.05, hx: 0.15, hz: 0.15, top: 0.46, walkable: true }],
    glow: { x: -0.1, y: 1.45, z: 0.1, power: 2 },
    draw(d, rng) {
      benchAt(d, hx, hz, top, 1);
      stoolAt(d, -0.72, 0.05, 0.46, SEA);
      posed(
        d,
        [-0.12, top, 0.05],
        [1, 0, 0],
        UP,
        (own) => sewingMachine(own, 0, 0, 0, Math.PI),
        1.3,
      );
      const rack = d.at(0.12, top, 1.35, 0);
      coneRack(rack, 0.6, 3, RAINBOW);
      armLamp(d, -0.3, top, -0.55, 0.3, FLAME);
      // Pieces that are next, and what holds them together
      let y = top;
      for (const [k, tint] of [CANVAS, AMBER, CANVAS, SEA, FLAME].entries()) {
        cloth(d, tint, k === 3);
        const tall = 0.028 + 0.012 * (k % 2);
        slab(
          d,
          0.04,
          y,
          -1.62,
          0.24 - k * 0.012,
          y + tall,
          0.3 - k * 0.01,
          rng.range(-0.06, 0.06),
          {
            bevel: 0.012,
          },
        );
        y += tall;
      }
      shears(d, 0.05, top + 0.004, -0.98, 1.2);
      sailTools(d, -0.12, top, -1.12, 1.6);
      mug(d, -0.28, top, 0.5, AMBER);
      for (let k = 0; k < 5; k++)
        spool(d, -0.32 + (k % 2) * 0.05, top, 0.72 + k * 0.05, RAINBOW[(k * 3 + 2) % 13]!);
      cone(d, -0.24, top, -0.3, THREAD, 1.1);
      for (let k = 0; k < 6; k++)
        roll(
          d,
          -0.2 + (k % 3) * 0.19,
          0.225 + (k > 2 ? 0.15 : 0),
          0.55,
          0.082,
          0.95,
          RAINBOW[(k * 5 + 3) % 13]!,
          k % 2 === 1,
        );
    },
  };
}
