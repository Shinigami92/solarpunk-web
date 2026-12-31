import { paint } from '../architecture/elements.ts';
import type { Piece } from '../rooms/room.ts';
import type { Random } from '../random.ts';
import { grow } from '../street/green.ts';
import { basket, slab } from '../street/craft.ts';
import { brass, glow, soil, warmLine } from '../street/kinds.ts';
import { ball, disc } from '../street/shapes.ts';
import type { Draft } from './draft.ts';
import {
  CLOTH,
  dyeCorner,
  PLAIN,
  floorLoom,
  longTable,
  stand,
  tapestry,
  wickerLamp,
} from './lobby-loom-things.ts';
import { sideAt, zone, type FurnishLobby } from './lobby.ts';
import { drawCore, liftDoors, paintWith } from './lobby-shell.ts';
import { directory, nameOnWall, reception } from './lobby-things.ts';
import { shelves } from '../rooms/furniture.ts';

const OAK = paint('beam', [1.16, 0.98, 0.76], 0.05);
const WALNUT = paint('beam', [0.66, 0.46, 0.32], 0.05);
const WALL = paint('plaster', [0.98, 0.9, 0.76], 0.05);
const DARK = paint('plaster', [0.13, 0.2, 0.19], 0);
const GOLD = paint('brass', [1, 0.86, 0.62], 0.12);
const LEAF = paint('timber', [0.78, 0.56, 0.38], 0.05);
const FLOOR = paint('paving', [1.15, 1.02, 0.86], 0.05);
const SLAB = paint('plaster', [1.1, 1, 0.84], 0.05);
const INK = paint('plaster', [0.2, 0.14, 0.1], 0);

