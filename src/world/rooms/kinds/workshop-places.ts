import type { Random } from '../../random.ts';
import { basket, bow, fine, iron, plank, rubber, slab, steel } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, disc, lathe } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { board, writing } from '../furniture.ts';
import type { Piece, Room } from '../room.ts';
import { wheel } from './workshop-cycle.ts';
import {
  chassis,
  clock,
  fan,
  radio,
  sewingMachine,
  tag,
  teddy,
  toaster,
  toolbox,
} from './workshop-goods.ts';
import { partShelves, pegs, samovar, teapot } from './workshop-machines.ts';
import {
  CREAM,
  UP,
  benchAt,
  bin,
  jarAt,
  lying,
  mug,
  posed,
  roll,
  stoolAt,
  vice,
  workLamp,
} from './workshop-things.ts';
import { toolWall } from './workshop-tools.ts';

/** The places of a repair workshop: each of them is a bench, a table or shelves with its things. */

const [TEAL, CORAL, SUN, SKY, PLUM] = ACCENTS as [Vec3, Vec3, Vec3, Vec3, Vec3];
const GREEN: Vec3 = [0.1, 0.27, 0.2];
const flat = { bevel: 0 };

/** Long timber below the beams, on posts with braces. The posts divide the room. */
export function purlin(room: Room, x: number, posts: readonly number[], hung?: number): Piece {
  const { z0, z1, height } = room;
  const [low, high, w] = [height - 0.46, height - 0.24, 0.09];
  const tone = (d: Draft): void => void d.use('beam', [0.74, 0.52, 0.36], 0.12, 0.2, 0.9);
  return {
    x,
    z: 0,
    large: true,
    more: posts.map((z) => ({ x: 0, z, hx: 0.1, hz: 0.1, top: 2.5 })),
    draw(d) {
      tone(d);
      // Its upper side lies below the beams, where nobody sees it.
      d.quad([w, low, z1], [w, low, z0], [w, high, z0], [w, high, z1]);
      d.quad([-w, low, z0], [-w, low, z1], [-w, high, z1], [-w, high, z0]);
      d.quad([-w, low, z0], [w, low, z0], [w, low, z1], [-w, low, z1]);
      for (const z of posts) {
        tone(d);
        slab(d, 0, 0.12, z, 0.085, low, 0.085, 0, { bevel: 0.012 });
        for (const s of [-1, 1])
          plank(
            d,
            [0, 2.02, z + s * 0.05],
            [0, low + 0.03, z + s * 0.62],
            0.11,
            0.1,
            [1, 0, 0],
            flat,
          );
        iron(d);
        slab(d, 0, 0, z, 0.105, 0.14, 0.105, 0, { bevel: 0.008 });
      }
      if (hung === undefined) return;
      // Finished wheels hang out of the way.
      for (let k = 0; k < 3; k++) {
        const [y, z] = [low - 0.4, hung + (k - 1) * 0.42];
        wheel(d, [0, y, z], [Math.cos(k * 0.25), 0, Math.sin(k * 0.25)], UP, 0.33, k === 1);
        iron(d);
        d.tube(
          [
            [0, y + 0.28, z],
            [0, low, z],
          ],
          0.005,
          4,
        );
      }
    },
  };
}

/** The boards with tools, by their numbers. */
export const tools = (x: number, z: number, boards: readonly number[]): Piece => ({
  x,
  z,
  large: true,
  draw: (d, rng) => toolWall(d, rng, boards, 1.14, 2.42),
});

