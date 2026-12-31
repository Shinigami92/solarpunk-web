import type { Random } from '../../random.ts';
import { cross, piece, plank, rod, slab, strokes } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { flat, matt, shade } from './home-things.ts';
import { BLACK, bloom, column, inkOn, PAGE, WALNUT, type Box } from './print-paper.ts';
import { onBoard } from './study-paper.ts';
import { leaning, onTable, onWall, posed, shift } from './workshop-things.ts';

/** Letters of lead and of wood, the cases that they sleep in, and the pages that they become. */

const LEAD: Vec3 = [0.3, 0.31, 0.33];

/** Single letters in a square of 1, made of thick strokes. */
const GLYPHS: Record<string, readonly (readonly Vec2[])[]> = {
  A: [
    [
      [0.02, 0],
      [0.5, 1],
      [0.98, 0],
    ],
    [
      [0.22, 0.34],
      [0.78, 0.34],
    ],
  ],
  B: [
    [
      [0.12, 0],
      [0.12, 1],
      [0.62, 1],
      [0.82, 0.86],
      [0.78, 0.62],
      [0.6, 0.53],
      [0.12, 0.53],
    ],
    [
      [0.6, 0.53],
      [0.88, 0.36],
      [0.86, 0.12],
      [0.62, 0],
      [0.12, 0],
    ],
  ],
  E: [
    [
      [0.88, 0],
      [0.12, 0],
      [0.12, 1],
      [0.88, 1],
    ],
    [
      [0.12, 0.52],
      [0.74, 0.52],
    ],
  ],
  e: [
    [
      [0.06, 0.5],
      [0.94, 0.5],
      [0.84, 0.82],
      [0.5, 0.97],
      [0.17, 0.82],
      [0.06, 0.5],
      [0.17, 0.17],
      [0.5, 0.03],
      [0.86, 0.16],
    ],
  ],
  G: [
    [
      [0.92, 0.8],
      [0.6, 0.98],
      [0.25, 0.88],
      [0.07, 0.52],
      [0.22, 0.12],
      [0.6, 0.02],
      [0.92, 0.18],
      [0.92, 0.46],
      [0.58, 0.46],
    ],
  ],
  H: [
    [
      [0.1, 0],
      [0.1, 1],
    ],
    [
      [0.9, 0],
      [0.9, 1],
    ],
    [
      [0.1, 0.52],
      [0.9, 0.52],
    ],
  ],
  K: [
    [
      [0.12, 0],
      [0.12, 1],
    ],
    [
      [0.9, 1],
      [0.12, 0.42],
    ],
    [
      [0.4, 0.62],
      [0.95, 0],
    ],
  ],
  M: [
    [
      [0.03, 0],
      [0.12, 1],
      [0.5, 0.28],
      [0.88, 1],
      [0.97, 0],
    ],
  ],
  N: [
    [
      [0.1, 0],
      [0.1, 1],
      [0.9, 0],
      [0.9, 1],
    ],
  ],
  O: [
    [
      [0.5, 1],
      [0.16, 0.86],
      [0.05, 0.5],
      [0.16, 0.14],
      [0.5, 0],
      [0.84, 0.14],
      [0.95, 0.5],
      [0.84, 0.86],
      [0.5, 1],
    ],
  ],
  R: [
    [
      [0.12, 0],
      [0.12, 1],
      [0.62, 1],
      [0.88, 0.86],
      [0.88, 0.64],
      [0.62, 0.48],
      [0.12, 0.48],
    ],
    [
      [0.52, 0.48],
      [0.94, 0],
    ],
  ],
  S: [
    [
      [0.88, 0.84],
      [0.62, 1],
      [0.28, 0.96],
      [0.12, 0.76],
      [0.27, 0.57],
      [0.72, 0.45],
      [0.9, 0.25],
      [0.7, 0.03],
      [0.3, 0.01],
      [0.08, 0.17],
    ],
  ],
  T: [
    [
      [0.04, 1],
      [0.96, 1],
    ],
    [
      [0.5, 1],
      [0.5, 0],
    ],
  ],
  W: [
    [
      [0, 1],
      [0.24, 0],
      [0.5, 0.74],
      [0.76, 0],
      [1, 1],
    ],
  ],
  Z: [
    [
      [0.08, 1],
      [0.9, 1],
      [0.08, 0],
      [0.94, 0],
    ],
  ],
  '&': [
    [
      [0.95, 0],
      [0.27, 0.72],
      [0.32, 0.95],
      [0.55, 1],
      [0.67, 0.8],
      [0.17, 0.4],
      [0.1, 0.17],
      [0.36, 0],
      [0.68, 0.08],
      [0.92, 0.44],
    ],
  ],
  '!': [
    [
      [0.5, 1],
      [0.5, 0.34],
    ],
    [
      [0.5, 0.1],
      [0.5, 0],
    ],
  ],
  '?': [
    [
      [0.12, 0.78],
      [0.3, 0.97],
      [0.64, 0.98],
      [0.86, 0.78],
      [0.78, 0.58],
      [0.5, 0.45],
      [0.5, 0.3],
    ],
    [
      [0.5, 0.1],
      [0.5, 0],
    ],
  ],
};
export const LETTERS = Object.keys(GLYPHS);
/** Without vowels, letters in a row never make a word by accident. */
const MUTE = LETTERS.filter((letter) => !'AEIOU'.includes(letter));

