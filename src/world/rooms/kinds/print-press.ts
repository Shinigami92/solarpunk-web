import type { Random } from '../../random.ts';
import { leather, orb, piece, plank, rod, slab } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, drawLeaf, face, hoop, lathe, pole, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { flat, lie, matt, onWallRound, shade, turned } from './home-things.ts';
import { BLACK, feastPoster, inkOn, PAGE, RED, stack, WALNUT } from './print-paper.ts';
import { chase, letterBlock } from './print-type.ts';
import { cut, onTable, onWall, posed, shift } from './workshop-things.ts';

/** The presses, and everything that brings ink to them. */

export const cast = (d: Draft, tone = 1): void =>
  void d.use('iron', [0.4 * tone, 0.45 * tone, 0.45 * tone], 0.15, 0.4);
export const polished = (d: Draft): void => void d.use('iron', [1.7, 1.72, 1.74], 0.1, 0.4);

/**
 * Hand press of cast iron: a lever moves the plate down, and a crank rolls the bed below it. The bed
 * looks along x, and who prints stands at -z.
 */
export function handPress(x: number, z: number, turn: number): Piece {
  const w = 0.46;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.24, hz: w + 0.12, top: 2.4 },
    more: [{ x: 0.98, z: 0, hx: 0.9, hz: 0.38, top: 0.95 }],
    draw(d) {
      cast(d);
      for (const s of [-1, 1]) {
        // Feet like those of a lion
        d.tube(
          curve(
            [
              [-0.44, 0.05, s * w],
              [-0.3, 0.1, s * w],
              [-0.12, 0.27, s * w],
              [0, 0.31, s * w],
              [0.12, 0.27, s * w],
              [0.3, 0.1, s * w],
              [0.44, 0.05, s * w],
            ],
            14,
          ),
          (t) => 0.046 + 0.03 * Math.sin(Math.PI * t),
          9,
        );
        for (const a of [-1, 1]) {
          orb(d, a * 0.44, 0.045, s * w, 0.065, { tall: 0.7, sides: 9, rows: 5 });
          for (const b of [-0.035, 0, 0.035])
            orb(d, a * 0.495, 0.026, s * w + b, 0.026, { sides: 6, rows: 4 });
        }
        lathe(
          d,
          0,
          s * w,
          [
            [0.1, 0.26],
            [0.105, 0.34],
            [0.075, 0.42],
            [0.07, 0.5],
            [0.064, 1.02],
            [0.058, 1.6],
            [0.072, 1.66],
            [0.1, 1.72],
            [0.1, 1.79],
          ],
          16,
          { plain: true, shape: (a, t) => 1 + (t > 0.35 && t < 0.8 ? 0.05 * Math.cos(a * 8) : 0) },
        );
        brass(d);
        for (const y of [0.45, 1.62])
          turned(
            d,
            0,
            y,
            s * w,
            [
              [0.074, -0.018],
              [0.09, -0.008],
              [0.09, 0.008],
              [0.074, 0.018],
            ],
            16,
          );
        cast(d);
      }
      slab(d, 0, 0.27, 0, 0.09, 0.42, w, 0, { bevel: 0.02 });
      // The head, with its crest
      const crest: Vec2[] = [
        [-0.57, 0],
        [0.57, 0],
        [0.6, 0.05],
        [0.58, 0.14],
        [0.46, 0.18],
        [0.36, 0.2],
        [0.27, 0.29],
        [0.14, 0.36],
        [0, 0.38],
        [-0.14, 0.36],
        [-0.27, 0.29],
        [-0.36, 0.2],
        [-0.46, 0.18],
        [-0.58, 0.14],
        [-0.6, 0.05],
      ];
      cut(d, onWall(-0.1, 1.76, 0), crest, 0.2, { bevel: 0.018, back: true });
      const front = onWall(0.101, 1.76, 0);
      const line = (points: Vec2[], r: number): void =>
        d.tube(
          curve(
            points.map(([u, v]) => shift(front, u, v, 0.003).o),
            10,
          ),
          r,
          5,
        );
      brass(d);
      for (const s of [-1, 1]) {
        line(
          [
            [s * 0.14, 0.1],
            [s * 0.24, 0.2],
            [s * 0.36, 0.13],
            [s * 0.44, 0.06],
            [s * 0.52, 0.09],
            [s * 0.5, 0.13],
            [s * 0.46, 0.11],
          ],
          0.009,
        );
        line(
          [
            [s * 0.1, 0.27],
            [s * 0.2, 0.24],
            [s * 0.28, 0.2],
          ],
          0.007,
        );
      }
      // Sun in the middle of the head
      onWallRound(
        d,
        0.1,
        1.93,
        0,
        [
          [0.1, 0],
          [0.1, 0.012],
          [0.08, 0.02],
          [0.066, 0.012],
          [0.05, 0.026],
          [0, 0.034],
        ],
        20,
      );
      // It wears a flower where others have an eagle.
      turned(
        d,
        0,
        2.12,
        0,
        [
          [0.09, 0],
          [0.075, 0.03],
          [0.03, 0.05],
          [0.026, 0.09],
          [0.05, 0.13],
          [0.02, 0.17],
        ],
        14,
      );
      const petal = (): void => void d.use('brass', [1, 0.8, 0.5], 0.1, 0.3);
      for (const [count, long, rise, tip, from] of [
        [9, 0.3, 0.09, 0.07, 0],
        [7, 0.2, 0.1, 0.17, 0.3],
      ] as const)
        for (let k = 0; k < count; k++) {
          const angle = from + (k / count) * TAU;
          drawLeaf(
            d,
            {
              x: Math.cos(angle) * 0.02,
              y: 2.26,
              z: Math.sin(angle) * 0.02,
              angle,
              length: long,
              width: long * 0.5,
              rise,
              tip,
            },
            4,
            6,
            0.004,
            petal,
            petal,
          );
        }
      d.use('brass', [1, 0.62, 0.34], 0.1, 0.3);
      orb(d, 0, 2.3, 0, 0.05, { sides: 10, rows: 6 });

      // Spindle and plate
      polished(d);
      lathe(
        d,
        0,
        0,
        [
          [0.042, 1.06],
          [0.042, 1.76],
        ],
        12,
        { plain: true },
      );
      cast(d);
      lathe(
        d,
        0,
        0,
        [
          [0.13, 1.055],
          [0.12, 1.1],
          [0.06, 1.14],
          [0.055, 1.2],
        ],
        14,
        { plain: true },
      );
      lathe(
        d,
        0,
        0,
        [
          [0.055, 1.32],
          [0.085, 1.34],
          [0.085, 1.45],
          [0.055, 1.47],
        ],
        14,
        { plain: true },
      );
      slab(d, 0, 0.985, 0, 0.25, 1.05, 0.36, 0, { bevel: 0.012 });
      for (const s of [-1, 1]) {
        for (const a of [-1, 1])
          plank(d, [a * 0.2, 1.06, s * 0.3], [a * 0.04, 1.1, s * 0.05], 0.035, 0.05, [0, 1, 0]);
        polished(d);
        rod(d, [0, 1.05, s * 0.27], [0, 1.78, s * 0.27], 0.011, 6);
        cast(d);
      }
      // The lever rests at its side.
      polished(d);
      d.tube(
        curve(
          [
            [0.07, 1.395, 0],
            [0.24, 1.39, -0.12],
            [0.31, 1.36, -0.36],
            [0.33, 1.34, -0.56],
          ],
          10,
        ),
        (t) => 0.021 - 0.005 * t,
        8,
      );
      wood(d, 0.2);
      rod(d, [0.33, 1.34, -0.54], [0.345, 1.328, -0.73], 0.022, 8);

      // Rails, crank and bed
      polished(d);
      for (const s of [-1, 1]) slab(d, 0.62, 0.775, s * 0.2, 1.24, 0.83, 0.02, 0, flat);
      cast(d);
      for (const a of [-0.58, 1.82]) slab(d, a, 0.765, 0, 0.03, 0.835, 0.24);
      for (const s of [-1, 1])
        d.tube(
          curve(
            [
              [1.78, 0.77, s * 0.18],
              [1.74, 0.55, s * 0.13],
              [1.78, 0.25, s * 0.14],
              [1.84, 0.02, s * 0.25],
            ],
            8,
          ),
          (t) => 0.032 - 0.008 * Math.sin(t * Math.PI),
          7,
        );
      rod(d, [1.75, 0.42, -0.14], [1.75, 0.42, 0.14], 0.014, 6);
      rod(d, [0.52, 0.69, -0.46], [0.52, 0.69, 0.24], 0.017, 7);
      rod(d, [0.52, 0.69, -0.16], [0.52, 0.69, 0.16], 0.055, 12);
      d.tube(
        curve(
          [
            [0.52, 0.69, -0.45],
            [0.6, 0.66, -0.46],
            [0.66, 0.55, -0.46],
            [0.73, 0.52, -0.46],
          ],
          7,
        ),
        0.016,
        6,
      );
      wood(d, 0.2);
      rod(d, [0.73, 0.52, -0.45], [0.73, 0.52, -0.6], 0.02, 8);
      leather(d);
      plank(d, [0.52, 0.744, -0.05], [1.45, 0.79, -0.05], 0.05, 0.005, [0, 1, 0], flat);
      plank(d, [0.52, 0.64, 0.06], [-0.5, 0.79, 0.06], 0.05, 0.005, [0, 1, 0], flat);
      cast(d, 0.85);
      slab(d, 1.02, 0.832, 0, 0.45, 0.885, 0.345, 0, { bevel: 0.008 });

      // The block for the poster, which carries it the wrong way round
      const bed: Board = { o: [1.0, 0.886, 0], right: [0, 0, 1], up: [-1, 0, 0] };
      const seen: Board = { o: bed.o, right: [0, 0, -1], up: [-1, 0, 0] };
      d.out.detail(() => {
        chase(d, seen, 0.28, 0.38);
        d.use('beam', [0.7, 0.5, 0.33], 0.2, 0.4);
        piece(d, shift(seen, 0, 0.06, 0.012).o, seen.right, seen.up, [0.25, 0.27, 0.012]);
        const o = shift(seen, 0, 0.03, 0.0245).o;
        const p = inkOn(d, { ...seen, o }, 0.86, 0.0012);
        p.oval(RED, 0, 0.1, 0.22, 0.22, 0, 24);
        for (let k = 0; k < 11; k++) {
          const a = (k / 11) * TAU;
          p.line(
            shade(RED, 0.45),
            [
              [Math.cos(a) * 0.07, 0.1 + Math.sin(a) * 0.07],
              [Math.cos(a) * 0.21, 0.1 + Math.sin(a) * 0.21],
            ],
            0.006,
          );
        }
        for (const [k, letter] of ['T', 'S', 'E', 'O'].entries())
          letterBlock(d, shift(seen, -0.18 + k * 0.12, -0.29), letter, [0.11, 0.13], {
            thick: 0.024,
            tone: 0.6,
          });
      });

      // The lid is open and holds the poster that has just been printed.
      const [c, s] = [Math.cos(1.02), Math.sin(1.02)];
      const inner: Board = {
        o: [1.47 + c * 0.45, 0.9 + s * 0.45, 0],
        right: [0, 0, 1],
        up: [c, s, 0],
      };
      const outer: Board = { o: shift(inner, 0, 0, -0.012).o, right: [0, 0, -1], up: [c, s, 0] };
      cast(d);
      for (const e of [-1, 1]) {
        piece(d, shift(inner, e * 0.33, 0, -0.006).o, [c, s, 0], [0, 0, 1], [0.45, 0.014, 0.011]);
        piece(d, shift(inner, 0, e * 0.44, -0.006).o, [0, 0, 1], [c, s, 0], [0.33, 0.014, 0.011]);
      }
      const skin = (b: Board, tint: Vec3): void => {
        matt(d, tint);
        d.quad(
          shift(b, -0.32, -0.43).o,
          shift(b, 0.32, -0.43).o,
          shift(b, 0.32, 0.43).o,
          shift(b, -0.32, 0.43).o,
        );
      };
      skin(inner, [0.72, 0.6, 0.42]);
      skin(outer, [0.66, 0.54, 0.36]);
      feastPoster(inkOn(d, shift(inner, 0, 0, 0.001), 0.92), 0);
    },
  };
}