/** Bench below the tools, with vices at both ends. */
export function toolBench(x: number, z: number, half: number, tint: Vec3): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.36, hz: half, top: 0.92 },
    draw(d, rng) {
      benchAt(d, 0.36, half, 0.9, half > 2 ? 3 : 2);
      const y = 0.9;
      vice(d, 0.24, y, half - 0.35, [0.1, 0.42, 0.5]);
      vice(d, 0.24, y, -half + 0.45, [0.8, 0.26, 0.14], 0.08);
      radio(d, -0.14, y, half * 0.5, 0.2, SUN);
      toolbox(d, rng, -0.02, y, -half * 0.5, 0.25);
      workLamp(d, -0.2, y, -0.35, -0.5, tint);
      fan(d, -0.08, y, half * 0.32, -0.35, SKY);
      // Crates on the shelf below, beside the drawers
      const free = half > 2 ? -0.75 : -0.45;
      const room = half - 0.12 - free;
      const crates = Math.round(room / 0.56);
      for (let k = 0; k < crates; k++)
        if (!rng.chance(0.15))
          bin(d, rng, [0.02, 0.225, free + ((k + 0.5) / crates) * room], [0.26, 0.28, 0.23]);
      fine(d, () => {
        const inside: Vec3[] = [CREAM, [0.4, 0.42, 0.44], SUN, [0.5, 0.3, 0.16]];
        for (const [k, content] of inside.entries())
          jarAt(d, -0.25, y, 0.15 + k * 0.1, content, 0.038, 0.1 + (k % 2) * 0.03);
        mug(d, 0.18, y, 0.6, TEAL);
        // Hub of a bicycle on a cloth
        d.use('fabric', [0.7, 0.62, 0.5], 0.1, 0.05);
        slab(d, 0.08, y, 0.12, 0.17, y + 0.004, 0.22, 0.15, flat);
        steel(d);
        d.tube(
          [
            [0.02, y + 0.03, 0],
            [0.1, y + 0.03, 0.09],
          ],
          0.024,
          8,
        );
        for (let k = 0; k < 6; k++) {
          const [a, b] = [0.02 + (k % 3) * 0.05, 0.2 + (k % 2) * 0.06];
          slab(d, a, y + 0.004, b, 0.012, y + 0.016, 0.012, k, flat);
        }
      });
    },
  };
}

/** What nobody needs any more, for everybody who does. */
export function share(x: number, z: number, tint: Vec3): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.42, hz: 0.82, top: 0.86 },
    draw(d, rng) {
      d.use('ceramic', tint, 0.1, 0.3);
      slab(d, 0, 0.08, 0, 0.36, 0.56, 0.78, 0, { bevel: 0.01 });
      wood(d, 0.3);
      slab(d, 0, 0, 0, 0.32, 0.08, 0.74, 0, flat);
      slab(d, 0, 0.56, 0, 0.42, 0.6, 0.82, 0, { bevel: 0.01 });
      for (const side of [0, Math.PI]) {
        const own = d.at(0, 0, 0, side);
        for (const k of [-1, 0, 1])
          bin(own, rng, [0.2, 0.6, k * 0.52], [0.19, 0.24, 0.24], k ? undefined : side ? SKY : SUN);
      }
      // Its sign can be read from both sides.
      wood(d, 0.4);
      for (const s of [-1, 1]) slab(d, 0, 0.6, s * 0.3, 0.014, 1.12, 0.014, 0, flat);
      for (const side of [0, Math.PI])
        board(0.001, 0, 0, 0, 0.84, 0.32, (own) => [
          ...writing(own, -0.12, 0.02, 0.46, 0.05),
          ...writing(own, -0.12, -0.08, 0.4, 0.035),
          bow(-0.26, 0.05, 0.045, 0, 6.3, 10),
          bow(-0.26, 0, 0.1, 3.5, 5.9, 8),
        ]).draw(d.at(0, 1.26, 0, side), rng);
    },
  };
}

