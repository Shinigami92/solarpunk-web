import { paint, tint } from '../../architecture/elements.ts';
import { hash } from '../../random.ts';
import { slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import { counter, houseplant, pendant, sconce } from '../furniture.ts';
import type { Furnish, Person, Piece } from '../room.ts';
import { kiln } from './pottery-kiln.ts';
import { laidTable, showcase, windowPlinths, wrapping } from './pottery-shop.ts';
import {
  chimes,
  CREAM,
  GLAZES,
  glazeAt,
  shade,
  shards,
  tiles,
  wallPlates,
} from './pottery-things.ts';
import {
  boards,
  clayBench,
  clayStack,
  coilVase,
  glazeTable,
  SEAT,
  WARES,
  wheel,
} from './pottery-work.ts';

interface Look {
  wall: string;
  dado: Vec3;
  floor: Vec3;
  /** Three glazes for lamps, wheels and the counter. */
  accents: readonly [Vec3, Vec3, Vec3];
}

const [TEAL, SKY, PLUM, CORAL, SUN] = GLAZES as readonly [Vec3, Vec3, Vec3, Vec3, Vec3];
const LOOKS: readonly Look[] = [
  { wall: '#f3ece0', dado: [0.62, 0.34, 0.22], floor: [1, 0.96, 0.9], accents: [TEAL, CORAL, SUN] },
  {
    wall: '#eaf0ea',
    dado: [0.3, 0.46, 0.46],
    floor: [1.02, 0.94, 0.84],
    accents: [SUN, SKY, PLUM],
  },
];

/**
 * Workshop and shop in one. Straight ahead is the wall with a tile of every glaze, and in front
 * of it the table on which they are used. The wheels stand in the light of the windows on the
 * wider side of the door, and the kiln behind them. The other side is the shop.
 */
export const pottery: Furnish = (room) => {
  const { x0, x1, z0, z1, door, windows } = room;
  const look = LOOKS[hash(room.lot.seed, 1) % 2]!;
  const [first, second, third] = look.accents;
  /** Side of the workshop. Places count from the door to that side, so that both hands fit. */
  const side = z1 - door.z > door.z - z0 ? 1 : -1;
  const at = (u: number): number => door.z + side * u;
  const far = side > 0 ? z1 - door.z : door.z - z0;
  const near = z1 - z0 - far;
  const [workWall, shopWall] = side > 0 ? [z1, z0] : [z0, z1];
  /** Turn of what hangs on the walls of the workshop and of the shop. */
  const [inWork, inShop] = [(-side * Math.PI) / 2, (side * Math.PI) / 2];
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // The wall of glazes: colours from side to side, light from the floor to the ceiling
  const [columns, lines] = [32, 13];
  add(
    tiles(x0 + 0.035, at(0.1), 0, 1.6, [1.14, 2.44], 0.1, (i, j, own) => {
      const light = 0.12 + (0.86 * j) / (lines - 1) + own.range(-0.05, 0.05);
      // One of them now and then didn't become what it should.
      if (own.chance(0.03)) return shade(CREAM, 0.95);
      return glazeAt(i / (columns - 1) + own.range(-0.025, 0.025), light);
    }),
  );
  add({
    x: x0 + 0.02,
    z: at(0.1),
    draw(d) {
      wood(d, 0.35);
      for (const [y, b, hy, hz] of [
        [1.115, 0, 0.025, 1.66],
        [2.465, 0, 0.025, 1.66],
        [1.79, 1.63, 0.65, 0.03],
        [1.79, -1.63, 0.65, 0.03],
      ] as const)
        slab(d, 0.012, y - hy, b, 0.026, y + hy, hz);
    },
  });
  add(glazeTable(x0 + 1.75, at(0.1), 0, 1.3));
  for (const k of [-0.7, 0.7]) add(pendant(room, x0 + 1.75, at(0.1 + k), 1.95, first, 2.3));
  add(sconce(x0 + 0.01, 2.72, at(0.1), 0, 1.6));

  // The pipe of the kiln needs a gap between two beams.
  const beam = (z1 - z0) / Math.max(2, Math.round((z1 - z0) / 1.7));
  const heat = z0 + Math.round((at(5.35) - z0) / beam) * beam;
  const away = Math.abs(heat - door.z);
  add(kiln(room, x0 + 1.4, heat, -side * 0.5, first));
  const long = (away - 1.3 - 1.95) / 2;
  if (long > 0.55)
    add(
      boards(x0 + 0.26, at(1.95 + long), 0, long, [
        [0.3, [WARES.firedPlanters, WARES.firedMoons]],
        [0.76, [WARES.firedBowls, WARES.firedPlanters]],
        [1.14, [WARES.dryCups, WARES.dryJugs]],
        [1.5, [WARES.dryVases, WARES.dryCups]],
      ]),
      sconce(x0 + 0.01, 2.35, at(1.95 + long), 0, 1.2),
    );
  const roomy = far > 8.5;
  if (roomy) {
    const rest = (far - away - 1.35) / 2;
    add(
      boards(x0 + 0.26, at(far - rest - 0.1), 0, rest - 0.1, [
        [0.3, [WARES.firedMoons]],
        [0.78, [WARES.dryVases]],
        [1.24, [WARES.rawBowls]],
        [1.56, [WARES.rawCups]],
      ]),
    );
    // Room for something large
    add(coilVase(x0 + 3.6, at(far - 2.1)));
    add(pendant(room, x0 + 3.6, at(far - 2.1), 2.15, second, 1.8));
  }
  add(
    boards(x0 + 4.75, workWall - side * 0.26, inWork, 1.9, [
      [0.3, [WARES.rawBowls, WARES.jars, WARES.firedMoons]],
      [0.76, [WARES.jugs, WARES.rawCups, WARES.jars]],
      [1.16, [WARES.cups, WARES.vases, WARES.dryJugs]],
      [1.54, [WARES.jars, WARES.cups, WARES.rawBowls]],
    ]),
  );
  for (const k of [-1, 1]) add(sconce(x0 + 4.75 + k, 2.35, workWall, inWork, 1.2));
  add(clayStack(x1 - 0.55, workWall - side * 0.62, 0));
  add(clayBench(x0 + 4.1, at(2.2), Math.PI / 2));

  const people: Person[] = [{ x: x0 + 0.92, z: at(0.2), turn: 0, does: 'stand', host: true }];
  const last = Math.min(6.2, far - 2.1);
  const wheels = [
    [x1 - 1.35, 2.55, -side * 1.25, 0],
    [x1 - 1.35, last, side * 0.5, 1],
    [x1 - 3.35, 4.15, -side * 0.75, 2],
  ] as const;
  wheels.forEach(([x, u, turn, work], k) => {
    add(wheel(x, at(u), turn, work, look.accents[k]!));
    add(pendant(room, x, at(u), 2, k % 2 ? second : first, k === 2 ? 2.2 : 1.4));
    if (k === 2) return;
    people.push({
      x: x - Math.cos(turn) * SEAT,
      z: at(u) - Math.sin(turn) * SEAT,
      turn,
      does: 'sit',
    });
  });

  // On the way in, everybody walks over the sun.
  add(shards(x0 + 4.9, door.z, 1.15, 0));

  // The shop
  const shop = windows.toSorted((a, b) => (a.z - b.z) * side)[0]!;
  const span = Math.min(2.1, (x1 - x0 - 4) / 2);
  add(showcase(x0 + 4.9, shopWall + side * 0.21, inShop, span));
  for (const k of [-1, 0, 1]) add(sconce(x0 + 4.9 + k * 1.4, 2.42, shopWall, inShop, 1.25));
  add(windowPlinths(x1 - 0.36, shop.z, side, [0.04, 0.5, 0.78, 0.98]));
  add(laidTable(x0 + 5.4, at(1.15 - near / 2 - 0.55), Math.PI / 2));
  add(pendant(room, x0 + 5.4, at(0.6 - near / 2), 1.95, third, 2.2));
  const till = at(-near + 1.5);
  add(counter(x0 + 1.9, till, 0, 0.95, [0.68, 0.76, 0.72]));
  add({ x: x0 + 1.9, z: till, y: 1.046, draw: wrapping });
  add(pendant(room, x0 + 1.9, till, 2, second, 1.8));
  add(wallPlates(x0 + 0.004, at(-near + 1.55), 0, 2.4, 1.35));
  add(sconce(x0 + 0.01, 2.5, at(-near + 1.55), 0, 1.3));
  add(houseplant(x0 + 0.55, shopWall + side * 0.5, 1.15, second));
  add(chimes(x1 - 0.75, at(-near + 1.1), room.height, 1.95));
  add(chimes(x1 - 1.1, shop.z + side * 1.05, room.height, 2.05));

  people.push({ x: x0 + 4.6, z: at(-near + 1.05), turn: -side * Math.PI * 0.5, does: 'stand' });
  return {
    finish: {
      wall: paint('plaster', tint(look.wall), 0.1),
      dado: { paint: paint('plaster', look.dado, 0.1), height: 1.05 },
      floor: paint('paving', look.floor, 0.1),
      ceiling: paint('plaster', [1.08, 1.05, 0.99], 0.1),
      beams: true,
      trim: paint('beam', [0.95, 0.76, 0.58], 0.12),
    },
    pieces,
    people,
  };
};
