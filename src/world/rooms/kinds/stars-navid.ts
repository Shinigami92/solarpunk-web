import { paint } from '../../architecture/elements.ts';
import { slab } from '../../street/craft.ts';
import { disc } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import { houseplant, sconce } from '../furniture.ts';
import type { Person, Piece, Room, RoomPlan } from '../room.ts';
import { foldedPile, floorCushion, leaningCushion, pouf } from './home-cloth.ts';
import { roundRug, sitting } from './home-seats.ts';
import { cloth, CREAM, lie, wallClock } from './home-things.ts';
import { shine } from './seeds-nursery.ts';
import {
  candles,
  candleTable,
  dreamers,
  MINT,
  OCHRE,
  PLUM,
  ROSE,
  roundBench,
  starBall,
  starLamp,
  starTent,
  wallStars,
} from './stars-dome.ts';
import { JAM_AT, mural } from './stars-mural.ts';
import { skyChart } from './stars-maps.ts';
import {
  breakfast,
  highLadder,
  holeBench,
  nightSwitch,
  seaLift,
  starDrawings,
} from './stars-visitors.ts';

const QUARTER = Math.PI / 2;

/** Navid's room in the centre: a tent full of stars, cushions to lie on, and a wall like a view. */
export function navid(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];
  const tent = { x: x1 - 5.35, z: door.z + 1.75, r: 2.95 } as const;
  pieces.push(starTent(room, tent.x, tent.z, tent.r, 2.42));
  pieces.push(starBall(tent.x, tent.z));
  pieces.push(dreamers(tent.x, tent.z, 2.35, [-0.5]));
  pieces.push(roundBench(tent.x, tent.z, 2.62, Math.PI * 0.62, Math.PI * 1.14));
  pieces.push(wallStars(room, tent.x, tent.z, 1.02));

  // The whole back wall is one picture.
  const middle = (z0 + z1) / 2 + 0.6;
  pieces.push(mural(x0, (z0 + z1) / 2, (z1 - z0) / 2 - 0.01, height - 0.01));
  for (const b of [-5.4, -3.2, -1, 1.2, 3.4, 5.6])
    pieces.push(shine(x0 + 1.0, 1.75, (z0 + z1) / 2 + b, 1));
  pieces.push(highLadder(x0 + 0.62, z0 + 2.6, 0));
  pieces.push(breakfast(x0, (z0 + z1) / 2 - JAM_AT, 0));
  pieces.push(dropCloth(x0 + 0.75, z0 + 2.6));

  // On the left the lift to the sky, on the right the bench where the balls get their holes
  const sea = [x1 - 5.0, z1 - 1.75] as const;
  pieces.push(seaLift(room, ...sea, 0.98));
  pieces.push(starDrawings(sea[0] + 0.1, 1.72, z1, -QUARTER));
  for (const way of [-1, 1]) pieces.push(sconce(sea[0] + 0.1 + way * 1.05, 1.9, z1, -QUARTER, 1));
  const work = x1 - 5.4;
  pieces.push(holeBench(work, z0 + 0.38, QUARTER, 1.35));
  pieces.push(starLamp(room, work - 0.6, z0 + 0.75, 2.2, 0.24, 1.6, 0.7));
  pieces.push(starLamp(room, work + 0.85, z0 + 0.95, 2.4, 0.18, 1.2, 0.3));

  // The way from the sun to its last planet, for all who like to jump
  pieces.push(planetPath(x1 - 1.9, z0 + 2.35, x0 + 2.1, z0 + 2.75));
  pieces.push(
    roundRug(...sea, 1.62, [
      [0.22, 0.3, 0.62],
      [0.3, 0.5, 0.66],
      [0.22, 0.3, 0.62],
    ]),
  );
  for (const [a, tint] of [
    [0.35, ROSE],
    [2.75, OCHRE],
    [-1.15, MINT],
  ] as const)
    pieces.push(pouf(sea[0] + Math.cos(a) * 1.42, sea[1] + Math.sin(a) * 1.42, tint));

  for (const [k, kind] of (['heron', 'snail', 'tram'] as const).entries())
    pieces.push(skyChart(work - 1.0 + k * 1.05, 1.72, z0, QUARTER, 0.34, kind));
  // Nests below both windows
  const [right, , left] = room.windows.toSorted((a, b) => a.z - b.z) as [
    Room['windows'][number],
    Room['windows'][number],
    Room['windows'][number],
  ];
  pieces.push(nest(x1, right.z, 1.42, [OCHRE, PLUM, MINT, ROSE]));
  pieces.push(nest(x1, left.z, 1.42, [MINT, ROSE, [0.24, 0.3, 0.62], OCHRE]));
  pieces.push(candleTable(x1 - 1.55, right.z + 1.0, 0.3, 0.44, 7));
  pieces.push(candleTable(x1 - 1.5, left.z - 1.25, 0.3, 0.5, 6));
  pieces.push(starLamp(room, x1 - 1.35, right.z - 0.25, 2.25, 0.24, 1.5, 0.4));
  pieces.push(starLamp(room, x1 - 1.45, left.z + 0.2, 2.25, 0.24, 1.5, -0.4));
  pieces.push(starLamp(room, x1 - 2.55, left.z + 0.75, 2.5, 0.17, 0.9, 0.2));
  pieces.push(houseplant(x0 + 0.5, z1 - 0.5, 1.25, MINT));
  pieces.push(houseplant(x1 - 0.42, z1 - 0.4, 1.1, ROSE));

  // Eight o'clock: the clock and the switch hang next to the door.
  const post = door.z + door.half + 0.62;
  pieces.push(wallClock(x1, 2.12, post, Math.PI, 0.2, OCHRE, [8, 0]));
  pieces.push(nightSwitch(x1, 1.42, post, Math.PI));
  pieces.push(shine(x1 - 1.3, 2.1, door.z, 1.2));

  const on = (a: number, r: number): readonly [number, number] => [
    tent.x + Math.cos(a) * r,
    tent.z + Math.sin(a) * r,
  ];
  const seats = [2.24, 3.08].map((a) => sitting(...on(a, 2.62 + 0.18), a + Math.PI));
  const people: Person[] = [
    { x: x1 - 2.35, z: door.z + 0.95, turn: -0.4, does: 'stand', host: true },
    ...seats,
    { x: x0 + 1.35, z: middle - 3.05, turn: Math.PI, does: 'stand' },
    { x: work + 0.3, z: z0 + 1.15, turn: -QUARTER, does: 'tend' },
  ];
  return {
    finish: {
      wall: paint('plaster', [0.72, 0.44, 0.78], 0.04),
      dado: { paint: paint('plaster', [0.3, 0.13, 0.36], 0.05), height: 0.86 },
      floor: paint('timber', [1.5, 1.8, 2.05], 0.06),
      ceiling: paint('plaster', [0.6, 0.64, 1.7], 0.01),
      beams: false,
      trim: paint('plaster', [0.94, 0.62, 0.3], 0.05),
    },
    pieces,
    people,
  };
}

