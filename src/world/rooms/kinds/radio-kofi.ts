import { paint } from '../../architecture/elements.ts';
import { slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { lathe } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import { houseplant, rug, sconce, wallBench } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { armchair, couch, curtain, curtainRail } from './home-cloth.ts';
import { arcLamp, longTable, roundRug, roundTable, seat, sitting } from './home-seats.ts';
import { CORAL, CREAM, flat, matt, SUN, TEAL } from './home-things.ts';
import { boom, headphones, mixer, roundDesk, script, telephone } from './radio-desk.ts';
import { letterWall, postSack, searchBoard, weatherDial } from './radio-post.ts';
import {
  coverWall,
  gramophone,
  played,
  recordCrate,
  recordWall,
  ringLamp,
  shelfLadder,
  turntable,
} from './radio-records.ts';
import { speakerAt, transmitter } from './radio-tape.ts';
import { envelope } from './school-letters.ts';
import { lying } from './study-paper.ts';
import { mug, stool, workLamp } from './workshop-things.ts';
import { teapot } from './workshop-machines.ts';

/** Kofi's radio in the old centre: four thousand records, one round desk, and a lot of post. */
export function kofi(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const right = room.windows.filter(({ z }) => z < door.z).toSorted((a, b) => b.z - a.z);
  const left = room.windows.filter(({ z }) => z > door.z).toSorted((a, b) => a.z - b.z);
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const WINE: Vec3 = [0.42, 0.07, 0.09];
  const MOSS: Vec3 = [0.2, 0.32, 0.16];

  // The voice of the city sits in the middle, and everything is in reach.
  const cx = x0 + 4.35;
  add(
    roundRug(cx, 0, 2.25, [WINE, [0.86, 0.56, 0.2], WINE, [0.3, 0.05, 0.07]]),
    roundDesk(cx, 0, 0, WINE, (place, _, rng) => {
      boom(place(-0.42, 1.44), 0.52, 0.42, WINE);
      turntable(place(0.82), CREAM, CORAL);
      turntable(place(1.36), CREAM, TEAL);
      mixer(place(0.27, 1.27), 0.24, [0.12, 0.11, 0.11]);
      telephone(place(-0.98), [0.62, 0.1, 0.06]);
      headphones(place(0.02, 1.2), WINE);
      played(
        place(1.86),
        [
          [0, 0, 0.2],
          [0.03, 0.05, -0.4],
          [-0.02, 0.02, 0.7],
        ],
        3,
      );
      script(place(-0.36, 1.2), rng, 0, 0.03, Math.PI);
      script(place(-0.42, 1.22), rng, 0, -0.08, Math.PI + 0.3, 0.003);
      mug(place(-0.66, 1.2), 0, 0, 0, TEAL);
      workLamp(place(-1.5, 1.4), 0, 0, 0, 0, SUN);
      const post = place(-1.72);
      for (let k = 0; k < 6; k++)
        envelope(
          post,
          lying(
            rng.range(-0.1, 0.1),
            0.002 + k * 0.0025,
            rng.range(-0.12, 0.12),
            rng.range(-0.6, 0.6),
          ),
          rng,
          [CREAM, [0.92, 0.78, 0.58] as Vec3, [0.72, 0.82, 0.84] as Vec3][k % 3]!,
          1.3,
        );
    }),
    ringLamp(cx, 0, room.height, 2.36, 0.92, 9, 2.5),
  );

  // Four thousand records from the attics of the city
  const half = Math.min(5.3, z1 - 2.9);
  add(
    recordWall(x0, 0, half),
    shelfLadder(x0 + 0.49, 1.9, half - 0.1),
    ...[-3.4, 0, 3.4].map((b) => sconceOver(x0 + 0.36, 2.62, b)),
    crates(x0 + 1.75, -2.75, 0.14),
    crates(cx + 0.55, 3.5, Math.PI / 2 + 0.12),
    crates(cx + 0.2, -3.45, Math.PI / 2 - 0.16),
    rug(cx + 0.45, 3.5, 1.35, 0.85, [0.72, 0.42, 0.12]),
    rug(cx + 0.2, -3.45, 1.35, 0.85, MOSS),
    recordCeiling(cx, 0, room.height),
    ringLamp(x1 - 3.05, z1 - 1.9, room.height, 2.42, 0.5, 5, 2.3),
    ringLamp((x0 + x1) / 2 + 0.35, z0 + 1.9, room.height, 2.42, 0.5, 5, 2.3),
  );

  // It leaves the house through here.
  add(
    transmitter(x0, z0 + 1.4, 0, room.height, [0.24, 0.38, 0.3]),
    rug(x0 + 1.35, z0 + 1.4, 0.4, 0.7, MOSS),
    speakerAt(x0 + 0.36, z1 - 1.95, -0.1, 1.5, [0.62, 0.42, 0.18]),
    speakerAt(x0 + 0.42, z1 - 0.62, -0.5, 1.5, [0.62, 0.42, 0.18]),
    houseplant(x0 + 1.5, z1 - 0.45, 1.3, WINE),
  );

  // Letters, calls and the weather
  const mid = (x0 + x1) / 2;
  add(
    letterWall(mid + 0.35, 1.72, z0, Math.PI / 2, 1.45, 1.5),
    weatherDial(x0 + 2.3, 1.75, z0, Math.PI / 2, 0.46),
    sconce(mid - 0.45, 2.72, z0, Math.PI / 2, 1.3),
    sconce(mid + 1.15, 2.72, z0, Math.PI / 2, 1.3),
    {
      x: x0 + 2.3,
      z: z0 + 0.2,
      turn: Math.PI / 2,
      solid: { hx: 0.17, hz: 0.3, top: 0.82 },
      draw(d) {
        wood(d, 0.2);
        slab(d, 0, 0.78, 0, 0.18, 0.82, 0.31, 0, { bevel: 0.008 });
        for (const a of [-0.13, 0.13])
          for (const b of [-0.25, 0.25]) slab(d, a, 0, b, 0.018, 0.78, 0.018, 0, flat);
        telephone(d.at(0.01, 0.82, -0.08, 0), [0.1, 0.32, 0.34]);
        matt(d, CREAM);
        slab(d, 0.04, 0.82, 0.18, 0.08, 0.828, 0.06, 0.2, flat);
      },
    },
    longTable(
      mid + 0.35,
      z0 + 1.75,
      0,
      [1.05, 0.42],
      { tint: [0.52, 0.34, 0.22], legs: WINE },
      (d, rng) => {
        // Sorted into baskets: greetings, wishes, and the ones that need an answer today
        for (let k = 0; k < 4; k++) {
          const a = -0.78 + k * 0.42;
          matt(d, [TEAL, SUN, CORAL, MOSS][k]!);
          for (const s of [-1, 1]) {
            slab(d, a + s * 0.15, 0, -0.2, 0.006, 0.1, 0.12, 0, flat);
            slab(d, a, 0, -0.2 + s * 0.12, 0.156, 0.1, 0.006, 0, flat);
          }
          for (let i = 0; i < 4; i++)
            envelope(
              d,
              lying(
                a + rng.range(-0.03, 0.03),
                0.05 + i * 0.012,
                -0.2 + rng.range(-0.02, 0.02),
                1.57 + rng.range(-0.2, 0.2),
              ),
              rng,
              rng.pick([CREAM, [0.92, 0.78, 0.58], [0.72, 0.82, 0.84]] as const),
              1.2,
            );
        }
        for (let k = 0; k < 11; k++)
          envelope(
            d,
            lying(
              rng.range(-0.6, 0.5),
              0.002 + k * 0.002,
              rng.range(0.08, 0.3),
              rng.range(-1.5, 1.5),
            ),
            rng,
            rng.pick([CREAM, [0.92, 0.78, 0.58], [0.72, 0.82, 0.84], [0.86, 0.68, 0.62]] as const),
            1.35,
          );
        mug(d, 0.82, 0, 0.2, SUN);
        workLamp(d, 0.92, 0, -0.2, Math.PI, TEAL);
      },
    ),
    seat(mid + 0.05, z0 + 2.5, -Math.PI / 2, 'spindle', WINE, SUN),
    postSack(mid + 1.75, z0 + 0.5, 0.3, 0.62),
    postSack(mid + 1.95, z0 + 1.2, 0.27, 0.52),
    searchBoard(x1, 1.62, (door.z - door.half + right[0]!.z + right[0]!.half) / 2, Math.PI),
  );

  // As long as the mast sleeps, the horn sings out of the window.
  const loud = right[0]!;
  add(
    {
      x: x1 - 0.55,
      z: loud.z - 0.05,
      solid: { hx: 0.27, hz: 0.42, top: 0.78 },
      large: true,
      draw(d, rng) {
        d.use('beam', [0.5, 0.32, 0.22], 0.12, 0.4);
        slab(d, 0, 0.74, 0, 0.28, 0.78, 0.43, 0, { bevel: 0.01 });
        slab(d, 0, 0.1, 0, 0.26, 0.14, 0.41, 0, flat);
        for (const s of [-1, 1]) slab(d, 0, 0, s * 0.39, 0.26, 0.74, 0.02, 0, flat);
        slab(d, 0.24, 0.14, 0, 0.012, 0.74, 0.38, 0, flat);
        recordCrate(d.at(-0.02, 0.14, 0.18, Math.PI), rng, 12, 20);
        recordCrate(d.at(-0.02, 0.14, -0.2, Math.PI), rng, 12, 33);
        gramophone(d.at(-0.02, 0, 0, 0), 0.78);
      },
    },
    ...[...right, ...left].map(({ z, half: wide }, k): Piece => ({
      x: x1 - 0.13,
      y: 2.78,
      z,
      large: true,
      draw(d) {
        curtainRail(d, wide + 0.18);
        curtain(d, wide - 0.02, 0.24, 2.6, k < 2 ? WINE : MOSS);
        curtain(d, -wide + 0.02, 0.24, 2.6, k < 2 ? WINE : MOSS);
      },
    })),
    roundRug(x1 - 1.6, right[1]!.z + 0.2, 0.75, [MOSS, SUN, MOSS]),
  );

  // Whoever wants to listen, sits down.
  const bar = left[0]!;
  add(
    longTable(
      x1 - 0.42,
      bar.z,
      Math.PI / 2,
      [1.05, 0.27],
      { tint: [0.52, 0.34, 0.22], legs: MOSS, tall: 0.92 },
      (d) => {
        for (const [k, a] of [-0.62, 0.32].entries()) {
          turntable(d.at(a, 0, 0, Math.PI / 2), [CREAM, SUN][k]!, [SUN, WINE][k]!);
          headphones(d.at(a + 0.44, 0, 0.05, 1.2 + k), [CORAL, TEAL][k]!);
        }
      },
    ),
    stool(x1 - 1.08, bar.z - 0.5, 0.62, WINE),
    stool(x1 - 1.08, bar.z + 0.45, 0.62, MOSS),
  );
  const sx = x1 - 3.1;
  add(
    couch(sx, z1 - 0.48, -Math.PI / 2, 1.05, {
      tint: MOSS,
      cushions: [SUN, WINE, CREAM],
      legs: [0.2, 0.12, 0.08],
    }),
    armchair(sx + 1.72, z1 - 1.55, Math.PI - 0.25, {
      tint: WINE,
      cushions: [SUN],
      legs: [0.2, 0.12, 0.08],
    }),
    armchair(sx - 1.55, z1 - 1.7, 0.2, {
      tint: [0.78, 0.5, 0.14],
      cushions: [WINE],
      legs: [0.2, 0.12, 0.08],
    }),
    rug(sx + 0.05, z1 - 1.7, 1.25, 0.9, WINE),
    roundTable(sx + 0.05, z1 - 1.72, 0.42, { tint: [0.52, 0.34, 0.22], tall: 0.42 }, (d) => {
      teapot(d, 0.08, 0, 0.12, TEAL);
      mug(d, -0.18, 0, 0.12, SUN);
      mug(d, 0.2, 0, -0.14, CREAM);
      played(d.at(-0.1, 0, -0.16, 0), [[0, 0, 0.5]], 11);
    }),
    arcLamp(sx + 1.55, z1 - 0.4, -Math.PI * 0.75, SUN, 2.1, 0.7),
    coverWall(sx, 1.72, z1, -Math.PI / 2, [6, 3], 1),
    wallBench(x1 - 0.27, left[1]!.z, Math.PI, 1.1, WINE),
  );

  return {
    finish: {
      wall: paint('plaster', [1.2, 0.74, 0.26], 0.08),
      dado: { paint: paint('beam', [0.42, 0.27, 0.19], 0.15), height: 0.98 },
      floor: paint('beam', [0.78, 0.6, 0.44], 0.12),
      ceiling: paint('plaster', [0.86, 1.2, 1.06], 0.03),
      beams: false,
      trim: paint('beam', [0.36, 0.23, 0.16], 0.12),
    },
    pieces,
    people: [
      { x: cx - 0.1, z: 0, turn: 0, does: 'stand', host: true },
      sitting(sx + 0.35, z1 - 0.57, -Math.PI / 2),
      { x: mid + 0.7, z: z0 + 2.5, turn: -Math.PI / 2, does: 'tend' },
      { x: cx + 0.6, z: 4.15, turn: -Math.PI / 2 + 0.12, does: 'stand' },
      { x: x1 - 1.5, z: loud.z + 0.35, turn: -0.2, does: 'stand' },
    ],
  };
}

/** Grooves of plaster above the desk, as on a record. */
function recordCeiling(x: number, z: number, height: number): Piece {
  return {
    x,
    z,
    large: true,
    draw(d) {
      const grooves: [number, number][] = [];
      for (let k = 0; k < 9; k++) {
        const r = 2.5 - k * 0.2;
        grooves.push([r, height - 0.004], [r - 0.03, height - 0.045], [r - 0.12, height - 0.045]);
        grooves.push([r - 0.15, height - 0.004]);
      }
      d.use('plaster', [1.3, 1.24, 1.08], 0.03, 0.3);
      lathe(d, 0, 0, grooves.toReversed(), 44, { plain: true });
      d.use('plaster', [0.9, 0.24, 0.16], 0.03, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [0.02, height - 0.05],
          [0.56, height - 0.05],
          [0.6, height - 0.004],
        ],
        30,
        { plain: true },
      );
    },
  };
}