/** Spots of ink on the floor that no broom has ever got out. */
export function blots(x: number, z: number, reach: number, count: number): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      for (let k = 0; k < count; k++) {
        const a = k * 2.4 + rng.range(0, 0.5);
        const q = reach * Math.sqrt((k + 0.4) / count);
        const r = rng.range(0.012, 0.075) * (k % 4 === 0 ? 1.7 : 1);
        matt(d, shade(k % 3 ? BLACK : WALNUT, rng.range(1.2, 2.4)));
        const n = 9;
        const phase = rng.range(0, 6);
        face(
          d,
          Array.from({ length: n }, (_, i): Vec3 => {
            const t = (i / n) * TAU;
            const w = r * (1 + 0.28 * Math.sin(t * 3 + phase));
            return [Math.cos(a) * q + Math.cos(t) * w, 0.0035, Math.sin(a) * q + Math.sin(t) * w];
          }),
          0,
          1,
          0,
        );
      }
    },
  };
}

/** Roller with a handle. The roller lies along z, and the handle points against x. */
export function brayer(d: Draft, wide: number, ink: Vec3, r = 0.03): void {
  matt(d, ink);
  rod(d, [0, r, -wide / 2], [0, r, wide / 2], r, 12);
  polished(d);
  for (const s of [-1, 1])
    d.tube(
      [
        [0, r, s * (wide / 2 + 0.008)],
        [-0.05, r + 0.012, s * (wide / 2 + 0.008)],
        [-0.075, r + 0.02, s * 0.01],
        [-0.1, r + 0.024, 0],
      ],
      0.005,
      5,
    );
  wood(d, 0.6);
  posed(d, [-0.09, r + 0.022, 0], [0, 1, 0], [-0.995, 0.09, 0], (own) =>
    lathe(
      own,
      0,
      0,
      [
        [0.01, 0],
        [0.017, 0.03],
        [0.014, 0.08],
        [0.018, 0.12],
        [0, 0.135],
      ],
      8,
      { plain: true },
    ),
  );
}