/** Sun and planets as round patches on the floor, in the right order. */
function planetPath(xa: number, za: number, xb: number, zb: number): Piece {
  const family: readonly (readonly [r: number, tint: Vec3, inner: Vec3])[] = [
    [0.46, OCHRE, [1.1, 0.8, 0.34]],
    [0.12, [0.6, 0.54, 0.5], [0.7, 0.64, 0.6]],
    [0.17, [0.94, 0.74, 0.46], [1, 0.84, 0.6]],
    [0.18, [0.16, 0.42, 0.8], [0.3, 0.62, 0.36]],
    [0.14, [0.8, 0.26, 0.12], [0.9, 0.4, 0.22]],
    [0.36, [0.86, 0.6, 0.42], [0.96, 0.78, 0.6]],
    [0.3, [0.9, 0.74, 0.44], [0.98, 0.86, 0.6]],
    [0.22, [0.5, 0.78, 0.76], [0.66, 0.9, 0.86]],
    [0.21, [0.2, 0.3, 0.72], [0.34, 0.46, 0.86]],
  ];
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d) {
      const patch = (tint: Vec3): void => void d.use('plaster', tint, 0.02, 0.4);
      const n = family.length - 1;
      const at = (k: number): readonly [number, number] => [
        xa + ((xb - xa) * k) / n,
        za + ((zb - za) * k) / n + 0.32 * Math.sin(k * 1.5),
      ];
      d.use('plaster', CREAM, 0.02, 0.4);
      for (let k = 0; k < n; k++) {
        const [a, b] = [at(k), at(k + 1)];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let i = 1; i < 8; i++) {
          const t = i / 8;
          if (t * long < family[k]![0] + 0.06 || (1 - t) * long < family[k + 1]![0] + 0.06)
            continue;
          disc(d, a[0] + (b[0] - a[0]) * t, 0.004, a[1] + (b[1] - a[1]) * t, 0.018, 8);
        }
      }
      family.forEach(([r, tint, inner], k) => {
        const [x, z] = at(k);
        if (k === 6)
          for (const [q, tone, up] of [
            [1.75, [0.66, 0.5, 0.36], 0.0036],
            [1.55, OCHRE, 0.0044],
          ] as const) {
            patch(tone);
            lie(d, x, up, z, r * q, r * 0.2, 0.5);
          }
        if (k === 0) {
          patch(OCHRE);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            lie(d, x + Math.cos(a) * (r + 0.1), 0.004, z + Math.sin(a) * (r + 0.1), 0.07, 0.022, a);
          }
        }
        patch(tint);
        disc(d, x, 0.006, z, r, 28);
        patch(inner);
        disc(d, x + r * 0.12, 0.0076, z - r * 0.1, r * 0.62, 22);
      });
    },
  };
}

