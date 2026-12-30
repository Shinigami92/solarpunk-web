import { basket, orb, rod, slab, steel, strokes } from '../../street/craft.ts';
import { bookStack } from '../../street/goods.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { curve, disc, face, hoop, lathe, TAU } from '../../street/shapes.ts';
import { chair } from '../../street/small.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { matt, glaze } from './study-animals.ts';
import { INK, lying, onBoard, sheet, drawing, scribble } from './study-paper.ts';
import { rivers } from './study-delta.ts';

/** The desk with its maps, its microscope and everything to write and draw with. */

/** Round end of a tube that looks along x. */
export function lens(d: Draft, x: number, y: number, z: number, r: number, way = 1): void {
  const points = Array.from({ length: 16 }, (_, i): Vec3 => {
    const a = (i / 16) * TAU;
    return [x, y + Math.sin(a) * r, z + Math.cos(a) * r];
  });
  face(d, points, way, 0, 0);
}

function microscope(d: Draft): void {
  matt(d, [0.04, 0.07, 0.07]);
  slab(d, 0.02, 0, 0, 0.085, 0.025, 0.06, 0, { bevel: 0.008 });
  slab(d, -0.045, 0.025, 0, 0.02, 0.12, 0.022, 0, { bevel: 0.005 });
  d.tube(
    curve(
      [
        [-0.045, 0.1, 0],
        [-0.075, 0.19, 0],
        [-0.055, 0.28, 0],
        [0.01, 0.315, 0],
      ],
      8,
    ),
    0.018,
    8,
  );
  slab(d, 0.03, 0.128, 0, 0.055, 0.137, 0.055, 0, { bevel: 0.003 });
  brass(d);
  const [a, b]: [Vec3, Vec3] = [
    [0.03, 0.225, 0],
    [-0.045, 0.405, 0],
  ];
  d.tube([a, b], 0.017, 12);
  d.tube([b, [-0.058, 0.436, 0]], 0.021, 12);
  d.tube(
    [
      [0.03, 0.235, 0],
      [0.034, 0.2, 0],
      [0.036, 0.16, 0],
    ],
    (t) => 0.021 - 0.014 * t,
    10,
  );
  d.tube(
    [
      [0.03, 0.225, 0],
      [0.062, 0.18, 0.012],
    ],
    (t) => 0.012 - 0.004 * t,
    8,
  );
  for (const s of [-1, 1])
    d.tube(
      [
        [-0.062, 0.17, s * 0.018],
        [-0.062, 0.17, s * 0.04],
      ],
      0.019,
      12,
    );
  glaze(d, [0.7, 0.85, 0.88]);
  disc(d, 0.03, 0.032, 0, 0.02, 12);
  slab(d, 0.036, 0.138, 0.005, 0.01, 0.14, 0.034, 0, { bevel: 0 });
  glaze(d, [0.02, 0.02, 0.03]);
  orb(d, -0.057, 0.435, 0, 0.016, { tall: 0.5, sides: 9, rows: 4 });
}

/** Lamp with a jointed arm and a shade of glazed clay. */
function armLamp(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const own = d.at(x, y, z, turn);
  brass(own);
  lathe(
    own,
    0,
    0,
    [
      [0.085, 0],
      [0.083, 0.016],
      [0.02, 0.028],
      [0.012, 0.05],
    ],
    16,
    { plain: true },
  );
  own.tube(
    [
      [0, 0.04, 0],
      [-0.09, 0.26, 0],
    ],
    0.008,
    6,
  );
  own.tube(
    [
      [-0.09, 0.26, 0],
      [0.13, 0.42, 0],
    ],
    0.008,
    6,
  );
  orb(own, -0.09, 0.26, 0, 0.015, { sides: 8, rows: 5 });
  orb(own, 0.13, 0.42, 0, 0.015, { sides: 8, rows: 5 });
  glaze(own, tint);
  lathe(
    own,
    0.15,
    0,
    [
      [0.088, 0.33],
      [0.07, 0.38],
      [0.03, 0.425],
      [0.012, 0.44],
    ],
    18,
    { plain: true },
  );
  own.use('emissive', [1, 0.86, 0.66], 0, 0.3);
  lathe(
    own,
    0.15,
    0,
    [
      [0.012, 0.436],
      [0.028, 0.421],
      [0.067, 0.376],
      [0.085, 0.33],
    ],
    18,
    { plain: true },
  );
  glow(own);
  orb(own, 0.15, 0.37, 0, 0.024, { sides: 9, rows: 6 });
}