/** Small lamp on an arm above the shelves. */
function sconceOver(x: number, y: number, z: number): Piece {
  return {
    x,
    y,
    z,
    glow: { x: 0.35, y: -0.12, power: 1.4 },
    draw(d) {
      brass(d);
      d.tube(
        [
          [-0.05, -0.06, 0],
          [0.05, 0.08, 0],
          [0.22, 0.08, 0],
        ],
        0.009,
        5,
      );
      slab(d, 0.25, 0.03, 0, 0.05, 0.08, 0.3, 0, { bevel: 0.012 });
      d.use('emissive', [1, 0.86, 0.62], 0, 0.42);
      slab(d, 0.25, 0.024, 0, 0.036, 0.03, 0.28, 0, flat);
    },
  };
}

/** Table with crates whose records can be leafed through. */
const crates = (x: number, z: number, turn: number): Piece =>
  longTable(
    x,
    z,
    Math.PI / 2 + turn,
    [0.8, 0.3],
    { tint: [0.5, 0.32, 0.22], tall: 0.68 },
    (d, rng) => {
      for (let k = 0; k < 3; k++)
        recordCrate(
          d.at(-0.52 + k * 0.52, 0, 0, -Math.PI / 2 + (k - 1) * 0.06),
          rng,
          13,
          5 + k * 7 + Math.round(z * 3),
        );
    },
  );