/** Tin with a lid, or open with a knife in it. */
export function tin(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tall: number,
  tint: Vec3,
  open = false,
): void {
  d.use('ceramic', tint, 0.1, 0.3);
  turned(
    d,
    x,
    y,
    z,
    [
      [r, 0],
      [r, tall],
      [r * 0.92, tall],
      ...(open
        ? ([[r * 0.92, tall * 0.8]] as const)
        : ([
            [r * 0.9, tall - 0.004],
            [0, tall - 0.004],
          ] as const)),
    ],
    11,
  );
  matt(d, BLACK);
  if (open)
    turned(
      d,
      x,
      y,
      z,
      [
        [r * 0.93, tall * 0.8],
        [0, tall * 0.8],
      ],
      11,
    );
  matt(d, PAGE);
  turned(
    d,
    x,
    y,
    z,
    [
      [r + 0.001, tall * 0.28],
      [r + 0.001, tall * 0.68],
    ],
    11,
  );
  if (!open) return;
  polished(d);
  rod(d, [x + r * 0.3, y + tall * 0.6, z], [x - r * 1.1, y + tall * 1.7, z + r * 0.5], 0.006, 5);
}

/** Table with a stone on which the ink is rolled out until it is as thin as a breath. */
export function inkTable(x: number, z: number, turn: number): Piece {
  const [hx, hz, top] = [0.34, 0.6, 0.88];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top },
    draw(d, rng) {
      d.use('beam', [0.44, 0.31, 0.22], 0.2, 0.3);
      slab(d, 0, top - 0.09, 0, hx, top - 0.05, hz, 0, { bevel: 0.006 });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * (hx - 0.05), 0, b * (hz - 0.05), 0.028, top - 0.09, 0.028, 0, flat);
      slab(d, 0, 0.2, 0, hx - 0.03, 0.225, hz - 0.03, 0, flat);
      d.use('plaster', [0.82, 0.82, 0.78], 0.1, 0.3);
      slab(d, 0, top - 0.05, 0, hx - 0.015, top, hz - 0.015, 0, { bevel: 0.01 });
      d.out.detail(() => {
        const film = (
          tint: Vec3,
          a: number,
          b: number,
          sx: number,
          sz: number,
          tilt: number,
        ): void => {
          d.use('ceramic', tint, 0, 0.3);
          lie(d, a, top + 0.0015, b, sx, sz, tilt);
          matt(d, shade(tint, 1.7));
          for (let k = 0; k < 4; k++)
            lie(
              d,
              a + sx * (0.55 + k * 0.22),
              top + 0.0022,
              b + (k - 1.5) * sz * 0.4,
              0.05,
              0.012,
              tilt,
            );
        };
        film(BLACK, -0.02, -0.26, 0.17, 0.15, 0.03);
        film(RED, 0.0, 0.2, 0.15, 0.1, -0.05);
        brayer(d.at(0.02, top + 0.002, -0.26, 0.12), 0.26, BLACK, 0.036);
        brayer(d.at(0.1, top + 0.002, 0.2, 2.8), 0.16, shade(RED, 0.8));
        for (const [k, b] of [-0.5, 0.42, 0.52].entries())
          tin(d, -0.22 + k * 0.05, top, b, 0.05, 0.075, [WALNUT, RED, BLACK][k]!, k < 2);
        polished(d);
        slab(d, 0.2, top, 0.42, 0.075, top + 0.003, 0.02, 0.4, flat);
        wood(d, 0.3);
        slab(d, 0.31, top, 0.465, 0.045, top + 0.02, 0.014, 0.4, { bevel: 0.005 });
        // Rags
        for (let k = 0; k < 3; k++) {
          d.use('fabric', [PAGE, [0.4, 0.45, 0.5], [0.6, 0.3, 0.24]][k] as Vec3, 0.1, 0.05);
          slab(d, 0.02, 0.225 + k * 0.03, 0.3, 0.13, 0.253 + k * 0.03, 0.12, 0.1 * k, {
            bevel: 0.012,
          });
        }
        for (let k = 0; k < 4; k++)
          tin(
            d,
            0.02 + (k % 2) * 0.13 - 0.06,
            0.225,
            -0.42 + k * 0.14,
            0.055,
            0.1,
            [BLACK, WALNUT, RED, [0.2, 0.36, 0.4] as Vec3][k]!,
          );
        stack(d, rng, [0, 0.225, 0.02], [0.14, 0.1], 0.06);
      });
    },
  };
}