/** A hall of weavers. Its ceiling is woven from wood, and pictures of cloth hang at its walls. */
export const loom: FurnishLobby = (hall, rng) => {
  const { x0, x1, half, height } = hall;
  const desk = { x: x0 + 3.2, z: -5.6 };
  const table = { x: x0 + 6.4, z: 5.4 };
  const seats = { x: x0 + 6.1, z: half - 1.75 };

  const pieces: Piece[] = [
    reception(desk.x, desk.z, 0, 9, 0.2, LEAF, OAK),
    livingWall(x0, desk.z - 0.1),
    tapestry(x0 + 0.05, 6.02),
    yarnShelves(x0, 10.4),
    dyeCorner(x0, -10.3),
    longTable(table.x, table.z, 2.3),
    stand(seats.x, seats.z, 2.7),
    floorLoom(x1 - 3.6, -8.1, -0.3),
    directory(
      x1 - 3.6,
      -2.2,
      0.28,
      SLAB,
      INK,
      [CLOTH.red, CLOTH.gold, CLOTH.teal],
      'WEAVERS HOUSE',
      [
        [52, 'SKY GARDEN'],
        [47, 'KITE CLUB'],
        [40, 'HOMES'],
        [33, 'DYE GARDEN'],
        [27, 'HOMES'],
        [21, 'LIBRARY'],
        [15, 'HOMES'],
        [9, 'SCHOOL'],
        [4, 'REPAIR CAFE'],
        [0, 'LOOMS AND POST'],
      ],
    ),
    basketTree(x1 - 2.1, 4.6, 0.62),
    basketTree(x1 - 1.9, -5, 0.5),
    ...[-1.5, 0, 1.5].map((off, k) =>
      wickerLamp(table.x, table.z + off, 2.35 + 0.25 * (k % 2), 0.36, height, 1.5),
    ),
    ...[-0.95, 0.95].map((off) => wickerLamp(desk.x - 0.7, desk.z + off, 2.6, 0.4, height, 1.7)),
    wickerLamp(seats.x, seats.z - 0.9, 3.3, 0.7, height, 2.8),
    wickerLamp(x1 - 3.7, -8.1, 3.4, 0.62, height, 2.8),
    nameOnWall(x0, 5.2, desk.z - 0.1, 'WEAVERS HOUSE', 0.3),
  ];

  return {
    bars: paint('beam', [0.78, 0.56, 0.38], 0.05),
    stone: SLAB,
    pieces,
    people: [
      { x: desk.x - 0.95, z: desk.z, turn: 0, does: 'stand', host: true },
      { x: table.x + 0.86, z: table.z - 0.8, turn: Math.PI, does: 'sit' },
      { x: table.x - 0.86, z: table.z + 0.5, turn: 0, does: 'sit' },
      { x: x0 + 2.4, z: 3.9, turn: 2.6, does: 'stand' },
    ],
    floor(d) {
      paintWith(d, FLOOR, 0.6);
      zone(d, hall, 0, -half, -1.29);
      zone(d, hall, 0, 1.29, half);
      brass(d);
      for (const side of [-1, 1]) zone(d, hall, 0, side * 1.27 - 0.02, side * 1.27 + 0.02);
      runner(d);
    },
    ceiling(d) {
      paintWith(d, DARK);
      zone(d, hall, height, -half, half, false);
      weave(d);
    },
    core(d) {
      drawCore(d, hall, WALL, paint('mosaic', [1.3, 0.72, 0.3], 0.05), GOLD, LEAF);
      liftDoors(d, hall, -2.65, GOLD, LEAF, 0.5);
      liftDoors(d, hall, 2.65, GOLD, LEAF, 0.85);
    },
  };

  /** A carpet of glazed tiles from the gate to the lift, with the steps of a woven pattern. */
  function runner(d: Draft): void {
    const across = 12;
    const long = Math.round((x1 - x0) / (2.5 / across));
    const [w, l] = [2.5 / across, (x1 - x0) / long];
    for (let i = 0; i < long; i++)
      for (let k = 0; k < across; k++) {
        const side = Math.abs(k - (across - 1) / 2) + 0.5;
        const step = Math.abs((i % 12) - 5.5) + 0.5;
        const ring = side + step;
        const tint =
          side === 6
            ? CLOTH.night
            : ring <= 3
              ? CLOTH.gold
              : ring <= 4
                ? CLOTH.cream
                : ring <= 6
                  ? CLOTH.red
                  : ring <= 7
                    ? CLOTH.cream
                    : ring <= 9
                      ? CLOTH.teal
                      : CLOTH.night;
        d.use('ceramic', tint, 0.05, ((i * 7 + k * 3) % 10) / 10);
        const [x, z] = [x0 + i * l, -1.25 + k * w];
        d.quad([x, 0, z], [x, 0, z + w], [x + l, 0, z + w], [x + l, 0, z]);
      }
  }

  /** Wide strips of two woods, over and under each other, from wall to wall. */
  function weave(d: Draft): void {
    const gap = 1.04;
    const [wide, deep] = [0.39, 0.085];
    const low = height - 0.13;
    const strip = (from: number, to: number, at: number, phase: number, along: boolean): void => {
      const steps = Math.max(2, Math.round(((to - from) / gap) * 3));
      d.grid(2, steps, false, (i, j, p) => {
        const u = from + ((to - from) * j) / steps;
        // Strips bend up at their edges, and the faces look down in both directions.
        const v = at + (along ? 1 - i : i - 1) * wide;
        p[0] = along ? u : v;
        p[1] = low + Math.cos((u / gap) * Math.PI + phase) * deep + (i === 1 ? 0 : 0.022);
        p[2] = along ? v : u;
        p[3] = v;
        p[4] = u;
      });
    };
    const rows = Math.floor(half / gap);
    paintWith(d, OAK, 0.2);
    for (let k = -rows; k <= rows; k++) {
      const z = k * gap;
      let end = x1 - 0.06;
      while (sideAt(hall, end) < Math.abs(z) + wide && end > x0) end -= 0.04;
      strip(x0, end, z, (k % 2 ? Math.PI : 0) - (x0 / gap) * Math.PI, true);
    }
    paintWith(d, WALNUT, 0.6);
    for (let k = 1; x0 + k * gap + wide < x1; k++) {
      const x = x0 + k * gap;
      const reach = sideAt(hall, x + wide) - 0.06;
      // Where the other wood goes down, this one goes up.
      strip(-reach, reach, x, k % 2 ? 0 : Math.PI, false);
    }
    // Small lamps in some of the gaps
    for (let i = 0; x0 + (i + 0.5) * gap < x1 - 0.6; i += 3)
      for (let k = -rows; k < rows; k += 3) {
        const [x, z] = [x0 + (i + 0.5) * gap, (k + 0.5) * gap];
        if (Math.abs(z) > sideAt(hall, x) - 0.5) continue;
        glow(d);
        d.quad(
          [x - 0.1, height - 0.012, z - 0.1],
          [x + 0.1, height - 0.012, z - 0.1],
          [x + 0.1, height - 0.012, z + 0.1],
          [x - 0.1, height - 0.012, z + 0.1],
        );
      }
  }

  /** Boxes full of plants, one above the other, behind the people at the desk. */
  function livingWall(x: number, z: number): Piece {
    const wide = 2.05;
    return {
      x,
      z,
      large: true,
      solid: { hx: 0.3, hz: wide, top: 3.4 },
      glow: { x: 0.8, y: 3.2, power: 0.9 },
      draw(d) {
        paintWith(d, LEAF, 0.3);
        slab(d, 0.03, 0, 0, 0.03, 4.7, wide, 0, { bevel: 0.01 });
        for (let row = 0; row < 4; row++) {
          const y = 0.12 + row * 1.12;
          paintWith(d, WALNUT, row * 0.23);
          slab(d, 0.19, y, 0, 0.15, y + 0.3, wide - 0.06, 0, { bevel: 0.015 });
          soil(d);
          slab(d, 0.19, y + 0.26, 0, 0.12, y + 0.305, wide - 0.09);
          warmLine(d);
          slab(d, 0.3, y - 0.012, 0, 0.012, y - 0.002, wide - 0.1);
          for (let k = 0; k < 7; k++) {
            const at = ((k + 0.5) / 7 - 0.5) * 2 * (wide - 0.15);
            const kind = (['fern', 'hydrangea', 'fern', 'laurel'] as const)[(k + row * 3) % 4]!;
            const size = kind === 'fern' ? 0.78 : 0.5;
            grow(d, rng, kind, 0.2, y + 0.24, at, size * rng.range(0.9, 1.1), 0.95);
          }
          if (row > 0)
            for (const k of [-1.35, -0.4, 0.5, 1.4])
              grow(d, rng, 'trailing', 0.31, y + 0.32, k + row * 0.13, 0.5, 0.62, 0);
        }
      },
    };
  }

  /** An olive tree in a basket. */
  function basketTree(x: number, z: number, scale: number): Piece {
    const r = 0.34 + scale * 0.36;
    return {
      x,
      z,
      large: true,
      solid: { hx: r * 0.86, hz: r * 0.86, top: 0.72 },
      draw(d) {
        d.use('beam', [0.95, 0.72, 0.48], 0.2, 0.3);
        basket(d, 0, 0, 0, r * 0.84, r, 0.66, { sides: 26, rows: 9 });
        soil(d);
        disc(d, 0, 0.58, 0, r * 0.95, 26);
        grow(d, rng, 'olive', 0, 0.58, 0, scale, 1.08, 1.3);
        for (const a of [0.4, 2.4, 4.6])
          grow(d, rng, 'fern', Math.cos(a) * r * 0.6, 0.58, Math.sin(a) * r * 0.6, 0.4, 0.9);
      },
    };
  }
};