/** Shelves with boxes. Their back stands at the wall. */
export function store(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 0.22, z: 0, hx: 0.22, hz: half, top: 2.2 }],
    draw(d, rng) {
      const tall = 2.16;
      partShelves(d, rng, half, 0.42, [0.12, 0.66, 1.2, 1.7], tall);
      wood(d, 0.4);
      const top = tall + 0.03;
      slab(d, 0.21, tall, 0, 0.21, top, half, 0, flat);
      basket(d, 0.21, top, half - 0.4, 0.15, 0.19, 0.26, { sides: 14, rows: 5 });
      for (const [k, tint] of [CORAL, SKY, SUN].entries())
        roll(d, [0.2, top + 0.13, half - 0.85 - k * 0.07], [1, 0, 0], UP, 0.11, tint);
      lantern(d, 0.22, top, -half + 0.4);
      if (half < 1.6) return;
      // Suitcases that wait for new locks
      const leather: Vec3 = [0.5, 0.3, 0.16];
      for (const [k, tint] of [PLUM, leather].entries()) {
        const [y, b] = [top + k * 0.17, half - 1.8];
        d.use('plaster', tint, 0.15, 0.3);
        slab(d, 0.2, y, b + k * 0.04, 0.17, y + 0.16, 0.33 - k * 0.05, 0, { bevel: 0.02 });
        brass(d);
        for (const s of [-1, 1])
          slab(d, 0.372, y + 0.07, b + s * 0.2, 0.004, y + 0.1, 0.018, 0, flat);
      }
      wheel(d, [0.12, top + 0.34, -half + 1.2], [0.35, 0, -0.9367], UP, 0.33, true);
    },
  };
}

/** Lantern of a boat. */
function lantern(d: Draft, x: number, y: number, z: number): void {
  const turned = (line: readonly (readonly [number, number])[]): void =>
    lathe(
      d,
      x,
      z,
      line.map(([r, h]) => [r, y + h] as const),
      10,
      { plain: true },
    );
  brass(d);
  turned([
    [0.1, 0],
    [0.1, 0.05],
    [0.07, 0.07],
  ]);
  turned([
    [0.09, 0.23],
    [0.07, 0.28],
    [0.02, 0.32],
    [0, 0.33],
  ]);
  d.use('emissive', [1, 0.8, 0.5], 0, 0.1);
  turned([
    [0.065, 0.07],
    [0.08, 0.15],
    [0.065, 0.23],
  ]);
}

/** Chalk on the slate, with a small picture in front of each course. */
export function courses(rng: Random): (readonly Vec2[])[] {
  const row = (k: number): number => 0.17 - k * 0.2;
  const x = -0.6;
  const lines: (readonly Vec2[])[] = [
    ...writing(rng, -0.42, 0.42, 0.9, 0.1),
    [
      [-0.44, 0.37],
      [0.44, 0.38],
    ],
  ];
  for (let k = 0; k < 4; k++)
    lines.push(
      ...writing(rng, -0.43, row(k) - 0.02, 0.72, 0.05),
      ...writing(rng, 0.42, row(k) - 0.02, 0.24, 0.05),
    );
  const [bike, bulb, sock, wind] = [row(0), row(1), row(2), row(3)];
  for (const s of [-1, 1]) lines.push(bow(x + s * 0.055, bike - 0.02, 0.036, 0, 6.3, 10));
  lines.push(
    [
      [x - 0.055, bike - 0.02],
      [x - 0.03, bike + 0.03],
      [x + 0.035, bike + 0.035],
      [x - 0.005, bike - 0.02],
      [x - 0.055, bike - 0.02],
    ],
    [
      [x + 0.055, bike - 0.02],
      [x + 0.03, bike + 0.055],
      [x + 0.055, bike + 0.06],
    ],
    bow(x, bulb + 0.02, 0.045, -1, 4.15, 12),
    [
      [x - 0.024, bulb - 0.02],
      [x - 0.02, bulb - 0.055],
      [x + 0.02, bulb - 0.055],
      [x + 0.024, bulb - 0.02],
    ],
    [
      [x - 0.03, sock + 0.06],
      [x + 0.015, sock + 0.06],
      [x + 0.018, sock - 0.005],
      [x + 0.065, sock - 0.035],
      [x + 0.05, sock - 0.06],
      [x - 0.01, sock - 0.055],
      [x - 0.03, sock - 0.02],
      [x - 0.03, sock + 0.06],
    ],
  );
  for (const a of [1.6, 3.7, 5.8]) {
    const at = (turn: number, r: number): Vec2 => [
      x + Math.cos(a + turn) * r,
      wind + Math.sin(a + turn) * r,
    ];
    lines.push([at(0, 0.01), at(-0.25, 0.05), at(0, 0.075), at(0, 0.01)]);
  }
  return lines;
}

