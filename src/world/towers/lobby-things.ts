import type { Paint } from '../architecture/elements.ts';
import { shelves } from '../rooms/furniture.ts';
import type { Piece } from '../rooms/room.ts';
import type { Random } from '../random.ts';
import { bookStack, pot } from '../street/goods.ts';
import { fine, orb, plank, rod, slab, strokes } from '../street/craft.ts';
import { brass, glow, soil, warmLine, wood } from '../street/kinds.ts';
import { arc, disc, hoop, lathe, sweep, TAU, type Path, type Profile } from '../street/shapes.ts';
import { ACCENTS, slats } from '../street/small.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from './draft.ts';
import { letters, widthOf } from './lobby-letters.ts';
import { paintWith } from './lobby-shell.ts';

/** Furniture that the halls of several skyscrapers use. Every piece looks along x. */

export const CREAM: Vec3 = [1, 0.97, 0.9];

/** Boxes that stand side by side along a part of a circle around the origin. */
export function bowBoxes(
  r: number,
  half: number,
  inner: number,
  outer: number,
  top: number,
  count: number,
  walkable = false,
): NonNullable<Piece['more']> {
  return Array.from({ length: count }, (_, i) => {
    const a = half * ((2 * (i + 0.5)) / count - 1);
    const middle = r + (inner + outer) / 2;
    return {
      x: Math.cos(a) * middle,
      z: Math.sin(a) * middle,
      turn: a,
      hx: (outer - inner) / 2,
      hz: (r + outer) * Math.tan(half / count) - 0.01,
      top,
      walkable,
    };
  });
}

/** Curved counter with a bright top. The middle of its curve lies `r` behind it. */
export function reception(
  x: number,
  z: number,
  turn: number,
  r: number,
  half: number,
  body: Paint,
  ribs: Paint,
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: bowBoxes(r, half, -0.62, 0.06, 1.08, 5).map((box) =>
      Object.assign(box, { x: box.x - r }),
    ),
    glow: { x: -0.2, y: 1.5, power: 1 },
    draw(outer, rng) {
      const d = outer.at(-r, 0, 0, 0);
      const front = arc(0, 0, r, -half, half);
      const steps = 24;
      d.use('iron', [0.4, 0.36, 0.32], 0.1, 0.4, 0.7);
      sweep(d, front, steps, [
        [-0.07, 0],
        [-0.07, 0.1],
      ]);
      paintWith(d, body);
      const panel: Profile = [
        [0, 0.1],
        [0.015, 0.14],
        [0.015, 0.98],
        [-0.02, 1.01],
      ];
      sweep(d, front, steps, panel, { sharp: false, caps: false });
      sweep(d, front, steps, [
        [-0.05, 1.01],
        [-0.05, 0.02],
      ]);
      // The ends, and the desk behind the front
      for (const a of [-half, half]) {
        const [c, s] = [Math.cos(a), Math.sin(a)];
        slab(d, c * (r - 0.28), 0, s * (r - 0.28), 0.3, 1.01, 0.025, a);
      }
      wood(d, 0.3);
      sweep(d, front, steps, [
        [-0.05, 0.74],
        [-0.05, 0.78],
        [-0.6, 0.78],
        [-0.6, 0.74],
        [-0.05, 0.74],
      ]);
      paintWith(d, ribs, 0.4);
      sweep(
        d,
        front,
        steps,
        [
          [0.07, 1.03],
          [0.085, 1.045],
          [0.085, 1.075],
          [0.07, 1.09],
          [-0.24, 1.09],
          [-0.25, 1.075],
          [-0.25, 1.03],
          [0.07, 1.03],
        ],
        { sharp: true },
      );
      const count = Math.round((half * 2 * r) / 0.11);
      fine(d, () => {
        for (let k = 0; k <= count; k++) {
          const a = half * ((2 * k) / count - 1);
          const [c, s] = [Math.cos(a), Math.sin(a)];
          slab(d, c * (r + 0.024), 0.13, s * (r + 0.024), 0.014, 1, 0.022, a);
        }
      });
      warmLine(d);
      const low = Array.from({ length: 25 }, (_, i): Vec3 => {
        const a = half * ((2 * i) / 24 - 1);
        return [Math.cos(a) * (r - 0.03), 0.085, Math.sin(a) * (r - 0.03)];
      });
      d.tube(low, 0.012, 4);
      fine(d, () => deskThings(d, rng, r, half));
    },
  };
}