/** A letter in the middle of a board. Blocks for printing carry it the wrong way round. */
export function glyph(
  d: Draft,
  b: Board,
  letter: string,
  [wide, high]: Vec2,
  half: number,
  mirrored = false,
): void {
  const way = mirrored ? -1 : 1;
  strokes(
    d,
    b,
    GLYPHS[letter]!.map((line) =>
      line.map(([u, v]) => [way * (u - 0.5) * wide, (v - 0.5) * high] as const),
    ),
    half,
  );
}

/** Block of wood with one letter. Its back lies on the board. */
export function letterBlock(
  d: Draft,
  b: Board,
  letter: string,
  [wide, high]: Vec2,
  { ink = BLACK, tone = 1, thick = 0.024 }: { ink?: Vec3; tone?: number; thick?: number } = {},
): void {
  const n = cross(b.right, b.up);
  const mid = onBoard(b)(0, 0, thick / 2);
  d.use('beam', [1.05 * tone, 0.8 * tone, 0.52 * tone], 0.2, (wide * 37 + tone * 3) % 1);
  piece(d, mid, b.right, b.up, [wide / 2, high / 2, thick / 2], {
    bevel: wide > 0.12 ? 0.004 : 0,
  });
  matt(d, ink);
  const face: Board = { ...b, o: onBoard(b)(0, 0, thick) };
  glyph(d, face, letter, [wide * 0.6, high * 0.7], Math.min(wide, high) * 0.085, n[1] < 0.7);
}

/** Large letters side by side on a ledge along z. They lean at the wall behind x = 0. */
export function letterRow(
  d: Draft,
  rng: Random,
  y: number,
  half: number,
  high: number,
  inks: readonly Vec3[],
): void {
  wood(d, 0.35);
  slab(d, 0.045, y - 0.022, 0, 0.045, y, half, 0, { bevel: 0.004 });
  let z = half - 0.03;
  let last = '';
  while (z > -half + 0.05) {
    const wide = high * rng.range(0.62, 0.86);
    if (z - wide < -half) break;
    let letter = rng.pick(MUTE);
    if (letter === last) letter = '&';
    last = letter;
    if (!rng.chance(0.12)) {
      const tall = high * rng.range(0.9, 1);
      const lean = 0.09;
      letterBlock(
        d,
        {
          o: [0.012, y + tall / 2 + 0.001, z - wide / 2],
          right: [0, 0, -1],
          up: [-Math.sin(lean) * 0.4, Math.cos(lean), 0],
        },
        letter,
        [wide, tall],
        { ink: rng.pick(inks), tone: rng.range(0.62, 1.05) },
      );
    }
    z -= wide + 0.012;
  }
}

