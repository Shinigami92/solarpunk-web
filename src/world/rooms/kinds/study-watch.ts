import { orb, plank, rod, rubber, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { face, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { tilted, matt, glaze } from './study-animals.ts';
import { INK, hanging, onBoard, sheet, drawing, scribble, type Sketch } from './study-paper.ts';
import { rivers } from './study-delta.ts';
import { lens, pencils } from './study-desk.ts';

/** For looking out of the window and for showing what was seen. */

/** Telescope of brass and leather on three legs of wood. */
export function telescope(x: number, z: number, turn: number): Piece {
  const high = 1.34;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.36, hz: 0.36, top: 1.3 },
    draw(d) {
      for (const a of [0.2, 0.2 + TAU / 3, 0.2 + (TAU * 2) / 3]) {
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const at = (t: number): Vec3 => [
          c * (0.04 + 0.4 * t),
          high - 0.1 - (high - 0.12) * t,
          s * (0.04 + 0.4 * t),
        ];
        wood(d, 0.3 + a * 0.1);
        for (const side of [-1, 1]) {
          const move = ([px, py, pz]: Vec3): Vec3 => [
            px - s * side * 0.024,
            py,
            pz + c * side * 0.024,
          ];
          plank(d, move(at(0)), move(at(0.62)), 0.018, 0.03, [c, 0.3, s]);
        }
        plank(d, at(0.5), at(0.985), 0.026, 0.026, [c, 0.3, s]);
        brass(d);
        rod(d, at(0.96), [c * 0.45, 0, s * 0.45], 0.012, 6);
        orb(d, ...at(0.6), 0.032, { tall: 0.6, sides: 8, rows: 4 });
        d.tube([at(0.55), [0, high - 0.1 - (high - 0.12) * 0.5, 0]], 0.006, 5);
      }
      brass(d);
      lathe(
        d,
        0,
        0,
        [
          [0.05, high - 0.13],
          [0.062, high - 0.11],
          [0.062, high - 0.075],
          [0.03, high - 0.06],
          [0.024, high - 0.02],
        ],
        14,
        { plain: true },
      );
      slab(d, 0, high - 0.03, 0, 0.05, high - 0.008, 0.05, 0, { bevel: 0.006 });
      const own = tilted(d.at(0, high + 0.055, 0, 0), 1, 0.09);
      const barrel = (a: number, b: number, r: number, q = r): void =>
        own.tube(
          [
            [a, 0, 0],
            [b, 0, 0],
          ],
          (t) => r + (q - r) * t,
          16,
        );
      // Rings of brass between tubes that are covered with teal leather
      glaze(own, [0.03, 0.2, 0.22]);
      barrel(-0.3, 0.42, 0.045);
      brass(own);
      for (const [a, b, r, q] of [
        [-0.32, -0.28, 0.05, 0.05],
        [-0.03, 0.03, 0.051, 0.051],
        [0.4, 0.44, 0.051, 0.058],
        [0.44, 0.6, 0.058, 0.058],
        [0.6, 0.63, 0.062, 0.062],
        [-0.46, -0.3, 0.034, 0.034],
        [-0.56, -0.45, 0.026, 0.026],
        [-0.59, -0.55, 0.034, 0.03],
      ] as const)
        barrel(a, b, r, q);
      for (const [a, r, q] of [
        [-0.32, 0.05, 0.034],
        [-0.46, 0.034, 0.026],
        [-0.56, 0.026, 0.034],
        [0.6, 0.058, 0.062],
        [0.44, 0.058, 0.05],
      ] as const)
        own.tube(
          [
            [a, 0, 0],
            [a + 0.0015, 0, 0],
          ],
          (t) => (a < 0 ? q + (r - q) * t : r + (q - r) * t),
          16,
        );
      glaze(own, [0.05, 0.09, 0.16]);
      lens(own, 0.622, 0, 0, 0.06);
      glaze(own, [0.02, 0.02, 0.025]);
      lens(own, -0.588, 0, 0, 0.032, -1);
      // Small finder on its back, and the wheel that makes the picture sharp
      brass(own);
      own.tube(
        [
          [-0.24, 0.078, 0],
          [0.02, 0.078, 0],
        ],
        0.014,
        9,
      );
      for (const a of [-0.2, -0.02])
        own.tube(
          [
            [a, 0.04, 0],
            [a, 0.068, 0],
          ],
          0.007,
          5,
        );
      own.tube(
        [
          [-0.39, 0, -0.055],
          [-0.39, 0, 0.055],
        ],
        0.008,
        6,
      );
      for (const s of [-1, 1])
        own.tube(
          [
            [-0.39, 0, s * 0.05],
            [-0.39, 0, s * 0.064],
          ],
          0.019,
          10,
        );
      own.tube(
        [
          [0, -0.05, 0],
          [0, -0.075, 0],
        ],
        0.03,
        10,
      );
      rod(own, [-0.05, -0.05, 0.02], [-0.36, -0.17, 0.05], 0.009, 6);
    },
  };
}