/** A lamp, the guest book with its pen, a bell and a vase. */
function deskThings(d: Draft, rng: Random, r: number, half: number): void {
  const on = (t: number, back: number): readonly [x: number, z: number, turn: number] => {
    const a = half * t;
    return [Math.cos(a) * (r - back), Math.sin(a) * (r - back), a];
  };
  const top = 1.091;
  {
    const [x, z] = on(0.72, 0.1);
    brass(d);
    lathe(
      d,
      x,
      z,
      [
        [0.075, top],
        [0.07, top + 0.014],
        [0.014, top + 0.03],
        [0.011, top + 0.32],
      ],
      14,
      { plain: true },
    );
    glow(d);
    orb(d, x, top + 0.38, z, 0.085, { sides: 14, rows: 8 });
  }
  {
    const [x, z, a] = on(0.12, 0.08);
    d.use('plaster', [0.95, 0.9, 0.78], 0.05, 0.4);
    for (const side of [-1, 1])
      slab(
        d,
        x + Math.cos(a) * 0.01 - Math.sin(a) * side * 0.105,
        top,
        z + Math.sin(a) * 0.01 + Math.cos(a) * side * 0.105,
        0.14,
        top + 0.018,
        0.1,
        a,
        { bevel: 0.006 },
      );
    d.use('plaster', [0.12, 0.3, 0.3], 0.05, 0.4);
    slab(d, x, top - 0.001, z, 0.15, top + 0.005, 0.215, a);
    d.use('plaster', [0.2, 0.24, 0.34], 0, 0.4);
    const right: Vec3 = [Math.sin(a), 0, -Math.cos(a)];
    const up: Vec3 = [-Math.cos(a), 0, -Math.sin(a)];
    for (const side of [-1, 1])
      strokes(
        d,
        { o: [x + right[0] * side * 0.105, top + 0.0185, z + right[2] * side * 0.105], right, up },
        Array.from({ length: 7 }, (_, k) => {
          const y = 0.09 - k * 0.028;
          const long = 0.04 + rng.next() * 0.1;
          return Array.from(
            { length: 9 },
            (_v, i) => [-0.075 + (long * i) / 8, y + (i % 2 ? 0.006 : 0)] as const,
          );
        }),
        0.0016,
      );
    brass(d);
    rod(
      d,
      [x - 0.02 + right[0] * 0.26, top + 0.006, z + right[2] * 0.26],
      [x + 0.1 + right[0] * 0.3, top + 0.006, z + right[2] * 0.3],
      0.005,
      6,
    );
  }
  {
    const [x, z] = on(-0.24, 0.07);
    wood(d, 0.5);
    lathe(
      d,
      x,
      z,
      [
        [0.062, top],
        [0.06, top + 0.012],
        [0, top + 0.013],
      ],
      16,
      { plain: true },
    );
    brass(d);
    lathe(
      d,
      x,
      z,
      [
        [0.05, top + 0.014],
        [0.046, top + 0.035],
        [0.022, top + 0.052],
        [0.006, top + 0.055],
        [0.006, top + 0.066],
        [0, top + 0.068],
      ],
      16,
      { plain: true },
    );
  }
  {
    const [x, z] = on(-0.74, 0.1);
    pot(d, x, top, z, 0.075, 0.13, [0.16, 0.5, 0.48]);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const h = 0.2 + rng.next() * 0.16;
      const o = 0.03 + rng.next() * 0.09;
      d.use('planter', [0.42, 0.7, 0.3], 0.1, 0.3);
      const head: Vec3 = [x + Math.cos(a) * o, top + 0.12 + h, z + Math.sin(a) * o];
      d.tube([[x, top + 0.1, z], head], 0.003, 3);
      d.use('ceramic', k % 3 ? [0.95, 0.62, 0.16] : [0.86, 0.32, 0.2], 0, 0.3);
      orb(d, ...head, 0.022, { tall: 0.7, sides: 6, rows: 4 });
    }
  }
  // On the desk itself: books and a mug
  const [x, z] = on(0.42, 0.42);
  bookStack(d, rng, x, 0.782, z, 3);
  const [bx, bz] = on(-0.3, 0.42);
  bookStack(d, rng, bx, 0.782, bz, 1);
}

