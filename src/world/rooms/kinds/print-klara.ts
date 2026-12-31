import { paint } from '../../architecture/elements.ts';
import { iron, orb, rod, slab } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { sconce, shelves, wallBench } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { bottle } from './herbs-stills.ts';
import { COATS, curledCat } from './home-cat.ts';
import { casserole } from './home-food.ts';
import { wallShelf } from './home-kitchen.ts';
import { longTable, roundTable, seat, sitting } from './home-seats.ts';
import { flat, glaze, matt, onWallRound, panel, shade } from './home-things.ts';
import {
  BLACK,
  dryingLine,
  feastPoster,
  inkOn,
  newsPile,
  newspaper,
  newsSheet,
  PAGE,
  posterSheet,
  RED,
  stack,
  TALL,
  WALNUT,
  type News,
} from './print-paper.ts';
import {
  blots,
  cast,
  guillotine,
  handPress,
  inkTable,
  paperFill,
  polished,
  rollerRail,
  tin,
} from './print-press.ts';
import { handPrints, letterRow, stoneTable, typeCabinet } from './print-type.ts';
import { printRack } from './print-reed.ts';
import { fern } from './seeds-plants.ts';
import { bowl } from './bakery-things.ts';
import { hanging, lying } from './study-paper.ts';
import { lamp, mug, onWall, stool } from './workshop-things.ts';

/** Klara prints in the old centre: black iron, black fingers, and brown ink made of walnuts. */

/** Front page in a black frame. The largest one still waits for its picture. */
function framed(x: number, y: number, z: number, wide: number, what: News): Piece {
  const [h, w] = [(wide * TALL) / 2 + 0.03, wide / 2 + 0.03];
  return {
    x,
    y,
    z,
    draw(d, rng) {
      matt(d, BLACK);
      slab(d, 0.012, -h, 0, 0.012, h, w, 0, flat);
      for (const s of [-1, 1]) {
        slab(d, 0.018, s * (h - 0.012) - 0.012, 0, 0.018, s * (h - 0.012) + 0.012, w, 0, flat);
        slab(d, 0.018, -h, s * (w - 0.012), 0.018, h, 0.012, 0, flat);
      }
      newspaper(d, hanging(0.0245, 0, 0), rng, wide, what, { step: wide > 0.6 ? 0.034 : 0.055 });
    },
  };
}

