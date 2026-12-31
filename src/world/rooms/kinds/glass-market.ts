import type { Random } from '../../random.ts';
import { iron, rod, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { face, hoop } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { flat, mix, shade } from './home-things.ts';
import { FLAT, enamel, matt, turned } from './kitchen-things.ts';
import { pencils } from './study-desk.ts';
import { stoolAt } from './workshop-things.ts';
import { panesOn } from './glass-picture.ts';
import {
  CLEAR,
  HUES,
  LAMPS,
  bright,
  lantern,
  leanPane,
  lit,
  paper,
  toneOf,
  type Lamp,
  vessel,
} from './glass-things.ts';

/** The workshop at the market: brick, soot and gold, and lanterns below a night-blue ceiling. */

export const KINDS: readonly Lamp[] = ['globe', 'drop', 'bell', 'barrel', 'onion', 'star'];

/** Lanterns in a row below the ceiling. */
export function lanternRow(room: Room, x: number, places: readonly number[], shift = 0): Piece {
  return {
    x,
    z: 0,
    large: true,
    draw(d, rng) {
      places.forEach((z, k) => {
        const what = KINDS[(k * 5 + shift) % 6]!;
        const tall = (what === 'drop' || what === 'barrel' ? 0.48 : 0.42) * rng.range(0.92, 1.1);
        const low = room.height - rng.range(0.62, 0.86);
        const hue = HUES[(k * 3 + shift * 2) % 10]!;
        lantern(d.at(rng.range(-0.12, 0.12), low, z, k), what, tall, room.height - low, hue, {
          second: k % 3 === 0 ? HUES[(k * 3 + shift * 2 + 2) % 10]! : undefined,
          sides: what === 'star' ? 8 : 12,
        });
      });
    },
  };
}

/** Lanterns in a window: they hang at all heights, for those who come by. */
export function lanternWindow(x: number, z: number, half: number, top: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.16, hz: half, bottom: 1.0, top: 2.5 },
    draw(d) {
      iron(d);
      rod(d, [0, top, -half], [0, top, half], 0.012, 6);
      const count = 7;
      for (let k = 0; k < count; k++) {
        const b = -half + ((k + 0.5) / count) * half * 2;
        const what = KINDS[(k * 5 + 1) % 6]!;
        const low = 1.08 + ((k * 3) % 5) * 0.21;
        lantern(d.at(0, low, b, k), what, 0.36 + (k % 3) * 0.04, top - low, HUES[(k * 3) % 10]!, {
          sides: what === 'star' ? 8 : 10,
        });
      }
    },
  };
}

type Line = readonly Vec2[];

/** Lines of a lamp as he draws it: outline, ribs, cord and rays. It is about 1 tall. */
function sketch(what: Lamp, seed: number): { lines: Line[]; wash: Vec2[] } {
  const wide = 0.75 + (seed % 4) * 0.14;
  const line = LAMPS[what];
  const side = (s: number): Vec2[] => line.map(([r, h]) => [s * r * wide, h - 0.5]);
  const lines: Line[] = [side(1), side(-1)];
  const [first, last] = [line[0]!, line.at(-1)!];
  lines.push([
    [-first[0] * wide, first[1] - 0.5],
    [first[0] * wide, first[1] - 0.5],
  ]);
  for (const k of seed % 2 ? [1, 3] : [2, 4]) {
    const [r, h] = line[k]!;
    lines.push([
      [-r * wide, h - 0.5],
      [-r * wide * 0.4, h - 0.535],
      [r * wide * 0.4, h - 0.535],
      [r * wide, h - 0.5],
    ]);
  }
  if (seed % 3 !== 1)
    for (const s of [-0.45, 0.45]) lines.push(line.map(([r, h]): Vec2 => [s * r * wide, h - 0.5]));
  // Cap, cord and hook
  const c = last[0] * wide;
  lines.push(
    [
      [-c, 0.42],
      [-c * 0.6, 0.5],
      [c * 0.6, 0.5],
      [c, 0.42],
    ],
    [
      [0, 0.5],
      [0.01, 0.62],
    ],
  );
  if (seed % 3 === 0)
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * (0.98 + (k / 6) * 1.04);
      lines.push([
        [Math.cos(a) * 0.52, -0.1 + Math.sin(a) * 0.52],
        [Math.cos(a) * 0.64, -0.1 + Math.sin(a) * 0.62],
      ]);
    }
  return { lines, wash: [...side(1), ...side(-1).toReversed()] };
}