/** Stool with three legs and a round seat. */
export function stool(x: number, z: number, high: number, tint: Vec3): Piece {
  return {
    x,
    z,
    solid: { hx: 0.17, hz: 0.17, top: high, ...(high < 0.5 ? { walkable: true } : {}) },
    draw(d) {
      wood(d, 0.65);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(d, [c * 0.1, high - 0.04, s * 0.1], [c * 0.19, 0, s * 0.19], 0.015, 7);
        const b = a + TAU / 3;
        const y = high * 0.34;
        d.tube(
          [
            [c * 0.16, y, s * 0.16],
            [Math.cos(b) * 0.16, y, Math.sin(b) * 0.16],
          ],
          0.009,
          5,
        );
      }
      lathe(
        d,
        0,
        0,
        [
          [0.12, high - 0.045],
          [0.17, high - 0.035],
          [0.175, high - 0.02],
          [0.16, high - 0.012],
        ],
        20,
        { plain: true },
      );
      d.use('fabric', tint, 0.1, 0.05);
      lathe(
        d,
        0,
        0,
        [
          [0.165, high - 0.018],
          [0.17, high],
          [0.12, high + 0.012],
          [0, high + 0.014],
        ],
        20,
        { plain: true },
      );
    },
  };
}

/** Field glasses that lie on a board. */
export function binoculars(d: Draft): void {
  for (const s of [-1, 1]) {
    rubber(d);
    d.tube(
      [
        [-0.05, 0.03, s * 0.036],
        [0.015, 0.03, s * 0.036],
        [0.03, 0.03, s * 0.038],
        [0.08, 0.03, s * 0.038],
      ],
      (t) => (t < 0.5 ? 0.021 : 0.029),
      12,
    );
    d.tube(
      [
        [-0.068, 0.03, s * 0.036],
        [-0.046, 0.03, s * 0.036],
      ],
      0.0235,
      12,
    );
    glaze(d, [0.16, 0.1, 0.24]);
    lens(d, 0.079, 0.03, s * 0.038, 0.028);
    lens(d, -0.067, 0.03, s * 0.036, 0.022, -1);
  }
  brass(d);
  d.tube(
    [
      [-0.02, 0.036, 0],
      [0.05, 0.036, 0],
    ],
    0.009,
    8,
  );
  rubber(d);
  slab(d, 0.01, 0.024, 0, 0.018, 0.034, 0.03, 0, { bevel: 0.002 });
}