/** Three kinds of screens that the press has outlived. At least a fern likes one of them. */
function screens(x: number, z: number): Piece {
  const [deep, half, tall] = [0.42, 0.62, 0.72];
  return {
    x,
    z,
    solid: { hx: deep / 2, hz: half, top: tall },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      d.use('beam', [0.42, 0.3, 0.21], 0.2, 0.4);
      slab(d, deep / 2, 0.06, 0, deep / 2 - 0.015, tall - 0.03, half - 0.01, 0, flat);
      slab(d, deep / 2, tall - 0.03, 0, deep / 2, tall, half, 0, { bevel: 0.006 });
      for (const s of [-1, 1]) {
        d.use('beam', [0.58, 0.42, 0.29], 0.2, s * 0.2 + 0.4);
        slab(d, deep - 0.012, 0.09, s * 0.3, 0.012, tall - 0.06, 0.28, 0, { bevel: 0.006 });
        brass(d);
        orb(d, deep + 0.014, 0.42, s * 0.055, 0.014, { sides: 7, rows: 4 });
      }
      // The oldest one is a box of wood. Its glass is gone.
      const o = d.at(0.21, tall, 0.28, 0);
      d.use('beam', [0.72, 0.48, 0.3], 0.2, 0.8);
      slab(o, 0, 0.03, 0, 0.19, 0.06, 0.27, 0, flat);
      slab(o, 0, 0.43, 0, 0.19, 0.46, 0.27, 0, { bevel: 0.01 });
      for (const s of [-1, 1]) slab(o, 0, 0.06, s * 0.255, 0.19, 0.43, 0.015, 0, flat);
      slab(o, 0.17, 0.06, -0.2, 0.015, 0.43, 0.045, 0, flat);
      slab(o, -0.18, 0.06, 0, 0.008, 0.43, 0.25, 0, flat);
      brass(o);
      for (const y of [0.35, 0.27]) rod(o, [0.185, y, -0.2], [0.205, y, -0.2], 0.022, 9);
      polished(o);
      for (const s of [-1, 1]) rod(o, [0, 0.46, 0], [0, 0.78, s * 0.2], 0.004, 4);
      glaze(o, [0.24, 0.44, 0.42]);
      slab(o, 0.0, 0.06, 0.05, 0.1, 0.17, 0.12, 0, { bevel: 0.01 });
      fern(o.at(0.02, 0.17, 0.05, 0), rng, 0.42);
      // The next one was flat, and the last one fitted into a hand.
      const f = d.at(0.17, tall, -0.33, 0.12);
      matt(f, [0.05, 0.05, 0.06]);
      slab(f, 0, 0, 0, 0.07, 0.012, 0.1, 0, flat);
      slab(f, -0.01, 0.012, 0, 0.01, 0.1, 0.02, 0, flat);
      slab(f, 0, 0.09, 0, 0.012, 0.42, 0.27, 0, { bevel: 0.006 });
      glaze(f, [0.07, 0.09, 0.11]);
      panel(f, 0.0128, 0.11, 0.4, 0.25, -0.25);
      inkOn(f, onWall(0.0125, 0.25, 0.02), 1).line(
        [0.42, 0.46, 0.48],
        [
          [-0.1, 0.14],
          [-0.03, 0.04],
          [-0.06, -0.02],
          [0.05, -0.14],
        ],
        0.0022,
      );
      matt(d, [0.05, 0.05, 0.06]);
      slab(d, 0.34, tall, -0.25, 0.075, tall + 0.009, 0.04, 0.4, { bevel: 0.003 });
      // It makes a good coaster.
      mug(d, 0.33, tall + 0.009, -0.255, RED);
    },
  };
}

/** Fresh paper on a skid, taller than a table, with a sheet of brown paper around half of it. */
function paperSkid(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.34, hz: 0.5, top: 0.72 },
    draw(d, rng) {
      d.use('beam', [0.58, 0.42, 0.29], 0.3, 0.2);
      for (const b of [-0.42, 0, 0.42]) slab(d, 0, 0, b, 0.33, 0.08, 0.035, 0, flat);
      for (let k = 0; k < 5; k++) slab(d, -0.28 + k * 0.14, 0.08, 0, 0.055, 0.1, 0.5, 0, flat);
      stack(d, rng, [0, 0.1, 0.25], [0.31, 0.23], 0.6, 0, [0.95, 0.92, 0.84]);
      stack(d, rng, [0, 0.1, -0.25], [0.31, 0.23], 0.34, 0.02, [0.95, 0.92, 0.84]);
      matt(d, [0.5, 0.34, 0.2]);
      slab(d, 0, 0.1, -0.25, 0.318, 0.3, 0.238, 0.02, { bevel: 0.006 });
      matt(d, RED);
      d.quad([0.319, 0.14, -0.2], [0.319, 0.14, -0.32], [0.319, 0.24, -0.32], [0.319, 0.24, -0.2]);
    },
  };
}