/** Round bed with a seat of slats around it. `plants` fills it with what grows there. */
export function treeBed(
  x: number,
  z: number,
  inner: number,
  shell: Paint,
  plants: (d: Draft, rng: Random, top: number) => void,
): Piece {
  const outer = inner + 0.6;
  return {
    x,
    z,
    large: true,
    more: [0, 1, 2, 3].map((k) => ({
      x: 0,
      z: 0,
      turn: (k / 4) * Math.PI,
      hx: outer - 0.02,
      hz: outer * 0.4,
      top: 0.46,
      walkable: true,
    })),
    draw(d, rng) {
      paintWith(d, shell);
      const wall: Profile = [
        [inner + 0.02, 0],
        [inner + 0.02, 0.4],
        [inner + 0.05, 0.6],
        [inner + 0.02, 0.645],
        [inner - 0.05, 0.65],
        [inner - 0.09, 0.62],
        [inner - 0.09, 0.5],
      ];
      lathe(d, 0, 0, wall, 48);
      lathe(
        d,
        0,
        0,
        [
          [inner + 0.44, 0],
          [inner + 0.4, 0.08],
          [inner + 0.3, 0.36],
          [inner + 0.34, 0.4],
        ],
        48,
      );
      warmLine(d);
      d.tube(hoop(0, 0.03, 0, inner + 0.47, 48), 0.012, 4);
      slats(d, arc(0, 0, inner + 0.06, 0, TAU), 48, 0, 0.54, 0.45, 0.3);
      soil(d);
      disc(d, 0, 0.56, 0, inner - 0.08, 32);
      plants(d, rng, 0.56);
    },
  };
}

/** Sofa that follows a circle. Whoever sits on it looks at the middle, where a table fits. */
export function roundSofa(
  x: number,
  z: number,
  turn: number,
  r: number,
  half: number,
  tint: Vec3,
): Piece {
  return {
    x,
    z,
    turn,
    more: [
      ...bowBoxes(r, half, -0.78, -0.16, 0.44, 5, true),
      ...bowBoxes(r, half, -0.18, 0.04, 0.84, 5),
    ],
    draw(d, rng) {
      const seats = Math.round((half * 2 * r) / 0.78);
      wood(d, 0.5);
      for (let k = 0; k <= seats; k++) {
        const a = half * ((2 * k) / seats - 1) * 0.97;
        for (const back of [0.12, 0.66])
          slab(d, Math.cos(a) * (r - back), 0, Math.sin(a) * (r - back), 0.024, 0.14, 0.024, a);
      }
      const whole = arc(0, 0, r, -half, half);
      d.use('fabric', tint, 0.1, 0.1, 0.9);
      sweep(d, whole, 20, [
        [0.02, 0.12],
        [0.03, 0.28],
        [-0.74, 0.28],
        [-0.74, 0.12],
        [0.02, 0.12],
      ]);
      const gap = 0.012 / r;
      for (let k = 0; k < seats; k++) {
        const from = half * ((2 * k) / seats - 1) + gap;
        const to = half * ((2 * (k + 1)) / seats - 1) - gap;
        const part: Path = arc(0, 0, r, from, to);
        sweep(
          d,
          part,
          4,
          [
            [-0.2, 0.28],
            [-0.76, 0.28],
            [-0.78, 0.32],
            [-0.77, 0.4],
            [-0.72, 0.435],
            [-0.2, 0.43],
          ].toReversed() as unknown as Profile,
          { sharp: false },
        );
        sweep(
          d,
          part,
          4,
          [
            [0.05, 0.28],
            [0.065, 0.6],
            [0.05, 0.8],
            [0, 0.85],
            [-0.07, 0.83],
            [-0.12, 0.74],
            [-0.2, 0.43],
          ],
          { sharp: false },
        );
      }
      for (let k = 0; k < seats; k++) {
        if (rng.chance(0.45)) continue;
        const a = half * ((2 * (k + 0.5)) / seats - 1) + rng.range(-0.05, 0.05);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        d.use('fabric', rng.pick(ACCENTS), 0.1, rng.next() * 0.4);
        plank(
          d,
          [c * (r - 0.32), 0.44, s * (r - 0.32)],
          [c * (r - 0.2), 0.78, s * (r - 0.2)],
          0.36,
          0.12,
          [-c, 0.3, -s],
          { bevel: 0.05 },
        );
      }
    },
  };
}