/** Wide seat below a window, full of cushions, with blankets in the boxes below it. */
function nest(x: number, z: number, half: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    turn: Math.PI,
    large: true,
    more: [{ x: 0.36, z: 0, hx: 0.36, hz: half, top: 0.34, walkable: true }],
    draw(d, rng) {
      d.use('beam', [1.1, 0.94, 0.76], 0.12, 0.4);
      slab(d, 0.35, 0.26, 0, 0.35, 0.29, half, 0, { bevel: 0.006 });
      slab(d, 0.32, 0, 0, 0.31, 0.03, half - 0.02, 0, { bevel: 0 });
      for (let k = 0; k <= 4; k++)
        slab(d, 0.34, 0.03, -half + 0.02 + (k / 4) * (half * 2 - 0.04), 0.33, 0.26, 0.016, 0, {
          bevel: 0,
        });
      for (const [k, b] of [-0.75, 0.25].entries())
        foldedPile(
          d,
          0.36,
          0.03,
          b * half,
          [0.22, 0.24],
          [tints[k]!, CREAM, tints[k + 1]!, tints[(k + 2) % 4]!],
          0.05,
        );
      cloth(d, [0.24, 0.26, 0.56]);
      slab(d, 0.35, 0.29, 0, 0.34, 0.36, half - 0.01, 0, { bevel: 0.03 });
      const count = 5;
      for (let k = 0; k < count; k++) {
        const b = -half + 0.3 + (k / (count - 1)) * (half * 2 - 0.6);
        leaningCushion(d, 0.14, 0.36, b, rng.range(0.17, 0.21), tints[k % 4]!, {
          tilt: rng.range(-0.3, 0.3),
          lean: 0.3,
          striped: k % 3 === 1,
        });
      }
      floorCushion(d, 0.46, 0.35, half * 0.45, 0.2, tints[2]!, 0.4, false, 0.05);
      candles(d, rng, 0.36, [[0.56, -half + 0.12]]);
    },
  };
}

/** Old sheet on the floor below the ladder, with a drop of every colour. */
const dropCloth = (x: number, z: number): Piece => ({
  x,
  z,
  draw(d, rng) {
    cloth(d, [0.8, 0.76, 0.66]);
    lie(d, 0, 0.005, 0, 0.68, 1.05, 0.05);
    for (let k = 0; k < 26; k++) {
      d.use('plaster', rng.pick<Vec3>([ROSE, OCHRE, MINT, [0.24, 0.24, 0.66], PLUM]), 0, 0.4);
      const r = rng.range(0.008, 0.03);
      lie(
        d,
        rng.range(-0.55, 0.55),
        0.007,
        rng.range(-0.95, 0.95),
        r,
        r * rng.range(0.6, 1),
        rng.range(0, 3),
      );
    }
  },
});