/** Rack with sticks on which the papers of the week hang. It looks along x. */
function paperRack(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.2, hz: 0.45, top: 1.3 },
    draw(d, rng) {
      d.use('beam', [0.42, 0.3, 0.21], 0.2, 0.3);
      for (const s of [-1, 1]) {
        slab(d, 0, 0, s * 0.42, 0.18, 0.05, 0.025);
        slab(d, 0, 0.05, s * 0.42, 0.025, 1.3, 0.02);
        for (const [a, y] of [
          [0.09, 0.72],
          [-0.02, 1.02],
          [-0.1, 1.28],
        ] as const)
          slab(d, a / 2, y - 0.02, s * 0.42, Math.abs(a / 2) + 0.03, y + 0.015, 0.012, 0, flat);
      }
      for (const [k, [a, y]] of (
        [
          [0.1, 0.735],
          [-0.02, 1.035],
          [-0.12, 1.295],
        ] as const
      ).entries()) {
        wood(d, 0.2 + k * 0.3);
        rod(d, [a, y + 0.012, -0.5], [a, y + 0.012, 0.46], 0.013, 7);
        const lean = 0.05;
        const wide = 0.44;
        newspaper(
          d,
          {
            o: [a + 0.018 + 0.012, y - (wide * TALL) / 2, 0.02],
            right: [0, 0, -1],
            up: [-lean, 1, 0],
          },
          rng,
          wide,
          (['text', 'heron', 'flower'] as const)[k]!,
          { step: 0.05 },
        );
      }
    },
  };
}

/** Where walnuts become ink: a pot, a sack, sieves of cloth and bottles. */
function walnutTable(d: Draft): void {
  const nut = (x: number, y: number, z: number, k: number): void => {
    d.use('plaster', [0.42 + (k % 3) * 0.06, 0.27 + (k % 2) * 0.04, 0.13], 0.2, 0.4);
    orb(d, x, y, z, 0.019, { tall: 0.92, sides: 7, rows: 5 });
  };
  iron(d);
  slab(d, -0.42, 0, 0.02, 0.17, 0.02, 0.17, 0, { bevel: 0.004 });
  for (const s of [-1, 1]) slab(d, -0.42 + s * 0.12, 0.02, 0.02, 0.012, 0.07, 0.13, 0, flat);
  casserole(d, -0.42, 0.07, 0.02, 0.19, 0.22, [0.5, 0.2, 0.1], WALNUT);
  bowl(d, 0.02, 0, 0.12, 0.13, [0.8, 0.74, 0.6], [0.36, 0.23, 0.12]);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    nut(
      0.02 + Math.cos(a) * 0.02 * Math.sqrt(k),
      0.075 + (k < 3 ? 0.02 : 0.006),
      0.12 + Math.sin(a) * 0.028 * Math.sqrt(k),
      k,
    );
  }
  for (const [k, [a, b]] of (
    [
      [0.2, -0.05],
      [0.26, 0.04],
      [0.15, -0.14],
      [0.31, 0.16],
    ] as const
  ).entries())
    nut(a, 0.018, b, k);
  for (const [k, a] of [0.42, 0.54, 0.65].entries())
    bottle(d.at(a, 0, -0.1 + (k % 2) * 0.12, 0), shade(WALNUT, 1.3), 0.2 + (k % 2) * 0.05, k + 1);
  wood(d, 0.7);
  rod(d, [-0.2, 0.012, -0.2], [0.12, 0.012, -0.16], 0.011, 6);
}