/** Low round table with something to read and something that grows. */
export function lowTable(x: number, z: number, r: number, foot: Paint): Piece {
  return {
    x,
    z,
    solid: { hx: r * 0.86, hz: r * 0.86, top: 0.4, walkable: true },
    draw(d, rng) {
      paintWith(d, foot);
      lathe(
        d,
        0,
        0,
        [
          [r * 0.62, 0],
          [r * 0.6, 0.02],
          [r * 0.3, 0.14],
          [r * 0.3, 0.24],
          [r * 0.8, 0.37],
        ],
        28,
        { plain: true },
      );
      wood(d, 0.2);
      lathe(
        d,
        0,
        0,
        [
          [r - 0.03, 0.365],
          [r, 0.375],
          [r, 0.395],
          [r - 0.012, 0.405],
        ],
        36,
        { plain: true },
      );
      disc(d, 0, 0.405, 0, r - 0.012, 36);
      bookStack(d, rng, r * 0.3, 0.406, r * 0.34, 2);
      bookStack(d, rng, -r * 0.35, 0.406, r * 0.25, 1);
      pot(d, r * 0.05, 0.406, -r * 0.4, 0.085, 0.12, rng.pick(ACCENTS));
      for (let k = 0; k < 12; k++) {
        const a = k * 2.4;
        d.use('planter', [0.5, 0.8, 0.36], 0.1, 0.3);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const o = 0.05 + (k % 3) * 0.035;
        d.tube(
          [
            [r * 0.05, 0.51, -r * 0.4],
            [r * 0.05 + c * o * 0.7, 0.62, -r * 0.4 + s * o * 0.7],
            [r * 0.05 + c * o * 1.7, 0.6, -r * 0.4 + s * o * 1.7],
          ],
          (t) => 0.007 * (1 - t) + 0.001,
          4,
        );
      }
    },
  };
}

/** Rug that follows a circle, with a border. */
export function roundRug(x: number, z: number, r: number, tint: Vec3, rim: Vec3): Piece {
  return {
    x,
    z,
    draw(d) {
      d.use('fabric', rim, 0.1, 0.05);
      lathe(
        d,
        0,
        0,
        [
          [r, 0],
          [r - 0.005, 0.01],
          [r - 0.16, 0.012],
        ],
        48,
      );
      d.use('fabric', tint, 0.1, 0.05);
      lathe(
        d,
        0,
        0,
        [
          [r - 0.16, 0.012],
          [r * 0.45, 0.0125],
        ],
        48,
      );
      d.use('fabric', rim, 0.1, 0.05);
      disc(d, 0, 0.0125, 0, r * 0.45, 36);
    },
  };
}

/** One line of the directory: a floor and what is there. */
export type Entry = readonly [floor: number, what: string];

/** Tall slab beside the way that tells who lives and works on which floor. */
export function directory(
  x: number,
  z: number,
  turn: number,
  body: Paint,
  ink: Paint,
  tiles: readonly Vec3[],
  title: string,
  entries: readonly Entry[],
): Piece {
  const half = 0.5;
  const tall = 0.72 + entries.length * 0.165;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.1, hz: half + 0.02, top: tall },
    glow: { x: 0.5, y: 2, power: 0.5 },
    draw(d) {
      brass(d);
      slab(d, 0, 0, 0, 0.16, 0.03, half + 0.08, 0, { bevel: 0.008 });
      paintWith(d, body);
      slab(d, 0, 0.03, 0, 0.07, tall, half, 0, { bevel: 0.02 });
      warmLine(d);
      const y = tall - 0.07;
      for (const side of [-1, 1])
        rod(d, [side * 0.075, y, half - 0.07], [side * 0.075, y, -half + 0.07], 0.009, 4);
      fine(d, () => {
        for (const side of [0, Math.PI]) list(d.at(0, 0, 0, side), half, tall);
      });
    },
  };

  /** One line per group of floors: a coloured tile, the number and the name. */
  function list(d: Draft, wide: number, high: number): void {
    const right: Vec3 = [0, 0, -1];
    const up: Vec3 = [0, 1, 0];
    const face = 0.0705;
    paintWith(d, ink);
    const size = Math.min(0.085, 0.085 / Math.max(1, widthOf(title, 0.085) / (wide * 2 - 0.16)));
    const board = { o: [face, 0, 0] as Vec3, right, up };
    strokes(d, board, letters(title, -wide + 0.09, high - 0.24, size), 0.0062);
    d.quad(
      [face + 0.0004, high - 0.302, wide - 0.09],
      [face + 0.0004, high - 0.302, -wide + 0.09],
      [face + 0.0004, high - 0.298, -wide + 0.09],
      [face + 0.0004, high - 0.298, wide - 0.09],
    );
    entries.forEach(([floor, what], k) => {
      const y = high - 0.42 - k * 0.165;
      d.use('ceramic', tiles[k % tiles.length]!, 0.05, 0.3);
      slab(d, face, y - 0.045, wide - 0.135, 0.008, y + 0.045, 0.045, 0, { bevel: 0.004 });
      paintWith(d, ink);
      const digits = String(floor);
      strokes(
        d,
        board,
        [
          ...letters(digits, -wide + 0.31 - widthOf(digits, 0.055), y - 0.0275, 0.055),
          ...letters(what, -wide + 0.37, y - 0.024, 0.048),
        ],
        0.0042,
      );
    });
  }
}