/** Sheet with a lamp on it, at a wall that looks along x. */
function drawing(
  d: Draft,
  rng: Random,
  y: number,
  z: number,
  high: number,
  seed: number,
  x: number,
): void {
  const wide = high * 0.74;
  const lean = rng.range(-0.06, 0.06);
  const old = rng.range(0.8, 1);
  paper(d, x, y, z, wide / 2, high / 2, [0.94 * old, 0.88 * old, 0.72 * old], lean);
  const { lines, wash } = sketch(KINDS[seed % 6]!, seed);
  const size = high * 0.62;
  const middle = y - high * 0.03;
  const hue = HUES[(seed * 7) % 10]!;
  if (seed % 5 !== 2) {
    matt(d, mix(hue, [0.94, 0.88, 0.72], 0.42));
    face(
      d,
      wash.map(([u, v]): Vec3 => [x + 0.0012, middle + v * size, z - u * size]),
      1,
      0,
      0,
    );
  }
  matt(d, [0.12, 0.12, 0.2]);
  strokes(d, { o: [x + 0.0016, middle, z], right: [0, 0, -1], up: [0, 1, 0] }, lines, 0.0032, size);
}

/** A wall full of lamps that wait for light. Sheets in the back are older, and some lie across others. */
export function lampWall(
  x: number,
  z: number,
  turn: number,
  half: number,
  y0: number,
  y1: number,
): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      let seed = 0;
      let b = -half + 0.2;
      while (b < half - 0.12) {
        let y = y0 + rng.range(0, 0.16);
        let wide = 0;
        while (y < y1 - 0.2) {
          const high = rng.pick([0.3, 0.36, 0.42, 0.5]);
          if (y + high > y1 + 0.05) break;
          drawing(
            d,
            rng,
            y + high / 2,
            b + rng.range(-0.05, 0.05),
            high,
            seed,
            0.004 + (seed % 3) * 0.003,
          );
          seed++;
          wide = Math.max(wide, high * 0.74);
          y += high + rng.range(0.03, 0.07);
        }
        b += wide + rng.range(0.03, 0.09);
      }
    },
  };
}

