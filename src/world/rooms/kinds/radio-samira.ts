import { paint } from '../../architecture/elements.ts';
import { slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import { houseplant, sconce } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { couch, curtain, curtainRail, foldedPile, pouf } from './home-cloth.ts';
import { arcLamp, longTable, roundRug, roundTable, seat, sitting } from './home-seats.ts';
import { cloth, CORAL, CREAM, flat, glaze, matt, SKY, SUN, TEAL, turned } from './home-things.ts';
import { guitarStand, notes } from './music-places.ts';
import { console, script, standMicrophone } from './radio-desk.ts';
import {
  bucketDrum,
  cables,
  cutting,
  firstTram,
  foamGarden,
  foamSails,
  foamScreen,
  foamWall,
  moonLamp,
  quietTapes,
  redLamp,
  shawl,
  silentAmp,
  tramPicture,
} from './radio-studio.ts';
import { speakerAt, tapeMachine } from './radio-tape.ts';
import { lamp, mug, stool, workLamp } from './workshop-things.ts';

/** Samira's radio at the eastern gate: loud, louder, and then a tape full of quiet. */
export function samira(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const [night, tram, cut] = room.windows.toSorted((a, b) => a.z - b.z).map(({ z }) => z) as [
    number,
    number,
    number,
  ];
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const SAND: Vec3 = [0.92, 0.72, 0.46];
  const LILAC: Vec3 = [0.6, 0.46, 0.78];
  const PEACH: Vec3 = [0.94, 0.54, 0.36];
  const LIME: Vec3 = [0.66, 0.78, 0.16];
  const NIGHT: Vec3 = [0.1, 0.09, 0.22];

  // Louder, or much louder?
  const [cx, cz] = [x0 + 4.35, door.z + 0.55];
  const turn = -Math.PI / 2 + 0.42;
  const host: Vec3 = [cx + Math.cos(turn) * 0.86, 0, cz + Math.sin(turn) * 0.86];
  add(
    console(cx, cz, turn, 1.2, [0.2, 0.2, 0.26]),
    roundRug(cx + 0.25, cz - 0.5, 1.75, [LIME, NIGHT, LIME, [0.5, 0.6, 0.1]]),
    lamp(room, cx - 0.35, cz - 0.35, 2.24, LIME, 2.1, 0.26),
    lamp(room, cx + 0.75, cz + 0.12, 2.24, LIME, 2.1, 0.26),
    speakerAt(cx - 1.35, cz + 1.25, turn + 0.25, 1.35, PEACH),
    speakerAt(cx + 1.35, cz + 1.95, turn - 0.2, 1.35, PEACH),
    stool(host[0] + 0.85, host[2] - 0.25, 0.62, PEACH),
  );

  // Three machines for tape, and what they have recorded: nothing at all
  add(
    ...[-0.95, 0, 0.95].map((b, k) =>
      tapeMachine(
        x0,
        door.z - 0.35 + b,
        0,
        [[0.3, 0.5, 0.56] as Vec3, PEACH, [0.3, 0.5, 0.56] as Vec3][k]!,
        [0.8, 0.45, 0.25][k]!,
      ),
    ),
    sconce(x0, 2.3, door.z - 0.85, 0, 1.4),
    sconce(x0, 2.3, door.z + 0.15, 0, 1.4),
    quietTapes(x0 + 0.17, z0 + 2.15, 0, 1.4),
    quietTapes(x0 + 2.35, z0 + 0.17, Math.PI / 2, 1.4),
    sconce(x0, 2.55, z0 + 2.15, 0, 1.4),
    sconce(x0 + 2.35, 2.55, z0, Math.PI / 2, 1.3),
    longTable(
      x0 + 1.95,
      z0 + 1.9,
      0.25,
      [0.62, 0.36],
      { tint: [0.9, 0.72, 0.5], legs: LILAC, tall: 0.5 },
      (d, rng) => {
        script(d, rng, -0.3, 0.05, 0.4);
        mug(d, 0.1, 0, 0.12, SUN);
        matt(d, [0.4, 0.41, 0.45]);
        for (let k = 0; k < 3; k++)
          slab(d, 0.36, k * 0.031, -0.04, 0.14, k * 0.031 + 0.03, 0.14, k * 0.2 - 0.1, flat);
      },
    ),
    pouf(x0 + 2.0, z0 + 2.75, LILAC),
    lamp(room, x0 + 1.95, z0 + 1.95, 2.24, PEACH, 1.9, 0.24),
  );

  // Rehearsal without power: three guitars, a bucket, my aunt
  const [bx, bz] = [x0 + 2.6, z1 - 2.75];
  add(
    roundRug(bx + 0.1, bz, 2.05, [PEACH, SUN, PEACH, NIGHT, PEACH]),
    guitarStand(bx - 1.15, bz - 1.0, 0.35, [0.84, 0.18, 0.1]),
    guitarStand(bx - 1.4, bz - 0.1, 0, SUN),
    guitarStand(bx - 1.15, bz + 0.8, -0.35, [0.1, 0.42, 0.5]),
    bucketDrum(bx + 0.25, bz - 0.85, TEAL),
    stool(bx + 0.05, bz - 1.45, 0.42, SUN),
    seat(bx + 0.35, bz + 1.0, -0.5, 'panel', [0.34, 0.2, 0.42], SUN),
    shawl(bx + 0.35, bz + 1.0, -0.5, [0.7, 0.12, 0.3]),
    standMicrophone(bx + 0.95, bz + 0.1, Math.PI - 0.1, 1.45, LIME),
    standMicrophone(bx + 0.95, bz - 0.95, Math.PI + 0.35, 1.1, PEACH),
    notes(bx + 0.98, bz + 0.72, Math.PI - 0.5, NIGHT),
    silentAmp(x0 + 0.3, bz - 1.75, 0.1, [0.16, 0.13, 0.2]),
    silentAmp(x0 + 0.3, bz + 1.75, -0.35, [0.62, 0.14, 0.1]),
    foamWall(x0, 1.66, bz + 0.12, 0, [6, 3], [SAND, [0.98, 0.82, 0.58], [0.86, 0.6, 0.36]]),
    foamWall(
      bx + 0.55,
      1.66,
      z1,
      -Math.PI / 2,
      [6, 3],
      [[0.98, 0.82, 0.58], [0.86, 0.6, 0.36], SAND],
    ),
    foamGarden(x0 + 5.75, z1, -Math.PI / 2),
    foamScreen(bx + 2.55, bz - 1.75, Math.PI + 0.55, [SAND, LILAC, PEACH, LILAC, SAND]),
    foamScreen(bx - 0.75, bz - 2.75, Math.PI / 2 - 0.2, [LILAC, SAND, LILAC, PEACH, SAND]),
    // Those who come early get a place on the floor.
    pouf(bx + 2.35, bz + 0.1, LIME),
    pouf(bx + 2.6, bz + 0.95, LILAC),
    pouf(bx + 3.15, bz + 0.35, PEACH),
    cables([
      [
        [0.62, 0.14, 0.1],
        [
          [bx + 1.35, bz - 0.95],
          [bx + 1.5, bz - 1.5],
          [cx - 0.75, cz + 1.35],
          [cx - 0.2, cz + 0.35],
        ],
      ],
      [
        [0.1, 0.42, 0.5],
        [
          [bx + 1.4, bz + 0.1],
          [bx + 1.85, bz - 1.1],
          [cx - 0.25, cz + 1.25],
          [cx + 0.1, cz + 0.3],
        ],
      ],
      [
        NIGHT,
        [
          [x0 + 0.48, door.z + 0.1],
          [x0 + 1.8, door.z + 0.6],
          [cx - 1.6, cz - 0.1],
          [cx - 0.7, cz + 0.1],
        ],
      ],
    ]),
    lamp(room, bx + 0.1, bz - 0.5, 2.24, PEACH, 2.2, 0.26),
    lamp(room, bx + 0.1, bz + 0.85, 2.24, PEACH, 2, 0.26),
    foamSails(x0 + 4.7, 0.4, room.height, z1 * 0.8, [LILAC, SAND, PEACH, SAND, LILAC]),
  );

  // Red lamp: quiet, please.
  add(redLamp(x1, 2.86, door.z, Math.PI));

  // The first tram is the jingle.
  add(
    {
      x: x1 - 0.4,
      z: tram,
      solid: { hx: 0.27, hz: 0.62, top: 0.86 },
      draw(d) {
        wood(d, 0.4);
        slab(d, 0, 0.82, 0, 0.28, 0.86, 0.63, 0, { bevel: 0.01 });
        matt(d, LILAC);
        for (const s of [-1, 1]) {
          slab(d, 0, 0, s * 0.56, 0.22, 0.04, 0.03, 0, flat);
          slab(d, 0, 0.04, s * 0.56, 0.03, 0.82, 0.03, 0, flat);
        }
        slab(d, 0, 0.3, 0, 0.02, 0.36, 0.54, 0, flat);
        const o = d.at(0, 0.86, 0, Math.PI);
        o.out.detail(() => firstTram(o));
      },
    },
    tramPicture(x1, 1.6, (tram + cut) / 2, Math.PI, 0.5),
  );

  // Tape is cut here, with a real blade.
  add(
    longTable(
      x1 - 0.55,
      cut,
      Math.PI / 2,
      [0.95, 0.38],
      { tint: [0.9, 0.72, 0.5], legs: NIGHT },
      (d) => {
        cutting(d);
        workLamp(d, -0.78, 0, -0.22, 0, LIME);
        mug(d, -0.7, 0, 0.18, CORAL);
      },
    ),
    seat(x1 - 1.3, cut, 0, 'cross', LILAC, SUN),
    houseplant(x1 - 0.42, z1 - 0.42, 1.15, PEACH),
  );

  // The night show, for all who can't sleep
  add(
    couch(x1 - 1.55, z0 + 0.48, Math.PI / 2, 1.05, {
      tint: NIGHT,
      cushions: [LILAC, SUN, SKY],
      legs: [0.8, 0.6, 0.4],
      extra(d) {
        foldedPile(d, 0.08, 0.455, -0.72, [0.2, 0.2], [LILAC, CREAM, SKY], 0.05);
      },
    }),
    moonLamp(x1 - 1.55, 2.08, z0, Math.PI / 2, 0.42),
    stars(x1 - 1.55, 2.05, z0, [CREAM, SUN]),
    roundRug(x1 - 1.5, night + 0.15, 0.95, [NIGHT, LILAC, NIGHT], 1),
    roundTable(x1 - 1.55, night + 0.2, 0.34, { tint: [0.9, 0.72, 0.5], tall: 0.42 }, (d) => {
      // Tea that stays hot until four
      glaze(d, CORAL);
      turned(
        d,
        0.06,
        0,
        -0.08,
        [
          [0.045, 0],
          [0.047, 0.01],
          [0.047, 0.2],
          [0.03, 0.225],
        ],
        14,
      );
      glaze(d, CREAM);
      turned(
        d,
        0.06,
        0.225,
        -0.08,
        [
          [0.034, 0],
          [0.034, 0.05],
          [0, 0.056],
        ],
        12,
      );
      mug(d, -0.12, 0, 0.05, SKY);
      mug(d, 0.05, 0, 0.17, SUN);
    }),
    arcLamp(x1 - 0.42, z0 + 0.5, Math.PI * 0.72, SUN, 1.8, 0.7),
    {
      x: x1 - 0.13,
      y: 2.78,
      z: night,
      large: true,
      draw(d) {
        curtainRail(d, 1.65);
        curtain(d, 1.4, 0.27, 2.6, NIGHT);
        curtain(d, -1.4, 0.27, 2.6, NIGHT);
      },
    },
  );

  return {
    finish: {
      wall: paint('plaster', [0.66, 0.5, 0.92], 0.06),
      floor: paint('timber', [2.3, 2.3, 2.1], 0.08),
      ceiling: paint('plaster', [0.34, 0.3, 0.68], 0.03),
      beams: false,
      trim: paint('timber', [1.6, 1.5, 1.3], 0.08),
    },
    pieces,
    people: [
      { x: host[0], z: host[2], turn: turn + Math.PI, does: 'stand', host: true },
      sitting(bx + 0.35, bz + 1.0, -0.5),
      { x: bx + 0.12, z: bz + 0.05, turn: 0.1, does: 'stand' },
      sitting(x1 - 1.3, cut, 0),
      sitting(x1 - 1.9, z0 + 0.57, Math.PI / 2),
    ],
  };
}

/** Stars of felt around the moon. */
const stars = (x: number, y: number, z: number, tints: readonly Vec3[]): Piece => ({
  x,
  y,
  z,
  turn: Math.PI / 2,
  draw(d) {
    for (let k = 0; k < 11; k++) {
      const [b, v, r] = [
        Math.sin(k * 2.4) * (0.6 + k * 0.06),
        Math.cos(k * 1.7) * 0.42,
        0.07 + (k % 3) * 0.03,
      ];
      if (Math.hypot(b, v) < 0.55) continue;
      cloth(d, tints[k % tints.length]!, false);
      for (let i = 0; i < 5; i++) {
        const at = (n: number, q: number): Vec3 => {
          const a = Math.PI / 2 + (n / 10) * Math.PI * 2;
          return [0.014, v + Math.sin(a) * q, b - Math.cos(a) * q];
        };
        d.quad([0.014, v, b], at(i * 2 - 1, r * 0.45), at(i * 2, r), at(i * 2 + 1, r * 0.45));
      }
    }
  },
});