/** Boxes of a case for small letters. The one in the middle, for the e, is the largest. */
const LAY: readonly Box[] = [
  ...split(0, 0.22, [0, 0.1, 0.2, 0.3, 0.42, 0.56, 0.7, 0.84, 1]),
  ...split(0.22, 0.42, [0, 0.1, 0.24, 0.36, 0.5, 0.62, 0.74, 0.88, 1]),
  ...split(0.42, 0.74, [0, 0.12, 0.24, 0.36, 0.57, 0.68, 0.79, 0.9, 1]),
  ...split(0.74, 0.87, [0, 0.11, 0.22, 0.33, 0.44, 0.55, 0.66, 0.77, 0.88, 1]),
  ...split(0.87, 1, [0, 0.11, 0.22, 0.33, 0.44, 0.55, 0.66, 0.77, 0.88, 1]),
];
function split(v0: number, v1: number, at: readonly number[]): Box[] {
  return at.slice(1).map((u, k): Box => [at[k]!, v0, u, v1]);
}

/** Open case with letters. It lies flat, and who sets them stands at +x. */
export function typeCase(d: Draft, rng: Random, [hx, hz]: Vec2, near: boolean): void {
  wood(d, 0.55);
  slab(d, 0, 0, 0, hx, 0.012, hz, 0, flat);
  for (const s of [-1, 1]) {
    slab(d, s * (hx - 0.009), 0.012, 0, 0.009, 0.05, hz, 0, flat);
    slab(d, 0, 0.012, s * (hz - 0.009), hx - 0.018, 0.05, 0.009, 0, flat);
  }
  const [a, b] = [hx - 0.018, hz - 0.018];
  const lay = near ? LAY : grid(6, 7);
  for (const [k, [u0, v0, u1, v1]] of lay.entries()) {
    const [z0, z1] = [b - u0 * b * 2, b - u1 * b * 2];
    const [x0, x1] = [a - v0 * a * 2, a - v1 * a * 2];
    // Full boxes look brighter, as more of the lead catches the light.
    const fill = near && k === 19 ? 1 : 0.35 + ((k * 7) % 5) * 0.13;
    matt(d, shade(LEAD, 0.4 + fill * 0.75));
    const y = 0.014 + fill * 0.016;
    d.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
    if (near) {
      matt(d, shade(LEAD, 0.8 + fill * 1.1));
      const count = k === 19 ? 13 : 3;
      for (let i = 0; i < count; i++)
        slab(
          d,
          x1 + (x0 - x1) * rng.range(0.2, 0.8),
          y - 0.003,
          z1 + (z0 - z1) * rng.range(0.2, 0.8),
          0.011,
          y + 0.005,
          0.0035,
          rng.range(0, 3),
          flat,
        );
    }
    wood(d, 0.5);
    if (u1 < 0.999) slab(d, (x0 + x1) / 2, 0.012, z1, (x0 - x1) / 2, 0.042, 0.0032, 0, flat);
    if (v1 < 0.999 && (near || u0 < 0.001))
      slab(
        d,
        x1,
        0.012,
        near ? (z0 + z1) / 2 : 0,
        0.0032,
        0.042,
        near ? (z0 - z1) / 2 : b,
        0,
        flat,
      );
  }
}
const grid = (rows: number, columns: number): Box[] =>
  Array.from({ length: rows }, (_, r) =>
    split(
      r / rows,
      (r + 1) / rows,
      Array.from({ length: columns + 1 }, (__, c) => c / columns),
    ),
  ).flat();