/** The table along x with everything that people brought today. */
export function longTable(x: number, z: number, tint: Vec3): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 1.7, hz: 0.52, top: 0.78 },
    draw(d, rng) {
      const y = 0.76;
      wood(d, 0.55);
      slab(d, 0, y - 0.05, 0, 1.7, y, 0.52, 0, { bevel: 0.012 });
      d.use('beam', [0.8, 0.58, 0.42], 0.12, 0.3, 0.8);
      for (const s of [-1, 1]) {
        const a = s * 1.2;
        for (const b of [-1, 1])
          plank(d, [a, 0, b * 0.42], [a, y - 0.05, b * 0.2], 0.08, 0.05, [1, 0, 0], flat);
        slab(d, a, 0.3, 0, 0.022, 0.36, 0.33, 0, flat);
      }
      slab(d, 0, 0.305, 0, 1.2, 0.35, 0.025, 0, flat);
      fine(d, () => projects(d, rng, y, tint));
    },
  };
}

function projects(d: Draft, rng: Random, y: number, tint: Vec3): void {
  const mat = (a: number, b: number, turn: number, dye: Vec3): void => {
    d.use('fabric', dye, 0.1, 0.05);
    slab(d, a, y, b, 0.24, y + 0.004, 0.2, turn, flat);
  };
  // An old radio, and what is in it
  mat(-1.05, -0.2, 0.1, [0.16, 0.3, 0.28]);
  chassis(d, -1.02, y + 0.004, -0.2, 1.8);
  posed(d, [-1.42, y + 0.08, 0.2], ...lying(1.1), (own) => radio(own, 0, 0, 0, 0, SKY));
  workLamp(d, -0.62, y, 0.22, -2.3, tint);
  // A lamp that has lost its foot
  mat(1.05, 0.24, -0.08, [0.5, 0.2, 0.14]);
  posed(d, [0.92, y + 0.076, 0.3], ...lying(-0.5), (own) => workLamp(own, 0, 0, 0, 0, TEAL));
  clock(d, 0.52, y, -0.26, -1.2, CORAL);
  brass(d);
  for (const [a, b, r] of [
    [0.66, -0.12, 0.022],
    [0.72, -0.18, 0.015],
    [0.71, -0.09, 0.011],
  ] as const)
    lathe(
      d,
      a,
      b,
      [
        [r, y],
        [r, y + 0.005],
        [0, y + 0.0055],
      ],
      9,
      { plain: true },
    );
  toaster(d, 1.38, y, -0.24, -1.9, CREAM);
  toolbox(d, rng, 0.02, y, 0.04, 1.5);
  teapot(d, -0.32, y, -0.12, PLUM);
  mug(d, -0.5, y, -0.33, SKY);
  mug(d, 0.42, y, 0.33, SUN);
  mug(d, 1.02, y, -0.36, CREAM);
  for (const [k, content] of [CREAM, SUN, GREEN].entries())
    jarAt(d, -0.12 + k * 0.095, y, -0.4 + (k % 2) * 0.05, content, 0.036, 0.09);
  // Screwdrivers beside the work
  for (const [k, dye] of [CORAL, TEAL, SUN].entries()) {
    const [a, b] = [-0.78 + k * 0.035, -0.4 - k * 0.028];
    d.use('ceramic', dye, 0.05, 0.3);
    d.tube(
      [
        [a, y + 0.012, b],
        [a + 0.09, y + 0.012, b + 0.01],
      ],
      0.012,
      6,
    );
    steel(d);
    d.tube(
      [
        [a + 0.09, y + 0.012, b + 0.01],
        [a + 0.19, y + 0.01, b + 0.02],
      ],
      0.003,
      4,
    );
  }
}