/** Rollers of all sizes that hang on a rail, so that they stay round. */
export function rollerRail(x: number, y: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.016, -0.04, 0, 0.016, 0.04, half, 0, { bevel: 0.005 });
      const count = Math.floor((half * 2) / 0.24);
      for (let k = 0; k < count; k++) {
        const b = half - ((k + 0.5) / count) * half * 2;
        brass(d);
        rod(d, [0.03, 0.01, b], [0.075, 0.02, b], 0.006, 5);
        const ink = [BLACK, WALNUT, RED, BLACK, [0.13, 0.27, 0.36] as Vec3][k % 5]!;
        // The handle points up.
        posed(d, [0.055, -0.26, b], [0, -1, 0], [1, 0, 0], (own) =>
          brayer(own, rng.pick([0.12, 0.16, 0.2]), ink, 0.026 + (k % 3) * 0.006),
        );
      }
    },
  };
}

/** Cutter for whole piles of paper. A wheel turns the blade down. It looks along x. */
export function guillotine(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.42, hz: 0.46, top: 1.6 },
    draw(d, rng) {
      cast(d, 1.3);
      for (const s of [-1, 1]) {
        plank(d, [0.3, 0, s * 0.38], [0.12, 0.8, s * 0.36], 0.09, 0.05, [0, 0, 1]);
        plank(d, [-0.3, 0, s * 0.38], [-0.12, 0.8, s * 0.36], 0.09, 0.05, [0, 0, 1]);
        slab(d, 0, 0.8, s * 0.39, 0.05, 1.32, 0.035);
      }
      slab(d, 0, 0.24, 0, 0.03, 0.3, 0.37);
      slab(d, 0, 0.78, 0, 0.4, 0.825, 0.4, 0, { bevel: 0.01 });
      slab(d, 0, 1.28, 0, 0.06, 1.38, 0.43, 0, { bevel: 0.015 });
      polished(d);
      slab(d, 0.045, 1.05, 0, 0.008, 1.22, 0.35, 0, flat);
      lathe(
        d,
        0,
        0,
        [
          [0.022, 1.02],
          [0.022, 1.6],
        ],
        8,
        { plain: true },
      );
      cast(d, 1.3);
      slab(d, -0.02, 0.985, 0, 0.05, 1.03, 0.34);
      d.use('ceramic', [0.6, 0.12, 0.07], 0.1, 0.3);
      d.tube(hoop(0, 1.58, 0, 0.25, 22), 0.016, 6);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        rod(d, [0, 1.56, 0], [Math.cos(a) * 0.25, 1.58, Math.sin(a) * 0.25], 0.011, 5);
      }
      orb(d, 0, 1.57, 0, 0.04, { sides: 8, rows: 5 });
      stack(d, rng, [-0.14, 0.826, 0], [0.2, 0.26], 0.155);
      stack(d, rng, [0.27, 0.826, 0.02], [0.09, 0.26], 0.03, 0.05);
    },
  };
}