/** Easel with a watercolour of the heron in the reeds. */
export function easel(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.28, hz: 0.33, top: 1.75 },
    draw(d, rng) {
      wood(d, 0.45);
      const lean = 0.16;
      const at = (y: number, b: number, out = 0): Vec3 => [0.24 - y * lean + out, y, b];
      for (const s of [-1, 1])
        plank(d, at(0, s * 0.3), at(1.72, s * 0.1), 0.035, 0.022, [1, lean, 0]);
      plank(d, [-0.27, 0, 0], at(1.55, 0, -0.03), 0.035, 0.022, [1, 0, 0]);
      plank(d, at(0.78, -0.34, 0.03), at(0.78, 0.34, 0.03), 0.075, 0.02, [0, 1, 0]);
      plank(d, at(1.62, -0.13, 0.014), at(1.62, 0.13, 0.014), 0.03, 0.02, [1, lean, 0]);
      const [w, h] = [0.64, 0.8];
      const l = Math.hypot(1, lean);
      const up: Vec3 = [-lean / l, 1 / l, 0];
      const [ox, oy] = [at(0.8 + h / 2, 0, 0.034)[0], 0.8 + h / 2];
      matt(d, [0.8, 0.72, 0.56]);
      plank(d, [ox - 0.012, oy, -w / 2], [ox - 0.012, oy, w / 2], h, 0.018, [1, lean, 0], {
        bevel: 0.002,
      });
      const b = { o: [ox, oy, 0] as Vec3, right: [0, 0, -1] as Vec3, up };
      const [sw, sh] = [w - 0.05, h - 0.05];
      sheet(d, b, sw, sh, [0.95, 0.9, 0.78], [0, 0, 0.001]);
      const bands: readonly (readonly [number, number, Vec3])[] = [
        [0.36, 0.5, [0.86, 0.72, 0.56]],
        [0.12, 0.36, [0.94, 0.84, 0.66]],
        [-0.06, 0.12, [0.5, 0.64, 0.54]],
        [-0.34, -0.06, [0.36, 0.6, 0.62]],
        [-0.5, -0.34, [0.2, 0.44, 0.48]],
      ];
      for (const [from, to, tint] of bands)
        sheet(d, b, sw, (to - from) * sh, tint, [0, ((from + to) / 2) * sh, 0.0022]);
      const put = onBoard(b);
      matt(d, [0.94, 0.5, 0.22]);
      const sun = Array.from({ length: 18 }, (_, i): Vec3 => {
        const a = (i / 18) * TAU;
        return put(-0.15 + Math.cos(a) * 0.062, 0.2 + Math.sin(a) * 0.062, 0.0034);
      });
      face(d, sun, l > 0 ? 1 / l : 1, lean / l, 0);
      drawing(d, { ...b, o: put(0, 0, 0.002) }, 'heron', 0.52, { x: 0.04, y: -0.24, half: 0.0022 });
      matt(d, [0.2, 0.32, 0.12]);
      strokes(
        d,
        { ...b, o: put(0, 0, 0.0055) },
        Array.from({ length: 13 }, (_, k): [number, number][] => {
          const a = -0.28 + (k % 8) * 0.026 + (k > 8 ? 0.42 : 0);
          const tall = rng.range(0.25, 0.5);
          return [
            [a, -0.36],
            [a + 0.006, -0.36 + tall * 0.6],
            [a + rng.range(-0.02, 0.04), -0.36 + tall],
          ];
        }),
        0.0035,
      );
      // Jar with brushes on the ledge
      pencils(d, rng, at(0.79, 0, 0.055)[0] + 0.01, 0.79, 0.27);
    },
  };
}

/** Sheets that somebody has pinned to a board of cork. It hangs on a wall behind it. */
export function pinboard(
  x: number,
  y: number,
  z: number,
  turn: number,
  wide: number,
  high: number,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.35);
      for (const s of [-1, 1]) {
        slab(d, 0.015, s * (high / 2) - 0.018, 0, 0.015, s * (high / 2) + 0.018, wide / 2 + 0.018);
        slab(d, 0.014, -high / 2, s * (wide / 2), 0.014, high / 2, 0.018);
      }
      d.use('plaster', [0.6, 0.42, 0.25], 0.3, 0.4);
      const [w, h] = [wide / 2, high / 2];
      d.quad([0.012, -h, w], [0.012, -h, -w], [0.012, h, -w], [0.012, h, w]);
      const list: readonly (readonly [number, number, number, number, Sketch | 'notes' | 'map'])[] =
        [
          [-0.8, 0.02, 0.42, 0.62, 'heron'],
          [-0.33, 0.24, 0.4, 0.32, 'kingfisher'],
          [-0.33, -0.19, 0.36, 0.42, 'dragonfly'],
          [0.16, 0.1, 0.48, 0.56, 'map'],
          [0.62, 0.27, 0.34, 0.28, 'frog'],
          [0.6, -0.15, 0.26, 0.36, 'notes'],
          [0.91, 0.08, 0.2, 0.28, 'notes'],
          [0.17, -0.34, 0.3, 0.2, 'notes'],
        ];
      for (const [k, [a, b, sw, sh, what]] of list.entries()) {
        const px = (a * wide) / 2.3;
        const board = hanging(
          0.0135 + (k % 3) * 0.002,
          b * high * 0.92,
          -px,
          rng.range(-0.05, 0.05),
        );
        const tint: Vec3 = what === 'notes' && k % 2 ? [0.95, 0.84, 0.5] : [0.95, 0.93, 0.85];
        sheet(d, board, sw, sh, tint);
        if (what === 'map') {
          const at = onBoard(board);
          sheet(d, board, sw - 0.04, sh - 0.04, [0.78, 0.82, 0.62], [0, 0, 0.0022]);
          rivers(d, sw - 0.06, sh - 0.05, (u, v) => at(u, v, 0.0036), [0.14, 0.44, 0.56], 10);
        } else if (what === 'notes') {
          matt(d, INK);
          const o = onBoard(board)(0, 0, 0.001);
          for (let line = 0; line < sh / 0.04 - 2; line++)
            strokes(
              d,
              { ...board, o },
              scribble(
                rng,
                -sw / 2 + 0.025,
                sh / 2 - 0.055 - line * 0.04,
                sw * rng.range(0.6, 0.85),
                0.015,
              ),
              0.0012,
            );
        } else {
          const size = what === 'heron' ? 0.5 : what === 'dragonfly' ? 0.33 : 0.27;
          const low = what === 'heron' ? -0.22 : what === 'dragonfly' ? -0.13 : -0.1;
          drawing(d, board, what, size, { x: what === 'heron' ? -0.02 : 0, y: low });
        }
        glaze(
          d,
          rng.pick([
            [0.85, 0.16, 0.1],
            [0.95, 0.65, 0.1],
            [0.1, 0.45, 0.6],
          ] as const),
        );
        orb(d, ...onBoard(board)(0, sh / 2 - 0.015, 0.005), 0.009, { sides: 7, rows: 4 });
      }
    },
  };
}