export function teaTable(x: number, z: number, turn = 0): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.42, hz: 0.3, top: 0.4 },
    draw(d) {
      wood(d, 0.7);
      slab(d, 0, 0.36, 0, 0.42, 0.4, 0.3, 0, { bevel: 0.012 });
      for (const a of [-0.35, 0.35])
        for (const b of [-0.23, 0.23]) slab(d, a, 0, b, 0.02, 0.36, 0.02, 0, flat);
      fine(d, () => {
        teapot(d, 0.02, 0.4, 0.05, CORAL);
        mug(d, 0.24, 0.4, 0.12, TEAL);
        mug(d, -0.2, 0.4, -0.1, SUN);
        mug(d, 0.18, 0.4, -0.16, CREAM);
        // Manuals that everybody has read
        for (const [k, tint] of [SKY, CORAL].entries()) {
          const y = 0.4 + k * 0.014;
          d.use('plaster', tint, 0.1, 0.3);
          slab(d, -0.24, y, 0.12, 0.08, y + 0.014, 0.11, k * 0.4, flat);
        }
      });
    },
  };
}

/** Low cupboard with a samovar, and mugs on hooks above it. */
export function cupboard(x: number, z: number, turn: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.25, hz: 0.45, top: 0.9 },
    draw(d) {
      wood(d, 0.35);
      slab(d, 0, 0.84, 0, 0.26, 0.88, 0.46, 0, { bevel: 0.01 });
      d.use('ceramic', tint, 0.1, 0.3);
      slab(d, 0, 0.06, 0, 0.23, 0.84, 0.44, 0, { bevel: 0.008 });
      wood(d, 0.6);
      for (const b of [-0.22, 0.22]) slab(d, 0.232, 0.1, b, 0.008, 0.8, 0.2, 0, { bevel: 0.003 });
      brass(d);
      for (const b of [-0.045, 0.045]) slab(d, 0.246, 0.5, b, 0.008, 0.6, 0.006, 0, flat);
      samovar(d, -0.02, 0.88, -0.12);
      const own = d.at(-0.26, 0, 0, 0);
      pegs(own, 1.62, 0.42, 5).forEach(([a, b, c], k) =>
        mug(own, a + 0.02, b - 0.085, c, ACCENTS[k]!),
      );
      jarAt(d, 0.02, 0.88, 0.22, [0.42, 0.5, 0.22], 0.055, 0.15);
      jarAt(d, -0.08, 0.88, 0.34, [0.6, 0.26, 0.12], 0.05, 0.13);
    },
  };
}