/** His table at the window: the lamp of today, half on paper. Whoever draws sits at −x. */
export function drawingDesk(x: number, z: number, half: number): Piece {
  const [hx, top] = [0.38, 0.77];
  return {
    x,
    z,
    large: true,
    solid: { hx, hz: half, top },
    more: [{ x: -0.68, z: 0, hx: 0.16, hz: 0.16, top: 0.46, walkable: true }],
    glow: { x: -0.1, y: 1.6, power: 1.2 },
    draw(d, rng) {
      d.use('beam', [0.7, 0.5, 0.36], 0.15, 0.3);
      slab(d, 0, top - 0.045, 0, hx, top, half, 0, { bevel: 0.01 });
      d.use('beam', [0.5, 0.36, 0.27], 0.15, 0.6);
      for (const s of [-1, 1]) {
        slab(d, 0, 0, s * (half - 0.12), hx - 0.05, top - 0.045, 0.03, 0, FLAT);
      }
      slab(d, 0.24, 0.3, 0, 0.02, 0.62, half - 0.15, 0, FLAT);
      stoolAt(d, -0.68, 0, 0.46, [0.44, 0.12, 0.1]);
      // Large sheet, drawn like those on the wall but lying
      const y = top + 0.002;
      matt(d, [0.95, 0.91, 0.78]);
      d.quad([-0.34, y, -0.36], [-0.34, y, 0.36], [0.22, y, 0.36], [0.22, y, -0.36]);
      const { lines, wash } = sketch('onion', 3);
      const size = 0.42;
      matt(d, mix(HUES[1]!, [0.95, 0.9, 0.76], 0.35));
      face(
        d,
        wash.map(([u, v]): Vec3 => [-0.07 + v * size, y + 0.001, u * size]),
        0,
        1,
        0,
      );
      matt(d, [0.12, 0.12, 0.2]);
      strokes(
        d,
        { o: [-0.07, y + 0.0012, 0], right: [0, 0, 1], up: [1, 0, 0] },
        lines,
        0.0026,
        size,
      );
      for (let k = 0; k < 5; k++) {
        matt(d, [0.92 - k * 0.03, 0.86 - k * 0.03, 0.7]);
        const o = k * 0.006;
        d.quad(
          [-0.2 + o, y + k * 0.002, 0.5 + o],
          [-0.2, y + k * 0.002, 0.82],
          [0.2, y + k * 0.002, 0.82 - o],
          [0.2, y + k * 0.002, 0.5],
        );
      }
      pencils(d, rng, 0.26, top, 0.44);
      vessel(d, 'tumbler', 0.26, top, -0.5, 0.1, HUES[6]!, { sides: 9, sheen: Math.PI });
      // A small lamp of the shape that he draws
      brass(d);
      rod(d, [0.2, top, -0.72], [0.2, top + 0.5, -0.72], 0.008, 6);
      d.tube(
        [
          [0.2, top + 0.5, -0.72],
          [0.12, top + 0.55, -0.72],
          [0.02, top + 0.5, -0.72],
        ],
        0.007,
        5,
      );
      turned(
        d,
        [0.2, top, -0.72],
        [
          [0.08, 0],
          [0.075, 0.015],
          [0.01, 0.03],
        ],
        12,
      );
      lantern(d.at(0.02, top + 0.26, -0.72, 0), 'onion', 0.2, 0.24, HUES[1]!, { light: 0.4 });
    },
  };
}