/** Wide chest with flat drawers for maps. Its back stands at x = 0. */
export function chest(x: number, z: number, turn: number, half: number): Piece {
  const [deep, tall] = [0.52, 0.8];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: tall },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      wood(d, 0.5);
      slab(d, deep / 2 - 0.01, 0.07, 0, deep / 2 - 0.012, tall - 0.03, half - 0.012);
      slab(d, deep / 2, tall - 0.03, 0, deep / 2, tall, half, 0, { bevel: 0.008 });
      d.use('beam', [0.4, 0.3, 0.22], 0.1, 0.4);
      slab(d, deep / 2 - 0.03, 0, 0, deep / 2 - 0.04, 0.07, half - 0.05);
      const rows = 6;
      const step = (tall - 0.13) / rows;
      for (const s of [-1, 1])
        for (let k = 0; k < rows; k++) {
          const y = 0.085 + k * step;
          d.use('timber', [0.6, 1.25, 1.45], 0.1, rng.next());
          slab(d, deep - 0.018, y, s * (half / 2), 0.012, y + step - 0.012, half / 2 - 0.022, 0, {
            bevel: 0.004,
          });
          brass(d);
          for (const b of [-0.3, 0.3])
            slab(d, deep, y + 0.03, s * (half / 2) + b * half * 0.6, 0.006, y + 0.045, 0.035, 0, {
              bevel: 0,
            });
          sheet(d, hanging(deep - 0.0055, y + step * 0.45, s * (half / 2)), 0.1, 0.034);
        }
    },
  };
}

/** Painting of one animal in a frame of wood. It hangs on a wall behind it. */
export function plate(
  x: number,
  y: number,
  z: number,
  turn: number,
  sketch: Sketch,
  wide: number,
  high: number,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, rng.next());
      for (const s of [-1, 1]) {
        slab(
          d,
          0.014,
          s * (high / 2 - 0.014) - 0.014,
          0,
          0.014,
          s * (high / 2 - 0.014) + 0.014,
          wide / 2,
          0,
          { bevel: 0.004 },
        );
        slab(
          d,
          0.013,
          -high / 2 + 0.028,
          s * (wide / 2 - 0.014),
          0.013,
          high / 2 - 0.028,
          0.014,
          0,
          { bevel: 0.004 },
        );
      }
      const b = hanging(0.006, 0, 0);
      sheet(d, b, wide - 0.05, high - 0.05, [0.97, 0.94, 0.84]);
      const size =
        { heron: 0.72, kingfisher: 0.62, frog: 0.62, dragonfly: 0.66 }[sketch] *
        Math.min(wide, high);
      const low = { heron: -0.46, kingfisher: -0.38, frog: -0.26, dragonfly: -0.44 }[sketch];
      drawing(d, b, sketch, size, { y: low * size, half: 0.0026 });
      matt(d, INK);
      const o = onBoard(b)(0, 0, 0.002);
      strokes(
        d,
        { ...b, o },
        scribble(rng, -wide * 0.2, -high / 2 + 0.07, wide * 0.4, 0.024),
        0.0018,
      );
    },
  };
}