/** Table with a sewing machine. Whoever works here looks out of the window. */
export function sewing(x: number, z: number, basketAt: -1 | 1, tint: Vec3): Piece {
  const b = basketAt * 1.1;
  return {
    x,
    z,
    solid: { hx: 0.36, hz: 0.78, top: 0.78 },
    more: [{ x: 0.1, z: b, hx: 0.2, hz: 0.2, top: 0.6 }],
    glow: { x: 0, y: 1.3, z: 0.5, power: 0.7 },
    draw(d) {
      wood(d, 0.4);
      slab(d, 0, 0.7, 0, 0.36, 0.74, 0.78, 0, { bevel: 0.01 });
      iron(d);
      for (const s of [-1, 1])
        for (const a of [-1, 1])
          d.tube(
            [
              [a * 0.3, 0, s * 0.7],
              [a * 0.06, 0.36, s * 0.7],
              [a * 0.24, 0.7, s * 0.7],
            ],
            0.014,
            5,
          );
      d.tube(
        [
          [0, 0.36, -0.7],
          [0, 0.36, 0.7],
        ],
        0.012,
        5,
      );
      const y = 0.74;
      sewingMachine(d, 0.02, y, -0.05, Math.PI);
      workLamp(d, 0.16, y, 0.52, Math.PI + 0.7, tint);
      // A coat with a new patch, and cloth in all colours
      fine(d, () => {
        d.use('fabric', SKY, 0.1, 0.05);
        slab(d, -0.12, y, 0.36, 0.17, y + 0.035, 0.2, 0.2, { bevel: 0.014 });
        d.use('fabric', SUN, 0.1, 0.05);
        slab(d, -0.14, y + 0.035, 0.38, 0.06, y + 0.039, 0.06, 0.6, flat);
        for (const [k, dye] of [CORAL, CREAM, PLUM].entries()) {
          const h = y + k * 0.03;
          d.use('fabric', dye, 0.1, 0.62 * (k % 2));
          slab(d, 0.05, h, -0.55, 0.15, h + 0.03, 0.17, k * 0.12, { bevel: 0.01 });
        }
      });
      basket(d, 0.1, 0, b, 0.16, 0.2, 0.36, { sides: 14, rows: 5 });
      for (const [k, dye] of [TEAL, SUN, CORAL, CREAM].entries()) {
        const [c, s] = [Math.cos(k * 1.7) * 0.08, Math.sin(k * 1.7) * 0.08];
        const top = 0.78 + k * 0.05;
        d.use('fabric', dye, 0.1, 0.05);
        d.tube(
          [
            [0.1 + c, 0.05, b + s],
            [0.1 + c * 1.9, top, b + s * 1.9],
            [0.1 + c * 1.9, top + 0.005, b + s * 1.9],
          ],
          (t) => (t === 1 ? 0 : 0.045),
          8,
        );
      }
    },
  };
}

/** Low round table where children take things apart. */
export function kidsTable(x: number, z: number, tints: readonly Vec3[]): Piece {
  const seats = [0.5, 2.5, 4.4].map((a): Vec2 => [Math.cos(a) * 0.68, Math.sin(a) * 0.68]);
  return {
    x,
    z,
    solid: { hx: 0.36, hz: 0.36, top: 0.46 },
    more: seats.map(([a, b]) => ({ x: a, z: b, hx: 0.14, hz: 0.14, top: 0.3, walkable: true })),
    draw(d, rng) {
      const y = 0.46;
      d.use('ceramic', tints[0]!, 0.1, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [0.4, y - 0.03],
          [0.42, y - 0.02],
          [0.42, y - 0.005],
          [0.41, y],
          [0, y],
        ],
        20,
        { plain: true, sharp: true },
      );
      wood(d, 0.4);
      for (const a of [0.3, 1.9, 3.4, 5])
        d.tube(
          [
            [Math.cos(a) * 0.24, y - 0.03, Math.sin(a) * 0.24],
            [Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34],
          ],
          0.018,
          6,
        );
      for (const [k, [a, b]] of seats.entries()) stoolAt(d, a, b, 0.3, tints[(k + 1) % 5]);
      fine(d, () => {
        clock(d, -0.12, y, 0.08, 0.6, tints[3]!);
        // Wheels of a clockwork, sorted by size
        for (let k = 0; k < 9; k++) {
          if (k % 2) brass(d);
          else d.use('ceramic', tints[k % 5]!, 0.05, 0.3);
          const [a, r] = [k * 0.45 - 1.6, 0.014 + (k % 4) * 0.008];
          const [gx, gz] = [Math.cos(a) * 0.27, Math.sin(a) * 0.27];
          lathe(
            d,
            gx,
            gz,
            [
              [r, y],
              [r, y + 0.008],
              [0, y + 0.0085],
            ],
            10,
            { plain: true, shape: (_, t) => (t < 0.9 ? 1 + 0.1 * rng.next() : 1) },
          );
        }
        toolbox(d, rng, 0.08, y, -0.12, 1.2);
      });
    },
  };
}

