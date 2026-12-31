import { paint } from '../architecture/elements.ts';
import type { Piece } from '../rooms/room.ts';
import { grow } from '../street/green.ts';
import { orb, slab } from '../street/craft.ts';
import { brass } from '../street/kinds.ts';
import { curve, drawLeaf, hoop, TAU } from '../street/shapes.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from './draft.ts';
import { sideAt, zone, type FurnishLobby } from './lobby.ts';
import { drawCore, liftDoors, paintWith } from './lobby-shell.ts';
import {
  directory,
  lowTable,
  nameOnWall,
  postShelves,
  reception,
  ringLamp,
  roundRug,
  roundSofa,
  treeBed,
} from './lobby-things.ts';

const WHITE = paint('ceramic', [1, 1, 0.98], 0.08);
const PALE = paint('plaster', [1.12, 1.1, 1.04], 0.05);
const GOLD = paint('brass', [1, 0.86, 0.62], 0.12);
const STONE = paint('ceramic', [0.9, 0.86, 0.78], 0.05);
const OAK = paint('beam', [1.12, 0.94, 0.74], 0.1);
const WALNUT = paint('timber', [0.62, 0.46, 0.34], 0.1);
const BRONZE = paint('brass', [0.62, 0.5, 0.42], 0.1);
const INK = paint('plaster', [0.12, 0.26, 0.28], 0);

/**
 * A white hall like the bones of the tower. Its cherry tree blossoms when the quarter wakes up, and
 * birds of porcelain fly above.
 */