function mug(d: Draft, x: number, y: number, z: number, tint: Vec3): void {
  glaze(d, tint);
  lathe(
    d,
    x,
    z,
    [
      [0.034, y],
      [0.039, y + 0.008],
      [0.04, y + 0.085],
      [0.036, y + 0.086],
      [0.034, y + 0.03],
    ],
    14,
    { plain: true },
  );
  d.tube(
    [
      [x, y + 0.07, z + 0.036],
      [x, y + 0.066, z + 0.064],
      [x, y + 0.03, z + 0.062],
      [x, y + 0.022, z + 0.037],
    ],
    0.0055,
    5,
  );
  glaze(d, [0.2, 0.1, 0.04]);
  disc(d, x, y + 0.07, z, 0.0355, 12);
}

/** Pencils and brushes in a jar. */
export function pencils(d: Draft, rng: Random, x: number, y: number, z: number): void {
  glaze(d, [0.86, 0.84, 0.76]);
  lathe(
    d,
    x,
    z,
    [
      [0.036, y],
      [0.042, y + 0.01],
      [0.042, y + 0.11],
      [0.038, y + 0.11],
      [0.036, y + 0.02],
    ],
    14,
    { plain: true },
  );
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const long = rng.range(0.16, 0.21);
    const top: Vec3 = [x + c * 0.045, y + long, z + s * 0.045];
    matt(
      d,
      rng.pick([
        [0.86, 0.3, 0.12],
        [0.1, 0.35, 0.42],
        [0.92, 0.66, 0.14],
        [0.6, 0.42, 0.26],
      ] as const),
    );
    d.tube([[x + c * 0.012, y + 0.02, z + s * 0.012], top], 0.0036, 5);
    matt(d, [0.12, 0.09, 0.07]);
    d.tube(
      [top, [top[0] + c * 0.005, top[1] + 0.022, top[2] + s * 0.005]],
      (t) => 0.0042 * (1 - t * 0.8),
      5,
    );
  }
}

/** Map of the delta with its folds, a grid and notes. */
function chart(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  turn: number,
  wide: number,
  high: number,
): void {
  const b = lying(x, y, z, turn);
  const at = onBoard(b);
  // The ends of the sheet still want to roll up.
  const curl = (px: number): number =>
    0.002 + 0.035 * Math.max(0, Math.abs(px / wide) * 2 - 0.82) ** 1.5 * 5;
  matt(d, [1, 1, 1]);
  const n = 16;
  const sheets = (under: boolean): void =>
    d.grid(
      n,
      6,
      false,
      (i, j, p) => {
        const px = ((under ? n - i : i) / n - 0.5) * wide;
        p.set(at(px, (j / 6 - 0.5) * high, curl(px) - (under ? 0.001 : 0)));
        p[3] = i * 0.05;
        p[4] = j * 0.05;
      },
      (i, j) =>
        j === 0 ? [0.5, 0.68, 0.72] : (i + j) % 2 ? [0.9, 0.87, 0.74] : [0.84, 0.84, 0.68],
    );
  sheets(false);
  sheets(true);
  rivers(
    d,
    wide * 0.9,
    high * 0.92,
    (px, py) => at(px, py, curl(px) + 0.0015),
    [0.12, 0.42, 0.56],
    12,
  );
  matt(d, INK);
  const o = at(0, 0, 0.003);
  strokes(
    d,
    { ...b, o },
    [
      ...scribble(rng, -wide * 0.36, high * 0.38, wide * 0.24, 0.02),
      ...scribble(rng, wide * 0.1, -high * 0.16, wide * 0.2, 0.012),
      ...scribble(rng, -wide * 0.34, -high * 0.05, wide * 0.16, 0.012),
    ],
    0.0012,
  );
  matt(d, [0.8, 0.16, 0.08]);
  strokes(
    d,
    { ...b, o },
    [
      [
        [-0.18, -0.1],
        [-0.05, 0.02],
        [0.1, -0.02],
        [0.24, 0.12],
      ],
      [
        [-0.2, -0.08],
        [-0.16, -0.12],
      ],
      [
        [-0.2, -0.12],
        [-0.16, -0.08],
      ],
    ],
    0.002,
  );
}