/** Table with a pale lamp below its top. The next coloured window is laid out on it. */
export function lightTable(x: number, z: number, turn: number): Piece {
  const [hx, hz, top] = [0.52, 0.86, 0.84];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top },
    glow: { y: 1.5, power: 1.4 },
    draw(d, rng) {
      d.use('beam', [0.5, 0.36, 0.27], 0.15, 0.4);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * (hx - 0.06), 0, b * (hz - 0.06), 0.035, top - 0.1, 0.035, 0, FLAT);
      for (const s of [-1, 1]) {
        slab(d, s * (hx - 0.02), top - 0.12, 0, 0.022, top + 0.012, hz, 0, FLAT);
        slab(d, 0, top - 0.12, s * (hz - 0.02), hx - 0.04, top + 0.012, 0.022, 0, FLAT);
      }
      slab(d, 0, 0.2, 0, hx - 0.05, 0.225, hz - 0.05, 0, FLAT);
      lit(d, [0.4, 0.42, 0.38]);
      d.quad(
        [-hx + 0.04, top, -hz + 0.04],
        [-hx + 0.04, top, hz - 0.04],
        [hx - 0.04, top, hz - 0.04],
        [hx - 0.04, top, -hz + 0.04],
      );
      // The swan that he has always wanted to blow. In lead it stays a swan.
      const p = panesOn(d, (u, v, out) => [v, top + out, u], [0, 1, 0], 0.04);
      const e = 0.4;
      const cells = 8;
      for (let k = 0; k < cells; k++) {
        const [a, b] = [-0.62 + k * 0.155, -0.62 + (k + 1) * 0.155];
        const wave = (u: number): number => -0.2 + 0.03 * Math.sin(u * 14);
        p.pane(
          0,
          mix(HUES[6]!, HUES[5]!, (k % 3) / 2),
          [
            [a, -e],
            [b, -e],
            [b, wave(b)],
            [a, wave(a)],
          ],
          0.006,
        );
        if (k < 6)
          p.pane(
            0,
            mix(HUES[3]!, [0.9, 0.8, 0.5], (k % 3) / 2.5),
            [
              [a, wave(a)],
              [b, wave(b)],
              [b, 0.12 + (k % 2) * 0.05],
              [a, 0.12 + ((k + 1) % 2) * 0.05],
            ],
            0.006,
          );
      }
      const white: Vec3 = [0.86, 0.9, 0.9];
      p.pane(1, white, [
        [-0.3, -0.2],
        [0.16, -0.2],
        [0.24, -0.08],
        [0.08, 0.02],
        [-0.16, 0.03],
        [-0.42, 0.1],
      ]);
      p.pane(2, shade(white, 0.86), [
        [-0.22, -0.12],
        [0.08, -0.12],
        [0.02, 0.0],
        [-0.34, 0.08],
      ]);
      p.pane(1, white, [
        [0.12, -0.12],
        [0.24, -0.08],
        [0.22, 0.08],
        [0.13, 0.2],
        [0.18, 0.28],
        [0.12, 0.33],
        [0.06, 0.22],
        [0.13, 0.06],
      ]);
      p.pane(
        2,
        HUES[1]!,
        [
          [0.17, 0.27],
          [0.27, 0.24],
          [0.16, 0.32],
        ],
        0.004,
      );
      // Pieces that are still free, the lead and a wheel to cut with
      for (let k = 0; k < 14; k++) {
        const [a, b] = [rng.range(0.18, 0.4), rng.range(0.3, 0.74)];
        const s = rng.range(0.02, 0.045);
        lit(d, HUES[(k * 3) % 10]!, 0.04);
        d.quad(
          [a - s, top + 0.004 + k * 0.0008, b - s * 0.6],
          [a - s * 0.5, top + 0.004 + k * 0.0008, b + s],
          [a + s, top + 0.004 + k * 0.0008, b + s * 0.5],
          [a + s * 0.7, top + 0.004 + k * 0.0008, b - s],
        );
      }
      matt(d, [0.16, 0.16, 0.18]);
      for (let k = 0; k < 4; k++)
        d.tube(hoop(0.3, top + 0.02 + k * 0.012, -0.6, 0.075 - k * 0.004, 12), 0.006, 4);
      wood(d, 0.4);
      rod(d, [0.34, top + 0.016, 0.02], [0.4, top + 0.02, 0.2], 0.008, 6);
      for (let k = 0; k < 5; k++)
        leanPane(
          d.at(0.16 - k * 0.07, 0.225, -0.3 + (k % 2) * 0.05, 0),
          0.36,
          0.34 + (k % 2) * 0.05,
          0.3,
          HUES[(k * 3 + 1) % 10]!,
        );
    },
  };
}

/** Boxes full of coloured sheets, like records in a shop. Their back stands at x = 0. */
export function sheetBins(x: number, z: number, turn: number, bins: number): Piece {
  const wide = 0.52;
  const half = (bins * wide) / 2;
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 0.36, z: 0, hx: 0.36, hz: half + 0.02, top: 1.0 }],
    draw(d) {
      d.use('beam', [0.56, 0.4, 0.29], 0.15, 0.4);
      slab(d, 0.36, 0.08, 0, 0.35, 0.12, half, 0, FLAT);
      slab(d, 0.7, 0.08, 0, 0.014, 0.52, half, 0, { bevel: 0.004 });
      for (let k = 0; k <= bins; k++) {
        const b = -half + k * wide;
        d.use('beam', [0.5, 0.35, 0.26], 0.15, k * 0.3);
        slab(d, 0.2, 0, b, 0.18, 0.96, 0.014, 0, FLAT);
        slab(d, 0.54, 0, b, 0.17, 0.56, 0.014, 0, FLAT);
      }
      for (let k = 0; k < bins; k++) {
        const b = half - (k + 0.5) * wide;
        const t = (k / Math.max(1, bins - 1)) * 9;
        const hue = mix(HUES[Math.floor(t)]!, HUES[Math.min(9, Math.ceil(t))]!, t % 1);
        for (let i = 0; i < 5; i++)
          leanPane(
            d.at(0.64 - i * 0.1, 0.12, b + (i % 2 ? 0.012 : -0.012), 0),
            wide / 2 - 0.035,
            0.62 + i * 0.075,
            0.16,
            shade(hue, 1.15 - i * 0.12),
          );
        brass(d);
        slab(d, 0.716, 0.38, b, 0.003, 0.43, 0.05, 0, FLAT);
      }
    },
  };
}