/** Cabinet full of flat drawers with two sloping cases on top. Its back stands at x = 0. */
export function typeCabinet(x: number, z: number, turn: number, out = -1): Piece {
  const [deep, half, tall] = [0.56, 0.52, 0.94];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2 + 0.02, z: 0, hx: deep / 2 + 0.02, hz: half, top: 1.5 }],
    draw(d, rng) {
      d.use('beam', [0.46, 0.33, 0.23], 0.2, 0.3);
      for (const s of [-1, 1]) slab(d, deep / 2, 0, s * (half - 0.015), deep / 2, tall, 0.015);
      slab(d, deep / 2, 0.02, 0, deep / 2 - 0.02, 0.07, half - 0.03, 0, flat);
      slab(d, deep / 2, tall, 0, deep / 2 + 0.01, tall + 0.025, half, 0, { bevel: 0.006 });
      const rows = 10;
      const step = (tall - 0.09) / rows;
      for (let k = 0; k < rows; k++) {
        const y = 0.08 + k * step;
        const pull = k === out ? 0.24 : 0;
        const front = deep - 0.012 + pull;
        d.use('beam', [0.66, 0.46, 0.31], 0.25, (k * 0.37 + z) % 1);
        slab(d, front, y, 0, 0.012, y + step - 0.01, half - 0.034, 0, flat);
        if (pull) typeCase(d.at(deep + pull - 0.24, y, 0, 0), rng, [0.215, half - 0.04], false);
        brass(d);
        slab(d, front + 0.013, y + 0.02, 0, 0.004, y + step - 0.03, 0.05, 0, flat);
        matt(d, PAGE);
        slab(d, front + 0.017, y + 0.027, 0, 0.0015, y + step - 0.037, 0.04, 0, flat);
      }
      // Sides that carry the slopes
      d.use('beam', [0.5, 0.36, 0.25], 0.2, 0.7);
      for (const s of [-1, 0, 1]) {
        const b = s * (half - 0.03);
        plank(d, [0.5, tall + 0.05, b], [0.08, tall + 0.2, b], 0.03, 0.06, [0, 0, 1], flat);
        plank(d, [0.05, tall + 0.02, b], [0.05, tall + 0.5, b], 0.03, 0.05, [0, 0, 1], flat);
      }
      const put = (px: number, py: number, lean: number, hx: number, near: boolean): void =>
        posed(d, [px, py, 0], ...leaning(-lean), (own) =>
          typeCase(own, rng, [hx, half - 0.012], near),
        );
      put(0.33, tall + 0.135, 0.36, 0.23, true);
      put(0.075, tall + 0.375, 0.95, 0.19, false);
    },
  };
}

/** Block of lines of lead, seen from above. */
export function lines(
  d: Draft,
  b: Board,
  rng: Random,
  [u0, v0, u1, v1]: Box,
  thick = 0.022,
  step = 0.013,
): void {
  matt(d, LEAD);
  piece(
    d,
    shift(b, (u0 + u1) / 2, (v0 + v1) / 2, thick / 2).o,
    b.right,
    b.up,
    [(u1 - u0) / 2, (v1 - v0) / 2, thick / 2],
    flat,
  );
  const p = inkOn(d, { ...b, o: onBoard(b)(0, 0, thick) }, 1, 0.0006);
  p.boxes(shade(LEAD, 0.28), column(rng, u0 + 0.003, u1 - 0.003, v0, v1 - 0.003, step));
}

/** Iron frame around a page. */
export function chase(d: Draft, b: Board, hu: number, hv: number, thick = 0.026): void {
  d.use('iron', [0.7, 0.74, 0.76], 0.2, 0.4);
  for (const s of [-1, 1]) {
    piece(d, shift(b, s * hu, 0, thick / 2).o, b.right, b.up, [0.014, hv + 0.014, thick / 2]);
    piece(d, shift(b, 0, s * hv, thick / 2).o, b.right, b.up, [hu, 0.014, thick / 2]);
  }
}