/** The large desk. Whoever works at it sits at the back and looks along x. */
export function desk(x: number, z: number, turn: number, seat: Vec3): Piece {
  const [hx, hz, top] = [0.54, 1.2, 0.77];
  return {
    x,
    z,
    turn,
    solid: { hx, hz, top },
    more: [{ x: -0.93, z: -0.1, hx: 0.2, hz: 0.2, top: 0.86 }],
    glow: { x: 0.12, y: 1.15, z: 0.62, power: 0.9 },
    draw(d, rng) {
      wood(d, 0.2);
      slab(d, 0, top - 0.045, 0, hx, top, hz, 0, { bevel: 0.012 });
      wood(d, 0.6);
      for (const s of [-1, 1]) {
        slab(d, 0.02, 0.06, s * (hz - 0.28), hx - 0.1, top - 0.045, 0.23, 0, { bevel: 0.006 });
        slab(d, 0.02, 0, s * (hz - 0.28), hx - 0.13, 0.06, 0.2);
        for (let k = 0; k < 3; k++) {
          d.use('timber', [0.6, 1.25, 1.45], 0.1, 0.2 + k * 0.25);
          const y = 0.1 + k * 0.205;
          slab(d, -hx + 0.115, y, s * (hz - 0.28), 0.008, y + 0.185, 0.21, 0, { bevel: 0.004 });
          slab(d, hx - 0.075, y, s * (hz - 0.28), 0.008, y + 0.185, 0.21, 0, { bevel: 0.004 });
          brass(d);
          orb(d, -hx + 0.098, y + 0.095, s * (hz - 0.28), 0.013, { sides: 7, rows: 4 });
        }
      }
      d.use('beam', [0.86, 0.66, 0.47], 0.12, 0.6);
      slab(d, hx - 0.09, 0.3, 0, 0.012, top - 0.045, hz - 0.5);
      chair(d.at(-0.93, 0, -0.1, 0), 0, 0.12, [0.62, 0.42, 0.26], seat);

      chart(d, rng, 0.06, top, -0.16, 0.05, 1.05, 0.72);
      microscope(d.at(-0.1, top, 0.78, 2.5));
      armLamp(d, 0.34, top, 0.72, 2.6, [0.1, 0.42, 0.4]);
      pencils(d, rng, 0.4, top, 0.42);
      mug(d, -0.32, top, 0.44, [0.86, 0.4, 0.2]);
      bookStack(d, rng, 0.34, top, -0.98, 5);
      // Drawings that are still wet, with the box of colours
      for (const [k, [a, b, t, sketch]] of (
        [
          [-0.2, -0.92, -0.12, 'kingfisher'],
          [-0.02, -0.8, 0.14, 'dragonfly'],
          [-0.33, -0.72, 0.05, 'frog'],
        ] as const
      ).entries()) {
        const board = lying(a, top + 0.004 + k * 0.004, b, t);
        sheet(d, board, 0.23, 0.31, [0.96, 0.94, 0.87]);
        const small = sketch === 'dragonfly' ? 0.2 : 0.17;
        drawing(d, board, sketch, small, {
          y: sketch === 'dragonfly' ? -0.08 : -0.06,
          half: 0.0009,
        });
      }
      steel(d);
      slab(d, -0.38, top, 0.16, 0.05, top + 0.012, 0.11, 0.2, { bevel: 0.003 });
      for (let k = 0; k < 10; k++) {
        glaze(
          d,
          rng.pick([
            [0.1, 0.3, 0.6],
            [0.8, 0.2, 0.1],
            [0.9, 0.7, 0.15],
            [0.16, 0.42, 0.14],
            [0.4, 0.2, 0.1],
          ] as const),
        );
        const [a, b] = [(k % 2) * 0.034 - 0.017, Math.floor(k / 2) * 0.036 - 0.072];
        const [c, s] = [Math.cos(0.2), Math.sin(0.2)];
        slab(
          d,
          -0.38 + a * c - b * s,
          top + 0.012,
          0.16 + a * s + b * c,
          0.013,
          top + 0.015,
          0.014,
          0.2,
          { bevel: 0 },
        );
      }
      // Magnifier on the map
      brass(d);
      d.tube(hoop(0.12, top + 0.012, 0.12, 0.05, 20), 0.005, 6);
      glaze(d, [0.72, 0.82, 0.78]);
      disc(d, 0.12, top + 0.01, 0.12, 0.047, 16);
      wood(d, 0.4);
      rod(d, [0.155, top + 0.012, 0.157], [0.24, top + 0.012, 0.25], 0.0085, 7);
    },
  };
}

/** Basket with rolled maps. */
export function mapBin(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.16, hz: 0.16, top: 0.75 },
    draw(d, rng) {
      basket(d, 0, 0, 0, 0.15, 0.175, 0.42, { sides: 16, rows: 6 });
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const q = k === 0 ? 0 : 0.09;
        const top: Vec3 = [c * (q + 0.05), rng.range(0.62, 0.85), s * (q + 0.05)];
        matt(d, k % 3 ? [0.92, 0.86, 0.7] : [0.5, 0.66, 0.68]);
        d.tube([[c * q * 0.6, 0.05, s * q * 0.6], top], 0.027, 9);
        matt(d, [0.45, 0.38, 0.28]);
        disc(d, top[0], top[1] - 0.004, top[2], 0.0255, 9);
      }
    },
  };
}