/** Rods of glass in clay pots, each pot with one family of colours. */
export function rodPots(x: number, z: number, turn: number, count: number): Piece {
  const half = count * 0.17;
  return {
    x,
    z,
    turn,
    more: [{ x: 0, z: 0, hx: 0.16, hz: half, top: 0.9 }],
    draw(d, rng) {
      for (let k = 0; k < count; k++) {
        const [a, b] = [(k % 2) * 0.04 - 0.02, -half + (k + 0.5) * 0.34];
        matt(d, shade([0.66, 0.32, 0.18], 0.85 + (k % 3) * 0.15));
        turned(
          d,
          [a, 0, b],
          [
            [0.1, 0],
            [0.135, 0.2],
            [0.14, 0.36],
            [0.125, 0.36],
            [0.12, 0.3],
            [0, 0.29],
          ],
          12,
        );
        for (let i = 0; i < 13; i++) {
          const t = i * 2.4;
          const q = 0.028 * Math.sqrt(i);
          enamel(
            d,
            toneOf(
              mix(HUES[(k * 3) % 10]!, HUES[(k * 3 + 1) % 10]!, (i % 4) / 3),
              rng.range(0.9, 1.6),
            ),
          );
          rod(
            d,
            [a + Math.cos(t) * q * 0.7, 0.3, b + Math.sin(t) * q * 0.7],
            [a + Math.cos(t) * q * 1.5, rng.range(0.78, 1.12), b + Math.sin(t) * q * 1.5],
            0.0085,
            5,
          );
        }
      }
    },
  };
}

/** Bench on which finished lanterns get their caps. Its back stands at the wall behind x = 0. */
export function capBench(x: number, z: number, turn: number, half: number): Piece {
  const [deep, top] = [0.62, 0.88];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top }],
    glow: { x: 0.5, y: 1.7, power: 1.6 },
    draw(d, rng) {
      d.use('beam', [0.66, 0.47, 0.34], 0.15, 0.3);
      slab(d, deep / 2, top - 0.05, 0, deep / 2, top, half, 0, { bevel: 0.01 });
      d.use('beam', [0.46, 0.33, 0.25], 0.15, 0.7);
      for (const s of [-1, 1])
        slab(d, deep / 2, 0, s * (half - 0.05), deep / 2 - 0.03, top - 0.05, 0.035, 0, flat);
      slab(d, deep / 2, 0.3, 0, deep / 2 - 0.04, 0.33, half - 0.06, 0, flat);
      const count = Math.floor((half * 2) / 0.4);
      for (let k = 0; k < count; k++) {
        const b = -half + ((k + 0.5) / count) * half * 2;
        // They stand in rings of rope while the glue dries.
        matt(d, [0.7, 0.56, 0.36]);
        d.tube(hoop(0.26 + (k % 2) * 0.12, top + 0.02, b, 0.075, 12), 0.018, 5);
        lantern(
          d.at(0.26 + (k % 2) * 0.12, top + 0.02, b, k),
          KINDS[(k * 5 + 3) % 6]!,
          rng.range(0.36, 0.44),
          0.5,
          HUES[(k * 3 + 4) % 10]!,
          { sides: k % 6 === 4 ? 8 : 10 },
        );
        vessel(
          d,
          k % 2 ? 'jar' : 'bowl',
          0.3,
          0.33,
          b,
          k % 2 ? 0.26 : 0.13,
          k % 3 ? CLEAR : HUES[(k * 4) % 10]!,
          { sides: 8 },
        );
      }
      bright(d);
      for (let k = 0; k < 6; k++)
        turned(
          d,
          [0.52, top, -half + 0.16 + k * 0.1],
          [
            [0.035, 0],
            [0.03, 0.02],
            [0.01, 0.035],
            [0, 0.036],
          ],
          8,
        );
    },
  };
}