/** Press with a large star of spokes, which pulls paper and wood between two rollers. */
export function starPress(x: number, z: number, turn: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.78, hz: 0.42, top: 1.06 },
    more: [{ x: 0, z: 0.5, hx: 0.5, hz: 0.12, top: 1.5 }],
    draw(d, rng) {
      const paint = (): void => void d.use('iron', shade(tint, 2.4), 0.1, 0.4);
      paint();
      for (const s of [-1, 1]) {
        cut(
          d,
          { o: [0, 0.62, s * 0.36 - 0.03], right: [1, 0, 0], up: [0, 1, 0] },
          [
            [-0.2, 0],
            [0.2, 0],
            [0.16, 0.14],
            [0.11, 0.2],
            [0.13, 0.42],
            [0.07, 0.52],
            [-0.07, 0.52],
            [-0.13, 0.42],
            [-0.11, 0.2],
            [-0.16, 0.14],
          ],
          0.06,
          { bevel: 0.008, back: true },
        );
        for (const a of [-1, 1]) {
          plank(d, [a * 0.62, 0, s * 0.34], [a * 0.5, 0.6, s * 0.34], 0.07, 0.05, [0, 0, 1]);
          brass(d);
          orb(d, a * 0.62, 0.02, s * 0.34, 0.045, { tall: 0.6, sides: 8, rows: 4 });
          paint();
        }
        slab(d, 0, 0.56, s * 0.34, 0.6, 0.63, 0.03);
        polished(d);
        rod(d, [0, 1.1, s * 0.36], [0, 1.24, s * 0.36], 0.016, 7);
        rod(d, [-0.08, 1.23, s * 0.36], [0.08, 1.23, s * 0.36], 0.01, 6);
        paint();
      }
      slab(d, 0, 0.18, 0, 0.55, 0.21, 0.3, 0, flat);
      polished(d);
      rod(d, [0, 0.99, -0.33], [0, 0.99, 0.33], 0.085, 18);
      rod(d, [0, 0.75, -0.33], [0, 0.75, 0.33], 0.07, 16);
      rod(d, [0, 0.99, 0.33], [0, 0.99, 0.56], 0.02, 8);
      // The board that runs through, with felt, paper and block
      wood(d, 0.2);
      slab(d, 0.1, 0.83, 0, 0.74, 0.865, 0.29, 0, { bevel: 0.006 });
      d.use('fabric', [0.72, 0.68, 0.58], 0.1, 0.05);
      slab(d, -0.28, 0.866, 0, 0.3, 0.884, 0.26, 0, { bevel: 0.006 });
      starWheel(d);
      const star: Vec3 = [0, 0.99, 0.53];
      wood(d, 0.6);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + 0.26;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(d, star, [c * 0.5, star[1] + s * 0.5, star[2]], 0.014, 6);
        orb(d, c * 0.5, star[1] + s * 0.5, star[2], 0.026, { sides: 7, rows: 5 });
      }
      brass(d);
      pole(d, hoop(...star, 0.3, 24, [1, 0, 0], [0, 1, 0]), 0.012, 5, [0, 0, 1]);
      rod(d, [0, 0.99, 0.5], [0, 0.99, 0.57], 0.05, 10);
      stack(d, rng, [0, 0.21, 0], [0.3, 0.22], 0.14, 0, PAGE);
    },
  };
  /** What has just come out: the sheet on its block. */
  function starWheel(d: Draft): void {
    d.use('beam', [0.8, 0.58, 0.36], 0.2, 0.4);
    slab(d, 0.5, 0.866, 0, 0.26, 0.888, 0.2, 0, flat);
    matt(d, PAGE);
    const b = onTable(0.52, 0.889, 0, Math.PI);
    const p = inkOn(d, b, 0.38);
    p.boxes(PAGE, [[-0.52, -0.66, 0.52, 0.66]]);
    p.oval(shade(tint, 1.4), 0, 0.12, 0.36, 0.36, 0, 20);
    for (let row = 0; row < 3; row++)
      p.line(
        shade(tint, 0.7),
        Array.from({ length: 13 }, (_, i): Vec2 => [
          -0.42 + i * 0.07,
          -0.2 - row * 0.13 + (i % 2) * 0.05,
        ]),
        0.018,
      );
  }
}