/** Trolley with boxes that somebody still has to sort. It stands along z. */
export function trolley(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.27, hz: 0.45, top: 0.95 },
    draw(d, rng) {
      steel(d);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          d.tube(
            [
              [a * 0.25, 0.1, b * 0.42],
              [a * 0.25, 0.86, b * 0.42],
            ],
            0.012,
            5,
          );
          rubber(d);
          d.tube(
            [
              [a * 0.25 - 0.015, 0.05, b * 0.42],
              [a * 0.25 - 0.014, 0.05, b * 0.42],
              [a * 0.25 + 0.014, 0.05, b * 0.42],
              [a * 0.25 + 0.015, 0.05, b * 0.42],
            ],
            (t) => (t === 0 || t === 1 ? 0 : 0.05),
            9,
          );
          steel(d);
        }
      d.tube(
        [
          [-0.25, 0.92, -0.42],
          [-0.25, 0.98, -0.5],
          [0.25, 0.98, -0.5],
          [0.25, 0.92, -0.42],
        ],
        0.013,
        5,
      );
      for (const y of [0.18, 0.62]) {
        wood(d, y);
        slab(d, 0, y - 0.025, 0, 0.26, y, 0.43, 0, flat);
        for (const [k, b] of [-0.21, 0.21].entries())
          bin(
            d,
            rng,
            [0, y, b],
            [0.23, 0.22 + k * 0.05, 0.19],
            ACCENTS[(k + (y > 0.4 ? 2 : 0)) % 5],
          );
      }
    },
  };
}

/** A sun with the teeth of a gear, painted on the floor. */
export function emblem(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    turn,
    draw(d) {
      const y = 0.005;
      const spot = (a: number, r: number): Vec3 => [Math.cos(a) * r, y, Math.sin(a) * r];
      const part = (from: number, to: number, r0: number, r1: number, thin = 0): void =>
        d.quad(spot(from, r0), spot(to, r0), spot(to - thin, r1), spot(from + thin, r1));
      const steps = 32;
      d.use('plaster', tints[0]!, 0.3, 0.4, 0.9);
      for (let k = 0; k < steps; k++) part((k / steps) * TAU, ((k + 1) / steps) * TAU, 0.66, 0.78);
      for (let k = 0; k < 12; k++)
        part(((k - 0.3) / 12) * TAU, ((k + 0.3) / 12) * TAU, 0.78, 0.92, 0.03);
      d.use('plaster', tints[1]!, 0.3, 0.4, 0.9);
      for (let k = 0; k < 16; k++)
        part(((k - 0.32) / 16) * TAU, ((k + 0.32) / 16) * TAU, 0.36, 0.6, 0.09);
      disc(d, 0, y, 0, 0.29, 24);
    },
  };
}

/** Low shelf by the window with mended things. Each has a tag with the name of its owner. */
export function ready(x: number, z: number): Piece {
  return {
    x,
    z,
    turn: Math.PI,
    solid: { hx: 0.21, hz: 1.35, top: 0.45, walkable: true },
    draw(d) {
      wood(d, 0.5);
      slab(d, 0, 0.29, 0, 0.21, 0.32, 1.35, 0, { bevel: 0.008 });
      for (const k of [-1.3, -0.45, 0.45, 1.3]) slab(d, 0, 0, k, 0.19, 0.29, 0.014, 0, flat);
      const y = 0.32;
      teddy(d, 0.02, y, -0.85, -0.3);
      radio(d, 0, y, -0.3, 0.15, TEAL);
      tag(d, [0.085, y + 0.22, -0.2], 0.15);
      toaster(d, 0.02, y, 0.28, -0.25, CORAL);
      tag(d, [0.11, y + 0.17, 0.3], -0.25, SUN);
      clock(d, 0.04, y, 0.66, 0.2, SKY);
      lantern(d, 0.02, y, 1.02);
      tag(d, [0.1, y + 0.22, 1.02], 0);
    },
  };
}