export const grove: FurnishLobby = (hall, rng) => {
  const { x0, x1, half, height, design } = hall;
  const { palette } = design;
  const tree = { x: x0 + 6, z: 4.75 };
  const desk = { x: x0 + 3.05, z: -5.25 };
  const nook = { x: x1 - 3.1, z: -4.9 };

  const pieces: Piece[] = [
    treeBed(tree.x, tree.z, 1.12, WHITE, (d, own, top) => {
      grow(d, own, 'cherry', 0, top, 0, 0.78, 0.98, 0.7);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU;
        const kind = k % 2 ? 'fern' : 'lavender';
        grow(d, own, kind, Math.cos(a) * 0.72, top, Math.sin(a) * 0.72, 0.5, 0.9);
      }
    }),
    reception(desk.x, desk.z, 0.16, 2.6, 0.68, WALNUT, OAK),
    postShelves(x0 + 0.18, desk.z - 0.1, 0, 2.05, 1.95),
    directory(
      x1 - 3.3,
      -2.1,
      0.28,
      PALE,
      INK,
      [
        [0.16, 0.5, 0.48],
        [0.95, 0.62, 0.16],
        [0.86, 0.32, 0.2],
      ],
      'CHERRY HOUSE',
      [
        [41, 'SKY GARDEN'],
        [38, 'STARGAZERS'],
        [30, 'HOMES'],
        [24, 'MUSIC ROOM'],
        [19, 'GREENHOUSE'],
        [14, 'HOMES'],
        [8, 'NURSERY'],
        [5, 'WORKSHOPS'],
        [0, 'HALL AND POST'],
      ],
    ),
    nameOnWall(x0, 2.32, desk.z - 0.1, 'POST', 0.2),
    roundRug(nook.x, nook.z, 1.9, [0.36, 0.6, 0.56], [0.94, 0.88, 0.74]),
    roundSofa(nook.x, nook.z, -0.85, 1.95, 1.05, [0.9, 0.82, 0.66]),
    lowTable(nook.x + 0.1, nook.z + 0.1, 0.5, WHITE),
    ringLamp(tree.x, tree.z, height - 0.42, 2.1, height, 3.4, WHITE),
    ringLamp(desk.x - 0.7, desk.z, 3.35, 0.85, height, 2.6, GOLD, 0.05),
    ringLamp(nook.x, nook.z, 3.7, 0.6, height, 2, GOLD, -0.06),
    flock(0.4, -3.1, height),
    blossom(x0 + 0.02, 4.15, desk.z - 0.1),
  ];

  return {
    bars: paint('brass', palette.accent, 0.15),
    stone: WHITE,
    pieces,
    people: [
      { x: desk.x - 1.05, z: desk.z - 0.1, turn: 0.16, does: 'stand', host: true },
      { x: tree.x + 1.35, z: tree.z - 0.55, turn: -0.35, does: 'sit' },
      { x: x1 - 2.4, z: -2.0, turn: Math.PI + 0.28, does: 'stand' },
    ],
    floor(d) {
      paintWith(d, STONE, 0.7);
      zone(d, hall, 0, -half, -1.29);
      zone(d, hall, 0, 1.29, half);
      brass(d);
      for (const side of [-1, 1]) zone(d, hall, 0, side * 1.27 - 0.02, side * 1.27 + 0.02);
      // A river of tiles shows the way from the gate to the lift.
      const wave = (at: number, phase: number) => (x: number) =>
        at + 0.24 * Math.sin(x * 0.8 + phase);
      const [a, b] = [wave(-0.45, 0), wave(0.4, 1.1)];
      d.use('mosaic', [0.34, 0.86, 0.86], 0.05, 0.3);
      zone(d, hall, 0, -1.25, a);
      d.use('mosaic', [0.8, 1.2, 1.1], 0.05, 0.5);
      zone(d, hall, 0, a, b);
      d.use('mosaic', [0.16, 0.5, 0.62], 0.05, 0.8);
      zone(d, hall, 0, b, 1.25);
    },
    ceiling(d) {
      paintWith(d, WHITE);
      zone(d, hall, height, -half, half, false);
      bones(d);
    },
    core(d) {
      drawCore(d, hall, WHITE, paint('mosaic', [0.42, 0.8, 0.78], 0.05), GOLD, GOLD);
      for (const side of [-1, 1])
        liftDoors(d, hall, side * 2.62, GOLD, BRONZE, side > 0 ? 0.1 : 0.7);
      ivy(d);
    },
  };

  /** Ribs that part and meet again, as they do in front of the tower. */
  function bones(d: Draft): void {
    paintWith(d, WHITE, 0.3);
    const count = 6;
    for (let k = 0; k <= count; k++) {
      const z = -half + (2 * half * k) / count;
      for (const way of [-1, 1]) {
        const points: Vec3[] = [];
        for (let i = 0; i <= 18; i++) {
          const t = i / 18;
          const x = x0 + (x1 - x0) * t;
          const swing = ((way * half) / count) * Math.sin(t * Math.PI * 1.5) ** 2 * 0.98;
          const at = z + swing;
          if (Math.abs(at) > sideAt(hall, x) - 0.05) continue;
          // They come down along the wall of the core.
          const drop = 0.75 * Math.exp(-(x - x0) / 0.5);
          points.push([x + 0.04, height - 0.03 - drop, at]);
        }
        if (points.length > 2) d.tube(points, 0.11, 6, 1.1);
      }
    }
  }

  /** Climbing plants on the part of the wall that no door needs. */
  function ivy(d: Draft): void {
    for (let k = 0; k < 3; k++)
      grow(d, rng, 'ivy', x0 + 0.02, 0.1, 4.75 + k * 1.35, 0.62 + 0.08 * (k % 2), 1.35, 0);
    paintWith(d, WHITE);
    slab(d, x0 + 0.2, 0, 5.95, 0.2, 0.42, 1.95, 0, { bevel: 0.03 });
    d.use('planter', [0.62, 0.66, 0.44], 0.4, 0.3);
    slab(d, x0 + 0.2, 0.4, 5.95, 0.16, 0.425, 1.91);
    for (let k = 0; k < 6; k++)
      grow(d, rng, k % 2 ? 'fern' : 'hydrangea', x0 + 0.24, 0.42, 4.35 + k * 0.64, 0.42, 0.9);
  }
};