/** Shelves full of paper in all sizes and tones. Their fill, see `shelves` in furniture.ts. */
export const paperFill =
  (tints: readonly Vec3[]) =>
  (d: Draft, rng: Random, level: number, from: number, to: number): void => {
    if (rng.chance(0.24)) {
      // Rolls that look out of the shelf
      const r = 0.045;
      const count = Math.floor((to - from) / (r * 2.1));
      for (let row = 0; row < 2; row++)
        for (let k = 0; k < count - row; k++) {
          const b = from + r * 1.05 + (k + row * 0.5) * r * 2.1;
          const y = level + r + row * r * 1.75;
          const tint = shade(rng.pick(tints), rng.range(0.85, 1.05));
          const out = 0.34 + rng.range(-0.03, 0.05);
          matt(d, tint);
          rod(d, [0.05, y, b], [out, y, b], r, 9);
          matt(d, shade(tint, 0.35));
          onWallRound(
            d,
            out - 0.0015,
            y,
            b,
            [
              [r * 0.45, 0.003],
              [0, 0.003],
            ],
            7,
          );
        }
      return;
    }
    const piles = 2;
    const wide = (to - from) / piles;
    for (let k = 0; k < piles; k++) {
      const b = from + (k + 0.5) * wide;
      const tint = rng.pick(tints);
      const tall = rng.range(0.07, 0.24);
      stack(d, rng, [0.21, level, b], [0.15, wide * 0.42], tall, 0, tint);
      if (rng.chance(0.5)) {
        matt(d, shade(rng.pick(tints), 0.8));
        slab(d, 0.21, level + tall, b, 0.15, level + tall + 0.05, wide * 0.4, 0.02, flat);
      }
    }
  };