/** Shelves with yarn in all colours, sorted like a rainbow. */
function yarnShelves(x: number, z: number): Piece {
  const tints = [
    CLOTH.red,
    CLOTH.rust,
    CLOTH.gold,
    CLOTH.cream,
    CLOTH.moss,
    CLOTH.teal,
    CLOTH.night,
    CLOTH.plum,
  ];
  const [half, deep] = [1.75, 0.4];
  return shelves(x + deep / 2 + 0.01, z, 0, {
    half,
    deep,
    tall: 2.35,
    levels: [0.08, 0.54, 1, 1.46, 1.92],
    fill(d, rng: Random, level, from, to) {
      const r = 0.092;
      const count = Math.floor((to - from) / (r * 2.05));
      for (let k = 0; k < count; k++) {
        const at = from + ((k + 0.5) / count) * (to - from);
        const tint = tints[Math.floor(((at + half) / (half * 2)) * tints.length)]!;
        const light = 0.8 + 0.4 * rng.next();
        d.use('fabric', [tint[0] * light, tint[1] * light, tint[2] * light], 0.1, PLAIN);
        ball(d, 0.27, level + r * 0.95, at, r, 11);
        if (rng.chance(0.55)) ball(d, 0.25, level + r * 2.7, at + 0.02, r * 0.95, 11);
      }
    },
  });
}