export function klara(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const RUST: Vec3 = [0.55, 0.13, 0.07];

  // The press is older than all the towers.
  const [px, pz, pt] = [-0.45, 0.45, -0.62];
  add(
    handPress(px, pz, pt),
    blots(px + 0.3, pz - 0.4, 1.7, 26),
    inkTable(px - 0.35, pz - 2.45, 0.1),
    blots(px + 0.3, pz - 2.4, 0.9, 12),
    lamp(room, px + 0.9, pz + 1.25, 2.28, BLACK, 2.3, 0.21),
    lamp(room, px + 0.25, pz - 1.95, 2.28, BLACK, 2.3, 0.21),
  );

  // Front pages of many years. The free one is the largest.
  add(framed(x0, 1.42, 3.05, 0.98, 'gap'), sconce(x0, 2.45, 3.05, 0, 1.6));
  const years: readonly News[] = [
    'heron',
    'text',
    'flower',
    'text',
    'heron',
    'text',
    'flower',
    'text',
  ];
  years.forEach((what, k) =>
    add(framed(x0, k < 4 ? 1.96 : 1.27, 1.85 - (k % 4) * 0.56 - (k < 4 ? 0 : 0.08), 0.4, what)),
  );
  add(sconce(x0, 2.52, 1.0, 0, 1.3));

  // Paper, and the wheel that cuts it
  const tints: readonly Vec3[] = [
    PAGE,
    [0.95, 0.93, 0.88],
    [0.94, 0.78, 0.42],
    [0.88, 0.62, 0.5],
    [0.62, 0.76, 0.72],
    [0.86, 0.82, 0.72],
  ];
  add(
    shelves(x0 + 0.21, z0 + 2.45, 0, {
      half: 2.35,
      deep: 0.42,
      tall: 2.4,
      levels: [0.06, 0.52, 0.98, 1.44, 1.9],
      fill: paperFill(tints),
    }),
    guillotine(x0 + 2.0, z0 + 1.75, 0.25),
    lamp(room, x0 + 1.5, z0 + 2.7, 2.35, BLACK, 1.8),
  );

  // Letters, letters, letters
  add(
    typeCabinet(x1 - 4.75, z0, Math.PI / 2),
    typeCabinet(x1 - 3.7, z0, Math.PI / 2, 6),
    typeCabinet(x1 - 2.65, z0, Math.PI / 2),
    typeCabinet(x1 - 1.6, z0, Math.PI / 2),
    {
      x: x1 - 3.15,
      z: z0,
      turn: Math.PI / 2,
      draw(d, rng) {
        letterRow(d, rng, 1.68, 2.1, 0.36, [BLACK, BLACK, RUST, WALNUT]);
        letterRow(d, rng, 2.18, 2.1, 0.5, [BLACK, RUST, BLACK]);
      },
    },
    lamp(room, x1 - 2.1, z0 + 1.0, 2.3, BLACK, 1.9),
    lamp(room, x1 - 4.2, z0 + 1.0, 2.3, BLACK, 1.7),
    stoneTable(x1 - 2.7, -3.35, 0.06),
    stool(x1 - 1.75, -3.9, 0.5),
    lamp(room, x1 - 2.75, -3.35, 2.0, RUST, 2.1, 0.24),
  );

  // She had to print it four times, everybody wanted one.
  const ex = x1 - 3.0;
  add(
    longTable(
      ex,
      3.15,
      Math.PI / 2,
      [0.95, 0.34],
      { tint: [0.32, 0.23, 0.17], tall: 0.76 },
      (d, rng) => {
        for (const [k, tall] of [0.2, 0.12, 0.24, 0.05].entries())
          newsPile(
            d,
            rng,
            [-0.69 + k * 0.46, 0, 0],
            Math.PI / 2 + rng.range(-0.05, 0.05),
            tall,
            'flower',
            0.38,
          );
      },
    ),
  );

  // The papers of the week, and somebody who reads them all
  const corner = room.windows.map(({ z }) => z).toSorted((a, b) => b - a)[0]!;
  add(
    wallBench(x1 - 0.27, corner, Math.PI, 1.45, [0.17, 0.2, 0.2]),
    roundTable(x1 - 1.35, corner + 0.1, 0.42, { tint: [0.3, 0.22, 0.17] }, (d, rng) => {
      newspaper(d, lying(-0.1, 0.002, 0.08, 0.5), rng, 0.3, 'heron', { step: 0.045 });
      mug(d, 0.16, 0, -0.2, PAGE);
      mug(d, -0.22, 0, -0.22, RED);
    }),
    seat(x1 - 2.1, corner + 0.3, -0.15, 'spindle', [0.1, 0.1, 0.11], RUST),
    paperRack(x1 - 1.75, z1 - 0.26, -Math.PI / 2),
    lamp(room, x1 - 1.4, corner + 0.05, 2.0, RUST, 2, 0.24),
  );

  // Ink from walnuts needs a night to dry.
  add(
    {
      ...longTable(
        x0 + 1.55,
        z1 - 0.4,
        0,
        [0.95, 0.33],
        { tint: [0.36, 0.26, 0.19], tall: 0.84 },
        walnutTable,
      ),
      steam: { x: -0.42, y: 1.02, z: 0.02, over: 0.12, wide: 0.24, tall: 0.75 },
    },
    wallShelf(x0 + 1.55, 1.5, z1, -Math.PI / 2, 0.92, 0.2, (d) => {
      for (let k = 0; k < 9; k++)
        if (k % 4 === 3) tin(d, 0.1, 0, -0.78 + k * 0.195, 0.055, 0.1, [BLACK, RED][k % 2]!);
        else
          bottle(
            d.at(0.1, 0, -0.78 + k * 0.195, 0),
            [shade(WALNUT, 1.3), [0.3, 0.15, 0.06] as Vec3, [0.42, 0.2, 0.08] as Vec3][k % 3]!,
            0.19 + (k % 3) * 0.035,
            k,
          );
    }),
    sconce(x0 + 1.55, 2.2, z1, -Math.PI / 2, 1.6),
    ...(
      [
        [x0 + 0.34, z1 - 0.38, 0.27, 0.62],
        [x0 + 0.33, z1 - 0.95, 0.23, 0.48],
      ] as const
    ).map(([sx, sz, r, tall]): Piece => ({
      x: sx,
      z: sz,
      solid: { hx: r * 0.85, hz: r * 0.85, top: tall },
      draw: (d, rng) => sack(d, rng, 0, 0, 0, r, tall, [0.46, 0.3, 0.15]),
    })),
    screens(x0 + 0.21, 4.75),
    rollerRail(x0 + 3.95, 1.75, z1, -Math.PI / 2, 0.9),
    {
      x: x0 + 3.95,
      z: z1,
      turn: -Math.PI / 2,
      more: [{ x: 0.24, z: 0, hx: 0.22, hz: 0.85, top: 0.5 }],
      draw(d, rng) {
        // Papers that nobody has fetched, and a cat that is black for its own reasons
        for (const [k, b] of [-0.58, -0.02, 0.55].entries())
          newsPile(d, rng, [0.24, 0, b], 0, [0.46, 0.3, 0.38][k]!, 'text', 0.4);
        curledCat(d, 0.23, 0.302, -0.02, 0.7, COATS.black);
      },
    },
    sconce(x0 + 3.95, 2.35, z1, -Math.PI / 2, 1.3),
    {
      x: x0 + 6.05,
      y: 1.62,
      z: z1,
      turn: -Math.PI / 2,
      large: true,
      draw(d) {
        for (const [k, b] of [0.62, -0.12, -0.86].entries()) {
          feastPoster(
            inkOn(d, hanging(0.003, (k % 2) * 0.05, b, (k - 1) * 0.02), 1.12),
            [2, 1, 4][k]!,
          );
          polished(d);
          for (const s of [-1, 1]) orb(d, 0.012, 0.44, b + s * 0.3, 0.009, { sides: 6, rows: 3 });
        }
      },
    },
  );

  // Now you are one of us.
  const [from, to] = [door.z - door.half - 0.02, -3.37 + 1.6];
  add(
    {
      x: x1,
      y: 1.32,
      z: (from + to) / 2,
      turn: Math.PI,
      draw: (d, rng) => handPrints(d, rng, (from - to) / 2 - 0.04, 1.35, 34),
    },
    {
      x: x1,
      y: 1.25,
      z: door.z + door.half + 0.28,
      turn: Math.PI,
      draw: (d, rng) => handPrints(d, rng, 0.16, 0.7, 4),
    },
  );

  // Posters for the feast hang across the whole room.
  add({
    x: 0,
    z: 0,
    large: true,
    draw(d, rng) {
      const high = 2.88;
      dryingLine(
        d,
        rng,
        [-2.35, high, 5.55],
        [-2.35, high, -3.1],
        [0, 3, 4, 2, 1, 0, 5, 3, 4, 2].map((k) => posterSheet(d, k)),
        0.006,
      );
      dryingLine(
        d,
        rng,
        [0.55, high, -2.35],
        [0.55, high, -6.1],
        [
          newsSheet(d, rng, 'flower', 0.52),
          newsSheet(d, rng, 'text', 0.52),
          newsSheet(d, rng, 'flower', 0.52),
          newsSheet(d, rng, 'heron', 0.52),
        ],
        0.006,
      );
      dryingLine(
        d,
        rng,
        [1.25, high, 6.5],
        [1.25, high, 3.0],
        [1, 5, 0, 2].map((k) => posterSheet(d, k)),
        0.006,
      );
      // The cords run on to hooks in the walls.
      cast(d);
      for (const [x, z] of [
        [-2.35, 5.55],
        [-2.35, -3.1],
        [0.55, -2.35],
        [0.55, -6.1],
        [1.25, 6.5],
        [1.25, 3.0],
      ] as const)
        d.tube(
          curve(
            [
              [x, high, z],
              [x, high + 0.12, z],
              [x, room.height, z],
            ],
            2,
          ),
          0.006,
          4,
        );
    },
  });

  // Paper comes on skids, and leaves on a rack with wheels.
  add(
    printRack(x1 - 3.45, -1.45, 0.3, [0.16, 0.15, 0.15], (d, b, k) =>
      feastPoster(inkOn(d, b, 0.8), k % 6),
    ),
    paperSkid(x0 + 2.35, 3.35, 0.2),
    paperSkid(x1 - 2.35, 0.75 + 1.05, 1.45),
  );

  // A clock that Klara doesn't look at
  add({
    x: x0,
    y: 2.62,
    z: -1.05,
    draw(d) {
      matt(d, BLACK);
      onWallRound(d, 0, 0, 0, [
        [0.17, 0],
        [0.17, 0.04],
        [0.15, 0.05],
      ]);
      matt(d, PAGE);
      onWallRound(d, 0, 0, 0, [
        [0.151, 0.045],
        [0, 0.045],
      ]);
      const p = inkOn(d, onWall(0.045, 0, 0));
      p.line(
        BLACK,
        [
          [0, 0],
          [0.05, 0.075],
        ],
        0.006,
      );
      p.line(
        BLACK,
        [
          [0, 0],
          [-0.03, 0.125],
        ],
        0.004,
      );
    },
  });

  return {
    finish: {
      wall: paint('plaster', [0.72, 0.28, 0.18], 0.1),
      dado: { paint: paint('plaster', [0.075, 0.075, 0.08], 0.08), height: 0.86 },
      floor: paint('paving', [1.12, 1.1, 1.04], 0.12),
      ceiling: paint('plaster', [1.24, 1.34, 1.4], 0.03),
      beams: true,
      trim: paint('beam', [0.3, 0.25, 0.22], 0.12),
    },
    pieces,
    people: [
      {
        x: px + 0.62 * 0.81 - 1.08 * 0.58,
        z: pz - 0.62 * 0.58 - 1.08 * 0.81,
        turn: 0.95,
        does: 'stand',
        host: true,
      },
      { x: x1 - 3.2, z: z0 + 1.05, turn: -Math.PI / 2, does: 'stand' },
      sitting(x1 - 0.3, corner - 0.25, Math.PI),
      { x: 0.35, z: 4.0, turn: 0.75, does: 'talk' },
      { x: 0.95, z: 4.65, turn: -2.4, does: 'talk' },
    ],
  };
}