/** Letters of brass that stand in front of a wall behind x = 0. */
export function nameOnWall(x: number, y: number, z: number, text: string, size: number): Piece {
  return {
    x,
    y,
    z,
    large: true,
    draw(d) {
      brass(d);
      for (const line of letters(text, -widthOf(text, size) / 2, 0, size))
        for (let i = 1; i < line.length; i++) {
          const [a, b] = [line[i - 1]!, line[i]!];
          d.tube(
            [
              [0.05, a[1], -a[0]],
              [0.05, b[1], -b[0]],
            ],
            size * 0.055,
            4,
          );
        }
    },
  };
}

/** Shelves for the post of everybody in the house: letters, parcels, and here and there a plant. */
export const postShelves = (
  x: number,
  z: number,
  turn: number,
  half: number,
  tall: number,
): Piece =>
  shelves(x, z, turn, {
    half,
    deep: 0.36,
    tall,
    levels: Array.from({ length: Math.floor((tall - 0.1) / 0.36) }, (_, k) => 0.06 + k * 0.36),
    fill(d, rng, level, from, to) {
      let at = from + 0.05;
      while (at < to - 0.12) {
        const wide = rng.range(0.08, 0.2);
        const deep = rng.range(0.08, 0.13);
        const high = rng.range(0.06, 0.24);
        if (rng.chance(0.3)) {
          at += wide;
          continue;
        }
        const z0 = Math.min(at + wide / 2, to - wide / 2);
        const tone = rng.range(0.8, 1.15);
        if (rng.chance(0.16)) pot(d, 0.2, level, z0, 0.055, 0.1, rng.pick(ACCENTS));
        else {
          d.use(
            'plaster',
            rng.chance(0.75) ? [0.72 * tone, 0.52 * tone, 0.32 * tone] : rng.pick(ACCENTS),
            0.1,
            0.4,
          );
          slab(d, 0.2, level, z0, deep, level + high, wide / 2 - 0.01, rng.range(-0.08, 0.08), {
            bevel: 0.003,
          });
          d.use('plaster', [0.93, 0.88, 0.76], 0.05, 0.4);
          slab(
            d,
            0.2,
            level + high * 0.45,
            z0,
            deep + 0.002,
            level + high * 0.55,
            wide / 2 - 0.008,
            0,
            { bevel: 0 },
          );
        }
        at += wide + 0.02;
      }
    },
  });

/** Ring of light on thin cords. */
export function ringLamp(
  x: number,
  z: number,
  y: number,
  r: number,
  top: number,
  power: number,
  rim: Paint,
  tilt = 0,
): Piece {
  return {
    x,
    z,
    large: true,
    glow: { y: y - 0.1, power },
    draw(d) {
      const [u, v]: [Vec3, Vec3] = [
        [Math.cos(tilt), Math.sin(tilt), 0],
        [0, 0, 1],
      ];
      paintWith(d, rim);
      d.tube(hoop(0, y + 0.035, 0, r, 48, u, v), 0.045, 6);
      glow(d);
      d.tube(hoop(0, y - 0.012, 0, r, 48, u, v), 0.03, 6);
      fine(d, () => {
        d.use('iron', [0.3, 0.3, 0.32], 0.1, 0.3);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * TAU + 0.5;
          const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
          d.tube(
            [
              [c * u[0], y + 0.05 + c * u[1], s],
              [c * 0.12, top, s * 0.12],
            ],
            0.005,
            4,
          );
        }
      });
      brass(d);
      lathe(
        d,
        0,
        0,
        [
          [r * 0.12 + 0.05, top - 0.03],
          [r * 0.12 + 0.06, top],
        ],
        16,
      );
    },
  };
}