/** White birds that circle up to the ceiling, each on its own thread. */
function flock(x: number, z: number, top: number): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      brass(d);
      d.tube(hoop(0, top - 0.06, 0, 1.5, 40), 0.018, 5);
      for (let k = 0; k < 34; k++) {
        const t = k / 34;
        const a = t * TAU * 2.1;
        const r = 1.5 - 0.75 * t + rng.range(-0.12, 0.12);
        const y = top - 0.55 - 2 * t + rng.range(-0.1, 0.1);
        bird(
          d.at(Math.cos(a) * r, y, Math.sin(a) * r, a + Math.PI / 2),
          rng.range(0.85, 1.2),
          rng.range(-0.1, 0.5),
          k % 9 === 4,
        );
        d.use('plaster', [0.8, 0.8, 0.76], 0, 0.4);
        d.tube(
          [
            [Math.cos(a) * r, y + 0.02, Math.sin(a) * r],
            [Math.cos(a) * r, top - 0.05, Math.sin(a) * r],
          ],
          0.0018,
          3,
        );
      }
    },
  };
}

/** A bird of thin porcelain that flies along x. */
function bird(d: Draft, size: number, lift: number, golden: boolean): void {
  const skin = (): void => (golden ? brass(d) : void d.use('ceramic', [1, 1, 0.98], 0.05, 0.3));
  skin();
  d.tube(
    [
      [-0.15 * size, 0.01, 0],
      [-0.05 * size, 0, 0],
      [0.06 * size, 0.004, 0],
      [0.13 * size, 0.012, 0],
    ],
    (t) => size * (0.004 + 0.026 * Math.sin(Math.PI * Math.min(1, t * 1.05))),
    6,
  );
  for (const side of [-1, 1])
    drawLeaf(
      d,
      {
        x: 0.02 * size,
        y: 0.008,
        z: side * 0.012,
        angle: side * (Math.PI / 2 + 0.32),
        length: 0.27 * size,
        width: 0.12 * size,
        rise: 0.05 * size * (1 + lift),
        tip: 0.09 * size * lift,
        cup: 0.02,
      },
      2,
      5,
      0.003,
      skin,
      skin,
    );
}

/** Large flower of glazed tiles on the wall, the sign of the house. */
function blossom(x: number, y: number, z: number): Piece {
  return {
    x,
    y,
    z,
    large: true,
    draw(d) {
      const petal = (
        count: number,
        r0: number,
        r1: number,
        wide: number,
        tints: readonly Vec3[],
        o: number,
      ): void => {
        for (let k = 0; k < count; k++) {
          const a = (k / count) * TAU + o * 3;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          d.use('ceramic', tints[k % tints.length]!, 0.05, (k * 0.31) % 1);
          d.grid(4, 6, false, (i, j, p) => {
            // Seen from the hall, the angle runs to the other side.
            const across = 1 - (i / 4) * 2;
            const t = j / 6;
            const w = wide * Math.sin(Math.PI * (0.08 + 0.92 * t) ** 0.8) ** 0.7 * across;
            const r = r0 + (r1 - r0) * t;
            p[0] = o + 0.05 * (1 - across * across) * Math.sin(Math.PI * t) ** 0.5;
            p[1] = s * r + c * w;
            p[2] = -(c * r - s * w);
            p[3] = across * wide;
            p[4] = r;
          });
        }
      };
      petal(
        14,
        0.62,
        1.32,
        0.17,
        [
          [0.16, 0.5, 0.48],
          [0.36, 0.7, 0.62],
        ],
        0.01,
      );
      petal(
        10,
        0.3,
        0.86,
        0.15,
        [
          [0.95, 0.62, 0.16],
          [0.97, 0.78, 0.4],
        ],
        0.045,
      );
      petal(7, 0.08, 0.46, 0.11, [[0.86, 0.32, 0.2]], 0.08);
      brass(d);
      const ring = (r: number, w: number): Vec3[] =>
        curve(hoop(w, 0, 0, r, 40, [0, 1, 0], [0, 0, 1]), 40);
      d.tube(ring(1.42, 0.02), 0.022, 5);
      orb(d, 0.13, 0, 0, 0.09, { sides: 12, rows: 6 });
    },
  };
}