/** Table with a top of stone. The front page lies on it, with a free space in the middle. */
export function stoneTable(x: number, z: number, turn: number): Piece {
  const [hx, hz, top] = [0.46, 0.86, 0.9];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top },
    draw(d, rng) {
      d.use('plaster', [0.5, 0.51, 0.5], 0.3, 0.3);
      slab(d, 0, top - 0.075, 0, hx, top, hz, 0, { bevel: 0.014 });
      d.use('beam', [0.42, 0.3, 0.21], 0.2, 0.6);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * (hx - 0.07), 0, b * (hz - 0.08), 0.04, top - 0.075, 0.04);
      slab(d, 0, 0.62, 0, hx - 0.06, top - 0.075, hz - 0.07, 0, flat);
      slab(d, 0, 0.16, 0, hx - 0.06, 0.19, hz - 0.07, 0, flat);
      // Drawers with wedges and spaces, on both sides
      for (const s of [-1, 1])
        for (const b of [-0.5, 0, 0.5]) {
          d.use('beam', [0.6, 0.42, 0.28], 0.2, b + 0.6);
          slab(d, s * (hx - 0.055), 0.645, b, 0.012, 0.8, 0.22, 0, { bevel: 0.004 });
          brass(d);
          rod(d, [s * (hx - 0.04), 0.725, b - 0.04], [s * (hx - 0.04), 0.725, b + 0.04], 0.007, 5);
        }
      for (const [k, b] of [-0.55, -0.2, 0.2, 0.56].entries()) {
        d.use('beam', [0.7 + k * 0.08, 0.5 + k * 0.05, 0.32], 0.2, k * 0.2);
        for (let i = 0; i < 4; i++)
          slab(d, 0.02 * (i % 2), 0.19 + i * 0.05, b, 0.28, 0.235 + i * 0.05, 0.12, 0, flat);
      }
      d.out.detail(() => {
        const page = onTable(0, top + 0.001, -0.26, 0);
        const [hu, hv] = [0.3, 0.4];
        chase(d, page, hu + 0.02, hv + 0.02);
        d.use('beam', [0.9, 0.68, 0.44], 0.2, 0.3);
        for (const s of [-1, 1])
          piece(d, shift(page, s * (hu - 0.012), 0, 0.01).o, page.right, page.up, [
            0.016,
            hv,
            0.01,
          ]);
        for (const [k, u] of [-0.21, -0.07, 0.07, 0.21].entries()) {
          const w = 0.063;
          if (k % 3 === 0) lines(d, page, rng, [u - w, -hv + 0.01, u + w, hv - 0.11]);
          else {
            lines(d, page, rng, [u - w, -hv + 0.01, u + w, -0.13]);
            lines(d, page, rng, [u - w, 0.19, u + w, hv - 0.11]);
          }
        }
        for (const [k, letter] of ['S', 'O', 'N', 'N', 'E', '&'].entries())
          letterBlock(d, shift(page, -0.222 + k * 0.088, hv - 0.05), letter, [0.08, 0.09], {
            thick: 0.023,
            tone: 0.7,
          });
        // She keeps the space for something nice. Until it happens, a flower lies there.
        const o = shift(page, 0.0, 0.02, 0.012).o;
        const board = { ...page, o };
        bloom(
          inkOn(d, board, 1, 0.003),
          0.01,
          0.055,
          0.052,
          [0.9, 0.42, 0.14],
          [0.2, 0.42, 0.14],
          -0.11,
        );
        // Mallet, composing stick and tweezers
        d.use('beam', [0.86, 0.6, 0.36], 0.2, 0.8);
        slab(d, 0.18, top, 0.36, 0.045, top + 0.075, 0.085, 0.5, { bevel: 0.01 });
        rod(d, [0.17, top + 0.036, 0.34], [-0.03, top + 0.03, 0.23], 0.013, 6);
        const stick = d.at(-0.16, top, 0.5, 0.35);
        brass(stick);
        slab(stick, 0, 0, 0, 0.035, 0.004, 0.14, 0, flat);
        slab(stick, -0.033, 0.004, 0, 0.002, 0.026, 0.14, 0, flat);
        slab(stick, 0, 0.004, -0.139, 0.035, 0.026, 0.002, 0, flat);
        slab(stick, 0, 0.004, 0.05, 0.035, 0.03, 0.004, 0, flat);
        lines(stick, onTable(-0.002, 0.004, -0.045, 0), rng, [-0.09, -0.028, 0.09, 0.028], 0.021);
        // First print of the page, which also has the gap
        rod(d, [0.05, top + 0.006, 0.66], [0.17, top + 0.006, 0.6], 0.005, 5);
        for (const [k, letter] of ['e', 'G', 'e'].entries())
          letterBlock(
            d,
            onTable(-0.28 + k * 0.12, top, 0.74 - k * 0.03, 0.4 - k * 0.5),
            letter,
            [0.08, 0.1],
            { thick: 0.03, ink: k === 1 ? WALNUT : BLACK },
          );
      });
    },
  };
}

/** Lid board with letters that lie in a heap: all words of the world, only not in order. */
export function letterHeap(
  d: Draft,
  rng: Random,
  [hx, hz]: Vec2,
  count: number,
  inks: readonly Vec3[],
  size = 0.09,
): void {
  for (let k = 0; k < count; k++) {
    const layer = Math.floor((k / count) * 3);
    const shrink = 1 - layer * 0.22;
    const s = size * rng.range(0.7, 1.15);
    const [px, pz] = [
      rng.range(-1, 1) * (hx - s / 2) * shrink,
      rng.range(-1, 1) * (hz - s / 2) * shrink,
    ];
    const turn = rng.range(0, 6.28);
    const lean = rng.range(-0.22, 0.22);
    const up: Vec3 = [
      Math.cos(turn) * Math.cos(lean),
      Math.sin(lean),
      Math.sin(turn) * Math.cos(lean),
    ];
    const b: Board = {
      o: [px, layer * 0.026 + Math.abs(lean) * s * 0.4, pz],
      right: [-Math.sin(turn), 0, Math.cos(turn)],
      up,
    };
    letterBlock(d, b, rng.pick(LETTERS), [s * 0.8, s], {
      ink: rng.pick(inks),
      tone: rng.range(0.6, 1.1),
    });
  }
}

/** Hands of guests, black on the wall: whoever touched the press belongs to the shop now. */
export function handPrints(d: Draft, rng: Random, half: number, high: number, count: number): void {
  const p = inkOn(d, onWall(0.002, 0, 0), 1, 0.00003);
  const columns = Math.ceil(Math.sqrt((count * half * 2) / high));
  for (let k = 0; k < count; k++) {
    const row = Math.floor(k / columns);
    const u = -half + (((k % columns) + 0.5 + (row % 2) * 0.35) / (columns + 0.35)) * half * 2;
    const v = high / 2 - ((row + 0.5) / Math.ceil(count / columns)) * high + rng.range(-0.03, 0.03);
    const s = rng.pick([0.62, 0.78, 0.95, 1, 1.05]);
    const lean = rng.range(-0.4, 0.4);
    const way = rng.chance(0.5) ? 1 : -1;
    const [c, q] = [Math.cos(lean) * s, Math.sin(lean) * s];
    const tint = rng.chance(0.16) ? WALNUT : shade(BLACK, rng.range(1, 3.4));
    const blot = (a: number, b: number, ra: number, rb: number, tilt: number): void =>
      p.oval(
        tint,
        u + a * way * c - b * q,
        v + a * way * q + b * c,
        ra * s,
        rb * s,
        lean + tilt * way,
        8,
      );
    blot(0, 0, 0.036, 0.04, 0);
    for (const [a, b, tilt, long] of [
      [-0.031, 0.075, 0.22, 0.026],
      [-0.011, 0.088, 0.07, 0.03],
      [0.011, 0.085, -0.07, 0.029],
      [0.031, 0.069, -0.2, 0.022],
      [-0.058, 0.02, 0.85, 0.023],
    ] as const)
      blot(a, b, 0.0088, long, tilt);
  }
}
